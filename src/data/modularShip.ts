import {
  CombatSubsystem,
  ShipSystems,
  SkillKey,
  SpeciesKey,
  StationKey,
} from '../../game/types';

// ============================================================================
// PILLAR 1: TESSERA-CLASS MODULAR CRUISER — 4 LINEAGES × 5 CATEGORIES (20 BPs)
// ============================================================================

export type ModularLineage = 'aegis' | 'tempest' | 'oracle' | 'havoc';

export type TesseraAssetKey =
  | 'ship_tessera_aegis'
  | 'ship_tessera_tempest'
  | 'ship_tessera_oracle'
  | 'ship_tessera_havoc';

export interface TesseraAssetMeta {
  lineage: ModularLineage;
  assetKey: TesseraAssetKey;
  spriteUrl: string;
  aspectRatio: number;
  baseFacing: 'right' | 'left';
}

export const TESSERA_LINEAGE_ASSETS: Record<ModularLineage, TesseraAssetMeta> = {
  aegis: {
    lineage: 'aegis',
    assetKey: 'ship_tessera_aegis',
    spriteUrl: 'assets/images/ship_tessera_aegis.png',
    aspectRatio: 891 / 618,
    baseFacing: 'right',
  },
  tempest: {
    lineage: 'tempest',
    assetKey: 'ship_tessera_tempest',
    spriteUrl: 'assets/images/ship_tessera_tempest.png',
    aspectRatio: 888 / 603,
    baseFacing: 'right',
  },
  oracle: {
    lineage: 'oracle',
    assetKey: 'ship_tessera_oracle',
    spriteUrl: 'assets/images/ship_tessera_oracle.png',
    aspectRatio: 888 / 485,
    baseFacing: 'right',
  },
  havoc: {
    lineage: 'havoc',
    assetKey: 'ship_tessera_havoc',
    spriteUrl: 'assets/images/ship_tessera_havoc.png',
    aspectRatio: 835 / 494,
    baseFacing: 'left',
  },
};

export const OLD_NAVY_SHIPYARD_ASSET_URL =
  'assets/images/old_navy_shipyard.png';

/**
 * Picks the visual hull lineage for a Tessera-class design:
 * if 3+ equipped parts share a lineage, use that lineage;
 * otherwise use the equipped Core lineage.
 */
export function getTesseraVisualLineage(
  design?: ModularShipDesign | null,
): ModularLineage {
  if (!design) return 'oracle';
  const counts: Record<ModularLineage, number> = {
    aegis: 0,
    tempest: 0,
    oracle: 0,
    havoc: 0,
  };
  counts[design.core] += 1;
  counts[design.engines] += 1;
  counts[design.electronics] += 1;
  counts[design.weapons] += 1;
  counts[design.specialization] += 1;

  for (const lin of LINEAGE_ORDER) {
    if (counts[lin] >= 3) return lin;
  }
  return design.core;
}

export function getTesseraAssetKey(
  design?: ModularShipDesign | null,
): TesseraAssetKey {
  return TESSERA_LINEAGE_ASSETS[getTesseraVisualLineage(design)].assetKey;
}

export function getTesseraAssetInfo(
  design?: ModularShipDesign | null,
): TesseraAssetMeta {
  return TESSERA_LINEAGE_ASSETS[getTesseraVisualLineage(design)];
}

export type ModularCategory =
  | 'core'
  | 'engines'
  | 'electronics'
  | 'weapons'
  | 'specialization';

export type BlueprintId = `${ModularLineage}_${ModularCategory}`;

export type BlueprintStatus = 'none' | 'partial' | 'owned';

export interface LineageMeta {
  id: ModularLineage;
  name: string;
  shortName: string;
  role: string;
  accentColor: string;
  secondaryColor: string;
  accentRgb: string;
  lore: string;
  synergy3Title: string;
  synergy3Summary: string;
  pureTitle: string;
  purePerkSummary: string;
}

export const MODULAR_LINEAGES: Record<ModularLineage, LineageMeta> = {
  aegis: {
    id: 'aegis',
    name: 'AEGIS Line',
    shortName: 'AEGIS',
    role: 'Defense & Bastion',
    accentColor: '#60a5fa',
    secondaryColor: '#94a3b8',
    accentRgb: '96, 165, 250',
    lore: 'Heavy armored bastion frames engineered by the Old Navy to weather gravimetric collapse and prolonged siege fire.',
    synergy3Title: 'Bastion Lattice (3+ Aegis)',
    synergy3Summary: '+10 Max Hull Integrity across all sectors.',
    pureTitle: 'Tessera Aegis Prime',
    purePerkSummary:
      'Pure Lineage: +10 Max Hull, +1 starting Shield layer, and +15% hull repair efficiency.',
  },
  tempest: {
    id: 'tempest',
    name: 'TEMPEST Line',
    shortName: 'TEMPEST',
    role: 'Speed & Evasion',
    accentColor: '#34d399',
    secondaryColor: '#6ee7b7',
    accentRgb: '52, 211, 153',
    lore: 'High-vector stealth interceptors designed to slip past blockades, stretch fuel reserves, and strike from phase cloak.',
    synergy3Title: 'Slipstream Frame (3+ Tempest)',
    synergy3Summary: '+10% Evasion and +2 Max Fuel Capacity.',
    pureTitle: 'Tessera Tempest Prime',
    purePerkSummary:
      'Pure Lineage: +10% Evasion, +2 Fuel Cap, and +10% passive hostile arrival avoidance (40% total).',
  },
  oracle: {
    id: 'oracle',
    name: 'ORACLE Line',
    shortName: 'ORACLE',
    role: 'Sensors & EWAR',
    accentColor: '#a78bfa',
    secondaryColor: '#c4b5fd',
    accentRgb: '167, 139, 250',
    lore: 'Deep-space telemetry and electronic-warfare platforms built to strip sensor fog, expose ghost echoes, and hijack hostile grids.',
    synergy3Title: 'Omniscience Bus (3+ Oracle)',
    synergy3Summary: '+1 Sensor Range and +15% Science & Hack checks.',
    pureTitle: 'Tessera Oracle Prime',
    purePerkSummary:
      'Pure Lineage: +1 Sensor Range, +15% Science/Hack checks, and +2 starting Lab Research Data per sector.',
  },
  havoc: {
    id: 'havoc',
    name: 'HAVOC Line',
    shortName: 'HAVOC',
    role: 'Offense & Firepower',
    accentColor: '#f43f5e',
    secondaryColor: '#fb7185',
    accentRgb: '244, 63, 94',
    lore: 'Over-reactored assault cruisers designed to shatter hostile formations with high-energy ordnance at punishing power draw.',
    synergy3Title: 'Overdrive Conduit (3+ Havoc)',
    synergy3Summary: '+20% Weapon Damage across all attacks.',
    pureTitle: 'Tessera Havoc Prime',
    purePerkSummary:
      'Pure Lineage: +20% Weapon Damage and Overload Barrage self-heat damage reduced from 2 to 1 Hull.',
  },
};

