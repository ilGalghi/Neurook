import { Bot, Timer, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';

interface GameHeaderProps {
    difficulty: number;
    gameActive: boolean;
    onDifficultyChange: (level: number) => void;
    orientation: 'white' | 'black';
    isEngineReady: boolean;
}

export const GameHeader = ({ 
    difficulty, 
    gameActive,
    onDifficultyChange,
    isEngineReady
}: GameHeaderProps) => {
    const { t } = useTranslation();
    const [seconds, setSeconds] = useState(0);

    useEffect(() => {
        let interval: ReturnType<typeof setInterval>;
        
        if (gameActive) {
            interval = setInterval(() => {
                setSeconds(s => s + 1);
            }, 1000);
        } else {
            setSeconds(0);
        }

        return () => clearInterval(interval);
    }, [gameActive]);

    const formatTime = (totalSeconds: number) => {
        const minutes = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const getDifficultyLabel = (val: number) => {
        if (val === 24) return "MAX";
        // Map values to specific ELOs to match the selector options
        if (val === 0) return "ELO 800";
        if (val === 5) return "ELO 1200";
        if (val === 10) return "ELO 1600";
        if (val === 15) return "ELO 2000";
        if (val === 20) return "ELO 2500";
        
        // Fallback for intermediate values (linear interpolation)
        const elo = 800 + (val / 20) * (2500 - 800);
        return `ELO ${Math.floor(elo)}`;
    };

    return (
        <div className="w-full bg-card/50 border rounded-lg p-3 flex items-center justify-between mb-2 shadow-sm backdrop-blur-sm">
            <div className="flex items-center gap-3">
                <div className={`p-2 rounded-full ${isEngineReady ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    <Bot className="w-6 h-6" />
                </div>
                <div className="flex flex-col">
                    <div className="font-bold text-sm flex items-center gap-2">
                        Stockfish 16
                        {!isEngineReady && <span className="text-[10px] text-muted-foreground font-normal">({t('loading') || 'Loading...'})</span>}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Trophy className="w-3 h-3" />
                        <span>{getDifficultyLabel(difficulty)}</span>
                    </div>
                </div>
            </div>

            <div className="flex flex-col items-end gap-1">
                 <div className="flex items-center gap-1.5 font-mono text-sm bg-background/50 px-2 py-1 rounded border">
                    <Timer className="w-3 h-3 text-muted-foreground" />
                    <span>{formatTime(seconds)}</span>
                </div>
                
                {/* Compact Difficulty Selector */}
                {!gameActive && (
                     <select 
                        className="text-[10px] bg-transparent border-none text-muted-foreground hover:text-foreground cursor-pointer focus:ring-0 p-0 text-right"
                        value={difficulty}
                        onChange={(e) => onDifficultyChange(Number(e.target.value))}
                    >
                        <option value={0}>Level 1 (800)</option>
                        <option value={5}>Level 5 (1200)</option>
                        <option value={10}>Level 10 (1600)</option>
                        <option value={15}>Level 15 (2000)</option>
                        <option value={20}>Level 20 (2500)</option>
                        <option value={24}>MAX Strength</option>
                    </select>
                )}
            </div>
        </div>
    );
};
