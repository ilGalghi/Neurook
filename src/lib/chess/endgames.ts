/**
 * Deterministic endgame guide.
 *
 * Classifies the current position by material and lists the key theoretical
 * endgames that are still reachable with the pieces left on the board
 * (captures only remove material; promotions are ignored).
 */

export interface Material {
    q: number;
    r: number;
    /** Bishops on light / dark squares. */
    bl: number;
    bd: number;
    n: number;
    p: number;
}

const bishops = (m: Material) => m.bl + m.bd;
const minors = (m: Material) => bishops(m) + m.n;
const pieces = (m: Material) => m.q + m.r + minors(m);

/** Material of each side, read from a FEN. */
export const materialFromFen = (fen: string): { w: Material; b: Material } => {
    const empty = (): Material => ({ q: 0, r: 0, bl: 0, bd: 0, n: 0, p: 0 });
    const res = { w: empty(), b: empty() };
    const rows = fen.split(' ')[0].split('/');
    rows.forEach((row, r) => {
        let file = 0;
        for (const ch of row) {
            if (/\d/.test(ch)) { file += Number(ch); continue; }
            const side = ch === ch.toUpperCase() ? res.w : res.b;
            const type = ch.toLowerCase();
            // a8 (r=0,file=0) is a light square → (r + file) even = light
            if (type === 'b') { if ((r + file) % 2 === 0) side.bl++; else side.bd++; }
            else if (type === 'q') side.q++;
            else if (type === 'r') side.r++;
            else if (type === 'n') side.n++;
            else if (type === 'p') side.p++;
            file++;
        }
    });
    return res;
};

/** Who the endgame favours, from the perspective of the "strong" side. */
export type EndgameKind = 'win' | 'draw' | 'balanced';

export interface EndgameDef {
    id: string;
    kind: EndgameKind;
    /** Exact material match for (strong side, other side). */
    isCurrent: (s: Material, o: Material) => boolean;
    /** Material still sufficient to reach this endgame. */
    reachable: (s: Material, o: Material) => boolean;
    /** true when the definition is the same for both sides (listed once). */
    symmetric?: boolean;
}

const only = (m: Material, pred: Partial<Record<keyof Material | 'b', number>>) => {
    const want = { q: 0, r: 0, n: 0, p: 0, b: 0, ...pred };
    return m.q === want.q && m.r === want.r && m.n === want.n && m.p === want.p && bishops(m) === want.b;
};
const bare = (m: Material) => pieces(m) === 0 && m.p === 0;

