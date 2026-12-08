import { HEIGHT } from '../constants';
import { isHexColor } from '../color';
import { CHART_TYPES, COLOR_NAMES, YEAR_LABELS, oneOf } from '../types';
import type { ChartType, ColorName, YearLabels } from '../types';

/**
 * Defaults of the appearance options. A view uses what is saved in it; every
 * option it never chose comes from here, so changing a default changes those views.
 */
export interface ChartSettings {
	chartType: ChartType;
	color: ColorName;
	/** `#RRGGBB`, used when `color` is `custom` ('' = not chosen). */
	customColor: string;
	height: number;
	showValues: boolean;
	showGrid: boolean;
	yearLabels: YearLabels;
}

export function defaultSettings(): ChartSettings {
	return {
		chartType: 'bar',
		color: 'accent',
		customColor: '',
		height: 280,
		showValues: true,
		showGrid: true,
		yearLabels: 'auto',
	};
}

/** A height in the slider range, on its steps; anything else → null. */
export function normalizeHeight(value: unknown): number | null {
	if (typeof value !== 'number' || !Number.isFinite(value)) return null;
	const stepped = HEIGHT.min + Math.round((value - HEIGHT.min) / HEIGHT.step) * HEIGHT.step;
	return Math.min(HEIGHT.max, Math.max(HEIGHT.min, stepped));
}

/** data.json as saved, edited by hand or from an older version → valid settings. */
export function normalizeSettings(raw: unknown): ChartSettings {
	const defaults = defaultSettings();
	if (!raw || typeof raw !== 'object') return defaults;
	const data = raw as Record<string, unknown>;
	const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);
	const custom = typeof data.customColor === 'string' && isHexColor(data.customColor) ? data.customColor.trim().toLowerCase() : '';
	return {
		chartType: oneOf(data.chartType, CHART_TYPES, defaults.chartType),
		color: oneOf(data.color, COLOR_NAMES, defaults.color),
		customColor: custom,
		height: normalizeHeight(data.height) ?? defaults.height,
		showValues: bool(data.showValues, defaults.showValues),
		showGrid: bool(data.showGrid, defaults.showGrid),
		yearLabels: oneOf(data.yearLabels, YEAR_LABELS, defaults.yearLabels),
	};
}
