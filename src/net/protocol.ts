import type { DifficultyId, GameMode } from "../game/types";

export const PROTOCOL_VERSION = 1;
export const MAX_ONLINE_PLAYERS = 4;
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
    }
  | { t: "start"; mode: GameMode; difficulty: DifficultyId }
  | { t: "state"; state: RacerNetState }
  | { t: "bye"; reason?: string };

export interface WireEnvelope {
  v: number;
  from: string;
  sentAt: number;
  ev: RoomEvent;
}

export function randomClientId(): string {
  let out = "";
  for (let i = 0; i < 10; i++) {
    out += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return out.toLowerCase();
}

export function randomRoomCode(): string {
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return out;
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

/** Defensive parsing: relays are public, so never trust the wire shape. */
export function parseEnvelope(raw: string): WireEnvelope | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const env = data as Partial<WireEnvelope>;
  if (env.v !== PROTOCOL_VERSION || typeof env.from !== "string" || !env.ev) return null;
  const ev = env.ev as Partial<RoomEvent> & { t?: string };
  if (typeof ev.t !== "string") return null;

  switch (ev.t) {
    case "hello":
      if (typeof ev.name !== "string" || typeof ev.carId !== "string") return null;
      break;
    case "roster": {
      if (
        typeof ev.hostId !== "string" ||
        !Array.isArray(ev.players) ||
        typeof ev.racing !== "boolean" ||
        (ev.mode !== "gp" && ev.mode !== "blitz") ||
        (ev.difficulty !== "street" && ev.difficulty !== "gt" && ev.difficulty !== "apex")
      ) {
        return null;
      }
      const players = ev.players.filter(
        (p): p is NetPlayer =>
          !!p &&
          typeof p.id === "string" &&
          typeof p.name === "string" &&
          typeof p.carId === "string" &&
          typeof p.slot === "number"
      );
      if (players.length === 0) return null;
      return {
        v: PROTOCOL_VERSION,
        from: env.from,
        sentAt: typeof env.sentAt === "number" ? env.sentAt : Date.now(),
        ev: { ...(ev as RoomEvent), players },
      } as WireEnvelope;
    }
    case "start":
      if ((ev.mode !== "gp" && ev.mode !== "blitz")) return null;
      if (ev.difficulty !== "street" && ev.difficulty !== "gt" && ev.difficulty !== "apex") {
        return null;
      }
      break;
    case "state": {
      const s = (ev as { state?: Partial<RacerNetState> }).state;
      if (
        !s ||
        typeof s.x !== "number" ||
        !Number.isFinite(s.x) ||
        typeof s.vx !== "number" ||
        !Number.isFinite(s.vx) ||
        typeof s.finished !== "boolean"
      ) {
        return null;
      }
      break;
    }
    case "bye":
      break;
    default:
      return null;
  }

  return {
    v: PROTOCOL_VERSION,
    from: env.from,
    sentAt: typeof env.sentAt === "number" ? env.sentAt : Date.now(),
    ev: ev as RoomEvent,
  };
}
