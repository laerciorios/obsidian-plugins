import { PALETTE } from './types';
import type { ColorName } from './types';

const HEX = /^#[0-9a-f]{6}$/i;

/** Only `#RRGGBB` is accepted: the value ends up in a CSS property. */
export function isHexColor(value: string): boolean {
	return HEX.test(value.trim());
}

export interface ResolvedColor {
	/** CSS value for the series: a theme variable, or the custom hex. */
	css: string;
	/** The custom color was chosen but is not `#RRGGBB`: the accent is used instead. */
	invalidCustom: boolean;
}

const ACCENT = 'var(--color-accent)';

/** The series color: the theme accent, a `--color-*` of the Obsidian palette or a custom hex. */
export function resolveColor(name: ColorName, custom: string): ResolvedColor {
	if (name === 'custom') {
		return isHexColor(custom) ? { css: custom.trim().toLowerCase(), invalidCustom: false } : { css: ACCENT, invalidCustom: true };
	}
	if ((PALETTE as readonly string[]).includes(name)) return { css: `var(--color-${name})`, invalidCustom: false };
	return { css: ACCENT, invalidCustom: false };
}
