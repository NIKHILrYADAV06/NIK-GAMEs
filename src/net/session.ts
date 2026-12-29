import type { DifficultyId, GameMode } from "../game/types";
import {
  MAX_DUEL_PLAYERS,
  MAX_ONLINE_PLAYERS,
  PROTOCOL_VERSION,
  normalizeRoomCode,
  randomRoomCode,
  type NetPlayer,
  type RacerNetState,
  type RoomEvent,
  type WireEnvelope,
} from "./protocol";
import {
  createRoomTransport,
  isBrowserOnline,
  type RoomTransport,
  type TransportKind,
  type TransportStatus,
} from "./transport";

export type SessionPhase = "idle" | "connecting" | "lobby" | "racing" | "error";

export interface SessionProfile {
  id: string;
  name: string;
  carId: string;
}

export interface SessionSnapshot {
  phase: SessionPhase;
  transportKind: TransportKind;
  transportStatus: TransportStatus;
  statusDetail: string | null;
  roomCode: string;
  isHost: boolean;
  hostId: string | null;
  players: NetPlayer[];
  mode: GameMode;
  difficulty: DifficultyId;
  /** 1v1 challenge room (two humans only) — set by the host, learned by guests from the roster. */
  duel: boolean;
  error: string | null;
  relay: string;
  localId: string;
  online: boolean;
}

export interface SessionCallbacks {
  onUpdate: (snapshot: SessionSnapshot) => void;
  onStart: (mode: GameMode, difficulty: DifficultyId, startAt: number) => void;
  onRemoteState: (playerId: string, state: RacerNetState) => void;
  onRemoteGone?: (playerId: string) => void;
}

export interface SessionTiming {
  helloMs: number;
  rosterMs: number;
  peerTimeoutMs: number;
  joinTimeoutMs: number;
}

const DEFAULT_TIMING: SessionTiming = {
  helloMs: 1500,
  rosterMs: 2000,
  peerTimeoutMs: 7000,
  joinTimeoutMs: 12000,
};

interface SessionOptions {
  createTransport?: (kind: TransportKind) => RoomTransport;
  timing?: Partial<SessionTiming>;
}

export class MultiplayerSession {
  readonly localId: string;

  private profile: SessionProfile;
  private callbacks: SessionCallbacks;
  private timing: SessionTiming;
  private makeTransport: (kind: TransportKind) => RoomTransport;

  private transport: RoomTransport | null = null;
  private transportKind: TransportKind = "relay";
  private transportStatus: TransportStatus = "idle";
  private statusDetail: string | null = null;

  private phase: SessionPhase = "idle";
  private roomCode = "";
  private hostId: string | null = null;
  private players: NetPlayer[] = [];
  private mode: GameMode = "gp";
  private difficulty: DifficultyId = "gt";
  private duel = false;
  private error: string | null = null;
  private relay = "";

  private lastSeen = new Map<string, number>();
  private lastStateSentAt = new Map<string, number>();
  private lastRosterAt = 0;
  private lastStartAt = 0;
  private pendingStartAt = 0;
  private pendingStartTimer: ReturnType<typeof setTimeout> | null = null;

  private helloTimer: ReturnType<typeof setInterval> | null = null;
  private rosterTimer: ReturnType<typeof setInterval> | null = null;
  private joinDeadline = 0;
  private unsubscribeMessage: (() => void) | null = null;
  private unsubscribeStatus: (() => void) | null = null;

  constructor(profile: SessionProfile, callbacks: SessionCallbacks, options: SessionOptions = {}) {
    this.profile = profile;
    this.localId = profile.id;
    this.callbacks = callbacks;
    this.timing = { ...DEFAULT_TIMING, ...options.timing };
    this.makeTransport = options.createTransport ?? createRoomTransport;
  }

  get isHost(): boolean {
    return this.hostId === this.localId;
  }

  /** Room capacity: duel challenges hold exactly two humans, regular rooms four. */
  get maxPlayers(): number {
    return this.duel ? MAX_DUEL_PLAYERS : MAX_ONLINE_PLAYERS;
  }

  get isActive(): boolean {
    return this.phase !== "idle" && this.phase !== "error";
  }

  get room(): string {
    return this.roomCode;
  }

  get currentPhase(): SessionPhase {
    return this.phase;
  }

  /** Keep the local driver profile in sync with the start screen (name / car). */
  setProfile(patch: Partial<Omit<SessionProfile, "id">>): void {
    this.profile = { ...this.profile, ...patch };
    if (!this.isActive) return;
    if (this.isHost) {
      const me = this.players.find((p) => p.id === this.localId);
      if (me) {
        me.name = this.profile.name;
        me.carId = this.profile.carId;
      }
      this.broadcastRoster();
    } else {
      this.publish({ t: "hello", name: this.profile.name, carId: this.profile.carId });
    }
    this.emit();
  }

