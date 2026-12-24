import {
  drawPixelCoinIcon,
  drawPixelHeart,
  drawPixelRelicIcon,
  drawPixelText,
  drawPixelTextCentered,
} from "./pixelFont";
import { HERO_CLASSES, WORLD_PALETTES } from "./palette";
import {
  PIXEL_H,
  PIXEL_W,
  TILE,
  type BossState,
  type ChestEntity,
  type CrateEntity,
  type EnemyState,
  type FloatingText,
  type HeroClassId,
  type MovingPlatform,
  type Particle,
  type PickupEntity,
  type PlayerState,
  type Projectile,
  type StageBanner,
  type WorldId,
} from "./types";

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// ============================================================================
// PARALLAX PIXEL BACKGROUNDS (4 DISTINCT RETRO WORLDS)
// ============================================================================
export function drawWorldBackground(
  ctx: CanvasRenderingContext2D,
  worldId: WorldId,
  camX: number,
  camY: number,
  time: number,
  isBossArena: boolean
): void {
  const pal = WORLD_PALETTES[worldId];

  // 1. Stepped retro sky gradient
  px(ctx, 0, 0, PIXEL_W, 54, pal.skyTop);
  px(ctx, 0, 54, PIXEL_W, 54, pal.skyDither);
  px(ctx, 0, 108, PIXEL_W, 56, pal.skyMid);
  px(ctx, 0, 164, PIXEL_W, PIXEL_H - 164, pal.skyHorizon);
  // Subtle retro pixel dither band transitions
  ctx.fillStyle = pal.skyMid;
  for (let x = 0; x < PIXEL_W; x += 4) {
    if ((x >> 2) % 2 === 0) ctx.fillRect(x, 53, 2, 2);
    if ((x >> 2) % 2 === 1) ctx.fillRect(x, 107, 2, 2);
    if ((x >> 2) % 2 === 0) ctx.fillRect(x, 163, 2, 2);
  }

  // 2. World-specific sky atmosphere
  if (worldId === "meadows") {
    // Warm pixel sun with gentle glow & rotating pixel rays
    const sunX = Math.round(PIXEL_W - 68 - (camX * 0.04) % 24);
    const sunY = 44;
    ctx.fillStyle = pal.celestialGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, sunX - 10, sunY - 12, 20, 24, pal.celestial);
    px(ctx, sunX - 12, sunY - 8, 24, 16, pal.celestial);
    // Chunky pixel clouds
    drawPixelClouds(ctx, camX * 0.12, time, "#FFF9EC", "#D9E8F5");
  } else if (worldId === "ember") {
    // Cavern glow + hanging ceiling stalactites in parallax
    ctx.fillStyle = "rgba(255, 80, 30, 0.14)";
    ctx.fillRect(0, 128, PIXEL_W, 88);
    const stOff = (camX * 0.22) % 48;
    ctx.fillStyle = "#180A1F";
    for (let x = -48; x < PIXEL_W + 48; x += 48) {
      const sx = Math.round(x - stOff);
      ctx.fillRect(sx + 6, 0, 18, 10);
      ctx.fillRect(sx + 9, 10, 12, 8);
      ctx.fillRect(sx + 12, 18, 6, 7);
      ctx.fillRect(sx + 14, 25, 2, 5);
    }
    // Rising ambient embers in background
    for (let i = 0; i < 18; i++) {
      const ex = (i * 53 + Math.sin(time * 1.4 + i) * 8) % PIXEL_W;
      const ey = PIXEL_H - ((time * (18 + (i % 4) * 7) + i * 29) % PIXEL_H);
      px(ctx, ex, ey, 2, 2, i % 2 === 0 ? "#FF6B35" : "#FDE047");
    }
  } else if (worldId === "frost") {
    // Twinkling starry night sky + crescent moon + subtle aurora ribbons
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 71 + 13) % PIXEL_W);
      const sy = (i * 29 + 7) % 98;
      const twinkle = Math.sin(time * 3 + i * 1.7) > 0.1;
      px(ctx, sx, sy, twinkle ? 2 : 1, twinkle ? 2 : 1, twinkle ? "#FFFFFF" : "#A5D8F3");
    }
    // Aurora pixel ribbons
    for (let y = 24; y < 56; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? "rgba(56, 189, 248, 0.14)" : "rgba(110, 231, 183, 0.11)";
      const wave = Math.round(Math.sin(time * 0.9 + y * 0.18) * 14);
      ctx.fillRect(0, y + wave, PIXEL_W, 3);
    }
    // Crescent pixel moon
    const mx = PIXEL_W - 62 - Math.round((camX * 0.04) % 18);
    px(ctx, mx - 10, 22, 18, 22, pal.celestial);
    px(ctx, mx - 13, 26, 24, 14, pal.celestial);
    px(ctx, mx - 2, 21, 16, 18, pal.skyTop);
    px(ctx, mx + 2, 24, 14, 12, pal.skyTop);
  } else if (worldId === "citadel") {
    // Stormy violet sky + periodic distant pixel lightning flash
    const flash = Math.sin(time * 1.1) > 0.992;
    if (flash) {
      ctx.fillStyle = "rgba(216, 180, 254, 0.22)";
      ctx.fillRect(0, 0, PIXEL_W, PIXEL_H);
    }
    // Distant gothic moon / void orb
    const ox = 66;
    px(ctx, ox - 12, 26, 24, 24, "#6B21A8");
    px(ctx, ox - 8, 22, 16, 32, "#7E22CE");
    px(ctx, ox - 4, 29, 8, 16, "#D946EF");
    // Drifting purple void wisps
    for (let i = 0; i < 16; i++) {
      const wx = (i * 67 + time * (10 + (i % 3) * 6)) % PIXEL_W;
      const wy = 28 + ((i * 37 + Math.sin(time * 1.5 + i) * 6) % 145);
      px(ctx, wx, wy, i % 2 === 0 ? 3 : 2, 2, i % 2 === 0 ? "rgba(192,132,252,0.55)" : "rgba(232,121,249,0.45)");
    }
  }

  // 3. Far parallax mountains / citadel silhouettes (0.14x)
  const farOff = camX * 0.14;
  drawMountainRange(ctx, farOff, 128, 42, 56, pal.mountainFar, pal.mountainFarHi, worldId);

  // 4. Mid parallax hills / forest spires / pillars (0.30x)
  const midOff = camX * 0.3;
  drawMidLayer(ctx, midOff, 146, pal.mountainMid, pal.mountainMidHi, pal.foliageDark, pal.foliageMid, pal.foliageHi, worldId);

  // 5. Gentle world atmospheric foreground dust/snow/leaves
  if (!isBossArena && worldId === "frost") {
    for (let i = 0; i < 26; i++) {
      const sx = (i * 47 + Math.sin(time + i) * 14 - camX * 0.25 + 2000) % PIXEL_W;
      const sy = (i * 23 + time * (22 + (i % 3) * 8)) % PIXEL_H;
      px(ctx, sx, sy, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1, "rgba(240,251,255,0.75)");
    }
  } else if (!isBossArena && worldId === "meadows") {
    for (let i = 0; i < 12; i++) {
      const lx = (i * 61 + time * 12 - camX * 0.4 + 2000) % PIXEL_W;
      const ly = 18 + ((i * 41 + Math.sin(time * 2 + i) * 10) % 150);
      px(ctx, lx, ly, 2, 2, "rgba(255, 246, 179, 0.55)");
    }
  }

  // Subtle vertical offset parallax feel
  if (camY > 4) {
    ctx.fillStyle = "rgba(10, 8, 20, 0.12)";
    ctx.fillRect(0, 0, PIXEL_W, Math.min(24, camY * 0.3));
  }
}

function drawPixelClouds(
  ctx: CanvasRenderingContext2D,
  offset: number,
  time: number,
  mainColor: string,
  shadeColor: string
): void {
  const clouds = [
    { x: 32, y: 24, w: 36 },
    { x: 128, y: 38, w: 46 },
    { x: 238, y: 22, w: 42 },
    { x: 326, y: 42, w: 32 },
  ];
  const drift = time * 3.5;
  ctx.fillStyle = mainColor;
  for (const c of clouds) {
    let cx = (c.x - offset + drift) % (PIXEL_W + 70);
    if (cx < -60) cx += PIXEL_W + 70;
    px(ctx, cx, c.y + 4, c.w, 7, mainColor);
    px(ctx, cx + 6, c.y, c.w - 14, 5, mainColor);
    px(ctx, cx + c.w - 10, c.y + 2, 8, 6, mainColor);
    px(ctx, cx + 3, c.y + 10, c.w - 6, 2, shadeColor);
  }
}

