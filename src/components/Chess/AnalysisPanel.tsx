import React, { useState, useEffect } from 'react';
import type { EngineEvaluation } from '@/hooks/useStockfish';
import { useTranslation } from 'react-i18next';
import { geminiService } from '@/lib/ai/gemini';
import { Button, Icon, LinearProgress, Markdown } from '@/components/m3';
import { getPlayerEval } from '@/lib/chess/eval';
import { cn } from '@/lib/utils';

interface AnalysisPanelProps {
    evaluation: EngineEvaluation | null;
    fen: string;
    lastMove: string | null;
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

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ evaluation, fen, lastMove, showBestMove = true, playerColor = 'w', isReviewMode = false }) => {
    const { t, i18n } = useTranslation();
    const [analysis, setAnalysis] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [analyzingWhat, setAnalyzingWhat] = useState<'best' | 'last' | null>(null);

    useEffect(() => {
        setAnalysis(null);
        setAnalyzingWhat(null);
    }, [evaluation?.bestMove, fen]);

    const { playerCp, playerMate, winPct } = getPlayerEval(evaluation, fen, playerColor);

    const enrichedEval = evaluation ? {
        ...evaluation,
        playerColor,
        playerPerspectiveCp: playerCp,
        playerPerspectiveMate: playerMate,
        winPct: winPct !== undefined ? winPct.toFixed(1) + '%' : undefined
    } : null;

    const handleAnalyzeBest = async () => {
        if (!evaluation?.bestMove) return;
        setIsLoading(true);
        setAnalyzingWhat('best');
        try {
            const result = await geminiService.analyzeBestMove(fen, evaluation.bestMove, enrichedEval, i18n.language);
            setAnalysis(result);
        } catch (error) {
            console.error("Analysis failed:", error);
            setAnalyzingWhat(null);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAnalyzeLast = async () => {
        if (!lastMove) return;
        setIsLoading(true);
        setAnalyzingWhat('last');
        try {
            const result = await geminiService.analyzeUserMove(fen, lastMove, enrichedEval, i18n.language);
            setAnalysis(result);
        } catch (error) {
            console.error("Analysis failed:", error);
            setAnalyzingWhat(null);
        } finally {
            setIsLoading(false);
        }
    };

    const evalText = playerCp !== undefined
        ? (playerCp / 100 > 0 ? '+' : '') + (playerCp / 100).toFixed(2)
        : playerMate !== undefined
            ? `${t('mate')} ${playerMate}`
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

                    <div className="flex flex-wrap gap-2">
                        {showBestMove && evaluation?.bestMove && (
                            <Button
                                variant="tonal"
                                size="sm"
                                icon="biotech"
                                onClick={handleAnalyzeBest}
                                disabled={isLoading}
                                loading={isLoading && analyzingWhat === 'best'}
                                className="flex-1"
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
                                className="flex-1"
                            >
                                {isLoading && analyzingWhat === 'last' ? t('analyzingLastMove') : t('analyzeLastMove')}
                            </Button>
                        )}
                    </div>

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
