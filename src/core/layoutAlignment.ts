import { NodeLayout, RESOLUTION_MAP, ResolutionPreset, UINode } from '../types/schema';
import { computeNodeRect, rectToLayoutPatch } from './schemaValidator';

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CanvasAlignMode = 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom';
export type MultiAlignMode = CanvasAlignMode | 'distribute-h' | 'distribute-v';
export type ZOrderAction = 'front' | 'back' | 'forward' | 'backward';

/**
 * Compute a new integer-aligned rectangle snapped to the specified edge or center
 * of a container/canvas bounds.
 */
export function computeAlignedRect(
  rect: RectBox,
  boundsWidth: number,
  boundsHeight: number,
  mode: CanvasAlignMode,
  margin = 0
): RectBox {
  const safeMargin = Math.max(0, Math.round(margin));
  let x = rect.x;
  let y = rect.y;

  switch (mode) {
    case 'left':
      x = safeMargin;
      break;
    case 'center-h':
      x = Math.round((boundsWidth - rect.width) / 2);
      break;
    case 'right':
      x = Math.round(boundsWidth - rect.width - safeMargin);
      break;
    case 'top':
      y = safeMargin;
      break;
    case 'center-v':
      y = Math.round((boundsHeight - rect.height) / 2);
      break;
    case 'bottom':
      y = Math.round(boundsHeight - rect.height - safeMargin);
      break;
  }

  return { x, y, width: rect.width, height: rect.height };
}

/**
 * Align a root UI node to the canvas bounds while preserving its current layout mode
 * ('absolute', 'anchor', or 'percent').
 */
export function alignNodeToCanvas(
  node: UINode,
  resolution: ResolutionPreset,
  mode: CanvasAlignMode,
  margin = 0
): Partial<NodeLayout> {
  const { width: canvasW, height: canvasH } = RESOLUTION_MAP[resolution];
  const currentRect = computeNodeRect(node, resolution);
  const nextRect = computeAlignedRect(currentRect, canvasW, canvasH, mode, margin);
  return rectToLayoutPatch(node.layout, nextRect, resolution);
}

/**
 * Align or evenly distribute 2+ unlocked root nodes relative to their collective bounding box.
 */
export function alignMultipleNodes(
  nodes: UINode[],
  targetIds: string[],
  resolution: ResolutionPreset,
  mode: MultiAlignMode
): Record<string, Partial<NodeLayout>> {
  const idSet = new Set(targetIds);
  const targets = nodes.filter((n) => idSet.has(n.id) && n.parentId === null && !n.locked);
  if (targets.length < 2) return {};

  const items = targets.map((node) => ({
    node,
    rect: computeNodeRect(node, resolution),
  }));

  const patches: Record<string, Partial<NodeLayout>> = {};

  if (mode === 'distribute-h') {
    if (items.length < 3) return {};
    const sorted = [...items].sort((a, b) => a.rect.x - b.rect.x || a.node.id.localeCompare(b.node.id));
    const minX = sorted[0].rect.x;
    const maxRight = Math.max(...sorted.map((i) => i.rect.x + i.rect.width));
    const totalW = sorted.reduce((acc, i) => acc + i.rect.width, 0);
    const gap = (maxRight - minX - totalW) / (sorted.length - 1);
    let cursor = minX;
    for (const item of sorted) {
      const nextRect = { ...item.rect, x: Math.round(cursor) };
      patches[item.node.id] = rectToLayoutPatch(item.node.layout, nextRect, resolution);
      cursor += item.rect.width + gap;
    }
    return patches;
  }

  if (mode === 'distribute-v') {
    if (items.length < 3) return {};
    const sorted = [...items].sort((a, b) => a.rect.y - b.rect.y || a.node.id.localeCompare(b.node.id));
    const minY = sorted[0].rect.y;
    const maxBottom = Math.max(...sorted.map((i) => i.rect.y + i.rect.height));
    const totalH = sorted.reduce((acc, i) => acc + i.rect.height, 0);
    const gap = (maxBottom - minY - totalH) / (sorted.length - 1);
    let cursor = minY;
    for (const item of sorted) {
      const nextRect = { ...item.rect, y: Math.round(cursor) };
      patches[item.node.id] = rectToLayoutPatch(item.node.layout, nextRect, resolution);
      cursor += item.rect.height + gap;
    }
    return patches;
  }

  const minX = Math.min(...items.map((i) => i.rect.x));
  const maxRight = Math.max(...items.map((i) => i.rect.x + i.rect.width));
  const minY = Math.min(...items.map((i) => i.rect.y));
  const maxBottom = Math.max(...items.map((i) => i.rect.y + i.rect.height));
  const centerX = (minX + maxRight) / 2;
  const centerY = (minY + maxBottom) / 2;

  for (const item of items) {
    let x = item.rect.x;
    let y = item.rect.y;
    if (mode === 'left') x = minX;
    else if (mode === 'center-h') x = Math.round(centerX - item.rect.width / 2);
    else if (mode === 'right') x = Math.round(maxRight - item.rect.width);
    else if (mode === 'top') y = minY;
    else if (mode === 'center-v') y = Math.round(centerY - item.rect.height / 2);
    else if (mode === 'bottom') y = Math.round(maxBottom - item.rect.height);

    const nextRect = { ...item.rect, x, y };
    patches[item.node.id] = rectToLayoutPatch(item.node.layout, nextRect, resolution);
  }
  return patches;
}

/**
 * Reorder a node's zIndex among its direct siblings (same parentId), returning a
 * deterministic map of nodeId -> normalized zIndex (1..N) with zero collisions.
 */
export function computeZIndexReorder(
  nodes: UINode[],
  targetId: string,
  action: ZOrderAction
): Record<string, number> {
  const target = nodes.find((n) => n.id === targetId);
  if (!target) return {};

  const siblings = nodes
    .filter((n) => n.parentId === target.parentId)
    .sort((a, b) => a.zIndex - b.zIndex || a.id.localeCompare(b.id));

  const idx = siblings.findIndex((n) => n.id === targetId);
  if (idx === -1) return {};

  const ordered = siblings.slice();
  const [picked] = ordered.splice(idx, 1);

  switch (action) {
    case 'front':
      ordered.push(picked);
      break;
    case 'back':
      ordered.unshift(picked);
      break;
    case 'forward':
      ordered.splice(Math.min(ordered.length, idx + 1), 0, picked);
      break;
    case 'backward':
      ordered.splice(Math.max(0, idx - 1), 0, picked);
      break;
  }

  const result: Record<string, number> = {};
  ordered.forEach((n, i) => {
    result[n.id] = i + 1;
  });
  return result;
}
