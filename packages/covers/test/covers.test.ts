import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	coverLinkText,
	coverName,
	coverValues,
	fitWithin,
	hasTransparency,
	imageExtension,
	isCoverFile,
	isCoverNameFor,
	isCoverNameOf,
	isImageResponse,
	isWebUrl,
	mediaType,
	noteSlug,
	provideCover,
	resolveAttachmentFolder,
	saveCover,
	seriesSlug,
	sniffExtension,
	swapCover,
} from '../src';
import { fakeApp } from './fake-app';

test('note slug: the file name, or the folder for index notes', () => {
	assert.equal(noteSlug('Series/Silo/silo-s01.md'), 'silo-s01');
	assert.equal(noteSlug('Projects/Jornada da Odisseia/index.md'), 'jornada-da-odisseia');
	assert.equal(noteSlug('Podcasts/Rádio Pixel/index.md'), 'radio-pixel');
	assert.equal(noteSlug('index.md'), 'index');
	assert.equal(noteSlug('Inbox/Relatório Trimestral.md'), 'relatorio-trimestral');
});

test('cover name: <slug>-cover, with a counter only when taken (case ignored)', () => {
	const taken = new Set(['silo-s01-cover.jpg', 'silo-s01-cover-2.jpg']);
	assert.equal(coverName('silo-s02', 'jpg', (name) => taken.has(name.toLowerCase())), 'silo-s02-cover');
	assert.equal(coverName('silo-s01', 'jpg', (name) => taken.has(name.toLowerCase())), 'silo-s01-cover-3');
	assert.equal(coverName('silo-s01', 'png', (name) => taken.has(name.toLowerCase())), 'silo-s01-cover');
	assert.equal(coverName('SILO-S01', 'jpg', (name) => taken.has(name.toLowerCase())), 'SILO-S01-cover-3');
});

test('cover names: of a note, and of any image', () => {
	assert.equal(isCoverNameOf('silo-s01-cover', 'silo-s01'), true);
	assert.equal(isCoverNameOf('silo-s01-cover-2', 'silo-s01'), true);
	assert.equal(isCoverNameOf('silo-s01-cover', 'silo-s02'), false);
	assert.equal(isCoverNameOf('silo-s01-covers', 'silo-s01'), false);
	assert.equal(isCoverNameOf('a.b-cover', 'a.b'), true);
	assert.equal(isCoverNameOf('axb-cover', 'a.b'), false);
	assert.equal(isCoverFile('revista-x-123-cover', 'jpg'), true);
	assert.equal(isCoverFile('book-cover-2', 'PNG'), true);
	assert.equal(isCoverFile('cover', 'jpg'), false);
	assert.equal(isCoverFile('covers-original-urls', 'csv'), false);
	assert.equal(isCoverFile('report-cover', 'pdf'), false);
});

test('attachment folder: root, a vault path, or relative to the note', () => {
	assert.equal(resolveAttachmentFolder('/', 'A/b.md'), '');
	assert.equal(resolveAttachmentFolder('', 'A/b.md'), '');
	assert.equal(resolveAttachmentFolder('Attachments', 'A/b.md'), 'Attachments');
	assert.equal(resolveAttachmentFolder(' /Attachments/ ', 'A/b.md'), 'Attachments');
	assert.equal(resolveAttachmentFolder('./', 'A/B/c.md'), 'A/B');
	assert.equal(resolveAttachmentFolder('./assets', 'A/B/c.md'), 'A/B/assets');
	assert.equal(resolveAttachmentFolder('./assets', 'c.md'), 'assets');
});

test('size: the longest side fits 1200 px, smaller images keep theirs', () => {
	assert.deepEqual(fitWithin(300, 431), { width: 300, height: 431 });
	assert.deepEqual(fitWithin(1200, 1200), { width: 1200, height: 1200 });
	assert.deepEqual(fitWithin(2000, 3000), { width: 800, height: 1200 });
	assert.deepEqual(fitWithin(2400, 1000), { width: 1200, height: 500 });
	assert.deepEqual(fitWithin(12000, 5), { width: 1200, height: 1 });
});

const bytes = (...values: number[]): ArrayBuffer => new Uint8Array(values).buffer;
const text = (value: string): ArrayBuffer => new TextEncoder().encode(value).buffer;

