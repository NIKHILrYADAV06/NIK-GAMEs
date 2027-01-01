import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Coins,
  Flag,
  Gauge,
  Loader2,
  Play,
  Radio,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { DriveGame, type DriveRaceResult } from "./drive/DriveGame";
import { loadCarTemplates } from "./drive/carModel";
import { loadTrackModels } from "./drive/trackModel";
import { QuickMatch, type QuickMatchStatus } from "./drive/matchmaking";
import { randomDriveRoomCode } from "./drive/net";
import { DRIVE_TRACKS, TrackCurve, getTrackById } from "./drive/tracks";
import { getCarById } from "./drive/cars";
import {
  applyCustomization,
  awardCoins,
  buyCar,
  claimDailyReward,
  dailyRewardAvailable,
  loadCustomization,
  loadDriveRecords,
  loadPrefs,
  loadWallet,
  recordRaceHistory,
  sanitizeDriverName,
  saveCustomization,
  saveDriveResult,
  savePrefs,
} from "./drive/storage";
import type { PlayerPrefs } from "./drive/storage";
import type { CarCustomization, DriveRecord, Wallet } from "./drive/types";
import { submitDriveScore } from "./cloud/supabase";
import { GarageModal } from "./components/GarageModal";
import { DashboardModal } from "./components/DashboardModal";
import { CarPreview } from "./components/CarPreview";
import { LoadingScreen } from "./components/LoadingScreen";
import { cn } from "./utils/cn";

/**
 * APEX GP — a racing-only game.
 * Offline Grands Prix vs AI, one-tap quick matches, private rooms and 1v1
 * duels, all on the shared 3D drive engine. Accounts/garage/records persist
 * locally and sync to Supabase global boards when signed in.
 */

interface InitialNet {
  code: string;
  host: boolean;
  duel: boolean;
  autoStart?: boolean;
}

function fmtTime(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec) || sec <= 0) return "—";
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m > 0 ? `${m}:${s.toFixed(1).padStart(4, "0")}` : `${s.toFixed(1)}s`;
}