export const LINEAGE_ORDER: ModularLineage[] = [
  'aegis',
  'tempest',
  'oracle',
  'havoc',
];

export const CATEGORY_ORDER: ModularCategory[] = [
  'core',
  'engines',
  'electronics',
  'weapons',
  'specialization',
];

export const CATEGORY_META: Record<
  ModularCategory,
  {label: string; shortLabel: string; slotHint: string}
> = {
  core: {
    label: 'Core Chassis',
    shortLabel: 'CORE',
    slotHint: 'Defines Base Hull, Shields, Crew Cap & Power Output.',
  },
  engines: {
    label: 'Engines',
    shortLabel: 'ENG',
    slotHint: 'Defines Evasion, Fuel Cap, Efficiency & Hazard Resistance.',
  },
  electronics: {
    label: 'Electronics',
    shortLabel: 'ELC',
    slotHint: 'Defines Starting Sensors, EWAR, Stealth & Targeting.',
  },
  weapons: {
    label: 'Weapons',
    shortLabel: 'WPN',
    slotHint: 'Defines Primary Combat Weapon, Piercing & Ion Effects.',
  },
  specialization: {
    label: 'Specialization',
    shortLabel: 'SPEC',
    slotHint: 'Defines Unique Active Combat & Exploration Ability.',
  },
};

export interface ModularBlueprint {
  id: BlueprintId;
  lineage: ModularLineage;
  category: ModularCategory;
  name: string;
  shortName: string;
  /** Core provides powerOutput; all other slots consume powerCost. */
  powerOutput?: number;
  powerCost: number;
  summary: string;
  specLines: string[];
  lore: string;
  // Core stats
  hull?: number;
  shields?: number;
  crewCap?: number;
  upgradeSlotLimit?: number;
  // Engine stats
  evasion?: number;
  fuelCap?: number;
  fuelDelta?: number; // e.g. -1 for Tempest Engines
  hullHazardMult?: number;
  radTimeHazardMult?: number;
  emergencyJumpPerSector?: boolean;
  firstTurnBoostPct?: number;
  // Electronics stats
  startingSensors?: number;
  autoFilterGhosts?: boolean;
  revealHiddenLinks?: boolean;
  unlocksEwarHack?: boolean;
  stealthArrivalChance?: number;
  silentLogReading?: boolean;
  shieldRechargeStability?: number;
  combatAccuracyBonusPct?: number;
  // Weapons stats
  weaponName?: string;
  weaponSummary?: string;
  weaponRating?: number; // 1..100 for designer stat bar
  // Specialization stats
  abilityId?: string;
  abilityName?: string;
  abilityShortLabel?: string;
  abilityCooldown?: number;
  abilitySummary?: string;
}

