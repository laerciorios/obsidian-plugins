import { CHAPTERS_HEADING, DESCRIPTION_HEADING } from '../constants';

/**
 * The description of a feed item, as data for the note: plain text from the
 * feed's HTML, the chapters (timestamps) it lists, the guests it names and
 * the rest as a summary. Nothing here touches the DOM, and what reaches a
 * note goes through escapeMarkdown: feed text never becomes links, tags or
 * embeds.
 */

/** Plain-text descriptions longer than this are cut (cache size). */
export const DESCRIPTION_MAX = 5_000;

const ENTITIES: Readonly<Record<string, string>> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' ',
	hellip: '…',
	ndash: '–',
	mdash: '—',
	lsquo: '‘',
	rsquo: '’',
	ldquo: '“',
	rdquo: '”',
	laquo: '«',
	raquo: '»',
	middot: '·',
	bull: '•',
	copy: '©',
	reg: '®',
	trade: '™',
};

/** `&amp;`, `&#233;`, `&#xE9;` and the common named entities; unknown ones stay as they are. */
export function decodeEntities(text: string): string {
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
		if (code.startsWith('#')) {
			const hex = code[1] === 'x' || code[1] === 'X';
			const point = hex ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
			return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
		}
		return ENTITIES[code.toLowerCase()] ?? match;
	});
}

const BLOCK_TAGS = 'p|div|ul|ol|li|h[1-6]|blockquote|tr|table|section|article';

/**
 * HTML of a description → plain text: paragraphs and `<br>` become line
 * breaks, list items `- ` lines, every other tag goes (links keep their
 * text). Plain-text descriptions keep their own line breaks. Spaces are
 * tidied and the text is cut at DESCRIPTION_MAX.
 */
export function htmlToText(html: string): string {
	let text = html
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
		.replace(/\r\n?/g, '\n');
	if (/<\/?[a-z][^>]*>/i.test(text)) {
		text = text
			// Line breaks of the HTML source are spaces.
			.replace(/\s*\n\s*/g, ' ')
			.replace(/<br\s*\/?>/gi, '\n')
			.replace(/<li\b[^>]*>/gi, '\n- ')
			.replace(new RegExp(`</?(?:${BLOCK_TAGS})\\b[^>]*>`, 'gi'), '\n')
			.replace(/<[^>]+>/g, '');
	}
	const lines = decodeEntities(text)
		// No-break spaces, zero-width spaces and word joiners.
		.replace(/[\u00a0\u200b\u2060\ufeff]/g, ' ')
		.split('\n')
		.map((line) => line.replace(/[ \t]+/g, ' ').trim());
	// A list item whose text came in a paragraph of its own: "-" then the text.
	const merged: string[] = [];
	for (const line of lines) {
		const previous = merged[merged.length - 1];
		if (previous === '-' && line) merged[merged.length - 1] = `- ${line}`;
		else if (line === '-' && previous === '-') continue;
		else merged.push(line);
	}
	// Blocks are apart by one blank line; the items of a list stay together.
	const kept = merged.filter((line, index) => line !== '-' && (line !== '' || merged[index - 1] !== ''));
	const isItem = (line: string | undefined): boolean => line?.startsWith('- ') ?? false;
	const tidy = kept
		.filter((line, index) => line !== '' || !(isItem(kept[index - 1]) && isItem(kept.slice(index + 1).find((next) => next !== ''))))
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
	return tidy.length > DESCRIPTION_MAX ? `${tidy.slice(0, DESCRIPTION_MAX).trimEnd()}…` : tidy;
}

export interface Chapter {
	/** `HH:MM:SS` or `MM:SS`, zero-padded. */
	time: string;
	title: string;
}

/** "(00:21:01) Texto", "(0:07:25) - Texto", "00:01:04 - Texto", "- 00:11:49: Texto". */
const CHAPTER_LINE = /^(?:[-•*]\s*)?[([]?(\d{1,2}(?::\d{1,2}){1,2})[)\]]?\s*(?:[-–—:|]\s*)?(\S.*)$/u;

function chapterOf(line: string): Chapter | null {
	const match = CHAPTER_LINE.exec(line.trim());
	if (!match) return null;
	const parts = (match[1] ?? '').split(':').map(Number);
	// Minutes and seconds below 60; hours only in a three-part time.
	if (parts.slice(1).some((part) => part >= 60)) return null;
	const title = (match[2] ?? '').trim();
	if (!/\p{L}/u.test(title)) return null;
	return { time: parts.map((part) => String(part).padStart(2, '0')).join(':'), title };
}

/** The chapters of a description: lines that start with a timestamp. Fewer than two is no list. */
export function chaptersOf(text: string): Chapter[] {
	const chapters = text
		.split('\n')
		.map(chapterOf)
		.filter((chapter): chapter is Chapter => chapter !== null);
	return chapters.length >= 2 ? chapters : [];
}

/** A short line right above the chapters that only names them ("MARCAÇÕES DE TEMPO", "Blocos"). */
function isChaptersLabel(line: string): boolean {
	const trimmed = line.trim();
	return trimmed.length > 0 && trimmed.length <= 40 && !/[.!?]$/.test(trimmed) && !trimmed.startsWith('- ');
}

