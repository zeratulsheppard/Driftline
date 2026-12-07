import {
  DEFAULT_CAPTAIN_NAME,
  sanitizeCaptainName,
  type CaptainProfile,
} from './chapterZero';
import {
  BlueprintCollection,
  createEmptyBlueprintCollection,
  ModularShipDesign,
} from './modularShip';
import {
  CrewMember,
  ExpeditionState,
  ShipId,
  SkillKey,
  SpeciesKey,
} from '../../game/types';
import {
  DEFAULT_VOYAGE_DIFFICULTY,
  getDifficultyProfile,
  normalizeVoyageDifficulty,
  type VoyageDifficulty,
} from './difficulty';

// ============================================================================
// PILLAR 2: LOGBOOK RUN RECAP, SCORING, EXTENDED/ENDLESS SCALING & ARCHIVE
// ============================================================================

export type GameMode = 'standard' | 'extended' | 'endless';

export type RunOutcome =
  | 'victory'
  | 'destroyed'
  | 'stranded'
  | 'retired'
  | 'extended_loss';

export type TimelineCategory =
  | 'crew'
  | 'upgrade'
  | 'blueprint'
  | 'story'
  | 'combat'
  | 'danger'
  | 'exit'
  | 'milestone'
  | 'relic'
  | 'event';

export interface TimelineEntry {
  id: string;
  sector: number;
  turn: number;
  category: TimelineCategory;
  summary: string;
  eventText: string;
  choiceMade?: string;
}

export interface SectorSnapshot {
  sector: number;
  phase: 'start' | 'end';
  hull: number;
  maxHull: number;
  crewCount: number;
  scrap: number;
  fuel: number;
}

export interface UpgradeRecord {
  sector: number;
  turn: number;
  name: string;
  level: number;
  cost: number;
}

export interface CrewStartSnapshot {
  id: string;
  name: string;
  isCaptain?: boolean;
  species: SpeciesKey;
  skills: Record<SkillKey, number>;
  joinedSector: number;
  joinedTurn: number;
  hullBreachesSurvived: number;
  signalsDecoded: number;
  containersHacked?: number;
  combatsWon: number;
  heroicSaves: number;
}

export interface FallenCrewEntry {
  id: string;
  name: string;
  isCaptain?: boolean;
  species: SpeciesKey;
  background: string;
  sector: number;
  turn: number;
  causeOfDeath: string;
  epitaph: string;
  portraitSeed: string;
}

export interface DepartedCrewEntry {
  id: string;
  name: string;
  species: SpeciesKey;
  sector: number;
  reason: 'dismissed' | 'swapped' | 'deserted';
  detail: string;
}

export interface CrewRecapMember {
  id: string;
  name: string;
  isCaptain?: boolean;
  species: SpeciesKey;
  background: string;
  portraitSeed: string;
  hp: number;
  maxHp: number;
  stress: number;
  loyalty: number;
  careerXp: number;
  startSkills: Record<SkillKey, number>;
  endSkills: Record<SkillKey, number>;
  achievements: string[];
  joinedTurn: number;
}

export interface CrewAward {
  title: string;
  crewName: string;
  detail: string;
  accent: string;
}

export interface ScoreBreakdown {
  sectorsPoints: number;
  systemsPoints: number;
  wormholesPoints: number;
  blueprintsPoints: number;
  hackingPoints?: number;
  survivingCrewPoints: number;
  eventsPoints: number;
  crewLossPenalty: number;
  leftBehindPenalty: number;
  shipMultiplier: number;
  depthMultiplier: number;
  difficultyMultiplier: number;
  ironmanBonus: number;
  endlessDestructionPenalty: number;
  finalScore: number;
}

