import type {
  ImportedMZProjectData,
  MZActorSummary,
  MZCommonEventSummary,
  MZItemSummary,
  MZNamedItem,
  MZSkillSummary,
  MZSystemSummary,
} from '../types/mzData';
import type { MZUIProject } from '../types/schema';
import { validateProject } from './schemaValidator';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseIndexedNames(arr: unknown): MZNamedItem[] {
  if (!Array.isArray(arr)) return [];
  const list: MZNamedItem[] = [];
  for (let i = 1; i < arr.length; i += 1) {
    const raw = arr[i];
    list.push({
      id: i,
      name: typeof raw === 'string' ? raw : '',
    });
  }
  return list;
}

export function parseSystemJson(rawText: string): { summary: MZSystemSummary; warnings: string[] } {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    throw new Error(`System.json 解析失敗：${err instanceof Error ? err.message : String(err)}`);
  }

  if (!isRecord(parsed)) {
    throw new Error('System.json 格式錯誤：根節點必須為 JSON 物件。');
  }

  const advanced = isRecord(parsed.advanced) ? parsed.advanced : {};
  const screenWidth = typeof advanced.screenWidth === 'number' ? advanced.screenWidth : 816;
  const screenHeight = typeof advanced.screenHeight === 'number' ? advanced.screenHeight : 624;
  const uiAreaWidth = typeof advanced.uiAreaWidth === 'number' ? advanced.uiAreaWidth : screenWidth;
  const uiAreaHeight = typeof advanced.uiAreaHeight === 'number' ? advanced.uiAreaHeight : screenHeight;

  if (!isRecord(parsed.advanced)) {
    warnings.push('System.json 缺少 advanced 欄位，已使用預設解析度 816×624。');
  }

  const rawTone = Array.isArray(parsed.windowTone) ? parsed.windowTone : [0, 0, 0, 0];
  const windowTone: [number, number, number, number] = [
    typeof rawTone[0] === 'number' ? rawTone[0] : 0,
    typeof rawTone[1] === 'number' ? rawTone[1] : 0,
    typeof rawTone[2] === 'number' ? rawTone[2] : 0,
    typeof rawTone[3] === 'number' ? rawTone[3] : 0,
  ];

  const menuCommands = Array.isArray(parsed.menuCommands)
    ? parsed.menuCommands.map((v) => Boolean(v))
    : [true, true, true, true, true, true];

  const partyMembers = Array.isArray(parsed.partyMembers)
    ? parsed.partyMembers.filter((n): n is number => typeof n === 'number')
    : [1];

  const skillTypes = Array.isArray(parsed.skillTypes)
    ? parsed.skillTypes.map((s) => (typeof s === 'string' ? s : ''))
    : ['', '魔法', '必殺技'];

  const equipTypes = Array.isArray(parsed.equipTypes)
    ? parsed.equipTypes.map((s) => (typeof s === 'string' ? s : ''))
    : ['', '武器', '盾', '頭部', '身體', '配件'];

  return {
    summary: {
      gameTitle: typeof parsed.gameTitle === 'string' ? parsed.gameTitle : 'Untitled MZ Project',
      locale: typeof parsed.locale === 'string' ? parsed.locale : 'zh_TW',
      currencyUnit: typeof parsed.currencyUnit === 'string' ? parsed.currencyUnit : 'G',
      title1Name: typeof parsed.title1Name === 'string' ? parsed.title1Name : '',
      title2Name: typeof parsed.title2Name === 'string' ? parsed.title2Name : '',
      screenWidth,
      screenHeight,
      uiAreaWidth,
      uiAreaHeight,
      windowTone,
      menuCommands,
      switches: parseIndexedNames(parsed.switches),
      variables: parseIndexedNames(parsed.variables),
      partyMembers,
      skillTypes,
      equipTypes,
    },
    warnings,
  };
}

export function parseCommonEventsJson(rawText: string): {
  events: MZCommonEventSummary[];
  warnings: string[];
} {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    throw new Error(`CommonEvents.json 解析失敗：${err instanceof Error ? err.message : String(err)}`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error('CommonEvents.json 格式錯誤：根節點必須為陣列。');
  }

  if (parsed.length > 0 && parsed[0] !== null) {
    warnings.push('CommonEvents.json 索引 0 不是 null，與 RPG Maker MZ 標準格式不符。');
  }

  const events: MZCommonEventSummary[] = [];
  for (let i = 1; i < parsed.length; i += 1) {
    const entry = parsed[i];
    if (!isRecord(entry)) continue;
    events.push({
      id: typeof entry.id === 'number' ? entry.id : i,
      name: typeof entry.name === 'string' ? entry.name : '',
      trigger: typeof entry.trigger === 'number' ? entry.trigger : 0,
      switchId: typeof entry.switchId === 'number' ? entry.switchId : 1,
    });
  }

  return { events, warnings };
}

