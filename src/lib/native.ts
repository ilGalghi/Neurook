import { Capacitor, registerPlugin } from '@capacitor/core';

/** Haptic kinds, mapped to Android HapticFeedbackConstants in CaissaNativePlugin.java. */
export type HapticType = 'tap' | 'pickup' | 'tick' | 'capture' | 'confirm' | 'reject';

interface CaissaNativePlugin {
    haptic(options: { type: HapticType }): Promise<{ performed: boolean }>;
    getSystemColors(): Promise<{ supported: boolean; accent?: string }>;
}

/** Local Capacitor plugin (native/caissa-native), Android only. */
export const CaissaNative = registerPlugin<CaissaNativePlugin>('CaissaNative');

export const hasNative = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('CaissaNative');

/** Material You wallpaper accent (Android 12+), or null. */
export const getSystemAccent = async (): Promise<string | null> => {
    if (!hasNative()) return null;
    try {
        const r = await CaissaNative.getSystemColors();
        return r.supported && r.accent ? r.accent : null;
    } catch {
        return null;
    }
};
