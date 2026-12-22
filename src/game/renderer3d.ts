import * as THREE from "three";
import { DIFFICULTIES, MAX_PARTICLES, MAX_SKID_MARKS, PLAYER_LANE } from "./constants";
import type { TypingRaceEngine } from "./engine";
import type {
  CarLivery,
  HudSnapshot,
  Particle,
  TrackThemeId,
  ViewMode,
} from "./types";

const LANE_WIDTH = 3.6;
const ROAD_WIDTH = LANE_WIDTH * 4;
const ROAD_LENGTH = 720;
const ROAD_TILE_METERS = 8;
const ROAD_CENTER_Z = -ROAD_LENGTH / 2 + 80;
const PROP_SPACING = 26;

type RaceViewMode = Exclude<ViewMode, "2d">;
type ParticleMesh = {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  kind: Particle["kind"] | null;
};

interface Theme3D {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fog: string;
  road: string;
  line: string;
  kerbA: string;
  kerbB: string;
  water: string;
  ridgeFar: string;
  ridgeNear: string;
  sun: string;
  sunBand: string;
  rail: string;
  lamp: string;
  ambient: string;
  sunlight: string;
}

const THEMES: Record<TrackThemeId, Theme3D> = {
  sunset: {
    skyTop: "#151933",
    skyMid: "#9B3D4E",
    skyHorizon: "#FFC677",
    fog: "#6E3D52",
    road: "#272A33",
    line: "#F7F3E8",
    kerbA: "#E63946",
    kerbB: "#F7F3E8",
    water: "#743E55",
    ridgeFar: "#3B2649",
    ridgeNear: "#261C38",
    sun: "#FFD58A",
    sunBand: "#B43E44",
    rail: "#767584",
    lamp: "#FFE8A8",
    ambient: "#A78BB5",
    sunlight: "#FFD0A0",
  },
  noir: {
    skyTop: "#030303",
    skyMid: "#1E1E1E",
    skyHorizon: "#6B6B6B",
    fog: "#252525",
    road: "#181818",
    line: "#F5F5F5",
    kerbA: "#111111",
    kerbB: "#F5F5F5",
    water: "#292929",
    ridgeFar: "#1A1A1A",
    ridgeNear: "#0E0E0E",
    sun: "#F5F5F5",
    sunBand: "#181818",
    rail: "#8A8A8A",
    lamp: "#FFFFFF",
    ambient: "#B5B5B5",
    sunlight: "#FFFFFF",
  },
  neon: {
    skyTop: "#060818",
    skyMid: "#3B155F",
    skyHorizon: "#0E7490",
    fog: "#171538",
    road: "#171B29",
    line: "#ECFEFF",
    kerbA: "#0891B2",
    kerbB: "#ECFEFF",
    water: "#251B55",
    ridgeFar: "#1E1B4B",
    ridgeNear: "#110F2E",
    sun: "#67E8F9",
    sunBand: "#0F172A",
    rail: "#455572",
    lamp: "#A5F3FC",
    ambient: "#7C3AED",
    sunlight: "#67E8F9",
  },
};

const RIVAL_NUMBERS: Record<number, string> = { 0: "07", 1: "11", 3: "23" };

function laneX(lane: number): number {
  return (lane - 1.5) * LANE_WIDTH;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function seededRandom(seed: number): () => number {
  let value = seed || 1;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is unavailable");
  return { canvas, ctx };
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function disposeObject(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points) {
      geometries.add(object.geometry);
      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of objectMaterials) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) textures.add(value);
        }
      }
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
}

