import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chess, type Square } from 'chess.js';
import { Chessboard as ReactChessboardBase } from 'react-chessboard';
import { Button, CircularProgress, FullScreenDialog, Icon, LinearProgress } from '@/components/m3';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { useMainOpenings } from '@/hooks/useMainOpenings';
import { localOpeningName } from '@/lib/chess/openingNames';
import { OPENING_IDEAS } from '@/lib/chess/openingIdeas';
import { openingFamily } from '@/lib/chess/openingExplorer';
import { appLanguage } from '@/i18n';
import type { RepertoireEntry } from '@/lib/chess/repertoire';
import { audioService } from '@/lib/audio';
import { hapticsService } from '@/lib/haptics';
import { cn } from '@/lib/utils';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ReactChessboard = ReactChessboardBase as any;

const OPPONENT_DELAY = 450;
const CORRECTION_DELAY = 1300;

/**
 * Spaced-repetition review of the repertoire: the user plays their side of each
 * opening from memory, the other side is played automatically. A wrong move shows
 * the book move (arrow) and counts as a mistake; the result schedules the next review.
 */
export const RepertoireTrainer = ({ open, queue, onResult, onClose }: {
    open: boolean;
    /** Openings to review, in order (snapshot taken when the trainer opens). */
    queue: RepertoireEntry[];
    onResult: (name: string, perfect: boolean) => void;
    onClose: () => void;
}) => {
    const { t } = useTranslation();
    // The body only exists while open, so every session starts from a fresh state
    return (
        <FullScreenDialog open={open} onClose={onClose} title={t('repertoireReview')} maxWidth="sm:max-w-xl">
            <TrainerBody queue={queue} onResult={onResult} onClose={onClose} />
        </FullScreenDialog>
    );
};

