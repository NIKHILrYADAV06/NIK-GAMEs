import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CountdownOverlay } from "./components/CountdownOverlay";
import { HighScoresModal } from "./components/HighScoresModal";
import { DashboardModal } from "./components/DashboardModal";
import { GarageModal } from "./components/GarageModal";
import { HudBar } from "./components/HudBar";
import { LoadingScreen } from "./components/LoadingScreen";
import { MultiplayerModal } from "./components/MultiplayerModal";
import { PauseOverlay } from "./components/PauseOverlay";
import { ResultsOverlay } from "./components/ResultsOverlay";
import { StartOverlay } from "./components/StartOverlay";
import { TouchKeyboard } from "./components/TouchKeyboard";
import { TrackConfigModal } from "./components/TrackConfigModal";
import { TypingDeck } from "./components/TypingDeck";
import { RaceAudio } from "./game/audio";
import { HomeMusic, USER_TRACK_CREDIT } from "./game/music";
import { TYPING_PLACEMENT_COINS, getCarById } from "./game/constants";
import { DriveGame, type DriveRaceResult } from "./drive/DriveGame";
import { TypingRaceEngine } from "./game/engine";
import { RaceRenderer } from "./game/renderer";
import { RaceRenderer3D } from "./game/renderer3d";
import {
  applyCustomization,
  awardCoins,
  buyCar,
  claimDailyReward,
  clearGhostRuns,
  clearPlayerHighScores,
  dailyRewardAvailable,
  getBestScoreFor,
  loadCustomization,
  loadDriveRecords,
  loadGhostRun,
  loadHighScores,
  loadPrefs,
  loadWallet,
  recordRaceHistory,
  renameHighScore,
  sanitizeDriverName,
  saveCustomization,
  saveDriveResult,
  saveGhostIfBetter,
  saveHighScore,
  savePrefs,
} from "./game/storage";
import { submitDriveScore, submitTypingScore } from "./cloud/supabase";
import type {
  CarCustomization,
  DifficultyId,
  GameMode,
  GhostRun,
  HighScoreEntry,
  HudSnapshot,
  OnlineRacer,
  RenderMode,
  TrackThemeId,
  WordPackId,
} from "./game/types";
import { REMOTE_LANES, isValidRoomCode, normalizeRoomCode, randomClientId } from "./net/protocol";
import { MultiplayerSession, type SessionSnapshot } from "./net/session";
import type { TransportKind } from "./net/transport";

function readRoomFromUrl(): string {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.search);
  const code = params.get("room") ?? params.get("duel") ?? "";
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

function readDuelFromUrl(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("duel") !== null;
}

/** True on hardware that actually has a touch pad (phones/tablets), regardless of width. */
function isTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  const coarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const hasTouch = typeof navigator !== "undefined" && (navigator.maxTouchPoints ?? 0) > 0;
  return coarsePointer || hasTouch;
}

function detectPreferTouchPad(): boolean {
  if (typeof window === "undefined") return false;
  const coarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const hasTouch = typeof navigator !== "undefined" && (navigator.maxTouchPoints ?? 0) > 0;
  // Touch-first devices get the on-screen pad; narrow windows do too, so the
  // game stays playable on split-screen desktop layouts and small laptops.
  return coarsePointer || (hasTouch && window.innerWidth < 1180) || window.innerWidth < 820;
}

function triggerHaptic(kind: "key" | "typo" | "word" | "nitro" | "overtake" | "finish"): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    switch (kind) {
      case "key":
        navigator.vibrate(7);
        break;
      case "typo":
        navigator.vibrate(28);
        break;
      case "word":
        navigator.vibrate(14);
        break;
      case "overtake":
        navigator.vibrate([14, 24, 18]);
        break;
      case "nitro":
        navigator.vibrate([22, 22, 46]);
        break;
      case "finish":
        navigator.vibrate([24, 30, 24, 30, 60]);
        break;
    }
  } catch {
    // Ignore vibration denial on unsupported/restricted platforms
  }
}

