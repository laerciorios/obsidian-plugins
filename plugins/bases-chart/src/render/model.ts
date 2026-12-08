import type { ChartType, YearLabels } from '../types';

/** What the renderers draw: plain data, already translated and formatted. */
export interface ChartModel {
	type: ChartType;
	/** Pixels: the container width and the height option. */
	width: number;
	height: number;
	values: number[];
	/** Period labels: full ("2013", "jan") and short ("'13"; null for months). */
	labels: { full: string[]; short: string[] | null };
	/** `full` for months, which have no short form. */
	yearLabels: YearLabels;
	showValues: boolean;
	showGrid: boolean;
	/** Counting: whole steps on the value axis. */
	integer: boolean;
	goal: number | null;
	title: string;
	/** Title of the period axis (X; on the left for horizontal bars). */
	periodTitle: string;
	/** Title of the value axis (Y; at the bottom for horizontal bars). */
	valueTitle: string;
	format: (value: number) => string;
	goalLabel: (value: string) => string;
	ariaLabel: string;
}

/** Font size and text width of the chart text, measured in the app. */
export interface Metrics {
	fontSize: number;
	measure: (text: string) => number;
}

export const PAD = 8;
export const GAP = 6;

export const lineHeight = (metrics: Metrics): number => metrics.fontSize * 1.3;

export const widest = (texts: readonly string[], metrics: Metrics): number => Math.max(0, ...texts.map((text) => metrics.measure(text)));

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
