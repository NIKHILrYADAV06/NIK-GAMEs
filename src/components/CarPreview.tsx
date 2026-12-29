import type { CarLivery } from "../game/types";
import { cn } from "../utils/cn";

interface CarPreviewProps {
  livery: CarLivery;
  className?: string;
  /** Kept for API compatibility across previews. */
  idSuffix?: string;
}

/**
 * 16-bit pixel-art top-down GT racer sprite on a strict 32x16 grid.
 * Reflects body paint, shading, stripe style, rear wing pack, and underglow.
 */
export function CarPreview({ livery, className }: CarPreviewProps) {
  const wing =
    livery.wingStyle === "ducktail" ? (
      <g>
        <rect x="2" y="4" width="2" height="8" fill={livery.wing} />
        <rect x="1" y="4" width="1" height="8" fill={livery.accent} />
      </g>
    ) : livery.wingStyle === "swan" ? (
      <g>
        <rect x="4" y="6" width="2" height="4" fill={livery.wing} />
        <rect x="1" y="3" width="2" height="10" fill={livery.wing} />
        <rect x="0" y="3" width="3" height="1" fill={livery.accent} />
        <rect x="0" y="12" width="3" height="1" fill={livery.accent} />
      </g>
    ) : (
      <g>
        <rect x="1" y="2" width="2" height="12" fill={livery.wing} />
        <rect x="0" y="2" width="3" height="1" fill={livery.accent} />
        <rect x="0" y="13" width="3" height="1" fill={livery.accent} />
      </g>
    );

  const stripes =
    livery.stripeStyle === "twin" ? (
      <g fill={livery.stripe}>
        <rect x="3" y="6" width="25" height="1" />
        <rect x="3" y="9" width="25" height="1" />
      </g>
    ) : livery.stripeStyle === "center" ? (
      <g>
        <rect x="3" y="7" width="25" height="2" fill={livery.stripe} />
        <rect x="3" y="9" width="25" height="1" fill="rgba(0,0,0,0.22)" />
      </g>
    ) : livery.stripeStyle === "offset" ? (
      <g fill={livery.stripe}>
        <rect x="3" y="10" width="25" height="1" />
        <rect x="3" y="11" width="18" height="1" opacity="0.65" />
      </g>
    ) : null;

  return (
    <svg
      viewBox="0 0 32 16"
      role="img"
      aria-label="Pixel car preview"
      shapeRendering="crispEdges"
      className={cn("pixel-canvas block h-full w-full", className)}
    >
      {/* Stepped pixel underglow & shadow */}
      <rect x="3" y="13" width="25" height="2" fill="rgba(0,0,0,0.55)" />
      <rect x="2" y="2" width="28" height="12" fill={livery.glow} opacity="0.14" />
      <rect x="5" y="1" width="22" height="14" fill={livery.glow} opacity="0.1" />

      {/* Blocky pixel tires */}
      <g fill="#0b0914">
        <rect x="21" y="1" width="5" height="2" />
        <rect x="21" y="13" width="5" height="2" />
        <rect x="6" y="1" width="5" height="2" />
        <rect x="6" y="13" width="5" height="2" />
      </g>
      {/* Tire rim highlight pixels */}
      <g fill="#52525b">
        <rect x="22" y="1" width="2" height="1" />
        <rect x="22" y="14" width="2" height="1" />
        <rect x="7" y="1" width="2" height="1" />
        <rect x="7" y="14" width="2" height="1" />
      </g>

      {/* Pixel dark outline around chassis */}
      <rect x="2" y="3" width="27" height="10" fill="#07060d" />
      <rect x="29" y="5" width="1" height="6" fill="#07060d" />
      <rect x="28" y="4" width="1" height="8" fill="#07060d" />

      {/* Main chassis body */}
      <rect x="3" y="3" width="24" height="10" fill={livery.body} />
      <rect x="27" y="4" width="2" height="8" fill={livery.body} />
      <rect x="29" y="6" width="1" height="4" fill={livery.body} />

      {/* Top pixel bevel highlight & bottom shade */}
      <rect x="3" y="3" width="24" height="2" fill={livery.bodyHighlight} />
      <rect x="27" y="4" width="2" height="1" fill={livery.bodyHighlight} />
      <rect x="3" y="11" width="24" height="2" fill={livery.bodyShade} />
      <rect x="27" y="11" width="2" height="1" fill={livery.bodyShade} />

      {/* Racing stripes */}
      {stripes}

      {/* Hood intake vent */}
      <rect x="23" y="6" width="3" height="4" fill="#0f121d" opacity="0.55" />
      {/* Rear engine louvres */}
      <g fill="#0b0914" opacity="0.45">
        <rect x="6" y="5" width="1" height="6" />
        <rect x="8" y="5" width="1" height="6" />
        <rect x="10" y="5" width="1" height="6" />
      </g>

      {/* Canopy glass with stepped pixel glint */}
      <rect x="13" y="4" width="8" height="8" fill="#0f172a" />
      <rect x="21" y="5" width="1" height="6" fill="#1e293b" />
      <rect x="19" y="5" width="1" height="2" fill="#94a3b8" />
      <rect x="20" y="5" width="1" height="1" fill="#e2e8f0" />

      {/* Roof cap */}
      <rect x="14" y="5" width="5" height="6" fill={livery.body} />
      <rect x="14" y="5" width="5" height="1" fill={livery.bodyHighlight} />
      <rect x="14" y="10" width="5" height="1" fill={livery.bodyShade} />

      {/* Side aero intakes */}
      <rect x="23" y="3" width="2" height="1" fill={livery.accent} />
      <rect x="23" y="12" width="2" height="1" fill={livery.accent} />

      {/* Rear wing */}
      {wing}

      {/* Front headlights */}
      <g fill="#fef9c3">
        <rect x="28" y="5" width="2" height="2" />
        <rect x="28" y="9" width="2" height="2" />
      </g>

      {/* Rear tail lamps */}
      <g fill="#ef4444">
        <rect x="2" y="5" width="1" height="2" />
        <rect x="2" y="9" width="1" height="2" />
      </g>
    </svg>
  );
}
