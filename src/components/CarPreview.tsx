import type { CarLivery } from "../game/types";
import { cn } from "../utils/cn";

interface CarPreviewProps {
  livery: CarLivery;
  className?: string;
  /** Unique suffix so multiple previews don't share gradient ids. */
  idSuffix: string;
}

/**
 * Crisp top-down garage render of a car, matching the livery (stripes, aero pack
 * and glow) that the canvas racer uses on track.
 */
export function CarPreview({ livery, className, idSuffix }: CarPreviewProps) {
  const bodyId = `car-body-${idSuffix}`;
  const glassId = `car-glass-${idSuffix}`;
  const glowId = `car-glow-${idSuffix}`;

  const wing =
    livery.wingStyle === "ducktail" ? (
      <g>
        <rect x="6" y="12" width="4" height="20" rx="2" fill={livery.wing} />
        <rect x="5.4" y="11.2" width="2.4" height="21.6" rx="1.2" fill={livery.accent} />
      </g>
    ) : livery.wingStyle === "swan" ? (
      <g>
        <rect x="12" y="19" width="6" height="6" rx="1.5" fill={livery.wing} opacity="0.9" />
        <rect x="3.4" y="14" width="4.6" height="16" rx="2" fill={livery.wing} />
        <rect x="3" y="13.2" width="5.4" height="1.6" rx="0.8" fill={livery.accent} />
        <rect x="3" y="29.2" width="5.4" height="1.6" rx="0.8" fill={livery.accent} />
      </g>
    ) : (
      <g>
        <rect x="2.6" y="11.4" width="5.6" height="21.2" rx="1.8" fill={livery.wing} />
        <rect x="2.2" y="10.6" width="6" height="2" rx="1" fill={livery.accent} />
        <rect x="2.2" y="31.4" width="6" height="2" rx="1" fill={livery.accent} />
      </g>
    );

  const stripes =
    livery.stripeStyle === "twin" ? (
      <g fill={livery.stripe}>
        <rect x="8" y="19" width="78" height="2.2" />
        <rect x="8" y="22.8" width="78" height="2.2" />
      </g>
    ) : livery.stripeStyle === "center" ? (
      <g>
        <rect x="8" y="20" width="78" height="4" fill={livery.stripe} />
        <rect x="8" y="23" width="78" height="0.9" fill="rgba(0,0,0,0.22)" />
      </g>
    ) : livery.stripeStyle === "offset" ? (
      <g fill={livery.stripe}>
        <rect x="8" y="26" width="78" height="1.6" />
        <rect x="8" y="28.6" width="78" height="1" />
      </g>
    ) : null;

  return (
    <svg
      viewBox="0 0 100 44"
      role="img"
      aria-label="Selected car preview"
      className={cn("block h-full w-full", className)}
    >
      <defs>
        <linearGradient id={bodyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={livery.bodyHighlight} />
          <stop offset="32%" stopColor={livery.body} />
          <stop offset="78%" stopColor={livery.body} />
          <stop offset="100%" stopColor={livery.bodyShade} />
        </linearGradient>
        <linearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="60%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={livery.glow} stopOpacity="0.34" />
          <stop offset="100%" stopColor={livery.glow} stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="50" cy="35" rx="43" ry="6.5" fill="rgba(0,0,0,0.5)" />
      <ellipse cx="50" cy="22" rx="48" ry="21" fill={`url(#${glowId})`} />

      {/* Tires */}
      <g fill="#10131A">
        <rect x="66" y="6.4" width="12" height="4.6" rx="2" />
        <rect x="66" y="33" width="12" height="4.6" rx="2" />
        <rect x="22" y="5.6" width="13" height="4.9" rx="2" />
        <rect x="22" y="33.5" width="13" height="4.9" rx="2" />
      </g>

      {/* Chassis */}
      <path
        d="M9 14.6 L13 10.6 L68 10.4 Q88 12.4 92.4 22 Q88 31.6 68 33.6 L13 33.4 L9 29.4 Z"
        fill={`url(#${bodyId})`}
        stroke={livery.bodyShade}
        strokeWidth="0.8"
      />
      {stripes}

      {/* Hood vent + rear deck slats */}
      <path d="M74 18.6 L83 19.8 L83 24.2 L74 25.4 Z" fill="rgba(15,18,28,0.5)" />
      <g fill="rgba(12,16,24,0.36)">
        <rect x="19" y="16.4" width="1.5" height="11.2" />
        <rect x="22.4" y="16.4" width="1.5" height="11.2" />
        <rect x="25.8" y="16.4" width="1.5" height="11.2" />
      </g>

      {/* Cockpit canopy + roof cap */}
      <path
        d="M47 14.4 Q64 13.4 68.6 18 Q70.4 22 68.6 26 Q64 30.6 47 29.6 Q43.6 22 47 14.4 Z"
        fill={`url(#${glassId})`}
      />
      <path d="M48 16.6 L60 16 Q62.6 22 60 28 L48 27.4 Q45.6 22 48 16.6 Z" fill={livery.body} />

      {wing}
      <g fill={livery.accent}>
        <rect x="75" y="13.6" width="4" height="3" rx="1" />
        <rect x="75" y="27.4" width="4" height="3" rx="1" />
      </g>

      {/* Headlight lenses */}
      <g fill="#FFFDF2">
        <rect x="85.4" y="16.2" width="4.4" height="3" rx="1.4" />
        <rect x="85.4" y="24.8" width="4.4" height="3" rx="1.4" />
      </g>

      {/* Tail lamps */}
      <g fill="#FF3B56">
        <rect x="9.6" y="16.6" width="2.4" height="3.6" rx="0.8" />
        <rect x="9.6" y="23.8" width="2.4" height="3.6" rx="0.8" />
      </g>
    </svg>
  );
}
