import type {
  CrewMember,
  SkillKey,
  SpeciesKey,
  StationKey,
} from '../../game/types';

// ============================================================================
// CHAPTER 0: "THE FIRST SURVEY" — MODULAR STORY TUTORIAL DATA & PERSISTENCE
// Corporation: Orrery Stellar Cartography Corporation
// Vessel: O.S.V. Pathfinder
// Mentor: Chief Surveyor Maren Oyelaran | Ship AI: ASTRA-7
// ============================================================================

export type CaptainBackgroundId =
  | 'navigator'
  | 'engineer'
  | 'scientist'
  | 'diplomat';

export type CaptainPortraitPresetId =
  | 'captain_terran_helm'
  | 'captain_vaelor_chart'
  | 'captain_kethri_tactician'
  | 'captain_solari_scholar'
  | 'captain_orin_unit'
  | 'captain_terran_veteran';

export type ChapterZeroSpeakerId =
  | 'maren'
  | 'astra7'
  | 'captain'
  | 'crew_pilot'
  | 'crew_mechanic'
  | 'crew_science'
  | 'crew_secmed'
  | 'trader'
  | 'pirate'
  | 'system';

export interface CaptainBackgroundDef {
  id: CaptainBackgroundId;
  name: string;
  tagline: string;
  bonusSummary: string;
  accentColor: string;
  primarySkill: SkillKey;
  secondarySkill: SkillKey;
  bonusFuel: number;
  bonusProbes: number;
  bonusScrap: number;
  bonusMaxHull: number;
  bonusLabData: number;
  bonusLoyalty: number;
}

export const CAPTAIN_BACKGROUNDS: CaptainBackgroundDef[] = [
  {
    id: 'navigator',
    name: 'Navigator',
    tagline: 'Charted fringe filaments before earning Orrery silver.',
    bonusSummary: '+2 Starting Fuel & +1 Telemetry Probe',
    accentColor: '#22d3ee',
    primarySkill: 'piloting',
    secondarySkill: 'science',
    bonusFuel: 2,
    bonusProbes: 1,
    bonusScrap: 0,
    bonusMaxHull: 0,
    bonusLabData: 0,
    bonusLoyalty: 0,
  },
  {
    id: 'engineer',
    name: 'Engineer',
    tagline: 'Knows every weld, relay, and reactor baffle by ear.',
    bonusSummary: '+15 Starting Scrap & +2 Hull Integrity',
    accentColor: '#f59e0b',
    primarySkill: 'mechanics',
    secondarySkill: 'security',
    bonusFuel: 0,
    bonusProbes: 0,
    bonusScrap: 15,
    bonusMaxHull: 2,
    bonusLabData: 0,
    bonusLoyalty: 0,
  },
  {
    id: 'scientist',
    name: 'Scientist',
    tagline: 'Trained in gravimetric spectrometry and relic cryptanalysis.',
    bonusSummary: '+1 Telemetry Probe & +15 Lab Research Data',
    accentColor: '#a78bfa',
    primarySkill: 'science',
    secondarySkill: 'medical',
    bonusFuel: 0,
    bonusProbes: 1,
    bonusScrap: 0,
    bonusMaxHull: 0,
    bonusLabData: 15,
    bonusLoyalty: 0,
  },
  {
    id: 'diplomat',
    name: 'Diplomat',
    tagline: 'Brokered safe transit across contested Orrery waystations.',
    bonusSummary: '+10 Starting Scrap & +10 Starting Crew Loyalty',
    accentColor: '#34d399',
    primarySkill: 'diplomacy',
    secondarySkill: 'piloting',
    bonusFuel: 0,
    bonusProbes: 0,
    bonusScrap: 10,
    bonusMaxHull: 0,
    bonusLabData: 0,
    bonusLoyalty: 10,
  },
];

export function getCaptainBackgroundDef(
  id: CaptainBackgroundId,
): CaptainBackgroundDef {
  return (
    CAPTAIN_BACKGROUNDS.find((b) => b.id === id) ?? CAPTAIN_BACKGROUNDS[0]
  );
}

export interface CaptainPortraitPreset {
  id: CaptainPortraitPresetId;
  label: string;
  species: SpeciesKey;
  accentColor: string;
  visorColor: string;
  skinTone: string;
  collarColor: string;
  seed: string;
}

export const CAPTAIN_PORTRAIT_PRESETS: CaptainPortraitPreset[] = [
  {
    id: 'captain_terran_helm',
    label: 'Terran Surveyor',
    species: 'Terran',
    accentColor: '#22d3ee',
    visorColor: '#67e8f9',
    skinTone: '#d4a373',
    collarColor: '#0e7490',
    seed: 'cap_terran_01',
  },
  {
    id: 'captain_vaelor_chart',
    label: 'Vaelor Astrogator',
    species: 'Vaelor',
    accentColor: '#38bdf8',
    visorColor: '#bae6fd',
    skinTone: '#94c5d8',
    collarColor: '#1d4ed8',
    seed: 'cap_vaelor_02',
  },
  {
    id: 'captain_kethri_tactician',
    label: 'Kethri Tactician',
    species: 'Kethri',
    accentColor: '#f59e0b',
    visorColor: '#fde68a',
    skinTone: '#c08457',
    collarColor: '#92400e',
    seed: 'cap_kethri_03',
  },
  {
    id: 'captain_solari_scholar',
    label: 'Solari Analyst',
    species: 'Solari',
    accentColor: '#facc15',
    visorColor: '#fef08a',
    skinTone: '#e6c28b',
    collarColor: '#a16207',
    seed: 'cap_solari_04',
  },
  {
    id: 'captain_orin_unit',
    label: 'Orin-Synth Proxy',
    species: 'Orin-Synth',
    accentColor: '#34d399',
    visorColor: '#6ee7b7',
    skinTone: '#94a3b8',
    collarColor: '#047857',
    seed: 'cap_orin_05',
  },
  {
    id: 'captain_terran_veteran',
    label: 'Terran Veteran',
    species: 'Terran',
    accentColor: '#fb7185',
    visorColor: '#fda4af',
    skinTone: '#8d5524',
    collarColor: '#9f1239',
    seed: 'cap_terran_06',
  },
];

