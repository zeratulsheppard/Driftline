import {getConfig} from '../../constants';
import {
  CrewTrait,
  ShipDifficulty,
  ShipId,
  ShipSystems,
  SkillKey,
  SpeciesKey,
  StationKey,
} from '../../game/types';
import {
  computeModularDesignStats,
  getTesseraAssetInfo,
  getTesseraCrewArchetypes,
  MODULAR_LINEAGES,
  ModularShipDesign,
  OLD_NAVY_SHIPYARD_ASSET_URL,
  TESSERA_LINEAGE_ASSETS,
  TesseraAssetKey,
} from './modularShip';

export interface ShipAbilityDef {
  id: string;
  name: string;
  cooldown: number;
  shortLabel: string;
  summary: string;
}

export interface ShipCrewArchetype {
  species: SpeciesKey;
  station: StationKey;
  focusSkill: SkillKey;
  secondarySkill?: SkillKey;
  minSkills?: Partial<Record<SkillKey, number>>;
  maxSkillCap?: number;
  maxHpOverride?: number;
  trait?: CrewTrait;
}

export interface ShipModifiers {
  /** Vanguard: can fire 1 missile as a long-range sensor probe (+1 extra hop reveal) */
  sensorHeadMissiles: boolean;
  /** Vanguard: >= 5 hull dmg while holding missiles -> 35% ammo cook-off (+3 hull dmg, -1..2 missiles) */
  volatileMagazine: boolean;
  /** Lancer / Oracle synergy: permanent +1 Sensor scan range on the star chart */
  sensorRangeBonus: number;
  /** Lancer: 40% overheat risk when engineering crew < 70% HP */
  reactorOverheatRisk: boolean;
  /** Bulwark / Aegis Engines: 50% less hull damage from wormhole hazards */
  hullHazardDamageMult: number;
  /** Tempest Engines: -1 Fuel cost (min 1) */
  extraFuelPerJump: number;
  /** Bulwark: base chance at Engines Lv.1 for Heavy Hull Strain (+1 extra fuel per jump; -5%/lv, min 10%) */
  heavyHullStrainBaseChance: number;
  /** Bulwark: -20% Retreat chance penalty */
  retreatChancePenaltyPct: number;
  /** Wraith / Tempest Electronics: chance to slip past hostile encounters on arrival */
  stealthAvoidChance: number;
  /** Wraith / Tempest Specialization: adds safe [CLOAK] Observe & Slip Away bypass on hazardous events */
  silentApproachEvents: boolean;
  /** Specter / Oracle Electronics: auto-reveals hidden/distant wormholes on derelicts & anomalies */
  signalDecryption: boolean;
  /** Specter: 2x damage & stress; Oracle Engines: 0.6x radiation & time-dilation hazards */
  radiationHazardMult: number;
}

export interface ShipBlueprint {
  id: ShipId;
  className: string;
  shipName: string;
  name: string;
  shortName: string;
  role: string;
  difficulty: ShipDifficulty;
  tagline: string;
  assetKey:
    | 'ship_vanguard'
    | 'ship_lancer'
    | 'ship_ironclad'
    | 'ship_wraithline'
    | 'ship_specter'
    | 'ship_nightshade'
    | 'ship_shardwing'
    | 'ship_halcyon'
    | TesseraAssetKey;
  spriteUrl: string;
  aspectRatio: number;
  /** Native sprite nose direction so canvas rotation & combat facing stay accurate */
  baseFacing: 'right' | 'left';
  accentColor: string;
  secondaryColor: string;
  accentRgb: string;
  stats: {
    hull: number;
    shields: number;
    evasion: number;
    fuelCapacity: number;
    baseCrewCapacity: number;
    cargoCapacity?: number;
  };
  startingOrdnance: {
    missiles: number;
    maxMissiles: number;
    torpedoes?: number;
    maxTorpedoes?: number;
    voidBombs?: number;
    maxVoidBombs?: number;
    cannonAmmo: number;
    maxCannonAmmo: number;
    droneParts?: number;
    maxDroneParts?: number;
    probesDelta: number;
    scrapDelta: number;
    suppliesDelta: number;
  };
  startingSystems: ShipSystems;
  weaponName: string;
  weaponSummary: string;
  abilities: ShipAbilityDef[];
  explorationPerkName: string;
  explorationPerkSummary: string;
  weaknessName: string;
  weaknessSummary: string;
  crewSummary: string;
  crewArchetypes: ShipCrewArchetype[];
  modifiers: ShipModifiers;
}

const DEFAULT_MODIFIERS: ShipModifiers = {
  sensorHeadMissiles: false,
  volatileMagazine: false,
  sensorRangeBonus: 0,
  reactorOverheatRisk: false,
  hullHazardDamageMult: 1.0,
  extraFuelPerJump: 0,
  heavyHullStrainBaseChance: 0,
  retreatChancePenaltyPct: 0,
  stealthAvoidChance: 0,
  silentApproachEvents: false,
  signalDecryption: false,
  radiationHazardMult: 1.0,
};

const DEFAULT_TESSERA_DESIGN: ModularShipDesign = {
  id: 'tessera_default',
  name: 'Tessera-01',
  core: 'oracle',
  engines: 'oracle',
  electronics: 'oracle',
  weapons: 'aegis',
  specialization: 'aegis',
};

