import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog } from '@/components/m3';
import { cn } from '@/lib/utils';

// Chess-themed SVG avatars - lightweight and scalable
export const AVATAR_OPTIONS = [
    {
        id: 'king',
        name: 'King',
        svg: (
            <svg viewBox="0 0 64 64" fill="currentColor">
                <path d="M32 4l-2 8h-4l-6 12 4 4-4 8h24l-4-8 4-4-6-12h-4l-2-8zM20 40v12h24V40H20zm0 16v4h24v-4H20z"/>
            </svg>
        )
    },
    {
        id: 'queen',
        name: 'Queen',
        svg: (
            <svg viewBox="0 0 64 64" fill="currentColor">
                <circle cx="32" cy="8" r="4"/>
                <circle cx="16" cy="16" r="3"/>
                <circle cx="48" cy="16" r="3"/>
                <circle cx="8" cy="28" r="3"/>
                <circle cx="56" cy="28" r="3"/>
                <path d="M8 32l8 4 8-8 8 8 8-8 8 8 8-4v8l-4 8H12l-4-8v-8zM20 56v4h24v-4H20z"/>
            </svg>
        )
    },
    {
        id: 'knight',
        name: 'Knight',
        svg: (
            <svg viewBox="0 0 64 64" fill="currentColor">
                <path d="M20 56v4h24v-4H20zM18 48h28v4H18zM24 12c-4 0-8 4-8 8v24h8l4-16 8 8 8-8v-8c0-8-12-8-12-8h-8z"/>
                <circle cx="22" cy="20" r="2"/>
            </svg>
        )
    },
    {
        id: 'bishop',
        name: 'Bishop',
        svg: (
            <svg viewBox="0 0 64 64" fill="currentColor">
                <ellipse cx="32" cy="8" rx="4" ry="4"/>
                <path d="M28 12c-4 4-8 12-8 20 0 8 4 12 4 12h16s4-4 4-12c0-8-4-16-8-20h-8zM24 48h16v4H24zM20 56h24v4H20z"/>
            </svg>
        )
    },
    {
        id: 'rook',
        name: 'Rook',
        svg: (
            <svg viewBox="0 0 64 64" fill="currentColor">
                <path d="M16 8h8v8h-8V8zM28 8h8v8h-8V8zM40 8h8v8h-8V8zM12 20h40v4H12zM16 28h32v16H16zM12 48h40v4H12zM16 56h32v4H16z"/>
            </svg>
        )
    },
    {
        id: 'pawn',
        name: 'Pawn',
        svg: (
            <svg viewBox="0 0 64 64" fill="currentColor">
                <circle cx="32" cy="16" r="8"/>
                <path d="M24 28h16l4 16H20l4-16zM16 48h32v4H16zM20 56h24v4H20z"/>
            </svg>
        )
    },
    {
        id: 'star',
        name: 'Star',
        svg: (
            <svg viewBox="0 0 64 64" fill="currentColor">
                <path d="M32 4l8 16 18 3-13 13 3 18-16-8-16 8 3-18L6 23l18-3 8-16z"/>
            </svg>
        )
    },
    {
        id: 'crown',
        name: 'Crown',
        svg: (
            <svg viewBox="0 0 64 64" fill="currentColor">
                <path d="M8 24l8-12 8 8 8-12 8 12 8-8 8 12v20H8V24zM8 48h48v8H8v-8z"/>
                <circle cx="16" cy="12" r="4"/>
                <circle cx="32" cy="8" r="4"/>
                <circle cx="48" cy="12" r="4"/>
            </svg>
        )
    }
];

// Color options for avatar background (tonal container / on-container pairs)
export const AVATAR_COLORS = [
    { id: 'blue', bg: 'bg-blue-100 dark:bg-blue-900', text: 'text-blue-800 dark:text-blue-100' },
    { id: 'purple', bg: 'bg-purple-100 dark:bg-purple-900', text: 'text-purple-800 dark:text-purple-100' },
    { id: 'green', bg: 'bg-green-100 dark:bg-green-900', text: 'text-green-800 dark:text-green-100' },
    { id: 'orange', bg: 'bg-orange-100 dark:bg-orange-900', text: 'text-orange-800 dark:text-orange-100' },
    { id: 'red', bg: 'bg-rose-100 dark:bg-rose-900', text: 'text-rose-800 dark:text-rose-100' },
    { id: 'teal', bg: 'bg-teal-100 dark:bg-teal-900', text: 'text-teal-800 dark:text-teal-100' },
];

