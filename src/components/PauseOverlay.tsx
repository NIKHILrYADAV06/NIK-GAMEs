import { Camera, Home, Keyboard, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { VIEW_MODES } from "../game/constants";
import type { ViewMode } from "../game/types";

interface PauseOverlayProps {
  muted: boolean;
  viewMode: ViewMode;
  showTouchKeyboard: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleKeyboard: () => void;
  onSelectViewMode: (viewMode: ViewMode) => void;
  onMenu: () => void;
}

export function PauseOverlay({
  muted,
  viewMode,
  showTouchKeyboard,
  onResume,
  onRestart,
  onToggleMute,
  onToggleKeyboard,
  onSelectViewMode,
  onMenu,
}: PauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md">
      <div className="animate-modal-rise flex max-h-[92dvh] w-full max-w-xs flex-col overflow-hidden rounded-3xl border border-white/25 bg-[#0A0A0A] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        <div className="checkered-strip h-2 w-full opacity-90" />
        <div className="flex flex-col gap-3 overflow-y-auto p-5 text-center sm:p-6">
          <h2 className="font-display text-3xl font-bold italic tracking-wider text-white">
            PAUSED
          </h2>

          <button
            type="button"
            onClick={onResume}
            className="font-display mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white py-3 text-base font-bold italic tracking-wider text-black shadow-lg shadow-white/15 transition hover:bg-neutral-200 active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-black" />
            RESUME
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.06] py-3 text-sm font-bold italic tracking-wider text-white transition hover:bg-white/[0.14] active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" />
            INSTANT RESTART
          </button>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/18 bg-white/[0.04] py-2.5 text-xs font-semibold text-neutral-200 transition hover:bg-white/[0.12]"
            >
              {muted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-neutral-400" />
                  Muted
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-white" />
                  Audio On
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleKeyboard}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/18 bg-white/[0.04] py-2.5 text-xs font-semibold text-neutral-200 transition hover:bg-white/[0.12]"
            >
              <Keyboard
                className={`h-3.5 w-3.5 ${showTouchKeyboard ? "text-white" : "text-neutral-500"}`}
              />
              {showTouchKeyboard ? "Pad On" : "Pad Off"}
            </button>
          </div>

          <div className="border-t border-white/10 pt-3 text-left">
            <div className="mb-2 flex items-center gap-1.5 text-neutral-400">
              <Camera className="h-3.5 w-3.5" />
              <span className="font-display text-[10px] font-bold tracking-[0.16em] uppercase">
                Camera View
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {VIEW_MODES.map((view) => (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => onSelectViewMode(view.id)}
                  aria-pressed={viewMode === view.id}
                  className={`cursor-pointer rounded-lg border px-1 py-2 font-display text-[9px] font-bold tracking-wider uppercase transition ${
                    viewMode === view.id
                      ? "border-white bg-white text-black"
                      : "border-white/15 bg-white/[0.04] text-neutral-300 hover:bg-white/[0.12]"
                  }`}
                >
                  {view.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onMenu}
            className="mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold tracking-wider text-neutral-400 uppercase transition hover:bg-white/[0.06] hover:text-white"
          >
            <Home className="h-3.5 w-3.5" />
            Exit to Grid
          </button>
        </div>
      </div>
    </div>
  );
}
