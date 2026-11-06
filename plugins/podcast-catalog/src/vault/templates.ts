import { TFile, getFrontMatterInfo, moment, normalizePath, parseYaml } from 'obsidian';
import type { App } from 'obsidian';
import { fillTemplate } from '@obsidian-plugins/core-plugins';

/** `folder` of the core Templates plugin (`<config dir>/templates.json`); "" when unset or unreadable. */
export async function templatesFolder(app: App): Promise<string> {
	const path = normalizePath(`${app.vault.configDir}/templates.json`);
	try {
		if (!(await app.vault.adapter.exists(path))) return '';
		const data: unknown = JSON.parse(await app.vault.adapter.read(path));
		const folder = typeof data === 'object' && data !== null ? (data as Record<string, unknown>).folder : '';
		return typeof folder === 'string' ? normalizePath(folder.trim()).replace(/^\/$/, '') : '';
	} catch {
		return '';
	}
}

/**
 * The template file of a setting: a name inside the core Templates folder
 * (`podcast-episode`), or a vault path (`_Templates/podcast.md`). Null when
 * there is no such note.
 */
export async function templateFile(app: App, setting: string): Promise<TFile | null> {
	const value = setting.trim();
	if (!value) return null;
	const withExtension = /\.md$/i.test(value) ? value : `${value}.md`;
	const candidates = [normalizePath(withExtension)];
	if (!value.includes('/')) {
		const folder = await templatesFolder(app);
		if (folder) candidates.unshift(normalizePath(`${folder}/${withExtension}`));
	}
	for (const path of candidates) {
		const file = app.vault.getFileByPath(path);
		if (file) return file;
	}
	return null;
}

export interface FilledTemplate {
	/** Frontmatter keys in template order. */
	keys: string[];
	/** Frontmatter values after the variables were filled. */
	values: Record<string, unknown>;
	/** Text after the frontmatter, variables filled. */
	body: string;
}

/**
 * The template with the variables of the core Templates plugin filled
 * (`{{title}}` is the new note's name, `{{date:YYYY-MM-DD}}` today), split
 * into its frontmatter and body. Null when the template does not exist.
 */
export async function fillTemplateFile(app: App, setting: string, title: string): Promise<FilledTemplate | null> {
	const file = await templateFile(app, setting);
	if (!file) return null;
	const text = fillTemplate(await app.vault.cachedRead(file), { title, date: moment() });
	const info = getFrontMatterInfo(text);
	let values: Record<string, unknown> = {};
	if (info.exists) {
		try {
			const parsed: unknown = parseYaml(info.frontmatter);
			if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) values = parsed as Record<string, unknown>;
		} catch (error) {
			console.warn('Podcast Catalog: unreadable template frontmatter', file.path, error);
		}
	}
	return { keys: Object.keys(values), values, body: text.slice(info.contentStart) };
}
