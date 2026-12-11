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
    <div className="pointer-events-none absolute inset-x-0 top-[46%] z-20 flex -translate-y-1/2 flex-col items-center justify-center gap-2.5">
      <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/18 bg-[#121622]/90 px-5 py-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.55)] backdrop-blur-md">
        <span className="font-mono-race text-[9px] font-bold tracking-[0.26em] text-white/45 uppercase">
          {isGo ? "LIGHTS OUT" : "START GANTRY"}
        </span>
        <div className="flex items-center gap-3">
          {[1, 2, 3].map((idx) => {
            const on = idx <= litCount;
            return (
              <span
                key={idx}
                className={`h-5 w-5 rounded-full border transition-all duration-100 sm:h-6 sm:w-6 ${
                  isGo
                    ? "border-emerald-200 bg-emerald-400 shadow-[0_0_22px_rgba(52,211,153,0.95)]"
                    : on
                      ? "border-rose-200 bg-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.95)]"
                      : "border-white/15 bg-white/10"
                }`}
              />
            );
          })}
        </div>
      </div>

      {isGo ? (
        <div
          key="go-call"
          className="font-display animate-go-burst text-5xl font-bold italic tracking-wider text-emerald-300 drop-shadow-[0_4px_20px_rgba(16,185,129,0.85)] sm:text-6xl"
        >
          GO!
        </div>
      ) : (
        <div
          key={`step-${step}`}
          className="font-display animate-light-pop text-5xl font-bold italic leading-none text-[#FFF7E8] drop-shadow-[0_4px_18px_rgba(0,0,0,0.75)] sm:text-6xl"
        >
          {step}
        </div>
      )}
    </div>
  );
}
