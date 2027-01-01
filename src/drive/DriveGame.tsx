import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { AfterimagePass } from "three/examples/jsm/postprocessing/AfterimagePass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createEnvironmentTexture, createNoiseNormalTexture } from "./visualFx";
import {
  ChevronLeft, ChevronRight, Coins, Crown, Flag, Gauge, Home, Pause, Play,
  Link2, RotateCcw, RotateCw, Swords, Timer, Trophy, Users, Volume2, VolumeX, Wifi, Wrench, X, Zap,
} from "lucide-react";
import { CAR_CATALOG, DRIVE_PLACEMENT_COINS, getCarById, getCarMeta } from "./cars";
import type { CarLivery } from "./types";
import { CarPreview } from "../components/CarPreview";
import { cn } from "../utils/cn";
import { DriveAudio } from "./audio";
import { buildDriveCar, disposeDriveCar, type DriveCarBuild } from "./carFactory";
import { loadCarTemplates, type CarModelKind } from "./carModel";
import { areTrackModelsLoaded, getTrackProp, loadTrackModels, type TrackPropKind } from "./trackModel";
import { DriveNet, randomDriveRoomCode, type DriveNetStatus, type DrivePeerState } from "./net";
import { DriveSim, type DriveInput, type SimRacer } from "./sim";
import { DRIVE_TRACKS, TrackCurve, getTrackById, type DriveTrackDef } from "./tracks";

export interface DriveRaceResult {
  trackId: string;
  placement: number;
  timeSeconds: number;
  overtakes: number;
  nearMisses: number;
  coinsEarned: number;
  breakdown: { base: number; trackBonus: number; overtakeBonus: number; nearMissBonus: number };
}

interface DriveGameProps {
  driverName: string;
  carId: string;
  livery: CarLivery;
  rimHex: string | null;
  ownedCars: string[];
  coins: number;
  muted: boolean;
  trackId: string;
  onTrackChange: (trackId: string) => void;
  onToggleMute: () => void;
  onSelectCar: (carId: string) => void;
  onOpenGarage: () => void;
  onOpenRecords: () => void;
  onExit: () => void;
  onRaceComplete: (result: DriveRaceResult) => { isBest: boolean };
  /**
   * Room handed over by the main menu (private room or quick match).
   * When set, DriveGame joins/hosts it on mount and hides its own
   * HOST/JOIN row; autoStart makes a quick-match host launch the race.
   */
  initialNet?: { code: string; host: boolean; duel: boolean; autoStart?: boolean } | null;
}

const AI_GRID: Array<{
  name: string;
  carId: string;
  variant: number;
  topDelta: number;
  modelKind?: CarModelKind;
}> = [
  { name: "NIKHIL", carId: "venom", variant: 1, topDelta: 0.6 },
  { name: "MANAV", carId: "ultraviolet", variant: 0, topDelta: 1.9 },
  { name: "ANAND", carId: "chrome", variant: 2, topDelta: -0.6 },
  { name: "ARJUN", carId: "inferno", variant: 2, topDelta: 1.2 },
  // Backmarker traffic: the slowest AI drives the (unbranded) milk truck.
  { name: "ZARA", carId: "solaris", variant: 1, topDelta: -1.6, modelKind: "truck" },
];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec <= 0) return "—";
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m > 0 ? `${m}:${s.toFixed(1).padStart(4, "0")}` : `${s.toFixed(1)}s`;
}

interface HudState {
  speedKmh: number;
  speedNorm: number;
  lap: number;
  placement: number;
  totalRacers: number;
  nitro: number;
  nitroActive: boolean;
  drafting: boolean;
  offroad: boolean;
  raceTime: number;
  countdownStep: number;
  standings: Array<{ id: string; name: string; isPlayer: boolean; gap: string; color: string }>;
  dots: Array<{ id: string; mx: number; my: number; isPlayer: boolean }>;
  message: string | null;
  messageId: number;
}

