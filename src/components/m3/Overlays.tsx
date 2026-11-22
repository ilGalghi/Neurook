import * as React from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { Icon, type IconName } from './Icon';
import { IconButton } from './Button';
import { useBackHandler } from '@/lib/backHandler';

/* ─────────────────────────────────── Dialog ──────────────────────────────── */

interface DialogProps {
    open: boolean;
    onClose?: () => void;
    icon?: IconName;
    headline?: React.ReactNode;
    supportingText?: React.ReactNode;
    children?: React.ReactNode;
    actions?: React.ReactNode;
    className?: string;
    /** Allow closing by clicking the scrim / pressing Esc (default true when onClose is set). */
    dismissible?: boolean;
    /** Render inside the nearest positioned parent instead of a full-screen portal. */
    contained?: boolean;
}

/** M3 basic dialog: 28dp radius, surface-container-high, right-aligned text actions. */
export const Dialog = ({ open, onClose, icon, headline, supportingText, children, actions, className, dismissible = true, contained }: DialogProps) => {
    useBackHandler(open && !!onClose && dismissible, () => onClose?.());
    React.useEffect(() => {
        if (!open || !onClose || !dismissible) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose, dismissible]);

    if (!open) return null;

    const content = (
        <div className={cn(contained ? 'absolute' : 'fixed', 'inset-0 z-50 flex items-center justify-center p-6')}>
            <div
                className="absolute inset-0 animate-fade-in bg-scrim/40"
                onClick={dismissible ? onClose : undefined}
            />
            <div
                role="dialog"
                aria-modal="true"
                className={cn(
                    'relative flex max-h-[min(85vh,720px)] w-full min-w-[280px] max-w-[560px] animate-dialog-in flex-col rounded-xl bg-surface-container-high text-on-surface shadow-elevation-3',
                    '[--field-bg:var(--md-sys-color-surface-container-high)]',
                    className,
                )}
            >
                <div className={cn('flex flex-col gap-4 px-6 pt-6', icon && 'items-center text-center')}>
                    {icon && <Icon name={icon} className="text-secondary" />}
                    {headline && <h2 className="text-headline-small text-on-surface">{headline}</h2>}
                    {supportingText && <div className="text-body-medium text-on-surface-variant">{supportingText}</div>}
                </div>
                {children && <div className={cn('min-h-0 overflow-y-auto px-6', headline || supportingText ? 'pt-4' : 'pt-6')}>{children}</div>}
                {actions ? (
                    <div className="flex flex-wrap items-center justify-end gap-2 px-6 pb-6 pt-6">{actions}</div>
                ) : (
                    <div className="h-6" />
                )}
            </div>
        </div>
    );
    return contained ? content : createPortal(content, document.body);
};

/* ───────────────────────────── Full-screen dialog ────────────────────────── */

interface FullScreenDialogProps {
    open: boolean;
    onClose: () => void;
    title: React.ReactNode;
    actions?: React.ReactNode;
    children: React.ReactNode;
    /** Max width on large screens, where it renders as a large dialog. */
    maxWidth?: string;
}

/**
 * Full-screen dialog on compact screens, large floating dialog on expanded screens
 * (M3 adaptive pattern).
 */
export const FullScreenDialog = ({ open, onClose, title, actions, children, maxWidth = 'sm:max-w-3xl' }: FullScreenDialogProps) => {
    useBackHandler(open, onClose);
    React.useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
    }, [open, onClose]);

    if (!open) return null;
    return createPortal(
        <div className="fixed inset-0 z-50 flex items-stretch justify-center sm:items-center sm:p-6">
            <div className="absolute inset-0 hidden animate-fade-in bg-scrim/40 sm:block" onClick={onClose} />
            <div
                role="dialog"
                aria-modal="true"
                className={cn(
                    'relative flex w-full animate-sheet-in flex-col bg-surface text-on-surface sm:max-h-[90vh] sm:rounded-xl sm:bg-surface-container-high sm:shadow-elevation-3',
                    '[--field-bg:var(--md-sys-color-surface)] sm:[--field-bg:var(--md-sys-color-surface-container-high)]',
                    maxWidth,
                )}
                style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
            >
                <div className="flex h-16 shrink-0 items-center gap-1 px-1 sm:px-3">
                    <IconButton icon="close" label="Close" onClick={onClose} data-close />
                    <h2 className="min-w-0 flex-1 truncate px-2 text-title-large">{title}</h2>
                    {actions}
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
            </div>
        </div>,
        document.body,
    );
};

/* ────────────────────────────────── Snackbar ─────────────────────────────── */

export type SnackbarTone = 'default' | 'error' | 'warning' | 'success';

interface SnackbarProps {
    message: string;
    open: boolean;
    onClose: () => void;
    duration?: number;
    tone?: SnackbarTone;
    actionLabel?: string;
    onAction?: () => void;
}

const TONE_ICON: Record<SnackbarTone, IconName | null> = {
    default: null,
    error: 'error',
    warning: 'warning',
    success: 'check_circle',
};

const TONE_ICON_COLOR: Record<SnackbarTone, string> = {
    default: '',
    error: 'text-[var(--md-sys-color-error-container)]',
    warning: 'text-[var(--md-sys-color-warning-container)]',
    success: 'text-[var(--md-sys-color-success-container)]',
};

/** M3 snackbar: inverse surface, bottom aligned, auto-dismiss. */
export const Snackbar = ({ message, open, onClose, duration = 4000, tone = 'default', actionLabel, onAction }: SnackbarProps) => {
    const onCloseRef = React.useRef(onClose);
    React.useEffect(() => { onCloseRef.current = onClose; });

    React.useEffect(() => {
        if (!open) return;
        const timer = setTimeout(() => onCloseRef.current(), duration);
        return () => clearTimeout(timer);
    }, [open, duration, message]);

    if (!open) return null;
    const icon = TONE_ICON[tone];

    return createPortal(
        <div
            className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4 md:justify-start md:pl-28"
            style={{ bottom: 'calc(96px + env(safe-area-inset-bottom))' }}
        >
            <div
                key={message}
                role="status"
                className="pointer-events-auto flex min-h-12 max-w-[560px] animate-snackbar-in items-center gap-3 rounded-xs bg-inverse-surface py-2 pl-4 pr-2 text-inverse-on-surface shadow-elevation-3"
            >
                {icon && <Icon name={icon} filled size={20} className={TONE_ICON_COLOR[tone]} />}
                <span className="flex-1 py-1.5 text-body-medium">{message}</span>
                {actionLabel && onAction && (
                    <button type="button" onClick={onAction} className="state-layer h-10 rounded-full px-3 text-label-large text-inverse-primary">
                        {actionLabel}
                    </button>
                )}
                <button type="button" aria-label="Close" onClick={onClose} className="state-layer flex size-10 items-center justify-center rounded-full">
                    <Icon name="close" size={20} />
                </button>
            </div>
        </div>,
        document.body,
    );
};
