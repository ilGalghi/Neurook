import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Divider, Icon, ListItem, Switch } from '@/components/m3';
import { createBackup, saveBackupFile } from '@/lib/backup';
import { localStore } from '@/lib/storage';
import { notify } from '@/lib/notify';
import { useBackupImport } from './useBackupImport';

/** Settings → Data: export / import a backup file. */
export const BackupSettings = () => {
    const { t } = useTranslation();
    const [exportOpen, setExportOpen] = useState(false);
    const [includeKey, setIncludeKey] = useState(false);
    const [busy, setBusy] = useState(false);
    const backupImport = useBackupImport();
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
                onClick={backupImport.pick}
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

            {backupImport.dialog}
        </>
    );
};
