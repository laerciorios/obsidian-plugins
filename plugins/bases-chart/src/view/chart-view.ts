import { BasesView } from 'obsidian';
import type { QueryController } from 'obsidian';
import { CLS, MAX_YEARS, VIEW_TYPE } from '../constants';
import { countNotes } from '../count';
import type { CountResult } from '../count';
import { t } from '../i18n';
import { drawChart } from '../render/chart';
import type { Metrics } from '../render/model';
import { Tooltip } from '../render/tooltip';
import type { TipContent } from '../render/tooltip';
import type { ChartSettings } from '../settings/settings';
import { readChartConfig } from './config';
import type { ChartConfig } from './config';
import { toNoteInput } from './entries';
import { chartModel, listTip, numberFormat, periodTips, rangeText } from './present';

export interface RefreshableView {
	refresh(): void;
	/** Component.unload(): runs the cleanups and removes the chart from the page. */
	unload(): void;
}

/** What the view needs from the plugin. */
export interface ChartHost {
	settings: ChartSettings;
	/** Open views, redrawn when the plugin settings change. */
	views: Set<RefreshableView>;
}

/**
 * Chart view for Bases: counts (or sums) the notes of the view by date and
 * draws them per year or per month. Read only: it never writes to notes.
 * Bases calls onDataUpdated() when the vault or the view options change.
 */
export class ChartView extends BasesView implements RefreshableView {
	readonly type = VIEW_TYPE;

	private readonly rootEl: HTMLElement;
	private readonly contentEl: HTMLElement;
	private readonly tooltip: Tooltip;
	/** Tooltips of the drawn periods, then of the footer items, by `data-tip`. */
	private tips: TipContent[] = [];
	private drawnWidth = 0;
	private frame = 0;
	private canvas: HTMLCanvasElement | null = null;
	private unloaded = false;

	constructor(
		controller: QueryController,
		containerEl: HTMLElement,
		private readonly host: ChartHost,
	) {
		super(controller);
		this.rootEl = containerEl.createDiv({ cls: CLS.view });
		this.contentEl = this.rootEl.createDiv();
		this.tooltip = new Tooltip(this.rootEl);

		// The SVG is drawn at the container width: draw again when it changes.
		const observer = new ResizeObserver(() => {
			if (Math.round(this.contentEl.clientWidth) !== this.drawnWidth) this.renderSoon();
		});
		observer.observe(this.rootEl);
		this.register(() => observer.disconnect());
		this.register(() => window.cancelAnimationFrame(this.frame));
		// Font size or theme changed: text widths change.
		this.registerEvent(this.app.workspace.on('css-change', () => this.renderSoon()));

		this.registerDomEvent(this.rootEl, 'pointermove', (evt) => {
			if (evt.pointerType !== 'touch') this.pointAt(evt);
		});
		this.registerDomEvent(this.rootEl, 'pointerleave', (evt) => {
			if (evt.pointerType !== 'touch') this.hideTip();
		});
		// Taps on mobile (and clicks): show the tooltip of what was hit, hide it elsewhere.
		this.registerDomEvent(this.rootEl, 'click', (evt) => this.pointAt(evt));

		host.views.add(this);
		this.register(() => host.views.delete(this));
		// Bases keeps open views when the plugin is disabled: without this the
		// SVG would stay on the page without the plugin styles.
		this.register(() => {
			this.unloaded = true;
			this.rootEl.detach();
		});
	}

	/** Redraw with the current plugin settings. */
	refresh(): void {
		if (!this.rootEl.isConnected) {
			this.host.views.delete(this);
			return;
		}
		this.render();
	}

	onDataUpdated(): void {
		this.render();
	}

	private renderSoon(): void {
		window.cancelAnimationFrame(this.frame);
		this.frame = window.requestAnimationFrame(() => this.render());
	}

	// ---- drawing ----------------------------------------------------------

