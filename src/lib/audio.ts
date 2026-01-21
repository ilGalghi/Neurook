type SoundName = 'move' | 'capture' | 'notify';

interface SoundState {
  audio: HTMLAudioElement;
  loaded: boolean;
  loading: Promise<void>;
}

export class AudioService {
  private sounds: Map<SoundName, SoundState> = new Map();
  private muted: boolean = false;
  private unlocked: boolean = false;
  private initPromise: Promise<void>;

  constructor() {
    this.muted = localStorage.getItem('chess_muted') === 'true';
    console.log('[Audio] Initialized, muted:', this.muted);
    this.initPromise = this.preloadSounds();
    this.setupUnlock();
  }

  private async preloadSounds(): Promise<void> {
    const soundFiles: Record<SoundName, string> = {
      move: '/sounds/move.mp3',
      capture: '/sounds/capture.mp3',
      notify: '/sounds/notify.mp3',
    };

    const loadPromises: Promise<void>[] = [];

    for (const [key, path] of Object.entries(soundFiles) as [SoundName, string][]) {
      const audio = new Audio();
      audio.preload = 'auto';
      
      const loadingPromise = new Promise<void>((resolve, reject) => {
        // Use canplaythrough to ensure enough data is buffered
        const onCanPlay = () => {
          const state = this.sounds.get(key);
          if (state) {
            state.loaded = true;
          }
          console.log(`[Audio] Sound loaded: ${key}`);
          cleanup();
          resolve();
        };

        const onError = (e: Event) => {
          console.error(`[Audio] Failed to load sound: ${key}`, e);
          cleanup();
          reject(new Error(`Failed to load ${key}`));
        };

        const cleanup = () => {
          audio.removeEventListener('canplaythrough', onCanPlay);
          audio.removeEventListener('error', onError);
        };

        audio.addEventListener('canplaythrough', onCanPlay, { once: true });
        audio.addEventListener('error', onError, { once: true });
        
        // Set source after adding listeners
        audio.src = path;
        audio.load();

        // Timeout fallback - if loading takes too long, resolve anyway
        // The audio might still load later
        setTimeout(() => {
          const state = this.sounds.get(key);
          if (state && !state.loaded) {
            console.warn(`[Audio] Sound loading timeout for: ${key}, will retry on play`);
            cleanup();
            resolve();
          }
        }, 5000);
      });

      this.sounds.set(key, {
        audio,
        loaded: false,
        loading: loadingPromise
      });

      loadPromises.push(loadingPromise.catch(() => {
        // Don't reject the entire preload, just mark as failed
        console.warn(`[Audio] Continuing despite failed load: ${key}`);
      }));
    }

    await Promise.all(loadPromises);
    console.log('[Audio] All sounds preload attempted');
  }

  // On mobile, audio needs to be "unlocked" by user interaction
  private setupUnlock() {
    const unlock = async () => {
      if (this.unlocked) return;
      
      // Wait for sounds to be loaded first
      await this.initPromise;
      
      // Play all sounds at volume 0 to unlock them
      const unlockPromises: Promise<void>[] = [];
      
      for (const [name, state] of this.sounds) {
        if (!state.loaded) {
          console.log(`[Audio] Skipping unlock for unloaded sound: ${name}`);
          continue;
        }
        
        const audio = state.audio;
        const originalVolume = audio.volume;
        audio.volume = 0;
        
        const promise = audio.play()
          .then(() => {
            audio.pause();
            audio.currentTime = 0;
            audio.volume = originalVolume;
          })
          .catch((e) => {
            console.warn(`[Audio] Failed to unlock sound: ${name}`, e);
            audio.volume = originalVolume;
          });
        
        unlockPromises.push(promise);
      }
      
      await Promise.all(unlockPromises);
      this.unlocked = true;
      console.log('[Audio] Unlocked by user interaction');
      
      // Remove listeners after unlock
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('click', unlock);
    };

    window.addEventListener('touchstart', unlock, { once: true });
    window.addEventListener('click', unlock, { once: true });
  }

  async play(sound: SoundName): Promise<void> {
    if (this.muted) {
      console.log('[Audio] Skipped:', sound, '(muted)');
      return;
    }
    
    const state = this.sounds.get(sound);
    if (!state) {
      console.warn('[Audio] Sound not found:', sound);
      return;
    }

    // If sound not loaded yet, wait for it (with timeout)
    if (!state.loaded) {
      console.log(`[Audio] Waiting for sound to load: ${sound}`);
      try {
        await Promise.race([
          state.loading,
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Timeout')), 2000)
          )
        ]);
      } catch (e) {
        console.warn(`[Audio] Could not wait for sound: ${sound}`, e);
        // Try to play anyway
      }
    }

    const audio = state.audio;
    
    try {
      // Clone the audio to allow overlapping sounds
      const clone = audio.cloneNode() as HTMLAudioElement;
      clone.volume = audio.volume;
      
      // Set source explicitly on clone for better compatibility
      clone.src = audio.src;
      
      await clone.play();
    } catch (e) {
      console.warn('[Audio] Error playing cloned sound:', sound, e);
      
      // Fallback: try original audio
      try {
        audio.currentTime = 0;
        await audio.play();
      } catch (fallbackError) {
        console.warn('[Audio] Fallback also failed:', sound, fallbackError);
      }
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    localStorage.setItem('chess_muted', String(this.muted));
    console.log('[Audio] setMuted:', muted);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  // Utility method to check if sounds are ready
  async waitForReady(): Promise<void> {
    await this.initPromise;
  }

  // Get loading status for debugging
  getStatus(): Record<string, boolean> {
    const status: Record<string, boolean> = {};
    for (const [name, state] of this.sounds) {
      status[name] = state.loaded;
    }
    return status;
  }
}

export const audioService = new AudioService();

