import { useEffect, useState } from 'react';
import { loadOpenings, type MainOpening } from '@/lib/chess/openingExplorer';

/** Main openings, loaded once (the openings database is a lazy chunk). */
export const useMainOpenings = () => {
    const [main, setMain] = useState<MainOpening[] | null>(null);
    useEffect(() => { loadOpenings().then(db => setMain(db.main)).catch(() => setMain([])); }, []);
    return main;
};