export function buildTesseraShipBlueprint(
  designInput?: ModularShipDesign | null,
): ShipBlueprint {
  const design = designInput ?? DEFAULT_TESSERA_DESIGN;
  const calc = computeModularDesignStats(design);
  const customName = design.name?.trim() || 'Tessera-01';
  const domMeta = MODULAR_LINEAGES[calc.dominantLineage];

  const abilities: ShipAbilityDef[] = [
    {
      id: calc.specBp.abilityId ?? 'fortress_protocol',
      name: calc.specBp.abilityName ?? 'Fortress Protocol',
      cooldown: calc.specBp.abilityCooldown ?? 5,
      shortLabel: calc.specBp.abilityShortLabel ?? 'SPECIAL',
      summary: calc.specBp.abilitySummary ?? calc.specBp.summary,
    },
  ];
  if (calc.unlocksEwarHack && design.specialization !== 'oracle') {
    abilities.push({
      id: 'jam',
      name: 'EWAR Jam',
      cooldown: 4,
      shortLabel: 'JAM',
      summary: 'Oracle Electronics EWAR: -50% electronic enemy accuracy for 3 turns.',
    });
  }

  const perkLines: string[] = [];
  if (calc.autoFilterGhosts) perkLines.push('Auto-filters Ghost Echoes & reveals hidden links');
  if (calc.silentLogReading) perkLines.push('Silent Log Reading (0% patrol alert) & Stealth Arrival');
  if (calc.emergencyJumpPerSector) perkLines.push('Emergency Jump (100% escape 1/sector)');
  if (design.specialization === 'oracle') perkLines.push('Network Pulse reveals exact Sector Exit 1/sector');
  if (design.specialization === 'tempest') perkLines.push('Transit Phase Cloak bypasses risky arrivals');
  if (calc.hullHazardMult < 1) perkLines.push('-50% hull-stress hazard dmg');
  if (calc.radTimeHazardMult < 1) perkLines.push('-40% radiation/time-dilation hazard dmg');
  if (calc.synergyText) perkLines.push(calc.synergyText);

  const crewArchetypes = getTesseraCrewArchetypes(design);
  const tesseraAsset = getTesseraAssetInfo(design);

  return {
    id: 'tessera',
    className: calc.classTitle,
    shipName: customName,
    name: `${calc.pureLineage ? calc.classTitle : 'Tessera'} "${customName}"`,
    shortName: customName,
    role: calc.pureLineage
      ? `Pure ${domMeta.shortName} Cruiser`
      : `Modular (${domMeta.shortName}-led)`,
    difficulty: 'Hard',
    tagline:
      'Experimental Old Navy modular cruiser assembled from salvaged lineage subsystems.',
    assetKey: tesseraAsset.assetKey,
    spriteUrl: tesseraAsset.spriteUrl,
    aspectRatio: tesseraAsset.aspectRatio,
    baseFacing: tesseraAsset.baseFacing,
    accentColor: calc.accentColor,
    secondaryColor: calc.secondaryColor,
    accentRgb: calc.accentRgb,
    stats: {
      hull: calc.hull,
      shields: calc.shields,
      evasion: calc.evasion,
      fuelCapacity: calc.fuelCapacity,
      baseCrewCapacity: calc.crewCapacity,
    },
    startingOrdnance: {
      missiles: 0,
      maxMissiles: 0,
      cannonAmmo: 0,
      maxCannonAmmo: 0,
      probesDelta: design.electronics === 'oracle' ? 1 : 0,
      scrapDelta: 0,
      suppliesDelta: 0,
    },
    startingSystems: calc.startingSystems,
    weaponName: calc.weaponsBp.weaponName ?? 'Modular Battery',
    weaponSummary: calc.weaponsBp.weaponSummary ?? calc.weaponsBp.summary,
    abilities,
    explorationPerkName: calc.pureLineage
      ? `${domMeta.shortName} Prime Configuration`
      : 'Modular Old Navy Chassis',
    explorationPerkSummary:
      perkLines.join(' · ') || 'Refit equipped subsystems at secured Old Navy Shipyards.',
    weaknessName: 'Power Budget Trade-Offs',
    weaknessSummary: `Reactor Output ${calc.powerUsed}/${calc.powerOutput} — refitting heavier subsystems requires balanced power allocation.`,
    crewSummary: `${crewArchetypes.length} veteran Old Navy specialists (Max Cap ${calc.crewCapacity}).`,
    crewArchetypes,
    modifiers: {
      ...DEFAULT_MODIFIERS,
      sensorRangeBonus: calc.sensorRangeBonus,
      hullHazardDamageMult: calc.hullHazardMult,
      extraFuelPerJump: calc.fuelDelta,
      stealthAvoidChance: calc.stealthAvoidChance,
      silentApproachEvents:
        design.specialization === 'tempest' || design.electronics === 'tempest',
      signalDecryption: calc.revealHiddenLinks,
      radiationHazardMult: calc.radTimeHazardMult,
    },
  };
}

