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
    };

    expect(runtime).toBeDefined();
    expect(runtime.getPageByScene('Scene_Title')).not.toBeNull();
    expect(runtime.findNativeSlotNode('Scene_Menu', 'menu_command')).not.toBeNull();
    expect(runtime.evalCondition({ type: 'switch', switchId: 1, switchValue: true })).toBe(true);
    expect(runtime.evalCondition({ type: 'switch', switchId: 2, switchValue: true })).toBe(false);
    expect(runtime.resolveColor('\\C[14]')).toBe('color_14');
    expect(runtime.resolveColor('#abcdef')).toBe('#abcdef');
  });
});
