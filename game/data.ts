import {THEME} from '../constants';
import {
  computeCrewWage,
  CREW_BACKGROUNDS,
  CREW_NAME_POOL,
  HIDDEN_TRAIT_LIST,
  pickPersonalityTraits,
} from '../src/data/crew';
import {
  getChoicesForShip,
  NARRATIVE_EVENTS,
  pickEventForNode,
} from '../src/data/events';
import {
  computeModularDesignStats,
  ModularShipDesign,
} from '../src/data/modularShip';
import {getSectorDifficultyScaling} from '../src/data/recapData';
import {
  DEFAULT_VOYAGE_DIFFICULTY,
  getDifficultyProfile,
  type VoyageDifficulty,
} from '../src/data/difficulty';
import {getShipBlueprint, getVesselDisplayName} from '../src/data/ships';
import {getStationTypeDef} from '../src/data/stations';
import {getEnemyTemplate, resolveEnemyTemplateId} from '../src/data/encounters';
import {
  buildIncomingThreatsFromEnemies,
  createEnemySystemHealth,
  createInitialEnemyDrones,
  pickEnemyTargetPlayerSystem,
  SYSTEM_TARGET_META,
} from '../src/data/targeting';
import {
  EnemyWeaponSlot,
  generateEnemyCombatProfile,
} from '../src/data/weapons';
import {createRng} from './prng';
import {
  ActiveEncounter,
  ChoiceMoralTag,
  CombatEnemy,
  ContactArchetype,
  CrewMember,
  CrewQuirk,
  EncounterEnemySpec,
  EnemyIntent,
  EnemyTypeTag,
  HiddenTraitId,
  PersonalityTraitId,
  ShipId,
  ShipSystems,
  SkillKey,
  SpeciesKey,
  StationKey,
  StationRecruitOffer,
  StationTypeId,
  SystemType,
  UpgradeKey,
} from './types';

export {getChoicesForShip, NARRATIVE_EVENTS, pickEventForNode};

export const SKILL_LABELS: Record<SkillKey, string> = {
  piloting: 'Piloting',
  mechanics: 'Engineering',
  science: 'Science',
  medical: 'Medical',
  security: 'Security',
  diplomacy: 'Diplomacy',
};

export const STATION_META: Record<
  StationKey,
  {label: string; short: string; skill: SkillKey | null; effect: string}
> = {
  helm: {
    label: 'Helm',
    short: 'HLM',
    skill: 'piloting',
    effect: '+Evade & smoother warp steering (-hazard hull damage)',
  },
  propulsion: {
    label: 'Engines',
    short: 'ENG',
    skill: 'mechanics',
    effect:
      'Conserves Fuel; Engineering ≥ 3 grants +1 Reactor Power & halves overheat risk',
  },
  weapons: {
    label: 'Weapons',
    short: 'WPN',
    skill: 'security',
    effect:
      '+4% Weapon Accuracy & +6% Weapon Damage per Security Lv (Lv.4+ shaves 1 charge turn off first Heavy weapon)',
  },
  sensors: {
    label: 'Sensors',
    short: 'SNS',
    skill: 'science',
    effect:
      'Boosts Exit Signal accuracy & range (Science ≥ 3 removes Lv.1 wobble; ≥ 4 flags Ghost Echoes)',
  },
  medbay: {
    label: 'Medbay',
    short: 'MED',
    skill: 'medical',
    effect: 'Heals injured crew & lowers stress after every jump',
  },
  lab: {
    label: 'Astrolab',
    short: 'LAB',
    skill: 'science',
    effect:
      'Generates bonus Lab Research Data on anomalies/readings & boosts charting score',
  },
  unassigned: {
    label: 'Off-Duty',
    short: 'OFF',
    skill: null,
    effect: 'Recovers extra stress (-8 per jump) while resting',
  },
};

export const SPECIES_META: Record<
  SpeciesKey,
  {
    tagline: string;
    stressFactor: number;
    maxHp: number;
    bonusSkills: Partial<Record<SkillKey, number>>;
  }
> = {
  Terran: {
    tagline: 'Versatile frontier surveyor',
    stressFactor: 1.0,
    maxHp: 100,
    bonusSkills: {piloting: 1, diplomacy: 1},
  },
  Vaelor: {
    tagline: 'Bioluminescent void navigator',
    stressFactor: 0.95,
    maxHp: 90,
    bonusSkills: {science: 2, piloting: 1},
  },
  Kethri: {
    tagline: 'Harmonic cyber-engineer',
    stressFactor: 1.0,
    maxHp: 105,
    bonusSkills: {mechanics: 2, security: 1},
  },
  Solari: {
    tagline: 'Low-gravity archivist',
    stressFactor: 1.05,
    maxHp: 90,
    bonusSkills: {diplomacy: 2, medical: 2},
  },
  'Orin-Synth': {
    tagline: 'Resilient astrometrics android',
    stressFactor: 0.45,
    maxHp: 115,
    bonusSkills: {science: 1, mechanics: 1, security: 1},
  },
};

export const QUIRK_META: Record<
  CrewQuirk,
  {label: string; description: string; color: string}
> = {
  paranoia: {
    label: 'Paranoia',
    description: '-10% Diplomacy checks; reacts sharply to shadows.',
    color: THEME.amber,
  },
  insomnia: {
    label: 'Insomnia',
    description: 'Recovers 50% less stress when resting.',
    color: THEME.violet,
  },
  insubordination: {
    label: 'Insubordinate',
    description: '-8% skill bonus when paired with a clashing crewmate.',
    color: THEME.crimson,
  },
};

export const SYSTEM_TYPE_META: Record<
  SystemType,
  {label: string; symbol: string; color: string; hint: string}
