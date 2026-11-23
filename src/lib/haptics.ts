import { NeurookNative, hasNative, type HapticType } from './native';
import { localStore } from '@/lib/storage';

/**
 * System haptics (Android View.performHapticFeedback via the NeurookNative plugin):
 * short, crisp clicks tuned by the device instead of raw vibration.
 * Respects the system "touch feedback" setting. No-op elsewhere.
 */
export class HapticsService {
  private enabled: boolean = false;
  private lastTap = 0;

  constructor() {
    this.enabled = localStorage.getItem('chess_haptics') === 'true';
  }

  isSupported() {
    return hasNative();
  }

  private play(type: HapticType) {
    if (!this.enabled || !this.isSupported()) return;
    NeurookNative.haptic({ type }).catch(e => console.warn('[Haptics]', e));
  }

  /** UI tap — lightest; throttled so fast taps don't buzz continuously */
  vibrateTouch() {
    const now = Date.now();
    if (now - this.lastTap < 80) return;
    this.lastTap = now;
    this.play('tap');
  }

  /** Piece picked up */
  vibratePiecePickup() { this.play('pickup'); }

  /** Piece dropped back / selection end */
  vibratePieceDrop() { this.play('tick'); }

  /** Piece moved — light tick */
  vibrateMove() { this.play('tick'); }

  /** Piece captured — firmer click */
  vibrateCapture() { this.play('capture'); }

  /** Check, game over */
  vibrateNotify() { this.play('reject'); }

  /** Win */
  vibrateSuccess() { this.play('confirm'); }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    localStore.setItem('chess_haptics', String(enabled));
  }

  isEnabled() {
    return this.enabled;
  }
}

export const hapticsService = new HapticsService();
