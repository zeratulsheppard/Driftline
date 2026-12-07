// ============================================================================
// ORRERY FIELD MANUAL (SEARCHABLE GLOSSARY) & 100% SYSTEM COVERAGE CHECKLIST
// Modular data file — append new entries & audit mappings as systems expand.
// ============================================================================

export type ManualCategoryId =
  | 'navigation'
  | 'crew_trade'
  | 'combat_systems'
  | 'relics_fleet'
  | 'voyage_meta';

export interface ManualCategoryMeta {
  id: ManualCategoryId;
  label: string;
  shortLabel: string;
  accentColor: string;
}

export const MANUAL_CATEGORIES: ManualCategoryMeta[] = [
  {
    id: 'navigation',
    label: 'Navigation & Signals',
    shortLabel: 'Navigation',
    accentColor: '#22d3ee',
  },
  {
    id: 'crew_trade',
    label: 'Crew & Stations',
    shortLabel: 'Crew & Trade',
    accentColor: '#34d399',
  },
  {
    id: 'combat_systems',
    label: 'Combat, Power & Drones',
    shortLabel: 'Combat',
    accentColor: '#f59e0b',
  },
  {
    id: 'relics_fleet',
    label: 'Relics, Hacking & Fleet',
    shortLabel: 'Relics & Fleet',
    accentColor: '#a78bfa',
  },
  {
    id: 'voyage_meta',
    label: 'Voyages, Saves & Archives',
    shortLabel: 'Voyages',
    accentColor: '#38bdf8',
  },
];

export interface FieldManualEntry {
  id: string;
  title: string;
  category: ManualCategoryId;
  sceneNumber: number; // Chapter 0 scene that introduces or covers this topic (1-8)
  accentColor: string;
  loreQuote: string;
  summary: string;
  keyPoints: string[];
  keywords: string[];
}

