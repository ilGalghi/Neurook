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
            className="max-w-[420px]"
            actions={<Button variant="text" onClick={onClose}>{t('cancel') || 'Annulla'}</Button>}
        >
            <div className="flex flex-col gap-5 pt-2">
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

                <div className="grid grid-cols-2 gap-3">
                    {([
                        { color: 'w' as const, glyph: '♔', label: t('white') || 'Bianco', sub: null },
                        { color: 'b' as const, glyph: '♚', label: t('black'), sub: t('movesSecond') },
                    ]).map(opt => (
                        <button
                            key={opt.color}
                            type="button"
                            onClick={() => onSelectColor(opt.color)}
                            className={
                                'state-layer flex flex-col items-center justify-center gap-1 rounded-lg px-3 py-5 transition-shadow hover:shadow-elevation-1 ' +
                                (opt.color === 'w'
                                    ? 'bg-primary-container text-on-primary-container'
                                    : 'bg-surface-container-highest text-on-surface')
                            }
                        >
                            <span className="text-6xl leading-none">{opt.glyph}</span>
                            <span className="mt-2 text-title-medium">{opt.label}</span>
                            <span className={'text-body-small opacity-80 ' + (opt.sub ? '' : 'invisible')} aria-hidden={!opt.sub}>
                                {opt.sub ?? t('movesSecond')}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </Dialog>
    );
};
