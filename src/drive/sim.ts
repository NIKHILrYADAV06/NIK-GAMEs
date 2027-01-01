import { TrackCurve, type DriveTrackDef } from "./tracks";

/**
 * Arcade drive simulation on an arc-length sampled circuit.
 * Each racer owns a continuous `totalDist` (meters along the race, may start
 * negative on the grid) and a lateral offset `lat` from the centre line.
 * The renderer turns (totalDist mod length, lat) into a world pose.
 */

export interface DriveInput {
  steer: number; // -1 left .. 1 right
  throttle: number; // 0..1
  brake: number; // 0..1
  nitro: boolean;
}

export interface SimRacerInit {
  id: string;
  name: string;
  isPlayer: boolean;
  remote?: boolean;
  topSpeed: number; // m/s cruise ceiling (before nitro)
  handling: number; // 0..100
  nitroStat: number; // 0..100
}

export interface SimRacer {
  id: string;
  name: string;
  isPlayer: boolean;
  remote: boolean;
  totalDist: number;
  lat: number;
  latVel: number;
  speed: number;
  topSpeed: number;
  handling: number;
  nitroStat: number;
  finished: boolean;
  finishTime: number | null;
  // AI scratch state
  aiLatTarget: number;
  aiPhase: number;
  aiSkill: number;
  // remote-peer smoothing targets
  remoteTotal: number | null;
  remoteLat: number | null;
  // visuals
  steerVisual: number;
  offroad: boolean;
  drift: number;
}

export type SimEvent =
  | { type: "countdown"; step: number }
  | { type: "go" }
  | { type: "crash" }
  | { type: "overtake" }
  | { type: "nearmiss" }
  | { type: "lap"; lap: number }
  | { type: "finalLap" }
  | { type: "finish" }
  | { type: "nitroOn" };

