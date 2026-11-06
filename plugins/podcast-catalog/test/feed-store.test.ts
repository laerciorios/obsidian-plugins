import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DataAdapter, RequestUrlParam, RequestUrlResponse } from 'obsidian';
import { FeedError } from '../src/feeds/errors';
import { FeedStore } from '../src/feeds/feed-store';
import { feedBaseUrl, fetchFeed, pageUrl } from '../src/feeds/http';
import { parseXml, rss } from './feeds';

const FEED = 'https://radiopixel.example/feed/podcast';

function response(status: number, text = '', headers: Record<string, string> = {}): RequestUrlResponse {
	return { status, text, headers, arrayBuffer: new ArrayBuffer(0), json: null } as unknown as RequestUrlResponse;
}

/** A server: answers by URL, records every request. */
function server(handler: (request: RequestUrlParam) => RequestUrlResponse): { request: (request: RequestUrlParam) => Promise<RequestUrlResponse>; calls: RequestUrlParam[] } {
	const calls: RequestUrlParam[] = [];
	return {
		calls,
		request: (request) => {
			calls.push(request);
			return Promise.resolve(handler(request));
		},
	};
}

function memoryAdapter(): { adapter: DataAdapter; files: Map<string, string> } {
	const files = new Map<string, string>();
	const folders = new Set<string>();
	const adapter = {
		exists: (path: string) => Promise.resolve(files.has(path) || folders.has(path)),
		read: (path: string) => Promise.resolve(files.get(path) ?? ''),
		write: (path: string, data: string) => {
			files.set(path, data);
			return Promise.resolve();
		},
		mkdir: (path: string) => {
			folders.add(path);
			return Promise.resolve();
		},
	};
	return { adapter: adapter as unknown as DataAdapter, files };
}

const options = { userAgent: 'PodcastCatalog/0.1.0', isAllowed: (feed: string) => feed === FEED, timeoutMs: 0 };

describe('fetchFeed', () => {
	it('names the plugin and asks for RSS, conditionally when validators are given', async () => {
		const fake = server(() => response(200, 'xml', { ETag: '"v1"', 'Last-Modified': 'Wed, 04 Mar 2026 10:15:53 GMT' }));
		const result = await fetchFeed(FEED, { ...options, request: fake.request, etag: '"v0"', lastModified: 'Tue, 03 Mar 2026 10:00:00 GMT' });
		assert.deepEqual(result, { status: 'ok', text: 'xml', etag: '"v1"', lastModified: 'Wed, 04 Mar 2026 10:15:53 GMT' });
		const headers = fake.calls[0]?.headers ?? {};
		assert.equal(headers['User-Agent'], 'PodcastCatalog/0.1.0');
		assert.match(headers.Accept ?? '', /^application\/rss\+xml/);
		assert.equal(headers['If-None-Match'], '"v0"');
		assert.equal(headers['If-Modified-Since'], 'Tue, 03 Mar 2026 10:00:00 GMT');
	});

	it('turns 304 into not-modified', async () => {
		const fake = server(() => response(304));
		assert.deepEqual(await fetchFeed(FEED, { ...options, request: fake.request, etag: '"v1"' }), { status: 'not-modified' });
	});

	it('refuses http and URLs that are not a podcast feed, before any request', async () => {
		const fake = server(() => response(200, 'xml'));
		await assert.rejects(fetchFeed('http://radiopixel.example/feed/podcast', { ...options, request: fake.request }), (error) => error instanceof FeedError && error.code === 'insecure');
		await assert.rejects(fetchFeed('https://outro.example/feed', { ...options, request: fake.request }), (error) => error instanceof FeedError && error.code === 'blocked');
		assert.equal(fake.calls.length, 0);
	});

	it('allows the pages of an allowed feed', async () => {
		const fake = server(() => response(200, 'xml'));
		await fetchFeed(pageUrl(FEED, 2), { ...options, request: fake.request });
		assert.equal(fake.calls[0]?.url, `${FEED}?paged=2`);
		assert.equal(feedBaseUrl(`${FEED}?paged=3`), FEED);
	});

	it('reports error statuses and failed requests', async () => {
		await assert.rejects(
			fetchFeed(FEED, { ...options, request: server(() => response(406)).request }),
			(error) => error instanceof FeedError && error.code === 'http' && error.status === 406,
		);
		await assert.rejects(
			fetchFeed(FEED, { ...options, request: () => Promise.reject(new Error('offline')) }),
			(error) => error instanceof FeedError && error.code === 'network',
		);
	});
});

