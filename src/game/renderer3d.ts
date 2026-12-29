import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { AfterimagePass } from "three/examples/jsm/postprocessing/AfterimagePass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { DIFFICULTIES, PLAYER_LANE } from "./constants";
import { createEnvironmentTexture, createNoiseNormalTexture, getBlobShadowTexture, getRadialGlowTexture, getTreadBumpTexture } from "./visualFx";
import type { TypingRaceEngine } from "./engine";
import type { CarLivery, Particle, RacerState, TrackThemeId } from "./types";

const LANE_WIDTH = 3.1;
const ROAD_WIDTH = LANE_WIDTH * 4 + 1.2;
const ROAD_LENGTH = 360;
const KERB_SEG_LEN = 2.4;
const KERB_COUNT = 120;
const PROP_SPACING = 22;
const PROP_COUNT = 16;
const RIDGE_SPACING = 26;
const RIDGE_COUNT = 14;
const MAX_PARTICLE_MESHES = 240;

const SANS_FONT =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

interface Theme3DConfig {
  fogColor: number;
  fogDensity: number;
  skyStops: [string, string, string, string];
  sunColor: string;
  sunGlow: string;
  groundColor: number;
  asphaltBase: string;
  kerbA: number;
  kerbB: number;
  railColor: number;
  laneLineColor: number;
  playerGlowColor: number;
  ridgeFar: number;
  ridgeNear: number;
  lampColor: number;
  ambientColor: number;
  ambientIntensity: number;
  dirColor: number;
  dirIntensity: number;
}

const THEME_3D: Record<TrackThemeId, Theme3DConfig> = {
  sunset: {
    fogColor: 0x2b1b3d,
    fogDensity: 0.0095,
    skyStops: ["#12162E", "#3B224B", "#B3464E", "#FFAE66"],
    sunColor: "#FFE8A3",
    sunGlow: "#FF7847",
    groundColor: 0x1b1826,
    asphaltBase: "#1E222C",
    kerbA: 0xe63946,
    kerbB: 0xf7f3e8,
    railColor: 0x525a6c,
    laneLineColor: 0xf7f3e8,
    playerGlowColor: 0xff7847,
    ridgeFar: 0x3b2649,
    ridgeNear: 0x251a36,
    lampColor: 0xffdf99,
    ambientColor: 0xffd7ba,
    ambientIntensity: 0.9,
    dirColor: 0xffc68a,
    dirIntensity: 1.9,
  },
  noir: {
    fogColor: 0x0b0b0b,
    fogDensity: 0.0105,
    skyStops: ["#020202", "#101010", "#262626", "#585858"],
    sunColor: "#FFFFFF",
    sunGlow: "#D4D4D4",
    groundColor: 0x070707,
    asphaltBase: "#171717",
    kerbA: 0x121212,
    kerbB: 0xf5f5f5,
    railColor: 0x525252,
    laneLineColor: 0xffffff,
    playerGlowColor: 0xffffff,
    ridgeFar: 0x1c1c1c,
    ridgeNear: 0x101010,
    lampColor: 0xffffff,
    ambientColor: 0xe5e5e5,
    ambientIntensity: 0.85,
    dirColor: 0xffffff,
    dirIntensity: 1.85,
  },
  neon: {
    fogColor: 0x0a0d26,
    fogDensity: 0.0095,
    skyStops: ["#050714", "#17113D", "#4C1D95", "#06B6D4"],
    sunColor: "#ECFEFF",
    sunGlow: "#22D3EE",
    groundColor: 0x090b1d,
    asphaltBase: "#13172B",
    kerbA: 0x0891b2,
    kerbB: 0xecfeff,
    railColor: 0x3b446b,
    laneLineColor: 0x67e8f9,
    playerGlowColor: 0x22d3ee,
    ridgeFar: 0x1e1b4b,
    ridgeNear: 0x110f2e,
    lampColor: 0x67e8f9,
    ambientColor: 0xc4b5fd,
    ambientIntensity: 0.9,
    dirColor: 0xa5f3fc,
    dirIntensity: 1.9,
  },
};

function laneToWorldX(lane: number): number {
  return (lane - 1.5) * LANE_WIDTH;
}

interface Car3DParts {
  root: THREE.Group;
  chassis: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  shadeMat: THREE.MeshStandardMaterial;
  stripeMat: THREE.MeshBasicMaterial;
  accentMat: THREE.MeshStandardMaterial;
  wingMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshBasicMaterial;
  underGlowMat: THREE.MeshBasicMaterial;
  neonPoolMat: THREE.MeshBasicMaterial;
  stripeMeshes: THREE.Mesh[];
  wingGt: THREE.Group;
  wingSwan: THREE.Group;
  wingDuck: THREE.Group;
  flames: THREE.Mesh[];
  flameMats: THREE.MeshBasicMaterial[];
  wheels: THREE.Mesh[];
  badgeSprite: THREE.Sprite;
  badgeCanvas: HTMLCanvasElement;
  badgeTex: THREE.CanvasTexture;
  lastBadgeText: string;
  lastLiverySig: string;
  suspension: number;
  suspensionVel: number;
  prevVx: number;
}

interface Gantry3D {
  group: THREE.Group;
  boardMat: THREE.MeshBasicMaterial;
  boardTex: THREE.CanvasTexture;
  boardCanvas: HTMLCanvasElement;
  lastLabel: string;
}

export class RaceRenderer3D {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private currentTheme: TrackThemeId | null = null;
  private webglFailed = false;

  private ambientLight: THREE.AmbientLight;
  private dirLight: THREE.DirectionalLight;
  private nitroLight: THREE.PointLight;

  private skyPlane: THREE.Mesh;
  private skyTex: THREE.CanvasTexture | null = null;
  private groundMesh: THREE.Mesh;
  private roadMesh: THREE.Mesh;
  private roadTex: THREE.CanvasTexture | null = null;
  private playerLaneStrip: THREE.Mesh;
  private finishStripMesh: THREE.Mesh;
  private startLineMesh: THREE.Mesh;
  private laneDashes: THREE.Mesh[] = [];
  private kerbsLeft: THREE.Mesh[] = [];
  private kerbsRight: THREE.Mesh[] = [];
  private railsLeft: THREE.Mesh[] = [];
  private railsRight: THREE.Mesh[] = [];

  private propsLeft: THREE.Group[] = [];
  private propsRight: THREE.Group[] = [];
  private ridgesLeft: THREE.Mesh[] = [];
  private ridgesRight: THREE.Mesh[] = [];
  private ridgeMatsFar: THREE.MeshStandardMaterial[] = [];
  private ridgeMatsNear: THREE.MeshStandardMaterial[] = [];
  private lampBulbMats: THREE.MeshBasicMaterial[] = [];

  private kerbMatA: THREE.MeshStandardMaterial;
  private kerbMatB: THREE.MeshStandardMaterial;
  private railMat: THREE.MeshStandardMaterial;
  private laneLineMat: THREE.MeshBasicMaterial;
  private playerGlowMat: THREE.MeshBasicMaterial;

