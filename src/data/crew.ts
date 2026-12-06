import {createRng} from '../../game/prng';
import {
  CrewLogKind,
  HiddenTraitId,
  PersonalityTraitId,
  SkillKey,
  SpeciesKey,
} from '../../game/types';

// ============================================================================
// MODULAR CREW DATA: NAMES, BACKGROUNDS, PERSONALITY TRAITS, HIDDEN TRAITS
// ============================================================================

export interface PersonalityTraitDef {
  id: PersonalityTraitId;
  label: string;
  shortTag: string;
  color: string;
  summary: string;
  detail: string;
}

export interface HiddenTraitDef {
  id: HiddenTraitId;
  label: string;
  color: string;
  summary: string;
  detail: string;
}

export const PERSONALITY_TRAITS: Record<
  PersonalityTraitId,
  PersonalityTraitDef
> = {
  brave: {
    id: 'brave',
    label: 'Brave',
    shortTag: 'BRV',
    color: '#f97316',
    summary: '-25% combat/hazard stress; +5% on risky event choices.',
    detail:
      'Steady under fire. Takes 25% less stress from combat and wormhole hazards, and adds +5% success chance on risky event maneuvers.',
  },
  cautious: {
    id: 'cautious',
    label: 'Cautious',
    shortTag: 'CAU',
    color: '#38bdf8',
    summary: '-30% stress on safe jumps; dislikes reckless choices.',
    detail:
      'Methodical and safety-minded. Takes 30% less stress on calm transit jumps, but loses Loyalty if the captain repeatedly forces reckless risks.',
  },
  greedy: {
    id: 'greedy',
    label: 'Greedy',
    shortTag: 'GRD',
    color: '#facc15',
    summary: '+40% station wage; +8 Loyalty on profit, -6 if profit skipped.',
    detail:
      'Works for alloy first. Demands +40% higher station docking wages and reacts strongly to unpaid payroll, but gains +8 Loyalty on profitable hauls and loses -6 when passing up easy scrap.',
  },
  idealist: {
    id: 'idealist',
    label: 'Idealist',
    shortTag: 'IDL',
    color: '#34d399',
    summary: '+8 Loyalty on rescues/diplomacy; -12 on cruel/abandonment.',
    detail:
      'Guided by conscience. Gains +8 Loyalty on rescues and peaceful diplomacy, but suffers -12 Loyalty if survivors are abandoned or ruthless choices are made.',
  },
  loner: {
    id: 'loner',
    label: 'Loner',
    shortTag: 'LNR',
    color: '#a78bfa',
    summary: 'Half clash/loss penalty; +5% bonus when working a station solo.',
    detail:
      'Self-reliant operator. Suffers only half stress/loyalty fallout when crewmates clash or leave, and gains +5% on skill checks when staffing a ship station alone.',
  },
  mentor: {
    id: 'mentor',
    label: 'Mentor',
    shortTag: 'MNT',
    color: '#22d3ee',
    summary: 'Crew sharing the same station gain +50% bonus XP.',
    detail:
      'Generous instructor. Any crewmate assigned to the same active ship station gains +50% faster skill XP.',
  },
  hothead: {
    id: 'hothead',
    label: 'Hothead',
    shortTag: 'HOT',
    color: '#fb7185',
    summary: '+10% combat/Security output; higher hazard stress & clashes.',
    detail:
      'Fierce in a scrape. Boosts Security checks and weapon output by +10%, but gains +25% more stress from delays/hazards and clashes quickly with Cautious or Idealist teammates.',
  },
  optimist: {
    id: 'optimist',
    label: 'Optimist',
    shortTag: 'OPT',
    color: '#4ade80',
    summary: '-2 Stress/jump for self & crewmates sharing their station.',
    detail:
      'Keeps spirits bright even in deep void. Removes 2 extra Stress every jump for themselves and anyone sharing their ship station.',
  },
  methodical: {
    id: 'methodical',
    label: 'Methodical',
    shortTag: 'MTH',
    color: '#22d3ee',
    summary: 'Starts every Relic Site hack with a free Signal Echo utility!',
    detail:
      'Patient, systematic intrusion specialist. Begins every hex-grid hack with a complimentary Signal Echo utility ready in the tray.',
  },
  reckless: {
    id: 'reckless',
    label: 'Reckless',
    shortTag: 'RCK',
    color: '#fb7185',
    summary: '+6 Breach Power, -10 Breach Integrity during Relic Site hacks.',
    detail:
      'Aggressive brute-force intruder who overvolts the Breach Daemon for +6 Attack Power at the cost of -10 Integrity.',
  },
};

export const PERSONALITY_TRAIT_LIST: PersonalityTraitId[] = [
  'brave',
  'cautious',
  'greedy',
  'idealist',
  'loner',
  'mentor',
  'hothead',
  'optimist',
  'methodical',
  'reckless',
];

