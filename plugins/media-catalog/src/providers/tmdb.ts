import { ALIAS_COUNTRIES } from '../constants';
import type { AliasCountry } from '../constants';
import type { Provider, SearchResult } from '../types';
import { MissingCredentialsError } from './errors';
import { isRecord, positiveInt, records, str, yearOf } from './guards';
import { getJson } from './http';
import { isImdbId } from './imdb';
import { PromiseCache } from './memo';
import { cleanQuery, finalize, imageUrl, uniqueNames } from './results';

/**
 * Movies from The Movie Database (TMDB), the database behind Letterboxd. Its
 * API is documented and free for non-commercial use, and needs a key: the v3
 * API key or the API read access token, both on the API page of a
 * themoviedb.org account. The settings tab shows the attribution TMDB asks for.
 *
 * A search is one call (up to 20 movies, in English, so titles match the ones
 * IMDb gives). The directors and the title of a country come from one details
 * call with the credits and translations appended, shared by both and cached.
 *
 * TVmaze series also ask TMDB for their title in a country, when the key is
 * set: one /find call by the show's IMDb id, then one TV details call with the
 * translations (tmdbShowTitle).
 */

const NAME = 'TMDB';
const API = 'https://api.themoviedb.org/3';
const IMAGES = 'https://image.tmdb.org/t/p';
/** Poster written to the note (about IMDb's SX500) and the one in the result list. */
const COVER_SIZE = 'w500';
const THUMB_SIZE = 'w185';
/** Titles stay the English ones, whatever the app language (as with IMDb). */
const LANGUAGE = 'en-US';
/** TMDB movie ids: positive integers. They go into URLs as they are. */
const MOVIE_ID = /^[1-9]\d*$/;
/** Poster paths as the API gives them ("/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg"). */
const POSTER_PATH = /^\/[\w-]+\.(?:jpe?g|png|webp)$/i;

export function searchUrl(query: string): string {
	return `${API}/search/movie?query=${encodeURIComponent(query)}&include_adult=false&language=${LANGUAGE}&page=1`;
}

/** Details of a checked movie id, with the director credits and the titles by country. */
export function detailsUrl(id: string): string {
	return `${API}/movie/${id}?append_to_response=credits,translations&language=${LANGUAGE}`;
}

/** The TV show with a checked IMDb id ("tt0903747"). */
export function findShowUrl(imdbId: string): string {
	return `${API}/find/${imdbId}?external_source=imdb_id&language=${LANGUAGE}`;
}

/** Details of a checked TV show id, with the names by country. */
export function showDetailsUrl(id: string): string {
	return `${API}/tv/${id}?append_to_response=translations&language=${LANGUAGE}`;
}

/**
 * The request with the key: the API read access token is a JWT (dot-separated
 * parts) and goes as a Bearer token; the v3 API key (32 hex characters) goes
 * as the `api_key` parameter. Either works on every v3 endpoint.
 */
export function authorize(url: string, key: string): { url: string; headers: Record<string, string> } {
	if (key.includes('.')) return { url, headers: { Authorization: `Bearer ${key}` } };
	return { url: `${url}&api_key=${encodeURIComponent(key)}`, headers: {} };
}

/** Image URL of a poster path in `size`, or undefined when there is none. */
export function posterUrl(path: unknown, size: string): string | undefined {
	const value = str(path);
	return value !== undefined && POSTER_PATH.test(value) ? imageUrl(`${IMAGES}/${size}${value}`) : undefined;
}

/**
 * Movies of a search, in the API's order. The result line shows the original
 * title when it differs from the English one (TMDB's search gives no cast).
 */
export function parseTmdbSearch(json: unknown): SearchResult[] {
	if (!isRecord(json)) return [];
	const results: SearchResult[] = [];
	for (const item of records(json.results)) {
		const id = positiveInt(item.id);
		const original = str(item.original_title);
		const title = str(item.title) ?? original;
		if (id === undefined || title === undefined || item.adult === true) continue;
		results.push({
			provider: 'tmdb',
			externalId: String(id),
			kind: 'movie',
			title,
			year: yearOf(item.release_date),
			subtitle: original !== undefined && original.toLowerCase() !== title.toLowerCase() ? original : undefined,
			coverUrl: posterUrl(item.poster_path, COVER_SIZE),
			thumbUrl: posterUrl(item.poster_path, THUMB_SIZE),
			sourceUrl: `https://www.themoviedb.org/movie/${id}`,
		});
	}
	return finalize(results);
}