export function DriveGame(props: DriveGameProps) {
  const {
    driverName, carId, livery, rimHex, ownedCars, coins, muted,
    onToggleMute, onSelectCar, onOpenGarage, onOpenRecords, onExit, onRaceComplete,
  } = props;
  const trackId = props.trackId;
  const initialNet = props.initialNet ?? null;
  const trackDef = getTrackById(trackId);

  // Landscape guidance for the 3D chase view on portrait phones.
  const [isPortrait, setIsPortrait] = useState(false);
  const [rotateDismissed, setRotateDismissed] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(orientation: portrait)");
    const update = () => setIsPortrait(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  const tryLockLandscape = useCallback(async () => {
    try {
      const el = document.documentElement as HTMLElement & {
        requestFullscreen?: () => Promise<void>;
      };
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
      }
      const orientation = window.screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      await orientation.lock?.("landscape");
    } catch {
      // iOS / unsupported browsers: the prompt simply remains as guidance.
    }
  }, []);

  const [screen, setScreen] = useState<"lobby" | "racing" | "paused" | "results">("lobby");
  const [hud, setHud] = useState<HudState | null>(null);
  const [netStatus, setNetStatus] = useState<DriveNetStatus>("idle");
  const [netMessage, setNetMessage] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [duel, setDuel] = useState(() => Boolean(initialNet?.duel));
  const [linkCopied, setLinkCopied] = useState(false);
  const [peerNames, setPeerNames] = useState<string[]>([]);
  const [autoThrottle, setAutoThrottle] = useState(true);
  const [webglOk, setWebglOk] = useState(true);
  const [result, setResult] = useState<(DriveRaceResult & { isBest: boolean }) | null>(null);
  const [isTouchUi] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window || window.innerWidth < 900)
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const carsGroupRef = useRef<THREE.Group | null>(null);
  const carMeshes = useRef(new Map<string, DriveCarBuild>());
  const carSigs = useRef(new Map<string, string>());

  // Load the real GLB car models once; when they land, drop cached car sigs
  // so every racer rebuilds from the modeled car (procedural until then).
  useEffect(() => {
    let live = true;
    void loadCarTemplates().then(() => {
      if (live) carSigs.current.clear();
    });
    return () => {
      live = false;
    };
  }, []);
  const simRef = useRef<DriveSim | null>(null);
  const curveRef = useRef<TrackCurve | null>(null);
  const audioRef = useRef<DriveAudio | null>(null);
  const netRef = useRef<DriveNet | null>(null);
  const peersRef = useRef<DrivePeerState[]>([]);
  const duelRef = useRef(Boolean(initialNet?.duel));
  const autoStartRef = useRef(false);
  const autoStartedRef = useRef(false);
  const peerNamesSigRef = useRef("");
  const clientIdRef = useRef(`drv-${Math.random().toString(16).slice(2, 10)}`);
  const screenRef = useRef(screen);
  const pausedRef = useRef(false);
  const awardedRef = useRef(false);
  const pendingStartAtRef = useRef<number | null>(null);
  const messageRef = useRef<{ text: string; until: number; id: number } | null>(null);
  const messageSeqRef = useRef(0);
  const linkCopiedTimerRef = useRef<number | null>(null);
  const shakeRef = useRef(0);
  const camPosRef = useRef(new THREE.Vector3(0, 6, 14));
  const camLookRef = useRef(new THREE.Vector3());
  const prevSpeeds = useRef(new Map<string, number>());
  const suspState = useRef(new Map<string, { y: number; v: number }>());
  const composerRef = useRef<EffectComposer | null>(null);
  const afterimageRef = useRef<AfterimagePass | null>(null);
  const renderPassRef = useRef<RenderPass | null>(null);

  const inputRef = useRef({
    left: false, right: false, gas: false, brake: false, nitro: false,
    steerSmooth: 0,
  });
  const keysRef = useRef(new Set<string>());

  screenRef.current = screen;

  const trackLengths = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of DRIVE_TRACKS) map.set(t.id, new TrackCurve(t).length);
    return map;
  }, []);

  const minimapPath = useMemo(() => {
    const curve = new TrackCurve(getTrackById(trackId));
    return curve.mapPoints.map(([x, y], i) => `${i === 0 ? "M" : "L"}${(x * 100).toFixed(1)},${(y * 100).toFixed(1)}`).join(" ");
  }, [trackId]);

  // Latest-props ref so the long-lived render loop always sees fresh values.
  const livePropsRef = useRef({ livery, carId });
  livePropsRef.current = { livery, carId };

  /* ------------------------------------------------------------------ */
  /* Sim + mesh management                                               */
  /* ------------------------------------------------------------------ */

  const buildSim = useCallback(
    (def: DriveTrackDef) => {
      const meta = getCarMeta(carId);
      const racers = [
        { id: "player", name: driverName || "DRIVER", isPlayer: true, topSpeed: meta.topSpeedMps, handling: meta.handling, nitroStat: meta.nitro },
        ...(duelRef.current ? AI_GRID.slice(0, 1) : AI_GRID).map((ai, i) => ({
          id: `ai-${i}`,
          name: ai.name,
          isPlayer: false,
          topSpeed: Math.min(50, Math.max(42, meta.topSpeedMps + ai.topDelta)),
          handling: 68 + ((i * 7) % 20),
          nitroStat: 66 + ((i * 11) % 22),
        })),
      ];
      const sim = new DriveSim(def, racers);
      simRef.current = sim;
      curveRef.current = sim.curve;
      return sim;
    },
    [carId, driverName]
  );

  const ensureCarMesh = useCallback(
    (racer: SimRacer, slot: number) => {
      const sceneCars = carsGroupRef.current;
      if (!sceneCars) return null;
      let name = racer.name;
      let carLivery: CarLivery;
      let variant: number;
      let rim: string | null = null;
      let modelKind: CarModelKind | undefined;
      let isPlayer = racer.isPlayer;
      if (racer.isPlayer) {
        carLivery = livery;
        variant = Math.max(0, CAR_CATALOG.findIndex((c) => c.id === carId));
        rim = rimHex;
      } else if (racer.remote) {
        const peer = peersRef.current[slot - 1];
        const pid = peer?.carId ?? "phantom";
        carLivery = getCarById(pid).livery;
        variant = Math.max(0, CAR_CATALOG.findIndex((c) => c.id === pid));
        name = peer?.name ?? racer.name;
      } else {
        const ai = AI_GRID[slot - 1] ?? AI_GRID[0];
        carLivery = getCarById(ai.carId).livery;
        variant = ai.variant;
        name = ai.name;
        modelKind = ai.modelKind;
      }
      const sig = `${name}|${carLivery.body}|${carLivery.stripeStyle}|${carLivery.wingStyle}|${carLivery.glow}|${variant}|${rim ?? ""}|${modelKind ?? "concept"}`;
      if (carSigs.current.get(racer.id) === sig) {
        return carMeshes.current.get(racer.id) ?? null;
      }
      const old = carMeshes.current.get(racer.id);
      if (old) {
        sceneCars.remove(old.group);
        disposeDriveCar(old);
      }
      const build = buildDriveCar({ livery: carLivery, name, variant, rimHex: rim ?? undefined, isPlayer, modelKind });
      build.group.rotation.order = "YXZ";
      sceneCars.add(build.group);
      carMeshes.current.set(racer.id, build);
      carSigs.current.set(racer.id, sig);
      if (isPlayer && (trackDef.scenery === "neon" || trackDef.scenery === "city")) {
        const spot = new THREE.SpotLight(0xffe9b8, 220, 95, 0.46, 0.55, 1.2);
        spot.position.set(0, 0.9, 2.1);
        const target = new THREE.Object3D();
        target.position.set(0, 0.1, 26);
        build.group.add(target);
        spot.target = target;
        build.group.add(spot);
      }
      return build;
    },
    [livery, rimHex, carId, trackDef.scenery]
  );

  const ensureCarMeshRef = useRef(ensureCarMesh);
  ensureCarMeshRef.current = ensureCarMesh;

  /** Reconcile sim AI slots with live multiplayer peers. */
  const reconcilePeers = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    const peers = peersRef.current.slice(0, 5);
    for (let slot = 1; slot <= 5; slot++) {
      const r = sim.racers[slot];
      if (!r) continue;
      const peer = peers[slot - 1];
      if (peer) {
        if (!r.remote || r.name !== peer.name) {
          r.remote = true;
          r.name = peer.name;
          carSigs.current.delete(r.id);
        }
      } else if (r.remote) {
        r.remote = false;
        r.name = AI_GRID[slot - 1].name;
        r.remoteTotal = null;
        r.remoteLat = null;
        carSigs.current.delete(r.id);
      }
    }
  }, []);

  /* ------------------------------------------------------------------ */
  /* Track scene building                                                */
  /* ------------------------------------------------------------------ */

  const disposeScene = useCallback((scene: THREE.Scene) => {
    const TEX_KEYS = ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap", "bumpMap"] as const;
    scene.environment?.dispose();
    scene.traverse((obj) => {
      const light = obj as THREE.DirectionalLight;
      if (light.isLight && light.shadow?.map) {
        light.shadow.map.dispose();
        light.shadow.map = null;
      }
      const mesh = obj as THREE.Mesh;
      // GLB template geometry/materials/textures are shared by every cloned car
      // and instanced track prop and flagged `keep` — never free them here.
      if (mesh.geometry && !mesh.geometry.userData.keep) mesh.geometry.dispose();
      const mat = (mesh as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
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
  }, []);

  const buildTrackScene = useCallback(
    (def: DriveTrackDef, curve: TrackCurve) => {
      const renderer = rendererRef.current;
      const oldScene = sceneRef.current;
      if (oldScene) disposeScene(oldScene);
      carMeshes.current.clear();
      carSigs.current.clear();

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(def.colors.fog);
      scene.fog = new THREE.Fog(def.colors.fog, 95, 560);
      if (renderer) {
        // HDRI-style painted environment matched to this circuit's sky/sun
        const envTex = createEnvironmentTexture({
          skyTop: def.colors.skyTop,
          skyMid: def.colors.skyMid,
          horizon: def.colors.skyHorizon,
          sunColor: def.colors.sun,
          sunGlow: def.colors.sun,
          ground: `#${def.colors.ground.toString(16).padStart(6, "0")}`,
        });
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromEquirectangular(envTex).texture;
        envTex.dispose();
        pmrem.dispose();
        scene.environmentIntensity = 0.5;
        if (renderPassRef.current) renderPassRef.current.scene = scene;
      }
      sceneRef.current = scene;
      carsGroupRef.current = new THREE.Group();
      scene.add(carsGroupRef.current);

      const rand = mulberry32(9871 + def.id.length * 131 + def.points.length * 17);
      const halfW = def.roadWidth / 2;

      // Lights
      const ambient = new THREE.AmbientLight(def.colors.ambient, def.colors.ambientIntensity);
      scene.add(ambient);
      const hemi = new THREE.HemisphereLight(def.colors.skyMid, def.colors.ground, 0.55);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(def.colors.dir, def.colors.dirIntensity);
      sun.name = "sun";
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 320;
      sun.shadow.camera.left = -48;
      sun.shadow.camera.right = 48;
      sun.shadow.camera.top = 48;
      sun.shadow.camera.bottom = -48;
      sun.shadow.bias = -0.0005;
      sun.shadow.camera.updateProjectionMatrix();
      scene.add(sun);
      scene.add(sun.target);

      // Sky dome with painted gradient (+ stars on night circuits)
      {
        const c = document.createElement("canvas");
        c.width = 64; c.height = 512;
        const ctx = c.getContext("2d")!;
        const g = ctx.createLinearGradient(0, 0, 0, 512);
        g.addColorStop(0, def.colors.skyTop);
        g.addColorStop(0.55, def.colors.skyMid);
        g.addColorStop(0.82, def.colors.skyHorizon);
        g.addColorStop(1, def.colors.skyHorizon);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 512);
        if (def.colors.stars) {
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          for (let i = 0; i < 140; i++) {
            ctx.globalAlpha = 0.25 + rand() * 0.7;
            ctx.fillRect(rand() * 64, rand() * 260, 1.4, 1.4);
          }
          ctx.globalAlpha = 1;
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const sky = new THREE.Mesh(
          new THREE.SphereGeometry(1500, 24, 12),
          new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
        );
        sky.name = "sky";
        scene.add(sky);
      }

      // Ground
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(2300, 40),
        new THREE.MeshStandardMaterial({ color: def.colors.ground, roughness: 1 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.09;
      ground.receiveShadow = true;
      scene.add(ground);

      // Road ribbon
      const buildRibbon = (
        innerOff: number,
        outerOff: number,
        y: number,
        material: THREE.Material,
        vScale = 10,
        colorFn?: (segIdx: number) => THREE.Color
      ) => {
        const step = 3;
        const rows: number[] = [];
        for (let i = 0; i < curve.samples.length; i += step) rows.push(i);
        rows.push(0);
        const pos: number[] = [];
        const uv: number[] = [];
        const col: number[] = [];
        const idx: number[] = [];
        rows.forEach((si, ri) => {
          const s = si === 0 && ri > 0 ? curve.length : curve.samples[si].cum;
          const f = curve.frameAt(s);
          const twoRows = ri;
          void twoRows;
          for (const off of [innerOff, outerOff]) {
            pos.push(f.x + f.nx * off, y, f.z + f.nz * off);
            uv.push(off === innerOff ? 0 : 1, s / vScale);
            if (colorFn) {
              const cc = colorFn(ri);
              col.push(cc.r, cc.g, cc.b);
            }
          }
          if (ri > 0) {
            const a = (ri - 1) * 2;
            idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          }
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        if (colorFn) geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, material);
        scene.add(mesh);
        return mesh;
      };

      // Asphalt texture with edges + centre dashes
      const roadTex = (() => {
        const c = document.createElement("canvas");
        c.width = 256; c.height = 256;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = def.colors.asphalt;
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 1800; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.14)";
          ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }
        ctx.fillStyle = "rgba(247,243,232,0.75)";
        ctx.fillRect(7, 0, 5, 256);
        ctx.fillRect(244, 0, 5, 256);
        ctx.fillStyle = def.colors.accent;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(126, 12, 4, 86);
        ctx.globalAlpha = 1;
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        return tex;
      })();
      const roadNormalTex = createNoiseNormalTexture(256, 2.0);
      roadNormalTex.repeat.set(3, 40);
      const roadMesh = buildRibbon(
        -halfW, halfW, 0,
        new THREE.MeshStandardMaterial({
          map: roadTex,
          normalMap: roadNormalTex,
          normalScale: new THREE.Vector2(0.5, 0.5),
          roughness: 0.94,
          metalness: 0.02,
        })
      );
      roadMesh.receiveShadow = true;

      // Kerbs with alternating vertex colours
      const kerbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
      const colA = new THREE.Color(def.colors.kerbA);
      const colB = new THREE.Color(def.colors.kerbB);
      buildRibbon(-halfW - 1.15, -halfW - 0.02, 0.015, kerbMat, 10, (ri) => (Math.floor(ri / 2) % 2 === 0 ? colA : colB));
      buildRibbon(halfW + 0.02, halfW + 1.15, 0.015, kerbMat, 10, (ri) => (Math.floor(ri / 2) % 2 === 0 ? colB : colA));

      // Start line + gantry
      {
        const f = curve.frameAt(0);
        const c = document.createElement("canvas");
        c.width = 256; c.height = 32;
        const ctx = c.getContext("2d")!;
        for (let y = 0; y < 2; y++) for (let x = 0; x < 16; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? "#FAF6EE" : "#101218";
          ctx.fillRect(x * 16, y * 16, 16, 16);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const line = new THREE.Mesh(
          new THREE.PlaneGeometry(def.roadWidth, 2.4),
          new THREE.MeshBasicMaterial({ map: tex })
        );
        line.rotation.x = -Math.PI / 2;
        line.rotation.z = Math.atan2(f.tx, f.tz);
        line.position.set(f.x, 0.025, f.z);
        scene.add(line);

        const gantry = new THREE.Group();
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0x232836, roughness: 0.45, metalness: 0.6 });
        for (const sx of [-1, 1]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), pillarMat);
          pillar.position.set(sx * (halfW + 1.4), 3.1, 0);
          gantry.add(pillar);
        }
        const beam = new THREE.Mesh(new THREE.BoxGeometry(def.roadWidth + 3.4, 0.5, 0.5), pillarMat);
        beam.position.set(0, 6.1, 0);
        gantry.add(beam);
        const bc = document.createElement("canvas");
        bc.width = 1024; bc.height = 160;
        const bctx = bc.getContext("2d")!;
        bctx.fillStyle = "#0B0E16";
        bctx.fillRect(0, 0, 1024, 160);
        for (let x = 0; x < 64; x++) {
          bctx.fillStyle = x % 2 === 0 ? "#FFFFFF" : "#0B0E16";
          bctx.fillRect(x * 16, 0, 16, 18);
          bctx.fillStyle = x % 2 === 0 ? "#0B0E16" : "#FFFFFF";
          bctx.fillRect(x * 16, 142, 16, 18);
        }
        bctx.fillStyle = def.colors.accent;
        bctx.fillRect(0, 30, 1024, 6);
        bctx.fillStyle = "#FEF08A";
        bctx.font = '800 52px system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
        bctx.textAlign = "center";
        bctx.fillText(def.name, 512, 104);
        const btex = new THREE.CanvasTexture(bc);
        btex.colorSpace = THREE.SRGBColorSpace;
        const boardGeo = new THREE.PlaneGeometry(Math.min(11, def.roadWidth + 1), 1.9);
        const boardMat = new THREE.MeshBasicMaterial({ map: btex });
        const boardFront = new THREE.Mesh(boardGeo, boardMat);
        boardFront.position.set(0, 5.1, -0.3);
        boardFront.rotation.y = Math.PI;
        const boardBack = new THREE.Mesh(boardGeo, boardMat);
        boardBack.position.set(0, 5.1, 0.3);
        gantry.add(boardFront, boardBack);
        gantry.position.set(f.x, 0, f.z);
        gantry.rotation.y = Math.atan2(f.tx, f.tz);
        scene.add(gantry);
      }

      // ---- Scenery (instanced) -------------------------------------------------
      const dummy = new THREE.Object3D();
      const place = (
        mesh: THREE.InstancedMesh,
        i: number,
        s: number,
        latOff: number,
        y: number,
        yaw: number,
        sx: number, sy: number, sz: number
      ) => {
        const f = curve.frameAt(s);
        dummy.position.set(f.x + f.nx * latOff, y, f.z + f.nz * latOff);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      };

      // ---- GLB scenery (real 3D models, public/models/track) ----------------
      type ScatterItem = {
        s: number;
        lat: number;
        y?: number;
        yaw: number;
        scale: number;
        tint?: THREE.Color;
      };
      const scatterProps = (groups: Map<TrackPropKind, ScatterItem[]>) => {
        for (const [kind, items] of groups) {
          if (!items.length) continue;
          const prop = getTrackProp(kind);
          if (!prop) continue;
          const mesh = new THREE.InstancedMesh(prop.geometry, prop.material, items.length);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          let tinted = false;
          items.forEach((it, i) => {
            place(mesh, i, it.s, it.lat, it.y ?? 0, it.yaw, it.scale, it.scale, it.scale);
            if (it.tint) {
              mesh.setColorAt(i, it.tint);
              tinted = true;
            }
          });
          if (tinted && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
          scene.add(mesh);
        }
      };

      const buildModelScenery = (): boolean => {
        const theme = def.scenery;
        const len = curve.length;
        const groups = new Map<TrackPropKind, ScatterItem[]>();
        const push = (kind: TrackPropKind, item: ScatterItem) => {
          const arr = groups.get(kind) ?? [];
          arr.push(item);
          groups.set(kind, arr);
        };
        const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

        if (theme === "palms" || theme === "alpine") {
          const isPalm = theme === "palms";
          const treeKinds: TrackPropKind[] = isPalm
            ? ["palmA", "palmB", "palmC", "oak", "greenTree"]
            : ["pineA", "pineB", "pineC", "pineD"];
          const treeProps = treeKinds.map((k) => getTrackProp(k));
          if (treeProps.some((pr) => !pr)) return false;
          const spacing = 24;
          const perSide = Math.floor(len / spacing);
          for (let side = 0; side < 2; side++) {
            const sgn = side === 0 ? -1 : 1;
            for (let i = 0; i < perSide; i++) {
              const s = (i * spacing + side * spacing * 0.5 + rand() * 6) % len;
              const deep = rand() < 0.18 ? 10 + rand() * 16 : 0;
              const lat = sgn * (halfW + 4.5 + rand() * 7 + deep);
              let kindIdx = Math.floor(rand() * (isPalm ? 3 : treeKinds.length));
              if (isPalm && rand() < 0.16) kindIdx = 3 + Math.floor(rand() * 2);
              const kind = treeKinds[kindIdx];
              const prop = treeProps[kindIdx]!;
              const targetH = (isPalm ? 5.2 : 6.4) + rand() * 2.8;
              push(kind, {
                s,
                lat,
                yaw: rand() * Math.PI * 2,
                scale: targetH / prop.size.y,
                tint: new THREE.Color().setScalar(0.82 + rand() * 0.3),
              });
              if (rand() < 0.3) {
                const rockKind: TrackPropKind = rand() < 0.5 ? "rockA" : "rockB";
                const rock = getTrackProp(rockKind);
                if (rock) {
                  push(rockKind, {
                    s: (s + rand() * 8) % len,
                    lat: sgn * (halfW + 5 + rand() * 10),
                    yaw: rand() * Math.PI * 2,
                    scale: (0.7 + rand() * 1.3) / rock.size.y,
                    tint: new THREE.Color().setScalar(0.8 + rand() * 0.35),
                  });
                }
              }
            }
          }
          scatterProps(groups);
          // Distant modeled mountain ring (kept clear of the ribbon itself)
          const mtn = getTrackProp("mountain");
          if (mtn) {
            const farFromTrack = (x: number, z: number, clear: number) => {
              for (let i = 0; i < curve.samples.length; i += 40) {
                const sp = curve.samples[i];
                const dx = sp.x - x;
                const dz = sp.z - z;
                if (dx * dx + dz * dz < clear * clear) return false;
              }
              return true;
            };
            const ring = 14;
            const mesh = new THREE.InstancedMesh(mtn.geometry, mtn.material, ring);
            const tint = new THREE.Color(isPalm ? 0x9a7ba8 : 0x86a894);
            let placedMtn = 0;
            for (let i = 0; i < ring; i++) {
              const targetH = (isPalm ? 85 : 100) + rand() * 60;
              const sc = targetH / mtn.size.y;
              const rad = 0.5 * Math.max(mtn.size.x, mtn.size.z) * sc * 1.25 + 70;
              let x = 0;
              let z = 0;
              let ok = false;
              for (let tries = 0; tries < 8 && !ok; tries++) {
                const ang = (i / ring) * Math.PI * 2 + rand() * 0.35;
                const r = 440 + rand() * 100;
                x = Math.cos(ang) * r;
                z = Math.sin(ang) * r;
                ok = farFromTrack(x, z, rad);
              }
              if (!ok) continue;
              dummy.position.set(x, -targetH * 0.1, z);
              dummy.rotation.set(0, rand() * Math.PI * 2, 0);
              dummy.scale.set(sc * (0.9 + rand() * 0.4), sc, sc * (0.9 + rand() * 0.4));
              dummy.updateMatrix();
              mesh.setMatrixAt(placedMtn, dummy.matrix);
              mesh.setColorAt(placedMtn, tint);
              placedMtn++;
            }
            mesh.count = placedMtn;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            scene.add(mesh);
          }
          return true;
        }

        if (theme === "neon" || theme === "city") {
          const neon = theme === "neon";
          const tallKinds: TrackPropKind[] = ["buildingGlass", "buildingModern"];
          const allKinds: TrackPropKind[] = [
            ...tallKinds,
            "buildingBusiness",
            "buildingCommercial",
            "buildingApartment",
            "buildingOffice",
          ];
          if (allKinds.map((k) => getTrackProp(k)).some((pr) => !pr)) return false;
          const spacing = 26;
          const perSide = Math.floor(len / spacing);
          for (let side = 0; side < 2; side++) {
            const sgn = side === 0 ? -1 : 1;
            for (let i = 0; i < perSide; i++) {
              const s = (i * spacing + side * 9 + rand() * 8) % len;
              const lat = sgn * (halfW + 15 + rand() * 26);
              const targetH = (neon ? 18 : 13) + rand() * (neon ? 34 : 27);
              const kind = targetH > 30 ? pick(tallKinds) : pick(allKinds);
              const prop = getTrackProp(kind)!;
              const f = curve.frameAt(s);
              push(kind, {
                s,
                lat,
                yaw: Math.atan2(f.tx, f.tz) + (rand() - 0.5) * 0.4,
                scale: targetH / prop.size.y,
                tint: neon
                  ? new THREE.Color().setHSL(0.6, 0.35, 0.34 + rand() * 0.3)
                  : new THREE.Color().setHSL(0, 0, 0.32 + rand() * 0.3),
              });
            }
          }
          scatterProps(groups);
          // Continuous concrete barriers lining the street circuit
          const barrier = getTrackProp("barrier");
          if (barrier) {
            const sc = 1.55;
            const segLen = barrier.size.z * sc;
            const items: ScatterItem[] = [];
            const tint = new THREE.Color(neon ? 0x39606e : 0x6b6b6b);
            for (let side = 0; side < 2; side++) {
              const sgn = side === 0 ? -1 : 1;
              for (let s = 0; s < len; s += segLen * 0.98) {
                const f = curve.frameAt(s);
                items.push({ s, lat: sgn * (halfW + 1.7), yaw: Math.atan2(f.tx, f.tz), scale: sc, tint });
              }
            }
            scatterProps(new Map<TrackPropKind, ScatterItem[]>([["barrier", items]]));
          }
          return true;
        }
        return false;
      };

      const buildModelLamps = (): boolean => {
        const prop = getTrackProp(def.scenery === "city" ? "lampOld" : "lamp") ?? getTrackProp("lamp");
        if (!prop) return false;
        const targetH = def.scenery === "city" ? 4.4 : 7.4;
        const sc = targetH / prop.size.y;
        const lampSpacing = 38;
        const lampCount = Math.floor(curve.length / lampSpacing);
        const poles = new THREE.InstancedMesh(prop.geometry, prop.material, lampCount);
        poles.castShadow = true;
        const bulbs = new THREE.InstancedMesh(
          new THREE.SphereGeometry(0.3, 10, 8),
          new THREE.MeshBasicMaterial({ color: def.colors.accent }),
          lampCount
        );
        const head = prop.headOffset;
        for (let i = 0; i < lampCount; i++) {
          const sgn = i % 2 === 0 ? -1 : 1;
          const s = i * lampSpacing + rand() * 4;
          const latOff = sgn * (halfW + 2.1);
          const f = curve.frameAt(s);
          let yaw = Math.atan2(f.tx, f.tz);
          if (head && (Math.abs(head.x) > 0.05 || Math.abs(head.z) > 0.05)) {
            yaw = Math.atan2(-sgn * f.nx, -sgn * f.nz) - Math.atan2(head.x, head.z);
          }
          place(poles, i, s, latOff, 0, yaw, sc, sc, sc);
          const hx = head?.x ?? 0;
          const hz = head?.z ?? 0;
          const wx = hx * Math.cos(yaw) + hz * Math.sin(yaw);
          const wz = -hx * Math.sin(yaw) + hz * Math.cos(yaw);
          dummy.position.set(
            f.x + f.nx * latOff + wx * sc,
            (head?.y ?? prop.size.y * 0.9) * sc,
            f.z + f.nz * latOff + wz * sc
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          bulbs.setMatrixAt(i, dummy.matrix);
        }
        scene.add(poles, bulbs);
        return true;
      };

      const buildModelTrackside = () => {
        // Grandstands flanking the start straight and the far side
        const gs = getTrackProp("grandstand");
        if (gs) {
          const spots: Array<[number, number]> = [
            [10, -1],
            [curve.length * 0.52, 1],
          ];
          for (const [sOff, sgn] of spots) {
            const f = curve.frameAt(sOff);
            const mesh = new THREE.Mesh(gs.geometry, gs.material);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.position.set(f.x + f.nx * sgn * (halfW + 14), 0, f.z + f.nz * sgn * (halfW + 14));
            mesh.rotation.y =
              Math.atan2(-sgn * f.nx, -sgn * f.nz) + (gs.faceSign < 0 ? Math.PI : 0);
            mesh.scale.setScalar(9.5 / gs.size.y);
            scene.add(mesh);
          }
        }
        // Apex cones on tighter corners
        const cone = getTrackProp("cone");
        if (cone) {
          const items: ScatterItem[] = [];
          const sc = 0.78 / cone.size.y;
          for (let s = 0; s < curve.length; s += 14) {
            if (Math.abs(curve.kappaAt(s)) > 0.012) {
              for (const sgn of [-1, 1]) {
                items.push({
                  s,
                  lat: sgn * (halfW - 0.45),
                  yaw: rand() * Math.PI * 2,
                  scale: sc,
                });
              }
            }
          }
          if (items.length) scatterProps(new Map<TrackPropKind, ScatterItem[]>([["cone", items]]));
        }
        // Blank trackside billboards (brand artwork baked away)
        const board = getTrackProp("billboard");
        if (board) {
          const sc = 6.2 / board.size.y;
          [0.12, 0.3, 0.48, 0.66, 0.85].forEach((frac, i) => {
            const sgn = i % 2 === 0 ? -1 : 1;
            const s = curve.length * frac + rand() * 30;
            const f = curve.frameAt(s);
            const mesh = new THREE.Mesh(board.geometry, board.material);
            mesh.castShadow = true;
            mesh.position.set(f.x + f.nx * sgn * (halfW + 9), 0, f.z + f.nz * sgn * (halfW + 9));
            const dirX = -f.tx - sgn * f.nx * 0.55;
            const dirZ = -f.tz - sgn * f.nz * 0.55;
            mesh.rotation.y = Math.atan2(dirX, dirZ) + (board.faceSign < 0 ? Math.PI : 0);
            mesh.scale.setScalar(sc);
            scene.add(mesh);
          });
        }
      };

      const sceneryLen = curve.length;
      const spacing = 26;
      const perSide = Math.floor(sceneryLen / spacing);
      const totalProps = perSide * 2;

      const builtModelScenery = buildModelScenery();
      if (!builtModelScenery) {
      if (def.scenery === "palms" || def.scenery === "alpine") {
        const isPalm = def.scenery === "palms";
        const trunkGeo = new THREE.CylinderGeometry(isPalm ? 0.14 : 0.22, isPalm ? 0.3 : 0.34, isPalm ? 5.2 : 3.2, 6);
        trunkGeo.translate(0, (isPalm ? 5.2 : 3.2) / 2, 0);
        const trunkMat = new THREE.MeshStandardMaterial({ color: isPalm ? 0x4A3626 : 0x3B2A1E, roughness: 0.95 });
        const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, totalProps);
        const folMat = new THREE.MeshStandardMaterial({ color: isPalm ? 0x1E4A2E : 0x22543A, roughness: 0.9, flatShading: true });
        const folGeo = isPalm
          ? new THREE.ConeGeometry(2.5, 1.1, 7)
          : new THREE.ConeGeometry(1.9, 3.4, 7);
        const folCount = isPalm ? totalProps * 5 : totalProps * 3;
        const foliage = new THREE.InstancedMesh(folGeo, folMat, folCount);
        let fi = 0;
        for (let side = 0; side < 2; side++) {
          const sgn = side === 0 ? -1 : 1;
          for (let i = 0; i < perSide; i++) {
            const s = (i * spacing + side * spacing * 0.5 + rand() * 6) % sceneryLen;
            const latOff = sgn * (halfW + 4.5 + rand() * 7);
            const idx = side * perSide + i;
            const f = curve.frameAt(s);
            const scale = 0.8 + rand() * 0.55;
            dummy.position.set(f.x + f.nx * latOff, 0, f.z + f.nz * latOff);
            dummy.rotation.set(sgn * (rand() * 0.08), rand() * Math.PI * 2, isPalm ? sgn * 0.14 : 0);
            dummy.scale.setScalar(scale);
            dummy.updateMatrix();
            trunks.setMatrixAt(idx, dummy.matrix);
            const topY = (isPalm ? 5.2 : 3.2) * scale;
            const topX = dummy.position.x + (isPalm ? -sgn * 0.6 * scale : 0);
            const topZ = dummy.position.z;
            if (isPalm) {
              for (let k = 0; k < 5; k++) {
                const ang = (k / 5) * Math.PI * 2 + rand();
                dummy.position.set(topX + Math.cos(ang) * 1.1 * scale, topY + 0.25, topZ + Math.sin(ang) * 1.1 * scale);
                dummy.rotation.set(Math.sin(ang) * 0.85, 0, -Math.cos(ang) * 0.85);
                dummy.scale.set(1, 1, 1.6 * scale);
                dummy.updateMatrix();
                foliage.setMatrixAt(fi++, dummy.matrix);
              }
            } else {
              for (let k = 0; k < 3; k++) {
                dummy.position.set(topX, 1.6 * scale + k * 1.7 * scale, topZ);
                dummy.rotation.set(0, rand() * Math.PI, 0);
                const fs = scale * (1 - k * 0.26);
                dummy.scale.set(fs, fs, fs);
                dummy.updateMatrix();
                foliage.setMatrixAt(fi++, dummy.matrix);
              }
            }
          }
        }
        foliage.count = fi;
        scene.add(trunks, foliage);

        // Mountain ring
        const mtnGeo = new THREE.ConeGeometry(120, 170, 6);
        const mtnMat = new THREE.MeshStandardMaterial({ color: def.scenery === "alpine" ? 0x5E7A6B : 0x4A3350, roughness: 1, flatShading: true });
        const mtns = new THREE.InstancedMesh(mtnGeo, mtnMat, 16);
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + rand() * 0.2;
          const r = 780 + rand() * 260;
          dummy.position.set(Math.cos(ang) * r, 40 + rand() * 30, Math.sin(ang) * r);
          dummy.rotation.set(0, rand() * Math.PI, 0);
          dummy.scale.set(1 + rand(), 0.7 + rand() * 0.8, 1 + rand());
          dummy.updateMatrix();
          mtns.setMatrixAt(i, dummy.matrix);
        }
        scene.add(mtns);
      } else {
        // City buildings with lit-window texture (neon / noir)
        const neon = def.scenery === "neon";
        const wc = document.createElement("canvas");
        wc.width = 128; wc.height = 256;
        const wctx = wc.getContext("2d")!;
        wctx.fillStyle = neon ? "#0A0F24" : "#101010";
        wctx.fillRect(0, 0, 128, 256);
        for (let y = 8; y < 248; y += 16) {
          for (let x = 8; x < 120; x += 16) {
            const lit = rand() > (neon ? 0.45 : 0.55);
            if (!lit) continue;
            wctx.fillStyle = neon
              ? (rand() > 0.5 ? "rgba(103,232,249,0.9)" : "rgba(251,191,36,0.85)")
              : "rgba(245,245,245,0.8)";
            wctx.fillRect(x, y, 9, 10);
          }
        }
        const wtex = new THREE.CanvasTexture(wc);
        wtex.colorSpace = THREE.SRGBColorSpace;
        const bMat = new THREE.MeshBasicMaterial({ map: wtex });
        const buildings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bMat, totalProps);
        const tint = new THREE.Color();
        for (let side = 0; side < 2; side++) {
          const sgn = side === 0 ? -1 : 1;
          for (let i = 0; i < perSide; i++) {
            const s = (i * spacing + side * 9 + rand() * 8) % sceneryLen;
            const latOff = sgn * (halfW + 15 + rand() * 26);
            const f = curve.frameAt(s);
            const w = 12 + rand() * 14;
            const h = (neon ? 18 : 14) + rand() * (neon ? 34 : 26);
            const d = 12 + rand() * 12;
            place(buildings, side * perSide + i, s, latOff, h / 2 - 0.1, Math.atan2(f.tx, f.tz) + (rand() - 0.5) * 0.4, w, h, d);
            tint.setHSL(neon ? 0.62 : 0, neon ? 0.25 : 0, 0.5 + rand() * 0.35);
            buildings.setColorAt(side * perSide + i, tint);
          }
        }
        scene.add(buildings);
      }
      }

      // Trackside lamps (instanced poles + glowing heads)
      const builtModelLamps = buildModelLamps();
      if (!builtModelLamps) {
      {
        const lampSpacing = 38;
        const lampCount = Math.floor(sceneryLen / lampSpacing) * 1;
        const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 6.4, 6);
        poleGeo.translate(0, 3.2, 0);
        const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x232836, roughness: 0.5, metalness: 0.6 }), lampCount);
        const bulbGeo = new THREE.SphereGeometry(0.34, 10, 8);
        const bulbs = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ color: def.colors.accent }), lampCount);
        for (let i = 0; i < lampCount; i++) {
          const sgn = i % 2 === 0 ? -1 : 1;
          const s = i * lampSpacing + rand() * 4;
          const latOff = sgn * (halfW + 2.1);
          place(poles, i, s, latOff, 0, 0, 1, 1, 1);
          const f = curve.frameAt(s);
          dummy.position.set(f.x + f.nx * (latOff - sgn * 0.9), 6.3, f.z + f.nz * (latOff - sgn * 0.9));
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          bulbs.setMatrixAt(i, dummy.matrix);
        }
        scene.add(poles, bulbs);
      }
      }

      buildModelTrackside();

      // Particle pool (sparks / nitro trail / drift puffs)
      const pCount = 260;
      const pGeo = new THREE.BufferGeometry();
      const pPos = new Float32Array(pCount * 3);
      const pCol = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) pPos[i * 3 + 1] = -50;
      pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
      const pMat = new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
      const points = new THREE.Points(pGeo, pMat);
      points.name = "particles";
      points.frustumCulled = false;
      scene.add(points);
      particlePoolRef.current = {
        points, pos: pPos, col: pCol,
        vel: new Float32Array(pCount * 3), life: new Float32Array(pCount), maxLife: new Float32Array(pCount),
        cursor: 0,
      };
    },
    [disposeScene]
  );

  const buildTrackSceneRef = useRef(buildTrackScene);
  useEffect(() => {
    buildTrackSceneRef.current = buildTrackScene;
  }, [buildTrackScene]);
  const trackDefRef = useRef(trackDef);
  trackDefRef.current = trackDef;
  // Rebuild the circuit with modeled scenery once the GLB props land
  // (procedural scenery shows until then; skip if already loaded on mount).
  useEffect(() => {
    if (areTrackModelsLoaded()) return;
    let live = true;
    void loadTrackModels().then(() => {
      if (!live) return;
      const sim = simRef.current;
      if (sim && sceneRef.current) buildTrackSceneRef.current(trackDefRef.current, sim.curve);
    });
    return () => {
      live = false;
    };
  }, []);

  const particlePoolRef = useRef<{
    points: THREE.Points; pos: Float32Array; col: Float32Array;
    vel: Float32Array; life: Float32Array; maxLife: Float32Array; cursor: number;
  } | null>(null);

  const emitParticles = useCallback((x: number, y: number, z: number, count: number, color: THREE.Color, speedSpread: number, up: number, lifeSec: number) => {
    const pool = particlePoolRef.current;
    if (!pool) return;
    for (let n = 0; n < count; n++) {
      const i = pool.cursor;
      pool.cursor = (pool.cursor + 1) % pool.life.length;
      pool.pos[i * 3] = x; pool.pos[i * 3 + 1] = y; pool.pos[i * 3 + 2] = z;
      pool.vel[i * 3] = (Math.random() - 0.5) * speedSpread;
      pool.vel[i * 3 + 1] = Math.random() * up;
      pool.vel[i * 3 + 2] = (Math.random() - 0.5) * speedSpread;
      pool.col[i * 3] = color.r; pool.col[i * 3 + 1] = color.g; pool.col[i * 3 + 2] = color.b;
      pool.life[i] = 0;
      pool.maxLife[i] = lifeSec * (0.5 + Math.random() * 0.8);
    }
  }, []);

  const updateParticles = useCallback((dt: number) => {
    const pool = particlePoolRef.current;
    if (!pool) return;
    for (let i = 0; i < pool.life.length; i++) {
      if (pool.maxLife[i] <= 0) continue;
      pool.life[i] += dt;
      if (pool.life[i] >= pool.maxLife[i]) {
        pool.maxLife[i] = 0;
        pool.pos[i * 3 + 1] = -50;
        continue;
      }
      pool.pos[i * 3] += pool.vel[i * 3] * dt;
      pool.pos[i * 3 + 1] += pool.vel[i * 3 + 1] * dt;
      pool.pos[i * 3 + 2] += pool.vel[i * 3 + 2] * dt;
      pool.vel[i * 3 + 1] -= 2.2 * dt;
    }
    (pool.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (pool.points.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  }, []);

  /* ------------------------------------------------------------------ */
  /* Race lifecycle                                                      */
  /* ------------------------------------------------------------------ */

  const resetRace = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    sim.resetToGrid();
    awardedRef.current = false;
    setResult(null);
    prevSpeeds.current.clear();
    suspState.current.clear();
    inputRef.current.left = false;
    inputRef.current.right = false;
    inputRef.current.gas = false;
    inputRef.current.brake = false;
    inputRef.current.nitro = false;
    inputRef.current.steerSmooth = 0;
    const p = sim.player;
    const pose = sim.poseOf(p);
    camPosRef.current.set(pose.x - pose.tx * 10, 4.2, pose.z - pose.tz * 10);
    camLookRef.current.set(pose.x, 1, pose.z);
  }, []);

  const beginCountdown = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    resetRace();
    setScreen("racing");
    pausedRef.current = false;
    sim.startCountdown();
    audioRef.current?.unlock();
  }, [resetRace]);

  const startRacePressed = useCallback(() => {
    if (netStatus === "connecting") return;
    const net = netRef.current;
    if (netStatus === "live" && net) {
      if (!isHost) return;
      if (duelRef.current && peersRef.current.length === 0) return;
      const startAt = Date.now() + 3600;
      net.publishStart(startAt);
      pendingStartAtRef.current = startAt;
      return;
    }
    beginCountdown();
  }, [netStatus, isHost, beginCountdown]);

  const finishRace = useCallback(() => {
    const sim = simRef.current;
    if (!sim || awardedRef.current) return;
    awardedRef.current = true;
    const placement = sim.placementOfPlayer();
    const base = DRIVE_PLACEMENT_COINS[placement] ?? 45;
    const breakdown = {
      base,
      trackBonus: Math.round(base * (trackDef.rewardMult - 1)),
      overtakeBonus: sim.overtakes * 15,
      nearMissBonus: sim.nearMisses * 10,
    };
    const coinsEarned = breakdown.base + breakdown.trackBonus + breakdown.overtakeBonus + breakdown.nearMissBonus;
    const res: DriveRaceResult = {
      trackId: trackDef.id,
      placement,
      timeSeconds: Number((sim.player.finishTime ?? sim.raceTime).toFixed(2)),
      overtakes: sim.overtakes,
      nearMisses: sim.nearMisses,
      coinsEarned,
      breakdown,
    };
    const { isBest } = onRaceComplete(res);
    setResult({ ...res, isBest });
    setScreen("results");
    audioRef.current?.finish(placement === 1);
    try {
      navigator.vibrate?.([30, 40, 30, 40, 90]);
    } catch { /* noop */ }
    netRef.current?.publishState(sim.player.totalDist, sim.player.lat, sim.player.speed, true);
  }, [onRaceComplete, trackDef]);

  const finishRaceRef = useRef(finishRace);
  finishRaceRef.current = finishRace;

  const quitToLobby = useCallback(() => {
    pausedRef.current = false;
    pendingStartAtRef.current = null;
    resetRace();
    setScreen("lobby");
  }, [resetRace]);

  /* ------------------------------------------------------------------ */
  /* Networking                                                          */
  /* ------------------------------------------------------------------ */

  /** Switch the sim between the full 6-car field and a 1v1 duel pair. */
  const applyDuel = useCallback(
    (next: boolean) => {
      if (duelRef.current === next) return;
      duelRef.current = next;
      pendingStartAtRef.current = null;
      setDuel(next);
      const sim = buildSim(trackDef);
      reconcilePeers();
      if (rendererRef.current) buildTrackScene(trackDef, sim.curve);
      resetRace();
      setScreen("lobby");
    },
    [buildSim, buildTrackScene, reconcilePeers, resetRace, trackDef]
  );

  const setupNet = useCallback(
    (code: string, host: boolean, duelFlag = false) => {
      netRef.current?.leave();
      const net = new DriveNet({ id: clientIdRef.current, name: driverName || "DRIVER", carId });
      net.duel = duelFlag;
      netRef.current = net;
      setIsHost(host);
      applyDuel(duelFlag);
      setRoomCode(code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
      net.onStatus = (status, message) => {
        setNetStatus(status);
        setNetMessage(message);
      };
      net.onPeers = (peers) => {
        peersRef.current = peers;
        // Host stamps duel=true on its state packets — adopt the duel grid.
        if (!duelRef.current && peers.some((p) => p.duel)) applyDuel(true);
        // Positions update ~10 Hz/peer via the ref; only re-render React when
        // the member/name list actually changes.
        const sig = peers.map((p) => `${p.id}:${p.name}`).join("|");
        if (sig !== peerNamesSigRef.current) {
          peerNamesSigRef.current = sig;
          setPeerNames(peers.map((p) => p.name));
        }
        reconcilePeers();
      };
      net.onStart = (startAt) => {
        pendingStartAtRef.current = startAt;
      };
      void net.connect(code).catch(() => {
        setNetStatus("error");
      });
    },
    [driverName, carId, reconcilePeers, applyDuel]
  );

  const leaveNet = useCallback(() => {
    pendingStartAtRef.current = null;
    autoStartRef.current = false;
    autoStartedRef.current = false;
    netRef.current?.leave();
    netRef.current = null;
    peersRef.current = [];
    peerNamesSigRef.current = "";
    setPeerNames([]);
    setNetStatus("idle");
    setNetMessage("");
    setRoomCode("");
    setIsHost(false);
    applyDuel(false);
    reconcilePeers();
  }, [reconcilePeers, applyDuel]);

  // Quick-match host: launch as soon as an opponent lands (or after a grace
  // period in open grid races, where AI fills the field). Duels wait for
  // the challenger indefinitely — the player can always leave manually.
  useEffect(() => {
    if (!autoStartRef.current || autoStartedRef.current) return;
    if (!isHost || netStatus !== "live" || screen !== "lobby") return;
    const peerHere = peerNames.length >= 1;
    if (duelRef.current && !peerHere) return;
    const delay = peerHere ? 900 : 5000;
    const timer = window.setTimeout(() => {
      if (autoStartedRef.current) return;
      autoStartedRef.current = true;
      startRacePressed();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [isHost, netStatus, screen, peerNames.length, startRacePressed]);

  /* ------------------------------------------------------------------ */
  /* Main loop                                                           */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } catch {
      setWebglOk(false);
      return;
    }
    rendererRef.current = renderer;
    cameraRef.current = new THREE.PerspectiveCamera(62, 16 / 9, 0.2, 3200);
    audioRef.current = new DriveAudio(muted);

    const sim = buildSim(getTrackById(trackId));
    buildTrackScene(getTrackById(trackId), sim.curve);
    resetRace();

    // Motion-blur post pass (afterimage trails scaled by speed/nitro)
    try {
      const composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(sceneRef.current!, cameraRef.current!);
      composer.addPass(renderPass);
      const afterimage = new AfterimagePass(0.0);
      composer.addPass(afterimage);
      composer.addPass(new OutputPass());
      composerRef.current = composer;
      afterimageRef.current = afterimage;
      renderPassRef.current = renderPass;
    } catch {
      composerRef.current = null;
    }

    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;
    let netTimer = 0;
    const sparkColor = new THREE.Color(0xffb03a);
    const nitroColor = new THREE.Color(0x38bdf8);
    const driftColor = new THREE.Color(0x9aa3ad);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      if (composerRef.current) {
        composerRef.current.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        composerRef.current.setSize(w, h);
      }
      const cam = cameraRef.current;
      if (cam) {
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const publishHud = () => {
      const s = simRef.current;
      if (!s) return;
      const p = s.player;
      const L = s.curve.length;
      const lap = Math.min(s.def.laps, Math.floor(Math.max(0, p.totalDist) / L) + 1);
      const standings = s.standings();
      const leader = standings[0];
      const byColor = (id: string) => {
        const r = s.racers.find((x) => x.id === id);
        if (!r) return "#FFFFFF";
        const idx = s.racers.indexOf(r);
        if (r.isPlayer) return livePropsRef.current.livery.body;
        if (r.remote) {
          const peer = peersRef.current[idx - 1];
          if (peer) return getCarById(peer.carId).livery.body;
        }
        return getCarById(AI_GRID[idx - 1]?.carId ?? "phantom").livery.body;
      };
      setHud({
        speedKmh: Math.round(p.speed * 3.6),
        speedNorm: Math.min(1, p.speed / 62),
        lap,
        placement: s.placementOfPlayer(),
        totalRacers: s.racers.length,
        nitro: s.nitro,
        nitroActive: s.nitroActive,
        drafting: s.drafting,
        offroad: p.offroad,
        raceTime: s.raceTime,
        countdownStep: s.countdownStep,
        standings: standings.map((r) => ({
          id: r.id,
          name: r.name,
          isPlayer: r.isPlayer,
          color: byColor(r.id),
          gap: r.finished
            ? fmtTime(r.finishTime ?? 0)
            : r.id === leader?.id
              ? "LEADER"
              : `${Math.max(0, Math.round(leader.totalDist - r.totalDist))}m`,
        })),
        dots: s.racers.map((r) => {
          const pose = s.poseOf(r);
          const [mx, my] = s.curve.toMap(pose.x, pose.z);
          return { id: r.id, mx, my, isPlayer: r.isPlayer };
        }),
        message: messageRef.current && Date.now() < messageRef.current.until ? messageRef.current.text : null,
        messageId: messageRef.current ? messageRef.current.id : 0,
      });
    };

    const showBanner = (text: string, ms: number) => {
      messageSeqRef.current += 1;
      messageRef.current = { text, until: Date.now() + ms, id: messageSeqRef.current };
    };

    const frame = (now: number) => {
      raf = window.requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const scene = sceneRef.current;
      const cam = cameraRef.current;
      const s = simRef.current;
      if (!scene || !cam || !s) return;

      // Networked countdown trigger (works from lobby, pause, results, or mid-race restart)
      if (pendingStartAtRef.current !== null) {
        if (Date.now() >= pendingStartAtRef.current - 3450) {
          pendingStartAtRef.current = null;
          beginCountdown();
        }
      }

      // --- Input gather -------------------------------------------------
      const keys = keysRef.current;
      const touch = inputRef.current;
      let steerTarget = 0;
      if (keys.has("ArrowLeft") || keys.has("KeyA") || touch.left) steerTarget -= 1;
      if (keys.has("ArrowRight") || keys.has("KeyD") || touch.right) steerTarget += 1;
      touch.steerSmooth += (steerTarget - touch.steerSmooth) * Math.min(1, dt * 9);
      const gasHeld = keys.has("ArrowUp") || keys.has("KeyW") || touch.gas;
      const input: DriveInput = {
        steer: touch.steerSmooth,
        throttle: autoThrottleRef.current ? 1 : gasHeld ? 1 : 0,
        brake: keys.has("ArrowDown") || keys.has("KeyS") || touch.brake ? 1 : 0,
        nitro: keys.has("Space") || keys.has("ShiftLeft") || keys.has("ShiftRight") || touch.nitro,
      };

      const isPaused = pausedRef.current || screenRef.current === "paused";
      if (!isPaused && screenRef.current !== "lobby") {
        s.step(dt, input);
      } else if (screenRef.current === "lobby") {
        s.step(dt, { steer: 0, throttle: 0, brake: 0, nitro: false });
      }

      // --- Events → audio / haptics / messages --------------------------
      if (!isPaused) {
        for (const ev of s.drainEvents()) {
          const audio = audioRef.current;
          switch (ev.type) {
            case "countdown": audio?.beep(false); break;
            case "go":
              audio?.beep(true);
              showBanner("GO!", 1100);
              break;
            case "crash": {
              audio?.crash();
              shakeRef.current = Math.min(1.2, shakeRef.current + 0.8);
              const pp = s.poseOf(s.player);
              emitParticles(pp.x + pp.tx * 2, 0.7, pp.z + pp.tz * 2, 16, sparkColor, 7, 4, 0.55);
              try { navigator.vibrate?.(60); } catch { /* noop */ }
              break;
            }
            case "overtake":
              audio?.overtake();
              showBanner("OVERTAKE!", 1300);
              break;
            case "nearmiss":
              audio?.nearMiss();
              showBanner("NEAR MISS +NITRO", 1300);
              break;
            case "lap":
              audio?.lap();
              showBanner(`LAP ${ev.lap}`, 1600);
              break;
            case "finalLap":
              audio?.lap();
              showBanner("FINAL LAP!", 1900);
              break;
            case "nitroOn": audio?.nitroOn(); break;
            case "finish": break;
          }
        }
      }

      // --- Peer state -----------------------------------------------------
      // Purge silent peers even when no new packets arrive to trigger cleanup.
      // (peer.ts is a Date.now() receive timestamp, unlike the RAF clock.)
      const receiveNow = Date.now();
      if (peersRef.current.some((peer) => receiveNow - peer.ts > 5000)) {
        peersRef.current = peersRef.current.filter((peer) => receiveNow - peer.ts <= 5000);
        const sig = peersRef.current.map((p) => `${p.id}:${p.name}`).join("|");
        if (sig !== peerNamesSigRef.current) {
          peerNamesSigRef.current = sig;
          setPeerNames(peersRef.current.map((p) => p.name));
        }
        reconcilePeers();
      }
      for (let idx = 0; idx < peersRef.current.length; idx++) {
        const peer = peersRef.current[idx];
        const r = s.racers[idx + 1];
        if (r?.remote) s.applyRemoteState(r.id, peer.total, peer.lat);
      }
      netTimer += dt;
      if (netTimer > 0.1 && (screenRef.current === "racing" || screenRef.current === "results")) {
        netTimer = 0;
        const p = s.player;
        netRef.current?.publishState(p.totalDist, p.lat, p.speed, p.finished);
      }

      // --- Pose the cars --------------------------------------------------
      const p = s.player;
      const nitroBoost = s.nitroActive ? 1 : 0;
      for (let i = 0; i < s.racers.length; i++) {
        const r = s.racers[i];
        const build = ensureCarMeshRef.current(r, i);
        if (!build) continue;
        const pose = s.poseOf(r);
        const yaw = Math.atan2(pose.tx, pose.tz);
        const bob = Math.sin(now * 0.004 + i * 2.1) * 0.012 * Math.min(1, r.speed / 20);
        build.group.position.set(pose.x, bob, pose.z);
        const prevSpeed = prevSpeeds.current.get(r.id) ?? r.speed;
        const accel = dt > 0 ? (r.speed - prevSpeed) / dt : 0;
        prevSpeeds.current.set(r.id, r.speed);
        build.group.rotation.set(
          THREE.MathUtils.clamp(-accel * 0.0035, -0.06, 0.08),
          yaw,
          THREE.MathUtils.clamp(-r.steerVisual * 0.05 - r.latVel * 0.007, -0.13, 0.13)
        );
        // Spring suspension on the inner chassis: compresses under braking,
        // lifts under acceleration, and jiggles over rough off-road ground.
        {
          let st = suspState.current.get(r.id);
          if (!st) { st = { y: 0, v: 0 }; suspState.current.set(r.id, st); }
          const load = THREE.MathUtils.clamp(-accel * 0.004, -0.05, 0.07);
          const rough = r.isPlayer && r.offroad && r.speed > 4 ? Math.sin(now * 0.035 + i) * 0.02 : 0;
          const target = rough - load;
          st.v += ((target - st.y) * 120 - st.v * 14) * dt;
          st.y += st.v * dt;
          build.body.position.y = THREE.MathUtils.clamp(st.y, -0.06, 0.08);
          build.body.rotation.z = THREE.MathUtils.clamp(-r.steerVisual * 0.035, -0.05, 0.05);
        }
        for (const spin of build.spinners) spin.rotation.x += (r.speed * dt) / (build.wheelRadius || 0.34);
        for (const pivot of build.steerPivots) pivot.rotation.y = -r.steerVisual * 0.4;
        const isNitroCar = r.isPlayer && s.nitroActive;
        const flameI = Math.min(1.5, Math.max(0, (input.throttle > 0.5 && r.speed < r.topSpeed * 0.98 ? 0.55 : 0.12) + (isNitroCar ? 1 : 0) + Math.max(0, accel) * 0.03));
        build.setFlame(r.isPlayer ? flameI : Math.min(0.8, flameI * 0.8), isNitroCar);
        const braking = r.isPlayer ? input.brake > 0.2 : accel < -4;
        build.setBrakeLight(braking);
        // Particles
        if (r.isPlayer && s.nitroActive && r.speed > 8) {
          emitParticles(pose.x - pose.tx * 2.5, 0.5, pose.z - pose.tz * 2.5, 2, nitroColor, 2.5, 0.8, 0.4);
        }
        if (r.isPlayer && r.drift > 0.55 && r.speed > 18) {
          emitParticles(pose.x - pose.tx * 1.6, 0.25, pose.z - pose.tz * 1.6, 1, driftColor, 1.5, 1.2, 0.7);
        }
      }

      // --- Camera ---------------------------------------------------------
      const poseP = s.poseOf(p);
      const speedFactor = Math.min(1, p.speed / 55);
      if (screenRef.current === "lobby") {
        const t = now * 0.00016;
        const orbit = new THREE.Vector3(
          poseP.x + Math.sin(t) * 9.5,
          2.7 + Math.sin(now * 0.0003) * 0.7,
          poseP.z + Math.cos(t) * 9.5
        );
        camPosRef.current.lerp(orbit, Math.min(1, dt * 2.2));
        camLookRef.current.lerp(new THREE.Vector3(poseP.x, 0.9, poseP.z), Math.min(1, dt * 3));
        cam.fov += (52 - cam.fov) * Math.min(1, dt * 3);
      } else {
        // Portrait phones get a pulled-back, wider chase view so the road ahead stays readable.
        const portraitPull = cam.aspect > 0 && cam.aspect < 1 ? 1.32 : 1;
        const dist = (9.5 + speedFactor * 2.6 + nitroBoost * 1.2) * portraitPull;
        const height = (3.4 + speedFactor * 0.9) * (portraitPull > 1 ? 1.18 : 1);
        const desired = new THREE.Vector3(
          poseP.x - poseP.tx * dist + poseP.nx * p.lat * -0.22,
          height,
          poseP.z - poseP.tz * dist + poseP.nz * p.lat * -0.22
        );
        const k = 1 - Math.exp(-dt * (screenRef.current === "racing" ? 7 : 3));
        camPosRef.current.lerp(desired, k);
        const lookTarget = new THREE.Vector3(
          poseP.x + poseP.tx * 13,
          1.15,
          poseP.z + poseP.tz * 13
        );
        camLookRef.current.lerp(lookTarget, 1 - Math.exp(-dt * 9));
        const targetFov = 62 + speedFactor * 7 + nitroBoost * 12 + (portraitPull > 1 ? 7 : 0);
        cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 5);
      }
      shakeRef.current *= Math.exp(-5 * dt);
      const shake = shakeRef.current + (p.offroad && p.speed > 10 ? 0.16 : 0);
      cam.position.copy(camPosRef.current);
      if (shake > 0.01) {
        cam.position.x += (Math.random() - 0.5) * shake * 0.5;
        cam.position.y += (Math.random() - 0.5) * shake * 0.35;
      }
      cam.lookAt(camLookRef.current);
      cam.updateProjectionMatrix();

      // Sky + sun follow
      const sky = scene.getObjectByName("sky");
      if (sky) sky.position.set(camPosRef.current.x, 0, camPosRef.current.z);
      const sun = scene.getObjectByName("sun") as THREE.DirectionalLight | undefined;
      if (sun) {
        sun.position.set(poseP.x + 70, 110, poseP.z + 45);
        sun.target.position.set(poseP.x, 0, poseP.z);
      }

      updateParticles(dt);
      if (afterimageRef.current) {
        const blurAmt = screenRef.current === "racing"
          ? Math.min(0.88, speedFactor * 0.5 + nitroBoost * 0.38)
          : 0;
        const dampUniform = afterimageRef.current.uniforms["damp"];
        dampUniform.value += (blurAmt - dampUniform.value) * 0.1;
        if (blurAmt === 0 && dampUniform.value < 0.01) dampUniform.value = 0;
      }
      if (composerRef.current) composerRef.current.render();
      else renderer.render(scene, cam);

      // Engine audio
      const audio = audioRef.current;
      if (audio) {
        const racing = screenRef.current === "racing" && !isPaused;
        const revving = s.phase === "countdown" && !isPaused;
        const norm = Math.min(1, p.speed / 62);
        audio.setEngine(revving ? 0.3 + input.throttle * 0.35 : norm, racing || revving, s.nitroActive);
      }

      // Finish detection
      if (s.resultsReady && screenRef.current === "racing" && !awardedRef.current) {
        finishRace();
      }

      hudTimer += dt;
      if (hudTimer > 0.08) {
        hudTimer = 0;
        publishHud();
      }
    };
    raf = window.requestAnimationFrame(frame);

    const onVis = () => {
      if (document.hidden && screenRef.current === "racing") {
        pausedRef.current = true;
        setScreen("paused");
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      ro.disconnect();
      if (sceneRef.current) disposeScene(sceneRef.current);
      sceneRef.current = null;
      composerRef.current?.dispose?.();
      composerRef.current = null;
      afterimageRef.current = null;
      renderPassRef.current = null;
      renderer.dispose();
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const autoThrottleRef = useRef(autoThrottle);
  autoThrottleRef.current = autoThrottle;

  // Rebuild world when the circuit changes (skip the mount run — the main
  // loop effect already built the initial circuit).
  const firstTrackRunRef = useRef(true);
  useEffect(() => {
    if (firstTrackRunRef.current) {
      firstTrackRunRef.current = false;
      return;
    }
    if (!rendererRef.current) return;
    const sim = buildSim(trackDef);
    reconcilePeers();
    buildTrackScene(trackDef, sim.curve);
    resetRace();
    setScreen("lobby");
    pausedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId]);

  // Connect to room handed over by the main menu or invite link once the
  // renderer and initial sim exist (avoiding double scene builds).
  useEffect(() => {
    if (initialNet) {
      autoStartRef.current = Boolean(initialNet.autoStart);
      setupNet(initialNet.code, initialNet.host, initialNet.duel);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const code = (params.get("drive") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length >= 4) setupNet(code, false, params.get("duel") !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the sim's player car in step with garage/shagno changes.
  useEffect(() => {
    const sim = simRef.current;
    if (sim) {
      const meta = getCarMeta(carId);
      sim.player.topSpeed = meta.topSpeedMps;
      sim.player.handling = meta.handling;
      sim.player.nitroStat = meta.nitro;
      sim.player.name = driverName || "DRIVER";
    }
  }, [carId, driverName]);

  useEffect(() => {
    if (!netRef.current) return;
    // Refresh the advertised profile (name/car) for peers on next publish.
    netRef.current.updateProfile(driverName || "DRIVER", carId);
    netRef.current.publishState(simRef.current?.player.totalDist ?? 0, simRef.current?.player.lat ?? 0, 0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverName, carId]);

  // Audio mute sync + dispose on unmount
  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);
  useEffect(() => {
    return () => {
      if (linkCopiedTimerRef.current !== null) window.clearTimeout(linkCopiedTimerRef.current);
      audioRef.current?.dispose();
      netRef.current?.leave();
    };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Keyboard                                                            */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editing = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
      if (editing) return;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
      audioRef.current?.unlock();
      if (e.code === "Escape" || e.code === "KeyP") {
        if (screenRef.current === "racing") {
          pausedRef.current = true;
          setScreen("paused");
        } else if (screenRef.current === "paused") {
          pausedRef.current = false;
          setScreen("racing");
        }
        return;
      }
      if (e.code === "Enter" && screenRef.current === "lobby") {
        startRacePressed();
        return;
      }
      keysRef.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const blur = () => {
      keysRef.current.clear();
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.gas = false;
      inputRef.current.brake = false;
      inputRef.current.nitro = false;
    };
    window.addEventListener("keydown", down, { passive: false });
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [startRacePressed]);

  const bindTouch = (keyName: "left" | "right" | "gas" | "brake" | "nitro") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      audioRef.current?.unlock();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      inputRef.current[keyName] = true;
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      inputRef.current[keyName] = false;
    },
    onPointerCancel: () => {
      inputRef.current[keyName] = false;
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const togglePause = () => {
    if (screen === "racing") {
      pausedRef.current = true;
      setScreen("paused");
    } else if (screen === "paused") {
      pausedRef.current = false;
      setScreen("racing");
    }
  };

  const inRace = screen === "racing" || screen === "paused";
  const countdownStep = hud?.countdownStep ?? 0;

  return (
    <div ref={containerRef} className="fixed inset-0 z-30 overflow-hidden bg-[#0b0914] text-[#f8f4e6] select-none">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
      {!webglOk && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0b0914]/92 px-6 text-center">
          <p className="panel font-data px-5 py-4 text-xs text-[#fef08a] uppercase">
            WebGL unavailable — APEX GP needs a WebGL-capable browser.
          </p>
        </div>
      )}

      {/* Nitro border glow */}
      {hud?.nitroActive && (
        <div className="pointer-events-none absolute inset-0 z-10 border-4 border-[#38bdf8]" />
      )}

      {/* ---------- Top HUD ---------- */}
      {inRace && hud && (
        <>
          <div className="pt-safe edge-safe-hud absolute top-0 left-0 z-20 p-3 sm:p-4">
            <div className="panel-dim flex items-center gap-2 px-2.5 py-1.5">
              <Gauge className="h-5 w-5 text-[#fbbf24]" />
              <div>
                <p className="font-display text-lg leading-none font-bold text-[#fef08a] sm:text-2xl">
                  {hud.speedKmh}
                  <span className="font-data ml-1 text-[11px] text-[#a89fc4]">KM/H</span>
                </p>
                <div className="inset-panel mt-1.5 h-2.5 w-32 overflow-hidden p-0.5 sm:w-40">
                  <div
                    className={cn("progress-fill h-full transition-[width] duration-100", hud.nitroActive ? "text-[#38bdf8]" : "text-[#fbbf24]")}
                    style={{ width: `${Math.min(100, hud.speedNorm * 100)}%` }}
                  />
                </div>
              </div>
            </div>
            {hud.offroad && hud.speedKmh > 25 && (
              <p className="font-data animate-soft-blink mt-1 inline-block border-2 border-[#ef4444] bg-[#2e0e14] px-2 py-0.5 text-[11px] font-bold text-[#fecaca] uppercase">
                OFF ROAD!
              </p>
            )}
          </div>

          <div className="pt-safe absolute top-0 left-1/2 z-20 -translate-x-1/2 pt-3 sm:pt-4">
            <div className="panel-dim flex flex-col items-center px-3 py-1.5">
              <p className="font-display text-sm leading-none font-bold text-[#fef08a] sm:text-lg">
                P{hud.placement}<span className="text-[#a89fc4]">/{hud.totalRacers}</span>
              </p>
              <p className="font-data mt-1 text-[11px] font-bold text-[#f8f4e6] uppercase">
                L{hud.lap}/{trackDef.laps} * {fmtTime(hud.raceTime)}
              </p>
            </div>
          </div>

          <div className="pt-safe edge-safe-hud absolute top-0 right-0 z-20 flex flex-col items-end gap-2 p-3 sm:p-4">
            <div className="flex items-center gap-1.5">
              {netStatus === "live" && (
                <span className="font-data flex items-center gap-1 border-2 border-[#34d399] bg-[#06291f] px-2 py-1 text-[11px] font-bold text-[#6ee7b7] uppercase">
                  <Wifi className="h-3 w-3" /> {roomCode || "LIVE"}
                </span>
              )}
              <button
                type="button"
                onClick={togglePause}
                aria-label={screen === "paused" ? "Resume race" : "Pause race"}
                className="tap-icon-sm btn flex h-9 w-9 cursor-pointer items-center justify-center"
              >
                {screen === "paused" ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            </div>
            {/* Standings */}
            <div className="panel-dim hidden w-44 p-1.5 sm:block">
              {hud.standings.slice(0, 6).map((sRow, i) => (
                <div
                  key={sRow.id}
                  className={cn(
                    "font-data flex items-center gap-1.5 px-1.5 py-[3px] text-[11px]",
                    sRow.isPlayer && "border border-[#fef08a] bg-[#2c244a] font-bold text-[#fef08a]"
                  )}
                >
                  <span className="w-3 font-bold text-[#a89fc4]">{i + 1}</span>
                  <span className="h-2 w-2 shrink-0 border border-[#0b0914]" style={{ backgroundColor: sRow.color }} />
                  <span className="flex-1 truncate font-bold">{sRow.name}</span>
                  <span className="text-[#a89fc4]">{sRow.gap}</span>
                </div>
              ))}
            </div>
            {/* Mini-map */}
            <div className="panel-dim hidden p-2 md:block">
              <svg width="132" height="92" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                <path d={minimapPath} fill="none" stroke="#a89fc4" strokeWidth="3.5" strokeLinejoin="miter" />
                {hud.dots.map((d) => (
                  <rect
                    key={d.id}
                    x={d.mx * 100 - (d.isPlayer ? 4 : 2.5)}
                    y={d.my * 100 - (d.isPlayer ? 4 : 2.5)}
                    width={d.isPlayer ? 8 : 5}
                    height={d.isPlayer ? 8 : 5}
                    fill={d.isPlayer ? "#fef08a" : "#38bdf8"}
                    stroke="#0b0914"
                    strokeWidth="1"
                  />
                ))}
              </svg>
            </div>
          </div>

          {/* Landscape nudge */}
          {isPortrait && isTouchUi && !rotateDismissed && screen === "racing" && (
            <div className="absolute top-16 left-1/2 z-20 -translate-x-1/2 sm:top-20">
              <div className="panel-dim flex items-center gap-1 border-[#38bdf8] py-1 pr-1 pl-2.5">
                <button type="button" onClick={() => void tryLockLandscape()} className="font-data flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-[#7dd3fc] uppercase">
                  <RotateCw className="h-3 w-3" /> ROTATE FOR 3D
                </button>
                <button type="button" onClick={() => setRotateDismissed(true)} aria-label="Dismiss rotation hint" className="flex h-6 w-6 cursor-pointer items-center justify-center text-[#a89fc4] hover:text-[#f8f4e6]">
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}

          {/* Centre callout */}
          {hud.message && (
            <div key={hud.messageId} className="pointer-events-none absolute top-[26%] left-1/2 z-20 -translate-x-1/2">
              <p className="logo animate-go-burst text-center text-2xl sm:text-4xl">
                {hud.message}
              </p>
            </div>
          )}

          {/* Nitro bar */}
          <div className={cn("pb-safe absolute bottom-0 left-1/2 z-20 w-full max-w-md -translate-x-1/2 px-4", isTouchUi ? "pb-40 sm:pb-44" : "pb-3")}>
            {hud.drafting && !hud.nitroActive && (
              <p className="font-data animate-soft-blink mb-1 text-center text-[11px] font-bold text-[#34d399] uppercase">
                SLIPSTREAM * CHARGING NITRO
              </p>
            )}
            <div className={cn("panel-dim flex items-center gap-2 px-2.5 py-1.5", hud.nitro >= 100 && "border-[#fef08a]")}>
              <Zap className={cn("h-4 w-4 shrink-0", hud.nitroActive ? "fill-[#38bdf8] text-[#38bdf8]" : hud.nitro >= 100 ? "animate-soft-blink text-[#fef08a]" : "text-[#a89fc4]")} />
              <div className="inset-panel h-3 flex-1 overflow-hidden p-0.5">
                <div
                  className={cn("progress-fill h-full", hud.nitroActive ? "text-[#38bdf8]" : hud.nitro >= 100 ? "text-[#fbbf24]" : "text-[#38bdf8]")}
                  style={{ width: `${hud.nitro}%` }}
                />
              </div>
              <span className="font-data hidden text-[11px] font-bold text-[#f8f4e6] uppercase sm:block">
                {hud.nitroActive ? "NITRO!" : hud.nitro >= 100 ? "SPACE/SHIFT" : "NITRO"}
              </span>
            </div>
          </div>
        </>
      )}

      {/* Countdown lights */}
      {screen === "racing" && countdownStep > 0 && (
        <div className="absolute top-[18%] left-1/2 z-30 -translate-x-1/2">
          <div className="panel flex items-center gap-3 px-5 py-3">
            {[3, 2, 1].map((n) => (
              <span
                key={n}
                className={cn(
                  "h-6 w-6 border-2 transition-colors",
                  countdownStep <= n ? "animate-light-pop border-[#fecaca] bg-[#ef4444]" : "border-[#3a3258] bg-[#141122]"
                )}
              />
            ))}
          </div>
          <p className="logo-sub font-data mt-3 text-center text-xs font-bold text-[#fef08a] uppercase">
            GET READY!
          </p>
        </div>
      )}

      {/* ---------- Touch driving controls ---------- */}
      {isTouchUi && screen === "racing" && (
        <>
          <div className="pb-safe edge-safe-hud absolute bottom-0 left-0 z-20 flex gap-2.5 p-4" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
            <button type="button" {...bindTouch("left")} aria-label="Steer left" className="btn flex h-20 w-20 touch-none items-center justify-center bg-[#141122]/90">
              <ChevronLeft className="h-9 w-9" />
            </button>
            <button type="button" {...bindTouch("right")} aria-label="Steer right" className="btn flex h-20 w-20 touch-none items-center justify-center bg-[#141122]/90">
              <ChevronRight className="h-9 w-9" />
            </button>
          </div>
          <div className="pb-safe edge-safe-hud absolute right-0 bottom-0 z-20 flex items-end gap-2.5 p-4" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
            <button
              type="button"
              {...bindTouch("nitro")}
              aria-label="Nitro boost"
              className={cn(
                "flex h-16 w-16 touch-none flex-col items-center justify-center",
                hud && hud.nitro > 2 ? "btn-cyan" : "btn opacity-60"
              )}
            >
              <Zap className="h-5 w-5" />
              <span className="font-data text-[10px] font-bold">NTR</span>
            </button>
            <button type="button" {...bindTouch("brake")} aria-label="Brake" className="btn flex h-16 w-16 touch-none flex-col items-center justify-center border-[#ef4444] bg-[#2e0e14]/95 text-[#fecaca]">
              <span className="font-data text-[12px] font-bold">BRK</span>
            </button>
            {!autoThrottle && (
              <button type="button" {...bindTouch("gas")} aria-label="Accelerate" className="btn flex h-20 w-20 touch-none flex-col items-center justify-center border-[#34d399] bg-[#06291f]/95 text-[#6ee7b7]">
                <span className="font-data text-[12px] font-bold">GAS</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* ---------- Lobby ---------- */}
      {screen === "lobby" && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between overflow-y-auto">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0b0914]/88 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-[#0b0914]/94 via-[#0b0914]/70 to-transparent" />

          <div className="pt-safe edge-safe-hud relative flex items-center justify-between gap-2 p-3 sm:p-4">
            <button type="button" onClick={onExit} className="tap-pill btn font-data flex cursor-pointer items-center gap-1 px-3 py-2 text-[11px] font-bold uppercase">
              <ChevronLeft className="h-4 w-4" /> Main menu
            </button>
            <div className="flex items-center gap-1.5">
              <span className="font-data flex items-center gap-1.5 border-2 border-[#fbbf24] bg-[#2a1f0b] px-2.5 py-1 text-[12px] font-bold text-[#fef08a]">
                <Coins className="h-3.5 w-3.5 text-[#fbbf24]" /> {coins.toLocaleString()}
              </span>
              <button type="button" onClick={onOpenRecords} aria-label="Track records" className="tap-icon-sm btn flex h-9 w-9 cursor-pointer items-center justify-center">
                <Trophy className="h-4 w-4 text-[#fbbf24]" />
              </button>
              <button type="button" onClick={onToggleMute} aria-label={muted ? "Unmute" : "Mute"} className="tap-icon-sm btn flex h-9 w-9 cursor-pointer items-center justify-center">
                {muted ? <VolumeX className="h-4 w-4 opacity-60" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="pb-safe edge-safe-hud relative px-3 sm:px-4" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
            <div className="mx-auto w-full max-w-3xl">
              <div className="panel-dim mx-auto w-fit px-4 py-2 text-center">
                <p className="font-data text-[10px] font-bold tracking-[0.2em] text-[#a89fc4] uppercase">3D CHASE · GRAND PRIX</p>
                <h2 className="logo mt-1 text-xl sm:text-2xl">
                  DRIVE GP
                </h2>
              </div>
              {isPortrait && isTouchUi && !rotateDismissed && (
                <div className="mt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => void tryLockLandscape()}
                    className="btn font-data flex cursor-pointer items-center gap-1.5 border-[#38bdf8] px-3 py-1.5 text-[11px] font-bold text-[#7dd3fc] uppercase"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> ROTATE FOR LANDSCAPE 3D
                  </button>
                </div>
              )}

              {/* Tracks */}
              <div className="scrollbar-none mt-3 flex snap-x gap-2 overflow-x-auto pb-1" role="group" aria-label="Choose track">
                {DRIVE_TRACKS.map((t) => {
                  const active = t.id === trackId;
                  const lenKm = ((trackLengths.get(t.id) ?? 0) * t.laps) / 1000;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => props.onTrackChange(t.id)}
                      aria-pressed={active}
                      className={cn(
                        "min-w-[178px] flex-1 cursor-pointer snap-start border-2 p-3 text-left shadow-[3px_3px_0_#040308]",
                        active ? "border-[#fef08a] bg-[#2c244a]" : "border-[#3a3258] bg-[#141122]/95 hover:border-[#f8f4e6]"
                      )}
                    >
                      <span className="flex items-center gap-1.5">
                        <Flag className="h-3.5 w-3.5 shrink-0" style={{ color: t.colors.accent }} />
                        <span className="font-data whitespace-nowrap text-[11px] font-bold text-[#fef08a]">{t.name}</span>
                      </span>
                      <span className="font-data mt-0.5 block text-[11px] leading-snug text-[#a89fc4]">{t.tagline}</span>
                      <span className="font-data mt-1.5 block whitespace-nowrap text-[10px] text-[#f8f4e6] uppercase">
                        {t.laps}L * {lenKm.toFixed(1)}KM * x{t.rewardMult.toFixed(2)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Car strip */}
              <div className="scrollbar-none mt-2 flex items-stretch gap-2 overflow-x-auto pb-1" role="group" aria-label="Choose car">
                {CAR_CATALOG.map((car) => {
                  const owned = ownedCars.includes(car.id);
                  const active = car.id === carId;
                  const meta = getCarMeta(car.id);
                  return (
                    <button
                      key={car.id}
                      type="button"
                      onClick={() => (owned ? onSelectCar(car.id) : onOpenGarage())}
                      aria-pressed={active}
                      aria-label={owned ? `Drive ${car.name}` : `${car.name}, ${meta.price} coins in garage`}
                      className={cn(
                        "relative min-w-[88px] flex-1 cursor-pointer border-2 p-2 shadow-[2px_2px_0_#040308]",
                        active ? "border-[#fef08a] bg-[#2c244a]" : "border-[#3a3258] bg-[#141122]/95 hover:border-[#f8f4e6]"
                      )}
                    >
                      <span className="block h-8">
                        <CarPreview livery={car.id === carId ? livery : car.livery} idSuffix={`drive-${car.id}`} />
                      </span>
                      <span className="font-data block truncate text-center text-[10px] font-bold uppercase">{car.name}</span>
                      {!owned && (
                        <span className="font-data mt-0.5 flex items-center justify-center gap-1 text-[9px] text-[#fbbf24]">
                          <Coins className="h-2.5 w-2.5" /> {meta.price.toLocaleString()}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button type="button" onClick={onOpenGarage} className="btn flex min-w-[86px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 p-2">
                  <Wrench className="h-4 w-4 text-[#fbbf24]" />
                  <span className="font-data whitespace-nowrap text-[10px] font-bold">GARAGE</span>
                </button>
              </div>

              {/* Room + race controls */}
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <div className="panel-dim flex flex-1 items-center gap-1.5 p-1.5">
                  <Users className="ml-1.5 h-4 w-4 shrink-0 text-[#a89fc4]" />
                  {netStatus === "live" ? (
                    <>
                      <div className="min-w-0 flex-1 px-1">
                        <p className="font-data truncate text-[12px] font-bold text-[#34d399]">
                          {duel
                            ? `1V1 DUEL RM ${roomCode} * ${peerNames.length + 1}/2`
                            : `RM ${roomCode} * ${peerNames.length + 1}/6`}
                        </p>
                        <p className="font-data truncate text-[10px] text-[#a89fc4]">
                          {peerNames.length
                            ? peerNames.join(" * ")
                            : duel
                              ? "Share code/link — waiting for challenger…"
                              : "Waiting..."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const url = new URL(window.location.href);
                          url.search = "";
                          url.searchParams.set("drive", roomCode);
                          if (duel) url.searchParams.set("duel", "1");
                          const text = url.toString();
                          if (!navigator.clipboard?.writeText) return;
                          void navigator.clipboard
                            .writeText(text)
                            .then(() => {
                              setLinkCopied(true);
                              if (linkCopiedTimerRef.current !== null) {
                                window.clearTimeout(linkCopiedTimerRef.current);
                              }
                              linkCopiedTimerRef.current = window.setTimeout(() => setLinkCopied(false), 1600);
                            })
                            .catch(() => {});
                        }}
                        aria-label="Copy invite link"
                        className="btn font-data flex cursor-pointer items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[#7dd3fc] uppercase"
                      >
                        <Link2 className="h-3.5 w-3.5" /> {linkCopied ? "OK" : "LINK"}
                      </button>
                      <button type="button" onClick={leaveNet} className="btn font-data cursor-pointer px-2.5 py-1.5 text-[11px] font-bold text-[#fecaca]">
                        LEAVE
                      </button>
                    </>
                  ) : (
                    <>
                      {initialNet ? (
                        <p className="font-data flex-1 px-2 text-[11px] font-bold text-[#7dd3fc] uppercase">
                          LINKING TO ROOM {initialNet.code}…
                        </p>
                      ) : (
                        <>
                      <button
                        type="button"
                        onClick={() => setupNet(randomDriveRoomCode(), true)}
                        disabled={netStatus === "connecting"}
                        className="btn-gold font-data cursor-pointer px-2.5 py-2 text-[11px] font-bold uppercase disabled:opacity-50"
                      >
                        {netStatus === "connecting" ? "LINK..." : "HOST"}
                      </button>
                      <input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5))}
                        placeholder="CODE"
                        aria-label="Room code"
                        className="font-display min-w-0 flex-1 bg-transparent px-1 text-center text-xs font-bold tracking-[0.2em] text-[#fef08a] uppercase outline-none placeholder:text-[#6c6487]"
                      />
                      <button
                        type="button"
                        onClick={() => joinCode.length >= 4 && setupNet(joinCode, false)}
                        disabled={joinCode.length < 4 || netStatus === "connecting"}
                        className="btn font-data cursor-pointer px-2.5 py-2 text-[11px] font-bold uppercase disabled:opacity-40"
                      >
                        JOIN
                      </button>
                      <button
                        type="button"
                        onClick={() => setupNet(randomDriveRoomCode(), true, true)}
                        disabled={netStatus === "connecting"}
                        aria-label="Host a 1v1 duel room"
                        className="btn font-data flex cursor-pointer items-center gap-1 px-2.5 py-2 text-[11px] font-bold text-[#fef08a] uppercase disabled:opacity-50"
                      >
                        <Swords className="h-3.5 w-3.5 text-[#fbbf24]" /> 1V1
                      </button>
                        </>
                      )}
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={startRacePressed}
                  disabled={netStatus === "connecting" || (netStatus === "live" && !isHost) || (duel && peerNames.length === 0)}
                  className="btn-gold font-display flex cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-xs font-bold uppercase disabled:opacity-60 sm:min-w-[200px]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>
                    {netStatus === "connecting"
                      ? "CONNECTING..."
                      : netStatus === "live" && !isHost
                        ? "WAIT HOST"
                        : duel && peerNames.length === 0
                          ? "WAIT CHALLENGER"
                          : "RACE!"}
                  </span>
                </button>
              </div>
              {netMessage && (
                <p className={cn("font-data mt-1.5 text-center text-[11px] uppercase", netStatus === "error" ? "text-[#fecaca]" : "text-[#a89fc4]")}>
                  {netMessage}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold uppercase">
                <button
                  type="button"
                  onClick={() => setAutoThrottle((v) => !v)}
                  aria-pressed={autoThrottle}
                  className={cn("btn font-data cursor-pointer px-2.5 py-1", autoThrottle ? "border-[#34d399] text-[#6ee7b7]" : "text-[#a89fc4]")}
                >
                  AUTO-GAS {autoThrottle ? "ON" : "OFF"}
                </button>
                <span className="font-data px-1 text-[#a89fc4]">
                  {isTouchUi ? "Pads to steer * Nitro to boost" : "A/D steer * W gas * S brake * Space nitro * Esc pause"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Pause ---------- */}
      {screen === "paused" && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0b0914]/82 px-4">
          <div className="panel animate-modal-rise w-full max-w-xs overflow-hidden">
            <div className="checkered-flag h-3 w-full border-b-2 border-[#f8f4e6]" />
            <div className="p-5">
              <h3 className="logo text-center text-lg uppercase">PAUSED</h3>
              <div className="mt-4 flex flex-col gap-2">
                <button type="button" onClick={togglePause} className="btn-gold font-display flex cursor-pointer items-center justify-center gap-2 py-3 text-[11px] font-bold uppercase">
                  <Play className="h-4 w-4 fill-current" /> RESUME
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (netStatus === "live" && !isHost) return;
                    if (duelRef.current && peersRef.current.length === 0) return;
                    pausedRef.current = false;
                    setScreen("lobby");
                    if (netStatus === "live" && isHost) {
                      const startAt = Date.now() + 3600;
                      netRef.current?.publishStart(startAt);
                      pendingStartAtRef.current = startAt;
                    } else {
                      beginCountdown();
                    }
                  }}
                  disabled={(netStatus === "live" && !isHost) || (duel && peerNames.length === 0)}
                  className="btn font-data flex cursor-pointer items-center justify-center gap-2 py-2.5 text-[12px] font-bold uppercase disabled:opacity-40"
                >
                  <RotateCcw className="h-4 w-4" /> {duel && peerNames.length === 0 ? "WAIT CHALLENGER" : "RESTART"}
                </button>
                <button type="button" onClick={() => setAutoThrottle((v) => !v)} className="btn font-data flex cursor-pointer items-center justify-between px-4 py-2.5 text-[12px] font-bold uppercase">
                  <span>AUTO-GAS</span>
                  <span className={autoThrottle ? "text-[#34d399]" : "text-[#a89fc4]"}>{autoThrottle ? "ON" : "OFF"}</span>
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={onToggleMute} className="btn font-data flex flex-1 cursor-pointer items-center justify-center gap-1.5 py-2.5 text-[12px] font-bold uppercase">
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-[#fbbf24]" />} SFX
                  </button>
                  <button type="button" onClick={onOpenGarage} className="btn font-data flex flex-1 cursor-pointer items-center justify-center gap-1.5 py-2.5 text-[12px] font-bold uppercase">
                    <Wrench className="h-4 w-4 text-[#fbbf24]" /> GARAGE
                  </button>
                </div>
                <button type="button" onClick={quitToLobby} className="btn font-data flex cursor-pointer items-center justify-center gap-2 py-2.5 text-[12px] font-bold text-[#a89fc4] uppercase">
                  <Home className="h-4 w-4" /> LOBBY
                </button>
                <button type="button" onClick={() => { pausedRef.current = false; onExit(); }} className="font-data flex cursor-pointer items-center justify-center gap-2 py-2 text-[11px] font-bold text-[#6c6487] uppercase hover:text-[#f8f4e6]">
                  <X className="h-4 w-4" /> EXIT DRIVE GP
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Results ---------- */}
      {screen === "results" && result && hud && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0b0914]/84 px-3 py-4">
          <div className="panel animate-modal-rise flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden">
            <div className="checkered-flag h-3 w-full shrink-0 border-b-2 border-[#f8f4e6]" />
            <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex flex-col items-center text-center">
                <span className="font-data flex items-center gap-1.5 border-2 border-[#3a3258] bg-[#1d1831] px-2 py-0.5 text-[11px] font-bold text-[#a89fc4] uppercase">
                  <Flag className="h-3 w-3 text-[#fbbf24]" /> {trackDef.name} * {trackDef.laps}L
                </span>
                <div className="mt-2.5 flex items-center gap-2">
                  {result.placement === 1 && <Crown className="h-6 w-6 text-[#fbbf24]" />}
                  <h3 className="logo text-xl sm:text-2xl">
                    {duel
                      ? result.placement === 1
                        ? "DUEL WON!"
                        : "DUEL LOST"
                      : result.placement === 1
                        ? "VICTORY!"
                        : `P${result.placement} FINISH`}
                  </h3>
                </div>
                <p className="font-data mt-2 text-[12px] text-[#a89fc4]">
                  TIME {fmtTime(result.timeSeconds)} * PASS {result.overtakes} * MISS {result.nearMisses}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                  {result.isBest && (
                    <span className="font-data animate-soft-blink flex items-center gap-1 border-2 border-[#fef08a] bg-[#fbbf24] px-2 py-0.5 text-[11px] font-bold text-[#0b0914] uppercase">
                      <Timer className="h-3 w-3" /> RECORD!
                    </span>
                  )}
                  <span className="font-data flex items-center gap-1 border-2 border-[#fbbf24] bg-[#2a1f0b] px-2 py-0.5 text-[11px] font-bold text-[#fef08a] uppercase">
                    <Coins className="h-3 w-3 text-[#fbbf24]" /> +{result.coinsEarned.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="inset-panel mt-4 p-2">
                {hud.standings.map((row, i) => (
                  <div
                    key={row.id}
                    className={cn(
                      "font-data flex items-center gap-2 border-2 px-2.5 py-1.5 text-[12px]",
                      row.isPlayer ? "border-[#fef08a] bg-[#fbbf24] font-bold text-[#0b0914]" : "border-transparent text-[#f8f4e6]"
                    )}
                  >
                    <span className="w-4 font-bold">{i + 1}</span>
                    <span className="h-2.5 w-2.5 border border-[#0b0914]" style={{ backgroundColor: row.color }} />
                    <span className="flex-1 truncate font-bold">{row.name}</span>
                    {i === 0 && <Crown className="h-3.5 w-3.5 text-[#fbbf24]" />}
                    <span>{row.gap}</span>
                  </div>
                ))}
              </div>

              <div className="inset-panel font-data mt-3 space-y-1 px-3 py-2.5 text-[11px] text-[#a89fc4] uppercase">
                <div className="flex justify-between"><span>PLACEMENT</span><span className="text-[#f8f4e6]">{result.breakdown.base.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>TRACK x{trackDef.rewardMult.toFixed(2)}</span><span className="text-[#f8f4e6]">+{result.breakdown.trackBonus.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>PASSES x{result.overtakes}</span><span className="text-[#f8f4e6]">+{result.breakdown.overtakeBonus.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>NEAR MISS x{result.nearMisses}</span><span className="text-[#f8f4e6]">+{result.breakdown.nearMissBonus.toLocaleString()}</span></div>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setScreen("lobby");
                    if (netStatus === "live" && isHost) {
                      const startAt = Date.now() + 3600;
                      netRef.current?.publishStart(startAt);
                      pendingStartAtRef.current = startAt;
                    } else if (netStatus !== "live") {
                      beginCountdown();
                    }
                  }}
                  disabled={(netStatus === "live" && !isHost) || (duel && peerNames.length === 0)}
                  className="btn-gold font-display flex flex-1 cursor-pointer items-center justify-center gap-2 py-3 text-[11px] font-bold uppercase disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" /> {netStatus === "live" && !isHost ? "WAIT HOST" : duel && peerNames.length === 0 ? "WAIT CHALLENGER" : "RACE AGAIN"}
                </button>
                <button type="button" onClick={quitToLobby} className="btn cursor-pointer px-4 py-3">
                  <Home className="h-4 w-4" />
                </button>
              </div>
              <button type="button" onClick={onOpenGarage} className="btn font-data mt-2 flex w-full cursor-pointer items-center justify-center gap-2 py-2.5 text-[12px] font-bold text-[#fef08a] uppercase">
                <Wrench className="h-3.5 w-3.5" /> OPEN PIT GARAGE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
