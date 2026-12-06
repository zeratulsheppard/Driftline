import {createRng} from '../../game/prng';
import type {
  ContactArchetype,
  EncounterEnemySpec,
  SystemType,
} from '../../game/types';
import type {ContainerDifficulty} from './hacking';
import type {LoreCategory} from './loreCodex';

// ============================================================================
// RELIC SITES: 4 THEMED SITE TYPES, CONTAINERS, GUARDIANS & CARGO LOOT
// ============================================================================

export type RelicSiteTypeId =
  | 'precursor_ruins'
  | 'old_navy_wreckage'
  | 'lost_colony_archive'
  | 'corrupted_vault';

export interface RelicSiteTypeDef {
  id: RelicSiteTypeId;
  name: string;
  shortName: string;
  accentColor: string;
  introText: string;
  lootFocus: string;
  containerNames: string[];
  loreCategories: LoreCategory[];
  guardianArchetype: ContactArchetype;
  guardianTitle: string;
  guardianSpecs: EncounterEnemySpec[];
}

export const RELIC_SITE_TYPES: Record<RelicSiteTypeId, RelicSiteTypeDef> = {
  precursor_ruins: {
    id: 'precursor_ruins',
    name: 'Precursor Ruins',
    shortName: 'PRECURSOR RUINS',
    accentColor: '#22d3ee',
    introText:
      'Crystalline monoliths drift in geometric orbit around a dead gravimetric anchor. Dormant Precursor vaults pulse softly across the sensor band—rich in alien artifacts, exotic hardware, and ancient harmonic logs.',
    lootFocus: 'Alien Artifacts (+50% at Research Stations), Exotic Tech, Map Data, Precursor Lore',
    containerNames: [
      'Sealed Reliquary',
      'Harmonic Obelisk Core',
      'Resonant Vault Pod',
      'Phase-Locked Monolith',
      'Singing Crypt Cache',
      'Lattice Memory Pillar',
    ],
    loreCategories: ['precursor', 'drift_edge'],
    guardianArchetype: 'drone',
    guardianTitle: 'Archon Reliquary Wardens',
    guardianSpecs: [
      {archetype: 'drone', name: 'Archon Reliquary Warden'},
      {archetype: 'drone', name: 'Archon Pulse Sentry'},
    ],
  },
  old_navy_wreckage: {
    id: 'old_navy_wreckage',
    name: 'Old Navy Wreckage',
    shortName: 'OLD NAVY WRECK',
    accentColor: '#38bdf8',
    introText:
      'Sheared bulkhead ribs and flickering naval transponders mark the graveyard of an Old Navy task force. Encrypted ordnance bays and Project Tessera black-box pods still hold intact weapon mods, ammo, and rare blueprint fragments.',
    lootFocus: 'Weapons & Mods, Missiles/Torpedoes/Ammo, Rare Tessera Blueprint Fragments, Old Navy Lore',
    containerNames: [
      'Rusted Weapons Cache',
      'Naval Black-Box Pod',
      'Torpedo Magazine Vault',
      'Tessera Courier Safe',
      'Armory Lockbox',
      'Bridge Cipher Core',
    ],
    loreCategories: ['old_navy'],
    guardianArchetype: 'corsair',
    guardianTitle: 'Rift Scavenger Salvage Pack',
    guardianSpecs: [
      {archetype: 'corsair', name: 'Rift Scavenger Cutter'},
      {archetype: 'corsair', name: 'Rift Wrecker Skiff'},
    ],
  },
  lost_colony_archive: {
    id: 'lost_colony_archive',
    name: 'Lost Colony Archive',
    shortName: 'COLONY ARCHIVE',
    accentColor: '#f59e0b',
    introText:
      'An abandoned civilian ark beacon broadcasts repeating distress headers from a cluster of cryo-vaults. Cracking its civic data nodes yields deep sector star charts, trade cargo, supplies, and preserved colony histories.',
    lootFocus: 'Sector Star Charts (Exit/Shipyards/Relics), Trade Goods, Supplies & Fuel, Colony Lore',
    containerNames: [
      'Collapsed Archive',
      'Data Core Remnant',
      'Civic Ledger Vault',
      'Colony Cartography Pod',
      'Hydroponics Supply Lock',
      'Exodus Manifest Safe',
    ],
    loreCategories: ['drift_edge', 'old_navy'],
    guardianArchetype: 'corsair',
    guardianTitle: 'Rift Raider Claim-Jumpers',
    guardianSpecs: [
      {archetype: 'corsair', name: 'Rift Claim-Jumper'},
      {archetype: 'drone', name: 'Hijacked Salvage Drone'},
    ],
  },
  corrupted_vault: {
    id: 'corrupted_vault',
    name: 'Corrupted Research Vault',
    shortName: 'CORRUPTED VAULT',
    accentColor: '#c084fc',
    introText:
      'A quarantined black-site station wrapped in glitching defense emitters. Its intrusion matrices are heavily fortified and crawling with rogue security daemons—but the vaults house top-tier reactor hardware, hacking upgrades, and exotic arms.',
    lootFocus: 'Tougher Hacks · Hacking & Reactor Hardware, Exotic Weapons, Rare Artifacts & Lore',
    containerNames: [
      'Encrypted Vault Pod',
      'Quarantine Logic Core',
      'Rogue AI Databank',
      'Black-Site Armory Safe',
      'Containment Capacitor Pod',
      'Ancient Root Reliquary',
    ],
    loreCategories: ['precursor', 'old_navy'],
    guardianArchetype: 'drone',
    guardianTitle: 'Rogue Vault AI Intercept',
    guardianSpecs: [
      {archetype: 'drone', name: 'Corrupted Archon Enforcer', hullScale: 0.8},
      {archetype: 'drone', name: 'Archon Suppressor Drone', hullScale: 0.7},
    ],
  },
};

