import React, { useState } from 'react';
import {
  Compass,
  FolderPlus,
  LayoutGrid,
  MonitorPlay,
  Settings,
  Trash2,
} from 'lucide-react';
import { type TranslationKeys } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import { useStudioStore } from '../store/useStudioStore';
import type { UIModuleGroup } from '../types/schema';

const MODULE_GROUPS: { id: UIModuleGroup; titleKey: TranslationKeys; icon: React.ReactNode }[] = [
  { id: 'title', titleKey: 'groupTitle', icon: <MonitorPlay className="w-3.5 h-3.5 text-amber-400" /> },
  { id: 'hud', titleKey: 'groupHud', icon: <Compass className="w-3.5 h-3.5 text-emerald-400" /> },
  { id: 'menu', titleKey: 'groupMenu', icon: <LayoutGrid className="w-3.5 h-3.5 text-sky-400" /> },
  { id: 'system', titleKey: 'groupSystem', icon: <Settings className="w-3.5 h-3.5 text-violet-400" /> },
];

export const PageSidebar: React.FC = () => {
  const { t } = useI18n();
  const { project, mzData, activePageId, setActivePage, addCustomPage, deleteCustomPage } = useStudioStore();
  const [addingGroup, setAddingGroup] = useState<UIModuleGroup | null>(null);
  const [newPageName, setNewPageName] = useState('');

  const handleConfirmAdd = (group: UIModuleGroup) => {
    if (!newPageName.trim()) return;
    addCustomPage(newPageName, group, true);
    setNewPageName('');
    setAddingGroup(null);
  };

  return (
    <aside className="w-60 bg-studio-panel border-r border-studio-border flex flex-col shrink-0 overflow-hidden">
      <div className="px-3 py-2.5 border-b border-studio-border flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-300 tracking-wide">{t('pageMatrixTitle')}</span>
        <span className="text-[11px] text-slate-500">{project.pages.length} {t('pagesCount')}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-4">
        {MODULE_GROUPS.map((group) => {
          const pages = project.pages.filter((p) => p.moduleGroup === group.id);
          return (
            <div key={group.id} className="space-y-1">
              <div className="flex items-center justify-between px-1.5 py-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  {group.icon}
                  <span>{t(group.titleKey)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddingGroup(addingGroup === group.id ? null : group.id);
                    setNewPageName('');
                  }}
                  className="text-slate-500 hover:text-indigo-300 p-0.5 rounded transition"
                  title={t('addCustomPageTitle')}
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>

              {addingGroup === group.id && (
                <div className="px-1.5 pb-1 flex gap-1">
                  <input
                    type="text"
                    value={newPageName}
                    onChange={(e) => setNewPageName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleConfirmAdd(group.id)}
                    placeholder={t('customPagePlaceholder')}
                    autoFocus
                    className="flex-1 min-w-0 bg-studio-bg border border-indigo-500/60 rounded px-2 py-1 text-xs text-slate-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleConfirmAdd(group.id)}
                    className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-[11px] text-white"
                  >
                    {t('addBtn')}
                  </button>
                </div>
              )}

              <div className="space-y-0.5">
                {pages.map((page) => {
                  const active = page.id === activePageId;
                  return (
                    <div
                      key={page.id}
                      onClick={() => setActivePage(page.id)}
                      className={`group flex items-center justify-between px-2.5 py-1.5 rounded-md cursor-pointer text-xs transition ${
                        active
                          ? 'bg-indigo-600/25 text-indigo-200 border border-indigo-500/40'
                          : 'text-slate-300 hover:bg-studio-surface border border-transparent'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">{page.name}</div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {page.targetScene} · {page.nodes.length} {t('nodesCount')}
                        </div>
                      </div>
                      {!page.isBuiltIn && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteCustomPage(page.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 p-1 transition"
                          title={t('deleteCustomPageTitle')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Connected MZ Data Status Footer */}
      <div className="p-2.5 border-t border-studio-border bg-studio-bg/60 text-[11px] space-y-1">
        <div className="text-slate-400 font-medium truncate" title={mzData.sourceLabel}>
          {t('dataSourcePrefix')}{mzData.sourceLabel}
        </div>
        <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-400">
          <span className="px-1.5 py-0.5 rounded bg-studio-surface">
            {t('switchesShort')} {mzData.system?.switches.length ?? 0}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-studio-surface">
            {t('variablesShort')} {mzData.system?.variables.length ?? 0}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-studio-surface">
            {t('commonEventsShort')} {mzData.commonEvents.length}
          </span>
        </div>
      </div>
    </aside>
  );
};