export const SHIPS: Record<Exclude<ShipId, 'tessera'>, ShipBlueprint> = {
  vanguard: {
    id: 'vanguard',
    className: 'VANGUARD-class',
    shipName: 'Longreach',
    name: 'Vanguard "Longreach"',
    shortName: 'Longreach',
    role: 'Missile Boat',
    difficulty: 'Normal',
    tagline:
      'Ordnance-heavy strike boat delivering shield-ignoring warheads and sensor-head probe salvos.',
    assetKey: 'ship_vanguard',
    spriteUrl: 'assets/images/ship_vanguard.png',
    aspectRatio: 816 / 498,
    baseFacing: 'right',
    accentColor: '#f97316',
    secondaryColor: '#fb7185',
    accentRgb: '249, 115, 22',
    stats: {
      hull: 25,
      shields: 1,
      evasion: 10,
      fuelCapacity: 20,
      baseCrewCapacity: 5,
    },
    startingOrdnance: {
      missiles: 12,
      maxMissiles: 18,
      cannonAmmo: 0,
      maxCannonAmmo: 0,
      probesDelta: 0,
      scrapDelta: 5,
      suppliesDelta: 0,
    },
    startingSystems: {
      sensors: 1,
      propulsion: 1,
      shields: 1,
      lab: 1,
      quarters: 1,
    },
    weaponName: 'Missile Racks',
    weaponSummary:
      '7–9 dmg ignoring all enemy shields (1 Missile/shot; starts with 12). Falls back to 1–2 dmg point-defense if empty.',
    abilities: [
      {
        id: 'salvo',
        name: 'Salvo',
        cooldown: 4,
        shortLabel: 'SALVO',
        summary:
          'Fires up to 3 missiles at once (req. 2+ missiles) for massive shield-ignoring burst damage.',
      },
    ],
    explorationPerkName: 'Sensor-Head Missiles',
    explorationPerkSummary:
      'Fire 1 missile into an adjacent unknown wormhole to scan the link, destination, and capture Exit Signal readings up to 2 jumps away.',
    weaknessName: 'Volatile Magazine',
    weaknessSummary:
      'Struggles when missiles run dry; taking 5+ hull dmg in one hit while holding missiles has a 35% cook-off risk (+3 hull dmg, -1–2 missiles).',
    crewSummary:
      '4 crew incl. 1 Security specialist (Weapons Focus: +15% accuracy & weapon dmg).',
    crewArchetypes: [
      {
        species: 'Terran',
        station: 'helm',
        focusSkill: 'security',
        secondarySkill: 'piloting',
        minSkills: {security: 3},
        trait: {
          id: 'weapons_focus',
          label: 'Weapons Focus',
          description: '+15% weapon accuracy & missile/weapon damage.',
        },
      },
      {species: 'Kethri', station: 'propulsion', focusSkill: 'mechanics'},
      {species: 'Vaelor', station: 'sensors', focusSkill: 'science'},
      {species: 'Solari', station: 'medbay', focusSkill: 'medical'},
    ],
    modifiers: {
      ...DEFAULT_MODIFIERS,
      sensorHeadMissiles: true,
      volatileMagazine: true,
    },
  },

  lancer: {
    id: 'lancer',
    className: 'LANCER-class',
    shipName: 'Meridian',
    name: 'Lancer "Meridian"',
    shortName: 'Meridian',
    role: 'Railgun Ship',
    difficulty: 'Normal',
    tagline:
      'Precision spine-mounted magnetic accelerator frigate built to snipe enemy subsystems from afar.',
    assetKey: 'ship_lancer',
    spriteUrl: 'assets/images/ship_lancer.png',
    aspectRatio: 915 / 212,
    baseFacing: 'left',
    accentColor: '#22d3ee',
    secondaryColor: '#38bdf8',
    accentRgb: '34, 211, 238',
    stats: {
      hull: 30,
      shields: 2,
      evasion: 5,
      fuelCapacity: 18,
      baseCrewCapacity: 5,
    },
    startingOrdnance: {
      missiles: 0,
      maxMissiles: 0,
      cannonAmmo: 0,
      maxCannonAmmo: 0,
      probesDelta: 0,
      scrapDelta: 0,
      suppliesDelta: 0,
    },
    startingSystems: {
      sensors: 2,
      propulsion: 1,
      shields: 2,
      lab: 1,
      quarters: 1,
    },
    weaponName: 'Rail Cannon',
    weaponSummary:
      '8–10 dmg, pierces 1 shield, disables chosen system (WPN/SHD/ENG) for 2 turns. Slow cadence: charges every other turn.',
    abilities: [
      {
        id: 'overcharge',
        name: 'Overcharge',
        cooldown: 4,
        shortLabel: 'OVERCHARGE',
        summary:
          'Pierces ALL shields for 11–13 hull dmg and disables TWO systems, but drains -1 shield for 1 turn & forces recharge.',
      },
    ],
    explorationPerkName: 'High-Output Reactor',
    explorationPerkSummary:
      'Grants +1 permanent gravimetric Exit Signal detection range and deeper star-chart scans.',
    weaknessName: 'Slow Cadence & Reactor Overheat',
    weaknessSummary:
      'Fires every other turn; if Mechanical crew is injured (<70% HP), firing triggers a 40% overheat risk (2 hull dmg, +1 stress).',
    crewSummary: '4 crew incl. 1 Master Mechanic (skill 4).',
    crewArchetypes: [
      {
        species: 'Kethri',
        station: 'propulsion',
        focusSkill: 'mechanics',
        minSkills: {mechanics: 4},
        trait: {
          id: 'master_engineer',
          label: 'Reactor Chief',
          description: 'Mechanics 4; keeps the High-Output Reactor stable.',
        },
      },
      {species: 'Terran', station: 'helm', focusSkill: 'piloting'},
      {species: 'Vaelor', station: 'sensors', focusSkill: 'science'},
      {species: 'Solari', station: 'medbay', focusSkill: 'medical'},
    ],
    modifiers: {
      ...DEFAULT_MODIFIERS,
      sensorRangeBonus: 1,
      reactorOverheatRisk: true,
    },
  },

  bulwark: {
    id: 'bulwark',
    className: 'BULWARK-class',
    shipName: 'Ironside',
    name: 'Bulwark "Ironside"',
    shortName: 'Ironside',
    role: 'Projectile Cannons',
    difficulty: 'Easy',
    tagline:
      'Heavily plated gunboat packing rapid-fire autocannons that shred shields and shrug off hull shear.',
    assetKey: 'ship_ironclad',
    spriteUrl: 'assets/images/ship_ironclad.png',
    aspectRatio: 843 / 640,
    baseFacing: 'right',
    accentColor: '#f59e0b',
    secondaryColor: '#fb923c',
    accentRgb: '245, 158, 11',
    stats: {
      hull: 40,
      shields: 1,
      evasion: 0,
      fuelCapacity: 16,
      baseCrewCapacity: 6,
      cargoCapacity: 10,
    },
    startingOrdnance: {
      missiles: 0,
      maxMissiles: 0,
      cannonAmmo: 40,
      maxCannonAmmo: 60,
      probesDelta: 0,
      scrapDelta: 10,
      suppliesDelta: 4,
    },
    startingSystems: {
      sensors: 1,
      propulsion: 1,
      shields: 1,
      lab: 1,
      quarters: 1,
    },
    weaponName: 'Autocannon Batteries',
    weaponSummary:
      'Rapid 3-round burst (3 hits of 2–3 dmg) shredding enemy shields into hull. Starts with 40 cheap rounds.',
    abilities: [
      {
        id: 'broadside',
        name: 'Broadside',
        cooldown: 5,
        shortLabel: 'BROADSIDE',
        summary:
          '2-turn overdrive firing double rate (6 rounds/turn) to overwhelm shields and hull.',
      },
    ],
    explorationPerkName: 'Reinforced Plating',
    explorationPerkSummary:
      'Takes 50% less hull damage from wormhole hull-stress hazards and debris fields—enduring long Exit Signal sweeps.',
    weaknessName: 'Heavy Hull Strain & Slow Retreat',
    weaknessSummary:
      'Heavy hull: 25% chance to use 1 extra fuel per jump. Engines upgrades reduce strain by 5% per level (min 10%). Also -20% Retreat chance in combat.',
    crewSummary:
      '5 tough Hardy crew (120 max HP each) with modest 1–2 starting skills.',
    crewArchetypes: [
      {
        species: 'Terran',
        station: 'helm',
        focusSkill: 'piloting',
        maxSkillCap: 2,
        maxHpOverride: 120,
        trait: {id: 'hardy', label: 'Hardy', description: 'Tough deckhand (120 Max HP).'},
      },
      {
        species: 'Kethri',
        station: 'propulsion',
        focusSkill: 'mechanics',
        maxSkillCap: 2,
        maxHpOverride: 120,
        trait: {id: 'hardy', label: 'Hardy', description: 'Tough deckhand (120 Max HP).'},
      },
      {
        species: 'Orin-Synth',
        station: 'sensors',
        focusSkill: 'security',
        maxSkillCap: 2,
        maxHpOverride: 120,
        trait: {id: 'hardy', label: 'Hardy', description: 'Tough deckhand (120 Max HP).'},
      },
      {
        species: 'Solari',
        station: 'medbay',
        focusSkill: 'medical',
        maxSkillCap: 2,
        maxHpOverride: 120,
        trait: {id: 'hardy', label: 'Hardy', description: 'Tough deckhand (120 Max HP).'},
      },
      {
        species: 'Terran',
        station: 'lab',
        focusSkill: 'diplomacy',
        maxSkillCap: 2,
        maxHpOverride: 120,
        trait: {id: 'hardy', label: 'Hardy', description: 'Tough deckhand (120 Max HP).'},
      },
    ],
    modifiers: {
      ...DEFAULT_MODIFIERS,
      hullHazardDamageMult: 0.5,
      heavyHullStrainBaseChance: 0.25,
      retreatChancePenaltyPct: 20,
    },
  },

  wraith: {
    id: 'wraith',
    className: 'WRAITH-class',
    shipName: 'Silent Tern',
    name: 'Wraith "Silent Tern"',
    shortName: 'Silent Tern',
    role: 'Stealth & Evasion',
    difficulty: 'Hard',
    tagline:
      'Ghost-profile phase dart that slips past blockades, ambushes from cloak, and dodges incoming fire.',
    assetKey: 'ship_wraithline',
    spriteUrl: 'assets/images/ship_wraithline.png',
    aspectRatio: 835 / 506,
    baseFacing: 'right',
    accentColor: '#a78bfa',
    secondaryColor: '#22d3ee',
    accentRgb: '167, 139, 250',
    stats: {
      hull: 18,
      shields: 1,
      evasion: 35,
      fuelCapacity: 24,
      baseCrewCapacity: 4,
    },
    startingOrdnance: {
      missiles: 0,
      maxMissiles: 0,
      cannonAmmo: 0,
      maxCannonAmmo: 0,
      probesDelta: 1,
      scrapDelta: 0,
      suppliesDelta: -2,
    },
    startingSystems: {
      sensors: 1,
      propulsion: 2,
      shields: 1,
      lab: 1,
      quarters: 1,
    },
    weaponName: 'Light Pulse Laser',
    weaponSummary:
      '3–4 dmg, unlimited ammo. Firing from Cloak triggers a 2.5x Sneak Attack ignoring 1 shield & disrupting enemy Weapons.',
    abilities: [
      {
        id: 'cloak',
        name: 'Cloak',
        cooldown: 5,
        shortLabel: 'CLOAK',
        summary:
          'Invisible for 2 turns: enemy attacks miss, 100% Retreat, or unleash a 2.5x Sneak Attack. Pauses shield recharge while active.',
      },
    ],
    explorationPerkName: 'Silent Approach',
    explorationPerkSummary:
      'Passive stealth sensors take Exit Signal & Log Readings without ever alerting hostile patrols, plus 40% hostile arrival avoidance.',
    weaknessName: 'Fragile Frame & Cloak Drain',
    weaknessSummary:
      'Only 18 Hull and modest baseline firepower; active Cloak drains power and pauses shield recharge.',
    crewSummary:
      '3 specialists incl. 1 Ace Pilot (Piloting 4) & 1 Science specialist (Science 4).',
    crewArchetypes: [
      {
        species: 'Vaelor',
        station: 'helm',
        focusSkill: 'piloting',
        minSkills: {piloting: 4},
        trait: {
          id: 'ace_pilot',
          label: 'Ace Pilot',
          description: 'Piloting 4; razor-sharp evasion and stealth approaches.',
        },
      },
      {
        species: 'Orin-Synth',
        station: 'sensors',
        focusSkill: 'science',
        minSkills: {science: 4},
        trait: {
          id: 'science_specialist',
          label: 'Science Specialist',
          description: 'Science 4; rapid phase telemetry and anomaly decoding.',
        },
      },
      {species: 'Kethri', station: 'propulsion', focusSkill: 'mechanics'},
    ],
    modifiers: {
      ...DEFAULT_MODIFIERS,
      stealthAvoidChance: 0.4,
      silentApproachEvents: true,
    },
  },

  specter: {
    id: 'specter',
    className: 'SPECTER-class',
    shipName: 'Whisper Array',
    name: 'Specter "Whisper Array"',
    shortName: 'Whisper Array',
    role: 'Electronic Warfare',
    difficulty: 'Hard',
    tagline:
      'Parabolic telemetry disruptor that blinds, hacks, and spoofs enemy vessels while decoding hidden routes.',
    assetKey: 'ship_specter',
    spriteUrl: 'assets/images/ship_specter.png',
    aspectRatio: 828 / 601,
    baseFacing: 'right',
    accentColor: '#34d399',
    secondaryColor: '#22d3ee',
    accentRgb: '52, 211, 153',
    stats: {
      hull: 22,
      shields: 2,
      evasion: 15,
      fuelCapacity: 20,
      baseCrewCapacity: 5,
    },
    startingOrdnance: {
      missiles: 0,
      maxMissiles: 0,
      cannonAmmo: 0,
      maxCannonAmmo: 0,
      probesDelta: 1,
      scrapDelta: 0,
      suppliesDelta: 0,
    },
    startingSystems: {
      sensors: 2,
      propulsion: 1,
      shields: 2,
      lab: 2,
      quarters: 1,
    },
    weaponName: 'Ion Projector + Backup Laser',
    weaponSummary:
      'Ion Projector strips 2 shields & disables chosen system for 2 turns (0 hull dmg; ineffective vs ORGANIC). Toggle Light Backup Laser (3–4 dmg).',
    abilities: [
      {
        id: 'jam',
        name: 'Jam',
        cooldown: 4,
        shortLabel: 'JAM',
        summary: 'Lowers electronic enemy accuracy by 50% for 3 turns.',
      },
      {
        id: 'hack',
        name: 'Hack',
        cooldown: 4,
        shortLabel: 'HACK',
        summary:
          'Hijack electronic foe for 2 turns: Lock Weapons, Overload (6 self-dmg), or Crack Cargo (+14 Scrap & 0 shields).',
      },
      {
        id: 'spoof',
        name: 'Spoof',
        cooldown: 5,
        shortLabel: 'SPOOF',
        summary:
          'Fake military cruiser transponder: forces Pirates (80%) or Drones (35%) to flee immediately (0% vs Organic).',
      },
    ],
    explorationPerkName: 'Signal Decryption',
    explorationPerkSummary:
      'Auto-filters all Ghost Echoes, reveals hidden links on derelicts/anomalies, and unlocks exact Exit Wormhole decryption on alien beacons.',
    weaknessName: 'Organic Resistance & Rad Sensitivity',
    weaknessSummary:
      'ORGANIC enemies resist Ion, Jam, Hack & Spoof; delicate sensor arrays suffer 2x damage & stress from Radiation wormholes.',
    crewSummary:
      '4 crew incl. 2 Science specialists with Hacking traits (+15% EWAR/Science).',
    crewArchetypes: [
      {
        species: 'Vaelor',
        station: 'sensors',
        focusSkill: 'science',
        minSkills: {science: 4},
        trait: {
          id: 'hacking',
          label: 'Hacking',
          description: '+15% EWAR Spoof/Hack reliability & Science decryption.',
        },
      },
      {
        species: 'Orin-Synth',
        station: 'lab',
        focusSkill: 'science',
        secondarySkill: 'mechanics',
        minSkills: {science: 3},
        trait: {
          id: 'hacking',
          label: 'Hacking',
          description: '+15% EWAR Spoof/Hack reliability & Science decryption.',
        },
      },
      {species: 'Terran', station: 'helm', focusSkill: 'piloting'},
      {species: 'Solari', station: 'medbay', focusSkill: 'diplomacy'},
    ],
    modifiers: {
      ...DEFAULT_MODIFIERS,
      signalDecryption: true,
      radiationHazardMult: 2.0,
    },
  },

  nightshade: {
    id: 'nightshade',
    className: 'NIGHTSHADE-class',
    shipName: 'Umbra Lance',
    name: 'Nightshade "Umbra Lance"',
    shortName: 'Umbra Lance',
    role: 'Cloaked Ambush Striker',
    difficulty: 'Hard',
    tagline:
      'Cloak, strike hard, disappear — twin shield-ignoring heavy torpedoes and a devastating Void Bomb bay.',
    assetKey: 'ship_nightshade',
    spriteUrl: 'assets/images/ship_nightshade.png',
    aspectRatio: 791 / 738,
    baseFacing: 'right',
    accentColor: '#e879f9',
    secondaryColor: '#f43f5e',
    accentRgb: '232, 121, 249',
    stats: {
      hull: 16,
      shields: 1,
      evasion: 30,
      fuelCapacity: 20,
      baseCrewCapacity: 4,
    },
    startingOrdnance: {
      missiles: 0,
      maxMissiles: 0,
      torpedoes: 10,
      maxTorpedoes: 14,
      voidBombs: 3,
      maxVoidBombs: 5,
      cannonAmmo: 0,
      maxCannonAmmo: 0,
      probesDelta: 0,
      scrapDelta: 5,
      suppliesDelta: 0,
    },
    startingSystems: {
      sensors: 1,
      propulsion: 1,
      shields: 1,
      lab: 1,
      quarters: 1,
    },
    weaponName: 'Twin Heavy Torpedoes + Void Bomb Launcher',
    weaponSummary:
      '2× Heavy Torpedo Launchers (9–11 shield-ignoring dmg, 2t reload, 10 Torpedoes) + Bomb Bay Void Bomb Launcher ([AOE — HITS ALL ENEMIES] 10–12 dmg + strips/locks shields 2t; 3 Void Bombs, 1/combat).',
    abilities: [
      {
        id: 'improved_cloak',
        name: 'Improved Cloak',
        cooldown: 3,
        shortLabel: 'CLOAK',
        summary:
          'Fast 3t CD! 2 turns invisible (enemy attacks miss, 100% escape). Torpedoes & Void Bombs fire from Cloak or right after decloaking for +50% DECLOAK STRIKE!',
      },
    ],
    explorationPerkName: 'Cloaked Arrival & Cloak Ambush',
    explorationPerkSummary:
      'Arrives cloaked with [CLOAK] Observe & Slip Away AND gains [CLOAK AMBUSH] on hostile contacts to open combat Cloaked with enemies caught flat-footed on Turn 1!',
    weaknessName: 'Fragile Frame, Costly Ordnance & Enemy PD',
    weaknessSummary:
      'Very fragile (16 Hull), pricey Torpedoes & rare Void Bombs (only at Military Outposts, Frontier Havens & Relic Sites), and vulnerable to enemy Point Defense & Defense Drones.',
    crewSummary:
      '3 specialists incl. 1 Ace Pilot (Piloting 4) & 1 Security Weapons Officer (Weapons Focus).',
    crewArchetypes: [
      {
        species: 'Vaelor',
        station: 'helm',
        focusSkill: 'piloting',
        minSkills: {piloting: 4},
        trait: {
          id: 'ace_pilot',
          label: 'Ace Pilot',
          description: 'Piloting 4; razor-sharp evasion and cloaked ambush runs.',
        },
      },
      {
        species: 'Terran',
        station: 'weapons',
        focusSkill: 'security',
        minSkills: {security: 3},
        trait: {
          id: 'weapons_focus',
          label: 'Weapons Focus',
          description: '+15% weapon accuracy & torpedo/bomb strike damage.',
        },
      },
      {species: 'Kethri', station: 'propulsion', focusSkill: 'mechanics'},
    ],
    modifiers: {
      ...DEFAULT_MODIFIERS,
      silentApproachEvents: true,
    },
  },

  shardwing: {
    id: 'shardwing',
    className: 'SHARDWING-class',
    shipName: 'Talon Crest',
    name: 'Shardwing "Talon Crest"',
    shortName: 'Talon Crest',
    role: 'Variable-Geometry Destroyer',
    difficulty: 'Normal',
    tagline:
      'Articulated mode-shifting destroyer that reconfigures its wings on the fly between Bastion, Vector, and Precision Stances.',
    assetKey: 'ship_shardwing',
    spriteUrl: 'assets/images/ship_shardwing.png',
    aspectRatio: 765 / 772,
    baseFacing: 'right',
    accentColor: '#38bdf8',
    secondaryColor: '#fbbf24',
    accentRgb: '56, 189, 248',
    stats: {
      hull: 28,
      shields: 2,
      evasion: 20,
      fuelCapacity: 18,
      baseCrewCapacity: 5,
    },
    startingOrdnance: {
      missiles: 20,
      maxMissiles: 28,
      torpedoes: 0,
      maxTorpedoes: 6,
      voidBombs: 0,
      maxVoidBombs: 0,
      cannonAmmo: 0,
      maxCannonAmmo: 0,
      probesDelta: 0,
      scrapDelta: 0,
      suppliesDelta: 0,
    },
    startingSystems: {
      sensors: 1,
      propulsion: 1,
      shields: 2,
      lab: 1,
      quarters: 1,
    },
    weaponName: '3× Rapid Missile Launchers + Point Defense Turret',
    weaponSummary:
      '3× Rapid Missile Launchers (4–5 dmg, fast 1t reload, 1 Power each, 20 Missiles) + 1× Point Defense Turret (intercepts incoming enemy missiles & drones).',
    abilities: [
      {
        id: 'tactical_stances',
        name: 'Tactical Stances',
        cooldown: 1,
        shortLabel: 'STANCES',
        summary:
          'Shift between Bastion (+1 Shield, -25% dmg taken), Vector (+25% Evd, 100% escape, -1 Fuel/jump), and Precision (+30% dmg/acc, subsystem targeting, +1 Sensor range). Free out of combat; 1 action / 1t CD in combat.',
      },
    ],
    explorationPerkName: 'Adaptive Flight Geometry',
    explorationPerkSummary:
      'Switch stances freely outside combat: Vector Stance cuts wormhole fuel cost by -1 (min 1), while Precision Stance grants +1 Sensor range for Exit Signal & Relic Site scans!',
    weaknessName: 'Single Active Stance & Light Warheads',
    weaknessSummary:
      'Only one stance active at a time (must anticipate each jump and battle); Rapid Missiles lose punch against heavily shielded foes without shield-stripping weapons or Mk upgrades.',
    crewSummary: '4 well-rounded destroyer crew across Helm, Engines, Weapons & Sensors.',
    crewArchetypes: [
      {species: 'Terran', station: 'helm', focusSkill: 'piloting'},
      {species: 'Kethri', station: 'propulsion', focusSkill: 'mechanics'},
      {species: 'Orin-Synth', station: 'weapons', focusSkill: 'security'},
      {species: 'Solari', station: 'sensors', focusSkill: 'science', secondarySkill: 'medical'},
    ],
    modifiers: {
      ...DEFAULT_MODIFIERS,
    },
  },

  halcyon: {
    id: 'halcyon',
    className: 'HALCYON-class',
    shipName: 'Tether Wasp',
    name: 'Halcyon "Tether Wasp"',
    shortName: 'Tether Wasp',
    role: 'Drone Exploration Cruiser',
    difficulty: 'Normal',
    tagline:
      'Flexible deep-space drone cruiser that commands coordinated drone wings, excels at Relic hacking and reconnaissance, and hauls heavy cargo.',
    assetKey: 'ship_halcyon',
    spriteUrl: 'assets/images/ship_halcyon.png',
    aspectRatio: 880 / 678,
    baseFacing: 'right',
    accentColor: '#14b8a6',
    secondaryColor: '#f59e0b',
    accentRgb: '20, 184, 166',
    stats: {
      hull: 32,
      shields: 2,
      evasion: 10,
      fuelCapacity: 20,
      baseCrewCapacity: 5,
      cargoCapacity: 8,
    },
    startingOrdnance: {
      missiles: 0,
      maxMissiles: 6,
      torpedoes: 0,
      maxTorpedoes: 4,
      voidBombs: 0,
      maxVoidBombs: 0,
      cannonAmmo: 0,
      maxCannonAmmo: 24,
      droneParts: 8,
      maxDroneParts: 14,
      probesDelta: 1,
      scrapDelta: 10,
      suppliesDelta: 2,
    },
    startingSystems: {
      sensors: 2,
      propulsion: 1,
      shields: 2,
      lab: 1,
      quarters: 1,
    },
    weaponName: 'Pulse Laser + Burst Laser + 2 Dedicated Drone Bays (6-Drone Hold)',
    weaponSummary:
      '1 Light + 2 Medium hardpoints (starts with Pulse Laser & Burst Laser) PLUS 2 Dedicated Drone Bays (expandable to 4 via Drone Control Unit) and a 6-slot Drone Hold stocked with 2× Combat, 2× Defense, 1× Repair & 1× Scout Drone.',
    abilities: [
      {
        id: 'drone_overdrive',
        name: 'Drone Swarm Sync',
        cooldown: 4,
        shortLabel: 'SWARM SYNC',
        summary:
          'Overclocks all active drones for 1 turn: clears enemy jamming, boosts drone hull +4, and triggers an immediate bonus strike from every active Combat & Ion drone!',
      },
    ],
    explorationPerkName: 'Tethered Drone Wing & Deep-Scan Suite',
    explorationPerkSummary:
      '+1 Sensor range, Base Hacking 22 PWR / 55 INT (+1 free random Utility; Hacking Drone reveals +1 node/turn), Scout Drone star-chart recon, Salvage Drone +1 Relic reward, and large Cargo Hold (8).',
    weaknessName: 'Permanent Drone Loss, Low Evasion & Power Hunger',
    weaknessSummary:
      'Low evasion (10%) and no cloak; destroyed drones are permanently lost and costly to replace; enemy Flak, Point Defense & Scrambler EWAR punish active drones; multi-drone launches demand heavy Reactor Power.',
    crewSummary:
      '5 well-balanced specialists: Science (Hacking), Engineer, Pilot, Security & Medical.',
    crewArchetypes: [
      {
        species: 'Vaelor',
        station: 'sensors',
        focusSkill: 'science',
        minSkills: {science: 3},
        trait: {
          id: 'hacking',
          label: 'Hacking',
          description: '+4 Breach Power, +8 Breach Integrity & drone telemetry sync.',
        },
      },
      {
        species: 'Kethri',
        station: 'propulsion',
        focusSkill: 'mechanics',
        minSkills: {mechanics: 3},
      },
      {species: 'Terran', station: 'helm', focusSkill: 'piloting'},
      {species: 'Orin-Synth', station: 'weapons', focusSkill: 'security'},
      {species: 'Solari', station: 'medbay', focusSkill: 'medical'},
    ],
    modifiers: {
      ...DEFAULT_MODIFIERS,
      sensorRangeBonus: 1,
    },
  },
};

