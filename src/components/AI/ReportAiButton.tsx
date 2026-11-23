import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Icon, Radio } from '@/components/m3';
import { geminiService } from '@/lib/ai/gemini';
import { diagnosticsFooter, mailtoSupport, openExternal } from '@/lib/contact';
import { notify } from '@/lib/notify';
import { cn } from '@/lib/utils';

/** Where the AI text was shown: helps the developer understand the report. */
export type AiReportSource = 'chat' | 'move' | 'position' | 'profile';

const REASONS = ['offensive', 'inappropriate', 'harmful', 'wrong', 'other'] as const;
type Reason = typeof REASONS[number];

const REASON_KEYS: Record<Reason, string> = {
    offensive: 'aiReportReasonOffensive',
    inappropriate: 'aiReportReasonInappropriate',
    harmful: 'aiReportReasonHarmful',
    wrong: 'aiReportReasonWrong',
    other: 'aiReportReasonOther',
};

/** Keeps the mailto URI within what mail apps accept. */
const MAX_QUOTED = 1800;
const clip = (s: string) => (s.length > MAX_QUOTED ? `${s.slice(0, MAX_QUOTED)}…` : s);

interface ReportAiButtonProps {
    /** The AI-generated text being reported. */
    text: string;
    source: AiReportSource;
    /** The user's question that produced the answer (chat only). */
    question?: string;
    /** Called once the report has been handed to the mail app (e.g. to hide the answer). */
    onReported?: () => void;
    className?: string;
}

/**
 * "Report" action for AI-generated content (Google Play AI-generated content policy).
 * The app has no server: the report is composed in-app and sent to the developer
 * through the user's mail app, with the reported text attached.
 */
export const ReportAiButton = ({ text, source, question, onReported, className }: ReportAiButtonProps) => {
    const { t, i18n } = useTranslation();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState<Reason | null>(null);
    const [note, setNote] = useState('');
    const [sent, setSent] = useState(false);

    const close = () => { setOpen(false); setReason(null); setNote(''); };

    const send = () => {
        if (!reason) return;
        const lines = [
            `${t('aiReportEmailReason')}: ${t(REASON_KEYS[reason])}`,
            note.trim() && `${t('aiReportEmailNote')}: ${note.trim()}`,
            `${t('aiReportEmailWhere')}: ${t(`aiReportSource_${source}`)}`,
            `${t('aiReportEmailModel')}: ${geminiService.lastModel ?? '—'}`,
            question && `\n${t('aiReportEmailQuestion')}:\n${clip(question)}`,
            `\n${t('aiReportEmailAnswer')}:\n${clip(text)}`,
        ].filter(Boolean);
        openExternal(mailtoSupport(t('aiReportEmailSubject'), lines.join('\n') + diagnosticsFooter(i18n.language)));
        setSent(true);
        close();
        notify(t('aiReportThanks'), 'success');
        onReported?.();
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={cn(
                    'state-layer inline-flex h-8 items-center gap-1 rounded-full px-2 text-label-medium text-on-surface-variant',
                    className,
                )}
                aria-label={t('aiReport')}
                title={t('aiReport')}
            >
                <Icon name={sent ? 'check' : 'flag'} size={16} />
                {sent ? t('aiReported') : t('aiReport')}
            </button>
            <Dialog
                open={open}
                onClose={close}
                icon="report"
                headline={t('aiReportTitle')}
                supportingText={t('aiReportDesc')}
                className="max-w-[440px]"
                actions={
                    <>
                        <Button variant="text" onClick={close}>{t('cancel')}</Button>
                        <Button variant="text" icon="mail" disabled={!reason} onClick={send}>{t('aiReportSend')}</Button>
                    </>
                }
            >
                <div className="flex flex-col gap-1" role="radiogroup" aria-label={t('aiReportTitle')}>
                    {REASONS.map(r => (
                        <button
                            key={r}
                            type="button"
                            role="radio"
                            aria-checked={reason === r}
                            onClick={() => setReason(r)}
                            className="state-layer -mx-2 flex min-h-12 items-center gap-4 rounded-md px-2 text-left text-body-large text-on-surface"
                        >
                            <Radio checked={reason === r} />
                            {t(REASON_KEYS[r])}
                        </button>
                    ))}
                    <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={t('aiReportNotePlaceholder')}
                        rows={3}
                        maxLength={500}
                        className="mt-2 w-full resize-none rounded-xs border border-outline bg-transparent px-4 py-3 text-body-large text-on-surface caret-primary outline-none placeholder:text-on-surface-variant focus:border-2 focus:border-primary"
                    />
                    <p className="mt-2 flex items-start gap-2 text-body-small text-on-surface-variant">
                        <Icon name="info" size={16} className="mt-0.5 shrink-0" />
                        {t('aiReportPrivacy')}
                    </p>
                </div>
            </Dialog>
        </>
    );
};
