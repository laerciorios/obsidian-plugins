import { PluginSettingTab } from 'obsidian';
import type { App, Plugin, SettingDefinitionItem } from 'obsidian';
import { isHexColor } from '../color';
import { HEIGHT, ICON } from '../constants';
import { t } from '../i18n';
import { CHART_TYPES, COLOR_NAMES, YEAR_LABELS } from '../types';
import { defaultSettings, normalizeSettings } from './settings';
import type { ChartSettings } from './settings';

export interface SettingsHost {
	settings: ChartSettings;
	/** Save soon and redraw the open views. */
	settingsChanged(): void;
}

const KEYS: readonly (keyof ChartSettings)[] = ['chartType', 'color', 'customColor', 'height', 'showValues', 'showGrid', 'yearLabels'];

function isKey(key: string): key is keyof ChartSettings {
	return (KEYS as readonly string[]).includes(key);
}

function labels<T extends string>(values: readonly T[], label: (value: T) => string): Record<string, string> {
	return Object.fromEntries(values.map((value) => [value, label(value)]));
}

/** Declarative settings (Obsidian 1.13+): only the defaults of the views. */
export class ChartSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		plugin: Plugin,
		private readonly host: SettingsHost,
	) {
		super(app, plugin);
		this.icon = ICON;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const defaults = defaultSettings();
		return [
			{
				type: 'group',
				heading: t('settings.defaults.heading'),
				items: [
					{ name: t('settings.defaults.about'), desc: t('settings.defaults.desc'), searchable: false },
					{
						name: t('settings.chartType.name'),
						desc: t('settings.chartType.desc'),
						control: {
							type: 'dropdown',
							key: 'chartType',
							defaultValue: defaults.chartType,
							options: labels(CHART_TYPES, (value) => t(`option.chartType.${value}`)),
						},
					},
					{
						name: t('settings.color.name'),
						desc: t('settings.color.desc'),
						control: { type: 'dropdown', key: 'color', defaultValue: defaults.color, options: labels(COLOR_NAMES, (value) => t(`color.${value}`)) },
					},
					{
						name: t('settings.customColor.name'),
						desc: t('settings.customColor.desc'),
						visible: () => this.host.settings.color === 'custom',
						control: { type: 'color', key: 'customColor' },
					},
					{
						name: t('settings.height.name'),
						desc: t('settings.height.desc'),
						control: { type: 'slider', key: 'height', defaultValue: defaults.height, min: HEIGHT.min, max: HEIGHT.max, step: HEIGHT.step },
					},
					{
						name: t('settings.showValues.name'),
						desc: t('settings.showValues.desc'),
						control: { type: 'toggle', key: 'showValues', defaultValue: defaults.showValues },
					},
					{
						name: t('settings.showGrid.name'),
						desc: t('settings.showGrid.desc'),
						control: { type: 'toggle', key: 'showGrid', defaultValue: defaults.showGrid },
					},
					{
						name: t('settings.yearLabels.name'),
						desc: t('settings.yearLabels.desc'),
						control: {
							type: 'dropdown',
							key: 'yearLabels',
							defaultValue: defaults.yearLabels,
							options: labels(YEAR_LABELS, (value) => t(`option.yearLabels.${value}`)),
						},
					},
					{
						name: t('settings.reset.name'),
						desc: t('settings.reset.desc'),
						action: () => {
							this.host.settings = defaultSettings();
							this.host.settingsChanged();
							this.update();
						},
					},
				],
			},
		];
	}

	getControlValue(key: string): unknown {
		return isKey(key) ? this.host.settings[key] : undefined;
	}

	/** Invalid values are ignored; the stored settings stay valid. */
	setControlValue(key: string, value: unknown): void {
		if (!isKey(key)) return;
		if (key === 'customColor' && !(typeof value === 'string' && isHexColor(value))) return;
		this.host.settings = normalizeSettings({ ...this.host.settings, [key]: value });
		this.host.settingsChanged();
		// The custom color row only shows with the "custom" color.
		if (key === 'color') this.refreshDomState();
	}
}
