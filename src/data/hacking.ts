import {createRng} from '../../game/prng';
import type {
  CrewMember,
  ExpeditionState,
  ShipId,
} from '../../game/types';
import type {ModularShipDesign} from './modularShip';

// ============================================================================
// HEX-GRID HACKING MINI-GAME: DATA, UPGRADES, SHIP STATS & TURN ENGINE
// ============================================================================

export type ContainerDifficulty = 'easy' | 'medium' | 'hard' | 'ancient';

export type HackDefenseType =
  | 'bulkhead_gate'
  | 'hunter_trace'
  | 'repair_relay'
  | 'dampener_node'
  | 'corrupted_sentinel';

export type HackUtilityId =
  | 'half_bit_cleaver'
  | 'phase_shell'
  | 'patch_loop'
  | 'splinter_daemon'
  | 'signal_echo';

export type HackNodeKind =
  | 'entry'
  | 'empty'
  | 'defense'
  | 'utility'
  | 'cache'
  | 'core';

export type HackCacheKind = 'scrap' | 'intel' | 'integrity';

export interface ContainerDifficultySpec {
  id: ContainerDifficulty;
  label: string;
  badgeColor: string;
  recPower: number;
  recIntegrity: number;
  minNodes: number;
  maxNodes: number;
  defenseCount: [number, number];
  utilityCount: [number, number];
  cacheCount: [number, number];
  coreIntegrity: number;
  coreAttack: number;
  scienceXp: number;
  scoreBonus: number;
  failSummary: string;
}

export const CONTAINER_DIFFICULTY_SPECS: Record<
  ContainerDifficulty,
  ContainerDifficultySpec
> = {
  easy: {
    id: 'easy',
    label: 'EASY',
    badgeColor: '#34d399',
    recPower: 18,
    recIntegrity: 45,
    minNodes: 22,
    maxNodes: 26,
    defenseCount: [2, 3],
    utilityCount: [2, 3],
    cacheCount: [1, 2],
    coreIntegrity: 38,
    coreAttack: 8,
    scienceXp: 15,
    scoreBonus: 120,
    failSummary: 'Minor backlash (+5 hacker stress; container seals).',
  },
  medium: {
    id: 'medium',
    label: 'MEDIUM',
    badgeColor: '#22d3ee',
    recPower: 25,
    recIntegrity: 60,
    minNodes: 30,
    maxNodes: 34,
    defenseCount: [4, 5],
    utilityCount: [2, 4],
    cacheCount: [2, 3],
    coreIntegrity: 56,
    coreAttack: 11,
    scienceXp: 22,
    scoreBonus: 200,
    failSummary: 'Feedback blast (3–5 hull dmg), silent alarm, or +12–15 stress.',
  },
  hard: {
    id: 'hard',
    label: 'HARD',
    badgeColor: '#f59e0b',
    recPower: 33,
    recIntegrity: 75,
    minNodes: 36,
    maxNodes: 40,
    defenseCount: [5, 7],
    utilityCount: [3, 4],
    cacheCount: [2, 3],
    coreIntegrity: 76,
    coreAttack: 14,
    scienceXp: 28,
    scoreBonus: 320,
    failSummary: 'Feedback blast (4–5 hull dmg), guardian alert, or +16–18 stress.',
  },
  ancient: {
    id: 'ancient',
    label: 'ANCIENT',
    badgeColor: '#c084fc',
    recPower: 42,
    recIntegrity: 90,
    minNodes: 42,
    maxNodes: 46,
    defenseCount: [7, 8],
    utilityCount: [3, 5],
    cacheCount: [2, 4],
    coreIntegrity: 108,
    coreAttack: 18,
    scienceXp: 35,
    scoreBonus: 480,
    failSummary: 'Heavy blast (6–8 hull dmg) + +20 stress or immediate Guardian ambush!',
  },
};

export interface HackDefenseDef {
  id: HackDefenseType;
  name: string;
  shortName: string;
  glyph: string;
  color: string;
  baseIntegrity: number;
  baseAttack: number;
  description: string;
  ancientOnly?: boolean;
}

export const HACK_DEFENSES: Record<HackDefenseType, HackDefenseDef> = {
  bulkhead_gate: {
    id: 'bulkhead_gate',
    name: 'Bulkhead Gate',
    shortName: 'BULKHEAD',
    glyph: '■',
    color: '#ef4444',
    baseIntegrity: 54,
    baseAttack: 7,
    description:
      'Heavy fortified barrier. High integrity, low counter-damage; blocks all adjacent unrevealed hexes until destroyed.',
  },
  hunter_trace: {
    id: 'hunter_trace',
    name: 'Hunter-Trace',
    shortName: 'HUNTER',
    glyph: '▲',
    color: '#fb7185',
    baseIntegrity: 24,
    baseAttack: 17,
    description:
      'Aggressive counter-intrusion spike. Low integrity, lethal counter-damage—eliminate fast or use Phase Shell!',
  },
  repair_relay: {
    id: 'repair_relay',
    name: 'Repair Relay',
    shortName: 'RELAY',
    glyph: '✚',
    color: '#f97316',
    baseIntegrity: 36,
    baseAttack: 9,
    description:
      'Heals all other revealed Defensive Subsystems (+6 to +10 Integrity) every turn! High-priority target.',
  },
  dampener_node: {
    id: 'dampener_node',
    name: 'Dampener Node',
    shortName: 'DAMPENER',
    glyph: '▼',
    color: '#f43f5e',
    baseIntegrity: 42,
    baseAttack: 10,
    description:
      'Suppresses your Breach Power (-5 to -8, min 5) while active on the grid. Destroy it to restore full attack output.',
  },
  corrupted_sentinel: {
    id: 'corrupted_sentinel',
    name: 'Corrupted Sentinel',
    shortName: 'SENTINEL',
    glyph: '☣',
    color: '#e879f9',
    baseIntegrity: 68,
    baseAttack: 14,
    ancientOnly: true,
    description:
      'Ancient self-replicating firewall. Every 2 turns, corrupts an adjacent empty node into a fresh defensive subsystem!',
  },
};

export interface HackUtilityDef {
  id: HackUtilityId;
  name: string;
  shortName: string;
  glyph: string;
  color: string;
  summary: string;
}

export const HACK_UTILITIES: Record<HackUtilityId, HackUtilityDef> = {
  half_bit_cleaver: {
    id: 'half_bit_cleaver',
    name: 'Half-Bit Cleaver',
    shortName: 'CLEAVER',
    glyph: '÷',
    color: '#fbbf24',
    summary:
      'Arms next strike to HALVE the integrity of the target Defense or Vault Core before normal damage.',
  },
  phase_shell: {
    id: 'phase_shell',
    name: 'Phase Shell',
    shortName: 'SHELL',
    glyph: '◈',
    color: '#38bdf8',
    summary:
      'Raises a 2-charge barrier that completely blocks the next 2 counter-attacks against your Breach Daemon.',
  },
  patch_loop: {
    id: 'patch_loop',
    name: 'Patch Loop',
    shortName: 'PATCH',
    glyph: '+',
    color: '#34d399',
    summary:
      'Restores +10 Breach Integrity per turn for 3 turns (+30 total integrity).',
  },
  splinter_daemon: {
    id: 'splinter_daemon',
    name: 'Splinter Daemon',
    shortName: 'SPLINTER',
    glyph: '⚡',
    color: '#fb923c',
    summary:
      'Arms next attack to inject a DoT dealing 10–14 damage per turn for 3 turns to the targeted Defense or Core.',
  },
  signal_echo: {
    id: 'signal_echo',
    name: 'Signal Echo',
    shortName: 'ECHO',
    glyph: '◎',
    color: '#22d3ee',
    summary:
      'Immediately reveals the exact hex location of 1 hidden Defensive Subsystem (or the Vault Core if none remain).',
  },
};

