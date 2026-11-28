import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog } from '@/components/m3';
import { isCompleteDraft, setBirthMonth, type BirthMonthDraft } from '@/lib/age';
import { BirthMonthField } from './BirthMonthField';

/**
 * One-time question for installs that finished onboarding before the age screen
 * existed. Not dismissible: until it is answered the AI features stay off.
 */
export const AgeDialog = ({ open }: { open: boolean }) => {
    const { t } = useTranslation();
    const [draft, setDraft] = useState<BirthMonthDraft>({ year: null, month: null });

    return (
        <Dialog
            open={open}
            dismissible={false}
            icon="cake"
            headline={t('ageDialogTitle')}
            supportingText={t('ageDialogText')}
            actions={
                <Button disabled={!isCompleteDraft(draft)} onClick={() => isCompleteDraft(draft) && setBirthMonth(draft)}>
                    {t('continue')}
                </Button>
            }
        >
            <BirthMonthField value={draft} onChange={setDraft} />
        </Dialog>
    );
};