export function getCaptainPortraitPreset(
  id: CaptainPortraitPresetId,
): CaptainPortraitPreset {
  return (
    CAPTAIN_PORTRAIT_PRESETS.find((p) => p.id === id) ??
    CAPTAIN_PORTRAIT_PRESETS[0]
  );
}

export const MAX_CAPTAIN_NAME_LEN = 24;
export const MAX_SHIP_NAME_LEN = 28;
export const DEFAULT_CAPTAIN_NAME = 'Vance';
export const DEFAULT_CHAPTER_ZERO_SHIP_NAME = 'Pathfinder';

export const CURATED_CAPTAIN_NAMES: string[] = [
  'Vance',
  'Elara Voss',
  'Kieran Hale',
  'Soren Lind',
  'Talia Reyes',
  'Corvus Zane',
  'Nyx Calder',
  'Idris Okonkwo',
  'Lyra Chen',
  'Dorian Kael',
  'Amina Farah',
  'Cassian Ward',
  'Zara Okafor',
  'Rhea Solberg',
  'Vesper Thorne',
  'Hollis Mercer',
  'Kaelen Brooks',
  'Naomi Vance',
  'Tarek Mansour',
  'Freya Lindholm',
];

export const CURATED_SHIP_NAMES: string[] = [
  'Starfall',
  'Driftwatcher',
  'Cinderwake',
  'Aurelia',
  'Wayfarer',
  'Solstice Run',
  'Farlight',
  'Glass Horizon',
  'Nightjar',
  'Boreal Vector',
  'Silver Astrolabe',
  'Emberline',
  'Peregrine',
  'Quiet Compass',
  'Deep Meridian',
  'Vespera',
  'Pale Lantern',
  'Cobalt Drift',
  'Solaris Run',
  'Starbound',
];

export function pickRandomCaptainName(exclude?: string): string {
  const norm = exclude?.trim().toLowerCase() ?? '';
  const pool = CURATED_CAPTAIN_NAMES.filter((n) => n.toLowerCase() !== norm);
  const src = pool.length > 0 ? pool : CURATED_CAPTAIN_NAMES;
  return src[Math.floor(Math.random() * src.length)];
}

export function pickRandomShipName(exclude?: string): string {
  const norm = exclude?.trim().toLowerCase() ?? '';
  const pool = CURATED_SHIP_NAMES.filter((n) => n.toLowerCase() !== norm);
  const src = pool.length > 0 ? pool : CURATED_SHIP_NAMES;
  return src[Math.floor(Math.random() * src.length)];
}

export function stripCaptainPrefix(raw: string): string {
  return raw.replace(/^capt\.?\s+/i, '').trim();
}

export function sanitizeCaptainName(
  raw: string | undefined | null,
  fallback = DEFAULT_CAPTAIN_NAME,
): string {
  const cleaned = stripCaptainPrefix((raw ?? '').trim()).slice(
    0,
    MAX_CAPTAIN_NAME_LEN,
  );
  return cleaned || fallback;
}

export function sanitizeShipName(
  raw: string | undefined | null,
  fallback: string,
): string {
  const cleaned = (raw ?? '').trim().slice(0, MAX_SHIP_NAME_LEN);
  return cleaned || fallback;
}

export interface CaptainProfile {
  name: string;
  shipName?: string;
  portraitId: CaptainPortraitPresetId;
  species: SpeciesKey;
  background: CaptainBackgroundId;
}

export function createDefaultCaptainProfile(): CaptainProfile {
  return {
    name: DEFAULT_CAPTAIN_NAME,
    shipName: DEFAULT_CHAPTER_ZERO_SHIP_NAME,
    portraitId: 'captain_terran_helm',
    species: 'Terran',
    background: 'navigator',
  };
}

// ============================================================================
// 4 STARTING TUTORIAL CREW MEMBERS ABOARD O.S.V. PATHFINDER
// ============================================================================

export interface TutorialCrewTemplate {
  id: string;
  speakerId: ChapterZeroSpeakerId;
  name: string;
  roleTitle: string;
  species: SpeciesKey;
  station: StationKey;
  introLine: string;
  quickIntroLine: string;
  accentColor: string;
  skills: Record<SkillKey, number>;
  personalityTraits: CrewMember['personalityTraits'];
  quirkNote: string;
  bondTargetId?: string;
  bondLabel?: string;
}

