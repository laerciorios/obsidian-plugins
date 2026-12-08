import { CLS } from '../constants';
import { niceScale } from '../scale';
import { GAP, PAD, clamp, lineHeight, widest } from './model';
import type { ChartModel, Metrics } from './model';
import { px, svgEl, svgText } from './svg';

/**
 * Horizontal bars: periods down the left side, values along the bottom. The
 * chart grows taller than the height option when the rows would not fit, so
 * no period label is ever skipped.
 */
export function drawHorizontal(svg: SVGSVGElement, model: ChartModel, metrics: Metrics): number {
	const { width, values } = model;
	const count = values.length;
	const line = lineHeight(metrics);

	const scale = niceScale(values, {
		integer: model.integer,
		targetSteps: clamp(Math.round((width - 140) / 90), 2, 8),
		include: model.goal === null ? [] : [model.goal],
	});
	const tickTexts = scale.ticks.map(model.format);
	const labels = model.yearLabels === 'short' && model.labels.short ? model.labels.short : model.labels.full;
	const valueTexts = values.map(model.format);

	const titleH = model.title ? line * 1.4 + GAP : 0;
	const periodTitleW = model.periodTitle ? line + GAP : 0;
	const left = PAD + periodTitleW + widest(labels, metrics) + GAP;
	const valueW = model.showValues ? widest(valueTexts, metrics) + GAP : 0;
	const lastTickHalf = metrics.measure(tickTexts[tickTexts.length - 1] ?? '') / 2;
	const right = PAD + Math.max(valueW, lastTickHalf);
	const top = PAD + titleH + (model.goal === null ? 0 : line);
	const bottom = PAD + line + GAP / 2 + (model.valueTitle ? line + GAP : 0);
	const height = Math.max(model.height, top + bottom + count * (line + 2));
	const plotW = Math.max(10, width - left - right);
	const plotH = height - top - bottom;
	const plotBottom = top + plotH;
	const slot = plotH / count;

	const x = (value: number): number => left + plotW * ((value - scale.min) / (scale.max - scale.min));
	const middle = (index: number): number => top + (index + 0.5) * slot;
	const zero = x(0);

	if (model.title) {
		svgText(svg, CLS.title, model.title, { x: px(width / 2), y: px(PAD + line), 'text-anchor': 'middle' });
	}

	scale.ticks.forEach((tick, index) => {
		const tx = px(x(tick));
		if (model.showGrid && tick !== 0) svgEl(svg, 'line', CLS.grid, { x1: tx, x2: tx, y1: px(top), y2: px(plotBottom) });
		svgText(svg, CLS.axisLabel, tickTexts[index] ?? '', { x: tx, y: px(plotBottom + GAP / 2), 'text-anchor': 'middle', 'dominant-baseline': 'hanging' });
	});
	svgEl(svg, 'line', CLS.axis, { x1: px(left), x2: px(left + plotW), y1: px(plotBottom), y2: px(plotBottom) });
	svgEl(svg, 'line', CLS.axis, { x1: px(zero), x2: px(zero), y1: px(top), y2: px(plotBottom) });

	const barH = Math.min(slot * 0.72, 48);
	values.forEach((value, index) => {
		const start = Math.min(zero, x(value));
		const barW = Math.abs(x(value) - zero);
		if (barW < 0.5) return;
		svgEl(svg, 'rect', CLS.bar, {
			x: px(start),
			y: px(middle(index) - barH / 2),
			width: px(barW),
			height: px(barH),
			rx: px(Math.min(3, barH / 4)),
			'data-index': index,
		});
	});

	if (model.showValues) {
		values.forEach((value, index) => {
			svgText(svg, CLS.value, valueTexts[index] ?? '', {
				x: px(Math.max(zero, x(value)) + 5),
				y: px(middle(index)),
				'dominant-baseline': 'middle',
				'data-index': index,
			});
		});
	}

	if (model.goal !== null) {
		const gx = px(x(model.goal));
		svgEl(svg, 'line', CLS.goal, { x1: gx, x2: gx, y1: px(top), y2: px(plotBottom) });
		const anchor = gx > left + plotW * 0.75 ? 'end' : gx < left + plotW * 0.25 ? 'start' : 'middle';
		svgText(svg, CLS.goalLabel, model.goalLabel(model.format(model.goal)), { x: gx, y: px(top - 5), 'text-anchor': anchor });
	}

	labels.forEach((text, index) => {
		svgText(svg, CLS.axisLabel, text, { x: px(left - GAP), y: px(middle(index)), 'text-anchor': 'end', 'dominant-baseline': 'middle' });
	});

	if (model.periodTitle) {
		const tx = px(PAD + line * 0.75);
		const ty = px(top + plotH / 2);
		svgText(svg, CLS.axisTitle, model.periodTitle, { x: tx, y: ty, 'text-anchor': 'middle', transform: `rotate(-90 ${tx} ${ty})` });
	}
	if (model.valueTitle) {
		svgText(svg, CLS.axisTitle, model.valueTitle, { x: px(left + plotW / 2), y: px(height - PAD), 'text-anchor': 'middle' });
	}

	values.forEach((_, index) => {
		svgEl(svg, 'rect', CLS.hit, { x: px(left), y: px(top + index * slot), width: px(plotW), height: px(slot), 'data-index': index, 'data-tip': index });
	});
	return height;
}
