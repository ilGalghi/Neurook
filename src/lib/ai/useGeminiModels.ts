import { useCallback, useEffect, useState } from 'react';
import { AiError, geminiService, getCachedModels, type GeminiModelOption } from './gemini';

/**
 * Live list of Gemini models available to an API key (falls back to stable
 * "-latest" aliases). Refreshed automatically when the key changes.
 */
export const useGeminiModels = (apiKey: string) => {
    const [models, setModels] = useState<GeminiModelOption[]>(getCachedModels);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<AiError | null>(null);

    const refresh = useCallback(async (key = apiKey) => {
        if (!key.trim()) return;
        setLoading(true);
        setError(null);
        try {
            setModels(await geminiService.listModels(key.trim()));
        } catch (e) {
            setError(e instanceof AiError ? e : new AiError('unknown'));
        } finally {
            setLoading(false);
        }
    }, [apiKey]);

    useEffect(() => {
        if (!apiKey.trim()) return;
        const timer = setTimeout(() => refresh(apiKey), 600);
        return () => clearTimeout(timer);
    }, [apiKey, refresh]);

    return { models, loading, error, refresh };
};
