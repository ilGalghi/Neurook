import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { App as CapApp } from '@capacitor/app';
import { storageService } from '@/lib/storage';
import { getSystemAccent, hasNative } from '@/lib/native';
import {
    DEFAULT_SEED,
    migrateSeed,
    SYSTEM_SEED,
    applyTheme,
    generateTheme,
    getBoardColors,
    type BoardThemeId,
    type SchemeColors,
    type ThemeMode,
} from './m3';

interface ThemeContextValue {
    mode: ThemeMode;
    setMode: (mode: ThemeMode) => void;
    seed: string;
    setSeed: (hex: string) => void;
    /** Material You wallpaper accent (Android 12+), null when unavailable. */
    systemAccent: string | null;
    boardTheme: BoardThemeId;
    setBoardTheme: (id: BoardThemeId) => void;
    isDark: boolean;
    colors: SchemeColors;
    boardColors: { light: string; dark: string };
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const readSync = <T,>(key: string, fallback: T): T => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
        return fallback;
    }
};

/** Default palette: wallpaper colors on Android, the brand violet elsewhere. */
const defaultSeed = () => (hasNative() ? SYSTEM_SEED : DEFAULT_SEED);

/** 'system' resolves to the wallpaper accent (cached for the first paint). */
const resolveSeed = (seed: string, accent: string | null) =>
    seed === SYSTEM_SEED ? (accent ?? DEFAULT_SEED) : seed;

const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
    const [mode, setMode] = useState<ThemeMode>(() => readSync<ThemeMode>('theme', 'system'));
    const [seed, setSeed] = useState<string>(() => migrateSeed(readSync<string>('seed_color', defaultSeed())));
    const [systemAccent, setSystemAccent] = useState<string | null>(() => readSync<string | null>('system_accent', null));
    const [boardTheme, setBoardTheme] = useState<BoardThemeId>(() => readSync<BoardThemeId>('board_theme', 'classic'));
    const [systemDark, setSystemDark] = useState(prefersDark);
    const [loaded, setLoaded] = useState(false);

    // Async load (Capacitor Preferences when available) — overrides sync defaults.
    useEffect(() => {
        (async () => {
            const [m, s, b] = await Promise.all([
                storageService.get<ThemeMode>('theme'),
                storageService.get<string>('seed_color'),
                storageService.get<BoardThemeId>('board_theme'),
            ]);
            if (m) setMode(m);
            if (s) setSeed(migrateSeed(s));
            if (b) setBoardTheme(b);
            setLoaded(true);
        })();
    }, []);

    // Wallpaper accent: read at start and whenever the app comes back to the foreground
    useEffect(() => {
        if (!hasNative()) return;
        const refresh = () => getSystemAccent().then(accent => {
            setSystemAccent(accent);
            try { localStorage.setItem('system_accent', JSON.stringify(accent)); } catch { /* ignore */ }
        });
        refresh();
        const sub = CapApp.addListener('resume', refresh);
        return () => { sub.then(h => h.remove()); };
    }, []);

    useEffect(() => {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const onChange = () => setSystemDark(mq.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        if (!loaded) return;
        storageService.set('theme', mode);
        storageService.set('seed_color', seed);
        storageService.set('board_theme', boardTheme);
    }, [mode, seed, boardTheme, loaded]);

    const isDark = mode === 'dark' || (mode === 'system' && systemDark);
    const effectiveSeed = resolveSeed(seed, systemAccent);
    const theme = useMemo(() => generateTheme(effectiveSeed, isDark), [effectiveSeed, isDark]);

    useEffect(() => {
        applyTheme(theme, isDark);
    }, [theme, isDark]);

    const value = useMemo<ThemeContextValue>(() => ({
        mode, setMode, seed, setSeed, systemAccent, boardTheme, setBoardTheme, isDark,
        colors: theme.colors,
        boardColors: getBoardColors(boardTheme, theme),
    }), [mode, seed, systemAccent, boardTheme, isDark, theme]);

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
    const ctx = useContext(ThemeContext);
    if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
    return ctx;
};

/** Apply the stored theme before React mounts, avoiding a flash of default colors. */
// eslint-disable-next-line react-refresh/only-export-components
export const bootstrapTheme = () => {
    const mode = readSync<ThemeMode>('theme', 'system');
    const seed = resolveSeed(migrateSeed(readSync<string>('seed_color', defaultSeed())), readSync<string | null>('system_accent', null));
    const isDark = mode === 'dark' || (mode === 'system' && prefersDark());
    applyTheme(generateTheme(seed, isDark), isDark);
};
