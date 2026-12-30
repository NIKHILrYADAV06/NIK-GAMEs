/**
 * Garage car catalog, performance meta and economy constants for APEX GP.
 */
import type { CarMeta, CarSpec } from "./types";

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
