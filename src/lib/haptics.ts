import { Haptics, ImpactStyle } from '@capacitor/haptics';

export class HapticsService {
  private enabled: boolean = false;

  constructor() {
    // Only enable by default on mobile, and ensure it's not desktop
    this.enabled = localStorage.getItem('chess_haptics') === 'true';
    console.log('[Haptics] Initialized, enabled:', this.enabled, 'supported:', this.isSupported());
  }

  isSupported() {
    // Capacitor runs in a WebView, so we check if we're on mobile
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    return isMobile;
  }

  // Light haptic feedback - the most subtle impact style
  private async triggerHaptic() {
    if (!this.enabled) {
      console.log('[Haptics] Skipped: disabled');
      return;
    }
    if (!this.isSupported()) {
      console.log('[Haptics] Skipped: not supported');
      return;
    }
    
    try {
      console.log('[Haptics] Triggering light impact...');
      await Haptics.impact({ style: ImpactStyle.Light });
      console.log('[Haptics] Success');
    } catch (e) {
      console.error('[Haptics] Error:', e);
    }
  }

  // All haptic methods use the same light, professional feedback
  async vibrateTouch() {
    await this.triggerHaptic();
  }

  async vibrateMove() {
    await this.triggerHaptic();
  }

  async vibrateCapture() {
    await this.triggerHaptic();
  }

  async vibrateNotify() {
    await this.triggerHaptic();
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    localStorage.setItem('chess_haptics', String(this.enabled));
    console.log('[Haptics] setEnabled:', enabled);
  }

  isEnabled() {
    return this.enabled;
  }
}

export const hapticsService = new HapticsService();
