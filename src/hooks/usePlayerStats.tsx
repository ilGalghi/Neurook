import React, { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { storageService } from '@/lib/storage';

// Legacy key from the old app name (Caissa Node): keep it, or saved data is lost.
const PLAYER_STATS_KEY = 'caissa_player_stats';

export interface RatingHistoryEntry {
    rating: number;
    timestamp: number;
    result: 'win' | 'loss' | 'draw';
    opponentDifficulty?: number;
    sessionId?: string;
}

export interface GamePhaseLosses {
    opening: number;
    middlegame: number;
    endgame: number;
    tactical: number;
}

export interface GameHistoryEntry {
    timestamp: number;
    result: 'win' | 'loss' | 'draw';
    difficulty: number;
    accuracy: number;
    blunders: number;
    totalMoves: number;
    playerColor: 'w' | 'b';
    lossPhase?: 'opening' | 'middlegame' | 'endgame' | 'tactical';
    reason?: string; // checkmate, stalemate, resign, etc.
}

export interface PlayerStats {
    playerName: string;
    avatarId: string;
    avatarColor: string;
    gamesPlayed: number;
    wins: number;
    losses: number;
    draws: number;
    currentRating: number;
    bestRating: number;
    currentStreak: number;
    longestStreak: number;
    ratingHistory: RatingHistoryEntry[];
    hasCompletedOnboarding: boolean;
    averageAccuracy?: number;
    totalAccuracy?: number;
    blunderlessStreak?: number;
    maxBlunderlessStreak?: number;
    phaseLosses?: GamePhaseLosses;
    gameHistory?: GameHistoryEntry[];
    defaultDifficulty?: number;
    ratingGoal?: number;
}

const DEFAULT_STATS: PlayerStats = {
    playerName: '',
    avatarId: 'king',
    avatarColor: 'blue',
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    currentRating: 1200,
    bestRating: 1200,
    currentStreak: 0,
    longestStreak: 0,
    ratingHistory: [{ rating: 1200, timestamp: Date.now(), result: 'draw' }], // Initial rating
    hasCompletedOnboarding: false,
    averageAccuracy: 0,
    totalAccuracy: 0,
    blunderlessStreak: 0,
    maxBlunderlessStreak: 0,
    phaseLosses: { opening: 0, middlegame: 0, endgame: 0, tactical: 0 },
    gameHistory: [],
    defaultDifficulty: 5,
    ratingGoal: undefined,
};

// ELO rating calculation
const calculateNewRating = (
    playerRating: number, 
    opponentRating: number, 
    result: 'win' | 'loss' | 'draw'
): number => {
    const K = 32; // K-factor for rating changes
    const expectedScore = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
    
    let actualScore: number;
    switch (result) {
        case 'win':
            actualScore = 1;
            break;
        case 'loss':
            actualScore = 0;
            break;
        case 'draw':
            actualScore = 0.5;
            break;
    }
    
    const newRating = Math.round(playerRating + K * (actualScore - expectedScore));
    console.log(`ELO Calculation: ${playerRating} vs ${opponentRating}, result: ${result}, expected: ${expectedScore.toFixed(3)}, new rating: ${newRating}`);
    return Math.max(100, newRating); // Minimum rating of 100
};

// Map difficulty level to approximate engine ELO
const difficultyToElo = (difficulty: number): number => {
    if (difficulty === 24) return 2800; // MAX strength
    return 800 + (difficulty / 20) * (2500 - 800);
};

interface PlayerStatsContextType {
    stats: PlayerStats;
    isLoaded: boolean;
    setPlayerName: (name: string) => void;
    setAvatar: (avatarId: string, colorId: string) => void;
    recordGameResult: (result: 'win' | 'loss' | 'draw', difficulty: number, gameStats?: { accuracy: number; blunders: number; lossPhase?: keyof GamePhaseLosses; totalMoves?: number; playerColor?: 'w' | 'b'; reason?: string; sessionId?: string }) => void;
    resetStats: () => void;
    setOnboardingComplete: () => void;
    setDefaultDifficulty: (difficulty: number) => void;
    setInitialRating: (rating: number) => void;
    setRatingGoal: (goal: number | undefined) => void;
}

const PlayerStatsContext = createContext<PlayerStatsContextType | null>(null);

export const PlayerStatsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [stats, setStats] = useState<PlayerStats>(DEFAULT_STATS);
    const [isLoaded, setIsLoaded] = useState(false);

    // Load stats on mount
    useEffect(() => {
        const loadStats = async () => {
            const savedStats = await storageService.get<PlayerStats>(PLAYER_STATS_KEY);
            console.log('Loaded stats from storage:', savedStats);
            if (savedStats) {
                // Merge with defaults to handle new fields
                const mergedStats = { 
                    ...DEFAULT_STATS, 
                    ...savedStats,
                    // Ensure ratingHistory exists
                    ratingHistory: savedStats.ratingHistory || [{ rating: savedStats.currentRating || 1200, timestamp: Date.now(), result: 'draw' as const }]
                };
                setStats(mergedStats);
            }
            setIsLoaded(true);
        };
        loadStats();
    }, []);

    // Save stats whenever they change (after initial load)
    useEffect(() => {
        if (isLoaded) {
            console.log('Saving stats to storage:', stats);
            storageService.set(PLAYER_STATS_KEY, stats);
        }
    }, [stats, isLoaded]);

    // Update player name
    const setPlayerName = useCallback((name: string) => {
        setStats(prev => ({ ...prev, playerName: name }));
    }, []);

    // Update avatar
    const setAvatar = useCallback((avatarId: string, colorId: string) => {
        setStats(prev => ({ ...prev, avatarId, avatarColor: colorId }));
    }, []);

    // Record a game result
    const recordGameResult = useCallback((
        result: 'win' | 'loss' | 'draw',
        difficulty: number,
        gameStats?: { accuracy: number; blunders: number; lossPhase?: keyof GamePhaseLosses; totalMoves?: number; playerColor?: 'w' | 'b'; reason?: string; sessionId?: string }
    ) => {
        console.log('Recording game result:', result, 'difficulty:', difficulty, 'gameStats:', gameStats);
        setStats(prev => {
            const opponentElo = difficultyToElo(difficulty);
            const newRating = calculateNewRating(prev.currentRating, opponentElo, result);
            
            let newStreak = prev.currentStreak;
            let newLongestStreak = prev.longestStreak;
            
            if (result === 'win') {
                newStreak += 1;
                if (newStreak > newLongestStreak) {
                    newLongestStreak = newStreak;
                }
            } else {
                newStreak = 0;
            }
            
            // Stats computations
            let newBlunderlessStreak = prev.blunderlessStreak || 0;
            let newMaxBlunderlessStreak = prev.maxBlunderlessStreak || 0;
            if (gameStats) {
                if (gameStats.blunders === 0) {
                    newBlunderlessStreak += 1;
                    newMaxBlunderlessStreak = Math.max(newMaxBlunderlessStreak, newBlunderlessStreak);
                } else {
                    newBlunderlessStreak = 0;
                }
            }

            const newTotalAccuracy = (prev.totalAccuracy || 0) + (gameStats?.accuracy || 0);
            const newGamesPlayed = prev.gamesPlayed + 1;
            const newAverageAccuracy = gameStats?.accuracy !== undefined && newGamesPlayed > 0 
                ? Math.round(newTotalAccuracy / newGamesPlayed) 
                : prev.averageAccuracy || 0;

            const newPhaseLosses = { ...(prev.phaseLosses || { opening: 0, middlegame: 0, endgame: 0, tactical: 0 }) } as GamePhaseLosses;
            if (result === 'loss' && gameStats?.lossPhase) {
                newPhaseLosses[gameStats.lossPhase] += 1;
            }

            // Add to rating history (keep last 50 entries)
            const newHistoryEntry: RatingHistoryEntry = {
                rating: newRating,
                timestamp: Date.now(),
                result,
                opponentDifficulty: difficulty,
                sessionId: gameStats?.sessionId,
            };
            const newHistory = [...prev.ratingHistory, newHistoryEntry].slice(-50);
            
            const newStats = {
                ...prev,
                gamesPlayed: newGamesPlayed,
                wins: prev.wins + (result === 'win' ? 1 : 0),
                losses: prev.losses + (result === 'loss' ? 1 : 0),
                draws: prev.draws + (result === 'draw' ? 1 : 0),
                currentRating: newRating,
                bestRating: Math.max(prev.bestRating, newRating),
                currentStreak: newStreak,
                longestStreak: newLongestStreak,
                ratingHistory: newHistory,
                totalAccuracy: newTotalAccuracy,
                averageAccuracy: newAverageAccuracy,
                blunderlessStreak: newBlunderlessStreak,
                maxBlunderlessStreak: newMaxBlunderlessStreak,
                phaseLosses: newPhaseLosses,
                gameHistory: [
                    ...(prev.gameHistory || []),
                    {
                        timestamp: Date.now(),
                        result,
                        difficulty,
                        accuracy: gameStats?.accuracy || 0,
                        blunders: gameStats?.blunders || 0,
                        totalMoves: gameStats?.totalMoves || 0,
                        playerColor: gameStats?.playerColor || 'w',
                        lossPhase: gameStats?.lossPhase,
                        reason: gameStats?.reason,
                    } as GameHistoryEntry
                ].slice(-100) // Keep last 100 games
            };
            
            console.log('New stats:', newStats);
            return newStats;
        });
    }, []);

    // Reset all stats
    const resetStats = useCallback(() => {
        setStats({
            ...DEFAULT_STATS,
            ratingHistory: [{ rating: 1200, timestamp: Date.now(), result: 'draw' }]
        });
    }, []);

    // Complete onboarding
    const setOnboardingComplete = useCallback(() => {
        setStats(prev => ({ ...prev, hasCompletedOnboarding: true }));
    }, []);

    const setDefaultDifficulty = useCallback((difficulty: number) => {
        setStats(prev => ({ ...prev, defaultDifficulty: difficulty }));
    }, []);

    const setInitialRating = useCallback((rating: number) => {
        setStats(prev => ({
            ...prev,
            currentRating: rating,
            bestRating: rating,
            ratingHistory: [{ rating, timestamp: Date.now(), result: 'draw' as const }],
        }));
    }, []);

    const setRatingGoal = useCallback((goal: number | undefined) => {
        setStats(prev => ({ ...prev, ratingGoal: goal }));
    }, []);

    return (
        <PlayerStatsContext.Provider value={{ stats, isLoaded, setPlayerName, setAvatar, recordGameResult, resetStats, setOnboardingComplete, setDefaultDifficulty, setInitialRating, setRatingGoal }}>
            {children}
        </PlayerStatsContext.Provider>
    );
};

// Hook to use the shared player stats
export const usePlayerStats = (): PlayerStatsContextType => {
    const context = useContext(PlayerStatsContext);
    if (!context) {
        throw new Error('usePlayerStats must be used within a PlayerStatsProvider');
    }
    return context;
};
