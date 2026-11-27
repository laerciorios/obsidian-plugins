/**
 * Cover names, as the vault names them: `<note slug>-cover.<ext>`, with
 * `-cover-2`, `-cover-3`… only when the name is taken. No Obsidian APIs.
 */

/** Suffix of cover names. Data, not UI. */
export const COVER_SUFFIX = '-cover';

/** Image extensions a cover file may have (lowercase). */
export const IMAGE_EXTENSIONS: ReadonlySet<string> = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp', 'svg']);

/**
 * File-name slug, as the vault names its files: lowercase, accents removed,
 * every run of other characters turned into "-", no "-" at the ends.
 * "Relatório Trimestral" → "relatorio-trimestral". Letters of other scripts are kept.
 */
export function slugify(text: string): string {
	return text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, '-')
		.replace(/^-+|-+$/g, '');
}

/** "a/b/c.md" → "c"; "c" → "c". */
export function basenameOf(path: string): string {
	const name = path.slice(path.lastIndexOf('/') + 1);
	const dot = name.lastIndexOf('.');
	return dot > 0 ? name.slice(0, dot) : name;
}

/** "a/b/c.md" → "b"; "c.md" → "". */
export function parentName(path: string): string {
	const parent = path.slice(0, Math.max(path.lastIndexOf('/'), 0));
	return parent.slice(parent.lastIndexOf('/') + 1);
}

/**
 * Slug of a note, for the names of its attachments. Folder summaries are all
 * called `index.md`, so they are named after their folder instead
 * ("Podcasts/Rádio Pixel/index.md" → "radio-pixel"). Empty when nothing usable is left.
 */
export function noteSlug(notePath: string): string {
	const basename = basenameOf(notePath);
	if (basename.toLowerCase() === 'index') {
		const folder = slugify(parentName(notePath));
		if (folder) return folder;
	}
	return slugify(basename);
}

/**
 * Slug of the series of a season note: its slug without "-sNN"
 * ("naruto-shippuden-s02" → "naruto-shippuden"). Seasons that use the series
 * poster share `<series slug>-cover`. Null when the slug has no season suffix.
 */
export function seriesSlug(slug: string): string | null {
	const series = slug.replace(/-s\d+$/i, '');
	return series && series !== slug ? series : null;
}

/** Whether "<base name>.<extension>" is already used (compared without case). */
export type Taken = (fileName: string) => boolean;

/** `base`, or `base-2`, `base-3`… when that name is taken. */
export function uniqueName(base: string, extension: string, taken: Taken): string {
	if (!taken(`${base}.${extension}`)) return base;
	for (let index = 2; ; index++) {
		const candidate = `${base}-${index}`;
		if (!taken(`${candidate}.${extension}`)) return candidate;
	}
}

/** "<slug>-cover", or "-cover-2"… when taken. */
export function coverName(slug: string, extension: string, taken: Taken): string {
	return uniqueName(`${slug}${COVER_SUFFIX}`, extension, taken);
}

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Whether a base name is the cover name of the note with this slug ("<slug>-cover" or "<slug>-cover-2"). */
export function isCoverNameOf(basename: string, slug: string): boolean {
	return new RegExp(`^${escapeRegExp(`${slug}${COVER_SUFFIX}`)}(?:-\\d+)?$`, 'i').test(basename);
}

/** Whether a base name is a cover name a note may have: its own, or, for a season, its series' ("<series slug>-cover"). */
export function isCoverNameFor(basename: string, slug: string): boolean {
	const series = seriesSlug(slug);
	return isCoverNameOf(basename, slug) || (series !== null && isCoverNameOf(basename, series));
}

/** Whether a file is named like a cover: an image whose base name ends in "-cover" (or "-cover-2"…). */
export function isCoverFile(basename: string, extension: string): boolean {
	return IMAGE_EXTENSIONS.has(extension.toLowerCase()) && /.-cover(?:-\d+)?$/i.test(basename);
}
