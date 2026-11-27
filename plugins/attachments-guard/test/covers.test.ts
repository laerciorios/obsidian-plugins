import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TFile } from 'obsidian';
import { externalCovers, planDownloads } from '../src/commands/download-covers';
import { coverTargets, findOrphans } from '../src/commands/orphans';
import { CoverWatcher } from '../src/guard/cover-watcher';
import type { GuardHost } from '../src/host';
import { noteCoverName } from '../src/naming/names';
import { normalizeSettings } from '../src/settings/settings';
import { fakeGuard } from './fake-app';

test('covers folder: Attachments/Covers by default; empty allowed, hidden refused', () => {
	assert.equal(normalizeSettings({}).coversFolder, 'Attachments/Covers');
	assert.equal(normalizeSettings({ coversFolder: '/Images/Capas/' }).coversFolder, 'Images/Capas');
	assert.equal(normalizeSettings({ coversFolder: '' }).coversFolder, '');
	assert.equal(normalizeSettings({ coversFolder: '.covers' }).coversFolder, 'Attachments/Covers');
});

test('out of place: loose files and covers outside the covers folder; nothing inside it', () => {
	const { rules, file } = fakeGuard(
		[
			'Attachments/Covers/silo-s01-cover.jpg',
			'Attachments/Covers/poster.jpg',
			'Attachments/Covers/revista-x-12-cover.png',
			'Attachments/silo-s02-cover.jpg',
			'Attachments/AI Generated/estudo-cover.png',
			'Attachments/report-cover.pdf',
			'Attachments/AI Generated/covers-original-urls.csv',
			'Inbox/foto.png',
			'Inbox/livro-cover.webp',
			'Templates/modelo-cover.jpg',
		],
		{},
		{ ignoredFolders: ['Templates'] },
	);
	const outOfPlace = (path: string) => rules.isOutOfPlace(file(path));
	assert.equal(outOfPlace('Attachments/Covers/silo-s01-cover.jpg'), false);
	assert.equal(outOfPlace('Attachments/Covers/poster.jpg'), false);
	assert.equal(outOfPlace('Attachments/Covers/revista-x-12-cover.png'), false);
	assert.equal(outOfPlace('Attachments/silo-s02-cover.jpg'), true);
	assert.equal(outOfPlace('Attachments/AI Generated/estudo-cover.png'), true);
	assert.equal(outOfPlace('Attachments/report-cover.pdf'), false);
	assert.equal(outOfPlace('Attachments/AI Generated/covers-original-urls.csv'), false);
	assert.equal(outOfPlace('Inbox/foto.png'), true);
	assert.equal(outOfPlace('Inbox/livro-cover.webp'), true);
	assert.equal(outOfPlace('Templates/modelo-cover.jpg'), false);
});

test('out of place: without a covers folder, covers stay anywhere in the attachments folder', () => {
	const { rules, file } = fakeGuard(['Attachments/silo-s02-cover.jpg', 'Inbox/livro-cover.webp'], {}, { coversFolder: '' });
	assert.equal(rules.isOutOfPlace(file('Attachments/silo-s02-cover.jpg')), false);
	assert.equal(rules.isOutOfPlace(file('Inbox/livro-cover.webp')), true);
});

test('plan: covers go to the covers folder, keeping a cover name; other files to the attachments folder', () => {
	const { planner, file } = fakeGuard(
		['Attachments/silo-s02-cover.jpg', 'Attachments/Covers/silo-s01-cover.jpg', 'Inbox/imagem.png', 'Inbox/capa.jpg'],
		{
			'Series/silo-s02.md': { frontmatter: { cover: '[[silo-s02-cover.jpg]]' }, links: ['silo-s02-cover.jpg'] },
			'Series/silo-s01.md': { frontmatter: { cover: '[[capa.jpg]]', tags: ['ai-generated'] }, links: ['capa.jpg'] },
			'Inbox/nota.md': { links: ['imagem.png'] },
		},
	);
	assert.equal(planner.planExisting(file('Attachments/silo-s02-cover.jpg')).path, 'Attachments/Covers/silo-s02-cover.jpg');
	// The note's cover, even for an AI-generated note: the cover name, taken → "-2".
	assert.equal(planner.planExisting(file('Inbox/capa.jpg')).path, 'Attachments/Covers/silo-s01-cover-2.jpg');
	assert.equal(planner.planExisting(file('Inbox/imagem.png')).path, 'Attachments/nota-1.png');
	// A new file named like a cover, with no note yet (a plugin saving a cover before its note).
	assert.equal(planner.plan({ basename: 'duna-cover', extension: 'jpg', note: null }).path, 'Attachments/Covers/duna-cover.jpg');
	assert.equal(planner.plan({ basename: 'duna-covers', extension: 'jpg', note: null }).path, 'Attachments/duna-covers.jpg');
});