export const PATHFINDER_TUTORIAL_CREW: TutorialCrewTemplate[] = [
  {
    id: 'ch0_crew_pilot',
    speakerId: 'crew_pilot',
    name: 'Sora Kael',
    roleTitle: 'Helm Specialist (Piloting)',
    species: 'Vaelor',
    station: 'helm',
    introLine:
      '"Helm thrusters calibrated to half a millimeter, Captain. Point at a filament and I will thread the needle."',
    quickIntroLine: '"Helm ready, Captain. Pick our vector."',
    accentColor: '#38bdf8',
    skills: {
      piloting: 4,
      mechanics: 1,
      science: 2,
      medical: 1,
      security: 2,
      diplomacy: 2,
    },
    personalityTraits: ['brave', 'optimist'],
    quirkNote: 'Steady under wormhole shear; loves tight orbital burns.',
    bondTargetId: 'ch0_crew_mechanic',
    bondLabel: 'Flight-Deck Partner',
  },
  {
    id: 'ch0_crew_mechanic',
    speakerId: 'crew_mechanic',
    name: 'Bram Tovak',
    roleTitle: 'Chief Systems Tech (Mechanics)',
    species: 'Kethri',
    station: 'propulsion',
    introLine:
      '"Pathfinder’s reactor purrs like a warm kettle. Keep scrap in the locker and I will keep the bulkheads singing."',
    quickIntroLine: '"Reactor nominal. Give me scrap and I keep us flying."',
    accentColor: '#f59e0b',
    skills: {
      piloting: 1,
      mechanics: 4,
      science: 2,
      medical: 1,
      security: 2,
      diplomacy: 1,
    },
    personalityTraits: ['methodical', 'cautious'],
    quirkNote: 'Hates wasted power blocks; inspects welds twice.',
    bondTargetId: 'ch0_crew_pilot',
    bondLabel: 'Flight-Deck Partner',
  },
  {
    id: 'ch0_crew_science',
    speakerId: 'crew_science',
    name: 'Nadia Solis',
    roleTitle: 'Astrolab Lead (Science)',
    species: 'Solari',
    station: 'sensors',
    introLine:
      '"Gravimetric dishes are tuned and breach daemons compiled. Give me three readings and I will box any exit in the dark."',
    quickIntroLine: '"Sensors & breach suite hot. Ready to scan."',
    accentColor: '#a78bfa',
    skills: {
      piloting: 1,
      mechanics: 2,
      science: 4,
      medical: 2,
      security: 1,
      diplomacy: 2,
    },
    personalityTraits: ['methodical', 'idealist'],
    quirkNote: 'Obsessed with Old Navy harmonics and clean telemetry.',
  },
  {
    id: 'ch0_crew_secmed',
    speakerId: 'crew_secmed',
    name: 'Dr. Imani Osei',
    roleTitle: 'Tactical Medic (Security + Medical)',
    species: 'Terran',
    station: 'medbay',
    introLine:
      '"I patch hulls of flesh and calibrate flak fire-control. Stay hydrated, watch crew stress, and let nobody bleed out on my deck."',
    quickIntroLine: '"Medbay & tactical fire-control ready, Captain."',
    accentColor: '#34d399',
    skills: {
      piloting: 1,
      mechanics: 1,
      science: 2,
      medical: 4,
      security: 4,
      diplomacy: 2,
    },
    personalityTraits: ['mentor', 'brave'],
    quirkNote: 'Mentors station partners (+50% XP) and steadies nerves.',
  },
];

// ============================================================================
// SPEAKER DIRECTORY
// ============================================================================

export interface SpeakerMeta {
  id: ChapterZeroSpeakerId;
  name: string;
  title: string;
  accentColor: string;
  blipFreq: number;
}

export const CHAPTER_ZERO_SPEAKERS: Record<ChapterZeroSpeakerId, SpeakerMeta> =
  {
    maren: {
      id: 'maren',
      name: 'Maren Oyelaran',
      title: 'Chief Surveyor // Orrery Cartography Corp',
      accentColor: '#f59e0b',
      blipFreq: 420,
    },
    astra7: {
      id: 'astra7',
      name: 'ASTRA-7',
      title: 'Shipboard Tactical AI // O.S.V. Pathfinder',
      accentColor: '#22d3ee',
      blipFreq: 860,
    },
    captain: {
      id: 'captain',
      name: 'Captain',
      title: 'Commanding Officer // O.S.V. Pathfinder',
      accentColor: '#38bdf8',
      blipFreq: 540,
    },
    crew_pilot: {
      id: 'crew_pilot',
      name: 'Sora Kael',
      title: 'Helm Specialist // Piloting Lv.4',
      accentColor: '#38bdf8',
      blipFreq: 640,
    },
    crew_mechanic: {
      id: 'crew_mechanic',
      name: 'Bram Tovak',
      title: 'Chief Systems Tech // Mechanics Lv.4',
      accentColor: '#f59e0b',
      blipFreq: 350,
    },
    crew_science: {
      id: 'crew_science',
      name: 'Nadia Solis',
      title: 'Astrolab Lead // Science Lv.4',
      accentColor: '#a78bfa',
      blipFreq: 710,
    },
    crew_secmed: {
      id: 'crew_secmed',
      name: 'Dr. Imani Osei',
      title: 'Tactical Medic // Security & Medical Lv.4',
      accentColor: '#34d399',
      blipFreq: 490,
    },
    trader: {
      id: 'trader',
      name: 'Factor Korin',
      title: 'Orrery Waystation Quartermaster',
      accentColor: '#2dd4bf',
      blipFreq: 390,
    },
    pirate: {
      id: 'pirate',
      name: 'Corsair Wire-Jack',
      title: 'Rift Corsair Raiding Skiff',
      accentColor: '#ef4444',
      blipFreq: 280,
    },
    system: {
      id: 'system',
      name: 'ORRERY TELEMETRY',
      title: 'Automated Bridge Alert',
      accentColor: '#e2f5ff',
      blipFreq: 960,
    },
  };

// ============================================================================
// 8-SCENE INTERACTIVE STORY DEFINITIONS
// ============================================================================

export interface ChapterZeroDialogueLine {
  speaker: ChapterZeroSpeakerId;
  text: string;
  quickText?: string;
  hint: string;
  spotlightTarget?: string; // Matches `[data-ch0-target="..."]`
  actionRequired?: string; // Non-empty means player must perform the interactive step
  actionLabel?: string;
}

export interface ChapterZeroSceneDef {
  index: number; // 0..7
  sceneNumber: number; // 1..8
  id: string;
  title: string;
  location: string;
  subtitle: string;
  accentColor: string;
  unlocksManualIds: string[];
  mentorNotes: string[];
  steps: ChapterZeroDialogueLine[];
}