> = {
  star: {
    label: 'Solar Well',
    symbol: '✦',
    color: THEME.amber,
    hint: 'Solar scoop opportunity or stellar radiation flare.',
  },
  nebula: {
    label: 'Ion Nebula',
    symbol: '☁',
    color: '#818cf8',
    hint: 'Sensor distortion; rich gas pockets & hidden caches.',
  },
  derelict: {
    label: 'Drifting Derelict',
    symbol: '◈',
    color: '#fb923c',
    hint: 'Salvageable scrap, ordnance & logs; possible hazards.',
  },
  planet: {
    label: 'Survey World',
    symbol: '◉',
    color: THEME.emerald,
    hint: 'Guaranteed +2–5 Supplies on planetary survey (once per world), plus biosphere, ruins, or orbital research.',
  },
  anomaly: {
    label: 'Phase Anomaly',
    symbol: '❖',
    color: THEME.cyan,
    hint: 'High-reward science phenomena & unstable wormhole echoes.',
  },
  station: {
    label: 'Relay Station',
    symbol: '⬡',
    color: '#38bdf8',
    hint: 'Refuel, patch hull, restock ammo/supplies, or recruit crew.',
  },
  shipyard: {
    label: 'Old Navy Shipyard',
    symbol: '⬢',
    color: '#38bdf8',
    hint: 'Abandoned Old Navy drydock! Explore to recover Tessera modular blueprints or refit subsystems.',
  },
  empty: {
    label: 'Deep Void',
    symbol: '○',
    color: '#64748b',
    hint: 'Quiet transit point; good for crew rest & calibration.',
  },
};

export interface UpgradeDef {
  key: UpgradeKey;
  name: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  summary: string;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'sensors',
    name: 'Gravimetric Sensors',
    maxLevel: 5,
    baseCost: 20,
    costStep: 14,
    summary:
      'Lv.2 Accurate Array (6j) · Lv.3 Directional Arc · Lv.4 Jump Est. & Ghost Filter · Lv.5 Deep Field Zone.',
  },
  {
    key: 'propulsion',
    name: 'Mag-Drive Coils',
    maxLevel: 4,
    baseCost: 24,
    costStep: 18,
    summary:
      'Reduces fuel burn on long jumps, +8% Retreat/Evade, and cuts Bulwark heavy hull strain by 5% per level (min 10%).',
  },
  {
    key: 'shields',
    name: 'Aegis Deflector',
    maxLevel: 4,
    baseCost: 26,
    costStep: 20,
    summary: '+1 Max Combat Shield layer & absorbs transit hazards.',
  },
  {
    key: 'lab',
    name: 'Astrolab Core',
    maxLevel: 4,
    baseCost: 22,
    costStep: 18,
    summary: '+10% Science & Medical checks, +15% charting score.',
  },
  {
    key: 'quarters',
    name: 'Crew Quarters',
    maxLevel: 4,
    baseCost: 20,
    costStep: 16,
    summary:
      '+1 Max Crew Capacity per level (up to +3), slows stress rise & boosts jump recovery.',
  },
];

export const QUICK_NODE_TAGS = [
  'Fuel Here',
  'Hostile',
  'Anomaly',
  'Safe Haven',
  'Avoid',
];

function pickUniqueCrewName(
  species: SpeciesKey,
  usedNames: Set<string>,
  rng: ReturnType<typeof createRng>,
): string {
  const pool = CREW_NAME_POOL[species];
  const available = pool.filter((n) => !usedNames.has(n));
  if (available.length > 0) {
    const picked = rng.pick(available);
    usedNames.add(picked);
    return picked;
  }
  const fallback = `${rng.pick(pool)} ${rng.int(2, 9)}`;
  usedNames.add(fallback);
  return fallback;
}

export function createStartingCrew(
  seed: string,
  shipId: ShipId = 'vanguard',
  modularDesign?: ModularShipDesign | null,
): CrewMember[] {
  const ship = getShipBlueprint(shipId, modularDesign);
  const rng = createRng(`${seed}:crew:${ship.id}`);
  const usedNames = new Set<string>();

  const crew: CrewMember[] = ship.crewArchetypes.map((archetype, idx) => {
    const species = archetype.species;
    const meta = SPECIES_META[species];
    const name = pickUniqueCrewName(species, usedNames, rng);
    const background = rng.pick(CREW_BACKGROUNDS[species]);

    const cap = archetype.maxSkillCap ?? 5;
    const baseSkills: Record<SkillKey, number> = {
      piloting: Math.min(cap, 1 + (meta.bonusSkills.piloting ?? 0)),
      mechanics: Math.min(cap, 1 + (meta.bonusSkills.mechanics ?? 0)),
      science: Math.min(cap, 1 + (meta.bonusSkills.science ?? 0)),
      medical: Math.min(cap, 1 + (meta.bonusSkills.medical ?? 0)),
      security: Math.min(cap, 1 + (meta.bonusSkills.security ?? 0)),
      diplomacy: Math.min(cap, 1 + (meta.bonusSkills.diplomacy ?? 0)),
    };
    baseSkills[archetype.focusSkill] = Math.min(
      cap,
      baseSkills[archetype.focusSkill] + 1,
    );
    if (archetype.secondarySkill) {
      baseSkills[archetype.secondarySkill] = Math.min(
        cap,
        baseSkills[archetype.secondarySkill] + 1,
      );
    }
    if (archetype.minSkills) {
      for (const [k, v] of Object.entries(archetype.minSkills)) {
        const sk = k as SkillKey;
        if (typeof v === 'number') {
          baseSkills[sk] = Math.max(baseSkills[sk], v);
        }
      }
    }

    const maxHp = archetype.maxHpOverride ?? meta.maxHp;
    const personalityTraits = pickPersonalityTraits(
      `${seed}:ptrait:${ship.id}:${idx}`,
      idx === 0 ? 2 : undefined,
    );
    const wage = computeCrewWage(baseSkills, personalityTraits);

    return {
      id: `crew_${idx}`,
      name,
      species,
      background,
      alive: true,
      hp: maxHp,
      maxHp,
      stress: rng.int(4, 12),
      loyalty: rng.int(67, 75),
      wage,
      careerXp: Math.max(...Object.values(baseSkills)) >= 4 ? 40 : 15,
      skills: baseSkills,
      xp: {
        piloting: 0,
        mechanics: 0,
        science: 0,
        medical: 0,
        security: 0,
        diplomacy: 0,
      },
      station: archetype.station,
      quirks: [],
      traits: archetype.trait ? [archetype.trait] : [],
      personalityTraits,
      hiddenTrait: null,
      hiddenTraitRevealed: true,
      portraitSeed: `${seed}:p:${ship.id}:${idx}:${species}`,
      relationships: [],
    };
  });

  // Establish initial bond and mild clash safely regardless of crew size (3, 4, or 5)
  if (crew.length >= 2) {
    crew[0].relationships.push({
      targetId: crew[1].id,
      type: 'bond',
      label: 'Old Survey Partners (+7% together)',
    });
    crew[1].relationships.push({
      targetId: crew[0].id,
      type: 'bond',
      label: 'Old Survey Partners (+7% together)',
    });
  }
  if (crew.length >= 4) {
    crew[2].relationships.push({
      targetId: crew[3].id,
      type: 'clash',
      label: 'Protocol Rivals (-5% if stressed)',
    });
    crew[3].relationships.push({
      targetId: crew[2].id,
      type: 'clash',
      label: 'Protocol Rivals (-5% if stressed)',
    });
  }

  return crew;
}

