import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseGoogleBooks, rankByTitle, searchWords, volumesUrl } from '../src/providers/google-books';
import type { SearchResult } from '../src/types';

function volume(id: string, title: string) {
	return { id, volumeInfo: { title } };
}

function titles(results: SearchResult[]): string[] {
	return results.map((result) => result.title);
}

describe('Google Books: query', () => {
	test('words without punctuation', () => {
		assert.deepEqual(searchWords('Areia: o retorno, vol. 2'), ['Areia', 'o', 'retorno', 'vol', '2']);
		assert.deepEqual(searchWords("D'Ávila e-book"), ["D'Ávila", 'e-book']);
		assert.deepEqual(searchWords(' ... '), []);
	});

	test('plain words, no field keywords, API maximum page size', () => {
		const url = new URL(volumesUrl(['Areia', 'Lunar'], 'k'));
		assert.equal(url.searchParams.get('q'), 'Areia Lunar');
		assert.equal(url.searchParams.get('maxResults'), '40');
		assert.equal(url.searchParams.get('printType'), 'books');
		assert.equal(url.searchParams.get('key'), 'k');
	});
});

describe('Google Books: ranking', () => {
	const results = parseGoogleBooks({
		items: [
			volume('1', 'Dicionário de geologia costeira'),
			volume('2', 'Areia Lunar'),
			volume('3', 'Guia das areias'),
			volume('4', 'Os Anéis de Marte'),
			volume('5', 'Areia Lunar: edição comentada'),
		],
	});

	test('titles with every word first, API order kept in each group', () => {
		assert.deepEqual(titles(rankByTitle(results, ['areia', 'lunar'])), [
			'Areia Lunar',
			'Areia Lunar: edição comentada',
			'Dicionário de geologia costeira',
			'Guia das areias',
			'Os Anéis de Marte',
		]);
	});

	test('ignores case and accents, and a word may be the start of a title word', () => {
		assert.deepEqual(titles(rankByTitle(results, ['ANEIS'])).slice(0, 1), ['Os Anéis de Marte']);
		assert.deepEqual(titles(rankByTitle(results, ['are'])).slice(0, 3), ['Areia Lunar', 'Guia das areias', 'Areia Lunar: edição comentada']);
	});

	test('no title matches: the API order', () => {
		assert.deepEqual(titles(rankByTitle(results, ['inexistente'])), titles(results));
	});
});

describe('Google Books: parsing', () => {
	test('skips volumes without id or title and keeps the API order uncapped', () => {
		const items = [volume('a', 'Primeiro'), { id: 'b', volumeInfo: {} }, { volumeInfo: { title: 'Sem id' } }];
		for (let index = 0; index < 15; index++) items.push(volume(`x${index}`, `Volume ${index}`));
		const parsed = parseGoogleBooks({ kind: 'books#volumes', totalItems: 17, items });
		assert.equal(parsed.length, 16);
		assert.equal(parsed[0]?.title, 'Primeiro');
	});

	test('no items (totalItems 0) gives an empty list', () => {
		assert.deepEqual(parseGoogleBooks({ kind: 'books#volumes', totalItems: 0 }), []);
	});
});
