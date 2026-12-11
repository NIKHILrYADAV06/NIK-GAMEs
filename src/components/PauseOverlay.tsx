import { Home, Keyboard, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";

interface PauseOverlayProps {
  muted: boolean;
  showTouchKeyboard: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleKeyboard: () => void;
  onMenu: () => void;
}

export function PauseOverlay({
  muted,
  showTouchKeyboard,
  onResume,
  onRestart,
  onToggleMute,
  onToggleKeyboard,
  onMenu,
}: PauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0A0D16]/72 px-4 backdrop-blur-md">
      <div className="animate-modal-rise w-full max-w-xs overflow-hidden rounded-3xl border border-white/15 bg-[#151926]/96 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        <div className="checkered-strip h-2 w-full opacity-90" />
        <div className="flex flex-col gap-3 p-6 text-center">
          <h2 className="font-display text-3xl font-bold italic tracking-wider text-[#FFF7E8]">
            PAUSED
          </h2>

          <button
            type="button"
            onClick={onResume}
            className="font-display mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4D2D] to-[#FF9B26] py-3 text-base font-bold italic tracking-wider text-slate-950 shadow-lg shadow-orange-500/25 transition hover:brightness-108 active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            RESUME
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/14 bg-white/[0.06] py-3 text-sm font-bold italic tracking-wider text-[#FFF7E8] transition hover:bg-white/[0.12] active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" />
            INSTANT RESTART
          </button>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] py-2.5 text-xs font-semibold text-white/85 transition hover:bg-white/[0.1]"
            >
              {muted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-rose-300" />
                  Muted
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-teal-300" />
                  Audio On
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleKeyboard}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] py-2.5 text-xs font-semibold text-white/85 transition hover:bg-white/[0.1]"
            >
              <Keyboard
                className={`h-3.5 w-3.5 ${showTouchKeyboard ? "text-amber-300" : "text-white/55"}`}
              />
              {showTouchKeyboard ? "Pad On" : "Pad Off"}
            </button>
          </div>

          <button
            type="button"
            onClick={onMenu}
            className="mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold tracking-wider text-white/60 uppercase transition hover:bg-white/[0.05] hover:text-white"
          >
            <Home className="h-3.5 w-3.5" />
            Exit to Grid
          </button>
        </div>
      </div>
    </div>
  );
}
