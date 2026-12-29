/**
 * Home-screen music.
 *
 * Two sources, in priority order:
 *  1. A real track dropped into `public/audio/on-and-on.mp3` (the NCS release the
 *     project asks for). Bundling third-party audio is a licensing decision, so the
 *     file is not committed — if it is present it is streamed and looped here.
 *  2. Otherwise a procedural Web Audio bed written for this game: A-minor
 *     Am–F–C–G loop at 124 BPM with pads, plucked lead, bass, kick, hats and claps.
 *     Nothing to download, works offline, and it follows the same mute switch.
 *
 * Both paths need a user gesture before they can make sound, so `unlock()` is
 * called from the same handlers that already unlock the SFX engine.
 */

const BPM = 124;
const SIXTEENTH = 60 / BPM / 4;
const LOOKAHEAD = 0.18;
const TICK_MS = 40;
const TARGET_GAIN = 0.24;

export const USER_TRACK_URL = "./audio/on-and-on.mp3";
export const USER_TRACK_CREDIT = "Cartoon, Jéja – On & On (feat. Daniel Levi) [NCS Release]";

const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Am – F – C – G, four bars of 16 sixteenths. */
const CHORDS: Array<{ root: number; triads: number[] }> = [
  { root: 45, triads: [57, 60, 64] }, // Am
  { root: 41, triads: [53, 57, 60] }, // F
  { root: 48, triads: [60, 64, 67] }, // C
  { root: 43, triads: [55, 59, 62] }, // G
];

/** Sparse singing lead, -1 = rest. Two-bar phrase repeated with a lift at the end. */
const LEAD: number[][] = [
  [-1, -1, 72, -1, 76, -1, -1, 74, -1, 72, -1, -1, 69, -1, -1, -1],
  [-1, 74, -1, 76, -1, -1, 79, -1, 76, -1, -1, 74, -1, 72, -1, -1],
  [-1, -1, 72, -1, 76, -1, -1, 79, -1, 81, -1, -1, 79, -1, 76, -1],
  [-1, 74, -1, 72, -1, -1, 69, -1, -1, 72, -1, 74, -1, -1, -1, -1],
];