export const HACK_UTILITY_LIST: HackUtilityId[] = [
  'half_bit_cleaver',
  'phase_shell',
  'patch_loop',
  'splinter_daemon',
  'signal_echo',
];

// ============================================================================
// SHIP BASE HACKING PROFILES & UPGRADE HARDWARE DEFINITIONS
// ============================================================================

export interface ShipBaseHackProfile {
  power: number;
  integrity: number;
  startsWithRandomUtility: boolean;
  revealsHiddenDefenseAtStart: boolean;
  extraSafeContainerAttempts: number;
  perkLabel: string;
}

export function getShipBaseHackProfile(
  shipId: ShipId,
  modularDesign?: ModularShipDesign | null,
): ShipBaseHackProfile {
  if (shipId === 'specter') {
    return {
      power: 25,
      integrity: 60,
      startsWithRandomUtility: true,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 0,
      perkLabel: 'Whisper Array: Starts every hack with 1 random Utility!',
    };
  }
  if (shipId === 'lancer') {
    return {
      power: 20,
      integrity: 50,
      startsWithRandomUtility: false,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 0,
      perkLabel: 'Meridian Suite: Balanced high-precision intrusion bus.',
    };
  }
  if (shipId === 'wraith') {
    return {
      power: 20,
      integrity: 45,
      startsWithRandomUtility: false,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 1,
      perkLabel: 'Silent Tern: +1 extra safe container attempt before Guardians alert!',
    };
  }
  if (shipId === 'vanguard') {
    return {
      power: 15,
      integrity: 45,
      startsWithRandomUtility: false,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 0,
      perkLabel: 'Longreach Console: Standard military breach terminal.',
    };
  }
  if (shipId === 'bulwark') {
    return {
      power: 15,
      integrity: 40,
      startsWithRandomUtility: false,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 0,
      perkLabel: 'Ironside Bus: Modest base hacker; scale via upgrades & specialists.',
    };
  }
  if (shipId === 'nightshade') {
    return {
      power: 20,
      integrity: 40,
      startsWithRandomUtility: false,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 1,
      perkLabel:
        'Umbra Lance: Cloaked ambush suite (20 Power / 40 Integrity; +1 safe Relic attempt).',
    };
  }
  if (shipId === 'shardwing') {
    return {
      power: 15,
      integrity: 50,
      startsWithRandomUtility: false,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 0,
      perkLabel:
        'Talon Crest: Hardened destroyer bus (15 Power / 50 Integrity); Precision Stance boosts Relic scans.',
    };
  }
  if (shipId === 'halcyon') {
    return {
      power: 22,
      integrity: 55,
      startsWithRandomUtility: true,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 0,
      perkLabel:
        'Tether Wasp: 22 Power / 55 Integrity + 1 free random Utility; Hacking Drone auto-reveals +1 node/turn!',
    };
  }
  // Tessera-class Modular Cruiser scales from equipped Electronics lineage!
  const elec = modularDesign?.electronics ?? 'oracle';
  if (elec === 'oracle') {
    return {
      power: 25,
      integrity: 60,
      startsWithRandomUtility: false,
      revealsHiddenDefenseAtStart: true,
      extraSafeContainerAttempts: 0,
      perkLabel: 'Oracle Electronics: Auto-reveals 1 hidden Defense at hack start!',
    };
  }
  if (elec === 'tempest') {
    return {
      power: 20,
      integrity: 48,
      startsWithRandomUtility: false,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 0,
      perkLabel: 'Tempest Electronics: Agile phase-key intrusion core.',
    };
  }
  if (elec === 'aegis') {
    return {
      power: 17,
      integrity: 50,
      startsWithRandomUtility: false,
      revealsHiddenDefenseAtStart: false,
      extraSafeContainerAttempts: 0,
      perkLabel: 'Aegis Electronics: Hardened high-integrity intrusion shell.',
    };
  }
  return {
    power: 18,
    integrity: 45,
    startsWithRandomUtility: false,
    revealsHiddenDefenseAtStart: false,
    extraSafeContainerAttempts: 0,
    perkLabel: 'Havoc Electronics: Aggressive overclocked pulse decryptor.',
  };
}

export interface HackingHardwareState {
  signalSpikeTier: 0 | 1 | 2 | 3; // +5 / +10 / +15 Power (needs 1 Reactor Power while hacking)
  cipherBufferTier: 0 | 1 | 2 | 3; // +10 / +20 / +30 Integrity (needs 1 Reactor Power while hacking)
  moduleLevel: 0 | 1 | 2 | 3; // Each adds +1 max utility slot (up to 5) & +3 Power / +5 Integrity
  hasUtilityPreloader: boolean;
  preloaderCharges: number; // 0..2, rechargeable at stations
  preloadedUtility: HackUtilityId | null;
  hasAncientDecryptionKey: boolean; // Halves starting integrity of Corrupted Sentinels & Ancient Vault Cores
}

export function createInitialHackingHardware(): HackingHardwareState {
  return {
    signalSpikeTier: 0,
    cipherBufferTier: 0,
    moduleLevel: 0,
    hasUtilityPreloader: false,
    preloaderCharges: 0,
    preloadedUtility: 'phase_shell',
    hasAncientDecryptionKey: false,
  };
}

export const SIGNAL_SPIKE_TIERS: Record<
  1 | 2 | 3,
  {name: string; powerBonus: number; price: number}
> = {
  1: {name: 'Signal Spike Mk I', powerBonus: 5, price: 24},
  2: {name: 'Signal Spike Mk II', powerBonus: 10, price: 42},
  3: {name: 'Signal Spike Mk III', powerBonus: 15, price: 64},
};

export const CIPHER_BUFFER_TIERS: Record<
  1 | 2 | 3,
  {name: string; integrityBonus: number; price: number}
> = {
  1: {name: 'Cipher Buffer Mk I', integrityBonus: 10, price: 24},
  2: {name: 'Cipher Buffer Mk II', integrityBonus: 20, price: 42},
  3: {name: 'Cipher Buffer Mk III', integrityBonus: 30, price: 64},
};

export const HACKING_MODULE_COSTS: Record<1 | 2 | 3, number> = {
  1: 28,
  2: 44,
  3: 62,
};

export const HACKING_SPECIAL_PRICES = {
  utilityPreloader: 34,
  preloaderRecharge: 8,
  ancientDecryptionKey: 68,
};

export interface ComputedHackStats {
  totalPower: number;
  totalIntegrity: number;
  maxUtilitySlots: number;
  shipBasePower: number;
  shipBaseIntegrity: number;
  spikeBonus: number;
  spikePowered: boolean;
  bufferBonus: number;
  bufferPowered: boolean;
  modulePowerBonus: number;
  moduleIntegrityBonus: number;
  crewSciencePower: number;
  crewScienceIntegrity: number;
  traitPower: number;
  traitIntegrity: number;
  stressPowerPenalty: number;
  stressIntegrityPenalty: number;
  startsWithRandomUtility: boolean;
  startsWithMethodicalEcho: boolean;
  revealsHiddenDefenseAtStart: boolean;
  usesPreloaderUtility: HackUtilityId | null;
  hasAncientKey: boolean;
  notes: string[];
}

