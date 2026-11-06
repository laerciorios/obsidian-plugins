import type { ParsedFeed } from '../types';
import { NotAFeedError, parseFeedDocument } from './parser';

export type XmlParser = (text: string) => Document;

/** DOMParser exists on desktop and mobile; the tests pass their own parser. */
export const parseXml: XmlParser = (text) => new DOMParser().parseFromString(text, 'application/xml');

/** Text of a feed → channel and items. Throws NotAFeedError when the text is not RSS. */
export function readFeed(text: string, parse: XmlParser = parseXml): ParsedFeed {
	let doc: Document;
	try {
		doc = parse(text.replace(/^\uFEFF/, '').trimStart());
	} catch (error) {
		throw new NotAFeedError(error instanceof Error ? error.message : 'unreadable XML');
	}
	return parseFeedDocument(doc);
}