export function createRecruitCrew(
  seed: string,
  count: number,
  existingNames: string[] = [],
  stationType?: StationTypeId,
): CrewMember {
  const rng = createRng(
    `${seed}:recruit:${count}:${stationType ?? 'field'}`,
  );
  const stDef = stationType ? getStationTypeDef(stationType) : null;
  const allSpecies: SpeciesKey[] = [
    'Terran',
    'Vaelor',
    'Kethri',
    'Solari',
    'Orin-Synth',
  ];
  const species =
    stDef && rng.chance(0.7)
      ? rng.pick(stDef.preferredSpecies)
      : rng.pick(allSpecies);
  const meta = SPECIES_META[species];
  const used = new Set(existingNames);
  const name = pickUniqueCrewName(species, used, rng);
  const background = rng.pick(CREW_BACKGROUNDS[species]);

  const skills: Record<SkillKey, number> = {
    piloting: Math.min(5, 1 + (meta.bonusSkills.piloting ?? 0) + rng.int(0, 1)),
    mechanics: Math.min(
      5,
      1 + (meta.bonusSkills.mechanics ?? 0) + rng.int(0, 1),
    ),
    science: Math.min(5, 1 + (meta.bonusSkills.science ?? 0) + rng.int(0, 1)),
    medical: Math.min(5, 1 + (meta.bonusSkills.medical ?? 0) + rng.int(0, 1)),
    security: Math.min(5, 1 + (meta.bonusSkills.security ?? 0) + rng.int(0, 1)),
    diplomacy: Math.min(
      5,
      1 + (meta.bonusSkills.diplomacy ?? 0) + rng.int(0, 1),
    ),
  };

  // Boost station specialty skills so each station feels meaningfully distinct
  if (stDef && stDef.preferredSkills.length > 0) {
    const specialty = rng.pick(stDef.preferredSkills);
    skills[specialty] = Math.min(5, Math.max(3, skills[specialty] + 1));
  }

  const personalityTraits = pickPersonalityTraits(
    `${seed}:recpt:${count}:${stationType ?? 'field'}`,
  );
  const wage = computeCrewWage(skills, personalityTraits);

  let hiddenTrait: HiddenTraitId | null = null;
  if (stDef && stDef.hiddenTraitChance > 0 && rng.chance(stDef.hiddenTraitChance)) {
    hiddenTrait = rng.pick(HIDDEN_TRAIT_LIST);
  }

  const loyaltyRange = stDef ? stDef.startingLoyaltyRange : [65, 75];
  const loyalty = rng.int(loyaltyRange[0], loyaltyRange[1]);

  // Default starting station based on highest skill
  const bestSkill = (Object.keys(skills) as SkillKey[]).sort(
    (a, b) => skills[b] - skills[a],
  )[0];
  const defaultStation: StationKey =
    bestSkill === 'piloting'
      ? 'helm'
      : bestSkill === 'mechanics'
        ? 'propulsion'
        : bestSkill === 'science'
          ? 'sensors'
          : bestSkill === 'medical'
            ? 'medbay'
            : 'lab';

  return {
    id: `crew_r_${count}_${rng.int(100, 999)}`,
    name,
    species,
    background,
    alive: true,
    hp: meta.maxHp,
    maxHp: meta.maxHp,
    stress: rng.int(8, 20),
    loyalty,
    wage,
    careerXp: Math.max(...Object.values(skills)) >= 4 ? 30 : 10,
    skills,
    xp: {
      piloting: 0,
      mechanics: 0,
      science: 0,
      medical: 0,
      security: 0,
      diplomacy: 0,
    },
    station: defaultStation,
    quirks: [],
    traits: [],
    personalityTraits,
    hiddenTrait,
    hiddenTraitRevealed: !hiddenTrait,
    portraitSeed: `${seed}:rp:${count}:${name}:${species}`,
    relationships: [],
  };
}