	private render(): void {
		window.cancelAnimationFrame(this.frame);
		if (this.unloaded) return;
		// The result set is replaced on every update and may not exist yet.
		const data = this.data as typeof this.data | undefined;
		if (!data) return;
		const cfg = readChartConfig(this, this.host.settings);
		this.rootEl.setCssProps({ '--bc-color': cfg.color });
		this.contentEl.empty();
		this.tips = [];
		this.hideTip();

		const hints = [...cfg.hints];
		if (data.groupedData.some((group) => group.hasKey())) hints.push(t('hint.groupByIgnored'));
		if (cfg.blocker) {
			this.renderHints(hints);
			this.renderMessage(cfg.blocker, CLS.message);
			return;
		}

		const notes = data.data.map((entry) => toNoteInput(this.app, entry, cfg));
		const result = countNotes(notes, {
			measure: cfg.measure,
			period: cfg.period,
			year: cfg.year,
			fromYear: cfg.fromYear,
			toYear: cfg.toYear,
			showEmpty: cfg.showEmpty,
			maxYears: MAX_YEARS,
		});
		if (result.cutYears !== null) hints.push(t('hint.yearsCut', { count: result.cutYears, max: MAX_YEARS }));
		this.renderHints(hints);

		const format = numberFormat();
		if (result.datedCount === 0) {
			this.renderMessage(t('empty.noDates'), CLS.empty);
		} else if (result.periods.length === 0) {
			this.renderMessage(t('empty.noPeriods', { period: rangeText(result) }), CLS.empty);
		} else {
			this.renderChart(result, cfg, format);
		}
		this.renderFooter(result, cfg);
	}

	private renderChart(result: CountResult, cfg: ChartConfig, format: (value: number) => string): void {
		const width = Math.round(this.contentEl.clientWidth);
		this.drawnWidth = width;
		// Not laid out yet (hidden tab): the resize observer draws it once it has a size.
		if (width <= 0) return;
		drawChart(this.contentEl, chartModel(result, cfg, width, format), this.metrics());
		this.tips = periodTips(result.periods, cfg, format);
	}

	private renderHints(hints: string[]): void {
		if (hints.length === 0) return;
		const el = this.contentEl.createDiv({ cls: CLS.hints });
		for (const hint of hints) el.createDiv({ cls: CLS.hint, text: hint });
	}

	private renderMessage(text: string, cls: string): void {
		this.contentEl.createDiv({ cls, text });
	}

	private renderFooter(result: CountResult, cfg: ChartConfig): void {
		const items: { text: string; tip: TipContent }[] = [];
		const undated = result.undated.length;
		if (undated > 0) {
			const text = undated === 1 ? t('footer.undated.one') : t('footer.undated.other', { count: undated });
			items.push({ text, tip: listTip(t('footer.undatedTitle'), result.undated) });
		}
		const missing = result.missingAmount.length;
		if (missing > 0 && cfg.sumProperty) {
			const property = this.config.getDisplayName(cfg.sumProperty);
			const text = missing === 1 ? t('footer.noAmount.one', { property }) : t('footer.noAmount.other', { count: missing, property });
			items.push({ text, tip: listTip(t('footer.noAmountTitle'), result.missingAmount) });
		}
		if (items.length === 0) return;
		const footer = this.contentEl.createDiv({ cls: CLS.footer });
		for (const item of items) {
			footer.createSpan({ cls: CLS.footerItem, text: item.text, attr: { 'data-tip': this.tips.length, tabindex: 0 } });
			this.tips.push(item.tip);
		}
	}

	/** Font of the chart text and a canvas to measure it, so labels can be laid out before drawing. */
	private metrics(): Metrics {
		const style = window.getComputedStyle(this.rootEl);
		const fontSize = parseFloat(style.fontSize) || 13;
		this.canvas ??= createEl('canvas');
		const context = this.canvas.getContext('2d');
		if (context) context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
		return {
			fontSize,
			measure: (text) => (context ? context.measureText(text).width : text.length * fontSize * 0.6),
		};
	}

	// ---- tooltip ----------------------------------------------------------

	private pointAt(evt: MouseEvent): void {
		const target = evt.target instanceof Element ? evt.target.closest('[data-tip]') : null;
		const index = target ? Number(target.getAttribute('data-tip')) : NaN;
		const tip = this.tips[index];
		if (!tip) {
			this.hideTip();
			return;
		}
		this.tooltip.show(tip, evt.clientX, evt.clientY);
		this.highlight(index);
	}

	private hideTip(): void {
		this.tooltip.hide();
		this.highlight(-1);
	}

	/** Marks the bar, point and value of the period under the pointer. */
	private highlight(index: number): void {
		this.contentEl.querySelectorAll(`.${CLS.active}`).forEach((el) => el.removeClass(CLS.active));
		if (index < 0) return;
		this.contentEl.querySelectorAll(`[data-index="${index}"]:not(.${CLS.hit})`).forEach((el) => el.addClass(CLS.active));
	}
}