export function computeHackStatsForCrew(
  state: ExpeditionState,
  crew: CrewMember | null,
): ComputedHackStats {
  const shipProf = getShipBaseHackProfile(state.shipId, state.modularDesign);
  const hw = state.hacking ?? createInitialHackingHardware();
  const spikePowered =
    hw.signalSpikeTier > 0 && (state.powerAllocation?.signal_spike ?? 0) >= 1;
  const bufferPowered =
    hw.cipherBufferTier > 0 && (state.powerAllocation?.cipher_buffer ?? 0) >= 1;

  const spikeBonus = spikePowered
    ? SIGNAL_SPIKE_TIERS[hw.signalSpikeTier as 1 | 2 | 3].powerBonus
    : 0;
  const bufferBonus = bufferPowered
    ? CIPHER_BUFFER_TIERS[hw.cipherBufferTier as 1 | 2 | 3].integrityBonus
    : 0;

  const modulePowerBonus = hw.moduleLevel * 3;
  const moduleIntegrityBonus = hw.moduleLevel * 5;
  const maxUtilitySlots = Math.min(5, 3 + hw.moduleLevel);

  let crewSciencePower = 0;
  let crewScienceIntegrity = 0;
  let traitPower = 0;
  let traitIntegrity = 0;
  let stressPowerPenalty = 0;
  let stressIntegrityPenalty = 0;
  let startsWithMethodicalEcho = false;
  const notes: string[] = [];

  if (crew && crew.alive) {
    crewSciencePower = crew.skills.science * 3;
    crewScienceIntegrity = crew.skills.science * 5;

    const pTraits = crew.personalityTraits ?? [];
    const sTraits = crew.traits ?? [];

    if (pTraits.includes('methodical')) {
      startsWithMethodicalEcho = true;
      notes.push('Methodical: Starts with free Signal Echo');
    }
    if (pTraits.includes('reckless')) {
      traitPower += 6;
      traitIntegrity -= 10;
      notes.push('Reckless: +6 Power, -10 Integrity');
    }
    if (pTraits.includes('brave')) {
      traitPower += 2;
      notes.push('Brave: +2 Power');
    }
    if (pTraits.includes('cautious')) {
      traitIntegrity += 8;
      notes.push('Cautious: +8 Integrity');
    }
    if (sTraits.some((t) => t.id === 'hacking')) {
      traitPower += 4;
      traitIntegrity += 8;
      notes.push('Hacking Specialist: +4 Power, +8 Integrity');
    }
    if (crew.stress >= 65) {
      stressPowerPenalty = -4;
      stressIntegrityPenalty = -10;
      notes.push('HIGH STRESS (>=65%): -4 Power, -10 Integrity!');
    }
  }

  const totalPower = Math.max(
    8,
    shipProf.power +
      spikeBonus +
      modulePowerBonus +
      crewSciencePower +
      traitPower +
      stressPowerPenalty,
  );
  const totalIntegrity = Math.max(
    20,
    shipProf.integrity +
      bufferBonus +
      moduleIntegrityBonus +
      crewScienceIntegrity +
      traitIntegrity +
      stressIntegrityPenalty,
  );

  const usesPreloaderUtility =
    hw.hasUtilityPreloader && hw.preloaderCharges > 0 && hw.preloadedUtility
      ? hw.preloadedUtility
      : null;

  return {
    totalPower,
    totalIntegrity,
    maxUtilitySlots,
    shipBasePower: shipProf.power,
    shipBaseIntegrity: shipProf.integrity,
    spikeBonus,
    spikePowered,
    bufferBonus,
    bufferPowered,
    modulePowerBonus,
    moduleIntegrityBonus,
    crewSciencePower,
    crewScienceIntegrity,
    traitPower,
    traitIntegrity,
    stressPowerPenalty,
    stressIntegrityPenalty,
    startsWithRandomUtility: shipProf.startsWithRandomUtility,
    startsWithMethodicalEcho,
    revealsHiddenDefenseAtStart: shipProf.revealsHiddenDefenseAtStart,
    usesPreloaderUtility,
    hasAncientKey: hw.hasAncientDecryptionKey,
    notes,
  };
}

// ============================================================================
// HEX-GRID PROCEDURAL GENERATOR & TURN-BASED STATE ENGINE
// ============================================================================

export interface HackHexNode {
  id: string;
  q: number;
  r: number;
  kind: HackNodeKind;
  revealed: boolean;
  /** True once a defense is destroyed, utility collected, or cache claimed */
  cleared: boolean;
  defenseType?: HackDefenseType;
  integrity?: number;
  maxIntegrity?: number;
  attack?: number;
  dampenerPenalty?: number;
  repairAmount?: number;
  corruptCooldown?: number; // For Corrupted Sentinel (spreads every 2 turns)
  dotTurns?: number; // Splinter Daemon DoT turns remaining
  dotDamage?: number;
  utilityId?: HackUtilityId;
  cacheKind?: HackCacheKind;
  cacheAmount?: number;
  /** Dynamic shortest-path steps to nearest unrevealed important node (computed on reveal/update) */
  distanceClue?: number | null;
}

export interface HackFloatingPopup {
  id: string;
  nodeId: string;
  text: string;
  color: string;
}

export interface ActiveHackState {
  id: string;
  isPractice: boolean;
  siteNodeId: string | null;
  containerId: string | null;
  containerName: string;
  difficulty: ContainerDifficulty;
  sector: number;
  hackerCrewId: string | null;
  hackerName: string;
  turn: number;
  integrity: number;
  maxIntegrity: number;
  basePower: number;
  maxUtilitySlots: number;
  utilities: HackUtilityId[];
  phaseShellCharges: number;
  patchLoopTurns: number;
  cleaverArmed: boolean;
  splinterArmed: boolean;
  usedAncientKey: boolean;
  hackingDroneActive?: boolean;
  hackingDroneAvailable?: boolean;
  nodes: HackHexNode[];
  bonusScrapCollected: number;
  bonusIntelCollected: number;
  log: string[];
  status: 'active' | 'victory' | 'failed';
  lastPopups: HackFloatingPopup[];
  lastHitNodeId: string | null;
  lastDamagedPlayer: boolean;
}

const AXIAL_DIRS: ReadonlyArray<[number, number]> = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

export function getNeighborKeys(q: number, r: number): string[] {
  return AXIAL_DIRS.map(([dq, dr]) => hexKey(q + dq, r + dr));
}

function buildNodeMap(nodes: HackHexNode[]): Map<string, HackHexNode> {
  const m = new Map<string, HackHexNode>();
  for (const n of nodes) m.set(n.id, n);
  return m;
}

/**
 * Returns true if a node is an active (revealed & undefeated) Defensive Subsystem.
 */
export function isActiveDefense(node: HackHexNode | undefined): boolean {
  return Boolean(node && node.kind === 'defense' && node.revealed && !node.cleared);
}

/**
 * Returns true if a node is currently locked by any adjacent active Defensive Subsystem.
 */
