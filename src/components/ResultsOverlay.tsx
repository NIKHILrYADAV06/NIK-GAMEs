import { Crown, Home, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DIFFICULTIES } from "../game/constants";
import type { HudSnapshot } from "../game/types";

interface ResultsOverlayProps {
  hud: HudSnapshot;
  isNewRecord: boolean;
  driverName: string;
  onDriverNameChange: (name: string) => void;
  onRestart: () => void;
  onOpenScores: () => void;
  onMenu: () => void;
}

const PLACE_TITLES: Record<number, { text: string; tone: string }> = {
  1: { text: "1ST PLACE", tone: "from-amber-200 via-yellow-300 to-amber-500" },
  2: { text: "2ND PLACE", tone: "from-white via-slate-200 to-slate-400" },
  3: { text: "3RD PLACE", tone: "from-orange-200 via-orange-300 to-amber-600" },
  4: { text: "4TH PLACE", tone: "from-slate-200 via-slate-300 to-slate-500" },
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
      ? { text: "RUN COMPLETE", tone: "from-amber-200 via-orange-300 to-rose-400" }
      : PLACE_TITLES[hud.placement] ?? PLACE_TITLES[4];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090C14]/70 px-3 py-3 backdrop-blur-sm sm:px-4">
      <div className="animate-modal-rise flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/16 bg-[#141926]/95 shadow-[0_26px_70px_rgba(0,0,0,0.7)]">
        <div className="checkered-strip h-2.5 w-full shrink-0" />

        <div className="overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          {/* Header crest */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-1 flex items-center gap-2">
              <span className="font-display rounded-md border border-white/14 bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold tracking-[0.18em] text-white/70 uppercase">
                {hud.mode === "gp" ? `GP · ${tierLabel}` : `BLITZ · ${tierLabel}`}
              </span>
              {isNewRecord && (
                <span className="font-display inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-300 to-orange-400 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-950 uppercase shadow-sm shadow-amber-400/40">
                  <Sparkles className="h-3 w-3" />
                  NEW RECORD
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {hud.mode === "gp" && hud.placement === 1 && (
                <Crown className="h-7 w-7 text-amber-300 drop-shadow-[0_2px_10px_rgba(252,211,77,0.55)]" />
              )}
              <h2
                className={`font-display bg-gradient-to-b bg-clip-text pr-1 text-4xl font-bold italic tracking-wide text-transparent sm:text-[2.6rem] ${heading.tone}`}
              >
                {heading.text}
              </h2>
            </div>

            {/* Hero Score */}
            <div className="mt-2 flex flex-col items-center">
              <span className="font-mono-race text-3xl font-extrabold tracking-tight text-[#FFF7E8] sm:text-4xl">
                {hud.score.toLocaleString()}
                <span className="ml-1.5 text-sm font-bold text-amber-300">PTS</span>
              </span>
              {(hud.finishBonus > 0 || hud.accuracyBonus > 0) && (
                <span className="font-mono-race mt-0.5 text-[11px] text-white/50">
                  +{hud.finishBonus.toLocaleString()}{" "}
                  {hud.mode === "gp" ? "podium" : "words"} · +
                  {hud.accuracyBonus.toLocaleString()} acc
                </span>
              )}
            </div>
          </div>

          {/* 4-tile crisp telemetry summary */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            <StatTile label="WPM" value={`${hud.wpm}`} accent="text-teal-300" />
            <StatTile label="ACC" value={`${hud.accuracy}%`} accent="text-[#FFF7E8]" />
            <StatTile label="STREAK" value={`${hud.maxStreak}`} accent="text-amber-300" />
            {hud.mode === "gp" ? (
              <StatTile
                label="TIME"
                value={`${hud.elapsedTime.toFixed(1)}s`}
                accent="text-orange-300"
              />
            ) : (
              <StatTile
                label="DIST"
                value={`${hud.distanceMeters}m`}
                accent="text-sky-300"
              />
            )}
          </div>

          {/* Compact GP 4-car photo finish table */}
          {hud.mode === "gp" && (
            <div className="mt-3.5 rounded-2xl border border-white/10 bg-[#0D111A]/85 p-2.5">
              <div className="flex flex-col gap-1">
                {hud.standings.map((row) => (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                      row.isPlayer
                        ? "bg-orange-500/18 font-bold text-[#FFF7E8] ring-1 ring-orange-400/45"
                        : "text-white/65"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-display w-5 text-center font-bold italic ${
                          row.placement === 1
                            ? "text-amber-300"
                            : row.placement === 2
                              ? "text-slate-200"
                              : row.placement === 3
                                ? "text-orange-300"
                                : "opacity-65"
                        }`}
                      >
                        P{row.placement}
                      </span>
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: row.color }}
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
          <div className="font-mono-race mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border border-white/10 bg-[#0D111A]/85 px-3 py-2 text-[11px] text-white/70">
            <span>
              <strong className="text-[#FFF7E8]">{hud.wordsCompleted}</strong> words
            </span>
            <span className="text-white/20">·</span>
            <span>
              <strong className="text-teal-300">{hud.overtakes}</strong> passes
            </span>
            <span className="text-white/20">·</span>
            <span>
              <strong className="text-amber-300">{hud.perfectWords}</strong> clean
            </span>
            <span className="text-white/20">·</span>
            <span>
              <strong className="text-sky-300">{hud.peakWpm}</strong> peak
            </span>
          </div>

          {/* Inline saved driver tag input */}
          <label className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#0D111A]/85 px-3 py-2">
            <span className="font-display text-[11px] font-bold tracking-[0.14em] text-white/55 uppercase">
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
              className="font-display w-32 bg-transparent text-right text-sm font-bold tracking-[0.16em] text-amber-200 uppercase outline-none placeholder:text-white/25"
            />
          </label>

          {/* Primary & secondary action triggers */}
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF4D2D] via-[#FF6A33] to-[#FFAE2B] py-3.5 text-lg font-bold italic tracking-[0.12em] text-slate-950 uppercase shadow-[0_10px_28px_rgba(255,84,45,0.4)] transition hover:brightness-108 active:scale-[0.98]"
            >
              <RotateCcw className="h-5 w-5 stroke-[2.5]" />
              RACE AGAIN
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenScores}
                className="font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/14 bg-white/[0.06] py-2.5 text-xs font-bold tracking-wider text-amber-200 uppercase transition hover:bg-white/[0.12] active:scale-[0.98]"
              >
                <Trophy className="h-3.5 w-3.5" />
                Records
              </button>
              <button
                type="button"
                onClick={onMenu}
                className="font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/14 bg-white/[0.06] py-2.5 text-xs font-bold tracking-wider text-white/80 uppercase transition hover:bg-white/[0.12] hover:text-white active:scale-[0.98]"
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
    <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#0D111A]/85 px-1.5 py-2.5">
      <span className={`font-mono-race text-base font-extrabold leading-tight sm:text-lg ${accent}`}>
        {value}
      </span>
      <span className="mt-0.5 text-[9px] font-bold tracking-widest text-white/45 uppercase">
        {label}
      </span>
    </div>
  );
}