export const MODULAR_BLUEPRINTS: Record<BlueprintId, ModularBlueprint> = {
  // ---- CORES (4) ----
  aegis_core: {
    id: 'aegis_core',
    lineage: 'aegis',
    category: 'core',
    name: 'Aegis Bastion Core',
    shortName: 'Aegis Core',
    powerOutput: 8,
    powerCost: 0,
    hull: 35,
    shields: 2,
    crewCap: 6,
    upgradeSlotLimit: 4,
    summary: 'Heavy armored frame (+15 Hull -> 35, 2 Shields, 6 Crew Cap, 8 Power).',
    specLines: [
      'Base Hull: 35  |  Shields: 2',
      'Crew Cap: 6  |  Power Output: 8',
      'Heavy armor limits reactor budget for power-hungry fittings.',
    ],
    lore: 'Triple-layered bulkhead spine salvaged from Old Navy blockade dreadnought trials.',
  },
  tempest_core: {
    id: 'tempest_core',
    lineage: 'tempest',
    category: 'core',
    name: 'Tempest Aero-Frame Core',
    shortName: 'Tempest Core',
    powerOutput: 10,
    powerCost: 0,
    hull: 20,
    shields: 1,
    crewCap: 4,
    upgradeSlotLimit: 4,
    summary: 'Lightweight nimble hull (20 Hull, 1 Shield, 4 Crew Cap, 10 Power).',
    specLines: [
      'Base Hull: 20  |  Shields: 1',
      'Crew Cap: 4  |  Power Output: 10',
      'Carbon-lattice frame favors speed and high-draw phase rigs.',
    ],
    lore: 'Featherweight interceptor hull built to disappear from sector-wide gravimetric sweeps.',
  },
  oracle_core: {
    id: 'oracle_core',
    lineage: 'oracle',
    category: 'core',
    name: 'Oracle Telemetry Core',
    shortName: 'Oracle Core',
    powerOutput: 11,
    powerCost: 0,
    hull: 24,
    shields: 2,
    crewCap: 5,
    upgradeSlotLimit: 4,
    summary: 'Signal-tuned cruiser core (24 Hull, 2 Shields, 5 Crew Cap, 11 Power).',
    specLines: [
      'Base Hull: 24  |  Shields: 2',
      'Crew Cap: 5  |  Power Output: 11',
      'Balanced power bus tailored for deep EWAR & sensor arrays.',
    ],
    lore: 'Equipped with zero-noise superconducting conduits to isolate faint wormhole harmonics.',
  },
  havoc_core: {
    id: 'havoc_core',
    lineage: 'havoc',
    category: 'core',
    name: 'Havoc High-Output Core',
    shortName: 'Havoc Core',
    powerOutput: 12,
    powerCost: 0,
    hull: 28,
    shields: 1,
    crewCap: 5,
    upgradeSlotLimit: 4,
    summary: 'High-output assault reactor (28 Hull, 1 Shield, 5 Crew Cap, 12 Power).',
    specLines: [
      'Base Hull: 28  |  Shields: 1',
      'Crew Cap: 5  |  Power Output: 12',
      'Highest power ceiling to mount heavy railguns & overdrive rigs.',
    ],
    lore: 'Dual-chamber fusion core designed to feed experimental rail arrays without brownouts.',
  },

  // ---- ENGINES (4) ----
  aegis_engines: {
    id: 'aegis_engines',
    lineage: 'aegis',
    category: 'engines',
    name: 'Aegis Inertial Drives',
    shortName: 'Aegis Engines',
    powerCost: 2,
    evasion: 5,
    fuelCap: 18,
    fuelDelta: 0,
    hullHazardMult: 0.5,
    radTimeHazardMult: 1.0,
    summary: '+5% Evasion, 18 Fuel Cap, -50% wormhole hull-stress/debris hazard dmg.',
    specLines: [
      'Power Cost: 2  |  Evasion: +5%',
      'Fuel Cap: 18  |  -50% Hull-Stress Hazard Dmg',
      'Braced thruster rings absorb gravimetric shear effortlessly.',
    ],
    lore: 'Built for breaching collapsing corridors where lighter vessels shear apart.',
  },
  tempest_engines: {
    id: 'tempest_engines',
    lineage: 'tempest',
    category: 'engines',
    name: 'Tempest Vector Thrusters',
    shortName: 'Tempest Engines',
    powerCost: 3,
    evasion: 25,
    fuelCap: 24,
    fuelDelta: -1,
    hullHazardMult: 1.0,
    radTimeHazardMult: 1.0,
    emergencyJumpPerSector: true,
    summary: '+25% Evasion, -1 Fuel/jump (min 1), 24 Fuel Cap, Emergency Jump (100% escape 1/sector).',
    specLines: [
      'Power Cost: 3  |  Evasion: +25%',
      'Fuel Cap: 24  |  -1 Fuel per jump (min 1)',
      'Emergency Jump: 100% combat escape once per sector.',
    ],
    lore: 'Micro-aperture plasma nozzles able to snap-fold out of a weapons lock instantaneously.',
  },
  oracle_engines: {
    id: 'oracle_engines',
    lineage: 'oracle',
    category: 'engines',
    name: 'Oracle Harmonic Drives',
    shortName: 'Oracle Engines',
    powerCost: 2,
    evasion: 15,
    fuelCap: 20,
    fuelDelta: 0,
    hullHazardMult: 1.0,
    radTimeHazardMult: 0.6,
    summary: '+15% Evasion, 20 Fuel Cap, -40% radiation & time-dilation hazard dmg.',
    specLines: [
      'Power Cost: 2  |  Evasion: +15%',
      'Fuel Cap: 20  |  -40% Radiation & Chrono Hazard',
      'Phase-buffered nacelles damp ionizing and temporal wakes.',
    ],
    lore: 'Tuned to ride wormhole harmonics cleanly without frying delicate sensor crew.',
  },
  havoc_engines: {
    id: 'havoc_engines',
    lineage: 'havoc',
    category: 'engines',
    name: 'Havoc Boost Thrusters',
    shortName: 'Havoc Engines',
    powerCost: 3,
    evasion: 10,
    fuelCap: 18,
    fuelDelta: 0,
    hullHazardMult: 1.0,
    radTimeHazardMult: 1.0,
    firstTurnBoostPct: 15,
    summary: '+10% Evasion, 18 Fuel Cap, Boost Thruster (+15% first-turn weapon hit & evade).',
    specLines: [
      'Power Cost: 3  |  Evasion: +10%',
      'Fuel Cap: 18  |  +15% Turn-1 Hit & Evade',
      'Afterburner surge delivers lethal opening combat initiative.',
    ],
    lore: 'Aggressive combat injectors favoring violent close-in engagement vectors.',
  },

  // ---- ELECTRONICS (4) ----
  aegis_electronics: {
    id: 'aegis_electronics',
    lineage: 'aegis',
    category: 'electronics',
    name: 'Aegis Telemetry Grid',
    shortName: 'Aegis Electronics',
    powerCost: 2,
    startingSensors: 2,
    shieldRechargeStability: 1,
    summary: 'Sensor Lv.2 & Shield-Hardening Telemetry (+1 shield recharge stability in combat).',
    specLines: [
      'Power Cost: 2  |  Starts Sensor Lv.2',
      'Shield-Hardening: Recharges +1 Shield every turn when Evading or every 2t even under interference.',
      'Blocks 1 turn of incoming Shield-disruptor strikes.',
    ],
    lore: 'Hardened defensive fire-control buses that refuse to buckle under EMP bursts.',
  },
  tempest_electronics: {
    id: 'tempest_electronics',
    lineage: 'tempest',
    category: 'electronics',
    name: 'Tempest Ghost Baffles',
    shortName: 'Tempest Electronics',
    powerCost: 2,
    startingSensors: 2,
    stealthArrivalChance: 0.3,
    silentLogReading: true,
    summary: 'Sensor Lv.2, Passive Stealth Arrival (30% hostile avoidance & 0% patrol Log Reading).',
    specLines: [
      'Power Cost: 2  |  Starts Sensor Lv.2',
      '30% chance to slip past hostile arrivals undetected.',
      'Silent Log Reading: 0% chance to trigger patrol ambushes.',
    ],
    lore: 'Passive thermal baffles soak sensor sweeps and silence gravimetric triangulation pings.',
  },
  oracle_electronics: {
    id: 'oracle_electronics',
    lineage: 'oracle',
    category: 'electronics',
    name: 'Oracle Deep-Scan Suite',
    shortName: 'Oracle Electronics',
    powerCost: 3,
    startingSensors: 3,
    autoFilterGhosts: true,
    revealHiddenLinks: true,
    unlocksEwarHack: true,
    summary: 'Starts Sensor Lv.3, auto-ignores Ghost Echoes, reveals hidden links & unlocks EWAR.',
    specLines: [
      'Power Cost: 3  |  Starts Sensor Lv.3 (Directional Arc)',
      'Auto-filters Ghost Echoes & reveals hidden links on anomalies/derelicts.',
      'Unlocks EWAR Jam/Hack targeting support in combat.',
    ],
    lore: 'Flagship reconnaissance suite capable of reading wormhole topology across half a sector.',
  },
  havoc_electronics: {
    id: 'havoc_electronics',
    lineage: 'havoc',
    category: 'electronics',
    name: 'Havoc Targeting Matrix',
    shortName: 'Havoc Electronics',
    powerCost: 2,
    startingSensors: 1,
    combatAccuracyBonusPct: 15,
    summary: 'Sensor Lv.1, Targeting Matrix (+15% combat accuracy & subsystem crit chance).',
    specLines: [
      'Power Cost: 2  |  Starts Sensor Lv.1',
      '+15% weapon hit/crit bonus (+25% crit chance for +3 bonus dmg & subsystem stun).',
      'Sacrifices scan range for lethal firing solutions.',
    ],
    lore: 'Predictive ballistic cogitator originally designed for orbital defense cruisers.',
  },

  // ---- WEAPONS (4) ----
  aegis_weapons: {
    id: 'aegis_weapons',
    lineage: 'aegis',
    category: 'weapons',
    name: 'Heavy Kinetic Battery',
    shortName: 'Aegis Weapons',
    powerCost: 2,
    weaponName: 'Heavy Kinetic Battery',
    weaponSummary: 'Reliable 6–8 dmg kinetic salvo, unlimited ammo, steady shield pressure.',
    weaponRating: 64,
    summary: 'Balanced 6–8 dmg kinetic battery, reliable, unlimited ammo.',
    specLines: [
      'Power Cost: 2  |  Damage: 6–8 per volley',
      'Unlimited ammo  |  Reliable vs Electronic & Organic',
      'Sturdy twin mass-drivers that never jam or run dry.',
    ],
    lore: 'Workhorse Old Navy naval batteries valued for absolute reliability in deep drift.',
  },
  tempest_weapons: {
    id: 'tempest_weapons',
    lineage: 'tempest',
    category: 'weapons',
    name: 'Twin Pulse Blasters',
    shortName: 'Tempest Weapons',
    powerCost: 2,
    weaponName: 'Twin Pulse Blasters',
    weaponSummary: '2× 3–4 rapid hits; +50% bonus damage when Cloaked or after Evading.',
    weaponRating: 68,
    summary: '2× 3–4 rapid hits, bonus damage when cloaked or evading.',
    specLines: [
      'Power Cost: 2  |  Damage: 2× 3–4 rapid bursts',
      'Ambush Surge: +50% dmg from Phase Cloak or post-Evade.',
      'Rapid dual pulses strip shields and punish exposed hulls.',
    ],
    lore: 'High-cycle plasma repeaters tuned for hit-and-fade vector intercepts.',
  },
  oracle_weapons: {
    id: 'oracle_weapons',
    lineage: 'oracle',
    category: 'weapons',
    name: 'Dual Ion Disruptor + Backup Laser',
    shortName: 'Oracle Weapons',
    powerCost: 3,
    weaponName: 'Dual Ion Disruptor + Laser',
    weaponSummary: 'Drains 2 shields & disables chosen system for 2t; toggle Backup Laser (4–5 dmg vs Organic).',
    weaponRating: 66,
    summary: 'Drains 2 shields & disables systems 2 turns + Light Backup Laser vs organic.',
    specLines: [
      'Power Cost: 3  |  Ion Mode: -2 Shields & 2t System Lock',
      'Backup Laser Mode: 4–5 dmg vs Organic & Hulls.',
      'Complete tactical control over electronic threats.',
    ],
    lore: 'Synchronized arc emitters paired with a crisp surgical laser for non-electronic foes.',
  },
  havoc_weapons: {
    id: 'havoc_weapons',
    lineage: 'havoc',
    category: 'weapons',
    name: 'Dual Heavy Rail Cannons',
    shortName: 'Havoc Weapons',
    powerCost: 4,
    weaponName: 'Dual Heavy Rail Cannons',
    weaponSummary: 'High 10–13 armor-piercing dmg, pierces 1 shield, disables chosen enemy system 1t.',
    weaponRating: 95,
    summary: 'High 10–13 armor-piercing dmg, pierces 1 shield, targets enemy systems.',
    specLines: [
      'Power Cost: 4  |  Damage: 10–13 Armor-Piercing',
      'Pierces 1 Shield  |  Targets enemy WPN/SHD/ENG (1t disable)',
      'Devastating firepower demanding serious reactor capacity.',
    ],
    lore: 'Twin spine-braced hypervelocity rails stripped from Old Navy strike cruisers.',
  },

  // ---- SPECIALIZATIONS (4) ----
  aegis_specialization: {
    id: 'aegis_specialization',
    lineage: 'aegis',
    category: 'specialization',
    name: 'Fortress Protocol',
    shortName: 'Fortress Protocol',
    powerCost: 2,
    abilityId: 'fortress_protocol',
    abilityName: 'Fortress Protocol',
    abilityShortLabel: 'FORTRESS',
    abilityCooldown: 5,
    abilitySummary: 'Take 75% less incoming combat damage for 2 turns & reinforce deflectors.',
    summary: 'Active (CD 5): Take 75% less damage for 2 turns.',
    specLines: [
      'Power Cost: 2  |  Cooldown: 5 turns',
      'Combat Active: -75% incoming hull damage for 2 turns.',
      'Lets a cruiser weather multi-ship heavy volleys unscathed.',
    ],
    lore: 'Shunts bulkhead field emitters into an impenetrable reactive cocoon.',
  },
  tempest_specialization: {
    id: 'tempest_specialization',
    lineage: 'tempest',
    category: 'specialization',
    name: 'Phase Cloak',
    shortName: 'Phase Cloak',
    powerCost: 3,
    abilityId: 'phase_cloak',
    abilityName: 'Phase Cloak',
    abilityShortLabel: 'PHASE CLOAK',
    abilityCooldown: 5,
    abilitySummary: '2-turn combat cloak (attacks miss, 100% retreat or 2x Sneak Attack) + transit cloak on map.',
    summary: 'Active (CD 5): 2t combat cloak + cloak while jumping to bypass risky arrival events!',
    specLines: [
      'Power Cost: 3  |  Cooldown: 5 turns',
      'Combat: 2 turns invisible (miss/free retreat/Sneak Attack).',
      'Map Perk: Toggle Transit Cloak before jumping to bypass risky arrival events.',
    ],
    lore: 'Experimental field bends light and gravimetric emissions even across wormhole apertures.',
  },
  oracle_specialization: {
    id: 'oracle_specialization',
    lineage: 'oracle',
    category: 'specialization',
    name: 'Network Intrusion',
    shortName: 'Network Intrusion',
    powerCost: 3,
    abilityId: 'network_intrusion',
    abilityName: 'Network Intrusion',
    abilityShortLabel: 'NET INTRUSION',
    abilityCooldown: 4,
    abilitySummary: 'Hack 2 enemy systems at once in combat, OR 1/sector map pulse to reveal exact Exit!',
    summary: 'Active (CD 4): Hack 2 enemy systems in combat, OR 1/sector reveal exact sector exit.',
    specLines: [
      'Power Cost: 3  |  Cooldown: 4 turns',
      'Combat: Disable 2 enemy subsystems simultaneously + strip 1 Shield.',
      'Star Chart (1/sector): Pulse network to reveal exact Sector Exit location!',
    ],
    lore: 'Old Navy command-override suite capable of hijacking sector-wide beacon relays.',
  },
  havoc_specialization: {
    id: 'havoc_specialization',
    lineage: 'havoc',
    category: 'specialization',
    name: 'Overload Barrage',
    shortName: 'Overload Barrage',
    powerCost: 3,
    abilityId: 'overload_barrage',
    abilityName: 'Overload Barrage',
    abilityShortLabel: 'OVERLOAD',
    abilityCooldown: 5,
    abilitySummary: 'Fire equipped weapons TWICE in one turn, taking 2 self-hull heat dmg (1 on Havoc Prime).',
    summary: 'Active (CD 5): Fire equipped weapons twice in one turn (2 self-hull heat dmg).',
    specLines: [
      'Power Cost: 3  |  Cooldown: 5 turns',
      'Combat: Fires primary weapon twice immediately in a single turn.',
      'Heat Risk: Inflicts 2 self-hull damage (1 on Pure Havoc Prime).',
    ],
    lore: 'Bypasses thermal governors to dump double capacitor loads straight down the barrels.',
  },
};