export const RELIC_SITE_TYPE_LIST: RelicSiteTypeId[] = [
  'precursor_ruins',
  'old_navy_wreckage',
  'lost_colony_archive',
  'corrupted_vault',
];

export type RelicContainerStatus = 'locked' | 'cracked' | 'sealed';

export interface RelicContainerData {
  id: string;
  name: string;
  difficulty: ContainerDifficulty;
  status: RelicContainerStatus;
}

export interface RelicSiteNodeData {
  siteType: RelicSiteTypeId;
  discovered: boolean;
  deepScannedAttempted?: boolean;
  containers: RelicContainerData[];
  attemptsMade: number;
  baseGuardianThreshold: number; // 2 or 3 (Wraith adds +1 on top!)
  guardiansActive: boolean;
  guardiansTriggered: boolean;
  guardiansDefeated: boolean;
}

export type RelicCargoKind = 'trade_goods' | 'alien_artifact';

export interface RelicCargoItem {
  id: string;
  name: string;
  kind: RelicCargoKind;
  baseValue: number;
  description: string;
}

export const TRADE_GOODS_CATALOG: Array<{
  name: string;
  baseValue: number;
  description: string;
}> = [
  {
    name: 'Refined Cryo-Spices',
    baseValue: 18,
    description: 'High-margin colony luxury cargo valued at any Relay Station.',
  },
  {
    name: 'Precision Optical Lenses',
    baseValue: 22,
    description: 'Zero-defect telemetry optics prized by shipwrights.',
  },
  {
    name: 'Sealed Medical Isotopes',
    baseValue: 24,
    description: 'Stabilized clinical ampoules eagerly purchased at stations.',
  },
  {
    name: 'Old Navy Alloy Ingots',
    baseValue: 20,
    description: 'Dense hull-grade titanium bars salvaged intact.',
  },
];

