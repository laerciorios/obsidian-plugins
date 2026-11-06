import { DESCRIPTION_ITEMS } from '../constants';
import type { FeedChannel, FeedErrorCode, FeedFailure, FeedItem, FeedRecord, ParsedFeed } from '../types';

/**
 * One JSON file per feed in `<plugin folder>/cache/`, named by a hash of the
 * feed URL (the URL is inside, so a collision is noticed). Only the fields
 * the plugin uses; descriptions only for the newest items (DESCRIPTION_ITEMS)
 * and the ones of older pages.
 */

/** cyrb53: a fast 53-bit string hash, as 14 hex digits. */
export function hashUrl(url: string): string {
	let h1 = 0xdeadbeef;
	let h2 = 0x41c6ce57;
	for (let index = 0; index < url.length; index++) {
		const code = url.charCodeAt(index);
		h1 = Math.imul(h1 ^ code, 2654435761);
		h2 = Math.imul(h2 ^ code, 1597334677);
	}
	h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
	h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
	const value = 4294967296 * (2097151 & h2) + (h1 >>> 0);
	return value.toString(16).padStart(14, '0');
}

export function cacheFileName(url: string): string {
	return `${hashUrl(url)}.json`;
}

export function emptyRecord(url: string): FeedRecord {
	return {
		version: 2,
		url,
		etag: '',
		lastModified: '',
		fetchedAt: 0,
		error: null,
		channel: { title: '', image: '', link: '', pageable: false },
		items: [],
		older: [],
		nextPage: null,
	};
}

/** Every item, the feed's and the older pages', without repeats. */
export function allItems(record: FeedRecord): FeedItem[] {
	return [...record.items, ...record.older];
}

/** The items with the descriptions of the newest `keep` only (by date, then feed order). */
export function keepNewestDescriptions(items: readonly FeedItem[], keep: number): FeedItem[] {
	const newest = new Set(
		items
			.map((item, index) => ({ key: item.key, date: item.date ?? 0, index }))
			.sort((a, b) => b.date - a.date || a.index - b.index)
			.slice(0, keep)
			.map((item) => item.key),
	);
	return items.map((item) => (newest.has(item.key) || !item.description ? item : { ...item, description: '' }));
}

/**
 * A 200: the new items replace the feed's, older pages keep what the feed no
 * longer lists. A feed that can be paged starts at page 2; one whose pages
 * ended stays ended.
 */
export function applyFeed(
	record: FeedRecord,
	feed: ParsedFeed,
	validators: { etag: string; lastModified: string },
	now: number,
): FeedRecord {
	const keys = new Set(feed.items.map((item) => item.key));
	const nextPage = feed.channel.pageable ? (record.fetchedAt > 0 ? record.nextPage : 2) : null;
	return {
		...record,
		version: 2,
		etag: validators.etag,
		lastModified: validators.lastModified,
		fetchedAt: now,
		error: null,
		channel: feed.channel,
		items: keepNewestDescriptions(feed.items, DESCRIPTION_ITEMS),
		older: record.older.filter((item) => !keys.has(item.key)),
		nextPage,
	};
}

/** A 304: same items, read again now. */
export function applyNotModified(record: FeedRecord, now: number): FeedRecord {
	return { ...record, fetchedAt: now, error: null };
}

export function applyFailure(record: FeedRecord, failure: FeedFailure): FeedRecord {
	return { ...record, error: failure };
}

/**
 * Items of page `page`: the ones not seen yet go to `older`. An empty page,
 * or one with nothing new (a feed that ignores `paged` repeats itself), ends
 * the pages.
 */
export function applyPage(record: FeedRecord, page: number, items: readonly FeedItem[]): { record: FeedRecord; added: number } {
	const known = new Set(allItems(record).map((item) => item.key));
	const fresh = items.filter((item) => !known.has(item.key));
	return {
		record: { ...record, older: [...record.older, ...fresh], nextPage: fresh.length > 0 ? page + 1 : null },
		added: fresh.length,
	};
}

export function endPages(record: FeedRecord): FeedRecord {
	return { ...record, nextPage: null };
}

/** The description of one item, read again from the feed. Null when the record has no such item. */
export function withItemDescription(record: FeedRecord, key: string, description: string): FeedRecord | null {
	const update = (items: FeedItem[]): FeedItem[] => items.map((item) => (item.key === key ? { ...item, description } : item));
	if (!record.items.some((item) => item.key === key) && !record.older.some((item) => item.key === key)) return null;
	return { ...record, items: update(record.items), older: update(record.older) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown): string {
	return typeof value === 'string' ? value : '';
}

function numOrNull(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

const ERROR_CODES: readonly FeedErrorCode[] = ['insecure', 'blocked', 'http', 'network', 'timeout', 'invalid'];

function itemFrom(value: unknown): FeedItem | null {
	if (!isRecord(value)) return null;
	const key = str(value.key);
	const title = str(value.title);
	if (!key || !title) return null;
	return {
		key,
		title,
		number: numOrNull(value.number),
		date: numOrNull(value.date),
		link: str(value.link),
		image: str(value.image),
		duration: numOrNull(value.duration),
		description: str(value.description),
	};
}

function itemsFrom(value: unknown): FeedItem[] {
	return Array.isArray(value) ? value.map(itemFrom).filter((item): item is FeedItem => item !== null) : [];
}

function channelFrom(value: unknown): FeedChannel {
	if (!isRecord(value)) return emptyRecord('').channel;
	return { title: str(value.title), image: str(value.image), link: str(value.link), pageable: value.pageable === true };
}

function failureFrom(value: unknown): FeedFailure | null {
	if (!isRecord(value)) return null;
	const code = ERROR_CODES.find((candidate) => candidate === value.code);
	if (!code) return null;
	const status = numOrNull(value.status);
	return status === null ? { code, at: numOrNull(value.at) ?? 0 } : { code, status, at: numOrNull(value.at) ?? 0 };
}

/** A cache file read back; null when it is not one, or belongs to another URL. */
export function recordFrom(raw: unknown, url: string): FeedRecord | null {
	if (!isRecord(raw) || (raw.version !== 1 && raw.version !== 2) || raw.url !== url) return null;
	const nextPage = numOrNull(raw.nextPage);
	return {
		version: raw.version,
		url,
		etag: str(raw.etag),
		lastModified: str(raw.lastModified),
		fetchedAt: numOrNull(raw.fetchedAt) ?? 0,
		error: failureFrom(raw.error),
		channel: channelFrom(raw.channel),
		items: itemsFrom(raw.items),
		older: itemsFrom(raw.older),
		nextPage: nextPage !== null && nextPage >= 2 ? Math.floor(nextPage) : null,
	};
}