export const ALL_BLUEPRINT_IDS: BlueprintId[] = LINEAGE_ORDER.flatMap((lin) =>
  CATEGORY_ORDER.map((cat) => `${lin}_${cat}` as BlueprintId),
);

export type BlueprintCollection = Record<BlueprintId, BlueprintStatus>;

export function createEmptyBlueprintCollection(): BlueprintCollection {
  const out = {} as BlueprintCollection;
  for (const id of ALL_BLUEPRINT_IDS) {
    out[id] = 'none';
  }
  return out;
}

export function createFullBlueprintCollection(): BlueprintCollection {
  const out = {} as BlueprintCollection;
  for (const id of ALL_BLUEPRINT_IDS) {
    out[id] = 'owned';
  }
  return out;
}

export function countOwnedBlueprints(collection: BlueprintCollection): number {
  return ALL_BLUEPRINT_IDS.filter((id) => collection[id] === 'owned').length;
}

export function countPartialBlueprints(collection: BlueprintCollection): number {
  return ALL_BLUEPRINT_IDS.filter((id) => collection[id] === 'partial').length;
}

export function getOwnedBlueprintsByCategory(
  collection: BlueprintCollection,
  category: ModularCategory,
): ModularBlueprint[] {
  return LINEAGE_ORDER.map((lin) => `${lin}_${category}` as BlueprintId)
    .filter((id) => collection[id] === 'owned')
    .map((id) => MODULAR_BLUEPRINTS[id]);
}

