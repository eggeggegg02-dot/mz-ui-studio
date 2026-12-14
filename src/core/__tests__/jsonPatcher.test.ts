import { describe, expect, it } from 'vitest';
import { patchCommonEventsJson, patchSystemJson } from '../jsonPatcher';

const ORIGINAL_SYSTEM_SINGLE_LINE = JSON.stringify({
  advanced: {
    gameId: 83607370,
    screenWidth: 816,
    screenHeight: 624,
    uiAreaWidth: 816,
    uiAreaHeight: 624,
    fontSize: 26,
  },
  gameTitle: '測',
  locale: 'zh_TW',
  menuCommands: [true, true, true, true, true, true],
  partyMembers: [1, 4, 6, 7],
  switches: ['', 'SW_A', 'SW_B'],
  variables: ['', 'VAR_1'],
  windowTone: [0, 0, 0, 0],
});

const ORIGINAL_COMMON_EVENTS = `[
null,
{"id":1,"list":[{"code":101,"indent":0,"parameters":["Actor1",0,0,2,""]}],"name":"既有事件一","switchId":1,"trigger":0},
{"id":2,"list":[{"code":0,"indent":0,"parameters":[]}],"name":"","switchId":1,"trigger":0}
]`;

describe('jsonPatcher lossless round-trip', () => {
  it('surgically updates screenWidth/Height while keeping uiArea unchanged by default', () => {
    const res = patchSystemJson(ORIGINAL_SYSTEM_SINGLE_LINE, { resolution: '1280x720' });
    expect(res.changed).toBe(true);
    expect(res.diffs).toHaveLength(2);
    expect(res.patchedJson.includes('\n')).toBe(false);

    const parsed = JSON.parse(res.patchedJson);
    expect(parsed.advanced.screenWidth).toBe(1280);
    expect(parsed.advanced.screenHeight).toBe(720);
    // uiArea stays untouched by default
    expect(parsed.advanced.uiAreaWidth).toBe(816);
    expect(parsed.advanced.uiAreaHeight).toBe(624);
    expect(parsed.advanced.gameId).toBe(83607370);
    expect(parsed.switches).toEqual(['', 'SW_A', 'SW_B']);
  });

  it('syncs uiAreaWidth/Height only when syncUiArea is explicitly enabled', () => {
    const res = patchSystemJson(ORIGINAL_SYSTEM_SINGLE_LINE, {
      resolution: '1280x720',
      syncUiArea: true,
    });
    expect(res.changed).toBe(true);
    expect(res.diffs).toHaveLength(4);

    const parsed = JSON.parse(res.patchedJson);
    expect(parsed.advanced.uiAreaWidth).toBe(1280);
    expect(parsed.advanced.uiAreaHeight).toBe(720);
  });

  it('returns changed=false and exact original string when no values differ', () => {
    const res = patchSystemJson(ORIGINAL_SYSTEM_SINGLE_LINE, { resolution: '816x624' });
    expect(res.changed).toBe(false);
    expect(res.diffs).toHaveLength(0);
    expect(res.patchedJson).toBe(ORIGINAL_SYSTEM_SINGLE_LINE);
  });

  it('appends new CommonEvents while keeping index 0 null and all existing events intact', () => {
    const res = patchCommonEventsJson(ORIGINAL_COMMON_EVENTS, [
      { name: '開啟圖鑑畫廊' },
      { name: '快速存檔' },
    ]);
    expect(res.changed).toBe(true);
    expect(res.assignedIds).toEqual([3, 4]);

    const parsed = JSON.parse(res.patchedJson);
    expect(parsed[0]).toBeNull();
    expect(parsed[1]).toEqual({
      id: 1,
      list: [{ code: 101, indent: 0, parameters: ['Actor1', 0, 0, 2, ''] }],
      name: '既有事件一',
      switchId: 1,
      trigger: 0,
    });
    expect(parsed[2].id).toBe(2);
    expect(parsed[3].name).toBe('開啟圖鑑畫廊');
    expect(parsed[4].name).toBe('快速存檔');
  });
});