export interface RunRecapRecord {
  id: string;
  timestamp: number;
  seed: string;
  gameMode: GameMode;
  ironman: boolean;
  voyageDifficulty: VoyageDifficulty;
  outcome: RunOutcome;
  outcomeLabel: string;
  shipId: ShipId;
  shipName: string;
  shipClass: string;
  captainName?: string;
  modularDesign?: ModularShipDesign;
  sectorsCharted: number;
  deepestSector: number;
  systemsExplored: number;
  wormholesMapped: number;
  jumpsMade: number;
  blueprintsFound: number;
  playTimeSeconds: number;
  scoreBreakdown: ScoreBreakdown;
  finalScore: number;
  timeline: TimelineEntry[];
  livingCrew: CrewRecapMember[];
  fallenCrew: FallenCrewEntry[];
  departedCrew: DepartedCrewEntry[];
  crewAwards: CrewAward[];
  shipStartStats: {
    hull: number;
    shields: number;
    evasion: number;
    fuelCap: number;
    sensors: number;
    crewCap: number;
  };
  shipEndStats: {
    hull: number;
    maxHull: number;
    shields: number;
    evasion: number;
    fuelCap: number;
    sensors: number;
    crewCap: number;
  };
  upgradeHistory: UpgradeRecord[];
  sectorSnapshots: SectorSnapshot[];
  cumulativeTotals: {
    damageTaken: number;
    hullRepaired: number;
    fuelSpent: number;
    scrapSpent: number;
    blueprintsFound: number;
  };
  defeatReason?: string;
  newRecords: string[];
}

export interface ModePersonalRecords {
  mostSectors: number;
  highestScore: number;
  fewestCrewLost: number | null; // null until at least 1 completed/retired run
  fastestExitJumps: number | null;
  totalRuns: number;
  victories: number;
}

export interface MetaProgressionState {
  version: number;
  blueprints: BlueprintCollection;
  tesseraUnlockedNotified: boolean;
  customDesigns: ModularShipDesign[];
  activeDesignId: string | null;
  endlessUnlocked: boolean;
  loreCodex: string[];
  cloakEscapesTotal: number;
  combatVictoriesTotal: number;
  relicContainersHackedTotal: number;
  reduceAnimations: boolean;
  defaultWeaponTargeting: 'focus' | 'auto';
  showHitChance: boolean;
  targetingTutorialSeen: boolean;
  droneLaunchTipSeen: boolean;
  chapterZeroCompleted: boolean;
  captainProfile: CaptainProfile | null;
  unlockedManualIds: string[];
  completedShips: string[];
  unlockedShips: string[];
  records: Record<GameMode, ModePersonalRecords>;
  // Personal bests keyed by [gameMode][voyageDifficulty]. Added in meta version 3.
  recordsByDifficulty?: Record<GameMode, Record<VoyageDifficulty, ModePersonalRecords>>;
  runHistory: RunRecapRecord[]; // Last 20 runs
}

export function createEmptyRecordsByDifficulty(): Record<
  GameMode,
  Record<VoyageDifficulty, ModePersonalRecords>
> {
  const forMode = (): Record<VoyageDifficulty, ModePersonalRecords> => ({
    easy: createEmptyModeRecords(),
    medium: createEmptyModeRecords(),
    hard: createEmptyModeRecords(),
    advanced: createEmptyModeRecords(),
  });
  return {
    standard: forMode(),
    extended: forMode(),
    endless: forMode(),
  };
}

export function createEmptyModeRecords(): ModePersonalRecords {
  return {
    mostSectors: 0,
    highestScore: 0,
    fewestCrewLost: null,
    fastestExitJumps: null,
    totalRuns: 0,
    victories: 0,
  };
}

export function createInitialMetaProgression(): MetaProgressionState {
  return {
    version: 3,
    blueprints: createEmptyBlueprintCollection(),
    tesseraUnlockedNotified: false,
    customDesigns: [],
    activeDesignId: null,
    endlessUnlocked: false,
    loreCodex: [],
    cloakEscapesTotal: 0,
    combatVictoriesTotal: 0,
    relicContainersHackedTotal: 0,
    reduceAnimations: false,
    defaultWeaponTargeting: 'focus',
    showHitChance: true,
    targetingTutorialSeen: false,
    droneLaunchTipSeen: false,
    chapterZeroCompleted: false,
    captainProfile: null,
    unlockedManualIds: [],
    completedShips: [],
    unlockedShips: [],
    records: {
      standard: createEmptyModeRecords(),
      extended: createEmptyModeRecords(),
      endless: createEmptyModeRecords(),
    },
    recordsByDifficulty: createEmptyRecordsByDifficulty(),
    runHistory: [],
  };
}

