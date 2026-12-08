/**
 * Values stored in the .base file and in data.json. They are data, not UI:
 * never translate or rename them.
 */
export type Measure = 'count' | 'sum';
export type PeriodKind = 'year' | 'month';
export type ChartType = 'bar' | 'bar-horizontal' | 'line';
export type YearLabels = 'auto' | 'full' | 'short';

export const MEASURES: readonly Measure[] = ['count', 'sum'];
export const PERIODS: readonly PeriodKind[] = ['year', 'month'];
export const CHART_TYPES: readonly ChartType[] = ['bar', 'bar-horizontal', 'line'];
export const YEAR_LABELS: readonly YearLabels[] = ['auto', 'full', 'short'];

/** The theme accent, the Obsidian palette (`--color-*`) or a custom `#RRGGBB`. */
export const PALETTE = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink'] as const;
export type PaletteColor = (typeof PALETTE)[number];
export type ColorName = 'accent' | PaletteColor | 'custom';
export const COLOR_NAMES: readonly ColorName[] = ['accent', ...PALETTE, 'custom'];

/** Pick a known value, or the fallback for anything else (missing, typo, other type). */
export function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
	return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}