export function isNodeBlockedByDefense(
  nodes: HackHexNode[],
  targetId: string,
): boolean {
  const map = buildNodeMap(nodes);
  const target = map.get(targetId);
  if (!target || target.revealed) return false;
  for (const nk of getNeighborKeys(target.q, target.r)) {
    const nb = map.get(nk);
    if (isActiveDefense(nb)) return true;
  }
  return false;
}

/**
 * Returns true if an unrevealed node can be tapped right now:
 * adjacent to at least one revealed non-blocking node, and NOT blocked by any active defense.
 */
export function isNodeReachable(
  nodes: HackHexNode[],
  targetId: string,
): boolean {
  const map = buildNodeMap(nodes);
  const target = map.get(targetId);
  if (!target || target.revealed) return false;
  if (isNodeBlockedByDefense(nodes, targetId)) return false;
  for (const nk of getNeighborKeys(target.q, target.r)) {
    const nb = map.get(nk);
    if (!nb || !nb.revealed) continue;
    // Active defenses and active core cannot be passed through
    if (nb.kind === 'defense' && !nb.cleared) continue;
    if (nb.kind === 'core' && !nb.cleared) continue;
    return true;
  }
  return false;
}

/**
 * Computes effective Breach Power accounting for active Dampener Nodes (min 5).
 */
export function getEffectiveHackPower(hack: ActiveHackState): {
  effectivePower: number;
  dampenerTotal: number;
} {
  let dampenerTotal = 0;
  for (const n of hack.nodes) {
    if (
      n.kind === 'defense' &&
      n.revealed &&
      !n.cleared &&
      n.defenseType === 'dampener_node'
    ) {
      dampenerTotal += n.dampenerPenalty ?? 6;
    }
  }
  return {
    effectivePower: Math.max(5, hack.basePower - dampenerTotal),
    dampenerTotal,
  };
}

/**
 * Computes BFS shortest-path distances from every node to the nearest UNREVEALED
 * important node (Vault Core, hidden Defense, or hidden Utility) and updates `distanceClue`.
 */
export function recomputeDistanceClues(nodes: HackHexNode[]): void {
  const map = buildNodeMap(nodes);
  const dist = new Map<string, number>();
  const queue: string[] = [];

  for (const n of nodes) {
    const isImportantUnrevealed =
      !n.revealed &&
      (n.kind === 'core' || n.kind === 'defense' || n.kind === 'utility');
    if (isImportantUnrevealed) {
      dist.set(n.id, 0);
      queue.push(n.id);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const curId = queue[head++];
    const curNode = map.get(curId);
    if (!curNode) continue;
    const d = dist.get(curId) ?? 0;
    for (const nk of getNeighborKeys(curNode.q, curNode.r)) {
      if (!map.has(nk) || dist.has(nk)) continue;
      dist.set(nk, d + 1);
      queue.push(nk);
    }
  }

  for (const n of nodes) {
    const d = dist.get(n.id);
    n.distanceClue = d !== undefined ? d : null;
  }
}

function computeGraphDistancesFrom(
  nodes: HackHexNode[],
  startId: string,
): Map<string, number> {
  const map = buildNodeMap(nodes);
  const dist = new Map<string, number>();
  if (!map.has(startId)) return dist;
  dist.set(startId, 0);
  const q = [startId];
  let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    const node = map.get(cur);
    if (!node) continue;
    const d = dist.get(cur) ?? 0;
    for (const nk of getNeighborKeys(node.q, node.r)) {
      if (!map.has(nk) || dist.has(nk)) continue;
      dist.set(nk, d + 1);
      q.push(nk);
    }
  }
  return dist;
}

export interface CreateHackGridParams {
  seed: string;
  difficulty: ContainerDifficulty;
  sector: number;
  containerName: string;
  basePower: number;
  maxIntegrity: number;
  maxUtilitySlots: number;
  isPractice: boolean;
  siteNodeId?: string | null;
  containerId?: string | null;
  hackerCrewId?: string | null;
  hackerName?: string;
  startsWithRandomUtility?: boolean;
  startsWithMethodicalEcho?: boolean;
  revealsHiddenDefenseAtStart?: boolean;
  preloadedUtility?: HackUtilityId | null;
  hasAncientKey?: boolean;
  hackingDroneActive?: boolean;
  hackingDroneAvailable?: boolean;
  hackDefenseMult?: number;
  hackVirusMult?: number;
}

