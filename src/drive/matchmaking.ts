import { connect as mqttConnect, type MqttClient } from "mqtt";
import { getDriveRelays, randomDriveRoomCode } from "./net";

/**
 * One-tap quick matchmaking over the same public MQTT relays as race rooms.
 *
 * Searchers heartbeat "look" packets on a queue topic (`grid` for a 2–6 car
 * race, `duel` for a 1v1). When two searchers see each other, the one with
 * the lexicographically smaller client id deterministically becomes the
 * offerer: it mints a room code, the other accepts, and both sides resolve
 * into a DriveNet room (offerer hosts). No backend required.
 */

export interface QuickMatchProfile {
  id: string;
  name: string;
  carId: string;
}

export interface QuickMatchResult {
  code: string;
  isHost: boolean;
}

export type QuickMatchStatus = "searching" | "found" | "timeout" | "error";

interface MmMsg {
  k: "look" | "offer" | "accept";
  id?: string;
  from?: string;
  to?: string;
  code?: string;
  ts: number;
}

type ConnectFn = (url: string, options: Record<string, unknown>) => MqttClient;

const FRESH_MS = 15_000;

/** Deterministic host election: the lower client id offers, the higher accepts. */
export function isOfferer(selfId: string, otherId: string): boolean {
  return selfId < otherId;
}

function parseMmMsg(raw: string): MmMsg | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const msg = data as Record<string, unknown>;
  if (msg.k !== "look" && msg.k !== "offer" && msg.k !== "accept") return null;
  if (typeof msg.ts !== "number" || !Number.isFinite(msg.ts)) return null;
  const str = (v: unknown) => (typeof v === "string" && v.length > 0 && v.length <= 64 ? v : undefined);
  return {
    k: msg.k,
    id: str(msg.id),
    from: str(msg.from),
    to: str(msg.to),
    code: str(msg.code),
    ts: msg.ts,
  };
}

export interface QuickMatchOptions {
  timeoutMs?: number;
  heartbeatMs?: number;
  connectFn?: ConnectFn;
}

export class QuickMatch {
  private client: MqttClient | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private deadline: ReturnType<typeof setTimeout> | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private settled = false;
  private offeredTo = new Set<string>();
  private pendingOffer: { to: string; code: string } | null = null;
  private finishFn: ((result: QuickMatchResult, flushFirst?: boolean) => void) | null = null;
  private topic = "";
  private rejectFn: ((err: Error) => void) | null = null;

  constructor(
    private me: QuickMatchProfile,
    private opts: QuickMatchOptions = {}
  ) {}

  private get timeoutMs(): number {
    return this.opts.timeoutMs ?? 30_000;
  }

  private get heartbeatMs(): number {
    return this.opts.heartbeatMs ?? 2_000;
  }

  cancel(): void {
    if (this.settled) return;
    this.settled = true;
    const reject = this.rejectFn;
    this.cleanup();
    reject?.(new Error("cancelled"));
  }

  async search(
    duel: boolean,
    onStatus: (status: QuickMatchStatus, detail?: string) => void
  ): Promise<QuickMatchResult> {
    this.settled = false;
    this.offeredTo.clear();
    this.pendingOffer = null;
    this.finishFn = null;
    this.topic = `nik-race/mm/${duel ? "duel" : "grid"}`;
    onStatus("searching");

    return new Promise<QuickMatchResult>((resolve, reject) => {
      this.rejectFn = reject;
      const finish = (result: QuickMatchResult, flushFirst = false) => {
        if (this.settled) return;
        this.settled = true;
        onStatus("found");
        if (flushFirst && this.client?.connected) {
          // Let the queued QoS 0 accept frame flush over the WebSocket before closing.
          if (this.heartbeat) clearInterval(this.heartbeat);
          if (this.deadline) clearTimeout(this.deadline);
          this.heartbeat = null;
          this.deadline = null;
          this.flushTimer = setTimeout(() => this.cleanup(), 180);
        } else {
          this.cleanup();
        }
        resolve(result);
      };
      this.finishFn = finish;

      this.deadline = setTimeout(() => {
        if (this.settled) return;
        this.settled = true;
        onStatus("timeout", "No racers in the queue right now.");
        this.cleanup();
        reject(new Error("timeout"));
      }, this.timeoutMs);

      void this.connectWithFallback()
        .then(() => {
          if (this.settled) return;
          this.publishLook();
          this.heartbeat = setInterval(() => this.publishLook(), this.heartbeatMs);
        })
        .catch(() => {
          if (this.settled) return;
          this.settled = true;
          onStatus("error", "Couldn't reach a race relay. Check your connection.");
          this.cleanup();
          reject(new Error("relay"));
        });
    });
  }

