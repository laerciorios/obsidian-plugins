import { ButtonComponent } from 'obsidian';
import { CLS } from '../constants';
import { describeFailure } from '../feeds/errors';
import { t } from '../i18n';
import type { Entry } from '../types';
import { renderEntryCard } from '../ui/episode-card';
import { renderInstructions } from '../ui/instructions';
import { OptionList } from '../ui/option-list';
import { renderEmpty, renderHint, renderLoading } from '../ui/states';
import type { ModalData } from './modal-data';
import { isOnControl } from './steps';
import type { StepHost } from './steps';
import type { Pane } from './tabs-step';

export interface SuggestionsState {
	/** Key of the highlighted suggestion: it stays highlighted when the list grows. */
	selectedKey: string | null;
}

/**
 * Recent episodes of the followed podcasts that are not in the vault yet.
 * The list comes from the cache at once and fills in as the feeds are read;
 * a feed that fails becomes one quiet line under the list.
 */
export class SuggestionsPane implements Pane {
	private statusEl: HTMLElement | null = null;
	private listEl: HTMLElement | null = null;
	private problemsEl: HTMLElement | null = null;
	private list: OptionList<Entry> | null = null;
	private entries: Entry[] = [];

	constructor(
		private readonly host: StepHost,
		private readonly state: SuggestionsState,
	) {}

	private get data(): ModalData {
		return this.host.data;
	}

	render(el: HTMLElement): void {
		this.statusEl = el.createDiv({ cls: CLS.status, attr: { role: 'status', 'aria-live': 'polite' } });
		this.listEl = el.createDiv({ attr: { tabindex: '-1' } });
		this.problemsEl = el.createDiv({ cls: CLS.feedErrors });
		renderInstructions(el, [
			{ command: '↑↓', purpose: t('modal.instructions.navigate') },
			{ command: '↵', purpose: t('modal.instructions.add') },
			{ command: 'esc', purpose: t('modal.instructions.close') },
		]);
		this.refresh();
	}

	focus(): void {
		this.listEl?.focus();
	}

	onKey(evt: KeyboardEvent): boolean {
		if (isOnControl(evt)) return false;
		switch (evt.key) {
			case 'ArrowDown':
				return this.list?.move(1) ?? false;
			case 'ArrowUp':
				return this.list?.move(-1) ?? false;
			case 'Enter':
				return this.list?.pick() ?? false;
			default:
				return false;
		}
	}

	refresh(): void {
		this.paintStatus();
		this.paintList();
		this.paintProblems();
	}

	private paintStatus(): void {
		const el = this.statusEl;
		if (!el) return;
		el.empty();
		const progress = this.data.progress;
		if (progress) {
			el.createSpan({ cls: CLS.spinner, attr: { 'aria-hidden': 'true' } });
			el.createSpan({ text: t('suggestions.refreshing', { done: progress.done, total: progress.total }) });
		}
	}

	private paintList(): void {
		const el = this.listEl;
		if (!el) return;
		el.empty();
		this.list = null;
		this.entries = this.data.suggestions();
		const days = this.host.context.settings.windowDays;
		if (this.entries.length === 0) {
			if (this.data.followed().length === 0) renderHint(el, t('suggestions.noPodcasts', { folder: this.host.context.settings.folder }));
			else if (this.data.progress) renderLoading(el, t('suggestions.loading'));
			else renderEmpty(el, t(days === 1 ? 'suggestions.emptyOne' : 'suggestions.empty', { days }));
			return;
		}
		const selected = this.entries.findIndex((entry) => entry.episode.key === this.state.selectedKey);
		this.list = new OptionList(el, {
			items: this.entries,
			selected,
			label: t('tab.suggestions'),
			render: (entry, card) =>
				renderEntryCard(this.host.context.app, card, entry, {
					actions: (actions) => {
						new ButtonComponent(actions)
							.setButtonText(t('suggestions.add'))
							.setCta()
							.onClick(() => this.add(entry));
						new ButtonComponent(actions)
							.setButtonText(t('suggestions.dismiss'))
							.setTooltip(t('suggestions.dismissTooltip'))
							.onClick(() => this.data.dismiss(entry));
					},
				}),
			onSelect: (index) => {
				this.state.selectedKey = this.entries[index]?.episode.key ?? null;
			},
			onPick: (index) => {
				const entry = this.entries[index];
				if (entry) this.add(entry);
			},
		});
	}

	private paintProblems(): void {
		const el = this.problemsEl;
		if (!el) return;
		el.empty();
		for (const problem of this.data.problems()) {
			const name = problem.podcast.title;
			const text = problem.failure
				? t('suggestions.feedError', { name, reason: describeFailure(problem.failure) })
				: t('suggestions.feedInsecure', { name });
			const line = el.createDiv({ cls: CLS.feedError });
			line.createSpan({ text });
			const open = line.createEl('a', { text: t('suggestions.openPodcast'), href: '#' });
			open.addEventListener('click', (evt) => {
				evt.preventDefault();
				this.host.openNote(problem.podcast.path);
			});
		}
	}

	private add(entry: Entry): void {
		this.state.selectedKey = entry.episode.key;
		this.host.openForm({ source: 'feed', entry, newPodcast: null });
	}
}
