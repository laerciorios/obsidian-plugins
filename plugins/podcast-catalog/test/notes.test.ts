import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EPISODE_KEYS, PODCAST_KEYS } from '../src/constants';
import { normalizeSettings } from '../src/settings/settings';
import { episodeValuesYaml, showLink } from '../src/vault/episode-note';
import { lineAfter, safeFolderName } from '../src/vault/notes';
import { podcastValuesYaml, siteLine, withSiteLine } from '../src/vault/podcast-note';
import { episodeFrom, podcastFrom } from '../src/vault/podcasts';
import { composeFrontmatter, isPlainSafe, quote, yaml } from '../src/vault/yaml';

/** The template of the vault, as parseYaml gives it back after {{date}} was filled. */
const TEMPLATE_KEYS = ['kind', 'title', 'show', 'program', 'number', 'published', 'listened', 'guests', 'topics', 'areas', 'mentions', 'source_url', 'cover', 'tags'];
const TEMPLATE_VALUES = { kind: 'podcast-episode', title: '', show: '', program: '', number: null, published: null, listened: '2026-03-10', guests: [], topics: [], areas: [], mentions: [], source_url: '', cover: '', tags: ['podcast'] };

describe('episode frontmatter', () => {
	it('matches the format of the vault notes, in template order', () => {
		const values = episodeValuesYaml({
			podcast: { path: 'Podcasts/DB/Rádio Pixel/index.md', folder: 'Podcasts/DB/Rádio Pixel', title: 'Rádio Pixel' },
			name: 'orbita-321',
			title: '#321: Lagoa Rasa, Remake de Cometa 2, Vela e Martelo e mais!',
			program: 'Órbita',
			number: 321,
			published: '2026-03-04',
			listened: '2026-03-10',
			guests: [],
			topics: ['games'],
			areas: [],
			sourceUrl: 'https://radiopixel.example/2026/03/orbita-321/',
			cover: '',
			downloadCover: false,
			chapters: [],
			description: '',
		});
		const text = composeFrontmatter(TEMPLATE_KEYS, TEMPLATE_VALUES, values, EPISODE_KEYS);
		assert.equal(
			text,
			[
				'---',
				'kind: podcast-episode',
				'title: "#321: Lagoa Rasa, Remake de Cometa 2, Vela e Martelo e mais!"',
				'show: "[[Podcasts/DB/Rádio Pixel/index|Rádio Pixel]]"',
				'program: Órbita',
				'number: 321',
				'published: 2026-03-04',
				'listened: 2026-03-10',
				'guests: []',
				'topics: [games]',
				'areas: []',
				'mentions: []',
				'source_url: "https://radiopixel.example/2026/03/orbita-321/"',
				'cover: ""',
				'tags: [podcast]',
				'---',
				'',
			].join('\n'),
		);
	});

	it('quotes the title always and escapes what comes from the feed', () => {
		const values = episodeValuesYaml({
			podcast: { path: 'P/index.md', folder: 'P', title: 'P' },
			name: 'x',
			title: 'Hiro "o" Mestre',
			program: '',
			number: null,
			published: null,
			listened: null,
			guests: ['Ana, a Primeira', 'Bia'],
			topics: [],
			areas: ['[[Areas/Jogos/index|Jogos]]'],
			sourceUrl: '',
			cover: 'https://x.example/a.jpg',
			downloadCover: true,
			chapters: [],
			description: '',
		});
		const text = composeFrontmatter([], {}, values, EPISODE_KEYS);
		assert.match(text, /^title: "Hiro \\"o\\" Mestre"$/m);
		assert.match(text, /^program: ""$/m);
		assert.match(text, /^number:$/m);
		assert.match(text, /^published:$/m);
		assert.match(text, /^guests: \["Ana, a Primeira", Bia\]$/m);
		assert.match(text, /^areas: \["\[\[Areas\/Jogos\/index\|Jogos\]\]"\]$/m);
	});

	it('keeps template keys the plugin does not set, and adds missing ones at the end', () => {
		const text = composeFrontmatter(['kind', 'rating', 'title'], { kind: 'podcast-episode', rating: 3, title: '' }, { title: yaml.quoted('A'), cover: yaml.quoted('') }, EPISODE_KEYS);
		assert.equal(text, '---\nkind: podcast-episode\nrating: 3\ntitle: "A"\ncover: ""\n---\n');
	});

	it('show link by full path', () => {
		assert.equal(showLink({ path: 'Podcasts/DB/Mesa de Bar/index.md', title: 'Mesa de Bar' }), '[[Podcasts/DB/Mesa de Bar/index|Mesa de Bar]]');
	});

	it('cursor line under the summary heading', () => {
		assert.equal(lineAfter('---\nkind: x\n---\n## Em uma frase\n\n## O que fica\n', '## Em uma frase'), 4);
		assert.equal(lineAfter('## Outra', '## Em uma frase'), null);
	});
});

