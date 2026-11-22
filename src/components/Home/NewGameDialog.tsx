import { useTranslation } from 'react-i18next';
import { Button, Dialog, SelectField } from '@/components/m3';
import { DIFFICULTY_OPTIONS, difficultyLabel } from '@/lib/chess/eval';

interface NewGameDialogProps {
    open: boolean;
    difficulty: number;
    onDifficultyChange: (d: number) => void;
    onSelectColor: (color: 'w' | 'b') => void;
    onClose: () => void;
}

/** Difficulty select + color choice (used by the dialog and the Play lobby). */
export const NewGameForm = ({ difficulty, onDifficultyChange, onSelectColor }: Pick<NewGameDialogProps, 'difficulty' | 'onDifficultyChange' | 'onSelectColor'>) => {
    const { t } = useTranslation();
    return (
        <div className="flex flex-col gap-5">
            <SelectField
                label={t('skillLevel')}
                leadingIcon="smart_toy"
                value={difficulty}
                onChange={(e) => onDifficultyChange(Number(e.target.value))}
            >
                {DIFFICULTY_OPTIONS.map(v => (
                    <option key={v} value={v}>{difficultyLabel(v, t)}</option>
                ))}
            </SelectField>

            <div className="grid grid-cols-3 gap-3">
                {([
                    { color: 'w' as const, glyph: '♔', label: t('white') || 'Bianco', sub: t('movesFirst') },
                    { color: 'random' as const, glyph: '⚄', label: t('randomColor'), sub: t('randomColorDesc') },
                    { color: 'b' as const, glyph: '♚', label: t('black'), sub: t('movesSecond') },
                ]).map(opt => (
                    <button
                        key={opt.color}
                        type="button"
                        data-color={opt.color}
                        onClick={() => onSelectColor(opt.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : opt.color)}
                        className={
                            'state-layer flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-4 transition-shadow hover:shadow-elevation-1 ' +
                            (opt.color === 'w'
                                ? 'bg-primary-container text-on-primary-container'
                                : opt.color === 'b' ? 'bg-surface-container-highest text-on-surface' : 'bg-tertiary-container text-on-tertiary-container')
                        }
                    >
                        <span className="text-5xl leading-none">{opt.glyph}</span>
                        <span className="mt-2 text-title-small">{opt.label}</span>
                        <span className="text-body-small opacity-80">{opt.sub}</span>
                    </button>
                ))}
            </div>
        </div>
    );
};

/** Color & difficulty picker shown before a new game. */
export const NewGameDialog = ({ open, difficulty, onDifficultyChange, onSelectColor, onClose }: NewGameDialogProps) => {
    const { t } = useTranslation();
    return (
        <Dialog
            open={open}
            onClose={onClose}
            icon="chess"
            headline={t('chooseColor')}
            supportingText={t('chooseColorDesc')}
            className="max-w-[440px]"
            actions={<Button variant="text" onClick={onClose}>{t('cancel') || 'Annulla'}</Button>}
        >
            <div className="pt-2">
                <NewGameForm difficulty={difficulty} onDifficultyChange={onDifficultyChange} onSelectColor={onSelectColor} />
            </div>
        </Dialog>
    );
};
