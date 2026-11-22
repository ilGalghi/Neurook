import * as React from 'react';
import { cn } from '@/lib/utils';
import { Icon, type IconName } from './Icon';

/* ───────────────────────────── Common buttons ───────────────────────────── */

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'elevated' | 'danger' | 'danger-tonal';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
    filled: 'bg-primary text-on-primary hover:shadow-elevation-1 disabled:bg-on-surface/12 disabled:text-on-surface/38 disabled:shadow-none',
    tonal: 'bg-secondary-container text-on-secondary-container hover:shadow-elevation-1 disabled:bg-on-surface/12 disabled:text-on-surface/38 disabled:shadow-none',
    outlined: 'border border-outline text-primary disabled:border-on-surface/12 disabled:text-on-surface/38',
    text: 'text-primary disabled:text-on-surface/38',
    elevated: 'bg-surface-container-low text-primary shadow-elevation-1 hover:shadow-elevation-2 disabled:bg-on-surface/12 disabled:text-on-surface/38 disabled:shadow-none',
    danger: 'bg-error text-on-error hover:shadow-elevation-1 disabled:bg-on-surface/12 disabled:text-on-surface/38',
    'danger-tonal': 'bg-error-container text-on-error-container disabled:bg-on-surface/12 disabled:text-on-surface/38',
};

const BUTTON_SIZES = {
    sm: 'h-8 px-3 gap-1.5 text-label-large',
    md: 'h-10 px-6 gap-2 text-label-large',
    lg: 'h-14 px-8 gap-3 text-title-medium',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: keyof typeof BUTTON_SIZES;
    icon?: IconName;
    trailingIcon?: IconName;
    loading?: boolean;
    fullWidth?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ variant = 'filled', size = 'md', icon, trailingIcon, loading, fullWidth, className, children, disabled, ...props }, ref) => {
        const iconSize = size === 'lg' ? 24 : 18;
        return (
            <button
                ref={ref}
                type="button"
                disabled={disabled || loading}
                className={cn(
                    'state-layer inline-flex select-none items-center justify-center whitespace-nowrap rounded-full font-medium transition-[box-shadow,background-color,color] duration-200',
                    BUTTON_SIZES[size],
                    icon && size === 'md' && 'pl-4',
                    trailingIcon && size === 'md' && 'pr-4',
                    BUTTON_VARIANTS[variant],
                    fullWidth && 'w-full',
                    className,
                )}
                {...props}
            >
                {loading ? <CircularProgress size={iconSize} /> : icon && <Icon name={icon} size={iconSize} />}
                {children}
                {trailingIcon && <Icon name={trailingIcon} size={iconSize} />}
            </button>
        );
    },
);
Button.displayName = 'Button';

/* ──────────────────────────────── Icon button ─────────────────────────────── */

export type IconButtonVariant = 'standard' | 'filled' | 'tonal' | 'outlined';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    icon: IconName;
    variant?: IconButtonVariant;
    /** Toggle state — selected icon buttons use the filled icon & container color. */
    selected?: boolean;
    size?: 'sm' | 'md' | 'lg';
    /** Accessible label; also used as tooltip. */
    label: string;
    iconSize?: number;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
    ({ icon, variant = 'standard', selected, size = 'md', label, iconSize, className, ...props }, ref) => {
        const dims = size === 'sm' ? 'size-8' : size === 'lg' ? 'size-14' : 'size-10';
        const styles: Record<IconButtonVariant, string> = {
            standard: selected ? 'text-primary' : 'text-on-surface-variant',
            filled: selected === false
                ? 'bg-surface-container-highest text-primary'
                : 'bg-primary text-on-primary',
            tonal: selected
                ? 'bg-secondary text-on-secondary'
                : 'bg-secondary-container text-on-secondary-container',
            outlined: selected
                ? 'bg-inverse-surface text-inverse-on-surface'
                : 'border border-outline text-on-surface-variant',
        };
        return (
            <button
                ref={ref}
                type="button"
                aria-label={label}
                title={label}
                aria-pressed={selected}
                className={cn(
                    'state-layer inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-200',
                    'disabled:bg-transparent disabled:text-on-surface/38',
                    variant !== 'standard' && 'disabled:bg-on-surface/12',
                    variant === 'outlined' && 'disabled:border-on-surface/12',
                    dims,
                    styles[variant],
                    className,
                )}
                {...props}
            >
                <Icon name={icon} filled={!!selected} size={iconSize ?? (size === 'lg' ? 28 : size === 'sm' ? 20 : 24)} />
            </button>
        );
    },
);
IconButton.displayName = 'IconButton';

