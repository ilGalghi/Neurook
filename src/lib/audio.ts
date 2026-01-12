export class AudioService {
  private sounds: Record<string, HTMLAudioElement> = {};
  private muted: boolean = false;
  private unlocked: boolean = false;

  constructor() {
    this.muted = localStorage.getItem('chess_muted') === 'true';
    console.log('[Audio] Initialized, muted:', this.muted);
    this.preloadSounds();
    this.setupUnlock();
  }

  private preloadSounds() {
    const soundFiles = {
      move: '/sounds/move.mp3',
      capture: '/sounds/capture.mp3',
      notify: '/sounds/notify.mp3',
    };

    Object.entries(soundFiles).forEach(([key, path]) => {
      const audio = new Audio(path);
      audio.preload = 'auto';
      // Load the audio
      audio.load();
      this.sounds[key] = audio;
    });
    
    console.log('[Audio] Sounds preloaded');
  }

  // On mobile, audio needs to be "unlocked" by user interaction
  private setupUnlock() {
    const unlock = () => {
      if (this.unlocked) return;
      
      // Play all sounds at volume 0 to unlock them
      Object.values(this.sounds).forEach(audio => {
        const originalVolume = audio.volume;
        audio.volume = 0;
        audio.play().then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.volume = originalVolume;
        }).catch(() => {
          // Ignore errors
        });
      });
      
      this.unlocked = true;
      console.log('[Audio] Unlocked by user interaction');
      
      // Remove listeners after unlock
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('click', unlock);
    };

    window.addEventListener('touchstart', unlock, { once: true });
    window.addEventListener('click', unlock, { once: true });
  }

  play(sound: 'move' | 'capture' | 'notify') {
    if (this.muted) {
      console.log('[Audio] Skipped:', sound, '(muted)');
      return;
    }
    
    const audio = this.sounds[sound];
    if (audio) {
      // Clone the audio to allow overlapping sounds
      const clone = audio.cloneNode() as HTMLAudioElement;
      clone.volume = audio.volume;
      clone.play().catch(e => {
        console.warn('[Audio] Error playing sound:', sound, e);
        // Fallback: try original audio
        audio.currentTime = 0;
        audio.play().catch(() => {});
      });
    } else {
      console.warn('[Audio] Sound not found:', sound);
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
}

export const audioService = new AudioService();

