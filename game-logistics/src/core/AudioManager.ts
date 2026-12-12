type WarehouseLoop = 'ambience' | 'motor' | 'rollers';

export class AudioManager {
  private muted = false;
  private unlocked = false;
  private volume = .45;
  private loops = new Map<WarehouseLoop, HTMLAudioElement>();
  private sounds = new Map<string, HTMLAudioElement>();

  constructor() {
    if (typeof window !== 'undefined') {
      const paths: Record<string, string> = {
        scan: './assets/audio/scan-ok.ogg',
        error: './assets/audio/scan-error.ogg',
        click: './assets/audio/ui-click.ogg',
        complete: './assets/audio/task-complete.ogg',
      };
      const loops = {
        ambience: 'warehouse-ambience', motor: 'forklift-motor', rollers: 'roller-motor',
      } as const;
      for (const key of Object.keys(loops) as WarehouseLoop[]) {
        const audio = new Audio(`./assets/audio/${loops[key]}.ogg`);
        audio.preload = 'none';
        audio.loop = true;
        this.loops.set(key, audio);
      }
      for (const [key, src] of Object.entries(paths)) {
        const audio = new Audio(src);
        audio.preload = 'none';
        audio.volume = 0.45;
        this.sounds.set(key, audio);
      }
    }
  }

  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    this.updateLoop('ambience', .19);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.suspend();
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    for (const sound of this.sounds.values()) sound.volume = this.volume;
  }

  private updateLoop(key: WarehouseLoop, gain: number, rate = 1): void {
    const loop = this.loops.get(key);
    if (!loop) return;
    if (!this.unlocked || this.muted || this.volume === 0 || gain === 0) {
      if (!loop.paused) loop.pause();
      return;
    }
    loop.volume = this.volume * gain;
    loop.playbackRate = rate;
    if (loop.paused) void loop.play().catch(() => {});
  }

  updateWarehouse(active: boolean, driving: boolean, speed: number, rollers: boolean): void {
    this.updateLoop('ambience', active ? .19 : 0);
    this.updateLoop('motor', active && driving ? .18 + speed * .13 : 0, .85 + speed * .19);
    this.updateLoop('rollers', rollers ? .29 : 0);
  }

  suspend(): void {
    for (const sound of [...this.loops.values(), ...this.sounds.values()]) sound.pause();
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
