import { memo } from 'react';
import { cn } from '@/lib/utils';
import { ICONS, type IconName } from './icons';

const normalize = (svg: string) =>
    svg
        .replace(/width="\d+"/, 'width="100%"')
        .replace(/height="\d+"/, 'height="100%"')
        .replace('<svg ', '<svg fill="currentColor" aria-hidden="true" focusable="false" ');

const cache = new Map<string, string>();

interface IconProps {
    name: IconName;
    /** Filled variant — M3 uses filled icons for selected / active states. */
    filled?: boolean;
    /** Size in px (default 24). */
    size?: number;
    className?: string;
}

/** Material Symbols (Rounded) icon rendered as inline SVG. */
export const Icon = memo(({ name, filled = false, size = 24, className }: IconProps) => {
    const key = `${name}:${filled ? 1 : 0}`;
    let html = cache.get(key);
    if (!html) {
        html = normalize(ICONS[name][filled ? 1 : 0]);
        cache.set(key, html);
    }
    return (
        <span
            className={cn('inline-flex shrink-0 items-center justify-center leading-none', className)}
            style={{ width: size, height: size }}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
});
Icon.displayName = 'Icon';

export type { IconName };
