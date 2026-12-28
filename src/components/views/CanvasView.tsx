import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AlignHorizontalDistributeCenter,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignVerticalDistributeCenter,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDownToLine,
  ArrowUpToLine,
  Layers,
  Lock,
  Magnet,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { alignNodeToCanvas, type CanvasAlignMode } from '../../core/layoutAlignment';
import { resolveImageAssetUrl } from '../../core/imageAssets';
import { resolveDisplayColor } from '../../core/mzColors';
import {
  computeNodeRect,
  computeSnapPosition,
  findOutOfBoundsNodes,
  findOverlappingNodes,
  rectToLayoutPatch,
  type SnapGuide,
} from '../../core/schemaValidator';
import { type TranslationKeys } from '../../i18n';
import { useI18n } from '../../i18n/useI18n';
import { useStudioStore } from '../../store/useStudioStore';
import { RESOLUTION_MAP, type UINode, type UINodeType } from '../../types/schema';

const QUICK_ADD: { type: UINodeType; labelKey: TranslationKeys }[] = [
  { type: 'window', labelKey: 'nodeWindow' },
  { type: 'button', labelKey: 'nodeButton' },
  { type: 'text', labelKey: 'nodeText' },
  { type: 'image', labelKey: 'nodeImage' },
  { type: 'icon', labelKey: 'nodeIcon' },
  { type: 'face', labelKey: 'nodeFace' },
  { type: 'gauge', labelKey: 'nodeGauge' },
  { type: 'list', labelKey: 'nodeList' },
];

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragInteraction {
  kind: 'move' | 'resize';
  handle?: ResizeHandle;
  nodeId: string;
  startClientX: number;
  startClientY: number;
  startRect: { x: number; y: number; width: number; height: number };
  multiStartRects?: Record<string, { x: number; y: number; width: number; height: number }>;
}