export type UnlockableShipId = 'nightshade' | 'shardwing' | 'halcyon';

export const UNLOCKABLE_SHIP_IDS: UnlockableShipId[] = [
  'nightshade',
  'shardwing',
  'halcyon',
];

export const SHIP_LIST: ShipBlueprint[] = [
  SHIPS.vanguard,
  SHIPS.lancer,
  SHIPS.bulwark,
  SHIPS.wraith,
  SHIPS.specter,
  SHIPS.nightshade,
  SHIPS.shardwing,
  SHIPS.halcyon,
];

export const SHIP_ASSETS_MANIFEST: Record<string, string> = {
  ship_vanguard: SHIPS.vanguard.spriteUrl,
  ship_lancer: SHIPS.lancer.spriteUrl,
  ship_ironclad: SHIPS.bulwark.spriteUrl,
  ship_wraithline: SHIPS.wraith.spriteUrl,
  ship_specter: SHIPS.specter.spriteUrl,
  ship_nightshade: SHIPS.nightshade.spriteUrl,
  ship_shardwing: SHIPS.shardwing.spriteUrl,
  ship_halcyon: SHIPS.halcyon.spriteUrl,
  ship_tessera_aegis: TESSERA_LINEAGE_ASSETS.aegis.spriteUrl,
  ship_tessera_tempest: TESSERA_LINEAGE_ASSETS.tempest.spriteUrl,
  ship_tessera_oracle: TESSERA_LINEAGE_ASSETS.oracle.spriteUrl,
  ship_tessera_havoc: TESSERA_LINEAGE_ASSETS.havoc.spriteUrl,
  old_navy_shipyard: OLD_NAVY_SHIPYARD_ASSET_URL,
  corsair_skiff: 'assets/images/corsair_skiff.png',
  archon_drone: 'assets/images/archon_drone.png',
  phaseloom_entity: 'assets/images/phaseloom_entity.png',
  derelict_hulk: 'assets/images/derelict_hulk.png',
  orbital_station: 'assets/images/orbital_station.png',
  horizon_gate: 'assets/images/horizon_gate.png',
  survey_probe: 'assets/images/survey_probe.png',
};

