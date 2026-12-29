import { useEffect, useMemo, useState } from "react";
import { Car as CarIcon, ChevronRight, Coins, Flag, Gift, Keyboard, LayoutDashboard, Loader2, Play, RotateCw, SlidersHorizontal, Swords, Trophy, Volume2, VolumeX, Wifi, WifiOff } from "lucide-react";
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
  /** The room in the background is a 1v1 duel challenge. */
  onlineDuel?: boolean;
  onOpenOnline: () => void;
  onOpenDuel?: () => void;
  onOpenGarage: () => void;
  onOpenTrackConfig: () => void;
  onDriverNameChange: (name: string) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  onStart: () => void;
  onOpenScores: () => void;
  onOpenDashboard: () => void;
  onToggleMute: () => void;
  coins?: number;
  dailyAvailable?: boolean;
  onClaimDaily?: () => void;
  onOpenDrive?: () => void;
  previewLivery?: CarLivery;
  driveTrackId?: string;
  onSelectDriveTrack?: (trackId: string) => void;
}

interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

/** Segmented selector with a solid active tab. */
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
      className="panel-dim flex w-full items-stretch gap-1 p-1"
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            aria-pressed={active}
            className={`font-data flex-1 cursor-pointer border-2 px-2 py-[6px] text-[12px] font-bold tracking-[0.08em] uppercase sm:text-[11px] ${
              active
                ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914] shadow-[inset_0_2px_0_#fef9c3,inset_0_-2px_0_#b45309]"
                : "border-transparent bg-[#1b162d] text-[#a89fc4] hover:border-[#6c6487] hover:text-[#f8f4e6]"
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
  onlineDuel = false,
  onOpenOnline,
  onOpenDuel,
  onOpenGarage,
  onOpenTrackConfig,
  onDriverNameChange,
  onSelectMode,
  onSelectDifficulty,
  onStart,
  onOpenScores,
  onOpenDashboard,
  onToggleMute,
  coins = 0,
  dailyAvailable = false,
  onClaimDaily,
  onOpenDrive,
  previewLivery,
  driveTrackId = "riviera",
  onSelectDriveTrack,
}: StartOverlayProps) {
  const [homeMode, setHomeMode] = useState<"typing" | "drive">("typing");
  const isDrive = homeMode === "drive";
  const activeDriveTrack = getTrackById(driveTrackId);
  const activeCarMeta = getCarMeta(carId);

  const driveTrackLengths = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of DRIVE_TRACKS) map.set(t.id, new TrackCurve(t).length);
    return map;
  }, []);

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
      {/* Hard-edged dark arcade top/bottom contrast scrims */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0b0914]/90 via-[#0b0914]/45 to-transparent sm:h-36" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#0b0914]/95 via-[#0b0914]/78 to-transparent sm:h-80" />

      <div className="relative z-10 mx-auto flex min-h-full w-full max-w-[27rem] flex-col justify-between gap-3 sm:max-w-md sm:gap-4">
        {/* ---- Top arcade bezel strip ---- */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="panel-dim flex items-center gap-2 px-2 py-1">
            <span className="checkered-flag h-3 w-7 border border-[#f8f4e6]" aria-hidden />
            <span className="font-data text-[12px] font-bold tracking-[0.14em] text-[#fef08a] uppercase">
              NIK RACE
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenDashboard}
              aria-label="Open user dashboard — stats, high records and global leaderboard"
              className="tap-icon btn flex h-8 w-8 cursor-pointer items-center justify-center text-[#f8f4e6]"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenGarage}
              aria-label={`${coins} coins — open garage to spend coins`}
              className="tap-pill btn flex cursor-pointer items-center gap-1.5 border-[#fbbf24] bg-[#2a1f0b] px-2.5 py-1 text-[12px] font-bold text-[#fef08a]"
            >
              <Coins className="h-3.5 w-3.5 text-[#fbbf24]" />
              <span className="font-data">{coins.toLocaleString()}</span>
            </button>
            <button
              type="button"
              onClick={onOpenTrackConfig}
              aria-label="Open tune settings — track theme, word packs and ghost"
              className="tap-icon btn flex h-8 w-8 cursor-pointer items-center justify-center text-[#f8f4e6]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? "Unmute sound" : "Mute sound"}
              className="tap-icon btn flex h-8 w-8 cursor-pointer items-center justify-center text-[#f8f4e6]"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 opacity-60" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* ---- Title hero ---- */}
        <div className="flex flex-col items-center text-center">
          <span className="logo-sub font-data inline-block border-2 border-[#fbbf24] bg-[#0b0914]/85 px-2.5 py-0.5 text-[11px] font-bold tracking-[0.2em] text-[#fbbf24] uppercase sm:text-[12px]">
            {isDrive ? "DRIVE GRAND PRIX" : "TYPING GRAND PRIX"}
          </span>
          <h1 className="short-type logo mt-2.5 text-[clamp(1.9rem,8.8vw,3.1rem)] leading-[1.08] tracking-[0.04em]">
            NIK RACE
          </h1>
          <p className="hide-short logo-sub font-data mt-2 max-w-[22rem] text-[12px] leading-relaxed text-[#f8f4e6]/80 uppercase">
            {isDrive ? "STEER 3D CHASE * DRAFT * NITRO" : "TYPE FAST * DRAFT RIVALS * SHIFT NITRO"}
          </p>
          {portraitTouch && (
            <p className="font-data mt-1.5 flex items-center gap-1 border border-[#38bdf8] bg-[#0b0914]/90 px-2 py-0.5 text-[11px] font-bold text-[#7dd3fc] uppercase">
              <RotateCw className="h-3 w-3" /> ROTATE FOR LANDSCAPE 3D
            </p>
          )}
        </div>

        {/* ---- Control deck ---- */}
        <div className="tight-short flex w-full flex-col items-stretch gap-2 sm:gap-2.5">
          {/* Driver callsign + car card */}
          <div className="panel-dim flex items-center gap-3 px-2.5 py-2">
            <span className="inset-panel h-10 w-20 shrink-0 p-1">
              <CarPreview livery={previewLivery ?? activeCar.livery} idSuffix="home-driver" />
            </span>
            <div className="min-w-0 flex-1">
              <input
                type="text"
                maxLength={8}
                value={driverName}
                aria-label="Driver callsign"
                placeholder="PLAYER 1"
                onChange={(e) => onDriverNameChange(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                className="no-zoom font-display w-full bg-transparent text-xs font-bold tracking-[0.08em] text-[#fef08a] uppercase outline-none placeholder:text-[#6c6487] sm:text-sm"
              />
              <p className="font-data truncate text-[11px] text-[#a89fc4] uppercase">
                {activeCar.name} * {activeCar.tagline}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenGarage}
              aria-label={`Open car garage — currently driving ${activeCar.name}`}
              title="Change car"
              className="tap-icon-sm btn flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center text-[#fef08a]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Typing vs Drive 3D mode switch */}
          <div
            className="panel-dim flex w-full items-stretch gap-1 p-1"
            role="group"
            aria-label="Choose race style"
          >
            <button
              type="button"
              onClick={() => setHomeMode("typing")}
              aria-pressed={!isDrive}
              className={`font-data flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-2 px-2 py-[6px] text-[12px] font-bold tracking-[0.08em] uppercase sm:text-[11px] ${
                !isDrive
                  ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914] shadow-[inset_0_2px_0_#fef9c3,inset_0_-2px_0_#b45309]"
                  : "border-transparent bg-[#1b162d] text-[#a89fc4] hover:border-[#6c6487] hover:text-[#f8f4e6]"
              }`}
            >
              <Keyboard className="h-3.5 w-3.5" />
              TYPING
            </button>
            <button
              type="button"
              onClick={() => setHomeMode("drive")}
              aria-pressed={isDrive}
              aria-label="Drive GP — steer a 3D car with chase camera, AI rivals and nitro"
              className={`font-data flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-2 px-2 py-[6px] text-[12px] font-bold tracking-[0.08em] uppercase sm:text-[11px] ${
                isDrive
                  ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914] shadow-[inset_0_2px_0_#fef9c3,inset_0_-2px_0_#b45309]"
                  : "border-transparent bg-[#1b162d] text-[#a89fc4] hover:border-[#6c6487] hover:text-[#f8f4e6]"
              }`}
            >
              <CarIcon className="h-3.5 w-3.5" />
              DRIVE
              <span className={`border px-1 py-px text-[10px] font-bold ${isDrive ? "border-[#0b0914] bg-[#0b0914] text-[#fef08a]" : "border-[#34d399] bg-[#052e23] text-[#34d399]"}`}>
                3D
              </span>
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
                      className={`cursor-pointer border-2 px-2.5 py-2 text-left shadow-[3px_3px_0_#040308] ${
                        active
                          ? "border-[#fef08a] bg-[#2a2248] text-[#fef08a]"
                          : "border-[#3a3258] bg-[#141122]/95 text-[#f8f4e6] hover:border-[#a89fc4]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Flag className="h-3 w-3 shrink-0" style={{ color: t.colors.accent }} />
                        <span className="font-data truncate text-[12px] font-bold uppercase">{t.name}</span>
                      </span>
                      <span className="font-data mt-0.5 block text-[10px] text-[#a89fc4] uppercase">
                        {t.laps}L * {km}KM * x{t.rewardMult.toFixed(1)}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="font-data text-center text-[11px] text-[#a89fc4] uppercase">
                {activeCar.name} * {activeCarMeta.classLabel} * {Math.round(activeCarMeta.topSpeedMps * 3.6)} KM/H
              </p>
            </div>
          ) : (
            <>
              <Segmented<GameMode>
                label="Race mode"
                value={mode}
                onChange={onSelectMode}
                options={[
                  { id: "gp", label: "GRAND PRIX" },
                  { id: "blitz", label: "BLITZ 60S" },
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

          {/* Primary start button */}
          <button
            type="button"
            onClick={isDrive ? onOpenDrive : waitingForHost ? onOpenOnline : onStart}
            aria-label={isDrive ? `Start Drive GP on ${activeDriveTrack.name}` : undefined}
            className={`group relative mt-0.5 flex w-full cursor-pointer items-center justify-center gap-2.5 overflow-hidden px-5 py-3.5 sm:py-4 ${
              !isDrive && waitingForHost
                ? "btn text-[#fef08a]"
                : "btn-gold"
            }`}
          >
            {(!waitingForHost || isDrive) && (
              <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-16 bg-white/25" />
            )}
            {!isDrive && waitingForHost ? (
              <Loader2 className="relative z-10 h-4 w-4 animate-spin" />
            ) : (
              <Play className="relative z-10 h-4 w-4 fill-current" />
            )}
            <span className="font-display relative z-10 text-xs font-bold tracking-[0.12em] uppercase sm:text-sm">
              {isDrive ? "START DRIVE GP" : waitingForHost ? "WAITING HOST" : onlineInRoom ? "START RACE" : "INSERT RACE"}
            </span>
            {!isDrive && !waitingForHost && (
              <kbd className="font-data absolute right-3 hidden border border-[#0b0914]/40 bg-[#0b0914]/15 px-1.5 py-0.5 text-[11px] font-bold text-[#0b0914] sm:block">
                ENT
              </kbd>
            )}
          </button>

          {/* 1V1 challenge entry (typing race) */}
          {!isDrive && onOpenDuel && (
            <button
              type="button"
              onClick={onOpenDuel}
              aria-label="Open 1v1 challenge — head-to-head duel by room code or invite link"
              className={`flex w-full cursor-pointer items-center justify-center gap-2 border-2 px-4 py-2.5 text-[12px] font-bold uppercase transition-colors ${
                onlineDuel
                  ? "border-[#fbbf24] bg-[#2a1f0b] text-[#fef08a]"
                  : "border-[#3a3258] bg-[#141122] text-[#f8f4e6] hover:border-[#fbbf24] hover:text-[#fef08a]"
              }`}
            >
              <Swords className="h-4 w-4 text-[#fbbf24]" />
              <span className="font-display tracking-[0.12em]">
                {onlineDuel ? "1V1 DUEL LIVE" : "1V1 CHALLENGE"}
              </span>
              <span className="font-data text-[10px] font-bold text-[#a89fc4] normal-case">
                head-to-head, no CPU
              </span>
            </button>
          )}

          {/* Compact status bar */}
          <div className="font-data flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-bold tracking-[0.06em] text-[#a89fc4] uppercase">
            <button
              type="button"
              onClick={onOpenScores}
              aria-label="Open race records and best scores"
              className="flex cursor-pointer items-center gap-1 whitespace-nowrap border border-transparent px-1.5 py-0.5 hover:border-[#fbbf24] hover:text-[#fef08a]"
            >
              <Trophy className="h-3 w-3 text-[#fbbf24]" />
              {bestScore > 0 ? `HI ${bestScore.toLocaleString()}` : "RECORDS"}
            </button>
            <span className="px-1 py-0.5 text-center text-[#a89fc4]/80">
              {isDrive
                ? `${activeDriveTrack.name} * ${activeDriveTrack.laps}L`
                : `${activeTier.label} * ${renderMode.toUpperCase()} * ${activePackLabel} * ${activeThemeLabel}${ghostEnabled ? " * GHOST" : ""}`}
            </span>
            <button
              type="button"
              onClick={onOpenOnline}
              aria-label="Open online multiplayer"
              className={`flex cursor-pointer items-center gap-1 whitespace-nowrap border border-transparent px-1.5 py-0.5 hover:border-[#34d399] hover:text-[#f8f4e6] ${
                onlineInRoom ? "text-[#34d399]" : ""
              }`}
            >
              {linking ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : networkOnline ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <WifiOff className="h-3 w-3 opacity-70" />
              )}
              {onlineInRoom ? `RM ${onlineRoomCode || `${onlinePlayers}/4`}` : onlineLabel}
            </button>
            {dailyAvailable && onClaimDaily && (
              <button
                type="button"
                onClick={onClaimDaily}
                className="btn-gold font-data flex cursor-pointer items-center gap-1 whitespace-nowrap px-2 py-0.5 text-[11px] font-bold uppercase"
              >
                <Gift className="h-3 w-3" /> +300 FREE
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
