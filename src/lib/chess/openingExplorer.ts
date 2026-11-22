/**
 * Deterministic opening explorer.
 *
 * Given the moves played so far, tells which openings are still reachable for
 * each side, which one is being played, and the "book" moves available.
 * Data: lichess-org/chess-openings (CC0), loaded on demand (see openingsData.ts).
 */
import { Chess } from 'chess.js';

export interface OpeningLine {
    eco: string;
    name: string;
    moves: string[];
}

export interface MainOpening extends OpeningLine {
    /** Side whose move defines the opening (e.g. Sicilian = black, Ruy Lopez = white). */
    owner: 'w' | 'b';
    /** Position key after each ply (index 0 = start position). */
    keys: string[];
    /** Final position of the line. */
    finalFen: string;
}

export interface OpeningsDb {
    lines: OpeningLine[];
    main: MainOpening[];
}

/**
 * - possible: the game still follows the exact line (or transposes into it)
 * - reached:  the line has been played
 * - setup:    the exact line is gone, but the owner's pieces still fit the
 *             opening's setup (e.g. after 1.e3 Black can still aim for a Sicilian)
 */
export type MainStatus = 'possible' | 'reached' | 'setup';

export interface MainOpeningState {
    opening: MainOpening;
    status: MainStatus;
    /** Plies of the line already on the board (accounts for transpositions). */
    progress: number;
    /** Next move of the line in SAN, if any. */
    nextSan?: string;
    /** Who plays the next move of the line. */
    nextBy?: 'w' | 'b';
    /** UCI of the next move from the current position (for board preview). */
    nextUci?: string;
    transposed: boolean;
    /** For 'setup': the owner's moves still missing (e.g. ["c5", "Nc6"]). */
    missing?: string[];
}

export interface BookMove {
    san: string;
    uci?: string;
    /** Opening name reached (or family) by this move. */
    name: string;
    /** Number of known lines continuing with this move. */
    lines: number;
}

export interface ExplorerResult {
    /** Deepest named opening matching the game so far. */
    current?: OpeningLine;
    /** True when moves were played and no known line matches anymore. */
    outOfBook: boolean;
    main: MainOpeningState[];
    /** Book continuations for the side to move. */
    book: BookMove[];
}

/** Position identity: piece placement + side to move + castling rights. */
export const positionKey = (fen: string) => fen.split(' ').slice(0, 3).join(' ');

let dbPromise: Promise<OpeningsDb> | null = null;

/** Lazily loads and indexes the openings database (kept out of the main bundle). */
export const loadOpenings = (): Promise<OpeningsDb> => {
    if (!dbPromise) {
        dbPromise = import('./openingsData').then(({ OPENING_LINES, MAIN_OPENINGS }) => {
            const lines = OPENING_LINES.map(([eco, name, moves]) => ({ eco, name, moves: moves.split(' ') }));
            const main = MAIN_OPENINGS.map(([eco, name, moves, owner]) => {
                const sans = moves.split(' ');
                const chess = new Chess();
                const keys = [positionKey(chess.fen())];
                for (const san of sans) {
                    chess.move(san);
                    keys.push(positionKey(chess.fen()));
                }
                return { eco, name, moves: sans, owner, keys, finalFen: chess.fen() };
            });
            return { lines, main };
        });
    }
    return dbPromise;
};

const isPrefix = (prefix: string[], arr: string[]) => {
    if (prefix.length > arr.length) return false;
    for (let i = 0; i < prefix.length; i++) if (prefix[i] !== arr[i]) return false;
    return true;
};

const sanToUci = (fen: string, san: string): string | undefined => {
    try {
        const m = new Chess(fen).move(san);
        return m ? m.from + m.to + (m.promotion ?? '') : undefined;
    } catch {
        return undefined;
    }
};

type Board = ReturnType<Chess['board']>;
const START_BOARD: Board = new Chess().board();
const sqName = (r: number, f: number) => String.fromCharCode(97 + f) + (8 - r);
const PIECE_LETTER: Record<string, string> = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: '' };

/**
 * Checks whether `side`'s pieces on the current board still fit the setup of an
 * opening's final position. Moved pieces must already stand on their target
 * square, or be pawns still advancing on the right file. Returns the moves the
 * side still needs, or null when the setup is no longer reachable.
 */
