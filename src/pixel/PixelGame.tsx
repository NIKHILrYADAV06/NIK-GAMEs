import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Heart,
  Home,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Sword,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import {
  SHOP_CATALOG,
  PixelGameEngine,
} from "./engine";
import {
  HERO_CLASSES,
  HERO_ORDER,
  WORLD_PALETTES,
} from "./palette";
import {
  clearPixelScores,
  heroShortName,
  loadPixelScores,
  loadPixelSettings,
} from "./storage";
import {
  drawBoss,
  drawBouncePads,
  drawChests,
  drawCrates,
  drawEnemy,
  drawFloatingTexts,
  drawHero,
  drawMovingPlatforms,
  drawParticles,
  drawPickups,
  drawPixelHud,
  drawProjectiles,
  drawTileWorld,
  drawWorldBackground,
} from "./sprites";
import {
  PIXEL_H,
  PIXEL_W,
  type DifficultyLevel,
  type PixelHighScore,
  type PixelHudSnapshot,
} from "./types";

interface PixelGameProps {
  driverName: string;
  onDriverNameChange: (name: string) => void;
  onSwitchToRace: () => void;
}

const WORLD_LIST = [
  { id: "meadows", name: "MEADOWS", boss: "GROVE GOLEM", color: "#4ADE80" },
  { id: "ember", name: "EMBER", boss: "INFERNO TITAN", color: "#FF6B35" },
  { id: "frost", name: "FROST", boss: "GLACIER WYRM", color: "#38BDF8" },
  { id: "citadel", name: "CITADEL", boss: "MALAKOR", color: "#D946EF" },
] as const;

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, "0")}`;
}

function PixelBorderButton({
  children,
  onClick,
  variant = "primary",
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger" | "gold";
  disabled?: boolean;
  className?: string;
}) {
  const styles = {
    primary:
      "bg-amber-400 text-[#140D24] border-amber-200 hover:bg-amber-300 active:translate-y-[2px]",
    secondary:
      "bg-[#1D1533] text-white border-white/30 hover:bg-[#2B1F4A] hover:border-amber-300/70 active:translate-y-[2px]",
    danger:
      "bg-rose-600 text-white border-rose-300 hover:bg-rose-500 active:translate-y-[2px]",
    gold:
      "bg-emerald-400 text-[#0A1F14] border-emerald-200 hover:bg-emerald-300 active:translate-y-[2px]",
  }[variant];

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`font-pixel inline-flex cursor-pointer items-center justify-center gap-2 border-2 px-4 py-2.5 text-[11px] leading-relaxed tracking-wider uppercase shadow-[3px_3px_0_#07040F] transition disabled:cursor-not-allowed disabled:opacity-40 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function PixelGame({ driverName, onDriverNameChange, onSwitchToRace }: PixelGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PixelGameEngine | null>(null);
  const driverNameRef = useRef(driverName);
  driverNameRef.current = driverName;

  const [hud, setHud] = useState<PixelHudSnapshot | null>(null);
  const [showScores, setShowScores] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [scores, setScores] = useState<PixelHighScore[]>(() => loadPixelScores());
  const [confirmClearScores, setConfirmClearScores] = useState(false);
  const [activeTouchKeys, setActiveTouchKeys] = useState<Record<string, boolean>>({});
  const [savedDriver, setSavedDriver] = useState(driverName);

  const initialSettings = useMemo(() => loadPixelSettings(), []);

  // Initialize engine & crisp 60fps pixel canvas render loop
  useEffect(() => {
    const engine = new PixelGameEngine((snap) => {
      setHud(snap);
    }, driverNameRef.current);
    engineRef.current = engine;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      engine.step(dt);

      if (ctx && canvas) {
        ctx.imageSmoothingEnabled = false;
        const cam = engine.getCameraOffset();
        const isTitle = engine.screen === "title";
        const worldId = engine.stageDef.id;

        drawWorldBackground(ctx, worldId, cam.x, cam.y, engine.worldClock, engine.inBossArena);
        drawTileWorld(
          ctx,
          engine.rows,
          worldId,
          cam.x,
          cam.y,
          engine.worldClock,
          isTitle ? null : engine.checkpointPos,
          isTitle ? [] : engine.signs,
          isTitle ? null : engine.portalPos,
          engine.inBossArena
        );

        if (!isTitle) {
          const pal = WORLD_PALETTES[worldId];
          drawMovingPlatforms(ctx, engine.movingPlatforms, cam.x, cam.y, pal.platformTrim, pal.platformWood);
          drawBouncePads(ctx, engine.bouncePads, cam.x, cam.y);
          drawCrates(ctx, engine.crates, cam.x, cam.y);
          drawChests(ctx, engine.chests, cam.x, cam.y, engine.worldClock);
          drawPickups(ctx, engine.pickups, cam.x, cam.y, engine.worldClock);
          for (const e of engine.enemies) {
            drawEnemy(ctx, e, cam.x, cam.y, engine.worldClock);
          }
          if (engine.boss) {
            drawBoss(ctx, engine.boss, cam.x, cam.y, engine.worldClock);
          }
          drawProjectiles(ctx, engine.projectiles, cam.x, cam.y, engine.worldClock);
        } else {
          // Cute animated slime hopping in the live title meadow diorama!
          const dummySlime = {
            id: 0,
            kind: "slime" as const,
            x: 168 + Math.sin(engine.worldClock * 2.5) * 22,
            y: 181 - Math.abs(Math.sin(engine.worldClock * 4.2)) * 14,
            vx: 0,
            vy: 0,
            w: 14,
            h: 11,
            facing: (Math.cos(engine.worldClock * 2.5) >= 0 ? 1 : -1) as 1 | -1,
            grounded: false,
            hp: 3,
            maxHp: 3,
            damage: 1,
            patrolMin: 140,
            patrolMax: 200,
            stateTimer: 0,
            state: 0,
            flashTimer: 0,
            animTime: engine.worldClock,
            alive: true,
            contactHitCooldown: 0,
            homeY: 181,
            attackId: 0,
          };
          drawEnemy(ctx, dummySlime, cam.x, cam.y, engine.worldClock);
        }

        drawHero(ctx, engine.player, engine.heroClass, cam.x, cam.y, engine.worldClock, engine.dashGhosts);

        if (!isTitle) {
          drawParticles(ctx, engine.particles, cam.x, cam.y);
          drawFloatingTexts(ctx, engine.floatingTexts, cam.x, cam.y);

          const interactHint = engine.screen === "playing" ? engine.getInteractHint() : null;

          drawPixelHud(ctx, {
            hp: engine.player.hp,
            maxHp: engine.player.maxHp,
            mana: engine.player.mana,
            maxMana: engine.player.maxMana,
            shield: engine.player.shield,
            score: engine.score,
            gold: engine.gold,
            combo: engine.combo,
            relicsFound: engine.relicsThisStage,
            stageName: engine.inBossArena
              ? engine.stageDef.bossName
              : engine.stageDef.name,
            progress:
              engine.inBossArena && engine.boss
                ? Math.max(0, 1 - engine.boss.hp / engine.boss.maxHp)
                : Math.max(
                    0,
                    Math.min(
                      1,
                      engine.player.x / Math.max(1, engine.stageDef.widthTiles * 16 - PIXEL_W)
                    )
                  ),
            boss: engine.boss,
            banner: engine.banner,
            heroClass: engine.heroClass,
            time: engine.worldClock,
            interactHint,
          });

          // Subtle red damage flash border
          if (engine.redFlashTimer > 0) {
            ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.42, engine.redFlashTimer * 1.8)})`;
            ctx.fillRect(0, 0, PIXEL_W, PIXEL_H);
          }
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    const onVisibility = () => {
      if (document.hidden) {
        engine.clearInput();
        if (engine.screen === "playing") {
          engine.togglePause();
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
      engine.audio.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setDriverName(driverName);
  }, [driverName]);

  const openScores = useCallback(() => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.play({ type: "ui_confirm" });
    setScores(loadPixelScores());
    setConfirmClearScores(false);
    setShowScores(true);
  }, []);

  const startQuest = useCallback((mode: "adventure" | "boss_rush" = "adventure", stageIdx = 0) => {
    engineRef.current?.startNewGame(mode, stageIdx);
  }, []);

  // Global keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (isEditing) return;

      // Close modals on Escape
      if (e.key === "Escape") {
        if (showControls) {
          setShowControls(false);
          return;
        }
        if (showScores) {
          setShowScores(false);
          return;
        }
        if (engine.screen === "playing" || engine.screen === "paused") {
          e.preventDefault();
          engine.togglePause();
        } else if (engine.screen === "gameover" || engine.screen === "victory" || engine.screen === "shop") {
          e.preventDefault();
          engine.returnToTitle();
        }
        return;
      }

      if (showScores || showControls) return;

      if (e.key === "m" || e.key === "M") {
        if (!e.repeat) engine.toggleMute();
        return;
      }

      // Title screen shortcuts
      if (engine.screen === "title") {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          e.preventDefault();
          const idx = HERO_ORDER.indexOf(engine.heroClass);
          engine.setHeroClass(HERO_ORDER[(idx + HERO_ORDER.length - 1) % HERO_ORDER.length]);
          return;
        }
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          e.preventDefault();
          const idx = HERO_ORDER.indexOf(engine.heroClass);
          engine.setHeroClass(HERO_ORDER[(idx + 1) % HERO_ORDER.length]);
          return;
        }
        if (e.key === "Enter" || e.key === " ") {
          if (target?.closest("button")) return;
          e.preventDefault();
          if (!e.repeat) engine.startNewGame("adventure", 0);
          return;
        }
        return;
      }

      if (engine.screen === "paused") {
        if (e.key === "p" || e.key === "P" || (e.key === "Enter" && !target?.closest("button"))) {
          e.preventDefault();
          engine.togglePause();
        } else if (e.key === "e" || e.key === "E") {
          engine.useElixir();
        }
        return;
      }

      if (engine.screen === "gameover") {
        if (e.key === "Enter" && !target?.closest("button")) {
          e.preventDefault();
          engine.retryFromCheckpoint();
        }
        return;
      }

      // Active gameplay controls
      if (engine.screen === "playing") {
        const key = e.key.toLowerCase();
        if (key === "arrowleft" || key === "a") {
          e.preventDefault();
          engine.setKey("left", true);
        } else if (key === "arrowright" || key === "d") {
          e.preventDefault();
          engine.setKey("right", true);
        } else if (key === "arrowup" || key === "w") {
          e.preventDefault();
          engine.setKey("up", true);
          engine.setKey("jump", true);
        } else if (key === "arrowdown" || key === "s") {
          e.preventDefault();
          engine.setKey("down", true);
        } else if (e.key === " ") {
          e.preventDefault();
          engine.setKey("jump", true);
        } else if (key === "j" || key === "z" || key === "x") {
          e.preventDefault();
          engine.setKey("attack", true);
        } else if (key === "k" || key === "c" || key === "shift") {
          e.preventDefault();
          engine.setKey("dash", true);
        } else if (key === "l" || key === "v" || key === "f") {
          e.preventDefault();
          engine.setKey("magic", true);
        } else if (key === "p") {
          e.preventDefault();
          if (!e.repeat) engine.togglePause();
        } else if (key === "e") {
          e.preventDefault();
          if (!e.repeat) engine.useElixir();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      const key = e.key.toLowerCase();
      if (key === "arrowleft" || key === "a") engine.setKey("left", false);
      else if (key === "arrowright" || key === "d") engine.setKey("right", false);
      else if (key === "arrowup" || key === "w") {
        engine.setKey("up", false);
        engine.setKey("jump", false);
      } else if (key === "arrowdown" || key === "s") engine.setKey("down", false);
      else if (e.key === " ") engine.setKey("jump", false);
      else if (key === "j" || key === "z" || key === "x") engine.setKey("attack", false);
      else if (key === "k" || key === "c" || key === "shift") engine.setKey("dash", false);
      else if (key === "l" || key === "v" || key === "f") engine.setKey("magic", false);
    };

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [showControls, showScores]);

  // Multi-touch arcade pad handlers
  const bindTouch = useCallback((action: "left" | "right" | "up" | "jump" | "attack" | "dash" | "magic") => {
    const press = (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      engineRef.current?.audio.unlock();
      engineRef.current?.setKey(action, true);
      if (action === "jump") engineRef.current?.setKey("up", true);
      setActiveTouchKeys((prev) => ({ ...prev, [action]: true }));
    };
    const release = (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      engineRef.current?.setKey(action, false);
      if (action === "jump") engineRef.current?.setKey("up", false);
      setActiveTouchKeys((prev) => ({ ...prev, [action]: false }));
    };
    return {
      onPointerDown: press,
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
    };
  }, []);

  const screen = hud?.screen ?? "title";
  const selectedHero = HERO_CLASSES[hud?.heroClass ?? initialSettings.heroClass];
  const worldPal = WORLD_PALETTES[hud?.worldId ?? "meadows"];
  const unlockedStages = hud?.unlockedStages ?? 1;

  return (
    <div className="pixel-cabinet relative flex h-[100dvh] w-screen flex-col items-center justify-between overflow-hidden bg-[#0A0714] text-white select-none">
      {/* Subtle retro pixel dot-grid backdrop */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(#2E1D52_1px,transparent_1px)] [background-size:16px_16px] opacity-35" />

      {/* Top Arcade Utility Bar */}
      <header className="relative z-20 flex w-full max-w-[980px] shrink-0 items-center justify-between gap-2 px-2.5 pt-2 pb-1 sm:px-4 sm:pt-3">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center border-2 border-amber-300 bg-amber-400 text-[#120B24] shadow-[2px_2px_0_#000]">
            <Sword className="h-3.5 w-3.5" />
          </div>
          <div className="leading-none">
            <div className="font-pixel text-[10px] tracking-wider text-amber-300 sm:text-[11px]">
              RELIC KNIGHT
            </div>
            <div className="font-retro-ui hidden items-center gap-1.5 text-[11px] tracking-widest text-white/50 sm:flex">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              16-BIT PIXEL ADVENTURE · NIK-GAMEs
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => engineRef.current?.toggleCrt()}
            title="Toggle retro CRT scanlines"
            className={`font-retro-ui flex cursor-pointer items-center gap-1 border px-2 py-1 text-xs tracking-wider uppercase transition ${
              hud?.crtEnabled
                ? "border-emerald-400/70 bg-emerald-400/15 text-emerald-200"
                : "border-white/20 bg-black/40 text-white/60 hover:text-white"
            }`}
          >
            CRT {hud?.crtEnabled ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.toggleMusic()}
            title="Toggle chiptune music"
            aria-label="Toggle chiptune music"
            className={`font-retro-ui flex cursor-pointer items-center gap-1 border px-2 py-1 text-xs tracking-wider uppercase transition ${
              hud?.musicEnabled
                ? "border-sky-400/60 bg-sky-400/15 text-sky-200"
                : "border-white/20 bg-black/40 text-white/50 hover:text-white"
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">BGM</span>
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            title="Mute / Unmute all audio (M)"
            aria-label={hud?.muted ? "Unmute audio" : "Mute audio"}
            className="flex h-7 w-7 cursor-pointer items-center justify-center border border-white/25 bg-black/45 text-white/80 transition hover:border-amber-300 hover:text-amber-200"
          >
            {hud?.muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setShowControls(true)}
            title="Controls & Guide"
            className="font-retro-ui hidden cursor-pointer items-center gap-1 border border-white/25 bg-black/45 px-2 py-1 text-xs tracking-wider text-white/80 uppercase transition hover:border-amber-300 hover:text-amber-200 sm:flex"
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            KEYS
          </button>

          <button
            type="button"
            onClick={openScores}
            title="High Scores"
            className="font-retro-ui flex cursor-pointer items-center gap-1 border border-amber-400/45 bg-amber-400/10 px-2 py-1 text-xs tracking-wider text-amber-200 uppercase transition hover:bg-amber-400 hover:text-black"
          >
            <Trophy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">HI-SCORE</span>
          </button>

          <button
            type="button"
            onClick={onSwitchToRace}
            title="Switch to NIK RACE (Typing GP & 3D Drive GP)"
            className="font-retro-ui flex cursor-pointer items-center gap-1 border border-white/35 bg-white/10 px-2.5 py-1 text-xs font-bold tracking-wider text-white uppercase transition hover:bg-white hover:text-black"
          >
            NIK RACE ▸
          </button>
        </div>
      </header>

      {/* Main Retro Arcade Screen Container */}
      <div className="relative z-10 flex w-full max-w-[960px] flex-1 flex-col items-center justify-center px-2 py-1 sm:px-4 sm:py-2">
        <div
          className={`arcade-bezel arcade-stage-fit relative flex w-full max-w-[920px] flex-col overflow-hidden border-[3px] border-[#3E2B6B] bg-[#07040F] shadow-[0_0_0_3px_#120B24,0_20px_60px_rgba(0,0,0,0.85)] ${
            (hud?.touchControls ?? false) && screen === "playing" ? "with-pad" : ""
          }`}
        >
          {/* Retro Cabinet Power LED & Stage Indicator Strip */}
          <div className="flex shrink-0 items-center justify-between border-b-2 border-[#2A1B4A] bg-[#120B24] px-3 py-1">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2 w-2 rounded-full shadow-[0_0_6px_#4ADE80]"
                style={{ backgroundColor: worldPal.accent }}
              />
              <span className="font-retro-ui text-xs tracking-[0.18em] text-amber-200/90 uppercase">
                {screen === "title"
                  ? "PRESS START · SELECT YOUR HERO"
                  : `WORLD ${(hud?.stageIndex ?? 0) + 1}/4 · ${hud?.stageName ?? "MEADOWS"}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {screen === "playing" && (hud?.elixirs ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.useElixir()}
                  className="font-retro-ui flex cursor-pointer items-center gap-1 border border-emerald-400/60 bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-200 hover:bg-emerald-400 hover:text-black"
                >
                  <Heart className="h-3 w-3 fill-current" /> ELIXIR ×{hud?.elixirs}
                </button>
              )}
              {(screen === "playing" || screen === "paused") && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="font-retro-ui flex cursor-pointer items-center gap-1 border border-white/25 bg-white/10 px-2 py-0.5 text-xs text-white/90 hover:bg-white hover:text-black"
                >
                  {screen === "paused" ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                  {screen === "paused" ? "RESUME" : "PAUSE"}
                </button>
              )}
            </div>
          </div>

          {/* 16:9 Crisp Pixel Stage Area */}
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
            <canvas
              ref={canvasRef}
              width={PIXEL_W}
              height={PIXEL_H}
              className="block h-full w-full [image-rendering:pixelated]"
            />

            {/* Authentic Optional Retro CRT Scanline & Phosphor Overlay */}
            {(hud?.crtEnabled ?? true) && (
              <div
                aria-hidden
                className="crt-scanlines pointer-events-none absolute inset-0 z-10"
              />
            )}

            {/* ==================== TITLE SCREEN OVERLAY ==================== */}
            {screen === "title" && hud && (
              <div className="pixel-title-overlay absolute inset-0 z-20 flex flex-col items-center justify-between bg-gradient-to-b from-[#0A0718]/82 via-[#0D0820]/68 to-[#0A0718]/92 p-2.5 sm:p-5">
                {/* Title Logo */}
                <div className="flex flex-col items-center text-center">
                  <div className="font-retro-ui text-[10px] tracking-[0.3em] text-amber-300/90 uppercase sm:text-xs">
                    ★ NIK-GAMEs PRESENTS ★
                  </div>
                  <h1 className="pixel-logo font-pixel mt-1 text-[clamp(1.15rem,4.4vw,2.35rem)] font-bold tracking-wider text-amber-300">
                    RELIC KNIGHT
                  </h1>
                  <p className="font-retro-ui mt-0.5 text-xs tracking-widest text-indigo-200/85 uppercase sm:text-sm">
                    4 WORLDS · 4 BOSSES · 12 HIDDEN RELICS
                  </p>
                </div>

                {/* Hero Class Select + Difficulty */}
                <div className="my-auto flex w-full max-w-[720px] flex-col gap-2 sm:gap-3">
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                    {HERO_ORDER.map((hid) => {
                      const h = HERO_CLASSES[hid];
                      const active = hud.heroClass === hid;
                      return (
                        <button
                          key={hid}
                          type="button"
                          onClick={() => engineRef.current?.setHeroClass(hid)}
                          className={`group cursor-pointer border-2 p-1.5 text-left transition sm:p-2.5 ${
                            active
                              ? "border-amber-300 bg-[#231642]/95 shadow-[0_0_0_2px_#F59E0B,3px_3px_0_#000]"
                              : "border-white/20 bg-[#110B22]/85 hover:border-white/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="inline-block h-2.5 w-2.5 border border-black/60"
                              style={{ backgroundColor: h.palette.cloth }}
                            />
                            <span className="font-pixel truncate text-[8px] text-white sm:text-[10px]">
                              {h.name.split(" ")[1]}
                            </span>
                          </div>
                          <div className="font-retro-ui mt-1 hidden text-xs leading-tight text-indigo-200/80 sm:block">
                            {h.title}
                          </div>
                          <div className="font-retro-ui mt-1 flex flex-wrap gap-x-2 text-[10px] text-amber-200/90 sm:text-xs">
                            <span>HP {h.maxHp}</span>
                            <span>JMP +{h.extraJumps}</span>
                          </div>
                          <div className="font-retro-ui mt-0.5 hidden text-[11px] text-sky-300/90 sm:block">
                            MAG: {h.magicName}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Difficulty + Callsign Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-white/15 bg-[#100A21]/90 px-2.5 py-1.5 sm:px-3">
                    <div className="flex items-center gap-1">
                      <span className="font-retro-ui mr-1 text-xs tracking-wider text-white/60 uppercase">
                        MODE:
                      </span>
                      {(["easy", "normal", "hard"] as DifficultyLevel[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => engineRef.current?.setDifficulty(d)}
                          className={`font-pixel cursor-pointer border px-2 py-1 text-[8.5px] uppercase transition sm:text-[9.5px] ${
                            hud.difficulty === d
                              ? d === "hard"
                                ? "border-rose-300 bg-rose-500 text-white"
                                : "border-amber-200 bg-amber-400 text-black"
                              : "border-white/15 bg-white/5 text-white/65 hover:text-white"
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="font-retro-ui text-xs tracking-wider text-white/55 uppercase">
                        HERO:
                      </span>
                      <input
                        type="text"
                        maxLength={8}
                        value={savedDriver}
                        onChange={(e) => {
                          const clean = e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "");
                          setSavedDriver(clean);
                          onDriverNameChange(clean || "HERO");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                            engineRef.current?.startNewGame("adventure", 0);
                          }
                        }}
                        className="font-pixel no-zoom w-24 border border-white/25 bg-black/70 px-2 py-1 text-center text-[9px] text-amber-200 outline-none focus:border-amber-300"
                        placeholder="HERO"
                      />
                    </div>
                  </div>
                </div>

                {/* Primary Start Actions + Controls Hint */}
                <div className="flex w-full flex-col items-center gap-1.5 sm:gap-2">
                  <div className="flex w-full flex-wrap items-center justify-center gap-2 sm:gap-3">
                    <PixelBorderButton
                      variant="primary"
                      onClick={() => startQuest("adventure", 0)}
                      className="flex-1 py-2.5 text-xs sm:flex-none sm:px-8 sm:py-3 sm:text-[13px]"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      START QUEST
                    </PixelBorderButton>

                    <PixelBorderButton
                      variant="secondary"
                      onClick={() => startQuest("boss_rush", 0)}
                      className="px-3 py-2 text-[10px] sm:px-5 sm:py-3 sm:text-[11px]"
                    >
                      <Skull className="h-3.5 w-3.5 text-rose-400" />
                      BOSS RUSH
                    </PixelBorderButton>
                  </div>

                  {/* Unlocked stage quick-jump pills if player cleared worlds */}
                  {unlockedStages > 1 && (
                    <div className="flex flex-wrap items-center justify-center gap-1">
                      <span className="font-retro-ui text-[11px] text-white/50 uppercase">JUMP TO:</span>
                      {WORLD_LIST.slice(0, unlockedStages).map((w, idx) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => startQuest("adventure", idx)}
                          className="font-retro-ui cursor-pointer border border-white/25 bg-black/60 px-2 py-0.5 text-[11px] uppercase hover:border-amber-300 hover:text-amber-200"
                        >
                          {idx + 1}. {w.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="font-retro-ui flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px] tracking-wider text-white/65 uppercase sm:text-xs">
                    <span>A/D MOVE</span>
                    <span>SPACE JUMP (×2)</span>
                    <span>J ATK</span>
                    <span>K DASH</span>
                    <span>L MAGIC</span>
                    <span className="hidden text-amber-300/80 sm:inline">ELIXIR: E</span>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== PAINTED PAUSE OVERLAY ==================== */}
            {screen === "paused" && hud && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/78 p-3 backdrop-blur-[2px]">
                <div className="w-full max-w-sm border-2 border-amber-300/80 bg-[#140D28] p-4 text-center shadow-[6px_6px_0_#000] sm:p-5">
                  <h2 className="font-pixel text-lg text-amber-300">PAUSED</h2>
                  <p className="font-retro-ui mt-1 text-sm text-indigo-200/80">
                    {hud.stageName} · {HERO_CLASSES[hud.heroClass].name}
                  </p>
                  <div className="mt-4 flex flex-col gap-2">
                    <PixelBorderButton
                      variant="primary"
                      onClick={() => engineRef.current?.togglePause()}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" /> RESUME QUEST
                    </PixelBorderButton>
                    {hud.elixirs > 0 && (
                      <PixelBorderButton
                        variant="gold"
                        onClick={() => engineRef.current?.useElixir()}
                      >
                        <Heart className="h-3.5 w-3.5 fill-current" /> DRINK ELIXIR ({hud.elixirs})
                      </PixelBorderButton>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <PixelBorderButton
                        variant="secondary"
                        onClick={() => engineRef.current?.toggleTouchControls()}
                        className="px-2 py-1.5 text-[9px]"
                      >
                        PAD: {hud.touchControls ? "ON" : "OFF"}
                      </PixelBorderButton>
                      <PixelBorderButton
                        variant="secondary"
                        onClick={() => setShowControls(true)}
                        className="px-2 py-1.5 text-[9px]"
                      >
                        CONTROLS
                      </PixelBorderButton>
                    </div>
                    <PixelBorderButton
                      variant="danger"
                      onClick={() => engineRef.current?.returnToTitle()}
                      className="py-1.5 text-[10px]"
                    >
                      <Home className="h-3.5 w-3.5" /> QUIT TO TITLE
                    </PixelBorderButton>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== UPGRADE SHOP INTERMISSION ==================== */}
            {screen === "shop" && hud && hud.clearStats && (
              <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0B0718]/94 p-2 sm:p-4">
                <div className="flex h-full w-full max-w-[760px] flex-col justify-between gap-2 border-2 border-amber-400/70 bg-[#140D28] p-2.5 shadow-[6px_6px_0_#000] sm:p-4">
                  {/* Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-white/15 pb-2">
                    <div>
                      <div className="font-pixel text-xs text-emerald-300 sm:text-sm">
                        ★ {hud.clearStats.bossName} DEFEATED! ★
                      </div>
                      <div className="font-retro-ui mt-0.5 text-xs text-indigo-200/85 sm:text-sm">
                        SHOPKEEPER&apos;S CAMP · NEXT: {hud.clearStats.nextStageName ?? "FINAL BOSS"}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="font-retro-ui flex items-center gap-1 border border-amber-300/60 bg-amber-400/15 px-2.5 py-1 text-sm font-bold text-amber-200">
                        <Coins className="h-4 w-4 text-amber-300" /> {hud.gold} G
                      </div>
                      <div className="font-retro-ui flex items-center gap-1 border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 text-sm font-bold text-rose-200">
                        <Heart className="h-4 w-4 fill-rose-400 text-rose-400" /> {Math.ceil(hud.hp)}/{hud.maxHp}
                      </div>
                    </div>
                  </div>

                  {/* Cleared stage mini recap */}
                  <div className="font-retro-ui flex flex-wrap items-center justify-between gap-2 bg-black/40 px-2.5 py-1 text-xs text-indigo-200/90 sm:text-sm">
                    <span>
                      TIME: <strong className="text-white">{fmtTime(hud.clearStats.timeSeconds)}</strong>
                    </span>
                    <span>
                      RELICS:{" "}
                      <strong className="text-fuchsia-300">
                        {hud.clearStats.relicsFound}/3 (TOTAL {hud.totalRelics}/12)
                      </strong>
                    </span>
                    <span>
                      CLEAR BONUS:{" "}
                      <strong className="text-amber-300">
                        +{hud.clearStats.bonusGold}G · +{hud.clearStats.bonusScore.toLocaleString()} PTS
                      </strong>
                    </span>
                  </div>

                  {/* 6 Upgrade Cards */}
                  <div className="grid flex-1 grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2">
                    {SHOP_CATALOG.map((item) => {
                      const cur = Number(hud.upgrades[item.id]);
                      const maxed = cur >= item.maxLevel;
                      const cost = maxed ? 0 : item.prices[cur];
                      const canAfford = !maxed && hud.gold >= cost;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={!canAfford}
                          onClick={() => engineRef.current?.buyUpgrade(item.id)}
                          className={`flex cursor-pointer flex-col justify-between border-2 p-1.5 text-left transition sm:p-2.5 ${
                            maxed
                              ? "border-emerald-400/40 bg-emerald-950/35 opacity-75"
                              : canAfford
                                ? "border-amber-300/80 bg-[#221645] hover:bg-[#2F1E5C] active:translate-y-[1px]"
                                : "border-white/15 bg-black/40 opacity-50"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-pixel text-[8px] text-amber-200 sm:text-[9.5px]">
                                {item.name}
                              </span>
                              <span className="font-retro-ui text-[11px] text-indigo-300">
                                {cur}/{item.maxLevel}
                              </span>
                            </div>
                            <p className="font-retro-ui mt-0.5 text-[11px] leading-tight text-white/75 sm:text-xs">
                              {item.desc}
                            </p>
                          </div>
                          <div className="font-pixel mt-1.5 text-[8.5px] sm:text-[9.5px]">
                            {maxed ? (
                              <span className="text-emerald-300">MAXED</span>
                            ) : (
                              <span className={canAfford ? "text-amber-300" : "text-rose-300"}>
                                BUY · {cost}G
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Footer actions: Full Heal + Continue to next stage */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <PixelBorderButton
                      variant="secondary"
                      disabled={hud.gold < 35 || (hud.hp >= hud.maxHp && hud.mana >= hud.maxMana)}
                      onClick={() => engineRef.current?.healInShop()}
                      className="px-3 py-1.5 text-[9.5px]"
                    >
                      <Heart className="h-3.5 w-3.5 text-rose-400" /> FULL HEAL (35G)
                    </PixelBorderButton>

                    <PixelBorderButton
                      variant="primary"
                      onClick={() => engineRef.current?.proceedFromShop()}
                      className="flex-1 py-2 text-[10px] sm:flex-none sm:px-6 sm:text-xs"
                    >
                      CONTINUE TO {hud.clearStats.nextStageName} →
                    </PixelBorderButton>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== GAME OVER OVERLAY ==================== */}
            {screen === "gameover" && hud && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1A0614]/90 p-3">
                <div className="w-full max-w-md border-2 border-rose-500 bg-[#140D28] p-4 text-center shadow-[6px_6px_0_#000] sm:p-6">
                  <Skull className="mx-auto h-8 w-8 text-rose-400" />
                  <h2 className="font-pixel mt-2 text-xl text-rose-400 sm:text-2xl">GAME OVER</h2>
                  <p className="font-retro-ui mt-1 text-sm tracking-wider text-rose-200/80 uppercase">
                    {hud.gameOverReason}
                  </p>

                  <div className="font-retro-ui mt-4 grid grid-cols-3 gap-2 border-y border-white/15 py-2.5 text-xs sm:text-sm">
                    <div>
                      <div className="text-white/50">SCORE</div>
                      <div className="font-pixel mt-0.5 text-[11px] text-amber-300">
                        {hud.score.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-white/50">STAGE</div>
                      <div className="font-pixel mt-0.5 text-[11px] text-white">
                        {hud.stageIndex + 1}/4
                      </div>
                    </div>
                    <div>
                      <div className="text-white/50">RELICS</div>
                      <div className="font-pixel mt-0.5 text-[11px] text-fuchsia-300">
                        {hud.totalRelics}/12
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-2">
                    <PixelBorderButton
                      variant="primary"
                      onClick={() => engineRef.current?.retryFromCheckpoint()}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {hud.boss ? "RETRY BOSS ARENA" : "RETRY CHECKPOINT"}
                    </PixelBorderButton>
                    <div className="grid grid-cols-2 gap-2">
                      <PixelBorderButton
                        variant="secondary"
                        onClick={() => startQuest(hud.playMode, 0)}
                        className="text-[9.5px]"
                      >
                        NEW RUN
                      </PixelBorderButton>
                      <PixelBorderButton
                        variant="secondary"
                        onClick={() => engineRef.current?.returnToTitle()}
                        className="text-[9.5px]"
                      >
                        TITLE SCREEN
                      </PixelBorderButton>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== VICTORY ENDING OVERLAY ==================== */}
            {screen === "victory" && hud && hud.victoryStats && (
              <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0C071D]/94 p-2.5 sm:p-5">
                <div className="w-full max-w-lg border-2 border-amber-300 bg-[#160D2E] p-3.5 text-center shadow-[0_0_28px_rgba(251,191,36,0.28),6px_6px_0_#000] sm:p-5">
                  <Crown className="mx-auto h-8 w-8 text-amber-300" />
                  <h2 className="font-pixel mt-1.5 text-base text-amber-300 sm:text-xl">
                    REALM RESTORED!
                  </h2>
                  <p className="font-retro-ui mt-0.5 text-xs text-emerald-300 sm:text-sm">
                    {HERO_CLASSES[hud.victoryStats.heroClass].name} VANQUISHED MALAKOR &amp; SAVED THE REALM!
                  </p>

                  <div className="mt-3 flex items-center justify-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center border-2 border-amber-300 bg-amber-400 text-[#140D24] shadow-[3px_3px_0_#000]">
                      <span className="font-pixel text-xl">{hud.victoryStats.rank}</span>
                    </div>
                    <div className="text-left">
                      <div className="font-retro-ui text-xs text-white/60 uppercase">FINAL SCORE</div>
                      <div className="font-pixel text-lg text-white sm:text-2xl">
                        {hud.victoryStats.score.toLocaleString()}
                      </div>
                      {hud.victoryStats.isNewRecord && (
                        <div className="font-pixel text-[9px] text-emerald-300">
                          ★ NEW ALL-TIME RECORD! ★
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="font-retro-ui mt-3 grid grid-cols-4 gap-1.5 border-y border-white/15 py-2 text-xs">
                    <div>
                      <div className="text-white/50">RELICS</div>
                      <div className="font-bold text-fuchsia-300">{hud.victoryStats.totalRelics}/12</div>
                    </div>
                    <div>
                      <div className="text-white/50">FOES</div>
                      <div className="font-bold text-white">{hud.victoryStats.enemiesDefeated}</div>
                    </div>
                    <div>
                      <div className="text-white/50">GOLD</div>
                      <div className="font-bold text-amber-300">{hud.victoryStats.goldEarned}G</div>
                    </div>
                    <div>
                      <div className="text-white/50">TIME</div>
                      <div className="font-bold text-sky-300">{fmtTime(hud.victoryStats.totalTime)}</div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <PixelBorderButton
                      variant="primary"
                      onClick={() => startQuest("adventure", 0)}
                      className="text-[10px]"
                    >
                      PLAY AGAIN
                    </PixelBorderButton>
                    <PixelBorderButton
                      variant="secondary"
                      onClick={openScores}
                      className="text-[10px]"
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-300" /> HIGH SCORES
                    </PixelBorderButton>
                    <PixelBorderButton
                      variant="secondary"
                      onClick={() => engineRef.current?.returnToTitle()}
                      className="text-[10px]"
                    >
                      TITLE
                    </PixelBorderButton>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ==================== RETRO TOUCH ARCADE CONTROLLER ==================== */}
        {(hud?.touchControls ?? false) && screen === "playing" && (
          <div className="mt-2 flex w-full max-w-[920px] shrink-0 items-center justify-between gap-2 border-2 border-[#2D1B4E] bg-[#110A24]/95 px-3 py-2 shadow-[0_6px_20px_rgba(0,0,0,0.5)] select-none">
            {/* Left D-Pad */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Move Left"
                {...bindTouch("left")}
                className={`flex h-13 w-13 touch-none items-center justify-center border-2 shadow-[2px_2px_0_#000] transition ${
                  activeTouchKeys.left
                    ? "translate-y-[2px] border-amber-200 bg-amber-400 text-black shadow-none"
                    : "border-white/30 bg-[#1F163B] text-white"
                }`}
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                {...bindTouch("right")}
                className={`flex h-13 w-13 touch-none items-center justify-center border-2 shadow-[2px_2px_0_#000] transition ${
                  activeTouchKeys.right
                    ? "translate-y-[2px] border-amber-200 bg-amber-400 text-black shadow-none"
                    : "border-white/30 bg-[#1F163B] text-white"
                }`}
              >
                <ArrowRight className="h-6 w-6" />
              </button>
            </div>

            {/* Right Action Buttons */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                aria-label="Dash Dodge"
                {...bindTouch("dash")}
                className={`font-pixel flex h-12 w-12 touch-none flex-col items-center justify-center border-2 text-[8px] shadow-[2px_2px_0_#000] transition ${
                  activeTouchKeys.dash
                    ? "translate-y-[2px] border-sky-200 bg-sky-400 text-black shadow-none"
                    : "border-sky-400/60 bg-sky-950/80 text-sky-200"
                }`}
              >
                <Zap className="h-4 w-4" />
                DASH
              </button>

              <button
                type="button"
                aria-label="Cast Magic"
                {...bindTouch("magic")}
                className={`font-pixel flex h-12 w-12 touch-none flex-col items-center justify-center border-2 text-[8px] shadow-[2px_2px_0_#000] transition ${
                  activeTouchKeys.magic
                    ? "translate-y-[2px] border-fuchsia-200 bg-fuchsia-400 text-black shadow-none"
                    : "border-fuchsia-400/60 bg-fuchsia-950/80 text-fuchsia-200"
                }`}
              >
                <Sparkles className="h-4 w-4" />
                MAG
              </button>

              <button
                type="button"
                aria-label="Attack"
                {...bindTouch("attack")}
                className={`font-pixel flex h-13 w-13 touch-none flex-col items-center justify-center border-2 text-[8.5px] shadow-[2px_2px_0_#000] transition ${
                  activeTouchKeys.attack
                    ? "translate-y-[2px] border-rose-200 bg-rose-400 text-black shadow-none"
                    : "border-rose-400/80 bg-rose-600/90 text-white"
                }`}
              >
                <Sword className="h-5 w-5" />
                ATK
              </button>

              <button
                type="button"
                aria-label="Jump"
                {...bindTouch("jump")}
                className={`font-pixel flex h-13 w-13 touch-none flex-col items-center justify-center border-2 text-[8.5px] shadow-[2px_2px_0_#000] transition ${
                  activeTouchKeys.jump
                    ? "translate-y-[2px] border-emerald-200 bg-emerald-400 text-black shadow-none"
                    : "border-emerald-400/80 bg-emerald-600/90 text-white"
                }`}
              >
                <ArrowUp className="h-5 w-5" />
                JUMP
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom subtle arcade footer bar */}
      <footer className="relative z-10 flex w-full max-w-[960px] shrink-0 items-center justify-between px-3 pb-1.5 text-[11px] text-white/45">
        <span className="font-retro-ui tracking-wider uppercase">
          {screen === "title"
            ? `SELECTED: ${selectedHero.name}`
            : `${HERO_CLASSES[hud?.heroClass ?? "knight"].name} · ${hud?.difficulty.toUpperCase() ?? "NORMAL"}`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => engineRef.current?.toggleTouchControls()}
            className="font-retro-ui cursor-pointer border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] tracking-wider text-white/65 uppercase hover:border-amber-300 hover:text-amber-200"
          >
            TOUCH PAD: {hud?.touchControls ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => setShowControls(true)}
            className="font-retro-ui cursor-pointer border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] tracking-wider text-white/65 uppercase hover:border-amber-300 hover:text-amber-200 sm:hidden"
          >
            KEYS
          </button>
        </div>
      </footer>

      {/* ==================== HIGH SCORES MODAL ==================== */}
      {showScores && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pixel High Scores"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm"
          onClick={() => setShowScores(false)}
        >
          <div
            className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden border-2 border-amber-300 bg-[#140D28] shadow-[6px_6px_0_#000]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-white/15 px-4 py-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-300" />
                <h2 className="font-pixel text-xs text-amber-300 sm:text-sm">HALL OF KNIGHTS</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowScores(false)}
                aria-label="Close high scores"
                className="cursor-pointer border border-white/25 p-1 text-white/75 hover:bg-white hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              <div className="flex flex-col gap-1.5">
                {scores.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="font-retro-ui grid grid-cols-[1.8rem_1fr_auto_auto] items-center gap-2 border border-white/15 bg-black/45 px-2.5 py-1.5 text-sm"
                  >
                    <span className="font-pixel text-[10px] text-amber-300">#{idx + 1}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-bold text-white">{entry.name}</span>
                        <span className="border border-white/20 bg-white/10 px-1 text-[10px] text-amber-200 uppercase">
                          {heroShortName(entry.heroClass)}
                        </span>
                        <span className="hidden text-[11px] text-indigo-300 uppercase sm:inline">
                          {entry.difficulty}
                        </span>
                      </div>
                      <div className="text-[11px] text-white/50">
                        {entry.cleared ? "CLEARED ALL 4 WORLDS" : `STAGE ${entry.stageReached}/4`} ·{" "}
                        {entry.relics} RELICS · {fmtTime(entry.timeSeconds)}
                      </div>
                    </div>
                    <span className="font-pixel text-[10px] text-fuchsia-300">{entry.relics}★</span>
                    <span className="font-pixel text-[11px] text-amber-300">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t-2 border-white/15 bg-black/40 px-4 py-2.5">
              {confirmClearScores ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setScores(clearPixelScores());
                      setConfirmClearScores(false);
                    }}
                    className="font-retro-ui cursor-pointer bg-rose-600 px-2.5 py-1 text-xs font-bold text-white uppercase"
                  >
                    CONFIRM RESET
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearScores(false)}
                    className="font-retro-ui cursor-pointer px-2 py-1 text-xs text-white/60 hover:text-white"
                  >
                    CANCEL
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearScores(true)}
                  className="font-retro-ui cursor-pointer text-xs text-white/50 uppercase hover:text-rose-300"
                >
                  RESET SCORES
                </button>
              )}
              <PixelBorderButton variant="primary" onClick={() => setShowScores(false)} className="px-3 py-1 text-[9.5px]">
                CLOSE
              </PixelBorderButton>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CONTROLS & FIELD GUIDE MODAL ==================== */}
      {showControls && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Controls and Guide"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm"
          onClick={() => setShowControls(false)}
        >
          <div
            className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden border-2 border-sky-300 bg-[#140D28] shadow-[6px_6px_0_#000]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-white/15 px-4 py-3">
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-5 w-5 text-sky-300" />
                <h2 className="font-pixel text-xs text-sky-300 sm:text-sm">HOW TO PLAY</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowControls(false)}
                aria-label="Close controls"
                className="cursor-pointer border border-white/25 p-1 text-white/75 hover:bg-white hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="font-retro-ui flex-1 space-y-2.5 overflow-y-auto p-4 text-sm text-indigo-100">
              <div className="grid grid-cols-2 gap-2 border-2 border-white/15 bg-black/40 p-2.5">
                <div><strong className="text-amber-300">A / D</strong> or <strong className="text-amber-300">← / →</strong> — Move</div>
                <div><strong className="text-emerald-300">SPACE / W / ↑</strong> — Jump &amp; Double Jump</div>
                <div><strong className="text-rose-300">J / Z / X</strong> — Primary Weapon Attack</div>
                <div><strong className="text-sky-300">K / C / SHIFT</strong> — Dash &amp; Dodge (i-frames!)</div>
                <div><strong className="text-fuchsia-300">L / V / F</strong> — Cast Hero Magic Spell</div>
                <div><strong className="text-rose-400">E</strong> — Drink Elixir Flask (if owned)</div>
                <div><strong className="text-white">ESC / P</strong> — Pause Game</div>
                <div><strong className="text-white">M</strong> — Mute / Unmute Audio</div>
              </div>

              <div className="space-y-1.5 border-2 border-white/15 bg-black/35 p-3 text-xs leading-relaxed sm:text-sm">
                <div className="flex items-start gap-2">
                  <Flame className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    <strong>3 HEROES:</strong> <strong>Solar Knight</strong> (wide sword + piercing Solar Wave),{" "}
                    <strong>Shadow Ranger</strong> (rapid crossbow bolts + Triple Jump + Arrow Storm),{" "}
                    <strong>Arcane Mage</strong> (homing Rune Orbs + explosive Nova Comet).
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                  <span>
                    <strong>BOSSES &amp; SHOP:</strong> Dash through boss attacks, strike during recovery, spend Gold Coins between worlds on permanent upgrades, and light Checkpoint Lanterns!
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-fuchsia-300" />
                  <span>
                    <strong>SECRETS:</strong> Discover all 3 glowing purple Relic Shards hidden in each of the 4 worlds (12 total!) for massive bonus score &amp; an <strong>S+ RANK</strong>!
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t-2 border-white/15 bg-black/40 px-4 py-2.5">
              <PixelBorderButton variant="primary" onClick={() => setShowControls(false)} className="px-4 py-1 text-[10px]">
                GOT IT!
              </PixelBorderButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