export const HIDDEN_TRAITS: Record<HiddenTraitId, HiddenTraitDef> = {
  thief: {
    id: 'thief',
    label: 'Thief',
    color: '#f59e0b',
    summary: 'Skims 4–8 Scrap occasionally on jumps or station docks.',
    detail:
      'Hidden negative trait. Quietly siphons 4–8 Scrap from ship stores during jumps or station visits until dismissed at a station.',
  },
  saboteur: {
    id: 'saboteur',
    label: 'Saboteur',
    color: '#ef4444',
    summary: 'Chance per jump to cause minor subsystem glitch / 1–2 hull wear.',
    detail:
      'Hidden negative trait. Periodically tampers with conduits during jumps, causing 1–2 Hull wear and crew stress until discharged.',
  },
  wanted_criminal: {
    id: 'wanted_criminal',
    label: 'Wanted Criminal',
    color: '#f43f5e',
    summary: 'Raises bounty fine or Corsair ambush risk at stations/routes.',
    detail:
      'Hidden negative trait. Carrying a wanted fugitive draws station security fines or Corsair bounty hunters along Relay routes until dismissed.',
  },
};

export const HIDDEN_TRAIT_LIST: HiddenTraitId[] = [
  'thief',
  'saboteur',
  'wanted_criminal',
];

export const CREW_NAME_POOL: Record<SpeciesKey, string[]> = {
  Terran: [
    'Capt. Mara Vance',
    'Lt. Jonah Hale',
    'Sera Kade',
    'Nolan Reyes',
    'Rhea Brooks',
    'Caleb Mercer',
    'Tessa Ward',
    'Devon Cross',
    'Hana Sato',
    'Milo Gallagher',
    'Elena Vance',
    'Gideon Park',
  ],
  Vaelor: [
    'Liraen Voss',
    'Sylas Oren',
    'Taelin Vex',
    'Myra Solis',
    'Caelen Mir',
    'Vespera Nyl',
    'Orin Thal',
    'Kaelith Roe',
    'Seren Lyra',
    'Dorian Vey',
  ],
  Kethri: [
    'Korr-7B',
    'Dax Halcyon',
    'Rika Thorne',
    'Bram Tusk',
    'Vex Ironhand',
    'Torga Klank',
    'Sable Torq',
    'Marek Rivet',
    'Nyx Calder',
    'Jorik Coil',
  ],
  Solari: [
    'Aeliana Chen',
    'Orrin Vale',
    'Soren Lumina',
    'Nadia Kell',
    'Ilyra Dawn',
    'Cassian Sol',
    'Veren Halo',
    'Thalia Prism',
    'Alaric Ray',
    'Meera Crest',
  ],
  'Orin-Synth': [
    'Unit OR-9',
    'Echo-44',
    'Axis-Null',
    'Ciphers-7',
    'Vector-12',
    'Node-K5',
    'Helix-08',
    'Proxy-3V',
    'Sigma-19',
    'Pulse-4A',
  ],
};

export const CREW_BACKGROUNDS: Record<SpeciesKey, string[]> = {
  Terran: [
    'Drift Navigator',
    'Ordnance Officer',
    'Beacon Watch',
    'Freighter Pilot',
    'Frontier Scout',
    'Salvage Quartermaster',
  ],
  Vaelor: [
    'Wormhole Astrogator',
    'Signal Listener',
    'Void Pilot',
    'Deep-Field Cartographer',
    'Phase Acousticist',
  ],
  Kethri: [
    'Reactor Wright',
    'Drive Mechanic',
    'Hull Welder',
    'Drydock Rigger',
    'Armory Fabricator',
  ],
  Solari: [
    'Xeno-Archivist',
    'Trauma Medic',
    'Trade Envoy',
    'Clinic Surgeon',
    'Relay Diplomat',
  ],
  'Orin-Synth': [
    'EWAR Construct',
    'Logic Sentinel',
    'Astrolab Proxy',
    'Telemetry Automaton',
    'Cryo-Custodian',
  ],
};

export const STAT_TOOLTIPS: Record<string, {title: string; text: string}> = {
  health: {
    title: 'Health (HP)',
    text: 'Physical condition. Reaching 0 HP causes permanent death. Assign a Medic to Medbay or visit Station Medical to heal.',
  },
  stress: {
    title: 'Stress (0–100%)',
    text: 'Psychological strain. Above 45% lowers skill checks; above 70% risks stress quirks and drains -3 Loyalty per jump. Rest Off-Duty, upgrade Crew Quarters, or take Shore Leave.',
  },
  loyalty: {
    title: 'Loyalty (0–100)',
    text: 'Devotion to your command. Below 30: may refuse risky orders, demand raises, or desert at stations. 80+: 35% chance to trigger a Heroic Action turning dangerous check failures into clutch rescues!',
  },
  wage: {
    title: 'Station Docking Wage',
    text: 'Scrap paid to this crew member once per Relay Station visit. Paying wages boosts +6 Loyalty; skipping payroll drops Loyalty sharply. Greedy crew charge +40% more.',
  },
  capacity: {
    title: 'Crew Capacity',
    text: 'Base ship berths plus +1 per Crew Quarters upgrade. You may carry 1 temporary Overcapacity crew (+6 cramped Stress/jump & +25% Supply burn).',
  },
  overcapacity: {
    title: 'Temporary Overcapacity (+1 Max)',
    text: 'Ship berths exceeded! Every jump inflicts +6 cramped Stress on all crew and increases Supply consumption by 25%. Upgrade Crew Quarters or dismiss someone at a station.',
  },
};

