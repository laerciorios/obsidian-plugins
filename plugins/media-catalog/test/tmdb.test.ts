import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { t } from '../src/i18n';
import { preferredSource, rememberSource } from '../src/modal/search-state';
import { describeError, HttpError, MissingCredentialsError } from '../src/providers/errors';
import {
	authorize,
	createTmdb,
	detailsUrl,
	parseTmdbDirectors,
	parseTmdbSearch,
	pickTmdbTitle,
	posterUrl,
	searchUrl,
} from '../src/providers/tmdb';
import { writeSetting } from '../src/settings/bindings';
import { defaultSettings, normalizeSettings } from '../src/settings/settings';

/** Fictional films, people and ids, shaped like TMDB's answers. */
const FERN_ROAD = {
	adult: false,
	id: 987654,
	original_language: 'pt',
	original_title: 'Estrada das Samambaias',
	poster_path: '/fernRoadPoster1984.jpg',
	release_date: '1984-05-12',
	title: 'Fern Road',
	video: false,
};

function details(overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		id: 987654,
		title: 'Fern Road',
		original_title: 'Estrada das Samambaias',
		original_language: 'pt',
		credits: {
			cast: [{ name: 'Lia Broto', character: 'Ana' }],
			crew: [
				{ name: 'Ilsa Marrow', job: 'Director', department: 'Directing' },
				{ name: 'Otto Vellum', job: 'Screenplay', department: 'Writing' },
				{ name: ' Teodoro Brann ', job: 'Director', department: 'Directing' },
				{ name: 'ilsa marrow', job: 'Director', department: 'Directing' },
				{ name: 'Rui Fenda', job: 'Assistant Director', department: 'Directing' },
			],
		},
		translations: {
			translations: [
				{ iso_3166_1: 'BR', iso_639_1: 'pt', data: { title: '' } },
				{ iso_3166_1: 'PT', iso_639_1: 'pt', data: { title: 'Caminho dos Fetos' } },
				{ iso_3166_1: 'JP', iso_639_1: 'ja', data: { title: 'シダの道' } },
				{ iso_3166_1: 'US', iso_639_1: 'en', data: { title: '' } },
				{ iso_3166_1: 'mx', iso_639_1: 'ES', data: { title: 'Camino de Helechos' } },
			],
		},
		...overrides,
	};
}

describe('TMDB: requests', () => {
	test('searches movies in English, without adult titles', () => {
		assert.equal(
			searchUrl('fern road & co'),
			'https://api.themoviedb.org/3/search/movie?query=fern%20road%20%26%20co&include_adult=false&language=en-US&page=1',
		);
	});

	test('details come with the credits and the translations', () => {
		assert.equal(
			detailsUrl('987654'),
			'https://api.themoviedb.org/3/movie/987654?append_to_response=credits,translations&language=en-US',
		);
	});

	test('the v3 API key goes as api_key', () => {
		const key = '0123456789abcdef0123456789abcdef';
		assert.deepEqual(authorize(detailsUrl('1'), key), { url: `${detailsUrl('1')}&api_key=${key}`, headers: {} });
	});

	test('the API read access token goes as a Bearer token', () => {
		const token = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.c2lnbmF0dXJl';
		assert.deepEqual(authorize(searchUrl('fern'), token), {
			url: searchUrl('fern'),
			headers: { Authorization: `Bearer ${token}` },
		});
	});
});

describe('TMDB: posters', () => {
	test('a poster path in a size', () => {
		assert.equal(posterUrl('/fernRoadPoster1984.jpg', 'w500'), 'https://image.tmdb.org/t/p/w500/fernRoadPoster1984.jpg');
	});

	test('no path, or anything but a poster path: undefined', () => {
		assert.equal(posterUrl(null, 'w500'), undefined);
		assert.equal(posterUrl('', 'w500'), undefined);
		assert.equal(posterUrl('https://example.com/a.jpg', 'w500'), undefined);
		assert.equal(posterUrl('/../a.jpg', 'w500'), undefined);
	});
});

describe('TMDB: search results', () => {
	test('reads a movie', () => {
		assert.deepEqual(parseTmdbSearch({ page: 1, results: [FERN_ROAD] }), [
			{
				provider: 'tmdb',
				externalId: '987654',
				kind: 'movie',
				title: 'Fern Road',
				year: 1984,
				subtitle: 'Estrada das Samambaias',
				coverUrl: 'https://image.tmdb.org/t/p/w500/fernRoadPoster1984.jpg',
				thumbUrl: 'https://image.tmdb.org/t/p/w185/fernRoadPoster1984.jpg',
				sourceUrl: 'https://www.themoviedb.org/movie/987654',
			},
		]);
	});

	test('the original title shows only when it differs (case ignored)', () => {
		const [result] = parseTmdbSearch({ results: [{ ...FERN_ROAD, original_title: 'FERN ROAD' }] });
		assert.equal(result?.subtitle, undefined);
	});

	test('no poster or release date: no cover and no year', () => {
		const [result] = parseTmdbSearch({ results: [{ ...FERN_ROAD, poster_path: null, release_date: '' }] });
		assert.equal(result?.coverUrl, undefined);
		assert.equal(result?.thumbUrl, undefined);
		assert.equal(result?.year, undefined);
	});

	test('without an English title, the original one', () => {
		const [result] = parseTmdbSearch({ results: [{ ...FERN_ROAD, title: '' }] });
		assert.equal(result?.title, 'Estrada das Samambaias');
		assert.equal(result?.subtitle, undefined);
	});

	test('skips items without an id or a title, and adult titles', () => {
		const results = parseTmdbSearch({
			results: [
				{ ...FERN_ROAD, id: undefined },
				{ ...FERN_ROAD, id: 1.5 },
				{ ...FERN_ROAD, id: 2, title: '', original_title: '' },
				{ ...FERN_ROAD, id: 3, adult: true },
				{ ...FERN_ROAD, id: 4 },
			],
		});
		assert.deepEqual(
			results.map((result) => result.externalId),
			['4'],
		);
	});

	test('repeated ids once, at most 10 results', () => {
		const items = Array.from({ length: 20 }, (_, index) => ({ ...FERN_ROAD, id: 100 + Math.floor(index / 2) }));
		const results = parseTmdbSearch({ results: items });
		assert.equal(results.length, 10);
		assert.deepEqual(results.slice(0, 3).map((result) => result.externalId), ['100', '101', '102']);
	});

	test('anything else gives []', () => {
		assert.deepEqual(parseTmdbSearch(null), []);
		assert.deepEqual(parseTmdbSearch({ results: 'nope' }), []);
		assert.deepEqual(parseTmdbSearch([FERN_ROAD]), []);
	});
});

