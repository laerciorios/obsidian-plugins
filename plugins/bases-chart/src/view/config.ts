import type { BasesPropertyId, BasesView, BasesViewConfig, Value } from 'obsidian';
import { resolveColor } from '../color';
import { DEFAULTS, OPTION } from '../constants';
import { t } from '../i18n';
import type { ChartSettings } from '../settings/settings';
import { normalizeHeight } from '../settings/settings';
import { CHART_TYPES, YEAR_LABELS, oneOf } from '../types';
import type { ChartType, Measure, PeriodKind, YearLabels } from '../types';
import { parseNumber, parseYear } from '../values';
import { colorOf, measureOf, periodOf, usesDateList } from './options';

/** Everything the view needs, read from the view options and the plugin settings. */
export interface ChartConfig {
	dateProperty: BasesPropertyId;
	dateListProperty: BasesPropertyId | null;
	measure: Measure;
	sumProperty: BasesPropertyId | null;
	period: PeriodKind;
	/** Month mode: the year shown. */
	year: number;
	fromYear: number | null;
	toYear: number | null;
	showEmpty: boolean;
	chartType: ChartType;
	/** CSS color of the series. */
	color: string;
	height: number;
	showValues: boolean;
	showGrid: boolean;
	yearLabels: YearLabels;
	title: string;
	xAxisTitle: string;
	yAxisTitle: string;
	goal: number | null;
	/** Discreet notes above the chart (invalid color, invalid goal...). */
	hints: string[];
	/** Shown instead of the chart: the options do not allow drawing it. */
	blocker: string | null;
}

/** Text of a formula result; ErrorValue and NullValue included. */
function valueText(value: Value | null | undefined): string | null {
	return value ? value.toString() : null;
}

function readString(config: BasesViewConfig, key: string, fallback: string): string {
	const value = config.get(key);
	return typeof value === 'string' ? value.trim() : fallback;
}

function readBoolean(config: BasesViewConfig, key: string, fallback: boolean): boolean {
	const value = config.get(key);
	return typeof value === 'boolean' ? value : fallback;
}

/** A property option; not chosen (or cleared, which deletes the key) → the default. */
function readProperty(config: BasesViewConfig, key: string, fallback: BasesPropertyId | null): BasesPropertyId | null {
	return config.getAsPropertyId(key) ?? fallback;
}

/**
 * Read the options of a view. A value saved in the view wins; anything it
 * never chose comes from the plugin settings. Never writes to the config:
 * config.set() would trigger onDataUpdated() again.
 */
export function readChartConfig(view: BasesView, settings: ChartSettings, now: Date = new Date()): ChartConfig {
	const config = view.config;
	const hints: string[] = [];
	let blocker: string | null = null;

	const measure = measureOf(config);
	const period = periodOf(config);
	const dateProperty = readProperty(config, OPTION.dateProperty, DEFAULTS.dateProperty) ?? DEFAULTS.dateProperty;
	const dateListProperty = usesDateList(config) ? readProperty(config, OPTION.dateListProperty, DEFAULTS.dateListProperty) : null;
	const sumProperty = readProperty(config, OPTION.sumProperty, null);
	if (measure === 'sum' && !sumProperty) blocker = t('hint.noSumProperty');

	// Formulas are evaluated against the note that embeds the base (this.year).
	const formula = (key: string): string | null => valueText(config.getEvaluatedFormula(view, key));

	let year = now.getFullYear();
	let fromYear: number | null = null;
	let toYear: number | null = null;
	if (period === 'month') {
		const parsed = parseYear(formula(OPTION.year));
		if (parsed.kind === 'year') year = parsed.year;
		else if (parsed.kind === 'invalid') blocker ??= t('hint.invalidYear', { value: parsed.text });
	} else {
		const from = parseYear(formula(OPTION.fromYear));
		const to = parseYear(formula(OPTION.toYear));
		if (from.kind === 'year') fromYear = from.year;
		else if (from.kind === 'invalid') hints.push(t('hint.invalidFromYear', { value: from.text }));
		if (to.kind === 'year') toYear = to.year;
		else if (to.kind === 'invalid') hints.push(t('hint.invalidToYear', { value: to.text }));
	}

	let goal: number | null = null;
	const parsedGoal = parseNumber(formula(OPTION.goal));
	if (parsedGoal.kind === 'number') goal = parsedGoal.value;
	else if (parsedGoal.kind === 'invalid') hints.push(t('hint.invalidGoal', { value: parsedGoal.text }));

	const customColor = readString(config, OPTION.customColor, settings.customColor);
	const color = resolveColor(colorOf(config, settings), customColor);
	if (color.invalidCustom) hints.push(t('hint.invalidColor', { value: customColor || '-' }));

	return {
		dateProperty,
		dateListProperty,
		measure,
		sumProperty,
		period,
		year,
		fromYear,
		toYear,
		showEmpty: readBoolean(config, OPTION.showEmpty, DEFAULTS.showEmpty),
		chartType: oneOf(config.get(OPTION.chartType), CHART_TYPES, settings.chartType),
		color: color.css,
		height: normalizeHeight(config.get(OPTION.height)) ?? settings.height,
		showValues: readBoolean(config, OPTION.showValues, settings.showValues),
		showGrid: readBoolean(config, OPTION.showGrid, settings.showGrid),
		yearLabels: oneOf(config.get(OPTION.yearLabels), YEAR_LABELS, settings.yearLabels),
		title: readString(config, OPTION.title, ''),
		xAxisTitle: readString(config, OPTION.xAxisTitle, ''),
		yAxisTitle: readString(config, OPTION.yAxisTitle, ''),
		goal,
		hints,
		blocker,
	};
}
