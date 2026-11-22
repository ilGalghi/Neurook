import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useGameSessions } from '@/hooks/useGameSessions';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { buildPgn } from '@/lib/exportPgn';
import { PgnActions } from '@/components/PgnActions';
import { Card, Icon, IconButton } from '@/components/m3';
import { MiniBoard } from '@/components/Home/MiniBoard';
import { NewGameForm } from '@/components/Home/NewGameDialog';
import { difficultyLabel } from '@/lib/chess/eval';

interface PlayLobbyProps {
    difficulty: number;
    onDifficultyChange: (d: number) => void;
    onStart: (color: 'w' | 'b') => void;
    onResume: (sessionId: string) => void;
}

const movesCount = (pgn: string) => pgn.replace(/\[[^\]]*\]/g, ' ').split(/\s+/).filter(t => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)).length;

const relative = (ts: number, t: TFunction) => {
    const m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return t('justNow');
    if (m < 60) return t('minutesAgo', { count: m });
    if (m < 1440) return t('hoursAgo', { count: Math.floor(m / 60) });
    return t('daysAgo', { count: Math.floor(m / 1440) });
};

/**
 * "Play" destination when no game is open: start a new game or resume one.
 * (The board is only shown for an actual, saved game session.)
 */
export const PlayLobby = ({ difficulty, onDifficultyChange, onStart, onResume }: PlayLobbyProps) => {
    const { t } = useTranslation();
    const { sessions, deleteSession } = useGameSessions();
    const { stats } = usePlayerStats();
    const ongoing = sessions.filter(s => !s.isComplete);

    return (
        <div className="mx-auto flex w-full max-w-3xl animate-page-in flex-col gap-6 pb-8">
            <header className="px-2 pt-6 md:pt-10">
                <h1 className="text-headline-large text-on-surface">{t('play')}</h1>
                <p className="mt-1 text-body-large text-on-surface-variant">{t('playLobbyDesc')}</p>
            </header>

            <Card variant="filled" className="rounded-xl bg-surface-container p-5 [--field-bg:var(--md-sys-color-surface-container)]">
                <h2 className="mb-4 flex items-center gap-2 text-title-medium text-on-surface">
                    <Icon name="add" className="text-primary" /> {t('newGame')}
                </h2>
                <NewGameForm difficulty={difficulty} onDifficultyChange={onDifficultyChange} onSelectColor={onStart} />
            </Card>

            {ongoing.length > 0 && (
                <section className="flex flex-col gap-3">
                    <h2 className="px-2 text-title-medium text-on-surface">{t('ongoingGames')}</h2>
                    <Card variant="filled" className="overflow-hidden rounded-xl bg-surface-container">
                        {ongoing.map((s, i) => (
                            <div key={s.id} className={i > 0 ? 'border-t border-outline-variant' : ''}>
                                <div className="flex items-center gap-1 pr-2">
                                    <button
                                        type="button"
                                        data-resume
                                        onClick={() => onResume(s.id)}
                                        className="state-layer flex min-w-0 flex-1 items-center gap-4 px-4 py-3 text-left"
                                    >
                                        <div className="size-14 shrink-0 overflow-hidden rounded-sm">
                                            <MiniBoard fen={s.fen} orientation={s.playerColor} />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-body-large text-on-surface">{difficultyLabel(s.difficulty, t)}</p>
                                            <p className="flex items-center gap-1.5 text-body-small text-on-surface-variant">
                                                <span className={'inline-block size-2 rounded-full border border-outline ' + (s.playerColor === 'w' ? 'bg-white' : 'bg-neutral-900')} />
                                                {t('movesPlayed', { count: movesCount(s.pgn) })} · {relative(s.updatedAt, t)}
                                            </p>
                                        </div>
                                        <Icon name="play_arrow" filled className="text-primary" />
                                    </button>
                                    <PgnActions getPgn={() => buildPgn(s.pgn, { playerName: stats.playerName, playerColor: s.playerColor, difficulty: s.difficulty })} />
                                    <IconButton icon="delete" label={t('deleteGame')} onClick={() => deleteSession(s.id)} />
                                </div>
                            </div>
                        ))}
                    </Card>
                </section>
            )}
        </div>
    );
};
