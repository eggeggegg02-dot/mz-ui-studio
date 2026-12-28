# MZ UI Studio

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/eggeggegg02-dot/mz-ui-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/eggeggegg02-dot/mz-ui-studio/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/release-v0.6.0--beta.1-orange.svg)](https://github.com/eggeggegg02-dot/mz-ui-studio/releases)

**Open-source, 100% client-side, zero-AI-API visual UI framework editor and native plugin compiler for RPG Maker MZ.**

> 🌐 **Live Demo (GitHub Pages)**: [https://eggeggegg02-dot.github.io/mz-ui-studio/](https://eggeggegg02-dot.github.io/mz-ui-studio/)
> *(Switch languages anytime via the top-right Globe menu: **EN** / **繁體中文** / **日本語**, or via URL `?lang=en`, `?lang=zh-TW`, `?lang=ja`.)*

---

## Why MZ UI Studio?

- **100% Browser-Local & Private**: Mount your local RPG Maker MZ folder directly in browser memory—zero cloud uploads, zero backend, zero telemetry, zero AI API keys.
- **Native-First Runtime (`v2.6` Decoupled Architecture)**: Edit with modern Flexbox/anchor layout guides in the browser, and export a clean, project-agnostic `MZ_CustomUI_Runtime.js` plus a standalone `data/CustomUI.json`.
- **100% Core MZ Scene Compatibility**: Native-First positioning covers all core scenes—`Scene_Menu`, `Scene_Item`, `Scene_Skill`, `Scene_Equip`, `Scene_Status`, `Scene_Options`, `Scene_Save`, `Scene_Load`, and `Scene_GameEnd` (25 native slots)—preserving native windows and third-party `addOriginalCommands` hooks while letting you recolor commands or detach buttons onto non-clipped overlays.
- **Lossless Surgical Patch**: Optionally export safe patches for `System.json` (resolution sync) and `CommonEvents.json` (strictly preserving index `0: null` and existing events) with a pre-export Diff preview.

---

## 2-Step Installation in RPG Maker MZ

1. **Install the Runtime Plugin (once)**
   - Export and copy `MZ_CustomUI_Runtime.js` into your project's `js/plugins/` folder.
   - Enable `MZ_CustomUI_Runtime` in the RPG Maker MZ **Plugin Manager**.
2. **Drop Your Layout Data (anytime you tweak the UI)**
   - Export and copy `CustomUI.json` into your project's `data/CustomUI.json`.
   - Whenever you adjust layouts, colors, or bindings later, **you only need to replace `data/CustomUI.json`**—no need to reinstall or reconfigure the plugin.

*(If `data/CustomUI.json` is missing, the runtime gracefully falls back to the native RPG Maker MZ UI without crashing. Upgrading from `v0.2.0`–`v0.5.0`? Simply replace `js/plugins/MZ_CustomUI_Runtime.js` with the `v2.6` export—your existing `data/CustomUI.json` remains 100% backward compatible.)*

---

## Key Features

- **4 Core UI Modules + Unlimited Custom Subpages**
  - **Title & Boot** (`Scene_Title`, custom popups/subpages)
  - **Map HUD** (`Scene_Map` overlay: HP/MP/TP gauges, Gold, Map Name, Quest variable, Quick buttons)
  - **Main Menu Hub** (`Scene_Menu`: Native-First command bar, party cards, gold/location/playtime, detached buttons)
  - **Core Sub-Scenes (100% Native-First `v2.4+`)**: `Scene_Item`, `Scene_Skill`, `Scene_Equip`, `Scene_Status`, `Scene_Options`, `Scene_Save`, `Scene_Load`, and `Scene_GameEnd` (25 native window slots + non-clipped custom overlays)
- **3-State Picture Buttons & Map Picture-Click Core (`v2.6`)**: Integrates the core capabilities of [`UI_Tutorial_Core.js`](https://github.com/eggeggegg02-dot/rpgmz-custom-picture-ui-tutorial)—buttons support normal / hover (`hoverImagePath`) / disabled (`disabledImagePath`, auto-dimming `continue` when no save exists) images with optional text overlay (`showButtonText`), plus `BindPicture` / `ClearPictureBind` plugin commands (saved in `$gameScreen`), `disableNativeMenu` (locks right-click/ESC menu & hides `☰`), and `hideMapTilemap` (1-frame grass flash guard).
- **MZ Native IconSet & Face Portrait Nodes (`v2.5+`)**: Automatic local `img/faces/` & `audio/se/` scanning, 16-column paginated visual IconSet picker (`icon`), and dynamic party-member (`1`–`4`) or fixed face-sheet (`0`–`7`) portrait rendering (`face`) across Canvas, Simulator, and Runtime.
- **Button Focus Micro-VFX & Custom SE (`v2.5`)**: Per-button focus animations (`none`, `pulse`, `lift`, `scale`) and custom confirm/cursor sound effects (`okSe` / `cursorSe`) auto-populated from `audio/se/`, with graceful fallback to system SE.
- **Multi-Select, Distribute, Lock/Hide & Cross-Page Copy/Paste (`v2.5`)**: `Shift+Click` multi-select with atomic single-step drag undo, group alignment, 3+ node horizontal/vertical equal distribution, `Ctrl/Cmd+C` & `Ctrl/Cmd+V` cross-page copy/paste, and per-node lock/temporary canvas hide toggles in Tree View.
- **UI Entrance Animations (`v2.4+`)**: 7 cubic ease-out animations (`none`, `fade`, `slide-up`, `slide-down`, `slide-left`, `slide-right`, `pop`) with customizable duration (`50`–`1500` ms), live **Replay Anim** simulator preview, and zero-idle-CPU-cost playback in RPG Maker MZ.
- **Canvas Quick-Align & Productivity Tools (`v2.4+`)**: 6-way canvas alignment (`absolute`/`anchor`/`percent`), atomic z-index Bring-to-Front / Send-to-Back buttons, `Ctrl/Cmd+D` quick node duplication, and `save_slots` live preview.
- **Image Nodes & 9-Slice Borders (`v2.1+`)**: Automatic local `img/pictures/` & `img/system/` PNG scanning, `contain`/`cover`/`fill` scaling, live CSS `border-image` preview, and pixel-accurate `Bitmap.blt` 9-slice rendering in RPG Maker MZ.
- **2D Spatial Focus Navigation (`v2.2+`)**: Shared geometric neighbor navigation across both the in-browser Simulator (`↑↓←→` / `WASD` + Wrap toggle) and exported `MZ_CustomUI_Runtime.js` (keyboard & gamepad D-pad/stick).
- **Undo / Redo & Browser Autosave**: 50-step history stack (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Y` / `Ctrl/Cmd+Shift+Z`), drag/resize gesture batching, and schema-validated `localStorage` autosave so refreshes never lose work.
- **Three-View Workspace**: Hierarchy Tree View, Column Flow View, and WYSIWYG Canvas View (drag, 8-way resize, smart snap guides, Flexbox/Grid containers, `816×624` / `1280×720` / `1920×1080` presets, out-of-bounds & overlap alerts).
- **Interactive Playtest Simulator**: Preview page transitions (including Save/Load), entrance animations, button focus VFX, 2D keyboard navigation / Enter / Esc focus stack, and live mock Switches/Variables/HP/Gold inside the browser.
- **Theme Presets & 3-Language UI (`en` / `zh-TW` / `ja`)**: 5 built-in RPG color palettes; production builds default to English (`en`), local dev defaults to Traditional Chinese (`zh-TW`).

---

## Beta Status (`v0.6.0-beta.1` / Runtime `v2.6`)

- Core `v2.0` architecture (`Scene_Title`, `Scene_Map` HUD, `Scene_Menu`) has been playtested on **RPG Maker MZ 1.10.0**.
- The `v2.1`–`v2.6` features (9-Slice & image nodes, Undo/Redo & autosave, 2D spatial focus, 100% core sub-scene Native-First positioning across 25 slots, canvas multi-select/distribute/lock-hide/cross-page copy-paste, UI entrance animations, IconSet & dynamic Face nodes, button focus VFX & custom SE, and `v2.6` 3-state picture buttons / `BindPicture` / `disableNativeMenu` / `hideMapTilemap`) are verified by **49 unit tests** and simulated MZ runtime checks; full in-engine RPG Maker MZ playtesting for `v2.6` is still pending—please report any compatibility findings via GitHub Issues!

> **Security Note (`custom_js`)**: Buttons support an optional `custom_js` action executed at runtime in RPG Maker MZ. Only import `.mzui.json` or `CustomUI.json` files from trusted sources, and review any `custom_js` snippets before running them in your project.

---

## Local Development

```bash
npm install
npm run dev
```

On Windows, you can also double-click `start-editor.bat` (or `啟動編輯器.bat`) to launch the local dev server automatically.

### Verification & Tests

```bash
npm run typecheck   # TypeScript strict check
npm run test        # Vitest unit & integration tests
npm run build       # Production build (dist/)
npm run verify      # Run all checks above
```

*(Note: `tests/mzRuntimeIntegration.test.ts` runs 7 extra real-engine integration tests when `MZ_PROJECT_DIR` points to a local RPG Maker MZ project containing `js/rmmz_scenes.js`, e.g. `MZ_PROJECT_DIR=/path/to/your/mz-project npm run test`. When unset—such as in GitHub Actions CI—those 7 tests are skipped automatically without requiring paid MZ files.)*

---

## Documentation & Clean-Room Audit

- [Development Iteration & Clean-Room Audit Log (繁體中文)](docs/DEV_ITERATION_HISTORY.md)
- **Clean-Room Statement**: 100% original codebase under the [MIT License](LICENSE). Contains zero paid RPG Maker MZ assets (`rmmz_*.js`, `Window.png`, titles, etc.) and zero third-party commercial plugin code.

## AI-Assisted Notice / AI 輔助開發聲明 / AI支援に関するお知らせ

- Note: The editor codebase, native runtime compiler, and trilingual documentation were developed with AI assistance and tested on RPG Maker MZ 1.10.0 by the author.
- ※ 本專案編輯器程式碼、原生執行期編譯器與三語文件由作者結合 AI 輔助開發並經 RPG Maker MZ 1.10.0 實機驗證。
- ※ 本プロジェクトのエディタコード・ネイティブランタイムコンパイラ・三言語ドキュメントはAI支援を活用し、作者による RPGツクールMZ 1.10.0 実機検証を経て制作しています。

---

<details>
<summary>🇹🇼 繁體中文快速導覽（點此展開）</summary>

### 這是什麼？
**MZ UI Studio** 是一款 100% 純前端、免後端、零 AI API 依賴的 **RPG Maker MZ 視覺化 UI 框架編輯器與原生插件編譯器**（現行 `v0.6.0-beta.1` / Runtime `v2.6`，整合三態圖片按鈕與地圖 `BindPicture` 圖片點擊核心、`disableNativeMenu`／`hideMapTilemap`、原生 IconSet 選取器與動態角色臉圖、按鈕焦點微特效與個別自訂音效、畫布多選／等距分佈／跨頁複製貼上／圖層鎖定隱藏、全部核心系統場景 25 組 Native-First 定位、7 種 UI 進場動畫、圖片與 9-Slice 九宮格邊框、50 步復原／重做與自動暫存，以及 2D 空間焦點導航）。

### 兩步驟安裝到 RPG Maker MZ
1. **安裝固定插件（僅需一次）**：匯出 `MZ_CustomUI_Runtime.js`（`v2.6`）放入專案的 `js/plugins/`，並在插件管理器啟用。從 `v0.2.0`–`v0.5.0` 升級只需替換此 `.js` 檔，既有 `CustomUI.json` 100% 向下相容。
2. **替換版面設計檔（隨時更新）**：匯出 `CustomUI.json` 放入 `data/CustomUI.json`。日後調整版面、配色或按鈕，只需覆蓋 `data/CustomUI.json`。

### 本機啟動
- Windows 可直接雙擊 `啟動編輯器.bat`（或 `start-editor.bat`）。
- 開發模式（`npm run dev`）預設為繁體中文介面；公開線上版（GitHub Pages）預設英文，可於右上角地球圖示一鍵切換繁中／日文／英文。

### 回報問題與建議
歡迎至 [GitHub Issues](https://github.com/eggeggegg02-dot/mz-ui-studio/issues) 回報 RPG Maker MZ 版本、第三方插件相容性問題或功能許願。

</details>

<details>
<summary>🇯🇵 日本語クイックガイド（クリックして展開）</summary>

### MZ UI Studio とは？
**MZ UI Studio** は、100% ブラウザローカルで動作する **RPGツクールMZ 向けのオープンソース・ビジュアルUIエディタ＆ネイティブプラグインコンパイラ** です（サーバー送信・AI API なし）。`v0.6.0-beta.1`（Runtime `v2.6`）では 3 ステート画像ボタン＆マップ `BindPicture` クリック連動、`disableNativeMenu`／`hideMapTilemap`、IconSet ピッカー＆動的顔グラノード、ボタンフォーカス演出＆個別 SE 設定、複数選択・等間隔整列・ページ間コピー＆ペースト・ロック／非表示、全主要シーン（25 スロット）の Native-First 配置、7 種の入場アニメーション、画像＆9-Slice 枠線、50 段階 Undo/Redo＋自動保存、2D 空間フォーカス移動に対応しています。

### RPGツクールMZ への導入（2ステップ）
1. **ランタイムプラグインを導入（初回のみ）**：エクスポートした `MZ_CustomUI_Runtime.js` を `js/plugins/` に配置し、プラグイン管理で ON にします。
2. **レイアウトデータを配置（更新時はこれだけ）**：エクスポートした `CustomUI.json` を `data/CustomUI.json` に配置します。以降のUI調整は `CustomUI.json` の差し替えだけで反映されます。

### 言語切り替え
右上の地球アイコンから **English / 繁體中文 / 日本語** をいつでも切り替えられます（URL パラメータ `?lang=ja` 対応）。

</details>

---

## License

[MIT License](LICENSE) © 2026 eggeggegg02 and Contributors
