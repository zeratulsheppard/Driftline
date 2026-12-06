import React, {useEffect, useId, useState} from 'react';
import type {ShipId, StationTypeId} from '../../game/types';
import {
  ART_REGISTRY,
  ENEMY_SHIP_HULLS,
  HullDamageState,
  PLAYER_SHIP_HULLS,
  resolveArtEntry,
  ShipHullDescriptor,
  ShipViewAngle,
  WORLD_OBJECT_META,
  WorldObjectId,
} from '../data/artRegistry';
import {
  CaptainPortraitPresetId,
  ChapterZeroSpeakerId,
  getCaptainPortraitPreset,
} from '../data/chapterZero';
import {
  DroneVisualState,
  getDroneAssetMeta,
} from '../data/assetRegistry';
import {
  ENEMY_TEMPLATES,
  EnemyTemplateId,
  getEnemyTemplate,
} from '../data/encounters';
import {
  BlueprintId,
  computeModularDesignStats,
  MODULAR_BLUEPRINTS,
  MODULAR_LINEAGES,
  ModularCategory,
  ModularLineage,
  ModularShipDesign,
} from '../data/modularShip';
import {getShipStanceDef, ShipStanceId} from '../data/shipModes';
import {getShipBlueprint} from '../data/ships';
import {
  EnemySystemStatus,
  INTERNAL_SYSTEM_ORDER,
  InternalSystemId,
  SYSTEM_TARGET_META,
  TargetableSystemId,
  TARGETING_ICON_META,
  TargetingIconId,
  TargetingMode,
  WeaponLineStyle,
} from '../data/targeting';
import {getWeaponDef, WeaponHardpoint} from '../data/weapons';
import {DroneArt, DronePartsIcon} from './ShipAndDroneAssets';

// ============================================================================
// GRACEFUL FALLBACK FRAME FOR UNKNOWN ASSET IDS
// ============================================================================

export function FallbackArtFrame({
  assetId,
  className = 'w-16 h-16',
}: {
  assetId: string;
  className?: string;
}) {
  resolveArtEntry(assetId);
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={`Fallback asset ${assetId}`}>
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="8"
        fill="#120c09"
        stroke="#f59e0b"
        strokeDasharray="6 4"
        strokeWidth="2.4"
      />
      <line x1="14" y1="14" x2="86" y2="86" stroke="#ef4444" strokeOpacity="0.45" strokeWidth="2" />
      <line x1="86" y1="14" x2="14" y2="86" stroke="#ef4444" strokeOpacity="0.45" strokeWidth="2" />
      <text
        x="50"
        y="46"
        textAnchor="middle"
        fill="#fbbf24"
        fontSize="11"
        fontWeight="900"
        fontFamily="monospace">
        FALLBACK
      </text>
      <text
        x="50"
        y="64"
        textAnchor="middle"
        fill="#94a3b8"
        fontSize="8"
        fontFamily="monospace">
        {assetId.slice(0, 12)}
      </text>
    </svg>
  );
}

// ============================================================================
// SHARED SYSTEM-ZONE OVERLAY LAYER (PLAYER & ENEMY SHIPS)
// ============================================================================

function getSystemZoneVisualColor(
  status?: EnemySystemStatus,
): {fill: string; stroke: string; badge: string} {
  if (!status) {
    return {fill: 'rgba(16, 185, 129, 0.25)', stroke: '#34d399', badge: ''};
  }
  if (status.hp <= 0) {
    return {fill: 'rgba(15, 23, 42, 0.92)', stroke: '#64748b', badge: 'X'};
  }
  if (status.ionTurns > 0) {
    return {fill: 'rgba(34, 211, 238, 0.35)', stroke: '#22d3ee', badge: '⚡'};
  }
  if (status.disabledTurns > 0 || status.hp <= status.maxHp * 0.35) {
    return {fill: 'rgba(239, 68, 68, 0.38)', stroke: '#ef4444', badge: '!'};
  }
  if (status.hp < status.maxHp) {
    return {fill: 'rgba(245, 158, 11, 0.34)', stroke: '#f59e0b', badge: ''};
  }
  return {fill: 'rgba(16, 185, 129, 0.28)', stroke: '#34d399', badge: ''};
}

