import { CAR_META, DAILY_REWARD_COINS, DEFAULT_CAR_ID, STARTER_COINS, getCarById } from "./constants";
import type {
  CarCustomization,
  CarLivery,
  DifficultyId,
  DriveRecord,
  GameMode,
  GhostRun,
  HighScoreEntry,
  RenderMode,
  TrackThemeId,
  Wallet,
  WordPackId,
} from "./types";

const SCORES_KEY = "slipstream_highscores_v1";
const PREFS_KEY = "slipstream_prefs_v1";
const GHOSTS_KEY = "slipstream_ghosts_v1";
const MAX_SAVED_SCORES = 40;

export const DEFAULT_CUSTOM_TEXT =
  "type fast stay smooth keep your eyes ahead and hit every apex cleanly";

export interface PlayerPrefs {
  name: string;
  muted: boolean;
  mode: GameMode;
  difficulty: DifficultyId;
  carId: string;
  wordPack: WordPackId;
  customText: string;
  trackTheme: TrackThemeId;
  ghostEnabled: boolean;
  renderMode: RenderMode;
}

const DEFAULT_PREFS: PlayerPrefs = {
  name: "DRIVER",
  muted: false,
  mode: "gp",
  difficulty: "gt",
  carId: DEFAULT_CAR_ID,
  wordPack: "standard",
  customText: DEFAULT_CUSTOM_TEXT,
  trackTheme: "sunset",
  ghostEnabled: true,
  renderMode: "3d",
};

const SEEDED_RECORDS: HighScoreEntry[] = [
  {
    id: "cpu-gp-apex",
    name: "MANAV",
    mode: "gp",
    difficulty: "apex",
    score: 14800,
    wpm: 84,
    accuracy: 97,
    placement: 1,
    maxStreak: 44,
    wordsCompleted: 31,
    timeSeconds: 31.4,
    distanceMeters: 440,
    createdAt: 1700000003000,
    isCpu: true,
  },
  {
    id: "cpu-gp-gt",
    name: "MANAV",
    mode: "gp",
    difficulty: "gt",
    score: 9650,
    wpm: 62,
    accuracy: 96,
    placement: 1,
    maxStreak: 31,
    wordsCompleted: 23,
    timeSeconds: 30.8,
    distanceMeters: 320,
    createdAt: 1700000002000,
    isCpu: true,
  },
  {
    id: "cpu-gp-street",
    name: "NIKHIL",
    mode: "gp",
    difficulty: "street",
    score: 6150,
    wpm: 41,
    accuracy: 95,
    placement: 1,
    maxStreak: 22,
    wordsCompleted: 17,
    timeSeconds: 32.1,
    distanceMeters: 220,
    createdAt: 1700000001000,
    isCpu: true,
  },
  {
    id: "cpu-blitz-gt",
    name: "MANAV",
    mode: "blitz",
    difficulty: "gt",
    score: 18400,
    wpm: 68,
    accuracy: 96,
    placement: null,
    maxStreak: 39,
    wordsCompleted: 49,
    timeSeconds: 69.0,
    distanceMeters: 645,
    createdAt: 1700000004000,
    isCpu: true,
  },
  {
    id: "cpu-blitz-street",
    name: "NIKHIL",
    mode: "blitz",
    difficulty: "street",
    score: 11200,
    wpm: 46,
    accuracy: 94,
    placement: null,
    maxStreak: 24,
    wordsCompleted: 37,
    timeSeconds: 66.0,
    distanceMeters: 452,
    createdAt: 1700000005000,
    isCpu: true,
  },
];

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

export function sanitizeDriverName(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 8);
  return cleaned || "DRIVER";
}