export const NIGHTSHADE_CLOAK_ESCAPE_TARGET = 15;
export const SHARDWING_COMBAT_WINS_TARGET = 20;
export const HALCYON_RELIC_HACKS_TARGET = 25;

export function isAchievementShipUnlocked(
  meta: MetaProgressionState,
  shipId: ShipId,
): boolean {
  if (shipId === 'nightshade') {
    return Boolean(
      meta.unlockedShips?.includes('nightshade') ||
        meta.completedShips?.includes('wraith') ||
        (meta.cloakEscapesTotal ?? 0) >= NIGHTSHADE_CLOAK_ESCAPE_TARGET,
    );
  }
  if (shipId === 'shardwing') {
    return Boolean(
      meta.unlockedShips?.includes('shardwing') ||
        meta.completedShips?.includes('lancer') ||
        meta.completedShips?.includes('vanguard') ||
        (meta.combatVictoriesTotal ?? 0) >= SHARDWING_COMBAT_WINS_TARGET,
    );
  }
  if (shipId === 'halcyon') {
    return Boolean(
      meta.unlockedShips?.includes('halcyon') ||
        meta.completedShips?.includes('specter') ||
        (meta.relicContainersHackedTotal ?? 0) >= HALCYON_RELIC_HACKS_TARGET,
    );
  }
  return true;
}

export function evaluateShipUnlocks(meta: MetaProgressionState): {
  next: MetaProgressionState;
  newlyUnlocked: Array<'nightshade' | 'shardwing' | 'halcyon'>;
} {
  const prevUnlocked = new Set(meta.unlockedShips ?? []);
  const newlyUnlocked: Array<'nightshade' | 'shardwing' | 'halcyon'> = [];

  const nightshadeMet =
    (meta.completedShips ?? []).includes('wraith') ||
    (meta.cloakEscapesTotal ?? 0) >= NIGHTSHADE_CLOAK_ESCAPE_TARGET;
  if (nightshadeMet && !prevUnlocked.has('nightshade')) {
    prevUnlocked.add('nightshade');
    newlyUnlocked.push('nightshade');
  }

  const shardwingMet =
    (meta.combatVictoriesTotal ?? 0) >= SHARDWING_COMBAT_WINS_TARGET ||
    (meta.completedShips ?? []).includes('lancer') ||
    (meta.completedShips ?? []).includes('vanguard');
  if (shardwingMet && !prevUnlocked.has('shardwing')) {
    prevUnlocked.add('shardwing');
    newlyUnlocked.push('shardwing');
  }

  const halcyonMet =
    (meta.relicContainersHackedTotal ?? 0) >= HALCYON_RELIC_HACKS_TARGET ||
    (meta.completedShips ?? []).includes('specter');
  if (halcyonMet && !prevUnlocked.has('halcyon')) {
    prevUnlocked.add('halcyon');
    newlyUnlocked.push('halcyon');
  }

  if (newlyUnlocked.length === 0) {
    return {next: meta, newlyUnlocked: []};
  }

  return {
    next: {
      ...meta,
      unlockedShips: Array.from(prevUnlocked),
    },
    newlyUnlocked,
  };
}

// ============================================================================
// SMOOTH SOFT-CAPPED DIFFICULTY SCALING (SECTORS 1..∞)
// ============================================================================

export interface SectorDifficultyScaling {
  sector: number;
  nodeCount: number;
  worldWidth: number;
  worldHeight: number;
  minExitJumps: number;
  ghostEchoMin: number;
  ghostEchoMax: number;
  interferenceCount: number;
  enemyHullScale: number;
  enemyAttackScale: number;
  supplyScarcityMult: number;
  hazardFrequencyMult: number;
  isExtendedSector: boolean;
  isEndlessSector: boolean;
  isMilestoneSector: boolean;
  sectorTitle: string;
}

