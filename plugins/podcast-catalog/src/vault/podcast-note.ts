import { Notice, TFolder } from 'obsidian';
import type { App } from 'obsidian';
import { ABOUT_HEADING, PODCAST_KEYS, PODCAST_KIND, PODCAST_TAG, SITE_LABEL } from '../constants';
import { t } from '../i18n';
import type { NewPodcastDraft, Podcast, PodcastCatalogSettings } from '../types';
import { coverValue } from './covers';
import { ensureFolder, joinPath, safeFolderName } from './notes';
import { findPodcastByName, readPodcasts } from './podcasts';
import { fillTemplateFile } from './templates';
import { composeFrontmatter, yaml } from './yaml';
import type { YamlValue } from './yaml';

/** `Site: [radiopixel.example](https://radiopixel.example)`, or null without a usable link. */
export function siteLine(link: string): string | null {
	try {
		const url = new URL(link.trim());
		if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
		return `${SITE_LABEL}: [${url.hostname.replace(/^www\./, '')}](${url.href})`;
	} catch {
		return null;
	}
}

/** The body with the site line right under `## Sobre` (added at the top when the template has no such section). */
export function withSiteLine(body: string, site: string | null): string {
	if (!site) return body;
	const lines = body.split('\n');
	const index = lines.findIndex((line) => line.trim() === ABOUT_HEADING);
	if (index === -1) return `${ABOUT_HEADING}\n${site}\n\n${body}`;
	// Right under the heading; the blank line that followed it now follows the site.
	lines.splice(index + 1, 0, site);
	return lines.join('\n');
}

export function podcastValuesYaml(draft: NewPodcastDraft, name: string): Record<string, YamlValue> {
	return {
		kind: yaml.plain(PODCAST_KIND),
		title: yaml.quoted(name),
		aliases: yaml.quotedList([name]),
		programs: yaml.list(draft.programs),
		topics: yaml.list(draft.topics),
		status: yaml.plain(draft.status),
		source_url: yaml.quoted(draft.feedUrl),
		cover: yaml.quoted(draft.cover),
	};
}

const FALLBACK_BODY = `${ABOUT_HEADING}\n\n`;

export type PodcastResult = { status: 'created'; podcast: Podcast } | { status: 'existing'; podcast: Podcast };

export interface PodcastNoteOptions {
	/** Save the channel cover in the covers folder as `<folder slug>-cover.jpg` and link it (see coverValue). */
	downloadCover?: boolean;
}

/**
 * `<podcasts folder>/<Name>/index.md` from the podcast template. A podcast
 * with this name (title, alias or folder) is reused instead, with a notice.
 */
export async function createPodcastNote(
	app: App,
	settings: PodcastCatalogSettings,
	draft: NewPodcastDraft,
	options: PodcastNoteOptions = {},
): Promise<PodcastResult> {
	const name = draft.name.trim();
	const existing = findPodcastByName(readPodcasts(app, settings.folder), name);
	if (existing) {
		new Notice(t('notice.podcastExists', { name: existing.title }));
		return { status: 'existing', podcast: existing };
	}
	const folderName = safeFolderName(name) || 'Podcast';
	// A file, or a folder that already has an index.md (not a podcast), takes a counter.
	const isFree = (path: string): boolean => {
		const found = app.vault.getAbstractFileByPath(path);
		return !found || (found instanceof TFolder && !app.vault.getAbstractFileByPath(joinPath(path, 'index.md')));
	};
	let folder = joinPath(settings.folder, folderName);
	for (let counter = 2; !isFree(folder); counter++) folder = joinPath(settings.folder, `${folderName} ${counter}`);
	await ensureFolder(app, folder);

	const path = joinPath(folder, 'index.md');
	const cover = await coverValue(app, settings, draft.cover, path, options.downloadCover === true);
	const filled = await fillTemplateFile(app, settings.podcastTemplate, 'index');
	if (!filled) new Notice(t('notice.templateMissing', { template: settings.podcastTemplate }));
	const values = podcastValuesYaml({ ...draft, cover }, name);
	if (!filled) values.tags = yaml.list([PODCAST_TAG]);
	const frontmatter = composeFrontmatter(filled?.keys ?? [], filled?.values ?? {}, values, PODCAST_KEYS);
	const body = withSiteLine(filled ? filled.body.replace(/^\n+/, '') : FALLBACK_BODY, siteLine(draft.site));
	await app.vault.create(path, frontmatter + body);
	return {
		status: 'created',
		podcast: {
			path,
			folder,
			title: name,
			aliases: [name],
			programs: draft.programs,
			topics: draft.topics,
			areas: [],
			status: draft.status,
			feedUrl: draft.feedUrl,
			cover,
		},
	};
}