  snapshot(): SessionSnapshot {
    return {
      phase: this.phase,
      transportKind: this.transportKind,
      transportStatus: this.transportStatus,
      statusDetail: this.statusDetail,
      roomCode: this.roomCode,
      isHost: this.isHost,
      hostId: this.hostId,
      players: this.players.slice().sort((a, b) => a.slot - b.slot),
      mode: this.mode,
      difficulty: this.difficulty,
      duel: this.duel,
      error: this.error,
      relay: this.relay,
      localId: this.localId,
      online: isBrowserOnline(),
    };
  }

  async host(
    mode: GameMode,
    difficulty: DifficultyId,
    kind: TransportKind = "relay",
    duel = false
  ): Promise<void> {
    this.reset();
    this.phase = "connecting";
    this.transportKind = kind;
    this.mode = mode;
    this.difficulty = difficulty;
    this.duel = duel;
    this.roomCode = randomRoomCode();
    this.hostId = this.localId;
    this.players = [this.buildSelfPlayer(0)];
    this.lastSeen.set(this.localId, Date.now());
    this.emit();

    await this.openTransport();
    this.phase = "lobby";
    this.emit();
    this.startHostLoops();
  }

  async join(rawCode: string, kind: TransportKind = "relay"): Promise<void> {
    this.reset();
    this.phase = "connecting";
    this.transportKind = kind;
    this.roomCode = normalizeRoomCode(rawCode);
    this.emit();

    await this.openTransport();

    this.phase = "lobby";
    this.joinDeadline = Date.now() + this.timing.joinTimeoutMs;
    this.emit();

    this.sendHello();
    this.helloTimer = setInterval(() => {
      this.sendHello();
      this.pruneGuests();
    }, this.timing.helloMs);
  }

  /** Host authority: kick off the race for everyone in the room. */
  startRace(mode?: GameMode, difficulty?: DifficultyId): void {
    if (!this.isActive) return;
    if (!this.isHost) return;
    // A 1v1 challenge needs both racers in the room before the launch.
    if (this.duel && this.players.length < MAX_DUEL_PLAYERS) return;
    if (mode) this.mode = mode;
    if (difficulty) this.difficulty = difficulty;
    this.phase = "racing";
    const startAt = Date.now() + 1200;
    this.lastStartAt = startAt;
    this.publish({
      t: "start",
      mode: this.mode,
      difficulty: this.difficulty,
      startAt,
      duel: this.duel,
    });
    this.broadcastRoster();
    this.scheduleStart(startAt, this.mode, this.difficulty);
    this.emit();
  }

  private scheduleStart(startAt: number, mode: GameMode, difficulty: DifficultyId): void {
    if (this.pendingStartTimer) clearTimeout(this.pendingStartTimer);
    this.pendingStartAt = startAt;
    const delay = Math.max(0, Math.min(5_000, startAt - Date.now()));
    this.pendingStartTimer = setTimeout(() => {
      this.pendingStartTimer = null;
      this.pendingStartAt = 0;
      if (!this.isActive) return;
      this.callbacks.onStart(mode, difficulty, startAt);
      this.emit();
    }, delay);
  }

  private cancelPendingStart(): void {
    if (this.pendingStartTimer) clearTimeout(this.pendingStartTimer);
    this.pendingStartTimer = null;
    this.pendingStartAt = 0;
  }

  /** Called when the race ends locally so the room drops back to the lobby state. */
  returnToLobby(): void {
    if (!this.isActive) return;
    this.phase = "lobby";
    if (this.isHost) this.broadcastRoster();
    this.emit();
  }

  sendState(state: RacerNetState): void {
    if (!this.isActive) return;
    const clean: RacerNetState = {
      x: Number.isFinite(state.x) ? Math.max(0, Math.min(100_000, state.x)) : 0,
      vx: Number.isFinite(state.vx) ? Math.max(0, Math.min(80, state.vx)) : 0,
      finished: Boolean(state.finished),
      finishTime:
        state.finishTime !== null && Number.isFinite(state.finishTime)
          ? Math.max(0, Math.min(3_600, state.finishTime))
          : null,
    };
    this.publish({ t: "state", state: clean });
  }

  leave(reason?: string): void {
    const transport = this.transport;
    const unsubscribeMessage = this.unsubscribeMessage;
    const unsubscribeStatus = this.unsubscribeStatus;

    // Say goodbye first, then let the transport flush before tearing it down so
    // peers see the exit instantly instead of waiting for a heartbeat timeout.
    if (transport && this.isActive) {
      this.publish({ t: "bye", reason });
    }

    this.stopLoops();
    this.clearState();
    this.transport = null;
    this.unsubscribeMessage = null;
    this.unsubscribeStatus = null;
    this.emit();

    if (!transport) return;
    setTimeout(() => {
      unsubscribeMessage?.();
      unsubscribeStatus?.();
      try {
        transport.close();
      } catch {
        // ignore
      }
    }, 180);
  }