export function App() {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const [mode, setMode] = useState<GameMode>(initialPrefs.mode);
  const [difficulty, setDifficulty] = useState<DifficultyId>(initialPrefs.difficulty);
  const [driverName, setDriverName] = useState<string>(initialPrefs.name);
  const [carId, setCarId] = useState<string>(initialPrefs.carId);
  const [wordPack, setWordPack] = useState<WordPackId>(initialPrefs.wordPack);
  const [customText, setCustomText] = useState<string>(initialPrefs.customText);
  const [trackTheme, setTrackTheme] = useState<TrackThemeId>(initialPrefs.trackTheme);
  const [ghostEnabled, setGhostEnabled] = useState<boolean>(initialPrefs.ghostEnabled);
  const [renderMode, setRenderMode] = useState<RenderMode>(initialPrefs.renderMode);
  const [activeGhost, setActiveGhost] = useState<GhostRun | null>(() =>
    loadGhostRun(initialPrefs.mode, initialPrefs.difficulty)
  );
  const [muted, setMuted] = useState<boolean>(initialPrefs.muted);
  const [highScores, setHighScores] = useState<HighScoreEntry[]>(() => loadHighScores());
  const [showScores, setShowScores] = useState(false);
  const [showDashboard, setShowDashboard] = useState(false);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [showTouchKeyboard, setShowTouchKeyboard] = useState<boolean>(() => detectPreferTouchPad());
  const [touchDevice] = useState<boolean>(() => isTouchDevice());
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [net, setNet] = useState<SessionSnapshot | null>(null);
  const [showOnline, setShowOnline] = useState(false);
  /** The online panel was opened via the 1V1 Challenge entry point. */
  const [duelIntent, setDuelIntent] = useState(false);
  const [showGarage, setShowGarage] = useState(false);
  const [showTrackConfig, setShowTrackConfig] = useState(false);
  const [booting, setBooting] = useState(true);
  const [bootProgress, setBootProgress] = useState(0);
  const [bootLeaving, setBootLeaving] = useState(false);
  const [musicCredit, setMusicCredit] = useState<string | null>(null);
  const [networkOnline, setNetworkOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine !== false
  );
  const [wallet, setWallet] = useState(() => loadWallet());
  const [customization, setCustomization] = useState<CarCustomization>(() => loadCustomization());
  const [driveRecords, setDriveRecords] = useState(() => loadDriveRecords());
  const [driveOpen, setDriveOpen] = useState(false);
  const [driveTrackId, setDriveTrackId] = useState("riviera");
  const [lastCoins, setLastCoins] = useState(0);
  const [scoresInitialTab, setScoresInitialTab] = useState<"gp" | "blitz" | "drive" | undefined>(undefined);
  const driveOpenRef = useRef(false);
  driveOpenRef.current = driveOpen;
  const effectiveLivery = useMemo(
    () => applyCustomization(getCarById(carId).livery, customization),
    [carId, customization]
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasSizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const engineRef = useRef<TypingRaceEngine | null>(null);
  const rendererRef = useRef<RaceRenderer | null>(null);
  const renderer3dRef = useRef<RaceRenderer3D | null>(null);
  const audioRef = useRef<RaceAudio | null>(null);
  const musicRef = useRef<HomeMusic | null>(null);
  const userToggledPadRef = useRef(false);
  const pressedTimerRef = useRef<number | null>(null);
  const driverNameRef = useRef(driverName);
  const showScoresRef = useRef(showScores);
  const showOnlineRef = useRef(showOnline);
  const showGarageRef = useRef(showGarage);
  const showTrackConfigRef = useRef(showTrackConfig);
  const renderModeRef = useRef(renderMode);
  const prefsRef = useRef({
    mode,
    difficulty,
    driverName,
    muted,
    carId,
    wordPack,
    customText,
    trackTheme,
    ghostEnabled,
    renderMode,
  });
  const clientIdRef = useRef(randomClientId());
  const sessionRef = useRef<MultiplayerSession | null>(null);
  const netRef = useRef<SessionSnapshot | null>(null);

  driverNameRef.current = driverName;
  showScoresRef.current = showScores;
  showOnlineRef.current = showOnline;
  showGarageRef.current = showGarage;
  showTrackConfigRef.current = showTrackConfig;
  renderModeRef.current = renderMode;
  prefsRef.current = {
    mode,
    difficulty,
    driverName,
    muted,
    carId,
    wordPack,
    customText,
    trackTheme,
    ghostEnabled,
    renderMode,
  };

  // Persist user preferences cleanly
  const persistPrefs = useCallback(
    (
      patch: Partial<{
        mode: GameMode;
        difficulty: DifficultyId;
        name: string;
        muted: boolean;
        carId: string;
        wordPack: WordPackId;
        customText: string;
        trackTheme: TrackThemeId;
        ghostEnabled: boolean;
        renderMode: RenderMode;
      }>
    ) => {
      const cur = prefsRef.current;
      savePrefs({
        mode: patch.mode ?? cur.mode,
        difficulty: patch.difficulty ?? cur.difficulty,
        name: patch.name ?? cur.driverName,
        muted: patch.muted ?? cur.muted,
        carId: patch.carId ?? cur.carId,
        wordPack: patch.wordPack ?? cur.wordPack,
        customText: patch.customText ?? cur.customText,
        trackTheme: patch.trackTheme ?? cur.trackTheme,
        ghostEnabled: patch.ghostEnabled ?? cur.ghostEnabled,
        renderMode: patch.renderMode ?? cur.renderMode,
      });
    },
    []
  );

  // Initialize decoupled engine, renderer, audio, and 60fps loop once
  useEffect(() => {
    const audio = new RaceAudio(initialPrefs.muted);
    const music = new HomeMusic(initialPrefs.muted);
    const renderer = new RaceRenderer();
    const renderer3d = glCanvasRef.current ? new RaceRenderer3D(glCanvasRef.current) : null;
    audioRef.current = audio;
    musicRef.current = music;
    rendererRef.current = renderer;
    renderer3dRef.current = renderer3d;

    const engine = new TypingRaceEngine(initialPrefs.mode, initialPrefs.difficulty, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onAudio: (event) => {
        audio.play(event);
      },
      onHaptic: (kind) => {
        if (detectPreferTouchPad()) {
          triggerHaptic(kind);
        }
      },
      onRaceFinish: (snapshot) => {
        // Coin rewards: score drip + podium purse + perfect-word bonuses.
        let coinsEarned = 0;
        if (snapshot.score > 0) {
          coinsEarned =
            Math.round(snapshot.score * 0.04) +
            (snapshot.mode === "gp" ? (TYPING_PLACEMENT_COINS[snapshot.placement] ?? 45) : 40) +
            snapshot.perfectWords * 2;
          setWallet(awardCoins(coinsEarned, { win: snapshot.mode === "gp" && snapshot.placement === 1 }));
        }
        setLastCoins(coinsEarned);
        if (snapshot.score > 0) {
          const result = saveHighScore(
            {
              mode: snapshot.mode,
              difficulty: snapshot.difficulty,
              score: snapshot.score,
              wpm: snapshot.wpm,
              accuracy: snapshot.accuracy,
              placement: snapshot.mode === "gp" ? snapshot.placement : null,
              maxStreak: snapshot.maxStreak,
              wordsCompleted: snapshot.wordsCompleted,
              timeSeconds: Number(snapshot.elapsedTime.toFixed(2)),
              distanceMeters: snapshot.distanceMeters,
            },
            driverNameRef.current
          );
          setHighScores(result.all);
          setLastSavedId(result.saved.id);
          setIsNewRecord(result.isNewRecord);
          recordRaceHistory({
            kind: "typing",
            title: `${snapshot.mode === "gp" ? "Grand Prix" : "Blitz"} · ${snapshot.difficulty.toUpperCase()}`,
            detail: `${result.saved.score.toLocaleString()} pts · ${Math.round(result.saved.wpm)} WPM · ${Math.round(result.saved.accuracy)}% acc · ${result.saved.wordsCompleted} words`,
            result: snapshot.mode === "gp" ? `P${snapshot.placement}` : "Finished",
          });
          void submitTypingScore({
            mode: result.saved.mode,
            difficulty: result.saved.difficulty,
            score: result.saved.score,
            wpm: result.saved.wpm,
            accuracy: result.saved.accuracy,
            timeSeconds: result.saved.timeSeconds,
            distanceMeters: result.saved.distanceMeters,
            placement: result.saved.placement,
            carId: prefsRef.current.carId,
            driverName: driverNameRef.current,
          });
        } else {
          setLastSavedId(null);
          setIsNewRecord(false);
        }

        const recorded = engineRef.current?.getRecordedGhost();
        if (recorded) {
          const ghostRes = saveGhostIfBetter(recorded);
          setActiveGhost(ghostRes.ghost);
          engineRef.current?.setGhostConfig(prefsRef.current.ghostEnabled, ghostRes.ghost);
        }
      },
    });
    engine.setPlayerCar(initialPrefs.carId);
    engine.setPlayerLivery(
      applyCustomization(getCarById(initialPrefs.carId).livery, loadCustomization())
    );
    engine.setWordPack(initialPrefs.wordPack, initialPrefs.customText);
    engine.setTrackTheme(initialPrefs.trackTheme);
    engine.setGhostConfig(
      initialPrefs.ghostEnabled,
      loadGhostRun(initialPrefs.mode, initialPrefs.difficulty)
    );
    engineRef.current = engine;

    const session = new MultiplayerSession(
      {
        id: clientIdRef.current,
        name: sanitizeDriverName(initialPrefs.name),
        carId: initialPrefs.carId,
      },
      {
        onUpdate: (snapshot) => {
          netRef.current = snapshot;
          setNet(snapshot);
        },
        onStart: (startMode, startDifficulty) => {
          setShowOnline(false);
          setShowGarage(false);
          setShowScores(false);
          setIsNewRecord(false);
          setLastSavedId(null);
          setMode(startMode);
          setDifficulty(startDifficulty);
          audioRef.current?.unlock();
          engineRef.current?.startRace(startMode, startDifficulty);
        },
        onRemoteState: (playerId, state) => {
          engineRef.current?.applyRemoteState(playerId, state);
        },
      }
    );
    sessionRef.current = session;
    netRef.current = session.snapshot();
    setNet(session.snapshot());

    setHud(engine.buildSnapshot());

    // Cache the 2D context once for the life of this loop instead of
    // re-requesting it on every animation frame.
    const stageCtx = canvasRef.current?.getContext("2d") ?? null;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (driveOpenRef.current) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      engine.step(dt);

      const player = engine.getPlayer();
      audio.setEngine(player.displayVx, engine.phase === "racing", engine.nitroVisual > 0.25);

      const { width, height, dpr } = canvasSizeRef.current;
      if (stageCtx && width > 0 && height > 0) {
        stageCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const use3d =
          renderModeRef.current === "3d" &&
          renderer3d !== null &&
          renderer3d.isWebGLAvailable();
        if (use3d) {
          renderer3d.render(width, height, dpr, engine, stageCtx);
        } else {
          renderer.render(stageCtx, width, height, engine);
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      renderer3d?.dispose();
      renderer3dRef.current = null;
      session.leave();
      sessionRef.current = null;
      music.dispose();
      musicRef.current = null;
      audio.dispose();
      if (pressedTimerRef.current !== null) {
        window.clearTimeout(pressedTimerRef.current);
      }
    };
  }, [initialPrefs]);

  // Boot warm-up: hold the loading sheet for a beat, then let the grid appear
  useEffect(() => {
    const startedAt = performance.now();
    const MIN_MS = 1500;
    // Hard ceiling: an offline first paint never gets to wait on webfonts.
    const MAX_MS = 2600;
    let fontsReady = false;
    let settled = false;
    let raf = 0;

    const fonts = (document as unknown as { fonts?: { ready?: Promise<unknown> } }).fonts;
    if (fonts?.ready) {
      void fonts.ready.then(() => {
        fontsReady = true;
      });
    } else {
      fontsReady = true;
    }

    const finish = () => {
      if (settled) return;
      settled = true;
      setBootProgress(1);
      setBootLeaving(true);
      window.setTimeout(() => setBooting(false), 280);
    };

    const tick = () => {
      const elapsed = performance.now() - startedAt;
      if ((fontsReady && elapsed >= MIN_MS) || elapsed >= MAX_MS) {
        finish();
        return;
      }
      setBootProgress(Math.min(0.94, (elapsed / MIN_MS) * 0.94));
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => {
      settled = true;
      window.cancelAnimationFrame(raf);
    };
  }, []);

  // Home-screen music: only on the start screen, and only after a gesture.
  const phaseRef = useRef<string>("start");
  useEffect(() => {
    if (hud) phaseRef.current = hud.phase;
  }, [hud]);

  useEffect(() => {
    const music = musicRef.current;
    if (!music) return;
    if (!booting && hud?.phase === "start" && !driveOpen) music.start();
    else music.stop();
  }, [booting, hud?.phase, driveOpen]);

  // Stream the real NCS track when the project ships it, otherwise the synth bed plays
  useEffect(() => {
    let alive = true;
    const music = musicRef.current;
    if (!music) return;
    void music.detectUserTrack().then((found) => {
      if (alive && found) setMusicCredit(USER_TRACK_CREDIT);
    });
    return () => {
      alive = false;
    };
  }, []);

  // First interaction anywhere unlocks both audio graphs (autoplay policy)
  useEffect(() => {
    const kick = () => {
      audioRef.current?.unlock();
      const music = musicRef.current;
      music?.unlock();
      if (!booting && phaseRef.current === "start" && !driveOpenRef.current) music?.start();
      window.removeEventListener("pointerdown", kick);
      window.removeEventListener("keydown", kick);
    };
    window.addEventListener("pointerdown", kick, { passive: true });
    window.addEventListener("keydown", kick);
    return () => {
      window.removeEventListener("pointerdown", kick);
      window.removeEventListener("keydown", kick);
    };
  }, [booting]);

  // Browser connectivity drives the online/offline affordances
  useEffect(() => {
    const update = () => setNetworkOnline(navigator.onLine !== false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Deep link: /?room=CODE (or ?duel=CODE for a 1v1 challenge) opens the panel
  useEffect(() => {
    if (readDuelFromUrl()) setDuelIntent(true);
    if (readRoomFromUrl().length >= 4) setShowOnline(true);
  }, []);

  // Keep the networked identity in step with the start screen
  useEffect(() => {
    sessionRef.current?.setProfile({ name: sanitizeDriverName(driverName), carId });
  }, [driverName, carId]);

  const onlineSignature = useMemo(() => {
    if (!net) return "";
    return `${net.phase}|${net.players
      .map((p) => `${p.id}:${p.slot}:${p.name}:${p.carId}`)
      .join("|")}`;
  }, [net]);

  const remoteRacers = useMemo<OnlineRacer[]>(() => {
    const snapshot = net;
    if (!snapshot) return [];
    if (snapshot.phase !== "lobby" && snapshot.phase !== "racing") return [];
    return snapshot.players
      .filter((p) => p.id !== snapshot.localId)
      .sort((a, b) => a.slot - b.slot)
      .slice(0, REMOTE_LANES.length)
      .map((p, index) => ({
        id: p.id,
        name: p.name,
        carId: p.carId,
        lane: REMOTE_LANES[index],
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlineSignature]);

  // Mirror human peers into the race engine (and hand leavers back to the AI)
  useEffect(() => {
    engineRef.current?.setOnlineRoster(remoteRacers);
  }, [remoteRacers]);

  // 1v1 duel rooms shrink the engine grid to just the two humans
  useEffect(() => {
    engineRef.current?.setDuelMode(Boolean(net?.duel));
  }, [net?.duel]);

  // Broadcast this driver's car ~11×/s while an online race is running
  useEffect(() => {
    if (!net || net.phase !== "racing") return;
    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      const session = sessionRef.current;
      if (!engine || !session) return;
      const player = engine.getPlayer();
      if (!player) return;
      session.sendState({
        x: player.x,
        vx: player.vx,
        finished: player.finished,
        finishTime: player.finishTime,
      });
    }, 90);
    return () => window.clearInterval(timer);
  }, [net?.phase]);

  // High-DPI ResizeObserver keeping the canvas sharp across orientation flips & keyboard toggles
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const syncSize = () => {
      const rect = stage.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvasSizeRef.current = { width, height, dpr };
      const bufW = Math.round(width * dpr);
      const bufH = Math.round(height * dpr);
      if (canvas.width !== bufW || canvas.height !== bufH) {
        canvas.width = bufW;
        canvas.height = bufH;
      }

      if (!userToggledPadRef.current) {
        setShowTouchKeyboard(detectPreferTouchPad());
      }
    };

    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(stage);
    window.addEventListener("resize", syncSize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncSize);
    };
  }, []);

  // Automatically pause if user leaves the browser tab mid-race
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        engineRef.current?.pause();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Give every full-screen sheet a predictable keyboard and screen-reader path:
  // move focus in, keep Tab inside, and restore focus to the opener when closed.
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const modal = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
    if (!modal) return;

    const getFocusable = () =>
      Array.from(
        modal.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getAttribute("aria-hidden") !== "true" && element.getClientRects().length > 0);

    const focusFrame = window.requestAnimationFrame(() => {
      (getFocusable()[0] ?? modal).focus({ preventScroll: true });
    });
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        modal.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", trapFocus);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", trapFocus);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [showGarage, showOnline, showScores, showTrackConfig, hud?.phase]);

  const flashKey = useCallback((ch: string) => {
    setPressedKey(ch);
    if (pressedTimerRef.current !== null) {
      window.clearTimeout(pressedTimerRef.current);
    }
    pressedTimerRef.current = window.setTimeout(() => {
      setPressedKey(null);
    }, 95);
  }, []);

  const handleStart = useCallback(() => {
    audioRef.current?.unlock();
    setShowGarage(false);
    setShowTrackConfig(false);
    setShowScores(false);
    setIsNewRecord(false);
    setLastSavedId(null);

    const snap = netRef.current;
    if (snap && (snap.phase === "lobby" || snap.phase === "racing")) {
      if (snap.isHost) {
        setShowOnline(false);
        sessionRef.current?.startRace(prefsRef.current.mode, prefsRef.current.difficulty);
      } else {
        setShowOnline(true);
      }
      return;
    }

    engineRef.current?.startRace(prefsRef.current.mode, prefsRef.current.difficulty);
  }, []);

  const handleRestart = useCallback(() => {
    audioRef.current?.unlock();
    setShowGarage(false);
    setShowTrackConfig(false);
    setShowScores(false);
    setIsNewRecord(false);
    setLastSavedId(null);

    const snap = netRef.current;
    if (snap && (snap.phase === "lobby" || snap.phase === "racing")) {
      if (snap.isHost) {
        setShowOnline(false);
        sessionRef.current?.startRace(snap.mode, snap.difficulty);
      } else {
        setShowOnline(true);
      }
      return;
    }

    engineRef.current?.startRace();
  }, []);

  const handleMenu = useCallback(() => {
    audioRef.current?.unlock();
    setShowScores(false);
    sessionRef.current?.returnToLobby();
    engineRef.current?.returnToMenu();
  }, []);

  const handleOpenOnline = useCallback(() => {
    audioRef.current?.unlock();
    setShowOnline(true);
  }, []);

  const handleOpenGarage = useCallback(() => {
    audioRef.current?.unlock();
    setShowGarage(true);
  }, []);

  const handleOpenTrackConfig = useCallback(() => {
    audioRef.current?.unlock();
    setShowTrackConfig(true);
  }, []);

  const handleCreateRoom = useCallback((kind: TransportKind) => {
    audioRef.current?.unlock();
    const session = sessionRef.current;
    if (!session) return;
    void session
      .host(prefsRef.current.mode, prefsRef.current.difficulty, kind)
      .catch(() => {
        // The failure is surfaced through the session snapshot.
      });
  }, []);

  const handleJoinRoom = useCallback((rawCode: string, kind: TransportKind) => {
    audioRef.current?.unlock();
    const session = sessionRef.current;
    if (!session) return;
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) return;
    void session.join(code, kind).catch(() => {
      // The failure is surfaced through the session snapshot.
    });
  }, []);

  const handleCreateDuel = useCallback((kind: TransportKind) => {
    audioRef.current?.unlock();
    setDuelIntent(true);
    const session = sessionRef.current;
    if (!session) return;
    void session
      .host(prefsRef.current.mode, prefsRef.current.difficulty, kind, true)
      .catch(() => {
        // The failure is surfaced through the session snapshot.
      });
  }, []);

  const handleOpenDuel = useCallback(() => {
    audioRef.current?.unlock();
    setDuelIntent(true);
    setShowOnline(true);
  }, []);

  const handleLeaveRoom = useCallback(() => {
    sessionRef.current?.leave();
    setDuelIntent(false);
    engineRef.current?.setOnlineRoster([]);
    engineRef.current?.setDuelMode(false);
  }, []);

  const handleStartOnline = useCallback(() => {
    audioRef.current?.unlock();
    const snap = netRef.current;
    if (!snap) return;
    if (snap.isHost) {
      setShowOnline(false);
      sessionRef.current?.startRace(prefsRef.current.mode, prefsRef.current.difficulty);
    } else {
      setShowOnline(true);
    }
  }, []);

  const handleSelectMode = useCallback(
    (nextMode: GameMode) => {
      audioRef.current?.unlock();
      setMode(nextMode);
      persistPrefs({ mode: nextMode });
      const nextGhost = loadGhostRun(nextMode, prefsRef.current.difficulty);
      setActiveGhost(nextGhost);
      engineRef.current?.setGhostConfig(prefsRef.current.ghostEnabled, nextGhost);
      engineRef.current?.setConfig(nextMode, prefsRef.current.difficulty);
    },
    [persistPrefs]
  );

  const handleSelectDifficulty = useCallback(
    (nextDifficulty: DifficultyId) => {
      audioRef.current?.unlock();
      setDifficulty(nextDifficulty);
      persistPrefs({ difficulty: nextDifficulty });
      const nextGhost = loadGhostRun(prefsRef.current.mode, nextDifficulty);
      setActiveGhost(nextGhost);
      engineRef.current?.setGhostConfig(prefsRef.current.ghostEnabled, nextGhost);
      engineRef.current?.setConfig(prefsRef.current.mode, nextDifficulty);
    },
    [persistPrefs]
  );

  const handleSelectWordPack = useCallback(
    (nextPack: WordPackId) => {
      audioRef.current?.unlock();
      setWordPack(nextPack);
      persistPrefs({ wordPack: nextPack });
      engineRef.current?.setWordPack(nextPack, prefsRef.current.customText);
    },
    [persistPrefs]
  );

  const handleCustomTextChange = useCallback(
    (nextText: string) => {
      setCustomText(nextText);
      persistPrefs({ customText: nextText });
      engineRef.current?.setWordPack(prefsRef.current.wordPack, nextText);
    },
    [persistPrefs]
  );

  const handleSelectTrackTheme = useCallback(
    (nextTheme: TrackThemeId) => {
      audioRef.current?.unlock();
      setTrackTheme(nextTheme);
      persistPrefs({ trackTheme: nextTheme });
      engineRef.current?.setTrackTheme(nextTheme);
    },
    [persistPrefs]
  );

  const handleSelectRenderMode = useCallback(
    (nextRenderMode: RenderMode) => {
      audioRef.current?.unlock();
      setRenderMode(nextRenderMode);
      persistPrefs({ renderMode: nextRenderMode });
    },
    [persistPrefs]
  );

  const handleToggleGhost = useCallback(() => {
    audioRef.current?.unlock();
    setGhostEnabled((prev) => {
      const next = !prev;
      persistPrefs({ ghostEnabled: next });
      const ghost = loadGhostRun(prefsRef.current.mode, prefsRef.current.difficulty);
      engineRef.current?.setGhostConfig(next, ghost);
      return next;
    });
  }, [persistPrefs]);

  const handleClearGhosts = useCallback(() => {
    clearGhostRuns();
    setActiveGhost(null);
    engineRef.current?.setGhostConfig(prefsRef.current.ghostEnabled, null);
  }, []);

  const handleSelectCar = useCallback(
    (nextCarId: string) => {
      audioRef.current?.unlock();
      const car = getCarById(nextCarId);
      setCarId(car.id);
      persistPrefs({ carId: car.id });
      engineRef.current?.setPlayerLivery(
        applyCustomization(car.livery, loadCustomization())
      );
    },
    [persistPrefs]
  );

  const handleBuyCar = useCallback(
    (nextCarId: string) => {
      const { wallet: nextWallet, ok } = buyCar(nextCarId);
      setWallet(nextWallet);
      if (ok) handleSelectCar(nextCarId);
    },
    [handleSelectCar]
  );

  const handleCustomizationChange = useCallback((next: CarCustomization) => {
    setCustomization(next);
    saveCustomization(next);
    engineRef.current?.setPlayerLivery(
      applyCustomization(getCarById(prefsRef.current.carId).livery, next)
    );
  }, []);

  const handleClaimDaily = useCallback(() => {
    const { wallet: nextWallet, amount } = claimDailyReward();
    setWallet(nextWallet);
    if (amount > 0) setLastCoins(amount);
    audioRef.current?.unlock();
  }, []);

  const handleDriveRaceComplete = useCallback((res: DriveRaceResult) => {
    setWallet(awardCoins(res.coinsEarned, { win: res.placement === 1 }));
    const { records, isBest } = saveDriveResult(res.trackId, res.timeSeconds, res.placement);
    setDriveRecords(records);
    recordRaceHistory({
      kind: "drive",
      title: res.trackId.replace(/-/g, " ").toUpperCase(),
      detail: `${res.timeSeconds.toFixed(1)}s · ${res.overtakes} overtakes · ${res.nearMisses} near misses · +${res.coinsEarned} coins`,
      result: `P${res.placement}`,
    });
    void submitDriveScore({
      trackId: res.trackId,
      totalTimeSeconds: res.timeSeconds,
      placement: res.placement,
      carId: prefsRef.current.carId,
      driverName: driverNameRef.current,
    });
    return { isBest };
  }, []);

  const handleToggleMute = useCallback(() => {
    audioRef.current?.unlock();
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      musicRef.current?.setMuted(next);
      persistPrefs({ muted: next });
      return next;
    });
  }, [persistPrefs]);

  const handleToggleKeyboard = useCallback(() => {
    userToggledPadRef.current = true;
    setShowTouchKeyboard((prev) => !prev);
  }, []);

  const handleTouchKey = useCallback((char: string) => {
    audioRef.current?.unlock();
    engineRef.current?.typeChar(char);
  }, []);

  const handleActivateNitro = useCallback(() => {
    audioRef.current?.unlock();
    engineRef.current?.activateNitro();
  }, []);

  const handleDriverNameChange = useCallback(
    (raw: string) => {
      setDriverName(raw);
      const clean = sanitizeDriverName(raw);
      persistPrefs({ name: clean });
      if (lastSavedId) {
        setHighScores(renameHighScore(lastSavedId, clean));
      }
    },
    [lastSavedId, persistPrefs]
  );

  const handleClearScores = useCallback(() => {
    setHighScores(clearPlayerHighScores());
    setLastSavedId(null);
  }, []);

  // Global low-latency hardware keyboard input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (isEditingInput && e.key !== "Escape") return;
      // Let native controls handle Enter/Space (and ordinary button shortcuts)
      // instead of treating those keys as race input or a global start command.
      if (e.key !== "Escape" && target?.closest("button, a, select, [role='button'], [role='switch']")) return;

      const engine = engineRef.current;
      if (!engine) return;
      if (driveOpenRef.current) return; // Drive GP owns the keyboard

      if (e.key === "Escape") {
        e.preventDefault();
        if (showTrackConfigRef.current) {
          setShowTrackConfig(false);
          return;
        }
        if (showGarageRef.current) {
          setShowGarage(false);
          return;
        }
        if (showOnlineRef.current) {
          setShowOnline(false);
          return;
        }
        if (showScoresRef.current) {
          setShowScores(false);
          return;
        }
        if (engine.phase === "racing" || engine.phase === "countdown" || engine.phase === "paused") {
          engine.togglePause();
        } else if (engine.phase === "finished") {
          handleMenu();
        }
        return;
      }

      if (showOnlineRef.current || showGarageRef.current || showTrackConfigRef.current) return;

      if (showScoresRef.current) return;

      if (engine.phase === "start") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (engine.phase === "finished") {
        if (e.key === "Enter") {
          e.preventDefault();
          handleRestart();
        }
        return;
      }

      if (engine.phase === "paused") {
        if (e.key === "Enter") {
          e.preventDefault();
          engine.resume();
        }
        return;
      }

      if (e.key === "Shift" || e.key === "Enter") {
        if (engine.phase === "racing") {
          e.preventDefault();
          audioRef.current?.unlock();
          engine.activateNitro();
        }
        return;
      }

      if (e.repeat) return;

      if (e.key === " " || /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        audioRef.current?.unlock();
        engine.typeChar(e.key);
        if (/^[a-zA-Z]$/.test(e.key)) {
          flashKey(e.key.toLowerCase());
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flashKey, handleMenu, handleRestart, handleStart]);

  const bestScore = useMemo(
    () => getBestScoreFor(highScores, mode, difficulty),
    [highScores, mode, difficulty]
  );

  const showCockpit =
    hud !== null && (hud.phase === "countdown" || hud.phase === "racing" || hud.phase === "paused");
  const nextChar =
    hud && (hud.phase === "racing" || hud.phase === "countdown")
      ? hud.activeWord.text[hud.charIndex] ?? null
      : null;

  return (
    <main className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#0b0914] text-[#f8f4e6]">
      {booting && (
        <LoadingScreen
          progress={bootProgress}
          carId={carId}
          leaving={bootLeaving}
          credit={musicCredit}
        />
      )}

      {/* Full-bleed live Grand Prix track canvas */}
      <div
        ref={stageRef}
        className="stage-short relative min-h-[110px] flex-1 w-full overflow-hidden sm:min-h-[180px]"
      >
        <canvas
          ref={glCanvasRef}
          className={`absolute inset-0 block h-full w-full ${
            renderMode === "3d" ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 block h-full w-full" />

        {hud && hud.phase === "start" && (
          <StartOverlay
            mode={mode}
            difficulty={difficulty}
            bestScore={bestScore}
            driverName={driverName}
            carId={carId}
            wordPack={wordPack}
            trackTheme={trackTheme}
            ghostEnabled={ghostEnabled}
            renderMode={renderMode}
            muted={muted}
            networkOnline={networkOnline}
            onlinePhase={net?.phase ?? "idle"}
            onlineInRoom={Boolean(net && (net.phase === "lobby" || net.phase === "racing"))}
            onlineIsHost={Boolean(net?.isHost)}
            onlinePlayers={net?.players.length ?? 0}
            onlineRoomCode={net?.roomCode ?? ""}
            onlineDuel={Boolean(net?.duel)}
            onOpenDuel={handleOpenDuel}
            onOpenOnline={handleOpenOnline}
            onOpenGarage={handleOpenGarage}
            onOpenTrackConfig={handleOpenTrackConfig}
            onDriverNameChange={handleDriverNameChange}
            onSelectMode={handleSelectMode}
            onSelectDifficulty={handleSelectDifficulty}
            onStart={handleStart}
            onOpenScores={() => {
              audioRef.current?.unlock();
              setScoresInitialTab(undefined);
              setShowScores(true);
            }}
            onOpenDashboard={() => {
              audioRef.current?.unlock();
              setShowDashboard(true);
            }}
            onToggleMute={handleToggleMute}
            coins={wallet.coins}
            dailyAvailable={dailyRewardAvailable(wallet)}
            onClaimDaily={handleClaimDaily}
            onOpenDrive={() => {
              audioRef.current?.unlock();
              setDriveOpen(true);
            }}
            previewLivery={effectiveLivery}
            driveTrackId={driveTrackId}
            onSelectDriveTrack={setDriveTrackId}
          />
        )}

        {hud && showCockpit && (
          <HudBar
            hud={hud}
            showTouchKeyboard={showTouchKeyboard}
            onToggleKeyboard={handleToggleKeyboard}
            onPause={() => engineRef.current?.pause()}
            touchDevice={touchDevice}
          />
        )}

        {hud && (hud.phase === "countdown" || hud.phase === "racing") && (
          <CountdownOverlay
            phase={hud.phase}
            step={hud.countdownStep}
            goBannerActive={hud.goBannerActive}
          />
        )}
      </div>

      {/* Bottom motorsport typing strip */}
      {hud && showCockpit && (
        <TypingDeck
          hud={hud}
          compactForTouch={showTouchKeyboard}
          onActivateNitro={handleActivateNitro}
        />
      )}

      {/* Custom zero-latency touch QWERTY keyboard */}
      {hud && showCockpit && showTouchKeyboard && (
        <TouchKeyboard
          nextChar={nextChar}
          pressedKey={pressedKey}
          nitro={hud.nitro}
          nitroActive={hud.nitroActive}
          nitroTimeLeft={hud.nitroTimeLeft}
          nitroDuration={hud.nitroDuration}
          onKey={handleTouchKey}
          onNitro={handleActivateNitro}
        />
      )}

      {/* Pause dialog */}
      {hud && hud.phase === "paused" && (
        <PauseOverlay
          muted={muted}
          showTouchKeyboard={showTouchKeyboard}
          onResume={() => engineRef.current?.resume()}
          onRestart={handleRestart}
          onToggleMute={handleToggleMute}
          onToggleKeyboard={handleToggleKeyboard}
          onMenu={handleMenu}
        />
      )}

      {/* Checkered-flag / time-up results & leaderboard registration */}
      {hud && hud.phase === "finished" && !showScores && (
        <ResultsOverlay
          hud={hud}
          isNewRecord={isNewRecord}
          coinsEarned={lastCoins}
          duel={Boolean(net?.duel)}
          driverName={driverName}
          onDriverNameChange={handleDriverNameChange}
          onRestart={handleRestart}
          onOpenScores={() => setShowScores(true)}
          onMenu={handleMenu}
        />
      )}

      {/* Local High Scores Modal */}
      {showScores && (
        <HighScoresModal
          entries={highScores}
          initialMode={mode}
          initialTab={scoresInitialTab}
          driveRecords={driveRecords}
          driverName={driverName}
          highlightId={lastSavedId}
          onClear={handleClearScores}
          onClose={() => setShowScores(false)}
        />
      )}

      {/* User dashboard: stats, records, global leaderboard, account */}
      {showDashboard && (
        <DashboardModal
          driverName={driverName}
          onDriverNameChange={handleDriverNameChange}
          onClose={() => setShowDashboard(false)}
        />
      )}

      {/* Car garage sheet */}
      {showGarage && (
        <GarageModal
          carId={carId}
          coins={wallet.coins}
          ownedCars={wallet.ownedCars}
          customization={customization}
          onSelectCar={handleSelectCar}
          onBuyCar={handleBuyCar}
          onCustomizationChange={handleCustomizationChange}
          onClose={() => setShowGarage(false)}
        />
      )}

      {/* Track Theme, Word Pack & Ghost Settings */}
      {showTrackConfig && (
        <TrackConfigModal
          mode={mode}
          difficulty={difficulty}
          wordPack={wordPack}
          customText={customText}
          trackTheme={trackTheme}
          ghostEnabled={ghostEnabled}
          renderMode={renderMode}
          activeGhost={activeGhost}
          onSelectWordPack={handleSelectWordPack}
          onCustomTextChange={handleCustomTextChange}
          onSelectTrackTheme={handleSelectTrackTheme}
          onSelectRenderMode={handleSelectRenderMode}
          onToggleGhost={handleToggleGhost}
          onClearGhosts={handleClearGhosts}
          onClose={() => setShowTrackConfig(false)}
        />
      )}

      {/* Drive GP — steering mode (full-screen, own 3D renderer) */}
      {driveOpen && (
        <DriveGame
          driverName={driverName}
          carId={carId}
          livery={effectiveLivery}
          rimHex={customization.rim}
          ownedCars={wallet.ownedCars}
          coins={wallet.coins}
          muted={muted}
          trackId={driveTrackId}
          onTrackChange={setDriveTrackId}
          onToggleMute={handleToggleMute}
          onSelectCar={handleSelectCar}
          onOpenGarage={() => setShowGarage(true)}
          onOpenRecords={() => {
            setScoresInitialTab("drive");
            setShowScores(true);
          }}
          onExit={() => setDriveOpen(false)}
          onRaceComplete={handleDriveRaceComplete}
        />
      )}

      {/* Online room lobby / relay connection */}
      {showOnline && net && (
        <MultiplayerModal
          snapshot={net}
          mode={mode}
          difficulty={difficulty}
          online={networkOnline}
          initialCode={readRoomFromUrl()}
          onClose={() => setShowOnline(false)}
          duel={duelIntent || Boolean(net?.duel)}
          onCreate={handleCreateRoom}
          onCreateDuel={handleCreateDuel}
          onJoin={handleJoinRoom}
          onLeave={handleLeaveRoom}
          onStart={handleStartOnline}
        />
      )}
    </main>
  );
}

export default App;
