/**
 * Drive-mode circuits. Each track is a closed Catmull-Rom loop through control
 * points (x, z) with its own scenery, palette, width, lap count and rewards.
 * The sampled curve (arc-length table) is what the sim and renderer share.
 */

export type SceneryKind = "palms" | "neon" | "city" | "alpine";

export interface DriveTrackDef {
  id: string;
  name: string;
  tagline: string;
  laps: number;
  roadWidth: number;
  rewardMult: number;
  scenery: SceneryKind;
  points: Array<[number, number]>;
  colors: {
    skyTop: string;
    skyMid: string;
    skyHorizon: string;
    fog: number;
    ground: number;
    asphalt: string;
    kerbA: number;
    kerbB: number;
    accent: string;
    sun: string;
    ambient: number;
    ambientIntensity: number;
    dir: number;
    dirIntensity: number;
    stars: boolean;
  };
  /** Seeded CPU legend pace (average m/s over the whole race) for leaderboards. */
  legends: Array<{ name: string; avgSpeed: number }>;
}

export const DRIVE_TRACKS: DriveTrackDef[] = [
  {
    id: "riviera",
    name: "RIVIERA COAST",
    tagline: "Golden-hour seaside sweepers",
    laps: 2,
    roadWidth: 15,
    rewardMult: 1.0,
    scenery: "palms",
    points: [
      [0, -260], [180, -240], [300, -140], [320, 40], [220, 170], [60, 230],
      [-90, 260], [-240, 190], [-310, 40], [-260, -120], [-140, -220],
    ],
    colors: {
      skyTop: "#141B3A", skyMid: "#5B2A4E", skyHorizon: "#FFAE66",
      fog: 0x3A2340, ground: 0x1D1A28, asphalt: "#22262F",
      kerbA: 0xE63946, kerbB: 0xF7F3E8, accent: "#FF7847",
      sun: "#FFE8A3", ambient: 0xFFD7BA, ambientIntensity: 0.85,
      dir: 0xFFC68A, dirIntensity: 1.9, stars: false,
    },
    legends: [
      { name: "MANAV", avgSpeed: 43 },
      { name: "NIKHIL", avgSpeed: 41.5 },
      { name: "ANAND", avgSpeed: 39.5 },
    ],
  },
  {
    id: "neon",
    name: "NEON NIGHT GP",
    tagline: "Midnight towers · cyan grid",
    laps: 3,
    roadWidth: 13,
    rewardMult: 1.25,
    scenery: "neon",
    points: [
      [0, -200], [150, -180], [210, -60], [140, 60], [200, 170], [60, 220],
      [-80, 180], [-60, 60], [-180, 90], [-220, -80], [-120, -170],
    ],
    colors: {
      skyTop: "#04061A", skyMid: "#17113D", skyHorizon: "#0E4A63",
      fog: 0x0A1030, ground: 0x0A0C1E, asphalt: "#141830",
      kerbA: 0x0891B2, kerbB: 0xECFEFF, accent: "#22D3EE",
      sun: "#ECFEFF", ambient: 0xA5F3FC, ambientIntensity: 0.75,
      dir: 0xA5F3FC, dirIntensity: 1.4, stars: true,
    },
    legends: [
      { name: "MANAV", avgSpeed: 41 },
      { name: "NIKHIL", avgSpeed: 39.5 },
      { name: "ANAND", avgSpeed: 38 },
    ],
  },
  {
    id: "noir",
    name: "NOIR DOWNTOWN",
    tagline: "Tight monochrome street circuit",
    laps: 2,
    roadWidth: 12,
    rewardMult: 1.2,
    scenery: "city",
    points: [
      [0, -230], [190, -230], [190, -90], [90, -90], [90, 60], [210, 60],
      [210, 230], [0, 230], [-210, 230], [-210, 60], [-90, 60], [-90, -90],
      [-190, -90], [-190, -230],
    ],
    colors: {
      skyTop: "#030303", skyMid: "#101010", skyHorizon: "#4A4A4A",
      fog: 0x0B0B0B, ground: 0x080808, asphalt: "#171717",
      kerbA: 0xF5F5F5, kerbB: 0x141414, accent: "#FFFFFF",
      sun: "#FFFFFF", ambient: 0xE5E5E5, ambientIntensity: 0.8,
      dir: 0xFFFFFF, dirIntensity: 1.7, stars: true,
    },
    legends: [
      { name: "MANAV", avgSpeed: 38.5 },
      { name: "NIKHIL", avgSpeed: 37 },
      { name: "ANAND", avgSpeed: 35.5 },
    ],
  },
  {
    id: "alpine",
    name: "ALPINE RIDGE",
    tagline: "Long fast mountain flow · big payout",
    laps: 2,
    roadWidth: 16,
    rewardMult: 1.45,
    scenery: "alpine",
    points: [
      [0, -320], [230, -260], [360, -90], [300, 130], [130, 240], [-40, 330],
      [-240, 280], [-360, 90], [-310, -140], [-160, -270],
    ],
    colors: {
      skyTop: "#1B3A5C", skyMid: "#4A7CA5", skyHorizon: "#CFE8D8",
      fog: 0x9DB8C4, ground: 0x2C4A34, asphalt: "#2A2E33",
      kerbA: 0xE63946, kerbB: 0xF7F3E8, accent: "#4ADE80",
      sun: "#FFF6D8", ambient: 0xDFF3E4, ambientIntensity: 1.0,
      dir: 0xFFF0C0, dirIntensity: 2.1, stars: false,
    },
    legends: [
      { name: "MANAV", avgSpeed: 44 },
      { name: "NIKHIL", avgSpeed: 42.5 },
      { name: "ANAND", avgSpeed: 40.5 },
    ],
  },
];

