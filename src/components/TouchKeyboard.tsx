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
      role="group"
      aria-label="Touch racing keyboard"
      className="touch-race-keyboard relative z-20 shrink-0 select-none border-t border-white/12 bg-[#050505] px-1 pt-1.5 pb-safe sm:px-3 sm:pt-2"
    >
      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-1 sm:gap-1.5">
        {ROWS.map((row, rowIdx) => (
          <div
            key={rowIdx}
            className="flex w-full justify-center gap-[4px] sm:gap-1.5"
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
                  aria-label={isNext ? `${ch.toUpperCase()}, next character` : ch.toUpperCase()}
                  title={isNext ? "Next character" : undefined}
                  onPointerDown={(e) => handleKeyDown(ch, e)}
                  onPointerUp={handleKeyUp}
                  onPointerCancel={handleKeyUp}
                  onPointerLeave={handleKeyUp}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
                      e.preventDefault();
                      e.stopPropagation();
                      onKey(ch);
                    }
                  }}
                  className={`touch-key font-mono-race flex h-[clamp(34px,5.6dvh,50px)] flex-1 cursor-pointer items-center justify-center rounded-lg border text-[clamp(14px,3.9vw,19px)] font-bold uppercase ${
                    isHeld
                      ? "translate-y-[2px] scale-[0.96] border-white bg-white text-black shadow-none"
                      : isNext
                        ? "border-white/85 bg-[#242424] text-white shadow-[0_3px_0_#000000,0_0_12px_rgba(255,255,255,0.22)]"
                        : "border-white/14 bg-[#121212] text-neutral-200 shadow-[0_3px_0_#000000] hover:bg-[#1B1B1B]"
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        ))}

        {/* Ergonomic full-width thumb Nitro Overdrive bar */}
        <div className="px-[8%] pt-0.5 sm:px-[10%]">
          <button
            type="button"
            disabled={!nitroReady}
            onPointerDown={(e) => {
              e.preventDefault();
              if (nitroReady) onNitro();
            }}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
                e.preventDefault();
                e.stopPropagation();
                if (nitroReady) onNitro();
              }
            }}
            className={`touch-key relative flex h-[clamp(34px,5.2dvh,44px)] w-full items-center justify-center gap-2 overflow-hidden rounded-xl border transition ${
              nitroActive
                ? "border-white bg-white text-black"
                : nitroReady
                  ? "cursor-pointer border-white bg-white text-black shadow-[0_3px_0_#737373,0_0_20px_rgba(255,255,255,0.35)] active:translate-y-[2px]"
                  : "border-white/18 bg-[#0C0C0C] text-white shadow-[0_2px_0_#000000]"
            }`}
          >
            {!nitroReady && !nitroActive && (
              <div
                className="absolute inset-y-0 left-0 border-r-2 border-white bg-gradient-to-r from-neutral-800 to-neutral-600 transition-[width] duration-100"
                style={{ width: `${fillPct}%` }}
              />
            )}
            {nitroActive && (
              <div
                className="absolute inset-y-0 left-0 bg-neutral-200 transition-[width] duration-100"
                style={{ width: `${fillPct}%` }}
              />
            )}
            {(nitroReady || nitroActive) && (
              <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-black/15 to-transparent" />
            )}
            <Zap
              className={`relative z-10 h-4 w-4 ${
                nitroReady || nitroActive ? "fill-black text-black" : "text-white opacity-85"
              }`}
            />
            <span className="font-display relative z-10 text-xs font-bold tracking-[0.16em] uppercase">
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
