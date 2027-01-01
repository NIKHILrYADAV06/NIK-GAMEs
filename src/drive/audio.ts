/** Procedural drive-mode audio: engine growl tied to speed + race FX. */
export class DriveAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean;
  private timers: number[] = [];

  constructor(muted = false) {
    this.muted = muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.6, this.ctx.currentTime, 0.03);
    }
    if (muted) this.setEngine(0, false);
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
        this.master.gain.value = this.muted ? 0 : 0.6;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineFilter.type = "lowpass";
        this.engineFilter.frequency.value = 420;
        this.engineFilter.Q.value = 2.2;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = "sawtooth";
        this.engineOsc.frequency.value = 55;
        this.engineSub = this.ctx.createOscillator();
        this.engineSub.type = "square";
        this.engineSub.frequency.value = 28;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.5;
        this.engineOsc.connect(this.engineFilter);
        this.engineSub.connect(subGain);
        subGain.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.master);
        this.engineOsc.start();
        this.engineSub.start();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx?.state === "suspended") this.ctx.resume().catch(() => {});
  }

  /** speedNorm 0..1, active while racing/countdown revs. */
  setEngine(speedNorm: number, active: boolean, nitro = false): void {
    if (!this.ctx || !this.engineOsc || !this.engineSub || !this.engineFilter || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const rpm = 50 + speedNorm * 190 + (nitro ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
    this.engineSub.frequency.setTargetAtTime(rpm * 0.5, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(380 + speedNorm * 1600 + (nitro ? 700 : 0), t, 0.08);
    this.engineGain.gain.setTargetAtTime(active && !this.muted ? 0.05 + speedNorm * 0.09 : 0, t, 0.09);
  }

  private blip(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseBurst(dur: number, vol: number, filterFreq: number, type: BiquadFilterType = "lowpass"): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  beep(go: boolean): void {
    if (go) {
      this.blip(880, 0.5, "square", 0.12);
      this.blip(1318, 0.5, "sine", 0.1);
    } else {
      this.blip(440, 0.18, "square", 0.1);
    }
  }

  crash(): void {
    this.noiseBurst(0.28, 0.5, 900);
    this.blip(90, 0.25, "sine", 0.5, 40);
  }

  nitroOn(): void {
    this.noiseBurst(0.7, 0.22, 2400, "bandpass");
    this.blip(300, 0.5, "sawtooth", 0.08, 900);
  }

  private schedule(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
  }

  overtake(): void {
    this.blip(660, 0.12, "sine", 0.12);
    this.schedule(() => this.blip(990, 0.16, "sine", 0.12), 70);
  }

  nearMiss(): void {
    this.noiseBurst(0.22, 0.18, 3200, "highpass");
  }

  lap(): void {
    this.blip(784, 0.14, "triangle", 0.14);
    this.schedule(() => this.blip(1046, 0.2, "triangle", 0.14), 90);
  }

  finish(win: boolean): void {
    const notes = win ? [523, 659, 784, 1046] : [523, 659, 784];
    notes.forEach((f, i) => {
      this.schedule(() => this.blip(f, 0.32, "triangle", 0.16), i * 130);
    });
    if (win) this.schedule(() => this.blip(1318, 0.6, "triangle", 0.16), notes.length * 130);
  }

  dispose(): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    try {
      this.engineOsc?.stop();
      this.engineSub?.stop();
    } catch {
      // already stopped
    }
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
