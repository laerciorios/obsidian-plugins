import assert from 'node:assert/strict';
import { test } from 'node:test';
import { writeSetting } from '../src/settings/bindings';
import { defaultSettings, normalizeSettings } from '../src/settings/settings';
import { rememberDownload } from '../src/vault/covers';

test('covers: links by default, "Covers" inside the attachments folder', () => {
	const settings = defaultSettings();
	assert.equal(settings.downloadCovers, false);
	assert.equal(settings.coversFolder, 'Covers');
	assert.deepEqual(normalizeSettings({}), settings);
});

test('covers folder: slashes at the ends dropped, "" kept, hidden folders refused', () => {
	assert.equal(normalizeSettings({ coversFolder: '/Capas/' }).coversFolder, 'Capas');
	assert.equal(normalizeSettings({ coversFolder: '' }).coversFolder, '');
	assert.equal(normalizeSettings({ coversFolder: '.hidden' }).coversFolder, 'Covers');
	assert.equal(normalizeSettings({ downloadCovers: true }).downloadCovers, true);
	const settings = defaultSettings();
	assert.equal(writeSetting(settings, 'coversFolder', 'Images/Covers'), true);
	assert.equal(settings.coversFolder, 'Images/Covers');
	assert.equal(writeSetting(settings, 'downloadCovers', true), true);
	assert.equal(settings.downloadCovers, true);
});

test('cover choice: the form choice becomes the default, saved only when it changes', () => {
	const settings = defaultSettings();
	let saves = 0;
	const context = { settings, settingsChanged: () => saves++ };
	rememberDownload(context, true);
	rememberDownload(context, true);
	assert.equal(settings.downloadCovers, true);
	assert.equal(saves, 1);
	rememberDownload(context, false);
	assert.equal(settings.downloadCovers, false);
	assert.equal(saves, 2);
});
