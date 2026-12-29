import type { DifficultyId, GameMode } from "../game/types";

export const PROTOCOL_VERSION = 1;
export const MAX_ONLINE_PLAYERS = 4;
/** 1v1 challenge rooms cap the grid at two humans — no CPU rivals. */
export const MAX_DUEL_PLAYERS = 2;
export const REMOTE_LANES = [0, 1, 3] as const;

const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export interface NetPlayer {
  id: string;
  name: string;
  carId: string;
  slot: number;
}

export interface RacerNetState {
  x: number;
  vx: number;
  finished: boolean;
  finishTime: number | null;
}

export type RoomEvent =
  | { t: "hello"; name: string; carId: string }
  | {
      t: "roster";
      hostId: string;
      players: NetPlayer[];
      racing: boolean;
      mode: GameMode;
      difficulty: DifficultyId;
      /** 1v1 challenge room: exactly two humans, no CPU fill. */
      duel?: boolean;
    }
  | { t: "start"; mode: GameMode; difficulty: DifficultyId; startAt?: number; duel?: boolean }
  | { t: "state"; state: RacerNetState }
  | { t: "bye"; reason?: string };

export interface WireEnvelope {
  v: number;
  from: string;
  sentAt: number;
  ev: RoomEvent;
}

function randomFromAlphabet(alphabet: string, length: number): string {
  const pick = (index: number) => alphabet[index % alphabet.length];
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoObj?.getRandomValues) {
    const values = new Uint32Array(length);
    cryptoObj.getRandomValues(values);
    let out = "";
    for (const value of values) out += pick(value);
    return out;
  }
  let out = "";
  for (let i = 0; i < length; i++) {
    out += pick(Math.floor(Math.random() * alphabet.length));
  }
  return out;
}

export function randomClientId(): string {
  return randomFromAlphabet(ROOM_ALPHABET, 10).toLowerCase();
}

export function randomRoomCode(): string {
  return randomFromAlphabet(ROOM_ALPHABET, 5);
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}

export function isValidRoomCode(code: string): boolean {
  return normalizeRoomCode(code).length >= 4;
}

const MAX_ID_LENGTH = 64;
const MAX_NAME_LENGTH = 32;
const MAX_CAR_ID_LENGTH = 32;

function isBoundedString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maxLength;
}

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

/** Defensive parsing: relays are public, so never trust the wire shape. */
export function parseEnvelope(raw: string): WireEnvelope | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const env = data as Partial<WireEnvelope>;
  if (env.v !== PROTOCOL_VERSION || !isBoundedString(env.from, MAX_ID_LENGTH) || !env.ev) return null;
  const ev = env.ev as Partial<RoomEvent> & { t?: string };
  if (typeof ev.t !== "string") return null;

  const sentAt = isFiniteInRange(env.sentAt, 0, Number.MAX_SAFE_INTEGER) ? env.sentAt : Date.now();

  switch (ev.t) {
    case "hello":
      if (!isBoundedString(ev.name, MAX_NAME_LENGTH) || !isBoundedString(ev.carId, MAX_CAR_ID_LENGTH)) return null;
      break;
    case "roster": {
      if (
        !isBoundedString(ev.hostId, MAX_ID_LENGTH) ||
        !Array.isArray(ev.players) ||
        ev.players.length > MAX_ONLINE_PLAYERS ||
        (ev.duel !== undefined && typeof ev.duel !== "boolean") ||
        typeof ev.racing !== "boolean" ||
        (ev.mode !== "gp" && ev.mode !== "blitz") ||
        (ev.difficulty !== "street" && ev.difficulty !== "gt" && ev.difficulty !== "apex")
      ) {
        return null;
      }
      const seenIds = new Set<string>();
      const seenSlots = new Set<number>();
      const players: NetPlayer[] = [];
      for (const p of ev.players) {
        if (
          !p ||
          typeof p !== "object" ||
          !isBoundedString(p.id, MAX_ID_LENGTH) ||
          !isBoundedString(p.name, MAX_NAME_LENGTH) ||
          !isBoundedString(p.carId, MAX_CAR_ID_LENGTH) ||
          !Number.isInteger(p.slot) ||
          p.slot < 0 ||
          p.slot >= MAX_ONLINE_PLAYERS ||
          seenIds.has(p.id) ||
          seenSlots.has(p.slot)
        ) {
          continue;
        }
        seenIds.add(p.id);
        seenSlots.add(p.slot);
        players.push({ id: p.id, name: p.name, carId: p.carId, slot: p.slot });
      }
      if (players.length === 0) return null;
      return {
        v: PROTOCOL_VERSION,
        from: env.from,
        sentAt,
        ev: { ...(ev as Extract<RoomEvent, { t: "roster" }>), players },
      };
    }
    case "start": {
      if (ev.duel !== undefined && typeof ev.duel !== "boolean") return null;
      if ((ev.mode !== "gp" && ev.mode !== "blitz")) return null;
      if (ev.difficulty !== "street" && ev.difficulty !== "gt" && ev.difficulty !== "apex") {
        return null;
      }
      const startEv = ev as Extract<RoomEvent, { t: "start" }>;
      if (startEv.startAt !== undefined) {
        if (!isFiniteInRange(startEv.startAt, 0, Number.MAX_SAFE_INTEGER)) return null;
        const now = Date.now();
        // Ignore starts from the far past/future — clock skew is tolerated, absurd values are not.
        if (startEv.startAt < now - 5_000 || startEv.startAt > now + 60_000) return null;
      }
      break;
    }
    case "state": {
      const s = (ev as { state?: Partial<RacerNetState> }).state;
      if (
        !s ||
        typeof s !== "object" ||
        !isFiniteInRange(s.x, 0, 100_000) ||
        !isFiniteInRange(s.vx, 0, 80) ||
        typeof s.finished !== "boolean" ||
        (s.finishTime !== null &&
          s.finishTime !== undefined &&
          !isFiniteInRange(s.finishTime, 0, 3_600))
      ) {
        return null;
      }
      break;
    }
    case "bye":
      if (ev.reason !== undefined && typeof ev.reason !== "string") return null;
      break;
    default:
      return null;
  }

  return {
    v: PROTOCOL_VERSION,
    from: env.from,
    sentAt,
    ev: ev as RoomEvent,
  };
}