const DEEP_SECTOR_NAMES = [
  'Pale Horizon Rift',
  'Shattered Loom Expanse',
  'Null-Tide Verge',
  'Cindered Archive Drift',
  'Silent Singularity Reach',
  'Outer Cartography Edge',
  'Echoing Abyssal Basin',
  'Unwritten Starfield',
  'Collapsed Beacon Shelf',
  'Beyond-The-Map Void',
];

export function getSectorDifficultyScaling(
  sector: number,
  voyageDifficulty: VoyageDifficulty = DEFAULT_VOYAGE_DIFFICULTY,
): SectorDifficultyScaling {
  const s = Math.max(1, sector);
  const profile = getDifficultyProfile(voyageDifficulty);
  // Smooth soft-capped scaling so deep Endless sectors stay challenging & winnable
  const nodeCount = Math.min(58, 32 + (s - 1) * 6);
  const worldWidth = Math.min(3400, 2200 + (s - 1) * 260);
  const worldHeight = Math.min(2000, 1320 + (s - 1) * 140);
  const minExitJumps = Math.min(9, 3 + s);

  const baseGhostMin = s === 1 ? 0 : s === 2 ? 1 : Math.min(4, 1 + Math.floor(s / 2));
  const ghostEchoMin = Math.max(0, baseGhostMin + profile.ghostEchoBonus);
  const ghostEchoMax = Math.max(ghostEchoMin, Math.min(7, ghostEchoMin + 1));
  const baseInterference = Math.min(12, 1 + s * 2);
  const interferenceCount = Math.max(
    0,
    Math.round(baseInterference * profile.hazardMult.interference),
  );

  // Soft-capped combat scaling curve: steepens gently then flattens via log curve
  const linearPart = (s - 1) * 0.2;
  const softCapPart = s > 3 ? Math.log2(s - 1) * 0.24 : 0;
  const baseHullScale = Math.min(2.85, 1 + Math.min(0.6, linearPart) + softCapPart);
  const baseAttackScale = Math.min(2.35, 1 + Math.min(0.45, (s - 1) * 0.15) + softCapPart * 0.72);
  const enemyHullScale = Number((baseHullScale * profile.enemyHullMult).toFixed(2));
  const enemyAttackScale = Number((baseAttackScale * profile.enemyAttackMult).toFixed(2));
  const supplyScarcityMult = s >= 4 ? Math.max(0.65, 1 - (s - 3) * 0.06) : 1.0;
  const hazardFrequencyMult = profile.hazardMult.frequency;

  const isMilestoneSector = s >= 5 && s % 5 === 0;
  let sectorTitle =
    s === 1
      ? 'Sector I // Outer Drift Verge'
      : s === 2
        ? 'Sector II // Shattered Filament'
        : s === 3
          ? 'Sector III // Abyssal Threshold'
          : `Sector ${s} // ${DEEP_SECTOR_NAMES[(s - 4) % DEEP_SECTOR_NAMES.length]}`;
  if (isMilestoneSector) {
    sectorTitle = `Sector ${s} ★ // Milestone Convergence`;
  }

  return {
    sector: s,
    nodeCount,
    worldWidth,
    worldHeight,
    minExitJumps,
    ghostEchoMin,
    ghostEchoMax,
    interferenceCount,
    enemyHullScale,
    enemyAttackScale,
    supplyScarcityMult,
    hazardFrequencyMult,
    isExtendedSector: s >= 4 && s <= 6,
    isEndlessSector: s >= 7,
    isMilestoneSector,
    sectorTitle,
  };
}

// ============================================================================
// EPITAPHS, SCORING, RECAP BUILDER & SHARE SUMMARY
// ============================================================================

const EPITAPH_TEMPLATES = [
  'Charted the dark so others might find the beacon home.',
  'Held their post until the last telemetry line went flat.',
  'Remembered in quiet watches and steady helm bearings.',
  'Lost beyond the drift, never forgotten in the logbook.',
  'Kept the hull together against impossible wormhole shear.',
  'Their final coordinates remain etched into the astrolab.',
];

