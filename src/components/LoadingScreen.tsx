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
      {/* Retro sunset horizon bands */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-[linear-gradient(to_bottom,#160f2d_0%,#160f2d_30%,#2c1944_30%,#2c1944_58%,#6d2846_58%,#6d2846_80%,#b44b3c_80%,#b44b3c_95%,transparent_100%)] opacity-45"
      />
      <div aria-hidden className="crt-scanlines pointer-events-none absolute inset-0" />

      <div className="relative flex w-full max-w-sm flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <span className="checkered-strip h-3 w-16 border-2 border-[#f8f4e6]" />
          <span className="font-mono-race pixel-logo-sub text-[10px] font-bold tracking-[0.26em] text-[#fbbf24] uppercase">
            16-BIT ARCADE GP
          </span>
          <h1 className="pixel-logo text-2xl leading-tight sm:text-3xl">
            NIK RACE
          </h1>
        </div>

        {/* Pixel asphalt strip with 16-bit livery car warming tyres */}
        <div className="pixel-panel relative h-16 w-full overflow-hidden bg-[#171326]">
          <div className="boot-road-dashes absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-[repeating-linear-gradient(90deg,#fef08a_0_20px,transparent_20px_48px)]" />
          <div className="boot-car absolute top-1/2 left-4 h-12 w-24 -translate-y-1/2">
            <CarPreview livery={car.livery} idSuffix="boot" />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#171326] to-transparent"
          />
        </div>

        {/* Chunky segmented pixel loading bar */}
        <div className="flex w-full flex-col gap-2">
          <div
            className="pixel-well h-5 w-full overflow-hidden p-0.5"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div
              className="pixel-seg-bar h-full text-[#fbbf24] transition-[width] duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="font-mono-race flex items-center justify-between text-[10px] font-bold tracking-[0.12em] text-[#a89fc4] uppercase">
            <span className="animate-pixel-blink">LOADING ROM...</span>
            <span className="text-[#fef08a]">{pct}%</span>
          </div>
        </div>

        <p className="font-mono-race text-center text-[9px] leading-relaxed tracking-[0.12em] text-[#6c6487] uppercase">
          {credit ?? "PRESS ANY KEY TO ENABLE SOUND"}
        </p>
      </div>
    </div>
  );
}