export function parseActorsJson(rawText: string): MZActorSummary[] {
  const parsed: unknown = JSON.parse(rawText);
  if (!Array.isArray(parsed)) return [];
  const actors: MZActorSummary[] = [];
  for (let i = 1; i < parsed.length; i += 1) {
    const entry = parsed[i];
    if (!isRecord(entry)) continue;
    actors.push({
      id: typeof entry.id === 'number' ? entry.id : i,
      name: typeof entry.name === 'string' ? entry.name : `Actor ${i}`,
      nickname: typeof entry.nickname === 'string' ? entry.nickname : '',
      classId: typeof entry.classId === 'number' ? entry.classId : 1,
      initialLevel: typeof entry.initialLevel === 'number' ? entry.initialLevel : 1,
      faceName: typeof entry.faceName === 'string' ? entry.faceName : '',
      faceIndex: typeof entry.faceIndex === 'number' ? entry.faceIndex : 0,
    });
  }
  return actors;
}

export function parseItemsJson(rawText: string): MZItemSummary[] {
  const parsed: unknown = JSON.parse(rawText);
  if (!Array.isArray(parsed)) return [];
  const items: MZItemSummary[] = [];
  for (let i = 1; i < parsed.length; i += 1) {
    const entry = parsed[i];
    if (!isRecord(entry)) continue;
    if (typeof entry.name !== 'string' || entry.name.trim() === '') continue;
    items.push({
      id: typeof entry.id === 'number' ? entry.id : i,
      name: entry.name,
      description: typeof entry.description === 'string' ? entry.description : '',
      iconIndex: typeof entry.iconIndex === 'number' ? entry.iconIndex : 0,
      price: typeof entry.price === 'number' ? entry.price : 0,
    });
  }
  return items;
}

export function parseSkillsJson(rawText: string): MZSkillSummary[] {
  const parsed: unknown = JSON.parse(rawText);
  if (!Array.isArray(parsed)) return [];
  const skills: MZSkillSummary[] = [];
  for (let i = 1; i < parsed.length; i += 1) {
    const entry = parsed[i];
    if (!isRecord(entry)) continue;
    if (typeof entry.name !== 'string' || entry.name.trim() === '') continue;
    skills.push({
      id: typeof entry.id === 'number' ? entry.id : i,
      name: entry.name,
      description: typeof entry.description === 'string' ? entry.description : '',
      iconIndex: typeof entry.iconIndex === 'number' ? entry.iconIndex : 0,
      mpCost: typeof entry.mpCost === 'number' ? entry.mpCost : 0,
      tpCost: typeof entry.tpCost === 'number' ? entry.tpCost : 0,
      stypeId: typeof entry.stypeId === 'number' ? entry.stypeId : 1,
    });
  }
  return skills;
}

/**
 * @deprecated Legacy v1 migration helper only.
 * Retained for one release to convert older embedded MZ_CustomUI_Runtime.js files
 * into the new external data/CustomUI.json format.
 */
export function extractUIProjectFromPlugin(pluginJsText: string): MZUIProject | null {
  const marker = 'const MZUI_PROJECT = ';
  const startIdx = pluginJsText.indexOf(marker);
  if (startIdx < 0) return null;

  const jsonStart = pluginJsText.indexOf('{', startIdx + marker.length);
  if (jsonStart < 0) return null;

  // Walk balanced braces while skipping string literals
  let depth = 0;
  let inString = false;
  let escaped = false;
  let endIdx = -1;

  for (let i = jsonStart; i < pluginJsText.length; i += 1) {
    const ch = pluginJsText[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        endIdx = i + 1;
        break;
      }
    }
  }

  if (endIdx < 0) return null;
  try {
    const parsed: unknown = JSON.parse(pluginJsText.slice(jsonStart, endIdx));
    const check = validateProject(parsed);
    return check.valid ? (parsed as MZUIProject) : null;
  } catch {
    return null;
  }
}

