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
      className={`typing-cockpit relative z-20 shrink-0 select-none border-t transition-colors duration-200 ${
        hud.nitroActive
          ? "border-white bg-[#0A0A0A] shadow-[0_-8px_32px_rgba(255,255,255,0.16)]"
          : nitroReady
            ? "border-white/75 bg-[#080808] shadow-[0_-8px_28px_rgba(255,255,255,0.12)]"
            : "border-white/15 bg-black"
      } ${compactForTouch ? "px-2 pt-1.5 pb-1.5 sm:px-3" : "px-3 py-3 sm:px-6 sm:py-5"}`}
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-1.5 sm:gap-3 xl:max-w-5xl">
        {/* Micro status chips bar */}
        <div className="flex h-6 items-center justify-between gap-2 text-[11px]">
          {/* Combo Multiplier Pill */}
          <div className="flex items-center gap-2">
            <div
              key={`combo-${hud.comboSeq}`}
              className={`font-display animate-combo-pop inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold italic leading-none ${
                hud.multiplier >= 5
                  ? "border-white bg-white text-black"
                  : hud.multiplier >= 3
                    ? "border-white/70 bg-white/18 text-white"
                    : hud.multiplier >= 2
                      ? "border-white/40 bg-white/10 text-neutral-100"
                      : "border-white/15 bg-white/5 text-neutral-400"
              }`}
            >
              <span>×{hud.multiplier}</span>
              {hud.streak >= 3 && (
                <span className="font-mono-race text-[10px] not-italic opacity-80">
                  {hud.streak}
                </span>
              )}
            </div>
            {/* Slim progress bar toward next multiplier */}
            <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-white/12 sm:block">
              <div
                className="h-full rounded-full bg-white transition-[width] duration-150"
                style={{ width: `${Math.round(hud.multiplierProgress * 100)}%` }}
              />
            </div>
          </div>

          {/* Center Dynamic Modifiers */}
          <div className="flex items-center justify-center gap-1.5">
            {isCountingDown && (
              <span className="font-display rounded-full border border-white/35 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-white uppercase">
                GET READY
              </span>
            )}
            {!isCountingDown && activeWord.isTurbo && (
              <span className="font-display inline-flex items-center gap-1 rounded-full border border-white bg-white px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-black uppercase">
                <Sparkles className="h-3 w-3" />
                TURBO ×2{hud.mode === "blitz" ? " · +1.5s" : ""}
              </span>
            )}
            {!isCountingDown && hud.drafting && (
              <span className="font-display inline-flex items-center gap-1 rounded-full border border-white/65 bg-white/14 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase shadow-[0_0_12px_rgba(255,255,255,0.18)]">
                <Wind className="h-3 w-3 text-white" />
                {hud.draftTargetName ? `SLIPSTREAM · ${hud.draftTargetName}` : "DRAFT"}
              </span>
            )}
          </div>

          {/* Live Speed Readout / Accuracy on compact screens */}
          <div className="font-mono-race flex items-center gap-2.5 text-[11px] font-bold text-neutral-400">
            <span className="hidden text-[10px] text-neutral-500 md:inline">
              PACE {tierPace}
            </span>
            <span className="hidden text-white/20 md:inline" aria-hidden>·</span>
            <span className="sm:hidden">{hud.accuracy}%</span>
            <span className={hud.nitroActive ? "text-white" : "text-neutral-200"}>
              {hud.speedKmh} <span className="text-[9px] text-neutral-500">KM/H</span>
            </span>
          </div>
        </div>

        {/* Centered Conveyor Word Strip */}
        <div
          className={`relative flex items-center justify-center overflow-hidden rounded-2xl border transition-colors duration-100 ${
            typoFlash
              ? "border-white bg-white/22 shadow-[0_0_24px_rgba(255,255,255,0.35)]"
              : hud.nitroActive
                ? "border-white/75 bg-[#0D0D0D]"
                : activeWord.isTurbo
                  ? "border-white/55 bg-gradient-to-b from-[#1A1A1A] to-[#0A0A0A]"
                  : "border-white/18 bg-[#070707]"
          } ${compactForTouch ? "h-[52px] px-2 sm:h-[58px] sm:px-3" : "h-[68px] px-4 sm:h-[82px] sm:px-5"}`}
        >
          {/* Left ghost column: recently cleared word zooming left */}
          <div className="pointer-events-none flex flex-1 items-center justify-end overflow-hidden pr-2 sm:pr-6">
            {lastCompleted && (
              <span
                key={`done-${lastCompleted.id}`}
                className={`font-mono-race animate-word-exit whitespace-nowrap font-bold tracking-wide ${
                  compactForTouch ? "text-sm sm:text-base" : "text-base sm:text-2xl"
                } ${
                  lastCompleted.isTurbo
                    ? "text-white"
                    : lastCompleted.perfect
                      ? "text-neutral-200"
                      : "text-neutral-500"
                }`}
              >
                {lastCompleted.text}
              </span>
            )}
          </div>

          {/* Center Hero Active Word */}
          <div
            key={`shake-${hud.typoSeq}`}
            className={`shrink-0 ${hud.typoSeq > 0 ? "animate-typo-shake" : ""}`}
          >
            <div
              key={`word-${activeWord.id}`}
              className={`font-mono-race animate-word-enter flex items-center whitespace-nowrap rounded-xl px-2 py-1 font-extrabold tracking-[0.04em] ${
                compactForTouch
                  ? "text-[clamp(1.25rem,5.5vw,1.8rem)] leading-none"
                  : "text-[clamp(1.5rem,4.5vw,2.45rem)] leading-none"
              }`}
            >
              {activeWord.text.split("").map((ch, idx) => {
                const isTyped = idx < charIndex;
                const isCurrent = idx === charIndex;
                return (
                  <span
                    key={idx}
                    className={`relative inline-flex items-center justify-center transition-colors duration-75 ${
                      isTyped
                        ? "text-neutral-500"
                        : isCurrent
                          ? isCountingDown
                            ? "text-white"
                            : typoFlash
                              ? "rounded-md bg-white px-[3px] text-black"
                              : "rounded-md bg-white/18 px-[3px] text-white"
                          : activeWord.isTurbo
                            ? "text-white"
                            : "text-neutral-100"
                    }`}
                  >
                    {ch}
                    {isCurrent && !isCountingDown && (
                      <span
                        className={`absolute inset-x-[1px] -bottom-[4px] h-[3px] rounded-full ${
                          typoFlash
                            ? "bg-black"
                            : "bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                        }`}
                      />
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Right look-ahead queue */}
          <div className="pointer-events-none flex flex-1 items-center justify-start gap-2.5 overflow-hidden pl-2 sm:gap-5 sm:pl-6">
            {queue.map((entry, idx) => (
              <span
                key={entry.id}
                className={`font-mono-race whitespace-nowrap font-bold tracking-wide transition-opacity ${
                  compactForTouch ? "text-sm sm:text-base" : "text-base sm:text-2xl"
                } ${
                  entry.isTurbo
                    ? idx === 0
                      ? "text-white/75 underline decoration-white/40 underline-offset-4"
                      : "text-white/40"
                    : idx === 0
                      ? "text-neutral-400"
                      : idx === 1
                        ? "text-neutral-600"
                        : "text-neutral-800"
                }`}
              >
                {entry.text}
              </span>
            ))}
          </div>

          {/* Subtle horizontal side fades */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#070707] to-transparent sm:w-20" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#070707] to-transparent sm:w-24" />
        </div>

        {/* Desktop Nitro Gauge Bar (touch layout moves Nitro into ergonomic thumb spacebar) */}
        {!compactForTouch && (
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onActivateNitro}
              disabled={!nitroReady}
              className={`group relative flex h-10 flex-1 items-center justify-between overflow-hidden rounded-xl border px-4 transition ${
                hud.nitroActive
                  ? "cursor-default border-white bg-white text-black shadow-[0_0_24px_rgba(255,255,255,0.3)]"
                  : nitroReady
                    ? "cursor-pointer border-white bg-white text-black shadow-[0_0_24px_rgba(255,255,255,0.28)] hover:bg-neutral-100 active:scale-[0.99]"
                    : "cursor-default border-white/18 bg-[#0A0A0A] text-white"
              }`}
            >
              {/* Liquid progress fill (charcoal + crisp white leading edge while charging, solid inverted when ready/active) */}
              {!nitroReady && !hud.nitroActive && (
                <div
                  className="absolute inset-y-0 left-0 border-r-2 border-white bg-gradient-to-r from-neutral-800 to-neutral-600 transition-[width] duration-100"
                  style={{ width: `${nitroFillPct}%` }}
                />
              )}
              {hud.nitroActive && (
                <div
                  className="absolute inset-y-0 left-0 bg-neutral-200 transition-[width] duration-100"
                  style={{ width: `${nitroFillPct}%` }}
                />
              )}

              {/* Subtle 25 / 50 / 75% gauge notches */}
              <div className="pointer-events-none absolute inset-0 flex justify-evenly">
                <span className="h-full w-px bg-white/10" />
                <span className="h-full w-px bg-white/10" />
                <span className="h-full w-px bg-white/10" />
              </div>

              {/* Animated specular gleam when full or firing */}
              {(nitroReady || hud.nitroActive) && (
                <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-black/15 to-transparent" />
              )}

              <span className="font-display relative z-10 flex items-center gap-2 text-xs font-bold tracking-[0.14em] uppercase">
                <Zap className={`h-4 w-4 ${nitroReady || hud.nitroActive ? "fill-black" : ""}`} />
                {hud.nitroActive
                  ? `OVERDRIVE ×2 · ${hud.nitroTimeLeft.toFixed(1)}s`
                  : nitroReady
                    ? "IGNITE NITRO!"
                    : "NITRO BOOST"}
              </span>

              <span className="font-mono-race relative z-10 text-xs font-bold">
                {hud.nitroActive ? (
                  "ACTIVE"
                ) : nitroReady ? (
                  <span className="rounded bg-black/12 px-2 py-0.5 text-[10px] tracking-wider">
                    SHIFT / ENTER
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
