import * as React from 'react';
import { cn } from '@/lib/utils';
import { Icon, type IconName } from './Icon';

export interface NavDestination<T extends string> {
    value: T;
    label: string;
    icon: IconName;
    badge?: boolean;
}

interface NavProps<T extends string> {
    destinations: NavDestination<T>[];
    value: T;
    onChange: (value: T) => void;
}

/** M3 navigation bar (compact screens). */
export function NavigationBar<T extends string>({ destinations, value, onChange }: NavProps<T>) {
    return (
        <nav
            className="flex shrink-0 bg-surface-container"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
            {destinations.map(d => {
                const active = d.value === value;
                return (
                    <button
                        key={d.value}
                        type="button"
                        data-nav={d.label}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onChange(d.value)}
                        className="group flex h-20 flex-1 flex-col items-center justify-center gap-1"
                    >
                        <span
                            className={cn(
                                'state-layer relative flex h-8 w-16 items-center justify-center rounded-full transition-colors duration-300',
                                active ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface-variant',
                            )}
                        >
                            <Icon name={d.icon} filled={active} />
                            {d.badge && <span className="absolute right-4 top-1 size-1.5 rounded-full bg-error" />}
                        </span>
                        <span className={cn('text-label-medium transition-colors', active ? 'font-bold text-on-surface' : 'text-on-surface-variant')}>
                            {d.label}
                        </span>
                    </button>
                );
            })}
        </nav>
    );
}

/** M3 navigation rail (medium / expanded screens). */
export function NavigationRail<T extends string>({ destinations, value, onChange, header }: NavProps<T> & { header?: React.ReactNode }) {
    return (
        <nav className="flex w-24 shrink-0 flex-col items-center gap-3 bg-surface pb-6 pt-5">
            {header && <div className="mb-6 flex flex-col items-center gap-4">{header}</div>}
            {destinations.map(d => {
                const active = d.value === value;
                return (
                    <button
                        key={d.value}
                        type="button"
                        data-nav={d.label}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onChange(d.value)}
                        className="group flex w-full flex-col items-center gap-1"
                    >
                        <span
                            className={cn(
                                'state-layer relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-300',
                                active ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface-variant',
                            )}
                        >
                            <Icon name={d.icon} filled={active} />
                        </span>
                        <span className={cn('text-label-medium', active ? 'font-bold text-on-surface' : 'text-on-surface-variant')}>
                            {d.label}
                        </span>
                    </button>
                );
            })}
        </nav>
    );
}

/** M3 top app bar (small, or medium/large with a headline under the row). */
export const TopAppBar = ({ title, leading, actions, size = 'small', subtitle, className }: {
    title: React.ReactNode;
    leading?: React.ReactNode;
    actions?: React.ReactNode;
    size?: 'small' | 'large';
    subtitle?: React.ReactNode;
    className?: string;
}) => {
    if (size === 'large') {
        return (
            <header className={cn('px-4 pb-4 pt-2 sm:px-0', className)}>
                {(leading || actions) && (
                    <div className="flex h-16 items-center justify-between">
                        <div>{leading}</div>
                        <div className="flex items-center gap-1">{actions}</div>
                    </div>
                )}
                <h1 className={cn('text-headline-medium text-on-surface', !(leading || actions) && 'pt-6')}>{title}</h1>
                {subtitle && <p className="mt-1 text-body-large text-on-surface-variant">{subtitle}</p>}
            </header>
        );
    }
    return (
        <header className={cn('flex h-16 shrink-0 items-center gap-1 px-1', className)}>
            {leading}
            <div className="min-w-0 flex-1 truncate px-3 text-title-large text-on-surface">{title}</div>
            {actions && <div className="flex items-center gap-1 pr-1">{actions}</div>}
        </header>
    );
};
