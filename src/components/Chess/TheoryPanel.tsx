import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ExplorerResult, MainOpeningState } from '@/lib/chess/openingExplorer';
import { openingFamily } from '@/lib/chess/openingExplorer';
import { analyzeEndgames, type EndgameEntry } from '@/lib/chess/endgames';
import { Chip, CircularProgress, Icon, LinearProgress, SegmentedButton } from '@/components/m3';
import { cn } from '@/lib/utils';

interface TheoryPanelProps {
    explorer: ExplorerResult | null;
    fen: string;
    playerColor: 'w' | 'b';
    plies: number;
    /** Shows / clears a preview arrow on the board (UCI). */
    onPreview: (uci: string | null) => void;
    previewUci: string | null;
}

const SectionTitle = ({ icon, children, count }: { icon: 'menu_book' | 'flag' | 'chess_king'; children: React.ReactNode; count?: number }) => (
    <h3 className="flex items-center gap-2 text-title-small text-on-surface">
        <Icon name={icon} size={20} className="text-primary" />
        <span className="flex-1">{children}</span>
        {count !== undefined && <span className="text-label-medium text-on-surface-variant tabular-nums">{count}</span>}
    </h3>
);

/** Opening line with the already-played plies highlighted. */
const LineMoves = ({ moves, progress }: { moves: string[]; progress: number }) => (
    <span className="font-mono text-body-small">
        {moves.map((m, i) => (
            <React.Fragment key={i}>
                {i % 2 === 0 && <span className="text-on-surface-variant/70">{i / 2 + 1}.</span>}
                <span className={cn('px-0.5', i < progress ? 'text-on-surface-variant line-through decoration-primary/50' : i === progress ? 'rounded-xs bg-primary-container font-semibold text-on-primary-container' : 'text-on-surface-variant')}>
                    {m}
                </span>{' '}
            </React.Fragment>
        ))}
    </span>
);

