import { CLS } from '../constants';
import { t } from '../i18n';
import { ManualPane } from './manual-pane';
import type { ManualState } from './manual-pane';
import { SearchPane, createSearchState } from './search-pane';
import type { SearchState } from './search-pane';
import type { Step, StepHost } from './steps';
import { SuggestionsPane } from './suggestions-pane';
import type { SuggestionsState } from './suggestions-pane';

export const TABS = ['suggestions', 'search', 'manual'] as const;
export type TabId = (typeof TABS)[number];

/** One tab of the first step. */
export interface Pane {
	render(el: HTMLElement): void;
	focus?(): void;
	onKey?(evt: KeyboardEvent): boolean;
	refresh?(): void;
	destroy?(): void;
}

/** Kept by the modal: going back from the form shows the same tab, query and selection. */
export interface TabsState {
	tab: TabId;
	suggestions: SuggestionsState;
	search: SearchState;
	manual: ManualState;
}

export function createTabsState(): TabsState {
	return { tab: 'suggestions', suggestions: { selectedKey: null }, search: createSearchState(), manual: { podcast: '' } };
}

/** The tab bar (a tablist: arrows move between tabs) and the pane of the active tab. */
export class TabsStep implements Step {
	readonly title = t('modal.title');
	private pane: Pane | null = null;
	private paneEl: HTMLElement | null = null;
	private readonly buttons = new Map<TabId, HTMLButtonElement>();

	constructor(
		private readonly host: StepHost,
		private readonly state: TabsState,
	) {}

	render(el: HTMLElement): void {
		const bar = el.createDiv({ cls: CLS.tabs, attr: { role: 'tablist', 'aria-label': t('modal.tabs') } });
		for (const tab of TABS) {
			const button = bar.createEl('button', {
				cls: CLS.tab,
				text: t(`tab.${tab}`),
				attr: { role: 'tab', type: 'button', id: `pc-tab-${tab}` },
			});
			button.addEventListener('click', () => this.select(tab, true));
			button.addEventListener('keydown', (evt) => this.tabKey(evt, tab));
			this.buttons.set(tab, button);
		}
		this.paneEl = el.createDiv({ cls: CLS.pane, attr: { role: 'tabpanel' } });
		this.select(this.state.tab, false);
	}

	focus(): void {
		this.pane?.focus?.();
	}

	onKey(evt: KeyboardEvent): boolean {
		return this.pane?.onKey?.(evt) ?? false;
	}

	refresh(): void {
		this.pane?.refresh?.();
	}

	destroy(): void {
		this.pane?.destroy?.();
		this.pane = null;
	}

	private tabKey(evt: KeyboardEvent, tab: TabId): void {
		if (evt.key !== 'ArrowLeft' && evt.key !== 'ArrowRight') return;
		evt.preventDefault();
		const index = TABS.indexOf(tab);
		const next = TABS[(index + (evt.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length] ?? tab;
		this.select(next, false);
		this.buttons.get(next)?.focus();
	}

	private select(tab: TabId, focusPane: boolean): void {
		const el = this.paneEl;
		if (!el) return;
		this.pane?.destroy?.();
		this.state.tab = tab;
		for (const [id, button] of this.buttons) {
			const active = id === tab;
			button.toggleClass(CLS.tabActive, active);
			button.setAttrs({ 'aria-selected': String(active), tabindex: active ? '0' : '-1' });
		}
		el.empty();
		el.setAttr('aria-labelledby', `pc-tab-${tab}`);
		this.pane = this.createPane(tab);
		this.pane.render(el);
		if (focusPane) this.pane.focus?.();
	}

	private createPane(tab: TabId): Pane {
		switch (tab) {
			case 'suggestions':
				return new SuggestionsPane(this.host, this.state.suggestions);
			case 'search':
				return new SearchPane(this.host, this.state.search);
			case 'manual':
				return new ManualPane(this.host, this.state.manual);
		}
	}
}
