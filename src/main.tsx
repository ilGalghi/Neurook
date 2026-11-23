import { initStorage } from '@/lib/storage';

// On Android the saved data is reconciled with Capacitor Preferences before any
// module reads its settings (theme, language, sounds); instant on web and desktop.
initStorage().finally(() => import('./root.tsx'));
