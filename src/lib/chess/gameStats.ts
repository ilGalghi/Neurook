/**
 * Post-game statistics computed from the report data (engine evaluations
 * recorded during the game). All values are deterministic.
 */
import type { MoveReportData } from '@/components/Chess/Chessboard';
import { winPctFromCp } from './eval';

/** Evaluation before move i, White's perspective, in centipawns (mate → ±1000). */
const whiteCp = (m: MoveReportData | undefined) =>
    m === undefined ? undefined : m.mateBefore !== undefined ? (m.mateBefore > 0 ? 1000 : -1000) : Math.max(-1000, Math.min(1000, m.cpBefore));

export interface SideStats {
    accuracy: number;
    /** Average centipawn loss per move. */
    acpl: number;
    moves: number;
    /** Moves equal to Stockfish's choice. */
    bestMoves: number;
    counts: Record<'??' | '?' | '?!' | '!?' | '!' | '!!', number>;
}

export interface GameStats {
    player: SideStats;
    engine: SideStats;
    /** Player's move that lost the most win probability. */
    worstMove?: { move: MoveReportData; winLoss: number };
    /** Player's win probability (0–100) after each ply, for the graph. */
    winCurve: number[];
}

const empty = (): SideStats => ({ accuracy: 0, acpl: 0, moves: 0, bestMoves: 0, counts: { '??': 0, '?': 0, '?!': 0, '!?': 0, '!': 0, '!!': 0 } });

export const computeGameStats = (moves: MoveReportData[], playerColor: 'w' | 'b'): GameStats => {
    const player = empty();
    const engine = empty();
    const accSum = { p: 0, e: 0 };
    const cplSum = { p: 0, e: 0 };
    let worst: GameStats['worstMove'];
    const winCurve: number[] = [];

    moves.forEach((m, i) => {
        const before = whiteCp(m);
        const after = whiteCp(moves[i + 1]);
        const sign = m.color === 'w' ? 1 : -1; // mover's perspective
        const side = m.color === playerColor ? player : engine;
        side.moves++;
        if (m.annotation) side.counts[m.annotation]++;
        if (m.engineAgreed) side.bestMoves++;
        if (before !== undefined) {
            const pBefore = before * (playerColor === 'w' ? 1 : -1);
            winCurve.push(winPctFromCp(pBefore));
        }
        if (before === undefined || after === undefined) return;
        const moverBefore = before * sign;
        const moverAfter = after * sign;
        const winLoss = Math.max(0, winPctFromCp(moverBefore) - winPctFromCp(moverAfter));
        const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669));
        const cpl = Math.max(0, moverBefore - moverAfter);
        if (side === player) {
            accSum.p += acc; cplSum.p += cpl;
            if (!worst || winLoss > worst.winLoss) worst = { move: m, winLoss };
        } else {
            accSum.e += acc; cplSum.e += cpl;
        }
    });
    const evaluated = (c: 'w' | 'b') => moves.filter((m, i) => m.color === c && moves[i + 1] !== undefined).length || 1;
    const pc = playerColor, ec = playerColor === 'w' ? 'b' : 'w';
    player.accuracy = Math.round(accSum.p / evaluated(pc));
    engine.accuracy = Math.round(accSum.e / evaluated(ec));
    player.acpl = Math.round(cplSum.p / evaluated(pc));
    engine.acpl = Math.round(cplSum.e / evaluated(ec));
    return { player, engine, worstMove: worst && worst.winLoss >= 5 ? worst : undefined, winCurve };
};
