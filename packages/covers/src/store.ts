import type { App, TFile } from 'obsidian';
import type { Downloaded } from './download';
import { ensureFolder, joinPath, parentPath } from './folders';
import { fitImage } from './image';
import type { CoverImage } from './image';
import { coverFileOf, isImageFile, isUsedElsewhere } from './links';
import { COVER_SUFFIX, IMAGE_EXTENSIONS, coverName, isCoverNameOf } from './names';
import type { Taken } from './names';
import { moveToTrash } from './trash';

/**
 * Names in use in the whole vault, without case: covers are linked by name
 * (`[[x-cover.jpg]]`), so the name must not exist in any other folder.
 * `self` does not count (the file being renamed).
 */
function takenNames(app: App, self?: TFile): Taken {
	const names = new Set<string>();
	for (const file of app.vault.getFiles()) {
		if (file !== self) names.add(file.name.toLowerCase());
	}
	return (fileName) => names.has(fileName.toLowerCase());
}

function sameBytes(a: ArrayBuffer, b: ArrayBuffer): boolean {
	if (a.byteLength !== b.byteLength) return false;
	const left = new Uint8Array(a);
	const right = new Uint8Array(b);
	for (let index = 0; index < left.length; index++) if (left[index] !== right[index]) return false;
	return true;
}

/** Image files of the vault whose base name passes `test`, the ones in `folder` first. */
function coverFiles(app: App, folder: string, test: (basename: string) => boolean): TFile[] {
	const inFolder = (file: TFile) => (parentPath(file.path) === folder ? 0 : 1);
	return app.vault
		.getFiles()
		.filter((file) => IMAGE_EXTENSIONS.has(file.extension.toLowerCase()) && test(file.basename))
		.sort((a, b) => inFolder(a) - inFolder(b) || a.path.localeCompare(b.path));
}

/** The value a note's cover property gets for a file: `[[<name>]]`. */
export function coverLink(file: TFile): string {
	return `[[${file.name}]]`;
}

/**
 * The cover already saved as `<slug>-cover.<any image extension>` (the plain
 * name, not `-cover-2`), the one in `folder` first, or null.
 */
export function findCover(app: App, slug: string, folder: string): TFile | null {
	const base = `${slug}${COVER_SUFFIX}`.toLowerCase();
	return coverFiles(app, folder, (basename) => basename.toLowerCase() === base)[0] ?? null;
}

/** A cover named after one of `slugs` (`<slug>-cover`, `-cover-2`…) with exactly these bytes, or null. */
export async function identicalCover(app: App, image: CoverImage, folder: string, slugs: readonly string[]): Promise<TFile | null> {
	for (const file of coverFiles(app, folder, (basename) => slugs.some((slug) => isCoverNameOf(basename, slug)))) {
		if (file.stat.size !== image.data.byteLength) continue;
		if (sameBytes(await app.vault.readBinary(file), image.data)) return file;
	}
	return null;
}

export interface PlacedCover {
	file: TFile;
	/** False when an identical file was reused. */
	created: boolean;
}

/**
 * Write a cover image as `<folder>/<slug>-cover.<ext>`. A cover named after
 * `slug` (or one of `alsoMatch`) with exactly the same bytes is reused
 * instead of saving a copy; otherwise a taken name gets `-2`, `-3`…
 */
export async function placeCover(app: App, image: CoverImage, folder: string, slug: string, alsoMatch: readonly string[] = []): Promise<PlacedCover> {
	const same = await identicalCover(app, image, folder, [slug, ...alsoMatch]);
	if (same) return { file: same, created: false };
	await ensureFolder(app, folder);
	const base = coverName(slug, image.extension, takenNames(app));
	return { file: await app.vault.createBinary(joinPath(folder, `${base}.${image.extension}`), image.data), created: true };
}

