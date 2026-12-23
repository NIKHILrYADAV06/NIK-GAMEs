import { Crown, Home, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DIFFICULTIES } from "../game/constants";
import type { HudSnapshot } from "../game/types";

interface ResultsOverlayProps {
  hud: HudSnapshot;
  isNewRecord: boolean;
  coinsEarned?: number;
  driverName: string;
  onDriverNameChange: (name: string) => void;
  onRestart: () => void;
  onOpenScores: () => void;
  onMenu: () => void;
}

const PLACE_TITLES: Record<number, { text: string; tone: string }> = {
  1: { text: "1ST PLACE", tone: "from-white via-neutral-100 to-neutral-300" },
  2: { text: "2ND PLACE", tone: "from-neutral-100 via-neutral-300 to-neutral-500" },
  3: { text: "3RD PLACE", tone: "from-neutral-200 via-neutral-400 to-neutral-600" },
  4: { text: "4TH PLACE", tone: "from-neutral-400 via-neutral-500 to-neutral-700" },
};

export function ResultsOverlay({
  hud,
  isNewRecord,
  driverName,
  onDriverNameChange,
  onRestart,
  onOpenScores,
  onMenu,
}: ResultsOverlayProps) {
  const tierLabel = DIFFICULTIES[hud.difficulty].label;
  const heading =
    hud.mode === "blitz"
      ? { text: "RUN COMPLETE", tone: "from-white via-neutral-200 to-neutral-400" }
      : PLACE_TITLES[hud.placement] ?? PLACE_TITLES[4];

  return (
    <div role="dialog" aria-modal="true" aria-label="Race results" className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 px-3 py-3 backdrop-blur-md sm:px-4">
      <div className="animate-modal-rise flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/25 bg-[#0A0A0A] shadow-[0_26px_70px_rgba(0,0,0,0.85)]">
        <div className="checkered-strip h-2.5 w-full shrink-0" />

        <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Header crest */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-1 flex items-center gap-2">
              <span className="font-display rounded-md border border-white/20 bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold tracking-[0.18em] text-neutral-300 uppercase">
                {hud.mode === "gp" ? `GP · ${tierLabel}` : `BLITZ · ${tierLabel}`}
              </span>
              {isNewRecord && (
                <span className="font-display inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-bold tracking-wider text-black uppercase shadow-sm">
                  <Sparkles className="h-3 w-3" />
                  NEW RECORD
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {hud.mode === "gp" && hud.placement === 1 && (
                <Crown className="h-6 w-6 text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)] sm:h-7 sm:w-7" />
              )}
              <h2
                className={`font-display bg-gradient-to-b bg-clip-text pr-1 text-3xl font-bold italic tracking-wide text-transparent sm:text-[2.6rem] ${heading.tone}`}
              >
                {heading.text}
              </h2>
            </div>

            {/* Hero Score */}
            <div className="mt-2 flex flex-col items-center">
              <span className="font-mono-race text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {hud.score.toLocaleString()}
                <span className="ml-1.5 text-sm font-bold text-neutral-400">PTS</span>
              </span>
              {(hud.finishBonus > 0 || hud.accuracyBonus > 0) && (
                <span className="font-mono-race mt-0.5 text-[11px] text-neutral-400">
                  +{hud.finishBonus.toLocaleString()}{" "}
                  {hud.mode === "gp" ? "podium" : "words"} · +
                  {hud.accuracyBonus.toLocaleString()} acc
                </span>
              )}
            </div>
          </div>

          {/* 4-tile crisp telemetry summary */}
          <div className="mt-4 grid grid-cols-4 gap-1.5 sm:gap-2">
            <StatTile label="WPM" value={`${hud.wpm}`} accent="text-white" />
            <StatTile label="ACC" value={`${hud.accuracy}%`} accent="text-neutral-200" />
            <StatTile label="STREAK" value={`${hud.maxStreak}`} accent="text-white" />
            {hud.mode === "gp" ? (
              <StatTile
                label="TIME"
                value={`${hud.elapsedTime.toFixed(1)}s`}
                accent="text-neutral-200"
              />
            ) : (
              <StatTile
                label="DIST"
                value={`${hud.distanceMeters}m`}
                accent="text-neutral-200"
              />
            )}
          </div>

          {/* Compact GP 4-car photo finish table */}
          {hud.mode === "gp" && (
            <div className="mt-3.5 rounded-2xl border border-white/15 bg-black p-2.5">
              <div className="flex flex-col gap-1">
                {hud.standings.map((row) => (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                      row.isPlayer
                        ? "bg-white font-bold text-black"
                        : "text-neutral-300"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-display w-5 text-center font-bold italic ${
                          row.isPlayer
                            ? "text-black"
                            : row.placement === 1
                              ? "text-white"
                              : "text-neutral-400"
                        }`}
                      >
                        P{row.placement}
                      </span>
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          row.isPlayer
                            ? "bg-black"
                            : "bg-neutral-500"
                        }`}
                      />
                      <span className="font-display tracking-wider">
                        {row.isPlayer ? driverName || "YOU" : row.name}
                      </span>
                    </div>
                    <span className="font-mono-race text-[11px] font-semibold">
                      {row.finishTime !== null ? `${row.finishTime.toFixed(2)}s` : `${row.distanceMeters}m`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Run breakdown telemetry chip line */}
          <div className="font-mono-race mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-xl border border-white/15 bg-black px-3 py-2 text-[11px] text-neutral-400 sm:gap-x-3">
            <span>
              <strong className="text-white">{hud.wordsCompleted}</strong> words
            </span>
            <span className="text-white/20">·</span>
            <span>
              <strong className="text-white">{hud.overtakes}</strong> passes
            </span>
            <span className="text-white/20">·</span>
            <span>
              <strong className="text-white">{hud.perfectWords}</strong> clean
            </span>
            <span className="text-white/20">·</span>
            <span>
              <strong className="text-white">{hud.peakWpm}</strong> peak
            </span>
          </div>

          {/* Weak-key diagnostics & PB Ghost comparison */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/12 bg-black/70 px-3 py-2 text-[10px]">
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold tracking-wider text-neutral-500 uppercase">
                KEYS
              </span>
              {hud.weakKeys.length === 0 ? (
                <span className="font-mono-race font-semibold text-white/85">
                  FLAWLESS · 0 TYPOS
                </span>
              ) : (
                <div className="flex items-center gap-1">
                  {hud.weakKeys.map((wk) => (
                    <span
                      key={wk.key}
                      className="font-mono-race rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-bold text-white"
                    >
                      {wk.key}×{wk.count}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {hud.ghostDeltaMeters !== null && (
              <span className="font-mono-race font-bold text-neutral-300">
                VS PB:{" "}
                <strong className="text-white">
                  {hud.ghostDeltaMeters >= 0
                    ? `+${hud.ghostDeltaMeters}m`
                    : `${hud.ghostDeltaMeters}m`}
                </strong>
              </span>
            )}
          </div>

          {/* Inline saved driver tag input */}
          <label className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/18 bg-black px-3 py-2 focus-within:border-white">
            <span className="font-display text-[11px] font-bold tracking-[0.14em] text-neutral-400 uppercase">
              CALLSIGN
            </span>
            <input
              type="text"
              maxLength={8}
              value={driverName}
              onChange={(e) =>
                onDriverNameChange(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
              placeholder="DRIVER"
              className="font-display w-32 bg-transparent text-right text-sm font-bold tracking-[0.16em] text-white uppercase outline-none placeholder:text-neutral-600"
            />
          </label>

          {/* Primary & secondary action triggers */}
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-lg font-bold italic tracking-[0.12em] text-black uppercase shadow-[0_10px_28px_rgba(255,255,255,0.2)] transition hover:bg-neutral-200 active:scale-[0.98]"
            >
              <RotateCcw className="h-5 w-5 stroke-[2.5]" />
              RACE AGAIN
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenScores}
                className="font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.06] py-2.5 text-xs font-bold tracking-wider text-white uppercase transition hover:bg-white/[0.14] active:scale-[0.98]"
              >
                <Trophy className="h-3.5 w-3.5" />
                Records
              </button>
              <button
                type="button"
                onClick={onMenu}
                className="font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.06] py-2.5 text-xs font-bold tracking-wider text-neutral-300 uppercase transition hover:bg-white/[0.14] hover:text-white active:scale-[0.98]"
              >
                <Home className="h-3.5 w-3.5" />
                Menu
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-white/15 bg-black px-1 py-2 sm:px-1.5 sm:py-2.5">
      <span className={`font-mono-race text-sm font-extrabold leading-tight sm:text-lg ${accent}`}>
        {value}
      </span>
      <span className="mt-0.5 text-[8px] font-bold tracking-widest text-neutral-500 uppercase sm:text-[9px]">
        {label}
      </span>
    </div>
  );
}
