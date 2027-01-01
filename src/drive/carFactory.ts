import * as THREE from "three";
import { clone as cloneModel } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { CarLivery } from "./types";
import { getBlobShadowTexture, getRadialGlowTexture, getTreadBumpTexture } from "./visualFx";
import { getCarTemplate, type CarModelKind, type PreparedCarModel } from "./carModel";

/**
 * Car factory — one `buildDriveCar` serves player, AI and remote peers.
 *
 * Primary path: real GLB models (public/models, CC-BY-4.0) cloned from the
 * templates in carModel.ts, re-skinned per livery (two-tone paint, rims,
 * underglow, wing pack, exhaust flames, name badge).
 * Fallback: the original procedural GT car (extruded profile, glass canopy,
 * spoked wheels) used while a model is loading or if it fails to load.
 */

interface Silhouette {
  length: number;
  width: number;
  noseY: number;
  hoodY: number;
  deckY: number;
  roofY: number;
}

const SILHOUETTES: Silhouette[] = [
  // 0 — sleek GT coupe
  { length: 4.6, width: 1.9, noseY: 0.42, hoodY: 0.62, deckY: 0.8, roofY: 1.04 },
  // 1 — low hypercar, longer and wider
  { length: 4.85, width: 2.02, noseY: 0.34, hoodY: 0.52, deckY: 0.76, roofY: 0.94 },
  // 2 — classic muscle proportions, upright nose
  { length: 4.7, width: 1.96, noseY: 0.52, hoodY: 0.74, deckY: 0.84, roofY: 1.06 },
];

export interface DriveCarBuild {
  group: THREE.Group;
  /** Inner chassis group — DriveGame applies spring-suspension offsets here. */
  body: THREE.Group;
  steerPivots: THREE.Group[];
  spinners: THREE.Object3D[];
  flames: THREE.Mesh[];
  flameMats: THREE.MeshBasicMaterial[];
  bodyMat: THREE.MeshPhysicalMaterial;
  shadeMat: THREE.MeshStandardMaterial;
  stripeMat: THREE.MeshBasicMaterial;
  accentMat: THREE.MeshStandardMaterial;
  wingMat: THREE.MeshStandardMaterial;
  glowMat: THREE.MeshBasicMaterial;
  tailMat: THREE.MeshBasicMaterial;
  rimMat: THREE.MeshStandardMaterial;
  stripeGroups: THREE.Group[]; // [twin, center, offset]
  wingGroups: THREE.Group[]; // [gt, swan, ducktail]
  wheelRadius: number;
  setLivery(livery: CarLivery, rimHex?: string): void;
  setBrakeLight(on: boolean): void;
  setFlame(intensity: number, nitro: boolean): void;
}

