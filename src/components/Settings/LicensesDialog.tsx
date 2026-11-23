import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, CircularProgress, Divider, FullScreenDialog, Icon } from '@/components/m3';
import { openExternal } from '@/lib/contact';

interface LicenseEntry {
    name: string;
    version: string;
    license: string;
    url: string | null;
    text: string;
}

interface LicensesFile {
    app: LicenseEntry & { url: string };
    packages: LicenseEntry[];
}

/** Generated at build time by scripts/generate-licenses.mjs. */
const loadLicenses = (): Promise<LicensesFile> =>
    fetch(`${import.meta.env.BASE_URL}licenses.json`).then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
    });

/** Highlighted at the top: the components users are most likely to look for. */
const HIGHLIGHT = /^(Stockfish|lichess-org|chess\.js|react-chessboard|@material-symbols|@fontsource|@google\/genai|@capacitor\/core|react$)/;

const Entry = ({ entry, open, onToggle }: { entry: LicenseEntry; open: boolean; onToggle: () => void }) => {
    const { t } = useTranslation();
    return (
        <li>
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={open}
                className="state-layer flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left"
            >
                <span className="min-w-0 flex-1">
                    <span className="block break-words text-body-large text-on-surface">{entry.name}</span>
                    {entry.version && !/^\D/.test(entry.version) && (
                        <span className="block font-mono text-body-small text-on-surface-variant">{entry.version}</span>
                    )}
                </span>
                <Badge className="shrink-0 bg-secondary-container font-mono text-on-secondary-container">{entry.license}</Badge>
                <Icon name={open ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} className="shrink-0 text-on-surface-variant" />
            </button>
            {open && (
                <div className="flex flex-col gap-2 px-4 pb-4">
                    {entry.url && (
                        <button
                            type="button"
                            onClick={() => openExternal(entry.url!)}
                            className="state-layer -ml-2 inline-flex h-9 w-fit items-center gap-2 rounded-full px-2 text-label-large text-primary"
                        >
                            <Icon name="open_in_new" size={18} />
                            {t('licensesSource')}
                        </button>
                    )}
                    <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md bg-surface-container-highest p-3 font-mono text-[11px] leading-snug text-on-surface-variant">
                        {entry.text}
                    </pre>
                </div>
            )}
        </li>
    );
};

/** Settings → Open source licenses: notices of every bundled component (GPL, OFL, MIT…). */
export const LicensesDialog = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
    const { t } = useTranslation();
    const [data, setData] = useState<LicensesFile | null>(null);
    const [error, setError] = useState(false);
    const [expanded, setExpanded] = useState<string | null>(null);

    useEffect(() => {
        if (!open || data) return;
        let cancelled = false;
        loadLicenses()
            .then(d => { if (!cancelled) { setData(d); setError(false); } })
            .catch(e => { console.error('Licenses not available:', e); if (!cancelled) setError(true); });
        return () => { cancelled = true; };
    }, [open, data]);

    const [main, others] = useMemo(() => {
        const list = data?.packages ?? [];
        return [list.filter(p => HIGHLIGHT.test(p.name)), list.filter(p => !HIGHLIGHT.test(p.name))];
    }, [data]);

    const key = (e: LicenseEntry) => `${e.name}@${e.version}`;
    const toggle = (e: LicenseEntry) => setExpanded(prev => (prev === key(e) ? null : key(e)));

    return (
        <FullScreenDialog open={open} onClose={onClose} title={t('licensesTitle')}>
            <div className="flex flex-col gap-4 pb-6">
                <div className="mx-4 flex flex-col gap-2 rounded-xl bg-surface-container p-4 sm:mx-6">
                    <p className="text-title-medium text-on-surface">Neurook · AGPL-3.0</p>
                    <p className="text-body-medium text-on-surface-variant">{t('licensesIntro')}</p>
                </div>

                {error && (
                    <p className="mx-4 flex items-center gap-2 text-body-medium text-error sm:mx-6">
                        <Icon name="error" size={18} /> {t('licensesError')}
                    </p>
                )}
                {!data && !error && (
                    <div className="flex justify-center py-10 text-primary"><CircularProgress /></div>
                )}

                {data && (
                    <>
                        <section>
                            <h3 className="px-4 pb-1 text-title-small text-primary sm:px-6">{t('licensesMain')}</h3>
                            <ul className="sm:px-2">
                                {main.map(e => <Entry key={key(e)} entry={e} open={expanded === key(e)} onToggle={() => toggle(e)} />)}
                            </ul>
                        </section>
                        <Divider />
                        <section>
                            <h3 className="px-4 pb-1 text-title-small text-primary sm:px-6">
                                {t('licensesAll', { count: others.length })}
                            </h3>
                            <ul className="sm:px-2">
                                {others.map(e => <Entry key={key(e)} entry={e} open={expanded === key(e)} onToggle={() => toggle(e)} />)}
                            </ul>
                        </section>
                        <Divider />
                        <ul className="sm:px-2">
                            <Entry
                                entry={{ ...data.app, name: t('licensesAppText') }}
                                open={expanded === 'app'}
                                onToggle={() => setExpanded(prev => (prev === 'app' ? null : 'app'))}
                            />
                        </ul>
                    </>
                )}
            </div>
        </FullScreenDialog>
    );
};
