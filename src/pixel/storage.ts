import type { HeroClassId, PixelHighScore, PixelSettings } from "./types";

const SCORES_KEY = "nik_pixel_scores_v1";
const SETTINGS_KEY = "nik_pixel_settings_v1";
const PROGRESS_KEY = "nik_pixel_progress_v1";
const MAX_SCORES = 12;

export interface PixelProgress {
  unlockedStages: number; // 1..4 (number of stages selectable in Stage Select / Boss Rush unlocked)
  bossRushUnlocked: boolean;
  clearedCount: number;
  totalVictories: number;
  bestScore: number;
}

const DEFAULT_SETTINGS: PixelSettings = {
  heroClass: "knight",
  difficulty: "normal",
  crtEnabled: true,
  musicEnabled: true,
  muted: false,
  touchControls: false,
};

const DEFAULT_PROGRESS: PixelProgress = {
  unlockedStages: 1,
  bossRushUnlocked: false,
  clearedCount: 0,
  totalVictories: 0,
  bestScore: 0,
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
    // Ignore storage quota issues
  }
}

export function loadPixelSettings(): PixelSettings {
  const raw = safeGet(SETTINGS_KEY);
  if (!raw) {
    const touchDefault =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 820);
    return { ...DEFAULT_SETTINGS, touchControls: touchDefault };
  }
  try {
    const p = JSON.parse(raw) as Partial<PixelSettings>;
    const touchFallback =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 820);
    return {
      heroClass:
        p.heroClass === "ranger" || p.heroClass === "mage" || p.heroClass === "knight"
          ? p.heroClass
          : "knight",
      difficulty:
        p.difficulty === "easy" || p.difficulty === "hard" || p.difficulty === "normal"
          ? p.difficulty
          : "normal",
      crtEnabled: p.crtEnabled === undefined ? true : Boolean(p.crtEnabled),
      musicEnabled: p.musicEnabled === undefined ? true : Boolean(p.musicEnabled),
      muted: Boolean(p.muted),
      touchControls: p.touchControls === undefined ? touchFallback : Boolean(p.touchControls),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function savePixelSettings(settings: PixelSettings): void {
  safeSet(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadPixelProgress(): PixelProgress {
  const raw = safeGet(PROGRESS_KEY);
  if (!raw) return { ...DEFAULT_PROGRESS };
  try {
    const p = JSON.parse(raw) as Partial<PixelProgress>;
    return {
      unlockedStages: Math.max(1, Math.min(4, Math.floor(p.unlockedStages ?? 1))),
      bossRushUnlocked: Boolean(p.bossRushUnlocked),
      clearedCount: Math.max(0, Math.floor(p.clearedCount ?? 0)),
      totalVictories: Math.max(0, Math.floor(p.totalVictories ?? 0)),
      bestScore: Math.max(0, Math.floor(p.bestScore ?? 0)),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function savePixelProgress(progress: PixelProgress): PixelProgress {
  const clean: PixelProgress = {
    unlockedStages: Math.max(1, Math.min(4, Math.floor(progress.unlockedStages))),
    bossRushUnlocked: Boolean(progress.bossRushUnlocked),
    clearedCount: Math.max(0, Math.floor(progress.clearedCount)),
    totalVictories: Math.max(0, Math.floor(progress.totalVictories)),
    bestScore: Math.max(0, Math.floor(progress.bestScore)),
  };
  safeSet(PROGRESS_KEY, JSON.stringify(clean));
  return clean;
}

export function recordStageProgress(stageClearedCount: number, score: number, wonFullGame: boolean): PixelProgress {
  const cur = loadPixelProgress();
  const nextUnlocked = Math.max(cur.unlockedStages, Math.min(4, stageClearedCount + 1));
  const next = savePixelProgress({
    unlockedStages: nextUnlocked,
    bossRushUnlocked: cur.bossRushUnlocked || wonFullGame || stageClearedCount >= 2,
    clearedCount: Math.max(cur.clearedCount, stageClearedCount),
    totalVictories: cur.totalVictories + (wonFullGame ? 1 : 0),
    bestScore: Math.max(cur.bestScore, Math.floor(score)),
  });
  return next;
}

const SEEDED_PIXEL_SCORES: PixelHighScore[] = [
  {
    id: "seed-1",
    name: "NIKHIL",
    score: 48500,
    heroClass: "knight",
    difficulty: "hard",
    stageReached: 5,
    cleared: true,
    relics: 12,
    timeSeconds: 412,
    createdAt: 1700000010000,
  },
  {
    id: "seed-2",
    name: "MANAV",
    score: 34200,
    heroClass: "mage",
    difficulty: "normal",
    stageReached: 5,
    cleared: true,
    relics: 9,
    timeSeconds: 465,
    createdAt: 1700000020000,
  },
  {
    id: "seed-3",
    name: "ANAND",
    score: 21900,
    heroClass: "ranger",
    difficulty: "normal",
    stageReached: 4,
    cleared: false,
    relics: 6,
    timeSeconds: 318,
    createdAt: 1700000030000,
  },
];

export function loadPixelScores(): PixelHighScore[] {
  const raw = safeGet(SCORES_KEY);
  if (!raw) return [...SEEDED_PIXEL_SCORES];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...SEEDED_PIXEL_SCORES];
    const valid = parsed.filter(
      (e): e is PixelHighScore =>
        Boolean(e) &&
        typeof e.id === "string" &&
        typeof e.name === "string" &&
        typeof e.score === "number"
    );
    if (valid.length === 0) return [...SEEDED_PIXEL_SCORES];
    return valid.sort((a, b) => b.score - a.score).slice(0, MAX_SCORES);
  } catch {
    return [...SEEDED_PIXEL_SCORES];
  }
}

export function savePixelScore(
  entry: Omit<PixelHighScore, "id" | "createdAt" | "name">,
  driverName: string
): { scores: PixelHighScore[]; isNewBest: boolean } {
  const existing = loadPixelScores();
  const prevBest = existing[0]?.score ?? 0;
  const cleanName = (driverName || "HERO").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 8) || "HERO";
  const saved: PixelHighScore = {
    ...entry,
    id: `px-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    createdAt: Date.now(),
  };
  const merged = [saved, ...existing]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SCORES);
  safeSet(SCORES_KEY, JSON.stringify(merged));
  return {
    scores: merged,
    isNewBest: saved.score > prevBest,
  };
}

export function clearPixelScores(): PixelHighScore[] {
  safeSet(SCORES_KEY, JSON.stringify(SEEDED_PIXEL_SCORES));
  return [...SEEDED_PIXEL_SCORES];
}

export function heroShortName(hero: HeroClassId): string {
  switch (hero) {
    case "knight":
      return "KNIGHT";
    case "ranger":
      return "RANGER";
    case "mage":
      return "MAGE";
  }
}
