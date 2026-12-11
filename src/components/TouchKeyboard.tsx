import { useCallback, useState } from "react";
import { Zap } from "lucide-react";

interface TouchKeyboardProps {
  nextChar: string | null;
  pressedKey: string | null;
  nitro: number;
  nitroActive: boolean;
  nitroTimeLeft: number;
  nitroDuration: number;
  onKey: (char: string) => void;
  onNitro: () => void;
}

const ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["z", "x", "c", "v", "b", "n", "m"],
] as const;

export function TouchKeyboard({
  nextChar,
  pressedKey,
  nitro,
  nitroActive,
  nitroTimeLeft,
  nitroDuration,
  onKey,
  onNitro,
}: TouchKeyboardProps) {
  const [activeTouches, setActiveTouches] = useState<Record<number, string>>({});

  const handleKeyDown = useCallback(
    (char: string, e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      const pid = e.pointerId;
      setActiveTouches((prev) => ({ ...prev, [pid]: char }));
      onKey(char);
    },
    [onKey]
  );

  const handleKeyUp = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const pid = e.pointerId;
    setActiveTouches((prev) => {
      if (!(pid in prev)) return prev;
      const next = { ...prev };
      delete next[pid];
      return next;
    });
  }, []);

  const nitroReady = !nitroActive && nitro >= 100;
  const fillPct = nitroActive
    ? Math.max(0, Math.min(100, (nitroTimeLeft / nitroDuration) * 100))
    : Math.max(0, Math.min(100, nitro));

  const heldSet = new Set(Object.values(activeTouches));
  if (pressedKey) heldSet.add(pressedKey.toLowerCase());

  return (
    <div
      aria-label="Touch racing keyboard"
      className="relative z-20 shrink-0 select-none bg-[#0D1017] px-1.5 pt-1.5 pb-safe sm:px-3 sm:pt-2"
    >
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-1.5">
        {ROWS.map((row, rowIdx) => (
          <div
            key={rowIdx}
            className="flex w-full justify-center gap-[5px] sm:gap-1.5"
            style={{
              paddingLeft: rowIdx === 1 ? "4.5%" : rowIdx === 2 ? "11%" : undefined,
              paddingRight: rowIdx === 1 ? "4.5%" : rowIdx === 2 ? "11%" : undefined,
            }}
          >
            {row.map((ch) => {
              const isHeld = heldSet.has(ch);
              const isNext = nextChar === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  onPointerDown={(e) => handleKeyDown(ch, e)}
                  onPointerUp={handleKeyUp}
                  onPointerCancel={handleKeyUp}
                  onPointerLeave={handleKeyUp}
                  className={`touch-key font-mono-race flex h-[45px] flex-1 cursor-pointer items-center justify-center rounded-lg border text-[18px] font-bold uppercase sm:h-[48px] ${
                    isHeld
                      ? "translate-y-[2px] scale-[0.96] border-amber-300 bg-[#FF5733] text-white shadow-none"
                      : isNext
                        ? "border-amber-300/75 bg-[#2A2622] text-[#FFF8E7] shadow-[0_3px_0_#0A0C11,0_0_12px_rgba(255,190,11,0.22)]"
                        : "border-white/10 bg-[#1C212E] text-[#E6EBF5] shadow-[0_3px_0_#0A0C11] hover:bg-[#23293A]"
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        ))}

        {/* Ergonomic full-width thumb Nitro Overdrive bar */}
        <div className="px-[10%] pt-0.5">
          <button
            type="button"
            disabled={!nitroReady}
            onPointerDown={(e) => {
              e.preventDefault();
              if (nitroReady) onNitro();
            }}
            className={`touch-key relative flex h-[42px] w-full items-center justify-center gap-2 overflow-hidden rounded-xl border transition ${
              nitroActive
                ? "border-sky-300/85 bg-sky-950/70"
                : nitroReady
                  ? "cursor-pointer border-amber-300 bg-amber-950/40 shadow-[0_3px_0_#7C2D12,0_0_20px_rgba(255,190,11,0.4)] active:translate-y-[2px]"
                  : "border-white/10 bg-[#171B26] shadow-[0_2px_0_#0A0C11]"
            }`}
          >
            <div
              className={`absolute inset-y-0 left-0 transition-[width] duration-100 ${
                nitroActive
                  ? "bg-gradient-to-r from-sky-500 via-cyan-400 to-sky-300"
                  : nitroReady
                    ? "bg-gradient-to-r from-[#FF4D2D] via-orange-500 to-amber-300"
                    : "bg-gradient-to-r from-[#FF4D2D]/80 to-amber-400/80"
              }`}
              style={{ width: `${fillPct}%` }}
            />
            {(nitroReady || nitroActive) && (
              <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
            )}
            <Zap
              className={`relative z-10 h-4 w-4 text-white drop-shadow ${
                nitroReady || nitroActive ? "fill-white" : "opacity-80"
              }`}
            />
            <span className="font-display relative z-10 text-xs font-bold tracking-[0.16em] text-white uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
              {nitroActive
                ? `OVERDRIVE ×2 · ${nitroTimeLeft.toFixed(1)}s`
                : nitroReady
                  ? "TAP FOR NITRO BOOST!"
                  : `NITRO ${Math.floor(nitro)}%`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
