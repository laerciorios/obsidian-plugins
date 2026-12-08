import { CLS } from '../constants';
import { drawHorizontal } from './horizontal';
import type { ChartModel, Metrics } from './model';
import { drawVertical } from './vertical';

/** Draw the chart as an SVG of the container width; returns the element. */
export function drawChart(parent: HTMLElement, model: ChartModel, metrics: Metrics): SVGSVGElement {
	const svg = parent.createSvg('svg', {
		cls: [CLS.chart, `bc-type-${model.type}`],
		attr: { width: model.width, role: 'img', 'aria-label': model.ariaLabel },
	});
	const height = model.type === 'bar-horizontal' ? drawHorizontal(svg, model, metrics) : drawVertical(svg, model, metrics);
	svg.setAttrs({ height, viewBox: `0 0 ${model.width} ${height}` });
	return svg;
}
