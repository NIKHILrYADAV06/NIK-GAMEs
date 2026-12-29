import { BookOpen, Box, Check, Ghost, Palette, SlidersHorizontal, Trash2, X } from "lucide-react";
import { DIFFICULTIES, TRACK_THEMES, WORD_PACKS } from "../game/constants";
import type { DifficultyId, GameMode, GhostRun, RenderMode, TrackThemeId, WordPackId } from "../game/types";
import { parseCustomWords } from "../game/words";

interface TrackConfigModalProps {
  mode: GameMode;
  difficulty: DifficultyId;
  wordPack: WordPackId;
  customText: string;
  trackTheme: TrackThemeId;
  ghostEnabled: boolean;
  renderMode: RenderMode;
  activeGhost: GhostRun | null;
  onSelectWordPack: (pack: WordPackId) => void;
  onCustomTextChange: (text: string) => void;
  onSelectTrackTheme: (theme: TrackThemeId) => void;
  onSelectRenderMode: (mode: RenderMode) => void;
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
  ghostEnabled,
  renderMode,
  activeGhost,
  onSelectWordPack,
  onCustomTextChange,
  onSelectTrackTheme,
  onSelectRenderMode,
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b0914]/84 px-3 py-4 sm:px-6"
      onClick={onClose}
    >
      <div
        className="pixel-panel animate-modal-rise flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="checkered-strip h-2.5 w-full shrink-0 border-b-2 border-[#f8f4e6]" />

        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#3a3258] bg-[#1b162d] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="pixel-well flex h-8 w-8 items-center justify-center text-[#fbbf24]">
              <SlidersHorizontal className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-xs font-bold text-[#fef08a] uppercase sm:text-sm">
                TRACK &amp; ROM
              </p>
              <p className="font-mono-race mt-0.5 text-[8.5px] text-[#a89fc4]">
                THEME * WORD PACK * GHOST
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close track and words"
            className="tap-icon-sm pixel-btn flex h-8 w-8 cursor-pointer items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
          {/* Camera */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[#a89fc4]">
              <Box className="h-3.5 w-3.5 text-[#38bdf8]" />
              <span className="font-mono-race text-[10px] font-bold uppercase">
                CAMERA MODE
              </span>
            </div>
            <div className="pixel-well grid grid-cols-2 gap-1.5 p-1.5">
              <button
                type="button"
                onClick={() => onSelectRenderMode("3d")}
                aria-pressed={renderMode === "3d"}
                className={`font-mono-race cursor-pointer border-2 py-2 text-[10px] font-bold uppercase ${
                  renderMode === "3d"
                    ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                    : "border-transparent bg-[#141122] text-[#a89fc4] hover:border-[#6c6487] hover:text-[#f8f4e6]"
                }`}
              >
                3D CHASE
              </button>
              <button
                type="button"
                onClick={() => onSelectRenderMode("2d")}
                aria-pressed={renderMode === "2d"}
                className={`font-mono-race cursor-pointer border-2 py-2 text-[10px] font-bold uppercase ${
                  renderMode === "2d"
                    ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                    : "border-transparent bg-[#141122] text-[#a89fc4] hover:border-[#6c6487] hover:text-[#f8f4e6]"
                }`}
              >
                2D PIXEL
              </button>
            </div>
          </div>

          {/* Theme */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[#a89fc4]">
              <Palette className="h-3.5 w-3.5 text-[#fbbf24]" />
              <span className="font-mono-race text-[10px] font-bold uppercase">
                CIRCUIT PALETTE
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
                    className={`relative flex cursor-pointer flex-col items-start gap-1.5 border-2 p-2.5 text-left shadow-[2px_2px_0_#040308] ${
                      selected
                        ? "border-[#fef08a] bg-[#2c244a]"
                        : "border-[#3a3258] bg-[#141122] hover:border-[#f8f4e6]"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <div className="flex items-center gap-1">
                        {theme.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="h-3 w-3 border border-[#0b0914]"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {selected && (
                        <span className="flex h-4 w-4 items-center justify-center border border-[#0b0914] bg-[#fbbf24] text-[#0b0914]">
                          <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                        </span>
                      )}
                    </div>
                    <span className="font-mono-race text-[10px] font-bold text-[#fef08a] uppercase">
                      {theme.label}
                    </span>
                    <span className="font-mono-race text-[8px] leading-tight text-[#a89fc4]">
                      {theme.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Word Pack */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[#a89fc4]">
              <BookOpen className="h-3.5 w-3.5 text-[#34d399]" />
              <span className="font-mono-race text-[10px] font-bold uppercase">
                WORD PACK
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
                    className={`relative flex cursor-pointer flex-col items-start gap-0.5 border-2 p-2.5 text-left shadow-[2px_2px_0_#040308] ${
                      selected
                        ? "border-[#fef08a] bg-[#2c244a]"
                        : "border-[#3a3258] bg-[#141122] hover:border-[#f8f4e6]"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-mono-race text-[10px] font-bold text-[#f8f4e6] uppercase">
                        {pack.label}
                      </span>
                      {selected && (
                        <span className="flex h-4 w-4 items-center justify-center border border-[#0b0914] bg-[#fbbf24] text-[#0b0914]">
                          <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                        </span>
                      )}
                    </div>
                    <span className="font-mono-race text-[8.5px] leading-snug text-[#a89fc4]">
                      {pack.description}
                    </span>
                  </button>
                );
              })}
            </div>

            {wordPack === "custom" && (
              <div className="pixel-well mt-2.5 p-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-mono-race text-[9px] text-[#a89fc4] uppercase">
                    CUSTOM WORDS (A-Z)
                  </span>
                  <span className="font-mono-race text-[9px] font-bold text-[#fef08a]">
                    {customCount} WRD
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={800}
                  value={customText}
                  onChange={(e) => onCustomTextChange(e.target.value)}
                  placeholder="Paste or type words to race on..."
                  className="no-zoom font-mono-race w-full resize-none border-2 border-[#3a3258] bg-[#0b0914] p-2 text-xs leading-relaxed text-[#f8f4e6] outline-none placeholder:text-[#6c6487] focus:border-[#fef08a]"
                />
                {customCount === 0 && (
                  <p className="font-mono-race mt-1 text-[9px] text-[#fbbf24]">
                    Add 1+ word (2+ letters). Falls back to Standard if empty.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Ghost Car */}
          <div className="pixel-panel-dim p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="pixel-well flex h-8 w-8 items-center justify-center text-[#f8f4e6]">
                  <Ghost className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-mono-race text-[10px] font-bold text-[#f8f4e6] uppercase">
                    PB GHOST CAR
                  </p>
                  <p className="font-mono-race text-[8.5px] text-[#a89fc4]">
                    {activeGhost
                      ? `${mode.toUpperCase()} * ${DIFFICULTIES[difficulty].label}: ${activeGhost.wpm} WPM`
                      : `No ${mode.toUpperCase()} ghost saved yet`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleGhost}
                aria-pressed={ghostEnabled}
                className={`font-mono-race cursor-pointer border-2 px-3 py-1 text-[10px] font-bold uppercase ${
                  ghostEnabled
                    ? "border-[#fef08a] bg-[#fbbf24] text-[#0b0914]"
                    : "border-[#3a3258] bg-[#0b0914] text-[#a89fc4] hover:border-[#f8f4e6]"
                }`}
              >
                {ghostEnabled ? "ON" : "OFF"}
              </button>
            </div>

            {activeGhost && (
              <div className="mt-2.5 flex justify-end border-t-2 border-[#3a3258] pt-2">
                <button
                  type="button"
                  onClick={onClearGhosts}
                  className="font-mono-race flex cursor-pointer items-center gap-1 text-[9px] text-[#a89fc4] hover:text-[#ef4444]"
                >
                  <Trash2 className="h-3 w-3" />
                  CLEAR GHOSTS
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end border-t-2 border-[#3a3258] bg-[#1b162d] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn-gold font-display cursor-pointer px-5 py-2 text-[10px] font-bold uppercase"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
