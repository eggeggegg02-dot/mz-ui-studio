import React, { useEffect, useMemo, useState } from 'react';
import { Gamepad2, Play, RotateCcw, Terminal, X } from 'lucide-react';
import { resolveDisplayColor } from '../core/mzColors';
import { resolveImageAssetUrl } from '../core/imageAssets';
import { computeNodeRect } from '../core/schemaValidator';
import {
  computePageNodeRects,
  findSpatialNeighbor,
  type SpatialDirection,
} from '../core/spatialNavigation';
import {
  clampEntranceDuration,
  computeAnimationProgress,
  evaluateEntranceFrame,
} from '../core/uiAnimations';
import { useI18n } from '../i18n/useI18n';
import { useStudioStore } from '../store/useStudioStore';
import { RESOLUTION_MAP, type NativeActionId, type UINode } from '../types/schema';

const NATIVE_TO_PAGE: Partial<Record<NativeActionId, string>> = {
  new_game: 'page_hud',
  continue: 'page_load',
  item: 'page_item',
  skill: 'page_skill',
  equip: 'page_status',
  status: 'page_status',
  options: 'page_options',
  save: 'page_save',
  load: 'page_load',
  goto_title: 'page_title',
};

export const SimulatorModal: React.FC = () => {
  const { project, mzData, activePageId, resolution, simulatorOpen, setSimulatorOpen } = useStudioStore();
  const { t } = useI18n();

  const [sceneStack, setSceneStack] = useState<string[]>([activePageId]);
  const [focusIdx, setFocusIdx] = useState(0);
  const [wrapNav, setWrapNav] = useState(true);
  const [simGold, setSimGold] = useState(1250);
  const [simHpRate, setSimHpRate] = useState(78);
  const [simSwitches, setSimSwitches] = useState<Record<number, boolean>>({ 1: true, 2: true, 3: false });
  const [simVars, setSimVars] = useState<Record<number, number>>({ 1: 3, 2: 7, 3: 50 });
  const [logs, setLogs] = useState<string[]>([t('simSpatialNavHint')]);
  const [animReplayKey, setAnimReplayKey] = useState(0);
  const [animElapsedMs, setAnimElapsedMs] = useState(9999);

  // Reset stack when opened
  useEffect(() => {
    if (simulatorOpen) {
      setSceneStack([activePageId]);
      setFocusIdx(0);
      setLogs([`進入預覽頁面：${project.pages.find((p) => p.id === activePageId)?.name ?? activePageId}`]);
    }
  }, [simulatorOpen, activePageId, project.pages]);

  const currentPageId = sceneStack[sceneStack.length - 1] ?? project.pages[0].id;
  const page = project.pages.find((p) => p.id === currentPageId) ?? project.pages[0];

  const maxPageAnimDuration = useMemo(
    () =>
      page.nodes.reduce((maxD, n) => {
        const anim = n.style.entranceAnimation;
        if (!anim || anim === 'none') return maxD;
        return Math.max(maxD, clampEntranceDuration(n.style.entranceDurationMs));
      }, 0),
    [page]
  );

  useEffect(() => {
    if (!simulatorOpen || maxPageAnimDuration <= 0) {
      setAnimElapsedMs(9999);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    setAnimElapsedMs(0);
    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= maxPageAnimDuration) {
        setAnimElapsedMs(maxPageAnimDuration);
        return;
      }
      setAnimElapsedMs(elapsed);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [simulatorOpen, currentPageId, animReplayKey, maxPageAnimDuration]);

  const evalCond = (node: UINode): boolean => {
    const c = node.visibleCondition;
    if (!c || c.type === 'always') return true;
    if (c.type === 'switch') {
      return Boolean(simSwitches[c.switchId ?? 1]) === Boolean(c.switchValue);
    }
    if (c.type === 'variable') {
      const actual = simVars[c.variableId ?? 1] ?? 0;
      const target = c.compareValue ?? 0;
      if (c.operator === '==') return actual === target;
      if (c.operator === '!=') return actual !== target;
      if (c.operator === '>') return actual > target;
      if (c.operator === '>=') return actual >= target;
      if (c.operator === '<') return actual < target;
      if (c.operator === '<=') return actual <= target;
    }
    return true;
  };

  const visibleButtons = useMemo(
    () => page.nodes.filter((n) => n.type === 'button' && evalCond(n)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page, simSwitches, simVars]
  );

  const pageRects = useMemo(
    () => computePageNodeRects(page, resolution),
    [page, resolution]
  );

  const pushLog = (msg: string) => {
    setLogs((prev) => [msg, ...prev].slice(0, 12));
  };

  const triggerNodeAction = (node: UINode) => {
    if (node.okSe) {
      pushLog(`🔊 SE: ${node.okSe}`);
    }
    const act = node.action;
    if (act.type === 'none') {
      pushLog(`點擊「${node.text || node.name}」（未綁定動作）`);
      return;
    }
    if (act.type === 'native_scene') {
      if (act.action === 'pop_scene') {
        if (sceneStack.length > 1) {
          setSceneStack((s) => s.slice(0, -1));
          setFocusIdx(0);
          pushLog('Esc / 返回上一層場景');
        } else {
          pushLog('已位於堆疊最底層');
        }
        return;
      }
      const nextPageId = NATIVE_TO_PAGE[act.action];
      if (nextPageId && project.pages.some((p) => p.id === nextPageId)) {
        if (act.action === 'goto_title' || act.action === 'new_game') {
          setSceneStack([nextPageId]);
        } else {
          setSceneStack((s) => [...s, nextPageId]);
        }
        setFocusIdx(0);
        pushLog(`原生跳轉：${act.action} → ${project.pages.find((p) => p.id === nextPageId)?.name}`);
      } else {
        pushLog(`觸發原生動作：${act.action}`);
      }
      return;
    }
    if (act.type === 'custom_page') {
      if (project.pages.some((p) => p.id === act.pageId)) {
        setSceneStack((s) => [...s, act.pageId]);
        setFocusIdx(0);
        pushLog(`開啟自訂頁面：${project.pages.find((p) => p.id === act.pageId)?.name}`);
      }
      return;
    }
    if (act.type === 'common_event') {
      const ce = mzData.commonEvents.find((c) => c.id === act.commonEventId);
      pushLog(`呼叫公共事件：CE#${act.commonEventId} ${ce?.name || ''}`);
      return;
    }
    if (act.type === 'switch') {
      setSimSwitches((prev) => {
        const cur = Boolean(prev[act.switchId]);
        const next = act.operation === 'on' ? true : act.operation === 'off' ? false : !cur;
        pushLog(`開關 SW#${act.switchId} → ${next ? 'ON' : 'OFF'}`);
        return { ...prev, [act.switchId]: next };
      });
      return;
    }
    if (act.type === 'variable') {
      setSimVars((prev) => {
        const cur = prev[act.variableId] ?? 0;
        const next =
          act.operation === 'set' ? act.value : act.operation === 'add' ? cur + act.value : cur - act.value;
        pushLog(`變數 VAR#${act.variableId}：${cur} → ${next}`);
        return { ...prev, [act.variableId]: next };
      });
      return;
    }
    if (act.type === 'custom_js') {
      pushLog(`執行自訂 JS（模擬模式僅紀錄）：${act.code.slice(0, 40)}`);
    }
  };

  // 2D Spatial keyboard navigation inside simulator (Arrows / WASD / Enter / Esc)
  useEffect(() => {
    if (!simulatorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        e.preventDefault();
        if (sceneStack.length > 1) {
          setSceneStack((s) => s.slice(0, -1));
          setFocusIdx(0);
          pushLog('按下 Esc → 返回上一層');
        } else {
          setSimulatorOpen(false);
        }
        return;
      }
      if (isEditingField || visibleButtons.length === 0) return;

      let dir: SpatialDirection | null = null;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dir = 'up';
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dir = 'down';
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dir = 'left';
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dir = 'right';

      if (dir) {
        e.preventDefault();
        const safeIdx = Math.min(focusIdx, visibleButtons.length - 1);
        const currentBtn = visibleButtons[safeIdx] ?? visibleButtons[0];
        const navItems = visibleButtons
          .map((btn) => {
            const rect = pageRects.get(btn.id);
            return rect ? { id: btn.id, rect } : null;
          })
          .filter((item): item is { id: string; rect: { x: number; y: number; width: number; height: number } } => item !== null);
        const nextId = findSpatialNeighbor(navItems, currentBtn?.id ?? null, dir, {
          wrap: wrapNav,
        });
        if (nextId) {
          const nextIdx = visibleButtons.findIndex((b) => b.id === nextId);
          if (nextIdx >= 0) {
            setFocusIdx(nextIdx);
            const nextBtn = visibleButtons[nextIdx];
            if (nextBtn?.cursorSe) {
              pushLog(`🔊 Cursor SE: ${nextBtn.cursorSe}`);
            }
          }
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const btn = visibleButtons[Math.min(focusIdx, visibleButtons.length - 1)];
        if (btn) triggerNodeAction(btn);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulatorOpen, visibleButtons, focusIdx, sceneStack, pageRects, wrapNav]);

  if (!simulatorOpen) return null;

  const { width: canvasW, height: canvasH } = RESOLUTION_MAP[resolution];
  const scale = resolution === '1920x1080' ? 0.44 : resolution === '1280x720' ? 0.62 : 0.84;
  const focusedButtonId = visibleButtons[focusIdx]?.id ?? null;

  const resolveSimText = (node: UINode): string => {
    const actorIdx = (node.dataBinding.partyIndex ?? 1) - 1;
    const actor = mzData.actors[actorIdx] ?? mzData.actors[0];
    const currency = mzData.system?.currencyUnit ?? 'G';

    switch (node.dataBinding.source) {
      case 'actor_name':
        return actor ? `${actor.name} Lv.${actor.initialLevel}` : node.text || 'Actor';
      case 'actor_lv':
        return actor ? `Lv.${actor.initialLevel}` : 'Lv.1';
      case 'actor_class':
        return actor?.nickname || '勇者';
      case 'gold':
        return `${simGold.toLocaleString()} ${currency}`;
      case 'playtime':
        return '00:42:18';
      case 'map_name':
        return '王都廣場';
      case 'variable': {
        const vid = node.dataBinding.variableId ?? 1;
        const vName = mzData.system?.variables.find((v) => v.id === vid)?.name || `VAR#${vid}`;
        return `${vName}: ${simVars[vid] ?? 0}`;
      }
      default:
        return node.text || node.name;
    }
  };

  const renderSimNode = (node: UINode, isRoot: boolean): React.ReactNode => {
    if (!evalCond(node)) return null;
    const children = page.nodes
      .filter((n) => n.parentId === node.id)
      .sort((a, b) => a.zIndex - b.zIndex);

    const rect = isRoot ? computeNodeRect(node, resolution) : null;
    const isFocused = node.id === focusedButtonId;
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

    return (
      <div
        key={node.id}
        onClick={(e) => {
          if (node.type === 'button') {
            e.stopPropagation();
            const idx = visibleButtons.findIndex((b) => b.id === node.id);
            if (idx >= 0) setFocusIdx(idx);
            triggerNodeAction(node);
          }
        }}
        style={{
          ...(isRoot && rect
            ? { position: 'absolute', left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` }
            : { width: node.layout.width ? `${node.layout.width}px` : '100%', minHeight: `${node.layout.height}px`, maxWidth: '100%' }),
          zIndex: node.zIndex,
          backgroundColor: nineSliceUrl
            ? 'transparent'
            : isFocused
            ? node.style.selectedColor || '#4f46e5'
            : node.style.backgroundColor,
          opacity:
            node.style.opacity *
            evaluateEntranceFrame(
              node.style.entranceAnimation,
              computeAnimationProgress(animElapsedMs, node.style.entranceDurationMs)
            ).opacityMultiplier,
          transform: (() => {
            const f = evaluateEntranceFrame(
              node.style.entranceAnimation,
              computeAnimationProgress(animElapsedMs, node.style.entranceDurationMs)
            );
            return f.offsetX !== 0 || f.offsetY !== 0 || f.scale !== 1
              ? `translate(${f.offsetX}px, ${f.offsetY}px) scale(${f.scale})`
              : undefined;
          })(),
          ...(nineSliceUrl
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
                border:
                  node.style.borderStyle === 'none'
                    ? 'none'
                    : `${node.style.borderWidth}px solid ${isFocused ? '#ffffff' : node.style.borderColor}`,
                borderRadius: `${node.style.borderRadius}px`,
              }),
          color: textColor,
          fontSize: `${node.style.fontSize}px`,
          textAlign: node.style.textAlign,
          boxShadow: isFocused ? '0 0 12px rgba(129,140,248,0.85)' : undefined,
          ...flexStyles,
        }}
        className={`select-none transition ${node.type === 'button' ? 'cursor-pointer hover:brightness-125' : ''} ${
          isFocused && node.style.focusEffect === 'pulse'
            ? 'animate-pulse'
            : isFocused && node.style.focusEffect === 'lift'
            ? '-translate-y-1'
            : isFocused && node.style.focusEffect === 'scale'
            ? 'scale-105'
            : ''
        }`}
      >
        {node.type === 'text' && (
          <div className="w-full h-full flex items-center" style={{ justifyContent: node.style.textAlign === 'center' ? 'center' : node.style.textAlign === 'right' ? 'flex-end' : 'flex-start' }}>
            {resolveSimText(node)}
          </div>
        )}
        {node.type === 'button' && (() => {
          const btnImgUrl = resolveImageAssetUrl(
            isFocused ? node.hoverImagePath || node.imagePath : node.imagePath,
            mzData.imageAssets,
            mzData.windowSkinDataUrl
          );
          if (btnImgUrl) {
            return (
              <div className="relative w-full h-full flex items-center justify-center font-medium">
                <img
                  src={btnImgUrl}
                  alt={node.name}
                  draggable={false}
                  className="absolute inset-0 w-full h-full pointer-events-none select-none"
                  style={{ objectFit: node.style.imageFit ?? 'contain' }}
                />
                {node.showButtonText && (
                  <span className="relative z-10 drop-shadow">
                    {isFocused ? `▶ ${resolveSimText(node)}` : resolveSimText(node)}
                  </span>
                )}
              </div>
            );
          }
          return (
            <div className="w-full h-full flex items-center justify-center font-medium">
              {isFocused ? `▶ ${resolveSimText(node)}` : resolveSimText(node)}
            </div>
          );
        })()}
        {node.type === 'gauge' && (
          <div className="w-full h-full flex flex-col justify-center gap-0.5">
            <div className="flex justify-between text-[11px] font-bold leading-none">
              <span>{node.text || 'HP'}</span>
              <span>{Math.round(simHpRate * 10)} / 1000</span>
            </div>
            <div className="w-full h-2.5 rounded-sm bg-[#202040] overflow-hidden">
              <div
                className="h-full transition-all"
                style={{
                  width: `${simHpRate}%`,
                  background: `linear-gradient(90deg, ${node.style.gaugeColor1 || '#e08040'}, ${node.style.gaugeColor2 || '#f0c040'})`,
                }}
              />
            </div>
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
            <div className="w-full h-full flex items-center justify-center text-center px-2 text-[11px] text-slate-400 border border-dashed border-slate-600 rounded">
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
            <div className="w-full h-full flex items-center justify-center rounded bg-amber-500/15 border border-amber-400/40 text-[10px] font-mono text-amber-200">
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
            <div className="w-full h-full flex flex-col items-center justify-center text-center px-1 bg-teal-500/10 border border-dashed border-teal-400/50 rounded text-[10px] text-teal-200">
              <span className="font-semibold truncate max-w-full">
                {node.faceSource === 'static' ? fName : actor?.name || `Party #${partyIdx + 1}`}
              </span>
              <span className="text-[9px] text-teal-300/70">Face [{fIdx}]</span>
            </div>
          );
        })()}
        {node.type === 'list' && (
          <div className="w-full h-full space-y-1 text-xs">
            {(node.listSource === 'items'
              ? mzData.items.map((i) => `${i.name}  x3`)
              : node.listSource === 'skills'
              ? mzData.skills.map((s) => `${s.name}  MP ${s.mpCost}`)
              : ['選項 A', '選項 B', '選項 C']
            ).map((lbl, idx) => (
              <div key={idx} className={`px-2 py-1 rounded ${idx === 0 ? 'bg-indigo-500/35' : 'bg-white/5'}`}>
                {lbl}
              </div>
            ))}
          </div>
        )}
        {children.map((c) => renderSimNode(c, false))}
      </div>
    );
  };

  const rootNodes = page.nodes.filter((n) => n.parentId === null).sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-studio-panel border border-studio-border rounded-xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-4 py-2.5 border-b border-studio-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-bold text-slate-100">{t('simTitle')}</span>
            <span className="text-xs px-2 py-0.5 rounded bg-studio-bg border border-studio-border text-indigo-300">
              {t('simStackPrefix')}{sceneStack.map((id) => project.pages.find((p) => p.id === id)?.name ?? id).join(' › ')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAnimReplayKey((k) => k + 1)}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-xs text-indigo-200"
            >
              <Play className="w-3.5 h-3.5" />
              {t('simReplayAnim')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSceneStack(['page_title']);
                setFocusIdx(0);
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-studio-surface hover:bg-slate-700 text-xs text-slate-200"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('simBackToTitle')}
            </button>
            <button
              type="button"
              onClick={() => setSimulatorOpen(false)}
              className="p-1 text-slate-400 hover:text-white rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Interactive Stage */}
          <div className="flex-1 overflow-auto flex items-center justify-center p-5 bg-[#090c14]">
            <div
              style={{ width: `${Math.round(canvasW * scale)}px`, height: `${Math.round(canvasH * scale)}px` }}
              className="relative shrink-0 ring-2 ring-indigo-500/40 shadow-2xl"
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
                {rootNodes.map((n) => renderSimNode(n, true))}
              </div>
            </div>
          </div>

          {/* Live Mock State & Event Log Sidebar */}
          <div className="w-72 border-l border-studio-border bg-studio-panel p-3 flex flex-col gap-3 overflow-y-auto text-xs">
            <div className="space-y-2 pb-3 border-b border-studio-border">
              <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5" /> {t('simMockDataTitle')}
              </div>
              <label className="flex items-center justify-between bg-studio-bg px-2 py-1.5 rounded border border-studio-border/60">
                <span className="text-[11px] text-indigo-300">{t('simSpatialNavWrap')}</span>
                <input
                  type="checkbox"
                  checked={wrapNav}
                  onChange={(e) => setWrapNav(e.target.checked)}
                  className="accent-indigo-500"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">{t('simHpRate')}{simHpRate}%</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={simHpRate}
                  onChange={(e) => setSimHpRate(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">{t('simGold')}</span>
                <input
                  type="number"
                  value={simGold}
                  onChange={(e) => setSimGold(Number(e.target.value))}
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
                />
              </label>
              <div className="space-y-1">
                <span className="text-[11px] text-slate-400">{t('simSwitches')}</span>
                {[1, 2, 3].map((id) => (
                  <label key={id} className="flex items-center justify-between bg-studio-bg px-2 py-1 rounded">
                    <span className="truncate">
                      SW#{id} {mzData.system?.switches.find((s) => s.id === id)?.name || ''}
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(simSwitches[id])}
                      onChange={(e) => setSimSwitches((prev) => ({ ...prev, [id]: e.target.checked }))}
                      className="accent-indigo-500"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col min-h-0">
              <div className="font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
                <Terminal className="w-3.5 h-3.5 text-indigo-400" /> {t('simEventLog')}
              </div>
              <div className="flex-1 bg-studio-bg border border-studio-border rounded p-2 font-mono text-[11px] space-y-1 overflow-y-auto text-slate-300">
                {logs.map((line, i) => (
                  <div key={i} className={i === 0 ? 'text-emerald-300' : 'text-slate-400'}>
                    &gt; {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