describe('FeedStore', () => {
	const xml = rss([
		{ title: 'Órbita #321: Lagoa Rasa', guid: 'g321', pubDate: 'Wed, 04 Mar 2026 10:15:53 +0000' },
		{ title: 'Órbita #320: Cometa', guid: 'g320', pubDate: 'Wed, 25 Feb 2026 10:15:53 +0000' },
	]);

	function store(handler: (request: RequestUrlParam) => RequestUrlResponse, now = 1_000) {
		const fake = server(handler);
		const memory = memoryAdapter();
		const feeds = new FeedStore({
			adapter: memory.adapter,
			dir: '.obsidian/plugins/podcast-catalog/cache',
			userAgent: 'PodcastCatalog/0.1.0',
			podcastFeeds: () => new Set([FEED]),
			request: fake.request,
			parse: parseXml,
			timeoutMs: 0,
			now: () => now,
		});
		return { feeds, fake, memory };
	}

	it('caches a feed, then a second read without changes is a 304 that keeps the cache', async () => {
		const { feeds, fake, memory } = store((request) => (request.headers?.['If-None-Match'] === '"v1"' ? response(304) : response(200, xml, { etag: '"v1"' })));
		const first = await feeds.refresh(FEED);
		assert.equal(first.items.length, 2);
		assert.equal(first.error, null);
		assert.equal(memory.files.size, 1);
		const saved = [...memory.files.values()][0] ?? '';
		assert.ok(saved.includes('Descrição curta do episódio.'), 'descriptions are cached as plain text');
		assert.ok(!saved.includes('<strong>'), 'without their HTML');

		const second = await feeds.refresh(FEED);
		assert.equal(fake.calls.length, 2);
		assert.equal(fake.calls[1]?.headers?.['If-None-Match'], '"v1"');
		assert.deepEqual(second.items, first.items);
	});

	it('reads the cache back in a new session without a request', async () => {
		const { feeds, memory } = store(() => response(200, xml, { etag: '"v1"' }));
		await feeds.refresh(FEED);
		const fake = server(() => response(500));
		const again = new FeedStore({
			adapter: memory.adapter,
			dir: '.obsidian/plugins/podcast-catalog/cache',
			userAgent: 'PodcastCatalog/0.1.0',
			podcastFeeds: () => new Set([FEED]),
			request: fake.request,
			parse: parseXml,
			timeoutMs: 0,
			now: () => 2_000,
		});
		await again.loadAll([FEED]);
		assert.equal(again.get(FEED)?.items.length, 2);
		assert.equal(fake.calls.length, 0);
		assert.equal(again.isStale(FEED, 60_000), false);
		assert.equal(again.isStale(FEED, 500), true);
	});

	it('keeps the items and records the error when a read fails', async () => {
		let fail = false;
		const { feeds } = store(() => (fail ? response(503) : response(200, xml)));
		await feeds.refresh(FEED);
		fail = true;
		const record = await feeds.refresh(FEED);
		assert.equal(record.items.length, 2);
		assert.deepEqual(record.error && { code: record.error.code, status: record.error.status }, { code: 'http', status: 503 });
	});

	it('loads older pages until one brings nothing new', async () => {
		const page2 = rss([{ title: 'Órbita #319: Vela', guid: 'g319' }]);
		const { feeds, fake } = store((request) => {
			if (request.url.endsWith('paged=2')) return response(200, page2);
			if (request.url.endsWith('paged=3')) return response(200, page2);
			return response(200, xml);
		});
		await feeds.refresh(FEED);
		assert.equal(feeds.hasOlder(FEED), true);
		assert.deepEqual(await feeds.loadOlder(FEED), { added: 1, ended: false });
		assert.equal(feeds.get(FEED)?.older[0]?.title, 'Órbita #319: Vela');
		assert.deepEqual(await feeds.loadOlder(FEED), { added: 0, ended: true });
		assert.equal(feeds.hasOlder(FEED), false);
		assert.equal(fake.calls.length, 3);
	});

	it('ends the pages on a 404', async () => {
		const { feeds } = store((request) => (request.url.includes('paged') ? response(404) : response(200, xml)));
		await feeds.refresh(FEED);
		assert.deepEqual(await feeds.loadOlder(FEED), { added: 0, ended: true });
	});

	it('reads a typed feed once without saving it, until persisted', async () => {
		const other = 'https://mesadebar.example/rss';
		const { feeds, memory } = store(() => response(200, xml));
		assert.equal((await feeds.refresh(other)).error?.code, 'blocked');
		feeds.allow(other);
		const record = await feeds.refresh(other);
		assert.equal(record.items.length, 2);
		assert.equal(memory.files.size, 0);
		await feeds.persist(other);
		assert.equal(memory.files.size, 1);
	});
});
