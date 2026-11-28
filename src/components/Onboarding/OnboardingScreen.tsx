import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { DEFAULT_ANALYSIS_MODEL, DEFAULT_CHAT_MODEL, geminiService } from '@/lib/ai/gemini';
import { useGeminiModels } from '@/lib/ai/useGeminiModels';
import { Button, Icon, IconButton, Radio, SelectField, TextField, type IconName } from '@/components/m3';
import { cn } from '@/lib/utils';
import { RepertoirePicker } from '@/components/Repertoire/RepertoirePicker';
import { CALIBRATION_DIFFICULTY } from '@/lib/chess/eloEstimate';
import { localStore } from '@/lib/storage';
import { useBackupImport } from '@/components/Settings/useBackupImport';
import { BirthMonthField } from '@/components/AgeGate/BirthMonthField';
import { getBirthMonth, isCompleteDraft, setBirthMonth, useAiAllowed, type BirthMonthDraft } from '@/lib/age';

type LevelId = 'beginner' | 'casual' | 'intermediate' | 'advanced' | 'guess';

interface ExperienceLevel {
    id: LevelId;
    difficulty: number;
    /** null = unknown, estimated by the calibration game. */
    rating: number | null;
    icon: IconName;
    labelKey: string;
    descKey: string;
}

const EXPERIENCE_LEVELS: ExperienceLevel[] = [
    { id: 'beginner',     difficulty: 0,  rating: 800,  icon: 'chess_pawn',   labelKey: 'expBeginner',     descKey: 'expBeginnerDesc'     },
    { id: 'casual',       difficulty: 5,  rating: 1200, icon: 'chess_knight', labelKey: 'expCasual',       descKey: 'expCasualDesc'       },
    { id: 'intermediate', difficulty: 10, rating: 1600, icon: 'chess_king',   labelKey: 'expIntermediate', descKey: 'expIntermediateDesc' },
    { id: 'advanced',     difficulty: 15, rating: 2000, icon: 'trophy',       labelKey: 'expAdvanced',     descKey: 'expAdvancedDesc'     },
    { id: 'guess',        difficulty: CALIBRATION_DIFFICULTY, rating: null, icon: 'psychology', labelKey: 'expGuess', descKey: 'expGuessDesc' },
];

type Step = 'name' | 'level' | 'repertoire' | 'ai';

interface OnboardingScreenProps {
    /** calibrate: start the "Guess my ELO" game right away. */
    onComplete: (opts: { calibrate: boolean }) => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
    const { t } = useTranslation();
    const { setPlayerName, setOnboardingComplete, setDefaultDifficulty, setInitialRating, setCalibrationPending, setRepertoire } = usePlayerStats();
    const [name, setName] = useState('');
    const [stepIndex, setStepIndex] = useState(0);
    const [levelId, setLevelId] = useState<LevelId | null>(null);
    const [repertoire, setRepertoireDraft] = useState<Map<string, 'w' | 'b'>>(new Map());
    const [isAnimating, setIsAnimating] = useState(false);
    const [apiKey, setApiKey] = useState('');
    const [showKey, setShowKey] = useState(false);
    const [defaultModel, setDefaultModel] = useState(DEFAULT_CHAT_MODEL);
    const [analysisModel, setAnalysisModel] = useState(DEFAULT_ANALYSIS_MODEL);
    const [birth, setBirth] = useState<BirthMonthDraft>(() => getBirthMonth() ?? { year: null, month: null });
    const aiAllowed = useAiAllowed();
    // The repertoire step is skipped for beginners (no openings to choose yet);
    // the AI step only exists for a declared age of 18+ (Gemini API terms, see lib/age)
    const steps: Step[] = ['name', 'level', ...(levelId === 'beginner' ? [] : ['repertoire' as const]), ...(aiAllowed ? ['ai' as const] : [])];
    const step = steps[stepIndex];
    const total = steps.length;
    const isLast = stepIndex === total - 1;
    const next = () => setStepIndex(i => Math.min(i + 1, total - 1));
    const { models: availableModels } = useGeminiModels(step === 'ai' ? apiKey : '');
    // Reinstalled or new phone: restore a backup instead of starting from scratch
    const backupImport = useBackupImport({ fresh: true });

    const handleNameContinue = () => {
        if (!name.trim() || !isCompleteDraft(birth)) return;
        setBirthMonth(birth);
        next();
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') handleNameContinue();
    };

    /** Next step, or finish when this is the last one (no AI step under 18). */
    const advance = () => (isLast ? handleComplete(true) : next());

    const handleLevelContinue = () => {
        if (levelId !== null) advance();
    };

    const toggleRepertoire = (opening: string, owner: 'w' | 'b') => {
        setRepertoireDraft(prev => {
            const m = new Map(prev);
            if (m.has(opening)) m.delete(opening); else m.set(opening, owner);
            return m;
        });
    };

    const handleComplete = (skipKey = false) => {
        if (levelId === null) return;
        const level = EXPERIENCE_LEVELS.find(l => l.id === levelId)!;
        const calibrate = level.rating === null;
        setIsAnimating(true);
        setPlayerName(name.trim());
        setDefaultDifficulty(level.difficulty);
        // Provisional rating until the calibration game is played
        setInitialRating(level.rating ?? 1200);
        setCalibrationPending(calibrate);
        if (levelId !== 'beginner' && repertoire.size) {
            setRepertoire([...repertoire].map(([n, owner]) => ({ name: n, owner })));
        }
        setOnboardingComplete();

        if (!skipKey && aiAllowed && apiKey.trim()) {
            localStore.setItem('GEMINI_API_KEY', apiKey.trim());
            localStore.setItem('GEMINI_DEFAULT_MODEL', defaultModel);
            localStore.setItem('GEMINI_ANALYSIS_MODEL', analysisModel);
            geminiService.init(apiKey.trim(), defaultModel, analysisModel);
        }

        setTimeout(() => onComplete({ calibrate }), 300);
    };