export class HomeMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private delay: DelayNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: number | null = null;
  private fadeTimer: number | null = null;
  private nextStepTime = 0;
  private step = 0;
  private wanted = false;
  private muted: boolean;
  private track: HTMLAudioElement | null = null;
  private usingTrack = false;

  constructor(muted = false) {
    this.muted = muted;
  }

  private trackVolume(): number {
    return this.muted ? 0 : Math.min(1, TARGET_GAIN * 2.4);
  }

  private clearFade(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** True when the real NCS file is being streamed instead of the synth bed. */
  usesUserTrack(): boolean {
    return this.usingTrack;
  }

  credit(): string | null {
    return this.usingTrack ? USER_TRACK_CREDIT : null;
  }

  /**
   * Look for `public/audio/on-and-on.mp3`. A dev server answers unknown paths with
   * index.html, so the content-type check keeps a missing file from being "found".
   */
  async detectUserTrack(): Promise<boolean> {
    if (typeof window === "undefined" || typeof fetch !== "function") return false;
    try {
      const res = await fetch(USER_TRACK_URL, { method: "HEAD" });
      if (!res.ok) return false;
      const type = (res.headers.get("content-type") ?? "").toLowerCase();
      if (!type.startsWith("audio")) return false;
      const audio = new Audio(USER_TRACK_URL);
      audio.loop = true;
      // Metadata only until the track actually starts — don't pull the whole
      // multi-megabyte file into memory just because we detected it exists.
      audio.preload = "metadata";
      audio.volume = 0;
      this.track = audio;
      this.usingTrack = true;
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.master) {
      if (this.track) this.track.volume = this.trackVolume();
      return;
    }
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(muted ? 0 : TARGET_GAIN, now, 0.08);
    if (this.track) {
      this.track.volume = this.trackVolume();
    }
  }

  /** Create (or resume) the audio context. Safe to call on every gesture. */
  unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.ctx.destination);

        // A short slap-back delay gives the lead its space without any samples.
        const delay = this.ctx.createDelay(0.6);
        delay.delayTime.value = SIXTEENTH * 3;
        const feedback = this.ctx.createGain();
        feedback.gain.value = 0.26;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.3;
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(wet);
        wet.connect(this.master);
        this.delay = delay;

        this.noise = this.createNoiseBuffer(this.ctx);
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    if (this.wanted) this.startScheduler();
  }

  /** Fade the bed in and keep it looping (home screen only). */
  start(): void {
    this.wanted = true;
    this.clearFade();
    if (!this.ctx) return; // waits for the first gesture
    const now = this.ctx.currentTime;
    this.master?.gain.cancelScheduledValues(now);
    this.master?.gain.setTargetAtTime(this.muted ? 0 : TARGET_GAIN, now, 0.6);
    if (this.usingTrack && this.track) {
      this.track.volume = this.trackVolume();
      void this.track.play().catch(() => {});
      return;
    }
    this.startScheduler();
  }

  /** Fade out and park the scheduler — used when a race takes over the audio. */
  stop(): void {
    this.wanted = false;
    this.clearFade();
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0, now, 0.22);
    }
    if (this.track) {
      this.fadeTimer = window.setInterval(() => {
        if (!this.track) {
          this.clearFade();
          return;
        }
        this.track.volume = Math.max(0, this.track.volume - 0.06);
        if (this.track.volume <= 0.01) {
          this.clearFade();
          this.track.pause();
        }
      }, 60);
    }
  }

  dispose(): void {
    this.stop();
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = null;
    this.master = null;
    this.track = null;
    this.usingTrack = false;
  }

  // --- scheduler ------------------------------------------------------------

  private startScheduler(): void {
    if (!this.ctx || this.timer !== null || this.usingTrack) return;
    this.nextStepTime = Math.max(this.nextStepTime, this.ctx.currentTime + 0.06);
    this.timer = window.setInterval(() => this.pump(), TICK_MS);
    this.pump();
  }

  private pump(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.nextStepTime < ctx.currentTime + LOOKAHEAD) {
      this.scheduleStep(this.step, this.nextStepTime);
      this.step = (this.step + 1) % (16 * 4);
      this.nextStepTime += SIXTEENTH;
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (this.usingTrack) return;
    const bar = Math.floor(step / 16) % CHORDS.length;
    const beat = step % 16;
    const chord = CHORDS[bar];

    if (beat === 0) this.pad(chord.triads, time, SIXTEENTH * 16);
    if (beat % 2 === 0) {
      const octave = beat === 8 || beat === 14 ? 12 : 0;
      this.bass(chord.root - 12 + octave, time, SIXTEENTH * 1.7);
    }
    if (beat % 4 === 0) this.kick(time);
    if (beat % 2 === 1) this.hat(time, 0.16);
    if (beat === 4 || beat === 12) this.clap(time);

    const lead = LEAD[bar][beat];
    if (lead > 0) this.pluck(lead, time, SIXTEENTH * 2.6);
  }

  // --- voices ---------------------------------------------------------------

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private pad(midis: number[], time: number, duration: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, time);
    filter.frequency.linearRampToValueAtTime(1500, time + duration * 0.6);
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.13, time + 0.18);
    gain.gain.linearRampToValueAtTime(0.09, time + duration * 0.8);
    gain.gain.linearRampToValueAtTime(0.0001, time + duration);
    filter.connect(gain);
    gain.connect(master);

    for (const midi of midis) {
      for (const cents of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = midiToFreq(midi);
        osc.detune.value = cents;
        osc.connect(filter);
        osc.start(time);
        osc.stop(time + duration + 0.05);
      }
    }
  }

  private bass(midi: number, time: number, duration: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(midiToFreq(midi + 12), time);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.exponentialRampToValueAtTime(180, time + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.3, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private pluck(midi: number, time: number, duration: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = midiToFreq(midi);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2600, time);
    filter.frequency.exponentialRampToValueAtTime(900, time + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.11, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    if (this.delay) gain.connect(this.delay);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private kick(time: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(132, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.14);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.42, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);

    osc.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private hat(time: number, level: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level * 0.35, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(time);
    src.stop(time + 0.08);
  }

  private clap(time: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1500;
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.22, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(time);
    src.stop(time + 0.16);
  }
}
