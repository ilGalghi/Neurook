import * as React from 'react';
import { cn } from '@/lib/utils';
import { Icon, type IconName } from './Icon';

/* ─────────────────────────────────── Switch ──────────────────────────────── */

interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
}

/** M3 switch: 52×32 track, handle grows when selected and shows a check icon. */
export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(({ checked, onCheckedChange, disabled, className, ...props }, ref) => (
    <button
        ref={ref}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={(e) => { e.stopPropagation(); onCheckedChange(!checked); }}
        className={cn(
            'group relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full border-2 transition-colors duration-200',
            checked ? 'border-primary bg-primary' : 'border-outline bg-surface-container-highest',
            disabled && 'opacity-38',
            className,
        )}
        {...props}
    >
        <span
            className={cn(
                'absolute flex items-center justify-center rounded-full transition-all duration-300 ease-[var(--ease-emphasized)]',
                'before:absolute before:-inset-2 before:rounded-full before:bg-current before:opacity-0 group-hover:before:opacity-8 group-active:before:opacity-10',
                checked
                    ? 'left-[22px] size-6 bg-on-primary text-on-primary-container'
                    : 'left-1.5 size-4 bg-outline text-on-surface-variant group-active:left-0.5 group-active:size-7',
            )}
        >
            {checked && <Icon name="check" size={16} className="text-on-primary-container" />}
        </span>
    </button>
));
Switch.displayName = 'Switch';

/* ────────────────────────────── Segmented button ─────────────────────────── */

interface SegmentedOption<T extends string> {
    value: T;
    label: React.ReactNode;
    icon?: IconName;
}

export function SegmentedButton<T extends string>({ options, value, onChange, className, dense }: {
    options: SegmentedOption<T>[];
    value: T;
    onChange: (value: T) => void;
    className?: string;
    dense?: boolean;
}) {
    return (
        <div role="radiogroup" className={cn('flex w-full overflow-hidden rounded-full border border-outline', className)}>
            {options.map((opt, i) => {
                const selected = opt.value === value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onChange(opt.value)}
                        className={cn(
                            'state-layer flex min-w-0 flex-1 items-center justify-center gap-2 px-3 text-label-large transition-colors',
                            dense ? 'h-9' : 'h-10',
                            i > 0 && 'border-l border-outline',
                            selected ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface',
                        )}
                    >
                        {selected ? <Icon name="check" size={18} /> : opt.icon && <Icon name={opt.icon} size={18} />}
                        <span className="truncate">{opt.label}</span>
                    </button>
                );
            })}
        </div>
    );
}

/* ─────────────────────────────── Outlined field ──────────────────────────── */

const fieldShell = (focusedOrFilled: boolean, error?: boolean) => cn(
    'group relative flex w-full items-center rounded-xs border bg-transparent transition-colors',
    error ? 'border-error' : 'border-outline hover:border-on-surface focus-within:border-primary',
    'focus-within:border-2 focus-within:outline-none',
    focusedOrFilled ? '' : '',
);

interface TextFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
    label: string;
    supportingText?: React.ReactNode;
    error?: boolean;
    leadingIcon?: IconName;
    trailing?: React.ReactNode;
    containerClassName?: string;
}

/** M3 outlined text field with floating label. */
export const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(
    ({ label, supportingText, error, leadingIcon, trailing, className, containerClassName, id, ...props }, ref) => {
        const autoId = React.useId();
        const inputId = id ?? autoId;
        return (
            <div className={cn('w-full', containerClassName)}>
                <div className={fieldShell(true, error)}>
                    {leadingIcon && <Icon name={leadingIcon} className="ml-3 text-on-surface-variant" />}
                    <input
                        ref={ref}
                        id={inputId}
                        placeholder=" "
                        className={cn(
                            'peer h-14 w-full min-w-0 bg-transparent px-4 text-body-large text-on-surface caret-primary outline-none placeholder:text-transparent',
                            leadingIcon && 'pl-3',
                            className,
                        )}
                        {...props}
                    />
                    <label
                        htmlFor={inputId}
                        className={cn(
                            'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 bg-[var(--field-bg,var(--md-sys-color-surface))] px-1 text-body-large transition-all duration-150',
                            leadingIcon && 'left-11',
                            'peer-focus:top-0 peer-focus:left-3 peer-focus:text-body-small peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:left-3 peer-[:not(:placeholder-shown)]:text-body-small',
                            error ? 'text-error' : 'text-on-surface-variant peer-focus:text-primary',
                        )}
                    >
                        {label}
                    </label>
                    {trailing && <div className="mr-1 flex items-center">{trailing}</div>}
                </div>
                {supportingText && (
                    <p className={cn('mt-1 px-4 text-body-small', error ? 'text-error' : 'text-on-surface-variant')}>{supportingText}</p>
                )}
            </div>
        );
    },
);
TextField.displayName = 'TextField';

