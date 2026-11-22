/**
 * Material 3 / Material You dynamic color engine.
 *
 * Generates the full M3 color scheme (including surface containers) from a single
 * seed color using Google's material-color-utilities, and applies it as CSS custom
 * properties (`--md-sys-color-*`) on the document root. Tailwind maps those
 * variables to utility classes (see `src/index.css`).
 */
import {
    Blend,
    DynamicScheme,
    Hct,
    MaterialDynamicColors,
    SchemeTonalSpot,
    TonalPalette,
    argbFromHex,
    hexFromArgb,
} from '@material/material-color-utilities';

export type ThemeMode = 'light' | 'dark' | 'system';
export type BoardThemeId = 'classic' | 'wood' | 'ocean' | 'dynamic';

/** Seed colors offered in Settings (Material You-style palette picker). */
export const SEED_COLORS: { id: string; hex: string; labelKey: string }[] = [
    { id: 'violet', hex: '#4A2A9E', labelKey: 'seedViolet' }, // brand color (app icon)
    { id: 'green', hex: '#2E7D4F', labelKey: 'seedGreen' },
    { id: 'teal', hex: '#00796B', labelKey: 'seedTeal' },
    { id: 'blue', hex: '#3F65B5', labelKey: 'seedBlue' },
    { id: 'rose', hex: '#B4446C', labelKey: 'seedRose' },
    { id: 'amber', hex: '#9A6A1B', labelKey: 'seedAmber' },
];

export const DEFAULT_SEED = SEED_COLORS[0].hex;

/** Seeds renamed over time, mapped to their current value. */
const LEGACY_SEEDS: Record<string, string> = { '#6750a4': '#4A2A9E' };
export const migrateSeed = (seed: string) => LEGACY_SEEDS[seed.toLowerCase()] ?? seed;

/** Seed value meaning "use the Material You wallpaper colors" (Android 12+). */
export const SYSTEM_SEED = 'system';

/** Dynamic color roles exported as CSS variables. */
const ROLES = {
    primary: MaterialDynamicColors.primary,
    'on-primary': MaterialDynamicColors.onPrimary,
    'primary-container': MaterialDynamicColors.primaryContainer,
    'on-primary-container': MaterialDynamicColors.onPrimaryContainer,
    secondary: MaterialDynamicColors.secondary,
    'on-secondary': MaterialDynamicColors.onSecondary,
    'secondary-container': MaterialDynamicColors.secondaryContainer,
    'on-secondary-container': MaterialDynamicColors.onSecondaryContainer,
    tertiary: MaterialDynamicColors.tertiary,
    'on-tertiary': MaterialDynamicColors.onTertiary,
    'tertiary-container': MaterialDynamicColors.tertiaryContainer,
    'on-tertiary-container': MaterialDynamicColors.onTertiaryContainer,
    error: MaterialDynamicColors.error,
    'on-error': MaterialDynamicColors.onError,
    'error-container': MaterialDynamicColors.errorContainer,
    'on-error-container': MaterialDynamicColors.onErrorContainer,
    surface: MaterialDynamicColors.surface,
    'on-surface': MaterialDynamicColors.onSurface,
    'on-surface-variant': MaterialDynamicColors.onSurfaceVariant,
    'surface-dim': MaterialDynamicColors.surfaceDim,
    'surface-bright': MaterialDynamicColors.surfaceBright,
    'surface-container-lowest': MaterialDynamicColors.surfaceContainerLowest,
    'surface-container-low': MaterialDynamicColors.surfaceContainerLow,
    'surface-container': MaterialDynamicColors.surfaceContainer,
    'surface-container-high': MaterialDynamicColors.surfaceContainerHigh,
    'surface-container-highest': MaterialDynamicColors.surfaceContainerHighest,
    'inverse-surface': MaterialDynamicColors.inverseSurface,
    'inverse-on-surface': MaterialDynamicColors.inverseOnSurface,
    'inverse-primary': MaterialDynamicColors.inversePrimary,
    outline: MaterialDynamicColors.outline,
    'outline-variant': MaterialDynamicColors.outlineVariant,
    scrim: MaterialDynamicColors.scrim,
    shadow: MaterialDynamicColors.shadow,
} as const;

export type ColorRole = keyof typeof ROLES | 'success' | 'on-success' | 'success-container' | 'on-success-container'
    | 'warning' | 'on-warning' | 'warning-container' | 'on-warning-container';

export type SchemeColors = Record<ColorRole, string>;

/** Extended (custom) colors, harmonized toward the seed like Android does. */
const CUSTOM_COLORS = {
    success: '#2E7D32',
    warning: '#E8710A',
};

const customRoles = (name: string, hex: string, seed: number, isDark: boolean): Record<string, string> => {
    const harmonized = Blend.harmonize(argbFromHex(hex), seed);
    const palette = TonalPalette.fromInt(harmonized);
    const t = isDark ? { c: 80, on: 20, cc: 30, onCc: 90 } : { c: 40, on: 100, cc: 90, onCc: 10 };
    return {
        [name]: hexFromArgb(palette.tone(t.c)),
        [`on-${name}`]: hexFromArgb(palette.tone(t.on)),
        [`${name}-container`]: hexFromArgb(palette.tone(t.cc)),
        [`on-${name}-container`]: hexFromArgb(palette.tone(t.onCc)),
    };
};

export interface GeneratedTheme {
    colors: SchemeColors;
    scheme: DynamicScheme;
}

export const generateTheme = (seedHex: string, isDark: boolean): GeneratedTheme => {
    const seed = argbFromHex(seedHex);
    const scheme = new SchemeTonalSpot(Hct.fromInt(seed), isDark, 0);
    const colors: Record<string, string> = {};
    for (const [name, role] of Object.entries(ROLES)) {
        colors[name] = hexFromArgb(role.getArgb(scheme));
    }
    Object.assign(colors, customRoles('success', CUSTOM_COLORS.success, seed, isDark));
    Object.assign(colors, customRoles('warning', CUSTOM_COLORS.warning, seed, isDark));
    return { colors: colors as SchemeColors, scheme };
};

export const applyTheme = (theme: GeneratedTheme, isDark: boolean) => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(theme.colors)) {
        root.style.setProperty(`--md-sys-color-${name}`, value);
    }
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';

    // Keep browser / Android status bar in sync with the surface color.
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'theme-color');
        document.head.appendChild(meta);
    }
    meta.setAttribute('content', theme.colors.surface);
};

/** Chessboard square colors. `dynamic` follows the Material You palette. */
export const getBoardColors = (boardTheme: BoardThemeId, theme: GeneratedTheme): { light: string; dark: string } => {
    switch (boardTheme) {
        case 'wood':
            return { light: '#F0D9B5', dark: '#B58863' };
        case 'ocean':
            return { light: '#DEE3E6', dark: '#7D93AA' };
        case 'dynamic': {
            const p = theme.scheme.primaryPalette;
            return { light: hexFromArgb(p.tone(92)), dark: hexFromArgb(p.tone(60)) };
        }
        case 'classic':
        default:
            return { light: '#EBECD0', dark: '#779556' };
    }
};

export const BOARD_THEMES: { id: BoardThemeId; labelKey: string }[] = [
    { id: 'classic', labelKey: 'boardClassic' },
    { id: 'wood', labelKey: 'boardWood' },
    { id: 'ocean', labelKey: 'boardOcean' },
    { id: 'dynamic', labelKey: 'boardDynamic' },
];
