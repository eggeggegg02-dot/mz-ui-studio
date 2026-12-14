import { RESOLUTION_MAP, type MZUIProject, type NodeLayout, type ResolutionPreset, type UINode, type UIPage } from '../types/schema';

export interface ValidationIssue {
  level: 'error' | 'warning';
  pageId?: string;
  nodeId?: string;
  message: string;
}

export function validateProject(project: unknown): { valid: boolean; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];

  if (!project || typeof project !== 'object') {
    return { valid: false, issues: [{ level: 'error', message: '專案檔必須為 JSON 物件。' }] };
  }

  const p = project as Partial<MZUIProject>;
  if (p.schemaVersion !== '1.0.0') {
    issues.push({ level: 'error', message: `不支援的 schemaVersion：${String(p.schemaVersion)}` });
  }
  if (!p.name || typeof p.name !== 'string') {
    issues.push({ level: 'error', message: '缺少專案名稱 (name)。' });
  }
  if (!Array.isArray(p.pages) || p.pages.length === 0) {
    issues.push({ level: 'error', message: '專案至少需要包含 1 個頁面 (pages)。' });
  } else {
    const pageIds = new Set<string>();
    for (const page of p.pages) {
      if (!page.id) {
        issues.push({ level: 'error', message: '存在缺少 id 的頁面。' });
        continue;
      }
      if (pageIds.has(page.id)) {
        issues.push({ level: 'error', pageId: page.id, message: `重複的頁面 ID：${page.id}` });
      }
      pageIds.add(page.id);

      const nodeIds = new Set<string>();
      for (const node of page.nodes ?? []) {
        if (nodeIds.has(node.id)) {
          issues.push({
            level: 'error',
            pageId: page.id,
            nodeId: node.id,
            message: `頁面 ${page.name} 存在重複的節點 ID：${node.id}`,
          });
        }
        nodeIds.add(node.id);
      }

      for (const node of page.nodes ?? []) {
        if (node.parentId && !nodeIds.has(node.parentId)) {
          issues.push({
            level: 'warning',
            pageId: page.id,
            nodeId: node.id,
            message: `節點「${node.name}」指向不存在的父層 ID：${node.parentId}`,
          });
        }
      }
    }
  }

  return {
    valid: !issues.some((i) => i.level === 'error'),
    issues,
  };
}

export interface ComputedRect {
  x: number;
  y: number;
  width: number;
  height: number;
  outOfBounds: boolean;
}

/**
 * Computes the absolute pixel rectangle for a top-level node on the target canvas resolution.
 */
export function computeNodeRect(node: UINode, resolution: ResolutionPreset): ComputedRect {
  const { width: canvasW, height: canvasH } = RESOLUTION_MAP[resolution];
  const { layout } = node;

  let width = layout.width;
  let height = layout.height;
  let x = layout.x;
  let y = layout.y;

  if (layout.mode === 'percent') {
    width = Math.round(((layout.wPct ?? 25) / 100) * canvasW);
    height = Math.round(((layout.hPct ?? 20) / 100) * canvasH);
    x = Math.round(((layout.xPct ?? 0) / 100) * canvasW);
    y = Math.round(((layout.yPct ?? 0) / 100) * canvasH);
  } else if (layout.mode === 'anchor') {
    const [vAlign, hAlign] = layout.anchor.split('-') as [string, string | undefined];
    const horizontal = hAlign ?? (vAlign === 'center' ? 'center' : 'left');
    const vertical = vAlign;

    if (horizontal === 'center') {
      x = Math.round((canvasW - width) / 2) + layout.x;
    } else if (horizontal === 'right') {
      x = canvasW - width - layout.x;
    }

    if (vertical === 'center') {
      y = Math.round((canvasH - height) / 2) + layout.y;
    } else if (vertical === 'bottom') {
      y = canvasH - height - layout.y;
    }
  }

  const outOfBounds = x < 0 || y < 0 || x + width > canvasW || y + height > canvasH;
  return { x, y, width, height, outOfBounds };
}

/**
 * Converts an updated canvas pixel rectangle back into the node's layout fields
 * while preserving its positioning mode (absolute / anchor / percent).
 */