export const FIELD_MANUAL_ENTRIES: FieldManualEntry[] = [
  {
    id: 'nav_starmap',
    title: 'Navigation & Star Map',
    category: 'navigation',
    sceneNumber: 2,
    accentColor: '#22d3ee',
    loreQuote:
      '"Never trust an unmapped star. Write a note before the corridor forgets you." — Orrery Cartographer Maxim',
    summary:
      'Each sector is a procedurally seeded network of 30–58 star systems shrouded in fog of war. Tap systems to inspect routes, drag to pan, pinch or use +/- to zoom, and double-tap empty space to recenter on your hull.',
    keyPoints: [
      'System types include Stars, Nebulae, Survey Worlds (Planets), Stations, Derelicts, Anomalies, Relic Sites, and Old Navy Shipyards.',
      'Survey Worlds can be surveyed once for a guaranteed 2–5 Supplies recovery.',
      'Add custom Tags & Notes to any system to remember hazards, merchants, or unresolved landmarks.',
      'Telemetry Probes scan adjacent links ahead of jumping, revealing wormhole safety, destination type, and remote Exit Signal bars.',
    ],
    keywords: [
      'map',
      'star chart',
      'fog of war',
      'probe',
      'planet',
      'survey',
      'tags',
      'notes',
      'pan',
      'zoom',
    ],
  },
  {
    id: 'wormholes_hazards',
    title: 'Wormholes & Hazards',
    category: 'navigation',
    sceneNumber: 2,
    accentColor: '#38bdf8',
    loreQuote:
      '"A stable filament is a gift. A collapsing filament is a dare." — Chief Surveyor Maren Oyelaran',
    summary:
      'Wormhole corridors connect adjacent star systems. Unsurveyed links display "?" until scanned by a Probe, Scout Drone, high Sensors, or traversed directly.',
    keyPoints: [
      'Stability states: Stable (safe multi-use), Decaying (may shift over turns), and Collapsing (single-use; seals behind you!).',
      'Directional arrows mark One-Way corridors — check return paths before leaping.',
      'Transit Hazards: Gravimetric Hull Stress (hull damage, reduced by Shields & Helm), Ionizing Radiation (crew HP & stress), and Chrono-Dilation (crew stress).',
      'Upgrading Propulsion or assigning a skilled Mechanic reduces multi-fuel jump costs (minimum 1 Fuel).',
    ],
    keywords: [
      'wormhole',
      'stable',
      'decaying',
      'collapsing',
      'one-way',
      'hazard',
      'radiation',
      'hull stress',
      'fuel',
    ],
  },
  {
    id: 'exit_signal',
    title: 'Exit Signal & Triangulation',
    category: 'navigation',
    sceneNumber: 3,
    accentColor: '#fbbf24',
    loreQuote:
      '"Follow the gravimetric hum; ignore the ghosts that mimic it." — ASTRA-7 Telemetry Core',
    summary:
      'Every sector holds one true Exit Wormhole. Your ship automatically logs a 5-bar Gravimetric Signal Strength reading and warmer/colder trend arrow (▲/▼/►) on arrival.',
    keyPoints: [
      'Assign a Science specialist to Sensors and upgrade Sensors (Lv.1–5) to extend range, narrow bearing arcs, and cut uncertainty.',
      'Use Log Reading (-1 Supply) across 3+ widely spaced systems to project a shrinking Triangulation Zone on the star chart.',
      'Nebulae, pulsars, and high sensor-officer stress produce uncertain (?) readings.',
      'Ghost Echoes emit false 4–5 bar spikes until visited, filtered via Echo Discriminator research, or exposed by Sensors Lv.4+.',
    ],
    keywords: [
      'exit',
      'signal',
      'triangulation',
      'log reading',
      'ghost echo',
      'nebula',
      'sensors',
      'research',
      'lab',
    ],
  },
  {
    id: 'crew_management',
    title: 'Crew Management, Loyalty & Swapping',
    category: 'crew_trade',
    sceneNumber: 4,
    accentColor: '#34d399',
    loreQuote:
      '"Hull plates weld fast. Trust takes three sectors to earn and one bad order to snap." — Maren Oyelaran',
    summary:
      'Your crew spans five species (Terran, Vaelor, Kethri, Solari, Orin-Synth) with six skills, personality traits, interpersonal bonds/clashes, stress, and loyalty.',
    keyPoints: [
      'Assign specialists to Helm (evasion/piloting), Engines (power/fuel), Weapons (damage/accuracy), Sensors (exit signal), Medbay (healing), and Lab (research data).',
      'High Stress (>=72%) triggers quirks (Paranoia, Insomnia, Insubordination). Unassigned rest, Medbay, Quarters upgrades, and Shore Leave relieve stress.',
      'High Loyalty (>=80) unlocks clutch Heroic Actions on failed checks; Low Loyalty (<30) risks order refusal or station desertion.',
      'At full crew capacity, recruiting opens the Crew Swap Screen with a clear Morale/Loyalty impact preview before confirming.',
    ],
    keywords: [
      'crew',
      'loyalty',
      'stress',
      'quirk',
      'swap',
      'recruit',
      'station',
      'helm',
      'medbay',
      'traits',
    ],
  },
  {
    id: 'stations_market',
    title: 'Stations, Market & Trade',
    category: 'crew_trade',
    sceneNumber: 5,
    accentColor: '#2dd4bf',
    loreQuote:
      '"Dock early, pay wages on time, and never skip the spare fuel canister." — Orrery Dockmaster Handbook',
    summary:
      'Five station types (Trade Hub, Military Outpost, Research Station, Mining Colony, Frontier Haven) offer Universal Markets, Crew Services, Weapon/Drone Bays, and Hacking Hardware.',
    keyPoints: [
      'Stock up on Fuel, Supplies, Telemetry Probes, Hull Repairs, Ordnance, and Drone Parts at prices tailored to each station type.',
      'Sell recovered Relic Cargo, trade goods, and map intel for Scrap.',
      'Crew Services include Payroll settlement, Hiring (with optional Background Check to expose hidden traits), Training, Medical Care, Quirk Therapy, and Shore Leave.',
      'Leaving crew unpaid at dock lowers loyalty and can trigger desertions.',
    ],
    keywords: [
      'station',
      'market',
      'trade',
      'supplies',
      'fuel',
      'wages',
      'payroll',
      'shore leave',
      'hire',
      'training',
    ],
  },
  {
    id: 'trader_negotiation',
    title: 'Trader Negotiation',
    category: 'crew_trade',
    sceneNumber: 5,
    accentColor: '#f59e0b',
    loreQuote:
      '"A good diplomat buys two crates of rations for the price of one." — Orrery Guild Charter',
    summary:
      'Before spending Scrap at a station market, attempt a diplomatic negotiation to improve terms and lower market prices across the station.',
    keyPoints: [
      'Diplomatic skill, Crew Loyalty, and Trader Mood govern negotiation success.',
      'Successful negotiations grant a station-wide discount (e.g. 15–25% off) for the duration of your visit.',
      'Aggressive or failed haggling can sour Trader Mood and lock in standard prices — read the trader cues carefully!',
    ],
    keywords: [
      'negotiate',
      'trader',
      'discount',
      'diplomacy',
      'mood',
      'haggle',
      'bargain',
    ],
  },
  {
    id: 'power_reactors',
    title: 'Power & Reactors',
    category: 'combat_systems',
    sceneNumber: 6,
    accentColor: '#facc15',
    loreQuote:
      '"Power is a zero-sum melody. Steal from Shields only when you know the shot will miss." — ASTRA-7',
    summary:
      'Your ship reactor generates finite Power Blocks (PWR) allocated across Weapons, Drones, Shields, Engines, Sensors, Cloak, Medbay, Lab, and Hacking Analyzers.',
    keyPoints: [
      'Adjust Power freely during Combat Planning or in the Ship & Reactor tab without ending your turn.',
      'Going over budget automatically trims lower-priority systems cleanly so your hull never locks up.',
      'Reserve Batteries provide emergency burst power once per combat; Power Relays preserve weapon charge when toggling weapons offline.',
      'Specialized Reactors (Military-Grade, Overclocked Core, Salvaged Alien Core) trade extra output for unique tactical perks and risks.',
    ],
    keywords: [
      'reactor',
      'power',
      'battery',
      'relays',
      'shields',
      'engines',
      'allocation',
      'overclock',
    ],
  },
  {
    id: 'weapons_hardpoints',
    title: 'Weapons, Hardpoints & Mods',
    category: 'combat_systems',
    sceneNumber: 6,
    accentColor: '#fb923c',
    loreQuote:
      '"Light turrets strip shields; heavy rails end arguments." — Orrery Tactical Primer',
    summary:
      'Weapons mount into sized Hardpoints (Light, Medium, Heavy, Bomb) with distinct power draw, charge turns, ammo types, shield-piercing, and Mk I–III upgrades.',
    keyPoints: [
      'Categories include Lasers, Beams (multi-system sweep once shields drop), Ion/EWAR (drains shields & locks electronic systems), Kinetic/Autocannons, Missiles/Torpedoes, and Exotic weaponry.',
      'Hardpoints can be upgraded in size or expanded at stations, and weapons accept Mods (Overcharged Coils, Piercing Matrix, Auto-Loader, etc.).',
      'Watch ammo reserves (Missiles, Torpedoes, Cannon Rounds, Void Bombs) and charge progress before committing a volley.',
    ],
    keywords: [
      'weapon',
      'hardpoint',
      'laser',
      'beam',
      'railgun',
      'missile',
      'torpedo',
      'ammo',
      'mod',
      'upgrade',
    ],
  },
  {
    id: 'weapon_targeting',
    title: 'Per-Weapon Targeting',
    category: 'combat_systems',
    sceneNumber: 6,
    accentColor: '#ef4444',
    loreQuote:
      '"Don’t waste an ion pulse on an unshielded hull when the escort’s missile rack is hot." — Maren Oyelaran',
    summary:
      'In multi-ship combat, every equipped weapon and launched attacking drone independently supports Focus, Manual, or Auto targeting across ships, internal systems, incoming threats, and enemy drones.',
    keyPoints: [
      'Focus tracks your selected primary enemy; Manual locks a specific enemy ship, internal system (Weapons, Shields, Engines, Sensors, Reactor, Crew, Drone Control), incoming threat, or enemy drone; Auto adapts dynamically.',
      'Color-coded SVG targeting lines preview Direct, Missile, Beam, Ion, and AoE trajectories with live hit-chance & shield warnings.',
      'Retargeting a partially charged weapon adds a +1t alignment delay (mitigated by Security crew or Shardwing Precision Stance).',
      'Sensors reveal enemy telegraphed intent so you can disable priority systems or intercept incoming ordnance.',
    ],
    keywords: [
      'targeting',
      'focus',
      'manual',
      'auto',
      'subsystem',
      'reticle',
      'intent',
      'retarget',
      'flak',
      'point defense',
    ],
  },
  {
    id: 'drones_bays',
    title: 'Drones & Drone Bays',
    category: 'combat_systems',
    sceneNumber: 6,
    accentColor: '#14b8a6',
    loreQuote:
      '"Launch during Planning, let them charge, and strike as one swarm." — Halcyon Flight Manual',
    summary:
      'Twelve shared autonomous drone classes operate from Drone Bays or Weapon Hardpoints across Combat, Defense, Support, and Recon roles (Mk I–III).',
    keyPoints: [
      'Launching or recalling a drone happens strictly during Combat Planning — it NEVER ends your turn or triggers premature enemy fire!',
      'Attacking Drones (Light/Standard/Heavy Combat, Ion) charge like weapons and fire alongside your weapons in the Firing phase; Defense Drones intercept missiles/torpedoes in Enemy Response; Repair & Mender Drones heal during Resolution.',
      'Utility Drones (Scout, Hacking, Salvage, Mining, Stealth) assist star-chart exploration, relic hacking, and passive resource recovery.',
      'Upgrade Drone Control Units, Bay Expansions, and Drone Link Augmentors at stations to field larger, faster-charging wings.',
    ],
    keywords: [
      'drone',
      'bay',
      'combat drone',
      'defense drone',
      'repair drone',
      'scout drone',
      'hacking drone',
      'planning',
      'launch',
    ],
  },
  {
    id: 'stealth_ewar',
    title: 'Stealth Cloak & EWAR',
    category: 'combat_systems',
    sceneNumber: 6,
    accentColor: '#c084fc',
    loreQuote:
      '"The cleanest firefight is the one the pirates never realize they lost." — Silent Tern Flight Log',
    summary:
      'Specialized hulls excel at Phase Cloaking and Electronic Warfare (Jam, Hack, Spoof) to control engagements without trading raw armor.',
    keyPoints: [
      'Cloak grants 100% evasion, allows 100% safe Retreat, and empowers ambush strikes (+50% to 2.5× damage on decloak). Launching passive/defense drones preserves Cloak!',
      'EWAR abilities: Jam (-50% enemy accuracy), Hack (Lock Weapons, Overload self-damage, or Crack Cargo), and Spoof (broadcast false cruiser IFF to rout electronic foes).',
      'Note: Organic contacts (Void Barnacles, Phase-Loom Entities) resist Electronic Warfare — always keep kinetic or beam backups.',
      'Escape options in every battle include Evade (+30% evasion & shield recharge), Negotiate, Bribe, and Retreat.',
    ],
    keywords: [
      'cloak',
      'stealth',
      'ewar',
      'jam',
      'hack',
      'spoof',
      'evade',
      'retreat',
      'bribe',
      'organic',
    ],
  },
  {
    id: 'relic_hacking',
    title: 'Relic Sites & Hex-Grid Hacking',
    category: 'relics_fleet',
    sceneNumber: 7,
    accentColor: '#22d3ee',
    loreQuote:
      '"Follow the cyan numbers downward, smash Repair Relays first, and never let Integrity hit zero." — Orrery Cryptanalysis Guide',
    summary:
      'Hidden Relic Sites (Precursor Ruins, Old Navy Wreckage, Lost Colony Archives, Corrupted Research Vaults) contain 2–6 locked containers opened via a turn-based Hex-Grid Hacking intrusion.',
    keyPoints: [
      'Your Breach Daemon has Integrity (HP) and Power (ATK), boosted by crew Science skill, Signal Spike, Cipher Buffer, and Hacking Module upgrades.',
      'Cyan distance numbers show shortest hex steps to the nearest unrevealed Vault Core, Defense, or Utility.',
      'Defensive Subsystems block adjacent unrevealed hexes: Bulkhead Gate (high HP), Hunter-Trace (high counter-ATK), Repair Relay (heals other defenses), Dampener Node (reduces Breach Power), and Corrupted Sentinel (spreads on Ancient vaults).',
      'Collect & trigger Utilities (Half-Bit Cleaver, Phase Shell, Patch Loop, Splinter Daemon, Signal Echo) or deploy a Hacking Drone (+1 auto-reveal/turn) to crack the Vault Core cleanly.',
    ],
    keywords: [
      'relic',
      'hacking',
      'hex',
      'breach daemon',
      'vault core',
      'bulkhead gate',
      'hunter-trace',
      'repair relay',
      'dampener node',
      'utility',
    ],
  },
  {
    id: 'old_navy_blueprints',
    title: 'Old Navy Blueprints & Modular Cruisers',
    category: 'relics_fleet',
    sceneNumber: 7,
    accentColor: '#60a5fa',
    loreQuote:
      '"Five interlocking modules from four lost lineages — assemble one of each and the Drydock wakes." — Shipyard Archive',
    summary:
      'Old Navy Shipyards and ancient Relic Vaults safeguard 20 modular blueprints across four lineages (Aegis, Tempest, Oracle, Havoc) and five subsystem categories (Core, Engines, Electronics, Weapons, Specialization).',
    keyPoints: [
      'Blueprint Fragments (1/2) automatically assemble into complete blueprints when a matching second fragment is recovered.',
      'Owning at least 1 blueprint in all 5 categories permanently unlocks the Tessera-class Modular Cruiser and its Power-Budget Ship Designer.',
      'Matching all 5 modules to a single lineage triggers a Pure Lineage synergy bonus and visual crest flourish.',
      'Blueprint collections persist permanently across runs in Meta-Progression.',
    ],
    keywords: [
      'old navy',
      'blueprint',
      'tessera',
      'modular',
      'shipyard',
      'aegis',
      'tempest',
      'oracle',
      'havoc',
    ],
  },
  {
    id: 'unlockable_fleet',
    title: 'Unlockable Fleet Vessels',
    category: 'relics_fleet',
    sceneNumber: 8,
    accentColor: '#14b8a6',
    loreQuote:
      '"Every lost hull in the Drift teaches a different way to survive." — Orrery Fleet Registry',
    summary:
      'Beyond the 5 starter survey hulls (Vanguard, Lancer, Bulwark, Wraith, Specter), 4 specialized unlockable vessels can be earned across runs and inspected in Ship Selection.',
    keyPoints: [
      'Nightshade-class "Umbra Lance" (Cloaked Ambush Striker): Unlock by completing Sector 3+ with Wraith OR escaping 15 hostile encounters under Cloak.',
      'Shardwing-class "Talon Crest" (3-Stance Variable-Geometry Destroyer — Bastion, Vector, Precision): Unlock via 20 combat victories OR a Lancer/Vanguard victory.',
      'Halcyon-class "Tether Wasp" (Drone Exploration Cruiser, 2–4 Drone Bays): Unlock by hacking 25 Relic Containers across runs OR winning with Specter.',
      'Tessera-class Modular Cruiser: Unlock by collecting 1 Old Navy blueprint in each of the 5 subsystem categories.',
    ],
    keywords: [
      'ships',
      'fleet',
      'nightshade',
      'shardwing',
      'halcyon',
      'tessera',
      'unlock',
      'vanguard',
      'lancer',
      'bulwark',
      'wraith',
      'specter',
    ],
  },
  {
    id: 'saves_ironman',
    title: 'Saving, Slots & Ironman Mode',
    category: 'voyage_meta',
    sceneNumber: 1,
    accentColor: '#38bdf8',
    loreQuote:
      '"Black-box redundancy keeps your survey log intact even when the console flickers." — ASTRA-7',
    summary:
      'Driftline continuously autosaves with automatic backup rotation, offers 3 Manual Save Slots, and supports Base64/JSON Export & Import for both active runs and Meta-Progression.',
    keyPoints: [
      'Autosave rotates your previous valid save into a Backup slot before writing — corrupted saves offer instant one-tap recovery.',
      'Ironman Mode (selectable on Ship Selection) awards +25% Final Score, disables manual save/load slots, and wipes the run save on vessel destruction.',
      'Export/Import codes in Saves & Settings preserve blueprints, custom Tessera designs, Captain Profile, Field Manual unlocks, and archives.',
    ],
    keywords: [
      'save',
      'autosave',
      'backup',
      'manual slot',
      'ironman',
      'export',
      'import',
    ],
  },
  {
    id: 'voyage_difficulty',
    title: 'Voyage Difficulty Tiers',
    category: 'voyage_meta',
    sceneNumber: 1,
    accentColor: '#22d3ee',
    loreQuote:
      '"Easy lanes have been mapped by dozens. Advanced corridors swallow convoys whole." — Driftline Charter Briefing',
    summary:
      'Voyage Difficulty is a run-wide balance setting picked at Ship Selection. Medium is the baseline game; Easy softens combat, resources and markets (score ×0.75); Hard and Advanced stiffen enemies, scarcity, hazards, stress and hacking defenses for bonus score (×1.25 / ×1.50). Difficulty cannot be raised mid-run.',
    keyPoints: [
      'Medium (default) mirrors the standard experience exactly — everything is ×1.0.',
      'Easy: enemies -25% hull/attack, +25% starting resources, cheaper markets (-15%), reduced stress and hazards. Final score ×0.75.',
      'Hard: enemies +25% hull/attack, -15% starting resources, +15% market prices, +25% hazards/+20% stress, tougher hack defenses. Final score ×1.25.',
      'Advanced: enemies +50% hull/attack, -25% starting resources, -30% rewards, +30% market prices, +50% hazards/+40% stress, 1 fewer starting probe, more multi-enemy encounters, crew desert at a higher loyalty threshold. Final score ×1.50.',
      'Chapter 0 always runs at the Easy-balance tutorial; the selector does not affect it.',
      'Personal bests are tracked separately per difficulty for each game mode (Standard, Extended, Endless).',
    ],
    keywords: [
      'voyage difficulty',
      'easy',
      'medium',
      'hard',
      'advanced',
      'difficulty',
      'balance',
    ],
  },
  {
    id: 'scoring_modes',
    title: 'Scoring, Extended & Endless Voyages',
    category: 'voyage_meta',
    sceneNumber: 8,
    accentColor: '#fbbf24',
    loreQuote:
      '"Sector III is the threshold home — or the doorstep to everything uncharted beyond." — Horizon Gate Charter',
    summary:
      'Charting Sectors I–III to the Horizon Gate completes a Standard Voyage, unlocking optional continuation into Extended (+3 harder sectors) or Endless Mode.',
    keyPoints: [
      'Score rewards charted sectors, explored systems, mapped wormholes, cracked relic containers, recovered blueprints, surviving crew, ship difficulty multipliers, depth multipliers, and Ironman (+25%).',
      'At Sector III you may End Voyage victoriously, push into Extended Voyage (Sectors IV–VI with resupply & Veteran Crew promotion), or enter Endless Mode.',
      'Endless Mode features Milestone Sectors every 5th sector and lets you Retire Safely anytime via the Menu or Sector Briefing for full score credit.',
    ],
    keywords: [
      'score',
      'horizon gate',
      'extended',
      'endless',
      'retire',
      'milestone',
      'victory',
    ],
  },
  {
    id: 'recap_archive',
    title: "Run Recap, Lore Codex & Captain's Archive",
    category: 'voyage_meta',
    sceneNumber: 8,
    accentColor: '#34d399',
    loreQuote:
      '"Every voyage leaves a wake in the ledger — share the seed, honor the crew, chart deeper next time." — Orrery Archive',
    summary:
      "Every completed, lost, or retired expedition generates a 5-tab Logbook Run Recap stored permanently in Captain's Archive alongside your discovered Lore Codex.",
    keyPoints: [
      'Logbook Recap displays Score Breakdown, Voyage Timeline, Living & Fallen Crew Awards (MVP, Battle-Hardened, Longest Serving), Ship Evolution, and a copyable Seed/Summary.',
      "Captain's Archive retains your last 20 voyages and personal records per mode (Standard, Extended, Endless).",
      'Lore Codex archives decrypted Precursor, Old Navy, and Lost Colony fragments recovered from Relic Sites across all runs.',
    ],
    keywords: [
      'recap',
      'logbook',
      'archive',
      'lore codex',
      'seed',
      'records',
      'awards',
      'epitaph',
    ],
  },
];