function drawMountainRange(
  ctx: CanvasRenderingContext2D,
  offset: number,
  baseY: number,
  height: number,
  span: number,
  main: string,
  hi: string,
  worldId: WorldId
): void {
  const startIdx = Math.floor(offset / span) - 1;
  ctx.fillStyle = main;
  for (let i = startIdx; i < startIdx + Math.ceil(PIXEL_W / span) + 3; i++) {
    const bx = Math.round(i * span - offset);
    const h1 = height + ((i * 19 + 37) % 28);
    const h2 = Math.round(h1 * 0.72);
    if (worldId === "citadel") {
      // Gothic distant spires
      px(ctx, bx + 8, baseY - h1, 18, h1 + 60, main);
      px(ctx, bx + 11, baseY - h1 - 8, 12, 9, main);
      px(ctx, bx + 15, baseY - h1 - 15, 4, 8, hi);
      px(ctx, bx + 10, baseY - h1 + 8, 3, 12, hi);
      px(ctx, bx + 21, baseY - h1 + 8, 3, 12, hi);
    } else if (worldId === "ember") {
      // Jagged volcanic ridges
      for (let step = 0; step < h1; step += 4) {
        const inset = Math.round((1 - step / h1) * 14);
        px(ctx, bx + 4 + inset, baseY - step, Math.max(4, span - 10 - inset * 2), 4, main);
      }
      px(ctx, bx + 18, baseY - h1, 6, 4, hi);
    } else {
      // Classic stepped pixel peaks (Meadows / Frost)
      for (let step = 0; step < h1; step += 4) {
        const inset = Math.round((1 - step / h1) * (span * 0.42));
        px(ctx, bx + inset, baseY - step, Math.max(4, span - inset * 2), 4, main);
      }
      if (worldId === "frost") {
        // Snow-capped peaks!
        px(ctx, bx + Math.round(span * 0.36), baseY - h1 + 2, Math.round(span * 0.28), 8, hi);
        px(ctx, bx + Math.round(span * 0.41), baseY - h1 - 2, Math.round(span * 0.18), 6, hi);
      } else {
        px(ctx, bx + Math.round(span * 0.42), baseY - h1 + 2, 8, 4, hi);
      }
      // Second smaller overlapping ridge
      for (let step = 0; step < h2; step += 4) {
        const inset = Math.round((1 - step / h2) * (span * 0.36));
        px(ctx, bx + 22 + inset, baseY - step, Math.max(4, Math.round(span * 0.7) - inset * 2), 4, main);
      }
    }
  }
  px(ctx, 0, baseY, PIXEL_W, PIXEL_H - baseY, main);
}

function drawMidLayer(
  ctx: CanvasRenderingContext2D,
  offset: number,
  baseY: number,
  c1: string,
  c2: string,
  folDark: string,
  folMid: string,
  folHi: string,
  worldId: WorldId
): void {
  const span = 44;
  const startIdx = Math.floor(offset / span) - 1;
  for (let i = startIdx; i < startIdx + Math.ceil(PIXEL_W / span) + 3; i++) {
    const bx = Math.round(i * span - offset);
    const h = 28 + ((i * 23 + 17) % 24);

    if (worldId === "meadows") {
      // Rounded emerald hill + lush pixel pine trees
      for (let y = 0; y < h; y += 4) {
        const inset = Math.round((1 - y / h) * 12);
        px(ctx, bx + inset, baseY - y, Math.max(8, span - inset * 2), 4, c1);
      }
      px(ctx, bx + 14, baseY - h, 16, 4, c2);
      // Pixel pine silhouette
      const tx = bx + 22;
      const ty = baseY - h + 6;
      px(ctx, tx - 2, ty + 8, 4, 12, folDark);
      px(ctx, tx - 8, ty + 2, 16, 6, folDark);
      px(ctx, tx - 6, ty - 4, 12, 6, folMid);
      px(ctx, tx - 4, ty - 10, 8, 6, folHi);
    } else if (worldId === "ember") {
      // Basalt forge columns & glowing magma vents
      px(ctx, bx + 8, baseY - h, 12, h + 40, c1);
      px(ctx, bx + 10, baseY - h, 8, 4, c2);
      px(ctx, bx + 26, baseY - Math.round(h * 0.7), 10, Math.round(h * 0.7) + 40, c1);
      px(ctx, bx + 12, baseY - 8, 4, 4, folHi);
    } else if (worldId === "frost") {
      // Snow-laden pine trees
      const tx = bx + 20;
      const ty = baseY - h + 8;
      px(ctx, tx - 2, ty + 12, 4, 10, folDark);
      px(ctx, tx - 10, ty + 6, 20, 6, folMid);
      px(ctx, tx - 8, ty, 16, 6, folMid);
      px(ctx, tx - 5, ty - 6, 10, 6, folHi);
      px(ctx, tx - 12, ty + 6, 6, 2, folHi);
      px(ctx, tx + 6, ty + 6, 5, 2, folHi);
    } else {
      // Citadel battlements & glowing violet rune windows
      px(ctx, bx + 2, baseY - h, span - 4, h + 40, c1);
      // Crenellations
      px(ctx, bx + 4, baseY - h - 6, 8, 6, c1);
      px(ctx, bx + 18, baseY - h - 6, 8, 6, c1);
      px(ctx, bx + 32, baseY - h - 6, 8, 6, c1);
      // Glowing rune window
      px(ctx, bx + 16, baseY - h + 10, 6, 10, folHi);
      px(ctx, bx + 18, baseY - h + 12, 2, 6, "#F5D0FE");
    }
  }
  px(ctx, 0, baseY, PIXEL_W, PIXEL_H - baseY, c1);
}

// ============================================================================
// TILEMAP & INTERACTIVE PIXEL PROPS
// ============================================================================
export function drawTileWorld(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  worldId: WorldId,
  camX: number,
  camY: number,
  time: number,
  checkpointPos: { x: number; y: number; active: boolean } | null,
  signs: Array<{ x: number; y: number; text: string }>,
  portalPos: { x: number; y: number } | null,
  isBossArena: boolean
): void {
  const pal = WORLD_PALETTES[worldId];
  const startCol = Math.max(0, Math.floor(camX / TILE) - 1);
  const endCol = Math.min((rows[0]?.length ?? 1) - 1, Math.ceil((camX + PIXEL_W) / TILE) + 1);
  const startRow = Math.max(0, Math.floor(camY / TILE) - 1);
  const endRow = Math.min(rows.length - 1, Math.ceil((camY + PIXEL_H) / TILE) + 1);

  const sxOff = -Math.round(camX);
  const syOff = -Math.round(camY);

  for (let r = startRow; r <= endRow; r++) {
    const rowStr = rows[r];
    if (!rowStr) continue;
    for (let c = startCol; c <= endCol; c++) {
      const ch = rowStr[c];
      if (!ch || ch === ".") continue;
      const tx = c * TILE + sxOff;
      const ty = r * TILE + syOff;
      const above = r > 0 ? rows[r - 1][c] : ".";
      const isTop = above !== "#" && above !== "i" && above !== "C";

      if (ch === "#") {
        if (isBossArena) {
          drawSolidTile(ctx, tx, ty, isTop, pal.bossFloor, pal.bossWall, pal.bossWallDark, pal.tileTopHi, worldId);
        } else {
          drawSolidTile(ctx, tx, ty, isTop, pal.tileTop, pal.tileBody, pal.tileBodyDark, pal.tileTopHi, worldId);
        }
      } else if (ch === "i") {
        drawIceTile(ctx, tx, ty, isTop);
      } else if (ch === "=") {
        drawOneWayPlatform(ctx, tx, ty, pal.platformWood, pal.platformWoodDark, pal.platformTrim);
      } else if (ch === "C") {
        drawCrumbleBlock(ctx, tx, ty, pal.tileBody, pal.tileBodyDark, pal.tileTopHi);
      } else if (ch === "^") {
        drawSpikes(ctx, tx, ty, worldId);
      } else if (ch === "~") {
        drawLiquidTile(ctx, tx, ty, pal.liquidTop, pal.liquidMid, pal.liquidDeep, time, c, r, rows);
      } else if (ch === "M") {
        // Bounce pad rendered dynamically by engine (with squash animation)
      } else if (ch === "K") {
        // Checkpoint rendered separately
      } else if (ch === "P") {
        // Portal rendered separately
      }
    }
  }

  // Decorative overhanging grass/flowers in Meadows or snow tufts in Frost
  if (!isBossArena) {
    for (let c = startCol; c <= endCol; c++) {
      for (let r = startRow; r <= endRow; r++) {
        if (rows[r][c] === "#" && r > 0 && rows[r - 1][c] === ".") {
          const tx = c * TILE + sxOff;
          const ty = r * TILE + syOff;
          if (worldId === "meadows") {
            // Little grass blades & occasional pixel flower
            const sway = Math.round(Math.sin(time * 3.5 + c * 1.3) * 1);
            if (c % 5 === 0) {
              px(ctx, tx + 4 + sway, ty - 4, 2, 4, "#22C55E");
              px(ctx, tx + 3 + sway, ty - 6, 4, 2, c % 10 === 0 ? "#FDE047" : "#FB7185");
            } else if (c % 3 === 0) {
              px(ctx, tx + 10 + sway, ty - 3, 1, 3, "#4ADE80");
              px(ctx, tx + 12 - sway, ty - 2, 1, 2, "#86EFAC");
            }
          } else if (worldId === "frost" && c % 4 === 0) {
            px(ctx, tx + 3, ty - 2, 10, 2, "#F0F9FF");
          } else if (worldId === "ember" && c % 6 === 0) {
            // Flickering wall torch on cavern ledges
            drawWallTorch(ctx, tx + 8, ty - 4, time + c);
          }
        }
      }
    }
  }

  // Wooden signposts
  for (const s of signs) {
    const sx = Math.round(s.x + sxOff);
    const sy = Math.round(s.y + syOff);
    if (sx < -40 || sx > PIXEL_W + 40) continue;
    px(ctx, sx + 5, sy + 4, 2, 12, "#6B4226");
    px(ctx, sx - 2, sy, 16, 8, "#A06B3F");
    px(ctx, sx - 2, sy, 16, 2, "#D4A373");
    px(ctx, sx - 1, sy + 7, 14, 1, "#4A2C17");
    px(ctx, sx + 2, sy + 3, 8, 2, "#FEF3C7");
  }

  // Checkpoint Lantern
  if (checkpointPos) {
    drawCheckpointLantern(
      ctx,
      Math.round(checkpointPos.x + sxOff),
      Math.round(checkpointPos.y + syOff),
      checkpointPos.active,
      time,
      pal.torchFlame
    );
  }

  // Glowing Boss Portal
  if (portalPos) {
    drawBossPortal(ctx, Math.round(portalPos.x + sxOff), Math.round(portalPos.y + syOff), time, pal.accent, pal.accentGlow);
  }
}

function drawSolidTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isTop: boolean,
  topColor: string,
  bodyColor: string,
  darkColor: string,
  hiColor: string,
  worldId: WorldId
): void {
  if (isTop) {
    // Rich turf/crust cap + textured earth/brick below
    px(ctx, x, y, TILE, 5, topColor);
    px(ctx, x, y, TILE, 2, hiColor);
    px(ctx, x, y + 5, TILE, TILE - 5, bodyColor);
    // Jagged overhang tufts
    px(ctx, x + 2, y + 5, 3, 2, topColor);
    px(ctx, x + 10, y + 5, 4, 2, topColor);
    // Subtle speckles & mortar border
    px(ctx, x + 3, y + 9, 2, 2, darkColor);
    px(ctx, x + 10, y + 11, 3, 2, darkColor);
    px(ctx, x, y + TILE - 1, TILE, 1, darkColor);
    px(ctx, x + TILE - 1, y + 2, 1, TILE - 2, darkColor);
  } else {
    px(ctx, x, y, TILE, TILE, bodyColor);
    if (worldId === "ember" || worldId === "citadel") {
      // Carved masonry brick lines
      px(ctx, x, y, TILE, 1, darkColor);
      px(ctx, x, y + 8, TILE, 1, darkColor);
      px(ctx, x + ((y >> 4) % 2 === 0 ? 5 : 11), y + 1, 1, 7, darkColor);
      px(ctx, x + ((y >> 4) % 2 === 0 ? 11 : 4), y + 9, 1, 6, darkColor);
      px(ctx, x + 2, y + 2, 3, 1, hiColor);
    } else {
      px(ctx, x + 2, y + 4, 3, 2, darkColor);
      px(ctx, x + 9, y + 9, 3, 2, darkColor);
      px(ctx, x, y + TILE - 1, TILE, 1, darkColor);
      px(ctx, x + TILE - 1, y, 1, TILE, darkColor);
    }
  }
}

function drawIceTile(ctx: CanvasRenderingContext2D, x: number, y: number, isTop: boolean): void {
  px(ctx, x, y, TILE, TILE, "#4C86A8");
  if (isTop) {
    px(ctx, x, y, TILE, 4, "#E8F8FF");
    px(ctx, x, y, TILE, 1, "#FFFFFF");
  }
  // Crystalline shine diagonal
  px(ctx, x + 3, y + 5, 4, 2, "#9ADBF8");
  px(ctx, x + 6, y + 7, 3, 2, "#C4F1FF");
  px(ctx, x + 2, y + 12, 12, 2, "#2E5975");
  px(ctx, x, y + TILE - 1, TILE, 1, "#1E3F57");
}

function drawOneWayPlatform(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wood: string,
  dark: string,
  trim: string
): void {
  px(ctx, x, y + 2, TILE, 6, wood);
  px(ctx, x, y + 2, TILE, 2, trim);
  px(ctx, x, y + 7, TILE, 1, dark);
  // Plank rivets
  px(ctx, x + 2, y + 4, 1, 1, dark);
  px(ctx, x + TILE - 3, y + 4, 1, 1, dark);
}

function drawCrumbleBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  body: string,
  dark: string,
  hi: string
): void {
  px(ctx, x + 1, y + 2, TILE - 2, TILE - 4, body);
  px(ctx, x + 1, y + 2, TILE - 2, 2, hi);
  px(ctx, x + 1, y + TILE - 4, TILE - 2, 2, dark);
  // Warning crack lines
  px(ctx, x + 5, y + 4, 2, 3, dark);
  px(ctx, x + 7, y + 7, 2, 3, dark);
  px(ctx, x + 4, y + 10, 2, 2, dark);
}

function drawSpikes(ctx: CanvasRenderingContext2D, x: number, y: number, worldId: WorldId): void {
  const base = worldId === "citadel" ? "#9333EA" : "#CBD5E1";
  const hi = worldId === "citadel" ? "#E879F9" : "#F8FAFC";
  px(ctx, x, y + 13, TILE, 3, "#1E1B2E");
  for (let s = 0; s < 2; s++) {
    const sx = x + s * 8;
    px(ctx, sx + 3, y + 3, 2, 10, base);
    px(ctx, sx + 2, y + 6, 4, 7, base);
    px(ctx, sx + 1, y + 10, 6, 3, base);
    px(ctx, sx + 3, y + 4, 1, 6, hi);
  }
}

function drawLiquidTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  top: string,
  mid: string,
  deep: string,
  time: number,
  col: number,
  row: number,
  rows: string[]
): void {
  const isSurface = row > 0 && rows[row - 1]?.[col] !== "~";
  px(ctx, x, y, TILE, TILE, mid);
  px(ctx, x, y + 10, TILE, 6, deep);
  if (isSurface) {
    const wave = Math.round((Math.sin(time * 6 + col * 1.1) + 1) * 1.5);
    px(ctx, x, y + wave, TILE, 3, top);
    // Bubbles / shimmer
    if (Math.sin(time * 4 + col * 2.3) > 0.4) {
      px(ctx, x + ((col * 7) % 10) + 2, y + 4 + wave, 2, 2, "#FFFFFF");
    }
  }
}

function drawWallTorch(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  const flicker = Math.sin(time * 16) > 0 ? 1 : 0;
  px(ctx, x - 1, y, 3, 6, "#5C3822");
  px(ctx, x - 2, y - 4 - flicker, 5, 5, "#FF6B35");
  px(ctx, x - 1, y - 3 - flicker, 3, 4, "#FDE047");
}

export function drawMovingPlatforms(
  ctx: CanvasRenderingContext2D,
  platforms: MovingPlatform[],
  camX: number,
  camY: number,
  trimColor: string,
  bodyColor: string
): void {
  for (const p of platforms) {
    const sx = Math.round(p.x - camX);
    const sy = Math.round(p.y - camY);
    if (sx + p.w < -4 || sx > PIXEL_W + 4) continue;
    px(ctx, sx, sy, p.w, p.h, bodyColor);
    px(ctx, sx, sy, p.w, 2, trimColor);
    // Glowing end lights
    px(ctx, sx + 1, sy + 2, 2, 2, "#FDE047");
    px(ctx, sx + p.w - 3, sy + 2, 2, 2, "#FDE047");
  }
}

export function drawBouncePads(
  ctx: CanvasRenderingContext2D,
  pads: Array<{ x: number; y: number; w: number; h: number; bounceTimer: number }>,
  camX: number,
  camY: number
): void {
  for (const p of pads) {
    const sx = Math.round(p.x - camX);
    const sy = Math.round(p.y - camY);
    const squish = p.bounceTimer > 0 ? Math.min(4, Math.ceil(p.bounceTimer * 24)) : 0;
    // Springy retro red-and-white mushroom!
    px(ctx, sx + 3, sy + 5 + squish, p.w - 6, p.h - 5 - squish, "#FEF3C7");
    px(ctx, sx, sy + 1 + squish, p.w, 5 - Math.min(3, squish), "#EF4444");
    px(ctx, sx + 2, sy + 1 + squish, 3, 2, "#FFFFFF");
    px(ctx, sx + 9, sy + 1 + squish, 3, 2, "#FFFFFF");
  }
}

function drawCheckpointLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  active: boolean,
  time: number,
  flameColor: string
): void {
  // Pedestal & iron lantern frame
  px(ctx, x + 2, y + 13, 12, 3, "#475569");
  px(ctx, x + 6, y + 6, 4, 7, "#334155");
  px(ctx, x + 4, y, 8, 8, "#1E293B");
  px(ctx, x + 5, y + 1, 6, 6, active ? "#FEF08A" : "#334155");
  if (active) {
    const bob = Math.sin(time * 14) > 0 ? 1 : 0;
    px(ctx, x + 6, y - 4 - bob, 4, 5, flameColor);
    px(ctx, x + 7, y - 3 - bob, 2, 4, "#FFFBEB");
    // Warm aura glow
    ctx.fillStyle = "rgba(253, 224, 71, 0.22)";
    ctx.fillRect(x + 2, y - 6, 12, 12);
  }
}

