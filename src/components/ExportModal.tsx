import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Code2, Download, FileDiff, FileJson, Plus, X } from 'lucide-react';
import { patchCommonEventsJson, patchSystemJson, type NewCommonEventDraft } from '../core/jsonPatcher';
import { compileMZRuntimePlugin } from '../core/mzCompiler';
import { useI18n } from '../i18n/useI18n';
import { useStudioStore } from '../store/useStudioStore';

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ExportModal: React.FC = () => {
  const { project, mzData, resolution, exportModalOpen, setExportModalOpen, exportProjectJson } = useStudioStore();
  const { t } = useI18n();
  const [tab, setTab] = useState<'plugin' | 'patch' | 'mzui'>('plugin');
  const [previewMode, setPreviewMode] = useState<'data' | 'plugin'>('data');
  const [enableTitle, setEnableTitle] = useState(true);
  const [enableHud, setEnableHud] = useState(true);
  const [enableMenu, setEnableMenu] = useState(true);
  const [enableSubScenes, setEnableSubScenes] = useState(true);
  const [disableNativeMenu, setDisableNativeMenu] = useState(false);
  const [hideMapTilemap, setHideMapTilemap] = useState(false);

  const [syncResolution, setSyncResolution] = useState(true);
  const [syncUiArea, setSyncUiArea] = useState(false);
  const [newEvents, setNewEvents] = useState<NewCommonEventDraft[]>([]);
  const [draftEventName, setDraftEventName] = useState('');

  const compiled = useMemo(
    () =>
      compileMZRuntimePlugin(project, {
        enableTitleOverride: enableTitle,
        enableMapHud: enableHud,
        enableMenuPositioning: enableMenu,
        enableSubScenePositioning: enableSubScenes,
        disableNativeMenu,
        hideMapTilemap,
      }),
    [project, enableTitle, enableHud, enableMenu, enableSubScenes, disableNativeMenu, hideMapTilemap]
  );

  const systemPatch = useMemo(() => {
    if (!mzData.rawFiles.systemJson) return null;
    try {
      return patchSystemJson(mzData.rawFiles.systemJson, {
        resolution: syncResolution ? resolution : undefined,
        syncUiArea,
      });
    } catch {
      return null;
    }
  }, [mzData.rawFiles.systemJson, syncResolution, syncUiArea, resolution]);

  const commonEventsPatch = useMemo(() => {
    if (!mzData.rawFiles.commonEventsJson) return null;
    try {
      return patchCommonEventsJson(mzData.rawFiles.commonEventsJson, newEvents);
    } catch {
      return null;
    }
  }, [mzData.rawFiles.commonEventsJson, newEvents]);

  if (!exportModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-studio-panel border border-studio-border rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-studio-border flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-100">{t('exportTitle')}</h2>
            <p className="text-[11px] text-slate-400">
              {t('exportSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExportModalOpen(false)}
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 pt-2 border-b border-studio-border flex gap-2">
          <button
            type="button"
            onClick={() => setTab('plugin')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition ${
              tab === 'plugin' ? 'border-indigo-500 text-indigo-300' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            {t('exportTab1')}
          </button>
          <button
            type="button"
            onClick={() => setTab('patch')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition ${
              tab === 'patch' ? 'border-emerald-500 text-emerald-300' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileDiff className="w-3.5 h-3.5" />
            {t('exportTab2')}
          </button>
          <button
            type="button"
            onClick={() => setTab('mzui')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition ${
              tab === 'mzui' ? 'border-amber-500 text-amber-300' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileJson className="w-3.5 h-3.5" />
            {t('exportTab3')}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {tab === 'plugin' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 p-2.5 rounded bg-studio-bg border border-studio-border cursor-pointer">
                  <input type="checkbox" checked={enableTitle} onChange={(e) => setEnableTitle(e.target.checked)} className="accent-indigo-500" />
                  <span>{t('optTitleOverride')}</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded bg-studio-bg border border-studio-border cursor-pointer">
                  <input type="checkbox" checked={enableHud} onChange={(e) => setEnableHud(e.target.checked)} className="accent-indigo-500" />
                  <span>{t('optMapHud')}</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded bg-studio-bg border border-studio-border cursor-pointer">
                  <input type="checkbox" checked={enableMenu} onChange={(e) => setEnableMenu(e.target.checked)} className="accent-indigo-500" />
                  <span>{t('optMenuPos')}</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded bg-studio-bg border border-studio-border cursor-pointer">
                  <input type="checkbox" checked={enableSubScenes} onChange={(e) => setEnableSubScenes(e.target.checked)} className="accent-indigo-500" />
                  <span>{t('optSubScenePos')}</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded bg-studio-bg border border-studio-border cursor-pointer">
                  <input type="checkbox" checked={disableNativeMenu} onChange={(e) => setDisableNativeMenu(e.target.checked)} className="accent-amber-500" />
                  <span>{t('optDisableNativeMenu')}</span>
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded bg-studio-bg border border-studio-border cursor-pointer">
                  <input type="checkbox" checked={hideMapTilemap} onChange={(e) => setHideMapTilemap(e.target.checked)} className="accent-amber-500" />
                  <span>{t('optHideMapTilemap')}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Step A: Fixed Runtime Plugin */}
                <div className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex flex-col justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <div className="font-bold text-indigo-300 flex items-center gap-1.5">
                      <Code2 className="w-4 h-4" />
                      {t('stepATitle')} ({(compiled.stats.runtimeBytes / 1024).toFixed(1)} KB)
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {t('stepADesc')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(compiled.filename, compiled.code, 'application/javascript;charset=utf-8')}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t('downloadBtn')} {compiled.filename}
                  </button>
                </div>

                {/* Step B: External Design Data */}
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex flex-col justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {t('stepBTitle')} ({(compiled.stats.dataBytes / 1024).toFixed(1)} KB)
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {t('stepBDesc', {
                        pages: compiled.stats.pageCount,
                        custom: compiled.stats.customPageCount,
                        nodes: compiled.stats.nodeCount,
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(compiled.dataFilename, compiled.dataJson, 'application/json;charset=utf-8')}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t('downloadBtn')} {compiled.dataFilename}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('data')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
                      previewMode === 'data' ? 'bg-emerald-600/30 text-emerald-200 border border-emerald-500/40' : 'bg-studio-bg text-slate-400 border border-studio-border'
                    }`}
                  >
                    {t('previewDataBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('plugin')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
                      previewMode === 'plugin' ? 'bg-indigo-600/30 text-indigo-200 border border-indigo-500/40' : 'bg-studio-bg text-slate-400 border border-studio-border'
                    }`}
                  >
                    {t('previewPluginBtn')}
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-[#0a0d14] border border-studio-border text-[11px] font-mono text-slate-300 max-h-56 overflow-auto">
                  {(previewMode === 'data' ? compiled.dataJson : compiled.code).slice(0, 4500)}
                  {(previewMode === 'data' ? compiled.dataJson : compiled.code).length > 4500
                    ? '\n// ... (下載完整檔案以檢視全部內容)'
                    : ''}
                </pre>
              </div>
            </>
          )}

          {tab === 'patch' && (
            <div className="space-y-4">
              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">{t('patchSafetyTitle')}</div>
                  <div className="text-[11px] text-amber-200/80">
                    {t('patchSafetyDesc')}
                  </div>
                </div>
              </div>

              {/* System.json Patch */}
              <div className="p-3 rounded-lg bg-studio-bg border border-studio-border space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-100">{t('systemPatchTitle')}</span>
                  {systemPatch?.changed && (
                    <button
                      type="button"
                      onClick={() => downloadTextFile('System.json', systemPatch.patchedJson, 'application/json;charset=utf-8')}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px]"
                    >
                      <Download className="w-3 h-3" /> {t('downloadBtn')} System.json
                    </button>
                  )}
                </div>

                {!mzData.rawFiles.systemJson ? (
                  <p className="text-slate-400 text-[11px]">{t('noSystemImported')}</p>
                ) : (
                  <>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={syncResolution}
                        onChange={(e) => setSyncResolution(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>{t('syncResLabel', { res: resolution })}</span>
                    </label>
                    {syncResolution && (
                      <label className="flex items-center gap-2 pl-5 cursor-pointer text-slate-300">
                        <input
                          type="checkbox"
                          checked={syncUiArea}
                          onChange={(e) => setSyncUiArea(e.target.checked)}
                          className="accent-emerald-500"
                        />
                        <span>{t('syncUiAreaLabel')}</span>
                      </label>
                    )}
                    {systemPatch && systemPatch.diffs.length > 0 ? (
                      <div className="bg-[#0a0d14] rounded p-2 font-mono text-[11px] space-y-1">
                        {systemPatch.diffs.map((d, i) => (
                          <div key={i} className="text-emerald-300">
                            ~ {d.field}: <span className="text-rose-400">{d.before}</span> → <span className="text-emerald-300">{d.after}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400">{t('noDiffNeeded')}</div>
                    )}
                  </>
                )}
              </div>

              {/* CommonEvents.json Patch */}
              <div className="p-3 rounded-lg bg-studio-bg border border-studio-border space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-100">{t('cePatchTitle')}</span>
                  {commonEventsPatch?.changed && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile('CommonEvents.json', commonEventsPatch.patchedJson, 'application/json;charset=utf-8')
                      }
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px]"
                    >
                      <Download className="w-3 h-3" /> {t('downloadBtn')} CommonEvents.json
                    </button>
                  )}
                </div>

                {!mzData.rawFiles.commonEventsJson ? (
                  <p className="text-slate-400 text-[11px]">{t('noCeImported')}</p>
                ) : (
                  <>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draftEventName}
                        onChange={(e) => setDraftEventName(e.target.value)}
                        placeholder={t('cePlaceholder')}
                        className="flex-1 bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!draftEventName.trim()) return;
                          setNewEvents((prev) => [...prev, { name: draftEventName.trim() }]);
                          setDraftEventName('');
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white"
                      >
                        <Plus className="w-3.5 h-3.5" /> {t('joinBtn')}
                      </button>
                    </div>
                    {commonEventsPatch && commonEventsPatch.diffs.length > 0 && (
                      <div className="bg-[#0a0d14] rounded p-2 font-mono text-[11px] space-y-1">
                        {commonEventsPatch.diffs.map((d, i) => (
                          <div key={i} className="text-emerald-300">
                            + CommonEvents{d.field}: {d.after}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {tab === 'mzui' && (
            <div className="space-y-3">
              <p className="text-slate-300">
                {t('mzuiDesc')}
              </p>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `${project.name.replace(/[^\w\u4e00-\u9fa5-]/g, '_') || 'project'}.mzui.json`,
                    exportProjectJson(),
                    'application/json;charset=utf-8'
                  )
                }
                className="flex items-center gap-1.5 px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
              >
                <Download className="w-4 h-4" />
                {t('downloadMzuiBtn')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
