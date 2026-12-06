import React, {useId} from 'react';
import {
  DRONE_ASSET_REGISTRY,
  DroneAssetId,
  DroneVisualState,
  getDroneAssetMeta,
  HALCYON_ASSET_META,
  HalcyonDamageState,
  HalcyonView,
} from '../data/assetRegistry';

// ============================================================================
// SHARED PROCEDURAL VECTOR ASSETS MODULE (HALCYON CRUISER + 12 DRONE TYPES)
// Crisp high-DPI SVG components + Canvas draw helper with zero placeholder
// boxes, Mk I-III pips, 5 drone states, 3 ship damage states, and Reduce
// Animations support.
// ============================================================================

export function HalcyonShipArt({
  view = 'top',
  damageState = 'intact',
  jumping = false,
  reducedMotion = false,
  className = 'w-full h-full',
}: {
  view?: HalcyonView;
  damageState?: HalcyonDamageState;
  jumping?: boolean;
  reducedMotion?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const teal = HALCYON_ASSET_META.primaryAccent;
  const amber = HALCYON_ASSET_META.secondaryAccent;
  const isLocked = view === 'locked';
  const isSide = view === 'side';
  const isCard = view === 'card';
  const isCritical = !isLocked && damageState === 'critical';
  const isDamaged = !isLocked && (damageState === 'damaged' || damageState === 'critical');

  const hullFill = isLocked ? '#04080e' : '#0b1820';
  const plateFill = isLocked ? '#070e17' : '#122733';
  const strokeMain = isLocked ? '#334155' : isCritical ? '#f97316' : teal;
  const accentGlow = isLocked ? '#475569' : isCritical ? '#ef4444' : amber;

  // SIDE SILHOUETTE VIEW (Ship Dossier & Asset Gallery)
  if (isSide) {
    return (
      <svg
        viewBox="0 0 320 130"
        className={className}
        role="img"
        aria-label={`Halcyon Tether Wasp side profile (${damageState})`}>
        <defs>
          <pattern
            id={`hgrid-side-${uid}`}
            width="20"
            height="20"
            patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke={teal}
              strokeOpacity="0.14"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect width="320" height="130" fill="#060c13" />
        <rect width="320" height="130" fill={`url(#hgrid-side-${uid})`} />
        <line
          x1="12"
          y1="72"
          x2="308"
          y2="72"
          stroke={teal}
          strokeOpacity="0.25"
          strokeDasharray="5 4"
        />

        {/* Warp Exhaust Trail when jumping */}
        {jumping && (
          <g>
            <line x1="10" y1="68" x2="54" y2="68" stroke={teal} strokeWidth="5" strokeOpacity="0.7" />
            <line x1="20" y1="77" x2="54" y2="77" stroke={amber} strokeWidth="3" strokeOpacity="0.65" />
          </g>
        )}

        {/* Engine Thruster Bell */}
        <polygon
          points="36,58 56,54 56,84 36,80"
          fill="#0a141c"
          stroke={strokeMain}
          strokeWidth="2"
        />
        <rect
          x="32"
          y="61"
          width="6"
          height="16"
          rx="1.5"
          fill={isCritical ? '#7c2d12' : teal}
          fillOpacity={isCritical ? '0.45' : '0.85'}
        />

        {/* Wasp-Abdomen Aft Drone Hangar Spine */}
        <polygon
          points="56,52 132,42 152,58 134,86 56,84"
          fill={hullFill}
          stroke={strokeMain}
          strokeWidth="2.2"
        />
        {/* Recessed Side Drone Launch Bay Aperture */}
        <rect
          x="74"
          y="58"
          width="48"
          height="14"
          rx="2"
          fill="#050b10"
          stroke={accentGlow}
          strokeWidth="1.6"
        />
        <line x1="84" y1="65" x2="114" y2="65" stroke={accentGlow} strokeDasharray="4 3" strokeWidth="1.4" />

        {/* Narrow Wasp-Waist Tether Conduit */}
        <polygon
          points="146,60 176,58 176,76 146,74"
          fill={plateFill}
          stroke={strokeMain}
          strokeWidth="1.8"
        />
        <line x1="148" y1="67" x2="174" y2="67" stroke={amber} strokeWidth="1.6" />

        {/* Forward Swept Cruiser Bridge & Dorsal Fin */}
        <polygon
          points="174,54 226,44 276,63 292,69 260,78 174,78"
          fill={hullFill}
          stroke={strokeMain}
          strokeWidth="2.2"
        />
        {/* Swept Dorsal Sensor Fin */}
        <polygon
          points="186,49 162,24 196,34 218,46"
          fill={plateFill}
          stroke={strokeMain}
          strokeWidth="1.8"
        />
        {/* Forward Optical / Gravimetric Sensor Prongs */}
        <line x1="274" y1="63" x2="302" y2="61" stroke={teal} strokeWidth="2.2" />
        <line x1="270" y1="73" x2="296" y2="75" stroke={amber} strokeWidth="1.8" />
        <circle cx="302" cy="61" r="2.6" fill={isCritical ? '#ef4444' : amber} />

        {/* Cockpit Canopy */}
        <polygon points="222,52 254,59 246,64 218,59" fill={teal} fillOpacity="0.6" />

        {/* Damage Overlay (Side) */}
        {isDamaged && (
          <g>
            <polyline
              points="96,48 106,56 101,64 114,72"
              fill="none"
              stroke={isCritical ? '#ef4444' : '#f59e0b'}
              strokeWidth="2"
            />
            <polyline
              points="210,50 220,62 214,72"
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.8"
            />
            {isCritical && (
              <circle
                cx="106"
                cy="56"
                r="4"
                fill="#ef4444"
                className={reducedMotion ? '' : 'animate-pulse'}
              />
            )}
          </g>
        )}

        <text x="10" y="120" fill={teal} fillOpacity="0.8" fontSize="7.5" fontFamily="monospace">
          HALCYON-CLASS // TETHER WASP [SIDE PROFILE · {damageState.toUpperCase()}]
        </text>
      </svg>
    );
  }

  // TOP-DOWN / CARD / LOCKED / MAP VIEW (facing right 3 o'clock)
  return (
    <svg
      viewBox="0 0 320 150"
      className={className}
      role="img"
      aria-label={
        isLocked
          ? 'Locked Halcyon Tether Wasp Silhouette'
          : `Halcyon Tether Wasp top-down (${damageState})`
      }>
      <defs>
        <pattern
          id={`hgrid-top-${uid}`}
          width="20"
          height="20"
          patternUnits="userSpaceOnUse">
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke={isLocked ? '#475569' : teal}
            strokeOpacity={isLocked ? '0.12' : '0.14'}
            strokeWidth="0.7"
          />
        </pattern>
        <radialGradient id={`hglow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={isCritical ? '#ef4444' : teal} stopOpacity="0.28" />
          <stop offset="100%" stopColor="#060c13" stopOpacity="0" />
        </radialGradient>
      </defs>

      {(isCard || isLocked || view === 'top') && (
        <>
          <rect width="320" height="150" fill="#060c13" />
          <rect width="320" height="150" fill={`url(#hgrid-top-${uid})`} />
        </>
      )}

      {!isLocked && (
        <ellipse cx="165" cy="75" rx="126" ry="56" fill={`url(#hglow-${uid})`} />
      )}

      {/* Warp Stretch Trails */}
      {jumping && !isLocked && (
        <g>
          <line x1="6" y1="58" x2="54" y2="58" stroke={amber} strokeWidth="3.5" strokeOpacity="0.8" />
          <line x1="2" y1="75" x2="56" y2="75" stroke={teal} strokeWidth="5.5" strokeOpacity="0.9" />
          <line x1="6" y1="92" x2="54" y2="92" stroke={amber} strokeWidth="3.5" strokeOpacity="0.8" />
        </g>
      )}

      {/* Twin Engine Exhaust Glows */}
      {!isLocked && (
        <g className={reducedMotion ? '' : 'animate-pulse'}>
          <ellipse
            cx="48"
            cy="61"
            rx={jumping ? 14 : 8}
            ry="4.5"
            fill={isCritical ? '#b45309' : teal}
            fillOpacity={isCritical ? '0.45' : '0.8'}
          />
          <ellipse
            cx="48"
            cy="89"
            rx={jumping ? 14 : 8}
            ry="4.5"
            fill={isCritical ? '#b45309' : teal}
            fillOpacity={isCritical ? '0.45' : '0.8'}
          />
        </g>
      )}

      {/* Swept-Back Wasp Cruiser Outer Wings (Port & Starboard) */}
      <polygon
        points="178,52 108,14 68,20 116,54"
        fill={plateFill}
        stroke={strokeMain}
        strokeWidth="2.2"
      />
      <polygon
        points="178,98 108,136 68,130 116,96"
        fill={plateFill}
        stroke={strokeMain}
        strokeWidth="2.2"
      />

      {/* Wingtip Nav Lights & Conduits */}
      {!isLocked && (
        <g>
          <line x1="88" y1="24" x2="148" y2="48" stroke={amber} strokeWidth="1.5" strokeOpacity="0.8" />
          <line x1="88" y1="126" x2="148" y2="102" stroke={amber} strokeWidth="1.5" strokeOpacity="0.8" />
          <circle cx="72" cy="21" r="2.6" fill={isCritical ? '#ef4444' : amber} />
          <circle cx="72" cy="129" r="2.6" fill={isCritical ? '#ef4444' : amber} />
        </g>
      )}

      {/* Aft Dual-Bay Drone Carrier Abdomen */}
      <polygon
        points="54,52 134,44 156,64 156,86 134,106 54,98 46,75"
        fill={hullFill}
        stroke={strokeMain}
        strokeWidth="2.4"
      />

      {/* TWO VISIBLE RECESSED DRONE BAYS (PORT & STARBOARD) */}
      <rect
        x="72"
        y="51"
        width="54"
        height="15"
        rx="2.5"
        fill="#04090f"
        stroke={isLocked ? '#334155' : accentGlow}
        strokeWidth="1.7"
      />
      <rect
        x="72"
        y="84"
        width="54"
        height="15"
        rx="2.5"
        fill="#04090f"
        stroke={isLocked ? '#334155' : accentGlow}
        strokeWidth="1.7"
      />
      {!isLocked && (
        <g>
          {/* Bay launch rail telemetry pips */}
          {[82, 95, 108, 118].map((bx) => (
            <React.Fragment key={bx}>
              <line x1={bx} y1="54" x2={bx} y2="63" stroke={teal} strokeOpacity="0.45" strokeWidth="1" />
              <line x1={bx} y1="87" x2={bx} y2="96" stroke={teal} strokeOpacity="0.45" strokeWidth="1" />
            </React.Fragment>
          ))}
          <circle cx="78" cy="58.5" r="2" fill={amber} />
          <circle cx="78" cy="91.5" r="2" fill={amber} />
        </g>
      )}

      {/* Narrow Wasp-Waist Tether Core */}
      <polygon
        points="152,65 182,62 182,88 152,85"
        fill={plateFill}
        stroke={strokeMain}
        strokeWidth="2"
      />
      {!isLocked && (
        <rect x="160" y="70" width="14" height="10" rx="2" fill={teal} fillOpacity="0.6" />
      )}

      {/* Forward Mandible Cruiser Prow & Sensor Array */}
      <polygon
        points="180,55 236,52 280,68 280,82 236,98 180,95 174,75"
        fill={hullFill}
        stroke={strokeMain}
        strokeWidth="2.4"
      />
      {/* Forward Recessed Sensor Mandibles */}
      <polygon
        points="252,60 298,64 294,70 256,68"
        fill={plateFill}
        stroke={strokeMain}
        strokeWidth="1.8"
      />
      <polygon
        points="252,90 298,86 294,80 256,82"
        fill={plateFill}
        stroke={strokeMain}
        strokeWidth="1.8"
      />

      {/* Forward Sensor Dish Lens & Bridge Window */}
      {!isLocked && (
        <g>
          <circle cx="272" cy="75" r="6" fill="#041219" stroke={amber} strokeWidth="1.8" />
          <circle cx="272" cy="75" r="2.6" fill={isCritical ? '#ef4444' : teal} />
          <polygon points="212,68 236,71 236,79 212,82" fill={teal} fillOpacity="0.55" />
          {/* Weapon Turret Hardpoint Nodes (1L + 2M) */}
          <circle cx="204" cy="59" r="3" fill={amber} />
          <circle cx="204" cy="91" r="3" fill={amber} />
          <circle cx="246" cy="75" r="2.4" fill={teal} />
        </g>
      )}

      {/* Hull Damage States: Scorch Cracks & Pulsing Spark Arcs */}
      {isDamaged && (
        <g>
          <polyline
            points="128,48 140,60 132,74 146,84"
            fill="none"
            stroke={isCritical ? '#ef4444' : '#f59e0b'}
            strokeWidth="2.2"
          />
          <polyline
            points="212,56 224,67 218,86"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.9"
          />
          <circle
            cx="140"
            cy="60"
            r="3.2"
            fill="#fbbf24"
            className={reducedMotion ? '' : 'animate-pulse'}
          />
          {isCritical && (
            <>
              <polyline
                points="82,70 96,76 88,88 108,94"
                fill="none"
                stroke="#ef4444"
                strokeWidth="2.4"
              />
              <polyline
                points="196,66 210,76 202,92"
                fill="none"
                stroke="#ef4444"
                strokeWidth="2.2"
              />
              <circle
                cx="96"
                cy="76"
                r="5"
                fill="#ef4444"
                fillOpacity="0.65"
                className={reducedMotion ? '' : 'animate-ping'}
              />
              <circle
                cx="224"
                cy="67"
                r="4"
                fill="#f97316"
                className={reducedMotion ? '' : 'animate-pulse'}
              />
            </>
          )}
        </g>
      )}

      {/* Locked Overlay Contour with Glowing ??? */}
      {isLocked && (
        <g>
          <rect
            x="116"
            y="54"
            width="88"
            height="42"
            rx="6"
            fill="#020617"
            fillOpacity="0.88"
            stroke="#14b8a6"
            strokeOpacity="0.65"
            strokeWidth="1.6"
          />
          <text
            x="160"
            y="81"
            textAnchor="middle"
            fill="#14b8a6"
            fontSize="20"
            fontWeight="900"
            fontFamily="monospace">
            ???
          </text>
        </g>
      )}

      {/* Telemetry Footer on Card/Top */}
      {(isCard || view === 'top') && (
        <text
          x="10"
          y="141"
          fill={isCritical ? '#f97316' : teal}
          fillOpacity="0.85"
          fontSize="7.5"
          fontFamily="monospace">
          HALCYON-CLASS // TETHER WASP [2 DRONE BAYS · {damageState.toUpperCase()}]
        </text>
      )}
    </svg>
  );
}

/**
 * High-DPI Canvas renderer for Halcyon "Tether Wasp" on the interactive Star Chart.
 */
export function drawHalcyonOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  timeSec: number,
  warping: boolean,
  damageState: HalcyonDamageState = 'intact',
  reducedMotion = false,
): void {
  const teal = HALCYON_ASSET_META.primaryAccent;
  const amber = HALCYON_ASSET_META.secondaryAccent;
  const isCritical = damageState === 'critical';
  const isDamaged = damageState === 'damaged' || isCritical;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Outer Teal-Amber Aura
  const glowR = warping ? 44 : 34;
  const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, glowR);
  glow.addColorStop(
    0,
    isCritical
      ? 'rgba(239, 68, 68, 0.34)'
      : warping
        ? 'rgba(20, 184, 166, 0.45)'
        : 'rgba(20, 184, 166, 0.28)',
  );
  glow.addColorStop(1, 'rgba(7, 12, 18, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle orbiting twin-bay telemetry ring
  const pulseScale = reducedMotion ? 1 : 0.96 + Math.sin(timeSec * 3.2) * 0.06;
  ctx.strokeStyle = isCritical
    ? 'rgba(239, 68, 68, 0.65)'
    : warping
      ? 'rgba(245, 158, 11, 0.85)'
      : 'rgba(20, 184, 166, 0.58)';
  ctx.lineWidth = warping ? 2 : 1.4;
  ctx.setLineDash([7, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(8, 28 * pulseScale), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Warp jump stretch streaks
  if (warping) {
    const offsets = [-9, 0, 9];
    offsets.forEach((oy, idx) => {
      const len = 36 + (idx === 1 ? 18 : 6);
      const grad = ctx.createLinearGradient(-22, oy, -22 - len, oy);
      grad.addColorStop(0, idx === 1 ? teal : amber);
      grad.addColorStop(1, 'rgba(7, 12, 18, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = idx === 1 ? 3.2 : 2;
      ctx.beginPath();
      ctx.moveTo(-22, oy);
      ctx.lineTo(-22 - len, oy);
      ctx.stroke();
    });
  }

  // Swept-back Wasp Wings
  ctx.fillStyle = '#102430';
  ctx.strokeStyle = isCritical ? '#f97316' : teal;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(-14, -20);
  ctx.lineTo(-23, -17);
  ctx.lineTo(-10, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(4, 5);
  ctx.lineTo(-14, 20);
  ctx.lineTo(-23, 17);
  ctx.lineTo(-10, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Aft Drone Carrier Hull + Two Amber Recessed Bays
  ctx.fillStyle = '#0b1820';
  ctx.beginPath();
  ctx.moveTo(-24, -7);
  ctx.lineTo(-4, -9);
  ctx.lineTo(1, -3);
  ctx.lineTo(1, 3);
  ctx.lineTo(-4, 9);
  ctx.lineTo(-24, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#04090f';
  ctx.strokeStyle = amber;
  ctx.lineWidth = 1.1;
  ctx.fillRect(-19, -7, 12, 4.2);
  ctx.strokeRect(-19, -7, 12, 4.2);
  ctx.fillRect(-19, 2.8, 12, 4.2);
  ctx.strokeRect(-19, 2.8, 12, 4.2);

  // Wasp Waist & Forward Mandible Prow
  ctx.fillStyle = '#0d1f2a';
  ctx.strokeStyle = isCritical ? '#f97316' : teal;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(1, -4);
  ctx.lineTo(8, -6);
  ctx.lineTo(26, -2.5);
  ctx.lineTo(26, 2.5);
  ctx.lineTo(8, 6);
  ctx.lineTo(1, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Forward Sensor Lens
  ctx.fillStyle = isCritical ? '#ef4444' : amber;
  ctx.beginPath();
  ctx.arc(21, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Engine Exhausts
  ctx.fillStyle = isCritical ? 'rgba(239, 68, 68, 0.7)' : 'rgba(20, 184, 166, 0.9)';
  ctx.beginPath();
  ctx.arc(-25.5, -4, warping ? 3.2 : 2.1, 0, Math.PI * 2);
  ctx.arc(-25.5, 4, warping ? 3.2 : 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Damage Spark Overlay
  if (isDamaged && (reducedMotion || Math.sin(timeSec * 12) > 0)) {
    ctx.strokeStyle = isCritical ? '#ef4444' : '#fbbf24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(2, 2);
    ctx.lineTo(-2, 6);
    ctx.stroke();
  }

  ctx.restore();
}

// ============================================================================
// ALL 12 DRONE TYPES VECTOR ART (<DroneArt />)
// ============================================================================

export function DroneArt({
  droneId,
  variant = 'icon',
  tier = 1,
  state = 'active',
  reducedMotion = false,
  className = 'w-12 h-12',
}: {
  droneId: DroneAssetId | string;
  variant?: 'icon' | 'sprite';
  tier?: 1 | 2 | 3;
  state?: DroneVisualState;
  reducedMotion?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const meta = getDroneAssetMeta(droneId);
  const accent = meta.accentColor;
  const sec = meta.secondaryColor;
  const hull = meta.hullFill;
  const isDocked = state === 'docked';
  const isLaunching = state === 'launching';
  const isDamaged = state === 'damaged';
  const isDestroyed = state === 'destroyed';
  const isStealth = meta.id === 'stealth_drone';

  const rimOpacity = isDocked
    ? 0.22
    : tier === 3
      ? 0.95
      : tier === 2
        ? 0.65
        : 0.38;

  const animClass =
    reducedMotion || isDocked || isDestroyed
      ? ''
      : isLaunching
        ? 'animate-bounce'
        : state === 'active'
          ? 'animate-pulse'
          : '';

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={`${meta.name} Mk ${tier === 3 ? 'III' : tier === 2 ? 'II' : 'I'} (${state})`}>
      <defs>
        <radialGradient id={`dglow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity={isDocked ? 0.14 : tier === 3 ? 0.42 : tier === 2 ? 0.28 : 0.18} />
          <stop offset="100%" stopColor="#050a10" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Backdrop frame for icon variant */}
      {variant === 'icon' && (
        <rect
          x="3"
          y="3"
          width="94"
          height="94"
          rx="12"
          fill="#060c13"
          stroke={isDestroyed ? '#7f1d1d' : accent}
          strokeOpacity={rimOpacity}
          strokeWidth={tier === 3 ? 2.6 : tier === 2 ? 2 : 1.4}
        />
      )}

      {/* Ambient Tier Halo */}
      {!isDestroyed && (
        <circle cx="50" cy="50" r={tier === 3 ? 42 : 36} fill={`url(#dglow-${uid})`} />
      )}

      {/* Tier III Outer Telemetry Ring */}
      {tier === 3 && !isDestroyed && !isDocked && (
        <circle
          cx="50"
          cy="50"
          r="39"
          fill="none"
          stroke={sec}
          strokeOpacity="0.55"
          strokeDasharray="6 4"
          strokeWidth="1.4"
        />
      )}

      {/* Launching Thruster Flare */}
      {isLaunching && !isDestroyed && (
        <g className={animClass}>
          <polygon points="8,44 26,50 8,56" fill={sec} fillOpacity="0.85" />
          <line x1="2" y1="50" x2="22" y2="50" stroke={accent} strokeWidth="4" />
        </g>
      )}

      {/* DESTROYED STATE: Shattered Drifting Fragments */}
      {isDestroyed ? (
        <g opacity="0.8">
          <polygon points="22,34 44,24 40,44" fill="#1e293b" stroke="#ef4444" strokeWidth="2.2" />
          <polygon points="56,28 78,38 62,50" fill="#1e293b" stroke={accent} strokeWidth="2" />
          <polygon points="30,58 52,66 36,80" fill="#0f172a" stroke="#ef4444" strokeWidth="2" />
          <polygon points="58,60 80,72 64,82" fill="#1e293b" stroke="#64748b" strokeWidth="1.8" />
          <line x1="42" y1="44" x2="58" y2="56" stroke="#fbbf24" strokeWidth="2" strokeDasharray="3 3" />
          <circle cx="50" cy="50" r="6" fill="#ef4444" fillOpacity="0.55" />
        </g>
      ) : (
        <g
          opacity={isDocked ? 0.58 : isStealth ? 0.72 : 1}
          strokeDasharray={isStealth ? '5 3' : undefined}>
          {/* 1. LIGHT COMBAT DRONE — Sleek compact dart */}
          {meta.id === 'light_combat_drone' && (
            <g>
              <polygon
                points="78,50 38,32 46,50 38,68"
                fill={hull}
                stroke={accent}
                strokeWidth="3"
              />
              <polygon points="54,44 74,50 54,56" fill={sec} fillOpacity="0.45" />
              <line x1="74" y1="50" x2="88" y2="50" stroke={sec} strokeWidth="2.6" />
              <circle cx="48" cy="50" r="4" fill={accent} />
            </g>
          )}

          {/* 2. COMBAT DRONE — Balanced angular attacker */}
          {meta.id === 'combat_drone' && (
            <g>
              <polygon
                points="82,50 44,24 26,34 36,50 26,66 44,76"
                fill={hull}
                stroke={accent}
                strokeWidth="3"
              />
              <line x1="60" y1="36" x2="82" y2="38" stroke={sec} strokeWidth="2.6" />
              <line x1="60" y1="64" x2="82" y2="62" stroke={sec} strokeWidth="2.6" />
              <polygon points="44,43 62,50 44,57" fill={accent} fillOpacity="0.7" />
              <circle cx="38" cy="50" r="4.5" fill={sec} />
            </g>
          )}

          {/* 3. HEAVY COMBAT DRONE — Broad twin-cannon heavy striker */}
          {meta.id === 'heavy_combat_drone' && (
            <g>
              <polygon
                points="20,24 58,20 76,34 84,50 76,66 58,80 20,76 28,50"
                fill={hull}
                stroke={accent}
                strokeWidth="3.2"
              />
              <rect x="42" y="25" width="38" height="10" rx="2" fill="#2c0b0e" stroke={sec} strokeWidth="2" />
              <rect x="42" y="65" width="38" height="10" rx="2" fill="#2c0b0e" stroke={sec} strokeWidth="2" />
              <line x1="80" y1="30" x2="92" y2="30" stroke={sec} strokeWidth="3.2" />
              <line x1="80" y1="70" x2="92" y2="70" stroke={sec} strokeWidth="3.2" />
              <polygon points="36,42 66,50 36,58" fill={accent} fillOpacity="0.75" />
            </g>
          )}

          {/* 4. DEFENSE DRONE — Rounded hull with glowing shield-ring emblem */}
          {meta.id === 'defense_drone' && (
            <g>
              <circle
                cx="50"
                cy="50"
                r="28"
                fill="none"
                stroke={accent}
                strokeOpacity="0.6"
                strokeDasharray="10 5"
                strokeWidth="2.4"
              />
              <circle cx="50" cy="50" r="20" fill={hull} stroke={accent} strokeWidth="3" />
              <path
                d="M 50 35 L 62 41 L 60 56 C 58 63 50 67 50 67 C 50 67 42 63 40 56 L 38 41 Z"
                fill={accent}
                fillOpacity="0.32"
                stroke={sec}
                strokeWidth="2.2"
              />
              <circle cx="50" cy="50" r="3.5" fill={sec} />
            </g>
          )}

          {/* 5. REPAIR DRONE — Cylindrical welder pod with emitter arms */}
          {meta.id === 'repair_drone' && (
            <g>
              <rect
                x="26"
                y="34"
                width="44"
                height="32"
                rx="12"
                fill={hull}
                stroke={accent}
                strokeWidth="3"
              />
              <line x1="70" y1="42" x2="84" y2="38" stroke={sec} strokeWidth="3" />
              <line x1="70" y1="58" x2="84" y2="62" stroke={sec} strokeWidth="3" />
              <circle cx="85" cy="50" r="4" fill={sec} className={animClass} />
              {/* Repair wrench/cross emblem */}
              <rect x="44" y="42" width="8" height="16" rx="1.5" fill={accent} />
              <rect x="40" y="46" width="16" height="8" rx="1.5" fill={accent} />
            </g>
          )}

          {/* 6. MENDER DRONE — Bio-emitter medical pod */}
          {meta.id === 'mender_drone' && (
            <g>
              <ellipse cx="50" cy="50" rx="26" ry="21" fill={hull} stroke={accent} strokeWidth="3" />
              <circle cx="50" cy="50" r="14" fill={accent} fillOpacity="0.16" stroke={sec} strokeWidth="1.5" />
              <rect x="46" y="38" width="8" height="24" rx="2" fill={sec} />
              <rect x="38" y="46" width="24" height="8" rx="2" fill={sec} />
              <circle cx="24" cy="50" r="3" fill={accent} />
              <circle cx="76" cy="50" r="3" fill={accent} />
            </g>
          )}

          {/* 7. ION DRONE — Forked coil geometry with crackling purple arc */}
          {meta.id === 'ion_drone' && (
            <g>
              <polygon
                points="22,38 48,32 76,24 64,42 52,44 52,56 64,58 76,76 48,68 22,62"
                fill={hull}
                stroke={accent}
                strokeWidth="3"
              />
              {/* Crackling electric arc between forked prongs */}
              <polyline
                points="74,28 66,40 78,50 66,60 74,72"
                fill="none"
                stroke={sec}
                strokeWidth="2.8"
                className={animClass}
              />
              <circle cx="40" cy="50" r="6" fill={accent} fillOpacity="0.85" />
            </g>
          )}

          {/* 8. SCOUT DRONE — Sleek teardrop with glowing cyan optical scanner lens */}
          {meta.id === 'scout_drone' && (
            <g>
              <path
                d="M 84 50 C 70 30, 42 26, 22 40 L 16 50 L 22 60 C 42 74, 70 70, 84 50 Z"
                fill={hull}
                stroke={accent}
                strokeWidth="3"
              />
              <circle cx="58" cy="50" r="11" fill="#04151e" stroke={sec} strokeWidth="2.4" />
              <circle cx="58" cy="50" r="5" fill={accent} className={animClass} />
              <path
                d="M 76 36 A 20 20 0 0 1 76 64"
                fill="none"
                stroke={sec}
                strokeOpacity="0.7"
                strokeWidth="2"
              />
            </g>
          )}

          {/* 9. HACKING DRONE — Radial antenna array with gold data-wave rings */}
          {meta.id === 'hacking_drone' && (
            <g>
              <circle
                cx="50"
                cy="50"
                r="29"
                fill="none"
                stroke={sec}
                strokeOpacity="0.55"
                strokeDasharray="4 4"
                strokeWidth="1.8"
              />
              {[0, 60, 120, 180, 240, 300].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const x2 = 50 + Math.cos(rad) * 32;
                const y2 = 50 + Math.sin(rad) * 32;
                return (
                  <g key={deg}>
                    <line x1="50" y1="50" x2={x2} y2={y2} stroke={accent} strokeWidth="2.4" />
                    <circle cx={x2} cy={y2} r="3" fill={sec} />
                  </g>
                );
              })}
              <polygon
                points="50,34 64,42 64,58 50,66 36,58 36,42"
                fill={hull}
                stroke={accent}
                strokeWidth="2.6"
              />
              <circle cx="50" cy="50" r="5" fill={sec} className={animClass} />
            </g>
          )}

          {/* 10. SALVAGE DRONE — Dual articulated grabber claws & cargo pod */}
          {meta.id === 'salvage_drone' && (
            <g>
              <rect x="20" y="34" width="36" height="32" rx="6" fill={hull} stroke={accent} strokeWidth="3" />
              <rect x="26" y="42" width="18" height="16" rx="2" fill={accent} fillOpacity="0.35" stroke={sec} strokeWidth="1.5" />
              {/* Articulated claws */}
              <polyline points="56,40 74,26 86,36 78,44" fill="none" stroke={sec} strokeWidth="3.2" strokeLinejoin="round" />
              <polyline points="56,60 74,74 86,64 78,56" fill="none" stroke={sec} strokeWidth="3.2" strokeLinejoin="round" />
              <circle cx="56" cy="40" r="3" fill={accent} />
              <circle cx="56" cy="60" r="3" fill={accent} />
            </g>
          )}

          {/* 11. MINING DRONE — Heavy tapered drill nose & extraction beam tip */}
          {meta.id === 'mining_drone' && (
            <g>
              <rect x="18" y="34" width="32" height="32" rx="5" fill={hull} stroke={accent} strokeWidth="3" />
              {/* Tapered rotary drill cone */}
              <polygon points="50,32 88,50 50,68" fill="#2c1908" stroke={accent} strokeWidth="2.8" />
              <line x1="56" y1="36" x2="64" y2="62" stroke={sec} strokeWidth="2.2" />
              <line x1="66" y1="40" x2="73" y2="58" stroke={sec} strokeWidth="2.2" />
              <circle cx="88" cy="50" r="3.6" fill="#fde047" className={animClass} />
            </g>
          )}

          {/* 12. STEALTH DRONE — Faint shimmering ghost vector silhouette */}
          {meta.id === 'stealth_drone' && (
            <g>
              <polygon
                points="84,50 38,24 50,50 38,76"
                fill="rgba(148, 163, 184, 0.14)"
                stroke={accent}
                strokeWidth="2.6"
              />
              <polygon
                points="72,50 28,28 38,50 28,72"
                fill="none"
                stroke={sec}
                strokeOpacity="0.55"
                strokeWidth="1.6"
              />
              <circle cx="56" cy="50" r="3.5" fill={sec} className={animClass} />
            </g>
          )}
        </g>
      )}

      {/* DAMAGED STATE: Spark Fracture Overlay */}
      {isDamaged && !isDestroyed && (
        <g>
          <polyline
            points="34,36 48,48 42,60 58,68"
            fill="none"
            stroke="#ef4444"
            strokeWidth="2.6"
          />
          <circle
            cx="48"
            cy="48"
            r="4.2"
            fill="#fbbf24"
            className={reducedMotion ? '' : 'animate-pulse'}
          />
        </g>
      )}

      {/* Mk I / II / III VISUAL MARKER PIPS (always crisp even on small phone icons) */}
      <g>
        {Array.from({length: tier}).map((_, idx) => {
          const totalW = tier * 9 - 3;
          const startX = 50 - totalW / 2;
          return (
            <rect
              key={idx}
              x={startX + idx * 9}
              y="84"
              width="6"
              height="6"
              rx="1.5"
              fill={isDestroyed ? '#64748b' : sec}
              stroke="#050a10"
              strokeWidth="1"
            />
          );
        })}
      </g>
    </svg>
  );
}

// ============================================================================
// DRONE BAY, LOADOUT & MARKET VECTOR UI ICONS (ALWAYS PAIRED WITH LABELS)
// ============================================================================

export function DroneBayIcon({className = 'w-4 h-4'}: {className?: string}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="3" fill="#07131a" stroke="#14b8a6" strokeWidth="1.8" />
      <line x1="6" y1="8" x2="18" y2="8" stroke="#f59e0b" strokeWidth="1.5" />
      <polygon points="12,11 16,16 8,16" fill="#14b8a6" />
    </svg>
  );
}

export function DroneHoldIcon({className = 'w-4 h-4'}: {className?: string}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="1.5" fill="#0b1820" stroke="#14b8a6" strokeWidth="1.6" />
      <rect x="13" y="3" width="8" height="8" rx="1.5" fill="#0b1820" stroke="#f59e0b" strokeWidth="1.6" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" fill="#0b1820" stroke="#f59e0b" strokeWidth="1.6" />
      <rect x="13" y="13" width="8" height="8" rx="1.5" fill="#0b1820" stroke="#14b8a6" strokeWidth="1.6" />
    </svg>
  );
}

export function DroneLaunchIcon({className = 'w-4 h-4'}: {className?: string}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="12,3 20,16 14,14 12,21 10,14 4,16" fill="#14b8a6" stroke="#ccfbf1" strokeWidth="1.2" />
    </svg>
  );
}

export function DroneRecallIcon({className = 'w-4 h-4'}: {className?: string}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="12,20 20,8 14,10 12,3 10,10 4,8" fill="#f59e0b" stroke="#fef3c7" strokeWidth="1.2" />
    </svg>
  );
}

export function DronePartsIcon({className = 'w-4 h-4'}: {className?: string}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2 21,7 21,17 12,22 3,17 3,7"
        fill="#0d1b24"
        stroke="#f59e0b"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="12" r="4" fill="#14b8a6" />
      <line x1="12" y1="5" x2="12" y2="8" stroke="#fef08a" strokeWidth="1.6" />
      <line x1="12" y1="16" x2="12" y2="19" stroke="#fef08a" strokeWidth="1.6" />
    </svg>
  );
}

export function PowerCostBadge({
  powerCost,
  compact = false,
}: {
  powerCost: number;
  compact?: boolean;
}) {
  return (
    <span
      title={`Draws ${powerCost} Reactor Power while active`}
      className={`inline-flex items-center gap-1 rounded border border-cyan-400/60 bg-cyan-950/75 text-cyan-200 font-black whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
      }`}>
      <svg viewBox="0 0 16 16" className="w-3 h-3 shrink-0" aria-hidden="true">
        <polygon points="9,1 3,9 8,9 7,15 13,7 8,7" fill="#fbbf24" />
      </svg>
      <span>{powerCost} PWR</span>
    </span>
  );
}

export function DroneHealthBar({
  hull,
  maxHull,
  compact = false,
}: {
  hull: number;
  maxHull: number;
  compact?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((hull / Math.max(1, maxHull)) * 100)));
  const barColor =
    pct <= 35 ? '#ef4444' : pct <= 65 ? '#f59e0b' : '#14b8a6';
  return (
    <div
      title={`Drone Hull: ${hull}/${maxHull}`}
      className={`flex items-center gap-1.5 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
      <span className="text-slate-400 font-bold shrink-0">HULL</span>
      <div className="flex-1 min-w-[40px] h-1.5 bg-slate-900 rounded overflow-hidden border border-slate-800">
        <div
          className="h-full transition-all duration-200"
          style={{width: `${pct}%`, backgroundColor: barColor}}
        />
      </div>
      <span className="font-black text-slate-200 shrink-0">
        {hull}/{maxHull}
      </span>
    </div>
  );
}

export function getDroneRegistryGuard() {
  return DRONE_ASSET_REGISTRY.combat_drone;
}
