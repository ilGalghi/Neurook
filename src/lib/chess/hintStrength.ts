export interface HintStrengthLevel {
    value: number;
    label: string;
    description: string;
    recommendedFor: string;
    /** ELO cap (null = no limit, max strength) */
    elo: number | null;
    /** Stockfish Skill Level 0-20 */
    skillLevel: number;
    /** Search depth — higher = stronger but slower */
    depth: number;
}

/**
 * Predefined hint/suggestion strength levels.
 * value=0 is "Auto": mirrors the current opponent difficulty.
 */
export const HINT_STRENGTH_LEVELS: HintStrengthLevel[] = [
    {
        value: 0,
        label: 'Auto',
        description: 'Il suggerimento segue automaticamente il livello dell\'avversario',
        recommendedFor: 'Per tutti i livelli — si adatta da solo',
        elo: null,
        skillLevel: 20,
        depth: 15,
    },
    {
        value: 1,
        label: 'Principiante',
        description: 'Analisi rapida a bassa profondità (~800 ELO) — risposta immediata',
        recommendedFor: 'Consigliato per Stockfish Lv 1–3 (≈800–1000 ELO)',
        elo: 800,
        skillLevel: 5,
        depth: 8,
    },
    {
        value: 2,
        label: 'Intermedio',
        description: 'Analisi bilanciata (~1200 ELO) — qualche secondo',
        recommendedFor: 'Consigliato per Stockfish Lv 4–8 (≈1000–1400 ELO)',
        elo: 1200,
        skillLevel: 10,
        depth: 11,
    },
    {
        value: 3,
        label: 'Avanzato',
        description: 'Analisi solida (~1800 ELO) — 3–5 secondi',
        recommendedFor: 'Consigliato per Stockfish Lv 9–14 (≈1400–1900 ELO)',
        elo: 1800,
        skillLevel: 15,
        depth: 14,
    },
    {
        value: 4,
        label: 'Esperto',
        description: 'Analisi profonda (~2300 ELO) — 5–10 secondi',
        recommendedFor: 'Consigliato per Stockfish Lv 15–22 (≈1900–2500 ELO)',
        elo: 2300,
        skillLevel: 18,
        depth: 17,
    },
    {
        value: 5,
        label: 'Massima',
        description: 'Forza completa, nessun limite — può richiedere 10+ secondi',
        recommendedFor: 'Consigliato per Stockfish Max Strength',
        elo: null,
        skillLevel: 20,
        depth: 20,
    },
];

export const DEFAULT_HINT_STRENGTH = 5;

export const getHintStrengthLevel = (value: number): HintStrengthLevel =>
    HINT_STRENGTH_LEVELS.find(l => l.value === value) ?? HINT_STRENGTH_LEVELS[HINT_STRENGTH_LEVELS.length - 1];
