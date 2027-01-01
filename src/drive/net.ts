import { connect as mqttConnect, type MqttClient } from "mqtt";

/**
 * Lightweight real-time multiplayer for drive mode over the same public MQTT
 * relays. Every client simulates its own car locally and
 * broadcasts {totalDist, lat, speed} at ~10 Hz; peers render each other and
 * the local field counts everyone toward placement. The host publishes a
 * shared start timestamp so the grid launches together.
 */

/** Public MQTT relays (first reachable wins — peers must land on the same one). */
export const DRIVE_RELAYS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://test.mosquitto.org:8081/mqtt",
];

/** Active relay list, honoring the optional `/?relay=wss://...` override from main.tsx. */
export function getDriveRelays(): string[] {
  const override =
    typeof window !== "undefined"
      ? (window as unknown as { __NIK_RACE_RELAY__?: unknown }).__NIK_RACE_RELAY__
      : undefined;
  if (typeof override === "string" && /^wss?:\/\//.test(override)) {
    return [override, ...DRIVE_RELAYS.filter((u) => u !== override)];
  }
  return DRIVE_RELAYS;
}

export interface DrivePeerProfile {
  id: string;
  name: string;
  carId: string;
}

export interface DrivePeerState extends DrivePeerProfile {
  total: number;
  lat: number;
  speed: number;
  finished: boolean;
  ts: number;
  /** Sender is in a 1v1 duel room (host flag carried on its state packets). */
  duel?: boolean;
}

export type DriveNetStatus = "idle" | "connecting" | "live" | "error";

interface WireMsg {
  kind: "state" | "start" | "bye";
  duel?: boolean;
  id: string;
  name?: string;
  carId?: string;
  total?: number;
  lat?: number;
  speed?: number;
  finished?: boolean;
  startAt?: number;
  ts: number;
}

const MAX_ID_LENGTH = 64;

function sanitizePeerName(raw: unknown): string {
  const text = typeof raw === "string" ? raw : "";
  return text.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 10) || "DRIVER";
}

function sanitizeCarId(raw: unknown): string {
  return typeof raw === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(raw) ? raw : "phantom";
}

function finiteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

