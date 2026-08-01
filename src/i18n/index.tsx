import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import hy from './hy.json';
import ru from './ru.json';
import tg from './tg.json';
import uz from './uz.json';

export type LanguageCode = 'en' | 'es' | 'fr' | 'ru' | 'hy' | 'tg' | 'uz';
export type TranslationKey = keyof typeof en;

export type LanguageOption = {
  code: LanguageCode;
  flag: string;
  labelKey: TranslationKey;
};

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', flag: '\u{1F1EC}\u{1F1E7}', labelKey: 'english' },
  { code: 'es', flag: '\u{1F1EA}\u{1F1F8}', labelKey: 'spanish' },
  { code: 'fr', flag: '\u{1F1EB}\u{1F1F7}', labelKey: 'french' },
  { code: 'ru', flag: '\u{1F1F7}\u{1F1FA}', labelKey: 'russian' },
  { code: 'hy', flag: '\u{1F1E6}\u{1F1F2}', labelKey: 'armenian' },
  { code: 'tg', flag: '\u{1F1F9}\u{1F1EF}', labelKey: 'tajik' },
  { code: 'uz', flag: '\u{1F1FA}\u{1F1FF}', labelKey: 'uzbek' },
];

const LANGUAGE_STORAGE_KEY = '@galleryflora/language';
const translations = { en, es, fr, ru, hy, tg, uz } as Record<LanguageCode, Partial<Record<TranslationKey, string>>>;

type I18nContextValue = {
  language: LanguageCode;
  languageOption: LanguageOption;
  languageOptions: LanguageOption[];
  setLanguage: (language: LanguageCode) => void;
  t: (key: TranslationKey) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>('en');

  useEffect(() => {
    let mounted = true;
    void AsyncStorage.getItem(LANGUAGE_STORAGE_KEY).then((stored) => {
      if (!mounted || !LANGUAGE_OPTIONS.some((option) => option.code === stored)) return;
      setLanguageState(stored as LanguageCode);
    }).catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const setLanguage = useCallback((nextLanguage: LanguageCode) => {
    setLanguageState(nextLanguage);
    void AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage).catch(() => undefined);
  }, []);

  const value = useMemo<I18nContextValue>(() => {
    const option = LANGUAGE_OPTIONS.find((item) => item.code === language) ?? LANGUAGE_OPTIONS[0];
    return {
      language,
      languageOption: option,
      languageOptions: LANGUAGE_OPTIONS,
      setLanguage,
      t: (key) => translations[language][key] ?? translations.en[key] ?? key,
    };
  }, [language, setLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used within LanguageProvider.');
  return value;
}
