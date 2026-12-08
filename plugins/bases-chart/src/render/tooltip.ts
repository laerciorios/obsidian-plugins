import { CLS } from '../constants';

/** Content of the tooltip of a period or of a footer item. */
export interface TipContent {
	title: string;
	total: string | null;
	lines: string[];
	/** "And N more", when the list was cut. */
	more: string | null;
}

const OFFSET = 12;

/**
 * An HTML tooltip inside the view, following the pointer (or the tap on
 * mobile). Note titles go in as text, never as HTML.
 */
export class Tooltip {
	private readonly el: HTMLElement;

	constructor(private readonly root: HTMLElement) {
		this.el = root.createDiv({ cls: CLS.tooltip });
		this.el.hide();
	}

	show(content: TipContent, clientX: number, clientY: number): void {
		const el = this.el;
		el.empty();
		el.createDiv({ cls: CLS.tooltipTitle, text: content.title });
		if (content.total !== null) el.createDiv({ cls: CLS.tooltipTotal, text: content.total });
		if (content.lines.length > 0) {
			const list = el.createEl('ul', { cls: CLS.tooltipList });
			for (const line of content.lines) list.createEl('li', { text: line });
			if (content.more !== null) list.createEl('li', { cls: CLS.tooltipMore, text: content.more });
		}
		el.show();

		// Next to the pointer, flipped to stay inside the view.
		const box = this.root.getBoundingClientRect();
		const tipW = el.offsetWidth;
		const tipH = el.offsetHeight;
		let x = clientX - box.left + OFFSET;
		let y = clientY - box.top + OFFSET;
		if (x + tipW > box.width) x = Math.max(0, clientX - box.left - OFFSET - tipW);
		if (y + tipH > box.height) y = Math.max(0, clientY - box.top - OFFSET - tipH);
		el.setCssStyles({ left: `${Math.round(x)}px`, top: `${Math.round(y)}px` });
	}

	hide(): void {
		this.el.hide();
	}
}
