import { Flag, Keyboard, Pause } from "lucide-react";
import { BLITZ_DURATION_SECONDS } from "../game/constants";
import type { HudSnapshot } from "../game/types";

interface HudBarProps {
  hud: HudSnapshot;
  showTouchKeyboard: boolean;
  onToggleKeyboard: () => void;
  onPause: () => void;
  /** Touch devices keep the keyboard toggle; pointer devices get pause only. */
  touchDevice: boolean;
}

const ORDINALS = ["1ST", "2ND", "3RD", "4TH"] as const;

const RANK_STYLE: Record<number, string> = {
  1: "bg-white text-black shadow-white/25",
  2: "bg-neutral-300 text-black shadow-black/20",
  3: "bg-neutral-500 text-white shadow-black/20",
  4: "bg-neutral-800 text-neutral-300 border border-white/20",
};

export function HudBar({
  hud,
  showTouchKeyboard,
  onToggleKeyboard,
  onPause,
  touchDevice,
}: HudBarProps) {
  const lowTime = hud.mode === "blitz" && hud.timeRemaining <= 10 && hud.phase === "racing";
  const timePct = Math.max(0, Math.min(100, (hud.timeRemaining / BLITZ_DURATION_SECONDS) * 100));

  // Race-tracker maths. Everything is clamped, so a dot can never escape the pill
  // (which used to happen at 0%/100% and hijacked the right-hand end of the bar).
  const trackTarget = Math.max(1, hud.targetDistance);
  const clampPct = (value: number) =>
    Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  const playerPct = clampPct((hud.distanceMeters / trackTarget) * 100);

  const trackerDots = (() => {
    // Player is last in DOM order so it paints on top of the rivals beside it.
    const list = [...hud.standings]
      .sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer))
      .map((racer) => ({ racer, pct: clampPct((racer.distanceMeters / trackTarget) * 100) }));
    const placed: number[] = [];
    const nudges = [0, -5, 5, 0];
    return list.map((dot) => {
      const crowded = placed.filter((p) => Math.abs(p - dot.pct) < 4).length;
      placed.push(dot.pct);
      const radius = dot.racer.isPlayer ? 6 : 4;
      return {
        ...dot,
        radius,
        // Rivals running wheel-to-wheel get a small vertical nudge, so nobody
        // disappears behind the car next to them.
        offset: dot.racer.isPlayer ? 0 : nudges[Math.min(crowded, nudges.length - 1)],
        left: `clamp(${radius}px, ${dot.pct}%, calc(100% - ${radius}px))`,
      };
    });
  })();

  return (
    <header aria-label="Race telemetry" className="race-hud pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-1.5 edge-safe-hud pt-safe">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-1 sm:gap-2">
        {/* Left: Race Position (GP) or Remaining Clock (Blitz) */}
        <div className="pointer-events-auto flex min-w-0 shrink items-center gap-1.5 overflow-hidden">
          {hud.mode === "gp" ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-black/82 px-2 py-1 shadow-md backdrop-blur-md sm:px-2.5 sm:py-1.5">
              <span
                className={`font-display rounded-md px-1.5 py-0.5 text-xs font-bold italic leading-none shadow-sm sm:px-2 sm:text-base ${
                  RANK_STYLE[hud.placement] ?? RANK_STYLE[4]
                }`}
              >
                {ORDINALS[hud.placement - 1] ?? `${hud.placement}TH`}
              </span>
              <span className="font-mono-race hidden text-xs font-semibold text-neutral-300 sm:inline">
                {hud.distanceMeters}/{hud.targetDistance}m
              </span>
            </div>
          ) : (
            <div
              className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 shadow-md backdrop-blur-md transition-colors sm:px-3 sm:py-1.5 ${
                lowTime
                  ? "animate-pulse border-white bg-white text-black"
                  : "border-white/20 bg-black/82 text-white"
              }`}
            >
              <span
                className={`text-[9px] font-bold tracking-wider sm:text-[10px] ${
                  lowTime ? "text-black/70" : "text-neutral-400"
                }`}
              >
                TIME
              </span>
              <span className="font-mono-race text-xs font-extrabold sm:text-base">
                {hud.timeRemaining.toFixed(1)}s
              </span>
            </div>
          )}
        </div>

        {/* Center: Primary Score & Speed Telemetry */}
        <div className="pointer-events-none flex min-w-0 shrink items-center divide-x divide-white/15 overflow-hidden rounded-xl border border-white/20 bg-black/82 px-1 py-1 shadow-md backdrop-blur-md sm:px-2 sm:py-1.5">
          <div className="flex items-baseline gap-1 px-1.5 sm:gap-1.5 sm:px-3">
            <span className="font-mono-race text-xs font-extrabold text-white sm:text-lg">
              {hud.score.toLocaleString()}
            </span>
            <span className="hide-compact text-[8px] font-bold tracking-wider text-neutral-400 sm:text-[10px]">
              PTS
            </span>
          </div>

          <div className="hide-narrow flex items-baseline gap-1 px-1.5 sm:gap-1.5 sm:px-3">
            <span className="font-mono-race text-xs font-extrabold text-white sm:text-lg">
              {hud.wpm}
            </span>
            <span className="text-[8px] font-bold tracking-wider text-neutral-400 sm:text-[10px]">
              WPM
            </span>
          </div>

          <div className="hidden items-baseline gap-1.5 px-3 sm:flex">
            <span className="font-mono-race text-base font-bold text-neutral-200">
              {hud.accuracy}%
            </span>
            <span className="text-[10px] font-bold tracking-wider text-neutral-400">ACC</span>
          </div>

          {hud.ghostDeltaMeters !== null && (
            <div className="hidden items-baseline gap-1 px-2.5 md:flex">
              <span
                className={`font-mono-race text-xs font-extrabold ${
                  hud.ghostDeltaMeters >= 0 ? "text-white" : "text-neutral-400"
                }`}
              >
                {hud.ghostDeltaMeters >= 0 ? `+${hud.ghostDeltaMeters}m` : `${hud.ghostDeltaMeters}m`}
              </span>
              <span className="text-[9px] font-bold tracking-wider text-neutral-500">PB</span>
            </div>
          )}
        </div>

        {/* Right: one action. Keyboard toggle only where a pad exists, pause always. */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          {touchDevice && (
            <button
              type="button"
              onClick={onToggleKeyboard}
              aria-label={showTouchKeyboard ? "Hide touch keyboard" : "Show touch keyboard"}
              title="Toggle on-screen keyboard"
              className={`tap-icon-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border shadow-md backdrop-blur-md transition active:scale-95 sm:h-9 sm:w-9 ${
                showTouchKeyboard
                  ? "border-white/70 bg-white/10 text-white"
                  : "border-white/20 bg-black/82 text-white/60 hover:border-white/60 hover:text-white"
              }`}
            >
              <Keyboard className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause race"
            title="Pause (Esc)"
            className="tap-icon-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-black/82 text-white shadow-md backdrop-blur-md transition hover:border-white hover:bg-white hover:text-black active:scale-95 sm:h-9 sm:w-9"
          >
            <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* Ultra-slim Live Track Progress Mini-Map (GP) or Time Drain Bar (Blitz) */}
      <div className="mx-auto w-full max-w-xs sm:max-w-md lg:max-w-lg">
        {hud.mode === "gp" ? (
          <div className="flex items-center gap-2 rounded-full border border-white/18 bg-black/80 px-2.5 py-1 backdrop-blur-md">
            <span className="font-mono-race hide-compact text-[8px] font-bold text-neutral-400 sm:text-[9px]">
              START
            </span>
            <div
              role="progressbar"
              aria-label="Race tracker"
              aria-valuemin={0}
              aria-valuemax={hud.targetDistance}
              aria-valuenow={hud.distanceMeters}
              aria-valuetext={`${hud.distanceMeters} of ${hud.targetDistance} metres, place ${hud.placement} of ${hud.standings.length}`}
              className="relative h-1.5 flex-1 rounded-full bg-white/15 sm:h-2"
            >
              {/* Player progress fill */}
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-white/65 transition-[width] duration-100"
                style={{ width: `${playerPct}%` }}
              />
              {/* 4 Live Racer Dots — clamped inside the track, rivals tinted with their livery */}
              {trackerDots.map(({ racer, pct, left, offset }) => (
                <span
                  key={racer.id}
                  title={`${racer.name} · ${Math.round(pct)}%`}
                  style={{
                    left,
                    transform: `translate(-50%, calc(-50% + ${offset}px))`,
                    backgroundColor: racer.isPlayer ? "#ffffff" : racer.color,
                  }}
                  className={`absolute top-1/2 rounded-full transition-[left] duration-100 ${
                    racer.isPlayer
                      ? "z-10 h-3 w-3 bg-white ring-2 ring-black shadow-[0_0_8px_rgba(255,255,255,0.95)]"
                      : "h-2 w-2 ring-1 ring-white/65"
                  }`}
                />
              ))}
            </div>
            <Flag className="hide-compact h-3 w-3 shrink-0 text-white" />
          </div>
        ) : (
          <div className="h-1.5 w-full overflow-hidden rounded-full border border-white/15 bg-black/80 backdrop-blur-sm">
            <div
              className={`h-full rounded-full transition-[width] duration-100 ${
                lowTime ? "bg-white" : "bg-gradient-to-r from-neutral-400 to-white"
              }`}
              style={{ width: `${timePct}%` }}
            />
          </div>
        )}
      </div>
    </header>
  );
}
