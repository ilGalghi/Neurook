import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Divider, Icon, IconButton, ListItem, Switch, TextField } from '@/components/m3';
import { createBackup, saveBackupFile } from '@/lib/backup';
import { localStore } from '@/lib/storage';
import { notify } from '@/lib/notify';
import { useBackupImport } from './useBackupImport';

/** Minimum length of the password that encrypts the API key in a backup. */
const MIN_PASSWORD = 6;

/** Settings → Data: export / import a backup file. */
export const BackupSettings = () => {
    const { t } = useTranslation();
    const [exportOpen, setExportOpen] = useState(false);
    const [includeKey, setIncludeKey] = useState(false);
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [busy, setBusy] = useState(false);
    const backupImport = useBackupImport();
    const hasKey = !!localStore.getItem('GEMINI_API_KEY');

    const doExport = async () => {
        setBusy(true);
        try {
            const saved = await saveBackupFile(await createBackup({ password: includeKey && hasKey ? password : undefined }));
            if (saved) notify(t('backupExported'), 'success');
            setExportOpen(false);
            setPassword('');
            setConfirm('');
        } catch (e) {
            console.error('Backup export failed:', e);
            notify(t('backupExportError'), 'error');
        } finally {
            setBusy(false);
        }
    };

    const withKey = includeKey && hasKey;
    const passwordShort = password.length > 0 && password.length < MIN_PASSWORD;
    const mismatch = confirm.length > 0 && confirm !== password;
    const canExport = !withKey || (password.length >= MIN_PASSWORD && confirm === password);

    return (
        <>
            <ListItem
                onClick={() => { setIncludeKey(false); setPassword(''); setConfirm(''); setExportOpen(true); }}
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
                        <Button variant="text" onClick={doExport} loading={busy} disabled={!canExport}>{t('backupExportAction')}</Button>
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
                            <div className="flex flex-col gap-3 animate-fade-in">
                                <TextField
                                    label={t('backupPassword')}
                                    leadingIcon="key"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    error={passwordShort}
                                    supportingText={t('backupPasswordShort', { count: MIN_PASSWORD })}
                                    trailing={
                                        <IconButton
                                            icon={showPassword ? 'visibility_off' : 'visibility'}
                                            label={t(showPassword ? 'hidePassword' : 'showPassword')}
                                            onClick={() => setShowPassword(v => !v)}
                                        />
                                    }
                                    data-backup-password
                                />
                                <TextField
                                    label={t('backupPasswordConfirm')}
                                    leadingIcon="key"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    value={confirm}
                                    onChange={(e) => setConfirm(e.target.value)}
                                    error={mismatch}
                                    supportingText={mismatch ? t('backupPasswordMismatch') : undefined}
                                    data-backup-confirm
                                />
                                <p className="flex items-start gap-2 text-body-small text-on-surface-variant">
                                    <Icon name="lock" size={16} className="mt-0.5 shrink-0" />
                                    {t('backupIncludeKeyWarning')}
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </Dialog>

            {backupImport.dialog}
        </>
    );
};