test('orphans: a cover property counts, as a link, a plain name or a path, alone or in a list', async () => {
	const guard = fakeGuard(
		[
			'Attachments/Covers/a-cover.jpg',
			'Attachments/Covers/b-cover.jpg',
			'Attachments/Covers/c-cover.jpg',
			'Attachments/Covers/d-cover.jpg',
			'Attachments/Covers/e-cover.jpg',
		],
		{
			'A.md': { frontmatter: { cover: '[[a-cover.jpg]]' } },
			'B.md': { frontmatter: { cover: 'b-cover.jpg' } },
			'C.md': { frontmatter: { cover: 'Attachments/Covers/c-cover.jpg' } },
			'D.md': { frontmatter: { cover: ['https://img.example/x.jpg', '[[d-cover.jpg]]'] } },
		},
	);
	assert.deepEqual(
		[...coverTargets(guard.app, 'cover')].sort(),
		['Attachments/Covers/a-cover.jpg', 'Attachments/Covers/b-cover.jpg', 'Attachments/Covers/c-cover.jpg', 'Attachments/Covers/d-cover.jpg'],
	);
	const orphans = await findOrphans(guard.app, guard.rules, 'cover');
	assert.deepEqual(
		orphans.map((file) => file.path),
		['Attachments/Covers/e-cover.jpg'],
	);
	assert.equal(coverTargets(guard.app, '').size, 0);
});

test('external covers: notes whose cover is a web link, outside ignored folders', () => {
	const guard = fakeGuard(
		[],
		{
			'Series/silo-s01.md': { frontmatter: { cover: 'https://img.example/silo.jpg' } },
			'Series/silo-s02.md': { frontmatter: { cover: ' http://img.example/silo2.jpg ' } },
			'Series/silo-s03.md': { frontmatter: { cover: '[[silo-s03-cover.jpg]]' } },
			'Series/silo-s04.md': { frontmatter: { cover: ['https://img.example/a.jpg'] } },
			'Series/silo-s05.md': { frontmatter: { cover: '' } },
			'Templates/media.md': { frontmatter: { cover: 'https://img.example/template.jpg' } },
		},
		{ ignoredFolders: ['Templates'] },
	);
	assert.deepEqual(
		externalCovers(guard.app, guard.rules, 'cover').map(({ note, url }) => [note.path, url]),
		[
			['Series/silo-s01.md', 'https://img.example/silo.jpg'],
			['Series/silo-s02.md', 'http://img.example/silo2.jpg'],
		],
	);
	assert.deepEqual(externalCovers(guard.app, guard.rules, ''), []);
});

const watch = async (guard: ReturnType<typeof fakeGuard>, notePath: string): Promise<void> => {
	const watcher = new CoverWatcher({ ...guard, register: () => undefined, registerEvent: () => undefined } as unknown as GuardHost);
	await (watcher as unknown as { check: (note: TFile) => Promise<void> }).check(guard.file(notePath));
};

test('cover name: kept when it fits the note, its series or its folder', () => {
	const taken = () => false;
	assert.equal(noteCoverName('naruto-shippuden-cover', 'naruto-shippuden-s02', 'jpg', taken), 'naruto-shippuden-cover');
	assert.equal(noteCoverName('naruto-shippuden-s02-cover', 'naruto-shippuden-s02', 'jpg', taken), 'naruto-shippuden-s02-cover');
	// The series was renamed: its poster follows the new series name; a season image follows the note.
	assert.equal(noteCoverName('naruto-cover', 'naruto-shippuden-s02', 'jpg', taken), 'naruto-shippuden-cover');
	assert.equal(noteCoverName('naruto-s02-cover', 'naruto-shippuden-s02', 'jpg', taken), 'naruto-shippuden-s02-cover');
	assert.equal(noteCoverName('capa-provisoria', 'naruto-shippuden-s02', 'png', taken), 'naruto-shippuden-s02-cover');
	assert.equal(noteCoverName('capa-provisoria', 'silo', 'png', taken), 'silo-cover');
});

test('watcher: a season with the series poster, alone for a moment, keeps it', async () => {
	const guard = fakeGuard(['Attachments/Covers/naruto-shippuden-cover.jpg'], {
		'Series/naruto-shippuden-s01.md': { frontmatter: { cover: '[[naruto-shippuden-cover.jpg]]' }, links: ['naruto-shippuden-cover.jpg'] },
	});
	await watch(guard, 'Series/naruto-shippuden-s01.md');
	assert.deepEqual(guard.moves, []);
});

