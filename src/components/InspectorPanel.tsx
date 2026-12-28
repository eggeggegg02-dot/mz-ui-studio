import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Sparkles, Trash2, Upload, UserCircle2, Volume2 } from 'lucide-react';
import { normalizeMzImagePath, resolveImageAssetUrl } from '../core/imageAssets';
import { MZ_SYSTEM_COLORS } from '../core/mzColors';
import type { TranslationKeys } from '../i18n';
import { useI18n } from '../i18n/useI18n';
import { useStudioStore } from '../store/useStudioStore';
import type {
  ActionBinding,
  AnchorPreset,
  BorderStyle,
  EntranceAnimationType,
  FocusEffectType,
  CompareOperator,
  DataBindingSource,
  FlexDirection,
  ImageFitMode,
  MZSceneTarget,
  NativeActionId,
  NativeWindowSlot,
  PositionMode,
  TextAlign,
} from '../types/schema';

const SCENE_NATIVE_SLOT_OPTIONS: Partial<
  Record<MZSceneTarget, Array<{ value: NativeWindowSlot; labelKey: TranslationKeys }>>
> = {
  Scene_Menu: [
    { value: 'menu_command', labelKey: 'nativeSlotMenuCmd' },
    { value: 'menu_gold', labelKey: 'nativeSlotMenuGold' },
    { value: 'menu_status', labelKey: 'nativeSlotMenuStatus' },
  ],
  Scene_Item: [
    { value: 'item_help', labelKey: 'nativeSlotItemHelp' },
    { value: 'item_category', labelKey: 'nativeSlotItemCategory' },
    { value: 'item_list', labelKey: 'nativeSlotItemList' },
  ],
  Scene_Skill: [
    { value: 'skill_help', labelKey: 'nativeSlotSkillHelp' },
    { value: 'skill_type', labelKey: 'nativeSlotSkillType' },
    { value: 'skill_status', labelKey: 'nativeSlotSkillStatus' },
    { value: 'skill_list', labelKey: 'nativeSlotSkillList' },
  ],
  Scene_Equip: [
    { value: 'equip_help', labelKey: 'nativeSlotEquipHelp' },
    { value: 'equip_status', labelKey: 'nativeSlotEquipStatus' },
    { value: 'equip_command', labelKey: 'nativeSlotEquipCommand' },
    { value: 'equip_slot', labelKey: 'nativeSlotEquipSlot' },
    { value: 'equip_item', labelKey: 'nativeSlotEquipItem' },
  ],
  Scene_Status: [
    { value: 'status_main', labelKey: 'nativeSlotStatusMain' },
    { value: 'status_params', labelKey: 'nativeSlotStatusParams' },
    { value: 'status_equip', labelKey: 'nativeSlotStatusEquip' },
    { value: 'status_profile', labelKey: 'nativeSlotStatusProfile' },
  ],
  Scene_Options: [{ value: 'options_list', labelKey: 'nativeSlotOptionsList' }],
  Scene_Save: [
    { value: 'save_help', labelKey: 'nativeSlotSaveHelp' },
    { value: 'save_list', labelKey: 'nativeSlotSaveList' },
  ],
  Scene_Load: [
    { value: 'load_help', labelKey: 'nativeSlotLoadHelp' },
    { value: 'load_list', labelKey: 'nativeSlotLoadList' },
  ],
  Scene_GameEnd: [{ value: 'gameend_command', labelKey: 'nativeSlotGameEndCommand' }],
};

const ANCHORS: { value: AnchorPreset; labelKey: TranslationKeys }[] = [
  { value: 'top-left', labelKey: 'anchorTopLeft' },
  { value: 'top-center', labelKey: 'anchorTopCenter' },
  { value: 'top-right', labelKey: 'anchorTopRight' },
  { value: 'center-left', labelKey: 'anchorCenterLeft' },
  { value: 'center', labelKey: 'anchorCenter' },
  { value: 'center-right', labelKey: 'anchorCenterRight' },
  { value: 'bottom-left', labelKey: 'anchorBottomLeft' },
  { value: 'bottom-center', labelKey: 'anchorBottomCenter' },
  { value: 'bottom-right', labelKey: 'anchorBottomRight' },
];

const NATIVE_ACTIONS: { value: NativeActionId; labelKey: TranslationKeys }[] = [
  { value: 'new_game', labelKey: 'nativeNewGame' },
  { value: 'continue', labelKey: 'nativeContinue' },
  { value: 'item', labelKey: 'nativeItem' },
  { value: 'skill', labelKey: 'nativeSkill' },
  { value: 'equip', labelKey: 'nativeEquip' },
  { value: 'status', labelKey: 'nativeStatus' },
  { value: 'formation', labelKey: 'nativeFormation' },
  { value: 'save', labelKey: 'nativeSave' },
  { value: 'load', labelKey: 'nativeLoad' },
  { value: 'options', labelKey: 'nativeOptions' },
  { value: 'pop_scene', labelKey: 'nativePopScene' },
  { value: 'goto_title', labelKey: 'nativeGotoTitle' },
  { value: 'shutdown', labelKey: 'nativeShutdown' },
];

