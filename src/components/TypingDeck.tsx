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
      className={`relative z-20 shrink-0 select-none border-t transition-colors duration-200 ${
        hud.nitroActive
          ? "border-sky-400/75 bg-[#0E1826] shadow-[0_-8px_30px_rgba(56,189,248,0.22)]"
          : nitroReady
            ? "border-amber-400/70 bg-[#17161E] shadow-[0_-8px_28px_rgba(255,190,11,0.16)]"
            : "border-white/12 bg-[#121620]"
      } ${compactForTouch ? "px-2.5 pt-2 pb-2" : "px-4 py-4 sm:px-6 sm:py-5"}`}
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-2 sm:gap-3">
        {/* Micro status chips bar: Combo on left, Turbo/Draft status dead-center, Speed on right */}
        <div className="flex h-6 items-center justify-between gap-2 text-[11px]">
          {/* Combo Multiplier Pill */}
          <div className="flex items-center gap-2">
            <div
              key={`combo-${hud.comboSeq}`}
              className={`font-display animate-combo-pop inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold italic leading-none ${
                hud.multiplier >= 5
                  ? "border-amber-300/80 bg-amber-400/20 text-amber-200"
                  : hud.multiplier >= 3
                    ? "border-orange-400/70 bg-orange-500/20 text-orange-200"
                    : hud.multiplier >= 2
                      ? "border-teal-400/60 bg-teal-500/15 text-teal-200"
                      : "border-white/12 bg-white/5 text-white/60"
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
            <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-white/10 sm:block">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-400 to-amber-300 transition-[width] duration-150"
                style={{ width: `${Math.round(hud.multiplierProgress * 100)}%` }}
              />
            </div>
          </div>

          {/* Center Dynamic Modifiers */}
          <div className="flex items-center justify-center gap-1.5">
            {isCountingDown && (
              <span className="font-display rounded-full border border-amber-300/35 bg-amber-400/12 px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-amber-200 uppercase">
                GET READY
              </span>
            )}
            {!isCountingDown && activeWord.isTurbo && (
              <span className="font-display inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-gradient-to-r from-amber-500/25 to-orange-500/25 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                <Sparkles className="h-3 w-3 text-amber-300" />
                TURBO ×2{hud.mode === "blitz" ? " · +1.5s" : ""}
              </span>
            )}
            {!isCountingDown && hud.drafting && (
              <span className="font-display inline-flex items-center gap-1 rounded-full border border-teal-300/65 bg-teal-400/18 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-teal-200 uppercase shadow-[0_0_12px_rgba(45,212,191,0.22)]">
                <Wind className="h-3 w-3 text-teal-300" />
                {hud.draftTargetName ? `SLIPSTREAM · ${hud.draftTargetName}` : "DRAFT"}
              </span>
            )}
          </div>

          {/* Live Speed Readout / Accuracy on compact screens */}
          <div className="font-mono-race flex items-center gap-2 text-[11px] font-bold text-white/55">
            <span className="hidden text-[10px] text-white/35 md:inline">
              PACE {tierPace}
            </span>
            <span className="sm:hidden">{hud.accuracy}%</span>
            <span className={hud.nitroActive ? "text-sky-300" : "text-white/70"}>
              {hud.speedKmh} <span className="text-[9px] text-white/40">KM/H</span>
            </span>
          </div>
        </div>

        {/* Centered Conveyor Word Strip */}
        <div
          className={`relative flex items-center justify-center overflow-hidden rounded-2xl border transition-colors duration-100 ${
            typoFlash
              ? "border-rose-400/85 bg-[#2A1118]/95 shadow-[0_0_24px_rgba(244,63,94,0.3)]"
              : hud.nitroActive
                ? "border-sky-400/45 bg-[#0A111D]/90"
                : activeWord.isTurbo
                  ? "border-amber-400/55 bg-gradient-to-b from-[#231B12] to-[#171419]"
                  : "border-white/10 bg-[#0B0E15]/88"
          } ${compactForTouch ? "h-[58px] px-3" : "h-[74px] px-5 sm:h-[82px]"}`}
        >
          {/* Left ghost column: recently cleared word zooming left */}
          <div className="pointer-events-none flex flex-1 items-center justify-end overflow-hidden pr-3 sm:pr-6">
            {lastCompleted && (
              <span
                key={`done-${lastCompleted.id}`}
                className={`font-mono-race animate-word-exit whitespace-nowrap font-bold tracking-wide ${
                  compactForTouch ? "text-base" : "text-lg sm:text-2xl"
                } ${
                  lastCompleted.isTurbo
                    ? "text-amber-300"
                    : lastCompleted.perfect
                      ? "text-teal-300"
                      : "text-white/50"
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
              className={`font-mono-race animate-word-enter flex items-center whitespace-nowrap rounded-xl px-2.5 py-1 font-extrabold tracking-[0.04em] ${
                compactForTouch ? "text-[1.7rem] leading-none" : "text-3xl leading-none sm:text-[2.45rem]"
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
                        ? hud.nitroActive
                          ? "text-sky-300"
                          : activeWord.isTurbo
                            ? "text-amber-300"
                            : "text-teal-300"
                        : isCurrent
                          ? isCountingDown
                            ? "text-[#FFF7E8]"
                            : typoFlash
                              ? "rounded-md bg-rose-500/35 px-[2px] text-rose-100"
                              : "rounded-md bg-[#FF5733]/24 px-[2px] text-white"
                          : activeWord.isTurbo
                            ? "text-amber-100/90"
                            : "text-[#EAEFF8]/88"
                    }`}
                  >
                    {ch}
                    {isCurrent && !isCountingDown && (
                      <span
                        className={`absolute inset-x-[1px] -bottom-[4px] h-[3px] rounded-full ${
                          typoFlash
                            ? "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.95)]"
                            : hud.nitroActive
                              ? "bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.9)]"
                              : activeWord.isTurbo
                                ? "bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]"
                                : "bg-[#FF5733] shadow-[0_0_8px_rgba(255,87,51,0.9)]"
                        }`}
                      />
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Right look-ahead queue */}
          <div className="pointer-events-none flex flex-1 items-center justify-start gap-3 overflow-hidden pl-3 sm:gap-5 sm:pl-6">
            {queue.map((entry, idx) => (
              <span
                key={entry.id}
                className={`font-mono-race whitespace-nowrap font-bold tracking-wide transition-opacity ${
                  compactForTouch ? "text-base" : "text-lg sm:text-2xl"
                } ${
                  entry.isTurbo
                    ? idx === 0
                      ? "text-amber-300/72"
                      : "text-amber-300/38"
                    : idx === 0
                      ? "text-white/42"
                      : idx === 1
                        ? "text-white/22"
                        : "text-white/10"
                }`}
              >
                {entry.text}
              </span>
            ))}
          </div>

          {/* Subtle horizontal side fades */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#0B0E15] to-transparent sm:w-20" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#0B0E15] to-transparent sm:w-24" />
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
                  ? "cursor-default border-sky-300/80 bg-sky-950/60"
                  : nitroReady
                    ? "cursor-pointer border-amber-300 bg-amber-950/40 shadow-[0_0_24px_rgba(255,190,11,0.34)] hover:brightness-110 active:scale-[0.99]"
                    : "cursor-default border-white/10 bg-white/[0.04]"
              }`}
            >
              {/* Liquid progress fill */}
              <div
                className={`absolute inset-y-0 left-0 transition-[width] duration-100 ${
                  hud.nitroActive
                    ? "bg-gradient-to-r from-sky-500 via-cyan-400 to-sky-300"
                    : nitroReady
                      ? "bg-gradient-to-r from-[#FF4D2D] via-orange-500 to-amber-300"
                      : "bg-gradient-to-r from-[#FF4D2D]/85 to-amber-400/85"
                }`}
                style={{ width: `${nitroFillPct}%` }}
              />

              {/* Subtle 25 / 50 / 75% gauge notches */}
              <div className="pointer-events-none absolute inset-0 flex justify-evenly">
                <span className="h-full w-px bg-black/20" />
                <span className="h-full w-px bg-black/20" />
                <span className="h-full w-px bg-black/20" />
              </div>

              {/* Animated specular gleam when full or firing */}
              {(nitroReady || hud.nitroActive) && (
                <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
              )}

              <span className="font-display relative z-10 flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-white uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                <Zap className={`h-4 w-4 ${nitroReady || hud.nitroActive ? "fill-white" : ""}`} />
                {hud.nitroActive
                  ? `OVERDRIVE ×2 · ${hud.nitroTimeLeft.toFixed(1)}s`
                  : nitroReady
                    ? "IGNITE NITRO!"
                    : "NITRO BOOST"}
              </span>

              <span className="font-mono-race relative z-10 text-xs font-bold text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                {hud.nitroActive ? (
                  "ACTIVE"
                ) : nitroReady ? (
                  <span className="rounded bg-slate-950/55 px-2 py-0.5 text-[10px] tracking-wider">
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