function drawBossPortal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  accent: string,
  glow: string
): void {
  // Ornate stone archway
  px(ctx, x - 4, y - 12, 24, 28, "#1A1028");
  px(ctx, x - 2, y - 14, 20, 4, "#3B2654");
  px(ctx, x - 2, y - 10, 4, 26, "#4C326B");
  px(ctx, x + 14, y - 10, 4, 26, "#4C326B");
  // Swirling animated portal vortex
  const shift = Math.round(Math.sin(time * 6) * 2);
  px(ctx, x + 2, y - 10, 12, 24, accent);
  px(ctx, x + 3 + (shift > 0 ? 1 : 0), y - 7, 10, 18, "#180B2B");
  px(ctx, x + 5, y - 6 + shift, 6, 14, glow);
  px(ctx, x + 7, y - 3 - shift, 2, 8, "#FFFFFF");
  // Floating arrow above portal
  const bob = Math.round(Math.sin(time * 6) * 2);
  drawPixelTextCentered(ctx, "BOSS", x + 8, y - 25 + bob, "#FDE047", 1, "#000");
}

export function drawCrates(
  ctx: CanvasRenderingContext2D,
  crates: CrateEntity[],
  camX: number,
  camY: number
): void {
  for (const c of crates) {
    if (c.broken) continue;
    const sx = Math.round(c.x - camX);
    const sy = Math.round(c.y - camY);
    if (sx < -20 || sx > PIXEL_W + 20) continue;
    px(ctx, sx, sy, c.w, c.h, "#A16207");
    px(ctx, sx, sy, c.w, 2, "#D97706");
    px(ctx, sx, sy + c.h - 2, c.w, 2, "#713F12");
    px(ctx, sx, sy, 2, c.h, "#713F12");
    px(ctx, sx + c.w - 2, sy, 2, c.h, "#713F12");
    // Diagonal wooden X brace
    for (let i = 2; i < c.w - 2; i++) {
      px(ctx, sx + i, sy + i, 2, 2, "#EAB308");
      px(ctx, sx + c.w - 2 - i, sy + i, 2, 2, "#713F12");
    }
  }
}

export function drawChests(
  ctx: CanvasRenderingContext2D,
  chests: ChestEntity[],
  camX: number,
  camY: number,
  time: number
): void {
  for (const ch of chests) {
    const sx = Math.round(ch.x - camX);
    const sy = Math.round(ch.y - camY);
    if (sx < -24 || sx > PIXEL_W + 24) continue;
    const body = ch.reward === "gem" ? "#2563EB" : ch.reward === "heart" ? "#DC2626" : "#B45309";
    const lid = ch.reward === "gem" ? "#60A5FA" : ch.reward === "heart" ? "#F87171" : "#D97706";
    if (ch.opened) {
      px(ctx, sx, sy + 6, ch.w, ch.h - 6, "#4A2C17");
      px(ctx, sx + 2, sy - 2, ch.w - 4, 4, "#78350F");
      px(ctx, sx + 5, sy + 8, 4, 3, "#FACC15");
    } else {
      px(ctx, sx, sy + 4, ch.w, ch.h - 4, body);
      px(ctx, sx + 1, sy, ch.w - 2, 5, lid);
      px(ctx, sx, sy + 4, ch.w, 2, "#FACC15");
      px(ctx, sx + 5, sy + 3, 4, 5, "#FDE047");
      // Periodic twinkle sparkle
      if (Math.sin(time * 5 + ch.bobPhase) > 0.72) {
        px(ctx, sx + ch.w - 3, sy - 3, 2, 6, "#FFFFFF");
        px(ctx, sx + ch.w - 5, sy - 1, 6, 2, "#FFFFFF");
      }
    }
  }
}

// ============================================================================
// HERO SPRITE RENDERER (3 DISTINCT HAND-CRAFTED PIXEL HEROES)
// ============================================================================
export function drawHero(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  heroId: HeroClassId,
  camX: number,
  camY: number,
  time: number,
  ghosts: Array<{ x: number; y: number; facing: 1 | -1; alpha: number }>
): void {
  const spec = HERO_CLASSES[heroId];
  const pal = spec.palette;

  // Dash afterimage ghosts
  for (const g of ghosts) {
    ctx.save();
    ctx.globalAlpha = g.alpha;
    px(ctx, g.x - camX + 2, g.y - camY + 2, player.w - 4, player.h - 4, pal.accent);
    ctx.restore();
  }

  // Invulnerability blink
  if (player.invulnTimer > 0 && Math.floor(time * 28) % 2 === 0) return;

  const sx = Math.round(player.x - camX);
  const sy = Math.round(player.y - camY);
  const f = player.facing;
  const running = player.anim === "run";
  const bob = player.anim === "idle" ? Math.round(Math.sin(time * 5) * 0.8) : running ? Math.round(Math.sin(player.animTime * 24) * 1) : 0;
  const step = running ? Math.floor(player.animTime * 14) % 4 : 0;
  const capeWave = Math.round(Math.sin(time * 12 + Math.abs(player.vx) * 0.04) * 1.5);

  ctx.save();
  ctx.translate(sx + (f === -1 ? player.w : 0), sy + bob);
  ctx.scale(f, 1);

  // Protective Aegis shield bubble if active
  if (player.shield) {
    ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-3, -3, player.w + 6, player.h + 6);
    px(ctx, -2, -2, 3, 2, "#BAE6FD");
  }

  // Dash aura
  if (player.anim === "dash") {
    px(ctx, -7, 3, 6, 10, pal.accent);
    px(ctx, -11, 5, 4, 6, "#FFFFFF");
  }

  if (heroId === "knight") {
    // Flowing crimson cape
    px(ctx, -2 - (running ? 2 : 0), 5 + capeWave, 5, 8, pal.clothShade);
    px(ctx, -2 - (running ? 2 : 0), 6 + capeWave, 4, 6, pal.cloth);
    // Armored legs
    const legL = player.grounded ? (step === 1 || step === 2 ? 2 : 0) : 2;
    const legR = player.grounded ? (step === 2 || step === 3 ? 2 : 0) : 1;
    px(ctx, 3, 11, 3, 3 + legL, pal.armorShade);
    px(ctx, 7, 11, 3, 3 + legR, pal.armorShade);
    // Silver chestplate + gold belt
    px(ctx, 2, 5, 9, 7, "#0F172A");
    px(ctx, 3, 6, 7, 5, pal.armor);
    px(ctx, 4, 6, 3, 2, pal.armorHi);
    px(ctx, 3, 10, 7, 1, pal.accent);
    // Plumed helmet + glowing visor
    px(ctx, 3, 0, 7, 6, "#0F172A");
    px(ctx, 4, 1, 5, 4, pal.armor);
    px(ctx, 4, 1, 3, 1, pal.armorHi);
    px(ctx, 6, 3, 4, 2, "#0F172A"); // visor slit
    px(ctx, 7, 3, 2, 1, "#38BDF8"); // heroic eye glint
    // Golden plume crest
    px(ctx, 2, -2, 6, 2, pal.accent);
    // Broadsword (idle or dramatic sweeping slash!)
    if (player.attackTimer > 0) {
      px(ctx, 9, 5, 8, 2, "#FDE047");
      px(ctx, 10, 3, 6, 1, "#FFFFFF");
      px(ctx, 13, 2, 3, 6, "#FFFFFF");
    } else {
      px(ctx, 10, 6, 2, 2, pal.accent);
      px(ctx, 11, 3, 2, 6, "#E2E8F0");
      px(ctx, 11, 3, 1, 4, "#FFFFFF");
    }
  } else if (heroId === "ranger") {
    // Fluttering emerald scarf / cloak
    px(ctx, -2 - (running ? 3 : 0), 5 + capeWave, 5, 6, pal.clothShade);
    px(ctx, -1 - (running ? 2 : 0), 5 + capeWave, 4, 4, pal.armorHi);
    // Boots & tunic
    const legL = player.grounded ? (step % 2 === 0 ? 2 : 0) : 2;
    const legR = player.grounded ? (step % 2 === 1 ? 2 : 0) : 1;
    px(ctx, 3, 11, 3, 3 + legL, "#451A03");
    px(ctx, 7, 11, 3, 3 + legR, "#451A03");
    px(ctx, 2, 5, 9, 7, "#052E16");
    px(ctx, 3, 6, 7, 5, pal.armor);
    px(ctx, 4, 6, 2, 5, "#92400E"); // leather strap
    // Peaked emerald hood + face
    px(ctx, 2, 1, 9, 6, "#052E16");
    px(ctx, 3, 2, 7, 4, pal.armorHi);
    px(ctx, 5, 2, 2, 1, "#FEF08A"); // feather feather
    px(ctx, 6, 3, 4, 3, pal.skin);
    px(ctx, 8, 4, 1, 1, "#0F172A"); // eye
    // Crossbow
    if (player.attackTimer > 0) {
      px(ctx, 9, 6, 8, 3, "#78350F");
      px(ctx, 13, 4, 2, 7, "#4ADE80");
      px(ctx, 12, 7, 6, 1, "#FEF08A");
    } else {
      px(ctx, 9, 6, 5, 3, "#92400E");
      px(ctx, 12, 5, 1, 5, "#D97706");
    }
  } else {
    // Arcane Mage — pointed wizard hat, flowing indigo robe & glowing crystal staff
    px(ctx, 2 - (running ? 2 : 0), 5, 10, 9, "#1E1B4B");
    px(ctx, 3, 5, 8, 8, pal.armor);
    px(ctx, 4, 8, 6, 2, pal.accent);
    // Face + silver hair + wide-brimmed pointed hat
    px(ctx, 4, 2, 6, 4, pal.skin);
    px(ctx, 5, 2, 2, 3, pal.hair);
    px(ctx, 8, 3, 1, 1, "#38BDF8"); // glowing mage eye
    px(ctx, 2, 1, 10, 2, "#4C1D95");
    px(ctx, 4, -3, 6, 4, "#6D28D9");
    px(ctx, 6, -5, 3, 3, "#A78BFA");
    px(ctx, 5, 0, 4, 1, "#FDE047"); // gold hatband
    // Arcane crystal staff
    px(ctx, 12, 2, 2, 12, "#92400E");
    const orbGlow = player.magicCastTimer > 0 ? "#FFFFFF" : player.attackTimer > 0 ? "#38BDF8" : "#C084FC";
    px(ctx, 11, 0, 4, 3, orbGlow);
  }

  // Sweeping crescent slash arc for melee Knight!
  if (heroId === "knight" && player.attackTimer > 0) {
    const prog = 1 - player.attackTimer / 0.18;
    ctx.strokeStyle = prog < 0.5 ? "#FFFFFF" : "#FDE047";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(10, 7, 16, -1.1 + prog * 1.4, 0.9 + prog * 1.4);
    ctx.stroke();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(10, 7, 19, -1.0 + prog * 1.4, 0.8 + prog * 1.4);
    ctx.stroke();
  }

  ctx.restore();
}

