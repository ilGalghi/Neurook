import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, CardHeader } from '@/components/m3';
import type { GameHistoryEntry } from '@/hooks/usePlayerStats';
import { computeOpeningStats } from '@/lib/chess/openingStats';
import { localOpeningName } from '@/lib/chess/openingNames';

const COLLAPSED = 6;

/** Win rate and accuracy for every opening played (grouped by family). */
export const OpeningStatsCard = ({ history }: { history: GameHistoryEntry[] | undefined }) => {
    const { t } = useTranslation();
    const [showAll, setShowAll] = useState(false);
    const stats = computeOpeningStats(history);
    const shown = showAll ? stats : stats.slice(0, COLLAPSED);

    return (
        <Card id="opening-stats" variant="filled" className="flex scroll-mt-4 flex-col gap-4 rounded-xl bg-surface-container p-5">
            <CardHeader icon="menu_book" title={t('openingStats')} subtitle={t('openingStatsDesc')} />
            {stats.length === 0 ? (
                <p className="py-4 text-center text-body-medium text-on-surface-variant">{t('openingStatsEmpty')}</p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {shown.map(s => (
                        <li key={s.family} className="flex flex-col gap-1.5 rounded-lg bg-surface-container-highest p-3">
                            <div className="flex items-baseline gap-2">
                                <span className="flex shrink-0 gap-0.5" aria-hidden>
                                    {s.colors.map(c => (
                                        <span key={c} className={'inline-block size-2.5 rounded-full border border-outline ' + (c === 'w' ? 'bg-white' : 'bg-neutral-900')} />
                                    ))}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-title-small text-on-surface">{localOpeningName(s.family)}</span>
                                <span className="shrink-0 text-body-small text-on-surface-variant">{t('colorGames', { count: s.games })}</span>
                            </div>
                            {/* W / D / L bar */}
                            <div className="flex h-2 overflow-hidden rounded-full bg-surface-container" role="img" aria-label={`${s.wins}/${s.draws}/${s.losses}`}>
                                <span className="bg-success" style={{ width: `${(s.wins / s.games) * 100}%` }} />
                                <span className="bg-warning" style={{ width: `${(s.draws / s.games) * 100}%` }} />
                                <span className="bg-error" style={{ width: `${(s.losses / s.games) * 100}%` }} />
                            </div>
                            <div className="flex flex-wrap gap-x-4 text-body-small text-on-surface-variant">
                                <span><b className="tabular-nums text-success">{s.wins}</b> {t('formWin')} · <b className="tabular-nums text-warning">{s.draws}</b> {t('formDraw')} · <b className="tabular-nums text-error">{s.losses}</b> {t('formLoss')}</span>
                                <span>{t('winRate')}: <b className="tabular-nums text-on-surface">{s.winRate}%</b></span>
                                {s.accuracy > 0 && <span>{t('averageAccuracy')}: <b className="tabular-nums text-primary">{s.accuracy}%</b></span>}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {stats.length > COLLAPSED && (
                <Button variant="text" size="sm" className="self-start" trailingIcon={showAll ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} onClick={() => setShowAll(v => !v)}>
                    {showAll ? t('showLess') : t('showAllCount', { count: stats.length })}
                </Button>
            )}
        </Card>
    );
};
