import { coverName, isCoverNameFor, seriesSlug, uniqueName } from '@obsidian-plugins/covers';
import type { Taken } from '@obsidian-plugins/covers';
import { isGeneric } from './generic';
import { cleanName, nextCounter, patternPieces } from './pattern';
import type { PatternValues } from './pattern';
import { slugify } from './slug';

/** Cover names (`<slug>-cover`, `-cover-2`…) are shared with the plugins that download covers. */
export { coverName, isCoverFile, isCoverNameFor, uniqueName } from '@obsidian-plugins/covers';
export type { Taken } from '@obsidian-plugins/covers';

/**
 * The name a note's cover gets. A name that already fits the note is kept:
 * its slug (for an `index.md`, the folder's) or, for a season, its series'
 * (`naruto-shippuden-cover` for `naruto-shippuden-s02`). A season's series
 * poster under another name (`<x>-cover`, not named after a season, as after
 * the series was renamed) becomes `<series slug>-cover`; anything else `<slug>-cover`.
 */
export function noteCoverName(basename: string, slug: string, extension: string, taken: Taken): string {
	if (isCoverNameFor(basename, slug)) return uniqueName(basename, extension, taken);
	const series = seriesSlug(slug);
	if (series && /.-cover(?:-\d+)?$/i.test(basename) && !/-s\d+-cover(?:-\d+)?$/i.test(basename)) return coverName(series, extension, taken);
	return coverName(slug, extension, taken);
}

/** Longest base name produced; long originals are cut. */
const MAX_LENGTH = 200;

export interface NameRequest {
	/** Original base name, without extension ("Pasted image 20260930101010"). */
	basename: string;
	extension: string;
	/** Slug of the note the attachment belongs to, or null when there is none. */
	note: string | null;
	/** Today, YYYY-MM-DD. */
	date: string;
	pattern: string;
	genericKeys: ReadonlySet<string>;
	taken: Taken;
	/** Base names already in the vault, for the counter. */
	basenames: Iterable<string>;
}

/** The pattern name: "{note}-{n}" → "relatorio-trimestral-3". */
export function patternName(request: NameRequest): string {
	const values: PatternValues = {
		note: request.note || request.date,
		date: request.date,
		name: slugify(request.basename),
	};
	const pieces = patternPieces(request.pattern, values).map((piece) => piece.slice(0, MAX_LENGTH));
	if (pieces.length === 1) return uniqueName(pieces[0] || request.date, request.extension, request.taken);
	let counter = nextCounter(pieces, request.basenames);
	const build = (value: number) => pieces.join(String(value));
	while (request.taken(`${build(counter)}.${request.extension}`)) counter++;
	return build(counter);
}

/**
 * Base name for a new attachment: a descriptive original name is kept (only
 * characters that break links are removed); a generic one follows the pattern.
 */
export function attachmentName(request: NameRequest): string {
	const original = cleanName(request.basename).slice(0, MAX_LENGTH);
	if (original && !isGeneric(original, request.genericKeys)) {
		return uniqueName(original, request.extension, request.taken);
	}
	return patternName(request);
}
