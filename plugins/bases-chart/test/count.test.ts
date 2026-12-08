import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { countNotes, noteDays, parseAmount, parseDay } from '../src/count';
import type { CountOptions, NoteInput } from '../src/count';

const YEARS: CountOptions = { measure: 'count', period: 'year', year: 2026, fromYear: null, toYear: null, showEmpty: true, maxYears: 100 };
const MONTHS: CountOptions = { ...YEARS, period: 'month' };

function book(title: string, date: unknown, dates: unknown = null, amount?: unknown): NoteInput {
	return { path: `Books/${title}.md`, title, date, dates, amount };
}

/** Period key → value, for short assertions. */
function values(notes: NoteInput[], options: CountOptions = YEARS): Record<string, number> {
	return Object.fromEntries(countNotes(notes, options).periods.map((period) => [period.key, period.value]));
}

describe('parseDay', () => {
	test('a plain date', () => {
		assert.deepEqual(parseDay('2026-05-13'), { year: 2026, month: 5, day: 13 });
	});

	test('a date with time keeps only the day, without time zone conversion', () => {
		assert.deepEqual(parseDay('2026-05-13T23:30'), { year: 2026, month: 5, day: 13 });
		assert.deepEqual(parseDay('2026-12-31T23:59:59-03:00'), { year: 2026, month: 12, day: 31 });
		assert.deepEqual(parseDay('2026-01-01 00:10'), { year: 2026, month: 1, day: 1 });
	});

	test('a YAML timestamp (Date) uses the day as written', () => {
		assert.deepEqual(parseDay(new Date('2026-01-01T00:00:00Z')), { year: 2026, month: 1, day: 1 });
	});

	test('invalid dates are ignored', () => {
		for (const value of ['2026-13-01', '2026-02-30', '2026-5-13', '13/05/2026', 'ontem', '', null, undefined, 2026, '2026-05-13x']) {
			assert.equal(parseDay(value), null, String(value));
		}
	});

	test('29 February only in leap years', () => {
		assert.ok(parseDay('2024-02-29'));
		assert.equal(parseDay('2026-02-29'), null);
	});
});

describe('noteDays', () => {
	test('only the date', () => {
		assert.equal(noteDays({ date: '2026-05-13', dates: null }).length, 1);
	});

	test('only the list', () => {
		assert.equal(noteDays({ date: null, dates: ['2022-07-20', '2026-05-13'] }).length, 2);
	});

	test('the same day in the list and in the date counts once', () => {
		const days = noteDays({ date: '2026-05-13', dates: ['2022-07-20', '2026-05-13'] });
		assert.deepEqual(
			days.map((day) => day.year),
			[2022, 2026],
		);
	});

	test('the same day with and without time counts once', () => {
		assert.equal(noteDays({ date: '2026-05-13T10:00', dates: ['2026-05-13'] }).length, 1);
	});

	test('a single date in the list property is accepted', () => {
		assert.equal(noteDays({ date: null, dates: '2022-07-20' }).length, 1);
	});
});

describe('parseAmount', () => {
	test('numbers and numeric texts', () => {
		assert.equal(parseAmount(300), 300);
		assert.equal(parseAmount(' 12.5 '), 12.5);
	});

	test('empty or not a number', () => {
		for (const value of [null, undefined, '', ' ', 'trezentas', [300], Number.NaN, Infinity]) assert.equal(parseAmount(value), null, String(value));
	});
});

