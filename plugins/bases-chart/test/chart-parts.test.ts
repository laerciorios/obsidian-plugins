import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { isHexColor, resolveColor } from '../src/color';
import { planLabels, yearText } from '../src/render/labels';
import { niceScale } from '../src/scale';
import { defaultSettings, normalizeHeight, normalizeSettings } from '../src/settings/settings';
import { parseNumber, parseYear } from '../src/values';

describe('niceScale', () => {
	test('the top rounds up: 24 becomes 25', () => {
		const scale = niceScale([5, 24, 0], { integer: true, targetSteps: 5 });
		assert.equal(scale.max, 25);
		assert.deepEqual(scale.ticks, [0, 5, 10, 15, 20, 25]);
	});

	test('counting uses whole steps', () => {
		const scale = niceScale([1, 2], { integer: true, targetSteps: 8 });
		assert.ok(scale.ticks.every((tick) => Number.isInteger(tick)));
		assert.equal(scale.max, 2);
	});

	test('a goal above the highest value stretches the scale', () => {
		const scale = niceScale([12, 8], { integer: true, targetSteps: 5, include: [30] });
		assert.ok(scale.max >= 30);
	});

	test('all zero still has one step', () => {
		const scale = niceScale([0, 0], { integer: true, targetSteps: 5 });
		assert.deepEqual(scale.ticks, [0, 1]);
	});

	test('fractional sums', () => {
		const scale = niceScale([0.3, 0.7], { integer: false, targetSteps: 4 });
		assert.equal(scale.step, 0.2);
		assert.deepEqual(scale.ticks, [0, 0.2, 0.4, 0.6, 0.8]);
	});

	test('negative sums go below zero', () => {
		const scale = niceScale([-3, 7], { integer: true, targetSteps: 5 });
		assert.ok(scale.min <= -3 && scale.max >= 7);
		assert.ok(scale.ticks.includes(0));
	});
});

describe('resolveColor', () => {
	test('accent and palette use theme variables', () => {
		assert.equal(resolveColor('accent', '').css, 'var(--color-accent)');
		assert.equal(resolveColor('purple', '').css, 'var(--color-purple)');
	});

	test('a valid custom color', () => {
		assert.deepEqual(resolveColor('custom', '#3366CC'), { css: '#3366cc', invalidCustom: false });
	});

	test('an invalid custom color falls back to the accent, flagged', () => {
		for (const value of ['', 'red', '#36c', '#3366cg', 'url(x)', '#3366cc;color:red']) {
			assert.deepEqual(resolveColor('custom', value), { css: 'var(--color-accent)', invalidCustom: true }, value);
		}
		assert.equal(isHexColor('#ABCDEF'), true);
	});
});

describe('planLabels', () => {
	const measure = (text: string): number => text.length * 7;
	const years = Array.from({ length: 14 }, (_, index) => 2013 + index);
	const full = years.map((year) => yearText(year, 'full'));
	const short = years.map((year) => yearText(year, 'short'));

	test('short form', () => {
		assert.equal(yearText(2013, 'short'), "'13");
	});

	test('auto: full when it fits', () => {
		assert.deepEqual(planLabels({ full, short, setting: 'auto', slot: 40, measure, gap: 4 }), { texts: full, rotate: false });
	});

	test('auto: short when the full form does not fit', () => {
		assert.deepEqual(planLabels({ full, short, setting: 'auto', slot: 26, measure, gap: 4 }), { texts: short, rotate: false });
	});

	test('never skips: vertical labels when nothing fits', () => {
		const plan = planLabels({ full, short, setting: 'auto', slot: 10, measure, gap: 4 });
		assert.equal(plan.rotate, true);
		assert.equal(plan.texts.length, 14);
	});

	test('full keeps the full form, vertical if needed', () => {
		assert.deepEqual(planLabels({ full, short, setting: 'full', slot: 26, measure, gap: 4 }), { texts: full, rotate: true });
	});

	test('months have no short form', () => {
		const months = ['jan', 'fev', 'mar'];
		assert.deepEqual(planLabels({ full: months, short: null, setting: 'auto', slot: 15, measure, gap: 4 }), { texts: months, rotate: true });
	});
});

describe('formula values', () => {
	test('year: empty, null, a number, a date', () => {
		assert.deepEqual(parseYear(null), { kind: 'empty' });
		assert.deepEqual(parseYear('null'), { kind: 'empty' });
		assert.deepEqual(parseYear(' '), { kind: 'empty' });
		assert.deepEqual(parseYear('2026'), { kind: 'year', year: 2026 });
		assert.deepEqual(parseYear('2026-12-08'), { kind: 'year', year: 2026 });
	});

	test('year: invalid', () => {
		for (const value of ['abc', '2026.5', '26', '12026']) assert.equal(parseYear(value).kind, 'invalid', value);
	});

	test('goal', () => {
		assert.deepEqual(parseNumber('20'), { kind: 'number', value: 20 });
		assert.deepEqual(parseNumber(''), { kind: 'empty' });
		assert.equal(parseNumber('vinte').kind, 'invalid');
	});
});

describe('settings', () => {
	test('missing or broken data.json gives the defaults', () => {
		assert.deepEqual(normalizeSettings(null), defaultSettings());
		assert.deepEqual(normalizeSettings('oops'), defaultSettings());
	});

	test('invalid values fall back one by one', () => {
		const settings = normalizeSettings({ chartType: 'pie', color: 'green', customColor: 'blue', height: 1000, showValues: 'yes', showGrid: false, yearLabels: 'short' });
		assert.deepEqual(settings, { chartType: 'bar', color: 'green', customColor: '', height: 600, showValues: true, showGrid: false, yearLabels: 'short' });
	});

	test('height snaps to the slider steps', () => {
		assert.equal(normalizeHeight(289), 280);
		assert.equal(normalizeHeight(100), 160);
		assert.equal(normalizeHeight('300'), null);
	});
});
