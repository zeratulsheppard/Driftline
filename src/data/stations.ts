import {createRng} from '../../game/prng';
import {
  MarketGoodId,
  SkillKey,
  SpeciesKey,
  StationTypeId,
} from '../../game/types';

// ============================================================================
// MODULAR SPACE STATION TYPES, MARKET PROFILES & CREW SERVICES CONFIGURATION
// ============================================================================

export interface MarketGoodDef {
  id: MarketGoodId;
  label: string;
  shortLabel: string;
  unitLabel: string;
  unitAmount: number;
  category: 'essential' | 'repair' | 'ordnance';
  defaultPrice: number;
  description: string;
  accentColor: string;
}

export const MARKET_GOOD_ORDER: MarketGoodId[] = [
  'supplies',
  'fuel',
  'probes',
  'hull_repair',
  'missiles',
  'torpedoes',
  'cannonAmmo',
  'droneParts',
  'voidBombs',
];

export const MARKET_GOOD_DEFS: Record<MarketGoodId, MarketGoodDef> = {
  supplies: {
    id: 'supplies',
    label: 'Supplies (Food & Air)',
    shortLabel: 'Supplies',
    unitLabel: '+1 Supply',
    unitAmount: 1,
    category: 'essential',
    defaultPrice: 3,
    description:
      'Hydroponic rations & O2 cartridges stored in the ship Supply Tank (never uses weapon/trade cargo space).',
    accentColor: '#34d399',
  },
  fuel: {
    id: 'fuel',
    label: 'Wormhole Fuel',
    shortLabel: 'Fuel',
    unitLabel: '+1 Fuel',
    unitAmount: 1,
    category: 'essential',
    defaultPrice: 3,
    description:
      'Refined deuterium drive cells for wormhole jumps (stored in main Fuel Tank).',
    accentColor: '#f59e0b',
  },
  probes: {
    id: 'probes',
    label: 'Telemetry Probes',
    shortLabel: 'Probes',
    unitLabel: '+1 Probe',
    unitAmount: 1,
    category: 'essential',
    defaultPrice: 6,
    description:
      'Automated scan beacons revealing unknown wormholes and remote Exit Signal readings.',
    accentColor: '#22d3ee',
  },
  hull_repair: {
    id: 'hull_repair',
    label: 'Hull Plating Repair',
    shortLabel: 'Hull Repair',
    unitLabel: '+1 Hull',
    unitAmount: 1,
    category: 'repair',
    defaultPrice: 2,
    description:
      'Drydock alloy patching restoring structural hull integrity immediately.',
    accentColor: '#38bdf8',
  },
  missiles: {
    id: 'missiles',
    label: 'Warhead Missiles',
    shortLabel: 'Missiles',
    unitLabel: '+1 Missile',
    unitAmount: 1,
    category: 'ordnance',
    defaultPrice: 3,
    description: 'Guided warheads for Missile Racks & Rapid Launchers.',
    accentColor: '#fb923c',
  },
  torpedoes: {
    id: 'torpedoes',
    label: 'Heavy Torpedoes',
    shortLabel: 'Torpedoes',
    unitLabel: '+1 Torpedo',
    unitAmount: 1,
    category: 'ordnance',
    defaultPrice: 8,
    description: 'High-yield shield-ignoring torpedoes for medium/heavy tubes.',
    accentColor: '#fb7185',
  },
  cannonAmmo: {
    id: 'cannonAmmo',
    label: 'Autocannon Shells',
    shortLabel: 'Cannon Ammo',
    unitLabel: '+6 Rounds',
    unitAmount: 6,
    category: 'ordnance',
    defaultPrice: 3,
    description: '6-round crate of kinetic shells for Autocannons & Flak.',
    accentColor: '#fbbf24',
  },
  droneParts: {
    id: 'droneParts',
    label: 'Drone Parts',
    shortLabel: 'Drone Parts',
    unitLabel: '+1 Part',
    unitAmount: 1,
    category: 'ordnance',
    defaultPrice: 6,
    description: 'Core assemblies for Combat, Defense & Repair Drones.',
    accentColor: '#a78bfa',
  },
  voidBombs: {
    id: 'voidBombs',
    label: 'Void Bombs',
    shortLabel: 'Void Bombs',
    unitLabel: '+1 Void Bomb',
    unitAmount: 1,
    category: 'ordnance',
    defaultPrice: 36,
    description:
      'Rare AoE gravimetric warheads stocked at Military Outposts & Frontier Havens.',
    accentColor: '#e879f9',
  },
};

export interface StationGoodStockConfig {
  minStock: number;
  maxStock: number;
  basePrice: number;
}

