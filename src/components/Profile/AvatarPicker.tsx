import React from 'react';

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

// Color options for avatar background
export const AVATAR_COLORS = [
    { id: 'blue', bg: 'from-blue-500/20 to-cyan-500/20', text: 'text-blue-500' },
    { id: 'purple', bg: 'from-purple-500/20 to-pink-500/20', text: 'text-purple-500' },
    { id: 'green', bg: 'from-green-500/20 to-emerald-500/20', text: 'text-green-500' },
    { id: 'orange', bg: 'from-orange-500/20 to-yellow-500/20', text: 'text-orange-500' },
    { id: 'red', bg: 'from-red-500/20 to-rose-500/20', text: 'text-red-500' },
    { id: 'teal', bg: 'from-teal-500/20 to-cyan-500/20', text: 'text-teal-500' },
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
        sm: 'w-10 h-10',
        md: 'w-16 h-16',
        lg: 'w-24 h-24'
    };

    return (
        <div className={`${sizeClasses[size]} rounded-full bg-gradient-to-br ${color.bg} flex items-center justify-center ${className}`}>
            <div className={`${size === 'sm' ? 'w-6 h-6' : size === 'md' ? 'w-10 h-10' : 'w-16 h-16'} ${color.text}`}>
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
    const [tempAvatarId, setTempAvatarId] = React.useState(selectedAvatarId);
    const [tempColorId, setTempColorId] = React.useState(selectedColorId);

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div className="bg-card border rounded-xl p-6 max-w-md w-full max-h-[80vh] overflow-auto">
                <h3 className="text-lg font-bold mb-4">Choose Avatar</h3>
                
                {/* Preview */}
                <div className="flex justify-center mb-6">
                    <AvatarDisplay avatarId={tempAvatarId} colorId={tempColorId} size="lg" />
                </div>

                {/* Avatar Selection */}
                <p className="text-sm font-medium mb-2 text-muted-foreground">Icon</p>
                <div className="grid grid-cols-4 gap-2 mb-4">
                    {AVATAR_OPTIONS.map(avatar => (
                        <button
                            key={avatar.id}
                            onClick={() => setTempAvatarId(avatar.id)}
                            className={`p-3 rounded-lg border-2 transition-all ${
                                tempAvatarId === avatar.id 
                                    ? 'border-primary bg-primary/10' 
                                    : 'border-transparent bg-muted/50 hover:bg-muted'
                            }`}
                        >
                            <div className="w-8 h-8 mx-auto text-foreground">
                                {avatar.svg}
                            </div>
                        </button>
                    ))}
                </div>

                {/* Color Selection */}
                <p className="text-sm font-medium mb-2 text-muted-foreground">Color</p>
                <div className="flex gap-2 mb-6 justify-center">
                    {AVATAR_COLORS.map(color => (
                        <button
                            key={color.id}
                            onClick={() => setTempColorId(color.id)}
                            className={`w-10 h-10 rounded-full bg-gradient-to-br ${color.bg} border-2 transition-all ${
                                tempColorId === color.id 
                                    ? 'border-primary scale-110' 
                                    : 'border-transparent hover:scale-105'
                            }`}
                        />
                    ))}
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                    <button
                        onClick={onClose}
                        className="flex-1 px-4 py-2 rounded-lg border bg-background hover:bg-muted transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => {
                            onSelect(tempAvatarId, tempColorId);
                            onClose();
                        }}
                        className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                    >
                        Save
                    </button>
                </div>
            </div>
        </div>
    );
};
