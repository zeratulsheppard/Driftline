import React, {useState} from 'react';
import {SpeciesKey} from './types';

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const SPECIES_PALETTES: Record<
  SpeciesKey,
  {bg: string; frame: string; skin: string[]; accent: string[]; suit: string[]}
> = {
  Terran: {
    bg: '#091522',
    frame: '#38bdf8',
    skin: ['#d9a07e', '#b97a57', '#e5b899', '#8d5b3e'],
    accent: ['#38bdf8', '#f59e0b', '#fb7185', '#22d3ee'],
    suit: ['#1e293b', '#172554', '#27272a', '#1e3a5f'],
  },
  Vaelor: {
    bg: '#0a1026',
    frame: '#a78bfa',
    skin: ['#8b9cf5', '#76a9d6', '#a594f9', '#67b7d1'],
    accent: ['#22d3ee', '#c084fc', '#38bdf8', '#5eead4'],
    suit: ['#1e1b4b', '#172038', '#251942'],
  },
  Kethri: {
    bg: '#16110b',
    frame: '#f59e0b',
    skin: ['#9ca3af', '#78716c', '#a8a29e', '#64748b'],
    accent: ['#f59e0b', '#fb923c', '#facc15', '#38bdf8'],
    suit: ['#292524', '#312316', '#1f2937'],
  },
  Solari: {
    bg: '#13160c',
    frame: '#34d399',
    skin: ['#f3d5a5', '#e9c48c', '#d9b99b', '#f5deb3'],
    accent: ['#34d399', '#fbbf24', '#2dd4bf', '#fde047'],
    suit: ['#134e4a', '#1e293b', '#1b3830'],
  },
  'Orin-Synth': {
    bg: '#07181a',
    frame: '#22d3ee',
    skin: ['#cbd5e1', '#94a3b8', '#e2e8f0', '#64748b'],
    accent: ['#22d3ee', '#34d399', '#38bdf8', '#a78bfa'],
    suit: ['#0f172a', '#132a36', '#1e293b'],
  },
};

export interface CrewPortraitProps {
  species: SpeciesKey;
  seed: string;
  hpPct?: number;
  stress?: number;
  alive?: boolean;
  size?: number;
  className?: string;
}

/**
 * Deterministic retro-terminal cybernetic SVG portrait unique to each crew member's
 * species and seed, with low-health and high-stress status indicators.
 */
