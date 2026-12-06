import React from 'react';
import {
  computeModularDesignStats,
  MODULAR_LINEAGES,
  ModularShipDesign,
} from '../src/data/modularShip';

// ============================================================================
// DYNAMIC COMPOSITE VECTOR RENDERER FOR TESSERA-CLASS MODULAR CRUISER
// Visually composes Core, Engines, Electronics, Weapons & Specialization parts!
// ============================================================================

export function ModularShipVector({
  design,
  className = 'w-full h-full',
  showGrid = false,
}: {
  design: ModularShipDesign;
  className?: string;
  showGrid?: boolean;
}) {
  const stats = computeModularDesignStats(design);
  const coreCol = MODULAR_LINEAGES[design.core].accentColor;
  const engCol = MODULAR_LINEAGES[design.engines].accentColor;
  const elcCol = MODULAR_LINEAGES[design.electronics].accentColor;
  const wpnCol = MODULAR_LINEAGES[design.weapons].accentColor;
  const specCol = MODULAR_LINEAGES[design.specialization].accentColor;
  const patternId = `tessera-grid-${design.core}-${design.weapons}`;

  return (
    <svg
      viewBox="0 0 320 150"
      className={className}
      aria-label={`${design.name} Modular Schematic`}>
      {showGrid && (
        <>
          <defs>
            <pattern
              id={patternId}
              width="20"
              height="20"
              patternUnits="userSpaceOnUse">
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke={stats.accentColor}
                strokeOpacity="0.14"
                strokeWidth="0.7"
              />
            </pattern>
          </defs>
          <rect width="320" height="150" fill="#060c13" />
          <rect width="320" height="150" fill={`url(#${patternId})`} />
          <line
            x1="12"
            y1="75"
            x2="308"
            y2="75"
            stroke={stats.accentColor}
            strokeOpacity="0.22"
            strokeDasharray="6 4"
            strokeWidth="1"
          />
        </>
      )}

      {/* 1. SPECIALIZATION AURA / FIELD LAYER */}
      {design.specialization === 'aegis' && (
        <ellipse
          cx="166"
          cy="75"
          rx="108"
          ry="52"
          fill="none"
          stroke={specCol}
          strokeOpacity="0.45"
          strokeWidth="2.2"
          strokeDasharray="12 5"
        />
      )}
      {design.specialization === 'tempest' && (
        <polygon
          points="272,75 110,36 74,75 110,114"
          fill="none"
          stroke={specCol}
          strokeOpacity="0.42"
          strokeWidth="1.6"
          strokeDasharray="4 4"
        />
      )}
      {design.specialization === 'oracle' && (
        <g stroke={specCol} strokeOpacity="0.42" fill="none">
          <circle cx="170" cy="75" r="44" strokeWidth="1.3" strokeDasharray="5 5" />
          <circle cx="170" cy="75" r="58" strokeWidth="1" strokeDasharray="3 7" />
        </g>
      )}
      {design.specialization === 'havoc' && (
        <g stroke={specCol} strokeOpacity="0.55" strokeWidth="1.8">
          <line x1="120" y1="36" x2="214" y2="36" strokeDasharray="6 3" />
          <line x1="120" y1="114" x2="214" y2="114" strokeDasharray="6 3" />
        </g>
      )}

      {/* 2. ENGINES (AFT NACELLES & EXHAUST PLUMES) */}
      {design.engines === 'aegis' && (
        <g>
          <rect x="50" y="42" width="44" height="18" rx="3" fill="#0d1b29" stroke={engCol} strokeWidth="2.2" />
          <rect x="50" y="90" width="44" height="18" rx="3" fill="#0d1b29" stroke={engCol} strokeWidth="2.2" />
          <rect x="34" y="46" width="16" height="10" fill={engCol} fillOpacity="0.55" />
          <rect x="34" y="94" width="16" height="10" fill={engCol} fillOpacity="0.55" />
        </g>
      )}
      {design.engines === 'tempest' && (
        <g>
          <polygon points="44,32 106,52 96,62 34,42" fill="#131026" stroke={engCol} strokeWidth="2" />
          <polygon points="44,118 106,98 96,88 34,108" fill="#131026" stroke={engCol} strokeWidth="2" />
          <polygon points="34,42 16,38 38,34" fill={engCol} fillOpacity="0.75" />
          <polygon points="34,108 16,112 38,116" fill={engCol} fillOpacity="0.75" />
        </g>
      )}
      {design.engines === 'oracle' && (
        <g>
          <ellipse cx="72" cy="52" rx="22" ry="9" fill="#0b1f1e" stroke={engCol} strokeWidth="2" />
          <ellipse cx="72" cy="98" rx="22" ry="9" fill="#0b1f1e" stroke={engCol} strokeWidth="2" />
          <line x1="26" y1="52" x2="50" y2="52" stroke={engCol} strokeWidth="3" strokeOpacity="0.7" />
          <line x1="26" y1="98" x2="50" y2="98" stroke={engCol} strokeWidth="3" strokeOpacity="0.7" />
        </g>
      )}
      {design.engines === 'havoc' && (
        <g>
          <polygon points="42,40 94,46 94,64 42,58" fill="#1f1018" stroke={engCol} strokeWidth="2.2" />
          <polygon points="42,110 94,104 94,86 42,92" fill="#1f1018" stroke={engCol} strokeWidth="2.2" />
          <polygon points="42,46 18,49 42,54" fill="#f97316" fillOpacity="0.85" />
          <polygon points="42,96 18,101 42,104" fill="#f97316" fillOpacity="0.85" />
          <polygon points="54,67 24,75 54,83" fill={engCol} fillOpacity="0.75" />
        </g>
      )}

      {/* 3. CORE CHASSIS (CENTRAL HULL) */}
      {design.core === 'aegis' && (
        <g>
          <polygon
            points="78,46 196,42 238,56 238,94 196,108 78,104 66,75"
            fill="#0d1926"
            stroke={coreCol}
            strokeWidth="2.8"
          />
          <line x1="114" y1="45" x2="114" y2="105" stroke={coreCol} strokeOpacity="0.45" strokeWidth="2" />
          <line x1="158" y1="44" x2="158" y2="106" stroke={coreCol} strokeOpacity="0.45" strokeWidth="2" />
          <rect x="124" y="61" width="26" height="28" rx="4" fill="#071019" stroke={coreCol} strokeWidth="1.6" />
        </g>
      )}
      {design.core === 'tempest' && (
        <g>
          <polygon
            points="76,75 118,46 254,75 118,104"
            fill="#111226"
            stroke={coreCol}
            strokeWidth="2.4"
          />
          <polygon
            points="126,75 154,60 218,75 154,90"
            fill="#080a16"
            stroke={coreCol}
            strokeOpacity="0.7"
            strokeWidth="1.4"
          />
        </g>
      )}
      {design.core === 'oracle' && (
        <g>
          <polygon
            points="74,60 118,44 212,50 246,75 212,100 118,106 74,90"
            fill="#091a1d"
            stroke={coreCol}
            strokeWidth="2.4"
          />
          <circle cx="154" cy="75" r="15" fill="#061215" stroke={coreCol} strokeWidth="2" />
          <circle cx="154" cy="75" r="6" fill={coreCol} fillOpacity="0.8" />
        </g>
      )}
      {design.core === 'havoc' && (
        <g>
          <polygon
            points="74,48 158,40 236,54 222,75 236,96 158,110 74,102 88,75"
            fill="#1a0f16"
            stroke={coreCol}
            strokeWidth="2.6"
          />
          <polygon
            points="108,62 174,62 184,75 174,88 108,88"
            fill="#0d070c"
            stroke={coreCol}
            strokeWidth="1.6"
          />
          <circle cx="136" cy="75" r="7" fill={coreCol} fillOpacity="0.85" />
        </g>
      )}

      {/* 4. ELECTRONICS (SENSOR ARRAY / DISHES / BAFFLES) */}
      {design.electronics === 'aegis' && (
        <g>
          <rect x="166" y="65" width="32" height="20" rx="3" fill="#0b1e2e" stroke={elcCol} strokeWidth="2" />
          <line x1="174" y1="69" x2="190" y2="69" stroke={elcCol} strokeWidth="1.8" />
          <line x1="174" y1="81" x2="190" y2="81" stroke={elcCol} strokeWidth="1.8" />
        </g>
      )}
      {design.electronics === 'tempest' && (
        <g>
          <polygon points="130,44 176,28 192,46" fill="#17102a" stroke={elcCol} strokeWidth="1.8" />
          <polygon points="130,106 176,122 192,104" fill="#17102a" stroke={elcCol} strokeWidth="1.8" />
        </g>
      )}
      {design.electronics === 'oracle' && (
        <g>
          <path d="M 146 28 Q 168 12 190 28" fill="none" stroke={elcCol} strokeWidth="2.6" />
          <path d="M 146 122 Q 168 138 190 122" fill="none" stroke={elcCol} strokeWidth="2.6" />
          <line x1="168" y1="22" x2="168" y2="46" stroke={elcCol} strokeWidth="1.6" />
          <line x1="168" y1="104" x2="168" y2="128" stroke={elcCol} strokeWidth="1.6" />
          <circle cx="168" cy="20" r="3" fill={elcCol} />
          <circle cx="168" cy="130" r="3" fill={elcCol} />
        </g>
      )}
      {design.electronics === 'havoc' && (
        <g>
          <polygon points="184,54 218,75 184,96" fill="none" stroke={elcCol} strokeWidth="2" />
          <circle cx="198" cy="75" r="4" fill={elcCol} />
          <line x1="198" y1="62" x2="198" y2="88" stroke={elcCol} strokeWidth="1.2" />
        </g>
      )}

      {/* 5. WEAPONS (FORWARD MOUNTS & BARRELS) */}
      {design.weapons === 'aegis' && (
        <g>
          <rect x="216" y="48" width="44" height="10" rx="2" fill="#0f2336" stroke={wpnCol} strokeWidth="2" />
          <rect x="216" y="92" width="44" height="10" rx="2" fill="#0f2336" stroke={wpnCol} strokeWidth="2" />
          <line x1="260" y1="53" x2="278" y2="53" stroke={wpnCol} strokeWidth="3" />
          <line x1="260" y1="97" x2="278" y2="97" stroke={wpnCol} strokeWidth="3" />
        </g>
      )}
      {design.weapons === 'tempest' && (
        <g>
          <polygon points="214,54 276,60 276,65 214,62" fill="#1b1130" stroke={wpnCol} strokeWidth="1.8" />
          <polygon points="214,96 276,90 276,85 214,88" fill="#1b1130" stroke={wpnCol} strokeWidth="1.8" />
          <circle cx="280" cy="62" r="3" fill={wpnCol} />
          <circle cx="280" cy="88" r="3" fill={wpnCol} />
        </g>
      )}
      {design.weapons === 'oracle' && (
        <g>
          <line x1="224" y1="60" x2="286" y2="60" stroke={wpnCol} strokeWidth="2.8" />
          <line x1="224" y1="90" x2="286" y2="90" stroke={wpnCol} strokeWidth="2.8" />
          <circle cx="288" cy="60" r="4" fill="#06201a" stroke={wpnCol} strokeWidth="2" />
          <circle cx="288" cy="90" r="4" fill="#06201a" stroke={wpnCol} strokeWidth="2" />
          <line x1="242" y1="75" x2="278" y2="75" stroke="#22d3ee" strokeWidth="1.8" strokeDasharray="4 2" />
        </g>
      )}
      {design.weapons === 'havoc' && (
        <g>
          <polygon points="200,48 296,55 296,62 200,60" fill="#210d15" stroke={wpnCol} strokeWidth="2.2" />
          <polygon points="200,102 296,95 296,88 200,90" fill="#210d15" stroke={wpnCol} strokeWidth="2.2" />
          <line x1="208" y1="56" x2="292" y2="58" stroke="#f97316" strokeWidth="1.8" strokeDasharray="8 3" />
          <line x1="208" y1="94" x2="292" y2="92" stroke="#f97316" strokeWidth="1.8" strokeDasharray="8 3" />
        </g>
      )}

      {/* SPECIALIZATION CORE GLYPH */}
      <circle cx="154" cy="75" r="3.2" fill={specCol} />

      {showGrid && (
        <text
          x="10"
          y="142"
          fill={stats.accentColor}
          fillOpacity="0.8"
          fontSize="7.5"
          fontFamily="monospace">
          {stats.classTitle.toUpperCase()} // PWR {stats.powerUsed}/{stats.powerOutput}
        </text>
      )}
    </svg>
  );
}