function SystemZonesSvgLayer({
  hull,
  systemHealth,
  highlightedSystem,
  onClickSystem,
  reducedMotion,
}: {
  hull: ShipHullDescriptor;
  systemHealth?: Partial<Record<InternalSystemId, EnemySystemStatus>>;
  highlightedSystem?: TargetableSystemId | null;
  onClickSystem?: (sys: TargetableSystemId) => void;
  reducedMotion: boolean;
}) {
  return (
    <g>
      {highlightedSystem === 'hull' && (
        <polygon
          points={hull.hullPoints}
          fill="none"
          stroke="#fbbf24"
          strokeWidth="3.2"
          strokeDasharray="7 4"
          className={reducedMotion ? '' : 'animate-pulse'}
        />
      )}
      {INTERNAL_SYSTEM_ORDER.map((sysId) => {
        const pt = hull.systemZones[sysId];
        if (!pt) return null;
        const meta = SYSTEM_TARGET_META[sysId];
        const st = systemHealth?.[sysId];
        const vis = getSystemZoneVisualColor(st);
        const isHi = highlightedSystem === sysId;
        const isDestroyed = Boolean(st && st.hp <= 0);
        const isIon = Boolean(st && st.ionTurns > 0);

        return (
          <g
            key={sysId}
            onClick={
              onClickSystem
                ? (e) => {
                    e.stopPropagation();
                    onClickSystem(sysId);
                  }
                : undefined
            }
            style={onClickSystem ? {cursor: 'pointer'} : undefined}>
            {isHi && (
              <circle
                cx={pt.x}
                cy={pt.y}
                r="13"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2"
                strokeDasharray="4 2"
                className={reducedMotion ? '' : 'animate-pulse'}
              />
            )}
            <circle
              cx={pt.x}
              cy={pt.y}
              r="9.2"
              fill={vis.fill}
              stroke={isHi ? '#fef08a' : vis.stroke}
              strokeWidth={isHi ? 2.2 : 1.5}
              strokeDasharray={isIon ? '3 2' : undefined}
            />
            {isDestroyed ? (
              <g stroke="#ef4444" strokeWidth="2">
                <line x1={pt.x - 4} y1={pt.y - 4} x2={pt.x + 4} y2={pt.y + 4} />
                <line x1={pt.x + 4} y1={pt.y - 4} x2={pt.x - 4} y2={pt.y + 4} />
              </g>
            ) : (
              <text
                x={pt.x}
                y={pt.y + 2.8}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="6.4"
                fontWeight="900"
                fontFamily="monospace">
                {meta.short.slice(0, 3)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

// ============================================================================
// VISIBLE MOUNTED WEAPON HARDPOINT GRAPHICS ON SHIP HULL
// ============================================================================

function MountedWeaponsSvgLayer({
  hull,
  mountedWeapons,
  accent,
}: {
  hull: ShipHullDescriptor;
  mountedWeapons?: WeaponHardpoint[];
  accent: string;
}) {
  if (!mountedWeapons || mountedWeapons.length === 0) return null;
  return (
    <g>
      {mountedWeapons.map((hp, idx) => {
        const mount = hull.hardpointMounts[idx];
        if (!mount || !hp.weapon) return null;
        const def = getWeaponDef(hp.weapon.weaponId);
        const col = hp.powered ? accent : '#475569';

        if (def.specialEffect === 'void_bomb_aoe') {
          return (
            <g key={hp.id}>
              <ellipse
                cx={mount.x}
                cy={mount.y}
                rx="12"
                ry="6"
                fill="#2e0b2e"
                stroke="#e879f9"
                strokeWidth="1.8"
              />
              <circle cx={mount.x} cy={mount.y} r="3" fill="#f43f5e" />
            </g>
          );
        }
        if (def.category === 'missile') {
          return (
            <g key={hp.id}>
              <rect
                x={mount.x - 10}
                y={mount.y - 5}
                width="20"
                height="10"
                rx="2"
                fill="#1f120b"
                stroke="#f97316"
                strokeWidth="1.6"
              />
              <circle cx={mount.x + 6} cy={mount.y - 2} r="1.5" fill="#fb923c" />
              <circle cx={mount.x + 6} cy={mount.y + 2} r="1.5" fill="#fb923c" />
            </g>
          );
        }
        if (def.id.includes('rail') || def.id === 'mass_driver') {
          return (
            <g key={hp.id}>
              <line x1={mount.x - 12} y1={mount.y - 2.5} x2={mount.x + 18} y2={mount.y - 2.5} stroke="#38bdf8" strokeWidth="2.2" />
              <line x1={mount.x - 12} y1={mount.y + 2.5} x2={mount.x + 18} y2={mount.y + 2.5} stroke="#38bdf8" strokeWidth="2.2" />
              <line x1={mount.x - 8} y1={mount.y} x2={mount.x + 16} y2={mount.y} stroke="#facc15" strokeWidth="1.3" strokeDasharray="4 2" />
            </g>
          );
        }
        if (def.category === 'kinetic') {
          return (
            <g key={hp.id}>
              <rect x={mount.x - 6} y={mount.y - 4.5} width="12" height="9" rx="1.5" fill="#1f190c" stroke="#fbbf24" strokeWidth="1.4" />
              <line x1={mount.x + 6} y1={mount.y - 2.5} x2={mount.x + 17} y2={mount.y - 2.5} stroke="#fbbf24" strokeWidth="2" />
              <line x1={mount.x + 6} y1={mount.y + 2.5} x2={mount.x + 17} y2={mount.y + 2.5} stroke="#fbbf24" strokeWidth="2" />
            </g>
          );
        }
        if (def.category === 'ion') {
          return (
            <g key={hp.id}>
              <circle cx={mount.x} cy={mount.y} r="5" fill="#06211f" stroke="#22d3ee" strokeWidth="1.6" />
              <line x1={mount.x + 4} y1={mount.y} x2={mount.x + 16} y2={mount.y} stroke="#22d3ee" strokeWidth="2" />
              <circle cx={mount.x + 16} cy={mount.y} r="2.2" fill="#67e8f9" />
            </g>
          );
        }
        if (def.isDrone) {
          return (
            <g key={hp.id}>
              <rect x={mount.x - 9} y={mount.y - 5} width="18" height="10" rx="2" fill="#06181a" stroke="#14b8a6" strokeWidth="1.6" />
              <circle cx={mount.x} cy={mount.y} r="2.6" fill="#f59e0b" />
            </g>
          );
        }
        // Lasers / Beams / Exotic turrets
        return (
          <g key={hp.id}>
            <circle cx={mount.x} cy={mount.y} r="4.2" fill="#0b1824" stroke={col} strokeWidth="1.6" />
            <line x1={mount.x + 3} y1={mount.y} x2={mount.x + 15} y2={mount.y} stroke={col} strokeWidth="2.2" />
          </g>
        );
      })}
    </g>
  );
}

// ============================================================================
// 1. ALL 9 PLAYER SHIPS — DATA-DRIVEN PROCEDURAL VECTOR ART (<ProceduralShipArt />)
// ============================================================================

export function ProceduralShipArt({
  shipId,
  view = 'top',
  damageState = 'intact',
  jumping = false,
  cloaked = false,
  stance = 'bastion',
  dronesLaunched = false,
  modularDesign,
  mountedWeapons,
  showSystemZones = false,
  systemHealth,
  highlightedSystem = null,
  onClickSystem,
  useRasterArt = false,
  reducedMotion = false,
  reduceEffects = false,
  className = 'w-full h-full',
}: {
  shipId: ShipId;
  view?: ShipViewAngle;
  damageState?: HullDamageState;
  jumping?: boolean;
  cloaked?: boolean;
  stance?: ShipStanceId;
  dronesLaunched?: boolean;
  modularDesign?: ModularShipDesign | null;
  mountedWeapons?: WeaponHardpoint[];
  showSystemZones?: boolean;
  systemHealth?: Partial<Record<InternalSystemId, EnemySystemStatus>>;
  highlightedSystem?: TargetableSystemId | null;
  onClickSystem?: (sys: TargetableSystemId) => void;
  useRasterArt?: boolean;
  reducedMotion?: boolean;
  reduceEffects?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const hull = PLAYER_SHIP_HULLS[shipId] ?? PLAYER_SHIP_HULLS.vanguard;
  const shipBp = getShipBlueprint(shipId, modularDesign);
  const [rasterFailed, setRasterFailed] = useState(false);

  useEffect(() => {
    setRasterFailed(false);
  }, [shipBp.spriteUrl]);
  const shardDef = shipId === 'shardwing' ? getShipStanceDef(stance) : null;
  const tesseraStats =
    shipId === 'tessera' && modularDesign
      ? computeModularDesignStats(modularDesign)
      : null;

  const isLocked = view === 'locked';
  const isSide = view === 'side';
  const isMap = view === 'map';
  const isCritical = !isLocked && damageState === 'critical';
  const isDamaged =
    !isLocked && (damageState === 'damaged' || damageState === 'critical');

  const accent = isLocked
    ? '#475569'
    : shardDef
      ? shardDef.accentColor
      : tesseraStats
        ? tesseraStats.accentColor
        : shipBp.accentColor;
  const secondary = isLocked
    ? '#334155'
    : shardDef
      ? shardDef.secondaryColor
      : tesseraStats
        ? tesseraStats.secondaryColor
        : shipBp.secondaryColor;
  const strokeMain = isLocked ? '#334155' : isCritical ? '#f97316' : accent;
  const hullFill = isLocked ? '#04080e' : hull.hullFill;
  const plateFill = isLocked ? '#070e17' : hull.plateFill;

  // Dynamic Shardwing wings by stance!
  const effectiveWings =
    shipId === 'shardwing'
      ? stance === 'bastion'
        ? [
            '116,48 86,28 164,34 196,48',
            '116,102 86,122 164,116 196,102',
          ]
        : stance === 'vector'
          ? [
              '168,52 62,12 42,22 114,52',
              '168,98 62,138 42,128 114,98',
            ]
          : [
              '136,50 106,8 158,14 198,48',
              '136,100 106,142 158,136 198,102',
            ]
      : hull.wingPolygons;

  const showBgGrid = !isMap;
  const noAnim = reducedMotion || reduceEffects;

  // RASTER HULL ART + SYNCHRONIZED TELEMETRY / DAMAGE / DRONE-BAY / SYSTEM-ZONE OVERLAYS
  if (useRasterArt && !isSide && shipBp.spriteUrl && !rasterFailed) {
    const flipCls = shipBp.baseFacing === 'left' ? '-scale-x-100' : '';
    const imgFilter = isLocked
      ? 'brightness(0.08) contrast(1.45) drop-shadow(0 0 4px rgba(148,163,184,0.45))'
      : isCritical
        ? 'drop-shadow(0 0 8px rgba(239,68,68,0.65)) saturate(1.1)'
        : cloaked
          ? 'opacity(0.52) drop-shadow(0 0 8px rgba(192,132,252,0.65))'
          : !reduceEffects
            ? `drop-shadow(0 0 8px ${accent}55)`
            : undefined;

    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden select-none ${className}`}
        style={
          showBgGrid
            ? {
                backgroundColor: '#060c13',
                backgroundImage: `linear-gradient(to right, ${accent}18 1px, transparent 1px), linear-gradient(to bottom, ${accent}18 1px, transparent 1px)`,
                backgroundSize: '18px 18px',
              }
            : undefined
        }>
        {!isLocked && !reduceEffects && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 56% 62% at 50% 50%, ${
                isCritical ? 'rgba(239, 68, 68, 0.25)' : `${accent}30`
              } 0%, transparent 74%)`,
            }}
          />
        )}

        <img
          src={shipBp.spriteUrl}
          alt={
            isLocked
              ? `Locked ${shipBp.className} silhouette`
              : `${shipBp.name} (${damageState})`
          }
          draggable={false}
          onError={() => setRasterFailed(true)}
          style={{filter: imgFilter}}
          className={`relative z-10 w-full h-full object-contain p-1 select-none ${flipCls}`}
        />

        {/* Synchronized Vector Overlay: Warp Trails, Drone Bay Pulses, Damage Cracks, 7 Zones, Lock ??? */}
        <svg
          viewBox="0 0 320 150"
          className={`absolute inset-0 z-20 w-full h-full ${
            showSystemZones && onClickSystem ? '' : 'pointer-events-none'
          }`}>
          {/* Warp Jump Streaks */}
          {jumping && !isLocked && (
            <g>
              <line x1="2" y1="56" x2="54" y2="56" stroke={secondary} strokeWidth="3.5" strokeOpacity="0.85" />
              <line x1="0" y1="75" x2="58" y2="75" stroke={accent} strokeWidth="5.5" strokeOpacity="0.92" />
              <line x1="2" y1="94" x2="54" y2="94" stroke={secondary} strokeWidth="3.5" strokeOpacity="0.85" />
            </g>
          )}

          {/* Halcyon Twin Recessed Drone Bays Launched Highlight */}
          {!isLocked && shipId === 'halcyon' && dronesLaunched && (
            <g className={noAnim ? '' : 'animate-pulse'}>
              <rect
                x="98"
                y="45"
                width="48"
                height="18"
                rx="3"
                fill="rgba(245, 158, 11, 0.16)"
                stroke="#fbbf24"
                strokeWidth="2"
              />
              <rect
                x="98"
                y="87"
                width="48"
                height="18"
                rx="3"
                fill="rgba(245, 158, 11, 0.16)"
                stroke="#fbbf24"
                strokeWidth="2"
              />
              <polygon points="124,18 112,13 115,18 112,23" fill="#fb923c" stroke="#fde047" strokeWidth="1.2" />
              <polygon points="124,132 112,127 115,132 112,137" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.2" />
              <line x1="120" y1="45" x2="120" y2="24" stroke="#14b8a6" strokeDasharray="3 2" strokeWidth="1.4" />
              <line x1="120" y1="105" x2="120" y2="126" stroke="#14b8a6" strokeDasharray="3 2" strokeWidth="1.4" />
            </g>
          )}

          {/* Cloak Phase-Grid Rim */}
          {cloaked && !isLocked && (
            <ellipse
              cx="160"
              cy="75"
              rx="120"
              ry="56"
              fill="none"
              stroke="#c084fc"
              strokeWidth="2"
              strokeDasharray="6 4"
              className={noAnim ? '' : 'animate-pulse'}
            />
          )}

          {/* Damage State Overlays (Damaged / Critical) */}
          {isDamaged && (
            <g>
              <polyline
                points="126,52 138,64 130,78 144,88"
                fill="none"
                stroke={isCritical ? '#ef4444' : '#f59e0b'}
                strokeWidth="2.4"
              />
              <polyline
                points="196,56 208,68 202,86"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
              />
              <circle
                cx="138"
                cy="64"
                r="3.5"
                fill="#fbbf24"
                className={noAnim ? '' : 'animate-pulse'}
              />
              {isCritical && (
                <>
                  <polyline
                    points="88,64 102,76 94,92 114,96"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="2.6"
                  />
                  <circle
                    cx="102"
                    cy="76"
                    r="5.5"
                    fill="#ef4444"
                    fillOpacity="0.65"
                    className={noAnim ? '' : 'animate-ping'}
                  />
                </>
              )}
            </g>
          )}

          {/* 7 Clickable/Highlightable System Zones */}
          {showSystemZones && !isLocked && !isMap && (
            <SystemZonesSvgLayer
              hull={hull}
              systemHealth={systemHealth}
              highlightedSystem={highlightedSystem}
              onClickSystem={onClickSystem}
              reducedMotion={noAnim}
            />
          )}

          {/* Locked ??? Overlay */}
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
                stroke="#94a3b8"
                strokeWidth="1.6"
              />
              <text
                x="160"
                y="81"
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="20"
                fontWeight="900"
                fontFamily="monospace">
                ???
              </text>
            </g>
          )}

          {view === 'card' && (
            <text
              x="10"
              y="141"
              fill={isCritical ? '#f97316' : accent}
              fillOpacity="0.9"
              fontSize="7.5"
              fontFamily="monospace">
              {shipBp.className.toUpperCase()} // {shipBp.shipName.toUpperCase()}
              {shipId === 'shardwing' ? ` [${stance.toUpperCase()}]` : ''}
              {cloaked ? ' [CLOAKED]' : ''}
            </text>
          )}
        </svg>
      </div>
    );
  }

  // SIDE SILHOUETTE VIEW
  if (isSide) {
    return (
      <svg
        viewBox="0 0 320 130"
        className={className}
        role="img"
        aria-label={`${shipBp.name} side silhouette (${damageState})`}>
        <defs>
          <pattern
            id={`pside-${uid}`}
            width="20"
            height="20"
            patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke={accent}
              strokeOpacity="0.13"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect width="320" height="130" fill="#060c13" />
        <rect width="320" height="130" fill={`url(#pside-${uid})`} />
        <line
          x1="12"
          y1="69"
          x2="308"
          y2="69"
          stroke={accent}
          strokeOpacity="0.2"
          strokeDasharray="5 4"
        />

        {jumping && !isLocked && (
          <g>
            <line x1="8" y1="64" x2="48" y2="64" stroke={accent} strokeWidth="5" strokeOpacity="0.75" />
            <line x1="16" y1="74" x2="48" y2="74" stroke={secondary} strokeWidth="3" strokeOpacity="0.7" />
          </g>
        )}

        <g
          opacity={cloaked && !isLocked ? 0.56 : 1}
          strokeDasharray={cloaked && !isLocked ? '5 3' : undefined}>
          {hull.sideFinPoints && (
            <polygon
              points={hull.sideFinPoints}
              fill={plateFill}
              stroke={strokeMain}
              strokeWidth="1.8"
            />
          )}
          <polygon
            points={hull.sideHullPoints}
            fill={hullFill}
            stroke={strokeMain}
            strokeWidth="2.2"
          />
          {!isLocked && (
            <>
              {/* Subtle top-left lighting highlight ridge */}
              <line
                x1="78"
                y1="56"
                x2="232"
                y2="61"
                stroke="#ffffff"
                strokeOpacity="0.22"
                strokeWidth="1.2"
              />
              <rect
                x="34"
                y="60"
                width="8"
                height="16"
                rx="2"
                fill={isCritical ? '#9a3412' : accent}
                fillOpacity={isCritical ? '0.45' : '0.85'}
              />
            </>
          )}
        </g>

        {isDamaged && (
          <g>
            <polyline
              points="112,50 124,62 118,74 132,80"
              fill="none"
              stroke={isCritical ? '#ef4444' : '#f59e0b'}
              strokeWidth="2"
            />
            {isCritical && (
              <circle
                cx="124"
                cy="62"
                r="4"
                fill="#ef4444"
                className={noAnim ? '' : 'animate-pulse'}
              />
            )}
          </g>
        )}

        <text
          x="10"
          y="120"
          fill={accent}
          fillOpacity="0.82"
          fontSize="7.5"
          fontFamily="monospace">
          {shipBp.className.toUpperCase()} // {shipBp.shipName.toUpperCase()} [SIDE · {damageState.toUpperCase()}]
        </text>
      </svg>
    );
  }

  // TOP-DOWN / CARD / LOCKED / MAP VIEW
  const tesseraCoreCol = modularDesign
    ? MODULAR_LINEAGES[modularDesign.core].accentColor
    : accent;
  const tesseraEngCol = modularDesign
    ? MODULAR_LINEAGES[modularDesign.engines].accentColor
    : accent;
  const tesseraElcCol = modularDesign
    ? MODULAR_LINEAGES[modularDesign.electronics].accentColor
    : secondary;
  const tesseraWpnCol = modularDesign
    ? MODULAR_LINEAGES[modularDesign.weapons].accentColor
    : secondary;
  const tesseraSpecCol = modularDesign
    ? MODULAR_LINEAGES[modularDesign.specialization].accentColor
    : accent;
  const isPureTessera = Boolean(tesseraStats?.pureLineage);

  return (
    <svg
      viewBox="0 0 320 150"
      className={className}
      role="img"
      aria-label={
        isLocked
          ? `Locked ${shipBp.className} silhouette`
          : `${shipBp.name} (${damageState})`
      }>
      <defs>
        <pattern
          id={`ptop-${uid}`}
          width="20"
          height="20"
          patternUnits="userSpaceOnUse">
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke={accent}
            strokeOpacity="0.12"
            strokeWidth="0.7"
          />
        </pattern>
        <pattern
          id={`cloak-${uid}`}
          width="10"
          height="10"
          patternUnits="userSpaceOnUse">
          <path
            d="M 0 5 L 5 0 L 10 5 L 5 10 Z"
            fill="none"
            stroke="#c084fc"
            strokeOpacity="0.45"
            strokeWidth="0.9"
          />
        </pattern>
        <radialGradient id={`pglow-${uid}`} cx="45%" cy="45%" r="52%">
          <stop offset="0%" stopColor={isCritical ? '#ef4444' : accent} stopOpacity="0.25" />
          <stop offset="100%" stopColor="#060c13" stopOpacity="0" />
        </radialGradient>
      </defs>

      {showBgGrid && (
        <>
          <rect width="320" height="150" fill="#060c13" />
          <rect width="320" height="150" fill={`url(#ptop-${uid})`} />
        </>
      )}

      {!isLocked && !reduceEffects && (
        <ellipse cx="160" cy="75" rx="126" ry="56" fill={`url(#pglow-${uid})`} />
      )}

      {/* Pure Lineage Tessera Flourish (Halo + Crest Energy Arcs!) */}
      {shipId === 'tessera' && isPureTessera && !isLocked && (
        <g>
          <ellipse
            cx="162"
            cy="75"
            rx="118"
            ry="58"
            fill="none"
            stroke={tesseraSpecCol}
            strokeOpacity="0.55"
            strokeWidth="2.2"
            strokeDasharray="14 6"
            className={noAnim ? '' : 'animate-pulse'}
          />
          <path
            d="M 244 40 Q 290 75 244 110"
            fill="none"
            stroke={tesseraSpecCol}
            strokeWidth="2.4"
            strokeOpacity="0.85"
          />
          <path
            d="M 78 36 Q 36 75 78 114"
            fill="none"
            stroke={tesseraSpecCol}
            strokeWidth="2"
            strokeOpacity="0.65"
          />
        </g>
      )}

      {/* Shardwing Stance Aura */}
      {shipId === 'shardwing' && !isLocked && (
        <g stroke={accent} fill="none" strokeOpacity="0.55">
          {stance === 'bastion' && (
            <polygon
              points="70,22 232,22 276,75 232,128 70,128 38,75"
              strokeWidth="1.8"
              strokeDasharray="10 4"
            />
          )}
          {stance === 'precision' && (
            <>
              <path d="M 258 34 A 46 46 0 0 1 258 116" stroke={secondary} strokeWidth="2.2" />
              <circle cx="294" cy="75" r="4" fill={secondary} />
            </>
          )}
        </g>
      )}

      {/* Wormhole Jump Stretch Streaks */}
      {jumping && !isLocked && (
        <g>
          <line x1="2" y1="56" x2="54" y2="56" stroke={secondary} strokeWidth="3.5" strokeOpacity="0.82" />
          <line x1="0" y1="75" x2="58" y2="75" stroke={accent} strokeWidth="5.5" strokeOpacity="0.92" />
          <line x1="2" y1="94" x2="54" y2="94" stroke={secondary} strokeWidth="3.5" strokeOpacity="0.82" />
        </g>
      )}

      {/* Engine Exhaust Glows */}
      {!isLocked && (
        <g className={noAnim ? '' : 'animate-pulse'}>
          {hull.engineMounts.map((em, i) => (
            <ellipse
              key={i}
              cx={em.x}
              cy={em.y}
              rx={jumping ? em.r * 2.1 : em.r * 1.25}
              ry={em.r * 0.72}
              fill={isCritical ? '#9a3412' : shipId === 'tessera' ? tesseraEngCol : accent}
              fillOpacity={isCritical ? '0.42' : '0.85'}
            />
          ))}
        </g>
      )}

      {/* MAIN HULL + WINGS + SHIP-UNIQUE SILHOUETTE DETAILS */}
      <g
        opacity={cloaked && !isLocked ? 0.52 : 1}
        strokeDasharray={cloaked && !isLocked ? '6 3' : undefined}>
        {effectiveWings.map((pts, i) => (
          <polygon
            key={i}
            points={pts}
            fill={plateFill}
            stroke={shipId === 'tessera' ? tesseraEngCol : strokeMain}
            strokeWidth={isMap ? 3.2 : 2.1}
          />
        ))}

        {/* Primary Hull */}
        <polygon
          points={hull.hullPoints}
          fill={hullFill}
          stroke={shipId === 'tessera' ? tesseraCoreCol : strokeMain}
          strokeWidth={isMap ? 3.4 : 2.4}
        />

        {/* Subtle Top-Left Lighting Rim */}
        {!isLocked && (
          <line
            x1="84"
            y1="54"
            x2="220"
            y2="60"
            stroke="#ffffff"
            strokeOpacity="0.2"
            strokeWidth="1.2"
          />
        )}

        {/* Ship-Specific Characteristic Details */}
        {!isLocked && shipId === 'vanguard' && (
          <g>
            {[96, 118, 140, 160].map((mx) => (
              <React.Fragment key={mx}>
                <circle cx={mx} cy="30" r="3" fill={secondary} />
                <circle cx={mx} cy="120" r="3" fill={secondary} />
              </React.Fragment>
            ))}
          </g>
        )}

        {!isLocked && shipId === 'lancer' && (
          <g>
            <line x1="158" y1="75" x2="290" y2="75" stroke={secondary} strokeWidth="2.8" strokeDasharray="10 4" />
            <circle cx="82" cy="75" r="14" fill="#06121b" stroke={accent} strokeWidth="2" />
            <circle cx="82" cy="75" r="6" fill={accent} fillOpacity="0.8" />
          </g>
        )}

        {!isLocked && shipId === 'bulwark' && (
          <g>
            <line x1="234" y1="29" x2="274" y2="29" stroke={secondary} strokeWidth="3.2" />
            <line x1="234" y1="36" x2="266" y2="36" stroke={secondary} strokeWidth="2.4" />
            <line x1="234" y1="114" x2="266" y2="114" stroke={secondary} strokeWidth="2.4" />
            <line x1="234" y1="121" x2="274" y2="121" stroke={secondary} strokeWidth="3.2" />
            {[96, 134, 172].map((rx) => (
              <line key={rx} x1={rx} y1="45" x2={rx} y2="105" stroke={accent} strokeOpacity="0.4" strokeWidth="1.6" />
            ))}
          </g>
        )}

        {!isLocked && shipId === 'wraith' && (
          <g>
            <line x1="94" y1="36" x2="152" y2="62" stroke={secondary} strokeWidth="1.8" />
            <line x1="94" y1="114" x2="152" y2="88" stroke={secondary} strokeWidth="1.8" />
            <circle cx="152" cy="75" r="4.5" fill={secondary} />
          </g>
        )}

        {!isLocked && shipId === 'specter' && (
          <g>
            <path d="M 136 20 Q 156 5 176 20" fill="none" stroke={accent} strokeWidth="2.5" />
            <path d="M 136 130 Q 156 145 176 130" fill="none" stroke={accent} strokeWidth="2.5" />
            <line x1="238" y1="66" x2="294" y2="66" stroke={accent} strokeWidth="2.2" />
            <line x1="238" y1="84" x2="294" y2="84" stroke={accent} strokeWidth="2.2" />
            <circle cx="294" cy="66" r="2.6" fill={secondary} />
            <circle cx="294" cy="84" r="2.6" fill={secondary} />
          </g>
        )}

        {!isLocked && shipId === 'nightshade' && (
          <g>
            <rect x="174" y="64" width="46" height="5" rx="2" fill="#070c12" stroke={secondary} strokeWidth="1.3" />
            <rect x="174" y="81" width="46" height="5" rx="2" fill="#070c12" stroke={secondary} strokeWidth="1.3" />
            <ellipse cx="144" cy="75" rx="15" ry="7" fill={secondary} fillOpacity="0.35" stroke={secondary} strokeWidth="1.8" />
            <ellipse cx="144" cy="75" rx="6" ry="3" fill={secondary} />
          </g>
        )}

        {!isLocked && shipId === 'halcyon' && (
          <g>
            {/* Recessed Twin Drone Bays (glow open when dronesLaunched!) */}
            <rect
              x="72"
              y="51"
              width="54"
              height="15"
              rx="2.5"
              fill={dronesLaunched ? '#0d3b38' : '#04090f'}
              stroke={dronesLaunched ? '#fbbf24' : secondary}
              strokeWidth={dronesLaunched ? 2.2 : 1.7}
            />
            <rect
              x="72"
              y="84"
              width="54"
              height="15"
              rx="2.5"
              fill={dronesLaunched ? '#0d3b38' : '#04090f'}
              stroke={dronesLaunched ? '#fbbf24' : secondary}
              strokeWidth={dronesLaunched ? 2.2 : 1.7}
            />
            {dronesLaunched && (
              <g className={noAnim ? '' : 'animate-pulse'}>
                {/* Orbiting mini-drones */}
                <polygon points="104,20 92,15 95,20 92,25" fill="#fb923c" stroke="#fde047" strokeWidth="1" />
                <polygon points="104,130 92,125 95,130 92,135" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1" />
                <line x1="98" y1="51" x2="98" y2="26" stroke="#14b8a6" strokeDasharray="3 2" strokeWidth="1.2" />
                <line x1="98" y1="99" x2="98" y2="124" stroke="#14b8a6" strokeDasharray="3 2" strokeWidth="1.2" />
              </g>
            )}
          </g>
        )}

        {!isLocked && shipId === 'tessera' && (
          <g>
            {/* Modular Electronics Sensor Ring */}
            <circle cx="156" cy="75" r="14" fill="#061018" stroke={tesseraElcCol} strokeWidth="2" />
            <circle cx="156" cy="75" r="5.5" fill={tesseraSpecCol} />
            {/* Modular Weapon Prow Barrels */}
            <line x1="226" y1="58" x2="286" y2="62" stroke={tesseraWpnCol} strokeWidth="3" />
            <line x1="226" y1="92" x2="286" y2="88" stroke={tesseraWpnCol} strokeWidth="3" />
          </g>
        )}

        {/* Cockpit Canopy */}
        {!isLocked && (
          <polygon points={hull.cockpitPoints} fill={accent} fillOpacity="0.55" />
        )}

        {/* Visible Mounted Weapon Hardpoints */}
        {!isLocked && !isMap && (
          <MountedWeaponsSvgLayer
            hull={hull}
            mountedWeapons={mountedWeapons}
            accent={accent}
          />
        )}
      </g>

      {/* Cloak Shimmer Phase-Grid Overlay */}
      {cloaked && !isLocked && (
        <polygon
          points={hull.hullPoints}
          fill={`url(#cloak-${uid})`}
          stroke="#c084fc"
          strokeWidth="1.8"
          strokeDasharray="4 3"
          className={noAnim ? '' : 'animate-pulse'}
        />
      )}

      {/* Damage Overlay (Damaged / Critical) */}
      {isDamaged && (
        <g>
          <polyline
            points="126,52 138,64 130,78 144,88"
            fill="none"
            stroke={isCritical ? '#ef4444' : '#f59e0b'}
            strokeWidth="2.2"
          />
          <polyline
            points="200,58 212,70 206,86"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.9"
          />
          <circle
            cx="138"
            cy="64"
            r="3.2"
            fill="#fbbf24"
            className={noAnim ? '' : 'animate-pulse'}
          />
          {isCritical && (
            <>
              <polyline
                points="82,66 96,76 88,92 108,96"
                fill="none"
                stroke="#ef4444"
                strokeWidth="2.4"
              />
              <circle
                cx="96"
                cy="76"
                r="5"
                fill="#ef4444"
                fillOpacity="0.6"
                className={noAnim ? '' : 'animate-ping'}
              />
            </>
          )}
        </g>
      )}

      {/* 7 Marked Clickable/Highlightable System Zones */}
      {showSystemZones && !isLocked && !isMap && (
        <SystemZonesSvgLayer
          hull={hull}
          systemHealth={systemHealth}
          highlightedSystem={highlightedSystem}
          onClickSystem={onClickSystem}
          reducedMotion={noAnim}
        />
      )}

      {/* Locked ??? Overlay */}
      {isLocked && (
        <g>
          <rect
            x="116"
            y="54"
            width="88"
            height="42"
            rx="6"
            fill="#020617"
            fillOpacity="0.9"
            stroke="#94a3b8"
            strokeWidth="1.6"
          />
          <text
            x="160"
            y="81"
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize="20"
            fontWeight="900"
            fontFamily="monospace">
            ???
          </text>
        </g>
      )}

      {view === 'card' && (
        <text
          x="10"
          y="141"
          fill={isCritical ? '#f97316' : accent}
          fillOpacity="0.85"
          fontSize="7.5"
          fontFamily="monospace">
          {shipBp.className.toUpperCase()} // {shipBp.shipName.toUpperCase()}
          {shipId === 'shardwing' ? ` [${stance.toUpperCase()}]` : ''}
          {cloaked ? ' [CLOAKED]' : ''}
        </text>
      )}
    </svg>
  );
}

// ============================================================================
// 2. ALL 20 TESSERA MODULAR PARTS INDIVIDUAL VECTOR ART (<TesseraPartArt />)
// ============================================================================

export function TesseraPartArt({
  blueprintId,
  className = 'w-16 h-16',
}: {
  blueprintId: BlueprintId;
  className?: string;
}) {
  const bp = MODULAR_BLUEPRINTS[blueprintId];
  if (!bp) return <FallbackArtFrame assetId={blueprintId} className={className} />;
  const lin = MODULAR_LINEAGES[bp.lineage];
  const c = lin.accentColor;
  const s = lin.secondaryColor;
  const cat: ModularCategory = bp.category;
  const l: ModularLineage = bp.lineage;

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={bp.name}>
      <rect x="4" y="4" width="92" height="92" rx="10" fill="#060c13" stroke={c} strokeOpacity="0.65" strokeWidth="1.8" />
      <line x1="12" y1="50" x2="88" y2="50" stroke={c} strokeOpacity="0.18" strokeDasharray="4 3" />

      {cat === 'core' && (
        <g>
          {l === 'aegis' && (
            <polygon points="18,28 72,24 86,50 72,76 18,72 12,50" fill="#0d1926" stroke={c} strokeWidth="2.8" />
          )}
          {l === 'tempest' && (
            <polygon points="14,50 40,26 88,50 40,74" fill="#0a1f18" stroke={c} strokeWidth="2.6" />
          )}
          {l === 'oracle' && (
            <polygon points="16,38 38,24 72,30 86,50 72,70 38,76 16,62" fill="#151026" stroke={c} strokeWidth="2.6" />
          )}
          {l === 'havoc' && (
            <polygon points="16,28 60,22 84,36 74,50 84,64 60,78 16,72 26,50" fill="#220e15" stroke={c} strokeWidth="2.8" />
          )}
          <circle cx="48" cy="50" r="11" fill="#050a10" stroke={s} strokeWidth="2" />
          <circle cx="48" cy="50" r="4.5" fill={c} />
        </g>
      )}

      {cat === 'engines' && (
        <g>
          <rect x="34" y="24" width="42" height="18" rx="3" fill="#0c1520" stroke={c} strokeWidth="2.4" />
          <rect x="34" y="58" width="42" height="18" rx="3" fill="#0c1520" stroke={c} strokeWidth="2.4" />
          <polygon points="34,27 12,33 34,39" fill={s} fillOpacity="0.85" />
          <polygon points="34,61 12,67 34,73" fill={s} fillOpacity="0.85" />
          {l === 'havoc' && <polygon points="44,44 16,50 44,56" fill={c} />}
        </g>
      )}

      {cat === 'electronics' && (
        <g>
          {l === 'oracle' ? (
            <>
              <path d="M 28 34 Q 50 12 72 34" fill="none" stroke={c} strokeWidth="3" />
              <path d="M 28 66 Q 50 88 72 66" fill="none" stroke={c} strokeWidth="3" />
              <circle cx="50" cy="50" r="10" fill="#151026" stroke={s} strokeWidth="2" />
            </>
          ) : l === 'havoc' ? (
            <>
              <polygon points="30,26 78,50 30,74" fill="none" stroke={c} strokeWidth="2.6" />
              <circle cx="50" cy="50" r="7" fill={c} />
              <line x1="50" y1="22" x2="50" y2="78" stroke={s} strokeWidth="1.5" />
            </>
          ) : (
            <>
              <rect x="26" y="30" width="48" height="40" rx="6" fill="#0b1822" stroke={c} strokeWidth="2.4" />
              <line x1="34" y1="42" x2="66" y2="42" stroke={s} strokeWidth="2" />
              <line x1="34" y1="58" x2="66" y2="58" stroke={s} strokeWidth="2" />
            </>
          )}
        </g>
      )}

      {cat === 'weapons' && (
        <g>
          <rect x="20" y="28" width="38" height="14" rx="2" fill="#0d1722" stroke={c} strokeWidth="2.2" />
          <rect x="20" y="58" width="38" height="14" rx="2" fill="#0d1722" stroke={c} strokeWidth="2.2" />
          <line x1="58" y1="35" x2="86" y2="35" stroke={s} strokeWidth="3.5" />
          <line x1="58" y1="65" x2="86" y2="65" stroke={s} strokeWidth="3.5" />
          {l === 'oracle' && (
            <>
              <circle cx="86" cy="35" r="4" fill={c} />
              <circle cx="86" cy="65" r="4" fill={c} />
            </>
          )}
        </g>
      )}

      {cat === 'specialization' && (
        <g>
          <circle cx="50" cy="50" r="28" fill="none" stroke={c} strokeWidth="2.4" strokeDasharray="8 4" />
          <polygon points="50,24 72,50 50,76 28,50" fill="#0c1522" stroke={s} strokeWidth="2.4" />
          <circle cx="50" cy="50" r="7" fill={c} />
        </g>
      )}

      <text x="50" y="90" textAnchor="middle" fill={c} fontSize="8" fontWeight="900" fontFamily="monospace">
        {lin.shortName} · {cat.slice(0, 4).toUpperCase()}
      </text>
    </svg>
  );
}

// ============================================================================
// 3. UNIFIED DRONE ART (FRIENDLY + DEDICATED HOSTILE ENEMY DRONE VARIANTS!)
// ============================================================================

export function UnifiedDroneArt({
  droneId,
  hostile = false,
  variant = 'icon',
  tier = 1,
  state = 'active',
  reducedMotion = false,
  className = 'w-12 h-12',
}: {
  droneId: string;
  hostile?: boolean;
  variant?: 'icon' | 'sprite';
  tier?: 1 | 2 | 3;
  state?: DroneVisualState;
  reducedMotion?: boolean;
  className?: string;
}) {
  if (droneId === 'drone_parts') {
    return <DronePartsIcon className={className} />;
  }
  if (!hostile) {
    return (
      <DroneArt
        droneId={droneId}
        variant={variant}
        tier={tier}
        state={state}
        reducedMotion={reducedMotion}
        className={className}
      />
    );
  }

  // Dedicated Hostile Enemy Drone Variant (#ef4444 crimson / #f97316 orange / #a3e635 lime + spiked frame!)
  const meta = getDroneAssetMeta(droneId);
  const isDestroyed = state === 'destroyed';
  const isDamaged = state === 'damaged';
  const accent = '#ef4444';
  const warn = '#f97316';
  const toxic = '#a3e635';

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={`Hostile ${meta.name} (${state})`}>
      {/* Spiked Hostile Frame Marker */}
      <polygon
        points="50,3 62,11 89,11 89,38 97,50 89,62 89,89 62,89 50,97 38,89 11,89 11,62 3,50 11,38 11,11 38,11"
        fill="#19080a"
        stroke={isDestroyed ? '#7f1d1d' : accent}
        strokeWidth="2.4"
      />
      {isDestroyed ? (
        <g opacity="0.8">
          <polygon points="24,34 46,24 40,46" fill="#2c0d11" stroke="#ef4444" strokeWidth="2.2" />
          <polygon points="56,30 78,42 60,54" fill="#2c0d11" stroke="#f97316" strokeWidth="2" />
          <line x1="36" y1="36" x2="64" y2="64" stroke="#facc15" strokeWidth="2" strokeDasharray="3 3" />
        </g>
      ) : (
        <g>
          {/* Hostile core silhouette facing LEFT toward player */}
          <polygon
            points="18,50 56,24 78,34 66,50 78,66 56,76"
            fill="#280d11"
            stroke={accent}
            strokeWidth="3"
          />
          <polygon points="24,50 50,38 50,62" fill={warn} fillOpacity="0.45" />
          <line x1="18" y1="40" x2="40" y2="40" stroke={toxic} strokeWidth="2.5" />
          <line x1="18" y1="60" x2="40" y2="60" stroke={toxic} strokeWidth="2.5" />
          <circle cx="56" cy="50" r="6" fill={toxic} />
          {isDamaged && (
            <polyline points="38,34 52,50 44,64" fill="none" stroke="#fde047" strokeWidth="2.6" />
          )}
        </g>
      )}
      {/* Hostile Warning Tag */}
      <text x="50" y="88" textAnchor="middle" fill="#fca5a5" fontSize="7.5" fontWeight="900" fontFamily="monospace">
        HOSTILE
      </text>
    </svg>
  );
}

// ============================================================================
// 4. ALL 11 ENEMY SHIPS — DATA-DRIVEN PROCEDURAL VECTOR ART (<ProceduralEnemyArt />)
// ============================================================================

export function ProceduralEnemyArt({
  templateId,
  damageState = 'intact',
  isLeader = false,
  showSystemZones = false,
  systemHealth,
  highlightedSystem = null,
  onClickSystem,
  reducedMotion = false,
  reduceEffects = false,
  className = 'w-full h-full',
}: {
  templateId: EnemyTemplateId | string;
  damageState?: HullDamageState;
  isLeader?: boolean;
  showSystemZones?: boolean;
  systemHealth?: Partial<Record<InternalSystemId, EnemySystemStatus>>;
  highlightedSystem?: TargetableSystemId | null;
  onClickSystem?: (sys: TargetableSystemId) => void;
  reducedMotion?: boolean;
  reduceEffects?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const tpl = getEnemyTemplate(templateId);
  const hull = ENEMY_SHIP_HULLS[tpl.id] ?? ENEMY_SHIP_HULLS.corsair_raider;
  const isCritical = damageState === 'critical';
  const isDamaged = damageState === 'damaged' || isCritical;
  const noAnim = reducedMotion || reduceEffects;
  const scale = isLeader ? 1.0 : 0.86;

  return (
    <svg
      viewBox="0 0 320 150"
      className={className}
      role="img"
      aria-label={`${tpl.name} (${isLeader ? 'Leader' : 'Escort'}, ${damageState})`}>
      <defs>
        <radialGradient id={`eglow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={tpl.accentColor} stopOpacity="0.26" />
          <stop offset="100%" stopColor="#070c12" stopOpacity="0" />
        </radialGradient>
      </defs>

      {!reduceEffects && (
        <ellipse cx="160" cy="75" rx="120" ry="56" fill={`url(#eglow-${uid})`} />
      )}

      <g transform={`translate(${160 * (1 - scale)}, ${75 * (1 - scale)}) scale(${scale})`}>
        {/* Leader Armored Command Crown / Antennae */}
        {isLeader && (
          <g stroke={tpl.secondaryColor} strokeWidth="2.2" fill="none">
            <polyline points="122,26 162,8 202,26" />
            <circle cx="162" cy="8" r="3.6" fill={tpl.secondaryColor} />
            <line x1="108" y1="126" x2="216" y2="126" strokeDasharray="6 3" />
          </g>
        )}

        {/* Engine Exhausts */}
        <g className={noAnim ? '' : 'animate-pulse'}>
          {hull.engineMounts.map((em, i) => (
            <ellipse
              key={i}
              cx={em.x}
              cy={em.y}
              rx={em.r * 1.3}
              ry={em.r * 0.72}
              fill={isCritical ? '#7c2d12' : tpl.secondaryColor}
              fillOpacity={isCritical ? '0.4' : '0.85'}
            />
          ))}
        </g>

        {/* Wings / Carapace Spines */}
        {hull.wingPolygons.map((pts, i) => (
          <polygon
            key={i}
            points={pts}
            fill={hull.plateFill}
            stroke={tpl.secondaryColor}
            strokeWidth="2.1"
          />
        ))}

        {/* Primary Hostile Hull */}
        <polygon
          points={hull.hullPoints}
          fill={hull.hullFill}
          stroke={isCritical ? '#facc15' : tpl.accentColor}
          strokeWidth={isLeader ? 2.8 : 2.2}
        />

        {/* Subtle Top-Left Lighting Rim */}
        <line
          x1="92"
          y1="48"
          x2="230"
          y2="52"
          stroke="#ffffff"
          strokeOpacity="0.16"
          strokeWidth="1.2"
        />

        {/* Hostile Bridge / Bio Core */}
        <polygon points={hull.cockpitPoints} fill={tpl.accentColor} fillOpacity="0.65" />

        {/* Damage Cracks & Sparks */}
        {isDamaged && (
          <g>
            <polyline
              points="132,48 144,64 136,78 152,92"
              fill="none"
              stroke={isCritical ? '#ef4444' : '#fbbf24'}
              strokeWidth="2.3"
            />
            <circle
              cx="144"
              cy="64"
              r="3.8"
              fill="#fbbf24"
              className={noAnim ? '' : 'animate-pulse'}
            />
            {isCritical && (
              <>
                <polyline
                  points="196,54 208,68 198,84"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="2.5"
                />
                <circle
                  cx="208"
                  cy="68"
                  r="5"
                  fill="#ef4444"
                  fillOpacity="0.65"
                  className={noAnim ? '' : 'animate-ping'}
                />
              </>
            )}
          </g>
        )}

        {/* 7 Marked System Zones */}
        {showSystemZones && (
          <SystemZonesSvgLayer
            hull={hull}
            systemHealth={systemHealth}
            highlightedSystem={highlightedSystem}
            onClickSystem={onClickSystem}
            reducedMotion={noAnim}
          />
        )}
      </g>
    </svg>
  );
}

// ============================================================================
// 5. ALL STATIONS & WORLD OBJECTS VECTOR ART (<WorldObjectArt />)
// ============================================================================

export function WorldObjectArt({
  objectId,
  reducedMotion = false,
  className = 'w-14 h-14',
}: {
  objectId: WorldObjectId | string;
  reducedMotion?: boolean;
  className?: string;
}) {
  const meta = WORLD_OBJECT_META[objectId as WorldObjectId];
  if (!meta) return <FallbackArtFrame assetId={objectId} className={className} />;
  const c = meta.accentColor;
  const s = meta.secondaryColor;

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={meta.name}>
      <rect x="3" y="3" width="94" height="94" rx="10" fill="#060c13" stroke={c} strokeOpacity="0.45" strokeWidth="1.4" />

      {objectId === 'trade_hub' && (
        <g>
          <polygon points="34,14 66,14 86,34 86,66 66,86 34,86 14,66 14,34" fill="#0d1e2e" stroke={c} strokeWidth="2.8" />
          <circle cx="50" cy="50" r="22" fill="none" stroke={s} strokeWidth="2" strokeDasharray="8 4" />
          <line x1="18" y1="50" x2="82" y2="50" stroke={c} strokeWidth="2" />
          <line x1="50" y1="18" x2="50" y2="82" stroke={c} strokeWidth="2" />
          <circle cx="50" cy="50" r="9" fill={s} />
        </g>
      )}

      {objectId === 'military_outpost' && (
        <g>
          <polygon points="50,10 86,30 86,70 50,90 14,70 14,30" fill="#21120b" stroke={c} strokeWidth="3" />
          <rect x="30" y="30" width="40" height="40" fill="#160c08" stroke={s} strokeWidth="2.4" />
          <line x1="12" y1="50" x2="28" y2="50" stroke={s} strokeWidth="4" />
          <line x1="72" y1="50" x2="88" y2="50" stroke={s} strokeWidth="4" />
          <line x1="50" y1="12" x2="50" y2="28" stroke={s} strokeWidth="4" />
          <line x1="50" y1="72" x2="50" y2="88" stroke={s} strokeWidth="4" />
          <circle cx="50" cy="50" r="7" fill={c} />
        </g>
      )}

      {objectId === 'research_station' && (
        <g>
          <circle cx="50" cy="50" r="34" fill="none" stroke={c} strokeWidth="1.8" strokeDasharray="6 4" />
          <circle cx="50" cy="50" r="22" fill="#091a24" stroke={c} strokeWidth="2.6" />
          <polygon points="50,12 58,42 88,50 58,58 50,88 42,58 12,50 42,42" fill="#0d2230" stroke={s} strokeWidth="2" />
          <circle cx="50" cy="50" r="7" fill={c} className={reducedMotion ? '' : 'animate-pulse'} />
        </g>
      )}

      {objectId === 'mining_colony' && (
        <g>
          {/* Asteroid body + refinery clamps */}
          <polygon points="22,64 18,40 38,24 64,22 82,42 74,72 44,78" fill="#1f1810" stroke="#92400e" strokeWidth="2.6" />
          <rect x="32" y="36" width="36" height="24" rx="3" fill="#171109" stroke={c} strokeWidth="2.4" />
          <line x1="20" y1="48" x2="80" y2="48" stroke={s} strokeWidth="2.2" />
          <polygon points="44,60 56,60 50,84" fill={c} />
          <circle cx="42" cy="48" r="3" fill={s} />
          <circle cx="58" cy="48" r="3" fill={s} />
        </g>
      )}

      {objectId === 'frontier_haven' && (
        <g>
          <polygon points="20,28 56,16 84,36 76,78 34,84 14,56" fill="#220e14" stroke={c} strokeWidth="2.6" />
          <rect x="26" y="42" width="24" height="16" fill="#12090d" stroke={s} strokeWidth="2" />
          <rect x="54" y="34" width="18" height="28" fill="#12090d" stroke={c} strokeWidth="2" />
          <circle cx="38" cy="50" r="3.5" fill={s} />
          <circle cx="63" cy="48" r="3.5" fill={c} />
        </g>
      )}

      {objectId === 'old_navy_shipyard' && (
        <g>
          <polygon points="50,10 86,30 86,70 50,90 14,70 14,30" fill="#0a1829" stroke={c} strokeWidth="3" />
          <rect x="28" y="34" width="44" height="32" fill="none" stroke={s} strokeWidth="2.2" strokeDasharray="6 3" />
          <polygon points="34,50 64,42 64,58" fill={c} fillOpacity="0.5" stroke={c} strokeWidth="1.6" />
          <circle cx="50" cy="50" r="4" fill={s} />
        </g>
      )}

      {objectId === 'relic_precursor_ruins' && (
        <g>
          <circle cx="50" cy="50" r="32" fill="none" stroke={c} strokeWidth="1.6" strokeDasharray="4 4" />
          <polygon points="50,14 60,44 50,86 40,44" fill="#082430" stroke={c} strokeWidth="2.4" />
          <polygon points="18,50 44,42 82,50 44,58" fill="#082430" stroke={s} strokeWidth="2" />
          <circle cx="50" cy="50" r="6" fill={s} />
        </g>
      )}

      {objectId === 'relic_old_navy_wreckage' && (
        <g>
          <polygon points="16,42 54,24 84,48 64,76 22,68" fill="#0c1c2c" stroke={c} strokeWidth="2.4" />
          <line x1="36" y1="32" x2="48" y2="72" stroke="#060c13" strokeWidth="4" />
          <line x1="56" y1="26" x2="66" y2="70" stroke={s} strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="62" cy="46" r="4" fill={s} className={reducedMotion ? '' : 'animate-pulse'} />
        </g>
      )}

      {objectId === 'relic_lost_colony_archive' && (
        <g>
          <circle cx="50" cy="54" r="28" fill="#1c160a" stroke={c} strokeWidth="2.6" />
          <path d="M 24 54 Q 50 20 76 54" fill="none" stroke={s} strokeWidth="2.2" />
          <rect x="40" y="48" width="20" height="16" rx="2" fill="#0b1510" stroke={s} strokeWidth="1.8" />
          <line x1="50" y1="14" x2="50" y2="30" stroke={c} strokeWidth="2.4" />
          <circle cx="50" cy="14" r="3.5" fill={c} />
        </g>
      )}

      {objectId === 'relic_corrupted_vault' && (
        <g>
          <polygon points="50,14 82,32 82,68 50,86 18,68 18,32" fill="#180d24" stroke={c} strokeWidth="2.6" />
          <polyline points="26,42 42,50 34,62 56,54 74,64" fill="none" stroke={s} strokeWidth="2.4" />
          <circle cx="50" cy="50" r="8" fill="#090612" stroke={s} strokeWidth="2" />
        </g>
      )}

      {objectId === 'derelict_hulk' && (
        <g>
          <polygon points="14,44 58,24 88,48 64,76 20,66" fill="#1e293b" stroke={c} strokeWidth="2.6" />
          <polyline points="44,30 50,52 44,70" fill="none" stroke="#070c12" strokeWidth="3.5" />
          <circle cx="66" cy="48" r="4" fill={s} className={reducedMotion ? '' : 'animate-pulse'} />
        </g>
      )}

      {objectId === 'wreck_field' && (
        <g>
          <polygon points="18,32 42,20 48,44 24,50" fill="#1e293b" stroke={c} strokeWidth="2.2" />
          <polygon points="56,28 84,36 74,56 54,48" fill="#1e293b" stroke={s} strokeWidth="2.2" />
          <polygon points="28,62 58,58 64,82 32,80" fill="#1e293b" stroke={c} strokeWidth="2" />
          <circle cx="72" cy="72" r="4" fill={s} />
        </g>
      )}

      {objectId === 'horizon_gate' && (
        <g>
          <circle cx="50" cy="50" r="34" fill="none" stroke={c} strokeWidth="3" strokeDasharray="12 5" />
          <circle cx="50" cy="50" r="22" fill="#082436" stroke={s} strokeWidth="2.4" />
          <circle cx="50" cy="50" r="9" fill={c} fillOpacity="0.8" />
        </g>
      )}
    </svg>
  );
}

/**
 * Distinct Canvas station renderer per StationTypeId (zero generic dots on the Star Map!).
 */
export function drawStationByTypeCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  stationType?: StationTypeId | null,
): void {
  const st = stationType ?? 'trade_hub';
  const meta = WORLD_OBJECT_META[st] ?? WORLD_OBJECT_META.trade_hub;
  const r = size * 0.44;
  ctx.save();
  ctx.translate(x, y);

  if (st === 'military_outpost') {
    ctx.fillStyle = '#21120b';
    ctx.strokeStyle = meta.accentColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = meta.secondaryColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-r * 1.15, 0);
    ctx.lineTo(r * 1.15, 0);
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(0, r * 1.15);
    ctx.stroke();
  } else if (st === 'research_station') {
    ctx.rotate(timeSec * 0.3);
    ctx.strokeStyle = meta.accentColor;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, r * 1.05), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#091a24';
    ctx.strokeStyle = meta.secondaryColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.lineTo(r * 0.9, 0);
    ctx.lineTo(0, r * 0.9);
    ctx.lineTo(-r * 0.9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (st === 'mining_colony') {
    ctx.fillStyle = '#1f1810';
    ctx.strokeStyle = meta.accentColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, -r * 0.45);
    ctx.lineTo(r * 0.25, -r * 0.9);
    ctx.lineTo(r * 0.95, -r * 0.2);
    ctx.lineTo(r * 0.65, r * 0.8);
    ctx.lineTo(-r * 0.65, r * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = meta.secondaryColor;
    ctx.fillRect(-r * 0.4, -r * 0.25, r * 0.8, r * 0.5);
  } else if (st === 'frontier_haven') {
    ctx.fillStyle = '#220e14';
    ctx.strokeStyle = meta.accentColor;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, -r * 0.35);
    ctx.lineTo(r * 0.2, -r * 0.95);
    ctx.lineTo(r * 0.95, -r * 0.2);
    ctx.lineTo(r * 0.7, r * 0.85);
    ctx.lineTo(-r * 0.4, r * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Trade Hub octagonal concourse
    ctx.rotate(timeSec * 0.22);
    ctx.fillStyle = '#0e1f30';
    ctx.strokeStyle = meta.accentColor;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = meta.secondaryColor;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2.5, r * 0.26), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// 6. TARGETING UI VECTOR ICONS, BADGES, 5 LINE STYLES & INTERCEPTION FX
// ============================================================================

export function TargetingIconSvg({
  iconId,
  className = 'w-5 h-5',
}: {
  iconId: TargetingIconId | string;
  className?: string;
}) {
  const meta = TARGETING_ICON_META[iconId as TargetingIconId];
  if (!meta) return <FallbackArtFrame assetId={iconId} className={className} />;
  const c = meta.color;

  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label={meta.name}>
      <rect x="1.5" y="1.5" width="29" height="29" rx="5" fill="#060c13" stroke={c} strokeOpacity="0.65" strokeWidth="1.4" />
      {iconId === 'target_enemy_ship' && (
        <g stroke={c} fill="none" strokeWidth="1.8">
          <circle cx="16" cy="16" r="9" />
          <line x1="16" y1="4" x2="16" y2="9" />
          <line x1="16" y1="23" x2="16" y2="28" />
          <line x1="4" y1="16" x2="9" y2="16" />
          <line x1="23" y1="16" x2="28" y2="16" />
          <polygon points="11,16 19,12 17,16 19,20" fill={c} stroke="none" />
        </g>
      )}
      {iconId === 'target_weapons' && (
        <g stroke={c} fill="none" strokeWidth="1.8">
          <circle cx="16" cy="16" r="7" />
          <line x1="16" y1="5" x2="16" y2="27" />
          <line x1="5" y1="16" x2="27" y2="16" />
          <circle cx="16" cy="16" r="2.2" fill={c} />
        </g>
      )}
      {iconId === 'target_shields' && (
        <path
          d="M 16 5 L 25 9 L 23.5 19 C 22 24 16 27 16 27 C 16 27 10 24 8.5 19 L 7 9 Z"
          fill={c}
          fillOpacity="0.22"
          stroke={c}
          strokeWidth="1.8"
        />
      )}
      {iconId === 'target_engines' && (
        <g stroke={c} fill="none" strokeWidth="1.8">
          <polygon points="10,11 22,11 25,16 22,21 10,21" fill={c} fillOpacity="0.2" />
          <line x1="5" y1="13" x2="10" y2="13" />
          <line x1="4" y1="16" x2="10" y2="16" strokeWidth="2.4" />
          <line x1="5" y1="19" x2="10" y2="19" />
        </g>
      )}
      {iconId === 'target_sensors' && (
        <g stroke={c} fill="none" strokeWidth="1.8">
          <path d="M 8 22 A 10 10 0 0 1 24 22" />
          <path d="M 11 19 A 6 6 0 0 1 21 19" />
          <circle cx="16" cy="22" r="2.2" fill={c} />
          <line x1="16" y1="10" x2="16" y2="6" />
        </g>
      )}
      {iconId === 'target_reactor' && (
        <g>
          <polygon points="18,4 9,17 15,17 14,28 23,15 17,15" fill={c} />
        </g>
      )}
      {iconId === 'target_crew' && (
        <g stroke={c} fill="none" strokeWidth="1.8">
          <circle cx="16" cy="11" r="4" fill={c} fillOpacity="0.25" />
          <path d="M 8 25 C 9 19 23 19 24 25" />
        </g>
      )}
      {iconId === 'target_drone_control' && (
        <g stroke={c} fill="none" strokeWidth="1.7">
          <polygon points="16,7 24,12 24,20 16,25 8,20 8,12" fill={c} fillOpacity="0.2" />
          <circle cx="16" cy="16" r="3" fill={c} />
        </g>
      )}
      {iconId === 'target_hull' && (
        <g stroke={c} fill="none" strokeWidth="1.8">
          <polygon points="6,16 14,9 26,11 26,21 14,23" fill={c} fillOpacity="0.22" />
          <line x1="14" y1="10" x2="14" y2="22" />
        </g>
      )}
      {iconId === 'target_incoming_missile' && (
        <g>
          <polygon points="6,16 18,10 16,16 18,22" fill={c} />
          <line x1="18" y1="16" x2="27" y2="16" stroke="#fde047" strokeWidth="2.4" strokeDasharray="3 2" />
        </g>
      )}
      {iconId === 'target_incoming_torpedo' && (
        <g>
          <polygon points="5,16 14,9 23,12 23,20 14,23" fill={c} stroke="#fef08a" strokeWidth="1.2" />
          <line x1="23" y1="16" x2="29" y2="16" stroke="#facc15" strokeWidth="3" />
        </g>
      )}
      {iconId === 'target_incoming_drone' && (
        <g>
          <polygon points="7,16 18,8 25,16 18,24" fill="#1a260a" stroke={c} strokeWidth="2" />
          <circle cx="16" cy="16" r="3" fill="#ef4444" />
        </g>
      )}
      {iconId === 'target_enemy_drone' && (
        <g>
          <polygon points="16,5 27,16 16,27 5,16" fill="#260b0e" stroke={c} strokeWidth="2" />
          <circle cx="16" cy="16" r="3.2" fill="#f97316" />
        </g>
      )}
    </svg>
  );
}

