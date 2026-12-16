import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { createDefaultProject } from '../src/core/defaultTemplates';
import { compileMZRuntimePlugin } from '../src/core/mzCompiler';

const MZ_PROJECT_DIR = process.env.MZ_PROJECT_DIR?.trim();
const MZ_SCENES_PATH = MZ_PROJECT_DIR
  ? path.resolve(MZ_PROJECT_DIR, 'js/rmmz_scenes.js')
  : '';
const HAS_MZ_PROJECT = Boolean(MZ_SCENES_PATH && fs.existsSync(MZ_SCENES_PATH));

function createRealMZSandbox(projectOverride?: ReturnType<typeof createDefaultProject>) {
  const rmmzScenesCode = fs.readFileSync(MZ_SCENES_PATH, 'utf-8');
  const project = projectOverride ?? createDefaultProject();
  const compiled = compileMZRuntimePlugin(project);
  const runtimeCode = compiled.code;

  const setDestination = vi.fn();
  const reserveCommonEvent = vi.fn();
  const pushScene = vi.fn();
  const playOk = vi.fn();
  const statusRefreshSpy = vi.fn();
  const originalOnXhrError = vi.fn();

  let eventRunning = false;
  let messageBusy = false;
  let touchTriggered = false;
  let touchPressed = false;
  let touchX = 0;
  let touchY = 0;

  class MockRectangle {
    constructor(
      public x = 0,
      public y = 0,
      public width = 0,
      public height = 0
    ) {}
  }

  class MockColorFilter {
    setBlendColor() {}
    setBrightness() {}
    setColorTone() {}
  }

  class MockStage {
    children: unknown[] = [];
    filters: unknown[] = [];
    initialize() {
      this.children = [];
      this.filters = [];
    }
    addChild(child: unknown) {
      this.children.push(child);
      return child;
    }
    removeChild(child: unknown) {
      this.children = this.children.filter((c) => c !== child);
    }
    update() {}
    destroy() {}
  }

  class MockBitmap {
    fontSize = 18;
    context = {
      save() {},
      restore() {},
      beginPath() {},
      moveTo() {},
      arcTo() {},
      closePath() {},
      fill() {},
      stroke() {},
      globalAlpha: 1,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
    };
    clear() {}
    fillRect() {}
    gradientFillRect() {}
  }

  class MockWindowSelectable {
    _index = -1;
    _handlers: Record<string, () => void> = {};
    active = false;
    visible = true;
    opacity = 255;
    backOpacity = 192;
    padding = 12;
    rect: MockRectangle | null = null;
    contents: MockBitmap | null = null;

    constructor(...args: unknown[]) {
      this.initialize(...args);
    }
    initialize(rect?: MockRectangle) {
      if (rect) this.rect = rect;
    }
    createContents() {
      this.contents = new MockBitmap();
    }
    setHandler(symbol: string, fn: () => void) {
      this._handlers[symbol] = fn;
    }
    select(index: number) {
      this._index = index;
    }
    index() {
      return this._index;
    }
    activate() {
      this.active = true;
    }
    deactivate() {
      this.active = false;
    }
    changeTextColor() {}
    drawText() {}
    resetFontSettings() {}
    fittingHeight(numLines: number) {
      return numLines * 36 + 24;
    }
    refresh() {}
    update() {}
  }

  class MockWindowMenuCommand extends MockWindowSelectable {
    _list: Array<{ name: string; symbol: string; enabled: boolean; _mzuiTextColor?: string }> = [];
    drawnColors: string[] = [];
    makeCommandList() {
      this._list = [
        { name: '道具', symbol: 'item', enabled: true },
        { name: '技能', symbol: 'skill', enabled: true },
        { name: '裝備', symbol: 'equip', enabled: true },
        { name: '狀態', symbol: 'status', enabled: true },
        { name: '隊形', symbol: 'formation', enabled: true },
        { name: '選項', symbol: 'options', enabled: true },
        { name: '保存', symbol: 'save', enabled: true },
        { name: '遊戲結束', symbol: 'gameEnd', enabled: true },
        { name: '第三方圖鑑', symbol: 'thirdPartyBestiary', enabled: true },
      ];
    }
    itemLineRect() {
      return new MockRectangle(0, 0, 180, 36);
    }
    itemTextAlign() {
      return 'center';
    }
    isCommandEnabled(i: number) {
      return Boolean(this._list[i]?.enabled);
    }
    commandName(i: number) {
      return this._list[i]?.name ?? '';
    }
    changeTextColor(c: string) {
      this.drawnColors.push(c);
    }
    changePaintOpacity() {}
    resetTextColor() {}
    drawItem() {}
  }
  class MockWindowGold extends MockWindowSelectable {}
  class MockWindowMenuStatus extends MockWindowSelectable {
    selectLast() {}
    refresh() {
      statusRefreshSpy();
    }
  }

  const sandbox: Record<string, unknown> = {
    console,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    JSON,
    RegExp,
    Function,
    PIXI: {
      filters: {
        BlurFilter: class {},
      },
    },
    ColorFilter: MockColorFilter,
    Stage: MockStage,
    Sprite: class {
      bitmap: unknown = null;
      opacity = 255;
      filters: unknown[] = [];
      addChild() {}
      update() {}
    },
    Spriteset_Map: class {
      update() {}
    },
    Rectangle: MockRectangle,
    WindowLayer: class {
      x = 0;
      y = 0;
      addChild() {}
      update() {}
    },
    Window_Selectable: MockWindowSelectable,
    Window_MenuCommand: MockWindowMenuCommand,
    Window_Gold: MockWindowGold,
    Window_MenuStatus: MockWindowMenuStatus,
    Window_Base: {
      prototype: {
        fittingHeight: (numLines: number) => numLines * 36 + 24,
      },
    },
    DataManager: {
      loadDatabase() {},
      loadDataFile: vi.fn(),
      onXhrError: originalOnXhrError,
      isDatabaseLoaded() {
        return true;
      },
    },
    $dataCustomUI: JSON.parse(compiled.dataJson),
    Graphics: { boxWidth: 816, boxHeight: 624, width: 816, height: 624 },
    PluginManager: {
      parameters: () => ({
        enableTitleUI: 'true',
        enableMapHud: 'true',
        enableMenuPositioning: 'true',
      }),
    },
    ColorManager: { textColor: (n: number) => `#color_${n}` },
    TextManager: { currencyUnit: 'G' },
    SoundManager: { playOk, playCancel() {}, playBuzzer() {} },
    AudioManager: { checkErrors() {} },
    ImageManager: { loadBitmap: () => ({}) },
    ConfigManager: { touchUI: false },
    SceneManager: {
      _scene: null as unknown,
      push: pushScene,
      pop: vi.fn(),
      goto: vi.fn(),
      exit: vi.fn(),
      backgroundBitmap: () => null,
      isSceneChanging: () => false,
    },
    TouchInput: {
      get x() {
        return touchX;
      },
      get y() {
        return touchY;
      },
      isTriggered: () => touchTriggered,
      isPressed: () => touchPressed,
      clear: () => {
        touchTriggered = false;
        touchPressed = false;
      },
    },
    $gameSwitches: { value: () => true, setValue: vi.fn() },
    $gameVariables: { value: () => 1, setValue: vi.fn() },
    $gameTemp: {
      setDestination,
      reserveCommonEvent,
      clearDestination: vi.fn(),
    },
    $gameMap: {
      isEventRunning: () => eventRunning,
      displayName: () => '測試地圖',
      canvasToMapX: (x: number) => Math.floor(x / 48),
      canvasToMapY: (y: number) => Math.floor(y / 48),
      isNameDisplayEnabled: () => false,
    },
    $gameMessage: {
      isBusy: () => messageBusy,
    },
    $gameParty: {
      gold: () => 500,
      members: () => [
        {
          name: () => '里德',
          level: 1,
          hp: 100,
          mhp: 100,
          mp: 50,
          mmp: 50,
          tp: 20,
          currentClass: () => ({ name: '勇者' }),
        },
      ],
      leader: () => ({
        name: () => '里德',
        level: 1,
        hp: 100,
        mhp: 100,
        mp: 50,
        mmp: 50,
        tp: 20,
        currentClass: () => ({ name: '勇者' }),
      }),
      menuActor: () => null,
    },
    $gameSystem: {
      playtimeText: () => '00:10:00',
      isMenuEnabled: () => true,
    },
    $gamePlayer: {
      canMove: () => true,
    },
    $dataSystem: { optDisplayTp: true },
  };
  sandbox.window = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(rmmzScenesCode, ctx, { filename: 'rmmz_scenes.js' });
  vm.runInContext(runtimeCode, ctx, { filename: 'MZ_CustomUI_Runtime.js' });

  return {
    ctx,
    spies: { setDestination, reserveCommonEvent, pushScene, playOk, statusRefreshSpy, originalOnXhrError },
    setTouch(x: number, y: number, triggered: boolean, pressed = triggered) {
      touchX = x;
      touchY = y;
      touchTriggered = triggered;
      touchPressed = pressed;
    },
    setEventRunning(v: boolean) {
      eventRunning = v;
    },
    setMessageBusy(v: boolean) {
      messageBusy = v;
    },
  };
}