// ============================================================================
// ENEMIES (16 DISTINCT PIXEL CREATURES!)
// ============================================================================
export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyState,
  camX: number,
  camY: number,
  time: number
): void {
  if (!e.alive) return;
  const sx = Math.round(e.x - camX);
  const sy = Math.round(e.y - camY);
  if (sx + e.w < -12 || sx > PIXEL_W + 12) return;

  const flash = e.flashTimer > 0 && Math.floor(time * 40) % 2 === 0;
  const outline = "#12091E";
  const f = e.facing;
  const wobble = Math.sin(e.animTime * 8);

  ctx.save();
  ctx.translate(sx + (f === -1 ? e.w : 0), sy);
  ctx.scale(f, 1);

  switch (e.kind) {
    case "slime":
    case "frost_slime": {
      const isIce = e.kind === "frost_slime";
      const body = flash ? "#FFFFFF" : isIce ? "#38BDF8" : "#4ADE80";
      const shade = isIce ? "#0284C7" : "#16A34A";
      const hi = isIce ? "#E0F2FE" : "#BBF7D0";
      const sq = e.grounded ? Math.round(Math.abs(Math.sin(e.animTime * 7)) * 2) : -2;
      const bh = Math.max(6, e.h - sq);
      const by = e.h - bh;
      // Cute gelatinous dome
      px(ctx, 1, by + 1, e.w - 2, bh - 2, outline);
      px(ctx, 0, by + 4, e.w, bh - 5, outline);
      px(ctx, 1, by + 2, e.w - 2, bh - 4, body);
      px(ctx, 2, by + 4, e.w - 4, bh - 5, shade);
      // Specular highlight dot
      px(ctx, 3, by + 2, 3, 2, hi);
      // Cute eyes
      px(ctx, 6, by + 4, 2, 2, outline);
      px(ctx, 10, by + 4, 2, 2, outline);
      if (!isIce) {
        // Little leaf sprout on top!
        px(ctx, 7, by - 3, 2, 3, "#15803D");
        px(ctx, 8, by - 3, 3, 2, "#4ADE80");
      } else {
        // Frost crystal horn
        px(ctx, 7, by - 3, 2, 3, "#E0F2FE");
      }
      break;
    }

    case "beetle": {
      const shell = flash ? "#FFFFFF" : "#B45309";
      const shellHi = "#F59E0B";
      const legOff = Math.round(wobble * 1.5);
      // 6 scuttling legs
      px(ctx, 2, e.h - 3 + legOff, 2, 3, outline);
      px(ctx, 6, e.h - 3 - legOff, 2, 3, outline);
      px(ctx, 10, e.h - 3 + legOff, 2, 3, outline);
      // Armored carapace
      px(ctx, 0, 3, e.w - 3, e.h - 5, outline);
      px(ctx, 1, 4, e.w - 5, e.h - 7, shell);
      px(ctx, 2, 4, 5, 2, shellHi);
      // Head + horn + angry eye
      px(ctx, e.w - 5, 5, 5, 5, outline);
      px(ctx, e.w - 4, 6, 3, 3, "#78350F");
      px(ctx, e.w - 3, 6, 1, 1, "#FEF08A");
      px(ctx, e.w - 1, 4, 2, 2, "#FDE047"); // horn
      break;
    }

    case "wasp": {
      // Buzzing translucent wings
      const wingY = wobble > 0 ? -4 : -2;
      px(ctx, 3, wingY, 5, 3, "rgba(240, 249, 255, 0.9)");
      px(ctx, 7, wingY - 1, 5, 3, "rgba(186, 230, 253, 0.9)");
      // Striped yellow/black abdomen
      px(ctx, 0, 4, e.w, e.h - 5, outline);
      px(ctx, 1, 5, e.w - 2, e.h - 7, flash ? "#FFFFFF" : "#FACC15");
      px(ctx, 2, 5, 2, e.h - 7, outline);
      px(ctx, 6, 5, 2, e.h - 7, outline);
      px(ctx, e.w - 4, 5, 2, 2, "#EF4444"); // glowing eye
      px(ctx, -2, 6, 2, 2, outline); // stinger
      break;
    }

    case "sentry": {
      // Wooden totem archer turret
      const telegraph = e.state === 1;
      px(ctx, 2, 2, e.w - 4, e.h - 2, outline);
      px(ctx, 3, 3, e.w - 6, e.h - 4, flash ? "#FFFFFF" : "#7C4A2A");
      px(ctx, 4, 4, e.w - 8, 2, "#B47648");
      // Glowing eye
      px(ctx, 6, 6, 4, 3, telegraph ? "#EF4444" : "#FDE047");
      // Bow barrel
      px(ctx, e.w - 4, 7, 6, 3, telegraph ? "#FCA5A5" : "#D97706");
      px(ctx, e.w, 4, 2, 9, "#FEF3C7");
      break;
    }

    case "bat": {
      // Swooping ember bat
      const wUp = wobble > 0 ? -2 : 2;
      px(ctx, 0, 4 + wUp, 5, 3, flash ? "#FFFFFF" : "#9F1239");
      px(ctx, e.w - 5, 4 + wUp, 5, 3, "#9F1239");
      px(ctx, 4, 4, e.w - 8, e.h - 4, outline);
      px(ctx, 5, 5, e.w - 10, e.h - 6, flash ? "#FFFFFF" : "#4C1D95");
      px(ctx, 6, 6, 2, 2, "#FDE047");
      px(ctx, e.w - 8, 6, 2, 2, "#FDE047");
      break;
    }

    case "skull": {
      // Floating fiery magma skull
      const bob = Math.round(Math.sin(e.animTime * 6) * 1.5);
      px(ctx, 2, bob, e.w - 4, e.h - 4, outline);
      px(ctx, 4, bob + 1, e.w - 8, e.h - 6, flash ? "#FFFFFF" : "#FED7AA");
      // Molten horns
      px(ctx, 1, bob - 3, 3, 4, "#FF5722");
      px(ctx, e.w - 4, bob - 3, 3, 4, "#FF5722");
      // Blazing eye sockets
      px(ctx, 5, bob + 4, 3, 3, "#DC2626");
      px(ctx, e.w - 8, bob + 4, 3, 3, "#DC2626");
      px(ctx, 7, bob + 8, e.w - 14, 2, outline);
      break;
    }

    case "roller": {
      // Spinning spiked volcanic boulder
      const rot = Math.floor(e.animTime * 10) % 4;
      px(ctx, 1, 1, e.w - 2, e.h - 2, outline);
      px(ctx, 2, 2, e.w - 4, e.h - 4, flash ? "#FFFFFF" : "#4C2B38");
      px(ctx, 3, 3, e.w - 6, e.h - 6, "#2A1620");
      // Glowing magma seams rotating
      px(ctx, 3 + (rot === 0 ? 0 : 2), 3 + (rot === 1 ? 0 : 2), 4, 2, "#FF6B35");
      px(ctx, 8 - (rot === 2 ? 0 : 2), 8 - (rot === 3 ? 0 : 2), 3, 2, "#FDE047");
      break;
    }

    case "imp": {
      // Cheerful/angry horned flame imp
      const hop = e.grounded ? 0 : -2;
      px(ctx, 3, hop - 2, 3, 4, "#FDE047"); // horns
      px(ctx, e.w - 6, hop - 2, 3, 4, "#FDE047");
      px(ctx, 1, hop + 1, e.w - 2, e.h - 3, outline);
      px(ctx, 2, hop + 2, e.w - 4, e.h - 5, flash ? "#FFFFFF" : "#DC2626");
      px(ctx, 5, hop + 4, 2, 2, "#FEF08A");
      px(ctx, e.w - 7, hop + 4, 2, 2, "#FEF08A");
      // Little flame in hand
      px(ctx, e.w - 2, hop + 5, 4, 4, "#FF6B35");
      px(ctx, e.w - 1, hop + 6, 2, 2, "#FFFBEB");
      break;
    }

    case "wisp": {
      // Floating glowing frost spirit + orbiting snowflake shards
      const bob = Math.round(Math.sin(e.animTime * 5) * 2);
      px(ctx, 3, bob + 2, e.w - 6, e.h - 5, outline);
      px(ctx, 4, bob + 3, e.w - 8, e.h - 7, flash ? "#FFFFFF" : "#38BDF8");
      px(ctx, 6, bob + 4, 2, 2, "#FFFFFF");
      px(ctx, e.w - 8, bob + 4, 2, 2, "#FFFFFF");
      const ang = e.animTime * 5;
      for (let k = 0; k < 3; k++) {
        const a = ang + (k * Math.PI * 2) / 3;
        px(ctx, e.w / 2 + Math.cos(a) * 10 - 1, e.h / 2 + Math.sin(a) * 6 - 1 + bob, 3, 3, "#E0F2FE");
      }
      break;
    }

    case "lancer": {
      // Armored frost guard with ice spear
      const charging = e.state === 1;
      px(ctx, 2, 2, e.w - 4, e.h - 2, outline);
      px(ctx, 3, 3, e.w - 6, e.h - 4, flash ? "#FFFFFF" : "#2563EB");
      px(ctx, 4, 1, e.w - 8, 4, "#93C5FD"); // icy helm
      px(ctx, 6, 3, 4, 2, charging ? "#FDE047" : "#E0F2FE");
      // Long frost lance
      px(ctx, e.w - 2, 6, 12, 2, "#BAE6FD");
      px(ctx, e.w + 8, 5, 4, 4, "#FFFFFF");
      break;
    }

    case "owl": {
      // Wide-winged snowy owl
      const flap = Math.sin(e.animTime * 12) > 0 ? -3 : 2;
      px(ctx, -4, 5 + flap, 8, 4, flash ? "#FFFFFF" : "#E2E8F0");
      px(ctx, e.w - 4, 5 + flap, 8, 4, "#CBD5E1");
      px(ctx, 2, 3, e.w - 4, e.h - 4, outline);
      px(ctx, 3, 4, e.w - 6, e.h - 6, flash ? "#FFFFFF" : "#F8FAFC");
      px(ctx, 4, 5, 2, 2, "#F59E0B");
      px(ctx, e.w - 6, 5, 2, 2, "#F59E0B");
      px(ctx, e.w / 2 - 1, 7, 2, 2, "#EA580C"); // beak
      break;
    }

    case "ninja": {
      // Shadow void ninja with crimson scarf & shuriken
      px(ctx, -2 - Math.round(wobble * 2), 4, 6, 3, "#E11D48"); // scarf
      px(ctx, 1, 1, e.w - 2, e.h - 2, outline);
      px(ctx, 2, 2, e.w - 4, e.h - 4, flash ? "#FFFFFF" : "#3B0764");
      px(ctx, 3, 3, e.w - 6, 3, "#581C87");
      px(ctx, 5, 4, 4, 1, "#F43F5E"); // ninja eye slit
      px(ctx, e.w - 3, 7, 4, 4, "#E2E8F0"); // shuriken
      break;
    }

    case "hex_mage": {
      // Floating hooded void cultist
      const bob = Math.round(Math.sin(e.animTime * 4) * 2);
      px(ctx, 3, bob, e.w - 6, e.h - 3, outline);
      px(ctx, 4, bob + 1, e.w - 8, e.h - 5, flash ? "#FFFFFF" : "#6B21A8");
      px(ctx, 5, bob + 3, e.w - 10, 3, "#1E1B4B");
      px(ctx, 6, bob + 4, 3, 2, "#E879F9");
      // Void staff
      px(ctx, e.w - 2, bob + 3, 2, e.h - 3, "#A16207");
      px(ctx, e.w - 3, bob + 1, 4, 4, "#F0ABFC");
      break;
    }

    case "dark_armor": {
      // Heavy shielded obsidian knight
      const shieldUp = e.state === 0;
      px(ctx, 1, 0, e.w - 2, e.h, outline);
      px(ctx, 2, 1, e.w - 4, e.h - 2, flash ? "#FFFFFF" : "#334155");
      px(ctx, 4, 1, e.w - 8, 4, "#64748B"); // horned helm
      px(ctx, 5, 3, e.w - 10, 2, "#EF4444"); // glowing visor
      if (shieldUp) {
        px(ctx, e.w - 4, 3, 6, e.h - 4, "#0F172A");
        px(ctx, e.w - 3, 4, 4, e.h - 6, "#94A3B8");
      } else {
        // Sword swing / charge mode
        px(ctx, e.w - 2, 4, 8, 3, "#E2E8F0");
      }
      break;
    }

    case "sentinel_eye": {
      // Floating arcane eye with laser telegraph!
      const charge = e.state === 1;
      const bob = Math.round(Math.sin(e.animTime * 4) * 2);
      px(ctx, 2, bob + 1, e.w - 4, e.h - 2, outline);
      px(ctx, 3, bob + 2, e.w - 6, e.h - 4, flash ? "#FFFFFF" : "#E2E8F0");
      // Bloodshot iris
      const iris = charge ? "#EF4444" : "#9333EA";
      px(ctx, e.w / 2 - 3, bob + 3, 6, 5, iris);
      px(ctx, e.w / 2 - 1, bob + 4, 2, 3, "#0F172A");
      if (charge) {
        // Dotted laser sightline!
        for (let lx = e.w + 2; lx < 96; lx += 6) {
          px(ctx, lx, bob + 6, 4, 1, "#EF4444");
        }
      }
      break;
    }
  }

  ctx.restore();
}

