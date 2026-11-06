import type { Entry, EpisodeNote, FeedItem, Podcast } from '../types';
import { windowStart } from './dates';
import { findEpisodeNote } from './duplicate';
import { episodeValues } from './episode';
import { fold, queryWords } from './text';

/** The items of a podcast's feed as entries, each with its note when it is already in the vault. */
export function entriesOf(podcast: Podcast, items: readonly FeedItem[], notes: readonly EpisodeNote[]): Entry[] {
	return items.map((item) => {
		const episode = episodeValues(item, podcast);
		return { podcast, episode, existing: findEpisodeNote(episode, notes) };
	});
}

function newestFirst(a: Entry, b: Entry): number {
	return (b.episode.date ?? 0) - (a.episode.date ?? 0);
}

export interface SuggestionOptions {
	now: number;
	windowDays: number;
	/** Item keys dismissed by the user. */
	dismissed: Readonly<Record<string, number>>;
}

/**
 * Suggestions: published inside the window, not in the vault, not
 * dismissed; in a network (a podcast with `programs`), only the programs
 * it lists. Newest first.
 */
export function suggestionEntries(entries: readonly Entry[], options: SuggestionOptions): Entry[] {
	const start = windowStart(options.now, options.windowDays);
	return entries
		.filter((entry) => {
			const { episode, podcast } = entry;
			if (entry.existing || episode.date === null || episode.date < start) return false;
			if (Object.prototype.hasOwnProperty.call(options.dismissed, episode.key)) return false;
			return podcast.programs.length === 0 || episode.program !== '';
		})
		.sort(newestFirst);
}

export interface SearchFilter {
	/** Path of the podcast note, or null for every podcast. */
	podcast: string | null;
	/** A program of that podcast, or null for every program. */
	program: string | null;
}

/**
 * Entries whose title (clean or original) has every word of the query,
 * accents and case ignored; an empty query lists everything. Newest first.
 */
export function searchEntries(entries: readonly Entry[], query: string, filter: SearchFilter): Entry[] {
	const words = queryWords(query);
	const program = filter.program === null ? null : fold(filter.program);
	return entries
		.filter((entry) => {
			if (filter.podcast !== null && entry.podcast.path !== filter.podcast) return false;
			if (program !== null && fold(entry.episode.program) !== program) return false;
			if (words.length === 0) return true;
			const haystack = fold(`${entry.episode.title} ${entry.episode.original}`);
			return words.every((word) => haystack.includes(word));
		})
		.sort(newestFirst);
}

/** Dismissed items still inside the window; null when nothing is dropped. */
export function pruneDismissed(dismissed: Readonly<Record<string, number>>, now: number, windowDays: number): Record<string, number> | null {
	const start = windowStart(now, windowDays);
	const kept = Object.entries(dismissed).filter(([, date]) => date >= start);
	return kept.length === Object.keys(dismissed).length ? null : Object.fromEntries(kept);
}
