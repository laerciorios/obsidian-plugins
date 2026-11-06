import { MarkdownView, Notice, TFolder, normalizePath } from 'obsidian';
import type { App, TFile } from 'obsidian';
import { t } from '../i18n';

/** Which note names the vault already has (Obsidian resolves links by name, case ignored). */
export function takenNames(app: App): (name: string) => boolean {
	const names = new Set(app.vault.getMarkdownFiles().map((file) => file.basename.toLowerCase()));
	return (name) => names.has(name.toLowerCase());
}

/** A folder and its missing parents. Throws when a file stands in the way. */
export async function ensureFolder(app: App, folder: string): Promise<void> {
	const path = normalizePath(folder);
	if (path === '/' || path === '') return;
	let current = '';
	for (const part of path.split('/')) {
		current = current ? `${current}/${part}` : part;
		const existing = app.vault.getAbstractFileByPath(current);
		if (existing instanceof TFolder) continue;
		if (existing) throw new Error(`${current} is a file`);
		await app.vault.createFolder(current);
	}
}

/** "Fronteiras: do Sertão?" → "Fronteiras do Sertão": a name usable as a folder on every platform. */
export function safeFolderName(name: string): string {
	return name
		.replace(/[\\/:*?"<>|#^[\]]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/^\.+|\.+$/g, '')
		.trim();
}

export function joinPath(folder: string, name: string): string {
	return normalizePath(folder && folder !== '/' ? `${folder}/${name}` : name);
}

/** Line after `heading` in `text`, or null when the heading is missing. */
export function lineAfter(text: string, heading: string): number | null {
	const lines = text.split('\n');
	const index = lines.findIndex((line) => line.trim() === heading);
	if (index === -1) return null;
	return Math.min(index + 1, lines.length - 1);
}

/** Open a note in the current tab with the cursor at the start of a line (in editing view). */
export async function openAtLine(app: App, file: TFile, line: number | null): Promise<void> {
	const leaf = app.workspace.getLeaf(false);
	await leaf.openFile(file, line === null ? undefined : { state: { mode: 'source' }, eState: { line } });
	if (line === null) return;
	const view = leaf.view;
	if (view instanceof MarkdownView) {
		view.editor.setCursor({ line, ch: 0 });
		view.editor.focus();
	}
}

/** A failure the user should hear about, also logged. */
export function reportFailure(key: 'notice.createFailed' | 'notice.podcastFailed', error: unknown): void {
	console.error('Podcast Catalog:', key, error);
	new Notice(t(key));
}
