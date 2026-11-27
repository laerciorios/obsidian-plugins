import { Notice } from 'obsidian';
import type { App, TFile } from 'obsidian';
import { EPISODE_KEYS, EPISODE_KIND, PODCAST_TAG, SUMMARY_HEADING } from '../constants';
import { chapterLines, withChapters, withDescription } from '../episodes/description';
import type { Chapter } from '../episodes/description';
import { t } from '../i18n';
import type { Podcast, PodcastCatalogSettings } from '../types';
import { coverValue } from './covers';
import { joinPath } from './notes';
import { fillTemplateFile } from './templates';
import { composeFrontmatter, yaml } from './yaml';
import type { YamlValue } from './yaml';

/** What the form hands over to create an episode note. */
export interface EpisodeDraft {
	podcast: Pick<Podcast, 'path' | 'folder' | 'title'>;
	/** File name, without `.md`. */
	name: string;
	title: string;
	program: string;
	number: number | null;
	published: string | null;
	listened: string | null;
	guests: string[];
	topics: string[];
	areas: string[];
	sourceUrl: string;
	/** "" uses the cover of the podcast. */
	cover: string;
	/** Save the cover in the covers folder and link it (see coverValue); false writes the link as it is. */
	downloadCover: boolean;
	/** Chapters of the feed for `## Trechos`; [] for none. */
	chapters: Chapter[];
	/** Feed description for its own section; "" for none. */
	description: string;
}

/** `[[<podcast note path without .md>|<title>]]`: podcast notes are all `index.md`, so the full path. */
export function showLink(podcast: Pick<Podcast, 'path' | 'title'>): string {
	return `[[${podcast.path.replace(/\.md$/i, '')}|${podcast.title}]]`;
}

/** The values the plugin writes, by frontmatter key. Keys the template has and these lack keep the template's values. */
export function episodeValuesYaml(draft: EpisodeDraft): Record<string, YamlValue> {
	return {
		kind: yaml.plain(EPISODE_KIND),
		title: yaml.quoted(draft.title),
		show: yaml.quoted(showLink(draft.podcast)),
		program: draft.program ? yaml.plain(draft.program) : yaml.quoted(''),
		number: yaml.number(draft.number),
		published: yaml.date(draft.published),
		listened: yaml.date(draft.listened),
		guests: yaml.list(draft.guests),
		topics: yaml.list(draft.topics),
		areas: yaml.list(draft.areas),
		source_url: yaml.quoted(draft.sourceUrl),
		cover: yaml.quoted(draft.cover),
	};
}

/** Body used when the template is missing. */
const FALLBACK_BODY = `${SUMMARY_HEADING}\n\n`;

/**
 * Write the note: the template's frontmatter keys in its order with the
 * draft's values (see composeFrontmatter), then its body with the Templates
 * variables filled, the feed chapters under `## Trechos` and the feed
 * description at the end (both escaped). The cover is downloaded first when
 * the draft asks for it. Created once with vault.create: nothing is rewritten.
 * Throws when the file cannot be created.
 */
export async function createEpisodeNote(app: App, settings: PodcastCatalogSettings, draft: EpisodeDraft): Promise<TFile> {
	const filled = await fillTemplateFile(app, settings.episodeTemplate, draft.name);
	if (!filled) new Notice(t('notice.templateMissing', { template: settings.episodeTemplate }));
	const path = joinPath(draft.podcast.folder, `${draft.name}.md`);
	const cover = await coverValue(app, settings, draft.cover, path, draft.downloadCover);
	const values = episodeValuesYaml({ ...draft, cover });
	// Tags and mentions come from the template; without one, the defaults.
	if (!filled) {
		values.mentions = yaml.list([]);
		values.tags = yaml.list([PODCAST_TAG]);
	}
	const frontmatter = composeFrontmatter(filled?.keys ?? [], filled?.values ?? {}, values, EPISODE_KEYS);
	const template = filled ? filled.body.replace(/^\n+/, '') : FALLBACK_BODY;
	const body = withDescription(withChapters(template, chapterLines(draft.chapters)), draft.description);
	return app.vault.create(path, frontmatter + body);
}
