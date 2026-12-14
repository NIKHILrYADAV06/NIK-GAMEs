import { CarPreview } from "./CarPreview";
import { getCarById } from "../game/constants";

interface LoadingScreenProps {
  /** 0 → 1 warm-up progress. */
  progress: number;
  carId: string;
  /** True once the bar is full and the sheet is fading away. */
  leaving?: boolean;
  /** Shown when a real music file is being streamed (NCS credit). */
  credit?: string | null;
}

export function LoadingScreen({ progress, carId, leaving = false, credit = null }: LoadingScreenProps) {
  const car = getCarById(carId);
  const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading NIK RACE"
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center bg-black px-6 transition-opacity duration-300 ${
        leaving ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* Sky wash — a hint of the sunset the race lives in */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#1a1030] via-[#3a1d3f] to-transparent opacity-70"
      />

      <div className="relative flex w-full max-w-sm flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-1.5">
          <span className="checkered-strip h-2 w-10 rounded-[2px]" />
          <span className="font-mono-race text-[10px] font-semibold tracking-[0.4em] text-white/45 uppercase">
            Grand Prix Typing
          </span>
          <h1 className="font-display text-3xl font-bold italic tracking-tight text-white sm:text-4xl">
            NIK RACE
          </h1>
        </div>

        {/* Road strip with the livery car warming its tyres */}
        <div className="boot-road relative h-16 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#12131a]">
          <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.55)_0_22px,transparent_22px_48px)] boot-road-dashes" />
          <div className="boot-car absolute top-1/2 left-4 h-11 w-24 -translate-y-1/2">
            <CarPreview livery={car.livery} idSuffix="boot" />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#12131a] to-transparent"
          />
        </div>

        {/* Progress */}
        <div className="flex w-full flex-col gap-2">
          <div
            className="h-[3px] w-full overflow-hidden rounded-full bg-white/12"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div
              className="h-full rounded-full bg-white transition-[width] duration-200 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="font-mono-race flex items-center justify-between text-[10px] font-semibold tracking-[0.22em] text-white/40 uppercase">
            <span>Warming the grid</span>
            <span className="tabular-nums text-white/70">{pct}%</span>
          </div>
        </div>

        <p className="font-mono-race text-center text-[9.5px] leading-relaxed tracking-[0.18em] text-white/25 uppercase">
          {credit ?? "Audio starts on your first tap"}
        </p>
      </div>
    </div>
  );
}
