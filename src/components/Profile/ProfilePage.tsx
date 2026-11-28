import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    BarChart as RBarChart,
    Bar,
    XAxis,
    YAxis,
    ResponsiveContainer,
    Tooltip as RTooltip,
} from 'recharts';
import { usePlayerStats, type PlayerStats } from '@/hooks/usePlayerStats';
import { useGameSessions } from '@/hooks/useGameSessions';
import { RatingChart } from './RatingChart';
import { AvatarDisplay, AvatarPicker } from './AvatarPicker';
import { geminiService } from '@/lib/ai/gemini';
import { aiErrorMessage } from '@/lib/ai/errors';
import { storageService } from '@/lib/storage';
import { GameReport } from '@/components/Chess/GameReport';
import { ReportAiButton } from '@/components/AI/ReportAiButton';
import type { MoveReportData } from '@/components/Chess/Chessboard';
import { useTheme } from '@/lib/theme/ThemeProvider';
import {
    Badge,
    Button,
    Card,
    CardHeader,
    Chip,
    CircularProgress,
    Dialog,
    Icon,
    IconButton,
    LinearProgress,
    Markdown,
    TextField,
    type IconName,
} from '@/components/m3';
import { cn } from '@/lib/utils';
import { OpeningStatsCard } from './OpeningStatsCard';
import { RepertoireCard } from './RepertoireCard';
import { useAiAllowed } from '@/lib/age';

interface Achievement {
    id: string;
    titleKey: string;
    descriptionKey: string;
    icon: IconName;
    unlocked: boolean;
    progress?: number;
    target?: number;
}

const getAchievements = (stats: PlayerStats): Achievement[] => [
    {
        id: 'first_win',
        titleKey: 'achievementFirstWin',
        descriptionKey: 'achievementFirstWinDesc',
        icon: 'trophy',
        unlocked: stats.wins >= 1,
        progress: Math.min(stats.wins, 1),
        target: 1
    },
    {
        id: 'ten_games',
        titleKey: 'achievementTenGames',
        descriptionKey: 'achievementTenGamesDesc',
        icon: 'target',
        unlocked: stats.gamesPlayed >= 10,
        progress: Math.min(stats.gamesPlayed, 10),
        target: 10
    },
    {
        id: 'five_streak',
        titleKey: 'achievementFiveStreak',
        descriptionKey: 'achievementFiveStreakDesc',
        icon: 'local_fire_department',
        unlocked: stats.longestStreak >= 5,
        progress: Math.min(stats.longestStreak, 5),
        target: 5
    },
    {
        id: 'rating_1400',
        titleKey: 'achievementRating1400',
        descriptionKey: 'achievementRating1400Desc',
        icon: 'crown',
        unlocked: stats.bestRating >= 1400,
        progress: Math.min(stats.bestRating, 1400),
        target: 1400
    }
];

const AI_ANALYSES_KEY = 'ai_profile_analyses';
const MAX_SAVED_ANALYSES = 5;

interface SavedAnalysis {
    text: string;
    createdAt: number;
    gamesPlayed: number;
    rating: number;
}

const StatTile = ({ value, label, tone = 'text-on-surface' }: { value: React.ReactNode; label: string; tone?: string }) => (
    <div className="flex flex-col gap-1 rounded-lg bg-surface-container-highest p-4">
        <p className={cn('text-headline-small tabular-nums leading-tight', tone)}>{value}</p>
        <p className="text-body-small text-on-surface-variant">{label}</p>
    </div>
);

