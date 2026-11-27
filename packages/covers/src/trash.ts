import type { App, TFile } from 'obsidian';
import { joinPath, parentPath } from './folders';

/** Obsidian's local trash. The vault rule is to keep the original path inside it. */
export const TRASH_FOLDER = '.trash';

/**
 * Move to `.trash/<original path>`, never deleting. Obsidian's own local trash
 * drops the folder (`.trash/<name>`); the vault rule keeps it, so the file can
 * go back where it was. A name already in the trash gets " 2", " 3"…
 * Falls back to the user's trash setting if the move fails.
 */
export async function moveToTrash(app: App, file: TFile): Promise<void> {
	const adapter = app.vault.adapter;
	const folder = joinPath(TRASH_FOLDER, parentPath(file.path));
	let target = joinPath(folder, file.name);
	for (let index = 2; await adapter.exists(target); index++) {
		target = joinPath(folder, `${file.basename} ${index}.${file.extension}`);
	}
	try {
		let current = '';
		for (const part of folder.split('/')) {
			current = current ? `${current}/${part}` : part;
			if (!(await adapter.exists(current))) await adapter.mkdir(current);
		}
		await adapter.rename(file.path, target);
	} catch (error) {
		console.error(`Could not move ${file.path} to ${TRASH_FOLDER}/, using the trash setting`, error);
		await app.fileManager.trashFile(file);
	}
}
