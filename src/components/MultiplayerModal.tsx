import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Crown,
  Globe,
  Loader2,
  LogOut,
  Link2,
  MonitorSmartphone,
  Play,
  Radio,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { DIFFICULTIES, getCarById } from "../game/constants";
import type { DifficultyId, GameMode } from "../game/types";
import type { SessionSnapshot } from "../net/session";
import type { TransportKind } from "../net/transport";
import { CarPreview } from "./CarPreview";

interface MultiplayerModalProps {
  snapshot: SessionSnapshot;
  mode: GameMode;
  difficulty: DifficultyId;
  online: boolean;
  initialCode?: string;
  onClose: () => void;
  onCreate: (kind: TransportKind) => void;
  onJoin: (code: string, kind: TransportKind) => void;
  onLeave: () => void;
  onStart: () => void;
}

export function MultiplayerModal({
  snapshot,
  mode,
  difficulty,
  online,
  initialCode = "",
  onClose,
  onCreate,
  onJoin,
  onLeave,
  onStart,
}: MultiplayerModalProps) {
  const [code, setCode] = useState(initialCode);
  const [kind, setKind] = useState<TransportKind>("relay");
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  const inRoom = snapshot.phase === "lobby" || snapshot.phase === "racing";
  const busy = snapshot.phase === "connecting";

  // Same-device rooms are the only option when the browser has no network.
  useEffect(() => {
    if (!online && kind === "relay") setKind("local");
    if (online && kind === "local" && snapshot.phase === "idle") setKind("relay");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async (text: string, what: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied(null);
    }
  };

  const copyLink = () => {
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("room", snapshot.roomCode);
    void copy(url.toString(), "link");
  };

  const statusPill = (() => {
    if (!online) {
      return { label: "OFFLINE", cls: "border-amber-300/50 bg-amber-300/10 text-amber-200", Icon: WifiOff };
    }
    if (snapshot.transportStatus === "live") {
      return { label: "LIVE", cls: "border-emerald-300/50 bg-emerald-300/10 text-emerald-200", Icon: Wifi };
    }
    if (snapshot.transportStatus === "connecting") {
      return { label: "CONNECTING", cls: "border-white/30 bg-white/10 text-white", Icon: Loader2 };
    }
    if (snapshot.transportStatus === "error" || snapshot.phase === "error") {
      return { label: "NOT LINKED", cls: "border-rose-300/50 bg-rose-500/10 text-rose-200", Icon: WifiOff };
    }
    return { label: "ONLINE", cls: "border-white/25 bg-white/5 text-neutral-300", Icon: Radio };
  })();

  const renderPlayers = () => {
    const rows = [];
    for (let slot = 0; slot < 4; slot++) {
      const player = snapshot.players.find((p) => p.slot === slot && p.id !== snapshot.localId);
      const isSelfSlot = snapshot.players.some((p) => p.slot === slot && p.id === snapshot.localId);
      const car = getCarById(player?.carId ?? snapshot.players.find((p) => p.id === snapshot.localId)?.carId);
      rows.push(
        <li
          key={slot}
          className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 ${
            isSelfSlot ? "border-white/45 bg-white/10" : "border-white/10 bg-white/3"
          }`}
        >
          <span className="h-6 w-14 shrink-0">
            {player || isSelfSlot ? (
              <CarPreview livery={car.livery} idSuffix={`lobby-${slot}`} />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-[9px] text-white/25">
                CPU
              </span>
            )}
          </span>
          <span className="font-display min-w-0 flex-1 truncate text-[11px] font-bold tracking-wider text-white uppercase">
            {isSelfSlot ? "YOU" : player ? player.name : "CPU RIVAL"}
          </span>
          {isSelfSlot && (
            <span className="rounded bg-white px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-black">
              YOU
            </span>
          )}
          {player && snapshot.isHost && <span className="text-[8px] tracking-wider text-white/40">ONLINE</span>}
          {player?.id === snapshot.hostId && <Crown className="h-3 w-3 text-amber-300" />}
        </li>
      );
    }
    return rows;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Online race"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 px-3 py-4 backdrop-blur-sm sm:px-6"
    >
      <div className="relative flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/20 bg-neutral-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/5">
              <Users className="h-4 w-4 text-white" />
            </span>
            <div>
              <p className="font-display text-sm font-bold italic tracking-[0.14em] text-white uppercase">
                ONLINE RACE
              </p>
              <p className="font-mono-race text-[9px] tracking-wide text-neutral-400">
                {mode === "gp" ? "GRAND PRIX" : "BLITZ 60S"} · {DIFFICULTIES[difficulty].label} · up to 4 drivers
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[8.5px] font-bold tracking-[0.14em] ${statusPill.cls}`}
            >
              <statusPill.Icon className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} />
              {statusPill.label}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close online panel"
              className="tap-icon-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:border-white hover:bg-white hover:text-black active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {!online && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-[11px] leading-snug text-amber-100">
              <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                You're offline. Solo races work normally — you can still open a same-device room for another
                tab on this computer.
              </span>
            </div>
          )}

          {snapshot.phase === "error" && (
            <div className="mb-3 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-[11px] leading-snug text-rose-100">
              {snapshot.error}
            </div>
          )}

          {/* Lobby / connecting */}
          {inRoom || busy ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl border border-white/15 bg-white/5 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-race text-[9px] tracking-[0.2em] text-white/50">ROOM CODE</span>
                  <span className="font-mono-race text-[9px] text-white/40">
                    {snapshot.transportKind === "relay" ? "PUBLIC RELAY" : "THIS DEVICE"}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono-race flex-1 text-2xl font-extrabold tracking-[0.28em] text-white">
                    {snapshot.roomCode || "·····"}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copy(snapshot.roomCode, "code")}
                    disabled={!snapshot.roomCode}
                    className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/25 px-2 text-[10px] font-bold tracking-wider text-white transition hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {copied === "code" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied === "code" ? "COPIED" : "CODE"}
                  </button>
                  <button
                    type="button"
                    onClick={copyLink}
                    disabled={!snapshot.roomCode || snapshot.transportKind !== "relay"}
                    className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/25 px-2 text-[10px] font-bold tracking-wider text-white transition hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {copied === "link" ? <Check className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
                    {copied === "link" ? "COPIED" : "LINK"}
                  </button>
                </div>
                {snapshot.transportKind === "relay" && (
                  <p className="mt-1 font-mono-race text-[9px] text-white/35">
                    Share the code or link — anyone who joins appears on your grid.
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between px-0.5">
                  <span className="font-mono-race text-[9px] tracking-[0.2em] text-white/50">
                    GRID · {snapshot.players.length}/4
                  </span>
                  <span className="font-mono-race text-[9px] text-white/35">
                    {snapshot.players.length < 4 ? "CPU FILLS EMPTY SEATS" : "FULL GRID"}
                  </span>
                </div>
                <ul className="flex flex-col gap-1">{renderPlayers()}</ul>
              </div>

              {snapshot.statusDetail && (
                <p className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-[10px] leading-snug text-neutral-200">
                  {snapshot.statusDetail}
                </p>
              )}

              {snapshot.transportKind === "local" && (
                <p className="flex items-start gap-1.5 rounded-xl border border-white/10 bg-white/4 px-2.5 py-2 text-[10px] leading-snug text-neutral-300">
                  <MonitorSmartphone className="mt-px h-3.5 w-3.5 shrink-0" />
                  Same-device room: open this page in another tab and join with the code above. Works with no
                  internet at all.
                </p>
              )}
            </div>
          ) : (
            /* Create / join */
            <div className="flex flex-col gap-3">
              <div>
                <p className="font-mono-race mb-1.5 text-[9px] tracking-[0.2em] text-white/45">CONNECTION</p>
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-black/60 p-1.5">
                  <button
                    type="button"
                    onClick={() => setKind("relay")}
                    disabled={!online}
                    className={`font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-bold tracking-wider uppercase transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      kind === "relay" ? "bg-white text-black" : "text-neutral-400 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    PUBLIC RELAY
                  </button>
                  <button
                    type="button"
                    onClick={() => setKind("local")}
                    className={`font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-bold tracking-wider uppercase transition ${
                      kind === "local" ? "bg-white text-black" : "text-neutral-400 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <MonitorSmartphone className="h-3.5 w-3.5" />
                    THIS DEVICE
                  </button>
                </div>
                <p className="mt-1 px-1 font-mono-race text-[9px] leading-snug text-white/35">
                  {kind === "relay"
                    ? "Public relay — plays across phones and computers. No account needed. Rooms are public, so share only your driver name."
                    : "This device — two or more tabs on the same browser. Works offline."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onCreate(kind)}
                disabled={busy}
                className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white bg-white px-4 py-3 text-sm font-bold italic tracking-[0.16em] text-black uppercase transition hover:bg-neutral-100 active:translate-y-px disabled:cursor-wait disabled:opacity-60"
              >
                <Play className="h-4 w-4 fill-black" />
                CREATE ROOM
              </button>

              <div className="relative py-0.5 text-center">
                <span className="relative z-10 bg-neutral-950 px-2 font-mono-race text-[9px] tracking-[0.2em] text-white/35">
                  OR JOIN A ROOM
                </span>
                <span className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
              </div>

              <form
                className="flex gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (snapshot.phase === "connecting") return;
                  onJoin(code, kind);
                }}
              >
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
                  placeholder="ROOM CODE"
                  inputMode="text"
                  autoCapitalize="characters"
                  aria-label="Room code"
                  className="no-zoom font-mono-race min-w-0 flex-1 rounded-xl border border-white/20 bg-black/60 px-3 py-2.5 text-base font-bold tracking-[0.24em] text-white uppercase outline-none placeholder:text-white/25 focus:border-white sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={code.length < 4 || snapshot.phase === "connecting"}
                  className="font-display cursor-pointer rounded-xl border border-white/40 px-4 text-[11px] font-bold tracking-[0.16em] text-white uppercase transition hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
                >
                  JOIN
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Footer actions */}
        {inRoom && (
          <div className="flex items-center gap-1.5 border-t border-white/10 px-4 py-3">
            <button
              type="button"
              onClick={onLeave}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 px-3 py-2.5 text-[10px] font-bold tracking-wider text-white/70 uppercase transition hover:border-rose-300/60 hover:bg-rose-500/10 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              LEAVE
            </button>
            {snapshot.isHost ? (
              <button
                type="button"
                onClick={onStart}
                className="font-display flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs font-bold italic tracking-[0.16em] text-black uppercase transition hover:bg-neutral-100 active:translate-y-px"
              >
                <Play className="h-3.5 w-3.5 fill-black" />
                {snapshot.phase === "racing" ? "RESTART RACE" : "START RACE"}
              </button>
            ) : (
              <div className="font-mono-race flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-[10px] tracking-wide text-white/60">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                WAITING FOR HOST
              </div>
            )}
          </div>
        )}

        {!inRoom && snapshot.transportStatus === "live" && (
          <p className="border-t border-white/10 px-4 py-2 font-mono-race text-[9px] text-white/30">
            Connected via {snapshot.relay.replace("wss://", "")}
          </p>
        )}
      </div>
    </div>
  );
}