export const ENDGAMES: EndgameDef[] = [
    {
        id: 'kq_k', kind: 'win',
        isCurrent: (s, o) => only(s, { q: 1 }) && bare(o),
        reachable: (s) => s.q >= 1,
    },
    {
        id: 'kr_k', kind: 'win',
        isCurrent: (s, o) => only(s, { r: 1 }) && bare(o),
        reachable: (s) => s.r >= 1,
    },
    {
        id: 'kbb_k', kind: 'win',
        isCurrent: (s, o) => only(s, { b: 2 }) && s.bl === 1 && s.bd === 1 && bare(o),
        reachable: (s) => s.bl >= 1 && s.bd >= 1,
    },
    {
        id: 'kbn_k', kind: 'win',
        isCurrent: (s, o) => only(s, { b: 1, n: 1 }) && bare(o),
        reachable: (s) => bishops(s) >= 1 && s.n >= 1,
    },
    {
        id: 'kp_k', kind: 'win',
        isCurrent: (s, o) => only(s, { p: 1 }) && bare(o),
        reachable: (s) => s.p >= 1,
    },
    {
        id: 'kq_kr', kind: 'win',
        isCurrent: (s, o) => only(s, { q: 1 }) && only(o, { r: 1 }),
        reachable: (s, o) => s.q >= 1 && o.r >= 1,
    },
    {
        id: 'kq_kp', kind: 'win',
        isCurrent: (s, o) => only(s, { q: 1 }) && only(o, { p: 1 }),
        reachable: (s, o) => s.q >= 1 && o.p >= 1,
    },
    {
        id: 'kr_kminor', kind: 'draw',
        isCurrent: (s, o) => only(s, { r: 1 }) && pieces(o) === 1 && minors(o) === 1 && o.p === 0,
        reachable: (s, o) => s.r >= 1 && minors(o) >= 1,
    },
    {
        id: 'insufficient', kind: 'draw',
        isCurrent: (s, o) => s.p === 0 && s.q === 0 && s.r === 0 && minors(s) === 1 && bare(o),
        reachable: (s) => minors(s) >= 1,
    },
    {
        id: 'pawns', kind: 'balanced', symmetric: true,
        isCurrent: (s, o) => pieces(s) === 0 && pieces(o) === 0 && s.p >= 1 && o.p >= 1,
        reachable: (s, o) => s.p >= 1 && o.p >= 1,
    },
    {
        id: 'rooks', kind: 'balanced', symmetric: true,
        isCurrent: (s, o) => only(s, { r: 1, p: s.p }) && only(o, { r: 1, p: o.p }) && s.p + o.p > 0,
        reachable: (s, o) => s.r >= 1 && o.r >= 1 && s.p + o.p > 0,
    },
    {
        id: 'queens', kind: 'balanced', symmetric: true,
        isCurrent: (s, o) => only(s, { q: 1, p: s.p }) && only(o, { q: 1, p: o.p }) && s.p + o.p > 0,
        reachable: (s, o) => s.q >= 1 && o.q >= 1 && s.p + o.p > 0,
    },
    {
        id: 'knights', kind: 'balanced', symmetric: true,
        isCurrent: (s, o) => only(s, { n: 1, p: s.p }) && only(o, { n: 1, p: o.p }) && s.p + o.p > 0,
        reachable: (s, o) => s.n >= 1 && o.n >= 1 && s.p + o.p > 0,
    },
    {
        id: 'opposite_bishops', kind: 'draw', symmetric: true,
        isCurrent: (s, o) => only(s, { b: 1, p: s.p }) && only(o, { b: 1, p: o.p }) && s.bl !== o.bl,
        reachable: (s, o) => (s.bl >= 1 && o.bd >= 1) || (s.bd >= 1 && o.bl >= 1),
    },
    {
        id: 'same_bishops', kind: 'balanced', symmetric: true,
        isCurrent: (s, o) => only(s, { b: 1, p: s.p }) && only(o, { b: 1, p: o.p }) && s.bl === o.bl && s.p + o.p > 0,
        reachable: (s, o) => (s.bl >= 1 && o.bl >= 1) || (s.bd >= 1 && o.bd >= 1),
    },
    {
        id: 'bishop_vs_knight', kind: 'balanced',
        isCurrent: (s, o) => only(s, { b: 1, p: s.p }) && only(o, { n: 1, p: o.p }) && s.p + o.p > 0,
        reachable: (s, o) => bishops(s) >= 1 && o.n >= 1,
    },
];

export interface EndgameEntry {
    def: EndgameDef;
    /** 'me' when the player is the strong side, 'opp' when it's the opponent, 'both' for symmetric types. */
    side: 'me' | 'opp' | 'both';
}

export interface EndgameReport {
    current: EndgameEntry[];
    reachable: EndgameEntry[];
    /** True once few pieces are left (the endgame phase has started). */
    isEndgamePhase: boolean;
}

export const analyzeEndgames = (fen: string, playerColor: 'w' | 'b'): EndgameReport => {
    const mat = materialFromFen(fen);
    const me = mat[playerColor];
    const opp = mat[playerColor === 'w' ? 'b' : 'w'];
    const current: EndgameEntry[] = [];
    const reachable: EndgameEntry[] = [];

    for (const def of ENDGAMES) {
        if (def.symmetric) {
            const entry: EndgameEntry = { def, side: 'both' };
            if (def.isCurrent(me, opp) || def.isCurrent(opp, me)) current.push(entry);
            else if (def.reachable(me, opp) || def.reachable(opp, me)) reachable.push(entry);
            continue;
        }
        for (const [side, s, o] of [['me', me, opp], ['opp', opp, me]] as const) {
            const entry: EndgameEntry = { def, side };
            if (def.isCurrent(s, o)) current.push(entry);
            else if (def.reachable(s, o)) reachable.push(entry);
        }
    }

    const nonPawnTotal = pieces(me) + pieces(opp);
    const isEndgamePhase = (me.q + opp.q === 0 && nonPawnTotal <= 6) || nonPawnTotal <= 4;
    return { current, reachable, isEndgamePhase };
};
