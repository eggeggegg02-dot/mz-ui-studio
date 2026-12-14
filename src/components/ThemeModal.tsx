import React, { useState } from 'react';
import { Check, Palette, X } from 'lucide-react';
import { UI_THEME_PRESETS, type UIThemePreset } from '../core/themePresets';
import { useI18n } from '../i18n/useI18n';
import { useStudioStore } from '../store/useStudioStore';

export const ThemeModal: React.FC = () => {
  const { themeModalOpen, setThemeModalOpen, applyTheme } = useStudioStore();
  const { t } = useI18n();
  const [selected, setSelected] = useState<UIThemePreset>(UI_THEME_PRESETS[0]);
  const [scope, setScope] = useState<'page' | 'project'>('project');

  if (!themeModalOpen) return null;

  const handleApply = () => {
    applyTheme(selected, scope);
    setThemeModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-studio-panel border border-studio-border rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-studio-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-indigo-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100">{t('themeTitle')}</h2>
              <p className="text-[11px] text-slate-400">
                {t('themeSubtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setThemeModalOpen(false)}
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Preset Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {UI_THEME_PRESETS.map((preset) => {
              const active = selected.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelected({ ...preset })}
                  className={`text-left p-3 rounded-lg border transition ${
                    active
                      ? 'border-indigo-500 bg-indigo-600/15 ring-1 ring-indigo-500/40'
                      : 'border-studio-border bg-studio-bg/60 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-100">{preset.name}</span>
                    {active && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mb-2">{preset.description}</p>
                  <div className="flex items-center gap-1.5">
                    {[preset.windowBg, preset.buttonBg, preset.borderColor, preset.selectedColor].map((c, idx) => (
                      <span
                        key={idx}
                        style={{ backgroundColor: c }}
                        className="w-5 h-5 rounded border border-white/20"
                        title={c}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Fine-tune Customizer */}
          <div className="rounded-lg bg-studio-bg border border-studio-border p-3 space-y-2.5">
            <div className="text-[11px] font-semibold text-indigo-300">{t('fineTuneTitle')}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <label className="block">
                <span className="text-[10px] text-slate-400">{t('colorWindowBg')}</span>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <input
                    type="color"
                    value={selected.windowBg}
                    onChange={(e) => setSelected({ ...selected, windowBg: e.target.value })}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-slate-300">{selected.windowBg}</span>
                </div>
              </label>

              <label className="block">
                <span className="text-[10px] text-slate-400">{t('colorButtonBg')}</span>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <input
                    type="color"
                    value={selected.buttonBg}
                    onChange={(e) => setSelected({ ...selected, buttonBg: e.target.value })}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-slate-300">{selected.buttonBg}</span>
                </div>
              </label>

              <label className="block">
                <span className="text-[10px] text-slate-400">{t('colorBorder')}</span>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <input
                    type="color"
                    value={selected.borderColor}
                    onChange={(e) => setSelected({ ...selected, borderColor: e.target.value })}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-slate-300">{selected.borderColor}</span>
                </div>
              </label>

              <label className="block">
                <span className="text-[10px] text-slate-400">{t('colorSelected')}</span>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <input
                    type="color"
                    value={selected.selectedColor}
                    onChange={(e) => setSelected({ ...selected, selectedColor: e.target.value })}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-slate-300">{selected.selectedColor}</span>
                </div>
              </label>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-studio-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="themeScope"
                checked={scope === 'project'}
                onChange={() => setScope('project')}
                className="accent-indigo-500"
              />
              <span>{t('scopeProject')}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="themeScope"
                checked={scope === 'page'}
                onChange={() => setScope('page')}
                className="accent-indigo-500"
              />
              <span>{t('scopePage')}</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setThemeModalOpen(false)}
              className="px-3 py-1.5 rounded-md bg-studio-surface hover:bg-slate-700 text-xs text-slate-300"
            >
              {t('cancelBtn')}
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
            >
              {t('applyThemeBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