export function isValidShipId(id: unknown): id is ShipId {
  return (
    typeof id === 'string' &&
    (id === 'vanguard' ||
      id === 'lancer' ||
      id === 'bulwark' ||
      id === 'wraith' ||
      id === 'specter' ||
      id === 'nightshade' ||
      id === 'shardwing' ||
      id === 'halcyon' ||
      id === 'tessera')
  );
}

export function migrateShipId(rawId: unknown): ShipId {
  if (isValidShipId(rawId)) return rawId;
  if (rawId === 'cartographer') return 'lancer';
  if (rawId === 'ironclad') return 'bulwark';
  if (rawId === 'wraithline') return 'wraith';
  if (rawId === 'sanctuary') return 'specter';
  if (rawId === 'tether_wasp' || rawId === 'ship_halcyon') return 'halcyon';
  return 'vanguard';
}

export function getShipBlueprint(
  shipId?: ShipId | string | null,
  modularDesign?: ModularShipDesign | null,
): ShipBlueprint {
  const migrated = migrateShipId(shipId);
  if (migrated === 'tessera') {
    return buildTesseraShipBlueprint(modularDesign);
  }
  return SHIPS[migrated];
}

export function getVesselDisplayName(
  shipId?: ShipId | string | null,
  customShipName?: string | null,
  modularDesign?: ModularShipDesign | null,
): string {
  const trimmed = customShipName?.trim();
  if (trimmed) return trimmed;
  return getShipBlueprint(shipId, modularDesign).shipName;
}

