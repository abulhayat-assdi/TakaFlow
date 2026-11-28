import { useEffect, useState } from 'react';
import en from '../../../../packages/shared/src/i18n/saas-en.json';
import bn from '../../../../packages/shared/src/i18n/saas-bn.json';
import type { Language } from '../../../../packages/shared/src/saas/model';
export type TextKey = keyof typeof en;
export function translator(locale: Language) {
  return (key: TextKey) => (locale === 'bn' ? bn : en)[key];
}
export type Translate = ReturnType<typeof translator>;
export function errorText(code: string, t: Translate) {
  const key = `error.${code}` as TextKey;
  return key in en ? t(key) : t('error.UNKNOWN_ERROR');
}
export function useSaasLocale() {
  const [locale, setLocale] = useState<Language>(() => {
    try {
      return localStorage.getItem('takaflow.locale') === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });
  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      localStorage.setItem('takaflow.locale', locale);
    } catch {}
  }, [locale]);
  return {
    locale,
    t: translator(locale),
    toggle: () => setLocale(locale === 'en' ? 'bn' : 'en'),
  };
}
