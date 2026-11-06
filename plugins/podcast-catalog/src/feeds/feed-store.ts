import { normalizePath } from 'obsidian';
import type { DataAdapter } from 'obsidian';
import { REFRESH_CONCURRENCY } from '../constants';
import type { FeedRecord } from '../types';
import { applyFailure, applyFeed, applyNotModified, applyPage, cacheFileName, emptyRecord, endPages, recordFrom, withItemDescription } from './cache';
import { FeedError } from './errors';
import { feedBaseUrl, fetchFeed, pageUrl } from './http';
import type { Requester } from './http';
import { NotAFeedError } from './parser';
import { readFeed } from './xml';
import type { XmlParser } from './xml';

export interface FeedStoreOptions {
	adapter: DataAdapter;
	/** `<plugin folder>/cache`. */
	dir: string;
	userAgent: string;
	/** Feeds of the podcast notes (`source_url`), as feedBaseUrl gives them. */
	podcastFeeds: () => ReadonlySet<string>;
	/** Tests: no requestUrl, no DOMParser, no timers, a fixed clock. */
	request?: Requester;
	parse?: XmlParser;
	timeoutMs?: number;
	now?: () => number;
}

export interface RefreshProgress {
	done: number;
	total: number;
}

/**
 * The feeds the plugin knows, in memory, backed by the cache folder. Reads
 * only happen when called (the modal, the refresh command, "Load older",
 * a feed typed by the user): nothing runs in the background. A feed typed
 * or pasted by the user is read once and kept in memory only, until a
 * podcast is created with it (persist).
 */
export class FeedStore {
	private readonly records = new Map<string, FeedRecord>();
	/** Feeds whose cache file was looked for (found or not). */
	private readonly looked = new Set<string>();
	private readonly pending = new Map<string, Promise<FeedRecord>>();
	/** Feeds the user typed this session: allowed, and not saved. */
	private readonly typed = new Set<string>();
	private readonly listeners = new Set<(url: string) => void>();
	private readonly now: () => number;

	constructor(private readonly options: FeedStoreOptions) {
		this.now = options.now ?? (() => Date.now());
	}

	/** A feed URL typed or pasted by the user: allowed from now on. Returns its key, or null when it is not a URL. */
	allow(url: string): string | null {
		const feed = feedBaseUrl(url);
		// The feed of a podcast note is already allowed, and its cache is saved.
		if (feed !== null && !this.options.podcastFeeds().has(feed)) this.typed.add(feed);
		return feed;
	}

	isAllowed(feed: string): boolean {
		return this.typed.has(feed) || this.options.podcastFeeds().has(feed);
	}

