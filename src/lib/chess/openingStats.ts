import type { GameHistoryEntry } from '@/hooks/usePlayerStats';
import { openingFamily } from './openingExplorer';

export interface OpeningStat {
    /** Opening family (canonical English name, e.g. "Sicilian Defense"). */
    family: string;
    games: number;
    wins: number;
    draws: number;
    losses: number;
    winRate: number;
    /** Average accuracy over games with an accuracy value. */
    accuracy: number;
    /** Colors played in this opening. */
    colors: ('w' | 'b')[];
}

/** Win rate and accuracy per opening family, most played first. */
export const computeOpeningStats = (history: GameHistoryEntry[] | undefined): OpeningStat[] => {
    const map = new Map<string, OpeningStat & { accSum: number; accN: number }>();
    for (const g of history ?? []) {
        if (!g.opening) continue;
        const family = openingFamily(g.opening);
        const s = map.get(family) ?? { family, games: 0, wins: 0, draws: 0, losses: 0, winRate: 0, accuracy: 0, colors: [], accSum: 0, accN: 0 };
        s.games++;
        if (g.result === 'win') s.wins++; else if (g.result === 'loss') s.losses++; else s.draws++;
        if (g.accuracy > 0) { s.accSum += g.accuracy; s.accN++; }
        if (!s.colors.includes(g.playerColor)) s.colors.push(g.playerColor);
        map.set(family, s);
    }
    return [...map.values()]
        .map(({ accSum, accN, ...s }) => ({
            ...s,
            winRate: Math.round(((s.wins + s.draws / 2) / s.games) * 100),
            accuracy: accN ? Math.round(accSum / accN) : 0,
        }))
        .sort((a, b) => b.games - a.games || b.winRate - a.winRate);
};