export function getShipCargoCapacity(ship: ShipBlueprint): number {
  if (typeof ship.stats.cargoCapacity === 'number') {
    return ship.stats.cargoCapacity;
  }
  if (ship.id === 'bulwark') return 10;
  if (ship.id === 'halcyon') return 8;
  return 6;
}

export function computeShipStartingResources(ship: ShipBlueprint): {
  fuel: number;
  maxFuel: number;
  supplies: number;
  maxHull: number;
  scrap: number;
  probes: number;
  missiles: number;
  maxMissiles: number;
  torpedoes: number;
  maxTorpedoes: number;
  voidBombs: number;
  maxVoidBombs: number;
  cannonAmmo: number;
  maxCannonAmmo: number;
  droneParts: number;
  maxDroneParts: number;
} {
  const baseSupplies = getConfig('startingSupplies') as number;
  const baseScrap = getConfig('startingScrap') as number;
  const baseProbes = getConfig('startingProbes') as number;

  return {
    maxHull: ship.stats.hull,
    fuel: ship.stats.fuelCapacity,
    maxFuel: ship.stats.fuelCapacity,
    supplies: Math.max(8, baseSupplies + ship.startingOrdnance.suppliesDelta),
    scrap: Math.max(15, baseScrap + ship.startingOrdnance.scrapDelta),
    probes: Math.max(2, baseProbes + ship.startingOrdnance.probesDelta),
    missiles: ship.startingOrdnance.missiles,
    maxMissiles: ship.startingOrdnance.maxMissiles,
    torpedoes: ship.startingOrdnance.torpedoes ?? 0,
    maxTorpedoes: ship.startingOrdnance.maxTorpedoes ?? 6,
    voidBombs: ship.startingOrdnance.voidBombs ?? 0,
    maxVoidBombs: ship.startingOrdnance.maxVoidBombs ?? 0,
    cannonAmmo: ship.startingOrdnance.cannonAmmo,
    maxCannonAmmo: ship.startingOrdnance.maxCannonAmmo,
    droneParts: ship.startingOrdnance.droneParts ?? 2,
    maxDroneParts: ship.startingOrdnance.maxDroneParts ?? 8,
  };
}
