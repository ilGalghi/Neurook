import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { Button } from '@/components/ui/button';
import { Sparkles, Crown, ChevronRight } from 'lucide-react';

interface ExperienceLevel {
    difficulty: number;
    rating: number;
    emoji: string;
    labelKey: string;
    descKey: string;
}

const EXPERIENCE_LEVELS: ExperienceLevel[] = [
    { difficulty: 0,  rating: 800,  emoji: '🌱', labelKey: 'expBeginner',     descKey: 'expBeginnerDesc'     },
    { difficulty: 5,  rating: 1200, emoji: '♟️', labelKey: 'expCasual',       descKey: 'expCasualDesc'       },
    { difficulty: 10, rating: 1600, emoji: '⚔️', labelKey: 'expIntermediate', descKey: 'expIntermediateDesc' },
    { difficulty: 15, rating: 2000, emoji: '🏆', labelKey: 'expAdvanced',     descKey: 'expAdvancedDesc'     },
];

interface OnboardingScreenProps {
    onComplete: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
    const { t } = useTranslation();
    const { setPlayerName, setOnboardingComplete, setDefaultDifficulty, setInitialRating } = usePlayerStats();
    const [name, setName] = useState('');
    const [step, setStep] = useState<1 | 2>(1);
    const [selectedDifficulty, setSelectedDifficulty] = useState<number | null>(null);
    const [isAnimating, setIsAnimating] = useState(false);

    const handleNameContinue = () => {
        if (name.trim()) setStep(2);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && name.trim()) handleNameContinue();
    };

    const handleLevelSelect = (difficulty: number) => {
        setSelectedDifficulty(difficulty);
    };

    const handleComplete = () => {
        if (selectedDifficulty === null) return;
        const level = EXPERIENCE_LEVELS.find(l => l.difficulty === selectedDifficulty)!;
        setIsAnimating(true);
        setPlayerName(name.trim());
        setDefaultDifficulty(selectedDifficulty);
        setInitialRating(level.rating);
        setOnboardingComplete();
        setTimeout(() => onComplete(), 300);
    };

    return (
        <div
            className={`fixed inset-0 z-50 flex items-center justify-center bg-background transition-opacity duration-300 ${isAnimating ? 'opacity-0' : 'opacity-100'}`}
            style={{
                paddingTop: 'env(safe-area-inset-top)',
                paddingBottom: 'env(safe-area-inset-bottom)',
                paddingLeft: 'env(safe-area-inset-left)',
                paddingRight: 'env(safe-area-inset-right)'
            }}
        >
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 -left-20 w-72 h-72 bg-primary/10 rounded-full blur-3xl" />
                <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
            </div>

            <div className="relative flex flex-col items-center gap-8 p-8 max-w-md w-full animate-in fade-in slide-in-from-bottom-4 duration-500">

                {/* Logo */}
                <div className="flex flex-col items-center gap-4">
                    <div className="relative">
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center border border-primary/20 shadow-lg shadow-primary/10">
                            <img src="/logo/web/icon-192.png" alt="Caissa Node" className="w-14 h-14 rounded-xl" />
                        </div>
                        <div className="absolute -top-2 -right-2 p-1.5 rounded-lg bg-yellow-500/20 text-yellow-500">
                            <Crown className="w-4 h-4" />
                        </div>
                    </div>
                    <div className="text-center">
                        <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
                            {t('welcome')}
                        </h1>
                        <p className="text-muted-foreground mt-1 flex items-center justify-center gap-2">
                            <Sparkles className="w-4 h-4 text-primary" />
                            {t('welcomeSubtitle')}
                        </p>
                    </div>
                </div>

                {/* Step indicator */}
                <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full transition-colors ${step === 1 ? 'bg-primary' : 'bg-primary/40'}`} />
                    <div className={`w-2 h-2 rounded-full transition-colors ${step === 2 ? 'bg-primary' : 'bg-muted-foreground/30'}`} />
                </div>

                {/* Step 1 — Name */}
                {step === 1 && (
                    <div className="w-full space-y-4 animate-in fade-in duration-300">
                        <label className="block text-sm font-medium text-center text-muted-foreground">
                            {t('whatsYourName')}
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="..."
                            maxLength={20}
                            autoFocus
                            className="w-full px-4 py-3 text-lg text-center bg-muted/50 border border-border rounded-xl
                                       focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent
                                       placeholder:text-muted-foreground/50 transition-all duration-200"
                        />
                        <Button
                            onClick={handleNameContinue}
                            disabled={!name.trim()}
                            size="lg"
                            className="w-full py-6 text-lg font-semibold rounded-xl bg-gradient-to-r from-primary to-primary/80
                                       hover:from-primary/90 hover:to-primary/70 transition-all duration-300
                                       disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-primary/20"
                        >
                            {t('continue')} <ChevronRight className="ml-1 w-5 h-5" />
                        </Button>
                    </div>
                )}

                {/* Step 2 — Experience level */}
                {step === 2 && (
                    <div className="w-full space-y-4 animate-in fade-in duration-300">
                        <div className="text-center">
                            <p className="text-sm font-medium text-muted-foreground">{t('expLevelQuestion', 'Qual è il tuo livello scacchistico?')}</p>
                            <p className="text-xs text-muted-foreground/60 mt-1">{t('expLevelHonest', 'Sii onesto — ti aiuterà a trovare la difficoltà giusta 🤞')}</p>
                        </div>

                        <div className="flex flex-col gap-2">
                            {EXPERIENCE_LEVELS.map((level) => (
                                <button
                                    key={level.difficulty}
                                    onClick={() => handleLevelSelect(level.difficulty)}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all duration-200
                                        ${selectedDifficulty === level.difficulty
                                            ? 'border-primary bg-primary/10 shadow-md shadow-primary/10'
                                            : 'border-border bg-muted/30 hover:border-primary/50 hover:bg-muted/50'
                                        }`}
                                >
                                    <span className="text-2xl">{level.emoji}</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold text-sm">{t(level.labelKey)}</span>
                                            <span className="text-xs text-muted-foreground font-mono">ELO {level.rating}</span>
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-0.5">{t(level.descKey)}</p>
                                    </div>
                                    {selectedDifficulty === level.difficulty && (
                                        <div className="w-2 h-2 rounded-full bg-primary shrink-0" />
                                    )}
                                </button>
                            ))}
                        </div>

                        <Button
                            onClick={handleComplete}
                            disabled={selectedDifficulty === null}
                            size="lg"
                            className="w-full py-6 text-lg font-semibold rounded-xl bg-gradient-to-r from-primary to-primary/80
                                       hover:from-primary/90 hover:to-primary/70 transition-all duration-300
                                       disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-primary/20"
                        >
                            {t('startPlaying', 'Inizia a giocare')} 🎉
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
};