/**
 * Renders the composite modular Tessera cruiser directly on the 2D Star Chart Canvas
 * matching the player's equipped Core, Engines, Electronics, Weapons & Specialization!
 */
export function drawModularShipCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  design: ModularShipDesign,
  timeSec: number,
  warping: boolean,
): void {
  const stats = computeModularDesignStats(design);
  const coreCol = MODULAR_LINEAGES[design.core].accentColor;
  const engCol = MODULAR_LINEAGES[design.engines].accentColor;
  const elcCol = MODULAR_LINEAGES[design.electronics].accentColor;
  const wpnCol = MODULAR_LINEAGES[design.weapons].accentColor;
  const specCol = MODULAR_LINEAGES[design.specialization].accentColor;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Outer aura ring colored by Specialization / dominant lineage
  const glowR = Math.max(8, warping ? 40 : 32);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
  glow.addColorStop(0, `rgba(${stats.accentRgb}, ${warping ? 0.45 : 0.25})`);
  glow.addColorStop(1, 'rgba(7, 12, 18, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = specCol;
  ctx.globalAlpha = warping ? 0.8 : 0.45;
  ctx.lineWidth = 1.4;
  ctx.setLineDash(design.specialization === 'aegis' ? [6, 3] : [4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(6, 26 + Math.sin(timeSec * 3.5) * 2), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Warp exhaust streaks
  if (warping) {
    [-9, 0, 9].forEach((oy, idx) => {
      const len = 34 + (idx === 1 ? 16 : 6);
      const grad = ctx.createLinearGradient(-16, oy, -16 - len, oy);
      grad.addColorStop(0, engCol);
      grad.addColorStop(1, 'rgba(7,12,18,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = idx === 1 ? 3 : 1.8;
      ctx.beginPath();
      ctx.moveTo(-16, oy);
      ctx.lineTo(-16 - len, oy);
      ctx.stroke();
    });
  }

  // Engine pods
  ctx.fillStyle = '#0d1a26';
  ctx.strokeStyle = engCol;
  ctx.lineWidth = 1.6;
  if (design.engines === 'tempest') {
    ctx.beginPath();
    ctx.moveTo(-22, -14);
    ctx.lineTo(-4, -7);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-24, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, 14);
    ctx.lineTo(-4, 7);
    ctx.lineTo(-10, 4);
    ctx.lineTo(-24, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillRect(-21, -12, 12, 6);
    ctx.strokeRect(-21, -12, 12, 6);
    ctx.fillRect(-21, 6, 12, 6);
    ctx.strokeRect(-21, 6, 12, 6);
  }

  // Core chassis shape
  ctx.fillStyle = '#0c1622';
  ctx.strokeStyle = coreCol;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  if (design.core === 'aegis') {
    ctx.moveTo(-14, -10);
    ctx.lineTo(10, -11);
    ctx.lineTo(18, -6);
    ctx.lineTo(18, 6);
    ctx.lineTo(10, 11);
    ctx.lineTo(-14, 10);
    ctx.lineTo(-18, 0);
  } else if (design.core === 'tempest') {
    ctx.moveTo(-16, 0);
    ctx.lineTo(-4, -10);
    ctx.lineTo(24, 0);
    ctx.lineTo(-4, 10);
  } else if (design.core === 'havoc') {
    ctx.moveTo(-15, -9);
    ctx.lineTo(8, -11);
    ctx.lineTo(20, -6);
    ctx.lineTo(14, 0);
    ctx.lineTo(20, 6);
    ctx.lineTo(8, 11);
    ctx.lineTo(-15, 9);
    ctx.lineTo(-11, 0);
  } else {
    // oracle
    ctx.moveTo(-15, -7);
    ctx.lineTo(-2, -11);
    ctx.lineTo(14, -8);
    ctx.lineTo(22, 0);
    ctx.lineTo(14, 8);
    ctx.lineTo(-2, 11);
    ctx.lineTo(-15, 7);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Electronics detail
  ctx.strokeStyle = elcCol;
  ctx.lineWidth = 1.6;
  if (design.electronics === 'oracle') {
    ctx.beginPath();
    ctx.arc(0, -13, 5, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 13, 5, -Math.PI * 0.85, -Math.PI * 0.15, true);
    ctx.stroke();
  } else {
    ctx.fillStyle = elcCol;
    ctx.beginPath();
    ctx.arc(3, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Weapons barrels
  ctx.strokeStyle = wpnCol;
  ctx.lineWidth = design.weapons === 'havoc' ? 2.6 : 1.8;
  const barrelLen = design.weapons === 'havoc' ? 29 : 25;
  ctx.beginPath();
  ctx.moveTo(12, -6);
  ctx.lineTo(barrelLen, -5);
  ctx.moveTo(12, 6);
  ctx.lineTo(barrelLen, 5);
  ctx.stroke();

  ctx.restore();
}
