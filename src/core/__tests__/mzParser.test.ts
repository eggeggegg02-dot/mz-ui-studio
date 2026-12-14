import { describe, expect, it } from 'vitest';
import { createDefaultProject } from '../defaultTemplates';
import { compileMZRuntimePlugin } from '../mzCompiler';
import {
  createSampleMZProjectData,
  extractUIProjectFromPlugin,
  parseCommonEventsJson,
  parseMZProjectBundle,
  parseSystemJson,
} from '../mzParser';

const REAL_MZ_110_SYSTEM = JSON.stringify({
  advanced: {
    gameId: 83607370,
    screenWidth: 816,
    screenHeight: 624,
    uiAreaWidth: 816,
    uiAreaHeight: 624,
  },
  currencyUnit: 'G',
  gameTitle: '測',
  locale: 'zh_TW',
  title1Name: 'Ruins',
  title2Name: '',
  menuCommands: [true, true, true, true, true, true],
  partyMembers: [1, 4, 6, 7],
  switches: ['', '顯示HUD', '解鎖圖鑑', ''],
  variables: ['', '任務進度', '聲望'],
  windowTone: [10, -20, 30, 0],
  skillTypes: ['', '魔法', '必殺技'],
  equipTypes: ['', '武器', '盾'],
});

const REAL_MZ_COMMON_EVENTS = `[
null,
{"id":1,"list":[{"code":0,"indent":0,"parameters":[]}],"name":"開啟任務日誌","switchId":1,"trigger":0},
{"id":2,"list":[{"code":0,"indent":0,"parameters":[]}],"name":"","switchId":1,"trigger":0}
]`;

describe('mzParser', () => {
  it('parses RPGMZ 1.10.0 System.json including uiArea dimensions, title1Name, and 1-indexed switches/variables', () => {
    const { summary, warnings } = parseSystemJson(REAL_MZ_110_SYSTEM);
    expect(warnings).toHaveLength(0);
    expect(summary.gameTitle).toBe('測');
    expect(summary.title1Name).toBe('Ruins');
    expect(summary.screenWidth).toBe(816);
    expect(summary.uiAreaWidth).toBe(816);
    expect(summary.windowTone).toEqual([10, -20, 30, 0]);
    expect(summary.switches).toEqual([
      { id: 1, name: '顯示HUD' },
      { id: 2, name: '解鎖圖鑑' },
      { id: 3, name: '' },
    ]);
    expect(summary.variables).toEqual([
      { id: 1, name: '任務進度' },
      { id: 2, name: '聲望' },
    ]);
  });

  it('parses CommonEvents.json and preserves 1-based IDs while validating index 0 null', () => {
    const { events, warnings } = parseCommonEventsJson(REAL_MZ_COMMON_EVENTS);
    expect(warnings).toHaveLength(0);
    expect(events).toHaveLength(2);
    expect(events[0]).toEqual({ id: 1, name: '開啟任務日誌', trigger: 0, switchId: 1 });
    expect(events[1].id).toBe(2);
  });

  it('warns if CommonEvents.json index 0 is not null', () => {
    const { warnings } = parseCommonEventsJson('[{"id":1,"name":"bad"}]');
    expect(warnings.length).toBeGreaterThan(0);
  });

  it('loads data/CustomUI.json as primary layout source without deprecation warning', () => {
    const original = createDefaultProject();
    original.name = '已實裝的 v2 設計檔';
    const compiled = compileMZRuntimePlugin(original);

    const bundleRes = parseMZProjectBundle({
      sourceLabel: 'Project1',
      systemJson: REAL_MZ_110_SYSTEM,
      commonEventsJson: REAL_MZ_COMMON_EVENTS,
      customUIJson: compiled.dataJson,
      runtimePluginJs: compiled.code,
    });
    expect(bundleRes.extractedUIProject?.name).toBe('已實裝的 v2 設計檔');
    expect(bundleRes.extractedUIProject?.pages.length).toBe(original.pages.length);
    expect(bundleRes.warnings).toHaveLength(0);
  });

  it('migrates legacy v1 embedded MZ_CustomUI_Runtime.js with a deprecation warning when CustomUI.json is absent', () => {
    const original = createDefaultProject();
    original.name = '舊版 v1 內嵌介面';
    const legacyJs = `(() => {\n  const MZUI_PROJECT = ${JSON.stringify(original)};\n})();`;

    const restored = extractUIProjectFromPlugin(legacyJs);
    expect(restored?.name).toBe('舊版 v1 內嵌介面');

    const bundleRes = parseMZProjectBundle({
      sourceLabel: 'LegacyProject',
      systemJson: REAL_MZ_110_SYSTEM,
      commonEventsJson: REAL_MZ_COMMON_EVENTS,
      runtimePluginJs: legacyJs,
    });
    expect(bundleRes.extractedUIProject?.name).toBe('舊版 v1 內嵌介面');
    expect(bundleRes.warnings.some((w) => w.includes('CustomUI.json'))).toBe(true);
  });

  it('provides a valid built-in sample dataset', () => {
    const sample = createSampleMZProjectData();
    expect(sample.system?.switches.length).toBeGreaterThan(0);
    expect(sample.commonEvents.length).toBeGreaterThan(0);
  });
});