export const CHAPTER_ZERO_SCENES: ChapterZeroSceneDef[] = [
  {
    index: 0,
    sceneNumber: 1,
    id: 'commissioning',
    title: 'Commissioning',
    location: 'Orrery Drydock // Berth 07',
    subtitle: 'Captain Creation, Crew Roll Call & Bridge HUD Tour',
    accentColor: '#22d3ee',
    unlocksManualIds: ['saves_ironman'],
    mentorNotes: [
      'Orrery Stellar Cartography Corporation charters survey vessels to map shifting wormholes.',
      'Your chosen Captain Background grants a balanced starting bonus when Sector I begins.',
      'The single-row Top HUD tracks Hull, Fuel, Supplies, Scrap, Probes, Power, Sector, and Cargo — tap any resource chip to inspect it.',
      'Autosave with automatic Backup protection runs continuously; Menu/Settings gives quick access to Saves, Field Manual, and Accessibility toggles.',
    ],
    steps: [
      {
        speaker: 'maren',
        text: 'Welcome to Orrery Drydock, Captain. I’m Chief Surveyor Maren Oyelaran. Before we cut the mooring clamps on O.S.V. Pathfinder, sign your commissioning dossier—name, visage, and service specialty.',
        quickText:
          'Maren Oyelaran here. Sign your Captain dossier to commission O.S.V. Pathfinder.',
        hint: 'Enter your Captain Name, pick a Portrait preset & Background bonus, then tap COMMISSION VESSEL.',
        spotlightTarget: 'ch0_captain_form',
        actionRequired: 'commission_captain',
        actionLabel: 'Complete Captain Creation & Commission Pathfinder',
      },
      {
        speaker: 'astra7',
        text: 'Commission verified. I am ASTRA-7, Pathfinder’s tactical core. Your four Orrery specialists—Sora (Helm), Bram (Engines), Nadia (Sensors), and Dr. Imani (Medbay/Security)—are strapped in and awaiting inspection.',
        quickText:
          'ASTRA-7 online. Four crew specialists ready. Tap Continue to inspect the Bridge HUD.',
        hint: 'Meet your 4 starting Pathfinder crew below, then tap Continue.',
      },
      {
        speaker: 'astra7',
        text: 'Let’s verify your single-row Top HUD. Tap any resource pill—Hull, Fuel, Supplies, Scrap, or Probes—to open its telemetry readout. On compact screens, tap +More to see Cargo and Power.',
        quickText: 'Tap any highlighted Top HUD resource pill to inspect it.',
        hint: 'Tap Hull, Fuel, Supplies, Scrap, or Probes in the highlighted top HUD bar.',
        spotlightTarget: 'ch0_hud_bar',
        actionRequired: 'inspect_hud_resource',
        actionLabel: 'Tap any resource pill in the Top HUD',
      },
      {
        speaker: 'maren',
        text: 'Clean layout, zero clutter. Notice the collapsible Bridge Drawer and the Menu/Autosave beacon—every jump backs itself up automatically. Toggle the Bridge Telemetry Drawer once to verify responsive fold-out.',
        quickText: 'Tap the highlighted Bridge Drawer toggle to verify collapsible panels.',
        hint: 'Tap the highlighted Collapsible Telemetry Drawer button.',
        spotlightTarget: 'ch0_collapsible_drawer',
        actionRequired: 'toggle_drawer',
        actionLabel: 'Toggle the Collapsible Telemetry Drawer',
      },
      {
        speaker: 'maren',
        text: 'Mooring clamps green! Undocking O.S.V. Pathfinder from Orrery Drydock. Let’s chart our first survey filament.',
        quickText: 'Drydock checks passed. Ready to undock for Scene 2!',
        hint: 'Tap Continue to advance to Scene 2: The Survey Route.',
      },
    ],
  },
  {
    index: 1,
    sceneNumber: 2,
    id: 'survey_route',
    title: 'The Survey Route',
    location: 'Orrery Proving Verge',
    subtitle: 'Fog of War, Wormhole Types, Notes, Probes & First Jump',
    accentColor: '#38bdf8',
    unlocksManualIds: ['nav_starmap', 'wormholes_hazards'],
    mentorNotes: [
      'Unmapped corridors show "?" until probed. Stability ranges from Stable to Decaying to Collapsing (single-use), and arrows mark One-Way links.',
      'Adding Notes or Tags to systems helps you remember stations, hazards, or unchecked anomalies.',
      'Always fire a Telemetry Probe into unknown corridors when Fuel or Hull is tight.',
      'Arrival Events offer branching choices with exact Crew Skill % chances.',
    ],
    steps: [
      {
        speaker: 'maren',
        text: 'Here is our training sub-sector under fog of war. Notice the color-coded links: green Stable, amber Decaying, crimson Collapsing, One-Way arrows, and unknown "?" filaments. First, tag "Helios Relay" with a surveyor Note.',
        quickText: 'Select "Helios Relay" and add a Tag/Note on the highlighted Inspector.',
        hint: 'Tap the highlighted "+ Tag: Surveyed" or Note button in the Navigation Inspector.',
        spotlightTarget: 'ch0_note_tag',
        actionRequired: 'add_note_tag',
        actionLabel: 'Add a Tag or Note to Helios Relay',
      },
      {
        speaker: 'astra7',
        text: 'An unsurveyed "?" wormhole leads to Driftpoint Beacon. Never jump blind when you have probes—launch your first Telemetry Probe to expose its stability, hazard profile, and destination.',
        quickText: 'Tap LAUNCH PROBE on the highlighted unknown wormhole.',
        hint: 'Tap the highlighted "Launch Telemetry Probe (-1)" button.',
        spotlightTarget: 'ch0_launch_probe',
        actionRequired: 'launch_probe',
        actionLabel: 'Launch Telemetry Probe toward Driftpoint Beacon',
      },
      {
        speaker: 'maren',
        text: 'Probe telemetry confirms a Stable, clear corridor costing 1 Fuel! Engage the wormhole jump to bring O.S.V. Pathfinder across.',
        quickText: 'Corridor confirmed Stable (1 Fuel). Tap ENGAGE JUMP.',
        hint: 'Tap the highlighted "Engage Wormhole Jump (-1 Fuel)" button.',
        spotlightTarget: 'ch0_engage_jump',
        actionRequired: 'engage_jump',
        actionLabel: 'Jump through the surveyed wormhole to Driftpoint Beacon',
      },
      {
        speaker: 'astra7',
        text: 'Arrival complete! An Orrery Buoy drifted off-axis—resolve this quiet Arrival Event using a guided Crew Skill Check. Watch how Sora’s Piloting or Nadia’s Science boosts your exact odds.',
        quickText: 'Pick a guided Skill Check choice to resolve the Arrival Event.',
        hint: 'Tap either skill-check option in the highlighted Arrival Event card.',
        spotlightTarget: 'ch0_arrival_event',
        actionRequired: 'resolve_arrival_event',
        actionLabel: 'Resolve the Arrival Event Skill Check',
      },
    ],
  },
  {
    index: 2,
    sceneNumber: 3,
    id: 'faint_echoes',
    title: 'Faint Echoes',
    location: 'Gravimetric Rim // Beacon Delta',
    subtitle: 'Exit Signal Bars, Sensors Crew, Triangulation, Nebulae & Ghost Echoes',
    accentColor: '#fbbf24',
    unlocksManualIds: ['exit_signal'],
    mentorNotes: [
      'The 5-bar Exit Signal meter and ▲/▼/► trend arrow tell you if each jump moves you warmer or colder toward the true Sector Exit.',
      'Assigning a Science officer to Sensors cuts uncertainty and boosts gravimetric resolution.',
      'Logging 3+ widely spaced Readings paints a shrinking Triangulation Zone on the star chart.',
      'Nebulae cause (?) interference; Ghost Echoes mimic 4–5 bar spikes until exposed or filtered.',
    ],
    steps: [
      {
        speaker: 'maren',
        text: 'Every sector hides one true Exit Wormhole. Your 5-bar Signal Strength meter and ▲/▼/► trend arrow track its gravimetric hum. Right now our readout is noisy—assign Nadia Solis (Science Lv.4) to Sensors to sharpen the dish.',
        quickText: 'Assign Nadia Solis to the Sensors station.',
        hint: 'Tap the highlighted "Assign Nadia → Sensors" button.',
        spotlightTarget: 'ch0_assign_sensors',
        actionRequired: 'assign_sensors',
        actionLabel: 'Assign Science Specialist to Sensors',
      },
      {
        speaker: 'astra7',
        text: 'Signal locked at 3/5 bars ▲ (Warmer)! Now tap LOG READING (-1 Supply) to add our third telemetry fix and compute a Triangulation Zone on the star chart.',
        quickText: 'Tap LOG READING to generate a 3-point Triangulation Zone.',
        hint: 'Tap the highlighted "Log Reading (-1 Supply)" button.',
        spotlightTarget: 'ch0_log_reading',
        actionRequired: 'log_reading',
        actionLabel: 'Log a Gravimetric Reading to Triangulate',
      },
      {
        speaker: 'maren',
        text: 'Aha—watch the two anomalies on the chart: a Nebula is throwing (?) static, and a Ghost Echo is faking a 4-bar spike! Run our Sensor Discriminator sweep to expose the Ghost Echo and preview Sensor Lv.2–5 upgrades.',
        quickText: 'Tap EXPOSE GHOST ECHO to clear the false signal & view Sensor tiers.',
        hint: 'Tap the highlighted "Run Echo Filter & Inspect Ghost Echo" button.',
        spotlightTarget: 'ch0_expose_ghost',
        actionRequired: 'expose_ghost',
        actionLabel: 'Expose the Ghost Echo & Preview Sensor Upgrades',
      },
    ],
  },
  {
    index: 3,
    sceneNumber: 4,
    id: 'crew_quarters',
    title: 'Crew Quarters',
    location: 'O.S.V. Pathfinder // Habitation Ring',
    subtitle: 'Skills, Stations, Stress Events, Loyalty & Full-Capacity Crew Swap',
    accentColor: '#34d399',
    unlocksManualIds: ['crew_management'],
    mentorNotes: [
      'Assign crew across Helm, Engines, Weapons, Sensors, Medbay, and Lab to match their highest skills and personality synergies.',
      'Stress >= 72% can cause Quirks; rotating stressed crew to Unassigned Rest or powering Medbay lowers stress steadily.',
      'High Loyalty (>=80) unlocks clutch Heroic Actions; leaving rescued crew behind hurts Idealist morale.',
      'When your ship is at full Crew Capacity, recruiting opens the Crew Swap Screen with a clear Morale/Loyalty impact preview.',
    ],
    steps: [
      {
        speaker: 'maren',
        text: 'Ships don’t chart wormholes—people do. Inspect your four specialists’ skills, traits, quirks, and bonds. Try moving Dr. Imani or Bram to a duty station to see live ship bonuses update.',
        quickText: 'Assign any crew member to a different ship station.',
        hint: 'Tap any station pill (Helm, Engines, Weapons, Sensors, Medbay, Lab) on a crew card.',
        spotlightTarget: 'ch0_crew_stations',
        actionRequired: 'reassign_station',
        actionLabel: 'Assign a crew member to a ship station',
      },
      {
        speaker: 'astra7',
        text: 'Controlled Stress Drill triggered: coolant pressure spiked in Engineering, pushing Bram to 76% Stress! High stress degrades skill checks and risks Quirks. Stabilize Bram using Medbay Decompression.',
        quickText: 'Bram hit 76% Stress. Tap DECOMPRESS IN MEDBAY to relieve stress.',
        hint: 'Tap the highlighted "Medbay Decompression (-32 Stress)" button.',
        spotlightTarget: 'ch0_stress_relief',
        actionRequired: 'relieve_stress',
        actionLabel: 'Resolve the Stress Event via Medbay Decompression',
      },
      {
        speaker: 'maren',
        text: 'Distress pod incoming! We’ve picked up Kaelen Ryn, a stranded astrogator—but Pathfinder’s quarters are at 4/4 capacity. Open the Recruit Offer to inspect the Crew Swap Screen and Morale/Loyalty impact preview.',
        quickText: 'Resolve the Stranded Survivor Recruit Offer (Swap or Decline with preview).',
        hint: 'Review the Morale/Loyalty impact preview and choose Swap or Keep Current Crew (safe in tutorial).',
        spotlightTarget: 'ch0_recruit_swap',
        actionRequired: 'resolve_recruit',
        actionLabel: 'Resolve the Stranded Survivor Recruit / Swap Screen',
      },
    ],
  },
  {
    index: 4,
    sceneNumber: 5,
    id: 'port_of_call',
    title: 'Port of Call',
    location: 'Orrery Waystation Sigma-4',
    subtitle: 'Market, Crew Services, 3-Round Negotiation & Ship Upgrades',
    accentColor: '#2dd4bf',
    unlocksManualIds: ['stations_market', 'trader_negotiation'],
    mentorNotes: [
      'Stations offer Market goods (Fuel, Supplies, Probes, Repairs), Crew Services (Hiring, Training, Medical, Shore Leave, Wages), and Ship Upgrades.',
      'Check Station Jobs/Bounties and sell Trade Goods or Map Data for extra Scrap.',
      'Trader Negotiation runs over 3 diplomatic beats—watch the Trader Mood meter to earn a station-wide discount!',
      'Upgrading Sensors, Engines, Reactor, Hacking, Weapons, or Hardpoints steadily scales your ship for deeper sectors.',
    ],
    steps: [
      {
        speaker: 'trader',
        text: 'Docking clamps sealed—welcome to Waystation Sigma-4! Before you stock up, step into the Negotiate tab and bargain with me over 3 rounds. Watch my Mood meter closely if you want an Orrery discount.',
        quickText: 'Complete the 3-Round Trader Negotiation to unlock a station discount.',
        hint: 'Pick diplomatic options across all 3 negotiation rounds in the highlighted panel.',
        spotlightTarget: 'ch0_station_negotiate',
        actionRequired: 'complete_negotiation',
        actionLabel: 'Complete the 3-Round Trader Negotiation',
      },
      {
        speaker: 'maren',
        text: 'Fine diplomacy! Now use the Market tab: sell our Survey Map Data for Scrap and buy 1 crate of Supplies or Fuel. Peek at Crew Services too—wages, shore leave, and training all happen at dock.',
        quickText: 'Buy Supplies or Fuel (or sell Map Data) in the Station Market.',
        hint: 'Tap BUY SUPPLIES or BUY FUEL in the highlighted Market panel.',
        spotlightTarget: 'ch0_station_market',
        actionRequired: 'buy_market_item',
        actionLabel: 'Trade in the Station Market',
      },
      {
        speaker: 'astra7',
        text: 'Final dock check: open the Ship Upgrades bay and install 1 upgrade—Sensors, Engines, Reactor, Hacking, Weapons, or Hardpoints. (Tutorial Scrap reserves are protected so you can test freely!)',
        quickText: 'Purchase any 1 Ship Upgrade in the Upgrades tab.',
        hint: 'Tap INSTALL on any highlighted Ship Upgrade card.',
        spotlightTarget: 'ch0_station_upgrades',
        actionRequired: 'buy_ship_upgrade',
        actionLabel: 'Purchase 1 Ship Upgrade',
      },
    ],
  },
  {
    index: 5,
    sceneNumber: 6,
    id: 'contact',
    title: 'Contact',
    location: 'Outer Relay Corridor // Ambush Zone',
    subtitle: '4-Phase Combat, Reactor Power, Per-Weapon Targeting, Drones & EWAR',
    accentColor: '#ef4444',
    unlocksManualIds: [
      'power_reactors',
      'weapons_hardpoints',
      'weapon_targeting',
      'drones_bays',
      'stealth_ewar',
    ],
    mentorNotes: [
      'Combat follows 4 crisp phases: Planning → Firing → Enemy Response → Resolution.',
      'Move Reactor Power blocks, set Per-Weapon Targets (Focus / Manual / Auto), and launch Drones during Planning — none of those end your turn!',
      'Attacking Drones charge and fire alongside your weapons; Defense Drones intercept incoming missiles in Enemy Response.',
      'Evade, Negotiate, Bribe, and Retreat offer tactical exits; specialized ships excel at Stealth Cloak and EWAR (Jam / Hack / Spoof).',
    ],
    steps: [
      {
        speaker: 'maren',
        text: 'Red alert! Pirate Scout and Escort dropping out of stealth—not every echo in the dark is friendly. First, shift 1 Reactor Power block into Shields or Weapons during Planning (notice over-budget safety).',
        quickText: 'Adjust 1 Reactor Power block in Planning (does not end your turn).',
        hint: 'Tap + or − on any Reactor Power bar in the highlighted Power Grid.',
        spotlightTarget: 'ch0_combat_power',
        actionRequired: 'adjust_combat_power',
        actionLabel: 'Reroute Reactor Power during Planning',
      },
      {
        speaker: 'astra7',
        text: 'Two hostiles on scope: Scout and Escort. Use Per-Weapon Targeting to switch one weapon between Focus, Manual, or Auto—split fire across both ships or lock an enemy’s Weapons subsystem!',
        quickText: 'Change a weapon’s target mode (Focus / Manual / Auto) across the 2 pirates.',
        hint: 'Tap FOCUS / MANUAL / AUTO or select the Escort on a weapon row.',
        spotlightTarget: 'ch0_combat_targeting',
        actionRequired: 'set_weapon_target',
        actionLabel: 'Configure Per-Weapon Targeting',
      },
      {
        speaker: 'astra7',
        text: 'Now launch both our Combat Drone and Defense Drone from the Drone Bay! Launching in Planning NEVER ends your turn—Defense Drone will guard against incoming missiles while Combat Drone charges to fire with your volley.',
        quickText: 'Launch both the Combat Drone and Defense Drone in Planning.',
        hint: 'Tap LAUNCH on both the Combat Drone and Defense Drone cards.',
        spotlightTarget: 'ch0_combat_drones',
        actionRequired: 'launch_drones',
        actionLabel: 'Launch Combat Drone & Defense Drone in Planning',
      },
      {
        speaker: 'maren',
        text: 'Power routed, targets locked, drones orbiting! Hit FIRE VOLLEY to watch Planning → Firing → Enemy Response → Resolution unfold, and finish off both Pirate vessels (retry anytime with zero penalty).',
        quickText: 'Tap FIRE VOLLEY to defeat the Pirate Scout & Escort.',
        hint: 'Tap the highlighted FIRE VOLLEY button until both pirates are neutralized.',
        spotlightTarget: 'ch0_combat_fire',
        actionRequired: 'win_tutorial_combat',
        actionLabel: 'Defeat the Pirate Scout & Escort',
      },
      {
        speaker: 'astra7',
        text: 'Hostiles cleared! Before we depart, review your Escape & Specialized Hull tactics: Evade, Negotiate, Bribe, Retreat, plus Stealth Cloak (Wraith/Nightshade) and EWAR Jam/Hack/Spoof (Specter).',
        quickText: 'Inspect the Stealth Cloak & EWAR tactical brief, then Continue.',
        hint: 'Tap "Acknowledge Tactical Brief" to proceed to Scene 7.',
        spotlightTarget: 'ch0_combat_tactics_brief',
        actionRequired: 'ack_tactics_brief',
        actionLabel: 'Acknowledge Escape, Cloak & EWAR Briefing',
      },
    ],
  },
  {
    index: 6,
    sceneNumber: 7,
    id: 'old_relic',
    title: 'The Old Relic',
    location: 'Old Navy Relic Site // Vault Alpha',
    subtitle: 'Old Navy Lore, Hex-Grid Hacking, Tessera Fragment & Codex',
    accentColor: '#a78bfa',
    unlocksManualIds: ['relic_hacking', 'old_navy_blueprints'],
    mentorNotes: [
      'Relic Sites hold locked containers cracked via the turn-based Hex-Grid Hacking mini-game.',
      'Cyan numbers show hex distance to the nearest unrevealed Vault Core, Defense, or Utility.',
      'Destroy blocking Defensive Subsystems (Bulkhead Gate, Hunter-Trace, Repair Relay, Dampener Node) and trigger golden Utilities to protect your Breach Daemon.',
      'Cracking Old Navy vaults recovers Lore Codex entries, valuable cargo, and Tessera modular blueprint fragments.',
    ],
    steps: [
      {
        speaker: 'maren',
        text: 'Hold helm—that jagged silhouette is an Old Navy Relic Site! Centuries ago the Old Navy built modular ships that could snap together mid-campaign. Crack this starter vault with Nadia’s Breach Daemon.',
        quickText: 'Launch the guided Hex-Grid Hack on Old Navy Vault Alpha.',
        hint: 'Tap "INJECT BREACH DAEMON" to enter the Hex-Grid Hacking mini-game.',
        spotlightTarget: 'ch0_relic_launch',
        actionRequired: 'launch_relic_hack',
        actionLabel: 'Inject Breach Daemon into Old Navy Vault Alpha',
      },
      {
        speaker: 'astra7',
        text: 'Follow lower cyan distance numbers to uncover the white Vault Core. Destroy red blocking defenses (Bulkhead Gate, Hunter-Trace, Repair Relay, Dampener Node), grab gold Utilities, and shatter the Vault Core! (Instant free retry if needed.)',
        quickText: 'Locate and shatter the white Vault Core on the hex grid.',
        hint: 'Tap glowing cyan hexes to explore, tap gold Utilities to collect/use, and tap the Vault Core to breach it.',
        spotlightTarget: 'ch0_hack_grid',
        actionRequired: 'complete_relic_hack',
        actionLabel: 'Breach the Vault Core in Hex-Grid Hacking',
      },
      {
        speaker: 'maren',
        text: 'Look at that schematic: a Tessera modular blueprint fragment, plus a decrypted Lore Codex entry! Check your Cargo limits and archive that fragment—it stays in your permanent Shipyard Archive.',
        quickText: 'Claim your first Tessera Blueprint Fragment & Lore Codex entry.',
        hint: 'Tap "ARCHIVE FRAGMENT & CONTINUE" to proceed to the Scene 8 Climax.',
        spotlightTarget: 'ch0_relic_reward',
        actionRequired: 'claim_relic_reward',
        actionLabel: 'Claim Tessera Fragment & Lore Codex Entry',
      },
    ],
  },
  {
    index: 7,
    sceneNumber: 8,
    id: 'the_collapse',
    title: 'The Collapse',
    location: 'Unstable Survey Aperture // Event Horizon',
    subtitle: '4-Beat Emergency Sequence, Comms Loss & Sector I Handoff',
    accentColor: '#f97316',
    unlocksManualIds: ['unlockable_fleet', 'scoring_modes', 'recap_archive'],
    mentorNotes: [
      'You survived the survey wormhole collapse and were flung into Sector I: Outer Drift Verge!',
      'Main Goal: Chart Sectors I–III to reach the Horizon Gate and find a route home—or continue into Extended (+3) and Endless Voyages.',
      'Your Captain Profile, Background Bonus, Pathfinder crew carryover, and first Tessera blueprint fragment transfer seamlessly into Ship Selection.',
      'Every run logs a full 5-tab Recap to Captain’s Archive and advances unlock conditions for Nightshade, Shardwing, Halcyon, and Tessera.',
    ],
    steps: [
      {
        speaker: 'maren',
        text: 'Survey filament opening ahead—massive gravimetric shear! Wait… the aperture is destabilizing mid-transit! Captain, hold Pathfinder together! Beat 1: Reroute Reactor Power to Structural Shields!',
        quickText: 'APERTURE COLLAPSING! Beat 1/4: Reroute Reactor Power to Shields!',
        hint: 'Tap the highlighted Emergency Reactor Reroute button (cannot fail!).',
        spotlightTarget: 'ch0_collapse_action',
        actionRequired: 'collapse_beat_1',
        actionLabel: 'Beat 1/4: Reroute Reactor Power to Shields',
      },
      {
        speaker: 'astra7',
        text: 'Shield harmonics holding—aperture walls closing fast! Beat 2: Burn emergency Fuel thrusters to punch through the throat of the collapse!',
        quickText: 'Beat 2/4: Burn Emergency Fuel Thrusters!',
        hint: 'Tap the highlighted Burn Emergency Fuel Thrusters button.',
        spotlightTarget: 'ch0_collapse_action',
        actionRequired: 'collapse_beat_2',
        actionLabel: 'Beat 2/4: Burn Emergency Fuel Thrusters',
      },
      {
        speaker: 'crew_pilot',
        text: 'Sheared station struts tumbling straight down the tunnel! Beat 3: Give the helm vector to evade collapsing debris!',
        quickText: 'Beat 3/4: Hard Helm Burn — Evade Collapsing Debris!',
        hint: 'Tap the highlighted Evade Collapsing Debris button.',
        spotlightTarget: 'ch0_collapse_action',
        actionRequired: 'collapse_beat_3',
        actionLabel: 'Beat 3/4: Evade Collapsing Debris',
      },
      {
        speaker: 'crew_secmed',
        text: 'We’re almost clear of the event horizon! Beat 4: Issue Crew Emergency Action—seal bulkheads and brace for hard ejection!',
        quickText: 'Beat 4/4: Issue Crew Emergency Brace & Seal Bulkheads!',
        hint: 'Tap the highlighted Issue Crew Emergency Action button.',
        spotlightTarget: 'ch0_collapse_action',
        actionRequired: 'collapse_beat_4',
        actionLabel: 'Beat 4/4: Issue Crew Emergency Action',
      },
      {
        speaker: 'maren',
        text: '"Captain—if you can hear this, chart the—[STATIC]—find the Horizon—[CARRIER LOST]"',
        quickText: '"Captain—if you can hear this, chart the—[CARRIER LOST]"',
        hint: 'Watch the wormhole seal behind you, then proceed to your Expedition Briefing & Ship Selection.',
        spotlightTarget: 'ch0_collapse_cinematic',
        actionRequired: 'finish_chapter_zero',
        actionLabel: 'Proceed to Ship Selection & Sector I',
      },
    ],
  },
];

