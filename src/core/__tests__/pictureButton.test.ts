import { describe, it, expect } from 'vitest';
import { generateFixedRuntimePlugin } from '../mzCompiler';

describe('v2.6 Picture Button & UI_Tutorial_Core integration', () => {
  it('emits v2.6 plugin metadata, commands, params, and picture-button draw logic', () => {
    const code = generateFixedRuntimePlugin({
      disableNativeMenu: true,
      hideMapTilemap: true,
    });

    expect(code).toContain('v2.6');
    expect(code).toContain('@param disableNativeMenu');
    expect(code).toContain('@param hideMapTilemap');
    expect(code).toContain('@command BindPicture');
    expect(code).toContain('@command ClearPictureBind');
    expect(code).toContain('hoverImagePath');
    expect(code).toContain('disabledImagePath');
    expect(code).toContain('showButtonText');
    expect(code).toContain('_mzuiPictureBinds');
  });

  it('registers BindPicture/ClearPictureBind and locks native menu when disableNativeMenu=true', () => {
    const code = generateFixedRuntimePlugin({
      disableNativeMenu: true,
      hideMapTilemap: true,
    });

    const commands = new Map<string, (args: Record<string, unknown>) => void>();
    const gameScreen: { _mzuiPictureBinds?: Record<number, number>; _pictures: unknown[] } = {
      _pictures: [],
    };
    const reservedCommonEvents: number[] = [];

    class MockBase {}
    class MockRectangle {
      constructor(
        public x: number,
        public y: number,
        public width: number,
        public height: number
      ) {}
    }
    class MockBitmap {
      constructor(public width = 816, public height = 624) {}
      fillAll() {}
    }
    class MockSprite {
      constructor(public bitmap?: MockBitmap) {}
    }
    class MockSceneTitle {
      createCommandWindow() {}
    }
    class MockSceneMenu {
      createCommandWindow() {}
      createGoldWindow() {}
      createStatusWindow() {}
    }
    class MockWindowMenuCommand {
      makeCommandList() {}
      drawItem() {}
    }

    function Scene_Map() {}
    Scene_Map.prototype.createDisplayObjects = () => {};
    Scene_Map.prototype.isAnyButtonPressed = () => false;
    Scene_Map.prototype.isMenuEnabled = () => true;
    Scene_Map.prototype.isMenuCalled = () => true;
    Scene_Map.prototype.createMenuButton = () => 'created';
    Scene_Map.prototype.isReady = () => true;
    Scene_Map.prototype.update = () => {};

    function Spriteset_Map() {}
    Spriteset_Map.prototype.createTilemap = function (this: {
      _tilemap?: { visible: boolean };
      _baseSprite?: { addChildAt: () => void };
    }) {
      this._tilemap = { visible: true };
      this._baseSprite = { addChildAt: () => {} };
    };

    let cleared = false;
    const TouchInput = {
      isTriggered: () => false,
      x: 0,
      y: 0,
      clear: () => {
        cleared = true;
      },
    };

    const mockWindow: Record<string, unknown> = {};
    const sandbox: Record<string, unknown> = {
      window: mockWindow,
      console,
      Rectangle: MockRectangle,
      Bitmap: MockBitmap,
      Sprite: MockSprite,
      Window_Selectable: MockBase,
      Window_MenuCommand: MockWindowMenuCommand,
      Scene_MenuBase: MockBase,
      Scene_Title: MockSceneTitle,
      Scene_Map,
      Scene_Menu: MockSceneMenu,
      Scene_Item: MockBase,
      Scene_Skill: MockBase,
      Scene_Equip: MockBase,
      Scene_Status: MockBase,
      Scene_Options: MockBase,
      Scene_Save: MockBase,
      Scene_Load: MockBase,
      Scene_GameEnd: MockBase,
      Spriteset_Map,
      DataManager: {
        loadDatabase: () => {},
        loadDataFile: () => {},
        onXhrError: () => {},
        isAnySavefileExists: () => false,
      },
      PluginManager: {
        parameters: () => ({
          disableNativeMenu: 'true',
          hideMapTilemap: 'true',
        }),
        registerCommand: (_pluginName: string, cmd: string, fn: (args: Record<string, unknown>) => void) => {
          commands.set(cmd, fn);
        },
      },
      $gameScreen: gameScreen,
      $gameMap: { isEventRunning: () => false },
      $gameMessage: { isBusy: () => false },
      $gameTemp: { reserveCommonEvent: (id: number) => reservedCommonEvents.push(id) },
      Graphics: { width: 816, height: 624 },
      TouchInput,
      SoundManager: { playOk: () => {} },
    };
    Object.assign(mockWindow, sandbox);

    const keys = Object.keys(sandbox);
    const runner = new Function(...keys, code);
    runner(...keys.map((k) => sandbox[k]));

    const bindCmd = commands.get('BindPicture');
    const clearCmd = commands.get('ClearPictureBind');
    expect(bindCmd).toBeTypeOf('function');
    expect(clearCmd).toBeTypeOf('function');

    bindCmd!({ pictureId: '5', commonEventId: '12' });
    expect(gameScreen._mzuiPictureBinds?.[5]).toBe(12);

    clearCmd!({ pictureId: '5' });
    expect(gameScreen._mzuiPictureBinds?.[5]).toBeUndefined();

    expect(Scene_Map.prototype.isMenuEnabled()).toBe(false);
    expect(Scene_Map.prototype.isMenuCalled()).toBe(false);
    expect(Scene_Map.prototype.createMenuButton()).toBeUndefined();

    const ss = new (Spriteset_Map as unknown as new () => {
      _tilemap: { visible: boolean };
      createTilemap: () => void;
    })();
    ss.createTilemap();
    expect(ss._tilemap.visible).toBe(false);

    bindCmd!({ pictureId: '7', commonEventId: '21' });
    TouchInput.isTriggered = () => true;
    TouchInput.x = 150;
    TouchInput.y = 120;

    const scene = new (Scene_Map as unknown as new () => { _spriteset: unknown; update: () => void })();
    scene._spriteset = {
      _pictureContainer: {
        children: [
          {
            _pictureId: 7,
            visible: true,
            opacity: 255,
            x: 100,
            y: 100,
            scale: { x: 1, y: 1 },
            anchor: { x: 0, y: 0 },
            bitmap: { width: 100, height: 60, isReady: () => true },
          },
        ],
      },
    };
    scene.update();
    expect(reservedCommonEvents).toEqual([21]);
    expect(cleared).toBe(true);
  });
});
