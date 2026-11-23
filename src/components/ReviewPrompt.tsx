import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Capacitor } from '@capacitor/core';
import { Button, Dialog } from '@/components/m3';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { STORE_URL, diagnosticsFooter, mailtoSupport, openExternal } from '@/lib/contact';
import { localStore } from '@/lib/storage';

const KEY = 'review_prompt';

interface ReviewState {
    /** 'done' after rating or "no thanks": never ask again. */
    status: 'pending' | 'done';
    /** Ask once the player has at least this many wins. */
    askAtWins: number;
}

const FIRST_ASK_WINS = 3;
const MIN_GAMES = 5;
/** "Later" asks again after this many more wins. */
const SNOOZE_WINS = 5;

const readState = (): ReviewState => {
    try {
        const s = JSON.parse(localStore.getItem(KEY) ?? 'null');
        if (s && (s.status === 'pending' || s.status === 'done') && typeof s.askAtWins === 'number') return s;
    } catch { /* default */ }
    return { status: 'pending', askAtWins: FIRST_ASK_WINS };
};

const writeState = (s: ReviewState) => localStore.setItem(KEY, JSON.stringify(s));

/**
 * Asks for a Play Store review after a few wins, on Home (never mid-game).
 * A plain dialog with a store link: the in-app review API needs Google Play
 * services, which the app doesn't depend on. Android only.
 */
export const ReviewPrompt = ({ active }: { active: boolean }) => {
    const { t, i18n } = useTranslation();
    const { stats } = usePlayerStats();
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!active || open || Capacitor.getPlatform() !== 'android') return;
        const s = readState();
        if (s.status === 'pending' && stats.wins >= s.askAtWins && stats.gamesPlayed >= MIN_GAMES) {
            // Let the Home screen settle first
            const timer = setTimeout(() => setOpen(true), 800);
            return () => clearTimeout(timer);
        }
    }, [active, open, stats.wins, stats.gamesPlayed]);

    const finish = (next: ReviewState) => { writeState(next); setOpen(false); };
    const later = () => finish({ status: 'pending', askAtWins: stats.wins + SNOOZE_WINS });

    return (
        <Dialog
            open={open}
            onClose={later}
            icon="rate_review"
            headline={t('reviewTitle')}
            supportingText={t('reviewDesc', { wins: stats.wins })}
            className="max-w-[400px]"
            actions={
                <div className="flex w-full flex-col items-stretch gap-2">
                    <Button icon="star" onClick={() => { openExternal(STORE_URL); finish({ status: 'done', askAtWins: 0 }); }}>
                        {t('reviewRate')}
                    </Button>
                    <Button
                        variant="tonal"
                        icon="mail"
                        onClick={() => {
                            openExternal(mailtoSupport(t('contactEmailSubject'), diagnosticsFooter(i18n.language)));
                            later();
                        }}
                    >
                        {t('reviewFeedback')}
                    </Button>
                    <div className="flex justify-between">
                        <Button variant="text" onClick={() => finish({ status: 'done', askAtWins: 0 })}>{t('reviewNever')}</Button>
                        <Button variant="text" onClick={later}>{t('reviewLater')}</Button>
                    </div>
                </div>
            }
        />
    );
};
