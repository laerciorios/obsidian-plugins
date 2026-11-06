import { DROPPED_STATUS } from '../constants';
import { entriesOf, pruneDismissed, searchEntries, suggestionEntries } from '../episodes/catalog';
import type { SearchFilter } from '../episodes/catalog';
import { windowStart } from '../episodes/dates';
import { allItems } from '../feeds/cache';
import type { RefreshProgress } from '../feeds/feed-store';
import { isHttps } from '../feeds/http';
import type { CatalogContext, Entry, EpisodeNote, FeedFailure, FeedRecord, Podcast } from '../types';
import { isFollowed, readEpisodes, readPodcasts } from '../vault/podcasts';

const MINUTE_MS = 60_000;

/** A feed that could not be read, for the line under the suggestions. */
export interface FeedProblem {
	podcast: Podcast;
	/** null: the note has an http feed (refused before any request). */
	failure: FeedFailure | null;
}

/**
 * What the modal shows, for as long as it is open: the podcasts and episode
 * notes of the vault (read when it opens) and the entries of their feeds
 * (from the cache, then from the reads started when it opens). Listeners
 * hear about every finished read.
 */
export class ModalData {
	podcasts: Podcast[] = [];
	private episodes = new Map<string, EpisodeNote[]>();
	/** Entries of a podcast, kept while its record and notes are the same objects. */
	private readonly memo = new Map<string, { record: FeedRecord; entries: Entry[] }>();
	progress: RefreshProgress | null = null;
	private readonly listeners = new Set<() => void>();
	private unsubscribe: (() => void) | null = null;
	private closed = false;

	constructor(private readonly context: CatalogContext) {}

	/** Read the podcasts and their episode notes again (the modal opens, a podcast was created). */
	reloadVault(): void {
		const { app, settings } = this.context;
		this.podcasts = readPodcasts(app, settings.folder);
		this.episodes = readEpisodes(app, this.podcasts);
		this.memo.clear();
	}

	onChange(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	private emit(): void {
		if (this.closed) return;
		for (const listener of this.listeners) listener();
	}

	/**
	 * Load the caches, then read the feeds of the followed podcasts whose
	 * cache is older than the setting, a few at a time. Nothing else is read.
	 */
	async start(): Promise<void> {
		this.reloadVault();
		this.prune();
		const feeds = this.context.feeds;
		this.unsubscribe = feeds.onChange(() => this.emit());
		await feeds.loadAll(this.podcasts.map((podcast) => podcast.feedUrl).filter((url) => url !== ''));
		this.emit();
		const maxAge = this.context.settings.cacheMinutes * MINUTE_MS;
		const stale = this.followed()
			.map((podcast) => podcast.feedUrl)
			.filter((url) => feeds.isStale(url, maxAge));
		if (stale.length === 0 || this.closed) return;
		await feeds.refreshMany(stale, (progress) => {
			this.progress = progress.done < progress.total ? progress : null;
			this.emit();
		});
		this.progress = null;
		this.emit();
	}

	close(): void {
		this.closed = true;
		this.unsubscribe?.();
		this.listeners.clear();
	}

	/** Podcasts the suggestions read: an https feed and a status other than `dropped`. */
	followed(): Podcast[] {
		return this.podcasts.filter((podcast) => isFollowed(podcast, DROPPED_STATUS) && isHttps(podcast.feedUrl));
	}

	notesOf(podcast: Podcast): EpisodeNote[] {
		return this.episodes.get(podcast.path) ?? [];
	}

	record(podcast: Podcast): FeedRecord | null {
		return podcast.feedUrl ? this.context.feeds.get(podcast.feedUrl) : null;
	}

	/** Every episode of a podcast's cached feed. */
	entriesOf(podcast: Podcast): Entry[] {
		const record = this.record(podcast);
		if (!record) return [];
		const known = this.memo.get(podcast.path);
		if (known && known.record === record) return known.entries;
		const entries = entriesOf(podcast, allItems(record), this.notesOf(podcast));
		this.memo.set(podcast.path, { record, entries });
		return entries;
	}

	/** Suggestions: recent episodes of the followed podcasts that have no note. */
	suggestions(now = Date.now()): Entry[] {
		const { settings } = this.context;
		const start = windowStart(now, settings.windowDays);
		const entries: Entry[] = [];
		for (const podcast of this.followed()) {
			const record = this.record(podcast);
			if (!record) continue;
			// Only the window is read: the large feeds are not cleaned item by item here.
			const recent = allItems(record).filter((item) => item.date !== null && item.date >= start);
			entries.push(...entriesOf(podcast, recent, this.notesOf(podcast)));
		}
		return suggestionEntries(entries, { now, windowDays: settings.windowDays, dismissed: settings.dismissed });
	}

	/** Podcasts with episodes in the cache (any status), for the search. */
	searchable(): Podcast[] {
		return this.podcasts.filter((podcast) => {
			const record = this.record(podcast);
			return !!record && allItems(record).length > 0;
		});
	}

	search(query: string, filter: SearchFilter): Entry[] {
		const podcasts = filter.podcast === null ? this.searchable() : this.searchable().filter((podcast) => podcast.path === filter.podcast);
		return searchEntries(
			podcasts.flatMap((podcast) => this.entriesOf(podcast)),
			query,
			filter,
		);
	}

	/** Followed podcasts whose last read failed, and podcasts with an http feed. */
	problems(): FeedProblem[] {
		const problems: FeedProblem[] = [];
		for (const podcast of this.podcasts) {
			if (!isFollowed(podcast, DROPPED_STATUS)) continue;
			if (!isHttps(podcast.feedUrl)) {
				if (/^http:/i.test(podcast.feedUrl)) problems.push({ podcast, failure: null });
				continue;
			}
			const error = this.record(podcast)?.error;
			if (error) problems.push({ podcast, failure: error });
		}
		return problems;
	}

	/** Dismiss a suggestion until it leaves the window. */
	dismiss(entry: Entry): void {
		const { settings } = this.context;
		settings.dismissed = { ...settings.dismissed, [entry.episode.key]: entry.episode.date ?? Date.now() };
		this.context.settingsChanged();
		this.emit();
	}

	private prune(): void {
		const { settings } = this.context;
		const kept = pruneDismissed(settings.dismissed, Date.now(), settings.windowDays);
		if (!kept) return;
		settings.dismissed = kept;
		this.context.settingsChanged();
	}
}
