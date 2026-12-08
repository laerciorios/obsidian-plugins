import { Notice, Plugin, debounce } from 'obsidian';
import { ICON, SAVE_DEBOUNCE_MS, VIEW_TYPE } from './constants';
import { t } from './i18n';
import { defaultSettings, normalizeSettings } from './settings/settings';
import type { ChartSettings } from './settings/settings';
import { ChartSettingTab } from './settings/settings-tab';
import { ChartView } from './view/chart-view';
import type { ChartHost, RefreshableView } from './view/chart-view';
import { getViewOptions } from './view/options';

export default class BasesChartPlugin extends Plugin implements ChartHost {
	settings: ChartSettings = defaultSettings();
	/** Open chart views, redrawn when the settings change. */
	readonly views = new Set<RefreshableView>();
	private readonly saveSoon = debounce(() => void this.saveData(this.settings), SAVE_DEBOUNCE_MS, true);

	async onload(): Promise<void> {
		this.settings = normalizeSettings(await this.loadData());
		this.register(() => this.saveSoon.run());
		// Disabling the plugin does not close the views Bases has open.
		this.register(() => {
			for (const view of [...this.views]) view.unload();
		});
		this.addSettingTab(new ChartSettingTab(this.app, this, this));

		const registered = this.registerBasesView(VIEW_TYPE, {
			name: t('view.name'),
			icon: ICON,
			factory: (controller, containerEl) => new ChartView(controller, containerEl, this),
			options: (config) => getViewOptions(this, config),
		});
		if (!registered) new Notice(t('notice.basesDisabled'));
	}

	/** Called by the settings tab after every edit. */
	settingsChanged(): void {
		this.saveSoon();
		this.refreshViews();
	}

	/** data.json changed on disk (sync). */
	async onExternalSettingsChange(): Promise<void> {
		this.settings = normalizeSettings(await this.loadData());
		this.refreshViews();
	}

	private refreshViews(): void {
		for (const view of this.views) view.refresh();
	}
}
