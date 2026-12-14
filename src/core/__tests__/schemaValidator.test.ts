import { describe, expect, it } from 'vitest';
import { createDefaultLayout, createDefaultProject, createDefaultStyle } from '../defaultTemplates';
import { parseMZColorCode, resolveDisplayColor } from '../mzColors';
import {
  computeNodeRect,
  computeSnapPosition,
  findOutOfBoundsNodes,
  findOverlappingNodes,
  rectToLayoutPatch,
  validateProject,
} from '../schemaValidator';
import { applyThemeToNode, UI_THEME_PRESETS } from '../themePresets';
import type { UINode } from '../../types/schema';

describe('schemaValidator, snapping, themes & mzColors', () => {
  it('validates the default 7-template project cleanly with zero out-of-bounds or overlaps at 816x624', () => {
    const project = createDefaultProject();
    const result = validateProject(project);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);

    for (const page of project.pages) {
      expect(findOutOfBoundsNodes(page, '816x624')).toEqual([]);
      expect(findOverlappingNodes(page, '816x624')).toEqual([]);
    }

    const roundTrip = JSON.parse(JSON.stringify(project));
    expect(validateProject(roundTrip).valid).toBe(true);
  });

  it('computes anchor coordinates, flags out-of-bounds, and converts rects back to anchor/percent layouts', () => {
    const centeredNode: UINode = {
      id: 'n_center',
      name: 'Centered',
      type: 'window',
      parentId: null,
      zIndex: 1,
      visibleCondition: { type: 'always' },
      layout: createDefaultLayout({ mode: 'anchor', anchor: 'center', x: 0, y: 0, width: 200, height: 100 }),
      style: createDefaultStyle(),
      action: { type: 'none' },
      dataBinding: { source: 'static' },
    };

    const rect = computeNodeRect(centeredNode, '816x624');
    expect(rect.x).toBe(308);
    expect(rect.y).toBe(262);
    expect(rect.outOfBounds).toBe(false);

    const anchorPatch = rectToLayoutPatch(
      centeredNode.layout,
      { x: 328, y: 252, width: 220, height: 110 },
      '816x624'
    );
    expect(anchorPatch.x).toBe(30);
    expect(anchorPatch.y).toBe(-5);

    const oobNode: UINode = {
      ...centeredNode,
      id: 'n_oob',
      layout: createDefaultLayout({ mode: 'absolute', x: 750, y: 20, width: 200, height: 100 }),
    };

    const page = { ...createDefaultProject().pages[0], nodes: [centeredNode, oobNode] };
    expect(findOutOfBoundsNodes(page, '816x624')).toEqual(['n_oob']);
    expect(findOutOfBoundsNodes(page, '1280x720')).toEqual([]);
  });

  it('detects overlapping sibling root nodes and snaps dragged nodes to canvas center', () => {
    const nodeA: UINode = {
      id: 'a',
      name: 'A',
      type: 'window',
      parentId: null,
      zIndex: 1,
      visibleCondition: { type: 'always' },
      layout: createDefaultLayout({ x: 100, y: 100, width: 200, height: 100 }),
      style: createDefaultStyle(),
      action: { type: 'none' },
      dataBinding: { source: 'static' },
    };
    const nodeB: UINode = {
      ...nodeA,
      id: 'b',
      layout: createDefaultLayout({ x: 250, y: 150, width: 200, height: 100 }),
    };
    const page = { ...createDefaultProject().pages[0], nodes: [nodeA, nodeB] };

    expect(findOverlappingNodes(page, '816x624')).toEqual([{ aId: 'a', bId: 'b' }]);

    // Canvas center X for 816 is 408; a 200px wide box centered has x = 308. Candidate 311 is within 6px threshold.
    const snapped = computeSnapPosition('a', { x: 311, y: 200, width: 200, height: 100 }, page, '816x624', 6);
    expect(snapped.x).toBe(308);
    expect(snapped.guides.some((g) => g.orientation === 'vertical' && g.position === 408)).toBe(true);
  });

  it('applies theme presets while keeping text/container transparent', () => {
    const theme = UI_THEME_PRESETS[1]; // dark_gold_fantasy
    const project = createDefaultProject();
    const titlePage = project.pages[0];
    const themed = titlePage.nodes.map((n) => applyThemeToNode(n, theme));

    const logo = themed.find((n) => n.id === 'title_logo')!;
    const panel = themed.find((n) => n.id === 'title_cmd_panel')!;
    expect(logo.style.backgroundColor).toBe('transparent');
    expect(panel.style.backgroundColor).toBe(theme.windowBg);
    expect(panel.style.borderColor).toBe(theme.borderColor);
  });

  it('resolves MZ system color codes \\C[0]-\\C[31] and raw hex values', () => {
    expect(parseMZColorCode('\\C[14]')).toBe(14);
    expect(resolveDisplayColor('\\C[14]')).toBe('#ffcc20');
    expect(resolveDisplayColor('#123456')).toBe('#123456');
    expect(parseMZColorCode('\\C[99]')).toBeNull();
  });
});
