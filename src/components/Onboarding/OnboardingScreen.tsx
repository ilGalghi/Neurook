import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { Button } from '@/components/ui/button';
import { Sparkles, Crown } from 'lucide-react';

interface OnboardingScreenProps {
    onComplete: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
    const { t } = useTranslation();
    const { setPlayerName, setOnboardingComplete } = usePlayerStats();
    const [name, setName] = useState('');
    const [isAnimating, setIsAnimating] = useState(false);

    const handleContinue = () => {
        if (name.trim()) {
            setIsAnimating(true);
            setPlayerName(name.trim());
            setOnboardingComplete();
            
            // Small delay for smooth transition
            setTimeout(() => {
                onComplete();
            }, 300);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && name.trim()) {
            handleContinue();
        }
    };

    return (
        <div 
            className={`fixed inset-0 z-50 flex items-center justify-center bg-background transition-opacity duration-300 ${
                isAnimating ? 'opacity-0' : 'opacity-100'
            }`}
            style={{ 
                paddingTop: 'env(safe-area-inset-top)',
                paddingBottom: 'env(safe-area-inset-bottom)',
                paddingLeft: 'env(safe-area-inset-left)',
                paddingRight: 'env(safe-area-inset-right)'
            }}
        >
            {/* Background decoration */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 -left-20 w-72 h-72 bg-primary/10 rounded-full blur-3xl" />
                <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
            </div>

            <div className="relative flex flex-col items-center gap-8 p-8 max-w-md w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Logo & Icon */}
                <div className="flex flex-col items-center gap-4">
                    <div className="relative">
                        <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center border border-primary/20 shadow-lg shadow-primary/10">
                            <img 
                                src="/logo/web/icon-192.png" 
                                alt="Caissa Node" 
                                className="w-16 h-16 rounded-xl"
                            />
                        </div>
                        <div className="absolute -top-2 -right-2 p-1.5 rounded-lg bg-yellow-500/20 text-yellow-500">
                            <Crown className="w-4 h-4" />
                        </div>
                    </div>
                    
                    <div className="text-center">
                        <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
                            {t('welcome')}
                        </h1>
                        <p className="text-muted-foreground mt-2 flex items-center justify-center gap-2">
                            <Sparkles className="w-4 h-4 text-primary" />
                            {t('welcomeSubtitle')}
                        </p>
                    </div>
                </div>

                {/* Name Input */}
                <div className="w-full space-y-4">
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
                </div>

                {/* Continue Button */}
                <Button
                    onClick={handleContinue}
                    disabled={!name.trim()}
                    size="lg"
                    className="w-full py-6 text-lg font-semibold rounded-xl bg-gradient-to-r from-primary to-primary/80 
                               hover:from-primary/90 hover:to-primary/70 transition-all duration-300
                               disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-primary/20"
                >
                    {t('continue')}
                </Button>
            </div>
        </div>
    );
};