// ============================================================================
// 4 EPIC MULTI-PART BOSS SPRITES
// ============================================================================
export function drawBoss(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  camX: number,
  camY: number,
  time: number
): void {
  // Draw boss floor hazards (e.g., Inferno fire pillars or Frost icicle shadows!)
  for (const hz of boss.hazards) {
    const hx = Math.round(hz.x - camX);
    const hy = Math.round(hz.y - camY);
    if (!hz.triggered) {
      const blink = Math.floor(time * 22) % 2 === 0;
      px(ctx, hx - hz.radius, hy - 3, hz.radius * 2, 4, blink ? "#EF4444" : "#FACC15");
      drawPixelTextCentered(ctx, "!", hx, hy - 12, "#FDE047", 1, "#000");
    } else if (hz.activeTimer > 0) {
      // Erupting pixel pillar / icicle!
      if (boss.kind === "inferno") {
        px(ctx, hx - 7, hy - 58, 14, 58, "#FF5722");
        px(ctx, hx - 4, hy - 52, 8, 52, "#FDE047");
        px(ctx, hx - 2, hy - 46, 4, 46, "#FFFFFF");
      } else if (boss.kind === "wyrm") {
        px(ctx, hx - 6, hy - 54, 12, 54, "#7DD3FC");
        px(ctx, hx - 3, hy - 52, 6, 50, "#E0F2FE");
      } else {
        px(ctx, hx - 8, hy - 28, 16, 28, "#A855F7");
        px(ctx, hx - 4, hy - 24, 8, 24, "#F5D0FE");
      }
    }
  }

  if (boss.defeated && Math.floor(time * 20) % 2 === 0) return;

  const flash = boss.flashTimer > 0 && Math.floor(time * 38) % 2 === 0;
  const outline = "#0C0716";

  // --- BOSS 3: GLACIER WYRM (Articulated Ice Dragon!) ---
  if (boss.kind === "wyrm" && boss.segments) {
    for (let i = boss.segments.length - 1; i >= 0; i--) {
      const seg = boss.segments[i];
      const isHead = i === 0;
      const size = isHead ? 22 : Math.max(11, 18 - i);
      const sx = Math.round(seg.x - camX - size / 2);
      const sy = Math.round(seg.y - camY - size / 2);
      px(ctx, sx, sy, size, size, outline);
      px(ctx, sx + 2, sy + 2, size - 4, size - 4, flash ? "#FFFFFF" : boss.phase === 2 ? "#0284C7" : "#38BDF8");
      px(ctx, sx + 3, sy + 3, size - 6, 4, "#E0F2FE");
      // Ice crystal dorsal fin
      px(ctx, sx + size / 2 - 2, sy - 4, 4, 5, "#BAE6FD");
      if (isHead) {
        px(ctx, sx + (boss.facing === 1 ? 13 : 4), sy + 6, 4, 3, boss.state === "telegraph" ? "#FDE047" : "#EF4444");
        // Horns
        px(ctx, sx + 2, sy - 5, 3, 5, "#FFFFFF");
        px(ctx, sx + size - 5, sy - 5, 3, 5, "#FFFFFF");
      }
    }
    return;
  }

  const sx = Math.round(boss.x - camX);
  const sy = Math.round(boss.y - camY);
  const f = boss.facing;
  const bob = Math.round(Math.sin(boss.animTime * 4) * 1.5);
  const telegraph = boss.state === "telegraph";

  ctx.save();
  ctx.translate(sx + (f === -1 ? boss.w : 0), sy);
  ctx.scale(f, 1);

  if (boss.kind === "golem") {
    // GROVE COLOSSUS — Ancient Moss Golem
    const armLift = telegraph ? -10 : boss.state === "attack" ? 6 : 0;
    const W = boss.w;
    const H = boss.h;
    // Legs
    px(ctx, 5, H - 11, 11, 11, outline);
    px(ctx, W - 16, H - 11, 11, 11, outline);
    px(ctx, 7, H - 10, 7, 9, "#57534E");
    px(ctx, W - 14, H - 10, 7, 9, "#57534E");
    // Massive stone torso
    px(ctx, 4, 10 + bob, W - 8, H - 19, outline);
    px(ctx, 6, 12 + bob, W - 12, H - 23, flash ? "#FFFFFF" : "#78716C");
    // Moss & leafy crown
    px(ctx, 8, 10 + bob, W - 16, 5, "#22C55E");
    px(ctx, 11, 6 + bob, 6, 5, "#4ADE80");
    px(ctx, W - 17, 7 + bob, 6, 4, "#16A34A");
    // Glowing emerald core in chest!
    const coreColor = telegraph ? "#FDE047" : "#34D399";
    px(ctx, W / 2 - 5, 18 + bob, 10, 10, outline);
    px(ctx, W / 2 - 4, 19 + bob, 8, 8, coreColor);
    px(ctx, W / 2 - 2, 21 + bob, 4, 4, "#FFFFFF");
    // Head + glowing eyes
    px(ctx, W / 2 - 8, 0 + bob, 16, 12, outline);
    px(ctx, W / 2 - 6, 2 + bob, 12, 9, flash ? "#FFFFFF" : "#A8A29E");
    px(ctx, W / 2 - 4, 5 + bob, 3, 2, telegraph ? "#EF4444" : "#4ADE80");
    px(ctx, W / 2 + 2, 5 + bob, 3, 2, telegraph ? "#EF4444" : "#4ADE80");
    // Huge articulated stone fists!
    px(ctx, -2, 14 + armLift + bob, 11, 16, outline);
    px(ctx, 0, 16 + armLift + bob, 8, 12, flash ? "#FFFFFF" : "#6B6560");
    px(ctx, W - 9, 14 + armLift + bob, 11, 16, outline);
    px(ctx, W - 8, 16 + armLift + bob, 8, 12, "#6B6560");
    px(ctx, 1, 15 + armLift + bob, 6, 3, "#22C55E");
    px(ctx, W - 7, 15 + armLift + bob, 6, 3, "#22C55E");
  } else if (boss.kind === "inferno") {
    // INFERNO TITAN — Volcanic Flame Knight
    const W = boss.w;
    const H = boss.h;
    const swordAngle = telegraph ? -10 : 0;
    // Blazing magma cape
    px(ctx, -4, 6 + bob, 10, H - 10, "#DC2626");
    px(ctx, -6, 10 + bob, 8, H - 14, "#FF6B35");
    // Armored magma body
    px(ctx, 4, 10 + bob, W - 8, H - 10, outline);
    px(ctx, 6, 12 + bob, W - 12, H - 14, flash ? "#FFFFFF" : boss.phase === 2 ? "#991B1B" : "#3F242C");
    // Glowing lava cracks on chest
    px(ctx, 10, 16 + bob, W - 20, 2, "#FF6B35");
    px(ctx, W / 2 - 2, 14 + bob, 4, 12, "#FDE047");
    // Horned helm
    px(ctx, 6, 0 + bob, W - 12, 13, outline);
    px(ctx, 8, 2 + bob, W - 16, 10, flash ? "#FFFFFF" : "#5C2A32");
    px(ctx, 4, -5 + bob, 4, 7, "#FDE047"); // horns
    px(ctx, W - 8, -5 + bob, 4, 7, "#FDE047");
    px(ctx, 10, 5 + bob, W - 20, 3, telegraph ? "#FFFFFF" : "#FF6B35");
    // Blazing Greatsword
    px(ctx, W - 4, 12 + swordAngle + bob, 18, 4, "#FF5722");
    px(ctx, W - 2, 13 + swordAngle + bob, 16, 2, "#FDE047");
    px(ctx, W - 6, 10 + swordAngle + bob, 3, 8, "#78350F");
  } else if (boss.kind === "malakor") {
    // MALAKOR, THE VOID EMPEROR — 2-Phase Final Boss!
    const W = boss.w;
    const H = boss.h;
    const p2 = boss.phase === 2;
    const cloakWave = Math.round(Math.sin(time * 10) * 3);
    // Billowing shadow cloak
    px(ctx, -6, 4 + cloakWave, W + 10, H + 4, outline);
    px(ctx, -4, 6 + cloakWave, W + 6, H, flash ? "#FFFFFF" : p2 ? "#581C87" : "#2E1065");
    // Floating jagged robes
    px(ctx, 4, 8 + bob, W - 8, H - 10, flash ? "#FFFFFF" : p2 ? "#7E22CE" : "#3B0764");
    // Glowing rune armor
    px(ctx, 8, 12 + bob, W - 16, 10, p2 ? "#D946EF" : "#A855F7");
    px(ctx, W / 2 - 3, 14 + bob, 6, 6, "#FFFFFF");
    // Spiked Void Crown & Mask
    px(ctx, 6, 0 + bob, W - 12, 12, outline);
    px(ctx, 8, 2 + bob, W - 16, 9, flash ? "#FFFFFF" : "#1E1B4B");
    // Crown spikes
    px(ctx, 6, -6 + bob, 3, 7, "#FACC15");
    px(ctx, W / 2 - 1, -8 + bob, 3, 9, "#E879F9");
    px(ctx, W - 9, -6 + bob, 3, 7, "#FACC15");
    // Glowing crimson/violet eyes
    px(ctx, 10, 5 + bob, 4, 2, telegraph ? "#FFFFFF" : "#F43F5E");
    px(ctx, W - 14, 5 + bob, 4, 2, telegraph ? "#FFFFFF" : "#F43F5E");
    // Void Runeblade
    px(ctx, W - 4, 10 + bob, 18, 4, p2 ? "#F43F5E" : "#C084FC");
    px(ctx, W - 2, 11 + bob, 16, 2, "#FFFFFF");
    // Phase 2 orbiting void blades!
    if (p2) {
      const ang = time * 4;
      for (let k = 0; k < 4; k++) {
        const a = ang + (k * Math.PI) / 2;
        const bx = W / 2 + Math.cos(a) * 28;
        const by = H / 2 + Math.sin(a) * 22;
        px(ctx, bx - 2, by - 2, 5, 5, "#F43F5E");
        px(ctx, bx - 1, by - 1, 3, 3, "#FFFFFF");
      }
    }
  }

  // Telegraph warning exclamation above boss head!
  if (telegraph) {
    const pulse = Math.floor(time * 14) % 2 === 0 ? "#FDE047" : "#EF4444";
    drawPixelTextCentered(ctx, "!", boss.w / 2, -14, pulse, 2, "#000");
  }

  ctx.restore();
}

