import { ButtonComponent } from 'obsidian';
import { CLS } from '../constants';
import { t } from '../i18n';
import { dropdownRow } from '../ui/form';
import { renderInstructions } from '../ui/instructions';
import { isOnControl } from './steps';
import type { StepHost } from './steps';
import type { Pane } from './tabs-step';

/** Value of the "New podcast…" option (podcast note paths never are empty). */
const NEW_PODCAST = '';

export interface ManualState {
	/** Path of the podcast picked, or "" for a new one. */
	podcast: string;
}

/** An episode without a feed: pick a podcast of the vault (any status) or a new one, then the empty form. */
export class ManualPane implements Pane {
	private selectEl: HTMLSelectElement | null = null;

	constructor(
		private readonly host: StepHost,
		private readonly state: ManualState,
	) {}

	render(el: HTMLElement): void {
		const podcasts = this.host.data.podcasts;
		if (this.state.podcast && !podcasts.some((podcast) => podcast.path === this.state.podcast)) this.state.podcast = '';
		if (!this.state.podcast && podcasts[0]) this.state.podcast = podcasts[0].path;
		const form = el.createDiv({ cls: CLS.form });
		const { control } = dropdownRow(form, {
			name: t('manual.podcast.name'),
			desc: t('manual.podcast.desc'),
			options: [...podcasts.map((podcast) => [podcast.path, podcast.title] as const), [NEW_PODCAST, t('manual.newPodcast')]],
			value: this.state.podcast,
			onChange: (value) => {
				this.state.podcast = value;
			},
		});
		this.selectEl = control.selectEl;
		const actions = el.createDiv({ cls: ['modal-button-container', CLS.actions] });
		new ButtonComponent(actions)
			.setButtonText(t('manual.continue'))
			.setCta()
			.onClick(() => this.continue());
		renderInstructions(el, [
			{ command: '↵', purpose: t('manual.continue') },
			{ command: 'esc', purpose: t('modal.instructions.close') },
		]);
	}

	focus(): void {
		this.selectEl?.focus();
	}

	onKey(evt: KeyboardEvent): boolean {
		// Enter continues, from the dropdown too; on a button it is the button's.
		if (evt.key !== 'Enter' || (isOnControl(evt) && evt.targetNode !== this.selectEl)) return false;
		this.continue();
		return true;
	}

	private continue(): void {
		const podcast = this.host.data.podcasts.find((item) => item.path === this.state.podcast) ?? null;
		this.host.openForm({ source: 'manual', podcast });
	}
}
