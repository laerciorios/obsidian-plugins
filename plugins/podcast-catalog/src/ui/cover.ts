import { TFile, setIcon } from 'obsidian';
import type { App } from 'obsidian';
import { CLS } from '../constants';
import { t } from '../i18n';

/**
 * What an <img> may show for a cover value: an https URL as it is, or a
 * link to an attachment of the vault (`[[cover.webp]]`). Null otherwise. The
 * modal only shows them: an image is downloaded only when the user picks
 * "Download to attachments" (see ../vault/covers.ts).
 */
export function coverSource(app: App, value: string, from = ''): string | null {
	const cover = value.trim();
	if (/^https:\/\//i.test(cover)) return cover;
	const link = /^!?\[\[([^\]|#]+)/.exec(cover)?.[1] ?? (cover && !/^[a-z]+:/i.test(cover) ? cover : '');
	if (!link) return null;
	const file = app.metadataCache.getFirstLinkpathDest(link, from);
	return file instanceof TFile ? app.vault.getResourcePath(file) : null;
}

/** A cover, or a placeholder when there is none or it fails to load. No referrer is sent. */
export function renderCover(parent: HTMLElement, src: string | null, cls?: string): HTMLElement {
	const holder = parent.createDiv({ cls: cls ? [CLS.cover, cls] : CLS.cover });
	if (!src) {
		placeholder(holder);
		return holder;
	}
	const img = holder.createEl('img', {
		cls: CLS.coverImg,
		attr: { src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' },
	});
	img.addEventListener(
		'error',
		() => {
			img.remove();
			placeholder(holder);
		},
		{ once: true },
	);
	return holder;
}

function placeholder(holder: HTMLElement): void {
	const el = holder.createDiv({ cls: CLS.coverEmpty, attr: { role: 'img', 'aria-label': t('modal.noCover') } });
	setIcon(el, 'podcast');
}
