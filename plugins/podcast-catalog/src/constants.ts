/**
 * Values written to notes (kinds, statuses, frontmatter keys, section
 * headings) are data, not UI: they are never translated.
 */

/** `kind` of the notes the plugin reads and writes. */
export const PODCAST_KIND = 'podcast';
export const EPISODE_KIND = 'podcast-episode';

/** `status` of a podcast note. */
export const PODCAST_STATUSES = ['following', 'sporadic', 'dropped'] as const;
/** Podcasts with this status are never suggested (their feed is not read). */
export const DROPPED_STATUS = 'dropped';
/** A podcast created from a single episode. */
export const SPORADIC_STATUS = 'sporadic';
/** A podcast created by "Add podcast". */
export const FOLLOWING_STATUS = 'following';

/** Frontmatter of a new episode note, in the order of the template (used when the template is missing). */
export const EPISODE_KEYS = [
	'kind',
	'title',
	'show',
	'program',
	'number',
	'published',
	'listened',
	'guests',
	'topics',
	'areas',
	'mentions',
	'source_url',
	'cover',
	'tags',
] as const;

/** Frontmatter of a new podcast note, in the order of the template (used when the template is missing). */
export const PODCAST_KEYS = [
	'kind',
	'title',
	'aliases',
	'programs',
	'hosts',
	'topics',
	'areas',
	'status',
	'started',
	'source_url',
	'cover',
	'tags',
] as const;

/** Tag of both note kinds when the template has none. */
export const PODCAST_TAG = 'podcast';

/** Where the cursor goes in a new episode note. */
export const SUMMARY_HEADING = '## Em uma frase';
/** Where the chapters of the feed go (the template's empty bullets are replaced). */
export const CHAPTERS_HEADING = '## Trechos';
/** Section with the feed description, added at the end of the note. */
export const DESCRIPTION_HEADING = '## Descrição do feed';
/** The podcast note section that gets the site line. */
export const ABOUT_HEADING = '## Sobre';
/** `Site: [domain](link)` in the about section of a new podcast note. */
export const SITE_LABEL = 'Site';

/** Folder and template conventions (never note names). Editable in the settings tab. */
export const DEFAULT_FOLDER = '1 - Knowledge/Entertainment/Podcasts/DB';
export const DEFAULT_EPISODE_TEMPLATE = 'podcast-episode';
export const DEFAULT_PODCAST_TEMPLATE = 'podcast';
export const DEFAULT_WINDOW_DAYS = 7;
export const DEFAULT_CACHE_MINUTES = 60;
export const MAX_WINDOW_DAYS = 365;
export const MAX_CACHE_MINUTES = 7 * 24 * 60;

/** Network. */
export const FEED_ACCEPT = 'application/rss+xml, application/xml;q=0.9, */*;q=0.8';
export const REQUEST_TIMEOUT_MS = 45_000;
/** Feeds read at the same time when the modal refreshes them. */
export const REFRESH_CONCURRENCY = 4;
/** `?paged=N` of WordPress feeds: the query parameter. */
export const PAGE_PARAM = 'paged';
/** Items per feed whose description the cache keeps (the newest); older pages keep all of theirs. */
export const DESCRIPTION_ITEMS = 100;
/** Subfolder of the plugin folder with one JSON file per feed. */
export const CACHE_FOLDER = 'cache';

/** UI. */
export const SEARCH_DEBOUNCE_MS = 250;
export const SAVE_DEBOUNCE_MS = 500;
export const SEARCH_LIMIT = 100;
export const RIBBON_ICON = 'podcast';
export const SETTINGS_ICON = 'podcast';

export const COMMAND_IDS = {
	addEpisode: 'add-episode',
	addPodcast: 'add-podcast',
	refreshFeeds: 'refresh-feeds',
} as const;

/** CSS classes, all prefixed `pc-`. */
export const CLS = {
	modal: 'pc-modal',
	tabs: 'pc-tabs',
	tab: 'pc-tab',
	tabActive: 'is-active',
	pane: 'pc-pane',
	toolbar: 'pc-toolbar',
	search: 'pc-search',
	status: 'pc-status',
	feedErrors: 'pc-feed-errors',
	feedError: 'pc-feed-error',
	results: 'pc-results',
	result: 'pc-result',
	selected: 'is-selected',
	cover: 'pc-cover',
	coverImg: 'pc-cover-img',
	coverEmpty: 'pc-cover-empty',
	resultBody: 'pc-result-body',
	resultTitle: 'pc-result-title',
	resultMeta: 'pc-result-meta',
	resultActions: 'pc-result-actions',
	inVault: 'pc-in-vault',
	more: 'pc-more',
	state: 'pc-state',
	hint: 'pc-hint',
	stateError: 'pc-state-error',
	spinner: 'pc-spinner',
	form: 'pc-form',
	original: 'pc-original',
	preview: 'pc-preview',
	duplicate: 'pc-duplicate',
	actions: 'pc-actions',
	block: 'pc-block',
	blockHeading: 'pc-block-heading',
	feedBad: 'pc-feed-bad',
} as const;