function buildProceduralCar(opts: BuildOpts): DriveCarBuild {
  const sil = SILHOUETTES[Math.abs(opts.variant) % SILHOUETTES.length];
  const L = sil.length;
  const W = sil.width;
  const livery = opts.livery;

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // ---- Materials -----------------------------------------------------------
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: livery.body,
    roughness: 0.3,
    metalness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });
  const shadeMat = new THREE.MeshStandardMaterial({ color: livery.bodyShade, roughness: 0.45, metalness: 0.4 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: livery.stripe });
  const accentMat = new THREE.MeshStandardMaterial({ color: livery.accent, roughness: 0.35, metalness: 0.5 });
  const wingMat = new THREE.MeshStandardMaterial({ color: livery.wing, roughness: 0.38, metalness: 0.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1626,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x11141c, roughness: 0.6, metalness: 0.3 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd7dee8, roughness: 0.22, metalness: 0.9 });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0c0e13,
    roughness: 0.92,
    bumpMap: getTreadBumpTexture(),
    bumpScale: 0.6,
  });
  const rimMat = new THREE.MeshStandardMaterial({ color: opts.rimHex ?? "#CBD5E1", roughness: 0.28, metalness: 0.85 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2438 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6da });

  // ---- Ground shadow + underglow ------------------------------------------
  const blobShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 0.55, L + 0.45),
    new THREE.MeshBasicMaterial({ map: getBlobShadowTexture(), transparent: true, opacity: 0.95, depthWrite: false })
  );
  blobShadow.rotation.x = -Math.PI / 2;
  blobShadow.position.y = 0.02;
  group.add(blobShadow);

  const glowMat = new THREE.MeshBasicMaterial({
    color: livery.glow,
    transparent: true,
    opacity: opts.isPlayer ? 0.3 : 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const underGlow = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.9, L + 0.8), glowMat);
  underGlow.rotation.x = -Math.PI / 2;
  underGlow.position.y = 0.03;
  group.add(underGlow);

  // Neon light pooling on the asphalt (radial falloff additively blended)
  const neonPoolMat = new THREE.MeshBasicMaterial({
    map: getRadialGlowTexture(),
    color: livery.glow,
    transparent: true,
    opacity: opts.isPlayer ? 0.34 : 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const neonPool = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.7, L + 1.4), neonPoolMat);
  neonPool.rotation.x = -Math.PI / 2;
  neonPool.position.y = 0.045;
  group.add(neonPool);

  // Neon underglow light strips tucked under the side skirts
  const neonStripMat = new THREE.MeshBasicMaterial({
    color: livery.glow,
    transparent: true,
    opacity: opts.isPlayer ? 0.95 : 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // ---- Main body: extruded side profile ------------------------------------
  const profile = new THREE.Shape();
  // Shape space: +x = front of car, +y = up. (Rotated to +z later.)
  profile.moveTo(-L / 2, 0.16);
  profile.lineTo(-L / 2, sil.deckY - 0.04); // tail
  profile.lineTo(-L * 0.34, sil.deckY); // rear deck
  profile.lineTo(L * 0.06, sil.hoodY + 0.1); // cowl (under canopy)
  profile.lineTo(L * 0.3, sil.hoodY); // hood
  profile.lineTo(L * 0.46, sil.noseY + 0.06); // nose slope
  profile.lineTo(L / 2, sil.noseY - 0.04); // nose tip
  profile.lineTo(L / 2, 0.16); // chin
  profile.lineTo(-L / 2, 0.16);
  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: W - 0.16,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -(W - 0.16) / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.rotation.y = -Math.PI / 2; // shape +x (front) -> world +z
  bodyMesh.castShadow = true;
  body.add(bodyMesh);

  // ---- Glass canopy ---------------------------------------------------------
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-L * 0.26, sil.deckY - 0.16);
  canopyShape.lineTo(-L * 0.12, sil.roofY - 0.04);
  canopyShape.lineTo(L * 0.1, sil.roofY - 0.04);
  canopyShape.lineTo(L * 0.27, sil.hoodY + 0.02);
  canopyShape.lineTo(L * 0.27, sil.hoodY - 0.16);
  canopyShape.lineTo(-L * 0.26, sil.deckY - 0.3);
  canopyShape.closePath();
  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: W * 0.72,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  canopyGeo.translate(0, 0, -(W * 0.72) / 2);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.rotation.y = -Math.PI / 2;
  canopy.castShadow = true;
  body.add(canopy);

  // Painted roof cap
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(W * 0.6, 0.055, L * 0.24), bodyMat);
  roofCap.position.set(0, sil.roofY + 0.035, L * 0.0);
  body.add(roofCap);

  // ---- Aero trim: splitter, skirts, diffuser --------------------------------
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 0.1, 0.55), shadeMat);
  splitter.position.set(0, 0.17, L / 2 - 0.14);
  body.add(splitter);
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, L * 0.52), shadeMat);
    skirt.position.set(sx * (W / 2 - 0.02), 0.2, -L * 0.02);
    body.add(skirt);
  }
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(W * 0.86, 0.22, 0.5), darkTrimMat);
  diffuser.position.set(0, 0.24, -L / 2 + 0.1);
  diffuser.rotation.x = 0.22;
  body.add(diffuser);
  // Diffuser fins
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.42), darkTrimMat);
    fin.position.set(i * W * 0.17, 0.26, -L / 2 + 0.14);
    fin.rotation.x = 0.22;
    body.add(fin);
  }

  // ---- Custom body kit extras: canards, hood vents, neon strips -------------
  for (const sx of [-1, 1]) {
    // Front canard winglets beside the splitter
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.045, 0.44), accentMat);
    canard.position.set(sx * (W / 2 + 0.06), 0.3, L / 2 - 0.32);
    canard.rotation.z = sx > 0 ? -0.3 : 0.3;
    body.add(canard);
    // Hood vent slats
    for (let v = 0; v < 3; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.09), darkTrimMat);
      vent.position.set(sx * W * 0.26, sil.hoodY + 0.055, L * (0.3 - v * 0.09));
      vent.rotation.x = -0.13;
      body.add(vent);
    }
    // Neon underglow strip under the side skirt
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, L * 0.5), neonStripMat);
    strip.position.set(sx * (W / 2 - 0.01), 0.13, -L * 0.02);
    body.add(strip);
    // Wide-arch fender flare over each wheel arch
    for (const wz of [L * 0.32, -L * 0.33]) {
      const flare = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 8, 14, Math.PI), bodyMat);
      flare.position.set(sx * (W / 2 - 0.02), 0.36, wz);
      flare.rotation.y = Math.PI / 2;
      body.add(flare);
    }
  }

  // ---- Racing stripes (twin / center / offset groups) -----------------------
  function stripeGroup(kind: "twin" | "center" | "offset"): THREE.Group {
    const g = new THREE.Group();
    const mk = (w: number, len: number, y: number, z: number, tilt: number, xOff: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.022, len), stripeMat);
      m.position.set(xOff, y, z);
      m.rotation.x = tilt;
      g.add(m);
    };
    const hoodY = sil.hoodY + 0.075;
    const roofY = sil.roofY + 0.07;
    const deckY = sil.deckY + 0.045;
    if (kind === "twin") {
      for (const xo of [-0.17, 0.17]) {
        mk(0.15, L * 0.34, hoodY, L * 0.3, -0.14, xo);
        mk(0.15, L * 0.24, roofY, L * 0.0, 0, xo);
        mk(0.15, L * 0.3, deckY, -L * 0.3, 0.06, xo);
      }
    } else if (kind === "center") {
      mk(0.38, L * 0.34, hoodY, L * 0.3, -0.14, 0);
      mk(0.38, L * 0.24, roofY, 0, 0, 0);
      mk(0.38, L * 0.3, deckY, -L * 0.3, 0.06, 0);
    } else {
      mk(0.15, L * 0.34, hoodY, L * 0.3, -0.14, 0.44);
      mk(0.15, L * 0.24, roofY, 0, 0, 0.44);
      mk(0.15, L * 0.3, deckY, -L * 0.3, 0.06, 0.44);
    }
    return g;
  }
  const stripeGroups = [stripeGroup("twin"), stripeGroup("center"), stripeGroup("offset")];
  for (const g of stripeGroups) body.add(g);

  // ---- Wings -----------------------------------------------------------------
  function wingGt(): THREE.Group {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(W * 1.04, 0.07, 0.46), wingMat);
    plate.position.set(0, sil.deckY + 0.34, -L / 2 + 0.18);
    plate.rotation.x = -0.1;
    g.add(plate);
    for (const px of [-0.52, 0.52]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.24), wingMat);
      pylon.position.set(px * (W / 2), sil.deckY + 0.16, -L / 2 + 0.2);
      g.add(pylon);
    }
    for (const ex of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.52), accentMat);
      end.position.set(ex * W * 0.52, sil.deckY + 0.34, -L / 2 + 0.18);
      g.add(end);
    }
    return g;
  }
  function wingSwan(): THREE.Group {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 0.06, 0.38), wingMat);
    plate.position.set(0, sil.deckY + 0.4, -L / 2 + 0.1);
    plate.rotation.x = -0.16;
    g.add(plate);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.14), wingMat);
    neck.position.set(0, sil.deckY + 0.2, -L / 2 + 0.3);
    neck.rotation.x = 0.38;
    g.add(neck);
    for (const ex of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.44), accentMat);
      end.position.set(ex * W * 0.49, sil.deckY + 0.4, -L / 2 + 0.1);
      g.add(end);
    }
    return g;
  }
  function wingDuck(): THREE.Group {
    const g = new THREE.Group();
    const lip = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, 0.18, 0.3), wingMat);
    lip.position.set(0, sil.deckY + 0.05, -L / 2 + 0.06);
    lip.rotation.x = -0.42;
    g.add(lip);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 0.06, 0.08), accentMat);
    trim.position.set(0, sil.deckY + 0.15, -L / 2 + 0.02);
    trim.rotation.x = -0.42;
    g.add(trim);
    return g;
  }
  const wingGroups = [wingGt(), wingSwan(), wingDuck()];
  for (const g of wingGroups) body.add(g);

  // ---- Lights ------------------------------------------------------------------
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.08), headMat);
    hl.position.set(sx * W * 0.3, sil.noseY + 0.06, L / 2 - 0.02);
    hl.rotation.y = -sx * 0.18;
    body.add(hl);
  }
  const drl = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.05, 0.05), accentMat);
  drl.position.set(0, sil.noseY - 0.09, L / 2 + 0.01);
  body.add(drl);
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.82, 0.12, 0.07), tailMat);
  tailBar.position.set(0, sil.deckY - 0.06, -L / 2 - 0.015);
  body.add(tailBar);

  // ---- Mirrors -------------------------------------------------------------------
  for (const sx of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), shadeMat);
    stalk.rotation.z = sx * Math.PI / 2.6;
    stalk.position.set(sx * (W * 0.42), sil.hoodY + 0.3, L * 0.24);
    body.add(stalk);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.06), bodyMat);
    mirror.position.set(sx * (W * 0.47), sil.hoodY + 0.36, L * 0.24);
    body.add(mirror);
  }

  // ---- Exhausts + flames ------------------------------------------------------------
  const flames: THREE.Mesh[] = [];
  const flameMats: THREE.MeshBasicMaterial[] = [];
  const flameGeo = new THREE.ConeGeometry(0.13, 1.05, 10);
  flameGeo.rotateX(-Math.PI / 2); // cone tip toward -z (rear)
  flameGeo.translate(0, 0, -0.5);
  for (const fx of [-0.34, 0.34]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.22, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(fx, 0.32, -L / 2 - 0.03);
    body.add(pipe);
    const fm = new THREE.MeshBasicMaterial({
      color: 0xffbe0b,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flame = new THREE.Mesh(flameGeo, fm);
    flame.position.set(fx, 0.32, -L / 2 - 0.1);
    flame.visible = false;
    flames.push(flame);
    flameMats.push(fm);
    body.add(flame);
  }

  // ---- Wheels --------------------------------------------------------------------------
  const steerPivots: THREE.Group[] = [];
  const spinners: THREE.Object3D[] = [];
  const wheelR = 0.34;
  const wheelPositions: Array<{ x: number; z: number; front: boolean }> = [
    { x: -W / 2 + 0.04, z: L * 0.32, front: true },
    { x: W / 2 - 0.04, z: L * 0.32, front: true },
    { x: -W / 2 + 0.04, z: -L * 0.33, front: false },
    { x: W / 2 - 0.04, z: -L * 0.33, front: false },
  ];
  const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.27, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.29, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.3, 12);
  discGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.31, 0.055, 0.36);
  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wheelR, wp.z);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    spin.add(tire);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    spin.add(rim);
    const disc = new THREE.Mesh(discGeo, chromeMat);
    disc.scale.set(0.5, 1, 1);
    spin.add(disc);
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.x = (sIdx * Math.PI) / 3;
      spin.add(spoke);
    }
    pivot.add(spin);
    body.add(pivot);
    spinners.push(spin);
    if (wp.front) steerPivots.push(pivot);
    // Dark arch eyebrow above wheel
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, wheelR * 2.3), shadeMat);
    arch.position.set(wp.x, wheelR * 2 + 0.04, wp.z);
    body.add(arch);
  }

  // ---- Name badge sprite ------------------------------------------------------------------
  const badgeCanvas = document.createElement("canvas");
  badgeCanvas.width = 256;
  badgeCanvas.height = 64;
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }));
  badge.scale.set(2.3, 0.58, 1);
  badge.position.set(0, sil.roofY + 0.78, 0);
  badge.renderOrder = 20;
  group.add(badge);
  {
    const ctx = badgeCanvas.getContext("2d");
    if (ctx) {
      const label = opts.name.toUpperCase().slice(0, 10);
      const bw = Math.min(240, Math.max(110, label.length * 24 + 46));
      const bx = (256 - bw) / 2;
      ctx.fillStyle = livery.badgeBg;
      ctx.beginPath();
      ctx.roundRect(bx, 10, bw, 44, 12);
      ctx.fill();
      if (opts.isPlayer) {
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.fillStyle = livery.badgeText;
      ctx.font =
        '800 24px system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 128, 32);
      badgeTex.needsUpdate = true;
    }
  }

  const build: DriveCarBuild = {
    group,
    body,
    steerPivots,
    spinners,
    flames,
    flameMats,
    bodyMat,
    shadeMat,
    stripeMat,
    accentMat,
    wingMat,
    glowMat,
    tailMat,
    rimMat,
    stripeGroups,
    wingGroups,
    wheelRadius: 0.34,
    setBrakeLight(on: boolean) {
      tailMat.color.setHex(on ? 0xffd7dd : 0xff2438);
    },
    setLivery(next: CarLivery, rimHex?: string) {
      bodyMat.color.set(next.body);
      shadeMat.color.set(next.bodyShade);
      stripeMat.color.set(next.stripe);
      accentMat.color.set(next.accent);
      wingMat.color.set(next.wing);
      glowMat.color.set(next.glow);
      neonPoolMat.color.set(next.glow);
      neonStripMat.color.set(next.glow);
      if (rimHex) rimMat.color.set(rimHex);
      const [twin, center, offset] = stripeGroups;
      twin.visible = next.stripeStyle === "twin";
      center.visible = next.stripeStyle === "center";
      offset.visible = next.stripeStyle === "offset";
      const [gt, swan, duck] = wingGroups;
      gt.visible = next.wingStyle === "gt";
      swan.visible = next.wingStyle === "swan";
      duck.visible = next.wingStyle === "ducktail";
    },
    setFlame(intensity: number, nitro: boolean) {
      const show = intensity > 0.12;
      for (let i = 0; i < flames.length; i++) {
        flames[i].visible = show;
        const len = Math.max(0.05, intensity * (nitro ? 1.7 : 0.85));
        flames[i].scale.set(nitro ? 1.25 : 0.9, nitro ? 1.25 : 0.9, len);
        flameMats[i].color.set(nitro ? "#38BDF8" : "#FFBE0B");
        flameMats[i].opacity = 0.55 + intensity * 0.4;
      }
    },
  };
  build.setLivery(livery, opts.rimHex);
  return build;
}

