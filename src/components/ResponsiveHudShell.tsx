import {
  Activity,
  Heart,
  Menu,
  Package,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {useRef, useState} from 'react';
import {ShardwingStanceBadgeSvg} from '../../game/canvasRenderer';
import {
  getEffectiveSupplyCost,
  getLivingCrew,
  getMaxCrewCapacity,
  isOvercapacity,
} from '../../game/crewSystem';
import {SYSTEM_TYPE_META, UPGRADE_DEFS} from '../../game/data';
import {
  canAutoFilterGhostEchoes,
  computeTriangulationZone,
  getGravimetricDetectionRange,
  RESEARCH_PROJECTS,
  SENSOR_TIER_INFO,
  SIGNAL_BAR_LABELS,
} from '../../game/exitSignal';
import {
  findAvailableDroneByRole,
  getMaxDroneBays,
  getMaxDroneHoldCapacity,
  getReactorBreakdown,
  isScoutDroneOutOnMission,
} from '../../game/reactorAndWeapons';
import {canTraverseEdge} from '../../game/sectorGen';
import {
  getEffectiveFuelCost,
  getHeavyHullStrainChance,
} from '../../game/simulation';
import {getMaxSupplies} from '../../game/stationMarket';
import {ShardwingStanceSwitcher} from '../../game/TerminalPanels';
import {ExpeditionState} from '../../game/types';
import {
  HUD_NARROW_VISIBLE_STATS,
  HUD_PRIORITY_ORDER,
  HudStatKey,
  InterfaceScale,
  LAYOUT_CONFIG,
  LayoutMode,
  PrimaryNavTab,
  SheetSnapState,
} from '../data/layoutConfig';
import {getShipStanceDef, ShipStanceId} from '../data/shipModes';
import {getShipBlueprint, getVesselDisplayName} from '../data/ships';
import {
  canFitWeaponInHardpoint,
  getEffectiveDroneHull,
  getEffectiveWeaponStats,
  HARDPOINT_SIZE_META,
} from '../data/weapons';
import {DroneArt, DroneHealthBar, PowerCostBadge} from './ShipAndDroneAssets';
import {WorldObjectArt} from './UnifiedArtLibrary';

// ============================================================================
// CRISP INLINE TERMINAL ICONS (STANDARD 16x16 SVG, ZERO EXTERNAL ICON RISK)
// ============================================================================

function FullscreenIcon({active}: {active: boolean}) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      {active ? (
        <>
          <polyline points="6 2 6 6 2 6" />
          <polyline points="10 2 10 6 14 6" />
          <polyline points="6 14 6 10 2 10" />
          <polyline points="10 14 10 10 14 10" />
        </>
      ) : (
        <>
          <polyline points="2 6 2 2 6 2" />
          <polyline points="14 6 14 2 10 2" />
          <polyline points="2 10 2 14 6 14" />
          <polyline points="14 10 14 14 10 14" />
        </>
      )}
    </svg>
  );
}

function FitMapIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" strokeDasharray="3 2" />
      <circle cx="5.5" cy="6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="10.5" cy="9.5" r="1.1" fill="currentColor" stroke="none" />
      <line x1="6.3" y1="6.6" x2="9.7" y2="8.9" />
    </svg>
  );
}

function NavTabSvg({tab}: {tab: PrimaryNavTab}) {
  switch (tab) {
    case 'map':
      return (
        <svg
          width="17"
          height="17"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6">
          <circle cx="4" cy="11" r="1.8" />
          <circle cx="8.5" cy="5" r="1.8" />
          <circle cx="12.5" cy="10.5" r="1.8" />
          <line x1="5.1" y1="9.5" x2="7.4" y2="6.5" />
          <line x1="9.6" y1="6.5" x2="11.4" y2="9.1" />
        </svg>
      );
    case 'crew':
      return (
        <svg
          width="17"
          height="17"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6">
          <circle cx="6" cy="5.5" r="2.2" />
          <path d="M2.2 13c.5-2.2 2-3.3 3.8-3.3s3.3 1.1 3.8 3.3" />
          <circle cx="11.5" cy="6.2" r="1.6" />
          <path d="M10.4 10c1.4.2 2.6 1.2 3.1 3" />
        </svg>
      );
    case 'ship':
      return <Shield size={17} />;
    case 'station':
      return (
        <svg
          width="17"
          height="17"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6">
          <polygon points="8,1.5 13.5,4.8 13.5,11.2 8,14.5 2.5,11.2 2.5,4.8" />
          <circle cx="8" cy="8" r="2" />
        </svg>
      );
    case 'cargo':
      return <Package size={17} />;
    case 'log':
      return <Activity size={17} />;
  }
}

// ============================================================================
// ATTENTION BADGE COMPUTATION FOR THE 5 NAV TABS
// ============================================================================

export interface TabAttentionState {
  crewAlert: boolean;
  crewCount: number;
  shipUpgradesReady: boolean;
  stationActive: boolean;
  stationPayrollAlert: boolean;
  unreadLogs: number;
}

export function computeTabAttention(
  exp: ExpeditionState,
  lastViewedLogCount: number,
  dockedAtStation: boolean,
): TabAttentionState {
  const living = getLivingCrew(exp);
  const overcap = isOvercapacity(exp);
  const troubledCrew = living.filter(
    (c) =>
      c.hp < c.maxHp * 0.65 || c.stress >= 65 || (c.loyalty ?? 70) < 35,
  ).length;

  const canBuySystemUpgrade = UPGRADE_DEFS.some((def) => {
    const lvl = exp.systems[def.key];
    if (lvl >= def.maxLevel) return false;
    const cost = def.baseCost + (lvl - 1) * def.costStep;
    return exp.resources.scrap >= cost;
  });

  const canBuyResearch = RESEARCH_PROJECTS.some(
    (p) =>
      !exp.exitSignal.unlockedResearch.includes(p.id) &&
      (exp.exitSignal.researchData >= p.dataCost ||
        exp.resources.scrap >= p.scrapCost),
  );

  const stationPayrollAlert = Boolean(
    dockedAtStation &&
      exp.stationPayroll &&
      (!exp.stationPayroll.settled ||
        exp.stationPayroll.raiseDemands.some((d) => !d.resolved)),
  );

  const totalLogs = exp.logs.length;
  const unreadLogs = Math.max(0, totalLogs - lastViewedLogCount);

  return {
    crewAlert: overcap || troubledCrew > 0,
    crewCount: troubledCrew + (overcap ? 1 : 0),
    shipUpgradesReady: canBuySystemUpgrade || canBuyResearch,
    stationActive: dockedAtStation,
    stationPayrollAlert,
    unreadLogs,
  };
}

// ============================================================================
// 1. SINGLE-ROW TOP HUD + OPTIONAL SUBTITLE STRIP
// ============================================================================

