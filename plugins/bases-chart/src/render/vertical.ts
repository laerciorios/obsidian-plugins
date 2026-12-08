import { CLS } from '../constants';
import { niceScale } from '../scale';
import { planLabels } from './labels';
import { GAP, PAD, clamp, lineHeight, widest } from './model';
import type { ChartModel, Metrics } from './model';
import { px, svgEl, svgText } from './svg';
import type { Attrs } from './svg';

/**
 * Vertical bars and line: periods along the bottom, values up the left side.
 * Every period keeps its label (shorter or vertical when space is tight).
 */
export function drawVertical(svg: SVGSVGElement, model: ChartModel, metrics: Metrics): number {
	const { width, height, values } = model;
	const count = values.length;
	const line = lineHeight(metrics);
	const isLine = model.type === 'line';

	const scale = niceScale(values, {
		integer: model.integer,
		targetSteps: clamp(Math.round((height - 90) / 45), 2, 8),
		include: model.goal === null ? [] : [model.goal],
	});
	const tickTexts = scale.ticks.map(model.format);

	const titleH = model.title ? line * 1.4 + GAP : 0;
	const valueTitleW = model.valueTitle ? line + GAP : 0;
	const left = PAD + valueTitleW + widest(tickTexts, metrics) + GAP;
	const right = PAD + (isLine ? 4 : 0);
	const plotW = Math.max(10, width - left - right);
	const slot = plotW / count;

	const plan = planLabels({ ...model.labels, setting: model.yearLabels, slot, measure: metrics.measure, gap: 6 });
	const labelH = plan.rotate ? widest(plan.texts, metrics) + GAP : line + GAP / 2;
	const periodTitleH = model.periodTitle ? line + GAP : 0;

	const valueTexts = values.map(model.format);
	const valueW = widest(valueTexts, metrics);
	const rotateValues = valueW + 2 > slot;
	const valueH = model.showValues ? (rotateValues ? valueW + GAP : line) : 0;
	const top = PAD + titleH + Math.max(valueH, model.goal === null ? 0 : line);
	const bottom = PAD + labelH + periodTitleH;
	const plotH = Math.max(20, height - top - bottom);
	const plotBottom = top + plotH;

	const y = (value: number): number => top + plotH * (1 - (value - scale.min) / (scale.max - scale.min));
	const center = (index: number): number => left + (index + 0.5) * slot;
	const zero = y(0);

	if (model.title) {
		svgText(svg, CLS.title, model.title, { x: px(width / 2), y: px(PAD + line), 'text-anchor': 'middle' });
	}

	// Grid and value axis labels.
	scale.ticks.forEach((tick, index) => {
		const ty = px(y(tick));
		if (model.showGrid && tick !== 0) svgEl(svg, 'line', CLS.grid, { x1: px(left), x2: px(left + plotW), y1: ty, y2: ty });
		svgText(svg, CLS.axisLabel, tickTexts[index] ?? '', { x: px(left - GAP), y: ty, 'text-anchor': 'end', 'dominant-baseline': 'middle' });
	});
	svgEl(svg, 'line', CLS.axis, { x1: px(left), x2: px(left), y1: px(top), y2: px(plotBottom) });
	svgEl(svg, 'line', CLS.axis, { x1: px(left), x2: px(left + plotW), y1: px(zero), y2: px(zero) });

	// The series.
	if (isLine) {
		const points = values.map((value, index) => `${px(center(index))},${px(y(value))}`);
		svgEl(svg, 'polyline', CLS.line, { points: points.join(' ') });
		values.forEach((value, index) => {
			svgEl(svg, 'circle', CLS.point, { cx: px(center(index)), cy: px(y(value)), r: 3.5, 'data-index': index });
		});
	} else {
		const barW = Math.min(slot * 0.72, 72);
		values.forEach((value, index) => {
			const barTop = Math.min(zero, y(value));
			const barH = Math.abs(zero - y(value));
			if (barH < 0.5) return;
			svgEl(svg, 'rect', CLS.bar, {
				x: px(center(index) - barW / 2),
				y: px(barTop),
				width: px(barW),
				height: px(barH),
				rx: px(Math.min(3, barW / 4)),
				'data-index': index,
			});
		});
	}

	if (model.showValues) {
		values.forEach((value, index) => {
			const x = px(center(index));
			// Above the bar, or clear of the point and the line through it.
			const vy = px(isLine ? y(value) - 9 : Math.min(zero, y(value)) - 5);
			const attr: Attrs = rotateValues
				? { x, y: vy, 'text-anchor': 'start', 'dominant-baseline': 'middle', transform: `rotate(-90 ${x} ${vy})`, 'data-index': index }
				: { x, y: vy, 'text-anchor': 'middle', 'data-index': index };
			svgText(svg, CLS.value, valueTexts[index] ?? '', attr);
		});
	}

	if (model.goal !== null) {
		const gy = px(y(model.goal));
		svgEl(svg, 'line', CLS.goal, { x1: px(left), x2: px(left + plotW), y1: gy, y2: gy });
		// At the start of the line: the latest periods, on the right, tend to be the highest.
		svgText(svg, CLS.goalLabel, model.goalLabel(model.format(model.goal)), { x: px(left + 6), y: px(gy - 5), 'text-anchor': 'start' });
	}

	// Period labels: horizontal, or vertical reading upwards.
	plan.texts.forEach((text, index) => {
		const x = px(center(index));
		const ly = px(plotBottom + GAP / 2);
		const attr: Attrs = plan.rotate
			? { x, y: ly, 'text-anchor': 'end', 'dominant-baseline': 'middle', transform: `rotate(-90 ${x} ${ly})` }
			: { x, y: ly, 'text-anchor': 'middle', 'dominant-baseline': 'hanging' };
		svgText(svg, CLS.axisLabel, text, attr);
	});

	if (model.periodTitle) {
		svgText(svg, CLS.axisTitle, model.periodTitle, { x: px(left + plotW / 2), y: px(height - PAD), 'text-anchor': 'middle' });
	}
	if (model.valueTitle) {
		const tx = px(PAD + line * 0.75);
		const ty = px(top + plotH / 2);
		svgText(svg, CLS.axisTitle, model.valueTitle, { x: tx, y: ty, 'text-anchor': 'middle', transform: `rotate(-90 ${tx} ${ty})` });
	}

	// Hover and tap areas: the whole column of each period.
	values.forEach((_, index) => {
		svgEl(svg, 'rect', CLS.hit, { x: px(left + index * slot), y: px(top), width: px(slot), height: px(plotH), 'data-index': index, 'data-tip': index });
	});
	return height;
}