export function generateStationRecruitPool(
  seed: string,
  sector: number,
  nodeId: string,
  visitTurn: number,
  stationType: StationTypeId,
  existingNames: string[],
): StationRecruitOffer[] {
  const rng = createRng(`${seed}:stpool:s${sector}:${nodeId}:t${visitTurn}`);
  const stDef = getStationTypeDef(stationType);
  const count = rng.int(2, 4);
  const usedNames = [...existingNames];
  const offers: StationRecruitOffer[] = [];

  for (let i = 0; i < count; i++) {
    const crew = createRecruitCrew(
      `${seed}:${nodeId}:${visitTurn}`,
      i + sector * 10 + visitTurn,
      usedNames,
      stationType,
    );
    usedNames.push(crew.name);

    // Guarantee at least 1 dedicated Hacker Specialist at Research Stations & Frontier Havens
    // so any vessel (including Bulwark) can hire strong Relic Site hackers!
    if (
      i === 0 &&
      (stationType === 'research_station' || stationType === 'frontier_haven')
    ) {
      crew.skills.science = Math.max(
        crew.skills.science,
        stationType === 'research_station' ? rng.int(3, 4) : 3,
      );
      const hackTrait: PersonalityTraitId =
        stationType === 'research_station'
          ? rng.chance(0.7)
            ? 'methodical'
            : 'reckless'
          : rng.chance(0.65)
            ? 'reckless'
            : 'methodical';
      if (!crew.personalityTraits.includes(hackTrait)) {
        crew.personalityTraits = [
          hackTrait,
          ...crew.personalityTraits.filter(
            (t) => t !== 'methodical' && t !== 'reckless',
          ),
        ].slice(0, 2);
      }
      crew.background =
        stationType === 'research_station'
          ? 'Vault Intrusion Analyst'
          : 'Black-Ice Codebreaker';
      crew.station = 'sensors';
      if (stationType === 'research_station' || rng.chance(0.5)) {
        crew.traits = [
          ...(crew.traits ?? []),
          {
            id: 'hacking',
            label: 'Hacking',
            description: '+4 Breach Power, +8 Breach Integrity & +15% EWAR decryption.',
          },
        ];
      }
      crew.wage = computeCrewWage(crew.skills, crew.personalityTraits);
    }

    const skillSum = Object.values(crew.skills).reduce((a, b) => a + b, 0);
    const maxSk = Math.max(...Object.values(crew.skills));
    const basePrice = 12 + (skillSum - 8) * 1.6 + Math.max(0, maxSk - 2) * 5;
    const hireCost = Math.max(
      8,
      Math.round(basePrice * stDef.hirePriceMult + rng.int(-2, 3)),
    );

    // Frontier/trade recruits with potential hidden traits start unverified until checked
    const needsVerification =
      stationType === 'frontier_haven' || Boolean(crew.hiddenTrait);

    offers.push({
      id: `offer_${nodeId}_${visitTurn}_${i}`,
      crew: {
        ...crew,
        hiddenTraitRevealed: !needsVerification,
      },
      hireCost,
      backgroundChecked: !needsVerification,
      hired: false,
    });
  }

  return offers;
}

export function calculateSkillCheck(
  crew: CrewMember[],
  systems: ShipSystems,
  skill: SkillKey,
  difficulty: number,
  assistOn: boolean,
  shipId?: ShipId,
  choiceTags?: ChoiceMoralTag[],
  modularDesign?: ModularShipDesign | null,
): {
  bestCrew: CrewMember | null;
  chance: number;
  bonusText: string;
} {
  const living = crew.filter((c) => c.alive);
  if (living.length === 0) {
    return {bestCrew: null, chance: 15, bonusText: 'No living crew'};
  }

  const isRisky = Boolean(choiceTags?.includes('risky') || difficulty >= 3);

  let best = living[0];
  let bestEffective = -999;

  for (const member of living) {
    let score = member.skills[skill] * 14;
    const stationMeta = STATION_META[member.station];
    if (stationMeta.skill === skill) score += 10;

    // Specialist Trait bonuses
    const traits = member.traits ?? [];
    if (
      skill === 'science' &&
      traits.some((t) => t.id === 'hacking' || t.id === 'science_specialist')
    ) {
      score += 12;
    }
    if (skill === 'security' && traits.some((t) => t.id === 'weapons_focus')) {
      score += 12;
    }
    if (skill === 'piloting' && traits.some((t) => t.id === 'ace_pilot')) {
      score += 10;
    }

    // Personality Trait bonuses
    const pTraits = member.personalityTraits ?? [];
    if (isRisky && pTraits.includes('brave')) {
      score += 5;
    }
    if (skill === 'security' && pTraits.includes('hothead')) {
      score += 10;
    }
    if (pTraits.includes('loner') && member.station !== 'unassigned') {
      const stationMates = living.filter(
        (other) => other.id !== member.id && other.station === member.station,
      );
      if (stationMates.length === 0) {
        score += 5;
      }
    }

    const hasAliveBond = member.relationships.some(
      (r) =>
        r.type === 'bond' &&
        living.some((other) => other.id === r.targetId),
    );
    if (hasAliveBond) score += 7;
    if (member.stress >= 70) score -= 14;
    else if (member.stress >= 45) score -= 6;
    if (skill === 'diplomacy' && member.quirks.includes('paranoia')) {
      score -= 10;
    }
    if (
      member.quirks.includes('insubordination') &&
      member.relationships.some(
        (r) =>
          r.type === 'clash' &&
          living.some((other) => other.id === r.targetId),
      )
    ) {
      score -= 8;
    }

    if (score > bestEffective) {
      bestEffective = score;
      best = member;
    }
  }

  let systemBonus = 0;
  if (skill === 'science' || skill === 'medical') {
    systemBonus = (systems.lab - 1) * 9;
  } else if (skill === 'piloting' || skill === 'mechanics') {
    systemBonus = (systems.propulsion - 1) * 8;
  } else if (skill === 'security') {
    systemBonus = (systems.shields - 1) * 9;
  } else if (skill === 'diplomacy') {
    systemBonus = (systems.sensors - 1) * 6;
  }

  let synergyBonus = 0;
  if (shipId === 'tessera' && modularDesign && skill === 'science') {
    synergyBonus = computeModularDesignStats(modularDesign).scienceHackBonusPct;
  }

  const assistBonus = assistOn ? 14 : 0;
  const rawChance =
    44 +
    bestEffective +
    systemBonus +
    synergyBonus +
    assistBonus -
    difficulty * 15;
  const chance = Math.max(12, Math.min(96, Math.round(rawChance)));

  const bonusParts: string[] = [
    `${best.name.split(' ')[0]} Lv${best.skills[skill]}`,
  ];
  if (best.loyalty >= 80) bonusParts.push('Heroic 35%');
  if (best.loyalty < 30 && isRisky) bonusParts.push('Low Loyalty!');
  if (synergyBonus > 0) bonusParts.push(`Oracle +${synergyBonus}%`);
  if (systemBonus > 0) bonusParts.push(`Sys +${systemBonus}%`);
  if (assistOn) bonusParts.push('Assist +14%');

  return {
    bestCrew: best,
    chance,
    bonusText: bonusParts.join(' · '),
  };
}

