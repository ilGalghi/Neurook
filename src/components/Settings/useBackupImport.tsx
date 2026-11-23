import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Icon, TextField } from '@/components/m3';
import { BackupError, decryptSecrets, pickBackupFile, readBackup, restoreBackup, type BackupFile, type BackupSummary } from '@/lib/backup';
import { notify } from '@/lib/notify';

/**
 * Import flow shared by Settings and onboarding: pick a file, show what it
 * contains, then restore it (the app reloads). `fresh`: nothing to overwrite yet
 * (first launch), so the "replaces your data" warning is not shown.
 */
export const useBackupImport = ({ fresh = false }: { fresh?: boolean } = {}) => {
    const { t, i18n } = useTranslation();
    const [busy, setBusy] = useState(false);
    const [pending, setPending] = useState<{ file: BackupFile; summary: BackupSummary } | null>(null);
    const [password, setPassword] = useState('');
    const [wrongPassword, setWrongPassword] = useState(false);

    const pick = async () => {
        try {
            const text = await pickBackupFile();
            if (text === null) return;
            setPassword('');
            setWrongPassword(false);
            setPending(readBackup(text));
        } catch (e) {
            const code = e instanceof BackupError ? e.code : 'invalid';
            notify(t(code === 'newer' ? 'backupNewer' : 'backupInvalid'), 'error');
        }
    };

    const restore = async () => {
        if (!pending) return;
        setBusy(true);
        try {
            // The API key is encrypted with the backup password; empty = restore without it
            const { secrets } = pending.file;
            const decrypted = secrets && password ? await decryptSecrets(secrets, password) : {};
            await restoreBackup(pending.file, decrypted); // reloads the app
        } catch (e) {
            if (e instanceof BackupError && e.code === 'password') {
                setWrongPassword(true);
                setBusy(false);
                return;
            }
            console.error('Backup restore failed:', e);
            notify(t('backupImportError'), 'error');
            setBusy(false);
        }
    };

    const s = pending?.summary;
    const dialog = (
        <Dialog
            open={!!pending}
            onClose={() => !busy && setPending(null)}
            icon="settings_backup_restore"
            headline={t('backupRestoreTitle')}
            className="max-w-[440px]"
            actions={
                <>
                    <Button variant="text" onClick={() => setPending(null)} disabled={busy}>{t('cancel')}</Button>
                    <Button variant={fresh ? 'text' : 'danger'} onClick={restore} loading={busy}>{t('backupRestoreAction')}</Button>
                </>
            }
        >
            {s && (
                <div className="flex flex-col gap-3 text-body-medium text-on-surface-variant">
                    <ul className="flex flex-col gap-1 rounded-lg bg-surface-container-highest p-3 text-on-surface">
                        {s.createdAt > 0 && (
                            <li>{t('backupCreatedAt', { date: new Date(s.createdAt).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) })}</li>
                        )}
                        {s.playerName && <li>{t('backupPlayer', { name: s.playerName })}</li>}
                        <li>{t('backupGames', { count: s.gamesPlayed })}</li>
                        <li>{t('backupSavedGames', { count: s.savedGames })}</li>
                        {s.hasApiKey && <li>{t('backupHasKey')}</li>}
                    </ul>
                    {s.hasApiKey && (
                        <TextField
                            label={t('backupKeyPassword')}
                            leadingIcon="key"
                            type="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => { setPassword(e.target.value); setWrongPassword(false); }}
                            onKeyDown={(e) => { if (e.key === 'Enter') restore(); }}
                            error={wrongPassword}
                            supportingText={wrongPassword ? t('backupWrongPassword') : t('backupKeyPasswordHint')}
                            data-restore-password
                        />
                    )}
                    {!fresh && (
                        <p className="flex items-start gap-2 text-error">
                            <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
                            {t('backupRestoreWarning')}
                        </p>
                    )}
                </div>
            )}
        </Dialog>
    );

    return { pick, dialog };
};
