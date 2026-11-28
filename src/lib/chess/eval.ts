import type { EngineEvaluation } from '@/hooks/useStockfish';
import type { TFunction } from 'i18next';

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
export const difficultyLabel = (difficulty: number, t: TFunction) => {
    if (difficulty === 24) return t('maxStrength');
    return t('levelElo', { level: difficulty === 0 ? 1 : difficulty, elo: difficultyToElo(difficulty) });
};

/* ───────────────────────── Engine strength configuration ───────────────────────── */

/** Lowest rating Stockfish accepts for UCI_Elo; below it we use Skill Level. */
export const SF_MIN_ELO = 1320;

export interface EngineSearch {
    /** UCI_Elo to use (null = no Elo limit; strength then comes from `skill`). */
    limitElo: number | null;
    /** Skill Level 0–20 (used when limitElo is null). */
    skill: number;
    depth: number;
    /** Time cap in ms, keeps the engine responsive on phones. */
    movetime: number;
}

const skillForElo = (elo: number) => Math.max(0, Math.min(4, Math.round(((elo - 800) / (SF_MIN_ELO - 800)) * 4)));

/** Search used for the engine's own moves at a given difficulty (0–20, 24 = MAX). */
export const botSearch = (difficulty: number): EngineSearch => {
    if (difficulty === 24) return { limitElo: null, skill: 20, depth: 20, movetime: 2500 };
    const elo = difficultyToElo(difficulty);
    if (elo >= SF_MIN_ELO) return { limitElo: elo, skill: 20, depth: 14, movetime: 1500 };
    return { limitElo: null, skill: skillForElo(elo), depth: 12, movetime: 1000 };
};

/**
 * Search used on the player's turn (hint arrow / best move + evaluation baseline).
 * Strength limits only change the *suggested move*; the evaluation still comes from
 * a full-depth search, so annotations and accuracy stay consistent.
 */
export const hintSearch = (level: { elo: number | null; depth: number }, isAuto: boolean, difficulty: number): EngineSearch => {
    if (isAuto) {
        const bot = botSearch(difficulty);
        return { ...bot, depth: Math.max(bot.depth, 12), movetime: Math.max(bot.movetime, 1500) };
    }
    const depth = Math.max(level.depth, 12);
    if (level.elo === null) return { limitElo: null, skill: 20, depth, movetime: 3000 };
    if (level.elo >= SF_MIN_ELO) return { limitElo: level.elo, skill: 20, depth, movetime: 2000 };
    return { limitElo: null, skill: skillForElo(level.elo), depth, movetime: 2000 };
};

/** UCI option commands for a search configuration. */
export const engineOptionCommands = (s: EngineSearch): string[] => s.limitElo
    ? ['setoption name UCI_LimitStrength value true', `setoption name UCI_Elo value ${s.limitElo}`]
    : ['setoption name UCI_LimitStrength value false', `setoption name Skill Level value ${s.skill}`];

/* ───────────────────────────── Move classification ───────────────────────────── */

export type MoveAnnotation = '??' | '?' | '?!' | '!?' | '!' | '!!';

/** Win probability (0–100) for a score in centipawns, clamped like the accuracy formula. */
export const winPctFromCp = (cp: number) => cpToWinPercent(Math.max(-1000, Math.min(1000, cp)));

/**
 * Annotation for a move from the mover's evaluation before and after it
 * (centipawns, mover's perspective, mate encoded as ±9999).
 * Uses win-probability change like Lichess: inaccuracy ≥ 5%, mistake ≥ 10%,
 * blunder ≥ 15% lost; strong gains (rare, usually after an opponent error) get ! marks.
 */
export const classifyMove = (cpBefore: number, cpAfter: number): MoveAnnotation | null => {
    const change = winPctFromCp(cpAfter) - winPctFromCp(cpBefore);
    if (change <= -15) return '??';
    if (change <= -10) return '?';
    if (change <= -5) return '?!';
    if (change >= 20) return '!!';
    if (change >= 12) return '!';
    if (change >= 7) return '!?';
    return null;
};
