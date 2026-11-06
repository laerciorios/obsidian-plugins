/**
 * Tiny, deterministic YAML writer for new notes, in the style of the vault's
 * podcast notes (`title: "#543: …"`, `topics: [games]`, `number:` for
 * null), which stringifyYaml does not produce. Only flat `key: value` lines.
 * Feed text always goes through quote(): it is data, never YAML.
 */

export type YamlValue =
	| { type: 'quoted'; value: string }
	| { type: 'plain'; value: string }
	| { type: 'number'; value: number }
	| { type: 'boolean'; value: boolean }
	| { type: 'null' }
	| { type: 'list'; items: readonly string[]; quoted?: boolean };

export const yaml = {
	/** Always double-quoted: `"Hiro Tanabe"`, `""`. */
	quoted: (value: string): YamlValue => ({ type: 'quoted', value }),
	/** Unquoted when that is safe (`podcast-episode`, `Órbita`, `2026-03-04`); quoted otherwise. */
	plain: (value: string): YamlValue => ({ type: 'plain', value }),
	/** Literal number; null when missing. */
	number: (value: number | null): YamlValue => (value !== null && Number.isFinite(value) ? { type: 'number', value } : { type: 'null' }),
	/** A date, or `key:` with nothing when missing. */
	date: (value: string | null): YamlValue => (value ? { type: 'plain', value } : { type: 'null' }),
	boolean: (value: boolean): YamlValue => ({ type: 'boolean', value }),
	null: (): YamlValue => ({ type: 'null' }),
	/** Flow list, items unquoted when safe: `[games, current-affairs]`. */
	list: (items: readonly string[]): YamlValue => ({ type: 'list', items }),
	/** Flow list of double-quoted items: `["Laboratório Digital"]`. */
	quotedList: (items: readonly string[]): YamlValue => ({ type: 'list', items, quoted: true }),
};

const ESCAPES: Record<string, string> = { '\\': '\\\\', '"': '\\"', '\n': '\\n', '\r': '\\r', '\t': '\\t' };
// eslint-disable-next-line no-control-regex -- control characters are what gets escaped
const CONTROL = /[\u0000-\u001f\u007f]/;
// eslint-disable-next-line no-control-regex -- same set, plus backslash and quote
const TO_ESCAPE = /[\\"\u0000-\u001f\u007f]/g;

/** Double-quoted YAML scalar. Backslashes, quotes and control characters are escaped. */
export function quote(value: string): string {
	const escaped = value.replace(TO_ESCAPE, (char) => ESCAPES[char] ?? `\\x${char.charCodeAt(0).toString(16).padStart(2, '0')}`);
	return `"${escaped}"`;
}

/** Words YAML would read as booleans or null instead of text. */
const RESERVED = /^(?:true|false|yes|no|on|off|y|n|null|~)$/i;
const NUMERIC = /^[-+]?(?:\.?\d[\d_]*(?:\.\d*)?(?:e[-+]?\d+)?|\.inf|\.nan|0x[\da-f]+|0o[0-7]+)$/i;

/** True when `value` reads back as the same string without quotes (block context). */
export function isPlainSafe(value: string): boolean {
	if (!value || value !== value.trim() || RESERVED.test(value) || NUMERIC.test(value)) return false;
	// Indicators that change the meaning of the first character.
	if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(value)) return false;
	// Comments, quotes, "key: value" and a trailing colon.
	return !/(?:\s#|:\s|['"]|:$)/.test(value) && !CONTROL.test(value);
}

/** Items inside `[…]` also cannot contain the flow indicators. */
function listItem(item: string): string {
	return isPlainSafe(item) && !/[,[\]{}]/.test(item) ? item : quote(item);
}

function renderValue(value: YamlValue): string {
	switch (value.type) {
		case 'quoted':
			return quote(value.value);
		case 'plain':
			return isPlainSafe(value.value) ? value.value : quote(value.value);
		case 'number':
			return String(value.value);
		case 'boolean':
			return value.value ? 'true' : 'false';
		case 'null':
			return '';
		case 'list':
			return `[${value.items.map(value.quoted ? quote : listItem).join(', ')}]`;
	}
}

/** A YAML value for something parseYaml gave back (a template value the plugin does not set). */
export function valueFrom(raw: unknown): YamlValue {
	if (raw === null || raw === undefined) return yaml.null();
	if (typeof raw === 'number') return yaml.number(raw);
	if (typeof raw === 'boolean') return yaml.boolean(raw);
	if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? yaml.null() : yaml.plain(raw.toISOString().slice(0, 10));
	if (Array.isArray(raw)) return yaml.list(raw.filter((item) => item !== null && item !== undefined && typeof item !== 'object').map(String));
	if (typeof raw === 'string') return raw === '' ? yaml.quoted('') : yaml.plain(raw);
	return yaml.null();
}

export type YamlEntry = readonly [key: string, value: YamlValue];

/** One `key: value` line per entry, each ending in "\n". */
export function renderYaml(entries: readonly YamlEntry[]): string {
	return entries
		.map(([key, value]) => {
			const rendered = renderValue(value);
			return rendered ? `${key}: ${rendered}\n` : `${key}:\n`;
		})
		.join('');
}

/**
 * The frontmatter of a new note: the keys of the template in its order with
 * the plugin's values, template keys the plugin does not set with the
 * template's own values, then plugin keys the template lacks (in `fallbackOrder`).
 */
export function composeFrontmatter(
	templateKeys: readonly string[],
	templateValues: Readonly<Record<string, unknown>>,
	values: Readonly<Record<string, YamlValue>>,
	fallbackOrder: readonly string[],
): string {
	const entries: YamlEntry[] = [];
	const written = new Set<string>();
	const push = (key: string): void => {
		if (written.has(key)) return;
		written.add(key);
		const value = Object.prototype.hasOwnProperty.call(values, key) ? values[key] : valueFrom(templateValues[key]);
		entries.push([key, value ?? yaml.null()]);
	};
	for (const key of templateKeys) push(key);
	for (const key of fallbackOrder) if (Object.prototype.hasOwnProperty.call(values, key)) push(key);
	for (const key of Object.keys(values)) push(key);
	return `---\n${renderYaml(entries)}---\n`;
}
