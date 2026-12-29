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
  /** Opened via the 1V1 Challenge entry point (or the room itself is a duel). */
  duel?: boolean;
  onClose: () => void;
  onCreate: (kind: TransportKind) => void;
  onCreateDuel?: (kind: TransportKind) => void;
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
  duel = false,
  onClose,
  onCreate,
  onCreateDuel,
  onJoin,
  onLeave,
  onStart,
}: MultiplayerModalProps) {
  const [code, setCode] = useState(initialCode);
  const [kind, setKind] = useState<TransportKind>("relay");
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  const inRoom = snapshot.phase === "lobby" || snapshot.phase === "racing";
  const busy = snapshot.phase === "connecting";
  /** Duel layout: entered via the 1V1 button, or joined a duel room by code. */
  const effectiveDuel = duel || snapshot.duel;
  const slotCount = effectiveDuel ? 2 : 4;
  const duelWaiting = effectiveDuel && snapshot.players.length < 2;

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
      return { label: "OFFLINE", cls: "border-[#fbbf24] bg-[#2a1f0b] text-[#fef08a]", Icon: WifiOff };
    }
    if (snapshot.transportStatus === "live") {
      return { label: "LIVE", cls: "border-[#34d399] bg-[#06291f] text-[#6ee7b7]", Icon: Wifi };
    }
    if (snapshot.transportStatus === "connecting") {
      return { label: "LINK", cls: "border-[#38bdf8] bg-[#102b40] text-[#7dd3fc]", Icon: Loader2 };
    }
    if (snapshot.transportStatus === "error" || snapshot.phase === "error") {
      return { label: "ERR", cls: "border-[#ef4444] bg-[#2e0e14] text-[#fecaca]", Icon: WifiOff };
    }
    return { label: "ONLINE", cls: "border-[#3a3258] bg-[#141122] text-[#a89fc4]", Icon: Radio };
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
          className={`flex items-center gap-2 border-2 px-2 py-1.5 ${
            isSelfSlot ? "border-[#fef08a] bg-[#2c244a]" : "border-[#2a2342] bg-[#141122]"
          }`}
        >
          <span className="h-7 w-14 shrink-0">
            {player || isSelfSlot ? (
              <CarPreview livery={car.livery} idSuffix={`lobby-${slot}`} />
            ) : (
              <span className="font-data flex h-full w-full items-center justify-center text-[10px] text-[#6c6487]">
                CPU
              </span>
            )}
          </span>
          <span className="font-data min-w-0 flex-1 truncate text-[12px] font-bold text-[#f8f4e6] uppercase">
            {isSelfSlot ? "YOU" : player ? player.name : "CPU RIVAL"}
          </span>
          {isSelfSlot && (
            <span className="font-data border border-[#fef08a] bg-[#fbbf24] px-1.5 py-0.5 text-[10px] font-bold text-[#0b0914]">
              P1
            </span>
          )}
          {player && snapshot.isHost && <span className="font-data text-[10px] text-[#34d399]">OK</span>}
          {player?.id === snapshot.hostId && <Crown className="h-3.5 w-3.5 text-[#fbbf24]" />}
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0914]/84 px-3 py-4 sm:px-6"
    >
      <div className="panel animate-modal-rise relative flex max-h-full w-full max-w-md flex-col overflow-hidden">
        <div className="checkered-flag h-2.5 w-full shrink-0 border-b-2 border-[#f8f4e6]" />
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#3a3258] bg-[#1b162d] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inset-panel flex h-8 w-8 items-center justify-center text-[#34d399]">
              <Users className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-xs font-bold text-[#fef08a] uppercase">
                LINK PLAY
              </p>
              <p className="font-data mt-0.5 text-[10px] text-[#a89fc4]">
                {mode === "gp" ? "GP" : "BLITZ"} * {DIFFICULTIES[difficulty].label} * 4P
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={`font-data flex items-center gap-1 border-2 px-2 py-0.5 text-[10px] font-bold ${statusPill.cls}`}
            >
              <statusPill.Icon className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} />
              {statusPill.label}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close online panel"
              className="tap-icon-sm btn flex h-8 w-8 cursor-pointer items-center justify-center"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {!online && (
            <div className="font-data mb-3 flex items-start gap-2 border-2 border-[#fbbf24] bg-[#2a1f0b] px-3 py-2 text-[11px] leading-snug text-[#fef08a]">
              <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Offline mode. Solo and same-device tab rooms still work.</span>
            </div>
          )}

          {snapshot.phase === "error" && (
            <div className="font-data mb-3 border-2 border-[#ef4444] bg-[#2e0e14] px-3 py-2 text-[11px] leading-snug text-[#fecaca]">
              {snapshot.error}
            </div>
          )}

          {inRoom || busy ? (
            <div className="flex flex-col gap-3">
              <div className="inset-panel p-3">
                <div className="flex items-center justify-between">
                  <span className="font-data text-[11px] text-[#a89fc4]">ROOM CODE</span>
                  <span className="font-data text-[10px] text-[#6c6487]">
                    {snapshot.transportKind === "relay" ? "RELAY" : "LOCAL"}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="font-display flex-1 text-lg font-bold tracking-[0.18em] text-[#fef08a]">
                    {snapshot.roomCode || "....."}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copy(snapshot.roomCode, "code")}
                    disabled={!snapshot.roomCode}
                    className="btn font-data flex h-8 cursor-pointer items-center gap-1 px-2 text-[11px] font-bold disabled:opacity-40"
                  >
                    {copied === "code" ? <Check className="h-3 w-3 text-[#34d399]" /> : <Copy className="h-3 w-3" />}
                    {copied === "code" ? "OK" : "CODE"}
                  </button>
                  <button
                    type="button"
                    onClick={copyLink}
                    disabled={!snapshot.roomCode || snapshot.transportKind !== "relay"}
                    className="btn font-data flex h-8 cursor-pointer items-center gap-1 px-2 text-[11px] font-bold disabled:opacity-40"
                  >
                    {copied === "link" ? <Check className="h-3 w-3 text-[#34d399]" /> : <Link2 className="h-3 w-3" />}
                    {copied === "link" ? "OK" : "LINK"}
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between px-0.5">
                  <span className="font-data text-[11px] text-[#a89fc4]">
                    GRID * {snapshot.players.length}/{slotCount}
                  </span>
                  <span className="font-data text-[10px] text-[#6c6487]">
                    {effectiveDuel
                      ? duelWaiting
                        ? "SHARE CODE / LINK"
                        : "READY — VS MATCH"
                      : snapshot.players.length < 4
                        ? "CPU FILLS EMPTY"
                        : "FULL"}
                  </span>
                </div>
                <ul className="flex flex-col gap-1">{renderPlayers()}</ul>
              </div>

              {snapshot.statusDetail && (
                <p className="inset-panel font-data px-2.5 py-2 text-[11px] text-[#f8f4e6]">
                  {snapshot.statusDetail}
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div>
                <p className="font-data mb-1.5 text-[11px] text-[#a89fc4]">CONNECTION</p>
                <div className="inset-panel grid grid-cols-2 gap-1.5 p-1.5">
                  <button
                    type="button"
                    onClick={() => setKind("relay")}
                    disabled={!online}
                    className={`font-data flex cursor-pointer items-center justify-center gap-1.5 border-2 px-2 py-2 text-[12px] font-bold uppercase disabled:opacity-40 ${
                      kind === "relay" ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]" : "border-transparent bg-[#141122] text-[#a89fc4]"
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    RELAY
                  </button>
                  <button
                    type="button"
                    onClick={() => setKind("local")}
                    className={`font-data flex cursor-pointer items-center justify-center gap-1.5 border-2 px-2 py-2 text-[12px] font-bold uppercase ${
                      kind === "local" ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]" : "border-transparent bg-[#141122] text-[#a89fc4]"
                    }`}
                  >
                    <MonitorSmartphone className="h-3.5 w-3.5" />
                    LOCAL
                  </button>
                </div>
                <p className="font-data mt-1 px-1 text-[10px] leading-snug text-[#6c6487]">
                  {kind === "relay"
                    ? "Public relay — cross-device play with room code."
                    : "Same browser tabs — works 100% offline."}
                </p>
              </div>

              {effectiveDuel && (
                <p className="inset-panel font-data px-2.5 py-2 text-[11px] leading-snug text-[#f8f4e6]">
                  Head-to-head duel: you vs one challenger, no CPU rivals. Create a
                  challenge, then share the code or link — the race can only start
                  once your opponent is in the room.
                </p>
              )}
              <button
                type="button"
                onClick={() => (effectiveDuel && onCreateDuel ? onCreateDuel(kind) : onCreate(kind))}
                disabled={busy}
                className="btn-gold font-display flex w-full cursor-pointer items-center justify-center gap-2 px-4 py-3 text-xs font-bold uppercase disabled:opacity-60"
              >
                <Play className="h-4 w-4 fill-current" />
                {effectiveDuel ? "CREATE CHALLENGE" : "CREATE ROOM"}
              </button>

              <div className="relative py-0.5 text-center">
                <span className="font-data relative z-10 bg-[#141122] px-2 text-[11px] text-[#6c6487]">
                  OR JOIN CODE
                </span>
                <span className="absolute inset-x-0 top-1/2 h-[2px] bg-[#3a3258]" />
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
                  placeholder="CODE"
                  inputMode="text"
                  autoCapitalize="characters"
                  aria-label="Room code"
                  className="no-zoom inset-panel font-display min-w-0 flex-1 px-3 py-2.5 text-sm font-bold tracking-[0.18em] text-[#fef08a] uppercase outline-none placeholder:text-[#6c6487] focus:border-[#fef08a]"
                />
                <button
                  type="submit"
                  disabled={code.length < 4 || snapshot.phase === "connecting"}
                  className="btn font-data cursor-pointer px-4 text-[12px] font-bold uppercase disabled:opacity-40"
                >
                  JOIN
                </button>
              </form>
            </div>
          )}
        </div>

        {inRoom && (
          <div className="flex items-center gap-1.5 border-t-2 border-[#3a3258] bg-[#1b162d] px-4 py-3">
            <button
              type="button"
              onClick={onLeave}
              className="btn font-data flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[11px] font-bold text-[#fecaca]"
            >
              <LogOut className="h-3.5 w-3.5" />
              LEAVE
            </button>
            {snapshot.isHost ? (
              <button
                type="button"
                onClick={onStart}
                disabled={duelWaiting}
                aria-disabled={duelWaiting}
                className="btn-gold font-display flex flex-1 cursor-pointer items-center justify-center gap-2 px-3 py-2 text-[12px] font-bold uppercase disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {duelWaiting
                  ? "WAIT CHALLENGER"
                  : snapshot.phase === "racing"
                    ? "RESTART"
                    : "START"}
              </button>
            ) : (
              <div className="inset-panel font-data flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-[11px] text-[#a89fc4]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                WAIT HOST
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
