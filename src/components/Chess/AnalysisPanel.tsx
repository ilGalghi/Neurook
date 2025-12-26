import React from 'react';
import type { EngineEvaluation } from '@/hooks/useStockfish';
import { useTranslation } from 'react-i18next';

interface AnalysisPanelProps {
    evaluation: EngineEvaluation | null;
}

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ evaluation }) => {
    const { t } = useTranslation();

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
                </div>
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
