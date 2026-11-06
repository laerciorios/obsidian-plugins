import { TFile, getLinkpath } from 'obsidian';
import type { App } from 'obsidian';
import { EPISODE_KIND, PODCAST_KIND } from '../constants';
import { dayOf } from '../episodes/dates';
import { fold } from '../episodes/text';
import { feedBaseUrl, isHttps } from '../feeds/http';
import type { EpisodeNote, Podcast } from '../types';

/** Frontmatter values as the metadata cache gives them: anything. */

export function textOf(value: unknown): string {
	if (typeof value === 'string') return value.trim();
	if (typeof value === 'number' && Number.isFinite(value)) return String(value);
	return '';
}

/** A list property; a single string counts as a list of one. Empty items are dropped. */
export function listOf(value: unknown): string[] {
	const items = Array.isArray(value) ? value : [value];
	return items.map(textOf).filter((item) => item.length > 0);
}

export function numberOf(value: unknown): number | null {
	if (typeof value === 'number') return Number.isInteger(value) && value >= 0 ? value : null;
	if (typeof value === 'string' && /^\d+$/.test(value.trim())) return Number(value.trim());
	return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function frontmatterOf(app: App, file: TFile): Record<string, unknown> | null {
	const frontmatter: unknown = app.metadataCache.getFileCache(file)?.frontmatter;
	return isRecord(frontmatter) ? frontmatter : null;
}

/** True when `path` is inside `folder` ("" or "/" is the whole vault). */
export function isInFolder(path: string, folder: string): boolean {
	const clean = folder.replace(/^\/+|\/+$/g, '');
	return clean === '' || path.startsWith(`${clean}/`);
}

function parentOf(path: string): string {
	const slash = path.lastIndexOf('/');
	return slash === -1 ? '' : path.slice(0, slash);
}

function lastSegment(path: string): string {
	return path.slice(path.lastIndexOf('/') + 1);
}

/** A podcast note from its path and frontmatter (`kind: podcast`), or null. */
export function podcastFrom(path: string, frontmatter: Record<string, unknown> | null): Podcast | null {
	if (!frontmatter || textOf(frontmatter.kind) !== PODCAST_KIND) return null;
	const folder = parentOf(path);
	return {
		path,
		folder,
		title: textOf(frontmatter.title) || lastSegment(folder) || lastSegment(path).replace(/\.md$/, ''),
		aliases: listOf(frontmatter.aliases),
		programs: listOf(frontmatter.programs),
		topics: listOf(frontmatter.topics),
		areas: listOf(frontmatter.areas),
		status: textOf(frontmatter.status),
		feedUrl: textOf(frontmatter.source_url),
		cover: textOf(frontmatter.cover),
	};
}

/** An episode note from its path and frontmatter (`kind: podcast-episode`), or null. */
export function episodeFrom(path: string, frontmatter: Record<string, unknown> | null): EpisodeNote | null {
	if (!frontmatter || textOf(frontmatter.kind) !== EPISODE_KIND) return null;
	const basename = lastSegment(path).replace(/\.md$/, '');
	return {
		path,
		basename,
		title: textOf(frontmatter.title) || basename,
		program: textOf(frontmatter.program),
		number: numberOf(frontmatter.number),
		published: dayOf(frontmatter.published),
		sourceUrl: textOf(frontmatter.source_url),
	};
}

/** Every podcast note inside `folder`, by title. */
export function readPodcasts(app: App, folder: string): Podcast[] {
	const podcasts: Podcast[] = [];
	for (const file of app.vault.getMarkdownFiles()) {
		if (!isInFolder(file.path, folder)) continue;
		const podcast = podcastFrom(file.path, frontmatterOf(app, file));
		if (podcast) podcasts.push(podcast);
	}
	return podcasts.sort((a, b) => a.title.localeCompare(b.title));
}

/** The podcast note a `show` link points to, when it resolves. */
function showTarget(app: App, file: TFile, show: string): string | null {
	const link = /^\[\[([^\]]+)\]\]$/.exec(show.trim())?.[1];
	if (!link) return null;
	const target = app.metadataCache.getFirstLinkpathDest(getLinkpath(link.split('|')[0] ?? ''), file.path);
	return target instanceof TFile ? target.path : null;
}

/**
 * The episode notes of each podcast (by podcast path): the notes whose
 * `show` links to it, else the ones inside its folder (the deepest folder wins).
 */
export function readEpisodes(app: App, podcasts: readonly Podcast[]): Map<string, EpisodeNote[]> {
	const byPath = new Map<string, EpisodeNote[]>(podcasts.map((podcast) => [podcast.path, []]));
	const folders = [...podcasts].sort((a, b) => b.folder.length - a.folder.length);
	for (const file of app.vault.getMarkdownFiles()) {
		const frontmatter = frontmatterOf(app, file);
		const episode = episodeFrom(file.path, frontmatter);
		if (!episode) continue;
		const shown = showTarget(app, file, textOf(frontmatter?.show));
		const owner = (shown !== null && byPath.has(shown) ? shown : null) ?? folders.find((podcast) => isInFolder(file.path, podcast.folder))?.path;
		if (owner) byPath.get(owner)?.push(episode);
	}
	return byPath;
}

/** Podcasts whose feed the suggestions read: a feed and a status other than `dropped`. */
export function isFollowed(podcast: Podcast, droppedStatus: string): boolean {
	return podcast.feedUrl !== '' && fold(podcast.status) !== droppedStatus;
}

/** The feeds of the podcast notes that may be requested (https), as feedBaseUrl gives them. */
export function podcastFeedSet(podcasts: readonly Podcast[]): Set<string> {
	const feeds = new Set<string>();
	for (const podcast of podcasts) {
		const feed = isHttps(podcast.feedUrl) ? feedBaseUrl(podcast.feedUrl) : null;
		if (feed) feeds.add(feed);
	}
	return feeds;
}

/** The podcast with this name: title, alias or folder name (accents and case ignored). */
export function findPodcastByName(podcasts: readonly Podcast[], name: string): Podcast | null {
	const wanted = fold(name.trim());
	if (!wanted) return null;
	return (
		podcasts.find((podcast) =>
			[podcast.title, ...podcast.aliases, lastSegment(podcast.folder)].some((candidate) => fold(candidate.trim()) === wanted),
		) ?? null
	);
}

/** The podcast whose feed is this URL. */
export function findPodcastByFeed(podcasts: readonly Podcast[], url: string): Podcast | null {
	const feed = feedBaseUrl(url);
	if (!feed) return null;
	return podcasts.find((podcast) => feedBaseUrl(podcast.feedUrl) === feed) ?? null;
}
