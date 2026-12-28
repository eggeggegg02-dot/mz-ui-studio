import type { MZUIProject } from '../types/schema';

export interface CompileOptions {
  pluginName?: string;
  enableTitleOverride?: boolean;
  enableMapHud?: boolean;
  enableMenuPositioning?: boolean;
  enableSubScenePositioning?: boolean;
  disableNativeMenu?: boolean;
  hideMapTilemap?: boolean;
}

export interface CompileResult {
  filename: string;
  code: string;
  dataFilename: string;
  dataJson: string;
  stats: {
    pageCount: number;
    nodeCount: number;
    customPageCount: number;
    runtimeBytes: number;
    dataBytes: number;
  };
}

/**
 * Serializes the UI layout into external data/CustomUI.json loaded by the fixed Runtime plugin.
 */
export function serializeCustomUIJson(project: MZUIProject): string {
  return JSON.stringify(
    {
      ...project,
      updatedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

/**
 * Generates the fixed, project-agnostic MZ_CustomUI_Runtime.js plugin.
 * Design data is decoupled into data/CustomUI.json so bug fixes never require re-exporting layouts.
 */
export function generateFixedRuntimePlugin(options: CompileOptions = {}): string {
  const filename = options.pluginName || 'MZ_CustomUI_Runtime.js';
  const pluginBase = filename.replace(/\.js$/, '');
  const enableTitle = options.enableTitleOverride ?? true;
  const enableHud = options.enableMapHud ?? true;
  const enableMenu = options.enableMenuPositioning ?? true;
  const enableSubScenes = options.enableSubScenePositioning ?? true;
  const disableNativeMenu = options.disableNativeMenu ?? false;
  const hideMapTilemap = options.hideMapTilemap ?? false;

  return `/*:
 * @target MZ
 * @plugindesc [MZ UI Studio] Fixed Runtime Engine v2.6 — Loads data/CustomUI.json (Picture Buttons, BindPicture, Native-First, 9-Slice, 2D Focus)
 * @author MZ UI Studio
 * @help
 * ============================================================================
 * MZ UI Studio — Fixed Native RPG Maker MZ Runtime Plugin (v2.0)
 * ============================================================================
 * Installation:
 * 1. Place this fixed plugin into "js/plugins/${filename}" and enable it.
 * 2. Place your exported design file into "data/CustomUI.json".
 * 3. Whenever you edit layouts in MZ UI Studio, you only need to replace
 *    "data/CustomUI.json" — this plugin file stays fixed!
 *
 * Architecture:
 * - Native-First Scene_Menu: Preserves native Window_MenuCommand, Window_Gold,
 *   and Window_MenuStatus (compatible with third-party menu plugins) and only
 *   overrides Rect/opacity for windows configured with a nativeSlot.
 * - Map HUD Overlay: Clicks on HUD buttons block map touch movement and are
 *   strictly disabled while events or message dialogs are running.
 * ============================================================================
 *
 * @param enableTitleUI
 * @text Enable Title Screen UI
 * @type boolean
 * @default ${enableTitle}
 *
 * @param enableMapHud
 * @text Enable Map HUD Overlay
 * @type boolean
 * @default ${enableHud}
 *
 * @param enableMenuPositioning
 * @text Enable Scene_Menu Native Window Positioning
 * @type boolean
 * @default ${enableMenu}
 *
 * @param enableSubScenePositioning
 * @text Enable Sub-Scene Native Positioning (Item/Skill/Equip/Status/Options)
 * @type boolean
 * @default ${enableSubScenes}
 *
 * @param disableNativeMenu
 * @text Lock Native Right-Click/ESC Menu & Menu Touch Button
 * @type boolean
 * @default ${disableNativeMenu}
 *
 * @param hideMapTilemap
 * @text Hide Underlying Map Tilemap (Anti-Flicker for Picture UI)
 * @type boolean
 * @default ${hideMapTilemap}
 *
 * @command BindPicture
 * @text Bind Picture Click Event
 * @desc Bind an RPG Maker MZ "Show Picture" ID to trigger a Common Event on click.
 * @arg pictureId
 * @text Picture ID
 * @type number
 * @min 1
 * @default 11
 * @arg commonEventId
 * @text Common Event ID
 * @type common_event
 * @default 1
 *
 * @command ClearPictureBind
 * @text Clear Picture Click Binding
 * @arg pictureId
 * @text Picture ID
 * @type number
 * @min 1
 * @default 11
 */

(() => {
  "use strict";

  const PLUGIN_NAME = "${pluginBase}";
  const PARAMS = PluginManager.parameters(PLUGIN_NAME);
  const ENABLE_TITLE_UI = PARAMS.enableTitleUI !== "false";
  const ENABLE_MAP_HUD = PARAMS.enableMapHud !== "false";
  const ENABLE_MENU_POSITIONING = PARAMS.enableMenuPositioning !== "false";
  const ENABLE_SUBSCENE_POSITIONING = PARAMS.enableSubScenePositioning !== "false";
  const DISABLE_NATIVE_MENU = PARAMS.disableNativeMenu === "true";
  const HIDE_MAP_TILEMAP = PARAMS.hideMapTilemap === "true";

  // ==========================================================================
  // 0. Load External data/CustomUI.json Safely (Compatible with Battle/Event Test)
  // ==========================================================================
  if (typeof DataManager !== "undefined" && DataManager.loadDatabase) {
    const _DataManager_loadDatabase = DataManager.loadDatabase;
    DataManager.loadDatabase = function () {
      _DataManager_loadDatabase.call(this);
      this.loadDataFile("$dataCustomUI", "CustomUI.json");
    };

    const _DataManager_onXhrError = DataManager.onXhrError;
    DataManager.onXhrError = function (name, src, url) {
      if (name === "$dataCustomUI") {
        console.warn("[MZ UI Studio] data/CustomUI.json not found; falling back to native MZ UI.");
        window.$dataCustomUI = { schemaVersion: "1.0.0", pages: [] };
        return;
      }
      _DataManager_onXhrError.call(this, name, src, url);
    };

    const _DataManager_isDatabaseLoaded = DataManager.isDatabaseLoaded;
    DataManager.isDatabaseLoaded = function () {
      if (!_DataManager_isDatabaseLoaded.call(this)) return false;
      return Boolean(window.$dataCustomUI);
    };
  }

  // ==========================================================================
  // 1. Core Layout, Color, Condition & Dynamic Data Helpers
  // ==========================================================================
  const MZUI = {
    getProject() {
      return window.$dataCustomUI && Array.isArray(window.$dataCustomUI.pages)
        ? window.$dataCustomUI
        : { schemaVersion: "1.0.0", pages: [] };
    },

    getPageById(pageId) {
      return this.getProject().pages.find((p) => p.id === pageId) || null;
    },

    getPageByScene(sceneName) {
      return this.getProject().pages.find((p) => p.targetScene === sceneName) || null;
    },

    findNativeSlotNode(sceneName, slotName) {
      const page = this.getPageByScene(sceneName);
      if (!page || !Array.isArray(page.nodes)) return null;
      return page.nodes.find((n) => n.nativeSlot === slotName) || null;
    },

    getCustomOverlayPage(sceneName) {
      const page = this.getPageByScene(sceneName);
      if (!page || !Array.isArray(page.nodes)) return null;
      const nativeIds = new Set(page.nodes.filter((n) => Boolean(n.nativeSlot)).map((n) => n.id));
      if (nativeIds.size === 0) return null;
      const byId = new Map(page.nodes.map((n) => [n.id, n]));
      const isUnderNativeSlot = (node) => {
        let cur = node;
        const guard = new Set();
        while (cur) {
          if (nativeIds.has(cur.id)) return true;
          if (!cur.parentId || guard.has(cur.parentId)) return false;
          guard.add(cur.parentId);
          cur = byId.get(cur.parentId) || null;
        }
        return false;
      };
      const extraNodes = page.nodes.filter((n) => !isUnderNativeSlot(n));
      if (extraNodes.length === 0) return null;
      return Object.assign({}, page, { nodes: extraNodes });
    },

    computeRect(layout, parentRect) {
      const boxW = parentRect ? parentRect.width : Graphics.boxWidth;
      const boxH = parentRect ? parentRect.height : Graphics.boxHeight;
      let width = layout.width || 160;
      let height = layout.height || 40;
      let x = layout.x || 0;
      let y = layout.y || 0;

      if (layout.mode === "percent") {
        width = Math.round(((layout.wPct || 25) / 100) * boxW);
        height = Math.round(((layout.hPct || 20) / 100) * boxH);
        x = Math.round(((layout.xPct || 0) / 100) * boxW);
        y = Math.round(((layout.yPct || 0) / 100) * boxH);
      } else if (layout.mode === "anchor") {
        const parts = String(layout.anchor || "top-left").split("-");
        const vertical = parts[0];
        const horizontal = parts[1] || (vertical === "center" ? "center" : "left");

        if (horizontal === "center") x = Math.round((boxW - width) / 2) + (layout.x || 0);
        else if (horizontal === "right") x = boxW - width - (layout.x || 0);

        if (vertical === "center") y = Math.round((boxH - height) / 2) + (layout.y || 0);
        else if (vertical === "bottom") y = boxH - height - (layout.y || 0);
      }

      if (parentRect) {
        x += parentRect.x;
        y += parentRect.y;
      }
      return new Rectangle(x, y, width, height);
    },

    computePageRects(page) {
      const rectMap = new Map();
      const roots = page.nodes
        .filter((n) => n.parentId === null)
        .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

      const layoutChildren = (parentNode, parentRect) => {
        const children = page.nodes
          .filter((n) => n.parentId === parentNode.id)
          .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
        if (children.length === 0) return;

        const pad = parentNode.layout.padding || 0;
        const gap = parentNode.layout.gap || 0;
        const dir = parentNode.layout.flexDirection || "none";
        const innerX = parentRect.x + pad;
        const innerY = parentRect.y + pad;
        const innerW = Math.max(16, parentRect.width - pad * 2);

        let cursorX = innerX;
        let cursorY = innerY;

        for (let i = 0; i < children.length; i++) {
          const child = children[i];
          let cRect;
          if (dir === "column") {
            const cw = Math.min(child.layout.width || innerW, innerW);
            const ch = child.layout.height || 36;
            cRect = new Rectangle(innerX, cursorY, cw, ch);
            cursorY += ch + gap;
          } else if (dir === "row") {
            const cw = child.layout.width || Math.floor((innerW - gap * (children.length - 1)) / children.length);
            const ch = child.layout.height || Math.max(24, parentRect.height - pad * 2);
            cRect = new Rectangle(cursorX, innerY, cw, ch);
            cursorX += cw + gap;
          } else if (dir === "grid") {
            const cols = Math.max(1, parentNode.layout.gridColumns || 2);
            const col = i % cols;
            const row = Math.floor(i / cols);
            const cellW = Math.floor((innerW - gap * (cols - 1)) / cols);
            const cellH = child.layout.height || 40;
            cRect = new Rectangle(innerX + col * (cellW + gap), innerY + row * (cellH + gap), cellW, cellH);
          } else {
            cRect = this.computeRect(child.layout, parentRect);
          }
          rectMap.set(child.id, cRect);
          layoutChildren(child, cRect);
        }
      };

      for (const root of roots) {
        const r = this.computeRect(root.layout, null);
        rectMap.set(root.id, r);
        layoutChildren(root, r);
      }
      return rectMap;
    },

    evalCondition(cond) {
      if (!cond || cond.type === "always") return true;
      if (cond.type === "switch") {
        if (typeof $gameSwitches === "undefined" || !$gameSwitches) return true;
        const actual = $gameSwitches.value(cond.switchId || 1);
        return actual === Boolean(cond.switchValue);
      }
      if (cond.type === "variable") {
        if (typeof $gameVariables === "undefined" || !$gameVariables) return true;
        const actual = Number($gameVariables.value(cond.variableId || 1));
        const target = Number(cond.compareValue || 0);
        switch (cond.operator) {
          case "==": return actual === target;
          case "!=": return actual !== target;
          case ">": return actual > target;
          case ">=": return actual >= target;
          case "<": return actual < target;
          case "<=": return actual <= target;
          default: return true;
        }
      }
      return true;
    },

    resolveColor(colorStr) {
      if (!colorStr) return "#ffffff";
      const match = /^\\\\C\\[(\\d{1,2})\\]$/i.exec(String(colorStr).trim());
      if (match && typeof ColorManager !== "undefined" && ColorManager.textColor) {
        return ColorManager.textColor(Number(match[1]));
      }
      return colorStr;
    },

    resolveText(node) {
      const binding = node.dataBinding || { source: "static" };
      const partyIdx = Math.max(0, (binding.partyIndex || 1) - 1);
      const actor =
        typeof $gameParty !== "undefined" && $gameParty && $gameParty.members
          ? $gameParty.members()[partyIdx] || $gameParty.leader()
          : null;

      switch (binding.source) {
        case "actor_name":
          return actor ? actor.name() + " Lv." + actor.level : node.text || "";
        case "actor_lv":
          return actor ? "Lv." + actor.level : "Lv.1";
        case "actor_class":
          return actor && actor.currentClass() ? actor.currentClass().name : "";
        case "actor_hp":
          return actor ? actor.hp + " / " + actor.mhp : "0 / 0";
        case "actor_mp":
          return actor ? actor.mp + " / " + actor.mmp : "0 / 0";
        case "actor_tp":
          return actor ? actor.tp + " / 100" : "0 / 100";
        case "gold":
          if (typeof $gameParty !== "undefined" && $gameParty) {
            return $gameParty.gold() + " " + TextManager.currencyUnit;
          }
          return node.text || "0 G";
        case "playtime":
          return typeof $gameSystem !== "undefined" && $gameSystem ? $gameSystem.playtimeText() : "00:00:00";
        case "map_name":
          return typeof $gameMap !== "undefined" && $gameMap ? $gameMap.displayName() || "" : "";
        case "variable":
          if (typeof $gameVariables !== "undefined" && $gameVariables) {
            const val = $gameVariables.value(binding.variableId || 1);
            return (node.text ? node.text + ": " : "") + String(val);
          }
          return node.text || "0";
        default:
          return node.text || "";
      }
    },

    resolveGaugeRate(node) {
      const binding = node.dataBinding || { source: "static" };
      const partyIdx = Math.max(0, (binding.partyIndex || 1) - 1);
      const actor =
        typeof $gameParty !== "undefined" && $gameParty && $gameParty.members
          ? $gameParty.members()[partyIdx] || $gameParty.leader()
          : null;
      if (!actor) return { rate: 1, text: "100 / 100" };
      if (binding.source === "actor_hp") {
        return { rate: actor.mhp > 0 ? actor.hp / actor.mhp : 0, text: actor.hp + " / " + actor.mhp };
      }
      if (binding.source === "actor_mp") {
        return { rate: actor.mmp > 0 ? actor.mp / actor.mmp : 0, text: actor.mp + " / " + actor.mmp };
      }
      if (binding.source === "actor_tp") {
        return { rate: actor.tp / 100, text: actor.tp + " / 100" };
      }
      return { rate: 0.75, text: "75%" };
    },

    applyNativeWindowStyle(win, node) {
      if (!win || !node) return;
      if (node.style && typeof node.style.opacity === "number") {
        win.backOpacity = Math.round(Math.max(0, Math.min(1, node.style.opacity)) * 255);
      }
      if (!this.evalCondition(node.visibleCondition)) {
        win.visible = false;
      }
    },

    parseImagePath(rawPath) {
      if (!rawPath || typeof rawPath !== "string") return null;
      let cleaned = rawPath.trim().split("\\\\").join("/");
      while (cleaned.startsWith("/")) cleaned = cleaned.slice(1);
      if (!cleaned || cleaned.includes("..")) return null;
      const withoutExt = cleaned.replace(/\\.(png|webp|jpg|jpeg)$/i, "");
      if (!withoutExt) return null;
      const parts = withoutExt.split("/").filter(Boolean);
      if (parts.length === 0) return null;
      let folder;
      let name;
      if (parts.length === 1) {
        folder = "img/pictures/";
        name = parts[0];
      } else if (parts[0].toLowerCase() === "img") {
        if (parts.length < 3) {
          folder = "img/pictures/";
          name = parts[parts.length - 1];
        } else {
          name = parts[parts.length - 1];
          folder = parts.slice(0, -1).join("/") + "/";
        }
      } else {
        name = parts[parts.length - 1];
        folder = "img/" + parts.slice(0, -1).join("/") + "/";
      }
      return { folder, name, canonical: folder + name + ".png" };
    },

    findSpatialNeighbor(buttons, rectMap, currentId, direction, wrap) {
      if (!Array.isArray(buttons) || buttons.length === 0) return -1;
      let currentIndex = -1;
      for (let i = 0; i < buttons.length; i++) {
        if (buttons[i] && buttons[i].id === currentId) {
          currentIndex = i;
          break;
        }
      }
      if (currentIndex < 0) return 0;
      if (buttons.length === 1) return currentIndex;

      const curRect = rectMap && rectMap.get(buttons[currentIndex].id);
      if (!curRect) return currentIndex;
      const curCx = curRect.x + curRect.width / 2;
      const curCy = curRect.y + curRect.height / 2;
      const isVertical = direction === "up" || direction === "down";
      const allowWrap = wrap !== false;

      let bestForwardIdx = -1;
      let bestForwardScore = Infinity;
      let bestWrapIdx = -1;
      let bestWrapScore = Infinity;

      for (let i = 0; i < buttons.length; i++) {
        if (i === currentIndex) continue;
        const r = rectMap && rectMap.get(buttons[i].id);
        if (!r) continue;
        const cx = r.x + r.width / 2;
        const cy = r.y + r.height / 2;
        const dx = cx - curCx;
        const dy = cy - curCy;

        let primary = 0;
        let cross = 0;
        if (direction === "right") {
          primary = dx;
          cross = Math.abs(dy);
        } else if (direction === "left") {
          primary = -dx;
          cross = Math.abs(dy);
        } else if (direction === "down") {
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
            bestForwardIdx = i;
          }
        } else if (allowWrap && primary < -2) {
          const wrapScore = cross * 4 + primary;
          if (wrapScore < bestWrapScore) {
            bestWrapScore = wrapScore;
            bestWrapIdx = i;
          }
        }
      }

      if (bestForwardIdx >= 0) return bestForwardIdx;
      if (allowWrap && bestWrapIdx >= 0) return bestWrapIdx;
      return currentIndex;
    },

    playCustomSe(name, volume, pitch) {
      if (!name || typeof AudioManager === "undefined" || !AudioManager.playSe) return false;
      AudioManager.playSe({
        name: String(name).trim(),
        volume: Math.max(0, Math.min(100, Number(volume) || 90)),
        pitch: Math.max(50, Math.min(150, Number(pitch) || 100)),
        pan: 0,
      });
      return true;
    },

    resolveFaceInfo(node) {
      if (!node) return null;
      if (node.faceSource === "static") {
        if (!node.faceName) return null;
        return {
          faceName: String(node.faceName),
          faceIndex: Math.max(0, Math.min(7, Number(node.faceIndex) || 0)),
        };
      }
      const partyIdx = ((node.dataBinding && node.dataBinding.partyIndex) || 1) - 1;
      const actor =
        typeof $gameParty !== "undefined" && $gameParty && $gameParty.members
          ? $gameParty.members()[partyIdx] || $gameParty.leader()
          : null;
      if (actor && typeof actor.faceName === "function") {
        return {
          faceName: actor.faceName(),
          faceIndex: typeof actor.faceIndex === "function" ? actor.faceIndex() : 0,
        };
      }
      if (node.faceName) {
        return {
          faceName: String(node.faceName),
          faceIndex: Math.max(0, Math.min(7, Number(node.faceIndex) || 0)),
        };
      }
      return null;
    },

    executeAction(action, scene) {
      if (!action || action.type === "none") return;
      if (action.type === "native_scene") {
        switch (action.action) {
          case "new_game":
            DataManager.setupNewGame();
            if (scene && scene.fadeOutAll) scene.fadeOutAll();
            SceneManager.goto(Scene_Map);
            break;
          case "continue":
          case "load":
            SceneManager.push(Scene_Load);
            break;
          case "item":
            SceneManager.push(Scene_Item);
            break;
          case "skill":
            SceneManager.push(Scene_Skill);
            break;
          case "equip":
            SceneManager.push(Scene_Equip);
            break;
          case "status":
            SceneManager.push(Scene_Status);
            break;
          case "save":
            SceneManager.push(Scene_Save);
            break;
          case "options":
            SceneManager.push(Scene_Options);
            break;
          case "pop_scene":
            SceneManager.pop();
            break;
          case "goto_title":
            SceneManager.goto(Scene_Title);
            break;
          case "shutdown":
            SceneManager.exit();
            break;
          default:
            break;
        }
      } else if (action.type === "custom_page") {
        Scene_MZUI_Custom.nextPageId = action.pageId;
        SceneManager.push(Scene_MZUI_Custom);
      } else if (action.type === "common_event") {
        if (typeof $gameTemp !== "undefined" && $gameTemp) {
          $gameTemp.reserveCommonEvent(action.commonEventId || 1);
          if (scene && !(scene instanceof Scene_Map)) {
            SceneManager.goto(Scene_Map);
          }
        }
      } else if (action.type === "switch") {
        if (typeof $gameSwitches !== "undefined" && $gameSwitches) {
          const id = action.switchId || 1;
          const cur = $gameSwitches.value(id);
          const next = action.operation === "on" ? true : action.operation === "off" ? false : !cur;
          $gameSwitches.setValue(id, next);
        }
      } else if (action.type === "variable") {
        if (typeof $gameVariables !== "undefined" && $gameVariables) {
          const id = action.variableId || 1;
          const cur = Number($gameVariables.value(id)) || 0;
          const delta = Number(action.value) || 0;
          const next = action.operation === "set" ? delta : action.operation === "add" ? cur + delta : cur - delta;
          $gameVariables.setValue(id, next);
        }
      } else if (action.type === "custom_js" && action.code) {
        try {
          new Function(action.code)();
        } catch (err) {
          console.error("[MZ UI Studio] Custom JS Error:", err);
        }
      }
    },
  };

  // ==========================================================================
  // 2. Custom Overlay & HUD Layer (Window_Selectable Compatible)
  // ==========================================================================
  MZUI.evaluateEntranceFrame = function (type, progress, slideDistance) {
    const dist = slideDistance !== undefined ? slideDistance : 24;
    const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 1));
    if (!type || type === "none" || t >= 1) {
      return { opacityMultiplier: 1, offsetX: 0, offsetY: 0, scale: 1 };
    }
    const inv = 1 - t;
    const eased = 1 - inv * inv * inv;
    const rem = 1 - eased;
    if (type === "fade") return { opacityMultiplier: eased, offsetX: 0, offsetY: 0, scale: 1 };
    if (type === "slide-up") return { opacityMultiplier: eased, offsetX: 0, offsetY: Math.round(dist * rem), scale: 1 };
    if (type === "slide-down") return { opacityMultiplier: eased, offsetX: 0, offsetY: -Math.round(dist * rem), scale: 1 };
    if (type === "slide-left") return { opacityMultiplier: eased, offsetX: Math.round(dist * rem), offsetY: 0, scale: 1 };
    if (type === "slide-right") return { opacityMultiplier: eased, offsetX: -Math.round(dist * rem), offsetY: 0, scale: 1 };
    if (type === "pop") return { opacityMultiplier: eased, offsetX: 0, offsetY: 0, scale: Number((0.85 + 0.15 * eased).toFixed(4)) };
    return { opacityMultiplier: 1, offsetX: 0, offsetY: 0, scale: 1 };
  };

  class Window_MZUI_PageLayer extends Window_Selectable {
    initialize(page, interactive) {
      const rect = new Rectangle(0, 0, Graphics.boxWidth, Graphics.boxHeight);
      super.initialize(rect);
      this._page = page;
      this._interactive = Boolean(interactive);
      this._rectMap = MZUI.computePageRects(page);
      this._buttons = [];
      this._bitmapCache = new Map();
      this._refreshTick = 0;
      this._animStartMs = Date.now();
      this._maxAnimDurationMs = (page && Array.isArray(page.nodes) ? page.nodes : []).reduce((m, n) => {
        const a = n && n.style && n.style.entranceAnimation;
        if (!a || a === "none") return m;
        const d = Math.max(50, Math.min(1500, Number(n.style.entranceDurationMs) || 220));
        return Math.max(m, d);
      }, 0);
      this._animDone = this._maxAnimDurationMs === 0;
      this.opacity = 0;
      this.backOpacity = 0;
      this.padding = 0;
      this.createContents();
      this.refresh();
      if (this._interactive && this._buttons.length > 0) {
        this.select(0);
        this.activate();
      } else {
        this.deactivate();
      }
    }

    maxItems() {
      return this._buttons ? this._buttons.length : 0;
    }

    itemRect(index) {
      const btn = this._buttons[index];
      if (!btn) return new Rectangle(0, 0, 0, 0);
      return this._rectMap.get(btn.id) || new Rectangle(0, 0, 0, 0);
    }

    updatePadding() {
      this.padding = 0;
    }

    isCursorVisible() {
      return this._interactive && this._index >= 0 && this._buttons.length > 0;
    }

    moveSpatialFocus(direction, wrap) {
      if (!this._interactive || !this._buttons || this._buttons.length === 0) return;
      const curBtn = this._buttons[this.index()];
      const nextIdx = MZUI.findSpatialNeighbor(
        this._buttons,
        this._rectMap,
        curBtn ? curBtn.id : null,
        direction,
        wrap
      );
      if (nextIdx >= 0 && nextIdx !== this.index()) {
        if (this.smoothSelect) {
          this.smoothSelect(nextIdx);
        } else {
          this.select(nextIdx);
        }
        const nextBtn = this._buttons[nextIdx];
        if (nextBtn && nextBtn.cursorSe) {
          MZUI.playCustomSe(nextBtn.cursorSe, nextBtn.seVolume, nextBtn.sePitch);
        }
        this.refresh();
      }
    }

    playOkSound() {
      const btn = this.selectedButtonNode();
      if (btn && btn.okSe && MZUI.playCustomSe(btn.okSe, btn.seVolume, btn.sePitch)) {
        return;
      }
      if (super.playOkSound) {
        super.playOkSound();
      } else if (typeof SoundManager !== "undefined" && SoundManager.playOk) {
        SoundManager.playOk();
      }
    }

    cursorDown(wrap) {
      this.moveSpatialFocus("down", wrap);
    }

    cursorUp(wrap) {
      this.moveSpatialFocus("up", wrap);
    }

    cursorRight(wrap) {
      this.moveSpatialFocus("right", wrap);
    }

    cursorLeft(wrap) {
      this.moveSpatialFocus("left", wrap);
    }

    refresh() {
      if (!this.contents || !this._page) return;
      this.contents.clear();
      this._rectMap = MZUI.computePageRects(this._page);
      const visibleNodes = this._page.nodes
        .filter((n) => MZUI.evalCondition(n.visibleCondition))
        .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

      this._buttons = visibleNodes.filter((n) => n.type === "button");

      const animElapsed = this._animDone ? 0 : Math.max(0, Date.now() - (this._animStartMs || 0));
      for (const node of visibleNodes) {
        const rect = this._rectMap.get(node.id);
        if (!rect) continue;
        const animType = node.style && node.style.entranceAnimation;
        if (!this._animDone && animType && animType !== "none") {
          const dur = Math.max(50, Math.min(1500, Number(node.style.entranceDurationMs) || 220));
          const frame = MZUI.evaluateEntranceFrame(animType, Math.min(1, animElapsed / dur), 24);
          const scaledW = Math.max(1, Math.round(rect.width * frame.scale));
          const scaledH = Math.max(1, Math.round(rect.height * frame.scale));
          const drawRect = {
            x: rect.x + frame.offsetX + Math.round((rect.width - scaledW) / 2),
            y: rect.y + frame.offsetY + Math.round((rect.height - scaledH) / 2),
            width: scaledW,
            height: scaledH,
          };
          this.drawNode(node, drawRect, frame.opacityMultiplier);
        } else {
          this.drawNode(node, rect, 1);
        }
      }
    }

    loadNodeBitmap(rawPath) {
      const parsed = MZUI.parseImagePath(rawPath);
      if (!parsed || typeof ImageManager === "undefined" || !ImageManager.loadBitmap) return null;
      if (this._bitmapCache.has(parsed.canonical)) {
        return this._bitmapCache.get(parsed.canonical);
      }
      const bmp = ImageManager.loadBitmap(parsed.folder, parsed.name);
      this._bitmapCache.set(parsed.canonical, bmp);
      if (bmp && !bmp.isReady() && bmp.addLoadListener) {
        bmp.addLoadListener(() => {
          if (!this._destroyed && this.contents) {
            this.refresh();
          }
        });
      }
      return bmp;
    }

    drawNineSlice(bmp, rect, sliceInput, opacity) {
      const srcW = bmp.width;
      const srcH = bmp.height;
      if (srcW <= 0 || srcH <= 0 || rect.width <= 0 || rect.height <= 0) return;
      const maxSlice = Math.floor(Math.min(srcW / 2, srcH / 2, rect.width / 2, rect.height / 2));
      const s = Math.max(0, Math.min(Math.round(sliceInput !== undefined ? sliceInput : 16), maxSlice));
      const xs = [
        { s: 0, sw: s, d: rect.x, dw: s },
        { s: s, sw: srcW - s * 2, d: rect.x + s, dw: rect.width - s * 2 },
        { s: srcW - s, sw: s, d: rect.x + rect.width - s, dw: s },
      ];
      const ys = [
        { s: 0, sh: s, d: rect.y, dh: s },
        { s: s, sh: srcH - s * 2, d: rect.y + s, dh: rect.height - s * 2 },
        { s: srcH - s, sh: s, d: rect.y + rect.height - s, dh: s },
      ];
      const prevAlpha = this.contents.paintOpacity;
      this.contents.paintOpacity = Math.round(Math.max(0, Math.min(1, opacity)) * 255);
      try {
        for (const ry of ys) {
          if (ry.sh <= 0 || ry.dh <= 0) continue;
          for (const rx of xs) {
            if (rx.sw <= 0 || rx.dw <= 0) continue;
            this.contents.blt(bmp, rx.s, ry.s, rx.sw, ry.sh, rx.d, ry.d, rx.dw, ry.dh);
          }
        }
      } finally {
        this.contents.paintOpacity = prevAlpha;
      }
    }

    drawImageNode(bmp, rect, fit, opacity) {
      const srcW = bmp.width;
      const srcH = bmp.height;
      if (srcW <= 0 || srcH <= 0 || rect.width <= 0 || rect.height <= 0) return;
      let sx = 0;
      let sy = 0;
      let sw = srcW;
      let sh = srcH;
      let dx = rect.x;
      let dy = rect.y;
      let dw = rect.width;
      let dh = rect.height;
      if (fit !== "fill") {
        const srcRatio = srcW / srcH;
        const dstRatio = rect.width / rect.height;
        if (fit === "cover") {
          if (srcRatio > dstRatio) {
            sw = Math.round(srcH * dstRatio);
            sx = Math.round((srcW - sw) / 2);
          } else {
            sh = Math.round(srcW / dstRatio);
            sy = Math.round((srcH - sh) / 2);
          }
        } else {
          if (srcRatio > dstRatio) {
            dh = Math.max(1, Math.round(rect.width / srcRatio));
          } else {
            dw = Math.max(1, Math.round(rect.height * srcRatio));
          }
          dx = rect.x + Math.round((rect.width - dw) / 2);
          dy = rect.y + Math.round((rect.height - dh) / 2);
        }
      }
      const prevAlpha = this.contents.paintOpacity;
      this.contents.paintOpacity = Math.round(Math.max(0, Math.min(1, opacity)) * 255);
      try {
        this.contents.blt(bmp, sx, sy, sw, sh, dx, dy, dw, dh);
      } finally {
        this.contents.paintOpacity = prevAlpha;
      }
    }

    loadIconSetBitmap() {
      if (typeof ImageManager === "undefined" || !ImageManager.loadSystem) return null;
      const key = "img/system/IconSet.png";
      if (this._bitmapCache.has(key)) return this._bitmapCache.get(key);
      const bmp = ImageManager.loadSystem("IconSet");
      this._bitmapCache.set(key, bmp);
      if (bmp && !bmp.isReady() && bmp.addLoadListener) {
        bmp.addLoadListener(() => {
          if (!this._destroyed && this.contents) this.refresh();
        });
      }
      return bmp;
    }

    loadFaceBitmap(faceName) {
      if (!faceName || typeof ImageManager === "undefined" || !ImageManager.loadFace) return null;
      const key = "img/faces/" + faceName + ".png";
      if (this._bitmapCache.has(key)) return this._bitmapCache.get(key);
      const bmp = ImageManager.loadFace(faceName);
      this._bitmapCache.set(key, bmp);
      if (bmp && !bmp.isReady() && bmp.addLoadListener) {
        bmp.addLoadListener(() => {
          if (!this._destroyed && this.contents) this.refresh();
        });
      }
      return bmp;
    }

    drawIconNode(node, rect, opacity) {
      const bmp = this.loadIconSetBitmap();
      if (!bmp || !bmp.isReady()) return;
      const idx = Math.max(0, Math.floor(Number(node.iconIndex) || 0));
      const pw = (typeof ImageManager !== "undefined" && ImageManager.iconWidth) || 32;
      const ph = (typeof ImageManager !== "undefined" && ImageManager.iconHeight) || 32;
      const sx = (idx % 16) * pw;
      const sy = Math.floor(idx / 16) * ph;
      const prevAlpha = this.contents.paintOpacity;
      this.contents.paintOpacity = Math.round(Math.max(0, Math.min(1, opacity)) * 255);
      try {
        this.contents.blt(bmp, sx, sy, pw, ph, rect.x, rect.y, rect.width, rect.height);
      } finally {
        this.contents.paintOpacity = prevAlpha;
      }
    }

    drawFaceNode(node, rect, opacity) {
      const info = MZUI.resolveFaceInfo(node);
      if (!info || !info.faceName) return;
      const bmp = this.loadFaceBitmap(info.faceName);
      if (!bmp || !bmp.isReady()) return;
      const fw = (typeof ImageManager !== "undefined" && ImageManager.faceWidth) || 144;
      const fh = (typeof ImageManager !== "undefined" && ImageManager.faceHeight) || 144;
      const sx = (info.faceIndex % 4) * fw;
      const sy = Math.floor(info.faceIndex / 4) * fh;
      const prevAlpha = this.contents.paintOpacity;
      this.contents.paintOpacity = Math.round(Math.max(0, Math.min(1, opacity)) * 255);
      try {
        this.contents.blt(bmp, sx, sy, fw, fh, rect.x, rect.y, rect.width, rect.height);
      } finally {
        this.contents.paintOpacity = prevAlpha;
      }
    }

    drawNode(node, rect, alphaMultiplier) {
      const style = node.style || {};
      const baseOpacity = style.opacity !== undefined ? style.opacity : 1;
      let opacity = baseOpacity * (alphaMultiplier !== undefined ? alphaMultiplier : 1);
      let drawRect = rect;
      const isFocusedBtn =
        this._interactive &&
        node.type === "button" &&
        this._buttons &&
        this._buttons[this.index()] === node;
      const focusFx = isFocusedBtn ? style.focusEffect || "none" : "none";
      if (focusFx === "lift") {
        drawRect = { x: rect.x, y: rect.y - 3, width: rect.width, height: rect.height };
      } else if (focusFx === "scale") {
        const dw = Math.round(rect.width * 1.04);
        const dh = Math.round(rect.height * 1.04);
        drawRect = {
          x: rect.x - Math.round((dw - rect.width) / 2),
          y: rect.y - Math.round((dh - rect.height) / 2),
          width: dw,
          height: dh,
        };
      } else if (focusFx === "pulse") {
        const wave = 0.85 + 0.15 * Math.sin((this._refreshTick || 0) * 0.25);
        opacity = Math.max(0.2, Math.min(1, opacity * wave));
      }

      let drewNineSlice = false;

      if (style.borderStyle === "nine-slice" && style.nineSliceImage) {
        const nsBmp = this.loadNodeBitmap(style.nineSliceImage);
        if (nsBmp && nsBmp.isReady()) {
          this.drawNineSlice(nsBmp, drawRect, style.nineSliceBorder, opacity);
          drewNineSlice = true;
        }
      }

      let drewPictureButton = false;
      if (node.type === "button" && node.imagePath) {
        const isContinueDisabled =
          node.action &&
          node.action.type === "native_scene" &&
          node.action.action === "continue" &&
          typeof DataManager !== "undefined" &&
          DataManager.isAnySavefileExists &&
          !DataManager.isAnySavefileExists();
        const chosenPath =
          isContinueDisabled && node.disabledImagePath
            ? node.disabledImagePath
            : isFocusedBtn && node.hoverImagePath
            ? node.hoverImagePath
            : node.imagePath;
        const btnBmp = this.loadNodeBitmap(chosenPath);
        if (btnBmp && btnBmp.isReady()) {
          const btnAlpha = isContinueDisabled ? opacity * 0.45 : opacity;
          this.drawImageNode(btnBmp, drawRect, style.imageFit || "contain", btnAlpha);
          drewPictureButton = true;
        }
      }

      if (!drewNineSlice && !drewPictureButton) {
        const ctx = this.contents.context;
        ctx.save();
        ctx.globalAlpha = opacity;

        if (style.backgroundColor && style.backgroundColor !== "transparent") {
          ctx.fillStyle = isFocusedBtn && style.hoverColor ? style.hoverColor : style.backgroundColor;
          this.fillRoundRect(ctx, drawRect.x, drawRect.y, drawRect.width, drawRect.height, style.borderRadius || 0);
        }

        if (style.borderStyle && style.borderStyle !== "none") {
          ctx.strokeStyle =
            isFocusedBtn && focusFx !== "none"
              ? style.selectedColor || "#818cf8"
              : style.borderColor || "#9bb0e0";
          ctx.lineWidth = isFocusedBtn && focusFx !== "none" ? (style.borderWidth || 2) + 1 : style.borderWidth || 2;
          this.strokeRoundRect(
            ctx,
            drawRect.x + 1,
            drawRect.y + 1,
            drawRect.width - 2,
            drawRect.height - 2,
            style.borderRadius || 0
          );
        }
        ctx.restore();
      }

      if (node.type === "image" && node.imagePath) {
        const imgBmp = this.loadNodeBitmap(node.imagePath);
        if (imgBmp && imgBmp.isReady()) {
          this.drawImageNode(imgBmp, drawRect, style.imageFit || "contain", opacity);
        }
      } else if (node.type === "icon") {
        this.drawIconNode(node, drawRect, opacity);
      } else if (node.type === "face") {
        this.drawFaceNode(node, drawRect, opacity);
      } else if (node.type === "text" || (node.type === "button" && (!drewPictureButton || node.showButtonText))) {
        this.contents.fontSize = style.fontSize || 18;
        this.changeTextColor(MZUI.resolveColor(style.textColor));
        const text = MZUI.resolveText(node);
        const align = style.textAlign || (node.type === "button" ? "center" : "left");
        const ty = drawRect.y + Math.floor((drawRect.height - this.contents.fontSize) / 2) - 4;
        this.drawText(text, drawRect.x + 8, ty, Math.max(16, drawRect.width - 16), align);
        this.resetFontSettings();
      } else if (node.type === "gauge") {
        const g = MZUI.resolveGaugeRate(node);
        const barY = drawRect.y + drawRect.height - 10;
        const barW = Math.max(16, drawRect.width - 12);
        this.contents.fillRect(drawRect.x + 6, barY, barW, 8, "#202040");
        const fillW = Math.round(barW * Math.max(0, Math.min(1, g.rate)));
        this.contents.gradientFillRect(
          drawRect.x + 6,
          barY,
          fillW,
          8,
          style.gaugeColor1 || "#e08040",
          style.gaugeColor2 || "#f0c040"
        );
        this.contents.fontSize = Math.max(12, style.fontSize || 13);
        this.changeTextColor(MZUI.resolveColor(style.textColor));
        this.drawText(node.text || "HP", drawRect.x + 6, drawRect.y, barW, "left");
        this.drawText(g.text, drawRect.x + 6, drawRect.y, barW, "right");
        this.resetFontSettings();
      }
    }

    fillRoundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
      ctx.fill();
    }

    strokeRoundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
      ctx.stroke();
    }

    selectedButtonNode() {
      return this._buttons[this.index()] || null;
    }

    isHudInputAllowed() {
      if (typeof $gameMap !== "undefined" && $gameMap && $gameMap.isEventRunning && $gameMap.isEventRunning()) {
        return false;
      }
      if (typeof $gameMessage !== "undefined" && $gameMessage && $gameMessage.isBusy && $gameMessage.isBusy()) {
        return false;
      }
      return true;
    }

    hitTestButton(x, y) {
      if (!this._buttons || !this._rectMap) return null;
      for (const btn of this._buttons) {
        if (!MZUI.evalCondition(btn.visibleCondition)) continue;
        const r = this._rectMap.get(btn.id);
        if (r && x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) {
          return btn;
        }
      }
      return null;
    }

    processOverlayTouch() {
      if (!this._interactive && this.isHudInputAllowed() && TouchInput.isTriggered()) {
        const hitBtn = this.hitTestButton(TouchInput.x, TouchInput.y);
        if (hitBtn) {
          if (!hitBtn.okSe || !MZUI.playCustomSe(hitBtn.okSe, hitBtn.seVolume, hitBtn.sePitch)) {
            SoundManager.playOk();
          }
          MZUI.executeAction(hitBtn.action, SceneManager._scene);
          TouchInput.clear();
          return true;
        }
      }
      return false;
    }

    update() {
      super.update();
      this._refreshTick++;
      if (!this._animDone) {
        if (Date.now() - (this._animStartMs || 0) >= this._maxAnimDurationMs) {
          this._animDone = true;
        }
        this.refresh();
      } else if (!this._interactive && this._refreshTick % 12 === 0) {
        this.refresh();
      } else if (this._interactive && this._refreshTick % 6 === 0) {
        const curBtn = this.selectedButtonNode();
        if (curBtn && curBtn.style && curBtn.style.focusEffect === "pulse") {
          this.refresh();
        }
      }
      this.processOverlayTouch();
    }
  }

  // ==========================================================================
  // 3. Custom Subpage / Popup Scene (Esc Cancel Stack Supported)
  // ==========================================================================
  class Scene_MZUI_Custom extends Scene_MenuBase {
    create() {
      super.create();
      const page = MZUI.getPageById(Scene_MZUI_Custom.nextPageId);
      if (!page) {
        SceneManager.pop();
        return;
      }
      this._mzuiLayer = new Window_MZUI_PageLayer(page, true);
      this._mzuiLayer.setHandler("ok", this.onLayerOk.bind(this));
      this._mzuiLayer.setHandler("cancel", this.popScene.bind(this));
      this.addWindow(this._mzuiLayer);
    }

    onLayerOk() {
      const node = this._mzuiLayer.selectedButtonNode();
      if (node) MZUI.executeAction(node.action, this);
      if (this._mzuiLayer) this._mzuiLayer.activate();
    }
  }
  Scene_MZUI_Custom.nextPageId = "";

  // ==========================================================================
  // 4. Scene Hooks: Title / Map HUD / Native-First Scene_Menu Positioning
  // ==========================================================================
  if (ENABLE_TITLE_UI) {
    const _Scene_Title_createCommandWindow = Scene_Title.prototype.createCommandWindow;
    Scene_Title.prototype.createCommandWindow = function () {
      const page = MZUI.getPageByScene("Scene_Title");
      if (!page) {
        _Scene_Title_createCommandWindow.call(this);
        return;
      }
      this._mzuiLayer = new Window_MZUI_PageLayer(page, true);
      this._mzuiLayer.setHandler("ok", () => {
        const node = this._mzuiLayer.selectedButtonNode();
        if (node) MZUI.executeAction(node.action, this);
        if (this._mzuiLayer) this._mzuiLayer.activate();
      });
      this.addWindow(this._mzuiLayer);
      this._commandWindow = this._mzuiLayer;
    };
  }

  if (ENABLE_MAP_HUD) {
    const _Scene_Map_createDisplayObjects = Scene_Map.prototype.createDisplayObjects;
    Scene_Map.prototype.createDisplayObjects = function () {
      _Scene_Map_createDisplayObjects.call(this);
      const page = MZUI.getPageByScene("Scene_Map");
      if (page) {
        this._mzuiHudLayer = new Window_MZUI_PageLayer(page, false);
        if (this._windowLayer) {
          this._mzuiHudLayer.x = this._windowLayer.x;
          this._mzuiHudLayer.y = this._windowLayer.y;
          const wlIdx = this.children ? this.children.indexOf(this._windowLayer) : -1;
          if (wlIdx >= 0 && this.addChildAt) {
            this.addChildAt(this._mzuiHudLayer, wlIdx);
          } else {
            this.addChild(this._mzuiHudLayer);
          }
        } else {
          this.addChild(this._mzuiHudLayer);
        }
      }
    };

    const _Scene_Map_isAnyButtonPressed = Scene_Map.prototype.isAnyButtonPressed;
    Scene_Map.prototype.isAnyButtonPressed = function () {
      if (_Scene_Map_isAnyButtonPressed.call(this)) return true;
      if (
        this._mzuiHudLayer &&
        this._mzuiHudLayer.isHudInputAllowed() &&
        this._mzuiHudLayer.hitTestButton(TouchInput.x, TouchInput.y)
      ) {
        return true;
      }
      return false;
    };
  }

  if (ENABLE_MENU_POSITIONING) {
    // Native-First Positioning: Only override Rects for slots explicitly configured in data/CustomUI.json.
    // All native windows (Window_MenuCommand, Window_Gold, Window_MenuStatus) remain intact for 3rd-party plugins!
    const _Scene_Menu_commandWindowRect = Scene_Menu.prototype.commandWindowRect;
    Scene_Menu.prototype.commandWindowRect = function () {
      const node = MZUI.findNativeSlotNode("Scene_Menu", "menu_command");
      return node ? MZUI.computeRect(node.layout, null) : _Scene_Menu_commandWindowRect.call(this);
    };

    const _Scene_Menu_goldWindowRect = Scene_Menu.prototype.goldWindowRect;
    Scene_Menu.prototype.goldWindowRect = function () {
      const node = MZUI.findNativeSlotNode("Scene_Menu", "menu_gold");
      return node ? MZUI.computeRect(node.layout, null) : _Scene_Menu_goldWindowRect.call(this);
    };

    const _Scene_Menu_statusWindowRect = Scene_Menu.prototype.statusWindowRect;
    Scene_Menu.prototype.statusWindowRect = function () {
      const node = MZUI.findNativeSlotNode("Scene_Menu", "menu_status");
      return node ? MZUI.computeRect(node.layout, null) : _Scene_Menu_statusWindowRect.call(this);
    };

    const _Scene_Menu_createCommandWindow = Scene_Menu.prototype.createCommandWindow;
    Scene_Menu.prototype.createCommandWindow = function () {
      _Scene_Menu_createCommandWindow.call(this);
      const node = MZUI.findNativeSlotNode("Scene_Menu", "menu_command");
      MZUI.applyNativeWindowStyle(this._commandWindow, node);
    };

    const _Scene_Menu_createGoldWindow = Scene_Menu.prototype.createGoldWindow;
    Scene_Menu.prototype.createGoldWindow = function () {
      _Scene_Menu_createGoldWindow.call(this);
      const node = MZUI.findNativeSlotNode("Scene_Menu", "menu_gold");
      MZUI.applyNativeWindowStyle(this._goldWindow, node);
    };

    const _Scene_Menu_createStatusWindow = Scene_Menu.prototype.createStatusWindow;
    Scene_Menu.prototype.createStatusWindow = function () {
      _Scene_Menu_createStatusWindow.call(this);
      const node = MZUI.findNativeSlotNode("Scene_Menu", "menu_status");
      MZUI.applyNativeWindowStyle(this._statusWindow, node);
    };

    const _Scene_Menu_create = Scene_Menu.prototype.create;
    Scene_Menu.prototype.create = function () {
      _Scene_Menu_create.call(this);
      const overlayPage = MZUI.getCustomOverlayPage("Scene_Menu");
      if (overlayPage) {
        this._mzuiOverlayLayer = new Window_MZUI_PageLayer(overlayPage, false);
        if (this._windowLayer) {
          this._mzuiOverlayLayer.x = this._windowLayer.x;
          this._mzuiOverlayLayer.y = this._windowLayer.y;
        }
        // Add directly to Scene (not _windowLayer) so MZ WindowLayer stencil masking does NOT erase native windows!
        this.addChild(this._mzuiOverlayLayer);
      }
    };

    const _Scene_Menu_update = Scene_Menu.prototype.update;
    Scene_Menu.prototype.update = function () {
      if (this._mzuiOverlayLayer) {
        this._mzuiOverlayLayer.processOverlayTouch();
      }
      _Scene_Menu_update.call(this);
    };

    if (typeof Window_MenuCommand !== "undefined" && Window_MenuCommand.prototype) {
      const ACTION_TO_MENU_SYMBOL = {
        item: "item",
        skill: "skill",
        equip: "equip",
        status: "status",
        formation: "formation",
        options: "options",
        save: "save",
        goto_title: "gameEnd",
        shutdown: "gameEnd",
      };
      const STANDARD_MENU_SYMBOLS = new Set([
        "item",
        "skill",
        "equip",
        "status",
        "formation",
        "options",
        "save",
        "gameEnd",
      ]);

      const _Window_MenuCommand_makeCommandList = Window_MenuCommand.prototype.makeCommandList;
      Window_MenuCommand.prototype.makeCommandList = function () {
        _Window_MenuCommand_makeCommandList.call(this);
        const page = MZUI.getPageByScene("Scene_Menu");
        const cmdWin = MZUI.findNativeSlotNode("Scene_Menu", "menu_command");
        if (!page || !cmdWin || !Array.isArray(this._list)) return;

        const childButtons = page.nodes
          .filter((n) => n.parentId === cmdWin.id && n.type === "button" && MZUI.evalCondition(n.visibleCondition));
        if (childButtons.length === 0) return;

        const bySymbol = new Map();
        const orderedSymbols = [];
        for (const btn of childButtons) {
          if (btn.action && btn.action.type === "native_scene") {
            const sym = ACTION_TO_MENU_SYMBOL[btn.action.action];
            if (sym) {
              bySymbol.set(sym, btn);
              if (!orderedSymbols.includes(sym)) orderedSymbols.push(sym);
            }
          }
        }

        const existingBySymbol = new Map();
        const thirdPartyCommands = [];
        for (const cmd of this._list) {
          if (STANDARD_MENU_SYMBOLS.has(cmd.symbol)) {
            existingBySymbol.set(cmd.symbol, cmd);
          } else {
            // Preserve all 3rd-party plugin commands untouched
            thirdPartyCommands.push(cmd);
          }
        }

        const nextList = [];
        for (const sym of orderedSymbols) {
          const orig = existingBySymbol.get(sym);
          const btn = bySymbol.get(sym);
          if (!orig || !btn) continue;
          nextList.push(
            Object.assign({}, orig, {
              name: btn.text || orig.name,
              _mzuiTextColor: btn.style && btn.style.textColor ? btn.style.textColor : null,
              _mzuiTextAlign: btn.style && btn.style.textAlign ? btn.style.textAlign : null,
            })
          );
        }
        for (const thirdParty of thirdPartyCommands) {
          nextList.push(thirdParty);
        }
        this._list = nextList;
      };

      const _Window_MenuCommand_drawItem = Window_MenuCommand.prototype.drawItem;
      Window_MenuCommand.prototype.drawItem = function (index) {
        const cmd = this._list && this._list[index];
        if (cmd && cmd._mzuiTextColor) {
          const rect = this.itemLineRect(index);
          const align = cmd._mzuiTextAlign || this.itemTextAlign();
          this.changeTextColor(MZUI.resolveColor(cmd._mzuiTextColor));
          this.changePaintOpacity(this.isCommandEnabled(index));
          this.drawText(this.commandName(index), rect.x, rect.y, rect.width, align);
          this.resetTextColor();
          return;
        }
        if (_Window_MenuCommand_drawItem) {
          _Window_MenuCommand_drawItem.call(this, index);
        }
      };
    }
  }

  if (ENABLE_SUBSCENE_POSITIONING) {
    const installNativeSceneHooks = (SceneClass, sceneName, slots) => {
      if (typeof SceneClass === "undefined" || !SceneClass || !SceneClass.prototype) return;

      for (const def of slots) {
        const _origRect = SceneClass.prototype[def.rectMethod];
        if (typeof _origRect === "function") {
          SceneClass.prototype[def.rectMethod] = function () {
            const node = MZUI.findNativeSlotNode(sceneName, def.slot);
            return node ? MZUI.computeRect(node.layout, null) : _origRect.call(this);
          };
        }

        const _origCreateWin = SceneClass.prototype[def.createMethod];
        if (typeof _origCreateWin === "function") {
          SceneClass.prototype[def.createMethod] = function () {
            _origCreateWin.call(this);
            const node = MZUI.findNativeSlotNode(sceneName, def.slot);
            MZUI.applyNativeWindowStyle(this[def.prop], node);
          };
        }
      }

      const _origCreate = SceneClass.prototype.create;
      if (typeof _origCreate === "function") {
        SceneClass.prototype.create = function () {
          _origCreate.call(this);
          const overlayPage = MZUI.getCustomOverlayPage(sceneName);
          if (overlayPage) {
            this._mzuiOverlayLayer = new Window_MZUI_PageLayer(overlayPage, false);
            if (this._windowLayer) {
              this._mzuiOverlayLayer.x = this._windowLayer.x;
              this._mzuiOverlayLayer.y = this._windowLayer.y;
            }
            // Add directly to Scene (not _windowLayer) to avoid WindowLayer stencil clipping
            this.addChild(this._mzuiOverlayLayer);
          }
        };
      }

      const _origUpdate = SceneClass.prototype.update;
      if (typeof _origUpdate === "function") {
        SceneClass.prototype.update = function () {
          if (this._mzuiOverlayLayer) {
            this._mzuiOverlayLayer.processOverlayTouch();
          }
          _origUpdate.call(this);
        };
      }
    };

    if (typeof Scene_Item !== "undefined") {
      installNativeSceneHooks(Scene_Item, "Scene_Item", [
        { slot: "item_help", rectMethod: "helpWindowRect", createMethod: "createHelpWindow", prop: "_helpWindow" },
        { slot: "item_category", rectMethod: "categoryWindowRect", createMethod: "createCategoryWindow", prop: "_categoryWindow" },
        { slot: "item_list", rectMethod: "itemWindowRect", createMethod: "createItemWindow", prop: "_itemWindow" },
      ]);
    }

    if (typeof Scene_Skill !== "undefined") {
      installNativeSceneHooks(Scene_Skill, "Scene_Skill", [
        { slot: "skill_help", rectMethod: "helpWindowRect", createMethod: "createHelpWindow", prop: "_helpWindow" },
        { slot: "skill_type", rectMethod: "skillTypeWindowRect", createMethod: "createSkillTypeWindow", prop: "_skillTypeWindow" },
        { slot: "skill_status", rectMethod: "statusWindowRect", createMethod: "createStatusWindow", prop: "_statusWindow" },
        { slot: "skill_list", rectMethod: "itemWindowRect", createMethod: "createItemWindow", prop: "_itemWindow" },
      ]);
    }

    if (typeof Scene_Equip !== "undefined") {
      installNativeSceneHooks(Scene_Equip, "Scene_Equip", [
        { slot: "equip_help", rectMethod: "helpWindowRect", createMethod: "createHelpWindow", prop: "_helpWindow" },
        { slot: "equip_status", rectMethod: "statusWindowRect", createMethod: "createStatusWindow", prop: "_statusWindow" },
        { slot: "equip_command", rectMethod: "commandWindowRect", createMethod: "createCommandWindow", prop: "_commandWindow" },
        { slot: "equip_slot", rectMethod: "slotWindowRect", createMethod: "createSlotWindow", prop: "_slotWindow" },
        { slot: "equip_item", rectMethod: "itemWindowRect", createMethod: "createItemWindow", prop: "_itemWindow" },
      ]);
    }

    if (typeof Scene_Status !== "undefined") {
      installNativeSceneHooks(Scene_Status, "Scene_Status", [
        { slot: "status_profile", rectMethod: "profileWindowRect", createMethod: "createProfileWindow", prop: "_profileWindow" },
        { slot: "status_main", rectMethod: "statusWindowRect", createMethod: "createStatusWindow", prop: "_statusWindow" },
        { slot: "status_params", rectMethod: "statusParamsWindowRect", createMethod: "createStatusParamsWindow", prop: "_statusParamsWindow" },
        { slot: "status_equip", rectMethod: "statusEquipWindowRect", createMethod: "createStatusEquipWindow", prop: "_statusEquipWindow" },
      ]);
    }

    if (typeof Scene_Options !== "undefined") {
      installNativeSceneHooks(Scene_Options, "Scene_Options", [
        { slot: "options_list", rectMethod: "optionsWindowRect", createMethod: "createOptionsWindow", prop: "_optionsWindow" },
      ]);
    }

    if (typeof Scene_Save !== "undefined") {
      installNativeSceneHooks(Scene_Save, "Scene_Save", [
        { slot: "save_help", rectMethod: "helpWindowRect", createMethod: "createHelpWindow", prop: "_helpWindow" },
        { slot: "save_list", rectMethod: "listWindowRect", createMethod: "createListWindow", prop: "_listWindow" },
      ]);
    }

    if (typeof Scene_Load !== "undefined") {
      installNativeSceneHooks(Scene_Load, "Scene_Load", [
        { slot: "load_help", rectMethod: "helpWindowRect", createMethod: "createHelpWindow", prop: "_helpWindow" },
        { slot: "load_list", rectMethod: "listWindowRect", createMethod: "createListWindow", prop: "_listWindow" },
      ]);
    }

    if (typeof Scene_GameEnd !== "undefined") {
      installNativeSceneHooks(Scene_GameEnd, "Scene_GameEnd", [
        { slot: "gameend_command", rectMethod: "commandWindowRect", createMethod: "createCommandWindow", prop: "_commandWindow" },
      ]);
    }
  }

  // ==========================================================================
  // 5. Picture-Click Binding Commands & Anti-Flicker / Native Menu Lock
  //    (Integrated from rpgmz-custom-picture-ui-tutorial / UI_Tutorial_Core)
  // ==========================================================================
  if (typeof PluginManager !== "undefined" && PluginManager.registerCommand) {
    PluginManager.registerCommand(PLUGIN_NAME, "BindPicture", (args) => {
      if (typeof $gameScreen === "undefined" || !$gameScreen) return;
      const picId = Number(args.pictureId) || 0;
      const ceId = Number(args.commonEventId) || 0;
      if (picId <= 0 || ceId <= 0) return;
      if (!$gameScreen._mzuiPictureBinds) $gameScreen._mzuiPictureBinds = {};
      $gameScreen._mzuiPictureBinds[picId] = ceId;
    });
    PluginManager.registerCommand(PLUGIN_NAME, "ClearPictureBind", (args) => {
      if (typeof $gameScreen === "undefined" || !$gameScreen || !$gameScreen._mzuiPictureBinds) return;
      delete $gameScreen._mzuiPictureBinds[Number(args.pictureId) || 0];
    });
  }

  if (typeof Scene_Map !== "undefined" && Scene_Map && Scene_Map.prototype) {
    if (DISABLE_NATIVE_MENU) {
      Scene_Map.prototype.isMenuEnabled = function () {
        return false;
      };
      Scene_Map.prototype.isMenuCalled = function () {
        return false;
      };
      Scene_Map.prototype.createMenuButton = function () {};
    }

    if (HIDE_MAP_TILEMAP && typeof Spriteset_Map !== "undefined" && Spriteset_Map.prototype) {
      const _Spriteset_Map_createTilemap = Spriteset_Map.prototype.createTilemap;
      Spriteset_Map.prototype.createTilemap = function () {
        _Spriteset_Map_createTilemap.call(this);
        if (this._tilemap) this._tilemap.visible = false;
        if (typeof Bitmap !== "undefined" && typeof Sprite !== "undefined") {
          const bg = new Sprite(new Bitmap(Graphics.width || 816, Graphics.height || 624));
          bg.bitmap.fillAll("#0f172a");
          this._baseSprite.addChildAt(bg, 0);
        }
      };

      const _Scene_Map_isReady = Scene_Map.prototype.isReady;
      Scene_Map.prototype.isReady = function () {
        if (!_Scene_Map_isReady.call(this)) return false;
        if (typeof $gameScreen !== "undefined" && $gameScreen && Array.isArray($gameScreen._pictures)) {
          for (const pic of $gameScreen._pictures) {
            if (pic && pic.name && pic.name()) {
              const bmp = ImageManager.loadPicture(pic.name());
              if (bmp && !bmp.isReady()) return false;
            }
          }
        }
        return true;
      };
    }

    const _Scene_Map_update_picBind = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function () {
      _Scene_Map_update_picBind.call(this);
      if (
        typeof $gameScreen === "undefined" ||
        !$gameScreen ||
        !$gameScreen._mzuiPictureBinds ||
        typeof TouchInput === "undefined" ||
        !TouchInput.isTriggered() ||
        (typeof $gameMap !== "undefined" && $gameMap && $gameMap.isEventRunning && $gameMap.isEventRunning()) ||
        (typeof $gameMessage !== "undefined" && $gameMessage && $gameMessage.isBusy && $gameMessage.isBusy())
      ) {
        return;
      }
      const spriteset = this._spriteset;
      const container = spriteset && spriteset._pictureContainer;
      if (!container || !Array.isArray(container.children)) return;
      const tx = TouchInput.x;
      const ty = TouchInput.y;
      for (let i = container.children.length - 1; i >= 0; i--) {
        const sp = container.children[i];
        if (!sp || !sp._pictureId || !sp.visible || sp.opacity <= 0) continue;
        const ceId = $gameScreen._mzuiPictureBinds[sp._pictureId];
        if (!ceId || !sp.bitmap || !sp.bitmap.isReady()) continue;
        const w = sp.bitmap.width * Math.abs(sp.scale ? sp.scale.x : 1);
        const h = sp.bitmap.height * Math.abs(sp.scale ? sp.scale.y : 1);
        const ax = sp.anchor ? sp.anchor.x : 0;
        const ay = sp.anchor ? sp.anchor.y : 0;
        const left = sp.x - w * ax;
        const top = sp.y - h * ay;
        if (tx >= left && tx <= left + w && ty >= top && ty <= top + h) {
          if (typeof SoundManager !== "undefined" && SoundManager.playOk) SoundManager.playOk();
          if (typeof $gameTemp !== "undefined" && $gameTemp && $gameTemp.reserveCommonEvent) {
            $gameTemp.reserveCommonEvent(ceId);
          }
          TouchInput.clear();
          break;
        }
      }
    };
  }

  window.MZUI_Studio_Runtime = MZUI;
  window.Scene_MZUI_Custom = Scene_MZUI_Custom;
})();
`;
}

export function compileMZRuntimePlugin(
  project: MZUIProject,
  options: CompileOptions = {}
): CompileResult {
  const filename = options.pluginName || 'MZ_CustomUI_Runtime.js';
  const code = generateFixedRuntimePlugin(options);
  const dataJson = serializeCustomUIJson(project);
  const totalNodes = project.pages.reduce((sum, p) => sum + p.nodes.length, 0);
  const customPages = project.pages.filter((p) => !p.isBuiltIn).length;

  return {
    filename,
    code,
    dataFilename: 'CustomUI.json',
    dataJson,
    stats: {
      pageCount: project.pages.length,
      nodeCount: totalNodes,
      customPageCount: customPages,
      runtimeBytes: new TextEncoder().encode(code).length,
      dataBytes: new TextEncoder().encode(dataJson).length,
    },
  };
}
