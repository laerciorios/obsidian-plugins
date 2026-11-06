import { PluginSettingTab, TFile } from 'obsidian';
import type { App, Plugin, SettingDefinitionItem } from 'obsidian';
import { SETTINGS_ICON } from '../constants';
import type { FeedStore } from '../feeds/feed-store';
import type { Podcast, PodcastCatalogSettings } from '../types';
import { readPodcasts } from '../vault/podcasts';
import { readSetting, writeSetting } from './bindings';
import { settingDefinitions } from './definitions';
import type { DefinitionContext } from './definitions';

export interface SettingsHost extends Plugin {
	settings: PodcastCatalogSettings;
	feeds: FeedStore;
	settingsChanged(): void;
}

/**
 * Declarative settings (Obsidian 1.13+). The podcast list and the state of
 * each feed come from the vault and the feed caches, read again whenever
 * the tab is drawn (see shown()).
 */
export class PodcastCatalogSettingTab extends PluginSettingTab implements DefinitionContext {
	podcasts: readonly Podcast[] = [];

	constructor(
		app: App,
		private readonly plugin: SettingsHost,
	) {
		super(app, plugin);
		this.icon = SETTINGS_ICON;
	}

	get settings(): PodcastCatalogSettings {
		return this.plugin.settings;
	}

	get feeds(): FeedStore {
		return this.plugin.feeds;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		this.podcasts = readPodcasts(this.app, this.plugin.settings.folder);
		return settingDefinitions(this);
	}

	getControlValue(key: string): unknown {
		return readSetting(this.plugin.settings, key);
	}

	setControlValue(key: string, value: unknown): void {
		if (!writeSetting(this.plugin.settings, key, value)) return;
		this.plugin.settingsChanged();
		// The folder decides which podcasts are listed.
		if (key === 'folder') this.reload();
		else this.refreshDomState();
	}

	openNote(path: string): void {
		const file = this.app.vault.getFileByPath(path);
		if (!(file instanceof TFile)) return;
		void this.app.workspace.getLeaf(false).openFile(file);
	}

	reload(): void {
		this.update();
	}

	/**
	 * Called by the list each time the tab is drawn: the app draws the
	 * definitions read on update(), so a podcast list that changed since, or
	 * feed caches not loaded yet (disk only, no request), call for one more.
	 */
	shown(): void {
		const current = readPodcasts(this.app, this.plugin.settings.folder);
		const changed = signature(current) !== signature(this.podcasts);
		const urls = current.map((podcast) => podcast.feedUrl).filter((url) => url !== '');
		const missing = urls.some((url) => !this.feeds.isLoaded(url));
		if (!changed && !missing) return;
		void this.feeds.loadAll(urls).then(() => {
			if (this.containerEl.isConnected) this.update();
		});
	}
}

/** What the list shows of each podcast note. */
function signature(podcasts: readonly Podcast[]): string {
	return JSON.stringify(podcasts.map((podcast) => [podcast.path, podcast.title, podcast.status, podcast.feedUrl]));
}
