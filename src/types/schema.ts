export type ResolutionPreset = '816x624' | '1280x720' | '1920x1080';

export const RESOLUTION_MAP: Record<ResolutionPreset, { width: number; height: number; label: string }> = {
  '816x624': { width: 816, height: 624, label: '816 × 624 (MZ 預設)' },
  '1280x720': { width: 1280, height: 720, label: '1280 × 720 (HD 720p)' },
  '1920x1080': { width: 1920, height: 1080, label: '1920 × 1080 (Full HD)' },
};

export type UIModuleGroup = 'title' | 'hud' | 'menu' | 'system';

export type MZSceneTarget =
  | 'Scene_Title'
  | 'Scene_Map'
  | 'Scene_Menu'
  | 'Scene_Status'
  | 'Scene_Equip'
  | 'Scene_Item'
  | 'Scene_Skill'
  | 'Scene_Options'
  | 'Scene_Save'
  | 'Scene_Load'
  | 'Scene_GameEnd'
  | 'Custom_Overlay';

export type UINodeType =
  | 'container'
  | 'window'
  | 'button'
  | 'text'
  | 'image'
  | 'icon'
  | 'face'
  | 'gauge'
  | 'list';

export type AnchorPreset =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export type PositionMode = 'absolute' | 'anchor' | 'percent';

export type FlexDirection = 'none' | 'row' | 'column' | 'grid';

export type BorderStyle = 'windowskin' | 'nine-slice' | 'rounded-solid' | 'none';

export type ImageFitMode = 'contain' | 'cover' | 'fill';

export type EntranceAnimationType =
  | 'none'
  | 'fade'
  | 'slide-up'
  | 'slide-down'
  | 'slide-left'
  | 'slide-right'
  | 'pop';

export type FocusEffectType = 'none' | 'pulse' | 'lift' | 'scale';

export type TextAlign = 'left' | 'center' | 'right';

export type CompareOperator = '==' | '!=' | '>' | '>=' | '<' | '<=';

export interface VisibleCondition {
  type: 'always' | 'switch' | 'variable';
  switchId?: number;
  switchValue?: boolean;
  variableId?: number;
  operator?: CompareOperator;
  compareValue?: number;
}

export interface NodeLayout {
  mode: PositionMode;
  anchor: AnchorPreset;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Percentage values (0-100) used when mode === 'percent' */
  xPct?: number;
  yPct?: number;
  wPct?: number;
  hPct?: number;
  flexDirection: FlexDirection;
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between';
  alignItems?: 'flex-start' | 'center' | 'flex-end' | 'stretch';
  gridColumns?: number;
  padding: number;
  gap: number;
}

export interface NodeStyle {
  backgroundColor: string;
  opacity: number; // 0 to 1
  borderStyle: BorderStyle;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  fontSize: number;
  textAlign: TextAlign;
  /** Supports hex (#ffffff) or MZ system color code (\C[0] - \C[31]) */
  textColor: string;
  textOutlineColor: string;
  textShadow: boolean;
  hoverColor: string;
  selectedColor: string;
  gaugeColor1?: string;
  gaugeColor2?: string;
  /** Optional MZ image path for 9-slice borderStyle (e.g. 'img/system/Window.png' or 'img/pictures/frame.png') */
  nineSliceImage?: string;
  /** Uniform 9-slice corner/edge inset in pixels (default 16) */
  nineSliceBorder?: number;
  /** Scaling mode for image nodes ('contain' | 'cover' | 'fill') */
  imageFit?: ImageFitMode;
  /** Optional entrance animation played when the page/layer opens */
  entranceAnimation?: EntranceAnimationType;
  /** Entrance animation duration in milliseconds (50-1500, default 220) */
  entranceDurationMs?: number;
  /** Optional micro-effect when a button is focused in Simulator / MZ Runtime */
  focusEffect?: FocusEffectType;
}

export type NativeActionId =
  | 'new_game'
  | 'continue'
  | 'item'
  | 'skill'
  | 'equip'
  | 'status'
  | 'formation'
  | 'save'
  | 'load'
  | 'options'
  | 'pop_scene'
  | 'goto_title'
  | 'shutdown';

