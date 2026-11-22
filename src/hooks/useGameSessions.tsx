import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { storageService } from '@/lib/storage';

// Legacy key from the old app name (Caissa Node): keep it, or saved data is lost.
const GAME_SESSIONS_KEY = 'caissa_game_sessions';
const MAX_COMPLETED_SESSIONS = 50;

export interface GameSession {
    id: string;
    fen: string;
    pgn: string;
    difficulty: number;
    playerColor: 'w' | 'b';
    isComplete: boolean;
    result?: 'win' | 'loss' | 'draw';
    createdAt: number;
    updatedAt: number;
    reportData?: any[]; // MoveReportData[] — stored after game ends
    /** "Guess my ELO" calibration game. */
    calibration?: boolean;
}

interface GameSessionsContextType {
    sessions: GameSession[];
    currentSessionId: string | null;
    isLoaded: boolean;
    createSession: (difficulty: number, playerColor?: 'w' | 'b', extra?: Partial<GameSession>) => GameSession;
    updateSession: (id: string, updates: Partial<GameSession>) => void;
    deleteSession: (id: string) => void;
    setCurrentSession: (id: string | null) => void;
    getSession: (id: string) => GameSession | undefined;
}

const GameSessionsContext = createContext<GameSessionsContextType | null>(null);

// Generate simple unique ID
const generateId = () => `game_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

// Initial FEN for a new game
const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const GameSessionsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [sessions, setSessions] = useState<GameSession[]>([]);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);

    // Load sessions on mount
    useEffect(() => {
        const loadSessions = async () => {
            const saved = await storageService.get<GameSession[]>(GAME_SESSIONS_KEY);
            if (saved && Array.isArray(saved)) {
                setSessions(saved);
            }
            setIsLoaded(true);
        };
        loadSessions();
    }, []);

    // Save sessions whenever they change. Finished games are kept (for their
    // reports) up to a limit, so storage doesn't grow forever.
    useEffect(() => {
        if (isLoaded) {
            let completed = 0;
            const pruned = sessions.filter(s => s.isComplete ? ++completed <= MAX_COMPLETED_SESSIONS : true);
            storageService.set(GAME_SESSIONS_KEY, pruned);
        }
    }, [sessions, isLoaded]);

    // Create a new game session
    const createSession = useCallback((difficulty: number, playerColor: 'w' | 'b' = 'w', extra?: Partial<GameSession>): GameSession => {
        const newSession: GameSession = {
            ...extra,
            id: generateId(),
            fen: INITIAL_FEN,
            pgn: '',
            difficulty,
            playerColor,
            isComplete: false,
            createdAt: Date.now(),
            updatedAt: Date.now(),
        };

        setSessions(prev => [newSession, ...prev]);
        setCurrentSessionId(newSession.id);
        return newSession;
    }, []);

    // Update an existing session
    const updateSession = useCallback((id: string, updates: Partial<GameSession>) => {
        setSessions(prev => prev.map(session => 
            session.id === id 
                ? { ...session, ...updates, updatedAt: Date.now() }
                : session
        ));
    }, []);

    // Delete a session
    const deleteSession = useCallback((id: string) => {
        setSessions(prev => prev.filter(session => session.id !== id));
        if (currentSessionId === id) {
            setCurrentSessionId(null);
        }
    }, [currentSessionId]);

    // Set current active session
    const setCurrentSession = useCallback((id: string | null) => {
        setCurrentSessionId(id);
    }, []);

    // Get a specific session
    const getSession = useCallback((id: string): GameSession | undefined => {
        return sessions.find(s => s.id === id);
    }, [sessions]);

    return (
        <GameSessionsContext.Provider value={{
            sessions,
            currentSessionId,
            isLoaded,
            createSession,
            updateSession,
            deleteSession,
            setCurrentSession,
            getSession,
        }}>
            {children}
        </GameSessionsContext.Provider>
    );
};

export const useGameSessions = (): GameSessionsContextType => {
    const context = useContext(GameSessionsContext);
    if (!context) {
        throw new Error('useGameSessions must be used within a GameSessionsProvider');
    }
    return context;
};
