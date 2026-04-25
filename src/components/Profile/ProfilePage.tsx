import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Trophy,
    Target,
    TrendingUp,
    TrendingDown,
    Medal,
    Flame,
    Crown,
    Star,
    Edit3,
    Check,
    X,
    RotateCcw,
    Clock,
    Calendar,
    BarChart,
    Sparkles,
    Loader2,
    BarChart2,
    Flag,
    Palette,
    Minus,
} from 'lucide-react';
import {
    BarChart as RBarChart,
    Bar,
    XAxis,
    YAxis,
    ResponsiveContainer,
    Cell,
    Tooltip as RTooltip,
} from 'recharts';
import { usePlayerStats, type PlayerStats } from '@/hooks/usePlayerStats';
import { useGameSessions } from '@/hooks/useGameSessions';
import { Button } from '@/components/ui/button';
import { RatingChart } from './RatingChart';
import { AvatarDisplay, AvatarPicker } from './AvatarPicker';
import { geminiService } from '@/lib/ai/gemini';
import ReactMarkdown from 'react-markdown';
import { GameReport } from '@/components/Chess/GameReport';
import type { MoveReportData } from '@/components/Chess/Chessboard';

interface Achievement {
    id: string;
    titleKey: string;
    descriptionKey: string;
    icon: React.ReactNode;
    unlocked: boolean;
    progress?: number;
    target?: number;
}

const getAchievements = (stats: PlayerStats): Achievement[] => [
    {
        id: 'first_win',
        titleKey: 'achievementFirstWin',
        descriptionKey: 'achievementFirstWinDesc',
        icon: <Trophy className="h-5 w-5" />,
        unlocked: stats.wins >= 1,
        progress: Math.min(stats.wins, 1),
        target: 1
    },
    {
        id: 'ten_games',
        titleKey: 'achievementTenGames',
        descriptionKey: 'achievementTenGamesDesc',
        icon: <Target className="h-5 w-5" />,
        unlocked: stats.gamesPlayed >= 10,
        progress: Math.min(stats.gamesPlayed, 10),
        target: 10
    },
    {
        id: 'five_streak',
        titleKey: 'achievementFiveStreak',
        descriptionKey: 'achievementFiveStreakDesc',
        icon: <Flame className="h-5 w-5" />,
        unlocked: stats.longestStreak >= 5,
        progress: Math.min(stats.longestStreak, 5),
        target: 5
    },
    {
        id: 'rating_1400',
        titleKey: 'achievementRating1400',
        descriptionKey: 'achievementRating1400Desc',
        icon: <Crown className="h-5 w-5" />,
        unlocked: stats.bestRating >= 1400,
        progress: Math.min(stats.bestRating, 1400),
        target: 1400
    }
];

