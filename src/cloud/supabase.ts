import { sanitizeDriverName } from "../game/storage";
import type { DifficultyId, GameMode } from "../game/types";

/**
 * Minimal Supabase client for NIK RACE accounts + global records.
 *
 * Talks to Supabase Auth (`/auth/v1`) and PostgREST (`/rest/v1`) directly so
 * the single-file build stays lean. Everything is a safe no-op when the
 * project is not configured (no VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY),
 * so the game keeps working fully offline/local. See docs/supabase-setup.md.
 */

const SESSION_KEY = "nik-race.cloud.session.v1";

export interface CloudConfig {
  url: string;
  anonKey: string;
}

export interface CloudUser {
  id: string;
  email?: string;
}

export interface CloudSession {
  accessToken: string;
  refreshToken: string;
  /** Unix seconds. */
  expiresAt: number;
  user: CloudUser;
}

export class CloudError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "CloudError";
    this.status = status;
  }
}

/**
 * Built-in project connection for NIK-GAME (see supabase/schema.sql).
 * FALLBACK_SUPABASE_ANON_KEY is the project's PUBLIC anon key: it is designed
 * to ship in client apps (it will be visible in the built JS either way), and
 * Row Level Security is what actually protects the data — writes are only
 * accepted from signed-in owners. Never put a secret/service_role key here.
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY env vars override these defaults.
 */
const FALLBACK_SUPABASE_URL = "https://fvvvumrwvzajexfssuia.supabase.co";
const FALLBACK_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ2dnZ1bXJ3dnphamV4ZnNzdWlhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg0OTkyMzEsImV4cCI6MjExNDA3NTIzMX0.8_xmt3FPl5SzEfvY2ueRb_RfZscD47vE64qdMZeGrDQ";

