import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { episodeValues } from '../src/episodes/episode';
import { cleanTitle, detectProgram, titleNumber } from '../src/episodes/title';
import type { FeedItem, Podcast } from '../src/types';

/**
 * Invented podcasts and titles with the same shapes as the real examples of
 * the spec (name at the start, at the end after `|` or an en dash, a loose `#`,
 * only `itunes:episode`, no number).
 */

function podcast(title: string, extra: Partial<Podcast> = {}): Podcast {
	return { path: `Podcasts/${title}/index.md`, folder: `Podcasts/${title}`, title, aliases: [title], programs: [], topics: [], areas: [], status: 'following', feedUrl: '', cover: '', ...extra };
}

function item(title: string, number: number | null = null): FeedItem {
	return { key: title, title, number, date: Date.UTC(2026, 2, 10, 15), link: '', image: '', duration: null, description: '' };
}

const network = podcast('Rádio Pixel', { programs: ['Órbita', 'Turbo'] });
const control = podcast('Sala de Controle', { programs: ['SdC News', 'SdC Review', 'SdC Top'] });

const CASES: Array<{ shape: string; podcast: Podcast; title: string; itunes?: number; program: string; number: number | null; clean: string }> = [
	{
		shape: 'program and #number at the start, colon',
		podcast: network,
		title: 'Órbita #321: Lagoa Rasa, Remake de Cometa 2, Vela e Martelo e mais!',
		program: 'Órbita',
		number: 321,
		clean: '#321: Lagoa Rasa, Remake de Cometa 2, Vela e Martelo e mais!',
	},
	{
		shape: 'program in capitals',
		podcast: network,
		title: 'TURBO #77: Hiro Tanabe',
		program: 'Turbo',
		number: 77,
		clean: '#77: Hiro Tanabe',
	},
	{
		shape: 'program and number at the end after |',
		podcast: control,
		title: 'Os melhores jogos da feira, o fim de Robôs Unidos e júri renovado | SdC News 58',
		program: 'SdC News',
		number: 58,
		clean: '#58: Os melhores jogos da feira, o fim de Robôs Unidos e júri renovado',
	},
	{
		shape: 'podcast name and number at the start, dash',
		podcast: podcast('Fliperama88'),
		title: 'Fliperama88 312 - “Quem apagou a luz”?',
		program: '',
		number: 312,
		clean: '#312: “Quem apagou a luz”?',
	},
	{
		shape: 'podcast name and #number at the end after an en dash',
		podcast: podcast('Laboratório Digital', { aliases: ['Laboratório Digital', 'Lab.Digital'] }),
		title: 'Testes automáticos na era dos robôs – Laboratório Digital #210',
		program: '',
		number: 210,
		clean: '#210: Testes automáticos na era dos robôs',
	},
	{
		shape: 'podcast name and #number at the start, no separator',
		podcast: podcast('Mapa Mundi'),
		title: 'Mapa Mundi #88 Eleições na Lua e o resto do Sistema',
		program: '',
		number: 88,
		clean: '#88: Eleições na Lua e o resto do Sistema',
	},
	{
		shape: '#number at the start',
		podcast: podcast('Fronteiras do Sertão'),
		title: '#45 História de Atlântida',
		program: '',
		number: 45,
		clean: '#45: História de Atlântida',
	},
	{
		shape: 'loose # glued to a word',
		podcast: podcast('Fronteiras do Sertão'),
		title: '#Entrevista com Fulana de Tal sobre Atlântida',
		program: '',
		number: null,
		clean: 'Entrevista com Fulana de Tal sobre Atlântida',
	},
	{
		shape: '#number - text, with itunes:episode',
		podcast: podcast('Asas de Papel'),
		title: '#30 - Menina e o Baú: um jogo sem pressa (com Estúdio Lontra)',
		itunes: 30,
		program: '',
		number: 30,
		clean: '#30: Menina e o Baú: um jogo sem pressa (com Estúdio Lontra)',
	},
	{
		shape: 'only itunes:episode',
		podcast: podcast('A Pauta'),
		title: 'Lua: a crise que deixou a colônia sem comando',
		itunes: 512,
		program: '',
		number: 512,
		clean: '#512: Lua: a crise que deixou a colônia sem comando',
	},
	{
		shape: 'no number at all',
		podcast: podcast('Mesa de Bar'),
		title: 'Vitória da razão: o síndico faz história e o porteiro encena farsa',
		program: '',
		number: null,
		clean: 'Vitória da razão: o síndico faz história e o porteiro encena farsa',
	},
];

describe('episode values from a feed title', () => {
	for (const example of CASES) {
		it(example.shape, () => {
			const values = episodeValues(item(example.title, example.itunes ?? null), example.podcast);
			assert.equal(values.program, example.program);
			assert.equal(values.number, example.number);
			assert.equal(values.title, example.clean);
			assert.equal(values.original, example.title);
		});
	}
});

describe('detectProgram', () => {
	it('matches whole words only, accents and case ignored', () => {
		assert.equal(detectProgram('VÓRTICE #1: algo', ['Vórtice']), 'Vórtice');
		assert.equal(detectProgram('vortice #1: algo', ['Vórtice']), 'Vórtice');
		assert.equal(detectProgram('Turbocharged #2', ['Turbo']), '');
	});

	it('prefers a program at an edge over one inside the title', () => {
		assert.equal(detectProgram('Turbo #12: a história da Órbita', ['Órbita', 'Turbo']), 'Turbo');
		assert.equal(detectProgram('A Órbita do mês | Turbo 12', ['Órbita', 'Turbo']), 'Turbo');
		assert.equal(detectProgram('Falando de Turbo e de Órbita', ['Órbita', 'Turbo']), 'Órbita');
	});

	it('returns "" without programs or a match', () => {
		assert.equal(detectProgram('Linha Fria #50: algo', ['Órbita', 'Turbo']), '');
		assert.equal(detectProgram('Órbita #1', []), '');
	});
});

describe('titleNumber', () => {
	it('reads the number after # first', () => {
		assert.equal(titleNumber('Episódio 3 da série #14', []), 14);
	});

	it('reads the number right after a name', () => {
		assert.equal(titleNumber('Algo | SdC Review 9', ['SdC Review']), 9);
		assert.equal(titleNumber('Mapa Mundi Podcast 41: algo', ['Mapa Mundi']), 41);
	});

	it('ignores numbers that are not next to a name', () => {
		assert.equal(titleNumber('Top 10 jogos de 2025', ['Mapa Mundi']), null);
	});
});

describe('cleanTitle', () => {
	it('keeps a name that is part of the sentence', () => {
		const clean = cleanTitle('A Pauta da semana foi longa', { names: ['A Pauta'], program: '', programs: [], number: null });
		assert.equal(clean, 'A Pauta da semana foi longa');
	});

	it('drops the label of a program the network does not follow', () => {
		const clean = cleanTitle('Linha Fria #50: Cartas na mesa', { names: ['Rádio Pixel'], program: '', programs: ['Órbita'], number: 50 });
		assert.equal(clean, '#50: Cartas na mesa');
	});

	it('drops a name followed by "Podcast"', () => {
		const clean = cleanTitle('Mapa Mundi Podcast #41 - Ilhas', { names: ['Mapa Mundi'], program: '', programs: [], number: 41 });
		assert.equal(clean, '#41: Ilhas');
	});

	it('never leaves an empty title', () => {
		const clean = cleanTitle('Mapa Mundi #41', { names: ['Mapa Mundi'], program: '', programs: [], number: 41 });
		assert.equal(clean, '#41: Mapa Mundi');
	});
});
