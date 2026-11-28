import { useTranslation } from 'react-i18next';
import { SelectField } from '@/components/m3';
import { appLanguage } from '@/i18n';
import type { BirthMonthDraft } from '@/lib/age';

const FIRST_YEAR = 1920;

/**
 * Month + year of birth, as two native selects with no default value,
 * with a note that the AI features are 18+ (see lib/age).
 */
export const BirthMonthField = ({ value, onChange }: {
    value: BirthMonthDraft;
    onChange: (value: BirthMonthDraft) => void;
}) => {
    const { t } = useTranslation();
    const monthName = new Intl.DateTimeFormat(appLanguage(), { month: 'long' });
    const months = Array.from({ length: 12 }, (_, i) => {
        const name = monthName.format(new Date(2000, i, 15));
        return name.charAt(0).toLocaleUpperCase() + name.slice(1);
    });
    const thisYear = new Date().getFullYear();
    const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, i) => thisYear - i);

    return (
        <div className="flex flex-col gap-1">
            <div className="flex gap-3">
                <SelectField
                    label={t('birthMonth')}
                    value={value.month ?? ''}
                    onChange={e => onChange({ ...value, month: e.target.value ? Number(e.target.value) : null })}
                    containerClassName="flex-[3]"
                    data-birth-month
                >
                    <option value="" disabled>—</option>
                    {months.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
                </SelectField>
                <SelectField
                    label={t('birthYear')}
                    value={value.year ?? ''}
                    onChange={e => onChange({ ...value, year: e.target.value ? Number(e.target.value) : null })}
                    containerClassName="flex-[2]"
                    data-birth-year
                >
                    <option value="" disabled>—</option>
                    {years.map(y => <option key={y} value={y}>{y}</option>)}
                </SelectField>
            </div>
            <p className="px-4 text-body-small text-on-surface-variant">{t('birthMonthHint')}</p>
        </div>
    );
};
