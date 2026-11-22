import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en/translation.json';
import it from './locales/it/translation.json';

// Translations are bundled with the app: no network fetch, works offline
// (Electron / Capacitor) and is ready on first render.
i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources: {
            en: { translation: en },
            it: { translation: it },
        },
        fallbackLng: 'en',
        supportedLngs: ['en', 'it'],
        load: 'languageOnly',      // strips region: 'it-IT' → 'it', 'en-US' → 'en'
        nonExplicitSupportedLngs: true,
        detection: {
            order: ['localStorage', 'navigator', 'htmlTag'],
            caches: ['localStorage'],
            lookupLocalStorage: 'i18nextLng',
        },
        interpolation: {
            escapeValue: false,
        },
    });

export default i18n;
