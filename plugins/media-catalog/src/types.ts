import type { App, TFile } from 'obsidian';
import type {
	ALBUM_SOURCES,
	AliasCountry,
	BOOK_SOURCES,
	CATALOG_STATUSES,
	DESTINATIONS,
	HLTB_MEASURES,
	KINDS,
	MOVIE_SOURCES,
	PRIORITIES,
	PROVIDER_IDS,
	STATUSES,
} from './constants';
import type { HltbClient } from './providers/hltb';

export type MediaKind = (typeof KINDS)[number];
export type Status = (typeof STATUSES)[number];
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];
export type Destination = (typeof DESTINATIONS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type HltbMeasure = (typeof HLTB_MEASURES)[number];
export type ProviderId = (typeof PROVIDER_IDS)[number];
export type MovieSource = (typeof MOVIE_SOURCES)[number];
export type BookSource = (typeof BOOK_SOURCES)[number];
export type AlbumSource = (typeof ALBUM_SOURCES)[number];

/** One item of a provider's search results. Everything except the ids and title is optional. */
export interface SearchResult {
	provider: ProviderId;
	/** The provider's own id (IMDb "tt…", TMDB movie id, TVmaze show id, Open Library work key…). */
	externalId: string;
	kind: MediaKind;
	title: string;
	year?: number;
	/** Second line of the result: cast, network, authors or platforms. */
	subtitle?: string;
	/** Full-size cover, written to the note. */
	coverUrl?: string;
	/** Small cover for the result list. Falls back to coverUrl. */
	thumbUrl?: string;
	/** Public page of the item, used for the "- <Source>: <url>" line and the reference note. */
	sourceUrl?: string;
	details?: {
		authors?: string[];
		pages?: number;
		isbn?: string;
		platforms?: string[];
		/** Albums: primary type, shown as a label in the result list. */
		albumType?: 'album' | 'ep';
		/** Albums: number of tracks, when the source gives it. */
		trackCount?: number;
		/** Series from TVmaze: the IMDb id of the show ("tt0903747"), for its title in a country. */
		imdbId?: string;
	};
}

/** One track of an album. `disc` and `position` start at 1. */
export interface Track {
	disc: number;
	position: number;
	/** Exactly as the source gives it. */
	title: string;
	lengthMs?: number;
}

/** One edition of an album (a MusicBrainz release; for iTunes, the collection itself). */
export interface Edition {
	id: string;
	title: string;
	/** "1997", "1997-05" or "1997-05-21". */
	date?: string;
	/** ISO country code or MusicBrainz's "XW"/"XE". */
	country?: string;
	/** Format of the first medium ("CD", "Digital Media", "12\" Vinyl"…). */
	format?: string;
	discCount?: number;
	trackCount?: number;
	/** MusicBrainz disambiguation ("deluxe edition", "BMG club version"…). */
	note?: string;
}

/** One season of a series (TVmaze). */
export interface SeasonInfo {
	id: string;
	number: number;
	/** Total episodes of the season; null when the provider does not know. */
	episodes: number | null;
	year?: number;
	coverUrl?: string;
	thumbUrl?: string;
}

export interface Provider {
	id: ProviderId;
	/** Brand name shown in the UI and in the source line. Not translated. */
	name: string;
	kinds: readonly MediaKind[];
	search(query: string, kind: MediaKind): Promise<SearchResult[]>;
	/**
	 * Optional. Runs once the user picks a result, before the confirm (or
	 * cover) step, to fill what the search could not: e.g. whether the Cover
	 * Art Archive has a front cover, else an iTunes fallback. Must resolve
	 * (a missing cover is not an error); returns the result, possibly updated.
	 */
	resolve?(result: SearchResult): Promise<SearchResult>;
	/**
	 * Albums, optional. Editions of the result, the representative one first
	 * (MusicBrainz: official releases of the release group ordered by the
	 * edition rule; iTunes: the collection itself). Rejects on network errors.
	 */
	editions?(result: SearchResult): Promise<Edition[]>;
	/**
	 * Albums, optional. Tracks of `edition` (default: the representative one),
	 * sorted by disc and position. Resolves to [] when the source has none;
	 * rejects on network errors.
	 */
	tracks?(result: SearchResult, edition?: Edition): Promise<Track[]>;
	/**
	 * Movies, optional. Directors of the result, which the search does not
	 * give, fetched after the pick when creating a note. Resolves to [] when
	 * the source lists none; rejects on network errors.
	 */
	directors?(result: SearchResult): Promise<string[]>;
	/**
	 * Optional (movies, series, games). Title of the result as released in
	 * `country`, or null when the source has none for it. Series give the
	 * name of the show, without a season. Rejects on network errors.
	 */
	localizedTitle?(result: SearchResult, country: AliasCountry): Promise<string | null>;
}

export interface SeasonProvider extends Provider {
	seasons(result: SearchResult): Promise<SeasonInfo[]>;
}

/** What the confirm step hands to the note writer. */
export interface CatalogDraft {
	/** Catalog folder (a run started) or backlog folder (not started: status backlog, no run fields). */
	destination: Destination;
	kind: MediaKind;
	title: string;
	year: number | null;
	status: Status;
	rating: number | null;
	/** YYYY-MM-DD or null. */
	started: string | null;
	finished: string | null;
	platform: string;
	/** series */
	season: number | null;
	episodes: number | null;
	/** game */
	hours: number | null;
	/** movie (directors), book (authors), album (artist); "" for the other kinds */
	author: string;
	pages: number | null;
	/** Backlog games: `estimated_hours` (HowLongToBeat, editable); null writes it empty. Ignored otherwise. */
	estimatedHours: number | null;
	/** Backlog: `priority`; null writes it empty. Ignored for the catalog. */
	priority: Priority | null;
	/** Backlog: who recommended it (`recommended_by`); "" writes it empty. Ignored for the catalog. */
	recommendedBy: string;
	/** Technical book: area folder (vault path) that holds `_References/Books`. Null: no reference note. */
	referenceArea: string | null;
	/**
	 * `shared`: the URL is the series poster of a season (not an image of the
	 * season), so a download is `<series slug>-cover`, reused by every season.
	 */
	cover: { url: string | null; download: boolean; shared?: boolean };
	source: { provider: ProviderId; name: string; url: string | null };
	/** Albums: tracklist written in `## Faixas`; null when disabled, unavailable or not an album. */
	tracks: Track[] | null;
	/**
	 * Title released in the alias country (settings), written as the second
	 * alias when it differs from the title. Null: no country set, a kind
	 * without localized titles, nothing found, or the lookup failed.
	 */
	localizedTitle: string | null;
	/** Country of `localizedTitle`: its language picks the season letter of the alias ("T01" in Portuguese). */
	aliasCountry?: AliasCountry | '';
}

export interface CatalogSettings {
	version: 1;
	folder: string;
	/** Things not started yet: notes with `status: backlog`, moved to `folder` when they start. */
	backlogFolder: string;
	/** Tags of catalog notes, as typed ("entertainment"; commas or spaces between tags). Empty: CATALOG_TAG. */
	catalogTags: string;
	/** Tags of backlog notes, as typed. Empty: BACKLOG_TAG. Swapped for catalogTags when an item starts. */
	backlogTags: string;
	/** Vault path of the template file. Empty: `<core Templates folder>/media.md`. */
	templateFile: string;
	addSourceLink: boolean;
	/** Status suggested for catalog notes (backlog is a destination, not a status of the form). */
	defaultStatus: CatalogStatus;
	/** "Download to attachments" pre-selected in the forms; the last choice made in a form. */
	downloadCovers: boolean;
	/** Downloaded covers go to this folder inside the attachments folder ("" for that folder itself). */
	coversFolder: string;
	/** Source selected first when searching movies. */
	movieSource: MovieSource;
	bookSource: BookSource;
	/** Source selected first when searching albums. */
	albumSource: AlbumSource;
	/** Albums: include EPs besides albums. */
	albumIncludeEps: boolean;
	/** Albums: include compilations and live albums (MusicBrainz secondary types). */
	albumIncludeSecondary: boolean;
	/** Albums from MusicBrainz without a Cover Art Archive front cover: look for one on iTunes. */
	albumItunesFallback: boolean;
	/** Albums: write the tracklist section in new notes (fetched after the pick). */
	albumTracklist: boolean;
	/** Albums: also write `tracks` (number of tracks) after `year`. */
	albumTracksProperty: boolean;
	/** HowLongToBeat time written as `estimated_hours` in backlog games; "off" looks nothing up. */
	hltbMeasure: HltbMeasure;
	/** Country of the alternative title written as the second alias; "" for none (the title only). */
	aliasCountry: AliasCountry | '';
	/** Kind picked in the last search, so the modal reopens on it. */
	lastKind: MediaKind;
	/** Ids of secrets in Obsidian's secret storage (never the secret values). */
	igdbClientId: string;
	igdbClientSecret: string;
	googleBooksApiKey: string;
	tmdbApiKey: string;
}

/** Catalog note read back from its frontmatter. */
export interface CatalogNoteInfo {
	file: TFile;
	kind: MediaKind;
	title: string;
	season: number | null;
	year: number | null;
	/** `cover` as written: a URL, `[[<file>]]`, a file name, or null when empty. */
	cover: string | null;
}

/** What modals and commands need from the plugin. Implemented by MediaCatalogPlugin. */
export interface CatalogContext {
	app: App;
	settings: CatalogSettings;
	providers: Provider[];
	/** HowLongToBeat (estimated hours of backlog games). */
	hltb: HltbClient;
	settingsChanged(): void;
}
