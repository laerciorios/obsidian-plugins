import type { App } from 'obsidian';
import type { PODCAST_STATUSES } from './constants';
import type { FeedStore } from './feeds/feed-store';

export type PodcastStatus = (typeof PODCAST_STATUSES)[number];

/** One `<item>` of a feed, with only the fields the plugin uses (the cache keeps these). */
export interface FeedItem {
	/** `guid`, else the link, else title + date: what tells two items apart. */
	key: string;
	/** Title as the feed gives it. */
	title: string;
	/** `itunes:episode`, or null. */
	number: number | null;
	/** `pubDate` in epoch milliseconds, or null when missing or unreadable. */
	date: number | null;
	/** `link`, or "". */
	link: string;
	/** `itunes:image` of the item, or "". */
	image: string;
	/** `itunes:duration` in seconds, or null. */
	duration: number | null;
	/**
	 * `content:encoded`, else `description`, else `itunes:summary`, as plain
	 * text (see htmlToText). The cache keeps it for the newest items only: ""
	 * when there is none or it was not kept.
	 */
	description: string;
}

/** What the channel says about itself. */
export interface FeedChannel {
	title: string;
	/** `itunes:image` (or `image/url`), or "". */
	image: string;
	/** Site of the podcast, or "". */
	link: string;
	/** Older items may be asked with `?paged=N` (false when the feed says it has a single page). */
	pageable: boolean;
}

export interface ParsedFeed {
	channel: FeedChannel;
	items: FeedItem[];
}

/** Why the last read of a feed failed. Stored in the cache: never translated text. */
export type FeedErrorCode = 'insecure' | 'blocked' | 'http' | 'network' | 'timeout' | 'invalid';

export interface FeedFailure {
	code: FeedErrorCode;
	/** HTTP status for `http`. */
	status?: number;
	at: number;
}

/** A feed as the cache keeps it (one JSON file per feed). */
export interface FeedRecord {
	/** 1: written before descriptions were kept (read again in full); 2: current. */
	version: 1 | 2;
	url: string;
	etag: string;
	lastModified: string;
	/** Last successful read (200 or 304); 0 when never read. */
	fetchedAt: number;
	/** Last failed read, cleared by a successful one. */
	error: FeedFailure | null;
	channel: FeedChannel;
	/** The items of the feed itself, newest first as the feed lists them. */
	items: FeedItem[];
	/** Items brought by "Load older" (`?paged=N`), not in `items`. */
	older: FeedItem[];
	/** Next `?paged=N` to ask for; null when the feed has no pages or they ended. */
	nextPage: number | null;
}

/** A podcast note (`kind: podcast`) of the podcasts folder. */
export interface Podcast {
	/** Path of the podcast note (`<folder>/index.md`). */
	path: string;
	/** Folder of the podcast: its episodes live here. */
	folder: string;
	title: string;
	aliases: string[];
	programs: string[];
	topics: string[];
	areas: string[];
	/** As written in the note; "" when missing. */
	status: string;
	/** `source_url`: the feed (or a site). */
	feedUrl: string;
	/** `cover`: a URL or a link to an attachment. */
	cover: string;
}

/** An episode note (`kind: podcast-episode`) already in the vault. */
export interface EpisodeNote {
	path: string;
	basename: string;
	title: string;
	program: string;
	number: number | null;
	/** YYYY-MM-DD or null. */
	published: string | null;
	sourceUrl: string;
}

/** A feed item read for one podcast: the values the form starts with. */
export interface EpisodeValues {
	key: string;
	/** Clean title: `#N: text`, or the text alone. */
	title: string;
	/** The title in the feed. */
	original: string;
	/** One of the podcast's programs, or "". */
	program: string;
	number: number | null;
	/** Local date of `pubDate` (YYYY-MM-DD), or null. */
	published: string | null;
	/** Epoch ms of `pubDate`, for sorting and the suggestions window. */
	date: number | null;
	link: string;
	image: string;
	duration: number | null;
	/** Plain-text description, or "" when the cache does not have it. */
	description: string;
}

/** An episode of a feed shown in the modal. */
export interface Entry {
	podcast: Podcast;
	episode: EpisodeValues;
	/** The note of this episode, when it is already in the vault. */
	existing: EpisodeNote | null;
}

/** A podcast that does not exist yet, typed in the form (or read from a feed). */
export interface NewPodcastDraft {
	name: string;
	topics: string[];
	programs: string[];
	status: PodcastStatus;
	feedUrl: string;
	cover: string;
	/** Site of the channel, for the `Site:` line. */
	site: string;
}

/** Where the cover of a new note comes from. */
export type CoverChoice = 'episode' | 'podcast';

/** What of the feed description goes into a new note. */
export interface ExtrasChoice {
	description: boolean;
	chapters: boolean;
}

export interface PodcastCatalogSettings {
	version: 1;
	folder: string;
	episodeTemplate: string;
	podcastTemplate: string;
	windowDays: number;
	cacheMinutes: number;
	openAfterCreate: boolean;
	/** Dismissed suggestions: item key → item date (ms), dropped once out of the window. */
	dismissed: Record<string, number>;
	/** Cover choice remembered per podcast note path. */
	covers: Record<string, CoverChoice>;
	/** Covers saved as files instead of links: the last choice made in a form. */
	downloadCovers: boolean;
	/** Downloaded covers go to this folder inside the attachments folder ("" for that folder itself). */
	coversFolder: string;
	/** Description and chapters choices remembered per podcast note path. */
	extras: Record<string, ExtrasChoice>;
}

/** What the modal and the settings need from the plugin. */
export interface CatalogContext {
	readonly app: App;
	readonly settings: PodcastCatalogSettings;
	readonly feeds: FeedStore;
	settingsChanged(): void;
}
