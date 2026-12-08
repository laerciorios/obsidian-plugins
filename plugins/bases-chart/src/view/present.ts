import { moment } from 'obsidian';
import { TOOLTIP_MAX_NOTES } from '../constants';
import type { CountResult, NoteRef, Period, PeriodNote } from '../count';
import { locale, t } from '../i18n';
import { yearText } from '../render/labels';
import type { ChartModel } from '../render/model';
import type { TipContent } from '../render/tooltip';
import type { ChartConfig } from './config';

/** Numbers in the app language: 1,234 or 1.234, at most two decimals. */
export function numberFormat(): (value: number) => string {
	const format = new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 });
	return (value) => format.format(value);
}

/** "2026" or "maio de 2026". */
function periodName(period: Period): string {
	if (period.month === null) return String(period.year);
	const months = moment.months();
	return t('period.month', { month: months[period.month - 1] ?? String(period.month), year: period.year });
}

function noteLine(note: PeriodNote, sum: boolean, format: (value: number) => string): string {
	if (sum) {
		const value = format(note.value);
		return note.times > 1 ? t('tooltip.noteValueTimes', { title: note.title, value, count: note.times }) : t('tooltip.noteValue', { title: note.title, value });
	}
	return note.times > 1 ? t('tooltip.noteTimes', { title: note.title, count: note.times }) : t('tooltip.note', { title: note.title });
}

function cut(lines: string[]): { lines: string[]; more: string | null } {
	if (lines.length <= TOOLTIP_MAX_NOTES) return { lines, more: null };
	return { lines: lines.slice(0, TOOLTIP_MAX_NOTES), more: t('tooltip.more', { count: lines.length - TOOLTIP_MAX_NOTES }) };
}

/** Tooltip of each period: its name, total and notes (each once, with the repeats). */
export function periodTips(periods: readonly Period[], cfg: ChartConfig, format: (value: number) => string): TipContent[] {
	const sum = cfg.measure === 'sum';
	return periods.map((period) => ({
		title: periodName(period),
		total: t('tooltip.total', { value: format(period.value) }),
		...cut(period.notes.map((note) => noteLine(note, sum, format))),
	}));
}

/** Tooltip of a footer item: the titles of the notes it counts. */
export function listTip(title: string, notes: readonly NoteRef[]): TipContent {
	return { title, total: null, ...cut(notes.map((note) => note.title)) };
}

export function chartModel(result: CountResult, cfg: ChartConfig, width: number, format: (value: number) => string): ChartModel {
	const periods = result.periods;
	const isYear = cfg.period === 'year';
	const monthsShort = moment.monthsShort();
	const full = periods.map((period) => (period.month === null ? yearText(period.year, 'full') : (monthsShort[period.month - 1] ?? String(period.month))));
	const short = isYear ? periods.map((period) => yearText(period.year, 'short')) : null;
	return {
		type: cfg.chartType,
		width,
		height: cfg.height,
		values: periods.map((period) => period.value),
		labels: { full, short },
		yearLabels: isYear ? cfg.yearLabels : 'full',
		showValues: cfg.showValues,
		showGrid: cfg.showGrid,
		// Counting, or summing whole numbers (pages): whole steps on the axis.
		integer: cfg.measure === 'count' || periods.every((period) => Number.isInteger(period.value)),
		goal: cfg.goal,
		title: cfg.title,
		periodTitle: cfg.xAxisTitle,
		valueTitle: cfg.yAxisTitle,
		format,
		goalLabel: (value) => t('chart.goal', { value }),
		ariaLabel: cfg.title || t('chart.ariaLabel', { count: periods.length }),
	};
}

/** The shown range for the "no notes in ..." message: "2026" or "2015-2017". */
export function rangeText(result: CountResult): string {
	const range = result.range;
	if (!range) return '';
	return range.from === range.to ? String(range.from) : `${range.from}-${range.to}`;
}