export function createActiveHackState(
  params: CreateHackGridParams,
): ActiveHackState {
  const rng = createRng(params.seed);
  const spec = CONTAINER_DIFFICULTY_SPECS[params.difficulty];
  const targetCount = rng.int(spec.minNodes, spec.maxNodes);

  // Grow a connected organic axial hex grid centered around (0,0) with slight horizontal aspect for desktop/mobile fit
  const coords: Array<{q: number; r: number}> = [{q: 0, r: 0}];
  const used = new Set<string>([hexKey(0, 0)]);

  let guard = 0;
  while (coords.length < targetCount && guard < 1200) {
    guard++;
    const base = rng.pick(coords);
    const [dq, dr] = rng.pick([...AXIAL_DIRS]);
    const nq = base.q + dq;
    const nr = base.r + dr;
    const key = hexKey(nq, nr);
    if (used.has(key)) continue;
    // Keep cluster reasonably compact (avoid super-long spaghetti arms)
    const pixelX = Math.sqrt(3) * (nq + nr / 2);
    const pixelY = 1.5 * nr;
    if (Math.abs(pixelX) > 7.8 || Math.abs(pixelY) > 5.4) continue;
    used.add(key);
    coords.push({q: nq, r: nr});
  }

  const nodes: HackHexNode[] = coords.map((c) => ({
    id: hexKey(c.q, c.r),
    q: c.q,
    r: c.r,
    kind: 'empty',
    revealed: false,
    cleared: false,
  }));

  // Pick Entry Node on the leftmost outer edge
  const sortedByX = [...nodes].sort((a, b) => {
    const ax = a.q + a.r * 0.5;
    const bx = b.q + b.r * 0.5;
    return ax - bx;
  });
  const entryNode = sortedByX[0];
  entryNode.kind = 'entry';
  entryNode.revealed = true;
  entryNode.cleared = true;

  // Compute graph distances from Entry to place Vault Core far away
  const distFromEntry = computeGraphDistancesFrom(nodes, entryNode.id);
  const farCandidates = nodes
    .filter((n) => n.id !== entryNode.id)
    .sort((a, b) => (distFromEntry.get(b.id) ?? 0) - (distFromEntry.get(a.id) ?? 0));

  const corePool = farCandidates.slice(0, Math.max(1, Math.min(4, farCandidates.length)));
  const coreNode = rng.pick(corePool);

  // Smooth scaling with difficulty + sector depth
  const depthScale = 1 + Math.min(0.65, Math.max(0, params.sector - 1) * 0.1);
  let coreMaxHp = Math.round(spec.coreIntegrity * depthScale);
  const usedAncientKey = Boolean(
    params.hasAncientKey && params.difficulty === 'ancient',
  );
  if (usedAncientKey) {
    coreMaxHp = Math.max(20, Math.ceil(coreMaxHp * 0.5));
  }
  coreNode.kind = 'core';
  coreNode.maxIntegrity = coreMaxHp;
  coreNode.integrity = coreMaxHp;
  coreNode.attack = Math.round(spec.coreAttack * (1 + Math.min(0.45, Math.max(0, params.sector - 1) * 0.08)));

  // Place Defensive Subsystems (never directly adjacent to Entry so player always has room to open)
  const entryNeighbors = new Set(getNeighborKeys(entryNode.q, entryNode.r));
  const eligible = rng.shuffle(
    nodes.filter(
      (n) =>
        n.id !== entryNode.id &&
        n.id !== coreNode.id &&
        !entryNeighbors.has(n.id),
    ),
  );

  const defTotal = Math.min(
    eligible.length,
    rng.int(spec.defenseCount[0], spec.defenseCount[1]),
  );

  const defPoolByDiff: Record<ContainerDifficulty, HackDefenseType[]> = {
    easy: ['bulkhead_gate', 'hunter_trace', 'bulkhead_gate', 'dampener_node'],
    medium: [
      'bulkhead_gate',
      'hunter_trace',
      'repair_relay',
      'dampener_node',
    ],
    hard: [
      'bulkhead_gate',
      'hunter_trace',
      'repair_relay',
      'dampener_node',
      'hunter_trace',
    ],
    ancient: [
      'corrupted_sentinel',
      'bulkhead_gate',
      'hunter_trace',
      'repair_relay',
      'dampener_node',
    ],
  };

  const diffStatMult =
    params.difficulty === 'easy'
      ? 0.72
      : params.difficulty === 'medium'
        ? 0.92
        : params.difficulty === 'hard'
          ? 1.1
          : 1.26;

  const voyageHackDefenseMult =
    typeof params.hackDefenseMult === 'number' && params.hackDefenseMult > 0
      ? params.hackDefenseMult
      : 1;
  const voyageHackVirusMult =
    typeof params.hackVirusMult === 'number' && params.hackVirusMult > 0
      ? params.hackVirusMult
      : 1;

  let cursor = 0;
  for (let i = 0; i < defTotal && cursor < eligible.length; i++) {
    const target = eligible[cursor++];
    // Guarantee at least 1 Corrupted Sentinel on Ancient containers
    const defType: HackDefenseType =
      params.difficulty === 'ancient' && i === 0
        ? 'corrupted_sentinel'
        : rng.pick(defPoolByDiff[params.difficulty]);
    const defMeta = HACK_DEFENSES[defType];
    let hp = Math.max(
      14,
      Math.round(defMeta.baseIntegrity * diffStatMult * depthScale * voyageHackDefenseMult),
    );
    if (usedAncientKey && defType === 'corrupted_sentinel') {
      hp = Math.max(16, Math.ceil(hp * 0.5));
    }
    const atk = Math.max(
      4,
      Math.round(
        defMeta.baseAttack *
          (0.8 + (diffStatMult - 0.7) * 0.55) *
          (1 + Math.min(0.4, Math.max(0, params.sector - 1) * 0.07)) *
          voyageHackVirusMult,
      ),
    );
    target.kind = 'defense';
    target.defenseType = defType;
    target.maxIntegrity = hp;
    target.integrity = hp;
    target.attack = atk;
    if (defType === 'dampener_node') {
      target.dampenerPenalty =
        params.difficulty === 'easy'
          ? 5
          : params.difficulty === 'medium'
            ? 6
            : params.difficulty === 'hard'
              ? 7
              : 8;
    }
    if (defType === 'repair_relay') {
      target.repairAmount =
        params.difficulty === 'easy'
          ? 6
          : params.difficulty === 'medium'
            ? 7
            : params.difficulty === 'hard'
              ? 8
              : 10;
    }
    if (defType === 'corrupted_sentinel') {
      target.corruptCooldown = 2;
    }
  }

  // Place Utilities & Data Caches across remaining non-entry, non-core nodes (can include entry neighbors!)
  const remainingPool = rng.shuffle(
    nodes.filter((n) => n.kind === 'empty' && n.id !== entryNode.id),
  );
  let rIdx = 0;

  const utilTotal = rng.int(spec.utilityCount[0], spec.utilityCount[1]);
  for (let i = 0; i < utilTotal && rIdx < remainingPool.length; i++) {
    const n = remainingPool[rIdx++];
    n.kind = 'utility';
    n.utilityId = rng.pick(HACK_UTILITY_LIST);
  }

  const cacheTotal = rng.int(spec.cacheCount[0], spec.cacheCount[1]);
  for (let i = 0; i < cacheTotal && rIdx < remainingPool.length; i++) {
    const n = remainingPool[rIdx++];
    n.kind = 'cache';
    const cKind = rng.pick<HackCacheKind>(['scrap', 'integrity', 'intel']);
    n.cacheKind = cKind;
    n.cacheAmount =
      cKind === 'scrap'
        ? rng.int(5, 10)
        : cKind === 'integrity'
          ? 10
          : 1;
  }

  // Starting Utilities (Specter random utility + Methodical Signal Echo + Preloader utility)
  const startUtils: HackUtilityId[] = [];
  const pushUtil = (u: HackUtilityId) => {
    if (startUtils.length < params.maxUtilitySlots) {
      startUtils.push(u);
    }
  };
  if (params.startsWithRandomUtility) {
    pushUtil(rng.pick(HACK_UTILITY_LIST));
  }
  if (params.startsWithMethodicalEcho) {
    pushUtil('signal_echo');
  }
  if (params.preloadedUtility) {
    pushUtil(params.preloadedUtility);
  }

  const initLog: string[] = [
    `Breach Daemon injected into ${params.containerName} [${spec.label}]. Locate and destroy the Vault Core.`,
  ];

  // Tessera Oracle Electronics bonus: automatically reveals 1 hidden Defensive Subsystem!
  if (params.revealsHiddenDefenseAtStart) {
    const hiddenDefs = nodes.filter((n) => n.kind === 'defense' && !n.revealed);
    if (hiddenDefs.length > 0) {
      const picked = rng.pick(hiddenDefs);
      picked.revealed = true;
      initLog.unshift(
        `ORACLE ELECTRONICS: Auto-revealed hidden ${HACK_DEFENSES[picked.defenseType!].name}!`,
      );
    }
  }

  if (usedAncientKey) {
    initLog.unshift(
      'ANCIENT DECRYPTION KEY: Halved starting integrity of all Corrupted Sentinels & Ancient Vault Core!',
    );
  }
  if (params.hackingDroneActive) {
    initLog.unshift(
      'HACKING DRONE DEPLOYED: Auto-revealing +1 extra adjacent hex node every turn!',
    );
  }

  recomputeDistanceClues(nodes);

  return {
    id: `hack_${Date.now()}_${rng.int(100, 999)}`,
    isPractice: params.isPractice,
    siteNodeId: params.siteNodeId ?? null,
    containerId: params.containerId ?? null,
    containerName: params.containerName,
    difficulty: params.difficulty,
    sector: params.sector,
    hackerCrewId: params.hackerCrewId ?? null,
    hackerName: params.hackerName ?? 'Breach Daemon',
    turn: 1,
    integrity: params.maxIntegrity,
    maxIntegrity: params.maxIntegrity,
    basePower: params.basePower,
    maxUtilitySlots: params.maxUtilitySlots,
    utilities: startUtils,
    phaseShellCharges: 0,
    patchLoopTurns: 0,
    cleaverArmed: false,
    splinterArmed: false,
    usedAncientKey,
    hackingDroneActive: Boolean(params.hackingDroneActive),
    hackingDroneAvailable: Boolean(params.hackingDroneAvailable),
    nodes,
    bonusScrapCollected: 0,
    bonusIntelCollected: 0,
    log: initLog,
    status: 'active',
    lastPopups: [],
    lastHitNodeId: null,
    lastDamagedPlayer: false,
  };
}

