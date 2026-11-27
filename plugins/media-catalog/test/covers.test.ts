import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coverSlug } from '../src/catalog/cover-download';
import { rememberDownload } from '../src/modal/cover-choice';
import { isSeriesPoster } from '../src/modal/confirm-values';
import { writeSetting } from '../src/settings/bindings';
import { defaultSettings, normalizeSettings } from '../src/settings/settings';

test('covers folder: "Covers" inside the attachments folder by default', () => {
	assert.equal(defaultSettings().coversFolder, 'Covers');
	assert.equal(normalizeSettings({}).coversFolder, 'Covers');
});

test('covers folder: slashes at the ends dropped, "" kept, hidden folders refused', () => {
	assert.equal(normalizeSettings({ coversFolder: '/Capas/' }).coversFolder, 'Capas');
	assert.equal(normalizeSettings({ coversFolder: 'Images/Covers' }).coversFolder, 'Images/Covers');
	assert.equal(normalizeSettings({ coversFolder: '' }).coversFolder, '');
	assert.equal(normalizeSettings({ coversFolder: '.covers' }).coversFolder, 'Covers');
	assert.equal(normalizeSettings({ coversFolder: 3 }).coversFolder, 'Covers');
	const settings = defaultSettings();
	writeSetting(settings, 'coversFolder', 'Capas');
	assert.equal(settings.coversFolder, 'Capas');
	writeSetting(settings, 'coversFolder', 'a/.hidden');
	assert.equal(settings.coversFolder, 'Capas');
});

test('cover choice: the form choice becomes the default, saved only when it changes', () => {
	const settings = defaultSettings();
	let saves = 0;
	const context = { settings, settingsChanged: () => saves++ };
	assert.equal(settings.downloadCovers, false);
	rememberDownload(context, true);
	assert.equal(settings.downloadCovers, true);
	assert.equal(saves, 1);
	rememberDownload(context, true);
	assert.equal(saves, 1);
	rememberDownload(context, false);
	assert.equal(settings.downloadCovers, false);
	assert.equal(saves, 2);
});

const show = { provider: 'tvmaze', externalId: '1', kind: 'series', title: 'Horta Selvagem', coverUrl: 'https://static.tvmaze.com/show.jpg' } as const;

test('series poster: the show cover of a season is shared; a season image is not', () => {
	const season = { id: 's2', number: 2, episodes: 10, coverUrl: 'https://static.tvmaze.com/season-2.jpg' };
	assert.equal(isSeriesPoster({ result: show, season }, 'https://static.tvmaze.com/show.jpg'), true);
	assert.equal(isSeriesPoster({ result: show, season }, 'https://static.tvmaze.com/season-2.jpg'), false);
	// A season without its own image uses the show's.
	assert.equal(isSeriesPoster({ result: show, season: { id: 's3', number: 3, episodes: null } }, show.coverUrl), true);
	assert.equal(isSeriesPoster({ result: show, season: null }, show.coverUrl), false);
	assert.equal(isSeriesPoster({ result: { ...show, kind: 'movie' }, season }, show.coverUrl), false);
	assert.equal(isSeriesPoster({ result: show, season }, null), false);
});

test('cover slug: the series slug for a shared poster, the note slug otherwise', () => {
	assert.deepEqual(coverSlug('DB/Series/Horta Selvagem/horta-selvagem-s02.md', true), { slug: 'horta-selvagem', shared: true });
	assert.deepEqual(coverSlug('DB/Series/Horta Selvagem/horta-selvagem-2019-s02.md', true), { slug: 'horta-selvagem-2019', shared: true });
	assert.deepEqual(coverSlug('DB/Series/Horta Selvagem/horta-selvagem-s02.md', false), { slug: 'horta-selvagem-s02', shared: false });
	// No season suffix: nothing to share.
	assert.deepEqual(coverSlug('DB/Movies/girassois-em-marte.md', true), { slug: 'girassois-em-marte', shared: false });
});
