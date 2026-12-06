import {computeModularDesignStats} from '../src/data/modularShip';
import {getShipBlueprint} from '../src/data/ships';
import {gameAudio} from '../utils/helper';
import {createRng} from './prng';
import {
  ExitHintKind,
  ExitSignalState,
  ExpeditionState,
  GravimetricReading,
  ResearchId,
  SectorMapData,
  SignalTrend,
  StarNode,
  StellarInterferenceType,
  TriangulationZone,
} from './types';

export interface SensorTierInfo {
  level: number;
  name: string;
  maxRangeJumps: number;
  summary: string;
}

export const SENSOR_TIER_INFO: Record<number, SensorTierInfo> = {
  1: {
    level: 1,
    name: 'Basic Gravimetric Receiver',
    maxRangeJumps: 4,
    summary: 'Signal bars only (±1 bar wobble unless Science ≥ 3), range 4 jumps.',
  },
  2: {
    level: 2,
    name: 'Gravimetric Array',
    maxRangeJumps: 6,
    summary: 'Accurate signal bars (±0 base error), max detection range 6 jumps.',
  },
  3: {
    level: 3,
    name: 'Directional Sensors',
    maxRangeJumps: 7,
    summary:
      'Projects a glowing directional arc toward the exit bearing on the star chart (range 7 jumps).',
  },
  4: {
    level: 4,
    name: 'Resonance Analyzer',
    maxRangeJumps: 8,
    summary:
      'Adds jump-distance readout (approx. N jumps) & auto-identifies Ghost Echoes (range 8 jumps).',
  },
  5: {
    level: 5,
    name: 'Deep Field Triangulator',
    maxRangeJumps: 10,
    summary:
      'Automatically projects the bounded exit region on the star map (range 10 jumps).',
  },
};

export interface ResearchProjectDef {
  id: ResearchId;
  name: string;
  shortName: string;
  dataCost: number;
  scrapCost: number;
  summary: string;
}

export const RESEARCH_PROJECTS: ResearchProjectDef[] = [
  {
    id: 'wormhole_harmonics',
    name: 'Wormhole Harmonics',
    shortName: 'Harmonics',
    dataCost: 5,
    scrapCost: 26,
    summary: '+1 gravimetric signal detection range permanently.',
  },
  {
    id: 'signal_filtering',
    name: 'Signal Filtering',
    shortName: 'Filtering',
    dataCost: 6,
    scrapCost: 30,
    summary:
      'Completely ignores nebula, pulsar, and black-hole sensor interference.',
  },
  {
    id: 'echo_discriminator',
    name: 'Echo Discriminator',
    shortName: 'Echo Disc.',
    dataCost: 6,
    scrapCost: 30,
    summary: 'Automatically flags Ghost Echoes as [FALSE ECHO] when detected.',
  },
  {
    id: 'long_range_telemetry',
    name: 'Long-Range Telemetry',
    shortName: 'Long-Range',
    dataCost: 7,
    scrapCost: 34,
    summary:
      'Probes and triangulation narrow the exit zone 30% faster across all sectors.',
  },
];

export const SIGNAL_BAR_LABELS: Record<number, string> = {
  0: 'No signal detected',
  1: 'Faint gravitational echo',
  2: 'Signal growing stronger',
  3: 'Strong distortion detected',
  4: 'Exit wormhole is close',
  5: 'Exit wormhole located',
};

export function getSignalHeatColor(bars: number): {
  stroke: string;
  fill: string;
  text: string;
  badgeBg: string;
} {
  if (bars >= 4) {
    return {
      stroke: '#f97316',
      fill: 'rgba(249, 115, 22, 0.24)',
      text: '#fb923c',
      badgeBg: 'rgba(124, 45, 18, 0.88)',
    };
  }
  if (bars === 3) {
    return {
      stroke: '#facc15',
      fill: 'rgba(250, 204, 21, 0.22)',
      text: '#fde047',
      badgeBg: 'rgba(113, 63, 18, 0.88)',
    };
  }
  if (bars === 2) {
    return {
      stroke: '#22d3ee',
      fill: 'rgba(34, 211, 238, 0.2)',
      text: '#67e8f9',
      badgeBg: 'rgba(22, 78, 99, 0.88)',
    };
  }
  return {
    stroke: '#64748b',
    fill: 'rgba(100, 116, 139, 0.16)',
    text: '#94a3b8',
    badgeBg: 'rgba(15, 23, 42, 0.88)',
  };
}