/**
 * Advances 1 grid turn: Patch Loop heal, Splinter Daemon DoT ticks,
 * active Repair Relay heals, and Corrupted Sentinel corruption spread.
 */
function advanceHackGridTurn(
  next: ActiveHackState,
  popups: HackFloatingPopup[],
): void {
  next.turn += 1;
  const map = buildNodeMap(next.nodes);

  // 1. Patch Loop (+10 Integrity/turn)
  if (next.patchLoopTurns > 0) {
    next.patchLoopTurns -= 1;
    const before = next.integrity;
    next.integrity = Math.min(next.maxIntegrity, next.integrity + 10);
    const healed = next.integrity - before;
    if (healed > 0) {
      next.log.unshift(`Patch Loop restored +${healed} Breach Integrity.`);
      const entry = next.nodes.find((n) => n.kind === 'entry');
      if (entry) {
        popups.push({
          id: `pop_pl_${next.turn}`,
          nodeId: entry.id,
          text: `+${healed} INT`,
          color: '#34d399',
        });
      }
    }
  }

  // 2. Splinter Daemon DoT ticks on revealed hostile nodes
  for (const n of next.nodes) {
    if (
      n.revealed &&
      !n.cleared &&
      (n.kind === 'defense' || n.kind === 'core') &&
      (n.dotTurns ?? 0) > 0
    ) {
      const dmg = n.dotDamage ?? 12;
      n.dotTurns = Math.max(0, (n.dotTurns ?? 0) - 1);
      n.integrity = Math.max(0, (n.integrity ?? 0) - dmg);
      popups.push({
        id: `pop_dot_${next.turn}_${n.id}`,
        nodeId: n.id,
        text: `-${dmg} DoT`,
        color: '#fb923c',
      });
      if (n.integrity <= 0) {
        n.cleared = true;
        if (n.kind === 'core') {
          next.status = 'victory';
          next.log.unshift('SPLINTER DAEMON shattered the Vault Core! BREACH COMPLETE!');
          return;
        } else {
          next.log.unshift(
            `Splinter Daemon dissolved ${HACK_DEFENSES[n.defenseType!].name}!`,
          );
        }
      }
    }
  }

  // 3. Active Repair Relays heal ALL other revealed active defenses
  const activeRelays = next.nodes.filter(
    (n) =>
      isActiveDefense(n) && n.defenseType === 'repair_relay',
  );
  if (activeRelays.length > 0) {
    const totalHeal = activeRelays.reduce(
      (sum, r) => sum + (r.repairAmount ?? 7),
      0,
    );
    let healedAny = 0;
    for (const target of next.nodes) {
      if (
        isActiveDefense(target) &&
        target.defenseType !== 'repair_relay' &&
        (target.integrity ?? 0) < (target.maxIntegrity ?? 0)
      ) {
        const before = target.integrity ?? 0;
        target.integrity = Math.min(
          target.maxIntegrity ?? before,
          before + totalHeal,
        );
        const diff = target.integrity - before;
        if (diff > 0) {
          healedAny++;
          popups.push({
            id: `pop_rep_${next.turn}_${target.id}`,
            nodeId: target.id,
            text: `+${diff}`,
            color: '#fb923c',
          });
        }
      }
    }
    if (healedAny > 0) {
      next.log.unshift(
        `Repair Relay restored +${totalHeal} Integrity to ${healedAny} active defense${healedAny > 1 ? 's' : ''}!`,
      );
    }
  }

  // 4. Corrupted Sentinel spreads corruption every 2 turns to an adjacent empty node!
  const sentinels = next.nodes.filter(
    (n) => isActiveDefense(n) && n.defenseType === 'corrupted_sentinel',
  );
  for (const sen of sentinels) {
    sen.corruptCooldown = (sen.corruptCooldown ?? 2) - 1;
    if (sen.corruptCooldown <= 0) {
      sen.corruptCooldown = 2;
      const rng = createRng(`${next.id}:corrupt:${next.turn}:${sen.id}`);
      const adjEmpties = getNeighborKeys(sen.q, sen.r)
        .map((k) => map.get(k))
        .filter(
          (nb): nb is HackHexNode =>
            Boolean(nb && nb.kind === 'empty'),
        );
      if (adjEmpties.length > 0) {
        const victim = rng.pick(adjEmpties);
        const spawnType: HackDefenseType = rng.pick([
          'hunter_trace',
          'bulkhead_gate',
          'dampener_node',
        ]);
        const meta = HACK_DEFENSES[spawnType];
        const hp = Math.round(meta.baseIntegrity * 0.85);
        const atk = Math.round(meta.baseAttack * 0.85);
        victim.kind = 'defense';
        victim.defenseType = spawnType;
        victim.revealed = true;
        victim.cleared = false;
        victim.maxIntegrity = hp;
        victim.integrity = hp;
        victim.attack = atk;
        if (spawnType === 'dampener_node') victim.dampenerPenalty = 6;
        popups.push({
          id: `pop_cor_${next.turn}_${victim.id}`,
          nodeId: victim.id,
          text: 'CORRUPTED!',
          color: '#e879f9',
        });
        next.log.unshift(
          `CORRUPTED SENTINEL spawned a fresh ${meta.name} on an adjacent hex!`,
        );
      }
    }
  }

  // 5. Deployed Hacking Drone auto-reveals +1 extra adjacent reachable unrevealed node per turn!
  if (next.hackingDroneActive && next.status === 'active') {
    const reachable = next.nodes.filter(
      (n) => !n.revealed && isNodeReachable(next.nodes, n.id),
    );
    if (reachable.length > 0) {
      const drnRng = createRng(`${next.id}:hdrn:${next.turn}`);
      // Prefer safe / rewarding tiles first, falling back to any reachable tile
      const preferred = reachable.filter((n) => n.kind !== 'defense');
      const picked = drnRng.pick(preferred.length > 0 ? preferred : reachable);
      picked.revealed = true;
      if (picked.kind === 'empty') picked.cleared = true;
      popups.push({
        id: `pop_hdrn_${next.turn}_${picked.id}`,
        nodeId: picked.id,
        text: 'DRONE SCAN',
        color: '#eab308',
      });
      const revealLabel =
        picked.kind === 'core'
          ? 'VAULT CORE'
          : picked.kind === 'defense' && picked.defenseType
            ? HACK_DEFENSES[picked.defenseType].name
            : picked.kind === 'utility' && picked.utilityId
              ? HACK_UTILITIES[picked.utilityId].name
              : picked.kind === 'cache'
                ? 'Data Cache'
                : 'clear hex';
      next.log.unshift(
        `Hacking Drone auto-revealed ${revealLabel} on an adjacent node!`,
      );
    }
  }

  recomputeDistanceClues(next.nodes);
  next.log = next.log.slice(0, 14);
}

/**
 * Deploys a carried Hacking Drone inside an active Hex-Grid Hack (-1 Drone Part handled by caller),
 * immediately revealing +1 reachable node and enabling +1 auto-reveal every turn.
 */
