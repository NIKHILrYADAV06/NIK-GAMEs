import { BookOpen, Camera, Check, Ghost, Palette, SlidersHorizontal, Trash2, X } from "lucide-react";
import { DIFFICULTIES, TRACK_THEMES, VIEW_MODES, WORD_PACKS } from "../game/constants";
import type { DifficultyId, GameMode, GhostRun, TrackThemeId, ViewMode, WordPackId } from "../game/types";
import { parseCustomWords } from "../game/words";

interface TrackConfigModalProps {
  mode: GameMode;
  difficulty: DifficultyId;
  wordPack: WordPackId;
  customText: string;
  trackTheme: TrackThemeId;
  viewMode: ViewMode;
  ghostEnabled: boolean;
  activeGhost: GhostRun | null;
  onSelectWordPack: (pack: WordPackId) => void;
  onCustomTextChange: (text: string) => void;
  onSelectTrackTheme: (theme: TrackThemeId) => void;
  onSelectViewMode: (viewMode: ViewMode) => void;
  onToggleGhost: () => void;
  onClearGhosts: () => void;
  onClose: () => void;
}

export function TrackConfigModal({
  mode,
  difficulty,
  wordPack,
  customText,
  trackTheme,
  viewMode,
  ghostEnabled,
  activeGhost,
  onSelectWordPack,
  onCustomTextChange,
  onSelectTrackTheme,
  onSelectViewMode,
  onToggleGhost,
  onClearGhosts,
  onClose,
}: TrackConfigModalProps) {
  const customCount = parseCustomWords(customText).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Track and word packs"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 px-3 py-4 backdrop-blur-md sm:px-6"
      onClick={onClose}
    >
      <div
        className="animate-modal-rise flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/20 bg-neutral-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="checkered-strip h-2 w-full shrink-0 opacity-90" />

        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/5">
              <SlidersHorizontal className="h-4 w-4 text-white" />
            </span>
            <div>
              <p className="font-display text-sm font-bold italic tracking-[0.14em] text-white uppercase">
                TRACK &amp; WORDS
              </p>
              <p className="font-mono-race text-[9px] tracking-wide text-neutral-400">
                CIRCUIT THEME · WORD PACK · PB GHOST
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close track and words"
            className="tap-icon-sm flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:border-white hover:bg-white hover:text-black active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
          {/* Track Theme */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-white/70">
              <Palette className="h-3.5 w-3.5" />
              <span className="font-display text-[11px] font-bold tracking-[0.16em] uppercase">
                Track Theme
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TRACK_THEMES.map((theme) => {
                const selected = trackTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onSelectTrackTheme(theme.id)}
                    aria-pressed={selected}
                    className={`relative flex cursor-pointer flex-col items-start gap-1.5 rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${
                      selected
                        ? "border-white bg-white/12 shadow-[0_0_0_1px_rgba(255,255,255,0.6)_inset]"
                        : "border-white/12 bg-white/4 hover:border-white/40 hover:bg-white/8"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <div className="flex items-center gap-1">
                        {theme.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="h-3 w-3 rounded-full border border-white/25"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {selected && (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-black">
                          <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                        </span>
                      )}
                    </div>
                    <span className="font-display text-[11px] font-bold tracking-wider text-white uppercase">
                      {theme.label}
                    </span>
                    <span className="font-mono-race text-[8.5px] leading-tight text-neutral-400">
                      {theme.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Camera View */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-white/70">
              <Camera className="h-3.5 w-3.5" />
              <span className="font-display text-[11px] font-bold tracking-[0.16em] uppercase">
                Camera View
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {VIEW_MODES.map((view) => {
                const selected = viewMode === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => onSelectViewMode(view.id)}
                    aria-pressed={selected}
                    className={`relative flex cursor-pointer flex-col items-start gap-1 rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${
                      selected
                        ? "border-white bg-white/12 shadow-[0_0_0_1px_rgba(255,255,255,0.6)_inset]"
                        : "border-white/12 bg-white/4 hover:border-white/40 hover:bg-white/8"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-display text-[11px] font-bold tracking-wider text-white uppercase">
                        {view.shortLabel}
                      </span>
                      {selected && (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-black">
                          <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                        </span>
                      )}
                    </div>
                    <span className="font-mono-race text-[8.5px] leading-tight text-neutral-400">
                      {view.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Word Pack */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-white/70">
              <BookOpen className="h-3.5 w-3.5" />
              <span className="font-display text-[11px] font-bold tracking-[0.16em] uppercase">
                Word Pack
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {WORD_PACKS.map((pack) => {
                const selected = wordPack === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => onSelectWordPack(pack.id)}
                    aria-pressed={selected}
                    className={`relative flex cursor-pointer flex-col items-start gap-0.5 rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${
                      selected
                        ? "border-white bg-white/12 shadow-[0_0_0_1px_rgba(255,255,255,0.6)_inset]"
                        : "border-white/12 bg-white/4 hover:border-white/40 hover:bg-white/8"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-display text-xs font-bold tracking-wider text-white uppercase">
                        {pack.label}
                      </span>
                      {selected && (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-black">
                          <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                        </span>
                      )}
                    </div>
                    <span className="font-mono-race text-[9px] leading-snug text-neutral-400">
                      {pack.description}
                    </span>
                  </button>
                );
              })}
            </div>

            {wordPack === "custom" && (
              <div className="mt-2.5 rounded-2xl border border-white/15 bg-black/70 p-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-mono-race text-[9px] tracking-wider text-neutral-400 uppercase">
                    CUSTOM PRACTICE TEXT (A–Z WORDS)
                  </span>
                  <span className="font-mono-race text-[9px] font-bold text-white/70">
                    {customCount} WORDS
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={800}
                  value={customText}
                  onChange={(e) => onCustomTextChange(e.target.value)}
                  placeholder="Paste or type words to race on..."
                  className="no-zoom font-mono-race w-full resize-none rounded-xl border border-white/12 bg-white/[0.03] p-2 text-xs leading-relaxed text-white outline-none placeholder:text-white/25 focus:border-white/50"
                />
                {customCount === 0 && (
                  <p className="mt-1 font-mono-race text-[9px] text-amber-300">
                    Enter at least one 2+ letter word (falls back to Standard if empty).
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Personal Best Ghost Car */}
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-black text-white">
                  <Ghost className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-display text-xs font-bold tracking-wider text-white uppercase">
                    Personal Best Ghost
                  </p>
                  <p className="font-mono-race text-[9px] text-neutral-400">
                    {activeGhost
                      ? `${mode.toUpperCase()} · ${DIFFICULTIES[difficulty].label}: ${activeGhost.wpm} WPM (${
                          mode === "gp"
                            ? `${activeGhost.timeSeconds.toFixed(1)}s`
                            : `${activeGhost.distanceMeters}m`
                        })`
                      : `No ${mode.toUpperCase()} · ${DIFFICULTIES[difficulty].label} ghost yet — finish a solo run!`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleGhost}
                aria-pressed={ghostEnabled}
                className={`font-display cursor-pointer rounded-full border px-3 py-1 text-[10px] font-bold tracking-wider uppercase transition ${
                  ghostEnabled
                    ? "border-white bg-white text-black"
                    : "border-white/25 bg-black text-neutral-400 hover:text-white"
                }`}
              >
                {ghostEnabled ? "ON" : "OFF"}
              </button>
            </div>

            {activeGhost && (
              <div className="mt-2.5 flex justify-end border-t border-white/10 pt-2">
                <button
                  type="button"
                  onClick={onClearGhosts}
                  className="flex cursor-pointer items-center gap-1 font-mono-race text-[9px] text-neutral-400 transition hover:text-white"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear saved ghosts
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-white/10 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="font-display cursor-pointer rounded-xl bg-white px-5 py-2.5 text-xs font-bold italic tracking-[0.16em] text-black uppercase transition hover:bg-neutral-100 active:translate-y-px"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
