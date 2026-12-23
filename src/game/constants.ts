import type { CarLivery, CarMeta, CarSpec, DifficultyConfig, DifficultyId, TrackThemeId, WordPackId } from "./types";

export const BLITZ_DURATION_SECONDS = 60;
export const BLITZ_TURBO_TIME_BONUS = 1.5;

export const NITRO_DURATION_SECONDS = 4.2;
export const NITRO_CRUISE_BOOST_MPS = 10.6;
export const NITRO_CHAR_GAIN = 4.4;
export const NITRO_WORD_BONUS = 9.0;
export const NITRO_TURBO_MULTIPLIER = 2.0;

// Velocity decay constant k (s^-1).
// Adding dv = meters * k moves the car smoothly by exactly `meters` total impulse distance.
export const VELOCITY_DRAG_K = 2.65;
export const METERS_PER_CHAR = 2.05;
export const WORD_FINISH_METERS_PER_CHAR = 0.38;
export const PERFECT_WORD_METERS_PER_CHAR = 0.68;
export const DRAFT_BONUS_FACTOR = 0.42;
export const IDLE_COAST_MPS = 0.65;

// Slipstream window: rival ahead between min & max meters behind/ahead of player
export const DRAFT_MIN_GAP_M = 4.5;
export const DRAFT_MAX_GAP_M = 34;

export const COUNTDOWN_BEAT_SECONDS = 0.56;
export const GO_BANNER_SECONDS = 0.72;

export const COMBO_THRESHOLDS = [0, 8, 18, 30, 46, 65] as const;

export const PLACEMENT_BONUSES: Record<number, number> = {
  1: 1500,
  2: 900,
  3: 450,
  4: 150,
};

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  street: {
    id: "street",
    label: "STREET",
    tag: "220m",
    targetWpmLabel: "~36 WPM",
    distanceMeters: 220,
    rivalWpms: [29, 36, 42],
    wordMix: { short: 0.68, medium: 0.28, long: 0.04 },
    turboEvery: 4,
    scoreBonusFactor: 1.0,
  },
  gt: {
    id: "gt",
    label: "GT PRO",
    tag: "320m",
    targetWpmLabel: "~55 WPM",
    distanceMeters: 320,
    rivalWpms: [45, 55, 64],
    wordMix: { short: 0.36, medium: 0.5, long: 0.14 },
    turboEvery: 4,
    scoreBonusFactor: 1.2,
  },
  apex: {
    id: "apex",
    label: "APEX F1",
    tag: "440m",
    targetWpmLabel: "~76 WPM",
    distanceMeters: 440,
    rivalWpms: [64, 75, 86],
    wordMix: { short: 0.18, medium: 0.48, long: 0.34 },
    turboEvery: 5,
    scoreBonusFactor: 1.45,
  },
};

export const DIFFICULTY_ORDER: DifficultyId[] = ["street", "gt", "apex"];

export const WORD_PACKS: Array<{
  id: WordPackId;
  label: string;
  description: string;
}> = [
  { id: "standard", label: "STANDARD", description: "Balanced English & racing words" },
  { id: "coding", label: "CODE / DEV", description: "Programming keywords & dev terms" },
  { id: "hard", label: "HARD VOCAB", description: "Complex letters & rhythm shifts" },
  { id: "custom", label: "CUSTOM", description: "Paste your own practice text" },
];

export const TRACK_THEMES: Array<{
  id: TrackThemeId;
  label: string;
  description: string;
  swatches: [string, string, string];
}> = [
  {
    id: "sunset",
    label: "RIVIERA",
    description: "Golden-hour coastal sprint",
    swatches: ["#35224B", "#E86A42", "#FFC677"],
  },
  {
    id: "noir",
    label: "NOIR B&W",
    description: "High-contrast monochrome circuit",
    swatches: ["#050505", "#262626", "#FFFFFF"],
  },
  {
    id: "neon",
    label: "NEON NIGHT",
    description: "Midnight cyber grid & headlights",
    swatches: ["#090D24", "#7C3AED", "#22D3EE"],
  },
];

