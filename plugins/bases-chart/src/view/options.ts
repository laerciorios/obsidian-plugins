import type { BasesAllOptions, BasesViewConfig } from 'obsidian';
import { DEFAULTS, HEIGHT, OPTION } from '../constants';
import { t } from '../i18n';
import type { ChartSettings } from '../settings/settings';
import { CHART_TYPES, COLOR_NAMES, MEASURES, PERIODS, YEAR_LABELS, oneOf } from '../types';
import type { ColorName, Measure, PeriodKind } from '../types';

export interface OptionsHost {
	settings: ChartSettings;
}

/** "note.finished" → "finished": shown when the option is cleared (the default applies again). */
const propertyName = (id: string): string => id.replace(/^note\./, '');

/** Translated labels of stored values (the keys are data and stay in English). */
function labels<T extends string>(values: readonly T[], label: (value: T) => string): Record<string, string> {
	return Object.fromEntries(values.map((value) => [value, label(value)]));
}

export const measureOf = (config: BasesViewConfig): Measure => oneOf(config.get(OPTION.measure), MEASURES, 'count');
/**
 * Count the list of dates (repeats such as rereadings)? On unless turned off.
 * A toggle, because Bases deletes a cleared property option from the .base
 * file, so an empty "List of dates" would fall back to its default.
 */
export const usesDateList = (config: BasesViewConfig): boolean => {
	const value = config.get(OPTION.useDateList);
	return typeof value === 'boolean' ? value : DEFAULTS.useDateList;
};
export const periodOf = (config: BasesViewConfig): PeriodKind => oneOf(config.get(OPTION.period), PERIODS, 'year');
export const colorOf = (config: BasesViewConfig, settings: ChartSettings): ColorName => oneOf(config.get(OPTION.color), COLOR_NAMES, settings.color);

/**
 * The options of the view menu, in collapsible groups; Bases saves them in the
 * .base file. Defaults shown in the menu are the plugin settings, so a view
 * that never chose an option follows the settings.
 */
export function getViewOptions(host: OptionsHost, config: BasesViewConfig): BasesAllOptions[] {
	const settings = host.settings;
	const isSum = (): boolean => measureOf(config) === 'sum';
	const isMonth = (): boolean => periodOf(config) === 'month';

	return [
		{
			type: 'group',
			displayName: t('option.group.data'),
			items: [
				{
					type: 'property',
					key: OPTION.dateProperty,
					displayName: t('option.dateProperty'),
					default: DEFAULTS.dateProperty,
					placeholder: propertyName(DEFAULTS.dateProperty),
				},
				{ type: 'toggle', key: OPTION.useDateList, displayName: t('option.useDateList'), default: DEFAULTS.useDateList },
				{
					type: 'property',
					key: OPTION.dateListProperty,
					displayName: t('option.dateListProperty'),
					default: DEFAULTS.dateListProperty,
					placeholder: propertyName(DEFAULTS.dateListProperty),
					shouldHide: () => !usesDateList(config),
				},
				{
					type: 'dropdown',
					key: OPTION.measure,
					displayName: t('option.measure'),
					default: 'count',
					options: labels(MEASURES, (value) => t(`option.measure.${value}`)),
				},
				{
					type: 'property',
					key: OPTION.sumProperty,
					displayName: t('option.sumProperty'),
					placeholder: t('option.sumProperty.placeholder'),
					shouldHide: () => !isSum(),
				},
				{
					type: 'dropdown',
					key: OPTION.period,
					displayName: t('option.period'),
					default: 'year',
					options: labels(PERIODS, (value) => t(`option.period.${value}`)),
				},
				{ type: 'formula', key: OPTION.year, displayName: t('option.year'), placeholder: 'today().year', shouldHide: () => !isMonth() },
				{
					type: 'formula',
					key: OPTION.fromYear,
					displayName: t('option.fromYear'),
					placeholder: t('option.fromYear.placeholder'),
					shouldHide: isMonth,
				},
				{ type: 'formula', key: OPTION.toYear, displayName: t('option.toYear'), placeholder: t('option.toYear.placeholder'), shouldHide: isMonth },
				{ type: 'toggle', key: OPTION.showEmpty, displayName: t('option.showEmpty'), default: DEFAULTS.showEmpty },
			],
		},
		{
			type: 'group',
			displayName: t('option.group.appearance'),
			items: [
				{
					type: 'dropdown',
					key: OPTION.chartType,
					displayName: t('option.chartType'),
					default: settings.chartType,
					options: labels(CHART_TYPES, (value) => t(`option.chartType.${value}`)),
				},
				{
					type: 'dropdown',
					key: OPTION.color,
					displayName: t('option.color'),
					default: settings.color,
					options: labels(COLOR_NAMES, (value) => t(`color.${value}`)),
				},
				{
					type: 'text',
					key: OPTION.customColor,
					displayName: t('option.customColor'),
					default: settings.customColor,
					placeholder: '#RRGGBB',
					shouldHide: () => colorOf(config, settings) !== 'custom',
				},
				{
					type: 'slider',
					key: OPTION.height,
					displayName: t('option.height'),
					default: settings.height,
					min: HEIGHT.min,
					max: HEIGHT.max,
					step: HEIGHT.step,
				},
				{ type: 'toggle', key: OPTION.showValues, displayName: t('option.showValues'), default: settings.showValues },
				{ type: 'toggle', key: OPTION.showGrid, displayName: t('option.showGrid'), default: settings.showGrid },
				{
					type: 'dropdown',
					key: OPTION.yearLabels,
					displayName: t('option.yearLabels'),
					default: settings.yearLabels,
					options: labels(YEAR_LABELS, (value) => t(`option.yearLabels.${value}`)),
					shouldHide: isMonth,
				},
			],
		},
		{
			type: 'group',
			displayName: t('option.group.texts'),
			items: [
				{ type: 'text', key: OPTION.title, displayName: t('option.title') },
				{ type: 'text', key: OPTION.xAxisTitle, displayName: t('option.xAxisTitle') },
				{ type: 'text', key: OPTION.yAxisTitle, displayName: t('option.yAxisTitle') },
			],
		},
		{
			type: 'group',
			displayName: t('option.group.goal'),
			items: [{ type: 'formula', key: OPTION.goal, displayName: t('option.goal'), placeholder: t('option.goal.placeholder') }],
		},
	];
}
