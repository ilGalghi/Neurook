/**
 * Personal opening repertoire with spaced repetition (Leitner boxes).
 * A perfect review moves the opening to the next box (longer interval);
 * a review with mistakes sends it back to the first box, due again shortly.
 */
export interface RepertoireEntry {
    /** Canonical (English) name of a main opening, as in MAIN_OPENINGS. */
    name: string;
    /** Side that plays it: White openings or Black defences. */
    owner: 'w' | 'b';
    /** Leitner box, 0 = new / just failed. */
    box: number;
    /** Next review time (ms). */
    due: number;
    addedAt: number;
    reviews: number;
    lastReviewed?: number;
    lastPerfect?: boolean;
}

const DAY = 24 * 60 * 60 * 1000;
/** Interval after a perfect review, by the box reached. */
export const BOX_INTERVAL_DAYS = [1, 2, 4, 8, 16, 32];
export const MAX_BOX = BOX_INTERVAL_DAYS.length - 1;
/** After a review with mistakes the line comes back this soon. */
const RETRY_DELAY = 10 * 60 * 1000;

export const newEntry = (name: string, owner: 'w' | 'b', now = Date.now()): RepertoireEntry =>
    ({ name, owner, box: 0, due: now, addedAt: now, reviews: 0 });

export const reviewEntry = (e: RepertoireEntry, perfect: boolean, now = Date.now()): RepertoireEntry => {
    const box = perfect ? Math.min(MAX_BOX, e.reviews === 0 ? 0 : e.box + 1) : 0;
    return {
        ...e,
        box,
        due: perfect ? now + BOX_INTERVAL_DAYS[box] * DAY : now + RETRY_DELAY,
        reviews: e.reviews + 1,
        lastReviewed: now,
        lastPerfect: perfect,
    };
};

export const isDue = (e: RepertoireEntry, now = Date.now()) => e.due <= now;

export const dueEntries = (list: RepertoireEntry[] | undefined, now = Date.now()) =>
    (list ?? []).filter(e => isDue(e, now)).sort((a, b) => a.due - b.due);
