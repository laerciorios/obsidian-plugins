import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { entriesOf, pruneDismissed, searchEntries, suggestionEntries } from '../src/episodes/catalog';
import { findEpisodeNote } from '../src/episodes/duplicate';
import { episodeNoteName, episodePrefix, namePrefix } from '../src/episodes/filename';
import { slugify } from '../src/episodes/text';
import type { EpisodeNote, FeedItem, Podcast } from '../src/types';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 2, 10, 15);

function note(basename: string, fields: Partial<EpisodeNote> = {}): EpisodeNote {
	return { path: `Podcasts/X/${basename}.md`, basename, title: '', program: '', number: null, published: null, sourceUrl: '', ...fields };
}

function podcast(title: string, extra: Partial<Podcast> = {}): Podcast {
	return { path: `Podcasts/${title}/index.md`, folder: `Podcasts/${title}`, title, aliases: [title], programs: [], topics: [], areas: [], status: 'following', feedUrl: 'https://x.example/feed', cover: '', ...extra };
}

function item(title: string, daysAgo: number, extra: Partial<FeedItem> = {}): FeedItem {
	return { key: `${title}-key`, title, number: null, date: NOW - daysAgo * DAY, link: '', image: '', duration: null, description: '', ...extra };
}

describe('findEpisodeNote', () => {
	const notes = [
		note('orbita-321', { title: '#321: Lagoa Rasa', program: 'Órbita', number: 321, published: '2026-03-02' }),
		note('mesa-de-bar-2026-03-06', { title: 'Vitória da Razão: o Síndico Faz História', published: '2026-03-06' }),
		note('a-pauta-512', { title: '#512: Lua', number: 512, sourceUrl: 'https://apauta.example/512' }),
	];

	it('same program and number (accents and case ignored), whatever the date or link', () => {
		const found = findEpisodeNote({ program: 'ORBITA', number: 321, published: '2026-03-04', title: 'outro', link: 'https://radiopixel.example/orbita-321/' }, notes);
		assert.equal(found?.basename, 'orbita-321');
	});

	it('the same number in another program is another episode', () => {
		assert.equal(findEpisodeNote({ program: 'Turbo', number: 321, published: null, title: 'x', link: '' }, notes), null);
		assert.equal(findEpisodeNote({ program: '', number: 321, published: null, title: 'x', link: '' }, notes), null);
	});

	it('without numbers: same date and same clean title by slug', () => {
		const found = findEpisodeNote({ program: '', number: null, published: '2026-03-06', title: 'Vitória da razão: o síndico faz história', link: '' }, notes);
		assert.equal(found?.basename, 'mesa-de-bar-2026-03-06');
		assert.equal(findEpisodeNote({ program: '', number: null, published: '2026-03-07', title: 'Vitória da razão: o síndico faz história', link: '' }, notes), null);
	});

	it('the link equal to source_url', () => {
		const found = findEpisodeNote({ program: '', number: 999, published: null, title: 'x', link: 'https://apauta.example/512/' }, notes);
		assert.equal(found?.basename, 'a-pauta-512');
	});
});

