import React, { useState, useEffect, useMemo } from 'react';
import type { EngineEvaluation } from '@/hooks/useStockfish';
import { useTranslation } from 'react-i18next';
import { formatLine, geminiService, uciLineToSan } from '@/lib/ai/gemini';
import { analyzePosition, PIECE_GLYPH } from '@/lib/chess/positionInfo';
import { aiErrorMessage } from '@/lib/ai/errors';
import { Button, Icon, LinearProgress, Markdown } from '@/components/m3';
import { ReportAiButton } from '@/components/AI/ReportAiButton';
import { getPlayerEval, winPctFromCp } from '@/lib/chess/eval';
import { cn } from '@/lib/utils';
import { localOpeningName } from '@/lib/chess/openingNames';
import { useAiAllowed } from '@/lib/age';

export interface LastMoveInfo {
    san: string;
    fenBefore: string;
    fenAfter: string;
    evalBefore?: number;
    evalAfter?: number;
    bestMoveSan?: string;
    engineAgreed?: boolean;
    annotation?: string;
    opponentResponse?: string;
    engineLineAfter?: string;
    pgn: string;
}

interface AnalysisPanelProps {
    evaluation: EngineEvaluation | null;
    fen: string;
    lastMove: LastMoveInfo | null;
    pgn: string;
    openingName?: string;
    /** Plies played (for the game phase). */
    plies?: number;
    showBestMove?: boolean;
    playerColor?: 'w' | 'b';
    isReviewMode?: boolean;
}