export interface RawMZFileBundle {
  sourceLabel?: string;
  systemJson?: string;
  commonEventsJson?: string;
  actorsJson?: string;
  itemsJson?: string;
  skillsJson?: string;
  windowSkinDataUrl?: string | null;
  titleBgDataUrl?: string | null;
  imageAssets?: Record<string, string>;
  seList?: string[];
  /** Primary v2 external design file: data/CustomUI.json */
  customUIJson?: string;
  /** @deprecated Legacy v1 embedded plugin fallback for one-time migration */
  runtimePluginJs?: string;
  mzuiProjectJson?: string;
  loadedFileList?: string[];
}

function migrateLegacyNativeSlots(project: MZUIProject): MZUIProject {
  const legacySlotMap: Record<string, 'menu_command' | 'menu_gold' | 'menu_status'> = {
    menu_cmd_window: 'menu_command',
    menu_gold_window: 'menu_gold',
    menu_party_status: 'menu_status',
  };
  return {
    ...project,
    pages: project.pages.map((page) => {
      if (page.targetScene !== 'Scene_Menu') return page;
      const alreadyHasSlots = page.nodes.some((n) => Boolean(n.nativeSlot));
      if (alreadyHasSlots) return page;
      return {
        ...page,
        nodes: page.nodes.map((n) =>
          n.type === 'window' && legacySlotMap[n.id] ? { ...n, nativeSlot: legacySlotMap[n.id] } : n
        ),
      };
    }),
  };
}

export function parseMZProjectBundle(bundle: RawMZFileBundle): ImportedMZProjectData {
  const warnings: string[] = [];
  const loadedFileList = [...(bundle.loadedFileList ?? [])];
  let system: MZSystemSummary | null = null;
  let commonEvents: MZCommonEventSummary[] = [];
  let actors: MZActorSummary[] = [];
  let items: MZItemSummary[] = [];
  let skills: MZSkillSummary[] = [];
  let extractedUIProject: MZUIProject | null = null;

  if (bundle.systemJson) {
    const res = parseSystemJson(bundle.systemJson);
    system = res.summary;
    warnings.push(...res.warnings);
  } else {
    warnings.push('尚未匯入 System.json，開關／變數下拉將暫用預設編號。');
  }

  if (bundle.commonEventsJson) {
    const res = parseCommonEventsJson(bundle.commonEventsJson);
    commonEvents = res.events;
    warnings.push(...res.warnings);
  } else {
    warnings.push('尚未匯入 CommonEvents.json，公共事件下拉將暫用範例清單。');
  }

  if (bundle.actorsJson) {
    try {
      actors = parseActorsJson(bundle.actorsJson);
    } catch {
      warnings.push('Actors.json 解析失敗，已略過。');
    }
  }

  if (bundle.itemsJson) {
    try {
      items = parseItemsJson(bundle.itemsJson);
    } catch {
      warnings.push('Items.json 解析失敗，已略過。');
    }
  }

  if (bundle.skillsJson) {
    try {
      skills = parseSkillsJson(bundle.skillsJson);
    } catch {
      warnings.push('Skills.json 解析失敗，已略過。');
    }
  }

  if (bundle.customUIJson) {
    try {
      const parsed: unknown = JSON.parse(bundle.customUIJson);
      if (validateProject(parsed).valid) {
        extractedUIProject = parsed as MZUIProject;
      } else {
        warnings.push('data/CustomUI.json 格式驗證失敗，已略過。');
      }
    } catch {
      warnings.push('data/CustomUI.json 解析失敗，已略過。');
    }
  } else if (bundle.mzuiProjectJson) {
    try {
      const parsed: unknown = JSON.parse(bundle.mzuiProjectJson);
      if (validateProject(parsed).valid) {
        extractedUIProject = parsed as MZUIProject;
      }
    } catch {
      warnings.push('偵測到 .mzui.json 但解析失敗，已略過。');
    }
  } else if (bundle.runtimePluginJs) {
    const legacyProject = extractUIProjectFromPlugin(bundle.runtimePluginJs);
    if (legacyProject) {
      extractedUIProject = migrateLegacyNativeSlots(legacyProject);
      warnings.push('已從舊版內嵌式 MZ_CustomUI_Runtime.js 自動轉換設計並補齊主選單原生槽位；建議重新匯出為新版固定插件 + data/CustomUI.json。');
    }
  }

  const imageAssets: Record<string, string> = { ...(bundle.imageAssets ?? {}) };
  if (bundle.windowSkinDataUrl && !imageAssets['img/system/Window.png']) {
    imageAssets['img/system/Window.png'] = bundle.windowSkinDataUrl;
  }

  return {
    sourceLabel: bundle.sourceLabel || '本機匯入專案',
    importedAt: new Date().toISOString(),
    system,
    commonEvents,
    actors,
    items,
    skills,
    windowSkinDataUrl: bundle.windowSkinDataUrl ?? null,
    titleBgDataUrl: bundle.titleBgDataUrl ?? null,
    imageAssets,
    seList:
      bundle.seList && bundle.seList.length > 0
        ? Array.from(new Set(bundle.seList)).sort()
        : ['Decision1', 'Decision2', 'Cursor1', 'Cursor2', 'Cancel2', 'Buzzer1', 'Equip1', 'Shop1', 'Save1', 'Load1'],
    extractedUIProject,
    rawFiles: {
      systemJson: bundle.systemJson,
      commonEventsJson: bundle.commonEventsJson,
    },
    loadedFileList,
    warnings,
  };
}

