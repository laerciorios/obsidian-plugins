/**
 * Results of the formula options (Year, First year, Last year, Goal), already
 * turned into text by the view: pure code, tested in test/values.test.ts.
 */

export type YearResult = { kind: 'empty' } | { kind: 'year'; year: number } | { kind: 'invalid'; text: string };
export type NumberResult = { kind: 'empty' } | { kind: 'number'; value: number } | { kind: 'invalid'; text: string };

const DATE_PREFIX = /^(\d{4})-\d{2}-\d{2}/;

/** Text of a formula result; null, "null" and blank mean "not set". */
export function formulaText(text: string | null | undefined): string | null {
	if (text === null || text === undefined) return null;
	const trimmed = text.trim();
	return trimmed === '' || trimmed === 'null' ? null : trimmed;
}

/** A year from 1000 to 9999, or the year of a date (`today()`). */
export function parseYear(text: string | null | undefined): YearResult {
	const value = formulaText(text);
	if (value === null) return { kind: 'empty' };
	const date = DATE_PREFIX.exec(value);
	if (date) return { kind: 'year', year: Number(date[1]) };
	const year = Number(value);
	return Number.isInteger(year) && year >= 1000 && year <= 9999 ? { kind: 'year', year } : { kind: 'invalid', text: value };
}

/** Any finite number ("20", "12.5"). */
export function parseNumber(text: string | null | undefined): NumberResult {
	const value = formulaText(text);
	if (value === null) return { kind: 'empty' };
	const number = Number(value);
	return Number.isFinite(number) ? { kind: 'number', value: number } : { kind: 'invalid', text: value };
}