export function getTrackById(id: string | null | undefined): DriveTrackDef {
  return DRIVE_TRACKS.find((t) => t.id === id) ?? DRIVE_TRACKS[0];
}

export interface TrackFrame {
  x: number;
  z: number;
  tx: number; // unit tangent
  tz: number;
  nx: number; // unit normal (right of travel)
  nz: number;
  /** Signed curvature: positive = turning right (toward +normal). */
  kappa: number;
}

interface Sample {
  x: number;
  z: number;
  cum: number;
}

/** Arc-length sampled closed loop with fast frame lookup for sim + renderer. */
export class TrackCurve {
  readonly length: number;
  readonly samples: Sample[];
  /** Normalized [x,z] sample points for the HUD mini-map. */
  readonly mapPoints: Array<[number, number]>;

  constructor(def: DriveTrackDef) {
    const pts = def.points;
    const SUB = 110;
    const raw: Array<{ x: number; z: number }> = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      for (let j = 0; j < SUB; j++) {
        const t = j / SUB;
        const t2 = t * t;
        const t3 = t2 * t;
        raw.push({
          x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          z: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        });
      }
    }
    let total = 0;
    this.samples = raw.map((p, i) => {
      if (i > 0) {
        const q = raw[i - 1];
        total += Math.hypot(p.x - q.x, p.z - q.z);
      }
      return { x: p.x, z: p.z, cum: total };
    });
    const first = raw[0];
    const last = raw[raw.length - 1];
    total += Math.hypot(first.x - last.x, first.z - last.z);
    this.length = total;

    // Mini-map points normalized into 0..1 space (z flipped for screen y).
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of raw) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    }
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    this.mapPoints = [];
    const step = Math.max(1, Math.floor(raw.length / 160));
    for (let i = 0; i < raw.length; i += step) {
      this.mapPoints.push([(raw[i].x - minX) / spanX, 1 - (raw[i].z - minZ) / spanZ]);
    }
    this.mapNorm = { minX, minZ, spanX, spanZ };
  }

  readonly mapNorm: { minX: number; minZ: number; spanX: number; spanZ: number };

  /** Normalize a world point into mini-map 0..1 coords. */
  toMap(x: number, z: number): [number, number] {
    const { minX, minZ, spanX, spanZ } = this.mapNorm;
    return [(x - minX) / spanX, 1 - (z - minZ) / spanZ];
  }

  wrap(s: number): number {
    const L = this.length;
    return ((s % L) + L) % L;
  }

  private indexAt(s: number): number {
    const w = this.wrap(s);
    let lo = 0;
    let hi = this.samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.samples[mid].cum < w) lo = mid + 1;
      else hi = mid;
    }
    return Math.max(1, lo);
  }

  frameAt(s: number): TrackFrame {
    const n = this.samples.length;
    const w = this.wrap(s);
    const last = this.samples[n - 1];
    let p0: Sample;
    let p1: Sample;
    let segLen: number;
    let localW: number;
    let nextIdx: number;
    if (w >= last.cum) {
      // Closing segment from the last sample back to sample 0.
      p0 = last;
      p1 = this.samples[0];
      segLen = Math.max(0.0001, this.length - last.cum);
      localW = w - last.cum;
      nextIdx = 1;
    } else {
      const idx = this.indexAt(w);
      p0 = this.samples[idx - 1];
      p1 = this.samples[idx];
      segLen = Math.max(0.0001, p1.cum - p0.cum);
      localW = w - p0.cum;
      nextIdx = (idx + 1) % n;
    }
    const f = Math.min(1, Math.max(0, localW / segLen));
    const x = p0.x + (p1.x - p0.x) * f;
    const z = p0.z + (p1.z - p0.z) * f;
    const next = this.samples[nextIdx];
    let tx = next.x - p0.x;
    let tz = next.z - p0.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    return { x, z, tx, tz, nx: -tz, nz: tx, kappa: 0 };
  }

  /** Signed curvature (positive = right turn) smoothed over ±2 samples. */
  kappaAt(s: number): number {
    const n = this.samples.length;
    const idx = this.indexAt(s);
    const tangent = (i: number) => {
      const a = this.samples[(i - 1 + n) % n];
      const b = this.samples[(i + 1) % n];
      let tx = b.x - a.x;
      let tz = b.z - a.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l; tz /= l;
      return { tx, tz };
    };
    const t1 = tangent(idx - 2);
    const t2 = tangent(idx + 2);
    const cross = t1.tx * t2.tz - t1.tz * t2.tx; // ≈ sin Δθ, + when turning right
    const c1 = this.samples[(idx - 2 + n) % n].cum;
    const c2 = this.samples[(idx + 2) % n].cum;
    const rawArc = c2 - c1;
    const arc = rawArc > 0 ? rawArc : rawArc + this.length;
    const ds = arc > 0 && arc < this.length / 2 ? arc : 6;
    return cross / Math.max(3, ds);
  }

  /** Worst (largest |κ|) curvature in a look-ahead window — for AI braking. */
  maxKappaAhead(s: number, aheadM: number): number {
    let worst = 0;
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const k = Math.abs(this.kappaAt(s + (aheadM * i) / steps));
      if (k > worst) worst = k;
    }
    return worst;
  }
}