/** The description without its chapters (and the label above them); unchanged without chapters. */
export function summaryOf(text: string): string {
	if (chaptersOf(text).length === 0) return text;
	const lines = text.split('\n');
	const kept: string[] = [];
	let chapterSeen = false;
	for (const line of lines) {
		if (chapterOf(line)) {
			// The label sits on the line before the first chapter of a block.
			if (!chapterSeen) {
				let index = kept.length - 1;
				while (index >= 0 && kept[index] === '') index--;
				if (index >= 0 && isChaptersLabel(kept[index] ?? '')) kept.splice(index);
			}
			chapterSeen = true;
			continue;
		}
		// Blank lines between chapters do not end the block.
		if (line.trim() !== '') chapterSeen = false;
		kept.push(line);
	}
	return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** "Ana Silva", "Thomás Zicman de Barros": a capitalized name of one to six words. */
function isName(text: string): boolean {
	const words = text.split(/\s+/);
	return words.length >= 1 && words.length <= 6 && text.length <= 60 && /^\p{Lu}[\p{L}'’.\- ]*$/u.test(text);
}

function namesOf(list: string): string[] {
	return list
		.split(/,\s*|\s+e\s+/)
		.map((name) => name.trim())
		.filter(isName);
}

/**
 * Guests named by the item: "Convidado: Ana Silva, jornalista…" or
 * "Convidados: Ana Silva, jornalista…, e Bia Souza, professora…" in the
 * description (the name is what comes before the first comma of each
 * guest), and "(com Ana e Bia)" at the end of the title.
 */
export function guestsOf(text: string, title: string): string[] {
	const found: string[] = [];
	const label = /(?:^|\n|[.!?]\s+)convidad[oa]s?\s*:\s*([^\n]+)/iu.exec(text);
	if (label) {
		// The sentence after the label (a "." inside "2.0" does not end it).
		const sentence = (label[1] ?? '').split(/[.!?]\s+(?=\p{Lu})/u)[0] ?? '';
		const guests = sentence.split(/;\s*(?:e\s+)?|,\s+e\s+/);
		for (const [index, guest] of guests.entries()) {
			const name = guest.split(',')[0]?.trim() ?? '';
			// "Convidados: Ana Silva e Bia Souza", without descriptions.
			if (index === 0 && guests.length === 1 && !guest.includes(',')) found.push(...namesOf(guest.replace(/\.$/, '')));
			else if (isName(name)) found.push(name);
		}
	}
	const together = /\(com\s+([^)]+)\)\s*$/iu.exec(title.trim());
	if (together) found.push(...namesOf(together[1] ?? ''));
	return found.filter((name, index) => found.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === index);
}

const URL_IN_TEXT = /https?:\/\/[^\s<>"]+/g;
/** Every character Markdown or Obsidian could read as syntax (links, tags, embeds, HTML, math, comments…). */
const SPECIAL = /[\\`*_[\]<>#|$~=^%{}]/g;

/**
 * Feed text as literal Markdown: syntax characters get a backslash (bare
 * URLs are left as they are, so they stay readable), and a line that would
 * start a numbered list or a quote does not.
 */
export function escapeMarkdown(text: string): string {
	return text
		.split('\n')
		.map((line) => {
			let out = '';
			let last = 0;
			for (const match of line.matchAll(URL_IN_TEXT)) {
				const index = match.index ?? 0;
				out += line.slice(last, index).replace(SPECIAL, '\\$&');
				out += match[0];
				last = index + match[0].length;
			}
			out += line.slice(last).replace(SPECIAL, '\\$&');
			return out.replace(/^(\s*\d+)\.(\s)/, '$1\\.$2').replace(/^(\s*)\+(\s)/, '$1\\+$2');
		})
		.join('\n');
}

/** `- [00:21:01] Texto` lines for the chapters section. */
export function chapterLines(chapters: readonly Chapter[]): string[] {
	return chapters.map((chapter) => `- [${chapter.time}] ${escapeMarkdown(chapter.title)}`);
}

/** An empty bullet of the template under the chapters heading: `- `, `- [00:00] `. */
const PLACEHOLDER = /^\s*-\s*(?:\[[\d:]*\])?\s*$/;

/**
 * The body with the chapters under `## Trechos`: they take the place of the
 * template's empty bullets. Without that heading, the section goes at the end.
 */
export function withChapters(body: string, lines: readonly string[]): string {
	if (lines.length === 0) return body;
	const rows = body.split('\n');
	const heading = rows.findIndex((row) => row.trim() === CHAPTERS_HEADING);
	if (heading === -1) return `${withNewline(body)}\n${CHAPTERS_HEADING}\n${lines.join('\n')}\n`;
	let end = heading + 1;
	while (end < rows.length && !/^#{1,6}\s/.test(rows[end] ?? '')) end++;
	// What the section already had, without the empty bullets and blank lines.
	const kept = rows.slice(heading + 1, end).filter((row) => row.trim() !== '' && !PLACEHOLDER.test(row));
	const after = rows.slice(end);
	const joined = [...rows.slice(0, heading + 1), ...lines, ...kept, ...(after.length > 0 ? [''] : []), ...after].join('\n');
	return joined.endsWith('\n') ? joined : `${joined}\n`;
}

/** The body with the description in a section of its own, at the end. */
export function withDescription(body: string, text: string): string {
	const description = text.trim();
	if (!description) return body;
	return `${withNewline(body)}\n${DESCRIPTION_HEADING}\n\n${escapeMarkdown(description)}\n`;
}

/** The body ending in exactly one line break (the template's empty bullets keep their space). */
function withNewline(body: string): string {
	return `${body.replace(/\n+$/, '')}\n`;
}
