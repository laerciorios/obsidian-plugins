import { escapeRegExp, fold, foldAligned } from './text';

/**
 * Number, program and clean title of a feed item. Everything is matched on
 * the folded title (no accents, lowercase), position for position, so the
 * cuts apply to the title as the feed wrote it.
 */

/** Characters that separate a name or a number from the rest of the title. */
const SEP = '[\\s\\-–—:|]';
/** The same, without spaces: what makes a cut safe ("A Pauta da semana" keeps its name). */
const PUNCT = '[\\-–—:|]';
/**
 * A letter or digit right before or after a name breaks the word. Before it,
 * the boundary is consumed (no lookbehind: iOS before 16.4 lacks it); the
 * cuts never need it, since their names follow the start, a space or `#`.
 */
const WORD_START = '(?:^|[^\\p{L}\\p{N}])';
const WORD_END = '(?![\\p{L}\\p{N}])';
/** The highest number read from a title (years and other long numbers are not episode numbers). */
const MAX_NUMBER = 99_999;

/** Compiled patterns, by source: a large feed cleans thousands of titles with the same few. */
const compiled = new Map<string, RegExp>();
const MAX_COMPILED = 5_000;

function re(source: string, flags: 'u'): RegExp {
	const known = compiled.get(source);
	if (known) return known;
	if (compiled.size >= MAX_COMPILED) compiled.clear();
	const pattern = new RegExp(source, flags);
	compiled.set(source, pattern);
	return pattern;
}

/** Pattern of a folded name ending a word, with any run of spaces between its words. */
function nameCore(name: string): string {
	const words = fold(name).trim().split(/\s+/).map(escapeRegExp);
	return `${words.join('\\s+')}${WORD_END}`;
}

/** The name as a whole word anywhere in the title. */
function namePattern(name: string): string {
	return `${WORD_START}${nameCore(name)}`;
}

/** The name, then an optional "Podcast" ("Mapa Mundi Podcast #41"). */
function labelPattern(name: string): string {
	return `${nameCore(name)}(?:\\s+podcast${WORD_END})?`;
}

function usable(names: readonly string[]): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const name of names) {
		const key = fold(name).trim();
		if (!key || seen.has(key) || !/[\p{L}\p{N}]/u.test(key)) continue;
		seen.add(key);
		out.push(name);
	}
	// Longer names first: "SdC News" before "SdC".
	return out.sort((a, b) => b.length - a.length);
}

function toNumber(digits: string | undefined): number | null {
	if (!digits) return null;
	const value = Number(digits);
	return Number.isInteger(value) && value >= 1 && value <= MAX_NUMBER ? value : null;
}

/**
 * The program of a title: one of `programs` that appears in it as a whole
 * word (accents and case ignored). One at the start of the title wins, then
 * one at the end with its number; otherwise the first of `programs` found.
 * "" when none.
 */
export function detectProgram(title: string, programs: readonly string[]): string {
	const folded = fold(title.normalize('NFC'));
	const found = usable(programs).filter((program) => re(namePattern(program), 'u').test(folded));
	if (found.length === 0) return '';
	// A label: at the start, or at the end followed by its number ("… | SdC News 58").
	const atStart = found.find((program) => re(`^[\\s#]*${nameCore(program)}`, 'u').test(folded));
	const atEnd = found.find((program) => re(`${namePattern(program)}\\s*#?\\s*\\d+[\\s.]*$`, 'u').test(folded));
	const atEdge = atStart ?? atEnd;
	// `programs` order, not length order, decides among the others.
	return atEdge ?? programs.find((program) => found.includes(program)) ?? '';
}

/**
 * The number in a title: after `#` ("Órbita #321", "#45 História"), else
 * right after a name of the podcast or of a program ("SdC News 58",
 * "Fliperama88 312"). Null when there is none.
 */
