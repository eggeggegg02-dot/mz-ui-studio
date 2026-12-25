import type { MZUIProject } from './schema';

export interface MZNamedItem {
  id: number;
  name: string;
}

export interface MZCommonEventSummary {
  id: number;
  name: string;
  trigger: number; // 0: None, 1: Autorun, 2: Parallel
  switchId: number;
}

export interface MZActorSummary {
  id: number;
  name: string;
  nickname: string;
  classId: number;
  initialLevel: number;
  faceName: string;
  faceIndex: number;
}

export interface MZItemSummary {
  id: number;
  name: string;
  description: string;
  iconIndex: number;
  price: number;
}

export interface MZSkillSummary {
  id: number;
  name: string;
  description: string;
  iconIndex: number;
  mpCost: number;
  tpCost: number;
  stypeId: number;
}

export interface MZSystemSummary {
  gameTitle: string;
  locale: string;
  currencyUnit: string;
  title1Name: string;
  title2Name: string;
  screenWidth: number;
  screenHeight: number;
  uiAreaWidth: number;
  uiAreaHeight: number;
  windowTone: [number, number, number, number];
  menuCommands: boolean[];
  switches: MZNamedItem[];
  variables: MZNamedItem[];
  partyMembers: number[];
  skillTypes: string[];
  equipTypes: string[];
}

export interface ImportedMZProjectData {
  sourceLabel: string;
  importedAt: string;
  system: MZSystemSummary | null;
  commonEvents: MZCommonEventSummary[];
  actors: MZActorSummary[];
  items: MZItemSummary[];
  skills: MZSkillSummary[];
  windowSkinDataUrl: string | null;
  titleBgDataUrl: string | null;
  /** Map of canonical MZ image paths (e.g. 'img/pictures/hero.png') to browser preview URLs (data: or blob:) */
  imageAssets: Record<string, string>;
  /** Basenames of sound effects discovered in audio/se/ (without extension) */
  seList: string[];
  /** Extracted UI project if an existing MZ_CustomUI_Runtime.js or .mzui.json was found */
  extractedUIProject: MZUIProject | null;
  /** Preserved raw text snapshots for lossless Surgical Patch in Milestone 4 */
  rawFiles: {
    systemJson?: string;
    commonEventsJson?: string;
  };
  loadedFileList: string[];
  warnings: string[];
}