export function pickEnemyIntent(
  archetype: ContactArchetype,
  enemyAttack: number,
  enemyShields: number,
  enemyMaxShields: number,
  turn: number,
  seed: string,
  isMultiEnemy = false,
  enemyWeapons?: EnemyWeaponSlot[],
  scrambledTurns = 0,
  enemyContext?: {
    templateId?: string;
    name?: string;
    combatArchetypeLabel?: string;
    hasActivePlayerDrones?: boolean;
  },
): EnemyIntent {
  const rng = createRng(`${seed}:intent:${archetype}:${turn}`);
  const roll = rng.next();
  const targetRoll = rng.next();
  const missileWpn = enemyWeapons?.find((w) => w.isMissile);
  const droneWpn = enemyWeapons?.find((w) => w.isDrone);
  const ionWpn = enemyWeapons?.find((w) => w.isIon);
  const primaryWpn = enemyWeapons?.[0];

  const targetPlayerSystem = pickEnemyTargetPlayerSystem(
    {
      templateId: enemyContext?.templateId,
      archetype,
      name: enemyContext?.name ?? '',
      combatArchetypeLabel: enemyContext?.combatArchetypeLabel,
    },
    Boolean(enemyContext?.hasActivePlayerDrones),
    targetRoll,
  );
  const tgtShort = SYSTEM_TARGET_META[targetPlayerSystem].label;

  if (
    scrambledTurns <= 0 &&
    enemyShields < enemyMaxShields &&
    turn > 1 &&
    roll < 0.22
  ) {
    return {
      type: 'recharge_shields',
      damage: 0,
      label: 'Recharging Deflector (+1 Shield)',
    };
  }

  // Missile / Torpedo / Drone / Laser authentic weapon telegraphs
  if (missileWpn && roll < 0.44) {
    const mDmg = Math.max(3, enemyAttack);
    const isTorp = roll < 0.16 && mDmg >= 5;
    return {
      type: 'attack',
      damage: isTorp ? mDmg + 1 : mDmg,
      isMissile: true,
      isTorpedo: isTorp,
      targetPlayerSystem,
      weaponName: isTorp ? 'Heavy Torpedo' : missileWpn.name,
      label: isTorp
        ? `Incoming Torpedo -> ${tgtShort} (${mDmg + 1} dmg)`
        : `Incoming Missile -> ${tgtShort} (${mDmg} dmg)`,
    };
  }
  if (droneWpn && roll < 0.56) {
    const dDmg = Math.max(2, enemyAttack);
    return {
      type: 'attack',
      damage: dDmg,
      isDrone: true,
      targetPlayerSystem,
      weaponName: droneWpn.name,
      label: `Incoming Drone -> ${tgtShort} (${dDmg} dmg)`,
    };
  }

  if (roll < 0.6 || scrambledTurns > 0) {
    const wName = primaryWpn?.name ?? 'Plasma Volley';
    return {
      type: 'attack',
      damage: enemyAttack,
      isMissile: Boolean(primaryWpn?.isMissile),
      isDrone: Boolean(primaryWpn?.isDrone),
      targetPlayerSystem,
      weaponName: wName,
      label:
        archetype === 'barnacle'
          ? `Bio-Acid Spit -> ${tgtShort} (${enemyAttack} dmg)`
          : archetype === 'phaseloom'
            ? `Harmonic Lance -> ${tgtShort} (${enemyAttack} dmg)`
            : `${wName} -> ${tgtShort} (${enemyAttack} dmg)`,
    };
  }

  if (roll < 0.8) {
    const heavy = enemyAttack + (isMultiEnemy ? 1 : 2);
    const isHeavyMsl = Boolean(missileWpn && rng.chance(0.5));
    return {
      type: 'heavy_attack',
      damage: heavy,
      isMissile: isHeavyMsl,
      isTorpedo: isHeavyMsl,
      targetPlayerSystem,
      weaponName: isHeavyMsl ? 'Heavy Torpedo' : primaryWpn?.name,
      label:
        archetype === 'barnacle'
          ? `Crushing Ram -> ${tgtShort} (${heavy} dmg)`
          : isHeavyMsl
            ? `Incoming Torpedo -> ${tgtShort} (${heavy} dmg)`
            : `Overcharged ${primaryWpn?.name ?? 'Heavy Beam'} -> ${tgtShort} (${heavy} dmg)`,
    };
  }

  const targetSys: 'weapons' | 'shields' | 'engines' =
    targetPlayerSystem === 'weapons' ||
    targetPlayerSystem === 'shields' ||
    targetPlayerSystem === 'engines'
      ? targetPlayerSystem
      : rng.pick(['weapons', 'shields', 'engines'] as const);
  const dmg = Math.max(isMultiEnemy ? 2 : 3, enemyAttack - 1);
  return {
    type: 'disable_system',
    damage: dmg,
    targetSystem: targetSys,
    targetPlayerSystem: targetSys,
    isIon: true,
    weaponName: ionWpn?.name ?? 'Ion Disruptor',
    label: `${ionWpn?.name ?? 'Ion Disruptor'} -> ${SYSTEM_TARGET_META[targetSys].label} (${dmg} dmg + Disable)`,
  };
}

interface EnemyArchetypeBase {
  enemyTypeTag: EnemyTypeTag;
  baseName: string;
  subtitle: string;
  baseHull: number;
  baseAttack: number;
  shieldsForSector: (sector: number, isMulti: boolean) => number;
}

