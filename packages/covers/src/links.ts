import { getLinkpath } from 'obsidian';
import type { App, TFile } from 'obsidian';
import { IMAGE_EXTENSIONS } from './names';

/**
 * What a cover value points to in the vault: `[[x.jpg]]`, `![[x.jpg|alias]]`
 * or a plain name or path ("Attachments/Covers/x.jpg") → the link text.
 * URLs and empty values point to no file: null.
 */
export function coverLinkText(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const text = value.trim();
	if (!text) return null;
	const link = /^!?\[\[([^\]]+)\]\]$/.exec(text)?.[1];
	if (link !== undefined) {
		const target = (link.split('|')[0] ?? '').trim();
		return target || null;
	}
	if (/^[a-z][a-z0-9+.-]*:/i.test(text)) return null;
	return text;
}

/** The values of a cover property: a text, or the texts of a list. */
export function coverValues(value: unknown): string[] {
	if (typeof value === 'string') return [value];
	if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
	return [];
}

/** The file a cover value points to, resolved like a link from `sourcePath`; null for URLs and missing files. */
export function resolveCoverValue(app: App, value: unknown, sourcePath: string): TFile | null {
	const text = coverLinkText(value);
	if (!text) return null;
	return app.metadataCache.getFirstLinkpathDest(getLinkpath(text), sourcePath) ?? app.vault.getFileByPath(text);
}

/** The file the note's cover property points to (the first one, for a list), or null. */
export function coverFileOf(app: App, note: TFile, property: string): TFile | null {
	if (!property) return null;
	const value = app.metadataCache.getFileCache(note)?.frontmatter?.[property] as unknown;
	for (const item of coverValues(value)) {
		const file = resolveCoverValue(app, item, note.path);
		if (file) return file;
	}
	return null;
}

/** Whether the property key is the cover property (a list stores its links as "cover.0", "cover.1"…). */
function isCoverKey(key: string, property: string): boolean {
	return key === property || key.startsWith(`${property}.`);
}

/**
 * Whether anything besides the note's cover property points to the file:
 * another file's link (body, embed or property), or a link elsewhere in the
 * same note. Such a file is still in use after the cover changes.
 */
export function isUsedElsewhere(app: App, file: TFile, note: TFile, property: string): boolean {
	for (const [source, targets] of Object.entries(app.metadataCache.resolvedLinks)) {
		if (source !== note.path && targets[file.path]) return true;
	}
	const cache = app.metadataCache.getFileCache(note);
	const own = [
		...(cache?.links ?? []),
		...(cache?.embeds ?? []),
		...(cache?.frontmatterLinks ?? []).filter((link) => !isCoverKey(link.key, property)),
	];
	return own.some((link) => app.metadataCache.getFirstLinkpathDest(getLinkpath(link.link), note.path)?.path === file.path);
}

/** A cover the plugins may move to the trash once it is replaced: an image file. */
export function isImageFile(file: TFile): boolean {
	return IMAGE_EXTENSIONS.has(file.extension.toLowerCase());
}
