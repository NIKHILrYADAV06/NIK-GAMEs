import { CAR_META, DAILY_REWARD_COINS, DEFAULT_CAR_ID, STARTER_COINS, getCarById } from "./cars";
import type { CarCustomization, CarLivery, DriveRecord, Wallet } from "./types";

/**
 * Local persistence for APEX GP: player prefs, coin wallet + garage
 * ownership, paint-shop customization, per-circuit records and the recent
 * race feed. Storage keys carry over from the previous game so existing
 * players keep their name, coins, cars and best times.
 */

const PREFS_KEY = "slipstream_prefs_v1";
const WALLET_KEY = "nikrace_wallet_v1";
const CUSTOM_KEY = "nikrace_custom_v1";
const DRIVE_KEY = "nikrace_drive_v1";
const HISTORY_KEY = "slipstream_race_history_v1";
const MAX_HISTORY_ENTRIES = 60;

export interface PlayerPrefs {
  name: string;
  muted: boolean;
  carId: string;
  driveTrackId: string;
}

const DEFAULT_PREFS: PlayerPrefs = {
  name: "DRIVER",
  muted: false,
  carId: DEFAULT_CAR_ID,
  driveTrackId: "riviera",
};

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota/privacy storage errors gracefully
  }
}

export function sanitizeDriverName(raw: unknown): string {
  const text = typeof raw === "string" ? raw : "";
  const cleaned = text.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 8);
  return cleaned || "DRIVER";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clampedInt(value: unknown, min: number, max: number, fallback = 0): number {
  const n = finiteNumber(value, fallback);
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function clampedNumber(value: unknown, min: number, max: number, fallback = 0): number {
  const n = finiteNumber(value, fallback);
  return Math.max(min, Math.min(max, n));
}

function sanitizeDriveRecord(raw: unknown): DriveRecord | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.trackId !== "string" || raw.trackId.length === 0 || raw.trackId.length > 32) return null;
  const races = clampedInt(raw.races, 0, 1_000_000);
  return {
    trackId: raw.trackId.slice(0, 32),
    bestTimeSeconds:
      raw.bestTimeSeconds === null || raw.bestTimeSeconds === undefined
        ? null
        : clampedNumber(raw.bestTimeSeconds, 0, 86_400),
    races,
    wins: Math.min(races, clampedInt(raw.wins, 0, 1_000_000)),
    updatedAt: clampedNumber(raw.updatedAt, 0, Number.MAX_SAFE_INTEGER),
  };
}

