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
}

export interface OpeningsDb {
    lines: OpeningLine[];
    main: MainOpening[];
}

export type MainStatus = 'possible' | 'reached';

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
                return { eco, name, moves: sans, owner, keys };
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
        if (!state) continue;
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
