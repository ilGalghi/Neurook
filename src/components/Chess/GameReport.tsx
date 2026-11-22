import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { buildPgn, sharePgn, isAndroid } from '@/lib/exportPgn';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, ReferenceLine
} from 'recharts';
import { Chess } from 'chess.js';
import { Chessboard as ReactChessboardBase } from 'react-chessboard';
const ReactChessboard = ReactChessboardBase as any;
import type { MoveReportData } from '@/components/Chess/Chessboard';
import { geminiService } from '@/lib/ai/gemini';
import { aiErrorMessage } from '@/lib/ai/errors';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { Button, Card, CircularProgress, FullScreenDialog, Icon, IconButton, Markdown } from '@/components/m3';
import { cn } from '@/lib/utils';

const ANNOTATION_COLOR: Record<string, string> = {
    '??': 'text-error',
    '?': 'text-warning',
    '?!': 'text-warning',
    '!?': 'text-tertiary',
    '!': 'text-success',
    '!!': 'text-success',
};

const ANNOTATION_BG: Record<string, string> = {
    '??': 'bg-error-container text-on-error-container',
    '?': 'bg-warning-container text-on-warning-container',
    '?!': 'bg-warning-container text-on-warning-container',
    '!?': 'bg-tertiary-container text-on-tertiary-container',
    '!': 'bg-success-container text-on-success-container',
    '!!': 'bg-success-container text-on-success-container',
};

const BEST_ARROW = 'rgba(255,170,0,0.8)';
const PLAYED_ARROW = 'rgba(100,220,100,0.8)';

interface MoveCellProps {
    move: MoveReportData;
    explanation: string | undefined;
    isLoading: boolean;
    isShown: boolean;
    isSelected: boolean;
    onExplain: (move: MoveReportData) => void;
    onToggle: (idx: number) => void;
    onSelect: (move: MoveReportData) => void;
    t: (key: string, fallback?: string) => string;
}

const MoveCell: React.FC<MoveCellProps> = ({ move, explanation, isLoading, isShown, isSelected, onExplain, onToggle, onSelect, t }) => {
    return (
        <div className="min-w-0 flex-1">
            <div
                className={cn(
                    'flex h-10 items-center gap-1 rounded-full pl-3 pr-1 transition-colors',
                    isSelected ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-highest',
                )}
            >
                <button
                    type="button"
                    onClick={() => onSelect(move)}
                    className="state-layer -ml-3 flex h-full min-w-0 flex-1 items-center gap-1 rounded-full pl-3 text-left font-mono"
                >
                    <span className={cn('truncate text-body-large', move.annotation ? ANNOTATION_COLOR[move.annotation] : 'text-on-surface')}>
                        {move.san}
                    </span>
                    {move.annotation && (
                        <span className={cn('text-label-large font-bold', ANNOTATION_COLOR[move.annotation])}>{move.annotation}</span>
                    )}
                </button>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        if (explanation) {
                            onToggle(move.moveIndex);
                        } else {
                            onExplain(move);
                        }
                    }}
                    disabled={isLoading}
                    className="state-layer flex size-8 shrink-0 items-center justify-center rounded-full text-on-surface-variant"
                    title={t('analyzeMove', 'Analizza con AI')}
                    aria-label={t('analyzeMove', 'Analizza con AI')}
                >
                    {isLoading ? <CircularProgress size={16} /> : <Icon name="wand_stars" size={18} className={explanation ? 'text-tertiary' : ''} />}
                </button>
            </div>
            {isShown && explanation && (
                <div className={cn('mt-2 rounded-lg p-3 animate-fade-in', move.annotation ? ANNOTATION_BG[move.annotation] : 'bg-surface-container-highest text-on-surface')}>
                    <div className="flex gap-1">
                        <div className="min-w-0 flex-1">
                            <Markdown compact>{explanation}</Markdown>
                        </div>
                        <button type="button" aria-label={t('close')} onClick={() => onToggle(move.moveIndex)} className="state-layer flex size-7 shrink-0 items-center justify-center rounded-full">
                            <Icon name="keyboard_arrow_up" size={18} />
                        </button>
                    </div>
                    {move.bestMoveSan && (
                        <p className="mt-2 text-label-large">
                            {t('bestWas', 'Mossa ottimale')}: <span className="font-mono">{move.bestMoveSan}</span>
                        </p>
                    )}
                </div>
            )}
        </div>
    );
};