  private carMap = new Map<string, Car3DParts>();
  private roadNormalTex: THREE.CanvasTexture | null = null;
  private envTex: THREE.CanvasTexture | null = null;
  private prevTime = 0;
  private composer: EffectComposer | null = null;
  private afterimagePass: AfterimagePass | null = null;
  private ghostGroup: THREE.Group;
  private ghostMat: THREE.MeshBasicMaterial;
  private slipstreamGroup: THREE.Group;
  private slipstreamLines: THREE.Line[] = [];

  private gantries: Gantry3D[] = [];
  private particlePool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private projVec = new THREE.Vector3();
  private lastViewportW = 0;
  private lastViewportH = 0;
  private lastCameraAspect = Number.NaN;
  private lastCameraFov = Number.NaN;

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.2, 420);

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "high-performance",
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      // HDRI-style painted environment so the clearcoat paint picks up warm
      // sky/sun reflections. Regenerated per theme in applyTheme(); the
      // initial sunset map is built after this constructor body.
      this.scene.environmentIntensity = 0.55;
      // Motion-blur trails via afterimage feedback buffer (damp scaled by speed)
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.afterimagePass = new AfterimagePass(0.0);
      this.composer.addPass(this.afterimagePass);
      this.composer.addPass(new OutputPass());
    } catch {
      this.webglFailed = true;
      this.renderer = null;
    }

    this.ambientLight = new THREE.AmbientLight(0xffd7ba, 0.9);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xffc68a, 1.9);
    this.dirLight.position.set(18, 28, 14);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 90;
    this.dirLight.shadow.camera.left = -16;
    this.dirLight.shadow.camera.right = 16;
    this.dirLight.shadow.camera.top = 16;
    this.dirLight.shadow.camera.bottom = -16;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.camera.updateProjectionMatrix();
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
    this.roadNormalTex = createNoiseNormalTexture(256, 2.4);
    this.roadNormalTex.repeat.set(4, 52);

    this.nitroLight = new THREE.PointLight(0x38bdf8, 0, 26);
    this.scene.add(this.nitroLight);

    // Distant sky backdrop billboard locked to camera X/Z
    this.skyPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 220),
      new THREE.MeshBasicMaterial({ depthWrite: false, fog: false })
    );
    this.scene.add(this.skyPlane);

    // Ground plane flanking road
    this.groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(420, ROAD_LENGTH),
      new THREE.MeshStandardMaterial({ color: 0x1b1826, roughness: 0.95, metalness: 0.05 })
    );
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.y = -0.04;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // Asphalt road surface
    this.roadTex = this.createAsphaltTexture("#1E222C");
    this.roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_LENGTH),
      new THREE.MeshStandardMaterial({
        map: this.roadTex,
        roughness: 0.82,
        metalness: 0.1,
      })
    );
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.position.y = 0;
    this.roadMesh.receiveShadow = true;
    this.scene.add(this.roadMesh);

    // Subtle player lane guide strip
    this.playerGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff7847,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
    });
    this.playerLaneStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE_WIDTH - 0.15, ROAD_LENGTH),
      this.playerGlowMat
    );
    this.playerLaneStrip.rotation.x = -Math.PI / 2;
    this.playerLaneStrip.position.set(laneToWorldX(PLAYER_LANE), 0.01, 0);
    this.scene.add(this.playerLaneStrip);

    // Solid side border lines + dashed lane dividers
    this.laneLineMat = new THREE.MeshBasicMaterial({
      color: 0xf7f3e8,
      transparent: true,
      opacity: 0.55,
    });
    const borderGeo = new THREE.PlaneGeometry(0.14, ROAD_LENGTH);
    for (const bx of [-ROAD_WIDTH / 2 + 0.15, ROAD_WIDTH / 2 - 0.15]) {
      const b = new THREE.Mesh(borderGeo, this.laneLineMat);
      b.rotation.x = -Math.PI / 2;
      b.position.set(bx, 0.015, 0);
      this.scene.add(b);
    }

    const dashGeo = new THREE.PlaneGeometry(0.13, 3.2);
    const dashCount = 46;
    for (const div of [1, 3]) {
      const dx = (div - 2) * LANE_WIDTH;
      for (let i = 0; i < dashCount; i++) {
        const dash = new THREE.Mesh(dashGeo, this.laneLineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(dx, 0.015, 0);
        dash.userData.baseIdx = i;
        dash.userData.divX = dx;
        this.laneDashes.push(dash);
        this.scene.add(dash);
      }
    }

    // Start line & checkered finish strip
    this.startLineMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH - 0.3, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xf7f3e8, transparent: true, opacity: 0.85 })
    );
    this.startLineMesh.rotation.x = -Math.PI / 2;
    this.startLineMesh.position.y = 0.02;
    this.scene.add(this.startLineMesh);

    const finishTex = this.createCheckeredTexture();
    this.finishStripMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH - 0.3, 2.4),
      new THREE.MeshBasicMaterial({ map: finishTex })
    );
    this.finishStripMesh.rotation.x = -Math.PI / 2;
    this.finishStripMesh.position.y = 0.022;
    this.finishStripMesh.visible = false;
    this.scene.add(this.finishStripMesh);

    // 3D Kerbs & Guardrails
    this.kerbMatA = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.7 });
    this.kerbMatB = new THREE.MeshStandardMaterial({ color: 0xf7f3e8, roughness: 0.7 });
    this.railMat = new THREE.MeshStandardMaterial({
      color: 0x525a6c,
      roughness: 0.42,
      metalness: 0.68,
    });
    const kerbGeo = new THREE.BoxGeometry(0.65, 0.14, KERB_SEG_LEN);
    const railGeo = new THREE.BoxGeometry(0.14, 0.42, ROAD_LENGTH);

    for (let i = 0; i < KERB_COUNT; i++) {
      const mat = i % 2 === 0 ? this.kerbMatA : this.kerbMatB;
      const kl = new THREE.Mesh(kerbGeo, mat);
      kl.position.set(-ROAD_WIDTH / 2 - 0.34, 0.06, 0);
      this.kerbsLeft.push(kl);
      this.scene.add(kl);

      const kr = new THREE.Mesh(kerbGeo, mat);
      kr.position.set(ROAD_WIDTH / 2 + 0.34, 0.06, 0);
      this.kerbsRight.push(kr);
      this.scene.add(kr);
    }

    const railLeft = new THREE.Mesh(railGeo, this.railMat);
    railLeft.position.set(-ROAD_WIDTH / 2 - 0.9, 0.45, 0);
    this.railsLeft.push(railLeft);
    this.scene.add(railLeft);

    const railRight = new THREE.Mesh(railGeo, this.railMat);
    railRight.position.set(ROAD_WIDTH / 2 + 0.9, 0.45, 0);
    this.railsRight.push(railRight);
    this.scene.add(railRight);

    // Roadside Lamp Posts & Palm / Pylon props
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262938, metalness: 0.5, roughness: 0.5 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1b1628, roughness: 0.9 });
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x18212e, roughness: 0.85 });

    for (let i = 0; i < PROP_COUNT; i++) {
      const leftProp = this.buildRoadsideProp(i, -1, poleMat, trunkMat, frondMat);
      this.propsLeft.push(leftProp);
      this.scene.add(leftProp);

      const rightProp = this.buildRoadsideProp(i, 1, poleMat, trunkMat, frondMat);
      this.propsRight.push(rightProp);
      this.scene.add(rightProp);
    }

    // Horizon low-poly mountain ridges
    const ridgeGeo = new THREE.ConeGeometry(18, 22, 5);
    for (let i = 0; i < RIDGE_COUNT; i++) {
      const matF = new THREE.MeshStandardMaterial({ color: 0x3b2649, roughness: 0.95 });
      const matN = new THREE.MeshStandardMaterial({ color: 0x251a36, roughness: 0.95 });
      this.ridgeMatsFar.push(matF);
      this.ridgeMatsNear.push(matN);

      const rl = new THREE.Mesh(ridgeGeo, i % 2 === 0 ? matF : matN);
      rl.scale.set(1.3 + (i % 3) * 0.35, 0.7 + ((i * 7) % 5) * 0.22, 1.3);
      rl.position.set(-34 - (i % 3) * 14, 6, 0);
      this.ridgesLeft.push(rl);
      this.scene.add(rl);

      const rr = new THREE.Mesh(ridgeGeo, i % 2 === 0 ? matN : matF);
      rr.scale.set(1.4 + ((i + 1) % 3) * 0.35, 0.75 + ((i * 5) % 5) * 0.24, 1.3);
      rr.position.set(34 + ((i + 1) % 3) * 14, 6, 0);
      this.ridgesRight.push(rr);
      this.scene.add(rr);
    }

    // 4 pooled overhead milestone gantries
    for (let i = 0; i < 4; i++) {
      const g = this.createGantry();
      g.group.visible = false;
      this.gantries.push(g);
      this.scene.add(g.group);
    }

    // Personal Best Ghost Car
    this.ghostMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    });
    this.ghostGroup = this.createGhostCarMesh();
    this.ghostGroup.visible = false;
    this.scene.add(this.ghostGroup);

    // Slipstream 3D lines
    this.slipstreamGroup = new THREE.Group();
    for (let i = -1; i <= 1; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.5, 0),
        new THREE.Vector3(0, 0.5, -5),
      ]);
      const lineMat = new THREE.LineBasicMaterial({
        color: i === 0 ? 0x5eead4 : 0xfde047,
        transparent: true,
        opacity: 0.7,
      });
      const line = new THREE.Line(geo, lineMat);
      this.slipstreamLines.push(line);
      this.slipstreamGroup.add(line);
    }
    this.slipstreamGroup.visible = false;
    this.scene.add(this.slipstreamGroup);

    // Preallocated 3D particle pool
    const boxGeo = new THREE.BoxGeometry(0.18, 0.18, 0.45);
    for (let i = 0; i < MAX_PARTICLE_MESHES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(boxGeo, mat);
      mesh.visible = false;
      this.particlePool.push({ mesh, mat });
      this.scene.add(mesh);
    }

    this.applyTheme("sunset");
  }

  isWebGLAvailable(): boolean {
    return !this.webglFailed && this.renderer !== null;
  }

  private applyTheme(theme: TrackThemeId): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    const cfg = THEME_3D[theme] ?? THEME_3D.sunset;

    this.scene.background = new THREE.Color(cfg.fogColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

    this.ambientLight.color.setHex(cfg.ambientColor);
    this.ambientLight.intensity = cfg.ambientIntensity;
    this.dirLight.color.setHex(cfg.dirColor);
    this.dirLight.intensity = cfg.dirIntensity;

    (this.groundMesh.material as THREE.MeshStandardMaterial).color.setHex(cfg.groundColor);
    this.kerbMatA.color.setHex(cfg.kerbA);
    this.kerbMatB.color.setHex(cfg.kerbB);
    this.railMat.color.setHex(cfg.railColor);
    this.laneLineMat.color.setHex(cfg.laneLineColor);
    this.playerGlowMat.color.setHex(cfg.playerGlowColor);

    for (const m of this.ridgeMatsFar) m.color.setHex(cfg.ridgeFar);
    for (const m of this.ridgeMatsNear) m.color.setHex(cfg.ridgeNear);
    for (const m of this.lampBulbMats) m.color.setHex(cfg.lampColor);

    // Update sky texture
    this.skyTex?.dispose();
    this.skyTex = this.createSkyTexture(cfg);
    const skyMat = this.skyPlane.material as THREE.MeshBasicMaterial;
    skyMat.map = this.skyTex;
    skyMat.needsUpdate = true;

    // Update asphalt texture (+ procedural normal map for surface detail)
    this.roadTex?.dispose();
    this.roadTex = this.createAsphaltTexture(cfg.asphaltBase);
    const roadMat = this.roadMesh.material as THREE.MeshStandardMaterial;
    roadMat.map = this.roadTex;
    roadMat.normalMap = this.roadNormalTex;
    roadMat.normalScale.set(0.55, 0.55);
    roadMat.roughness = 0.92;
    roadMat.needsUpdate = true;

    // Regenerate the HDRI-style environment so reflections match the theme sky
    this.envTex?.dispose();
    this.envTex = createEnvironmentTexture({
      skyTop: cfg.skyStops[0],
      skyMid: cfg.skyStops[1],
      horizon: cfg.skyStops[3],
      sunColor: cfg.sunColor,
      sunGlow: cfg.sunGlow,
      ground: `#${cfg.groundColor.toString(16).padStart(6, "0")}`,
    });
    if (this.renderer) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const env = pmrem.fromEquirectangular(this.envTex).texture;
      this.scene.environment?.dispose();
      this.scene.environment = env;
      pmrem.dispose();
      this.scene.environmentIntensity = 0.55;
    }
  }

  private createSkyTexture(cfg: Theme3DConfig): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
    if (ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, c.height);
      g.addColorStop(0, cfg.skyStops[0]);
      g.addColorStop(0.38, cfg.skyStops[1]);
      g.addColorStop(0.72, cfg.skyStops[2]);
      g.addColorStop(1, cfg.skyStops[3]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);

      // Sun / Moon disc near horizon
      const sx = c.width * 0.64;
      const sy = c.height * 0.72;
      const r = 34;
      const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, r * 3.2);
      halo.addColorStop(0, cfg.sunGlow);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = cfg.sunColor;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createAsphaltTexture(baseColor: string): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, 256, 256);
      let seed = 4242;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 2400; i++) {
        const x = Math.floor(rand() * 256);
        const y = Math.floor(rand() * 256);
        const bright = rand() > 0.5;
        ctx.fillStyle = bright ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.09)";
        ctx.fillRect(x, y, 2, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 52);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createCheckeredTexture(): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext("2d");
    if (ctx) {
      const size = 16;
      for (let y = 0; y < c.height; y += size) {
        for (let x = 0; x < c.width; x += size) {
          ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? "#FAF6EE" : "#11131A";
          ctx.fillRect(x, y, size, size);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildRoadsideProp(
    index: number,
    side: -1 | 1,
    poleMat: THREE.Material,
    trunkMat: THREE.Material,
    frondMat: THREE.Material
  ): THREE.Group {
    const group = new THREE.Group();
    const xBase = side * (ROAD_WIDTH / 2 + 2.2);

    if (index % 2 === 0) {
      // Modern trackside floodlight pole
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.2, 6), poleMat);
      mast.position.set(xBase, 2.6, 0);
      group.add(mast);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.12), poleMat);
      arm.position.set(xBase - side * 0.65, 5.2, 0);
      group.add(arm);

      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffdf99 });
      this.lampBulbMats.push(bulbMat);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.28), bulbMat);
      bulb.position.set(xBase - side * 1.1, 5.1, 0);
      group.add(bulb);
    } else {
      // Stylized coastal palm / cyber tree silhouette
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 4.6, 6), trunkMat);
      trunk.position.set(xBase + side * 0.7, 2.3, 0);
      trunk.rotation.z = -side * 0.1;
      group.add(trunk);

      const crown = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.3, 6), frondMat);
      crown.position.set(xBase + side * 0.9, 4.8, 0);
      group.add(crown);
    }

    return group;
  }

  private createGantry(): Gantry3D {
    const group = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: 0x222733, metalness: 0.6, roughness: 0.4 });
    const legGeo = new THREE.BoxGeometry(0.35, 7.2, 0.35);

    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-ROAD_WIDTH / 2 - 0.6, 3.6, 0);
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(ROAD_WIDTH / 2 + 0.6, 3.6, 0);
    group.add(rightLeg);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.8, 0.35, 0.35), legMat);
    beam.position.set(0, 7.15, 0);
    group.add(beam);

    const boardCanvas = document.createElement("canvas");
    boardCanvas.width = 512;
    boardCanvas.height = 128;
    const boardTex = new THREE.CanvasTexture(boardCanvas);
    boardTex.colorSpace = THREE.SRGBColorSpace;
    const boardMat = new THREE.MeshBasicMaterial({ map: boardTex, transparent: true, opacity: 1 });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.5), boardMat);
    board.position.set(0, 6.45, 0.2);
    group.add(board);

    return {
      group,
      boardMat,
      boardTex,
      boardCanvas,
      lastLabel: "",
    };
  }

  private updateGantryLabel(g: Gantry3D, label: string, accent: string, isFinish: boolean): void {
    const key = `${label}|${accent}|${isFinish}`;
    if (g.lastLabel === key) return;
    g.lastLabel = key;
    const ctx = g.boardCanvas.getContext("2d");
    if (!ctx) return;
    const w = g.boardCanvas.width;
    const h = g.boardCanvas.height;

    ctx.fillStyle = "#11131A";
    ctx.fillRect(0, 0, w, h);

    if (isFinish) {
      const cell = 16;
      for (let x = 0; x < w; x += cell) {
        ctx.fillStyle = (x / cell) % 2 === 0 ? "#FFFFFF" : "#11131A";
        ctx.fillRect(x, 0, cell, 18);
      }
      ctx.strokeStyle = "#FFBE0B";
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    } else {
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, w, 12);
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 44px ${SANS_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, w / 2, h / 2 + 6);
    g.boardTex.needsUpdate = true;
  }

  private createGhostCarMesh(): THREE.Group {
    const group = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 4.1), this.ghostMat);
    hull.position.y = 0.42;
    group.add(hull);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.42, 1.8), this.ghostMat);
    cabin.position.set(0, 0.82, 0.1);
    group.add(cabin);

    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = `800 26px ${SANS_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PB GHOST", 128, 32);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.78 }));
    sprite.scale.set(2.4, 0.6, 1);
    sprite.position.set(0, 1.75, 0);
    group.add(sprite);

    return group;
  }

  private createCarMesh(racer: RacerState): Car3DParts {
    const root = new THREE.Group();
    const chassis = new THREE.Group();
    // Wing packages also define a subtle body silhouette: the swan-neck build
    // is longer and slimmer, while the ducktail car is compact and planted.
    const modelScale: [number, number, number] = racer.livery.wingStyle === "swan"
      ? [0.96, 1, 1.06]
      : racer.livery.wingStyle === "ducktail"
        ? [1.035, 1, 0.95]
        : [1, 1, 1];
    chassis.scale.set(...modelScale);
    root.add(chassis);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: racer.livery.body,
      roughness: 0.32,
      metalness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.14,
    });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: racer.livery.bodyShade,
      roughness: 0.35,
      metalness: 0.4,
    });
    const stripeMat = new THREE.MeshBasicMaterial({ color: racer.livery.stripe });
    const accentMat = new THREE.MeshStandardMaterial({
      color: racer.livery.accent,
      roughness: 0.3,
      metalness: 0.5,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: racer.livery.wing,
      roughness: 0.4,
      metalness: 0.6,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.12,
      metalness: 0.85,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x10131a,
      roughness: 0.9,
      bumpMap: getTreadBumpTexture(),
      bumpScale: 0.6,
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 });

    // Under-chassis glow pad
    const underGlowMat = new THREE.MeshBasicMaterial({
      color: racer.livery.glow,
      transparent: true,
      opacity: racer.isPlayer ? 0.34 : 0.2,
      depthWrite: false,
    });
    const underGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 5.3), underGlowMat);
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = 0.04;
    root.add(underGlow);

    // Soft contact shadow grounding the car on the asphalt
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.0),
      new THREE.MeshBasicMaterial({
        map: getBlobShadowTexture(),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.02;
    root.add(contactShadow);

    // Neon light pooling on the road around the chassis (reflection sheen)
    const neonPoolMat = new THREE.MeshBasicMaterial({
      map: getRadialGlowTexture(),
      color: racer.livery.glow,
      transparent: true,
      opacity: racer.isPlayer ? 0.3 : 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const neonPool = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.8), neonPoolMat);
    neonPool.rotation.x = -Math.PI / 2;
    neonPool.position.y = 0.05;
    root.add(neonPool);

    // Lower front splitter & side skirts
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 4.35), shadeMat);
    splitter.position.set(0, 0.18, 0);
    chassis.add(splitter);

    // --- Body kit: side skirts, rear diffuser, canards, wide fender arches ---
    for (const sx of [-0.94, 0.94]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 2.3), shadeMat);
      skirt.position.set(sx, 0.2, 0.15);
      chassis.add(skirt);
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.42), accentMat);
      canard.position.set(sx > 0 ? 1.0 : -1.0, 0.3, -1.95);
      canard.rotation.z = sx > 0 ? -0.28 : 0.28;
      chassis.add(canard);
    }
    const diffuser = new THREE.Group();
    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.55), shadeMat);
      fin.position.set(i * 0.32, 0.26, 0);
      fin.rotation.x = 0.32;
      diffuser.add(fin);
    }
    diffuser.position.set(0, 0.22, 2.1);
    chassis.add(diffuser);
    // Wide-arch fender flares over each wheel
    for (const [fx, fz] of [[-0.93, -1.28], [0.93, -1.28], [-0.95, 1.32], [0.95, 1.32]] as Array<[number, number]>) {
      const flare = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 8, 14, Math.PI), bodyMat);
      flare.position.set(fx, 0.42, fz);
      flare.rotation.y = Math.PI / 2;
      chassis.add(flare);
    }

    // Main sculpted GT body
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.44, 4.15), bodyMat);
    mainBody.position.set(0, 0.42, 0.04);
    mainBody.castShadow = true;
    chassis.add(mainBody);

    // Sloped nose hood
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.28, 1.35), bodyMat);
    nose.position.set(0, 0.44, -1.52);
    nose.rotation.x = 0.12;
    chassis.add(nose);

    // Aerodynamic cabin canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.38, 1.75), glassMat);
    canopy.position.set(0, 0.78, 0.18);
    canopy.castShadow = true;
    chassis.add(canopy);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.08, 1.15), bodyMat);
    roofCap.position.set(0, 0.98, 0.22);
    chassis.add(roofCap);

    // Racing stripes (4 variants toggled by stripeStyle)
    const stripeGeoThin = new THREE.BoxGeometry(0.16, 0.02, 4.05);
    const stripeGeoCenter = new THREE.BoxGeometry(0.36, 0.02, 4.05);
    const twinL = new THREE.Mesh(stripeGeoThin, stripeMat);
    twinL.position.set(-0.22, 0.65, 0.02);
    const twinR = new THREE.Mesh(stripeGeoThin, stripeMat);
    twinR.position.set(0.22, 0.65, 0.02);
    const centerStripe = new THREE.Mesh(stripeGeoCenter, stripeMat);
    centerStripe.position.set(0, 0.65, 0.02);
    const offsetStripe = new THREE.Mesh(stripeGeoThin, stripeMat);
    offsetStripe.position.set(0.45, 0.65, 0.02);
    const stripeMeshes = [twinL, twinR, centerStripe, offsetStripe];
    for (const sm of stripeMeshes) chassis.add(sm);

    // Rear aero wing variants
    const wingGt = new THREE.Group();
    const gtPlate = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 0.45), wingMat);
    gtPlate.position.set(0, 1.02, 1.85);
    wingGt.add(gtPlate);
    for (const px of [-0.55, 0.55]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.28), wingMat);
      pylon.position.set(px, 0.8, 1.85);
      wingGt.add(pylon);
    }
    for (const ex of [-0.99, 0.99]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.52), accentMat);
      endplate.position.set(ex, 1.02, 1.85);
      wingGt.add(endplate);
    }
    chassis.add(wingGt);

    const wingSwan = new THREE.Group();
    const swanPlate = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.07, 0.36), wingMat);
    swanPlate.position.set(0, 1.06, 1.88);
    wingSwan.add(swanPlate);
    const swanMount = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.24), wingMat);
    swanMount.position.set(0, 0.84, 1.78);
    wingSwan.add(swanMount);
    for (const ex of [-0.94, 0.94]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.44), accentMat);
      endplate.position.set(ex, 1.06, 1.88);
      wingSwan.add(endplate);
    }
    chassis.add(wingSwan);

    const wingDuck = new THREE.Group();
    const duckLip = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.24, 0.28), wingMat);
    duckLip.position.set(0, 0.72, 1.98);
    duckLip.rotation.x = -0.35;
    wingDuck.add(duckLip);
    const duckTrim = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.07, 0.1), accentMat);
    duckTrim.position.set(0, 0.82, 2.04);
    wingDuck.add(duckTrim);
    chassis.add(wingDuck);

    // 4 wheels with rims
    const wheels: THREE.Mesh[] = [];
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.3, 8);
    rimGeo.rotateZ(Math.PI / 2);
    const wheelOffsets: Array<[number, number, number]> = [
      [-0.92, 0.32, -1.28],
      [0.92, 0.32, -1.28],
      [-0.94, 0.32, 1.32],
      [0.94, 0.32, 1.32],
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(wx, wy, wz);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheel.add(rim);
      wheels.push(wheel);
      chassis.add(wheel);
    }

    // Headlight lenses + crimson tail lamps
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfffdf2 });
    const headGeo = new THREE.BoxGeometry(0.34, 0.11, 0.1);
    for (const hx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(headGeo, headMat);
      hl.position.set(hx, 0.36, -2.14);
      chassis.add(hl);
    }

    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b56 });
    const tailGeo = new THREE.BoxGeometry(0.42, 0.12, 0.08);
    for (const tx of [-0.6, 0.6]) {
      const tl = new THREE.Mesh(tailGeo, tailMat);
      tl.position.set(tx, 0.44, 2.13);
      chassis.add(tl);
    }

    // Twin exhaust afterburner flame cones
    const flames: THREE.Mesh[] = [];
    const flameMats: THREE.MeshBasicMaterial[] = [];
    const flameGeo = new THREE.ConeGeometry(0.14, 1.0, 8);
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 0.5);
    for (const fx of [-0.36, 0.36]) {
      const fm = new THREE.MeshBasicMaterial({
        color: 0xffbe0b,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flame = new THREE.Mesh(flameGeo, fm);
      flame.position.set(fx, 0.3, 2.12);
      flames.push(flame);
      flameMats.push(fm);
      chassis.add(flame);
    }

    // Floating driver nameplate sprite above car
    const badgeCanvas = document.createElement("canvas");
    badgeCanvas.width = 256;
    badgeCanvas.height = 64;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
    );
    badgeSprite.scale.set(2.3, 0.58, 1);
    badgeSprite.position.set(0, 1.75, 0);
    root.add(badgeSprite);

    const parts: Car3DParts = {
      root,
      chassis,
      bodyMat,
      shadeMat,
      stripeMat,
      accentMat,
      wingMat,
      tailMat,
      underGlowMat,
      neonPoolMat,
      stripeMeshes,
      wingGt,
      wingSwan,
      wingDuck,
      flames,
      flameMats,
      wheels,
      badgeSprite,
      badgeCanvas,
      badgeTex,
      lastBadgeText: "",
      lastLiverySig: "",
      suspension: 0,
      suspensionVel: 0,
      prevVx: 0,
    };

    this.syncCarLivery(parts, racer.livery, racer.isPlayer);
    this.syncCarBadge(parts, racer.name, racer.livery, racer.isPlayer);
    return parts;
  }

  private syncCarLivery(parts: Car3DParts, livery: CarLivery, isPlayer: boolean): void {
    const sig = `${livery.body}|${livery.stripe}|${livery.stripeStyle}|${livery.wingStyle}`;
    if (parts.lastLiverySig === sig) return;
    parts.lastLiverySig = sig;

    parts.bodyMat.color.set(livery.body);
    parts.shadeMat.color.set(livery.bodyShade);
    parts.stripeMat.color.set(livery.stripe);
    parts.accentMat.color.set(livery.accent);
    parts.wingMat.color.set(livery.wing);
    parts.underGlowMat.color.set(livery.glow);
    parts.underGlowMat.opacity = isPlayer ? 0.36 : 0.2;
    parts.neonPoolMat.color.set(livery.glow);
    parts.neonPoolMat.opacity = isPlayer ? 0.3 : 0.16;

    const [twinL, twinR, centerStripe, offsetStripe] = parts.stripeMeshes;
    twinL.visible = livery.stripeStyle === "twin";
    twinR.visible = livery.stripeStyle === "twin";
    centerStripe.visible = livery.stripeStyle === "center";
    offsetStripe.visible = livery.stripeStyle === "offset";

    parts.wingGt.visible = livery.wingStyle === "gt";
    parts.wingSwan.visible = livery.wingStyle === "swan";
    parts.wingDuck.visible = livery.wingStyle === "ducktail";
  }

  private syncCarBadge(
    parts: Car3DParts,
    name: string,
    livery: CarLivery,
    isPlayer: boolean
  ): void {
    const key = `${name}|${livery.badgeBg}|${livery.badgeText}|${isPlayer}`;
    if (parts.lastBadgeText === key) return;
    parts.lastBadgeText = key;

    const ctx = parts.badgeCanvas.getContext("2d");
    if (!ctx) return;
    const w = parts.badgeCanvas.width;
    const h = parts.badgeCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const bw = Math.min(236, Math.max(112, name.length * 26 + 44));
    const bh = 44;
    const bx = (w - bw) / 2;
    const by = (h - bh) / 2;

    ctx.fillStyle = livery.badgeBg;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();

    ctx.strokeStyle = isPlayer ? "#FEF08A" : "rgba(11, 9, 20, 0.65)";
    ctx.lineWidth = isPlayer ? 5 : 4;
    ctx.stroke();

    ctx.fillStyle = isPlayer ? "#FEF08A" : livery.badgeText;
    ctx.font = `800 24px ${SANS_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, w / 2, h / 2 + 1);
    parts.badgeTex.needsUpdate = true;
  }

  private setCameraProjection(aspect: number, fov: number): void {
    if (
      !Number.isFinite(this.lastCameraAspect) ||
      !Number.isFinite(this.lastCameraFov) ||
      Math.abs(aspect - this.lastCameraAspect) > 0.0001 ||
      Math.abs(fov - this.lastCameraFov) > 0.01
    ) {
      this.camera.aspect = aspect;
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
      this.lastCameraAspect = aspect;
      this.lastCameraFov = fov;
    }
  }

  private disposeObject(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = (obj as THREE.Mesh).material as
        | THREE.Material
        | THREE.Material[]
        | undefined;
      if (Array.isArray(material)) {
        for (const m of material) {
          (m as THREE.MeshBasicMaterial).map?.dispose();
          m.dispose();
        }
      } else if (material) {
        (material as THREE.MeshBasicMaterial).map?.dispose();
        material.dispose();
      }
      const sprite = obj as THREE.Sprite;
      if (sprite.isSprite) {
        sprite.material.map?.dispose();
        sprite.material.dispose();
      }
    });
  }

  render(
    width: number,
    height: number,
    dpr: number,
    engine: TypingRaceEngine,
    overlayCtx: CanvasRenderingContext2D | null
  ): void {
    if (!this.renderer || width <= 0 || height <= 0) return;

    this.applyTheme(engine.trackTheme);

    // Full-resolution rendering (capped at 2x for performance), resized only on change
    const pixelRatio = Math.min(Math.max(1, dpr || 1), 2);
    if (
      width !== this.lastViewportW ||
      height !== this.lastViewportH ||
      this.renderer.getPixelRatio() !== pixelRatio
    ) {
      this.renderer.setPixelRatio(pixelRatio);
      this.renderer.setSize(width, height, false);
      if (this.composer) {
        this.composer.setPixelRatio(pixelRatio);
        this.composer.setSize(width, height);
      }
      this.lastViewportW = width;
      this.lastViewportH = height;
    }

    const compact = width < 640;
    const aspect = width / Math.max(1, height);
    const player = engine.getPlayer();
    const camZCenter = -engine.cameraX;

    // Update Camera
    if (engine.phase === "start") {
      this.setCameraProjection(aspect, compact ? 62 : 52);

      const sway = Math.sin(engine.worldTime * 0.45) * 1.4;
      this.camera.position.set(8.6 + sway, 3.6, camZCenter + 8.5);
      this.camera.lookAt(-0.5, 0.9, camZCenter - 7.5);
    } else {
      const speedNorm = Math.max(0, Math.min(1, player.displayVx / 32));
      const baseFov = compact ? 65 : 54;
      this.setCameraProjection(aspect, baseFov + engine.nitroVisual * 10 + speedNorm * 4);

      const playerLaneX = laneToWorldX(player.lane);
      const camX = playerLaneX * 0.45 + engine.shakeX * 0.025;
      const camY = (compact ? 5.6 : 4.6) + engine.shakeY * 0.02;
      const camZ = camZCenter + (compact ? 11.8 : 10.6) - engine.cameraZoomPulse * 24;

      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(playerLaneX * 0.32, 0.95, camZCenter - 18);
      this.camera.rotateZ(engine.shakeAngle * 0.75);
    }

    // Keep sky backdrop pinned far ahead of the camera
    this.skyPlane.position.set(this.camera.position.x, 42, camZCenter - 185);
    this.skyPlane.lookAt(this.camera.position.x, 22, camZCenter);

    // Move continuous road/ground strips with camera
    this.groundMesh.position.z = camZCenter - 90;
    this.roadMesh.position.z = camZCenter - 90;
    this.playerLaneStrip.position.z = camZCenter - 90;
    for (const r of this.railsLeft) r.position.z = camZCenter - 90;
    for (const r of this.railsRight) r.position.z = camZCenter - 90;

    if (this.roadTex) {
      this.roadTex.offset.y = -(engine.cameraX / ROAD_LENGTH) * 52;
    }

    // Scroll dashed lane dividers seamlessly
    const dashPeriod = 8.0;
    const dashBase = Math.floor((engine.cameraX - 24) / dashPeriod) * dashPeriod;
    const halfDashes = Math.floor(this.laneDashes.length / 2);
    for (let i = 0; i < this.laneDashes.length; i++) {
      const dash = this.laneDashes[i];
      const idx = i % halfDashes;
      const wz = -(dashBase + idx * dashPeriod);
      dash.position.z = wz;
    }

    // Scroll 3D kerbs seamlessly
    const kerbBase = Math.floor((engine.cameraX - 30) / KERB_SEG_LEN) * KERB_SEG_LEN;
    for (let i = 0; i < KERB_COUNT; i++) {
      const wz = -(kerbBase + i * KERB_SEG_LEN);
      this.kerbsLeft[i].position.z = wz;
      this.kerbsRight[i].position.z = wz;
    }

    // Scroll roadside props & mountain ridges
    const propBase = Math.floor((engine.cameraX - 30) / PROP_SPACING) * PROP_SPACING;
    for (let i = 0; i < PROP_COUNT; i++) {
      const wz = -(propBase + i * PROP_SPACING);
      this.propsLeft[i].position.z = wz;
      this.propsRight[i].position.z = wz;
    }

    const ridgeBase = Math.floor((engine.cameraX - 40) / RIDGE_SPACING) * RIDGE_SPACING;
    for (let i = 0; i < RIDGE_COUNT; i++) {
      const wz = -(ridgeBase + i * RIDGE_SPACING);
      this.ridgesLeft[i].position.z = wz;
      this.ridgesRight[i].position.z = wz;
    }

    // Start line & Finish line & Gantries
    if (engine.phase === "start") {
      this.startLineMesh.visible = false;
      this.finishStripMesh.visible = false;
      for (const g of this.gantries) g.group.visible = false;
    } else {
      this.startLineMesh.visible = true;
      this.startLineMesh.position.z = -2.9;

      const target = DIFFICULTIES[engine.difficulty].distanceMeters;
      const markers: Array<{ dist: number; label: string; accent: string; isFinish: boolean }> = [
        { dist: 2.9, label: "START", accent: "#FF4D2D", isFinish: false },
      ];
      if (engine.mode === "gp") {
        this.finishStripMesh.visible = true;
        this.finishStripMesh.position.z = -target;
        for (let d = 100; d < target; d += 100) {
          markers.push({ dist: d, label: `${target - d}M TO GO`, accent: "#FFBE0B", isFinish: false });
        }
        if (target >= 150 && (target - 50) % 100 !== 0) {
          markers.push({ dist: target - 50, label: "FINAL 50M", accent: "#FB7185", isFinish: false });
        }
        markers.push({ dist: target, label: "FINISH", accent: "#FFFFFF", isFinish: true });
      } else {
        this.finishStripMesh.visible = false;
        const base = Math.max(100, Math.floor((engine.cameraX - 20) / 100) * 100);
        for (let d = base; d <= base + 200; d += 100) {
          markers.push({ dist: d, label: `${d}M`, accent: "#2DD4BF", isFinish: false });
        }
      }

      const camBack = compact ? 11.8 : 10.6;
      const visibleMarkers = markers
        .filter((mk) => mk.dist - (engine.cameraX - camBack) >= 4 && mk.dist <= engine.cameraX + 190)
        .slice(0, this.gantries.length);

      for (let i = 0; i < this.gantries.length; i++) {
        const g = this.gantries[i];
        const mk = visibleMarkers[i];
        if (!mk) {
          g.group.visible = false;
        } else {
          g.group.visible = true;
          g.group.position.set(0, 0, -mk.dist);
          const camDist = mk.dist - (engine.cameraX - camBack);
          g.boardMat.opacity = Math.max(0, Math.min(1, (camDist - 5.5) / 7.5));
          this.updateGantryLabel(g, mk.label, mk.accent, mk.isFinish);
        }
      }
    }

    // Nitro PointLight & lane glow intensity
    this.nitroLight.position.set(laneToWorldX(player.lane), 1.6, -player.x - 1.5);
    this.nitroLight.intensity = engine.nitroVisual * 6.5;
    this.playerGlowMat.opacity = engine.nitroVisual > 0.15 ? 0.24 : 0.11;

    // Sync active racers
    const activeIds = new Set<string>();
    for (const r of engine.racers) {
      activeIds.add(r.id);
      let parts = this.carMap.get(r.id);
      if (!parts) {
        parts = this.createCarMesh(r);
        this.carMap.set(r.id, parts);
        this.scene.add(parts.root);
      }

      this.syncCarLivery(parts, r.livery, r.isPlayer);
      this.syncCarBadge(parts, r.name, r.livery, r.isPlayer);
      parts.badgeSprite.visible = engine.phase !== "start" || r.remote;

      const worldX = laneToWorldX(r.lane);
      // Spring suspension: chassis bounces/settles in response to surges,
      // typo hits and nitro kicks (driven by longitudinal acceleration).
      const dtS = Math.min(0.05, Math.max(0.001, engine.worldTime - this.prevTime));
      const accelS = dtS > 0 ? (r.vx - parts.prevVx) / dtS : 0;
      parts.prevVx = r.vx;
      const springK = 90;
      const dampK = 13;
      const lift = THREE.MathUtils.clamp(-accelS * 0.0009, -0.05, 0.06);
      parts.suspensionVel += (-springK * parts.suspension - dampK * parts.suspensionVel) * dtS + lift * 22 * dtS;
      parts.suspension += parts.suspensionVel * dtS;
      parts.suspension = THREE.MathUtils.clamp(parts.suspension, -0.09, 0.09);
      const bob = Math.sin(r.bobPhase) * 0.02 + parts.suspension;
      parts.root.position.set(worldX, bob, -r.x);
      parts.chassis.rotation.x = -r.pitch * 1.15 - parts.suspensionVel * 0.06;
      parts.chassis.rotation.z = THREE.MathUtils.clamp(-accelS * 0.0012, -0.035, 0.035) + Math.sin(r.bobPhase * 0.7) * 0.006;

      // Wheel rotation
      const wheelSpin = engine.cameraX * 0.65 + r.x * 1.8;
      for (const w of parts.wheels) {
        w.rotation.x = -wheelSpin;
      }

      // Tail flash on typo
      parts.tailMat.color.setHex(r.hitFlash > 0 ? 0xffffff : 0xff3b56);

      // Exhaust flames
      const isNitroPlayer = r.isPlayer && engine.nitroVisual > 0.08;
      const showFlames = r.exhaustIntensity > 0.26;
      const flicker = 0.85 + Math.sin(engine.worldTime * 56 + r.lane * 3) * 0.2;
      const flameLen = (0.45 + r.exhaustIntensity * (isNitroPlayer ? 1.45 : 0.72)) * flicker;
      for (let f = 0; f < parts.flames.length; f++) {
        parts.flames[f].visible = showFlames;
        parts.flames[f].scale.set(
          isNitroPlayer ? 1.35 : 0.9,
          isNitroPlayer ? 1.35 : 0.9,
          flameLen
        );
        parts.flameMats[f].color.set(
          isNitroPlayer ? "#38BDF8" : r.isPlayer ? r.livery.accent : "#FFBE0B"
        );
      }
    }

    // Remove departed racers (e.g., online players who left)
    for (const [id, parts] of this.carMap.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(parts.root);
        this.disposeObject(parts.root);
        this.carMap.delete(id);
      }
    }

    // Update Personal Best Ghost Car
    if (engine.phase === "racing" && engine.ghostX !== null) {
      this.ghostGroup.visible = true;
      this.ghostGroup.position.set(laneToWorldX(PLAYER_LANE), 0.02, -engine.ghostX);
    } else {
      this.ghostGroup.visible = false;
    }

    // Update Slipstream 3D ribbon
    if (engine.draftTarget && engine.draftIntensity > 0.04 && engine.phase === "racing") {
      this.slipstreamGroup.visible = true;
      const px = laneToWorldX(player.lane);
      const pz = -player.x - 2.1;
      const tx = laneToWorldX(engine.draftTarget.lane);
      const tz = -engine.draftTarget.x + 2.2;
      for (let i = 0; i < this.slipstreamLines.length; i++) {
        const offset = (i - 1) * 0.45;
        const pos = this.slipstreamLines[i].geometry.attributes.position as THREE.BufferAttribute;
        pos.setXYZ(0, px + offset * 0.5, 0.55, pz);
        pos.setXYZ(1, tx + offset, 0.65, tz);
        pos.needsUpdate = true;
      }
    } else {
      this.slipstreamGroup.visible = false;
    }

    // Update pooled 3D particles
    this.syncParticles(engine.particles);

    // Keep the shadow frustum centred on the player so contact shadows stay crisp
    this.dirLight.target.position.set(laneToWorldX(player.lane), 0, -player.x);
    this.dirLight.position.set(laneToWorldX(player.lane) + 14, 24, -player.x + 10);

    // Motion blur: afterimage trails fade in with speed / nitro
    if (this.afterimagePass) {
      const blurAmt = engine.phase === "racing" || engine.phase === "finished"
        ? Math.min(0.9, Math.max(0, player.displayVx / 46) * 0.55 + engine.nitroVisual * 0.38)
        : 0;
      this.afterimagePass.uniforms["damp"].value += (blurAmt - this.afterimagePass.uniforms["damp"].value) * 0.12;
    }

    // Render WebGL frame (through the motion-blur composer when available)
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    this.prevTime = engine.worldTime;

    // Crisp 2D HUD overlay for projected callouts & screen-space speed lines
    if (overlayCtx) {
      overlayCtx.clearRect(0, 0, width, height);
      this.drawOverlayCallouts(overlayCtx, width, height, engine);
      this.drawOverlaySpeedEffects(overlayCtx, width, height, engine, player);
    }
  }

  private syncParticles(particles: Particle[]): void {
    const count = Math.min(MAX_PARTICLE_MESHES, particles.length);
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const slot = this.particlePool[i];
      const t = p.life / p.maxLife;
      const fade = Math.max(0, 1 - t);

      slot.mesh.visible = true;
      slot.mesh.position.set(
        laneToWorldX(p.y - 0.5),
        p.kind === "confetti" ? 1.8 + fade * 2.2 : p.kind === "smoke" ? 0.35 + t * 0.6 : 0.45,
        -p.x
      );
      const scaleXZ =
        p.kind === "ring"
          ? (0.4 + t * 1.4) * (p.size / 10)
          : p.kind === "smoke"
            ? 0.25 + t * 0.6
            : Math.max(0.15, fade * 0.45);
      const scaleLen = p.kind === "spark" || p.kind === "nitro" ? 2.2 : 1.0;
      slot.mesh.scale.set(scaleXZ, scaleXZ, scaleXZ * scaleLen);
      slot.mesh.rotation.set(p.rotation, p.rotation * 0.6, 0);

      slot.mat.color.set(p.color);
      slot.mat.opacity = p.alpha * fade;
    }
    for (let i = count; i < MAX_PARTICLE_MESHES; i++) {
      this.particlePool[i].mesh.visible = false;
    }
  }

  private drawOverlayCallouts(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    engine: TypingRaceEngine
  ): void {
    for (const c of engine.callouts) {
      this.projVec.set(laneToWorldX(c.y - 0.5), 1.9 + c.life * 1.4, -c.x);
      this.projVec.project(this.camera);
      if (this.projVec.z > 1) continue;

      const sx = Math.max(72, Math.min(width - 72, (this.projVec.x * 0.5 + 0.5) * width));
      const sy = Math.max(54, Math.min(height - 32, (-this.projVec.y * 0.5 + 0.5) * height));
      const t = c.life / c.maxLife;
      const alpha = t < 0.14 ? t / 0.14 : Math.max(0, 1 - Math.pow((t - 0.14) / 0.86, 1.8));
      const pop = t < 0.16 ? 0.72 + (t / 0.16) * 0.38 : 1.0;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(sx), Math.round(sy));
      ctx.scale(c.scale * pop, c.scale * pop);
      ctx.font = `800 16px ${SANS_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#040308";
      ctx.fillText(c.text, 0, 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#040308";
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);

      if (c.subtext) {
        ctx.font = `700 12px ${SANS_FONT}`;
        ctx.fillStyle = "#040308";
        ctx.fillText(c.subtext, 0, 16);
        ctx.lineWidth = 2.5;
        ctx.strokeText(c.subtext, 0, 15);
        ctx.fillStyle = c.accent;
        ctx.fillText(c.subtext, 0, 15);
      }
      ctx.restore();
    }
  }

  private drawOverlaySpeedEffects(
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
      const cx = width / 2;
      const cy = height * 0.42;
      for (let i = 0; i < lineCount; i++) {
        const angle = ((i / lineCount) * Math.PI * 2) + (i % 2) * 0.14;
        const innerR = Math.min(width, height) * (0.34 + ((i * 19) % 7) * 0.025);
        const outerR = innerR + (34 + intensity * 56);
        const pulse = ((engine.worldTime * (3.2 + (i % 3) * 0.8) + i * 0.37) % 1);
        const r1 = innerR + pulse * 30;
        const r2 = outerR + pulse * 30;
        ctx.strokeStyle =
          engine.nitroVisual > 0.3 && i % 2 === 0
            ? `rgba(125, 211, 252, ${0.42 * intensity})`
            : `rgba(254, 240, 138, ${0.26 * intensity})`;
        ctx.lineWidth = engine.nitroVisual > 0.3 ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(Math.round(cx + Math.cos(angle) * r1), Math.round(cy + Math.sin(angle) * r1 * 0.72));
        ctx.lineTo(Math.round(cx + Math.cos(angle) * r2), Math.round(cy + Math.sin(angle) * r2 * 0.72));
        ctx.stroke();
      }
      ctx.restore();
    }

    if (engine.nitroVisual > 0.08) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${engine.nitroVisual * 0.65})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, width - 6, height - 6);
    }

    if (engine.finishBannerFlash > 0.01) {
      ctx.fillStyle = `rgba(254, 240, 138, ${engine.finishBannerFlash * 0.4})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  dispose(): void {
    this.scene.environment?.dispose();
    this.scene.environment = null;
    this.composer?.dispose();
    this.composer = null;
    this.afterimagePass = null;
    this.disposeObject(this.scene);
    this.skyTex?.dispose();
    this.roadTex?.dispose();
    this.roadNormalTex?.dispose();
    this.envTex?.dispose();
    this.carMap.clear();
    this.gantries = [];
    this.particlePool = [];
    this.renderer?.dispose();
    this.renderer = null;
  }
}
