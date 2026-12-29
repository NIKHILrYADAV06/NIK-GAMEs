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
  1: "bg-[#fbbf24] text-[#0b0914] border-[#fef08a]",
  2: "bg-[#e2e8f0] text-[#0b0914] border-white",
  3: "bg-[#d97706] text-[#fef9c3] border-[#fbbf24]",
  4: "bg-[#26203d] text-[#a89fc4] border-[#6c6487]",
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

  const trackTarget = Math.max(1, hud.targetDistance);
  const clampPct = (value: number) =>
    Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  const playerPct = clampPct((hud.distanceMeters / trackTarget) * 100);

  const trackerDots = (() => {
    const list = [...hud.standings]
      .sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer))
      .map((racer) => ({ racer, pct: clampPct((racer.distanceMeters / trackTarget) * 100) }));
    const placed: number[] = [];
    const nudges = [0, -4, 4, 0];
    return list.map((dot) => {
      const crowded = placed.filter((p) => Math.abs(p - dot.pct) < 4).length;
      placed.push(dot.pct);
      const radius = dot.racer.isPlayer ? 6 : 4;
      return {
        ...dot,
        radius,
        offset: dot.racer.isPlayer ? 0 : nudges[Math.min(crowded, nudges.length - 1)],
        left: `clamp(${radius}px, ${dot.pct}%, calc(100% - ${radius}px))`,
      };
    });
  })();

  return (
    <header aria-label="Race telemetry" className="race-hud pointer-events-none edge-safe-hud pt-safe absolute inset-x-0 top-0 z-20 flex flex-col gap-1.5">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-1 sm:gap-2">
        {/* Left: Rank (GP) or Timer (Blitz) */}
        <div className="pointer-events-auto flex min-w-0 shrink items-center gap-1.5 overflow-hidden">
          {hud.mode === "gp" ? (
            <div className="pixel-panel-dim flex items-center gap-1.5 px-1.5 py-1 sm:px-2">
              <span
                className={`font-display border-2 px-1.5 py-0.5 text-[10px] font-bold leading-none sm:px-2 sm:text-xs ${
                  RANK_STYLE[hud.placement] ?? RANK_STYLE[4]
                }`}
              >
                {ORDINALS[hud.placement - 1] ?? `${hud.placement}TH`}
              </span>
              <span className="font-mono-race hidden text-[10px] font-bold text-[#f8f4e6] sm:inline">
                {hud.distanceMeters}/{hud.targetDistance}M
              </span>
            </div>
          ) : (
            <div
              className={`flex items-center gap-1.5 border-2 px-2 py-1 shadow-[3px_3px_0_#040308] sm:px-2.5 ${
                lowTime
                  ? "animate-pixel-blink border-[#fef08a] bg-[#ef4444] text-[#fef9c3]"
                  : "border-[#f8f4e6] bg-[#141122] text-[#f8f4e6]"
              }`}
            >
              <span className={`font-mono-race text-[9px] font-bold ${lowTime ? "text-[#fef08a]" : "text-[#a89fc4]"}`}>
                TIME
              </span>
              <span className="font-display text-xs font-bold sm:text-sm">
                {hud.timeRemaining.toFixed(1)}S
              </span>
            </div>
          )}
        </div>

        {/* Center: Arcade Telemetry Strip */}
        <div className="pixel-panel-dim pointer-events-none flex min-w-0 shrink items-center divide-x-2 divide-[#3a3258] overflow-hidden px-1 py-1 sm:px-1.5">
          <div className="flex items-baseline gap-1 px-1.5 sm:px-2.5">
            <span className="font-display text-[11px] font-bold text-[#fef08a] sm:text-xs">
              {hud.score.toLocaleString()}
            </span>
            <span className="hide-compact font-mono-race text-[8px] font-bold text-[#a89fc4]">
              PTS
            </span>
          </div>

          <div className="hide-narrow flex items-baseline gap-1 px-1.5 sm:px-2.5">
            <span className="font-display text-[11px] font-bold text-[#38bdf8] sm:text-xs">
              {hud.wpm}
            </span>
            <span className="font-mono-race text-[8px] font-bold text-[#a89fc4]">
              WPM
            </span>
          </div>

          <div className="hidden items-baseline gap-1 px-2.5 sm:flex">
            <span className="font-display text-xs font-bold text-[#34d399]">
              {hud.accuracy}%
            </span>
            <span className="font-mono-race text-[8px] font-bold text-[#a89fc4]">ACC</span>
          </div>

          {hud.ghostDeltaMeters !== null && (
            <div className="hidden items-baseline gap-1 px-2 md:flex">
              <span
                className={`font-mono-race text-[10px] font-bold ${
                  hud.ghostDeltaMeters >= 0 ? "text-[#34d399]" : "text-[#ef4444]"
                }`}
              >
                {hud.ghostDeltaMeters >= 0 ? `+${hud.ghostDeltaMeters}M` : `${hud.ghostDeltaMeters}M`}
              </span>
              <span className="font-mono-race text-[8px] text-[#6c6487]">PB</span>
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          {touchDevice && (
            <button
              type="button"
              onClick={onToggleKeyboard}
              aria-label={showTouchKeyboard ? "Hide touch keyboard" : "Show touch keyboard"}
              title="Toggle on-screen keyboard"
              className={`tap-icon-sm pixel-btn flex h-8 w-8 cursor-pointer items-center justify-center sm:h-9 sm:w-9 ${
                showTouchKeyboard
                  ? "border-[#fef08a] bg-[#2a2248] text-[#fef08a]"
                  : "text-[#a89fc4]"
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
            className="tap-icon-sm pixel-btn flex h-8 w-8 cursor-pointer items-center justify-center text-[#f8f4e6] sm:h-9 sm:w-9"
          >
            <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* Pixel Course Progress Bar (GP) or Time Drain Bar (Blitz) */}
      <div className="mx-auto w-full max-w-xs sm:max-w-md lg:max-w-lg">
        {hud.mode === "gp" ? (
          <div className="pixel-panel-dim flex items-center gap-2 px-2 py-1">
            <span className="font-mono-race hide-compact text-[8px] font-bold text-[#a89fc4]">
              ST
            </span>
            <div
              role="progressbar"
              aria-label="Race tracker"
              aria-valuemin={0}
              aria-valuemax={hud.targetDistance}
              aria-valuenow={hud.distanceMeters}
              aria-valuetext={`${hud.distanceMeters} of ${hud.targetDistance} metres, place ${hud.placement} of ${hud.standings.length}`}
              className="pixel-well relative h-2.5 flex-1 sm:h-3"
            >
              <div
                className="pixel-seg-bar absolute inset-y-0 left-0 text-[#fbbf24] opacity-65 transition-[width] duration-100"
                style={{ width: `${playerPct}%` }}
              />
              {trackerDots.map(({ racer, pct, left, offset }) => (
                <span
                  key={racer.id}
                  title={`${racer.name} · ${Math.round(pct)}%`}
                  style={{
                    left,
                    transform: `translate(-50%, calc(-50% + ${offset}px))`,
                    backgroundColor: racer.isPlayer ? "#fef08a" : racer.color,
                  }}
                  className={`absolute top-1/2 border border-[#0b0914] transition-[left] duration-100 ${
                    racer.isPlayer
                      ? "z-10 h-3.5 w-3.5 shadow-[0_0_0_1px_#0b0914]"
                      : "h-2.5 w-2.5"
                  }`}
                />
              ))}
            </div>
            <Flag className="hide-compact h-3 w-3 shrink-0 text-[#fef08a]" />
          </div>
        ) : (
          <div className="pixel-well h-3 w-full overflow-hidden p-0.5">
            <div
              className={`pixel-seg-bar h-full transition-[width] duration-100 ${
                lowTime ? "text-[#ef4444]" : "text-[#fbbf24]"
              }`}
              style={{ width: `${timePct}%` }}
            />
          </div>
        )}
      </div>
    </header>
  );
}
