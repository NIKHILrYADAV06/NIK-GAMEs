import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CountdownOverlay } from "./components/CountdownOverlay";
import { HighScoresModal } from "./components/HighScoresModal";
import { HudBar } from "./components/HudBar";
import { PauseOverlay } from "./components/PauseOverlay";
import { ResultsOverlay } from "./components/ResultsOverlay";
import { StartOverlay } from "./components/StartOverlay";
import { TouchKeyboard } from "./components/TouchKeyboard";
import { TypingDeck } from "./components/TypingDeck";
import { RaceAudio } from "./game/audio";
import { getCarById } from "./game/constants";
import { TypingRaceEngine } from "./game/engine";
import { RaceRenderer } from "./game/renderer";
import {
  clearPlayerHighScores,
  getBestScoreFor,
  loadHighScores,
  loadPrefs,
  renameHighScore,
  sanitizeDriverName,
  saveHighScore,
  savePrefs,
} from "./game/storage";
import type { DifficultyId, GameMode, HighScoreEntry, HudSnapshot } from "./game/types";

function detectPreferTouchPad(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 820;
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
  const [muted, setMuted] = useState<boolean>(initialPrefs.muted);
  const [highScores, setHighScores] = useState<HighScoreEntry[]>(() => loadHighScores());
  const [showScores, setShowScores] = useState(false);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [showTouchKeyboard, setShowTouchKeyboard] = useState<boolean>(() => detectPreferTouchPad());
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasSizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const engineRef = useRef<TypingRaceEngine | null>(null);
  const rendererRef = useRef<RaceRenderer | null>(null);
  const audioRef = useRef<RaceAudio | null>(null);
  const userToggledPadRef = useRef(false);
  const pressedTimerRef = useRef<number | null>(null);
  const driverNameRef = useRef(driverName);
  const showScoresRef = useRef(showScores);
  const prefsRef = useRef({ mode, difficulty, driverName, muted, carId });

  driverNameRef.current = driverName;
  showScoresRef.current = showScores;
  prefsRef.current = { mode, difficulty, driverName, muted, carId };

  // Persist user preferences cleanly
  const persistPrefs = useCallback(
    (
      patch: Partial<{
        mode: GameMode;
        difficulty: DifficultyId;
        name: string;
        muted: boolean;
        carId: string;
      }>
    ) => {
      const cur = prefsRef.current;
      savePrefs({
        mode: patch.mode ?? cur.mode,
        difficulty: patch.difficulty ?? cur.difficulty,
        name: patch.name ?? cur.driverName,
        muted: patch.muted ?? cur.muted,
        carId: patch.carId ?? cur.carId,
      });
    },
    []
  );

  // Initialize decoupled engine, renderer, audio, and 60fps loop once
  useEffect(() => {
    const audio = new RaceAudio(initialPrefs.muted);
    const renderer = new RaceRenderer();
    audioRef.current = audio;
    rendererRef.current = renderer;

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
        } else {
          setLastSavedId(null);
          setIsNewRecord(false);
        }
      },
    });
    engine.setPlayerCar(initialPrefs.carId);
    engineRef.current = engine;
    setHud(engine.buildSnapshot());

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      engine.step(dt);

      const player = engine.getPlayer();
      audio.setEngine(player.displayVx, engine.phase === "racing", engine.nitroVisual > 0.25);

      const canvas = canvasRef.current;
      const { width, height, dpr } = canvasSizeRef.current;
      if (canvas && width > 0 && height > 0) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderer.render(ctx, width, height, engine);
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      audio.dispose();
      if (pressedTimerRef.current !== null) {
        window.clearTimeout(pressedTimerRef.current);
      }
    };
  }, [initialPrefs]);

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
    setShowScores(false);
    setIsNewRecord(false);
    setLastSavedId(null);
    engineRef.current?.startRace(prefsRef.current.mode, prefsRef.current.difficulty);
  }, []);

  const handleRestart = useCallback(() => {
    audioRef.current?.unlock();
    setShowScores(false);
    setIsNewRecord(false);
    setLastSavedId(null);
    engineRef.current?.startRace();
  }, []);

  const handleMenu = useCallback(() => {
    audioRef.current?.unlock();
    setShowScores(false);
    engineRef.current?.returnToMenu();
  }, []);

  const handleSelectMode = useCallback(
    (nextMode: GameMode) => {
      audioRef.current?.unlock();
      setMode(nextMode);
      persistPrefs({ mode: nextMode });
      engineRef.current?.setConfig(nextMode, prefsRef.current.difficulty);
    },
    [persistPrefs]
  );

  const handleSelectDifficulty = useCallback(
    (nextDifficulty: DifficultyId) => {
      audioRef.current?.unlock();
      setDifficulty(nextDifficulty);
      persistPrefs({ difficulty: nextDifficulty });
      engineRef.current?.setConfig(prefsRef.current.mode, nextDifficulty);
    },
    [persistPrefs]
  );

  const handleSelectCar = useCallback(
    (nextCarId: string) => {
      audioRef.current?.unlock();
      const car = getCarById(nextCarId);
      setCarId(car.id);
      persistPrefs({ carId: car.id });
      engineRef.current?.setPlayerCar(car.id);
    },
    [persistPrefs]
  );

  const handleToggleMute = useCallback(() => {
    audioRef.current?.unlock();
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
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
      if (isEditingInput) return;

      const engine = engineRef.current;
      if (!engine) return;

      if (e.key === "Escape") {
        e.preventDefault();
        if (showScoresRef.current) {
          setShowScores(false);
          return;
        }
        if (engine.phase === "racing" || engine.phase === "countdown" || engine.phase === "paused") {
          engine.togglePause();
        }
        return;
      }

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
  }, [flashKey, handleRestart, handleStart]);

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
    <main className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-black text-white">
      {/* Full-bleed live Grand Prix track canvas */}
      <div ref={stageRef} className="relative min-h-[110px] flex-1 w-full overflow-hidden sm:min-h-[180px]">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {hud && hud.phase === "start" && (
          <StartOverlay
            mode={mode}
            difficulty={difficulty}
            bestScore={bestScore}
            driverName={driverName}
            carId={carId}
            muted={muted}
            onDriverNameChange={handleDriverNameChange}
            onSelectCar={handleSelectCar}
            onSelectMode={handleSelectMode}
            onSelectDifficulty={handleSelectDifficulty}
            onStart={handleStart}
            onOpenScores={() => {
              audioRef.current?.unlock();
              setShowScores(true);
            }}
            onToggleMute={handleToggleMute}
          />
        )}

        {hud && showCockpit && (
          <HudBar
            hud={hud}
            muted={muted}
            showTouchKeyboard={showTouchKeyboard}
            onToggleMute={handleToggleMute}
            onToggleKeyboard={handleToggleKeyboard}
            onPause={() => engineRef.current?.pause()}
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
          highlightId={lastSavedId}
          onClear={handleClearScores}
          onClose={() => setShowScores(false)}
        />
      )}
    </main>
  );
}

export default App;
