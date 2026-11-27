import { normalizePath } from 'obsidian';
import type { App, Vault } from 'obsidian';

/** Subfolder of the attachments folder where downloaded covers go, by default. Data, not UI. */
export const DEFAULT_COVERS_SUBFOLDER = 'Covers';

/** `<folder>/<name>`; "" is the vault root. */
export function joinPath(folder: string, name: string): string {
	if (!folder) return name ? normalizePath(name) : '';
	if (!name) return normalizePath(folder);
	return normalizePath(`${folder}/${name}`);
}

/** Parent folder of a vault path ("" at the root). */
export function parentPath(path: string): string {
	return path.slice(0, Math.max(path.lastIndexOf('/'), 0));
}

/** A folder setting as typed: "/Covers/" → "Covers"; "" stays "" (the folder above it). */
export function cleanFolder(value: string): string {
	const trimmed = value.trim().replace(/^\/+|\/+$/g, '');
	return trimmed ? normalizePath(trimmed) : '';
}

/** Hidden folders (".trash", "..") are not part of the vault. */
export function hasHiddenPart(folder: string): boolean {
	return cleanFolder(folder)
		.split('/')
		.some((part) => part.startsWith('.'));
}

/**
 * The folder Obsidian's "Default location for new attachments" gives a note:
 * "/" (or "") is the vault root, "./" the note's folder, "./assets" a folder
 * inside it, anything else a vault path.
 */
export function resolveAttachmentFolder(setting: string, notePath: string): string {
	const value = setting.trim();
	if (value === '' || value === '/') return '';
	if (value === '.' || value === './') return parentPath(notePath);
	if (value.startsWith('./')) return joinPath(parentPath(notePath), cleanFolder(value.slice(2)));
	return cleanFolder(value);
}

type ConfigVault = Vault & { getConfig?: (key: string) => unknown };

/**
 * Obsidian's "Default location for new attachments" (Settings → Files and
 * links). `vault.getConfig` is not in the public typings, so the root (the
 * app's default) is assumed when it is missing.
 */
export function attachmentFolderSetting(app: App): string {
	const value = (app.vault as ConfigVault).getConfig?.('attachmentFolderPath');
	return typeof value === 'string' ? value : '/';
}

/** Where the covers of a note go: `subfolder` inside the note's attachments folder ("" is that folder itself). */
export function coversFolder(app: App, notePath: string, subfolder: string): string {
	return joinPath(resolveAttachmentFolder(attachmentFolderSetting(app), notePath), cleanFolder(subfolder));
}

/** Create the folder and every missing folder above it. A file in the way throws. */
export async function ensureFolder(app: App, folder: string): Promise<void> {
	let current = '';
	for (const part of cleanFolder(folder).split('/').filter(Boolean)) {
		current = current ? `${current}/${part}` : part;
		if (app.vault.getFolderByPath(current)) continue;
		try {
			await app.vault.createFolder(current);
		} catch (error) {
			// Created in the meantime (two covers saved at once): fine.
			if (!app.vault.getFolderByPath(current)) throw error;
		}
	}
}
