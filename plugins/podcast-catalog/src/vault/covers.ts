import { coverLink, coversFolder, downloadImage, noteSlug, storeCover } from '@obsidian-plugins/covers';
import { Notice } from 'obsidian';
import type { App } from 'obsidian';
import { isHttps } from '../feeds/http';
import { t } from '../i18n';
import type { CatalogContext, PodcastCatalogSettings } from '../types';

/**
 * The `cover` written to a new note: the link as it is or, when `download`,
 * `[[<note slug>-cover.<ext>]]`: the image saved in the covers folder (as it
 * came up to 1200 px; larger, JPG or PNG when transparent). An index note
 * (a podcast) uses its folder's slug. An identical cover already saved for
 * the note is reused. Only https images are downloaded. A failed download
 * keeps the link, with a notice.
 */
export async function coverValue(app: App, settings: PodcastCatalogSettings, url: string, notePath: string, download: boolean): Promise<string> {
	const link = url.trim();
	if (!download || !link) return link;
	try {
		if (!isHttps(link)) throw new Error(`Not an https image: ${link}`);
		const file = await storeCover(app, await downloadImage(link), coversFolder(app, notePath, settings.coversFolder), noteSlug(notePath));
		return coverLink(file);
	} catch (error) {
		console.error('Podcast Catalog: could not download the cover', error);
		new Notice(t('notice.coverFailed'));
		return link;
	}
}

/** The choice made in a form becomes the default of the next one (the "Download covers" setting). */
export function rememberDownload(context: Pick<CatalogContext, 'settings' | 'settingsChanged'>, download: boolean): void {
	if (context.settings.downloadCovers === download) return;
	context.settings.downloadCovers = download;
	context.settingsChanged();
}