interface AvatarDisplayProps {
    avatarId: string;
    colorId: string;
    size?: 'sm' | 'md' | 'lg';
    className?: string;
}

export const AvatarDisplay: React.FC<AvatarDisplayProps> = ({
    avatarId,
    colorId,
    size = 'md',
    className = ''
}) => {
    const avatar = AVATAR_OPTIONS.find(a => a.id === avatarId) || AVATAR_OPTIONS[0];
    const color = AVATAR_COLORS.find(c => c.id === colorId) || AVATAR_COLORS[0];

    const sizeClasses = {
        sm: 'size-10',
        md: 'size-16',
        lg: 'size-24'
    };

    return (
        <div className={cn(sizeClasses[size], 'flex shrink-0 items-center justify-center rounded-full', color.bg, className)}>
            <div className={cn(size === 'sm' ? 'size-6' : size === 'md' ? 'size-9' : 'size-14', color.text)}>
                {avatar.svg}
            </div>
        </div>
    );
};

interface AvatarPickerProps {
    selectedAvatarId: string;
    selectedColorId: string;
    onSelect: (avatarId: string, colorId: string) => void;
    onClose: () => void;
}

export const AvatarPicker: React.FC<AvatarPickerProps> = ({
    selectedAvatarId,
    selectedColorId,
    onSelect,
    onClose
}) => {
    const { t } = useTranslation();
    const [tempAvatarId, setTempAvatarId] = React.useState(selectedAvatarId);
    const [tempColorId, setTempColorId] = React.useState(selectedColorId);

    return (
        <Dialog
            open
            onClose={onClose}
            headline={t('chooseAvatar')}
            className="max-w-[400px]"
            actions={
                <>
                    <Button variant="text" onClick={onClose}>{t('cancel')}</Button>
                    <Button
                        variant="text"
                        onClick={() => {
                            onSelect(tempAvatarId, tempColorId);
                            onClose();
                        }}
                    >
                        {t('save')}
                    </Button>
                </>
            }
        >
            {/* Preview */}
            <div className="mb-6 flex justify-center">
                <AvatarDisplay avatarId={tempAvatarId} colorId={tempColorId} size="lg" />
            </div>

            {/* Avatar Selection */}
            <p className="mb-2 text-label-large text-on-surface-variant">{t('avatarIcon')}</p>
            <div className="mb-5 grid grid-cols-4 gap-2">
                {AVATAR_OPTIONS.map(avatar => {
                    const selected = tempAvatarId === avatar.id;
                    return (
                        <button
                            key={avatar.id}
                            type="button"
                            aria-label={avatar.name}
                            aria-pressed={selected}
                            onClick={() => setTempAvatarId(avatar.id)}
                            className={cn(
                                'state-layer flex aspect-square items-center justify-center rounded-lg transition-all duration-300',
                                selected
                                    ? 'rounded-xl bg-secondary-container text-on-secondary-container'
                                    : 'bg-surface-container-highest text-on-surface-variant',
                            )}
                        >
                            <div className="size-8">{avatar.svg}</div>
                        </button>
                    );
                })}
            </div>

            {/* Color Selection */}
            <p className="mb-2 text-label-large text-on-surface-variant">{t('avatarColor')}</p>
            {/* p-1: room for the selection ring (ring-2 + offset-2 = 4px outside the swatch) */}
            <div className="flex flex-wrap justify-between gap-2 p-1">
                {AVATAR_COLORS.map(color => {
                    const selected = tempColorId === color.id;
                    return (
                        <button
                            key={color.id}
                            type="button"
                            aria-label={color.id}
                            aria-pressed={selected}
                            onClick={() => setTempColorId(color.id)}
                            className={cn(
                                'flex size-11 items-center justify-center rounded-full ring-offset-2 ring-offset-surface-container-high transition-all',
                                color.bg,
                                selected ? 'ring-2 ring-primary' : 'hover:scale-105',
                            )}
                        >
                            <span className={cn('size-3 rounded-full bg-current', color.text, !selected && 'opacity-0')} />
                        </button>
                    );
                })}
            </div>
        </Dialog>
    );
};