export function titleNumber(title: string, names: readonly string[]): number | null {
	const folded = fold(title.normalize('NFC'));
	const hash = toNumber(/#\s*(\d+)(?!\d)/u.exec(folded)?.[1]);
	if (hash !== null) return hash;
	for (const name of usable(names)) {
		const match = re(`${WORD_START}${labelPattern(name)}[\\s:–—-]*(\\d+)${WORD_END}`, 'u').exec(folded);
		const number = toNumber(match?.[1]);
		if (number !== null) return number;
	}
	return null;
}

export interface CleanOptions {
	/** Podcast title and aliases. */
	names: readonly string[];
	/** The program of the item ("" for none). */
	program: string;
	/** All the programs of the podcast: a network also drops labels of programs it does not follow. */
	programs: readonly string[];
	number: number | null;
}

/** Cut at the start: returns the rest, or null when the pattern does not match or nothing would be left. */
function cutStart(text: string, pattern: RegExp): string | null {
	const match = pattern.exec(foldAligned(text));
	if (!match) return null;
	const rest = text.slice(match[0].length);
	return /[\p{L}\p{N}]/u.test(rest) ? rest : null;
}

function cutEnd(text: string, pattern: RegExp): string | null {
	const match = pattern.exec(foldAligned(text));
	if (!match) return null;
	const rest = text.slice(0, match.index);
	return /[\p{L}\p{N}]/u.test(rest) ? rest : null;
}

/** Patterns that cut a label (name or program, with its number) at either end. */
function labelCuts(label: string): { start: RegExp[]; end: RegExp[] } {
	const name = labelPattern(label);
	const number = '#?\\s*\\d+(?!\\d)';
	return {
		start: [
			// "Órbita #321: …", "Fliperama88 312 - …", "Mapa Mundi #88 …"
			re(`^[\\s#]*${name}[\\s:–—-]*${number}${SEP}*`, 'u'),
			// "Laboratório Digital: …"
			re(`^[\\s#]*${name}\\s*${PUNCT}${SEP}*`, 'u'),
		],
		end: [
			// "… | SdC News 58", "…, en dash, Laboratório Digital #210", the same without a number
			re(`\\s*${PUNCT}${SEP}*${name}(?:[\\s:–—-]*${number})?[\\s.]*$`, 'u'),
			// "… Laboratório Digital #210"
			re(`\\s+${name}[\\s:–—-]*${number}[\\s.]*$`, 'u'),
		],
	};
}

/**
 * Clean title of a feed item: without the name of the podcast or of the
 * program (with its number and separators) at the start or at the end,
 * without a loose `#` at the start, and with `#N: ` in front when the
 * episode has a number. "Órbita #321: Lagoa Rasa" → "#321: Lagoa Rasa".
 */
export function cleanTitle(title: string, options: CleanOptions): string {
	const number = options.number;
	const labels = usable([options.program, ...options.names]);
	const cuts = labels.map(labelCuts);
	const numberCuts: { start: RegExp[]; end: RegExp[] } = { start: [], end: [] };
	if (number !== null) {
		const digits = `0*${number}(?!\\d)`;
		numberCuts.start.push(
			// "#45 História", "#30 - Menina e o Baú"
			re(`^\\s*#\\s*${digits}${SEP}*`, 'u'),
			// "30 - Menina e o Baú"
			re(`^\\s*${digits}\\s*${PUNCT}${SEP}*`, 'u'),
		);
		// "…, a dash, #210"
		numberCuts.end.push(re(`${SEP}*#\\s*${digits}[\\s.]*$`, 'u'));
		// A network: the label of a program it does not follow ("Linha Fria #50: …").
		if (options.programs.length > 0) numberCuts.start.push(re(`^[^#:|–—]{1,40}?\\s*#\\s*${digits}\\s*${PUNCT}${SEP}*`, 'u'));
	}
	const all = [...cuts, numberCuts];

	let text = title.normalize('NFC').trim();
	for (let round = 0; round < 4; round++) {
		const before = text;
		for (const cut of all) {
			for (const pattern of cut.start) text = cutStart(text, pattern) ?? text;
			for (const pattern of cut.end) text = cutEnd(text, pattern) ?? text;
		}
		// "#Entrevista com …": a hash glued to the first word.
		text = text.replace(/^#+(?=[\p{L}])/u, '').trim();
		if (text === before) break;
	}
	text = text.replace(/\s+/g, ' ').trim();
	return number !== null ? `#${number}: ${text}` : text;
}