/* ------------------------------------------------------------------ */
/* GLB model cars (public/models/*.glb, CC-BY-4.0)                     */
/* ------------------------------------------------------------------ */

type BuildOpts = {
  livery: CarLivery;
  name: string;
  variant: number;
  rimHex?: string;
  isPlayer?: boolean;
  modelKind?: CarModelKind;
};

/** Dispatcher: GLB model when its template is ready, procedural otherwise. */
export function buildDriveCar(opts: BuildOpts): DriveCarBuild {
  const tpl = getCarTemplate(opts.modelKind ?? "concept");
  if (tpl) {
    try {
      return buildModelCar(opts, tpl);
    } catch (err) {
      console.warn("[carFactory] GLB car build failed; using procedural car", err);
    }
  }
  return buildProceduralCar(opts);
}

function buildModelCar(opts: BuildOpts, tpl: PreparedCarModel): DriveCarBuild {
  const sil = SILHOUETTES[Math.abs(opts.variant) % SILHOUETTES.length];
  const livery = opts.livery;
  const s = sil.length / tpl.size.z; // uniform scale to the silhouette length
  const L = sil.length;
  const W = tpl.size.x * s; // includes mirrors
  const bodyW = tpl.kind === "concept" ? W * 0.82 : W * 0.96;
  const H = tpl.size.y * s;

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // ---- Clone the template; swap in per-car paint / rim / brake materials --
  const cloneRoot = cloneModel(tpl.root);
  const matCache = new Map<string, THREE.Material>();
  let paint1: THREE.MeshPhysicalMaterial | null = null;
  let paint2: THREE.MeshPhysicalMaterial | null = null;
  let brakeMat: THREE.MeshStandardMaterial | null = null;
  let truckMat: THREE.MeshStandardMaterial | null = null;
  const rimMats: THREE.MeshStandardMaterial[] = [];

  const cached = (src: THREE.Material, make: () => THREE.Material): THREE.Material => {
    const hit = matCache.get(src.uuid);
    if (hit) return hit;
    const made = make();
    matCache.set(src.uuid, made);
    return made;
  };
  const makePaint = (src: THREE.Material): THREE.MeshPhysicalMaterial => {
    const std = src as THREE.MeshStandardMaterial;
    const m = new THREE.MeshPhysicalMaterial({
      color: std.color.clone(),
      metalness: std.metalness,
      roughness: std.roughness,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.15,
    });
    m.name = src.name;
    return m;
  };

  cloneRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const swap = (m: THREE.Material): THREE.Material => {
      const name = m.name ?? "";
      if (/^Paint 1\b/i.test(name)) {
        return cached(m, () => {
          paint1 = makePaint(m);
          return paint1;
        });
      }
      if (/^Paint 2\b/i.test(name)) {
        return cached(m, () => {
          paint2 = makePaint(m);
          return paint2;
        });
      }
      if (/^Brakelight/i.test(name)) {
        return cached(m, () => {
          const c = (m as THREE.MeshStandardMaterial).clone();
          delete c.userData.keep;
          if (c.emissive.getHex() === 0) c.emissive.set(0xff2438);
          c.emissiveIntensity = 0.55;
          brakeMat = c;
          return c;
        });
      }
      if (/^Rim/i.test(name)) {
        return cached(m, () => {
          const c = (m as THREE.MeshStandardMaterial).clone();
          delete c.userData.keep;
          c.metalness = 0.9;
          c.roughness = 0.32;
          rimMats.push(c);
          return c;
        });
      }
      if (name === "truck") {
        return cached(m, () => {
          const c = (m as THREE.MeshStandardMaterial).clone();
          delete c.userData.keep;
          c.map = null;
          truckMat = c;
          return c;
        });
      }
      return m;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });

  // Ground + center the model (offsets in raw model units; scaler applies s).
  cloneRoot.position.set(-(tpl.min.x + tpl.size.x / 2), -tpl.min.y, -(tpl.min.z + tpl.size.z / 2));
  const scaler = new THREE.Group();
  scaler.scale.setScalar(s);
  scaler.add(cloneRoot);
  body.add(scaler);

  const steerPivots: THREE.Group[] = [];
  for (const n of tpl.steerNames) {
    const o = cloneRoot.getObjectByName(n);
    if (o) steerPivots.push(o as THREE.Group);
  }
  const spinners: THREE.Object3D[] = [];
  for (const n of tpl.spinNames) {
    const o = cloneRoot.getObjectByName(n);
    if (o) spinners.push(o);
  }

  // ---- Ground shadow + underglow (same treatment as the procedural car) ----
  const blobShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 0.55, L + 0.45),
    new THREE.MeshBasicMaterial({ map: getBlobShadowTexture(), transparent: true, opacity: 0.95, depthWrite: false })
  );
  blobShadow.rotation.x = -Math.PI / 2;
  blobShadow.position.y = 0.02;
  group.add(blobShadow);

  const glowMat = new THREE.MeshBasicMaterial({
    color: livery.glow,
    transparent: true,
    opacity: opts.isPlayer ? 0.3 : 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const underGlow = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.9, L + 0.8), glowMat);
  underGlow.rotation.x = -Math.PI / 2;
  underGlow.position.y = 0.03;
  group.add(underGlow);

  const neonPoolMat = new THREE.MeshBasicMaterial({
    map: getRadialGlowTexture(),
    color: livery.glow,
    transparent: true,
    opacity: opts.isPlayer ? 0.34 : 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const neonPool = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.7, L + 1.4), neonPoolMat);
  neonPool.rotation.x = -Math.PI / 2;
  neonPool.position.y = 0.045;
  group.add(neonPool);

  // ---- Wing pack on the coupe's decklid (truck stays wingless) -------------
  const wingMat = new THREE.MeshStandardMaterial({ color: livery.wing, roughness: 0.38, metalness: 0.6 });
  const accentMat = new THREE.MeshStandardMaterial({ color: livery.accent, roughness: 0.35, metalness: 0.5 });
  const wingGroups: THREE.Group[] = [];
  if (tpl.kind === "concept") {
    const deckY = H * 0.74;
    const wingGt = (): THREE.Group => {
      const g = new THREE.Group();
      const plate = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.04, 0.07, 0.46), wingMat);
      plate.position.set(0, deckY + 0.34, -L / 2 + 0.18);
      plate.rotation.x = -0.1;
      g.add(plate);
      for (const px of [-0.52, 0.52]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.24), wingMat);
        pylon.position.set(px * (bodyW / 2), deckY + 0.16, -L / 2 + 0.2);
        g.add(pylon);
      }
      for (const ex of [-1, 1]) {
        const end = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.52), accentMat);
        end.position.set(ex * bodyW * 0.52, deckY + 0.34, -L / 2 + 0.18);
        g.add(end);
      }
      return g;
    };
    const wingSwan = (): THREE.Group => {
      const g = new THREE.Group();
      const plate = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.98, 0.06, 0.38), wingMat);
      plate.position.set(0, deckY + 0.4, -L / 2 + 0.1);
      plate.rotation.x = -0.16;
      g.add(plate);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.14), wingMat);
      neck.position.set(0, deckY + 0.2, -L / 2 + 0.3);
      neck.rotation.x = 0.38;
      g.add(neck);
      for (const ex of [-1, 1]) {
        const end = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.44), accentMat);
        end.position.set(ex * bodyW * 0.49, deckY + 0.4, -L / 2 + 0.1);
        g.add(end);
      }
      return g;
    };
    const wingDuck = (): THREE.Group => {
      const g = new THREE.Group();
      const lip = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.96, 0.18, 0.3), wingMat);
      lip.position.set(0, deckY + 0.02, -L / 2 + 0.06);
      lip.rotation.x = -0.42;
      g.add(lip);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.98, 0.06, 0.08), accentMat);
      trim.position.set(0, deckY + 0.12, -L / 2 + 0.02);
      trim.rotation.x = -0.42;
      g.add(trim);
      return g;
    };
    wingGroups.push(wingGt(), wingSwan(), wingDuck());
    for (const g of wingGroups) body.add(g);
  }

  // ---- Exhaust flames --------------------------------------------------------
  const flames: THREE.Mesh[] = [];
  const flameMats: THREE.MeshBasicMaterial[] = [];
  const flameGeo = new THREE.ConeGeometry(0.13, 1.05, 10);
  flameGeo.rotateX(-Math.PI / 2); // cone tip toward -z (rear)
  flameGeo.translate(0, 0, -0.5);
  for (const fx of [-bodyW * 0.18, bodyW * 0.18]) {
    const fm = new THREE.MeshBasicMaterial({
      color: 0xffbe0b,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flame = new THREE.Mesh(flameGeo, fm);
    flame.position.set(fx, 0.34, -L / 2 - 0.02);
    flame.visible = false;
    flames.push(flame);
    flameMats.push(fm);
    body.add(flame);
  }

  // ---- Name badge sprite -------------------------------------------------------
  const badgeCanvas = document.createElement("canvas");
  badgeCanvas.width = 256;
  badgeCanvas.height = 64;
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }));
  badge.scale.set(2.3, 0.58, 1);
  badge.position.set(0, H + 0.62, 0);
  badge.renderOrder = 20;
  group.add(badge);
  {
    const ctx = badgeCanvas.getContext("2d");
    if (ctx) {
      const label = opts.name.toUpperCase().slice(0, 10);
      const bw = Math.min(240, Math.max(110, label.length * 24 + 46));
      const bx = (256 - bw) / 2;
      ctx.fillStyle = livery.badgeBg;
      ctx.beginPath();
      ctx.roundRect(bx, 10, bw, 44, 12);
      ctx.fill();
      if (opts.isPlayer) {
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.fillStyle = livery.badgeText;
      ctx.font = '800 24px system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 128, 32);
      badgeTex.needsUpdate = true;
    }
  }

  const build: DriveCarBuild = {
    group,
    body,
    steerPivots,
    spinners,
    flames,
    flameMats,
    bodyMat: (paint1 ?? new THREE.MeshPhysicalMaterial()) as THREE.MeshPhysicalMaterial,
    shadeMat: (paint2 ?? new THREE.MeshStandardMaterial()) as THREE.MeshStandardMaterial,
    stripeMat: new THREE.MeshBasicMaterial({ color: livery.stripe }),
    accentMat,
    wingMat,
    glowMat,
    tailMat: (brakeMat ?? new THREE.MeshBasicMaterial({ color: 0xff2438 })) as unknown as THREE.MeshBasicMaterial,
    rimMat: rimMats[0] ?? new THREE.MeshStandardMaterial(),
    stripeGroups: [],
    wingGroups,
    wheelRadius: tpl.wheelRadius * s,
    setBrakeLight(on: boolean) {
      if (brakeMat) brakeMat.emissiveIntensity = on ? 2.6 : 0.55;
    },
    setLivery(next: CarLivery, rimHex?: string) {
      // Two-tone paint: primary panels take the body colour; secondary panels
      // take the shade (stripeStyle "none") or the stripe colour — so the
      // stripe picker visibly restyles the GLB car.
      const secondary = next.stripeStyle === "none" ? next.bodyShade : next.stripe;
      if (paint1) paint1.color.set(next.body);
      if (paint2) paint2.color.set(secondary);
      if (truckMat) truckMat.color.set(next.body);
      if (rimHex) for (const r of rimMats) r.color.set(rimHex);
      wingMat.color.set(next.wing);
      accentMat.color.set(next.accent);
      glowMat.color.set(next.glow);
      neonPoolMat.color.set(next.glow);
      const [gt, swan, duck] = wingGroups;
      if (gt) gt.visible = next.wingStyle === "gt";
      if (swan) swan.visible = next.wingStyle === "swan";
      if (duck) duck.visible = next.wingStyle === "ducktail";
    },
    setFlame(intensity: number, nitro: boolean) {
      const show = intensity > 0.12;
      for (let i = 0; i < flames.length; i++) {
        flames[i].visible = show;
        const len = Math.max(0.05, intensity * (nitro ? 1.7 : 0.85));
        flames[i].scale.set(nitro ? 1.25 : 0.9, nitro ? 1.25 : 0.9, len);
        flameMats[i].color.set(nitro ? "#38BDF8" : "#FFBE0B");
        flameMats[i].opacity = 0.55 + intensity * 0.4;
      }
    },
  };
  build.setLivery(livery, opts.rimHex);
  return build;
}

/** Dispose per-car GPU resources while preserving shared GLB/texture assets. */
export function disposeDriveCar(build: DriveCarBuild): void {
  const TEX_KEYS = ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap", "bumpMap"] as const;
  build.group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData.keep) mesh.geometry.dispose();
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    const disposeMat = (m: THREE.Material) => {
      if (m.userData.keep) return;
      for (const key of TEX_KEYS) {
        const tex = (m as unknown as Record<string, unknown>)[key] as THREE.Texture | undefined;
        if (tex && !tex.userData.keep) tex.dispose();
      }
      m.dispose();
    };
    if (Array.isArray(mat)) mat.forEach(disposeMat);
    else if (mat) disposeMat(mat);
  });
}
