# `MZ UI Studio` 獨立開發版本迭代與開源授權稽核紀錄

> **用途說明**：本文件為 `MZ UI Studio` 之獨立開發歷程、實機除錯紀錄與 Clean-Room 授權佐證歸檔；供技術回溯、問題查因、對外開源釋出與授權稽核時查閱。

---

## 一、專案建立與 Clean-Room 開發來源聲明

- **專案名稱**：**MZ UI Studio**（RPG Maker MZ 通用視覺化 UI 框架編輯器與原生插件編譯器）
- **開發期間**：`2026-12-14` ～ `2026-12-15`（UTC+8）
- **專案目錄**：Repository root（`./`）
- **實機驗證環境**：RPG Maker MZ 1.10.0（獨立空白測試專案，預設解析度 `816×624`）
- **授權條款**：MIT License（詳見根目錄 `LICENSE`）
- **Clean-Room 獨立開發聲明**：
  - 本專案前端編輯器（React 18 + TypeScript + Zustand + Tailwind CSS + Vite）與輸出之原生執行期插件（`MZ_CustomUI_Runtime.js`）皆為 100% 獨立原創撰寫。
  - 全程**未複製、未改寫、未內嵌**任何商業或限制性授權第三方 RPG Maker 插件之原始碼；執行期僅掛載 RPG Maker MZ 官方公開 API（`Scene_Title`、`Scene_Map`、`Scene_Menu`、`Window_Base`、`Window_MenuCommand`、`DataManager`、`Input`、`TouchInput`）。
  - 專案為 **100% 純瀏覽器端運算、零 AI API 依賴、零雲端資料上傳**之開源工具。

---

## 二、五大技術路線與架構演進時間軸

| 階段 | 日期 | 核心目標 | 技術嘗試 | 實測結果與架構決策 |
| --- | --- | --- | --- | --- |
| **Phase 1：M1–M4 原型版 (v1.0)** | 2026-12-14 | 建立純前端編輯器與單檔插件編譯器 | 三視圖（樹狀／流程／畫布）、4 大 UI 區域、互動試玩模擬器、匯出單檔內嵌 JSON 插件 `MZ_CustomUI_Runtime.js` | ⚠️ **部分通過**：編輯器與模擬器運作正常，但實機測試發現單檔內嵌不利版面維護，且整頁覆蓋 `Scene_Menu` 會與第三方選單插件衝突。 |
| **Phase 2：啟動器與路徑除錯** | 2026-12-14 | 降低非工程師使用門檻 | 建立 Windows 一鍵啟動批次檔 `start-editor.bat` / `啟動編輯器.bat` | ❌ **初版踩坑 → ✅ 修正**：UTF-8 中文與多行 `if (...)` 區塊在 Windows `cmd.exe` 造成閃退；改為純 ASCII ＋單行 `if ... goto` 標籤＋無條件 `pause` 後穩定啟動。 |
| **Phase 3：v2.0 雙軌解耦架構** | 2026-12-14 | 引擎邏輯與版面資料分離 | 將插件改為固定不變的 `js/plugins/MZ_CustomUI_Runtime.js` ＋ 外部獨立資料檔 `data/CustomUI.json` | ✅ **定案**：改版面只需替換 `data/CustomUI.json`、修插件 bug 只需覆蓋 `.js`，不再反覆重裝插件；並保留舊版 v1 插件匯入自動遷移。 |
| **Phase 4：實機除錯與 Native-First 混合主選單** | 2026-12-14 | 解決 MZ 1.10.0 實機畫面異常與主選單相容性 | `Scene_Menu` 改採 Native-First 定位（`nativeSlot`）＋ 獨立覆蓋層 ＋ 原生命令列外觀／拆離同步 | ✅ **實機驗收通過**：解決 `WindowLayer` 遮罩挖空、`Window_MenuCommand` 顏色未同步、拖離按鈕重複顯示三大實機 Bug。 |
| **Phase 5：三語系公開版介面** | 2026-12-15 | 支援國際社群公開測試 | 建立強型別三語字典 `src/i18n/index.ts`（繁體中文／日本語／English）與頂部即時切換器 | ✅ **定案**：本機開發預設 `zh-TW`、公開正式建置版預設 `en`、`localStorage` 記憶＋`?lang=` 覆寫，28/28 自動化測試與建置全數通過。 |

---

## 三、關鍵實機除錯與技術突破逐版紀錄（`v1.0` ～ `v2.0-i18n`）

