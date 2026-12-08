/** Bases view id, stored in `type:` of every view: never rename it. */
export const VIEW_TYPE = 'bases-chart';

/** Lucide icon of the view selector and the settings tab. */
export const ICON = 'lucide-chart-column';

/**
 * Keys of the view options in the .base file. Stable API: renaming one makes
 * existing views lose that option. None may be `groupBy`, which Bases uses.
 */
export const OPTION = {
	dateProperty: 'dateProperty',
	dateListProperty: 'dateListProperty',
	useDateList: 'useDateList',
	measure: 'measure',
	sumProperty: 'sumProperty',
	period: 'period',
	year: 'year',
	fromYear: 'fromYear',
	toYear: 'toYear',
	showEmpty: 'showEmpty',
	chartType: 'chartType',
	color: 'color',
	customColor: 'customColor',
	height: 'height',
	showValues: 'showValues',
	showGrid: 'showGrid',
	yearLabels: 'yearLabels',
	title: 'title',
	xAxisTitle: 'xAxisTitle',
	yAxisTitle: 'yAxisTitle',
	goal: 'goal',
} as const;

/** Data defaults of a new view (the appearance defaults live in the plugin settings). */
export const DEFAULTS = {
	dateProperty: 'note.finished',
	dateListProperty: 'note.finished_dates',
	useDateList: true,
	showEmpty: true,
} as const;

export const HEIGHT = { min: 160, max: 600, step: 20 } as const;

/** Titles listed in the tooltip before "and N more". */
export const TOOLTIP_MAX_NOTES = 10;

/** Year mode never draws more periods than this (a typo such as 0201 would). */
export const MAX_YEARS = 100;

export const SAVE_DEBOUNCE_MS = 500;

/**
 * CSS classes. The SVG ones are documented in the README for CSS snippets:
 * keep them stable.
 */
export const CLS = {
	view: 'bc-view',
	hints: 'bc-hints',
	hint: 'bc-hint',
	message: 'bc-message',
	empty: 'bc-empty',
	chart: 'bc-chart',
	title: 'bc-title',
	grid: 'bc-grid',
	axis: 'bc-axis',
	axisLabel: 'bc-axis-label',
	axisTitle: 'bc-axis-title',
	bar: 'bc-bar',
	line: 'bc-line',
	point: 'bc-point',
	value: 'bc-value',
	goal: 'bc-goal',
	goalLabel: 'bc-goal-label',
	hit: 'bc-hit',
	tooltip: 'bc-tooltip',
	tooltipTitle: 'bc-tooltip-title',
	tooltipTotal: 'bc-tooltip-total',
	tooltipList: 'bc-tooltip-list',
	tooltipMore: 'bc-tooltip-more',
	footer: 'bc-footer',
	footerItem: 'bc-footer-item',
	active: 'is-active',
} as const;
