import { coversFolder, isImageResponse, noteSlug, provideCover, seriesSlug } from '@obsidian-plugins/covers';
import type { App, TFile } from 'obsidian';
import { UnexpectedResponseError } from '../providers/errors';
import { getBinary, hostOf } from '../providers/http';
import type { CatalogSettings } from '../types';

/**
 * Slug a downloaded cover is named after: the note's (`silo-s01`), or, for
 * the series poster of a season, the series' (the note name without "-sNN":
 * `naruto-shippuden`), so every season that uses it shares one file.
 */
export function coverSlug(notePath: string, shared: boolean): { slug: string; shared: boolean } {
	const slug = noteSlug(notePath);
	const series = shared ? seriesSlug(slug) : null;
	return series ? { slug: series, shared: true } : { slug, shared: false };
}

/**
 * The cover file of a note, as the vault keeps covers: `<slug>-cover.<ext>`
 * in the covers folder of the note (settings.coversFolder inside the
 * attachments folder), within 1200 px (a larger image becomes JPG, or PNG
 * when transparent). A shared series poster that already exists is reused
 * without downloading; an image identical to a cover the note already has is
 * not copied. Downloads go to image hosts only (see ../providers/http).
 * `notePath` may not exist yet. Throws on failure (blocked host, HTTP error,
 * not an image).
 */
export async function downloadCover(app: App, settings: CatalogSettings, url: string, notePath: string, shared = false): Promise<TFile> {
	const target = { folder: coversFolder(app, notePath, settings.coversFolder), ...coverSlug(notePath, shared) };
	return provideCover(app, target, async () => {
		const download = await getBinary(url);
		if (!isImageResponse(download.contentType) || download.data.byteLength === 0) throw new UnexpectedResponseError(hostOf(url));
		return { ...download, url };
	});
}
