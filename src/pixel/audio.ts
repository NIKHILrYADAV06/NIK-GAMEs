import type { PixelAudioEvent, WorldId } from "./types";

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

type TrackId = "none" | "title" | "stage" | "boss" | "shop" | "victory" | "gameover";

interface SongDef {
  tempo: number; // BPM
  // 16th-note step arrays (0 = rest, >0 = MIDI note)
  lead: number[];
  arp: number[];
  bass: number[];
  drums: number[]; // 0=rest, 1=kick, 2=snare, 3=hat
}

// Original retro chiptune compositions (128 steps = 8 bars of 4/4)
const SONGS: Record<Exclude<TrackId, "none" | "gameover">, SongDef> = {
  title: {
    tempo: 138,
    lead: [
      // Bar 1-2 heroic adventure fanfare in D minor -> F -> C -> Bb
      74, 0, 77, 0, 81, 0, 79, 77, 76, 0, 74, 0, 72, 0, 0, 0,
      74, 0, 77, 0, 81, 0, 84, 0, 82, 0, 81, 0, 77, 0, 0, 0,
      79, 0, 82, 0, 81, 0, 79, 77, 76, 0, 77, 0, 79, 0, 0, 0,
      81, 0, 77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 0, 0, 0, 0,
      74, 0, 77, 81, 86, 0, 84, 81, 79, 0, 81, 0, 77, 0, 0, 0,
      82, 0, 81, 0, 79, 0, 77, 0, 76, 0, 74, 0, 76, 0, 0, 0,
      77, 0, 79, 0, 81, 0, 84, 0, 86, 0, 84, 81, 82, 0, 79, 0,
      81, 0, 77, 0, 76, 0, 72, 0, 74, 0, 0, 0, 0, 0, 0, 0,
    ],
    arp: [
      62, 65, 69, 65, 62, 65, 69, 65, 60, 64, 67, 64, 60, 64, 67, 64,
      58, 62, 65, 62, 58, 62, 65, 62, 60, 64, 67, 64, 60, 64, 69, 65,
      63, 67, 70, 67, 63, 67, 70, 67, 60, 65, 69, 65, 60, 65, 69, 65,
      62, 65, 69, 65, 60, 64, 67, 64, 62, 65, 69, 72, 69, 65, 62, 65,
      62, 65, 69, 74, 62, 65, 69, 74, 60, 65, 69, 72, 60, 65, 69, 72,
      58, 62, 65, 70, 58, 62, 65, 70, 60, 64, 67, 72, 60, 64, 67, 72,
      65, 69, 72, 77, 65, 69, 72, 77, 63, 67, 70, 75, 63, 67, 70, 75,
      62, 65, 69, 74, 60, 64, 67, 72, 62, 69, 74, 0, 74, 0, 0, 0,
    ],
    bass: [
      38, 0, 50, 0, 45, 0, 50, 0, 36, 0, 48, 0, 43, 0, 48, 0,
      34, 0, 46, 0, 41, 0, 46, 0, 36, 0, 48, 0, 43, 0, 45, 0,
      39, 0, 51, 0, 46, 0, 51, 0, 41, 0, 53, 0, 48, 0, 53, 0,
      38, 0, 50, 0, 36, 0, 48, 0, 38, 0, 45, 0, 50, 0, 45, 0,
      38, 0, 50, 0, 45, 0, 50, 0, 41, 0, 53, 0, 48, 0, 53, 0,
      34, 0, 46, 0, 41, 0, 46, 0, 36, 0, 48, 0, 43, 0, 48, 0,
      41, 0, 53, 0, 48, 0, 53, 0, 39, 0, 51, 0, 46, 0, 51, 0,
      38, 0, 45, 0, 36, 0, 43, 0, 38, 0, 38, 0, 38, 0, 0, 0,
    ],
    drums: Array.from({ length: 128 }, (_, i) => (i % 8 === 0 ? 1 : i % 8 === 4 ? 2 : i % 2 === 0 ? 3 : 0)),
  },
  stage: {
    tempo: 152,
    lead: [
      72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 72, 0, 76, 0, 74, 0,
      72, 0, 76, 79, 84, 0, 83, 81, 79, 0, 76, 0, 72, 0, 0, 0,
      74, 0, 77, 81, 84, 0, 81, 77, 76, 0, 74, 0, 72, 0, 74, 0,
      76, 0, 79, 83, 84, 0, 79, 76, 72, 0, 74, 0, 76, 0, 0, 0,
      79, 0, 84, 0, 83, 81, 79, 0, 81, 0, 76, 0, 72, 0, 76, 0,
      77, 0, 81, 0, 79, 77, 76, 0, 74, 0, 76, 0, 79, 0, 0, 0,
      84, 0, 81, 79, 76, 0, 79, 76, 74, 0, 72, 74, 76, 0, 77, 0,
      79, 0, 81, 0, 79, 76, 74, 72, 74, 0, 72, 0, 0, 0, 0, 0,
    ],
    arp: [
      60, 64, 67, 64, 60, 64, 67, 64, 57, 60, 64, 60, 57, 60, 64, 60,
      53, 57, 60, 57, 53, 57, 60, 57, 55, 59, 62, 59, 55, 59, 62, 59,
      62, 65, 69, 65, 62, 65, 69, 65, 57, 60, 64, 60, 57, 60, 64, 60,
      55, 59, 62, 59, 55, 59, 62, 59, 60, 64, 67, 64, 60, 64, 67, 64,
      60, 64, 67, 72, 60, 64, 67, 72, 57, 60, 64, 69, 57, 60, 64, 69,
      53, 57, 60, 65, 53, 57, 60, 65, 55, 59, 62, 67, 55, 59, 62, 67,
      53, 57, 60, 65, 55, 59, 62, 67, 57, 60, 64, 69, 60, 64, 67, 72,
      55, 59, 62, 67, 57, 62, 65, 69, 60, 64, 67, 0, 60, 0, 0, 0,
    ],
    bass: [
      36, 0, 48, 36, 36, 0, 48, 43, 33, 0, 45, 33, 33, 0, 45, 40,
      41, 0, 53, 41, 41, 0, 53, 48, 43, 0, 55, 43, 43, 0, 55, 47,
      38, 0, 50, 38, 38, 0, 50, 45, 33, 0, 45, 33, 33, 0, 45, 40,
      43, 0, 55, 43, 43, 0, 55, 47, 36, 0, 48, 36, 36, 0, 43, 48,
      36, 0, 48, 36, 36, 0, 43, 48, 33, 0, 45, 33, 33, 0, 40, 45,
      41, 0, 53, 41, 41, 0, 48, 53, 43, 0, 55, 43, 43, 0, 47, 50,
      41, 0, 48, 53, 43, 0, 50, 55, 33, 0, 40, 45, 36, 0, 43, 48,
      43, 0, 50, 55, 43, 0, 45, 43, 36, 0, 48, 0, 36, 0, 0, 0,
    ],
    drums: Array.from({ length: 128 }, (_, i) => (i % 4 === 0 ? 1 : i % 8 === 4 ? 2 : i % 2 === 1 ? 3 : 0)),
  },
  boss: {
    tempo: 168,
    lead: [
      69, 69, 72, 69, 74, 0, 73, 72, 69, 0, 76, 0, 74, 73, 72, 0,
      69, 69, 72, 69, 77, 0, 76, 74, 73, 0, 72, 0, 69, 0, 0, 0,
      74, 0, 74, 76, 77, 0, 79, 77, 76, 0, 74, 0, 72, 0, 71, 0,
      69, 72, 74, 76, 77, 0, 81, 0, 80, 79, 77, 76, 74, 0, 73, 0,
      69, 69, 72, 69, 74, 0, 73, 72, 69, 0, 76, 0, 79, 0, 81, 0,
      82, 0, 81, 79, 77, 0, 76, 74, 73, 0, 74, 0, 76, 0, 77, 0,
      81, 0, 80, 77, 76, 0, 74, 73, 72, 0, 71, 0, 69, 0, 73, 0,
      74, 0, 72, 0, 73, 0, 76, 0, 69, 0, 0, 0, 69, 0, 0, 0,
    ],
    arp: [
      57, 60, 64, 60, 57, 60, 64, 60, 55, 59, 62, 59, 55, 59, 62, 59,
      53, 57, 60, 57, 53, 57, 60, 57, 52, 56, 59, 56, 52, 56, 59, 56,
      50, 53, 57, 53, 50, 53, 57, 53, 53, 57, 60, 57, 53, 57, 60, 57,
      52, 56, 59, 56, 52, 56, 59, 56, 57, 60, 64, 60, 57, 60, 64, 60,
      57, 60, 64, 60, 57, 60, 64, 60, 55, 59, 62, 59, 55, 59, 62, 59,
      53, 57, 60, 57, 53, 57, 60, 57, 50, 53, 57, 53, 52, 56, 59, 56,
      53, 57, 60, 57, 55, 59, 62, 59, 52, 56, 59, 56, 52, 56, 59, 56,
      50, 53, 57, 53, 52, 56, 59, 56, 57, 64, 69, 0, 69, 0, 0, 0,
    ],
    bass: [
      33, 33, 45, 33, 33, 45, 33, 45, 31, 31, 43, 31, 31, 43, 31, 43,
      29, 29, 41, 29, 29, 41, 29, 41, 28, 28, 40, 28, 28, 40, 28, 40,
      26, 26, 38, 26, 26, 38, 26, 38, 29, 29, 41, 29, 29, 41, 29, 41,
      28, 28, 40, 28, 28, 40, 28, 40, 33, 33, 45, 33, 33, 45, 33, 45,
      33, 33, 45, 33, 33, 45, 33, 45, 31, 31, 43, 31, 31, 43, 31, 43,
      29, 29, 41, 29, 29, 41, 29, 41, 26, 26, 38, 26, 28, 28, 40, 28,
      29, 29, 41, 29, 31, 31, 43, 31, 28, 28, 40, 28, 28, 28, 40, 28,
      26, 26, 38, 26, 28, 28, 40, 28, 33, 0, 45, 0, 33, 0, 0, 0,
    ],
    drums: Array.from({ length: 128 }, (_, i) => (i % 4 === 0 ? 1 : i % 8 === 4 || i % 4 === 2 ? 2 : 3)),
  },
  shop: {
    tempo: 122,
    lead: [
      76, 0, 79, 76, 72, 0, 0, 0, 74, 0, 76, 74, 71, 0, 0, 0,
      72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 72, 0, 0, 0, 0, 0,
      77, 0, 81, 77, 74, 0, 0, 0, 76, 0, 79, 76, 72, 0, 0, 0,
      74, 0, 77, 79, 76, 0, 74, 71, 72, 0, 0, 0, 0, 0, 0, 0,
    ],
    arp: [
      60, 64, 67, 64, 60, 64, 67, 64, 55, 59, 62, 59, 55, 59, 62, 59,
      57, 60, 64, 60, 57, 60, 64, 60, 53, 57, 60, 57, 55, 59, 62, 59,
      53, 57, 60, 57, 53, 57, 60, 57, 60, 64, 67, 64, 60, 64, 67, 64,
      55, 59, 62, 59, 55, 59, 62, 59, 60, 64, 67, 72, 67, 64, 60, 0,
    ],
    bass: [
      48, 0, 55, 0, 48, 0, 55, 0, 43, 0, 50, 0, 43, 0, 50, 0,
      45, 0, 52, 0, 45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 50, 0,
      41, 0, 48, 0, 41, 0, 48, 0, 48, 0, 55, 0, 48, 0, 55, 0,
      43, 0, 50, 0, 43, 0, 47, 0, 48, 0, 48, 0, 0, 0, 0, 0,
    ],
    drums: Array.from({ length: 64 }, (_, i) => (i % 8 === 0 ? 1 : i % 8 === 4 ? 2 : i % 4 === 2 ? 3 : 0)),
  },
  victory: {
    tempo: 144,
    lead: [
      72, 0, 72, 0, 72, 0, 76, 0, 79, 0, 84, 0, 0, 0, 0, 0,
      81, 0, 79, 0, 81, 0, 84, 0, 88, 0, 0, 0, 0, 0, 0, 0,
      84, 0, 79, 0, 81, 0, 84, 0, 86, 0, 88, 0, 91, 0, 0, 0,
      88, 0, 86, 0, 84, 0, 79, 0, 84, 0, 0, 0, 0, 0, 0, 0,
    ],
    arp: [
      60, 64, 67, 72, 60, 64, 67, 72, 60, 64, 67, 72, 64, 67, 72, 76,
      65, 69, 72, 77, 65, 69, 72, 77, 67, 71, 74, 79, 67, 71, 74, 79,
      60, 64, 67, 72, 62, 65, 69, 74, 64, 67, 72, 76, 64, 67, 72, 76,
      65, 69, 72, 77, 67, 71, 74, 79, 60, 64, 67, 72, 84, 0, 0, 0,
    ],
    bass: [
      36, 0, 43, 0, 36, 0, 43, 0, 36, 0, 48, 0, 36, 0, 43, 0,
      41, 0, 48, 0, 41, 0, 48, 0, 43, 0, 50, 0, 43, 0, 47, 0,
      36, 0, 43, 0, 38, 0, 45, 0, 40, 0, 47, 0, 40, 0, 43, 0,
      41, 0, 48, 0, 43, 0, 50, 0, 36, 0, 36, 0, 36, 0, 0, 0,
    ],
    drums: Array.from({ length: 64 }, (_, i) => (i % 8 === 0 ? 1 : i % 8 === 4 ? 2 : i % 2 === 0 ? 3 : 0)),
  },
};

