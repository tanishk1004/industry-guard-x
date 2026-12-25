import React, { useState } from 'react';
import { Box, Image as ImageIcon } from 'lucide-react';
import { BlueprintVariant, VisualAssetEntry } from '../../data/visualLibrary';

interface PartBlueprintProps {
  variant: BlueprintVariant;
  className?: string;
}

/**
 * Crisp CAD-grade technical blueprint SVG illustrations for every machine part,
 * manufacturing sector, and transportation category beyond the 6 generated photos.
 */
export const PartBlueprintSVG: React.FC<PartBlueprintProps> = ({ variant, className = '' }) => {
  const strokeMain = '#CBD5E1';
  const strokeBlue = '#00A3FF';
  const strokeCyan = '#00C8E8';
  const strokeAmber = '#F59E0B';
  const fillMetal = '#1E293B';
  const fillDeep = '#0F172A';

  const renderSchematic = () => {
    switch (variant) {
      case 'bearing':
        return (
          <g transform="translate(160,100)">
            <circle r="68" fill={fillDeep} stroke={strokeMain} strokeWidth="2.5" />
            <circle r="54" fill="none" stroke={strokeBlue} strokeWidth="1.5" strokeDasharray="5 3" />
            <circle r="30" fill={fillMetal} stroke={strokeMain} strokeWidth="2.5" />
            <circle r="18" fill="#04070D" stroke={strokeCyan} strokeWidth="1.5" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const cx = Math.cos(rad) * 42;
              const cy = Math.sin(rad) * 42;
              return (
                <g key={deg}>
                  <circle cx={cx} cy={cy} r="9" fill="#334155" stroke={strokeMain} strokeWidth="1.5" />
                  <circle cx={cx - 2} cy={cy - 2} r="2.2" fill={strokeCyan} opacity="0.7" />
                </g>
              );
            })}
            <circle cx="0" cy="-68" r="4" fill={strokeAmber} />
            <line x1="0" y1="-68" x2="28" y2="-82" stroke={strokeAmber} strokeWidth="1" />
          </g>
        );
      case 'motor':
        return (
          <g transform="translate(160,100)">
            <rect x="-82" y="-44" width="128" height="88" rx="6" fill={fillMetal} stroke={strokeMain} strokeWidth="2" />
            {[-32, -20, -8, 4, 16, 28].map((y) => (
              <line key={y} x1="-76" y1={y} x2="40" y2={y} stroke="#475569" strokeWidth="3" />
            ))}
            <rect x="46" y="-12" width="46" height="24" rx="2" fill="#334155" stroke={strokeMain} strokeWidth="1.8" />
            <rect x="-102" y="-34" width="20" height="68" rx="3" fill={fillDeep} stroke={strokeBlue} strokeWidth="1.5" />
            <rect x="-40" y="-64" width="42" height="20" rx="2" fill={fillDeep} stroke={strokeCyan} strokeWidth="1.5" />
            <rect x="-66" y="44" width="18" height="12" fill={fillMetal} stroke={strokeMain} strokeWidth="1.5" />
            <rect x="12" y="44" width="18" height="12" fill={fillMetal} stroke={strokeMain} strokeWidth="1.5" />
            <circle cx="-19" cy="-54" r="3.5" fill={strokeCyan} />
          </g>
        );
      case 'turbine':
        return (
          <g transform="translate(160,100)">
            <circle r="66" fill="none" stroke={strokeBlue} strokeWidth="1.5" strokeDasharray="6 4" />
            <circle r="58" fill={fillDeep} stroke={strokeMain} strokeWidth="2" />
            {Array.from({ length: 12 }).map((_, i) => (
              <path
                key={i}
                d="M 0 -18 C 16 -24, 24 -44, 14 -56 L 0 -55 C 6 -40, 2 -26, -6 -18 Z"
                transform={`rotate(${i * 30})`}
                fill="#334155"
                stroke={strokeMain}
                strokeWidth="1.2"
              />
            ))}
            <circle r="18" fill={fillMetal} stroke={strokeCyan} strokeWidth="2" />
            <circle r="6" fill={strokeBlue} />
          </g>
        );
      case 'valve':
        return (
          <g transform="translate(160,104)">
            <rect x="-90" y="-26" width="16" height="52" fill={fillMetal} stroke={strokeMain} strokeWidth="1.8" />
            <rect x="74" y="-26" width="16" height="52" fill={fillMetal} stroke={strokeMain} strokeWidth="1.8" />
            <path d="M -74 -16 L -28 -16 L -20 -36 L 20 -36 L 28 -16 L 74 -16 L 74 16 L 28 16 L 20 36 L -20 36 L -28 16 L -74 16 Z" fill={fillDeep} stroke={strokeMain} strokeWidth="2" />
            <rect x="-6" y="-70" width="12" height="34" fill="#334155" stroke={strokeBlue} strokeWidth="1.5" />
            <ellipse cx="0" cy="-70" rx="34" ry="8" fill="none" stroke={strokeAmber} strokeWidth="4" />
            <circle r="13" fill="none" stroke={strokeCyan} strokeWidth="2" />
          </g>
        );
      case 'robot':
        return (
          <g transform="translate(160,115)">
            <rect x="-54" y="28" width="108" height="22" rx="3" fill={fillMetal} stroke={strokeMain} strokeWidth="2" />
            <circle cx="-26" cy="14" r="14" fill={fillDeep} stroke={strokeBlue} strokeWidth="2" />
            <line x1="-26" y1="14" x2="-10" y2="-48" stroke={strokeMain} strokeWidth="12" strokeLinecap="round" />
            <circle cx="-10" cy="-48" r="11" fill={fillDeep} stroke={strokeCyan} strokeWidth="2" />
            <line x1="-10" y1="-48" x2="54" y2="-32" stroke={strokeMain} strokeWidth="9" strokeLinecap="round" />
            <circle cx="54" cy="-32" r="8" fill={fillMetal} stroke={strokeAmber} strokeWidth="2" />
            <path d="M 62 -38 L 78 -44 M 62 -26 L 78 -20" stroke={strokeCyan} strokeWidth="2.5" strokeLinecap="round" />
          </g>
        );
      case 'rail':
      case 'road_vehicle':
        return (
          <g transform="translate(160,104)">
            <circle r="58" fill={fillDeep} stroke={strokeMain} strokeWidth="3" />
            <circle r="44" fill="#1E293B" stroke={strokeBlue} strokeWidth="1.5" strokeDasharray="4 4" />
            <circle r="18" fill={fillMetal} stroke={strokeCyan} strokeWidth="2" />
            <path d="M 28 -36 C 54 -18, 54 18, 28 36 L 14 26 C 32 14, 32 -14, 14 -26 Z" fill="#475569" stroke={strokeAmber} strokeWidth="2" />
            {[0, 60, 120, 180, 240, 300].map((d) => {
              const r = (d * Math.PI) / 180;
              return <circle key={d} cx={Math.cos(r) * 32} cy={Math.sin(r) * 32} r="2.6" fill={strokeCyan} opacity="0.65" />;
            })}
          </g>
        );
      case 'aviation':
        return (
          <g transform="translate(160,100)">
            <ellipse cx="0" cy="0" rx="88" ry="30" fill={fillMetal} stroke={strokeMain} strokeWidth="2" />
            <ellipse cx="-68" cy="0" rx="18" ry="26" fill={fillDeep} stroke={strokeBlue} strokeWidth="2" />
            {Array.from({ length: 10 }).map((_, i) => (
              <line key={i} x1="-68" y1="0" x2={-68 + Math.cos((i * Math.PI) / 5) * 16} y2={Math.sin((i * Math.PI) / 5) * 24} stroke={strokeCyan} strokeWidth="1.5" />
            ))}
            <path d="M 88 -12 L 106 -6 L 106 6 L 88 12 Z" fill="#334155" stroke={strokeAmber} strokeWidth="1.5" />
            <line x1="-30" y1="-30" x2="-30" y2="30" stroke={strokeBlue} strokeWidth="1.5" strokeDasharray="3 3" />
          </g>
        );
      case 'marine':
        return (
          <g transform="translate(160,104)">
            <path d="M -90 12 L -56 36 L 68 36 L 94 4 L -70 4 Z" fill={fillMetal} stroke={strokeMain} strokeWidth="2" />
            <rect x="-26" y="-26" width="54" height="30" fill={fillDeep} stroke={strokeBlue} strokeWidth="1.8" />
            <rect x="6" y="-44" width="16" height="18" fill="#334155" stroke={strokeAmber} strokeWidth="1.5" />
            <circle cx="-78" cy="24" r="10" fill={fillDeep} stroke={strokeCyan} strokeWidth="2" />
            <line x1="-102" y1="44" x2="104" y2="44" stroke={strokeBlue} strokeWidth="1.5" strokeDasharray="6 4" opacity="0.6" />
          </g>
        );
      case 'conveyor':
      case 'belt_pulley':
        return (
          <g transform="translate(160,102)">
            <rect x="-82" y="-22" width="164" height="44" rx="22" fill={fillDeep} stroke={strokeMain} strokeWidth="2.5" />
            <circle cx="-60" cy="0" r="16" fill={fillMetal} stroke={strokeBlue} strokeWidth="2" />
            <circle cx="60" cy="0" r="16" fill={fillMetal} stroke={strokeCyan} strokeWidth="2" />
            {[-30, 0, 30].map((x) => (
              <circle key={x} cx={x} cy="12" r="5" fill="#334155" stroke={strokeMain} strokeWidth="1.2" />
            ))}
            <line x1="-44" y1="-34" x2="44" y2="-34" stroke={strokeAmber} strokeWidth="1.5" strokeDasharray="4 3" />
          </g>
        );
      case 'cnc':
      case 'cutting_tool':
        return (
          <g transform="translate(160,100)">
            <rect x="-74" y="-54" width="148" height="108" rx="4" fill={fillDeep} stroke={strokeMain} strokeWidth="2" />
            <rect x="-24" y="-44" width="48" height="36" fill={fillMetal} stroke={strokeBlue} strokeWidth="1.8" />
            <polygon points="-10,-8 10,-8 4,34 -4,34" fill="#475569" stroke={strokeCyan} strokeWidth="1.8" />
            <rect x="-56" y="34" width="112" height="12" fill={fillMetal} stroke={strokeMain} strokeWidth="1.5" />
            <line x1="-56" y1="26" x2="56" y2="26" stroke={strokeAmber} strokeWidth="1" strokeDasharray="4 3" />
          </g>
        );
      case 'exchanger':
      case 'boiler':
      case 'cooling':
        return (
          <g transform="translate(160,100)">
            <rect x="-76" y="-34" width="152" height="68" rx="18" fill={fillDeep} stroke={strokeMain} strokeWidth="2" />
            {[-18, -6, 6, 18].map((y) => (
              <line key={y} x1="-60" y1={y} x2="60" y2={y} stroke={strokeBlue} strokeWidth="2" />
            ))}
            <rect x="-50" y="-52" width="16" height="18" fill={fillMetal} stroke={strokeCyan} strokeWidth="1.5" />
            <rect x="34" y="34" width="16" height="18" fill={fillMetal} stroke={strokeAmber} strokeWidth="1.5" />
          </g>
        );
      case 'transformer':
      case 'sensor_panel':
        return (
          <g transform="translate(160,100)">
            <rect x="-64" y="-50" width="128" height="100" rx="4" fill={fillDeep} stroke={strokeMain} strokeWidth="2" />
            <rect x="-46" y="-32" width="38" height="44" fill={fillMetal} stroke={strokeBlue} strokeWidth="1.5" />
            <rect x="8" y="-32" width="38" height="44" fill={fillMetal} stroke={strokeCyan} strokeWidth="1.5" />
            <line x1="-46" y1="28" x2="46" y2="28" stroke={strokeAmber} strokeWidth="2" />
            <circle cx="-30" cy="-10" r="4" fill={strokeCyan} />
            <circle cx="27" cy="-10" r="4" fill={strokeBlue} />
          </g>
        );
      case 'energy':
        return (
          <g transform="translate(160,106)">
            <line x1="0" y1="-26" x2="0" y2="48" stroke={strokeMain} strokeWidth="6" />
            {[0, 120, 240].map((d) => (
              <path
                key={d}
                d="M 0 0 C -8 -20, -4 -44, 0 -58 C 4 -44, 8 -20, 0 0 Z"
                transform={`translate(0,-26) rotate(${d})`}
                fill={fillMetal}
                stroke={strokeCyan}
                strokeWidth="1.6"
              />
            ))}
            <circle cx="0" cy="-26" r="8" fill={fillDeep} stroke={strokeBlue} strokeWidth="2" />
          </g>
        );
      case 'forklift_crane':
        return (
          <g transform="translate(160,104)">
            <rect x="-66" y="4" width="66" height="32" rx="4" fill={fillMetal} stroke={strokeMain} strokeWidth="2" />
            <line x1="12" y1="-52" x2="12" y2="38" stroke={strokeBlue} strokeWidth="6" />
            <path d="M 16 28 L 76 28 M 16 14 L 56 14" stroke={strokeAmber} strokeWidth="3" />
            <circle cx="-48" cy="40" r="12" fill={fillDeep} stroke={strokeCyan} strokeWidth="2" />
            <circle cx="-12" cy="40" r="12" fill={fillDeep} stroke={strokeCyan} strokeWidth="2" />
          </g>
        );
      default:
        // Precision gear/system blueprint fallback
        return (
          <g transform="translate(160,100)">
            <circle r="54" fill={fillDeep} stroke={strokeMain} strokeWidth="2" strokeDasharray="8 4" />
            <circle r="36" fill={fillMetal} stroke={strokeBlue} strokeWidth="2" />
            <circle r="14" fill="#04070D" stroke={strokeCyan} strokeWidth="2" />
            <line x1="-76" y1="0" x2="76" y2="0" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="0" y1="-70" x2="0" y2="70" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx="38" cy="-38" r="3.5" fill={strokeAmber} />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 320 200"
      className={`w-full h-full bg-[#060B14] ${className}`}
      role="img"
      aria-label={`Technical blueprint schematic for ${variant}`}
    >
      <defs>
        <pattern id={`igx-grid-${variant}`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="0.8" />
        </pattern>
        <radialGradient id={`igx-glow-${variant}`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="rgba(0,163,255,0.16)" />
          <stop offset="100%" stopColor="rgba(4,7,13,0)" />
        </radialGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#igx-grid-${variant})`} />
      <rect width="320" height="200" fill={`url(#igx-glow-${variant})`} />
      {/* Subtle CAD corner brackets */}
      <path d="M 12 24 L 12 12 L 24 12 M 296 12 L 308 12 L 308 24 M 12 176 L 12 188 L 24 188 M 296 188 L 308 188 L 308 176" fill="none" stroke="rgba(0,200,232,0.35)" strokeWidth="1.2" />
      {renderSchematic()}
    </svg>
  );
};

interface UniversalAssetImageProps {
  asset: VisualAssetEntry;
  aspectClass?: string;
  showModeLabel?: boolean;
  className?: string;
  onInspect3D?: () => void;
}

/**
 * Resilient media wrapper rendering studio photography when available and
 * crisp engineering CAD blueprints as primary vector or automatic fallback.
 * Never displays broken image frames and transparently labels 2D Reference vs Interactive 3D.
 */
export const UniversalAssetImage: React.FC<UniversalAssetImageProps> = ({
  asset,
  aspectClass = 'aspect-[16/10]',
  showModeLabel = true,
  className = '',
  onInspect3D,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showPhoto = Boolean(asset.photoUrl && !imgFailed);

  return (
    <div className={`relative overflow-hidden bg-[#060B14] ${aspectClass} ${className}`}>
      {showPhoto ? (
        <img
          src={asset.photoUrl}
          alt={asset.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <PartBlueprintSVG variant={asset.blueprint} />
      )}

      {/* Measured contrast scrim for crisp readability */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#04070D]/80 via-[#04070D]/10 to-transparent" />

      {showModeLabel && (
        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[10px] font-mono">
          <span className="inline-flex items-center gap-1 text-[#E2E8F0] tracking-wide">
            {asset.hasInteractive3D ? (
              <>
                <Box className="w-3 h-3 text-[#00C8E8]" />
                Interactive 3D
              </>
            ) : (
              <>
                <ImageIcon className="w-3 h-3 text-[#94A3B8]" />
                2D Reference
              </>
            )}
          </span>
          {onInspect3D && asset.hasInteractive3D && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspect3D();
              }}
              className="px-2 py-0.5 rounded bg-[#00A3FF]/90 hover:bg-[#00C8E8] text-[#04070D] font-semibold transition cursor-pointer"
            >
              Inspect 3D
            </button>
          )}
        </div>
      )}
    </div>
  );
};
