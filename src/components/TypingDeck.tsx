import { useEffect, useState } from "react";
import { Sparkles, Wind, Zap } from "lucide-react";
import { DIFFICULTIES } from "../game/constants";
import type { HudSnapshot } from "../game/types";

interface TypingDeckProps {
  hud: HudSnapshot;
  compactForTouch: boolean;
  onActivateNitro: () => void;
}

export function TypingDeck({ hud, compactForTouch, onActivateNitro }: TypingDeckProps) {
  const { activeWord, charIndex, queue, lastCompleted } = hud;
  const [typoFlash, setTypoFlash] = useState(false);

  useEffect(() => {
    if (hud.typoSeq === 0) return;
    setTypoFlash(true);
    const id = window.setTimeout(() => setTypoFlash(false), 180);
    return () => window.clearTimeout(id);
  }, [hud.typoSeq]);

  const nitroReady = !hud.nitroActive && hud.nitro >= 100;
  const nitroFillPct = hud.nitroActive
    ? Math.max(0, Math.min(100, (hud.nitroTimeLeft / hud.nitroDuration) * 100))
    : Math.max(0, Math.min(100, hud.nitro));

  const isCountingDown = hud.phase === "countdown";
  const tierPace = DIFFICULTIES[hud.difficulty].targetWpmLabel;

  return (
    <section
      aria-label="Typing cockpit"
      className={`typing-cockpit relative z-20 shrink-0 select-none border-t-4 transition-colors duration-100 ${
        hud.nitroActive
          ? "border-[#38bdf8] bg-[#0e1526]"
          : nitroReady
            ? "border-[#fef08a] bg-[#18130a]"
            : "border-[#3a3258] bg-[#0e0b18]"
      } ${compactForTouch ? "px-2 pt-1.5 pb-1.5 sm:px-3" : "px-3 py-2.5 sm:px-6 sm:py-4"}`}
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-1.5 sm:gap-2.5 xl:max-w-5xl">
        {/* Arcade modifier chips */}
        <div className="flex h-6 items-center justify-between gap-2 text-[10px]">
          {/* Combo Multiplier Badge */}
          <div className="flex items-center gap-2">
            <div
              key={`combo-${hud.comboSeq}`}
              className={`font-display animate-combo-pop inline-flex items-center gap-1 border-2 px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                hud.multiplier >= 5
                  ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                  : hud.multiplier >= 3
                    ? "border-[#38bdf8] bg-[#102b40] text-[#7dd3fc]"
                    : hud.multiplier >= 2
                      ? "border-[#f8f4e6] bg-[#1d1831] text-[#f8f4e6]"
                      : "border-[#3a3258] bg-[#141122] text-[#a89fc4]"
              }`}
            >
              <span>x{hud.multiplier}</span>
              {hud.streak >= 3 && (
                <span className="font-mono-race text-[9px] opacity-90">
                  {hud.streak}
                </span>
              )}
            </div>
            {/* Segmented multiplier charge */}
            <div className="pixel-well hidden h-2.5 w-16 overflow-hidden p-0.5 sm:block">
              <div
                className="pixel-seg-bar h-full text-[#fef08a] transition-[width] duration-100"
                style={{ width: `${Math.round(hud.multiplierProgress * 100)}%` }}
              />
            </div>
          </div>

          {/* Center Dynamic Status */}
          <div className="flex items-center justify-center gap-1.5">
            {isCountingDown && (
              <span className="font-mono-race animate-pixel-blink border-2 border-[#fbbf24] bg-[#2a1f0b] px-2 py-0.5 text-[9px] font-bold text-[#fef08a] uppercase">
                GET READY
              </span>
            )}
            {!isCountingDown && activeWord.isTurbo && (
              <span className="font-mono-race inline-flex items-center gap-1 border-2 border-[#fef08a] bg-[#fbbf24] px-2 py-0.5 text-[9px] font-bold text-[#0b0914] uppercase">
                <Sparkles className="h-3 w-3" />
                TURBO x2{hud.mode === "blitz" ? " +1.5S" : ""}
              </span>
            )}
            {!isCountingDown && hud.drafting && (
              <span className="font-mono-race inline-flex items-center gap-1 border-2 border-[#34d399] bg-[#06291f] px-2 py-0.5 text-[9px] font-bold text-[#6ee7b7] uppercase">
                <Wind className="h-3 w-3" />
                {hud.draftTargetName ? `DRAFT ${hud.draftTargetName}` : "SLIPSTREAM"}
              </span>
            )}
          </div>

          {/* Speed Readout */}
          <div className="font-mono-race flex items-center gap-2 text-[10px] font-bold text-[#a89fc4]">
            <span className="hidden text-[9px] text-[#6c6487] md:inline">
              PACE {tierPace}
            </span>
            <span className="sm:hidden text-[#34d399]">{hud.accuracy}%</span>
            <span className={hud.nitroActive ? "text-[#7dd3fc]" : "text-[#fef08a]"}>
              {hud.speedKmh} <span className="text-[8px] text-[#a89fc4]">KM/H</span>
            </span>
          </div>
        </div>

        {/* Recessed Retro Terminal Word Strip */}
        <div
          className={`pixel-well relative flex items-center justify-center overflow-hidden border-2 ${
            typoFlash
              ? "border-[#ef4444] bg-[#2e0e14]"
              : hud.nitroActive
                ? "border-[#38bdf8] bg-[#0a1424]"
                : activeWord.isTurbo
                  ? "border-[#fbbf24] bg-[#1a1308]"
                  : "border-[#3a3258] bg-[#07060d]"
          } ${compactForTouch ? "h-[52px] px-2 sm:h-[58px] sm:px-3" : "h-[68px] px-4 sm:h-[82px] sm:px-5"}`}
        >
          {/* Cleared word echo zooming left */}
          <div className="pointer-events-none flex flex-1 items-center justify-end overflow-hidden pr-2 sm:pr-6">
            {lastCompleted && (
              <span
                key={`done-${lastCompleted.id}`}
                className={`font-mono-race animate-word-exit whitespace-nowrap font-bold tracking-[0.06em] uppercase ${
                  compactForTouch ? "text-xs sm:text-sm" : "text-sm sm:text-xl"
                } ${
                  lastCompleted.isTurbo
                    ? "text-[#fbbf24]"
                    : lastCompleted.perfect
                      ? "text-[#34d399]"
                      : "text-[#6c6487]"
                }`}
              >
                {lastCompleted.text}
              </span>
            )}
          </div>

          {/* Active Hero Word */}
          <div
            key={`shake-${hud.typoSeq}`}
            className={`shrink-0 ${hud.typoSeq > 0 ? "animate-typo-shake" : ""}`}
          >
            <div
              key={`word-${activeWord.id}`}
              className={`font-mono-race animate-word-enter flex items-center whitespace-nowrap px-2 py-1 font-bold tracking-[0.08em] ${
                compactForTouch
                  ? "text-[clamp(1.2rem,5.2vw,1.7rem)] leading-none"
                  : "text-[clamp(1.45rem,4.2vw,2.25rem)] leading-none"
              }`}
            >
              {activeWord.text.split("").map((ch, idx) => {
                const isTyped = idx < charIndex;
                const isCurrent = idx === charIndex;
                return (
                  <span
                    key={idx}
                    className={`relative inline-flex items-center justify-center ${
                      isTyped
                        ? "text-[#6c6487]"
                        : isCurrent
                          ? isCountingDown
                            ? "text-[#fef08a]"
                            : typoFlash
                              ? "bg-[#ef4444] px-[3px] text-[#fef9c3]"
                              : "bg-[#fbbf24] px-[3px] text-[#0b0914]"
                          : activeWord.isTurbo
                            ? "text-[#fef08a]"
                            : "text-[#f8f4e6]"
                    }`}
                  >
                    {ch}
                    {isCurrent && !isCountingDown && (
                      <span
                        className={`animate-pixel-blink absolute inset-x-0 -bottom-[4px] h-[3px] ${
                          typoFlash ? "bg-[#fef08a]" : "bg-[#fef08a]"
                        }`}
                      />
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Look-ahead word queue */}
          <div className="pointer-events-none flex flex-1 items-center justify-start gap-3 overflow-hidden pl-2 sm:gap-5 sm:pl-6">
            {queue.map((entry, idx) => (
              <span
                key={entry.id}
                className={`font-mono-race whitespace-nowrap font-bold tracking-[0.06em] ${
                  compactForTouch ? "text-xs sm:text-sm" : "text-sm sm:text-xl"
                } ${
                  entry.isTurbo
                    ? idx === 0
                      ? "text-[#fbbf24] underline decoration-[#fbbf24] underline-offset-4"
                      : "text-[#b45309]"
                    : idx === 0
                      ? "text-[#a89fc4]"
                      : idx === 1
                        ? "text-[#6c6487]"
                        : "text-[#3a3258]"
                }`}
              >
                {entry.text}
              </span>
            ))}
          </div>

          {/* Hard dark side fades */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#07060d] to-transparent sm:w-16" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#07060d] to-transparent sm:w-20" />
        </div>

        {/* Desktop Segmented Nitro Gauge */}
        {!compactForTouch && (
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onActivateNitro}
              disabled={!nitroReady}
              className={`group relative flex h-10 flex-1 items-center justify-between overflow-hidden px-4 ${
                hud.nitroActive
                  ? "pixel-btn-cyan cursor-default"
                  : nitroReady
                    ? "pixel-btn-gold cursor-pointer"
                    : "pixel-well cursor-default text-[#f8f4e6]"
              }`}
            >
              {!nitroReady && !hud.nitroActive && (
                <div
                  className="pixel-seg-bar absolute inset-y-0.5 left-0.5 text-[#38bdf8] opacity-85 transition-[width] duration-100"
                  style={{ width: `calc(${nitroFillPct}% - 4px)` }}
                />
              )}
              {hud.nitroActive && (
                <div
                  className="pixel-seg-bar absolute inset-y-0.5 left-0.5 text-[#fef9c3] opacity-55 transition-[width] duration-100"
                  style={{ width: `calc(${nitroFillPct}% - 4px)` }}
                />
              )}
              {(nitroReady || hud.nitroActive) && (
                <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-16 bg-white/25" />
              )}

              <span className="font-display relative z-10 flex items-center gap-2 text-[10px] font-bold tracking-[0.08em] uppercase sm:text-[11px]">
                <Zap className={`h-4 w-4 ${nitroReady || hud.nitroActive ? "fill-current" : "text-[#38bdf8]"}`} />
                {hud.nitroActive
                  ? `OVERDRIVE x2 * ${hud.nitroTimeLeft.toFixed(1)}S`
                  : nitroReady
                    ? "NITRO READY!"
                    : "NITRO GAUGE"}
              </span>

              <span className="font-mono-race relative z-10 text-[10px] font-bold">
                {hud.nitroActive ? (
                  "ACTIVE"
                ) : nitroReady ? (
                  <span className="border-2 border-[#0b0914] bg-[#0b0914] px-2 py-0.5 text-[9px] text-[#fef08a]">
                    SHIFT / ENT
                  </span>
                ) : (
                  `${Math.floor(hud.nitro)}%`
                )}
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
