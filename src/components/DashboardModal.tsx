import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Coins,
  Flag,
  Gauge,
  Globe,
  History,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Target,
  Timer,
  Trophy,
  User,
  X,
} from "lucide-react";
import { DIFFICULTIES, DIFFICULTY_ORDER } from "../game/constants";
import {
  loadDriveRecords,
  loadGhostRun,
  loadHighScores,
  loadRaceHistory,
  loadWallet,
  sanitizeDriverName,
} from "../game/storage";
import { DRIVE_TRACKS, getTrackById } from "../drive/tracks";
import type { DifficultyId, GameMode } from "../game/types";
import {
  CloudError,
  fetchDriveLeaderboard,
  fetchTypingLeaderboard,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  submitDriveScore,
  submitTypingScore,
  upsertDriverProfile,
  type DriveLeaderRow,
  type TypingLeaderRow,
} from "../cloud/supabase";
import { useCloudSession } from "../cloud/useCloudSession";
import { cn } from "../utils/cn";

interface DashboardModalProps {
  driverName: string;
  onDriverNameChange: (name: string) => void;
  onClose: () => void;
}

type TabId = "dashboard" | "records" | "global" | "account";

const TABS: Array<{ id: TabId; label: string; icon: ReactNode }> = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
  { id: "records", label: "High Records", icon: <Trophy className="h-3.5 w-3.5" /> },
  { id: "global", label: "Global", icon: <Globe className="h-3.5 w-3.5" /> },
  { id: "account", label: "Account", icon: <User className="h-3.5 w-3.5" /> },
];

function fmtDriveTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "—";
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

function fmtDate(value: number | string): string {
  const d = typeof value === "number" ? new Date(value) : new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "2-digit" });
}

function rankClass(idx: number): string {
  if (idx === 0) return "text-[#fbbf24]";
  if (idx === 1) return "text-slate-200";
  if (idx === 2) return "text-orange-300";
  return "text-[#a89fc4]";
}

function SectionTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h3 className="font-display flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-[#fef08a] uppercase">
      {icon}
      {children}
    </h3>
  );
}

function CloudSetupPanel() {
  return (
    <div className="inset-panel space-y-2 px-4 py-3 text-[12px] leading-relaxed text-[#a89fc4]">
      <p className="font-display text-[#fef08a]">GLOBAL RECORDS ARE NOT CONNECTED YET</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Create a free project at supabase.com.</li>
        <li>In its SQL Editor, run the contents of <code className="text-[#f8f4e6]">supabase/schema.sql</code> from this repo.</li>
        <li>Copy the Project URL + anon key from Project Settings → API.</li>
        <li>
          Set <code className="text-[#f8f4e6]">VITE_SUPABASE_URL</code> and{" "}
          <code className="text-[#f8f4e6]">VITE_SUPABASE_ANON_KEY</code> in your host
          (GitHub secrets / Netlify / Vercel env), then redeploy.
        </li>
      </ol>
      <p>
        Full walkthrough: <code className="text-[#f8f4e6]">docs/supabase-setup.md</code>. Your
        dashboard and records on this device keep working in the meantime.
      </p>
    </div>
  );
}