export function createInitialExitSignalState(
  shipId: ExpeditionState['shipId'] = 'vanguard',
  existingResearch: ResearchId[] = [],
  existingResearchData?: number,
  pingMuted = false,
): ExitSignalState {
  const defaultData = shipId === 'specter' ? 4 : shipId === 'lancer' ? 3 : 2;
  return {
    currentReading: null,
    previousBars: null,
    signalHistory: {},
    triangulationReadings: [],
    eventZoneBonus: 0,
    eventDirectionHintRad: null,
    eventJumpHintText: null,
    exitLocated: false,
    exitLocatedBannerTurn: null,
    researchData:
      typeof existingResearchData === 'number'
        ? existingResearchData
        : defaultData,
    unlockedResearch: [...existingResearch],
    signalHistoryOverlayOn: false,
    pingMuted,
  };
}

/**
 * Computes shortest-path navigable jump distances from EVERY node in `map`
 * to `targetNodeId` using reverse BFS across BOTH surveyed and unsurveyed
 * non-collapsed wormhole edges.
 */
export function computeReverseJumpDistances(
  map: SectorMapData,
  targetNodeId: string,
): Map<string, number> {
  const reverseAdj = new Map<string, string[]>();
  for (const n of map.nodes) {
    reverseAdj.set(n.id, []);
  }
  for (const e of map.edges) {
    if (e.collapsed) continue;
    // Navigable from e.from -> e.to, so reverse edge is e.to -> e.from
    reverseAdj.get(e.to)?.push(e.from);
    if (!e.directed) {
      reverseAdj.get(e.from)?.push(e.to);
    }
  }

  const dist = new Map<string, number>();
  if (!reverseAdj.has(targetNodeId)) return dist;
  dist.set(targetNodeId, 0);
  const queue: string[] = [targetNodeId];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    const curD = dist.get(cur) ?? 0;
    const prevs = reverseAdj.get(cur);
    if (!prevs) continue;
    for (const prev of prevs) {
      if (!dist.has(prev)) {
        dist.set(prev, curD + 1);
        queue.push(prev);
      }
    }
  }
  return dist;
}

export function getShortestJumpDistance(
  map: SectorMapData,
  fromNodeId: string,
  targetNodeId: string,
): number {
  const dists = computeReverseJumpDistances(map, targetNodeId);
  return dists.get(fromNodeId) ?? 99;
}

export function getSensorsOfficer(state: ExpeditionState) {
  return (
    state.crew.find((c) => c.alive && c.station === 'sensors') ?? null
  );
}

export function hasResearch(
  state: ExpeditionState,
  id: ResearchId,
): boolean {
  return Boolean(state.exitSignal?.unlockedResearch?.includes(id));
}

export function getPoweredSensorLevel(state: ExpeditionState): number {
  const allocated = state.powerAllocation?.sensors;
  if (typeof allocated === 'number') {
    return Math.max(0, Math.min(state.systems.sensors, allocated));
  }
  return state.systems.sensors;
}

export function canAutoFilterGhostEchoes(state: ExpeditionState): boolean {
  const effSens = getPoweredSensorLevel(state);
  if (effSens <= 0) return false;
  if (state.shipId === 'specter') return true;
  if (state.shipId === 'tessera' && state.modularDesign) {
    const mod = computeModularDesignStats(state.modularDesign);
    if (mod.autoFilterGhosts) return true;
  }
  if (effSens >= 4) return true;
  if (hasResearch(state, 'echo_discriminator')) return true;
  const officer = getSensorsOfficer(state);
  if (officer && officer.skills.science >= 4) return true;
  return false;
}

