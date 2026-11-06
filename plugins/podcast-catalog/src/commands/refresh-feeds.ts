import { Notice } from 'obsidian';
import { DROPPED_STATUS } from '../constants';
import { isHttps } from '../feeds/http';
import { t } from '../i18n';
import type { CatalogContext } from '../types';
import { isFollowed, readPodcasts } from '../vault/podcasts';

/** "Refresh feeds": every followed podcast, now, whatever the age of its cache, with a progress notice. */
export async function refreshFeeds(context: CatalogContext): Promise<void> {
	const { app, settings, feeds } = context;
	const urls = readPodcasts(app, settings.folder)
		.filter((podcast) => isFollowed(podcast, DROPPED_STATUS) && isHttps(podcast.feedUrl))
		.map((podcast) => podcast.feedUrl);
	if (urls.length === 0) {
		new Notice(t('notice.noFeeds', { folder: settings.folder }));
		return;
	}
	const notice = new Notice(t('notice.refreshing', { done: 0, total: urls.length }), 0);
	const records = await feeds.refreshMany(urls, ({ done, total }) => notice.setMessage(t('notice.refreshing', { done, total })));
	notice.hide();
	const failed = records.filter((record) => record.error !== null).length;
	const total = records.length;
	new Notice(failed > 0 ? t('notice.refreshedWithErrors', { ok: total - failed, total, failed }) : t('notice.refreshed', { total }));
}