/**
 * Unlocks the hidden TESSERA-class Modular Cruiser once the player owns at least
 * 1 blueprint in ALL 5 subsystem categories!
 */
export function isTesseraUnlocked(collection: BlueprintCollection): boolean {
  return CATEGORY_ORDER.every(
    (cat) => getOwnedBlueprintsByCategory(collection, cat).length >= 1,
  );
}

/**
 * Grants a full unowned blueprint (prioritizing categories with 0 owned blueprints,
 * then partial blueprints) OR a damaged fragment (auto-combining 2 fragments into
 * a complete blueprint cleanly!).
 */
export function awardBlueprintOrFragment(
  collection: BlueprintCollection,
  kind: 'full' | 'fragment',
  rngFloat: () => number,
): {
  next: BlueprintCollection;
  blueprint: ModularBlueprint | null;
  completedFromFragment: boolean;
  wasDuplicateScrapFallback: boolean;
  newlyUnlockedTessera: boolean;
} {
  const wasUnlocked = isTesseraUnlocked(collection);
  const next: BlueprintCollection = {...collection};

  const missingCategories = CATEGORY_ORDER.filter(
    (cat) => getOwnedBlueprintsByCategory(next, cat).length === 0,
  );

  const pickFromPool = (pool: BlueprintId[]): BlueprintId | null => {
    if (pool.length === 0) return null;
    const idx = Math.floor(rngFloat() * pool.length);
    return pool[Math.max(0, Math.min(pool.length - 1, idx))];
  };

  if (kind === 'full') {
    // Prioritize missing categories first, then partial fragments, then any unowned
    const catPool = missingCategories.flatMap((cat) =>
      LINEAGE_ORDER.map((lin) => `${lin}_${cat}` as BlueprintId).filter(
        (id) => next[id] !== 'owned',
      ),
    );
    const partialPool = ALL_BLUEPRINT_IDS.filter((id) => next[id] === 'partial');
    const unownedPool = ALL_BLUEPRINT_IDS.filter((id) => next[id] !== 'owned');

    const chosenId =
      pickFromPool(catPool) ??
      pickFromPool(partialPool) ??
      pickFromPool(unownedPool);

    if (!chosenId) {
      return {
        next,
        blueprint: null,
        completedFromFragment: false,
        wasDuplicateScrapFallback: true,
        newlyUnlockedTessera: false,
      };
    }

    next[chosenId] = 'owned';
    return {
      next,
      blueprint: MODULAR_BLUEPRINTS[chosenId],
      completedFromFragment: false,
      wasDuplicateScrapFallback: false,
      newlyUnlockedTessera: !wasUnlocked && isTesseraUnlocked(next),
    };
  }

  // Damaged Fragment: if any blueprint is already 'partial', combine 2 fragments into a complete blueprint!
  const existingPartial = ALL_BLUEPRINT_IDS.filter((id) => next[id] === 'partial');
  if (existingPartial.length > 0) {
    const targetId = pickFromPool(existingPartial)!;
    next[targetId] = 'owned';
    return {
      next,
      blueprint: MODULAR_BLUEPRINTS[targetId],
      completedFromFragment: true,
      wasDuplicateScrapFallback: false,
      newlyUnlockedTessera: !wasUnlocked && isTesseraUnlocked(next),
    };
  }

  // Otherwise mark a missing blueprint as 'partial' (1/2 FRAGMENT), prioritizing missing categories
  const catNonePool = missingCategories.flatMap((cat) =>
    LINEAGE_ORDER.map((lin) => `${lin}_${cat}` as BlueprintId).filter(
      (id) => next[id] === 'none',
    ),
  );
  const nonePool = ALL_BLUEPRINT_IDS.filter((id) => next[id] === 'none');
  const chosenId = pickFromPool(catNonePool) ?? pickFromPool(nonePool);

  if (!chosenId) {
    return {
      next,
      blueprint: null,
      completedFromFragment: false,
      wasDuplicateScrapFallback: true,
      newlyUnlockedTessera: false,
    };
  }

  next[chosenId] = 'partial';
  return {
    next,
    blueprint: MODULAR_BLUEPRINTS[chosenId],
    completedFromFragment: false,
    wasDuplicateScrapFallback: false,
    newlyUnlockedTessera: false,
  };
}

