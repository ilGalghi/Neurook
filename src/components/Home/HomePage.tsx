import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { appLanguage } from '@/i18n';
import { dueEntries } from '@/lib/chess/repertoire';
import type { TFunction } from 'i18next';
import { AreaChart, Area, ResponsiveContainer, YAxis } from 'recharts';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { useGameSessions, type GameSession } from '@/hooks/useGameSessions';
import { buildPgn } from '@/lib/exportPgn';
import { PgnActions } from '@/components/PgnActions';
import { Badge, Button, Card, ClickableCard, Icon, IconButton, ListItem, Divider, LinearProgress } from '@/components/m3';
import { MiniBoard } from './MiniBoard';
import { AvatarDisplay } from '@/components/Profile/AvatarPicker';
import { LinePlayer } from '@/components/Chess/LinePlayer';
import { loadOpenings, type MainOpening } from '@/lib/chess/openingExplorer';
import { OPENING_IDEAS } from '@/lib/chess/openingIdeas';
import { ENDGAME_DEMOS } from '@/lib/chess/endgameDemos';
import { difficultyLabel } from '@/lib/chess/eval';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { cn } from '@/lib/utils';
import { localOpeningName } from '@/lib/chess/openingNames';

interface HomePageProps {
    onNavigate: (view: 'chess' | 'profile' | 'settings') => void;
    onNewGame: () => void;
    onResumeGame: (sessionId: string) => void;
    /** Starts a new game directly with the given colour (default level). */
    onStartGame: (color: 'w' | 'b') => void;
    /** Starts the "Guess my ELO" calibration game. */
    onStartCalibration: () => void;
    /** Opens the repertoire trainer (due openings). */
    onReviewRepertoire: () => void;
}

/** "in 3 days" style label for the next repertoire review. */
const formatDueIn = (due: number, t: (k: string, o?: Record<string, unknown>) => string) => {
    const hours = Math.max(0, (due - Date.now()) / 3_600_000);
    if (hours < 1) return t('inMinutes', { count: Math.max(1, Math.round(hours * 60)) });
    return hours < 24 ? t('inHours', { count: Math.max(1, Math.round(hours)) }) : t('inDays', { count: Math.round(hours / 24) });
};

// Format relative time
const formatRelativeTime = (timestamp: number, t: TFunction): string => {
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return t('justNow');
    if (minutes < 60) return t('minutesAgo', { count: minutes });
    if (hours < 24) return t('hoursAgo', { count: hours });
    return t('daysAgo', { count: days });
};

const movesCount = (pgn: string) => pgn.replace(/\[[^\]]*\]/g, ' ').split(/\s+/)
    .filter(tk => tk && !/^\d+\.+$/.test(tk) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(tk)).length;

/** Same item for everyone on a given day. */
const dayIndex = () => Math.floor(Date.now() / 86400000);

const greetingKey = () => {
    const h = new Date().getHours();
    return h < 5 ? 'greetNight' : h < 12 ? 'greetMorning' : h < 18 ? 'greetAfternoon' : 'greetEvening';
};

