import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Sparkles, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, ReferenceLine
} from 'recharts';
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

interface MoveCellProps {
    move: MoveReportData;
    explanation: string | undefined;
    isLoading: boolean;
    isShown: boolean;
    onExplain: (move: MoveReportData) => void;
    onToggle: (idx: number) => void;
    t: (key: string, fallback?: string) => string;
}

const MoveCell: React.FC<MoveCellProps> = ({ move, explanation, isLoading, isShown, onExplain, onToggle, t }) => {
    const isNegative = move.annotation === '??' || move.annotation === '?';

    return (
        <div className="flex-1 min-w-[100px]">
            <div className="flex items-center gap-1 flex-wrap">
                <span className={move.annotation ? ANNOTATION_COLOR[move.annotation] : 'text-foreground'}>
                    {move.san}
                </span>
                {move.annotation && (
                    <span className={`text-xs font-bold ${ANNOTATION_COLOR[move.annotation]}`}>
                        {move.annotation}
                    </span>
                )}
                {isNegative && (
                    <button
                        onClick={() => {
                            if (explanation) {
                                onToggle(move.moveIndex);
                            } else {
                                onExplain(move);
                            }
                        }}
                        disabled={isLoading}
                        className="text-muted-foreground hover:text-primary transition-colors disabled:opacity-50"
                        title={t('explainBlunder', 'Spiega')}
                    >
                        {isLoading ? (
                            <span className="text-[10px] animate-pulse">...</span>
                        ) : (
                            <Sparkles className="h-3 w-3" />
                        )}
                    </button>
                )}
            </div>
            {isShown && explanation && (
                <div className={`mt-1 p-2 rounded-md border text-xs leading-relaxed ${move.annotation ? ANNOTATION_BG[move.annotation] : ''}`}>
                    <div className="flex gap-1">
                        <div className="flex-1 text-foreground/80 overflow-hidden text-xs">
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
                                {explanation}
                            </ReactMarkdown>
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
}

export const GameReport: React.FC<GameReportProps> = ({ isOpen, onClose, moves, result, playerColor: _playerColor, accuracy }) => {
    const { t, i18n } = useTranslation();
    const [explanations, setExplanations] = useState<Record<number, string>>({});
    const [loadingSet, setLoadingSet] = useState<Set<number>>(new Set());
    const [shownSet, setShownSet] = useState<Set<number>>(new Set());

    useEffect(() => {
        if (!isOpen) {
            setExplanations({});
            setLoadingSet(new Set());
            setShownSet(new Set());
        }
    }, [isOpen]);

    if (!isOpen || moves.length === 0) return null;

    const count = (ann: string) => moves.filter(m => m.annotation === ann).length;
    const blunders = count('??');
    const mistakes = count('?');
    const dubious = count('?!');
    const good = count('!');
    const brilliant = count('!!');

    const resultLabel = result === 'win' ? t('victory') : result === 'loss' ? t('defeat') : t('draw');
    const resultColor = result === 'win' ? 'text-green-500' : result === 'loss' ? 'text-red-500' : 'text-yellow-500';

    const perspectiveMultiplier = _playerColor === 'w' ? 1 : -1;
    // Eval graph: one data point per position (before each move)
    // Use ±799 for mate positions to avoid oscillation artifacts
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
            const text = await geminiService.explainBlunder(
                move.fenBefore,
                move.san,
                move.bestMoveSan,
                Math.abs(move.annotationDelta ?? 0),
                i18n.language,
            );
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

    // Group moves into pairs (white + black)
    const movePairs: { num: number; white?: MoveReportData; black?: MoveReportData }[] = [];
    for (let i = 0; i < moves.length; i += 2) {
        // If playerColor is 'b', white move (even index) is the engine; black move (odd index) is player
        // Annotations only appear on player moves regardless
        movePairs.push({ num: Math.floor(i / 2) + 1, white: moves[i], black: moves[i + 1] });
    }

    return (
        <div className="fixed inset-0 bg-black/80 flex items-start justify-center z-50 p-2 sm:p-4 overflow-auto">
            <div className="bg-card border rounded-xl shadow-2xl w-full max-w-2xl my-4 flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b shrink-0">
                    <h2 className="text-lg font-bold">{t('gameReport')}</h2>
                    <Button variant="ghost" size="icon" onClick={onClose}>
                        <X className="h-4 w-4" />
                    </Button>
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
                                                onExplain={handleExplain}
                                                onToggle={handleToggle}
                                                t={t as any}
                                            />
                                        )}
                                        {black && (
                                            <MoveCell
                                                move={black}
                                                explanation={explanations[black.moveIndex]}
                                                isLoading={loadingSet.has(black.moveIndex)}
                                                isShown={shownSet.has(black.moveIndex)}
                                                onExplain={handleExplain}
                                                onToggle={handleToggle}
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
