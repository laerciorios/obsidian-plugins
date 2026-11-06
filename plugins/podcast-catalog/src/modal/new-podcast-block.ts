import { CLS, PODCAST_STATUSES } from '../constants';
import { splitList } from '../episodes/text';
import { t } from '../i18n';
import type { NewPodcastDraft, PodcastStatus } from '../types';
import { dropdownRow } from '../ui/form';
import { FieldSet, checks } from './fields';

export interface NewPodcastValues {
	name: string;
	topics: string;
	programs: string;
	feedUrl: string;
}

export interface NewPodcastOptions {
	status: PodcastStatus;
	/** The cover and site the channel gave (a feed), kept as they are. */
	cover: string;
	site: string;
	/** The feed field is shown (By hand: optional; a pasted feed or the command: fixed). */
	feedField: 'editable' | 'fixed';
	onProgramsChange?: () => void;
	onNameChange?: () => void;
}

/**
 * The "New podcast" fields: name (the channel title, editable: feeds
 * decorate it), topics, programs, status and feed. The podcast note is
 * created from them with the podcast template.
 */
export class NewPodcastBlock {
	private readonly values: NewPodcastValues;
	private readonly fields: FieldSet<keyof NewPodcastValues>;
	private status: PodcastStatus;

	constructor(
		initial: NewPodcastValues,
		private readonly options: NewPodcastOptions,
	) {
		this.values = { ...initial };
		this.fields = new FieldSet(this.values);
		this.status = options.status;
	}

	get name(): string {
		return this.values.name.trim();
	}

	get topics(): string[] {
		return splitList(this.values.topics);
	}

	get programs(): string[] {
		return splitList(this.values.programs);
	}

	render(el: HTMLElement, heading: string | null): void {
		const block = el.createDiv({ cls: CLS.block });
		if (heading) block.createDiv({ cls: CLS.blockHeading, text: heading });
		this.fields.add(block, 'name', { name: t('podcast.name.name'), desc: t('podcast.name.desc') }, [checks.required], this.options.onNameChange);
		this.fields.add(block, 'topics', { name: t('podcast.topics.name'), desc: t('podcast.topics.desc') });
		this.fields.add(block, 'programs', { name: t('podcast.programs.name'), desc: t('podcast.programs.desc') }, [], this.options.onProgramsChange);
		dropdownRow(block, {
			name: t('podcast.status.name'),
			desc: t('podcast.status.desc'),
			options: PODCAST_STATUSES.map((status) => [status, t(`status.${status}`)] as const),
			value: this.status,
			onChange: (value) => {
				this.status = PODCAST_STATUSES.find((status) => status === value) ?? this.status;
			},
		});
		const feed = this.fields.add(block, 'feedUrl', { name: t('podcast.feed.name'), desc: t('podcast.feed.desc') }, [checks.httpsUrl]);
		if (this.options.feedField === 'fixed') feed.control.setDisabled(true);
	}

	focus(): void {
		this.fields.focus('name');
	}

	validate(): boolean {
		return this.fields.validate();
	}

	draft(): NewPodcastDraft {
		return {
			name: this.name,
			topics: this.topics,
			programs: this.programs,
			status: this.status,
			feedUrl: this.values.feedUrl.trim(),
			cover: this.options.cover,
			site: this.options.site,
		};
	}
}
