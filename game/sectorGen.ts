import {getConfig} from '../constants';
import {getSectorDifficultyScaling} from '../src/data/recapData';
import {generateRelicSiteForNode} from '../src/data/relicSites';
import {getStationTypeDef, pickStationType} from '../src/data/stations';
import {computeReverseJumpDistances} from './exitSignal';
import {createRng} from './prng';
import {
  SectorMapData,
  StarNode,
  StellarInterferenceType,
  SystemType,
  WormholeEdge,
  WormholeHazard,
  WormholeStability,
} from './types';

const SYSTEM_PREFIXES = [
  'Vela',
  'Khor',
  'Tarsis',
  'Nyx',
  'Oryn',
  'Cael',
  'Ilya',
  'Drak',
  'Solin',
  'Mire',
  'Hesper',
  'Auron',
  'Zeph',
  'Lyra',
  'Korin',
  'Vex',
  'Thal',
  'Opal',
  'Boreas',
  'Sable',
  'Riven',
  'Eos',
  'Cinder',
  'Nadir',
];

const SYSTEM_SUFFIXES = [
  'Reach',
  'Hollow',
  'Spire',
  'Drift',
  'Basin',
  'Veil',
  'Cross',
  'Well',
  'Anchor',
  'Echo',
  'Cradle',
  'Shard',
  'Eddy',
  'Gate',
  'Point',
  'Verge',
];

const NON_SPECIAL_TYPES: SystemType[] = [
  'star',
  'nebula',
  'derelict',
  'planet',
  'anomaly',
  'empty',
];

const STORY_CHAINS = ['buoy_echo', 'singing_filament', 'chrono_wake'];

