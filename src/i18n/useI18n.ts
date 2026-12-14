import { useCallback } from 'react';
import { useStudioStore } from '../store/useStudioStore';
import { translate, type TranslationKeys } from './index';

export function useI18n() {
  const locale = useStudioStore((s) => s.locale);
  const setLocale = useStudioStore((s) => s.setLocale);
  const t = useCallback(
    (key: TranslationKeys, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale]
  );
  return { locale, setLocale, t };
}
