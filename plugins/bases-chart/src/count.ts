import type { Measure, PeriodKind } from './types';

/**
 * Counting notes by date: pure code, no app APIs (tested in test/count.test.ts).
 *
 * A note has a single date and a list of dates (a book read again keeps the
 * earlier readings in the list). Every distinct day counts once, in its own
 * period. Only the day matters: a time is dropped, without any time zone
 * conversion, so "2026-05-13T23:30" is May 2026 everywhere.
 */

/** A calendar day as written in the note. */
export interface Day {
	year: number;
	/** 1-12. */
	month: number;
	day: number;
}

/** One note of the view, with the raw values of the chosen properties. */
export interface NoteInput {
	path: string;
	title: string;
	/** The single date: a string, a Date, or anything else (ignored). */
	date: unknown;
	/** The list of dates: a list, a single date, or anything else (ignored). */
	dates: unknown;
	/** Sum mode: the value of the summed property. */
	amount?: unknown;
}

export interface NoteRef {
	path: string;
	title: string;
}

/** A note inside one period. */
export interface PeriodNote extends NoteRef {
	/** Dates of the note in this period (2 = read twice in the same year). */
	times: number;
	/** What the note adds to the period: `times` when counting, `times * amount` when summing. */
	value: number;
}

export interface Period {
	/** "2026" in year mode, "2026-05" in month mode. */
	key: string;
	year: number;
	/** 1-12 in month mode, null in year mode. */
	month: number | null;
	value: number;
	/** In date order, each note once. */
	notes: PeriodNote[];
}

export interface CountOptions {
	measure: Measure;
	period: PeriodKind;
	/** Month mode: the year whose 12 months are shown. */
	year: number;
	/** Year mode: first and last year; null = first or last year with data. */
	fromYear: number | null;
	toYear: number | null;
	/** Periods without data appear as 0 (true) or are left out (false). */
	showEmpty: boolean;
	/** Year mode: at most this many years, the last ones. */
	maxYears: number;
}

export interface CountResult {
	periods: Period[];
	/** Notes without any valid date: left out, listed in the footer. */
	undated: NoteRef[];
	/** Sum mode: notes in the chart whose value is empty or not a number (counted as 0). */
	missingAmount: NoteRef[];
	/** Notes with at least one valid date, in any period. */
	datedCount: number;
	/** Year mode: years in the full range when it was cut to `maxYears`, else null. */
	cutYears: number | null;
	/** First and last year on the axis (the same year in month mode); null without dated notes. */
	range: { from: number; to: number } | null;
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})(?=$|[T\s])/;

const pad = (n: number): string => String(n).padStart(2, '0');

export const dayKey = (day: Day): string => `${day.year}-${pad(day.month)}-${pad(day.day)}`;

function daysInMonth(year: number, month: number): number {
	return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** "2026-05-13", "2026-05-13T23:30" or "2026-05-13 23:30" → the day; anything else → null. */
export function parseDay(value: unknown): Day | null {
	if (value instanceof Date) {
		if (Number.isNaN(value.getTime())) return null;
		// YAML timestamps without a zone are UTC: the UTC parts are the day as written.
		return { year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate() };
	}
	if (typeof value !== 'string') return null;
	const match = ISO_DAY.exec(value.trim());
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
	return { year, month, day };
}

/** Valid days of a raw value: a single date or a (nested) list of dates. */
function daysIn(value: unknown, into: Day[]): void {
	if (Array.isArray(value)) {
		for (const item of value) daysIn(item, into);
		return;
	}
	const day = parseDay(value);
	if (day) into.push(day);
}

/** The list of dates plus the single date, each day once, in date order. */
export function noteDays(note: Pick<NoteInput, 'date' | 'dates'>): Day[] {
	const all: Day[] = [];
	daysIn(note.dates, all);
	daysIn(note.date, all);
	const unique = new Map<string, Day>();
	for (const day of all) unique.set(dayKey(day), day);
	return [...unique.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, day]) => day);
}

