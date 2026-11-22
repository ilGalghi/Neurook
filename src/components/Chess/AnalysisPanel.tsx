import React, { useState, useEffect } from 'react';
import type { EngineEvaluation } from '@/hooks/useStockfish';
import { useTranslation } from 'react-i18next';
import { geminiService } from '@/lib/ai/gemini';
import { aiErrorMessage } from '@/lib/ai/errors';
import { Button, Icon, LinearProgress, Markdown } from '@/components/m3';
import { getPlayerEval } from '@/lib/chess/eval';
import { cn } from '@/lib/utils';

export interface LastMoveInfo {
    san: string;
    fenBefore: string;
    fenAfter: string;
    evalBefore?: number;
    evalAfter?: number;
    bestMoveSan?: string;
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

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ evaluation, fen, lastMove, pgn, openingName, showBestMove = true, playerColor = 'w', isReviewMode = false }) => {
    const { t, i18n } = useTranslation();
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
            evalBefore: lastMove.evalBefore,
            evalAfter: lastMove.evalAfter,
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
                    <Stat label={t('bestMove')} value={<span className="text-primary">{evaluation?.bestMove || '—'}</span>} />
                )}
            </div>

            {isReviewMode && (
                <div className="flex items-start gap-2 rounded-md bg-warning-container px-3 py-2 text-body-small text-on-warning-container">
                    <Icon name="history" size={18} />
                    {t('reviewModeStatsNote', 'Dati relativi a questa mossa storica.')}
                </div>
            )}

            {/* AI Analysis Section */}
            {(showBestMove && evaluation?.bestMove || lastMove) && (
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
                        <div className="max-h-[260px] overflow-y-auto rounded-md bg-surface-container-lowest p-3 text-on-surface animate-fade-in">
                            <Markdown compact>{analysis}</Markdown>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
