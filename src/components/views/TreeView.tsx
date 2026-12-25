import React from 'react';
import {
  Activity,
  Box,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  List,
  Lock,
  MousePointerClick,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Type,
  Unlock,
  UserCircle2,
} from 'lucide-react';
import { type TranslationKeys } from '../../i18n';
import { useI18n } from '../../i18n/useI18n';
import { useStudioStore } from '../../store/useStudioStore';
import type { UINode, UINodeType } from '../../types/schema';

const TYPE_ICON: Record<UINodeType, React.ReactNode> = {
  container: <Box className="w-3.5 h-3.5 text-slate-400" />,
  window: <Square className="w-3.5 h-3.5 text-indigo-400" />,
  button: <MousePointerClick className="w-3.5 h-3.5 text-amber-400" />,
  text: <Type className="w-3.5 h-3.5 text-sky-400" />,
  image: <ImageIcon className="w-3.5 h-3.5 text-pink-400" />,
  icon: <Sparkles className="w-3.5 h-3.5 text-yellow-300" />,
  face: <UserCircle2 className="w-3.5 h-3.5 text-teal-300" />,
  gauge: <Activity className="w-3.5 h-3.5 text-emerald-400" />,
  list: <List className="w-3.5 h-3.5 text-violet-400" />,
};

const QUICK_ADD_TYPES: { type: UINodeType; labelKey: TranslationKeys }[] = [
  { type: 'window', labelKey: 'nodeWindow' },
  { type: 'container', labelKey: 'nodeContainer' },
  { type: 'button', labelKey: 'nodeButton' },
  { type: 'text', labelKey: 'nodeText' },
  { type: 'gauge', labelKey: 'nodeGauge' },
  { type: 'list', labelKey: 'nodeList' },
  { type: 'image', labelKey: 'nodeImage' },
  { type: 'icon', labelKey: 'nodeIcon' },
  { type: 'face', labelKey: 'nodeFace' },
];

function summarizeAction(node: UINode): string | null {
  switch (node.action.type) {
    case 'native_scene':
      return `→ ${node.action.action}`;
    case 'custom_page':
      return `→ 自訂頁(${node.action.pageId})`;
    case 'common_event':
      return `CE#${node.action.commonEventId}`;
    case 'switch':
      return `SW#${node.action.switchId} ${node.action.operation}`;
    case 'variable':
      return `VAR#${node.action.variableId} ${node.action.operation} ${node.action.value}`;
    case 'custom_js':
      return 'JS 腳本';
    default:
      return null;
  }
}

export const TreeView: React.FC = () => {
  const { t } = useI18n();
  const {
    project,
    activePageId,
    selectedNodeId,
    selectedNodeIds,
    selectNode,
    toggleSelectNode,
    addNode,
    deleteNode,
    duplicateNode,
    toggleNodeLock,
    toggleNodeEditorHidden,
  } = useStudioStore();
  const page = project.pages.find((p) => p.id === activePageId);
  if (!page) return null;

  const selectedNode = page.nodes.find((n) => n.id === selectedNodeId);
  const canNestIntoSelected = selectedNode && (selectedNode.type === 'window' || selectedNode.type === 'container');

  const renderBranch = (parentId: string | null, depth: number) => {
    const children = page.nodes
      .filter((n) => n.parentId === parentId)
      .sort((a, b) => a.zIndex - b.zIndex);

    return children.map((node) => {
      const isSelected = node.id === selectedNodeId || selectedNodeIds.includes(node.id);
      const actionTag = summarizeAction(node);
      return (
        <React.Fragment key={node.id}>
          <div
            onClick={(e) => {
              if (e.shiftKey) toggleSelectNode(node.id);
              else selectNode(node.id);
            }}
            style={{ paddingLeft: `${12 + depth * 22}px` }}
            className={`group flex items-center justify-between pr-3 py-2 border-b border-studio-border/50 cursor-pointer text-xs transition ${
              isSelected
                ? 'bg-indigo-600/20 text-white'
                : 'hover:bg-studio-surface/70 text-slate-300'
            } ${node.editorHidden ? 'opacity-50' : ''}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {depth > 0 && <span className="text-slate-600 font-mono">└</span>}
              {TYPE_ICON[node.type]}
              <span className={`font-medium truncate ${node.editorHidden ? 'line-through' : ''}`}>
                {node.name}
              </span>
              <span className="text-[10px] font-mono text-slate-500">z:{node.zIndex}</span>
              {node.visibleCondition.type !== 'always' && (
                <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                  <Eye className="w-2.5 h-2.5" />
                  {node.visibleCondition.type === 'switch'
                    ? `SW#${node.visibleCondition.switchId}`
                    : `VAR#${node.visibleCondition.variableId}`}
                </span>
              )}
              {actionTag && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 truncate">
                  {actionTag}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleNodeLock(node.id);
                }}
                className={`p-1 rounded transition ${
                  node.locked
                    ? 'text-amber-300 bg-amber-500/15'
                    : 'opacity-0 group-hover:opacity-100 hover:bg-slate-700 text-slate-400 hover:text-slate-100'
                }`}
                title={node.locked ? t('unlockNodeTitle') : t('lockNodeTitle')}
              >
                {node.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleNodeEditorHidden(node.id);
                }}
                className={`p-1 rounded transition ${
                  node.editorHidden
                    ? 'text-rose-300 bg-rose-500/15'
                    : 'opacity-0 group-hover:opacity-100 hover:bg-slate-700 text-slate-400 hover:text-slate-100'
                }`}
                title={node.editorHidden ? t('showNodeTitle') : t('hideNodeTitle')}
              >
                {node.editorHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  duplicateNode(node.id);
                }}
                className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-slate-700 text-slate-400 hover:text-slate-100 transition"
                title={t('duplicateNodeTitle')}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!node.locked) deleteNode(node.id);
                }}
                disabled={Boolean(node.locked)}
                className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 disabled:opacity-30 transition"
                title={t('deleteNodeTitle')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {renderBranch(node.id, depth + 1)}
        </React.Fragment>
      );
    });
  };

  return (
    <div className="flex-1 flex flex-col bg-studio-bg overflow-hidden">
      <div className="px-4 py-2.5 bg-studio-panel/60 border-b border-studio-border flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-bold text-slate-100">
            {t('treeTitle')} — {page.name} ({page.targetScene})
          </h2>
          <p className="text-[11px] text-slate-400">
            {canNestIntoSelected
              ? t('treeNestHintSelected', { name: selectedNode.name })
              : t('treeNestHintRoot')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_ADD_TYPES.map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => addNode(item.type, canNestIntoSelected ? selectedNode.id : null)}
              className="flex items-center gap-1 px-2 py-1 rounded bg-studio-surface hover:bg-indigo-600/30 border border-studio-border text-[11px] text-slate-200 transition"
            >
              <Plus className="w-3 h-3 text-indigo-400" />
              <span>{t(item.labelKey)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {page.nodes.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500">
            {t('treeEmpty')}
          </div>
        ) : (
          renderBranch(null, 0)
        )}
      </div>
    </div>
  );
};