export function CrewPortrait({
  species,
  seed,
  hpPct = 100,
  stress = 0,
  alive = true,
  size = 48,
  className = '',
}: CrewPortraitProps) {
  const h = hashStr(`${species}:${seed}`);
  const pal = SPECIES_PALETTES[species] ?? SPECIES_PALETTES.Terran;
  const skin = pal.skin[h % pal.skin.length];
  const accent = pal.accent[(h >> 3) % pal.accent.length];
  const suit = pal.suit[(h >> 6) % pal.suit.length];
  const variant = (h >> 9) % 3;
  const hasVisor = (h >> 11) % 2 === 0;

  const lowHp = alive && hpPct < 45;
  const highStress = alive && stress >= 70;
  const borderCol = !alive
    ? '#7f1d1d'
    : lowHp
      ? '#ef4444'
      : highStress
        ? '#f59e0b'
        : pal.frame;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 rounded-md overflow-hidden ${className}`}
      aria-hidden="true">
      {/* Dark terminal backing + subtle scanlines */}
      <rect width="64" height="64" rx="6" fill={pal.bg} />
      <g opacity={alive ? 0.16 : 0.08} stroke={accent} strokeWidth="0.6">
        <line x1="0" y1="12" x2="64" y2="12" />
        <line x1="0" y1="24" x2="64" y2="24" />
        <line x1="0" y1="36" x2="64" y2="36" />
        <line x1="0" y1="48" x2="64" y2="48" />
      </g>

      <g opacity={alive ? 1 : 0.38}>
        {/* Shoulders / Flight Collar */}
        <path
          d="M 10 64 C 12 48, 22 44, 32 44 C 42 44, 52 48, 54 64 Z"
          fill={suit}
          stroke={accent}
          strokeOpacity="0.65"
          strokeWidth="1.4"
        />
        <path
          d="M 24 46 L 32 54 L 40 46"
          fill="none"
          stroke={accent}
          strokeWidth="1.6"
        />

        {/* Species-distinct Silhouette & Features */}
        {species === 'Terran' && (
          <g>
            {/* Neck & Head */}
            <rect x="28" y="38" width="8" height="8" fill={skin} />
            <ellipse cx="32" cy="27" rx="11" ry="13" fill={skin} />
            {/* Hair / Flight Cap variants */}
            {variant === 0 && (
              <path
                d="M 20 26 C 20 13, 44 13, 44 26 L 42 20 L 22 20 Z"
                fill="#1e293b"
                stroke={accent}
                strokeWidth="0.9"
              />
            )}
            {variant === 1 && (
              <path
                d="M 21 24 C 22 12, 42 12, 43 24 C 38 19, 26 19, 21 24 Z"
                fill="#334155"
              />
            )}
            {variant === 2 && (
              <path
                d="M 19 29 C 19 11, 45 11, 45 29 L 42 22 L 22 22 Z"
                fill={suit}
                stroke={accent}
                strokeWidth="1"
              />
            )}
            {/* Eyes or Cyber Visor */}
            {hasVisor ? (
              <rect
                x="23"
                y="23"
                width="18"
                height="5"
                rx="2"
                fill={accent}
                fillOpacity="0.85"
                stroke="#070c12"
                strokeWidth="0.8"
              />
            ) : (
              <>
                <circle cx="27.5" cy="26" r="1.6" fill="#0f172a" />
                <circle cx="36.5" cy="26" r="1.6" fill="#0f172a" />
                <line
                  x1="21"
                  y1="28"
                  x2="25"
                  y2="32"
                  stroke={accent}
                  strokeWidth="1.3"
                />
              </>
            )}
            <path
              d="M 28.5 33 Q 32 35 35.5 33"
              fill="none"
              stroke="#451a03"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </g>
        )}

        {species === 'Vaelor' && (
          <g>
            {/* Translucent void-navigator cowl */}
            <path
              d="M 16 44 C 15 14, 32 8, 32 8 C 32 8, 49 14, 48 44 Z"
              fill={suit}
              fillOpacity="0.65"
              stroke={accent}
              strokeWidth="1.2"
            />
            {/* Elongated head */}
            <ellipse cx="32" cy="27" rx="10" ry="13.5" fill={skin} />
            {/* Glowing bioluminescent markings */}
            <path
              d="M 32 15 L 32 21 M 24 30 L 27 32 M 40 30 L 37 32"
              stroke={accent}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Luminous eyes */}
            <ellipse cx="27.5" cy="25.5" rx="2.4" ry="1.5" fill="#e0f2fe" />
            <ellipse cx="36.5" cy="25.5" rx="2.4" ry="1.5" fill="#e0f2fe" />
            <circle cx="27.5" cy="25.5" r="0.9" fill={accent} />
            <circle cx="36.5" cy="25.5" r="0.9" fill={accent} />
          </g>
        )}

        {species === 'Kethri' && (
          <g>
            {/* Industrial collar conduits */}
            <path
              d="M 18 48 L 22 36 M 46 48 L 42 36"
              stroke={accent}
              strokeWidth="2.2"
            />
            {/* Angular cyber-engineer head/helm */}
            <polygon
              points="21,17 32,12 43,17 44,32 37,40 27,40 20,32"
              fill={skin}
              stroke="#1f2937"
              strokeWidth="1.2"
            />
            {/* Optical visor strip or targeting monocle */}
            {hasVisor ? (
              <rect
                x="22"
                y="22"
                width="20"
                height="5.5"
                rx="1.5"
                fill="#070c12"
                stroke={accent}
                strokeWidth="1.2"
              />
            ) : (
              <>
                <circle cx="27" cy="25" r="2" fill="#070c12" />
                <circle
                  cx="37"
                  cy="25"
                  r="4"
                  fill="#070c12"
                  stroke={accent}
                  strokeWidth="1.5"
                />
                <circle cx="37" cy="25" r="1.6" fill={accent} />
              </>
            )}
            {hasVisor && (
              <line
                x1="25"
                y1="24.8"
                x2="39"
                y2="24.8"
                stroke={accent}
                strokeWidth="1.8"
              />
            )}
            <rect x="27" y="33" width="10" height="3" rx="1" fill="#334155" />
          </g>
        )}

        {species === 'Solari' && (
          <g>
            {/* Halo archivist collar */}
            <path
              d="M 15 36 A 17 17 0 0 1 49 36"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
              strokeDasharray="3 2"
            />
            <ellipse cx="32" cy="27" rx="10.5" ry="12.5" fill={skin} />
            {/* Sleek cranial crest */}
            <path
              d="M 22 21 Q 32 10 42 21 Q 32 17 22 21 Z"
              fill={accent}
              fillOpacity="0.85"
            />
            {/* Golden/emerald ocular rings */}
            <circle
              cx="27.5"
              cy="26"
              r="2.2"
              fill="#070c12"
              stroke={accent}
              strokeWidth="1"
            />
            <circle
              cx="36.5"
              cy="26"
              r="2.2"
              fill="#070c12"
              stroke={accent}
              strokeWidth="1"
            />
            <circle cx="27.5" cy="26" r="0.9" fill="#fef08a" />
            <circle cx="36.5" cy="26" r="0.9" fill="#fef08a" />
            <path
              d="M 29 33 Q 32 35.5 35 33"
              fill="none"
              stroke="#78350f"
              strokeWidth="1"
            />
          </g>
        )}

        {species === 'Orin-Synth' && (
          <g>
            {/* Segmented neck cables */}
            <rect x="27" y="38" width="10" height="7" fill="#1e293b" />
            <line x1="29" y1="39" x2="29" y2="45" stroke={accent} strokeWidth="1" />
            <line x1="35" y1="39" x2="35" y2="45" stroke={accent} strokeWidth="1" />
            {/* Geometric android chassis head */}
            <rect
              x="20"
              y="13"
              width="24"
              height="26"
              rx="6"
              fill={skin}
              stroke={accent}
              strokeWidth="1.3"
            />
            {/* Optical array screen */}
            <rect x="23" y="20" width="18" height="10" rx="2" fill="#070c12" />
            {variant === 0 ? (
              <>
                <circle cx="28" cy="25" r="2.2" fill={accent} />
                <circle cx="36" cy="25" r="2.2" fill={accent} />
              </>
            ) : variant === 1 ? (
              <rect x="25" y="23.5" width="14" height="3" rx="1.5" fill={accent} />
            ) : (
              <>
                <circle cx="27" cy="25" r="1.5" fill={accent} />
                <circle cx="32" cy="25" r="2" fill="#e0f2fe" />
                <circle cx="37" cy="25" r="1.5" fill={accent} />
              </>
            )}
            {/* Antenna node */}
            <line x1="32" y1="8" x2="32" y2="13" stroke={accent} strokeWidth="1.5" />
            <circle cx="32" cy="8" r="1.8" fill={accent} />
          </g>
        )}
      </g>

      {/* Low HP / High Stress / KIA HUD indicators */}
      {!alive && (
        <path
          d="M 12 12 L 52 52 M 52 12 L 12 52"
          stroke="#ef4444"
          strokeWidth="3"
          strokeOpacity="0.8"
        />
      )}
      {lowHp && (
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="5"
          fill="none"
          stroke="#ef4444"
          strokeWidth="2.5"
          strokeDasharray="6 3"
        />
      )}
      {highStress && !lowHp && (
        <circle cx="55" cy="9" r="4" fill="#f59e0b" stroke="#070c12" strokeWidth="1" />
      )}

      {/* Outer Frame */}
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="5.5"
        fill="none"
        stroke={borderCol}
        strokeWidth="1.8"
        strokeOpacity="0.85"
      />
    </svg>
  );
}

/**
 * Accessible hover + tap tooltip pill that works cleanly on both desktop and mobile screens.
 */
export function InfoTooltip({
  label,
  title,
  text,
  className = '',
  style,
}: {
  label: React.ReactNode;
  title?: string;
  text: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onBlur={() => setOpen(false)}
        title={title ? `${title}: ${text}` : text}
        style={style}
        className={`cursor-help text-left ${className}`}>
        {label}
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute z-50 bottom-full left-0 mb-1.5 w-52 max-w-[75vw] p-2 rounded-lg bg-[#050a10] border border-cyan-400/80 shadow-2xl text-[10px] leading-snug text-slate-200 font-normal whitespace-normal pointer-events-none">
          {title && (
            <span className="block text-cyan-300 font-bold mb-0.5">{title}</span>
          )}
          <span>{text}</span>
        </span>
      )}
    </span>
  );
}
