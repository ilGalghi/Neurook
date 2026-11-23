import { localStore } from '@/lib/storage';

type SoundName = 'move' | 'capture' | 'notify';

const BASE = import.meta.env.BASE_URL;
const SOUND_URLS: Record<SoundName, string> = {
  move: `${BASE}sounds/move.mp3`,
  capture: `${BASE}sounds/capture.mp3`,
  notify: `${BASE}sounds/notify.mp3`,
};

/** Resolve after `ms` with `false` — used to never wait forever on AudioContext.resume(). */
const timeout = (ms: number) => new Promise<false>(r => setTimeout(() => r(false), ms));

export class AudioService {
  private ctx: AudioContext | null = null;
  private buffers: Map<SoundName, AudioBuffer> = new Map();
  private muted: boolean = false;
  private loadPromise: Promise<void> | null = null;
  private unlockBound: (() => void) | null = null;

  constructor() {
    this.muted = localStorage.getItem('chess_muted') === 'true';
    console.log('[Audio] Initialized, muted:', this.muted);
    this.loadPromise = this.init();
  }

  private async init(): Promise<void> {
    try {
      // Create AudioContext — may start in 'suspended' state until user interaction
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      console.log('[Audio] AudioContext state:', this.ctx.state);

      // Set up unlock listener for autoplay policy
      this.setupUnlock();

      // Fetch and decode all sounds in parallel
      await this.preloadSounds();
    } catch (e) {
      console.error('[Audio] Failed to initialize AudioContext:', e);
    }
  }

  private async preloadSounds(): Promise<void> {
    if (!this.ctx) return;

    const soundFiles = SOUND_URLS;

    const entries = Object.entries(soundFiles) as [SoundName, string][];

    const results = await Promise.allSettled(
      entries.map(async ([name, path]) => {
        try {
          const response = await fetch(path);
          if (!response.ok) {
            throw new Error(`HTTP ${response.status} for ${path}`);
          }
          const arrayBuffer = await response.arrayBuffer();
          const audioBuffer = await this.ctx!.decodeAudioData(arrayBuffer);
          this.buffers.set(name, audioBuffer);
          console.log(`[Audio] Decoded: ${name} (${audioBuffer.duration.toFixed(2)}s)`);
        } catch (e) {
          console.error(`[Audio] Failed to load sound: ${name}`, e);
          throw e;
        }
      })
    );

    const loaded = results.filter(r => r.status === 'fulfilled').length;
    console.log(`[Audio] Preload complete: ${loaded}/${entries.length} sounds ready`);
  }

  /**
   * Resume the AudioContext on first user interaction.
   * Browsers require this before any audio can play.
   */
  /**
   * Keep the AudioContext running. Browsers / Android WebView start it
   * 'suspended' and suspend it again when the app goes to background, so the
   * listeners stay installed for the whole session (they are cheap no-ops while
   * the context is running).
   */
  private setupUnlock(): void {
    if (!this.ctx || this.unlockBound) return;

    const unlock = () => {
      if (this.ctx && this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => { /* will retry on next gesture */ });
      }
    };
    this.unlockBound = unlock;

    for (const event of ['pointerdown', 'touchend', 'keydown']) {
      window.addEventListener(event, unlock, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') unlock();
    });
  }

  /** Fallback when Web Audio is unavailable/suspended: plain HTMLAudioElement. */
  private playWithElement(sound: SoundName): void {
    try {
      const el = new Audio(SOUND_URLS[sound]);
      el.volume = 1;
      el.play().catch(() => { /* autoplay blocked: nothing else we can do */ });
    } catch { /* ignore */ }
  }

  async play(sound: SoundName): Promise<void> {
    if (this.muted) return;

    // Wait (briefly) for the initial load
    if (this.loadPromise) {
      await Promise.race([this.loadPromise.catch(() => {}), timeout(1500)]);
    }

    const buffer = this.buffers.get(sound);
    if (!this.ctx || !buffer) {
      this.playWithElement(sound);
      return;
    }

    // A suspended/interrupted context (autoplay policy, app resumed from background)
    // may never resume without a user gesture: never wait on it forever, otherwise
    // sounds pile up or are silently lost.
    if (this.ctx.state !== 'running') {
      const resumed = await Promise.race([this.ctx.resume().then(() => true).catch(() => false), timeout(200)]);
      if (!resumed || (this.ctx.state as string) !== 'running') {
        this.playWithElement(sound);
        return;
      }
    }

    try {
      // Source nodes are single-use
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.ctx.destination);
      source.start(0);
    } catch (e) {
      console.warn('[Audio] Error playing sound:', sound, e);
      this.playWithElement(sound);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    localStore.setItem('chess_muted', String(this.muted));
    console.log('[Audio] setMuted:', muted);
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  async waitForReady(): Promise<void> {
    if (this.loadPromise) {
      await this.loadPromise;
    }
  }

  getStatus(): Record<string, boolean> {
    const status: Record<string, boolean> = {};
    const names: SoundName[] = ['move', 'capture', 'notify'];
    for (const name of names) {
      status[name] = this.buffers.has(name);
    }
    return status;
  }
}

export const audioService = new AudioService();
