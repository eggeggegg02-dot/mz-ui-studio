import {
  RESOLUTION_MAP,
  type NodeLayout,
  type ResolutionPreset,
  type UINode,
  type UIPage,
} from '../types/schema';

export type SpatialDirection = 'up' | 'down' | 'left' | 'right';

export interface SpatialRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SpatialNavItem {
  id: string;
  rect: SpatialRect;
}

export interface SpatialNavOptions {
  /** When true (default), hitting an edge wraps to the opposite edge in the closest lane. */
  wrap?: boolean;
}

function computeLocalRect(
  layout: NodeLayout,
  parentRect: SpatialRect | null,
  canvasW: number,
  canvasH: number
): SpatialRect {
  const boxW = parentRect ? parentRect.width : canvasW;
  const boxH = parentRect ? parentRect.height : canvasH;
  let width = layout.width || 160;
  let height = layout.height || 40;
  let x = layout.x || 0;
  let y = layout.y || 0;

  if (layout.mode === 'percent') {
    width = Math.round(((layout.wPct ?? 25) / 100) * boxW);
    height = Math.round(((layout.hPct ?? 20) / 100) * boxH);
    x = Math.round(((layout.xPct ?? 0) / 100) * boxW);
    y = Math.round(((layout.yPct ?? 0) / 100) * boxH);
  } else if (layout.mode === 'anchor') {
    const [vertical, hAlign] = String(layout.anchor || 'top-left').split('-');
    const horizontal = hAlign || (vertical === 'center' ? 'center' : 'left');

    if (horizontal === 'center') x = Math.round((boxW - width) / 2) + (layout.x || 0);
    else if (horizontal === 'right') x = boxW - width - (layout.x || 0);

    if (vertical === 'center') y = Math.round((boxH - height) / 2) + (layout.y || 0);
    else if (vertical === 'bottom') y = boxH - height - (layout.y || 0);
  }

  if (parentRect) {
    x += parentRect.x;
    y += parentRect.y;
  }
  return { x, y, width, height };
}

/**
 * Computes absolute canvas rectangles for every node on a page (root + nested flex/grid children),
 * mirroring MZUI.computePageRects in MZ_CustomUI_Runtime.js.
 */
export function computePageNodeRects(
  page: UIPage,
  resolution: ResolutionPreset
): Map<string, SpatialRect> {
  const { width: canvasW, height: canvasH } = RESOLUTION_MAP[resolution];
  const rectMap = new Map<string, SpatialRect>();
  const roots = page.nodes
    .filter((n) => n.parentId === null)
    .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

  const layoutChildren = (parentNode: UINode, parentRect: SpatialRect) => {
    const children = page.nodes
      .filter((n) => n.parentId === parentNode.id)
      .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
    if (children.length === 0) return;

    const pad = parentNode.layout.padding || 0;
    const gap = parentNode.layout.gap || 0;
    const dir = parentNode.layout.flexDirection || 'none';
    const innerX = parentRect.x + pad;
    const innerY = parentRect.y + pad;
    const innerW = Math.max(16, parentRect.width - pad * 2);

    let cursorX = innerX;
    let cursorY = innerY;

    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      let cRect: SpatialRect;
      if (dir === 'column') {
        const cw = Math.min(child.layout.width || innerW, innerW);
        const ch = child.layout.height || 36;
        cRect = { x: innerX, y: cursorY, width: cw, height: ch };
        cursorY += ch + gap;
      } else if (dir === 'row') {
        const cw =
          child.layout.width ||
          Math.floor((innerW - gap * (children.length - 1)) / children.length);
        const ch = child.layout.height || Math.max(24, parentRect.height - pad * 2);
        cRect = { x: cursorX, y: innerY, width: cw, height: ch };
        cursorX += cw + gap;
      } else if (dir === 'grid') {
        const cols = Math.max(1, parentNode.layout.gridColumns || 2);
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cellW = Math.floor((innerW - gap * (cols - 1)) / cols);
        const cellH = child.layout.height || 40;
        cRect = {
          x: innerX + col * (cellW + gap),
          y: innerY + row * (cellH + gap),
          width: cellW,
          height: cellH,
        };
      } else {
        cRect = computeLocalRect(child.layout, parentRect, canvasW, canvasH);
      }
      rectMap.set(child.id, cRect);
      layoutChildren(child, cRect);
    }
  };

  for (const root of roots) {
    const r = computeLocalRect(root.layout, null, canvasW, canvasH);
    rectMap.set(root.id, r);
    layoutChildren(root, r);
  }
  return rectMap;
}

/**
 * Finds the best geometric neighbor in the requested 2D direction.
 * Prefers candidates overlapping on the cross axis (same column/row) before diagonal neighbors.
 */
export function findSpatialNeighbor(
  items: SpatialNavItem[],
  currentId: string | null,
  direction: SpatialDirection,
  options: SpatialNavOptions = {}
): string | null {
  if (items.length === 0) return null;
  const current = currentId ? items.find((item) => item.id === currentId) : null;
  if (!current) return items[0].id;
  if (items.length === 1) return current.id;

  const wrap = options.wrap !== false;
  const curRect = current.rect;
  const curCx = curRect.x + curRect.width / 2;
  const curCy = curRect.y + curRect.height / 2;
  const isVertical = direction === 'up' || direction === 'down';

  let bestForwardId: string | null = null;
  let bestForwardScore = Infinity;

  let bestWrapId: string | null = null;
  let bestWrapScore = Infinity;

  for (const item of items) {
    if (item.id === current.id) continue;
    const r = item.rect;
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const dx = cx - curCx;
    const dy = cy - curCy;

    let primary = 0;
    let cross = 0;
    if (direction === 'right') {
      primary = dx;
      cross = Math.abs(dy);
    } else if (direction === 'left') {
      primary = -dx;
      cross = Math.abs(dy);
    } else if (direction === 'down') {
      primary = dy;
      cross = Math.abs(dx);
    } else {
      primary = -dy;
      cross = Math.abs(dx);
    }

    if (primary > 2) {
      const overlapsCross = isVertical
        ? r.x < curRect.x + curRect.width && r.x + r.width > curRect.x
        : r.y < curRect.y + curRect.height && r.y + r.height > curRect.y;
      const score = primary + cross * (overlapsCross ? 1.5 : 3.5);
      if (score < bestForwardScore) {
        bestForwardScore = score;
        bestForwardId = item.id;
      }
    } else if (wrap && primary < -2) {
      // Opposite edge in the closest lane: lower cross distance & more negative primary (farther back) win
      const wrapScore = cross * 4 + primary;
      if (wrapScore < bestWrapScore) {
        bestWrapScore = wrapScore;
        bestWrapId = item.id;
      }
    }
  }

  if (bestForwardId) return bestForwardId;
  if (wrap && bestWrapId) return bestWrapId;
  return current.id;
}
