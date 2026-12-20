import { NodeLayout, RESOLUTION_MAP, ResolutionPreset, UINode } from '../types/schema';
import { computeNodeRect, rectToLayoutPatch } from './schemaValidator';

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CanvasAlignMode = 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom';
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
