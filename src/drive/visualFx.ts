import * as THREE from "three";

/**
 * Shared procedural visual assets for the 3D renderers:
 * - HDRI-style equirect environment maps (painted sky + sun + studio strips)
 * - soft radial blob/contact-shadow and neon-glow falloff textures
 * - procedural noise normal maps (asphalt surface detail)
 * - tire tread bump texture
 * Singletons are safe to reuse; normal-map textures are created per caller so
 * each surface can set its own repeat.
 */

function radialTexture(
  size: number,
  stops: Array<[number, string]>
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let blobShadowTex: THREE.CanvasTexture | null = null;

/** Soft elliptical contact shadow (black core fading to transparent). */
export function getBlobShadowTexture(): THREE.CanvasTexture {
  if (!blobShadowTex) {
    blobShadowTex = radialTexture(128, [
      [0, "rgba(0,0,0,0.62)"],
      [0.55, "rgba(0,0,0,0.32)"],
      [1, "rgba(0,0,0,0)"],
    ]);
  }
  blobShadowTex.userData.keep = true; // shared: dispose traversals must skip it
  return blobShadowTex;
}

let radialGlowTex: THREE.CanvasTexture | null = null;

/** White radial falloff — tint with the material color for neon underglow. */
export function getRadialGlowTexture(): THREE.CanvasTexture {
  if (!radialGlowTex) {
    radialGlowTex = radialTexture(128, [
      [0, "rgba(255,255,255,0.95)"],
      [0.4, "rgba(255,255,255,0.42)"],
      [1, "rgba(255,255,255,0)"],
    ]);
  }
  radialGlowTex.userData.keep = true;
  return radialGlowTex;
}

export interface EnvironmentPalette {
  skyTop: string;
  skyMid: string;
  horizon: string;
  sunColor: string;
  sunGlow: string;
  ground: string;
}

/**
 * Paints a 2:1 equirectangular "HDRI" (gradient sky, glowing sun, soft cloud
 * bands, studio light strips, dark ground) for PMREM environment lighting.
 * Feed the result to `pmrem.fromEquirectangular(tex)`.
 */
export function createEnvironmentTexture(palette: EnvironmentPalette): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(0.36, palette.skyMid);
  sky.addColorStop(0.5, palette.horizon);
  sky.addColorStop(0.58, palette.ground);
  sky.addColorStop(1, palette.ground);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft horizontal cloud bands
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  for (let i = 0; i < 26; i++) {
    const y = h * (0.18 + ((i * 37) % 26) / 100);
    const len = 120 + ((i * 91) % 260);
    const x = (i * 167) % w;
    ctx.beginPath();
    ctx.ellipse(x, y, len, 5 + (i % 4) * 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sun glow + disc near the horizon
  const sx = w * 0.68;
  const sy = h * 0.485;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
  halo.addColorStop(0, palette.sunGlow);
  halo.addColorStop(0.35, palette.sunGlow + "66");
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sx, sy, 150, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.sunColor;
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.arc(sx, sy, 15, 0, Math.PI * 2);
  ctx.fill();

  // Bright studio softbox strips (give paint long, elegant reflections)
  for (const fx of [0.14, 0.86]) {
    const bx = w * fx;
    const bxGrad = ctx.createRadialGradient(bx, h * 0.34, 4, bx, h * 0.34, 120);
    bxGrad.addColorStop(0, "rgba(255,255,255,0.55)");
    bxGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.save();
    ctx.translate(bx, h * 0.34);
    ctx.scale(0.35, 1);
    ctx.translate(-bx, -h * 0.34);
    ctx.fillStyle = bxGrad;
    ctx.beginPath();
    ctx.arc(bx, h * 0.34, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural tangent-space normal map from smoothed value noise (Sobel).
 * Creates a fresh texture per call so callers can set repeat independently.
 */
export function createNoiseNormalTexture(size = 256, strength = 2.2): THREE.CanvasTexture {
  // 1) Random value-noise heightfield
  const cells = 32;
  const small = document.createElement("canvas");
  small.width = cells;
  small.height = cells;
  const sctx = small.getContext("2d")!;
  const img = sctx.createImageData(cells, cells);
  let seed = 987654321;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < cells * cells; i++) {
    const v = Math.floor(rand() * 255);
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  sctx.putImageData(img, 0, 0);

  // 2) Upscale with smoothing (bilinear blur), drawn twice for softness
  const heightCanvas = document.createElement("canvas");
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hctx = heightCanvas.getContext("2d")!;
  hctx.imageSmoothingEnabled = true;
  hctx.drawImage(small, 0, 0, size, size);
  hctx.globalAlpha = 0.5;
  hctx.drawImage(heightCanvas, -2, -2, size, size);
  hctx.globalAlpha = 1;

  // 3) Sobel gradient -> normal (wrap edges so the texture tiles)
  const src = hctx.getImageData(0, 0, size, size).data;
  const out = hctx.createImageData(size, size);
  const heightAt = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return src[(wy * size + wx) * 4] / 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (heightAt(x + 1, y) - heightAt(x - 1, y)) * strength;
      const dy = (heightAt(x, y + 1) - heightAt(x, y - 1)) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * size + x) * 4;
      out.data[i] = (-dx * invLen * 0.5 + 0.5) * 255;
      out.data[i + 1] = (dy * invLen * 0.5 + 0.5) * 255;
      out.data[i + 2] = (invLen * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  hctx.putImageData(out, 0, 0);

  const tex = new THREE.CanvasTexture(heightCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

let treadTex: THREE.CanvasTexture | null = null;

/** Diagonal tread blocks used as a bump map on tires. */
export function getTreadBumpTexture(): THREE.CanvasTexture {
  if (treadTex) return treadTex;
  const w = 128;
  const h = 64;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#8a8a8a";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-0.45);
  ctx.fillStyle = "#4a4a4a";
  for (let x = -w; x < w; x += 18) ctx.fillRect(x, -h, 8, h * 2);
  ctx.fillStyle = "#b5b5b5";
  for (let x = -w; x < w; x += 18) ctx.fillRect(x + 8, -h, 2, h * 2);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 1);
  tex.userData.keep = true; // shared: dispose traversals must skip it
  treadTex = tex;
  return tex;
}
