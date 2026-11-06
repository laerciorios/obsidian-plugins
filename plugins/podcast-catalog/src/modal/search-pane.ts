import { ButtonComponent, DropdownComponent, SearchComponent, debounce } from 'obsidian';
import { CLS, SEARCH_DEBOUNCE_MS, SEARCH_LIMIT, SPORADIC_STATUS } from '../constants';
import { entriesOf } from '../episodes/catalog';
import { allItems } from '../feeds/cache';
import { describeError, describeFailure } from '../feeds/errors';
import { isHttps } from '../feeds/http';
import { t } from '../i18n';
import type { Entry, FeedRecord, NewPodcastDraft, Podcast } from '../types';
import { renderEntryCard } from '../ui/episode-card';
import { renderInstructions } from '../ui/instructions';
import { OptionList } from '../ui/option-list';
import { renderEmpty, renderError, renderHint, renderLoading } from '../ui/states';
import { findPodcastByFeed } from '../vault/podcasts';
import { isOnControl } from './steps';
import type { StepHost } from './steps';
import type { Pane } from './tabs-step';

/** A feed pasted in the search field, read once. */
interface PastedFeed {
	url: string;
	phase: 'loading' | 'done' | 'error';
	message: string;
	/** A stand-in for the podcast of the feed (it is not in the vault). */
	podcast: Podcast | null;
	record: FeedRecord | null;
}

export interface SearchState {
	query: string;
	/** Path of the podcast note, or null for every podcast. */
	podcast: string | null;
	program: string | null;
	selectedKey: string | null;
	limit: number;
	pasted: PastedFeed | null;
	older: { phase: 'idle' | 'loading' | 'error' | 'ended'; message: string };
}

export function createSearchState(): SearchState {
	return { query: '', podcast: null, program: null, selectedKey: null, limit: SEARCH_LIMIT, pasted: null, older: { phase: 'idle', message: '' } };
}

function looksLikeUrl(text: string): boolean {
	return /^[a-z][a-z0-9+.-]*:\/\//i.test(text.trim());
}

/** The podcast of a pasted feed, for the cards and the form: not a note, so its path is the feed. */
function feedPodcast(url: string, record: FeedRecord): Podcast {
	const title = record.channel.title || new URL(url).hostname;
	return { path: `feed:${url}`, folder: '', title, aliases: [], programs: [], topics: [], areas: [], status: '', feedUrl: url, cover: record.channel.image };
}

/**
 * Search in every episode in the cache (titles, accents and case ignored),
 * with a filter by podcast and program. Episodes already in the vault say
 * so, with a link to their note. With one podcast picked, "Load older"
 * asks its feed for the next page. A feed URL pasted in the field is read
 * once (Enter): its episodes lead to the form with a new podcast.
 */
export class SearchPane implements Pane {
	private inputEl: HTMLInputElement | null = null;
	private filtersEl: HTMLElement | null = null;
	private bodyEl: HTMLElement | null = null;
	private list: OptionList<Entry> | null = null;
	private shown: Entry[] = [];
	private active = true;
	private readonly searchSoon = debounce(() => this.paintBody(), SEARCH_DEBOUNCE_MS, true);

	constructor(
		private readonly host: StepHost,
		private readonly state: SearchState,
	) {}

	render(el: HTMLElement): void {
		const toolbar = el.createDiv({ cls: CLS.toolbar });
		const search = new SearchComponent(toolbar.createDiv({ cls: CLS.search }))
			.setPlaceholder(t('search.placeholder'))
			.setValue(this.state.query)
			.onChange((value) => this.changeQuery(value));
		search.inputEl.setAttrs({ 'aria-label': t('search.placeholder'), 'aria-autocomplete': 'list' });
		this.inputEl = search.inputEl;
		this.filtersEl = toolbar.createDiv({ cls: CLS.toolbar });
		this.bodyEl = el.createDiv();
		renderInstructions(el, [
			{ command: '↑↓', purpose: t('modal.instructions.navigate') },
			{ command: '↵', purpose: t('modal.instructions.choose') },
			{ command: 'esc', purpose: t('modal.instructions.close') },
		]);
		this.refresh();
	}

	focus(): void {
		this.inputEl?.focus();
	}

