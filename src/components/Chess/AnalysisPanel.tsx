import React, { useState, useEffect } from 'react';
import type { EngineEvaluation } from '@/hooks/useStockfish';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { geminiService } from '@/lib/ai/gemini';
import { Loader2, Microscope, History, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface AnalysisPanelProps {
    evaluation: EngineEvaluation | null;
    fen: string;
    lastMove: string | null;
    showBestMove?: boolean;
    playerColor?: 'w' | 'b';
    isReviewMode?: boolean;
}

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ evaluation, fen, lastMove, showBestMove = true, playerColor = 'w', isReviewMode = false }) => {
    const { t, i18n } = useTranslation();
    const [analysis, setAnalysis] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [analyzingWhat, setAnalyzingWhat] = useState<'best' | 'last' | null>(null);

    useEffect(() => {
        setAnalysis(null);
        setAnalyzingWhat(null);
    }, [evaluation?.bestMove, fen]);

    const isWhiteTurn = fen.split(' ')[1] === 'w';
    const rawCp = evaluation?.cp;
    const whiteCp = rawCp !== undefined ? (isWhiteTurn ? rawCp : -rawCp) : undefined;
    
    let whiteMate: number | undefined = undefined;
    if (evaluation?.mate !== undefined) {
        if (evaluation.mate === 0) {
            whiteMate = isWhiteTurn ? -9999 : 9999;
        } else {
            whiteMate = isWhiteTurn ? evaluation.mate : -evaluation.mate;
        }
    }

    const cpToWinPercent = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
    
    // We compute Win% relative to the PLAYER'S perspective, so it makes sense to the human viewing it.
    const perspectiveMultiplier = playerColor === 'w' ? 1 : -1;
    const playerMate = whiteMate !== undefined ? whiteMate * perspectiveMultiplier : undefined;
    const playerCp = whiteCp !== undefined ? whiteCp * perspectiveMultiplier : undefined;

    let winPct: number | undefined = undefined;
    if (playerMate !== undefined && playerMate !== 0) {
        winPct = playerMate > 0 ? 100 : 0;
    } else if (playerCp !== undefined) {
        winPct = cpToWinPercent(Math.max(-1000, Math.min(1000, playerCp)));
    }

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

    return (
        <div className="w-full xl:w-64 bg-card border rounded-md p-4 flex flex-col gap-4 xl:h-[600px]">
            <h2 className="font-bold text-lg">{t('evaluation')}</h2>
            <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-sm">CP:</span>
                    <span className="font-mono font-bold">
                        {playerCp !== undefined
                            ? (playerCp / 100 > 0 ? '+' : '') + (playerCp / 100).toFixed(2)
                            : playerMate !== undefined
                                ? `${t('mate')} ${playerMate}`
                                : '-'}
                    </span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-sm">Win %:</span>
                    <span className="font-mono">{winPct !== undefined ? `${winPct.toFixed(1)}%` : '-'}</span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-sm">{t('depth')}:</span>
                    <span className="font-mono">{evaluation?.depth || 0}</span>
                </div>

                {isReviewMode && (
                    <div className="bg-amber-500/10 text-amber-500 text-xs p-2 rounded-md border border-amber-500/20 mt-1">
                        {t('reviewModeStatsNote', 'Dati relativi a questa mossa storica.')}
                    </div>
                )}

                <div className="flex flex-col gap-2 my-2">
                    {showBestMove && (
                        <div className="flex flex-col gap-1">
                            <span className="text-muted-foreground text-sm">{t('bestMove')}:</span>
                            <span className="font-mono text-primary font-bold">{evaluation?.bestMove || '-'}</span>
                        </div>
                    )}


                {/* AI Analysis Section */}
                {(showBestMove && evaluation?.bestMove || lastMove) && (
                    <div className="mt-4 border-t pt-4">
                        <div className="flex items-center gap-2 mb-2">
                             <Sparkles className="h-4 w-4 text-primary" />
                             <h3 className="font-semibold text-sm">{t('aiAnalysisSection')}</h3>
                        </div>
                        <p className="text-xs text-muted-foreground mb-3">
                            {t('aiAnalysisInfo')}
                        </p>
                        
                        <div className="flex flex-col gap-2">
                            {showBestMove && evaluation?.bestMove && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleAnalyzeBest}
                                    disabled={isLoading}
                                    className="w-full relative overflow-hidden group border-primary/20 hover:border-primary/50"
                                >
                                    <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    {isLoading && analyzingWhat === 'best' ? (
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                        <Microscope className="mr-2 h-4 w-4" />
                                    )}
                                    {isLoading && analyzingWhat === 'best' ? t('analyzing') : t('analyzeBestMove')}
                                </Button>
                            )}

                            {lastMove && (
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={handleAnalyzeLast}
                                    disabled={isLoading}
                                    className="w-full"
                                >
                                    {isLoading && analyzingWhat === 'last' ? (
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                        <History className="mr-2 h-4 w-4" />
                                    )}
                                    {isLoading && analyzingWhat === 'last' ? t('analyzingLastMove') : t('analyzeLastMove')}
                                </Button>
                            )}
                        </div>
                    </div>
                )}
                </div>

                {analysis && (
                    <div className="mt-2 p-3 bg-muted/50 rounded text-xs leading-relaxed max-h-[200px] overflow-y-auto border border-border prose prose-invert prose-p:my-1 prose-headings:my-1 prose-strong:text-primary">
                        <ReactMarkdown>{analysis}</ReactMarkdown>
                    </div>
                )}
            </div>
            <div className="flex-1 flex justify-center py-4">
                <div className="h-full w-4 bg-muted rounded-full relative overflow-hidden border">
                    <div
                        className="absolute bottom-0 w-full bg-foreground transition-all duration-500"
                        style={{
                            height: `${Math.min(100, Math.max(0, winPct !== undefined ? winPct : 50))}%`,
                            opacity: evaluation ? 1 : 0.2
                        }}
                    />
                </div>
            </div>
        </div>
    );
};
