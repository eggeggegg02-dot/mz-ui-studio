import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultLayout, createDefaultProject, createDefaultStyle } from '../defaultTemplates';
import { alignMultipleNodes } from '../layoutAlignment';
import { compileMZRuntimePlugin } from '../mzCompiler';
import { useStudioStore } from '../../store/useStudioStore';
import type { UINode } from '../../types/schema';

function makeRootNode(id: string, x: number, y: number, w: number, h: number, locked = false): UINode {
  return {
    id,
    name: id,
    type: 'button',
    parentId: null,
    zIndex: 1,
    locked,
    visibleCondition: { type: 'always' },
    layout: createDefaultLayout({ x, y, width: w, height: h }),
    style: createDefaultStyle(),
    action: { type: 'none' },
    dataBinding: { source: 'static' },
  };
}

describe('v0.5 features: Icon/Face, Focus VFX & Custom SE, Multi-Select/Align/Lock/Copy-Paste', () => {
  beforeEach(() => {
    const fresh = createDefaultProject();
    useStudioStore.setState({
      project: fresh,
      activePageId: fresh.pages[0].id,
      selectedNodeId: fresh.pages[0].nodes[0]?.id ?? null,
      selectedNodeIds: fresh.pages[0].nodes[0]?.id ? [fresh.pages[0].nodes[0].id] : [],
      clipboardNodes: [],
      resolution: fresh.targetResolution,
      past: [],
      future: [],
      _isBatchingHistory: false,
    });
  });

  it('creates icon and face nodes with sensible MZ defaults', () => {
    useStudioStore.getState().addNode('icon');
    const iconId = useStudioStore.getState().selectedNodeId!;
    const iconNode = useStudioStore
      .getState()
      .project.pages[0].nodes.find((n) => n.id === iconId);
    expect(iconNode?.type).toBe('icon');
    expect(iconNode?.iconIndex).toBe(16);
    expect(iconNode?.layout.width).toBe(48);

    useStudioStore.getState().addNode('face');
    const faceId = useStudioStore.getState().selectedNodeId!;
    const faceNode = useStudioStore
      .getState()
      .project.pages[0].nodes.find((n) => n.id === faceId);
    expect(faceNode?.type).toBe('face');
    expect(faceNode?.faceSource).toBe('party');
    expect(faceNode?.layout.width).toBe(144);
    expect(faceNode?.dataBinding.partyIndex).toBe(1);
  });

  it('aligns and distributes multiple unlocked root nodes while skipping locked nodes', () => {
    const nodes = [
      makeRootNode('a', 100, 50, 80, 40),
      makeRootNode('b', 160, 120, 80, 40),
      makeRootNode('c', 400, 200, 80, 40),
      makeRootNode('locked_node', 50, 300, 80, 40, true),
    ];

    const leftPatches = alignMultipleNodes(nodes, ['a', 'b', 'c', 'locked_node'], '816x624', 'left');
    expect(leftPatches.a?.x).toBe(100);
    expect(leftPatches.b?.x).toBe(100);
    expect(leftPatches.c?.x).toBe(100);
    expect(leftPatches.locked_node).toBeUndefined();

    // Horizontal distribute across a(100..180), b(160..240), c(400..480) -> span 380, totalW 240, gap 70
    // Positions: a=100, b=250, c=400
    const distH = alignMultipleNodes(nodes, ['a', 'b', 'c'], '816x624', 'distribute-h');
    expect(distH.a?.x).toBe(100);
    expect(distH.b?.x).toBe(250);
    expect(distH.c?.x).toBe(400);
  });

  it('supports lock/hide toggles and cross-page copy/paste preserving parent-child hierarchy', () => {
    const page0 = useStudioStore.getState().project.pages[0];
    const page1 = useStudioStore.getState().project.pages[1];
    const rootWin = page0.nodes.find((n) => n.parentId === null)!;

    useStudioStore.getState().toggleNodeLock(rootWin.id);
    expect(
      useStudioStore.getState().project.pages[0].nodes.find((n) => n.id === rootWin.id)?.locked
    ).toBe(true);

    useStudioStore.getState().toggleNodeEditorHidden(rootWin.id);
    expect(
      useStudioStore.getState().project.pages[0].nodes.find((n) => n.id === rootWin.id)?.editorHidden
    ).toBe(true);

    useStudioStore.getState().selectNode(rootWin.id);
    const copiedCount = useStudioStore.getState().copySelectedNodes();
    expect(copiedCount).toBeGreaterThanOrEqual(1);

    // Switch to another page and paste
    useStudioStore.getState().setActivePage(page1.id);
    const beforeCount = useStudioStore
      .getState()
      .project.pages.find((p) => p.id === page1.id)!.nodes.length;
    const pastedCount = useStudioStore.getState().pasteClipboardNodes();
    expect(pastedCount).toBe(copiedCount);

    const afterNodes = useStudioStore
      .getState()
      .project.pages.find((p) => p.id === page1.id)!.nodes;
    expect(afterNodes.length).toBe(beforeCount + copiedCount);
    // Pasted nodes must have new IDs and be unlocked
    const pastedRootId = useStudioStore.getState().selectedNodeId!;
    const pastedRoot = afterNodes.find((n) => n.id === pastedRootId)!;
    expect(pastedRoot.id).not.toBe(rootWin.id);
    expect(pastedRoot.locked).toBe(false);
  });

  it('compiles v2.5 runtime with IconSet, Face resolution, Focus VFX, and Custom SE playback', () => {
    const project = createDefaultProject();
    const compiled = compileMZRuntimePlugin(project);
    expect(compiled.code).toContain('drawIconNode');
    expect(compiled.code).toContain('drawFaceNode');
    expect(compiled.code).toContain('playCustomSe');
    expect(compiled.code).toContain('playOkSound');
    expect(compiled.code).toContain('focusEffect');

    const playedSe: Array<{ name: string; volume: number; pitch: number; pan: number }> = [];
    const mockWindow: Record<string, unknown> = {};
    const runner = new Function(
      'window',
      'PluginManager',
      'DataManager',
      'Graphics',
      'Rectangle',
      'Window_Selectable',
      'Scene_MenuBase',
      'Scene_Title',
      'Scene_Map',
      'Scene_Menu',
      'ColorManager',
      'AudioManager',
      '$gameParty',
      compiled.code
    );

    class MockRect {
      x: number;
      y: number;
      width: number;
      height: number;
      constructor(x: number, y: number, w: number, h: number) {
        this.x = x;
        this.y = y;
        this.width = w;
        this.height = h;
      }
    }
    class MockWin {}
    class MockScene {}

    runner(
      mockWindow,
      { parameters: () => ({}) },
      { _databaseFiles: [] },
      { boxWidth: 816, boxHeight: 624 },
      MockRect,
      MockWin,
      MockScene,
      MockScene,
      MockScene,
      MockScene,
      { textColor: (n: number) => `c_${n}` },
      { playSe: (se: { name: string; volume: number; pitch: number; pan: number }) => playedSe.push(se) },
      {
        members: () => [
          { faceName: () => 'Actor1', faceIndex: () => 2 },
          { faceName: () => 'Actor2', faceIndex: () => 5 },
        ],
        leader: () => ({ faceName: () => 'Actor1', faceIndex: () => 2 }),
      }
    );

    const runtime = mockWindow.MZUI_Studio_Runtime as {
      resolveFaceInfo: (node: unknown) => { faceName: string; faceIndex: number } | null;
      playCustomSe: (name: string, volume?: number, pitch?: number) => boolean;
    };

    expect(
      runtime.resolveFaceInfo({ faceSource: 'party', dataBinding: { partyIndex: 2 } })
    ).toEqual({ faceName: 'Actor2', faceIndex: 5 });

    expect(
      runtime.resolveFaceInfo({ faceSource: 'static', faceName: 'People1', faceIndex: 4 })
    ).toEqual({ faceName: 'People1', faceIndex: 4 });

    expect(runtime.playCustomSe('Decision2', 85, 110)).toBe(true);
    expect(playedSe).toEqual([{ name: 'Decision2', volume: 85, pitch: 110, pan: 0 }]);
  });
});
