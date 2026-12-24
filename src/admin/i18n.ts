import { useCallback } from 'react';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';

/**
 * Per-section admin strings. Every section keeps its own `strings.ts` built with this helper, so
 * sessions working on different sections never edit the same file. Admin text stays out of
 * translations.ts, which holds the public-site copy that the Content section edits.
 */
export function createAdminStrings<K extends string>(strings: {
  vi: Record<K, string>;
  en: Record<K, string>;
}) {
  return function useSectionT() {
    const { language } = useLanguageContext();
    return useCallback(
      (key: K, params?: Record<string, string | number>) => {
        let text = strings[language]?.[key] ?? strings.vi[key] ?? key;
        if (params) {
          for (const [name, value] of Object.entries(params)) text = text.split(`{${name}}`).join(String(value));
        }
        return text;
      },
      [language]
    );
  };
}