describe('podcast note', () => {
	it('frontmatter of a new podcast', () => {
		const values = podcastValuesYaml(
			{ name: 'Mesa de Bar', topics: ['politics'], programs: [], status: 'sporadic', feedUrl: 'https://mesadebar.example/rss', cover: 'https://mesadebar.example/c.png', site: '' },
			'Mesa de Bar',
		);
		const text = composeFrontmatter([], {}, values, PODCAST_KEYS);
		assert.equal(
			text,
			'---\nkind: podcast\ntitle: "Mesa de Bar"\naliases: ["Mesa de Bar"]\nprograms: []\ntopics: [politics]\nstatus: sporadic\nsource_url: "https://mesadebar.example/rss"\ncover: "https://mesadebar.example/c.png"\n---\n',
		);
	});

	it('site line under the about heading only', () => {
		const site = siteLine('https://www.mesadebar.example/');
		assert.equal(site, 'Site: [mesadebar.example](https://www.mesadebar.example/)');
		assert.equal(withSiteLine('## Sobre\n\n## Diário de escuta\n', site), '## Sobre\nSite: [mesadebar.example](https://www.mesadebar.example/)\n\n## Diário de escuta\n');
		assert.equal(siteLine(''), null);
	});

	it('folder names', () => {
		assert.equal(safeFolderName('Fronteiras: do Sertão?'), 'Fronteiras do Sertão');
		assert.equal(safeFolderName('  ...  '), '');
	});
});

describe('reading notes', () => {
	it('podcast notes', () => {
		const podcast = podcastFrom('Podcasts/DB/Rádio Pixel/index.md', {
			kind: 'podcast',
			title: 'Rádio Pixel',
			aliases: ['Rádio Pixel', 'RP'],
			programs: ['Órbita', 'Turbo'],
			topics: ['games'],
			status: 'following',
			source_url: 'https://radiopixel.example/feed/podcast',
			cover: '[[radio-pixel-cover.webp]]',
		});
		assert.equal(podcast?.folder, 'Podcasts/DB/Rádio Pixel');
		assert.deepEqual(podcast?.programs, ['Órbita', 'Turbo']);
		assert.equal(podcast?.feedUrl, 'https://radiopixel.example/feed/podcast');
		assert.equal(podcastFrom('a/index.md', { kind: 'podcast-episode' }), null);
	});

	it('episode notes, with numbers and dates as the cache gives them', () => {
		const episode = episodeFrom('Podcasts/DB/Rádio Pixel/orbita-321.md', { kind: 'podcast-episode', title: '#321: Lagoa', program: 'Órbita', number: 321, published: '2026-03-04' });
		assert.deepEqual(episode, { path: 'Podcasts/DB/Rádio Pixel/orbita-321.md', basename: 'orbita-321', title: '#321: Lagoa', program: 'Órbita', number: 321, published: '2026-03-04', sourceUrl: '' });
		assert.equal(episodeFrom('x.md', { kind: 'podcast-episode', number: '12', published: null })?.number, 12);
	});
});

describe('yaml', () => {
	it('plain only when safe', () => {
		assert.equal(isPlainSafe('Órbita'), true);
		assert.equal(isPlainSafe('SdC News'), true);
		assert.equal(isPlainSafe('#321: x'), false);
		assert.equal(isPlainSafe('1984'), false);
		assert.equal(isPlainSafe('yes'), false);
		assert.equal(isPlainSafe('a: b'), false);
		assert.equal(quote('a\nb'), '"a\\nb"');
	});
});

describe('settings', () => {
	it('defaults and coercion', () => {
		const defaults = normalizeSettings(undefined);
		assert.equal(defaults.folder, '1 - Knowledge/Entertainment/Podcasts/DB');
		assert.equal(defaults.windowDays, 7);
		assert.equal(defaults.cacheMinutes, 60);
		assert.equal(defaults.openAfterCreate, true);
		const read = normalizeSettings({ folder: '', windowDays: '14', cacheMinutes: -5, dismissed: { a: 1, b: 'x' }, covers: { 'p/index.md': 'podcast', q: 'other' } });
		assert.equal(read.folder, '1 - Knowledge/Entertainment/Podcasts/DB');
		assert.equal(read.windowDays, 14);
		assert.equal(read.cacheMinutes, 0);
		assert.deepEqual(read.dismissed, { a: 1 });
		assert.deepEqual(read.covers, { 'p/index.md': 'podcast' });
	});
});