// ============================================================================
// CUSTOM TESSERA DESIGN & DERIVED STATS / POWER BUDGET / SYNERGY CALCULATOR
// ============================================================================

export interface ModularShipDesign {
  id: string;
  name: string;
  core: ModularLineage;
  engines: ModularLineage;
  electronics: ModularLineage;
  weapons: ModularLineage;
  specialization: ModularLineage;
}

export interface ComputedModularStats {
  coreBp: ModularBlueprint;
  enginesBp: ModularBlueprint;
  electronicsBp: ModularBlueprint;
  weaponsBp: ModularBlueprint;
  specBp: ModularBlueprint;
  powerOutput: number;
  powerUsed: number;
  isPowerValid: boolean;
  hull: number;
  shields: number;
  evasion: number;
  fuelCapacity: number;
  fuelDelta: number;
  crewCapacity: number;
  startingSensors: number;
  sensorRangeBonus: number;
  firepowerRating: number;
  weaponDamageMult: number;
  scienceHackBonusPct: number;
  hullHazardMult: number;
  radTimeHazardMult: number;
  stealthAvoidChance: number;
  silentLogReading: boolean;
  autoFilterGhosts: boolean;
  revealHiddenLinks: boolean;
  unlocksEwarHack: boolean;
  emergencyJumpPerSector: boolean;
  firstTurnBoostPct: number;
  combatAccuracyBonusPct: number;
  shieldRechargeStability: number;
  lineageCounts: Record<ModularLineage, number>;
  dominantLineage: ModularLineage;
  synergyLineage: ModularLineage | null;
  pureLineage: ModularLineage | null;
  classTitle: string;
  synergyText: string | null;
  purePerkText: string | null;
  accentColor: string;
  secondaryColor: string;
  accentRgb: string;
  startingSystems: ShipSystems;
}

