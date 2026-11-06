import { ButtonComponent } from 'obsidian';
import { CLS } from '../constants';
import { chaptersOf, guestsOf, summaryOf } from '../episodes/description';
import type { Chapter } from '../episodes/description';
import { describeError } from '../feeds/errors';
import { t } from '../i18n';
import type { ExtrasChoice } from '../types';
import { infoRow, toggleRow } from '../ui/form';
import type { StepHost } from './steps';

/** Preview lengths in the row descriptions. */
const SUMMARY_PREVIEW = 160;
const CHAPTERS_PREVIEW = 3;

export interface ExtrasInput {
	/** The feed and the item key (to read a description the cache does not have). */
	feedUrl: string;
	key: string;
	/** Title of the item in the feed ("(com …)" names guests). */
	original: string;
	/** Plain-text description, "" when the cache does not have it. */
	description: string;
	/** Remembered for this podcast, or the defaults (both on). */
	choice: ExtrasChoice;
}

function preview(text: string, length: number): string {
	const line = text.replace(/\s+/g, ' ').trim();
	return line.length > length ? `${line.slice(0, length).trimEnd()}…` : line;
}

/**
 * "From the feed description" in the form: one toggle for the description
 * (its text without the chapters) and one for the chapters, each shown only
 * when the item has it. An item older than the descriptions the cache keeps
 * offers to read the feed again for it. Guests found are handed to the form.
 */
export class ExtrasBlock {
	private description: string;
	private chapters: Chapter[] = [];
	private summary = '';
	private readonly choice: ExtrasChoice;
	private el: HTMLElement | null = null;
	private loading = false;
	private error = '';
	private active = true;

	constructor(
		private readonly host: StepHost,
		private readonly input: ExtrasInput,
		/** Guests read from a description fetched later. */
		private readonly onGuests: (guests: string[]) => void,
	) {
		this.description = input.description;
		this.choice = { ...input.choice };
		this.read();
	}

	/** Guests of the description and the title, for the form's field. */
	get guests(): string[] {
		return guestsOf(this.description, this.input.original);
	}

	/** True when the item had something to offer (a choice worth remembering). */
	get offered(): boolean {
		return this.summary !== '' || this.chapters.length > 0;
	}

	get remembered(): ExtrasChoice {
		return { ...this.choice };
	}

	/** What goes into the note. */
	values(): { chapters: Chapter[]; description: string } {
		return {
			chapters: this.choice.chapters ? this.chapters : [],
			description: this.choice.description ? this.summary : '',
		};
	}

	render(parent: HTMLElement): void {
		this.el = parent.createDiv();
		this.paint();
	}

	destroy(): void {
		this.active = false;
	}

	private read(): void {
		this.chapters = chaptersOf(this.description);
		this.summary = summaryOf(this.description);
	}

	private paint(): void {
		const el = this.el;
		if (!el) return;
		el.empty();
		if (!this.description) {
			this.paintMissing(el);
			return;
		}
		if (this.summary) {
			toggleRow(el, {
				name: t('form.extras.description'),
				desc: preview(this.summary, SUMMARY_PREVIEW),
				value: this.choice.description,
				onChange: (value) => {
					this.choice.description = value;
				},
			});
		}
		if (this.chapters.length > 0) {
			const sample = this.chapters
				.slice(0, CHAPTERS_PREVIEW)
				.map((chapter) => `${chapter.time} ${chapter.title}`)
				.join(' · ');
			toggleRow(el, {
				name: t('form.extras.chapters', { count: this.chapters.length }),
				desc: this.chapters.length > CHAPTERS_PREVIEW ? `${sample} · …` : sample,
				value: this.choice.chapters,
				onChange: (value) => {
					this.choice.chapters = value;
				},
			});
		}
	}

	/** The cache keeps the descriptions of the newest items only: read this one from the feed, on request. */
	private paintMissing(el: HTMLElement): void {
		const setting = infoRow(el, { name: t('form.extras.missing'), desc: this.error || t('form.extras.missingDesc') });
		if (this.error) setting.descEl.addClass(CLS.stateError);
		new ButtonComponent(setting.controlEl)
			.setButtonText(t(this.loading ? 'form.extras.fetching' : 'form.extras.fetch'))
			.setDisabled(this.loading)
			.onClick(() => void this.fetch());
	}

	private async fetch(): Promise<void> {
		if (this.loading) return;
		this.loading = true;
		this.error = '';
		this.paint();
		try {
			this.description = await this.host.context.feeds.fetchDescription(this.input.feedUrl, this.input.key);
			if (!this.description) this.error = t('form.extras.notFound');
		} catch (error) {
			this.error = describeError(error);
		}
		this.loading = false;
		if (!this.active) return;
		this.read();
		this.paint();
		if (this.description) this.onGuests(this.guests);
	}
}