| 版本／階段 | 實測發現問題 | 根因定位（MZ 1.10.0 實測） | 最終正解與技術突破 |
| --- | --- | --- | --- |
| **`v1.0` → `v1.1`** | 雙擊啟動批次檔直接閃退 | Windows `cmd.exe` 預設語系解析 UTF-8 中文與多行括號 `if (...)` 區塊異常 | 改寫為純 ASCII 指令、單行 `goto` 分支與明確錯誤訊息＋`pause`。 |
| **`v1.1` → `v2.0a`** | 匯出新版插件安裝後，RPG Maker MZ 無法辨識並退回原生 UI | 單檔內嵌架構與外掛資料檔格式切換期間，`DataManager` 尚未載入 `data/CustomUI.json` 或舊設定未遷移 | 實作 `DataManager.loadDataFile('$dataCustomUI', 'CustomUI.json')`，缺檔時於 `onXhrError` 安全退回原生 UI 不崩潰；並在 `mzParser.ts` 加入 `migrateLegacyNativeSlots` 自動相容舊檔。 |
| **`v2.0a` → `v2.0b`** | 標題與地圖 HUD 正常，但按 `Esc` 開啟 `Scene_Menu` 仍顯示原生排版，或整片背景被挖空變黑 | RPG Maker MZ 的 `WindowLayer` 會對所有加入的 `Window` 依其 `Rectangle` 執行 **Stencil Mask（模板遮罩）**——即使 `opacity = 0`，全畫面透明覆蓋層仍會把底層原生視窗整個遮掉 | **關鍵突破**：自訂覆蓋層改用 `this.addChild(overlay)`（繞過 `_windowLayer` 遮罩）並對齊 `_windowLayer.x/y`；地圖 HUD 則用 `this.addChildAt(hud, wlIdx)` 置於 `_windowLayer` 之下以免蓋住對話框。 |
| **`v2.0b` → `v2.0c`** | 主選單中將「保存」改為黃色、將紅色「結束遊戲」拖曳至右下獨立面板，遊戲內「保存」仍為白色，且「結束遊戲」同時出現在左下原生列表與右下自訂區 | 原生 `Window_Command.prototype.drawItem` 固定呼叫 `resetTextColor()`，且原生 `Window_MenuCommand` 不知道哪些指令已被使用者從命令列拖離至自訂覆蓋層 | Hook `Window_MenuCommand.prototype.makeCommandList` 與 `drawItem`：依據畫布中 `menu_command` 容器的子節點同步文字顏色／標籤，自動剔除已被拖離至其他位置的原生指令，同時 **100% 保留所有第三方插件透過 `addOriginalCommands` 注入的自訂選單**。 |
| **`v2.0c` → `v2.0-i18n`** | 準備對外公開給國際 RPG Maker MZ 開發者測試，需兼顧本機繁中自用與公開版英文預設 | 全介面原為硬編碼繁體中文 | 建立 `src/i18n/index.ts`（繁中／日文／英文三語強型別字典，170+ 鍵值）與 `useI18n()` Hook；`resolveInitialLocale()` 依 `?lang=` → `localStorage` → `VITE_DEFAULT_LANG` → `import.meta.env.DEV ? 'zh-TW' : 'en'` 決定語系，全面接線 10 個 UI 元件。 |

---

## 四、自動化測試與建置驗證紀錄

完整驗證（`npm run verify` = `tsc --noEmit && vitest run && vite build`）：

- **TypeScript 靜態檢查**：0 errors
- **Vitest 自動化測試**：**6 個測試檔、28/28 全數通過**
  - `src/core/__tests__/jsonPatcher.test.ts`（4 tests）：`System.json` / `CommonEvents.json` 無損定點補丁與 index `0: null` 保護
  - `src/core/__tests__/mzCompiler.test.ts`（2 tests）：v2.0 雙軌輸出與語法合法性
  - `src/core/__tests__/mzParser.test.ts`（6 tests）：MZ 專案解析與舊版 `nativeSlot` 遷移
  - `src/core/__tests__/schemaValidator.test.ts`（5 tests）：邊界檢查、重疊偵測與座標換算
  - `tests/i18n.test.ts`（4 tests）：中／日／英三語鍵值一致性、非空檢查與變數插值
  - `tests/mzRuntimeIntegration.test.ts`（7 tests）：載入真實 RPG Maker MZ 1.10.0 `rmmz_scenes.js` 驗證標題／HUD／主選單 Native-First 整合（透過環境變數 `MZ_PROJECT_DIR` 啟用；未設定或於無本機 MZ 專案之 CI 環境透過 `HAS_MZ_PROJECT` 自動優雅跳過，不影響公開 CI 綠燈）
- **正式版建置（`vite build`）**：通過（`base: './'`，可直接部署至 GitHub Pages 子路徑）
- **實機遊戲驗證**：已於 RPG Maker MZ 1.10.0 空白基準專案確認標題、地圖 HUD、主選單中樞（含按鈕改色與拖離獨立定位）運作正常。

---

## 五、開源公開與商業授權稽核檢查表

- [x] 專案根目錄具備完整 MIT `LICENSE`
- [x] 確認未複製或改寫任何 GPL / AGPL / 商業付費 RPG Maker MZ 插件程式碼
- [x] 確認 100% 純前端本機運行，無任何後端伺服器、無 AI API Key、無遙測上傳
- [x] 確認公開正式建置版（`npm run build`）預設為英文介面，並可一鍵切換繁中／日文
- [x] 確認 `vite.config.ts` 已設定 `base: './'` 支援 GitHub Pages 靜態部署
- [x] 確認整合測試在無本機 MZ 檔案的 GitHub Actions CI 環境可安全跳過
- [x] 已將內部交接檔列入 `.gitignore` 並清除公開文件中的本機磁碟路徑
- [x] 已新增 `.github/workflows/` 自動測試（CI）與 GitHub Pages 部署工作流
- [x] 已更新公開版 `README.md`（英文主導＋繁中／日文導覽、Live Demo 連結、兩步驟安裝說明、Known Limitations 與回饋指引）
- [x] 確認未將任何 RPG Maker MZ 官方付費預設素材（如 `Window.png`、標題圖、`rmmz_*.js`）提交進公開倉庫