export function loadPrefs(): PlayerPrefs {
  const raw = safeGet(PREFS_KEY);
  if (!raw) return { ...DEFAULT_PREFS };
  try {
    const parsed = JSON.parse(raw) as Partial<PlayerPrefs>;
    return {
      name: sanitizeDriverName(parsed.name ?? DEFAULT_PREFS.name),
      muted: Boolean(parsed.muted),
      mode: parsed.mode === "blitz" ? "blitz" : "gp",
      difficulty:
        parsed.difficulty === "street" ||
          parsed.difficulty === "gt" ||
          parsed.difficulty === "apex"
          ? parsed.difficulty
          : "gt",
      carId: getCarById(parsed.carId).id,
      wordPack:
        parsed.wordPack === "coding" ||
          parsed.wordPack === "hard" ||
          parsed.wordPack === "custom"
          ? parsed.wordPack
          : "standard",
      customText:
        typeof parsed.customText === "string" && parsed.customText.trim().length > 0
          ? parsed.customText.slice(0, 800)
          : DEFAULT_CUSTOM_TEXT,
      trackTheme:
        parsed.trackTheme === "noir" || parsed.trackTheme === "neon"
          ? parsed.trackTheme
          : "sunset",
      ghostEnabled: parsed.ghostEnabled === undefined ? true : Boolean(parsed.ghostEnabled),
      renderMode: parsed.renderMode === "2d" ? "2d" : "3d",
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: PlayerPrefs): void {
  safeSet(PREFS_KEY, JSON.stringify({ ...prefs, name: sanitizeDriverName(prefs.name) }));
}

export function sortScores(entries: HighScoreEntry[]): HighScoreEntry[] {
  return entries.slice().sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.wpm !== a.wpm) return b.wpm - a.wpm;
    return b.createdAt - a.createdAt;
  });
}

export function loadHighScores(): HighScoreEntry[] {
  const raw = safeGet(SCORES_KEY);
  if (!raw) return sortScores(SEEDED_RECORDS);
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return sortScores(SEEDED_RECORDS);
    const valid = parsed.filter(
      (e): e is HighScoreEntry =>
        e &&
        typeof e.id === "string" &&
        typeof e.name === "string" &&
        typeof e.score === "number" &&
        (e.mode === "gp" || e.mode === "blitz")
    );
    return valid.length > 0 ? sortScores(valid) : sortScores(SEEDED_RECORDS);
  } catch {
    return sortScores(SEEDED_RECORDS);
  }
}

export function saveHighScore(
  entry: Omit<HighScoreEntry, "id" | "createdAt" | "name">,
  driverName: string
): { saved: HighScoreEntry; all: HighScoreEntry[]; isNewRecord: boolean } {
  const existing = loadHighScores();
  const modeBest = existing
    .filter((e) => e.mode === entry.mode && e.difficulty === entry.difficulty)
    .reduce((max, e) => Math.max(max, e.score), 0);

  const saved: HighScoreEntry = {
    ...entry,
    id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: sanitizeDriverName(driverName),
    createdAt: Date.now(),
    isCpu: false,
  };

  const merged = sortScores([saved, ...existing]);
  // Always keep up to MAX_SAVED_SCORES total while preserving player runs preferentially
  const trimmed = merged.slice(0, MAX_SAVED_SCORES);
  safeSet(SCORES_KEY, JSON.stringify(trimmed));

  return {
    saved,
    all: trimmed,
    isNewRecord: saved.score > 0 && saved.score > modeBest,
  };
}

export function renameHighScore(id: string, newName: string): HighScoreEntry[] {
  const clean = sanitizeDriverName(newName);
  const existing = loadHighScores();
  const updated = existing.map((entry) =>
    entry.id === id && !entry.isCpu ? { ...entry, name: clean } : entry
  );
  safeSet(SCORES_KEY, JSON.stringify(updated));
  return updated;
}

export function clearPlayerHighScores(): HighScoreEntry[] {
  const reset = sortScores(SEEDED_RECORDS);
  safeSet(SCORES_KEY, JSON.stringify(reset));
  return reset;
}

export function getBestScoreFor(
  entries: HighScoreEntry[],
  mode: GameMode,
  difficulty: DifficultyId
): number {
  return entries
    .filter((e) => e.mode === mode && e.difficulty === difficulty)
    .reduce((max, e) => Math.max(max, e.score), 0);
}

