export class AudioManager {
  private muted = false;
  private unlocked = false;
  private sounds = new Map<string, HTMLAudioElement>();

  constructor() {
    if (typeof window !== 'undefined') {
      const paths: Record<string, string> = {
        scan: './assets/audio/scan-ok.ogg',
        error: './assets/audio/scan-error.ogg',
        click: './assets/audio/ui-click.ogg',
        complete: './assets/audio/task-complete.ogg',
      };
      for (const [key, src] of Object.entries(paths)) {
        const audio = new Audio(src);
        audio.preload = 'none';
        audio.volume = 0.45;
        this.sounds.set(key, audio);
      }
    }
  }

  unlock(): void {
    this.unlocked = true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  setVolume(volume: number): void {
    for (const sound of this.sounds.values()) sound.volume = Math.max(0, Math.min(1, volume));
  }

  isMuted(): boolean {
    return this.muted;
  }

  play(key: 'scan' | 'error' | 'click' | 'complete'): void {
    if (this.muted || !this.unlocked) return;
    const audio = this.sounds.get(key);
    if (!audio) return;
    try {
      audio.currentTime = 0;
      void audio.play().catch(() => {
        // Ignore autoplay restriction errors
      });
    } catch {
      // Ignore in headless/test environments
    }
  }
}