export function generateCrewEpitaph(name: string, sector: number): string {
  let h = sector * 31;
  for (let i = 0; i < name.length; i++) {
    h = (h * 33 + name.charCodeAt(i)) >>> 0;
  }
  return EPITAPH_TEMPLATES[h % EPITAPH_TEMPLATES.length];
}

export function getShipScoreMultiplier(shipId: ShipId): number {
  if (shipId === 'wraith' || shipId === 'specter' || shipId === 'nightshade') {
    return 1.2;
  }
  if (shipId === 'tessera') return 1.15;
  if (shipId === 'shardwing' || shipId === 'halcyon') return 1.05;
  if (shipId === 'bulwark') return 0.95;
  return 1.0;
}

export function calculateRunScoreBreakdown(
  state: ExpeditionState,
  outcome: RunOutcome,
): ScoreBreakdown {
  const sectorsCharted =
    outcome === 'victory' || outcome === 'retired'
      ? state.sector
      : Math.max(0, state.sector - 1);
  const livingCrew = state.crew.filter((c) => c.alive).length;
  const blueprintsFound = state.cumulativeTotals?.blueprintsFound ?? 0;

  const sectorsPoints = sectorsCharted * 650;
  const systemsPoints = (state.stats.systemsExplored ?? 0) * 75;
  const wormholesPoints = (state.stats.wormholesMapped ?? 0) * 45;
  const blueprintsPoints = blueprintsFound * 260;
  const hackingPoints =
    (state.stats.containersCracked ?? 0) * 110 +
    (state.stats.relicSitesFound ?? 0) * 65;
  const survivingCrewPoints = livingCrew * 180;
  const eventsPoints = (state.stats.eventsResolved ?? 0) * 60;

  const crewLossPenalty = (state.stats.crewLost ?? 0) * 220;
  const leftBehindPenalty =
    (state.leftBehindCrew ?? []).filter((r) => !r.reunited).length * 90;

  const rawSubtotal = Math.max(
    100,
    sectorsPoints +
      systemsPoints +
      wormholesPoints +
      blueprintsPoints +
      hackingPoints +
      survivingCrewPoints +
      eventsPoints -
      crewLossPenalty -
      leftBehindPenalty,
  );

  const shipMultiplier = getShipScoreMultiplier(state.shipId);
  const depthMultiplier = Number(
    (1 + Math.max(0, sectorsCharted - 1) * 0.08).toFixed(2),
  );
  const difficultyProfile = getDifficultyProfile(state.voyageDifficulty);
  const difficultyMultiplier = difficultyProfile.scoreMult;
  const multiplied = Math.round(
    rawSubtotal * shipMultiplier * depthMultiplier * difficultyMultiplier,
  );

  // Ironman bonus multiplies with (not adds to) the difficulty multiplier.
  const ironmanBonus = state.ironman ? Math.round(multiplied * 0.25) : 0;
  const endlessDestructionPenalty =
    state.gameMode === 'endless' &&
    (outcome === 'destroyed' || outcome === 'stranded')
      ? Math.round(multiplied * 0.1)
      : 0;

  const finalScore = Math.max(
    state.score,
    multiplied + ironmanBonus - endlessDestructionPenalty,
  );

  return {
    sectorsPoints,
    systemsPoints,
    wormholesPoints,
    blueprintsPoints,
    hackingPoints,
    survivingCrewPoints,
    eventsPoints,
    crewLossPenalty,
    leftBehindPenalty,
    shipMultiplier,
    depthMultiplier,
    difficultyMultiplier,
    ironmanBonus,
    endlessDestructionPenalty,
    finalScore,
  };
}

export function formatOutcomeLabel(
  outcome: RunOutcome,
  sector: number,
): string {
  switch (outcome) {
    case 'victory':
      return 'Voyage Complete';
    case 'retired':
      return `Retired Safely (Sector ${sector})`;
    case 'extended_loss':
      return `Completed + Lost in Extended Voyage, Sector ${sector}`;
    case 'stranded':
      return `Stranded in Deep Void (Sector ${sector})`;
    case 'destroyed':
    default:
      return `Ship Destroyed (Sector ${sector})`;
  }
}

