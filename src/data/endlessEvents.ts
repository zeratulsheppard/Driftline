import {createRng} from '../../game/prng';
import {NarrativeEvent, SystemType} from '../../game/types';

// ============================================================================
// DEEP-VOID EXTENDED (SECTORS 4-6) & ENDLESS-ONLY EVENTS (SECTORS 7+)
// ============================================================================

export const DEEP_VOID_EVENTS: NarrativeEvent[] = [
  {
    id: 'deep_ancient_ruins_citadel',
    title: 'Obsidian Ring Citadel',
    subtitle: 'Extended Void // Precursor Ruins',
    systemTypes: ['anomaly', 'planet', 'derelict', 'star'],
    artKey: 'gate',
    allowCloakSlip: true,
    body: 'Beyond the Horizon Gate lies a dead star encircled by kilometer-tall obsidian monoliths. Their fractured data spires still hum with Old Navy telemetry blueprints and deep-sector wormhole vectors.',
    choices: [
      {
        id: 'deep_decode_citadel',
        label: 'Tap the Monolith Archive Core',
        description: 'Decode ancient schematics & gravimetric coordinates (Science check).',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'Ancient harmonic ledgers cascade across your terminal—revealing a recovered modular fragment, distant star lanes, and exit intel!',
        successDelta: {
          grantBlueprint: 'fragment',
          researchData: 3,
          revealRadius: 900,
          exitHint: 'reveal_direction',
          score: 320,
          grantXpSkill: 'science',
        },
        failText:
          'A defensive resonance ripple jolts your hull before an Archon Sentinel rises from the monolith shadow!',
        failDelta: {hull: -4, stress: 10},
        triggersEncounter: 'drone',
        encounterTitle: 'Citadel Archon Guard',
        encounterEnemies: [
          {archetype: 'drone', name: 'Archon Citadel Warden', hullScale: 1.15},
          {archetype: 'drone', name: 'Archon Sweeper'},
        ],
      },
      {
        id: 'deep_harvest_monolith',
        label: 'Harvest Rare Alloy & Fuel Cells',
        description: 'Strip outer precursor plating safely without waking the vault.',
        successText:
          'Dense alloy plates and sealed deuterium canisters bolster your deep-void reserves.',
        successDelta: {scrap: 30, fuel: 4, supplies: 2, score: 180},
      },
    ],
  },
  {
    id: 'deep_collapsing_space',
    title: 'Fracturing Metric Shear',
    subtitle: 'Extended Void // Collapsing Space',
    systemTypes: ['nebula', 'empty', 'anomaly', 'star'],
    artKey: 'phaseloom',
    allowCloakSlip: true,
    body: 'Space itself peels like torn parchment around a decaying wormhole knot. Trapped inside the metric fold floats an intact Old Navy courier pod crammed with supplies and emergency fuel.',
    choices: [
      {
        id: 'deep_thread_shear',
        label: 'Thread the Shear on Hard Thrusters',
        description: 'Snatch the courier pod before the metric fold snaps shut.',
        tags: ['risky'],
        skillCheck: {skill: 'piloting', difficulty: 3},
        successText:
          'Razor-thin piloting! Your grapple claws reel in the courier pod packed with fuel, rations, and a fresh probe.',
        successDelta: {
          fuel: 5,
          supplies: 5,
          probes: 1,
          scrap: 18,
          score: 290,
          grantXpSkill: 'piloting',
        },
        failText:
          'Gravity waves slam the dorsal spine as you abort the snatch, leaving crew rattled.',
        failDelta: {hull: -6, stress: 12, fuel: 1},
      },
      {
        id: 'deep_stabilize_field',
        label: 'Emit Stabilizing Resonance Pulse',
        description: 'Calm the metric shear to map adjacent links and soothe crew.',
        skillCheck: {skill: 'mechanics', difficulty: 3},
        successText:
          'Your drive harmonics smooth the fold, revealing hidden lanes and easing deck stress.',
        successDelta: {revealRadius: 720, stress: -10, researchData: 2, score: 220},
        failText: 'Capacitor feedback arcs across engineering (-3 Hull).',
        failDelta: {hull: -3, stress: 7},
      },
    ],
  },
  {
    id: 'deep_signal_beyond_map',
    title: 'Transmission From Coordinate Zero',
    subtitle: 'Beyond The Map // Uncharted Mystery',
    systemTypes: ['empty', 'anomaly', 'nebula', 'planet'],
    artKey: 'probe',
    allowCloakSlip: true,
    body: 'Your gravimetric dish catches a slow, crystalline voice speaking in exact Old Navy checksums from beyond the edge of the sector graph: “We built the Tessera hull to cross the rim. Follow the fifth-sector convergence.”',
    choices: [
      {
        id: 'deep_answer_zero',
        label: 'Transmit Driftline Identification Cipher',
        description: 'Open a calibrated two-way link to decode the signal.',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'A burst of pristine telemetry floods your Astrolab—revealing the sector’s Old Navy Shipyard location and tightening your exit zone!',
        successDelta: {
          revealShipyard: true,
          exitHint: 'narrow_zone',
          researchData: 4,
          stress: -8,
          score: 340,
          grantXpSkill: 'science',
        },
        failText:
          'The transmission fractures into haunting static that lingers across the intercom.',
        failDelta: {stress: 12, researchData: 1, score: 120},
      },
      {
        id: 'deep_record_passive',
        label: 'Record Passively & Rest Crew',
        description: 'Archive the mysterious carrier wave without answering.',
        successText:
          'The eerie carrier wave prints cleanly to tape while the crew takes a calm watch rotation.',
        successDelta: {researchData: 2, stress: -10, score: 150},
      },
    ],
  },
  {
    id: 'endless_edge_mirror_fleet',
    title: 'Ghost Armada at the Rim',
    subtitle: 'Endless Edge // Uncharted Mystery',
    systemTypes: ['anomaly', 'derelict', 'empty', 'star'],
    artKey: 'ship',
    allowCloakSlip: true,
    body: 'Dozens of silent, unpainted modular cruiser hulls drift in geometric formation along the absolute rim of charted space—mirrors of ships that never returned from deeper sectors.',
    choices: [
      {
        id: 'endless_board_mirror',
        label: 'Board the Lead Ghost Cruiser',
        description: 'Search the bridge for Old Navy schematics and fuel cells.',
        tags: ['risky'],
        skillCheck: {skill: 'security', difficulty: 4},
        successText:
          'Inside the frost-rimmed bridge you recover an intact modular blueprint spool, fuel cells, and dense alloy!',
        successDelta: {
          grantBlueprint: 'full',
          grantExoticWeapon: true,
          fuel: 4,
          scrap: 28,
          score: 420,
          grantXpSkill: 'security',
        },
        failText:
          'Phase-Loom constructs uncoil from the silent reactor bay and surround your vessel!',
        failDelta: {stress: 10},
        triggersEncounter: 'phaseloom',
        encounterTitle: 'Rim Convergence Guardians',
        encounterEnemies: [
          {archetype: 'phaseloom', name: 'Rim Phase-Loom Weaver', hullScale: 1.15},
          {archetype: 'drone', name: 'Archon Rim Escort'},
        ],
      },
      {
        id: 'endless_salute_drift',
        label: 'Log Hull Registries & Siphon Outer Tanks',
        description: 'Take safe fuel & supplies while honoring the lost crews.',
        successText:
          'Quiet salvage tops up fuel and supplies while strengthening crew resolve.',
        successDelta: {fuel: 4, supplies: 4, stress: -12, score: 210},
      },
    ],
  },
  {
    id: 'endless_milestone_anomaly_boss',
    title: 'Convergence Leviathan Node',
    subtitle: 'Milestone Sector Anomaly // Apex Contact',
    systemTypes: ['anomaly', 'star'],
    artKey: 'phaseloom',
    allowCloakSlip: false,
    body: 'A colossal multi-ringed Phase-Loom Anchor hovers beside a ruined Old Navy drydock spire, bending wormholes into a luminous crown. Defeating or outsmarting its guardians will yield extraordinary Milestone salvage!',
    choices: [
      {
        id: 'milestone_fight_apex',
        label: 'Engage the Convergence Guardians',
        description: 'Battle an Apex Phase-Loom & Archon Escort for massive scrap, fuel & a blueprint.',
        tags: ['risky', 'profitable'],
        successText: 'Battle stations! Apex guardians lock across all arcs!',
        successDelta: {grantBlueprint: 'fragment', score: 200},
        triggersEncounter: 'phaseloom',
        encounterTitle: 'Milestone Convergence Apex',
        encounterEnemies: [
          {
            archetype: 'phaseloom',
            name: 'Apex Phase-Loom Sovereign',
            hullScale: 1.3,
            attackScale: 1.12,
          },
          {
            archetype: 'drone',
            name: 'Archon Prime Sentinel',
            hullScale: 0.9,
          },
        ],
      },
      {
        id: 'milestone_diplomacy_apex',
        label: 'Broadcast Grand Harmonic Accord',
        description: 'Use high Diplomacy & Science to parley with the Convergence.',
        tags: ['diplomatic'],
        skillCheck: {skill: 'diplomacy', difficulty: 4},
        successText:
          'The vast rings chime in golden harmony—repairing your hull, refilling reserves, and revealing the entire sector!',
        successDelta: {
          hull: 14,
          fuel: 6,
          supplies: 5,
          scrap: 35,
          revealRadius: 1500,
          grantBlueprint: 'fragment',
          grantAlienReactor: true,
          stress: -16,
          score: 520,
          grantXpSkill: 'diplomacy',
        },
        failText:
          'The accord collapses—the Apex Guardians surge forward with weapons hot!',
        failDelta: {stress: 10},
        triggersEncounter: 'phaseloom',
        encounterTitle: 'Milestone Convergence Apex',
        encounterEnemies: [
          {
            archetype: 'phaseloom',
            name: 'Apex Phase-Loom Sovereign',
            hullScale: 1.25,
          },
          {archetype: 'drone', name: 'Archon Prime Sentinel', hullScale: 0.85},
        ],
      },
      {
        id: 'milestone_skirt_apex',
        label: 'Skirt the Gravity Crown Quietly',
        description: 'Avoid the Apex encounter and scoop drifting debris.',
        successText: 'You glide safely past the outer corona with modest scrap.',
        successDelta: {scrap: 16, fuel: 2, stress: -4, score: 130},
      },
    ],
  },
];

