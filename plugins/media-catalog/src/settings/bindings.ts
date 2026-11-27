import { ALBUM_SOURCES, BOOK_SOURCES, CATALOG_STATUSES, HLTB_MEASURES, MOVIE_SOURCES } from '../constants';
import type { CatalogSettings } from '../types';
import { aliasCountry, backlogFolder, catalogFolder, flag, oneOf, subfolder, text, vaultPath } from './settings';

/**
 * Settings edited through declarative controls. The keys are the settings
 * fields themselves (the object is flat). Secret ids are written by their
 * own rows (see ./secrets), `lastKind` by the modal.
 */
export const CONTROL_KEYS = [
	'folder',
	'backlogFolder',
	'catalogTags',
	'backlogTags',
	'templateFile',
	'addSourceLink',
	'defaultStatus',
	'downloadCovers',
	'coversFolder',
	'movieSource',
	'bookSource',
	'albumSource',
	'albumIncludeEps',
	'albumIncludeSecondary',
	'albumItunesFallback',
	'albumTracklist',
	'albumTracksProperty',
	'aliasCountry',
	'hltbMeasure',
] as const;
export type ControlKey = (typeof CONTROL_KEYS)[number];

const CONTROL_KEY_SET: ReadonlySet<string> = new Set<string>(CONTROL_KEYS);

function isControlKey(key: string): key is ControlKey {
	return CONTROL_KEY_SET.has(key);
}

/** Per-key coercion; an invalid value keeps the current one. */
const WRITERS: { [K in ControlKey]: (settings: CatalogSettings, value: unknown) => void } = {
	folder: (settings, value) => {
		settings.folder = catalogFolder(value, settings.folder);
	},
	backlogFolder: (settings, value) => {
		settings.backlogFolder = backlogFolder(value, settings.backlogFolder);
	},
	catalogTags: (settings, value) => {
		settings.catalogTags = text(value, settings.catalogTags);
	},
	backlogTags: (settings, value) => {
		settings.backlogTags = text(value, settings.backlogTags);
	},
	templateFile: (settings, value) => {
		settings.templateFile = vaultPath(value, settings.templateFile);
	},
	addSourceLink: (settings, value) => {
		settings.addSourceLink = flag(value, settings.addSourceLink);
	},
	defaultStatus: (settings, value) => {
		settings.defaultStatus = oneOf(value, CATALOG_STATUSES, settings.defaultStatus);
	},
	downloadCovers: (settings, value) => {
		settings.downloadCovers = flag(value, settings.downloadCovers);
	},
	coversFolder: (settings, value) => {
		settings.coversFolder = subfolder(value, settings.coversFolder);
	},
	movieSource: (settings, value) => {
		settings.movieSource = oneOf(value, MOVIE_SOURCES, settings.movieSource);
	},
	bookSource: (settings, value) => {
		settings.bookSource = oneOf(value, BOOK_SOURCES, settings.bookSource);
	},
	albumSource: (settings, value) => {
		settings.albumSource = oneOf(value, ALBUM_SOURCES, settings.albumSource);
	},
	albumIncludeEps: (settings, value) => {
		settings.albumIncludeEps = flag(value, settings.albumIncludeEps);
	},
	albumIncludeSecondary: (settings, value) => {
		settings.albumIncludeSecondary = flag(value, settings.albumIncludeSecondary);
	},
	albumItunesFallback: (settings, value) => {
		settings.albumItunesFallback = flag(value, settings.albumItunesFallback);
	},
	albumTracklist: (settings, value) => {
		settings.albumTracklist = flag(value, settings.albumTracklist);
	},
	albumTracksProperty: (settings, value) => {
		settings.albumTracksProperty = flag(value, settings.albumTracksProperty);
	},
	aliasCountry: (settings, value) => {
		settings.aliasCountry = aliasCountry(value, settings.aliasCountry);
	},
	hltbMeasure: (settings, value) => {
		settings.hltbMeasure = oneOf(value, HLTB_MEASURES, settings.hltbMeasure);
	},
};

export function readSetting(settings: CatalogSettings, key: string): unknown {
	return isControlKey(key) ? settings[key] : undefined;
}

/** Returns false for unknown keys (nothing changed). */
export function writeSetting(settings: CatalogSettings, key: string, value: unknown): boolean {
	if (!isControlKey(key)) return false;
	WRITERS[key](settings, value);
	return true;
}