export function computeModularDesignStats(
  design: ModularShipDesign,
): ComputedModularStats {
  const coreBp = MODULAR_BLUEPRINTS[`${design.core}_core`];
  const enginesBp = MODULAR_BLUEPRINTS[`${design.engines}_engines`];
  const electronicsBp = MODULAR_BLUEPRINTS[`${design.electronics}_electronics`];
  const weaponsBp = MODULAR_BLUEPRINTS[`${design.weapons}_weapons`];
  const specBp = MODULAR_BLUEPRINTS[`${design.specialization}_specialization`];

  const powerOutput = coreBp.powerOutput ?? 10;
  const powerUsed =
    enginesBp.powerCost +
    electronicsBp.powerCost +
    weaponsBp.powerCost +
    specBp.powerCost;
  const isPowerValid = powerUsed <= powerOutput;

  const lineageCounts: Record<ModularLineage, number> = {
    aegis: 0,
    tempest: 0,
    oracle: 0,
    havoc: 0,
  };
  lineageCounts[design.core] += 1;
  lineageCounts[design.engines] += 1;
  lineageCounts[design.electronics] += 1;
  lineageCounts[design.weapons] += 1;
  lineageCounts[design.specialization] += 1;

  let synergyLineage: ModularLineage | null = null;
  let pureLineage: ModularLineage | null = null;
  let dominantLineage: ModularLineage = design.core;
  let maxCount = 0;

  for (const lin of LINEAGE_ORDER) {
    const cnt = lineageCounts[lin];
    if (cnt > maxCount) {
      maxCount = cnt;
      dominantLineage = lin;
    }
    if (cnt >= 3) synergyLineage = lin;
    if (cnt === 5) pureLineage = lin;
  }

  let hull = coreBp.hull ?? 24;
  let shields = coreBp.shields ?? 1;
  let evasion = enginesBp.evasion ?? 10;
  let fuelCapacity = enginesBp.fuelCap ?? 20;
  const fuelDelta = enginesBp.fuelDelta ?? 0;
  const crewCapacity = coreBp.crewCap ?? 5;
  const startingSensors = electronicsBp.startingSensors ?? 1;
  let sensorRangeBonus = 0;
  let weaponDamageMult = 1.0;
  let scienceHackBonusPct = 0;
  let stealthAvoidChance = electronicsBp.stealthArrivalChance ?? 0;

  // Apply 3+ Lineage Synergy
  if (synergyLineage === 'aegis') {
    hull += 10;
  } else if (synergyLineage === 'tempest') {
    evasion += 10;
    fuelCapacity += 2;
  } else if (synergyLineage === 'oracle') {
    sensorRangeBonus += 1;
    scienceHackBonusPct += 15;
  } else if (synergyLineage === 'havoc') {
    weaponDamageMult += 0.2;
  }

  // Apply Pure Lineage (5/5) bonus
  if (pureLineage === 'aegis') {
    shields += 1;
  } else if (pureLineage === 'tempest') {
    stealthAvoidChance = Math.min(0.45, stealthAvoidChance + 0.1);
  }

  const domMeta = MODULAR_LINEAGES[dominantLineage];
  const classTitle = pureLineage
    ? MODULAR_LINEAGES[pureLineage].pureTitle
    : 'TESSERA-class Modular Cruiser';
  const synergyText = synergyLineage
    ? `${MODULAR_LINEAGES[synergyLineage].synergy3Title}: ${MODULAR_LINEAGES[synergyLineage].synergy3Summary}`
    : null;
  const purePerkText = pureLineage
    ? MODULAR_LINEAGES[pureLineage].purePerkSummary
    : null;

  const firepowerRating = Math.min(
    100,
    Math.round((weaponsBp.weaponRating ?? 65) * weaponDamageMult),
  );

  const startingSystems: ShipSystems = {
    sensors: startingSensors,
    propulsion: design.engines === 'tempest' ? 2 : 1,
    shields: Math.min(4, shields),
    lab: design.electronics === 'oracle' || design.core === 'oracle' ? 2 : 1,
    quarters: 1,
  };

  return {
    coreBp,
    enginesBp,
    electronicsBp,
    weaponsBp,
    specBp,
    powerOutput,
    powerUsed,
    isPowerValid,
    hull,
    shields,
    evasion,
    fuelCapacity,
    fuelDelta,
    crewCapacity,
    startingSensors,
    sensorRangeBonus,
    firepowerRating,
    weaponDamageMult,
    scienceHackBonusPct,
    hullHazardMult: enginesBp.hullHazardMult ?? 1.0,
    radTimeHazardMult: enginesBp.radTimeHazardMult ?? 1.0,
    stealthAvoidChance,
    silentLogReading: Boolean(electronicsBp.silentLogReading),
    autoFilterGhosts: Boolean(electronicsBp.autoFilterGhosts),
    revealHiddenLinks: Boolean(electronicsBp.revealHiddenLinks),
    unlocksEwarHack: Boolean(electronicsBp.unlocksEwarHack),
    emergencyJumpPerSector: Boolean(enginesBp.emergencyJumpPerSector),
    firstTurnBoostPct: enginesBp.firstTurnBoostPct ?? 0,
    combatAccuracyBonusPct: electronicsBp.combatAccuracyBonusPct ?? 0,
    shieldRechargeStability: electronicsBp.shieldRechargeStability ?? 0,
    lineageCounts,
    dominantLineage,
    synergyLineage,
    pureLineage,
    classTitle,
    synergyText,
    purePerkText,
    accentColor: domMeta.accentColor,
    secondaryColor: domMeta.secondaryColor,
    accentRgb: domMeta.accentRgb,
    startingSystems,
  };
}

/**
 * Picks a valid default Tessera design from the player's currently owned blueprints,
 * preferring power-valid combinations automatically.
 */
