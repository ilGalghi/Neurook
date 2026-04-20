import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Sparkles, ChevronUp, Download, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import ReactMarkdown from 'react-markdown';


const ANNOTATION_COLOR: Record<string, string> = {
    '??': 'text-red-500',
    '?': 'text-orange-500',
    '?!': 'text-yellow-500',
    '!?': 'text-sky-400',
    '!': 'text-green-500',
    '!!': 'text-emerald-400',
};

const ANNOTATION_BG: Record<string, string> = {
    '??': 'bg-red-500/10 border-red-500/30',
    '?': 'bg-orange-500/10 border-orange-500/30',
    '?!': 'bg-yellow-500/10 border-yellow-500/30',
    '!?': 'bg-sky-400/10 border-sky-400/30',
    '!': 'bg-green-500/10 border-green-500/30',
    '!!': 'bg-emerald-400/10 border-emerald-400/30',
};

const MarkdownBody: React.FC<{ text: string }> = ({ text }) => (
    <ReactMarkdown
        components={{
            p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed text-xs">{children}</p>,
            strong: ({ children }) => <strong className="font-bold text-foreground">{children}</strong>,
            em: ({ children }) => <em className="italic">{children}</em>,
            ul: ({ children }) => <ul className="list-disc ml-4 mb-2">{children}</ul>,
            ol: ({ children }) => <ol className="list-decimal ml-4 mb-2">{children}</ol>,
            li: ({ children }) => <li className="mb-1 leading-relaxed text-xs">{children}</li>,
            h1: ({ children }) => <h1 className="font-bold text-xs mb-1 mt-2 text-foreground">{children}</h1>,
            h2: ({ children }) => <h2 className="font-bold text-xs mb-1 mt-2 text-foreground">{children}</h2>,
            h3: ({ children }) => <h3 className="font-bold text-[10px] mb-1 mt-1 text-foreground underline underline-offset-2">{children}</h3>,
        }}
    >
        {text}
    </ReactMarkdown>
);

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
        <div className="flex-1 min-w-[100px]">
            <div
                className={`flex items-center gap-1 flex-wrap rounded px-1 -mx-1 cursor-pointer transition-colors ${isSelected ? 'bg-primary/20' : 'hover:bg-muted/50'}`}
                onClick={() => onSelect(move)}
            >
                <span className={move.annotation ? ANNOTATION_COLOR[move.annotation] : 'text-foreground'}>
                    {move.san}
                </span>
                {move.annotation && (
                    <span className={`text-xs font-bold ${ANNOTATION_COLOR[move.annotation]}`}>
                        {move.annotation}
                    </span>
                )}
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        if (explanation) {
                            onToggle(move.moveIndex);
                        } else {
                            onExplain(move);
                        }
                    }}
                    disabled={isLoading}
                    className={`transition-colors disabled:opacity-50 ${move.annotation ? `${ANNOTATION_COLOR[move.annotation]} opacity-80 hover:opacity-100` : 'text-muted-foreground hover:text-primary'}`}
                    title={t('analyzeMove', 'Analizza con AI')}
                >
                    {isLoading ? (
                        <span className="text-[10px] animate-pulse">...</span>
                    ) : (
                        <Sparkles className="h-3 w-3" />
                    )}
                </button>
            </div>
            {isShown && explanation && (
                <div className={`mt-1 p-2 rounded-md border text-xs leading-relaxed ${move.annotation ? ANNOTATION_BG[move.annotation] : 'bg-muted/30 border-border'}`}>
                    <div className="flex gap-1">
                        <div className="flex-1 text-foreground/80 overflow-hidden text-xs">
                            <MarkdownBody text={explanation} />
                        </div>
                        <button
                            onClick={() => onToggle(move.moveIndex)}
                            className="shrink-0 text-muted-foreground hover:text-foreground mt-0.5"
                        >
                            <ChevronUp className="h-3 w-3" />
                        </button>
                    </div>
                    {move.bestMoveSan && (
                        <p className="mt-1 font-semibold text-foreground/70">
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
        arrs.push({ startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color: 'rgba(100,220,100,0.8)' });
        if (selectedMove.bestMove && selectedMove.bestMove.slice(0, 4) !== uci.slice(0, 4)) {
            arrs.push({ startSquare: selectedMove.bestMove.slice(0, 2), endSquare: selectedMove.bestMove.slice(2, 4), color: 'rgba(255,170,0,0.8)' });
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
        } catch {}
    };

    const count = (ann: string) => moves.filter(m => m.annotation === ann).length;
    const blunders = count('??');
    const mistakes = count('?');
    const dubious = count('?!');
    const good = count('!');
    const brilliant = count('!!');

    const resultLabel = result === 'win' ? t('victory') : result === 'loss' ? t('defeat') : t('draw');
    const resultColor = result === 'win' ? 'text-green-500' : result === 'loss' ? 'text-red-500' : 'text-yellow-500';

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

            let text: string;
            if (move.annotation === '??' || move.annotation === '?') {
                text = await geminiService.explainBlunder({
                    fenBefore: move.fenBefore,
                    fenAfter,
                    movePlayed: move.san,
                    bestMoveSan: move.bestMoveSan,
                    lostCp: Math.abs(move.annotationDelta ?? 0),
                    pgn: pgnMoves,
                    playerColor,
                    opponentResponse,
                }, i18n.language);
            } else {
                text = await geminiService.analyzeMove({
                    fenBefore: move.fenBefore,
                    fenAfter,
                    movePlayed: move.san,
                    annotation: move.annotation,
                    bestMoveSan: move.bestMoveSan,
                    pgn: pgnMoves,
                    playerColor,
                    opponentResponse,
                }, i18n.language);
            }
            setExplanations(prev => ({ ...prev, [move.moveIndex]: text }));
        } catch (e: any) {
            setExplanations(prev => ({ ...prev, [move.moveIndex]: `Error: ${e.message}` }));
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

    return (
        <div className="fixed inset-0 bg-black/80 flex items-start justify-center z-50 p-2 sm:p-4 overflow-auto">
            <div className="bg-card border rounded-xl shadow-2xl w-full max-w-2xl my-4 flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b shrink-0">
                    <h2 className="text-lg font-bold">{t('gameReport')}</h2>
                    <div className="flex items-center gap-1">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={handleExportPgn}
                            title={isAndroid() ? t('copyPgn', 'Copia PGN') : t('exportPgn', 'Esporta PGN')}
                            className="relative"
                        >
                            {isAndroid() ? <Copy className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                            {exportToast && (
                                <span className="absolute -bottom-7 left-1/2 -translate-x-1/2 text-[10px] bg-popover border rounded px-2 py-0.5 whitespace-nowrap shadow-md z-10">
                                    {exportToast}
                                </span>
                            )}
                        </Button>
                        <Button variant="ghost" size="icon" onClick={onClose}>
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                <div className="p-4 flex flex-col gap-5">
                    {/* Result + stats */}
                    <div className="flex items-center gap-4 flex-wrap">
                        <span className={`text-2xl font-bold ${resultColor}`}>{resultLabel}</span>
                        {accuracy !== null && accuracy !== undefined && (
                            <div className="flex flex-col items-center justify-center bg-muted/50 rounded px-3 py-1">
                                <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">{t('gameAccuracy', 'Precisione partita')}</span>
                                <span className="text-lg font-mono font-bold text-primary">{accuracy}%</span>
                            </div>
                        )}
                        <div className="flex gap-3 text-sm flex-wrap items-center">
                            {blunders > 0 && <span className="font-semibold text-red-500">{blunders} ??</span>}
                            {mistakes > 0 && <span className="font-semibold text-orange-500">{mistakes} ?</span>}
                            {dubious > 0 && <span className="font-semibold text-yellow-500">{dubious} ?!</span>}
                            {good > 0 && <span className="font-semibold text-green-500">{good} !</span>}
                            {brilliant > 0 && <span className="font-semibold text-emerald-400">{brilliant} !!</span>}
                        </div>
                    </div>

                    {/* Eval graph */}
                    {graphData.length > 2 && (
                        <div className="rounded-lg border bg-muted/20 p-3">
                            <p className="text-xs text-muted-foreground mb-2">{t('evalGraph')}</p>
                            <ResponsiveContainer width="100%" height={130}>
                                <AreaChart data={graphData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="evalGradPos" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#22c55e" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.08} />
                                    <XAxis dataKey="ply" hide />
                                    <YAxis domain={[-800, 800]} tick={{ fontSize: 9, fill: '#888' }} tickLine={false} axisLine={false} width={32} tickCount={5} />
                                    <ReferenceLine y={0} stroke="#666" strokeDasharray="4 4" strokeOpacity={0.4} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '6px', fontSize: '11px' }}
                                        formatter={(v: any) => [`${v > 0 ? '+' : ''}${(v / 100).toFixed(2)}`, t('evaluation')]}
                                        labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
                                    />
                                    <Area type="monotone" dataKey="cp" stroke="#22c55e" fill="url(#evalGradPos)" strokeWidth={1.5} dot={false} animationDuration={800} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                    {/* Mini board — shown when a move is selected */}
                    {selectedMove && fenAfterSelected && (
                        <div className="rounded-lg border bg-muted/20 p-3">
                            {/* Title row */}
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-xs font-semibold text-muted-foreground">
                                    {Math.floor(selectedMove.moveIndex / 2) + 1}{selectedMove.color === 'b' ? '...' : '.'}
                                    <span className={`ml-1 font-mono ${selectedMove.annotation ? ANNOTATION_COLOR[selectedMove.annotation] : 'text-foreground'}`}>
                                        {selectedMove.san}
                                    </span>
                                    {selectedMove.annotation && (
                                        <span className={`ml-1 font-bold ${ANNOTATION_COLOR[selectedMove.annotation]}`}>{selectedMove.annotation}</span>
                                    )}
                                </span>
                                <button onClick={() => setSelectedMove(null)} className="text-muted-foreground hover:text-foreground">
                                    <X className="h-3 w-3" />
                                </button>
                            </div>

                            <div className="flex gap-4 flex-col sm:flex-row sm:items-start">
                                {/* Board */}
                                <div className="w-[240px] shrink-0 mx-auto sm:mx-0">
                                    <ReactChessboard
                                        options={{
                                            position: fenAfterSelected,
                                            boardOrientation: playerColor === 'b' ? 'black' : 'white',
                                            darkSquareStyle: { backgroundColor: '#779954' },
                                            lightSquareStyle: { backgroundColor: '#e9edcc' },
                                            arrows: miniBoardArrows,
                                        }}
                                    />
                                </div>

                                {/* Info + AI panel */}
                                <div className="flex-1 flex flex-col gap-2 min-w-0">
                                    {/* Best move hint */}
                                    {selectedMove.bestMoveSan && selectedMove.bestMoveSan !== selectedMove.san && (
                                        <div className="flex items-center gap-1 text-xs">
                                            <span className="inline-block w-3 h-0.5 rounded" style={{ background: 'rgba(255,170,0,0.8)' }} />
                                            <span className="text-muted-foreground">{t('bestWas', 'Mossa ottimale')}:</span>
                                            <span className="font-mono font-semibold">{selectedMove.bestMoveSan}</span>
                                        </div>
                                    )}

                                    {/* AI explanation or trigger */}
                                    {selectedExplanation && shownSet.has(selectedMove.moveIndex) ? (
                                        <div className={`p-2 rounded-md border text-xs leading-relaxed ${selectedMove.annotation ? ANNOTATION_BG[selectedMove.annotation] : 'bg-muted/30 border-border'}`}>
                                            <div className="flex gap-1">
                                                <div className="flex-1 text-foreground/80 overflow-hidden">
                                                    <MarkdownBody text={selectedExplanation} />
                                                </div>
                                                <button
                                                    onClick={() => handleToggle(selectedMove.moveIndex)}
                                                    className="shrink-0 text-muted-foreground hover:text-foreground mt-0.5"
                                                >
                                                    <ChevronUp className="h-3 w-3" />
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => {
                                                if (selectedExplanation) {
                                                    handleToggle(selectedMove.moveIndex);
                                                } else {
                                                    handleExplain(selectedMove);
                                                }
                                            }}
                                            disabled={selectedIsLoading}
                                            className="flex items-center gap-1.5 self-start text-xs text-muted-foreground hover:text-primary transition-colors disabled:opacity-50 border border-border rounded px-2 py-1 hover:border-primary/50"
                                        >
                                            {selectedIsLoading ? (
                                                <>
                                                    <span className="h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
                                                    <span className="animate-pulse">{t('analyzing', 'Analisi...')}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Sparkles className="h-3 w-3" />
                                                    {t('analyzeWithAI', 'Analizza con AI')}
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Legend for review arrows */}
                    <div className="flex gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                            <span className="inline-block w-4 h-1 rounded" style={{ background: 'rgba(255,170,0,0.8)' }} />
                            {t('bestMoveArrow', 'Mossa ottimale')}
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="inline-block w-4 h-1 rounded" style={{ background: 'rgba(100,220,100,0.8)' }} />
                            {t('playedMoveArrow', 'Mossa giocata')}
                        </span>
                    </div>

                    {/* Annotated move list */}
                    <div>
                        <p className="text-sm font-semibold mb-2">{t('annotatedMoves')}</p>
                        <p className="text-xs text-muted-foreground mb-3">{t('clickMoveToInspect', 'Clicca una mossa per vederla sulla scacchiera')}</p>
                        <div className="flex flex-col gap-2 text-sm font-mono">
                            {movePairs.map(({ num, white, black }) => (
                                <div key={num} className="flex items-start gap-2">
                                    <span className="text-muted-foreground shrink-0 w-6 pt-0.5">{num}.</span>
                                    <div className="flex gap-3 flex-1 flex-wrap">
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
                                        {black && (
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
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
