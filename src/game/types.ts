export type GamePhase = "start" | "countdown" | "racing" | "paused" | "finished";

export type GameMode = "gp" | "blitz";

export type DifficultyId = "street" | "gt" | "apex";

export type WordPackId = "standard" | "coding" | "hard" | "custom";

export type TrackThemeId = "sunset" | "noir" | "neon";

export type RenderMode = "3d" | "2d";

export interface GhostSample {
  t: number;
  x: number;
}

export interface GhostRun {
  mode: GameMode;
  difficulty: DifficultyId;
  wpm: number;
  score: number;
  timeSeconds: number;
  distanceMeters: number;
  samples: GhostSample[];
  createdAt: number;
}

export interface WeakKeyStat {
  key: string;
  count: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  tag: string;
  targetWpmLabel: string;
  distanceMeters: number;
  rivalWpms: [number, number, number];
  wordMix: {
    short: number;
    medium: number;
    long: number;
  };
  turboEvery: number;
  scoreBonusFactor: number;
}

export interface WordEntry {
  id: number;
  text: string;
  isTurbo: boolean;
}

export type StripeStyle = "twin" | "center" | "offset" | "none";

export type WingStyle = "gt" | "swan" | "ducktail";

export interface CarLivery {
  body: string;
  bodyShade: string;
  bodyHighlight: string;
  stripe: string;
  accent: string;
  wing: string;
  glow: string;
  badgeBg: string;
  badgeText: string;
  stripeStyle: StripeStyle;
  wingStyle: WingStyle;
}

export interface CarSpec {
  id: string;
  name: string;
  tagline: string;
  livery: CarLivery;
}

export interface OnlineRacer {
  id: string;
  name: string;
  carId: string;
  lane: number; // 0 (top) to 3 (bottom)
}

export interface RacerState {
  id: string;
  name: string;
  lane: number; // 0 (top) to 3 (bottom)
  isPlayer: boolean;
  remote: boolean; // driven by a human peer over the network
  targetX: number; // last authoritative network position (meters)
  x: number; // meters traveled
  vx: number; // m/s forward velocity
  displayVx: number; // smoothed visual velocity
  baseTargetWpm: number;
  phaseOffset: number;
  surgeTimer: number;
  surgeStrength: number;
  pitch: number; // nose lift/dip radians
  bobPhase: number;
  exhaustIntensity: number; // 0..1.6
  hitFlash: number; // red brake flash timer (seconds)
  boostFlash: number; // gold/cyan surge flash timer (seconds)
  finished: boolean;
  finishTime: number | null;
  livery: CarLivery;
}

export type ParticleKind = "spark" | "smoke" | "nitro" | "confetti" | "ring" | "ember";

export interface Particle {
  kind: ParticleKind;
  x: number; // world meters
  y: number; // normalized lane vertical coordinate (0..4)
  vx: number; // m/s
  vy: number; // lane-units/s
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  rotation: number;
  vRot: number;
}

export interface SkidMark {
  x1: number;
  x2: number;
  lane: number;
  offset: number;
  alpha: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  x: number; // world meters
  y: number; // lane-units (0..4)
  vy: number;
  color: string;
  accent: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface HighScoreEntry {
  id: string;
  name: string;
  mode: GameMode;
  difficulty: DifficultyId;
  score: number;
  wpm: number;
  accuracy: number;
  placement: number | null; // 1..4 in GP, null in Blitz
  maxStreak: number;
  wordsCompleted: number;
  timeSeconds: number;
  distanceMeters: number;
  createdAt: number;
  isCpu?: boolean;
}

export interface CompletedWordEcho {
  id: number;
  text: string;
  perfect: boolean;
  isTurbo: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  difficulty: DifficultyId;
  countdownStep: number; // 3, 2, 1, 0 (GO)
  countdownProgress: number; // 0..1 within current beat
  goBannerActive: boolean;
  activeWord: WordEntry;
  charIndex: number;
  queue: WordEntry[];
  lastCompleted: CompletedWordEcho | null;
  score: number;
  wpm: number;
  peakWpm: number;
  speedKmh: number;
  accuracy: number;
  correctChars: number;
  mistakes: number;
  streak: number;
  maxStreak: number;
  multiplier: number;
  multiplierProgress: number; // 0..1 toward next tier
  wordsCompleted: number;
  perfectWords: number;
  overtakes: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  nitroTimeLeft: number;
  nitroDuration: number;
  drafting: boolean;
  draftTargetName: string | null;
  placement: number; // 1..4
  distanceMeters: number;
  targetDistance: number;
  elapsedTime: number;
  timeRemaining: number; // Blitz mode seconds left
  finishBonus: number;
  accuracyBonus: number;
  ghostDeltaMeters: number | null;
  ghostWpm: number | null;
  weakKeys: WeakKeyStat[];
  typoSeq: number;
  wordSeq: number;
  comboSeq: number;
  nitroSeq: number;
  overtakeSeq: number;
  standings: Array<{
    id: string;
    name: string;
    isPlayer: boolean;
    placement: number;
    distanceMeters: number;
    finishTime: number | null;
    color: string;
  }>;
}

/** Per-car performance & economy meta (top speed in m/s comes from constants). */
export interface CarMeta {
  price: number;
  topSpeedMps: number;
  handling: number; // 0..100 display stat
  nitro: number; // 0..100 display stat
  classLabel: string;
}

/** Player paint-shop choices applied on top of the selected car's livery. */
export interface CarCustomization {
  paint: string | null; // hex body colour override
  stripeStyle: StripeStyle | null;
  wingStyle: WingStyle | null;
  rim: string | null; // hex rim finish (drive mode)
  glow: string | null; // hex underglow override
}

/** Coin wallet + garage ownership persisted on this device. */
export interface Wallet {
  coins: number;
  ownedCars: string[];
  races: number;
  wins: number;
  lastDailyClaim: string; // yyyy-mm-dd local, "" if never claimed
}

/** Best drive-mode finish per track. */
export interface DriveRecord {
  trackId: string;
  bestTimeSeconds: number | null;
  races: number;
  wins: number;
  updatedAt: number;
}

export type GameAudioEvent =
  | { type: "countdown"; step: number }
  | { type: "go" }
  | { type: "key"; streak: number; isTurbo: boolean; nitroActive: boolean }
  | { type: "typo" }
  | { type: "word"; perfect: boolean; isTurbo: boolean; drafting: boolean; nitroActive: boolean }
  | { type: "nitroReady" }
  | { type: "nitroStart" }
  | { type: "overtake" }
  | { type: "finish"; placement: number; mode: GameMode };
