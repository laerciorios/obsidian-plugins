import { DEFAULT_COVERS_SUBFOLDER, hasHiddenPart } from '@obsidian-plugins/covers';
import { ExtraButtonComponent, moment } from 'obsidian';
import type { App, SettingDefinitionItem, SettingGroupItem } from 'obsidian';
import { CLS, DEFAULT_CACHE_MINUTES, DEFAULT_EPISODE_TEMPLATE, DEFAULT_FOLDER, DEFAULT_PODCAST_TEMPLATE, DEFAULT_WINDOW_DAYS, MAX_CACHE_MINUTES, MAX_WINDOW_DAYS, PODCAST_STATUSES } from '../constants';
import { allItems } from '../feeds/cache';
import { describeFailure } from '../feeds/errors';
import type { FeedStore } from '../feeds/feed-store';
import { isHttps } from '../feeds/http';
import { t } from '../i18n';
import type { Podcast, PodcastCatalogSettings } from '../types';
import type { ControlKey } from './bindings';

/** What the definitions need from the settings tab. */
export interface DefinitionContext {
	app: App;
	settings: PodcastCatalogSettings;
	feeds: FeedStore;
	/** The podcasts found in the folder, read when the tab renders. */
	podcasts: readonly Podcast[];
	openNote(path: string): void;
	/** Read the podcast list (and the feed caches) again and redraw. */
	reload(): void;
	/** The list was drawn. */
	shown(): void;
}

/** Status label: the known values translated, anything else as written. */
function statusLabel(status: string): string {
	const known = PODCAST_STATUSES.find((value) => value === status);
	return known ? t(`status.${known}`) : status || t('settings.podcasts.noStatus');
}

/** "ok", "no feed", "http", "error in the last read: …" or "not read yet". */
export function feedState(podcast: Podcast, feeds: FeedStore): { text: string; ok: boolean } {
	if (!podcast.feedUrl) return { text: t('settings.podcasts.noFeed'), ok: false };
	if (!isHttps(podcast.feedUrl)) return { text: t('settings.podcasts.insecure'), ok: false };
	const record = feeds.get(podcast.feedUrl);
	if (record?.error) return { text: t('settings.podcasts.error', { reason: describeFailure(record.error) }), ok: false };
	if (!record || record.fetchedAt === 0) return { text: t('settings.podcasts.notRead'), ok: true };
	return { text: t('settings.podcasts.ok'), ok: true };
}

function podcastRow(context: DefinitionContext, podcast: Podcast): SettingGroupItem<ControlKey> {
	const record = context.feeds.get(podcast.feedUrl);
	const count = record ? allItems(record).length : 0;
	const parts = [statusLabel(podcast.status)];
	const state = feedState(podcast, context.feeds);
	parts.push(state.text);
	if (record && record.fetchedAt > 0) {
		parts.push(t(count === 1 ? 'settings.podcasts.episodesOne' : 'settings.podcasts.episodes', { count }));
		parts.push(t('settings.podcasts.updated', { date: moment(record.fetchedAt).format('YYYY-MM-DD HH:mm') }));
	}
	return {
		name: podcast.title,
		desc: parts.join(' · '),
		aliases: podcast.aliases,
		render: (setting) => {
			setting.setName(podcast.title).setDesc(parts.join(' · '));
			setting.descEl.toggleClass(CLS.feedBad, !state.ok);
			new ExtraButtonComponent(setting.controlEl)
				.setIcon('file-text')
				.setTooltip(t('settings.podcasts.open'))
				.onClick(() => context.openNote(podcast.path));
		},
	};
}

export function settingDefinitions(context: DefinitionContext): SettingDefinitionItem<ControlKey>[] {
	return [
		{
			type: 'group',
			heading: t('settings.notes.heading'),
			items: [
				{
					name: t('settings.folder.name'),
					desc: t('settings.folder.desc'),
					control: { type: 'folder', key: 'folder', placeholder: DEFAULT_FOLDER },
				},
				{
					name: t('settings.episodeTemplate.name'),
					desc: t('settings.episodeTemplate.desc'),
					control: { type: 'text', key: 'episodeTemplate', placeholder: DEFAULT_EPISODE_TEMPLATE },
				},
				{
					name: t('settings.podcastTemplate.name'),
					desc: t('settings.podcastTemplate.desc'),
					control: { type: 'text', key: 'podcastTemplate', placeholder: DEFAULT_PODCAST_TEMPLATE },
				},
				{
					name: t('settings.openAfterCreate.name'),
					desc: t('settings.openAfterCreate.desc'),
					control: { type: 'toggle', key: 'openAfterCreate' },
				},
			],
		},
		{
			type: 'group',
			heading: t('settings.covers.heading'),
			items: [
				{
					name: t('settings.downloadCovers.name'),
					desc: t('settings.downloadCovers.desc'),
					control: { type: 'toggle', key: 'downloadCovers' },
				},
				{
					name: t('settings.coversFolder.name'),
					desc: t('settings.coversFolder.desc'),
					control: {
						type: 'text',
						key: 'coversFolder',
						placeholder: DEFAULT_COVERS_SUBFOLDER,
						validate: (value: string) => (hasHiddenPart(value) ? t('settings.coversFolder.hidden') : undefined),
					},
				},
			],
		},
		{
			type: 'group',
			heading: t('settings.feeds.heading'),
			items: [
				{
					name: t('settings.windowDays.name'),
					desc: t('settings.windowDays.desc'),
					control: { type: 'number', key: 'windowDays', min: 1, max: MAX_WINDOW_DAYS, step: 1, placeholder: String(DEFAULT_WINDOW_DAYS) },
				},
				{
					name: t('settings.cacheMinutes.name'),
					desc: t('settings.cacheMinutes.desc'),
					control: { type: 'number', key: 'cacheMinutes', min: 0, max: MAX_CACHE_MINUTES, step: 1, placeholder: String(DEFAULT_CACHE_MINUTES) },
				},
			],
		},
		{
			type: 'list',
			heading: t('settings.podcasts.heading'),
			emptyState: t('settings.podcasts.empty', { folder: context.settings.folder }),
			extraButtons: [
				(button) =>
					button
						.setIcon('refresh-cw')
						.setTooltip(t('settings.podcasts.reload'))
						.onClick(() => context.reload()),
			],
			items: [
				// Lists have no description: a row with only a description stands in, and tells the tab it is on screen.
				{
					name: '',
					searchable: false,
					render: (setting) => {
						setting.setDesc(t('settings.podcasts.desc'));
						context.shown();
					},
				},
				...context.podcasts.map((podcast) => podcastRow(context, podcast)),
			],
		},
	];
}
