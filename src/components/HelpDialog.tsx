import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Icon, type IconName } from '@/components/m3';

interface HelpDialogProps {
    isOpen: boolean;
    onClose: () => void;
}

const HelpItem: React.FC<{ icon: IconName; title: string; description: string }> = ({ icon, title, description }) => (
    <div className="flex gap-4 py-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
            <Icon name={icon} size={20} />
        </div>
        <div className="flex flex-col gap-0.5">
            <h3 className="text-title-small text-on-surface">{title}</h3>
            <p className="text-body-medium text-on-surface-variant">{description}</p>
        </div>
    </div>
);

export const HelpDialog: React.FC<HelpDialogProps> = ({ isOpen, onClose }) => {
    const { t } = useTranslation();

    return (
        <Dialog
            open={isOpen}
            onClose={onClose}
            icon="help"
            headline={t('helpTitle')}
            supportingText={t('helpSubtitle')}
            actions={
                <>
                    <span className="mr-auto text-body-small text-on-surface-variant">{t('helpFooter')}</span>
                    <Button variant="text" onClick={onClose}>{t('close')}</Button>
                </>
            }
        >
            <div className="flex flex-col divide-y divide-outline-variant">
                <HelpItem icon="sports_esports" title={t('helpPlayTitle')} description={t('helpPlayDesc')} />
                <HelpItem icon="target" title={t('helpBestMoveTitle')} description={t('helpBestMoveDesc')} />
                <HelpItem icon="analytics" title={t('helpAITitle')} description={t('helpAIDesc')} />
                <HelpItem icon="menu_book" title={t('helpTheoryTitle')} description={t('helpTheoryDesc')} />
                <HelpItem icon="forum" title={t('helpChatTitle')} description={t('helpChatDesc')} />
                <HelpItem icon="history" title={t('helpHistoryTitle')} description={t('helpHistoryDesc')} />
                <HelpItem icon="undo" title={t('helpUndoTitle')} description={t('helpUndoDesc')} />
                <HelpItem icon="star" title={t('helpAnnotationsTitle')} description={t('helpAnnotationsDesc')} />
                <HelpItem icon="bar_chart" title={t('helpAccuracyTitle')} description={t('helpAccuracyDesc')} />
                <HelpItem icon="person" title={t('helpProfileTitle')} description={t('helpProfileDesc')} />
                <HelpItem icon="palette" title={t('helpCustomizeTitle')} description={t('helpCustomizeDesc')} />
            </div>
        </Dialog>
    );
};
