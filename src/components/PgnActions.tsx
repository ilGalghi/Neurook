import type React from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@/components/m3';
import { copyPgnWithFeedback, exportPgnWithFeedback, isAndroid } from '@/lib/exportPgn';

/**
 * "Copy PGN" + "Download PGN" buttons (download is hidden on Android, where
 * files are awkward: copying is the natural action there).
 */
export const PgnActions = ({ getPgn, small, filename }: { getPgn: () => string; small?: boolean; filename?: string }) => {
    const { t } = useTranslation();
    const sizeProps = small ? { size: 'sm' as const, iconSize: 18 } : {};
    const run = (e: React.MouseEvent, fn: (pgn: string) => Promise<void>) => {
        e.stopPropagation();
        fn(getPgn());
    };
    return (
        <>
            <IconButton icon="content_copy" label={t('copyPgn', 'Copia PGN')} onClick={(e) => run(e, copyPgnWithFeedback)} {...sizeProps} />
            {!isAndroid() && (
                <IconButton icon="download" label={t('downloadPgn')} onClick={(e) => run(e, pgn => exportPgnWithFeedback(pgn, filename))} {...sizeProps} />
            )}
        </>
    );
};