const OpeningRow = ({ s, active, onToggle, myTurn }: { s: MainOpeningState; active: boolean; onToggle: () => void; myTurn: boolean }) => {
    const { t } = useTranslation();
    const reached = s.status === 'reached';
    return (
        <button
            type="button"
            onClick={reached ? undefined : onToggle}
            className={cn(
                'state-layer flex w-full flex-col gap-1.5 rounded-md px-3 py-2.5 text-left transition-colors',
                reached ? 'bg-primary-container text-on-primary-container' : active ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high',
            )}
        >
            <div className="flex w-full items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-label-large">{s.opening.name}</span>
                <span className="font-mono text-label-small opacity-70">{s.opening.eco}</span>
                {reached && <Icon name="check_circle" filled size={18} />}
                {!reached && s.nextSan && (
                    <span className={cn('rounded-sm px-1.5 font-mono text-label-medium', myTurn && s.nextBy === s.opening.owner ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface')}>
                        {s.nextSan}
                    </span>
                )}
            </div>
            {!reached && (
                <>
                    <LineMoves moves={s.opening.moves} progress={s.progress} />
                    <LinearProgress value={(s.progress / s.opening.moves.length) * 100} className="h-1 bg-surface-container-highest" />
                </>
            )}
            {reached && s.transposed && <span className="text-body-small opacity-80">{t('theoryTransposed')}</span>}
        </button>
    );
};

const EndgameRow = ({ e, current }: { e: EndgameEntry; current?: boolean }) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(!!current);
    const tone = e.def.kind === 'draw' ? 'text-warning' : e.side === 'me' ? 'text-success' : e.side === 'opp' ? 'text-error' : 'text-on-surface-variant';
    return (
        <button
            type="button"
            onClick={() => setOpen(o => !o)}
            className={cn('state-layer flex w-full flex-col gap-1 rounded-md px-3 py-2.5 text-left', current ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-surface-container-high')}
        >
            <div className="flex w-full items-center gap-2">
                <span className="min-w-0 flex-1 text-label-large">{t(`eg_${e.def.id}`)}</span>
                <span className={cn('text-label-small', current ? '' : tone)}>
                    {e.def.kind === 'draw' ? t('egDrawish') : e.side === 'both' ? t('egBalanced') : e.side === 'me' ? t('egForYou') : t('egForOpponent')}
                </span>
                <Icon name={open ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={18} />
            </div>
            {open && <p className="text-body-small opacity-90 animate-fade-in">{t(`eg_${e.def.id}_tip`)}</p>}
        </button>
    );
};

/**
 * "Theory" tab: openings still available to each side (updated move by move),
 * book continuations, and the endgames still reachable with the material left.
 */
export const TheoryPanel = ({ explorer, fen, playerColor, plies, onPreview, previewUci }: TheoryPanelProps) => {
    const { t } = useTranslation();
    const [whose, setWhose] = useState<'mine' | 'opp'>('mine');
    const oppColor = playerColor === 'w' ? 'b' : 'w';
    const sideToMove = fen.split(' ')[1] as 'w' | 'b';
    const myTurn = sideToMove === playerColor;

    const endgames = useMemo(() => analyzeEndgames(fen, playerColor), [fen, playerColor]);

    const lists = useMemo(() => {
        const main = explorer?.main ?? [];
        const sort = (a: MainOpeningState, b: MainOpeningState) =>
            (a.status === 'reached' ? -1 : 0) - (b.status === 'reached' ? -1 : 0) || b.progress - a.progress || a.opening.name.localeCompare(b.opening.name);
        return {
            mine: main.filter(s => s.opening.owner === playerColor).sort(sort),
            opp: main.filter(s => s.opening.owner === oppColor).sort(sort),
        };
    }, [explorer, playerColor, oppColor]);

    const shown = whose === 'mine' ? lists.mine : lists.opp;
    const forYou = endgames.reachable.filter(e => e.side === 'me' && e.def.kind === 'win');
    const forOpp = endgames.reachable.filter(e => e.side === 'opp' && e.def.kind === 'win');
    const other = endgames.reachable.filter(e => !(e.def.kind === 'win' && e.side !== 'both'));

    return (
        <div className="flex flex-col gap-5 p-4">
            {/* Current opening */}
            <section className="flex flex-col gap-2">
                <SectionTitle icon="menu_book">{t('theoryCurrentOpening')}</SectionTitle>
                {!explorer ? (
                    <div className="flex items-center gap-2 py-2 text-primary"><CircularProgress size={18} /><span className="text-body-small text-on-surface-variant">{t('loading')}</span></div>
                ) : explorer.current ? (
                    <div className="rounded-lg bg-primary-container px-4 py-3 text-on-primary-container">
                        <p className="text-label-small opacity-80">{explorer.current.eco} · {openingFamily(explorer.current.name)}</p>
                        <p className="text-title-medium">{explorer.current.name}</p>
                        {explorer.outOfBook && <p className="mt-1 text-body-small opacity-80">{t('theoryOutOfBook')}</p>}
                    </div>
                ) : (
                    <p className="text-body-medium text-on-surface-variant">{plies === 0 ? t('theoryStart') : t('theoryOutOfBook')}</p>
                )}

                {/* Book moves for the side to move */}
                {explorer && explorer.book.length > 0 && (
                    <div className="flex flex-col gap-2">
                        <p className="text-label-medium text-on-surface-variant">
                            {myTurn ? t('theoryBookYou') : t('theoryBookOpponent')}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {explorer.book.slice(0, 8).map(b => (
                                <Chip
                                    key={b.san}
                                    kind="filter"
                                    selected={previewUci === b.uci}
                                    onClick={() => onPreview(previewUci === b.uci ? null : b.uci ?? null)}
                                    title={b.name}
                                    className="max-w-full"
                                >
                                    <span className="font-mono">{b.san}</span>
                                    <span className="truncate text-body-small opacity-75">{openingFamily(b.name)}</span>
                                </Chip>
                            ))}
                        </div>
                    </div>
                )}
            </section>

            {/* Openings still available */}
            <section className="flex flex-col gap-3">
                <SectionTitle icon="flag" count={shown.length}>{t('theoryAvailable')}</SectionTitle>
                <SegmentedButton
                    dense
                    value={whose}
                    onChange={setWhose}
                    options={[
                        { value: 'mine', label: `${t('theoryMine')} (${lists.mine.length})` },
                        { value: 'opp', label: `${t('theoryOpponent')} (${lists.opp.length})` },
                    ]}
                />
                <p className="text-body-small text-on-surface-variant">{whose === 'mine' ? t('theoryMineDesc') : t('theoryOpponentDesc')}</p>
                {shown.length === 0 ? (
                    <p className="py-3 text-center text-body-medium text-on-surface-variant">{t('theoryNoneLeft')}</p>
                ) : (
                    <div className="flex flex-col gap-2">
                        {shown.map(s => (
                            <OpeningRow
                                key={s.opening.name}
                                s={s}
                                myTurn={myTurn}
                                active={!!s.nextUci && previewUci === s.nextUci}
                                onToggle={() => onPreview(previewUci === s.nextUci ? null : s.nextUci ?? null)}
                            />
                        ))}
                    </div>
                )}
            </section>

            {/* Endgames */}
            <section className="flex flex-col gap-3">
                <SectionTitle icon="chess_king" count={endgames.reachable.length + endgames.current.length}>{t('theoryEndgames')}</SectionTitle>
                <p className="text-body-small text-on-surface-variant">{t('theoryEndgamesDesc')}</p>
                {endgames.current.length > 0 && (
                    <div className="flex flex-col gap-2">
                        <p className="text-label-medium text-tertiary">{t('theoryEndgameNow')}</p>
                        {endgames.current.map(e => <EndgameRow key={`${e.def.id}-${e.side}`} e={e} current />)}
                    </div>
                )}
                {[
                    { label: t('egGroupForYou'), items: forYou },
                    { label: t('egGroupForOpponent'), items: forOpp },
                    { label: t('egGroupOther'), items: other },
                ].filter(g => g.items.length).map(g => (
                    <div key={g.label} className="flex flex-col gap-2">
                        <p className="text-label-medium text-on-surface-variant">{g.label}</p>
                        {g.items.map(e => <EndgameRow key={`${e.def.id}-${e.side}`} e={e} />)}
                    </div>
                ))}
                {endgames.reachable.length === 0 && endgames.current.length === 0 && (
                    <p className="text-body-medium text-on-surface-variant">{t('theoryNoEndgames')}</p>
                )}
            </section>
        </div>
    );
};
