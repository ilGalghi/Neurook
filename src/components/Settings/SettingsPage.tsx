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
import { Moon, Sun, Palette, Globe, Info, Heart, Github, ChevronRight, Target, HelpCircle, Volume2 } from 'lucide-react';
import { audioService } from '@/lib/audio';
import { hapticsService } from '@/lib/haptics';
import { useState, useEffect } from 'react';

// Versione dell'app - presa direttamente per semplicità
const APP_VERSION = "0.0.9";
const APP_NAME = "Caissa-Node";

interface SettingsPageProps {
    theme: 'light' | 'dark' | 'system';
    setTheme: (theme: 'light' | 'dark' | 'system') => void;
    showBestMove: boolean;
    setShowBestMove: (value: boolean) => void;
    onOpenHelp?: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ theme, setTheme, showBestMove, setShowBestMove, onOpenHelp }) => {
    const { t, i18n } = useTranslation();
    const [soundEnabled, setSoundEnabled] = useState(!audioService.isMuted());
    const [hapticsEnabled, setHapticsEnabled] = useState(hapticsService.isEnabled());
    const isHapticsSupported = hapticsService.isSupported();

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
                        <Select value={i18n.language} onValueChange={changeLanguage}>
                            <SelectTrigger className="w-[160px] sm:w-[180px]">
                                <SelectValue placeholder={t('language')}>
                                    {i18n.language === 'it' ? '🇮🇹 Italiano' : '🇬🇧 English'}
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
