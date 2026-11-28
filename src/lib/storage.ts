/**
 * App storage.
 *
 * localStorage is the working copy: it is synchronous, so the theme, language and
 * settings are ready for the first paint. In the Android app every write is also
 * mirrored to Capacitor Preferences (SharedPreferences), which lives outside the
 * WebView: it survives WebView storage resets and origin changes and is included
 * in Android's Auto Backup. At startup (initStorage) the two are reconciled:
 * keys missing from localStorage are restored from Preferences, and app data found
 * only in localStorage (installs before the mirror existed) is copied over.
 *
 * Note: "Clear storage" in Android settings wipes both; Settings → Backup exports
 * a file for that case and for moving to a new phone.
 */
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

/**
 * Keys holding the user's data and settings: migrated to Preferences and included in
 * backups. Caches (models list, wallpaper color) are left out on purpose.
 * Legacy `caissa_*` names come from the old app name: never rename them.
 */
export const DATA_KEYS = [
    'caissa_player_stats',
    'caissa_game_sessions',
    'ai_profile_analyses',
    'hint_strength',
    'annotations_enabled',
    'annotation_mode',
    'theme',
    'seed_color',
    'board_theme',
    'chess_muted',
    'chess_haptics',
    'app_language',
    'review_prompt',
    'birth_month',
    'GEMINI_DEFAULT_MODEL',
    'GEMINI_ANALYSIS_MODEL',
    'GEMINI_API_KEY',
] as const;

/** Secrets: not written to backup files unless the user asks. */
export const SECRET_KEYS: readonly string[] = ['GEMINI_API_KEY'];

const isNative = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Preferences');

/* ── Preferences mirror (Android) ─────────────────────────────────────────── */

/** Pending mirror writes (null = remove); debounced so a game in progress doesn't write on every move. */
const pending = new Map<string, string | null>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> = Promise.resolve();

/** Writes the pending values to Preferences. Safe to call any time. */
export const flushStorage = (): Promise<void> => {
    if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
    if (!pending.size) return flushing;
    const batch = [...pending];
    pending.clear();
    flushing = flushing.then(() => Promise.all(batch.map(([key, value]) =>
        (value === null ? Preferences.remove({ key }) : Preferences.set({ key, value }))
            .catch(e => console.warn('Preferences write failed:', key, e)),
    )).then(() => undefined));
    return flushing;
};

const mirror = (key: string, value: string | null) => {
    if (!isNative()) return;
    pending.set(key, value);
    if (!flushTimer) flushTimer = setTimeout(flushStorage, 400);
};

// The app can be killed in the background: write everything when it is hidden.
if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushStorage();
    });
}

/**
 * Reconciles localStorage and Preferences. Call (and await) before the app reads
 * any setting; it resolves immediately on web and desktop.
 */
export const initStorage = async (): Promise<void> => {
    if (!isNative()) return;
    try {
        const { keys } = await Preferences.keys();
        const stored = new Map<string, string>();
        await Promise.all(keys.map(async key => {
            const { value } = await Preferences.get({ key });
            if (value !== null) stored.set(key, value);
        }));
        // WebView storage lost: restore it from the mirror
        for (const [key, value] of stored) {
            if (localStorage.getItem(key) === null) {
                try { localStorage.setItem(key, value); } catch { /* quota: keep going */ }
            }
        }
        // Data written before the mirror existed (or a lost write): copy it over
        for (const key of DATA_KEYS) {
            const local = localStorage.getItem(key);
            if (local !== null && stored.get(key) !== local) pending.set(key, local);
        }
        await flushStorage();
    } catch (e) {
        console.warn('Storage init failed, using localStorage only:', e);
    }
};

/* ── Public API ───────────────────────────────────────────────────────────── */

/** Synchronous string storage (localStorage + Preferences mirror). */
export const localStore = {
    getItem(key: string): string | null {
        try {
            return localStorage.getItem(key);
        } catch {
            return null;
        }
    },
    setItem(key: string, value: string): void {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            console.error('Storage set error:', key, e);
        }
        mirror(key, value);
    },
    removeItem(key: string): void {
        try {
            localStorage.removeItem(key);
        } catch { /* ignore */ }
        mirror(key, null);
    },
};

/** JSON values. The API is async for callers written against Preferences; reads are local. */
export const storageService = {
    async get<T>(key: string): Promise<T | null> {
        const value = localStore.getItem(key);
        if (value === null) return null;
        try {
            return JSON.parse(value) as T;
        } catch (error) {
            console.error('Storage get error:', key, error);
            return null;
        }
    },

    async set<T>(key: string, value: T): Promise<void> {
        localStore.setItem(key, JSON.stringify(value));
    },

    async remove(key: string): Promise<void> {
        localStore.removeItem(key);
    },
};