    const stepTitles: Record<Step, { title: string; subtitle?: string }> = {
        name: { title: t('whatsYourName') },
        level: { title: t('expLevelQuestion'), subtitle: t('expLevelHonest') },
        repertoire: { title: t('repertoireStep'), subtitle: t('repertoireStepDesc') },
        ai: { title: t('aiKeyStep'), subtitle: t('aiKeyOptional') },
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
                    {stepIndex > 0 ? (
                        <IconButton icon="arrow_back" label={t('goBack')} onClick={() => setStepIndex(i => i - 1)} className="-ml-2" />
                    ) : <div className="size-10" />}
                    <div className="flex flex-1 items-center gap-1.5" aria-label={t('stepOf', { step: stepIndex + 1, total })}>
                        {steps.map((s, i) => (
                            <span
                                key={s}
                                className={cn(
                                    'h-1.5 flex-1 rounded-full transition-colors duration-500',
                                    i <= stepIndex ? 'bg-primary' : 'bg-secondary-container',
                                )}
                            />
                        ))}
                    </div>
                    <span className="w-10 text-right text-label-medium text-on-surface-variant">{stepIndex + 1}/{total}</span>
                </div>

                {/* Hero */}
                <div key={`hero-${step}`} className="flex animate-page-in flex-col gap-6 pt-6">
                    {step === 'name' && (
                        <div className="flex flex-col gap-5">
                            <div className="relative w-fit">
                                <div className="flex size-24 items-center justify-center rounded-xl bg-primary-container">
                                    <img src={`${import.meta.env.BASE_URL}logo/web/icon-192.png`} alt="Neurook" className="size-16 rounded-lg" />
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
                        <h2 className={cn(step === 'name' ? 'text-title-large' : 'text-headline-medium', 'text-on-surface')}>{stepTitles[step].title}</h2>
                        {stepTitles[step].subtitle && (
                            <p className="mt-1 text-body-medium text-on-surface-variant">{stepTitles[step].subtitle}</p>
                        )}
                    </div>

                    {/* Step 1 — Name */}
                    {step === 'name' && (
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
                    {step === 'name' && (
                        <BirthMonthField value={birth} onChange={setBirth} />
                    )}
                    {step === 'name' && (
                        <Button variant="text" icon="upload_file" onClick={backupImport.pick} className="-mt-2 w-fit self-start" data-restore-backup>
                            {t('onboardingRestore')}
                        </Button>
                    )}

                    {/* Step 2 — Experience level */}
                    {step === 'level' && (
                        <div role="radiogroup" className="flex flex-col gap-2">
                            {EXPERIENCE_LEVELS.map((level) => {
                                const selected = levelId === level.id;
                                return (
                                    <button
                                        key={level.id}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        data-level={level.id}
                                        onClick={() => setLevelId(level.id)}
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
                                                <span className="font-mono text-label-medium opacity-70">ELO {level.rating ?? '?'}</span>
                                            </div>
                                            <p className={cn('text-body-medium', selected ? 'opacity-80' : 'text-on-surface-variant')}>{t(level.descKey)}</p>
                                        </div>
                                        <Radio checked={selected} />
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Repertoire (not for beginners) */}
                    {step === 'repertoire' && (
                        <RepertoirePicker selected={new Set(repertoire.keys())} onToggle={toggleRepertoire} />
                    )}

                    {/* API Key */}
                    {step === 'ai' && (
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
                                        label={t(showKey ? 'hidePassword' : 'showPassword')}
                                        onClick={() => setShowKey(v => !v)}
                                    />
                                }
                            />

                            <a
                                href="https://ilgalghi.github.io/app/neurook/how-to-get-api-key"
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
                                        {availableModels.map(m => (
                                            <option key={m.value} value={m.value}>{m.label}</option>
                                        ))}
                                    </SelectField>
                                    <SelectField
                                        label={t('analysisModel')}
                                        supportingText={t('analysisModelDesc')}
                                        value={analysisModel}
                                        onChange={(e) => setAnalysisModel(e.target.value)}
                                    >
                                        {availableModels.map(m => (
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
                    {step === 'name' && (
                        <Button size="lg" trailingIcon="chevron_right" onClick={handleNameContinue} disabled={!name.trim() || !isCompleteDraft(birth)} className="pr-6">
                            {t('continue')}
                        </Button>
                    )}
                    {step === 'level' && (
                        isLast ? (
                            <Button size="lg" icon="play_arrow" onClick={handleLevelContinue} disabled={levelId === null} className="pl-6">
                                {t('startPlaying')}
                            </Button>
                        ) : (
                            <Button size="lg" trailingIcon="chevron_right" onClick={handleLevelContinue} disabled={levelId === null} className="pr-6">
                                {t('continue')}
                            </Button>
                        )
                    )}
                    {step === 'repertoire' && (
                        <>
                            {repertoire.size === 0 && (
                                <Button variant="text" size="lg" onClick={advance} className="px-4">{t('aiKeySkip')}</Button>
                            )}
                            {isLast ? (
                                <Button size="lg" icon="play_arrow" onClick={advance} disabled={repertoire.size === 0} className="pl-6">
                                    {t('startPlaying')}
                                </Button>
                            ) : (
                                <Button size="lg" trailingIcon="chevron_right" onClick={advance} disabled={repertoire.size === 0} className="pr-6">
                                    {repertoire.size ? t('repertoireContinue', { count: repertoire.size }) : t('continue')}
                                </Button>
                            )}
                        </>
                    )}
                    {step === 'ai' && (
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
            {backupImport.dialog}
        </div>
    );
};