// 4 Rare Old Navy Exploration Events (appear across ALL sectors!)
export const OLD_NAVY_RUMOR_EVENTS: NarrativeEvent[] = [
  {
    id: 'old_navy_veteran_signal',
    title: 'Old Navy Drift Veteran',
    subtitle: 'Rare Contact // Experimental Cruiser Lore',
    systemTypes: ['station', 'star', 'planet', 'empty'],
    artKey: 'ship',
    allowCloakSlip: false,
    body: 'A weathered survey captain hails your bridge from a patched-up tug. Recognizing your Driftline hull markings, they lean forward over static: “The Old Navy abandoned experimental modular cruiser drydocks out here—Tessera-class frames. I still have the coordinates to this sector’s shipyard.”',
    choices: [
      {
        id: 'veteran_trade_coords',
        label: 'Trade 2 Supplies for Shipyard Coordinates',
        description: 'Reveal this sector’s Old Navy Shipyard directly on your star chart!',
        cost: {supplies: 2},
        successText:
          'The veteran beams over encrypted drydock coordinates! The sector’s Old Navy Shipyard lights up on your chart.',
        successDelta: {
          revealShipyard: true,
          score: 180,
          stress: -6,
        },
      },
      {
        id: 'veteran_diplomacy_story',
        label: 'Swap Chart Logs & Hear Their Story',
        description: 'Use Diplomacy to earn both the Shipyard coordinates and a damaged blueprint fragment!',
        tags: ['diplomatic'],
        skillCheck: {skill: 'diplomacy', difficulty: 2},
        successText:
          'Moved by your voyage logs, the old captain hands over both the shipyard coordinates and a scarred modular schematic chip!',
        successDelta: {
          revealShipyard: true,
          grantBlueprint: 'fragment',
          score: 240,
          grantXpSkill: 'diplomacy',
        },
        failText:
          'The veteran chuckles and still marks the rough shipyard bearing on your map.',
        failDelta: {revealShipyard: true, score: 110},
      },
      {
        id: 'veteran_farewell',
        label: 'Wish Them Safe Drift',
        description: 'Conserve reserves and enjoy a warm morale boost.',
        successText: 'Friendly stories over open comms lift crew spirits.',
        successDelta: {stress: -10, score: 75},
      },
    ],
  },
  {
    id: 'black_market_blueprint_broker',
    title: 'Encrypted Schematic Broker',
    subtitle: 'Rare Contact // Black-Market Archive',
    systemTypes: ['station', 'nebula', 'derelict'],
    artKey: 'station',
    allowCloakSlip: true,
    body: 'An unflagged data-skiff slides alongside your hull broadcasting a clean Old Navy seal. Their broker offers black-market Tessera modular blueprints pulled from derelict drydocks—for a steep scrap price.',
    choices: [
      {
        id: 'broker_buy_full_bp',
        label: 'Buy Complete Tessera Blueprint (-32 Scrap)',
        description: 'Acquire a guaranteed complete unowned modular subsystem blueprint.',
        cost: {scrap: 32},
        successText:
          'Encrypted Old Navy schematic spools verify clean in your Shipyard Archive!',
        successDelta: {
          grantBlueprint: 'full',
          score: 260,
        },
      },
      {
        id: 'broker_buy_fragment',
        label: 'Buy Damaged Blueprint Fragment (-16 Scrap)',
        description: 'Acquire a Damaged Fragment (2 fragments assemble a full blueprint) + Shipyard location.',
        cost: {scrap: 16},
        successText:
          'You secure the partial schematic chip and extract the broker’s shipyard beacon.',
        successDelta: {
          grantBlueprint: 'fragment',
          revealShipyard: true,
          score: 170,
        },
      },
      {
        id: 'broker_hack_vault',
        label: 'Siphon Their Shipyard Coordinates Silently',
        description: 'Use Science/EWAR to copy the shipyard beacon without paying.',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'Clean passive tap! The broker jumps out none the wiser while this sector’s Old Navy Shipyard lights up on your map.',
        successDelta: {
          revealShipyard: true,
          researchData: 2,
          score: 210,
          grantXpSkill: 'science',
        },
        failText:
          'Their counter-intrusion suite trips and a hired Corsair escort moves to intercept!',
        failDelta: {stress: 7},
        triggersEncounter: 'corsair',
      },
    ],
  },
  {
    id: 'derelict_archive_cache',
    title: 'Old Navy Archive Vault Pod',
    subtitle: 'Rare Discovery // Drifting Schematic Cache',
    systemTypes: ['derelict', 'anomaly', 'planet'],
    artKey: 'derelict',
    allowCloakSlip: true,
    body: 'Tucked inside a fractured asteroid shadow floats a hexagonal Old Navy archive capsule stamped “PROJECT TESSERA — EXPERIMENTAL MODULAR CRUISER”. Its magnetic lock still accepts a bypass sequence.',
    choices: [
      {
        id: 'cache_crack_clean',
        label: 'Bypass Archive Magnetic Lock',
        description: 'Extract an intact modular blueprint cleanly (Engineering check).',
        skillCheck: {skill: 'mechanics', difficulty: 3},
        successText:
          'The magnetic seals hiss open! Inside sits a pristine Old Navy blueprint core alongside spare scrap alloy!',
        successDelta: {
          grantBlueprint: 'full',
          grantWeaponMod: true,
          scrap: 14,
          score: 280,
          grantXpSkill: 'mechanics',
        },
        failText:
          'A thermal fuse scorches half the crystal wafer—you still recover a Damaged Fragment and shipyard beacon.',
        failDelta: {
          grantBlueprint: 'fragment',
          revealShipyard: true,
          hull: -2,
          stress: 6,
          score: 140,
        },
      },
      {
        id: 'cache_scan_beacon',
        label: 'Pull External Drydock Beacon & Scrap',
        description: 'Safely reveal the sector’s Old Navy Shipyard without risking the seal.',
        successText:
          'External transponder logs reveal the Old Navy Shipyard cleanly alongside salvaged plating.',
        successDelta: {
          revealShipyard: true,
          scrap: 16,
          score: 160,
        },
      },
    ],
  },
];

