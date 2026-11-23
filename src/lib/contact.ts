import { Capacitor } from '@capacitor/core';

/** Public developer contact (the same address shown in the Play Store listing). */
export const SUPPORT_EMAIL = 'ilgalghi.developer@gmail.com';
export const APP_ID = 'com.ilgalghi.neurook';
export const REPO_URL = 'https://github.com/ilGalghi/Neurook';
export const PRIVACY_URL = `${REPO_URL}/blob/main/docs/privacy-policy.md`;
/** https link: Android hands it to the Play Store app when installed, a browser otherwise. */
export const STORE_URL = `https://play.google.com/store/apps/details?id=${APP_ID}`;

export const APP_VERSION = __APP_VERSION__;

const isElectron = () => typeof window !== 'undefined' && !!window.ipcRenderer;

/** 'android' | 'desktop' | 'web' — shown in feedback and report emails. */
export const platformName = (): string =>
    Capacitor.getPlatform() === 'android' ? 'android' : isElectron() ? 'desktop' : 'web';

/**
 * Opens a link outside the app: system browser for http(s), mail app for mailto.
 * Capacitor turns any non-app URL into an Android intent; Electron routes
 * window.open through shell.openExternal (see electron/main.ts).
 */
export const openExternal = (url: string) => {
    if (url.startsWith('mailto:') && !isElectron() && !Capacitor.isNativePlatform()) {
        // Browsers: a mailto navigation opens the mail client without leaving the page
        window.location.href = url;
        return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
};

/** mailto: link to the developer with a prefilled subject and body. */
export const mailtoSupport = (subject: string, body: string) =>
    `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Footer appended to feedback / report emails: helps reproduce the issue, nothing personal. */
export const diagnosticsFooter = (language: string) =>
    `\n\n---\nNeurook ${APP_VERSION} · ${platformName()} · ${language}`;