const RESIZE_HANDLES: { id: ResizeHandle; className: string }[] = [
  { id: 'nw', className: '-top-1.5 -left-1.5 cursor-nwse-resize' },
  { id: 'n', className: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
  { id: 'ne', className: '-top-1.5 -right-1.5 cursor-nesw-resize' },
  { id: 'e', className: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize' },
  { id: 'se', className: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
  { id: 's', className: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
  { id: 'sw', className: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
  { id: 'w', className: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize' },
];

export const CanvasView: React.FC = () => {
  const { t } = useI18n();
  const {
    project,
    mzData,
    activePageId,
    selectedNodeId,
    selectedNodeIds,
    resolution,
    snapEnabled,
    setSnapEnabled,
    selectNode,
    toggleSelectNode,
    addNode,
    updateNode,
    updateNodesBatch,
    deleteNode,
    resetActivePageTemplate,
    reorderNodeZIndex,
    alignSelectedNodes,
    beginHistoryBatch,
    endHistoryBatch,
  } = useStudioStore();

  const [interaction, setInteraction] = useState<DragInteraction | null>(null);
  const [guides, setGuides] = useState<SnapGuide[]>([]);

  const page = project.pages.find((p) => p.id === activePageId);
  const { width: canvasW, height: canvasH } = RESOLUTION_MAP[resolution];
  const scale = resolution === '1920x1080' ? 0.48 : resolution === '1280x720' ? 0.68 : 0.92;

  // Pointer drag / resize effect
  useEffect(() => {
    if (!interaction || !page) return;

    const handleMove = (e: PointerEvent) => {
      const dx = Math.round((e.clientX - interaction.startClientX) / scale);
      const dy = Math.round((e.clientY - interaction.startClientY) / scale);
      const targetNode = page.nodes.find((n) => n.id === interaction.nodeId);
      if (!targetNode) return;

      const sr = interaction.startRect;
      let next = { ...sr };

      if (interaction.kind === 'move' && interaction.multiStartRects && Object.keys(interaction.multiStartRects).length > 1) {
        const patches: Record<string, (n: UINode) => UINode> = {};
        for (const [id, mRect] of Object.entries(interaction.multiStartRects)) {
          const mNode = page.nodes.find((n) => n.id === id);
          if (!mNode || mNode.locked) continue;
          const moved = { x: mRect.x + dx, y: mRect.y + dy, width: mRect.width, height: mRect.height };
          const layoutPatch = rectToLayoutPatch(mNode.layout, moved, resolution);
          patches[id] = (n) => ({ ...n, layout: { ...n.layout, ...layoutPatch } });
        }
        setGuides([]);
        updateNodesBatch(patches);
        return;
      }

      if (interaction.kind === 'move') {
        next.x = sr.x + dx;
        next.y = sr.y + dy;
        if (snapEnabled) {
          const snapped = computeSnapPosition(targetNode.id, next, page, resolution, 6);
          next.x = snapped.x;
          next.y = snapped.y;
          setGuides(snapped.guides);
        } else {
          setGuides([]);
        }
      } else if (interaction.kind === 'resize' && interaction.handle) {
        const h = interaction.handle;
        if (h.includes('e')) next.width = Math.max(32, sr.width + dx);
        if (h.includes('s')) next.height = Math.max(24, sr.height + dy);
        if (h.includes('w')) {
          const newW = Math.max(32, sr.width - dx);
          next.x = sr.x + (sr.width - newW);
          next.width = newW;
        }
        if (h.includes('n')) {
          const newH = Math.max(24, sr.height - dy);
          next.y = sr.y + (sr.height - newH);
          next.height = newH;
        }
        setGuides([]);
      }

      const patch = rectToLayoutPatch(targetNode.layout, next, resolution);
      updateNode(targetNode.id, (n) => ({
        ...n,
        layout: { ...n.layout, ...patch },
      }));
    };

    const handleUp = () => {
      endHistoryBatch();
      setInteraction(null);
      setGuides([]);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [interaction, page, resolution, scale, snapEnabled, updateNode, endHistoryBatch]);

  // Keyboard nudge & delete shortcut
  useEffect(() => {
    if (!page || !selectedNodeId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const target = page.nodes.find((n) => n.id === selectedNodeId);
      if (!target || target.locked) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteNode(target.id);
        return;
      }

      if (target.parentId !== null) return; // Root nudge only
      const step = e.shiftKey ? 8 : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;

      e.preventDefault();
      const rect = computeNodeRect(target, resolution);
      const patch = rectToLayoutPatch(
        target.layout,
        { x: rect.x + dx, y: rect.y + dy, width: rect.width, height: rect.height },
        resolution
      );
      updateNode(target.id, (n) => ({ ...n, layout: { ...n.layout, ...patch } }));
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [page, selectedNodeId, resolution, updateNode, deleteNode]);

  if (!page) return null;

  const oobIds = new Set(findOutOfBoundsNodes(page, resolution));
  const overlapPairs = findOverlappingNodes(page, resolution);
  const overlapIds = new Set<string>();
  for (const pair of overlapPairs) {
    overlapIds.add(pair.aId);
    overlapIds.add(pair.bId);
  }

  const resolvePreviewText = (node: UINode): string => {
    const actorIdx = (node.dataBinding.partyIndex ?? 1) - 1;
    const actor = mzData.actors[actorIdx] ?? mzData.actors[0];
    const currency = mzData.system?.currencyUnit ?? 'G';

    switch (node.dataBinding.source) {
      case 'actor_name':
        return actor ? `${actor.name} Lv.${actor.initialLevel}` : node.text || 'Actor 1';
      case 'actor_lv':
        return actor ? `Lv.${actor.initialLevel}` : 'Lv.1';
      case 'actor_class':
        return actor?.nickname || '冒險者';
      case 'gold':
        return `1,250 ${currency}`;
      case 'playtime':
        return '00:42:18';
      case 'map_name':
        return '王都廣場';
      case 'variable': {
        const v = mzData.system?.variables.find((item) => item.id === node.dataBinding.variableId);
        return v?.name ? `${v.name}: 10` : `VAR#${node.dataBinding.variableId ?? 1}: 10`;
      }
      default:
        return node.text || node.name;
    }
  };

  const renderNode = (node: UINode, isRoot: boolean): React.ReactNode => {
    if (node.editorHidden) return null;
    const isSelected = node.id === selectedNodeId || selectedNodeIds.includes(node.id);
    const isPrimarySelected = node.id === selectedNodeId;
    const isOob = isRoot && oobIds.has(node.id);
    const isOverlap = isRoot && !isOob && overlapIds.has(node.id);
    const children = page.nodes
      .filter((n) => n.parentId === node.id)
      .sort((a, b) => a.zIndex - b.zIndex);

    const rect = isRoot ? computeNodeRect(node, resolution) : null;
    const textColor = resolveDisplayColor(node.style.textColor);

    const flexStyles: React.CSSProperties =
      node.layout.flexDirection === 'grid'
        ? {
            display: 'grid',
            gridTemplateColumns: `repeat(${node.layout.gridColumns ?? 2}, minmax(0, 1fr))`,
            gap: `${node.layout.gap}px`,
            padding: `${node.layout.padding}px`,
          }
        : node.layout.flexDirection === 'row' || node.layout.flexDirection === 'column'
        ? {
            display: 'flex',
            flexDirection: node.layout.flexDirection,
            justifyContent: node.layout.justifyContent ?? 'flex-start',
            alignItems: node.layout.alignItems ?? 'stretch',
            gap: `${node.layout.gap}px`,
            padding: `${node.layout.padding}px`,
          }
        : {
            position: isRoot ? 'absolute' : 'relative',
            padding: `${node.layout.padding}px`,
          };

    const nineSliceUrl =
      node.style.borderStyle === 'nine-slice'
        ? resolveImageAssetUrl(node.style.nineSliceImage, mzData.imageAssets, mzData.windowSkinDataUrl)
        : null;
    const nineSlicePx = Math.max(0, node.style.nineSliceBorder ?? 16);
    const nodeImageUrl =
      node.type === 'image'
        ? resolveImageAssetUrl(node.imagePath, mzData.imageAssets, mzData.windowSkinDataUrl)
        : null;

    const borderCss =
      node.style.borderStyle === 'none'
        ? 'none'
        : node.style.borderStyle === 'windowskin'
        ? `2px solid ${node.style.borderColor || '#9bb0e0'}`
        : `${node.style.borderWidth}px solid ${node.style.borderColor}`;

    const boxStyle: React.CSSProperties = {
      ...(isRoot && rect
        ? {
            position: 'absolute',
            left: `${rect.x}px`,
            top: `${rect.y}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }
        : {
            width: node.layout.width ? `${node.layout.width}px` : '100%',
            minHeight: `${node.layout.height}px`,
            maxWidth: '100%',
          }),
      zIndex: node.zIndex,
      backgroundColor: nineSliceUrl ? 'transparent' : node.style.backgroundColor,
      opacity: node.style.opacity,
      ...(nineSliceUrl && !isOob && !isOverlap
        ? {
            borderStyle: 'solid',
            borderColor: 'transparent',
            borderWidth: `${nineSlicePx}px`,
            borderImageSource: `url("${nineSliceUrl}")`,
            borderImageSlice: `${nineSlicePx} fill`,
            borderImageWidth: `${nineSlicePx}px`,
            borderImageRepeat: 'stretch',
            boxSizing: 'border-box',
          }
        : {
            border: isOob
              ? '2px dashed #f43f5e'
              : isOverlap
              ? '2px dashed #f59e0b'
              : borderCss,
            borderRadius: `${node.style.borderRadius}px`,
          }),
      color: textColor,
      fontSize: `${node.style.fontSize}px`,
      textAlign: node.style.textAlign,
      textShadow: node.style.textShadow ? `1px 1px 0 ${node.style.textOutlineColor}` : 'none',
      boxShadow: isSelected
        ? '0 0 0 2px #818cf8, 0 0 14px rgba(99,102,241,0.55)'
        : node.style.borderStyle === 'windowskin'
        ? 'inset 0 0 0 1px rgba(255,255,255,0.22)'
        : undefined,
      ...flexStyles,
    };

    return (
      <div
        key={node.id}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (e.shiftKey) {
            toggleSelectNode(node.id);
            return;
          }
          const alreadyInMulti = selectedNodeIds.length > 1 && selectedNodeIds.includes(node.id);
          if (!alreadyInMulti) {
            selectNode(node.id);
          }
          if (node.locked) return;
          if (isRoot && rect && e.button === 0) {
            const multiIds = alreadyInMulti ? selectedNodeIds : [node.id];
            const multiStartRects: Record<string, { x: number; y: number; width: number; height: number }> = {};
            if (multiIds.length > 1) {
              for (const mid of multiIds) {
                const mNode = page.nodes.find((n) => n.id === mid);
                if (mNode && mNode.parentId === null && !mNode.locked) {
                  multiStartRects[mid] = computeNodeRect(mNode, resolution);
                }
              }
            }
            beginHistoryBatch();
            setInteraction({
              kind: 'move',
              nodeId: node.id,
              startClientX: e.clientX,
              startClientY: e.clientY,
              startRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
              multiStartRects: Object.keys(multiStartRects).length > 1 ? multiStartRects : undefined,
            });
          }
        }}
        style={boxStyle}
        className={`select-none transition-shadow ${node.locked ? 'cursor-not-allowed' : isRoot ? 'cursor-move' : 'cursor-pointer'} ${
          isPrimarySelected && isRoot ? 'overflow-visible' : 'overflow-hidden'
        }`}
      >
        {node.type === 'text' && (
          <div
            className="w-full h-full flex items-center pointer-events-none"
            style={{
              justifyContent:
                node.style.textAlign === 'center'
                  ? 'center'
                  : node.style.textAlign === 'right'
                  ? 'flex-end'
                  : 'flex-start',
            }}
          >
            {resolvePreviewText(node)}
          </div>
        )}

        {node.type === 'button' && (
          <div className="relative w-full h-full flex items-center justify-center font-medium pointer-events-none">
            {nodeImageUrl && (
              <img
                src={nodeImageUrl}
                alt={node.name}
                draggable={false}
                className="w-full h-full pointer-events-none select-none"
                style={{ objectFit: node.style.imageFit ?? 'contain' }}
              />
            )}
            {(!nodeImageUrl || node.showButtonText) && (
              <span
                className={
                  nodeImageUrl
                    ? 'absolute inset-0 flex items-center justify-center px-1 text-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                    : ''
                }
              >
                {resolvePreviewText(node)}
              </span>
            )}
          </div>
        )}

        {node.type === 'gauge' && (
          <div className="w-full h-full flex flex-col justify-center gap-0.5 pointer-events-none">
            <div className="flex justify-between text-[11px] font-bold leading-none">
              <span>{node.text || 'HP'}</span>
              <span>780 / 1000</span>
            </div>
            <div className="w-full h-2.5 rounded-sm bg-[#202040] overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: '78%',
                  background: `linear-gradient(90deg, ${node.style.gaugeColor1 || '#e08040'}, ${node.style.gaugeColor2 || '#f0c040'})`,
                }}
              />
            </div>
          </div>
        )}

        {node.type === 'list' && (
          <div className="w-full h-full space-y-1 text-xs opacity-90 pointer-events-none overflow-hidden">
            <div className="text-[10px] uppercase tracking-wider text-indigo-300/80 mb-1">
              清單預覽 ({node.listSource || 'custom'})
            </div>
            {(node.listSource === 'items'
              ? mzData.items.slice(0, 5).map((i) => `${i.name}  x3`)
              : node.listSource === 'skills'
              ? mzData.skills.slice(0, 5).map((s) => `${s.name}  MP ${s.mpCost}`)
              : node.listSource === 'equips'
              ? (mzData.system?.equipTypes.slice(1) ?? ['武器', '盾', '頭部', '身體', '配件']).map(
                  (slot) => `${slot}：—`
                )
              : node.listSource === 'options'
              ? ['始終衝刺：ON', '記憶命令：OFF', 'BGM 音量：90%', 'SE 音量：90%']
              : node.listSource === 'save_slots'
              ? ['File 1 · Lv 12 · 01:24', 'File 2 · Lv 08 · 00:45', 'File 3 · (Empty)']
              : ['項目 1', '項目 2', '項目 3']
            ).map((label, idx) => (
              <div
                key={idx}
                className={`px-2 py-1 rounded ${idx === 0 ? 'bg-indigo-500/30 text-white' : 'bg-white/5'}`}
              >
                {label}
              </div>
            ))}
          </div>
        )}

        {node.type === 'image' &&
          (nodeImageUrl ? (
            <img
              src={nodeImageUrl}
              alt={node.name}
              draggable={false}
              className="w-full h-full pointer-events-none select-none"
              style={{ objectFit: node.style.imageFit ?? 'contain' }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-center px-2 text-[11px] text-slate-400 border border-dashed border-slate-600 rounded pointer-events-none">
              {node.imagePath || t('imageNotSetPlaceholder')}
            </div>
          ))}

        {node.type === 'icon' && (() => {
          const iconIdx = Math.max(0, Math.floor(node.iconIndex ?? 0));
          const col = iconIdx % 16;
          const row = Math.floor(iconIdx / 16);
          const iconSetUrl = resolveImageAssetUrl('img/system/IconSet.png', mzData.imageAssets, null);
          const iw = rect ? rect.width : node.layout.width || 32;
          const ih = rect ? rect.height : node.layout.height || 32;
          return iconSetUrl ? (
            <div
              className="w-full h-full pointer-events-none"
              style={{
                backgroundImage: `url("${iconSetUrl}")`,
                backgroundSize: `${iw * 16}px auto`,
                backgroundPosition: `-${col * iw}px -${row * ih}px`,
                backgroundRepeat: 'no-repeat',
                imageRendering: 'pixelated',
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center rounded bg-amber-500/15 border border-amber-400/40 text-[10px] font-mono text-amber-200 pointer-events-none">
              #{iconIdx}
            </div>
          );
        })()}

        {node.type === 'face' && (() => {
          const partyIdx = (node.dataBinding.partyIndex ?? 1) - 1;
          const actor = mzData.actors[partyIdx] ?? mzData.actors[0];
          const fName = node.faceSource === 'static' ? node.faceName || 'Actor1' : actor?.faceName || node.faceName || 'Actor1';
          const fIdx = Math.max(0, Math.min(7, node.faceSource === 'static' ? node.faceIndex ?? 0 : actor?.faceIndex ?? node.faceIndex ?? 0));
          const faceUrl = resolveImageAssetUrl(`img/faces/${fName}.png`, mzData.imageAssets, null);
          const col = fIdx % 4;
          const row = Math.floor(fIdx / 4);
          return faceUrl ? (
            <div
              className="w-full h-full pointer-events-none"
              style={{
                backgroundImage: `url("${faceUrl}")`,
                backgroundSize: '400% 200%',
                backgroundPosition: `${(col / 3) * 100}% ${row * 100}%`,
                backgroundRepeat: 'no-repeat',
              }}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-center px-1 bg-teal-500/10 border border-dashed border-teal-400/50 rounded text-[10px] text-teal-200 pointer-events-none">
              <span className="font-semibold truncate max-w-full">
                {node.faceSource === 'static' ? fName : actor?.name || `Party #${partyIdx + 1}`}
              </span>
              <span className="text-[9px] text-teal-300/70">Face [{fIdx}]</span>
            </div>
          );
        })()}

        {(node.type === 'window' || node.type === 'container') && children.length === 0 && (
          <div className="text-[11px] text-slate-400/70 pointer-events-none">{node.name}</div>
        )}

        {children.map((child) => renderNode(child, false))}

        {/* 8-Way Resize Handles for primary selected unlocked root node */}
        {isPrimarySelected && isRoot && rect && (
          <>
            <div className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-indigo-600 text-[10px] font-mono text-white whitespace-nowrap pointer-events-none shadow flex items-center gap-1">
              {node.locked && <Lock className="w-2.5 h-2.5 text-amber-300" />}
              {rect.x},{rect.y} · {rect.width}×{rect.height}
            </div>
            {!node.locked &&
              RESIZE_HANDLES.map((h) => (
                <div
                  key={h.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    beginHistoryBatch();
                    setInteraction({
                      kind: 'resize',
                      handle: h.id,
                      nodeId: node.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      startRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
                    });
                  }}
                  className={`absolute w-3 h-3 rounded-full bg-white border-2 border-indigo-600 shadow z-50 ${h.className}`}
                />
              ))}
          </>
        )}
      </div>
    );
  };

  const rootNodes = page.nodes.filter((n) => n.parentId === null).sort((a, b) => a.zIndex - b.zIndex);
  const selectedNode = page.nodes.find((n) => n.id === selectedNodeId);
  const parentTarget =
    selectedNode && (selectedNode.type === 'window' || selectedNode.type === 'container')
      ? selectedNode.id
      : null;

  return (
    <div className="flex-1 flex flex-col bg-studio-bg overflow-hidden">
      {/* Canvas Toolbar */}
      <div className="px-4 py-2 bg-studio-panel/60 border-b border-studio-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-100">{page.name}</span>
          <span className="text-[11px] font-mono text-slate-400">
            {canvasW}×{canvasH} ({Math.round(scale * 100)}%)
          </span>

          <button
            type="button"
            onClick={() => setSnapEnabled(!snapEnabled)}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border transition ${
              snapEnabled
                ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                : 'bg-studio-surface text-slate-400 border-studio-border'
            }`}
            title={t('snapToggleTitle')}
          >
            <Magnet className="w-3 h-3" />
            <span>{t('snapLabel')} {snapEnabled ? 'ON' : 'OFF'}</span>
          </button>

          {page.isBuiltIn && (
            <button
              type="button"
              onClick={resetActivePageTemplate}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-studio-surface hover:bg-slate-700 text-slate-300 border border-studio-border transition"
              title={t('resetTemplateTitle')}
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('resetTemplateBtn')}</span>
            </button>
          )}

          {oobIds.size > 0 && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[11px]">
              <AlertTriangle className="w-3 h-3" />
              {t('oobLabel')} {oobIds.size}
            </span>
          )}

          {overlapPairs.length > 0 && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px]">
              <Layers className="w-3 h-3" />
              {t('overlapLabel')} {overlapPairs.length}{t('overlapUnit') ? ` ${t('overlapUnit')}` : ''}
            </span>
          )}
        </div>

        {selectedNode && selectedNode.parentId === null && (
          <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-studio-surface/90 border border-studio-border">
            {selectedNodeIds.length > 1 && (
              <span className="text-[10px] px-1.5 py-0.5 mr-1 rounded bg-indigo-500/20 text-indigo-300 font-medium">
                {t('multiSelectedBadge', { count: selectedNodeIds.length })}
              </span>
            )}
            {(
              [
                { mode: 'left', key: 'canvasAlignLeft', Icon: AlignHorizontalJustifyStart },
                { mode: 'center-h', key: 'canvasAlignCenterH', Icon: AlignHorizontalJustifyCenter },
                { mode: 'right', key: 'canvasAlignRight', Icon: AlignHorizontalJustifyEnd },
                { mode: 'top', key: 'canvasAlignTop', Icon: AlignVerticalJustifyStart },
                { mode: 'center-v', key: 'canvasAlignCenterV', Icon: AlignVerticalJustifyCenter },
                { mode: 'bottom', key: 'canvasAlignBottom', Icon: AlignVerticalJustifyEnd },
              ] as const
            ).map(({ mode, key, Icon }) => (
              <button
                key={mode}
                type="button"
                title={t(key)}
                onClick={() => {
                  if (selectedNodeIds.length > 1) {
                    alignSelectedNodes(mode);
                  } else if (!selectedNode.locked) {
                    const patch = alignNodeToCanvas(selectedNode, resolution, mode as CanvasAlignMode);
                    updateNode(selectedNode.id, (n) => ({ ...n, layout: { ...n.layout, ...patch } }));
                  }
                }}
                className="p-1 rounded hover:bg-indigo-600/30 text-slate-300 hover:text-white transition"
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
            {selectedNodeIds.length >= 3 && (
              <>
                <span className="w-px h-3.5 bg-studio-border mx-0.5" />
                <button
                  type="button"
                  title={t('canvasDistributeH')}
                  onClick={() => alignSelectedNodes('distribute-h')}
                  className="p-1 rounded hover:bg-indigo-600/30 text-cyan-300 hover:text-white transition"
                >
                  <AlignHorizontalDistributeCenter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title={t('canvasDistributeV')}
                  onClick={() => alignSelectedNodes('distribute-v')}
                  className="p-1 rounded hover:bg-indigo-600/30 text-cyan-300 hover:text-white transition"
                >
                  <AlignVerticalDistributeCenter className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <span className="w-px h-3.5 bg-studio-border mx-0.5" />
            <button
              type="button"
              title={t('bringToFront')}
              onClick={() => reorderNodeZIndex(selectedNode.id, 'front')}
              className="p-1 rounded hover:bg-indigo-600/30 text-slate-300 hover:text-white transition"
            >
              <ArrowUpToLine className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title={t('sendToBack')}
              onClick={() => reorderNodeZIndex(selectedNode.id, 'back')}
              className="p-1 rounded hover:bg-indigo-600/30 text-slate-300 hover:text-white transition"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {QUICK_ADD.map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => addNode(item.type, parentTarget)}
              className="flex items-center gap-1 px-2 py-1 rounded bg-studio-surface hover:bg-indigo-600/30 border border-studio-border text-[11px] text-slate-200 transition"
            >
              <Plus className="w-3 h-3 text-indigo-400" />
              <span>{t(item.labelKey)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Scaled Interactive Viewport */}
      <div
        onPointerDown={() => selectNode(null)}
        className="flex-1 overflow-auto flex items-center justify-center p-6 bg-[radial-gradient(#262c3d_1px,transparent_1px)] [background-size:18px_18px]"
      >
        <div
          style={{
            width: `${Math.round(canvasW * scale)}px`,
            height: `${Math.round(canvasH * scale)}px`,
          }}
          className="relative shrink-0 shadow-2xl ring-1 ring-slate-700"
        >
          <div
            style={{
              width: `${canvasW}px`,
              height: `${canvasH}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              ...(page.targetScene === 'Scene_Title' && mzData.titleBgDataUrl
                ? {
                    backgroundImage: `url(${mzData.titleBgDataUrl})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }
                : {}),
            }}
            className="relative bg-gradient-to-br from-[#0e1526] via-[#131d33] to-[#0a0f1c] overflow-hidden"
          >
            {rootNodes.map((node) => renderNode(node, true))}

            {/* Smart Alignment Snap Guides */}
            {guides.map((g, idx) =>
              g.orientation === 'vertical' ? (
                <div
                  key={`v_${idx}`}
                  style={{ left: `${g.position}px` }}
                  className="absolute top-0 bottom-0 w-px border-l border-dashed border-cyan-400 pointer-events-none z-50"
                />
              ) : (
                <div
                  key={`h_${idx}`}
                  style={{ top: `${g.position}px` }}
                  className="absolute left-0 right-0 h-px border-t border-dashed border-cyan-400 pointer-events-none z-50"
                />
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