/**
 * Returns max gravimetric signal detection range in wormhole jumps.
 */
export function getGravimetricDetectionRange(state: ExpeditionState): number {
  const effSens = getPoweredSensorLevel(state);
  if (effSens <= 0) return 0;
  const tier =
    SENSOR_TIER_INFO[Math.max(1, Math.min(5, effSens))] ??
    SENSOR_TIER_INFO[1];
  let range = tier.maxRangeJumps;

  const ship = getShipBlueprint(state.shipId, state.modularDesign);
  // Lancer "Meridian" / Tessera Oracle Synergy: +1 gravimetric signal detection range
  if (ship.modifiers.sensorRangeBonus > 0) {
    range += ship.modifiers.sensorRangeBonus;
  }
  // Shardwing Precision Stance: +1 sensor range
  if (state.shipId === 'shardwing' && state.activeStance === 'precision') {
    range += 1;
  }

  // Sensors officer with Science >= 3 on Lv.1 Sensors adds +1 range (performing close to Lv.2)
  const officer = getSensorsOfficer(state);
  if (officer) {
    if (state.systems.sensors === 1 && officer.skills.science >= 3) {
      range += 1;
    } else if (officer.skills.science >= 5) {
      range += 1;
    }
  }

  // Lab Research: Wormhole Harmonics (+1 permanent detection range)
  if (hasResearch(state, 'wormhole_harmonics')) {
    range += 1;
  }

  return range;
}

export function jumpsToSignalBars(jumps: number, maxRange: number): number {
  if (jumps <= 1) return 5;
  if (jumps > maxRange) return 0;
  if (jumps === 2) return 4;
  if (jumps === 3) return maxRange >= 5 ? 3 : 2;
  if (jumps === 4) return maxRange >= 6 ? 2 : 1;
  if (jumps === 5 && maxRange >= 7) return 2;
  return 1;
}

export function getNodeInterference(node: StarNode): StellarInterferenceType {
  if (node.interference && node.interference !== 'none') {
    return node.interference;
  }
  if (node.type === 'nebula') return 'nebula';
  return 'none';
}

export function formatInterferenceLabel(t: StellarInterferenceType): string {
  if (t === 'nebula') return 'Ion Nebula';
  if (t === 'pulsar') return 'Pulsar Magnetosphere';
  if (t === 'black_hole') return 'Singularity Well';
  return 'Clear';
}

/**
 * Computes a gravimetric signal reading from `nodeId`, records it in `signalHistory`,
 * exposes Ghost Echoes if identifiable, and detects if the true Exit Wormhole has been locked.
 */
