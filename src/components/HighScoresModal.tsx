import { useMemo, useState } from "react";
import { Car as CarIcon, Crown, Flag, RotateCcw, Timer, Trophy, X } from "lucide-react";
import { DIFFICULTIES, DIFFICULTY_ORDER } from "../game/constants";
import { DRIVE_TRACKS, TrackCurve, getTrackById } from "../drive/tracks";
import type { DifficultyId, DriveRecord, GameMode, HighScoreEntry } from "../game/types";
import { cn } from "../utils/cn";

type BoardTab = GameMode | "drive";

interface HighScoresModalProps {
  entries: HighScoreEntry[];
  initialMode: GameMode;
  initialTab?: BoardTab;
  driveRecords?: Record<string, DriveRecord>;
  driverName?: string;
  highlightId?: string | null;
  onClear: () => void;
  onClose: () => void;
}

function fmtRaceTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

const TIER_BADGE: Record<string, string> = {
  street: "bg-[#141122] text-[#a89fc4] border-[#3a3258]",
  gt: "bg-[#102b40] text-[#7dd3fc] border-[#38bdf8]",
  apex: "bg-[#fbbf24] text-[#0b0914] border-[#fef08a]",
};

export function HighScoresModal({
  entries,
  initialMode,
  initialTab,
  driveRecords,
  driverName,
  highlightId,
  onClear,
  onClose,
}: HighScoresModalProps) {
  const [tab, setTab] = useState<BoardTab>(initialTab ?? initialMode);
  const [tierFilter, setTierFilter] = useState<"all" | DifficultyId>("all");
  const [driveTrackId, setDriveTrackId] = useState(DRIVE_TRACKS[0].id);
  const [confirmClear, setConfirmClear] = useState(false);

  const typingTab: GameMode = tab === "drive" ? "gp" : tab;
  const filtered = entries
    .filter((e) => e.mode === typingTab && (tierFilter === "all" || e.difficulty === tierFilter))
    .slice(0, 12);
  const hasPersonal = entries.some((e) => !e.isCpu);

  const trackLengths = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of DRIVE_TRACKS) map.set(t.id, new TrackCurve(t).length);
    return map;
  }, []);

  const driveBoard = useMemo(() => {
    const def = getTrackById(driveTrackId);
    const total = (trackLengths.get(def.id) ?? 1000) * def.laps;
    const rows = def.legends.map((l) => ({
      name: l.name,
      time: total / l.avgSpeed,
      isCpu: true,
      races: 0,
      wins: 0,
    }));
    const rec = driveRecords?.[def.id];
    if (rec && rec.bestTimeSeconds) {
      rows.push({
        name: (driverName || "YOU").toUpperCase(),
        time: rec.bestTimeSeconds,
        isCpu: false,
        races: rec.races,
        wins: rec.wins,
      });
    }
    return rows.sort((a, b) => a.time - b.time);
  }, [driveTrackId, driveRecords, driverName, trackLengths]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Local race records"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0914]/84 px-2.5 py-3 sm:px-4 sm:py-4"
      onClick={onClose}
    >
      <div
        className="pixel-panel animate-modal-rise flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="checkered-strip h-2.5 w-full shrink-0 border-b-2 border-[#f8f4e6]" />

        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#3a3258] bg-[#1b162d] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="pixel-well flex h-9 w-9 items-center justify-center text-[#fbbf24]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xs font-bold text-[#fef08a] uppercase sm:text-sm">
                HI-SCORES
              </h2>
              <p className="font-mono-race mt-0.5 text-[9px] text-[#a89fc4]">HALL OF FAME</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="pixel-btn flex h-8 w-8 cursor-pointer items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs + Filters */}
        <div className="flex flex-col gap-2 px-4 pt-3 pb-2.5 sm:px-5">
          <div className="pixel-well grid grid-cols-3 gap-1 p-1">
            {(
              [
                { id: "gp" as BoardTab, label: "TYPING", Icon: Flag },
                { id: "blitz" as BoardTab, label: "BLITZ", Icon: Timer },
                { id: "drive" as BoardTab, label: "DRIVE", Icon: CarIcon },
              ]
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-pressed={tab === id}
                className={cn(
                  "font-mono-race flex cursor-pointer items-center justify-center gap-1.5 border-2 py-1.5 text-[10px] font-bold uppercase",
                  tab === id
                    ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                    : "border-transparent bg-[#141122] text-[#a89fc4] hover:text-[#f8f4e6]"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {tab !== "drive" ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTierFilter("all")}
                className={`font-mono-race flex-1 cursor-pointer border-2 py-1 text-[9px] font-bold uppercase ${
                  tierFilter === "all"
                    ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                    : "border-[#3a3258] bg-[#0b0914] text-[#a89fc4] hover:text-[#f8f4e6]"
                }`}
              >
                ALL
              </button>
              {DIFFICULTY_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTierFilter(id)}
                  className={`font-mono-race flex-1 cursor-pointer border-2 py-1 text-[9px] font-bold uppercase ${
                    tierFilter === id
                      ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                      : "border-[#3a3258] bg-[#0b0914] text-[#a89fc4] hover:text-[#f8f4e6]"
                  }`}
                >
                  {DIFFICULTIES[id].label}
                </button>
              ))}
            </div>
          ) : (
            <div className="scrollbar-none flex gap-1.5 overflow-x-auto">
              {DRIVE_TRACKS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDriveTrackId(t.id)}
                  aria-pressed={driveTrackId === t.id}
                  className={cn(
                    "font-mono-race shrink-0 cursor-pointer border-2 px-2.5 py-1 text-[9px] font-bold whitespace-nowrap uppercase",
                    driveTrackId === t.id
                      ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                      : "border-[#3a3258] bg-[#0b0914] text-[#a89fc4] hover:text-[#f8f4e6]"
                  )}
                >
                  {t.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Rows */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 sm:px-5">
          {tab === "drive" ? (
            <div className="flex flex-col gap-1.5">
              <p className="font-mono-race px-1 pb-1 text-[9px] text-[#6c6487] uppercase">
                {getTrackById(driveTrackId).laps} LAPS * BEAT PRO PACE
              </p>
              {driveBoard.map((row, idx) => (
                <div
                  key={row.name + idx}
                  className={cn(
                    "grid grid-cols-[2rem_1fr_auto] items-center border-2 px-3 py-2",
                    row.isCpu ? "border-[#2a2342] bg-[#141122]" : "border-[#fef08a] bg-[#2c244a]"
                  )}
                >
                  <span className="font-display flex items-center text-[10px] font-bold">
                    {idx === 0 ? <Crown className="h-4 w-4 text-[#fbbf24]" /> : <span className="text-[#a89fc4]">{idx + 1}</span>}
                  </span>
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className={cn("font-mono-race truncate text-xs font-bold", row.isCpu ? "text-[#f8f4e6]" : "text-[#fef08a]")}>{row.name}</span>
                    {row.isCpu ? (
                      <span className="font-mono-race border border-[#3a3258] bg-[#0b0914] px-1 py-0.5 text-[7.5px] font-bold text-[#a89fc4]">PRO</span>
                    ) : (
                      <span className="font-mono-race border border-[#fef08a] bg-[#fbbf24] px-1 py-0.5 text-[7.5px] font-bold text-[#0b0914]">YOU</span>
                    )}
                  </span>
                  <span className="font-display text-[10px] font-bold text-[#38bdf8]">{fmtRaceTime(row.time)}</span>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="font-mono-race py-10 text-center text-xs text-[#6c6487]">
              NO LAPS YET. START A RACE!
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <div className="font-mono-race grid grid-cols-[1.6rem_1fr_4.2rem_2.6rem_4.4rem] items-center px-2 pb-1 text-[8.5px] font-bold text-[#6c6487] uppercase sm:grid-cols-[1.8rem_1fr_4.8rem_3rem_2.8rem_5rem]">
                <span>#</span>
                <span>DRIVER</span>
                <span className="text-center">TIER</span>
                <span className="text-right">WPM</span>
                <span className="hidden text-right sm:block">ACC</span>
                <span className="text-right">PTS</span>
              </div>

              {filtered.map((entry, idx) => {
                const isHighlight = entry.id === highlightId;
                const rank = idx + 1;
                return (
                  <div
                    key={entry.id}
                    className={`grid grid-cols-[1.6rem_1fr_4.2rem_2.6rem_4.4rem] items-center border-2 px-2 py-2 sm:grid-cols-[1.8rem_1fr_4.8rem_3rem_2.8rem_5rem] ${
                      isHighlight
                        ? "border-[#fef08a] bg-[#2c244a]"
                        : !entry.isCpu
                          ? "border-[#38bdf8] bg-[#102033]"
                          : "border-[#2a2342] bg-[#141122]"
                    }`}
                  >
                    <span className="font-display flex items-center text-[10px] font-bold">
                      {rank === 1 ? (
                        <Crown className="h-3.5 w-3.5 text-[#fbbf24]" />
                      ) : (
                        <span className={rank <= 3 ? "text-[#fef08a]" : "text-[#6c6487]"}>
                          {rank}
                        </span>
                      )}
                    </span>

                    <div className="flex min-w-0 items-center gap-1 pr-1">
                      <span className={`font-mono-race truncate text-[10px] font-bold sm:text-xs ${entry.isCpu ? "text-[#f8f4e6]" : "text-[#fef08a]"}`}>
                        {entry.name}
                      </span>
                      {entry.isCpu ? (
                        <span className="font-mono-race border border-[#3a3258] bg-[#0b0914] px-1 py-0.5 text-[7px] text-[#a89fc4]">
                          CPU
                        </span>
                      ) : isHighlight ? (
                        <span className="font-mono-race border border-[#fef08a] bg-[#fbbf24] px-1 py-0.5 text-[7px] font-bold text-[#0b0914]">
                          NEW
                        </span>
                      ) : null}
                    </div>

                    <div className="flex justify-center">
                      <span className={`font-mono-race border px-1 py-0.5 text-[7.5px] font-bold uppercase ${TIER_BADGE[entry.difficulty] ?? TIER_BADGE.gt}`}>
                        {DIFFICULTIES[entry.difficulty].label}
                      </span>
                    </div>

                    <div className="font-mono-race text-right text-[10px] font-bold text-[#38bdf8]">
                      {entry.wpm}
                    </div>

                    <div className="font-mono-race hidden text-right text-[10px] font-bold text-[#34d399] sm:block">
                      {entry.accuracy}%
                    </div>

                    <div className="font-display text-right text-[9.5px] font-bold text-[#fef08a] sm:text-[10px]">
                      {entry.score.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t-2 border-[#3a3258] bg-[#1b162d] px-4 py-3 sm:px-5">
          {hasPersonal ? (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                  className="pixel-btn font-mono-race cursor-pointer border-[#ef4444] bg-[#ef4444] px-2.5 py-1 text-[9px] font-bold text-[#fef9c3]"
                >
                  CONFIRM
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="font-mono-race cursor-pointer px-2 py-1 text-[9px] text-[#a89fc4] hover:text-[#f8f4e6]"
                >
                  CANCEL
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="font-mono-race flex cursor-pointer items-center gap-1.5 text-[9px] font-bold text-[#a89fc4] hover:text-[#ef4444]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                RESET SCORES
              </button>
            )
          ) : (
            <span className="font-mono-race text-[9px] text-[#6c6487]">BEAT THE CPU PROS</span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="pixel-btn-gold font-display cursor-pointer px-4 py-1.5 text-[10px] font-bold uppercase"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
