import { connect as mqttConnect, type MqttClient } from "mqtt";

/**
 * Lightweight real-time multiplayer for drive mode over the same public MQTT
 * relays as the typing rooms. Every client simulates its own car locally and
 * broadcasts {totalDist, lat, speed} at ~10 Hz; peers render each other and
 * the local field counts everyone toward placement. The host publishes a
 * shared start timestamp so the grid launches together.
 */

const RELAYS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://test.mosquitto.org:8081/mqtt",
];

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
}

export type DriveNetStatus = "idle" | "connecting" | "live" | "error";

interface WireMsg {
  kind: "state" | "start" | "bye";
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

export class DriveNet {
  private client: MqttClient | null = null;
  private topic = "";
  private closed = false;
  private peers = new Map<string, DrivePeerState>();
  onPeers: ((peers: DrivePeerState[]) => void) | null = null;
  onStart: ((startAt: number) => void) | null = null;
  onStatus: ((status: DriveNetStatus, message: string) => void) | null = null;

  constructor(private me: DrivePeerProfile) {}

  updateProfile(name: string, carId: string): void {
    this.me = { ...this.me, name, carId };
  }

  get roomCode(): string {
    return this.topic.split("/").pop() ?? "";
  }

  async connect(roomCode: string): Promise<void> {
    this.closed = false;
    this.topic = `nik-race/drive/${roomCode.toUpperCase()}`;
    this.onStatus?.("connecting", "Reaching relay…");
    let lastError = "Couldn't reach a race relay.";
    for (const url of RELAYS) {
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
        try {
          const msg = JSON.parse(payload.toString()) as WireMsg;
          this.handle(msg);
        } catch {
          // ignore malformed packets from the public relay
        }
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
    if (msg.kind === "start" && typeof msg.startAt === "number") {
      this.onStart?.(msg.startAt);
      return;
    }
    if (msg.kind === "bye") {
      this.peers.delete(msg.id);
      this.emitPeers();
      return;
    }
    if (msg.kind === "state") {
      this.peers.set(msg.id, {
        id: msg.id,
        name: msg.name ?? "DRIVER",
        carId: msg.carId ?? "phantom",
        total: msg.total ?? 0,
        lat: msg.lat ?? 0,
        speed: msg.speed ?? 0,
        finished: Boolean(msg.finished),
        ts: msg.ts,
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
    const msg: WireMsg = {
      kind: "state",
      id: this.me.id,
      name: this.me.name,
      carId: this.me.carId,
      total: Math.round(total * 10) / 10,
      lat: Math.round(lat * 100) / 100,
      speed: Math.round(speed * 10) / 10,
      finished,
      ts: Date.now(),
    };
    this.client.publish(this.topic, JSON.stringify(msg), { qos: 0 }, () => {});
  }

  publishStart(startAt: number): void {
    if (!this.client?.connected) return;
    const msg: WireMsg = { kind: "start", id: this.me.id, startAt, ts: Date.now() };
    this.client.publish(this.topic, JSON.stringify(msg), { qos: 0 }, () => {});
  }

  leave(): void {
    this.closed = true;
    if (this.client?.connected) {
      const msg: WireMsg = { kind: "bye", id: this.me.id, ts: Date.now() };
      this.client.publish(this.topic, JSON.stringify(msg), { qos: 0 }, () => {});
    }
    this.teardown();
    this.peers.clear();
    this.onStatus?.("idle", "");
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
  let code = "";
  for (let i = 0; i < 5; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}