export function evaluateGravimetricReading(
  state: ExpeditionState,
  nodeId: string,
  source: GravimetricReading['source'],
  updateCurrent: boolean,
): {
  reading: GravimetricReading;
  newlyLocatedExit: boolean;
  newlyExposedGhostIds: string[];
} {
  const node = state.map.nodes.find((n) => n.id === nodeId);
  const exitNode = state.map.nodes.find((n) => n.id === state.map.exitNodeId);
  const fallback: GravimetricReading = {
    nodeId,
    bars: 0,
    trueBars: 0,
    trueJumps: 99,
    trend: 'none',
    uncertain: false,
    interfered: false,
    interferenceType: 'none',
    fooledByGhostEcho: false,
    source,
    turn: state.turn,
  };
  if (!node || !exitNode) {
    return {reading: fallback, newlyLocatedExit: false, newlyExposedGhostIds: []};
  }

  const effSensors = getPoweredSensorLevel(state);
  if (effSensors <= 0) {
    const blindReading: GravimetricReading = {
      ...fallback,
      uncertain: true,
      uncertaintyReason: 'Sensors UNPOWERED (0 PWR) — allocate Reactor Power to Sensors!',
    };
    if (updateCurrent) {
      state.exitSignal.currentReading = blindReading;
    }
    return {reading: blindReading, newlyLocatedExit: false, newlyExposedGhostIds: []};
  }

  const maxRange = getGravimetricDetectionRange(state);
  const trueJumps = getShortestJumpDistance(state.map, nodeId, exitNode.id);
  const trueBars = jumpsToSignalBars(trueJumps, maxRange);

  const newlyExposedGhostIds: string[] = [];
  const autoFilterGhosts = canAutoFilterGhostEchoes(state);

  // Visiting a Ghost Echo node exposes it immediately as a collapsed dead echo!
  if (node.isGhostEcho && !node.ghostEchoExposed && source === 'arrival') {
    node.ghostEchoExposed = true;
    newlyExposedGhostIds.push(node.id);
  }

  // Check active Ghost Echoes within detection range
  let fooledByGhostEcho = false;
  let ghostEchoNodeId: string | undefined;
  let bestGhostJumps = 99;
  let bestGhostNode: StarNode | null = null;

  for (const gNode of state.map.nodes) {
    if (!gNode.isGhostEcho || gNode.ghostEchoExposed) continue;
    const gJumps = getShortestJumpDistance(state.map, nodeId, gNode.id);
    if (gJumps <= maxRange) {
      if (autoFilterGhosts) {
        gNode.ghostEchoExposed = true;
        if (gNode.visibility === 'hidden') {
          gNode.visibility = 'rumored';
        }
        newlyExposedGhostIds.push(gNode.id);
      } else if (gJumps < trueJumps && gJumps < bestGhostJumps) {
        bestGhostJumps = gJumps;
        bestGhostNode = gNode;
      }
    }
  }

  let baseBars = trueBars;
  let targetForBearing = exitNode;

  if (bestGhostNode && bestGhostJumps < trueJumps && trueJumps > 1) {
    fooledByGhostEcho = true;
    ghostEchoNodeId = bestGhostNode.id;
    // Cap false ghost echo at 4 bars so it never falsely triggers the true Exit Located lock!
    baseBars = Math.min(4, Math.max(1, jumpsToSignalBars(bestGhostJumps, maxRange)));
    targetForBearing = bestGhostNode;
  }

  // Interference & crew status checks
  const rawInterference = getNodeInterference(node);
  const hasFiltering = hasResearch(state, 'signal_filtering');
  const interfered = rawInterference !== 'none' && !hasFiltering;

  const officer = getSensorsOfficer(state);
  const operatorStressed = Boolean(officer && officer.stress >= 65);
  const operatorInjured = Boolean(officer && officer.hp < officer.maxHp * 0.5);
  const operatorDegraded = operatorStressed || operatorInjured;

  const lv1Wobble =
    effSensors === 1 && !(officer && officer.skills.science >= 3);

  const rng = createRng(
    `${state.seed}:grav:s${state.sector}:${nodeId}:t${state.turn}:${source}`,
  );

  let displayedBars = baseBars;
  let uncertain = false;
  const reasons: string[] = [];

  if (interfered) {
    uncertain = true;
    reasons.push(
      `${formatInterferenceLabel(rawInterference)} interference scrambling sensors (mitigate via Signal Filtering research)`,
    );
    if (trueJumps > 0) {
      const mag = rawInterference === 'black_hole' ? 2 : 1;
      const offset = rng.int(-mag, mag);
      displayedBars = Math.max(0, Math.min(4, baseBars + offset));
    }
  } else if (operatorDegraded && officer) {
    uncertain = true;
    const statusParts: string[] = [];
    if (operatorStressed) statusParts.push(`high stress (${officer.stress}%)`);
    if (operatorInjured)
      statusParts.push(`injured (${officer.hp}/${officer.maxHp} HP)`);
    reasons.push(
      `Sensors operator ${officer.name.split(' ')[0]} has ${statusParts.join(' & ')}`,
    );
    if (trueJumps > 1 && rng.chance(0.65)) {
      const offset = rng.chance(0.5) ? 1 : -1;
      displayedBars = Math.max(0, Math.min(4, baseBars + offset));
    }
  } else if (lv1Wobble && trueJumps > 1) {
    // Lv.1 Basic Gravimetric Receiver: ±1 bar wobble
    const roll = rng.next();
    if (roll < 0.34) {
      displayedBars = Math.max(0, baseBars - 1);
    } else if (roll < 0.68) {
      displayedBars = Math.min(4, baseBars + 1);
    }
  }

  // If the true exit is already located or we are literally at the exit, ensure 5 bars when adjacent/at exit
  if (trueJumps === 0) {
    displayedBars = 5;
    fooledByGhostEcho = false;
    uncertain = false;
  } else if (trueJumps === 1 && !interfered) {
    displayedBars = 5;
    fooledByGhostEcho = false;
  }

  // Trend arrow vs previous reading (only for ship arrivals/updates)
  const prevBars = state.exitSignal.previousBars;
  let trend: SignalTrend = 'none';
  if (updateCurrent && prevBars !== null) {
    if (displayedBars > prevBars) trend = 'up';
    else if (displayedBars < prevBars) trend = 'down';
    else trend = 'same';
  }

  // Lv.3+ Directional Sensors arc bearing & cone half-angle
  let bearingRad: number | undefined;
  let bearingHalfAngleRad: number | undefined;
  if (effSensors >= 3 && trueJumps > 0) {
    const rawAngle = Math.atan2(
      targetForBearing.y - node.y,
      targetForBearing.x - node.x,
    );
    const sci = officer?.skills.science ?? 1;
    const baseHalfDeg =
      effSensors >= 5
        ? 18
        : effSensors === 4
          ? 26
          : 36;
    const narrowedDeg = Math.max(12, baseHalfDeg - sci * 2.5);
    const finalHalfDeg = interfered ? narrowedDeg + 18 : narrowedDeg;
    const jitterRad = interfered
      ? ((rng.next() - 0.5) * 32 * Math.PI) / 180
      : 0;
    bearingRad = rawAngle + jitterRad;
    bearingHalfAngleRad = (finalHalfDeg * Math.PI) / 180;
  }

  // Lv.4+ Resonance Analyzer jump-distance estimate
  let estimatedRangeText: string | undefined;
  if (effSensors >= 4) {
    const refJumps = fooledByGhostEcho ? bestGhostJumps : trueJumps;
    if (refJumps <= 0) {
      estimatedRangeText = 'AT EXIT GATE';
    } else if (refJumps === 1) {
      estimatedRangeText = '1 jump away';
    } else if (interfered || operatorDegraded) {
      const lo = Math.max(1, refJumps - 1);
      const hi = refJumps + 2;
      estimatedRangeText = `approx. ${lo}–${hi} jumps (?)`;
    } else {
      const lo = Math.max(1, refJumps - 1);
      const hi = refJumps + 1;
      estimatedRangeText =
        effSensors >= 5
          ? `approx. ${refJumps}–${refJumps + 1} jumps`
          : `approx. ${lo}–${hi} jumps`;
    }
  }

  const reading: GravimetricReading = {
    nodeId,
    bars: displayedBars,
    trueBars,
    trueJumps,
    trend,
    uncertain,
    uncertaintyReason: reasons.length > 0 ? reasons.join('; ') : undefined,
    interfered,
    interferenceType: rawInterference,
    fooledByGhostEcho,
    ghostEchoNodeId,
    estimatedRangeText,
    bearingRad,
    bearingHalfAngleRad,
    source,
    turn: state.turn,
  };

  // Store in Signal History (keep strongest/freshest reading per node)
  state.exitSignal.signalHistory[nodeId] = reading;

  if (updateCurrent) {
    if (state.exitSignal.currentReading && state.exitSignal.currentReading.nodeId !== nodeId) {
      state.exitSignal.previousBars = state.exitSignal.currentReading.bars;
      // Recalculate trend against the previous node's reading
      if (displayedBars > state.exitSignal.previousBars) reading.trend = 'up';
      else if (displayedBars < state.exitSignal.previousBars) reading.trend = 'down';
      else reading.trend = 'same';
    }
    state.exitSignal.currentReading = reading;
  }

  // Check Exit Located trigger (5 bars and not fooled by ghost echo)
  let newlyLocatedExit = false;
  if (displayedBars === 5 && !fooledByGhostEcho) {
    if (exitNode.visibility === 'hidden' || exitNode.visibility === 'rumored') {
      exitNode.visibility = 'scanned';
    }
    if (!state.exitSignal.exitLocated) {
      state.exitSignal.exitLocated = true;
      state.exitSignal.exitLocatedBannerTurn = state.turn;
      newlyLocatedExit = true;
    }
  }

  return {reading, newlyLocatedExit, newlyExposedGhostIds};
}