export function getCloudConfig(): CloudConfig | null {
  const url =
    (import.meta.env.VITE_SUPABASE_URL ?? "").trim().replace(/\/+$/, "") ||
    FALLBACK_SUPABASE_URL;
  const anonKey =
    (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim() || FALLBACK_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}

export function isCloudConfigured(): boolean {
  return getCloudConfig() !== null;
}

function requireConfig(): CloudConfig {
  const cfg = getCloudConfig();
  if (!cfg) {
    throw new CloudError(
      "Cloud records are not set up yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see docs/supabase-setup.md).",
      0
    );
  }
  return cfg;
}

/* ------------------------------------------------------------------ */
/* Session storage + change notifications                              */
/* ------------------------------------------------------------------ */

type SessionListener = (session: CloudSession | null) => void;
const listeners = new Set<SessionListener>();

function emit(session: CloudSession | null): void {
  for (const listener of Array.from(listeners)) listener(session);
}

export function subscribeCloudSession(listener: SessionListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function storageGet(): string | null {
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function storageSet(value: string): void {
  try {
    window.localStorage.setItem(SESSION_KEY, value);
  } catch {
    // Ignore storage errors (private mode, quota)
  }
}

function storageRemove(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

/** Synchronous read of the persisted session (may need a refresh). */
export function getStoredSession(): CloudSession | null {
  const raw = storageGet();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null) return null;
    const s = parsed as Partial<CloudSession>;
    if (
      typeof s.accessToken !== "string" ||
      typeof s.refreshToken !== "string" ||
      typeof s.expiresAt !== "number" ||
      typeof s.user?.id !== "string"
    ) {
      return null;
    }
    return {
      accessToken: s.accessToken,
      refreshToken: s.refreshToken,
      expiresAt: s.expiresAt,
      user: { id: s.user.id, email: typeof s.user.email === "string" ? s.user.email : undefined },
    };
  } catch {
    return null;
  }
}

function persistSession(session: CloudSession): void {
  storageSet(JSON.stringify(session));
  emit(session);
}

function clearSession(): void {
  storageRemove();
  emit(null);
}

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */

async function parseBody(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { message: text.slice(0, 200) };
  }
}

function errorMessage(data: unknown, status: number): string {
  if (typeof data === "object" && data !== null) {
    const obj = data as Record<string, unknown>;
    for (const key of ["error_description", "message", "msg", "error"]) {
      const value = obj[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return `Request failed (${status}). Please try again.`;
}

async function fetchJson(
  cfg: CloudConfig,
  path: string,
  init: RequestInit
): Promise<unknown> {
  const res = await fetch(`${cfg.url}${path}`, init);
  const data = await parseBody(res);
  if (!res.ok) throw new CloudError(errorMessage(data, res.status), res.status);
  return data;
}

function jsonHeaders(cfg: CloudConfig, accessToken?: string): Record<string, string> {
  return {
    apikey: cfg.anonKey,
    "Content-Type": "application/json",
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in?: number;
  user: { id: string; email?: string };
}

function toSession(data: TokenResponse): CloudSession {
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt:
      typeof data.expires_at === "number"
        ? data.expires_at
        : Math.floor(Date.now() / 1000) + (data.expires_in ?? 3600),
    user: { id: data.user.id, email: data.user.email },
  };
}

function isTokenResponse(data: unknown): data is TokenResponse {
  if (typeof data !== "object" || data === null) return false;
  const obj = data as Partial<TokenResponse>;
  return (
    typeof obj.access_token === "string" &&
    typeof obj.refresh_token === "string" &&
    typeof obj.user?.id === "string"
  );
}

/** Refresh the stored session if it is expired (or expiring within a minute). */
export async function getValidCloudSession(): Promise<CloudSession | null> {
  const session = getStoredSession();
  if (!session) return null;
  if (Date.now() < session.expiresAt * 1000 - 60_000) return session;
  return refreshCloudSession();
}

export async function refreshCloudSession(): Promise<CloudSession | null> {
  const cfg = getCloudConfig();
  const session = getStoredSession();
  if (!cfg || !session) return null;
  try {
    const data = await fetchJson(cfg, "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: jsonHeaders(cfg),
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    });
    if (!isTokenResponse(data)) throw new CloudError("Invalid refresh response.", 401);
    const next = toSession(data);
    persistSession(next);
    return next;
  } catch {
    clearSession();
    return null;
  }
}

/** Authenticated PostgREST/Auth request with one automatic token refresh on 401. */
async function authedRequest(
  path: string,
  init: RequestInit
): Promise<unknown> {
  const cfg = requireConfig();
  const session = await getValidCloudSession();
  if (!session) throw new CloudError("Please sign in to use cloud records.", 401);

  const attempt = async (accessToken: string) => {
    const res = await fetch(`${cfg.url}${path}`, {
      ...init,
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        apikey: cfg.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    const data = await parseBody(res);
    return { res, data };
  };

  let { res, data } = await attempt(session.accessToken);
  if (res.status === 401) {
    const refreshed = await refreshCloudSession();
    if (refreshed && refreshed.accessToken !== session.accessToken) {
      ({ res, data } = await attempt(refreshed.accessToken));
    }
  }
  if (!res.ok) throw new CloudError(errorMessage(data, res.status), res.status);
  return data;
}

/* ------------------------------------------------------------------ */
/* Accounts (email + password)                                         */
/* ------------------------------------------------------------------ */

export interface SignUpResult {
  user: CloudUser | null;
  /** True when Supabase requires email confirmation before first sign-in. */
  confirmationRequired: boolean;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  driverName: string
): Promise<SignUpResult> {
  const cfg = requireConfig();
  const data = await fetchJson(cfg, "/auth/v1/signup", {
    method: "POST",
    headers: jsonHeaders(cfg),
    body: JSON.stringify({
      email: email.trim(),
      password,
      data: { driver_name: sanitizeDriverName(driverName) },
    }),
  });
  if (isTokenResponse(data)) {
    const session = toSession(data);
    persistSession(session);
    return { user: session.user, confirmationRequired: false };
  }
  const obj = (typeof data === "object" && data !== null ? data : {}) as {
    id?: unknown;
    email?: unknown;
    user?: { id?: unknown; email?: unknown };
  };
  const rawUser = obj.user && typeof obj.user.id === "string" ? obj.user : obj;
  const user: CloudUser | null =
    typeof rawUser.id === "string"
      ? { id: rawUser.id, email: typeof rawUser.email === "string" ? rawUser.email : undefined }
      : null;
  return { user, confirmationRequired: true };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<CloudUser> {
  const cfg = requireConfig();
  const data = await fetchJson(cfg, "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: jsonHeaders(cfg),
    body: JSON.stringify({ email: email.trim(), password }),
  });
  if (!isTokenResponse(data)) {
    throw new CloudError("Sign-in response was incomplete. Please try again.", 401);
  }
  const session = toSession(data);
  persistSession(session);
  return session.user;
}

export async function signOut(): Promise<void> {
  const session = getStoredSession();
  const cfg = getCloudConfig();
  clearSession();
  if (session && cfg) {
    try {
      await fetch(`${cfg.url}/auth/v1/logout`, {
        method: "POST",
        headers: jsonHeaders(cfg, session.accessToken),
      });
    } catch {
      // Server-side sign-out is best effort; the local session is already gone.
    }
  }
}

/** Create/update the signed-in player's public profile row (driver name). */
export async function upsertDriverProfile(driverName: string): Promise<void> {
  const session = await getValidCloudSession();
  if (!session) throw new CloudError("Please sign in to update your profile.", 401);
  await authedRequest("/rest/v1/profiles?on_conflict=id", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({
      id: session.user.id,
      driver_name: sanitizeDriverName(driverName),
      updated_at: new Date().toISOString(),
    }),
  });
}

/* ------------------------------------------------------------------ */
/* Records: submit + leaderboards                                      */
/* ------------------------------------------------------------------ */

const clamp = (value: number, min: number, max: number): number =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
const round1 = (value: number): number => Math.round(value * 10) / 10;

export interface TypingScoreInput {
  mode: GameMode;
  difficulty: DifficultyId;
  score: number;
  wpm: number;
  accuracy: number;
  timeSeconds: number;
  distanceMeters: number;
  placement: number | null;
  carId: string;
  driverName: string;
}

/** Submit a typing result to the global board. Returns false when signed out/unconfigured. */
export async function submitTypingScore(input: TypingScoreInput): Promise<boolean> {
  if (!getCloudConfig()) return false;
  const session = await getValidCloudSession();
  if (!session) return false;
  try {
    await authedRequest("/rest/v1/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        user_id: session.user.id,
        driver_name: sanitizeDriverName(input.driverName),
        mode: input.mode,
        difficulty: input.difficulty,
        score: Math.round(clamp(input.score, 0, 1_000_000)),
        wpm: round1(clamp(input.wpm, 0, 400)),
        accuracy: round1(clamp(input.accuracy, 0, 100)),
        time_seconds: round1(clamp(input.timeSeconds, 0, 86_400)),
        distance_meters: round1(clamp(input.distanceMeters, 0, 100_000)),
        placement: input.placement,
        car_id: input.carId ? input.carId.slice(0, 32) : null,
      }),
    });
    return true;
  } catch {
    return false;
  }
}

export interface DriveScoreInput {
  trackId: string;
  totalTimeSeconds: number;
  placement: number | null;
  carId: string;
  driverName: string;
}

/** Submit a Drive GP result (best finish times chart per track). */
export async function submitDriveScore(input: DriveScoreInput): Promise<boolean> {
  if (!getCloudConfig()) return false;
  const session = await getValidCloudSession();
  if (!session) return false;
  try {
    await authedRequest("/rest/v1/drive_scores", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        user_id: session.user.id,
        driver_name: sanitizeDriverName(input.driverName),
        track_id: input.trackId.slice(0, 32),
        total_time_sec: round1(clamp(input.totalTimeSeconds, 0, 86_400)),
        placement: input.placement,
        car_id: input.carId ? input.carId.slice(0, 32) : null,
      }),
    });
    return true;
  } catch {
    return false;
  }
}

