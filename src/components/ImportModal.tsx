import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileJson, FolderOpen, Sparkles, X } from 'lucide-react';
import {
  createSampleMZProjectData,
  parseMZProjectBundle,
  parseSystemJson,
  type RawMZFileBundle,
} from '../core/mzParser';
import { useI18n } from '../i18n/useI18n';
import { useStudioStore } from '../store/useStudioStore';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Minimal typing for Chromium File System Access API
interface FSFileHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
}

interface FSDirHandle {
  kind?: 'directory';
  name: string;
  getDirectoryHandle: (name: string) => Promise<FSDirHandle>;
  getFileHandle: (name: string) => Promise<{ getFile: () => Promise<File> }>;
  values?: () => AsyncIterable<FSFileHandle | FSDirHandle>;
}

async function scanImageFolder(
  rootDir: FSDirHandle,
  segments: string[],
  targetMap: Record<string, string>,
  maxCount = 150
): Promise<number> {
  let count = 0;
  try {
    let cur = rootDir;
    for (const seg of segments) {
      cur = await cur.getDirectoryHandle(seg);
    }
    if (!cur.values) return 0;
    const prefix = `${segments.join('/')}/`;
    for await (const entry of cur.values()) {
      if (count >= maxCount) break;
      if (entry.kind === 'file' && /\.(png|webp|jpg|jpeg)$/i.test(entry.name)) {
        const file = await entry.getFile();
        targetMap[`${prefix}${entry.name}`] = URL.createObjectURL(file);
        count += 1;
      }
    }
  } catch {
    // Folder optional
  }
  return count;
}

async function scanSeFolder(rootDir: FSDirHandle, maxCount = 200): Promise<string[]> {
  const names: string[] = [];
  try {
    const audioDir = await rootDir.getDirectoryHandle('audio');
    const seDir = await audioDir.getDirectoryHandle('se');
    if (!seDir.values) return names;
    for await (const entry of seDir.values()) {
      if (names.length >= maxCount) break;
      if (entry.kind === 'file' && /\.(ogg|m4a|wav)$/i.test(entry.name)) {
        names.push(entry.name.replace(/\.(ogg|m4a|wav)$/i, ''));
      }
    }
  } catch {
    // audio/se optional
  }
  return Array.from(new Set(names)).sort();
}

async function tryReadFile(dir: FSDirHandle, segments: string[]): Promise<File | null> {
  try {
    let cur = dir;
    for (let i = 0; i < segments.length - 1; i += 1) {
      cur = await cur.getDirectoryHandle(segments[i]);
    }
    const fh = await cur.getFileHandle(segments[segments.length - 1]);
    return await fh.getFile();
  } catch {
    return null;
  }
}