// Player garage: every entry is a fully drivable livery. Swap cars any time from
// the start screen — the pick is persisted with the rest of the driver prefs.
export const CAR_CATALOG: CarSpec[] = [
  {
    id: "phantom",
    name: "PHANTOM",
    tagline: "Midnight aero · slipstream spec",
    livery: {
      body: "#1E2C4E",
      bodyShade: "#0F1930",
      bodyHighlight: "#4F7BB8",
      stripe: "#38BDF8",
      accent: "#5EEAD4",
      wing: "#0B1222",
      glow: "#38BDF8",
      badgeBg: "#12213F",
      badgeText: "#E0F2FE",
      stripeStyle: "center",
      wingStyle: "swan",
    },
  },
  {
    id: "inferno",
    name: "INFERNO",
    tagline: "Classic scarlet · rear-wing brute",
    livery: {
      body: "#FF4D2D",
      bodyShade: "#B82411",
      bodyHighlight: "#FF8A65",
      stripe: "#FFF7E8",
      accent: "#FFBE0B",
      wing: "#1A1F2B",
      glow: "#FF7847",
      badgeBg: "#FF4D2D",
      badgeText: "#FFFDF8",
      stripeStyle: "twin",
      wingStyle: "gt",
    },
  },
  {
    id: "chrome",
    name: "CHROME",
    tagline: "Polished pearl · crimson pinstripe",
    livery: {
      body: "#E8EDF6",
      bodyShade: "#A8B3C6",
      bodyHighlight: "#FFFFFF",
      stripe: "#E11D48",
      accent: "#F59E0B",
      wing: "#232936",
      glow: "#F8FAFC",
      badgeBg: "#334155",
      badgeText: "#F8FAFC",
      stripeStyle: "offset",
      wingStyle: "ducktail",
    },
  },
  {
    id: "venom",
    name: "VENOM",
    tagline: "Acid lime · splitter downforce",
    livery: {
      body: "#34D399",
      bodyShade: "#047857",
      bodyHighlight: "#A7F3D0",
      stripe: "#0B1220",
      accent: "#FACC15",
      wing: "#0B1220",
      glow: "#4ADE80",
      badgeBg: "#065F46",
      badgeText: "#ECFDF5",
      stripeStyle: "twin",
      wingStyle: "gt",
    },
  },
  {
    id: "solaris",
    name: "SOLARIS",
    tagline: "Sunburst gold · low ducktail",
    livery: {
      body: "#FBBF24",
      bodyShade: "#B45309",
      bodyHighlight: "#FDE68A",
      stripe: "#FFF7E8",
      accent: "#F97316",
      wing: "#241A0C",
      glow: "#FBBF24",
      badgeBg: "#B45309",
      badgeText: "#FFFBEB",
      stripeStyle: "twin",
      wingStyle: "ducktail",
    },
  },
  {
    id: "ultraviolet",
    name: "ULTRAVIOLET",
    tagline: "Clean plum · neon magenta glow",
    livery: {
      body: "#7C3AED",
      bodyShade: "#4C1D95",
      bodyHighlight: "#C4B5FD",
      stripe: "#F0ABFC",
      accent: "#22D3EE",
      wing: "#1E1033",
      glow: "#C084FC",
      badgeBg: "#4C1D95",
      badgeText: "#F5F3FF",
      stripeStyle: "none",
      wingStyle: "swan",
    },
  },
];

export const DEFAULT_CAR_ID = "phantom";

/** Performance + price meta per garage car. PHANTOM is the free starter car. */
export const CAR_META: Record<string, CarMeta> = {
  phantom: { price: 0, topSpeedMps: 46, handling: 72, nitro: 68, classLabel: "GT · BALANCED" },
  inferno: { price: 900, topSpeedMps: 48, handling: 64, nitro: 74, classLabel: "MUSCLE · POWER" },
  chrome: { price: 1400, topSpeedMps: 45, handling: 82, nitro: 62, classLabel: "GT · AGILE" },
  venom: { price: 2200, topSpeedMps: 48, handling: 76, nitro: 80, classLabel: "GT · NITRO" },
  solaris: { price: 3200, topSpeedMps: 47, handling: 84, nitro: 76, classLabel: "ROADSTER · LIGHT" },
  ultraviolet: { price: 4500, topSpeedMps: 50, handling: 88, nitro: 90, classLabel: "HYPER · APEX" },
};

export function getCarMeta(id: string | undefined | null): CarMeta {
  return CAR_META[id ?? ""] ?? CAR_META[DEFAULT_CAR_ID];
}

