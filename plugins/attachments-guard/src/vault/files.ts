import { normalizePath } from 'obsidian';
import type { App, TFile } from 'obsidian';

/** `<folder>/<name>`. */
export function joinPath(folder: string, name: string): string {
	return normalizePath(folder ? `${folder}/${name}` : name);
}

/** Parent folder of a vault path ("" at the root). */
export function parentPath(path: string): string {
	return path.slice(0, Math.max(path.lastIndexOf('/'), 0));
}

/** Create the folder (and its parents) when missing. */
export async function ensureFolder(app: App, folder: string): Promise<void> {
	if (!folder || app.vault.getFolderByPath(folder)) return;
	try {
		await app.vault.createFolder(folder);
	} catch (error) {
		// Created in the meantime (two files moved at once): fine.
		if (!app.vault.getFolderByPath(folder)) throw error;
	}
}

/** Move with `fileManager.renameFile`, which rewrites every link to the file. */
export async function moveFile(app: App, file: TFile, path: string): Promise<void> {
	await ensureFolder(app, parentPath(path));
	await app.fileManager.renameFile(file, path);
}

/** Move to `.trash/<original path>`, never deleting (shared with the plugins that replace covers). */
export { moveToTrash } from '@obsidian-plugins/covers';

export function logError(error: unknown): void {
	console.error('Attachments Guard:', error);
}
