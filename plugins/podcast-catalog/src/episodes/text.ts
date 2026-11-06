/** Used when a title has no letters or digits at all ("???"). */
const FALLBACK_SLUG = 'untitled';

/** Lowercase, without accents: how titles, names and queries are compared. */
export function fold(text: string): string {
	return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * Like fold, one UTF-16 unit for one unit, so an index in the folded text is
 * the same index in `text`. `text` must be NFC (accents composed); a
 * character whose folded form is not a single unit stays as it is.
 */
export function foldAligned(text: string): string {
	let out = '';
	for (const char of text) {
		const folded = fold(char);
		out += folded.length === char.length ? folded : char;
	}
	return out;
}

/**
 * File-name slug, as the vault names its notes: lowercase, accents removed,
 * every run of other characters turned into "-", no "-" at the ends.
 * "Órbita" → "orbita", "Sala de Controle" → "sala-de-controle".
 */
export function slugify(text: string): string {
	const slug = fold(text)
		.replace(/[^\p{L}\p{N}]+/gu, '-')
		.replace(/^-+|-+$/g, '');
	return slug || FALLBACK_SLUG;
}

/** True when the text has a letter or digit, i.e. its slug is not the fallback. */
export function hasSlug(text: string): boolean {
	return /[\p{L}\p{N}]/u.test(text);
}

export function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Folded words of a query ("Cometa  3" → ["cometa", "3"]). */
export function queryWords(query: string): string[] {
	return fold(query)
		.split(/[^\p{L}\p{N}#]+/u)
		.filter((word) => word.length > 0);
}

/** Comma-separated text to a list: trimmed, empty items and repeats (case and accents ignored) dropped. */
export function splitList(text: string): string[] {
	const items: string[] = [];
	for (const raw of text.split(',')) {
		const item = raw.trim();
		if (item && !items.some((known) => fold(known) === fold(item))) items.push(item);
	}
	return items;
}
