import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { Icon, CircularProgress } from '@/components/m3';
import { cn } from '@/lib/utils';
import { DIFFICULTY_OPTIONS, difficultyLabel } from '@/lib/chess/eval';
import { AvatarDisplay } from '@/components/Profile/AvatarPicker';
import { ENGINE_NAME } from '@/hooks/useStockfish';

interface GameHeaderProps {
    difficulty: number;
    gameActive: boolean;
    onDifficultyChange: (level: number) => void;
    orientation: 'white' | 'black';
    isEngineReady: boolean;
    /** True while the engine is to move. */
    engineToMove?: boolean;
}

const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

/** Opponent strip shown above the board: engine identity, strength selector and game clock. */
export const GameHeader = ({ difficulty, gameActive, onDifficultyChange, isEngineReady, engineToMove }: GameHeaderProps) => {
    const { t } = useTranslation();
    const [seconds, setSeconds] = useState(0);

    useEffect(() => {
        let interval: ReturnType<typeof setInterval>;
        if (gameActive) {
            interval = setInterval(() => setSeconds(s => s + 1), 1000);
        } else {
            setSeconds(0);
        }
        return () => clearInterval(interval);
    }, [gameActive]);

    return (
        <div className="flex w-full items-center gap-3 py-1">
            <div
                className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-md transition-colors',
                    isEngineReady ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-surface-container-highest text-on-surface-variant',
                )}
            >
                <Icon name="smart_toy" filled size={22} />
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-title-small text-on-surface">
                    {ENGINE_NAME}
                    {!isEngineReady && <span className="text-body-small text-on-surface-variant">{t('loading')}</span>}
                    {isEngineReady && engineToMove && gameActive && <CircularProgress size={14} className="text-tertiary" />}
                </div>
                {gameActive ? (
                    <div className="truncate text-body-small text-on-surface-variant">{difficultyLabel(difficulty, t)}</div>
                ) : (
                    <label className="relative -ml-1 inline-flex items-center rounded-xs pl-1 text-body-small text-primary">
                        <select
                            aria-label={t('opponentStrength')}
                            className="cursor-pointer appearance-none bg-transparent pr-5 font-medium outline-none [&>option]:bg-surface-container [&>option]:text-on-surface"
                            value={difficulty}
                            onChange={(e) => onDifficultyChange(Number(e.target.value))}
                        >
                            {DIFFICULTY_OPTIONS.map(v => (
                                <option key={v} value={v}>{difficultyLabel(v, t)}</option>
                            ))}
                        </select>
                        <Icon name="keyboard_arrow_down" size={16} className="pointer-events-none absolute right-0" />
                    </label>
                )}
            </div>
            <div
                className={cn(
                    'flex h-8 items-center gap-1.5 rounded-sm px-3 font-mono text-label-large tabular-nums transition-colors',
                    gameActive ? 'bg-surface-container-highest text-on-surface' : 'bg-surface-container text-on-surface-variant',
                )}
            >
                <Icon name="timer" size={16} />
                {formatTime(seconds)}
            </div>
        </div>
    );
};

/** Player strip shown below the board. */
export const PlayerStrip = ({ name, rating, avatarId, avatarColor, playerColor, toMove, gameActive }: {
    name: string;
    rating: number;
    avatarId: string;
    avatarColor: string;
    playerColor: 'w' | 'b';
    toMove: boolean;
    gameActive: boolean;
}) => {
    const { t } = useTranslation();
    return (
        <div className="flex w-full items-center gap-3 py-1">
            <AvatarDisplay avatarId={avatarId} colorId={avatarColor} size="sm" className="!rounded-md" />
            <div className="min-w-0 flex-1">
                <div className="truncate text-title-small text-on-surface">{name}</div>
                <div className="flex items-center gap-1.5 text-body-small text-on-surface-variant">
                    <span
                        className={cn('inline-block size-2.5 rounded-full border', playerColor === 'w' ? 'border-outline bg-white' : 'border-outline bg-neutral-900')}
                    />
                    {playerColor === 'w' ? t('white') : t('black')} · {rating}
                </div>
            </div>
            {gameActive && toMove && (
                <span className="flex h-8 items-center gap-1.5 rounded-sm bg-primary-container px-3 text-label-large text-on-primary-container animate-fade-in">
                    <span className="size-2 rounded-full bg-primary" />
                    {t('yourTurn')}
                </span>
            )}
        </div>
    );
};