interface GameReportProps {
    isOpen: boolean;
    onClose: () => void;
    moves: MoveReportData[];
    result: 'win' | 'loss' | 'draw';
    playerColor: 'w' | 'b';
    accuracy?: number | null;
    difficulty?: number;
}

export const GameReport: React.FC<GameReportProps> = ({ isOpen, onClose, moves, result, playerColor, accuracy, difficulty }) => {
    const { t, i18n } = useTranslation();
    const { stats } = usePlayerStats();
    const { colors, boardColors } = useTheme();
    const [exportToast, setExportToast] = useState<string | null>(null);
    const [explanations, setExplanations] = useState<Record<number, string>>({});
    const [loadingSet, setLoadingSet] = useState<Set<number>>(new Set());
    const [shownSet, setShownSet] = useState<Set<number>>(new Set());
    const [selectedMove, setSelectedMove] = useState<MoveReportData | null>(null);

    React.useEffect(() => {
        if (!isOpen) {
            setExplanations({});
            setLoadingSet(new Set());
            setShownSet(new Set());
            setSelectedMove(null);
        }
    }, [isOpen]);

    // Compute FEN after the selected move
    const fenAfterSelected = useMemo(() => {
        if (!selectedMove) return null;
        try {
            const chess = new Chess(selectedMove.fenBefore);
            const uci = selectedMove.playedMoveUci;
            chess.move({
                from: uci.slice(0, 2) as any,
                to: uci.slice(2, 4) as any,
                promotion: uci.length > 4 ? uci[4] as any : undefined,
            });
            return chess.fen();
        } catch {
            return selectedMove.fenBefore;
        }
    }, [selectedMove]);

    // Build mini-board arrows for selected move (must be before early return — hooks rules)
    const miniBoardArrows = useMemo(() => {
        if (!selectedMove) return [];
        const arrs: any[] = [];
        const uci = selectedMove.playedMoveUci;
        arrs.push({ startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color: PLAYED_ARROW });
        if (selectedMove.bestMove && selectedMove.bestMove.slice(0, 4) !== uci.slice(0, 4)) {
            arrs.push({ startSquare: selectedMove.bestMove.slice(0, 2), endSquare: selectedMove.bestMove.slice(2, 4), color: BEST_ARROW });
        }
        return arrs;
    }, [selectedMove]);

    if (!isOpen || moves.length === 0) return null;

    const handleExportPgn = async () => {
        const movesStr = moves.map((m, i) => {
            if (m.color === 'w') return `${Math.floor(i / 2) + 1}. ${m.san}`;
            return m.san;
        }).join(' ');
        const pgn = buildPgn(movesStr, {
            playerName: stats.playerName,
            playerColor,
            difficulty,
            result,
        });
        try {
            const outcome = await sharePgn(pgn, `caissa-${Date.now()}.pgn`);
            const msg = outcome === 'shared' ? t('pgnShared', 'Condiviso!') : outcome === 'copied' ? t('pgnCopied', 'Copiato!') : t('pgnDownloaded', 'Scaricato!');
            setExportToast(msg);
            setTimeout(() => setExportToast(null), 2500);
        } catch { /* share cancelled */ }
    };

    const count = (ann: string) => moves.filter(m => m.annotation === ann).length;
    const blunders = count('??');
    const mistakes = count('?');
    const dubious = count('?!');
    const good = count('!');
    const brilliant = count('!!');

    const resultLabel = result === 'win' ? t('victory') : result === 'loss' ? t('defeat') : t('draw');

    const perspectiveMultiplier = playerColor === 'w' ? 1 : -1;
    const graphData = moves.map((m, i) => {
        let cp: number;
        if (m.mateBefore !== undefined) {
            cp = m.mateBefore > 0 ? 799 : -799;
        } else {
            cp = Math.max(-800, Math.min(800, m.cpBefore));
        }
        cp *= perspectiveMultiplier;
        return {
            ply: i + 1,
            label: `${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '...'}${m.san}`,
            cp,
        };
    });

    const handleExplain = async (move: MoveReportData) => {
        setShownSet(prev => new Set(prev).add(move.moveIndex));
        if (explanations[move.moveIndex]) return;
        setLoadingSet(prev => new Set(prev).add(move.moveIndex));
        try {
            // Compute FEN after the move
            let fenAfter = move.fenBefore;
            try {
                const tempChess = new Chess(move.fenBefore);
                const uci = move.playedMoveUci;
                tempChess.move({
                    from: uci.slice(0, 2) as any,
                    to: uci.slice(2, 4) as any,
                    promotion: uci.length > 4 ? uci[4] as any : undefined,
                });
                fenAfter = tempChess.fen();
            } catch { /* fallback to fenBefore */ }

            // Build PGN from moves up to (and including) this move
            const pgnMoves = moves.slice(0, move.moveIndex + 1).map((m, i) => {
                if (m.color === 'w') return `${Math.floor(i / 2) + 1}. ${m.san}`;
                return m.san;
            }).join(' ');

            // Find opponent's response (the next move in the list, if any)
            const nextMove = moves[move.moveIndex + 1];
            const opponentResponse = nextMove?.san;

            // Engine evaluations (pawns, player's perspective) before and after the move
            const sign = playerColor === 'w' ? 1 : -1;
            const toPawns = (m?: MoveReportData) => m === undefined ? undefined
                : (m.mateBefore !== undefined ? (m.mateBefore > 0 ? 10 : -10) : m.cpBefore / 100) * sign;

            const text = await geminiService.analyzeMove({
                fenBefore: move.fenBefore,
                fenAfter,
                movePlayed: move.san,
                annotation: move.annotation,
                bestMoveSan: move.bestMoveSan,
                evalBefore: toPawns(move),
                evalAfter: nextMove ? toPawns(nextMove) : undefined,
                lostPawns: move.annotationDelta !== undefined ? Math.abs(move.annotationDelta) / 100 : undefined,
                pgn: pgnMoves,
                playerColor,
                opponentResponse,
            }, i18n.language);
            setExplanations(prev => ({ ...prev, [move.moveIndex]: text }));
        } catch (e) {
            setExplanations(prev => ({ ...prev, [move.moveIndex]: `⚠️ ${aiErrorMessage(e, t)}` }));
        } finally {
            setLoadingSet(prev => { const n = new Set(prev); n.delete(move.moveIndex); return n; });
        }
    };

    const handleToggle = (idx: number) => {
        setShownSet(prev => {
            const n = new Set(prev);
            if (n.has(idx)) n.delete(idx); else n.add(idx);
            return n;
        });
    };

    const handleSelect = (move: MoveReportData) => {
        setSelectedMove(prev => prev?.moveIndex === move.moveIndex ? null : move);
    };

    // Group moves into pairs (white + black)
    const movePairs: { num: number; white?: MoveReportData; black?: MoveReportData }[] = [];
    for (let i = 0; i < moves.length; i += 2) {
        movePairs.push({ num: Math.floor(i / 2) + 1, white: moves[i], black: moves[i + 1] });
    }

    const selectedExplanation = selectedMove ? explanations[selectedMove.moveIndex] : undefined;
    const selectedIsLoading = selectedMove ? loadingSet.has(selectedMove.moveIndex) : false;


    const resultTone = result === 'win' ? 'bg-success-container text-on-success-container' : result === 'loss' ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container';
    const counts = [
        { n: blunders, sym: '??' },
        { n: mistakes, sym: '?' },
        { n: dubious, sym: '?!' },
        { n: good, sym: '!' },
        { n: brilliant, sym: '!!' },
    ].filter(c => c.n > 0);

    return (
        <FullScreenDialog
            open={isOpen}
            onClose={onClose}
            title={t('gameReport')}
            actions={
                <div className="relative">
                    <IconButton
                        icon={isAndroid() ? 'content_copy' : 'download'}
                        label={isAndroid() ? t('copyPgn', 'Copia PGN') : t('exportPgn', 'Esporta PGN')}
                        onClick={handleExportPgn}
                    />
                    {exportToast && (
                        <span className="absolute right-0 top-11 z-10 whitespace-nowrap rounded-xs bg-inverse-surface px-2 py-1 text-body-small text-inverse-on-surface shadow-elevation-2 animate-fade-in">
                            {exportToast}
                        </span>
                    )}
                </div>
            }
        >
            <div className="flex flex-col gap-4 px-4 pb-6 sm:px-6">
                {/* Result + stats */}
                <Card variant="filled" className={cn('flex flex-wrap items-center gap-4 rounded-xl p-5', resultTone)}>
                    <div className="flex size-14 items-center justify-center rounded-full bg-surface/40">
                        <Icon name={result === 'win' ? 'trophy' : result === 'loss' ? 'flag' : 'balance'} filled size={28} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-headline-small">{resultLabel}</p>
                        {counts.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                                {counts.map(c => (
                                    <span key={c.sym} className="inline-flex h-6 items-center rounded-sm bg-surface px-2 font-mono text-label-medium">
                                        <span className={ANNOTATION_COLOR[c.sym]}>{c.n} {c.sym}</span>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                    {accuracy !== null && accuracy !== undefined && (
                        <div className="text-right">
                            <p className="text-label-medium opacity-80">{t('gameAccuracy', 'Precisione partita')}</p>
                            <p className="font-mono text-display-small tabular-nums">{accuracy}%</p>
                        </div>
                    )}
                </Card>

                {/* Eval graph */}
                {graphData.length > 2 && (
                    <Card variant="filled" className="rounded-xl bg-surface-container p-4">
                        <p className="mb-2 text-title-small text-on-surface">{t('evalGraph')}</p>
                        <ResponsiveContainer width="100%" height={150}>
                            <AreaChart
                                data={graphData}
                                margin={{ top: 5, right: 8, left: 0, bottom: 0 }}
                                onClick={(e: any) => {
                                    const idx = e?.activeTooltipIndex;
                                    if (typeof idx === 'number' && moves[idx]) handleSelect(moves[idx]);
                                }}
                            >
                                <defs>
                                    <linearGradient id="evalGradPos" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={colors.primary} stopOpacity={0.3} />
                                        <stop offset="100%" stopColor={colors.primary} stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid vertical={false} stroke={colors['outline-variant']} strokeOpacity={0.6} />
                                <XAxis dataKey="ply" hide />
                                <YAxis domain={[-800, 800]} tick={{ fontSize: 10, fill: colors['on-surface-variant'] }} tickFormatter={(v: number) => `${v > 0 ? '+' : ''}${v / 100}`} tickLine={false} axisLine={false} width={32} tickCount={5} />
                                <ReferenceLine y={0} stroke={colors.outline} strokeDasharray="4 4" />
                                <Tooltip
                                    cursor={{ stroke: colors.outline, strokeDasharray: '3 3' }}
                                    contentStyle={{ backgroundColor: colors['inverse-surface'], border: 'none', borderRadius: 8, fontSize: 12 }}
                                    itemStyle={{ color: colors['inverse-on-surface'] }}
                                    labelStyle={{ color: colors['inverse-on-surface'], opacity: 0.8 }}
                                    formatter={(v: any) => [`${v > 0 ? '+' : ''}${(v / 100).toFixed(2)}`, t('evaluation')]}
                                    labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
                                />
                                <Area type="monotone" dataKey="cp" stroke={colors.primary} fill="url(#evalGradPos)" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: colors.primary }} animationDuration={800} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </Card>
                )}

                {/* Selected move inspector */}
                {selectedMove && fenAfterSelected && (
                    <Card variant="filled" className="rounded-xl bg-surface-container p-4 animate-fade-in">
                        <div className="mb-3 flex items-center justify-between">
                            <span className="text-title-small text-on-surface-variant">
                                {Math.floor(selectedMove.moveIndex / 2) + 1}{selectedMove.color === 'b' ? '...' : '.'}
                                <span className={cn('ml-1 font-mono text-title-medium', selectedMove.annotation ? ANNOTATION_COLOR[selectedMove.annotation] : 'text-on-surface')}>
                                    {selectedMove.san}
                                </span>
                                {selectedMove.annotation && (
                                    <span className={cn('ml-1 font-bold', ANNOTATION_COLOR[selectedMove.annotation])}>{selectedMove.annotation}</span>
                                )}
                            </span>
                            <IconButton icon="close" size="sm" iconSize={20} label={t('close')} onClick={() => setSelectedMove(null)} />
                        </div>

                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                            <div className="mx-auto w-full max-w-[280px] shrink-0 overflow-hidden rounded-lg sm:mx-0 sm:w-[260px]">
                                <ReactChessboard
                                    options={{
                                        position: fenAfterSelected,
                                        boardOrientation: playerColor === 'b' ? 'black' : 'white',
                                        darkSquareStyle: { backgroundColor: boardColors.dark },
                                        lightSquareStyle: { backgroundColor: boardColors.light },
                                        darkSquareNotationStyle: { color: boardColors.light },
                                        lightSquareNotationStyle: { color: boardColors.dark },
                                        arrows: miniBoardArrows,
                                        allowDragging: false,
                                    }}
                                />
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col gap-3">
                                {selectedMove.bestMoveSan && selectedMove.bestMoveSan !== selectedMove.san && (
                                    <div className="flex items-center gap-2 text-body-medium">
                                        <span className="inline-block h-1 w-4 rounded-full" style={{ background: BEST_ARROW }} />
                                        <span className="text-on-surface-variant">{t('bestWas', 'Mossa ottimale')}:</span>
                                        <span className="font-mono font-medium">{selectedMove.bestMoveSan}</span>
                                    </div>
                                )}

                                {selectedExplanation && shownSet.has(selectedMove.moveIndex) ? (
                                    <div className={cn('rounded-lg p-3', selectedMove.annotation ? ANNOTATION_BG[selectedMove.annotation] : 'bg-surface-container-highest')}>
                                        <div className="flex gap-1">
                                            <div className="min-w-0 flex-1">
                                                <Markdown compact>{selectedExplanation}</Markdown>
                                            </div>
                                            <button type="button" aria-label={t('close')} onClick={() => handleToggle(selectedMove.moveIndex)} className="state-layer flex size-7 shrink-0 items-center justify-center rounded-full">
                                                <Icon name="keyboard_arrow_up" size={18} />
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <Button
                                        variant="tonal"
                                        icon="wand_stars"
                                        loading={selectedIsLoading}
                                        className="self-start"
                                        onClick={() => {
                                            if (selectedExplanation) {
                                                handleToggle(selectedMove.moveIndex);
                                            } else {
                                                handleExplain(selectedMove);
                                            }
                                        }}
                                    >
                                        {selectedIsLoading ? t('analyzing', 'Analisi...') : t('analyzeWithAI', 'Analizza con AI')}
                                    </Button>
                                )}
                            </div>
                        </div>
                    </Card>
                )}

                {/* Legend for review arrows */}
                <div className="flex flex-wrap gap-4 px-1 text-body-small text-on-surface-variant">
                    <span className="flex items-center gap-1.5">
                        <span className="inline-block h-1 w-4 rounded-full" style={{ background: BEST_ARROW }} />
                        {t('bestMoveArrow', 'Mossa ottimale')}
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="inline-block h-1 w-4 rounded-full" style={{ background: PLAYED_ARROW }} />
                        {t('playedMoveArrow', 'Mossa giocata')}
                    </span>
                </div>

                {/* Annotated move list */}
                <section>
                    <p className="text-title-medium text-on-surface">{t('annotatedMoves')}</p>
                    <p className="mb-3 text-body-small text-on-surface-variant">{t('clickMoveToInspect', 'Clicca una mossa per vederla sulla scacchiera')}</p>
                    <div className="flex flex-col gap-2">
                        {movePairs.map(({ num, white, black }) => (
                            <div key={num} className="flex items-start gap-2">
                                <span className="w-7 shrink-0 pt-2.5 text-right font-mono text-body-medium text-on-surface-variant tabular-nums">{num}.</span>
                                <div className="flex min-w-0 flex-1 gap-2">
                                    {white && (
                                        <MoveCell
                                            move={white}
                                            explanation={explanations[white.moveIndex]}
                                            isLoading={loadingSet.has(white.moveIndex)}
                                            isShown={shownSet.has(white.moveIndex)}
                                            isSelected={selectedMove?.moveIndex === white.moveIndex}
                                            onExplain={handleExplain}
                                            onToggle={handleToggle}
                                            onSelect={handleSelect}
                                            t={t as any}
                                        />
                                    )}
                                    {black ? (
                                        <MoveCell
                                            move={black}
                                            explanation={explanations[black.moveIndex]}
                                            isLoading={loadingSet.has(black.moveIndex)}
                                            isShown={shownSet.has(black.moveIndex)}
                                            isSelected={selectedMove?.moveIndex === black.moveIndex}
                                            onExplain={handleExplain}
                                            onToggle={handleToggle}
                                            onSelect={handleSelect}
                                            t={t as any}
                                        />
                                    ) : <div className="flex-1" />}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </FullScreenDialog>
    );
};
