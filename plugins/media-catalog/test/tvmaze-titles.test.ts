import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { HttpError } from '../src/providers/errors';
import { createTvmaze } from '../src/providers/tvmaze';
import type { SearchResult } from '../src/types';

/** A fictional show, with the ids TVmaze, IMDb and TMDB would give it. */
const SHOW = 'https://api.tvmaze.com/shows/2468';
const AKAS = `${SHOW}/akas`;
const IMDB = 'https://caching.graphql.imdb.com/';
const FIND = 'https://api.themoviedb.org/3/find/tt7654321?external_source=imdb_id&language=en-US';
const TV = 'https://api.themoviedb.org/3/tv/4321?append_to_response=translations&language=en-US';
const KEY = '0123456789abcdef0123456789abcdef';

interface Answer {
	status: number;
	json?: unknown;
}

const TMDB_SHOW = {
	id: 4321,
	name: 'Wild Garden',
	original_name: 'Horta Selvagem',
	original_language: 'es',
	translations: { translations: [{ iso_3166_1: 'BR', iso_639_1: 'pt', data: { name: 'Horta Brava' } }] },
};

/** Answers by URL (without the TMDB key) and the requests made, as "<method> <url>". */
function serve(answers: Record<string, Answer>): string[] {
	const asked: string[] = [];
	(globalThis as { __requestUrl?: unknown }).__requestUrl = ({ url, method }: { url: string; method: string }): Answer => {
		const plain = url.replace(`&api_key=${KEY}`, '');
		asked.push(`${method} ${plain}`);
		return answers[plain] ?? { status: 404 };
	};
	return asked;
}

function show(details?: SearchResult['details']): SearchResult {
	return { provider: 'tvmaze', externalId: '2468', kind: 'series', title: 'Wild Garden', details };
}

afterEach(() => {
	delete (globalThis as { __requestUrl?: unknown }).__requestUrl;
});

describe('TVmaze: title of a country', () => {
	test('the akas of the country: nothing else is asked', async () => {
		const asked = serve({ [AKAS]: { status: 200, json: [{ name: 'Horta Brava', country: { code: 'BR' } }] } });
		assert.equal(await createTvmaze(() => KEY).localizedTitle?.(show({ imdbId: 'tt7654321' }), 'BR'), 'Horta Brava');
		assert.deepEqual(asked, [`GET ${AKAS}`]);
	});

	test('no akas and IMDb refused: TMDB by the IMDb id, when the key is set', async () => {
		const asked = serve({
			[AKAS]: { status: 200, json: [] },
			[IMDB]: { status: 403 },
			[FIND]: { status: 200, json: { movie_results: [], tv_results: [{ id: 4321 }] } },
			[TV]: { status: 200, json: TMDB_SHOW },
		});
		assert.equal(await createTvmaze(() => KEY).localizedTitle?.(show({ imdbId: 'tt7654321' }), 'BR'), 'Horta Brava');
		assert.deepEqual(asked, [`GET ${AKAS}`, `POST ${IMDB}`, `GET ${FIND}`, `GET ${TV}`]);
	});

	test('without a TMDB key, TMDB is not asked and the IMDb failure comes back', async () => {
		const asked = serve({ [AKAS]: { status: 200, json: [] }, [IMDB]: { status: 403 } });
		await assert.rejects(createTvmaze(() => null).localizedTitle?.(show({ imdbId: 'tt7654321' }), 'BR') ?? Promise.resolve(), HttpError);
		assert.deepEqual(asked, [`GET ${AKAS}`, `POST ${IMDB}`]);
	});

	test('a result without the IMDb id: the show is asked once for it', async () => {
		const asked = serve({
			[AKAS]: { status: 200, json: [] },
			[SHOW]: { status: 200, json: { id: 2468, externals: { imdb: 'tt7654321' } } },
			[IMDB]: { status: 200, json: { data: { title: null } } },
			[FIND]: { status: 200, json: { tv_results: [{ id: 4321 }] } },
			[TV]: { status: 200, json: TMDB_SHOW },
		});
		assert.equal(await createTvmaze(() => KEY).localizedTitle?.(show(), 'BR'), 'Horta Brava');
		assert.deepEqual(asked, [`GET ${AKAS}`, `GET ${SHOW}`, `POST ${IMDB}`, `GET ${FIND}`, `GET ${TV}`]);
	});

	test('no IMDb id anywhere: only the akas and the show', async () => {
		const asked = serve({ [AKAS]: { status: 200, json: [] }, [SHOW]: { status: 200, json: { id: 2468, externals: { imdb: null } } } });
		assert.equal(await createTvmaze(() => KEY).localizedTitle?.(show(), 'BR'), null);
		assert.deepEqual(asked, [`GET ${AKAS}`, `GET ${SHOW}`]);
	});
});
