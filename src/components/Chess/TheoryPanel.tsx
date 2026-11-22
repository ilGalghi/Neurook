import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { appLanguage } from '@/i18n';
import type { ExplorerResult, MainOpeningState, OpeningsDb } from '@/lib/chess/openingExplorer';
import { mainLineFrom, openingFamily } from '@/lib/chess/openingExplorer';
import { analyzeEndgames, type EndgameEntry } from '@/lib/chess/endgames';
import { ENDGAME_DEMOS } from '@/lib/chess/endgameDemos';
import { OPENING_IDEAS, suggestionsFor } from '@/lib/chess/openingIdeas';
import { Button, Chip, CircularProgress, Icon, LinearProgress, SegmentedButton } from '@/components/m3';
import { LinePlayer } from './LinePlayer';
import { cn } from '@/lib/utils';
import { localOpeningName } from '@/lib/chess/openingNames';
import { usePlayerStats } from '@/hooks/usePlayerStats';

interface TheoryPanelProps {
    explorer: ExplorerResult | null;
    fen: string;
    playerColor: 'w' | 'b';
    plies: number;
    /** Player rating, used to pick the suggested opening. */
    rating: number;
    /** Moves played so far (SAN). */
    history: string[];
    db: OpeningsDb | null;
    /** Stockfish's current best move for the side to move (UCI), to highlight matching theory. */
    engineBestUci?: string;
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

const useIdea = (name: string) => {
    const { i18n } = useTranslation();
    const idea = OPENING_IDEAS[name] ?? OPENING_IDEAS[openingFamily(name)];
    return idea ? idea[appLanguage(i18n.language)] : null;
};

/** Expanded content: animated line + explanation. */
const OpeningDetails = ({ s, playerColor }: { s: MainOpeningState; playerColor: 'w' | 'b' }) => {
    const { t } = useTranslation();
    const idea = useIdea(s.opening.name);
    const { stats, addToRepertoire, removeFromRepertoire } = usePlayerStats();
    const inRepertoire = (stats.repertoire ?? []).some(e => e.name === s.opening.name);
    return (
        <div className="flex flex-col gap-3 pt-1 animate-fade-in sm:flex-row sm:items-start" onClick={e => e.stopPropagation()}>
            <LinePlayer moves={s.opening.moves} orientation={playerColor} className="w-full max-w-[220px] shrink-0 self-center sm:self-start" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="text-body-medium">{idea ?? t('theoryNoIdea')}</p>
                {s.status === 'setup' && s.missing && (
                    <p className="text-body-small opacity-80">{t('theorySetupMissing')}: <span className="font-mono">{s.missing.join(' · ')}</span></p>
                )}
                <Button
                    size="sm"
                    variant={inRepertoire ? 'tonal' : 'outlined'}
                    icon={inRepertoire ? 'bookmark' : 'bookmark_add'}
                    className="self-start"
                    onClick={() => (inRepertoire ? removeFromRepertoire(s.opening.name) : addToRepertoire(s.opening.name, s.opening.owner))}
                >
                    {inRepertoire ? t('repertoireInRepertoire') : t('repertoireAdd')}
                </Button>
            </div>
        </div>
    );
};

const OpeningRow = ({ s, expanded, onToggle, myTurn, playerColor, engineMatch }: {
    engineMatch?: boolean;
    s: MainOpeningState;
    expanded: boolean;
    onToggle: () => void;
    myTurn: boolean;
    playerColor: 'w' | 'b';
}) => {
    const { t } = useTranslation();
    const reached = s.status === 'reached';
    const setup = s.status === 'setup';
    return (
        <div
            role="button"
            tabIndex={0}
            onClick={onToggle}
            onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onToggle()}
            className={cn(
                'state-layer flex w-full cursor-pointer flex-col gap-1.5 rounded-md px-3 py-2.5 text-left transition-colors',
                reached ? 'bg-primary-container text-on-primary-container' : expanded ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high',
            )}
        >
            <div className="flex w-full items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-label-large">{localOpeningName(s.opening.name)}</span>
                <span className="font-mono text-label-small opacity-70">{s.opening.eco}</span>
                {reached && <Icon name="check_circle" filled size={18} />}
                {engineMatch && <StockfishBadge />}
                {s.status === 'possible' && s.nextSan && (
                    <span className={cn('rounded-sm px-1.5 font-mono text-label-medium', myTurn && s.nextBy === s.opening.owner ? 'bg-primary text-on-primary' : 'bg-surface-container-highest text-on-surface')}>
                        {s.nextSan}
                    </span>
                )}
                {setup && s.missing && (
                    <span className="rounded-sm bg-surface-container-highest px-1.5 font-mono text-label-medium text-on-surface">
                        {s.missing.slice(0, 3).join(' ')}{s.missing.length > 3 ? '…' : ''}
                    </span>
                )}
                <Icon name={expanded ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={18} className="opacity-70" />
            </div>
            {s.status === 'possible' && (
                <>
                    <LineMoves moves={s.opening.moves} progress={s.progress} />
                    <LinearProgress value={(s.progress / s.opening.moves.length) * 100} className="h-1 bg-surface-container-highest" />
                </>
            )}
            {reached && s.transposed && <span className="text-body-small opacity-80">{t('theoryTransposed')}</span>}
            {expanded && <OpeningDetails s={s} playerColor={playerColor} />}
        </div>
    );
};

const EndgameRow = ({ e, current, playerColor }: { e: EndgameEntry; current?: boolean; playerColor: 'w' | 'b' }) => {
    const { t } = useTranslation();
    const [open, setOpen] = useState(!!current);
    const demo = ENDGAME_DEMOS[e.def.id];
    const tone = e.def.kind === 'draw' ? 'text-warning' : e.side === 'me' ? 'text-success' : e.side === 'opp' ? 'text-error' : 'text-on-surface-variant';
    return (
        <div
            role="button"
            tabIndex={0}
            onClick={() => setOpen(o => !o)}
            onKeyDown={ev => (ev.key === 'Enter' || ev.key === ' ') && setOpen(o => !o)}
            className={cn('state-layer flex w-full cursor-pointer flex-col gap-1 rounded-md px-3 py-2.5 text-left', current ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-surface-container-high')}
        >
            <div className="flex w-full items-center gap-2">
                <span className="min-w-0 flex-1 text-label-large">{t(`eg_${e.def.id}`)}</span>
                <span className={cn('text-label-small', current ? '' : tone)}>
                    {e.def.kind === 'draw' ? t('egDrawish') : e.side === 'both' ? t('egBalanced') : e.side === 'me' ? t('egForYou') : t('egForOpponent')}
                </span>
                <Icon name={open ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={18} />
            </div>
            {open && (
                <div className="flex flex-col gap-3 pt-1 animate-fade-in sm:flex-row sm:items-start" onClick={ev => ev.stopPropagation()}>
                    {demo && (
                        <LinePlayer
                            fen={demo.fen}
                            moves={demo.moves}
                            orientation={e.side === 'both' ? playerColor : 'w'}
                            speed={900}
                            className="w-full max-w-[220px] shrink-0 self-center sm:self-start"
                        />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <p className="text-body-medium">{t(`eg_${e.def.id}_tip`)}</p>
                        {demo?.moves.length ? <p className="text-body-small opacity-75">{t('egDemoNote')}</p> : demo ? <p className="text-body-small opacity-75">{t('egExampleNote')}</p> : null}
                    </div>
                </div>
            )}
        </div>
    );
};

const StockfishBadge = () => {
    const { t } = useTranslation();
    return (
        <span className="inline-flex h-5 items-center gap-0.5 rounded-xs bg-primary px-1.5 text-label-small text-on-primary" title={t('theoryEngineAgrees')}>
            <Icon name="smart_toy" size={12} filled /> SF
        </span>
    );
};

/**
 * Animated line card: the suggested attack/defence by default, or the line of a
 * book move the user tapped (whole continuation, not only the first move).
 */
const LineCard = ({ title, icon, name, startFen, moves, idea, next, engineAgrees, onNext, playerColor, onClose }: {
    title: string;
    icon: 'swords' | 'shield' | 'menu_book';
    name: string;
    startFen?: string;
    moves: string[];
    idea?: string | null;
    next?: { san: string; uci?: string };
    engineAgrees?: boolean;
    onNext?: () => void;
    playerColor: 'w' | 'b';
    onClose?: () => void;
}) => {
    const { t } = useTranslation();
    return (
        <div className="flex flex-col gap-3 rounded-lg bg-tertiary-container p-4 text-on-tertiary-container animate-fade-in">
            <div className="flex items-center gap-2">
                <Icon name={icon} filled size={20} />
                <span className="flex-1 text-label-large">{title}</span>
                {onClose && (
                    <button type="button" onClick={onClose} aria-label={t('close')} className="state-layer flex size-8 items-center justify-center rounded-full">
                        <Icon name="close" size={18} />
                    </button>
                )}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <LinePlayer key={`${startFen}-${moves.join(' ')}`} fen={startFen} moves={moves} orientation={playerColor} className="w-full max-w-[200px] shrink-0 self-center sm:self-start" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <p className="text-title-medium">{localOpeningName(name)}</p>
                    {idea && <p className="text-body-medium opacity-90">{idea}</p>}
                    {engineAgrees && (
                        <p className="flex items-center gap-1.5 text-body-small"><StockfishBadge /> {t('theoryEngineAgrees')}</p>
                    )}
                    {next && (
                        <button
                            type="button"
                            onClick={onNext}
                            className="state-layer inline-flex w-fit items-center gap-2 rounded-full bg-tertiary px-3 py-1.5 text-label-large text-on-tertiary"
                        >
                            <Icon name="lightbulb" size={18} filled />
                            {t('theoryNextStep')}: <span className="font-mono">{next.san}</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

/**
 * "Theory" tab: suggested opening, openings still available to each side
 * (updated move by move, exact lines + compatible setups), book continuations,
 * and the endgames still reachable with the material left, with animated demos.
 */
export const TheoryPanel = ({ explorer, fen, playerColor, plies, rating, history, db, engineBestUci, onPreview, previewUci }: TheoryPanelProps) => {
    const { t } = useTranslation();
    const [whose, setWhose] = useState<'mine' | 'opp'>('mine');
    const [expanded, setExpanded] = useState<string | null>(null);
    const [bookPick, setBookPick] = useState<string | null>(null);
    const { i18n } = useTranslation();
    const lang = appLanguage(i18n.language);
    const ideaFor = (name?: string) => {
        if (!name) return null;
        const idea = OPENING_IDEAS[name] ?? OPENING_IDEAS[openingFamily(name)];
        return idea ? idea[lang] : null;
    };
    // Reset the picked book move when the position changes
    const [pickFen, setPickFen] = useState(fen);
    if (pickFen !== fen) { setPickFen(fen); setBookPick(null); }
    const bookLine = useMemo(() => {
        if (!bookPick || !db) return null;
        const res = mainLineFrom(db, [...history, bookPick]);
        return { moves: res.moves.slice(history.length), name: res.name };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bookPick, db, history.join(' ')]);
    const oppColor = playerColor === 'w' ? 'b' : 'w';
    const sideToMove = fen.split(' ')[1] as 'w' | 'b';
    const myTurn = sideToMove === playerColor;

    const endgames = useMemo(() => analyzeEndgames(fen, playerColor), [fen, playerColor]);

    const lists = useMemo(() => {
        const main = explorer?.main ?? [];
        const rank = (s: MainOpeningState) => (s.status === 'reached' ? 0 : s.status === 'possible' ? 1 : 2);
        const sort = (a: MainOpeningState, b: MainOpeningState) =>
            rank(a) - rank(b) || b.progress - a.progress || (a.missing?.length ?? 0) - (b.missing?.length ?? 0) || a.opening.name.localeCompare(b.opening.name);
        return {
            mine: main.filter(s => s.opening.owner === playerColor).sort(sort),
            opp: main.filter(s => s.opening.owner === oppColor).sort(sort),
        };
    }, [explorer, playerColor, oppColor]);

    const suggestion = useMemo(() => {
        const available = lists.mine.filter(s => s.status !== 'reached');
        for (const name of suggestionsFor(playerColor, rating)) {
            const found = available.find(s => s.opening.name === name);
            if (found) return found;
        }
        return null;
    }, [lists.mine, playerColor, rating]);

    const shown = whose === 'mine' ? lists.mine : lists.opp;
    const exact = shown.filter(s => s.status !== 'setup');
    const setups = shown.filter(s => s.status === 'setup');
    const forYou = endgames.reachable.filter(e => e.side === 'me' && e.def.kind === 'win');
    const forOpp = endgames.reachable.filter(e => e.side === 'opp' && e.def.kind === 'win');
    const other = endgames.reachable.filter(e => !(e.def.kind === 'win' && e.side !== 'both'));

    const toggle = (s: MainOpeningState) => {
        const key = s.opening.name;
        setExpanded(prev => (prev === key ? null : key));
        if (s.nextUci && s.status === 'possible') onPreview(previewUci === s.nextUci ? null : s.nextUci);
    };

    const renderRows = (items: MainOpeningState[]) => (
        <div className="flex flex-col gap-2">
            {items.map(s => (
                <OpeningRow
                    key={s.opening.name}
                    s={s}
                    myTurn={myTurn}
                    playerColor={playerColor}
                    expanded={expanded === s.opening.name}
                    engineMatch={!!engineBestUci && myTurn && s.status === 'possible' && s.nextBy === playerColor && s.nextUci?.slice(0, 4) === engineBestUci.slice(0, 4)}
                    onToggle={() => toggle(s)}
                />
            ))}
        </div>
    );

    return (
        <div className="flex flex-col gap-5 p-4">
            {/* Current opening */}
            <section className="flex flex-col gap-2">
                <SectionTitle icon="menu_book">{t('theoryCurrentOpening')}</SectionTitle>
                {!explorer ? (
                    <div className="flex items-center gap-2 py-2 text-primary"><CircularProgress size={18} /><span className="text-body-small text-on-surface-variant">{t('loading')}</span></div>
                ) : explorer.current ? (
                    <div className="rounded-lg bg-primary-container px-4 py-3 text-on-primary-container">
                        <p className="text-label-small opacity-80">{explorer.current.eco} · {localOpeningName(openingFamily(explorer.current.name))}</p>
                        <p className="text-title-medium">{localOpeningName(explorer.current.name)}</p>
                        {explorer.outOfBook && <p className="mt-1 text-body-small opacity-80">{t('theoryOutOfBook')}</p>}
                    </div>
                ) : (
                    <p className="text-body-medium text-on-surface-variant">{plies === 0 ? t('theoryStart') : t('theoryOutOfBook')}</p>
                )}

                {explorer && explorer.book.length > 0 && (
                    <div className="flex flex-col gap-2">
                        <p className="text-label-medium text-on-surface-variant">
                            {myTurn ? t('theoryBookYou') : t('theoryBookOpponent')}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {explorer.book.slice(0, 8).map(b => {
                                const engine = !!engineBestUci && b.uci?.slice(0, 4) === engineBestUci.slice(0, 4);
                                const picked = bookPick === b.san;
                                return (
                                    <Chip
                                        key={b.san}
                                        kind="filter"
                                        selected={picked}
                                        onClick={() => {
                                            setBookPick(picked ? null : b.san);
                                            onPreview(picked ? null : b.uci ?? null);
                                        }}
                                        title={localOpeningName(b.name)}
                                        className={cn('max-w-full', engine && !picked && 'border-primary ring-1 ring-primary')}
                                    >
                                        <span className="font-mono">{b.san}</span>
                                        <span className="truncate text-body-small opacity-75">{localOpeningName(openingFamily(b.name))}</span>
                                        {engine && <StockfishBadge />}
                                    </Chip>
                                );
                            })}
                        </div>
                        {engineBestUci && explorer.book.some(b => b.uci?.slice(0, 4) === engineBestUci.slice(0, 4)) && (
                            <p className="flex items-center gap-1.5 text-body-small text-on-surface-variant"><StockfishBadge /> {t('theoryEngineInBook')}</p>
                        )}
                    </div>
                )}
            </section>

            {/* Suggested attack / defence */}
            {bookLine && bookPick ? (
                <LineCard
                    title={t('theoryPreview')}
                    icon="menu_book"
                    name={bookLine.name ?? bookPick}
                    startFen={fen}
                    moves={bookLine.moves}
                    idea={ideaFor(bookLine.name)}
                    engineAgrees={!!engineBestUci && explorer?.book.find(b => b.san === bookPick)?.uci?.slice(0, 4) === engineBestUci.slice(0, 4)}
                    playerColor={playerColor}
                    onClose={() => { setBookPick(null); onPreview(null); }}
                />
            ) : explorer && suggestion && (
                <LineCard
                    title={playerColor === 'w' ? t('theorySuggestedAttack') : t('theorySuggestedDefense')}
                    icon={playerColor === 'w' ? 'swords' : 'shield'}
                    name={suggestion.opening.name}
                    moves={suggestion.opening.moves}
                    idea={ideaFor(suggestion.opening.name)}
                    next={suggestion.status === 'possible' && suggestion.nextSan
                        ? { san: suggestion.nextSan, uci: suggestion.nextUci }
                        : suggestion.missing?.[0] ? { san: suggestion.missing[0] } : undefined}
                    engineAgrees={!!engineBestUci && suggestion.status === 'possible' && suggestion.nextUci?.slice(0, 4) === engineBestUci.slice(0, 4)}
                    onNext={() => suggestion.nextUci && onPreview(suggestion.nextUci)}
                    playerColor={playerColor}
                />
            )}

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
                    <div className="flex flex-col gap-1 rounded-lg bg-surface-container-high p-4">
                        <p className="text-label-large text-on-surface">{t('theoryNoneLeft')}</p>
                        <p className="text-body-small text-on-surface-variant">{t('theoryPrinciples')}</p>
                    </div>
                ) : (
                    <>
                        {exact.length > 0 && renderRows(exact)}
                        {setups.length > 0 && (
                            <>
                                <p className="pt-1 text-label-medium text-on-surface-variant">{t('theorySetups')}</p>
                                <p className="-mt-2 text-body-small text-on-surface-variant">{t('theorySetupsDesc')}</p>
                                {renderRows(setups)}
                            </>
                        )}
                    </>
                )}
            </section>

            {/* Endgames */}
            <section className="flex flex-col gap-3">
                <SectionTitle icon="chess_king" count={endgames.reachable.length + endgames.current.length}>{t('theoryEndgames')}</SectionTitle>
                <p className="text-body-small text-on-surface-variant">{t('theoryEndgamesDesc')}</p>
                {endgames.current.length > 0 && (
                    <div className="flex flex-col gap-2">
                        <p className="text-label-medium text-tertiary">{t('theoryEndgameNow')}</p>
                        {endgames.current.map(e => <EndgameRow key={`${e.def.id}-${e.side}`} e={e} current playerColor={playerColor} />)}
                    </div>
                )}
                {[
                    { label: t('egGroupForYou'), items: forYou },
                    { label: t('egGroupForOpponent'), items: forOpp },
                    { label: t('egGroupOther'), items: other },
                ].filter(g => g.items.length).map(g => (
                    <div key={g.label} className="flex flex-col gap-2">
                        <p className="text-label-medium text-on-surface-variant">{g.label}</p>
                        {g.items.map(e => <EndgameRow key={`${e.def.id}-${e.side}`} e={e} playerColor={playerColor} />)}
                    </div>
                ))}
                {endgames.reachable.length === 0 && endgames.current.length === 0 && (
                    <p className="text-body-medium text-on-surface-variant">{t('theoryNoEndgames')}</p>
                )}
            </section>
        </div>
    );
};