export interface StationTypeDef {
  id: StationTypeId;
  name: string;
  shortName: string;
  badgeColor: string;
  tagline: string;
  hirePriceMult: number;
  hiddenTraitChance: number;
  startingLoyaltyRange: [number, number];
  preferredSkills: SkillKey[];
  preferredSpecies: SpeciesKey[];
  trainingCaps: Record<SkillKey, number>;
  negotiateDifficulty: number;
  marketConfig: Record<MarketGoodId, StationGoodStockConfig>;
}

export const STATION_TYPES: Record<StationTypeId, StationTypeDef> = {
  trade_hub: {
    id: 'trade_hub',
    name: 'Trade Hub',
    shortName: 'TRADE HUB',
    badgeColor: '#38bdf8',
    tagline:
      'Busy commercial concourse with abundant Supplies & Fuel, diverse specialists, and balanced Lv.4 training decks.',
    hirePriceMult: 1.0,
    hiddenTraitChance: 0.06,
    startingLoyaltyRange: [66, 76],
    preferredSkills: ['diplomacy', 'piloting', 'mechanics'],
    preferredSpecies: ['Terran', 'Solari', 'Vaelor', 'Kethri', 'Orin-Synth'],
    trainingCaps: {
      piloting: 4,
      mechanics: 4,
      science: 4,
      medical: 4,
      security: 4,
      diplomacy: 4,
    },
    negotiateDifficulty: 2,
    marketConfig: {
      supplies: {minStock: 14, maxStock: 22, basePrice: 3},
      fuel: {minStock: 12, maxStock: 20, basePrice: 3},
      probes: {minStock: 4, maxStock: 8, basePrice: 6},
      hull_repair: {minStock: 16, maxStock: 24, basePrice: 2},
      missiles: {minStock: 8, maxStock: 14, basePrice: 3},
      torpedoes: {minStock: 2, maxStock: 5, basePrice: 8},
      cannonAmmo: {minStock: 6, maxStock: 12, basePrice: 3},
      droneParts: {minStock: 3, maxStock: 6, basePrice: 6},
      voidBombs: {minStock: 0, maxStock: 0, basePrice: 38},
    },
  },
  military_outpost: {
    id: 'military_outpost',
    name: 'Military Outpost',
    shortName: 'MILITARY OUTPOST',
    badgeColor: '#f97316',
    tagline:
      'Fortified patrol bastion stocking heavy ordnance, Void Bombs, drydock repairs, and veteran tactical officers.',
    hirePriceMult: 1.32,
    hiddenTraitChance: 0.0,
    startingLoyaltyRange: [68, 78],
    preferredSkills: ['security', 'piloting'],
    preferredSpecies: ['Terran', 'Kethri', 'Vaelor'],
    trainingCaps: {
      piloting: 5,
      mechanics: 3,
      science: 3,
      medical: 3,
      security: 5,
      diplomacy: 3,
    },
    negotiateDifficulty: 3,
    marketConfig: {
      supplies: {minStock: 10, maxStock: 16, basePrice: 4},
      fuel: {minStock: 10, maxStock: 18, basePrice: 3},
      probes: {minStock: 3, maxStock: 6, basePrice: 7},
      hull_repair: {minStock: 20, maxStock: 30, basePrice: 2},
      missiles: {minStock: 12, maxStock: 20, basePrice: 2},
      torpedoes: {minStock: 4, maxStock: 8, basePrice: 7},
      cannonAmmo: {minStock: 8, maxStock: 14, basePrice: 2},
      droneParts: {minStock: 3, maxStock: 6, basePrice: 6},
      voidBombs: {minStock: 1, maxStock: 3, basePrice: 36},
    },
  },
  research_station: {
    id: 'research_station',
    name: 'Research Station',
    shortName: 'RESEARCH STATION',
    badgeColor: '#22d3ee',
    tagline:
      'Deep-field telemetry spire with surplus Probes, Drone Parts, +50% Alien Artifact payouts, and Lv.5 Science/Med decks.',
    hirePriceMult: 1.2,
    hiddenTraitChance: 0.0,
    startingLoyaltyRange: [66, 76],
    preferredSkills: ['science', 'medical'],
    preferredSpecies: ['Vaelor', 'Solari', 'Orin-Synth'],
    trainingCaps: {
      piloting: 3,
      mechanics: 3,
      science: 5,
      medical: 5,
      security: 3,
      diplomacy: 3,
    },
    negotiateDifficulty: 2,
    marketConfig: {
      supplies: {minStock: 10, maxStock: 16, basePrice: 4},
      fuel: {minStock: 8, maxStock: 14, basePrice: 4},
      probes: {minStock: 6, maxStock: 10, basePrice: 5},
      hull_repair: {minStock: 12, maxStock: 18, basePrice: 2},
      missiles: {minStock: 4, maxStock: 8, basePrice: 4},
      torpedoes: {minStock: 0, maxStock: 0, basePrice: 9},
      cannonAmmo: {minStock: 4, maxStock: 8, basePrice: 3},
      droneParts: {minStock: 5, maxStock: 9, basePrice: 5},
      voidBombs: {minStock: 0, maxStock: 0, basePrice: 40},
    },
  },
  mining_colony: {
    id: 'mining_colony',
    name: 'Mining Colony',
    shortName: 'MINING COLONY',
    badgeColor: '#f59e0b',
    tagline:
      'Industrial asteroid refinery with cheap Deuterium Fuel, bulk Cannon Shells, heavy Hull Welding, and Lv.5 Engineering decks.',
    hirePriceMult: 0.92,
    hiddenTraitChance: 0.08,
    startingLoyaltyRange: [64, 74],
    preferredSkills: ['mechanics', 'piloting', 'security'],
    preferredSpecies: ['Kethri', 'Terran', 'Orin-Synth'],
    trainingCaps: {
      piloting: 4,
      mechanics: 5,
      science: 3,
      medical: 3,
      security: 4,
      diplomacy: 3,
    },
    negotiateDifficulty: 2,
    marketConfig: {
      supplies: {minStock: 10, maxStock: 16, basePrice: 3},
      fuel: {minStock: 16, maxStock: 26, basePrice: 2},
      probes: {minStock: 3, maxStock: 6, basePrice: 6},
      hull_repair: {minStock: 22, maxStock: 32, basePrice: 2},
      missiles: {minStock: 6, maxStock: 12, basePrice: 3},
      torpedoes: {minStock: 1, maxStock: 3, basePrice: 8},
      cannonAmmo: {minStock: 12, maxStock: 20, basePrice: 2},
      droneParts: {minStock: 5, maxStock: 9, basePrice: 5},
      voidBombs: {minStock: 0, maxStock: 0, basePrice: 38},
    },
  },
  frontier_haven: {
    id: 'frontier_haven',
    name: 'Frontier / Pirate Haven',
    shortName: 'FRONTIER HAVEN',
    badgeColor: '#f43f5e',
    tagline:
      'Bargain black-market anchorage with cheap rations, Void Bombs, and unvetted drifters — watch for low stock!',
    hirePriceMult: 0.65,
    hiddenTraitChance: 0.58,
    startingLoyaltyRange: [50, 60],
    preferredSkills: ['security', 'diplomacy', 'mechanics'],
    preferredSpecies: ['Terran', 'Kethri', 'Vaelor', 'Orin-Synth'],
    trainingCaps: {
      piloting: 3,
      mechanics: 3,
      science: 3,
      medical: 3,
      security: 4,
      diplomacy: 4,
    },
    negotiateDifficulty: 3,
    marketConfig: {
      supplies: {minStock: 8, maxStock: 14, basePrice: 3},
      fuel: {minStock: 8, maxStock: 14, basePrice: 3},
      probes: {minStock: 2, maxStock: 5, basePrice: 6},
      hull_repair: {minStock: 10, maxStock: 16, basePrice: 2},
      missiles: {minStock: 6, maxStock: 12, basePrice: 3},
      torpedoes: {minStock: 2, maxStock: 5, basePrice: 7},
      cannonAmmo: {minStock: 6, maxStock: 12, basePrice: 2},
      droneParts: {minStock: 2, maxStock: 5, basePrice: 6},
      voidBombs: {minStock: 1, maxStock: 2, basePrice: 34},
    },
  },
};