	onKey(evt: KeyboardEvent): boolean {
		if (isOnControl(evt)) return false;
		switch (evt.key) {
			case 'ArrowDown':
				return this.list?.move(1) ?? false;
			case 'ArrowUp':
				return this.list?.move(-1) ?? false;
			case 'Enter':
				this.enter();
				return true;
			default:
				return false;
		}
	}

	refresh(): void {
		this.paintFilters();
		this.paintBody();
	}

	destroy(): void {
		this.active = false;
		this.searchSoon.cancel();
	}

	private changeQuery(value: string): void {
		// The filters hide while the field holds a URL.
		const filtersChange = looksLikeUrl(value) !== looksLikeUrl(this.state.query);
		this.state.query = value;
		if (filtersChange) this.paintFilters();
		this.state.limit = SEARCH_LIMIT;
		if (this.state.pasted && this.state.pasted.url !== value.trim()) this.state.pasted = null;
		this.searchSoon();
	}

	private enter(): void {
		const query = this.state.query.trim();
		if (looksLikeUrl(query) && this.state.pasted?.url !== query) {
			void this.readPasted(query);
			return;
		}
		this.list?.pick();
	}

	private paintFilters(): void {
		const el = this.filtersEl;
		if (!el) return;
		el.empty();
		if (looksLikeUrl(this.state.query)) return;
		const podcasts = this.host.data.searchable();
		if (this.state.podcast !== null && !podcasts.some((podcast) => podcast.path === this.state.podcast)) this.state.podcast = null;

		const podcast = new DropdownComponent(el);
		podcast.addOption('', t('search.allPodcasts'));
		for (const item of podcasts) podcast.addOption(item.path, item.title);
		podcast.setValue(this.state.podcast ?? '').onChange((value) => {
			this.state.podcast = value || null;
			this.state.program = null;
			this.state.limit = SEARCH_LIMIT;
			this.state.older = { phase: 'idle', message: '' };
			this.refresh();
		});
		podcast.selectEl.setAttr('aria-label', t('search.podcast'));

		const programs = podcasts.find((item) => item.path === this.state.podcast)?.programs ?? [];
		if (programs.length === 0) {
			this.state.program = null;
			return;
		}
		const program = new DropdownComponent(el);
		program.addOption('', t('search.allPrograms'));
		for (const name of programs) program.addOption(name, name);
		program.setValue(this.state.program ?? '').onChange((value) => {
			this.state.program = value || null;
			this.state.limit = SEARCH_LIMIT;
			this.paintBody();
		});
		program.selectEl.setAttr('aria-label', t('search.program'));
	}

	private paintBody(): void {
		const el = this.bodyEl;
		if (!el || !this.active) return;
		el.empty();
		this.list = null;
		this.syncActive();
		const query = this.state.query.trim();
		if (looksLikeUrl(query)) {
			this.paintPasted(el, query);
			return;
		}
		const data = this.host.data;
		if (data.searchable().length === 0) {
			if (data.progress) renderLoading(el, t('suggestions.loading'));
			else renderHint(el, t('search.noCache'));
			return;
		}
		const results = data.search(query, { podcast: this.state.podcast, program: this.state.program });
		if (results.length === 0) renderEmpty(el, t('search.empty', { query }));
		else this.paintList(el, results.slice(0, this.state.limit));
		this.paintFooter(el, results.length);
	}

	private paintList(el: HTMLElement, entries: Entry[], newPodcast: NewPodcastDraft | null = null): void {
		this.shown = entries;
		const selected = entries.findIndex((entry) => entry.episode.key === this.state.selectedKey);
		this.list = new OptionList(el, {
			items: entries,
			selected,
			label: t('search.results'),
			render: (entry, card) => renderEntryCard(this.host.context.app, card, entry, { onOpenExisting: (path) => this.host.openNote(path) }),
			onSelect: (index) => {
				this.state.selectedKey = this.shown[index]?.episode.key ?? null;
				this.syncActive();
			},
			onPick: (index) => {
				const entry = this.shown[index];
				if (!entry) return;
				this.state.selectedKey = entry.episode.key;
				this.host.openForm({ source: 'feed', entry, newPodcast });
			},
		});
		this.syncActive();
	}

