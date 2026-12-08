import type { YearLabels } from '../types';

/** Pure code, tested in test/labels.test.ts. */

/** "2013" or "'13". */
export function yearText(year: number, mode: 'full' | 'short'): string {
	return mode === 'full' ? String(year) : `'${String(year).slice(-2)}`;
}

export interface LabelPlan {
	texts: string[];
	/** Drawn vertically: not even the shortest form fits its slot. */
	rotate: boolean;
}

export interface LabelInput {
	/** "2013" or "jan". */
	full: string[];
	/** "'13", or null when there is no short form (months). */
	short: string[] | null;
	setting: YearLabels;
	/** Width of one period on the axis, in pixels. */
	slot: number;
	measure: (text: string) => number;
	/** Room kept between two labels. */
	gap: number;
}

/**
 * Labels of the period axis: every period keeps its label. `auto` uses the
 * full form when it fits and the short one otherwise; when even that does
 * not fit, the labels turn vertical instead of skipping any.
 */
export function planLabels(input: LabelInput): LabelPlan {
	const short = input.short ?? input.full;
	const candidates = input.setting === 'full' ? [input.full] : input.setting === 'short' ? [short] : [input.full, short];
	for (const texts of candidates) {
		const widest = Math.max(0, ...texts.map((text) => input.measure(text)));
		if (widest + input.gap <= input.slot) return { texts, rotate: false };
	}
	return { texts: candidates[candidates.length - 1] ?? input.full, rotate: true };
}
