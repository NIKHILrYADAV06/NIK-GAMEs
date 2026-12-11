import { Flag, Keyboard, Pause, Volume2, VolumeX } from "lucide-react";
import { BLITZ_DURATION_SECONDS } from "../game/constants";
import type { HudSnapshot } from "../game/types";

interface HudBarProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchKeyboard: boolean;
  onToggleMute: () => void;
  onToggleKeyboard: () => void;
  onPause: () => void;
}

const ORDINALS = ["1ST", "2ND", "3RD", "4TH"] as const;

const RANK_STYLE: Record<number, string> = {
  1: "from-amber-300 to-amber-500 text-slate-950 shadow-amber-400/35",
  2: "from-slate-100 to-slate-300 text-slate-950 shadow-slate-200/25",
  3: "from-orange-300 to-orange-500 text-slate-950 shadow-orange-400/25",
  4: "from-slate-600 to-slate-700 text-slate-100 shadow-black/25",
};

export function HudBar({
  hud,
  muted,
  showTouchKeyboard,
  onToggleMute,
  onToggleKeyboard,
  onPause,
}: HudBarProps) {
  const lowTime = hud.mode === "blitz" && hud.timeRemaining <= 10 && hud.phase === "racing";
  const timePct = Math.max(0, Math.min(100, (hud.timeRemaining / BLITZ_DURATION_SECONDS) * 100));

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-1.5 px-2.5 pt-safe sm:px-4">
      <div className="flex items-center justify-between gap-2">
        {/* Left: Race Position (GP) or Remaining Clock (Blitz) */}
        <div className="pointer-events-auto flex items-center gap-2">
          {hud.mode === "gp" ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#121621]/82 px-2.5 py-1.5 shadow-md backdrop-blur-md">
              <span
                className={`font-display rounded-md bg-gradient-to-b px-2 py-0.5 text-sm font-bold italic leading-none shadow-sm sm:text-base ${
                  RANK_STYLE[hud.placement] ?? RANK_STYLE[4]
                }`}
              >
                {ORDINALS[hud.placement - 1] ?? `${hud.placement}TH`}
              </span>
              <span className="font-mono-race hidden text-xs font-semibold text-white/65 sm:inline">
                {hud.distanceMeters}/{hud.targetDistance}m
              </span>
            </div>
          ) : (
            <div
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 shadow-md backdrop-blur-md transition-colors ${
                lowTime
                  ? "animate-pulse border-rose-400/80 bg-rose-950/85 text-rose-200"
                  : "border-white/15 bg-[#121621]/82 text-amber-300"
              }`}
            >
              <span className="text-[10px] font-bold tracking-wider text-white/55">TIME</span>
              <span className="font-mono-race text-sm font-extrabold sm:text-base">
                {hud.timeRemaining.toFixed(1)}s
              </span>
            </div>
          )}
        </div>

        {/* Center: Primary Score & Speed Telemetry */}
        <div className="pointer-events-none flex items-center divide-x divide-white/12 rounded-xl border border-white/15 bg-[#121621]/82 px-1.5 py-1 shadow-md backdrop-blur-md sm:px-2 sm:py-1.5">
          <div className="flex items-baseline gap-1 px-2 sm:gap-1.5 sm:px-3">
            <span className="font-mono-race text-sm font-extrabold text-[#FFF7E8] sm:text-lg">
              {hud.score.toLocaleString()}
            </span>
            <span className="text-[9px] font-bold tracking-wider text-amber-300/85 sm:text-[10px]">
              PTS
            </span>
          </div>

          <div className="flex items-baseline gap-1 px-2 sm:gap-1.5 sm:px-3">
            <span className="font-mono-race text-sm font-extrabold text-teal-300 sm:text-lg">
              {hud.wpm}
            </span>
            <span className="text-[9px] font-bold tracking-wider text-white/55 sm:text-[10px]">
              WPM
            </span>
          </div>

          <div className="hidden items-baseline gap-1.5 px-3 sm:flex">
            <span className="font-mono-race text-base font-bold text-white/90">
              {hud.accuracy}%
            </span>
            <span className="text-[10px] font-bold tracking-wider text-white/50">ACC</span>
          </div>
        </div>

        {/* Right: Compact Action Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleKeyboard}
            aria-label={showTouchKeyboard ? "Hide touch keyboard" : "Show touch keyboard"}
            title="Toggle on-screen keyboard"
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border shadow-md backdrop-blur-md transition active:scale-95 ${
              showTouchKeyboard
                ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                : "border-white/15 bg-[#121621]/82 text-white/80 hover:border-white/30 hover:text-white"
            }`}
          >
            <Keyboard className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            title={muted ? "Unmute sound" : "Mute sound"}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#121621]/82 text-white/80 shadow-md backdrop-blur-md transition hover:border-white/30 hover:text-white active:scale-95"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause race"
            title="Pause (Esc)"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#121621]/82 text-white/90 shadow-md backdrop-blur-md transition hover:border-amber-300/50 hover:text-amber-200 active:scale-95"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Ultra-slim Live Track Progress Mini-Map (GP) or Time Drain Bar (Blitz) */}
      <div className="mx-auto w-full max-w-md">
        {hud.mode === "gp" ? (
          <div className="flex items-center gap-2 rounded-full border border-white/12 bg-[#101420]/75 px-2.5 py-1 backdrop-blur-md">
            <span className="font-mono-race text-[9px] font-bold text-white/45">START</span>
            <div className="relative h-2 flex-1 rounded-full bg-white/10">
              {/* Player progress fill */}
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#FF4D2D]/60 to-[#FFBE0B]/70 transition-[width] duration-100"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.distanceMeters / hud.targetDistance) * 100))}%`,
                }}
              />
              {/* 4 Live Racer Dots (rivals behind, player on top) */}
              {hud.standings
                .slice()
                .sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer))
                .map((racer) => {
                  const pct = Math.max(
                    0,
                    Math.min(100, (racer.distanceMeters / hud.targetDistance) * 100)
                  );
                  return (
                    <span
                      key={racer.id}
                      title={racer.name}
                      style={{ left: `${pct}%`, backgroundColor: racer.color }}
                      className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-100 ${
                        racer.isPlayer
                          ? "z-10 h-3 w-3 ring-2 ring-[#FFF7E8] shadow-[0_0_8px_rgba(255,120,71,0.9)]"
                          : "h-2 w-2 opacity-90 ring-1 ring-black/60"
                      }`}
                    />
                  );
                })}
            </div>
            <Flag className="h-3 w-3 text-amber-300/90" />
          </div>
        ) : (
          <div className="h-1.5 w-full overflow-hidden rounded-full border border-white/10 bg-[#101420]/75 backdrop-blur-sm">
            <div
              className={`h-full rounded-full transition-[width] duration-100 ${
                lowTime
                  ? "bg-gradient-to-r from-rose-500 to-orange-400"
                  : "bg-gradient-to-r from-amber-400 to-teal-300"
              }`}
              style={{ width: `${timePct}%` }}
            />
          </div>
        )}
      </div>
    </header>
  );
}
