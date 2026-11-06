import { Keymap } from 'obsidian';
import type { CatalogContext, Entry, NewPodcastDraft, Podcast } from '../types';
import type { ModalData } from './modal-data';

/** One screen of the modal. The modal owns the state that survives going back. */
export interface Step {
	/** Modal title while the step is on screen. */
	readonly title: string;
	render(el: HTMLElement): void;
	/** Put the focus where the step starts. Called after render and after Modal.open(). */
	focus?(): void;
	/** Arrows, Enter and Mod+Enter from the modal scope. True: handled. */
	onKey?(evt: KeyboardEvent): boolean;
	/** The data changed (a feed was read): draw again what depends on it. */
	refresh?(): void;
	/** The step leaves the screen or the modal closes. */
	destroy?(): void;
}

/**
 * What the form starts from: an episode of a feed (of a podcast in the
 * vault, or of a pasted feed, which brings a new podcast along), or the
 * "By hand" tab (a podcast of the vault, or a new one).
 */
export type FormInput =
	| { source: 'feed'; entry: Entry; newPodcast: NewPodcastDraft | null }
	| { source: 'manual'; podcast: Podcast | null };

/** What a step may ask of the modal. */
export interface StepHost {
	readonly context: CatalogContext;
	readonly data: ModalData;
	openForm(input: FormInput): void;
	back(): void;
	close(): void;
	openNote(path: string): void;
}

const CONTROL_TAGS: ReadonlySet<string> = new Set(['A', 'BUTTON', 'SELECT', 'TEXTAREA']);

/** The key went to a button, dropdown or link, which handle arrows and Enter themselves. */
export function isOnControl(evt: KeyboardEvent): boolean {
	const node = evt.targetNode;
	return node !== null && node.instanceOf(HTMLElement) && CONTROL_TAGS.has(node.tagName);
}

/** Mod+Enter: submit the form. */
export function isSubmitKey(evt: KeyboardEvent): boolean {
	return evt.key === 'Enter' && Keymap.isModifier(evt, 'Mod');
}
