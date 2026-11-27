import { ALIAS_COUNTRIES, DEFAULT_SEASON_LETTER, SEASON_LETTERS } from '../constants';
import type { AliasCountry } from '../constants';
import type { MediaKind } from '../types';

/** Season at the end of a series `title`: " (S01)", " (S12)". */
const SEASON_TAG = /\s*\(S\d{2,}\)$/i;

/** Season as the title writes it: 1 → "S01", 12 → "S12"; with another letter, "T01". */
export function seasonTag(season: number, letter = DEFAULT_SEASON_LETTER): string {
	return `${letter}${String(season).padStart(2, '0')}`;
}

/** Season letter of an alias in the title of `country`: "T" for Portuguese (BR, PT), else "S". */
export function seasonLetter(country: AliasCountry | ''): string {
	if (country === '') return DEFAULT_SEASON_LETTER;
	const language = ALIAS_COUNTRIES[country].split('-')[0] ?? '';
	return SEASON_LETTERS[language] ?? DEFAULT_SEASON_LETTER;
}

/** Series name of a `title`: "Horta Selvagem (S02)" → "Horta Selvagem". Other titles come back trimmed. */
export function seriesName(title: string): string {
	return title.trim().replace(SEASON_TAG, '');
}

/**
 * Title as the catalog compares and names it: the series name for series
 * (without the season), else the title itself, trimmed.
 */
export function bareTitle(kind: MediaKind, title: string): string {
	return kind === 'series' ? seriesName(title) : title.trim();
}

/**
 * `title` written to a new note: series with a season get it at the end,
 * "Horta Selvagem" + 2 → "Horta Selvagem (S02)" (a season already typed in the
 * title is replaced, never repeated). Other titles are written as they are.
 * `letter` is for the alias of a country ("Horta Brava (T02)", see seasonLetter).
 */
export function noteTitle(kind: MediaKind, title: string, season: number | null, letter = DEFAULT_SEASON_LETTER): string {
	const bare = bareTitle(kind, title);
	return kind === 'series' && season !== null ? `${bare} (${seasonTag(season, letter)})` : bare;
}
