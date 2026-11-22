import { useTranslation } from 'react-i18next';
import { Chip, CircularProgress } from '@/components/m3';
import { useMainOpenings } from '@/hooks/useMainOpenings';
import { localOpeningName } from '@/lib/chess/openingNames';

/** Multi-select of the main openings, split into White openings and Black defences. */
export const RepertoirePicker = ({ selected, onToggle }: {
    selected: ReadonlySet<string>;
    onToggle: (name: string, owner: 'w' | 'b') => void;
}) => {
    const { t } = useTranslation();
    const main = useMainOpenings();
    if (!main) return <div className="flex justify-center py-6"><CircularProgress /></div>;

    return (
        <div className="flex flex-col gap-5">
            {(['w', 'b'] as const).map(owner => (
                <section key={owner} className="flex flex-col gap-2">
                    <p className="flex items-center gap-2 text-title-small text-on-surface">
                        <span className={'inline-block size-3 rounded-full border border-outline ' + (owner === 'w' ? 'bg-white' : 'bg-neutral-900')} />
                        {owner === 'w' ? t('repertoireAsWhite') : t('repertoireAsBlack')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {main.filter(o => o.owner === owner)
                            .sort((a, b) => localOpeningName(a.name).localeCompare(localOpeningName(b.name)))
                            .map(o => (
                                <Chip
                                    key={o.name}
                                    kind="filter"
                                    selected={selected.has(o.name)}
                                    onClick={() => onToggle(o.name, owner)}
                                    className="h-auto min-h-8 py-1 text-left"
                                >
                                    {localOpeningName(o.name)}
                                </Chip>
                            ))}
                    </div>
                </section>
            ))}
        </div>
    );
};