export function TargetModeBadge({
  mode,
  retargeting = false,
}: {
  mode: TargetingMode | 'locked' | 'crosshair';
  retargeting?: boolean;
}) {
  if (retargeting) {
    return (
      <span className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-400 text-amber-200 text-[9px] font-black uppercase whitespace-nowrap">
        RETARGETING +1T
      </span>
    );
  }
  const map = {
    auto: 'bg-slate-900 border-slate-500 text-slate-200',
    focus: 'bg-cyan-950/90 border-cyan-400 text-cyan-200',
    manual: 'bg-amber-950/90 border-amber-400 text-amber-200',
    locked: 'bg-red-950/90 border-red-400 text-red-200',
    crosshair: 'bg-emerald-950/90 border-emerald-400 text-emerald-200',
  };
  return (
    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-black uppercase whitespace-nowrap ${map[mode]}`}>
      {mode === 'locked' ? '◎ LOCKED' : mode === 'crosshair' ? '⌖ AIM' : mode}
    </span>
  );
}

export function WeaponLineStylePreviewSvg({
  styleKind,
  color,
  reducedMotion = false,
  className = 'w-full h-7',
}: {
  styleKind: WeaponLineStyle;
  color: string;
  reducedMotion?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 180 28" className={className} aria-label={`${styleKind} targeting trajectory`}>
      {styleKind === 'direct' && (
        <g>
          <line x1="8" y1="14" x2="164" y2="14" stroke={color} strokeWidth="2.6" />
          <polygon points="172,14 162,9 162,19" fill={color} />
        </g>
      )}
      {styleKind === 'missile' && (
        <g>
          <path
            d="M 8 18 Q 90 2 164 14"
            fill="none"
            stroke={color}
            strokeWidth="2.4"
            strokeDasharray="7 4"
            className={reducedMotion ? '' : 'animate-pulse'}
          />
          <polygon points="172,14 162,9 162,19" fill={color} />
        </g>
      )}
      {styleKind === 'beam' && (
        <g>
          <path d="M 8 14 Q 90 4 168 18" fill="none" stroke={color} strokeOpacity="0.35" strokeWidth="10" />
          <path d="M 8 14 Q 90 4 168 18" fill="none" stroke={color} strokeWidth="2.4" />
        </g>
      )}
      {styleKind === 'ion' && (
        <polyline
          points="8,14 26,7 44,21 62,7 80,21 98,7 116,21 134,7 152,21 170,14"
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          className={reducedMotion ? '' : 'animate-pulse'}
        />
      )}
      {styleKind === 'area' && (
        <g>
          <circle cx="90" cy="14" r="11" fill={color} fillOpacity="0.18" stroke={color} strokeWidth="2" />
          <circle cx="90" cy="14" r="6" fill="none" stroke={color} strokeWidth="1.6" strokeDasharray="3 2" />
          <line x1="12" y1="14" x2="78" y2="14" stroke={color} strokeDasharray="4 3" strokeWidth="1.6" />
          <line x1="102" y1="14" x2="168" y2="14" stroke={color} strokeDasharray="4 3" strokeWidth="1.6" />
        </g>
      )}
    </svg>
  );
}

export function InterceptionBurstSvg({
  reducedMotion = false,
  className = 'w-12 h-12',
}: {
  reducedMotion?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Interception shatter burst">
      <circle
        cx="32"
        cy="32"
        r="22"
        fill="#38bdf8"
        fillOpacity="0.18"
        stroke="#38bdf8"
        strokeWidth="2"
        strokeDasharray="6 3"
        className={reducedMotion ? '' : 'animate-pulse'}
      />
      <polygon
        points="32,6 37,23 56,16 42,30 58,40 40,40 44,58 32,43 20,58 24,40 6,40 22,30 8,16 27,23"
        fill="#fbbf24"
        fillOpacity="0.82"
        stroke="#fef08a"
        strokeWidth="1.5"
      />
      <circle cx="32" cy="32" r="5" fill="#ffffff" />
    </svg>
  );
}

export function getRegistryCheckCount(): number {
  return Object.keys(ART_REGISTRY).length;
}

// ============================================================================
// 7. CHAPTER 0 PROCEDURAL VECTOR PORTRAITS, O.S.V. PATHFINDER & STORY ART
// Uniform retro-terminal line weight, obsidian backdrop, top-left lighting rim.
// ============================================================================

export function ChapterZeroPortraitSvg({
  speaker,
  captainPresetId = 'captain_terran_helm',
  reducedMotion = false,
  className = 'w-14 h-14',
}: {
  speaker: ChapterZeroSpeakerId;
  captainPresetId?: CaptainPortraitPresetId;
  reducedMotion?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');

  // ASTRA-7 Ship AI: glowing cyan geometric crystal-eye holographic avatar
  if (speaker === 'astra7') {
    return (
      <svg
        viewBox="0 0 100 100"
        className={className}
        role="img"
        aria-label="ASTRA-7 Ship AI Portrait">
        <defs>
          <radialGradient id={`astra-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#070c12" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="2" y="2" width="96" height="96" rx="10" fill="#060d15" stroke="#22d3ee" strokeWidth="2" />
        <circle cx="50" cy="50" r="42" fill={`url(#astra-${uid})`} />
        <circle
          cx="50"
          cy="50"
          r="34"
          fill="none"
          stroke="#22d3ee"
          strokeOpacity="0.45"
          strokeWidth="1.4"
          strokeDasharray="6 4"
        />
        <polygon
          points="50,14 82,50 50,86 18,50"
          fill="#0a2030"
          stroke="#22d3ee"
          strokeWidth="2.4"
        />
        <polygon
          points="50,25 71,50 50,75 29,50"
          fill="#0d2f44"
          stroke="#67e8f9"
          strokeWidth="1.8"
        />
        <polygon
          points="50,36 62,50 50,64 38,50"
          fill="#22d3ee"
          fillOpacity="0.85"
          className={reducedMotion ? '' : 'animate-pulse'}
        />
        <circle cx="50" cy="50" r="5" fill="#f0fdfa" />
        <line x1="12" y1="50" x2="26" y2="50" stroke="#67e8f9" strokeWidth="1.6" />
        <line x1="74" y1="50" x2="88" y2="50" stroke="#67e8f9" strokeWidth="1.6" />
      </svg>
    );
  }

  // System / Alert emblem
  if (speaker === 'system') {
    return (
      <svg
        viewBox="0 0 100 100"
        className={className}
        role="img"
        aria-label="Orrery Telemetry Core">
        <rect x="2" y="2" width="96" height="96" rx="10" fill="#070c12" stroke="#38bdf8" strokeWidth="2" />
        <polygon points="50,16 84,78 16,78" fill="#0c1c2c" stroke="#38bdf8" strokeWidth="2.4" />
        <circle cx="50" cy="54" r="10" fill="#22d3ee" fillOpacity="0.35" stroke="#22d3ee" strokeWidth="2" />
        <circle cx="50" cy="54" r="4" fill="#f8fafc" />
      </svg>
    );
  }

  // Character palette resolver
  const capPreset = getCaptainPortraitPreset(captainPresetId);
  const cfg =
    speaker === 'maren'
      ? {
          bg: '#16110a',
          accent: '#f59e0b',
          secondary: '#22d3ee',
          skin: '#8d5524',
          suit: '#1e293b',
          hair: '#cbd5e1', // veteran silver-streaked hair
          visor: false,
          headset: true,
          species: 'Terran',
          label: 'Chief Surveyor Maren Oyelaran',
        }
      : speaker === 'captain'
        ? {
            bg: '#08131d',
            accent: capPreset.accentColor,
            secondary: capPreset.visorColor,
            skin: capPreset.skinTone,
            suit: capPreset.collarColor,
            hair: '#1e293b',
            visor:
              capPreset.species === 'Orin-Synth' ||
              capPreset.species === 'Vaelor',
            headset: true,
            species: capPreset.species,
            label: `Captain (${capPreset.label})`,
          }
        : speaker === 'crew_pilot'
          ? {
              bg: '#081522',
              accent: '#38bdf8',
              secondary: '#bae6fd',
              skin: '#94c5d8',
              suit: '#1e3a5f',
              hair: '#0f172a',
              visor: true,
              headset: true,
              species: 'Vaelor',
              label: 'Sora Kael',
            }
          : speaker === 'crew_mechanic'
            ? {
                bg: '#171109',
                accent: '#f59e0b',
                secondary: '#fde68a',
                skin: '#b87a4b',
                suit: '#451a03',
                hair: '#3b2416',
                visor: false,
                headset: false,
                species: 'Kethri',
                label: 'Bram Tovak',
              }
            : speaker === 'crew_science'
              ? {
                  bg: '#120e21',
                  accent: '#a78bfa',
                  secondary: '#ddd6fe',
                  skin: '#e6c28b',
                  suit: '#2e1065',
                  hair: '#fef08a',
                  visor: false,
                  headset: true,
                  species: 'Solari',
                  label: 'Nadia Solis',
                }
              : speaker === 'crew_secmed'
                ? {
                    bg: '#081914',
                    accent: '#34d399',
                    secondary: '#6ee7b7',
                    skin: '#7c4724',
                    suit: '#064e3b',
                    hair: '#111827',
                    visor: false,
                    headset: true,
                    species: 'Terran',
                    label: 'Dr. Imani Osei',
                  }
                : speaker === 'trader'
                  ? {
                      bg: '#08181a',
                      accent: '#2dd4bf',
                      secondary: '#fbbf24',
                      skin: '#c69c6d',
                      suit: '#134e4a',
                      hair: '#334155',
                      visor: true,
                      headset: false,
                      species: 'Terran',
                      label: 'Factor Korin',
                    }
                  : {
                      bg: '#1d0a0c',
                      accent: '#ef4444',
                      secondary: '#f97316',
                      skin: '#9ca3af',
                      suit: '#450a0a',
                      hair: '#1f2937',
                      visor: true,
                      headset: false,
                      species: 'Pirate',
                      label: 'Rift Corsair',
                    };

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={cfg.label}>
      <rect x="2" y="2" width="96" height="96" rx="10" fill={cfg.bg} stroke={cfg.accent} strokeWidth="2" />
      {/* Subtle retro-terminal scan grid */}
      <line x1="8" y1="24" x2="92" y2="24" stroke={cfg.accent} strokeOpacity="0.14" strokeWidth="1" />
      <line x1="8" y1="50" x2="92" y2="50" stroke={cfg.accent} strokeOpacity="0.14" strokeWidth="1" />
      <line x1="8" y1="76" x2="92" y2="76" stroke={cfg.accent} strokeOpacity="0.14" strokeWidth="1" />

      {/* Shoulders & Orrery Collar */}
      <path
        d="M 16 94 C 18 72, 32 66, 50 66 C 68 66, 82 72, 84 94 Z"
        fill={cfg.suit}
        stroke={cfg.accent}
        strokeWidth="2"
      />
      <polygon points="40,66 50,78 60,66" fill="#070c12" stroke={cfg.secondary} strokeWidth="1.4" />
      {/* Orrery Survey Pin */}
      <circle cx="67" cy="80" r="3.2" fill={cfg.secondary} />

      {/* Neck & Head silhouette */}
      <rect x="44" y="54" width="12" height="14" rx="4" fill={cfg.skin} />
      {cfg.species === 'Orin-Synth' ? (
        <polygon
          points="33,34 50,20 67,34 64,58 50,64 36,58"
          fill="#1e293b"
          stroke={cfg.accent}
          strokeWidth="2.2"
        />
      ) : (
        <ellipse
          cx="50"
          cy="42"
          rx="18"
          ry="21"
          fill={cfg.skin}
          stroke="#070c12"
          strokeWidth="1.6"
        />
      )}

      {/* Hair / Crest / Crown */}
      {cfg.species === 'Solari' ? (
        <path
          d="M 32 36 Q 50 12 68 36 L 64 28 Q 50 18 36 28 Z"
          fill={cfg.hair}
          stroke={cfg.accent}
          strokeWidth="1.4"
        />
      ) : cfg.species === 'Kethri' ? (
        <polygon
          points="30,36 38,20 50,24 62,20 70,36 62,32 38,32"
          fill={cfg.hair}
          stroke={cfg.accent}
          strokeWidth="1.4"
        />
      ) : cfg.species !== 'Orin-Synth' ? (
        <path
          d="M 31 40 C 31 21, 69 21, 69 40 C 65 30, 35 30, 31 40 Z"
          fill={cfg.hair}
        />
      ) : null}

      {/* Eyes / Tactical Visor */}
      {cfg.visor ? (
        <g>
          <rect
            x="35"
            y="36"
            width="30"
            height="10"
            rx="4"
            fill="#06121d"
            stroke={cfg.accent}
            strokeWidth="1.8"
          />
          <line x1="39" y1="41" x2="61" y2="41" stroke={cfg.secondary} strokeWidth="2.2" />
        </g>
      ) : (
        <g>
          <circle cx="43" cy="42" r="2.4" fill="#0f172a" />
          <circle cx="57" cy="42" r="2.4" fill="#0f172a" />
          <circle cx="43.7" cy="41.3" r="0.8" fill="#ffffff" />
          <circle cx="57.7" cy="41.3" r="0.8" fill="#ffffff" />
          {/* Warm composed expression */}
          <path d="M 44 52 Q 50 55 56 52" fill="none" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {/* Comms Headset & Boom Mic */}
      {cfg.headset && (
        <g>
          <rect x="29" y="37" width="4.5" height="12" rx="2" fill={cfg.accent} />
          <path d="M 32 47 Q 36 56 46 54" fill="none" stroke={cfg.secondary} strokeWidth="1.6" />
          <circle cx="46" cy="54" r="1.8" fill={cfg.secondary} />
        </g>
      )}

      {/* Corner Comms Signal Indicator */}
      <circle
        cx="88"
        cy="12"
        r="3.2"
        fill={cfg.accent}
        className={reducedMotion ? '' : 'animate-pulse'}
      />
    </svg>
  );
}

