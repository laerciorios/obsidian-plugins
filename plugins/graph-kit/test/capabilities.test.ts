import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkCapability } from '../src/graph-internals/capabilities';
import type { OpenGraph } from '../src/graph-internals/views';

/** A node as the graph builds it: `text` only appears once initGraphics drew it. */
class FakeNode {
	rendered = false;
	text?: { text: string };
	constructor(readonly id: string, readonly type = '') {}
	getDisplayText(): string {
		return this.id;
	}
	initGraphics(): boolean {
		this.rendered = true;
		this.text = { text: this.id };
		return true;
	}
	clearGraphics(): void {
		this.rendered = false;
	}
}

function graph(nodes: FakeNode[]): OpenGraph {
	const renderer = { nodes, links: [], changed() {}, setData() {} };
	return { kind: 'global', renderer, contentEl: {}, engine: null } as unknown as OpenGraph;
}

describe('nodeText capability', () => {
	test('pending while no node was drawn yet, instead of missing', () => {
		assert.deepEqual(checkCapability('nodeText', graph([new FakeNode('a.md'), new FakeNode('b.md')])), { status: 'pending' });
	});

	test('ok when some node was drawn, even if the first was not', () => {
		const drawn = new FakeNode('b.md');
		drawn.initGraphics();
		assert.deepEqual(checkCapability('nodeText', graph([new FakeNode('a.md'), drawn])), { status: 'ok' });
	});

	test('missing when a drawn node has no text', () => {
		const drawn = new FakeNode('a.md');
		drawn.rendered = true;
		assert.equal(checkCapability('nodeText', graph([drawn])).status, 'missing');
	});
});
