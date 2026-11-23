import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en/translation.json';
import it from './locales/it/translation.json';
import es from './locales/es/translation.json';
import { localStore } from '@/lib/storage';

export const LANGUAGES = ['it', 'en', 'es'] as const;
export type AppLanguage = typeof LANGUAGES[number];
export type LanguagePref = AppLanguage | 'system';

/** Native names, shown as-is in every UI language. */
export const LANGUAGE_NAMES: Record<AppLanguage, string> = {
    it: 'Italiano',
    en: 'English',
    es: 'Español',
};

/** Explicit choice made in Settings; absent = follow the device language. */
const PREF_KEY = 'app_language';

const readPref = (): LanguagePref => {
    try {
        const v = localStorage.getItem(PREF_KEY);
        return v && (LANGUAGES as readonly string[]).includes(v) ? (v as AppLanguage) : 'system';
    } catch {
        return 'system';
    }
};

/** Device language reduced to a supported one (English for anything else). */
export const systemLanguage = (): AppLanguage => {
    const candidates = typeof navigator !== 'undefined' ? [...(navigator.languages ?? []), navigator.language] : [];
    for (const c of candidates) {
        const base = c?.toLowerCase().split('-')[0];
        if ((LANGUAGES as readonly string[]).includes(base)) return base as AppLanguage;
    }
    return 'en';
};

/** Current UI language as one of the supported codes. */
export const appLanguage = (language: string = i18n.resolvedLanguage ?? i18n.language ?? 'en'): AppLanguage => {
    const base = language.split('-')[0];
    return (LANGUAGES as readonly string[]).includes(base) ? (base as AppLanguage) : 'en';
};

export const getLanguagePref = readPref;

export const setLanguagePref = (pref: LanguagePref) => {
    try {
        if (pref === 'system') localStore.removeItem(PREF_KEY);
        else localStore.setItem(PREF_KEY, pref);
    } catch { /* storage unavailable: the choice lasts for this session */ }
    return i18n.changeLanguage(pref === 'system' ? systemLanguage() : pref);
};

// Up to v0.4.4 the auto-detected language was cached here, freezing the first one detected.
try { localStorage.removeItem('i18nextLng'); } catch { /* ignore */ }

// Translations are bundled with the app: no network fetch, works offline
// (Electron / Capacitor) and is ready on first render.
i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources: {
            en: { translation: en },
            it: { translation: it },
            es: { translation: es },
        },
        fallbackLng: 'en',
        supportedLngs: [...LANGUAGES],
        load: 'languageOnly',      // strips region: 'it-IT' → 'it', 'es-MX' → 'es'
        nonExplicitSupportedLngs: true,
        detection: {
            // Explicit choice first, then the device language; the detected one is never cached,
            // so the app keeps following the device until the user picks a language.
            order: ['localStorage', 'navigator'],
            lookupLocalStorage: PREF_KEY,
            caches: [],
        },
        interpolation: {
            escapeValue: false,
        },
    });

// Keep <html lang> in sync (screen readers, hyphenation)
const syncHtmlLang = () => { document.documentElement.lang = appLanguage(); };
i18n.on('languageChanged', syncHtmlLang);
syncHtmlLang();

export default i18n;