test('format: from the bytes, else the content type, else the URL', () => {
	assert.equal(sniffExtension(bytes(0xff, 0xd8, 0xff, 0xe0)), 'jpg');
	assert.equal(sniffExtension(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), 'png');
	assert.equal(sniffExtension(text('GIF89a')), 'gif');
	assert.equal(sniffExtension(text('RIFF\0\0\0\0WEBPVP8 ')), 'webp');
	assert.equal(sniffExtension(text('\0\0\0\x1cftypavif')), 'avif');
	assert.equal(sniffExtension(text('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg">')), 'svg');
	assert.equal(sniffExtension(text('<html>')), null);
	// The bytes win over a wrong content type; then the type; then the URL.
	assert.equal(imageExtension(bytes(0xff, 0xd8, 0xff), 'image/png'), 'jpg');
	assert.equal(imageExtension(bytes(1, 2, 3), 'image/webp; q=1'), 'webp');
	assert.equal(imageExtension(bytes(1, 2, 3), '', 'https://img.example/poster.JPEG?w=500'), 'jpg');
	assert.equal(imageExtension(bytes(1, 2, 3), '', 'https://img.example/poster'), null);
});

test('series: seasons share "<series slug>-cover"', () => {
	assert.equal(seriesSlug('naruto-shippuden-s02'), 'naruto-shippuden');
	assert.equal(seriesSlug('horta-selvagem-2019-s10'), 'horta-selvagem-2019');
	assert.equal(seriesSlug('silo'), null);
	assert.equal(seriesSlug('s01'), null);
	assert.equal(isCoverNameFor('naruto-shippuden-cover', 'naruto-shippuden-s02'), true);
	assert.equal(isCoverNameFor('naruto-shippuden-s02-cover', 'naruto-shippuden-s02'), true);
	assert.equal(isCoverNameFor('naruto-cover', 'naruto-shippuden-s02'), false);
	assert.equal(isCoverNameFor('silo-cover', 'silo'), true);
});

test('transparency: any pixel with alpha below 255', () => {
	assert.equal(hasTransparency([1, 2, 3, 255, 4, 5, 6, 255]), false);
	assert.equal(hasTransparency([1, 2, 3, 255, 4, 5, 6, 254]), true);
	assert.equal(hasTransparency([]), false);
});

test('responses: images, unknown types and octet-stream pass; pages do not', () => {
	assert.equal(mediaType('image/JPEG; charset=binary'), 'image/jpeg');
	assert.equal(isImageResponse('image/webp'), true);
	assert.equal(isImageResponse(''), true);
	assert.equal(isImageResponse('application/octet-stream'), true);
	assert.equal(isImageResponse('text/html; charset=utf-8'), false);
	assert.equal(isWebUrl('https://img.example/a.jpg'), true);
	assert.equal(isWebUrl('http://img.example/a.jpg'), true);
	assert.equal(isWebUrl('file:///a.jpg'), false);
	assert.equal(isWebUrl('[[a.jpg]]'), false);
});

test('cover values: links, plain names and paths point to files; URLs do not', () => {
	assert.equal(coverLinkText('[[silo-s01-cover.jpg]]'), 'silo-s01-cover.jpg');
	assert.equal(coverLinkText('![[silo-s01-cover.jpg|Silo]]'), 'silo-s01-cover.jpg');
	assert.equal(coverLinkText('Attachments/Covers/x.jpg'), 'Attachments/Covers/x.jpg');
	assert.equal(coverLinkText('https://img.example/x.jpg'), null);
	assert.equal(coverLinkText(''), null);
	assert.equal(coverLinkText(42), null);
	assert.deepEqual(coverValues(['[[a.jpg]]', 3, 'b.png']), ['[[a.jpg]]', 'b.png']);
	assert.deepEqual(coverValues(null), []);
});

const image = { data: bytes(0xff, 0xd8, 0xff, 1), extension: 'jpg' };

