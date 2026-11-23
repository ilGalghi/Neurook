/**
 * Backup file: every DATA_KEYS value as stored (raw strings), so a restore puts back
 * exactly what the app had. The Gemini API key is only included on request.
 */
import { DATA_KEYS, SECRET_KEYS, flushStorage, localStore } from '@/lib/storage';
import { NeurookNative, hasNative } from '@/lib/native';
import { APP_VERSION } from '@/lib/contact';

const APP = 'neurook';
const FORMAT = 1;

export interface BackupFile {
    app: typeof APP;
    format: number;
    appVersion: string;
    createdAt: number;
    data: Record<string, string>;
}

export interface BackupSummary {
    createdAt: number;
    appVersion: string;
    playerName?: string;
    gamesPlayed: number;
    savedGames: number;
    hasApiKey: boolean;
}

export class BackupError extends Error {
    code: 'invalid' | 'newer' | 'empty';
    constructor(code: 'invalid' | 'newer' | 'empty') {
        super(code);
        this.code = code;
    }
}

export const createBackup = ({ includeApiKey }: { includeApiKey: boolean }): string => {
    const data: Record<string, string> = {};
    for (const key of DATA_KEYS) {
        if (!includeApiKey && SECRET_KEYS.includes(key)) continue;
        const value = localStore.getItem(key);
        if (value !== null) data[key] = value;
    }
    const file: BackupFile = { app: APP, format: FORMAT, appVersion: APP_VERSION, createdAt: Date.now(), data };
    return JSON.stringify(file);
};

const parseJson = <T,>(raw: string | undefined): T | null => {
    if (!raw) return null;
    try { return JSON.parse(raw) as T; } catch { return null; }
};

/** Validates a backup file and describes what it contains (shown before restoring). */
export const readBackup = (text: string): { file: BackupFile; summary: BackupSummary } => {
    const file = parseJson<BackupFile>(text.replace(/^\uFEFF/, ''));
    if (!file || file.app !== APP || typeof file.data !== 'object' || file.data === null) throw new BackupError('invalid');
    if (typeof file.format !== 'number' || file.format > FORMAT) throw new BackupError('newer');
    // Only known keys with string values are restored
    const data: Record<string, string> = {};
    for (const key of DATA_KEYS) {
        if (typeof file.data[key] === 'string') data[key] = file.data[key];
    }
    if (!Object.keys(data).length) throw new BackupError('empty');
    const stats = parseJson<{ playerName?: string; gamesPlayed?: number }>(data.caissa_player_stats);
    const sessions = parseJson<unknown[]>(data.caissa_game_sessions);
    return {
        file: { ...file, data },
        summary: {
            createdAt: Number(file.createdAt) || 0,
            appVersion: String(file.appVersion ?? ''),
            playerName: stats?.playerName,
            gamesPlayed: stats?.gamesPlayed ?? 0,
            savedGames: Array.isArray(sessions) ? sessions.length : 0,
            hasApiKey: SECRET_KEYS.some(k => k in data),
        },
    };
};

/**
 * Replaces the app data with the backup, then reloads the app so every screen
 * reads it again. The current API key is kept when the backup has none.
 */
export const restoreBackup = async (file: BackupFile): Promise<void> => {
    for (const key of DATA_KEYS) {
        const value = file.data[key];
        if (value !== undefined) localStore.setItem(key, value);
        else if (!SECRET_KEYS.includes(key)) localStore.removeItem(key);
    }
    await flushStorage();
    window.location.reload();
};

export const backupFilename = () => `neurook-backup-${new Date().toISOString().slice(0, 10)}.json`;

/** Saves the backup: system "save as" picker on Android, a download elsewhere. */
export const saveBackupFile = async (json: string, filename = backupFilename()): Promise<boolean> => {
    if (hasNative()) {
        const { saved } = await NeurookNative.saveTextFile({ filename, mimeType: 'application/json', data: json });
        return saved;
    }
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
};

/** Lets the user pick a backup file and returns its text (null if cancelled). */
export const pickBackupFile = async (): Promise<string | null> => {
    if (hasNative()) {
        const r = await NeurookNative.openTextFile();
        return r.cancelled ? null : r.data ?? null;
    }
    return new Promise(resolve => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = () => {
            const file = input.files?.[0];
            if (!file) return resolve(null);
            file.text().then(resolve, () => resolve(null));
        };
        input.addEventListener('cancel', () => resolve(null));
        input.click();
    });
};
