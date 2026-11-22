import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { storageService } from '@/lib/storage';
import {
    DEFAULT_SEED,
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

const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
    const [mode, setMode] = useState<ThemeMode>(() => readSync<ThemeMode>('theme', 'system'));
    const [seed, setSeed] = useState<string>(() => readSync<string>('seed_color', DEFAULT_SEED));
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
            if (s) setSeed(s);
            if (b) setBoardTheme(b);
            setLoaded(true);
        })();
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
    const theme = useMemo(() => generateTheme(seed, isDark), [seed, isDark]);

    useEffect(() => {
        applyTheme(theme, isDark);
    }, [theme, isDark]);

    const value = useMemo<ThemeContextValue>(() => ({
        mode, setMode, seed, setSeed, boardTheme, setBoardTheme, isDark,
        colors: theme.colors,
        boardColors: getBoardColors(boardTheme, theme),
    }), [mode, seed, boardTheme, isDark, theme]);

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
    const seed = readSync<string>('seed_color', DEFAULT_SEED);
    const isDark = mode === 'dark' || (mode === 'system' && prefersDark());
    applyTheme(generateTheme(seed, isDark), isDark);
};
