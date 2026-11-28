import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, CardHeader, Dialog, IconButton } from '@/components/m3';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { RepertoirePicker } from '@/components/Repertoire/RepertoirePicker';
import { RepertoireTrainer } from '@/components/Repertoire/RepertoireTrainer';
import { localOpeningName } from '@/lib/chess/openingNames';
import { MAX_BOX, dueEntries, isDue, type RepertoireEntry } from '@/lib/chess/repertoire';
import { cn } from '@/lib/utils';
import type { TFunction } from 'i18next';

const formatDue = (e: RepertoireEntry, t: TFunction) => {
    if (isDue(e)) return t('repertoireDueNow');
    const hours = (e.due - Date.now()) / 3_600_000;
    if (hours < 1) return t('inMinutes', { count: Math.max(1, Math.round(hours * 60)) });
    return hours >= 24 ? t('inDays', { count: Math.round(hours / 24) }) : t('inHours', { count: Math.max(1, Math.round(hours)) });
};

/** The user's opening repertoire: edit it, see each line's review state, review now. */
export const RepertoireCard = () => {
    const { t } = useTranslation();
    const { stats, addToRepertoire, removeFromRepertoire, recordRepertoireReview } = usePlayerStats();
    const [editing, setEditing] = useState(false);
    const [queue, setQueue] = useState<RepertoireEntry[] | null>(null);
    const repertoire = stats.repertoire ?? [];
    const due = dueEntries(repertoire);

    const dueLabel = (e: RepertoireEntry) => formatDue(e, t);

    return (
        <Card id="repertoire" variant="filled" className="flex scroll-mt-4 flex-col gap-4 rounded-xl bg-surface-container p-5">
            <CardHeader
                icon="event_repeat"
                title={t('repertoire')}
                subtitle={t('repertoireDesc')}
                action={<IconButton icon="edit" label={t('repertoireEdit')} onClick={() => setEditing(true)} />}
            />

            {repertoire.length === 0 ? (
                <div className="flex flex-col items-start gap-3">
                    <p className="text-body-medium text-on-surface-variant">{t('repertoireEmpty')}</p>
                    <Button variant="tonal" icon="bookmark_add" onClick={() => setEditing(true)}>{t('repertoireChoose')}</Button>
                </div>
            ) : (
                <>
                    {(['w', 'b'] as const).map(owner => {
                        const list = repertoire.filter(e => e.owner === owner);
                        if (!list.length) return null;
                        return (
                            <div key={owner} className="flex flex-col gap-1">
                                <p className="text-label-large text-on-surface-variant">{owner === 'w' ? t('repertoireAsWhite') : t('repertoireAsBlack')}</p>
                                {list.map(e => (
                                    <div key={e.name} className="flex items-center gap-2 py-1">
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-body-large text-on-surface">{localOpeningName(e.name)}</p>
                                            <div className="flex items-center gap-2">
                                                {/* Leitner box: filled dots = how well the line is known */}
                                                <span className="flex gap-1" aria-hidden>
                                                    {Array.from({ length: MAX_BOX + 1 }).map((_, i) => (
                                                        <span key={i} className={cn('size-1.5 rounded-full', e.reviews && e.lastPerfect !== false && i <= e.box ? 'bg-primary' : 'bg-outline-variant')} />
                                                    ))}
                                                </span>
                                                <span className={cn('text-body-small', isDue(e) ? 'text-tertiary' : 'text-on-surface-variant')}>{dueLabel(e)}</span>
                                            </div>
                                        </div>
                                        <IconButton icon="play_arrow" size="sm" label={t('repertoireReviewNow')} onClick={() => setQueue([e])} />
                                        <IconButton icon="delete" size="sm" label={t('repertoireRemove')} onClick={() => removeFromRepertoire(e.name)} />
                                    </div>
                                ))}
                            </div>
                        );
                    })}
                    <Button icon="event_repeat" className="self-start" disabled={!due.length} onClick={() => setQueue(due)}>
                        {due.length ? t('repertoireReviewCount', { count: due.length }) : t('repertoireAllDone')}
                    </Button>
                </>
            )}

            <Dialog
                open={editing}
                onClose={() => setEditing(false)}
                icon="bookmark"
                headline={t('repertoireEdit')}
                supportingText={t('repertoireStepDesc')}
                className="max-w-[560px]"
                actions={<Button variant="text" onClick={() => setEditing(false)}>{t('close')}</Button>}
            >
                <div className="max-h-[55vh] overflow-y-auto pr-1">
                    <RepertoirePicker
                        selected={new Set(repertoire.map(e => e.name))}
                        onToggle={(name, owner) => (repertoire.some(e => e.name === name) ? removeFromRepertoire(name) : addToRepertoire(name, owner))}
                    />
                </div>
            </Dialog>

            <RepertoireTrainer open={!!queue} queue={queue ?? []} onResult={recordRepertoireReview} onClose={() => setQueue(null)} />
        </Card>
    );
};