// ============================================================================
// PICKUPS, PROJECTILES, PARTICLES & FLOATING POPUPS
// ============================================================================
export function drawPickups(
  ctx: CanvasRenderingContext2D,
  pickups: PickupEntity[],
  camX: number,
  camY: number,
  time: number
): void {
  for (const p of pickups) {
    const sx = Math.round(p.x - camX);
    const sy = Math.round(p.y - camY);
    if (sx < -16 || sx > PIXEL_W + 16) continue;
    const bob = p.grounded ? 0 : Math.round(Math.sin(time * 6 + p.bobPhase) * 1.5);

    if (p.kind === "coin") {
      const frame = Math.floor(time * 8 + p.bobPhase) % 3;
      if (p.value >= 50) {
        // Gem coin!
        px(ctx, sx + 1, sy + bob, 6, 8, "#0C4A6E");
        px(ctx, sx + 2, sy + 1 + bob, 4, 6, "#38BDF8");
        px(ctx, sx + 3, sy + 2 + bob, 2, 2, "#FFFFFF");
      } else {
        drawPixelCoinIcon(ctx, sx, sy + bob, frame);
      }
    } else if (p.kind === "heart") {
      drawPixelHeart(ctx, sx, sy + bob, "full");
    } else if (p.kind === "mana") {
      px(ctx, sx + 1, sy + bob, 6, 8, "#1E1B4B");
      px(ctx, sx + 2, sy + 1 + bob, 4, 6, "#38BDF8");
      px(ctx, sx + 3, sy + 2 + bob, 2, 3, "#E0F2FE");
    } else if (p.kind === "relic") {
      // Radiant Sacred Relic Shard!
      ctx.fillStyle = "rgba(232, 121, 249, 0.28)";
      ctx.fillRect(sx - 3, sy - 3 + bob, 14, 14);
      drawPixelRelicIcon(ctx, sx + 1, sy + bob, true, time);
      if (Math.sin(time * 8 + p.bobPhase) > 0.4) {
        px(ctx, sx - 2, sy + 3 + bob, 2, 2, "#FFFFFF");
        px(ctx, sx + 8, sy + 2 + bob, 2, 2, "#FDE047");
      }
    }
  }
}

