import React, { useState, useEffect } from 'react';
import type { EngineEvaluation } from '@/hooks/useStockfish';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { geminiService } from '@/lib/ai/gemini';
import { Brain, Loader2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface AnalysisPanelProps {
    evaluation: EngineEvaluation | null;
    fen: string;
}

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ evaluation, fen }) => {
    const { t, i18n } = useTranslation();
    const [analysis, setAnalysis] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        setAnalysis(null);
    }, [evaluation?.bestMove, fen]);

    const handleAnalyze = async () => {
        if (!evaluation?.bestMove) return;
        setIsLoading(true);
        try {
            const result = await geminiService.analyzeBestMove(fen, evaluation.bestMove, evaluation, i18n.language);
            setAnalysis(result);
        } catch (error) {
            console.error("Analysis failed:", error);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="w-64 bg-card border rounded-md p-4 flex flex-col gap-4 h-[600px]">
            <h2 className="font-bold text-lg">{t('evaluation')}</h2>
            <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-sm">CP:</span>
                    <span className="font-mono font-bold">
                        {evaluation?.cp
                            ? (evaluation.cp / 100 > 0 ? '+' : '') + (evaluation.cp / 100).toFixed(2)
                            : evaluation?.mate
                                ? `${t('mate')} ${evaluation.mate}`
                                : '-'}
                    </span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-sm">{t('depth')}:</span>
                    <span className="font-mono">{evaluation?.depth || 0}</span>
                </div>
                <div className="flex flex-col gap-1">
                    <span className="text-muted-foreground text-sm">{t('bestMove')}:</span>
                    <span className="font-mono text-primary font-bold">{evaluation?.bestMove || '-'}</span>

                    {evaluation?.bestMove && (
                        <div className="mt-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleAnalyze}
                                disabled={isLoading}
                                className="w-full"
                            >
                                {isLoading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        {t('analyzing')}
                                    </>
                                ) : (
                                    <>
                                        <Brain className="mr-2 h-4 w-4" />
                                        {t('analyze')}
                                    </>
                                )}
                            </Button>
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
                            height: `${Math.min(100, Math.max(0, 50 + (evaluation?.cp || 0) / 10))}%`,
                            opacity: evaluation ? 1 : 0.2
                        }}
                    />
                </div>
            </div>
        </div>
    );
};