export const ALIEN_ARTIFACT_CATALOG: Array<{
  name: string;
  baseValue: number;
  description: string;
}> = [
  {
    name: 'Precursor Harmonic Prism',
    baseValue: 28,
    description: 'Resonates with wormhole frequencies (+50% value at Research Stations!).',
  },
  {
    name: 'Zero-Point Lattice Shard',
    baseValue: 34,
    description: 'Self-luminous alien crystal (+50% value at Research Stations!).',
  },
  {
    name: 'Chrono-Inscribed Tablet',
    baseValue: 30,
    description: 'Ancient star-map monolith plate (+50% value at Research Stations!).',
  },
  {
    name: 'Phase-Loom Memory Pearl',
    baseValue: 38,
    description: 'Iridescent data sphere (+50% value at Research Stations!).',
  },
];

export function getRelicCargoSellPrice(
  item: RelicCargoItem,
  stationType?: string | null,
): number {
  if (item.kind === 'alien_artifact' && stationType === 'research_station') {
    return Math.round(item.baseValue * 1.5);
  }
  return item.baseValue;
}

export function generateRelicSiteForNode(
  seed: string,
  sector: number,
  nodeId: string,
  nodeType: SystemType,
): RelicSiteNodeData {
  const rng = createRng(`${seed}:relic:s${sector}:${nodeId}`);

  // Thematic bias based on host system type
  let siteType: RelicSiteTypeId;
  if (nodeType === 'derelict') {
    siteType = rng.chance(0.62) ? 'old_navy_wreckage' : 'corrupted_vault';
  } else if (nodeType === 'anomaly') {
    siteType = rng.chance(0.6) ? 'precursor_ruins' : 'corrupted_vault';
  } else if (nodeType === 'planet') {
    siteType = rng.chance(0.65) ? 'lost_colony_archive' : 'precursor_ruins';
  } else {
    siteType = rng.pick(RELIC_SITE_TYPE_LIST);
  }

  const def = RELIC_SITE_TYPES[siteType];
  const containerCount = rng.int(3, Math.min(6, 4 + Math.floor(sector / 2)));
  const names = rng.shuffle([...def.containerNames]);

  const containers: RelicContainerData[] = [];
  for (let i = 0; i < containerCount; i++) {
    let difficulty: ContainerDifficulty = 'easy';
    const roll = rng.next();
    if (siteType === 'corrupted_vault') {
      if (roll < 0.12) difficulty = 'easy';
      else if (roll < 0.42) difficulty = 'medium';
      else if (roll < 0.76) difficulty = 'hard';
      else difficulty = 'ancient';
    } else if (sector === 1) {
      if (roll < 0.42) difficulty = 'easy';
      else if (roll < 0.78) difficulty = 'medium';
      else if (roll < 0.94) difficulty = 'hard';
      else difficulty = 'ancient';
    } else if (sector === 2) {
      if (roll < 0.24) difficulty = 'easy';
      else if (roll < 0.58) difficulty = 'medium';
      else if (roll < 0.85) difficulty = 'hard';
      else difficulty = 'ancient';
    } else {
      if (roll < 0.14) difficulty = 'easy';
      else if (roll < 0.44) difficulty = 'medium';
      else if (roll < 0.76) difficulty = 'hard';
      else difficulty = 'ancient';
    }
    // Ensure at least one accessible container on Sector 1 sites
    if (i === 0 && sector === 1 && siteType !== 'corrupted_vault') {
      difficulty = 'easy';
    }
    // Ensure Corrupted Vault always has at least one Hard/Ancient prize
    if (i === containerCount - 1 && siteType === 'corrupted_vault') {
      difficulty = sector >= 2 || rng.chance(0.5) ? 'ancient' : 'hard';
    }

    containers.push({
      id: `rc_${nodeId}_${i}`,
      name: names[i % names.length],
      difficulty,
      status: 'locked',
    });
  }

  const guardiansActive =
    siteType === 'corrupted_vault' ? true : rng.chance(0.75);

  return {
    siteType,
    discovered: false,
    deepScannedAttempted: false,
    containers,
    attemptsMade: 0,
    baseGuardianThreshold: siteType === 'corrupted_vault' ? 2 : rng.int(2, 3),
    guardiansActive,
    guardiansTriggered: false,
    guardiansDefeated: false,
  };
}
