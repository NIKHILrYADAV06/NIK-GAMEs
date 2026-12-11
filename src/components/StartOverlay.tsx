import { Flag, Play, Timer, Trophy, User, Volume2, VolumeX } from "lucide-react";
import { DIFFICULTIES, DIFFICULTY_ORDER, PLAYER_LIVERY, RIVAL_ROSTER } from "../game/constants";
import type { DifficultyId, GameMode } from "../game/types";

interface StartOverlayProps {
  mode: GameMode;
  difficulty: DifficultyId;
  bestScore: number;
  driverName: string;
  muted: boolean;
  onDriverNameChange: (name: string) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  onStart: () => void;
  onOpenScores: () => void;
  onToggleMute: () => void;
}

export function StartOverlay({
  mode,
  difficulty,
  bestScore,
  driverName,
  muted,
  onDriverNameChange,
  onSelectMode,
  onSelectDifficulty,
  onStart,
  onOpenScores,
  onToggleMute,
}: StartOverlayProps) {
  const activeTier = DIFFICULTIES[difficulty];

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between px-4 pt-safe pb-safe sm:px-6">
      {/* Subtle top-bottom twilight scrim keeping center road action crisp & vibrant */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-[#0E1122]/82 via-[#0E1122]/34 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#0D1018]/96 via-[#0D1018]/72 to-transparent" />

      {/* Top utility row */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-1.5">
        <button
          type="button"
          onClick={onOpenScores}
          className="flex cursor-pointer items-center gap-2 rounded-full border border-white/18 bg-[#121622]/75 px-3.5 py-2 text-xs font-semibold text-[#FFF7E8] shadow-sm backdrop-blur-md transition hover:border-amber-300/60 hover:bg-[#191F30]/90 active:scale-95"
        >
          <Trophy className="h-3.5 w-3.5 text-amber-300" />
          <span className="font-display tracking-wider uppercase">RECORDS</span>
          {bestScore > 0 && (
            <span className="font-mono-race rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-200">
              {bestScore.toLocaleString()}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2">
          {/* Inline Driver Callsign pill */}
          <label className="flex items-center gap-1.5 rounded-full border border-white/16 bg-[#121622]/75 px-3 py-1.5 backdrop-blur-md transition focus-within:border-amber-300/70 focus-within:bg-[#191F30]/90">
            <User className="h-3.5 w-3.5 text-amber-300/85" />
            <input
              type="text"
              maxLength={8}
              value={driverName}
              aria-label="Driver callsign"
              onChange={(e) =>
                onDriverNameChange(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
              placeholder="DRIVER"
              className="font-display w-16 bg-transparent text-xs font-bold tracking-[0.14em] text-[#FFF7E8] uppercase outline-none placeholder:text-white/30 sm:w-20"
            />
          </label>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-[#121622]/75 text-white/85 backdrop-blur-md transition hover:border-white/35 hover:text-white active:scale-95"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Upper-sky hero lockup (leaves the center asphalt sprint wide open!) */}
      <div className="relative z-10 -mt-5 flex flex-col items-center text-center sm:-mt-9">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-200/30 bg-[#141827]/60 px-3 py-1 backdrop-blur-sm">
          <span className="checkered-strip h-2.5 w-6 rounded-[2px]" />
          <span className="font-display text-[10px] font-bold tracking-[0.26em] text-amber-200 uppercase sm:text-[11px]">
            GRAND PRIX TYPING
          </span>
          <span className="checkered-strip h-2.5 w-6 rounded-[2px]" />
        </div>

        <h1 className="font-display bg-gradient-to-b from-[#FFFDF7] via-[#FFE6BC] to-[#FF8749] bg-clip-text pr-2 text-5xl font-bold italic tracking-tight text-transparent drop-shadow-[0_8px_24px_rgba(14,12,24,0.72)] sm:text-7xl md:text-8xl">
          SLIPSTREAM
        </h1>

        {/* Compact starting grid lineup preview */}
        <div className="mt-2.5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/12 bg-[#101420]/65 px-3 py-1 backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#FFF7E8]">
            <span
              className="h-2 w-2 rounded-full ring-2 ring-white/40"
              style={{ backgroundColor: PLAYER_LIVERY.body }}
            />
            <span className="font-display">{driverName || "YOU"}</span>
          </span>
          {RIVAL_ROSTER.map((rival) => (
            <span
              key={rival.id}
              className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-white/70"
            >
              <span className="text-white/25">·</span>
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: rival.livery.body }}
              />
              <span className="font-display">{rival.name}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Spacer window so the live coastal GT cars blaze visibly across mid-frame */}
      <div className="flex-1" />

      {/* Bottom compact racing selector deck & primary CTA */}
      <div className="relative z-10 mx-auto mb-2 flex w-full max-w-lg flex-col items-center gap-2.5 sm:mb-5 sm:gap-3">
        {/* Mode pills */}
        <div className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-[#121622]/85 p-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.35)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => onSelectMode("gp")}
            className={`font-display flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold tracking-wider uppercase transition sm:text-sm ${
              mode === "gp"
                ? "bg-[#FFF7E8] text-[#141822] shadow-sm"
                : "text-white/70 hover:bg-white/6 hover:text-white"
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            GRAND PRIX
          </button>
          <button
            type="button"
            onClick={() => onSelectMode("blitz")}
            className={`font-display flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold tracking-wider uppercase transition sm:text-sm ${
              mode === "blitz"
                ? "bg-[#FFF7E8] text-[#141822] shadow-sm"
                : "text-white/70 hover:bg-white/6 hover:text-white"
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            BLITZ 60S
          </button>
        </div>

        {/* Speed Tier selector */}
        <div className="grid w-full grid-cols-3 gap-1.5 rounded-2xl border border-white/14 bg-[#121622]/85 p-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.35)] backdrop-blur-md">
          {DIFFICULTY_ORDER.map((id) => {
            const cfg = DIFFICULTIES[id];
            const selected = difficulty === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectDifficulty(id)}
                className={`flex cursor-pointer flex-col items-center rounded-xl px-2 py-2 transition ${
                  selected
                    ? "bg-gradient-to-b from-[#FF5D38]/30 to-[#FF4D2D]/16 text-[#FFF7E8] ring-1 ring-[#FF6A3D] shadow-inner"
                    : "text-white/62 hover:bg-white/5 hover:text-white/90"
                }`}
              >
                <span className="font-display text-xs font-bold italic tracking-wider sm:text-sm">
                  {cfg.label}
                </span>
                <span className="font-mono-race text-[10px] font-semibold opacity-80">
                  {mode === "gp" ? `${cfg.tag} · ${cfg.targetWpmLabel}` : cfg.targetWpmLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Primary Launch CTA */}
        <button
          type="button"
          onClick={onStart}
          className="group relative flex w-full cursor-pointer items-center justify-between overflow-hidden rounded-2xl bg-gradient-to-r from-[#FF4D2D] via-[#FF6A33] to-[#FFAE2B] px-6 py-4 text-slate-950 shadow-[0_14px_36px_rgba(255,84,45,0.45)] transition hover:brightness-108 active:translate-y-[1px] active:scale-[0.99]"
        >
          <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          <span className="font-mono-race relative z-10 hidden rounded-md bg-slate-950/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-950/80 sm:inline-block">
            {activeTier.scoreBonusFactor.toFixed(2).replace(/\.00$/, "")}× PTS
          </span>
          <span className="relative z-10 mx-auto flex items-center gap-2.5 sm:mx-0">
            <Play className="h-5 w-5 fill-slate-950" />
            <span className="font-display text-xl font-bold italic tracking-[0.14em] uppercase">
              RACE
            </span>
          </span>
          <span className="font-mono-race relative z-10 hidden rounded-md bg-slate-950/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-950/80 sm:inline-block">
            ENTER
          </span>
        </button>

        {/* Minimal single-line keycap cue */}
        <p className="font-mono-race text-[11px] font-medium tracking-wide text-white/60">
          TYPE TO SURGE · DRAFT FOR +42% · <span className="text-amber-300/95">SHIFT</span> FOR NITRO
        </p>
      </div>
    </div>
  );
}
