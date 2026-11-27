import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localizedAlias, nextAliases, noteAliases, seasonAliasKey } from '../src/catalog/aliases';
import { catalogFrontmatter } from '../src/catalog/frontmatter';
import { seasonLetter } from '../src/catalog/series-title';
import { firstTitle, imdbIdOf, parseShows } from '../src/providers/tvmaze';
import type { CatalogDraft } from '../src/types';

test('season letter: "T" for countries in Portuguese, "S" for the others and for none', () => {
	assert.equal(seasonLetter('BR'), 'T');
	assert.equal(seasonLetter('PT'), 'T');
	assert.equal(seasonLetter('US'), 'S');
	assert.equal(seasonLetter('ES'), 'S');
	assert.equal(seasonLetter(''), 'S');
});

test('new series note: the title keeps "S", the alias of a Portuguese country says "T"', () => {
	assert.deepEqual(noteAliases('series', 'Horta Selvagem', 1, 'Horta Brava', 'BR'), ['Horta Selvagem (S01)', 'Horta Brava (T01)']);
	assert.deepEqual(noteAliases('series', 'Horta Selvagem', 12, 'Horta Brava', 'PT'), ['Horta Selvagem (S12)', 'Horta Brava (T12)']);
	assert.deepEqual(noteAliases('series', 'Horta Selvagem', 1, 'Wilder Garten', 'DE'), ['Horta Selvagem (S01)', 'Wilder Garten (S01)']);
	// Movies have no season: nothing changes.
	assert.deepEqual(noteAliases('movie', 'Fern Road', null, 'Estrada das Samambaias', 'BR'), ['Fern Road', 'Estrada das Samambaias']);
});

test('the title of the country equal to the note title is not a second alias, whatever the letter', () => {
	assert.equal(localizedAlias('series', 'Horta Selvagem', 1, 'Horta Selvagem (S01)', 'BR'), null);
	assert.equal(localizedAlias('series', ' horta  selvagem ', 1, 'Horta Selvagem (S01)', 'BR'), null);
	assert.equal(localizedAlias('series', 'Horta Brava', 1, 'Horta Selvagem (S01)', 'BR'), 'Horta Brava (T01)');
});

test('alias key: the same name and season with either letter', () => {
	assert.equal(seasonAliasKey('Horta Brava (S01)'), seasonAliasKey('horta brava (T01)'));
	assert.notEqual(seasonAliasKey('Horta Brava (S01)'), seasonAliasKey('Horta Brava (T02)'));
	assert.notEqual(seasonAliasKey('Horta Brava (S01)'), seasonAliasKey('Horta Brava'));
});

test('update aliases: an old local alias with "(S0N)" becomes "(T0N)" in its place, not a second one', () => {
	const frontmatter = { title: 'Horta Selvagem (S01)', season: 1, aliases: ['Horta Selvagem (S01)', 'Horta Brava (S01)', 'HS'] };
	assert.deepEqual(nextAliases(frontmatter, 'series', 'Horta Brava', 'BR'), ['Horta Selvagem (S01)', 'Horta Brava (T01)', 'HS']);
	// Run again: nothing more changes.
	const updated = { ...frontmatter, aliases: ['Horta Selvagem (S01)', 'Horta Brava (T01)', 'HS'] };
	assert.deepEqual(nextAliases(updated, 'series', 'Horta Brava', 'BR'), ['Horta Selvagem (S01)', 'Horta Brava (T01)', 'HS']);
	// Another season of the same name stays: it is not the same alias.
	const other = { title: 'Horta Selvagem (S02)', season: 2, aliases: ['Horta Selvagem (S02)', 'Horta Brava (S01)'] };
	assert.deepEqual(nextAliases(other, 'series', 'Horta Brava', 'BR'), ['Horta Selvagem (S02)', 'Horta Brava (T02)', 'Horta Brava (S01)']);
	// Movies compare as before: a "(S01)" in a movie alias is just text.
	const movie = { title: 'Fern Road', aliases: ['Fern Road', 'Estrada (S01)'] };
	assert.deepEqual(nextAliases(movie, 'movie', 'Estrada (T01)', 'BR'), ['Fern Road', 'Estrada (T01)', 'Estrada (S01)']);
});

test('new note frontmatter: the alias letter follows the country of the draft', () => {
	const draft = {
		destination: 'catalog',
		kind: 'series',
		title: 'Horta Selvagem',
		year: 2020,
		status: 'in-progress',
		rating: null,
		started: null,
		finished: null,
		platform: '',
		season: 3,
		episodes: null,
		hours: null,
		author: '',
		pages: null,
		estimatedHours: null,
		priority: null,
		recommendedBy: '',
		referenceArea: null,
		cover: { url: null, download: false },
		source: { provider: 'tvmaze', name: 'TVmaze', url: null },
		tracks: null,
		localizedTitle: 'Horta Brava',
		aliasCountry: 'BR',
	} satisfies CatalogDraft;
	assert.match(catalogFrontmatter(draft, { cover: '', reference: '' }), /aliases: \["Horta Selvagem \(S03\)", "Horta Brava \(T03\)"\]/);
	assert.match(catalogFrontmatter({ ...draft, aliasCountry: 'DE' }, { cover: '', reference: '' }), /"Horta Brava \(S03\)"/);
});

test('TVmaze: the IMDb id of the show comes with the result, when it is a title id', () => {
	const shows = [
		{ show: { id: 1, name: 'Horta Selvagem', externals: { imdb: 'tt1234567' } } },
		{ show: { id: 2, name: 'Sem IMDb', externals: { imdb: null } } },
		{ show: { id: 3, name: 'Id estranho', externals: { imdb: 'nm1234' } } },
	];
	assert.deepEqual(
		parseShows(shows).map((result) => [result.title, result.details?.imdbId]),
		[
			['Horta Selvagem', 'tt1234567'],
			['Sem IMDb', undefined],
			['Id estranho', undefined],
		],
	);
	assert.equal(imdbIdOf({ externals: { imdb: 'tt0000001' } }), 'tt0000001');
	assert.equal(imdbIdOf(null), undefined);
});

test('title of a country: the first source that gives one, in order', async () => {
	const asked: string[] = [];
	const source = (name: string, title: string | null) => () => {
		asked.push(name);
		return Promise.resolve(title);
	};
	assert.equal(await firstTitle([source('akas', null), source('imdb', 'Horta Brava'), source('tmdb', 'Horta Bravia')]), 'Horta Brava');
	assert.deepEqual(asked, ['akas', 'imdb']);
});

test('title of a country: a failing source is skipped; when none gives a title, the first failure is thrown', async () => {
	const refused = () => Promise.reject(new Error('403 from the first source'));
	assert.equal(await firstTitle([refused, () => Promise.resolve('Horta Brava')]), 'Horta Brava');
	await assert.rejects(firstTitle([() => Promise.resolve(null), refused, () => Promise.reject(new Error('later'))]), /403 from the first source/);
	assert.equal(await firstTitle([() => Promise.resolve(null), () => Promise.resolve('')]), null);
});
