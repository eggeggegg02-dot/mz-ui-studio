import { describe, expect, it } from 'vitest';
import {
  DICTIONARIES,
  isValidLocale,
  LOCALE_OPTIONS,
  translate,
  type StudioLocale,
  type TranslationKeys,
} from '../src/i18n';

describe('i18n 3-language support (zh-TW / ja / en)', () => {
  const locales: StudioLocale[] = ['zh-TW', 'ja', 'en'];

  it('exposes all three locale options in LOCALE_OPTIONS', () => {
    expect(LOCALE_OPTIONS.map((o) => o.id)).toEqual(['zh-TW', 'ja', 'en']);
  });

  it('validates supported locales and rejects unknown values', () => {
    expect(isValidLocale('zh-TW')).toBe(true);
    expect(isValidLocale('ja')).toBe(true);
    expect(isValidLocale('en')).toBe(true);
    expect(isValidLocale('zh-CN')).toBe(false);
    expect(isValidLocale('fr')).toBe(false);
    expect(isValidLocale(null)).toBe(false);
    expect(isValidLocale(undefined)).toBe(false);
  });

  it('defines identical, non-empty translation keys across zh-TW, ja, and en', () => {
    const baseKeys = Object.keys(DICTIONARIES['zh-TW']).sort();
    expect(baseKeys.length).toBeGreaterThan(150);

    for (const loc of locales) {
      const keys = Object.keys(DICTIONARIES[loc]).sort();
      expect(keys).toEqual(baseKeys);
      for (const k of keys as TranslationKeys[]) {
        const val = DICTIONARIES[loc][k];
        expect(typeof val).toBe('string');
        if (loc === 'en' && k === 'overlapUnit') continue;
        expect(val.trim().length, `Empty value for ${loc}.${k}`).toBeGreaterThan(0);
      }
    }
  });

  it('interpolates template variables cleanly in all three locales', () => {
    for (const loc of locales) {
      const res = translate(loc, 'stepBDesc', { pages: 7, custom: 1, nodes: 42 });
      expect(res).toContain('7');
      expect(res).toContain('1');
      expect(res).toContain('42');
      expect(res).not.toContain('{pages}');
      expect(res).not.toContain('{custom}');
      expect(res).not.toContain('{nodes}');
    }
  });
});
