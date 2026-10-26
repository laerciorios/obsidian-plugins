import type { Provider, SearchResult } from '../types';
import { HttpError, MissingCredentialsError } from './errors';
import { isRecord, num, records, str, strings, yearOf } from './guards';
import { getJson } from './http';
import { cleanQuery, credentialRefused, finalize, imageUrl, joinNames, uniqueNames } from './results';

/**
 * Books from Google Books: editions (Brazilian ones included), page count and
 * cover. Needs an API key: keyless calls get "429, quota 0".
 *
 * The query is plain words (the API matches all of them anywhere in the
 * volume). Field keywords are not used: a query made only of "intitle:"/"isbn:"
 * terms answers totalItems 0 (seen 2026-10), and mixing them with plain words
 * still misses one-word titles. Instead the plugin asks for the API's maximum
 * and moves the titles that contain every word to the top (see rankByTitle).
 */

const NAME = 'Google Books';
/** Width of the cover written to the note (the API thumbnail is 128 px wide). */
const COVER_WIDTH = 'w500';
/** The API's maximum page size; the list shown is still capped at MAX_RESULTS. */
const FETCH_RESULTS = 40;
/** The API often answers 503 to a request that works a moment later. */
const RETRIES = 2;
const RETRY_DELAY_MS = 600;

/** Words of the query, punctuation dropped ("Duna: o messias" → ["Duna", "o", "messias"]). */
export function searchWords(query: string): string[] {
	return query.split(/[^\p{L}\p{N}'-]+/u).filter((word) => word.length > 0);
}

export function volumesUrl(words: readonly string[], key: string): string {
	return (
		`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(words.join(' '))}` +
		`&maxResults=${FETCH_RESULTS}&printType=books&key=${encodeURIComponent(key)}`
	);
}

/** Lowercased words without accents or punctuation ("Anéis," → "aneis"). */
function foldWords(text: string): string[] {
	return text
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.split(/[^\p{L}\p{N}]+/u)
		.filter((word) => word.length > 0);
}

/**
 * Results whose title has every query word (as a whole word or the start of
 * one, ignoring case and accents) first, the others after them, each group in
 * the API's order. The subtitle line is not checked.
 */
export function rankByTitle(results: SearchResult[], words: readonly string[]): SearchResult[] {
	const wanted = foldWords(words.join(' '));
	const inTitle = (result: SearchResult) => {
		const title = foldWords(result.title);
		return wanted.every((word) => title.some((titleWord) => titleWord.startsWith(word)));
	};
	return [...results.filter(inTitle), ...results.filter((result) => !inTitle(result))];
}

async function fetchVolumes(url: string): Promise<unknown> {
	for (let attempt = 0; ; attempt++) {
		try {
			return await getJson(url);
		} catch (error) {
			if (!(error instanceof HttpError && error.status === 503) || attempt >= RETRIES) throw error;
			await new Promise((resolve) => window.setTimeout(resolve, RETRY_DELAY_MS));
		}
	}
}

/**
 * The API gives "http://books.google.com/books/content?id=…&zoom=1&edge=curl…":
 * force https, drop the page-curl effect, keep zoom=1 (other zooms may be
 * missing for a volume). `width` asks the image server for a bigger copy.
 */
export function cleanCover(raw: string | undefined, width?: string): string | undefined {
	if (raw === undefined) return undefined;
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return undefined;
	}
	url.protocol = 'https:';
	url.searchParams.delete('edge');
	url.searchParams.set('zoom', '1');
	if (width !== undefined) url.searchParams.set('fife', width);
	return imageUrl(url.toString());
}

function pickIsbn(identifiers: unknown): string | undefined {
	const list = records(identifiers);
	const find = (type: string) => str(list.find((item) => item.type === type)?.identifier);
	return find('ISBN_13') ?? find('ISBN_10');
}

/** Every volume with an id and a title, in the API's order (search() ranks, dedupes and caps them). */
export function parseGoogleBooks(json: unknown): SearchResult[] {
	if (!isRecord(json)) return [];
	const results: SearchResult[] = [];
	for (const item of records(json.items)) {
		const id = str(item.id);
		const info = isRecord(item.volumeInfo) ? item.volumeInfo : null;
		const title = info ? str(info.title) : undefined;
		if (!id || !info || !title) continue;
		const authors = uniqueNames(strings(info.authors));
		const pages = num(info.pageCount);
		const links = isRecord(info.imageLinks) ? info.imageLinks : {};
		const thumbnail = str(links.thumbnail) ?? str(links.smallThumbnail);
		// The note keeps the edition title; the subtitle only goes to the result line.
		const meta = [str(info.subtitle), joinNames(authors)].filter((part) => part !== undefined);
		results.push({
			provider: 'google-books',
			externalId: id,
			kind: 'book',
			title,
			year: yearOf(info.publishedDate),
			subtitle: meta.length > 0 ? meta.join(' · ') : undefined,
			coverUrl: cleanCover(thumbnail, COVER_WIDTH),
			thumbUrl: cleanCover(thumbnail),
			sourceUrl: `https://books.google.com/books?id=${encodeURIComponent(id)}`,
			details: {
				authors,
				pages: pages !== undefined && pages > 0 ? pages : undefined,
				isbn: pickIsbn(info.industryIdentifiers),
			},
		});
	}
	return results;
}

export function createGoogleBooks(apiKey: () => string | null): Provider {
	return {
		id: 'google-books',
		name: NAME,
		kinds: ['book'],
		async search(query: string): Promise<SearchResult[]> {
			const words = searchWords(cleanQuery(query) ?? '');
			if (words.length === 0) return [];
			const key = apiKey()?.trim();
			if (!key) throw new MissingCredentialsError(NAME);
			try {
				const results = parseGoogleBooks(await fetchVolumes(volumesUrl(words, key)));
				return finalize(rankByTitle(results, words));
			} catch (error) {
				throw credentialRefused(error);
			}
		},
	};
}