/**
 * Computes the shaded triangulation zone enclosing the true exit once 3+ distinct
 * systems have logged readings OR Sensors Lv.5 (Deep Field Triangulator) is active.
 * Rewards wide geometric spread across readings and Long-Range Telemetry research.
 */
export function computeTriangulationZone(
  state: ExpeditionState,
): TriangulationZone | null {
  const exitNode = state.map.nodes.find((n) => n.id === state.map.exitNodeId);
  if (!exitNode) return null;

  const readings = state.exitSignal.triangulationReadings;
  const hasDeepField = state.systems.sensors >= 5;
  const hasEventZone = state.exitSignal.eventZoneBonus > 0;

  if (readings.length < 3 && !hasDeepField && !hasEventZone) {
    return null;
  }

  // Compute geometric spread of logged readings
  let maxPairDist = 0;
  let maxTriangleArea = 0;
  for (let i = 0; i < readings.length; i++) {
    for (let j = i + 1; j < readings.length; j++) {
      const d = Math.hypot(
        readings[i].x - readings[j].x,
        readings[i].y - readings[j].y,
      );
      if (d > maxPairDist) maxPairDist = d;
      for (let k = j + 1; k < readings.length; k++) {
        const area =
          Math.abs(
            (readings[j].x - readings[i].x) * (readings[k].y - readings[i].y) -
              (readings[k].x - readings[i].x) * (readings[j].y - readings[i].y),
          ) * 0.5;
        if (area > maxTriangleArea) maxTriangleArea = area;
      }
    }
  }

  let spreadLabel: TriangulationZone['spreadLabel'] = 'NARROW';
  let spreadReduction = 0;
  if (readings.length >= 3) {
    if (maxPairDist >= 640 && maxTriangleArea >= 65000) {
      spreadLabel = 'WIDE';
      spreadReduction = 195;
    } else if (maxPairDist >= 380 && maxTriangleArea >= 22000) {
      spreadLabel = 'MODERATE';
      spreadReduction = 110;
    } else {
      spreadLabel = 'NARROW';
      spreadReduction = 40;
    }
  } else if (hasDeepField) {
    spreadLabel = 'MODERATE';
  }

  const reliableCount = readings.filter((r) => r.reliable).length;
  const extraReadings = Math.max(0, readings.length - 3);
  const longRangeBonus = hasResearch(state, 'long_range_telemetry') ? 0.7 : 1.0;

  // Base radius starts generous and shrinks sharply with spread, extra readings, Lv.5, and event hints
  let radius = 560;
  if (hasDeepField) {
    radius = Math.min(radius, 390);
  }
  if (readings.length >= 3) {
    const baseFromLogs =
      520 -
      spreadReduction -
      extraReadings * 68 -
      Math.min(4, reliableCount) * 18;
    radius = hasDeepField ? Math.min(radius, baseFromLogs - 55) : baseFromLogs;
  } else if (hasEventZone && !hasDeepField) {
    radius = 490;
  }

  // Apply event narrowing bonus
  if (state.exitSignal.eventZoneBonus > 0) {
    radius -= state.exitSignal.eventZoneBonus * 145;
  }

  // Apply Long-Range Telemetry research (30% faster narrowing!)
  radius = Math.round(radius * longRangeBonus);
  radius = Math.max(115, Math.min(580, radius));

  // Deterministic slight offset from true exit so the true exit is ALWAYS enclosed inside the zone
  const rng = createRng(
    `${state.seed}:trizone:s${state.sector}:n${readings.length}:b${Math.round(
      state.exitSignal.eventZoneBonus * 10,
    )}`,
  );
  const angle = rng.next() * Math.PI * 2;
  const offsetDist = radius * (0.14 + rng.next() * 0.28);
  const centerX = Math.max(
    110,
    Math.min(state.map.worldWidth - 110, exitNode.x + Math.cos(angle) * offsetDist),
  );
  const centerY = Math.max(
    110,
    Math.min(state.map.worldHeight - 110, exitNode.y + Math.sin(angle) * offsetDist),
  );

  // Identify candidate nodes inside the zone
  const candidateNodeIds = state.map.nodes
    .filter(
      (n) =>
        !n.isStart &&
        Math.hypot(n.x - centerX, n.y - centerY) <= radius &&
        !(n.isGhostEcho && n.ghostEchoExposed),
    )
    .map((n) => n.id);

  const tightLock = radius <= 235 || candidateNodeIds.length <= 3;

  return {
    centerX,
    centerY,
    radius,
    spreadLabel,
    readingsCount: readings.length,
    candidateNodeIds,
    fromDeepField: hasDeepField && readings.length < 3,
    tightLock,
  };
}