export function rectToLayoutPatch(
  layout: NodeLayout,
  nextRect: { x: number; y: number; width: number; height: number },
  resolution: ResolutionPreset
): Partial<NodeLayout> {
  const { width: canvasW, height: canvasH } = RESOLUTION_MAP[resolution];
  const width = Math.max(24, Math.round(nextRect.width));
  const height = Math.max(20, Math.round(nextRect.height));
  const x = Math.round(nextRect.x);
  const y = Math.round(nextRect.y);

  if (layout.mode === 'percent') {
    return {
      width,
      height,
      xPct: Number(((x / canvasW) * 100).toFixed(2)),
      yPct: Number(((y / canvasH) * 100).toFixed(2)),
      wPct: Number(((width / canvasW) * 100).toFixed(2)),
      hPct: Number(((height / canvasH) * 100).toFixed(2)),
    };
  }

  if (layout.mode === 'anchor') {
    const [vAlign, hAlign] = layout.anchor.split('-') as [string, string | undefined];
    const horizontal = hAlign ?? (vAlign === 'center' ? 'center' : 'left');
    const vertical = vAlign;

    let offsetX = x;
    if (horizontal === 'center') offsetX = x - Math.round((canvasW - width) / 2);
    else if (horizontal === 'right') offsetX = canvasW - width - x;

    let offsetY = y;
    if (vertical === 'center') offsetY = y - Math.round((canvasH - height) / 2);
    else if (vertical === 'bottom') offsetY = canvasH - height - y;

    return { x: offsetX, y: offsetY, width, height };
  }

  return { x, y, width, height };
}

export function findOutOfBoundsNodes(page: UIPage, resolution: ResolutionPreset): string[] {
  const flagged: string[] = [];
  for (const node of page.nodes) {
    if (node.parentId !== null) continue;
    const rect = computeNodeRect(node, resolution);
    if (rect.outOfBounds) {
      flagged.push(node.id);
    }
  }
  return flagged;
}

export interface OverlapPair {
  aId: string;
  bId: string;
}

/**
 * Detects overlapping top-level nodes on the same page (ignoring zero-overlap edge touches).
 */
export function findOverlappingNodes(page: UIPage, resolution: ResolutionPreset): OverlapPair[] {
  const roots = page.nodes.filter((n) => n.parentId === null);
  const rects = roots.map((n) => ({ id: n.id, rect: computeNodeRect(n, resolution) }));
  const pairs: OverlapPair[] = [];

  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const a = rects[i].rect;
      const b = rects[j].rect;
      const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
      const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
      if (overlapX && overlapY) {
        pairs.push({ aId: rects[i].id, bId: rects[j].id });
      }
    }
  }

  return pairs;
}

export interface SnapGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
}

export interface SnapResult {
  x: number;
  y: number;
  guides: SnapGuide[];
}

/**
 * Computes smart alignment snap guides against canvas edges/center and sibling root nodes.
 */
export function computeSnapPosition(
  movingId: string,
  candidate: { x: number; y: number; width: number; height: number },
  page: UIPage,
  resolution: ResolutionPreset,
  threshold = 6
): SnapResult {
  const { width: canvasW, height: canvasH } = RESOLUTION_MAP[resolution];
  const vTargets: number[] = [0, Math.round(canvasW / 2), canvasW, 16, canvasW - 16];
  const hTargets: number[] = [0, Math.round(canvasH / 2), canvasH, 16, canvasH - 16];

  for (const node of page.nodes) {
    if (node.parentId !== null || node.id === movingId) continue;
    const r = computeNodeRect(node, resolution);
    vTargets.push(r.x, Math.round(r.x + r.width / 2), r.x + r.width);
    hTargets.push(r.y, Math.round(r.y + r.height / 2), r.y + r.height);
  }

  let snappedX = candidate.x;
  let snappedY = candidate.y;
  const guides: SnapGuide[] = [];

  // Vertical snapping (left, center, right)
  let bestDx = threshold + 1;
  let bestVGuide: number | null = null;
  for (const target of vTargets) {
    const checks: { diff: number; nextX: number }[] = [
      { diff: Math.abs(candidate.x - target), nextX: target },
      { diff: Math.abs(candidate.x + candidate.width / 2 - target), nextX: Math.round(target - candidate.width / 2) },
      { diff: Math.abs(candidate.x + candidate.width - target), nextX: target - candidate.width },
    ];
    for (const c of checks) {
      if (c.diff < bestDx) {
        bestDx = c.diff;
        snappedX = c.nextX;
        bestVGuide = target;
      }
    }
  }
  if (bestVGuide !== null) {
    guides.push({ orientation: 'vertical', position: bestVGuide });
  }

  // Horizontal snapping (top, middle, bottom)
  let bestDy = threshold + 1;
  let bestHGuide: number | null = null;
  for (const target of hTargets) {
    const checks: { diff: number; nextY: number }[] = [
      { diff: Math.abs(candidate.y - target), nextY: target },
      { diff: Math.abs(candidate.y + candidate.height / 2 - target), nextY: Math.round(target - candidate.height / 2) },
      { diff: Math.abs(candidate.y + candidate.height - target), nextY: target - candidate.height },
    ];
    for (const c of checks) {
      if (c.diff < bestDy) {
        bestDy = c.diff;
        snappedY = c.nextY;
        bestHGuide = target;
      }
    }
  }
  if (bestHGuide !== null) {
    guides.push({ orientation: 'horizontal', position: bestHGuide });
  }

  return { x: snappedX, y: snappedY, guides };
}