export function computeCrewAwards(
  living: CrewRecapMember[],
  allCrew: CrewMember[],
): CrewAward[] {
  const awards: CrewAward[] = [];
  if (living.length === 0) return awards;

  const mvp = [...living].sort((a, b) => b.careerXp - a.careerXp)[0];
  if (mvp) {
    awards.push({
      title: 'Voyage MVP',
      crewName: mvp.name,
      detail: `${mvp.careerXp} Career XP · Loyalty ${mvp.loyalty}`,
      accent: '#22d3ee',
    });
  }

  const battleHardened = [...living].sort(
    (a, b) =>
      b.achievements.length - a.achievements.length ||
      b.endSkills.security - a.endSkills.security,
  )[0];
  if (battleHardened) {
    awards.push({
      title: 'Most Battle-Hardened',
      crewName: battleHardened.name,
      detail:
        battleHardened.achievements[0] ??
        `Security Lv.${battleHardened.endSkills.security}`,
      accent: '#fb7185',
    });
  }

  const mostStressed = [...living].sort((a, b) => b.stress - a.stress)[0];
  if (mostStressed) {
    awards.push({
      title: 'Most Stressed',
      crewName: mostStressed.name,
      detail: `${mostStressed.stress}% final stress — earned Shore Leave!`,
      accent: '#f59e0b',
    });
  }

  const longest = [...living].sort((a, b) => a.joinedTurn - b.joinedTurn)[0];
  if (longest && allCrew.length > 0) {
    awards.push({
      title: 'Longest Serving',
      crewName: longest.name,
      detail: `Aboard since Turn ${longest.joinedTurn} (${longest.species})`,
      accent: '#34d399',
    });
  }

  return awards;
}