export const ALL_FIELD_MANUAL_IDS: string[] = FIELD_MANUAL_ENTRIES.map(
  (e) => e.id,
);

export function getFieldManualEntry(id: string): FieldManualEntry | undefined {
  return FIELD_MANUAL_ENTRIES.find((e) => e.id === id);
}

// ============================================================================
// EXPLICIT 100% SYSTEM COVERAGE AUDIT CHECKLIST
// Verifies every core Driftline game system maps to Chapter 0 & Field Manual.
// ============================================================================

export interface SystemCoverageAuditItem {
  systemKey: string;
  systemName: string;
  chapterZeroScene: number;
  chapterZeroSceneTitle: string;
  manualEntryId: string;
  verifiedCovered: boolean;
}

export const SYSTEM_COVERAGE_AUDIT: SystemCoverageAuditItem[] = [
  {
    systemKey: 'hud_layout_saves',
    systemName: 'Responsive HUD, Panels, Settings & Autosave/Slots/Ironman',
    chapterZeroScene: 1,
    chapterZeroSceneTitle: 'Scene 1 — Commissioning',
    manualEntryId: 'saves_ironman',
    verifiedCovered: true,
  },
  {
    systemKey: 'navigation_starmap',
    systemName: 'Fog-of-War Star Map, System Types, Notes/Tags & Probes',
    chapterZeroScene: 2,
    chapterZeroSceneTitle: 'Scene 2 — The Survey Route',
    manualEntryId: 'nav_starmap',
    verifiedCovered: true,
  },
  {
    systemKey: 'wormholes_hazards',
    systemName: 'Wormhole Stability, One-Way Links, Hazards & Jump Events',
    chapterZeroScene: 2,
    chapterZeroSceneTitle: 'Scene 2 — The Survey Route',
    manualEntryId: 'wormholes_hazards',
    verifiedCovered: true,
  },
  {
    systemKey: 'exit_signal_triangulation',
    systemName: '5-Bar Exit Signal, Sensors, Triangulation, Nebulae & Ghost Echoes',
    chapterZeroScene: 3,
    chapterZeroSceneTitle: 'Scene 3 — Faint Echoes',
    manualEntryId: 'exit_signal',
    verifiedCovered: true,
  },
  {
    systemKey: 'crew_loyalty_swapping',
    systemName: 'Crew Skills, Stations, Stress, Traits, Loyalty & Capacity Swap',
    chapterZeroScene: 4,
    chapterZeroSceneTitle: 'Scene 4 — Crew Quarters',
    manualEntryId: 'crew_management',
    verifiedCovered: true,
  },
  {
    systemKey: 'stations_market_services',
    systemName: 'Stations, Market Trade, Crew Services, Payroll & Ship Upgrades',
    chapterZeroScene: 5,
    chapterZeroSceneTitle: 'Scene 5 — Port of Call',
    manualEntryId: 'stations_market',
    verifiedCovered: true,
  },
  {
    systemKey: 'trader_negotiation',
    systemName: '3-Round Trader Negotiation & Trader Mood Diplomacy',
    chapterZeroScene: 5,
    chapterZeroSceneTitle: 'Scene 5 — Port of Call',
    manualEntryId: 'trader_negotiation',
    verifiedCovered: true,
  },
  {
    systemKey: 'reactor_power',
    systemName: 'Reactor Power Blocks, Over-Budget Rules & Batteries/Relays',
    chapterZeroScene: 6,
    chapterZeroSceneTitle: 'Scene 6 — Contact',
    manualEntryId: 'power_reactors',
    verifiedCovered: true,
  },
  {
    systemKey: 'weapons_hardpoints',
    systemName: 'Weapons, Hardpoints, Ammo, Charge Times & Mods',
    chapterZeroScene: 6,
    chapterZeroSceneTitle: 'Scene 6 — Contact',
    manualEntryId: 'weapons_hardpoints',
    verifiedCovered: true,
  },
  {
    systemKey: 'per_weapon_targeting',
    systemName: 'Per-Weapon Targeting (Focus / Manual / Auto) & System Damage',
    chapterZeroScene: 6,
    chapterZeroSceneTitle: 'Scene 6 — Contact',
    manualEntryId: 'weapon_targeting',
    verifiedCovered: true,
  },
  {
    systemKey: 'drones_4phase_combat',
    systemName: '4-Phase Combat Flow & Combat/Defense/Utility Drone Bays',
    chapterZeroScene: 6,
    chapterZeroSceneTitle: 'Scene 6 — Contact',
    manualEntryId: 'drones_bays',
    verifiedCovered: true,
  },
  {
    systemKey: 'stealth_ewar_escape',
    systemName: 'Stealth Cloak, EWAR (Jam/Hack/Spoof) & Tactical Escapes',
    chapterZeroScene: 6,
    chapterZeroSceneTitle: 'Scene 6 — Contact',
    manualEntryId: 'stealth_ewar',
    verifiedCovered: true,
  },
  {
    systemKey: 'relic_hex_hacking',
    systemName: 'Relic Sites, Hex-Grid Hacking, Defenses, Utilities & Lore Codex',
    chapterZeroScene: 7,
    chapterZeroSceneTitle: 'Scene 7 — The Old Relic',
    manualEntryId: 'relic_hacking',
    verifiedCovered: true,
  },
  {
    systemKey: 'old_navy_blueprints',
    systemName: 'Old Navy Shipyards, Blueprint Fragments & Tessera Cruiser',
    chapterZeroScene: 7,
    chapterZeroSceneTitle: 'Scene 7 — The Old Relic',
    manualEntryId: 'old_navy_blueprints',
    verifiedCovered: true,
  },
  {
    systemKey: 'unlockable_fleet',
    systemName: '5 Starter Hulls + Nightshade, Shardwing, Halcyon & Tessera Unlocks',
    chapterZeroScene: 8,
    chapterZeroSceneTitle: 'Scene 8 — The Collapse',
    manualEntryId: 'unlockable_fleet',
    verifiedCovered: true,
  },
  {
    systemKey: 'scoring_extended_endless',
    systemName: 'Sector I–III Horizon Gate, Scoring, Extended (+3) & Endless Modes',
    chapterZeroScene: 8,
    chapterZeroSceneTitle: 'Scene 8 — The Collapse',
    manualEntryId: 'scoring_modes',
    verifiedCovered: true,
  },
  {
    systemKey: 'recap_codex_archive',
    systemName: "5-Tab Logbook Run Recap, Lore Codex & Captain's Archive",
    chapterZeroScene: 8,
    chapterZeroSceneTitle: 'Scene 8 — The Collapse',
    manualEntryId: 'recap_archive',
    verifiedCovered: true,
  },
];