  // ---------------------------------------------------------------- internals

  private buildSelfPlayer(slot: number): NetPlayer {
    return {
      id: this.localId,
      name: this.profile.name,
      carId: this.profile.carId,
      slot,
    };
  }

  private async openTransport(): Promise<void> {
    const transport = this.makeTransport(this.transportKind);
    this.transport = transport;
    this.unsubscribeMessage = transport.onMessage((env) => this.handleEnvelope(env));
    this.unsubscribeStatus = transport.onStatus((status, detail) => {
      this.transportStatus = status;
      this.statusDetail = detail ?? null;
      this.relay = transport.relay;
      if (status === "offline" || status === "error") {
        if (this.phase === "connecting") {
          this.fail(detail ?? "Couldn't reach a race relay.");
          return;
        }
      }
      this.emit();
    });

    try {
      await transport.connect(this.roomCode);
      this.relay = transport.relay;
      this.transportStatus = "live";
      this.statusDetail = null;
    } catch (err) {
      const message =
        err instanceof Error && err.name === "OfflineError"
          ? err.message
          : !isBrowserOnline()
            ? "You're offline — solo play still works."
            : "Couldn't reach a race relay. Check your connection and try again.";
      this.fail(message);
      throw new Error(message);
    }
  }

  private startHostLoops(): void {
    this.rosterTimer = setInterval(() => {
      if (!this.isActive || !this.isHost) return;
      this.pruneGuests();
      this.broadcastRoster();
    }, this.timing.rosterMs);
  }

  private pruneGuests(): void {
    if (this.isHost) {
      const now = Date.now();
      const dropped = this.players.filter(
        (p) => p.id !== this.localId && (this.lastSeen.get(p.id) ?? 0) < now - this.timing.peerTimeoutMs
      );
      if (dropped.length === 0) return;
      this.players = this.players.filter((p) => !dropped.some((d) => d.id === p.id));
      for (const p of dropped) {
        this.lastSeen.delete(p.id);
        this.callbacks.onRemoteGone?.(p.id);
      }
      this.broadcastRoster();
      return;
    }

    // Guest: bail out if nobody ever answered, or the host has gone quiet.
    if (this.players.length === 0) {
      if (Date.now() > this.joinDeadline) {
        this.fail("No room found with that code. Ask the host to check it.");
      }
      return;
    }
    if (Date.now() - this.lastRosterAt > this.timing.peerTimeoutMs + 3000) {
      this.fail("Lost connection to the host.");
    }
  }

  private sendHello(): void {
    if (!this.isActive || this.isHost) return;
    this.publish({ t: "hello", name: this.profile.name, carId: this.profile.carId });
  }

  private publish(ev: RoomEvent): void {
    const transport = this.transport;
    if (!transport) return;
    const envelope: WireEnvelope = {
      v: PROTOCOL_VERSION,
      from: this.localId,
      sentAt: Date.now(),
      ev,
    };
    transport.publish(envelope);
  }

  private broadcastRoster(): void {
    if (!this.isHost) return;
    this.publish({
      t: "roster",
      hostId: this.localId,
      players: this.players,
      racing: this.phase === "racing",
      mode: this.mode,
      difficulty: this.difficulty,
      duel: this.duel,
    });
  }

  private handleEnvelope(env: WireEnvelope): void {
    if (env.from === this.localId) return;

    switch (env.ev.t) {
      case "hello":
        if (!this.isHost) return;
        this.handleHello(env.from, env.ev.name, env.ev.carId);
        return;
      case "roster":
        if (this.isHost) return;
        this.handleRoster(env.from, env.ev);
        return;
      case "start":
        this.handleStart(env.from, env.ev.mode, env.ev.difficulty, env.ev.startAt);
        return;
      case "state": {
        if (!this.isActive) return;
        // Ignore states from non-members and stale/out-of-order packets (QoS 0 can reorder).
        const known = env.from === this.hostId || this.players.some((p) => p.id === env.from);
        if (!known) return;
        const sentAt = Number.isFinite(env.sentAt) ? env.sentAt : 0;
        const previous = this.lastStateSentAt.get(env.from) ?? 0;
        if (sentAt > 0 && sentAt < previous) return;
        if (sentAt > 0) this.lastStateSentAt.set(env.from, sentAt);
        this.lastSeen.set(env.from, Date.now());
        this.callbacks.onRemoteState(env.from, env.ev.state);
        return;
      }
      case "bye":
        this.handleBye(env.from);
        return;
    }
  }

