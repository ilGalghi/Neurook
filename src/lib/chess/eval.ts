import type { EngineEvaluation } from '@/hooks/useStockfish';

export const cpToWinPercent = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);

export interface PlayerEval {
    /** Centipawns from the player's perspective. */
    playerCp?: number;
    /** Mate distance from the player's perspective (positive = player mates). */
    playerMate?: number;
    /** Win probability for the player, 0–100. */
    winPct?: number;
}

/**
 * Converts a side-to-move engine evaluation into the human player's perspective.
 * (Logic shared by the analysis panel and the evaluation bar.)
 */
export const getPlayerEval = (evaluation: EngineEvaluation | null, fen: string, playerColor: 'w' | 'b'): PlayerEval => {
    const isWhiteTurn = fen.split(' ')[1] === 'w';
    const rawCp = evaluation?.cp;
    const whiteCp = rawCp !== undefined ? (isWhiteTurn ? rawCp : -rawCp) : undefined;

    let whiteMate: number | undefined = undefined;
    if (evaluation?.mate !== undefined) {
        if (evaluation.mate === 0) {
            whiteMate = isWhiteTurn ? -9999 : 9999;
        } else {
            whiteMate = isWhiteTurn ? evaluation.mate : -evaluation.mate;
        }
    }

    const perspectiveMultiplier = playerColor === 'w' ? 1 : -1;
    const playerMate = whiteMate !== undefined ? whiteMate * perspectiveMultiplier : undefined;
    const playerCp = whiteCp !== undefined ? whiteCp * perspectiveMultiplier : undefined;

    let winPct: number | undefined = undefined;
    if (playerMate !== undefined && playerMate !== 0) {
        winPct = playerMate > 0 ? 100 : 0;
    } else if (playerCp !== undefined) {
        winPct = cpToWinPercent(Math.max(-1000, Math.min(1000, playerCp)));
    }
    return { playerCp, playerMate, winPct };
};

/** Engine difficulty (0–20, 24 = MAX) → approximate ELO, as used by the engine config. */
export const difficultyToElo = (difficulty: number) => Math.floor(800 + (difficulty / 20) * (2500 - 800));

export const DIFFICULTY_OPTIONS = [0, 5, 10, 15, 20, 24] as const;

/** Human label for a difficulty value (matches the selector options). */
export const difficultyLabel = (difficulty: number, t: (k: string, o?: Record<string, unknown>) => string) => {
    if (difficulty === 24) return t('maxStrength');
    return t('levelElo', { level: difficulty === 0 ? 1 : difficulty, elo: difficultyToElo(difficulty) });
};