export function activateHackingDroneInHack(prev: ActiveHackState): {
  next: ActiveHackState;
  activated: boolean;
} {
  if (prev.status !== 'active' || prev.hackingDroneActive) {
    return {next: prev, activated: false};
  }
  const next: ActiveHackState = JSON.parse(JSON.stringify(prev)) as ActiveHackState;
  next.hackingDroneActive = true;
  next.hackingDroneAvailable = false;
  const popups: HackFloatingPopup[] = [];
  const reachable = next.nodes.filter(
    (n) => !n.revealed && isNodeReachable(next.nodes, n.id),
  );
  if (reachable.length > 0) {
    const rng = createRng(`${next.id}:hdrn_init:${next.turn}`);
    const preferred = reachable.filter((n) => n.kind !== 'defense');
    const picked = rng.pick(preferred.length > 0 ? preferred : reachable);
    picked.revealed = true;
    if (picked.kind === 'empty') picked.cleared = true;
    popups.push({
      id: `pop_hdrn_init_${next.turn}_${picked.id}`,
      nodeId: picked.id,
      text: 'DRONE ONLINE',
      color: '#eab308',
    });
  }
  next.log.unshift(
    'HACKING DRONE LAUNCHED (-1 Drone Part): Auto-revealing +1 extra adjacent hex every turn!',
  );
  recomputeDistanceClues(next.nodes);
  next.lastPopups = popups;
  next.log = next.log.slice(0, 14);
  return {next, activated: true};
}

/**
 * Handles clicking/tapping a hex node on the hacking grid.
 */
