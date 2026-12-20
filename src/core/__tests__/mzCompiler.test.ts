import { describe, expect, it } from 'vitest';
import { createDefaultProject } from '../defaultTemplates';
import { compileMZRuntimePlugin } from '../mzCompiler';

describe('mzCompiler', () => {
  it('generates decoupled fixed MZ_CustomUI_Runtime.js + external data/CustomUI.json with @target MZ header', () => {
    const project = createDefaultProject();
    const result = compileMZRuntimePlugin(project);

    expect(result.filename).toBe('MZ_CustomUI_Runtime.js');
    expect(result.dataFilename).toBe('CustomUI.json');
    expect(result.code).toContain('@target MZ');
    expect(result.code).toContain('Scene_MZUI_Custom');
    expect(result.code).toContain('CustomUI.json');
    expect(result.code).toContain('drawNineSlice');
    expect(result.code).toContain('drawImageNode');
    expect(result.code).toContain('loadNodeBitmap');
    expect(result.code).toContain('findSpatialNeighbor');
    expect(result.code).toContain('moveSpatialFocus');
    expect(result.code).toContain('evaluateEntranceFrame');
    expect(result.code).toContain('enableSubScenePositioning');
    expect(result.code).toContain('Scene_Item');
    expect(result.code).toContain('Scene_Skill');
    expect(result.code).toContain('Scene_Equip');
    expect(result.code).toContain('Scene_Status');
    expect(result.code).toContain('Scene_Options');
    expect(result.code).toContain('Scene_Save');
    expect(result.code).toContain('Scene_Load');
    expect(result.code).toContain('Scene_GameEnd');
    // Decoupled: fixed runtime must NOT embed project layout data
    expect(result.code).not.toContain('page_title');
    expect(result.stats.pageCount).toBe(project.pages.length);
    expect(result.stats.nodeCount).toBeGreaterThan(20);
    expect(result.stats.runtimeBytes).toBeGreaterThan(1000);
    expect(result.stats.dataBytes).toBeGreaterThan(1000);

    const parsedData = JSON.parse(result.dataJson);
    expect(parsedData.pages).toHaveLength(project.pages.length);

    // Syntax check via Function constructor
    expect(() => new Function(result.code)).not.toThrow();
  });

  it('executes cleanly in a mocked RPG Maker MZ 1.10.0 runtime environment with external $dataCustomUI', () => {
    const project = createDefaultProject();
    const { code, dataJson } = compileMZRuntimePlugin(project);

    class MockRectangle {
      constructor(
        public x: number,
        public y: number,
        public width: number,
        public height: number
      ) {}
    }
    class MockWindowSelectable {}
    class MockSceneMenuBase {
      static prototypeCreate = () => {};
    }
    class MockSceneTitle {
      createCommandWindow() {}
    }
    class MockSceneMap {
      createDisplayObjects() {}
      isAnyButtonPressed() {
        return false;
      }
    }
    class MockSceneMenu {
      commandWindowRect() {
        return new MockRectangle(0, 0, 240, 200);
      }
      goldWindowRect() {
        return new MockRectangle(0, 500, 240, 60);
      }
      statusWindowRect() {
        return new MockRectangle(240, 0, 576, 624);
      }
      createCommandWindow() {}
      createGoldWindow() {}
      createStatusWindow() {}
    }
    class MockSceneItem {
      helpWindowRect() {
        return new MockRectangle(0, 0, 816, 100);
      }
      categoryWindowRect() {
        return new MockRectangle(0, 100, 816, 60);
      }
      itemWindowRect() {
        return new MockRectangle(0, 160, 816, 464);
      }
      createHelpWindow() {}
      createCategoryWindow() {}
      createItemWindow() {}
    }
    class MockSceneSkill {
      helpWindowRect() {
        return new MockRectangle(0, 0, 816, 100);
      }
      skillTypeWindowRect() {
        return new MockRectangle(0, 100, 240, 160);
      }
      statusWindowRect() {
        return new MockRectangle(240, 100, 576, 160);
      }
      itemWindowRect() {
        return new MockRectangle(0, 260, 816, 364);
      }
      createHelpWindow() {}
      createSkillTypeWindow() {}
      createStatusWindow() {}
      createItemWindow() {}
    }
    class MockSceneEquip {
      slotWindowRect() {
        return new MockRectangle(312, 180, 504, 240);
      }
    }
    class MockSceneStatus {
      statusWindowRect() {
        return new MockRectangle(0, 0, 816, 200);
      }
      statusParamsWindowRect() {
        return new MockRectangle(0, 200, 400, 300);
      }
      statusEquipWindowRect() {
        return new MockRectangle(400, 200, 416, 300);
      }
    }
    class MockSceneOptions {
      optionsWindowRect() {
        return new MockRectangle(208, 120, 400, 380);
      }
    }
    class MockSceneFile {
      helpWindowRect() {
        return new MockRectangle(0, 0, 816, 72);
      }
      listWindowRect() {
        return new MockRectangle(0, 72, 816, 552);
      }
      createHelpWindow() {}
      createListWindow() {}
    }
    class MockSceneSave extends MockSceneFile {}
    class MockSceneLoad extends MockSceneFile {}
    class MockSceneGameEnd {
      commandWindowRect() {
        return new MockRectangle(288, 250, 240, 120);
      }
      createCommandWindow() {}
    }

    const loadedFiles: Array<[string, string]> = [];
    const mockDataManager = {
      loadDatabase() {},
      loadDataFile(name: string, src: string) {
        loadedFiles.push([name, src]);
      },
      onXhrError() {},
      isDatabaseLoaded() {
        return true;
      },
    };

    const mockWindow: Record<string, unknown> = {
      $dataCustomUI: JSON.parse(dataJson),
    };
    const runner = new Function(
      'window',
      'DataManager',
      'PluginManager',
      'Graphics',
      'Rectangle',
      'Window_Selectable',
      'Scene_MenuBase',
      'Scene_Title',
      'Scene_Map',
      'Scene_Menu',
      'Scene_Item',
      'Scene_Skill',
      'Scene_Equip',
      'Scene_Status',
      'Scene_Options',
      'Scene_Save',
      'Scene_Load',
      'Scene_GameEnd',
      'ColorManager',
      '$gameSwitches',
      '$gameVariables',
      code
    );

    expect(() =>
      runner(
        mockWindow,
        mockDataManager,
        { parameters: () => ({ enableTitleUI: 'true', enableMapHud: 'true', enableMenuPositioning: 'true' }) },
        { boxWidth: 816, boxHeight: 624 },
        MockRectangle,
        MockWindowSelectable,
        MockSceneMenuBase,
        MockSceneTitle,
        MockSceneMap,
        MockSceneMenu,
        MockSceneItem,
        MockSceneSkill,
        MockSceneEquip,
        MockSceneStatus,
        MockSceneOptions,
        MockSceneSave,
        MockSceneLoad,
        MockSceneGameEnd,
        { textColor: (n: number) => `color_${n}` },
        { value: (id: number) => id === 1 },
        { value: () => 5 }
      )
    ).not.toThrow();

    mockDataManager.loadDatabase();
    expect(loadedFiles).toContainEqual(['$dataCustomUI', 'CustomUI.json']);
    expect(mockDataManager.isDatabaseLoaded()).toBe(true);

    const runtime = mockWindow.MZUI_Studio_Runtime as {
      getPageByScene: (s: string) => unknown;
      findNativeSlotNode: (scene: string, slot: string) => unknown;
      evalCondition: (c: unknown) => boolean;
      resolveColor: (c: string) => string;
      evaluateEntranceFrame: (type: string, progress: number, dist?: number) => { opacityMultiplier: number; offsetX: number; offsetY: number; scale: number };
      findSpatialNeighbor: (
        buttons: Array<{ id: string }>,
        rectMap: Map<string, { x: number; y: number; width: number; height: number }>,
        currentId: string | null,
        direction: 'up' | 'down' | 'left' | 'right',
        wrap: boolean
      ) => number;
    };

    expect(runtime).toBeDefined();
    expect(runtime.getPageByScene('Scene_Title')).not.toBeNull();
    expect(runtime.findNativeSlotNode('Scene_Menu', 'menu_command')).not.toBeNull();
    expect(runtime.evalCondition({ type: 'switch', switchId: 1, switchValue: true })).toBe(true);
    expect(runtime.evalCondition({ type: 'switch', switchId: 2, switchValue: true })).toBe(false);
    expect(runtime.resolveColor('\\C[14]')).toBe('color_14');
    expect(runtime.resolveColor('#abcdef')).toBe('#abcdef');
    expect(runtime.evaluateEntranceFrame('slide-up', 0, 24)).toEqual({ opacityMultiplier: 0, offsetX: 0, offsetY: 24, scale: 1 });
    expect(runtime.evaluateEntranceFrame('pop', 1, 24)).toEqual({ opacityMultiplier: 1, offsetX: 0, offsetY: 0, scale: 1 });

    // Verify 2D spatial focus navigation inside the compiled MZ runtime
    const gridButtons = [{ id: 'tl' }, { id: 'tr' }, { id: 'bl' }, { id: 'br' }];
    const gridRects = new Map([
      ['tl', { x: 0, y: 0, width: 100, height: 40 }],
      ['tr', { x: 200, y: 0, width: 100, height: 40 }],
      ['bl', { x: 0, y: 100, width: 100, height: 40 }],
      ['br', { x: 200, y: 100, width: 100, height: 40 }],
    ]);
    expect(runtime.findSpatialNeighbor(gridButtons, gridRects, 'tl', 'right', true)).toBe(1);
    expect(runtime.findSpatialNeighbor(gridButtons, gridRects, 'tl', 'down', true)).toBe(2);
    expect(runtime.findSpatialNeighbor(gridButtons, gridRects, 'br', 'up', true)).toBe(1);
    expect(runtime.findSpatialNeighbor(gridButtons, gridRects, 'br', 'right', true)).toBe(2);
    expect(runtime.findSpatialNeighbor(gridButtons, gridRects, 'br', 'right', false)).toBe(3);

    // Verify Native-First sub-scene Rect overrides (Item / Skill / Status / Options) & Equip fallback
    const itemScene = new MockSceneItem();
    const itemListRect = itemScene.itemWindowRect();
    expect(itemListRect).toEqual(new MockRectangle(16, 178, 784, 430));

    const skillScene = new MockSceneSkill();
    const skillTypeRect = skillScene.skillTypeWindowRect();
    expect(skillTypeRect).toEqual(new MockRectangle(16, 112, 220, 156));

    const statusScene = new MockSceneStatus();
    const statusParamsRect = statusScene.statusParamsWindowRect();
    expect(statusParamsRect).toEqual(new MockRectangle(288, 16, 512, 260));

    const optionsScene = new MockSceneOptions();
    const optionsRect = optionsScene.optionsWindowRect();
    // Anchor center (816x624) with width 480, height 340, y offset -32 -> x=168, y=110
    expect(optionsRect).toEqual(new MockRectangle(168, 110, 480, 340));

    // Scene_Equip has no default page configured -> falls back cleanly to native Rect
    const equipScene = new MockSceneEquip();
    expect(equipScene.slotWindowRect()).toEqual(new MockRectangle(312, 180, 504, 240));

    // Verify v2.4 System Scenes (Scene_Save / Scene_Load inheriting MockSceneFile independently, + Scene_GameEnd)
    const saveScene = new MockSceneSave();
    expect(saveScene.helpWindowRect()).toEqual(new MockRectangle(16, 16, 784, 84));
    expect(saveScene.listWindowRect()).toEqual(new MockRectangle(16, 112, 784, 496));

    const loadScene = new MockSceneLoad();
    expect(loadScene.helpWindowRect()).toEqual(new MockRectangle(16, 16, 784, 84));
    expect(loadScene.listWindowRect()).toEqual(new MockRectangle(16, 112, 784, 496));

    // Base MockSceneFile prototype must remain unmodified (zero cross-contamination)
    const baseFileScene = new MockSceneFile();
    expect(baseFileScene.helpWindowRect()).toEqual(new MockRectangle(0, 0, 816, 72));
    expect(baseFileScene.listWindowRect()).toEqual(new MockRectangle(0, 72, 816, 552));

    const gameEndScene = new MockSceneGameEnd();
    // Anchor center (816x624) with width 320, height 140 -> x=248, y=242
    expect(gameEndScene.commandWindowRect()).toEqual(new MockRectangle(248, 242, 320, 140));
  });

  it('keeps Scene_Save and Scene_Load native overrides isolated even when customized differently', () => {
    const project = createDefaultProject();
    const savePage = project.pages.find((p) => p.targetScene === 'Scene_Save');
    const loadPage = project.pages.find((p) => p.targetScene === 'Scene_Load');
    expect(savePage).toBeDefined();
    expect(loadPage).toBeDefined();
    const saveList = savePage!.nodes.find((n) => n.nativeSlot === 'save_list')!;
    const loadList = loadPage!.nodes.find((n) => n.nativeSlot === 'load_list')!;
    saveList.layout.x = 40;
    saveList.layout.width = 720;
    loadList.layout.x = 80;
    loadList.layout.width = 640;

    const { code, dataJson } = compileMZRuntimePlugin(project);
    class MockRectangle {
      constructor(public x: number, public y: number, public width: number, public height: number) {}
    }
    class MockWindowSelectable {}
    class MockSceneFile {
      helpWindowRect() { return new MockRectangle(0, 0, 816, 72); }
      listWindowRect() { return new MockRectangle(0, 72, 816, 552); }
      createHelpWindow() {}
      createListWindow() {}
    }
    class MockSceneSave extends MockSceneFile {}
    class MockSceneLoad extends MockSceneFile {}

    const mockWindow: Record<string, unknown> = { $dataCustomUI: JSON.parse(dataJson) };
    const runner = new Function(
      'window', 'DataManager', 'PluginManager', 'Graphics', 'Rectangle', 'Window_Selectable', 'Scene_MenuBase',
      'Scene_Save', 'Scene_Load', code
    );
    runner(
      mockWindow,
      { loadDatabase() {}, loadDataFile() {}, onXhrError() {}, isDatabaseLoaded: () => true },
      { parameters: () => ({ enableTitleUI: 'false', enableMapHud: 'false', enableMenuPositioning: 'false', enableSubScenePositioning: 'true' }) },
      { boxWidth: 816, boxHeight: 624 },
      MockRectangle,
      MockWindowSelectable,
      class MockSceneMenuBase {},
      MockSceneSave,
      MockSceneLoad
    );

    expect(new MockSceneSave().listWindowRect().x).toBe(40);
    expect(new MockSceneSave().listWindowRect().width).toBe(720);
    expect(new MockSceneLoad().listWindowRect().x).toBe(80);
    expect(new MockSceneLoad().listWindowRect().width).toBe(640);
    expect(new MockSceneFile().listWindowRect().x).toBe(0);
  });
});
