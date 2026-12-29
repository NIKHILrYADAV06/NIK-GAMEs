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
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0914] px-6 transition-opacity duration-200 ${
        leaving ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* Smooth sunset horizon glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-[linear-gradient(to_bottom,rgba(22,15,45,0.95)_0%,rgba(59,34,75,0.75)_38%,rgba(139,58,70,0.45)_68%,rgba(217,119,72,0.22)_88%,transparent_100%)] opacity-60"
      />

      <div className="relative flex w-full max-w-sm flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <span className="checkered-flag h-3 w-16 rounded-full border border-[#f8f4e6]/60" />
          <span className="font-data logo-sub text-[12px] font-bold tracking-[0.26em] text-[#fbbf24] uppercase">
            GRAND PRIX SERIES
          </span>
          <h1 className="logo text-2xl leading-tight sm:text-3xl">
            NIK RACE
          </h1>
        </div>

        {/* Asphalt strip with livery car warming tyres */}
        <div className="panel relative h-16 w-full overflow-hidden bg-[#171326]">
          <div className="boot-road-dashes absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-[repeating-linear-gradient(90deg,#fef08a_0_20px,transparent_20px_48px)]" />
          <div className="boot-car absolute top-1/2 left-4 h-12 w-24 -translate-y-1/2">
            <CarPreview livery={car.livery} idSuffix="boot" />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#171326] to-transparent"
          />
        </div>

        {/* Loading bar */}
        <div className="flex w-full flex-col gap-2">
          <div
            className="inset-panel h-5 w-full overflow-hidden p-0.5"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div
              className="progress-fill h-full text-[#fbbf24] transition-[width] duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="font-data flex items-center justify-between text-[12px] font-bold tracking-[0.12em] text-[#a89fc4] uppercase">
            <span className="animate-soft-blink">LOADING...</span>
            <span className="text-[#fef08a]">{pct}%</span>
          </div>
        </div>

        <p className="font-data text-center text-[11px] leading-relaxed tracking-[0.12em] text-[#6c6487] uppercase">
          {credit ?? "PRESS ANY KEY TO ENABLE SOUND"}
        </p>
      </div>
    </div>
  );
}
