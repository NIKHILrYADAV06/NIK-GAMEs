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
    <div className="pointer-events-none absolute inset-x-0 top-[52%] z-20 flex -translate-y-1/2 flex-col items-center justify-center gap-2.5 sm:top-[56%] sm:gap-3">
      <div className="pixel-panel flex flex-col items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3">
        <span className="font-mono-race text-[8px] font-bold tracking-[0.2em] text-[#a89fc4] uppercase sm:text-[9px]">
          {isGo ? "LIGHTS OUT!" : "START GANTRY"}
        </span>
        <div className="flex items-center gap-3 sm:gap-4">
          {[1, 2, 3].map((idx) => {
            const on = idx <= litCount;
            return (
              <span
                key={idx}
                className={`h-5 w-5 border-2 transition-colors duration-75 sm:h-7 sm:w-7 ${
                  isGo
                    ? "border-[#bbf7d0] bg-[#34d399] shadow-[inset_0_2px_0_#d1fae5,0_0_0_2px_#040308]"
                    : on
                      ? idx === 3
                        ? "border-[#fef08a] bg-[#fbbf24] shadow-[inset_0_2px_0_#fef9c3,0_0_0_2px_#040308]"
                        : "border-[#fecaca] bg-[#ef4444] shadow-[inset_0_2px_0_#fee2e2,0_0_0_2px_#040308]"
                      : "border-[#3a3258] bg-[#141122]"
                }`}
              />
            );
          })}
        </div>
      </div>

      {isGo ? (
        <div
          key="go-call"
          className="pixel-logo animate-go-burst text-3xl leading-none text-[#34d399] sm:text-5xl"
          style={{
            color: "#6ee7b7",
            textShadow: "0 3px 0 #059669, 4px 6px 0 #040308",
          }}
        >
          GO!
        </div>
      ) : (
        <div
          key={`step-${step}`}
          className="pixel-logo animate-light-pop text-4xl leading-none sm:text-6xl"
        >
          {step}
        </div>
      )}
    </div>
  );
}