const setupMissing = (current: Board, target: Board, side: 'w' | 'b'): string[] | null => {
    const count = (b: Board) => {
        const c: Record<string, number> = {};
        b.flat().forEach(p => { if (p && p.color === side) c[p.type] = (c[p.type] || 0) + 1; });
        return c;
    };
    const have = count(current);
    const need = count(target);
    for (const t of Object.keys(need)) if ((have[t] || 0) < need[t]) return null; // material captured
    // Lines built on the owner's pawn exchanges (…cxd4, …dxc4) are not "setups".
    if ((need.p || 0) < 8) return null;
    let deviations = 0;

    const forward = side === 'w' ? -1 : 1; // board rows: 0 = rank 8
    for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
            const p = current[r][f];
            if (!p || p.color !== side) continue;
            const start = START_BOARD[r][f];
            const unmoved = start && start.type === p.type && start.color === p.color;
            const t = target[r][f];
            const inPlace = t && t.type === p.type && t.color === side;
            if (unmoved || inPlace) continue;
            if (p.type === 'p') {
                // a pawn still on its way to a target square on the same file
                let rr = r + forward, ok = false;
                while (rr >= 0 && rr < 8) {
                    const tt = target[rr][f];
                    if (tt && tt.type === 'p' && tt.color === side) { ok = true; break; }
                    rr += forward;
                }
                if (ok) continue;
                // an extra pawn push on a file the setup doesn't touch (e.g. 1.e3 before a Queen's Gambit)
                const startRow = side === 'w' ? 6 : 1;
                const tp = target[startRow][f];
                if (tp && tp.type === 'p' && tp.color === side && ++deviations <= 2) continue;
            }
            return null; // a piece went somewhere the setup doesn't use
        }
    }

    const missing: string[] = [];
    for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
            const t = target[r][f];
            if (!t || t.color !== side) continue;
            const start = START_BOARD[r][f];
            if (start && start.type === t.type && start.color === side) continue; // stays home
            const c = current[r][f];
            if (c && c.type === t.type && c.color === side) continue; // already there
            if (t.type === 'k' && (sqName(r, f) === 'g1' || sqName(r, f) === 'g8')) missing.push('O-O');
            else if (t.type === 'k' && (sqName(r, f) === 'c1' || sqName(r, f) === 'c8')) missing.push('O-O-O');
            else if (t.type === 'r' && ['f1', 'f8', 'd1', 'd8'].includes(sqName(r, f))) continue; // comes with castling
            else missing.push(PIECE_LETTER[t.type] + sqName(r, f));
        }
    }
    return missing;
};

/**
 * @param history SAN moves played so far
 * @param fen current position
 * @param pastKeys position keys of every position reached in the game (incl. current)
 */
export const exploreOpenings = (db: OpeningsDb, history: string[], fen: string, pastKeys: Set<string>): ExplorerResult => {
    const h = history.length;
    const currentKey = positionKey(fen);

    // Main openings: still possible / already reached (with transpositions)
    const main: MainOpeningState[] = [];
    for (const op of db.main) {
        const n = op.moves.length;
        let state: MainOpeningState | null = null;
        if (isPrefix(op.moves, history)) {
            state = { opening: op, status: 'reached', progress: n, transposed: false };
        } else if (isPrefix(history, op.moves)) {
            state = { opening: op, status: h === n ? 'reached' : 'possible', progress: h, transposed: false };
        } else if (pastKeys.has(op.keys[n])) {
            state = { opening: op, status: 'reached', progress: n, transposed: true };
        } else {
            const j = op.keys.lastIndexOf(currentKey);
            if (j > 0) state = { opening: op, status: j === n ? 'reached' : 'possible', progress: j, transposed: true };
        }
        if (!state) {
            const missing = setupMissing(new Chess(fen).board(), new Chess(op.finalFen).board(), op.owner);
            if (missing && missing.length) {
                main.push({ opening: op, status: 'setup', progress: 0, transposed: false, missing });
            }
            continue;
        }
        if (state.status === 'possible') {
            state.nextSan = op.moves[state.progress];
            state.nextBy = state.progress % 2 === 0 ? 'w' : 'b';
            state.nextUci = sanToUci(fen, state.nextSan);
            if (!state.nextUci) continue; // not playable from here
        }
        main.push(state);
    }

    // Full database: deepest named line and book continuations
    let current: OpeningLine | undefined;
    const book = new Map<string, BookMove & { depth: number }>();
    let anyContinuation = false;
    for (const line of db.lines) {
        if (line.moves.length <= h) {
            if (isPrefix(line.moves, history) && (!current || line.moves.length >= current.moves.length)) current = line;
        } else if (isPrefix(history, line.moves)) {
            anyContinuation = true;
            const san = line.moves[h];
            const existing = book.get(san);
            // Prefer the name of the line that ends exactly with this move, else the shortest one.
            if (!existing) {
                book.set(san, { san, name: line.name, lines: 1, depth: line.moves.length });
            } else {
                existing.lines++;
                if (line.moves.length < existing.depth) {
                    existing.name = line.name;
                    existing.depth = line.moves.length;
                }
            }
        }
    }

    const bookMoves = [...book.values()]
        .sort((a, b) => b.lines - a.lines)
        .map(({ san, name, lines }) => ({ san, name, lines, uci: sanToUci(fen, san) }));

    return {
        current,
        outOfBook: h > 0 && !anyContinuation,
        main,
        book: bookMoves,
    };
};

/** Family name: "Sicilian Defense: Najdorf Variation" → "Sicilian Defense". */
export const openingFamily = (name: string) => name.split(':')[0];

/**
 * Most common continuation from a move sequence: walks the database choosing,
 * at each step, the move followed by the largest number of known lines.
 * Used to show a whole opening line (not just its first move) as an animation.
 */
export const mainLineFrom = (db: OpeningsDb, prefix: string[], maxExtra = 8): { moves: string[]; name?: string } => {
    const line = [...prefix];
    let name: string | undefined;
    for (let step = 0; step < maxExtra; step++) {
        const counts = new Map<string, number>();
        for (const l of db.lines) {
            if (l.moves.length > line.length && isPrefix(line, l.moves)) {
                const next = l.moves[line.length];
                counts.set(next, (counts.get(next) || 0) + 1);
            }
            if (l.moves.length === line.length && isPrefix(l.moves, line)) name = l.name;
        }
        if (!counts.size) break;
        const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
        line.push(best);
    }
    const exact = db.lines.filter(l => l.moves.length <= line.length && isPrefix(l.moves, line)).sort((a, b) => b.moves.length - a.moves.length)[0];
    return { moves: line, name: exact?.name ?? name };
};
