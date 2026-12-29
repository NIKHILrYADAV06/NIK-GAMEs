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
      className="touch-race-keyboard pb-safe relative z-20 shrink-0 select-none border-t-2 border-[#3a3258] bg-[#0a0812] px-1 pt-1.5 sm:px-3 sm:pt-2"
    >
      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-1 sm:gap-1.5">
        {ROWS.map((row, rowIdx) => (
          <div
            key={rowIdx}
            className="flex w-full justify-center gap-[3px] sm:gap-1"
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
                  className={`touch-key font-mono-race flex h-[clamp(34px,5.6dvh,50px)] flex-1 cursor-pointer items-center justify-center border-2 text-[clamp(13px,3.8vw,17px)] font-bold uppercase ${
                    isHeld
                      ? "translate-y-[2px] border-[#fef08a] bg-[#fbbf24] text-[#0b0914] shadow-none"
                      : isNext
                        ? "border-[#fef08a] bg-[#2c244a] text-[#fef08a] shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_3px_0_#040308]"
                        : "border-[#3a3258] bg-[#18132a] text-[#f8f4e6] shadow-[inset_0_2px_0_rgba(255,255,255,0.12),0_3px_0_#040308] hover:bg-[#231c3d]"
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        ))}

        {/* Chunky pixel thumb Nitro button */}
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
            className={`touch-key relative flex h-[clamp(34px,5.2dvh,44px)] w-full items-center justify-center gap-2 overflow-hidden ${
              nitroActive
                ? "pixel-btn-cyan"
                : nitroReady
                  ? "pixel-btn-gold cursor-pointer"
                  : "pixel-well text-[#f8f4e6]"
            }`}
          >
            {!nitroReady && !nitroActive && (
              <div
                className="pixel-seg-bar absolute inset-y-0.5 left-0.5 text-[#38bdf8] opacity-85 transition-[width] duration-100"
                style={{ width: `calc(${fillPct}% - 4px)` }}
              />
            )}
            {nitroActive && (
              <div
                className="pixel-seg-bar absolute inset-y-0.5 left-0.5 text-[#fef9c3] opacity-55 transition-[width] duration-100"
                style={{ width: `calc(${fillPct}% - 4px)` }}
              />
            )}
            {(nitroReady || nitroActive) && (
              <span className="animate-nitro-shimmer pointer-events-none absolute inset-y-0 w-16 bg-white/25" />
            )}
            <Zap
              className={`relative z-10 h-4 w-4 ${
                nitroReady || nitroActive ? "fill-current" : "text-[#38bdf8]"
              }`}
            />
            <span className="font-display relative z-10 text-[10px] font-bold tracking-[0.08em] uppercase">
              {nitroActive
                ? `OVERDRIVE x2 * ${nitroTimeLeft.toFixed(1)}S`
                : nitroReady
                  ? "TAP NITRO BOOST!"
                  : `NITRO ${Math.floor(nitro)}%`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
