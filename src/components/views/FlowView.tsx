import React from 'react';
import { ArrowRight, ExternalLink, Layers, Zap } from 'lucide-react';
import { type TranslationKeys } from '../../i18n';
import { useI18n } from '../../i18n/useI18n';
import { useStudioStore } from '../../store/useStudioStore';
import type { NativeActionId, UIModuleGroup, UIPage } from '../../types/schema';

const COLUMNS: { group: UIModuleGroup; titleKey: TranslationKeys; badge: string }[] = [
  { group: 'title', titleKey: 'groupTitle', badge: 'text-amber-300 bg-amber-500/15 border-amber-500/30' },
  { group: 'hud', titleKey: 'groupHud', badge: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30' },
  { group: 'menu', titleKey: 'groupMenu', badge: 'text-sky-300 bg-sky-500/15 border-sky-500/30' },
  { group: 'system', titleKey: 'groupSystem', badge: 'text-violet-300 bg-violet-500/15 border-violet-500/30' },
];

const NATIVE_TO_PAGE_MAP: Partial<Record<NativeActionId, string>> = {
  item: 'page_item',
  skill: 'page_skill',
  equip: 'page_status',
  status: 'page_status',
  options: 'page_options',
  save: 'page_options',
  load: 'page_options',
  goto_title: 'page_title',
};

export const FlowView: React.FC = () => {
  const { t } = useI18n();
  const { project, mzData, activePageId, setActivePage, setViewMode, selectNode } = useStudioStore();

  const resolvePageName = (pageId: string) =>
    project.pages.find((p) => p.id === pageId)?.name ?? pageId;

  const resolveCE = (id: number) => {
    const ce = mzData.commonEvents.find((c) => c.id === id);
    return ce && ce.name ? `CE#${id} ${ce.name}` : `CE#${id}`;
  };

  const renderPageCard = (page: UIPage) => {
    const isActive = page.id === activePageId;
    const interactiveNodes = page.nodes.filter((n) => n.action.type !== 'none');

    return (
      <div
        key={page.id}
        onClick={() => setActivePage(page.id)}
        className={`rounded-lg border p-3 space-y-2.5 cursor-pointer transition ${
          isActive
            ? 'bg-indigo-600/15 border-indigo-500 shadow-md shadow-indigo-950/50'
            : 'bg-studio-panel border-studio-border hover:border-slate-500'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-100 truncate">{page.name}</div>
            <div className="text-[10px] font-mono text-slate-400">{page.targetScene}</div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActivePage(page.id);
              setViewMode('canvas');
            }}
            className="shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded bg-studio-surface hover:bg-indigo-600 text-[10px] text-slate-200 transition"
            title={t('openInCanvasTitle')}
          >
            <ExternalLink className="w-2.5 h-2.5" />
            {t('canvasShort')}
          </button>
        </div>

        <div className="flex items-center gap-2 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <Layers className="w-3 h-3" /> {page.nodes.length} {t('nodesUnit')}
          </span>
          {page.isPopup && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">{t('popupBadge')}</span>
          )}
        </div>

        {interactiveNodes.length > 0 && (
          <div className="pt-2 border-t border-studio-border/60 space-y-1">
            {interactiveNodes.map((node) => {
              let label = '';
              let jumpTargetPageId: string | undefined;

              if (node.action.type === 'native_scene') {
                label = `${t('nativePrefix')}${node.action.action}`;
                jumpTargetPageId = NATIVE_TO_PAGE_MAP[node.action.action];
              } else if (node.action.type === 'custom_page') {
                label = `${t('customPagePrefix')}${resolvePageName(node.action.pageId)}`;
                jumpTargetPageId = node.action.pageId;
              } else if (node.action.type === 'common_event') {
                label = resolveCE(node.action.commonEventId);
              } else if (node.action.type === 'switch') {
                label = `SW#${node.action.switchId} ${node.action.operation}`;
              } else if (node.action.type === 'variable') {
                label = `VAR#${node.action.variableId} ${node.action.operation} ${node.action.value}`;
              } else if (node.action.type === 'custom_js') {
                label = t('customJsLabel');
              }

              return (
                <div
                  key={node.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (jumpTargetPageId && project.pages.some((p) => p.id === jumpTargetPageId)) {
                      setActivePage(jumpTargetPageId);
                    } else {
                      setActivePage(page.id);
                      selectNode(node.id);
                    }
                  }}
                  className="flex items-center justify-between gap-1.5 px-2 py-1 rounded bg-studio-bg/80 hover:bg-indigo-500/20 text-[11px] transition"
                >
                  <span className="truncate text-slate-300">{node.text || node.name}</span>
                  <span className="flex items-center gap-1 text-[10px] text-indigo-300 shrink-0">
                    {node.action.type === 'common_event' ? (
                      <Zap className="w-2.5 h-2.5 text-amber-400" />
                    ) : (
                      <ArrowRight className="w-2.5 h-2.5" />
                    )}
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col bg-studio-bg overflow-hidden">
      <div className="px-4 py-2.5 bg-studio-panel/60 border-b border-studio-border">
        <h2 className="text-xs font-bold text-slate-100">{t('flowTitle')}</h2>
        <p className="text-[11px] text-slate-400">
          {t('flowDesc')}
        </p>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 min-w-[720px]">
          {COLUMNS.map((col) => {
            const pages = project.pages.filter((p) => p.moduleGroup === col.group);
            return (
              <div key={col.group} className="space-y-3">
                <div className={`px-2.5 py-1.5 rounded-md border text-xs font-bold ${col.badge}`}>
                  {t(col.titleKey)} ({pages.length})
                </div>
                <div className="space-y-3">{pages.map(renderPageCard)}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
