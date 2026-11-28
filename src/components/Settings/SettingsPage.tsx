import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { audioService } from '@/lib/audio';
import { hapticsService } from '@/lib/haptics';
import { useState, useEffect } from 'react';
import { HINT_STRENGTH_LEVELS, getHintStrengthLevel } from '@/lib/chess/hintStrength';
import { DEFAULT_ANALYSIS_MODEL, DEFAULT_CHAT_MODEL, geminiService } from '@/lib/ai/gemini';
import { useGeminiModels } from '@/lib/ai/useGeminiModels';
import { aiErrorMessage } from '@/lib/ai/errors';
import { ENGINE_NAME } from '@/hooks/useStockfish';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { BOARD_THEMES, DEFAULT_SEED, SEED_COLORS, SYSTEM_SEED, generateTheme, getBoardColors } from '@/lib/theme/m3';
import { hexFromArgb } from '@material/material-color-utilities';
import {
    Badge,
    Button,
    Card,
    Divider,
    Icon,
    IconButton,
    ListItem,
    SegmentedButton,
    SelectField,
    Switch,
    TextField,
    type IconName,
} from '@/components/m3';
import { cn } from '@/lib/utils';
import { BackupSettings } from './BackupSettings';
import { LicensesDialog } from './LicensesDialog';
import { APP_VERSION, PRIVACY_URL, REPO_URL, STORE_URL, SUPPORT_EMAIL, diagnosticsFooter, mailtoSupport, openExternal } from '@/lib/contact';
import { Capacitor } from '@capacitor/core';
import { LANGUAGES, LANGUAGE_NAMES, getLanguagePref, setLanguagePref, systemLanguage, type LanguagePref } from '@/i18n';
import { localStore } from '@/lib/storage';
import { isCompleteDraft, setBirthMonth, useAiAllowed, useBirthMonth, type BirthMonthDraft } from '@/lib/age';
import { BirthMonthField } from '@/components/AgeGate/BirthMonthField';


const APP_NAME = "Neurook";

interface SettingsPageProps {
    showBestMove: boolean;
    setShowBestMove: (value: boolean) => void;
    hintStrength: number;
    setHintStrength: (value: number) => void;
    annotationsEnabled: boolean;
    setAnnotationsEnabled: (value: boolean) => void;
    annotationMode: 'all' | 'standard' | 'serious';
    setAnnotationMode: (value: 'all' | 'standard' | 'serious') => void;
    onOpenHelp?: () => void;
}

const Section = ({ title, icon, children }: { title: string; icon: IconName; children: React.ReactNode }) => (
    <section className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 px-4 text-title-small text-primary">
            <Icon name={icon} size={18} filled />
            {title}
        </h2>
        <Card variant="filled" className="overflow-hidden rounded-xl bg-surface-container [--field-bg:var(--md-sys-color-surface-container)]">
            {children}
        </Card>
    </section>
);

const Block = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={cn('flex flex-col gap-3 px-4 py-4', className)}>{children}</div>
);

const BlockLabel = ({ title, desc }: { title: React.ReactNode; desc?: React.ReactNode }) => (
    <div>
        <p className="text-body-large text-on-surface">{title}</p>
        {desc && <p className="text-body-medium text-on-surface-variant">{desc}</p>}
    </div>
);

