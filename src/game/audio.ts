/**
 * Procedural Web Audio API sound effects & gentle cozy pond chime loop
 * matching GDD §7.7 sound directions. Zero external audio assets needed.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private lastReelTick = 0;

  private unlocked = false;

  setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.stopMusic();
    } else if (this.ctx && this.unlocked) {
      this.startMusic();
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    this.unlocked = true;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && !this.bgmTimer) {
      this.startMusic();
    }
  }

  private getCtx(): AudioContext | null {
    if (!this.soundEnabled || !this.unlocked) return null;
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    delay = 0
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private playNoiseBurst(duration: number, filterFreq: number, gainPeak = 0.08, delay = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + delay);
    filter.Q.setValueAtTime(1.6, ctx.currentTime + delay);
    const gain = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    gain.gain.setValueAtTime(gainPeak, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
  }

  playClick(): void {
    const pitch = 520 + (Math.random() - 0.5) * 40;
    this.playTone(pitch, pitch * 1.18, 0.07, 'triangle', 0.1);
  }

  playCast(): void {
    this.playNoiseBurst(0.18, 1200, 0.07);
    this.playTone(320, 680, 0.16, 'sine', 0.09);
  }

  playSplash(big = false): void {
    this.playNoiseBurst(big ? 0.24 : 0.14, big ? 780 : 1150, big ? 0.11 : 0.06);
    this.playTone(big ? 280 : 420, big ? 130 : 210, big ? 0.18 : 0.1, 'sine', big ? 0.11 : 0.07);
  }

  playNibble(): void {
    this.playTone(540, 720, 0.09, 'sine', 0.07);
  }

  playBite(): void {
    this.playTone(784, 880, 0.1, 'triangle', 0.16);
    this.playTone(1046, 1175, 0.16, 'triangle', 0.18, 0.08);
    this.playSplash(false);
  }

  playReelTick(tension: number): void {
    const now = performance.now();
    if (now - this.lastReelTick < 110) return;
    this.lastReelTick = now;
    const base = 260 + tension * 3.4;
    this.playTone(base, base * 1.1, 0.045, 'triangle', 0.055);
  }

  playCatch(isRare = false, isLegendary = false): void {
    if (isLegendary) {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, idx) => this.playTone(n, n, 0.28, 'triangle', 0.14, idx * 0.07));
      return;
    }
    if (isRare) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => this.playTone(n, n, 0.22, 'triangle', 0.13, idx * 0.065));
      return;
    }
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0.13);
    this.playTone(659.25, 659.25, 0.14, 'triangle', 0.13, 0.07);
    this.playTone(783.99, 783.99, 0.2, 'triangle', 0.15, 0.14);
  }

  playFail(): void {
    this.playTone(390, 290, 0.14, 'sawtooth', 0.07);
    this.playTone(280, 170, 0.24, 'triangle', 0.1, 0.11);
  }

  playCountdown(go = false): void {
    if (go) {
      this.playTone(880, 1046, 0.26, 'triangle', 0.16);
    } else {
      this.playTone(523, 523, 0.12, 'triangle', 0.12);
    }
  }

  playVictory(): void {
    const melody = [
      { f: 523.25, t: 0, d: 0.14 },
      { f: 659.25, t: 0.12, d: 0.14 },
      { f: 783.99, t: 0.24, d: 0.14 },
      { f: 1046.5, t: 0.36, d: 0.38 },
    ];
    melody.forEach((m) => this.playTone(m.f, m.f, m.d, 'triangle', 0.15, m.t));
  }

  startMusic(): void {
    if (this.bgmTimer || !this.musicEnabled || typeof window === 'undefined') return;
    // Gentle pentatonic kalimba-like pond melody
    const pattern = [523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 440.0];
    this.bgmTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const freq = pattern[this.bgmStep % pattern.length];
      this.bgmStep += 1;
      if (freq > 0) {
        const ctx = this.ctx;
        const t0 = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.028, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.45);
      }
    }, 460);
  }

  stopMusic(): void {
    if (this.bgmTimer) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audioEngine = new AudioEngine();
