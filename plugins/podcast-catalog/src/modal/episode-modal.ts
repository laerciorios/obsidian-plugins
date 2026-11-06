import { Modal, TFile } from 'obsidian';
import { CLS } from '../constants';
import type { CatalogContext } from '../types';
import { FormStep } from './form-step';
import { ModalData } from './modal-data';
import type { FormInput, Step, StepHost } from './steps';
import { TabsStep, createTabsState } from './tabs-step';
import type { TabsState } from './tabs-step';

const NAV_KEYS = ['ArrowUp', 'ArrowDown', 'Enter'] as const;
/** Many feeds finish close together: one redraw for a burst of them. */
const REDRAW_MS = 80;

/**
 * "Add podcast episode": the tabs (Suggestions, Search, By hand) and the
 * form they all lead to. Opening it loads the caches and reads the stale
 * feeds of the followed podcasts; closing it drops the listeners (reads in
 * flight still update the cache). Keys reach the step on screen through the
 * modal scope.
 */
export class EpisodeModal extends Modal {
	private readonly data: ModalData;
	private readonly host: StepHost;
	private readonly tabs: TabsState = createTabsState();
	private step: Step | null = null;
	private redrawTimer = 0;

	constructor(private readonly context: CatalogContext) {
		super(context.app);
		this.data = new ModalData(context);
		this.host = {
			context,
			data: this.data,
			openForm: (input) => this.showForm(input),
			back: () => this.showTabs(),
			close: () => this.close(),
			openNote: (path) => this.openNote(path),
		};
		// Returning false marks the key as handled (Obsidian prevents the default).
		for (const key of NAV_KEYS) this.scope.register([], key, (evt) => !this.dispatch(evt));
		// Always swallowed: Mod+Enter is also the default hotkey of "Toggle checkbox status".
		this.scope.register(['Mod'], 'Enter', (evt) => {
			this.dispatch(evt);
			return false;
		});
	}

	onOpen(): void {
		this.modalEl.addClass(CLS.modal);
		this.data.onChange(() => this.scheduleRedraw());
		this.showTabs();
		void this.data.start();
	}

	open(): void {
		super.open();
		// Modal.open() focuses the first focusable element: hand the focus back to the step.
		this.step?.focus?.();
	}

	onClose(): void {
		window.clearTimeout(this.redrawTimer);
		this.data.close();
		this.step?.destroy?.();
		this.step = null;
		this.contentEl.empty();
	}

	private scheduleRedraw(): void {
		if (this.redrawTimer) return;
		this.redrawTimer = window.setTimeout(() => {
			this.redrawTimer = 0;
			this.step?.refresh?.();
		}, REDRAW_MS);
	}

	private dispatch(evt: KeyboardEvent): boolean {
		if (evt.isComposing) return false;
		return this.step?.onKey?.(evt) ?? false;
	}

	private show(step: Step): void {
		this.step?.destroy?.();
		this.step = step;
		this.contentEl.empty();
		this.setTitle(step.title);
		step.render(this.contentEl);
		step.focus?.();
	}

	private showTabs(): void {
		this.show(new TabsStep(this.host, this.tabs));
	}

	private showForm(input: FormInput): void {
		this.show(new FormStep(this.host, input));
	}

	private openNote(path: string): void {
		const file = this.app.vault.getFileByPath(path);
		this.close();
		if (file instanceof TFile) void this.app.workspace.getLeaf(false).openFile(file);
	}
}