  private async connectWithFallback(): Promise<void> {
    let lastErr: unknown = null;
    for (const url of getDriveRelays()) {
      if (this.settled) return;
      try {
        await this.openClient(url);
        return;
      } catch (err) {
        lastErr = err;
        this.teardownClient();
      }
    }
    throw lastErr ?? new Error("no relay");
  }

  private openClient(url: string): Promise<void> {
    const connectFn = this.opts.connectFn ?? (mqttConnect as ConnectFn);
    return new Promise<void>((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        reject(new Error("timeout"));
      }, 7_000);
      let client: MqttClient;
      try {
        client = connectFn(url, {
          clientId: `nikmm_${Math.random().toString(16).slice(2, 12)}`,
          clean: true,
          connectTimeout: 6_000,
          reconnectPeriod: 0,
          keepalive: 25,
          protocolVersion: 4,
        });
      } catch (err) {
        clearTimeout(timer);
        reject(err instanceof Error ? err : new Error("connect failed"));
        return;
      }
      this.client = client;
      client.on("connect", () => {
        client.subscribe(this.topic, { qos: 0 }, (err) => {
          clearTimeout(timer);
          if (done) return;
          done = true;
          if (err) reject(err);
          else resolve();
        });
      });
      client.on("message", (_topic: string, payload: Buffer) => {
        if (this.settled) return;
        const msg = parseMmMsg(payload.toString());
        if (msg) this.handle(msg);
      });
      client.on("error", () => {
        clearTimeout(timer);
        if (!done) {
          done = true;
          reject(new Error("relay error"));
        }
      });
    });
  }

  private handle(msg: MmMsg): void {
    const now = Date.now();
    if (Math.abs(now - msg.ts) > FRESH_MS) return;
    const finish = this.finishFn;

    if (msg.k === "look") {
      const otherId = msg.id;
      if (!otherId || otherId === this.me.id) return;
      if (!isOfferer(this.me.id, otherId)) return;
      // Re-send the same pending offer if the peer missed the first QoS 0 packet.
      if (this.pendingOffer && this.pendingOffer.to === otherId) {
        this.publish({
          k: "offer",
          from: this.me.id,
          to: otherId,
          code: this.pendingOffer.code,
          ts: Date.now(),
        });
        return;
      }
      if (this.offeredTo.has(otherId)) return;
      const code = randomDriveRoomCode();
      this.offeredTo.add(otherId);
      this.pendingOffer = { to: otherId, code };
      this.publish({ k: "offer", from: this.me.id, to: otherId, code, ts: Date.now() });
      return;
    }

    if (msg.k === "offer") {
      if (msg.to !== this.me.id || !msg.from || !msg.code) return;
      const cleanCode = msg.code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      if (cleanCode.length < 4) return;
      this.publish({ k: "accept", from: this.me.id, to: msg.from, code: cleanCode, ts: Date.now() });
      finish?.({ code: cleanCode, isHost: false }, true);
      return;
    }

    if (msg.k === "accept") {
      if (msg.to !== this.me.id || !msg.from || !msg.code) return;
      const cleanCode = msg.code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      if (!this.pendingOffer || this.pendingOffer.to !== msg.from) return;
      if (this.pendingOffer.code !== cleanCode) return;
      finish?.({ code: this.pendingOffer.code, isHost: true });
    }
  }

  private publishLook(): void {
    this.publish({ k: "look", id: this.me.id, ts: Date.now() });
  }

  private publish(msg: MmMsg): void {
    if (!this.client?.connected || this.settled) return;
    try {
      this.client.publish(this.topic, JSON.stringify(msg), { qos: 0 }, () => {});
    } catch {
      // ignore — the next heartbeat retries
    }
  }

  private teardownClient(): void {
    try {
      this.client?.end(true);
    } catch {
      // ignore
    }
    this.client = null;
  }

  private cleanup(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.deadline) clearTimeout(this.deadline);
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.heartbeat = null;
    this.deadline = null;
    this.flushTimer = null;
    this.teardownClient();
  }
}