/**
 * Applies concrete exit intelligence earned from exploration events.
 */
export function applyExitHintEffect(
  state: ExpeditionState,
  hintKind: ExitHintKind,
): {chipText: string; newlyLocatedExit: boolean} {
  const exitNode = state.map.nodes.find((n) => n.id === state.map.exitNodeId);
  const currentNode = state.map.nodes.find((n) => n.id === state.currentNodeId);
  if (!exitNode) {
    return {chipText: 'Exit Intel Logged', newlyLocatedExit: false};
  }

  if (hintKind === 'pinpoint_exit') {
    exitNode.visibility =
      exitNode.visibility === 'visited' ? 'visited' : 'scanned';
    const wasLocated = state.exitSignal.exitLocated;
    state.exitSignal.exitLocated = true;
    state.exitSignal.exitLocatedBannerTurn = state.turn;
    state.exitSignal.eventZoneBonus = Math.max(
      state.exitSignal.eventZoneBonus,
      2.5,
    );
    state.exitSignal.eventJumpHintText = `EXACT LOCK: ${exitNode.name} (${getShortestJumpDistance(
      state.map,
      state.currentNodeId,
      exitNode.id,
    )} jumps)`;
    return {
      chipText: 'EXACT EXIT COORDINATES LOCKED!',
      newlyLocatedExit: !wasLocated,
    };
  }

  if (hintKind === 'expose_ghost_echo') {
    const hiddenGhost = state.map.nodes.find(
      (n) => n.isGhostEcho && !n.ghostEchoExposed,
    );
    if (hiddenGhost) {
      hiddenGhost.ghostEchoExposed = true;
      if (hiddenGhost.visibility === 'hidden') {
        hiddenGhost.visibility = 'rumored';
      }
      return {
        chipText: `Exposed False Echo (${hiddenGhost.code})`,
        newlyLocatedExit: false,
      };
    }
    // Fallback if no unexposed ghosts remain: narrow zone instead!
    state.exitSignal.eventZoneBonus += 0.9;
    return {chipText: 'Narrowed Exit Zone', newlyLocatedExit: false};
  }

  if (hintKind === 'reveal_direction' && currentNode) {
    const angle = Math.atan2(
      exitNode.y - currentNode.y,
      exitNode.x - currentNode.x,
    );
    const jumps = getShortestJumpDistance(
      state.map,
      currentNode.id,
      exitNode.id,
    );
    state.exitSignal.eventDirectionHintRad = angle;
    const deg = ((angle * 180) / Math.PI + 360) % 360;
    const compass =
      deg >= 337.5 || deg < 22.5
        ? 'East'
        : deg < 67.5
          ? 'SE'
          : deg < 112.5
            ? 'South'
            : deg < 157.5
              ? 'SW'
              : deg < 202.5
                ? 'West'
                : deg < 247.5
                  ? 'NW'
                  : deg < 292.5
                    ? 'North'
                    : 'NE';
    state.exitSignal.eventJumpHintText = `Exit bearing ${compass} · ~${Math.max(
      1,
      jumps - 1,
    )}–${jumps + 1} jumps`;
    state.exitSignal.eventZoneBonus += 0.5;
    return {
      chipText: `Exit Bearing: ${compass} (~${jumps} jumps)`,
      newlyLocatedExit: false,
    };
  }

  // 'narrow_zone'
  state.exitSignal.eventZoneBonus += 1.0;
  return {chipText: 'Triangulation Zone Narrowed', newlyLocatedExit: false};
}

