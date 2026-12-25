import React, { useRef } from 'react';
import {
  Check,
  Download,
  FolderOpen,
  Gamepad2,
  GitBranch,
  Globe,
  Layers,
  LayoutDashboard,
  Monitor,
  Palette,
  Redo2,
  Undo2,
  Upload,
} from 'lucide-react';
import { LOCALE_OPTIONS, type StudioLocale, type TranslationKeys } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import { useStudioStore } from '../store/useStudioStore';
import { RESOLUTION_MAP, type ResolutionPreset, type StudioViewMode } from '../types/schema';

const VIEW_TABS: { id: StudioViewMode; labelKey: TranslationKeys; icon: React.ReactNode }[] = [
  { id: 'tree', labelKey: 'viewTree', icon: <Layers className="w-4 h-4" /> },
  { id: 'flow', labelKey: 'viewFlow', icon: <GitBranch className="w-4 h-4" /> },
  { id: 'canvas', labelKey: 'viewCanvas', icon: <LayoutDashboard className="w-4 h-4" /> },
];

export const TopBar: React.FC = () => {
  const { locale, setLocale, t } = useI18n();
  const {
    project,
    mzData,
    viewMode,
    resolution,
    past,
    future,
    lastSavedAt,
    setViewMode,
    setResolution,
    setProjectName,
    setImportModalOpen,
    setThemeModalOpen,
    setSimulatorOpen,
    setExportModalOpen,
    loadProjectJson,
    undo,
    redo,
  } = useStudioStore();

  const mzuiInputRef = useRef<HTMLInputElement>(null);

  const handleImportMzui = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = loadProjectJson(text);
    if (!result.ok) {
      window.alert(`${t('importMzuiFailed')}\n${result.error}`);
    }
    e.target.value = '';
  };

  return (
    <header className="h-12 bg-studio-panel border-b border-studio-border px-3 flex items-center justify-between gap-2 shrink-0">
      {/* Brand & Project Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-md bg-indigo-600 flex items-center justify-center font-bold text-xs text-white shrink-0">
          MZ
        </div>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold tracking-wide text-indigo-300 uppercase">MZ UI Studio</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              v2.5
            </span>
            {lastSavedAt && (
              <span
                className="hidden lg:inline-flex items-center gap-0.5 text-[10px] text-slate-400"
                title={t('autosavedTooltip', { time: new Date(lastSavedAt).toLocaleTimeString() })}
              >
                <Check className="w-3 h-3 text-emerald-400" />
                {t('autosavedBadge')}
              </span>
            )}
          </div>
          <input
            type="text"
            value={project.name}
            onChange={(e) => setProjectName(e.target.value)}
            className="bg-transparent text-xs text-slate-200 focus:outline-none focus:text-white truncate w-40"
            title={t('editProjectNameTitle')}
          />
        </div>
      </div>

      {/* Three-View Switcher + Undo/Redo */}
      <div className="flex items-center gap-1.5">
        <div className="flex items-center bg-studio-bg p-0.5 rounded-lg border border-studio-border">
          <button
            type="button"
            onClick={undo}
            disabled={past.length === 0}
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-studio-surface disabled:opacity-30 disabled:pointer-events-none transition"
            title={t('undoTitle')}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-studio-surface disabled:opacity-30 disabled:pointer-events-none transition"
            title={t('redoTitle')}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <nav className="flex items-center bg-studio-bg p-1 rounded-lg border border-studio-border">
          {VIEW_TABS.map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-studio-surface'
                }`}
              >
                {tab.icon}
                <span>{t(tab.labelKey)}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5">
        <div
          className="flex items-center gap-1 bg-studio-bg border border-studio-border rounded-md px-1.5 py-1"
          title={t('languageTitle')}
        >
          <Globe className="w-3.5 h-3.5 text-indigo-400" />
          <select
            value={locale}
            onChange={(e) => setLocale(e.target.value as StudioLocale)}
            className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-studio-panel text-slate-100">
                {opt.shortLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 bg-studio-bg border border-studio-border rounded-md px-2 py-1">
          <Monitor className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={resolution}
            onChange={(e) => setResolution(e.target.value as ResolutionPreset)}
            className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
            title={t('switchResolutionTitle')}
          >
            {(Object.keys(RESOLUTION_MAP) as ResolutionPreset[]).map((key) => (
              <option key={key} value={key} className="bg-studio-panel text-slate-100">
                {RESOLUTION_MAP[key].label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setThemeModalOpen(true)}
          className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-violet-600/20 hover:bg-violet-600/30 text-violet-200 border border-violet-500/40 text-xs font-medium transition"
          title={t('themeBtnTitle')}
        >
          <Palette className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{t('themeBtn')}</span>
        </button>

        <button
          type="button"
          onClick={() => setImportModalOpen(true)}
          className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-studio-surface hover:bg-slate-700 text-slate-200 border border-studio-border text-xs font-medium transition"
          title={`${t('currentDataSource')}${mzData.sourceLabel}`}
        >
          <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden xl:inline">{t('importMzBtn')}</span>
        </button>

        <input
          ref={mzuiInputRef}
          type="file"
          accept=".json,.mzui.json"
          onChange={handleImportMzui}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => mzuiInputRef.current?.click()}
          className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-studio-surface hover:bg-slate-700 text-slate-200 border border-studio-border text-xs transition"
          title={t('openMzuiTitle')}
        >
          <Upload className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setSimulatorOpen(true)}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition"
          title={t('simulatorBtnTitle')}
        >
          <Gamepad2 className="w-3.5 h-3.5" />
          <span>{t('simulatorBtn')}</span>
        </button>

        <button
          type="button"
          onClick={() => setExportModalOpen(true)}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition"
          title={t('exportBtnTitle')}
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t('exportBtn')}</span>
        </button>
      </div>
    </header>
  );
};
