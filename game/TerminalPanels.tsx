import {
  Activity,
  Heart,
  Package,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {useState} from 'react';
import {
  CREW_LOG_BADGE_META,
  HIDDEN_TRAITS,
  PERSONALITY_TRAITS,
  SKILL_TOOLTIPS,
  STAT_TOOLTIPS,
} from '../src/data/crew';
import {getChoicesForShip} from '../src/data/events';
import {
  computeHackStatsForCrew,
  createInitialHackingHardware,
} from '../src/data/hacking';
import {computeModularDesignStats} from '../src/data/modularShip';
import {PowerSystemKey} from '../src/data/reactors';
import {RELIC_SITE_TYPES} from '../src/data/relicSites';
import {LayoutMode} from '../src/data/layoutConfig';
import {
  getShipStanceDef,
  SHIP_STANCE_ORDER,
  SHIP_STANCES,
  ShipStanceId,
} from '../src/data/shipModes';
import {
  MAX_CAPTAIN_NAME_LEN,
  MAX_SHIP_NAME_LEN,
} from '../src/data/chapterZero';
import {getShipBlueprint, getVesselDisplayName} from '../src/data/ships';
import {getStationTypeDef} from '../src/data/stations';
import {
  CombatTargetingLinesSvg,
  CombatTurnPhaseStrip,
  DroneStateBadgeAndChargeBar,
  FirstDroneLaunchTipBanner,
  getDroneVisualStateFromCombat,
  InterceptionFxBanner,
  MultiEnemyTargetingTutorial,
  TargetPickerSheet,
} from '../src/components/CombatTargetingUI';
import {
  DroneArt,
  DroneBayIcon,
  DroneHealthBar,
  DroneLaunchIcon,
  DronePartsIcon,
  DroneRecallIcon,
  PowerCostBadge,
} from '../src/components/ShipAndDroneAssets';
import {
  ProceduralEnemyArt,
  ProceduralShipArt,
  TargetModeBadge,
  UnifiedDroneArt,
  WorldObjectArt,
} from '../src/components/UnifiedArtLibrary';
import {resolveEnemyTemplateId} from '../src/data/encounters';
import {
  createDefaultWeaponAssignment,
  createEnemySystemHealth,
  evaluateTargetPreview,
  SYSTEM_TARGET_META,
} from '../src/data/targeting';
import {
  getDroneLaunchChargeTurns,
  getEffectiveWeaponStats,
  getWeaponDef,
  HARDPOINT_SIZE_META,
  isAttackingDrone,
  isCombatDeployableDrone,
  isDefensiveDrone,
} from '../src/data/weapons';
import {
  ManifestArtSvg,
  ModularPartBadges,
  ShardwingStanceBadgeSvg,
  ShipSpriteImg,
} from './canvasRenderer';
import {CrewPortrait, InfoTooltip} from './CrewPortrait';
import {
  getEffectiveSupplyCost,
  getLivingCrew,
  getMaxCrewCapacity,
  hasPersonality,
  isOvercapacity,
} from './crewSystem';
import {
  calculateSkillCheck,
  QUICK_NODE_TAGS,
  QUIRK_META,
  SKILL_LABELS,
  STATION_META,
  SYSTEM_TYPE_META,
  UPGRADE_DEFS,
} from './data';
import {
  canAutoFilterGhostEchoes,
  computeTriangulationZone,
  formatInterferenceLabel,
  getGravimetricDetectionRange,
  getNodeInterference,
  getPoweredSensorLevel,
  getSignalHeatColor,
  RESEARCH_PROJECTS,
  SENSOR_TIER_INFO,
  SIGNAL_BAR_LABELS,
} from './exitSignal';
import {ReactorPowerGrid, ShipLoadoutPanel} from './LoadoutAndMarketUI';
import {
  findAvailableDroneByRole,
  getMaxDroneBays,
  getReactorBreakdown,
  getWeaponsCrewBonus,
} from './reactorAndWeapons';
import {getBestDefaultHacker} from './relicAndHacking';
import {canTraverseEdge} from './sectorGen';
import {
  EmergencyAction,
  EncounterAction,
  getActiveEnemies,
  getEffectiveFuelCost,
  getHeavyHullStrainChance,
  getPlayerEffectiveEvasion,
  getReadyWeaponAndDroneCounts,
  getRetreatChance,
  getSelectedEnemy,
  getSpecterSpoofChance,
  getSpecterSpoofChanceForEnemy,
  isDroneReadyToAct,
  isEnemyActive,
} from './simulation';
import {
  CombatSubsystem,
  CombatTarget,
  EventChoice,
  ExpeditionState,
  HackMode,
  ResearchId,
  SkillKey,
  StationKey,
  UpgradeKey,
} from './types';

export type DrawerTab = 'nav' | 'crew' | 'ship' | 'log';

const STATION_LIST: StationKey[] = [
  'helm',
  'propulsion',
  'weapons',
  'sensors',
  'medbay',
  'lab',
  'unassigned',
];

const SKILL_LIST: SkillKey[] = [
  'piloting',
  'mechanics',
  'science',
  'medical',
  'security',
  'diplomacy',
];

// ============================================================================
// SHARDWING 3-MODE TACTICAL STANCE SWITCHER (HUD, SHIP PANEL & COMBAT CONSOLE)
// ============================================================================

export function ShardwingStanceSwitcher({
  activeStance,
  inCombat = false,
  cooldown = 0,
  disabled = false,
  compact = false,
  onSelectStance,
}: {
  activeStance?: ShipStanceId | null;
  inCombat?: boolean;
  cooldown?: number;
  disabled?: boolean;
  compact?: boolean;
  onSelectStance: (stance: ShipStanceId) => void;
}) {
  const curId: ShipStanceId = activeStance ?? 'bastion';
  const curDef = getShipStanceDef(curId);

  return (
    <div
      className="pointer-events-auto bg-[#070c12]/94 border rounded-lg p-2 font-mono flex flex-col gap-1.5 shadow-lg"
      style={{
        borderColor: `${curDef.accentColor}88`,
        boxShadow: `0 0 14px rgba(${curDef.accentRgb}, 0.2)`,
      }}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <ShardwingStanceBadgeSvg
            stance={curId}
            className={compact ? 'w-8 h-5 shrink-0' : 'w-10 h-6 shrink-0'}
          />
          <div className="min-w-0">
            <div
              className="text-[10px] font-black uppercase tracking-wide truncate"
              style={{color: curDef.accentColor}}>
              {curDef.name}
            </div>
            <div className="text-[9px] text-slate-400 truncate">
              {curDef.wingGeometryLabel}
            </div>
          </div>
        </div>
        <span
          className={`px-1.5 py-0.5 rounded text-[9px] font-black border shrink-0 ${
            inCombat
              ? cooldown > 0
                ? 'bg-amber-950/80 border-amber-400/70 text-amber-200'
                : 'bg-cyan-950/70 border-cyan-400/60 text-cyan-200'
              : 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
          }`}>
          {inCombat
            ? cooldown > 0
              ? `CD ${cooldown}t`
              : '1 ACTION · 1t CD'
            : 'FREE SWITCH'}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1">
        {SHIP_STANCE_ORDER.map((stId) => {
          const st = SHIP_STANCES[stId];
          const isCur = stId === curId;
          const btnDisabled =
            disabled || isCur || (inCombat && cooldown > 0);
          return (
            <button
              key={stId}
              type="button"
              disabled={btnDisabled}
              title={`${st.name}: ${st.summary}`}
              onClick={() => onSelectStance(stId)}
              style={
                isCur
                  ? {
                      backgroundColor: st.accentColor,
                      borderColor: st.accentColor,
                      color: '#020617',
                    }
                  : {borderColor: `${st.accentColor}66`}
              }
              className={`min-h-[40px] px-1.5 py-1 rounded border text-[10px] font-black transition-all flex flex-col items-center justify-center ${
                isCur
                  ? ''
                  : 'bg-[#0b131d] text-slate-200 hover:bg-slate-900 disabled:opacity-45'
              }`}>
              <span>{st.shortName}</span>
              <span
                className={`text-[8px] font-bold leading-none mt-0.5 ${
                  isCur ? 'text-slate-950/80' : 'text-slate-400'
                }`}>
                {stId === 'bastion'
                  ? '+1 SHD/-25%'
                  : stId === 'vector'
                    ? '+25%/-1F'
                    : '+30%/+1SNS'}
              </span>
            </button>
          );
        })}
      </div>

      {!compact && (
        <div className="text-[10px] text-slate-300 leading-snug">
          {curDef.summary}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// COMPACT EXIT SIGNAL TELEMETRY HUD WIDGET (TOP-LEFT OVERLAY)
// ============================================================================

export function ExitSignalHudWidget({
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
  const trend = reading?.trend ?? 'none';
  const uncertain = Boolean(reading?.uncertain);
  const zone = computeTriangulationZone(exp);
  const alreadyLogged = es.triangulationReadings.some(
    (r) => r.nodeId === exp.currentNodeId,
  );
  const canLog =
    !isWarping &&
    !alreadyLogged &&
    exp.resources.supplies >= 1 &&
    !exp.activeEvent &&
    !exp.activeEncounter &&
    !exp.sectorBriefingOpen;

  const barColors = [
    '#38bdf8',
    '#22d3ee',
    '#2dd4bf',
    '#facc15',
    '#f97316',
  ];

  const trendGlyph =
    trend === 'up' ? '▲' : trend === 'down' ? '▼' : trend === 'same' ? '►' : '';
  const trendClass =
    trend === 'up'
      ? 'text-emerald-300'
      : trend === 'down'
        ? 'text-amber-400'
        : 'text-slate-400';

  const loggedCount = es.triangulationReadings.length;

  return (
    <div
      className={`pointer-events-auto bg-[#070c12]/92 border rounded-lg px-2 py-1.5 shadow-lg font-mono flex flex-col gap-1 max-w-[295px] sm:max-w-[330px] ${
        es.exitLocated
          ? 'border-amber-400/80'
          : uncertain
            ? 'border-amber-500/60'
            : 'border-cyan-500/45'
      }`}>
      {/* Row 1: Signal Bars + Trend + ? + Ping Mute */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[9px] font-black tracking-wider text-cyan-300 shrink-0">
            EXIT SIG
          </span>

          {/* 5 Glowing Signal Bars with ~550ms radar sweep animation */}
          <div
            className={`relative flex items-end gap-[3px] h-3.5 px-1 py-0.5 rounded bg-[#0b131d] border border-slate-800 overflow-hidden ${
              uncertain ? 'animate-pulse' : ''
            }`}
            title={
              reading?.uncertaintyReason
                ? `Uncertain reading: ${reading.uncertaintyReason}`
                : `${bars}/5 bars — ${label}`
            }>
            {sweeping && (
              <div
                className="absolute inset-y-0 w-3 bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent pointer-events-none"
                style={{
                  animation: 'driftlineSweep 550ms ease-out forwards',
                }}
              />
            )}
            {[1, 2, 3, 4, 5].map((idx) => {
              const lit = !sweeping && bars >= idx;
              const hPx = 4 + idx * 1.8;
              return (
                <span
                  key={idx}
                  className="w-[5px] rounded-[1px] transition-all duration-150"
                  style={{
                    height: `${hPx}px`,
                    backgroundColor: lit ? barColors[idx - 1] : '#1e293b',
                    boxShadow: lit
                      ? `0 0 6px ${barColors[idx - 1]}`
                      : 'none',
                  }}
                />
              );
            })}
          </div>

          {trendGlyph && (
            <span
              className={`text-[11px] font-black leading-none ${trendClass}`}
              title={
                trend === 'up'
                  ? 'Signal stronger than previous system'
                  : trend === 'down'
                    ? 'Signal weaker than previous system'
                    : 'No signal change from previous system'
              }>
              {trendGlyph}
            </span>
          )}

          {uncertain && (
            <span
              title={
                reading?.uncertaintyReason ??
                'Sensor interference or degraded operator'
              }
              className="px-1 rounded bg-amber-500/20 border border-amber-400/70 text-amber-300 text-[9px] font-black cursor-help animate-pulse">
              ?
            </span>
          )}
        </div>

        {/* Independent Signal Ping Mute Button */}
        <button
          type="button"
          onClick={onTogglePingMute}
          title={
            es.pingMuted
              ? 'Unmute gravimetric sonar ping'
              : 'Mute gravimetric sonar ping'
          }
          aria-label={
            es.pingMuted
              ? 'Unmute gravimetric sonar ping'
              : 'Mute gravimetric sonar ping'
          }
          className={`min-w-[36px] min-h-[36px] px-1.5 rounded border text-[9px] font-bold flex items-center justify-center gap-0.5 transition-colors shrink-0 ${
            es.pingMuted
              ? 'bg-slate-900 border-slate-700 text-slate-500'
              : 'bg-cyan-950/70 border-cyan-500/50 text-cyan-200 hover:bg-cyan-900/70'
          }`}>
          {es.pingMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          <span className="max-[420px]:hidden">PING</span>
        </button>
      </div>

      {/* Row 2: Text Readout + Lv.4 Jump Estimate */}
      <div className="flex items-center justify-between gap-2 text-[10px] leading-tight">
        <span
          className={`truncate font-semibold ${
            bars >= 5
              ? 'text-amber-300 font-black'
              : bars >= 3
                ? 'text-cyan-200'
                : 'text-slate-300'
          }`}>
          {sweeping ? 'Sweeping gravimetric band...' : label}
        </span>
        {(reading?.estimatedRangeText || es.eventJumpHintText) && (
          <span className="text-[9px] text-amber-300 font-bold whitespace-nowrap shrink-0">
            {reading?.estimatedRangeText ?? es.eventJumpHintText}
          </span>
        )}
      </div>

      {/* Row 3: Quick Map Toolbar (Log Reading + Signal History Overlay Toggle) */}
      <div className="flex items-center gap-1 pt-0.5">
        <button
          type="button"
          disabled={!canLog}
          onClick={onLogReading}
          title={
            alreadyLogged
              ? 'Reading already logged for this system'
              : exp.shipId === 'wraith' || exp.shipId === 'nightshade'
                ? 'Log Reading (-1 Supply) · Passive Stealth Sensors (0% patrol alert)'
                : 'Log Reading (-1 Supply) to triangulate Exit Zone (small hostile patrol ping risk)'
          }
          className={`flex-1 min-h-[44px] [@media(max-height:450px)]:min-h-[36px] px-2 py-1 rounded border text-[10px] font-bold transition-colors whitespace-nowrap ${
            alreadyLogged
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
              : 'bg-[#101c2a] hover:bg-cyan-950 border-cyan-500/60 text-cyan-100 disabled:opacity-40'
          }`}>
          {alreadyLogged
            ? `LOGGED ✓ (${loggedCount}${zone ? ` · ${zone.spreadLabel}` : '/3'})`
            : `LOG READING -1S (${loggedCount}/3)`}
        </button>

        <button
          type="button"
          onClick={onToggleHistory}
          title="Toggle Signal History color heat-trail across visited & probed systems"
          className={`min-h-[44px] [@media(max-height:450px)]:min-h-[36px] px-2.5 py-1 rounded border text-[10px] font-bold transition-colors whitespace-nowrap shrink-0 ${
            es.signalHistoryOverlayOn
              ? 'bg-amber-400 border-amber-200 text-slate-950 font-black'
              : 'bg-[#101c2a] hover:bg-slate-800 border-slate-600 text-slate-200'
          }`}>
          HISTORY
        </button>
      </div>
    </div>
  );
}

interface NavInspectorProps {
  exp: ExpeditionState;
  isWarping: boolean;
  onLaunchProbe: (edgeId: string) => void;
  onLaunchSensorMissile: (edgeId: string) => void;
  onLaunchScoutDrone?: (edgeId: string, scoutInstanceId: string) => void;
  onEngageJump: (edgeId: string, targetNodeId: string) => void;
  onToggleTag: (nodeId: string, tag: string) => void;
  onChangeNote: (nodeId: string, note: string) => void;
  onLogReading: () => void;
  onOpenStationServices: () => void;
  onOpenShipyardRefit: () => void;
  onReenterShipyard: () => void;
  onTesseraNetworkPulse: () => void;
  onToggleTesseraCloak: () => void;
  onOpenRelicSite: (nodeId: string) => void;
  onDeepScanSystem: (nodeId: string) => void;
  onSurveyPlanet: (nodeId: string) => void;
}

export function NavInspectorPanel({
  exp,
  isWarping,
  onLaunchProbe,
  onLaunchSensorMissile,
  onLaunchScoutDrone,
  onEngageJump,
  onToggleTag,
  onChangeNote,
  onLogReading,
  onOpenStationServices,
  onOpenShipyardRefit,
  onReenterShipyard,
  onTesseraNetworkPulse,
  onToggleTesseraCloak,
  onOpenRelicSite,
  onDeepScanSystem,
  onSurveyPlanet,
}: NavInspectorProps) {
  const selectedNode =
    exp.map.nodes.find((n) => n.id === exp.selectedNodeId) ??
    exp.map.nodes.find((n) => n.id === exp.currentNodeId);

  if (!selectedNode) return null;

  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const isTesseraOracleSpec =
    exp.shipId === 'tessera' && exp.modularDesign?.specialization === 'oracle';
  const isTesseraTempestSpec =
    exp.shipId === 'tessera' && exp.modularDesign?.specialization === 'tempest';
  const isCurrent = selectedNode.id === exp.currentNodeId;
  const isRumored = selectedNode.visibility === 'rumored';
  const typeMeta = SYSTEM_TYPE_META[selectedNode.type];

  const connectingEdge = !isCurrent
    ? exp.map.edges.find(
        (e) =>
          (e.from === exp.currentNodeId && e.to === selectedNode.id) ||
          (e.to === exp.currentNodeId && e.from === selectedNode.id),
      ) ?? null
    : null;

  const traversal = connectingEdge
    ? canTraverseEdge(connectingEdge, exp.currentNodeId)
    : {
        allowed: false,
        targetNodeId: null,
        reason: 'Select an adjacent linked system',
      };

  const fuelNeeded = connectingEdge
    ? getEffectiveFuelCost(connectingEdge.fuelCost, exp, connectingEdge, true)
    : 0;
  const strainChancePct = Math.round(getHeavyHullStrainChance(exp) * 100);
  const supplyNeeded = connectingEdge
    ? getEffectiveSupplyCost(connectingEdge.supplyCost, exp)
    : 0;
  const overcap = isOvercapacity(exp);
  const hasEnoughFuel = exp.resources.fuel >= fuelNeeded;
  const stationDef =
    selectedNode.type === 'station'
      ? getStationTypeDef(selectedNode.stationType)
      : null;
  const payrollPending = Boolean(
    isCurrent &&
      selectedNode.type === 'station' &&
      exp.stationPayroll &&
      (!exp.stationPayroll.settled ||
        exp.stationPayroll.raiseDemands.some((d) => !d.resolved)),
  );
  const strandingRisk =
    connectingEdge !== null &&
    hasEnoughFuel &&
    exp.resources.fuel - fuelNeeded <= 2;
  const lowSuppliesWarn =
    connectingEdge !== null && exp.resources.supplies < supplyNeeded;
  const canFireSensorMissile =
    ship.modifiers.sensorHeadMissiles &&
    connectingEdge !== null &&
    !connectingEdge.collapsed &&
    !connectingEdge.surveyed &&
    exp.resources.missiles > 0;
  const availableScoutDrone = findAvailableDroneByRole(exp, 'scout');
  const canLaunchScoutHere = Boolean(
    onLaunchScoutDrone &&
      availableScoutDrone &&
      connectingEdge &&
      !connectingEdge.collapsed &&
      (!connectingEdge.surveyed || selectedNode.visibility !== 'visited'),
  );

  const selectedSignal = exp.exitSignal.signalHistory[selectedNode.id];
  const nodeInterference = getNodeInterference(selectedNode);
  const zone = computeTriangulationZone(exp);
  const sensorTier =
    SENSOR_TIER_INFO[Math.max(1, Math.min(5, exp.systems.sensors))] ??
    SENSOR_TIER_INFO[1];
  const detRange = getGravimetricDetectionRange(exp);
  const alreadyLoggedCurrent = exp.exitSignal.triangulationReadings.some(
    (r) => r.nodeId === exp.currentNodeId,
  );

  return (
    <div className="flex flex-col gap-3 text-xs font-mono">
      {/* Node Header */}
      <div
        className="bg-[#0e1a27] border rounded-lg p-3"
        style={{borderColor: `${ship.accentColor}44`}}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div
              className="text-[10px] uppercase tracking-widest font-bold"
              style={{color: ship.accentColor}}>
              {isCurrent
                ? 'CURRENT POSITION'
                : selectedNode.isExit
                  ? exp.sector === 3
                    ? 'HORIZON GATE'
                    : 'SECTOR EXIT GATE'
                  : isRumored
                    ? 'UNSCANNED SIGNAL'
                    : typeMeta.label}
            </div>
            <div className="text-sm font-bold text-slate-100 truncate mt-0.5">
              {isRumored && !selectedNode.isExit
                ? `Unknown Node ${selectedNode.code}`
                : selectedNode.name}
            </div>
          </div>
          <span
            className="px-2 py-0.5 rounded text-[11px] font-bold border shrink-0"
            style={{
              color: isRumored ? '#94a3b8' : typeMeta.color,
              borderColor: isRumored ? '#334155' : `${typeMeta.color}66`,
              backgroundColor: 'rgba(7,12,18,0.8)',
            }}>
            {isRumored ? '?' : `${typeMeta.symbol} ${selectedNode.code}`}
          </span>
        </div>

        <p className="text-[11px] text-slate-300 mt-2 leading-relaxed">
          {isRumored
            ? 'Hidden under subspace fog. Fire a Telemetry Probe along the connecting wormhole to identify system type, stability, and hazards before jumping.'
            : selectedNode.isExit
              ? exp.sector === 3
                ? 'The Horizon Gate! Jump here to complete the expedition and return home.'
                : 'Sector Exit Wormhole. Reach this gate to chart the sector and advance deeper.'
              : typeMeta.hint}
        </p>

        {selectedNode.storyChainId &&
          !isRumored &&
          !selectedNode.eventResolved && (
            <div className="mt-2 px-2 py-1 rounded bg-violet-950/70 border border-violet-400/50 text-violet-200 text-[10px] font-semibold">
              ❖ PRIORITY STORY SIGNAL DETECTED
            </div>
          )}

        {/* Survey World Planetary Supply Survey Status & Action */}
        {!isRumored && selectedNode.type === 'planet' && (
          <div className="mt-2 rounded-lg bg-[#070c12] border border-emerald-500/55 p-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="font-black text-emerald-300">
                ◉ PLANETARY SURVEY
              </span>
              <span
                className={`px-1.5 py-0.5 rounded font-black text-[9px] border ${
                  selectedNode.surveyed
                    ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                    : 'bg-amber-950/70 border-amber-400/60 text-amber-200'
                }`}>
                {selectedNode.surveyed ? 'SURVEYED ✓' : '+2–5 SUPPLIES'}
              </span>
            </div>
            {selectedNode.surveyed ? (
              <div className="text-[10px] text-slate-300">
                Planetary survey complete — surface supplies already recovered from this world.
              </div>
            ) : isCurrent ? (
              <button
                type="button"
                disabled={
                  isWarping ||
                  Boolean(exp.activeEvent) ||
                  Boolean(exp.activeEncounter)
                }
                onClick={() => onSurveyPlanet(selectedNode.id)}
                className="w-full min-h-[44px] px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs disabled:opacity-40 transition-colors">
                ◉ SURVEY WORLD (Guaranteed +2–5 Supplies)
              </button>
            ) : (
              <div className="text-[10px] text-emerald-200/90">
                Jump to {selectedNode.name} to survey this world (Guaranteed +2–5 Supplies).
              </div>
            )}
          </div>
        )}

        {/* Revealed Relic Site Card & Console Launcher */}
        {!isRumored && selectedNode.relicSite?.discovered && (
          <div className="mt-2 rounded-lg bg-[#070c12] border border-amber-400/75 p-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="font-black text-amber-300">
                ◆ [RELIC SITE DETECTED]
              </span>
              <span className="text-cyan-300 font-bold">
                {
                  selectedNode.relicSite.containers.filter(
                    (c) => c.status === 'locked',
                  ).length
                }
                /{selectedNode.relicSite.containers.length} LOCKED
              </span>
            </div>
            <div className="text-[11px] font-bold text-slate-100">
              {RELIC_SITE_TYPES[selectedNode.relicSite.siteType].name}
            </div>
            {isCurrent ? (
              <button
                type="button"
                disabled={
                  isWarping ||
                  Boolean(exp.activeEvent) ||
                  Boolean(exp.activeEncounter)
                }
                onClick={() => onOpenRelicSite(selectedNode.id)}
                className="w-full min-h-[42px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs disabled:opacity-40">
                ◆ OPEN RELIC SITE CONSOLE →
              </button>
            ) : (
              <div className="text-[10px] text-amber-200/90">
                Jump to {selectedNode.name} to hack sealed containers (0 Supplies cost)!
              </div>
            )}
          </div>
        )}

        {/* Active Deep Scan Option on Revealed Systems */}
        {!isRumored &&
          !selectedNode.isStart &&
          !selectedNode.isExit &&
          selectedNode.type !== 'station' &&
          selectedNode.type !== 'shipyard' &&
          !selectedNode.relicSite?.discovered && (
            <button
              type="button"
              disabled={isWarping || getPoweredSensorLevel(exp) <= 0}
              onClick={() => onDeepScanSystem(selectedNode.id)}
              className="mt-2 w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-cyan-400/60 bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-200 font-bold text-[10px] flex items-center justify-between gap-2 disabled:opacity-40">
              <span>◎ DEEP SCAN FOR HIDDEN RELIC SITES</span>
              <span className="text-amber-300 shrink-0">
                SNS Lv.{getPoweredSensorLevel(exp)}
              </span>
            </button>
          )}

        {/* Old Navy Shipyard Actions (Dock/Explore or Tessera In-Run Refit) */}
        {!isRumored && selectedNode.type === 'shipyard' && (
          <div className="mt-2 flex flex-col gap-1.5">
            <div className="flex items-center gap-2 bg-[#070c12] border border-sky-400/45 rounded-lg p-1.5">
              <div className="w-10 h-10 shrink-0 rounded bg-[#0b131d] border border-sky-400/40 p-0.5 flex items-center justify-center">
                <ManifestArtSvg artKey="shipyard" className="w-full h-full" />
              </div>
              <div className="min-w-0 text-[10px] leading-snug">
                <div className="font-black text-sky-300 uppercase">
                  OLD NAVY MODULAR DRYDOCK
                </div>
                <div className="text-slate-400">
                  {selectedNode.shipyardSecured
                    ? 'Drydock secured — ready for Tessera refits.'
                    : 'Dormant gantry housing Project Tessera blueprints.'}
                </div>
              </div>
            </div>
            {isCurrent && !selectedNode.eventResolved && (
              <button
                type="button"
                disabled={isWarping}
                onClick={onReenterShipyard}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border-2 border-sky-400 bg-sky-950/60 hover:bg-sky-900/70 text-sky-100 font-black text-xs">
                ⬢ BREACH OLD NAVY SHIPYARD VAULT →
              </button>
            )}
            {isCurrent && selectedNode.shipyardSecured && exp.shipId === 'tessera' && (
              <button
                type="button"
                disabled={isWarping || Boolean(selectedNode.shipyardRefitUsed)}
                onClick={onOpenShipyardRefit}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border-2 border-emerald-400 bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-100 font-black text-xs disabled:opacity-45">
                {selectedNode.shipyardRefitUsed
                  ? '✓ DRYDOCK REFIT COMPLETE'
                  : '⬢ REFIT TESSERA SUBSYSTEM (25–35S)'}
              </button>
            )}
          </div>
        )}

        {/* Tessera Map-Level Specialization Abilities */}
        {isTesseraOracleSpec && (
          <button
            type="button"
            disabled={isWarping || exp.tesseraNetworkPulseUsed || exp.exitSignal.exitLocated}
            onClick={onTesseraNetworkPulse}
            className="mt-2 w-full min-h-[42px] px-2.5 py-1.5 rounded-lg border border-emerald-400/75 bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-100 font-black text-[11px] disabled:opacity-40">
            {exp.tesseraNetworkPulseUsed
              ? '✓ ORACLE NETWORK PULSE USED (1/SECTOR)'
              : '⚡ ORACLE PULSE: REVEAL EXACT EXIT (1/SECTOR)'}
          </button>
        )}
        {isTesseraTempestSpec && (
          <button
            type="button"
            disabled={isWarping}
            onClick={onToggleTesseraCloak}
            className={`mt-2 w-full min-h-[42px] px-2.5 py-1.5 rounded-lg border font-black text-[11px] ${
              exp.tesseraTransitCloakActive
                ? 'bg-violet-500 text-slate-950 border-violet-200'
                : 'bg-violet-950/50 border-violet-400/70 text-violet-100 hover:bg-violet-900/60'
            }`}>
            {exp.tesseraTransitCloakActive
              ? '★ TRANSIT PHASE CLOAK ARMED (BYPASS NEXT EVENT)'
              : '◎ ARM PHASE CLOAK FOR NEXT JUMP'}
          </button>
        )}

        {/* Space Station Type Badge & Crew Services Launcher */}
        {!isRumored && stationDef && (
          <div className="mt-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] bg-[#070c12] border border-slate-800 rounded px-2 py-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <WorldObjectArt
                  objectId={stationDef.id}
                  className="w-8 h-8 shrink-0"
                />
                <span
                  className="font-black uppercase truncate"
                  style={{color: stationDef.badgeColor}}>
                  {stationDef.name}
                </span>
              </div>
              <span className="text-slate-400 truncate shrink-0">
                {stationDef.id === 'frontier_haven'
                  ? 'Cheap / Risky'
                  : stationDef.id === 'military_outpost'
                    ? 'Sec & Pilot Lv.5'
                    : stationDef.id === 'research_station'
                      ? 'Sci & Med Lv.5'
                      : stationDef.id === 'mining_colony'
                        ? 'Eng Lv.5 · Fuel'
                        : 'Balanced Lv.4'}
              </span>
            </div>
            {isCurrent && (
              <button
                type="button"
                disabled={
                  isWarping ||
                  Boolean(exp.activeEvent) ||
                  Boolean(exp.activeEncounter)
                }
                onClick={onOpenStationServices}
                style={{
                  borderColor: stationDef.badgeColor,
                  backgroundColor: `${stationDef.badgeColor}22`,
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border-2 text-slate-100 hover:brightness-115 font-black text-xs flex items-center justify-between gap-2 disabled:opacity-40">
                <span>⬡ STATION MARKET &amp; CREW</span>
                {payrollPending ? (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black animate-pulse">
                    PAYROLL DUE
                  </span>
                ) : (
                  <span
                    className="text-[10px] font-black"
                    style={{color: stationDef.badgeColor}}>
                    OPEN →
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {/* Gravimetric Reading / Interference / Ghost Echo Tags for Selected System */}
        {!isRumored && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {selectedSignal && (
              <span
                className="px-2 py-0.5 rounded text-[10px] font-bold border"
                style={{
                  color: getSignalHeatColor(selectedSignal.bars).text,
                  borderColor: getSignalHeatColor(selectedSignal.bars).stroke,
                  backgroundColor: getSignalHeatColor(selectedSignal.bars)
                    .badgeBg,
                }}>
                EXIT SIGNAL: {selectedSignal.bars}/5
                {selectedSignal.uncertain ? ' (?)' : ''}
              </span>
            )}
            {nodeInterference !== 'none' && (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-violet-950/70 border border-violet-400/60 text-violet-200">
                ⚡ {formatInterferenceLabel(nodeInterference)}
              </span>
            )}
            {selectedNode.isGhostEcho && selectedNode.ghostEchoExposed && (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950/80 border border-red-400/70 text-red-200">
                ✖ [FALSE ECHO] Collapsed Wormhole
              </span>
            )}
          </div>
        )}
      </div>

      {/* Gravimetric Exit Signal & Triangulation Console */}
      <div className="bg-[#0e1a27] border border-cyan-500/35 rounded-lg p-2.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold">
            EXIT SIGNAL TELEMETRY
          </span>
          <span className="text-[10px] text-amber-300 font-bold">
            RANGE {detRange} JUMPS
          </span>
        </div>
        <div className="text-[10px] text-slate-300">
          <span className="text-cyan-200 font-bold">
            Lv.{exp.systems.sensors} {sensorTier.name}
          </span>
          {canAutoFilterGhostEchoes(exp) && (
            <span className="ml-1.5 text-emerald-300 font-bold">
              · Ghost Filter ON
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 text-[10px] bg-[#070c12] border border-slate-800 rounded px-2 py-1">
          <span className="text-slate-300">
            {zone
              ? `${exp.exitSignal.triangulationReadings.length} logged — spread: ${zone.spreadLabel}`
              : `${exp.exitSignal.triangulationReadings.length}/3 readings logged for zone`}
          </span>
          {zone && (
            <span
              className={`font-bold ${
                zone.tightLock ? 'text-amber-300' : 'text-cyan-300'
              }`}>
              {zone.candidateNodeIds.length} cand.
            </span>
          )}
        </div>
        <button
          type="button"
          disabled={
            isWarping ||
            alreadyLoggedCurrent ||
            exp.resources.supplies < 1 ||
            Boolean(exp.activeEvent) ||
            Boolean(exp.activeEncounter)
          }
          onClick={onLogReading}
          className="w-full min-h-[40px] px-2.5 py-1.5 rounded border border-cyan-400/70 bg-cyan-950/75 hover:bg-cyan-900/80 text-cyan-100 font-bold text-[11px] flex items-center justify-between gap-2 disabled:opacity-40">
          <span>
            {alreadyLoggedCurrent
              ? '✓ READING LOGGED HERE'
              : 'LOG TRIANGULATION READING'}
          </span>
          <span className="text-amber-300 shrink-0">
            {alreadyLoggedCurrent
              ? '+DATA'
              : exp.shipId === 'wraith' || exp.shipId === 'nightshade'
                ? '-1 SUP (STEALTH)'
                : '-1 SUP'}
          </span>
        </button>
      </div>

      {/* Connecting Wormhole Telemetry & Actions */}
      {connectingEdge && (
        <div
          className="bg-[#0e1a27] border rounded-lg p-3 flex flex-col gap-2.5"
          style={{borderColor: `${ship.accentColor}55`}}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">
              WORMHOLE LINK TELEMETRY
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                connectingEdge.collapsed
                  ? 'bg-red-950 text-red-300 border border-red-500/50'
                  : !connectingEdge.surveyed
                    ? 'bg-slate-800 text-slate-300 border border-slate-600'
                    : connectingEdge.stability === 'collapsing'
                      ? 'bg-red-950 text-red-300 border border-red-500/50'
                      : connectingEdge.stability === 'decaying'
                        ? 'bg-amber-950 text-amber-300 border border-amber-500/50'
                        : 'bg-cyan-950 text-cyan-300 border border-cyan-500/50'
              }`}>
              {connectingEdge.collapsed
                ? 'COLLAPSED'
                : !connectingEdge.surveyed
                  ? 'UNSURVEYED ?'
                  : connectingEdge.stability}
            </span>
          </div>

          {connectingEdge.surveyed ? (
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="bg-[#070c12] px-2 py-1 rounded border border-slate-800">
                <span className="text-slate-400">Flow:</span>{' '}
                <span className="text-cyan-200 font-semibold">
                  {connectingEdge.directed ? 'One-Way →' : 'Two-Way ⇄'}
                </span>
              </div>
              <div className="bg-[#070c12] px-2 py-1 rounded border border-slate-800">
                <span className="text-slate-400">Hazard:</span>{' '}
                <span
                  className={
                    connectingEdge.hazard === 'none'
                      ? 'text-emerald-300 font-semibold'
                      : 'text-red-300 font-semibold'
                  }>
                  {connectingEdge.hazard === 'none'
                    ? 'Clear'
                    : connectingEdge.hazard.replace('_', ' ')}
                </span>
              </div>
              <div className="bg-[#070c12] px-2 py-1 rounded border border-slate-800">
                <span className="text-slate-400">Fuel:</span>{' '}
                <span
                  className={
                    hasEnoughFuel
                      ? 'text-amber-300 font-bold'
                      : 'text-red-400 font-bold'
                  }>
                  -{fuelNeeded}
                </span>
                {strainChancePct > 0 && (
                  <span
                    title="Heavy hull: 25% chance to use 1 extra fuel per jump. Engines upgrades reduce strain by 5% per level (min 10%)."
                    className="text-[9px] text-amber-300/90 ml-1">
                    ({strainChancePct}% +1)
                  </span>
                )}
              </div>
              <div className="bg-[#070c12] px-2 py-1 rounded border border-slate-800">
                <span className="text-slate-400">Supplies:</span>{' '}
                <span
                  className={
                    lowSuppliesWarn
                      ? 'text-red-400 font-bold'
                      : overcap
                        ? 'text-amber-300 font-bold'
                        : 'text-emerald-300 font-bold'
                  }>
                  -{supplyNeeded}
                  {overcap ? ' (+25%)' : ''}
                </span>
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-slate-300 bg-[#070c12] px-2.5 py-2 rounded border border-slate-800">
              Blind Jump Estimate:{' '}
              <span className="text-amber-300 font-bold">
                -{fuelNeeded} Fuel
                {strainChancePct > 0 ? ` (${strainChancePct}% +1)` : ''}
              </span>
              ,{' '}
              <span
                className={
                  overcap
                    ? 'text-amber-300 font-bold'
                    : 'text-emerald-300 font-bold'
                }>
                -{supplyNeeded} Supplies{overcap ? ' (+25% Overcap)' : ''}
              </span>
              . Hazards &amp; stability unknown until probed.
            </div>
          )}

          {overcap && (
            <div className="text-[10px] text-amber-200 bg-amber-950/70 border border-amber-400/60 rounded px-2 py-1">
              ⚠ OVERCAPACITY: +6 cramped Stress on all crew &amp; +25% Supply
              burn on jump!
            </div>
          )}

          {connectingEdge.singleUse &&
            connectingEdge.surveyed &&
            !connectingEdge.collapsed && (
              <div className="text-[10px] text-amber-300 bg-amber-950/50 border border-amber-500/40 rounded px-2 py-1">
                ⚠ Single-use corridor: collapses immediately after transit.
              </div>
            )}

          {strainChancePct > 0 && (
            <div
              title="Heavy hull: 25% chance to use 1 extra fuel per jump. Engines upgrades reduce strain by 5% per level (min 10%)."
              className="text-[10px] text-amber-300 bg-amber-950/50 border border-amber-500/40 rounded px-2 py-1">
              ⚖ Heavy hull strain: {strainChancePct}% chance for +1 extra fuel
              (Engines Lv.{exp.systems.propulsion}; -5%/lv, min 10%).
            </div>
          )}

          {connectingEdge.surveyed &&
            connectingEdge.hazard === 'radiation' &&
            ship.modifiers.radiationHazardMult > 1 && (
              <div className="text-[10px] text-red-200 bg-red-950/60 border border-red-500/50 rounded px-2 py-1">
                ☢ Specter Electronics Alert: Radiation deals 2x Crew HP &amp; Stress!
              </div>
            )}

          {strandingRisk && (
            <div className="text-[10px] text-amber-200 bg-amber-950/60 border border-amber-500/50 rounded px-2 py-1">
              ⚠ Low Fuel Warning: {exp.resources.fuel - fuelNeeded} Fuel
              remaining after jump.
            </div>
          )}

          {lowSuppliesWarn && (
            <div className="text-[10px] text-red-200 bg-red-950/60 border border-red-500/50 rounded px-2 py-1">
              ⚠ Ration Deficit: Jumping at 0 supplies inflicts crew HP loss
              &amp; stress.
            </div>
          )}

          {!traversal.allowed && (
            <div className="text-[10px] text-red-300 bg-red-950/60 border border-red-500/40 rounded px-2 py-1">
              ✖ {traversal.reason}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              disabled={
                isWarping ||
                connectingEdge.collapsed ||
                connectingEdge.surveyed ||
                exp.resources.probes <= 0
              }
              onClick={() => onLaunchProbe(connectingEdge.id)}
              className="min-h-[44px] px-2.5 py-2 rounded border font-bold text-[11px] transition-colors flex items-center justify-center gap-1.5 bg-cyan-950/80 border-cyan-400/70 text-cyan-100 hover:bg-cyan-800/80 disabled:opacity-40 disabled:cursor-not-allowed">
              <Sparkles size={14} />
              <span>PROBE ({exp.resources.probes})</span>
            </button>

            <button
              type="button"
              disabled={isWarping || !traversal.allowed || !hasEnoughFuel}
              onClick={() => {
                if (traversal.targetNodeId) {
                  onEngageJump(connectingEdge.id, traversal.targetNodeId);
                }
              }}
              style={{
                backgroundColor:
                  !isWarping && traversal.allowed && hasEnoughFuel
                    ? ship.accentColor
                    : undefined,
              }}
              className="min-h-[44px] px-2.5 py-2 rounded border border-white/20 font-black text-[11px] transition-colors flex items-center justify-center gap-1.5 bg-slate-800 text-slate-950 hover:brightness-110 disabled:text-slate-300 disabled:opacity-65 disabled:cursor-not-allowed">
              {!isWarping && traversal.allowed && hasEnoughFuel && (
                <Zap size={14} />
              )}
              <span className="truncate">
                {connectingEdge.collapsed
                  ? 'COLLAPSED'
                  : !traversal.allowed
                    ? 'ONE-WAY BLOCKED'
                    : !hasEnoughFuel
                      ? `NEED ${fuelNeeded} FUEL`
                      : `JUMP (-${fuelNeeded}F)`}
              </span>
            </button>
          </div>

          {/* Vanguard Sensor-Head Missile Perk Button */}
          {ship.modifiers.sensorHeadMissiles && !connectingEdge.collapsed && !connectingEdge.surveyed && (
            <button
              type="button"
              disabled={isWarping || !canFireSensorMissile}
              onClick={() => onLaunchSensorMissile(connectingEdge.id)}
              className="w-full min-h-[44px] px-2.5 py-1.5 rounded border border-orange-400/80 bg-orange-950/60 hover:bg-orange-900/70 text-orange-100 font-bold text-[11px] flex items-center justify-between gap-2 disabled:opacity-40">
              <span>🚀 SENSOR-HEAD MISSILE (+1 HOP SCAN)</span>
              <span className="text-orange-300 font-black shrink-0">
                -1 MSL ({exp.resources.missiles})
              </span>
            </button>
          )}

          {/* Scout Drone Star-Chart Recon Launch Button */}
          {availableScoutDrone && !connectingEdge.collapsed && onLaunchScoutDrone && (
            <button
              type="button"
              disabled={isWarping || !canLaunchScoutHere}
              title="Launch Scout Drone to reveal system, wormhole stability, Exit Signal & hidden sites. Returns after 1 jump if safe; destroyed if collapsing or hostiles lurk!"
              onClick={() =>
                onLaunchScoutDrone(
                  connectingEdge.id,
                  availableScoutDrone.instance.instanceId,
                )
              }
              className="w-full min-h-[44px] px-2.5 py-1.5 rounded border border-teal-400/85 bg-teal-950/65 hover:bg-teal-900/75 text-teal-100 font-bold text-[11px] flex items-center justify-between gap-2 disabled:opacity-40">
              <span className="flex items-center gap-1.5 min-w-0">
                <DroneArt
                  droneId="scout_drone"
                  variant="sprite"
                  tier={availableScoutDrone.instance.tier}
                  state="active"
                  className="w-6 h-6 shrink-0"
                />
                <span className="truncate">LAUNCH SCOUT DRONE (RECON)</span>
              </span>
              <span className="text-cyan-300 font-black text-[10px] shrink-0">
                RETURNS 1J
              </span>
            </button>
          )}
        </div>
      )}

      {!connectingEdge && !isCurrent && (
        <div className="text-[11px] text-slate-400 bg-[#0b131d] border border-slate-800 rounded-lg p-2.5">
          Not directly connected to{' '}
          {getVesselDisplayName(exp.shipId, exp.customShipName, exp.modularDesign)}.
          Chart a route via an adjacent ringed system first.
        </div>
      )}

      {/* Player Cartographer Tags & Notes */}
      {!isRumored && (
        <div className="bg-[#0b131d] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
            NAVIGATOR ANNOTATIONS
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_NODE_TAGS.map((tag) => {
              const active = selectedNode.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onToggleTag(selectedNode.id, tag)}
                  className={`px-2 py-1 rounded text-[10px] font-semibold border transition-colors ${
                    active
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : 'bg-[#070c12] border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}>
                  {active ? `✓ ${tag}` : `+ ${tag}`}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={selectedNode.note}
            onChange={(e) => onChangeNote(selectedNode.id, e.target.value)}
            placeholder="Add sector breadcrumb note..."
            className="w-full bg-[#070c12] border border-slate-700 focus:border-cyan-400 outline-none rounded px-2 py-1.5 text-[11px] text-slate-200 placeholder:text-slate-500"
          />
        </div>
      )}
    </div>
  );
}

interface CrewRosterProps {
  exp: ExpeditionState;
  onAssignStation: (crewId: string, station: StationKey) => void;
  onRenameCaptain?: (name: string) => void;
}

export function CrewRosterPanel({
  exp,
  onAssignStation,
  onRenameCaptain,
}: CrewRosterProps) {
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const [viewMode, setViewMode] = useState<'roster' | 'compare' | 'log'>(
    'roster',
  );
  const [editingCaptainId, setEditingCaptainId] = useState<string | null>(null);
  const [captainNameDraft, setCaptainNameDraft] = useState<string>('');
  const living = getLivingCrew(exp);
  const maxCap = getMaxCrewCapacity(exp);
  const overcap = isOvercapacity(exp);
  const totalWages = living.reduce((acc, c) => acc + (c.wage ?? 4), 0);

  const [cmpAId, setCmpAId] = useState<string>(living[0]?.id ?? '');
  const [cmpBId, setCmpBId] = useState<string>(
    living[1]?.id ?? living[0]?.id ?? '',
  );

  const cmpA = living.find((c) => c.id === cmpAId) ?? living[0] ?? null;
  const cmpB =
    living.find((c) => c.id === cmpBId) ??
    living.find((c) => c.id !== cmpA?.id) ??
    cmpA;

  return (
    <div className="flex flex-col gap-2.5 text-xs font-mono">
      {/* Capacity Header & Payroll Readout */}
      <div className="bg-[#0e1a27] border border-slate-700/80 rounded-lg p-2 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <InfoTooltip
              title={STAT_TOOLTIPS.capacity.title}
              text={STAT_TOOLTIPS.capacity.text}
              label={
                <span className="text-xs font-black text-cyan-200">
                  Crew {living.length}/{maxCap}
                </span>
              }
            />
            {overcap && (
              <InfoTooltip
                title={STAT_TOOLTIPS.overcapacity.title}
                text={STAT_TOOLTIPS.overcapacity.text}
                label={`OVERCAPACITY (${living.length}/${maxCap})`}
                className="px-1.5 py-0.5 rounded bg-red-950/90 border border-amber-400 text-amber-200 text-[9px] font-black animate-pulse"
              />
            )}
          </div>
          <InfoTooltip
            title={STAT_TOOLTIPS.wage.title}
            text={STAT_TOOLTIPS.wage.text}
            label={
              <span className="text-[10px] text-amber-300 font-bold">
                Payroll: {totalWages}S/dock
              </span>
            }
          />
        </div>

        {/* 3 Sub-Tabs: ROSTER / COMPARE / CREW LOG */}
        <div className="grid grid-cols-3 gap-1 bg-[#070c12] p-0.5 rounded border border-slate-800">
          {(
            [
              {id: 'roster', label: 'ROSTER'},
              {id: 'compare', label: 'COMPARE'},
              {id: 'log', label: `LOG (${exp.crewLog?.length ?? 0})`},
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setViewMode(t.id)}
              style={
                viewMode === t.id
                  ? {backgroundColor: ship.accentColor, color: '#020617'}
                  : undefined
              }
              className={`min-h-[34px] rounded font-black text-[10px] transition-colors ${
                viewMode === t.id
                  ? ''
                  : 'text-slate-300 hover:bg-slate-900'
              }`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* =================================================================
          SUB-TAB 1: ROSTER
         ================================================================= */}
      {viewMode === 'roster' && (
        <>
          <div className="text-[10px] text-slate-400 bg-[#0b131d] border border-slate-800 rounded px-2.5 py-1.5 leading-snug">
            Tap any stat, skill, or trait pill for tooltips. Stations can hold
            multiple crew (enabling <span className="text-cyan-300">Mentor</span>{' '}
            +50% XP &amp; <span className="text-emerald-300">Optimist</span>{' '}
            calm).
          </div>

          {exp.crew.map((member) => {
            const hpPct = Math.round((member.hp / Math.max(1, member.maxHp)) * 100);
            const stressColor =
              member.stress >= 70
                ? 'bg-red-500'
                : member.stress >= 45
                  ? 'bg-amber-500'
                  : 'bg-cyan-400';
            const loyaltyVal = member.loyalty ?? 70;
            const loyaltyColor =
              loyaltyVal >= 80
                ? 'bg-emerald-400'
                : loyaltyVal < 30
                  ? 'bg-rose-500'
                  : 'bg-cyan-400';

            const isInjuredEngineer =
              ship.modifiers.reactorOverheatRisk &&
              member.alive &&
              (member.station === 'propulsion' || member.skills.mechanics >= 3) &&
              member.hp < member.maxHp * 0.7;

            const isDegradedSensorOp =
              member.alive &&
              member.station === 'sensors' &&
              (member.stress >= 65 || member.hp < member.maxHp * 0.5);

            const isBoostedSensorOp =
              member.alive &&
              member.station === 'sensors' &&
              !isDegradedSensorOp &&
              member.skills.science >= 3;

            const hasMentorHere =
              member.alive &&
              member.station !== 'unassigned' &&
              living.some(
                (other) =>
                  other.id !== member.id &&
                  other.station === member.station &&
                  hasPersonality(other, 'mentor'),
              );

            return (
              <div
                key={member.id}
                className={`rounded-lg border p-2.5 flex flex-col gap-2 ${
                  member.alive
                    ? 'bg-[#0e1a27] border-slate-700/80'
                    : 'bg-red-950/20 border-red-900/40 opacity-60'
                }`}>
                {/* Header Row: Portrait + Identity + Station Dropdown */}
                <div className="flex items-start gap-2">
                  <CrewPortrait
                    species={member.species}
                    seed={member.portraitSeed || member.id}
                    hpPct={hpPct}
                    stress={member.stress}
                    alive={member.alive}
                    size={44}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {member.isCaptain && (
                          <span
                            title="Ship Captain"
                            className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase tracking-wider shrink-0">
                            CPT
                          </span>
                        )}
                        <div className="font-bold text-slate-100 text-xs truncate">
                          {member.name} {!member.alive && '(KIA)'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {member.isCaptain &&
                          onRenameCaptain &&
                          editingCaptainId !== member.id && (
                            <button
                              type="button"
                              title="Rename Captain"
                              aria-label="Rename Captain"
                              onClick={() => {
                                setCaptainNameDraft(member.name);
                                setEditingCaptainId(member.id);
                              }}
                              className="min-h-[34px] px-2 rounded border border-cyan-500/55 bg-[#070c12] hover:bg-cyan-950/60 hover:border-cyan-300 text-cyan-200 text-[10px] font-bold flex items-center gap-1">
                              <span aria-hidden="true">✎</span>
                              <span>Rename</span>
                            </button>
                          )}
                        {member.alive && (
                          <InfoTooltip
                            title={STAT_TOOLTIPS.wage.title}
                            text={STAT_TOOLTIPS.wage.text}
                            label={`${member.wage ?? 4}S`}
                            className="text-[10px] font-bold text-amber-300 bg-[#070c12] border border-amber-500/35 px-1.5 py-0.2 rounded shrink-0"
                          />
                        )}
                      </div>
                    </div>
                    <div className="text-[10px] text-cyan-300/90 truncate">
                      {member.species} · {member.background}
                    </div>
                    {member.alive && (
                      <div className="mt-1 flex items-center gap-1.5">
                        <select
                          aria-label={`Station for ${member.name}`}
                          value={member.station}
                          onChange={(e) =>
                            onAssignStation(
                              member.id,
                              e.target.value as StationKey,
                            )
                          }
                          className="bg-[#070c12] border border-cyan-500/50 text-cyan-200 rounded px-1.5 py-0.5 text-[10px] font-bold outline-none min-h-[28px]">
                          {STATION_LIST.map((st) => (
                            <option key={st} value={st}>
                              {STATION_META[st].label}
                            </option>
                          ))}
                        </select>
                        {hasMentorHere && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950/70 border border-cyan-400/50 text-cyan-200 font-bold">
                            +50% XP
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {member.isCaptain &&
                  onRenameCaptain &&
                  editingCaptainId === member.id && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onRenameCaptain(captainNameDraft);
                        setEditingCaptainId(null);
                      }}
                      className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-800">
                      <input
                        type="text"
                        autoFocus
                        aria-label="New Captain Name"
                        maxLength={MAX_CAPTAIN_NAME_LEN}
                        value={captainNameDraft}
                        onChange={(e) => setCaptainNameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.stopPropagation();
                            setEditingCaptainId(null);
                          }
                        }}
                        placeholder="Captain Name"
                        className="flex-1 min-w-[120px] min-h-[44px] bg-[#070c12] border border-cyan-400/80 focus:border-cyan-300 outline-none rounded-lg px-2.5 text-xs font-bold text-cyan-100"
                      />
                      <button
                        type="submit"
                        className="min-h-[44px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs shrink-0">
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCaptainId(null)}
                        className="min-h-[44px] px-2.5 rounded-lg bg-[#070c12] border border-slate-700 text-slate-300 hover:text-white font-bold text-xs shrink-0">
                        Cancel
                      </button>
                    </form>
                  )}

                {member.alive && (
                  <>
                    {/* 3 Compact Bars: Health, Stress, Loyalty */}
                    <div className="grid grid-cols-3 gap-1.5 text-[9px]">
                      <div>
                        <div className="flex justify-between text-slate-300 mb-0.5">
                          <InfoTooltip
                            title={STAT_TOOLTIPS.health.title}
                            text={STAT_TOOLTIPS.health.text}
                            label="HP"
                          />
                          <span
                            className={
                              isInjuredEngineer
                                ? 'text-amber-300 font-bold'
                                : ''
                            }>
                            {member.hp}/{member.maxHp}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 transition-all"
                            style={{width: `${hpPct}%`}}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-slate-300 mb-0.5">
                          <InfoTooltip
                            title={STAT_TOOLTIPS.stress.title}
                            text={STAT_TOOLTIPS.stress.text}
                            label="STR"
                          />
                          <span>{member.stress}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
                          <div
                            className={`h-full transition-all ${stressColor}`}
                            style={{width: `${member.stress}%`}}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-slate-300 mb-0.5">
                          <InfoTooltip
                            title={STAT_TOOLTIPS.loyalty.title}
                            text={STAT_TOOLTIPS.loyalty.text}
                            label="LOY"
                          />
                          <span
                            className={
                              loyaltyVal >= 80
                                ? 'text-emerald-300 font-bold'
                                : loyaltyVal < 30
                                  ? 'text-rose-400 font-bold'
                                  : ''
                            }>
                            {loyaltyVal}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
                          <div
                            className={`h-full transition-all ${loyaltyColor}`}
                            style={{width: `${loyaltyVal}%`}}
                          />
                        </div>
                      </div>
                    </div>

                    {loyaltyVal < 30 && (
                      <div className="text-[9px] px-2 py-0.5 rounded bg-rose-950/75 border border-rose-500/60 text-rose-200 font-bold">
                        ⚠ Low Loyalty ({loyaltyVal}): May refuse risky orders,
                        demand raises, or desert at next station!
                      </div>
                    )}
                    {loyaltyVal >= 80 && (
                      <div className="text-[9px] px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/50 text-emerald-200 font-bold">
                        ★ High Loyalty ({loyaltyVal}): 35% Heroic Action chance on
                        failed checks!
                      </div>
                    )}

                    {isInjuredEngineer && (
                      <div className="text-[9px] px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/50 text-amber-200">
                        ⚠ Below 70% HP: Rail Cannon carries 40% Reactor Overheat
                        risk!
                      </div>
                    )}

                    {isDegradedSensorOp && (
                      <div className="text-[9px] px-2 py-0.5 rounded bg-amber-950/70 border border-amber-500/60 text-amber-200">
                        ? High stress/injury on Sensors: Exit Signal readings
                        may be noisy!
                      </div>
                    )}

                    {isBoostedSensorOp && (
                      <div className="text-[9px] px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/50 text-cyan-200">
                        ★ Science {member.skills.science} on Sensors:{' '}
                        {member.skills.science >= 4
                          ? 'Auto-flags Ghost Echoes & stabilizes receiver'
                          : 'Eliminates Lv.1 wobble & +1 jump range'}
                      </div>
                    )}

                    {/* 6 Skills Grid with Tooltips */}
                    <div className="grid grid-cols-3 gap-1 text-[10px]">
                      {SKILL_LIST.map((sk) => (
                        <div
                          key={sk}
                          className="bg-[#070c12] border border-slate-800 rounded px-1.5 py-0.5 flex items-center justify-between">
                          <InfoTooltip
                            title={SKILL_LABELS[sk]}
                            text={SKILL_TOOLTIPS[sk]}
                            label={
                              <span className="text-slate-400">
                                {SKILL_LABELS[sk].slice(0, 3).toUpperCase()}
                              </span>
                            }
                          />
                          <span className="text-cyan-300 font-bold">
                            {member.skills[sk]}
                            {member.xp[sk] > 0 && (
                              <span className="text-amber-400 ml-0.5">·</span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Specialist Traits, Personality Traits, Exposed Hidden Traits, Quirks & Bonds */}
                    <div className="flex flex-wrap gap-1">
                      {(member.traits ?? []).map((tr) => (
                        <InfoTooltip
                          key={tr.id}
                          title={tr.label}
                          text={tr.description}
                          label={`★ ${tr.label}`}
                          style={{
                            borderColor: `${ship.accentColor}66`,
                            color: ship.accentColor,
                          }}
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#070c12] border"
                        />
                      ))}
                      {(member.personalityTraits ?? []).map((ptId) => {
                        const def = PERSONALITY_TRAITS[ptId];
                        if (!def) return null;
                        return (
                          <InfoTooltip
                            key={ptId}
                            title={def.label}
                            text={def.detail}
                            label={def.label}
                            style={{
                              borderColor: `${def.color}66`,
                              color: def.color,
                            }}
                            className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#070c12] border"
                          />
                        );
                      })}
                      {member.hiddenTrait && member.hiddenTraitRevealed && (
                        <InfoTooltip
                          title={`EXPOSED RISK: ${HIDDEN_TRAITS[member.hiddenTrait].label}`}
                          text={HIDDEN_TRAITS[member.hiddenTrait].detail}
                          label={`⚠ ${HIDDEN_TRAITS[member.hiddenTrait].label.toUpperCase()}`}
                          className="px-1.5 py-0.5 rounded text-[9px] font-black bg-red-950/90 border border-red-500 text-red-200"
                        />
                      )}
                      {member.quirks.map((q) => (
                        <InfoTooltip
                          key={q}
                          title={`Stress Quirk: ${QUIRK_META[q].label}`}
                          text={QUIRK_META[q].description}
                          label={`! ${QUIRK_META[q].label}`}
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-950/70 border border-red-500/50 text-red-200"
                        />
                      ))}
                      {member.relationships.map((r, i) => {
                        const mate = exp.crew.find((c) => c.id === r.targetId);
                        return (
                          <InfoTooltip
                            key={i}
                            title={
                              r.type === 'bond'
                                ? `Bonded with ${mate?.name ?? 'Crewmate'}`
                                : `Clashes with ${mate?.name ?? 'Crewmate'}`
                            }
                            text={r.label}
                            label={`${r.type === 'bond' ? '♦' : '⚡'} ${
                              mate?.name.split(' ')[0] ?? r.type
                            }`}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
                              r.type === 'bond'
                                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                                : 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </>
      )}

      {/* =================================================================
          SUB-TAB 2: 2-CREW SIDE-BY-SIDE COMPARE MODE
         ================================================================= */}
      {viewMode === 'compare' && (
        <div className="flex flex-col gap-2.5">
          {living.length < 2 ? (
            <div className="bg-[#0e1a27] border border-slate-800 rounded-lg p-3 text-[11px] text-slate-400">
              Need at least 2 living crew members to compare side-by-side.
            </div>
          ) : (
            cmpA &&
            cmpB && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Compare Crew A"
                    value={cmpA.id}
                    onChange={(e) => setCmpAId(e.target.value)}
                    className="bg-[#070c12] border border-cyan-500/55 text-cyan-200 rounded px-2 py-1.5 text-[11px] font-bold min-h-[38px]">
                    {living.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Compare Crew B"
                    value={cmpB.id}
                    onChange={(e) => setCmpBId(e.target.value)}
                    className="bg-[#070c12] border border-amber-500/55 text-amber-200 rounded px-2 py-1.5 text-[11px] font-bold min-h-[38px]">
                    {living.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Portraits & Core Stats */}
                <div className="grid grid-cols-2 gap-2">
                  {[cmpA, cmpB].map((m, idx) => (
                    <div
                      key={`${m.id}-${idx}`}
                      className={`bg-[#0e1a27] border rounded-lg p-2 flex flex-col items-center text-center gap-1 ${
                        idx === 0
                          ? 'border-cyan-500/45'
                          : 'border-amber-500/45'
                      }`}>
                      <CrewPortrait
                        species={m.species}
                        seed={m.portraitSeed || m.id}
                        hpPct={Math.round((m.hp / m.maxHp) * 100)}
                        stress={m.stress}
                        size={48}
                      />
                      <div className="flex items-center justify-center gap-1 w-full min-w-0">
                        {m.isCaptain && (
                          <span
                            title="Ship Captain"
                            className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 text-[8px] font-black uppercase shrink-0">
                            CPT
                          </span>
                        )}
                        <span className="text-[11px] font-black text-slate-100 truncate">
                          {m.name}
                        </span>
                      </div>
                      <div className="text-[9px] text-cyan-300 truncate w-full">
                        {m.species} · {STATION_META[m.station].label}
                      </div>
                      <div className="w-full grid grid-cols-2 gap-1 text-[9px] bg-[#070c12] rounded p-1 border border-slate-800">
                        <span className="text-emerald-300">
                          HP {m.hp}/{m.maxHp}
                        </span>
                        <span className="text-amber-300">STR {m.stress}%</span>
                        <span className="text-cyan-300">LOY {m.loyalty}</span>
                        <span className="text-amber-200">{m.wage}S/dock</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Side-by-Side 6-Skill Delta Table */}
                <div className="bg-[#0e1a27] border border-slate-700/80 rounded-lg p-2 flex flex-col gap-1 text-[10px]">
                  <div className="grid grid-cols-3 text-[9px] font-bold text-slate-400 uppercase border-b border-slate-800 pb-1">
                    <span>{cmpA.name.split(' ')[0]}</span>
                    <span className="text-center">SKILL</span>
                    <span className="text-right">
                      {cmpB.name.split(' ')[0]}
                    </span>
                  </div>
                  {SKILL_LIST.map((sk) => {
                    const aVal = cmpA.skills[sk];
                    const bVal = cmpB.skills[sk];
                    const diffA = aVal - bVal;
                    const diffB = bVal - aVal;
                    return (
                      <div
                        key={sk}
                        className="grid grid-cols-3 items-center py-0.5 border-b border-slate-800/60 last:border-0">
                        <span className="font-bold text-cyan-200">
                          Lv.{aVal}{' '}
                          {diffA !== 0 && (
                            <span
                              className={
                                diffA > 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }>
                              ({diffA > 0 ? `+${diffA}` : diffA})
                            </span>
                          )}
                        </span>
                        <span className="text-center text-slate-400 font-semibold">
                          {SKILL_LABELS[sk].slice(0, 3).toUpperCase()}
                        </span>
                        <span className="text-right font-bold text-amber-200">
                          {diffB !== 0 && (
                            <span
                              className={
                                diffB > 0
                                  ? 'text-emerald-400 mr-1'
                                  : 'text-rose-400 mr-1'
                              }>
                              ({diffB > 0 ? `+${diffB}` : diffB})
                            </span>
                          )}
                          Lv.{bVal}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Traits & Quirks Comparison */}
                <div className="grid grid-cols-2 gap-2 text-[9px]">
                  {[cmpA, cmpB].map((m, idx) => (
                    <div
                      key={`tr-${m.id}-${idx}`}
                      className="bg-[#070c12] border border-slate-800 rounded-lg p-2 flex flex-wrap gap-1 content-start">
                      {(m.personalityTraits ?? []).map((pt) => (
                        <span
                          key={pt}
                          style={{
                            borderColor: `${PERSONALITY_TRAITS[pt].color}66`,
                            color: PERSONALITY_TRAITS[pt].color,
                          }}
                          className="px-1.5 py-0.5 rounded border font-bold">
                          {PERSONALITY_TRAITS[pt].label}
                        </span>
                      ))}
                      {(m.traits ?? []).map((tr) => (
                        <span
                          key={tr.id}
                          className="px-1.5 py-0.5 rounded border border-cyan-500/50 text-cyan-200 font-bold">
                          ★ {tr.label}
                        </span>
                      ))}
                      {m.quirks.map((q) => (
                        <span
                          key={q}
                          className="px-1.5 py-0.5 rounded border border-red-500/60 text-red-200 font-bold">
                          ! {QUIRK_META[q].label}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </>
            )
          )}
        </div>
      )}

      {/* =================================================================
          SUB-TAB 3: CHRONOLOGICAL CREW LOG
         ================================================================= */}
      {viewMode === 'log' && (
        <div className="flex flex-col gap-1.5">
          {!exp.crewLog || exp.crewLog.length === 0 ? (
            <div className="bg-[#0e1a27] border border-slate-800 rounded-lg p-3 text-[11px] text-slate-400">
              No crew log entries recorded yet.
            </div>
          ) : (
            exp.crewLog.map((entry) => {
              const meta = CREW_LOG_BADGE_META[entry.kind];
              return (
                <div
                  key={entry.id}
                  className="bg-[#0e1a27] border border-slate-800 rounded-lg p-2 flex flex-col gap-1 text-[10px]">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`px-1.5 py-0.2 rounded border text-[9px] font-black shrink-0 ${meta.cls}`}>
                        {meta.label}
                      </span>
                      <span className="font-bold text-slate-100 truncate">
                        {entry.crewName}
                      </span>
                    </div>
                    <span className="text-[9px] text-slate-500 shrink-0">
                      S{entry.sector}·T{entry.turn}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-snug">{entry.text}</p>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

interface ShipUpgradesProps {
  exp: ExpeditionState;
  reducedMotion?: boolean;
  onRenameShip?: (name: string) => void;
  onUpgrade: (key: UpgradeKey) => void;
  onEmergencyAction: (action: EmergencyAction) => void;
  onUnlockResearch: (id: ResearchId, payWith: 'data' | 'scrap') => void;
  onAdjustPower: (system: PowerSystemKey, delta: number) => void;
  onToggleHardpointPower: (hardpointId: string) => void;
  onActivateBattery: () => void;
  onEquipFromCargo: (instanceId: string, hardpointId: string) => void;
  onUnequipToCargo: (hardpointId: string) => void;
  onSellFromCargo: (instanceId: string) => void;
  onSellDroneFromHold?: (instanceId: string) => void;
  onLaunchDroneOutOfCombat?: (instanceId: string) => void;
  onRecallDroneOutOfCombat?: (instanceId: string) => void;
  onUpgradeHardpoint: (hardpointId: string) => void;
  onInstallExtraHardpoint: () => void;
  onSwitchStance?: (stance: ShipStanceId) => void;
}

export function ShipUpgradesPanel({
  exp,
  reducedMotion = false,
  onRenameShip,
  onUpgrade,
  onEmergencyAction,
  onUnlockResearch,
  onAdjustPower,
  onToggleHardpointPower,
  onActivateBattery,
  onEquipFromCargo,
  onUnequipToCargo,
  onSellFromCargo,
  onSellDroneFromHold,
  onLaunchDroneOutOfCombat,
  onRecallDroneOutOfCombat,
  onUpgradeHardpoint,
  onInstallExtraHardpoint,
  onSwitchStance,
}: ShipUpgradesProps) {
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const vesselName = getVesselDisplayName(
    exp.shipId,
    exp.customShipName,
    exp.modularDesign,
  );
  const [subTab, setSubTab] = useState<'loadout' | 'systems' | 'research'>(
    'loadout',
  );
  const [editingSysShipName, setEditingSysShipName] = useState(false);
  const [sysShipNameDraft, setSysShipNameDraft] = useState(vesselName);
  const unlockedCount = exp.exitSignal.unlockedResearch.length;
  const activeSensorTier =
    SENSOR_TIER_INFO[Math.max(1, Math.min(5, exp.systems.sensors))] ??
    SENSOR_TIER_INFO[1];
  const nextSensorTier = SENSOR_TIER_INFO[exp.systems.sensors + 1];

  return (
    <div className="flex flex-col gap-3 text-xs font-mono">
      {exp.shipId === 'shardwing' && onSwitchStance && (
        <ShardwingStanceSwitcher
          activeStance={exp.activeStance}
          inCombat={false}
          onSelectStance={onSwitchStance}
        />
      )}

      {/* Compact 3-Tab Ship Selector: LOADOUT & PWR / SYSTEMS / RESEARCH */}
      <div className="grid grid-cols-3 gap-1 bg-[#070c12] p-1 rounded-lg border border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab('loadout')}
          style={
            subTab === 'loadout'
              ? {backgroundColor: ship.accentColor, color: '#020617'}
              : undefined
          }
          className={`min-h-[36px] rounded font-black text-[10px] transition-colors ${
            subTab === 'loadout'
              ? ''
              : 'text-amber-200 hover:bg-slate-900'
          }`}>
          LOADOUT/PWR
        </button>
        <button
          type="button"
          onClick={() => setSubTab('systems')}
          style={
            subTab === 'systems'
              ? {backgroundColor: ship.accentColor, color: '#020617'}
              : undefined
          }
          className={`min-h-[36px] rounded font-black text-[10px] transition-colors ${
            subTab === 'systems'
              ? ''
              : 'text-slate-300 hover:bg-slate-900'
          }`}>
          SYSTEMS
        </button>
        <button
          type="button"
          onClick={() => setSubTab('research')}
          style={
            subTab === 'research'
              ? {backgroundColor: '#22d3ee', color: '#020617'}
              : undefined
          }
          className={`min-h-[36px] rounded font-black text-[10px] transition-colors flex items-center justify-center gap-1 ${
            subTab === 'research'
              ? ''
              : 'text-cyan-200 hover:bg-slate-900'
          }`}>
          <span>LAB ({unlockedCount}/4)</span>
        </button>
      </div>

      {subTab === 'loadout' ? (
        <ShipLoadoutPanel
          exp={exp}
          reducedMotion={reducedMotion}
          onRenameShip={onRenameShip}
          onAdjustPower={onAdjustPower}
          onToggleHardpointPower={onToggleHardpointPower}
          onActivateBattery={onActivateBattery}
          onEquipFromCargo={onEquipFromCargo}
          onUnequipToCargo={onUnequipToCargo}
          onSellFromCargo={onSellFromCargo}
          onSellDroneFromHold={onSellDroneFromHold}
          onLaunchDroneOutOfCombat={onLaunchDroneOutOfCombat}
          onRecallDroneOutOfCombat={onRecallDroneOutOfCombat}
          onUpgradeHardpoint={onUpgradeHardpoint}
          onInstallExtraHardpoint={onInstallExtraHardpoint}
        />
      ) : subTab === 'research' ? (
        <div className="flex flex-col gap-2.5">
          <div className="bg-[#0e1a27] border border-cyan-500/45 rounded-lg p-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold">
                ASTROLAB RESEARCH MODULES
              </div>
              <div className="text-[10px] text-slate-400">
                Earn Data from anomalies, derelicts, planets &amp; logged
                readings. Permanent for this expedition.
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-sm font-black text-cyan-300">
                {exp.exitSignal.researchData} DATA
              </div>
              <div className="text-[10px] text-amber-300 font-bold">
                {exp.resources.scrap} SCRAP
              </div>
            </div>
          </div>

          {RESEARCH_PROJECTS.map((proj) => {
            const unlocked = exp.exitSignal.unlockedResearch.includes(proj.id);
            const canAffordData =
              !unlocked && exp.exitSignal.researchData >= proj.dataCost;
            const canAffordScrap =
              !unlocked && exp.resources.scrap >= proj.scrapCost;
            return (
              <div
                key={proj.id}
                className={`rounded-lg border p-2.5 flex flex-col gap-2 ${
                  unlocked
                    ? 'bg-emerald-950/30 border-emerald-500/60'
                    : 'bg-[#0e1a27] border-slate-700/80'
                }`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-100">{proj.name}</span>
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                      unlocked
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                        : 'bg-[#070c12] text-cyan-300 border border-slate-700'
                    }`}>
                    {unlocked ? 'ACTIVE ✓' : 'LOCKED'}
                  </span>
                </div>
                <p className="text-[10px] text-slate-300 leading-snug">
                  {proj.summary}
                </p>
                {!unlocked && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={!canAffordData}
                      onClick={() => onUnlockResearch(proj.id, 'data')}
                      className="min-h-[38px] px-2 py-1.5 rounded border border-cyan-400/70 bg-cyan-950/80 hover:bg-cyan-800/80 text-cyan-100 font-bold text-[10px] disabled:opacity-40">
                      RESEARCH (-{proj.dataCost} DATA)
                    </button>
                    <button
                      type="button"
                      disabled={!canAffordScrap}
                      onClick={() => onUnlockResearch(proj.id, 'scrap')}
                      className="min-h-[38px] px-2 py-1.5 rounded border border-amber-400/60 bg-amber-950/50 hover:bg-amber-900/60 text-amber-200 font-bold text-[10px] disabled:opacity-40">
                      FUND (-{proj.scrapCost} SCRAP)
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <>
      {/* Active Vessel Dossier Card */}
      <div
        className="bg-[#0e1a27] border rounded-lg p-2.5 flex flex-col gap-2"
        style={{borderColor: `${ship.accentColor}66`}}>
        <div className="flex items-center gap-2.5">
          <div
            className="w-16 h-12 shrink-0 rounded-md bg-[#070c12] border p-1 flex items-center justify-center"
            style={{borderColor: `${ship.accentColor}55`}}>
            <ShipSpriteImg
              shipId={exp.shipId}
              modularDesign={exp.modularDesign}
              faceRight
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="text-[10px] uppercase tracking-wider font-bold truncate"
              style={{color: ship.accentColor}}>
              {ship.className} · {ship.role}
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <div className="text-sm font-black text-slate-100 truncate">
                {vesselName}
              </div>
              {onRenameShip && !editingSysShipName && (
                <button
                  type="button"
                  title="Rename vessel"
                  aria-label="Rename vessel"
                  onClick={() => {
                    setSysShipNameDraft(vesselName);
                    setEditingSysShipName(true);
                  }}
                  className="min-h-[36px] px-2 rounded border border-cyan-500/55 bg-[#070c12] hover:bg-cyan-950/60 hover:border-cyan-300 text-cyan-200 text-[10px] font-bold shrink-0 flex items-center gap-1">
                  <span aria-hidden="true">✎</span>
                  <span>Rename</span>
                </button>
              )}
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Hull {exp.resources.hull}/{exp.resources.maxHull} · Shd{' '}
              {ship.stats.shields + Math.max(0, exp.systems.shields - ship.startingSystems.shields)} ·
              Evd {ship.stats.evasion}%
            </div>
          </div>
        </div>

        {editingSysShipName && onRenameShip && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRenameShip(sysShipNameDraft);
              setEditingSysShipName(false);
            }}
            className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-800">
            <input
              type="text"
              autoFocus
              aria-label="New Ship Name"
              maxLength={MAX_SHIP_NAME_LEN}
              value={sysShipNameDraft}
              onChange={(e) => setSysShipNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setEditingSysShipName(false);
                }
              }}
              placeholder={ship.shipName}
              className="flex-1 min-w-[130px] min-h-[44px] bg-[#070c12] border border-cyan-400/80 focus:border-cyan-300 outline-none rounded-lg px-2.5 text-xs font-bold text-cyan-100"
            />
            <button
              type="submit"
              className="min-h-[44px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs shrink-0">
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingSysShipName(false)}
              className="min-h-[44px] px-2.5 rounded-lg bg-[#070c12] border border-slate-700 text-slate-300 hover:text-white font-bold text-xs shrink-0">
              Cancel
            </button>
          </form>
        )}

        {exp.shipId === 'tessera' && exp.modularDesign && (
          <ModularPartBadges design={exp.modularDesign} compact />
        )}

        <div
          className="rounded bg-[#070c12] border px-2 py-1.5 text-[10px] leading-snug flex flex-col gap-1"
          style={{borderColor: `${ship.accentColor}40`}}>
          <div>
            <span className="font-bold text-amber-300">WEAPON: </span>
            <span className="text-slate-200">{ship.weaponName}</span>
          </div>
          <div>
            <span className="font-bold text-emerald-300">PERK: </span>
            <span className="text-slate-200">{ship.explorationPerkName}</span>
          </div>
          <div title={ship.weaknessSummary}>
            <span className="font-bold text-rose-300">WEAKNESS: </span>
            <span className="text-slate-200">{ship.weaknessName}</span>
            <div className="text-[9px] text-slate-400 mt-0.5">
              {ship.weaknessSummary}
              {getHeavyHullStrainChance(exp) > 0 && (
                <span className="text-amber-300 font-bold">
                  {' '}
                  (Current strain:{' '}
                  {Math.round(getHeavyHullStrainChance(exp) * 100)}%)
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Hacking Suite Telemetry Summary */}
      {(() => {
        const hw = exp.hacking ?? createInitialHackingHardware();
        const bestHacker = getBestDefaultHacker(exp);
        const hStats = computeHackStatsForCrew(exp, bestHacker);
        return (
          <div className="bg-[#0e1a27] border border-cyan-500/40 rounded-lg p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-black uppercase text-cyan-300">
                ◆ INTRUSION &amp; HACKING SUITE
              </span>
              <span className="text-amber-300 font-bold">
                {(exp.relicCargo ?? []).length} RELIC CARGO
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 bg-[#070c12] border border-slate-800 rounded p-1.5 text-center text-[10px]">
              <div>
                <div className="text-[8px] text-slate-400">BREACH PWR</div>
                <div className="font-black text-cyan-300">{hStats.totalPower}</div>
              </div>
              <div>
                <div className="text-[8px] text-slate-400">INTEGRITY</div>
                <div className="font-black text-emerald-300">
                  {hStats.totalIntegrity}
                </div>
              </div>
              <div>
                <div className="text-[8px] text-slate-400">UTIL SLOTS</div>
                <div className="font-black text-amber-300">
                  {hStats.maxUtilitySlots}/5
                </div>
              </div>
            </div>
            <div className="text-[10px] text-slate-300 leading-snug">
              Lead Hacker:{' '}
              <strong className="text-cyan-200">
                {bestHacker?.name ?? 'None'} (Sci {bestHacker?.skills.science ?? 0})
              </strong>{' '}
              · Mod Lv.{hw.moduleLevel} · Spike Mk {hw.signalSpikeTier} · Buffer Mk{' '}
              {hw.cipherBufferTier}
              {hw.hasAncientDecryptionKey ? ' · ★ Ancient Key' : ''}
            </div>
          </div>
        );
      })()}

      {/* Field Fabrication Bay (Fuel, Probes, Repairs, Ordnance) */}
      <div className="bg-[#0e1a27] border border-amber-500/35 rounded-lg p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">
            FIELD FABRICATION BAY
          </span>
          <span className="text-[11px] font-bold text-amber-300">
            Scrap: {exp.resources.scrap}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {exp.resources.maxMissiles > 0 && (
            <button
              type="button"
              disabled={
                exp.resources.scrap < 8 ||
                exp.resources.missiles >= exp.resources.maxMissiles
              }
              onClick={() => onEmergencyAction('craft_missiles')}
              className="min-h-[40px] px-2.5 py-1.5 rounded border border-orange-500/60 bg-[#070c12] hover:bg-orange-950/50 text-orange-200 font-semibold text-[11px] flex items-center justify-between disabled:opacity-40">
              <span>
                Assemble +3 Missiles ({exp.resources.missiles}/
                {exp.resources.maxMissiles})
              </span>
              <span className="text-orange-300 font-bold">-8 Scrap</span>
            </button>
          )}
          {exp.resources.maxCannonAmmo > 0 && (
            <button
              type="button"
              disabled={
                exp.resources.scrap < 6 ||
                exp.resources.cannonAmmo >= exp.resources.maxCannonAmmo
              }
              onClick={() => onEmergencyAction('craft_cannon_ammo')}
              className="min-h-[40px] px-2.5 py-1.5 rounded border border-amber-500/60 bg-[#070c12] hover:bg-amber-950/50 text-amber-200 font-semibold text-[11px] flex items-center justify-between disabled:opacity-40">
              <span>
                Mill +15 Cannon Rounds ({exp.resources.cannonAmmo}/
                {exp.resources.maxCannonAmmo})
              </span>
              <span className="text-amber-300 font-bold">-6 Scrap</span>
            </button>
          )}
          <button
            type="button"
            disabled={
              exp.resources.scrap < 10 ||
              exp.resources.fuel >= exp.resources.maxFuel
            }
            onClick={() => onEmergencyAction('siphon_fuel')}
            className="min-h-[40px] px-2.5 py-1.5 rounded border border-amber-500/50 bg-[#070c12] hover:bg-amber-950/50 text-amber-200 font-semibold text-[11px] flex items-center justify-between disabled:opacity-40">
            <span>
              Synthesize +3 Fuel ({exp.resources.fuel}/{exp.resources.maxFuel})
            </span>
            <span className="text-amber-400 font-bold">-10 Scrap</span>
          </button>
          <button
            type="button"
            disabled={exp.resources.scrap < 8}
            onClick={() => onEmergencyAction('craft_probe')}
            className="min-h-[40px] px-2.5 py-1.5 rounded border border-cyan-500/50 bg-[#070c12] hover:bg-cyan-950/50 text-cyan-200 font-semibold text-[11px] flex items-center justify-between disabled:opacity-40">
            <span>Fabricate +1 Probe</span>
            <span className="text-cyan-300 font-bold">-8 Scrap</span>
          </button>
          {(exp.shipId === 'halcyon' ||
            (exp.droneSystems?.droneHold?.length ?? 0) > 0) && (
            <button
              type="button"
              disabled={
                exp.resources.scrap < 10 ||
                exp.resources.droneParts >= exp.resources.maxDroneParts
              }
              onClick={() => onEmergencyAction('craft_drone_parts')}
              className="min-h-[40px] px-2.5 py-1.5 rounded border border-teal-500/60 bg-[#070c12] hover:bg-teal-950/50 text-teal-200 font-semibold text-[11px] flex items-center justify-between disabled:opacity-40">
              <span>
                Fabricate +2 Drone Parts ({exp.resources.droneParts}/
                {exp.resources.maxDroneParts})
              </span>
              <span className="text-teal-300 font-bold">-10 Scrap</span>
            </button>
          )}
          <button
            type="button"
            disabled={
              exp.resources.scrap < 12 ||
              exp.resources.hull >= exp.resources.maxHull
            }
            onClick={() => onEmergencyAction('field_repair')}
            className="min-h-[40px] px-2.5 py-1.5 rounded border border-emerald-500/50 bg-[#070c12] hover:bg-emerald-950/50 text-emerald-200 font-semibold text-[11px] flex items-center justify-between disabled:opacity-40">
            <span>Field Weld +8 Hull</span>
            <span className="text-emerald-300 font-bold">-12 Scrap</span>
          </button>
        </div>
      </div>

      {/* Ship System Upgrades */}
      <div className="flex flex-col gap-2">
        <div
          className="text-[10px] uppercase tracking-wider font-bold"
          style={{color: ship.accentColor}}>
          {vesselName.toUpperCase()} SYSTEMS
        </div>
        {UPGRADE_DEFS.map((def) => {
          const lvl = exp.systems[def.key];
          const maxed = lvl >= def.maxLevel;
          const cost = def.baseCost + (lvl - 1) * def.costStep;
          const canBuy = !maxed && exp.resources.scrap >= cost;

          return (
            <div
              key={def.key}
              className="bg-[#0e1a27] border border-slate-700/80 rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-100">{def.name}</span>
                <span className="text-[10px] text-cyan-300 font-bold">
                  LV {lvl}/{def.maxLevel}
                </span>
              </div>
              <div className="flex gap-1">
                {Array.from({length: def.maxLevel}).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-1.5 flex-1 rounded-sm"
                    style={{
                      backgroundColor:
                        idx < lvl ? ship.accentColor : '#1e293b',
                    }}
                  />
                ))}
              </div>
              {def.key === 'sensors' ? (
                <div className="text-[10px] leading-snug flex flex-col gap-0.5">
                  <div className="text-cyan-200 font-bold">
                    Active: {activeSensorTier.name} (Range{' '}
                    {getGravimetricDetectionRange(exp)}j)
                  </div>
                  <div className="text-slate-300">
                    {activeSensorTier.summary}
                  </div>
                  {nextSensorTier && (
                    <div className="text-amber-300/90 mt-0.5">
                      Next Lv.{nextSensorTier.level}: {nextSensorTier.name} —{' '}
                      {nextSensorTier.summary}
                    </div>
                  )}
                </div>
              ) : def.key === 'propulsion' &&
                getHeavyHullStrainChance(exp) > 0 ? (
                <div className="text-[10px] leading-snug flex flex-col gap-0.5">
                  <p className="text-slate-300">{def.summary}</p>
                  <div className="text-amber-300 font-semibold">
                    Heavy hull strain:{' '}
                    {Math.round(getHeavyHullStrainChance(exp) * 100)}% chance
                    for +1 fuel
                    {!maxed
                      ? ` → Lv.${lvl + 1}: ${Math.max(10, Math.round(getHeavyHullStrainChance(exp) * 100) - 5)}% (-5%/lv, min 10%)`
                      : ' (min 10% reached)'}
                  </div>
                </div>
              ) : (
                <p className="text-[10px] text-slate-300 leading-snug">
                  {def.summary}
                </p>
              )}
              <button
                type="button"
                disabled={!canBuy}
                onClick={() => onUpgrade(def.key)}
                className="min-h-[38px] mt-0.5 px-2.5 py-1.5 rounded border font-bold text-[11px] transition-colors bg-cyan-950/80 border-cyan-500/60 text-cyan-100 hover:bg-cyan-800/80 disabled:opacity-40 disabled:cursor-not-allowed">
                {maxed ? 'MAXED OUT' : `UPGRADE (-${cost} SCRAP)`}
              </button>
            </div>
          );
        })}
      </div>
        </>
      )}
    </div>
  );
}

export function TelemetryLogPanel({exp}: {exp: ExpeditionState}) {
  return (
    <div className="flex flex-col gap-1.5 text-[11px] font-mono">
      {exp.logs.map((entry) => {
        const color =
          entry.tone === 'crimson'
            ? 'text-red-300 border-red-500/40 bg-red-950/25'
            : entry.tone === 'amber'
              ? 'text-amber-200 border-amber-500/40 bg-amber-950/25'
              : entry.tone === 'emerald'
                ? 'text-emerald-200 border-emerald-500/40 bg-emerald-950/25'
                : entry.tone === 'cyan'
                  ? 'text-cyan-200 border-cyan-500/35 bg-cyan-950/20'
                  : 'text-slate-300 border-slate-800 bg-[#0b131d]';
        return (
          <div
            key={entry.id}
            className={`px-2.5 py-1.5 rounded border leading-snug ${color}`}>
            <span className="text-[9px] text-slate-400 mr-1.5">
              [T{entry.turn}]
            </span>
            {entry.text}
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// BRANCHING NARRATIVE EVENT MODAL (WITH SHIP-REACTIVE CHOICES)
// ============================================================================

export function EventModal({
  exp,
  assistOn,
  showTouchControls,
  onSelectChoice,
  onCloseEvent,
  onOpenStationMarket,
}: {
  exp: ExpeditionState;
  assistOn: boolean;
  showTouchControls: boolean;
  onSelectChoice: (choice: EventChoice) => void;
  onCloseEvent: () => void;
  onOpenStationMarket?: () => void;
}) {
  const modal = exp.activeEvent;
  if (!modal) return null;
  const {event, resolved} = modal;
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const visibleChoices = getChoicesForShip(event, exp.shipId);
  const eventNode = exp.map.nodes.find((n) => n.id === modal.nodeId);
  const isUnsurveyedPlanetEvent = Boolean(
    eventNode && eventNode.type === 'planet' && !eventNode.surveyed,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-40 bg-black/82 flex flex-col items-center justify-center p-2 sm:p-4">
      <div
        className="w-full max-w-xl max-h-[calc(100dvh-16px)] bg-[#0b131d] border rounded-xl shadow-2xl flex flex-col overflow-hidden font-mono"
        style={{borderColor: `${ship.accentColor}99`}}>
        {/* Fixed Header */}
        <div className="shrink-0 flex items-center gap-2.5 border-b border-slate-800 px-3.5 py-2.5 [@media(max-height:450px)]:py-1.5 bg-[#0d1825]">
          <div
            className="w-10 h-10 sm:w-12 sm:h-12 [@media(max-height:450px)]:w-8 [@media(max-height:450px)]:h-8 shrink-0 rounded-lg bg-[#070c12] border flex items-center justify-center p-1"
            style={{borderColor: `${ship.accentColor}66`}}>
            <ManifestArtSvg
              artKey={event.artKey}
              shipId={exp.shipId}
              modularDesign={exp.modularDesign}
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] uppercase tracking-widest text-amber-400 font-bold truncate">
              {event.subtitle}
            </div>
            <h2 className="text-sm sm:text-lg font-bold text-cyan-100 leading-tight truncate">
              {event.title}
            </h2>
          </div>
        </div>

        {!resolved ? (
          <>
            {/* Scrollable Narrative Card Above */}
            <div className="flex-1 min-h-[72px] overflow-y-auto touch-auto p-3 sm:p-3.5 flex flex-col gap-2">
              {isUnsurveyedPlanetEvent && (
                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-950/55 border border-emerald-400/65 text-emerald-200 text-[10px] sm:text-[11px] font-bold flex items-center justify-between gap-2 flex-wrap">
                  <span>
                    ◉ SURVEY WORLD: Completing this planetary survey guarantees +2–5 Supplies.
                  </span>
                  <span className="text-[9px] text-emerald-300/90 uppercase">
                    SEEDED ROLL
                  </span>
                </div>
              )}

              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#070c12] border border-slate-800 rounded-lg p-3">
                {event.body}
              </p>
            </div>

            {/* All Choice Buttons Pinned Cleanly at Bottom */}
            <div className="shrink-0 border-t border-slate-800 bg-[#09111a] p-2.5 sm:p-3 max-h-[56%] overflow-y-auto touch-auto flex flex-col gap-1.5">
              {visibleChoices.map((choice, index) => {
                const isShipChoice = Boolean(choice.shipClasses?.length);
                const checkInfo = choice.skillCheck
                  ? calculateSkillCheck(
                      exp.crew,
                      exp.systems,
                      choice.skillCheck.skill,
                      choice.skillCheck.difficulty,
                      assistOn,
                      exp.shipId,
                      choice.tags,
                    )
                  : null;
                const isRisky = Boolean(
                  choice.tags?.includes('risky') ||
                    (choice.skillCheck && choice.skillCheck.difficulty >= 3),
                );
                const lowLoyaltyRisk = Boolean(
                  isRisky &&
                    checkInfo?.bestCrew &&
                    checkInfo.bestCrew.loyalty < 30,
                );

                const cannotAfford = Boolean(
                  choice.cost &&
                    ((choice.cost.fuel &&
                      exp.resources.fuel < choice.cost.fuel) ||
                      (choice.cost.supplies &&
                        exp.resources.supplies < choice.cost.supplies) ||
                      (choice.cost.scrap &&
                        exp.resources.scrap < choice.cost.scrap) ||
                      (choice.cost.probes &&
                        exp.resources.probes < choice.cost.probes) ||
                      (choice.cost.missiles &&
                        exp.resources.missiles < choice.cost.missiles) ||
                      (choice.cost.cannonAmmo &&
                        exp.resources.cannonAmmo < choice.cost.cannonAmmo)),
                );

                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={cannotAfford}
                    onClick={() => onSelectChoice(choice)}
                    style={
                      isShipChoice
                        ? {
                            borderColor: `${ship.accentColor}bb`,
                            backgroundColor: `rgba(${ship.accentRgb}, 0.14)`,
                          }
                        : undefined
                    }
                    className={`w-full min-h-[48px] text-left px-3 py-2 rounded-lg border transition-colors flex flex-col gap-0.5 disabled:opacity-40 disabled:cursor-not-allowed ${
                      isShipChoice
                        ? 'hover:brightness-110'
                        : 'border-cyan-500/45 bg-[#101c2a] hover:bg-cyan-950/60 hover:border-cyan-400'
                    }`}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold text-slate-100 flex items-center flex-wrap gap-1.5">
                        {!showTouchControls && (
                          <span className="text-amber-400">[{index + 1}]</span>
                        )}
                        {choice.shipBadge && (
                          <span
                            className="text-[9px] px-1.5 py-0.5 rounded font-black text-slate-950"
                            style={{backgroundColor: ship.accentColor}}>
                            {choice.shipBadge}
                          </span>
                        )}
                        <span>{choice.label}</span>
                      </span>
                      {checkInfo && choice.skillCheck && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                            checkInfo.chance >= 70
                              ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200'
                              : checkInfo.chance >= 45
                                ? 'bg-amber-950/80 border-amber-500/50 text-amber-200'
                                : 'bg-red-950/80 border-red-500/50 text-red-200'
                          }`}>
                          {SKILL_LABELS[choice.skillCheck.skill]} ·{' '}
                          {checkInfo.chance}%
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 flex-wrap">
                      <span>{choice.description}</span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {lowLoyaltyRisk && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-950/90 border border-rose-400 text-rose-200 font-black">
                            ⚠ LOW LOYALTY: MAY REFUSE
                          </span>
                        )}
                        {checkInfo && (
                          <span className="text-[10px] text-cyan-300/90">
                            {checkInfo.bonusText}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto touch-auto p-3.5 flex flex-col gap-2.5">
              <div
                className={`p-3 rounded-lg border text-xs sm:text-sm leading-relaxed ${
                  resolved.succeeded
                    ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-100'
                    : 'bg-amber-950/30 border-amber-500/50 text-amber-100'
                }`}>
                <div className="text-[10px] uppercase tracking-widest font-bold mb-1 opacity-85">
                  {resolved.succeeded ? '✓ MANEUVER SUCCEEDED' : '⚠ COMPLICATION'}
                  {resolved.crewUsedName ? ` // ${resolved.crewUsedName}` : ''}
                </div>
                {resolved.outcomeText}
              </div>

              {resolved.surveySuppliesRecovered !== undefined && (
                <div className="px-3 py-2 rounded-lg bg-emerald-950/75 border border-emerald-400 text-emerald-200 text-xs font-black flex items-center justify-between gap-2">
                  <span>◉ PLANETARY SURVEY COMPLETE</span>
                  <span className="text-emerald-300 text-sm">
                    +{resolved.surveySuppliesRecovered} SUPPLIES
                  </span>
                </div>
              )}

              {resolved.summaryChips.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {resolved.summaryChips.map((chip, idx) => (
                    <span
                      key={idx}
                      className={`px-2 py-1 rounded text-[11px] font-bold bg-[#070c12] border ${
                        chip.includes('Planetary Survey')
                          ? 'border-emerald-400/80 text-emerald-200'
                          : 'border-cyan-500/40 text-cyan-200'
                      }`}>
                      {chip}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Pinned Outcome Action Bar */}
            <div
              className={`shrink-0 border-t border-slate-800 bg-[#09111a] p-2.5 sm:p-3 grid gap-2 ${
                eventNode?.type === 'station' &&
                !exp.pendingRecruit &&
                onOpenStationMarket
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1'
              }`}>
              {eventNode?.type === 'station' &&
                !exp.pendingRecruit &&
                onOpenStationMarket && (
                  <button
                    type="button"
                    autoFocus
                    onClick={onOpenStationMarket}
                    className="w-full min-h-[48px] px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-sm transition-all">
                    ⬡ OPEN STATION MARKET →
                  </button>
                )}
              <button
                type="button"
                autoFocus={!(eventNode?.type === 'station' && !exp.pendingRecruit && onOpenStationMarket)}
                onClick={onCloseEvent}
                style={{backgroundColor: ship.accentColor}}
                className="w-full min-h-[48px] px-3 text-slate-950 hover:brightness-110 font-black text-sm rounded-lg transition-all">
                {exp.pendingRecruit
                  ? 'REVIEW RECRUIT DOSSIER →'
                  : 'RETURN TO STAR CHART'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// EXPANDED TACTICAL TURN-BASED COMBAT MODAL
// ============================================================================

function SubsystemPills({
  subsystems,
}: {
  subsystems: Record<CombatSubsystem, number>;
}) {
  const items: Array<{key: CombatSubsystem; short: string}> = [
    {key: 'weapons', short: 'WPN'},
    {key: 'shields', short: 'SHD'},
    {key: 'engines', short: 'ENG'},
  ];
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {items.map((it) => {
        const off = subsystems[it.key] > 0;
        return (
          <span
            key={it.key}
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
              off
                ? 'bg-red-950/90 border-red-500/70 text-red-200'
                : 'bg-[#0b131d] border-slate-700 text-slate-300'
            }`}>
            {it.short} {off ? `OFF ${subsystems[it.key]}t` : 'OK'}
          </span>
        );
      })}
    </div>
  );
}

function ShieldPips({
  current,
  max,
  color = '#38bdf8',
}: {
  current: number;
  max: number;
  color?: string;
}) {
  if (max <= 0) {
    return <span className="text-[10px] text-slate-500">NO SHIELDS</span>;
  }
  return (
    <div className="flex items-center gap-1">
      <span className="text-[9px] text-slate-400 mr-0.5">SHD</span>
      {Array.from({length: max}).map((_, i) => (
        <span
          key={i}
          className="w-3.5 h-2 rounded-sm border"
          style={{
            backgroundColor: i < current ? color : '#0f172a',
            borderColor: i < current ? color : '#334155',
          }}
        />
      ))}
    </div>
  );
}

export function EncounterModal({
  exp,
  assistOn,
  showTouchControls,
  reducedMotion = false,
  reduceEffects = false,
  layoutMode = 'desktop',
  defaultWeaponTargeting = 'focus',
  showHitChance = true,
  targetingTutorialSeen = true,
  showDroneLaunchTip = false,
  onDismissTargetingTutorial,
  onDismissDroneLaunchTip,
  onAction,
  onClose,
}: {
  exp: ExpeditionState;
  assistOn: boolean;
  showTouchControls: boolean;
  reducedMotion?: boolean;
  reduceEffects?: boolean;
  layoutMode?: LayoutMode;
  defaultWeaponTargeting?: 'focus' | 'auto';
  showHitChance?: boolean;
  targetingTutorialSeen?: boolean;
  showDroneLaunchTip?: boolean;
  onDismissTargetingTutorial?: () => void;
  onDismissDroneLaunchTip?: () => void;
  onAction: (action: EncounterAction) => void;
  onClose: () => void;
}) {
  const [powerBarOpen, setPowerBarOpen] = useState(false);
  const [pickerSourceId, setPickerSourceId] = useState<string | null>(null);
  const [draggedSourceId, setDraggedSourceId] = useState<string | null>(null);
  const isPortrait = layoutMode === 'portrait-phone';
  const isLandscapePhone = layoutMode === 'landscape-phone';
  const enc = exp.activeEncounter;
  if (!enc) return null;
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const vesselName = getVesselDisplayName(
    exp.shipId,
    exp.customShipName,
    exp.modularDesign,
  );
  const shardwingStance =
    exp.shipId === 'shardwing' ? getShipStanceDef(exp.activeStance) : null;
  const combatAccent = shardwingStance
    ? shardwingStance.accentColor
    : ship.accentColor;
  const combatAccentRgb = shardwingStance
    ? shardwingStance.accentRgb
    : ship.accentRgb;
  const tesseraStats =
    exp.shipId === 'tessera' && exp.modularDesign
      ? computeModularDesignStats(exp.modularDesign)
      : null;

  const activeEnemies = getActiveEnemies(enc);
  const selectedEnemy = getSelectedEnemy(enc) ?? enc.enemies[0];
  const isMultiEnemy = enc.enemies.length > 1;
  const hasElectronicAlive = activeEnemies.some(
    (e) => e.enemyTypeTag === 'ELECTRONIC',
  );
  const hasOrganicAlive = activeEnemies.some(
    (e) => e.enemyTypeTag === 'ORGANIC',
  );

  const bd = getReactorBreakdown(exp);
  const wpnCrew = getWeaponsCrewBonus(exp);
  const effPoweredSensors = getPoweredSensorLevel(exp);
  const playerEvade = getPlayerEffectiveEvasion(exp, enc);
  const retreatChance = getRetreatChance(exp, enc, assistOn);
  const enginesUnpowered = (exp.powerAllocation?.engines ?? 1) <= 0;
  const negCheck = enc.canNegotiate
    ? calculateSkillCheck(
        exp.crew,
        exp.systems,
        'diplomacy',
        enc.negotiateDifficulty,
        assistOn,
        exp.shipId,
      )
    : null;
  const spoofChance =
    exp.shipId === 'specter' ? getSpecterSpoofChance(exp, enc) : 0;

  // Evaluate mounted weapon hardpoints readiness for coordinated volley
  let heavyReduced = false;
  const hardpointStates = (exp.hardpoints ?? []).map((hp) => {
    if (!hp.weapon) return {hp, stats: null, effCharge: 1, curCharge: 0, ready: false, hasAmmo: true};
    const stats = getEffectiveWeaponStats(hp.weapon);
    let effCharge = stats.chargeTurns;
    if (
      wpnCrew.heavyChargeReduction &&
      !heavyReduced &&
      stats.def.size === 'heavy' &&
      effCharge >= 2
    ) {
      effCharge = Math.max(1, effCharge - 1);
      heavyReduced = true;
    }
    const curCharge = enc.weaponCharges?.[hp.id] ?? effCharge;
    const hasAmmo =
      stats.def.ammoType === 'none' ||
      (stats.def.ammoType === 'missiles' && exp.resources.missiles >= stats.def.ammoCost) ||
      (stats.def.ammoType === 'torpedoes' && exp.resources.torpedoes >= stats.def.ammoCost) ||
      (stats.def.ammoType === 'void_bombs' && (exp.resources.voidBombs ?? 0) >= stats.def.ammoCost) ||
      (stats.def.ammoType === 'cannon' && exp.resources.cannonAmmo > 0) ||
      (stats.def.ammoType === 'drone_parts' && exp.resources.droneParts > 0);
    const isVoidBomb = stats.def.specialEffect === 'void_bomb_aoe';
    const ready =
      hp.powered &&
      !stats.def.isPassiveDefense &&
      !stats.def.isDrone &&
      !isVoidBomb &&
      curCharge >= effCharge &&
      hasAmmo;
    return {hp, stats, effCharge, curCharge, ready, hasAmmo, isVoidBomb};
  });

  const voidBombEntry = hardpointStates.find((h) => h.isVoidBomb) ?? null;
  const voidBombReady = Boolean(
    voidBombEntry &&
      voidBombEntry.hp.powered &&
      voidBombEntry.hasAmmo &&
      !enc.voidBombUsedThisCombat &&
      enc.playerSubsystems.weapons === 0,
  );
  const decloakStrikeActive = Boolean(
    exp.shipId === 'nightshade' &&
      (enc.cloakTurns > 0 || enc.decloakStrikeReady),
  );

  const readyOffensive = hardpointStates.filter((h) => h.ready);
  const showTargetSelector =
    hardpointStates.some(
      (h) =>
        h.stats &&
        (h.stats.def.systemDamage > 0 ||
          h.stats.def.category === 'ion' ||
          h.stats.def.category === 'beam'),
    ) ||
    exp.shipId === 'lancer' ||
    exp.shipId === 'specter' ||
    Boolean(shardwingStance?.unlockSubsystemTargeting);

  const stanceBonusShd =
    (exp.powerAllocation?.shields ?? 0) > 0 && shardwingStance
      ? shardwingStance.shieldBonus
      : 0;
  const effMaxPlayerShd = Math.max(
    0,
    (exp.powerAllocation?.shields ?? enc.playerMaxShields) +
      stanceBonusShd -
      (enc.playerShieldPenaltyTurns > 0 ? 1 : 0),
  );

  const turnPhase = enc.turnPhase ?? 'planning';
  const isPlanningPhase = turnPhase === 'planning';
  const readyCounts = getReadyWeaponAndDroneCounts(exp, enc);
  const readyAttackingDronesList = (enc.activeDrones ?? []).filter(
    (d) => isAttackingDrone(d.weaponId) && isDroneReadyToAct(d, exp),
  );
  const hasReadyAttackingDrone = readyCounts.readyAttackingDrones > 0;
  const hasAnyReadyVolley =
    readyCounts.readyWeapons > 0 || readyCounts.readyAttackingDrones > 0;
  const isCloakedNow = enc.cloakTurns > 0;

  const targetPrefix =
    isMultiEnemy && selectedEnemy ? `[${selectedEnemy.name}] ` : '';
  const primaryCtaLabel = !isPlanningPhase
    ? `EXECUTING ${turnPhase.replace('_', ' ').toUpperCase()}...`
    : hasAnyReadyVolley
      ? `FIRE VOLLEY (${readyCounts.readyWeapons} WPN · ${readyCounts.readyAttackingDrones} DRN)`
      : 'END TURN';
  const primaryCtaSub = !isPlanningPhase
    ? 'Resolving synchronized turn phases...'
    : hasAnyReadyVolley
      ? `${targetPrefix}${[
          ...readyOffensive.map((r) => r.stats!.def.shortName),
          ...readyAttackingDronesList.map(
            (d) => getWeaponDef(d.weaponId).shortName,
          ),
        ].join(' + ')}`
      : readyCounts.readyDefenseDrones > 0 || readyCounts.readyHealDrones > 0
        ? 'No offensive volley ready — Defense Guards & Repair/Mender will still act!'
        : 'Advance to Enemy Response & recharge weapons/drones';

  const playerHullRatio = exp.resources.hull / Math.max(1, exp.resources.maxHull);
  const playerDamageState =
    playerHullRatio <= 0.32
      ? 'critical'
      : playerHullRatio <= 0.68
        ? 'damaged'
        : 'intact';

  const pickerHardpoint = pickerSourceId
    ? hardpointStates.find((h) => h.hp.id === pickerSourceId && h.stats !== null) ?? null
    : null;
  const pickerDrone =
    pickerSourceId && !pickerHardpoint
      ? (enc.activeDrones ?? []).find(
          (d) => d.instanceId === pickerSourceId && d.status !== 'destroyed',
        ) ?? null
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-40 bg-black/86 flex flex-col items-center justify-center p-1.5 sm:p-3">
      <div
        className={`w-full ${
          isPortrait ? 'max-w-lg' : 'max-w-5xl'
        } max-h-[calc(100dvh-12px)] bg-[#0b131d] border rounded-xl shadow-2xl flex flex-col overflow-hidden font-mono`}
        style={{borderColor: `${combatAccent}aa`}}>
        {/* Compact Top Combat Banner */}
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-1.5 bg-[#0d1825]">
          <div className="min-w-0 flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-widest text-red-400 font-black shrink-0">
              COMBAT · T{enc.turn}
            </span>
            <span className="text-xs font-bold text-slate-200 truncate">
              {vesselName} vs {enc.name}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isMultiEnemy && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-black border bg-red-950/80 border-red-400/70 text-red-200">
                {activeEnemies.length}/{enc.enemies.length}
              </span>
            )}
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${
                hasElectronicAlive && hasOrganicAlive
                  ? 'bg-amber-950/80 border-amber-400/70 text-amber-200'
                  : selectedEnemy?.enemyTypeTag === 'ORGANIC'
                    ? 'bg-lime-950/80 border-lime-400/70 text-lime-200'
                    : 'bg-cyan-950/80 border-cyan-400/70 text-cyan-200'
              }`}>
              {hasElectronicAlive && hasOrganicAlive
                ? 'MIXED'
                : selectedEnemy?.enemyTypeTag ?? 'HOSTILE'}
            </span>
          </div>
        </div>

        {/* 4-PHASE COMBAT TURN FLOW STRIP */}
        {!enc.resolved && (
          <CombatTurnPhaseStrip phase={turnPhase} compact={isPortrait} />
        )}

        {/* FIRST DRONE LAUNCH TUTORIAL TIP BANNER */}
        {!enc.resolved && showDroneLaunchTip && onDismissDroneLaunchTip && (
          <div className="shrink-0 px-2.5 pt-2 bg-[#0b131d]">
            <FirstDroneLaunchTipBanner onDismiss={onDismissDroneLaunchTip} />
          </div>
        )}

        {/* RESPONSIVE BODY: Portrait (Enemies Top -> Player -> Scroll Weapons -> Pinned Bar) vs Landscape/Desktop (Side-by-Side Arena Left + Dedicated Action Column Right) */}
        <div
          className={`flex-1 min-h-0 overflow-hidden flex ${
            isPortrait ? 'flex-col' : 'flex-row'
          }`}>
          {/* ARENA PANE */}
          <div
            className={`${
              isPortrait
                ? 'flex-1 min-h-0 overflow-y-auto touch-auto p-2.5 flex flex-col gap-2'
                : 'flex-1 min-w-0 overflow-y-auto touch-auto p-2.5 sm:p-3 flex flex-col gap-2 border-r border-slate-800'
            }`}>
            {/* Player & Enemy Cards: Enemies FIRST on Portrait, Side-by-Side on Landscape/Desktop */}
            <div
              className={`grid gap-2 items-start ${
                isPortrait ? 'grid-cols-1' : 'grid-cols-2'
              }`}>
          {/* Player Ship Panel (Ordered 2nd on Portrait so Enemy Card is at Top!) */}
          <div
            className={`${isPortrait ? 'order-2' : 'order-1'} bg-[#070c12] border rounded-lg p-2 flex flex-col gap-1.5`}
            style={{borderColor: `${combatAccent}66`}}>
            <div className="flex items-center gap-2">
              <div className="w-24 h-14 shrink-0 bg-[#050a10] rounded border border-slate-800 overflow-hidden flex items-center justify-center">
                <ProceduralShipArt
                  shipId={exp.shipId}
                  view="map"
                  damageState={playerDamageState}
                  cloaked={enc.cloakTurns > 0}
                  stance={exp.activeStance ?? 'bastion'}
                  dronesLaunched={(enc.activeDrones ?? []).some(
                    (d) => d.status !== 'destroyed',
                  )}
                  modularDesign={exp.modularDesign}
                  mountedWeapons={exp.hardpoints}
                  useRasterArt
                  reducedMotion={reducedMotion}
                  reduceEffects={reduceEffects}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="text-xs font-black truncate"
                  title={`${vesselName} (${ship.className})`}
                  style={{color: combatAccent}}>
                  {vesselName}
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>
                    HULL {exp.resources.hull}/{exp.resources.maxHull}
                  </span>
                  <span>EVD {playerEvade}%</span>
                </div>
              </div>
              {shardwingStance && (
                <ShardwingStanceBadgeSvg
                  stance={shardwingStance.id}
                  className="w-10 h-6 shrink-0"
                />
              )}
            </div>

            <div className="h-2 bg-slate-900 rounded overflow-hidden">
              <div
                className="h-full transition-all"
                style={{
                  backgroundColor: combatAccent,
                  width: `${Math.round(
                    (exp.resources.hull / exp.resources.maxHull) * 100,
                  )}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-1 flex-wrap">
              <ShieldPips
                current={enc.playerShields}
                max={effMaxPlayerShd}
                color={combatAccent}
              />
              {/* Status / Charge / Ordnance Badges */}
              <div className="flex items-center gap-1 flex-wrap">
                {(exp.shipId === 'vanguard' || exp.shipId === 'shardwing') && (
                  <span className="px-1.5 py-0.5 rounded bg-orange-950/80 border border-orange-400/60 text-orange-200 text-[9px] font-bold">
                    MSL {exp.resources.missiles}
                  </span>
                )}
                {exp.shipId === 'nightshade' && (
                  <>
                    <span className="px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-400/60 text-rose-200 text-[9px] font-bold">
                      TORP {exp.resources.torpedoes}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-fuchsia-950/80 border border-fuchsia-400/70 text-fuchsia-200 text-[9px] font-bold">
                      VBMB {exp.resources.voidBombs ?? 0}
                    </span>
                  </>
                )}
                {decloakStrikeActive && (
                  <span className="px-1.5 py-0.5 rounded bg-fuchsia-400 text-slate-950 text-[9px] font-black animate-pulse">
                    DECLOAK +50%!
                  </span>
                )}
                {enc.ambushFlatFootedTurn && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black">
                    AMBUSH T1
                  </span>
                )}
                {shardwingStance && (
                  <span
                    className="px-1.5 py-0.5 rounded text-slate-950 text-[9px] font-black"
                    style={{backgroundColor: shardwingStance.accentColor}}>
                    {shardwingStance.shortName}
                  </span>
                )}
                {exp.shipId === 'lancer' && (
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${
                      enc.railgunCharged
                        ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200'
                        : 'bg-amber-950/80 border-amber-500 text-amber-200'
                    }`}>
                    {enc.railgunCharged ? 'RAIL: CHARGED' : 'RAIL: RECHARGING'}
                  </span>
                )}
                {exp.shipId === 'bulwark' && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-400/60 text-amber-200 text-[9px] font-bold">
                    AMMO {exp.resources.cannonAmmo}
                  </span>
                )}
                {enc.broadsideTurns > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-black">
                    BROADSIDE {enc.broadsideTurns}t
                  </span>
                )}
                {enc.cloakTurns > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-violet-500 text-slate-950 text-[9px] font-black">
                    CLOAKED {enc.cloakTurns}t
                  </span>
                )}
                {(enc.fortressTurns ?? 0) > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-400 text-slate-950 text-[9px] font-black">
                    FORTRESS {enc.fortressTurns}t (-75% DMG)
                  </span>
                )}
                {enc.firstTurnBoostActive && enc.turn === 1 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500 text-slate-950 text-[9px] font-black">
                    BOOST T1 (+15%)
                  </span>
                )}
              </div>
            </div>

            <SubsystemPills subsystems={enc.playerSubsystems} />
            {exp.shipId === 'tessera' && exp.modularDesign && (
              <ModularPartBadges design={exp.modularDesign} compact />
            )}

            {/* Live Orbiting Active Drones Strip Beside Player Ship */}
            {(enc.activeDrones ?? []).length > 0 && (
              <div className="mt-1 pt-1.5 border-t border-slate-800 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[9px] font-black uppercase text-teal-300">
                  <span className="flex items-center gap-1">
                    <DroneBayIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      ACTIVE DRONE WING (
                      {(enc.activeDrones ?? []).filter((d) => d.status !== 'destroyed').length}
                      )
                    </span>
                  </span>
                  <span className="text-amber-300">
                    {exp.resources.droneParts} PARTS
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {(enc.activeDrones ?? []).map((drn) => {
                    const def = getWeaponDef(drn.weaponId);
                    const isDestroyed =
                      drn.status === 'destroyed' || drn.state === 'destroyed';
                    const drnState = drn.state ?? (isDestroyed ? 'destroyed' : 'ready');
                    const drnChargeTurns =
                      drn.chargeTurns ?? getDroneLaunchChargeTurns(drn.weaponId);
                    const drnChargeProg =
                      drn.chargeProgress ?? (isDestroyed ? 0 : drnChargeTurns);
                    const canPickTarget =
                      !isDestroyed &&
                      (isAttackingDrone(drn.weaponId) ||
                        isDefensiveDrone(drn.weaponId));
                    const assign =
                      enc.weaponTargets?.[drn.instanceId] ??
                      drn.targetAssignment ??
                      createDefaultWeaponAssignment(
                        drn.instanceId,
                        def,
                        enc,
                        defaultWeaponTargeting,
                      );
                    const drnPreview = canPickTarget
                      ? evaluateTargetPreview(
                          exp,
                          enc,
                          {
                            instanceId: drn.instanceId,
                            weaponId: drn.weaponId,
                            tier: drn.tier,
                            mod: null,
                          },
                          assign,
                          drnChargeProg,
                          drnChargeTurns,
                          assistOn,
                          true,
                        )
                      : null;
                    const sameTurnRefund = Boolean(
                      drn.launchedThisTurn && drn.partSpentOnLaunch,
                    );

                    return (
                      <div
                        key={drn.key}
                        className={`rounded border px-2 py-1.5 flex items-center gap-2 ${
                          isDestroyed
                            ? 'bg-red-950/30 border-red-900/60 opacity-60'
                            : drn.jammedTurns > 0
                              ? 'bg-amber-950/35 border-amber-400/70'
                              : drnState === 'ready'
                                ? 'bg-[#0c1b26] border-teal-400/75'
                                : 'bg-[#0b131d] border-amber-500/50'
                        }`}>
                        <DroneArt
                          droneId={drn.weaponId}
                          variant="sprite"
                          tier={drn.tier}
                          state={getDroneVisualStateFromCombat(drn)}
                          reducedMotion={reducedMotion}
                          className="w-8 h-8 shrink-0"
                        />
                        <div className="min-w-0 flex-1 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-1 text-[9px] flex-wrap">
                            <span
                              className="font-black truncate"
                              style={{color: def.droneAccentColor ?? '#14b8a6'}}>
                              {def.shortName} Mk {drn.tier}
                            </span>
                            <span className="text-slate-400 font-bold shrink-0">
                              {isDestroyed
                                ? 'LOST'
                                : drn.jammedTurns > 0
                                  ? `JAM ${drn.jammedTurns}t`
                                  : drn.lastActionText ?? `${drn.powerCost}P`}
                            </span>
                          </div>
                          <DroneStateBadgeAndChargeBar
                            state={drnState}
                            weaponId={drn.weaponId}
                            chargeProgress={drnChargeProg}
                            chargeTurns={drnChargeTurns}
                            cooldownTurns={drn.cooldownTurns ?? 0}
                          />
                          {drnPreview && (
                            <div className="text-[9px] text-amber-200 font-bold truncate">
                              {def.shortName} &gt; {drnPreview.targetLabel}
                            </div>
                          )}
                          <DroneHealthBar hull={drn.hull} maxHull={drn.maxHull} compact />
                        </div>
                        <div className="flex flex-col sm:flex-row items-center gap-1 shrink-0">
                          {canPickTarget && !enc.resolved && (
                            <button
                              type="button"
                              disabled={!isPlanningPhase}
                              onClick={() => setPickerSourceId(drn.instanceId)}
                              className="min-h-[44px] px-2 rounded border border-cyan-400/70 bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-200 font-black text-[9px] disabled:opacity-40">
                              TGT
                            </button>
                          )}
                          {!isDestroyed && !enc.resolved && (
                            <button
                              type="button"
                              disabled={!isPlanningPhase}
                              title={
                                sameTurnRefund
                                  ? 'Recall in same Planning phase: returns to Docked, frees Power & refunds +1 Drone Part!'
                                  : 'Recall drone safely to Docked and free Reactor Power (0 enemy turn cost).'
                              }
                              onClick={() =>
                                onAction(
                                  drn.source === 'bay'
                                    ? {
                                        type: 'recall_bay_drone',
                                        instanceId: drn.instanceId,
                                      }
                                    : {
                                        type: 'recall_hardpoint_drone',
                                        hardpointId: drn.key,
                                      },
                                )
                              }
                              className="min-h-[44px] px-2 rounded border border-amber-400/70 bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 font-black text-[9px] flex items-center gap-1 disabled:opacity-40">
                              <DroneRecallIcon className="w-3 h-3" />
                              <span>{sameTurnRefund ? 'REC +1P' : 'REC'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Hostile Contacts Column (Ordered 1st on Portrait, 2nd Side-by-Side on Landscape/Desktop) */}
          <div className={`${isPortrait ? 'order-1' : 'order-2'} flex flex-col gap-1.5`}>
            {isMultiEnemy && !enc.resolved && (
              <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-slate-400 px-0.5">
                <span className="font-bold text-amber-300">
                  HOSTILES ({activeEnemies.length}/{enc.enemies.length})
                </span>
                <span>
                  {showTouchControls
                    ? 'Tap ship to target'
                    : 'Click or Tab to switch target'}
                </span>
              </div>
            )}

            {enc.enemies.map((enemy, idx) => {
              const alive = isEnemyActive(enemy);
              const isTargeted =
                alive && idx === enc.selectedEnemyIndex && !enc.resolved;
              const enemySpoofPct =
                exp.shipId === 'specter'
                  ? getSpecterSpoofChanceForEnemy(exp, enemy)
                  : 0;
              const eTplId = resolveEnemyTemplateId(enemy);
              const eHullRatio = enemy.hull / Math.max(1, enemy.maxHull);
              const eDmgState =
                eHullRatio <= 0.35
                  ? 'critical'
                  : eHullRatio <= 0.7
                    ? 'damaged'
                    : 'intact';
              const liveEnemyDrones = (enemy.activeEnemyDrones ?? []).filter(
                (d) => !d.destroyed,
              );

              return (
                <div
                  key={enemy.id}
                  role="button"
                  tabIndex={alive && !enc.resolved ? 0 : -1}
                  onDragOver={(e) => {
                    if (alive && draggedSourceId) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (alive && draggedSourceId && !enc.resolved) {
                      onAction({
                        type: 'assign_weapon_target',
                        sourceId: draggedSourceId,
                        assignment: {
                          mode: 'manual',
                          targetKind: 'ship',
                          enemyId: enemy.id,
                          systemId: 'hull',
                          threatId: null,
                        },
                      });
                      setDraggedSourceId(null);
                    }
                  }}
                  onClick={() => {
                    if (alive && !enc.resolved) {
                      onAction({type: 'select_enemy', index: idx});
                    }
                  }}
                  onKeyDown={(e) => {
                    if (
                      alive &&
                      !enc.resolved &&
                      (e.key === 'Enter' || e.key === ' ')
                    ) {
                      e.preventDefault();
                      onAction({type: 'select_enemy', index: idx});
                    }
                  }}
                  style={
                    isTargeted
                      ? {
                          borderColor: ship.accentColor,
                          boxShadow: reduceEffects
                            ? undefined
                            : `0 0 12px rgba(${ship.accentRgb}, 0.28)`,
                        }
                      : undefined
                  }
                  className={`w-full min-h-[44px] text-left rounded-lg p-2 flex flex-col gap-1.5 transition-all ${
                    !alive
                      ? 'bg-[#070c12]/65 border border-dashed border-slate-700 opacity-55 cursor-not-allowed'
                      : draggedSourceId
                        ? 'bg-[#121c2a] border-2 border-amber-400 cursor-copy'
                        : isTargeted
                          ? 'bg-[#070c12] border-2'
                          : 'bg-[#070c12] border border-red-500/45 hover:border-amber-400/80 cursor-pointer'
                  }`}>
                  <div className="flex items-center gap-2">
                    <div className="w-20 h-11 shrink-0 bg-[#050a10] rounded border border-red-900/60 overflow-hidden flex items-center justify-center">
                      <ProceduralEnemyArt
                        templateId={eTplId}
                        damageState={eDmgState}
                        isLeader={Boolean(enemy.isLeader)}
                        showSystemZones={alive && effPoweredSensors >= 2}
                        systemHealth={
                          enemy.systemHealth ?? createEnemySystemHealth(enemy)
                        }
                        reducedMotion={reducedMotion}
                        reduceEffects={reduceEffects}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-black truncate ${
                            !alive
                              ? 'text-slate-400 line-through'
                              : 'text-red-300'
                          }`}>
                          {enemy.name}
                        </span>
                        {!alive ? (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black shrink-0 ${
                              enemy.fled
                                ? 'bg-emerald-950 border border-emerald-400/70 text-emerald-200'
                                : 'bg-red-950 border border-red-500/70 text-red-200'
                            }`}>
                            {enemy.fled ? '[FLED]' : '[DESTROYED]'}
                          </span>
                        ) : isTargeted && isMultiEnemy ? (
                          <span
                            style={{
                              backgroundColor: ship.accentColor,
                              color: '#020617',
                            }}
                            className="px-1.5 py-0.5 rounded text-[9px] font-black shrink-0">
                            [TARGETED]
                          </span>
                        ) : isMultiEnemy && !enc.resolved ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold border border-slate-700 text-slate-300 shrink-0">
                            TARGET
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-300 gap-1">
                        <span>
                          HULL {enemy.hull}/{enemy.maxHull}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[9px] font-bold ${
                              enemy.enemyTypeTag === 'ORGANIC'
                                ? 'text-lime-300'
                                : 'text-cyan-300'
                            }`}>
                            {enemy.enemyTypeTag === 'ORGANIC' ? 'ORG' : 'ELC'}
                          </span>
                          <span className="text-slate-400">
                            ATK {enemy.attack}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {alive && (
                    <>
                      <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
                        <div
                          className="h-full bg-red-500 transition-all"
                          style={{
                            width: `${Math.round(
                              (enemy.hull / Math.max(1, enemy.maxHull)) * 100,
                            )}%`,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-1 flex-wrap">
                        <ShieldPips
                          current={enemy.shields}
                          max={enemy.maxShields}
                          color="#38bdf8"
                        />
                        <div className="flex items-center gap-1 flex-wrap">
                          {enemy.jammedTurns > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[9px] font-bold">
                              JAMMED {enemy.jammedTurns}t
                            </span>
                          )}
                          {enemy.hackEffect && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[9px] font-black">
                              HACKED {enemy.hackEffect.turns}t
                            </span>
                          )}
                          {enemy.hasPointDefense && (
                            <span
                              title="Enemy Point Defense: can intercept incoming missiles & torpedoes"
                              className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-400/70 text-amber-200 text-[8px] font-black">
                              PD
                            </span>
                          )}
                          {enemy.hasDefenseDrone && (
                            <span
                              title="Enemy Defense Drone: intercepts incoming missiles & torpedoes"
                              className="px-1.5 py-0.5 rounded bg-violet-950/90 border border-violet-400/70 text-violet-200 text-[8px] font-black">
                              DEF DRN
                            </span>
                          )}
                          {exp.shipId === 'specter' &&
                            isMultiEnemy &&
                            enemySpoofPct > 0 && (
                              <span className="px-1 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-[8px] font-bold">
                                SPOOF {enemySpoofPct}%
                              </span>
                            )}
                        </div>
                      </div>

                      {/* Enemy Debuff Badges (On-Fire, Breach, Scrambled, Graviton) */}
                      {((enemy.burnTurns ?? 0) > 0 ||
                        (enemy.breachTurns ?? 0) > 0 ||
                        (enemy.scrambledTurns ?? 0) > 0 ||
                        (enemy.gravitonTurns ?? 0) > 0) && (
                        <div className="flex items-center gap-1 flex-wrap">
                          {(enemy.burnTurns ?? 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-orange-600 text-slate-950 text-[8px] font-black">
                              FIRE {enemy.burnTurns}t
                            </span>
                          )}
                          {(enemy.breachTurns ?? 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-red-500 text-slate-950 text-[8px] font-black">
                              BREACH {enemy.breachTurns}t
                            </span>
                          )}
                          {(enemy.scrambledTurns ?? 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[8px] font-black">
                              SCRAMBLED {enemy.scrambledTurns}t
                            </span>
                          )}
                          {(enemy.gravitonTurns ?? 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-pink-400 text-slate-950 text-[8px] font-black">
                              GRAV -30% EVD {enemy.gravitonTurns}t
                            </span>
                          )}
                        </div>
                      )}

                      <SubsystemPills subsystems={enemy.subsystems} />

                      {/* Sensor-Gated Enemy Weapons & Reactor Scan (Lv.1 / Lv.2 / Lv.3+) */}
                      <div className="bg-[#0b131d] border border-slate-800 rounded px-2 py-1 text-[9px] flex flex-col gap-0.5">
                        {effPoweredSensors <= 0 ? (
                          <span className="text-red-400 font-bold">
                            SENSORS UNPOWERED (0 PWR) — Enemy Scan Blind
                          </span>
                        ) : effPoweredSensors === 1 ? (
                          <span className="text-slate-400">
                            SNS Lv.1: {enemy.enemyTypeTag} Contact (Upgrade Sensors to Lv.2+ for weapon scan)
                          </span>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-1 text-cyan-300 font-bold">
                              <span>
                                {enemy.combatArchetypeLabel ?? enemy.subtitle}
                              </span>
                              {effPoweredSensors >= 3 && enemy.powerBreakdown && (
                                <span className="text-amber-300 shrink-0">
                                  PWR W{enemy.powerBreakdown.weapons}/S
                                  {enemy.powerBreakdown.shields}/E
                                  {enemy.powerBreakdown.engines}
                                </span>
                              )}
                            </div>
                            {enemy.weapons && enemy.weapons.length > 0 && (
                              <div className="text-slate-300 flex flex-wrap gap-x-2">
                                {enemy.weapons.map((w, wi) => (
                                  <span key={wi}>
                                    • {w.name}
                                    {effPoweredSensors >= 3
                                      ? ` (${w.damage}d/${w.chargeTurns}t)`
                                      : ''}
                                  </span>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {liveEnemyDrones.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap bg-red-950/35 border border-red-500/45 rounded px-1.5 py-1">
                          {liveEnemyDrones.map((ed) => (
                            <span
                              key={ed.id}
                              className="inline-flex items-center gap-1 text-[9px] font-bold text-red-200">
                              <UnifiedDroneArt
                                droneId={ed.droneId}
                                hostile
                                state={ed.hull < ed.maxHull ? 'damaged' : 'active'}
                                reducedMotion={reducedMotion}
                                className="w-5 h-5 shrink-0"
                              />
                              <span>
                                {ed.name} ({ed.hull}/{ed.maxHull})
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      {!enc.resolved && (
                        <div className="px-2 py-1 rounded bg-red-950/50 border border-red-500/45 text-[10px] text-amber-200 font-semibold leading-tight">
                          INTENT:{' '}
                          {(enemy.subsystems.weapons > 0 ||
                            enemy.hackEffect?.mode === 'lock_weapons') &&
                          enemy.intent.type !== 'recharge_shields'
                            ? 'WEAPONS OFFLINE (Skips!)'
                            : effPoweredSensors >= 2
                              ? enemy.intent.label
                              : effPoweredSensors === 0
                                ? 'UNKNOWN (Sensors Unpowered!)'
                                : enemy.intent.type === 'recharge_shields'
                                  ? 'Recharging Deflectors'
                                  : `Targeting ${
                                      enemy.intent.targetPlayerSystem
                                        ? SYSTEM_TARGET_META[
                                            enemy.intent.targetPlayerSystem
                                          ].label
                                        : 'Hull'
                                    } (~${enemy.intent.damage} dmg)`}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Interception FX & Color-Coded Weapon-to-Target Vector Lines */}
        <InterceptionFxBanner enc={enc} reducedMotion={reducedMotion} />
        {!enc.resolved && (
          <CombatTargetingLinesSvg
            exp={exp}
            enc={enc}
            reducedMotion={reducedMotion}
          />
        )}

        {/* Combat Log */}
        <div
          className={`bg-[#070c12] border border-slate-800 rounded-lg p-2 ${
            isLandscapePhone ? 'max-h-14' : 'max-h-20'
          } overflow-y-auto flex flex-col gap-0.5 text-[10px] sm:text-[11px] text-slate-200`}>
          {enc.log.map((line, i) => (
            <div
              key={i}
              className={
                i === 0 ? 'text-amber-200 font-semibold' : 'text-slate-400'
              }>
              &gt; {line}
            </div>
          ))}
        </div>
          </div>

          {/* RIGHT ACTION COLUMN (Landscape/Desktop) OR PINNED BOTTOM CONTROLS (Portrait) */}
          <div
            className={`${
              isPortrait
                ? 'shrink-0 border-t border-slate-800 bg-[#09111a] p-2 max-h-[54%] overflow-y-auto touch-auto flex flex-col gap-2'
                : `${isLandscapePhone ? 'w-[310px]' : 'w-[370px]'} shrink-0 bg-[#09111a] p-2.5 overflow-y-auto touch-auto flex flex-col gap-2`
            }`}>
        {/* Tactical Controls or Resolution */}
        {!enc.resolved ? (
          <div className="flex flex-col gap-2">
            {/* Collapsible In-Combat Reactor Power Quick-Bar */}
            <div className="bg-[#070c12] border border-cyan-500/45 rounded-lg p-2 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setPowerBarOpen((v) => !v)}
                  className="min-h-[34px] px-2.5 rounded border border-cyan-400/60 bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-200 font-black text-[10px] flex items-center gap-1.5">
                  <Zap size={12} className="text-amber-300" />
                  <span>
                    REACTOR GRID ({bd.allocatedPower}/{bd.totalPower} PWR ·{' '}
                    {bd.availablePower} FREE) {powerBarOpen ? '▲' : '▼'}
                  </span>
                </button>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${
                      exp.reactor.hasPowerRelays
                        ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
                        : 'bg-cyan-950/70 border-cyan-500/50 text-cyan-200'
                    }`}>
                    {exp.reactor.hasPowerRelays
                      ? 'RELAYS: KEEP CHARGE'
                      : 'PLANNING: FREE PWR'}
                  </span>
                  {exp.reactor.hasBatteries && (
                    <button
                      type="button"
                      disabled={
                        exp.reactor.batteryActiveTurns > 0 ||
                        exp.reactor.batteryUsedThisCombat
                      }
                      onClick={() => onAction({type: 'combat_activate_battery'})}
                      className="min-h-[34px] px-2 rounded border border-amber-400 bg-amber-950/80 hover:bg-amber-800/80 text-amber-200 font-black text-[9px] disabled:opacity-40">
                      {exp.reactor.batteryActiveTurns > 0
                        ? `BAT +2 (${exp.reactor.batteryActiveTurns}t)`
                        : exp.reactor.batteryUsedThisCombat
                          ? 'BAT USED'
                          : '⚡ +2 BAT'}
                    </button>
                  )}
                </div>
              </div>

              {powerBarOpen && (
                <ReactorPowerGrid
                  exp={exp}
                  inCombat
                  onAdjustPower={(sys, delta) =>
                    onAction({type: 'combat_adjust_power', system: sys, delta})
                  }
                  onActivateBattery={() =>
                    onAction({type: 'combat_activate_battery'})
                  }
                />
              )}
            </div>

            {/* Dedicated Drone Bays Launch Rack (Halcyon & Ships With Drone Control Unit) */}
            {getMaxDroneBays(exp) > 0 && (() => {
              const maxBays = getMaxDroneBays(exp);
              const activeBayCount = (enc.activeDrones ?? []).filter(
                (d) => d.source === 'bay' && d.status !== 'destroyed',
              ).length;
              const combatHoldDrones = (exp.droneSystems?.droneHold ?? []).filter(
                (d) => isCombatDeployableDrone(d.weaponId),
              );
              return (
                <div className="bg-[#07131a] border border-teal-500/55 rounded-lg p-2 flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[9px] uppercase font-black">
                    <span className="text-teal-300 flex items-center gap-1">
                      <DroneBayIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        DRONE BAYS ({activeBayCount}/{maxBays} ACTIVE · FREE PLANNING PREP)
                      </span>
                    </span>
                    <span className="text-amber-300 flex items-center gap-1">
                      <DronePartsIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {exp.resources.droneParts} PARTS · {bd.availablePower} FREE PWR
                      </span>
                    </span>
                  </div>
                  {combatHoldDrones.length === 0 ? (
                    <div className="text-[10px] text-slate-400">
                      No drones remaining in Drone Hold.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {combatHoldDrones.map((inst) => {
                        const st = getEffectiveWeaponStats(inst);
                        const activeRuntime =
                          (enc.activeDrones ?? []).find(
                            (d) =>
                              d.instanceId === inst.instanceId &&
                              d.status !== 'destroyed' &&
                              d.state !== 'destroyed',
                          ) ?? null;
                        const launched = Boolean(activeRuntime);
                        const needsPart = st.def.ammoCost > 0;
                        const canLaunch =
                          isPlanningPhase &&
                          !launched &&
                          activeBayCount < maxBays &&
                          (!needsPart || exp.resources.droneParts >= 1) &&
                          bd.availablePower >= st.powerCost;
                        const sameTurnRefund = Boolean(
                          activeRuntime?.launchedThisTurn &&
                            activeRuntime?.partSpentOnLaunch,
                        );
                        const chgTurns =
                          activeRuntime?.chargeTurns ??
                          getDroneLaunchChargeTurns(inst.weaponId);
                        const chgProg = activeRuntime?.chargeProgress ?? 0;

                        return (
                          <div
                            key={inst.instanceId}
                            className={`rounded border px-2 py-1.5 flex items-center justify-between gap-2 ${
                              launched
                                ? 'bg-teal-950/50 border-teal-400'
                                : 'bg-[#0b131d] border-slate-700'
                            }`}>
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              <DroneArt
                                droneId={inst.weaponId}
                                variant="icon"
                                tier={inst.tier}
                                state={
                                  activeRuntime
                                    ? getDroneVisualStateFromCombat(activeRuntime)
                                    : 'docked'
                                }
                                reducedMotion={reducedMotion}
                                className="w-9 h-9 shrink-0"
                              />
                              <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                                <div
                                  className="text-[10px] font-black truncate"
                                  style={{color: st.def.droneAccentColor ?? '#14b8a6'}}>
                                  {st.def.shortName} {st.tierLabel}
                                </div>
                                <div className="flex items-center gap-1 flex-wrap">
                                  <PowerCostBadge powerCost={st.powerCost} compact />
                                  <DroneStateBadgeAndChargeBar
                                    state={activeRuntime ? activeRuntime.state : 'docked'}
                                    weaponId={inst.weaponId}
                                    chargeProgress={chgProg}
                                    chargeTurns={chgTurns}
                                    cooldownTurns={activeRuntime?.cooldownTurns ?? 0}
                                    showBar={launched}
                                  />
                                </div>
                              </div>
                            </div>
                            {launched ? (
                              <button
                                type="button"
                                disabled={!isPlanningPhase}
                                title={
                                  sameTurnRefund
                                    ? 'Recall before firing to dock cleanly and refund +1 Drone Part'
                                    : 'Recall drone to Docked and return Reactor Power'
                                }
                                onClick={() =>
                                  onAction({
                                    type: 'recall_bay_drone',
                                    instanceId: inst.instanceId,
                                  })
                                }
                                className="min-h-[44px] px-2 rounded border border-amber-400 bg-amber-950/70 hover:bg-amber-900 text-amber-200 font-black text-[9px] flex items-center gap-1 shrink-0 disabled:opacity-40">
                                <DroneRecallIcon className="w-3 h-3" />
                                <span>{sameTurnRefund ? 'REC +1P' : 'RECALL'}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!canLaunch}
                                onClick={() =>
                                  onAction({
                                    type: 'launch_bay_drone',
                                    instanceId: inst.instanceId,
                                  })
                                }
                                className="min-h-[44px] px-2 rounded bg-teal-400 hover:bg-teal-300 text-slate-950 font-black text-[9px] flex items-center gap-1 shrink-0 disabled:opacity-35 disabled:bg-slate-700 disabled:text-slate-300">
                                <DroneLaunchIcon className="w-3 h-3" />
                                <span>
                                  {activeBayCount >= maxBays
                                    ? 'BAYS FULL'
                                    : bd.availablePower < st.powerCost
                                      ? `NEED ${st.powerCost}P`
                                      : 'LAUNCH'}
                                </span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Mounted Weapon Hardpoints & Per-Weapon Targeting Rack */}
            <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[9px] uppercase font-bold text-slate-400">
                <span>
                  WEAPONS &amp; TARGETS ({readyOffensive.length} READY)
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {selectedEnemy && (
                    <button
                      type="button"
                      onClick={() =>
                        onAction({
                          type: 'assign_all_to_target',
                          enemyId: selectedEnemy.id,
                        })
                      }
                      className="min-h-[28px] px-1.5 rounded border border-amber-400/60 bg-amber-950/50 text-amber-200 font-black text-[8px]">
                      FOCUS ALL
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAction({type: 'toggle_target_lines'})}
                    className="min-h-[28px] px-1.5 rounded border border-cyan-500/50 bg-cyan-950/40 text-cyan-200 font-black text-[8px]">
                    LINES {(enc.showTargetLines ?? true) ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
              <div className="text-[9px] text-amber-300 font-bold">
                MSL {exp.resources.missiles} · TORP {exp.resources.torpedoes}
                {(exp.resources.maxVoidBombs ?? 0) > 0
                  ? ` · VBMB ${exp.resources.voidBombs ?? 0}`
                  : ''}{' '}
                · AMMO {exp.resources.cannonAmmo} · DRN {exp.resources.droneParts}
              </div>
              <div
                className={
                  isPortrait
                    ? 'flex gap-1.5 overflow-x-auto touch-auto snap-x pb-0.5'
                    : 'grid grid-cols-1 gap-1.5'
                }>
                {hardpointStates
                  .filter((h) => h.stats !== null)
                  .map(({hp, stats, effCharge, curCharge, ready, hasAmmo}) => {
                    const st = stats!;
                    const sm = HARDPOINT_SIZE_META[hp.size];
                    const isDroneDeployable =
                      isCombatDeployableDrone(st.def.id) &&
                      hp.powered &&
                      !enc.deployedDrones?.[hp.id];
                    const isDroneDeployed = Boolean(enc.deployedDrones?.[hp.id]);
                    const assign =
                      enc.weaponTargets?.[hp.id] ??
                      createDefaultWeaponAssignment(
                        hp.id,
                        st.def,
                        enc,
                        defaultWeaponTargeting,
                      );
                    const preview = evaluateTargetPreview(
                      exp,
                      enc,
                      hp.weapon!,
                      assign,
                      curCharge,
                      effCharge,
                      assistOn,
                      hp.powered,
                    );
                    const topWarning = preview.warnings[0] ?? null;

                    return (
                      <div
                        key={hp.id}
                        draggable={!showTouchControls && hp.powered}
                        onDragStart={() => setDraggedSourceId(hp.id)}
                        onDragEnd={() => setDraggedSourceId(null)}
                        className={`${
                          isPortrait ? 'snap-start shrink-0 min-w-[235px]' : ''
                        } rounded border px-2 py-1.5 flex flex-col gap-1 ${
                          !hp.powered
                            ? 'bg-[#101218] border-amber-500/45 opacity-75'
                            : ready || isDroneDeployed || st.def.isPassiveDefense
                              ? 'bg-[#0e1a27] border-cyan-500/55'
                              : 'bg-[#0b131d] border-slate-700'
                        }`}>
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span
                                className="px-1 rounded text-[8px] font-black text-slate-950"
                                style={{backgroundColor: sm.color}}>
                                {sm.short}
                              </span>
                              <span className="text-[10px] font-black text-slate-100 truncate">
                                {st.def.shortName} {st.tierLabel}
                              </span>
                              <TargetModeBadge
                                mode={assign.mode}
                                retargeting={(assign.retargetDelay ?? 0) > 0}
                              />
                            </div>
                            <div className="text-[9px] text-amber-200 font-bold truncate mt-0.5">
                              {st.def.shortName} &gt; {preview.targetLabel}
                            </div>
                            {showHitChance && hp.powered && (
                              <div className="text-[9px] text-cyan-200 truncate">
                                {preview.summaryText}
                              </div>
                            )}
                            {topWarning && hp.powered && (
                              <div
                                className={`text-[8px] font-bold truncate ${
                                  topWarning.severity === 'crimson'
                                    ? 'text-red-300'
                                    : 'text-amber-300'
                                }`}>
                                ⚠ {topWarning.text}
                              </div>
                            )}
                            {!hp.powered && (
                              <div className="text-[9px] text-amber-300 font-bold">
                                [OFFLINE — NEED {st.powerCost}P]
                              </div>
                            )}
                            {hp.powered && ready && !st.def.isPassiveDefense && !st.def.isDrone && st.def.specialEffect !== 'void_bomb_aoe' && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[8px] font-black mt-0.5">
                                READY
                              </span>
                            )}
                            {hp.powered && !ready && !st.def.isPassiveDefense && !st.def.isDrone && st.def.specialEffect !== 'void_bomb_aoe' && (
                              <div className="flex flex-col gap-0.5 mt-0.5">
                                <span className="text-[9px] text-amber-300 font-bold">
                                  {!hasAmmo
                                    ? 'NO AMMO'
                                    : `CHARGING (${curCharge}/${effCharge})`}
                                </span>
                                {hasAmmo && (
                                  <div className="w-full max-w-[120px] h-1.5 bg-slate-900 rounded overflow-hidden border border-slate-800">
                                    <div
                                      className="h-full bg-amber-400 transition-all"
                                      style={{
                                        width: `${Math.max(10, Math.round((curCharge / Math.max(1, effCharge)) * 100))}%`,
                                      }}
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {hp.powered && (!st.def.isDrone || isDroneDeployed) && (
                              <button
                                type="button"
                                disabled={!isPlanningPhase}
                                onClick={() =>
                                  setPickerSourceId(
                                    st.def.isDrone && hp.weapon
                                      ? hp.weapon.instanceId
                                      : hp.id,
                                  )
                                }
                                className="min-h-[44px] px-2 rounded border border-amber-400/80 bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 font-black text-[9px] disabled:opacity-40">
                                TARGET
                              </button>
                            )}
                            {isDroneDeployable && (
                              <button
                                type="button"
                                disabled={
                                  !isPlanningPhase ||
                                  (st.def.ammoCost > 0 && exp.resources.droneParts <= 0)
                                }
                                onClick={() =>
                                  onAction({
                                    type: 'deploy_drone',
                                    hardpointId: hp.id,
                                  })
                                }
                                className="min-h-[44px] px-2 rounded bg-violet-500 hover:bg-violet-400 text-slate-950 font-black text-[9px] disabled:opacity-40">
                                LAUNCH
                              </button>
                            )}
                            {isDroneDeployed && (
                              <button
                                type="button"
                                disabled={!isPlanningPhase}
                                onClick={() =>
                                  onAction({
                                    type: 'recall_hardpoint_drone',
                                    hardpointId: hp.id,
                                  })
                                }
                                className="min-h-[44px] px-2 rounded border border-amber-400 bg-amber-950/70 text-amber-200 font-black text-[9px] disabled:opacity-40">
                                RECALL
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!isPlanningPhase}
                              onClick={() =>
                                onAction({
                                  type: 'combat_toggle_weapon',
                                  hardpointId: hp.id,
                                })
                              }
                              className={`min-h-[44px] px-2 rounded border font-black text-[9px] disabled:opacity-40 ${
                                hp.powered
                                  ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200'
                                  : 'bg-amber-950/70 border-amber-400 text-amber-200'
                              }`}>
                              {hp.powered ? `${st.powerCost}P` : 'OFF'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Subsystem Target Selector */}
            {showTargetSelector && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#070c12] border border-slate-800 rounded-lg px-2.5 py-1.5">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[10px] text-slate-400 font-bold mr-1">
                    TARGET:
                  </span>
                  {(['hull', 'weapons', 'shields', 'engines'] as CombatTarget[]).map(
                    (tgt) => (
                      <button
                        key={tgt}
                        type="button"
                        onClick={() =>
                          onAction({type: 'set_target', target: tgt})
                        }
                        style={
                          enc.selectedTarget === tgt
                            ? {
                                backgroundColor: ship.accentColor,
                                color: '#020617',
                              }
                            : undefined
                        }
                        className={`min-h-[30px] px-2 rounded text-[10px] font-black uppercase border ${
                          enc.selectedTarget === tgt
                            ? 'border-white/30'
                            : 'bg-[#0b131d] border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}>
                        {tgt}
                      </button>
                    ),
                  )}
                </div>
              </div>
            )}

            {/* Specter Hack Mode Selector */}
            {exp.shipId === 'specter' && (
              <div className="flex items-center gap-1 flex-wrap bg-[#070c12] border border-emerald-500/30 rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] text-emerald-300 font-bold mr-1">
                  HACK MODE:
                </span>
                {(
                  [
                    {id: 'lock_weapons', label: 'Lock WPN'},
                    {id: 'overload', label: 'Overload (6 dmg)'},
                    {id: 'crack_cargo', label: 'Crack (+14 Scrap / 0 Shd)'},
                  ] as Array<{id: HackMode; label: string}>
                ).map((hm) => (
                  <button
                    key={hm.id}
                    type="button"
                    onClick={() =>
                      onAction({type: 'set_hack_mode', mode: hm.id})
                    }
                    className={`min-h-[30px] px-2 rounded text-[10px] font-bold border ${
                      enc.selectedHackMode === hm.id
                        ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                        : 'bg-[#0b131d] border-slate-700 text-slate-300'
                    }`}>
                    {hm.label}
                  </button>
                ))}
              </div>
            )}

            {/* Shardwing Tactical Stance Switcher Inside Combat Console */}
            {exp.shipId === 'shardwing' && (
              <ShardwingStanceSwitcher
                activeStance={exp.activeStance}
                inCombat
                disabled={!isPlanningPhase}
                cooldown={enc.stanceCooldown ?? 0}
                onSelectStance={(stance) =>
                  onAction({type: 'switch_stance', stance})
                }
              />
            )}

            {/* Void Bomb AoE Launcher Action Button (When Mounted) */}
            {voidBombEntry && voidBombEntry.stats && (
              <button
                type="button"
                disabled={!isPlanningPhase || !voidBombReady}
                onClick={() => onAction({type: 'fire_void_bomb'})}
                className="w-full min-h-[54px] px-3 py-2 rounded-lg border-2 border-fuchsia-400 bg-fuchsia-950/55 hover:bg-fuchsia-900/65 text-fuchsia-100 font-black text-xs flex flex-col items-start justify-center gap-0.5 disabled:opacity-40 shadow-[0_0_16px_rgba(232,121,249,0.22)]">
                <div className="w-full flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-fuchsia-200">
                    ☢ LAUNCH VOID BOMB ({exp.resources.voidBombs ?? 0} LEFT)
                    {decloakStrikeActive ? ' ★ +50% DECLOAK STRIKE!' : ''}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-fuchsia-400 text-slate-950 text-[9px] font-black shrink-0">
                    [AOE — HITS ALL ENEMIES]
                  </span>
                </div>
                <span className="text-[10px] text-fuchsia-100/85 font-normal">
                  {enc.voidBombUsedThisCombat
                    ? 'Expended for this encounter (1 use/combat)'
                    : !voidBombEntry.hp.powered
                      ? 'Bomb Bay unpowered — allocate 1 Power to fire'
                      : (exp.resources.voidBombs ?? 0) <= 0
                        ? 'Out of Void Bombs — restock at Military Outposts, Frontier Havens, or Relic Sites'
                        : `${voidBombEntry.stats.minDmg}–${voidBombEntry.stats.maxDmg} dmg to ALL ${activeEnemies.length} surviving ship${activeEnemies.length === 1 ? '' : 's'} + Strips & Locks Shields (2t) · Can fire while Cloaked!`}
                </span>
              </button>
            )}

            {/* Cloak + Drone Interaction Banner during Planning */}
            {isCloakedNow && (
              <div
                className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold leading-snug ${
                  hasReadyAttackingDrone
                    ? 'bg-amber-950/80 border-amber-400 text-amber-200'
                    : 'bg-violet-950/65 border-violet-400/75 text-violet-200'
                }`}>
                {hasReadyAttackingDrone ? (
                  <>
                    ⚠ CLOAK WARNING: Attacking drones will break Cloak on Fire —
                    recall/unpower them or use <strong>HOLD FIRE</strong> /{' '}
                    <strong>EVADE</strong> to preserve Cloak!
                  </>
                ) : (
                  <>
                    ✓ CLOAK ACTIVE ({enc.cloakTurns}t): Launching drones,
                    passive/defensive/healing drones, and charging drones will
                    NOT break Cloak!
                  </>
                )}
              </div>
            )}

            {/* Primary Action Bar (Solid Primary Fire / End Turn CTA + Crisp Outlined Secondary Actions) */}
            <div className="grid grid-cols-2 gap-1.5">
              {/* 1. Fire Volley (X WPN · Y DRN) OR End Turn */}
              <button
                type="button"
                disabled={!isPlanningPhase}
                onClick={() =>
                  onAction(hasAnyReadyVolley ? {type: 'attack'} : {type: 'end_turn'})
                }
                className={`col-span-2 min-h-[48px] px-3 py-2 rounded-lg font-black text-xs flex flex-col items-start justify-center disabled:opacity-45 ${
                  hasAnyReadyVolley
                    ? 'bg-red-500 hover:bg-red-400 text-slate-950'
                    : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                }`}>
                <span className="truncate max-w-full">
                  {!showTouchControls && (
                    <span className="opacity-75 mr-1">[1]</span>
                  )}
                  {primaryCtaLabel}
                  {hasAnyReadyVolley && decloakStrikeActive
                    ? ' (+50% DECLOAK!)'
                    : ''}
                </span>
                <span className="text-[10px] opacity-85 font-bold truncate max-w-full">
                  {primaryCtaSub}
                </span>
              </button>

              {/* Explicit Hold Fire / End Turn button when Cloaked & Offensive Fire is Ready */}
              {isCloakedNow && hasAnyReadyVolley && (
                <button
                  type="button"
                  disabled={!isPlanningPhase}
                  onClick={() => onAction({type: 'end_turn'})}
                  className="col-span-2 min-h-[44px] px-3 py-1.5 rounded-lg border border-violet-400 bg-violet-950/65 hover:bg-violet-900/75 text-violet-100 font-black text-[11px] flex items-center justify-between gap-2 disabled:opacity-40">
                  <span>HOLD FIRE / END TURN</span>
                  <span className="text-[9px] text-emerald-300">
                    PRESERVES CLOAK
                  </span>
                </button>
              )}

              {/* 2. Special Ability (Single button for standard ships; Stance summary for Shardwing; 3 buttons for Specter) */}
              {exp.shipId === 'shardwing' && shardwingStance ? (
                <div
                  className="min-h-[50px] px-3 py-2 rounded-lg border flex flex-col justify-center"
                  style={{
                    borderColor: `${shardwingStance.accentColor}88`,
                    backgroundColor: `rgba(${shardwingStance.accentRgb}, 0.14)`,
                  }}>
                  <span
                    className="text-xs font-black"
                    style={{color: shardwingStance.accentColor}}>
                    ACTIVE: {shardwingStance.name.toUpperCase()}
                  </span>
                  <span className="text-[10px] text-slate-300 line-clamp-1">
                    {shardwingStance.summary}
                  </span>
                </div>
              ) : ship.abilities.length === 1 ? (
                (() => {
                  const ab = ship.abilities[0];
                  const cd = enc.abilityCooldowns[ab.id] ?? 0;
                  const lackingMissiles =
                    ab.id === 'salvo' && exp.resources.missiles < 2;
                  const lackingCloakPwr =
                    (ab.id === 'cloak' ||
                      ab.id === 'improved_cloak' ||
                      ab.id === 'phase_cloak') &&
                    (exp.powerAllocation?.cloak ?? 0) < 2;
                  const lackingActiveDrones =
                    ab.id === 'drone_overdrive' &&
                    (enc.activeDrones ?? []).filter((d) => d.status !== 'destroyed')
                      .length === 0;
                  const disabled =
                    !isPlanningPhase ||
                    cd > 0 ||
                    lackingMissiles ||
                    lackingCloakPwr ||
                    lackingActiveDrones ||
                    (ab.id !== 'cloak' &&
                      ab.id !== 'improved_cloak' &&
                      ab.id !== 'phase_cloak' &&
                      ab.id !== 'fortress_protocol' &&
                      ab.id !== 'network_intrusion' &&
                      ab.id !== 'drone_overdrive' &&
                      enc.playerSubsystems.weapons > 0);
                  return (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onAction({type: 'ability', abilityId: ab.id})
                      }
                      style={{
                        borderColor: `${combatAccent}aa`,
                        backgroundColor: `rgba(${combatAccentRgb}, 0.16)`,
                      }}
                      className="min-h-[50px] px-3 py-2 rounded-lg border hover:brightness-115 text-slate-100 font-bold text-xs flex flex-col items-start justify-center disabled:opacity-40">
                      <span style={{color: combatAccent}}>
                        {!showTouchControls && (
                          <span className="text-amber-400 mr-1">[2]</span>
                        )}
                        {ab.shortLabel}{' '}
                        {cd > 0
                          ? `(CD ${cd}t)`
                          : lackingCloakPwr
                            ? '(NEED 2 PWR)'
                            : '(READY)'}
                      </span>
                      <span className="text-[10px] text-slate-300 font-normal line-clamp-1">
                        {lackingCloakPwr
                          ? 'Allocate 2 Power to Cloak in Reactor Grid'
                          : lackingMissiles
                            ? 'Requires at least 2 Missiles'
                            : lackingActiveDrones
                              ? 'Launch at least 1 drone first'
                              : ab.summary}
                      </span>
                    </button>
                  );
                })()
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {ship.abilities.map((ab) => {
                    const cd = enc.abilityCooldowns[ab.id] ?? 0;
                    return (
                      <button
                        key={ab.id}
                        type="button"
                        disabled={!isPlanningPhase || cd > 0}
                        onClick={() =>
                          onAction({type: 'ability', abilityId: ab.id})
                        }
                        style={{
                          borderColor: `${ship.accentColor}aa`,
                          backgroundColor: `rgba(${ship.accentRgb}, 0.15)`,
                        }}
                        className="min-h-[50px] px-1.5 py-1.5 rounded-lg border hover:brightness-115 text-slate-100 font-black text-[11px] flex flex-col items-center justify-center disabled:opacity-40">
                        <span style={{color: ship.accentColor}}>
                          {ab.shortLabel}
                        </span>
                        <span className="text-[9px] text-slate-300 font-normal">
                          {cd > 0
                            ? `CD ${cd}t`
                            : ab.id === 'spoof'
                              ? isMultiEnemy
                                ? `ALL ${spoofChance}%`
                                : `${spoofChance}%`
                              : 'READY'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 3. Evade (Secondary Outlined) */}
              <button
                type="button"
                disabled={!isPlanningPhase}
                onClick={() => onAction({type: 'evade'})}
                className="min-h-[46px] px-2.5 py-1.5 rounded-lg border border-cyan-400/75 bg-transparent hover:bg-cyan-950/50 text-cyan-100 font-bold text-xs flex flex-col items-start justify-center disabled:opacity-40">
                <span className="truncate max-w-full">
                  {!showTouchControls && (
                    <span className="text-amber-400 mr-1">[3]</span>
                  )}
                  EVADE (+1 SHD)
                </span>
                <span className="text-[9px] text-cyan-200/80 font-normal truncate max-w-full">
                  +30% Evasion
                </span>
              </button>

              {/* 4. Retreat + Optional Negotiate / Bribe */}
              <div className="col-span-2 flex gap-1.5">
                <button
                  type="button"
                  disabled={!isPlanningPhase || enginesUnpowered}
                  onClick={() => onAction({type: 'retreat'})}
                  className="flex-1 min-h-[48px] px-2.5 py-2 rounded-lg border border-violet-500/60 bg-violet-950/45 hover:bg-violet-900/55 text-violet-100 font-bold text-xs flex flex-col items-start justify-center disabled:opacity-40">
                  <span>
                    {!showTouchControls && (
                      <span className="text-amber-400 mr-1">[4]</span>
                    )}
                    RETREAT ({enginesUnpowered ? '0 PWR' : `${retreatChance}%`})
                  </span>
                  <span className="text-[10px] text-violet-200/80 font-normal">
                    {enginesUnpowered
                      ? 'Allocate Engine power to Retreat'
                      : enc.cloakTurns > 0
                        ? '100% Cloak escape!'
                        : shardwingStance?.guaranteedEscape
                          ? '100% Vector Stance escape!'
                          : ship.modifiers.retreatChancePenaltyPct > 0
                            ? '-20% Bulwark mass'
                            : 'Break engagement'}
                  </span>
                </button>

                {negCheck && (
                  <button
                    type="button"
                    disabled={!isPlanningPhase}
                    onClick={() => onAction({type: 'negotiate'})}
                    className="min-h-[48px] px-2.5 py-2 rounded-lg border border-emerald-500/60 bg-emerald-950/45 hover:bg-emerald-900/55 text-emerald-100 font-bold text-[11px] flex flex-col items-center justify-center shrink-0 disabled:opacity-40">
                    <span>HAIL</span>
                    <span className="text-[9px] text-emerald-200">
                      {negCheck.chance}%
                    </span>
                  </button>
                )}

                {tesseraStats?.emergencyJumpPerSector &&
                  !exp.tesseraEmergencyJumpUsed && (
                    <button
                      type="button"
                      disabled={!isPlanningPhase}
                      onClick={() => onAction({type: 'emergency_jump'})}
                      className="min-h-[48px] px-2.5 py-2 rounded-lg border border-purple-400 bg-purple-950/70 hover:bg-purple-900 text-purple-100 font-black text-[10px] flex flex-col items-center justify-center shrink-0 disabled:opacity-40">
                      <span>EMG JMP</span>
                      <span className="text-[9px] text-purple-200">100%</span>
                    </button>
                  )}

                {enc.bribeScrapCost > 0 && (
                  <button
                    type="button"
                    disabled={!isPlanningPhase || exp.resources.scrap < enc.bribeScrapCost}
                    onClick={() => onAction({type: 'bribe'})}
                    className="min-h-[48px] px-2.5 py-2 rounded-lg border border-amber-500/60 bg-amber-950/45 hover:bg-amber-900/55 text-amber-100 font-bold text-[11px] flex flex-col items-center justify-center shrink-0 disabled:opacity-40">
                    <span>BRIBE</span>
                    <span className="text-[9px] text-amber-200">
                      -{enc.bribeScrapCost}S
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="p-3 rounded-lg bg-emerald-950/35 border border-emerald-500/50 text-emerald-100 text-xs sm:text-sm">
              {enc.resolved.summary}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {enc.resolved.chips.map((c, i) => (
                <span
                  key={i}
                  className="px-2 py-1 rounded text-[11px] font-bold bg-[#070c12] border border-cyan-500/40 text-cyan-200">
                  {c}
                </span>
              ))}
            </div>
            <button
              type="button"
              autoFocus
              onClick={onClose}
              style={{backgroundColor: ship.accentColor}}
              className="w-full min-h-[48px] text-slate-950 hover:brightness-110 font-black text-sm rounded-lg">
              RESUME EXPEDITION
            </button>
          </div>
        )}
          </div>
        </div>
      </div>

      {/* Per-Weapon / Per-Drone Target Picker Sheet (Portrait Bottom Sheet / Desktop Side Panel) */}
      {!enc.resolved && pickerHardpoint && pickerHardpoint.hp.weapon && (
        <TargetPickerSheet
          exp={exp}
          enc={enc}
          sourceId={pickerHardpoint.hp.id}
          weaponInst={pickerHardpoint.hp.weapon}
          curCharge={pickerHardpoint.curCharge}
          maxCharge={pickerHardpoint.effCharge}
          isPowered={pickerHardpoint.hp.powered}
          assistOn={assistOn}
          showHitChance={showHitChance}
          isPortrait={isPortrait}
          reducedMotion={reducedMotion}
          reduceEffects={reduceEffects}
          onAction={onAction}
          onClose={() => setPickerSourceId(null)}
        />
      )}
      {!enc.resolved && pickerDrone && (
        <TargetPickerSheet
          exp={exp}
          enc={enc}
          sourceId={pickerDrone.instanceId}
          weaponInst={{
            instanceId: pickerDrone.instanceId,
            weaponId: pickerDrone.weaponId,
            tier: pickerDrone.tier,
            mod: null,
          }}
          curCharge={pickerDrone.chargeProgress ?? 1}
          maxCharge={pickerDrone.chargeTurns ?? 1}
          isPowered
          assistOn={assistOn}
          showHitChance={showHitChance}
          isPortrait={isPortrait}
          reducedMotion={reducedMotion}
          reduceEffects={reduceEffects}
          onAction={onAction}
          onClose={() => setPickerSourceId(null)}
        />
      )}

      {/* First Multi-Enemy Fight 1-Time Tutorial Overlay */}
      {!enc.resolved &&
        isMultiEnemy &&
        !targetingTutorialSeen &&
        onDismissTargetingTutorial && (
          <MultiEnemyTargetingTutorial
            onDismiss={onDismissTargetingTutorial}
          />
        )}
    </div>
  );
}

// ============================================================================
// SECTOR TRANSITION BRIEFING MODAL
// ============================================================================

export function SectorBriefingModal({
  exp,
  onAdvanceSector,
  onRetireVoyage,
}: {
  exp: ExpeditionState;
  onAdvanceSector: () => void;
  onRetireVoyage?: () => void;
}) {
  if (!exp.sectorBriefingOpen) return null;
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const vesselName = getVesselDisplayName(
    exp.shipId,
    exp.customShipName,
    exp.modularDesign,
  );
  const canRetire = exp.gameMode === 'endless' || exp.gameMode === 'extended';

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-40 bg-black/85 overflow-y-auto touch-auto flex flex-col items-center p-4">
      <div
        className="m-auto w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto bg-[#0b131d] border-2 rounded-xl shadow-2xl p-5 [@media(max-height:450px)]:p-3 flex flex-col items-center gap-3 font-mono text-center"
        style={{borderColor: ship.accentColor}}>
        <div className="w-16 h-16 [@media(max-height:450px)]:hidden">
          <ManifestArtSvg artKey="gate" className="w-full h-full" />
        </div>
        <div className="text-[11px] uppercase tracking-widest text-amber-400 font-bold">
          SECTOR {exp.sector} CHARTED ({exp.gameMode.toUpperCase()})
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-cyan-200">
          EXIT WORMHOLE STABILIZED
        </h2>
        {exp.milestoneBanner && (
          <div className="w-full rounded-lg bg-amber-950/60 border border-amber-400 px-3 py-2 text-[11px] text-amber-200 font-bold">
            {exp.milestoneBanner}
          </div>
        )}
        <p className="text-xs text-slate-300 leading-relaxed">
          Telemetry locked. Jumping to Sector {exp.sector + 1} grants +4 Fuel,
          reserve Supplies, +1 Probe, and -10 Crew Stress as {vesselName} pushes
          deeper into uncharted space.
        </p>
        <div className="w-full grid grid-cols-3 gap-2 text-[11px] bg-[#070c12] border border-slate-800 rounded-lg p-2.5">
          <div>
            <div className="text-slate-400 text-[10px]">SYSTEMS</div>
            <div className="text-cyan-300 font-bold">
              {exp.stats.systemsExplored}
            </div>
          </div>
          <div>
            <div className="text-slate-400 text-[10px]">LINKS</div>
            <div className="text-amber-300 font-bold">
              {exp.stats.wormholesMapped}
            </div>
          </div>
          <div>
            <div className="text-slate-400 text-[10px]">SCORE</div>
            <div className="text-emerald-300 font-bold">{exp.score}</div>
          </div>
        </div>
        <button
          type="button"
          autoFocus
          onClick={onAdvanceSector}
          style={{backgroundColor: ship.accentColor}}
          className="w-full min-h-[48px] text-slate-950 hover:brightness-110 font-black text-sm rounded-lg transition-all">
          ENGAGE SECTOR {exp.sector + 1} TRANSIT →
        </button>
        {canRetire && onRetireVoyage && (
          <button
            type="button"
            onClick={onRetireVoyage}
            className="w-full min-h-[44px] rounded-lg bg-[#101c2a] border border-emerald-400/60 hover:bg-emerald-950/50 text-emerald-200 font-bold text-xs">
            RETIRE VOYAGE SAFELY (FULL SCORE CREDIT)
          </button>
        )}
      </div>
    </div>
  );
}

export function ResourceHudIcons() {
  return {Heart, Shield, Zap, Package, Activity};
}