function ghostSlotKey(mode: GameMode, difficulty: DifficultyId): string {
  return `${mode}:${difficulty}`;
}

function loadGhostMap(): Record<string, GhostRun> {
  const raw = safeGet(GHOSTS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, GhostRun>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function loadGhostRun(mode: GameMode, difficulty: DifficultyId): GhostRun | null {
  const map = loadGhostMap();
  const entry = map[ghostSlotKey(mode, difficulty)];
  if (!entry || !Array.isArray(entry.samples) || entry.samples.length < 2) return null;
  return entry;
}

export function saveGhostIfBetter(run: GhostRun): { saved: boolean; ghost: GhostRun } {
  const map = loadGhostMap();
  const key = ghostSlotKey(run.mode, run.difficulty);
  const existing = map[key];
  const isBetter =
    !existing ||
    (run.mode === "gp"
      ? run.timeSeconds > 0 && run.timeSeconds < existing.timeSeconds
      : run.distanceMeters > existing.distanceMeters ||
        (run.distanceMeters === existing.distanceMeters && run.score > existing.score));

  if (!isBetter) {
    return { saved: false, ghost: existing };
  }

  map[key] = run;
  safeSet(GHOSTS_KEY, JSON.stringify(map));
  return { saved: true, ghost: run };
}

export function clearGhostRuns(): void {
  try {
    window.localStorage.removeItem(GHOSTS_KEY);
  } catch {
    // ignore
  }
}

/* ---------------------------------------------------------------------------
 * Wallet, garage ownership, paint-shop customization & drive-mode records
 * ------------------------------------------------------------------------ */

const WALLET_KEY = "nikrace_wallet_v1";
const CUSTOM_KEY = "nikrace_custom_v1";
const DRIVE_KEY = "nikrace_drive_v1";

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
      coins: Math.max(0, Math.floor(typeof p.coins === "number" ? p.coins : STARTER_COINS)),
      ownedCars: owned,
      races: Math.max(0, Math.floor(p.races ?? 0)),
      wins: Math.max(0, Math.floor(p.wins ?? 0)),
      lastDailyClaim: typeof p.lastDailyClaim === "string" ? p.lastDailyClaim : "",
    };
  } catch {
    return fallback;
  }
}

export function saveWallet(wallet: Wallet): Wallet {
  const clean: Wallet = {
    coins: Math.max(0, Math.floor(wallet.coins)),
    ownedCars: wallet.ownedCars.includes(DEFAULT_CAR_ID)
      ? wallet.ownedCars
      : [DEFAULT_CAR_ID, ...wallet.ownedCars],
    races: Math.max(0, Math.floor(wallet.races)),
    wins: Math.max(0, Math.floor(wallet.wins)),
    lastDailyClaim: wallet.lastDailyClaim,
  };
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
  const price = CAR_META[carId]?.price ?? 0;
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

export function loadDriveRecords(): Record<string, DriveRecord> {
  const raw = safeGet(DRIVE_KEY);
  if (!raw) return {};
  try {
    const p = JSON.parse(raw) as Record<string, DriveRecord>;
    return p && typeof p === "object" ? p : {};
  } catch {
    return {};
  }
}

export function saveDriveResult(
  trackId: string,
  timeSeconds: number,
  placement: number
): { records: Record<string, DriveRecord>; isBest: boolean; record: DriveRecord } {
  const map = loadDriveRecords();
  const existing = map[trackId];
  const isBest =
    !existing || existing.bestTimeSeconds === null || (timeSeconds > 0 && timeSeconds < existing.bestTimeSeconds);
  const record: DriveRecord = {
    trackId,
    bestTimeSeconds: isBest ? Number(timeSeconds.toFixed(2)) : existing?.bestTimeSeconds ?? null,
    races: (existing?.races ?? 0) + 1,
    wins: (existing?.wins ?? 0) + (placement === 1 ? 1 : 0),
    updatedAt: Date.now(),
  };
  map[trackId] = record;
  safeSet(DRIVE_KEY, JSON.stringify(map));
  return { records: map, isBest, record };
}