export const SettingsPage: React.FC<SettingsPageProps> = ({ showBestMove, setShowBestMove, hintStrength, setHintStrength, annotationsEnabled, setAnnotationsEnabled, annotationMode, setAnnotationMode, onOpenHelp }) => {
    const { t, i18n } = useTranslation();
    const { mode: theme, setMode: setTheme, seed, setSeed, systemAccent, boardTheme, setBoardTheme, isDark } = useTheme();
    const [soundEnabled, setSoundEnabled] = useState(!audioService.isMuted());
    const [hapticsEnabled, setHapticsEnabled] = useState(hapticsService.isEnabled());
    const isHapticsSupported = hapticsService.isSupported();

    const [apiKey, setApiKey] = useState('');
    const [apiKeyInput, setApiKeyInput] = useState('');
    const [showKey, setShowKey] = useState(false);
    const [editingKey, setEditingKey] = useState(false);
    const [keySaved, setKeySaved] = useState(false);
    const [defaultModel, setDefaultModel] = useState(DEFAULT_CHAT_MODEL);
    const [analysisModel, setAnalysisModel] = useState(DEFAULT_ANALYSIS_MODEL);
    const { models: availableModels, loading: modelsLoading, error: modelsError, refresh: refreshModels } = useGeminiModels(apiKey);
    // Keep the saved choice selectable even if it is not in the fetched list
    const modelOptions = (current: string) => availableModels.some(m => m.value === current)
        ? availableModels : [{ value: current, label: current }, ...availableModels];

    useEffect(() => {
        const saved = localStorage.getItem('GEMINI_API_KEY') || '';
        setApiKey(saved);
        setApiKeyInput(saved);
        setDefaultModel(localStorage.getItem('GEMINI_DEFAULT_MODEL') || DEFAULT_CHAT_MODEL);
        setAnalysisModel(localStorage.getItem('GEMINI_ANALYSIS_MODEL') || DEFAULT_ANALYSIS_MODEL);
    }, []);

    const aiAllowed = useAiAllowed();
    // Stored value (may be set by the age dialog while Settings is mounted) + a draft while incomplete
    const storedBirth = useBirthMonth();
    const [birthDraft, setBirthDraft] = useState<BirthMonthDraft | null>(null);
    const birth = birthDraft ?? storedBirth ?? { year: null, month: null };
    const changeBirth = (d: BirthMonthDraft) => {
        if (isCompleteDraft(d)) { setBirthMonth(d); setBirthDraft(null); } else setBirthDraft(d);
    };

    const saveAiSettings = () => {
        const key = apiKeyInput.trim();
        localStore.setItem('GEMINI_API_KEY', key);
        localStore.setItem('GEMINI_DEFAULT_MODEL', defaultModel);
        localStore.setItem('GEMINI_ANALYSIS_MODEL', analysisModel);
        if (key) geminiService.init(key, defaultModel, analysisModel);
        setApiKey(key);
        setEditingKey(false);
        setKeySaved(true);
        setTimeout(() => setKeySaved(false), 2000);
    };

    useEffect(() => {
        audioService.setMuted(!soundEnabled);
    }, [soundEnabled]);

    useEffect(() => {
        hapticsService.setEnabled(hapticsEnabled);
    }, [hapticsEnabled]);

    const [languagePref, setLanguagePrefState] = useState<LanguagePref>(getLanguagePref);
    const changeLanguage = (value: LanguagePref) => {
        setLanguagePrefState(value);
        setLanguagePref(value);
    };

    // Material You swatches: each shows primary / secondary / tertiary of its scheme
    // First swatch (Android 12+): the wallpaper colors, like system apps
    const swatches = useMemo(() => [
        ...(systemAccent ? [{ id: 'system', hex: SYSTEM_SEED, labelKey: 'seedSystem', source: systemAccent }] : []),
        ...SEED_COLORS.map(s => ({ ...s, source: s.hex })),
    ].map(s => {
        const { scheme } = generateTheme(s.source, isDark);
        // Same tones Android uses in its wallpaper color picker
        return {
            ...s,
            primary: hexFromArgb(scheme.primaryPalette.tone(80)),
            secondary: hexFromArgb(scheme.secondaryPalette.tone(70)),
            tertiary: hexFromArgb(scheme.tertiaryPalette.tone(60)),
        };
    }), [isDark, systemAccent]);
    const effectiveSeed = seed === SYSTEM_SEED ? (systemAccent ?? DEFAULT_SEED) : seed;
    const currentTheme = useMemo(() => generateTheme(effectiveSeed, isDark), [effectiveSeed, isDark]);

    const hintLevel = getHintStrengthLevel(hintStrength);
    const [licensesOpen, setLicensesOpen] = useState(false);
    const contact = () => openExternal(mailtoSupport(t('contactEmailSubject'), diagnosticsFooter(i18n.language)));

    return (
        <div className="mx-auto flex w-full max-w-3xl animate-page-in flex-col gap-6 px-4 pb-10 sm:px-8">
            {/* Large top app bar */}
            <header className="px-4 pb-2 pt-10 md:pt-14">
                <h1 className="text-headline-large text-on-surface">{t('settings')}</h1>
                <p className="mt-1 text-body-large text-on-surface-variant">{t('generalSettings')}</p>
            </header>

            {/* Appearance */}
            <Section title={t('appearance')} icon="palette">
                <Block>
                    <BlockLabel title={t('theme')} />
                    <SegmentedButton
                        value={theme}
                        onChange={setTheme}
                        options={[
                            { value: 'light', label: t('light'), icon: 'light_mode' },
                            { value: 'dark', label: t('dark'), icon: 'dark_mode' },
                            { value: 'system', label: t('system') || 'System', icon: 'brightness_auto' },
                        ]}
                    />
                </Block>
                <Divider />
                <Block>
                    <BlockLabel title={t('colorPalette')} desc={t('colorPaletteDesc')} />
                    <div className="flex flex-wrap gap-3">
                        {swatches.map(s => {
                            const selected = s.hex.toLowerCase() === seed.toLowerCase();
                            return (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => setSeed(s.hex)}
                                    aria-pressed={selected}
                                    aria-label={t(s.labelKey)}
                                    title={t(s.labelKey)}
                                    className={cn(
                                        'state-layer relative flex size-16 items-center justify-center rounded-lg bg-surface-container-highest transition-all duration-300',
                                        selected && 'rounded-xl ring-2 ring-primary ring-offset-2 ring-offset-surface-container',
                                    )}
                                >
                                    <span className="relative size-11 overflow-hidden rounded-full">
                                        <span className="absolute inset-x-0 top-0 h-1/2" style={{ background: s.primary }} />
                                        <span className="absolute bottom-0 left-0 h-1/2 w-1/2" style={{ background: s.secondary }} />
                                        <span className="absolute bottom-0 right-0 h-1/2 w-1/2" style={{ background: s.tertiary }} />
                                    </span>
                                    {s.id === 'system' && !selected && (
                                        <span className="absolute flex size-6 items-center justify-center rounded-full bg-surface-container-highest/90 text-on-surface">
                                            <Icon name="wallpaper" size={16} />
                                        </span>
                                    )}
                                    {selected && (
                                        <span className="absolute flex size-6 items-center justify-center rounded-full bg-primary text-on-primary">
                                            <Icon name="check" size={16} />
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </Block>
                <Divider />
                <Block>
                    <BlockLabel title={t('boardTheme')} desc={t('boardThemeDesc')} />
                    <div className="grid grid-cols-4 gap-3">
                        {BOARD_THEMES.map(b => {
                            const c = getBoardColors(b.id, currentTheme);
                            const selected = b.id === boardTheme;
                            return (
                                <button
                                    key={b.id}
                                    type="button"
                                    onClick={() => setBoardTheme(b.id)}
                                    aria-pressed={selected}
                                    className="group flex flex-col items-center gap-2"
                                >
                                    <span
                                        className={cn(
                                            'grid aspect-square w-full max-w-20 grid-cols-4 overflow-hidden rounded-md transition-all duration-300',
                                            selected ? 'rounded-xl ring-2 ring-primary ring-offset-2 ring-offset-surface-container' : 'group-hover:rounded-lg',
                                        )}
                                    >
                                        {Array.from({ length: 16 }).map((_, i) => (
                                            <span key={i} style={{ background: (Math.floor(i / 4) + i) % 2 === 0 ? c.light : c.dark }} />
                                        ))}
                                    </span>
                                    <span className={cn('text-label-medium', selected ? 'text-primary' : 'text-on-surface-variant')}>{t(b.labelKey)}</span>
                                </button>
                            );
                        })}
                    </div>
                </Block>
            </Section>

            {/* Language */}
            <Section title={t('language')} icon="language">
                <Block>
                    <SelectField
                        label={t('language')}
                        supportingText={t('languageDesc')}
                        leadingIcon="translate"
                        value={languagePref}
                        onChange={(e) => changeLanguage(e.target.value as LanguagePref)}
                    >
                        <option value="system">{t('languageSystem', { lang: LANGUAGE_NAMES[systemLanguage()] })}</option>
                        {LANGUAGES.map(code => (
                            <option key={code} value={code}>{LANGUAGE_NAMES[code]}</option>
                        ))}
                    </SelectField>
                </Block>
            </Section>

            {/* Game */}
            <Section title={t('game') || 'Gioco'} icon="chess">
                <ListItem
                    htmlFor="show-best-move"
                    leadingIcon="target"
                    headline={t('showBestMove') || 'Mostra migliore mossa'}
                    supporting={t('showBestMoveDescription') || 'Mostra freccia e suggerimento della mossa migliore'}
                    multiline
                    trailing={<Switch id="show-best-move" checked={showBestMove} onCheckedChange={setShowBestMove} />}
                />
                <Divider />

                {/* Hint / Suggestion Strength */}
                <Block>
                    <div className="flex items-start gap-4">
                        <Icon name="lightbulb" className="mt-0.5 text-on-surface-variant" />
                        <BlockLabel title={t('hintStrength')} desc={t('hintStrengthDescription')} />
                    </div>
                    <SelectField
                        label={t('hintStrength')}
                        value={String(hintStrength)}
                        onChange={(e) => setHintStrength(Number(e.target.value))}
                    >
                        {HINT_STRENGTH_LEVELS.map(level => (
                            <option key={level.value} value={String(level.value)}>{t(level.labelKey)}</option>
                        ))}
                    </SelectField>
                    <div className="flex flex-col gap-2 rounded-lg bg-surface-container-highest p-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="mr-auto text-title-small text-on-surface">{t(hintLevel.labelKey)}</span>
                            <Badge className="bg-tertiary-container font-mono text-on-tertiary-container">
                                {hintLevel.elo ? `~${hintLevel.elo} ELO` : 'MAX ELO'}
                            </Badge>
                            <Badge className="bg-surface-container font-mono text-on-surface-variant">
                                depth {hintLevel.depth}
                            </Badge>
                        </div>
                        <p className="text-body-medium text-on-surface-variant">{t(hintLevel.descKey)}</p>
                        <p className="flex items-center gap-1.5 text-body-medium text-success">
                            <Icon name="check_circle" size={18} filled />
                            {t(hintLevel.recommendedForKey)}
                        </p>
                    </div>
                </Block>
                <Divider />

                {/* Move Annotations */}
                <ListItem
                    htmlFor="annotations-enabled"
                    leading={<span className="w-6 text-center font-mono text-label-large">??</span>}
                    headline={t('moveAnnotations')}
                    supporting={t('moveAnnotationsDescription')}
                    multiline
                    trailing={<Switch id="annotations-enabled" checked={annotationsEnabled} onCheckedChange={setAnnotationsEnabled} />}
                />
                {annotationsEnabled && (
                    <Block className="pt-0">
                        <p className="pl-10 text-label-large text-on-surface-variant">{t('annotationMode')}</p>
                        <SegmentedButton
                            value={annotationMode}
                            onChange={setAnnotationMode}
                            dense
                            options={[
                                { value: 'serious', label: t('annotationModeSerious') },
                                { value: 'standard', label: t('annotationModeStandard') },
                                { value: 'all', label: t('annotationModeAll') },
                            ]}
                        />
                        <p className="text-center font-mono text-body-medium text-on-surface-variant">
                            {annotationMode === 'serious' && '?? !!'}
                            {annotationMode === 'standard' && '?? ? ! !!'}
                            {annotationMode === 'all' && '?? ? ?! !? ! !!'}
                        </p>
                    </Block>
                )}
            </Section>

            {/* Sound & Haptics */}
            <Section title={t('soundAndHaptics') || 'Suoni e Feedback'} icon="volume_up">
                <ListItem
                    htmlFor="sound-enabled"
                    leadingIcon="volume_up"
                    headline={t('soundEffects') || 'Effetti Sonori'}
                    supporting={t('soundEffectsDesc') || 'Abilita i suoni di gioco'}
                    trailing={<Switch id="sound-enabled" checked={soundEnabled} onCheckedChange={setSoundEnabled} />}
                />
                <Divider />
                <ListItem
                    htmlFor="haptics-enabled"
                    leadingIcon="mobile_vibrate"
                    headline={t('hapticFeedback') || 'Feedback Tattile'}
                    supporting={t('hapticFeedbackDesc') || 'Vibrazione durante il gioco'}
                    disabled={!isHapticsSupported}
                    trailing={<Switch id="haptics-enabled" checked={hapticsEnabled} onCheckedChange={setHapticsEnabled} disabled={!isHapticsSupported} />}
                />
            </Section>

            {/* AI Settings */}
            <Section title={t('aiSettings')} icon="wand_stars">
                <Block>
                    <BirthMonthField value={birth} onChange={changeBirth} />
                </Block>
                <Divider />
                {!aiAllowed ? (
                    <Block>
                        <p className="flex items-start gap-2 text-body-medium text-on-surface-variant" data-ai-adults-only>
                            <Icon name="lock" size={20} className="shrink-0" /> {t('aiAdultsOnly')}
                        </p>
                    </Block>
                ) : (<>
                <Block>
                    <div className="flex items-center gap-4">
                        <Icon name="key" className="text-on-surface-variant" />
                        <div className="min-w-0 flex-1">
                            <p className="text-body-large text-on-surface">{t('apiKeyLabel')}</p>
                            {apiKey && !editingKey && (
                                <p className="flex items-center gap-2 font-mono text-body-medium text-on-surface-variant">
                                    <span className="truncate">{apiKey.substring(0, 6)}{'•'.repeat(Math.min(Math.max(apiKey.length - 6, 0), 12))}</span>
                                    {keySaved && <Icon name="check_circle" size={18} filled className="text-success" />}
                                </p>
                            )}
                            {!apiKey && !editingKey && (
                                <p className="text-body-medium text-warning">{t('apiKeyMissing')}</p>
                            )}
                        </div>
                        {apiKey && !editingKey && (
                            <Button variant="text" size="sm" className="shrink-0" onClick={() => setEditingKey(true)}>{t('changeApiKey')}</Button>
                        )}
                    </div>

                    {!apiKey && !editingKey ? (
                        <Button variant="tonal" icon="add" className="self-start" onClick={() => setEditingKey(true)}>
                            {t('apiKeyLabel')}
                        </Button>
                    ) : (editingKey || !apiKey) && (
                        <div className="flex flex-col gap-3">
                            <TextField
                                label={t('apiKeyLabel')}
                                type={showKey ? 'text' : 'password'}
                                value={apiKeyInput}
                                onChange={(e) => setApiKeyInput(e.target.value)}
                                placeholder={t('apiKeyPlaceholder')}
                                className="font-mono"
                                autoFocus
                                trailing={
                                    <IconButton
                                        icon={showKey ? 'visibility_off' : 'visibility'}
                                        label={t(showKey ? 'hidePassword' : 'showPassword')}
                                        onClick={() => setShowKey(v => !v)}
                                    />
                                }
                            />
                            <div className="flex items-center justify-end gap-2">
                                {editingKey && (
                                    <Button variant="text" onClick={() => { setEditingKey(false); setApiKeyInput(apiKey); }}>
                                        {t('cancel')}
                                    </Button>
                                )}
                                <Button onClick={saveAiSettings}>{t('saveApiKey')}</Button>
                            </div>
                        </div>
                    )}

                    <p className="text-body-small text-on-surface-variant">{t('apiKeyDesc')}</p>
                    <a
                        href="https://ilgalghi.github.io/app/neurook/how-to-get-api-key"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="state-layer -ml-3 inline-flex h-10 w-fit items-center gap-2 rounded-full px-3 text-label-large text-primary"
                    >
                        <Icon name="open_in_new" size={18} />
                        {t('howToGetApiKey')}
                    </a>
                </Block>

                {/* Model selection — only shown when key is set */}
                {apiKey && (
                    <>
                        <Divider />
                        <Block>
                            <SelectField
                                label={t('defaultModel')}
                                supportingText={t('defaultModelDesc')}
                                value={defaultModel}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setDefaultModel(val);
                                    localStore.setItem('GEMINI_DEFAULT_MODEL', val);
                                    geminiService.init(apiKey, val, analysisModel);
                                }}
                            >
                                {modelOptions(defaultModel).map(m => (
                                    <option key={m.value} value={m.value}>{m.label}</option>
                                ))}
                            </SelectField>
                            <SelectField
                                label={t('analysisModel')}
                                supportingText={t('analysisModelDesc')}
                                value={analysisModel}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setAnalysisModel(val);
                                    localStore.setItem('GEMINI_ANALYSIS_MODEL', val);
                                    geminiService.init(apiKey, defaultModel, val);
                                }}
                            >
                                {modelOptions(analysisModel).map(m => (
                                    <option key={m.value} value={m.value}>{m.label}</option>
                                ))}
                            </SelectField>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button variant="text" size="sm" icon="autorenew" loading={modelsLoading} onClick={() => refreshModels()}>
                                    {t('modelsRefresh')}
                                </Button>
                                {modelsError
                                    ? <span className="text-body-small text-error">{aiErrorMessage(modelsError, t)}</span>
                                    : <span className="text-body-small text-on-surface-variant">{t('modelsLive')}</span>}
                            </div>
                        </Block>
                    </>
                )}
                </>)}
            </Section>

            {/* Data */}
            <Section title={t('dataBackup')} icon="settings_backup_restore">
                <BackupSettings />
            </Section>

            {/* About */}
            <Section title={t('about') || 'Informazioni'} icon="info">
                {onOpenHelp && (
                    <>
                        <ListItem
                            onClick={onOpenHelp}
                            leadingIcon="help"
                            headline={t('help') || 'Guida / Tutorial'}
                            supporting={t('helpSubtitle')}
                            trailing={<Icon name="chevron_right" />}
                        />
                        <Divider />
                    </>
                )}
                <ListItem
                    leading={<img src={`${import.meta.env.BASE_URL}logo/web/icon-192.png`} alt="" className="size-6 rounded-xs" />}
                    headline={APP_NAME}
                    supporting={t('aiChessTutor')}
                    trailing={<Badge className="font-mono">v{APP_VERSION}</Badge>}
                />
                <Divider />
                <ListItem
                    leadingIcon="smart_toy"
                    headline={`${t('engineSection')}: ${ENGINE_NAME}`}
                    supporting={t('engineDesc')}
                    multiline
                />
                <Divider />
                <ListItem
                    onClick={contact}
                    leadingIcon="mail"
                    headline={t('contactMe')}
                    supporting={SUPPORT_EMAIL}
                    trailing={<Icon name="open_in_new" size={20} />}
                />
                <Divider />
                {Capacitor.getPlatform() === 'android' && (
                    <>
                        <ListItem
                            onClick={() => openExternal(STORE_URL)}
                            leadingIcon="rate_review"
                            headline={t('rateApp')}
                            supporting={t('rateAppDesc')}
                            trailing={<Icon name="open_in_new" size={20} />}
                        />
                        <Divider />
                    </>
                )}
                <ListItem
                    onClick={() => openExternal(PRIVACY_URL)}
                    leadingIcon="info"
                    headline={t('privacyPolicy')}
                    supporting={t('privacyPolicyDesc')}
                    trailing={<Icon name="open_in_new" size={20} />}
                />
                <Divider />
                <ListItem
                    onClick={() => setLicensesOpen(true)}
                    leadingIcon="gavel"
                    headline={t('licensesTitle')}
                    supporting={t('licensesDesc')}
                    trailing={<Icon name="chevron_right" />}
                />
                <Divider />
                <ListItem
                    onClick={() => openExternal(REPO_URL)}
                    leadingIcon="code"
                    headline={t('githubRepo')}
                    supporting={t('githubRepoDesc')}
                    trailing={<Icon name="open_in_new" size={20} />}
                />
            </Section>
            <LicensesDialog open={licensesOpen} onClose={() => setLicensesOpen(false)} />

            {/* Footer */}
            <footer className="pt-2 text-center">
                <p className="flex items-center justify-center gap-1.5 text-body-medium text-on-surface-variant">
                    Made with <Icon name="favorite" filled size={16} className="text-error" /> by Leonardo
                </p>
                <p className="mt-1 text-body-small text-on-surface-variant/70">
                    © {new Date().getFullYear()} {APP_NAME} · AGPL-3.0
                </p>
            </footer>
        </div>
    );
};
