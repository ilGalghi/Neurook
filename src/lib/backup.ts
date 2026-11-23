/**
 * Backup file: every DATA_KEYS value as stored (raw strings), so a restore puts back
 * exactly what the app had. The Gemini API key is only included on request, and then
 * only encrypted with a password chosen by the user (AES-128-GCM, key derived with
 * PBKDF2-SHA256): games and settings stay readable, the key doesn't.
 */
import { DATA_KEYS, SECRET_KEYS, flushStorage, localStore } from '@/lib/storage';
import { NeurookNative, hasNative } from '@/lib/native';
import { APP_VERSION } from '@/lib/contact';

const APP = 'neurook';
const FORMAT = 1;

/** SECRET_KEYS values, as JSON, encrypted with the backup password. */
export interface EncryptedSecrets {
    alg: 'AES-GCM';
    kdf: 'PBKDF2-SHA256';
    iterations: number;
    salt: string; // base64
    iv: string; // base64
    data: string; // base64 ciphertext + tag
}

export interface BackupFile {
    app: typeof APP;
    format: number;
    appVersion: string;
    createdAt: number;
    data: Record<string, string>;
    secrets?: EncryptedSecrets;
}

export interface BackupSummary {
    createdAt: number;
    appVersion: string;
    playerName?: string;
    gamesPlayed: number;
    savedGames: number;
    hasApiKey: boolean;
}

type BackupErrorCode = 'invalid' | 'newer' | 'empty' | 'password';

export class BackupError extends Error {
    code: BackupErrorCode;
    constructor(code: BackupErrorCode) {
        super(code);
        this.code = code;
    }
}

const parseJson = <T,>(raw: string | undefined): T | null => {
    if (!raw) return null;
    try { return JSON.parse(raw) as T; } catch { return null; }
};

/* ── Encryption of the secrets ───────────────────────────────────────────── */

const ITERATIONS = 300_000; // PBKDF2-SHA256; stored in the file, so it can change without breaking old backups
/** Upper bound for iterations read from a file, so a crafted file can't freeze the app. */
const MAX_ITERATIONS = 5_000_000;

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

const deriveKey = async (password: string, salt: Uint8Array, iterations: number) => {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
        base,
        { name: 'AES-GCM', length: 128 },
        false,
        ['encrypt', 'decrypt'],
    );
};

const encryptSecrets = async (secrets: Record<string, string>, password: string): Promise<EncryptedSecrets> => {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt, ITERATIONS);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(secrets)));
    return { alg: 'AES-GCM', kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: toB64(salt), iv: toB64(iv), data: toB64(new Uint8Array(cipher)) };
};

/** Decrypts the backup's secrets; throws BackupError('password') on a wrong password. */
export const decryptSecrets = async (enc: EncryptedSecrets, password: string): Promise<Record<string, string>> => {
    let plain: ArrayBuffer;
    try {
        const key = await deriveKey(password, fromB64(enc.salt), enc.iterations);
        plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(enc.iv) as BufferSource }, key, fromB64(enc.data) as BufferSource);
    } catch {
        throw new BackupError('password'); // GCM authentication fails on a wrong password
    }
    const parsed = parseJson<Record<string, unknown>>(new TextDecoder().decode(plain)) ?? {};
    const secrets: Record<string, string> = {};
    for (const key of SECRET_KEYS) {
        if (typeof parsed[key] === 'string') secrets[key] = parsed[key];
    }
    return secrets;
};

/* ── Create / read / restore ─────────────────────────────────────────────── */

/** Builds the backup JSON. With `password`, the API key is included, encrypted with it. */
export const createBackup = async ({ password }: { password?: string } = {}): Promise<string> => {
    const data: Record<string, string> = {};
    const secrets: Record<string, string> = {};
    for (const key of DATA_KEYS) {
        const value = localStore.getItem(key);
        if (value === null) continue;
        if (SECRET_KEYS.includes(key)) secrets[key] = value;
        else data[key] = value;
    }
    const file: BackupFile = { app: APP, format: FORMAT, appVersion: APP_VERSION, createdAt: Date.now(), data };
    if (password && Object.keys(secrets).length) file.secrets = await encryptSecrets(secrets, password);
    return JSON.stringify(file);
};

/** Validates a backup file and describes what it contains (shown before restoring). */
export const readBackup = (text: string): { file: BackupFile; summary: BackupSummary } => {
    const file = parseJson<BackupFile>(text.replace(/^\uFEFF/, ''));
    if (!file || file.app !== APP || typeof file.data !== 'object' || file.data === null) throw new BackupError('invalid');
    if (typeof file.format !== 'number' || file.format > FORMAT) throw new BackupError('newer');
    // Only known keys with string values are restored; secrets only come from `secrets`
    const data: Record<string, string> = {};
    for (const key of DATA_KEYS) {
        if (!SECRET_KEYS.includes(key) && typeof file.data[key] === 'string') data[key] = file.data[key];
    }
    const enc = file.secrets;
    const secrets = enc && typeof enc.salt === 'string' && typeof enc.iv === 'string' && typeof enc.data === 'string'
        && Number.isInteger(enc.iterations) && enc.iterations > 0 && enc.iterations <= MAX_ITERATIONS ? enc : undefined;
    if (!Object.keys(data).length) throw new BackupError('empty');
    const stats = parseJson<{ playerName?: string; gamesPlayed?: number }>(data.caissa_player_stats);
    const sessions = parseJson<unknown[]>(data.caissa_game_sessions);
    return {
        file: { ...file, data, secrets },
        summary: {
            createdAt: Number(file.createdAt) || 0,
            appVersion: String(file.appVersion ?? ''),
            playerName: stats?.playerName,
            gamesPlayed: stats?.gamesPlayed ?? 0,
            savedGames: Array.isArray(sessions) ? sessions.length : 0,
            hasApiKey: !!secrets,
        },
    };
};

/**
 * Replaces the app data with the backup, then reloads the app so every screen
 * reads it again. `secrets` (decrypted from the file) replace the API key; without
 * them the current key is kept.
 */
export const restoreBackup = async (file: BackupFile, secrets: Record<string, string> = {}): Promise<void> => {
    for (const key of DATA_KEYS) {
        const value = SECRET_KEYS.includes(key) ? secrets[key] : file.data[key];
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
