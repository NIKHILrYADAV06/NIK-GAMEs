import { useState } from "react";
import { Crown, Flag, RotateCcw, Timer, Trophy, X } from "lucide-react";
import { DIFFICULTIES, DIFFICULTY_ORDER } from "../game/constants";
import type { DifficultyId, GameMode, HighScoreEntry } from "../game/types";

interface HighScoresModalProps {
  entries: HighScoreEntry[];
  initialMode: GameMode;
  highlightId?: string | null;
  onClear: () => void;
  onClose: () => void;
}

const TIER_BADGE: Record<string, string> = {
  street: "bg-teal-400/16 text-teal-200 border-teal-300/30",
  gt: "bg-amber-400/16 text-amber-200 border-amber-300/30",
  apex: "bg-rose-400/18 text-rose-200 border-rose-300/35",
};

export function HighScoresModal({
  entries,
  initialMode,
  highlightId,
  onClear,
  onClose,
}: HighScoresModalProps) {
  const [tab, setTab] = useState<GameMode>(initialMode);
  const [tierFilter, setTierFilter] = useState<"all" | DifficultyId>("all");
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = entries
    .filter((e) => e.mode === tab && (tierFilter === "all" || e.difficulty === tierFilter))
    .slice(0, 12);
  const hasPersonal = entries.some((e) => !e.isCpu);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090C14]/78 px-3 py-4 backdrop-blur-md sm:px-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-rise flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#141926]/98 shadow-[0_24px_64px_rgba(0,0,0,0.72)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="checkered-strip h-2 w-full shrink-0 opacity-90" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold italic tracking-wider text-[#FFF7E8] leading-tight">
                LOCAL RECORDS
              </h2>
              <p className="text-[11px] text-white/50">Saved on this device</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-white/75 transition hover:bg-white/[0.12] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode filter tabs + Difficulty class chips */}
        <div className="flex flex-col gap-2 px-5 pb-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#0D111A] p-1">
            <button
              type="button"
              onClick={() => setTab("gp")}
              className={`font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold tracking-wider uppercase transition ${
                tab === "gp"
                  ? "bg-[#FFF7E8] text-[#141822]"
                  : "text-white/60 hover:text-white"
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              Grand Prix
            </button>
            <button
              type="button"
              onClick={() => setTab("blitz")}
              className={`font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold tracking-wider uppercase transition ${
                tab === "blitz"
                  ? "bg-[#FFF7E8] text-[#141822]"
                  : "text-white/60 hover:text-white"
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              Blitz 60s
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTierFilter("all")}
              className={`font-display flex-1 cursor-pointer rounded-lg border py-1 text-[10px] font-bold tracking-wider uppercase transition ${
                tierFilter === "all"
                  ? "border-amber-300/60 bg-amber-400/18 text-amber-200"
                  : "border-white/10 bg-white/[0.03] text-white/55 hover:text-white/85"
              }`}
            >
              ALL
            </button>
            {DIFFICULTY_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setTierFilter(id)}
                className={`font-display flex-1 cursor-pointer rounded-lg border py-1 text-[10px] font-bold tracking-wider uppercase transition ${
                  tierFilter === id
                    ? "border-amber-300/60 bg-amber-400/18 text-amber-200"
                    : "border-white/10 bg-white/[0.03] text-white/55 hover:text-white/85"
                }`}
              >
                {DIFFICULTIES[id].label}
              </button>
            ))}
          </div>
        </div>

        {/* Table rows */}
        <div className="flex-1 overflow-y-auto px-5 pb-4">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-white/45">
              No laps recorded for this filter yet. Hit the grid!
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-[1.8rem_1fr_4.4rem_3.2rem_4.8rem] items-center px-2.5 pb-1 text-[10px] font-bold tracking-wider text-white/40 uppercase sm:grid-cols-[1.8rem_1fr_4.6rem_3.2rem_3rem_5rem]">
                <span>#</span>
                <span>Driver</span>
                <span className="text-center">Class</span>
                <span className="text-right">WPM</span>
                <span className="hidden text-right sm:block">ACC</span>
                <span className="text-right">Score</span>
              </div>

              {filtered.map((entry, idx) => {
                const isHighlight = entry.id === highlightId;
                const rank = idx + 1;
                return (
                  <div
                    key={entry.id}
                    className={`grid grid-cols-[1.8rem_1fr_4.4rem_3.2rem_4.8rem] items-center rounded-xl border px-2.5 py-2.5 transition sm:grid-cols-[1.8rem_1fr_4.6rem_3.2rem_3rem_5rem] ${
                      isHighlight
                        ? "border-amber-300/75 bg-amber-400/14"
                        : !entry.isCpu
                          ? "border-white/12 bg-white/[0.06]"
                          : "border-white/6 bg-white/[0.025]"
                    }`}
                  >
                    <span className="font-display flex items-center text-sm font-bold italic">
                      {rank === 1 ? (
                        <Crown className="h-4 w-4 text-amber-300" />
                      ) : (
                        <span className={rank <= 3 ? "text-amber-200/85" : "text-white/45"}>
                          {rank}
                        </span>
                      )}
                    </span>

                    <div className="flex min-w-0 items-center gap-1.5 pr-1">
                      <span
                        className={`font-display truncate text-sm font-bold tracking-wide ${
                          entry.isCpu ? "text-white/70" : "text-[#FFF7E8]"
                        }`}
                      >
                        {entry.name}
                      </span>
                      {entry.isCpu ? (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-white/50">
                          PRO
                        </span>
                      ) : isHighlight ? (
                        <span className="rounded bg-amber-300 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-slate-950">
                          NEW
                        </span>
                      ) : null}
                    </div>

                    <div className="flex justify-center">
                      <span
                        className={`font-display rounded-md border px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase ${
                          TIER_BADGE[entry.difficulty] ?? TIER_BADGE.gt
                        }`}
                      >
                        {DIFFICULTIES[entry.difficulty].label}
                      </span>
                    </div>

                    <div className="font-mono-race text-right text-xs font-bold text-teal-300">
                      {entry.wpm}
                    </div>

                    <div className="font-mono-race hidden text-right text-xs font-semibold text-white/65 sm:block">
                      {entry.accuracy}%
                    </div>

                    <div className="font-mono-race text-right text-sm font-extrabold text-[#FFF7E8]">
                      {entry.score.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#0F131E] px-5 py-3">
          {hasPersonal ? (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                  className="cursor-pointer rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-400"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="cursor-pointer rounded-lg px-2 py-1.5 text-xs text-white/60 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-white/45 transition hover:text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset my scores
              </button>
            )
          ) : (
            <span className="text-[11px] text-white/35">Beat the PRO benchmarks</span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="font-display cursor-pointer rounded-xl bg-white/10 px-4 py-1.5 text-xs font-bold tracking-wider text-white uppercase transition hover:bg-white/18"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
