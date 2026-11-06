import type { App } from 'obsidian';
import { CLS } from '../constants';
import { formatDuration } from '../episodes/dates';
import { t } from '../i18n';
import type { Entry } from '../types';
import { coverSource, renderCover } from './cover';

export interface CardOptions {
	/** Opens the note of an episode already in the vault (search). */
	onOpenExisting?: (path: string) => void;
	/** Buttons on the right of the card (suggestions). */
	actions?: (el: HTMLElement) => void;
}

/** The cover a card shows: the episode's, else the podcast's. */
export function entryCover(app: App, entry: Entry): string | null {
	const image = entry.episode.image;
	if (/^https:\/\//i.test(image)) return image;
	return coverSource(app, entry.podcast.cover, entry.podcast.path);
}

/**
 * Card of a feed episode: cover, "Podcast · Program", the clean title, date
 * and duration, and "In the vault" with a link when it already has a note.
 * Everything from the feed is set as text, never as HTML.
 */
export function renderEntryCard(app: App, el: HTMLElement, entry: Entry, options: CardOptions = {}): void {
	const { episode, podcast, existing } = entry;
	renderCover(el, entryCover(app, entry));
	const body = el.createDiv({ cls: CLS.resultBody });
	const source = episode.program ? `${podcast.title} · ${episode.program}` : podcast.title;
	body.createDiv({ cls: CLS.resultMeta, text: source });
	body.createDiv({ cls: CLS.resultTitle, text: episode.title });
	const details = [episode.published, episode.duration !== null ? formatDuration(episode.duration) : null].filter(
		(part): part is string => !!part,
	);
	if (details.length > 0) body.createDiv({ cls: CLS.resultMeta, text: details.join(' · ') });
	if (existing) {
		const line = body.createDiv({ cls: CLS.inVault });
		line.createSpan({ text: t('card.inVault') });
		const onOpen = options.onOpenExisting;
		if (onOpen) {
			const link = line.createEl('a', { text: existing.basename, href: '#' });
			link.addEventListener('click', (evt) => {
				evt.preventDefault();
				onOpen(existing.path);
			});
		}
	}
	if (options.actions) options.actions(el.createDiv({ cls: CLS.resultActions }));
}