const ENEMY_ARCHETYPE_BASE: Record<ContactArchetype, EnemyArchetypeBase> = {
  corsair: {
    enemyTypeTag: 'ELECTRONIC',
    baseName: 'Rift Corsair Skiff',
    subtitle: 'Electronic Raider // Susceptible to EWAR & Bribes',
    baseHull: 20,
    baseAttack: 5,
    shieldsForSector: (sector, isMulti) =>
      isMulti ? (sector >= 3 ? 2 : 1) : sector >= 2 ? 2 : 1,
  },
  drone: {
    enemyTypeTag: 'ELECTRONIC',
    baseName: 'Archon Sentinel Drone',
    subtitle: 'Autonomous Precursor Unit // Heavy Deflectors',
    baseHull: 22,
    baseAttack: 6,
    shieldsForSector: (sector, isMulti) =>
      isMulti ? (sector >= 2 ? 2 : 1) : sector >= 3 ? 3 : 2,
  },
  barnacle: {
    enemyTypeTag: 'ORGANIC',
    baseName: 'Void Barnacle Drifter',
    subtitle: 'Organic Bio-Shell // Resists EWAR, Weak Shields',
    baseHull: 18,
    baseAttack: 4.5,
    shieldsForSector: (sector, isMulti) =>
      isMulti ? 0 : sector >= 3 ? 1 : 0,
  },
  phaseloom: {
    enemyTypeTag: 'ORGANIC',
    baseName: 'Phase-Loom Entity',
    subtitle: 'Organic Spatial Construct // Resists EWAR, Diplomatic',
    baseHull: 23,
    baseAttack: 5.5,
    shieldsForSector: (sector, isMulti) =>
      isMulti ? 1 : sector >= 2 ? 2 : 1,
  },
};

export function createCombatEnemy(
  spec: EncounterEnemySpec,
  index: number,
  totalCount: number,
  duplicateNumber: number | null,
  sector: number,
  seed: string,
  turnStamp: number,
  voyageDifficulty: VoyageDifficulty = DEFAULT_VOYAGE_DIFFICULTY,
): CombatEnemy {
  const base = ENEMY_ARCHETYPE_BASE[spec.archetype];
  const isMulti = totalCount > 1;
  const diffScale = getSectorDifficultyScaling(sector, voyageDifficulty);
  const diffProfile = getDifficultyProfile(voyageDifficulty);
  // Sectors 1-3 use a simpler linear ramp; still scale by the voyage profile.
  const hullSectorScale =
    sector <= 3
      ? (1 + (sector - 1) * 0.22) * diffProfile.enemyHullMult
      : diffScale.enemyHullScale;
  const atkSectorScale =
    sector <= 3
      ? (1 + (sector - 1) * 0.22) * diffProfile.enemyAttackMult
      : diffScale.enemyAttackScale;
  // Keep multi-ship encounters fair & tactical for all vessels
  const defaultHullMult = totalCount >= 3 ? 0.54 : isMulti ? 0.65 : 1.0;
  const defaultAtkMult = totalCount >= 3 ? 0.52 : isMulti ? 0.62 : 1.0;

  const hullMult = spec.hullScale ?? defaultHullMult;
  const atkMult = spec.attackScale ?? defaultAtkMult;

  const maxHull = Math.max(
    8,
    Math.round(base.baseHull * hullSectorScale * hullMult),
  );
  const maxShields =
    spec.shieldsOverride !== undefined
      ? Math.max(0, spec.shieldsOverride)
      : base.shieldsForSector(sector, isMulti);
  const attack = Math.max(
    2,
    Math.round(base.baseAttack * atkSectorScale * atkMult),
  );

  const rawName = spec.name ?? base.baseName;
  const name =
    !spec.name && duplicateNumber !== null
      ? `${rawName} #${duplicateNumber}`
      : rawName;

  const id = `enemy_${turnStamp}_${index}_${spec.archetype}`;
  const scrapReward = isMulti
    ? 11 + sector * 4
    : 18 + sector * 7;
  const scoreReward = isMulti ? 165 : 270;
  const profile = generateEnemyCombatProfile(
    spec.archetype,
    sector,
    maxShields,
    attack,
    `${seed}:${turnStamp}:${id}`,
  );
  const baseEvade =
    spec.archetype === 'corsair'
      ? 14
      : spec.archetype === 'phaseloom'
        ? 18
        : spec.archetype === 'drone'
          ? 10
          : 6;

  const templateId = resolveEnemyTemplateId({
    archetype: spec.archetype,
    name,
    combatArchetypeLabel: profile.archetypeLabel,
    hasPointDefense:
      spec.hasPointDefense !== undefined
        ? spec.hasPointDefense
        : Boolean(profile.hasPointDefense),
    hasDefenseDrone:
      spec.hasDefenseDrone !== undefined
        ? spec.hasDefenseDrone
        : Boolean(profile.hasDefenseDrone),
  });
  const tplDef = getEnemyTemplate(templateId);
  const isLeader = isMulti ? index === 0 : tplDef.defaultIsLeader;

  const builtEnemy: CombatEnemy = {
    id,
    templateId,
    isLeader,
    archetype: spec.archetype,
    enemyTypeTag: base.enemyTypeTag,
    name,
    subtitle: spec.subtitle ?? base.subtitle,
    combatArchetypeLabel: profile.archetypeLabel,
    hull: maxHull,
    maxHull,
    shields: maxShields,
    maxShields,
    attack,
    evasion: baseEvade,
    reactorPower: profile.reactorPower,
    powerBreakdown: profile.powerBreakdown,
    weapons: profile.weapons,
    hasPointDefense:
      spec.hasPointDefense !== undefined
        ? spec.hasPointDefense
        : Boolean(profile.hasPointDefense || tplDef.hasPointDefenseDefault),
    hasDefenseDrone:
      spec.hasDefenseDrone !== undefined
        ? spec.hasDefenseDrone
        : Boolean(profile.hasDefenseDrone || tplDef.hasDefenseDroneDefault),
    subsystems: {weapons: 0, shields: 0, engines: 0},
    systemHealth: createEnemySystemHealth({
      maxHull,
      maxShields,
      hasDefenseDrone: Boolean(spec.hasDefenseDrone ?? profile.hasDefenseDrone),
      weapons: profile.weapons,
    }),
    activeEnemyDrones: [],
    jammedTurns: 0,
    burnTurns: 0,
    breachTurns: 0,
    scrambledTurns: 0,
    gravitonTurns: 0,
    hackEffect: null,
    intent: pickEnemyIntent(
      spec.archetype,
      attack,
      maxShields,
      maxShields,
      1,
      `${seed}:${turnStamp}:${id}`,
      isMulti,
      profile.weapons,
      0,
      {
        templateId,
        name,
        combatArchetypeLabel: profile.archetypeLabel,
      },
    ),
    fled: false,
    rewardClaimed: false,
    scrapReward,
    scoreReward,
  };
  builtEnemy.activeEnemyDrones = createInitialEnemyDrones(builtEnemy, sector);
  return builtEnemy;
}