export interface TypingLeaderRow {
  userId: string;
  driverName: string;
  score: number;
  wpm: number;
  accuracy: number;
  carId: string | null;
  createdAt: string;
}

export interface DriveLeaderRow {
  userId: string;
  driverName: string;
  totalTimeSec: number;
  placement: number | null;
  carId: string | null;
  createdAt: string;
}

function asRows(data: unknown): Array<Record<string, unknown>> {
  return Array.isArray(data)
    ? data.filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null)
    : [];
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export async function fetchTypingLeaderboard(
  mode: GameMode,
  difficulty: DifficultyId,
  limit = 50
): Promise<TypingLeaderRow[]> {
  const cfg = requireConfig();
  const qs = new URLSearchParams({
    select: "user_id,driver_name,score,wpm,accuracy,car_id,created_at",
    mode: `eq.${mode}`,
    difficulty: `eq.${difficulty}`,
    order: "score.desc",
    limit: String(Math.min(Math.max(1, Math.round(limit)), 100)),
  });
  const data = await fetchJson(cfg, `/rest/v1/leaderboard_best?${qs.toString()}`, {
    method: "GET",
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` },
  });
  return asRows(data).map((r) => ({
    userId: str(r.user_id),
    driverName: str(r.driver_name) || "DRIVER",
    score: num(r.score),
    wpm: num(r.wpm),
    accuracy: num(r.accuracy),
    carId: typeof r.car_id === "string" ? r.car_id : null,
    createdAt: str(r.created_at),
  }));
}

export async function fetchDriveLeaderboard(
  trackId: string,
  limit = 50
): Promise<DriveLeaderRow[]> {
  const cfg = requireConfig();
  const qs = new URLSearchParams({
    select: "user_id,driver_name,total_time_sec,placement,car_id,created_at",
    track_id: `eq.${trackId}`,
    order: "total_time_sec.asc",
    limit: String(Math.min(Math.max(1, Math.round(limit)), 100)),
  });
  const data = await fetchJson(cfg, `/rest/v1/drive_leaderboard_best?${qs.toString()}`, {
    method: "GET",
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` },
  });
  return asRows(data).map((r) => ({
    userId: str(r.user_id),
    driverName: str(r.driver_name) || "DRIVER",
    totalTimeSec: num(r.total_time_sec),
    placement: typeof r.placement === "number" ? r.placement : null,
    carId: typeof r.car_id === "string" ? r.car_id : null,
    createdAt: str(r.created_at),
  }));
}