/**
 * O.S.V. Pathfinder — Orrery Stellar Cartography Corp Survey Vessel
 * Supports Top-Down & Side Silhouette views across Intact, Damaged & Critical states.
 */
export function PathfinderShipArt({
  view = 'top',
  damageState = 'intact',
  reducedMotion = false,
  className = 'w-full h-full',
}: {
  view?: 'top' | 'side';
  damageState?: HullDamageState;
  reducedMotion?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const isCritical = damageState === 'critical';
  const isDamaged = damageState === 'damaged' || isCritical;
  const accent = isCritical ? '#f97316' : '#22d3ee';
  const secondary = '#f59e0b';

  if (view === 'side') {
    return (
      <svg
        viewBox="0 0 320 130"
        className={className}
        role="img"
        aria-label={`O.S.V. Pathfinder Side Silhouette (${damageState})`}>
        <rect width="320" height="130" fill="#060c13" />
        <line x1="12" y1="68" x2="308" y2="68" stroke={accent} strokeOpacity="0.2" strokeDasharray="5 4" />
        {/* Dorsal sensor dish mast */}
        <polygon points="122,48 136,24 152,48" fill="#102030" stroke={secondary} strokeWidth="1.8" />
        <path d="M 122 24 Q 136 12 150 24" fill="none" stroke={accent} strokeWidth="2.2" />
        {/* Main survey hull */}
        <polygon
          points="44,54 196,46 286,68 254,82 44,82"
          fill="#0b1824"
          stroke={accent}
          strokeWidth="2.4"
        />
        <line x1="74" y1="54" x2="232" y2="60" stroke="#ffffff" strokeOpacity="0.24" strokeWidth="1.3" />
        {/* Engine bell glow */}
        <rect x="32" y="58" width="12" height="18" rx="2" fill={isCritical ? '#9a3412' : accent} fillOpacity="0.85" />
        {isDamaged && (
          <polyline
            points="146,48 158,62 150,76 168,82"
            fill="none"
            stroke={isCritical ? '#ef4444' : '#f59e0b'}
            strokeWidth="2.2"
          />
        )}
        <text x="10" y="120" fill={accent} fontSize="8" fontFamily="monospace" fontWeight="700">
          O.S.V. PATHFINDER // ORRERY SURVEY CLASS [SIDE · {damageState.toUpperCase()}]
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 150"
      className={className}
      role="img"
      aria-label={`O.S.V. Pathfinder Top-Down (${damageState})`}>
      <defs>
        <pattern id={`pfgrid-${uid}`} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke={accent} strokeOpacity="0.12" strokeWidth="0.7" />
        </pattern>
      </defs>
      <rect width="320" height="150" fill="#060c13" />
      <rect width="320" height="150" fill={`url(#pfgrid-${uid})`} />

      {/* Engine Plumes */}
      <g className={reducedMotion ? '' : 'animate-pulse'}>
        <ellipse cx="42" cy="58" rx="11" ry="5" fill={isCritical ? '#9a3412' : accent} fillOpacity="0.85" />
        <ellipse cx="42" cy="92" rx="11" ry="5" fill={isCritical ? '#9a3412' : accent} fillOpacity="0.85" />
      </g>

      {/* Twin Survey Sensor Wings & Probe Launch Rails */}
      <polygon points="88,48 156,16 206,36 172,50" fill="#102030" stroke={accent} strokeWidth="2.2" />
      <polygon points="88,102 156,134 206,114 172,100" fill="#102030" stroke={accent} strokeWidth="2.2" />
      <line x1="156" y1="24" x2="218" y2="34" stroke={secondary} strokeWidth="2.2" />
      <line x1="156" y1="126" x2="218" y2="116" stroke={secondary} strokeWidth="2.2" />

      {/* Central Pathfinder Hull */}
      <polygon
        points="54,48 188,44 282,75 188,106 54,102 44,75"
        fill="#0b1824"
        stroke={accent}
        strokeWidth="2.6"
      />
      {/* Top-Left Lighting Rim */}
      <line x1="76" y1="52" x2="226" y2="62" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.2" />

      {/* Central Orrery Astrolab Dish & Drone Bay */}
      <circle cx="132" cy="75" r="16" fill="#07121c" stroke={secondary} strokeWidth="2" />
      <circle cx="132" cy="75" r="6" fill={accent} fillOpacity="0.85" />
      <polygon points="204,66 246,72 246,78 204,84" fill={accent} fillOpacity="0.55" />

      {isDamaged && (
        <g>
          <polyline
            points="154,46 168,62 158,80 176,94"
            fill="none"
            stroke={isCritical ? '#ef4444' : '#f59e0b'}
            strokeWidth="2.4"
          />
          <circle
            cx="168"
            cy="62"
            r="3.8"
            fill="#fbbf24"
            className={reducedMotion ? '' : 'animate-pulse'}
          />
          {isCritical && (
            <circle
              cx="110"
              cy="88"
              r="5.5"
              fill="#ef4444"
              fillOpacity="0.7"
              className={reducedMotion ? '' : 'animate-ping'}
            />
          )}
        </g>
      )}

      <text x="10" y="141" fill={accent} fontSize="7.8" fontFamily="monospace" fontWeight="700">
        O.S.V. PATHFINDER // ORRERY STELLAR CARTOGRAPHY [{damageState.toUpperCase()}]
      </text>
    </svg>
  );
}

/**
 * Chapter 0 Scene Vector Illustrations:
 * - orrery_drydock: Orrery Drydock Berth 07 + moored Pathfinder
 * - pirate_ambush: Pirate Scout & Escort dual-contact formation
 * - old_navy_relic: Old Navy Relic Site Vault Alpha
 * - wormhole_collapse: Collapsing Wormhole Vortex cinematic SVG (respects reducedMotion!)
 */
export function ChapterZeroSceneArt({
  kind,
  reducedMotion = false,
  className = 'w-full h-full',
}: {
  kind:
    | 'orrery_drydock'
    | 'pirate_ambush'
    | 'old_navy_relic'
    | 'wormhole_collapse';
  reducedMotion?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');

  if (kind === 'orrery_drydock') {
    return (
      <svg viewBox="0 0 360 150" className={className} role="img" aria-label="Orrery Drydock Berth 07">
        <rect width="360" height="150" fill="#060c13" />
        {/* Star specks */}
        {[
          [24, 22],
          [78, 18],
          [148, 14],
          [282, 24],
          [332, 34],
          [42, 128],
          [310, 126],
        ].map(([sx, sy], i) => (
          <circle key={i} cx={sx} cy={sy} r="1.4" fill="#94a3b8" fillOpacity="0.6" />
        ))}
        {/* Drydock Gantry Ring & Mooring Arms */}
        <rect x="26" y="18" width="308" height="14" rx="3" fill="#0f1e2e" stroke="#22d3ee" strokeWidth="1.8" />
        <rect x="26" y="118" width="308" height="14" rx="3" fill="#0f1e2e" stroke="#22d3ee" strokeWidth="1.8" />
        <line x1="94" y1="32" x2="112" y2="54" stroke="#f59e0b" strokeWidth="3" />
        <line x1="256" y1="32" x2="236" y2="58" stroke="#f59e0b" strokeWidth="3" />
        <line x1="94" y1="118" x2="112" y2="96" stroke="#f59e0b" strokeWidth="3" />
        <line x1="256" y1="118" x2="236" y2="92" stroke="#f59e0b" strokeWidth="3" />
        {/* Moored O.S.V. Pathfinder silhouette */}
        <polygon points="104,58 202,52 266,75 202,98 104,92 94,75" fill="#0c1f30" stroke="#22d3ee" strokeWidth="2.4" />
        <circle cx="156" cy="75" r="11" fill="#07121c" stroke="#f59e0b" strokeWidth="1.8" />
        <circle cx="156" cy="75" r="4" fill="#22d3ee" className={reducedMotion ? '' : 'animate-pulse'} />
        {/* Beacon lights */}
        {[46, 126, 226, 312].map((bx) => (
          <React.Fragment key={bx}>
            <circle cx={bx} cy="25" r="2.6" fill="#f59e0b" />
            <circle cx={bx} cy="125" r="2.6" fill="#22d3ee" />
          </React.Fragment>
        ))}
        <text x="14" y="145" fill="#22d3ee" fontSize="8" fontFamily="monospace" fontWeight="700">
          ORRERY STELLAR CARTOGRAPHY // DRYDOCK BERTH 07
        </text>
      </svg>
    );
  }

  if (kind === 'pirate_ambush') {
    return (
      <svg viewBox="0 0 360 150" className={className} role="img" aria-label="Pirate Scout and Escort Formation">
        <rect width="360" height="150" fill="#12070a" />
        <line x1="0" y1="75" x2="360" y2="75" stroke="#ef4444" strokeOpacity="0.18" strokeDasharray="6 4" />
        {/* Pirate Scout (Upper) */}
        <g transform="translate(46, 8) scale(0.75)">
          <polygon points="36,55 112,32 232,38 244,55 232,72 112,78" fill="#281014" stroke="#ef4444" strokeWidth="2.6" />
          <polygon points="130,34 210,8 190,36" fill="#3a141a" stroke="#f97316" strokeWidth="2" />
          <polygon points="130,76 210,102 190,74" fill="#3a141a" stroke="#f97316" strokeWidth="2" />
          <circle cx="96" cy="55" r="6" fill="#f97316" />
        </g>
        {/* Pirate Escort (Lower) */}
        <g transform="translate(116, 62) scale(0.68)">
          <polygon points="44,55 118,36 226,42 238,55 226,68 118,74" fill="#240f12" stroke="#f97316" strokeWidth="2.5" />
          <polygon points="124,38 190,14 176,38" fill="#341418" stroke="#ef4444" strokeWidth="2" />
          <polygon points="124,72 190,96 176,72" fill="#341418" stroke="#ef4444" strokeWidth="2" />
          <circle cx="96" cy="55" r="5.5" fill="#ef4444" />
        </g>
        <text x="14" y="142" fill="#fca5a5" fontSize="8" fontFamily="monospace" fontWeight="800">
          HOSTILE CONTACT // PIRATE SCOUT + ESCORT FORMATION
        </text>
      </svg>
    );
  }

  if (kind === 'old_navy_relic') {
    return (
      <svg viewBox="0 0 360 150" className={className} role="img" aria-label="Old Navy Relic Site Vault Alpha">
        <rect width="360" height="150" fill="#070a14" />
        <circle cx="180" cy="72" r="54" fill="none" stroke="#a78bfa" strokeOpacity="0.4" strokeWidth="1.6" strokeDasharray="7 5" />
        <circle cx="180" cy="72" r="38" fill="#100d22" stroke="#22d3ee" strokeWidth="2" />
        {/* Hexagonal Old Navy Vault Monolith */}
        <polygon
          points="180,30 216,51 216,93 180,114 144,93 144,51"
          fill="#15102c"
          stroke="#a78bfa"
          strokeWidth="2.8"
        />
        <polygon
          points="180,46 202,59 202,85 180,98 158,85 158,59"
          fill="#081a28"
          stroke="#22d3ee"
          strokeWidth="2"
        />
        <circle cx="180" cy="72" r="8" fill="#fbbf24" className={reducedMotion ? '' : 'animate-pulse'} />
        {/* Drifting armor ribs */}
        <polygon points="62,48 110,36 100,66 56,74" fill="#121c2c" stroke="#60a5fa" strokeWidth="1.8" />
        <polygon points="250,42 304,54 294,84 246,72" fill="#121c2c" stroke="#60a5fa" strokeWidth="1.8" />
        <text x="14" y="143" fill="#c4b5fd" fontSize="8" fontFamily="monospace" fontWeight="800">
          OLD NAVY RELIC SITE // VAULT ALPHA [HEX ENCRYPTION ACTIVE]
        </text>
      </svg>
    );
  }

  // Scene 8: Collapsing Wormhole Vortex Cinematic SVG (respects reducedMotion!)
  return (
    <svg viewBox="0 0 360 170" className={className} role="img" aria-label="Collapsing Wormhole Vortex">
      <defs>
        <radialGradient id={`vortex-${uid}`} cx="50%" cy="50%" r="54%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="22%" stopColor="#22d3ee" stopOpacity="0.72" />
          <stop offset="56%" stopColor="#f97316" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#070c12" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="170" fill="#06090f" />
      <circle cx="180" cy="84" r="78" fill={`url(#vortex-${uid})`} />
      {[68, 52, 38, 24].map((r, idx) => (
        <ellipse
          key={r}
          cx="180"
          cy="84"
          rx={r * 1.35}
          ry={r * 0.85}
          fill="none"
          stroke={idx % 2 === 0 ? '#f97316' : '#22d3ee'}
          strokeWidth={2.4 - idx * 0.3}
          strokeDasharray={idx % 2 === 0 ? '14 6' : '8 5'}
          className={reducedMotion ? '' : 'animate-pulse'}
        />
      ))}
      {/* Shear fracture bolts */}
      <polyline points="26,30 88,52 124,68" fill="none" stroke="#ef4444" strokeWidth="2.2" />
      <polyline points="334,136 272,114 236,96" fill="none" stroke="#ef4444" strokeWidth="2.2" />
      <polyline points="312,26 254,54 222,68" fill="none" stroke="#fbbf24" strokeWidth="1.8" />
      {/* O.S.V. Pathfinder flinging clear of the throat */}
      <g transform="translate(232, 64) rotate(-14)">
        <polygon points="0,12 28,4 48,14 28,24 0,16" fill="#0b1824" stroke="#22d3ee" strokeWidth="2" />
        <line x1="-22" y1="14" x2="0" y2="14" stroke="#fbbf24" strokeWidth="3.5" />
      </g>
      <text x="14" y="160" fill="#fdba74" fontSize="8" fontFamily="monospace" fontWeight="800">
        APERTURE COLLAPSE // GRAVIMETRIC SHEAR CRITICAL [CARRIER LOST]
      </text>
    </svg>
  );
}