/**
 * Dynamic sci-fi gravimetric sonar ping synthesized cleanly via `gameAudio.playTone`.
 * Pitch and harmonic richness scale with Signal Strength (0..5 bars).
 */
export function playGravimetricSonarPing(
  bars: number,
  isExitLock: boolean,
  pingMuted: boolean,
  subtleCadence = false,
): void {
  if (pingMuted) return;

  if (isExitLock) {
    // Resonant cyan-amber harmonic lock chord
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      window.setTimeout(() => {
        gameAudio.playTone({
          type: idx === 3 ? 'triangle' : 'sine',
          freq,
          freqTo: freq * 1.015,
          dur: 0.32,
          gain: 0.065,
        });
      }, idx * 65);
    });
    return;
  }

  const gainScale = subtleCadence ? 0.36 : 1.0;

  if (bars <= 0) {
    if (subtleCadence) return;
    gameAudio.playTone({
      type: 'sine',
      freq: 195,
      freqTo: 155,
      dur: 0.14,
      gain: 0.045 * gainScale,
    });
    return;
  }

  if (bars === 1) {
    gameAudio.playTone({
      type: 'sine',
      freq: 290,
      freqTo: 270,
      dur: 0.22,
      gain: 0.055 * gainScale,
    });
    return;
  }

  if (bars === 2) {
    gameAudio.playTone({
      type: 'sine',
      freq: 415,
      freqTo: 430,
      dur: 0.18,
      gain: 0.06 * gainScale,
    });
    return;
  }

  if (bars === 3) {
    gameAudio.playTone({
      type: 'sine',
      freq: 560,
      freqTo: 590,
      dur: 0.15,
      gain: 0.068 * gainScale,
    });
    if (!subtleCadence) {
      window.setTimeout(() => {
        gameAudio.playTone({
          type: 'sine',
          freq: 700,
          dur: 0.14,
          gain: 0.05 * gainScale,
        });
      }, 95);
    }
    return;
  }

  if (bars === 4) {
    gameAudio.playTone({
      type: 'triangle',
      freq: 740,
      freqTo: 790,
      dur: 0.13,
      gain: 0.072 * gainScale,
    });
    window.setTimeout(() => {
      gameAudio.playTone({
        type: 'sine',
        freq: 932,
        dur: 0.15,
        gain: 0.058 * gainScale,
      });
    }, 85);
    return;
  }

  // 5 bars resonant pulse
  gameAudio.playTone({
    type: 'sine',
    freq: 880,
    dur: 0.2,
    gain: 0.07 * gainScale,
  });
  window.setTimeout(() => {
    gameAudio.playTone({
      type: 'triangle',
      freq: 1174.66,
      dur: 0.24,
      gain: 0.055 * gainScale,
    });
  }, 75);
}