export function SingleRowTopHud({
  exp,
  layoutMode,
  viewportWidth,
  interfaceScale,
  accentColor,
  reduceAnimations,
  reduceEffects,
  isFullscreen,
  personalBestDepth,
  activeResourceDetail,
  moreResourcesOpen,
  onTapResource,
  onToggleMoreResources,
  onToggleFullscreen,
  onOpenMenu,
}: {
  exp: ExpeditionState;
  layoutMode: LayoutMode;
  viewportWidth: number;
  interfaceScale: InterfaceScale;
  accentColor: string;
  reduceAnimations: boolean;
  reduceEffects: boolean;
  isFullscreen: boolean;
  personalBestDepth: number;
  activeResourceDetail: HudStatKey | null;
  moreResourcesOpen: boolean;
  onTapResource: (key: HudStatKey) => void;
  onToggleMoreResources: () => void;
  onToggleFullscreen: () => void;
  onOpenMenu: () => void;
}) {
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const reactorBd = getReactorBreakdown(exp);
  const maxSupplies = getMaxSupplies(exp);
  const overcap = isOvercapacity(exp);
  const noPulse = reduceAnimations || reduceEffects;

  const isNarrow =
    viewportWidth < LAYOUT_CONFIG.breakpoints.narrowHudMaxWidth ||
    interfaceScale === 'compact';
  const showShortLabels = viewportWidth >= 600 && interfaceScale !== 'compact';
  const visibleStats = isNarrow ? HUD_NARROW_VISIBLE_STATS : HUD_PRIORITY_ORDER;

  const hullRatio = exp.resources.hull / Math.max(1, exp.resources.maxHull);
  const fuelVal = exp.resources.fuel;
  const supVal = exp.resources.supplies;

  const hasExtraOrdnance =
    exp.resources.maxMissiles > 0 ||
    exp.resources.maxCannonAmmo > 0 ||
    exp.shipId === 'nightshade' ||
    exp.shipId === 'halcyon' ||
    (exp.relicCargo?.length ?? 0) > 0 ||
    overcap;

  const showMoreChip = isNarrow || hasExtraOrdnance;
  const showSubtitle =
    layoutMode !== 'landscape-phone' &&
    viewportWidth >= 320 &&
    (layoutMode === 'desktop' || layoutMode === 'tablet' || layoutMode === 'portrait-phone');

  const renderStatChip = (key: HudStatKey) => {
    const isSelected = activeResourceDetail === key;
    if (key === 'hull') {
      const crit = hullRatio <= 0.25;
      const low = !crit && hullRatio <= 0.45;
      return (
        <button
          key={key}
          type="button"
          onClick={() => onTapResource('hull')}
          aria-label={`Hull ${exp.resources.hull} of ${exp.resources.maxHull}`}
          className={`min-h-[38px] px-1.5 sm:px-2 rounded border font-bold whitespace-nowrap flex items-center gap-1 shrink-0 transition-colors ${
            crit
              ? `bg-red-950/90 border-red-500 text-red-100 ${noPulse ? '' : 'animate-pulse'}`
              : low
                ? 'bg-amber-950/75 border-amber-500/80 text-amber-200'
                : isSelected
                  ? 'bg-cyan-950/80 border-cyan-400 text-cyan-100'
                  : 'bg-[#070c12] border-slate-700/90 text-slate-100 hover:border-cyan-400/70'
          }`}
          style={{fontSize: 'var(--text-sm)'}}>
          <Shield size={12} style={{color: accentColor}} className="shrink-0" />
          {showShortLabels && <span className="text-slate-400">HUL</span>}
          <span>
            {exp.resources.hull}/{exp.resources.maxHull}
          </span>
        </button>
      );
    }

    if (key === 'fuel') {
      const crit = fuelVal <= 1;
      const low = !crit && fuelVal <= 3;
      return (
        <button
          key={key}
          type="button"
          onClick={() => onTapResource('fuel')}
          aria-label={`Fuel ${fuelVal} of ${exp.resources.maxFuel}`}
          className={`min-h-[38px] px-1.5 sm:px-2 rounded border font-bold whitespace-nowrap flex items-center gap-1 shrink-0 transition-colors ${
            crit
              ? `bg-red-950/90 border-red-500 text-red-100 ${noPulse ? '' : 'animate-pulse'}`
              : low
                ? 'bg-amber-950/80 border-amber-400 text-amber-200'
                : isSelected
                  ? 'bg-amber-950/70 border-amber-400 text-amber-100'
                  : 'bg-[#070c12] border-slate-700/90 text-amber-200 hover:border-amber-400/70'
          }`}
          style={{fontSize: 'var(--text-sm)'}}>
          <Zap
            size={12}
            className={
              crit
                ? 'text-red-400 shrink-0'
                : 'text-amber-400 shrink-0'
            }
          />
          {showShortLabels && <span className="text-slate-400">FUL</span>}
          <span>{fuelVal}</span>
        </button>
      );
    }

    if (key === 'supplies') {
      const crit = supVal <= 1;
      const low = !crit && supVal <= 3;
      return (
        <button
          key={key}
          type="button"
          onClick={() => onTapResource('supplies')}
          aria-label={`Supplies ${supVal} of ${maxSupplies}`}
          className={`min-h-[38px] px-1.5 sm:px-2 rounded border font-bold whitespace-nowrap flex items-center gap-1 shrink-0 transition-colors ${
            crit
              ? `bg-red-950/90 border-red-500 text-red-100 ${noPulse ? '' : 'animate-pulse'}`
              : low
                ? 'bg-amber-950/80 border-amber-400 text-amber-200'
                : isSelected
                  ? 'bg-emerald-950/75 border-emerald-400 text-emerald-100'
                  : 'bg-[#070c12] border-slate-700/90 text-emerald-300 hover:border-emerald-400/70'
          }`}
          style={{fontSize: 'var(--text-sm)'}}>
          <Heart
            size={12}
            className={
              crit
                ? 'text-red-400 shrink-0'
                : low
                  ? 'text-amber-400 shrink-0'
                  : 'text-emerald-400 shrink-0'
            }
          />
          {showShortLabels && <span className="text-slate-400">SUP</span>}
          <span>{supVal}</span>
        </button>
      );
    }

    if (key === 'scrap') {
      return (
        <button
          key={key}
          type="button"
          onClick={() => onTapResource('scrap')}
          aria-label={`Scrap ${exp.resources.scrap}`}
          className={`min-h-[38px] px-1.5 sm:px-2 rounded border font-bold whitespace-nowrap flex items-center gap-1 shrink-0 transition-colors ${
            isSelected
              ? 'bg-amber-950/70 border-amber-400 text-amber-100'
              : 'bg-[#070c12] border-slate-700/90 text-slate-200 hover:border-amber-400/60'
          }`}
          style={{fontSize: 'var(--text-sm)'}}>
          <Package size={12} className="text-amber-300 shrink-0" />
          {showShortLabels && <span className="text-slate-400">SCR</span>}
          <span>{exp.resources.scrap}</span>
        </button>
      );
    }

    if (key === 'probes') {
      return (
        <button
          key={key}
          type="button"
          onClick={() => onTapResource('probes')}
          aria-label={`Probes ${exp.resources.probes}`}
          className={`min-h-[38px] px-1.5 sm:px-2 rounded border font-bold whitespace-nowrap flex items-center gap-1 shrink-0 transition-colors ${
            isSelected
              ? 'bg-cyan-950/80 border-cyan-400 text-cyan-100'
              : 'bg-[#070c12] border-slate-700/90 text-cyan-300 hover:border-cyan-400/60'
          }`}
          style={{fontSize: 'var(--text-sm)'}}>
          <Sparkles size={12} className="text-cyan-400 shrink-0" />
          {showShortLabels && <span className="text-slate-400">PRB</span>}
          <span>{exp.resources.probes}</span>
        </button>
      );
    }

    if (key === 'power') {
      return (
        <button
          key={key}
          type="button"
          onClick={() => onTapResource('power')}
          aria-label={`Power ${reactorBd.allocatedPower} of ${reactorBd.totalPower}`}
          className={`min-h-[38px] px-1.5 sm:px-2 rounded border font-bold whitespace-nowrap flex items-center gap-1 shrink-0 transition-colors ${
            reactorBd.antimatterDanger
              ? `bg-red-950 border-red-400 text-red-100 ${noPulse ? '' : 'animate-pulse'}`
              : isSelected
                ? 'bg-cyan-950/80 border-cyan-400 text-cyan-100'
                : 'bg-[#070c12] border-slate-700/90 text-cyan-200 hover:border-cyan-400/70'
          }`}
          style={{fontSize: 'var(--text-sm)'}}>
          <span className="text-cyan-400 font-black">⚡</span>
          <span>
            {reactorBd.allocatedPower}/{reactorBd.totalPower}
          </span>
        </button>
      );
    }

    // sector
    const sectorLabel =
      exp.gameMode === 'standard'
        ? `S${exp.sector}/3`
        : exp.gameMode === 'extended'
          ? `S${exp.sector}/6`
          : `S${exp.sector}`;
    return (
      <button
        key={key}
        type="button"
        onClick={() => onTapResource('sector')}
        aria-label={`Sector ${exp.sector}, Score ${exp.score}`}
        className={`min-h-[38px] px-1.5 sm:px-2 rounded border font-bold whitespace-nowrap flex items-center gap-1 shrink-0 transition-colors ${
          isSelected
            ? 'bg-cyan-950/80 border-cyan-400 text-cyan-100'
            : 'bg-[#070c12] border-slate-700/90 text-cyan-100 hover:border-cyan-400/60'
        }`}
        style={{fontSize: 'var(--text-sm)'}}>
        <span>{sectorLabel}</span>
        {exp.ironman && (
          <span className="px-1 rounded bg-amber-400 text-slate-950 text-[8px] font-black">
            IRN
          </span>
        )}
        {exp.voyageDifficulty && exp.voyageDifficulty !== 'medium' && (
          <span
            className={`px-1 rounded text-[8px] font-black ${
              exp.voyageDifficulty === 'easy'
                ? 'bg-emerald-400 text-slate-950'
                : exp.voyageDifficulty === 'hard'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-rose-400 text-slate-950'
            }`}>
            {exp.voyageDifficulty === 'easy'
              ? 'EZ'
              : exp.voyageDifficulty === 'hard'
                ? 'HRD'
                : 'ADV'}
          </span>
        )}
        {viewportWidth >= 700 && (
          <span className="text-amber-300 font-bold">· {exp.score}</span>
        )}
      </button>
    );
  };

  return (
    <div
      className="w-full max-w-full shrink-0 bg-[#0b131d] border-b z-30"
      style={{
        borderColor: `${accentColor}44`,
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}>
      {/* STRICT SINGLE-ROW TOP HUD */}
      <header className="w-full max-w-full overflow-x-hidden flex items-center justify-between gap-1.5 px-2 sm:px-3 py-1 min-h-[46px]">
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 overflow-x-auto touch-auto no-scrollbar">
          {visibleStats.map((k) => renderStatChip(k))}

          {showMoreChip && (
            <button
              type="button"
              onClick={onToggleMoreResources}
              aria-label="Show more ship resources"
              className={`min-h-[38px] px-2 rounded border font-bold whitespace-nowrap flex items-center gap-1 shrink-0 transition-colors ${
                moreResourcesOpen
                  ? 'bg-cyan-400 border-cyan-200 text-slate-950 font-black'
                  : overcap || reactorBd.antimatterDanger
                    ? 'bg-amber-950/80 border-amber-400 text-amber-200'
                    : 'bg-[#070c12] border-slate-700 text-slate-200 hover:border-cyan-400/70'
              }`}
              style={{fontSize: 'var(--text-sm)'}}>
              <span>+More</span>
              {(overcap || reactorBd.antimatterDanger) && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
              )}
            </button>
          )}
        </div>

        {/* Right Edge: >=44px Fullscreen Toggle + Menu Hamburger */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="min-w-[44px] min-h-[44px] rounded-lg border border-slate-700/90 bg-[#070c12] hover:border-cyan-400/70 text-slate-200 flex items-center justify-center transition-colors shrink-0">
            <FullscreenIcon active={isFullscreen} />
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open Game Menu"
            title="Game Menu"
            style={{borderColor: `${accentColor}77`}}
            className="min-w-[44px] min-h-[44px] px-2 sm:px-2.5 rounded-lg border bg-[#070c12] hover:bg-slate-900 text-slate-100 font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0">
            <Menu size={17} style={{color: accentColor}} />
            <span className="hidden sm:inline text-xs">Menu</span>
          </button>
        </div>
      </header>

      {/* SLIM 1-LINE SHIP & SECTOR SUBTITLE (HIDDEN ON LANDSCAPE PHONE) */}
      {showSubtitle && (
        <div className="w-full px-2.5 sm:px-3 py-0.5 bg-[#070c12]/90 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[10px] leading-tight">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="font-black truncate" style={{color: accentColor}}>
              {getVesselDisplayName(exp.shipId, exp.customShipName, exp.modularDesign)}
            </span>
            {exp.captainName && (
              <>
                <span className="text-slate-600 max-[460px]:hidden">·</span>
                <span className="text-cyan-200/90 font-semibold max-[460px]:hidden truncate">
                  Capt. {exp.captainName}
                </span>
              </>
            )}
            <span className="text-slate-600">·</span>
            <span className="text-slate-300 truncate">{exp.map.sectorName}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-slate-400">
            {exp.gameMode !== 'standard' && personalBestDepth > 0 && (
              <span className="text-violet-300 font-bold">
                PB S{personalBestDepth}
              </span>
            )}
            <span className="text-amber-300/90 font-semibold max-[380px]:hidden">
              {exp.seed}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. RESOURCE DETAIL & "+MORE" SHEET CONTENT
// ============================================================================

export function ResourceDetailContent({
  exp,
  statKey,
  showAllMore,
  onSelectStat,
  onJumpToShipTab,
}: {
  exp: ExpeditionState;
  statKey: HudStatKey | null;
  showAllMore: boolean;
  onSelectStat: (key: HudStatKey) => void;
  onJumpToShipTab: () => void;
}) {
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const reactorBd = getReactorBreakdown(exp);
  const maxSupplies = getMaxSupplies(exp);
  const strainPct = Math.round(getHeavyHullStrainChance(exp) * 100);
  const overcap = isOvercapacity(exp);
  const living = getLivingCrew(exp);
  const maxCrew = getMaxCrewCapacity(exp);
  const shardStance =
    exp.shipId === 'shardwing' ? getShipStanceDef(exp.activeStance) : null;

  if (showAllMore || !statKey) {
    return (
      <div className="flex flex-col gap-2.5 font-mono" style={{fontSize: 'var(--text-sm)'}}>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectStat('probes')}
            className="min-h-[48px] p-2 rounded-lg bg-[#070c12] border border-cyan-500/40 text-left flex items-center justify-between gap-1 hover:border-cyan-400">
            <span className="text-slate-300 font-bold">Probes</span>
            <span className="text-cyan-300 font-black">{exp.resources.probes}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectStat('power')}
            className="min-h-[48px] p-2 rounded-lg bg-[#070c12] border border-cyan-500/40 text-left flex items-center justify-between gap-1 hover:border-cyan-400">
            <span className="text-slate-300 font-bold">Reactor</span>
            <span className="text-cyan-200 font-black">
              {reactorBd.allocatedPower}/{reactorBd.totalPower}P
            </span>
          </button>

          {exp.resources.maxMissiles > 0 && (
            <div className="p-2 rounded-lg bg-[#070c12] border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400">Missiles</span>
              <span className="text-orange-300 font-black">
                {exp.resources.missiles}/{exp.resources.maxMissiles}
              </span>
            </div>
          )}

          {(exp.resources.maxTorpedoes > 0 || exp.resources.torpedoes > 0) && (
            <div className="p-2 rounded-lg bg-[#070c12] border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400">Torpedoes</span>
              <span className="text-rose-300 font-black">
                {exp.resources.torpedoes}/{exp.resources.maxTorpedoes}
              </span>
            </div>
          )}

          {((exp.resources.maxVoidBombs ?? 0) > 0 ||
            (exp.resources.voidBombs ?? 0) > 0) && (
            <div className="p-2 rounded-lg bg-[#070c12] border border-fuchsia-500/40 flex items-center justify-between">
              <span className="text-fuchsia-200">Void Bombs</span>
              <span className="text-fuchsia-300 font-black">
                {exp.resources.voidBombs ?? 0}/{exp.resources.maxVoidBombs ?? 5}
              </span>
            </div>
          )}

          {exp.resources.maxCannonAmmo > 0 && (
            <div className="p-2 rounded-lg bg-[#070c12] border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400">Cannon Ammo</span>
              <span className="text-amber-200 font-black">
                {exp.resources.cannonAmmo}/{exp.resources.maxCannonAmmo}
              </span>
            </div>
          )}

          <div className="p-2 rounded-lg bg-[#070c12] border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Drone Parts</span>
            <span className="text-teal-300 font-black">
              {exp.resources.droneParts}/{exp.resources.maxDroneParts}
            </span>
          </div>

          <div className="p-2 rounded-lg bg-[#070c12] border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Cargo Hold</span>
            <span className="text-amber-300 font-black">
              {(exp.relicCargo?.length ?? 0) + exp.weaponCargo.length} items
            </span>
          </div>

          <div className="p-2 rounded-lg bg-[#070c12] border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Research Data</span>
            <span className="text-cyan-300 font-black">
              {exp.exitSignal.researchData} DATA
            </span>
          </div>

          <div
            className={`p-2 rounded-lg border flex items-center justify-between ${
              overcap
                ? 'bg-red-950/70 border-amber-400 text-amber-200'
                : 'bg-[#070c12] border-slate-800 text-slate-300'
            }`}>
            <span>Crew Berths</span>
            <span className="font-black">
              {living.length}/{maxCrew}
              {overcap ? ' OVR!' : ''}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onJumpToShipTab}
          className="w-full min-h-[44px] rounded-lg border border-cyan-400/70 bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-100 font-bold">
          Open Ship Loadout &amp; Reactor Grid →
        </button>
      </div>
    );
  }

  // Detailed single-resource card
  const infoMap: Record<
    HudStatKey,
    {
      title: string;
      valueText: string;
      pct: number;
      accent: string;
      uses: string;
      restores: string;
      modifiers: string[];
      trend: string;
    }
  > = {
    hull: {
      title: 'Hull Integrity',
      valueText: `${exp.resources.hull} / ${exp.resources.maxHull}`,
      pct: (exp.resources.hull / Math.max(1, exp.resources.maxHull)) * 100,
      accent: ship.accentColor,
      uses: 'Absorbs combat impacts, wormhole hull stress, and failed hazard checks. Reaching 0 destroys the ship.',
      restores: 'Station Drydock repair, Field Weld (-12 Scrap for +8 Hull), or Repair/Mender Drones.',
      modifiers: [
        `Total Damage Taken: ${exp.cumulativeTotals?.damageTaken ?? 0}`,
        `Total Repaired: ${exp.cumulativeTotals?.hullRepaired ?? 0}`,
        ...(reactorBd.antimatterDanger
          ? ['CRITICAL: Antimatter Reactor breach risk below 15% Hull!']
          : []),
      ],
      trend:
        exp.resources.hull <= Math.ceil(exp.resources.maxHull * 0.3)
          ? 'Critical — repair soon'
          : 'Structural integrity stable',
    },
    fuel: {
      title: 'Wormhole Fuel',
      valueText: `${exp.resources.fuel} / ${exp.resources.maxFuel}`,
      pct: (exp.resources.fuel / Math.max(1, exp.resources.maxFuel)) * 100,
      accent: '#f59e0b',
      uses: 'Consumed on every wormhole jump (typically 1–3 Fuel depending on link length). 0 Fuel with no refuel strands the expedition.',
      restores: 'Station Market, Field Fabrication (-10 Scrap for +3 Fuel), derelicts, and sector transit (+4 Fuel).',
      modifiers: [
        ...(strainPct > 0
          ? [
              `Bulwark Heavy Hull Strain: ${strainPct}% chance for +1 extra Fuel per jump (Engines Lv.${exp.systems.propulsion}).`,
            ]
          : []),
        ...(shardStance?.id === 'vector'
          ? ['Vector Stance Active: -1 Fuel cost on wormhole jumps (min 1).']
          : []),
        `Total Fuel Spent: ${exp.cumulativeTotals?.fuelSpent ?? 0}`,
      ],
      trend:
        exp.resources.fuel <= 1
          ? 'CRITICAL: Stranding imminent!'
          : exp.resources.fuel <= 3
            ? 'Low reserve — refuel or fabricate soon'
            : 'Healthy jump reserve',
    },
    supplies: {
      title: 'Crew Supplies & Rations',
      valueText: `${exp.resources.supplies} / ${maxSupplies}`,
      pct: (exp.resources.supplies / Math.max(1, maxSupplies)) * 100,
      accent: '#10b981',
      uses: 'Consumed per jump, when logging Exit Signal triangulation readings (-1), and during Station training/shore leave.',
      restores: 'Survey Worlds (guaranteed +2–5 Supplies per planet), Station Markets, and sector transit.',
      modifiers: [
        ...(overcap
          ? ['OVERCAPACITY ACTIVE: +25% faster Supply burn & +6 crew stress per jump!']
          : ['Standard ration burn (Crew within berth capacity).']),
        `Effective Base Burn: ${getEffectiveSupplyCost(1, exp)} Sup/jump`,
      ],
      trend:
        exp.resources.supplies <= 1
          ? 'CRITICAL: Starvation & stress damage on next jump!'
          : exp.resources.supplies <= 3
            ? 'Low rations — visit a Survey World or Station'
            : 'Provisioning nominal',
    },
    scrap: {
      title: 'Salvaged Alloy Scrap',
      valueText: `${exp.resources.scrap} Scrap`,
      pct: Math.min(100, (exp.resources.scrap / 120) * 100),
      accent: '#fbbf24',
      uses: 'Currency for Station Market essentials, Weapons/Drones/Reactors, Ship Upgrades, Crew Payroll, and Field Fabrication.',
      restores: 'Combat salvage, Relic Site containers, Trade Goods/Artifacts sold at Stations, and anomaly events.',
      modifiers: [
        `Total Scrap Spent: ${exp.cumulativeTotals?.scrapSpent ?? 0}`,
        `Crew Docking Payroll: ${living.reduce((a, c) => a + (c.wage ?? 4), 0)}S/station`,
      ],
      trend: exp.resources.scrap >= 30 ? 'Ready for upgrades or market restock' : 'Conserve for payroll & fuel',
    },
    probes: {
      title: 'Telemetry Survey Probes',
      valueText: `${exp.resources.probes} Probes`,
      pct: Math.min(100, (exp.resources.probes / 10) * 100),
      accent: '#22d3ee',
      uses: 'Fired along unsurveyed wormholes to reveal target system type, hazards, stability, and remote Exit Signal readings.',
      restores: 'Station Markets, Field Fabrication (-8 Scrap for +1 Probe), and sector entry (+1 Probe).',
      modifiers: [
        ...(ship.modifiers.sensorHeadMissiles
          ? [`Vanguard Perk: Missiles (${exp.resources.missiles}) can also launch Sensor-Head deep scans.`]
          : []),
        ...(findAvailableDroneByRole(exp, 'scout')
          ? ['Scout Drone aboard: reusable remote reconnaissance without spending probes!']
          : []),
      ],
      trend: exp.resources.probes <= 1 ? 'Low probe stock' : 'Reconnaissance ready',
    },
    power: {
      title: 'Reactor Power Grid',
      valueText: `${reactorBd.allocatedPower} / ${reactorBd.totalPower} PWR (${reactorBd.availablePower} Free)`,
      pct: (reactorBd.allocatedPower / Math.max(1, reactorBd.totalPower)) * 100,
      accent: '#38bdf8',
      uses: 'Powers Weapons, Shields, Engines, Sensors, Cloak, Drone Bays, and Relic Hacking hardware.',
      restores: 'Reallocate freely outside combat (or free in combat with Power Relays). Upgrade Reactor at Stations.',
      modifiers: [
        `Base ${reactorBd.baseOutput} + Upg ${reactorBd.reactorLevel} + Core ${reactorBd.reactorTypeBonus}${reactorBd.engineerBonus > 0 ? ` + Engineer +${reactorBd.engineerBonus}` : ''}`,
        ...(reactorBd.antimatterDanger
          ? ['WARNING: Antimatter Core unstable under 15% Hull!']
          : []),
      ],
      trend:
        reactorBd.availablePower > 0
          ? `${reactorBd.availablePower} Reserve Power available`
          : 'Full reactor allocation',
    },
    sector: {
      title: `Sector ${exp.sector} Expedition Status`,
      valueText: `${exp.map.sectorName} · Score ${exp.score}`,
      pct: Math.min(100, (exp.stats.systemsExplored / Math.max(1, exp.map.nodes.length)) * 100),
      accent: '#22d3ee',
      uses: 'Locate and traverse the Exit Wormhole (Horizon Gate in Sector 3) to chart the sector.',
      restores: 'Charting systems (+75), mapping links (+40), hacking vaults, and clearing sectors raise score.',
      modifiers: [
        `Mode: ${exp.gameMode.toUpperCase()}${exp.ironman ? ' (IRONMAN +25%)' : ''}`,
        `Voyage Difficulty: ${
          exp.voyageDifficulty
            ? exp.voyageDifficulty.charAt(0).toUpperCase() + exp.voyageDifficulty.slice(1)
            : 'Medium'
        }`,
        `Charted: ${exp.stats.systemsExplored} systems · ${exp.stats.wormholesMapped} links`,
        `Seed: ${exp.seed}`,
      ],
      trend: exp.exitSignal.exitLocated
        ? 'Horizon Exit Signal LOCKED!'
        : `Exit Signal: ${SIGNAL_BAR_LABELS[exp.exitSignal.currentReading?.bars ?? 0]}`,
    },
  };

  const detail = infoMap[statKey];
  return (
    <div className="flex flex-col gap-2.5 font-mono" style={{fontSize: 'var(--text-sm)'}}>
      <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-black text-slate-100" style={{fontSize: 'var(--text-md)'}}>
            {detail.title}
          </span>
          <span className="font-black shrink-0" style={{color: detail.accent}}>
            {detail.valueText}
          </span>
        </div>
        <div className="h-2 bg-slate-900 rounded overflow-hidden">
          <div
            className="h-full transition-all"
            style={{
              width: `${Math.max(4, Math.min(100, Math.round(detail.pct)))}%`,
              backgroundColor: detail.accent,
            }}
          />
        </div>
        <div className="text-[11px] font-bold" style={{color: detail.accent}}>
          Status: {detail.trend}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-1.5 text-[11px]">
        <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2">
          <div className="text-[9px] uppercase font-black text-slate-400 mb-0.5">
            WHAT USES IT
          </div>
          <div className="text-slate-200 leading-snug">{detail.uses}</div>
        </div>
        <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2">
          <div className="text-[9px] uppercase font-black text-emerald-400 mb-0.5">
            HOW TO RESTORE
          </div>
          <div className="text-slate-200 leading-snug">{detail.restores}</div>
        </div>
        {detail.modifiers.length > 0 && (
          <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2">
            <div className="text-[9px] uppercase font-black text-amber-300 mb-0.5">
              ACTIVE SHIP MODIFIERS &amp; TELEMETRY
            </div>
            <ul className="flex flex-col gap-1 text-slate-200">
              {detail.modifiers.map((m, i) => (
                <li key={i} className="leading-snug">
                  • {m}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {statKey === 'power' && (
        <button
          type="button"
          onClick={onJumpToShipTab}
          className="w-full min-h-[44px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs">
          MANAGE REACTOR POWER GRID →
        </button>
      )}
    </div>
  );
}

// ============================================================================
// 3. COLLAPSIBLE MAP STATUS CHIPS (EXIT SIGNAL + SHIP SYSTEM + CONTEXTUAL ACTION)
// ============================================================================

export function CollapsibleMapStatusChips({
  exp,
  sweeping,
  isWarping,
  accentColor,
  exitSignalOpen,
  shipSystemOpen,
  dockedAtStation,
  stationPayrollAlert,
  canSurveyCurrentPlanet,
  atDiscoveredRelicSite,
  lockedRelicContainersHere,
  reduceAnimations,
  reduceEffects,
  onToggleExitSignal,
  onToggleShipSystem,
  onOpenStationServices,
  onSurveyCurrentPlanet,
  onOpenRelicSite,
}: {
  exp: ExpeditionState;
  sweeping: boolean;
  isWarping: boolean;
  accentColor: string;
  exitSignalOpen: boolean;
  shipSystemOpen: boolean;
  dockedAtStation: boolean;
  stationPayrollAlert: boolean;
  canSurveyCurrentPlanet: boolean;
  atDiscoveredRelicSite: boolean;
  lockedRelicContainersHere: number;
  reduceAnimations: boolean;
  reduceEffects: boolean;
  onToggleExitSignal: () => void;
  onToggleShipSystem: () => void;
  onOpenStationServices: () => void;
  onSurveyCurrentPlanet: () => void;
  onOpenRelicSite: () => void;
}) {
  const es = exp.exitSignal;
  const reading = es.currentReading;
  const bars = reading?.bars ?? 0;
  const trend = reading?.trend ?? 'none';
  const uncertain = Boolean(reading?.uncertain);
  const noPulse = reduceAnimations || reduceEffects;

  const shortStatus = es.exitLocated
    ? 'Locked'
    : bars >= 5
      ? 'Locked'
      : bars === 4
        ? 'Close'
        : bars === 3
          ? 'Strong'
          : bars === 2
            ? 'Warm'
            : bars === 1
              ? 'Faint'
              : 'No sig';

  const trendGlyph =
    trend === 'up' ? '▲' : trend === 'down' ? '▼' : trend === 'same' ? '►' : '';
  const trendCls =
    trend === 'up'
      ? 'text-emerald-300'
      : trend === 'down'
        ? 'text-amber-400'
        : 'text-slate-400';

  const barColors = ['#38bdf8', '#22d3ee', '#2dd4bf', '#facc15', '#f97316'];

  // Build Ship System Chip label per vessel
  const shardStance =
    exp.shipId === 'shardwing' ? getShipStanceDef(exp.activeStance) : null;
  const maxDroneBays = getMaxDroneBays(exp);
  const droneHoldCount = exp.droneSystems?.droneHold?.length ?? 0;
  const shipChipLabel = shardStance
    ? shardStance.shortName
    : exp.shipId === 'halcyon' || maxDroneBays > 0
      ? `DRONES ${droneHoldCount}/${maxDroneBays}B`
      : exp.shipId === 'wraith' || exp.shipId === 'nightshade'
        ? `CLOAK ${(exp.powerAllocation?.cloak ?? 0) >= 2 ? 'RDY' : 'OFF'}`
        : exp.shipId === 'tessera'
          ? exp.tesseraTransitCloakActive
            ? 'CLOAK ON'
            : 'MODULAR'
          : exp.shipId === 'vanguard'
            ? `MSL ${exp.resources.missiles}`
            : exp.shipId === 'bulwark'
              ? `AMMO ${exp.resources.cannonAmmo}`
              : exp.shipId === 'specter'
                ? 'EWAR'
                : 'RAIL';

  const shipChipAccent = shardStance ? shardStance.accentColor : accentColor;

  return (
    <div className="pointer-events-none absolute top-2 left-2 right-2 z-20 flex flex-wrap items-center gap-1.5">
      {/* Collapsed Exit Signal Chip */}
      <button
        type="button"
        onClick={onToggleExitSignal}
        aria-expanded={exitSignalOpen}
        className={`pointer-events-auto min-h-[44px] px-2.5 py-1 rounded-lg border bg-[#070c12]/92 flex items-center gap-1.5 transition-colors ${
          exitSignalOpen
            ? 'border-cyan-400 bg-[#0d1d2d]'
            : es.exitLocated
              ? 'border-amber-400/80'
              : 'border-slate-700/90 hover:border-cyan-400/70'
        }`}>
        <div className="flex items-end gap-[2px] h-3.5">
          {[1, 2, 3, 4, 5].map((idx) => {
            const lit = !sweeping && bars >= idx;
            return (
              <span
                key={idx}
                className="w-[4px] rounded-[1px]"
                style={{
                  height: `${4 + idx * 1.6}px`,
                  backgroundColor: lit ? barColors[idx - 1] : '#1e293b',
                }}
              />
            );
          })}
        </div>
        {trendGlyph && (
          <span className={`text-[11px] font-black leading-none ${trendCls}`}>
            {trendGlyph}
          </span>
        )}
        <span
          className={`text-[11px] font-bold whitespace-nowrap ${
            es.exitLocated || bars >= 4 ? 'text-amber-300' : 'text-cyan-100'
          }`}>
          {shortStatus}
        </span>
        {uncertain && (
          <span
            className={`text-[10px] font-black text-amber-300 ${
              noPulse ? '' : 'animate-pulse'
            }`}>
            ?
          </span>
        )}
        {es.signalHistoryOverlayOn && (
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title="Signal History ON" />
        )}
      </button>

      {/* Collapsed Ship System Chip (Stances / Drones / Cloak / Modular) */}
      <button
        type="button"
        onClick={onToggleShipSystem}
        aria-expanded={shipSystemOpen}
        style={{
          borderColor: shipSystemOpen ? shipChipAccent : `${shipChipAccent}77`,
        }}
        className={`pointer-events-auto min-h-[44px] px-2.5 py-1 rounded-lg border bg-[#070c12]/92 hover:bg-[#0e1a27] flex items-center gap-1.5 transition-colors`}>
        {shardStance && (
          <ShardwingStanceBadgeSvg
            stance={shardStance.id}
            className="w-6 h-4 shrink-0"
          />
        )}
        <span
          className="text-[11px] font-black tracking-wide whitespace-nowrap"
          style={{color: shipChipAccent}}>
          {shipChipLabel}
        </span>
        <span className="text-[9px] text-slate-400">
          {shipSystemOpen ? '▲' : '▼'}
        </span>
      </button>

      {/* Contextual Landmark Action Chips (Only when relevant at current node) */}
      {dockedAtStation && (
        <button
          type="button"
          disabled={isWarping}
          onClick={onOpenStationServices}
          className="pointer-events-auto min-h-[44px] px-2.5 py-1 rounded-lg border border-sky-400 bg-sky-950/85 hover:bg-sky-900/85 text-sky-100 font-black text-[11px] flex items-center gap-1.5">
          <span>⬡ Station</span>
          {stationPayrollAlert && (
            <span className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-black">
              PAY
            </span>
          )}
        </button>
      )}

      {canSurveyCurrentPlanet && (
        <button
          type="button"
          disabled={isWarping}
          onClick={onSurveyCurrentPlanet}
          className="pointer-events-auto min-h-[44px] px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[11px] flex items-center gap-1">
          <span>◉ Survey +2–5S</span>
        </button>
      )}

      {atDiscoveredRelicSite && (
        <button
          type="button"
          disabled={isWarping}
          onClick={onOpenRelicSite}
          className="pointer-events-auto min-h-[44px] px-2.5 py-1 rounded-lg border border-amber-400 bg-amber-950/80 hover:bg-amber-900/80 text-amber-200 font-black text-[11px] flex items-center gap-1">
          <span>◆ Relic ({lockedRelicContainersHere})</span>
        </button>
      )}
    </div>
  );
}

// ============================================================================
// 4. EXPANDED EXIT SIGNAL & SHIP SYSTEM SHEET PANELS
// ============================================================================

export function ExitSignalExpandedContent({
  exp,
  sweeping,
  isWarping,
  onLogReading,
  onToggleHistory,
  onTogglePingMute,
}: {
  exp: ExpeditionState;
  sweeping: boolean;
  isWarping: boolean;
  onLogReading: () => void;
  onToggleHistory: () => void;
  onTogglePingMute: () => void;
}) {
  const es = exp.exitSignal;
  const reading = es.currentReading;
  const bars = reading?.bars ?? 0;
  const label = SIGNAL_BAR_LABELS[bars] ?? SIGNAL_BAR_LABELS[0];
  const zone = computeTriangulationZone(exp);
  const detRange = getGravimetricDetectionRange(exp);
  const sensorTier =
    SENSOR_TIER_INFO[Math.max(1, Math.min(5, exp.systems.sensors))] ??
    SENSOR_TIER_INFO[1];
  const alreadyLogged = es.triangulationReadings.some(
    (r) => r.nodeId === exp.currentNodeId,
  );
  const canLog =
    !isWarping &&
    !alreadyLogged &&
    exp.resources.supplies >= 1 &&
    !exp.activeEvent &&
    !exp.activeEncounter;
  const barColors = ['#38bdf8', '#22d3ee', '#2dd4bf', '#facc15', '#f97316'];

  return (
    <div className="flex flex-col gap-2.5 font-mono" style={{fontSize: 'var(--text-sm)'}}>
      <div className="bg-[#070c12] border border-slate-800 rounded-lg p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-end gap-1 h-5">
            {[1, 2, 3, 4, 5].map((idx) => {
              const lit = !sweeping && bars >= idx;
              return (
                <span
                  key={idx}
                  className="w-2 rounded-[1px]"
                  style={{
                    height: `${6 + idx * 2.5}px`,
                    backgroundColor: lit ? barColors[idx - 1] : '#1e293b',
                  }}
                />
              );
            })}
          </div>
          <span className="font-black text-amber-300">
            {reading?.estimatedRangeText ??
              es.eventJumpHintText ??
              `${bars}/5 Bars`}
          </span>
        </div>

        <div className="text-slate-100 font-bold">
          {sweeping ? 'Sweeping gravimetric band...' : label}
        </div>

        {reading?.uncertain && (
          <div className="px-2 py-1 rounded bg-amber-950/60 border border-amber-500/60 text-amber-200 text-[11px]">
            ? Uncertain reading: {reading.uncertaintyReason ?? 'Interference detected'}
          </div>
        )}
      </div>

      {/* Triangulation & Sensor Tier */}
      <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-cyan-300">
            Sensors Lv.{exp.systems.sensors}: {sensorTier.name}
          </span>
          <span className="text-amber-300 font-bold">Range {detRange}j</span>
        </div>
        <div className="text-[11px] text-slate-300 leading-snug">
          {sensorTier.summary}
          {canAutoFilterGhostEchoes(exp) ? ' · Ghost Filter Active.' : ''}
        </div>
        <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800 mt-1 flex items-center justify-between">
          <span>
            Triangulation: {es.triangulationReadings.length} logged
            {zone ? ` (${zone.spreadLabel})` : ' (3 needed for zone)'}
          </span>
          {zone && (
            <span className="text-cyan-300 font-bold">
              {zone.candidateNodeIds.length} cand.
            </span>
          )}
        </div>
      </div>

      {/* Controls: Primary Log Reading + Secondary History & Ping Mute */}
      <button
        type="button"
        disabled={!canLog}
        onClick={onLogReading}
        className="w-full min-h-[46px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs disabled:opacity-45 disabled:bg-slate-800 disabled:text-slate-400">
        {alreadyLogged
          ? `✓ READING LOGGED HERE (${es.triangulationReadings.length})`
          : exp.resources.supplies < 1
            ? 'NEED 1 SUPPLY TO LOG READING'
            : `LOG TRIANGULATION READING (-1 SUPPLY)`}
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onToggleHistory}
          className={`min-h-[44px] px-3 rounded-lg border font-bold text-xs transition-colors ${
            es.signalHistoryOverlayOn
              ? 'bg-amber-400 border-amber-200 text-slate-950 font-black'
              : 'bg-[#070c12] border-slate-700 text-slate-200 hover:border-cyan-400'
          }`}>
          Heat Trail: {es.signalHistoryOverlayOn ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          onClick={onTogglePingMute}
          className={`min-h-[44px] px-3 rounded-lg border font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
            es.pingMuted
              ? 'bg-[#070c12] border-slate-700 text-slate-400'
              : 'bg-cyan-950/60 border-cyan-500/60 text-cyan-200'
          }`}>
          {es.pingMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          <span>Sonar: {es.pingMuted ? 'Muted' : 'On'}</span>
        </button>
      </div>
    </div>
  );
}

export function ShipSystemExpandedContent({
  exp,
  isWarping,
  onSwitchStance,
  onTesseraNetworkPulse,
  onToggleTesseraCloak,
  onLaunchDroneOutOfCombat,
  onRecallDroneOutOfCombat,
  onJumpToShipTab,
}: {
  exp: ExpeditionState;
  isWarping: boolean;
  onSwitchStance: (stance: ShipStanceId) => void;
  onTesseraNetworkPulse: () => void;
  onToggleTesseraCloak: () => void;
  onLaunchDroneOutOfCombat?: (instanceId: string) => void;
  onRecallDroneOutOfCombat?: (instanceId: string) => void;
  onJumpToShipTab: () => void;
}) {
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const maxDroneBays = getMaxDroneBays(exp);
  const droneHold = exp.droneSystems?.droneHold ?? [];
  const isTesseraOracle =
    exp.shipId === 'tessera' && exp.modularDesign?.specialization === 'oracle';
  const isTesseraTempest =
    exp.shipId === 'tessera' && exp.modularDesign?.specialization === 'tempest';

  return (
    <div className="flex flex-col gap-2.5 font-mono" style={{fontSize: 'var(--text-sm)'}}>
      {exp.shipId === 'shardwing' && (
        <ShardwingStanceSwitcher
          activeStance={exp.activeStance}
          inCombat={false}
          disabled={isWarping}
          onSelectStance={onSwitchStance}
        />
      )}

      {isTesseraOracle && (
        <button
          type="button"
          disabled={isWarping || exp.tesseraNetworkPulseUsed || exp.exitSignal.exitLocated}
          onClick={onTesseraNetworkPulse}
          className="w-full min-h-[46px] px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs disabled:opacity-45 disabled:bg-slate-800 disabled:text-slate-400">
          {exp.tesseraNetworkPulseUsed
            ? '✓ ORACLE PULSE USED (1/SECTOR)'
            : '⚡ ORACLE NETWORK PULSE: REVEAL EXACT EXIT'}
        </button>
      )}

      {isTesseraTempest && (
        <button
          type="button"
          disabled={isWarping}
          onClick={onToggleTesseraCloak}
          className={`w-full min-h-[46px] px-3 rounded-lg border font-black text-xs ${
            exp.tesseraTransitCloakActive
              ? 'bg-violet-400 border-violet-200 text-slate-950'
              : 'bg-violet-950/60 border-violet-400/70 text-violet-100'
          }`}>
          {exp.tesseraTransitCloakActive
            ? '★ TRANSIT PHASE CLOAK ARMED (BYPASS NEXT EVENT)'
            : '◎ ARM PHASE CLOAK FOR NEXT JUMP'}
        </button>
      )}

      {(exp.shipId === 'wraith' || exp.shipId === 'nightshade') && (
        <div className="bg-[#070c12] border border-violet-500/50 rounded-lg p-2.5 flex flex-col gap-1">
          <div className="font-black text-violet-300">
            {exp.shipId === 'nightshade' ? 'IMPROVED CLOAK & DECLOAK STRIKE' : 'PHASE CLOAK GENERATOR'}
          </div>
          <div className="text-[11px] text-slate-300 leading-snug">
            Cloak Power: {(exp.powerAllocation?.cloak ?? 0)}/2 PWR.{' '}
            {(exp.powerAllocation?.cloak ?? 0) >= 2
              ? 'Ready for combat cloak & 100% safe retreat!'
              : 'Allocate 2 Power to Cloak in Ship Loadout before combat.'}
          </div>
        </div>
      )}

      {(maxDroneBays > 0 || droneHold.length > 0) && (() => {
        const deployedIds = exp.droneSystems?.deployedOutOfCombatIds ?? [];
        const bdNow = getReactorBreakdown(exp);
        return (
          <div className="bg-[#070c12] border border-teal-500/45 rounded-lg p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between font-black text-teal-300 gap-1 flex-wrap">
              <span>
                DRONE BAYS ({deployedIds.length}/{maxDroneBays} STANDBY)
              </span>
              <span className="text-amber-300">
                {exp.resources.droneParts} PARTS · {bdNow.availablePower} FREE PWR
              </span>
            </div>
            <div className="text-[9px] text-slate-400">
              Launch/recall on standby freely outside combat — zero hostile alert.
            </div>
            <div className="flex flex-col gap-1.5">
              {droneHold.map((d) => {
                const st = getEffectiveWeaponStats(d);
                const isDeployed = deployedIds.includes(d.instanceId);
                const onScout = isScoutDroneOutOnMission(exp, d.instanceId);
                const needsPart = st.def.ammoCost > 0;
                const canLaunch =
                  maxDroneBays > 0 &&
                  !isDeployed &&
                  !onScout &&
                  deployedIds.length < maxDroneBays &&
                  bdNow.availablePower >= st.powerCost &&
                  (!needsPart || exp.resources.droneParts >= 1);
                return (
                  <div
                    key={d.instanceId}
                    className={`px-2 py-1.5 rounded border flex items-center justify-between gap-2 ${
                      isDeployed
                        ? 'bg-teal-950/40 border-teal-400/75'
                        : 'bg-[#0b131d] border-slate-700'
                    }`}>
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-[10px] font-black truncate"
                        style={{color: st.def.droneAccentColor ?? '#2dd4bf'}}>
                        {st.def.shortName} {st.tierLabel} ({st.powerCost}P)
                      </div>
                      <div className="text-[9px] font-bold text-slate-400">
                        {isDeployed
                          ? 'READY (STANDBY)'
                          : onScout
                            ? 'OUT ON RECON'
                            : 'DOCKED'}
                      </div>
                    </div>
                    {maxDroneBays > 0 && !onScout && (
                      isDeployed && onRecallDroneOutOfCombat ? (
                        <button
                          type="button"
                          onClick={() => onRecallDroneOutOfCombat(d.instanceId)}
                          className="min-h-[44px] px-2.5 rounded border border-amber-400 bg-amber-950/75 hover:bg-amber-900 text-amber-200 font-black text-[10px] shrink-0">
                          RECALL
                        </button>
                      ) : !isDeployed && onLaunchDroneOutOfCombat ? (
                        <button
                          type="button"
                          disabled={!canLaunch}
                          onClick={() => onLaunchDroneOutOfCombat(d.instanceId)}
                          className="min-h-[44px] px-2.5 rounded bg-teal-400 hover:bg-teal-300 text-slate-950 font-black text-[10px] shrink-0 disabled:opacity-40 disabled:bg-slate-700 disabled:text-slate-300">
                          LAUNCH
                        </button>
                      ) : null
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 text-[11px] flex flex-col gap-1">
        <div className="font-black" style={{color: ship.accentColor}}>
          {getVesselDisplayName(exp.shipId, exp.customShipName, exp.modularDesign)} ·{' '}
          {ship.role}
        </div>
        <div className="text-slate-300">
          <strong className="text-emerald-300">Perk:</strong>{' '}
          {ship.explorationPerkName} — {ship.explorationPerkSummary}
        </div>
      </div>

      <button
        type="button"
        onClick={onJumpToShipTab}
        className="w-full min-h-[44px] rounded-lg border border-cyan-500/60 bg-[#070c12] hover:bg-cyan-950/60 text-cyan-200 font-bold text-xs">
        Open Full Ship Systems &amp; Loadout →
      </button>
    </div>
  );
}

// ============================================================================
// 5. SELECTED SYSTEM JUMP CARD (COMPACT PORTRAIT DOCKED ABOVE NAV / SIDE PANEL)
// ============================================================================

export function SelectedSystemJumpCard({
  exp,
  isWarping,
  accentColor,
  compact = true,
  onLaunchProbe,
  onLaunchSensorMissile,
  onLaunchScoutDrone,
  onEngageJump,
  onOpenNodeDetails,
  onOpenStationServices,
  onSurveyPlanet,
  onOpenRelicSite,
  onReenterShipyard,
  onDismiss,
}: {
  exp: ExpeditionState;
  isWarping: boolean;
  accentColor: string;
  compact?: boolean;
  onLaunchProbe: (edgeId: string) => void;
  onLaunchSensorMissile: (edgeId: string) => void;
  onLaunchScoutDrone: (edgeId: string, scoutInstanceId: string) => void;
  onEngageJump: (edgeId: string, targetNodeId: string) => void;
  onOpenNodeDetails: () => void;
  onOpenStationServices: () => void;
  onSurveyPlanet: (nodeId: string) => void;
  onOpenRelicSite: (nodeId: string) => void;
  onReenterShipyard: () => void;
  onDismiss?: () => void;
}) {
  const node = exp.map.nodes.find((n) => n.id === exp.selectedNodeId);
  if (!node) return null;

  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const isCurrent = node.id === exp.currentNodeId;
  const isRumored = node.visibility === 'rumored';
  const typeMeta = SYSTEM_TYPE_META[node.type];
  const connectingEdge = !isCurrent
    ? exp.map.edges.find(
        (e) =>
          (e.from === exp.currentNodeId && e.to === node.id) ||
          (e.to === exp.currentNodeId && e.from === node.id),
      ) ?? null
    : null;

  const trav = connectingEdge
    ? canTraverseEdge(connectingEdge, exp.currentNodeId)
    : {allowed: false, targetNodeId: null, reason: 'Not Connected'};

  const fuelCost = connectingEdge
    ? getEffectiveFuelCost(connectingEdge.fuelCost, exp, connectingEdge, true)
    : 0;
  const supplyCost = connectingEdge
    ? getEffectiveSupplyCost(connectingEdge.supplyCost, exp)
    : 0;
  const strainPct = Math.round(getHeavyHullStrainChance(exp) * 100);
  const hasEnoughFuel = exp.resources.fuel >= fuelCost;
  const canJump = Boolean(
    !isWarping && connectingEdge && trav.allowed && hasEnoughFuel,
  );

  // Explicit reason directly inside Jump button when blocked
  let jumpBtnText = `JUMP · ${fuelCost}F ${supplyCost}S`;
  if (!connectingEdge) {
    jumpBtnText = 'NOT CONNECTED';
  } else if (connectingEdge.collapsed) {
    jumpBtnText = 'COLLAPSED';
  } else if (!trav.allowed) {
    jumpBtnText = 'ONE-WAY BLOCKED';
  } else if (!hasEnoughFuel) {
    jumpBtnText = `NEED ${fuelCost} FUEL`;
  } else if (isWarping) {
    jumpBtnText = 'WARPING...';
  }

  const canSensorMissile = Boolean(
    ship.modifiers.sensorHeadMissiles &&
      connectingEdge &&
      !connectingEdge.collapsed &&
      !connectingEdge.surveyed &&
      exp.resources.missiles > 0,
  );
  const availableScout = findAvailableDroneByRole(exp, 'scout');
  const canScout = Boolean(
    availableScout &&
      connectingEdge &&
      !connectingEdge.collapsed &&
      (!connectingEdge.surveyed || node.visibility !== 'visited'),
  );
  const canProbe = Boolean(
    connectingEdge &&
      !connectingEdge.collapsed &&
      !connectingEdge.surveyed &&
      exp.resources.probes > 0,
  );

  const displayName =
    isRumored && !node.isExit ? `Unknown ${node.code}` : node.name;

  return (
    <div
      className="w-full bg-[#0b131d]/96 border-t sm:border border-slate-700/90 sm:rounded-xl px-2.5 py-2 flex flex-col gap-1.5 font-mono"
      style={{borderColor: `${accentColor}66`}}>
      {/* Row 1: Truncated System Name + Type Badge + Stability/Hazard Badges + Info/Close */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenNodeDetails}
          title={`${displayName} — tap for full details & notes`}
          className="min-w-0 flex-1 text-left flex items-center gap-1.5">
          {!isRumored &&
            (node.type === 'station' ||
              node.type === 'shipyard' ||
              node.type === 'derelict' ||
              node.isExit ||
              node.relicSite?.discovered) && (
              <WorldObjectArt
                objectId={
                  node.isExit
                    ? 'horizon_gate'
                    : node.type === 'station'
                      ? node.stationType ?? 'trade_hub'
                      : node.type === 'shipyard'
                        ? 'old_navy_shipyard'
                        : node.relicSite?.discovered
                          ? `relic_${node.relicSite.siteType}`
                          : 'derelict_hulk'
                }
                className="w-7 h-7 shrink-0"
              />
            )}
          <span
            className="px-1.5 py-0.5 rounded border text-[10px] font-black shrink-0"
            style={{
              color: isRumored ? '#94a3b8' : typeMeta.color,
              borderColor: isRumored ? '#334155' : `${typeMeta.color}66`,
              backgroundColor: '#070c12',
            }}>
            {isRumored ? '?' : typeMeta.symbol}{' '}
            <span className="max-[370px]:hidden">
              {isRumored ? 'Unknown' : typeMeta.label.split(' ')[0]}
            </span>
          </span>
          <span
            className="font-black text-slate-100 truncate"
            style={{fontSize: 'var(--text-md)'}}>
            {displayName}
          </span>
          {isCurrent && (
            <span className="px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/50 text-cyan-200 text-[9px] font-black shrink-0">
              HERE
            </span>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {connectingEdge && (
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                connectingEdge.collapsed
                  ? 'bg-red-950/80 border-red-500/60 text-red-200'
                  : !connectingEdge.surveyed
                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                    : connectingEdge.stability === 'collapsing' ||
                        connectingEdge.hazard !== 'none'
                      ? 'bg-red-950/80 border-red-500/60 text-red-200'
                      : connectingEdge.stability === 'decaying'
                        ? 'bg-amber-950/80 border-amber-400/70 text-amber-200'
                        : 'bg-cyan-950/70 border-cyan-500/50 text-cyan-200'
              }`}>
              {connectingEdge.collapsed
                ? 'Dead'
                : !connectingEdge.surveyed
                  ? 'Unprobed'
                  : `${connectingEdge.stability}${connectingEdge.directed ? ' →' : ''}`}
            </span>
          )}
          <button
            type="button"
            onClick={onOpenNodeDetails}
            aria-label="System details and annotations"
            className="min-w-[36px] min-h-[36px] px-2 rounded border border-slate-700 bg-[#070c12] hover:border-cyan-400 text-cyan-200 text-[10px] font-bold">
            INFO
          </button>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close system card"
              className="min-w-[36px] min-h-[36px] rounded border border-slate-700 bg-[#070c12] text-slate-400 hover:text-white flex items-center justify-center">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Optional compact hazard/cost note */}
      {connectingEdge && (connectingEdge.hazard !== 'none' || strainPct > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-amber-200 leading-tight">
          {connectingEdge.surveyed && connectingEdge.hazard !== 'none' && (
            <span className="px-1.5 py-0.5 rounded bg-red-950/70 border border-red-500/50 text-red-200 font-bold">
              Hazard: {connectingEdge.hazard.replace('_', ' ')}
            </span>
          )}
          {strainPct > 0 && (
            <span className="text-amber-300">
              Hull strain: {strainPct}% chance +1F
            </span>
          )}
        </div>
      )}

      {/* Row 2: Action Buttons (Secondary Outlined + Largest Solid Primary CTA) */}
      {!isCurrent ? (
        <div className="flex items-center gap-1.5">
          {canSensorMissile && connectingEdge ? (
            <button
              type="button"
              disabled={isWarping}
              onClick={() => onLaunchSensorMissile(connectingEdge.id)}
              className="min-h-[44px] px-2.5 rounded-lg border border-orange-400 bg-transparent hover:bg-orange-950/50 text-orange-200 font-bold text-xs shrink-0 disabled:opacity-40">
              SNS MSL ({exp.resources.missiles})
            </button>
          ) : canScout && connectingEdge && availableScout ? (
            <button
              type="button"
              disabled={isWarping}
              onClick={() =>
                onLaunchScoutDrone(
                  connectingEdge.id,
                  availableScout.instance.instanceId,
                )
              }
              className="min-h-[44px] px-2.5 rounded-lg border border-teal-400 bg-transparent hover:bg-teal-950/50 text-teal-200 font-bold text-xs shrink-0 disabled:opacity-40">
              Scout
            </button>
          ) : connectingEdge && !connectingEdge.surveyed ? (
            <button
              type="button"
              disabled={isWarping || !canProbe}
              onClick={() => onLaunchProbe(connectingEdge.id)}
              className="min-h-[44px] px-3 rounded-lg border border-cyan-400/80 bg-transparent hover:bg-cyan-950/50 text-cyan-200 font-bold text-xs shrink-0 disabled:opacity-40">
              Probe ({exp.resources.probes})
            </button>
          ) : null}

          <button
            type="button"
            disabled={!canJump}
            onClick={() => {
              if (connectingEdge && trav.targetNodeId) {
                onEngageJump(connectingEdge.id, trav.targetNodeId);
              }
            }}
            style={
              canJump
                ? {backgroundColor: accentColor, color: '#020617'}
                : undefined
            }
            className="flex-1 min-h-[46px] px-3 rounded-lg font-black text-xs sm:text-sm transition-all bg-slate-800 text-slate-300 border border-slate-700 disabled:opacity-65 disabled:cursor-not-allowed flex items-center justify-center gap-1.5">
            {canJump && <Zap size={14} />}
            <span className="truncate">{jumpBtnText}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          {node.type === 'station' ? (
            <button
              type="button"
              onClick={onOpenStationServices}
              className="flex-1 min-h-[44px] px-3 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs">
              ⬡ OPEN STATION MARKET &amp; CREW
            </button>
          ) : node.type === 'planet' && !node.surveyed ? (
            <button
              type="button"
              onClick={() => onSurveyPlanet(node.id)}
              className="flex-1 min-h-[44px] px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs">
              ◉ SURVEY WORLD (+2–5 SUPPLIES)
            </button>
          ) : node.relicSite?.discovered ? (
            <button
              type="button"
              onClick={() => onOpenRelicSite(node.id)}
              className="flex-1 min-h-[44px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs">
              ◆ OPEN RELIC SITE CONSOLE
            </button>
          ) : node.type === 'shipyard' && !node.eventResolved ? (
            <button
              type="button"
              onClick={onReenterShipyard}
              className="flex-1 min-h-[44px] px-3 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs">
              ⬢ BREACH OLD NAVY SHIPYARD
            </button>
          ) : !compact ? null : (
            <div className="flex-1 text-[11px] text-slate-400 truncate px-1">
              Tap an adjacent ringed system to Probe or Jump.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 6. AUTO-HIDING ZOOM STACK (+, -, RECENTER, FIT MAP)
// ============================================================================

export function AutoHidingZoomStack({
  visible,
  accentColor,
  bottomOffsetPx,
  onZoomIn,
  onZoomOut,
  onRecenter,
  onFitMap,
  onActivity,
}: {
  visible: boolean;
  accentColor: string;
  bottomOffsetPx: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
  onFitMap: () => void;
  onActivity: () => void;
}) {
  return (
    <div
      onMouseEnter={onActivity}
      onPointerDown={onActivity}
      style={{
        bottom: `${bottomOffsetPx}px`,
        right: 'max(10px, env(safe-area-inset-right, 0px))',
      }}
      className={`absolute z-20 flex flex-col gap-1.5 transition-opacity duration-300 ${
        visible ? 'opacity-95' : 'opacity-25 hover:opacity-95'
      }`}>
      <button
        type="button"
        aria-label="Zoom In"
        title="Zoom In (+)"
        onClick={() => {
          onActivity();
          onZoomIn();
        }}
        className="w-11 h-11 rounded-lg bg-[#0b131d]/92 border border-slate-700 hover:border-cyan-400 text-cyan-200 font-black text-base flex items-center justify-center">
        +
      </button>
      <button
        type="button"
        aria-label="Zoom Out"
        title="Zoom Out (-)"
        onClick={() => {
          onActivity();
          onZoomOut();
        }}
        className="w-11 h-11 rounded-lg bg-[#0b131d]/92 border border-slate-700 hover:border-cyan-400 text-cyan-200 font-black text-base flex items-center justify-center">
        −
      </button>
      <button
        type="button"
        aria-label="Recenter on Ship"
        title="Recenter on Ship (Space / Double-Tap)"
        onClick={() => {
          onActivity();
          onRecenter();
        }}
        style={{borderColor: `${accentColor}77`, color: accentColor}}
        className="w-11 h-11 rounded-lg bg-[#0b131d]/92 border hover:bg-slate-900 font-black text-sm flex items-center justify-center">
        ◎
      </button>
      <button
        type="button"
        aria-label="Fit Discovered Map"
        title="Fit all discovered systems in view"
        onClick={() => {
          onActivity();
          onFitMap();
        }}
        className="w-11 h-11 rounded-lg bg-[#0b131d]/92 border border-slate-700 hover:border-amber-400 text-amber-300 flex items-center justify-center">
        <FitMapIcon />
      </button>
    </div>
  );
}

// ============================================================================
// 7. 5-TAB NAVIGATION BAR (PORTRAIT BOTTOM BAR / LANDSCAPE RAIL / DESKTOP SIDEBAR)
// ============================================================================

export function PrimaryNavBar({
  layoutMode,
  activeTab,
  dockedAtStation,
  attention,
  accentColor,
  onSelectTab,
}: {
  layoutMode: LayoutMode;
  activeTab: PrimaryNavTab;
  dockedAtStation: boolean;
  attention: TabAttentionState;
  accentColor: string;
  onSelectTab: (tab: PrimaryNavTab) => void;
}) {
  const fourthTab: PrimaryNavTab = dockedAtStation ? 'station' : 'cargo';
  const tabs: Array<{
    id: PrimaryNavTab;
    label: string;
    badge?: string | boolean;
    badgeTone?: 'amber' | 'red' | 'cyan' | 'emerald';
  }> = [
    {id: 'map', label: 'Map'},
    {
      id: 'crew',
      label: 'Crew',
      badge: attention.crewAlert ? String(attention.crewCount) : false,
      badgeTone: 'red',
    },
    {
      id: 'ship',
      label: 'Ship',
      badge: attention.shipUpgradesReady,
      badgeTone: 'cyan',
    },
    {
      id: fourthTab,
      label: dockedAtStation ? 'Station' : 'Cargo',
      badge: dockedAtStation
        ? attention.stationPayrollAlert
          ? '!'
          : true
        : false,
      badgeTone: attention.stationPayrollAlert ? 'amber' : 'emerald',
    },
    {
      id: 'log',
      label: 'Log',
      badge:
        attention.unreadLogs > 0
          ? attention.unreadLogs > 9
            ? '9+'
            : String(attention.unreadLogs)
          : false,
      badgeTone: 'amber',
    },
  ];

  const renderBadge = (
    badge?: string | boolean,
    tone: 'amber' | 'red' | 'cyan' | 'emerald' = 'amber',
  ) => {
    if (!badge) return null;
    const toneCls =
      tone === 'red'
        ? 'bg-red-500 text-white'
        : tone === 'cyan'
          ? 'bg-cyan-400 text-slate-950'
          : tone === 'emerald'
            ? 'bg-emerald-400 text-slate-950'
            : 'bg-amber-400 text-slate-950';
    if (badge === true) {
      return (
        <span
          className={`absolute top-1 right-1.5 w-2 h-2 rounded-full ${toneCls}`}
        />
      );
    }
    return (
      <span
        className={`absolute top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black leading-none flex items-center justify-center ${toneCls}`}>
        {badge}
      </span>
    );
  };

  if (layoutMode === 'portrait-phone') {
    return (
      <nav
        aria-label="Primary Expedition Navigation"
        className="w-full shrink-0 bg-[#0b131d] border-t border-slate-800 grid grid-cols-5 z-30"
        style={{
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
          paddingRight: 'env(safe-area-inset-right, 0px)',
        }}>
        {tabs.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTab(t.id)}
              aria-current={isActive ? 'page' : undefined}
              style={
                isActive
                  ? {color: accentColor, borderTopColor: accentColor}
                  : undefined
              }
              className={`relative min-h-[54px] py-1.5 px-1 border-t-2 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive
                  ? 'bg-[#101c2a] font-black'
                  : 'border-transparent text-slate-400 hover:text-slate-200 font-semibold'
              }`}>
              <NavTabSvg tab={t.id} />
              <span className="text-[10px] leading-none truncate max-w-full">
                {t.label}
              </span>
              {renderBadge(t.badge, t.badgeTone)}
            </button>
          );
        })}
      </nav>
    );
  }

  // Landscape Phone Rail (compact) OR Tablet / Desktop Left Sidebar
  const isSlimRail = layoutMode === 'landscape-phone';
  const sidebarW = isSlimRail
    ? LAYOUT_CONFIG.chrome.landscapeLeftRailWidthPx
    : layoutMode === 'tablet'
      ? LAYOUT_CONFIG.chrome.tabletLeftSidebarWidthPx
      : LAYOUT_CONFIG.chrome.desktopLeftSidebarWidthPx;

  return (
    <nav
      aria-label="Primary Expedition Navigation"
      className="shrink-0 bg-[#0b131d] border-r border-slate-800 flex flex-col gap-1 py-2 px-1.5 z-20 overflow-y-auto"
      style={{
        width: `${sidebarW}px`,
        paddingLeft: `calc(6px + env(safe-area-inset-left, 0px))`,
      }}>
      {tabs.map((t) => {
        const isActive = activeTab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelectTab(t.id)}
            aria-current={isActive ? 'page' : undefined}
            style={
              isActive
                ? {
                    borderColor: accentColor,
                    color: accentColor,
                    backgroundColor: '#101c2a',
                  }
                : undefined
            }
            className={`relative min-h-[46px] rounded-lg border transition-colors flex ${
              isSlimRail
                ? 'flex-col items-center justify-center px-1 py-1 gap-0.5'
                : 'flex-row items-center justify-start px-2.5 py-2 gap-2.5'
            } ${
              isActive
                ? 'font-black'
                : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-[#0e1a27] font-semibold'
            }`}>
            <NavTabSvg tab={t.id} />
            <span
              className={
                isSlimRail
                  ? 'text-[9px] leading-none truncate max-w-full'
                  : 'text-xs truncate'
              }>
              {t.label}
            </span>
            {renderBadge(t.badge, t.badgeTone)}
          </button>
        );
      })}
    </nav>
  );
}

// ============================================================================
// 8. SWIPEABLE PORTRAIT BOTTOM SHEET (HALF-OPEN PEEK ~48% + FULL ~82% + SWIPE CLOSE)
// ============================================================================

export function SwipeableBottomSheet({
  open,
  snap,
  title,
  accentColor,
  onChangeSnap,
  onClose,
  children,
}: {
  open: boolean;
  snap: SheetSnapState;
  title: string;
  accentColor: string;
  onChangeSnap: (next: SheetSnapState) => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dragStartY = useRef<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  if (!open || snap === 'closed') return null;

  const targetHeightPct =
    snap === 'full'
      ? LAYOUT_CONFIG.bottomSheet.fullSnapHeightPct
      : LAYOUT_CONFIG.bottomSheet.halfSnapHeightPct;

  const handleTouchDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartY.current = e.clientY;
    setDragOffsetY(0);
    try {
      if (e.currentTarget.isConnected) {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const handleTouchMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null) return;
    const dy = e.clientY - dragStartY.current;
    setDragOffsetY(Math.max(-90, Math.min(260, dy)));
  };

  const handleTouchUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null) return;
    const dy = e.clientY - dragStartY.current;
    dragStartY.current = null;
    setDragOffsetY(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (dy > LAYOUT_CONFIG.bottomSheet.swipeCloseThresholdPx) {
      if (snap === 'full') onChangeSnap('half');
      else onClose();
    } else if (dy < -LAYOUT_CONFIG.bottomSheet.swipeExpandThresholdPx) {
      onChangeSnap('full');
    }
  };

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-30 flex flex-col bg-[#0b131d] border-t-2 rounded-t-2xl shadow-2xl transition-[height] duration-200 overflow-hidden"
      style={{
        height: `${targetHeightPct}%`,
        borderTopColor: accentColor,
        transform: dragOffsetY !== 0 ? `translateY(${Math.max(0, dragOffsetY)}px)` : undefined,
      }}>
      {/* Swipe Handle + Header Bar */}
      <div
        onPointerDown={handleTouchDown}
        onPointerMove={handleTouchMove}
        onPointerUp={handleTouchUp}
        onPointerCancel={handleTouchUp}
        className="shrink-0 touch-none cursor-grab active:cursor-grabbing px-3 pt-1.5 pb-2 border-b border-slate-800 flex flex-col gap-1.5 bg-[#0e1926]">
        <div className="w-10 h-1 rounded-full bg-slate-600 mx-auto" />
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-black uppercase tracking-wider truncate"
            style={{color: accentColor, fontSize: 'var(--text-md)'}}>
            {title}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangeSnap(snap === 'full' ? 'half' : 'full')}
              className="min-h-[36px] px-2.5 rounded border border-slate-700 bg-[#070c12] text-slate-200 text-[10px] font-bold">
              {snap === 'full' ? 'Peek ▼' : 'Expand ▲'}
            </button>
            <button
              type="button"
              aria-label={`Close ${title}`}
              onClick={onClose}
              className="min-w-[38px] min-h-[38px] rounded border border-slate-700 bg-[#070c12] text-slate-200 hover:text-white flex items-center justify-center">
              <X size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Sheet Content */}
      <div className="flex-1 min-h-0 overflow-y-auto touch-auto p-3">
        {children}
      </div>
    </div>
  );
}

// ============================================================================
// 9. CARGO HOLD PANEL (4TH TAB WHEN NOT DOCKED AT A STATION)
// ============================================================================

export function CargoHoldPanel({
  exp,
  reducedMotion = false,
  onEquipFromCargo,
  onJumpToShipTab,
}: {
  exp: ExpeditionState;
  reducedMotion?: boolean;
  onEquipFromCargo: (instanceId: string, hardpointId: string) => void;
  onJumpToShipTab: () => void;
}) {
  const relicCargo = exp.relicCargo ?? [];
  const droneHold = exp.droneSystems?.droneHold ?? [];
  const maxDroneHold = getMaxDroneHoldCapacity(exp);
  const hasLinkAug = Boolean(exp.droneSystems?.hasLinkAugmentor);

  return (
    <div className="flex flex-col gap-3 font-mono" style={{fontSize: 'var(--text-sm)'}}>
      {/* Relic Artifacts & Trade Goods */}
      <div className="bg-[#0e1a27] border border-amber-500/40 rounded-lg p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-black uppercase text-amber-300">
            ARTIFACTS &amp; TRADE GOODS ({relicCargo.length})
          </span>
          <span className="text-[10px] text-slate-400">Sell at Stations</span>
        </div>
        {relicCargo.length === 0 ? (
          <div className="text-[11px] text-slate-400 bg-[#070c12] border border-slate-800 rounded p-2">
            No Relic Cargo or Trade Goods aboard. Crack Relic Sites to recover valuable artifacts (+50% at Research Stations).
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {relicCargo.map((item) => (
              <div
                key={item.id}
                className="bg-[#070c12] border border-slate-800 rounded p-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-slate-100 truncate">
                    {item.kind === 'alien_artifact' ? '★ ' : ''}
                    {item.name}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {item.description}
                  </div>
                </div>
                <span className="text-amber-300 font-black shrink-0">
                  ~{item.baseValue}S
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Spare Weapons Cargo */}
      <div className="bg-[#0e1a27] border border-slate-700/80 rounded-lg p-2.5 flex flex-col gap-2">
        <div className="font-black uppercase text-cyan-300">
          SPARE WEAPONS ({exp.weaponCargo.length})
        </div>
        {exp.weaponCargo.length === 0 ? (
          <div className="text-[11px] text-slate-400 bg-[#070c12] border border-slate-800 rounded p-2">
            No spare weapons stored in cargo hold.
          </div>
        ) : (
          exp.weaponCargo.map((inst) => {
            const st = getEffectiveWeaponStats(inst);
            const sizeMeta = HARDPOINT_SIZE_META[st.def.size];
            const compat = exp.hardpoints.filter((hp) =>
              canFitWeaponInHardpoint(st.def.size, hp.size),
            );
            return (
              <div
                key={inst.instanceId}
                className="bg-[#070c12] border border-slate-800 rounded p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-slate-100 truncate">
                    {st.def.name} {st.tierLabel}
                  </span>
                  <span
                    className="px-1.5 py-0.5 rounded text-[9px] font-black text-slate-950 shrink-0"
                    style={{backgroundColor: sizeMeta.color}}>
                    {sizeMeta.short} · {st.powerCost}P
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {compat.length > 0 ? (
                    compat.map((hp) => {
                      const idx = exp.hardpoints.findIndex((h) => h.id === hp.id);
                      return (
                        <button
                          key={hp.id}
                          type="button"
                          onClick={() => onEquipFromCargo(inst.instanceId, hp.id)}
                          className="min-h-[38px] px-2.5 rounded border border-cyan-400/70 bg-cyan-950/60 text-cyan-100 font-bold text-[10px]">
                          {hp.weapon ? `Swap #${idx + 1}` : `Mount #${idx + 1}`}
                        </button>
                      );
                    })
                  ) : (
                    <span className="text-[10px] text-amber-300">
                      Needs {sizeMeta.label} hardpoint
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Drone Hold */}
      <div className="bg-[#0e1a27] border border-teal-500/40 rounded-lg p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-black uppercase text-teal-300">
            DRONE HOLD ({droneHold.length}/{maxDroneHold})
          </span>
          <span className="text-amber-300 font-bold">
            {exp.resources.droneParts} Parts
          </span>
        </div>
        {droneHold.length === 0 ? (
          <div className="text-[11px] text-slate-400 bg-[#070c12] border border-slate-800 rounded p-2">
            No drones stored in Drone Hold.
          </div>
        ) : (
          droneHold.map((inst) => {
            const st = getEffectiveWeaponStats(inst);
            const maxH = getEffectiveDroneHull(inst, hasLinkAug);
            const onScout = isScoutDroneOutOnMission(exp, inst.instanceId);
            return (
              <div
                key={inst.instanceId}
                className="bg-[#070c12] border border-slate-800 rounded p-2 flex items-center gap-2">
                <DroneArt
                  droneId={inst.weaponId}
                  variant="icon"
                  tier={inst.tier}
                  state={onScout ? 'launching' : 'docked'}
                  reducedMotion={reducedMotion}
                  className="w-9 h-9 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="font-bold truncate"
                      style={{color: st.def.droneAccentColor ?? '#2dd4bf'}}>
                      {st.def.name} {st.tierLabel}
                    </span>
                    <PowerCostBadge powerCost={st.powerCost} compact />
                  </div>
                  <DroneHealthBar hull={maxH} maxHull={maxH} compact />
                </div>
              </div>
            );
          })
        )}
      </div>

      <button
        type="button"
        onClick={onJumpToShipTab}
        className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#070c12] hover:border-cyan-400 text-slate-200 font-bold text-xs">
        Open Ship Loadout &amp; Upgrades →
      </button>
    </div>
  );
}