export function loadPrefs(): PlayerPrefs {
  const raw = safeGet(PREFS_KEY);
  if (!raw) return { ...DEFAULT_PREFS };
  try {
    const parsed = JSON.parse(raw) as Partial<PlayerPrefs> & Record<string, unknown>;
    return {
      name: sanitizeDriverName(parsed.name ?? DEFAULT_PREFS.name),
      muted: Boolean(parsed.muted),
      carId: getCarById(parsed.carId).id,
      driveTrackId:
        typeof parsed.driveTrackId === "string" && parsed.driveTrackId.length > 0
          ? parsed.driveTrackId.slice(0, 32)
          : DEFAULT_PREFS.driveTrackId,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: PlayerPrefs): void {
  safeSet(PREFS_KEY, JSON.stringify({ ...prefs, name: sanitizeDriverName(prefs.name) }));
}

/* ------------------------------------------------------------------ */
/* Wallet + garage ownership                                          */
/* ------------------------------------------------------------------ */

export const DEFAULT_CUSTOMIZATION: CarCustomization = {
  paint: null,
  stripeStyle: null,
  wingStyle: null,
  rim: null,
  glow: null,
};

function todayKey(): string {
  const d = new Date();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function loadWallet(): Wallet {
  const fallback: Wallet = {
    coins: STARTER_COINS,
    ownedCars: [DEFAULT_CAR_ID],
    races: 0,
    wins: 0,
    lastDailyClaim: "",
  };
  const raw = safeGet(WALLET_KEY);
  if (!raw) return fallback;
  try {
    const p = JSON.parse(raw) as Partial<Wallet>;
    const owned = Array.isArray(p.ownedCars)
      ? p.ownedCars.filter((id) => typeof id === "string" && id in CAR_META)
      : [];
    if (!owned.includes(DEFAULT_CAR_ID)) owned.push(DEFAULT_CAR_ID);
    return {
      coins: clampedInt(p.coins, 0, 1_000_000_000, STARTER_COINS),
      ownedCars: [...new Set(owned)],
      races: clampedInt(p.races, 0, 1_000_000_000),
      wins: clampedInt(p.wins, 0, 1_000_000_000),
      lastDailyClaim: typeof p.lastDailyClaim === "string" ? p.lastDailyClaim.slice(0, 16) : "",
    };
  } catch {
    return fallback;
  }
}

export function saveWallet(wallet: Wallet): Wallet {
  const races = clampedInt(wallet.races, 0, 1_000_000_000);
  const clean: Wallet = {
    coins: clampedInt(wallet.coins, 0, 1_000_000_000),
    ownedCars: [
      ...new Set(
        (wallet.ownedCars ?? []).filter((id) => typeof id === "string" && id in CAR_META)
      ),
    ],
    races,
    wins: Math.min(races, clampedInt(wallet.wins, 0, 1_000_000_000)),
    lastDailyClaim: typeof wallet.lastDailyClaim === "string" ? wallet.lastDailyClaim.slice(0, 16) : "",
  };
  if (!clean.ownedCars.includes(DEFAULT_CAR_ID)) clean.ownedCars.unshift(DEFAULT_CAR_ID);
  safeSet(WALLET_KEY, JSON.stringify(clean));
  return clean;
}

export function awardCoins(amount: number, opts?: { win?: boolean }): Wallet {
  const w = loadWallet();
  const next = saveWallet({
    ...w,
    coins: w.coins + Math.max(0, Math.floor(amount)),
    races: w.races + 1,
    wins: w.wins + (opts?.win ? 1 : 0),
  });
  return next;
}

export function buyCar(carId: string): { wallet: Wallet; ok: boolean } {
  const w = loadWallet();
  if (!(carId in CAR_META)) return { wallet: w, ok: false };
  const price = CAR_META[carId].price;
  if (w.ownedCars.includes(carId)) return { wallet: w, ok: true };
  if (w.coins < price) return { wallet: w, ok: false };
  const next = saveWallet({ ...w, coins: w.coins - price, ownedCars: [...w.ownedCars, carId] });
  return { wallet: next, ok: true };
}

export function dailyRewardAvailable(wallet: Wallet): boolean {
  return wallet.lastDailyClaim !== todayKey();
}

export function claimDailyReward(): { wallet: Wallet; amount: number } {
  const w = loadWallet();
  if (!dailyRewardAvailable(w)) return { wallet: w, amount: 0 };
  const next = saveWallet({ ...w, coins: w.coins + DAILY_REWARD_COINS, lastDailyClaim: todayKey() });
  return { wallet: next, amount: DAILY_REWARD_COINS };
}

/* ------------------------------------------------------------------ */
/* Paint-shop customization                                           */
/* ------------------------------------------------------------------ */

export function loadCustomization(): CarCustomization {
  const raw = safeGet(CUSTOM_KEY);
  if (!raw) return { ...DEFAULT_CUSTOMIZATION };
  try {
    const p = JSON.parse(raw) as Partial<CarCustomization>;
    const hex = (v: unknown) =>
      typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : null;
    return {
      paint: hex(p.paint),
      rim: hex(p.rim),
      glow: hex(p.glow),
      stripeStyle:
        p.stripeStyle === "twin" || p.stripeStyle === "center" || p.stripeStyle === "offset" || p.stripeStyle === "none"
          ? p.stripeStyle
          : null,
      wingStyle: p.wingStyle === "gt" || p.wingStyle === "swan" || p.wingStyle === "ducktail" ? p.wingStyle : null,
    };
  } catch {
    return { ...DEFAULT_CUSTOMIZATION };
  }
}

export function saveCustomization(custom: CarCustomization): void {
  safeSet(CUSTOM_KEY, JSON.stringify(custom));
}

function shadeHex(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0").toUpperCase()}`;
}

/** Blend the paint-shop choices over a stock livery to produce the raced livery. */
export function applyCustomization(livery: CarLivery, custom: CarCustomization): CarLivery {
  const out: CarLivery = { ...livery };
  if (custom.paint) {
    out.body = custom.paint;
    out.bodyShade = shadeHex(custom.paint, 0.55);
    out.bodyHighlight = shadeHex(custom.paint, 1.45);
    out.badgeBg = shadeHex(custom.paint, 0.6);
  }
  if (custom.glow) out.glow = custom.glow;
  if (custom.stripeStyle) out.stripeStyle = custom.stripeStyle;
  if (custom.wingStyle) out.wingStyle = custom.wingStyle;
  return out;
}

/* ------------------------------------------------------------------ */
/* Circuit records + recent race feed                                 */
/* ------------------------------------------------------------------ */

export function loadDriveRecords(): Record<string, DriveRecord> {
  const raw = safeGet(DRIVE_KEY);
  if (!raw) return {};
  try {
    const p = JSON.parse(raw) as unknown;
    if (!isRecord(p)) return {};
    const map: Record<string, DriveRecord> = {};
    for (const value of Object.values(p)) {
      const record = sanitizeDriveRecord(value);
      if (record) map[record.trackId] = record;
    }
    return map;
  } catch {
    return {};
  }
}

export function saveDriveResult(
  trackId: string,
  timeSeconds: number,
  placement: number
): { records: Record<string, DriveRecord>; isBest: boolean; record: DriveRecord } {
  const safeTrackId = (typeof trackId === "string" && trackId ? trackId : "unknown").slice(0, 32);
  const safeTime =
    typeof timeSeconds === "number" && Number.isFinite(timeSeconds) && timeSeconds > 0
      ? Math.min(timeSeconds, 86_400)
      : 0;
  const map = loadDriveRecords();
  const existing = map[safeTrackId];
  const isBest =
    safeTime > 0 &&
    (!existing || existing.bestTimeSeconds === null || safeTime < existing.bestTimeSeconds);
  const record: DriveRecord = {
    trackId: safeTrackId,
    bestTimeSeconds: isBest ? Number(safeTime.toFixed(2)) : existing?.bestTimeSeconds ?? null,
    races: (existing?.races ?? 0) + 1,
    wins: (existing?.wins ?? 0) + (placement === 1 ? 1 : 0),
    updatedAt: Date.now(),
  };
  record.wins = Math.min(record.wins, record.races);
  map[safeTrackId] = record;
  safeSet(DRIVE_KEY, JSON.stringify(map));
  return { records: map, isBest, record };
}

export interface RaceHistoryEntry {
  id: string;
  ts: number;
  kind: "drive";
  title: string;
  detail: string;
  result: string;
  trackId?: string;
  placement?: number;
  timeSeconds?: number;
}

function cleanHistoryText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, maxLength) : "";
}

function sanitizeRaceHistoryEntry(value: unknown): RaceHistoryEntry | null {
  if (!isRecord(value)) return null;
  // Legacy typing entries are dropped — APEX GP is racing only.
  if (value.kind !== "drive") return null;
  const ts = finiteNumber(value.ts, 0);
  const title = cleanHistoryText(value.title, 48);
  if (!Number.isFinite(ts) || ts <= 0 || !title) return null;
  return {
    id: typeof value.id === "string" && value.id ? value.id.slice(0, 48) : `run-${ts}`,
    ts: Math.min(Math.round(ts), Date.now() + 86_400_000),
    kind: "drive",
    title,
    detail: cleanHistoryText(value.detail, 120),
    result: cleanHistoryText(value.result, 32) || "Finished",
    trackId:
      typeof value.trackId === "string" && value.trackId.length > 0
        ? value.trackId.slice(0, 32)
        : undefined,
    placement:
      typeof value.placement === "number" && Number.isFinite(value.placement)
        ? Math.round(value.placement)
        : undefined,
    timeSeconds:
      typeof value.timeSeconds === "number" && Number.isFinite(value.timeSeconds)
        ? clampedNumber(value.timeSeconds, 0, 86_400)
        : undefined,
  };
}

export function loadRaceHistory(): RaceHistoryEntry[] {
  const raw = safeGet(HISTORY_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeRaceHistoryEntry)
      .filter((e): e is RaceHistoryEntry => e !== null)
      .sort((a, b) => b.ts - a.ts)
      .slice(0, MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

export function recordRaceHistory(
  input: Omit<RaceHistoryEntry, "id" | "ts">
): RaceHistoryEntry[] {
  const entry: RaceHistoryEntry = {
    ...input,
    kind: "drive",
    id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
    detail: cleanHistoryText(input.detail, 120),
    result: cleanHistoryText(input.result, 32) || "Finished",
  };
  const merged = [entry, ...loadRaceHistory().filter((e) => e.id !== entry.id)].slice(
    0,
    MAX_HISTORY_ENTRIES
  );
  safeSet(HISTORY_KEY, JSON.stringify(merged));
  return merged;
}
