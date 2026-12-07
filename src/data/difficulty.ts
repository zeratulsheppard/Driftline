// Voyage Difficulty profiles.
//
// "voyageDifficulty" is distinct from the other difficulty-shaped concepts in the
// game: hacking container difficulty, event skill-check difficulty, and the per-ship
// difficulty rating. All balance knobs for the four voyage difficulty tiers live
// here so they can be tuned in isolation.

export type VoyageDifficulty = 'easy' | 'medium' | 'hard' | 'advanced';

export interface VoyageDifficultyExtras {
  startingProbeDelta: number;
  multiEnemyEncounterBoost: number;
  crewDesertionLoyaltyThreshold: number | null;
}

export interface VoyageDifficultyProfile {
  id: VoyageDifficulty;
  label: string;
  shortLabel: string;
  description: string;
  summary: string[];
  enemyHullMult: number;
  enemyAttackMult: number;
  startingResourceMult: {
    fuel: number;
    supplies: number;
    scrap: number;
    probes: number;
  };
  rewardMult: {
    resources: number;
    loot: number;
    events: number;
  };
  marketPriceMult: number;
  hazardMult: {
    frequency: number;
    interference: number;
  };
  ghostEchoBonus: number;
  stressGainMult: number;
  hackDefenseMult: number;
  hackVirusMult: number;
  negotiationDifficultyShift: number;
  scoreMult: number;
  extras: VoyageDifficultyExtras;
  extraRules: string[];
}

export const DEFAULT_VOYAGE_DIFFICULTY: VoyageDifficulty = 'medium';

export const DIFFICULTY_PROFILES: Record<VoyageDifficulty, VoyageDifficultyProfile> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    shortLabel: 'EASY',
    description: 'Weaker enemies, more starting resources, cheaper markets. Reduced score.',
    summary: [
      'Enemies -25% hull & attack',
      'Starting resources +25%',
      'Rewards & salvage +25%',
      'Market prices -15%',
      'Hazards -25%, stress -30%',
      'Hack defenses -20%',
      'Score ×0.75',
    ],
    enemyHullMult: 0.75,
    enemyAttackMult: 0.75,
    startingResourceMult: { fuel: 1.25, supplies: 1.25, scrap: 1.25, probes: 1.25 },
    rewardMult: { resources: 1.25, loot: 1.25, events: 1.25 },
    marketPriceMult: 0.85,
    hazardMult: { frequency: 0.75, interference: 0.75 },
    ghostEchoBonus: -1,
    stressGainMult: 0.7,
    hackDefenseMult: 0.8,
    hackVirusMult: 0.8,
    negotiationDifficultyShift: -1,
    scoreMult: 0.75,
    extras: {
      startingProbeDelta: 0,
      multiEnemyEncounterBoost: 0,
      crewDesertionLoyaltyThreshold: null,
    },
    extraRules: [],
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'MED',
    description: 'Baseline balance. Matches the standard game exactly.',
    summary: [
      'Baseline enemy strength',
      'Baseline resources & prices',
      'Baseline hazards & stress',
      'Score ×1.00',
    ],
    enemyHullMult: 1.0,
    enemyAttackMult: 1.0,
    startingResourceMult: { fuel: 1.0, supplies: 1.0, scrap: 1.0, probes: 1.0 },
    rewardMult: { resources: 1.0, loot: 1.0, events: 1.0 },
    marketPriceMult: 1.0,
    hazardMult: { frequency: 1.0, interference: 1.0 },
    ghostEchoBonus: 0,
    stressGainMult: 1.0,
    hackDefenseMult: 1.0,
    hackVirusMult: 1.0,
    negotiationDifficultyShift: 0,
    scoreMult: 1.0,
    extras: {
      startingProbeDelta: 0,
      multiEnemyEncounterBoost: 0,
      crewDesertionLoyaltyThreshold: null,
    },
    extraRules: [],
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    shortLabel: 'HARD',
    description: 'Tougher enemies, scarcer resources, costlier markets. Bonus score.',
    summary: [
      'Enemies +25% hull & attack',
      'Starting resources -15%',
      'Rewards & salvage -15%',
      'Market prices +15%',
      'Hazards +25%, stress +20%',
      'Hack defenses +20%',
      'Score ×1.25',
    ],
    enemyHullMult: 1.25,
    enemyAttackMult: 1.25,
    startingResourceMult: { fuel: 0.85, supplies: 0.85, scrap: 0.85, probes: 0.85 },
    rewardMult: { resources: 0.85, loot: 0.85, events: 0.85 },
    marketPriceMult: 1.15,
    hazardMult: { frequency: 1.25, interference: 1.25 },
    ghostEchoBonus: 1,
    stressGainMult: 1.2,
    hackDefenseMult: 1.2,
    hackVirusMult: 1.2,
    negotiationDifficultyShift: 1,
    scoreMult: 1.25,
    extras: {
      startingProbeDelta: 0,
      multiEnemyEncounterBoost: 0,
      crewDesertionLoyaltyThreshold: null,
    },
    extraRules: [],
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    shortLabel: 'ADV',
    description: 'Brutal enemies, sparse resources, hostile markets. Maximum score.',
    summary: [
      'Enemies +50% hull & attack',
      'Starting resources -25%',
      'Rewards & salvage -30%',
      'Market prices +30%',
      'Hazards +50%, stress +40%',
      'Hack defenses +40%',
      '1 fewer starting probe',
      'Multi-enemy encounters more common',
      'Crew desert at higher loyalty',
      'Score ×1.50',
    ],
    enemyHullMult: 1.5,
    enemyAttackMult: 1.5,
    startingResourceMult: { fuel: 0.75, supplies: 0.75, scrap: 0.75, probes: 0.75 },
    rewardMult: { resources: 0.7, loot: 0.7, events: 0.7 },
    marketPriceMult: 1.3,
    hazardMult: { frequency: 1.5, interference: 1.5 },
    ghostEchoBonus: 2,
    stressGainMult: 1.4,
    hackDefenseMult: 1.4,
    hackVirusMult: 1.4,
    negotiationDifficultyShift: 2,
    scoreMult: 1.5,
    extras: {
      startingProbeDelta: -1,
      multiEnemyEncounterBoost: 0.25,
      crewDesertionLoyaltyThreshold: 35,
    },
    extraRules: [
      '1 fewer starting probe',
      'Multi-enemy encounters appear more often',
      'Crew desert at a higher loyalty threshold',
    ],
  },
};

export const VOYAGE_DIFFICULTY_ORDER: VoyageDifficulty[] = ['easy', 'medium', 'hard', 'advanced'];

export function getDifficultyProfile(id: VoyageDifficulty | undefined | null): VoyageDifficultyProfile {
  if (id && DIFFICULTY_PROFILES[id]) return DIFFICULTY_PROFILES[id];
  return DIFFICULTY_PROFILES[DEFAULT_VOYAGE_DIFFICULTY];
}

export function normalizeVoyageDifficulty(raw: unknown): VoyageDifficulty {
  if (typeof raw === 'string' && (raw === 'easy' || raw === 'medium' || raw === 'hard' || raw === 'advanced')) {
    return raw;
  }
  return DEFAULT_VOYAGE_DIFFICULTY;
}

export function getDifficultyLabel(id: VoyageDifficulty | undefined | null): string {
  return getDifficultyProfile(id).label;
}

// Chapter 0 always runs at Easy-equivalent balance regardless of the selector.
export const CHAPTER_ZERO_DIFFICULTY: VoyageDifficulty = 'easy';
