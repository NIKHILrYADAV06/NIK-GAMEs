import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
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
  Timer,
  Trophy,
  User,
  X,
} from "lucide-react";
import { DRIVE_TRACKS, getTrackById } from "../drive/tracks";
import {
  loadDriveRecords,
  loadRaceHistory,
  loadWallet,
  sanitizeDriverName,
} from "../drive/storage";
import {
  CloudError,
  fetchDriveLeaderboard,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  submitDriveScore,
  upsertDriverProfile,
  type DriveLeaderRow,
} from "../cloud/supabase";
import { useCloudSession } from "../cloud/useCloudSession";
import { cn } from "../utils/cn";

interface DashboardModalProps {
  driverName: string;
  onDriverNameChange: (name: string) => void;
  onClose: () => void;
}

type TabId = "dashboard" | "global" | "account";

const TABS: Array<{ id: TabId; label: string; icon: ReactNode }> = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
  { id: "global", label: "Global Records", icon: <Globe className="h-3.5 w-3.5" /> },
  { id: "account", label: "Account", icon: <User className="h-3.5 w-3.5" /> },
];

function fmtTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec <= 0) return "—";
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m > 0 ? `${m}:${s.toFixed(1).padStart(4, "0")}` : `${s.toFixed(1)}s`;
}

function fmtDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function SectionTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h3 className="font-display flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-[#fef08a] uppercase">
      {icon}
      {children}
    </h3>
  );
}

