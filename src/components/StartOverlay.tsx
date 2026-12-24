import { useEffect, useMemo, useState } from "react";
import { Car as CarIcon, ChevronRight, Coins, Flag, Gamepad2, Gift, Keyboard, Loader2, Play, RotateCw, SlidersHorizontal, Trophy, Volume2, VolumeX, Wifi, WifiOff } from "lucide-react";
import { DIFFICULTIES, DIFFICULTY_ORDER, TRACK_THEMES, WORD_PACKS, getCarById, getCarMeta } from "../game/constants";
import { DRIVE_TRACKS, TrackCurve, getTrackById } from "../drive/tracks";
import type { CarLivery, DifficultyId, GameMode, RenderMode, TrackThemeId, WordPackId } from "../game/types";
import type { SessionPhase } from "../net/session";
import { CarPreview } from "./CarPreview";

interface StartOverlayProps {
  mode: GameMode;
  difficulty: DifficultyId;
  bestScore: number;
  driverName: string;
  carId: string;
  wordPack: WordPackId;
  trackTheme: TrackThemeId;
  ghostEnabled: boolean;
  renderMode: RenderMode;
  muted: boolean;
  networkOnline: boolean;
  onlinePhase: SessionPhase;
  onlineInRoom: boolean;
  onlineIsHost: boolean;
  onlinePlayers: number;
  onlineRoomCode: string;
  onOpenOnline: () => void;
  onOpenGarage: () => void;
  onOpenTrackConfig: () => void;
  onDriverNameChange: (name: string) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  onStart: () => void;
  onOpenScores: () => void;
  onToggleMute: () => void;
  coins?: number;
  dailyAvailable?: boolean;
  onClaimDaily?: () => void;
  onOpenDrive?: () => void;
  onOpenPixel?: () => void;
  previewLivery?: CarLivery;
  driveTrackId?: string;
  onSelectDriveTrack?: (trackId: string) => void;
}

interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