export function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: Projectile[],
  camX: number,
  camY: number,
  time: number
): void {
  for (const p of projectiles) {
    const sx = Math.round(p.x - camX);
    const sy = Math.round(p.y - camY);
    if (sx < -20 || sx > PIXEL_W + 20) continue;
    if (p.kind === "comet") {
      // Blazing Nova Comet with fiery pixel trail
      const dir = p.vx >= 0 ? -1 : 1;
      px(ctx, sx + dir * 8, sy + 1, 8, p.h - 2, "#F97316");
      px(ctx, sx + dir * 4, sy, 5, p.h, "#FDE047");
      px(ctx, sx, sy, p.w, p.h, "#FFFFFF");
    } else if (p.kind === "solar_wave") {
      px(ctx, sx, sy, p.w, p.h, "#F59E0B");
      px(ctx, sx + 2, sy + 1, p.w - 4, p.h - 2, "#FEF08A");
      px(ctx, sx + 3, sy + 2, p.w - 6, p.h - 4, "#FFFFFF");
    } else if (p.kind === "magic_orb" || p.kind === "void_orb") {
      px(ctx, sx - 1, sy - 1, p.w + 2, p.h + 2, p.accent);
      px(ctx, sx, sy, p.w, p.h, p.color);
      px(ctx, sx + 2, sy + 2, Math.max(2, p.w - 4), Math.max(2, p.h - 4), "#FFFFFF");
    } else if (p.kind === "shuriken") {
      const s = Math.floor(time * 28) % 2;
      px(ctx, sx, sy + 2, p.w, p.h - 4, "#E2E8F0");
      px(ctx, sx + 2, sy, p.w - 4, p.h, s === 0 ? "#F43F5E" : "#FFFFFF");
    } else if (p.kind === "frost") {
      px(ctx, sx, sy, p.w, p.h, "#38BDF8");
      px(ctx, sx + 1, sy + 1, Math.max(2, p.w - 2), Math.max(2, p.h - 2), "#FFFFFF");
    } else {
      px(ctx, sx, sy, p.w, p.h, p.color);
      px(ctx, sx + (p.vx >= 0 ? p.w - 3 : 0), sy + 1, 3, Math.max(1, p.h - 2), "#FFFFFF");
    }
  }
}

export function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  camX: number,
  camY: number
): void {
  for (const pt of particles) {
    const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.globalAlpha = alpha;
    const sx = Math.round(pt.x - camX);
    const sy = Math.round(pt.y - camY);
    px(ctx, sx, sy, pt.size, pt.size, pt.color);
  }
  ctx.globalAlpha = 1;
}

export function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingText[],
  camX: number,
  camY: number
): void {
  for (const t of texts) {
    const alpha = Math.max(0, Math.min(1, t.life / t.maxLife));
    ctx.globalAlpha = alpha;
    drawPixelText(ctx, t.text, Math.round(t.x - camX), Math.round(t.y - camY), t.color, t.scale, "#090514");
  }
  ctx.globalAlpha = 1;
}

// ============================================================================
// CRISP 16-BIT PIXEL HUD, BOSS BAR & STAGE BANNER
// ============================================================================
export function drawPixelHud(
  ctx: CanvasRenderingContext2D,
  opts: {
    hp: number;
    maxHp: number;
    mana: number;
    maxMana: number;
    shield: boolean;
    score: number;
    gold: number;
    combo: number;
    relicsFound: number;
    stageName: string;
    progress: number;
    boss: BossState | null;
    banner: StageBanner | null;
    heroClass: HeroClassId;
    time: number;
    interactHint: string | null;
  }
): void {
  // Top dark translucent pixel bar for crystal-clear retro legibility
  ctx.fillStyle = "rgba(10, 8, 22, 0.72)";
  ctx.fillRect(0, 0, PIXEL_W, 22);
  px(ctx, 0, 22, PIXEL_W, 1, "rgba(255,255,255,0.18)");

  // 1. Hearts (top-left)
  const showShield = opts.shield;
  let hx = 6;
  if (showShield) {
    px(ctx, hx, 6, 7, 8, "#0EA5E9");
    px(ctx, hx + 1, 7, 5, 6, "#BAE6FD");
    hx += 10;
  }
  for (let i = 0; i < opts.maxHp; i++) {
    const state = opts.hp >= i + 1 ? "full" : opts.hp > i + 0.1 ? "half" : "empty";
    drawPixelHeart(ctx, hx + i * 10, 5, state);
  }

  // 2. Compact Mana Bar right under hearts
  const barX = 6;
  const barY = 16;
  const barW = Math.max(36, opts.maxHp * 10 - 2);
  const manaPct = Math.max(0, Math.min(1, opts.mana / Math.max(1, opts.maxMana)));
  px(ctx, barX, barY, barW, 4, "#0F172A");
  px(ctx, barX + 1, barY + 1, Math.max(0, Math.round((barW - 2) * manaPct)), 2, manaPct >= 0.32 ? "#38BDF8" : "#0284C7");

  // 3. Stage Name + Relic Shards (top-center)
  drawPixelTextCentered(ctx, opts.stageName, PIXEL_W / 2, 3, "#F8FAFC", 1, "#000");
  // 3 Relic diamond icons under stage name
  const rxStart = PIXEL_W / 2 - 14;
  for (let i = 0; i < 3; i++) {
    drawPixelRelicIcon(ctx, rxStart + i * 11, 13, i < opts.relicsFound, opts.time);
  }

  // 4. Score & Gold (top-right)
  const scoreStr = `${opts.score.toString().padStart(6, "0")}`;
  const scoreW = scoreStr.length * 6;
  drawPixelText(ctx, scoreStr, PIXEL_W - scoreW - 6, 3, "#FEF08A", 1, "#000");

  const goldStr = `${opts.gold}`;
  const goldW = goldStr.length * 6;
  drawPixelCoinIcon(ctx, PIXEL_W - goldW - 17, 12, Math.floor(opts.time * 4) % 3);
  drawPixelText(ctx, goldStr, PIXEL_W - goldW - 6, 13, "#FDE047", 1, "#000");

  // 5. Combo indicator (when >= 2)
  if (opts.combo >= 2) {
    const pulse = Math.floor(opts.time * 12) % 2 === 0 ? "#FDE047" : "#FB923C";
    drawPixelText(ctx, `${opts.combo}X COMBO!`, 6, 26, pulse, 1, "#000");
  }

  // 6. Mini progress bar along bottom edge (when not in boss arena)
  if (!opts.boss) {
    px(ctx, 0, PIXEL_H - 2, PIXEL_W, 2, "rgba(255,255,255,0.12)");
    const progW = Math.round(PIXEL_W * Math.max(0.02, Math.min(1, opts.progress)));
    px(ctx, 0, PIXEL_H - 2, progW, 2, "#F59E0B");
  }

  // 7. Dramatic Boss HP Bar (bottom center!)
  if (opts.boss && !opts.boss.defeated) {
    const bw = 232;
    const bx = Math.round((PIXEL_W - bw) / 2);
    const by = PIXEL_H - 22;
    const hpPct = Math.max(0, opts.boss.hp / opts.boss.maxHp);

    px(ctx, bx - 2, by - 10, bw + 4, 22, "rgba(10, 6, 20, 0.85)");
    drawPixelTextCentered(ctx, opts.boss.name, PIXEL_W / 2, by - 8, "#FDE047", 1, "#000");
    px(ctx, bx, by + 1, bw, 7, "#1E1B4B");
    px(ctx, bx + 1, by + 2, Math.round((bw - 2) * hpPct), 5, opts.boss.phase === 2 ? "#EF4444" : "#D946EF");
    px(ctx, bx + 1, by + 2, Math.round((bw - 2) * hpPct), 2, "#F5D0FE");
  }

  // 8. Contextual interact / sign hint
  if (opts.interactHint) {
    const hw = opts.interactHint.length * 6 + 10;
    const hxBox = Math.round((PIXEL_W - hw) / 2);
    px(ctx, hxBox, PIXEL_H - 40, hw, 13, "rgba(10, 8, 22, 0.88)");
    px(ctx, hxBox, PIXEL_H - 40, hw, 1, "#FDE047");
    drawPixelTextCentered(ctx, opts.interactHint, PIXEL_W / 2, PIXEL_H - 37, "#FEF08A", 1, null);
  }

  // 9. Stage / Boss Intro Retro Banner
  if (opts.banner && opts.banner.timer > 0) {
    const t = opts.banner.timer;
    const maxT = opts.banner.maxTimer;
    const alpha = t > maxT - 0.25 ? (maxT - t) / 0.25 : t < 0.3 ? t / 0.3 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const bannerY = opts.banner.isBoss ? 84 : 72;
    const bg = opts.banner.isBoss ? "rgba(127, 29, 29, 0.92)" : "rgba(15, 12, 34, 0.88)";
    const border = opts.banner.isBoss ? "#EF4444" : "#FACC15";
    ctx.fillStyle = bg;
    ctx.fillRect(0, bannerY, PIXEL_W, 46);
    px(ctx, 0, bannerY, PIXEL_W, 2, border);
    px(ctx, 0, bannerY + 44, PIXEL_W, 2, border);
    const titleScale = opts.banner.title.length <= 16 ? 2 : 1;
    const titleColor = opts.banner.isBoss ? "#FDE047" : "#FFFFFF";
    drawPixelTextCentered(
      ctx,
      opts.banner.title,
      PIXEL_W / 2,
      bannerY + (titleScale === 2 ? 10 : 13),
      titleColor,
      titleScale,
      "#000"
    );
    drawPixelTextCentered(ctx, opts.banner.subtitle, PIXEL_W / 2, bannerY + 31, "#E2E8F0", 1, "#000");
    ctx.restore();
  }
}
