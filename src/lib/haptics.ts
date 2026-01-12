import { Haptics, ImpactStyle } from '@capacitor/haptics';

export class HapticsService {
  private enabled: boolean = false;

  constructor() {
    // Only enable by default on mobile, and ensure it's not desktop
    this.enabled = localStorage.getItem('chess_haptics') === 'true';
  }

  isSupported() {
    // Simple check: most desktop browsers support vibrate API but don't vibrate.
    // We want to be strict: only vibrate if we are on a mobile device.
    // Using simple User Agent check as lightweight solution for detecting mobile environment vs desktop.
    // Capacitor's Haptics plugin works fine in WebView.
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    return isMobile;
  }

  // Micro vibration for general UI interactions
  // Using selectionStart which often provides a crisper "tick" on Android/iOS
  async vibrateTouch() {
    if (!this.enabled || !this.isSupported()) return;
    try {
        await Haptics.selectionStart();
    } catch (e) {
        // Fallback or ignore
    }
  }

  // Light vibration for moves
  async vibrateMove() {
    if (!this.enabled || !this.isSupported()) return;
    try {
        await Haptics.impact({ style: ImpactStyle.Light });
    } catch (e) {
        // Fallback
    }
  }

  // Medium vibration for captures
  async vibrateCapture() {
    if (!this.enabled || !this.isSupported()) return;
    try {
        await Haptics.impact({ style: ImpactStyle.Medium });
    } catch (e) {
        // Fallback
    }
  }

  // Heavy vibration for game over / check
  async vibrateNotify() {
    if (!this.enabled || !this.isSupported()) return;
    try {
        await Haptics.impact({ style: ImpactStyle.Heavy });
    } catch (e) {
        // Fallback
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    localStorage.setItem('chess_haptics', String(this.enabled));
  }

  isEnabled() {
    return this.enabled;
  }
}

export const hapticsService = new HapticsService();
