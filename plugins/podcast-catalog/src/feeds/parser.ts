import { htmlToText } from '../episodes/description';
import type { FeedChannel, FeedItem, ParsedFeed } from '../types';

/**
 * RSS 2.0 with the `itunes` and `content` namespaces, read from a DOM
 * Document (DOMParser with application/xml: desktop and mobile). Only DOM
 * Level 2 calls are used (childNodes, localName, namespaceURI, textContent,
 * getAttribute), so the tests can run it on any XML DOM. Descriptions
 * become plain text (htmlToText): their HTML is never parsed as a document.
 */

const ITUNES_NS = 'http://www.itunes.com/dtds/podcast-1.0.dtd';
const ATOM_NS = 'http://www.w3.org/2005/Atom';
const CONTENT_NS = 'http://purl.org/rss/1.0/modules/content/';
const ELEMENT_NODE = 1;

/** The thrown error of a document that is not an RSS feed. */
export class NotAFeedError extends Error {
	constructor(reason: string) {
		super(reason);
	}
}

function elementsOf(parent: Node): Element[] {
	const out: Element[] = [];
	const nodes = parent.childNodes;
	for (let index = 0; index < nodes.length; index++) {
		const node = nodes.item(index);
		if (node && node.nodeType === ELEMENT_NODE) out.push(node as Element);
	}
	return out;
}

/** A child in no namespace (RSS) or in `ns`. */
function child(parent: Node, name: string, ns: string | null = null): Element | null {
	return elementsOf(parent).find((el) => el.localName === name && (el.namespaceURI ?? null) === ns) ?? null;
}

function text(el: Element | null): string {
	return el?.textContent?.trim() ?? '';
}

function httpUrl(value: string | null | undefined): string {
	const url = value?.trim() ?? '';
	return /^https?:\/\//i.test(url) ? url : '';
}

/** `itunes:episode`: a positive integer, or null. */
export function parseEpisodeNumber(value: string): number | null {
	if (!/^\d+$/.test(value.trim())) return null;
	const number = Number(value);
	return number >= 1 ? number : null;
}

/** `itunes:duration`: "21311", "1:23:22", "50:45" → seconds; null when unreadable. */
export function parseDuration(value: string): number | null {
	const trimmed = value.trim();
	if (!trimmed) return null;
	if (/^\d+(?:\.\d+)?$/.test(trimmed)) return Math.round(Number(trimmed));
	if (!/^\d+(?::\d{1,2}){1,2}$/.test(trimmed)) return null;
	return trimmed.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

/** `pubDate` (RFC 822, as feeds write it) → epoch ms; null when unreadable. */
export function parseDate(value: string): number | null {
	const trimmed = value.trim();
	if (!trimmed) return null;
	// "-0000" is "+0000" for Date.parse.
	const ms = Date.parse(trimmed.replace(/-0000$/, '+0000'));
	return Number.isFinite(ms) ? ms : null;
}

function itemOf(el: Element): FeedItem | null {
	const title = text(child(el, 'title')).replace(/\s+/g, ' ');
	if (!title) return null;
	const date = parseDate(text(child(el, 'pubDate')));
	const link = httpUrl(text(child(el, 'link')));
	const guid = text(child(el, 'guid'));
	return {
		key: guid || link || `${title}|${date ?? ''}`,
		title,
		number: parseEpisodeNumber(text(child(el, 'episode', ITUNES_NS))),
		date,
		link,
		image: httpUrl(child(el, 'image', ITUNES_NS)?.getAttribute('href')),
		duration: parseDuration(text(child(el, 'duration', ITUNES_NS))),
		description: descriptionOf(el),
	};
}

/** The fullest description of an item: `content:encoded`, else `description`, else `itunes:summary`. */
function descriptionOf(el: Element): string {
	const html = text(child(el, 'encoded', CONTENT_NS)) || text(child(el, 'description')) || text(child(el, 'summary', ITUNES_NS));
	return html ? htmlToText(html) : '';
}

function channelOf(channel: Element): FeedChannel {
	const image = httpUrl(child(channel, 'image', ITUNES_NS)?.getAttribute('href')) || httpUrl(text(child(child(channel, 'image') ?? channel, 'url')));
	const relations = new Set(
		elementsOf(channel)
			.filter((el) => el.localName === 'link' && el.namespaceURI === ATOM_NS)
			.map((el) => el.getAttribute('rel') ?? ''),
	);
	return {
		title: text(child(channel, 'title')).replace(/\s+/g, ' '),
		image,
		link: httpUrl(text(child(channel, 'link'))),
		// RFC 5005: a `last` page without a `next` one says this is all. Other feeds
		// may take `?paged=N` (WordPress); one that ignores it repeats itself, which ends the pages.
		pageable: relations.has('next') || !relations.has('last'),
	};
}

/** The channel and its items, in feed order. Throws NotAFeedError when `doc` is not RSS. */
export function parseFeedDocument(doc: Document): ParsedFeed {
	const root = doc.documentElement;
	if (!root || root.localName === 'parsererror' || doc.getElementsByTagName('parsererror').length > 0) {
		throw new NotAFeedError('not well-formed XML');
	}
	if (root.localName !== 'rss') throw new NotAFeedError(`root is <${root.localName}>`);
	const channel = child(root, 'channel');
	if (!channel) throw new NotAFeedError('no <channel>');
	const items: FeedItem[] = [];
	const seen = new Set<string>();
	for (const el of elementsOf(channel)) {
		if (el.localName !== 'item' || el.namespaceURI) continue;
		const item = itemOf(el);
		if (!item || seen.has(item.key)) continue;
		seen.add(item.key);
		items.push(item);
	}
	return { channel: channelOf(channel), items };
}