export function DashboardModal({ driverName, onDriverNameChange, onClose }: DashboardModalProps) {
  const [tab, setTab] = useState<TabId>("dashboard");
  const cloud = useCloudSession();

  // Local stats (re-read when the modal opens / tab changes)
  const records = useMemo(() => loadDriveRecords(), [tab]);
  const wallet = useMemo(() => loadWallet(), [tab]);
  const history = useMemo(() => loadRaceHistory().slice(0, 12), [tab]);

  const totalRaces = Object.values(records).reduce((sum, r) => sum + r.races, 0);
  const totalWins = Object.values(records).reduce((sum, r) => sum + r.wins, 0);
  const winRate = totalRaces > 0 ? Math.round((totalWins / totalRaces) * 100) : 0;

  // Global board
  const [boardTrackId, setBoardTrackId] = useState(DRIVE_TRACKS[0]?.id ?? "");
  const [board, setBoard] = useState<DriveLeaderRow[]>([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  // Account forms
  const formRef = useRef<HTMLFormElement | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (tab !== "global" || !cloud.configured) {
      setBoard([]);
      return;
    }
    let cancelled = false;
    setBoardLoading(true);
    setBoardError(null);
    fetchDriveLeaderboard(boardTrackId, 50)
      .then((rows) => {
        if (!cancelled) setBoard(rows);
      })
      .catch((err) => {
        if (!cancelled) setBoardError(err instanceof Error ? err.message : "Couldn't load the board.");
      })
      .finally(() => {
        if (!cancelled) setBoardLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, boardTrackId, cloud.configured, cloud.session]);

  const handleSyncBests = async () => {
    if (!cloud.user) return;
    setSyncing(true);
    setSyncMsg(null);
    try {
      let eligible = 0;
      let sent = 0;
      for (const rec of Object.values(records)) {
        if (rec.bestTimeSeconds !== null && rec.bestTimeSeconds >= 1) {
          eligible++;
          const ok = await submitDriveScore({
            trackId: rec.trackId,
            totalTimeSeconds: rec.bestTimeSeconds,
            placement: rec.wins > 0 ? 1 : null,
            carId: "",
            driverName,
          });
          if (ok) sent++;
        }
      }
      setSyncMsg(
        eligible === 0
          ? "Nothing to sync yet — finish a race first."
          : sent > 0
            ? `Synced ${sent} of ${eligible} best time${eligible === 1 ? "" : "s"} to the global board.`
            : "Sync failed — check your connection and try again."
      );
    } catch {
      setSyncMsg("Sync failed — check your connection and try again.");
    } finally {
      setSyncing(false);
    }
  };

  const handleAuth = async (mode: "in" | "up", e?: FormEvent) => {
    e?.preventDefault();
    if (mode === "up" && formRef.current && !formRef.current.reportValidity()) return;
    setAuthBusy(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      let hasSession = false;
      if (mode === "up") {
        const res = await signUpWithEmail(email.trim(), password, sanitizeDriverName(driverName));
        if (res.confirmationRequired) {
          setAuthNotice("Account created — check your inbox to confirm, then sign in.");
        } else {
          hasSession = true;
          setAuthNotice("Welcome to APEX GP! Your best times now sync to the global boards.");
        }
      } else {
        await signInWithEmail(email.trim(), password);
        hasSession = true;
        setAuthNotice("Signed in — race results will sync automatically.");
      }
      if (hasSession) void upsertDriverProfile(driverName).catch(() => {});
    } catch (err) {
      setAuthError(err instanceof CloudError ? err.message : "Something went wrong. Try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut();
    } catch {
      // Signed-out state is driven by the session listener regardless.
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Driver dashboard"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0914]/84 px-3 py-4 sm:px-6"
      onClick={onClose}
    >
      <div
        className="panel animate-modal-rise relative flex max-h-full w-full max-w-lg flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="checkered-flag h-2.5 w-full shrink-0 border-b-2 border-[#f8f4e6]" />
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#3a3258] bg-[#1b162d] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inset-panel flex h-8 w-8 items-center justify-center text-[#fbbf24]">
              <Gauge className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-xs font-bold text-[#fef08a] uppercase">APEX GP</p>
              <p className="font-data mt-0.5 text-[10px] text-[#a89fc4]">
                {cloud.user
                  ? `${sanitizeDriverName(driverName)} * ${cloud.user.email ?? "cloud driver"}`
                  : sanitizeDriverName(driverName)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard"
            className="tap-icon-sm btn flex h-8 w-8 cursor-pointer items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 gap-1 border-b-2 border-[#3a3258] bg-[#141122] px-3 py-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "font-data flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-2 px-2 py-1.5 text-[11px] font-bold uppercase",
                tab === t.id
                  ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                  : "border-transparent text-[#a89fc4] hover:text-[#f8f4e6]"
              )}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {tab === "dashboard" && (
            <div className="flex flex-col gap-4">
              <div>
                <SectionTitle icon={<User className="h-3.5 w-3.5" />}>Driver</SectionTitle>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    value={driverName}
                    onChange={(e) => onDriverNameChange(e.target.value)}
                    placeholder="DRIVER"
                    maxLength={8}
                    aria-label="Driver name"
                    className="inset-panel font-display min-w-0 flex-1 px-3 py-2 text-sm font-bold tracking-[0.14em] text-[#fef08a] uppercase outline-none placeholder:text-[#6c6487] focus:border-[#fef08a]"
                  />
                  <span className="font-data flex items-center gap-1 border-2 border-[#fbbf24] bg-[#2a1f0b] px-2 py-2 text-[12px] font-bold text-[#fef08a]">
                    <Coins className="h-3.5 w-3.5" /> {wallet.coins.toLocaleString()}
                  </span>
                </div>
                <p className="font-data mt-1.5 text-[10px] leading-snug text-[#6c6487]">
                  Name shows on the grid and the global boards (max 8 chars).
                </p>
              </div>

              <div>
                <SectionTitle icon={<Flag className="h-3.5 w-3.5" />}>Career stats</SectionTitle>
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {[
                    { label: "RACES", value: totalRaces },
                    { label: "WINS", value: totalWins },
                    { label: "WIN %", value: `${winRate}%` },
                    { label: "CARS", value: wallet.ownedCars.length },
                  ].map((s) => (
                    <div key={s.label} className="inset-panel px-2 py-2 text-center">
                      <p className="font-display text-base font-bold text-[#f8f4e6]">{s.value}</p>
                      <p className="font-data text-[9px] font-bold text-[#a89fc4]">{s.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <SectionTitle icon={<Timer className="h-3.5 w-3.5" />}>Personal bests</SectionTitle>
                <ul className="mt-2 flex flex-col gap-1">
                  {DRIVE_TRACKS.map((t) => {
                    const rec = records[t.id];
                    return (
                      <li
                        key={t.id}
                        className="inset-panel flex items-center gap-2 px-2.5 py-1.5"
                      >
                        <span className="font-data min-w-0 flex-1 truncate text-[12px] font-bold text-[#f8f4e6] uppercase">
                          {t.name}
                        </span>
                        <span className="font-data text-[10px] text-[#6c6487]">
                          {rec ? `${rec.races} races * ${rec.wins} wins` : "no races yet"}
                        </span>
                        <span className="font-data text-[12px] font-bold text-[#fef08a]">
                          {fmtTime(rec?.bestTimeSeconds ?? null)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div>
                <SectionTitle icon={<History className="h-3.5 w-3.5" />}>Recent races</SectionTitle>
                {history.length === 0 ? (
                  <p className="font-data mt-2 text-[11px] text-[#6c6487]">
                    No races yet — hit the track and your results will stack up here.
                  </p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-1">
                    {history.map((h) => (
                      <li key={h.id} className="inset-panel flex items-center gap-2 px-2.5 py-1.5">
                        <span className="font-data min-w-0 flex-1 truncate text-[11px] text-[#f8f4e6]">
                          <span className="font-bold">{h.title}</span>
                          <span className="text-[#6c6487]"> — {h.detail}</span>
                        </span>
                        <span className="font-data shrink-0 text-[10px] font-bold text-[#fbbf24]">
                          {h.result}
                        </span>
                        <span className="font-data shrink-0 text-[10px] text-[#6c6487]">{fmtDate(h.ts)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === "global" && (
            <div className="flex flex-col gap-3">
              <SectionTitle icon={<Globe className="h-3.5 w-3.5" />}>Global circuit records</SectionTitle>
              {!cloud.configured ? (
                <p className="inset-panel font-data px-3 py-2.5 text-[11px] leading-snug text-[#a89fc4]">
                  Global boards aren't connected on this build yet — your times are saved
                  locally on this device.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1">
                    {DRIVE_TRACKS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBoardTrackId(t.id)}
                        className={cn(
                          "font-data cursor-pointer border-2 px-2 py-1 text-[11px] font-bold uppercase",
                          boardTrackId === t.id
                            ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                            : "border-[#3a3258] bg-[#141122] text-[#a89fc4]"
                        )}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                  {boardLoading ? (
                    <p className="font-data flex items-center gap-2 px-1 py-3 text-[11px] text-[#a89fc4]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading board…
                    </p>
                  ) : boardError ? (
                    <p className="font-data border-2 border-[#ef4444] bg-[#2e0e14] px-3 py-2 text-[11px] text-[#fecaca]">
                      {boardError}
                    </p>
                  ) : board.length === 0 ? (
                    <p className="font-data px-1 py-2 text-[11px] text-[#6c6487]">
                      No times on {getTrackById(boardTrackId).name} yet — be the first.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {board.map((row, i) => (
                        <li
                          key={`${row.userId}-${i}`}
                          className={cn(
                            "inset-panel flex items-center gap-2 px-2.5 py-1.5",
                            cloud.user && row.userId === cloud.user.id && "border-[#fef08a]"
                          )}
                        >
                          <span className="font-display w-6 text-center text-[12px] font-bold text-[#fbbf24]">
                            {i + 1}
                          </span>
                          <span className="font-data min-w-0 flex-1 truncate text-[12px] font-bold text-[#f8f4e6] uppercase">
                            {row.driverName}
                            {cloud.user && row.userId === cloud.user.id ? " (YOU)" : ""}
                          </span>
                          {row.placement !== null && (
                            <span className="font-data text-[10px] text-[#6c6487]">P{row.placement}</span>
                          )}
                          <span className="font-data text-[12px] font-bold text-[#fef08a]">
                            {fmtTime(row.totalTimeSec)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {cloud.user ? (
                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleSyncBests()}
                        disabled={syncing}
                        className="btn-gold font-display flex cursor-pointer items-center justify-center gap-2 px-3 py-2.5 text-[11px] font-bold uppercase disabled:opacity-50"
                      >
                        {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                        Sync my best times
                      </button>
                      {syncMsg && <p className="font-data text-[11px] text-[#6ee7b7]">{syncMsg}</p>}
                    </div>
                  ) : (
                    <p className="font-data text-[11px] leading-snug text-[#6c6487]">
                      <button
                        type="button"
                        onClick={() => setTab("account")}
                        className="cursor-pointer font-bold text-[#fbbf24] underline"
                      >
                        Sign in
                      </button>{" "}
                      to post your times to the global board — new race results sync automatically.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {tab === "account" && (
            <div className="flex flex-col gap-3">
              <SectionTitle icon={<User className="h-3.5 w-3.5" />}>Cloud account</SectionTitle>
              {!cloud.configured ? (
                <p className="inset-panel font-data px-3 py-2.5 text-[11px] leading-snug text-[#a89fc4]">
                  Cloud accounts aren't connected on this build. Everything still works —
                  your garage, coins and records live on this device.
                </p>
              ) : cloud.user ? (
                <>
                  <p className="inset-panel font-data px-3 py-2.5 text-[11px] leading-snug text-[#f8f4e6]">
                    Signed in as <span className="font-bold text-[#fef08a]">{cloud.user.email}</span>.
                    Race finishes sync to the global boards automatically.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    disabled={authBusy}
                    className="btn font-data flex cursor-pointer items-center justify-center gap-2 px-3 py-2.5 text-[11px] font-bold text-[#fecaca] uppercase disabled:opacity-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                </>
              ) : (
                <form ref={formRef} className="flex flex-col gap-2" onSubmit={(e) => void handleAuth("in", e)}>
                  <label className="font-data flex items-center gap-2 text-[10px] font-bold text-[#a89fc4] uppercase">
                    <Mail className="h-3.5 w-3.5" /> Email
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="inset-panel font-data min-w-0 flex-1 px-2.5 py-2 text-[12px] text-[#f8f4e6] normal-case outline-none focus:border-[#fef08a]"
                    />
                  </label>
                  <label className="font-data flex items-center gap-2 text-[10px] font-bold text-[#a89fc4] uppercase">
                    <Lock className="h-3.5 w-3.5" /> Password
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="6+ characters"
                      className="inset-panel font-data min-w-0 flex-1 px-2.5 py-2 text-[12px] text-[#f8f4e6] outline-none focus:border-[#fef08a]"
                    />
                  </label>
                  {authError && (
                    <p className="font-data border-2 border-[#ef4444] bg-[#2e0e14] px-3 py-2 text-[11px] text-[#fecaca]">
                      {authError}
                    </p>
                  )}
                  {authNotice && <p className="font-data text-[11px] text-[#6ee7b7]">{authNotice}</p>}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="btn-gold font-display flex flex-1 cursor-pointer items-center justify-center gap-2 px-3 py-2.5 text-[11px] font-bold uppercase disabled:opacity-50"
                    >
                      {authBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                      Sign in
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleAuth("up")}
                      className="btn font-data flex-1 cursor-pointer px-3 py-2.5 text-[11px] font-bold uppercase disabled:opacity-50"
                    >
                      Create account
                    </button>
                  </div>
                  <p className="font-data text-[10px] leading-snug text-[#6c6487]">
                    Accounts sync your best times to the global circuit boards. Solo play
                    works fully without one.
                  </p>
                </form>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 border-t-2 border-[#3a3258] bg-[#1b162d] px-4 py-2.5">
          <Trophy className="h-3.5 w-3.5 text-[#fbbf24]" />
          <span className="font-data text-[10px] text-[#a89fc4]">
            APEX GP — offline Grands Prix, quick matches, private rooms &amp; 1v1 duels.
          </span>
        </div>
      </div>
    </div>
  );
}
