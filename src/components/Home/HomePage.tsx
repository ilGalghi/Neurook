import React from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { useGameSessions } from '@/hooks/useGameSessions';
import { buildPgn, sharePgn, isAndroid } from '@/lib/exportPgn';
import { Badge, Button, Card, ClickableCard, Icon, IconButton, ListItem, Divider } from '@/components/m3';
import { MiniBoard } from './MiniBoard';
import { AvatarDisplay } from '@/components/Profile/AvatarPicker';

interface HomePageProps {
    onNavigate: (view: 'chess' | 'profile' | 'settings') => void;
    onNewGame: () => void;
    onResumeGame: (sessionId: string) => void;
}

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

// Get level display text
const getLevelDisplay = (difficulty: number): string => {
    if (difficulty === 24) return 'MAX';
    return String(difficulty);
};

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onNewGame, onResumeGame }) => {
    const { t } = useTranslation();
    const { stats } = usePlayerStats();
    const { sessions, deleteSession } = useGameSessions();

    const handleExportSession = async (e: React.MouseEvent, session: typeof sessions[0]) => {
        e.stopPropagation();
        const pgn = buildPgn(session.pgn, {
            playerName: stats.playerName,
            playerColor: session.playerColor,
            difficulty: session.difficulty,
            result: session.result,
        });
        try { await sharePgn(pgn); } catch { /* ignore */ }
    };

    const playerName = stats.playerName || t('guest');
    const greeting = t('homeGreeting', { name: playerName });

    // Filter only incomplete games
    const ongoingGames = sessions.filter(s => !s.isComplete);

    const handleDeleteGame = (e: React.MouseEvent, sessionId: string) => {
        e.stopPropagation();
        deleteSession(sessionId);
    };

    const goToMatchHistory = () => {
        onNavigate('profile');
        // Delay scroll to allow navigation to complete
        setTimeout(() => {
            document.getElementById('match-history')?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    };

    return (
        <div id="home-page" className="mx-auto flex w-full max-w-3xl animate-page-in flex-col gap-6 px-4 pb-8 sm:px-8">
            {/* Top app bar */}
            <header className="flex h-16 items-center gap-3 md:h-20">
                <img src={`${import.meta.env.BASE_URL}logo/web/icon-192.png`} alt="" className="size-8 rounded-sm md:hidden" />
                <span className="flex-1 text-title-large text-on-surface md:hidden">Caissa Node</span>
                <span className="hidden flex-1 md:block" />
                <button
                    type="button"
                    onClick={() => onNavigate('profile')}
                    className="state-layer rounded-full"
                    aria-label={t('profile')}
                >
                    <AvatarDisplay avatarId={stats.avatarId || 'king'} colorId={stats.avatarColor || 'blue'} size="sm" />
                </button>
            </header>

            {/* Greeting */}
            <section className="flex flex-col gap-2">
                <h1 className="text-headline-large text-on-surface md:text-display-small">{greeting}</h1>
                <div className="flex flex-wrap items-center gap-2">
                    <Badge icon="star" className="h-7 bg-tertiary-container px-3 text-label-large text-on-tertiary-container">
                        {stats.currentRating}
                    </Badge>
                    <span className="text-body-medium text-on-surface-variant">{t('currentRating')}</span>
                </div>
            </section>

            {/* New Game — hero card */}
            <ClickableCard
                variant="filled"
                onClick={onNewGame}
                data-newgame
                className="group relative overflow-hidden rounded-xl bg-primary-container p-6 text-on-primary-container sm:p-8"
            >
                <span
                    aria-hidden
                    className="pointer-events-none absolute -bottom-10 -right-4 select-none text-[180px] leading-none text-on-primary-container/10 transition-transform duration-500 ease-[var(--ease-emphasized)] group-hover:-translate-y-2 group-hover:rotate-[-6deg] sm:text-[220px]"
                >
                    ♞
                </span>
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

            {/* Ongoing games — carousel */}
            {ongoingGames.length > 0 && (
                <section className="flex flex-col gap-3">
                    <h3 className="text-title-medium text-on-surface">{t('ongoingGames')}</h3>
                    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:-mx-8 sm:px-8">
                        {ongoingGames.map((session) => (
                            <Card
                                key={session.id}
                                variant="filled"
                                className="flex w-48 shrink-0 snap-start flex-col overflow-hidden rounded-xl bg-surface-container-high"
                            >
                                <button
                                    type="button"
                                    data-resume
                                    onClick={() => onResumeGame(session.id)}
                                    className="state-layer block p-2 pb-0 text-left"
                                    aria-label={`${t('resume')} — ${t('vsLevel', { level: getLevelDisplay(session.difficulty) })}`}
                                >
                                    <div className="aspect-square w-full overflow-hidden rounded-lg">
                                        <MiniBoard fen={session.fen} />
                                    </div>
                                    <div className="px-2 pb-1 pt-3">
                                        <p className="truncate text-title-small text-on-surface">
                                            {t('vsLevel', { level: getLevelDisplay(session.difficulty) })}
                                        </p>
                                        <p className="flex items-center gap-1.5 text-body-small text-on-surface-variant">
                                            <span className={'inline-block size-2 rounded-full border border-outline ' + (session.playerColor === 'w' ? 'bg-white' : 'bg-neutral-900')} />
                                            {formatRelativeTime(session.updatedAt, t)}
                                        </p>
                                    </div>
                                </button>
                                <div className="flex items-center justify-end gap-0.5 px-1 pb-1">
                                    <IconButton
                                        icon={isAndroid() ? 'content_copy' : 'download'}
                                        size="sm"
                                        iconSize={18}
                                        onClick={(e) => handleExportSession(e, session)}
                                        label={isAndroid() ? t('copyPgn', 'Copia PGN') : t('exportPgn', 'Esporta PGN')}
                                    />
                                    <IconButton
                                        icon="delete"
                                        size="sm"
                                        iconSize={18}
                                        onClick={(e) => handleDeleteGame(e, session.id)}
                                        label={t('deleteGame')}
                                    />
                                </div>
                            </Card>
                        ))}
                    </div>
                </section>
            )}

            {/* Stats overview */}
            {stats.gamesPlayed > 0 && (
                <section className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                        <h3 className="text-title-medium text-on-surface">{t('yourStats')}</h3>
                        <Button variant="text" size="sm" trailingIcon="chevron_right" onClick={goToMatchHistory}>
                            {t('seeAll')}
                        </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                        <ClickableCard onClick={goToMatchHistory} className="flex flex-col gap-1 bg-surface-container p-4">
                            <Icon name="chess_pawn" className="text-primary" />
                            <span className="mt-2 text-headline-small tabular-nums">{stats.gamesPlayed}</span>
                            <span className="text-body-small text-on-surface-variant">{t('gamesPlayed')}</span>
                        </ClickableCard>
                        <ClickableCard onClick={() => onNavigate('profile')} className="flex flex-col gap-1 bg-surface-container p-4">
                            <Icon name="trophy" className="text-primary" />
                            <span className="mt-2 text-headline-small tabular-nums">{stats.wins}</span>
                            <span className="text-body-small text-on-surface-variant">{t('wins')}</span>
                        </ClickableCard>
                        <ClickableCard onClick={() => onNavigate('profile')} className="flex flex-col gap-1 bg-surface-container p-4">
                            <Icon name="local_fire_department" className="text-primary" />
                            <span className="mt-2 text-headline-small tabular-nums">{stats.longestStreak}</span>
                            <span className="text-body-small text-on-surface-variant">{t('longestStreak')}</span>
                        </ClickableCard>
                    </div>
                </section>
            )}

            {/* Quick access */}
            <section className="flex flex-col gap-3">
                <h3 className="text-title-medium text-on-surface">{t('quickActions')}</h3>
                <Card variant="filled" className="overflow-hidden bg-surface-container">
                    <ListItem
                        onClick={() => onNavigate('profile')}
                        leading={
                            <span className="flex size-10 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                                <Icon name="person" />
                            </span>
                        }
                        headline={t('profile')}
                        supporting={`${t('profileDescription')} · ${stats.wins} ${t('wins')}`}
                        multiline
                        trailing={<Icon name="chevron_right" />}
                    />
                    <Divider inset className="ml-[72px]" />
                    <ListItem
                        onClick={() => onNavigate('settings')}
                        leading={
                            <span className="flex size-10 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                                <Icon name="settings" />
                            </span>
                        }
                        headline={t('settings')}
                        supporting={t('settingsDescription')}
                        trailing={<Icon name="chevron_right" />}
                    />
                </Card>
            </section>
        </div>
    );
};
