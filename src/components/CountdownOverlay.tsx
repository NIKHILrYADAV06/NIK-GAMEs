interface CountdownOverlayProps {
  phase: "countdown" | "racing";
  step: number;
  goBannerActive: boolean;
}

export function CountdownOverlay({ phase, step, goBannerActive }: CountdownOverlayProps) {
  if (phase === "racing" && !goBannerActive) return null;

  const isGo = phase === "racing" && goBannerActive;
  const litCount = isGo ? 3 : Math.max(1, 4 - step);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-[52%] z-20 flex -translate-y-1/2 flex-col items-center justify-center gap-2 sm:top-[56%] sm:gap-2.5">
      <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/25 bg-black/90 px-4 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.7)] backdrop-blur-md sm:px-5 sm:py-2.5">
        <span className="font-mono-race text-[8px] font-bold tracking-[0.26em] text-neutral-400 uppercase sm:text-[9px]">
          {isGo ? "LIGHTS OUT" : "START GANTRY"}
        </span>
        <div className="flex items-center gap-2.5 sm:gap-3">
          {[1, 2, 3].map((idx) => {
            const on = idx <= litCount;
            return (
              <span
                key={idx}
                className={`h-4 w-4 rounded-full border transition-all duration-100 sm:h-6 sm:w-6 ${
                  isGo
                    ? "border-white bg-white shadow-[0_0_22px_rgba(255,255,255,0.95)]"
                    : on
                      ? "border-white bg-neutral-200 shadow-[0_0_16px_rgba(255,255,255,0.75)]"
                      : "border-white/20 bg-white/10"
                }`}
              />
            );
          })}
        </div>
      </div>

      {isGo ? (
        <div
          key="go-call"
          className="font-display animate-go-burst text-4xl font-bold italic tracking-wider text-white drop-shadow-[0_4px_20px_rgba(255,255,255,0.75)] sm:text-6xl"
        >
          GO!
        </div>
      ) : (
        <div
          key={`step-${step}`}
          className="font-display animate-light-pop text-4xl font-bold italic leading-none text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] sm:text-6xl"
        >
          {step}
        </div>
      )}
    </div>
  );
}
