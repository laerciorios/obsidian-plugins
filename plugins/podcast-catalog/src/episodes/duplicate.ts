import type { EpisodeNote } from '../types';
import { fold, slugify } from './text';

/** What identifies an episode when looking for its note. */
export interface EpisodeIdentity {
	program: string;
	number: number | null;
	published: string | null;
	title: string;
	link: string;
}

function sameUrl(a: string, b: string): boolean {
	const left = a.trim();
	const right = b.trim();
	if (!left || !right) return false;
	return left === right || left.replace(/\/+$/, '') === right.replace(/\/+$/, '');
}

/**
 * True when `note` is this episode:
 * - the same program (empty equals empty) and the same number; or
 * - no number on either side, the same `published` and the same clean title (by slug); or
 * - `source_url` equal to the item's link.
 * The link alone is not required to match: the note may point to a video instead.
 */
export function isSameEpisode(episode: EpisodeIdentity, note: EpisodeNote): boolean {
	if (episode.number !== null && note.number !== null) {
		if (episode.number === note.number && fold(episode.program.trim()) === fold(note.program.trim())) return true;
	} else if (episode.number === null && note.number === null) {
		const dated = episode.published !== null && episode.published === note.published;
		if (dated && slugify(episode.title) === slugify(note.title)) return true;
	}
	return sameUrl(episode.link, note.sourceUrl);
}

/** The note of this episode among the notes of its podcast, or null. */
export function findEpisodeNote(episode: EpisodeIdentity, notes: readonly EpisodeNote[]): EpisodeNote | null {
	return notes.find((note) => isSameEpisode(episode, note)) ?? null;
}
