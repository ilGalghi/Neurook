import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { geminiService } from '@/lib/ai/gemini';
import { Button, Icon, IconButton, Radio, SelectField, TextField, type IconName } from '@/components/m3';
import { cn } from '@/lib/utils';

interface ExperienceLevel {
    difficulty: number;
    rating: number;
    icon: IconName;
    labelKey: string;
    descKey: string;
}

const EXPERIENCE_LEVELS: ExperienceLevel[] = [
    { difficulty: 0,  rating: 800,  icon: 'chess_pawn',   labelKey: 'expBeginner',     descKey: 'expBeginnerDesc'     },
    { difficulty: 5,  rating: 1200, icon: 'chess_knight', labelKey: 'expCasual',       descKey: 'expCasualDesc'       },
    { difficulty: 10, rating: 1600, icon: 'chess_king',   labelKey: 'expIntermediate', descKey: 'expIntermediateDesc' },
    { difficulty: 15, rating: 2000, icon: 'trophy',       labelKey: 'expAdvanced',     descKey: 'expAdvancedDesc'     },
];

const GEMINI_MODELS = [
    { value: 'gemini-3.1-pro-preview',      label: 'Gemini 3.1 Pro — SOTA reasoning ($2/$12)'         },
    { value: 'gemini-3-flash-preview',      label: 'Gemini 3 Flash — Intelligent + fast ($0.50/$3)'    },
    { value: 'gemini-2.5-flash',            label: 'Gemini 2.5 Flash — Balanced ($0.30/$2.50)'         },
    { value: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash Lite — Cost-efficient ($0.25/$1.50)' },
    { value: 'gemini-flash-lite-latest',    label: 'Gemini Flash-Lite Latest — Always updated ($0.10/$0.40)' },
];

interface OnboardingScreenProps {
    onComplete: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
    const { t } = useTranslation();
    const { setPlayerName, setOnboardingComplete, setDefaultDifficulty, setInitialRating } = usePlayerStats();
    const [name, setName] = useState('');
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [selectedDifficulty, setSelectedDifficulty] = useState<number | null>(null);
    const [isAnimating, setIsAnimating] = useState(false);
    const [apiKey, setApiKey] = useState('');
    const [showKey, setShowKey] = useState(false);
    const [defaultModel, setDefaultModel] = useState('gemini-2.5-flash');
    const [analysisModel, setAnalysisModel] = useState('gemini-3-flash-preview');

    const handleNameContinue = () => {
        if (name.trim()) setStep(2);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && name.trim()) handleNameContinue();
    };

    const handleLevelSelect = (difficulty: number) => {
        setSelectedDifficulty(difficulty);
    };

    const handleLevelContinue = () => {
        if (selectedDifficulty !== null) setStep(3);
    };

    const handleComplete = (skipKey = false) => {
        if (selectedDifficulty === null) return;
        const level = EXPERIENCE_LEVELS.find(l => l.difficulty === selectedDifficulty)!;
        setIsAnimating(true);
        setPlayerName(name.trim());
        setDefaultDifficulty(selectedDifficulty);
        setInitialRating(level.rating);
        setOnboardingComplete();

        if (!skipKey && apiKey.trim()) {
            localStorage.setItem('GEMINI_API_KEY', apiKey.trim());
            localStorage.setItem('GEMINI_DEFAULT_MODEL', defaultModel);
            localStorage.setItem('GEMINI_ANALYSIS_MODEL', analysisModel);
            geminiService.init(apiKey.trim(), defaultModel, analysisModel);
        }

        setTimeout(() => onComplete(), 300);
    };

    const stepTitles: Record<1 | 2 | 3, { title: string; subtitle?: string }> = {
        1: { title: t('whatsYourName') },
        2: { title: t('expLevelQuestion'), subtitle: t('expLevelHonest') },
        3: { title: t('aiKeyStep'), subtitle: t('aiKeyOptional') },
    };

    return (
        <div
            className={cn('fixed inset-0 z-50 flex flex-col overflow-y-auto bg-surface transition-opacity duration-300', isAnimating ? 'opacity-0' : 'opacity-100')}
            style={{
                paddingTop: 'env(safe-area-inset-top)',
                paddingBottom: 'env(safe-area-inset-bottom)',
                paddingLeft: 'env(safe-area-inset-left)',
                paddingRight: 'env(safe-area-inset-right)'
            }}
        >
            <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pb-6">
                {/* Top bar: back + step indicator */}
                <div className="flex h-16 items-center gap-2">
                    {step > 1 ? (
                        <IconButton icon="arrow_back" label={t('goBack')} onClick={() => setStep((step - 1) as 1 | 2)} className="-ml-2" />
                    ) : <div className="size-10" />}
                    <div className="flex flex-1 items-center gap-1.5" aria-label={t('stepOf', { step, total: 3 })}>
                        {[1, 2, 3].map(i => (
                            <span
                                key={i}
                                className={cn(
                                    'h-1.5 flex-1 rounded-full transition-colors duration-500',
                                    i <= step ? 'bg-primary' : 'bg-secondary-container',
                                )}
                            />
                        ))}
                    </div>
                    <span className="w-10 text-right text-label-medium text-on-surface-variant">{step}/3</span>
                </div>

                {/* Hero */}
                <div key={`hero-${step}`} className="flex animate-page-in flex-col gap-6 pt-6">
                    {step === 1 && (
                        <div className="flex flex-col gap-5">
                            <div className="relative w-fit">
                                <div className="flex size-24 items-center justify-center rounded-xl bg-primary-container">
                                    <img src="/logo/web/icon-192.png" alt="Caissa Node" className="size-16 rounded-lg" />
                                </div>
                                <span className="absolute -right-2 -top-2 flex size-9 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container shadow-elevation-1">
                                    <Icon name="wand_stars" size={20} />
                                </span>
                            </div>
                            <div>
                                <h1 className="text-display-small text-on-surface">{t('welcome')}</h1>
                                <p className="mt-2 text-body-large text-on-surface-variant">{t('welcomeSubtitle')}</p>
                            </div>
                        </div>
                    )}

                    <div>
                        <h2 className={cn(step === 1 ? 'text-title-large' : 'text-headline-medium', 'text-on-surface')}>{stepTitles[step].title}</h2>
                        {stepTitles[step].subtitle && (
                            <p className="mt-1 text-body-medium text-on-surface-variant">{stepTitles[step].subtitle}</p>
                        )}
                    </div>

                    {/* Step 1 — Name */}
                    {step === 1 && (
                        <TextField
                            label={t('nameLabel')}
                            leadingIcon="person"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            onKeyDown={handleKeyDown}
                            maxLength={20}
                            autoFocus
                            supportingText={`${name.length}/20`}
                        />
                    )}

                    {/* Step 2 — Experience level */}
                    {step === 2 && (
                        <div role="radiogroup" className="flex flex-col gap-2">
                            {EXPERIENCE_LEVELS.map((level) => {
                                const selected = selectedDifficulty === level.difficulty;
                                return (
                                    <button
                                        key={level.difficulty}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        onClick={() => handleLevelSelect(level.difficulty)}
                                        className={cn(
                                            'state-layer flex w-full items-center gap-4 rounded-lg p-4 text-left transition-colors duration-200',
                                            selected ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container text-on-surface',
                                        )}
                                    >
                                        <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-full', selected ? 'bg-secondary text-on-secondary' : 'bg-surface-container-highest text-on-surface-variant')}>
                                            <Icon name={level.icon} filled={selected} />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <span className="text-title-medium">{t(level.labelKey)}</span>
                                                <span className="font-mono text-label-medium opacity-70">ELO {level.rating}</span>
                                            </div>
                                            <p className={cn('text-body-medium', selected ? 'opacity-80' : 'text-on-surface-variant')}>{t(level.descKey)}</p>
                                        </div>
                                        <Radio checked={selected} />
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Step 3 — API Key */}
                    {step === 3 && (
                        <div className="flex flex-col gap-4">
                            <TextField
                                label={t('apiKeyLabel')}
                                leadingIcon="key"
                                type={showKey ? 'text' : 'password'}
                                value={apiKey}
                                onChange={(e) => setApiKey(e.target.value)}
                                placeholder={t('apiKeyPlaceholder')}
                                className="font-mono"
                                supportingText={t('apiKeyDesc')}
                                trailing={
                                    <IconButton
                                        icon={showKey ? 'visibility_off' : 'visibility'}
                                        label={showKey ? 'Hide' : 'Show'}
                                        onClick={() => setShowKey(v => !v)}
                                    />
                                }
                            />

                            <a
                                href="https://ilgalghi.github.io/app/caissachess/how-to-get-api-key"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="state-layer -ml-3 inline-flex h-10 w-fit items-center gap-2 rounded-full px-3 text-label-large text-primary"
                            >
                                <Icon name="open_in_new" size={18} />
                                {t('howToGetApiKey')}
                            </a>

                            {apiKey.trim() && (
                                <div className="flex flex-col gap-4 animate-fade-in">
                                    <SelectField
                                        label={t('defaultModel')}
                                        supportingText={t('defaultModelDesc')}
                                        value={defaultModel}
                                        onChange={(e) => setDefaultModel(e.target.value)}
                                    >
                                        {GEMINI_MODELS.map(m => (
                                            <option key={m.value} value={m.value}>{m.label}</option>
                                        ))}
                                    </SelectField>
                                    <SelectField
                                        label={t('analysisModel')}
                                        supportingText={t('analysisModelDesc')}
                                        value={analysisModel}
                                        onChange={(e) => setAnalysisModel(e.target.value)}
                                    >
                                        {GEMINI_MODELS.map(m => (
                                            <option key={m.value} value={m.value}>{m.label}</option>
                                        ))}
                                    </SelectField>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex-1" />

                {/* Bottom actions */}
                <div className="flex items-center justify-end gap-2 pt-8">
                    {step === 1 && (
                        <Button size="lg" trailingIcon="chevron_right" onClick={handleNameContinue} disabled={!name.trim()} className="pr-6">
                            {t('continue')}
                        </Button>
                    )}
                    {step === 2 && (
                        <Button size="lg" trailingIcon="chevron_right" onClick={handleLevelContinue} disabled={selectedDifficulty === null} className="pr-6">
                            {t('continue')}
                        </Button>
                    )}
                    {step === 3 && (
                        <>
                            <Button variant="text" size="lg" onClick={() => handleComplete(true)} className="px-4">
                                {t('aiKeySkip')}
                            </Button>
                            <Button size="lg" icon="play_arrow" onClick={() => handleComplete(false)} className="pl-6">
                                {t('startPlaying')}
                            </Button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
