import { DEFAULT_CAR_ID, getCarById } from "./constants";
import type {
  DifficultyId,
  GameMode,
  GhostRun,
  HighScoreEntry,
  TrackThemeId,
  ViewMode,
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
  viewMode: ViewMode;
  ghostEnabled: boolean;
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
  viewMode: "3d-chase",
  ghostEnabled: true,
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
      viewMode:
        parsed.viewMode === "3d-side" || parsed.viewMode === "2d"
          ? parsed.viewMode
          : "3d-chase",
      ghostEnabled: parsed.ghostEnabled === undefined ? true : Boolean(parsed.ghostEnabled),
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
