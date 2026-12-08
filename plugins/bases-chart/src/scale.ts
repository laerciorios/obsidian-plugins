/** The value axis: pure code, tested in test/scale.test.ts. */

export interface Scale {
	min: number;
	max: number;
	step: number;
	/** From min to max, every step. */
	ticks: number[];
}

export interface ScaleOptions {
	/** Counting: whole steps only (1, 2, 5, 10...). */
	integer: boolean;
	/** Roughly how many steps fit (depends on the plot size). */
	targetSteps: number;
	/** Values that must fit besides the data, such as the goal line. */
	include?: readonly number[];
}

/** Smallest of 1, 2, 5 × 10^n that is at least `raw`. */
function niceStep(raw: number, integer: boolean): number {
	const magnitude = 10 ** Math.floor(Math.log10(raw));
	for (const factor of [1, 2, 5, 10]) {
		const step = factor * magnitude;
		if (step >= raw - 1e-9) return integer ? Math.max(1, Math.round(step)) : step;
	}
	return integer ? Math.max(1, Math.round(10 * magnitude)) : 10 * magnitude;
}

/** Rounds away the float noise of repeated additions (0.1 + 0.2). */
const clean = (value: number): number => Number(value.toPrecision(12));

/**
 * A scale from 0 (or below, for negative sums) to a round top: 24 with about
 * five steps becomes 0, 5 ... 25. The goal and other `include` values stretch it.
 */
export function niceScale(values: readonly number[], options: ScaleOptions): Scale {
	const all = [...values, ...(options.include ?? [])].filter((value) => Number.isFinite(value));
	let low = Math.min(0, ...all);
	let high = Math.max(0, ...all);
	if (high === low) high = low + 1;
	const step = niceStep((high - low) / Math.max(1, options.targetSteps), options.integer);
	low = clean(Math.floor(low / step + 1e-9) * step);
	high = clean(Math.ceil(high / step - 1e-9) * step);
	const ticks: number[] = [];
	for (let index = 0; ; index++) {
		const tick = clean(low + index * step);
		if (tick > high + step / 2) break;
		ticks.push(tick);
	}
	return { min: low, max: high, step, ticks };
}
