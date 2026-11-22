import type { TFunction } from 'i18next';
import { AiError } from './gemini';

/** Localized, user-facing message for an AI failure. */
export const aiErrorMessage = (e: unknown, t: TFunction): string => {
    const code = e instanceof AiError ? e.code : 'unknown';
    return t(`aiError_${code}`);
};