export const ProfilePage: React.FC = () => {
    const { t, i18n } = useTranslation();
    const aiAllowed = useAiAllowed();
    const { stats, isLoaded, setPlayerName, setAvatar, resetStats, setRatingGoal } = usePlayerStats();
    const { sessions } = useGameSessions();
    const { colors } = useTheme();
    const [isEditingName, setIsEditingName] = useState(false);
    const [editedName, setEditedName] = useState('');
    const [showResetConfirm, setShowResetConfirm] = useState(false);
    const [reportModal, setReportModal] = useState<{ moves: MoveReportData[]; result: 'win' | 'loss' | 'draw'; playerColor: 'w' | 'b'; difficulty?: number; accuracy?: number } | null>(null);
    const [showAvatarPicker, setShowAvatarPicker] = useState(false);
    // AI coach reports are persisted (latest first) so they survive restarts and regenerations.
    const [analyses, setAnalyses] = useState<SavedAnalysis[]>([]);
    const [selectedAnalysis, setSelectedAnalysis] = useState(0);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analysisError, setAnalysisError] = useState<string | null>(null);
    useEffect(() => {
        storageService.get<SavedAnalysis[]>(AI_ANALYSES_KEY).then(saved => {
            if (Array.isArray(saved)) setAnalyses(saved);
        });
    }, []);
    const shownAnalysis = analyses[selectedAnalysis] ?? null;

    const winRate = stats.gamesPlayed > 0
        ? Math.round((stats.wins / stats.gamesPlayed) * 100)
        : 0;

    const achievements = getAchievements(stats);

    // --- Phase losses chart ---
    const phaseLosses = stats.phaseLosses || { opening: 0, middlegame: 0, endgame: 0, tactical: 0 };
    const phaseChartData = [
        { name: t('phase_opening'), value: phaseLosses.opening, color: '#3b82f6' },
        { name: t('phase_middlegame'), value: phaseLosses.middlegame, color: '#8b5cf6' },
        { name: t('phase_endgame'), value: phaseLosses.endgame, color: '#22c55e' },
        { name: t('phase_tactical_short') || 'Tattico', value: phaseLosses.tactical, color: '#ef4444' },
    ];
    const recentLossGames = (stats.gameHistory || []).filter(g => g.result === 'loss').slice(-10);
    const recentPhaseCounts = {
        opening: recentLossGames.filter(g => g.lossPhase === 'opening').length,
        middlegame: recentLossGames.filter(g => g.lossPhase === 'middlegame').length,
        endgame: recentLossGames.filter(g => g.lossPhase === 'endgame').length,
        tactical: recentLossGames.filter(g => g.lossPhase === 'tactical').length,
    };
    const totalLosses = stats.losses || 0;

    // --- Color stats ---
    const gameHistory = stats.gameHistory || [];
    const computeColorStats = (games: typeof gameHistory) => {
        const wins = games.filter(g => g.result === 'win').length;
        const losses = games.filter(g => g.result === 'loss').length;
        const draws = games.filter(g => g.result === 'draw').length;
        const accuracy = games.length > 0
            ? Math.round(games.reduce((s, g) => s + (g.accuracy || 0), 0) / games.length)
            : 0;
        const winRate = games.length > 0 ? Math.round((wins / games.length) * 100) : 0;
        return { total: games.length, wins, losses, draws, accuracy, winRate };
    };
    const whiteColorStats = computeColorStats(gameHistory.filter(g => g.playerColor === 'w'));
    const blackColorStats = computeColorStats(gameHistory.filter(g => g.playerColor === 'b'));

    // --- Rating goal ---
    const [isSettingGoal, setIsSettingGoal] = useState(false);
    const [goalInput, setGoalInput] = useState('');
    const [goalInputError, setGoalInputError] = useState('');

    const handleSaveGoal = () => {
        const goal = parseInt(goalInput, 10);
        if (isNaN(goal) || goal <= stats.currentRating) {
            setGoalInputError(t('goalMustBeHigher') || 'Goal must be higher than current rating');
            return;
        }
        setRatingGoal(goal);
        setIsSettingGoal(false);
        setGoalInput('');
        setGoalInputError('');
    };

    const startRating = stats.ratingHistory.length > 0 ? stats.ratingHistory[0].rating : 1200;
    const goalReached = stats.ratingGoal !== undefined && stats.currentRating >= stats.ratingGoal;
    const goalProgress = stats.ratingGoal && stats.ratingGoal > startRating
        ? Math.min(100, Math.max(0, Math.round(
            (stats.currentRating - startRating) / (stats.ratingGoal - startRating) * 100
          )))
        : (goalReached ? 100 : 0);
    const pointsRemaining = stats.ratingGoal ? Math.max(0, stats.ratingGoal - stats.currentRating) : 0;

    const handleStartEditing = () => {
        setEditedName(stats.playerName);
        setIsEditingName(true);
    };

    const handleSaveName = () => {
        setPlayerName(editedName.trim());
        setIsEditingName(false);
    };

    const handleCancelEdit = () => {
        setIsEditingName(false);
        setEditedName('');
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSaveName();
        } else if (e.key === 'Escape') {
            handleCancelEdit();
        }
    };

    const getWeaknessStr = () => {
        if (!stats.phaseLosses) return '-';
        const pl = stats.phaseLosses;
        const max = Math.max(pl.opening, pl.middlegame, pl.endgame, pl.tactical);
        if (max === 0) return '-';
        if (max === pl.opening) return t('phase_opening') || 'Apertura';
        if (max === pl.tactical) return t('phase_tactical') || 'Errori Tattici';
        if (max === pl.endgame) return t('phase_endgame') || 'Finale';
        return t('phase_middlegame') || 'Medio Gioco';
    };

    const handleAiAnalysis = async () => {
        setIsAnalyzing(true);
        setAnalysisError(null);
        try {
            const result = await geminiService.analyzeProfile({
                gamesPlayed: stats.gamesPlayed,
                wins: stats.wins,
                losses: stats.losses,
                draws: stats.draws,
                currentRating: stats.currentRating,
                bestRating: stats.bestRating,
                averageAccuracy: stats.averageAccuracy,
                longestStreak: stats.longestStreak,
                phaseLosses: stats.phaseLosses,
                gameHistory: stats.gameHistory,
            }, i18n.language);
            const entry: SavedAnalysis = { text: result, createdAt: Date.now(), gamesPlayed: stats.gamesPlayed, rating: stats.currentRating };
            const next = [entry, ...analyses].slice(0, MAX_SAVED_ANALYSES);
            setAnalyses(next);
            setSelectedAnalysis(0);
            storageService.set(AI_ANALYSES_KEY, next);
        } catch (e) {
            console.error('AI Profile Analysis Error:', e);
            setAnalysisError(aiErrorMessage(e, t));
        } finally {
            setIsAnalyzing(false);
        }
    };

    if (!isLoaded) {
        return (
            <div className="flex flex-1 items-center justify-center py-20 text-primary">
                <CircularProgress size={40} />
            </div>
        );
    }

    const recentPhases = [
        { key: 'opening', label: t('phase_opening') },
        { key: 'middlegame', label: t('phase_middlegame') },
        { key: 'endgame', label: t('phase_endgame') },
        { key: 'tactical', label: t('phase_tactical_short') || 'Tattico' },
    ] as const;

    return (
        <>
        <div className="mx-auto flex w-full max-w-3xl animate-page-in flex-col gap-4 px-4 pb-10 sm:px-8">
            {/* Large top app bar */}
            <header className="px-4 pb-2 pt-10 md:pt-14">
                <h1 className="text-headline-large text-on-surface">{t('profile')}</h1>
                <p className="mt-1 text-body-large text-on-surface-variant">{t('profileTitle')}</p>
            </header>

            {/* Player Card */}
            <Card variant="filled" className="flex flex-col items-center gap-4 rounded-xl bg-primary-container p-6 text-on-primary-container sm:flex-row sm:items-center [--field-bg:var(--md-sys-color-primary-container)]">
                <button
                    type="button"
                    onClick={() => setShowAvatarPicker(true)}
                    className="group/avatar relative shrink-0 rounded-full"
                    aria-label={t('chooseAvatar')}
                >
                    <AvatarDisplay
                        avatarId={stats.avatarId || 'king'}
                        colorId={stats.avatarColor || 'blue'}
                        size="lg"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 flex size-9 items-center justify-center rounded-full bg-primary text-on-primary shadow-elevation-2 transition-transform group-hover/avatar:scale-110">
                        <Icon name="edit" size={18} />
                    </span>
                </button>
                <div className="flex w-full min-w-0 flex-1 flex-col items-center gap-2 sm:items-start">
                    {isEditingName ? (
                        <div className="flex w-full max-w-sm items-center gap-1">
                            <TextField
                                label={t('nameLabel')}
                                value={editedName}
                                onChange={(e) => setEditedName(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder={t('enterName') || 'Enter your name'}
                                autoFocus
                                maxLength={20}
                            />
                            <IconButton icon="check" label={t('save')} onClick={handleSaveName} variant="filled" />
                            <IconButton icon="close" label={t('cancel')} onClick={handleCancelEdit} />
                        </div>
                    ) : (
                        <div className="flex items-center gap-1">
                            <h2 className="text-headline-small">{stats.playerName || t('guest')}</h2>
                            <IconButton icon="edit" size="sm" iconSize={18} label={t('enterName')} onClick={handleStartEditing} className="text-on-primary-container" />
                        </div>
                    )}
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <Badge icon="star" className="h-7 bg-primary px-3 text-label-large text-on-primary">
                            {stats.currentRating}
                        </Badge>
                        <span className="text-body-medium opacity-80">{t('currentRating')}</span>
                    </div>
                </div>
            </Card>

            {/* Statistics */}
            <Card variant="filled" className="flex flex-col gap-4 rounded-xl bg-surface-container p-5">
                <CardHeader icon="leaderboard" title={t('statistics')} />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <StatTile value={stats.gamesPlayed} label={t('gamesPlayed')} />
                    <StatTile value={stats.wins} label={t('wins')} tone="text-success" />
                    <StatTile value={stats.losses} label={t('losses')} tone="text-error" />
                    <StatTile value={stats.draws} label={t('draws')} tone="text-warning" />
                </div>
                <div className="flex flex-col gap-2 rounded-lg bg-surface-container-highest p-4">
                    <div className="flex items-center justify-between">
                        <span className="text-title-small">{t('winRate')}</span>
                        <span className="text-title-medium tabular-nums">{winRate}%</span>
                    </div>
                    <LinearProgress value={winRate} className="h-2 bg-surface-container" indicatorClassName="bg-success" />
                </div>
            </Card>

            {/* Performance */}
            <Card variant="filled" className="flex flex-col gap-4 rounded-xl bg-surface-container p-5">
                <CardHeader icon="trending_up" title={t('performance')} />
                <div className="grid grid-cols-3 gap-3">
                    <StatTile value={stats.currentRating} label={t('currentRating')} />
                    <StatTile value={stats.bestRating} label={t('bestRating')} tone="text-primary" />
                    <StatTile value={stats.longestStreak} label={t('longestStreak')} tone="text-tertiary" />
                </div>
                <div className="rounded-lg bg-surface-container-highest p-4">
                    <p className="mb-2 text-title-small">{t('ratingHistory') || 'Rating History'}</p>
                    <RatingChart history={stats.ratingHistory || []} height={160} />
                </div>
            </Card>

            {/* Advanced Stats */}
            <Card variant="filled" className="flex flex-col gap-4 rounded-xl bg-surface-container p-5">
                <CardHeader icon="query_stats" title={t('advancedStats') || 'Statistiche Avanzate'} />
                <div className="grid grid-cols-3 gap-3">
                    <StatTile value={`${stats.averageAccuracy || 0}%`} label={t('averageAccuracy') || 'Precisione Media'} tone="text-primary" />
                    <StatTile value={stats.maxBlunderlessStreak || 0} label={t('blunderlessStreak') || 'Serie Senza Blunder'} tone="text-success" />
                    <StatTile value={<span className="text-title-large">{getWeaknessStr()}</span>} label={t('recurringWeakness') || 'Punto Debole'} tone="text-warning" />
                </div>
            </Card>

            {/* Phase Losses */}
            <Card variant="filled" className="flex flex-col gap-4 rounded-xl bg-surface-container p-5">
                <CardHeader icon="bar_chart" title={t('phaseLossesChart')} subtitle={t('phaseLossesChartDesc')} />
                {totalLosses === 0 ? (
                    <div className="py-6 text-center text-body-medium text-on-surface-variant">{t('noLossesYet')}</div>
                ) : (
                    <>
                        <div className="rounded-lg bg-surface-container-highest p-3">
                            <ResponsiveContainer width="100%" height={150}>
                                <RBarChart data={phaseChartData} layout="vertical" margin={{ left: 4, right: 16, top: 4, bottom: 4 }} barCategoryGap={6}>
                                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: colors['on-surface-variant'] }} axisLine={false} tickLine={false} />
                                    <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: colors['on-surface'] }} width={92} axisLine={false} tickLine={false} />
                                    <RTooltip
                                        cursor={{ fill: colors['on-surface'], fillOpacity: 0.06 }}
                                        contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', background: colors['inverse-surface'], color: colors['inverse-on-surface'] }}
                                        itemStyle={{ color: colors['inverse-on-surface'] }}
                                        labelStyle={{ color: colors['inverse-on-surface'] }}
                                        formatter={(value) => [value as number, t('losses')]}
                                    />
                                    <Bar dataKey="value" radius={[0, 4, 4, 0]} fill={colors.primary} maxBarSize={22} />
                                </RBarChart>
                            </ResponsiveContainer>
                        </div>

                        {recentLossGames.length > 0 && (
                            <div>
                                <p className="mb-2 text-label-large text-on-surface-variant">{t('last10Losses')}</p>
                                <div className="grid grid-cols-4 gap-2">
                                    {recentPhases.map(p => {
                                        const recentCount = recentPhaseCounts[p.key];
                                        const allTimeRate = totalLosses > 0 ? phaseLosses[p.key] / totalLosses : 0;
                                        const recentRate = recentLossGames.length > 0 ? recentCount / recentLossGames.length : 0;
                                        const trend = recentRate > allTimeRate + 0.05 ? 'worse'
                                            : recentRate < allTimeRate - 0.05 ? 'better'
                                            : 'same';
                                        return (
                                            <div key={p.key} className="flex flex-col items-center rounded-md bg-surface-container-highest px-1 py-2 text-center">
                                                <p className="w-full truncate text-label-small text-on-surface-variant">{p.label}</p>
                                                <p className="text-title-medium tabular-nums">{recentCount}</p>
                                                {trend === 'worse' && <Icon name="trending_up" size={16} className="text-error" />}
                                                {trend === 'better' && <Icon name="trending_down" size={16} className="text-success" />}
                                                {trend === 'same' && <Icon name="remove" size={16} className="text-on-surface-variant" />}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </Card>

            {/* Color Statistics */}
            <Card variant="filled" className="flex flex-col gap-4 rounded-xl bg-surface-container p-5">
                <CardHeader icon="chess_king" title={t('colorStats')} subtitle={t('colorStatsDesc')} />
                {gameHistory.length === 0 ? (
                    <div className="py-6 text-center text-body-medium text-on-surface-variant">{t('noGamesPlayed')}</div>
                ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {([
                            { label: t('asWhite'), stats: whiteColorStats, glyph: '♔' },
                            { label: t('asBlack'), stats: blackColorStats, glyph: '♚' },
                        ]).map(({ label, stats: cs, glyph }) => (
                            <div key={label} className="rounded-lg bg-surface-container-highest p-4">
                                <div className="mb-3 flex items-center gap-2">
                                    <span className="text-2xl leading-none">{glyph}</span>
                                    <span className="text-title-small">{label}</span>
                                    <span className="ml-auto text-body-small text-on-surface-variant">{t('colorGames', { count: cs.total })}</span>
                                </div>
                                {cs.total === 0 ? (
                                    <p className="text-body-small text-on-surface-variant">{t('noGamesPlayed')}</p>
                                ) : (
                                    <div className="flex flex-col gap-1.5 text-body-medium">
                                        {[
                                            { k: t('wins'), v: cs.wins, c: 'text-success' },
                                            { k: t('losses'), v: cs.losses, c: 'text-error' },
                                            { k: t('draws'), v: cs.draws, c: 'text-warning' },
                                        ].map(r => (
                                            <div key={r.k} className="flex justify-between">
                                                <span className="text-on-surface-variant">{r.k}</span>
                                                <span className={cn('font-medium tabular-nums', r.c)}>{r.v}</span>
                                            </div>
                                        ))}
                                        <div className="my-1 h-px bg-outline-variant" />
                                        <div className="flex justify-between">
                                            <span className="text-on-surface-variant">{t('winRate')}</span>
                                            <span className="font-medium tabular-nums">{cs.winRate}%</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-on-surface-variant">{t('averageAccuracy')}</span>
                                            <span className="font-medium tabular-nums text-primary">{cs.accuracy}%</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            {/* Stats per opening */}
            <OpeningStatsCard history={stats.gameHistory} />

            {/* Opening repertoire */}
            <RepertoireCard />

            {/* Rating Goal */}
            <Card variant="filled" className="flex flex-col gap-4 rounded-xl bg-surface-container p-5 [--field-bg:var(--md-sys-color-surface-container)]">
                <CardHeader
                    icon="flag"
                    title={t('ratingGoal')}
                    subtitle={t('ratingGoalDesc')}
                />
                {isSettingGoal ? (
                    <div className="flex flex-col gap-3">
                        <TextField
                            label={t('ratingGoalLabel')}
                            type="number"
                            value={goalInput}
                            onChange={e => { setGoalInput(e.target.value); setGoalInputError(''); }}
                            placeholder={t('enterRatingGoal') || '1500'}
                            min={stats.currentRating + 1}
                            max={3000}
                            onKeyDown={e => { if (e.key === 'Enter') handleSaveGoal(); if (e.key === 'Escape') { setIsSettingGoal(false); setGoalInputError(''); } }}
                            autoFocus
                            error={!!goalInputError}
                            supportingText={goalInputError || undefined}
                        />
                        <div className="flex justify-end gap-2">
                            <Button variant="text" onClick={() => { setIsSettingGoal(false); setGoalInputError(''); }}>{t('cancel')}</Button>
                            <Button onClick={handleSaveGoal}>{t('save')}</Button>
                        </div>
                    </div>
                ) : !stats.ratingGoal ? (
                    <button
                        type="button"
                        onClick={() => setIsSettingGoal(true)}
                        className="state-layer flex flex-col items-center gap-2 rounded-lg border-2 border-dashed border-outline-variant p-6 text-on-surface-variant"
                    >
                        <Icon name="flag" size={28} className="text-primary" />
                        <span className="text-label-large">{t('setRatingGoalBtn')}</span>
                    </button>
                ) : (
                    <div className="flex flex-col gap-3">
                        {goalReached ? (
                            <div className="flex items-center gap-2 rounded-md bg-success-container p-3 text-on-success-container">
                                <Icon name="trophy" filled size={20} />
                                <span className="text-title-small">{t('goalReached')}</span>
                            </div>
                        ) : (
                            <div className="flex items-baseline justify-between text-body-medium text-on-surface-variant">
                                <span className="tabular-nums">{stats.currentRating}</span>
                                <span className="text-title-small text-primary">{t('goalRemainingPoints', { points: pointsRemaining })}</span>
                                <span className="tabular-nums">{stats.ratingGoal}</span>
                            </div>
                        )}
                        <LinearProgress value={goalProgress} className="h-3" />
                        <div className="flex items-center justify-between text-body-small text-on-surface-variant">
                            <span>{t('goalProgress')}</span>
                            <span className="text-label-large text-primary">{goalProgress}%</span>
                        </div>
                        <div className="flex justify-end gap-1">
                            <Button variant="text" size="sm" icon="edit" onClick={() => { setGoalInput(String(stats.ratingGoal)); setIsSettingGoal(true); }}>
                                {t('editGoal')}
                            </Button>
                            <Button variant="text" size="sm" icon="delete" className="text-error" onClick={() => setRatingGoal(undefined)}>
                                {t('removeGoal')}
                            </Button>
                        </div>
                    </div>
                )}
            </Card>

            {/* AI Coach (18+ only, see lib/age) */}
            {aiAllowed && <Card variant="filled" className="flex flex-col gap-4 rounded-xl bg-tertiary-container/60 p-5 text-on-surface">
                <CardHeader
                    icon="wand_stars"
                    iconClassName="bg-tertiary text-on-tertiary"
                    title={t('aiCoachAnalysis') || 'AI Coach Analysis'}
                    subtitle={t('aiCoachAnalysisDesc') || 'Get personalized improvement tips'}
                />

                {!shownAnalysis && !isAnalyzing && (
                    <div className="flex flex-col gap-2">
                        <Button
                            icon="wand_stars"
                            onClick={handleAiAnalysis}
                            disabled={stats.gamesPlayed === 0}
                            className="self-start bg-tertiary text-on-tertiary"
                        >
                            {t('analyzeMyProfile') || 'Analyze my profile'}
                        </Button>
                        <p className="text-body-small text-on-surface-variant">
                            {stats.gamesPlayed === 0
                                ? (t('playMoreGamesFirst') || 'Play some games first')
                                : (t('aiWillAnalyze') || `AI will analyze ${stats.gamesPlayed} games`).replace('${count}', String(stats.gamesPlayed))
                            }
                        </p>
                    </div>
                )}

                {analysisError && (
                    <div className="flex flex-col gap-2 rounded-lg bg-error-container p-4 text-on-error-container">
                        <p className="text-title-small">{t('analysisError') || 'Analysis error'}</p>
                        <p className="text-body-small opacity-80">{analysisError}</p>
                        <Button variant="text" size="sm" icon="replay" className="self-start text-on-error-container" onClick={handleAiAnalysis}>
                            {t('retry') || 'Retry'}
                        </Button>
                    </div>
                )}

                {shownAnalysis && (
                    <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-small text-on-surface-variant">
                            <Icon name="schedule" size={16} />
                            <span>
                                {t('aiAnalysisGeneratedAt', { date: new Date(shownAnalysis.createdAt).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) })}
                                {' · '}{t('aiAnalysisBasedOn', { count: shownAnalysis.gamesPlayed })}
                            </span>
                        </div>
                        {selectedAnalysis === 0 && stats.gamesPlayed > shownAnalysis.gamesPlayed && (
                            <p className="rounded-md bg-surface px-3 py-2 text-body-small text-on-surface">
                                {t('aiAnalysisNewGames', { count: stats.gamesPlayed - shownAnalysis.gamesPlayed })}
                            </p>
                        )}
                        <div className="flex flex-col items-start gap-0.5">
                            <div className="w-full rounded-lg bg-surface p-4 text-on-surface">
                                <Markdown compact>{shownAnalysis.text}</Markdown>
                            </div>
                            <ReportAiButton key={shownAnalysis.createdAt} text={shownAnalysis.text} source="profile" className="-ml-1" />
                        </div>
                        {isAnalyzing ? (
                            <div className="flex items-center gap-3 py-2 text-tertiary">
                                <CircularProgress size={20} />
                                <span className="text-body-medium text-on-surface-variant">{t('analyzingProfile') || 'Analyzing your profile...'}</span>
                            </div>
                        ) : (
                            <Button variant="text" icon="wand_stars" className="self-start text-tertiary" onClick={handleAiAnalysis} disabled={stats.gamesPlayed === 0}>
                                {t('refreshAnalysis') || 'Refresh analysis'}
                            </Button>
                        )}
                        {analyses.length > 1 && (
                            <div className="flex flex-col gap-2">
                                <p className="text-label-medium text-on-surface-variant">{t('aiAnalysisHistory')}</p>
                                <div className="flex flex-wrap gap-2">
                                    {analyses.map((a, i) => (
                                        <Chip key={a.createdAt} kind="filter" selected={i === selectedAnalysis} onClick={() => setSelectedAnalysis(i)}>
                                            {i === 0 ? `${t('aiAnalysisCurrent')} · ` : ''}{new Date(a.createdAt).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })}
                                        </Chip>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {!shownAnalysis && isAnalyzing && (
                    <div className="flex items-center gap-3 py-6 text-tertiary">
                        <CircularProgress size={24} />
                        <span className="text-body-medium text-on-surface-variant">{t('analyzingProfile') || 'Analyzing your profile...'}</span>
                    </div>
                )}
            </Card>}

            {/* Match History */}
            <Card id="match-history" variant="filled" className="flex scroll-mt-4 flex-col gap-2 rounded-xl bg-surface-container p-5">
                <CardHeader icon="history" title={t('matchHistory') || 'Match History'} />
                <div className="-mx-2 mt-2 flex flex-col">
                    {stats.ratingHistory.length <= 1 ? (
                        <div className="py-8 text-center text-body-medium text-on-surface-variant">
                            {t('noGamesPlayed') || 'No games played yet'}
                        </div>
                    ) : (
                        [...stats.ratingHistory].reverse().slice(0, 10).map((game, i) => {
                            if (i === stats.ratingHistory.length - 1) return null; // Skip initial entry

                            const isWin = game.result === 'win';
                            const isLoss = game.result === 'loss';

                            const date = new Date(game.timestamp);
                            const isToday = date.toDateString() === new Date().toDateString();
                            const dateStr = isToday
                                ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                : date.toLocaleDateString();

                            const linkedSession = game.sessionId ? sessions.find(s => s.id === game.sessionId) : undefined;
                            const hasReport = !!linkedSession?.reportData?.length;

                            return (
                                <div key={i} className="flex items-center gap-3 rounded-md px-2 py-2.5">
                                    <div
                                        className={cn(
                                            'flex size-10 shrink-0 items-center justify-center rounded-full',
                                            isWin ? 'bg-success-container text-on-success-container' : isLoss ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container',
                                        )}
                                    >
                                        <Icon name={isWin ? 'trophy' : isLoss ? 'close' : 'balance'} size={20} filled />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-body-large text-on-surface">
                                            {isWin ? (t('victory') || 'Victory') : isLoss ? (t('defeat') || 'Defeat') : (t('draw') || 'Draw')}
                                        </p>
                                        <p className="truncate text-body-small text-on-surface-variant">
                                            vs Stockfish {game.opponentDifficulty !== undefined
                                                ? `(Lvl ${game.opponentDifficulty === 24 ? 'MAX' : game.opponentDifficulty})`
                                                : ''} · {dateStr}
                                        </p>
                                    </div>
                                    {hasReport && (
                                        <Button
                                            variant="tonal"
                                            size="sm"
                                            icon="bar_chart"
                                            data-report
                                            onClick={() => setReportModal({
                                                moves: linkedSession!.reportData as MoveReportData[],
                                                result: game.result,
                                                playerColor: linkedSession!.playerColor,
                                                difficulty: linkedSession!.difficulty,
                                            })}
                                        >
                                            <span className="hidden sm:inline">{t('viewReport', 'Riepilogo')}</span>
                                        </Button>
                                    )}
                                    <span className="w-12 text-right font-mono text-title-small tabular-nums">{game.rating}</span>
                                </div>
                            );
                        })
                    )}
                </div>
            </Card>

            {/* Achievements */}
            <Card variant="filled" className="flex flex-col gap-3 rounded-xl bg-surface-container p-5">
                <CardHeader icon="workspace_premium" title={t('achievements')} />
                <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {achievements.map((achievement) => (
                        <div
                            key={achievement.id}
                            className={cn(
                                'flex items-center gap-3 rounded-lg p-3',
                                achievement.unlocked ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-highest',
                            )}
                        >
                            <div
                                className={cn(
                                    'flex size-11 shrink-0 items-center justify-center rounded-full',
                                    achievement.unlocked ? 'bg-secondary text-on-secondary' : 'bg-surface-container text-on-surface-variant',
                                )}
                            >
                                <Icon name={achievement.icon} filled={achievement.unlocked} size={22} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-title-small">{t(achievement.titleKey)}</p>
                                <p className={cn('truncate text-body-small', achievement.unlocked ? 'opacity-80' : 'text-on-surface-variant')}>
                                    {t(achievement.descriptionKey)}
                                </p>
                                {!achievement.unlocked && achievement.progress !== undefined && (
                                    <LinearProgress
                                        value={(achievement.progress / (achievement.target || 1)) * 100}
                                        className="mt-2 bg-surface-container"
                                    />
                                )}
                            </div>
                            {achievement.unlocked && <Icon name="check_circle" filled className="text-secondary" />}
                        </div>
                    ))}
                </div>
            </Card>

            {/* Reset Stats */}
            <Button
                variant="outlined"
                icon="restart_alt"
                className="mt-2 self-center border-error text-error"
                onClick={() => setShowResetConfirm(true)}
            >
                {t('resetStats') || 'Reset Statistics'}
            </Button>
        </div>

        <Dialog
            open={showResetConfirm}
            onClose={() => setShowResetConfirm(false)}
            icon="restart_alt"
            headline={t('resetStats') || 'Reset Statistics'}
            supportingText={t('resetStatsConfirmDesc')}
            className="max-w-[380px]"
            actions={
                <>
                    <Button variant="text" onClick={() => setShowResetConfirm(false)}>{t('cancel')}</Button>
                    <Button
                        variant="text"
                        className="text-error"
                        onClick={() => {
                            resetStats();
                            setShowResetConfirm(false);
                        }}
                    >
                        {t('confirmReset') || 'Confirm Reset'}
                    </Button>
                </>
            }
        />

        {/* Avatar Picker Modal */}
        {showAvatarPicker && (
            <AvatarPicker
                selectedAvatarId={stats.avatarId || 'king'}
                selectedColorId={stats.avatarColor || 'blue'}
                onSelect={(avatarId, colorId) => setAvatar(avatarId, colorId)}
                onClose={() => setShowAvatarPicker(false)}
            />
        )}

        {/* Game Report Modal from history */}
        {reportModal && (
            <GameReport
                isOpen={true}
                onClose={() => setReportModal(null)}
                moves={reportModal.moves}
                result={reportModal.result}
                playerColor={reportModal.playerColor}
                difficulty={reportModal.difficulty}
                accuracy={reportModal.accuracy}
            />
        )}
        </>
    );
};
