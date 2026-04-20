export interface HintStrengthLevel {
    value: number;
    labelKey: string;
    descKey: string;
    recommendedForKey: string;
    /** ELO cap (null = no limit, max strength) */
    elo: number | null;
    /** Stockfish Skill Level 0-20 */
    skillLevel: number;
    /** Search depth — higher = stronger but slower */
    depth: number;
}

export const HINT_STRENGTH_LEVELS: HintStrengthLevel[] = [
    {
        value: 0,
        labelKey: 'hintLevelAutoLabel',
        descKey: 'hintLevelAutoDesc',
        recommendedForKey: 'hintLevelAutoRec',
        elo: null,
        skillLevel: 20,
        depth: 15,
    },
    {
        value: 1,
        labelKey: 'hintLevelBeginnerLabel',
        descKey: 'hintLevelBeginnerDesc',
        recommendedForKey: 'hintLevelBeginnerRec',
        elo: 800,
        skillLevel: 5,
        depth: 8,
    },
    {
        value: 2,
        labelKey: 'hintLevelIntermediateLabel',
        descKey: 'hintLevelIntermediateDesc',
        recommendedForKey: 'hintLevelIntermediateRec',
        elo: 1200,
        skillLevel: 10,
        depth: 11,
    },
    {
        value: 3,
        labelKey: 'hintLevelAdvancedLabel',
        descKey: 'hintLevelAdvancedDesc',
        recommendedForKey: 'hintLevelAdvancedRec',
        elo: 1800,
        skillLevel: 15,
        depth: 14,
    },
    {
        value: 4,
        labelKey: 'hintLevelExpertLabel',
        descKey: 'hintLevelExpertDesc',
        recommendedForKey: 'hintLevelExpertRec',
        elo: 2300,
        skillLevel: 18,
        depth: 17,
    },
    {
        value: 5,
        labelKey: 'hintLevelMaxLabel',
        descKey: 'hintLevelMaxDesc',
        recommendedForKey: 'hintLevelMaxRec',
        elo: null,
        skillLevel: 20,
        depth: 20,
    },
];

export const DEFAULT_HINT_STRENGTH = 5;

export const getHintStrengthLevel = (value: number): HintStrengthLevel =>
    HINT_STRENGTH_LEVELS.find(l => l.value === value) ?? HINT_STRENGTH_LEVELS[HINT_STRENGTH_LEVELS.length - 1];
