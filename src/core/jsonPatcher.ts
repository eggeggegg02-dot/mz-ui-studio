import { RESOLUTION_MAP, type ResolutionPreset } from '../types/schema';

export interface PatchDiffItem {
  file: 'System.json' | 'CommonEvents.json';
  field: string;
  before: string;
  after: string;
}

export interface SystemPatchOptions {
  resolution?: ResolutionPreset;
  /** Whether uiAreaWidth/Height should also follow resolution (default: false) */
  syncUiArea?: boolean;
  windowTone?: [number, number, number, number];
  menuCommands?: boolean[];
}

export interface SystemPatchResult {
  changed: boolean;
  patchedJson: string;
  diffs: PatchDiffItem[];
}

/**
 * Lossless surgical patch for RPG Maker MZ System.json.
 * Preserves all untouched fields and respects single-line vs pretty-printed formatting.
 */
export function patchSystemJson(rawJson: string, options: SystemPatchOptions): SystemPatchResult {
  const originalObj = JSON.parse(rawJson) as Record<string, unknown>;
  const cloned = structuredClone(originalObj);
  const diffs: PatchDiffItem[] = [];

  if (options.resolution) {
    const target = RESOLUTION_MAP[options.resolution];
    const adv = (cloned.advanced && typeof cloned.advanced === 'object'
      ? cloned.advanced
      : {}) as Record<string, unknown>;

    const keys: { key: string; val: number }[] = [
      { key: 'screenWidth', val: target.width },
      { key: 'screenHeight', val: target.height },
      ...(options.syncUiArea
        ? [
            { key: 'uiAreaWidth', val: target.width },
            { key: 'uiAreaHeight', val: target.height },
          ]
        : []),
    ];

    for (const item of keys) {
      if (adv[item.key] !== item.val) {
        diffs.push({
          file: 'System.json',
          field: `advanced.${item.key}`,
          before: String(adv[item.key] ?? 'unset'),
          after: String(item.val),
        });
        adv[item.key] = item.val;
      }
    }
    cloned.advanced = adv;
  }

  if (options.windowTone) {
    const prev = JSON.stringify(cloned.windowTone ?? [0, 0, 0, 0]);
    const next = JSON.stringify(options.windowTone);
    if (prev !== next) {
      diffs.push({
        file: 'System.json',
        field: 'windowTone',
        before: prev,
        after: next,
      });
      cloned.windowTone = [...options.windowTone];
    }
  }

  if (options.menuCommands) {
    const prev = JSON.stringify(cloned.menuCommands ?? []);
    const next = JSON.stringify(options.menuCommands);
    if (prev !== next) {
      diffs.push({
        file: 'System.json',
        field: 'menuCommands',
        before: prev,
        after: next,
      });
      cloned.menuCommands = [...options.menuCommands];
    }
  }

  const isSingleLine = !rawJson.trim().includes('\n');
  const patchedJson = diffs.length === 0 ? rawJson : isSingleLine ? JSON.stringify(cloned) : JSON.stringify(cloned, null, 2);

  return {
    changed: diffs.length > 0,
    patchedJson,
    diffs,
  };
}

export interface NewCommonEventDraft {
  name: string;
  trigger?: 0 | 1 | 2;
  switchId?: number;
}

export interface CommonEventsPatchResult {
  changed: boolean;
  patchedJson: string;
  diffs: PatchDiffItem[];
  assignedIds: number[];
}

/**
 * Lossless surgical patch for RPG Maker MZ CommonEvents.json.
 * Strictly preserves index 0 === null and all existing entries untouched,
 * appending new events in RPG Maker MZ line-per-entry format.
 */
export function patchCommonEventsJson(
  rawJson: string,
  newEvents: NewCommonEventDraft[]
): CommonEventsPatchResult {
  const originalArr = JSON.parse(rawJson) as unknown[];
  if (!Array.isArray(originalArr)) {
    throw new Error('CommonEvents.json 必須為陣列格式。');
  }
  if (newEvents.length === 0) {
    return { changed: false, patchedJson: rawJson, diffs: [], assignedIds: [] };
  }

  const cloned = structuredClone(originalArr);
  if (cloned.length === 0) {
    cloned.push(null);
  } else {
    cloned[0] = null; // RPG Maker MZ invariant
  }

  const diffs: PatchDiffItem[] = [];
  const assignedIds: number[] = [];

  for (const draft of newEvents) {
    const nextId = cloned.length;
    const entry = {
      id: nextId,
      list: [{ code: 0, indent: 0, parameters: [] }],
      name: draft.name,
      switchId: draft.switchId ?? 1,
      trigger: draft.trigger ?? 0,
    };
    cloned.push(entry);
    assignedIds.push(nextId);
    diffs.push({
      file: 'CommonEvents.json',
      field: `[${nextId}]`,
      before: '(不存在)',
      after: `id:${nextId} "${draft.name}"`,
    });
  }

  // Format in standard RPG Maker MZ line-per-entry array format
  const lines = cloned.map((item) => JSON.stringify(item));
  const patchedJson = `[\n${lines.join(',\n')}\n]`;

  return {
    changed: diffs.length > 0,
    patchedJson,
    diffs,
    assignedIds,
  };
}