  private handleHello(from: string, rawName: string, carId: string): void {
    const now = Date.now();
    this.lastSeen.set(from, now);
    const name = sanitizePeerName(rawName);
    let changed = false;

    const existing = this.players.find((p) => p.id === from);
    if (existing) {
      if (existing.name !== name || existing.carId !== carId) {
        existing.name = name;
        existing.carId = carId;
        changed = true;
      }
    } else if (this.players.length < this.maxPlayers) {
      const used = new Set(this.players.map((p) => p.slot));
      let slot = 0;
      while (used.has(slot) && slot < this.maxPlayers) slot += 1;
      this.players.push({ id: from, name, carId, slot });
      changed = true;
    }

    // Always answer: this is also how a guest discovers the room exists.
    if (changed) this.broadcastRoster();
    else if (this.players.length >= this.maxPlayers && !existing) this.broadcastRoster();

    if (changed) this.emit();
  }

  private handleRoster(from: string, ev: Extract<RoomEvent, { t: "roster" }>): void {
    if (this.isHost || !this.isActive) return;
    if (ev.hostId !== from) return;
    if (this.hostId && this.hostId !== from) return;

    this.hostId = from;
    this.players = ev.players.slice(0, MAX_ONLINE_PLAYERS).map((p) => ({
      ...p,
      name: sanitizePeerName(p.name),
      carId: typeof p.carId === "string" && p.carId.length <= 32 ? p.carId : "phantom",
    }));
    this.mode = ev.mode;
    this.difficulty = ev.difficulty;
    if (typeof ev.duel === "boolean") this.duel = ev.duel;
    this.lastRosterAt = Date.now();
    if (this.phase === "lobby" && ev.racing) {
      // Late joiner: host is already racing.
      this.statusDetail = "A race is already running — you'll join the next one.";
    }
    this.emit();
  }

  private handleStart(
    from: string,
    mode: GameMode,
    difficulty: DifficultyId,
    startAt?: number,
    duel?: boolean
  ): void {
    if (!this.hostId) this.hostId = from;
    if (from !== this.hostId) return;
    this.lastRosterAt = Date.now();
    if (typeof duel === "boolean") this.duel = duel;
    if (this.isHost) return;
    const effectiveStartAt =
      typeof startAt === "number" && Number.isFinite(startAt) ? startAt : Date.now();
    // De-dupe repeated start packets while still allowing a host restart after a race.
    if (effectiveStartAt === this.pendingStartAt || effectiveStartAt === this.lastStartAt) return;
    if (!this.pendingStartAt && Date.now() - this.lastStartAt < 2500 && effectiveStartAt <= this.lastStartAt + 2500) return;
    this.lastStartAt = effectiveStartAt;
    this.mode = mode;
    this.difficulty = difficulty;
    this.phase = "racing";
    this.scheduleStart(effectiveStartAt, mode, difficulty);
    this.emit();
  }

  private handleBye(from: string): void {
    if (this.isHost) {
      const had = this.players.some((p) => p.id === from);
      if (!had) return;
      this.players = this.players.filter((p) => p.id !== from);
      this.lastSeen.delete(from);
      this.callbacks.onRemoteGone?.(from);
      this.broadcastRoster();
      this.emit();
      return;
    }

    if (this.hostId && from === this.hostId) {
      this.fail("The host left the room.");
    }
  }

  private fail(message: string): void {
    this.error = message;
    this.phase = "error";
    this.stopLoops();
    this.disposeTransport();
    this.emit();
  }

  private emit(): void {
    this.callbacks.onUpdate(this.snapshot());
  }

  private stopLoops(): void {
    this.cancelPendingStart();
    for (const timer of [this.helloTimer, this.rosterTimer]) {
      if (timer) clearInterval(timer);
    }
    this.helloTimer = null;
    this.rosterTimer = null;
  }

  private disposeTransport(): void {
    this.unsubscribeMessage?.();
    this.unsubscribeStatus?.();
    this.unsubscribeMessage = null;
    this.unsubscribeStatus = null;
    try {
      this.transport?.close();
    } catch {
      // ignore
    }
    this.transport = null;
  }

  private reset(): void {
    this.stopLoops();
    this.disposeTransport();
    this.clearState();
  }

  private clearState(): void {
    this.phase = "idle";
    this.duel = false;
    this.roomCode = "";
    this.hostId = null;
    this.players = [];
    this.error = null;
    this.relay = "";
    this.transportStatus = "idle";
    this.statusDetail = null;
    this.lastSeen.clear();
    this.lastStateSentAt.clear();
    this.cancelPendingStart();
    this.lastRosterAt = 0;
    this.lastStartAt = 0;
    this.joinDeadline = 0;
  }
}

function sanitizePeerName(raw: unknown): string {
  const text = typeof raw === "string" ? raw : "";
  const cleaned = text.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 8);
  return cleaned || "DRIVER";
}
