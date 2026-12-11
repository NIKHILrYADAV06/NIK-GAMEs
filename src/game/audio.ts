import type { GameAudioEvent } from "./types";

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export class RaceAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private muted: boolean;

  constructor(muted = false) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.65, now, 0.03);
    }
    if (muted) {
      this.setEngine(0, false, false);
    }
  }

  unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.65;
        this.master.connect(this.ctx.destination);
        this.createNoiseBuffer();
        this.createEngine();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.7;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private createEngine(): void {
    if (!this.ctx || !this.master) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    oscA.type = "sawtooth";
    oscB.type = "triangle";
    oscA.frequency.value = 54;
    oscB.frequency.value = 108;

    filter.type = "lowpass";
    filter.frequency.value = 140;
    filter.Q.value = 1.6;

    gain.gain.value = 0;

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    oscA.start();
    oscB.start();

    this.engineOscA = oscA;
    this.engineOscB = oscB;
    this.engineFilter = filter;
    this.engineGain = gain;
  }

  setEngine(speedMps: number, active: boolean, nitroActive: boolean): void {
    if (!this.ctx || !this.engineGain || !this.engineOscA || !this.engineOscB || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted || this.ctx.state !== "running") {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const norm = Math.max(0, Math.min(1.5, speedMps / 24));
    const baseFreq = 56 + norm * 78 + (nitroActive ? 28 : 0);
    this.engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.07);
    this.engineOscB.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.07);
    this.engineFilter.frequency.setTargetAtTime(
      145 + norm * 240 + (nitroActive ? 190 : 0),
      now,
      0.08
    );
    const targetVol = 0.026 + Math.min(0.036, norm * 0.028) + (nitroActive ? 0.018 : 0);
    this.engineGain.gain.setTargetAtTime(targetVol, now, 0.08);
  }

  play(event: GameAudioEvent): void {
    if (this.muted || !this.ctx || !this.master || this.ctx.state !== "running") return;
    switch (event.type) {
      case "countdown":
        this.playTone(330, 326, 0.14, "triangle", 0.24);
        this.playTone(165, 165, 0.15, "sine", 0.16);
        break;
      case "go":
        this.playTone(523.25, 523.25, 0.34, "triangle", 0.22);
        this.playTone(659.25, 659.25, 0.36, "triangle", 0.18);
        this.playTone(1046.5, 1046.5, 0.42, "sine", 0.18);
        this.playNoise(0.24, 900, 2600, 0.09);
        break;
      case "key": {
        const idx = Math.min(PENTATONIC.length - 1, event.streak % PENTATONIC.length);
        const shift = event.nitroActive ? 1.122 : event.isTurbo ? 1.06 : 1.0;
        const freq = PENTATONIC[idx] * shift;
        // Tactile crisp pop
        this.playTone(freq, freq * 1.02, 0.065, "triangle", 0.115);
        this.playTone(freq * 0.5, freq * 0.38, 0.045, "sine", 0.08);
        this.playNoise(0.024, 2400, 4200, 0.03);
        break;
      }
      case "typo":
        this.playTone(124, 78, 0.11, "sawtooth", 0.16, 420);
        this.playTone(96, 68, 0.12, "triangle", 0.14, 340);
        break;
      case "word": {
        const root = event.isTurbo ? 659.25 : 523.25;
        this.playTone(root, root * 1.01, 0.12, "triangle", 0.16);
        this.playTone(root * 1.5, root * 1.51, 0.18, "sine", 0.16, undefined, 0.04);
        if (event.perfect || event.isTurbo || event.drafting) {
          this.playTone(root * 2, root * 2.02, 0.24, "sine", 0.13, undefined, 0.08);
        }
        // Satisfying turbo blow-off flutter
        this.playNoise(
          event.drafting || event.isTurbo ? 0.19 : 0.12,
          event.drafting ? 1800 : 1200,
          event.isTurbo ? 3600 : 620,
          event.isTurbo ? 0.085 : 0.055
        );
        break;
      }
      case "nitroReady":
        this.playTone(587.33, 587.33, 0.11, "sine", 0.14);
        this.playTone(880, 880, 0.14, "sine", 0.14, undefined, 0.06);
        this.playTone(1174.66, 1174.66, 0.22, "triangle", 0.15, undefined, 0.12);
        break;
      case "nitroStart":
        this.playTone(92, 48, 0.42, "sine", 0.3);
        this.playTone(220, 660, 0.38, "sawtooth", 0.12, 1600);
        this.playTone(440, 880, 0.42, "triangle", 0.14, undefined, 0.05);
        this.playTone(659.25, 1318.5, 0.46, "sine", 0.11, undefined, 0.09);
        this.playNoise(0.45, 550, 3800, 0.14);
        break;
      case "overtake":
        this.playNoise(0.24, 500, 2900, 0.1);
        this.playTone(783.99, 783.99, 0.11, "triangle", 0.14, undefined, 0.03);
        this.playTone(1046.5, 1046.5, 0.19, "sine", 0.16, undefined, 0.09);
        break;
      case "finish": {
        const notes =
          event.mode === "blitz" || event.placement === 1
            ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
            : event.placement === 2
              ? [440, 554.37, 659.25, 880]
              : [392, 493.88, 587.33, 783.99];
        notes.forEach((n, i) => {
          this.playTone(n, n, 0.34 + i * 0.05, "triangle", 0.16, undefined, i * 0.075);
        });
        this.playNoise(0.3, 1600, 4200, 0.06);
        break;
      }
    }
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    lowpassHz?: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (lowpassHz) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(lowpassHz, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.master);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(
    duration: number,
    startHz: number,
    endHz: number,
    peakGain: number
  ): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(startHz, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endHz), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
