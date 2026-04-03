import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Trophy,
    Target,
    TrendingUp,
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
    BarChart
} from 'lucide-react';
import { usePlayerStats, type PlayerStats } from '@/hooks/usePlayerStats';
import { Button } from '@/components/ui/button';
import { RatingChart } from './RatingChart';
import { AvatarDisplay, AvatarPicker } from './AvatarPicker';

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
    const { t } = useTranslation();
    const { stats, isLoaded, setPlayerName, setAvatar, resetStats } = usePlayerStats();
    const [isEditingName, setIsEditingName] = useState(false);
    const [editedName, setEditedName] = useState('');
    const [showResetConfirm, setShowResetConfirm] = useState(false);
    const [showAvatarPicker, setShowAvatarPicker] = useState(false);

    const winRate = stats.gamesPlayed > 0
        ? Math.round((stats.wins / stats.gamesPlayed) * 100)
        : 0;

    const achievements = getAchievements(stats);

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
        </>
    );
};
