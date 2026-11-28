/**
 * Self-declared age.
 *
 * The AI features use the Gemini API, whose terms require users to be 18 or older and
 * forbid using it in apps directed to or likely to be used by minors. So the player
 * declares month and year of birth (onboarding, or a one-time dialog for existing
 * installs), and every AI feature is off until the declared age is 18+: the UI hides
 * it and GeminiService refuses to call the API. Everything else works at any age.
 *
 * Only month and year are kept, on the device. Within the birth month the birthday
 * is treated as not passed yet (conservative by at most one month).
 */
import { useSyncExternalStore } from 'react';
import { localStore } from '@/lib/storage';

/** localStorage key, value 'YYYY-MM'. Part of DATA_KEYS (mirrored, in backups). */
export const BIRTH_KEY = 'birth_month';
export const ADULT_AGE = 18;

export interface BirthMonth {
    year: number;
    /** 1–12 */
    month: number;
}

/** Partial value while the user is choosing (nothing is preselected). */
export interface BirthMonthDraft {
    year: number | null;
    month: number | null;
}

export const isCompleteDraft = (d: BirthMonthDraft): d is BirthMonth =>
    d.year !== null && d.month !== null;

const listeners = new Set<() => void>();

const parse = (raw: string | null): BirthMonth | null => {
    const m = raw?.match(/^(\d{4})-(\d{2})$/);
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]);
    return month >= 1 && month <= 12 ? { year, month } : null;
};

export const getBirthMonth = (): BirthMonth | null => parse(localStore.getItem(BIRTH_KEY));

/** Completed years; the birth month itself counts as "birthday not yet passed". */
export const ageFrom = ({ year, month }: BirthMonth, now = new Date()): number =>
    now.getFullYear() - year - (now.getMonth() + 1 > month ? 0 : 1);

export const hasDeclaredAge = (): boolean => getBirthMonth() !== null;

/** True only when a declared age is 18+: unknown counts as not allowed. */
export const isAiAllowed = (): boolean => {
    const b = getBirthMonth();
    return b !== null && ageFrom(b) >= ADULT_AGE;
};

export const setBirthMonth = ({ year, month }: BirthMonth): void => {
    localStore.setItem(BIRTH_KEY, `${year}-${String(month).padStart(2, '0')}`);
    listeners.forEach(l => l());
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};

/** Re-renders when the declared age changes. */
export const useAiAllowed = (): boolean => useSyncExternalStore(subscribe, isAiAllowed);
export const useAgeDeclared = (): boolean => useSyncExternalStore(subscribe, hasDeclaredAge);
/** Stored month of birth, kept in sync with changes made elsewhere (e.g. the age dialog). */
export const useBirthMonth = (): BirthMonth | null =>
    parse(useSyncExternalStore(subscribe, () => localStore.getItem(BIRTH_KEY)));