export type ActionBinding =
  | { type: 'none' }
  | { type: 'native_scene'; action: NativeActionId }
  | { type: 'custom_page'; pageId: string }
  | { type: 'common_event'; commonEventId: number }
  | { type: 'switch'; switchId: number; operation: 'on' | 'off' | 'toggle' }
  | { type: 'variable'; variableId: number; operation: 'set' | 'add' | 'sub'; value: number }
  | { type: 'custom_js'; code: string };

export type DataBindingSource =
  | 'static'
  | 'actor_hp'
  | 'actor_mp'
  | 'actor_tp'
  | 'actor_lv'
  | 'actor_name'
  | 'actor_class'
  | 'gold'
  | 'playtime'
  | 'map_name'
  | 'variable';

export interface DataBinding {
  source: DataBindingSource;
  /** 1-based party slot index (1 = leader) */
  partyIndex?: number;
  variableId?: number;
  maxVariableId?: number;
  format?: string;
}

export type NativeWindowSlot =
  | 'menu_command'
  | 'menu_gold'
  | 'menu_status'
  | 'item_help'
  | 'item_category'
  | 'item_list'
  | 'skill_help'
  | 'skill_type'
  | 'skill_status'
  | 'skill_list'
  | 'equip_help'
  | 'equip_status'
  | 'equip_command'
  | 'equip_slot'
  | 'equip_item'
  | 'status_profile'
  | 'status_main'
  | 'status_params'
  | 'status_equip'
  | 'options_list'
  | 'save_help'
  | 'save_list'
  | 'load_help'
  | 'load_list'
  | 'gameend_command';

export interface UINode {
  id: string;
  name: string;
  type: UINodeType;
  parentId: string | null;
  zIndex: number;
  /** Optional binding to a native RPG Maker MZ window (Native-First positioning mode) */
  nativeSlot?: NativeWindowSlot;
  visibleCondition: VisibleCondition;
  layout: NodeLayout;
  style: NodeStyle;
  text?: string;
  imagePath?: string;
  /** Optional picture shown when a button is hovered/focused */
  hoverImagePath?: string;
  /** Optional picture shown when a button is disabled (e.g. Continue with no save data) */
  disabledImagePath?: string;
  /** When a button uses imagePath, draw text overlay on top (default false = pure picture button) */
  showButtonText?: boolean;
  /** 0-based index into img/system/IconSet.png (16 cols, 32x32 tiles) for type === 'icon' */
  iconIndex?: number;
  /** Dynamic party face or static face sheet for type === 'face' */
  faceSource?: 'party' | 'static';
  /** Face sheet basename without extension (e.g. 'Actor1') when faceSource === 'static' */
  faceName?: string;
  /** 0..7 slot index in 4x2 144x144 face sheet when faceSource === 'static' */
  faceIndex?: number;
  /** Optional custom SE basename (audio/se/) played when button is confirmed */
  okSe?: string;
  /** Optional custom SE basename (audio/se/) played when cursor focuses this button */
  cursorSe?: string;
  /** Optional SE volume (0-100, default 90) */
  seVolume?: number;
  /** Optional SE pitch (50-150, default 100) */
  sePitch?: number;
  /** Editor-only: lock node against accidental drag/resize/delete on canvas */
  locked?: boolean;
  /** Editor-only: hide node on editor canvas without affecting exported MZ runtime */
  editorHidden?: boolean;
  action: ActionBinding;
  dataBinding: DataBinding;
  /** Optional list preview items or metadata for list nodes */
  listSource?: 'menu_commands' | 'items' | 'skills' | 'equips' | 'save_slots' | 'options' | 'custom';
}

export interface UIPage {
  id: string;
  name: string;
  moduleGroup: UIModuleGroup;
  targetScene: MZSceneTarget;
  isBuiltIn: boolean;
  isPopup?: boolean;
  description?: string;
  nodes: UINode[];
}

export interface MZUIProject {
  schemaVersion: '1.0.0';
  name: string;
  author: string;
  targetResolution: ResolutionPreset;
  updatedAt: string;
  pages: UIPage[];
}

export type StudioViewMode = 'tree' | 'flow' | 'canvas';