export function buildRunRecap(
  state: ExpeditionState,
  outcome: RunOutcome,
  shipName: string,
  shipClass: string,
  endShipStats: RunRecapRecord['shipEndStats'],
  currentRecords: ModePersonalRecords,
): RunRecapRecord {
  const breakdown = calculateRunScoreBreakdown(state, outcome);
  const sectorsCharted =
    outcome === 'victory' || outcome === 'retired'
      ? state.sector
      : Math.max(0, state.sector - 1);

  const livingCrew: CrewRecapMember[] = state.crew
    .filter((c) => c.alive)
    .map((c) => {
      const snap = state.crewStartSnapshots?.[c.id];
      const achievements: string[] = [];
      if (snap) {
        if (snap.heroicSaves > 0) {
          achievements.push(`${snap.heroicSaves} Heroic Save${snap.heroicSaves > 1 ? 's' : ''}`);
        }
        if (snap.combatsWon > 0) {
          achievements.push(`${snap.combatsWon} Combat Victories`);
        }
        if (snap.signalsDecoded > 0) {
          achievements.push(`${snap.signalsDecoded} Signals Decoded`);
        }
        if ((snap.containersHacked ?? 0) > 0) {
          achievements.push(`${snap.containersHacked} Vaults Breached`);
        }
        if (snap.hullBreachesSurvived > 0) {
          achievements.push(`Survived ${snap.hullBreachesSurvived} Near-Death Crisis`);
        }
      }
      if (c.loyalty >= 85) achievements.push('Devoted Veteran');
      return {
        id: c.id,
        name: c.name,
        isCaptain: Boolean(c.isCaptain),
        species: c.species,
        background: c.background,
        portraitSeed: c.portraitSeed,
        hp: c.hp,
        maxHp: c.maxHp,
        stress: c.stress,
        loyalty: c.loyalty,
        careerXp: c.careerXp ?? 0,
        startSkills: snap ? {...snap.skills} : {...c.skills},
        endSkills: {...c.skills},
        achievements,
        joinedTurn: snap?.joinedTurn ?? 1,
      };
    });

  const crewAwards = computeCrewAwards(livingCrew, state.crew);

  // Detect NEW RECORD! tags
  const newRecords: string[] = [];
  if (breakdown.finalScore > currentRecords.highestScore) {
    newRecords.push('Highest Score');
  }
  if (sectorsCharted > currentRecords.mostSectors) {
    newRecords.push('Most Sectors Charted');
  }
  const isCompletedOrRetired =
    outcome === 'victory' ||
    outcome === 'retired' ||
    outcome === 'extended_loss';
  if (
    isCompletedOrRetired &&
    (currentRecords.fewestCrewLost === null ||
      state.stats.crewLost < currentRecords.fewestCrewLost)
  ) {
    newRecords.push('Fewest Crew Lost');
  }
  const jumpsMade = state.shipJumpCounter ?? Math.max(0, state.turn - 1);
  if (
    state.sector >= 1 &&
    state.fastestSectorExitJumps !== undefined &&
    state.fastestSectorExitJumps !== null &&
    (currentRecords.fastestExitJumps === null ||
      state.fastestSectorExitJumps < currentRecords.fastestExitJumps)
  ) {
    newRecords.push('Fastest Exit Found');
  }

  const resolvedCaptainName = sanitizeCaptainName(
    state.captainName ??
      state.crew.find((c) => c.isCaptain)?.name ??
      state.fallenCrew?.find((f) => f.isCaptain)?.name ??
      state.crew[0]?.name,
    DEFAULT_CAPTAIN_NAME,
  );

  return {
    id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    seed: state.seed,
    gameMode: state.gameMode ?? 'standard',
    ironman: Boolean(state.ironman),
    voyageDifficulty: normalizeVoyageDifficulty(state.voyageDifficulty),
    outcome,
    outcomeLabel: formatOutcomeLabel(outcome, state.sector),
    shipId: state.shipId,
    shipName,
    shipClass,
    captainName: resolvedCaptainName,
    modularDesign: state.modularDesign
      ? {...state.modularDesign}
      : undefined,
    sectorsCharted,
    deepestSector: state.sector,
    systemsExplored: state.stats.systemsExplored,
    wormholesMapped: state.stats.wormholesMapped,
    jumpsMade,
    blueprintsFound: state.cumulativeTotals?.blueprintsFound ?? 0,
    playTimeSeconds: Math.round(state.playTimeSeconds ?? 0),
    scoreBreakdown: breakdown,
    finalScore: breakdown.finalScore,
    timeline: [...(state.runTimeline ?? [])],
    livingCrew,
    fallenCrew: [...(state.fallenCrew ?? [])],
    departedCrew: [...(state.departedCrew ?? [])],
    crewAwards,
    shipStartStats: state.shipStartStats ?? {
      hull: state.resources.maxHull,
      shields: state.systems.shields,
      evasion: 10,
      fuelCap: state.resources.maxFuel,
      sensors: state.systems.sensors,
      crewCap: 5,
    },
    shipEndStats: endShipStats,
    upgradeHistory: [...(state.upgradeHistory ?? [])],
    sectorSnapshots: [...(state.sectorSnapshots ?? [])],
    cumulativeTotals: state.cumulativeTotals ?? {
      damageTaken: 0,
      hullRepaired: 0,
      fuelSpent: 0,
      scrapSpent: 0,
      blueprintsFound: 0,
    },
    defeatReason: state.stats.defeatReason,
    newRecords,
  };
}