export const ProfilePage: React.FC = () => {
    const { t, i18n } = useTranslation();
    const { stats, isLoaded, setPlayerName, setAvatar, resetStats, setRatingGoal } = usePlayerStats();
    const { sessions } = useGameSessions();
    const [isEditingName, setIsEditingName] = useState(false);
    const [editedName, setEditedName] = useState('');
    const [showResetConfirm, setShowResetConfirm] = useState(false);
    const [reportModal, setReportModal] = useState<{ moves: MoveReportData[]; result: 'win' | 'loss' | 'draw'; playerColor: 'w' | 'b'; difficulty?: number; accuracy?: number } | null>(null);
    const [showAvatarPicker, setShowAvatarPicker] = useState(false);
    const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analysisError, setAnalysisError] = useState<string | null>(null);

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
        setAiAnalysis(null);
        try {
            const result = await geminiService.analyzeProfile({
                playerName: stats.playerName,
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
            setAiAnalysis(result);
        } catch (e: any) {
            console.error('AI Profile Analysis Error:', e);
            setAnalysisError(e.message || 'Unknown error');
        } finally {
            setIsAnalyzing(false);
        }
    };

    if (!isLoaded) {
        return (
            <div className="flex-1 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    return (
        <>
        <div className="flex-1 flex flex-col gap-6 p-4 sm:p-8 max-w-2xl mx-auto w-full">
            {/* Header */}
            <div className="pb-2 border-b">
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                    {t('profile')}
                </h1>
                <p className="text-muted-foreground text-sm mt-1">
                    {t('profileTitle')}
                </p>
            </div>

            {/* Profile Cards */}
            <div className="flex flex-col gap-4">
                {/* Player Card */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-4">
                        <button 
                            onClick={() => setShowAvatarPicker(true)}
                            className="relative group/avatar"
                        >
                            <AvatarDisplay 
                                avatarId={stats.avatarId || 'king'} 
                                colorId={stats.avatarColor || 'blue'} 
                                size="md" 
                            />
                            <div className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover/avatar:opacity-100 transition-opacity flex items-center justify-center">
                                <Edit3 className="h-5 w-5 text-white" />
                            </div>
                        </button>
                        <div className="flex-1">
                            {isEditingName ? (
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={editedName}
                                        onChange={(e) => setEditedName(e.target.value)}
                                        onKeyDown={handleKeyDown}
                                        className="text-xl font-semibold bg-background border rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary w-full max-w-[200px]"
                                        placeholder={t('enterName') || 'Enter your name'}
                                        autoFocus
                                        maxLength={20}
                                    />
                                    <Button size="icon" variant="ghost" onClick={handleSaveName} className="h-8 w-8">
                                        <Check className="h-4 w-4 text-green-500" />
                                    </Button>
                                    <Button size="icon" variant="ghost" onClick={handleCancelEdit} className="h-8 w-8">
                                        <X className="h-4 w-4 text-red-500" />
                                    </Button>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <h2 className="text-xl font-semibold">
                                        {stats.playerName || t('guest')}
                                    </h2>
                                    <Button size="icon" variant="ghost" onClick={handleStartEditing} className="h-8 w-8">
                                        <Edit3 className="h-4 w-4 text-muted-foreground hover:text-primary" />
                                    </Button>
                                </div>
                            )}
                            <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                                <Star className="h-4 w-4 text-yellow-500" />
                                {t('currentRating')}: {stats.currentRating}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Statistics Card */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 text-blue-500 dark:text-blue-400">
                            <Target className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('statistics')}</h2>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="p-4 rounded-lg bg-muted/50">
                            <p className="text-2xl font-bold">{stats.gamesPlayed}</p>
                            <p className="text-sm text-muted-foreground">{t('gamesPlayed')}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50">
                            <p className="text-2xl font-bold text-green-500">{stats.wins}</p>
                            <p className="text-sm text-muted-foreground">{t('wins')}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50">
                            <p className="text-2xl font-bold text-red-500">{stats.losses}</p>
                            <p className="text-sm text-muted-foreground">{t('losses')}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50">
                            <p className="text-2xl font-bold text-yellow-500">{stats.draws}</p>
                            <p className="text-sm text-muted-foreground">{t('draws')}</p>
                        </div>
                    </div>

                    {/* Win Rate Bar */}
                    <div className="mt-4 p-4 rounded-lg bg-muted/50">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-sm font-medium">{t('winRate')}</span>
                            <span className="text-sm font-bold">{winRate}%</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                                className="h-full bg-gradient-to-r from-green-500 to-emerald-400 transition-all duration-500"
                                style={{ width: `${winRate}%` }}
                            />
                        </div>
                    </div>
                </div>

                {/* Performance Card */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 text-purple-500 dark:text-purple-400">
                            <TrendingUp className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('performance')}</h2>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <div className="p-4 rounded-lg bg-muted/50 text-center">
                            <p className="text-xl font-bold">{stats.currentRating}</p>
                            <p className="text-xs text-muted-foreground">{t('currentRating')}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50 text-center">
                            <p className="text-xl font-bold text-yellow-500">{stats.bestRating}</p>
                            <p className="text-xs text-muted-foreground">{t('bestRating')}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50 text-center">
                            <p className="text-xl font-bold text-green-500">{stats.longestStreak}</p>
                            <p className="text-xs text-muted-foreground">{t('longestStreak')}</p>
                        </div>
                    </div>

                    {/* Rating History Chart */}
                    <div className="mt-4 p-4 rounded-lg bg-muted/50">
                        <p className="text-sm font-medium mb-2">{t('ratingHistory') || 'Rating History'}</p>
                        <RatingChart history={stats.ratingHistory || []} height={120} />
                    </div>
                </div>

                {/* Advanced Stats Card */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500/20 to-blue-500/20 text-indigo-500 dark:text-indigo-400">
                            <BarChart className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('advancedStats') || 'Statistiche Avanzate'}</h2>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <div className="p-4 rounded-lg bg-muted/50 text-center flex flex-col justify-center">
                            <p className="text-xl font-bold text-blue-500">{stats.averageAccuracy || 0}%</p>
                            <p className="text-xs text-muted-foreground mt-1">{t('averageAccuracy') || 'Precisione Media'}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50 text-center flex flex-col justify-center">
                            <p className="text-xl font-bold text-emerald-500">{stats.maxBlunderlessStreak || 0}</p>
                            <p className="text-xs text-muted-foreground mt-1">{t('blunderlessStreak') || 'Serie Senza Blunder'}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50 text-center flex flex-col justify-center">
                            <p className="text-xl font-bold text-orange-500 leading-tight">{getWeaknessStr()}</p>
                            <p className="text-xs text-muted-foreground mt-1">{t('recurringWeakness') || 'Punto Debole'}</p>
                        </div>
                    </div>
                </div>

                {/* Phase Losses Chart Card */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-red-500/20 to-orange-500/20 text-red-500 dark:text-red-400">
                            <BarChart2 className="h-5 w-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold">{t('phaseLossesChart')}</h2>
                            <p className="text-xs text-muted-foreground">{t('phaseLossesChartDesc')}</p>
                        </div>
                    </div>

                    {totalLosses === 0 ? (
                        <div className="text-center text-muted-foreground py-6 text-sm">{t('noLossesYet')}</div>
                    ) : (
                        <>
                            <ResponsiveContainer width="100%" height={130}>
                                <RBarChart data={phaseChartData} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                                    <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={80} />
                                    <RTooltip
                                        contentStyle={{ fontSize: 12, borderRadius: 8 }}
                                        formatter={(value: number) => [value, t('losses')]}
                                    />
                                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                                        {phaseChartData.map((entry, index) => (
                                            <Cell key={index} fill={entry.color} fillOpacity={0.85} />
                                        ))}
                                    </Bar>
                                </RBarChart>
                            </ResponsiveContainer>

                            {recentLossGames.length > 0 && (
                                <div className="mt-3">
                                    <p className="text-xs text-muted-foreground mb-2">{t('last10Losses')}</p>
                                    <div className="grid grid-cols-4 gap-2">
                                        {([
                                            { key: 'opening', label: t('phase_opening'), color: '#3b82f6' },
                                            { key: 'middlegame', label: t('phase_middlegame'), color: '#8b5cf6' },
                                            { key: 'endgame', label: t('phase_endgame'), color: '#22c55e' },
                                            { key: 'tactical', label: t('phase_tactical_short') || 'Tattico', color: '#ef4444' },
                                        ] as const).map(p => {
                                            const recentCount = recentPhaseCounts[p.key];
                                            const allTimeRate = totalLosses > 0 ? phaseLosses[p.key] / totalLosses : 0;
                                            const recentRate = recentLossGames.length > 0 ? recentCount / recentLossGames.length : 0;
                                            const trend = recentRate > allTimeRate + 0.05 ? 'worse'
                                                : recentRate < allTimeRate - 0.05 ? 'better'
                                                : 'same';
                                            return (
                                                <div key={p.key} className="p-2 rounded-lg bg-muted/50 text-center">
                                                    <p className="text-xs text-muted-foreground truncate">{p.label}</p>
                                                    <p className="text-sm font-bold mt-0.5" style={{ color: p.color }}>{recentCount}</p>
                                                    {trend === 'worse' && <TrendingUp className="h-3 w-3 mx-auto mt-0.5 text-red-400" />}
                                                    {trend === 'better' && <TrendingDown className="h-3 w-3 mx-auto mt-0.5 text-green-400" />}
                                                    {trend === 'same' && <Minus className="h-3 w-3 mx-auto mt-0.5 text-muted-foreground" />}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Color Statistics Card */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-slate-500/20 to-gray-500/20 text-slate-500 dark:text-slate-400">
                            <Palette className="h-5 w-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold">{t('colorStats')}</h2>
                            <p className="text-xs text-muted-foreground">{t('colorStatsDesc')}</p>
                        </div>
                    </div>

                    {gameHistory.length === 0 ? (
                        <div className="text-center text-muted-foreground py-6 text-sm">{t('noGamesPlayed')}</div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3">
                            {([
                                { label: t('asWhite'), stats: whiteColorStats, dotClass: 'bg-white border border-gray-300' },
                                { label: t('asBlack'), stats: blackColorStats, dotClass: 'bg-gray-800 border border-gray-600' },
                            ]).map(({ label, stats: cs, dotClass }) => (
                                <div key={label} className="p-4 rounded-lg bg-muted/50">
                                    <div className="flex items-center gap-2 mb-3">
                                        <div className={`w-3.5 h-3.5 rounded-full flex-shrink-0 ${dotClass}`} />
                                        <span className="text-sm font-semibold">{label}</span>
                                        <span className="text-xs text-muted-foreground ml-auto">{t('colorGames', { count: cs.total })}</span>
                                    </div>
                                    {cs.total === 0 ? (
                                        <p className="text-xs text-muted-foreground">{t('noGamesPlayed')}</p>
                                    ) : (
                                        <div className="space-y-1.5 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">{t('wins')}</span>
                                                <span className="font-bold text-green-500">{cs.wins}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">{t('losses')}</span>
                                                <span className="font-bold text-red-500">{cs.losses}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">{t('draws')}</span>
                                                <span className="font-bold text-yellow-500">{cs.draws}</span>
                                            </div>
                                            <div className="h-px bg-border my-1" />
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">{t('winRate')}</span>
                                                <span className="font-bold">{cs.winRate}%</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">{t('averageAccuracy')}</span>
                                                <span className="font-bold text-blue-500">{cs.accuracy}%</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Rating Goal Card */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 text-cyan-500 dark:text-cyan-400">
                                <Flag className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="text-lg font-semibold">{t('ratingGoal')}</h2>
                                <p className="text-xs text-muted-foreground">{t('ratingGoalDesc')}</p>
                            </div>
                        </div>
                        {stats.ratingGoal && !isSettingGoal && (
                            <div className="flex gap-2">
                                <button
                                    onClick={() => { setGoalInput(String(stats.ratingGoal)); setIsSettingGoal(true); }}
                                    className="text-xs text-muted-foreground hover:text-primary transition-colors"
                                >
                                    {t('editGoal')}
                                </button>
                                <span className="text-muted-foreground">·</span>
                                <button
                                    onClick={() => setRatingGoal(undefined)}
                                    className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                                >
                                    {t('removeGoal')}
                                </button>
                            </div>
                        )}
                    </div>

                    {isSettingGoal ? (
                        <div className="space-y-2">
                            <div className="flex gap-2">
                                <input
                                    type="number"
                                    value={goalInput}
                                    onChange={e => { setGoalInput(e.target.value); setGoalInputError(''); }}
                                    placeholder={t('enterRatingGoal') || '1500'}
                                    className="flex-1 rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                    min={stats.currentRating + 1}
                                    max={3000}
                                    onKeyDown={e => { if (e.key === 'Enter') handleSaveGoal(); if (e.key === 'Escape') { setIsSettingGoal(false); setGoalInputError(''); } }}
                                    autoFocus
                                />
                                <button onClick={handleSaveGoal} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
                                    {t('save')}
                                </button>
                                <button onClick={() => { setIsSettingGoal(false); setGoalInputError(''); }} className="px-3 py-2 rounded-lg border text-sm hover:bg-muted transition-colors">
                                    {t('cancel')}
                                </button>
                            </div>
                            {goalInputError && <p className="text-xs text-destructive">{goalInputError}</p>}
                        </div>
                    ) : !stats.ratingGoal ? (
                        <button
                            onClick={() => setIsSettingGoal(true)}
                            className="w-full rounded-xl border-2 border-dashed border-muted-foreground/30 p-6 text-center hover:border-cyan-500/50 hover:bg-cyan-500/5 transition-all duration-200"
                        >
                            <Flag className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
                            <p className="text-sm font-medium text-muted-foreground">{t('setRatingGoalBtn')}</p>
                        </button>
                    ) : (
                        <div className="space-y-3">
                            {goalReached ? (
                                <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/30">
                                    <Trophy className="h-5 w-5 text-green-500" />
                                    <span className="text-sm font-semibold text-green-500">{t('goalReached')}</span>
                                </div>
                            ) : (
                                <div className="flex justify-between text-sm text-muted-foreground">
                                    <span>{stats.currentRating}</span>
                                    <span className="font-semibold text-cyan-500">
                                        {t('goalRemainingPoints', { points: pointsRemaining })}
                                    </span>
                                    <span>{stats.ratingGoal}</span>
                                </div>
                            )}
                            <div className="h-3 bg-muted rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-700 rounded-full"
                                    style={{ width: `${goalProgress}%` }}
                                />
                            </div>
                            <div className="flex justify-between text-xs text-muted-foreground">
                                <span>{t('goalProgress')}</span>
                                <span className="font-bold text-cyan-500">{goalProgress}%</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* AI Coach Analysis Card */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-500 dark:text-amber-400">
                                <Sparkles className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="text-lg font-semibold">{t('aiCoachAnalysis') || 'AI Coach Analysis'}</h2>
                                <p className="text-xs text-muted-foreground">{t('aiCoachAnalysisDesc') || 'Get personalized improvement tips'}</p>
                            </div>
                        </div>
                    </div>

                    {/* Analysis Button */}
                    {!aiAnalysis && !isAnalyzing && (
                        <button
                            onClick={handleAiAnalysis}
                            disabled={stats.gamesPlayed === 0}
                            className="w-full group/btn relative overflow-hidden rounded-xl p-4 text-left
                                       bg-gradient-to-br from-amber-600 via-amber-700 to-orange-800
                                       text-white shadow-lg shadow-amber-900/30
                                       hover:shadow-xl hover:shadow-amber-800/40 hover:scale-[1.01]
                                       active:scale-[0.99] transition-all duration-300
                                       disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                        >
                            <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/10 to-white/0 translate-x-[-100%] group-hover/btn:translate-x-[100%] transition-transform duration-700" />
                            <div className="relative flex items-center gap-3">
                                <Sparkles className="h-5 w-5" />
                                <div>
                                    <p className="font-semibold">{t('analyzeMyProfile') || 'Analyze my profile'}</p>
                                    <p className="text-white/70 text-xs">
                                        {stats.gamesPlayed === 0
                                            ? (t('playMoreGamesFirst') || 'Play some games first')
                                            : (t('aiWillAnalyze') || `AI will analyze ${stats.gamesPlayed} games`).replace('${count}', String(stats.gamesPlayed))
                                        }
                                    </p>
                                </div>
                            </div>
                        </button>
                    )}

                    {/* Loading State */}
                    {isAnalyzing && (
                        <div className="flex items-center justify-center gap-3 py-8">
                            <Loader2 className="h-5 w-5 animate-spin text-amber-500" />
                            <span className="text-sm text-muted-foreground">{t('analyzingProfile') || 'Analyzing your profile...'}</span>
                        </div>
                    )}

                    {/* Error State */}
                    {analysisError && (
                        <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
                            <p className="font-medium">{t('analysisError') || 'Analysis error'}</p>
                            <p className="text-xs mt-1 opacity-75">{analysisError}</p>
                            <Button
                                variant="outline"
                                size="sm"
                                className="mt-3"
                                onClick={handleAiAnalysis}
                            >
                                {t('retry') || 'Retry'}
                            </Button>
                        </div>
                    )}

                    {/* Analysis Result */}
                    {aiAnalysis && (
                        <div className="space-y-3">
                            <div className="p-4 rounded-lg bg-muted/50 overflow-hidden text-sm">
                                <ReactMarkdown
                                    components={{
                                        p: ({ children }) => <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>,
                                        strong: ({ children }) => <strong className="font-bold text-foreground">{children}</strong>,
                                        em: ({ children }) => <em className="italic">{children}</em>,
                                        ul: ({ children }) => <ul className="list-disc ml-4 mb-3">{children}</ul>,
                                        ol: ({ children }) => <ol className="list-decimal ml-4 mb-3">{children}</ol>,
                                        li: ({ children }) => <li className="mb-1.5 leading-relaxed">{children}</li>,
                                        h1: ({ children }) => <h1 className="font-bold text-base mb-2 mt-4 text-foreground first:mt-0">{children}</h1>,
                                        h2: ({ children }) => <h2 className="font-bold text-base mb-2 mt-4 text-foreground first:mt-0">{children}</h2>,
                                        h3: ({ children }) => <h3 className="font-bold text-sm mb-2 mt-3 text-foreground underline underline-offset-4">{children}</h3>,
                                    }}
                                >
                                    {aiAnalysis}
                                </ReactMarkdown>
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                className="w-full"
                                onClick={handleAiAnalysis}
                            >
                                <Sparkles className="h-3.5 w-3.5 mr-2" />
                                {t('refreshAnalysis') || 'Refresh analysis'}
                            </Button>
                        </div>
                    )}
                </div>

             {/* Match History Card */}
                <div id="match-history" className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/20 text-green-500 dark:text-green-400">
                            <Clock className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('matchHistory') || 'Match History'}</h2>
                    </div>

                    <div className="space-y-2">
                        {stats.ratingHistory.length <= 1 ? (
                            <div className="text-center text-muted-foreground py-8">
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
                                    <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-1.5 h-8 rounded-full ${
                                                isWin ? 'bg-green-500' : isLoss ? 'bg-red-500' : 'bg-yellow-500'
                                            }`} />
                                            <div>
                                                <p className="font-semibold text-sm">
                                                    {isWin ? (t('victory') || 'Victory') : isLoss ? (t('defeat') || 'Defeat') : (t('draw') || 'Draw')}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    vs Stockfish {game.opponentDifficulty !== undefined
                                                        ? `(Lvl ${game.opponentDifficulty === 24 ? 'MAX' : game.opponentDifficulty})`
                                                        : ''}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {hasReport && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 px-2 text-xs text-muted-foreground hover:text-primary gap-1"
                                                    onClick={() => setReportModal({
                                                        moves: linkedSession!.reportData as MoveReportData[],
                                                        result: game.result,
                                                        playerColor: linkedSession!.playerColor,
                                                        difficulty: linkedSession!.difficulty,
                                                    })}
                                                >
                                                    <BarChart2 className="w-3 h-3" />
                                                    {t('viewReport', 'Riepilogo')}
                                                </Button>
                                            )}
                                            <div className="text-right">
                                                <div className="font-mono font-bold text-sm">
                                                    {game.rating}
                                                </div>
                                                <div className="text-xs text-muted-foreground flex items-center justify-end gap-1">
                                                    <Calendar className="w-3 h-3" />
                                                    {dateStr}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Achievements Card */}
                <div className="group bg-card border rounded-xl p-5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-yellow-500/20 to-orange-500/20 text-yellow-500 dark:text-yellow-400">
                            <Medal className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold">{t('achievements')}</h2>
                    </div>

                    <div className="space-y-3">
                        {achievements.map((achievement) => (
                            <div
                                key={achievement.id}
                                className={`flex items-center gap-3 p-3 rounded-lg transition-all ${
                                    achievement.unlocked
                                        ? 'bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/30'
                                        : 'bg-muted/50 opacity-60'
                                }`}
                            >
                                <div className={`p-2 rounded-lg ${
                                    achievement.unlocked
                                        ? 'bg-yellow-500/20 text-yellow-500'
                                        : 'bg-muted text-muted-foreground'
                                }`}>
                                    {achievement.icon}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium text-sm truncate">
                                        {t(achievement.titleKey)}
                                    </p>
                                    <p className="text-xs text-muted-foreground truncate">
                                        {t(achievement.descriptionKey)}
                                    </p>
                                    {!achievement.unlocked && achievement.progress !== undefined && (
                                        <div className="mt-1.5 h-1 bg-muted rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-primary/50 transition-all"
                                                style={{ width: `${(achievement.progress / (achievement.target || 1)) * 100}%` }}
                                            />
                                        </div>
                                    )}
                                </div>
                                {achievement.unlocked && (
                                    <div className="text-yellow-500">
                                        <Star className="h-4 w-4 fill-current" />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

                {/* Reset Stats Button */}
                <div className="mt-4 pt-4 border-t">
                    {!showResetConfirm ? (
                        <Button 
                            variant="outline" 
                            className="w-full text-muted-foreground hover:text-destructive hover:border-destructive"
                            onClick={() => setShowResetConfirm(true)}
                        >
                            <RotateCcw className="h-4 w-4 mr-2" />
                            {t('resetStats') || 'Reset Statistics'}
                        </Button>
                    ) : (
                        <div className="flex gap-2">
                            <Button 
                                variant="destructive" 
                                className="flex-1"
                                onClick={() => {
                                    resetStats();
                                    setShowResetConfirm(false);
                                }}
                            >
                                {t('confirmReset') || 'Confirm Reset'}
                            </Button>
                            <Button 
                                variant="outline" 
                                className="flex-1"
                                onClick={() => setShowResetConfirm(false)}
                            >
                                {t('cancel')}
                            </Button>
                        </div>
                    )}
                </div>
            </div>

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
