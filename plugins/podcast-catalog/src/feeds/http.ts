import { requestUrl } from 'obsidian';
import type { RequestUrlParam, RequestUrlResponse } from 'obsidian';
import { FEED_ACCEPT, PAGE_PARAM, REQUEST_TIMEOUT_MS } from '../constants';
import { FeedError } from './errors';

/**
 * The only module that touches the network. A URL is requested only when it
 * is https and its feed (the URL without `?paged=N`) is allowed: the
 * `source_url` of a podcast note, or a feed the user typed or pasted in this
 * session. Requests only run from what the user does (the modal open, the
 * refresh command, "Load older", a pasted feed). Obsidian's requestUrl
 * follows redirects on its own, so the hops are not checked one by one.
 * The User-Agent names the plugin: some feeds refuse browser user agents.
 */

/** The feed of a URL: trimmed and parsed, without `paged`. Null when it is not a URL. */
export function feedBaseUrl(url: string): string | null {
	try {
		const parsed = new URL(url.trim());
		parsed.searchParams.delete(PAGE_PARAM);
		parsed.hash = '';
		return parsed.href;
	} catch {
		return null;
	}
}

/** Page `page` of a paged feed (`page` >= 2). */
export function pageUrl(url: string, page: number): string {
	const parsed = new URL(url);
	parsed.searchParams.set(PAGE_PARAM, String(page));
	return parsed.href;
}

export function isHttps(url: string): boolean {
	try {
		return new URL(url.trim()).protocol === 'https:';
	} catch {
		return false;
	}
}

export type Requester = (request: RequestUrlParam) => Promise<RequestUrlResponse>;

export interface FetchOptions {
	/** Validators of the cached copy: sent as If-None-Match and If-Modified-Since. */
	etag?: string;
	lastModified?: string;
	userAgent: string;
	/** Is this feed (see feedBaseUrl) one the plugin may read? */
	isAllowed: (feed: string) => boolean;
	/** Tests replace requestUrl. */
	request?: Requester;
	/** 0: no timeout (tests). */
	timeoutMs?: number;
}

export type FetchResult = { status: 'not-modified' } | { status: 'ok'; text: string; etag: string; lastModified: string };

function header(response: RequestUrlResponse, name: string): string {
	const wanted = name.toLowerCase();
	const entry = Object.entries(response.headers ?? {}).find(([key]) => key.toLowerCase() === wanted);
	return entry?.[1]?.trim() ?? '';
}

async function withTimeout<T>(promise: Promise<T>, ms: number, url: string): Promise<T> {
	if (ms <= 0) return promise;
	let timer = 0;
	const timeout = new Promise<never>((_resolve, reject) => {
		timer = window.setTimeout(() => reject(new FeedError('timeout', url)), ms);
	});
	try {
		return await Promise.race([promise, timeout]);
	} finally {
		window.clearTimeout(timer);
	}
}

/** GET a feed, conditionally when validators are given. 304 → not-modified; errors → FeedError. */
export async function fetchFeed(url: string, options: FetchOptions): Promise<FetchResult> {
	if (!isHttps(url)) throw new FeedError('insecure', url);
	const feed = feedBaseUrl(url);
	if (feed === null || !options.isAllowed(feed)) throw new FeedError('blocked', url);

	const headers: Record<string, string> = { 'User-Agent': options.userAgent, Accept: FEED_ACCEPT };
	if (options.etag) headers['If-None-Match'] = options.etag;
	if (options.lastModified) headers['If-Modified-Since'] = options.lastModified;
	const request = options.request ?? requestUrl;
	let response: RequestUrlResponse;
	try {
		response = await withTimeout(request({ url, method: 'GET', headers, throw: false }), options.timeoutMs ?? REQUEST_TIMEOUT_MS, url);
	} catch (error) {
		if (error instanceof FeedError) throw error;
		throw new FeedError('network', url);
	}
	if (response.status === 304) return { status: 'not-modified' };
	if (response.status < 200 || response.status >= 300) throw new FeedError('http', url, response.status);
	let text: string;
	try {
		text = response.text;
	} catch {
		throw new FeedError('invalid', url);
	}
	return { status: 'ok', text, etag: header(response, 'etag'), lastModified: header(response, 'last-modified') };
}