const TrainerBody = ({ queue, onResult, onClose }: {
    queue: RepertoireEntry[];
    onResult: (name: string, perfect: boolean) => void;
    onClose: () => void;
}) => {
    const { t, i18n } = useTranslation();
    const { boardColors, colors } = useTheme();
    const main = useMainOpenings();
    const [index, setIndex] = useState(0);
    const [ply, setPly] = useState(0);
    const [mistakes, setMistakes] = useState(0);
    const [wrong, setWrong] = useState<{ expectedSan: string; from: string; to: string } | null>(null);
    const [selected, setSelected] = useState<Square | null>(null);
    const [results, setResults] = useState<boolean[]>([]);
    const reported = useRef(false);

    const entry = queue[index];
    const line = useMemo(() => main?.find(o => o.name === entry?.name), [main, entry]);
    const moves = useMemo(() => line?.moves ?? [], [line]);
    const owner = entry?.owner ?? 'w';
    const done = !!line && ply >= moves.length;
    const finished = index >= queue.length;

    // Position after `ply` book moves, and the next book move in from/to form
    const { fen, next } = useMemo(() => {
        const chess = new Chess();
        for (const san of moves.slice(0, ply)) chess.move(san);
        let nextMove: { from: string; to: string; san: string } | null = null;
        if (ply < moves.length) {
            const m = new Chess(chess.fen()).move(moves[ply]);
            nextMove = { from: m.from, to: m.to, san: m.san };
        }
        return { fen: chess.fen(), next: nextMove };
    }, [moves, ply]);
    const userTurn = !!next && (ply % 2 === 0 ? 'w' : 'b') === owner;

    // Opponent's book moves are played automatically
    useEffect(() => {
        if (!next || userTurn || wrong) return;
        const id = setTimeout(() => { audioService.play('move'); setPly(p => p + 1); }, OPPONENT_DELAY);
        return () => clearTimeout(id);
    }, [next, userTurn, wrong]);

    // After a wrong move, show the book move, then play it and continue
    useEffect(() => {
        if (!wrong) return;
        const id = setTimeout(() => { setWrong(null); setPly(p => p + 1); }, CORRECTION_DELAY);
        return () => clearTimeout(id);
    }, [wrong]);

    // Line completed: schedule the next review once
    useEffect(() => {
        if (!done || reported.current || !entry) return;
        reported.current = true;
        const perfect = mistakes === 0;
        onResult(entry.name, perfect);
        if (perfect) hapticsService.vibrateSuccess(); else hapticsService.vibrateNotify();
    }, [done, entry, mistakes, onResult]);

    const tryMove = (from: string, to: string): boolean => {
        if (!userTurn || !next || wrong || done) return false;
        let san: string;
        try {
            san = new Chess(fen).move({ from, to, promotion: 'q' }).san;
        } catch {
            return false; // illegal: piece snaps back, not a repertoire mistake
        }
        setSelected(null);
        if (san === next.san) {
            audioService.play('move');
            hapticsService.vibrateMove();
            setPly(p => p + 1);
            return true;
        }
        setMistakes(m => m + 1);
        hapticsService.vibrateNotify();
        setWrong({ expectedSan: next.san, from: next.from, to: next.to });
        return false;
    };

    const onSquareClick = ({ square, piece }: { square: Square; piece: { pieceType: string } | null }) => {
        if (selected && selected !== square && tryMove(selected, square)) return;
        const own = piece && piece.pieceType[0] === owner;
        setSelected(own ? square : null);
    };

    const goNext = () => {
        setResults(r => [...r, mistakes === 0]);
        setIndex(i => i + 1); setPly(0); setMistakes(0); setWrong(null); setSelected(null);
        reported.current = false;
    };

    const lang = appLanguage(i18n.language);
    const idea = entry ? (OPENING_IDEAS[entry.name] ?? OPENING_IDEAS[openingFamily(entry.name)])?.[lang] : undefined;
    const squareStyles: Record<string, React.CSSProperties> = {};
    if (selected) squareStyles[selected] = { background: `color-mix(in srgb, ${colors.primary} 40%, transparent)` };
    const arrows = wrong ? [{ startSquare: wrong.from, endSquare: wrong.to, color: 'rgba(255,170,0,0.85)' }] : [];
    const perfectCount = results.filter(Boolean).length;

    return (
            <div className="flex flex-col gap-4 p-4">
                {!main ? (
                    <div className="flex justify-center py-10"><CircularProgress /></div>
                ) : finished ? (
                    <div className="flex flex-col items-center gap-3 py-8 text-center animate-fade-in">
                        <span className="flex size-16 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                            <Icon name="event_repeat" size={32} />
                        </span>
                        <p className="text-headline-small">{t('repertoireSessionDone')}</p>
                        <p className="text-body-large text-on-surface-variant">{t('repertoireSessionSummary', { perfect: perfectCount, total: results.length })}</p>
                        <Button onClick={onClose} className="mt-2">{t('close')}</Button>
                    </div>
                ) : (
                    <>
                        <LinearProgress value={(index / Math.max(1, queue.length)) * 100} className="h-1.5" />
                        <div>
                            <p className="text-label-large text-on-surface-variant">
                                {t('repertoireProgress', { current: index + 1, total: queue.length })} · {owner === 'w' ? t('repertoireAsWhite') : t('repertoireAsBlack')}
                            </p>
                            <p className="text-title-large">{localOpeningName(entry?.name)}</p>
                        </div>

                        <div className="mx-auto aspect-square w-full max-w-[480px] overflow-hidden rounded-lg shadow-elevation-1">
                            <ReactChessboard
                                options={{
                                    id: 'neurook-repertoire-board',
                                    position: fen,
                                    boardOrientation: owner === 'w' ? 'white' : 'black',
                                    onPieceDrop: ({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }) =>
                                        targetSquare ? tryMove(sourceSquare, targetSquare) : false,
                                    onSquareClick,
                                    canDragPiece: ({ piece }: { piece: { pieceType: string } }) => userTurn && piece.pieceType[0] === owner,
                                    arrows,
                                    squareStyles,
                                    darkSquareStyle: { backgroundColor: boardColors.dark },
                                    lightSquareStyle: { backgroundColor: boardColors.light },
                                }}
                            />
                        </div>

                        <div
                            className={cn(
                                'flex min-h-14 items-center gap-3 rounded-lg px-4 py-3 text-body-medium transition-colors',
                                wrong ? 'bg-error-container text-on-error-container'
                                    : done ? (mistakes === 0 ? 'bg-success-container text-on-success-container' : 'bg-warning-container text-on-warning-container')
                                        : 'bg-surface-container text-on-surface',
                            )}
                            aria-live="polite"
                        >
                            <Icon name={wrong ? 'close' : done ? (mistakes === 0 ? 'check_circle' : 'warning') : userTurn ? 'chess_knight' : 'hourglass_empty'} size={22} />
                            <span className="flex-1">
                                {wrong ? t('repertoireWrong', { move: wrong.expectedSan })
                                    : done ? (mistakes === 0 ? t('repertoirePerfect') : t('repertoireWithMistakes', { count: mistakes }))
                                        : userTurn ? t('repertoireYourMove') : t('repertoireOpponentMove')}
                            </span>
                            <span className="font-mono text-label-medium opacity-70">{Math.min(ply, moves.length)}/{moves.length}</span>
                        </div>

                        {done && (
                            <div className="flex flex-col gap-3 animate-fade-in">
                                {idea && <p className="text-body-medium text-on-surface-variant">{idea}</p>}
                                <Button icon={index + 1 < queue.length ? 'chevron_right' : 'check'} onClick={goNext} className="self-end">
                                    {index + 1 < queue.length ? t('repertoireNext') : t('repertoireFinish')}
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </div>
    );
};
