type SoundName = 'move' | 'capture' | 'notify';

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

    const soundFiles: Record<SoundName, string> = {
      move: '/sounds/move.mp3',
      capture: '/sounds/capture.mp3',
      notify: '/sounds/notify.mp3',
    };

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
  private setupUnlock(): void {
    if (!this.ctx) return;

    // Already running — no unlock needed
    if (this.ctx.state === 'running') {
      console.log('[Audio] AudioContext already running, no unlock needed');
      return;
    }

    const unlock = () => {
      if (!this.ctx || this.ctx.state === 'running') {
        this.removeUnlockListeners();
        return;
      }

      this.ctx.resume().then(() => {
        console.log('[Audio] AudioContext unlocked (resumed)');
        this.removeUnlockListeners();
      }).catch(e => {
        console.warn('[Audio] Failed to resume AudioContext:', e);
      });
    };

    this.unlockBound = unlock;

    // Listen on multiple events to maximize the chance of unlocking
    const events = ['touchstart', 'touchend', 'mousedown', 'click', 'keydown'];
    for (const event of events) {
      window.addEventListener(event, unlock, { capture: true, passive: true });
    }
  }

  private removeUnlockListeners(): void {
    if (!this.unlockBound) return;

    const events = ['touchstart', 'touchend', 'mousedown', 'click', 'keydown'];
    for (const event of events) {
      window.removeEventListener(event, this.unlockBound, { capture: true } as EventListenerOptions);
    }
    this.unlockBound = null;
  }

  async play(sound: SoundName): Promise<void> {
    if (this.muted) return;

    // Wait for initialization if still loading
    if (this.loadPromise) {
      try {
        await this.loadPromise;
      } catch {
        // Initialization failed, but we can still try
      }
    }

    if (!this.ctx) {
      console.warn('[Audio] No AudioContext available');
      return;
    }

    // Try to resume if suspended (e.g., unlock hasn't happened yet)
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        console.warn('[Audio] Could not resume AudioContext');
        return;
      }
    }

    const buffer = this.buffers.get(sound);
    if (!buffer) {
      console.warn('[Audio] Sound buffer not found:', sound);
      return;
    }

    try {
      // Create a new source node each time (they are single-use)
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.ctx.destination);
      source.start(0);
    } catch (e) {
      console.warn('[Audio] Error playing sound:', sound, e);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    localStorage.setItem('chess_muted', String(this.muted));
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