const Stat = ({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) => (
    <div className={cn('flex flex-col gap-0.5 rounded-md bg-surface-container-high px-3 py-2.5', className)}>
        <span className="text-label-medium text-on-surface-variant">{label}</span>
        <span className="font-mono text-title-medium tabular-nums text-on-surface">{value}</span>
    </div>
);

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ evaluation, fen, lastMove, pgn, openingName, plies = 0, showBestMove = true, playerColor = 'w', isReviewMode = false }) => {
    const { t, i18n } = useTranslation();
    const aiAllowed = useAiAllowed();
    const [analysis, setAnalysis] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [analyzingWhat, setAnalyzingWhat] = useState<'best' | 'last' | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Clear the explanation only when the position changes (not on every engine update)
    useEffect(() => {
        setAnalysis(null);
        setAnalyzingWhat(null);
        setError(null);
    }, [fen]);

    const { playerCp, playerMate, winPct } = getPlayerEval(evaluation, fen, playerColor);
    const info = useMemo(() => analyzePosition(fen, playerColor, plies), [fen, playerColor, plies]);
    const bestSan = useMemo(() => uciLineToSan(fen, evaluation?.bestMove, 1)[0], [fen, evaluation?.bestMove]);
    const mainLine = useMemo(() => {
        const sans = uciLineToSan(fen, evaluation?.pvh, 8);
        return sans.length > 1 ? formatLine(fen, sans) : null;
    }, [fen, evaluation?.pvh]);
    const oppColor = playerColor === 'w' ? 'b' : 'w';
    const glyphs = (types: string[], color: 'w' | 'b') => types.map(tp => PIECE_GLYPH[tp][color]).join('');

    const run = async (what: 'best' | 'last', task: () => Promise<string>) => {
        setIsLoading(true);
        setAnalyzingWhat(what);
        setError(null);
        try {
            setAnalysis(await task());
        } catch (e) {
            console.error("Analysis failed:", e);
            setError(aiErrorMessage(e, t));
            setAnalyzingWhat(null);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAnalyzeBest = () => {
        if (!evaluation?.bestMove) return;
        run('best', () => geminiService.analyzeBestMove({ fen, evaluation, playerColor, pgn, openingName }, i18n.language));
    };

    const handleAnalyzeLast = () => {
        if (!lastMove) return;
        run('last', () => geminiService.analyzeMove({
            fenBefore: lastMove.fenBefore,
            fenAfter: lastMove.fenAfter,
            movePlayed: lastMove.san,
            annotation: lastMove.annotation,
            bestMoveSan: lastMove.bestMoveSan,
            engineAgreed: lastMove.engineAgreed,
            evalBefore: lastMove.evalBefore,
            evalAfter: lastMove.evalAfter,
            winChangePct: lastMove.evalBefore !== undefined && lastMove.evalAfter !== undefined
                ? winPctFromCp(lastMove.evalAfter * 100) - winPctFromCp(lastMove.evalBefore * 100) : undefined,
            engineLineAfter: lastMove.engineLineAfter,
            pgn: lastMove.pgn,
            playerColor,
            opponentResponse: lastMove.opponentResponse,
        }, i18n.language));
    };

    const evalText = playerCp !== undefined
        ? (playerCp / 100 > 0 ? '+' : '') + (playerCp / 100).toFixed(2)
        : playerMate !== undefined
            ? (Math.abs(playerMate) === 9999 ? t('checkmate') : `${t('mate')} ${playerMate}`)
            : '—';

    const evalTone = playerCp === undefined && playerMate === undefined
        ? 'text-on-surface'
        : (playerMate ?? playerCp ?? 0) > 0 ? 'text-primary' : (playerMate ?? playerCp ?? 0) < 0 ? 'text-error' : 'text-on-surface';

    return (
        <div className="flex flex-col gap-4 p-4">
            {/* Headline evaluation */}
            <div className="flex items-end justify-between gap-4">
                <div>
                    <p className="text-label-large text-on-surface-variant">{t('evaluation')}</p>
                    <p className={cn('font-mono text-display-small tabular-nums', evalTone)}>{evalText}</p>
                </div>
                <div className="text-right">
                    <p className="text-label-medium text-on-surface-variant">{t('winProbability')}</p>
                    <p className="font-mono text-title-large tabular-nums text-on-surface">{winPct !== undefined ? `${winPct.toFixed(1)}%` : '—'}</p>
                </div>
            </div>
            <LinearProgress value={winPct ?? 50} className={cn('h-2', !evaluation && 'opacity-40')} />

            <div className={cn('grid gap-2', showBestMove ? 'grid-cols-2' : 'grid-cols-1')}>
                <Stat label={t('depth')} value={evaluation?.depth || 0} />
                {showBestMove && (
                    <Stat label={t('bestMove')} value={<span className="text-primary">{bestSan || '—'}</span>} />
                )}
            </div>

            {showBestMove && mainLine && (
                <div className="rounded-md bg-surface-container-high px-3 py-2.5">
                    <p className="text-label-medium text-on-surface-variant">{t('engineMainLine')}</p>
                    <p className="font-mono text-body-medium text-on-surface">{mainLine}</p>
                </div>
            )}

            {/* Position facts (computed, no engine) */}
            <div className="flex flex-col gap-2 rounded-lg bg-surface-container-high p-4">
                <h3 className="flex items-center gap-2 text-title-small text-on-surface">
                    <Icon name="query_stats" size={20} className="text-primary" /> {t('positionData')}
                </h3>
                <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2 text-body-medium">
                    <dt className="text-on-surface-variant">{t('posMaterial')}</dt>
                    <dd className={cn('tabular-nums', info.materialDiff > 0 ? 'text-success' : info.materialDiff < 0 ? 'text-error' : 'text-on-surface')}>
                        {info.materialDiff === 0 ? t('posEqual') : `${info.materialDiff > 0 ? '+' : ''}${info.materialDiff}`}
                    </dd>
                    {(info.capturedByPlayer.length > 0 || info.capturedByOpponent.length > 0) && (
                        <>
                            <dt className="text-on-surface-variant">{t('posCaptured')}</dt>
                            <dd className="flex flex-col text-title-medium leading-tight">
                                <span title={t('you')}>{glyphs(info.capturedByPlayer, oppColor) || '—'}</span>
                                <span className="text-on-surface-variant" title={t('theoryOpponent')}>{glyphs(info.capturedByOpponent, playerColor) || '—'}</span>
                            </dd>
                        </>
                    )}
                    <dt className="text-on-surface-variant">{t('posPhase')}</dt>
                    <dd>{t(`phase_${info.phase}`)}</dd>
                    <dt className="text-on-surface-variant">{t('posMobility')}</dt>
                    <dd className="tabular-nums">{t('you')} {info.mobility.player} · {t('theoryOpponent')} {info.mobility.opponent}</dd>
                    <dt className="text-on-surface-variant">{t('posHanging')}</dt>
                    <dd className="flex flex-col">
                        {info.hanging.player.length === 0 && info.hanging.opponent.length === 0 ? (
                            <span className="text-on-surface-variant">{t('posNoHanging')}</span>
                        ) : (
                            <>
                                {info.hanging.player.length > 0 && (
                                    <span className="text-error">{t('posYourHanging')}: {info.hanging.player.map(h => `${PIECE_GLYPH[h.type][playerColor]}${h.square}`).join(' ')}</span>
                                )}
                                {info.hanging.opponent.length > 0 && (
                                    <span className="text-success">{t('posTheirHanging')}: {info.hanging.opponent.map(h => `${PIECE_GLYPH[h.type][oppColor]}${h.square}`).join(' ')}</span>
                                )}
                            </>
                        )}
                    </dd>
                    <dt className="text-on-surface-variant">{t('posChecks')}</dt>
                    <dd className="tabular-nums">{info.inCheck ? `${t('posInCheck')} · ` : ''}{info.checksAvailable}</dd>
                    {openingName && (
                        <>
                            <dt className="text-on-surface-variant">{t('posOpening')}</dt>
                            <dd className="truncate">{localOpeningName(openingName)}</dd>
                        </>
                    )}
                </dl>
            </div>

            {isReviewMode && (
                <div className="flex items-start gap-2 rounded-md bg-warning-container px-3 py-2 text-body-small text-on-warning-container">
                    <Icon name="history" size={18} />
                    {t('reviewModeStatsNote', 'Dati relativi a questa mossa storica.')}
                </div>
            )}

            {/* AI Analysis Section */}
            {aiAllowed && (showBestMove && evaluation?.bestMove || lastMove) && (
                <div className="flex flex-col gap-3 rounded-lg bg-surface-container-high p-4">
                    <div className="flex items-center gap-2">
                        <Icon name="wand_stars" size={20} className="text-tertiary" />
                        <h3 className="text-title-small text-on-surface">{t('aiAnalysisSection')}</h3>
                    </div>
                    <p className="-mt-1 text-body-small text-on-surface-variant">{t('aiAnalysisInfo')}</p>

                    <div className="flex flex-col gap-2">
                        {showBestMove && evaluation?.bestMove && (
                            <Button
                                variant="tonal"
                                size="sm"
                                icon="biotech"
                                onClick={handleAnalyzeBest}
                                disabled={isLoading}
                                loading={isLoading && analyzingWhat === 'best'}
                                className="w-full"
                            >
                                {isLoading && analyzingWhat === 'best' ? t('analyzing') : t('analyzeBestMove')}
                            </Button>
                        )}
                        {lastMove && (
                            <Button
                                variant="outlined"
                                size="sm"
                                icon="history"
                                onClick={handleAnalyzeLast}
                                disabled={isLoading}
                                loading={isLoading && analyzingWhat === 'last'}
                                className="w-full"
                            >
                                {isLoading && analyzingWhat === 'last' ? t('analyzingLastMove') : `${t('analyzeLastMove')} (${lastMove.san})`}
                            </Button>
                        )}
                    </div>

                    {error && (
                        <p className="flex items-start gap-2 rounded-md bg-error-container px-3 py-2 text-body-small text-on-error-container">
                            <Icon name="error" size={18} /> {error}
                        </p>
                    )}

                    {analysis && (
                        <div className="flex flex-col items-start gap-0.5">
                            <div className="max-h-[260px] w-full overflow-y-auto rounded-md bg-surface-container-lowest p-3 text-on-surface animate-fade-in">
                                <Markdown compact>{analysis}</Markdown>
                            </div>
                            <ReportAiButton key={analysis} text={analysis} source="position" className="-ml-1" />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