export function createSampleMZProjectData(): ImportedMZProjectData {
  return {
    sourceLabel: '範例基準資料 (RPGMZ 1.10.0 Project1)',
    importedAt: new Date().toISOString(),
    system: {
      gameTitle: '測 (Project1 範例)',
      locale: 'zh_TW',
      currencyUnit: 'G',
      title1Name: 'Ruins',
      title2Name: '',
      screenWidth: 816,
      screenHeight: 624,
      uiAreaWidth: 816,
      uiAreaHeight: 624,
      windowTone: [0, 0, 0, 0],
      menuCommands: [true, true, true, true, true, true],
      switches: [
        { id: 1, name: '顯示地圖 HUD' },
        { id: 2, name: '解鎖圖鑑按鈕' },
        { id: 3, name: '夜間模式' },
        { id: 4, name: '新手教學完成' },
        { id: 5, name: '' },
      ],
      variables: [
        { id: 1, name: '當前任務進度' },
        { id: 2, name: '探索天數' },
        { id: 3, name: '聲望值' },
        { id: 4, name: '通關分數' },
        { id: 5, name: '' },
      ],
      partyMembers: [1, 4, 6, 7],
      skillTypes: ['', '魔法', '必殺技'],
      equipTypes: ['', '武器', '盾', '頭部', '身體', '配件'],
    },
    commonEvents: [
      { id: 1, name: '開啟任務日誌', trigger: 0, switchId: 1 },
      { id: 2, name: '快速傳送回城', trigger: 0, switchId: 1 },
      { id: 3, name: '切換 HUD 顯示', trigger: 0, switchId: 1 },
      { id: 4, name: '播放過場前導', trigger: 0, switchId: 1 },
    ],
    actors: [
      { id: 1, name: '里德', nickname: '勇者', classId: 1, initialLevel: 1, faceName: 'Actor1', faceIndex: 0 },
      { id: 4, name: '普莉希拉', nickname: '騎士', classId: 2, initialLevel: 1, faceName: 'Actor1', faceIndex: 3 },
      { id: 6, name: '蓋爾', nickname: '戰士', classId: 3, initialLevel: 1, faceName: 'Actor1', faceIndex: 5 },
      { id: 7, name: '米歇爾', nickname: '法師', classId: 4, initialLevel: 1, faceName: 'Actor1', faceIndex: 6 },
    ],
    items: [
      { id: 1, name: '恢復藥水', description: '恢復單體 HP 500。', iconIndex: 176, price: 50 },
      { id: 2, name: '魔力藥水', description: '恢復單體 MP 100。', iconIndex: 176, price: 120 },
      { id: 3, name: '解毒草', description: '解除中毒狀態。', iconIndex: 176, price: 40 },
    ],
    skills: [
      { id: 1, name: '火焰術', description: '對單體敵人造成火屬性傷害。', iconIndex: 64, mpCost: 5, tpCost: 0, stypeId: 1 },
      { id: 2, name: '治癒術', description: '恢復單體隊友 HP。', iconIndex: 72, mpCost: 6, tpCost: 0, stypeId: 1 },
      { id: 3, name: '連擊斬', description: '連續斬擊目標兩次。', iconIndex: 76, mpCost: 0, tpCost: 25, stypeId: 2 },
    ],
    windowSkinDataUrl: null,
    titleBgDataUrl: null,
    imageAssets: {},
    seList: ['Decision1', 'Decision2', 'Cursor1', 'Cursor2', 'Cancel2', 'Buzzer1', 'Equip1', 'Shop1', 'Save1', 'Load1'],
    extractedUIProject: null,
    rawFiles: {},
    loadedFileList: [],
    warnings: [],
  };
}