describe('countNotes, year mode', () => {
	test('each reading counts in its own year', () => {
		const result = values([book('Reread', '2026-05-13', ['2022-07-20', '2026-05-13']), book('Once', '2026-01-10')]);
		assert.deepEqual(result, { 2022: 1, 2023: 0, 2024: 0, 2025: 0, 2026: 2 });
	});

	test('a reread in progress counts the earlier readings', () => {
		const result = countNotes([book('Reading again', null, ['2021-03-01', '2023-04-02'])], YEARS);
		assert.equal(result.undated.length, 0);
		assert.deepEqual(
			result.periods.map((period) => [period.key, period.value]),
			[
				['2021', 1],
				['2022', 0],
				['2023', 1],
			],
		);
	});

	test('empty years in the middle are 0, or left out without Empty periods', () => {
		const notes = [book('A', '2013-02-01'), book('B', '2016-03-01')];
		assert.deepEqual(values(notes), { 2013: 1, 2014: 0, 2015: 0, 2016: 1 });
		assert.deepEqual(values(notes, { ...YEARS, showEmpty: false }), { 2013: 1, 2016: 1 });
	});

	test('the range of the options', () => {
		const notes = [book('A', '2013-02-01'), book('B', '2016-03-01'), book('C', '2026-03-01')];
		assert.deepEqual(values(notes, { ...YEARS, fromYear: 2015, toYear: 2017 }), { 2015: 0, 2016: 1, 2017: 0 });
	});

	test('only the first year set: the last one still covers the data', () => {
		const notes = [book('A', '2013-02-01'), book('B', '2016-03-01')];
		assert.deepEqual(Object.keys(values(notes, { ...YEARS, fromYear: 2015 })), ['2015', '2016']);
		assert.deepEqual(Object.keys(values(notes, { ...YEARS, fromYear: 2018 })), ['2018']);
	});

	test('only the last year set', () => {
		const notes = [book('A', '2013-02-01'), book('B', '2016-03-01')];
		assert.deepEqual(Object.keys(values(notes, { ...YEARS, toYear: 2014 })), ['2013', '2014']);
	});

	test('first year after the last one: swapped', () => {
		const notes = [book('A', '2014-02-01')];
		assert.deepEqual(Object.keys(values(notes, { ...YEARS, fromYear: 2015, toYear: 2013 })), ['2013', '2014', '2015']);
	});

	test('a range longer than maxYears keeps the last years', () => {
		const result = countNotes([book('Typo', '0201-05-13'), book('B', '2026-03-01')], { ...YEARS, maxYears: 10 });
		assert.equal(result.cutYears, 1826);
		assert.deepEqual(
			result.periods.map((period) => period.year),
			[2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
		);
	});

	test('the turn of the year', () => {
		assert.deepEqual(values([book('A', '2025-12-31'), book('B', '2026-01-01')]), { 2025: 1, 2026: 1 });
	});

	test('notes without a valid date go to the footer', () => {
		const result = countNotes([book('No date', null), book('Invalid', '2026-02-30', ['ontem']), book('Ok', '2026-01-01')], YEARS);
		assert.deepEqual(
			result.undated.map((note) => note.title),
			['No date', 'Invalid'],
		);
		assert.equal(result.datedCount, 1);
	});

	test('no dated note: no periods, even with a range', () => {
		const result = countNotes([book('No date', null)], { ...YEARS, fromYear: 2020, toYear: 2022 });
		assert.equal(result.datedCount, 0);
		assert.deepEqual(result.periods, []);
	});

	test('two dates in the same year: the note is listed once, with times = 2', () => {
		const result = countNotes([book('Twice', '2026-09-01', ['2026-02-01'])], YEARS);
		const period = result.periods[0];
		assert.equal(period?.value, 2);
		assert.deepEqual(
			period?.notes.map((note) => [note.title, note.times]),
			[['Twice', 2]],
		);
	});

	test('notes of a period in date order', () => {
		const result = countNotes([book('Late', '2026-11-01'), book('Early', '2026-02-01'), book('Middle', null, ['2026-05-01'])], YEARS);
		assert.deepEqual(
			result.periods[0]?.notes.map((note) => note.title),
			['Early', 'Middle', 'Late'],
		);
	});
});

describe('countNotes, month mode', () => {
	test('the 12 months of the year, with the other years left out', () => {
		const result = values([book('A', '2026-05-13'), book('B', '2026-05-20'), book('C', '2025-05-13'), book('D', '2026-12-31')], MONTHS);
		assert.equal(Object.keys(result).length, 12);
		assert.equal(result['2026-05'], 2);
		assert.equal(result['2026-12'], 1);
		assert.equal(result['2026-01'], 0);
	});

	test('without Empty periods only the months with data', () => {
		assert.deepEqual(values([book('A', '2026-05-13'), book('B', '2026-08-01')], { ...MONTHS, showEmpty: false }), { '2026-05': 1, '2026-08': 1 });
	});

	test('a reread in another year counts only in its own year', () => {
		const result = values([book('Reread', '2026-05-13', ['2022-07-20'])], MONTHS);
		assert.equal(result['2026-05'], 1);
		assert.equal(result['2026-07'], 0);
	});

	test('the turn of the year: 31/12 and 01/01 fall in different years', () => {
		const notes = [book('A', '2025-12-31'), book('B', '2026-01-01')];
		assert.equal(values(notes, MONTHS)['2026-01'], 1);
		assert.equal(values(notes, { ...MONTHS, year: 2025 })['2025-12'], 1);
	});
});

describe('countNotes, sum', () => {
	const SUM: CountOptions = { ...YEARS, measure: 'sum' };

	test('each date adds the value of the note in its period', () => {
		const result = values([book('Reread', '2026-05-13', ['2022-07-20'], 300), book('Other', '2026-01-02', null, '120')], SUM);
		assert.deepEqual(result, { 2022: 300, 2023: 0, 2024: 0, 2025: 0, 2026: 420 });
	});

	test('an empty or non numeric value counts 0 and goes to the footer', () => {
		const result = countNotes([book('No pages', '2026-01-01', null, null), book('Text', '2026-02-01', null, 'many'), book('Ok', '2026-03-01', null, 200)], SUM);
		assert.equal(result.periods[0]?.value, 200);
		assert.deepEqual(
			result.missingAmount.map((note) => note.title),
			['No pages', 'Text'],
		);
	});

	test('a note outside the shown periods is not reported as missing a value', () => {
		const result = countNotes([book('Old', '2020-01-01', null, null), book('Ok', '2026-03-01', null, 200)], { ...SUM, fromYear: 2026 });
		assert.deepEqual(result.missingAmount, []);
	});

	test('a reread in the same period adds the value twice', () => {
		const result = countNotes([book('Twice', '2026-09-01', ['2026-02-01'], 150)], SUM);
		assert.equal(result.periods[0]?.value, 300);
		assert.equal(result.periods[0]?.notes[0]?.value, 300);
	});
});