/** iOS-style segmented control: one container, one raised white thumb. */
function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex w-full items-center gap-0.5 rounded-full border border-white/12 bg-white/[0.055] p-[3px] backdrop-blur-md"
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            aria-pressed={active}
            className={`font-display flex-1 cursor-pointer rounded-full px-2 py-[7px] text-[10.5px] font-bold tracking-[0.14em] uppercase transition-colors duration-150 sm:text-[11px] ${active
                ? "bg-white text-black shadow-[0_1px_8px_rgba(0,0,0,0.45)]"
                : "text-white/45 hover:text-white/80"
              }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function StartOverlay({
  mode,
  difficulty,
  bestScore,
  driverName,
  carId,
  wordPack,
  trackTheme,
  ghostEnabled,
  renderMode,
  muted,
  networkOnline,
  onlinePhase,
  onlineInRoom,
  onlineIsHost,
  onlinePlayers,
  onlineRoomCode,
  onOpenOnline,
  onOpenGarage,
  onOpenTrackConfig,
  onDriverNameChange,
  onSelectMode,
  onSelectDifficulty,
  onStart,
  onOpenScores,
  onToggleMute,
  coins = 0,
  dailyAvailable = false,
  onClaimDaily,
  onOpenDrive,
  onOpenPixel,
  previewLivery,
  driveTrackId = "riviera",
  onSelectDriveTrack,
}: StartOverlayProps) {
  // One switch for the whole home screen: typing controls OR drive controls.
  const [homeMode, setHomeMode] = useState<"typing" | "drive">("typing");
  const isDrive = homeMode === "drive";
  const activeDriveTrack = getTrackById(driveTrackId);
  const activeCarMeta = getCarMeta(carId);

  const driveTrackLengths = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of DRIVE_TRACKS) map.set(t.id, new TrackCurve(t).length);
    return map;
  }, []);

  // Landscape tip for the 3D chase view on portrait touch devices (text only — no extra button).
  const [portraitTouch, setPortraitTouch] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(orientation: portrait) and (pointer: coarse)");
    const update = () => setPortraitTouch(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  const activeTier = DIFFICULTIES[difficulty];
  const activeCar = getCarById(carId);
  const activePackLabel = WORD_PACKS.find((p) => p.id === wordPack)?.label ?? "STANDARD";
  const activeThemeLabel = TRACK_THEMES.find((t) => t.id === trackTheme)?.label ?? "RIVIERA";
  const waitingForHost = onlineInRoom && !onlineIsHost;
  const linking = onlinePhase === "connecting";

  const onlineLabel = onlineInRoom
    ? `ROOM ${onlinePlayers}/4`
    : linking
      ? "LINKING"
      : networkOnline
        ? "ONLINE"
        : "OFFLINE";

  return (
    <div className="home-screen pad-short edge-safe absolute inset-0 z-20 overflow-y-auto pt-safe pb-safe">
      {/* Two soft scrims only — enough contrast for the type, still the track behind */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-32 bg-gradient-to-b from-black/85 via-black/35 to-transparent sm:h-40" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/95 via-black/70 to-transparent sm:h-80" />

      <div className="relative z-10 mx-auto flex min-h-full w-full max-w-[26rem] flex-col justify-between gap-4 sm:max-w-md">
        {/* ---- Brand + the only two controls that belong up here ---- */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <span className="checkered-strip h-2.5 w-6 rounded-[2px]" aria-hidden />
            <span className="font-display text-[10px] font-bold tracking-[0.34em] text-white/55 uppercase">
              Nik Race
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {onOpenPixel && (
              <button
                type="button"
                onClick={onOpenPixel}
                aria-label="Switch to Relic Knight pixel retro game"
                className="tap-pill flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300/50 bg-amber-400/15 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 backdrop-blur-md transition hover:border-amber-200 hover:bg-amber-300 hover:text-black active:scale-95"
              >
                <Gamepad2 className="h-3 w-3" />
                <span className="font-display">RELIC KNIGHT</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenGarage}
              aria-label={`${coins} coins — open garage to spend coins`}
              className="tap-pill flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1.5 text-[10px] font-bold text-amber-100 backdrop-blur-md transition hover:border-amber-200/70 active:scale-95"
            >
              <Coins className="h-3 w-3" />
              <span className="font-display">{coins.toLocaleString()}</span>
            </button>
            <button
              type="button"
              onClick={onOpenTrackConfig}
              aria-label="Open tune settings — track theme, word packs and ghost"
              className="tap-icon flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/55 text-white/70 backdrop-blur-md transition hover:border-white/50 hover:text-white active:scale-95"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? "Unmute sound" : "Mute sound"}
              className="tap-icon flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/55 text-white/70 backdrop-blur-md transition hover:border-white/50 hover:text-white active:scale-95"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 opacity-60" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* ---- Hero ---- */}
        <div className="flex flex-col items-center text-center">
          <span className="font-mono-race text-[9px] font-semibold tracking-[0.46em] text-white/45 uppercase sm:text-[10px]">
            {isDrive ? "DRIVE GRAND PRIX" : "TYPING GRAND PRIX"}
          </span>
          <h1 className="short-type font-display mt-1 bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text pr-1 text-[clamp(2.75rem,12vw,4.75rem)] font-bold italic leading-[0.92] tracking-[-0.02em] text-transparent">
            NIK RACE
          </h1>
          <p className="hide-short mt-2 max-w-[20rem] text-[11px] leading-relaxed text-white/45">
            {isDrive ? "Steer the 3D chase · Draft rivals · Burn nitro" : "Type to surge · Draft rivals · Shift for Nitro"}
          </p>
          {portraitTouch && (
            <p className="font-display mt-1.5 flex items-center gap-1 text-[9px] font-bold tracking-[0.18em] text-sky-200/80 uppercase">
              <RotateCw className="h-3 w-3" /> Rotate to landscape for full 3D view
            </p>
          )}
        </div>

        {/* ---- Everything you tune, stacked, then one button ---- */}
        <div className="tight-short flex w-full flex-col items-stretch gap-2.5 sm:gap-3">
          {/* Driver card: your callsign, your car, one tap into the garage */}
          <div className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.055] px-3 py-2 backdrop-blur-md transition hover:border-white/25">
            <span className="h-8 w-14 shrink-0">
              <CarPreview livery={previewLivery ?? activeCar.livery} idSuffix="home-driver" />
            </span>
            <div className="min-w-0 flex-1">
              <input
                type="text"
                maxLength={8}
                value={driverName}
                aria-label="Driver callsign"
                placeholder="YOUR NAME"
                onChange={(e) => onDriverNameChange(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                className="no-zoom font-display w-full bg-transparent text-sm font-bold tracking-[0.14em] text-white uppercase outline-none placeholder:tracking-[0.18em] placeholder:text-white/25"
              />
              <p className="font-mono-race truncate text-[9px] tracking-[0.2em] text-white/35 uppercase">
                {activeCar.name} · {activeCar.tagline}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGarage}
              aria-label={`Open car garage — currently driving ${activeCar.name}`}
              title="Change car"
              className="tap-icon-sm group flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/12 text-white/55 transition hover:border-white/60 hover:text-white active:scale-95"
            >
              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>

          {/* One switch for the whole screen: typing controls OR drive controls */}
          <div
            className="flex w-full items-center gap-0.5 rounded-full border border-white/12 bg-white/[0.055] p-[3px] backdrop-blur-md"
            role="group"
            aria-label="Choose race style"
          >
            <button
              type="button"
              onClick={() => setHomeMode("typing")}
              aria-pressed={!isDrive}
              className={`font-display flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 py-[7px] text-[10.5px] font-bold tracking-[0.14em] uppercase transition-colors duration-150 sm:text-[11px] ${!isDrive ? "bg-white text-black shadow-[0_1px_8px_rgba(0,0,0,0.45)]" : "text-white/45 hover:text-white/80"}`}
            >
              <Keyboard className="h-3.5 w-3.5" />
              Typing
            </button>
            <button
              type="button"
              onClick={() => setHomeMode("drive")}
              aria-pressed={isDrive}
              aria-label="Drive GP — steer a 3D car with chase camera, AI rivals and nitro"
              className={`font-display flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 py-[7px] text-[10.5px] font-bold tracking-[0.14em] uppercase transition-colors duration-150 sm:text-[11px] ${isDrive ? "bg-white text-black shadow-[0_1px_8px_rgba(0,0,0,0.45)]" : "text-white/45 hover:text-white/80"}`}
            >
              <CarIcon className="h-3.5 w-3.5" />
              Drive
              <span className={`rounded-full px-1.5 py-px text-[7.5px] font-bold tracking-widest ${isDrive ? "bg-black/15 text-black/70" : "bg-emerald-400/25 text-emerald-200"}`}>3D</span>
            </button>
          </div>

          {isDrive ? (
            <div className="flex w-full flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Choose drive track">
                {DRIVE_TRACKS.map((t) => {
                  const active = t.id === driveTrackId;
                  const km = (((driveTrackLengths.get(t.id) ?? 0) * t.laps) / 1000).toFixed(1);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectDriveTrack?.(t.id)}
                      aria-pressed={active}
                      className={`cursor-pointer rounded-2xl border px-3 py-2 text-left backdrop-blur-md transition active:scale-[0.98] ${active ? "border-white bg-white/16" : "border-white/12 bg-black/45 hover:border-white/40"}`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Flag className="h-3 w-3 shrink-0" style={{ color: t.colors.accent }} />
                        <span className="font-display truncate text-[10.5px] font-bold tracking-wide">{t.name}</span>
                      </span>
                      <span className="font-mono-race mt-0.5 block text-[8.5px] tracking-wider text-white/45 uppercase">
                        {t.laps} laps · {km} km · ×{t.rewardMult.toFixed(2)} coins
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="font-mono-race text-center text-[9px] tracking-[0.14em] text-white/40 uppercase">
                {activeCar.name} · {activeCarMeta.classLabel} · {Math.round(activeCarMeta.topSpeedMps * 3.6)} km/h top
              </p>
            </div>
          ) : (
            <>
              <Segmented<GameMode>
                label="Race mode"
                value={mode}
                onChange={onSelectMode}
                options={[
                  { id: "gp", label: "Grand Prix" },
                  { id: "blitz", label: "Blitz 60s" },
                ]}
              />
              <Segmented<DifficultyId>
                label="Speed tier"
                value={difficulty}
                onChange={onSelectDifficulty}
                options={DIFFICULTY_ORDER.map((id) => ({ id, label: DIFFICULTIES[id].label }))}
              />
            </>
          )}

          {/* Primary CTA — one button, matches the selected style */}
          <button
            type="button"
            onClick={isDrive ? onOpenDrive : waitingForHost ? onOpenOnline : onStart}
            aria-label={isDrive ? `Start Drive GP on ${activeDriveTrack.name}` : undefined}
            className={`group relative mt-0.5 flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl px-5 py-3.5 transition active:translate-y-[1px] active:scale-[0.99] sm:py-4 ${!isDrive && waitingForHost
                ? "border border-white/25 bg-white/10 text-white backdrop-blur-md hover:bg-white/15"
                : "bg-white text-black shadow-[0_16px_40px_rgba(255,255,255,0.18)] hover:bg-neutral-100"
              }`}
          >
            {(!waitingForHost || isDrive) && (
              <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-black/10 to-transparent" />
            )}
            {!isDrive && waitingForHost ? (
              <Loader2 className="relative z-10 h-4 w-4 animate-spin" />
            ) : (
              <Play className="relative z-10 h-3.5 w-3.5 fill-black" />
            )}
            <span className="font-display relative z-10 text-base font-bold italic tracking-[0.2em] uppercase sm:text-lg">
              {isDrive ? "Drive GP" : waitingForHost ? "Waiting for host" : onlineInRoom ? "Start race" : "Race"}
            </span>
            {!isDrive && !waitingForHost && (
              <kbd className="font-mono-race absolute right-4 hidden text-[10px] font-bold text-black/30 sm:block">↵</kbd>
            )}
          </button>

          {/* One quiet line: your best, pack/theme, and the network state */}
          <div className="font-mono-race flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[9.5px] font-semibold tracking-[0.14em] text-white/35 uppercase">
            <button
              type="button"
              onClick={onOpenScores}
              aria-label="Open race records and best scores"
              className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded px-1 py-0.5 transition hover:text-white/75"
            >
              <Trophy className="h-2.5 w-2.5" />
              {bestScore > 0 ? `Best ${bestScore.toLocaleString()}` : "Records"}
            </button>
            <span className="px-1 py-0.5 text-center">
              {isDrive
                ? `${activeDriveTrack.name} · ${activeDriveTrack.laps} laps`
                : `${activeTier.label} ${mode === "gp" ? activeTier.tag : ""} · ${renderMode.toUpperCase()} · ${activePackLabel} · ${activeThemeLabel}${ghostEnabled ? " · GHOST" : ""}`}
            </span>
            <button
              type="button"
              onClick={onOpenOnline}
              aria-label="Open online multiplayer"
              className={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded px-1 py-0.5 transition hover:text-white/75 ${onlineInRoom ? "text-emerald-300/90" : ""}`}
            >
              {linking ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : networkOnline ? <Wifi className="h-2.5 w-2.5" /> : <WifiOff className="h-2.5 w-2.5 opacity-70" />}
              {onlineInRoom ? `ROOM ${onlineRoomCode || `${onlinePlayers}/4`}` : onlineLabel}
            </button>
            {dailyAvailable && onClaimDaily && (
              <button
                type="button"
                onClick={onClaimDaily}
                className="font-display flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-amber-300/50 bg-amber-400/20 px-2 py-0.5 text-[9px] font-bold tracking-[0.14em] text-amber-100 uppercase transition hover:bg-amber-300 hover:text-black active:scale-95"
              >
                <Gift className="h-3 w-3" /> +300 daily
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
