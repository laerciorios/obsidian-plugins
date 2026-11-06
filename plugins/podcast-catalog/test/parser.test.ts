import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NotAFeedError, parseDate, parseDuration, parseEpisodeNumber } from '../src/feeds/parser';
import { readFeed } from '../src/feeds/xml';
import { parseXml, rss } from './feeds';

describe('readFeed', () => {
	it('reads the channel and the items, with and without itunes:episode', () => {
		const feed = readFeed(
			rss([
				{
					title: 'Órbita #321: Lagoa Rasa',
					guid: 'https://radiopixel.example/?p=321',
					link: 'https://radiopixel.example/orbita-321/',
					pubDate: 'Wed, 04 Mar 2026 10:15:53 +0000',
					duration: '2:05:09',
					image: 'https://radiopixel.example/orbita321.jpg',
				},
				{ title: 'Lua: a crise da colônia', guid: 'a1b2', pubDate: 'Fri, 06 Mar 2026 03:16:16 +0000', episode: '512', duration: '1663' },
			]),
			parseXml,
		);
		assert.deepEqual(feed.channel, {
			title: 'Rádio Pixel - Jogos e Conversa',
			image: 'https://radiopixel.example/capa.png',
			link: 'https://radiopixel.example',
			pageable: true,
		});
		assert.equal(feed.items.length, 2);
		assert.deepEqual(feed.items[0], {
			key: 'https://radiopixel.example/?p=321',
			title: 'Órbita #321: Lagoa Rasa',
			number: null,
			date: Date.UTC(2026, 2, 4, 10, 15, 53),
			link: 'https://radiopixel.example/orbita-321/',
			image: 'https://radiopixel.example/orbita321.jpg',
			duration: 2 * 3600 + 5 * 60 + 9,
			description: 'Descrição curta do episódio.',
		});
		assert.equal(feed.items[1]?.number, 512);
		assert.equal(feed.items[1]?.duration, 1663);
		assert.equal(feed.items[1]?.link, '');
		assert.equal(feed.items[1]?.image, '');
	});

	it('keys an item without guid by its link, then by title and date', () => {
		const feed = readFeed(
			rss([
				{ title: 'Sem guid', link: 'https://mesadebar.example/ep/9', pubDate: 'Fri, 30 Oct 2026 12:32:00 -0000' },
				{ title: 'Sem nada', pubDate: 'Fri, 30 Oct 2026 12:32:00 -0000' },
			]),
			parseXml,
		);
		assert.equal(feed.items[0]?.key, 'https://mesadebar.example/ep/9');
		assert.equal(feed.items[1]?.key, `Sem nada|${Date.UTC(2026, 9, 30, 12, 32)}`);
	});

	it('drops repeated items and items without a title', () => {
		const feed = readFeed(
			rss([
				{ title: 'Um', guid: 'x' },
				{ title: 'Um de novo', guid: 'x' },
				{ title: '   ', guid: 'y' },
			]),
			parseXml,
		);
		assert.deepEqual(
			feed.items.map((item) => item.title),
			['Um'],
		);
	});

	it('says when a feed declares a single page', () => {
		const single = rss([], { extra: '<atom:link rel="first" href="https://a.example/feed?page=1"/><atom:link rel="last" href="https://a.example/feed?page=1"/>' });
		assert.equal(readFeed(single, parseXml).channel.pageable, false);
		const paged = rss([], { extra: '<atom:link rel="next" href="https://a.example/feed?page=2"/><atom:link rel="last" href="https://a.example/feed?page=9"/>' });
		assert.equal(readFeed(paged, parseXml).channel.pageable, true);
	});

	it('refuses what is not RSS', () => {
		assert.throws(() => readFeed('<html><body>site</body></html>', parseXml), NotAFeedError);
		assert.throws(() => readFeed('{"items": []}', parseXml), NotAFeedError);
	});
});

describe('field parsers', () => {
	it('durations', () => {
		assert.equal(parseDuration('21311'), 21311);
		assert.equal(parseDuration('01:23:22'), 5002);
		assert.equal(parseDuration('50:45'), 3045);
		assert.equal(parseDuration(''), null);
		assert.equal(parseDuration('uma hora'), null);
	});

	it('dates, with -0000 too', () => {
		assert.equal(parseDate('Fri, 06 Nov 2026 13:06:00 -0000'), Date.UTC(2026, 10, 6, 13, 6));
		assert.equal(parseDate('Sat, 31 Oct 2026 19:30:37 GMT'), Date.UTC(2026, 9, 31, 19, 30, 37));
		assert.equal(parseDate('ontem'), null);
	});

	it('episode numbers', () => {
		assert.equal(parseEpisodeNumber('112'), 112);
		assert.equal(parseEpisodeNumber('0'), null);
		assert.equal(parseEpisodeNumber('12a'), null);
	});
});
