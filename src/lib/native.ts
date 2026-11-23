import { Capacitor, registerPlugin } from '@capacitor/core';

/** Haptic kinds, mapped to Android HapticFeedbackConstants in NeurookNativePlugin.java. */
export type HapticType = 'tap' | 'pickup' | 'tick' | 'capture' | 'confirm' | 'reject';

interface NeurookNativePlugin {
    haptic(options: { type: HapticType }): Promise<{ performed: boolean }>;
    getSystemColors(): Promise<{ supported: boolean; accent?: string }>;
    /** System "save as" picker; saved = false when the user cancels. */
    saveTextFile(options: { filename: string; mimeType: string; data: string }): Promise<{ saved: boolean }>;
    /** System file picker; cancelled = true when the user backs out. */
    openTextFile(): Promise<{ cancelled: boolean; data?: string }>;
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
