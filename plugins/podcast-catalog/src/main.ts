import { Plugin, debounce, normalizePath } from 'obsidian';
import { refreshFeeds } from './commands/refresh-feeds';
import { CACHE_FOLDER, COMMAND_IDS, RIBBON_ICON, SAVE_DEBOUNCE_MS } from './constants';
import { FeedStore } from './feeds/feed-store';
import { t } from './i18n';
import { AddPodcastModal } from './modal/add-podcast-modal';
import { EpisodeModal } from './modal/episode-modal';
import { defaultSettings, normalizeSettings } from './settings/settings';
import { PodcastCatalogSettingTab } from './settings/settings-tab';
import type { CatalogContext, PodcastCatalogSettings } from './types';
import { podcastFeedSet, readPodcasts } from './vault/podcasts';

export default class PodcastCatalogPlugin extends Plugin implements CatalogContext {
	settings: PodcastCatalogSettings = defaultSettings();
	feeds!: FeedStore;
	private readonly saveSoon = debounce(() => void this.saveData(this.settings), SAVE_DEBOUNCE_MS, true);

	async onload(): Promise<void> {
		this.settings = normalizeSettings(await this.loadData());
		this.feeds = new FeedStore({
			adapter: this.app.vault.adapter,
			dir: normalizePath(`${this.manifest.dir ?? `${this.app.vault.configDir}/plugins/${this.manifest.id}`}/${CACHE_FOLDER}`),
			userAgent: `PodcastCatalog/${this.manifest.version}`,
			// Read at request time: a feed edited in a podcast note is allowed at once.
			podcastFeeds: () => podcastFeedSet(readPodcasts(this.app, this.settings.folder)),
		});

		const addEpisode = (): void => new EpisodeModal(this).open();
		this.addRibbonIcon(RIBBON_ICON, t('command.addEpisode'), addEpisode);
		this.addCommand({ id: COMMAND_IDS.addEpisode, name: t('command.addEpisode'), icon: RIBBON_ICON, callback: addEpisode });
		this.addCommand({
			id: COMMAND_IDS.addPodcast,
			name: t('command.addPodcast'),
			icon: 'list-plus',
			callback: () => new AddPodcastModal(this).open(),
		});
		this.addCommand({
			id: COMMAND_IDS.refreshFeeds,
			name: t('command.refreshFeeds'),
			icon: 'refresh-cw',
			callback: () => void refreshFeeds(this),
		});
		this.addSettingTab(new PodcastCatalogSettingTab(this.app, this));
	}

	onunload(): void {
		this.saveSoon.run();
	}

	settingsChanged(): void {
		this.saveSoon();
	}
}