const DATA_SOURCES: { value: DataBindingSource; labelKey: TranslationKeys }[] = [
  { value: 'static', labelKey: 'dsStatic' },
  { value: 'actor_name', labelKey: 'dsActorName' },
  { value: 'actor_lv', labelKey: 'dsActorLv' },
  { value: 'actor_class', labelKey: 'dsActorClass' },
  { value: 'actor_hp', labelKey: 'dsActorHp' },
  { value: 'actor_mp', labelKey: 'dsActorMp' },
  { value: 'actor_tp', labelKey: 'dsActorTp' },
  { value: 'gold', labelKey: 'dsGold' },
  { value: 'playtime', labelKey: 'dsPlaytime' },
  { value: 'map_name', labelKey: 'dsMapName' },
  { value: 'variable', labelKey: 'dsVariable' },
];

export const InspectorPanel: React.FC = () => {
  const { project, mzData, activePageId, selectedNodeId, updateNode, deleteNode, registerImageAsset } = useStudioStore();
  const { t } = useI18n();
  const imageUploadRef = useRef<HTMLInputElement>(null);
  const nineSliceUploadRef = useRef<HTMLInputElement>(null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [iconPickerPage, setIconPickerPage] = useState(0);
  const availableImages = Object.keys(mzData.imageAssets || {}).sort();
  const page = project.pages.find((p) => p.id === activePageId);
  const node = page?.nodes.find((n) => n.id === selectedNodeId);

  const handleLocalPngUpload = (
    file: File | undefined,
    target: 'imagePath' | 'nineSliceImage'
  ) => {
    if (!file || !node) return;
    const folder = target === 'nineSliceImage' ? 'img/system/' : 'img/pictures/';
    const parsed = normalizeMzImagePath(`${folder}${file.name}`);
    if (!parsed) return;
    const url = URL.createObjectURL(file);
    registerImageAsset(parsed.canonical, url);
    if (target === 'imagePath') {
      updateNode(node.id, (n) => ({ ...n, imagePath: parsed.canonical }));
    } else {
      updateNode(node.id, (n) => ({
        ...n,
        style: {
          ...n.style,
          nineSliceImage: parsed.canonical,
          nineSliceBorder: n.style.nineSliceBorder ?? 16,
        },
      }));
    }
  };

  if (!page || !node) {
    return (
      <aside className="w-80 bg-studio-panel border-l border-studio-border p-4 flex items-center justify-center text-xs text-slate-500 shrink-0">
        {t('inspectorEmpty')}
      </aside>
    );
  }

  const switches = mzData.system?.switches ?? [];
  const variables = mzData.system?.variables ?? [];
  const commonEvents = mzData.commonEvents;
  const containerCandidates = page.nodes.filter(
    (n) => n.id !== node.id && (n.type === 'window' || n.type === 'container')
  );

  const patchAction = (action: ActionBinding) => updateNode(node.id, (n) => ({ ...n, action }));

  return (
    <aside className="w-80 bg-studio-panel border-l border-studio-border flex flex-col shrink-0 overflow-hidden">
      <div className="px-3 py-2.5 border-b border-studio-border flex items-center justify-between">
        <div>
          <div className="text-xs font-bold text-slate-100">{t('inspectorHeader')}</div>
          <div className="text-[10px] font-mono text-slate-500">{node.id} · {node.type}</div>
        </div>
        <button
          type="button"
          onClick={() => deleteNode(node.id)}
          className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
          title={t('deleteThisNodeTitle')}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
        {/* 1. 架構與層級 */}
        <section className="space-y-2 pb-3 border-b border-studio-border/60">
          <h3 className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider">{t('sec1Hierarchy')}</h3>
          <div className="space-y-1.5">
            <label className="block">
              <span className="text-[11px] text-slate-400">{t('displayName')}</span>
              <input
                type="text"
                value={node.name}
                onChange={(e) => updateNode(node.id, (n) => ({ ...n, name: e.target.value }))}
                className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
              />
            </label>

            {(node.type === 'button' || node.type === 'text' || node.type === 'gauge') && (
              <label className="block">
                <span className="text-[11px] text-slate-400">{t('displayText')}</span>
                <input
                  type="text"
                  value={node.text ?? ''}
                  onChange={(e) => updateNode(node.id, (n) => ({ ...n, text: e.target.value }))}
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[11px] text-slate-400">{t('parentNode')}</span>
                <select
                  value={node.parentId ?? ''}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({ ...n, parentId: e.target.value || null }))
                  }
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
                >
                  <option value="">{t('pageRootOption')}</option>
                  {containerCandidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] text-slate-400">Z-Index</span>
                <input
                  type="number"
                  value={node.zIndex}
                  onChange={(e) => updateNode(node.id, (n) => ({ ...n, zIndex: Number(e.target.value) }))}
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
                />
              </label>
            </div>

            {SCENE_NATIVE_SLOT_OPTIONS[page.targetScene] &&
              (node.type === 'window' || node.type === 'list') && (
                <label className="block p-2 rounded bg-indigo-500/10 border border-indigo-500/30">
                  <span className="text-[11px] font-medium text-indigo-300 block">
                    {t('nativeSlotTitle')}
                  </span>
                  <select
                    value={node.nativeSlot ?? ''}
                    onChange={(e) =>
                      updateNode(node.id, (n) => ({
                        ...n,
                        nativeSlot: (e.target.value || undefined) as NativeWindowSlot | undefined,
                      }))
                    }
                    className="mt-1 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
                  >
                    <option value="">{t('nativeSlotNone')}</option>
                    {SCENE_NATIVE_SLOT_OPTIONS[page.targetScene]!.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {t(opt.labelKey)}
                      </option>
                    ))}
                  </select>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {t('nativeSlotHint')}
                  </span>
                </label>
              )}

            {/* Visible Condition */}
            <div className="p-2 rounded bg-studio-bg/70 border border-studio-border/60 space-y-1.5">
              <span className="text-[11px] text-slate-400 block">{t('visibleCondition')}</span>
              <select
                value={node.visibleCondition.type}
                onChange={(e) => {
                  const type = e.target.value as 'always' | 'switch' | 'variable';
                  updateNode(node.id, (n) => ({
                    ...n,
                    visibleCondition:
                      type === 'switch'
                        ? { type: 'switch', switchId: 1, switchValue: true }
                        : type === 'variable'
                        ? { type: 'variable', variableId: 1, operator: '>=', compareValue: 1 }
                        : { type: 'always' },
                  }));
                }}
                className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
              >
                <option value="always">{t('condAlways')}</option>
                <option value="switch">{t('condSwitch')}</option>
                <option value="variable">{t('condVariable')}</option>
              </select>

              {node.visibleCondition.type === 'switch' && (
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    value={node.visibleCondition.switchId ?? 1}
                    onChange={(e) =>
                      updateNode(node.id, (n) => ({
                        ...n,
                        visibleCondition: { ...n.visibleCondition, switchId: Number(e.target.value) },
                      }))
                    }
                    className="col-span-2 bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-slate-100"
                  >
                    {switches.map((sw) => (
                      <option key={sw.id} value={sw.id}>
                        #{String(sw.id).padStart(3, '0')} {sw.name || t('unnamed')}
                      </option>
                    ))}
                  </select>
                  <select
                    value={node.visibleCondition.switchValue ? 'on' : 'off'}
                    onChange={(e) =>
                      updateNode(node.id, (n) => ({
                        ...n,
                        visibleCondition: { ...n.visibleCondition, switchValue: e.target.value === 'on' },
                      }))
                    }
                    className="bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-slate-100"
                  >
                    <option value="on">ON</option>
                    <option value="off">OFF</option>
                  </select>
                </div>
              )}

              {node.visibleCondition.type === 'variable' && (
                <div className="space-y-1.5">
                  <select
                    value={node.visibleCondition.variableId ?? 1}
                    onChange={(e) =>
                      updateNode(node.id, (n) => ({
                        ...n,
                        visibleCondition: { ...n.visibleCondition, variableId: Number(e.target.value) },
                      }))
                    }
                    className="w-full bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-slate-100"
                  >
                    {variables.map((v) => (
                      <option key={v.id} value={v.id}>
                        #{String(v.id).padStart(3, '0')} {v.name || t('unnamed')}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={node.visibleCondition.operator ?? '>='}
                      onChange={(e) =>
                        updateNode(node.id, (n) => ({
                          ...n,
                          visibleCondition: {
                            ...n.visibleCondition,
                            operator: e.target.value as CompareOperator,
                          },
                        }))
                      }
                      className="bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-slate-100"
                    >
                      {(['==', '!=', '>', '>=', '<', '<='] as CompareOperator[]).map((op) => (
                        <option key={op} value={op}>{op}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={node.visibleCondition.compareValue ?? 0}
                      onChange={(e) =>
                        updateNode(node.id, (n) => ({
                          ...n,
                          visibleCondition: { ...n.visibleCondition, compareValue: Number(e.target.value) },
                        }))
                      }
                      className="bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. 位置與大小 */}
        <section className="space-y-2 pb-3 border-b border-studio-border/60">
          <h3 className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider">{t('sec2Layout')}</h3>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] text-slate-400">{t('positionMode')}</span>
              <select
                value={node.layout.mode}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    layout: { ...n.layout, mode: e.target.value as PositionMode },
                  }))
                }
                className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
              >
                <option value="absolute">{t('posAbsolute')}</option>
                <option value="anchor">{t('posAnchor')}</option>
                <option value="percent">{t('posPercent')}</option>
              </select>
            </label>

            {node.layout.mode === 'anchor' && (
              <label className="block">
                <span className="text-[11px] text-slate-400">{t('anchorAlign')}</span>
                <select
                  value={node.layout.anchor}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      layout: { ...n.layout, anchor: e.target.value as AnchorPreset },
                    }))
                  }
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
                >
                  {ANCHORS.map((a) => (
                    <option key={a.value} value={a.value}>{t(a.labelKey)}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {(['x', 'y', 'width', 'height'] as const).map((field) => (
              <label key={field} className="block">
                <span className="text-[10px] uppercase text-slate-400">{field === 'width' ? 'W' : field === 'height' ? 'H' : field.toUpperCase()}</span>
                <input
                  type="number"
                  value={node.layout[field]}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      layout: { ...n.layout, [field]: Number(e.target.value) },
                    }))
                  }
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100"
                />
              </label>
            ))}
          </div>

          {(node.type === 'window' || node.type === 'container') && (
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <label className="block">
                <span className="text-[10px] text-slate-400">{t('flexLayout')}</span>
                <select
                  value={node.layout.flexDirection}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      layout: { ...n.layout, flexDirection: e.target.value as FlexDirection },
                    }))
                  }
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100"
                >
                  <option value="none">{t('flexNone')}</option>
                  <option value="column">{t('flexColumn')}</option>
                  <option value="row">{t('flexRow')}</option>
                  <option value="grid">{t('flexGrid')}</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">Padding</span>
                <input
                  type="number"
                  value={node.layout.padding}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      layout: { ...n.layout, padding: Number(e.target.value) },
                    }))
                  }
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">Gap</span>
                <input
                  type="number"
                  value={node.layout.gap}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      layout: { ...n.layout, gap: Number(e.target.value) },
                    }))
                  }
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100"
                />
              </label>
            </div>
          )}
        </section>

        {/* 3. 外觀與文字顏色 */}
        <section className="space-y-2 pb-3 border-b border-studio-border/60">
          <h3 className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider">{t('sec3Appearance')}</h3>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] text-slate-400">{t('borderStyle')}</span>
              <select
                value={node.style.borderStyle}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    style: {
                      ...n.style,
                      borderStyle: e.target.value as BorderStyle,
                      nineSliceBorder:
                        e.target.value === 'nine-slice' ? n.style.nineSliceBorder ?? 16 : n.style.nineSliceBorder,
                    },
                  }))
                }
                className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
              >
                <option value="windowskin">{t('borderWindowskin')}</option>
                <option value="nine-slice">{t('borderNineSlice')}</option>
                <option value="rounded-solid">{t('borderRounded')}</option>
                <option value="none">{t('borderNone')}</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-slate-400">{t('opacityLabel')} ({Math.round(node.style.opacity * 100)}%)</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={node.style.opacity}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    style: { ...n.style, opacity: Number(e.target.value) },
                  }))
                }
                className="mt-1.5 w-full accent-indigo-500"
              />
            </label>
          </div>

          <datalist id="mzui-image-assets">
            {availableImages.map((imgPath) => (
              <option key={imgPath} value={imgPath} />
            ))}
          </datalist>

          {node.style.borderStyle === 'nine-slice' && (
            <div className="p-2 rounded bg-indigo-500/10 border border-indigo-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-indigo-300 flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5" />
                  {t('nineSliceImageLabel')}
                </span>
                <button
                  type="button"
                  onClick={() => nineSliceUploadRef.current?.click()}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-600/80 hover:bg-indigo-500 text-[10px] text-white"
                >
                  <Upload className="w-3 h-3" />
                  {t('uploadLocalPngBtn')}
                </button>
                <input
                  ref={nineSliceUploadRef}
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    handleLocalPngUpload(e.target.files?.[0], 'nineSliceImage');
                    e.target.value = '';
                  }}
                />
              </div>
              <input
                type="text"
                list="mzui-image-assets"
                value={node.style.nineSliceImage ?? ''}
                placeholder="img/system/Window.png"
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    style: { ...n.style, nineSliceImage: e.target.value },
                  }))
                }
                className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100 font-mono text-[11px]"
              />
              <label className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">{t('nineSliceBorderLabel')}</span>
                <input
                  type="number"
                  min={0}
                  max={128}
                  value={node.style.nineSliceBorder ?? 16}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      style: { ...n.style, nineSliceBorder: Math.max(0, Number(e.target.value) || 0) },
                    }))
                  }
                  className="w-20 bg-studio-bg border border-studio-border rounded px-2 py-0.5 text-slate-100 text-right"
                />
              </label>
              <p className="text-[10px] text-slate-400 leading-snug">{t('nineSliceHint')}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] text-slate-400">{t('entranceAnimLabel')}</span>
              <select
                value={node.style.entranceAnimation ?? 'none'}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    style: {
                      ...n.style,
                      entranceAnimation: e.target.value as EntranceAnimationType,
                      entranceDurationMs: n.style.entranceDurationMs ?? 220,
                    },
                  }))
                }
                className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
              >
                <option value="none">{t('animNone')}</option>
                <option value="fade">{t('animFade')}</option>
                <option value="slide-up">{t('animSlideUp')}</option>
                <option value="slide-down">{t('animSlideDown')}</option>
                <option value="slide-left">{t('animSlideLeft')}</option>
                <option value="slide-right">{t('animSlideRight')}</option>
                <option value="pop">{t('animPop')}</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-slate-400">{t('entranceAnimDuration')}</span>
              <input
                type="number"
                min={50}
                max={1500}
                step={20}
                disabled={(node.style.entranceAnimation ?? 'none') === 'none'}
                value={node.style.entranceDurationMs ?? 220}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    style: {
                      ...n.style,
                      entranceDurationMs: Math.max(50, Math.min(1500, Number(e.target.value) || 220)),
                    },
                  }))
                }
                className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100 disabled:opacity-40"
              />
            </label>
          </div>

          {node.type === 'button' && (
            <div className="p-2 rounded bg-indigo-500/10 border border-indigo-500/30 space-y-2">
              <label className="block">
                <span className="text-[11px] font-medium text-indigo-300">{t('focusEffectLabel')}</span>
                <select
                  value={node.style.focusEffect ?? 'none'}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      style: { ...n.style, focusEffect: e.target.value as FocusEffectType },
                    }))
                  }
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
                >
                  <option value="none">{t('focusNone')}</option>
                  <option value="pulse">{t('focusPulse')}</option>
                  <option value="lift">{t('focusLift')}</option>
                  <option value="scale">{t('focusScale')}</option>
                </select>
              </label>

              <div className="pt-1 border-t border-indigo-500/20 space-y-1.5">
                <span className="text-[11px] font-medium text-indigo-300 flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5" />
                  {t('customSeTitle')}
                </span>
                <datalist id="mzui-se-list">
                  {mzData.seList.map((se) => (
                    <option key={se} value={se} />
                  ))}
                </datalist>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="block">
                    <span className="text-[10px] text-slate-400">{t('okSeLabel')}</span>
                    <input
                      type="text"
                      list="mzui-se-list"
                      value={node.okSe ?? ''}
                      placeholder={t('seDefaultPlaceholder')}
                      onChange={(e) =>
                        updateNode(node.id, (n) => ({ ...n, okSe: e.target.value || undefined }))
                      }
                      className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100 font-mono text-[11px]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">{t('cursorSeLabel')}</span>
                    <input
                      type="text"
                      list="mzui-se-list"
                      value={node.cursorSe ?? ''}
                      placeholder={t('seDefaultPlaceholder')}
                      onChange={(e) =>
                        updateNode(node.id, (n) => ({ ...n, cursorSe: e.target.value || undefined }))
                      }
                      className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100 font-mono text-[11px]"
                    />
                  </label>
                </div>
              </div>

              <div className="pt-1.5 border-t border-indigo-500/20 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-emerald-300 flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5" />
                    {t('picBtnTitle')}
                  </span>
                  <button
                    type="button"
                    onClick={() => imageUploadRef.current?.click()}
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600/80 hover:bg-emerald-500 text-[10px] text-white"
                  >
                    <Upload className="w-3 h-3" />
                    {t('uploadLocalPngBtn')}
                  </button>
                  <input
                    ref={imageUploadRef}
                    type="file"
                    accept="image/png,image/svg+xml,image/webp,image/jpeg"
                    className="hidden"
                    onChange={(e) => {
                      handleLocalPngUpload(e.target.files?.[0], 'imagePath');
                      e.target.value = '';
                    }}
                  />
                </div>
                <input
                  type="text"
                  list="mzui-image-assets"
                  value={node.imagePath ?? ''}
                  placeholder={t('picBtnNormalPlaceholder')}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({ ...n, imagePath: e.target.value || undefined }))
                  }
                  className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100 font-mono text-[11px]"
                />
                <input
                  type="text"
                  list="mzui-image-assets"
                  value={node.hoverImagePath ?? ''}
                  placeholder={t('picBtnHoverPlaceholder')}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({ ...n, hoverImagePath: e.target.value || undefined }))
                  }
                  className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100 font-mono text-[11px]"
                />
                <input
                  type="text"
                  list="mzui-image-assets"
                  value={node.disabledImagePath ?? ''}
                  placeholder={t('picBtnDisabledPlaceholder')}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({ ...n, disabledImagePath: e.target.value || undefined }))
                  }
                  className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100 font-mono text-[11px]"
                />
                <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={Boolean(node.showButtonText)}
                    onChange={(e) =>
                      updateNode(node.id, (n) => ({ ...n, showButtonText: e.target.checked }))
                    }
                    className="accent-emerald-500"
                  />
                  <span>{t('picBtnShowText')}</span>
                </label>
              </div>
            </div>
          )}

          {node.type === 'icon' && (() => {
            const iconSetUrl = resolveImageAssetUrl('img/system/IconSet.png', mzData.imageAssets, null);
            const pageStart = iconPickerPage * 64;
            return (
              <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-amber-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    {t('iconIndexLabel')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIconPickerOpen((o) => !o)}
                    className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-[10px] text-amber-200 border border-amber-500/30"
                  >
                    {t('iconPickerToggle')}
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  max={2048}
                  value={node.iconIndex ?? 0}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      iconIndex: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100 font-mono text-[11px]"
                />
                {iconPickerOpen && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>#{pageStart} – #{pageStart + 63}</span>
                      <div className="flex gap-1">
                        {[0, 1, 2, 3, 4].map((pg) => (
                          <button
                            key={pg}
                            type="button"
                            onClick={() => setIconPickerPage(pg)}
                            className={`px-1.5 py-0.5 rounded ${
                              iconPickerPage === pg
                                ? 'bg-amber-500 text-slate-950 font-bold'
                                : 'bg-studio-bg text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {pg + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-8 gap-1 p-1.5 rounded bg-studio-bg border border-studio-border max-h-44 overflow-y-auto">
                      {Array.from({ length: 64 }, (_, i) => {
                        const idx = pageStart + i;
                        const col = idx % 16;
                        const row = Math.floor(idx / 16);
                        const active = (node.iconIndex ?? 0) === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            title={`Icon #${idx}`}
                            onClick={() => updateNode(node.id, (n) => ({ ...n, iconIndex: idx }))}
                            className={`w-6 h-6 rounded-sm flex items-center justify-center text-[9px] font-mono border transition ${
                              active
                                ? 'border-amber-300 ring-1 ring-amber-400 bg-amber-500/20'
                                : 'border-slate-700 hover:border-slate-500 bg-slate-900/60 text-slate-400'
                            }`}
                            style={
                              iconSetUrl
                                ? {
                                    backgroundImage: `url("${iconSetUrl}")`,
                                    backgroundSize: `${24 * 16}px auto`,
                                    backgroundPosition: `-${col * 24}px -${row * 24}px`,
                                    backgroundRepeat: 'no-repeat',
                                    imageRendering: 'pixelated',
                                  }
                                : undefined
                            }
                          >
                            {!iconSetUrl && idx}
                          </button>
                        );
                      })}
                    </div>
                    {!iconSetUrl && (
                      <p className="text-[10px] text-slate-400">{t('iconPickerHint')}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {node.type === 'face' && (
            <div className="p-2 rounded bg-teal-500/10 border border-teal-500/30 space-y-2">
              <span className="text-[11px] font-medium text-teal-300 flex items-center gap-1">
                <UserCircle2 className="w-3.5 h-3.5" />
                {t('faceSourceLabel')}
              </span>
              <select
                value={node.faceSource ?? 'party'}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    faceSource: e.target.value as 'party' | 'static',
                  }))
                }
                className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
              >
                <option value="party">{t('faceSourceParty')}</option>
                <option value="static">{t('faceSourceStatic')}</option>
              </select>

              {(node.faceSource ?? 'party') === 'party' ? (
                <label className="block">
                  <span className="text-[10px] text-slate-400">{t('partyIndexLabel')}</span>
                  <input
                    type="number"
                    min={1}
                    max={4}
                    value={node.dataBinding.partyIndex ?? 1}
                    onChange={(e) =>
                      updateNode(node.id, (n) => ({
                        ...n,
                        dataBinding: {
                          ...n.dataBinding,
                          partyIndex: Math.max(1, Math.min(4, Number(e.target.value) || 1)),
                        },
                      }))
                    }
                    className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
                  />
                </label>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  <label className="col-span-2 block">
                    <span className="text-[10px] text-slate-400">{t('faceNameLabel')}</span>
                    <input
                      type="text"
                      value={node.faceName ?? 'Actor1'}
                      onChange={(e) =>
                        updateNode(node.id, (n) => ({ ...n, faceName: e.target.value }))
                      }
                      className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100 font-mono text-[11px]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">{t('faceIndexLabel')}</span>
                    <input
                      type="number"
                      min={0}
                      max={7}
                      value={node.faceIndex ?? 0}
                      onChange={(e) =>
                        updateNode(node.id, (n) => ({
                          ...n,
                          faceIndex: Math.max(0, Math.min(7, Number(e.target.value) || 0)),
                        }))
                      }
                      className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {node.type === 'image' && (
            <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-emerald-300 flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5" />
                  {t('imageAssetLabel')}
                </span>
                <button
                  type="button"
                  onClick={() => imageUploadRef.current?.click()}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600/80 hover:bg-emerald-500 text-[10px] text-white"
                >
                  <Upload className="w-3 h-3" />
                  {t('uploadLocalPngBtn')}
                </button>
                <input
                  ref={imageUploadRef}
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    handleLocalPngUpload(e.target.files?.[0], 'imagePath');
                    e.target.value = '';
                  }}
                />
              </div>
              <input
                type="text"
                list="mzui-image-assets"
                value={node.imagePath ?? ''}
                placeholder={t('imagePathPlaceholder')}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({ ...n, imagePath: e.target.value }))
                }
                className="w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100 font-mono text-[11px]"
              />
              <label className="block">
                <span className="text-[11px] text-slate-400">{t('imageFitLabel')}</span>
                <select
                  value={node.style.imageFit ?? 'contain'}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      style: { ...n.style, imageFit: e.target.value as ImageFitMode },
                    }))
                  }
                  className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-2 py-1 text-slate-100"
                >
                  <option value="contain">{t('fitContain')}</option>
                  <option value="cover">{t('fitCover')}</option>
                  <option value="fill">{t('fitFill')}</option>
                </select>
              </label>
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5">
            <label className="block">
              <span className="text-[10px] text-slate-400">{t('bgColor')}</span>
              <input
                type="text"
                value={node.style.backgroundColor}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    style: { ...n.style, backgroundColor: e.target.value },
                  }))
                }
                className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100 font-mono text-[11px]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-slate-400">{t('fontSizeLabel')}</span>
              <input
                type="number"
                value={node.style.fontSize}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    style: { ...n.style, fontSize: Number(e.target.value) },
                  }))
                }
                className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-slate-400">{t('textAlignLabel')}</span>
              <select
                value={node.style.textAlign}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    style: { ...n.style, textAlign: e.target.value as TextAlign },
                  }))
                }
                className="mt-0.5 w-full bg-studio-bg border border-studio-border rounded px-1.5 py-1 text-slate-100"
              >
                <option value="left">{t('alignLeft')}</option>
                <option value="center">{t('alignCenter')}</option>
                <option value="right">{t('alignRight')}</option>
              </select>
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-slate-400">{t('textColorLabel')}</span>
              <input
                type="text"
                value={node.style.textColor}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({ ...n, style: { ...n.style, textColor: e.target.value } }))
                }
                className="w-24 bg-studio-bg border border-studio-border rounded px-1.5 py-0.5 font-mono text-[11px] text-slate-100"
              />
            </div>
            <div className="grid grid-cols-8 gap-1 p-1.5 rounded bg-studio-bg border border-studio-border">
              {MZ_SYSTEM_COLORS.map((hex, idx) => {
                const code = `\\C[${idx}]`;
                const active = node.style.textColor === code;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => updateNode(node.id, (n) => ({ ...n, style: { ...n.style, textColor: code } }))}
                    style={{ backgroundColor: hex }}
                    title={`${code} (${hex})`}
                    className={`h-4 rounded-sm border ${
                      active ? 'border-white ring-1 ring-indigo-400 scale-110' : 'border-black/40'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. 功能動作與動態資料綁定 */}
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider">{t('sec4Actions')}</h3>

          {/* Action Binding */}
          <div className="p-2 rounded bg-studio-bg/70 border border-studio-border/60 space-y-2">
            <span className="text-[11px] text-slate-400 block">{t('clickActionLabel')}</span>
            <select
              value={node.action.type}
              onChange={(e) => {
                const actType = e.target.value as ActionBinding['type'];
                if (actType === 'none') patchAction({ type: 'none' });
                else if (actType === 'native_scene') patchAction({ type: 'native_scene', action: 'item' });
                else if (actType === 'custom_page')
                  patchAction({ type: 'custom_page', pageId: project.pages[0].id });
                else if (actType === 'common_event')
                  patchAction({ type: 'common_event', commonEventId: commonEvents[0]?.id ?? 1 });
                else if (actType === 'switch')
                  patchAction({ type: 'switch', switchId: 1, operation: 'toggle' });
                else if (actType === 'variable')
                  patchAction({ type: 'variable', variableId: 1, operation: 'add', value: 1 });
                else if (actType === 'custom_js') patchAction({ type: 'custom_js', code: '' });
              }}
              className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
            >
              <option value="none">{t('actNone')}</option>
              <option value="native_scene">{t('actNativeScene')}</option>
              <option value="custom_page">{t('actCustomPage')}</option>
              <option value="common_event">{t('actCommonEvent')}</option>
              <option value="switch">{t('actSwitch')}</option>
              <option value="variable">{t('actVariable')}</option>
              <option value="custom_js">{t('actCustomJs')}</option>
            </select>

            {node.action.type === 'native_scene' && (
              <select
                value={node.action.action}
                onChange={(e) =>
                  patchAction({ type: 'native_scene', action: e.target.value as NativeActionId })
                }
                className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
              >
                {NATIVE_ACTIONS.map((a) => (
                  <option key={a.value} value={a.value}>{t(a.labelKey)}</option>
                ))}
              </select>
            )}

            {node.action.type === 'custom_page' && (
              <select
                value={node.action.pageId}
                onChange={(e) => patchAction({ type: 'custom_page', pageId: e.target.value })}
                className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
              >
                {project.pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.targetScene})
                  </option>
                ))}
              </select>
            )}

            {node.action.type === 'common_event' && (
              <select
                value={node.action.commonEventId}
                onChange={(e) =>
                  patchAction({ type: 'common_event', commonEventId: Number(e.target.value) })
                }
                className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
              >
                {commonEvents.map((ce) => (
                  <option key={ce.id} value={ce.id}>
                    CE#{String(ce.id).padStart(3, '0')} {ce.name || t('unnamedEvent')}
                  </option>
                ))}
              </select>
            )}

            {node.action.type === 'switch' && (
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={node.action.switchId}
                  onChange={(e) =>
                    patchAction({
                      type: 'switch',
                      switchId: Number(e.target.value),
                      operation: node.action.type === 'switch' ? node.action.operation : 'toggle',
                    })
                  }
                  className="col-span-2 bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-slate-100"
                >
                  {switches.map((sw) => (
                    <option key={sw.id} value={sw.id}>
                      #{String(sw.id).padStart(3, '0')} {sw.name || t('unnamed')}
                    </option>
                  ))}
                </select>
                <select
                  value={node.action.operation}
                  onChange={(e) =>
                    patchAction({
                      type: 'switch',
                      switchId: node.action.type === 'switch' ? node.action.switchId : 1,
                      operation: e.target.value as 'on' | 'off' | 'toggle',
                    })
                  }
                  className="bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-slate-100"
                >
                  <option value="on">ON</option>
                  <option value="off">OFF</option>
                  <option value="toggle">Toggle</option>
                </select>
              </div>
            )}

            {node.action.type === 'variable' && (
              <div className="space-y-1.5">
                <select
                  value={node.action.variableId}
                  onChange={(e) =>
                    patchAction({
                      type: 'variable',
                      variableId: Number(e.target.value),
                      operation: node.action.type === 'variable' ? node.action.operation : 'add',
                      value: node.action.type === 'variable' ? node.action.value : 1,
                    })
                  }
                  className="w-full bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-slate-100"
                >
                  {variables.map((v) => (
                    <option key={v.id} value={v.id}>
                      #{String(v.id).padStart(3, '0')} {v.name || t('unnamed')}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={node.action.operation}
                    onChange={(e) =>
                      patchAction({
                        type: 'variable',
                        variableId: node.action.type === 'variable' ? node.action.variableId : 1,
                        operation: e.target.value as 'set' | 'add' | 'sub',
                        value: node.action.type === 'variable' ? node.action.value : 1,
                      })
                    }
                    className="bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-slate-100"
                  >
                    <option value="set">{t('varSet')}</option>
                    <option value="add">{t('varAdd')}</option>
                    <option value="sub">{t('varSub')}</option>
                  </select>
                  <input
                    type="number"
                    value={node.action.value}
                    onChange={(e) =>
                      patchAction({
                        type: 'variable',
                        variableId: node.action.type === 'variable' ? node.action.variableId : 1,
                        operation: node.action.type === 'variable' ? node.action.operation : 'add',
                        value: Number(e.target.value),
                      })
                    }
                    className="bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
                  />
                </div>
              </div>
            )}

            {node.action.type === 'custom_js' && (
              <textarea
                rows={3}
                value={node.action.code}
                onChange={(e) => patchAction({ type: 'custom_js', code: e.target.value })}
                placeholder={t('customJsPlaceholder')}
                className="w-full bg-studio-surface border border-studio-border rounded p-1.5 font-mono text-[11px] text-slate-100"
              />
            )}
          </div>

          {/* Dynamic Data Binding */}
          <div className="p-2 rounded bg-studio-bg/70 border border-studio-border/60 space-y-2">
            <span className="text-[11px] text-slate-400 block">{t('dataBindingLabel')}</span>
            <select
              value={node.dataBinding.source}
              onChange={(e) =>
                updateNode(node.id, (n) => ({
                  ...n,
                  dataBinding: {
                    ...n.dataBinding,
                    source: e.target.value as DataBindingSource,
                  },
                }))
              }
              className="w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
            >
              {DATA_SOURCES.map((ds) => (
                <option key={ds.value} value={ds.value}>{t(ds.labelKey)}</option>
              ))}
            </select>

            {node.dataBinding.source.startsWith('actor_') && (
              <label className="block">
                <span className="text-[10px] text-slate-400">{t('partyIndexLabel')}</span>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={node.dataBinding.partyIndex ?? 1}
                  onChange={(e) =>
                    updateNode(node.id, (n) => ({
                      ...n,
                      dataBinding: { ...n.dataBinding, partyIndex: Number(e.target.value) },
                    }))
                  }
                  className="mt-0.5 w-full bg-studio-surface border border-studio-border rounded px-2 py-1 text-slate-100"
                />
              </label>
            )}

            {node.dataBinding.source === 'variable' && (
              <select
                value={node.dataBinding.variableId ?? 1}
                onChange={(e) =>
                  updateNode(node.id, (n) => ({
                    ...n,
                    dataBinding: { ...n.dataBinding, variableId: Number(e.target.value) },
                  }))
                }
                className="w-full bg-studio-surface border border-studio-border rounded px-1.5 py-1 text-slate-100"
              >
                {variables.map((v) => (
                  <option key={v.id} value={v.id}>
                    #{String(v.id).padStart(3, '0')} {v.name || t('unnamed')}
                  </option>
                ))}
              </select>
            )}
          </div>
        </section>
      </div>
    </aside>
  );
};