const SectionTitle = ({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) => (
    <div className="flex items-center justify-between">
        <h3 className="text-title-medium text-on-surface">{children}</h3>
        {action}
    </div>
);

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onNewGame, onResumeGame, onStartGame, onStartCalibration, onReviewRepertoire }) => {
    const { t, i18n } = useTranslation();
    const { stats } = usePlayerStats();
    const { sessions, deleteSession } = useGameSessions();
    const { colors } = useTheme();
    const lang = appLanguage(i18n.language);

    // Opening of the day (database loaded lazily)
    const [mainOpenings, setMainOpenings] = useState<MainOpening[] | null>(null);
    useEffect(() => { loadOpenings().then(db => setMainOpenings(db.main)).catch(() => undefined); }, []);
    const openingOfDay = mainOpenings?.length ? mainOpenings[dayIndex() % mainOpenings.length] : null;
    const endgameIds = Object.keys(ENDGAME_DEMOS).filter(id => ENDGAME_DEMOS[id].moves.length > 0);
    const endgameOfDay = endgameIds[(dayIndex() + 3) % endgameIds.length];

    const sessionPgn = (session: GameSession) => buildPgn(session.pgn, {
        playerName: stats.playerName,
        playerColor: session.playerColor,
        difficulty: session.difficulty,
        result: session.result,
    });

    const playerName = stats.playerName || t('guest');
    const ongoingGames = useMemo(() => sessions.filter(s => !s.isComplete).sort((a, b) => b.updatedAt - a.updatedAt), [sessions]);
    const lastGame = ongoingGames[0];
    const otherGames = ongoingGames.slice(1);

    // Rating trend over the last games
    const history = stats.ratingHistory || [];
    const recent = history.slice(-15);
    const ratingDelta = recent.length > 1 ? recent[recent.length - 1].rating - recent[0].rating : 0;
    const form = history.slice(1).slice(-10);
    const goal = stats.ratingGoal;
    const startRating = history[0]?.rating ?? stats.currentRating;
    const goalProgress = goal && goal > startRating
        ? Math.min(100, Math.max(0, Math.round((stats.currentRating - startRating) / (goal - startRating) * 100))) : 0;

    const calibrationGame = ongoingGames.find(s => s.calibration);
    const repertoire = stats.repertoire ?? [];
    const due = dueEntries(repertoire);
    const nextDue = repertoire.length ? Math.min(...repertoire.map(e => e.due)) : null;

    const goToMatchHistory = () => {
        onNavigate('profile');
        setTimeout(() => document.getElementById('match-history')?.scrollIntoView({ behavior: 'smooth' }), 100);
    };

    return (
        <div id="home-page" className="mx-auto flex w-full max-w-3xl animate-page-in flex-col gap-6 px-4 pb-10 sm:px-8 lg:max-w-6xl">
            {/* Top app bar */}
            <header className="flex h-16 items-center gap-3 md:h-20">
                <img src={`${import.meta.env.BASE_URL}logo/web/icon-192.png`} alt="" className="size-8 rounded-sm md:hidden" />
                <span className="flex-1 text-title-large text-on-surface md:hidden">Neurook</span>
                <span className="hidden flex-1 md:block" />
                <button type="button" onClick={() => onNavigate('profile')} className="state-layer rounded-full" aria-label={t('profile')}>
                    <AvatarDisplay avatarId={stats.avatarId || 'king'} colorId={stats.avatarColor || 'blue'} size="sm" />
                </button>
            </header>

            {/* Greeting */}
            <section className="flex flex-col gap-1">
                <p className="text-title-medium text-on-surface-variant">{t(greetingKey())}</p>
                <h1 className="text-headline-large text-on-surface md:text-display-small">{playerName}</h1>
            </section>

            {/* Phones/tablets: one column (order-* sets the reading order).
                Desktop (lg): two columns, games and daily content on the left, stats and shortcuts on the right. */}
            <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
            <div className="contents lg:order-none lg:flex lg:flex-col lg:gap-6">
            <div className="order-1 flex flex-col gap-6 lg:order-none">
            {/* "Guess my ELO": calibration game still to play */}
            {stats.calibrationPending && (
                <Card variant="filled" className="flex flex-col gap-3 rounded-xl bg-secondary-container p-5 text-on-secondary-container sm:flex-row sm:items-center">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-on-secondary">
                        <Icon name="psychology" size={26} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-title-medium">{t('calibrationCardTitle')}</p>
                        <p className="text-body-medium opacity-85">{t('calibrationCardDesc')}</p>
                    </div>
                    <Button
                        icon="play_arrow"
                        data-calibration
                        className="self-start bg-secondary text-on-secondary sm:self-center"
                        onClick={() => calibrationGame ? onResumeGame(calibrationGame.id) : onStartCalibration()}
                    >
                        {calibrationGame ? t('resume') : t('calibrationStart')}
                    </Button>
                </Card>
            )}
            {/* Hero: continue the last game, or start a new one */}
            {lastGame ? (
                <Card variant="filled" className="overflow-hidden rounded-xl bg-primary-container text-on-primary-container">
                    <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
                        <button
                            type="button"
                            data-resume
                            onClick={() => onResumeGame(lastGame.id)}
                            className="state-layer mx-auto w-full max-w-[220px] shrink-0 overflow-hidden rounded-lg shadow-elevation-2 sm:mx-0 sm:w-44"
                            aria-label={t('resume')}
                        >
                            <MiniBoard fen={lastGame.fen} orientation={lastGame.playerColor} />
                        </button>
                        <div className="flex min-w-0 flex-1 flex-col gap-3">
                            <div>
                                <p className="text-label-large opacity-80">{t('homeContinue')}</p>
                                <h2 className="text-headline-small">{difficultyLabel(lastGame.difficulty, t)}</h2>
                                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-body-medium opacity-85">
                                    <span className="flex items-center gap-1.5">
                                        <span className={cn('inline-block size-2.5 rounded-full border border-outline', lastGame.playerColor === 'w' ? 'bg-white' : 'bg-neutral-900')} />
                                        {lastGame.playerColor === 'w' ? t('white') : t('black')}
                                    </span>
                                    · {t('movesPlayed', { count: movesCount(lastGame.pgn) })} · {formatRelativeTime(lastGame.updatedAt, t)}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button icon="play_arrow" onClick={() => onResumeGame(lastGame.id)}>{t('resume')}</Button>
                                <Button variant="text" icon="add" onClick={onNewGame} data-newgame className="text-on-primary-container">{t('newGame')}</Button>
                            </div>
                        </div>
                    </div>
                </Card>
            ) : (
                <ClickableCard
                    variant="filled"
                    onClick={onNewGame}
                    data-newgame
                    className="group relative overflow-hidden rounded-xl bg-primary-container p-6 text-on-primary-container sm:p-8"
                >
                    <span aria-hidden className="pointer-events-none absolute -bottom-10 -right-4 select-none text-[180px] leading-none text-on-primary-container/10 transition-transform duration-500 ease-[var(--ease-emphasized)] group-hover:-translate-y-2 group-hover:rotate-[-6deg] sm:text-[220px]">♞</span>
                    <div className="relative flex flex-col gap-6">
                        <div className="flex size-14 items-center justify-center rounded-lg bg-primary text-on-primary">
                            <Icon name="chess_knight" filled size={32} />
                        </div>
                        <div>
                            <h2 className="text-headline-medium">{t('newGame')}</h2>
                            <p className="mt-1 max-w-[32ch] text-body-large opacity-80">{t('playDescription')}</p>
                        </div>
                        <span className="inline-flex h-10 w-fit items-center gap-2 rounded-full bg-primary pl-4 pr-6 text-label-large text-on-primary shadow-elevation-1">
                            <Icon name="play_arrow" filled size={20} />
                            {t('play')}
                        </span>
                    </div>
                </ClickableCard>
            )}
            </div>

            {/* Opening of the day */}
            {openingOfDay && (
                <section className="order-4 flex flex-col gap-3 lg:order-none">
                    <SectionTitle>{t('homeOpeningOfDay')}</SectionTitle>
                    <Card variant="filled" className="flex flex-col gap-4 rounded-xl bg-tertiary-container p-4 text-on-tertiary-container sm:flex-row sm:items-start">
                        <LinePlayer moves={openingOfDay.moves} orientation={openingOfDay.owner} className="w-full max-w-[220px] shrink-0 self-center sm:self-start" />
                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                            <div>
                                <p className="text-label-medium opacity-80">{openingOfDay.eco} · {openingOfDay.owner === 'w' ? t('homeForWhite') : t('homeForBlack')}</p>
                                <p className="text-title-large">{localOpeningName(openingOfDay.name)}</p>
                            </div>
                            <p className="text-body-medium opacity-90">{OPENING_IDEAS[openingOfDay.name]?.[lang]}</p>
                            <Button icon="play_arrow" className="self-start bg-tertiary text-on-tertiary" onClick={() => onStartGame(openingOfDay.owner)}>
                                {t('homeTryOpening', { color: openingOfDay.owner === 'w' ? t('white') : t('black') })}
                            </Button>
                        </div>
                    </Card>
                </section>
            )}

            {/* Endgame of the day */}
            {endgameOfDay && (
                <section className="order-5 flex flex-col gap-3 lg:order-none">
                    <SectionTitle>{t('homeEndgameOfDay')}</SectionTitle>
                    <Card variant="filled" className="flex flex-col gap-4 rounded-xl bg-surface-container p-4 sm:flex-row sm:items-start">
                        <LinePlayer fen={ENDGAME_DEMOS[endgameOfDay].fen} moves={ENDGAME_DEMOS[endgameOfDay].moves} speed={900} className="w-full max-w-[220px] shrink-0 self-center sm:self-start" />
                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                            <p className="text-title-large text-on-surface">{t(`eg_${endgameOfDay}`)}</p>
                            <p className="text-body-medium text-on-surface-variant">{t(`eg_${endgameOfDay}_tip`)}</p>
                        </div>
                    </Card>
                </section>
            )}

            {/* Other ongoing games */}
            {otherGames.length > 0 && (
                <section className="order-6 flex flex-col gap-3 lg:order-none">
                    <SectionTitle action={<Button variant="text" size="sm" trailingIcon="chevron_right" onClick={() => onNavigate('chess')}>{t('seeAll')}</Button>}>
                        {t('ongoingGames')}
                    </SectionTitle>
                    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
                        {otherGames.map((session) => (
                            <Card key={session.id} variant="filled" className="flex w-44 shrink-0 snap-start flex-col overflow-hidden rounded-xl bg-surface-container-high">
                                <button
                                    type="button"
                                    data-resume
                                    onClick={() => onResumeGame(session.id)}
                                    className="state-layer block p-2 pb-0 text-left"
                                    aria-label={t('resume')}
                                >
                                    <div className="aspect-square w-full overflow-hidden rounded-lg">
                                        <MiniBoard fen={session.fen} orientation={session.playerColor} />
                                    </div>
                                    <div className="px-2 pb-1 pt-3">
                                        <p className="truncate text-title-small text-on-surface">{difficultyLabel(session.difficulty, t)}</p>
                                        <p className="flex items-center gap-1.5 text-body-small text-on-surface-variant">
                                            <span className={'inline-block size-2 rounded-full border border-outline ' + (session.playerColor === 'w' ? 'bg-white' : 'bg-neutral-900')} />
                                            {formatRelativeTime(session.updatedAt, t)}
                                        </p>
                                    </div>
                                </button>
                                <div className="flex items-center justify-end gap-0.5 px-1 pb-1">
                                    <PgnActions small getPgn={() => sessionPgn(session)} />
                                    <IconButton icon="delete" size="sm" iconSize={18} onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }} label={t('deleteGame')} />
                                </div>
                            </Card>
                        ))}
                    </div>
                </section>
            )}
            </div>

            <div className="contents lg:order-none lg:flex lg:flex-col lg:gap-6">
            {/* Rating & form */}
            <section className="order-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:order-none lg:grid-cols-1">
                <ClickableCard onClick={() => onNavigate('profile')} className="flex flex-col gap-2 rounded-xl bg-surface-container p-4">
                    <div className="flex items-center justify-between">
                        <span className="text-label-large text-on-surface-variant">{t('currentRating')}</span>
                        {ratingDelta !== 0 && (
                            <Badge className={cn('h-6', ratingDelta > 0 ? 'bg-success-container text-on-success-container' : 'bg-error-container text-on-error-container')}>
                                <Icon name={ratingDelta > 0 ? 'trending_up' : 'trending_down'} size={14} />
                                {ratingDelta > 0 ? '+' : ''}{ratingDelta}
                            </Badge>
                        )}
                    </div>
                    <div className="flex items-end gap-3">
                        <span className="text-display-small tabular-nums text-on-surface">{stats.calibrationPending ? '?' : stats.currentRating}</span>
                        {recent.length > 2 && (
                            <div className="h-12 min-w-0 flex-1" aria-hidden>
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={recent} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                                        <defs>
                                            <linearGradient id="homeSpark" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor={colors.primary} stopOpacity={0.35} />
                                                <stop offset="100%" stopColor={colors.primary} stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <YAxis hide domain={['dataMin - 10', 'dataMax + 10']} />
                                        <Area type="monotone" dataKey="rating" stroke={colors.primary} strokeWidth={2} fill="url(#homeSpark)" dot={false} isAnimationActive={false} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                    <span className="text-body-small text-on-surface-variant">{t('homeBestRating', { rating: stats.bestRating })}</span>
                </ClickableCard>

                <ClickableCard onClick={goToMatchHistory} className="flex flex-col gap-3 rounded-xl bg-surface-container p-4">
                    <div className="flex items-center justify-between">
                        <span className="text-label-large text-on-surface-variant">{t('homeRecentForm')}</span>
                        <span className="text-body-small text-on-surface-variant">{t('homeGamesCount', { count: stats.gamesPlayed })}</span>
                    </div>
                    {form.length === 0 ? (
                        <p className="text-body-medium text-on-surface-variant">{t('homeNoGames')}</p>
                    ) : (
                        <div className="flex flex-wrap gap-1.5">
                            {form.map((g, i) => (
                                <span
                                    key={i}
                                    title={g.result}
                                    className={cn('flex size-7 items-center justify-center rounded-sm text-label-medium',
                                        g.result === 'win' ? 'bg-success-container text-on-success-container' : g.result === 'loss' ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container')}
                                >
                                    {g.result === 'win' ? t('formWin') : g.result === 'loss' ? t('formLoss') : t('formDraw')}
                                </span>
                            ))}
                        </div>
                    )}
                    <div className="mt-auto grid grid-cols-3 gap-2 text-center">
                        <div><p className="text-title-medium tabular-nums">{stats.currentStreak}</p><p className="text-label-small text-on-surface-variant">{t('homeStreak')}</p></div>
                        <div><p className="text-title-medium tabular-nums">{stats.averageAccuracy || 0}%</p><p className="text-label-small text-on-surface-variant">{t('averageAccuracy')}</p></div>
                        <div><p className="text-title-medium tabular-nums">{stats.wins}</p><p className="text-label-small text-on-surface-variant">{t('wins')}</p></div>
                    </div>
                </ClickableCard>
            </section>

            {/* Rating goal */}
            {goal && (
                <ClickableCard onClick={() => onNavigate('profile')} className="order-3 flex items-center gap-4 rounded-xl bg-surface-container p-4 lg:order-none">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                        <Icon name="flag" filled size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                            <span className="text-title-small">{t('ratingGoal')}: {goal}</span>
                            <span className="text-label-medium text-primary">{goalProgress}%</span>
                        </div>
                        <LinearProgress value={goalProgress} className="mt-2 h-2" />
                    </div>
                </ClickableCard>
            )}

            {/* Opening repertoire (spaced repetition) */}
            <ClickableCard
                onClick={() => (due.length ? onReviewRepertoire() : onNavigate('profile'))}
                data-repertoire
                className="order-3 flex items-center gap-4 rounded-xl bg-surface-container p-4 lg:order-none"
            >
                <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', due.length ? 'bg-tertiary text-on-tertiary' : 'bg-tertiary-container text-on-tertiary-container')}>
                    <Icon name="event_repeat" size={22} />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-title-small text-on-surface">{t('repertoire')}</p>
                    <p className="text-body-small text-on-surface-variant">
                        {repertoire.length === 0 ? t('repertoireEmptyHome')
                            : due.length ? t('repertoireDue', { count: due.length })
                                : t('repertoireNextReview', { when: formatDueIn(nextDue!, t) })}
                    </p>
                </div>
                {due.length > 0 ? (
                    <span className="flex h-8 items-center rounded-full bg-tertiary px-3 text-label-large text-on-tertiary">{t('repertoireReviewNow')}</span>
                ) : <Icon name="chevron_right" className="text-on-surface-variant" />}
            </ClickableCard>

            {/* Quick access */}
            <section className="order-7 flex flex-col gap-3 lg:order-none">
                <SectionTitle>{t('quickActions')}</SectionTitle>
                <Card variant="filled" className="overflow-hidden rounded-xl bg-surface-container">
                    <ListItem
                        onClick={() => onNavigate('profile')}
                        leading={<span className="flex size-10 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name="person" /></span>}
                        headline={t('profile')}
                        supporting={t('profileDescription')}
                        multiline
                        trailing={<Icon name="chevron_right" />}
                    />
                    <Divider className="ml-[72px]" />
                    <ListItem
                        onClick={goToMatchHistory}
                        leading={<span className="flex size-10 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name="history" /></span>}
                        headline={t('matchHistory')}
                        supporting={t('homeHistoryDesc')}
                        multiline
                        trailing={<Icon name="chevron_right" />}
                    />
                    <Divider className="ml-[72px]" />
                    <ListItem
                        onClick={() => onNavigate('settings')}
                        leading={<span className="flex size-10 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"><Icon name="settings" /></span>}
                        headline={t('settings')}
                        supporting={t('settingsDescription')}
                        trailing={<Icon name="chevron_right" />}
                    />
                </Card>
            </section>
            </div>
            </div>
        </div>
    );
};
