import type { EpisodeNote } from '../types';
import { fold, slugify } from './text';

/**
 * Names the plugin gives episode notes, and the prefix they start with:
 * `<prefix>-<number>`, `<prefix>-<date>`, each possibly followed by the date
 * and a counter when the name was taken (`orbita-321-2026-03-02-2`).
 */
const NAME_FORMS: readonly RegExp[] = [
	/^(.+?)-\d+-\d{4}-\d{2}-\d{2}(?:-\d+)?$/,
	/^(.+?)-\d{4}-\d{2}-\d{2}(?:-\d+)?$/,
	/^(.+?)-\d+(?:-\d+)?$/,
];

/** "orbita-321" → "orbita", "mesa-de-bar-2026-03-06" → "mesa-de-bar"; null for other names. */
export function namePrefix(basename: string): string | null {
	for (const form of NAME_FORMS) {
		const prefix = form.exec(basename)?.[1];
		if (prefix) return prefix;
	}
	return null;
}

function newestFirst(a: EpisodeNote, b: EpisodeNote): number {
	const byDate = (b.published ?? '').localeCompare(a.published ?? '');
	if (byDate !== 0) return byDate;
	return (b.number ?? 0) - (a.number ?? 0);
}

/**
 * Prefix of a new note: the one of the most recent note of the same program
 * in the podcast folder (`sala-de-controle-58.md` with program SdC News gives
 * `sala-de-controle`). Without one, the slug of the program or, without a
 * program, of the podcast.
 */
export function episodePrefix(program: string, podcastTitle: string, notes: readonly EpisodeNote[]): string {
	const wanted = fold(program.trim());
	const same = notes.filter((note) => fold(note.program.trim()) === wanted).sort(newestFirst);
	for (const note of same) {
		const prefix = namePrefix(note.basename);
		if (prefix) return prefix;
	}
	return slugify(program.trim() || podcastTitle);
}

export interface NameParts {
	prefix: string;
	number: number | null;
	published: string | null;
	/** Used for the date when there is no publication date. */
	listened: string | null;
	title: string;
}

/**
 * Name of a new episode note, unique in the whole vault (Obsidian resolves
 * links by file name): prefix + number, or + date without a number. A taken
 * name gets the date, then `-2`, `-3`…
 */
export function episodeNoteName(parts: NameParts, isTaken: (name: string) => boolean): string {
	const prefix = parts.prefix.trim() || 'episode';
	const date = parts.published ?? parts.listened;
	let base: string;
	let dated = false;
	if (parts.number !== null) base = `${prefix}-${parts.number}`;
	else if (date) {
		base = `${prefix}-${date}`;
		dated = true;
	} else base = `${prefix}-${slugify(parts.title)}`;

	if (!isTaken(base)) return base;
	if (!dated && date) {
		base = `${base}-${date}`;
		if (!isTaken(base)) return base;
	}
	for (let counter = 2; ; counter++) {
		const name = `${base}-${counter}`;
		if (!isTaken(name)) return name;
	}
}
