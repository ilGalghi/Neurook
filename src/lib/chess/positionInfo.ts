/**
 * Deterministic facts about a position, shown in the Analysis tab and
 * computed with chess.js only (no engine).
 */
import { Chess, type Square } from 'chess.js';

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const START: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };

export interface HangingPiece {
    type: string;
    square: string;
}

export interface PositionInfo {
    /** Material points from the player's perspective (+ = player ahead). */
    materialDiff: number;
    /** Pieces captured by each side (piece types of the opponent), sorted by value. */
    capturedByPlayer: string[];
    capturedByOpponent: string[];
    phase: 'opening' | 'middlegame' | 'endgame';
    mobility: { player: number; opponent: number };
    /** Pieces attacked and not defended (or attacked by a cheaper piece). */
    hanging: { player: HangingPiece[]; opponent: HangingPiece[] };
    /** Checking moves available to the side to move. */
    checksAvailable: number;
    inCheck: boolean;
}

const withTurn = (fen: string, turn: 'w' | 'b') => {
    const parts = fen.split(' ');
    if (parts[1] === turn) return fen;
    parts[1] = turn;
    parts[3] = '-';
    return parts.join(' ');
};

const legalCount = (fen: string, turn: 'w' | 'b') => {
    try {
        return new Chess(withTurn(fen, turn)).moves().length;
    } catch {
        return 0;
    }
};

export const analyzePosition = (fen: string, playerColor: 'w' | 'b', plies: number): PositionInfo => {
    const chess = new Chess(fen);
    const opp = playerColor === 'w' ? 'b' : 'w';
    const count: Record<'w' | 'b', Record<string, number>> = { w: {}, b: {} };
    let mat = { w: 0, b: 0 };
    const hanging: PositionInfo['hanging'] = { player: [], opponent: [] };

    for (const p of chess.board().flat()) {
        if (!p) continue;
        count[p.color][p.type] = (count[p.color][p.type] || 0) + 1;
        mat = { ...mat, [p.color]: mat[p.color] + VALUES[p.type] };
        if (p.type === 'k') continue;
        const enemy = p.color === 'w' ? 'b' : 'w';
        const attackers = chess.attackers(p.square as Square, enemy);
        if (!attackers.length) continue;
        const defended = chess.attackers(p.square as Square, p.color).length > 0;
        const cheapest = Math.min(...attackers.map(sq => VALUES[chess.get(sq as Square)!.type] || 0));
        if (!defended || cheapest < VALUES[p.type]) {
            (p.color === playerColor ? hanging.player : hanging.opponent).push({ type: p.type, square: p.square });
        }
    }

    const captured = (side: 'w' | 'b') => {
        // pieces of `side` that are no longer on the board (promotions ignored)
        const out: string[] = [];
        for (const [type, n] of Object.entries(START)) {
            for (let i = 0; i < Math.max(0, n - (count[side][type] || 0)); i++) out.push(type);
        }
        return out.sort((a, b) => VALUES[b] - VALUES[a]);
    };

    const nonPawn = (side: 'w' | 'b') => mat[side] - (count[side].p || 0);
    const phase: PositionInfo['phase'] = (nonPawn('w') <= 13 && nonPawn('b') <= 13) || (!count.w.q && !count.b.q && nonPawn('w') + nonPawn('b') <= 20)
        ? 'endgame'
        : plies < 20 ? 'opening' : 'middlegame';

    let checksAvailable = 0;
    try {
        checksAvailable = chess.moves({ verbose: true }).filter(m => m.san.includes('+') || m.san.includes('#')).length;
    } catch { /* ignore */ }

    return {
        materialDiff: mat[playerColor] - mat[opp],
        capturedByPlayer: captured(opp),
        capturedByOpponent: captured(playerColor),
        phase,
        mobility: { player: legalCount(fen, playerColor), opponent: legalCount(fen, opp) },
        hanging,
        checksAvailable,
        inCheck: chess.inCheck(),
    };
};

export const PIECE_GLYPH: Record<string, { w: string; b: string }> = {
    q: { w: '♕', b: '♛' }, r: { w: '♖', b: '♜' }, b: { w: '♗', b: '♝' }, n: { w: '♘', b: '♞' }, p: { w: '♙', b: '♟' }, k: { w: '♔', b: '♚' },
};