describe('note names', () => {
	it('prefix of the names the plugin gives', () => {
		assert.equal(namePrefix('orbita-321'), 'orbita');
		assert.equal(namePrefix('sala-de-controle-58'), 'sala-de-controle');
		assert.equal(namePrefix('mesa-de-bar-2026-03-06'), 'mesa-de-bar');
		assert.equal(namePrefix('orbita-321-2026-03-02-2'), 'orbita');
		assert.equal(namePrefix('fliperama88-312'), 'fliperama88');
		assert.equal(namePrefix('entrevista-especial'), null);
	});

	it('prefix of the most recent note of the same program, else the program, else the podcast', () => {
		const notes = [
			note('sala-de-controle-57', { program: 'SdC News', number: 57, published: '2026-03-01' }),
			note('sdc-58', { program: 'SdC News', number: 58, published: '2026-03-08' }),
			note('lab-210', { program: '', number: 210, published: '2026-03-03' }),
		];
		assert.equal(episodePrefix('SdC News', 'Sala de Controle', notes), 'sdc');
		assert.equal(episodePrefix('SdC Review', 'Sala de Controle', notes), 'sdc-review');
		assert.equal(episodePrefix('', 'Sala de Controle', notes), 'lab');
		assert.equal(episodePrefix('', 'Fronteiras do Sertão', []), 'fronteiras-do-sertao');
	});

	it('number, or date without one; a taken name gets the date, then a counter', () => {
		const taken = new Set(['orbita-321', 'mesa-de-bar-2026-03-06', 'orbita-322', 'orbita-322-2026-03-09']);
		const isTaken = (name: string): boolean => taken.has(name);
		const parts = { prefix: 'orbita', number: 323, published: '2026-03-10', listened: '2026-03-10', title: 'x' };
		assert.equal(episodeNoteName(parts, isTaken), 'orbita-323');
		assert.equal(episodeNoteName({ ...parts, number: 321, published: '2026-03-02' }, isTaken), 'orbita-321-2026-03-02');
		assert.equal(episodeNoteName({ ...parts, number: 322, published: '2026-03-09' }, isTaken), 'orbita-322-2026-03-09-2');
		assert.equal(episodeNoteName({ prefix: 'mesa-de-bar', number: null, published: '2026-03-06', listened: null, title: 'x' }, isTaken), 'mesa-de-bar-2026-03-06-2');
		assert.equal(episodeNoteName({ prefix: 'mesa-de-bar', number: null, published: null, listened: '2026-03-10', title: 'x' }, isTaken), 'mesa-de-bar-2026-03-10');
	});

	it('slugify', () => {
		assert.equal(slugify('Fronteiras do Sertão'), 'fronteiras-do-sertao');
		assert.equal(slugify('SdC News'), 'sdc-news');
	});
});

describe('suggestions and search', () => {
	const network = podcast('Rádio Pixel', { programs: ['Órbita', 'Turbo'] });
	const items = [
		item('Órbita #321: Lagoa Rasa', 1),
		item('Turbo #77: Hiro Tanabe', 2),
		item('Linha Fria #50: Cartas na mesa', 3),
		item('Órbita #320: Cometa', 12),
		item('Órbita #319: Vela', 4),
	];
	const notes = [note('orbita-319', { program: 'Órbita', number: 319 })];
	const entries = entriesOf(network, items, notes);

	it('recent, not in the vault, not dismissed, only the programs of a network; newest first', () => {
		const titles = suggestionEntries(entries, { now: NOW, windowDays: 7, dismissed: {} }).map((entry) => entry.episode.title);
		assert.deepEqual(titles, ['#321: Lagoa Rasa', '#77: Hiro Tanabe']);
		const dismissed = { 'Turbo #77: Hiro Tanabe-key': NOW - 2 * DAY };
		assert.deepEqual(
			suggestionEntries(entries, { now: NOW, windowDays: 7, dismissed }).map((entry) => entry.episode.title),
			['#321: Lagoa Rasa'],
		);
	});

	it('a podcast without programs suggests everything', () => {
		const single = entriesOf(podcast('Mesa de Bar'), [item('Conversa 1', 1), item('Conversa 2', 2)], []);
		assert.equal(suggestionEntries(single, { now: NOW, windowDays: 7, dismissed: {} }).length, 2);
	});

	it('search: every word, accents and case ignored, with podcast and program filters; vault notes marked', () => {
		const all = searchEntries(entries, 'orbita', { podcast: null, program: null });
		assert.deepEqual(
			all.map((entry) => entry.episode.number),
			[321, 319, 320],
		);
		assert.equal(all.find((entry) => entry.episode.number === 319)?.existing?.basename, 'orbita-319');
		assert.equal(searchEntries(entries, 'cartas MESA', { podcast: network.path, program: null }).length, 1);
		assert.equal(searchEntries(entries, '', { podcast: network.path, program: 'Turbo' }).length, 1);
		assert.equal(searchEntries(entries, '', { podcast: 'other/index.md', program: null }).length, 0);
	});

	it('dismissed items leave once out of the window', () => {
		assert.deepEqual(pruneDismissed({ a: NOW - DAY, b: NOW - 10 * DAY }, NOW, 7), { a: NOW - DAY });
		assert.equal(pruneDismissed({ a: NOW - DAY }, NOW, 7), null);
	});
});