export function createDefaultTesseraDesign(
  collection: BlueprintCollection,
  id = 'tessera_slot_1',
  name = 'Tessera-01',
): ModularShipDesign {
  const ownedCores = getOwnedBlueprintsByCategory(collection, 'core');
  const ownedEngines = getOwnedBlueprintsByCategory(collection, 'engines');
  const ownedElec = getOwnedBlueprintsByCategory(collection, 'electronics');
  const ownedWpns = getOwnedBlueprintsByCategory(collection, 'weapons');
  const ownedSpec = getOwnedBlueprintsByCategory(collection, 'specialization');

  const cores = ownedCores.length > 0 ? ownedCores : [MODULAR_BLUEPRINTS.oracle_core];
  const engines = ownedEngines.length > 0 ? ownedEngines : [MODULAR_BLUEPRINTS.oracle_engines];
  const elecs = ownedElec.length > 0 ? ownedElec : [MODULAR_BLUEPRINTS.oracle_electronics];
  const wpns = ownedWpns.length > 0 ? ownedWpns : [MODULAR_BLUEPRINTS.aegis_weapons];
  const specs = ownedSpec.length > 0 ? ownedSpec : [MODULAR_BLUEPRINTS.aegis_specialization];

  // Try to find a power-valid combination
  for (const c of [...cores].sort((a, b) => (b.powerOutput ?? 0) - (a.powerOutput ?? 0))) {
    for (const e of [...engines].sort((a, b) => a.powerCost - b.powerCost)) {
      for (const el of [...elecs].sort((a, b) => a.powerCost - b.powerCost)) {
        for (const w of [...wpns].sort((a, b) => a.powerCost - b.powerCost)) {
          for (const sp of [...specs].sort((a, b) => a.powerCost - b.powerCost)) {
            const cand: ModularShipDesign = {
              id,
              name,
              core: c.lineage,
              engines: e.lineage,
              electronics: el.lineage,
              weapons: w.lineage,
              specialization: sp.lineage,
            };
            if (computeModularDesignStats(cand).isPowerValid) {
              return cand;
            }
          }
        }
      }
    }
  }

  return {
    id,
    name,
    core: cores[0].lineage,
    engines: engines[0].lineage,
    electronics: elecs[0].lineage,
    weapons: wpns[0].lineage,
    specialization: specs[0].lineage,
  };
}

export function getTesseraCrewArchetypes(design: ModularShipDesign): Array<{
  species: SpeciesKey;
  station: StationKey;
  focusSkill: SkillKey;
  secondarySkill?: SkillKey;
  minSkills?: Partial<Record<SkillKey, number>>;
}> {
  const stats = computeModularDesignStats(design);
  const baseCount = Math.max(3, Math.min(5, stats.crewCapacity - 1));
  const pool: Array<{
    species: SpeciesKey;
    station: StationKey;
    focusSkill: SkillKey;
    secondarySkill?: SkillKey;
    minSkills?: Partial<Record<SkillKey, number>>;
  }> = [
    {
      species: design.engines === 'tempest' ? 'Vaelor' : 'Terran',
      station: 'helm',
      focusSkill: 'piloting',
      minSkills: {piloting: design.engines === 'tempest' ? 4 : 3},
    },
    {
      species: 'Kethri',
      station: 'propulsion',
      focusSkill: 'mechanics',
      minSkills: {mechanics: design.core === 'havoc' ? 4 : 3},
    },
    {
      species: design.electronics === 'oracle' ? 'Orin-Synth' : 'Vaelor',
      station: 'sensors',
      focusSkill: 'science',
      minSkills: {science: design.electronics === 'oracle' ? 4 : 3},
    },
    {
      species: 'Solari',
      station: 'medbay',
      focusSkill: 'medical',
      secondarySkill: 'diplomacy',
    },
    {
      species: 'Terran',
      station: 'lab',
      focusSkill: 'security',
      secondarySkill: 'science',
    },
  ];
  return pool.slice(0, baseCount);
}

// ============================================================================
// OLD NAVY SHIPYARD MULTI-STEP EVENT CHAIN HAZARDS
// ============================================================================

export type ShipyardHazardId =
  | 'automated_defenses'
  | 'radiation_leak'
  | 'unstable_reactor'
  | 'scavenger_crew'
  | 'rogue_ai';

export interface ShipyardHazardDef {
  id: ShipyardHazardId;
  title: string;
  description: string;
  primarySkill: SkillKey;
  secondarySkill: SkillKey;
  difficulty: number;
  specterBonus: boolean;
  failCombat: boolean;
}

export const SHIPYARD_HAZARDS: ShipyardHazardDef[] = [
  {
    id: 'automated_defenses',
    title: 'Automated Drydock Turrets',
    description:
      'Ancient Old Navy point-defense turrets swivel awake along the gantry rails, painting your docking collar with amber lock beams.',
    primarySkill: 'mechanics',
    secondarySkill: 'security',
    difficulty: 3,
    specterBonus: true,
    failCombat: true,
  },
  {
    id: 'radiation_leak',
    title: 'Fractured Isotope Cooling Loop',
    description:
      'Cherenkov sparks ripple through the archive corridor from a split Old Navy coolant pipe, bathing the blueprint vault in hard gamma static.',
    primarySkill: 'science',
    secondarySkill: 'medical',
    difficulty: 2,
    specterBonus: false,
    failCombat: false,
  },
  {
    id: 'unstable_reactor',
    title: 'Unstable Drydock Core',
    description:
      'The shipyard’s auxiliary fusion drum pulses erratically—one stray surge could fuse the magnetic blueprint vault shut forever.',
    primarySkill: 'mechanics',
    secondarySkill: 'science',
    difficulty: 3,
    specterBonus: false,
    failCombat: false,
  },
  {
    id: 'scavenger_crew',
    title: 'Rival Salvage Boarders',
    description:
      'A pair of masked Rift Corsair cutters are already torching through the drydock’s outer bulkheads, racing you to the experimental schematic vault.',
    primarySkill: 'diplomacy',
    secondarySkill: 'security',
    difficulty: 3,
    specterBonus: false,
    failCombat: true,
  },
  {
    id: 'rogue_ai',
    title: 'Rogue Old Navy Dockmaster AI',
    description:
      '“UNAUTHORISED HULL REGISTRY.” A fragmented Old Navy dockmaster intelligence seals the airlocks and routes defensive power to sentinel bays.',
    primarySkill: 'science',
    secondarySkill: 'mechanics',
    difficulty: 3,
    specterBonus: true,
    failCombat: true,
  },
];

export function getRefitScrapCost(category: ModularCategory): number {
  if (category === 'core') return 35;
  if (category === 'weapons' || category === 'specialization') return 30;
  return 25;
}

export function getTesseraTargetableSubsystems(
  design: ModularShipDesign,
): boolean {
  return design.weapons === 'oracle' || design.weapons === 'havoc';
}

export function describeSubsystemTargets(sub: CombatSubsystem): string {
  if (sub === 'weapons') return 'WPN';
  if (sub === 'shields') return 'SHD';
  return 'ENG';
}
