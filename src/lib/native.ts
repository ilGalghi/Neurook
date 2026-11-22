import { Capacitor, registerPlugin } from '@capacitor/core';

/** Haptic kinds, mapped to Android HapticFeedbackConstants in NeurookNativePlugin.java. */
export type HapticType = 'tap' | 'pickup' | 'tick' | 'capture' | 'confirm' | 'reject';

interface NeurookNativePlugin {
    haptic(options: { type: HapticType }): Promise<{ performed: boolean }>;
    getSystemColors(): Promise<{ supported: boolean; accent?: string }>;
}

/** Local Capacitor plugin (native/neurook-native), Android only. */
export const NeurookNative = registerPlugin<NeurookNativePlugin>('NeurookNative');

export const hasNative = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('NeurookNative');

/** Material You wallpaper accent (Android 12+), or null. */
export const getSystemAccent = async (): Promise<string | null> => {
    if (!hasNative()) return null;
    try {
        const r = await NeurookNative.getSystemColors();
        return r.supported && r.accent ? r.accent : null;
    } catch {
        return null;
    }
};
