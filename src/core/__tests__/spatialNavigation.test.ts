import { describe, expect, it } from 'vitest';
import { createDefaultLayout, createDefaultProject, createDefaultStyle } from '../defaultTemplates';
import {
  computePageNodeRects,
  findSpatialNeighbor,
  type SpatialNavItem,
} from '../spatialNavigation';
import type { UIPage } from '../../types/schema';

describe('spatialNavigation', () => {
  const grid3x3: SpatialNavItem[] = [
    { id: 'r0c0', rect: { x: 0, y: 0, width: 100, height: 40 } },
    { id: 'r0c1', rect: { x: 140, y: 0, width: 100, height: 40 } },
    { id: 'r0c2', rect: { x: 280, y: 0, width: 100, height: 40 } },
    { id: 'r1c0', rect: { x: 0, y: 80, width: 100, height: 40 } },
    { id: 'r1c1', rect: { x: 140, y: 80, width: 100, height: 40 } },
    { id: 'r1c2', rect: { x: 280, y: 80, width: 100, height: 40 } },
    { id: 'r2c0', rect: { x: 0, y: 160, width: 100, height: 40 } },
    { id: 'r2c1', rect: { x: 140, y: 160, width: 100, height: 40 } },
    { id: 'r2c2', rect: { x: 280, y: 160, width: 100, height: 40 } },
  ];

  it('navigates all 4 directions accurately on a 3x3 grid', () => {
    expect(findSpatialNeighbor(grid3x3, 'r1c1', 'up')).toBe('r0c1');
    expect(findSpatialNeighbor(grid3x3, 'r1c1', 'down')).toBe('r2c1');
    expect(findSpatialNeighbor(grid3x3, 'r1c1', 'left')).toBe('r1c0');
    expect(findSpatialNeighbor(grid3x3, 'r1c1', 'right')).toBe('r1c2');
  });

  it('wraps around along the same lane when wrap=true and stays put when wrap=false', () => {
    // Wrap enabled (default)
    expect(findSpatialNeighbor(grid3x3, 'r0c1', 'up', { wrap: true })).toBe('r2c1');
    expect(findSpatialNeighbor(grid3x3, 'r2c1', 'down', { wrap: true })).toBe('r0c1');
    expect(findSpatialNeighbor(grid3x3, 'r1c0', 'left', { wrap: true })).toBe('r1c2');
    expect(findSpatialNeighbor(grid3x3, 'r1c2', 'right', { wrap: true })).toBe('r1c0');

    // Wrap disabled
    expect(findSpatialNeighbor(grid3x3, 'r0c1', 'up', { wrap: false })).toBe('r0c1');
    expect(findSpatialNeighbor(grid3x3, 'r2c1', 'down', { wrap: false })).toBe('r2c1');
    expect(findSpatialNeighbor(grid3x3, 'r1c0', 'left', { wrap: false })).toBe('r1c0');
    expect(findSpatialNeighbor(grid3x3, 'r1c2', 'right', { wrap: false })).toBe('r1c2');
  });

  it('prefers aligned cross-axis neighbors over closer diagonals, and falls back to diagonal when needed', () => {
    const items: SpatialNavItem[] = [
      { id: 'top', rect: { x: 100, y: 0, width: 100, height: 40 } },
      // Diagonally down-right, slightly smaller vertical delta (70px) but far horizontally (180px)
      { id: 'diag', rect: { x: 280, y: 70, width: 100, height: 40 } },
      // Directly below, slightly larger vertical delta (110px) but 0 horizontal offset
      { id: 'aligned', rect: { x: 100, y: 110, width: 100, height: 40 } },
    ];
    expect(findSpatialNeighbor(items, 'top', 'down')).toBe('aligned');

    // When no aligned button exists below, falls back to diagonal candidate
    const diagonalOnly = items.filter((item) => item.id !== 'aligned');
    expect(findSpatialNeighbor(diagonalOnly, 'top', 'down')).toBe('diag');
  });

  it('computes nested grid and column rectangles via computePageNodeRects', () => {
    const project = createDefaultProject();
    const titlePage = project.pages.find((p) => p.id === 'page_title')!;
    const titleRects = computePageNodeRects(titlePage, '816x624');
    const titleButtons = titlePage.nodes.filter((n) => n.type === 'button');
    expect(titleButtons.length).toBeGreaterThanOrEqual(3);
    for (const btn of titleButtons) {
      const r = titleRects.get(btn.id);
      expect(r).toBeDefined();
      expect(r!.width).toBeGreaterThan(0);
      expect(r!.height).toBeGreaterThan(0);
    }

    // Synthetic 2-column grid container
    const gridPage: UIPage = {
      id: 'page_grid_test',
      name: 'Grid Test',
      moduleGroup: 'menu',
      targetScene: 'Custom_Overlay',
      isBuiltIn: false,
      nodes: [
        {
          id: 'grid_root',
          name: 'Grid Root',
          type: 'window',
          parentId: null,
          zIndex: 1,
          visibleCondition: { type: 'always' },
          layout: createDefaultLayout({
            x: 40,
            y: 40,
            width: 400,
            height: 200,
            flexDirection: 'grid',
            gridColumns: 2,
            padding: 10,
            gap: 10,
          }),
          style: createDefaultStyle(),
          action: { type: 'none' },
          dataBinding: { source: 'static' },
        },
        ...['b1', 'b2', 'b3', 'b4'].map((id, idx) => ({
          id,
          name: id,
          type: 'button' as const,
          parentId: 'grid_root',
          zIndex: idx + 1,
          visibleCondition: { type: 'always' as const },
          layout: createDefaultLayout({ x: 0, y: 0, width: 120, height: 44 }),
          style: createDefaultStyle(),
          action: { type: 'none' as const },
          dataBinding: { source: 'static' as const },
        })),
      ],
    };

    const rects = computePageNodeRects(gridPage, '816x624');
    const navItems = ['b1', 'b2', 'b3', 'b4'].map((id) => ({ id, rect: rects.get(id)! }));
    expect(findSpatialNeighbor(navItems, 'b1', 'right')).toBe('b2');
    expect(findSpatialNeighbor(navItems, 'b1', 'down')).toBe('b3');
    expect(findSpatialNeighbor(navItems, 'b4', 'left')).toBe('b3');
    expect(findSpatialNeighbor(navItems, 'b4', 'up')).toBe('b2');
  });
});
