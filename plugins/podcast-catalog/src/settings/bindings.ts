import { DEFAULT_EPISODE_TEMPLATE, DEFAULT_PODCAST_TEMPLATE } from '../constants';
import type { PodcastCatalogSettings } from '../types';
import { cacheMinutes, flag, podcastsFolder, subfolder, templateSetting, windowDays } from './settings';

/**
 * Settings edited through declarative controls. `dismissed`, `covers` and
 * `extras` are kept by the modal; `downloadCovers` by both.
 */
export const CONTROL_KEYS = [
	'folder',
	'episodeTemplate',
	'podcastTemplate',
	'windowDays',
	'cacheMinutes',
	'openAfterCreate',
	'downloadCovers',
	'coversFolder',
] as const;
export type ControlKey = (typeof CONTROL_KEYS)[number];

const CONTROL_KEY_SET: ReadonlySet<string> = new Set<string>(CONTROL_KEYS);

function isControlKey(key: string): key is ControlKey {
	return CONTROL_KEY_SET.has(key);
}

/** Per-key coercion; an invalid value keeps the current one. */
const WRITERS: { [K in ControlKey]: (settings: PodcastCatalogSettings, value: unknown) => void } = {
	folder: (settings, value) => {
		settings.folder = podcastsFolder(value, settings.folder);
	},
	episodeTemplate: (settings, value) => {
		settings.episodeTemplate = templateSetting(value, settings.episodeTemplate, DEFAULT_EPISODE_TEMPLATE);
	},
	podcastTemplate: (settings, value) => {
		settings.podcastTemplate = templateSetting(value, settings.podcastTemplate, DEFAULT_PODCAST_TEMPLATE);
	},
	windowDays: (settings, value) => {
		settings.windowDays = windowDays(value, settings.windowDays);
	},
	cacheMinutes: (settings, value) => {
		settings.cacheMinutes = cacheMinutes(value, settings.cacheMinutes);
	},
	openAfterCreate: (settings, value) => {
		settings.openAfterCreate = flag(value, settings.openAfterCreate);
	},
	downloadCovers: (settings, value) => {
		settings.downloadCovers = flag(value, settings.downloadCovers);
	},
	coversFolder: (settings, value) => {
		settings.coversFolder = subfolder(value, settings.coversFolder);
	},
};

export function readSetting(settings: PodcastCatalogSettings, key: string): unknown {
	return isControlKey(key) ? settings[key] : undefined;
}

/** Returns false for unknown keys (nothing changed). */
export function writeSetting(settings: PodcastCatalogSettings, key: string, value: unknown): boolean {
	if (!isControlKey(key)) return false;
	WRITERS[key](settings, value);
	return true;
}
