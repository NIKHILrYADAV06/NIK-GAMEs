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
    <div role="dialog" aria-modal="true" aria-label="Race paused" className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0914]/82 px-4">
      <div className="pixel-panel animate-modal-rise flex max-h-[92dvh] w-full max-w-xs flex-col overflow-hidden">
        <div className="checkered-strip h-3 w-full border-b-2 border-[#f8f4e6]" />
        <div className="flex flex-col gap-2.5 overflow-y-auto p-5 text-center sm:p-6">
          <h2 className="pixel-logo text-xl leading-tight sm:text-2xl">
            PAUSED
          </h2>

          <button
            type="button"
            onClick={onResume}
            className="pixel-btn-gold font-display mt-2 flex w-full cursor-pointer items-center justify-center gap-2 py-3 text-xs font-bold tracking-[0.1em] uppercase"
          >
            <Play className="h-4 w-4 fill-current" />
            RESUME
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="pixel-btn font-mono-race flex w-full cursor-pointer items-center justify-center gap-2 py-2.5 text-xs font-bold tracking-[0.08em] uppercase"
          >
            <RotateCcw className="h-4 w-4" />
            RESTART RACE
          </button>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={onToggleMute}
              className="pixel-btn font-mono-race flex cursor-pointer items-center justify-center gap-1.5 py-2 text-[10px] font-bold uppercase"
            >
              {muted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-[#a89fc4]" />
                  MUTED
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#fbbf24]" />
                  SFX ON
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleKeyboard}
              className="pixel-btn font-mono-race flex cursor-pointer items-center justify-center gap-1.5 py-2 text-[10px] font-bold uppercase"
            >
              <Keyboard
                className={`h-3.5 w-3.5 ${showTouchKeyboard ? "text-[#38bdf8]" : "text-[#6c6487]"}`}
              />
              {showTouchKeyboard ? "PAD ON" : "PAD OFF"}
            </button>
          </div>

          <button
            type="button"
            onClick={onMenu}
            className="font-mono-race mt-1 flex w-full cursor-pointer items-center justify-center gap-2 border-2 border-transparent py-2 text-[10px] font-bold tracking-[0.1em] text-[#a89fc4] uppercase hover:border-[#6c6487] hover:text-[#f8f4e6]"
          >
            <Home className="h-3.5 w-3.5" />
            EXIT TO GRID
          </button>
        </div>
      </div>
    </div>
  );
}