export const SKILL_TOOLTIPS: Record<SkillKey, string> = {
  piloting:
    'Piloting (Helm): Boosts combat evasion, smooths wormhole hull shear, and helps thread spatial anomalies.',
  mechanics:
    'Engineering (Engines): Engineering >= 3 grants +1 Bonus Reactor Power & halves overheat risk; Lv.4+ reduces fuel burn on long jumps.',
  science:
    'Science (Sensors / Lab): Improves Exit Signal accuracy & Ghost Echo filtering on Sensors, generates Lab Data, and decodes beacons.',
  medical:
    'Medical (Medbay): Heals injured crew and calms stress every jump (while Medbay is powered), plus resolves biological/cryo emergencies.',
  security:
    'Security (Weapons): On Weapons station adds +4% Accuracy & +6% Weapon Damage per level (Lv.4+ shaves 1 charge turn off Heavy weapons), plus boarding defense.',
  diplomacy:
    'Diplomacy: Improves station trade, ceasefire hailing, mediation, and unlocks Background Checks (Lv.3+) at stations.',
};

export const CREW_LOG_BADGE_META: Record<
  CrewLogKind,
  {label: string; cls: string}
> = {
  HIRED: {
    label: 'HIRED',
    cls: 'bg-cyan-950/80 border-cyan-400/70 text-cyan-200',
  },
  INJURED: {
    label: 'INJURED',
    cls: 'bg-amber-950/80 border-amber-400/70 text-amber-200',
  },
  PROMOTED: {
    label: 'PROMOTED',
    cls: 'bg-emerald-950/80 border-emerald-400/70 text-emerald-200',
  },
  LEFT_BEHIND: {
    label: 'LEFT BEHIND',
    cls: 'bg-orange-950/80 border-orange-400/70 text-orange-200',
  },
  DISMISSED: {
    label: 'DISMISSED',
    cls: 'bg-slate-800/90 border-slate-500/70 text-slate-200',
  },
  DESERTED: {
    label: 'DESERTED',
    cls: 'bg-rose-950/85 border-rose-500/70 text-rose-200',
  },
  HEROIC: {
    label: 'HEROIC',
    cls: 'bg-amber-400/20 border-amber-300 text-amber-200',
  },
  REUNITED: {
    label: 'REUNITED',
    cls: 'bg-violet-950/80 border-violet-400/70 text-violet-200',
  },
  DIED: {
    label: 'DIED',
    cls: 'bg-red-950/90 border-red-500/80 text-red-200',
  },
};

/**
 * Computes deterministic station docking wage (typically 3-9 Scrap; +40% if Greedy).
 */
export function computeCrewWage(
  skills: Record<SkillKey, number>,
  personalityTraits: PersonalityTraitId[],
): number {
  const vals = Object.values(skills);
  const sum = vals.reduce((a, b) => a + b, 0);
  const maxSkill = Math.max(...vals);
  // Base wage scales cleanly from 3 (novice) to 8-9 (veteran specialist)
  let base = Math.max(
    3,
    Math.min(9, Math.round(2 + (sum - 6) * 0.45 + Math.max(0, maxSkill - 2))),
  );
  if (personalityTraits.includes('greedy')) {
    base = Math.max(4, Math.round(base * 1.4));
  }
  return base;
}

/**
 * Picks 1-2 non-contradictory personality traits deterministically.
 */
export function pickPersonalityTraits(
  seedKey: string,
  count?: number,
  preferred?: PersonalityTraitId[],
): PersonalityTraitId[] {
  const rng = createRng(seedKey);
  const targetCount = count ?? (rng.chance(0.58) ? 2 : 1);
  const chosen: PersonalityTraitId[] = [];

  const conflicts = (a: PersonalityTraitId, b: PersonalityTraitId): boolean =>
    (a === 'brave' && b === 'cautious') ||
    (a === 'cautious' && b === 'brave') ||
    (a === 'greedy' && b === 'idealist') ||
    (a === 'idealist' && b === 'greedy') ||
    (a === 'loner' && b === 'mentor') ||
    (a === 'mentor' && b === 'loner') ||
    (a === 'hothead' && b === 'cautious') ||
    (a === 'cautious' && b === 'hothead') ||
    (a === 'methodical' && b === 'reckless') ||
    (a === 'reckless' && b === 'methodical');

  if (preferred && preferred.length > 0 && chosen.length < targetCount) {
    const first = rng.pick(preferred);
    chosen.push(first);
  }

  let guard = 0;
  while (chosen.length < targetCount && guard < 24) {
    guard++;
    const cand = rng.pick(PERSONALITY_TRAIT_LIST);
    if (chosen.includes(cand)) continue;
    if (chosen.some((existing) => conflicts(existing, cand))) continue;
    chosen.push(cand);
  }

  return chosen;
}
