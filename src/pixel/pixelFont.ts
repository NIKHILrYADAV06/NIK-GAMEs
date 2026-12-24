// Authentic 5x7 bitmap pixel font & crisp pixel-art UI icons for canvas rendering.

const FONT_5X7: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["10010", "10010", "10010", "11111", "00010", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00010", "00100", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "00100", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "'": ["00100", "00100", "00000", "00000", "00000", "00000", "00000"],
  "×": ["00000", "10001", "01010", "00100", "01010", "10001", "00000"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  "→": ["00000", "00100", "00010", "11111", "00010", "00100", "00000"],
  "←": ["00000", "00100", "01000", "11111", "01000", "00100", "00000"],
  "↑": ["00100", "01110", "10101", "00100", "00100", "00100", "00000"],
  "↓": ["00100", "00100", "00100", "10101", "01110", "00100", "00000"],
  "★": ["00100", "00100", "11111", "01110", "01110", "01010", "10001"],
  "♥": ["01010", "11111", "11111", "11111", "01110", "00100", "00000"],
};

export function measurePixelText(text: string, scale = 1): number {
  if (!text) return 0;
  return (text.length * 6 - 1) * scale;
}

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color = "#FFFFFF",
  scale = 1,
  shadowColor: string | null = "#0A0814"
): void {
  const str = text.toUpperCase();
  const sx = Math.round(x);
  const sy = Math.round(y);

  if (shadowColor) {
    drawPixelTextRaw(ctx, str, sx + scale, sy + scale, shadowColor, scale);
  }
  drawPixelTextRaw(ctx, str, sx, sy, color, scale);
}

function drawPixelTextRaw(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  color: string,
  scale: number
): void {
  ctx.fillStyle = color;
  let cursorX = x;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const glyph = FONT_5X7[ch] ?? FONT_5X7["?"];
    for (let row = 0; row < 7; row++) {
      const line = glyph[row];
      for (let col = 0; col < 5; col++) {
        if (line[col] === "1") {
          ctx.fillRect(cursorX + col * scale, y + row * scale, scale, scale);
        }
      }
    }
    cursorX += 6 * scale;
  }
}

export function drawPixelTextCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  color = "#FFFFFF",
  scale = 1,
  shadowColor: string | null = "#0A0814"
): void {
  const w = measurePixelText(text, scale);
  drawPixelText(ctx, text, Math.round(centerX - w / 2), y, color, scale, shadowColor);
}

/** Draw a crisp 9x8 retro pixel heart (full, half, or empty). */
export function drawPixelHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  state: "full" | "half" | "empty"
): void {
  const px = Math.round(x);
  const py = Math.round(y);
  const outline = "#180B1E";
  const red = "#EF4444";
  const redDark = "#B91C1C";
  const shine = "#FCA5A5";
  const empty = "#33223E";
  const emptyHi = "#4E3760";

  // Outer crisp pixel shape (9x8)
  const mask = [
    "011000110",
    "111101111",
    "111111111",
    "111111111",
    "011111110",
    "001111100",
    "000111000",
    "000010000",
  ];
  for (let r = 0; r < mask.length; r++) {
    for (let c = 0; c < 9; c++) {
      if (mask[r][c] !== "1") continue;
      const isEdge =
        r === 0 ||
        r === 6 ||
        r === 7 ||
        c === 0 ||
        c === 8 ||
        mask[r - 1]?.[c] !== "1" ||
        mask[r + 1]?.[c] !== "1" ||
        mask[r]?.[c - 1] !== "1" ||
        mask[r]?.[c + 1] !== "1";
      if (isEdge) {
        ctx.fillStyle = outline;
      } else if (state === "empty" || (state === "half" && c >= 4)) {
        ctx.fillStyle = r <= 2 ? emptyHi : empty;
      } else if (r === 1 && c <= 2) {
        ctx.fillStyle = shine;
      } else if (r >= 4) {
        ctx.fillStyle = redDark;
      } else {
        ctx.fillStyle = red;
      }
      ctx.fillRect(px + c, py + r, 1, 1);
    }
  }
}

/** Draw a crisp 7x7 rotating pixel coin icon. */
export function drawPixelCoinIcon(ctx: CanvasRenderingContext2D, x: number, y: number, frame = 0): void {
  const px = Math.round(x);
  const py = Math.round(y);
  ctx.fillStyle = "#78350F";
  ctx.fillRect(px + 1, py, 5, 7);
  ctx.fillRect(px, py + 1, 7, 5);
  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(px + 1, py + 1, 5, 5);
  ctx.fillStyle = "#FDE047";
  const width = frame === 1 ? 3 : 5;
  const off = frame === 1 ? 1 : 0;
  ctx.fillRect(px + 1 + off, py + 1, width, 2);
  ctx.fillStyle = "#FFFBEB";
  ctx.fillRect(px + 2, py + 2, 1, 2);
}

/** Draw a crisp 7x8 glowing diamond relic icon. */
export function drawPixelRelicIcon(ctx: CanvasRenderingContext2D, x: number, y: number, active: boolean, time = 0): void {
  const px = Math.round(x);
  const py = Math.round(y);
  const glow = active && Math.sin(time * 8) > 0.3;
  ctx.fillStyle = "#180B28";
  ctx.fillRect(px + 2, py, 3, 8);
  ctx.fillRect(px + 1, py + 1, 5, 6);
  ctx.fillRect(px, py + 3, 7, 2);
  if (!active) {
    ctx.fillStyle = "#3B2854";
    ctx.fillRect(px + 2, py + 1, 3, 6);
    return;
  }
  ctx.fillStyle = "#C084FC";
  ctx.fillRect(px + 2, py + 1, 3, 6);
  ctx.fillRect(px + 1, py + 3, 5, 2);
  ctx.fillStyle = glow ? "#FFFFFF" : "#F0ABFC";
  ctx.fillRect(px + 3, py + 2, 1, 3);
  ctx.fillRect(px + 2, py + 3, 2, 1);
}
