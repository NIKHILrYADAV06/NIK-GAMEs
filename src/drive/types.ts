/**
 * Core types for APEX GP — a racing-only game (offline GP vs AI, online
 * rooms, quick matches and 1v1 duels).
 */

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
  rim: string | null; // hex rim finish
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

/** Best finish per circuit. */
export interface DriveRecord {
  trackId: string;
  bestTimeSeconds: number | null;
  races: number;
  wins: number;
  updatedAt: number;
}
