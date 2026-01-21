import React from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { useGameSessions } from '@/hooks/useGameSessions';
import { Gamepad2, User, Settings, ChevronRight, Star, Trophy, Clock, Trash2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MiniBoard } from './MiniBoard';

interface HomePageProps {
    onNavigate: (view: 'chess' | 'profile' | 'settings') => void;
    onNewGame: () => void;
    onResumeGame: (sessionId: string) => void;
}

// Format relative time
const formatRelativeTime = (timestamp: number): string => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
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
    
    const playerName = stats.playerName || t('guest');
    const greeting = t('homeGreeting', { name: playerName });

    // Filter only incomplete games
    const ongoingGames = sessions.filter(s => !s.isComplete);

    const handleDeleteGame = (e: React.MouseEvent, sessionId: string) => {
        e.stopPropagation();
        deleteSession(sessionId);
    };

    return (
        <div className="flex-1 flex flex-col gap-6 p-4 sm:p-8 max-w-2xl mx-auto w-full overflow-auto">
            {/* Header with Greeting */}
            <div className="pb-4 border-b">
                <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center border border-primary/20">
                        <img 
                            src="/logo/web/icon-192.png" 
                            alt="Caissa Node" 
                            className="w-10 h-10 rounded-xl"
                        />
                    </div>
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                            {greeting}
                        </h1>
                        <p className="text-muted-foreground text-sm flex items-center gap-1.5 mt-0.5">
                            <Star className="w-4 h-4 text-yellow-500" />
                            Rating: {stats.currentRating}
                        </p>
                    </div>
                </div>
            </div>

            {/* New Game Card - Primary Action */}
            <button
                onClick={onNewGame}
                className="group relative overflow-hidden bg-gradient-to-br from-primary to-primary/80 
                           text-primary-foreground rounded-2xl p-6 text-left
                           hover:shadow-xl hover:shadow-primary/20 hover:scale-[1.02] 
                           active:scale-[0.98] transition-all duration-300"
            >
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-24 h-24 bg-black/10 rounded-full translate-y-1/2 -translate-x-1/2" />
                
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-white/20">
                            <Plus className="w-8 h-8" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold">{t('newGame')}</h2>
                            <p className="text-primary-foreground/80 text-sm mt-0.5">
                                {t('playDescription')}
                            </p>
                        </div>
                    </div>
                    <ChevronRight className="w-6 h-6 opacity-60 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                </div>
            </button>

            {/* Ongoing Games Section - Horizontal Scroll */}
            {ongoingGames.length > 0 && (
                <div className="flex flex-col gap-3">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                        <Gamepad2 className="w-4 h-4" />
                        {t('ongoingGames')}
                    </h3>
                    <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 snap-x snap-mandatory scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                        {ongoingGames.map((session) => (
                            <button
                                key={session.id}
                                onClick={() => onResumeGame(session.id)}
                                className="group bg-card border rounded-xl p-3 text-left flex-shrink-0 w-44 snap-start
                                           hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 
                                           transition-all duration-300"
                            >
                                {/* Mini Board Preview */}
                                <div className="w-full aspect-square rounded-lg overflow-hidden mb-3 bg-[#e9edcc] relative">
                                    <MiniBoard fen={session.fen} />
                                </div>
                                
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                        <p className="font-semibold text-sm truncate">
                                            {t('vsLevel', { level: getLevelDisplay(session.difficulty) })}
                                        </p>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-6 w-6 text-muted-foreground hover:text-destructive -mr-1"
                                            onClick={(e) => handleDeleteGame(e, session.id)}
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </Button>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <Clock className="w-3 h-3" />
                                        {formatRelativeTime(session.updatedAt)}
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Secondary Actions Row */}
            <div className="grid grid-cols-2 gap-4">
                {/* Profile Card */}
                <button
                    onClick={() => onNavigate('profile')}
                    className="group bg-card border rounded-2xl p-5 text-left
                               hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 
                               hover:scale-[1.02] active:scale-[0.98] transition-all duration-300"
                >
                    <div className="flex flex-col gap-3">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 text-purple-500 dark:text-purple-400 w-fit">
                            <User className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-lg">{t('profile')}</h3>
                            <p className="text-muted-foreground text-xs mt-0.5 line-clamp-2">
                                {t('profileDescription')}
                            </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                            <Trophy className="w-3.5 h-3.5 text-yellow-500" />
                            <span>{stats.wins} {t('wins')}</span>
                        </div>
                    </div>
                </button>

                {/* Settings Card */}
                <button
                    onClick={() => onNavigate('settings')}
                    className="group bg-card border rounded-2xl p-5 text-left
                               hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 
                               hover:scale-[1.02] active:scale-[0.98] transition-all duration-300"
                >
                    <div className="flex flex-col gap-3">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 text-blue-500 dark:text-blue-400 w-fit">
                            <Settings className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-lg">{t('settings')}</h3>
                            <p className="text-muted-foreground text-xs mt-0.5 line-clamp-2">
                                {t('settingsDescription')}
                            </p>
                        </div>
                    </div>
                </button>
            </div>

            {/* Quick Stats Preview */}
            {stats.gamesPlayed > 0 && (
                <div className="bg-muted/30 rounded-xl p-4 border">
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('gamesPlayed')}</span>
                        <span className="font-mono font-bold">{stats.gamesPlayed}</span>
                    </div>
                </div>
            )}
        </div>
    );
};
