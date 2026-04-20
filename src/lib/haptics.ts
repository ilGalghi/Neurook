import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';


export class HapticsService {
  private enabled: boolean = false;

  constructor() {
    this.enabled = localStorage.getItem('chess_haptics') === 'true';
  }

  isSupported() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }

  private async impact(style: ImpactStyle) {
    if (!this.enabled || !this.isSupported()) return;
    try {
      await Haptics.impact({ style });
    } catch (e) {
      console.warn('[Haptics]', e);
    }
  }

  private async notification(type: NotificationType) {
    if (!this.enabled || !this.isSupported()) return;
    try {
      await Haptics.notification({ type });
    } catch (e) {
      console.warn('[Haptics]', e);
    }
  }

  /** UI tap — subtle */
  async vibrateTouch() {
    await this.impact(ImpactStyle.Light);
  }

  /** Piece picked up — start selection feedback */
  async vibratePiecePickup() {
    if (!this.enabled || !this.isSupported()) return;
    try { await Haptics.selectionStart(); } catch (e) { console.warn('[Haptics]', e); }
  }

  /** Piece dropped — end selection feedback */
  async vibratePieceDrop() {
    if (!this.enabled || !this.isSupported()) return;
    try { await Haptics.selectionEnd(); } catch (e) { console.warn('[Haptics]', e); }
  }

  /** Piece moved — light click */
  async vibrateMove() {
    await this.impact(ImpactStyle.Light);
  }

  /** Piece captured — medium thud */
  async vibrateCapture() {
    await this.impact(ImpactStyle.Medium);
  }

  /** Game event (check, game over) — notification pattern */
  async vibrateNotify() {
    await this.notification(NotificationType.Warning);
  }

  /** Success event (win) */
  async vibrateSuccess() {
    await this.notification(NotificationType.Success);
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    localStorage.setItem('chess_haptics', String(enabled));
  }

  isEnabled() {
    return this.enabled;
  }
}

export const hapticsService = new HapticsService();