export function resolveHackNodeClick(
  prev: ActiveHackState,
  nodeId: string,
): {
  next: ActiveHackState;
  changed: boolean;
  sfx:
    | 'none'
    | 'reveal'
    | 'hit'
    | 'kill'
    | 'utility'
    | 'cache'
    | 'victory'
    | 'defeat'
    | 'blocked';
} {
  if (prev.status !== 'active') return {next: prev, changed: false, sfx: 'none'};

  const next: ActiveHackState = JSON.parse(JSON.stringify(prev)) as ActiveHackState;
  const map = buildNodeMap(next.nodes);
  const target = map.get(nodeId);
  if (!target) return {next: prev, changed: false, sfx: 'none'};

  const popups: HackFloatingPopup[] = [];
  next.lastPopups = [];
  next.lastHitNodeId = null;
  next.lastDamagedPlayer = false;

  // CASE A: Unrevealed Node -> must be reachable (adjacent & not blocked)
  if (!target.revealed) {
    if (!isNodeReachable(next.nodes, nodeId)) {
      return {next: prev, changed: false, sfx: 'blocked'};
    }
    target.revealed = true;
    recomputeDistanceClues(next.nodes);

    if (target.kind === 'empty') {
      target.cleared = true;
      // Clean cascade-open when distance clue is >= 5 or null (no nearby unrevealed important nodes)
      if (target.distanceClue == null || target.distanceClue >= 5) {
        const cascadeQueue = [target];
        const visited = new Set<string>([target.id]);
        let opened = 0;
        while (cascadeQueue.length > 0 && opened < 14) {
          const cur = cascadeQueue.shift()!;
          for (const nk of getNeighborKeys(cur.q, cur.r)) {
            if (visited.has(nk)) continue;
            visited.add(nk);
            const nb = map.get(nk);
            if (!nb || nb.revealed || nb.kind !== 'empty') continue;
            if (isNodeBlockedByDefense(next.nodes, nb.id)) continue;
            nb.revealed = true;
            nb.cleared = true;
            opened++;
            if (nb.distanceClue == null || nb.distanceClue >= 5) {
              cascadeQueue.push(nb);
            }
          }
        }
        if (opened > 0) {
          next.log.unshift(
            `Open sector sweep: cascade-cleared ${opened + 1} safe nodes.`,
          );
        }
      }
      advanceHackGridTurn(next, popups);
      next.lastPopups = popups;
      return {next, changed: true, sfx: 'reveal'};
    }

    if (target.kind === 'defense') {
      const meta = HACK_DEFENSES[target.defenseType!];
      popups.push({
        id: `pop_rev_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: 'HOSTILE!',
        color: '#ef4444',
      });
      next.log.unshift(
        `Exposed ${meta.name} (${target.integrity} INT / ${target.attack} ATK) — blocks adjacent hexes!`,
      );
      advanceHackGridTurn(next, popups);
      next.lastPopups = popups;
      return {next, changed: true, sfx: 'reveal'};
    }

    if (target.kind === 'utility') {
      const uDef = HACK_UTILITIES[target.utilityId!];
      popups.push({
        id: `pop_u_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: uDef.shortName,
        color: '#fbbf24',
      });
      next.log.unshift(
        `Found Utility Node: ${uDef.name}! Tap again to collect into tray.`,
      );
      advanceHackGridTurn(next, popups);
      next.lastPopups = popups;
      return {next, changed: true, sfx: 'utility'};
    }

    if (target.kind === 'cache') {
      popups.push({
        id: `pop_c_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: 'CACHE',
        color: '#2dd4bf',
      });
      next.log.unshift('Found Data Cache! Tap again to siphon bonus.');
      advanceHackGridTurn(next, popups);
      next.lastPopups = popups;
      return {next, changed: true, sfx: 'cache'};
    }

    if (target.kind === 'core') {
      popups.push({
        id: `pop_core_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: 'VAULT CORE!',
        color: '#f8fafc',
      });
      next.log.unshift(
        `VAULT CORE LOCATED (${target.integrity} INT / ${target.attack} ATK)! Breach it to crack the container!`,
      );
      advanceHackGridTurn(next, popups);
      next.lastPopups = popups;
      return {next, changed: true, sfx: 'utility'};
    }
  }

  // CASE B: Revealed Utility Node -> collect into tray
  if (target.kind === 'utility' && !target.cleared && target.utilityId) {
    if (next.utilities.length >= next.maxUtilitySlots) {
      next.log.unshift(
        `Utility Tray FULL (${next.utilities.length}/${next.maxUtilitySlots})! Use a utility first.`,
      );
      return {next, changed: true, sfx: 'blocked'};
    }
    target.cleared = true;
    next.utilities.push(target.utilityId);
    const uDef = HACK_UTILITIES[target.utilityId];
    popups.push({
      id: `pop_pick_${next.turn}_${target.id}`,
      nodeId: target.id,
      text: `+${uDef.shortName}`,
      color: '#fbbf24',
    });
    next.log.unshift(`Collected ${uDef.name} into Utility Tray.`);
    recomputeDistanceClues(next.nodes);
    next.lastPopups = popups;
    return {next, changed: true, sfx: 'utility'};
  }

  // CASE C: Revealed Data Cache -> immediate bonus
  if (target.kind === 'cache' && !target.cleared) {
    target.cleared = true;
    const amt = target.cacheAmount ?? 10;
    if (target.cacheKind === 'integrity') {
      const before = next.integrity;
      next.integrity = Math.min(next.maxIntegrity, next.integrity + amt);
      const gained = next.integrity - before;
      popups.push({
        id: `pop_ci_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: `+${gained} INT`,
        color: '#34d399',
      });
      next.log.unshift(`Data Cache restored +${gained} Breach Integrity!`);
    } else if (target.cacheKind === 'scrap') {
      next.bonusScrapCollected += amt;
      popups.push({
        id: `pop_cs_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: `+${amt} SCRAP`,
        color: '#fbbf24',
      });
      next.log.unshift(`Data Cache siphoned +${amt} bonus Scrap!`);
    } else {
      next.bonusIntelCollected += 1;
      popups.push({
        id: `pop_cm_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: '+MAP INTEL',
        color: '#22d3ee',
      });
      next.log.unshift('Data Cache decrypted +1 Sector Map Intel packet!');
    }
    recomputeDistanceClues(next.nodes);
    next.lastPopups = popups;
    return {next, changed: true, sfx: 'cache'};
  }

  // CASE D: Revealed Active Defense or Vault Core -> Turn-Based Combat Exchange!
  if (
    (target.kind === 'defense' || target.kind === 'core') &&
    !target.cleared
  ) {
    const {effectivePower} = getEffectiveHackPower(next);
    const targetName =
      target.kind === 'core'
        ? 'Vault Core'
        : HACK_DEFENSES[target.defenseType!].name;

    let hpBefore = target.integrity ?? 0;
    let cleaverNote = '';
    if (next.cleaverArmed) {
      next.cleaverArmed = false;
      const halved = Math.max(1, Math.floor(hpBefore * 0.5));
      const cutAmt = hpBefore - halved;
      hpBefore = halved;
      cleaverNote = ` [CLEAVER -${cutAmt}]`;
      popups.push({
        id: `pop_clv_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: `÷2 (-${cutAmt})`,
        color: '#fbbf24',
      });
    }

    const hpAfter = Math.max(0, hpBefore - effectivePower);
    target.integrity = hpAfter;
    next.lastHitNodeId = target.id;
    popups.push({
      id: `pop_dmg_${next.turn}_${target.id}`,
      nodeId: target.id,
      text: `-${effectivePower}`,
      color: '#22d3ee',
    });

    if (next.splinterArmed) {
      next.splinterArmed = false;
      const dotDmg =
        next.difficulty === 'easy'
          ? 10
          : next.difficulty === 'medium'
            ? 12
            : 14;
      target.dotTurns = 3;
      target.dotDamage = dotDmg;
      next.log.unshift(
        `Splinter Daemon latched onto ${targetName} (${dotDmg} dmg/turn for 3t)!`,
      );
    }

    if (hpAfter <= 0) {
      target.cleared = true;
      if (target.kind === 'core') {
        next.status = 'victory';
        next.log.unshift(
          `VAULT CORE BREACHED${cleaverNote} (-${effectivePower})! Container unlocked!`,
        );
        next.lastPopups = popups;
        return {next, changed: true, sfx: 'victory'};
      }
      next.log.unshift(
        `Destroyed ${targetName}${cleaverNote} (-${effectivePower})! Adjacent hexes unlocked.`,
      );
      advanceHackGridTurn(next, popups);
      next.lastPopups = popups;
      return {next, changed: true, sfx: 'kill'};
    }

    // Target survived -> Counter-attack!
    const counterDmg = target.attack ?? 8;
    if (next.phaseShellCharges > 0) {
      next.phaseShellCharges -= 1;
      popups.push({
        id: `pop_blk_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: 'BLOCKED!',
        color: '#38bdf8',
      });
      next.log.unshift(
        `Struck ${targetName}${cleaverNote} (-${effectivePower}). Phase Shell blocked ${counterDmg} counter-dmg!`,
      );
    } else {
      next.integrity = Math.max(0, next.integrity - counterDmg);
      next.lastDamagedPlayer = true;
      popups.push({
        id: `pop_cnt_${next.turn}_${target.id}`,
        nodeId: target.id,
        text: `YOU -${counterDmg}`,
        color: '#ef4444',
      });
      next.log.unshift(
        `Struck ${targetName}${cleaverNote} (-${effectivePower}). Counter-hit dealt -${counterDmg} Integrity!`,
      );
      if (next.integrity <= 0) {
        next.status = 'failed';
        next.log.unshift('BREACH DAEMON TERMINATED (0 Integrity) — HACK FAILED!');
        next.lastPopups = popups;
        return {next, changed: true, sfx: 'defeat'};
      }
    }

    advanceHackGridTurn(next, popups);
    next.lastPopups = popups;
    return {
      next,
      changed: true,
      sfx: next.status === 'victory' ? 'victory' : 'hit',
    };
  }

  return {next: prev, changed: false, sfx: 'none'};
}

/**
 * Activates a held Utility from the player's tray (advances 1 grid turn).
 */
export function activateHackUtility(
  prev: ActiveHackState,
  utilityIndex: number,
): {next: ActiveHackState; changed: boolean} {
  if (prev.status !== 'active') return {next: prev, changed: false};
  const utilId = prev.utilities[utilityIndex];
  if (!utilId) return {next: prev, changed: false};

  const next: ActiveHackState = JSON.parse(JSON.stringify(prev)) as ActiveHackState;
  const popups: HackFloatingPopup[] = [];
  next.lastPopups = [];
  next.lastHitNodeId = null;
  next.lastDamagedPlayer = false;

  next.utilities.splice(utilityIndex, 1);

  if (utilId === 'half_bit_cleaver') {
    next.cleaverArmed = true;
    next.log.unshift(
      'HALF-BIT CLEAVER ARMED: Your next attack halves target integrity first!',
    );
  } else if (utilId === 'phase_shell') {
    next.phaseShellCharges += 2;
    next.log.unshift(
      `PHASE SHELL ACTIVE: Blocking next 2 counter-attacks (${next.phaseShellCharges} charges).`,
    );
  } else if (utilId === 'patch_loop') {
    next.patchLoopTurns += 3;
    next.log.unshift(
      `PATCH LOOP ACTIVE: Restoring +10 Integrity/turn for ${next.patchLoopTurns} turns.`,
    );
  } else if (utilId === 'splinter_daemon') {
    next.splinterArmed = true;
    next.log.unshift(
      'SPLINTER DAEMON ARMED: Your next attack injects a 3-turn DoT!',
    );
  } else if (utilId === 'signal_echo') {
    const rng = createRng(`${next.id}:echo:${next.turn}:${utilityIndex}`);
    const hiddenDefs = next.nodes.filter(
      (n) => n.kind === 'defense' && !n.revealed,
    );
    const hiddenCore = next.nodes.find((n) => n.kind === 'core' && !n.revealed);
    const revealTarget =
      hiddenDefs.length > 0 ? rng.pick(hiddenDefs) : hiddenCore ?? null;
    if (revealTarget) {
      revealTarget.revealed = true;
      const label =
        revealTarget.kind === 'core'
          ? 'VAULT CORE'
          : HACK_DEFENSES[revealTarget.defenseType!].name;
      popups.push({
        id: `pop_echo_${next.turn}_${revealTarget.id}`,
        nodeId: revealTarget.id,
        text: 'PINGED!',
        color: '#22d3ee',
      });
      next.log.unshift(`SIGNAL ECHO revealed exact location of ${label}!`);
    } else {
      next.log.unshift('SIGNAL ECHO sweep found no remaining hidden hostiles.');
    }
  }

  advanceHackGridTurn(next, popups);
  next.lastPopups = popups;
  return {next, changed: true};
}