describe.skipIf(!HAS_MZ_PROJECT)('MZ 1.10.0 Real rmmz_scenes.js + Runtime Integration (v2 Native-First & Decoupled)', () => {
  it('1. Native-First Scene_Menu preserves native windows, calls _statusWindow.refresh(), and applies configured Rects & opacity', () => {
    const { ctx, spies } = createRealMZSandbox();
    const SceneMenu = ctx.Scene_Menu as new () => {
      create: () => void;
      start: () => void;
      _commandWindow?: { rect: { x: number; y: number; width: number; height: number }; backOpacity: number };
      _goldWindow?: { rect: { x: number; y: number; width: number; height: number }; backOpacity: number };
      _statusWindow?: { rect: { x: number; y: number; width: number; height: number }; backOpacity: number };
    };

    const scene = new SceneMenu();
    expect(() => {
      scene.create();
      scene.start();
    }).not.toThrow();

    // Native windows remain intact & native Scene_Menu.start() refreshes _statusWindow cleanly
    expect(scene._commandWindow).toBeDefined();
    expect(scene._goldWindow).toBeDefined();
    expect(scene._statusWindow).toBeDefined();
    expect(spies.statusRefreshSpy).toHaveBeenCalledTimes(1);

    // Configured nativeSlot Rects from defaultTemplates (816x624)
    const defaultMenuNodes = createDefaultProject().pages.find((p) => p.targetScene === 'Scene_Menu')!.nodes;
    const cmdNode = defaultMenuNodes.find((n) => n.nativeSlot === 'menu_command')!;
    const goldNode = defaultMenuNodes.find((n) => n.nativeSlot === 'menu_gold')!;
    const statusNode = defaultMenuNodes.find((n) => n.nativeSlot === 'menu_status')!;

    expect(scene._commandWindow?.rect).toMatchObject({
      x: cmdNode.layout.x,
      y: cmdNode.layout.y,
      width: cmdNode.layout.width,
      height: cmdNode.layout.height,
    });
    expect(scene._goldWindow?.rect).toMatchObject({
      x: goldNode.layout.x,
      y: goldNode.layout.y,
      width: goldNode.layout.width,
      height: goldNode.layout.height,
    });
    expect(scene._statusWindow?.rect).toMatchObject({
      x: statusNode.layout.x,
      y: statusNode.layout.y,
      width: statusNode.layout.width,
      height: statusNode.layout.height,
    });
    expect(scene._commandWindow?.backOpacity).toBe(Math.round(cmdNode.style.opacity * 255));
  });

  it('2. Partial nativeSlot config only overrides specified window and leaves unconfigured slots to native MZ rects', () => {
    const customProject = createDefaultProject();
    const menuPage = customProject.pages.find((p) => p.targetScene === 'Scene_Menu')!;
    for (const node of menuPage.nodes) {
      if (node.nativeSlot === 'menu_gold' || node.nativeSlot === 'menu_status') {
        delete node.nativeSlot;
      } else if (node.nativeSlot === 'menu_command') {
        node.layout.x = 50;
        node.layout.y = 60;
        node.layout.width = 200;
        node.layout.height = 300;
      }
    }

    const { ctx } = createRealMZSandbox(customProject);
    const SceneMenu = ctx.Scene_Menu as new () => {
      create: () => void;
      start: () => void;
      _commandWindow?: { rect: { x: number; y: number; width: number; height: number } };
      _goldWindow?: { rect: { x: number; y: number; width: number; height: number } };
      _statusWindow?: { rect: { x: number; y: number; width: number; height: number } };
    };

    const scene = new SceneMenu();
    scene.create();
    scene.start();

    // menu_command overridden
    expect(scene._commandWindow?.rect).toMatchObject({ x: 50, y: 60, width: 200, height: 300 });
    // menu_gold & menu_status NOT overridden -> native MZ Scene_Menu default rects (width 240 for gold, x=0 for status in right-input mode)
    expect(scene._goldWindow?.rect.width).toBe(240);
    expect(scene._statusWindow?.rect.width).toBe(816 - 240);
  });

  it('3. Missing data/CustomUI.json gracefully falls back via DataManager.onXhrError without crashing', () => {
    const { ctx, spies } = createRealMZSandbox();
    const DataManager = ctx.DataManager as {
      onXhrError: (name: string, src: string, url: string) => void;
      isDatabaseLoaded: () => boolean;
    };

    ctx.$dataCustomUI = null;
    expect(DataManager.isDatabaseLoaded()).toBe(false);

    expect(() => DataManager.onXhrError('$dataCustomUI', 'CustomUI.json', 'data/CustomUI.json')).not.toThrow();
    expect(spies.originalOnXhrError).not.toHaveBeenCalled();
    expect(ctx.$dataCustomUI).toEqual({ schemaVersion: '1.0.0', pages: [] });
    expect(DataManager.isDatabaseLoaded()).toBe(true);
  });

  it('4. Clicking a HUD button triggers its action and blocks map movement (setDestination not called)', () => {
    const { ctx, spies, setTouch } = createRealMZSandbox();
    const SceneMap = ctx.Scene_Map as new () => {
      _touchCount: number;
      createSpriteset: () => void;
      createMapNameWindow: () => void;
      createAllWindows: () => void;
      createButtons: () => void;
      createDisplayObjects: () => void;
      processMapTouch: () => void;
      _mzuiHudLayer: {
        _rectMap: Map<string, { x: number; y: number; width: number; height: number }>;
        update: () => void;
      };
    };

    const mapScene = new SceneMap();
    mapScene.createSpriteset = () => {};
    mapScene.createMapNameWindow = () => {};
    mapScene.createAllWindows = () => {};
    mapScene.createButtons = () => {};
    (ctx.SceneManager as { _scene: unknown })._scene = mapScene;

    mapScene.createDisplayObjects();
    expect(mapScene._mzuiHudLayer).toBeDefined();

    // Locate hud_btn_quest rect (bound to CommonEvent #1)
    const questRect = mapScene._mzuiHudLayer._rectMap.get('hud_btn_quest');
    expect(questRect).toBeDefined();
    const clickX = questRect!.x + Math.floor(questRect!.width / 2);
    const clickY = questRect!.y + Math.floor(questRect!.height / 2);

    // Simulate real MZ frame order: processMapTouch() runs BEFORE window update()
    setTouch(clickX, clickY, true, true);
    mapScene.processMapTouch();
    mapScene._mzuiHudLayer.update();

    expect(spies.setDestination).not.toHaveBeenCalled();
    expect(spies.playOk).toHaveBeenCalledTimes(1);
    expect(spies.reserveCommonEvent).toHaveBeenCalledWith(1);

    // Control check: clicking empty map space SHOULD still move the player
    setTouch(320, 320, true, true);
    mapScene.processMapTouch();
    expect(spies.setDestination).toHaveBeenCalledTimes(1);
  });

  it('5. HUD buttons are disabled and cannot trigger during running events or active message dialogs', () => {
    const { ctx, spies, setTouch, setEventRunning, setMessageBusy } = createRealMZSandbox();
    const SceneMap = ctx.Scene_Map as new () => {
      createSpriteset: () => void;
      createMapNameWindow: () => void;
      createAllWindows: () => void;
      createButtons: () => void;
      createDisplayObjects: () => void;
      _mzuiHudLayer: {
        _rectMap: Map<string, { x: number; y: number; width: number; height: number }>;
        update: () => void;
      };
    };

    const mapScene = new SceneMap();
    mapScene.createSpriteset = () => {};
    mapScene.createMapNameWindow = () => {};
    mapScene.createAllWindows = () => {};
    mapScene.createButtons = () => {};
    (ctx.SceneManager as { _scene: unknown })._scene = mapScene;
    mapScene.createDisplayObjects();

    const questRect = mapScene._mzuiHudLayer._rectMap.get('hud_btn_quest')!;
    const clickX = questRect.x + 10;
    const clickY = questRect.y + 10;

    // Case A: $gameMap.isEventRunning() === true
    setEventRunning(true);
    setTouch(clickX, clickY, true, true);
    mapScene._mzuiHudLayer.update();
    expect(spies.reserveCommonEvent).not.toHaveBeenCalled();
    expect(spies.playOk).not.toHaveBeenCalled();

    // Case B: $gameMessage.isBusy() === true
    setEventRunning(false);
    setMessageBusy(true);
    setTouch(clickX, clickY, true, true);
    mapScene._mzuiHudLayer.update();
    expect(spies.reserveCommonEvent).not.toHaveBeenCalled();
    expect(spies.playOk).not.toHaveBeenCalled();
  });

  it('6. Extra non-nativeSlot custom windows/buttons on Scene_Menu render as a clickable overlay above native windows', () => {
    const customProject = createDefaultProject();
    const menuPage = customProject.pages.find((p) => p.targetScene === 'Scene_Menu')!;
    const templateBtn = menuPage.nodes.find((n) => n.type === 'button')!;
    menuPage.nodes.push({
      ...templateBtn,
      id: 'menu_extra_btn',
      name: '自訂浮動按鈕',
      parentId: null,
      zIndex: 20,
      text: '自訂功能',
      layout: { ...templateBtn.layout, mode: 'absolute', x: 450, y: 420, width: 160, height: 48 },
      action: { type: 'common_event', commonEventId: 3 },
    });

    const { ctx, spies, setTouch } = createRealMZSandbox(customProject);
    const SceneMenu = ctx.Scene_Menu as new () => {
      create: () => void;
      start: () => void;
      update: () => void;
      _commandWindow?: unknown;
      _mzuiOverlayLayer?: {
        _rectMap: Map<string, { x: number; y: number; width: number; height: number }>;
      };
    };

    const scene = new SceneMenu();
    (ctx.SceneManager as { _scene: unknown })._scene = scene;
    scene.create();
    scene.start();

    expect(scene._commandWindow).toBeDefined();
    expect(scene._mzuiOverlayLayer).toBeDefined();
    expect(scene._mzuiOverlayLayer?._rectMap.has('menu_extra_btn')).toBe(true);
    // Native-slot window must NOT be duplicated in overlay
    expect(scene._mzuiOverlayLayer?._rectMap.has('menu_cmd_window')).toBe(false);

    setTouch(500, 440, true, true);
    scene.update();
    expect(spies.playOk).toHaveBeenCalledTimes(1);
    expect(spies.reserveCommonEvent).toHaveBeenCalledWith(3);
  });

  it('7. Window_MenuCommand reflects edited button textColor (e.g. yellow Save), removes detached gameEnd, and preserves 3rd-party commands', () => {
    const customProject = createDefaultProject();
    const menuPage = customProject.pages.find((p) => p.targetScene === 'Scene_Menu')!;
    const saveBtn = menuPage.nodes.find((n) => n.id === 'menu_btn_save')!;
    saveBtn.style.textColor = '#facc15';
    // Detach menu_btn_end out of menu_cmd_window
    const endBtn = menuPage.nodes.find((n) => n.id === 'menu_btn_end')!;
    endBtn.parentId = null;

    const { ctx } = createRealMZSandbox(customProject);
    const WindowMenuCmd = ctx.Window_MenuCommand as new () => {
      _list: Array<{ name: string; symbol: string; _mzuiTextColor?: string }>;
      drawnColors: string[];
      makeCommandList: () => void;
      drawItem: (i: number) => void;
    };

    const win = new WindowMenuCmd();
    win.makeCommandList();

    const symbols = win._list.map((c) => c.symbol);
    // Detached gameEnd is removed from left command window
    expect(symbols).not.toContain('gameEnd');
    // 3rd-party plugin command is preserved!
    expect(symbols).toContain('thirdPartyBestiary');
    // Save button keeps yellow color and draws with it
    const saveIdx = symbols.indexOf('save');
    expect(saveIdx).toBeGreaterThanOrEqual(0);
    expect(win._list[saveIdx]._mzuiTextColor).toBe('#facc15');
    win.drawItem(saveIdx);
    expect(win.drawnColors).toContain('#facc15');
  });
});
