import React from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Moon, Sun, Palette, Globe, Info, Heart, Github, ChevronRight, Target, HelpCircle, Volume2, Lightbulb, Bot, Eye, EyeOff, ExternalLink, Check } from 'lucide-react';
import { audioService } from '@/lib/audio';
import { hapticsService } from '@/lib/haptics';
import { useState, useEffect } from 'react';
import { HINT_STRENGTH_LEVELS, getHintStrengthLevel } from '@/lib/chess/hintStrength';
import { geminiService } from '@/lib/ai/gemini';

const GEMINI_MODELS = [
    { value: 'gemini-3.1-pro-preview',      label: 'Gemini 3.1 Pro — SOTA reasoning ($2/$12)'         },
    { value: 'gemini-3-flash-preview',      label: 'Gemini 3 Flash — Intelligent + fast ($0.50/$3)'    },
    { value: 'gemini-2.5-flash',            label: 'Gemini 2.5 Flash — Balanced ($0.30/$2.50)'         },
    { value: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash Lite — Cost-efficient ($0.25/$1.50)' },
    { value: 'gemini-flash-lite-latest',    label: 'Gemini Flash-Lite Latest — Always updated ($0.10/$0.40)' },
];

// Versione dell'app - presa direttamente per semplicità
const APP_VERSION = "0.0.18";
const APP_NAME = "Caissa-Node";

interface SettingsPageProps {
    theme: 'light' | 'dark' | 'system';
    setTheme: (theme: 'light' | 'dark' | 'system') => void;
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

export const SettingsPage: React.FC<SettingsPageProps> = ({ theme, setTheme, showBestMove, setShowBestMove, hintStrength, setHintStrength, annotationsEnabled, setAnnotationsEnabled, annotationMode, setAnnotationMode, onOpenHelp }) => {
    const { t, i18n } = useTranslation();
    const [soundEnabled, setSoundEnabled] = useState(!audioService.isMuted());
    const [hapticsEnabled, setHapticsEnabled] = useState(hapticsService.isEnabled());
    const isHapticsSupported = hapticsService.isSupported();

    const [apiKey, setApiKey] = useState('');
    const [apiKeyInput, setApiKeyInput] = useState('');
    const [showKey, setShowKey] = useState(false);
    const [editingKey, setEditingKey] = useState(false);
    const [keySaved, setKeySaved] = useState(false);
    const [defaultModel, setDefaultModel] = useState('gemini-2.5-flash');
    const [analysisModel, setAnalysisModel] = useState('gemini-3-flash-preview');

    useEffect(() => {
        const saved = localStorage.getItem('GEMINI_API_KEY') || '';
        setApiKey(saved);
        setApiKeyInput(saved);
        setDefaultModel(localStorage.getItem('GEMINI_DEFAULT_MODEL') || 'gemini-2.5-flash');
        setAnalysisModel(localStorage.getItem('GEMINI_ANALYSIS_MODEL') || 'gemini-3-flash-preview');
    }, []);

    const saveAiSettings = () => {
        const key = apiKeyInput.trim();
        localStorage.setItem('GEMINI_API_KEY', key);
        localStorage.setItem('GEMINI_DEFAULT_MODEL', defaultModel);
        localStorage.setItem('GEMINI_ANALYSIS_MODEL', analysisModel);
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

    const changeLanguage = (value: string) => {
        i18n.changeLanguage(value);
    };

    return (
        <div className="flex-1 flex flex-col gap-6 p-4 sm:p-8 max-w-2xl mx-auto w-full">
            {/* Header moderno e minimale */}
            <div className="pb-2 border-b">
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                    {t('settings')}
                </h1>
                <p className="text-muted-foreground text-sm mt-1">
                    {t('generalSettings')}
                </p>
            </div>

            {/* Settings Cards */}
            <div className="flex flex-col gap-4">
                {/* Appearance Section */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-orange-500/20 to-yellow-500/20 text-orange-500 dark:text-orange-400">
                            <Palette className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('appearance')}</h2>
                    </div>

                    <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                        <div className="flex flex-col gap-0.5">
                            <Label htmlFor="theme-select" className="text-base font-medium">
                                {t('theme')}
                            </Label>
                            <span className="text-sm text-muted-foreground">
                                {theme === 'system' ? t('system') || 'System' : (theme === 'light' ? t('light') : t('dark'))}
                            </span>
                        </div>
                        <Select value={theme} onValueChange={(val) => setTheme(val as 'light' | 'dark' | 'system')}>
                            <SelectTrigger className="w-[160px] sm:w-[180px]">
                            <SelectValue placeholder={t('theme')}>
                                {theme === 'light' && (
                                    <div className="flex items-center gap-2">
                                        <Sun className="h-4 w-4 text-yellow-500" />
                                        <span>{t('light')}</span>
                                    </div>
                                )}
                                {theme === 'dark' && (
                                    <div className="flex items-center gap-2">
                                        <Moon className="h-4 w-4 text-blue-400" />
                                        <span>{t('dark')}</span>
                                    </div>
                                )}
                                {theme === 'system' && (
                                    <div className="flex items-center gap-2">
                                        <Palette className="h-4 w-4 text-muted-foreground" />
                                        <span>{t('system') || 'System'}</span>
                                    </div>
                                )}
                            </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="light">
                                    <div className="flex items-center gap-2">
                                        <Sun className="h-4 w-4 text-yellow-500" />
                                        <span>{t('light')}</span>
                                    </div>
                                </SelectItem>
                                <SelectItem value="dark">
                                    <div className="flex items-center gap-2">
                                        <Moon className="h-4 w-4 text-blue-400" />
                                        <span>{t('dark')}</span>
                                    </div>
                                </SelectItem>
                                <SelectItem value="system">
                                    <div className="flex items-center gap-2">
                                        <Palette className="h-4 w-4 text-muted-foreground" />
                                        <span>{t('system') || 'System'}</span>
                                    </div>
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {/* Language Section */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 text-blue-500 dark:text-blue-400">
                            <Globe className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('language')}</h2>
                    </div>

                    <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                        <div className="flex flex-col gap-0.5">
                            <Label className="text-base font-medium">{t('language')}</Label>
                        </div>
                        <Select value={i18n.language.startsWith('it') ? 'it' : 'en'} onValueChange={changeLanguage}>
                            <SelectTrigger className="w-[160px] sm:w-[180px]">
                                <SelectValue placeholder={t('language')}>
                                    {i18n.language.startsWith('it') ? '🇮🇹 Italiano' : '🇬🇧 English'}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="en">🇬🇧 English</SelectItem>
                                <SelectItem value="it">🇮🇹 Italiano</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {/* Game Section */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/20 text-green-500 dark:text-green-400">
                            <Target className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('game') || 'Gioco'}</h2>
                    </div>

                    <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                            <div className="flex flex-col gap-0.5">
                                <Label htmlFor="show-best-move" className="text-base font-medium cursor-pointer">
                                    {t('showBestMove') || 'Mostra migliore mossa'}
                                </Label>
                                <span className="text-sm text-muted-foreground">
                                    {t('showBestMoveDescription') || 'Mostra freccia e suggerimento della mossa migliore'}
                                </span>
                            </div>
                            <Switch
                                id="show-best-move"
                                checked={showBestMove}
                                onCheckedChange={setShowBestMove}
                            />
                        </div>

                        {/* Hint / Suggestion Strength */}
                        <div className="flex flex-col gap-3 p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex flex-col gap-0.5">
                                    <div className="flex items-center gap-2">
                                        <Lightbulb className="h-4 w-4 text-amber-500" />
                                        <Label className="text-base font-medium">
                                            {t('hintStrength')}
                                        </Label>
                                    </div>
                                    <span className="text-sm text-muted-foreground">
                                        {t('hintStrengthDescription')}
                                    </span>
                                </div>
                                <Select
                                    value={String(hintStrength)}
                                    onValueChange={(val) => setHintStrength(Number(val))}
                                >
                                    <SelectTrigger className="w-[160px] sm:w-[180px] shrink-0">
                                        <SelectValue>
                                            {t(getHintStrengthLevel(hintStrength).labelKey)}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {HINT_STRENGTH_LEVELS.map(level => (
                                            <SelectItem key={level.value} value={String(level.value)}>
                                                <div className="flex flex-col">
                                                    <span className="font-medium">{t(level.labelKey)}</span>
                                                </div>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Selected level details */}
                            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-3 flex flex-col gap-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                                        {t(getHintStrengthLevel(hintStrength).labelKey)}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        {getHintStrengthLevel(hintStrength).elo ? (
                                            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                                                ~{getHintStrengthLevel(hintStrength).elo} ELO
                                            </span>
                                        ) : (
                                            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                                                MAX ELO
                                            </span>
                                        )}
                                        <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-muted text-muted-foreground border">
                                            depth {getHintStrengthLevel(hintStrength).depth}
                                        </span>
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {t(getHintStrengthLevel(hintStrength).descKey)}
                                </p>
                                <p className="text-xs font-medium text-green-600 dark:text-green-400">
                                    ✓ {t(getHintStrengthLevel(hintStrength).recommendedForKey)}
                                </p>
                            </div>
                        </div>

                        {/* Move Annotations */}
                        <div className="flex flex-col gap-3 p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                            <div className="flex items-center justify-between">
                                <div className="flex flex-col gap-0.5">
                                    <div className="flex items-center gap-2">
                                        <span className="text-base font-mono font-bold text-muted-foreground">??</span>
                                        <Label htmlFor="annotations-enabled" className="text-base font-medium cursor-pointer">
                                            {t('moveAnnotations')}
                                        </Label>
                                    </div>
                                    <span className="text-sm text-muted-foreground">
                                        {t('moveAnnotationsDescription')}
                                    </span>
                                </div>
                                <Switch
                                    id="annotations-enabled"
                                    checked={annotationsEnabled}
                                    onCheckedChange={setAnnotationsEnabled}
                                />
                            </div>

                            {annotationsEnabled && (
                                <div className="flex items-center justify-between pt-1">
                                    <div className="flex flex-col gap-0.5">
                                        <Label className="text-sm font-medium">
                                            {t('annotationMode')}
                                        </Label>
                                        <span className="text-xs text-muted-foreground font-mono">
                                            {annotationMode === 'serious' && '?? !!'}
                                            {annotationMode === 'standard' && '?? ? ! !!'}
                                            {annotationMode === 'all' && '?? ? ?! !? ! !!'}
                                        </span>
                                    </div>
                                    <Select
                                        value={annotationMode}
                                        onValueChange={(val) => setAnnotationMode(val as 'all' | 'standard' | 'serious')}
                                    >
                                        <SelectTrigger className="w-[160px] sm:w-[180px] shrink-0">
                                            <SelectValue>
                                                {annotationMode === 'serious' && t('annotationModeSerious')}
                                                {annotationMode === 'standard' && t('annotationModeStandard')}
                                                {annotationMode === 'all' && t('annotationModeAll')}
                                            </SelectValue>
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="serious">
                                                <div className="flex flex-col">
                                                    <span className="font-medium">{t('annotationModeSerious')}</span>
                                                    <span className="text-xs text-muted-foreground font-mono">?? !!</span>
                                                </div>
                                            </SelectItem>
                                            <SelectItem value="standard">
                                                <div className="flex flex-col">
                                                    <span className="font-medium">{t('annotationModeStandard')}</span>
                                                    <span className="text-xs text-muted-foreground font-mono">?? ? ! !!</span>
                                                </div>
                                            </SelectItem>
                                            <SelectItem value="all">
                                                <div className="flex flex-col">
                                                    <span className="font-medium">{t('annotationModeAll')}</span>
                                                    <span className="text-xs text-muted-foreground font-mono">?? ? ?! !? ! !!</span>
                                                </div>
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Sound & Haptics Section */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-pink-500/20 to-rose-500/20 text-pink-500 dark:text-pink-400">
                            <Volume2 className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('soundAndHaptics') || 'Suoni e Feedback'}</h2>
                    </div>

                    <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                            <div className="flex flex-col gap-0.5">
                                <Label htmlFor="sound-enabled" className="text-base font-medium cursor-pointer">
                                    {t('soundEffects') || 'Effetti Sonori'}
                                </Label>
                                <span className="text-sm text-muted-foreground">
                                    {t('soundEffectsDesc') || 'Abilita i suoni di gioco'}
                                </span>
                            </div>
                            <Switch
                                id="sound-enabled"
                                checked={soundEnabled}
                                onCheckedChange={setSoundEnabled}
                            />
                        </div>

                        <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                            <div className="flex flex-col gap-0.5">
                                <Label htmlFor="haptics-enabled" className="text-base font-medium cursor-pointer">
                                    {t('hapticFeedback') || 'Feedback Tattile'}
                                </Label>
                                <span className="text-sm text-muted-foreground">
                                    {t('hapticFeedbackDesc') || 'Vibrazione durante il gioco'}
                                </span>
                            </div>
                            <Switch
                                id="haptics-enabled"
                                checked={hapticsEnabled}
                                onCheckedChange={setHapticsEnabled}
                                disabled={!isHapticsSupported}
                            />
                        </div>
                    </div>
                </div>

                {/* AI Settings Section */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-violet-500/20 to-indigo-500/20 text-violet-500 dark:text-violet-400">
                            <Bot className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('aiSettings')}</h2>
                    </div>

                    <div className="flex flex-col gap-3">
                        {/* API Key */}
                        <div className="flex flex-col gap-2 p-4 rounded-lg bg-muted/50">
                            <div className="flex items-center justify-between">
                                <Label className="text-base font-medium">{t('apiKeyLabel')}</Label>
                                {apiKey && !editingKey && (
                                    <button
                                        onClick={() => setEditingKey(true)}
                                        className="text-xs text-primary hover:underline"
                                    >
                                        {t('changeApiKey')}
                                    </button>
                                )}
                            </div>

                            {!apiKey && !editingKey ? (
                                <div className="space-y-2">
                                    <p className="text-sm text-amber-600 dark:text-amber-400">{t('apiKeyMissing')}</p>
                                    <button
                                        onClick={() => setEditingKey(true)}
                                        className="text-sm text-primary hover:underline"
                                    >
                                        + {t('apiKeyLabel')}
                                    </button>
                                </div>
                            ) : editingKey || !apiKey ? (
                                <div className="space-y-2">
                                    <div className="relative">
                                        <input
                                            type={showKey ? 'text' : 'password'}
                                            value={apiKeyInput}
                                            onChange={(e) => setApiKeyInput(e.target.value)}
                                            placeholder={t('apiKeyPlaceholder')}
                                            className="w-full px-3 py-2 pr-10 bg-background border border-border rounded-lg text-sm font-mono
                                                       focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowKey(v => !v)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                                        >
                                            {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={saveAiSettings}
                                            className="px-3 py-1.5 text-sm font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                                        >
                                            {t('saveApiKey')}
                                        </button>
                                        {editingKey && (
                                            <button
                                                onClick={() => { setEditingKey(false); setApiKeyInput(apiKey); }}
                                                className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                                            >
                                                {t('cancel')}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-mono text-muted-foreground">
                                        {apiKey.substring(0, 6)}{'•'.repeat(Math.min(apiKey.length - 6, 20))}
                                    </span>
                                    {keySaved && <Check className="w-4 h-4 text-green-500" />}
                                </div>
                            )}

                            <p className="text-xs text-muted-foreground">{t('apiKeyDesc')}</p>

                            {/* How to get API key */}
                            <a
                                href="https://ilgalghi.github.io/app/caissachess/how-to-get-api-key"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 text-xs text-primary hover:underline w-fit"
                            >
                                <ExternalLink className="w-3 h-3" />
                                {t('howToGetApiKey')}
                            </a>
                        </div>

                        {/* Model selection — only shown when key is set */}
                        {apiKey && (
                            <>
                                <div className="flex flex-col gap-2 p-4 rounded-lg bg-muted/50">
                                    <div className="flex flex-col gap-0.5">
                                        <Label className="text-base font-medium">{t('defaultModel')}</Label>
                                        <span className="text-xs text-muted-foreground">{t('defaultModelDesc')}</span>
                                    </div>
                                    <Select
                                        value={defaultModel}
                                        onValueChange={(val) => {
                                            setDefaultModel(val);
                                            localStorage.setItem('GEMINI_DEFAULT_MODEL', val);
                                            geminiService.init(apiKey, val, analysisModel);
                                        }}
                                    >
                                        <SelectTrigger className="w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {GEMINI_MODELS.map(m => (
                                                <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="flex flex-col gap-2 p-4 rounded-lg bg-muted/50">
                                    <div className="flex flex-col gap-0.5">
                                        <Label className="text-base font-medium">{t('analysisModel')}</Label>
                                        <span className="text-xs text-muted-foreground">{t('analysisModelDesc')}</span>
                                    </div>
                                    <Select
                                        value={analysisModel}
                                        onValueChange={(val) => {
                                            setAnalysisModel(val);
                                            localStorage.setItem('GEMINI_ANALYSIS_MODEL', val);
                                            geminiService.init(apiKey, defaultModel, val);
                                        }}
                                    >
                                        <SelectTrigger className="w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {GEMINI_MODELS.map(m => (
                                                <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* About Section */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 text-purple-500 dark:text-purple-400">
                            <Info className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('about') || 'Informazioni'}</h2>
                    </div>

                    <div className="space-y-3">
                        {onOpenHelp && (
                            <button 
                                onClick={onOpenHelp}
                                className="w-full flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors text-left"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="bg-primary/10 p-1.5 rounded-full text-primary">
                                        <HelpCircle className="h-4 w-4" />
                                    </div>
                                    <span className="font-medium">{t('help') || 'Guida / Tutorial'}</span>
                                </div>
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            </button>
                        )}
                        <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                            <div className="flex items-center gap-3">
                                <span className="text-2xl">♟️</span>
                                <div>
                                    <p className="font-semibold">{APP_NAME}</p>
                                    <p className="text-xs text-muted-foreground">AI-Powered Chess Tutor</p>
                                </div>
                            </div>
                            <span className="px-3 py-1 text-sm font-mono rounded-full bg-primary/10 text-primary border border-primary/20">
                                v{APP_VERSION}
                            </span>
                        </div>

                        <button className="w-full flex items-center justify-between p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors text-left">
                            <div className="flex items-center gap-3">
                                <Github className="h-5 w-5 text-muted-foreground" />
                                <span className="text-sm">GitHub Repository</span>
                            </div>
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="mt-auto pt-6 text-center">
                <p className="text-sm text-muted-foreground flex items-center justify-center gap-1.5">
                    Made with <Heart className="h-3.5 w-3.5 text-red-500 fill-red-500 animate-pulse" /> by Leonardo
                </p>
                <p className="text-xs text-muted-foreground/60 mt-1">
                    © {new Date().getFullYear()} {APP_NAME}. All rights reserved.
                </p>
            </div>
        </div>
    );
};