export const STATION_TYPE_LIST: StationTypeId[] = [
  'trade_hub',
  'military_outpost',
  'research_station',
  'mining_colony',
  'frontier_haven',
];

export function getStationTypeDef(type?: StationTypeId | null): StationTypeDef {
  if (type && STATION_TYPES[type]) return STATION_TYPES[type];
  return STATION_TYPES.trade_hub;
}

export function pickStationType(
  seed: string,
  sector: number,
  stationIndex: number,
): StationTypeId {
  const rng = createRng(`${seed}:sttype:s${sector}:i${stationIndex}`);
  // Ensure varied station types across the 3 stations in a sector
  const shuffled = rng.shuffle([...STATION_TYPE_LIST]);
  return shuffled[stationIndex % shuffled.length];
}

export function getStationTrainingCap(
  stationType: StationTypeId,
  skill: SkillKey,
): number {
  const def = getStationTypeDef(stationType);
  return Math.min(5, def.trainingCaps[skill] ?? 3);
}

export function getTrainingScrapCost(targetLevel: number): number {
  if (targetLevel <= 2) return 14;
  if (targetLevel === 3) return 22;
  if (targetLevel === 4) return 32;
  return 44;
}

export const STATION_SERVICE_PRICES = {
  medicalBasePerCrew: 8,
  medicalPerMissingHpRatio: 6,
  shoreLeaveScrap: 16,
  quirkTherapyScrap: 28,
};