test('watcher: a cover another note points to, even as plain text, is never touched', async () => {
	const guard = fakeGuard(['Attachments/Covers/poster.jpg', 'Attachments/capa.png'], {
		'Series/horta-s01.md': { frontmatter: { cover: '[[poster.jpg]]' }, links: ['poster.jpg'] },
		'Series/horta-s02.md': { frontmatter: { cover: 'poster.jpg' } },
		'Livros/farol.md': { frontmatter: { cover: '[[capa.png]]' }, links: ['capa.png'] },
		'Livros/farol-2.md': { links: ['capa.png'] },
	});
	await watch(guard, 'Series/horta-s01.md');
	await watch(guard, 'Livros/farol.md');
	assert.deepEqual(guard.moves, []);
});

test('watcher: covers go into the covers folder, and only get renamed inside it', async () => {
	const guard = fakeGuard(['Attachments/capa.png', 'Attachments/Covers/poster.jpg', 'Attachments/Covers/jornada-da-odisseia-cover.jpg'], {
		'Livros/o-farol.md': { frontmatter: { cover: '[[capa.png]]' }, links: ['capa.png'] },
		'Filmes/duna.md': { frontmatter: { cover: '[[poster.jpg]]', tags: ['ai-generated'] }, links: ['poster.jpg'] },
		'Projetos/Jornada da Odisseia/index.md': { frontmatter: { cover: '[[jornada-da-odisseia-cover.jpg]]' }, links: ['jornada-da-odisseia-cover.jpg'] },
	});
	await watch(guard, 'Livros/o-farol.md');
	await watch(guard, 'Filmes/duna.md');
	await watch(guard, 'Projetos/Jornada da Odisseia/index.md');
	assert.deepEqual(guard.moves, ['Attachments/capa.png → Attachments/Covers/o-farol-cover.png', 'Attachments/Covers/poster.jpg → Attachments/Covers/duna-cover.jpg']);
});

test('watcher: a shared series poster outside the covers folder is moved in with its name', async () => {
	const guard = fakeGuard(['Attachments/naruto-shippuden-cover.jpg'], {
		'Series/naruto-shippuden-s01.md': { frontmatter: { cover: '[[naruto-shippuden-cover.jpg]]' }, links: ['naruto-shippuden-cover.jpg'] },
	});
	await watch(guard, 'Series/naruto-shippuden-s01.md');
	assert.deepEqual(guard.moves, ['Attachments/naruto-shippuden-cover.jpg → Attachments/Covers/naruto-shippuden-cover.jpg']);
});

test('download plan: seasons with the same link share the series poster, reused when it exists', () => {
	const guard = fakeGuard(['Attachments/Covers/naruto-shippuden-cover.jpg'], {
		'Series/naruto-shippuden-s01.md': {},
		'Series/naruto-shippuden-s02.md': {},
		'Series/silo-s01.md': {},
		'Series/silo-s02.md': {},
		'Series/horta-s03.md': {},
		'Filmes/duna.md': {},
		'Filmes/duna-1984.md': {},
	});
	const covers = [
		['Series/naruto-shippuden-s01.md', 'https://img.example/naruto.jpg'],
		['Series/naruto-shippuden-s02.md', 'https://img.example/naruto.jpg'],
		['Series/silo-s01.md', 'https://img.example/silo.jpg'],
		['Series/silo-s02.md', 'https://img.example/silo.jpg'],
		['Series/horta-s03.md', 'https://img.example/horta-3.jpg'],
		['Filmes/duna.md', 'https://img.example/duna.jpg'],
		['Filmes/duna-1984.md', 'https://img.example/duna.jpg'],
	].map(([path, url]) => ({ note: guard.file(path ?? ''), url: url ?? '' }));
	const jobs = planDownloads(guard.app, covers, 'Attachments/Covers').map((job) => ({
		notes: job.notes.map((note) => note.basename),
		slug: job.slug,
		existing: job.existing?.path ?? null,
		alsoMatch: job.alsoMatch,
	}));
	assert.deepEqual(jobs, [
		{ notes: ['duna-1984'], slug: 'duna-1984', existing: null, alsoMatch: [] },
		{ notes: ['duna'], slug: 'duna', existing: null, alsoMatch: [] },
		{ notes: ['horta-s03'], slug: 'horta-s03', existing: null, alsoMatch: ['horta'] },
		{ notes: ['naruto-shippuden-s01', 'naruto-shippuden-s02'], slug: 'naruto-shippuden', existing: 'Attachments/Covers/naruto-shippuden-cover.jpg', alsoMatch: [] },
		{ notes: ['silo-s01', 'silo-s02'], slug: 'silo', existing: null, alsoMatch: [] },
	]);
});