export function generateSectorMap(
  seed: string,
  sectorNumber: number,
  sensorsLevel = 1,
  extraSurveyStart = false,
  voyageDifficulty: import('../src/data/difficulty').VoyageDifficulty = 'medium',
): SectorMapData {
  const rng = createRng(`${seed}:sector:${sectorNumber}`);
  const scaling = getSectorDifficultyScaling(sectorNumber, voyageDifficulty);
  const baseNodes = Math.max(24, Math.min(48, getConfig('sector1Nodes')));
  const step = getConfig('sectorNodeStep');
  const nodeCount =
    sectorNumber <= 3
      ? Math.min(50, baseNodes + (sectorNumber - 1) * step)
      : scaling.nodeCount;

  const worldWidth =
    sectorNumber <= 3
      ? 2200 + (sectorNumber - 1) * 320
      : scaling.worldWidth;
  const worldHeight =
    sectorNumber <= 3
      ? 1320 + (sectorNumber - 1) * 180
      : scaling.worldHeight;
  const marginX = 165;
  const marginY = 140;

  // Stratify nodes into columns from West (start) to East (exit) for legible left-to-right exploration
  const columns = Math.max(6, Math.round(nodeCount / 4.8));
  const nodes: StarNode[] = [];
  const usedNames = new Set<string>();

  const makeName = (): {name: string; code: string} => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const name = `${rng.pick(SYSTEM_PREFIXES)} ${rng.pick(SYSTEM_SUFFIXES)}`;
      if (!usedNames.has(name)) {
        usedNames.add(name);
        const code = `${name.slice(0, 2).toUpperCase()}-${rng.int(10, 99)}`;
        return {name, code};
      }
    }
    const fallback = `Sector-${rng.int(100, 999)}`;
    return {name: fallback, code: `S-${rng.int(10, 99)}`};
  };

  // Start node on left
  const startNode: StarNode = {
    id: `n_s${sectorNumber}_0`,
    name: sectorNumber === 1 ? 'Driftline Entry' : `Sector ${sectorNumber} Ingress`,
    code: `IN-0${sectorNumber}`,
    type: 'star',
    x: marginX,
    y: worldHeight * 0.5 + rng.int(-90, 90),
    visibility: 'visited',
    isStart: true,
    isExit: false,
    eventResolved: true,
    surveyed: false,
    tags: ['Origin'],
    note: '',
    beaconPulsePhase: rng.next() * Math.PI * 2,
  };
  nodes.push(startNode);

  // Intermediate nodes with minimum spacing enforcement
  const innerCount = nodeCount - 2;
  const minDist = 175;

  for (let i = 0; i < innerCount; i++) {
    const colIndex = Math.floor((i / innerCount) * (columns - 2)) + 1;
    const colFrac = colIndex / (columns - 1);
    const bandWidth = (worldWidth - marginX * 2) / (columns - 1);

    let px = marginX + colFrac * (worldWidth - marginX * 2);
    let py = worldHeight * 0.5;

    for (let tries = 0; tries < 50; tries++) {
      const candX = Math.max(
        marginX + 120,
        Math.min(
          worldWidth - marginX - 120,
          marginX + colFrac * (worldWidth - marginX * 2) + (rng.next() - 0.5) * bandWidth * 0.9,
        ),
      );
      const candY = marginY + rng.next() * (worldHeight - marginY * 2);
      const tooClose = nodes.some((n) => Math.hypot(n.x - candX, n.y - candY) < minDist);
      if (!tooClose || tries === 49) {
        px = candX;
        py = candY;
        break;
      }
    }

    const {name, code} = makeName();
    let type: SystemType = rng.pick(NON_SPECIAL_TYPES);

    // Weighted variety: ensure interesting exploration mix
    const roll = rng.next();
    if (roll < 0.14) type = 'derelict';
    else if (roll < 0.28) type = 'anomaly';
    else if (roll < 0.44) type = 'nebula';
    else if (roll < 0.62) type = 'planet';
    else if (roll < 0.80) type = 'star';
    else type = 'empty';

    nodes.push({
      id: `n_s${sectorNumber}_${i + 1}`,
      name,
      code,
      type,
      x: Math.round(px),
      y: Math.round(py),
      visibility: 'hidden',
      isStart: false,
      isExit: false,
      eventResolved: false,
      surveyed: false,
      tags: [],
      note: '',
      beaconPulsePhase: rng.next() * Math.PI * 2,
      interference: type === 'nebula' ? 'nebula' : 'none',
      isGhostEcho: false,
      ghostEchoExposed: false,
    });
  }

  // Exit Wormhole / Horizon Gate on far right
  const exitNode: StarNode = {
    id: `n_s${sectorNumber}_exit`,
    name:
      sectorNumber === 3
        ? 'Horizon Gate'
        : sectorNumber === 6
          ? 'Outer Horizon Gate'
          : `Sector ${sectorNumber} Exit Gate`,
    code:
      sectorNumber === 3
        ? 'HG-00'
        : sectorNumber === 6
          ? 'HG-06'
          : `EX-${String(sectorNumber).padStart(2, '0')}`,
    type: 'anomaly',
    x: worldWidth - marginX,
    y: worldHeight * 0.5 + rng.int(-130, 130),
    visibility: 'hidden',
    isStart: false,
    isExit: true,
    eventResolved: false,
    surveyed: false,
    tags: [],
    note: '',
    beaconPulsePhase: 0,
  };
  nodes.push(exitNode);

  // Relax overlaps gently (3 iterations)
  for (let iter = 0; iter < 3; iter++) {
    for (let i = 1; i < nodes.length - 1; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 168) {
          const push = (168 - dist) * 0.5;
          const ux = dx / dist;
          const uy = dy / dist;
          if (!a.isStart && !a.isExit) {
            a.x = Math.max(marginX + 90, Math.min(worldWidth - marginX - 90, a.x - ux * push));
            a.y = Math.max(marginY, Math.min(worldHeight - marginY, a.y - uy * push));
          }
          if (!b.isStart && !b.isExit) {
            b.x = Math.max(marginX + 90, Math.min(worldWidth - marginX - 90, b.x + ux * push));
            b.y = Math.max(marginY, Math.min(worldHeight - marginY, b.y + uy * push));
          }
        }
      }
    }
  }

  // Guarantee 3-4 Deep-Space Relay Stations spaced across early, mid, and late longitudes
  const sortedInner = nodes
    .filter((n) => !n.isStart && !n.isExit)
    .sort((a, b) => a.x - b.x);
  const stationZones = [0.2, 0.5, 0.78];
  stationZones.forEach((zoneFrac, idx) => {
    const pickIdx = Math.min(
      sortedInner.length - 1,
      Math.max(0, Math.floor(sortedInner.length * zoneFrac) + rng.int(-1, 1)),
    );
    const chosen = sortedInner[pickIdx];
    if (chosen) {
      const stType = pickStationType(seed, sectorNumber, idx);
      const stDef = getStationTypeDef(stType);
      chosen.type = 'station';
      chosen.stationType = stType;
      chosen.name = `${stDef.name} ${sectorNumber}-${idx + 1}`;
      chosen.code = `RS-${sectorNumber}${idx + 1}`;
    }
  });

  // Place 1 rare Old Navy Shipyard per sector (hidden under fog of war until scanned or revealed)
  const shipyardPool = rng.shuffle(
    sortedInner.filter(
      (n, idx) =>
        n.type !== 'station' &&
        idx >= Math.floor(sortedInner.length * 0.25) &&
        idx <= Math.floor(sortedInner.length * 0.85),
    ),
  );
  const shipyardNode = shipyardPool[0];
  if (shipyardNode) {
    shipyardNode.type = 'shipyard';
    shipyardNode.name = `Old Navy Shipyard ${sectorNumber}A`;
    shipyardNode.code = `SY-${sectorNumber}A`;
    shipyardNode.interference = 'none';
    shipyardNode.shipyardSecured = false;
    shipyardNode.shipyardRefitUsed = false;
  }

  // On Milestone Sectors (5, 10, 15...), guarantee a special Milestone Convergence Anomaly landmark!
  if (scaling.isMilestoneSector) {
    const milestoneCand = shipyardPool.find(
      (n) => n.id !== shipyardNode?.id && n.type !== 'station',
    );
    if (milestoneCand) {
      milestoneCand.type = 'anomaly';
      milestoneCand.name = `Convergence Spire ${sectorNumber}`;
      milestoneCand.code = `MS-${sectorNumber}`;
      milestoneCand.isMilestoneAnomaly = true;
    }
  }

  // Seed story chain beacons (1 step of each chain in Sectors 1-3)
  if (sectorNumber <= 3) {
    const storyCandidates = rng.shuffle(
      sortedInner.filter((n) => n.type !== 'station' && n.type !== 'shipyard'),
    );
    STORY_CHAINS.forEach((chainId, idx) => {
      const candidate = storyCandidates[idx];
      if (candidate) {
        candidate.storyChainId = chainId;
        candidate.storyStep = sectorNumber;
        if (candidate.type === 'empty') {
          candidate.type = idx === 0 ? 'derelict' : 'anomaly';
        }
      }
    });
  }

  // Build connected graph:
  // 1) Minimum spanning tree (Prim's) so 100% of nodes are connected
  // 2) Add proximity loop edges so nodes have 2-4 connections (choice density)
  const edges: WormholeEdge[] = [];
  const edgeKeys = new Set<string>();
  const degree = new Map<string, number>();
  nodes.forEach((n) => degree.set(n.id, 0));

  const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const makeEdge = (
    fromNode: StarNode,
    toNode: StarNode,
    guaranteedSafe: boolean,
  ): WormholeEdge | null => {
    const key = pairKey(fromNode.id, toNode.id);
    if (edgeKeys.has(key)) return null;
    edgeKeys.add(key);

    degree.set(fromNode.id, (degree.get(fromNode.id) ?? 0) + 1);
    degree.set(toNode.id, (degree.get(toNode.id) ?? 0) + 1);

    const dist = Math.hypot(toNode.x - fromNode.x, toNode.y - fromNode.y);
    const baseFuel = dist > 420 ? 3 : dist > 275 ? 2 : 1;

    let stability: WormholeStability = 'stable';
    let hazard: WormholeHazard = 'none';
    let directed = false;
    let singleUse = false;
    let shifting = false;

    if (!guaranteedSafe) {
      const stabRoll = rng.next();
      const unstableBias = (sectorNumber - 1) * 0.1;
      if (stabRoll < 0.14 + unstableBias) {
        stability = 'collapsing';
        singleUse = rng.chance(0.55);
      } else if (stabRoll < 0.36 + unstableBias) {
        stability = 'decaying';
        shifting = rng.chance(0.35);
      }

      if (rng.chance(0.24 + unstableBias * 0.6)) {
        hazard = rng.pick(['radiation', 'time_dilation', 'hull_stress'] as const);
      }

      // One-way currents orient generally West -> East to avoid soft-lock traps
      if (rng.chance(0.16) && toNode.x > fromNode.x + 40) {
        directed = true;
      }
    }

    const supplyCost = hazard === 'time_dilation' ? 2 : 1;

    const edge: WormholeEdge = {
      id: `e_s${sectorNumber}_${edges.length}`,
      from: fromNode.id,
      to: toNode.id,
      directed,
      stability,
      fuelCost: baseFuel,
      supplyCost,
      hazard,
      singleUse,
      shifting,
      surveyed: false,
      traversed: false,
      collapsed: false,
      usesRemaining: singleUse ? 1 : stability === 'collapsing' ? 2 : 99,
    };
    edges.push(edge);
    return edge;
  };

  // Track MST edges so we never prune connectivity when enforcing min start->exit jump distance
  const mstEdgeIds = new Set<string>();

  // Prim's MST rooted at startNode (all MST links guaranteed two-way and non-collapsing for 100% solvability)
  const inTree = new Set<string>([startNode.id]);
  while (inTree.size < nodes.length) {
    let bestA: StarNode | null = null;
    let bestB: StarNode | null = null;
    let bestDist = Infinity;

    for (const a of nodes) {
      if (!inTree.has(a.id)) continue;
      for (const b of nodes) {
        if (inTree.has(b.id)) continue;
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d < bestDist) {
          bestDist = d;
          bestA = a;
          bestB = b;
        }
      }
    }
    if (bestA && bestB) {
      inTree.add(bestB.id);
      const mstEdge = makeEdge(bestA, bestB, true);
      if (mstEdge) mstEdgeIds.add(mstEdge.id);
    } else {
      break;
    }
  }

  // Add rich loop edges so nodes average 2.6 - 4.0 edges
  for (const node of nodes) {
    const neighbors = nodes
      .filter((other) => other.id !== node.id)
      .map((other) => ({other, dist: Math.hypot(other.x - node.x, other.y - node.y)}))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 5);

    const desiredDeg = node.isStart ? 3 : node.isExit ? 3 : rng.int(2, 4);
    for (const {other, dist} of neighbors) {
      if ((degree.get(node.id) ?? 0) >= desiredDeg) break;
      if ((degree.get(other.id) ?? 0) >= 4) continue;
      if (dist > 470) continue;
      const fromN = node.x <= other.x ? node : other;
      const toN = node.x <= other.x ? other : node;
      makeEdge(fromN, toN, false);
    }
  }

  // Reveal neighbors of Start Node under fog-of-war
  const startEdges = edges.filter(
    (e) => e.from === startNode.id || e.to === startNode.id,
  );
  startEdges.forEach((edge, idx) => {
    const neighborId = edge.from === startNode.id ? edge.to : edge.from;
    const neighbor = nodes.find((n) => n.id === neighborId);
    if (neighbor && neighbor.visibility === 'hidden') {
      neighbor.visibility = sensorsLevel >= 2 ? 'scanned' : 'rumored';
    }
    // Give player 1 pre-surveyed initial link (2 for Cartographer's Deep-Chart Telemetry!)
    if (idx === 0 || (extraSurveyStart && idx === 1) || sensorsLevel >= 3) {
      edge.surveyed = true;
      if (neighbor) {
        neighbor.visibility = 'scanned';
        if (extraSurveyStart) {
          // Deep-Chart Telemetry also pings neighbors of pre-surveyed nodes
          for (const farEdge of edges) {
            if (farEdge.from === neighbor.id || farEdge.to === neighbor.id) {
              const farId =
                farEdge.from === neighbor.id ? farEdge.to : farEdge.from;
              const farNode = nodes.find((n) => n.id === farId);
              if (farNode && farNode.visibility === 'hidden') {
                farNode.visibility = 'rumored';
              }
            }
          }
        }
      }
    }
  });

  // Enforce Sector Generation Balance:
  // Guarantee true sector exit is NEVER within 3 jumps of start (scales smoothly by sector).
  const minRequiredJumps = scaling.minExitJumps;
  const tempMap: SectorMapData = {
    sectorNumber,
    sectorName: scaling.sectorTitle,
    nodes,
    edges,
    startNodeId: startNode.id,
    exitNodeId: exitNode.id,
    worldWidth,
    worldHeight,
  };

  for (let guard = 0; guard < 18; guard++) {
    const distsToExit = computeReverseJumpDistances(tempMap, exitNode.id);
    const startDist = distsToExit.get(startNode.id) ?? 99;
    if (startDist >= minRequiredJumps) break;

    // Remove the longest-span non-MST edge lying on a too-short path from start to exit
    let pruneIdx = -1;
    let bestSpan = -1;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (mstEdgeIds.has(e.id)) continue;
      const dFrom = distsToExit.get(e.from) ?? 99;
      const dTo = distsToExit.get(e.to) ?? 99;
      if (
        Math.min(dFrom, dTo) < minRequiredJumps &&
        Math.abs(dFrom - dTo) === 1
      ) {
        const na = nodes.find((n) => n.id === e.from);
        const nb = nodes.find((n) => n.id === e.to);
        const span = na && nb ? Math.hypot(nb.x - na.x, nb.y - na.y) : 0;
        if (span > bestSpan) {
          bestSpan = span;
          pruneIdx = i;
        }
      }
    }
    if (pruneIdx >= 0) {
      edges.splice(pruneIdx, 1);
    } else {
      break;
    }
  }

  // Tag stellar interference hazards (nebula already tagged; add pulsar & black_hole sub-hazards scaling by sector)
  const interferenceCandidates = rng.shuffle(
    nodes.filter(
      (n) =>
        !n.isStart &&
        !n.isExit &&
        (n.type === 'star' || n.type === 'anomaly') &&
        (!n.interference || n.interference === 'none'),
    ),
  );
  const stellarInterferenceCount = Math.min(
    interferenceCandidates.length,
    scaling.interferenceCount,
  );
  for (let i = 0; i < stellarInterferenceCount; i++) {
    const target = interferenceCandidates[i];
    const kind: StellarInterferenceType =
      target.type === 'star'
        ? 'pulsar'
        : rng.chance(0.55)
          ? 'black_hole'
          : 'pulsar';
    target.interference = kind;
  }

  // Place Ghost Echoes on non-exit, non-start, non-station, non-shipyard nodes (>= 2 jumps from start & exit)
  const distsFromExit = computeReverseJumpDistances(tempMap, exitNode.id);
  const distsFromStart = computeReverseJumpDistances(tempMap, startNode.id);
  const ghostCandidates = rng.shuffle(
    nodes.filter((n) => {
      if (
        n.isStart ||
        n.isExit ||
        n.type === 'station' ||
        n.type === 'shipyard'
      ) {
        return false;
      }
      const dStart = distsFromStart.get(n.id) ?? 99;
      const dExit = distsFromExit.get(n.id) ?? 99;
      return dStart >= 2 && dExit >= 2;
    }),
  );
  const ghostCount = rng.int(scaling.ghostEchoMin, scaling.ghostEchoMax);
  for (let i = 0; i < Math.min(ghostCount, ghostCandidates.length); i++) {
    ghostCandidates[i].isGhostEcho = true;
    ghostCandidates[i].ghostEchoExposed = false;
  }

  // Place 1-2 hidden Relic Sites per sector on eligible non-start/non-exit/non-station/non-shipyard systems
  const relicEligible = rng.shuffle(
    nodes.filter(
      (n) =>
        !n.isStart &&
        !n.isExit &&
        !n.isMilestoneAnomaly &&
        !n.storyChainId &&
        (n.type === 'anomaly' ||
          n.type === 'derelict' ||
          n.type === 'planet' ||
          n.type === 'nebula' ||
          n.type === 'empty'),
    ),
  );
  const relicCount = rng.chance(sectorNumber >= 2 ? 0.85 : 0.72) ? 2 : 1;
  for (let i = 0; i < Math.min(relicCount, relicEligible.length); i++) {
    const rNode = relicEligible[i];
    rNode.relicSite = generateRelicSiteForNode(
      seed,
      sectorNumber,
      rNode.id,
      rNode.type,
    );
  }

  return tempMap;
}

/**
 * Checks whether an edge can be traversed from `fromNodeId` to `toNodeId`.
 */
export function canTraverseEdge(
  edge: WormholeEdge,
  fromNodeId: string,
): {allowed: boolean; targetNodeId: string | null; reason?: string} {
  if (edge.collapsed) {
    return {allowed: false, targetNodeId: null, reason: 'Wormhole collapsed'};
  }
  if (edge.from === fromNodeId) {
    return {allowed: true, targetNodeId: edge.to};
  }
  if (edge.to === fromNodeId) {
    if (edge.directed) {
      return {
        allowed: false,
        targetNodeId: null,
        reason: 'One-way inbound current',
      };
    }
    return {allowed: true, targetNodeId: edge.from};
  }
  return {allowed: false, targetNodeId: null, reason: 'Not connected'};
}
