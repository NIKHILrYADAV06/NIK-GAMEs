import { Coins, Crown, Home, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DIFFICULTIES } from "../game/constants";
import type { HudSnapshot } from "../game/types";

interface ResultsOverlayProps {
  hud: HudSnapshot;
  isNewRecord: boolean;
  coinsEarned?: number;
  /** 1v1 challenge result — headline becomes DUEL WON / DUEL LOST. */
  duel?: boolean;
  driverName: string;
  onDriverNameChange: (name: string) => void;
  onRestart: () => void;
  onOpenScores: () => void;
  onMenu: () => void;
}

const PLACE_TITLES: Record<number, { text: string; color: string; shadow: string }> = {
  1: { text: "1ST PLACE", color: "#fef08a", shadow: "0 3px 0 #b45309, 4px 6px 0 #040308" },
  2: { text: "2ND PLACE", color: "#e2e8f0", shadow: "0 3px 0 #64748b, 4px 6px 0 #040308" },
  3: { text: "3RD PLACE", color: "#fdba74", shadow: "0 3px 0 #c2410c, 4px 6px 0 #040308" },
  4: { text: "4TH PLACE", color: "#a89fc4", shadow: "0 3px 0 #3a3258, 4px 6px 0 #040308" },
};

export function ResultsOverlay({
  hud,
  isNewRecord,
  coinsEarned = 0,
  duel = false,
  driverName,
  onDriverNameChange,
  onRestart,
  onOpenScores,
  onMenu,
}: ResultsOverlayProps) {
  const tierLabel = DIFFICULTIES[hud.difficulty].label;
  const heading = duel
    ? hud.placement === 1
      ? { text: "DUEL WON!", color: "#fef08a", shadow: "0 3px 0 #b45309, 4px 6px 0 #040308" }
      : { text: "DUEL LOST", color: "#fda4af", shadow: "0 3px 0 #881337, 4px 6px 0 #040308" }
    : hud.mode === "blitz"
      ? { text: "RUN OVER", color: "#fef08a", shadow: "0 3px 0 #b45309, 4px 6px 0 #040308" }
      : PLACE_TITLES[hud.placement] ?? PLACE_TITLES[4];

  return (
    <div role="dialog" aria-modal="true" aria-label="Race results" className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0914]/84 px-3 py-3 sm:px-4">
      <div className="panel animate-modal-rise flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden">
        <div className="checkered-flag h-3 w-full shrink-0 border-b-2 border-[#f8f4e6]" />

        <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
              <span className="font-data border-2 border-[#3a3258] bg-[#1d1831] px-2 py-0.5 text-[11px] font-bold text-[#a89fc4] uppercase">
                {hud.mode === "gp" ? `GP * ${tierLabel}` : `BLITZ * ${tierLabel}`}
              </span>
              {duel && (
                <span className="font-data border-2 border-[#fbbf24] bg-[#2a1f0b] px-2 py-0.5 text-[11px] font-bold text-[#fef08a] uppercase">
                  1V1 DUEL
                </span>
              )}
              {isNewRecord && (
                <span className="font-data animate-soft-blink inline-flex items-center gap-1 border-2 border-[#fef08a] bg-[#fbbf24] px-2 py-0.5 text-[11px] font-bold text-[#0b0914] uppercase">
                  <Sparkles className="h-3 w-3" />
                  HI-SCORE!
                </span>
              )}
              {coinsEarned > 0 && (
                <span className="font-data inline-flex items-center gap-1 border-2 border-[#fbbf24] bg-[#2a1f0b] px-2 py-0.5 text-[11px] font-bold text-[#fef08a] uppercase">
                  <Coins className="h-3 w-3 text-[#fbbf24]" />
                  +{coinsEarned}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {hud.mode === "gp" && hud.placement === 1 && (
                <Crown className="h-6 w-6 text-[#fbbf24] sm:h-7 sm:w-7" />
              )}
              <h2
                className="font-display text-2xl font-bold tracking-[0.06em] sm:text-3xl"
                style={{ color: heading.color, textShadow: heading.shadow }}
              >
                {heading.text}
              </h2>
            </div>

            {/* Hero Score */}
            <div className="mt-2.5 flex flex-col items-center">
              <span className="font-display text-2xl font-bold text-[#fef08a] sm:text-3xl" style={{ textShadow: "2px 2px 0 #040308" }}>
                {hud.score.toLocaleString()}
                <span className="font-data ml-2 text-xs font-bold text-[#a89fc4]">PTS</span>
              </span>
              {(hud.finishBonus > 0 || hud.accuracyBonus > 0) && (
                <span className="font-data mt-1 text-[12px] text-[#a89fc4]">
                  +{hud.finishBonus.toLocaleString()}{" "}
                  {hud.mode === "gp" ? "PODIUM" : "WORDS"} * +
                  {hud.accuracyBonus.toLocaleString()} ACC
                </span>
              )}
            </div>
          </div>

          {/* 4-tile telemetry */}
          <div className="mt-4 grid grid-cols-4 gap-1.5 sm:gap-2">
            <StatTile label="WPM" value={`${hud.wpm}`} accent="text-[#38bdf8]" />
            <StatTile label="ACC" value={`${hud.accuracy}%`} accent="text-[#34d399]" />
            <StatTile label="STRK" value={`${hud.maxStreak}`} accent="text-[#fef08a]" />
            {hud.mode === "gp" ? (
              <StatTile label="TIME" value={`${hud.elapsedTime.toFixed(1)}S`} accent="text-[#f8f4e6]" />
            ) : (
              <StatTile label="DIST" value={`${hud.distanceMeters}M`} accent="text-[#f8f4e6]" />
            )}
          </div>

          {/* GP Photo Finish Standings */}
          {hud.mode === "gp" && (
            <div className="inset-panel mt-3.5 p-2">
              <div className="flex flex-col gap-1">
                {hud.standings.map((row) => (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between border-2 px-2.5 py-1.5 text-[12px] ${
                      row.isPlayer
                        ? "border-[#fef08a] bg-[#fbbf24] font-bold text-[#0b0914]"
                        : "border-transparent bg-[#141122] text-[#f8f4e6]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-display w-6 text-left text-[11px] font-bold ${
                          row.isPlayer ? "text-[#0b0914]" : row.placement === 1 ? "text-[#fef08a]" : "text-[#a89fc4]"
                        }`}
                      >
                        P{row.placement}
                      </span>
                      <span
                        className="h-2.5 w-2.5 border border-[#0b0914]"
                        style={{ backgroundColor: row.isPlayer ? "#0b0914" : row.color }}
                      />
                      <span className="font-data font-bold uppercase">
                        {row.isPlayer ? driverName || "YOU" : row.name}
                      </span>
                    </div>
                    <span className="font-data font-bold">
                      {row.finishTime !== null ? `${row.finishTime.toFixed(2)}S` : `${row.distanceMeters}M`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Breakdown line */}
          <div className="inset-panel font-data mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-3 py-2 text-[11px] text-[#a89fc4] uppercase">
            <span><strong className="text-[#f8f4e6]">{hud.wordsCompleted}</strong> WRD</span>
            <span className="text-[#3a3258]">*</span>
            <span><strong className="text-[#f8f4e6]">{hud.overtakes}</strong> PASS</span>
            <span className="text-[#3a3258]">*</span>
            <span><strong className="text-[#34d399]">{hud.perfectWords}</strong> CLN</span>
            <span className="text-[#3a3258]">*</span>
            <span><strong className="text-[#38bdf8]">{hud.peakWpm}</strong> MAX</span>
          </div>

          {/* Weak keys & PB ghost */}
          <div className="inset-panel mt-2.5 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="font-data font-bold text-[#6c6487] uppercase">KEYS</span>
              {hud.weakKeys.length === 0 ? (
                <span className="font-data font-bold text-[#34d399]">0 TYPOS!</span>
              ) : (
                <div className="flex items-center gap-1">
                  {hud.weakKeys.map((wk) => (
                    <span
                      key={wk.key}
                      className="font-data border border-[#ef4444] bg-[#2e0e14] px-1.5 py-0.5 font-bold text-[#fecaca]"
                    >
                      {wk.key}x{wk.count}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {hud.ghostDeltaMeters !== null && (
              <span className="font-data font-bold text-[#a89fc4]">
                PB:{" "}
                <strong className={hud.ghostDeltaMeters >= 0 ? "text-[#34d399]" : "text-[#ef4444]"}>
                  {hud.ghostDeltaMeters >= 0 ? `+${hud.ghostDeltaMeters}M` : `${hud.ghostDeltaMeters}M`}
                </strong>
              </span>
            )}
          </div>

          {/* Callsign */}
          <label className="inset-panel mt-3 flex items-center justify-between gap-3 px-3 py-2 focus-within:border-[#fef08a]">
            <span className="font-data text-[12px] font-bold text-[#a89fc4] uppercase">
              NAME
            </span>
            <input
              type="text"
              maxLength={8}
              value={driverName}
              onChange={(e) =>
                onDriverNameChange(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              placeholder="PLAYER 1"
              className="font-display w-36 bg-transparent text-right text-xs font-bold text-[#fef08a] uppercase outline-none placeholder:text-[#6c6487]"
            />
          </label>

          {/* Actions */}
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="btn-gold font-display flex w-full cursor-pointer items-center justify-center gap-2 py-3.5 text-xs font-bold tracking-[0.12em] uppercase"
            >
              <RotateCcw className="h-4 w-4" />
              RACE AGAIN
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenScores}
                className="btn font-data flex cursor-pointer items-center justify-center gap-1.5 py-2.5 text-[12px] font-bold uppercase"
              >
                <Trophy className="h-3.5 w-3.5 text-[#fbbf24]" />
                HI-SCORES
              </button>
              <button
                type="button"
                onClick={onMenu}
                className="btn font-data flex cursor-pointer items-center justify-center gap-1.5 py-2.5 text-[12px] font-bold uppercase"
              >
                <Home className="h-3.5 w-3.5" />
                MENU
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
    <div className="inset-panel flex flex-col items-center px-1 py-2 sm:py-2.5">
      <span className={`font-display text-xs font-bold leading-tight sm:text-sm ${accent}`}>
        {value}
      </span>
      <span className="font-data mt-1 text-[10px] font-bold text-[#6c6487] uppercase">
        {label}
      </span>
    </div>
  );
}
