import { DIFFICULTIES, PLAYER_LANE } from "./constants";
import type { TypingRaceEngine } from "./engine";
import type { Particle, RacerState, TrackThemeId } from "./types";

interface ThemePalette {
  sky: [string, string, string, string, string];
  sunHaloInner: string;
  sunHaloMid: string;
  sunStops: [string, string, string];
  sunBand: string;
  cloud: string;
  ridgeFar: string;
  ridgeNear: string;
  bay: [string, string, string];
  bayShimmer: string;
  apronTop: string;
  apronBottom: string;
  railHighlight: string;
  lampCore: string;
  lampMid: string;
  roadSheenTop: string;
  roadSheenMid: string;
  laneGlowRgb: string;
  kerbA: string;
  kerbB: string;
  lowerApronTop: string;
  lowerApronBottom: string;
  pegColor: string;
}

const THEME_PALETTES: Record<TrackThemeId, ThemePalette> = {
  sunset: {
    sky: ["#151933", "#35224B", "#9B3D4E", "#E86A42", "#FFC677"],
    sunHaloInner: "rgba(255, 224, 150, 0.56)",
    sunHaloMid: "rgba(255, 134, 71, 0.22)",
    sunStops: ["#FFF6D1", "#FFB85C", "#F25C43"],
    sunBand: "rgba(180, 62, 68, 0.42)",
    cloud: "255, 210, 168",
    ridgeFar: "#3B2649",
    ridgeNear: "#261C38",
    bay: ["#512D4E", "#8E4250", "#C96A50"],
    bayShimmer: "rgba(255, 224, 152, 0.55)",
    apronTop: "#3A3238",
    apronBottom: "#2B2830",
    railHighlight: "rgba(255, 214, 153, 0.48)",
    lampCore: "rgba(255, 232, 168, 0.92)",
    lampMid: "rgba(255, 176, 86, 0.28)",
    roadSheenTop: "rgba(255, 158, 100, 0.11)",
    roadSheenMid: "rgba(255, 140, 90, 0.02)",
    laneGlowRgb: "255, 130, 67",
    kerbA: "#E63946",
    kerbB: "#F7F3E8",
    lowerApronTop: "#242834",
    lowerApronBottom: "#12151C",
    pegColor: "rgba(255, 190, 11, 0.35)",
  },
  noir: {
    sky: ["#030303", "#0D0D0D", "#1E1E1E", "#383838", "#6B6B6B"],
    sunHaloInner: "rgba(255, 255, 255, 0.42)",
    sunHaloMid: "rgba(210, 210, 210, 0.14)",
    sunStops: ["#FFFFFF", "#D4D4D4", "#737373"],
    sunBand: "rgba(18, 18, 18, 0.48)",
    cloud: "225, 225, 225",
    ridgeFar: "#1A1A1A",
    ridgeNear: "#0E0E0E",
    bay: ["#161616", "#2B2B2B", "#484848"],
    bayShimmer: "rgba(255, 255, 255, 0.48)",
    apronTop: "#1C1C1C",
    apronBottom: "#101010",
    railHighlight: "rgba(255, 255, 255, 0.45)",
    lampCore: "rgba(255, 255, 255, 0.95)",
    lampMid: "rgba(220, 220, 220, 0.28)",
    roadSheenTop: "rgba(255, 255, 255, 0.08)",
    roadSheenMid: "rgba(255, 255, 255, 0.015)",
    laneGlowRgb: "255, 255, 255",
    kerbA: "#111111",
    kerbB: "#F5F5F5",
    lowerApronTop: "#141414",
    lowerApronBottom: "#000000",
    pegColor: "rgba(255, 255, 255, 0.35)",
  },
  neon: {
    sky: ["#060818", "#16113A", "#3B155F", "#0E7490", "#22D3EE"],
    sunHaloInner: "rgba(34, 211, 238, 0.52)",
    sunHaloMid: "rgba(168, 85, 247, 0.25)",
    sunStops: ["#ECFEFF", "#67E8F9", "#A855F7"],
    sunBand: "rgba(15, 23, 42, 0.52)",
    cloud: "165, 243, 252",
    ridgeFar: "#1E1B4B",
    ridgeNear: "#110F2E",
    bay: ["#1E1B4B", "#4C1D95", "#0891B2"],
    bayShimmer: "rgba(103, 232, 249, 0.58)",
    apronTop: "#1B1A33",
    apronBottom: "#111224",
    railHighlight: "rgba(34, 211, 238, 0.52)",
    lampCore: "rgba(165, 243, 252, 0.95)",
    lampMid: "rgba(56, 189, 248, 0.3)",
    roadSheenTop: "rgba(34, 211, 238, 0.11)",
    roadSheenMid: "rgba(168, 85, 247, 0.03)",
    laneGlowRgb: "34, 211, 238",
    kerbA: "#0891B2",
    kerbB: "#ECFEFF",
    lowerApronTop: "#11152B",
    lowerApronBottom: "#070914",
    pegColor: "rgba(34, 211, 238, 0.42)",
  },
};

// Stable racing numbers for the CPU grid, chosen by lane so a rival keeps its
// identity for the whole race (and season).
const RIVAL_NUMBERS: Record<number, string> = { 0: "07", 1: "11", 3: "23" };

function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface TrackMetrics {
  width: number;
  height: number;
  compact: boolean;
  pxPerMeter: number;
  playerScreenX: number;
  skyBottom: number;
  roadTop: number;
  roadBottom: number;
  roadHeight: number;
  laneHeight: number;
  kerbHeight: number;
  carScale: number;
}

export class RaceRenderer {
  private asphaltTile: HTMLCanvasElement | null = null;
  private asphaltPattern: CanvasPattern | null = null;
  private patternCtx: CanvasRenderingContext2D | null = null;
  private pixelCanvas: HTMLCanvasElement | null = null;
  private pixelCtx: CanvasRenderingContext2D | null = null;

  private ensurePixelBuffer(lw: number, lh: number): CanvasRenderingContext2D | null {
    if (typeof document === "undefined") return null;
    if (!this.pixelCanvas) {
      this.pixelCanvas = document.createElement("canvas");
      this.pixelCtx = this.pixelCanvas.getContext("2d");
    }
    if (this.pixelCanvas.width !== lw || this.pixelCanvas.height !== lh) {
      this.pixelCanvas.width = lw;
      this.pixelCanvas.height = lh;
      this.asphaltPattern = null;
    }
    if (this.pixelCtx) {
      this.pixelCtx.imageSmoothingEnabled = false;
    }
    return this.pixelCtx;
  }

