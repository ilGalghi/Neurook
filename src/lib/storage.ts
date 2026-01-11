/**
 * Storage Service - Provides cross-platform storage abstraction
 * Uses localStorage for web/Electron and Capacitor Preferences for mobile
 */

// Check if we're running in a Capacitor environment
const isCapacitor = (): boolean => {
    return typeof (window as any).Capacitor !== 'undefined';
};

// Capacitor Preferences wrapper - loaded dynamically when available
let capacitorPreferencesModule: any = null;
let loadAttempted = false;

const getCapacitorPreferences = async (): Promise<any | null> => {
    if (loadAttempted) return capacitorPreferencesModule;
    
    loadAttempted = true;
    
    if (!isCapacitor()) {
        return null;
    }
    
    try {
        // Dynamic import - this will only succeed if @capacitor/preferences is installed
        // Using string concatenation to prevent static analysis/bundler issues
        const modulePath = '@capacitor' + '/preferences';
        const module = await (Function('return import("' + modulePath + '")')() as Promise<any>);
        capacitorPreferencesModule = module.Preferences;
        console.log('Capacitor Preferences loaded successfully');
        return capacitorPreferencesModule;
    } catch {
        console.log('Capacitor Preferences not available, using localStorage');
        return null;
    }
};

export const storageService = {
    /**
     * Get a value from storage
     */
    async get<T>(key: string): Promise<T | null> {
        try {
            const Preferences = await getCapacitorPreferences();
            if (Preferences) {
                const { value } = await Preferences.get({ key });
                return value ? JSON.parse(value) : null;
            }
            
            // Fallback to localStorage
            const value = localStorage.getItem(key);
            return value ? JSON.parse(value) : null;
        } catch (error) {
            console.error('Storage get error:', error);
            return null;
        }
    },

    /**
     * Set a value in storage
     */
    async set<T>(key: string, value: T): Promise<void> {
        try {
            const serialized = JSON.stringify(value);
            
            const Preferences = await getCapacitorPreferences();
            if (Preferences) {
                await Preferences.set({ key, value: serialized });
                return;
            }
            
            // Fallback to localStorage
            localStorage.setItem(key, serialized);
        } catch (error) {
            console.error('Storage set error:', error);
        }
    },

    /**
     * Remove a value from storage
     */
    async remove(key: string): Promise<void> {
        try {
            const Preferences = await getCapacitorPreferences();
            if (Preferences) {
                await Preferences.remove({ key });
                return;
            }
            
            // Fallback to localStorage
            localStorage.removeItem(key);
        } catch (error) {
            console.error('Storage remove error:', error);
        }
    },

    /**
     * Clear all storage
     */
    async clear(): Promise<void> {
        try {
            const Preferences = await getCapacitorPreferences();
            if (Preferences) {
                await Preferences.clear();
                return;
            }
            
            // Fallback to localStorage
            localStorage.clear();
        } catch (error) {
            console.error('Storage clear error:', error);
        }
    }
};
