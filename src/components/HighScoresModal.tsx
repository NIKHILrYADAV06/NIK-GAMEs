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
  street: "bg-white/6 text-neutral-300 border-white/20",
  gt: "bg-white/12 text-neutral-100 border-white/35",
  apex: "bg-white text-black border-white",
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
      role="dialog"
      aria-modal="true"
      aria-label="Local race records"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 px-2.5 py-3 backdrop-blur-md sm:px-4 sm:py-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-rise flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/25 bg-[#0A0A0A] shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="checkered-strip h-2 w-full shrink-0 opacity-90" />

        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold italic tracking-wider text-white leading-tight sm:text-xl">
                LOCAL RECORDS
              </h2>
              <p className="text-[11px] text-neutral-400">Saved on this device</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/[0.06] text-neutral-300 transition hover:bg-white hover:text-black"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode filter tabs + Difficulty class chips */}
        <div className="flex flex-col gap-2 px-4 pb-3 sm:px-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/12 bg-black p-1">
            <button
              type="button"
              onClick={() => setTab("gp")}
              className={`font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold tracking-wider uppercase transition ${
                tab === "gp"
                  ? "bg-white text-black"
                  : "text-neutral-400 hover:text-white"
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
                  ? "bg-white text-black"
                  : "text-neutral-400 hover:text-white"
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
                  ? "border-white bg-white text-black"
                  : "border-white/15 bg-black text-neutral-400 hover:text-white"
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
                    ? "border-white bg-white text-black"
                    : "border-white/15 bg-black text-neutral-400 hover:text-white"
                }`}
              >
                {DIFFICULTIES[id].label}
              </button>
            ))}
          </div>
        </div>

        {/* Table rows */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 sm:px-5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-neutral-500">
              No laps recorded for this filter yet. Hit the grid!
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-[1.5rem_1fr_4rem_2.6rem_4.4rem] items-center px-2 pb-1 text-[10px] font-bold tracking-wider text-neutral-500 uppercase sm:grid-cols-[1.8rem_1fr_4.6rem_3.2rem_3rem_5rem] sm:px-2.5">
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
                    className={`grid grid-cols-[1.5rem_1fr_4rem_2.6rem_4.4rem] items-center rounded-xl border px-2 py-2 transition sm:grid-cols-[1.8rem_1fr_4.6rem_3.2rem_3rem_5rem] sm:px-2.5 sm:py-2.5 ${
                      isHighlight
                        ? "border-white bg-white/15"
                        : !entry.isCpu
                          ? "border-white/20 bg-white/[0.06]"
                          : "border-white/10 bg-white/[0.02]"
                    }`}
                  >
                    <span className="font-display flex items-center text-sm font-bold italic">
                      {rank === 1 ? (
                        <Crown className="h-4 w-4 text-white" />
                      ) : (
                        <span className={rank <= 3 ? "text-neutral-200" : "text-neutral-500"}>
                          {rank}
                        </span>
                      )}
                    </span>

                    <div className="flex min-w-0 items-center gap-1.5 pr-1">
                      <span
                        className={`font-display truncate text-xs font-bold tracking-wide sm:text-sm ${
                          entry.isCpu ? "text-neutral-300" : "text-white"
                        }`}
                      >
                        {entry.name}
                      </span>
                      {entry.isCpu ? (
                        <span className="rounded bg-white/12 px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-neutral-400 sm:text-[9px]">
                          PRO
                        </span>
                      ) : isHighlight ? (
                        <span className="rounded bg-white px-1.5 py-0.5 text-[8px] font-extrabold tracking-wider text-black sm:text-[9px]">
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

                    <div className="font-mono-race text-right text-xs font-bold text-neutral-200">
                      {entry.wpm}
                    </div>

                    <div className="font-mono-race hidden text-right text-xs font-semibold text-neutral-400 sm:block">
                      {entry.accuracy}%
                    </div>

                    <div className="font-mono-race text-right text-xs font-extrabold text-white sm:text-sm">
                      {entry.score.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/15 bg-black px-4 py-3 sm:px-5">
          {hasPersonal ? (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                  className="cursor-pointer rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-black transition hover:bg-neutral-200"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="cursor-pointer rounded-lg px-2 py-1.5 text-xs text-neutral-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-neutral-400 transition hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset my scores
              </button>
            )
          ) : (
            <span className="text-[11px] text-neutral-500">Beat the PRO benchmarks</span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="font-display cursor-pointer rounded-xl bg-white px-4 py-1.5 text-xs font-bold tracking-wider text-black uppercase transition hover:bg-neutral-200"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
