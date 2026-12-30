import { useId } from "react";
import type { CarLivery } from "../drive/types";
import { cn } from "../utils/cn";

interface CarPreviewProps {
  livery: CarLivery;
  className?: string;
  /** Kept for API compatibility across previews. */
  idSuffix?: string;
}

/**
 * Smooth vector top-down GT racer preview.
 * Reflects body paint, shading, stripe style, rear wing pack, and underglow.
 */
export function CarPreview({ livery, className }: CarPreviewProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const bodyGradId = `car-body-${uid}`;
  const glassGradId = `car-glass-${uid}`;
  const glowGradId = `car-glow-${uid}`;
  const shadowGradId = `car-shadow-${uid}`;
  const clipId = `car-clip-${uid}`;

  const bodyPath =
    "M40 52 C90 38 170 34 228 42 C268 48 296 62 304 76 C306 82 306 86 302 92 C292 108 262 120 224 124 C170 130 92 128 46 116 C35 110 31 96 33 80 C34 67 35 58 40 52 Z";

  const wing =
    livery.wingStyle === "ducktail" ? (
      <g>
        <rect x="34" y="64" width="16" height="7" rx="3.5" fill="#0b0d12" opacity="0.8" />
        <rect x="34" y="89" width="16" height="7" rx="3.5" fill="#0b0d12" opacity="0.8" />
        <rect x="24" y="44" width="13" height="72" rx="6.5" fill={livery.wing} />
        <rect x="24" y="44" width="13" height="10" rx="5" fill={livery.accent} opacity="0.9" />
        <rect x="24" y="106" width="13" height="10" rx="5" fill={livery.accent} opacity="0.9" />
      </g>
    ) : livery.wingStyle === "swan" ? (
      <g>
        <path d="M36 68 L54 74" stroke="#0b0d12" strokeWidth="7" strokeLinecap="round" opacity="0.8" />
        <path d="M36 92 L54 86" stroke="#0b0d12" strokeWidth="7" strokeLinecap="round" opacity="0.8" />
        <rect x="24" y="46" width="11" height="68" rx="5.5" fill={livery.wing} />
        <rect x="18" y="38" width="18" height="13" rx="6" fill={livery.accent} />
        <rect x="18" y="109" width="18" height="13" rx="6" fill={livery.accent} />
      </g>
    ) : (
      <g>
        <path d="M36 66 L52 72" stroke="#0b0d12" strokeWidth="8" strokeLinecap="round" opacity="0.85" />
        <path d="M36 94 L52 88" stroke="#0b0d12" strokeWidth="8" strokeLinecap="round" opacity="0.85" />
        <rect x="20" y="40" width="15" height="80" rx="7" fill={livery.wing} />
        <rect x="13" y="31" width="21" height="14" rx="7" fill={livery.accent} />
        <rect x="13" y="115" width="21" height="14" rx="7" fill={livery.accent} />
      </g>
    );

  const stripes =
    livery.stripeStyle === "twin" ? (
      <g fill={livery.stripe}>
        <rect x="28" y="67" width="284" height="7" rx="3.5" />
        <rect x="28" y="86" width="284" height="7" rx="3.5" />
      </g>
    ) : livery.stripeStyle === "center" ? (
      <g><rect x="28" y="72" width="284" height="16" rx="8" fill={livery.stripe} /></g>
    ) : livery.stripeStyle === "offset" ? (
      <g fill={livery.stripe}>
        <rect x="28" y="100" width="284" height="9" rx="4.5" opacity="0.9" />
        <rect x="28" y="113" width="284" height="4" rx="2" opacity="0.55" />
      </g>
    ) : null;

  const tire = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width="38" height="20" rx="9" fill="#0b0d12" />
      <rect x={x + 7} y={y + 5} width="24" height="10" rx="5" fill="#454f61" />
      <rect x={x + 12} y={y + 8} width="14" height="4" rx="2" fill="#8b96a8" opacity="0.8" />
    </g>
  );

  return (
    <svg
      viewBox="0 0 320 160"
      role="img"
      aria-label="Car preview"
      className={cn("block h-full w-full", className)}
    >
      <defs>
        <linearGradient id={bodyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={livery.bodyHighlight} />
          <stop offset="0.45" stopColor={livery.body} />
          <stop offset="1" stopColor={livery.bodyShade} />
        </linearGradient>
        <linearGradient id={glassGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2e4d69" />
          <stop offset="0.5" stopColor="#12233a" />
          <stop offset="1" stopColor="#0a1424" />
        </linearGradient>
        <radialGradient id={glowGradId} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={livery.glow} stopOpacity="0.4" />
          <stop offset="1" stopColor={livery.glow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={shadowGradId} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000000" stopOpacity="0.5" />
          <stop offset="1" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <clipPath id={clipId}><path d={bodyPath} /></clipPath>
      </defs>

      {/* Soft ground shadow & underglow */}
      <ellipse cx="164" cy="86" rx="150" ry="54" fill={`url(#${glowGradId})`} />
      <ellipse cx="162" cy="118" rx="138" ry="20" fill={`url(#${shadowGradId})`} />

      {/* Tires */}
      {tire(238, 22)}
      {tire(238, 118)}
      {tire(50, 22)}
      {tire(50, 118)}

      {/* Rear wing */}
      {wing}

      {/* Main chassis body */}
      <path d={bodyPath} fill={`url(#${bodyGradId})`} stroke="rgba(0,0,0,0.35)" strokeWidth="2" />

      {/* Clipped shading, highlight, and stripes */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="28" y="36" width="284" height="20" fill={livery.bodyHighlight} opacity="0.45" />
        <rect x="28" y="104" width="284" height="28" fill={livery.bodyShade} opacity="0.55" />
        {stripes}
        {/* Hood vents */}
        <rect x="236" y="56" width="28" height="8" rx="4" fill="#0f121d" opacity="0.35" />
        <rect x="236" y="96" width="28" height="8" rx="4" fill="#0f121d" opacity="0.35" />
        <rect x="230" y="74" width="32" height="12" rx="6" fill="#0f121d" opacity="0.3" />
      </g>

      {/* Rear deck vents */}
      <g fill="#0b0914" opacity="0.4">
        <rect x="88" y="63" width="20" height="6" rx="3" />
        <rect x="88" y="77" width="20" height="6" rx="3" />
        <rect x="88" y="91" width="20" height="6" rx="3" />
      </g>

      {/* Canopy glass */}
      <path
        d="M130 54 C160 46 196 48 212 62 C218 72 218 88 210 98 C194 112 158 114 132 106 C122 102 118 92 120 80 C121 68 124 59 130 54 Z"
        fill={`url(#${glassGradId})`}
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1.5"
      />
      <ellipse cx="168" cy="63" rx="34" ry="7" fill="#e2e8f0" opacity="0.3" transform="rotate(-7 168 63)" />

      {/* Roof cap */}
      <path
        d="M140 62 C164 56 190 60 200 72 C204 80 204 90 198 97 C186 106 160 106 146 98 C138 90 136 70 140 62 Z"
        fill={`url(#${bodyGradId})`}
        stroke="rgba(0,0,0,0.25)"
        strokeWidth="1.5"
      />

      {/* Door seams */}
      <path d="M150 110 C146 94 146 68 152 52" fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="2" />
      <path d="M214 108 C220 92 220 70 214 54" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="2" />

      {/* Mirrors */}
      <rect x="204" y="46" width="15" height="8" rx="4" fill={livery.body} stroke="rgba(0,0,0,0.35)" />
      <rect x="204" y="106" width="15" height="8" rx="4" fill={livery.body} stroke="rgba(0,0,0,0.35)" />

      {/* Side aero intakes */}
      <rect x="108" y="42" width="24" height="8" rx="4" fill={livery.accent} opacity="0.9" />
      <rect x="108" y="110" width="24" height="8" rx="4" fill={livery.accent} opacity="0.9" />

      {/* Front splitter */}
      <rect x="286" y="66" width="20" height="28" rx="9" fill="#0b0d12" opacity="0.85" />

      {/* Headlights */}
      <rect x="284" y="58" width="17" height="9" rx="4.5" fill="#fef9c3" />
      <rect x="284" y="93" width="17" height="9" rx="4.5" fill="#fef9c3" />
      <rect x="288" y="60.5" width="9" height="4" rx="2" fill="#ffffff" opacity="0.9" />
      <rect x="288" y="95.5" width="9" height="4" rx="2" fill="#ffffff" opacity="0.9" />

      {/* Rear tail lamps */}
      <rect x="33" y="59" width="11" height="11" rx="5.5" fill="#ef4444" />
      <rect x="33" y="90" width="11" height="11" rx="5.5" fill="#ef4444" />
    </svg>
  );
}
