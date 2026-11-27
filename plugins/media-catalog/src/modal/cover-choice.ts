import type { CatalogContext } from '../types';

/**
 * The choice made in a form ("Keep the link" or "Download to attachments")
 * becomes the default of the next form: it is the "Download covers by
 * default" setting.
 */
export function rememberDownload(context: Pick<CatalogContext, 'settings' | 'settingsChanged'>, download: boolean): void {
	if (context.settings.downloadCovers === download) return;
	context.settings.downloadCovers = download;
	context.settingsChanged();
}