export class PixelAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicEnabled = true;
  private currentTrack: TrackId = "none";
  private trackTranspose = 0;
  private trackTempoMult = 1;
  private stepIndex = 0;
  private nextStepTime = 0;
  private schedulerId: number | null = null;

  constructor(muted = false, musicEnabled = true) {
    this.muted = muted;
    this.musicEnabled = musicEnabled;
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
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.55;
        this.musicGain.gain.value = this.musicEnabled ? 0.22 : 0;
        this.sfxGain.gain.value = 0.55;
        this.musicGain.connect(this.master);
        this.sfxGain.connect(this.master);
        this.master.connect(this.ctx.destination);
        this.createNoiseBuffer();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.ensureScheduler();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, now, 0.03);
    }
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(enabled ? 0.22 : 0, now, 0.05);
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.4);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  playMusic(track: TrackId, worldId?: WorldId): void {
    if (this.currentTrack === track && track !== "stage") return;
    this.currentTrack = track;
    this.stepIndex = 0;
    this.trackTranspose = 0;
    this.trackTempoMult = 1;

    if (track === "stage" && worldId) {
      if (worldId === "ember") {
        this.trackTranspose = -3;
        this.trackTempoMult = 1.04;
      } else if (worldId === "frost") {
        this.trackTranspose = 3;
        this.trackTempoMult = 0.96;
      } else if (worldId === "citadel") {
        this.trackTranspose = -5;
        this.trackTempoMult = 1.07;
      }
    } else if (track === "boss" && worldId === "citadel") {
      this.trackTranspose = -2;
      this.trackTempoMult = 1.05;
    } else if (track === "boss" && worldId === "frost") {
      this.trackTranspose = 2;
      this.trackTempoMult = 0.98;
    }

    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }
    this.ensureScheduler();
  }

  stopMusic(): void {
    this.currentTrack = "none";
  }

  private ensureScheduler(): void {
    if (this.schedulerId !== null || typeof window === "undefined") return;
    this.schedulerId = window.setInterval(() => this.scheduleLoop(), 45);
  }

  private scheduleLoop(): void {
    if (!this.ctx || this.ctx.state !== "running" || !this.musicEnabled || this.muted) return;
    if (this.currentTrack === "none" || this.currentTrack === "gameover") return;

    const song = SONGS[this.currentTrack];
    if (!song) return;
    const stepDur = 60 / (song.tempo * this.trackTempoMult) / 4;

    while (this.nextStepTime < this.ctx.currentTime + 0.14) {
      const idx = this.stepIndex % song.lead.length;
      const t = this.nextStepTime;

      const leadNote = song.lead[idx];
      if (leadNote > 0) {
        this.playChipNote(
          midiToHz(leadNote + this.trackTranspose),
          stepDur * 0.92,
          "square",
          0.16,
          t,
          this.musicGain
        );
      }
      const arpNote = song.arp[idx % song.arp.length];
      if (arpNote > 0) {
        this.playChipNote(
          midiToHz(arpNote + this.trackTranspose),
          stepDur * 0.72,
          "triangle",
          0.14,
          t,
          this.musicGain
        );
      }
      const bassNote = song.bass[idx % song.bass.length];
      if (bassNote > 0) {
        this.playChipNote(
          midiToHz(bassNote + this.trackTranspose),
          stepDur * 1.4,
          "triangle",
          0.24,
          t,
          this.musicGain
        );
      }
      const drum = song.drums[idx % song.drums.length];
      if (drum > 0) {
        this.playChipDrum(drum, t);
      }

      this.nextStepTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % song.lead.length;
    }
  }

  private playChipNote(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    startTime: number,
    dest: GainNode | null
  ): void {
    if (!this.ctx || !dest) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    filter.type = "lowpass";
    filter.frequency.value = type === "square" ? 2600 : 1800;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.03, dur));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  private playChipDrum(kind: number, startTime: number): void {
    if (!this.ctx || !this.musicGain) return;
    if (kind === 1) {
      // Kick
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(140, startTime);
      osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.08);
      gain.gain.setValueAtTime(0.24, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.09);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(startTime);
      osc.stop(startTime + 0.1);
    } else if (kind === 2) {
      this.playNoiseBurst(0.085, 1200, 600, 0.14, startTime, this.musicGain);
    } else {
      this.playNoiseBurst(0.035, 5000, 3500, 0.06, startTime, this.musicGain);
    }
  }

  play(event: PixelAudioEvent): void {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;

    switch (event.type) {
      case "jump": {
        const start = event.double ? 340 : 220;
        const end = event.double ? 740 : 520;
        this.sweepTone(start, end, event.double ? 0.13 : 0.11, "square", 0.16, now);
        break;
      }
      case "attack": {
        if (event.hero === "knight") {
          this.sweepTone(580, 170, 0.09, "sawtooth", 0.18, now);
          this.playNoiseBurst(0.07, 3200, 1100, 0.14, now);
        } else if (event.hero === "ranger") {
          this.sweepTone(860, 380, 0.07, "square", 0.14, now);
        } else {
          this.sweepTone(420, 940, 0.11, "triangle", 0.18, now);
          this.sweepTone(630, 1280, 0.09, "sine", 0.12, now + 0.02);
        }
        break;
      }
      case "magic": {
        const notes = event.hero === "mage" ? [523, 659, 784, 1046] : event.hero === "ranger" ? [440, 660, 880] : [392, 587, 880];
        notes.forEach((hz, i) => this.sweepTone(hz, hz * 1.18, 0.15, "square", 0.16, now + i * 0.035));
        this.playNoiseBurst(0.18, 800, 3400, 0.12, now);
        break;
      }
      case "dash":
        this.sweepTone(420, 120, 0.12, "triangle", 0.2, now);
        this.playNoiseBurst(0.1, 1800, 500, 0.14, now);
        break;
      case "hit_enemy":
        this.sweepTone(210, 85, 0.09, "square", 0.2, now);
        this.playNoiseBurst(0.06, 2200, 800, 0.14, now);
        break;
      case "hit_crit":
        this.sweepTone(740, 280, 0.11, "square", 0.22, now);
        this.sweepTone(1100, 520, 0.1, "triangle", 0.16, now + 0.02);
        this.playNoiseBurst(0.09, 2800, 900, 0.18, now);
        break;
      case "enemy_die":
        this.sweepTone(360, 80, 0.16, "square", 0.18, now);
        this.playNoiseBurst(0.14, 1600, 300, 0.16, now);
        break;
      case "hurt":
        this.sweepTone(190, 62, 0.22, "sawtooth", 0.26, now);
        this.sweepTone(140, 50, 0.18, "square", 0.18, now + 0.03);
        break;
      case "boss_roar":
        this.sweepTone(130, 52, 0.45, "sawtooth", 0.28, now);
        this.sweepTone(196, 70, 0.4, "square", 0.18, now + 0.06);
        this.playNoiseBurst(0.38, 600, 220, 0.2, now);
        break;
      case "boss_hit":
        this.sweepTone(150, 65, 0.12, "square", 0.22, now);
        this.playNoiseBurst(0.08, 1600, 450, 0.16, now);
        break;
      case "boss_die":
        for (let i = 0; i < 6; i++) {
          this.playNoiseBurst(0.22, 1800 - i * 200, 200, 0.24, now + i * 0.12);
          this.sweepTone(260 - i * 30, 60, 0.2, "sawtooth", 0.2, now + i * 0.12);
        }
        break;
      case "coin": {
        const base = 880 * Math.pow(1.05946, Math.min(10, event.combo));
        this.sweepTone(base, base * 1.02, 0.06, "square", 0.15, now);
        this.sweepTone(base * 1.5, base * 1.52, 0.14, "square", 0.15, now + 0.055);
        break;
      }
      case "heart":
        this.sweepTone(523, 659, 0.09, "triangle", 0.18, now);
        this.sweepTone(659, 880, 0.14, "triangle", 0.18, now + 0.07);
        break;
      case "relic": {
        [587, 740, 880, 1174, 1480].forEach((hz, i) =>
          this.sweepTone(hz, hz, 0.19, "square", 0.17, now + i * 0.065)
        );
        break;
      }
      case "checkpoint": {
        [523, 659, 784, 1046].forEach((hz, i) =>
          this.sweepTone(hz, hz, 0.18, "triangle", 0.18, now + i * 0.07)
        );
        break;
      }
      case "chest": {
        [440, 554, 659, 880, 1108].forEach((hz, i) =>
          this.sweepTone(hz, hz * 1.02, 0.16, "square", 0.16, now + i * 0.05)
        );
        break;
      }
      case "crate":
        this.sweepTone(180, 90, 0.08, "triangle", 0.18, now);
        this.playNoiseBurst(0.09, 1400, 400, 0.15, now);
        break;
      case "bounce":
        this.sweepTone(160, 640, 0.16, "square", 0.2, now);
        break;
      case "portal":
        this.sweepTone(320, 960, 0.28, "triangle", 0.2, now);
        this.sweepTone(480, 1280, 0.28, "square", 0.12, now + 0.06);
        break;
      case "buy":
        [659, 880, 1318].forEach((hz, i) => this.sweepTone(hz, hz, 0.13, "square", 0.16, now + i * 0.05));
        break;
      case "ui_move":
        this.sweepTone(540, 620, 0.045, "square", 0.12, now);
        break;
      case "ui_confirm":
        this.sweepTone(660, 880, 0.09, "square", 0.15, now);
        this.sweepTone(990, 1180, 0.1, "triangle", 0.14, now + 0.06);
        break;
      case "victory":
        [523, 659, 784, 1046, 784, 1046, 1318].forEach((hz, i) =>
          this.sweepTone(hz, hz, 0.26, "square", 0.18, now + i * 0.11)
        );
        break;
      case "gameover":
        [440, 415, 392, 349, 330, 262].forEach((hz, i) =>
          this.sweepTone(hz, hz * 0.98, 0.24, "triangle", 0.22, now + i * 0.14)
        );
        break;
    }
  }

  private sweepTone(
    startHz: number,
    endHz: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startHz, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endHz), startTime + dur);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  private playNoiseBurst(
    dur: number,
    startHz: number,
    endHz: number,
    vol: number,
    startTime: number,
    dest?: GainNode | null
  ): void {
    const target = dest ?? this.sfxGain;
    if (!this.ctx || !target || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(startHz, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endHz), startTime + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(startTime);
    src.stop(startTime + dur + 0.02);
  }

  dispose(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
