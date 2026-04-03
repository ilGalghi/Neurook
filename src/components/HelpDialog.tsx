import React from 'react';
import { useTranslation } from 'react-i18next';
import { X, Gamepad2, Brain, History, Target, RotateCcw, MessageSquare, Star, BarChart2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface HelpDialogProps {
    isOpen: boolean;
    onClose: () => void;
}

const HelpItem: React.FC<{ icon: React.ReactNode; title: string; description: string }> = ({ icon, title, description }) => (
    <div className="flex gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
        <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0 h-fit">
            {icon}
        </div>
        <div className="flex flex-col gap-0.5">
            <h3 className="font-semibold text-sm">{title}</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
        </div>
    </div>
);

export const HelpDialog: React.FC<HelpDialogProps> = ({ isOpen, onClose }) => {
    const { t } = useTranslation();

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-card border rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-primary/10 to-transparent">
                    <div className="flex items-center gap-2">
                        <span className="text-2xl">♟️</span>
                        <div>
                            <h2 className="font-bold text-lg">{t('helpTitle')}</h2>
                            <p className="text-xs text-muted-foreground">{t('helpSubtitle')}</p>
                        </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full">
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    <HelpItem
                        icon={<Gamepad2 className="h-4 w-4" />}
                        title={t('helpPlayTitle')}
                        description={t('helpPlayDesc')}
                    />
                    <HelpItem
                        icon={<Target className="h-4 w-4" />}
                        title={t('helpBestMoveTitle')}
                        description={t('helpBestMoveDesc')}
                    />
                    <HelpItem
                        icon={<Brain className="h-4 w-4" />}
                        title={t('helpAITitle')}
                        description={t('helpAIDesc')}
                    />
                    <HelpItem
                        icon={<MessageSquare className="h-4 w-4" />}
                        title={t('helpChatTitle')}
                        description={t('helpChatDesc')}
                    />
                    <HelpItem
                        icon={<History className="h-4 w-4" />}
                        title={t('helpHistoryTitle')}
                        description={t('helpHistoryDesc')}
                    />
                    <HelpItem
                        icon={<RotateCcw className="h-4 w-4" />}
                        title={t('helpUndoTitle')}
                        description={t('helpUndoDesc')}
                    />
                    <HelpItem
                        icon={<Star className="h-4 w-4" />}
                        title={t('helpAnnotationsTitle')}
                        description={t('helpAnnotationsDesc')}
                    />
                    <HelpItem
                        icon={<BarChart2 className="h-4 w-4" />}
                        title={t('helpAccuracyTitle')}
                        description={t('helpAccuracyDesc')}
                    />
                </div>

                {/* Footer */}
                <div className="p-4 border-t bg-muted/30 text-center">
                    <p className="text-xs text-muted-foreground">
                        {t('helpFooter')}
                    </p>
                </div>
            </div>
        </div>
    );
};