  private ensureAsphaltPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.asphaltPattern && this.patternCtx === ctx) {
      return this.asphaltPattern;
    }
    if (!this.asphaltTile && typeof document !== "undefined") {
      const tile = document.createElement("canvas");
      tile.width = 128;
      tile.height = 128;
      const tctx = tile.getContext("2d");
      if (tctx) {
        tctx.fillStyle = "#1E222C";
        tctx.fillRect(0, 0, 128, 128);
        // Deterministic procedural gravel speckle for tactile sense of motion
        let seed = 1337;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < 620; i++) {
          const x = Math.floor(rand() * 128);
          const y = Math.floor(rand() * 128);
          const bright = rand() > 0.5;
          const alpha = 0.035 + rand() * 0.055;
          tctx.fillStyle = bright
            ? `rgba(255, 244, 224, ${alpha})`
            : `rgba(8, 10, 15, ${alpha + 0.03})`;
          const w = rand() > 0.72 ? 2 : 1;
          tctx.fillRect(x, y, w, 1);
        }
        // Faint horizontal roller grain lines
        tctx.fillStyle = "rgba(255, 255, 255, 0.016)";
        for (let y = 0; y < 128; y += 6) {
          tctx.fillRect(0, y, 128, 1);
        }
      }
      this.asphaltTile = tile;
    }
    if (this.asphaltTile) {
      this.asphaltPattern = ctx.createPattern(this.asphaltTile, "repeat");
      this.patternCtx = ctx;
    }
    return this.asphaltPattern;
  }

  private computeMetrics(width: number, height: number, engine: TypingRaceEngine): TrackMetrics {
    const compact = width < 640;
    const shortViewport = height < 360;
    const isStart = engine.phase === "start";
    const isTall = height > 560;
    const skyRatio = isStart && isTall
      ? compact
        ? 0.31
        : 0.30
      : shortViewport
        ? 0.31
        : compact
          ? 0.37
          : 0.4;
    const kerbHeight = Math.max(6, Math.min(13, height * 0.024));
    const bottomMargin = isStart && isTall
      ? Math.round(height * (compact ? 0.31 : 0.27))
      : Math.max(10, Math.min(28, height * 0.055));
    const skyBottom = Math.round(height * skyRatio);
    const roadTop = skyBottom + kerbHeight;
    const roadBottom = height - bottomMargin - kerbHeight;
    const roadHeight = Math.max(120, roadBottom - roadTop);
    const laneHeight = roadHeight / 4;

    const basePxPerMeter = compact ? width / 38 : Math.max(15.5, Math.min(24.5, width / 58));
    const zoom = 1 + engine.cameraZoomPulse;
    const pxPerMeter = basePxPerMeter * zoom;

    const playerScreenX = isStart ? width * 0.42 : compact ? width * 0.25 : width * 0.24;
    const carScale = Math.max(0.56, Math.min(1.16, laneHeight / 58));

    return {
      width,
      height,
      compact,
      pxPerMeter,
      playerScreenX,
      skyBottom,
      roadTop,
      roadBottom,
      roadHeight,
      laneHeight,
      kerbHeight,
      carScale,
    };
  }

  private worldToScreenX(worldX: number, engine: TypingRaceEngine, m: TrackMetrics): number {
    return m.playerScreenX + (worldX - engine.cameraX) * m.pxPerMeter;
  }

  private laneToScreenY(laneFloat: number, m: TrackMetrics): number {
    return m.roadTop + laneFloat * m.laneHeight;
  }

  render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    engine: TypingRaceEngine
  ): void {
    if (width <= 0 || height <= 0) return;

    // Choose authentic 16-bit pixel block size (~200-440 logical px wide)
    const pixelScale = width < 480 ? 2 : width < 960 ? 3 : 3.5;
    const lw = Math.max(180, Math.round(width / pixelScale));
    const lh = Math.max(110, Math.round(height / pixelScale));
    const pctx = this.ensurePixelBuffer(lw, lh);

    const targetCtx = pctx ?? ctx;
    const m = this.computeMetrics(lw, lh, engine);
    const nativeM = this.computeMetrics(width, height, engine);
    const palette = THEME_PALETTES[engine.trackTheme] ?? THEME_PALETTES.sunset;
    const scrollX = engine.cameraX;
    const player = engine.getPlayer();

    targetCtx.save();
    targetCtx.clearRect(0, 0, lw, lh);
    targetCtx.imageSmoothingEnabled = false;

    // Apply bounded integer-snapped screen shake for crisp pixel motion
    if (engine.shakeIntensity > 0.05) {
      const sx = Math.round(engine.shakeX / pixelScale);
      const sy = Math.round(engine.shakeY / pixelScale);
      targetCtx.translate(Math.round(lw / 2) + sx, Math.round(lh / 2) + sy);
      targetCtx.translate(-Math.round(lw / 2), -Math.round(lh / 2));
    }

    this.drawSkyAndSun(targetCtx, m, engine, palette);
    this.drawClouds(targetCtx, m, scrollX, engine.worldTime, palette);
    this.drawMountainsAndBay(targetCtx, m, scrollX, engine.worldTime, palette);
    this.drawTracksideFurniture(targetCtx, m, scrollX, engine.worldTime, palette);
    this.drawRoadSurface(targetCtx, m, scrollX, engine, palette);
    this.drawStartAndMilestones(targetCtx, m, engine, "ground");
    this.drawSkidMarks(targetCtx, m, engine);
    this.drawSlipstreamRibbon(targetCtx, m, engine, player);

    // Draw ground-level particles (rings, smoke)
    this.drawParticlesByLayer(targetCtx, m, engine, "under");

    // Draw Personal Best ghost car behind live cars on the player's lane
    if (engine.phase === "racing" && engine.ghostX !== null) {
      this.drawGhostCar(targetCtx, m, engine, engine.ghostX);
    }

    // Draw GT cars ordered cleanly top lane to bottom lane for natural slight perspective overlap
    const ordered = engine.racers.slice().sort((a, b) => a.lane - b.lane);
    for (const car of ordered) {
      this.drawCar(targetCtx, m, engine, car);
    }

    // Draw bright spark/nitro/confetti layers above chassis
    this.drawParticlesByLayer(targetCtx, m, engine, "over");

    // Foreground overhead gantry crossbeams & flags
    this.drawStartAndMilestones(targetCtx, m, engine, "overhead");

    // Lower trackside shoulder
    this.drawLowerApron(targetCtx, m, scrollX, palette);

    // Screen-space atmospheric velocity lines, nitro rim vignette & finish gleam
    this.drawSpeedEffects(targetCtx, lw, lh, engine, player);

    targetCtx.restore();

    // Nearest-neighbor blit to full canvas for genuine 16-bit pixel-art look
    if (pctx && this.pixelCanvas) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(this.pixelCanvas, 0, 0, lw, lh, 0, 0, width, height);
      ctx.restore();
    }

    // Crisp native-res pixel-font driver badges & rising world callouts
    this.drawCarBadges(ctx, nativeM, engine);
    this.drawCallouts(ctx, nativeM, engine);
  }

  private drawCarBadges(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine
  ): void {
    const ordered = engine.racers.slice().sort((a, b) => a.lane - b.lane);
    for (const car of ordered) {
      if (engine.phase === "start" && !car.remote) continue;
      const sx = Math.round(this.worldToScreenX(car.x, engine, m));
      if (sx < -120 || sx > m.width + 120) continue;
      const sy = Math.round(this.laneToScreenY(car.lane + 0.5, m));
      const s = m.carScale;
      const label = car.name;
      const fontSize = Math.max(8, Math.round(8.5 * Math.max(0.85, s)));
      ctx.save();
      ctx.font = `700 ${fontSize}px "Silkscreen", "Press Start 2P", monospace`;
      const textW = ctx.measureText(label).width;
      const bw = Math.ceil(Math.max(30, textW + 10));
      const bh = Math.ceil(fontSize + 6);
      const bx = Math.round(sx - bw / 2 - 4 * s);
      const by = Math.round(sy - 28 * s - bh * 0.45);

      // Hard pixel offset shadow
      ctx.fillStyle = "rgba(4, 3, 8, 0.9)";
      ctx.fillRect(bx + 2, by + 2, bw, bh);

      ctx.fillStyle = car.livery.badgeBg;
      ctx.fillRect(bx, by, bw, bh);

      ctx.strokeStyle = car.isPlayer ? "#fef08a" : "#0b0914";
      ctx.lineWidth = car.isPlayer ? 2 : 1.5;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = car.isPlayer ? "#fef08a" : car.livery.badgeText;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }
  }

  private drawSkyAndSun(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine,
    palette: ThemePalette
  ): void {
    const skyH = m.skyBottom + 4;
    const grad = ctx.createLinearGradient(0, 0, 0, skyH);
    grad.addColorStop(0, palette.sky[0]);
    grad.addColorStop(0.32, palette.sky[1]);
    grad.addColorStop(0.62, palette.sky[2]);
    grad.addColorStop(0.86, palette.sky[3]);
    grad.addColorStop(1, palette.sky[4]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, m.width, skyH);

    // Subtle electric sky brightening during Nitro Overdrive
    if (engine.nitroVisual > 0.01) {
      const nitroSky = ctx.createLinearGradient(0, 0, 0, skyH);
      nitroSky.addColorStop(0, `rgba(14, 165, 233, ${engine.nitroVisual * 0.24})`);
      nitroSky.addColorStop(0.65, `rgba(255, 190, 11, ${engine.nitroVisual * 0.14})`);
      nitroSky.addColorStop(1, `rgba(255, 240, 190, ${engine.nitroVisual * 0.22})`);
      ctx.fillStyle = nitroSky;
      ctx.fillRect(0, 0, m.width, skyH);
    }

    // Sun / moon disc resting near the horizon
    const sunX = m.width * (m.compact ? 0.72 : 0.74);
    const sunRadius = Math.max(28, Math.min(68, m.skyBottom * 0.34));
    const sunY = m.skyBottom * 0.74;

    const halo = ctx.createRadialGradient(sunX, sunY, sunRadius * 0.2, sunX, sunY, sunRadius * 3.4);
    halo.addColorStop(0, palette.sunHaloInner);
    halo.addColorStop(0.4, palette.sunHaloMid);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius * 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    ctx.clip();

    const sunGrad = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
    sunGrad.addColorStop(0, palette.sunStops[0]);
    sunGrad.addColorStop(0.55, palette.sunStops[1]);
    sunGrad.addColorStop(1, palette.sunStops[2]);
    ctx.fillStyle = sunGrad;
    ctx.fillRect(sunX - sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);

    // Crisp horizon haze bands slicing across lower half of disc
    ctx.fillStyle = palette.sunBand;
    const bandOffsets = [0.22, 0.41, 0.57, 0.71, 0.83];
    bandOffsets.forEach((ratio, idx) => {
      const by = sunY + sunRadius * ratio;
      const bh = sunRadius * (0.045 + idx * 0.017);
      ctx.fillRect(sunX - sunRadius, by, sunRadius * 2, bh);
    });
    ctx.restore();
  }

  private drawClouds(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    scrollX: number,
    worldTime: number,
    palette: ThemePalette
  ): void {
    const span = m.width + 360;
    const drift = scrollX * 0.35 + worldTime * 5.5;
    const clouds = [
      { ox: 60, y: 0.24, w: 120, h: 12, a: 0.16 },
      { ox: 290, y: 0.34, w: 170, h: 14, a: 0.2 },
      { ox: 580, y: 0.2, w: 135, h: 11, a: 0.14 },
      { ox: 860, y: 0.39, w: 190, h: 15, a: 0.22 },
      { ox: 1120, y: 0.28, w: 145, h: 12, a: 0.17 },
    ];
    for (const c of clouds) {
      const x = (((c.ox - drift) % span) + span) % span - 200;
      const y = m.skyBottom * c.y;
      ctx.fillStyle = `rgba(${palette.cloud}, ${c.a})`;
      this.roundRect(ctx, x, y, c.w, c.h, c.h / 2);
      ctx.fill();
      this.roundRect(ctx, x + c.w * 0.18, y - c.h * 0.55, c.w * 0.54, c.h * 0.85, c.h / 2);
      ctx.fill();
    }
  }

  private drawMountainsAndBay(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    scrollX: number,
    worldTime: number,
    palette: ThemePalette
  ): void {
    const horizonY = m.skyBottom - Math.max(14, m.skyBottom * 0.16);

    // Distant ridge
    ctx.fillStyle = palette.ridgeFar;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 2);
    const farStep = 56;
    const farOffset = scrollX * 0.9;
    for (let sx = -farStep; sx <= m.width + farStep; sx += farStep) {
      const wx = sx + farOffset;
      const idx = Math.floor(wx / farStep);
      const drawX = idx * farStep - farOffset;
      const h =
        16 +
        Math.abs(Math.sin(idx * 0.41) * 28 + Math.cos(idx * 0.19) * 18) *
          Math.min(1.15, m.skyBottom / 170);
      ctx.lineTo(drawX, horizonY - h);
    }
    ctx.lineTo(m.width, horizonY + 2);
    ctx.closePath();
    ctx.fill();

    // Closer headland silhouettes
    ctx.fillStyle = palette.ridgeNear;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 2);
    const midStep = 42;
    const midOffset = scrollX * 2.1;
    for (let sx = -midStep; sx <= m.width + midStep; sx += midStep) {
      const wx = sx + midOffset;
      const idx = Math.floor(wx / midStep);
      const drawX = idx * midStep - midOffset;
      const h =
        7 +
        Math.abs(Math.sin(idx * 0.63 + 1.4) * 16 + Math.cos(idx * 0.27) * 11) *
          Math.min(1.1, m.skyBottom / 175);
      ctx.lineTo(drawX, horizonY - h);
    }
    ctx.lineTo(m.width, horizonY + 2);
    ctx.closePath();
    ctx.fill();

    // Bay water strip between ridge and circuit apron
    const bayH = Math.max(8, m.skyBottom - horizonY - 12);
    if (bayH > 4) {
      const bayGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + bayH);
      bayGrad.addColorStop(0, palette.bay[0]);
      bayGrad.addColorStop(0.55, palette.bay[1]);
      bayGrad.addColorStop(1, palette.bay[2]);
      ctx.fillStyle = bayGrad;
      ctx.fillRect(0, horizonY, m.width, bayH);

      // Shimmering reflection stripes dancing on water
      const sunX = m.width * (m.compact ? 0.72 : 0.74);
      ctx.fillStyle = palette.bayShimmer;
      for (let i = 0; i < 6; i++) {
        const t = i / 6;
        const ry = horizonY + 2 + t * (bayH - 4);
        const rw = (58 - t * 22) + Math.sin(worldTime * 4.2 + i * 1.9) * 11;
        const rx = sunX - rw / 2 + Math.cos(worldTime * 2.6 + i) * 5;
        ctx.fillRect(rx, ry, Math.max(12, rw), 1.5);
      }
    }

    // Trackside gravel runoff strip behind upper guardrail
    const apronY = m.skyBottom - 13;
    const apronGrad = ctx.createLinearGradient(0, apronY, 0, m.skyBottom);
    apronGrad.addColorStop(0, palette.apronTop);
    apronGrad.addColorStop(1, palette.apronBottom);
    ctx.fillStyle = apronGrad;
    ctx.fillRect(0, apronY, m.width, 14);
  }

  private drawTracksideFurniture(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    scrollX: number,
    worldTime: number,
    palette: ThemePalette
  ): void {
    const baseY = m.skyBottom - 9;

    // Distant repeating circuit floodlight poles (mid parallax)
    const towerSpacingPx = 310;
    const towerShift = (scrollX * 5.2) % towerSpacingPx;
    for (let sx = -towerShift; sx < m.width + towerSpacingPx; sx += towerSpacingPx) {
      const towerH = Math.min(72, m.skyBottom * 0.42);
      ctx.strokeStyle = "rgba(31, 24, 45, 0.78)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, baseY - 2);
      ctx.lineTo(sx + 6, baseY - towerH);
      ctx.stroke();

      // Floodlight bar & flare dots
      ctx.fillStyle = "#1E192E";
      ctx.fillRect(sx - 5, baseY - towerH - 3, 22, 5);
      ctx.fillStyle = palette.lampCore;
      ctx.fillRect(sx - 2, baseY - towerH - 2, 4, 3);
      ctx.fillRect(sx + 4, baseY - towerH - 2, 4, 3);
      ctx.fillRect(sx + 10, baseY - towerH - 2, 4, 3);
    }

    // Near palms & slender circuit lamp posts (world-locked for bold speed feel)
    const propEveryMeters = 26;
    const minWorld = scrollX - m.playerScreenX / m.pxPerMeter - 12;
    const maxWorld = minWorld + m.width / m.pxPerMeter + 26;
    const firstIdx = Math.floor(minWorld / propEveryMeters);
    const lastIdx = Math.ceil(maxWorld / propEveryMeters);

    for (let idx = firstIdx; idx <= lastIdx; idx++) {
      const wx = idx * propEveryMeters;
      const sx = m.playerScreenX + (wx - scrollX) * m.pxPerMeter;
      if (sx < -60 || sx > m.width + 60) continue;

      if (Math.abs(idx) % 2 === 0) {
        this.drawPalmSilhouette(ctx, sx, baseY + 1, m, idx, worldTime);
      } else {
        this.drawTrackLamp(ctx, sx, baseY + 1, m, palette);
      }
    }

    // Subtle metallic circuit signage boards mounted along rail
    const boardEveryMeters = 38;
    const labels = ["APEX", "REV", "GT", "SPRINT", "NIK RACE"];
    const bFirst = Math.floor(minWorld / boardEveryMeters);
    const bLast = Math.ceil(maxWorld / boardEveryMeters);
    for (let idx = bFirst; idx <= bLast; idx++) {
      if (idx === 0) continue;
      const wx = idx * boardEveryMeters + 12;
      const sx = m.playerScreenX + (wx - scrollX) * m.pxPerMeter;
      if (sx < -80 || sx > m.width + 80) continue;
      const bw = Math.max(46, Math.min(72, m.pxPerMeter * 3.1));
      const bh = 15;
      const by = m.skyBottom - bh - 3;

      ctx.fillStyle = "#161821";
      ctx.fillRect(sx - bw / 2, by, bw, bh);
      ctx.fillStyle = Math.abs(idx) % 2 === 0 ? palette.kerbA : palette.kerbB;
      ctx.fillRect(sx - bw / 2, by, 4, bh);
      ctx.strokeStyle = "rgba(247, 243, 232, 0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - bw / 2, by, bw, bh);

      ctx.fillStyle = "rgba(247, 243, 232, 0.85)";
      ctx.font = '700 8px "Silkscreen", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labels[Math.abs(idx) % labels.length], sx + 2, by + bh / 2 + 0.5);
    }

    // Continuous brushed metallic Armco upper guardrail
    const railY = m.skyBottom - 6;
    ctx.fillStyle = "#484E5C";
    ctx.fillRect(0, railY, m.width, 4);
    ctx.fillStyle = palette.railHighlight;
    ctx.fillRect(0, railY, m.width, 1.3);

    // Repeating guardrail upright posts
    const postSpacingPx = Math.max(18, m.pxPerMeter * 1.9);
    const postShift = ((scrollX * m.pxPerMeter) % postSpacingPx + postSpacingPx) % postSpacingPx;
    ctx.fillStyle = "#2A2E38";
    for (let sx = -postShift; sx < m.width + postSpacingPx; sx += postSpacingPx) {
      ctx.fillRect(sx, railY - 1, 2.5, 7);
    }
  }

  private drawPalmSilhouette(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    m: TrackMetrics,
    seed: number,
    worldTime: number
  ): void {
    const scale = Math.max(0.55, Math.min(1.05, m.skyBottom / 155));
    const lean = (seed % 3 - 1) * 7 * scale;
    const sway = Math.sin(worldTime * 1.9 + seed) * 2.5 * scale;
    const h = (52 + (Math.abs(seed * 17) % 20)) * scale;
    const topX = x + lean + sway;
    const topY = baseY - h;

    ctx.save();
    ctx.strokeStyle = "#1B1628";
    ctx.lineWidth = 4 * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + lean * 0.35, baseY - h * 0.55, topX, topY);
    ctx.stroke();

    // Sweeping frond arcs
    const angles = [-2.75, -2.2, -1.65, -0.95, -0.35, 0.25];
    ctx.lineWidth = 2.6 * scale;
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const len = (20 + (i % 2) * 7) * scale;
      const fx = topX + Math.cos(a) * len;
      const fy = topY + Math.sin(a) * len + 6 * scale;
      const cx = topX + Math.cos(a) * len * 0.58;
      const cy = topY + Math.sin(a) * len * 0.58 - 4 * scale;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(cx, cy, fx, fy);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTrackLamp(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    m: TrackMetrics,
    palette: ThemePalette
  ): void {
    const h = Math.max(36, Math.min(68, m.skyBottom * 0.42));
    ctx.save();
    ctx.strokeStyle = "#2A2D3D";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, baseY - h);
    ctx.lineTo(x + 12, baseY - h - 4);
    ctx.stroke();

    // Bulb glow
    const glow = ctx.createRadialGradient(x + 12, baseY - h - 3, 1, x + 12, baseY - h - 3, 18);
    glow.addColorStop(0, palette.lampCore);
    glow.addColorStop(0.4, palette.lampMid);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x + 12, baseY - h - 3, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawRoadSurface(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    scrollX: number,
    engine: TypingRaceEngine,
    palette: ThemePalette
  ): void {
    // Textured scrolling dark graphite asphalt
    const pattern = this.ensureAsphaltPattern(ctx);
    ctx.save();
    const pxOffset = -(((scrollX * m.pxPerMeter) % 128) + 128) % 128;
    ctx.translate(pxOffset, m.roadTop);
    ctx.fillStyle = pattern ?? "#1E222C";
    ctx.fillRect(-128, 0, m.width + 256, m.roadHeight);
    ctx.restore();

    // Subtle horizon reflection sheen across tarmac
    const sheen = ctx.createLinearGradient(0, m.roadTop, 0, m.roadBottom);
    sheen.addColorStop(0, palette.roadSheenTop);
    sheen.addColorStop(0.28, palette.roadSheenMid);
    sheen.addColorStop(0.78, "rgba(10, 12, 18, 0.08)");
    sheen.addColorStop(1, "rgba(8, 10, 16, 0.26)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, m.roadTop, m.width, m.roadHeight);

    // Worn subtle rubber racing tire tracks inside each lane
    for (let lane = 0; lane < 4; lane++) {
      const cy = m.roadTop + (lane + 0.5) * m.laneHeight;
      ctx.fillStyle = "rgba(8, 10, 15, 0.2)";
      const tireSpread = m.laneHeight * 0.21;
      const trackBand = Math.max(3, m.laneHeight * 0.11);
      ctx.fillRect(0, cy - tireSpread - trackBand / 2, m.width, trackBand);
      ctx.fillRect(0, cy + tireSpread - trackBand / 2, m.width, trackBand);
    }

    // Subtle lane highlight guiding the eye effortlessly onto the player's lane
    const pTop = m.roadTop + PLAYER_LANE * m.laneHeight;
    const laneGlow = ctx.createLinearGradient(0, pTop, 0, pTop + m.laneHeight);
    const activeGlow = engine.nitroVisual > 0.15 ? "56, 189, 248" : palette.laneGlowRgb;
    const peakAlpha = engine.nitroVisual > 0.15 ? 0.16 : 0.09;
    laneGlow.addColorStop(0, `rgba(${activeGlow}, 0.02)`);
    laneGlow.addColorStop(0.5, `rgba(${activeGlow}, ${peakAlpha})`);
    laneGlow.addColorStop(1, `rgba(${activeGlow}, 0.02)`);
    ctx.fillStyle = laneGlow;
    ctx.fillRect(0, pTop, m.width, m.laneHeight);

    // Side edge lines along asphalt borders
    ctx.fillStyle = "rgba(247, 243, 232, 0.65)";
    ctx.fillRect(0, m.roadTop, m.width, 2);
    ctx.fillRect(0, m.roadBottom - 2, m.width, 2);

    // Crisp velocity-elongated dashed lane separators
    const speedStretch = Math.min(26, engine.getPlayer().displayVx * 0.72);
    const dashLen = Math.max(22, m.pxPerMeter * 1.9) + speedStretch;
    const gapLen = Math.max(24, m.pxPerMeter * 2.2);
    const period = dashLen + gapLen;
    const shift = (((scrollX * m.pxPerMeter) % period) + period) % period;

    ctx.fillStyle = "rgba(247, 243, 232, 0.4)";
    for (const div of [1, 3]) {
      const y = m.roadTop + div * m.laneHeight - 1.5;
      for (let x = -shift; x < m.width + period; x += period) {
        ctx.fillRect(x, y, dashLen, 3);
      }
    }

    // Serrated Grand Prix apex kerbs bordering top and bottom of tarmac
    this.drawKerb(ctx, 0, m.skyBottom, m.width, m.kerbHeight, scrollX, m.pxPerMeter, palette);
    this.drawKerb(ctx, 0, m.roadBottom, m.width, m.kerbHeight, scrollX, m.pxPerMeter, palette);
  }

  private drawKerb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    scrollX: number,
    pxPerMeter: number,
    palette: ThemePalette
  ): void {
    const segW = Math.max(16, pxPerMeter * 1.65);
    const totalShift = scrollX * pxPerMeter;
    const first = Math.floor(totalShift / segW) - 1;
    const count = Math.ceil(width / segW) + 3;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();

    for (let i = first; i < first + count; i++) {
      const sx = i * segW - totalShift;
      ctx.fillStyle = Math.abs(i) % 2 === 0 ? palette.kerbA : palette.kerbB;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + segW + 1, y);
      ctx.lineTo(sx + segW - 5, y + height);
      ctx.lineTo(sx - 6, y + height);
      ctx.closePath();
      ctx.fill();
    }
    // Slight bevel shadow along lower lip of kerb
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(x, y + height - 2, width, 2);
    ctx.restore();
  }

  private drawStartAndMilestones(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine,
    pass: "ground" | "overhead"
  ): void {
    if (engine.phase === "start") return;
    const target = DIFFICULTIES[engine.difficulty].distanceMeters;

    // Starting line & painted grid slots at x = 0
    const startNoseX = this.worldToScreenX(2.9, engine, m);
    if (startNoseX > -120 && startNoseX < m.width + 120) {
      if (pass === "ground") {
        ctx.fillStyle = "rgba(247, 243, 232, 0.85)";
        ctx.fillRect(startNoseX - 2, m.roadTop + 2, 4, m.roadHeight - 4);
        // Painted U-shaped launch boxes
        ctx.strokeStyle = "rgba(247, 243, 232, 0.45)";
        ctx.lineWidth = 2;
        const boxW = 3.6 * m.pxPerMeter;
        for (let lane = 0; lane < 4; lane++) {
          const cy = m.roadTop + (lane + 0.5) * m.laneHeight;
          const halfH = m.laneHeight * 0.31;
          ctx.beginPath();
          ctx.moveTo(startNoseX - boxW, cy - halfH);
          ctx.lineTo(startNoseX - 8, cy - halfH);
          ctx.lineTo(startNoseX - 8, cy + halfH);
          ctx.lineTo(startNoseX - boxW, cy + halfH);
          ctx.stroke();
        }
      } else {
        this.drawGantry(ctx, m, startNoseX, "START", "#FF4D2D", false);
      }
    }

    // Distance milestone markers
    const markers: Array<{ dist: number; label: string; color: string; isFinish: boolean }> = [];
    if (engine.mode === "gp") {
      for (let d = 100; d < target; d += 100) {
        markers.push({ dist: d, label: `${target - d}M TO GO`, color: "#FFBE0B", isFinish: false });
      }
      if (target >= 150 && (target - 50) % 100 !== 0) {
        markers.push({ dist: target - 50, label: "FINAL 50M", color: "#FB7185", isFinish: false });
      }
      markers.push({ dist: target, label: "FINISH", color: "#F7F3E8", isFinish: true });
    } else {
      const base = Math.max(100, Math.floor((engine.cameraX - 20) / 100) * 100);
      for (let d = base; d <= base + 200; d += 100) {
        markers.push({ dist: d, label: `${d}M`, color: "#2DD4BF", isFinish: false });
      }
    }

    for (const mk of markers) {
      const sx = this.worldToScreenX(mk.dist, engine, m);
      if (sx < -90 || sx > m.width + 90) continue;

      if (pass === "ground") {
        if (mk.isFinish) {
          const cols = 3;
          const cell = Math.max(8, Math.floor(m.laneHeight / 6));
          const stripW = cols * cell;
          const rows = Math.ceil(m.roadHeight / cell);
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              ctx.fillStyle = (r + c) % 2 === 0 ? "#FAF6EE" : "#151922";
              const cy = m.roadTop + r * cell;
              const ch = Math.min(cell, m.roadBottom - cy);
              ctx.fillRect(sx - stripW / 2 + c * cell, cy, cell, ch);
            }
          }
        } else {
          ctx.fillStyle = "rgba(255, 240, 210, 0.24)";
          ctx.fillRect(sx - 1.5, m.roadTop + 2, 3, m.roadHeight - 4);
        }
      } else {
        this.drawGantry(ctx, m, sx, mk.label, mk.color, mk.isFinish);
      }
    }
  }

  private drawGantry(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    sx: number,
    label: string,
    accent: string,
    isFinish: boolean
  ): void {
    const postW = isFinish ? 7 : 4.5;
    const beamH = isFinish ? 24 : 18;
    const topY = Math.max(8, m.skyBottom - (isFinish ? 48 : 34));

    ctx.save();
    // Subtle translucent ground shadow ribbon cast across tarmac
    ctx.fillStyle = isFinish ? "rgba(0, 0, 0, 0.24)" : "rgba(0, 0, 0, 0.13)";
    ctx.fillRect(sx - (isFinish ? 10 : 5), m.roadTop, isFinish ? 20 : 10, m.roadHeight);

    // Upper steel support pillar
    ctx.fillStyle = "#222733";
    ctx.fillRect(sx - postW / 2, topY, postW, m.skyBottom - topY + 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(sx - postW / 2, topY, 1.5, m.skyBottom - topY);

    // Lower short foreground gantry stanchion
    ctx.fillStyle = "#1E232E";
    ctx.fillRect(sx - postW / 2, m.roadBottom + m.kerbHeight - 2, postW, 20);

    // Overhead motorsport sign header card
    const boardW = isFinish ? 92 : 76;
    const bx = sx - boardW / 2;
    const by = topY - 4;
    ctx.fillStyle = "#141822";
    this.roundRect(ctx, bx, by, boardW, beamH, 5);
    ctx.fill();

    if (isFinish) {
      // Crisp checkered trim stripe along top of finish sign
      const cell = 6;
      const count = Math.floor((boardW - 6) / cell);
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#F7F3E8" : "#141822";
        ctx.fillRect(bx + 3 + i * cell, by + 2, cell, 4);
      }
      ctx.strokeStyle = "#FFBE0B";
      ctx.lineWidth = 1.6;
      this.roundRect(ctx, bx, by, boardW, beamH, 5);
      ctx.stroke();
    } else {
      ctx.fillStyle = accent;
      ctx.fillRect(bx + 2, by + 2, boardW - 4, 3);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 1;
      this.roundRect(ctx, bx, by, boardW, beamH, 5);
      ctx.stroke();
    }

    ctx.fillStyle = "#FAF6EE";
    ctx.font = `700 ${isFinish ? 9 : 8}px "Press Start 2P", "Silkscreen", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, sx, by + beamH / 2 + 2.5);
    ctx.restore();
  }

  private drawSkidMarks(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine
  ): void {
    if (engine.skidMarks.length === 0) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2.5, 4.2 * m.carScale);
    for (const s of engine.skidMarks) {
      const x1 = this.worldToScreenX(s.x1, engine, m);
      const x2 = this.worldToScreenX(s.x2, engine, m);
      if (x2 < -10 || x1 > m.width + 10) continue;
      const y = this.laneToScreenY(s.lane + 0.5 + s.offset, m);
      ctx.strokeStyle = `rgba(9, 10, 14, ${s.alpha})`;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSlipstreamRibbon(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine,
    player: RacerState
  ): void {
    const target = engine.draftTarget;
    if (!target || engine.draftIntensity < 0.04) return;

    const px = this.worldToScreenX(player.x + 2.5, engine, m);
    const py = this.laneToScreenY(player.lane + 0.5, m);
    const tx = Math.min(m.width - 10, this.worldToScreenX(target.x - 2.6, engine, m));
    const ty = this.laneToScreenY(target.lane + 0.5, m);
    if (tx <= px + 14) return;

    const alpha = engine.draftIntensity;
    ctx.save();
    for (let i = -1; i <= 1; i++) {
      const spread = i * 9 * m.carScale;
      const grad = ctx.createLinearGradient(tx, ty, px, py);
      grad.addColorStop(0, `rgba(94, 234, 212, ${0.42 * alpha})`);
      grad.addColorStop(0.55, `rgba(255, 224, 102, ${0.26 * alpha})`);
      grad.addColorStop(1, "rgba(255, 224, 102, 0)");

      ctx.strokeStyle = grad;
      ctx.lineWidth = i === 0 ? 2.6 : 1.6;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = engine.worldTime * 190 + i * 9;
      ctx.beginPath();
      ctx.moveTo(tx, ty + spread * 0.7);
      const midX = (tx + px) * 0.52;
      ctx.bezierCurveTo(midX, ty + spread, midX, py + spread, px, py + spread * 0.55);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawGhostCar(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine,
    ghostX: number
  ): void {
    const sx = this.worldToScreenX(ghostX, engine, m);
    if (sx < -140 || sx > m.width + 140) return;

    const sy = this.laneToScreenY(PLAYER_LANE + 0.5, m);
    const s = m.carScale;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = 0.34;

    // Translucent holographic chassis silhouette
    ctx.beginPath();
    ctx.moveTo(-38 * s, -12.5 * s);
    ctx.lineTo(-35 * s, -15.6 * s);
    ctx.lineTo(15 * s, -15.4 * s);
    ctx.quadraticCurveTo(33 * s, -14.8 * s, 40.5 * s, -9.2 * s);
    ctx.quadraticCurveTo(44 * s, 0, 40.5 * s, 9.2 * s);
    ctx.quadraticCurveTo(33 * s, 14.8 * s, 15 * s, 15.4 * s);
    ctx.lineTo(-35 * s, 15.6 * s);
    ctx.lineTo(-38 * s, 12.5 * s);
    ctx.closePath();

    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fill();
    ctx.setLineDash([5 * s, 3 * s]);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();
    ctx.setLineDash([]);

    // PB badge above ghost
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(8 * Math.max(0.85, s))}px "Silkscreen", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PB GHOST", 0, -24 * s);

    ctx.restore();
  }

  private drawCar(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine,
    car: RacerState
  ): void {
    const sx = this.worldToScreenX(car.x, engine, m);
    if (sx < -140 || sx > m.width + 140) return;

    const bob = Math.sin(car.bobPhase) * 1.15 * m.carScale;
    const sy = this.laneToScreenY(car.lane + 0.5, m) + bob;
    const s = m.carScale;
    const isNitroPlayer = car.isPlayer && engine.nitroVisual > 0.08;

    ctx.save();
    ctx.translate(sx, sy);

    // Soft livery aura beneath every chassis. Rivals used to be flat silhouettes
    // on dark asphalt — a faint tint of their own glow makes them read instantly.
    {
      const auraR = (car.isPlayer ? 54 : 42) * s;
      const aura = ctx.createRadialGradient(0, 2 * s, 6 * s, 0, 2 * s, auraR);
      if (isNitroPlayer) {
        aura.addColorStop(0, `rgba(56, 189, 248, ${0.42 * engine.nitroVisual})`);
        aura.addColorStop(1, "rgba(56, 189, 248, 0)");
      } else {
        aura.addColorStop(0, withAlpha(car.livery.glow, car.isPlayer ? 0.28 : 0.18));
        aura.addColorStop(1, withAlpha(car.livery.glow, 0));
      }
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.ellipse(0, 3 * s, auraR * 1.28, auraR * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Contact ground shadow
    ctx.fillStyle = "rgba(5, 7, 12, 0.58)";
    ctx.beginPath();
    ctx.ellipse(-1 * s, 8 * s, 45 * s, 16.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Forward warm headlight cones grazing the dusk tarmac
    const beamLen = (car.isPlayer ? 82 : 56) * s;
    for (const ly of [-8.5, 8.5]) {
      const beam = ctx.createLinearGradient(34 * s, ly * s, 34 * s + beamLen, ly * s);
      beam.addColorStop(0, car.isPlayer ? "rgba(255, 244, 204, 0.34)" : "rgba(255, 244, 214, 0.2)");
      beam.addColorStop(1, "rgba(255, 236, 180, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(35 * s, (ly - 2.2) * s);
      ctx.lineTo(35 * s + beamLen, (ly - 9.5) * s);
      ctx.lineTo(35 * s + beamLen, (ly + 9.5) * s);
      ctx.lineTo(35 * s, (ly + 2.2) * s);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle chassis surge/brake pitch rotation
    ctx.rotate(car.pitch);

    // Tail-light crimson velocity ribbon streaks
    const tailLen = Math.min(64, Math.max(8, car.displayVx * 2.1)) * s;
    for (const ty of [-9.8, 9.8]) {
      const tGrad = ctx.createLinearGradient(-39 * s, ty * s, -39 * s - tailLen, ty * s);
      const tAlpha = car.hitFlash > 0 ? 0.92 : Math.min(0.62, 0.22 + car.displayVx / 44);
      tGrad.addColorStop(0, `rgba(255, 59, 86, ${tAlpha})`);
      tGrad.addColorStop(1, "rgba(255, 59, 86, 0)");
      ctx.fillStyle = tGrad;
      ctx.fillRect(-39 * s - tailLen, (ty - 2.1) * s, tailLen, 4.2 * s);
    }

    // Twin dynamic exhaust afterburner flame cones
    if (car.exhaustIntensity > 0.26) {
      const flicker = 0.84 + Math.sin(engine.worldTime * 58 + car.lane * 3) * 0.22;
      const flameLen = (10 + car.exhaustIntensity * (isNitroPlayer ? 27 : 14)) * s * flicker;
      const flameW = (3.4 + (isNitroPlayer ? 2.5 : 1.0)) * s;
      for (const ey of [-5.2, 5.2]) {
        const fGrad = ctx.createLinearGradient(-39 * s, ey * s, -39 * s - flameLen, ey * s);
        if (isNitroPlayer) {
          fGrad.addColorStop(0, "#FFFFFF");
          fGrad.addColorStop(0.28, "#7DD3FC");
          fGrad.addColorStop(0.7, "#0284C7");
          fGrad.addColorStop(1, "rgba(2, 132, 199, 0)");
        } else if (car.isPlayer) {
          fGrad.addColorStop(0, "#FFFFFF");
          fGrad.addColorStop(0.32, car.livery.accent);
          fGrad.addColorStop(0.72, car.livery.glow);
          fGrad.addColorStop(1, withAlpha(car.livery.glow, 0));
        } else {
          fGrad.addColorStop(0, "#FFFBEB");
          fGrad.addColorStop(0.32, "#FFBE0B");
          fGrad.addColorStop(0.72, "#F97316");
          fGrad.addColorStop(1, "rgba(234, 88, 12, 0)");
        }
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(-39 * s, (ey - flameW) * s);
        ctx.lineTo(-39 * s - flameLen, ey * s);
        ctx.lineTo(-39 * s, (ey + flameW) * s);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Four tucked wide racing slick tires peeking slightly beyond fenders
    ctx.fillStyle = "#10131A";
    const wheels = [
      { wx: 21, wy: -16.8, ww: 14, wh: 4.5 },
      { wx: 21, wy: 12.3, ww: 14, wh: 4.5 },
      { wx: -25, wy: -17.3, ww: 16, wh: 4.8 },
      { wx: -25, wy: 12.5, ww: 16, wh: 4.8 },
    ];
    for (const w of wheels) {
      this.roundRect(ctx, w.wx * s, w.wy * s, w.ww * s, w.wh * s, 2 * s);
      ctx.fill();
    }

    // Sculpted GT coupe silhouette path
    const bodyPath = () => {
      ctx.beginPath();
      ctx.moveTo(-38 * s, -12.5 * s);
      ctx.lineTo(-35 * s, -15.6 * s);
      ctx.lineTo(15 * s, -15.4 * s);
      ctx.quadraticCurveTo(33 * s, -14.8 * s, 40.5 * s, -9.2 * s);
      ctx.quadraticCurveTo(44 * s, 0, 40.5 * s, 9.2 * s);
      ctx.quadraticCurveTo(33 * s, 14.8 * s, 15 * s, 15.4 * s);
      ctx.lineTo(-35 * s, 15.6 * s);
      ctx.lineTo(-38 * s, 12.5 * s);
      ctx.closePath();
    };

    // Main livery gradient with subtle sunlit upper flank bevel
    const bGrad = ctx.createLinearGradient(0, -16 * s, 0, 16 * s);
    bGrad.addColorStop(0, car.livery.bodyHighlight);
    bGrad.addColorStop(0.28, car.livery.body);
    bGrad.addColorStop(0.76, car.livery.body);
    bGrad.addColorStop(1, car.livery.bodyShade);
    bodyPath();
    ctx.fillStyle = bGrad;
    ctx.fill();

    ctx.save();
    bodyPath();
    ctx.clip();

    // Livery-specific racing stripes
    ctx.fillStyle = car.livery.stripe;
    if (car.livery.stripeStyle === "twin") {
      ctx.fillRect(-40 * s, -3.5 * s, 86 * s, 2.5 * s);
      ctx.fillRect(-40 * s, 1.0 * s, 86 * s, 2.5 * s);
    } else if (car.livery.stripeStyle === "center") {
      ctx.fillRect(-40 * s, -2.2 * s, 86 * s, 4.4 * s);
      ctx.fillStyle = withAlpha("#000000", 0.22);
      ctx.fillRect(-40 * s, 1.2 * s, 86 * s, 0.9 * s);
    } else if (car.livery.stripeStyle === "offset") {
      ctx.fillRect(-40 * s, 4.4 * s, 86 * s, 1.7 * s);
      ctx.fillRect(-40 * s, 7.0 * s, 86 * s, 1.1 * s);
    }

    // Subtle dark recessed front hood cooling vent
    ctx.fillStyle = "rgba(15, 18, 28, 0.55)";
    ctx.beginPath();
    ctx.moveTo(19 * s, -5.8 * s);
    ctx.lineTo(28 * s, -4.4 * s);
    ctx.lineTo(28 * s, 4.4 * s);
    ctx.lineTo(19 * s, 5.8 * s);
    ctx.closePath();
    ctx.fill();

    // Sculpted rear engine deck slats
    ctx.fillStyle = "rgba(12, 16, 24, 0.42)";
    for (let lx = -28; lx <= -18; lx += 3.5) {
      ctx.fillRect(lx * s, -7.2 * s, 1.9 * s, 14.4 * s);
    }

    // Brief warm/cyan surge overlay gleam
    if (car.boostFlash > 0) {
      ctx.fillStyle = isNitroPlayer
        ? `rgba(186, 230, 253, ${car.boostFlash * 0.72})`
        : `rgba(255, 240, 185, ${car.boostFlash * 0.65})`;
      ctx.fillRect(-44 * s, -18 * s, 90 * s, 36 * s);
    }

    // Typo red recoil tint flash
    if (car.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 45, 72, ${car.hitFlash * 1.4})`;
      ctx.fillRect(-44 * s, -18 * s, 90 * s, 36 * s);
    }
    ctx.restore();

    // Crisp rim outline around chassis
    bodyPath();
    ctx.strokeStyle = car.isPlayer ? "rgba(255, 248, 232, 0.45)" : "rgba(12, 16, 24, 0.55)";
    ctx.lineWidth = 1.25 * s;
    ctx.stroke();

    // Aerodynamic wrap-around cockpit canopy
    const glassGrad = ctx.createLinearGradient(-14 * s, -10 * s, 16 * s, 10 * s);
    glassGrad.addColorStop(0, "#0F172A");
    glassGrad.addColorStop(0.55, "#1E293B");
    glassGrad.addColorStop(1, "#334155");
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(-15 * s, -8.5 * s);
    ctx.quadraticCurveTo(2 * s, -10.8 * s, 15.5 * s, -7.5 * s);
    ctx.quadraticCurveTo(20.5 * s, 0, 15.5 * s, 7.5 * s);
    ctx.quadraticCurveTo(2 * s, 10.8 * s, -15 * s, 8.5 * s);
    ctx.quadraticCurveTo(-18 * s, 0, -15 * s, -8.5 * s);
    ctx.closePath();
    ctx.fill();

    // Roof cap inset matching livery
    ctx.fillStyle = car.livery.body;
    ctx.beginPath();
    ctx.moveTo(-10.5 * s, -6.4 * s);
    ctx.lineTo(1.5 * s, -6.8 * s);
    ctx.quadraticCurveTo(4.2 * s, 0, 1.5 * s, 6.8 * s);
    ctx.lineTo(-10.5 * s, 6.4 * s);
    ctx.closePath();
    ctx.fill();

    // Sunset specular gleam arc across curved front windshield
    ctx.fillStyle = "rgba(255, 218, 173, 0.58)";
    ctx.beginPath();
    ctx.moveTo(6.5 * s, -6.6 * s);
    ctx.quadraticCurveTo(13.5 * s, -6.2 * s, 15.8 * s, -1.6 * s);
    ctx.lineTo(11.6 * s, -0.8 * s);
    ctx.quadraticCurveTo(10 * s, -3.9 * s, 5.2 * s, -4.4 * s);
    ctx.closePath();
    ctx.fill();

    // Racing number decal on the rival roof panel — instant identification at a glance
    if (!car.isPlayer && s > 0.6) {
      const num = RIVAL_NUMBERS[car.lane] ?? "08";
      ctx.fillStyle = withAlpha(car.livery.badgeText, 0.85);
      ctx.font = `700 ${Math.round(8 * s)}px "Silkscreen", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(num, -3.6 * s, 0.2 * s);
    }

    // Rear aero package varies by livery
    const wingGrad = ctx.createLinearGradient(0, -16 * s, 0, 16 * s);
    wingGrad.addColorStop(0, withAlpha(car.livery.wing, 0.72));
    wingGrad.addColorStop(0.5, car.livery.wing);
    wingGrad.addColorStop(1, withAlpha(car.livery.wing, 0.72));

    if (car.livery.wingStyle === "ducktail") {
      // Low, wide ducktail lip hugging the rear deck
      ctx.fillStyle = wingGrad;
      this.roundRect(ctx, -39.6 * s, -14.2 * s, 4.6 * s, 28.4 * s, 2 * s);
      ctx.fill();
      ctx.fillStyle = car.livery.accent;
      ctx.fillRect(-39.9 * s, -14.8 * s, 2.6 * s, 29.6 * s);
    } else if (car.livery.wingStyle === "swan") {
      // Swan-neck wing: slimmer plate raised on twin pylons
      ctx.fillStyle = withAlpha(car.livery.wing, 0.9);
      this.roundRect(ctx, -37.4 * s, -4.6 * s, 6.4 * s, 9.2 * s, 1.6 * s);
      ctx.fill();
      ctx.fillStyle = wingGrad;
      this.roundRect(ctx, -41.6 * s, -13.4 * s, 5.4 * s, 26.8 * s, 2.4 * s);
      ctx.fill();
      ctx.fillStyle = car.livery.accent;
      ctx.fillRect(-41.9 * s, -14 * s, 6 * s, 1.9 * s);
      ctx.fillRect(-41.9 * s, 12.1 * s, 6 * s, 1.9 * s);
    } else {
      // Signature carbon GT rear spoiler wing + endplates
      ctx.fillStyle = wingGrad;
      this.roundRect(ctx, -40.8 * s, -15.8 * s, 7.2 * s, 31.6 * s, 1.8 * s);
      ctx.fill();
      ctx.fillStyle = car.livery.accent;
      ctx.fillRect(-41.2 * s, -16.4 * s, 8 * s, 2.3 * s);
      ctx.fillRect(-41.2 * s, 14.1 * s, 8 * s, 2.3 * s);
    }

    // Bright crisp front headlight lenses
    ctx.fillStyle = "#FFFDF2";
    this.roundRect(ctx, 35.2 * s, -11.4 * s, 4.4 * s, 3.6 * s, 1.4 * s);
    ctx.fill();
    this.roundRect(ctx, 35.2 * s, 7.8 * s, 4.4 * s, 3.6 * s, 1.4 * s);
    ctx.fill();

    // Rear crimson tail lamps
    ctx.fillStyle = car.hitFlash > 0 ? "#FFFFFF" : "#FF3B56";
    ctx.fillRect(-39 * s, -11.8 * s, 2.1 * s, 4.4 * s);
    ctx.fillRect(-39 * s, 7.4 * s, 2.1 * s, 4.4 * s);

    ctx.restore();
  }

  private drawParticlesByLayer(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine,
    layer: "under" | "over"
  ): void {
    for (const p of engine.particles) {
      const isUnder = p.kind === "smoke" || p.kind === "ring";
      if ((layer === "under") !== isUnder) continue;
      this.drawParticle(ctx, m, engine, p);
    }
  }

  private drawParticle(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine,
    p: Particle
  ): void {
    const sx = this.worldToScreenX(p.x, engine, m);
    if (sx < -60 || sx > m.width + 60) return;
    const sy = this.laneToScreenY(p.y, m);
    const t = p.life / p.maxLife;
    const fade = 1 - t;

    ctx.save();
    if (p.kind === "smoke") {
      ctx.globalAlpha = p.alpha * fade * fade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * m.carScale, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === "ring") {
      ctx.globalAlpha = p.alpha * fade * fade;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, 4.2 * fade);
      ctx.beginPath();
      ctx.ellipse(sx, sy, p.size * 0.42 * m.carScale, p.size * 0.72 * m.carScale, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === "spark" || p.kind === "nitro") {
      ctx.globalAlpha = p.alpha * fade;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * fade * m.carScale;
      ctx.lineCap = "round";
      const streak = Math.max(6, Math.abs(p.vx) * (p.kind === "nitro" ? 1.55 : 0.92)) * m.carScale;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - streak, sy - p.vy * 4);
      ctx.stroke();
    } else if (p.kind === "ember") {
      ctx.globalAlpha = p.alpha * fade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * fade * m.carScale, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === "confetti") {
      ctx.globalAlpha = p.alpha * Math.min(1, fade * 2.2);
      ctx.translate(sx, sy);
      ctx.rotate(p.rotation);
      ctx.scale(1, Math.cos(p.rotation * 1.7));
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
    }
    ctx.restore();
  }

  private drawLowerApron(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    scrollX: number,
    palette: ThemePalette
  ): void {
    const y = m.roadBottom + m.kerbHeight;
    const h = m.height - y;
    if (h <= 0) return;
    const grad = ctx.createLinearGradient(0, y, 0, m.height);
    grad.addColorStop(0, palette.lowerApronTop);
    grad.addColorStop(1, palette.lowerApronBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, m.width, h);

    // Subtle passing reflective roadside pegs
    const step = Math.max(36, m.pxPerMeter * 4.5);
    const shift = (((scrollX * m.pxPerMeter) % step) + step) % step;
    ctx.fillStyle = palette.pegColor;
    for (let sx = -shift; sx < m.width + step; sx += step) {
      ctx.fillRect(sx, y + Math.min(5, h * 0.35), 8, 2);
    }
  }

  private drawCallouts(
    ctx: CanvasRenderingContext2D,
    m: TrackMetrics,
    engine: TypingRaceEngine
  ): void {
    for (const c of engine.callouts) {
      const t = c.life / c.maxLife;
      const alpha = t < 0.14 ? t / 0.14 : Math.max(0, 1 - Math.pow((t - 0.14) / 0.86, 1.8));
      const pop = t < 0.16 ? 0.72 + (t / 0.16) * 0.38 : 1.0 + Math.max(0, 0.1 - (t - 0.16) * 0.6);
      const sx = Math.max(66, Math.min(m.width - 66, this.worldToScreenX(c.x, engine, m)));
      const sy = Math.max(54, this.laneToScreenY(c.y, m));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(sx), Math.round(sy));
      ctx.scale(c.scale * pop, c.scale * pop);
      ctx.font = '700 10px "Press Start 2P", "Silkscreen", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Hard stepped pixel outline shadow for arcade legibility
      ctx.fillStyle = "#040308";
      ctx.fillText(c.text, 2, 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#040308";
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);

      if (c.subtext) {
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillStyle = "#040308";
        ctx.fillText(c.subtext, 1, 16);
        ctx.lineWidth = 2.5;
        ctx.strokeText(c.subtext, 0, 15);
        ctx.fillStyle = c.accent;
        ctx.fillText(c.subtext, 0, 15);
      }
      ctx.restore();
    }
  }

  private drawSpeedEffects(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    engine: TypingRaceEngine,
    player: RacerState
  ): void {
    const speedFactor =
      engine.phase === "racing"
        ? Math.max(0, Math.min(1, (player.displayVx - 12) / 19))
        : 0;
    const intensity = Math.max(speedFactor * 0.55, engine.nitroVisual);

    if (intensity > 0.04) {
      ctx.save();
      const lineCount = Math.floor(8 + intensity * 14);
      for (let i = 0; i < lineCount; i++) {
        const edgeBand = i % 2 === 0 ? 0.04 + ((i * 37) % 19) * 0.01 : 0.77 + ((i * 29) % 19) * 0.01;
        const y = Math.round(height * edgeBand);
        const period = width + 90;
        const speed = 260 + (i % 5) * 70 + engine.nitroVisual * 210;
        const x = Math.round(width - (((engine.worldTime * speed + i * 57) % period)));
        const len = Math.max(10, Math.round((18 + (i % 4) * 10) * (0.6 + intensity * 0.85)));
        ctx.fillStyle =
          engine.nitroVisual > 0.3 && i % 2 === 0
            ? `rgba(125, 211, 252, ${0.42 * intensity})`
            : `rgba(254, 240, 138, ${0.28 * intensity})`;
        ctx.fillRect(x, y, len, 1);
      }
      ctx.restore();
    }

    // Crisp pixel nitro border pulse
    if (engine.nitroVisual > 0.08) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${engine.nitroVisual * 0.55})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, width - 3, height - 3);
    }

    // Brief flash on crossing the checkered finish strip
    if (engine.finishBannerFlash > 0.01) {
      ctx.fillStyle = `rgba(254, 240, 138, ${engine.finishBannerFlash * 0.42})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    _r: number
  ): void {
    // Crisp sharp pixel-art rectangle (no rounded corners)
    ctx.beginPath();
    ctx.rect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    ctx.closePath();
  }
}