	/** Calls `listener` with the feed URL after each change; returns the unsubscribe function. */
	onChange(listener: (url: string) => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	get(url: string): FeedRecord | null {
		const feed = feedBaseUrl(url);
		return feed === null ? null : (this.records.get(feed) ?? null);
	}

	/** True once the cache file of this feed was looked for (found or not). */
	isLoaded(url: string): boolean {
		const feed = feedBaseUrl(url);
		return feed !== null && this.looked.has(feed);
	}

	/** Read the cache file of each feed not looked for yet. */
	async loadAll(urls: Iterable<string>): Promise<void> {
		const wanted = [...new Set([...urls].map(feedBaseUrl).filter((feed): feed is string => feed !== null))];
		await Promise.all(wanted.filter((feed) => !this.looked.has(feed)).map((feed) => this.loadOne(feed)));
	}

	/** True when the feed was never read or its last read is older than `maxAgeMs`. */
	isStale(url: string, maxAgeMs: number): boolean {
		const record = this.get(url);
		return !record || record.fetchedAt === 0 || this.now() - record.fetchedAt >= maxAgeMs;
	}

	/** Read a feed (conditionally when cached). Never throws: a failure is kept in `record.error`. */
	refresh(url: string): Promise<FeedRecord> {
		const feed = feedBaseUrl(url) ?? url.trim();
		const running = this.pending.get(feed);
		if (running) return running;
		const job = this.read(feed).finally(() => this.pending.delete(feed));
		this.pending.set(feed, job);
		return job;
	}

	/** Refresh several feeds, a few at a time, reporting each one done. */
	async refreshMany(urls: readonly string[], onProgress?: (progress: RefreshProgress) => void): Promise<FeedRecord[]> {
		const queue = [...new Set(urls)];
		const total = queue.length;
		const results: FeedRecord[] = [];
		let done = 0;
		onProgress?.({ done, total });
		const worker = async (): Promise<void> => {
			for (let url = queue.shift(); url !== undefined; url = queue.shift()) {
				results.push(await this.refresh(url));
				done++;
				onProgress?.({ done, total });
			}
		};
		await Promise.all(Array.from({ length: Math.min(REFRESH_CONCURRENCY, total) }, worker));
		return results;
	}

	/** True when "Load older" can ask for another page of this feed. */
	hasOlder(url: string): boolean {
		const record = this.get(url);
		return !!record && record.fetchedAt > 0 && record.nextPage !== null;
	}

	/**
	 * The next `?paged=N` page of a feed. A 4xx, an empty page or one with
	 * nothing new ends the pages; a network failure throws (try again later).
	 */
	async loadOlder(url: string): Promise<{ added: number; ended: boolean }> {
		const feed = feedBaseUrl(url);
		const record = feed === null ? null : this.records.get(feed);
		if (!feed || !record || record.nextPage === null) return { added: 0, ended: true };
		const page = record.nextPage;
		let next: FeedRecord;
		let added = 0;
		try {
			const result = await fetchFeed(pageUrl(feed, page), this.fetchOptions());
			if (result.status === 'not-modified') next = endPages(record);
			else {
				const applied = applyPage(record, page, readFeed(result.text, this.options.parse).items);
				next = applied.record;
				added = applied.added;
			}
		} catch (error) {
			const ends = (error instanceof FeedError && error.code === 'http' && (error.status ?? 0) < 500) || error instanceof NotAFeedError;
			if (!ends) throw error;
			next = endPages(record);
		}
		await this.store(next);
		return { added, ended: next.nextPage === null };
	}

	/**
	 * The description of an item the cache has without one (older than the
	 * newest DESCRIPTION_ITEMS): the feed is read again in full, once, and the
	 * description kept. "" when the feed no longer lists the item.
	 */
	async fetchDescription(url: string, key: string): Promise<string> {
		const feed = feedBaseUrl(url);
		const record = feed === null ? null : this.records.get(feed);
		if (!feed || !record) return '';
		const result = await fetchFeed(feed, this.fetchOptions());
		if (result.status === 'not-modified') return '';
		const description = readFeed(result.text, this.options.parse).items.find((item) => item.key === key)?.description ?? '';
		const next = description ? withItemDescription(this.records.get(feed) ?? record, key, description) : null;
		if (next) await this.store(next);
		return description;
	}

	/** Save a feed typed by the user (a podcast was created with it). */
	async persist(url: string): Promise<void> {
		const feed = feedBaseUrl(url);
		if (!feed || !this.typed.has(feed)) return;
		this.typed.delete(feed);
		const record = this.records.get(feed);
		if (record) await this.save(record);
	}

	private fetchOptions(record?: FeedRecord): Parameters<typeof fetchFeed>[1] {
		return {
			etag: record?.etag,
			lastModified: record?.lastModified,
			userAgent: this.options.userAgent,
			isAllowed: (feed) => this.isAllowed(feed),
			request: this.options.request,
			timeoutMs: this.options.timeoutMs,
		};
	}

	private async read(feed: string): Promise<FeedRecord> {
		if (!this.looked.has(feed)) await this.loadOne(feed);
		const record = this.records.get(feed) ?? emptyRecord(feed);
		// Validators only make sense with items to keep; a cache written before descriptions were kept is read in full.
		const conditional = record.fetchedAt > 0 && record.version === 2 ? record : undefined;
		let next: FeedRecord;
		try {
			const result = await fetchFeed(feed, this.fetchOptions(conditional));
			next =
				result.status === 'not-modified'
					? applyNotModified(record, this.now())
					: applyFeed(record, readFeed(result.text, this.options.parse), result, this.now());
		} catch (error) {
			if (error instanceof FeedError) next = applyFailure(record, error.toFailure(this.now()));
			else if (error instanceof NotAFeedError) next = applyFailure(record, { code: 'invalid', at: this.now() });
			else {
				console.error('Podcast Catalog: could not read a feed', error);
				next = applyFailure(record, { code: 'network', at: this.now() });
			}
		}
		await this.store(next);
		return next;
	}

	private async store(record: FeedRecord): Promise<void> {
		this.records.set(record.url, record);
		const refused = record.error?.code === 'insecure' || record.error?.code === 'blocked';
		if (!this.typed.has(record.url) && !refused) await this.save(record);
		for (const listener of this.listeners) listener(record.url);
	}

	private path(feed: string): string {
		return normalizePath(`${this.options.dir}/${cacheFileName(feed)}`);
	}

	private async loadOne(feed: string): Promise<void> {
		this.looked.add(feed);
		const { adapter } = this.options;
		const path = this.path(feed);
		try {
			if (!(await adapter.exists(path))) return;
			const record = recordFrom(JSON.parse(await adapter.read(path)), feed);
			// A read that finished meanwhile is newer than the file.
			if (record && !this.records.has(feed)) this.records.set(feed, record);
		} catch (error) {
			console.warn('Podcast Catalog: unreadable feed cache', path, error);
		}
	}

	private async save(record: FeedRecord): Promise<void> {
		const { adapter, dir } = this.options;
		try {
			if (!(await adapter.exists(dir))) await adapter.mkdir(dir);
			await adapter.write(this.path(record.url), JSON.stringify(record));
		} catch (error) {
			console.error('Podcast Catalog: could not save the feed cache', error);
		}
	}
}