function maybeExpandMultiShipFormation(
  archetype: ContactArchetype,
  sector: number,
  seed: string,
  turnStamp: number,
  voyageDifficulty: VoyageDifficulty = DEFAULT_VOYAGE_DIFFICULTY,
): {specs: EncounterEnemySpec[]; title?: string} {
  const rng = createRng(`${seed}:form:s${sector}:t${turnStamp}:${archetype}`);
  // Keep overall hostile encounter frequency unchanged, while ensuring ~38% (S1) to ~45% (S2+)
  // spawn as multi-ship formations so AoE ordnance (Void Bomb) shines!
  const baseMulti = sector >= 2 ? 0.45 : 0.38;
  const multiBoost = getDifficultyProfile(voyageDifficulty).extras.multiEnemyEncounterBoost;
  const multiChance = Math.min(0.95, baseMulti + multiBoost);
  if (!rng.chance(multiChance)) {
    return {specs: [{archetype}]};
  }

  if (archetype === 'corsair') {
    const roll = rng.next();
    if (roll < 0.45) {
      const escortCount = sector >= 2 && rng.chance(0.55) ? 2 : 1;
      const specs: EncounterEnemySpec[] = [
        {
          archetype: 'corsair',
          name: 'Corsair Raider Leader',
          hullScale: 0.72,
          attackScale: 0.65,
          hasPointDefense: rng.chance(0.35),
        },
      ];
      for (let i = 0; i < escortCount; i++) {
        specs.push({
          archetype: 'corsair',
          name: `Corsair Skiff Escort #${i + 1}`,
          hullScale: 0.46,
          attackScale: 0.48,
          shieldsOverride: sector >= 3 ? 1 : 0,
        });
      }
      return {specs, title: 'Corsair Raider Formation'};
    }
    if (roll < 0.78) {
      return {
        specs: [
          {
            archetype: 'corsair',
            name: 'Corsair Drone Carrier',
            hullScale: 0.7,
            attackScale: 0.6,
            hasDefenseDrone: true,
          },
          {
            archetype: 'corsair',
            name: 'Light Interceptor Escort',
            hullScale: 0.44,
            attackScale: 0.46,
            shieldsOverride: 1,
          },
          ...(sector >= 2
            ? [
                {
                  archetype: 'drone' as ContactArchetype,
                  name: 'Carrier Escort Drone',
                  hullScale: 0.42,
                  attackScale: 0.44,
                  shieldsOverride: 1,
                },
              ]
            : []),
        ],
        title: 'Corsair Carrier Strike Group',
      };
    }
    return {
      specs: [
        {
          archetype: 'corsair',
          name: 'Corsair Flak Leader',
          hullScale: 0.68,
          attackScale: 0.6,
          hasPointDefense: true,
        },
        {
          archetype: 'corsair',
          name: 'Skiff Wingman #1',
          hullScale: 0.44,
          attackScale: 0.46,
        },
        {
          archetype: 'corsair',
          name: 'Skiff Wingman #2',
          hullScale: 0.44,
          attackScale: 0.46,
        },
      ],
      title: 'Corsair Raider Wolfpack',
    };
  }

  if (archetype === 'drone') {
    const count = sector >= 2 && rng.chance(0.55) ? 2 : 1;
    const specs: EncounterEnemySpec[] = [
      {
        archetype: 'drone',
        name: 'Archon Command Drone',
        hullScale: 0.72,
        attackScale: 0.64,
        hasDefenseDrone: rng.chance(0.45),
      },
    ];
    for (let i = 0; i < count; i++) {
      specs.push({
        archetype: 'drone',
        name: `Archon Sentinel Escort #${i + 1}`,
        hullScale: 0.46,
        attackScale: 0.48,
        hasPointDefense: i === 0 && rng.chance(0.3),
      });
    }
    return {specs, title: 'Archon Command Wing'};
  }

  if (archetype === 'barnacle') {
    return {
      specs: [
        {
          archetype: 'barnacle',
          name: 'Void Brood Matriarch',
          hullScale: 0.72,
          attackScale: 0.62,
        },
        {
          archetype: 'barnacle',
          name: 'Bio-Shell Skimmer #1',
          hullScale: 0.45,
          attackScale: 0.46,
          shieldsOverride: 0,
        },
        ...(sector >= 2
          ? [
              {
                archetype: 'barnacle' as ContactArchetype,
                name: 'Bio-Shell Skimmer #2',
                hullScale: 0.42,
                attackScale: 0.44,
                shieldsOverride: 0,
              },
            ]
          : []),
      ],
      title: 'Void Barnacle Brood Cluster',
    };
  }

  // Phase-Loom harmonic pair
  return {
    specs: [
      {
        archetype: 'phaseloom',
        name: 'Phase-Loom Prime',
        hullScale: 0.68,
        attackScale: 0.6,
      },
      {
        archetype: 'phaseloom',
        name: 'Phase-Loom Echo',
        hullScale: 0.48,
        attackScale: 0.5,
      },
    ],
    title: 'Phase-Loom Resonance Pair',
  };
}

