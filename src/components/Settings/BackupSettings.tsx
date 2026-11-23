import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Divider, Icon, ListItem, Switch } from '@/components/m3';
import {
    BackupError,
    createBackup,
    pickBackupFile,
    readBackup,
    restoreBackup,
    saveBackupFile,
    type BackupFile,
    type BackupSummary,
} from '@/lib/backup';
import { localStore } from '@/lib/storage';
import { notify } from '@/lib/notify';

/** Settings → Data: export / import a backup file. */
export const BackupSettings = () => {
    const { t, i18n } = useTranslation();
    const [exportOpen, setExportOpen] = useState(false);
    const [includeKey, setIncludeKey] = useState(false);
    const [busy, setBusy] = useState(false);
    const [pending, setPending] = useState<{ file: BackupFile; summary: BackupSummary } | null>(null);
    const hasKey = !!localStore.getItem('GEMINI_API_KEY');

    const doExport = async () => {
        setBusy(true);
        try {
            const saved = await saveBackupFile(createBackup({ includeApiKey: includeKey && hasKey }));
            if (saved) notify(t('backupExported'), 'success');
            setExportOpen(false);
        } catch (e) {
            console.error('Backup export failed:', e);
            notify(t('backupExportError'), 'error');
        } finally {
            setBusy(false);
        }
    };

    const doPick = async () => {
        try {
            const text = await pickBackupFile();
            if (text === null) return;
            setPending(readBackup(text));
        } catch (e) {
            const code = e instanceof BackupError ? e.code : 'invalid';
            notify(t(code === 'newer' ? 'backupNewer' : 'backupInvalid'), 'error');
        }
    };

    const doRestore = async () => {
        if (!pending) return;
        setBusy(true);
        try {
            await restoreBackup(pending.file); // reloads the app
        } catch (e) {
            console.error('Backup restore failed:', e);
            notify(t('backupImportError'), 'error');
            setBusy(false);
        }
    };

    const s = pending?.summary;

    return (
        <>
            <ListItem
                onClick={() => { setIncludeKey(false); setExportOpen(true); }}
                leadingIcon="file_save"
                headline={t('backupExport')}
                supporting={t('backupExportDesc')}
                multiline
            />
            <Divider />
            <ListItem
                onClick={doPick}
                leadingIcon="upload_file"
                headline={t('backupImport')}
                supporting={t('backupImportDesc')}
                multiline
            />

            <Dialog
                open={exportOpen}
                onClose={() => !busy && setExportOpen(false)}
                icon="file_save"
                headline={t('backupExport')}
                supportingText={t('backupExportDialog')}
                className="max-w-[440px]"
                actions={
                    <>
                        <Button variant="text" onClick={() => setExportOpen(false)} disabled={busy}>{t('cancel')}</Button>
                        <Button variant="text" onClick={doExport} loading={busy}>{t('backupExportAction')}</Button>
                    </>
                }
            >
                {hasKey && (
                    <div className="flex flex-col gap-2">
                        <label htmlFor="backup-include-key" className="flex cursor-pointer items-center gap-4 py-2">
                            <span className="flex-1 text-body-large text-on-surface">{t('backupIncludeKey')}</span>
                            <Switch id="backup-include-key" checked={includeKey} onCheckedChange={setIncludeKey} />
                        </label>
                        {includeKey && (
                            <p className="flex items-start gap-2 text-body-small text-warning">
                                <Icon name="warning" size={16} className="mt-0.5 shrink-0" />
                                {t('backupIncludeKeyWarning')}
                            </p>
                        )}
                    </div>
                )}
            </Dialog>

            <Dialog
                open={!!pending}
                onClose={() => !busy && setPending(null)}
                icon="settings_backup_restore"
                headline={t('backupRestoreTitle')}
                className="max-w-[440px]"
                actions={
                    <>
                        <Button variant="text" onClick={() => setPending(null)} disabled={busy}>{t('cancel')}</Button>
                        <Button variant="danger" onClick={doRestore} loading={busy}>{t('backupRestoreAction')}</Button>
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
                        <p className="flex items-start gap-2 text-error">
                            <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
                            {t('backupRestoreWarning')}
                        </p>
                    </div>
                )}
            </Dialog>
        </>
    );
};
