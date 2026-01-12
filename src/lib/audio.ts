export class AudioService {
  private sounds: Record<string, HTMLAudioElement> = {};
  private muted: boolean = false;

  constructor() {
    this.muted = localStorage.getItem('chess_muted') === 'true';
    this.preloadSounds();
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
      this.sounds[key] = audio;
    });
  }

  play(sound: 'move' | 'capture' | 'notify') {
    if (this.muted) return;
    const audio = this.sounds[sound];
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(e => console.warn("Error playing sound:", e));
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    localStorage.setItem('chess_muted', String(this.muted));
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
