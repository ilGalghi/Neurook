import React from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { useGameSessions } from '@/hooks/useGameSessions';
import { Gamepad2, User, Settings, ChevronRight, Star, Trophy, Clock, Trash2, Plus, Download, Copy } from 'lucide-react';
import { buildPgn, sharePgn, isAndroid } from '@/lib/exportPgn';
import { Button } from '@/components/ui/button';
import { MiniBoard } from './MiniBoard';
import { AvatarDisplay } from '@/components/Profile/AvatarPicker';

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

    const handleExportSession = async (e: React.MouseEvent, session: typeof sessions[0]) => {
        e.stopPropagation();
        const pgn = buildPgn(session.pgn, {
            playerName: stats.playerName,
            playerColor: session.playerColor,
            difficulty: session.difficulty,
            result: session.result,
        });
        try { await sharePgn(pgn); } catch {}
    };
    
    const playerName = stats.playerName || t('guest');
    const greeting = t('homeGreeting', { name: playerName });

    // Filter only incomplete games
    const ongoingGames = sessions.filter(s => !s.isComplete);

    const handleDeleteGame = (e: React.MouseEvent, sessionId: string) => {
        e.stopPropagation();
        deleteSession(sessionId);
    };

    return (
        <div id="home-page" className="flex-1 flex flex-col gap-6 p-4 sm:p-8 max-w-2xl mx-auto w-full overflow-auto relative chess-pattern">
            {/* Subtle gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background/50 pointer-events-none" />
            
            {/* Header with Greeting */}
            <div className="relative pb-4 border-b border-border/50">
                <div className="flex items-center gap-4">
                    <AvatarDisplay 
                        avatarId={stats.avatarId || 'king'} 
                        colorId={stats.avatarColor || 'blue'} 
                        size="md" 
                    />
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text">
                            {greeting}
                        </h1>
                        <div className="flex items-center gap-2 mt-1">
                            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-600/20 to-amber-700/10 border border-amber-600/20">
                                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                                    {stats.currentRating}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* New Game Card - Primary Action */}
            <button
                onClick={onNewGame}
                className="group relative overflow-hidden rounded-2xl p-6 text-left
                           bg-gradient-to-br from-amber-700 via-amber-800 to-amber-900
                           text-white animate-gradient
                           shadow-xl shadow-amber-900/40
                           hover:shadow-2xl hover:shadow-amber-800/50 hover:scale-[1.02] 
                           active:scale-[0.98] transition-all duration-300"
            >
                {/* Animated shimmer overlay */}
                <div className="absolute inset-0 animate-shimmer" />
                
                {/* Decorative elements */}
                <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl" />
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-black/10 rounded-full translate-y-1/2 -translate-x-1/2 blur-xl" />
                <div className="absolute top-1/2 right-8 w-20 h-20 bg-amber-500/15 rounded-full blur-2xl" />
                
                <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-white/20 backdrop-blur-sm border border-white/10 
                                        group-hover:bg-white/30 group-hover:scale-110 transition-all duration-300">
                            <Plus className="w-8 h-8" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold drop-shadow-sm">{t('newGame')}</h2>
                            <p className="text-white/80 text-sm mt-0.5">
                                {t('playDescription')}
                            </p>
                        </div>
                    </div>
                    <ChevronRight className="w-6 h-6 opacity-60 group-hover:opacity-100 group-hover:translate-x-2 transition-all duration-300" />
                </div>
            </button>

            {/* Ongoing Games Section - Horizontal Scroll */}
            {ongoingGames.length > 0 && (
                <div className="relative flex flex-col gap-3">
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                        <Gamepad2 className="w-4 h-4" />
                        {t('ongoingGames')}
                    </h3>
                    <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 snap-x snap-mandatory scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                        {ongoingGames.map((session) => (
                            <button
                                key={session.id}
                                onClick={() => onResumeGame(session.id)}
                                className="group bg-card/80 backdrop-blur-sm border border-border/50 rounded-xl p-3 text-left flex-shrink-0 w-44 snap-start
                                           hover:border-amber-700/50 hover:shadow-lg hover:shadow-amber-900/15 hover:bg-card
                                           transition-all duration-300"
                            >
                                {/* Mini Board Preview */}
                                <div className="w-full aspect-square rounded-lg overflow-hidden mb-3 bg-[#e9edcc] relative 
                                                ring-1 ring-black/10 group-hover:ring-amber-700/30 transition-all">
                                    <MiniBoard fen={session.fen} />
                                </div>
                                
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                        <p className="font-semibold text-sm truncate">
                                            {t('vsLevel', { level: getLevelDisplay(session.difficulty) })}
                                        </p>
                                        <div className="flex items-center -mr-1">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 text-muted-foreground hover:text-primary"
                                                onClick={(e) => handleExportSession(e, session)}
                                                title={isAndroid() ? t('copyPgn', 'Copia PGN') : t('exportPgn', 'Esporta PGN')}
                                            >
                                                {isAndroid() ? <Copy className="w-3 h-3" /> : <Download className="w-3 h-3" />}
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                                onClick={(e) => handleDeleteGame(e, session.id)}
                                            >
                                                <Trash2 className="w-3 h-3" />
                                            </Button>
                                        </div>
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
            <div className="relative grid grid-cols-2 gap-4">
                {/* Profile Card */}
                <button
                    onClick={() => onNavigate('profile')}
                    className="group bg-card/80 backdrop-blur-sm border border-border/50 rounded-2xl p-5 text-left
                               hover:border-purple-500/50 hover:shadow-lg hover:shadow-purple-500/10 hover:bg-card
                               hover:scale-[1.02] active:scale-[0.98] transition-all duration-300"
                >
                    <div className="flex flex-col gap-3">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 text-purple-500 dark:text-purple-400 w-fit
                                        group-hover:shadow-lg group-hover:shadow-purple-500/20 transition-all duration-300">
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
                    className="group bg-card/80 backdrop-blur-sm border border-border/50 rounded-2xl p-5 text-left
                               hover:border-blue-500/50 hover:shadow-lg hover:shadow-blue-500/10 hover:bg-card
                               hover:scale-[1.02] active:scale-[0.98] transition-all duration-300"
                >
                    <div className="flex flex-col gap-3">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 text-blue-500 dark:text-blue-400 w-fit
                                        group-hover:shadow-lg group-hover:shadow-blue-500/20 transition-all duration-300">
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

            {/* Quick Stats Preview - Clickable to go to Match History */}
            {stats.gamesPlayed > 0 && (
                <button 
                    onClick={() => {
                        onNavigate('profile');
                        // Delay scroll to allow navigation to complete
                        setTimeout(() => {
                            document.getElementById('match-history')?.scrollIntoView({ behavior: 'smooth' });
                        }, 100);
                    }}
                    className="relative w-full bg-muted/30 rounded-xl p-4 border text-left
                               hover:border-primary/50 hover:bg-muted/50 transition-all duration-300 group"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('gamesPlayed')}</span>
                        <div className="flex items-center gap-2">
                            <span className="font-mono font-bold">{stats.gamesPlayed}</span>
                            <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                    </div>
                </button>
            )}
        </div>
    );
};