	private paintFooter(el: HTMLElement, total: number, withOlder = true): void {
		const footer = el.createDiv({ cls: CLS.more });
		if (total > this.state.limit) {
			footer.createSpan({ text: t('search.showing', { shown: this.state.limit, total }) });
			new ButtonComponent(footer).setButtonText(t('search.showMore')).onClick(() => {
				this.state.limit += SEARCH_LIMIT;
				this.paintBody();
			});
		}
		const podcast = withOlder ? this.host.data.podcasts.find((item) => item.path === this.state.podcast) : undefined;
		if (!podcast) return;
		const feeds = this.host.context.feeds;
		const { older } = this.state;
		if (older.phase === 'loading') {
			renderLoading(footer, t('search.loadingOlder'));
			return;
		}
		if (older.message) footer.createSpan({ cls: older.phase === 'error' ? CLS.stateError : CLS.hint, text: older.message });
		if (feeds.hasOlder(podcast.feedUrl)) {
			new ButtonComponent(footer).setButtonText(t('search.loadOlder')).onClick(() => void this.loadOlder(podcast));
		}
	}

	private async loadOlder(podcast: Podcast): Promise<void> {
		this.state.older = { phase: 'loading', message: '' };
		this.paintBody();
		try {
			const { added, ended } = await this.host.context.feeds.loadOlder(podcast.feedUrl);
			const message = added > 0 ? t(added === 1 ? 'search.olderAddedOne' : 'search.olderAdded', { count: added }) : '';
			this.state.older = { phase: ended ? 'ended' : 'idle', message: ended ? [message, t('search.olderEnded')].filter(Boolean).join(' ') : message };
		} catch (error) {
			this.state.older = { phase: 'error', message: describeError(error) };
		}
		if (this.active) this.paintBody();
	}

	private paintPasted(el: HTMLElement, query: string): void {
		const pasted = this.state.pasted;
		if (!pasted || pasted.url !== query) {
			renderHint(el, t('search.pasteHint'));
			return;
		}
		if (pasted.phase === 'loading') {
			renderLoading(el, t('search.pasteLoading'));
			return;
		}
		if (pasted.phase === 'error' || !pasted.podcast || !pasted.record) {
			renderError(el, pasted.message, isHttps(query) ? () => void this.readPasted(query) : undefined);
			return;
		}
		const { podcast, record } = pasted;
		el.createDiv({ cls: CLS.hint, text: t('search.pasteFound', { name: podcast.title, count: allItems(record).length }) });
		const entries = entriesOf(podcast, allItems(record), []);
		const newPodcast: NewPodcastDraft = {
			name: podcast.title,
			topics: [],
			programs: [],
			status: SPORADIC_STATUS,
			feedUrl: pasted.url,
			cover: record.channel.image,
			site: record.channel.link,
		};
		if (entries.length === 0) renderEmpty(el, t('search.pasteEmpty'));
		else this.paintList(el, entries.slice(0, this.state.limit), newPodcast);
		if (entries.length > this.state.limit) this.paintFooter(el, entries.length, false);
	}

	/** Read a pasted feed once. A feed that is already a podcast's only filters the search to it. */
	private async readPasted(url: string): Promise<void> {
		const data = this.host.data;
		const known = findPodcastByFeed(data.podcasts, url);
		if (known) {
			this.state.query = '';
			this.state.pasted = null;
			this.state.podcast = known.path;
			if (this.inputEl) this.inputEl.value = '';
			this.refresh();
			return;
		}
		if (!isHttps(url)) {
			this.state.pasted = { url, phase: 'error', message: t('search.pasteInsecure'), podcast: null, record: null };
			this.paintBody();
			return;
		}
		const feeds = this.host.context.feeds;
		feeds.allow(url);
		this.state.pasted = { url, phase: 'loading', message: '', podcast: null, record: null };
		this.paintBody();
		const record = await feeds.refresh(url);
		if (this.state.pasted?.url !== url) return;
		this.state.pasted = record.error
			? { url, phase: 'error', message: describeFailure(record.error), podcast: null, record: null }
			: { url, phase: 'done', message: '', podcast: feedPodcast(url, record), record };
		if (this.active) this.paintBody();
	}

	/** The input keeps the focus; screen readers follow the highlighted option through it. */
	private syncActive(): void {
		const input = this.inputEl;
		if (!input) return;
		const active = this.list?.activeId ?? null;
		if (this.list && active) input.setAttrs({ 'aria-controls': this.list.el.id, 'aria-activedescendant': active });
		else {
			input.removeAttribute('aria-controls');
			input.removeAttribute('aria-activedescendant');
		}
	}
}