/** Validate a packet from the public relay before it can touch game state. */
function parseWireMsg(raw: string): WireMsg | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const msg = data as Record<string, unknown>;
  if (typeof msg.id !== "string" || msg.id.length === 0 || msg.id.length > MAX_ID_LENGTH) return null;
  if (!finiteInRange(msg.ts, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (msg.duel !== undefined && typeof msg.duel !== "boolean") return null;

  if (msg.kind === "bye") {
    return { kind: "bye", id: msg.id, ts: msg.ts };
  }
  if (msg.kind === "start") {
    if (!finiteInRange(msg.startAt, 0, Number.MAX_SAFE_INTEGER)) return null;
    const now = Date.now();
    if (msg.startAt < now - 5_000 || msg.startAt > now + 15_000) return null;
    return { kind: "start", id: msg.id, startAt: msg.startAt, ts: msg.ts, duel: msg.duel };
  }
  if (msg.kind !== "state") return null;
  if (
    !finiteInRange(msg.total, -1_000, 1_000_000) ||
    !finiteInRange(msg.lat, -100, 100) ||
    !finiteInRange(msg.speed, 0, 200) ||
    (msg.finished !== undefined && typeof msg.finished !== "boolean")
  ) {
    return null;
  }
  return {
    kind: "state",
    id: msg.id,
    name: sanitizePeerName(msg.name),
    carId: sanitizeCarId(msg.carId),
    total: msg.total,
    lat: msg.lat,
    speed: msg.speed,
    finished: Boolean(msg.finished),
    ts: msg.ts,
    duel: msg.duel,
  };
}

export class DriveNet {
  /** 1v1 duel room: stamped onto state/start packets so joiners learn the mode. */
  duel = false;
  private client: MqttClient | null = null;
  private topic = "";
  private closed = false;
  private peers = new Map<string, DrivePeerState>();
  private lastMsgTs = new Map<string, number>();
  onPeers: ((peers: DrivePeerState[]) => void) | null = null;
  onStart: ((startAt: number) => void) | null = null;
  onStatus: ((status: DriveNetStatus, message: string) => void) | null = null;

  constructor(private me: DrivePeerProfile) {
    this.me = { ...me, name: sanitizePeerName(me.name), carId: sanitizeCarId(me.carId) };
  }

  updateProfile(name: string, carId: string): void {
    this.me = { ...this.me, name: sanitizePeerName(name), carId: sanitizeCarId(carId) };
  }

  get roomCode(): string {
    return this.topic.split("/").pop() ?? "";
  }

  async connect(roomCode: string): Promise<void> {
    this.closed = false;
    this.topic = `nik-race/drive/${roomCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}`;
    this.onStatus?.("connecting", "Reaching relay…");
    let lastError = "Couldn't reach a race relay.";
    for (const url of getDriveRelays()) {
      if (this.closed) return;
      try {
        await this.openClient(url);
        this.onStatus?.("live", "Connected — share the room code!");
        this.publishState(0, 0, 0, false);
        return;
      } catch {
        lastError = "Couldn't reach a race relay. Check your connection.";
        this.teardown();
      }
    }
    this.onStatus?.("error", lastError);
    throw new Error(lastError);
  }

  private openClient(url: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error("timeout"));
      }, 7000);
      const client = mqttConnect(url, {
        clientId: `nikdrive_${Math.random().toString(16).slice(2, 12)}`,
        clean: true,
        connectTimeout: 6000,
        reconnectPeriod: 0,
        keepalive: 25,
        protocolVersion: 4,
      });
      this.client = client;
      client.on("connect", () => {
        client.subscribe(this.topic, { qos: 0 }, (err) => {
          window.clearTimeout(timer);
          if (settled) return;
          settled = true;
          if (err) reject(err);
          else resolve();
        });
      });
      client.on("message", (_topic, payload) => {
        if (this.closed) return;
        const msg = parseWireMsg(payload.toString());
        if (msg) this.handle(msg);
      });
      client.on("error", () => {
        window.clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error("relay error"));
          return;
        }
        if (!this.closed) this.onStatus?.("error", "Lost connection to race relay.");
      });
    });
  }

  private handle(msg: WireMsg): void {
    if (msg.id === this.me.id) return;

    // Drop stale/out-of-order packets from the same sender (QoS 0 can reorder).
    // Freshness below always uses the local receive clock, never the sender's.
    const previousTs = this.lastMsgTs.get(msg.id) ?? 0;
    if (msg.ts < previousTs) return;
    this.lastMsgTs.set(msg.id, msg.ts);

    if (msg.kind === "start" && typeof msg.startAt === "number") {
      this.onStart?.(msg.startAt);
      return;
    }
    if (msg.kind === "bye") {
      this.peers.delete(msg.id);
      this.lastMsgTs.delete(msg.id);
      this.emitPeers();
      return;
    }
    if (msg.kind === "state") {
      if (
        !finiteInRange(msg.total, -1_000, 1_000_000) ||
        !finiteInRange(msg.lat, -100, 100) ||
        !finiteInRange(msg.speed, 0, 200)
      ) {
        return;
      }
      this.peers.set(msg.id, {
        id: msg.id,
        name: sanitizePeerName(msg.name),
        carId: sanitizeCarId(msg.carId),
        total: msg.total,
        lat: msg.lat,
        speed: msg.speed,
        finished: Boolean(msg.finished),
        ts: Date.now(),
        duel: Boolean(msg.duel),
      });
      this.emitPeers();
    }
  }

  private emitPeers(): void {
    const now = Date.now();
    for (const [id, p] of this.peers) {
      if (now - p.ts > 5000) this.peers.delete(id);
    }
    this.onPeers?.([...this.peers.values()]);
  }

  publishState(total: number, lat: number, speed: number, finished: boolean): void {
    if (!this.client?.connected) return;
    const clean = (value: number, min: number, max: number) =>
      Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : 0;
    const msg: WireMsg = {
      kind: "state",
      id: this.me.id,
      name: this.me.name,
      carId: this.me.carId,
      total: Math.round(clean(total, -1_000, 1_000_000) * 10) / 10,
      lat: Math.round(clean(lat, -100, 100) * 100) / 100,
      speed: Math.round(clean(speed, 0, 200) * 10) / 10,
      finished: Boolean(finished),
      ts: Date.now(),
      duel: this.duel || undefined,
    };
    this.client.publish(this.topic, JSON.stringify(msg), { qos: 0 }, () => {});
  }

  publishStart(startAt: number): void {
    if (!this.client?.connected) return;
    const msg: WireMsg = { kind: "start", id: this.me.id, startAt, ts: Date.now(), duel: this.duel || undefined };
    this.client.publish(this.topic, JSON.stringify(msg), { qos: 0 }, () => {});
  }

  leave(): void {
    this.closed = true;
    const client = this.client;
    this.client = null;
    this.peers.clear();
    this.lastMsgTs.clear();
    this.onStatus?.("idle", "");
    if (client?.connected) {
      const msg: WireMsg = { kind: "bye", id: this.me.id, ts: Date.now() };
      let ended = false;
      const done = () => {
        if (ended) return;
        ended = true;
        try {
          client.end(true);
        } catch {
          // ignore
        }
      };
      const flushTimer = window.setTimeout(done, 150);
      try {
        client.publish(this.topic, JSON.stringify(msg), { qos: 0 }, () => {
          window.clearTimeout(flushTimer);
          done();
        });
      } catch {
        window.clearTimeout(flushTimer);
        done();
      }
      return;
    }
    try {
      client?.end(true);
    } catch {
      // ignore
    }
  }

  private teardown(): void {
    try {
      this.client?.end(true);
    } catch {
      // ignore
    }
    this.client = null;
  }
}

export function randomDriveRoomCode(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoObj?.getRandomValues) {
    const values = new Uint32Array(5);
    cryptoObj.getRandomValues(values);
    let code = "";
    for (const value of values) code += alphabet[value % alphabet.length];
    return code;
  }
  let code = "";
  for (let i = 0; i < 5; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}
