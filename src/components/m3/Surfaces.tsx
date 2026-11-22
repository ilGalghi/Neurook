import * as React from 'react';
import { cn } from '@/lib/utils';
import { Icon, type IconName } from './Icon';

/* ─────────────────────────────────── Card ────────────────────────────────── */

export type CardVariant = 'elevated' | 'filled' | 'outlined';

const CARD_VARIANTS: Record<CardVariant, string> = {
    elevated: 'bg-surface-container-low shadow-elevation-1',
    filled: 'bg-surface-container-highest',
    outlined: 'bg-surface border border-outline-variant',
};

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
    variant?: CardVariant;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(({ variant = 'filled', className, ...props }, ref) => (
    <div ref={ref} className={cn('rounded-lg', CARD_VARIANTS[variant], className)} {...props} />
));
Card.displayName = 'Card';

interface ClickableCardProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: CardVariant;
}

export const ClickableCard = React.forwardRef<HTMLButtonElement, ClickableCardProps>(({ variant = 'filled', className, ...props }, ref) => (
    <button
        ref={ref}
        type="button"
        className={cn(
            'state-layer block rounded-lg text-left text-on-surface transition-shadow duration-200',
            CARD_VARIANTS[variant],
            variant === 'elevated' ? 'hover:shadow-elevation-2' : 'hover:shadow-elevation-1',
            className,
        )}
        {...props}
    />
));
ClickableCard.displayName = 'ClickableCard';

/** Section header used inside cards: optional icon, title and supporting text. */
export const CardHeader = ({ icon, title, subtitle, action, iconClassName }: {
    icon?: IconName;
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    action?: React.ReactNode;
    iconClassName?: string;
}) => (
    <div className="flex items-center gap-4">
        {icon && (
            <div className={cn('flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container', iconClassName)}>
                <Icon name={icon} size={22} />
            </div>
        )}
        <div className="min-w-0 flex-1">
            <h2 className="text-title-medium text-on-surface">{title}</h2>
            {subtitle && <p className="text-body-medium text-on-surface-variant">{subtitle}</p>}
        </div>
        {action}
    </div>
);

/* ─────────────────────────────────── Divider ─────────────────────────────── */

export const Divider = ({ className, inset }: { className?: string; inset?: boolean }) => (
    <hr className={cn('border-0 border-t border-outline-variant', inset && 'ml-14', className)} />
);

/* ─────────────────────────────────── List ────────────────────────────────── */

interface ListItemProps {
    headline: React.ReactNode;
    supporting?: React.ReactNode;
    overline?: React.ReactNode;
    leading?: React.ReactNode;
    leadingIcon?: IconName;
    trailing?: React.ReactNode;
    onClick?: () => void;
    className?: string;
    disabled?: boolean;
    /** Allow the supporting text to wrap (three-line list item). */
    multiline?: boolean;
    htmlFor?: string;
}

export const ListItem = ({ headline, supporting, overline, leading, leadingIcon, trailing, onClick, className, disabled, multiline, htmlFor }: ListItemProps) => {
    const content = (
        <>
            {(leading || leadingIcon) && (
                <div className="flex shrink-0 items-center justify-center text-on-surface-variant">
                    {leading ?? <Icon name={leadingIcon!} />}
                </div>
            )}
            <div className="min-w-0 flex-1">
                {overline && <p className="text-label-small text-on-surface-variant">{overline}</p>}
                <div className="text-body-large text-on-surface">{headline}</div>
                {supporting && (
                    <div className={cn('text-body-medium text-on-surface-variant', !multiline && 'line-clamp-2')}>{supporting}</div>
                )}
            </div>
            {trailing && <div className="flex shrink-0 items-center text-on-surface-variant">{trailing}</div>}
        </>
    );
    const base = cn(
        'flex w-full min-h-14 items-center gap-4 px-4 py-2 text-left',
        (supporting || overline) && 'min-h-[72px] py-3',
        disabled && 'opacity-38 pointer-events-none',
        className,
    );
    if (onClick) {
        return (
            <button type="button" onClick={onClick} disabled={disabled} className={cn('state-layer', base)}>
                {content}
            </button>
        );
    }
    if (htmlFor) {
        return <label htmlFor={htmlFor} className={cn('state-layer cursor-pointer', base)}>{content}</label>;
    }
    return <div className={base}>{content}</div>;
};

/* ─────────────────────────────────── Chips ───────────────────────────────── */

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    icon?: IconName;
    selected?: boolean;
    /** assist = outlined w/ icon, filter = toggleable, suggestion = outlined text */
    kind?: 'assist' | 'filter' | 'suggestion';
    elevated?: boolean;
}

export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(({ icon, selected, kind = 'assist', elevated, className, children, ...props }, ref) => (
    <button
        ref={ref}
        type="button"
        aria-pressed={kind === 'filter' ? !!selected : undefined}
        className={cn(
            'state-layer inline-flex h-8 shrink-0 items-center gap-2 rounded-sm px-4 text-label-large transition-colors',
            icon && 'pl-2',
            selected
                ? 'bg-secondary-container text-on-secondary-container'
                : elevated
                    ? 'bg-surface-container-low text-on-surface-variant shadow-elevation-1'
                    : 'border border-outline-variant text-on-surface-variant',
            'disabled:opacity-38',
            className,
        )}
        {...props}
    >
        {kind === 'filter' && selected ? (
            <Icon name="check" size={18} />
        ) : (
            icon && <Icon name={icon} size={18} className={selected ? '' : 'text-primary'} />
        )}
        {children}
    </button>
));
Chip.displayName = 'Chip';

/** Non-interactive tonal badge / label chip. */
export const Badge = ({ children, className, icon }: { children: React.ReactNode; className?: string; icon?: IconName }) => (
    <span className={cn('inline-flex h-6 items-center gap-1 rounded-sm bg-secondary-container px-2 text-label-medium text-on-secondary-container', className)}>
        {icon && <Icon name={icon} size={14} filled />}
        {children}
    </span>
);