test('save: in the covers folder, named after the slug, unique in the whole vault', async () => {
	const vault = fakeApp(['Other/silo-s01-cover.jpg']);
	const first = await saveCover(vault.app, image, 'Attachments/Covers', 'silo-s02');
	const second = await saveCover(vault.app, image, 'Attachments/Covers', 'silo-s01');
	assert.equal(first.path, 'Attachments/Covers/silo-s02-cover.jpg');
	assert.equal(second.path, 'Attachments/Covers/silo-s01-cover-2.jpg');
});

test('swap: the old cover goes to .trash with its path and the new one takes the plain name', async () => {
	const vault = fakeApp(['Attachments/Covers/silo-s01-cover.jpg']);
	vault.setNote('Series/silo-s01.md', { cover: '[[silo-s01-cover.jpg]]' });
	const note = vault.file('Series/silo-s01.md');
	const next = await saveCover(vault.app, image, 'Attachments/Covers', 'silo-s01');
	assert.equal(next.name, 'silo-s01-cover-2.jpg');
	const writes: string[] = [];
	const value = await swapCover(vault.app, {
		note,
		property: 'cover',
		slug: 'silo-s01',
		next,
		write: async (cover) => {
			writes.push(cover);
			vault.setNote(note.path, { cover });
		},
	});
	assert.equal(value, '[[silo-s01-cover.jpg]]');
	assert.deepEqual(writes, ['[[silo-s01-cover-2.jpg]]', '[[silo-s01-cover.jpg]]']);
	assert.deepEqual(vault.paths(), ['Attachments/Covers/silo-s01-cover.jpg', 'Series/silo-s01.md']);
	assert.deepEqual(vault.hidden(), ['.trash/Attachments/Covers/silo-s01-cover.jpg']);
	assert.equal(vault.frontmatter(note.path).cover, '[[silo-s01-cover.jpg]]');
});

test('swap to a URL: the old cover goes to .trash', async () => {
	const vault = fakeApp(['Attachments/silo-s01-cover.webp']);
	vault.setNote('Series/silo-s01.md', { cover: '[[silo-s01-cover.webp]]' });
	const note = vault.file('Series/silo-s01.md');
	const value = await swapCover(vault.app, {
		note,
		property: 'cover',
		slug: 'silo-s01',
		next: 'https://img.example/silo.jpg',
		write: async (cover) => vault.setNote(note.path, { cover }),
	});
	assert.equal(value, 'https://img.example/silo.jpg');
	assert.deepEqual(vault.hidden(), ['.trash/Attachments/silo-s01-cover.webp']);
});

test('swap: a cover another note uses, or the same note embeds, stays', async () => {
	const vault = fakeApp(['Attachments/Covers/poster.jpg', 'Attachments/Covers/banner.jpg']);
	vault.setNote('Series/silo-s01.md', { cover: '[[poster.jpg]]' });
	vault.setNote('Series/silo-s02.md', { cover: '[[poster.jpg]]' });
	vault.setNote('Series/silo-s03.md', { cover: '[[banner.jpg]]' }, ['banner.jpg']);
	for (const [path, slug] of [
		['Series/silo-s01.md', 'silo-s01'],
		['Series/silo-s03.md', 'silo-s03'],
	] as const) {
		const note = vault.file(path);
		const next = await saveCover(vault.app, image, 'Attachments/Covers', slug);
		await swapCover(vault.app, { note, property: 'cover', slug, next, write: async (cover) => vault.setNote(path, { cover }) });
	}
	assert.deepEqual(vault.hidden(), []);
	assert.deepEqual(vault.paths(), [
		'Attachments/Covers/banner.jpg',
		'Attachments/Covers/poster.jpg',
		'Attachments/Covers/silo-s01-cover.jpg',
		'Attachments/Covers/silo-s03-cover.jpg',
		'Series/silo-s01.md',
		'Series/silo-s02.md',
		'Series/silo-s03.md',
	]);
});

test('save: a cover of the note with the same bytes is reused, not copied', async () => {
	const vault = fakeApp(['Attachments/Covers/silo-s01-cover.jpg', 'Attachments/Covers/silo-s02-cover.jpg'], {
		'Attachments/Covers/silo-s01-cover.jpg': [0xff, 0xd8, 0xff, 1],
		'Attachments/Covers/silo-s02-cover.jpg': [0xff, 0xd8, 0xff, 2],
	});
	const same = await saveCover(vault.app, image, 'Attachments/Covers', 'silo-s01');
	const other = await saveCover(vault.app, image, 'Attachments/Covers', 'silo-s02');
	assert.equal(same.path, 'Attachments/Covers/silo-s01-cover.jpg');
	assert.equal(other.path, 'Attachments/Covers/silo-s02-cover-2.jpg');
});