export const ImportModal: React.FC = () => {
  const { importModalOpen, setImportModalOpen, mzData, setMZData } = useStudioStore();
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const folderInputRef = useRef<HTMLInputElement>(null);

  // Explicitly attach webkitdirectory on the DOM element for reliable cross-browser folder picking
  useEffect(() => {
    const el = folderInputRef.current;
    if (!el) return;
    el.setAttribute('webkitdirectory', '');
    el.setAttribute('directory', '');
  }, [importModalOpen]);

  if (!importModalOpen) return null;

  /**
   * Fast, targeted directory mount via File System Access API (Chrome / Edge).
   * Directly reads only data/*.json, img/system/Window.png, img/titles1/<title1Name>.png,
   * and js/plugins/MZ_CustomUI_Runtime.js without scanning hundreds of audio/effect files.
   */
  const handleMountDirectoryModern = async () => {
    const picker = (window as unknown as { showDirectoryPicker?: () => Promise<FSDirHandle> }).showDirectoryPicker;
    if (!picker) {
      folderInputRef.current?.click();
      return;
    }

    setError(null);
    setStatusMsg(null);
    setLoading(true);

    try {
      const rootDir = await picker();
      const loadedFileList: string[] = [];
      const bundle: RawMZFileBundle = {
        sourceLabel: `已掛載資料夾：${rootDir.name}`,
        loadedFileList,
      };

      const sysFile = (await tryReadFile(rootDir, ['data', 'System.json'])) || (await tryReadFile(rootDir, ['System.json']));
      const ceFile = (await tryReadFile(rootDir, ['data', 'CommonEvents.json'])) || (await tryReadFile(rootDir, ['CommonEvents.json']));
      const actorsFile = (await tryReadFile(rootDir, ['data', 'Actors.json'])) || (await tryReadFile(rootDir, ['Actors.json']));
      const itemsFile = (await tryReadFile(rootDir, ['data', 'Items.json'])) || (await tryReadFile(rootDir, ['Items.json']));
      const skillsFile = (await tryReadFile(rootDir, ['data', 'Skills.json'])) || (await tryReadFile(rootDir, ['Skills.json']));
      const winSkinFile = (await tryReadFile(rootDir, ['img', 'system', 'Window.png'])) || (await tryReadFile(rootDir, ['Window.png']));
      const customUIFile = (await tryReadFile(rootDir, ['data', 'CustomUI.json'])) || (await tryReadFile(rootDir, ['CustomUI.json']));
      const runtimePluginFile = await tryReadFile(rootDir, ['js', 'plugins', 'MZ_CustomUI_Runtime.js']);

      if (sysFile) {
        bundle.systemJson = await sysFile.text();
        loadedFileList.push('data/System.json');
      }
      if (ceFile) {
        bundle.commonEventsJson = await ceFile.text();
        loadedFileList.push('data/CommonEvents.json');
      }
      if (actorsFile) {
        bundle.actorsJson = await actorsFile.text();
        loadedFileList.push('data/Actors.json');
      }
      if (itemsFile) {
        bundle.itemsJson = await itemsFile.text();
        loadedFileList.push('data/Items.json');
      }
      if (skillsFile) {
        bundle.skillsJson = await skillsFile.text();
        loadedFileList.push('data/Skills.json');
      }
      if (winSkinFile) {
        bundle.windowSkinDataUrl = await readFileAsDataUrl(winSkinFile);
        loadedFileList.push('img/system/Window.png');
      }
      if (customUIFile) {
        bundle.customUIJson = await customUIFile.text();
        loadedFileList.push('data/CustomUI.json');
      }
      if (runtimePluginFile) {
        bundle.runtimePluginJs = await runtimePluginFile.text();
        loadedFileList.push('js/plugins/MZ_CustomUI_Runtime.js');
      }

      // Automatically load real Title1 background image referenced by System.json
      if (bundle.systemJson) {
        try {
          const { summary } = parseSystemJson(bundle.systemJson);
          if (summary.title1Name) {
            const titleFile = await tryReadFile(rootDir, ['img', 'titles1', `${summary.title1Name}.png`]);
            if (titleFile) {
              bundle.titleBgDataUrl = await readFileAsDataUrl(titleFile);
              loadedFileList.push(`img/titles1/${summary.title1Name}.png`);
            }
          }
        } catch {
          // Handled during full bundle parse
        }
      }

      // Scan img/pictures, img/system (incl. IconSet.png), img/faces, and audio/se
      const scannedImages: Record<string, string> = {};
      const picCount = await scanImageFolder(rootDir, ['img', 'pictures'], scannedImages, 120);
      const sysImgCount = await scanImageFolder(rootDir, ['img', 'system'], scannedImages, 60);
      const faceImgCount = await scanImageFolder(rootDir, ['img', 'faces'], scannedImages, 60);
      if (picCount + sysImgCount + faceImgCount > 0) {
        bundle.imageAssets = scannedImages;
        loadedFileList.push(`img/* (${picCount + sysImgCount + faceImgCount} PNG)`);
      }
      const seNames = await scanSeFolder(rootDir, 200);
      if (seNames.length > 0) {
        bundle.seList = seNames;
        loadedFileList.push(`audio/se (${seNames.length} SE)`);
      }

      if (!bundle.systemJson && !bundle.commonEventsJson && !bundle.customUIJson && !bundle.runtimePluginJs) {
        setError('在此資料夾找不到 data/System.json、CommonEvents.json 或 CustomUI.json。請選取 RPG Maker MZ 專案根目錄（含 game.rmmzproject 與 data 資料夾）。');
        setLoading(false);
        return;
      }

      const parsed = parseMZProjectBundle(bundle);
      setMZData(parsed);
      setStatusMsg(
        parsed.extractedUIProject
          ? bundle.customUIJson
            ? `已成功掛載「${rootDir.name}」並載入 data/CustomUI.json 介面設計！`
            : `已成功掛載「${rootDir.name}」並從舊版插件遷移還原介面設定（建議匯出為 data/CustomUI.json）！`
          : `已成功掛載「${rootDir.name}」，並將標題背景、Windowskin 與開關／變數同步至編輯器！`
      );
      setLoading(false);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setLoading(false);
        return;
      }
      setError(err instanceof Error ? err.message : String(err));
      setLoading(false);
    }
  };

  /**
   * Fallback multi-file / webkitdirectory handler.
   */
  const processFileList = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setStatusMsg(null);
    setLoading(true);

    try {
      const loadedFileList: string[] = [];
      const bundle: RawMZFileBundle = {
        sourceLabel: '本機匯入 RPG Maker MZ 專案',
        loadedFileList,
      };

      const fileArr = Array.from(files);
      const firstPath = ((fileArr[0] as File & { webkitRelativePath?: string }).webkitRelativePath || '').replace(/\\/g, '/');
      if (firstPath.includes('/')) {
        bundle.sourceLabel = `本機資料夾：${firstPath.split('/')[0]}`;
      }

      const titleImageMap = new Map<string, File>();
      const scannedImages: Record<string, string> = {};
      const scannedSe: string[] = [];
      let scannedImageCount = 0;

      for (const file of fileArr) {
        const lower = file.name.toLowerCase();
        const relRaw = ((file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name).replace(/\\/g, '/');
        const rel = relRaw.toLowerCase();

        if (lower === 'system.json' && (!rel.includes('/') || rel.endsWith('/system.json'))) {
          if (!bundle.systemJson || rel.includes('data/system.json')) {
            bundle.systemJson = await file.text();
            loadedFileList.push('System.json');
          }
        } else if (lower === 'commonevents.json' && (!rel.includes('/') || rel.endsWith('/commonevents.json'))) {
          if (!bundle.commonEventsJson || rel.includes('data/commonevents.json')) {
            bundle.commonEventsJson = await file.text();
            loadedFileList.push('CommonEvents.json');
          }
        } else if (lower === 'actors.json') {
          bundle.actorsJson = await file.text();
          loadedFileList.push('Actors.json');
        } else if (lower === 'items.json') {
          bundle.itemsJson = await file.text();
          loadedFileList.push('Items.json');
        } else if (lower === 'skills.json') {
          bundle.skillsJson = await file.text();
          loadedFileList.push('Skills.json');
        } else if (lower === 'window.png') {
          bundle.windowSkinDataUrl = await readFileAsDataUrl(file);
          loadedFileList.push('Window.png');
        } else if (lower === 'customui.json') {
          bundle.customUIJson = await file.text();
          loadedFileList.push('data/CustomUI.json');
        } else if (lower === 'mz_customui_runtime.js') {
          bundle.runtimePluginJs = await file.text();
          loadedFileList.push('MZ_CustomUI_Runtime.js');
        } else if (lower.endsWith('.mzui.json')) {
          bundle.mzuiProjectJson = await file.text();
          loadedFileList.push(file.name);
        } else if (rel.includes('img/titles1/') && lower.endsWith('.png')) {
          titleImageMap.set(lower.replace(/\.png$/, ''), file);
        } else if (
          (rel.includes('img/pictures/') || rel.includes('img/system/') || rel.includes('img/faces/')) &&
          /\.(png|webp|jpg|jpeg)$/i.test(lower)
        ) {
          if (scannedImageCount < 240) {
            const idx = rel.indexOf('img/');
            const canonical = idx >= 0 ? relRaw.slice(idx) : `img/pictures/${file.name}`;
            scannedImages[canonical] = URL.createObjectURL(file);
            scannedImageCount += 1;
          }
        } else if (rel.includes('audio/se/') && /\.(ogg|m4a|wav)$/i.test(lower)) {
          if (scannedSe.length < 200) {
            scannedSe.push(file.name.replace(/\.(ogg|m4a|wav)$/i, ''));
          }
        }
      }

      if (scannedImageCount > 0) {
        bundle.imageAssets = scannedImages;
        loadedFileList.push(`img/* (${scannedImageCount} PNG)`);
      }
      if (scannedSe.length > 0) {
        bundle.seList = Array.from(new Set(scannedSe)).sort();
        loadedFileList.push(`audio/se (${bundle.seList.length} SE)`);
      }

      if (bundle.systemJson) {
        try {
          const { summary } = parseSystemJson(bundle.systemJson);
          if (summary.title1Name) {
            const matchedTitle = titleImageMap.get(summary.title1Name.toLowerCase());
            if (matchedTitle) {
              bundle.titleBgDataUrl = await readFileAsDataUrl(matchedTitle);
              loadedFileList.push(`img/titles1/${summary.title1Name}.png`);
            }
          }
        } catch {
          // Handled during full parse
        }
      }

      if (!bundle.systemJson && !bundle.commonEventsJson && !bundle.customUIJson && !bundle.runtimePluginJs && !bundle.mzuiProjectJson) {
        setError('找不到 System.json、CommonEvents.json 或 CustomUI.json，請確認選取的是 RPG Maker MZ 專案目錄或 data/ 下的 JSON 檔案。');
        setLoading(false);
        return;
      }

      const parsed = parseMZProjectBundle(bundle);
      setMZData(parsed);
      setStatusMsg(
        parsed.extractedUIProject
          ? bundle.customUIJson
            ? '已成功載入專案並讀取 data/CustomUI.json 介面設計！'
            : '已成功載入專案並還原既有介面設計！'
          : '已成功載入專案資料並同步至編輯器畫布！'
      );
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-studio-panel border border-studio-border rounded-xl w-full max-w-xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-studio-border flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-100">{t('importTitle')}</h2>
            <p className="text-[11px] text-slate-400">
              {t('importSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setImportModalOpen(false)}
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Direct Modern Directory Mount */}
            <button
              type="button"
              onClick={handleMountDirectoryModern}
              className="flex flex-col items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed border-indigo-500/50 bg-indigo-500/10 hover:bg-indigo-500/20 cursor-pointer transition text-center"
            >
              <FolderOpen className="w-6 h-6 text-indigo-400" />
              <div className="text-xs font-semibold text-slate-100">{t('mountFolderTitle')}</div>
              <div className="text-[11px] text-slate-400">{t('mountFolderDesc')}</div>
            </button>

            <input
              ref={folderInputRef}
              type="file"
              multiple
              onChange={(e) => {
                processFileList(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />

            {/* Individual File Picker */}
            <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed border-studio-border bg-studio-bg/50 hover:bg-studio-surface cursor-pointer transition text-center">
              <FileJson className="w-6 h-6 text-emerald-400" />
              <div className="text-xs font-semibold text-slate-100">{t('pickFilesTitle')}</div>
              <div className="text-[11px] text-slate-400">{t('pickFilesDesc')}</div>
              <input
                type="file"
                multiple
                accept=".json,.png,.js"
                onChange={(e) => {
                  processFileList(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>

          {loading && (
            <div className="text-xs text-indigo-300 bg-indigo-500/10 border border-indigo-500/30 rounded-lg px-3 py-2">
              {t('loadingProjectMsg')}
            </div>
          )}

          {statusMsg && (
            <div className="flex items-start gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMsg}</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Loaded Summary */}
          <div className="rounded-lg bg-studio-bg border border-studio-border p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {t('currentLoaded')}{mzData.sourceLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  setMZData(createSampleMZProjectData());
                  setError(null);
                  setStatusMsg(null);
                }}
                className="flex items-center gap-1 text-[11px] text-indigo-300 hover:text-indigo-200"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t('resetSampleBtn')}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="bg-studio-surface rounded p-2">
                <div className="text-slate-400">{t('gameTitleResLabel')}</div>
                <div className="text-slate-100 font-medium truncate">
                  {mzData.system?.gameTitle ?? t('notLoaded')}
                </div>
                <div className="text-[10px] text-slate-400">
                  {mzData.system
                    ? `${mzData.system.screenWidth}×${mzData.system.screenHeight} (UI ${mzData.system.uiAreaWidth}×${mzData.system.uiAreaHeight})`
                    : '-'}
                </div>
              </div>
              <div className="bg-studio-surface rounded p-2">
                <div className="text-slate-400">{t('swVarCeLabel')}</div>
                <div className="text-slate-100 font-medium">
                  SW {mzData.system?.switches.length ?? 0} · VAR {mzData.system?.variables.length ?? 0}
                </div>
                <div className="text-[10px] text-slate-400">CE {mzData.commonEvents.length}</div>
              </div>
              <div className="bg-studio-surface rounded p-2">
                <div className="text-slate-400">{t('visualAssetsLabel')}</div>
                <div className="text-slate-100 font-medium">
                  {t('titleBgLabel')}{mzData.titleBgDataUrl ? t('loadedText') : t('defaultText')}
                </div>
                <div className="text-[10px] text-slate-400">
                  Window.png: {mzData.windowSkinDataUrl ? t('loadedText') : t('defaultText')}
                </div>
              </div>
            </div>

            {mzData.loadedFileList.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {mzData.loadedFileList.map((f, idx) => (
                  <span
                    key={idx}
                    className="px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-[10px] text-indigo-200 font-mono"
                  >
                    {f}
                  </span>
                ))}
              </div>
            )}

            {mzData.warnings.length > 0 && (
              <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded p-2 space-y-0.5">
                {mzData.warnings.map((w, idx) => (
                  <div key={idx}>• {w}</div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-studio-border flex justify-end">
          <button
            type="button"
            onClick={() => setImportModalOpen(false)}
            className="px-4 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
          >
            {t('doneViewEditorBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
