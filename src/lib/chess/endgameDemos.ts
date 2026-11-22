/**
 * Demo positions for the endgame guide. Lines were generated with Stockfish 18
 * (engine vs engine, depth 18) from typical starting positions; the others are
 * static example positions.
 */
export interface EndgameDemo {
    fen: string;
    moves: string[];
}

export const ENDGAME_DEMOS: Record<string, EndgameDemo> = {
    kq_k: { fen: '8/8/8/4k3/8/8/8/4K2Q w - - 0 1', moves: ['Qc6', 'Kd4', 'Ke2', 'Ke5', 'Ke3', 'Kf5', 'Qd6', 'Kg5', 'Qe6', 'Kh5', 'Kf4', 'Kh4', 'Qh6#'] },
    kr_k: { fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', moves: ['Ra6', 'Kd5', 'Ke2', 'Ke5', 'Ke3', 'Kd5', 'Kf4', 'Kc4', 'Ra5', 'Kd4', 'Kf3', 'Kc3', 'Kf4', 'Kd4', 'Rh5', 'Kd3', 'Rd5+', 'Kc4', 'Ke4', 'Kc3', 'Rd4', 'Kc2', 'Ke3', 'Kc3', 'Rf4', 'Kc2', 'Rc4+', 'Kb2', 'Kd3', 'Kb3', 'Rd4', 'Ka2', 'Kc2', 'Ka3', 'Rf4', 'Ka2', 'Ra4#'] },
    kbb_k: { fen: '8/8/3k4/8/8/8/8/2BBK3 w - - 0 1', moves: ['Kd2', 'Kc6', 'Bb3', 'Kd6', 'Ba3+', 'Kd7', 'Kc3', 'Kc6', 'Bb4', 'Kb5', 'Bd6', 'Kc6', 'Ba3', 'Kb5', 'Bc2', 'Kc6', 'Kd4', 'Kb5', 'Bb3', 'Kc6', 'Bc4', 'Kd7', 'Kd5', 'Kc7', 'Bb4', 'Kb6', 'Kd6', 'Kb7', 'Bc5', 'Kc8', 'Kc6', 'Kd8', 'Bf7', 'Kc8', 'Be7', 'Kb8', 'Kb6', 'Kc8', 'Be6+', 'Kb8', 'Bd6+', 'Ka8', 'Bd5#'] },
    kbn_k: { fen: 'k7/8/2K5/8/8/8/8/1B1N4 w - - 0 1', moves: ['Kc7', 'Ka7', 'Bd3', 'Ka8', 'Bf5', 'Ka7', 'Bc8', 'Ka8', 'Nc3', 'Ka7', 'Nb5+', 'Ka8', 'Bb7#'] },
    kp_k: { fen: '4k3/8/3K4/4P3/8/8/8/8 w - - 0 1', moves: ['Ke6', 'Kd8', 'Kf7', 'Kc7', 'e6', 'Kd6', 'e7', 'Ke5', 'e8=Q+'] },
    kq_kr: { fen: '3k4/3r4/3K4/8/8/8/8/7Q w - - 0 1', moves: ['Ke6', 'Re7+', 'Kf6', 'Ra7', 'Qd5+', 'Kc7', 'Qc5+', 'Kb8', 'Qb6+', 'Rb7', 'Qd8+', 'Ka7', 'Qa5+', 'Kb8', 'Ke6', 'Kc8', 'Qc5+', 'Rc7', 'Qd5', 'Kb8', 'Kd6', 'Rc8', 'Qb3+', 'Ka7', 'Kd7', 'Rb8', 'Qa3+', 'Kb6', 'Qd6+', 'Ka7'] },
    kq_kp: { fen: '8/8/8/8/8/K7/3pk3/6Q1 w - - 0 1', moves: ['Qg2+', 'Kd3', 'Qf1+', 'Kd4', 'Kb2', 'Kd5', 'Qd1', 'Ke6', 'Qxd2', 'Kf6', 'Qd5', 'Ke7', 'Kc2', 'Kf6', 'Qd6+', 'Kg7', 'Kd3', 'Kh8', 'Ke4', 'Kg7', 'Kf5', 'Kf7', 'Qc7+', 'Kg8', 'Kf6', 'Kh8', 'Qg7#'] },
    rooks: { fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', moves: ['Rd1+', 'Ke7', 'Rd4', 'Ke6', 'Kc7', 'Rf2', 'Rd6+', 'Kf7', 'b8=Q', 'Rg2', 'Qb3+', 'Kg7', 'Rd7+', 'Kf6', 'Qf3+', 'Ke6', 'Qxg2', 'Kf5', 'Re7', 'Kf6', 'Kd6', 'Kf5', 'Rf7#'] },
    kr_kminor: { fen: '8/8/4k3/8/3b4/8/8/2R1K3 w - - 0 1', moves: [] },
    insufficient: { fen: '8/8/4k3/8/3N4/8/8/4K3 w - - 0 1', moves: [] },
    pawns: { fen: '8/p4k2/1p6/8/8/1P6/P4K2/8 w - - 0 1', moves: [] },
    queens: { fen: '3q2k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1', moves: [] },
    knights: { fen: '6k1/5ppp/4n3/8/8/4N3/5PPP/6K1 w - - 0 1', moves: [] },
    opposite_bishops: { fen: '6k1/5ppp/8/3b4/8/8/3B1PPP/6K1 w - - 0 1', moves: [] },
    same_bishops: { fen: '6k1/5ppp/3b4/8/8/8/3B1PPP/6K1 w - - 0 1', moves: [] },
    bishop_vs_knight: { fen: '6k1/5ppp/4n3/8/8/8/3B1PPP/6K1 w - - 0 1', moves: [] },
};