/** Names of the crew whose job is "Director", in the API's order, each once. [] without credits. */
export function parseTmdbDirectors(details: unknown): string[] {
	const credits = isRecord(details) && isRecord(details.credits) ? details.credits : null;
	if (!credits) return [];
	const names = records(credits.crew)
		.filter((member) => member.job === 'Director')
		.map((member) => str(member.name))
		.filter((name): name is string => name !== undefined);
	return uniqueNames(names);
}

/** Id of the first TV show a /find call gives, or undefined. Movies and people found by the id are ignored. */
export function parseFoundShow(json: unknown): string | undefined {
	const [show] = isRecord(json) ? records(json.tv_results) : [];
	const id = show ? positiveInt(show.id) : undefined;
	return id === undefined ? undefined : String(id);
}

/**
 * Title of the movie (or name of the TV show) in `country`, from details asked
 * in LANGUAGE: the translation in the country's language (ALIAS_COUNTRIES:
 * "pt-BR" for BR) and country. TMDB leaves a translated title empty when it is
 * the main one, so then the US gets the English title and the original
 * language the original title. Null otherwise: other countries of the language
 * are not tried, since Portugal and Brazil, or Spain and Mexico, often release
 * a film under different titles. A movie has `title` and `original_title`, a
 * TV show `name` and `original_name`.
 */
export function pickTmdbTitle(details: unknown, country: AliasCountry, media: 'movie' | 'tv' = 'movie'): string | null {
	if (!isRecord(details)) return null;
	const key = media === 'tv' ? 'name' : 'title';
	const locale = ALIAS_COUNTRIES[country];
	const language = locale.split('-')[0] ?? '';
	const translations = isRecord(details.translations) ? records(details.translations.translations) : [];
	const match = translations.find(
		(entry) => str(entry.iso_639_1)?.toLowerCase() === language && str(entry.iso_3166_1)?.toUpperCase() === country,
	);
	const translated = match && isRecord(match.data) ? str(match.data[key]) : undefined;
	if (translated !== undefined) return translated;
	if (locale === LANGUAGE) return str(details[key]) ?? null;
	if (str(details.original_language)?.toLowerCase() === language) return str(details[`original_${key}`]) ?? null;
	return null;
}

/** GET a TMDB URL with the key (see authorize). Without a key: MissingCredentialsError. */
export type TmdbGet = (url: string) => Promise<unknown>;

export function tmdbGet(apiKey: () => string | null): TmdbGet {
	return async (url) => {
		const key = apiKey()?.trim();
		if (!key) throw new MissingCredentialsError(NAME);
		const authorized = authorize(url, key);
		return getJson(authorized.url, authorized.headers);
	};
}

/**
 * Name of a TV show in `country`, found by its IMDb id: null when TMDB does
 * not know the id or has no name for the country (see pickTmdbTitle).
 */
export async function tmdbShowTitle(get: TmdbGet, imdbId: string, country: AliasCountry): Promise<string | null> {
	if (!isImdbId(imdbId)) return null;
	const id = parseFoundShow(await get(findShowUrl(imdbId)));
	return id === undefined ? null : pickTmdbTitle(await get(showDetailsUrl(id)), country, 'tv');
}

export function createTmdb(apiKey: () => string | null): Provider {
	// Directors and the title of a country share one details call per movie. Failures are retried.
	const detailsCache = new PromiseCache<unknown>({ max: 50, ttlMs: 10 * 60_000 });
	const request = tmdbGet(apiKey);
	const details = (id: string) => detailsCache.get(id, () => request(detailsUrl(id)));
	return {
		id: 'tmdb',
		name: NAME,
		kinds: ['movie'],
		async search(query: string): Promise<SearchResult[]> {
			const cleaned = cleanQuery(query);
			if (cleaned === null) return [];
			return parseTmdbSearch(await request(searchUrl(cleaned)));
		},
		async directors(result: SearchResult): Promise<string[]> {
			if (!MOVIE_ID.test(result.externalId)) return [];
			return parseTmdbDirectors(await details(result.externalId));
		},
		async localizedTitle(result: SearchResult, country: AliasCountry): Promise<string | null> {
			if (!MOVIE_ID.test(result.externalId)) return null;
			return pickTmdbTitle(await details(result.externalId), country);
		},
	};
}