/* ─────────────────────────────────── FAB ─────────────────────────────────── */

export interface FabProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    icon: IconName;
    /** When set, renders an extended FAB with a text label. */
    label?: string;
    color?: 'primary' | 'secondary' | 'tertiary' | 'surface';
    size?: 'sm' | 'md' | 'lg';
    lowered?: boolean;
}

export const Fab = React.forwardRef<HTMLButtonElement, FabProps>(
    ({ icon, label, color = 'primary', size = 'md', lowered, className, ...props }, ref) => {
        const colors = {
            primary: 'bg-primary-container text-on-primary-container',
            secondary: 'bg-secondary-container text-on-secondary-container',
            tertiary: 'bg-tertiary-container text-on-tertiary-container',
            surface: 'bg-surface-container-high text-primary',
        };
        const dims = label
            ? 'h-14 pl-4 pr-5 gap-3 rounded-lg'
            : size === 'sm' ? 'size-10 rounded-md' : size === 'lg' ? 'size-24 rounded-xl' : 'size-14 rounded-lg';
        return (
            <button
                ref={ref}
                type="button"
                aria-label={label ?? props['aria-label']}
                className={cn(
                    'state-layer inline-flex shrink-0 items-center justify-center text-label-large transition-shadow duration-200',
                    lowered ? 'shadow-elevation-1 hover:shadow-elevation-2' : 'shadow-elevation-3 hover:shadow-elevation-4',
                    colors[color],
                    dims,
                    className,
                )}
                {...props}
            >
                <Icon name={icon} size={size === 'lg' ? 36 : 24} />
                {label && <span>{label}</span>}
            </button>
        );
    },
);
Fab.displayName = 'Fab';

/* ───────────────────────────── Progress indicators ───────────────────────── */

export const CircularProgress = ({ size = 24, className, strokeWidth }: { size?: number; className?: string; strokeWidth?: number }) => {
    const sw = strokeWidth ?? Math.max(2.5, size / 10);
    const r = (size - sw) / 2;
    const c = 2 * Math.PI * r;
    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className={cn('animate-spin text-current', className)}
            style={{ animationDuration: '1.1s' }}
            role="progressbar"
        >
            <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="currentColor"
                strokeWidth={sw}
                strokeLinecap="round"
                strokeDasharray={`${c * 0.7} ${c}`}
            />
        </svg>
    );
};

export const LinearProgress = ({ value, className, indicatorClassName, indeterminate }: {
    value?: number;
    className?: string;
    indicatorClassName?: string;
    indeterminate?: boolean;
}) => (
    <div
        className={cn('relative h-1 w-full overflow-hidden rounded-full bg-secondary-container', className)}
        role="progressbar"
        aria-valuenow={indeterminate ? undefined : value}
        aria-valuemin={0}
        aria-valuemax={100}
    >
        {indeterminate ? (
            <div className={cn('m3-linear-indeterminate absolute inset-y-0 rounded-full bg-primary', indicatorClassName)} />
        ) : (
            <div
                className={cn('h-full rounded-full bg-primary transition-[width] duration-700 ease-[var(--ease-emphasized)]', indicatorClassName)}
                style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }}
            />
        )}
    </div>
);
