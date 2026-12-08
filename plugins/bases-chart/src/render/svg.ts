/** Small helpers to build the SVG with Obsidian's createSvg; text always goes in as text. */

export type Attrs = Record<string, string | number>;

/** Two decimals are plenty for pixels and keep the markup short. */
export const px = (value: number): number => Math.round(value * 100) / 100;

export function svgEl<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, cls: string | string[] | null, attr: Attrs): SVGElementTagNameMap[K] {
	return parent.createSvg(tag, cls === null ? { attr } : { cls, attr });
}

export function svgText(parent: Element, cls: string | string[], text: string, attr: Attrs): SVGTextElement {
	const el = svgEl(parent, 'text', cls, attr);
	el.setText(text);
	return el;
}