const COUNTDOWN_SECONDS = 3.4;
const PLAYER_ENGINE_ACCEL = 14.5;
const PLAYER_BRAKE = 19;
const LAT_DAMP = 3.3;
const CENTRIFUGAL_K = 0.85;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export class DriveSim {
  readonly def: DriveTrackDef;
  readonly curve: TrackCurve;
  readonly halfWidth: number;
  readonly raceDistance: number;
  racers: SimRacer[] = [];

  phase: "grid" | "countdown" | "racing" | "finished" = "grid";
  countdownT = COUNTDOWN_SECONDS;
  raceTime = 0;
  events: SimEvent[] = [];

  // Player nitro economy
  nitro = 35; // 0..100, start with a taste
  nitroActive = false;
  drafting = false;
  overtakes = 0;
  nearMisses = 0;
  crashes = 0;
  bestLapTime: number | null = null;
  lastLapTime: number | null = null;

  private lastCountdownStep = 4;
  private lapStartTime = 0;
  private playerLap = 0;
  private lastPlacement = 99;
  private crashCooldown = new Map<string, number>();
  private nearMissCooldown = new Map<string, number>();
  private finishGraceT = 0;
  private gridPose = new Map<string, { totalDist: number; lat: number }>();

  constructor(def: DriveTrackDef, racers: SimRacerInit[]) {
    this.def = def;
    this.curve = new TrackCurve(def);
    this.halfWidth = def.roadWidth / 2;
    this.raceDistance = this.curve.length * def.laps;

    const order = racers.map((r, i) => ({ r, i }));
    // Grid slots: two abreast per row, player starts mid-pack (slot 3 of 6).
    const slotOf = new Map<string, number>();
    let cursor = 0;
    const playerInit = order.find((o) => o.r.isPlayer);
    const aiOrder = order.filter((o) => !o.r.isPlayer);
    const total = racers.length;
    aiOrder.forEach((o, k) => {
      if (k === 1 && playerInit) {
        slotOf.set(playerInit.r.id, cursor++);
      }
      slotOf.set(o.r.id, cursor++);
    });
    if (playerInit && !slotOf.has(playerInit.r.id)) slotOf.set(playerInit.r.id, cursor++);
    void total;

    this.racers = racers.map((init) => {
      const slot = slotOf.get(init.id) ?? 0;
      const row = Math.floor(slot / 2);
      const side = slot % 2 === 0 ? -1 : 1;
      const lat = side * this.halfWidth * 0.42;
      return {
        id: init.id,
        name: init.name,
        isPlayer: init.isPlayer,
        remote: Boolean(init.remote),
        totalDist: -7 - row * 9.5,
        lat,
        latVel: 0,
        speed: 0,
        topSpeed: init.topSpeed,
        handling: init.handling,
        nitroStat: init.nitroStat,
        finished: false,
        finishTime: null,
        aiLatTarget: lat,
        aiPhase: (slot + 1) * 1.7,
        aiSkill: 0.9 + ((slot * 37) % 10) / 100, // 0.90..0.99 varied per slot
        remoteTotal: null,
        remoteLat: null,
        steerVisual: 0,
        offroad: false,
        drift: 0,
      };
    });
    for (const r of this.racers) this.gridPose.set(r.id, { totalDist: r.totalDist, lat: r.lat });
    this.lastPlacement = this.placementOfPlayer();
  }

  get player(): SimRacer {
    return this.racers.find((r) => r.isPlayer) ?? this.racers[0];
  }

  startCountdown(): void {
    if (this.phase !== "grid") return;
    this.phase = "countdown";
    this.countdownT = COUNTDOWN_SECONDS;
    this.lastCountdownStep = 4;
  }

  /** Latest countdown integer (3,2,1) or 0 for GO, for the lights UI. */
  get countdownStep(): number {
    if (this.phase === "countdown") return Math.max(1, Math.ceil(this.countdownT - 0.4));
    if (this.phase === "racing" && this.raceTime < 0.9) return 0;
    return 0;
  }

  placementOf(id: string): number {
    const sorted = this.standings();
    return sorted.findIndex((r) => r.id === id) + 1;
  }

  placementOfPlayer(): number {
    return this.placementOf(this.player.id);
  }

  standings(): SimRacer[] {
    return this.racers.slice().sort((a, b) => {
      if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalDist - a.totalDist;
    });
  }

  applyRemoteState(id: string, totalDist: number, lat: number): void {
    const r = this.racers.find((x) => x.id === id);
    if (!r || !Number.isFinite(totalDist) || !Number.isFinite(lat)) return;
    const hardLimit = this.halfWidth + 1.5;
    r.remoteTotal = clamp(totalDist, -100, this.raceDistance + 500);
    r.remoteLat = clamp(lat, -hardLimit, hardLimit);
  }

  /** Convert a racer's progress into a world pose on the circuit. */
  poseOf(r: SimRacer): { x: number; z: number; tx: number; tz: number; nx: number; nz: number } {
    const s = this.curve.wrap(r.totalDist);
    const f = this.curve.frameAt(s);
    return { x: f.x + f.nx * r.lat, z: f.z + f.nz * r.lat, tx: f.tx, tz: f.tz, nx: f.nx, nz: f.nz };
  }

  drainEvents(): SimEvent[] {
    if (this.events.length === 0) return this.events;
    const out = this.events;
    this.events = [];
    return out;
  }

  step(dt: number, input: DriveInput): void {
    dt = Math.min(dt, 0.05);
    if (this.phase === "grid" || this.phase === "finished") {
      this.updateIdleVisuals(dt);
      if (this.phase === "finished") this.stepCruise(dt);
      return;
    }

    if (this.phase === "countdown") {
      this.countdownT -= dt;
      const stepN = Math.max(0, Math.ceil(this.countdownT - 0.4));
      if (stepN !== this.lastCountdownStep && stepN >= 1) {
        this.events.push({ type: "countdown", step: stepN });
        this.lastCountdownStep = stepN;
      }
      // Creeping anticipation: wheels hold, body rocks subtly (handled in render).
      if (this.countdownT <= 0) {
        this.phase = "racing";
        this.raceTime = 0;
        this.lapStartTime = 0;
        this.events.push({ type: "go" });
      }
      return;
    }

    this.raceTime += dt;
    this.stepPlayer(dt, input);
    for (const r of this.racers) {
      if (r.isPlayer) continue;
      if (r.remote) this.stepRemote(dt, r);
      else this.stepAI(dt, r);
    }
    this.resolveCollisions(dt);
    this.updateRaceEvents();
  }

  private updateIdleVisuals(dt: number): void {
    for (const r of this.racers) r.steerVisual *= Math.exp(-6 * dt);
  }

  /** After the player finishes, the field keeps cruising behind the results. */
  private stepCruise(dt: number): void {
    this.finishGraceT += dt;
    this.raceTime += dt;
    for (const r of this.racers) {
      if (r.remote) {
        this.stepRemote(dt, r);
        continue;
      }
      if (r.isPlayer) {
        const steer = clamp(-r.lat * 0.08 - r.latVel * 0.05, -0.6, 0.6);
        this.driveRacer(dt, r, { steer, throttle: 0.55, brake: 0, nitro: false }, r.topSpeed * 0.7);
      } else {
        this.stepAI(dt, r);
      }
    }
  }

  private stepRemote(dt: number, r: SimRacer): void {
    if (r.remoteTotal !== null) {
      const prev = r.totalDist;
      const k = 1 - Math.exp(-9 * dt);
      r.totalDist += (r.remoteTotal - r.totalDist) * k;
      if (r.remoteLat !== null) r.lat += (r.remoteLat - r.lat) * k;
      r.speed = dt > 0 ? Math.abs(r.totalDist - prev) / dt : 0;
      const target = r.remoteTotal;
      if (!r.finished && target >= this.raceDistance) {
        r.finished = true;
        r.finishTime = this.raceTime;
      }
    }
    r.offroad = Math.abs(r.lat) > this.halfWidth - 0.7;
  }

  private stepPlayer(dt: number, input: DriveInput): void {
    const p = this.player;
    if (p.finished) {
      const steer = clamp(-p.lat * 0.08 - p.latVel * 0.05, -0.6, 0.6);
      this.driveRacer(dt, p, { steer, throttle: 0.55, brake: 0, nitro: false }, p.topSpeed * 0.72);
      return;
    }

    // --- Nitro economy -------------------------------------------------------
    this.drafting = false;
    let nearestAhead: SimRacer | null = null;
    let nearestGap = Infinity;
    for (const r of this.racers) {
      if (r.isPlayer || r.finished) continue;
      const gap = r.totalDist - p.totalDist;
      if (gap > 0 && gap < nearestGap) {
        nearestGap = gap;
        nearestAhead = r;
      }
    }
    if (nearestAhead && nearestGap > 5 && nearestGap < 27 && Math.abs(nearestAhead.lat - p.lat) < 2.1) {
      this.drafting = true;
      this.nitro = Math.min(100, this.nitro + 15 * dt);
    }

    const wasActive = this.nitroActive;
    this.nitroActive = Boolean(input.nitro && this.nitro > 1 && p.speed > 4);
    if (this.nitroActive) {
      const drain = (34 - p.nitroStat * 0.06) * dt;
      this.nitro = Math.max(0, this.nitro - drain);
      if (!wasActive) this.events.push({ type: "nitroOn" });
    }

    this.driveRacer(dt, p, input, p.topSpeed);

    // Near-miss detection as we pass an AI car closely.
    const now = this.raceTime;
    for (const r of this.racers) {
      if (r.isPlayer || r.remote) continue;
      const gap = r.totalDist - p.totalDist;
      const latGap = Math.abs(r.lat - p.lat);
      const key = r.id;
      if (gap < 0.5 && gap > -6 && latGap > 1.8 && latGap < 3.4 && p.speed > 24) {
        const until = this.nearMissCooldown.get(key) ?? 0;
        if (now > until) {
          this.nearMissCooldown.set(key, now + 5);
          this.nearMisses++;
          this.nitro = Math.min(100, this.nitro + 9);
          this.events.push({ type: "nearmiss" });
        }
      }
    }
  }

  /** Shared arcade bicycle-ish model: longitudinal thrust + lateral velocity. */
  private driveRacer(dt: number, r: SimRacer, input: DriveInput, topBase: number): void {
    const s = this.curve.wrap(r.totalDist);
    const kappa = this.curve.kappaAt(s);
    const offroad = Math.abs(r.lat) > this.halfWidth - 0.55;
    const justOffroad = offroad && !r.offroad;
    r.offroad = offroad;
    void justOffroad;

    const nitroBoost = r.isPlayer && this.nitroActive ? 1.34 : 1;
    const roadTop = topBase * nitroBoost * (offroad ? 0.52 : 1);

    // Longitudinal
    const accelCurve = clamp(1 - r.speed / Math.max(1, roadTop * 1.14), 0, 1);
    let a = input.throttle * PLAYER_ENGINE_ACCEL * accelCurve;
    a -= input.brake * PLAYER_BRAKE;
    a -= r.speed * 0.055;
    if (input.throttle < 0.05) a -= 1.1; // engine braking
    if (offroad) a -= 7.5;
    r.speed = Math.max(0, r.speed + a * dt);
    if (input.brake > 0.3 && r.speed < 0.4) r.speed = 0;

    // Lateral: steer accel vs. damping vs. cornering push (centrifugal feel).
    const steerAuthority = clamp(r.speed / 9, 0.18, 1);
    const steerAccel = (20 + r.handling * 0.16) * steerAuthority;
    let latAccel = input.steer * steerAccel;
    // Positive kappa = right turn → car is pushed toward the outside (negative lat accel).
    latAccel += -kappa * r.speed * r.speed * CENTRIFUGAL_K * clamp(r.speed / 22, 0, 1);
    r.latVel += latAccel * dt;
    r.latVel *= Math.exp(-LAT_DAMP * dt);
    r.latVel = clamp(r.latVel, -11, 11);
    r.lat += r.latVel * dt;

    const hardLimit = this.halfWidth + 1.5;
    if (r.lat > hardLimit) {
      r.lat = hardLimit;
      r.latVel = Math.min(0, r.latVel * -0.25);
    } else if (r.lat < -hardLimit) {
      r.lat = -hardLimit;
      r.latVel = Math.max(0, r.latVel * -0.25);
    }

    r.totalDist += r.speed * dt;
    r.steerVisual += (input.steer - r.steerVisual) * Math.min(1, dt * 10);
    r.drift = clamp(Math.abs(r.latVel) / 9, 0, 1) * clamp(r.speed / 30, 0, 1);

    if (!r.finished && r.totalDist >= this.raceDistance) {
      r.finished = true;
      r.finishTime = this.raceTime;
      if (r.isPlayer) {
        this.events.push({ type: "finish" });
        this.phase = "finished";
        this.finishGraceT = 0;
      }
    }
  }

  private stepAI(dt: number, r: SimRacer): void {
    const skill = r.aiSkill;
    // Rubber-band: keep the pack honest but close (max ±5%).
    const gapToPlayer = this.player.totalDist - r.totalDist;
    let band = 1;
    if (!this.player.finished) {
      if (gapToPlayer > 130) band = 1.05;
      else if (gapToPlayer < -130) band = 0.95;
    }
    const top = r.topSpeed * skill * band;

    // Corner braking from look-ahead curvature.
    const s = this.curve.wrap(r.totalDist);
    const look = 12 + r.speed * 0.95;
    const kappaAhead = this.curve.maxKappaAhead(s, look);
    const cornerSpeed = kappaAhead > 0.001 ? Math.sqrt((11 + skill * 4) / kappaAhead) : top;
    const targetSpeed = Math.min(top, Math.max(13, cornerSpeed));

    // Lateral: wander + traffic avoidance.
    r.aiPhase += dt * 0.5;
    let targetLat = Math.sin(r.aiPhase) * this.halfWidth * 0.42 + r.aiLatTarget * 0.35;
    for (const o of this.racers) {
      if (o === r) continue;
      const gap = o.totalDist - r.totalDist;
      if (gap > 0 && gap < 17 && Math.abs(o.lat - r.lat) < 2.3) {
        const side = o.lat <= r.lat ? 1 : -1;
        targetLat = o.lat + side * 2.6;
      }
    }
    // Occasional bold overtake commitment.
    if (Math.sin(r.aiPhase * 0.37) > 0.965) r.aiLatTarget = (Math.random() * 2 - 1) * this.halfWidth * 0.55;
    targetLat = clamp(targetLat, -this.halfWidth * 0.78, this.halfWidth * 0.78);

    const steer = clamp((targetLat - r.lat) * 0.35 - r.latVel * 0.12, -1, 1);
    const throttle = r.speed < targetSpeed ? clamp((targetSpeed - r.speed) / 8, 0, 1) : 0;
    const brake = r.speed > targetSpeed + 2 ? clamp((r.speed - targetSpeed) / 9, 0, 1) : 0;
    this.driveRacer(dt, r, { steer, throttle, brake, nitro: false }, top);
    // AI corner-speed cap: bleed extra speed quickly if the corner demands it.
    if (r.speed > targetSpeed + 3 && brake > 0) {
      r.speed = Math.max(targetSpeed, r.speed - 14 * dt);
    }
  }

  private resolveCollisions(dt: number): void {
    const now = this.raceTime;
    const list = this.racers;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a.remote && b.remote) continue;
        const gap = Math.abs(a.totalDist - b.totalDist);
        const latGap = Math.abs(a.lat - b.lat);
        if (gap > 4.6 || latGap > 1.85) continue;
        const key = `${a.id}|${b.id}`;
        if (now < (this.crashCooldown.get(key) ?? 0)) continue;
        // Only register a thump at real closing speeds on the straights of the pack.
        this.crashCooldown.set(key, now + 0.9);
        const dir = a.lat >= b.lat ? 1 : -1;
        if (a.isPlayer || b.isPlayer) {
          const p = a.isPlayer ? a : b;
          const o = a.isPlayer ? b : a;
          const push = p.lat >= o.lat ? 1 : -1;
          p.latVel += push * 5.5;
          p.speed *= 0.7;
          o.latVel -= push * 2.2;
          o.speed *= 0.82;
          this.crashes++;
          this.events.push({ type: "crash" });
        } else {
          a.latVel += dir * 2.5;
          b.latVel -= dir * 2.5;
          a.speed *= 0.92;
          b.speed *= 0.92;
        }
        void dt;
      }
    }
    // De-overlap AI pairs gently so the pack doesn't stack visually.
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a.isPlayer || b.isPlayer) continue;
        const gap = b.totalDist - a.totalDist;
        if (Math.abs(gap) < 4.2 && Math.abs(a.lat - b.lat) < 1.7) {
          const push = a.lat <= b.lat ? -1 : 1;
          a.lat += push * 1.4 * dt * 4;
          b.lat -= push * 1.4 * dt * 4;
        }
      }
    }
  }

  private updateRaceEvents(): void {
    if (this.phase !== "racing") return;
    const p = this.player;
    // Lap bookkeeping
    const lapNow = Math.floor(Math.max(0, p.totalDist) / this.curve.length);
    if (lapNow > this.playerLap && !p.finished) {
      this.playerLap = lapNow;
      this.lastLapTime = this.raceTime - this.lapStartTime;
      if (this.lastLapTime > 5) {
        this.bestLapTime =
          this.bestLapTime === null ? this.lastLapTime : Math.min(this.bestLapTime, this.lastLapTime);
      }
      this.lapStartTime = this.raceTime;
      this.nitro = Math.min(100, this.nitro + 12);
      if (lapNow >= this.def.laps - 1) this.events.push({ type: "finalLap" });
      else this.events.push({ type: "lap", lap: lapNow + 1 });
    }
    // Overtake reward
    const place = this.placementOfPlayer();
    if (place < this.lastPlacement && this.raceTime > 2) {
      this.overtakes += this.lastPlacement - place;
      this.nitro = Math.min(100, this.nitro + 10 * Math.min(3, this.lastPlacement - place));
      this.events.push({ type: "overtake" });
    }
    if (Math.abs(place - this.lastPlacement) > 0) this.lastPlacement = place;

    // Finish grace is accrued with real dt in stepCruise() once phase is
    // "finished"; updateRaceEvents only runs during the racing phase.
  }

  /** True once results should be shown (player finished + grace elapsed, or all finished). */
  get resultsReady(): boolean {
    if (!this.player.finished) return false;
    return this.finishGraceT > 2.2 || this.racers.every((r) => r.finished);
  }

  resetToGrid(): void {
    this.phase = "grid";
    this.countdownT = COUNTDOWN_SECONDS;
    this.lastCountdownStep = 4;
    this.events = [];
    this.raceTime = 0;
    this.nitro = 35;
    this.nitroActive = false;
    this.drafting = false;
    this.overtakes = 0;
    this.nearMisses = 0;
    this.crashes = 0;
    this.bestLapTime = null;
    this.lastLapTime = null;
    this.playerLap = 0;
    this.lapStartTime = 0;
    this.finishGraceT = 0;
    this.crashCooldown.clear();
    this.nearMissCooldown.clear();
    for (const r of this.racers) {
      const grid = this.gridPose.get(r.id);
      r.totalDist = grid?.totalDist ?? -7;
      r.lat = grid?.lat ?? 0;
      r.aiLatTarget = r.lat;
      r.speed = 0;
      r.latVel = 0;
      r.steerVisual = 0;
      r.offroad = false;
      r.drift = 0;
      r.finished = false;
      r.finishTime = null;
      r.remoteTotal = null;
      r.remoteLat = null;
    }
    this.lastPlacement = this.placementOfPlayer();
  }
}
