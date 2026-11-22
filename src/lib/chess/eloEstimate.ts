/**
 * "Guess my ELO": rating estimate from one calibration game against Stockfish.
 * Offline and deterministic — it only uses the engine evaluations recorded during the game:
 *  - accuracy (Lichess-style, from lost win probability) and average centipawn loss,
 *    each mapped to a typical rating (accuracy saturates in lost positions, ACPL doesn't);
 *  - the result against an opponent of known strength (performance rating).
 */
import type { MoveReportData } from '@/components/Chess/Chessboard';
import { DIFFICULTY_OPTIONS, difficultyToElo, winPctFromCp } from './eval';

/** Level used for the calibration game (≈1225, a mid-range opponent). */
export const CALIBRATION_DIFFICULTY = 5;

/** Typical rating for a given game accuracy (piecewise linear, conservative). */
const ACCURACY_POINTS: [number, number][] = [
    [0, 400], [40, 600], [50, 800], [60, 950], [70, 1150], [75, 1300],
    [80, 1450], [85, 1650], [90, 1900], [94, 2150], [97, 2400], [100, 2500],
];

/** Typical rating for a given average centipawn loss (lower is stronger). */
const ACPL_POINTS: [number, number][] = [
    [0, 2500], [15, 2300], [25, 2000], [35, 1800], [50, 1550], [70, 1300],
    [100, 1050], [140, 850], [200, 650], [300, 450], [1000, 400],
];

/** Piecewise-linear interpolation over points sorted by x. */
const interpolate = (points: [number, number][], x: number) => {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
        const [x1, y1] = points[i];
        if (x <= x1) {
            const [x0, y0] = points[i - 1];
            return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
        }
    }
    return points[points.length - 1][1];
};

export interface EloEstimate {
    rating: number;
    accuracy: number;
    /** Average centipawn loss per move. */
    acpl: number;
    /** Player moves with an engine evaluation before and after. */
    evaluatedMoves: number;
    opponentElo: number;
    /** Too few evaluated moves: the estimate relies mostly on the result. */
    lowConfidence: boolean;
}

/** Moves played with the game still undecided (beyond this, extra losses barely change the result). */
const DECIDED_CP = 600;
/** Cap per move, so a single blunder doesn't dominate the average. */
const MAX_MOVE_LOSS = 400;

const cpOf = (m: MoveReportData) =>
    m.mateBefore !== undefined ? (m.mateBefore > 0 ? 1000 : -1000) : Math.max(-1000, Math.min(1000, m.cpBefore));

export const estimateElo = (
    moves: MoveReportData[],
    playerColor: 'w' | 'b',
    result: 'win' | 'loss' | 'draw',
    difficulty = CALIBRATION_DIFFICULTY,
): EloEstimate => {
    const sign = playerColor === 'w' ? 1 : -1;
    const all: { before: number; after: number }[] = [];
    moves.forEach((m, i) => {
        const next = moves[i + 1];
        if (m.color !== playerColor || m.noEval || !next || next.noEval) return;
        all.push({ before: cpOf(m) * sign, after: cpOf(next) * sign });
    });
    const undecided = all.filter(x => Math.abs(x.before) <= DECIDED_CP);
    // Weak players' games get decided fast: a few undecided moves say more than many lost ones
    const sample = undecided.length ? undecided : all;
    const evaluatedMoves = sample.length;
    const losses = sample.map(x => Math.min(MAX_MOVE_LOSS, Math.max(0, x.before - x.after)));
    const accs = sample.map(x => {
        const winLoss = Math.max(0, winPctFromCp(x.before) - winPctFromCp(x.after));
        return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669));
    });
    const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const stats = { player: { accuracy: Math.round(avg(accs)), acpl: Math.round(avg(losses)) } };
    const opponentElo = difficultyToElo(difficulty);
    const performance = opponentElo + (result === 'win' ? 300 : result === 'loss' ? -300 : 0);
    const lowConfidence = evaluatedMoves < 3;
    // Fewer analysed moves → more weight to the result
    const skillWeight = evaluatedMoves >= 8 ? 0.65 : 0.4;
    const skill = 0.4 * interpolate(ACCURACY_POINTS, stats.player.accuracy) + 0.6 * interpolate(ACPL_POINTS, stats.player.acpl);
    const raw = lowConfidence ? performance : skillWeight * skill + (1 - skillWeight) * performance;
    const rating = Math.max(400, Math.min(2500, Math.round(raw / 25) * 25));
    return { rating, accuracy: stats.player.accuracy, acpl: stats.player.acpl, evaluatedMoves, opponentElo, lowConfidence };
};

/** Opponent level (among the selectable ones) closest to a rating. */
export const difficultyForRating = (rating: number) =>
    DIFFICULTY_OPTIONS.filter(d => d !== 24)
        .reduce((best, d) => Math.abs(difficultyToElo(d) - rating) < Math.abs(difficultyToElo(best) - rating) ? d : best, 0);