export default function App() {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const prefsRef = useRef<PlayerPrefs>(initialPrefs);

  const [bootProgress, setBootProgress] = useState(0);
  const [bootLeaving, setBootLeaving] = useState(false);
  const [booted, setBooted] = useState(false);

  const [driverName, setDriverName] = useState(initialPrefs.name);
  const [carId, setCarId] = useState(initialPrefs.carId);
  const [driveTrackId, setDriveTrackId] = useState(initialPrefs.driveTrackId);
  const [muted, setMuted] = useState(initialPrefs.muted);
  const [wallet, setWallet] = useState<Wallet>(() => loadWallet());
  const [customization, setCustomization] = useState<CarCustomization>(() => loadCustomization());
  const [driveRecords, setDriveRecords] = useState<Record<string, DriveRecord>>(() =>
    loadDriveRecords()
  );

  const [screen, setScreen] = useState<"menu" | "race">("menu");
  const [showGarage, setShowGarage] = useState(false);
  const [showDashboard, setShowDashboard] = useState(false);
  const [initialNet, setInitialNet] = useState<InitialNet | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const [quick, setQuick] = useState<{
    duel: boolean;
    status: QuickMatchStatus;
    error?: string;
  } | null>(null);
  const quickRef = useRef<QuickMatch | null>(null);
  const clientIdRef = useRef(`drv-${Math.random().toString(16).slice(2, 10)}`);

  const persistPrefs = useCallback((patch: Partial<PlayerPrefs>) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    savePrefs(next);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  // Boot splash (~1s), then the menu. The GLB car models (~12 MB) start
  // loading now so the grid is modeled by the first race.
  useEffect(() => {
    void loadCarTemplates();
    void loadTrackModels();
    let progress = 0;
    let leaveTimer: number | null = null;
    const t = window.setInterval(() => {
      progress = Math.min(1, progress + 0.14);
      setBootProgress(progress);
      if (progress >= 1) {
        window.clearInterval(t);
        setBootLeaving(true);
        leaveTimer = window.setTimeout(() => setBooted(true), 450);
      }
    }, 90);
    return () => {
      window.clearInterval(t);
      if (leaveTimer !== null) window.clearTimeout(leaveTimer);
    };
  }, []);

  // Invite deep link: ?drive=CODE&duel=1 → straight into that room.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get("drive") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length >= 4) {
      setInitialNet({ code, host: false, duel: params.get("duel") !== null });
      setScreen("race");
      const url = new URL(window.location.href);
      url.searchParams.delete("drive");
      url.searchParams.delete("duel");
      window.history.replaceState(null, "", url.toString());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    return () => {
      quickRef.current?.cancel();
      quickRef.current = null;
    };
  }, []);

  const car = getCarById(carId);
  const livery = useMemo(
    () => applyCustomization(car.livery, customization),
    [car, customization]
  );
  const track = getTrackById(driveTrackId);
  const trackLengths = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of DRIVE_TRACKS) map.set(t.id, new TrackCurve(t).length);
    return map;
  }, []);

  const handleDriverNameChange = useCallback(
    (raw: string) => {
      setDriverName(raw);
      persistPrefs({ name: sanitizeDriverName(raw) });
    },
    [persistPrefs]
  );

  const handleSelectCar = useCallback(
    (id: string) => {
      if (!wallet.ownedCars.includes(id)) {
        setShowGarage(true);
        return;
      }
      setCarId(id);
      persistPrefs({ carId: id });
    },
    [wallet.ownedCars, persistPrefs]
  );

  const handleBuyCar = useCallback(
    (id: string) => {
      const { wallet: next, ok } = buyCar(id);
      setWallet(next);
      if (ok) {
        setCarId(id);
        persistPrefs({ carId: id });
        showToast(`${getCarById(id).name} added to your garage`);
      } else {
        showToast("Not enough coins — win races to earn more");
      }
    },
    [persistPrefs, showToast]
  );

  const handleCustomizationChange = useCallback((next: CarCustomization) => {
    setCustomization(next);
    saveCustomization(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      persistPrefs({ muted: next });
      return next;
    });
  }, [persistPrefs]);

  const handleClaimDaily = useCallback(() => {
    const { wallet: next, amount } = claimDailyReward();
    setWallet(next);
    if (amount > 0) showToast(`+${amount} daily coins`);
  }, [showToast]);

  const handleDriveRaceComplete = useCallback(
    (res: DriveRaceResult) => {
      setWallet(awardCoins(res.coinsEarned, { win: res.placement === 1 }));
      const { records, isBest } = saveDriveResult(res.trackId, res.timeSeconds, res.placement);
      setDriveRecords(records);
      recordRaceHistory({
        kind: "drive",
        title: getTrackById(res.trackId).name,
        detail: `${res.timeSeconds.toFixed(1)}s · ${res.overtakes} overtakes · ${res.nearMisses} near misses · +${res.coinsEarned} coins`,
        result: `P${res.placement}`,
        trackId: res.trackId,
        placement: res.placement,
        timeSeconds: res.timeSeconds,
      });
      void submitDriveScore({
        trackId: res.trackId,
        totalTimeSeconds: res.timeSeconds,
        placement: res.placement,
        carId: prefsRef.current.carId,
        driverName: prefsRef.current.name,
      });
      return { isBest };
    },
    []
  );

  const enterRace = useCallback((net: InitialNet | null) => {
    quickRef.current?.cancel();
    quickRef.current = null;
    setQuick(null);
    setInitialNet(net);
    setScreen("race");
  }, []);

  const startQuickMatch = useCallback(
    (duel: boolean) => {
      quickRef.current?.cancel();
      const mm = new QuickMatch({
        id: clientIdRef.current,
        name: sanitizeDriverName(prefsRef.current.name),
        carId: prefsRef.current.carId,
      });
      quickRef.current = mm;
      setQuick({ duel, status: "searching" });
      mm.search(duel, (status, detail) => {
        setQuick((prev) => (prev ? { ...prev, status, error: detail } : prev));
      })
        .then(({ code, isHost }) => {
          enterRace({ code, host: isHost, duel, autoStart: true });
          showToast(isHost ? "Opponent found — you host!" : "Opponent found — joining…");
        })
        .catch((err: Error) => {
          if (err.message === "cancelled") {
            setQuick(null);
          } else {
            setQuick((prev) =>
              prev
                ? {
                    ...prev,
                    status: "timeout",
                    error: "No racers in the queue right now. Try again, or host a private room below.",
                  }
                : prev
            );
          }
        });
    },
    [enterRace, showToast]
  );

  const cancelQuickMatch = useCallback(() => {
    quickRef.current?.cancel();
    quickRef.current = null;
    setQuick(null);
  }, []);

  const hostPrivateRoom = useCallback(
    (duel: boolean) => {
      enterRace({ code: randomDriveRoomCode(), host: true, duel });
    },
    [enterRace]
  );

  const joinPrivateRoom = useCallback(() => {
    const code = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length < 4) return;
    enterRace({ code, host: false, duel: false });
  }, [joinCode, enterRace]);

  const exitRace = useCallback(() => {
    setScreen("menu");
    setInitialNet(null);
    setDriveRecords(loadDriveRecords());
    setWallet(loadWallet());
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#0b0914] text-[#f8f4e6]">
      {screen === "menu" && (
        <div className="h-full overflow-y-auto">
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-3 px-3 py-4 sm:px-6 sm:py-6">
            {/* Header */}
            <header className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center border-2 border-[#fbbf24] bg-[#2a1f0b] text-[#fbbf24]">
                  <Flag className="h-5 w-5" />
                </span>
                <div>
                  <h1 className="font-display text-xl leading-none font-bold tracking-[0.08em] text-[#fef08a] sm:text-2xl">
                    APEX GP
                  </h1>
                  <p className="font-data mt-1 text-[10px] font-bold tracking-[0.2em] text-[#a89fc4] uppercase">
                    Racing · Offline &amp; Online
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-data flex items-center gap-1 border-2 border-[#fbbf24] bg-[#2a1f0b] px-2 py-1.5 text-[12px] font-bold text-[#fef08a]">
                  <Coins className="h-3.5 w-3.5" /> {wallet.coins.toLocaleString()}
                </span>
                {dailyRewardAvailable(wallet) && (
                  <button
                    type="button"
                    onClick={handleClaimDaily}
                    className="btn-gold font-data cursor-pointer px-2 py-1.5 text-[11px] font-bold uppercase"
                  >
                    +300 FREE
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? "Unmute" : "Mute"}
                  className="btn font-data flex h-8 w-8 cursor-pointer items-center justify-center uppercase"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDashboard(true)}
                  className="btn font-data flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold uppercase"
                >
                  <Gauge className="h-3.5 w-3.5" /> Account
                </button>
              </div>
            </header>

            {/* Driver + car */}
            <section className="panel flex items-center gap-3 p-3">
              <div className="h-12 w-28 shrink-0 sm:w-36">
                <CarPreview livery={livery} idSuffix="menu-car" />
              </div>
              <div className="min-w-0 flex-1">
                <label className="font-data block text-[10px] font-bold tracking-[0.16em] text-[#a89fc4] uppercase">
                  Driver name
                  <input
                    value={driverName}
                    onChange={(e) => handleDriverNameChange(e.target.value)}
                    placeholder="DRIVER"
                    maxLength={8}
                    aria-label="Driver name"
                    className="inset-panel font-display mt-1 w-full px-2.5 py-1.5 text-sm font-bold tracking-[0.14em] text-[#fef08a] uppercase outline-none placeholder:text-[#6c6487] focus:border-[#fef08a]"
                  />
                </label>
                <p className="font-data mt-1 truncate text-[10px] text-[#6c6487]">
                  {car.name} · {car.tagline}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGarage(true)}
                className="btn-gold font-display shrink-0 cursor-pointer px-3 py-2.5 text-[11px] font-bold uppercase"
              >
                Garage
              </button>
            </section>

            {/* Track select */}
            <section>
              <div className="mb-1.5 flex items-center justify-between px-0.5">
                <span className="font-data text-[11px] font-bold text-[#a89fc4] uppercase">
                  Circuit * {track.name} * {track.laps} laps
                </span>
                <span className="font-data text-[11px] font-bold text-[#fef08a]">
                  PB {fmtTime(driveRecords[track.id]?.bestTimeSeconds)}
                </span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {DRIVE_TRACKS.map((t) => {
                  const active = t.id === driveTrackId;
                  const lenKm = ((trackLengths.get(t.id) ?? 0) * t.laps) / 1000;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setDriveTrackId(t.id);
                        persistPrefs({ driveTrackId: t.id });
                      }}
                      aria-pressed={active}
                      className={cn(
                        "min-w-[118px] shrink-0 cursor-pointer border-2 px-2.5 py-2 text-left",
                        active
                          ? "border-[#fef08a] bg-[#2c244a]"
                          : "border-[#2a2342] bg-[#141122] hover:border-[#3a3258]"
                      )}
                    >
                      <span className="font-display block truncate text-[12px] font-bold text-[#f8f4e6] uppercase">
                        {t.name}
                      </span>
                      <span className="font-data mt-0.5 block text-[10px] text-[#a89fc4]">
                        {t.laps} laps * {lenKm.toFixed(1)} km
                      </span>
                      <span className="font-data mt-0.5 block text-[10px] font-bold text-[#fbbf24]">
                        PB {fmtTime(driveRecords[t.id]?.bestTimeSeconds)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Race actions */}
            <section className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => enterRace(null)}
                className="btn-gold font-display flex w-full cursor-pointer items-center justify-center gap-2 px-5 py-4 text-sm font-bold tracking-[0.12em] uppercase"
              >
                <Play className="h-5 w-5 fill-current" />
                Offline Grand Prix
                <span className="font-data text-[10px] font-bold normal-case opacity-80">
                  vs AI rivals
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => startQuickMatch(false)}
                  className="btn font-display flex cursor-pointer items-center justify-center gap-2 px-3 py-3 text-[12px] font-bold tracking-[0.1em] text-[#34d399] uppercase"
                >
                  <Users className="h-4 w-4" />
                  Quick Match
                </button>
                <button
                  type="button"
                  onClick={() => startQuickMatch(true)}
                  className="btn font-display flex cursor-pointer items-center justify-center gap-2 px-3 py-3 text-[12px] font-bold tracking-[0.1em] text-[#fef08a] uppercase"
                >
                  <Swords className="h-4 w-4 text-[#fbbf24]" />
                  Quick 1V1 Duel
                </button>
              </div>

              <div className="panel-dim p-2.5">
                <p className="font-data mb-2 flex items-center gap-1.5 text-[11px] font-bold text-[#a89fc4] uppercase">
                  <Radio className="h-3.5 w-3.5 text-[#34d399]" /> Private room — race your friends
                </p>
                <div className="flex flex-wrap items-stretch gap-1.5">
                  <button
                    type="button"
                    onClick={() => hostPrivateRoom(false)}
                    className="btn-gold font-display flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[11px] font-bold uppercase"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Host room
                  </button>
                  <button
                    type="button"
                    onClick={() => hostPrivateRoom(true)}
                    className="btn font-display flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[11px] font-bold text-[#fef08a] uppercase"
                  >
                    <Swords className="h-3.5 w-3.5 text-[#fbbf24]" /> Host 1V1 duel
                  </button>
                  <input
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        joinPrivateRoom();
                      }
                    }}
                    placeholder="CODE"
                    aria-label="Private room code"
                    className="inset-panel font-display min-w-[92px] flex-1 px-2.5 py-2 text-sm font-bold tracking-[0.18em] text-[#fef08a] uppercase outline-none placeholder:text-[#6c6487] focus:border-[#fef08a]"
                  />
                  <button
                    type="button"
                    onClick={joinPrivateRoom}
                    disabled={joinCode.length < 4}
                    className="btn font-data cursor-pointer px-3 py-2 text-[11px] font-bold uppercase disabled:opacity-40"
                  >
                    Join
                  </button>
                </div>
                <p className="font-data mt-2 text-[10px] leading-snug text-[#6c6487]">
                  Host a room, share the code or invite link from the lobby, and your friends
                  jump straight in. Duels are winner-takes-all, just two cars.
                </p>
              </div>
            </section>

            {/* Records strip */}
            <section className="mt-auto flex flex-wrap items-center justify-between gap-2 px-0.5 pb-1">
              <span className="font-data flex items-center gap-1.5 text-[11px] text-[#a89fc4]">
                <Trophy className="h-3.5 w-3.5 text-[#fbbf24]" />
                {Object.keys(driveRecords).length > 0
                  ? `${Object.keys(driveRecords).length} circuit${Object.keys(driveRecords).length === 1 ? "" : "s"} raced · ${wallet.races} career races · ${wallet.wins} wins`
                  : "No races yet — set your first circuit time!"}
              </span>
              <button
                type="button"
                onClick={() => setShowDashboard(true)}
                className="font-data cursor-pointer text-[11px] font-bold text-[#fbbf24] uppercase underline"
              >
                Records &amp; global boards
              </button>
            </section>

            <p className="font-data px-0.5 pb-2 text-center text-[10px] text-[#6c6487]">
              {typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches
                ? "On-screen pads to steer · nitro to boost"
                : "A/D steer · W gas · S brake · Space nitro · Esc pause"}
            </p>
          </div>
        </div>
      )}

      {screen === "race" && (
        <DriveGame
          driverName={sanitizeDriverName(driverName)}
          carId={carId}
          livery={livery}
          rimHex={customization.rim}
          ownedCars={wallet.ownedCars}
          coins={wallet.coins}
          muted={muted}
          trackId={driveTrackId}
          onTrackChange={(id) => {
            setDriveTrackId(id);
            persistPrefs({ driveTrackId: id });
          }}
          onToggleMute={handleToggleMute}
          onSelectCar={handleSelectCar}
          onOpenGarage={() => setShowGarage(true)}
          onOpenRecords={() => setShowDashboard(true)}
          onExit={exitRace}
          onRaceComplete={handleDriveRaceComplete}
          initialNet={initialNet}
        />
      )}

      {showGarage && (
        <GarageModal
          carId={carId}
          coins={wallet.coins}
          ownedCars={wallet.ownedCars}
          customization={customization}
          onSelectCar={handleSelectCar}
          onBuyCar={handleBuyCar}
          onCustomizationChange={handleCustomizationChange}
          onClose={() => setShowGarage(false)}
        />
      )}

      {showDashboard && (
        <DashboardModal
          driverName={driverName}
          onDriverNameChange={handleDriverNameChange}
          onClose={() => setShowDashboard(false)}
        />
      )}

      {/* Quick-match searching overlay */}
      {quick && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Finding a race"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0914]/84 px-3 py-4"
        >
          <div className="panel animate-modal-rise w-full max-w-sm overflow-hidden">
            <div className="checkered-flag h-2.5 w-full border-b-2 border-[#f8f4e6]" />
            <div className="flex flex-col items-center gap-3 px-5 py-6 text-center">
              {quick.status === "searching" ? (
                <>
                  <Loader2 className="h-8 w-8 animate-spin text-[#fbbf24]" />
                  <p className="font-display text-sm font-bold tracking-[0.14em] text-[#fef08a] uppercase">
                    {quick.duel ? "Searching for a challenger…" : "Searching for racers…"}
                  </p>
                  <p className="font-data text-[11px] leading-snug text-[#a89fc4]">
                    {quick.duel
                      ? "Another driver looking for a 1v1 duel will pair with you instantly."
                      : "You'll join the first racer looking for a match. The host launches when everyone's in."}
                  </p>
                  <button
                    type="button"
                    onClick={cancelQuickMatch}
                    className="btn font-data mt-1 cursor-pointer px-4 py-2 text-[11px] font-bold uppercase"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <Users className="h-8 w-8 text-[#a89fc4]" />
                  <p className="font-display text-sm font-bold tracking-[0.14em] text-[#f8f4e6] uppercase">
                    No racers found
                  </p>
                  <p className="font-data text-[11px] leading-snug text-[#a89fc4]">
                    {quick.error ?? "The queue is quiet right now."}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => startQuickMatch(quick.duel)}
                      className="btn-gold font-display cursor-pointer px-4 py-2 text-[11px] font-bold uppercase"
                    >
                      Search again
                    </button>
                    <button
                      type="button"
                      onClick={cancelQuickMatch}
                      className="btn font-data cursor-pointer px-4 py-2 text-[11px] font-bold uppercase"
                    >
                      Back
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-3">
          <p className="panel font-data animate-modal-rise flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold text-[#fef08a]">
            <Coins className="h-3.5 w-3.5 text-[#fbbf24]" />
            {toast}
          </p>
        </div>
      )}

      {!booted && (
        <LoadingScreen
          progress={bootProgress}
          leaving={bootLeaving}
          carId={carId}
          credit="OFFLINE GP · QUICK MATCH · 1V1 DUELS"
        />
      )}

    </main>
  );
}
