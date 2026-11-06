// Bundled and run by scripts/fixtures.mjs (esbuild, `obsidian` swapped for the test stub).
// Reads the fictional feeds of fixtures/, dates them relative to now, and writes the cache
// files the plugin would have written after reading them.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOMParser } from '@xmldom/xmldom';
import { applyFeed, cacheFileName, emptyRecord } from '../src/feeds/cache';
import { readFeed } from '../src/feeds/xml';

const DAY = 86_400_000;
const [fixturesDir, cacheDir] = process.argv.slice(2);
if (!fixturesDir || !cacheDir) throw new Error('usage: fixtures-cache <fixtures dir> <cache dir>');

const parse = (text: string): Document => new DOMParser({ onError: () => undefined }).parseFromString(text, 'application/xml') as unknown as Document;
const feeds = JSON.parse(readFileSync(join(fixturesDir, 'feeds.json'), 'utf8')) as Record<string, string>;
const now = Date.now();

/** `{{daysAgo:N}}` → N days before now, at noon UTC (the same day in any Brazilian time zone). */
function dated(text: string): string {
	return text.replace(/\{\{daysAgo:(\d+)\}\}/g, (_match, days: string) => {
		const date = new Date(now - Number(days) * DAY);
		date.setUTCHours(12, 0, 0, 0);
		return date.toUTCString();
	});
}

mkdirSync(cacheDir, { recursive: true });
for (const [url, file] of Object.entries(feeds)) {
	const feed = readFeed(dated(readFileSync(join(fixturesDir, file), 'utf8')), parse);
	const record = applyFeed(emptyRecord(url), feed, { etag: '', lastModified: '' }, now);
	writeFileSync(join(cacheDir, cacheFileName(url)), JSON.stringify(record));
	console.log(`✔ ${url}: ${feed.items.length} episodes (${file})`);
}