describe('TMDB: directors', () => {
	test('the crew whose job is Director, in order, trimmed and each once', () => {
		assert.deepEqual(parseTmdbDirectors(details()), ['Ilsa Marrow', 'Teodoro Brann']);
	});

	test('no credits or no directors: []', () => {
		assert.deepEqual(parseTmdbDirectors(details({ credits: undefined })), []);
		assert.deepEqual(parseTmdbDirectors(details({ credits: { crew: [{ name: 'Otto Vellum', job: 'Writer' }] } })), []);
		assert.deepEqual(parseTmdbDirectors(null), []);
	});
});

describe('TMDB: title of a country', () => {
	test('the translation of the country language and country', () => {
		assert.equal(pickTmdbTitle(details(), 'PT'), 'Caminho dos Fetos');
		assert.equal(pickTmdbTitle(details(), 'JP'), 'シダの道');
	});

	test('codes compare without case', () => {
		assert.equal(pickTmdbTitle(details(), 'MX'), 'Camino de Helechos');
	});

	test('an empty translation in the original language: the original title', () => {
		assert.equal(pickTmdbTitle(details(), 'BR'), 'Estrada das Samambaias');
	});

	test('no translation in the original language: the original title', () => {
		assert.equal(pickTmdbTitle(details({ translations: { translations: [] } }), 'BR'), 'Estrada das Samambaias');
	});

	test('an empty translation for the US: the English title', () => {
		assert.equal(pickTmdbTitle(details(), 'US'), 'Fern Road');
	});

	test('other countries of the language are not tried', () => {
		assert.equal(pickTmdbTitle(details({ original_language: 'en' }), 'BR'), null);
		assert.equal(pickTmdbTitle(details(), 'ES'), null);
	});

	test('anything else gives null', () => {
		assert.equal(pickTmdbTitle(null, 'BR'), null);
		assert.equal(pickTmdbTitle(details({ translations: 'nope', original_language: 'en' }), 'FR'), null);
	});
});

describe('TMDB: provider', () => {
	test('without a key the search fails, pointing to the settings', async () => {
		const tmdb = createTmdb(() => null);
		await assert.rejects(tmdb.search('fern road', 'movie'), MissingCredentialsError);
		assert.equal(describeError(new MissingCredentialsError('TMDB'), 'TMDB'), t('error.credentials', { source: 'TMDB' }));
	});

	test('a query too short searches nothing', async () => {
		assert.deepEqual(await createTmdb(() => null).search(' f ', 'movie'), []);
	});

	test('ids that are not TMDB ids ask nothing', async () => {
		const tmdb = createTmdb(() => null);
		const result = { provider: 'tmdb' as const, externalId: 'tt7654321', kind: 'movie' as const, title: 'Fern Road' };
		assert.deepEqual(await tmdb.directors?.(result), []);
		assert.equal(await tmdb.localizedTitle?.(result, 'BR'), null);
	});

	test('a refused key points to the settings', () => {
		assert.equal(describeError(new HttpError('api.themoviedb.org', 401), 'TMDB'), t('error.denied', { source: 'TMDB' }));
	});
});

describe('Movie source setting', () => {
	test('IMDb by default; TMDB kept; anything else falls back', () => {
		assert.equal(defaultSettings().movieSource, 'imdb');
		assert.equal(normalizeSettings({ movieSource: 'tmdb' }).movieSource, 'tmdb');
		assert.equal(normalizeSettings({ movieSource: 'tvmaze' }).movieSource, 'imdb');
		assert.equal(normalizeSettings({}).tmdbApiKey, '');
	});

	test('written by the settings dropdown', () => {
		const settings = defaultSettings();
		assert.equal(writeSetting(settings, 'movieSource', 'tmdb'), true);
		assert.equal(settings.movieSource, 'tmdb');
		writeSetting(settings, 'movieSource', 'open-library');
		assert.equal(settings.movieSource, 'tmdb');
	});

	test('the modal starts on it and remembers the one picked', () => {
		const settings = defaultSettings();
		assert.equal(preferredSource(settings, 'movie'), 'imdb');
		assert.equal(rememberSource(settings, 'movie', 'tmdb'), true);
		assert.equal(preferredSource(settings, 'movie'), 'tmdb');
		assert.equal(rememberSource(settings, 'movie', 'tmdb'), false);
		assert.equal(rememberSource(settings, 'movie', 'google-books'), false);
		assert.equal(settings.movieSource, 'tmdb');
		assert.equal(rememberSource(settings, 'book', 'google-books'), true);
		assert.equal(settings.bookSource, 'google-books');
	});
});