/** A number, or a text that is one ("300", " 1.5 "); anything else → null. */
export function parseAmount(value: unknown): number | null {
	if (typeof value === 'number') return Number.isFinite(value) ? value : null;
	if (typeof value !== 'string' || value.trim() === '') return null;
	const number = Number(value.trim());
	return Number.isFinite(number) ? number : null;
}

interface Dated {
	ref: NoteRef;
	days: Day[];
	amount: number;
	amountMissing: boolean;
}

interface Bucket {
	year: number;
	month: number | null;
	value: number;
	/** By path, with the first day of the note in this period (for the date order). */
	notes: Map<string, { note: PeriodNote; first: string }>;
}

/** First and last year shown in year mode. */
function yearRange(dated: Dated[], options: CountOptions): { from: number; to: number; cut: number | null } {
	let dataMin = Infinity;
	let dataMax = -Infinity;
	for (const note of dated) {
		for (const day of note.days) {
			dataMin = Math.min(dataMin, day.year);
			dataMax = Math.max(dataMax, day.year);
		}
	}
	let from = options.fromYear ?? dataMin;
	let to = options.toYear ?? dataMax;
	// Only one end set: the other one still covers the data, and never crosses it.
	if (options.fromYear !== null && options.toYear === null) to = Math.max(to, from);
	if (options.toYear !== null && options.fromYear === null) from = Math.min(from, to);
	if (from > to) [from, to] = [to, from];
	const years = to - from + 1;
	if (years > options.maxYears) return { from: to - options.maxYears + 1, to, cut: years };
	return { from, to, cut: null };
}

function periodKey(year: number, month: number | null): string {
	return month === null ? String(year) : `${year}-${pad(month)}`;
}

/** Count (or sum) the notes per year or per month. */
export function countNotes(notes: readonly NoteInput[], options: CountOptions): CountResult {
	const undated: NoteRef[] = [];
	const dated: Dated[] = [];
	for (const note of notes) {
		const ref = { path: note.path, title: note.title };
		const days = noteDays(note);
		if (days.length === 0) {
			undated.push(ref);
			continue;
		}
		const amount = options.measure === 'sum' ? parseAmount(note.amount) : 1;
		dated.push({ ref, days, amount: amount ?? 0, amountMissing: amount === null });
	}

	const result: CountResult = { periods: [], undated, missingAmount: [], datedCount: dated.length, cutYears: null, range: null };
	if (dated.length === 0) return result;

	// The periods on the axis, in order.
	const keys: { year: number; month: number | null }[] = [];
	if (options.period === 'year') {
		const range = yearRange(dated, options);
		result.cutYears = range.cut;
		result.range = { from: range.from, to: range.to };
		for (let year = range.from; year <= range.to; year++) keys.push({ year, month: null });
	} else {
		result.range = { from: options.year, to: options.year };
		for (let month = 1; month <= 12; month++) keys.push({ year: options.year, month });
	}
	const buckets = new Map<string, Bucket>();
	for (const { year, month } of keys) buckets.set(periodKey(year, month), { year, month, value: 0, notes: new Map() });

	const missing = new Map<string, NoteRef>();
	for (const note of dated) {
		for (const day of note.days) {
			const bucket = buckets.get(periodKey(day.year, options.period === 'year' ? null : day.month));
			if (!bucket) continue;
			bucket.value += note.amount;
			const entry = bucket.notes.get(note.ref.path);
			if (entry) {
				// Days come in date order: the first one stays.
				entry.note.times += 1;
				entry.note.value += note.amount;
			} else {
				bucket.notes.set(note.ref.path, { note: { ...note.ref, times: 1, value: note.amount }, first: dayKey(day) });
			}
			if (note.amountMissing) missing.set(note.ref.path, note.ref);
		}
	}
	result.missingAmount = [...missing.values()];

	for (const [key, bucket] of buckets) {
		if (!options.showEmpty && bucket.notes.size === 0) continue;
		const inOrder = [...bucket.notes.values()].sort((a, b) => a.first.localeCompare(b.first) || a.note.title.localeCompare(b.note.title));
		result.periods.push({ key, year: bucket.year, month: bucket.month, value: bucket.value, notes: inOrder.map((item) => item.note) });
	}
	return result;
}
