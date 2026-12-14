import {
  Car,
  Flag,
  Loader2,
  Play,
  Timer,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  CAR_CATALOG,
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  RIVAL_ROSTER,
  getCarById,
} from "../game/constants";
import type { DifficultyId, GameMode } from "../game/types";
import type { SessionPhase } from "../net/session";
import { CarPreview } from "./CarPreview";

interface StartOverlayProps {
  mode: GameMode;
  difficulty: DifficultyId;
  bestScore: number;
  driverName: string;
  carId: string;
  muted: boolean;
  networkOnline: boolean;
  onlinePhase: SessionPhase;
  onlineInRoom: boolean;
  onlineIsHost: boolean;
  onlinePlayers: number;
  onlineRoomCode: string;
  onOpenOnline: () => void;
  onDriverNameChange: (name: string) => void;
  onSelectCar: (carId: string) => void;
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
  carId,
  muted,
  networkOnline,
  onlinePhase,
  onlineInRoom,
  onlineIsHost,
  onlinePlayers,
  onlineRoomCode,
  onOpenOnline,
  onDriverNameChange,
  onSelectCar,
  onSelectMode,
  onSelectDifficulty,
  onStart,
  onOpenScores,
  onToggleMute,
}: StartOverlayProps) {
  const activeTier = DIFFICULTIES[difficulty];
  const activeCar = getCarById(carId);
  const waitingForHost = onlineInRoom && !onlineIsHost;

  return (
    <div className="pad-short absolute inset-0 z-20 overflow-y-auto px-3 pt-safe pb-safe sm:px-6">
      {/* Monochrome top-bottom scrim keeping center road action crisp */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-44 bg-gradient-to-b from-black/90 via-black/45 to-transparent sm:h-56" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-60 bg-gradient-to-t from-black/96 via-black/75 to-transparent sm:h-72" />

      <div className="relative z-10 mx-auto flex min-h-full w-full max-w-4xl flex-col justify-between gap-3">
        {/* Top utility row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenScores}
            className="tap-pill flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-black/80 px-3 py-1.5 text-xs font-semibold text-white shadow-sm backdrop-blur-md transition hover:border-white hover:bg-white hover:text-black active:scale-95 sm:gap-2 sm:px-3.5 sm:py-2"
          >
            <Trophy className="h-3.5 w-3.5" />
            <span className="font-display tracking-wider uppercase">RECORDS</span>
            {bestScore > 0 && (
              <span className="font-mono-race rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold sm:text-[11px]">
                {bestScore.toLocaleString()}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenOnline}
            className={`tap-pill flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur-md transition active:scale-95 sm:px-3.5 sm:py-2 ${
              onlineInRoom
                ? "border-emerald-300/70 bg-emerald-400/15 text-emerald-100 hover:bg-emerald-300 hover:text-black"
                : "border-white/25 bg-black/80 text-white hover:border-white hover:bg-white hover:text-black"
            }`}
          >
            {onlinePhase === "connecting" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : networkOnline ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 opacity-70" />
            )}
            <span className="font-display tracking-wider uppercase">
              {onlineInRoom ? `ROOM ${onlinePlayers}/4` : onlinePhase === "connecting" ? "LINKING" : "ONLINE"}
            </span>
            {onlineInRoom && !onlineIsHost && (
              <span className="font-mono-race rounded-full bg-black/30 px-1.5 py-0.5 text-[9px] tracking-widest">
                {onlineRoomCode}
              </span>
            )}
          </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Inline Driver Callsign pill */}
            <label className="flex items-center gap-1.5 rounded-full border border-white/22 bg-black/80 px-2.5 py-1.5 backdrop-blur-md transition focus-within:border-white focus-within:bg-black sm:px-3">
              <User className="h-3.5 w-3.5 text-white/75" />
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
                className="no-zoom font-display w-[4.75rem] bg-transparent text-base font-bold tracking-[0.14em] text-white uppercase outline-none placeholder:text-white/30 sm:w-20 sm:text-xs"
              />
            </label>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? "Unmute sound" : "Mute sound"}
              className="tap-icon flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/22 bg-black/80 text-white backdrop-blur-md transition hover:border-white hover:bg-white hover:text-black active:scale-95 sm:h-9 sm:w-9"
            >
              {muted ? <VolumeX className="h-4 w-4 opacity-60" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Upper-sky hero lockup */}
        <div className="flex flex-col items-center text-center">
          <div className="hide-short mb-1.5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/75 px-3 py-1 backdrop-blur-sm sm:mb-2">
            <span className="checkered-strip h-2 w-5 rounded-[2px] sm:h-2.5 sm:w-6" />
            <span className="font-display text-[9px] font-bold tracking-[0.26em] text-white/90 uppercase sm:text-[11px]">
              GRAND PRIX TYPING
            </span>
            <span className="checkered-strip h-2 w-5 rounded-[2px] sm:h-2.5 sm:w-6" />
          </div>

          <h1 className="short-type font-display bg-gradient-to-b from-white via-neutral-100 to-neutral-400 bg-clip-text pr-2 text-[clamp(2.5rem,9vw,5.75rem)] font-bold italic leading-none tracking-tight text-transparent drop-shadow-[0_8px_28px_rgba(0,0,0,0.9)]">
            NIK RACE
          </h1>

          {/* Compact starting grid lineup preview */}
          <div className="hide-tiny mt-2 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border border-white/18 bg-black/75 px-3 py-1 backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-white">
              <span
                className="h-2 w-2 rounded-full ring-2 ring-white/80"
                style={{ backgroundColor: activeCar.livery.body }}
              />
              <span className="font-display">{driverName || "YOU"}</span>
            </span>
            {RIVAL_ROSTER.map((rival) => (
              <span
                key={rival.id}
                className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-neutral-300"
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

        {/* Flexible spacer */}
        <div className="min-h-[16px] flex-1" />

        {/* Bottom compact racing selector deck & primary CTA */}
        <div className="tight-short mx-auto mb-1 flex w-full max-w-lg flex-col items-center gap-2 sm:mb-4 sm:gap-2.5 lg:max-w-xl">
          {/* Garage: pick the car you race in */}
          <div className="w-full rounded-2xl border border-white/20 bg-black/88 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
              <span className="flex items-center gap-1.5">
                <Car className="h-3.5 w-3.5 text-white/70" />
                <span className="font-display text-[9px] font-bold tracking-[0.24em] text-white/55 uppercase sm:text-[10px]">
                  GARAGE
                </span>
              </span>
              <span className="flex min-w-0 items-baseline gap-1.5">
                <span className="font-display truncate text-[11px] font-bold tracking-wider text-white uppercase sm:text-xs">
                  {activeCar.name}
                </span>
                <span className="hide-short font-mono-race hidden truncate text-[9px] text-neutral-400 sm:inline">
                  {activeCar.tagline}
                </span>
              </span>
            </div>

            <div className="flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {CAR_CATALOG.map((car) => {
                const selected = car.id === activeCar.id;
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => onSelectCar(car.id)}
                    aria-pressed={selected}
                    aria-label={`Race the ${car.name}`}
                    className={`group relative flex w-[74px] shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-xl border px-1 pt-1 pb-0.5 transition sm:w-[78px] ${
                      selected
                        ? "border-white bg-white/12 shadow-[0_0_0_1px_rgba(255,255,255,0.65)_inset]"
                        : "border-white/12 bg-white/4 hover:border-white/40 hover:bg-white/8"
                    }`}
                  >
                    <span className="h-7 w-full sm:h-8">
                      <CarPreview livery={car.livery} idSuffix={`garage-${car.id}`} />
                    </span>
                    <span
                      className={`font-display w-full truncate text-center text-[8.5px] font-bold tracking-[0.08em] uppercase sm:text-[9px] ${
                        selected ? "text-white" : "text-neutral-400 group-hover:text-white"
                      }`}
                    >
                      {car.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode pills */}
          <div className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border border-white/20 bg-black/88 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md">
            <button
              type="button"
              onClick={() => onSelectMode("gp")}
              className={`font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold tracking-wider uppercase transition sm:gap-2 sm:px-3 sm:text-sm ${
                mode === "gp"
                  ? "bg-white text-black shadow-sm"
                  : "text-neutral-400 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              GRAND PRIX
            </button>
            <button
              type="button"
              onClick={() => onSelectMode("blitz")}
              className={`font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold tracking-wider uppercase transition sm:gap-2 sm:px-3 sm:text-sm ${
                mode === "blitz"
                  ? "bg-white text-black shadow-sm"
                  : "text-neutral-400 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              BLITZ 60S
            </button>
          </div>

          {/* Speed Tier selector */}
          <div className="grid w-full grid-cols-3 gap-1.5 rounded-2xl border border-white/20 bg-black/88 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md">
            {DIFFICULTY_ORDER.map((id) => {
              const cfg = DIFFICULTIES[id];
              const selected = difficulty === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectDifficulty(id)}
                  className={`flex cursor-pointer flex-col items-center rounded-xl px-1.5 py-2 transition sm:px-2 ${
                    selected
                      ? "bg-white/14 text-white ring-1 ring-white shadow-inner"
                      : "text-neutral-400 hover:bg-white/6 hover:text-white"
                  }`}
                >
                  <span className="font-display text-[11px] font-bold italic tracking-wider sm:text-sm">
                    {cfg.label}
                  </span>
                  <span className="font-mono-race text-[9px] font-semibold opacity-80 sm:text-[10px]">
                    {mode === "gp" ? `${cfg.tag} · ${cfg.targetWpmLabel}` : cfg.targetWpmLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Primary Launch CTA */}
          <button
            type="button"
            onClick={waitingForHost ? onOpenOnline : onStart}
            className={`group relative flex w-full cursor-pointer items-center justify-between overflow-hidden rounded-2xl border px-5 py-3.5 transition active:translate-y-[1px] active:scale-[0.99] sm:px-6 sm:py-4 ${
              waitingForHost
                ? "border-white/30 bg-white/10 text-white backdrop-blur-md hover:bg-white/15"
                : "border-white bg-white text-black shadow-[0_12px_36px_rgba(255,255,255,0.22)] hover:bg-neutral-100"
            }`}
          >
            {!waitingForHost && (
              <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-black/10 to-transparent" />
            )}
            <span
              className={`font-mono-race relative z-10 hidden rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider sm:inline-block ${
                waitingForHost ? "bg-white/15 text-white/80" : "bg-black/10 text-black/80"
              }`}
            >
              {onlineInRoom
                ? `${onlinePlayers}/4 ONLINE`
                : `${activeTier.scoreBonusFactor.toFixed(2).replace(/\.00$/, "")}× PTS`}
            </span>
            <span className="relative z-10 mx-auto flex items-center gap-2 sm:mx-0 sm:gap-2.5">
              {waitingForHost ? (
                <Loader2 className="h-4 w-4 animate-spin sm:h-5 sm:w-5" />
              ) : (
                <Play className={`h-4 w-4 sm:h-5 sm:w-5 ${waitingForHost ? "" : "fill-black"}`} />
              )}
              <span className="font-display text-lg font-bold italic tracking-[0.16em] uppercase sm:text-xl">
                {waitingForHost ? "WAITING FOR HOST" : onlineInRoom ? "START RACE" : "RACE"}
              </span>
            </span>
            <span
              className={`font-mono-race relative z-10 hidden rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider sm:inline-block ${
                waitingForHost ? "bg-white/15 text-white/80" : "bg-black/10 text-black/80"
              }`}
            >
              {onlineInRoom ? onlineRoomCode : "ENTER"}
            </span>
          </button>

          {/* Minimal single-line keycap cue */}
          <p className="hide-short font-mono-race text-center text-[10px] font-medium tracking-wide text-neutral-400 sm:text-[11px]">
            {onlineInRoom
              ? onlineIsHost
                ? `ONLINE GRID · ${onlinePlayers}/4 · CODE ${onlineRoomCode}`
                : `WAITING FOR THE HOST · CODE ${onlineRoomCode}`
              : networkOnline
                ? "TYPE TO SURGE · DRAFT FOR +42% · SHIFT FOR NITRO"
                : "OFFLINE MODE · SOLO RACES SAVED ON THIS DEVICE"}
          </p>
        </div>
      </div>
    </div>
  );
}