/** Paint-shop presets (free for every owned car). */
export const PAINT_PRESETS: Array<{ hex: string; label: string }> = [
  { hex: "#1E2C4E", label: "Midnight" },
  { hex: "#FF4D2D", label: "Inferno Red" },
  { hex: "#E8EDF6", label: "Pearl White" },
  { hex: "#34D399", label: "Venom Green" },
  { hex: "#FBBF24", label: "Solar Gold" },
  { hex: "#7C3AED", label: "Ultraviolet" },
  { hex: "#0EA5E9", label: "Skyline Blue" },
  { hex: "#EC4899", label: "Hot Pink" },
  { hex: "#111827", label: "Stealth Black" },
  { hex: "#F97316", label: "Sunset Orange" },
];

export const GLOW_PRESETS: Array<{ hex: string; label: string }> = [
  { hex: "#38BDF8", label: "Cyan" },
  { hex: "#FF7847", label: "Ember" },
  { hex: "#4ADE80", label: "Lime" },
  { hex: "#FACC15", label: "Gold" },
  { hex: "#C084FC", label: "Violet" },
  { hex: "#F8FAFC", label: "Ice" },
];

export const RIM_PRESETS: Array<{ hex: string; label: string }> = [
  { hex: "#CBD5E1", label: "Silver" },
  { hex: "#111827", label: "Blackout" },
  { hex: "#F59E0B", label: "Bronze" },
  { hex: "#E11D48", label: "Crimson" },
];

/** Coins awarded for a typing GP podium finish (1st..4th). */
export const TYPING_PLACEMENT_COINS: Record<number, number> = {
  1: 160,
  2: 105,
  3: 75,
  4: 45,
};

/** Coins awarded for a drive-mode finish (1st..6th), before track multiplier. */
export const DRIVE_PLACEMENT_COINS: Record<number, number> = {
  1: 240,
  2: 160,
  3: 115,
  4: 85,
  5: 60,
  6: 45,
};

export const DAILY_REWARD_COINS = 300;
export const STARTER_COINS = 1200;

export function getCarById(id: string | undefined | null): CarSpec {
  return CAR_CATALOG.find((car) => car.id === id) ?? CAR_CATALOG[0];
}

export const RIVAL_ROSTER: Array<{
  id: string;
  name: string;
  lane: number;
  livery: CarLivery;
}> = [
  {
    id: "rival-nikhil",
    name: "NIKHIL",
    lane: 0,
    livery: {
      body: "#14B8A6",
      bodyShade: "#0F766E",
      bodyHighlight: "#5EEAD4",
      stripe: "#F0FDFA",
      accent: "#FDE047",
      wing: "#132A2E",
      glow: "#2DD4BF",
      badgeBg: "#0F766E",
      badgeText: "#ECFEFF",
      stripeStyle: "center",
      wingStyle: "swan",
    },
  },
  {
    id: "rival-manav",
    name: "MANAV",
    lane: 1,
    livery: {
      body: "#3B82F6",
      bodyShade: "#1D4ED8",
      bodyHighlight: "#93C5FD",
      stripe: "#FDE047",
      accent: "#FEF08A",
      wing: "#172554",
      glow: "#60A5FA",
      badgeBg: "#1D4ED8",
      badgeText: "#EFF6FF",
      stripeStyle: "twin",
      wingStyle: "gt",
    },
  },
  {
    id: "rival-anand",
    name: "ANAND",
    lane: 3,
    livery: {
      body: "#F1F5F9",
      bodyShade: "#94A3B8",
      bodyHighlight: "#FFFFFF",
      stripe: "#E11D48",
      accent: "#FB7185",
      wing: "#1E293B",
      glow: "#FDA4AF",
      badgeBg: "#334155",
      badgeText: "#F8FAFC",
      stripeStyle: "offset",
      wingStyle: "ducktail",
    },
  },
];

export const PLAYER_LANE = 2;

export const MAX_PARTICLES = 240;
export const MAX_SKID_MARKS = 120;
export const MAX_CALLOUTS = 14;
export const WORD_QUEUE_LENGTH = 5;

export function wpmToMetersPerSecond(wpm: number): number {
  // Expected velocity closely matching player average typing speed (clean ~85% efficiency)
  const charsPerSec = (wpm * 5) / 60;
  const effectiveMetersPerChar = METERS_PER_CHAR + PERFECT_WORD_METERS_PER_CHAR * 0.78;
  return charsPerSec * effectiveMetersPerChar;
}