test('shared poster: an existing "<series>-cover" is reused without downloading; a missing one is downloaded once', async () => {
	// Decoding stands in for the app's: a 300×400 image fits, so the bytes are kept as they came.
	Object.assign(globalThis, { createImageBitmap: async () => ({ width: 300, height: 400, close: () => undefined }) });
	const vault = fakeApp(['Attachments/Covers/naruto-shippuden-cover.webp']);
	let downloads = 0;
	const download = async () => {
		downloads++;
		return { data: bytes(0xff, 0xd8, 0xff, 9), contentType: 'image/jpeg' };
	};
	const reused = await provideCover(vault.app, { folder: 'Attachments/Covers', slug: 'naruto-shippuden', shared: true }, download);
	assert.equal(reused.path, 'Attachments/Covers/naruto-shippuden-cover.webp');
	assert.equal(downloads, 0);
	const fresh = await provideCover(vault.app, { folder: 'Attachments/Covers', slug: 'horta-selvagem', shared: true }, download);
	assert.equal(fresh.path, 'Attachments/Covers/horta-selvagem-cover.jpg');
	assert.equal(downloads, 1);
});

test('swap away from a shared poster: it stays while another season points to it', async () => {
	const vault = fakeApp(['Attachments/Covers/naruto-shippuden-cover.jpg']);
	vault.setNote('Series/naruto-shippuden-s01.md', { cover: '[[naruto-shippuden-cover.jpg]]' });
	vault.setNote('Series/naruto-shippuden-s02.md', { cover: '[[naruto-shippuden-cover.jpg]]' });
	const note = vault.file('Series/naruto-shippuden-s02.md');
	const next = await saveCover(vault.app, image, 'Attachments/Covers', 'naruto-shippuden-s02');
	await swapCover(vault.app, { note, property: 'cover', slug: 'naruto-shippuden-s02', next, write: async (cover) => vault.setNote(note.path, { cover }) });
	assert.deepEqual(vault.hidden(), []);
	assert.equal(vault.frontmatter(note.path).cover, '[[naruto-shippuden-s02-cover.jpg]]');
	// The last season leaves it too: now nothing points to it, so it goes to .trash.
	const first = vault.file('Series/naruto-shippuden-s01.md');
	const own = await saveCover(vault.app, image, 'Attachments/Covers', 'naruto-shippuden-s01');
	await swapCover(vault.app, { note: first, property: 'cover', slug: 'naruto-shippuden-s01', next: own, write: async (cover) => vault.setNote(first.path, { cover }) });
	assert.deepEqual(vault.hidden(), ['.trash/Attachments/Covers/naruto-shippuden-cover.jpg']);
});

test('swap to a shared poster another season uses: never renamed', async () => {
	const vault = fakeApp(['Attachments/Covers/naruto-shippuden-cover-2.jpg', 'Attachments/Covers/naruto-shippuden-s02-cover.jpg']);
	vault.setNote('Series/naruto-shippuden-s01.md', { cover: '[[naruto-shippuden-cover-2.jpg]]' });
	vault.setNote('Series/naruto-shippuden-s02.md', { cover: '[[naruto-shippuden-s02-cover.jpg]]' });
	const note = vault.file('Series/naruto-shippuden-s02.md');
	const shared = vault.file('Attachments/Covers/naruto-shippuden-cover-2.jpg');
	const value = await swapCover(vault.app, { note, property: 'cover', slug: 'naruto-shippuden', next: shared, write: async (cover) => vault.setNote(note.path, { cover }) });
	assert.equal(value, '[[naruto-shippuden-cover-2.jpg]]');
	assert.equal(shared.path, 'Attachments/Covers/naruto-shippuden-cover-2.jpg');
	assert.deepEqual(vault.hidden(), ['.trash/Attachments/Covers/naruto-shippuden-s02-cover.jpg']);
});