/** placeCover, for callers that do not care whether the file is new. */
export async function saveCover(app: App, image: CoverImage, folder: string, slug: string): Promise<TFile> {
	return (await placeCover(app, image, folder, slug)).file;
}

/**
 * Apply the size rule to a downloaded image (see fitImage) and save it as the
 * cover named after `slug` (see saveCover). Throws when the bytes are not an
 * image or the file cannot be written.
 */
export async function storeCover(app: App, download: Downloaded, folder: string, slug: string): Promise<TFile> {
	return saveCover(app, await fitImage(download.data, download.contentType, download.url), folder, slug);
}

export interface CoverTarget {
	/** Where a new file goes. */
	folder: string;
	/** The cover is `<slug>-cover`: the note's slug, or the series slug for a shared series poster. */
	slug: string;
	/**
	 * A cover shared by several notes (the series poster of seasons): an
	 * existing `<slug>-cover` is reused as it is, without downloading.
	 */
	shared?: boolean;
}

/**
 * The cover file for a note: the shared one when it already exists, else the
 * download (only then is `download` called) saved by storeCover.
 */
export async function provideCover(app: App, target: CoverTarget, download: () => Promise<Downloaded>): Promise<TFile> {
	if (target.shared) {
		const existing = findCover(app, target.slug, target.folder);
		if (existing) return existing;
	}
	return storeCover(app, await download(), target.folder, target.slug);
}

/**
 * Give a cover saved as `<slug>-cover-2` the plain name `<slug>-cover` once
 * that name is free (the cover it replaced went to the trash). Only for a file
 * nothing else links to: renaming does not rewrite links. Returns true when renamed.
 */
async function settleName(app: App, file: TFile, slug: string, note: TFile, property: string): Promise<boolean> {
	if (!isCoverNameOf(file.basename, slug) || isUsedElsewhere(app, file, note, property)) return false;
	const plain = coverName(slug, file.extension, takenNames(app, file));
	if (plain.toLowerCase() === file.basename.toLowerCase()) return false;
	await app.vault.rename(file, joinPath(parentPath(file.path), `${plain}.${file.extension}`));
	return true;
}

export interface SwapOptions {
	note: TFile;
	/** Frontmatter key of the cover. Data, not UI. */
	property: string;
	/** Slug the new cover is named after (the note's, or the series' for a shared poster). */
	slug: string;
	/** The new cover: a file from provideCover or storeCover, or a value written as it is (a URL). */
	next: TFile | string;
	/** Writes the value to the note's cover property (with processFrontMatter). */
	write: (value: string) => Promise<void>;
}

/**
 * Change a note's cover. The note points to the new value first, then the
 * image it pointed to goes to `.trash/<path>` when no other note points to it
 * (a shared series poster stays), then a new file that had to take `-cover-2`
 * gets the plain name. At every step the note points to a file that exists.
 * Returns the value written last.
 */
export async function swapCover(app: App, options: SwapOptions): Promise<string> {
	const { note, property, slug, next, write } = options;
	const previous = coverFileOf(app, note, property);
	const disposable =
		previous !== null && previous !== next && isImageFile(previous) && !isUsedElsewhere(app, previous, note, property) ? previous : null;
	const value = typeof next === 'string' ? next : coverLink(next);
	await write(value);
	if (disposable) {
		try {
			await moveToTrash(app, disposable);
		} catch (error) {
			console.error(`Could not move the old cover ${disposable.path} to the trash`, error);
		}
	}
	if (typeof next === 'string') return value;
	const saved = next.path;
	try {
		if (!(await settleName(app, next, slug, note, property))) return value;
	} catch (error) {
		console.error(`Could not rename the cover ${saved}`, error);
		return value;
	}
	try {
		await write(coverLink(next));
		return coverLink(next);
	} catch (error) {
		// The note still points to the saved name: put the file back there.
		console.error(`Could not point the note to ${next.path}`, error);
		await app.vault.rename(next, saved);
		return value;
	}
}