export function updateMetaWithCompletedRun(
  meta: MetaProgressionState,
  recap: RunRecapRecord,
  fastestExitJumps?: number | null,
): MetaProgressionState {
  const mode = recap.gameMode;
  const prevRec = meta.records[mode] ?? createEmptyModeRecords();
  const wonOrRetired =
    recap.outcome === 'victory' ||
    recap.outcome === 'retired' ||
    recap.outcome === 'extended_loss';

  const nextRec: ModePersonalRecords = {
    mostSectors: Math.max(prevRec.mostSectors, recap.sectorsCharted),
    highestScore: Math.max(prevRec.highestScore, recap.finalScore),
    fewestCrewLost: wonOrRetired
      ? prevRec.fewestCrewLost === null
        ? recap.fallenCrew.length
        : Math.min(prevRec.fewestCrewLost, recap.fallenCrew.length)
      : prevRec.fewestCrewLost,
    fastestExitJumps:
      typeof fastestExitJumps === 'number' && fastestExitJumps > 0
        ? prevRec.fastestExitJumps === null
          ? fastestExitJumps
          : Math.min(prevRec.fastestExitJumps, fastestExitJumps)
        : prevRec.fastestExitJumps,
    totalRuns: prevRec.totalRuns + 1,
    victories: prevRec.victories + (wonOrRetired ? 1 : 0),
  };

  const nextHistory = [recap, ...(meta.runHistory ?? [])].slice(0, 20);
  const reachedHorizon =
    recap.outcome === 'victory' ||
    recap.outcome === 'extended_loss' ||
    recap.sectorsCharted >= 3;
  const endlessUnlocked = meta.endlessUnlocked || reachedHorizon;

  const completedShipsSet = new Set(meta.completedShips ?? []);
  if (reachedHorizon) {
    completedShipsSet.add(recap.shipId);
  }

  // Update per-difficulty records keyed by [mode][voyageDifficulty].
  const diff = normalizeVoyageDifficulty(recap.voyageDifficulty);
  const existingByDiff = meta.recordsByDifficulty ?? createEmptyRecordsByDifficulty();
  const prevByDiff = existingByDiff[mode]?.[diff] ?? createEmptyModeRecords();
  const nextByDiff: ModePersonalRecords = {
    mostSectors: Math.max(prevByDiff.mostSectors, recap.sectorsCharted),
    highestScore: Math.max(prevByDiff.highestScore, recap.finalScore),
    fewestCrewLost: wonOrRetired
      ? prevByDiff.fewestCrewLost === null
        ? recap.fallenCrew.length
        : Math.min(prevByDiff.fewestCrewLost, recap.fallenCrew.length)
      : prevByDiff.fewestCrewLost,
    fastestExitJumps:
      typeof fastestExitJumps === 'number' && fastestExitJumps > 0
        ? prevByDiff.fastestExitJumps === null
          ? fastestExitJumps
          : Math.min(prevByDiff.fastestExitJumps, fastestExitJumps)
        : prevByDiff.fastestExitJumps,
    totalRuns: prevByDiff.totalRuns + 1,
    victories: prevByDiff.victories + (wonOrRetired ? 1 : 0),
  };

  const updated: MetaProgressionState = {
    ...meta,
    endlessUnlocked,
    completedShips: Array.from(completedShipsSet),
    records: {
      ...meta.records,
      [mode]: nextRec,
    },
    recordsByDifficulty: {
      ...existingByDiff,
      [mode]: {
        ...existingByDiff[mode],
        [diff]: nextByDiff,
      },
    },
    runHistory: nextHistory,
  };

  return evaluateShipUnlocks(updated).next;
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function formatShareableRunSummary(recap: RunRecapRecord): string {
  const modeTag = recap.gameMode.toUpperCase();
  const ironTag = recap.ironman ? ' [IRONMAN]' : '';
  const diffTag = ` [${getDifficultyProfile(recap.voyageDifficulty).label.toUpperCase()}]`;
  const lines = [
    `=== DRIFTLINE VOYAGE LOGBOOK ===`,
    ...(recap.captainName ? [`Captain: ${recap.captainName}`] : []),
    `Vessel: ${recap.shipName} (${recap.shipClass})`,
    `Mode: ${modeTag}${diffTag}${ironTag} | Seed: ${recap.seed}`,
    `Outcome: ${recap.outcomeLabel}`,
    `Score: ${recap.finalScore.toLocaleString()} pts`,
    `Depth: Sector ${recap.deepestSector} (${recap.sectorsCharted} charted) | Systems: ${recap.systemsExplored} | Links: ${recap.wormholesMapped} | Jumps: ${recap.jumpsMade}`,
    `Crew: ${recap.livingCrew.length} surviving, ${recap.fallenCrew.length} fallen | Blueprints: ${recap.blueprintsFound}`,
    `Time: ${formatDuration(recap.playTimeSeconds)}`,
  ];
  if (recap.newRecords.length > 0) {
    lines.push(`New Records: ${recap.newRecords.join(', ')}`);
  }
  return lines.join('\n');
}