export function createEncounter(
  archetype: ContactArchetype,
  sector: number,
  shipId: ShipId,
  systems: ShipSystems,
  seed: string,
  turnStamp: number,
  enemySpecs?: EncounterEnemySpec[],
  encounterTitle?: string,
  modularDesign?: ModularShipDesign | null,
  customShipName?: string | null,
  voyageDifficulty: VoyageDifficulty = DEFAULT_VOYAGE_DIFFICULTY,
): ActiveEncounter {
  const ship = getShipBlueprint(shipId, modularDesign);
  const vesselName = getVesselDisplayName(shipId, customShipName, modularDesign);
  const playerMaxShields = Math.max(
    1,
    ship.stats.shields + Math.max(0, systems.shields - ship.startingSystems.shields),
  );

  let specs: EncounterEnemySpec[];
  let resolvedTitle = encounterTitle;
  if (enemySpecs && enemySpecs.length > 0) {
    specs = enemySpecs;
  } else {
    const expanded = maybeExpandMultiShipFormation(
      archetype,
      sector,
      seed,
      turnStamp,
      voyageDifficulty,
    );
    specs = expanded.specs;
    if (!resolvedTitle && expanded.title) {
      resolvedTitle = expanded.title;
    }
  }

  // Count duplicate unnamed archetypes so two corsairs become "#1" and "#2"
  const unnamedTotals: Partial<Record<ContactArchetype, number>> = {};
  for (const sp of specs) {
    if (!sp.name) {
      unnamedTotals[sp.archetype] = (unnamedTotals[sp.archetype] ?? 0) + 1;
    }
  }
  const unnamedCounters: Partial<Record<ContactArchetype, number>> = {};

  const enemies: CombatEnemy[] = specs.map((sp, idx) => {
    let dupNum: number | null = null;
    if (!sp.name && (unnamedTotals[sp.archetype] ?? 0) > 1) {
      const nextNum = (unnamedCounters[sp.archetype] ?? 0) + 1;
      unnamedCounters[sp.archetype] = nextNum;
      dupNum = nextNum;
    }
    return createCombatEnemy(
      sp,
      idx,
      specs.length,
      dupNum,
      sector,
      seed,
      turnStamp,
      voyageDifficulty,
    );
  });

  const lead = enemies[0];
  const isMulti = enemies.length > 1;
  const hasCorsair = enemies.some((e) => e.archetype === 'corsair');
  const allNegotiable = enemies.every(
    (e) => e.archetype === 'corsair' || e.archetype === 'phaseloom',
  );
  const canNegotiate = allNegotiable || (hasCorsair && !enemies.some((e) => e.archetype === 'barnacle'));
  const bribeScrapCost = hasCorsair
    ? (isMulti ? 15 : 12) + (sector - 1) * 5
    : 0;
  const negotiateDifficulty = isMulti ? 3 : lead.archetype === 'drone' ? 4 : 2;

  const groupName =
    resolvedTitle ??
    (isMulti ? `${lead.name.replace(/\s+#\d+$/, '')} Pack` : lead.name);
  const groupSubtitle = isMulti
    ? `${enemies.length} Hostile Contacts // Focus Fire or Control Targets`
    : lead.subtitle;

  const introLog = isMulti
    ? `${groupName} detected! ${enemies.length} hostile ships (${enemies.map((e) => e.name).join(' & ')}) lock onto ${vesselName}!`
    : lead.archetype === 'corsair'
      ? `${lead.name} drops stealth off ${vesselName}’s starboard arc! Weapons hot.`
      : lead.archetype === 'drone'
        ? `${lead.name} locks phosphor beams onto ${vesselName}!`
        : lead.archetype === 'barnacle'
          ? `A massive ${lead.name} lunges from the debris! Zero electronic signature detected.`
          : `A ${lead.name} unfurls organic light ribbons around ${vesselName}! Electronic warfare ineffective.`;

  return {
    archetype: lead.archetype,
    name: groupName,
    subtitle: groupSubtitle,
    enemies,
    selectedEnemyIndex: 0,
    rewardPool: {
      scrap: 0,
      fuel: 0,
      score: 0,
      missiles: 0,
      cannonAmmo: 0,
      destroyedCount: 0,
      fledCount: 0,
    },
    playerShields: playerMaxShields,
    playerMaxShields,
    playerShieldPenaltyTurns: 0,
    playerSubsystems: {weapons: 0, shields: 0, engines: 0},
    playerEvadeBoost: false,
    postEvadeBoost: false,
    fortressTurns: 0,
    firstTurnBoostActive:
      shipId === 'tessera' && modularDesign?.engines === 'havoc',
    railgunCharged: true,
    weaponCharges: {},
    deployedDrones: {},
    broadsideTurns: 0,
    cloakTurns: 0,
    decloakStrikeReady: false,
    voidBombUsedThisCombat: false,
    ambushFlatFootedTurn: false,
    stanceCooldown: 0,
    abilityCooldowns: {},
    selectedWeaponMode: 'primary',
    selectedTarget:
      shipId === 'lancer' ||
      shipId === 'specter' ||
      (shipId === 'tessera' &&
        (modularDesign?.weapons === 'oracle' ||
          modularDesign?.weapons === 'havoc'))
        ? 'weapons'
        : 'hull',
    selectedHackMode: 'lock_weapons',
    weaponTargets: {},
    previousTurnTargets: {},
    incomingThreats: buildIncomingThreatsFromEnemies(enemies, 1),
    interceptionEvents: [],
    showTargetLines: true,
    bribeScrapCost,
    negotiateDifficulty,
    canNegotiate,
    turn: 1,
    log: [introLog],
  };
}
