import { describe, expect, it } from 'vitest';
import { createDefaultLayout, createDefaultStyle } from '../defaultTemplates';
import { UINode } from '../../types/schema';
import { alignNodeToCanvas, computeAlignedRect, computeZIndexReorder } from '../layoutAlignment';
import { computeNodeRect } from '../schemaValidator';

function makeTestNode(overrides: Partial<UINode> = {}): UINode {
  return {
    id: overrides.id ?? 'n1',
    name: overrides.name ?? 'Node',
    type: overrides.type ?? 'window',
    parentId: overrides.parentId ?? null,
    zIndex: overrides.zIndex ?? 1,
    visibleCondition: { type: 'always' },
    layout: overrides.layout ?? createDefaultLayout({ x: 50, y: 60, width: 200, height: 100 }),
    style: createDefaultStyle(),
    action: { type: 'none' },
    dataBinding: { source: 'static' },
  };
}

describe('layoutAlignment', () => {
  it('aligns rectangles accurately to all 6 canvas edges and centers', () => {
    const base = { x: 75, y: 90, width: 200, height: 100 };
    expect(computeAlignedRect(base, 816, 624, 'left')).toEqual({ x: 0, y: 90, width: 200, height: 100 });
    expect(computeAlignedRect(base, 816, 624, 'center-h')).toEqual({ x: 308, y: 90, width: 200, height: 100 });
    expect(computeAlignedRect(base, 816, 624, 'right')).toEqual({ x: 616, y: 90, width: 200, height: 100 });
    expect(computeAlignedRect(base, 816, 624, 'top')).toEqual({ x: 75, y: 0, width: 200, height: 100 });
    expect(computeAlignedRect(base, 816, 624, 'center-v')).toEqual({ x: 75, y: 262, width: 200, height: 100 });
    expect(computeAlignedRect(base, 816, 624, 'bottom')).toEqual({ x: 75, y: 524, width: 200, height: 100 });
  });

  it('respects optional margin when aligning to edges', () => {
    const base = { x: 100, y: 100, width: 200, height: 80 };
    expect(computeAlignedRect(base, 816, 624, 'left', 16).x).toBe(16);
    expect(computeAlignedRect(base, 816, 624, 'right', 16).x).toBe(600);
    expect(computeAlignedRect(base, 816, 624, 'top', 16).y).toBe(16);
    expect(computeAlignedRect(base, 816, 624, 'bottom', 16).y).toBe(528);
  });

  it('preserves absolute, anchor, and percent layout modes when aligning nodes', () => {
    const absNode = makeTestNode({
      layout: createDefaultLayout({ mode: 'absolute', x: 10, y: 20, width: 200, height: 100 }),
    });
    const absPatch = alignNodeToCanvas(absNode, '816x624', 'center-h');
    const absAfter = computeNodeRect({ ...absNode, layout: { ...absNode.layout, ...absPatch } }, '816x624');
    expect(absAfter.x).toBe(308);

    const anchorNode = makeTestNode({
      layout: createDefaultLayout({ mode: 'anchor', anchor: 'bottom-right', x: 24, y: 24, width: 200, height: 100 }),
    });
    const anchorPatch = alignNodeToCanvas(anchorNode, '816x624', 'center-v');
    const anchorAfter = computeNodeRect({ ...anchorNode, layout: { ...anchorNode.layout, ...anchorPatch } }, '816x624');
    expect(anchorAfter.y).toBe(262);

    const pctNode = makeTestNode({
      layout: createDefaultLayout({ mode: 'percent', xPct: 10, yPct: 10, wPct: 25, hPct: 20 }),
    });
    const pctPatch = alignNodeToCanvas(pctNode, '816x624', 'right');
    const pctAfter = computeNodeRect({ ...pctNode, layout: { ...pctNode.layout, ...pctPatch } }, '816x624');
    expect(Math.abs(pctAfter.x + pctAfter.width - 816)).toBeLessThanOrEqual(1);
  });

  it('reorders zIndex cleanly for front, back, forward, and backward without affecting non-siblings', () => {
    const nodes: UINode[] = [
      makeTestNode({ id: 'a', parentId: null, zIndex: 1 }),
      makeTestNode({ id: 'b', parentId: null, zIndex: 2 }),
      makeTestNode({ id: 'c', parentId: null, zIndex: 3 }),
      makeTestNode({ id: 'child', parentId: 'a', zIndex: 10 }),
    ];

    expect(computeZIndexReorder(nodes, 'a', 'front')).toEqual({ b: 1, c: 2, a: 3 });
    expect(computeZIndexReorder(nodes, 'c', 'back')).toEqual({ c: 1, a: 2, b: 3 });
    expect(computeZIndexReorder(nodes, 'a', 'forward')).toEqual({ b: 1, a: 2, c: 3 });
    expect(computeZIndexReorder(nodes, 'c', 'backward')).toEqual({ a: 1, c: 2, b: 3 });
    // Edge clamp: moving front-most forward stays at top
    expect(computeZIndexReorder(nodes, 'c', 'front')).toEqual({ a: 1, b: 2, c: 3 });
    // Non-sibling 'child' is excluded from root reorder map
    expect(computeZIndexReorder(nodes, 'b', 'front').child).toBeUndefined();
  });
});