interface SelectFieldProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
    label: string;
    supportingText?: React.ReactNode;
    leadingIcon?: IconName;
    containerClassName?: string;
}

/** M3 outlined "exposed dropdown" built on a native select (native picker on Android). */
export const SelectField = React.forwardRef<HTMLSelectElement, SelectFieldProps>(
    ({ label, supportingText, leadingIcon, className, containerClassName, id, children, ...props }, ref) => {
        const autoId = React.useId();
        const selectId = id ?? autoId;
        return (
            <div className={cn('w-full', containerClassName)}>
                <div className={fieldShell(true)}>
                    {leadingIcon && <Icon name={leadingIcon} className="pointer-events-none ml-3 text-on-surface-variant" />}
                    <select
                        ref={ref}
                        id={selectId}
                        className={cn(
                            'h-14 w-full min-w-0 cursor-pointer appearance-none bg-transparent pl-4 pr-10 text-body-large text-on-surface outline-none',
                            leadingIcon && 'pl-3',
                            '[&>option]:bg-surface-container [&>option]:text-on-surface',
                            className,
                        )}
                        {...props}
                    >
                        {children}
                    </select>
                    <label
                        htmlFor={selectId}
                        className="pointer-events-none absolute -top-2 left-3 bg-[var(--field-bg,var(--md-sys-color-surface))] px-1 text-body-small text-on-surface-variant group-focus-within:text-primary"
                    >
                        {label}
                    </label>
                    <Icon name="keyboard_arrow_down" className="pointer-events-none absolute right-3 text-on-surface-variant" />
                </div>
                {supportingText && <p className="mt-1 px-4 text-body-small text-on-surface-variant">{supportingText}</p>}
            </div>
        );
    },
);
SelectField.displayName = 'SelectField';

/* ──────────────────────────────────── Tabs ───────────────────────────────── */

export function Tabs<T extends string>({ tabs, value, onChange, className, stacked }: {
    tabs: { value: T; label: string; icon?: IconName; badge?: boolean }[];
    value: T;
    onChange: (value: T) => void;
    className?: string;
    /** Icon above the label (M3 primary tabs with icons), fits more tabs on phones. */
    stacked?: boolean;
}) {
    return (
        <div role="tablist" className={cn('flex w-full border-b border-outline-variant', className)}>
            {tabs.map(tab => {
                const active = tab.value === value;
                return (
                    <button
                        key={tab.value}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => onChange(tab.value)}
                        className={cn(
                            'state-layer relative flex flex-1 items-center justify-center px-2 transition-colors',
                            stacked ? 'h-16 min-w-0 flex-col gap-0.5 text-label-large' : 'h-12 gap-2 text-title-small',
                            active ? 'text-primary' : 'text-on-surface-variant',
                        )}
                    >
                        {tab.icon && <Icon name={tab.icon} size={20} filled={active} />}
                        <span className="max-w-full truncate">{tab.label}</span>
                        {tab.badge && <span className="size-1.5 rounded-full bg-error" />}
                        <span
                            className={cn(
                                'absolute bottom-0 left-1/2 h-[3px] -translate-x-1/2 rounded-t-full bg-primary transition-all duration-300 ease-[var(--ease-emphasized)]',
                                active ? 'w-[min(64px,80%)] opacity-100' : 'w-0 opacity-0',
                            )}
                        />
                    </button>
                );
            })}
        </div>
    );
}

/* ──────────────────────────────── Radio button ───────────────────────────── */

export const Radio = ({ checked }: { checked: boolean }) => (
    <span
        aria-hidden
        className={cn(
            'flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
            checked ? 'border-primary' : 'border-on-surface-variant',
        )}
    >
        <span className={cn('size-2.5 rounded-full bg-primary transition-transform duration-200', checked ? 'scale-100' : 'scale-0')} />
    </span>
);
