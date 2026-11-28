import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { buildPgn } from '@/lib/exportPgn';
import { PgnActions } from '@/components/PgnActions';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, ReferenceLine
} from 'recharts';
import { Chess } from 'chess.js';
import { Chessboard as ReactChessboardBase } from 'react-chessboard';
const ReactChessboard = ReactChessboardBase as any;
import type { MoveReportData } from '@/components/Chess/Chessboard';
import { formatLine, geminiService, uciLineToSan } from '@/lib/ai/gemini';
import { aiErrorMessage } from '@/lib/ai/errors';
import { quickEvaluate } from '@/lib/engine/analysisEngine';
import { classifyMove, difficultyLabel, winPctFromCp, type MoveAnnotation } from '@/lib/chess/eval';
import { computeGameStats } from '@/lib/chess/gameStats';
import { exploreOpenings, loadOpenings, positionKey } from '@/lib/chess/openingExplorer';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { ChatInterface, type ChatMessage } from '@/components/AI/ChatInterface';
import { ReportAiButton } from '@/components/AI/ReportAiButton';
import { Button, Card, CircularProgress, FullScreenDialog, Icon, IconButton, Markdown } from '@/components/m3';
import { cn } from '@/lib/utils';
import { localOpeningName } from '@/lib/chess/openingNames';
import { useAiAllowed } from '@/lib/age';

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

const fenAfterMove = (m: MoveReportData) => {
    try {
        const chess = new Chess(m.fenBefore);
        const uci = m.playedMoveUci;
        chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined });
        return chess.fen();
    } catch {
        return m.fenBefore;
    }
};

const moveLabel = (m: MoveReportData) => `${Math.floor(m.moveIndex / 2) + 1}${m.color === 'b' ? '...' : '.'} ${m.san}`;
const pawns = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;

/** Fresh full-strength analysis of one move (shared by the inspector and the AI). */
interface FreshEval {
    /** Mover's evaluation before / after, in pawns. */
    before: number;
    after: number;
    winLoss: number;
    annotation: MoveAnnotation | null;
    bestSan?: string;
    bestLine?: string;
    engineAgreed: boolean;
}

