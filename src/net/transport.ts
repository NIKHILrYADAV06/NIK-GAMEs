import { connect as mqttConnect, type MqttClient } from "mqtt";
import { parseEnvelope, type WireEnvelope } from "./protocol";

export type TransportKind = "relay" | "local";

export type TransportStatus = "idle" | "connecting" | "live" | "offline" | "error";

/** Public MQTT-over-WebSocket relays, tried in order. All are free community brokers. */
const RELAY_URLS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://test.mosquitto.org:8081/mqtt",
];

const TOPIC_ROOT = "nikracing/v2";

function relayUrls(): string[] {
  const override =
    typeof window !== "undefined"
      ? (window as unknown as { __NIK_RACE_RELAY__?: string | string[] }).__NIK_RACE_RELAY__
      : undefined;
  if (typeof override === "string" && override) return [override];
  if (Array.isArray(override) && override.length > 0) return override;
  return RELAY_URLS;
}

export function isBrowserOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

export interface RoomTransport {
  readonly kind: TransportKind;
  readonly relay: string;
  connect(roomCode: string): Promise<void>;
  publish(env: WireEnvelope): void;
  onMessage(cb: (env: WireEnvelope) => void): () => void;
  onStatus(cb: (status: TransportStatus, detail?: string) => void): () => void;
  close(): void;
}

abstract class BaseTransport implements RoomTransport {
  abstract readonly kind: TransportKind;
  relay = "";

  protected messageHandlers = new Set<(env: WireEnvelope) => void>();
  protected statusHandlers = new Set<(status: TransportStatus, detail?: string) => void>();
  protected closed = false;

  abstract connect(roomCode: string): Promise<void>;
  abstract publish(env: WireEnvelope): void;
  abstract close(): void;

  onMessage(cb: (env: WireEnvelope) => void): () => void {
    this.messageHandlers.add(cb);
    return () => this.messageHandlers.delete(cb);
  }

  onStatus(cb: (status: TransportStatus, detail?: string) => void): () => void {
    this.statusHandlers.add(cb);
    return () => this.statusHandlers.delete(cb);
  }

  protected emitMessage(env: WireEnvelope): void {
    for (const cb of this.messageHandlers) cb(env);
  }

  protected emitStatus(status: TransportStatus, detail?: string): void {
    for (const cb of this.statusHandlers) cb(status, detail);
  }
}

/** Same-browser rooms over BroadcastChannel: instant, and works with no network at all. */
export class LocalRoomTransport extends BaseTransport {
  readonly kind = "local" as const;
  relay = "This device";

  private channel: BroadcastChannel | null = null;

  async connect(roomCode: string): Promise<void> {
    if (typeof BroadcastChannel === "undefined") {
      this.emitStatus("error", "This browser can't host same-device rooms.");
      throw new Error("BroadcastChannel unsupported");
    }
    this.emitStatus("connecting");
    const channel = new BroadcastChannel(`nikracing-v2-${roomCode}`);
    this.channel = channel;
    channel.onmessage = (event: MessageEvent) => {
      const env = typeof event.data === "string" ? parseEnvelope(event.data) : null;
      if (env) this.emitMessage(env);
    };
    this.emitStatus("live");
  }

  publish(env: WireEnvelope): void {
    if (!this.channel || this.closed) return;
    this.channel.postMessage(JSON.stringify(env));
  }

  close(): void {
    this.closed = true;
    try {
      this.channel?.close();
    } catch {
      // ignore
    }
    this.channel = null;
  }
}

/**
 * Rooms over a public MQTT relay (WebSocket). Keeps the app 100% static-hostable:
 * the broker fans out small JSON packets to everyone in the room topic.
 */
export class RelayRoomTransport extends BaseTransport {
  readonly kind = "relay" as const;

  private client: MqttClient | null = null;
  private topic = "";

  async connect(roomCode: string): Promise<void> {
    if (!isBrowserOnline()) {
      this.emitStatus("offline", "You're offline — solo play still works.");
      throw new Error("offline");
    }

    this.topic = `${TOPIC_ROOT}/${roomCode}/room`;
    let lastError = "Couldn't reach a race relay.";

    for (const url of relayUrls()) {
      if (this.closed) break;
      this.emitStatus("connecting", `Reaching ${url.replace("wss://", "")}`);
      try {
        await this.openClient(url);
        this.relay = url;
        this.emitStatus("live", "Connected");
        return;
      } catch {
        lastError = isBrowserOnline()
          ? "Couldn't reach a race relay. Check your connection and try again."
          : "You're offline — solo play still works.";
        this.teardownClient();
      }
    }

    this.emitStatus(isBrowserOnline() ? "error" : "offline", lastError);
    throw new Error(lastError);
  }

  private openClient(url: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const client = mqttConnect(url, {
        clientId: `nikracing_${Math.random().toString(16).slice(2, 12)}`,
        clean: true,
        connectTimeout: 6500,
        reconnectPeriod: 0,
        keepalive: 25,
        protocolVersion: 4,
      });
      this.client = client;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error("relay timeout"));
      }, 7500);

      client.on("connect", () => {
        client.subscribe(this.topic, { qos: 0 }, (err) => {
          clearTimeout(timer);
          if (settled) return;
          if (err) {
            settled = true;
            reject(err);
            return;
          }
          settled = true;
          resolve();
        });
      });

      client.on("message", (_topic: string, payload: Uint8Array) => {
        if (this.closed) return;
        const text = typeof payload === "string" ? payload : new TextDecoder().decode(payload);
        const env = parseEnvelope(text);
        if (env) this.emitMessage(env);
      });

      client.on("error", (err: Error) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
          return;
        }
        this.emitStatus(isBrowserOnline() ? "error" : "offline", "Lost the race relay.");
      });

      client.on("close", () => {
        if (this.closed) return;
        this.emitStatus(isBrowserOnline() ? "error" : "offline", "Lost the race relay.");
      });
    });
  }

  private teardownClient(): void {
    const client = this.client;
    this.client = null;
    if (!client) return;
    try {
      client.removeAllListeners();
      client.end(true);
    } catch {
      // ignore
    }
  }

  publish(env: WireEnvelope): void {
    const client = this.client;
    if (!client || this.closed || !client.connected) return;
    client.publish(this.topic, JSON.stringify(env), { qos: 0 });
  }

  close(): void {
    this.closed = true;
    if (this.client?.connected) {
      try {
        this.client.end(true);
      } catch {
        // ignore
      }
    }
    this.teardownClient();
  }
}

export function createRoomTransport(kind: TransportKind): RoomTransport {
  return kind === "local" ? new LocalRoomTransport() : new RelayRoomTransport();
}