export function pickDeepVoidOrOldNavyEvent(
  seed: string,
  turn: number,
  sector: number,
  nodeType: SystemType,
  seenEventIds: string[],
  isMilestoneNode: boolean,
): NarrativeEvent | null {
  const rng = createRng(`${seed}:specialev:s${sector}:t${turn}:${nodeType}`);

  // Milestone anomaly boss event on 5th sectors
  if (
    isMilestoneNode &&
    !seenEventIds.includes('endless_milestone_anomaly_boss')
  ) {
    const bossEv = DEEP_VOID_EVENTS.find(
      (e) => e.id === 'endless_milestone_anomaly_boss',
    );
    if (bossEv) return bossEv;
  }

  // ~14% chance for a rare Old Navy rumor/cache event in any sector
  const unseenOldNavy = OLD_NAVY_RUMOR_EVENTS.filter(
    (e) => e.systemTypes.includes(nodeType) && !seenEventIds.includes(e.id),
  );
  if (unseenOldNavy.length > 0 && rng.chance(0.16)) {
    return rng.pick(unseenOldNavy);
  }

  // Sectors 4+: ~38% chance for Extended/Endless deep-void events
  if (sector >= 4) {
    const deepPool = DEEP_VOID_EVENTS.filter(
      (e) =>
        e.id !== 'endless_milestone_anomaly_boss' &&
        e.systemTypes.includes(nodeType) &&
        (sector >= 7 || e.id !== 'endless_edge_mirror_fleet'),
    );
    const unseenDeep = deepPool.filter((e) => !seenEventIds.includes(e.id));
    const finalPool = unseenDeep.length > 0 ? unseenDeep : deepPool;
    if (finalPool.length > 0 && rng.chance(0.38)) {
      return rng.pick(finalPool);
    }
  }

  return null;
}