// ============================================================================
// PER-SCENE SAVE / RESUME PERSISTENCE (SANDBOXED FROM MAIN EXPEDITION SAVES)
// ============================================================================

export const CHAPTER_ZERO_STORAGE_KEY = 'driftline_chapter_zero_progress_v1';

export interface ChapterZeroProgress {
  sceneIndex: number;
  stepIndex: number;
  completedScenes: number[];
  captainProfile: CaptainProfile;
  quickMode: boolean;
  unlockedManualIds: string[];
  isReplay: boolean;
  savedAt: number;
}

export function loadChapterZeroProgress(): ChapterZeroProgress | null {
  try {
    const raw = localStorage.getItem(CHAPTER_ZERO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChapterZeroProgress>;
    if (
      typeof parsed.sceneIndex !== 'number' ||
      typeof parsed.stepIndex !== 'number'
    ) {
      return null;
    }
    const clampedScene = Math.max(
      0,
      Math.min(CHAPTER_ZERO_SCENES.length - 1, Math.floor(parsed.sceneIndex)),
    );
    const maxStep = CHAPTER_ZERO_SCENES[clampedScene].steps.length - 1;
    const clampedStep = Math.max(
      0,
      Math.min(maxStep, Math.floor(parsed.stepIndex)),
    );
    return {
      sceneIndex: clampedScene,
      stepIndex: clampedStep,
      completedScenes: Array.isArray(parsed.completedScenes)
        ? parsed.completedScenes.filter((n): n is number => typeof n === 'number')
        : [],
      captainProfile: parsed.captainProfile
        ? {
            ...createDefaultCaptainProfile(),
            ...parsed.captainProfile,
            name: sanitizeCaptainName(
              parsed.captainProfile.name,
              DEFAULT_CAPTAIN_NAME,
            ),
            shipName: sanitizeShipName(
              parsed.captainProfile.shipName,
              DEFAULT_CHAPTER_ZERO_SHIP_NAME,
            ),
          }
        : createDefaultCaptainProfile(),
      quickMode: Boolean(parsed.quickMode),
      unlockedManualIds: Array.isArray(parsed.unlockedManualIds)
        ? parsed.unlockedManualIds.filter((s): s is string => typeof s === 'string')
        : [],
      isReplay: Boolean(parsed.isReplay),
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveChapterZeroProgress(progress: ChapterZeroProgress): void {
  try {
    localStorage.setItem(
      CHAPTER_ZERO_STORAGE_KEY,
      JSON.stringify({...progress, savedAt: Date.now()}),
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function clearChapterZeroProgress(): void {
  try {
    localStorage.removeItem(CHAPTER_ZERO_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

// ============================================================================
// TUTORIAL REWARDS SUMMARY CONSTANTS
// ============================================================================

export const CHAPTER_ZERO_HANDOFF_REWARDS = {
  bonusScrap: 10,
  bonusProbes: 1,
  collapseStrainHullPenalty: 4,
  collapseStrainScoreFlair: '+5% Collapse Survivor Flair',
};