/** A self-contained WebGL race view. The existing RaceRenderer remains the 2D/fallback path. */
export class RaceRenderer3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(58, 1, 0.1, 900);
  private overlay: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private onContextLost?: () => void;
  private disposed = false;
  private viewMode: RaceViewMode = "3d-chase";
  private theme: TrackThemeId = "sunset";
  private width = 1;
  private height = 1;
  private dpr = 1;
  private lastWorldTime = -1;

  private hemi!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private sky!: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private sun!: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private sunHalo!: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private road!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private roadTexture!: THREE.CanvasTexture;
  private kerbs: Array<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>> = [];
  private kerbTextures: THREE.CanvasTexture[] = [];
  private playerLaneGlow!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private water!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private waterLines: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>[] = [];
  private mountains: THREE.Group = new THREE.Group();
  private mountainMaterials: THREE.MeshBasicMaterial[] = [];
  private skyline: THREE.Group = new THREE.Group();
  private skylineMaterials: THREE.MeshStandardMaterial[] = [];
  private rails: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>[] = [];
  private posts: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>[] = [];
  private propGroups: Array<{
    group: THREE.Group;
    palm: THREE.Group;
    lamp: THREE.Group;
    board: THREE.Group;
    side: number;
    slot: number;
  }> = [];
  private lampMaterials: THREE.MeshBasicMaterial[] = [];
  private gantries: Array<{
    group: THREE.Group;
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    texture: THREE.CanvasTexture;
    label: string;
    accent: string;
    finish: boolean;
    lights: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[];
  }> = [];
  private startStrip!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private finishStrip!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private cars = new Map<string, {
    group: THREE.Group;
    liveryKey: string;
    wheels: THREE.Group[];
    flames: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>[];
    tailMaterial: THREE.MeshStandardMaterial;
    auraMaterial: THREE.MeshBasicMaterial;
  }>();
  private ghostCar: {
    group: THREE.Group;
    liveryKey: string;
    wheels: THREE.Group[];
    flames: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>[];
    tailMaterial: THREE.MeshStandardMaterial;
    auraMaterial: THREE.MeshBasicMaterial;
  } | null = null;
  private particlePool: ParticleMesh[] = [];
  private skidPool: Array<{
    mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    material: THREE.MeshBasicMaterial;
  }> = [];
  private draftLines: Array<{
    mesh: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
    material: THREE.MeshBasicMaterial;
  }> = [];

  private cameraLook = new THREE.Vector3(0, 0.8, -10);
  private cameraTarget = new THREE.Vector3();
  private lookTarget = new THREE.Vector3();
  private projection = new THREE.Vector3();

  private geometries = {
    particleSphere: new THREE.SphereGeometry(1, 7, 5),
    particleBox: new THREE.BoxGeometry(1, 1, 1),
    particleRing: new THREE.TorusGeometry(1, 0.08, 6, 24),
    skid: new THREE.PlaneGeometry(1, 1),
    draft: new THREE.BoxGeometry(1, 1, 1),
  };

  constructor(
    canvas: HTMLCanvasElement,
    overlay: HTMLCanvasElement,
    onContextLost?: () => void
  ) {
    const context = overlay.getContext("2d");
    if (!context) throw new Error("The 2D overlay canvas is unavailable");
    this.overlay = overlay;
    this.overlayCtx = context;
    this.onContextLost = onContextLost;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.setClearColor(THEMES.sunset.skyTop, 1);
    canvas.addEventListener("webglcontextlost", this.handleContextLost);
    this.scene.fog = new THREE.Fog(THEMES.sunset.fog, 75, 360);
    this.buildWorld();
    this.applyTheme("sunset");
    this.setSize(1, 1, 1);
  }

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.onContextLost?.();
  };

  setViewMode(mode: RaceViewMode): void {
    this.viewMode = mode;
  }

  setSize(width: number, height: number, dpr: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = clamp(dpr, 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
    const bufferWidth = Math.round(this.width * this.dpr);
    const bufferHeight = Math.round(this.height * this.dpr);
    if (this.overlay.width !== bufferWidth) this.overlay.width = bufferWidth;
    if (this.overlay.height !== bufferHeight) this.overlay.height = bufferHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.far = this.height < 300 ? 650 : 900;
    this.camera.updateProjectionMatrix();
  }

  render(engine: TypingRaceEngine, width: number, height: number, dpr: number): void {
    if (this.disposed) return;
    if (width !== this.width || height !== this.height || dpr !== this.dpr) {
      this.setSize(width, height, dpr);
    }
    if (engine.trackTheme !== this.theme) this.applyTheme(engine.trackTheme);

    const hud = engine.buildSnapshot();
    const dt = this.lastWorldTime < 0 ? 1 / 60 : clamp(engine.worldTime - this.lastWorldTime, 0, 0.05);
    this.lastWorldTime = engine.worldTime;

    this.updateWorld(engine, hud);
    this.updateCars(engine);
    this.updateParticles(engine);
    this.updateCamera(engine, dt);
    this.renderer.render(this.scene, this.camera);
    this.camera.updateMatrixWorld();
    this.drawOverlay(engine);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.domElement.removeEventListener("webglcontextlost", this.handleContextLost);
    disposeObject(this.scene);
    Object.values(this.geometries).forEach((geometry) => geometry.dispose());
    this.renderer.dispose();
    this.overlayCtx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    this.cars.clear();
    this.ghostCar = null;
  }

  private buildWorld(): void {
    this.hemi = new THREE.HemisphereLight(THEMES.sunset.ambient, THEMES.sunset.fog, 1.15);
    this.scene.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(THEMES.sunset.sunlight, 1.65);
    this.sunLight.position.set(-30, 55, 25);
    this.scene.add(this.sunLight);

    const skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(THEMES.sunset.skyTop) },
        midColor: { value: new THREE.Color(THEMES.sunset.skyMid) },
        horizonColor: { value: new THREE.Color(THEMES.sunset.skyHorizon) },
        nitro: { value: 0 },
      },
      vertexShader: `
        varying float vHeight;
        void main() {
          vHeight = clamp(position.y / 480.0 * 0.5 + 0.5, 0.0, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform float nitro;
        varying float vHeight;
        void main() {
          vec3 lower = mix(horizonColor, midColor, smoothstep(0.42, 0.68, vHeight));
          vec3 color = mix(lower, topColor, smoothstep(0.62, 1.0, vHeight));
          color += vec3(0.03, 0.12, 0.18) * nitro * (1.0 - vHeight);
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 18), skyMaterial);
    this.sky.position.set(0, 0, -80);
    this.sky.renderOrder = -100;
    this.scene.add(this.sky);

    this.sunHalo = new THREE.Mesh(
      new THREE.CircleGeometry(36, 48),
      new THREE.MeshBasicMaterial({
        color: THEMES.sunset.sun,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      })
    );
    this.sunHalo.position.set(30, 29, -270);
    this.scene.add(this.sunHalo);
    this.sun = new THREE.Mesh(
      new THREE.CircleGeometry(22, 48),
      new THREE.MeshBasicMaterial({ color: THEMES.sunset.sun, depthWrite: false })
    );
    this.sun.position.set(30, 29, -269);
    this.scene.add(this.sun);
    // Horizontal cuts make the disc read as a retro racing sun rather than a flat circle.
    for (let i = 0; i < 5; i++) {
      const band = new THREE.Mesh(
        new THREE.PlaneGeometry(46, 0.65 + i * 0.22),
        new THREE.MeshBasicMaterial({ color: THEMES.sunset.sunBand, depthWrite: false })
      );
      band.position.set(30, 22 + i * 3.1, -268.8);
      band.userData.sunBand = true;
      this.scene.add(band);
    }

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(420, ROAD_LENGTH),
      new THREE.MeshStandardMaterial({ color: "#11131B", roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.45, ROAD_CENTER_Z);
    this.scene.add(ground);

    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(420, ROAD_LENGTH),
      new THREE.MeshStandardMaterial({
        color: THEMES.sunset.water,
        roughness: 0.28,
        metalness: 0.55,
      })
    );
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set(0, -0.32, ROAD_CENTER_Z);
    this.scene.add(this.water);

    this.roadTexture = this.makeRoadTexture("sunset");
    this.road = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_LENGTH),
      new THREE.MeshStandardMaterial({
        map: this.roadTexture,
        roughness: 0.82,
        metalness: 0.16,
      })
    );
    this.road.rotation.x = -Math.PI / 2;
    this.road.position.set(0, 0, ROAD_CENTER_Z);
    this.scene.add(this.road);

    for (const side of [-1, 1]) {
      const texture = this.makeKerbTexture("sunset");
      this.kerbTextures.push(texture);
      const kerb = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72, ROAD_LENGTH),
        new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7, metalness: 0.08 })
      );
      kerb.rotation.x = -Math.PI / 2;
      kerb.position.set(side * (ROAD_WIDTH / 2 + 0.36), 0.025, ROAD_CENTER_Z);
      this.kerbs.push(kerb);
      this.scene.add(kerb);

      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.55, ROAD_LENGTH),
        new THREE.MeshStandardMaterial({ color: THEMES.sunset.rail, metalness: 0.75, roughness: 0.32 })
      );
      rail.position.set(side * (ROAD_WIDTH / 2 + 1.15), 0.58, ROAD_CENTER_Z);
      this.rails.push(rail);
      this.scene.add(rail);
    }

    this.playerLaneGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE_WIDTH - 0.25, ROAD_LENGTH),
      new THREE.MeshBasicMaterial({
        color: "#38BDF8",
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
      })
    );
    this.playerLaneGlow.rotation.x = -Math.PI / 2;
    this.playerLaneGlow.position.set(laneX(PLAYER_LANE), 0.018, ROAD_CENTER_Z);
    this.scene.add(this.playerLaneGlow);

    const postGeometry = new THREE.BoxGeometry(0.13, 0.85, 0.13);
    for (let i = 0; i < 40; i++) {
      const post = new THREE.Mesh(
        postGeometry,
        new THREE.MeshStandardMaterial({ color: "#252A35", metalness: 0.6, roughness: 0.45 })
      );
      this.posts.push(post);
      this.scene.add(post);
    }

    this.buildMountains();
    this.buildSkyline();
    this.buildWaterLines();
    this.buildProps();
    this.buildGantries();
    this.buildParticlePools();
    this.buildSkidPools();
    this.buildDraftLines();

    this.startStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, 1.25),
      new THREE.MeshBasicMaterial({ map: this.makeCheckerTexture(), transparent: true, opacity: 0.9 })
    );
    this.startStrip.rotation.x = -Math.PI / 2;
    this.startStrip.position.y = 0.035;
    this.scene.add(this.startStrip);
    this.finishStrip = this.startStrip.clone();
    this.finishStrip.material = this.startStrip.material.clone();
    this.scene.add(this.finishStrip);
  }

  private makeRoadTexture(theme: TrackThemeId): THREE.CanvasTexture {
    const palette = THEMES[theme];
    const { canvas, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = palette.road;
    ctx.fillRect(0, 0, 256, 256);
    const random = seededRandom(1337);
    for (let i = 0; i < 850; i++) {
      const light = random() > 0.52;
      ctx.fillStyle = light ? "rgba(255,244,224,0.055)" : "rgba(0,0,0,0.09)";
      ctx.fillRect(Math.floor(random() * 256), Math.floor(random() * 256), random() > 0.8 ? 2 : 1, 1);
    }
    ctx.fillStyle = "rgba(255,255,255,0.018)";
    for (let y = 0; y < 256; y += 8) ctx.fillRect(0, y, 256, 1);
    // Lane separators and edge lines live in the texture so they scroll with the road.
    ctx.fillStyle = palette.line;
    ctx.globalAlpha = 0.55;
    for (const laneBoundary of [1, 3]) {
      const x = (laneBoundary / 4) * 256;
      for (let y = 0; y < 256; y += 64) ctx.fillRect(x - 1.5, y, 3, 30);
    }
    ctx.globalAlpha = 0.75;
    ctx.fillRect(3, 0, 3, 256);
    ctx.fillRect(250, 0, 3, 256);
    ctx.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, ROAD_LENGTH / ROAD_TILE_METERS);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.max(1, Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    return texture;
  }

  private makeKerbTexture(theme: TrackThemeId): THREE.CanvasTexture {
    const palette = THEMES[theme];
    const { canvas, ctx } = makeCanvas(64, 128);
    ctx.fillStyle = palette.kerbB;
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = palette.kerbA;
    for (let y = 0; y < 128; y += 64) ctx.fillRect(0, y, 64, 32);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, ROAD_LENGTH / 4);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  private makeCheckerTexture(): THREE.CanvasTexture {
    const { canvas, ctx } = makeCanvas(256, 32);
    const cell = 16;
    for (let y = 0; y < 32; y += cell) {
      for (let x = 0; x < 256; x += cell) {
        ctx.fillStyle = (x / cell + y / cell) % 2 === 0 ? "#FAF6EE" : "#151922";
        ctx.fillRect(x, y, cell, cell);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  private makeLabelTexture(
    label: string,
    accent: string,
    finish = false
  ): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture } {
    const { canvas, ctx } = makeCanvas(512, 144);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.paintLabel(ctx, texture, label, accent, finish);
    return { canvas, ctx, texture };
  }

  private paintLabel(
    ctx: CanvasRenderingContext2D,
    texture: THREE.CanvasTexture,
    label: string,
    accent: string,
    finish: boolean
  ): void {
    ctx.clearRect(0, 0, 512, 144);
    ctx.fillStyle = "#111722";
    roundedRect(ctx, 4, 4, 504, 136, 16);
    ctx.fill();
    ctx.strokeStyle = finish ? "#FFBE0B" : accent;
    ctx.lineWidth = 5;
    roundedRect(ctx, 7, 7, 498, 130, 13);
    ctx.stroke();
    if (finish) {
      for (let i = 0; i < 32; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#F7F3E8" : "#111722";
        ctx.fillRect(18 + i * 15, 16, 15, 9);
      }
    } else {
      ctx.fillStyle = accent;
      ctx.fillRect(18, 17, 476, 7);
    }
    ctx.fillStyle = "#FAF6EE";
    ctx.font = 'italic 700 48px "Chakra Petch", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 256, 82);
    texture.needsUpdate = true;
  }

  private buildMountains(): void {
    const makeRidge = (z: number, color: string, height: number, seed: number): void => {
      const shape = new THREE.Shape();
      shape.moveTo(-280, -2);
      const random = seededRandom(seed);
      for (let x = -280; x <= 280; x += 28) {
        const peak = 3 + random() * height + Math.sin(x * 0.035) * height * 0.35;
        shape.lineTo(x, peak);
        shape.lineTo(x + 14, peak * 0.42);
      }
      shape.lineTo(280, -2);
      shape.closePath();
      const material = new THREE.MeshBasicMaterial({ color, depthWrite: false });
      this.mountainMaterials.push(material);
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
      mesh.position.z = z;
      this.mountains.add(mesh);
    };
    makeRidge(-285, THEMES.sunset.ridgeFar, 28, 41);
    makeRidge(-245, THEMES.sunset.ridgeNear, 18, 87);
    this.mountains.position.y = -0.5;
    this.scene.add(this.mountains);
  }

  private buildSkyline(): void {
    const random = seededRandom(2025);
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const width = 5 + random() * 9;
      const height = 12 + random() * 42;
      const depth = 5 + random() * 8;
      const material = new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? "#171B35" : "#101522",
        emissive: i % 3 === 0 ? "#312E81" : "#0F172A",
        emissiveIntensity: 0.45,
        roughness: 0.65,
        metalness: 0.35,
      });
      this.skylineMaterials.push(material);
      const building = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
      building.position.set(side * (18 + random() * 65), height / 2 - 0.5, -100 - random() * 175);
      this.skyline.add(building);
      if (i % 2 === 0) {
        const windowMaterial = new THREE.MeshBasicMaterial({
          color: i % 4 === 0 ? "#22D3EE" : "#FBBF24",
          transparent: true,
          opacity: 0.65,
        });
        for (let floor = 0; floor < 4; floor++) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.18, 0.08), windowMaterial);
          strip.position.set(building.position.x, 3 + floor * 4, building.position.z + depth / 2 + 0.05);
          this.skyline.add(strip);
        }
      }
    }
    this.scene.add(this.skyline);
  }

  private buildWaterLines(): void {
    for (let i = 0; i < 22; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: THEMES.sunset.sun,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      });
      const line = new THREE.Mesh(new THREE.BoxGeometry(1, 0.025, 0.12), material);
      line.position.set(25 + (i % 5) * 9, -0.28, -20 - i * 13);
      this.waterLines.push(line);
      this.scene.add(line);
    }
  }

  private makePalm(): THREE.Group {
    const group = new THREE.Group();
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: "#241C2D", roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.24, 5.8, 6), trunkMaterial);
    trunk.position.y = 2.9;
    group.add(trunk);
    const leafMaterial = new THREE.MeshStandardMaterial({ color: "#17252A", roughness: 0.85 });
    for (let i = 0; i < 7; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.22, 3.2, 4), leafMaterial);
      const angle = (i / 7) * Math.PI * 2;
      leaf.position.set(Math.cos(angle) * 0.85, 5.8 + Math.sin(angle) * 0.25, Math.sin(angle) * 0.85);
      leaf.rotation.z = Math.PI / 2 + Math.cos(angle) * 0.45;
      leaf.rotation.y = angle;
      group.add(leaf);
    }
    return group;
  }

  private makeLamp(): THREE.Group {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.14, 6.5, 6),
      new THREE.MeshStandardMaterial({ color: "#2A2D3D", metalness: 0.65, roughness: 0.4 })
    );
    pole.position.y = 3.25;
    group.add(pole);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.12, 0.12),
      new THREE.MeshStandardMaterial({ color: "#2A2D3D", metalness: 0.65 })
    );
    bar.position.set(0.65, 6.45, 0);
    group.add(bar);
    for (let i = 0; i < 3; i++) {
      const material = new THREE.MeshBasicMaterial({ color: THEMES.sunset.lamp });
      this.lampMaterials.push(material);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), material);
      bulb.position.set(0.1 + i * 0.55, 6.28, 0);
      group.add(bulb);
    }
    return group;
  }

  private makeBoard(label: string, accent: string): THREE.Group {
    const group = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.35, 0.16),
      new THREE.MeshStandardMaterial({ color: "#161821", metalness: 0.45, roughness: 0.5 })
    );
    frame.position.y = 1.65;
    group.add(frame);
    const labelData = this.makeLabelTexture(label, accent);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.55, 1.0),
      new THREE.MeshBasicMaterial({ map: labelData.texture, transparent: true })
    );
    sign.position.set(0, 1.65, 0.09);
    group.add(sign);
    for (const x of [-1.25, 1.25]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 1.2, 0.12),
        new THREE.MeshStandardMaterial({ color: "#2A2D3D" })
      );
      post.position.set(x, 0.6, 0);
      group.add(post);
    }
    return group;
  }

  private buildProps(): void {
    const labels = ["APEX", "REV", "GT", "SPRINT", "NIK RACE"];
    for (const side of [-1, 1]) {
      for (let slot = 0; slot < 12; slot++) {
        const group = new THREE.Group();
        const pattern = (slot + (side > 0 ? 1 : 0)) % 4;
        const palm = pattern === 0 || pattern === 3 ? this.makePalm() : new THREE.Group();
        const lamp = pattern === 1 ? this.makeLamp() : new THREE.Group();
        const board = pattern === 2
          ? this.makeBoard(labels[(slot + (side > 0 ? 2 : 0)) % labels.length], slot % 2 === 0 ? "#FF4D2D" : "#38BDF8")
          : new THREE.Group();
        group.add(palm, lamp, board);
        this.propGroups.push({ group, palm, lamp, board, side, slot });
        this.scene.add(group);
      }
    }
  }

  private makeGantry(label: string, accent: string, finish = false): (typeof this.gantries)[number] {
    const group = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: "#222733", metalness: 0.72, roughness: 0.35 });
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.32), steel);
      post.position.set(side * (ROAD_WIDTH / 2 + 0.65), 3.1, 0);
      group.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.8, 0.28, 0.35), steel);
    beam.position.y = 5.9;
    group.add(beam);
    const labelData = this.makeLabelTexture(label, accent, finish);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(finish ? 8.5 : 7.2, finish ? 2.4 : 2.0),
      new THREE.MeshBasicMaterial({ map: labelData.texture, transparent: true })
    );
    sign.position.set(0, 5.65, 0.22);
    group.add(sign);
    const lights: Array<THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>> = [];
    if (!finish) {
      for (let i = 0; i < 3; i++) {
        const material = new THREE.MeshBasicMaterial({ color: "#3F1D25" });
        const light = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), material);
        light.position.set((i - 1) * 0.85, 4.65, 0.28);
        lights.push(light);
        group.add(light);
      }
    }
    this.scene.add(group);
    return {
      group,
      canvas: labelData.canvas,
      ctx: labelData.ctx,
      texture: labelData.texture,
      label,
      accent,
      finish,
      lights,
    };
  }

  private buildGantries(): void {
    this.gantries.push(this.makeGantry("START", "#FF4D2D"));
    this.gantries.push(this.makeGantry("FINISH", "#FFBE0B", true));
    for (let i = 0; i < 4; i++) this.gantries.push(this.makeGantry(`${100 * (i + 1)}M`, "#FFBE0B"));
  }

  private buildParticlePools(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: "#FFFFFF",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.geometries.particleSphere, material);
      mesh.visible = false;
      this.particlePool.push({ mesh, material, kind: null });
      this.scene.add(mesh);
    }
  }

  private buildSkidPools(): void {
    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: "#080A0F",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.geometries.skid, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.skidPool.push({ mesh, material });
      this.scene.add(mesh);
    }
  }

  private buildDraftLines(): void {
    for (let i = 0; i < 3; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: i === 1 ? "#FFE066" : "#5EEAD4",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.geometries.draft, material);
      mesh.visible = false;
      this.draftLines.push({ mesh, material });
      this.scene.add(mesh);
    }
  }

  private applyTheme(theme: TrackThemeId): void {
    this.theme = theme;
    const palette = THEMES[theme];
    const uniforms = this.sky.material.uniforms;
    (uniforms.topColor.value as THREE.Color).set(palette.skyTop);
    (uniforms.midColor.value as THREE.Color).set(palette.skyMid);
    (uniforms.horizonColor.value as THREE.Color).set(palette.skyHorizon);
    this.renderer.setClearColor(palette.skyTop, 1);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.set(palette.fog);
    this.hemi.color.set(palette.ambient);
    this.hemi.groundColor.set(palette.fog);
    this.sunLight.color.set(palette.sunlight);
    this.sun.material.color.set(palette.sun);
    this.sunHalo.material.color.set(palette.sun);
    this.water.material.color.set(palette.water);
    this.playerLaneGlow.material.color.set(theme === "neon" ? "#22D3EE" : "#38BDF8");
    this.rails.forEach((rail) => rail.material.color.set(palette.rail));
    this.mountainMaterials[0]?.color.set(palette.ridgeFar);
    this.mountainMaterials[1]?.color.set(palette.ridgeNear);
    this.skyline.visible = theme !== "sunset";
    this.skylineMaterials.forEach((material) => {
      material.color.set(theme === "noir" ? "#111111" : theme === "neon" ? "#171B35" : "#252033");
      material.emissive.set(theme === "neon" ? "#312E81" : theme === "noir" ? "#000000" : "#3B2649");
    });
    this.lampMaterials.forEach((material) => material.color.set(palette.lamp));
    this.waterLines.forEach((line) => line.material.color.set(palette.sun));
    this.scene.traverse((object) => {
      if (object.userData.sunBand === true && object instanceof THREE.Mesh) {
        const material = object.material;
        if (!Array.isArray(material) && material instanceof THREE.MeshBasicMaterial) {
          material.color.set(palette.sunBand);
        }
      }
    });

    const oldRoadTexture = this.roadTexture;
    this.roadTexture = this.makeRoadTexture(theme);
    this.road.material.map = this.roadTexture;
    this.road.material.needsUpdate = true;
    oldRoadTexture.dispose();
    this.kerbTextures.forEach((oldTexture, index) => {
      const nextTexture = this.makeKerbTexture(theme);
      this.kerbs[index].material.map = nextTexture;
      this.kerbs[index].material.needsUpdate = true;
      this.kerbTextures[index] = nextTexture;
      oldTexture.dispose();
    });
  }

  private worldZ(worldX: number, engine: TypingRaceEngine): number {
    return -(worldX - engine.cameraX);
  }

  private updateWorld(engine: TypingRaceEngine, hud: HudSnapshot): void {
    const scroll = engine.cameraX;
    this.roadTexture.offset.y = scroll / ROAD_TILE_METERS;
    this.kerbTextures.forEach((texture) => {
      texture.offset.y = scroll / 4;
    });
    this.playerLaneGlow.material.opacity = 0.045 + engine.nitroVisual * 0.12;
    this.sky.material.uniforms.nitro.value = engine.nitroVisual;
    this.sun.position.x = 30 - ((scroll * 0.018) % 18);
    this.sunHalo.position.x = this.sun.position.x;
    this.scene.children.forEach((object) => {
      if (object.userData.sunBand === true) object.position.x = this.sun.position.x;
    });
    this.mountains.position.x = -((scroll * 0.12) % 28);
    this.skyline.position.x = -((scroll * 0.08) % 18);

    this.waterLines.forEach((line, index) => {
      const period = 260;
      const z = -20 - ((index * 13 + scroll * 0.7) % period);
      line.position.z = z;
      line.position.x = 25 + (index % 5) * 9 + Math.sin(engine.worldTime * 2 + index) * 2;
      line.scale.x = 0.7 + Math.sin(engine.worldTime * 3 + index * 1.7) * 0.35;
      line.material.opacity = 0.1 + (Math.sin(engine.worldTime * 4 + index) + 1) * 0.07;
    });

    const base = Math.floor(scroll / PROP_SPACING);
    for (const prop of this.propGroups) {
      const world = (base + prop.slot - 6) * PROP_SPACING;
      const z = this.worldZ(world, engine);
      prop.group.position.set(prop.side * (ROAD_WIDTH / 2 + 5.5), 0, z);
      const cameraDistance = Math.hypot(
        z - this.camera.position.z,
        prop.group.position.x - this.camera.position.x
      );
      prop.group.visible =
        z < 55 &&
        z > -230 &&
        cameraDistance > 16 &&
        !(engine.phase === "start" && z > -35);
      const pattern = (prop.slot + (prop.side > 0 ? 1 : 0)) % 4;
      prop.palm.visible = pattern === 0 || pattern === 3;
      prop.lamp.visible = pattern === 1;
      prop.board.visible = pattern === 2;
      if (prop.palm.visible) prop.palm.rotation.z = Math.sin(engine.worldTime * 1.4 + prop.slot) * 0.025;
    }

    for (let i = 0; i < this.posts.length; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const index = Math.floor(i / 2);
      const world = (Math.floor(scroll / 12) + index - 10) * 12;
      const z = this.worldZ(world, engine);
      const post = this.posts[i];
      post.position.set(side * (ROAD_WIDTH / 2 + 1.15), 0.42, z);
      post.visible = z < 60 && z > -260;
    }

    const startGantry = this.gantries[0];
    const finishGantry = this.gantries[1];
    if (startGantry) {
      startGantry.group.visible = engine.phase !== "start" && this.worldZ(2.9, engine) > -280;
      startGantry.group.position.z = this.worldZ(2.9, engine);
      this.updateCountdownLights(startGantry, engine, hud);
    }
    if (finishGantry) {
      const target = DIFFICULTIES[engine.difficulty].distanceMeters;
      finishGantry.group.visible = engine.mode === "gp" && engine.phase !== "start";
      finishGantry.group.position.z = this.worldZ(target, engine);
    }

    const target = DIFFICULTIES[engine.difficulty].distanceMeters;
    const markers: Array<{ distance: number; label: string; accent: string; finish: boolean }> = [];
    if (engine.mode === "gp") {
      for (let distance = 100; distance < target; distance += 100) {
        markers.push({ distance, label: `${target - distance}M TO GO`, accent: "#FFBE0B", finish: false });
      }
      if (target >= 150 && (target - 50) % 100 !== 0) {
        markers.push({ distance: target - 50, label: "FINAL 50M", accent: "#FB7185", finish: false });
      }
    } else {
      const first = Math.max(100, Math.floor((scroll - 20) / 100) * 100);
      for (let distance = first; distance <= first + 200; distance += 100) {
        markers.push({ distance, label: `${distance}M`, accent: "#2DD4BF", finish: false });
      }
    }
    for (let i = 2; i < this.gantries.length; i++) {
      const gantry = this.gantries[i];
      const marker = markers[i - 2];
      if (!marker || engine.phase === "start") {
        gantry.group.visible = false;
        continue;
      }
      const z = this.worldZ(marker.distance, engine);
      gantry.group.visible = z < 65 && z > -280;
      gantry.group.position.z = z;
      if (gantry.label !== marker.label || gantry.accent !== marker.accent) {
        gantry.label = marker.label;
        gantry.accent = marker.accent;
        this.paintLabel(gantry.ctx, gantry.texture, marker.label, marker.accent, marker.finish);
      }
    }

    this.startStrip.visible = engine.phase !== "start";
    this.startStrip.position.z = this.worldZ(0, engine);
    this.finishStrip.visible = engine.mode === "gp" && engine.phase !== "start";
    this.finishStrip.position.z = this.worldZ(target, engine);
    this.updateSkids(engine);
    this.updateDraft(engine);
  }

  private updateCountdownLights(
    gantry: (typeof this.gantries)[number],
    engine: TypingRaceEngine,
    hud: HudSnapshot
  ): void {
    gantry.lights.forEach((light, index) => {
      const active =
        engine.phase === "countdown"
          ? index < 4 - hud.countdownStep
          : engine.phase === "racing" && hud.goBannerActive;
      const go = engine.phase === "racing" && hud.goBannerActive;
      light.material.color.set(active ? (go ? "#4ADE80" : "#FF4D5E") : "#3F1D25");
      light.scale.setScalar(active ? 1.25 : 1);
    });
  }

  private updateCars(engine: TypingRaceEngine): void {
    const liveIds = new Set<string>();
    for (const racer of engine.racers) {
      liveIds.add(racer.id);
      const liveryKey = JSON.stringify(racer.livery);
      let car = this.cars.get(racer.id);
      if (car && car.liveryKey !== liveryKey) {
        this.scene.remove(car.group);
        disposeObject(car.group);
        this.cars.delete(racer.id);
        car = undefined;
      }
      if (!car) {
        car = this.createCar(racer.livery);
        this.cars.set(racer.id, car);
        this.scene.add(car.group);
      }
      const z = this.worldZ(racer.x, engine);
      const bob = Math.sin(racer.bobPhase) * 0.035;
      car.group.position.set(laneX(racer.lane), bob, z);
      car.group.rotation.x = racer.pitch;
      car.group.rotation.z = Math.sin(racer.bobPhase * 0.5) * 0.008;
      car.group.visible = z < 75 && z > -190;
      car.wheels.forEach((wheel) => {
        wheel.rotation.x = -racer.x / 0.43;
      });
      const nitro = racer.isPlayer ? engine.nitroVisual : 0;
      car.flames.forEach((flame, index) => {
        const intensity = racer.exhaustIntensity + nitro * 0.8;
        const length = (0.35 + intensity * (nitro > 0.1 ? 1.25 : 0.65)) *
          (0.88 + Math.sin(engine.worldTime * 58 + index * 2 + racer.lane) * 0.12);
        flame.visible = intensity > 0.26;
        flame.scale.set(0.75 + nitro * 0.35, length, 0.75 + nitro * 0.35);
        flame.position.z = 2.35 + length / 2;
        flame.material.color.set(
          nitro > 0.1 ? (index === 0 ? "#E0F2FE" : "#38BDF8") : racer.isPlayer ? racer.livery.glow : "#FFBE0B"
        );
        flame.material.opacity = clamp(0.25 + intensity * 0.45, 0, 0.9);
      });
      car.tailMaterial.emissiveIntensity = racer.hitFlash > 0 ? 5 : 2.2 + racer.displayVx * 0.025;
      car.tailMaterial.color.set(racer.hitFlash > 0 ? "#FFFFFF" : "#FF3B56");
      car.auraMaterial.opacity = racer.isPlayer ? 0.16 + nitro * 0.38 : 0.1;
      car.auraMaterial.color.set(nitro > 0.1 ? "#38BDF8" : racer.livery.glow);
    }
    for (const [id, car] of this.cars) {
      if (!liveIds.has(id)) {
        this.scene.remove(car.group);
        disposeObject(car.group);
        this.cars.delete(id);
      }
    }

    const showGhost = engine.phase === "racing" && engine.ghostEnabled && engine.ghostX !== null;
    if (showGhost && engine.ghostX !== null) {
      const liveryKey = JSON.stringify(engine.playerLivery);
      if (!this.ghostCar || this.ghostCar.liveryKey !== liveryKey) {
        if (this.ghostCar) {
          this.scene.remove(this.ghostCar.group);
          disposeObject(this.ghostCar.group);
        }
        this.ghostCar = this.createCar(engine.playerLivery, true);
        this.ghostCar.liveryKey = liveryKey;
        this.scene.add(this.ghostCar.group);
      }
      const ghost = this.ghostCar;
      ghost.group.position.set(laneX(PLAYER_LANE), 0.04 + Math.sin(engine.worldTime * 5) * 0.025, this.worldZ(engine.ghostX, engine));
      ghost.group.visible = true;
      ghost.wheels.forEach((wheel) => {
        wheel.rotation.x = -engine.ghostX! / 0.43;
      });
      ghost.flames.forEach((flame) => {
        flame.visible = false;
      });
      ghost.auraMaterial.opacity = 0.32;
      ghost.auraMaterial.color.set("#A5F3FC");
    } else if (this.ghostCar) {
      this.ghostCar.group.visible = false;
    }
  }

  private createCar(livery: CarLivery, ghost = false): (typeof this.cars extends Map<string, infer T> ? T : never) {
    const group = new THREE.Group();
    const wheels: THREE.Group[] = [];
    const flames: Array<THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>> = [];
    const materials: Array<THREE.MeshStandardMaterial | THREE.MeshBasicMaterial> = [];
    const standard = (
      color: string,
      metalness = 0.45,
      roughness = 0.35,
      emissive = "#000000"
    ): THREE.MeshStandardMaterial => {
      const material = new THREE.MeshStandardMaterial({
        color,
        metalness,
        roughness,
        emissive,
        emissiveIntensity: emissive === "#000000" ? 0 : 0.45,
      });
      materials.push(material);
      return material;
    };
    const basic = (color: string, opacity = 1): THREE.MeshBasicMaterial => {
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity >= 1,
        side: THREE.DoubleSide,
      });
      materials.push(material);
      return material;
    };

    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-2.35, 0.28);
    bodyShape.lineTo(-2.25, 0.82);
    bodyShape.lineTo(-1.25, 1.0);
    bodyShape.lineTo(-0.25, 1.22);
    bodyShape.lineTo(1.15, 1.02);
    bodyShape.lineTo(2.15, 0.72);
    bodyShape.lineTo(2.4, 0.32);
    bodyShape.lineTo(2.25, 0.18);
    bodyShape.lineTo(-2.2, 0.18);
    bodyShape.closePath();
    const bodyGeometry = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 1.85,
      bevelEnabled: true,
      bevelSize: 0.07,
      bevelThickness: 0.07,
      bevelSegments: 2,
      steps: 1,
    });
    bodyGeometry.translate(0, 0, -0.925);
    bodyGeometry.rotateY(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeometry, standard(livery.body, 0.72, 0.24));
    group.add(body);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.22, 4.15), basic(livery.bodyShade));
    chassis.position.y = 0.25;
    group.add(chassis);

    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 8),
      standard("#101B2D", 0.82, 0.12, "#07111F")
    );
    canopy.scale.set(0.72, 0.38, 1.02);
    canopy.position.set(0, 1.16, 0.12);
    group.add(canopy);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.055, 1.0), basic(livery.bodyHighlight));
    roof.position.set(0, 1.51, 0.18);
    group.add(roof);

    const stripeMaterial = basic(livery.stripe);
    const stripeSpecs: Array<{ x: number; width: number }> =
      livery.stripeStyle === "twin"
        ? [{ x: -0.28, width: 0.2 }, { x: 0.28, width: 0.2 }]
        : livery.stripeStyle === "center"
          ? [{ x: 0, width: 0.34 }]
          : livery.stripeStyle === "offset"
            ? [{ x: 0.43, width: 0.13 }, { x: 0.65, width: 0.08 }]
            : [];
    for (const stripe of stripeSpecs) {
      const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(stripe.width, 0.025, 1.65), stripeMaterial);
      hoodStripe.position.set(stripe.x, 0.93, -1.25);
      hoodStripe.rotation.x = -0.22;
      group.add(hoodStripe);
      const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(stripe.width, 0.025, 0.92), stripeMaterial);
      roofStripe.position.set(stripe.x, 1.55, 0.18);
      group.add(roofStripe);
      const rearStripe = new THREE.Mesh(new THREE.BoxGeometry(stripe.width, 0.025, 0.72), stripeMaterial);
      rearStripe.position.set(stripe.x, 1.035, 1.25);
      group.add(rearStripe);
    }
    const accentMaterial = basic(livery.accent);
    for (const side of [-1, 1]) {
      const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 2.8), accentMaterial);
      sideStripe.position.set(side * 0.96, 0.57, 0);
      group.add(sideStripe);
    }

    const tireMaterial = basic("#10131A");
    const rimMaterial = basic("#A8B3C6");
    for (const z of [-1.45, 1.45]) {
      for (const x of [-1.0, 1.0]) {
        const wheel = new THREE.Group();
        wheel.position.set(x, 0.43, z);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.28, 16), tireMaterial);
        tire.rotation.z = Math.PI / 2;
        wheel.add(tire);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.29, 12), rimMaterial);
        rim.rotation.z = Math.PI / 2;
        wheel.add(rim);
        wheels.push(wheel);
        group.add(wheel);
      }
    }

    const wingMaterial = basic(livery.wing);
    const wingY = livery.wingStyle === "ducktail" ? 0.88 : livery.wingStyle === "swan" ? 1.52 : 1.35;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.12, livery.wingStyle === "ducktail" ? 0.35 : 0.5), wingMaterial);
    wing.position.set(0, wingY, livery.wingStyle === "ducktail" ? 2.05 : 1.85);
    group.add(wing);
    if (livery.wingStyle !== "ducktail") {
      for (const x of [-0.72, 0.72]) {
        const support = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.12), wingMaterial);
        support.position.set(x, wingY - 0.34, 1.72);
        support.rotation.x = livery.wingStyle === "swan" ? -0.25 : 0;
        group.add(support);
      }
    }
    for (const x of [-1.12, 1.12]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.58), wingMaterial);
      endplate.position.set(x, wingY, 1.85);
      group.add(endplate);
    }
    const wingAccent = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.035, 0.52), accentMaterial);
    wingAccent.position.set(0, wingY + 0.08, 1.85);
    group.add(wingAccent);

    const headlightMaterial = basic("#FFFDF2");
    for (const x of [-0.62, 0.62]) {
      const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.07), headlightMaterial);
      headlight.position.set(x, 0.65, -2.36);
      group.add(headlight);
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.72, 7, 12, 1, true),
        basic("#FFF4CC", 0.025)
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(x, 0.32, -5.8);
      group.add(beam);
    }
    const tailMaterial = standard("#FF3B56", 0.25, 0.25, "#FF3B56");
    tailMaterial.emissiveIntensity = 2.2;
    for (const x of [-0.62, 0.62]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.07), tailMaterial);
      tail.position.set(x, 0.62, 2.36);
      group.add(tail);
    }

    for (const x of [-0.42, 0.42]) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 1, 8),
        basic(livery.glow, 0.65)
      );
      flame.rotation.x = Math.PI / 2;
      flame.position.set(x, 0.38, 2.8);
      flames.push(flame);
      group.add(flame);
    }

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24),
      basic("#05070C", 0.38)
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.25, 2.35, 1);
    shadow.position.y = 0.025;
    shadow.userData.role = "shadow";
    group.add(shadow);
    const auraMaterial = basic(livery.glow, 0.16);
    const aura = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.025, 6, 32), auraMaterial);
    aura.rotation.x = Math.PI / 2;
    aura.scale.set(1, 1.65, 1);
    aura.position.y = 0.04;
    aura.userData.role = "aura";
    group.add(aura);

    if (ghost) {
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || object.userData.role === "shadow") return;
        const material = object.material;
        if (Array.isArray(material)) return;
        if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshBasicMaterial) {
          material.wireframe = true;
          material.transparent = true;
          material.opacity = object.userData.role === "aura" ? 0.5 : 0.24;
          material.depthWrite = false;
          material.color.set("#A5F3FC");
          if (material instanceof THREE.MeshStandardMaterial) material.emissive.set("#155E75");
        }
      });
    }

    return { group, liveryKey: JSON.stringify(livery), wheels, flames, tailMaterial, auraMaterial };
  }

  private updateParticles(engine: TypingRaceEngine): void {
    for (let i = 0; i < this.particlePool.length; i++) {
      const pool = this.particlePool[i];
      const particle = engine.particles[i];
      if (!particle) {
        pool.mesh.visible = false;
        continue;
      }
      this.updateParticleMesh(pool, particle, engine);
    }
  }

  private updateParticleMesh(pool: ParticleMesh, p: Particle, engine: TypingRaceEngine): void {
    const mesh = pool.mesh;
    const z = this.worldZ(p.x, engine);
    const t = clamp(p.life / Math.max(0.001, p.maxLife), 0, 1);
    const fade = 1 - t;
    mesh.visible = z < 45 && z > -170;
    if (!mesh.visible) return;
    if (pool.kind !== p.kind) {
      mesh.geometry =
        p.kind === "ring"
          ? this.geometries.particleRing
          : p.kind === "confetti" || p.kind === "spark" || p.kind === "nitro"
            ? this.geometries.particleBox
            : this.geometries.particleSphere;
      pool.kind = p.kind;
    }
    mesh.position.z = z;
    mesh.rotation.set(p.rotation, p.rotation * 0.7, p.rotation);
    pool.material.color.set(p.color);
    pool.material.opacity =
      p.alpha * fade * (p.kind === "smoke" ? fade * 0.22 : 1);
    if (p.kind === "confetti") {
      const lane = clamp(p.y / 4, 0, 1);
      mesh.position.x = laneX(PLAYER_LANE) + Math.sin(p.rotation) * 7;
      mesh.position.y = 6 - lane * 5.6;
      mesh.scale.set(p.size * 0.055, p.size * 0.025, p.size * 0.055);
    } else {
      const lane = clamp(p.y - 0.5, -0.5, 4.5);
      mesh.position.x = laneX(lane);
      if (p.kind === "smoke") {
        mesh.position.y = 0.18 + t * 0.8;
        const size = p.size * 0.045;
        mesh.scale.set(size, size, size);
      } else if (p.kind === "ring") {
        mesh.position.y = 0.08;
        mesh.rotation.set(Math.PI / 2, 0, p.rotation);
        const size = p.size * 0.12;
        mesh.scale.set(size, size, size);
      } else if (p.kind === "spark" || p.kind === "nitro") {
        mesh.position.y = 0.28 + Math.sin(p.rotation + t * 4) * 0.15;
        mesh.scale.set(p.size * 0.035, p.size * 0.035, p.size * 0.12);
      } else {
        mesh.position.y = 0.28 + t * 0.35;
        const size = Math.max(0.04, p.size * 0.045 * fade);
        mesh.scale.set(size, size, size);
      }
    }
  }

  private updateSkids(engine: TypingRaceEngine): void {
    for (let i = 0; i < this.skidPool.length; i++) {
      const pool = this.skidPool[i];
      const mark = engine.skidMarks[i];
      if (!mark) {
        pool.mesh.visible = false;
        continue;
      }
      const z1 = this.worldZ(mark.x1, engine);
      const z2 = this.worldZ(mark.x2, engine);
      const length = Math.max(0.05, Math.abs(z2 - z1));
      pool.mesh.visible = true;
      pool.mesh.position.set(laneX(mark.lane + mark.offset), 0.022, (z1 + z2) / 2);
      pool.mesh.scale.set(0.16, length, 1);
      pool.material.opacity = mark.alpha;
    }
  }

  private updateDraft(engine: TypingRaceEngine): void {
    const target = engine.draftTarget;
    const player = engine.getPlayer();
    if (!target || engine.draftIntensity < 0.04) {
      this.draftLines.forEach((line) => {
        line.mesh.visible = false;
      });
      return;
    }
    const playerX = laneX(player.lane);
    const targetX = laneX(target.lane);
    const playerZ = -2.45;
    const targetZ = this.worldZ(target.x, engine) + 2.35;
    const dz = targetZ - playerZ;
    const length = Math.max(0.1, Math.abs(dz));
    this.draftLines.forEach((line, index) => {
      const offset = (index - 1) * 0.28;
      const dx = targetX - playerX;
      line.mesh.visible = length > 1;
      line.mesh.position.set((playerX + targetX) / 2 + offset, 0.18 + index * 0.02, (playerZ + targetZ) / 2);
      line.mesh.scale.set(index === 1 ? 0.16 : 0.1, 0.035, length);
      line.mesh.rotation.y = Math.atan2(dx, dz);
      line.material.opacity = engine.draftIntensity * (index === 1 ? 0.78 : 0.48);
    });
  }

  private updateCamera(engine: TypingRaceEngine, dt: number): void {
    const player = engine.getPlayer();
    const px = laneX(player.lane);
    const speed = Math.max(0, player.displayVx);
    const narrow = this.width < 640;
    let fov = narrow ? 68 : 58;
    const smoothing = 1 - Math.exp(-Math.max(0.001, dt) * 7);

    if (engine.phase === "start") {
      if (this.viewMode === "3d-side") {
        this.cameraTarget.set(px + (narrow ? 9 : 12), narrow ? 7.2 : 8.4, narrow ? 9 : 11);
        this.lookTarget.set(px - 1.5, 0.45, -12);
        fov = narrow ? 72 : 63;
      } else {
        const angle = engine.worldTime * 0.28;
        this.cameraTarget.set(px + Math.sin(angle) * (narrow ? 5 : 8), 3.8 + Math.sin(angle * 0.7) * 0.45, 8.5 + Math.cos(angle) * 2.5);
        this.lookTarget.set(px, 0.75, -5);
        fov = narrow ? 64 : 56;
      }
    } else if (engine.phase === "countdown") {
      this.cameraTarget.set(px + (this.viewMode === "3d-side" ? 10 : 3.2), this.viewMode === "3d-side" ? 7.5 : 2.35, this.viewMode === "3d-side" ? 10 : 7.2);
      this.lookTarget.set(px, 0.72, -5);
      fov = narrow ? 68 : 58;
    } else if (engine.phase === "finished") {
      const angle = engine.worldTime * 0.35;
      this.cameraTarget.set(px + Math.sin(angle) * 8, 4.1 + Math.sin(angle * 0.8) * 0.6, Math.cos(angle) * 8);
      this.lookTarget.set(px, 0.7, -2);
      fov = narrow ? 66 : 58;
    } else if (this.viewMode === "3d-side") {
      this.cameraTarget.set(px + (narrow ? 9 : 12), narrow ? 7.2 : 8.4, narrow ? 9 : 11);
      this.lookTarget.set(px - 1.5, 0.45, -12);
      fov = narrow ? 72 : 63;
    } else {
      const distance = narrow ? 7.4 : 8.8 + Math.min(2.2, speed * 0.035);
      this.cameraTarget.set(px * 0.82, narrow ? 2.8 : 3.35, distance);
      this.lookTarget.set(px, 0.72, -13 - Math.min(5, speed * 0.08));
      fov += clamp((speed - 10) * 0.22, 0, 7) + engine.nitroVisual * 5 + engine.cameraZoomPulse * 4;
    }

    this.cameraTarget.x += engine.shakeX * 0.025;
    this.cameraTarget.y += engine.shakeY * 0.018;
    this.camera.position.lerp(this.cameraTarget, smoothing);
    this.cameraLook.lerp(this.lookTarget, smoothing);
    this.camera.lookAt(this.cameraLook);
    this.camera.rotation.z += engine.shakeAngle;
    const nextFov = clamp(fov, 45, 82);
    if (Math.abs(this.camera.fov - nextFov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private project(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    this.projection.set(x, y, z).project(this.camera);
    return {
      x: (this.projection.x * 0.5 + 0.5) * this.width,
      y: (-this.projection.y * 0.5 + 0.5) * this.height,
      visible: this.projection.z > -1 && this.projection.z < 1,
    };
  }

  private drawOverlay(engine: TypingRaceEngine): void {
    const ctx = this.overlayCtx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    const player = engine.getPlayer();

    if (engine.phase !== "start") {
      for (const racer of engine.racers) {
        const z = this.worldZ(racer.x, engine);
        if (z > 45 || z < -150) continue;
        const point = this.project(laneX(racer.lane), 1.85, z);
        if (!point.visible || point.x < -80 || point.x > this.width + 80 || point.y < 45 || point.y > this.height + 50) continue;
        const label = racer.isPlayer ? "YOU" : racer.name;
        const fontSize = clamp(this.width / 85, 9, 12);
        ctx.font = `italic 700 ${fontSize}px "Chakra Petch", sans-serif`;
        const textWidth = ctx.measureText(label).width;
        const pillWidth = textWidth + 18;
        const pillHeight = fontSize + 9;
        const x = clamp(point.x - pillWidth / 2, 5, this.width - pillWidth - 5);
        const y = point.y - pillHeight - 5;
        ctx.save();
        ctx.globalAlpha = racer.isPlayer ? 0.96 : 0.82;
        ctx.fillStyle = racer.livery.badgeBg;
        roundedRect(ctx, x, y, pillWidth, pillHeight, 4);
        ctx.fill();
        if (racer.isPlayer) {
          ctx.strokeStyle = "#FFF7E8";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.fillStyle = racer.livery.badgeText;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, x + pillWidth / 2, y + pillHeight / 2 + 0.5);
        ctx.restore();
        if (!racer.isPlayer) {
          const gap = Math.round(racer.x - player.x);
          if (gap > 3) {
            ctx.save();
            ctx.font = `700 ${Math.max(8, fontSize - 2)}px "JetBrains Mono", monospace`;
            ctx.textAlign = "center";
            ctx.fillStyle = "rgba(255,255,255,0.7)";
            ctx.fillText(`+${gap}m`, point.x, y - 5);
            ctx.restore();
          }
          if (!racer.isPlayer && RIVAL_NUMBERS[racer.lane]) {
            // The roof number is also useful in the broadcast camera, where badges can overlap.
            ctx.save();
            ctx.globalAlpha = 0.5;
            ctx.font = `700 ${Math.max(8, fontSize - 1)}px "Chakra Petch", sans-serif`;
            ctx.textAlign = "center";
            ctx.fillStyle = racer.livery.badgeText;
            ctx.fillText(RIVAL_NUMBERS[racer.lane], point.x, point.y + 15);
            ctx.restore();
          }
        }
      }

      if (engine.ghostX !== null && engine.ghostEnabled && engine.phase === "racing") {
        const ghostPoint = this.project(laneX(PLAYER_LANE), 1.9, this.worldZ(engine.ghostX, engine));
        if (ghostPoint.visible) {
          ctx.save();
          ctx.globalAlpha = 0.75;
          ctx.font = 'italic 700 10px "Chakra Petch", sans-serif';
          ctx.textAlign = "center";
          ctx.fillStyle = "#A5F3FC";
          ctx.fillText("PB GHOST", ghostPoint.x, ghostPoint.y - 12);
          ctx.restore();
        }
      }

      for (const callout of engine.callouts) {
        const t = callout.life / callout.maxLife;
        const alpha = t < 0.14 ? t / 0.14 : Math.max(0, 1 - Math.pow((t - 0.14) / 0.86, 1.8));
        const point = this.project(
          laneX(callout.y - 0.5),
          1.65 + t * 0.8,
          this.worldZ(callout.x, engine)
        );
        if (!point.visible) continue;
        const x = clamp(point.x, 75, this.width - 75);
        const y = Math.max(65, point.y);
        const pop = t < 0.16 ? 0.72 + (t / 0.16) * 0.38 : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.scale(callout.scale * pop, callout.scale * pop);
        ctx.font = 'italic 700 14px "Chakra Petch", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(12,15,23,0.92)";
        ctx.strokeText(callout.text, 0, 0);
        ctx.fillStyle = callout.color;
        ctx.fillText(callout.text, 0, 0);
        if (callout.subtext) {
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.lineWidth = 3;
          ctx.strokeText(callout.subtext, 0, 15);
          ctx.fillStyle = callout.accent;
          ctx.fillText(callout.subtext, 0, 15);
        }
        ctx.restore();
      }
    }

    const speedFactor = engine.phase === "racing" ? clamp((player.displayVx - 12) / 19, 0, 1) : 0;
    const intensity = Math.max(speedFactor * 0.55, engine.nitroVisual);
    if (intensity > 0.04) {
      ctx.save();
      const cx = this.width / 2;
      const cy = this.height * 0.46;
      const count = Math.floor(10 + intensity * 18);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + Math.sin(i * 17.3) * 0.08;
        const radius = Math.max(this.width, this.height) * (0.32 + (i % 5) * 0.035);
        const length = (35 + (i % 4) * 24) * (0.6 + intensity * 0.9);
        const x1 = cx + Math.cos(angle) * radius;
        const y1 = cy + Math.sin(angle) * radius;
        const x2 = cx + Math.cos(angle) * (radius + length);
        const y2 = cy + Math.sin(angle) * (radius + length);
        ctx.strokeStyle = engine.nitroVisual > 0.3 && i % 2 === 0
          ? `rgba(125,211,252,${0.32 * intensity})`
          : `rgba(255,240,205,${0.22 * intensity})`;
        ctx.lineWidth = engine.nitroVisual > 0.3 ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (engine.nitroVisual > 0.02) {
      const vignette = ctx.createRadialGradient(
        this.width / 2,
        this.height / 2,
        Math.min(this.width, this.height) * 0.3,
        this.width / 2,
        this.height / 2,
        Math.max(this.width, this.height) * 0.72
      );
      vignette.addColorStop(0, "rgba(56,189,248,0)");
      vignette.addColorStop(1, `rgba(14,165,233,${engine.nitroVisual * 0.22})`);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    if (engine.finishBannerFlash > 0.01) {
      ctx.fillStyle = `rgba(255,247,224,${engine.finishBannerFlash * 0.38})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }
}