export function DashboardModal({ driverName, onDriverNameChange, onClose }: DashboardModalProps) {
  const { configured, user } = useCloudSession();
  const [tab, setTab] = useState<TabId>("dashboard");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  /* ---------------------------- local data ---------------------------- */
  const wallet = useMemo(() => loadWallet(), []);
  const ownScores = useMemo(
    () => loadHighScores().filter((e) => !e.isCpu),
    []
  );
  const driveRecords = useMemo(() => loadDriveRecords(), []);
  const history = useMemo(() => loadRaceHistory(), []);

  const bestWpm = ownScores.reduce((m, e) => Math.max(m, e.wpm), 0);
  const bestAcc = ownScores.reduce((m, e) => Math.max(m, e.accuracy), 0);
  const driveRaceList = Object.values(driveRecords);
  const driveRaces = driveRaceList.reduce((s, r) => s + r.races, 0);
  const driveWins = driveRaceList.reduce((s, r) => s + r.wins, 0);
  const bestDriveTime = driveRaceList.reduce<number>(
    (m, r) => (r.bestTimeSeconds !== null && r.bestTimeSeconds > 0 ? Math.min(m, r.bestTimeSeconds) : m),
    Number.POSITIVE_INFINITY
  );

  const combos = useMemo(
    () =>
      (["gp", "blitz"] as GameMode[]).flatMap((mode) =>
        DIFFICULTY_ORDER.map((difficulty) => ({ mode, difficulty }))
      ),
    []
  );

  const bestFor = (mode: GameMode, difficulty: DifficultyId) =>
    ownScores
      .filter((e) => e.mode === mode && e.difficulty === difficulty)
      .sort((a, b) => b.score - a.score)[0] ?? null;

  const stats: Array<{ icon: ReactNode; label: string; value: string; sub?: string }> = [
    { icon: <Flag className="h-4 w-4 text-[#38bdf8]" />, label: "TYPING RACES", value: wallet.races.toLocaleString() },
    { icon: <Trophy className="h-4 w-4 text-[#fbbf24]" />, label: "TYPING WINS", value: wallet.wins.toLocaleString() },
    { icon: <Coins className="h-4 w-4 text-[#fbbf24]" />, label: "COINS", value: wallet.coins.toLocaleString() },
    { icon: <Gauge className="h-4 w-4 text-[#34d399]" />, label: "BEST WPM", value: bestWpm > 0 ? String(Math.round(bestWpm)) : "—" },
    { icon: <Target className="h-4 w-4 text-[#34d399]" />, label: "BEST ACCURACY", value: bestAcc > 0 ? `${Math.round(bestAcc)}%` : "—" },
    { icon: <Flag className="h-4 w-4 text-[#f97316]" />, label: "DRIVE RACES", value: driveRaces.toLocaleString() },
    { icon: <Trophy className="h-4 w-4 text-[#f97316]" />, label: "DRIVE WINS", value: driveWins.toLocaleString() },
    {
      icon: <Timer className="h-4 w-4 text-[#f97316]" />,
      label: "BEST DRIVE TIME",
      value: Number.isFinite(bestDriveTime) ? fmtDriveTime(bestDriveTime) : "—",
    },
  ];

  /* ------------------------------ account ------------------------------ */
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nameInput, setNameInput] = useState(driverName);
  const [profileName, setProfileName] = useState(driverName);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const handleAuth = async (ev: FormEvent) => {
    ev.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      if (authMode === "signup") {
        const cleanName = sanitizeDriverName(nameInput || driverName);
        const res = await signUpWithEmail(email, password, cleanName);
        onDriverNameChange(cleanName);
        setProfileName(cleanName);
        if (res.confirmationRequired) {
          setAuthNotice(
            "Account created — check your email to confirm it, then sign in below."
          );
        } else {
          setAuthNotice("Account created and signed in. Your future results will post to the global board.");
          try {
            await upsertDriverProfile(cleanName);
          } catch {
            // Profile row also auto-creates via a DB trigger; name sync is best effort.
          }
        }
      } else {
        await signInWithEmail(email, password);
        setAuthNotice("Signed in. New results will post to the global board.");
      }
    } catch (err) {
      setAuthError(
        err instanceof CloudError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Something went wrong. Please try again."
      );
    } finally {
      setAuthBusy(false);
    }
  };
  const handleSaveProfileName = async (ev: FormEvent) => {
    ev.preventDefault();
    const cleanName = sanitizeDriverName(profileName);
    setProfileName(cleanName);
    onDriverNameChange(cleanName);
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      await upsertDriverProfile(cleanName);
      setAuthNotice("Driver name saved to your cloud profile.");
    } catch (err) {
      setAuthError(
        err instanceof CloudError ? err.message : "Could not save your driver name."
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    setAuthNotice("Signed out. Your local records stay on this device.");
    setAuthError(null);
  };

  /* ------------------------------ global ------------------------------- */
  const [gKind, setGKind] = useState<"typing" | "drive">("typing");
  const [gMode, setGMode] = useState<GameMode>("gp");
  const [gDiff, setGDiff] = useState<DifficultyId>("gt");
  const [gTrack, setGTrack] = useState(DRIVE_TRACKS[0]?.id ?? "riviera");
  const [gNonce, setGNonce] = useState(0);
  const [typingRows, setTypingRows] = useState<TypingLeaderRow[]>([]);
  const [driveRows, setDriveRows] = useState<DriveLeaderRow[]>([]);
  const [gLoading, setGLoading] = useState(false);
  const [gError, setGError] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!configured || tab !== "global") return;
    let cancelled = false;
    setGLoading(true);
    setGError(null);
    const load = gKind === "typing"
      ? fetchTypingLeaderboard(gMode, gDiff).then((rows) => {
          if (!cancelled) setTypingRows(rows);
        })
      : fetchDriveLeaderboard(gTrack).then((rows) => {
          if (!cancelled) setDriveRows(rows);
        });
    load
      .catch((err: unknown) => {
        if (!cancelled) {
          setGError(
            err instanceof CloudError
              ? err.message
              : "Could not load the global leaderboard. Check your connection and try again."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setGLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [configured, tab, gKind, gMode, gDiff, gTrack, gNonce]);

  const syncLocalBests = async () => {
    setSyncBusy(true);
    setSyncMsg(null);
    let synced = 0;
    for (const { mode, difficulty } of combos) {
      const best = bestFor(mode, difficulty);
      if (!best) continue;
      const ok = await submitTypingScore({
        mode: best.mode,
        difficulty: best.difficulty,
        score: best.score,
        wpm: best.wpm,
        accuracy: best.accuracy,
        timeSeconds: best.timeSeconds,
        distanceMeters: best.distanceMeters,
        placement: best.placement,
        carId: "",
        driverName,
      });
      if (ok) synced += 1;
    }
    for (const record of driveRaceList) {
      if (record.bestTimeSeconds === null) continue;
      const ok = await submitDriveScore({
        trackId: record.trackId,
        totalTimeSeconds: record.bestTimeSeconds,
        placement: null,
        carId: "",
        driverName,
      });
      if (ok) synced += 1;
    }
    setSyncBusy(false);
    setSyncMsg(
      synced > 0
        ? `Synced ${synced} record${synced === 1 ? "" : "s"} to the global board.`
        : "Nothing was synced — make sure you are signed in, then try again."
    );
    setGNonce((n) => n + 1);
  };

  /* ------------------------------- render ------------------------------ */
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="User dashboard"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="panel animate-modal-rise flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="checkered-flag h-2.5 w-full shrink-0 border-b-2 border-[#f8f4e6]" aria-hidden />

        <div className="flex items-center gap-2 border-b border-[#3a3258] bg-[#1b162d] px-4 py-3">
          <span className="inset-panel flex h-8 w-8 items-center justify-center text-[#fbbf24]">
            <LayoutDashboard className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display truncate text-sm font-bold text-[#fef08a] uppercase">
              User Dashboard
            </h2>
            <p className="font-data truncate text-[11px] text-[#a89fc4]">
              {user?.email ? `Signed in as ${user.email}` : "Local profile on this device"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard"
            className="btn tap-icon-sm flex h-8 w-8 cursor-pointer items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-[#3a3258] px-3 py-2" role="tablist" aria-label="Dashboard sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "font-data flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold tracking-[0.08em] uppercase",
                tab === t.id ? "btn-gold" : "btn"
              )}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {tab === "dashboard" && (
            <div className="space-y-4">
              <div className="inset-panel flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="font-display flex h-12 w-12 items-center justify-center rounded-full bg-[#f59e0b] text-lg font-bold text-[#0b0914]">
                  {sanitizeDriverName(driverName).slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display truncate text-base font-bold text-[#f8f4e6] uppercase">
                    {sanitizeDriverName(driverName)}
                  </p>
                  <p className="font-data text-[11px] text-[#a89fc4]">
                    {user
                      ? `Cloud account connected · ID #${user.id.slice(0, 8).toUpperCase()}`
                      : configured
                        ? "Guest profile — sign in on the Account tab to post global records."
                        : "Guest profile — cloud records are not configured on this site yet."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {stats.map((s) => (
                  <div key={s.label} className="inset-panel px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      {s.icon}
                      <span className="font-data text-[10px] font-bold tracking-[0.1em] text-[#a89fc4] uppercase">
                        {s.label}
                      </span>
                    </div>
                    <p className="font-display mt-1 text-lg leading-none text-[#f8f4e6]">{s.value}</p>
                    {s.sub && <p className="font-data mt-1 text-[10px] text-[#6c6487]">{s.sub}</p>}
                  </div>
                ))}
              </div>

              <section className="space-y-2">
                <SectionTitle icon={<Trophy className="h-3.5 w-3.5" />}>Personal bests</SectionTitle>
                <div className="inset-panel divide-y divide-[#3a3258]/60">
                  {combos.map(({ mode, difficulty }) => {
                    const best = bestFor(mode, difficulty);
                    const ghost = loadGhostRun(mode, difficulty);
                    return (
                      <div key={`${mode}-${difficulty}`} className="flex items-center gap-2 px-3 py-2">
                        <span className="font-data w-24 shrink-0 text-[11px] font-bold text-[#f8f4e6] uppercase">
                          {mode === "gp" ? "Grand Prix" : "Blitz"} · {DIFFICULTIES[difficulty].label}
                        </span>
                        <span className="font-data min-w-0 flex-1 truncate text-[11px] text-[#a89fc4]">
                          {best
                            ? `${best.score.toLocaleString()} pts · ${Math.round(best.wpm)} WPM · ${Math.round(best.accuracy)}% acc`
                            : "No record yet"}
                        </span>
                        <span
                          className={cn(
                            "font-data shrink-0 border px-1.5 py-0.5 text-[10px] font-bold uppercase",
                            ghost
                              ? "border-[#38bdf8] text-[#7dd3fc]"
                              : "border-[#3a3258] text-[#6c6487]"
                          )}
                        >
                          {ghost ? "PB ghost set" : "No ghost"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-2">
                <SectionTitle icon={<Flag className="h-3.5 w-3.5" />}>Drive GP records</SectionTitle>
                {driveRaceList.length === 0 ? (
                  <p className="inset-panel font-data px-3 py-2.5 text-[12px] text-[#a89fc4]">
                    No Drive GP races yet — finish a race and your best times will appear here.
                  </p>
                ) : (
                  <div className="inset-panel divide-y divide-[#3a3258]/60">
                    {driveRaceList
                      .slice()
                      .sort((a, b) => a.trackId.localeCompare(b.trackId))
                      .map((r) => (
                        <div key={r.trackId} className="flex items-center gap-2 px-3 py-2">
                          <span className="font-data min-w-0 flex-1 truncate text-[11px] font-bold text-[#f8f4e6] uppercase">
                            {getTrackById(r.trackId).name}
                          </span>
                          <span className="font-data text-[11px] text-[#a89fc4]">
                            {r.races} race{r.races === 1 ? "" : "s"} · {r.wins} win{r.wins === 1 ? "" : "s"}
                          </span>
                          <span className="font-data w-16 text-right text-[11px] font-bold text-[#fef08a]">
                            {r.bestTimeSeconds !== null ? fmtDriveTime(r.bestTimeSeconds) : "—"}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </section>

              <section className="space-y-2 pb-1">
                <SectionTitle icon={<History className="h-3.5 w-3.5" />}>Recent races</SectionTitle>
                {history.length === 0 ? (
                  <p className="inset-panel font-data px-3 py-2.5 text-[12px] text-[#a89fc4]">
                    Nothing here yet — finish a Typing GP or Drive GP race and it will show up in your history.
                  </p>
                ) : (
                  <div className="inset-panel divide-y divide-[#3a3258]/60">
                    {history.slice(0, 10).map((h) => (
                      <div key={h.id} className="flex items-center gap-2 px-3 py-2">
                        <span className={cn("h-2 w-2 shrink-0 rounded-full", h.kind === "drive" ? "bg-[#f97316]" : "bg-[#38bdf8]")} />
                        <div className="min-w-0 flex-1">
                          <p className="font-data truncate text-[11px] font-bold text-[#f8f4e6] uppercase">{h.title}</p>
                          <p className="font-data truncate text-[11px] text-[#a89fc4]">{h.detail}</p>
                        </div>
                        <span className="font-data shrink-0 border border-[#3a3258] px-1.5 py-0.5 text-[10px] font-bold text-[#fef08a] uppercase">
                          {h.result}
                        </span>
                        <span className="font-data hidden w-14 shrink-0 text-right text-[10px] text-[#6c6487] sm:block">
                          {fmtDate(h.ts)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === "records" && (
            <div className="space-y-3">
              <SectionTitle icon={<Trophy className="h-3.5 w-3.5" />}>Your high records (this device)</SectionTitle>
              {ownScores.length === 0 ? (
                <p className="inset-panel font-data px-3 py-3 text-[12px] text-[#a89fc4]">
                  No records yet — finish a race to set your first high score.
                </p>
              ) : (
                <div className="inset-panel overflow-x-auto">
                  <div className="min-w-[460px] divide-y divide-[#3a3258]/60">
                    <div className="font-data grid grid-cols-[5rem_1fr_5rem_4.5rem_4rem_3rem] gap-2 px-3 py-2 text-[10px] font-bold tracking-[0.12em] text-[#6c6487] uppercase">
                      <span>Date</span>
                      <span>Event</span>
                      <span className="text-right">Points</span>
                      <span className="text-right">WPM</span>
                      <span className="text-right">Acc</span>
                      <span className="text-right">Pos</span>
                    </div>
                    {ownScores.map((e) => (
                      <div
                        key={e.id}
                        className="font-data grid grid-cols-[5rem_1fr_5rem_4.5rem_4rem_3rem] gap-2 px-3 py-1.5 text-[11px] text-[#f8f4e6]"
                      >
                        <span className="text-[#a89fc4]">{fmtDate(e.createdAt)}</span>
                        <span className="truncate uppercase">
                          {e.mode === "gp" ? "Grand Prix" : "Blitz"} · {DIFFICULTIES[e.difficulty].label}
                        </span>
                        <span className="text-right font-bold text-[#fef08a]">{e.score.toLocaleString()}</span>
                        <span className="text-right">{Math.round(e.wpm)}</span>
                        <span className="text-right">{Math.round(e.accuracy)}%</span>
                        <span className="text-right text-[#a89fc4]">{e.placement ? `P${e.placement}` : "—"}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <p className="font-data text-[11px] leading-relaxed text-[#6c6487]">
                These are your own records stored on this device. Sign in on the Account tab and
                use “Sync my local bests” on the Global tab to publish your bests worldwide.
              </p>
            </div>
          )}

          {tab === "global" && (
            <div className="space-y-3">
              <SectionTitle icon={<Globe className="h-3.5 w-3.5" />}>Global high records</SectionTitle>
              {!configured ? (
                <CloudSetupPanel />
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setGKind("typing")}
                      className={cn("font-data cursor-pointer px-3 py-1.5 text-[11px] font-bold uppercase", gKind === "typing" ? "btn-gold" : "btn")}
                    >
                      Typing GP
                    </button>
                    <button
                      type="button"
                      onClick={() => setGKind("drive")}
                      className={cn("font-data cursor-pointer px-3 py-1.5 text-[11px] font-bold uppercase", gKind === "drive" ? "btn-gold" : "btn")}
                    >
                      Drive GP
                    </button>
                    {gKind === "typing" ? (
                      <>
                        <select
                          aria-label="Leaderboard mode"
                          value={gMode}
                          onChange={(e) => setGMode(e.target.value as GameMode)}
                          className="font-data cursor-pointer bg-[#141122] px-2 py-1.5 text-[11px] font-bold text-[#f8f4e6] uppercase outline-none"
                        >
                          <option value="gp">Grand Prix</option>
                          <option value="blitz">Blitz</option>
                        </select>
                        <select
                          aria-label="Leaderboard difficulty"
                          value={gDiff}
                          onChange={(e) => setGDiff(e.target.value as DifficultyId)}
                          className="font-data cursor-pointer bg-[#141122] px-2 py-1.5 text-[11px] font-bold text-[#f8f4e6] uppercase outline-none"
                        >
                          {DIFFICULTY_ORDER.map((id) => (
                            <option key={id} value={id}>{DIFFICULTIES[id].label}</option>
                          ))}
                        </select>
                      </>
                    ) : (
                      <select
                        aria-label="Leaderboard track"
                        value={gTrack}
                        onChange={(e) => setGTrack(e.target.value)}
                        className="font-data cursor-pointer bg-[#141122] px-2 py-1.5 text-[11px] font-bold text-[#f8f4e6] uppercase outline-none"
                      >
                        {DRIVE_TRACKS.map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => setGNonce((n) => n + 1)}
                      aria-label="Refresh global leaderboard"
                      className="btn tap-icon-sm flex h-8 w-8 cursor-pointer items-center justify-center"
                    >
                      <RefreshCw className={cn("h-3.5 w-3.5", gLoading && "animate-spin")} />
                    </button>
                    {user && (
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={() => void syncLocalBests()}
                        className="btn-gold font-data flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase disabled:opacity-60"
                      >
                        {syncBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                        Sync my local bests
                      </button>
                    )}
                  </div>

                  {!user && (
                    <p className="font-data text-[11px] text-[#a89fc4]">
                      You are browsing as a guest — sign in on the Account tab to publish your records here.
                    </p>
                  )}
                  {syncMsg && (
                    <p className="font-data text-[11px] font-bold text-[#34d399] uppercase">{syncMsg}</p>
                  )}

                  {gLoading ? (
                    <p className="inset-panel font-data flex items-center gap-2 px-3 py-3 text-[12px] text-[#a89fc4]">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading the global board…
                    </p>
                  ) : gError ? (
                    <div className="inset-panel space-y-1 px-3 py-3">
                      <p className="font-data text-[12px] font-bold text-[#fecaca]">{gError}</p>
                      <p className="font-data text-[11px] text-[#a89fc4]">
                        If this mentions a missing table or view, run <code className="text-[#f8f4e6]">supabase/schema.sql</code> in your Supabase SQL Editor, then refresh.
                      </p>
                    </div>
                  ) : gKind === "typing" ? (
                    typingRows.length === 0 ? (
                      <p className="inset-panel font-data px-3 py-3 text-[12px] text-[#a89fc4]">
                        No records on this board yet — be the first to set one.
                      </p>
                    ) : (
                      <div className="inset-panel divide-y divide-[#3a3258]/60">
                        {typingRows.map((r, idx) => (
                          <div key={`${r.userId}-${idx}`} className={cn("flex items-center gap-2 px-3 py-2", user && r.userId === user.id && "bg-[#fbbf24]/10")}>
                            <span className={cn("font-display w-7 shrink-0 text-sm font-bold", rankClass(idx))}>#{idx + 1}</span>
                            <span className="font-data min-w-0 flex-1 truncate text-[12px] font-bold text-[#f8f4e6] uppercase">
                              {r.driverName}
                              {user && r.userId === user.id && <span className="ml-1.5 text-[#fbbf24]">(YOU)</span>}
                            </span>
                            <span className="font-data hidden text-[11px] text-[#a89fc4] sm:block">
                              {Math.round(r.wpm)} WPM · {Math.round(r.accuracy)}%
                            </span>
                            <span className="font-data shrink-0 text-[12px] font-bold text-[#fef08a]">{Math.round(r.score).toLocaleString()} pts</span>
                            <span className="font-data hidden w-16 shrink-0 text-right text-[10px] text-[#6c6487] md:block">{fmtDate(r.createdAt)}</span>
                          </div>
                        ))}
                      </div>
                    )
                  ) : driveRows.length === 0 ? (
                    <p className="inset-panel font-data px-3 py-3 text-[12px] text-[#a89fc4]">
                      No finish times on this track yet — be the first to set one.
                    </p>
                  ) : (
                    <div className="inset-panel divide-y divide-[#3a3258]/60">
                      {driveRows.map((r, idx) => (
                        <div key={`${r.userId}-${idx}`} className={cn("flex items-center gap-2 px-3 py-2", user && r.userId === user.id && "bg-[#fbbf24]/10")}>
                          <span className={cn("font-display w-7 shrink-0 text-sm font-bold", rankClass(idx))}>#{idx + 1}</span>
                          <span className="font-data min-w-0 flex-1 truncate text-[12px] font-bold text-[#f8f4e6] uppercase">
                            {r.driverName}
                            {user && r.userId === user.id && <span className="ml-1.5 text-[#fbbf24]">(YOU)</span>}
                          </span>
                          {r.placement && (
                            <span className="font-data shrink-0 border border-[#3a3258] px-1.5 py-0.5 text-[10px] font-bold text-[#a89fc4]">
                              P{r.placement}
                            </span>
                          )}
                          <span className="font-data shrink-0 text-[12px] font-bold text-[#fef08a]">{fmtDriveTime(r.totalTimeSec)}</span>
                          <span className="font-data hidden w-16 shrink-0 text-right text-[10px] text-[#6c6487] md:block">{fmtDate(r.createdAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === "account" && (
            <div className="space-y-3">
              <SectionTitle icon={<User className="h-3.5 w-3.5" />}>Account</SectionTitle>
              {!configured ? (
                <CloudSetupPanel />
              ) : user ? (
                <>
                  <div className="inset-panel space-y-1 px-4 py-3">
                    <p className="font-data text-[12px] text-[#a89fc4]">
                      Signed in as <span className="font-bold text-[#f8f4e6]">{user.email}</span>
                    </p>
                    <p className="font-data text-[11px] text-[#6c6487]">
                      Player ID #{user.id.slice(0, 8).toUpperCase()} · your finished races submit to the global board automatically.
                    </p>
                  </div>
                  <form onSubmit={handleSaveProfileName} className="inset-panel space-y-2 px-4 py-3">
                    <label htmlFor="dashboard-driver-name" className="font-data block text-[11px] font-bold tracking-[0.1em] text-[#a89fc4] uppercase">
                      Driver name (shown on global boards)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="dashboard-driver-name"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value.toUpperCase())}
                        maxLength={12}
                        autoComplete="nickname"
                        className="font-data min-w-0 flex-1 bg-transparent px-1 py-1.5 text-sm font-bold text-[#fef08a] uppercase outline-none"
                      />
                      <button type="submit" disabled={authBusy} className="btn-gold font-data cursor-pointer px-3 py-1.5 text-[11px] font-bold uppercase disabled:opacity-60">
                        Save
                      </button>
                    </div>
                  </form>
                  {authNotice && <p className="font-data text-[12px] font-bold text-[#34d399]">{authNotice}</p>}
                  {authError && <p className="font-data text-[12px] font-bold text-[#fecaca]">{authError}</p>}
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="btn font-data flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[11px] font-bold text-[#fecaca] uppercase"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                </>
              ) : (
                <>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setAuthMode("signin"); setAuthError(null); }}
                      className={cn("font-data cursor-pointer px-3 py-1.5 text-[11px] font-bold uppercase", authMode === "signin" ? "btn-gold" : "btn")}
                    >
                      Sign in
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAuthMode("signup"); setAuthError(null); }}
                      className={cn("font-data cursor-pointer px-3 py-1.5 text-[11px] font-bold uppercase", authMode === "signup" ? "btn-gold" : "btn")}
                    >
                      Create account
                    </button>
                  </div>
                  <form onSubmit={handleAuth} className="inset-panel space-y-2.5 px-4 py-3">
                    {authMode === "signup" && (
                      <div>
                        <label htmlFor="dashboard-signup-name" className="font-data mb-1 block text-[11px] font-bold tracking-[0.1em] text-[#a89fc4] uppercase">
                          Driver name
                        </label>
                        <div className="inset-panel flex items-center gap-2 px-2.5">
                          <User className="h-4 w-4 shrink-0 text-[#6c6487]" />
                          <input
                            id="dashboard-signup-name"
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value.toUpperCase())}
                            maxLength={12}
                            autoComplete="nickname"
                            className="font-data min-w-0 flex-1 bg-transparent py-2 text-sm text-[#f8f4e6] outline-none"
                          />
                        </div>
                      </div>
                    )}
                    <div>
                      <label htmlFor="dashboard-email" className="font-data mb-1 block text-[11px] font-bold tracking-[0.1em] text-[#a89fc4] uppercase">
                        Email
                      </label>
                      <div className="inset-panel flex items-center gap-2 px-2.5">
                        <Mail className="h-4 w-4 shrink-0 text-[#6c6487]" />
                        <input
                          id="dashboard-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          autoComplete="email"
                          placeholder="you@example.com"
                          className="font-data min-w-0 flex-1 bg-transparent py-2 text-sm text-[#f8f4e6] outline-none placeholder:text-[#6c6487]"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="dashboard-password" className="font-data mb-1 block text-[11px] font-bold tracking-[0.1em] text-[#a89fc4] uppercase">
                        Password
                      </label>
                      <div className="inset-panel flex items-center gap-2 px-2.5">
                        <Lock className="h-4 w-4 shrink-0 text-[#6c6487]" />
                        <input
                          id="dashboard-password"
                          type="password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                          placeholder="At least 6 characters"
                          className="font-data min-w-0 flex-1 bg-transparent py-2 text-sm text-[#f8f4e6] outline-none placeholder:text-[#6c6487]"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="btn-gold font-data flex w-full cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-[12px] font-bold tracking-[0.1em] uppercase disabled:opacity-60"
                    >
                      {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                      {authMode === "signup" ? "Create account" : "Sign in"}
                    </button>
                  </form>
                  {authNotice && <p className="font-data text-[12px] font-bold text-[#34d399]">{authNotice}</p>}
                  {authError && <p className="font-data text-[12px] font-bold text-[#fecaca]">{authError}</p>}
                  <p className="font-data text-[11px] leading-relaxed text-[#6c6487]">
                    Accounts are handled by Supabase Auth. Records you submit are tied to your
                    account — other players cannot edit or delete them.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
