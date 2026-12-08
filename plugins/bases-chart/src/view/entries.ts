import { parsePropertyId } from 'obsidian';
import type { App, BasesEntry, BasesPropertyId, Value } from 'obsidian';
import type { NoteInput } from '../count';
import type { ChartConfig } from './config';

interface ListLike {
	length(): number;
	get(index: number): Value;
}

/** Duck-typed ListValue check (no reliance on runtime class exports). */
function isListValue(value: Value): value is Value & ListLike {
	const candidate = value as unknown as Partial<ListLike>;
	return typeof candidate.length === 'function' && typeof candidate.get === 'function';
}

/** A Bases value as plain data: lists become arrays, the rest its text; null stays null. */
function plain(value: Value | null): unknown {
	if (!value) return null;
	if (isListValue(value)) return Array.from({ length: value.length() }, (_, index) => plain(value.get(index)));
	const text = value.toString();
	return text === 'null' ? null : text;
}

/**
 * The raw value of a property. A note property is read as written in the
 * frontmatter, so a date keeps the day it was written with (time dropped, no
 * time zone conversion). Formula and file properties come from Bases.
 */
function rawValue(app: App, entry: BasesEntry, prop: BasesPropertyId): unknown {
	const { type, name } = parsePropertyId(prop);
	if (type === 'note') {
		const frontmatter = app.metadataCache.getFileCache(entry.file)?.frontmatter;
		if (frontmatter && name in frontmatter) return frontmatter[name] as unknown;
	}
	return plain(entry.getValue(prop));
}

/** The `title` property, or the file name. */
function titleOf(app: App, entry: BasesEntry): string {
	const title: unknown = app.metadataCache.getFileCache(entry.file)?.frontmatter?.title;
	return typeof title === 'string' && title.trim() !== '' ? title.trim() : entry.file.basename;
}

/** What the counting needs from one entry of the view. */
export function toNoteInput(app: App, entry: BasesEntry, cfg: ChartConfig): NoteInput {
	return {
		path: entry.file.path,
		title: titleOf(app, entry),
		date: rawValue(app, entry, cfg.dateProperty),
		dates: cfg.dateListProperty ? rawValue(app, entry, cfg.dateListProperty) : null,
		amount: cfg.measure === 'sum' && cfg.sumProperty ? rawValue(app, entry, cfg.sumProperty) : undefined,
	};
}