const analyzeMoveWithEngine = async (m: MoveReportData): Promise<FreshEval> => {
    const fenAfter = fenAfterMove(m);
    const b = await quickEvaluate(m.fenBefore, 16, 1500);
    const a = await quickEvaluate(fenAfter, 16, 1500);
    const toCp = (e: { cp?: number; mate?: number }) => (e.mate !== undefined ? (e.mate > 0 ? 1000 : -1000) : Math.max(-1000, Math.min(1000, e.cp ?? 0)));
    const before = toCp(b);           // side to move before = mover
    const after = -toCp(a);           // side to move after = opponent → flip to mover
    const bestUci = b.pv.split(' ')[0];
    const agreed = !!bestUci && bestUci.slice(0, 4) === m.playedMoveUci.slice(0, 4);
    const bestLine = uciLineToSan(m.fenBefore, b.pv, 6);
    return {
        before: before / 100,
        after: after / 100,
        winLoss: Math.max(0, winPctFromCp(before) - winPctFromCp(after)),
        annotation: classifyMove(before, after),
        bestSan: agreed ? undefined : bestLine[0],
        bestLine: bestLine.length ? formatLine(m.fenBefore, bestLine) : undefined,
        engineAgreed: agreed,
    };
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

const StatBox = ({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string }) => (
    <div className="flex flex-col gap-0.5 rounded-lg bg-surface-container-highest px-3 py-2.5">
        <span className="text-label-medium text-on-surface-variant">{label}</span>
        <span className={cn('text-title-large tabular-nums', tone)}>{value}</span>
        {sub && <span className="text-body-small text-on-surface-variant">{sub}</span>}
    </div>
);

export const GameReport: React.FC<GameReportProps> = ({ isOpen, onClose, moves, result, playerColor, accuracy, difficulty }) => {
    const { t, i18n } = useTranslation();
    const aiAllowed = useAiAllowed();
    const { stats: playerStats } = usePlayerStats();
    const { colors, boardColors } = useTheme();
    const [selected, setSelected] = useState<number | null>(null);
    const [fresh, setFresh] = useState<Record<number, FreshEval | 'loading'>>({});
    const [explanations, setExplanations] = useState<Record<number, string>>({});
    const [explaining, setExplaining] = useState<number | null>(null);
    const [openingName, setOpeningName] = useState<string | undefined>();
    const [chat, setChat] = useState<ChatMessage[]>([]);
    const [chatLoading, setChatLoading] = useState(false);
    const inspectorRef = useRef<HTMLDivElement>(null);

    const stats = useMemo(() => computeGameStats(moves, playerColor), [moves, playerColor]);
    const pgnMoves = useMemo(() => moves.map((m, i) => (m.color === 'w' ? `${Math.floor(i / 2) + 1}. ${m.san}` : m.san)).join(' '), [moves]);

    // Opening reached in this game
    useEffect(() => {
        if (!isOpen || !moves.length) return;
        let cancelled = false;
        loadOpenings().then(db => {
            const sans = moves.map(m => m.san);
            const keys = new Set(moves.map(m => positionKey(m.fenBefore)));
            const name = exploreOpenings(db, sans, fenAfterMove(moves[moves.length - 1]), keys).current?.name;
            if (!cancelled) setOpeningName(name);
        }).catch(() => undefined);
        return () => { cancelled = true; };
    }, [isOpen, moves]);

    useEffect(() => {
        if (!isOpen) {
            setSelected(null);
            setFresh({});
            setExplanations({});
            setChat([]);
        }
    }, [isOpen]);

    // Selecting a move: analyze it with the engine and scroll the inspector into view
    const select = (idx: number | null) => {
        setSelected(prev => (prev === idx ? null : idx));
        if (idx === null || fresh[idx]) return;
        setFresh(prev => ({ ...prev, [idx]: 'loading' }));
        analyzeMoveWithEngine(moves[idx])
            .then(res => setFresh(prev => ({ ...prev, [idx]: res })))
            .catch(() => setFresh(prev => { const n = { ...prev }; delete n[idx]; return n; }));
    };
    useEffect(() => {
        if (selected !== null) setTimeout(() => inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
    }, [selected]);

    if (!isOpen || moves.length === 0) return null;

    const reportPgn = () => buildPgn(pgnMoves, { playerName: playerStats.playerName, playerColor, difficulty, result });

    const resultLabel = result === 'win' ? t('victory') : result === 'loss' ? t('defeat') : t('draw');
    const resultTone = result === 'win' ? 'bg-success-container text-on-success-container' : result === 'loss' ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container';

    const graphData = stats.winCurve.map((w, i) => ({
        ply: i,
        label: moves[i] ? moveLabel(moves[i]) : '',
        win: Math.round(w * 10) / 10,
        mark: moves[i - 1] && moves[i - 1].color === playerColor && (moves[i - 1].annotation === '??' || moves[i - 1].annotation === '?') ? moves[i - 1].annotation : undefined,
    }));

    const explain = async (idx: number) => {
        const m = moves[idx];
        setExplaining(idx);
        try {
            const cached = fresh[idx];
            const f = cached && cached !== 'loading' ? cached : await analyzeMoveWithEngine(m);
            setFresh(prev => ({ ...prev, [idx]: f }));
            const moverIsPlayer = m.color === playerColor;
            // AI receives evaluations from the player's perspective
            const toPlayer = (v: number) => (moverIsPlayer ? v : -v);
            const text = await geminiService.analyzeMove({
                fenBefore: m.fenBefore,
                fenAfter: fenAfterMove(m),
                movePlayed: m.san,
                annotation: f.annotation ?? undefined,
                bestMoveSan: f.bestSan,
                engineAgreed: f.engineAgreed,
                evalBefore: toPlayer(f.before),
                evalAfter: toPlayer(f.after),
                winChangePct: -f.winLoss,
                pgn: moves.slice(0, idx + 1).map((mm, i) => (mm.color === 'w' ? `${Math.floor(i / 2) + 1}. ${mm.san}` : mm.san)).join(' '),
                playerColor,
                opponentResponse: moves[idx + 1]?.san,
            }, i18n.language);
            setExplanations(prev => ({ ...prev, [idx]: text }));
        } catch (e) {
            setExplanations(prev => ({ ...prev, [idx]: `⚠️ ${aiErrorMessage(e, t)}` }));
        } finally {
            setExplaining(null);
        }
    };

    // Key moments for the coach chat (largest swings of win probability)
    const keyMoments = () => {
        const sign = playerColor === 'w' ? 1 : -1;
        const cp = (x: MoveReportData) => (x.mateBefore !== undefined ? (x.mateBefore > 0 ? 1000 : -1000) : Math.max(-1000, Math.min(1000, x.cpBefore))) * sign;
        const list: { m: MoveReportData; swing: number }[] = [];
        moves.forEach((m, i) => {
            const next = moves[i + 1];
            if (!next || m.noEval || next.noEval) return;
            const swing = Math.abs(winPctFromCp(cp(next)) - winPctFromCp(cp(m)));
            if (swing >= 8 || m.annotation) list.push({ m, swing });
        });
        return list.sort((a, b) => b.swing - a.swing).slice(0, 8).sort((a, b) => a.m.moveIndex - b.m.moveIndex).map(({ m }) => {
            const next = moves[m.moveIndex + 1];
            return `- ${moveLabel(m)}${m.annotation ? ` ${m.annotation}` : ''} by ${m.color === playerColor ? 'the user' : 'Stockfish'}: ${pawns(cp(m) / 100)} → ${pawns(cp(next) / 100)}${m.bestMoveSan ? ` (engine preferred ${m.bestMoveSan})` : ''}`;
        });
    };

    const sendChat = async (text: string) => {
        setChat(prev => [...prev, { role: 'user', content: text }]);
        setChatLoading(true);
        try {
            const sel = selected !== null ? moves[selected] : null;
            const answer = await geminiService.chatAboutGame(text, {
                pgn: pgnMoves,
                playerColor,
                result,
                language: i18n.language,
                keyMoments: keyMoments(),
                stats: `user accuracy ${stats.player.accuracy}%, average centipawn loss ${stats.player.acpl}; Stockfish accuracy ${stats.engine.accuracy}%; user errors: ${stats.player.counts['??']} blunders, ${stats.player.counts['?']} mistakes, ${stats.player.counts['?!']} inaccuracies`,
                openingName,
                selected: sel ? { label: moveLabel(sel), fenBefore: sel.fenBefore, fenAfter: fenAfterMove(sel), san: sel.san } : undefined,
                history: chat,
            });
            setChat(prev => [...prev, { role: 'ai', content: answer, generated: true }]);
        } catch (e) {
            setChat(prev => [...prev, { role: 'ai', content: `⚠️ ${aiErrorMessage(e, t)}` }]);
        } finally {
            setChatLoading(false);
        }
    };

    const movePairs: { num: number; white?: MoveReportData; black?: MoveReportData }[] = [];
    for (let i = 0; i < moves.length; i += 2) movePairs.push({ num: i / 2 + 1, white: moves[i], black: moves[i + 1] });

    const renderMoveButton = (m?: MoveReportData) => {
        if (!m) return <div className="flex-1" />;
        const isSel = selected === m.moveIndex;
        return (
            <button
                type="button"
                onClick={() => select(m.moveIndex)}
                className={cn(
                    'state-layer flex h-10 min-w-0 flex-1 items-center gap-1 rounded-full px-3 text-left font-mono transition-colors',
                    isSel ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-highest',
                )}
            >
                <span className={cn('truncate text-body-large', m.annotation ? ANNOTATION_COLOR[m.annotation] : '')}>{m.san}</span>
                {m.annotation && <span className={cn('text-label-large font-bold', ANNOTATION_COLOR[m.annotation])}>{m.annotation}</span>}
                {m.engineAgreed && <Icon name="smart_toy" size={14} className="ml-auto text-on-surface-variant opacity-70" />}
            </button>
        );
    };

    const renderInspector = (idx: number) => {
        const m = moves[idx];
        const f = fresh[idx];
        const fenAfter = fenAfterMove(m);
        const arrows: { startSquare: string; endSquare: string; color: string }[] = [
            { startSquare: m.playedMoveUci.slice(0, 2), endSquare: m.playedMoveUci.slice(2, 4), color: PLAYED_ARROW },
        ];
        if (f && f !== 'loading' && f.bestSan) {
            try {
                const bm = new Chess(m.fenBefore).move(f.bestSan);
                arrows.push({ startSquare: bm.from, endSquare: bm.to, color: BEST_ARROW });
            } catch { /* ignore */ }
        }
        const ann = f && f !== 'loading' ? f.annotation : m.annotation;
        return (
            <div ref={inspectorRef} className="my-2 flex scroll-mt-20 flex-col gap-3 rounded-xl bg-surface-container p-4 animate-fade-in">
                <div className="flex items-center justify-between">
                    <span className="text-title-small text-on-surface">
                        {moveLabel(m)}
                        {ann && <span className={cn('ml-1 font-bold', ANNOTATION_COLOR[ann])}>{ann}</span>}
                        <span className="ml-2 text-body-small text-on-surface-variant">{m.color === playerColor ? t('you') : 'Stockfish'}</span>
                    </span>
                    <IconButton icon="close" size="sm" iconSize={20} label={t('close')} onClick={() => setSelected(null)} />
                </div>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div className="mx-auto w-full max-w-[280px] shrink-0 overflow-hidden rounded-lg sm:mx-0 sm:w-[260px]">
                        <ReactChessboard
                            options={{
                                id: 'neurook-report-board',
                                position: fenAfter,
                                boardOrientation: playerColor === 'b' ? 'black' : 'white',
                                darkSquareStyle: { backgroundColor: boardColors.dark },
                                lightSquareStyle: { backgroundColor: boardColors.light },
                                darkSquareNotationStyle: { color: boardColors.light },
                                lightSquareNotationStyle: { color: boardColors.dark },
                                arrows,
                                allowDragging: false,
                            }}
                        />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-3">
                        {f === 'loading' || !f ? (
                            <div className="flex items-center gap-2 text-body-small text-on-surface-variant"><CircularProgress size={16} /> {t('reportAnalyzing')}</div>
                        ) : (
                            <div className="flex flex-col gap-1 rounded-lg bg-surface-container-highest p-3 text-body-medium">
                                <span className="text-label-medium text-on-surface-variant">{t('reportEngineCheck')}</span>
                                <span>
                                    {t('reportBefore')} <b className="tabular-nums">{pawns(f.before)}</b> → {t('reportAfter')} <b className="tabular-nums">{pawns(f.after)}</b>
                                    {f.winLoss >= 1 && <span className="text-on-surface-variant"> · −{f.winLoss.toFixed(0)}% {t('reportWinChance')}</span>}
                                </span>
                                {f.engineAgreed ? (
                                    <span className="flex items-center gap-1 text-success"><Icon name="check_circle" size={16} filled /> {t('reportEngineAgreed')}</span>
                                ) : f.bestSan && (
                                    <span className="flex items-center gap-2">
                                        <span className="inline-block h-1 w-4 rounded-full" style={{ background: BEST_ARROW }} />
                                        {t('bestWas', 'Mossa ottimale')}: <b className="font-mono">{f.bestSan}</b>
                                    </span>
                                )}
                                {f.bestLine && <span className="font-mono text-body-small text-on-surface-variant">{f.bestLine}</span>}
                                <span className="text-body-small text-on-surface-variant">{t('reportEvalNote')}</span>
                            </div>
                        )}

                        {explanations[idx] ? (
                            <div className="flex flex-col items-start gap-0.5">
                                <div className={cn('rounded-lg p-3', ann ? ANNOTATION_BG[ann] : 'bg-surface-container-highest')}>
                                    <Markdown compact>{explanations[idx]}</Markdown>
                                </div>
                                {!explanations[idx].startsWith('⚠️') && (
                                    <ReportAiButton key={idx} text={explanations[idx]} source="move" className="-ml-1" />
                                )}
                            </div>
                        ) : aiAllowed && (
                            <Button
                                variant="tonal"
                                icon="wand_stars"
                                loading={explaining === idx}
                                disabled={explaining !== null && explaining !== idx}
                                className="self-start"
                                onClick={() => explain(idx)}
                            >
                                {explaining === idx ? t('analyzing', 'Analisi...') : t('analyzeWithAI', 'Analizza con AI')}
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const errorChips = (['??', '?', '?!'] as const).filter(a => stats.player.counts[a] > 0);

    return (
        <FullScreenDialog
            open={isOpen}
            onClose={onClose}
            title={t('gameReport')}
            actions={
                <div className="flex items-center">
                    <PgnActions getPgn={reportPgn} filename={`neurook-${Date.now()}.pgn`} />
                </div>
            }
        >
            <div className="flex flex-col gap-4 px-4 pb-6 sm:px-6">
                {/* Result */}
                <Card variant="filled" className={cn('flex flex-wrap items-center gap-4 rounded-xl p-5', resultTone)}>
                    <div className="flex size-14 items-center justify-center rounded-full bg-surface/40">
                        <Icon name={result === 'win' ? 'trophy' : result === 'loss' ? 'flag' : 'balance'} filled size={28} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-headline-small">{resultLabel}</p>
                        <p className="text-body-medium opacity-85">
                            {t('reportMoves', { count: Math.ceil(moves.length / 2) })}
                            {difficulty !== undefined && ` · Stockfish ${difficultyLabel(difficulty, t)}`}
                        </p>
                        {openingName && <p className="mt-0.5 truncate text-body-small opacity-80">📖 {localOpeningName(openingName)}</p>}
                    </div>
                </Card>

                {/* Statistics */}
                <Card variant="filled" className="flex flex-col gap-3 rounded-xl bg-surface-container p-4">
                    <p className="text-title-small text-on-surface">{t('reportStats')}</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <StatBox label={t('reportAccuracyYou')} value={`${accuracy ?? stats.player.accuracy}%`} tone="text-primary" />
                        <StatBox label={t('reportAccuracyEngine')} value={`${stats.engine.accuracy}%`} />
                        <StatBox label={t('reportAcpl')} value={stats.player.acpl} sub={t('reportAcplHint')} />
                        <StatBox label={t('reportBestMoves')} value={`${stats.player.bestMoves}/${stats.player.moves}`} sub={t('reportBestMovesHint')} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {errorChips.length === 0 ? (
                            <span className="flex items-center gap-1.5 text-body-medium text-success"><Icon name="check_circle" size={18} filled /> {t('reportNoErrors')}</span>
                        ) : errorChips.map(a => (
                            <span key={a} className={cn('inline-flex h-7 items-center gap-1 rounded-sm px-2.5 text-label-large', ANNOTATION_BG[a])}>
                                {stats.player.counts[a]} <span className="font-mono">{a}</span> {t(`ann_${a === '??' ? 'blunder' : a === '?' ? 'mistake' : 'inaccuracy'}`)}
                            </span>
                        ))}
                    </div>
                    {stats.worstMove && (
                        <button
                            type="button"
                            onClick={() => select(stats.worstMove!.move.moveIndex)}
                            className="state-layer flex items-center gap-3 rounded-lg bg-error-container/60 px-3 py-2 text-left text-on-surface"
                        >
                            <Icon name="warning" size={20} className="text-error" />
                            <span className="flex-1 text-body-medium">
                                {t('reportWorstMove')}: <b className="font-mono">{moveLabel(stats.worstMove.move)}</b>
                                <span className="text-on-surface-variant"> · −{stats.worstMove.winLoss.toFixed(0)}% {t('reportWinChance')}</span>
                            </span>
                            <Icon name="chevron_right" size={20} />
                        </button>
                    )}
                </Card>

                {/* Win probability graph */}
                {graphData.length > 2 && (
                    <Card variant="filled" className="rounded-xl bg-surface-container p-4">
                        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2">
                            <p className="text-title-small text-on-surface">{t('reportWinGraph')}</p>
                            <p className="text-body-small text-on-surface-variant">{t('reportWinGraphHint')}</p>
                        </div>
                        <ResponsiveContainer width="100%" height={170}>
                            <AreaChart
                                data={graphData}
                                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                                onClick={(e: { activeTooltipIndex?: number | string | null }) => {
                                    const idx = Number(e?.activeTooltipIndex);
                                    if (Number.isInteger(idx) && moves[idx]) select(idx);
                                }}
                            >
                                <defs>
                                    <linearGradient id="winGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={colors.primary} stopOpacity={0.35} />
                                        <stop offset="100%" stopColor={colors.primary} stopOpacity={0.02} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid vertical={false} stroke={colors['outline-variant']} strokeOpacity={0.6} />
                                <XAxis dataKey="ply" hide />
                                <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fontSize: 10, fill: colors['on-surface-variant'] }} tickFormatter={(v: number) => `${v}%`} tickLine={false} axisLine={false} width={36} />
                                <ReferenceLine y={50} stroke={colors.outline} strokeDasharray="4 4" />
                                {selected !== null && <ReferenceLine x={selected} stroke={colors.tertiary} strokeWidth={2} />}
                                <Tooltip
                                    cursor={{ stroke: colors.outline, strokeDasharray: '3 3' }}
                                    contentStyle={{ backgroundColor: colors['inverse-surface'], border: 'none', borderRadius: 8, fontSize: 12 }}
                                    itemStyle={{ color: colors['inverse-on-surface'] }}
                                    labelStyle={{ color: colors['inverse-on-surface'], opacity: 0.8 }}
                                    formatter={(v) => [`${v}%`, t('winProbability')]}
                                    labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="win"
                                    stroke={colors.primary}
                                    fill="url(#winGrad)"
                                    strokeWidth={2}
                                    baseValue={50}
                                    animationDuration={800}
                                    dot={(props: { cx?: number; cy?: number; index?: number; payload?: { mark?: string } }) =>
                                        props.payload?.mark
                                            ? <circle key={props.index} cx={props.cx} cy={props.cy} r={4.5} fill={props.payload.mark === '??' ? colors.error : colors.warning} stroke={colors['surface-container']} strokeWidth={2} />
                                            : <g key={props.index} />}
                                    activeDot={{ r: 4, fill: colors.primary }}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </Card>
                )}

                {/* Legend */}
                <div className="flex flex-wrap gap-4 px-1 text-body-small text-on-surface-variant">
                    <span className="flex items-center gap-1.5"><span className="inline-block h-1 w-4 rounded-full" style={{ background: BEST_ARROW }} />{t('bestMoveArrow', 'Mossa ottimale')}</span>
                    <span className="flex items-center gap-1.5"><span className="inline-block h-1 w-4 rounded-full" style={{ background: PLAYED_ARROW }} />{t('playedMoveArrow', 'Mossa giocata')}</span>
                    <span className="flex items-center gap-1.5"><Icon name="smart_toy" size={14} />{t('reportEngineChoice')}</span>
                </div>

                {/* Annotated move list with inline inspector */}
                <section>
                    <p className="text-title-medium text-on-surface">{t('annotatedMoves')}</p>
                    <p className="mb-3 text-body-small text-on-surface-variant">{t('clickMoveToInspect', 'Clicca una mossa per vederla sulla scacchiera')}</p>
                    <div className="flex flex-col gap-2">
                        {movePairs.map(({ num, white, black }) => (
                            <React.Fragment key={num}>
                                <div className="flex items-center gap-2">
                                    <span className="w-7 shrink-0 text-right font-mono text-body-medium text-on-surface-variant tabular-nums">{num}.</span>
                                    <div className="flex min-w-0 flex-1 gap-2">
                                        {renderMoveButton(white)}
                                        {renderMoveButton(black)}
                                    </div>
                                </div>
                                {selected !== null && (selected === white?.moveIndex || selected === black?.moveIndex) && renderInspector(selected)}
                            </React.Fragment>
                        ))}
                    </div>
                </section>

                {/* Coach chat about the game */}
                {aiAllowed && <Card variant="filled" className="overflow-hidden rounded-xl bg-surface-container-low [--field-bg:var(--md-sys-color-surface-container-low)]">
                    <div className="flex items-center gap-3 px-4 pt-4">
                        <div className="flex size-10 items-center justify-center rounded-full bg-tertiary-container text-on-tertiary-container">
                            <Icon name="forum" size={20} />
                        </div>
                        <div>
                            <p className="text-title-small text-on-surface">{t('reportChatTitle')}</p>
                            <p className="text-body-small text-on-surface-variant">{t('reportChatDesc')}</p>
                        </div>
                    </div>
                    <ChatInterface
                        messages={[{ role: 'ai', content: t('reportChatGreeting') }, ...chat]}
                        onSendMessage={sendChat}
                        loading={chatLoading}
                        suggestions={[t('reportChatSuggest1'), t('reportChatSuggest2'), t('reportChatSuggest3')]}
                        className="min-h-[360px]"
                    />
                </Card>}
            </div>
        </FullScreenDialog>
    );
};
