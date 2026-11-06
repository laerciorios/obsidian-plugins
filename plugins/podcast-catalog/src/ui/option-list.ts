import { CLS } from '../constants';

let nextListId = 0;

export interface OptionListSpec<T> {
	items: readonly T[];
	/** Index to select first (clamped); -1 selects the first item. */
	selected: number;
	label: string;
	render(item: T, el: HTMLElement): void;
	/** The highlighted item changed (arrows or mouse). */
	onSelect(index: number): void;
	/** The user chose an item (click or Enter). */
	onPick(index: number): void;
}

/**
 * A listbox of cards driven by the modal scope: the focus stays where it is
 * (the search input), the arrows move the highlight and Enter picks it.
 * Nothing is ever picked without a click or a key press. Clicks on buttons
 * inside a card are theirs: they do not pick the card.
 */
export class OptionList<T> {
	readonly el: HTMLElement;
	private readonly options: HTMLElement[] = [];
	private readonly idBase = `pc-options-${nextListId++}`;
	private current = -1;

	constructor(
		parent: HTMLElement,
		private readonly spec: OptionListSpec<T>,
	) {
		this.el = parent.createDiv({
			cls: CLS.results,
			attr: { id: this.idBase, role: 'listbox', 'aria-label': spec.label },
		});
		spec.items.forEach((item, index) => {
			const option = this.el.createDiv({
				cls: CLS.result,
				attr: { id: `${this.idBase}-${index}`, role: 'option', 'aria-selected': 'false' },
			});
			spec.render(item, option);
			option.addEventListener('click', (evt) => {
				const target = evt.targetNode;
				if (target?.instanceOf(HTMLElement) && target.closest('button, a')) return;
				spec.onPick(index);
			});
			option.addEventListener('mousemove', () => {
				if (index !== this.current) this.select(index, false);
			});
			this.options.push(option);
		});
		this.select(Math.max(spec.selected, 0), true);
	}

	/** Id of the highlighted option, for aria-activedescendant. */
	get activeId(): string | null {
		return this.current >= 0 ? `${this.idBase}-${this.current}` : null;
	}

	select(index: number, scroll = true): void {
		const count = this.options.length;
		if (count === 0) return;
		const next = Math.min(Math.max(index, 0), count - 1);
		const previous = this.options[this.current];
		previous?.removeClass(CLS.selected);
		previous?.setAttr('aria-selected', 'false');

		this.current = next;
		const option = this.options[next];
		option?.addClass(CLS.selected);
		option?.setAttr('aria-selected', 'true');
		this.el.setAttr('aria-activedescendant', `${this.idBase}-${next}`);
		if (scroll) option?.scrollIntoView({ block: 'nearest' });
		this.spec.onSelect(next);
	}

	/** Move by `delta` items, wrapping around like Obsidian's suggesters. False when empty. */
	move(delta: number): boolean {
		const count = this.options.length;
		if (count === 0) return false;
		const from = this.current < 0 ? (delta > 0 ? -1 : count) : this.current;
		this.select((((from + delta) % count) + count) % count);
		return true;
	}

	pick(): boolean {
		if (this.current < 0) return false;
		this.spec.onPick(this.current);
		return true;
	}
}
