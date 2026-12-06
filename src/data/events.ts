import {createRng} from '../../game/prng';
import {
  EventChoice,
  NarrativeEvent,
  ShipId,
  SystemType,
} from '../../game/types';

// ============================================================================
// 27+ BRANCHING EVENTS WITH SHIP-CLASS REACTIVE CHOICES & 3 STORY CHAINS
// ============================================================================

export const NARRATIVE_EVENTS: NarrativeEvent[] = [
  // --- STORY CHAIN 1: Echoes of the Survey Buoy (3 parts) ---
  {
    id: 'story_buoy_1',
    title: 'Driftline Buoy Alpha',
    subtitle: 'Story Signal [1/3] // Driftline Archive',
    systemTypes: ['derelict', 'star', 'anomaly'],
    artKey: 'probe',
    storyChainId: 'buoy_echo',
    storyStep: 1,
    allowCloakSlip: true,
    body: 'A battered survey buoy rotates slowly in low orbit, broadcasting an encrypted harmonic pulse stamped with Driftline telemetry headers from fifty years ago. Its memory core still hums beneath fractured shielding.',
    choices: [
      {
        id: 'specter_buoy_decrypt',
        label: 'Crack Archive Cipher via Signal Decryption',
        description:
          'Decrypt the sealed core cleanly with Whisper Array signal processors.',
        shipClasses: ['specter'],
        shipBadge: '[SPECTER DECRYPT]',
        successText:
          'Whisper Array peels back fifty-year-old encryption effortlessly! Distant wormholes flash onto your chart alongside cached fuel and scrap.',
        successDelta: {
          fuel: 3,
          scrap: 18,
          probes: 1,
          researchData: 3,
          exitHint: 'pinpoint_exit',
          score: 220,
          revealRadius: 720,
          revealExtraHop: true,
          grantXpSkill: 'science',
        },
        storyFlag: 'buoy_echo:1',
      },
      {
        id: 'decode',
        label: 'Decrypt the Archive Core',
        description: 'Extract old wormhole phase tables and sector bearings.',
        skillCheck: {skill: 'science', difficulty: 2},
        successText:
          'The core yields pristine phase harmonics! Nearby star systems light up on your chart and exit bearings sharpen.',
        successDelta: {
          fuel: 3,
          scrap: 12,
          researchData: 2,
          exitHint: 'reveal_direction',
          score: 180,
          revealRadius: 520,
          grantXpSkill: 'science',
        },
        failText:
          'A security surge scrambles the final sector block, scorching the sensor dish and rattling the bridge.',
        failDelta: {hull: -4, stress: 8, scrap: 6},
        storyFlag: 'buoy_echo:1',
      },
      {
        id: 'salvage',
        label: 'Strip the Alloy Casing',
        description: 'Ignore the encrypted memory and harvest the plating.',
        successText:
          'Your engineers slice clean titanium struts and recover a spare probe chassis.',
        successDelta: {
          scrap: 18,
          probes: 1,
          score: 100,
          grantXpSkill: 'mechanics',
        },
        storyFlag: 'buoy_echo:1',
      },
      {
        id: 'leave',
        label: 'Log Coordinates & Depart',
        description: 'Preserve the buoy intact to avoid drawing attention.',
        successText:
          'The crew records the beacon signature quietly, keeping morale steady.',
        successDelta: {stress: -5, score: 60},
      },
    ],
  },
  {
    id: 'story_buoy_2',
    title: 'The Second Relay Cairn',
    subtitle: 'Story Signal [2/3] // Driftline Archive',
    systemTypes: ['derelict', 'anomaly', 'nebula'],
    artKey: 'derelict',
    storyChainId: 'buoy_echo',
    storyStep: 2,
    allowCloakSlip: true,
    body: 'Another ancient survey marker hangs tethered to a split telemetry pod. Its log describes a precursor vessel that mapped a shortcut toward the Horizon Gate before losing hull coherence inside a collapsing corridor.',
    choices: [
      {
        id: 'sync',
        label: 'Synchronize Phase Bearings',
        description: 'Cross-reference the cairn data with your Astrolab.',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'The synchronized chart unveils multiple uncharted nodes and reveals a pressurized cache of deuterium cells!',
        successDelta: {
          fuel: 4,
          probes: 2,
          score: 260,
          revealRadius: 680,
          grantXpSkill: 'science',
        },
        failText:
          'Static interference overloads the console, leaving the team rattled though still holding partial scrap.',
        failDelta: {stress: 10, hull: -4, scrap: 10},
        storyFlag: 'buoy_echo:2',
      },
      {
        id: 'pod_breach',
        label: 'Cut Open the Sealed Supply Locker',
        description: 'Use magnetic torches to retrieve rations and parts.',
        skillCheck: {skill: 'mechanics', difficulty: 2},
        successText:
          'Inside lie vacuum-sealed rations, intact alloy plates, and a handwritten star chart.',
        successDelta: {
          supplies: 5,
          scrap: 16,
          score: 150,
          grantXpSkill: 'mechanics',
        },
        failText:
          'A depressurization kickback bruises the salvage lead before you seal the hatch.',
        failDelta: {damageHp: 14, supplies: 2, stress: 8},
        storyFlag: 'buoy_echo:2',
      },
    ],
  },
  {
    id: 'story_buoy_3',
    title: 'Vault of the First Navigator',
    subtitle: 'Story Signal [3/3] // Driftline Archive',
    systemTypes: ['anomaly', 'derelict', 'star'],
    artKey: 'gate',
    storyChainId: 'buoy_echo',
    storyStep: 3,
    allowCloakSlip: true,
    body: 'At the culmination of the ancient beacon chain floats an intact navigation vault, its beacon locked onto the Horizon Gate frequency. Automated clamps guard the final telemetry spool.',
    choices: [
      {
        id: 'handshake',
        label: 'Transmit Survey Command Handshake',
        description: 'Authenticate your vessel as a registered Driftline successor.',
        skillCheck: {skill: 'diplomacy', difficulty: 3},
        successText:
          'The vault unlocks with a crystalline chime! Full sector telemetry floods your chart alongside emergency reserve cells and high-grade alloy.',
        successDelta: {
          fuel: 5,
          supplies: 5,
          scrap: 32,
          probes: 2,
          stress: -14,
          score: 450,
          revealRadius: 1200,
          grantXpSkill: 'diplomacy',
        },
        failText:
          'The vault rejects the legacy cipher and discharges an EMP pulse before ejecting one emergency canister.',
        failDelta: {hull: -5, fuel: 2, scrap: 12, stress: 10},
        storyFlag: 'buoy_echo:3',
      },
      {
        id: 'override',
        label: 'Force Mechanical Clamps',
        description: 'Crack the vault physically with drive cutters.',
        skillCheck: {skill: 'mechanics', difficulty: 3},
        successText:
          'You pry open the outer drum and haul aboard dense alloy plating and sealed fuel flasks.',
        successDelta: {
          fuel: 4,
          scrap: 28,
          score: 300,
          grantXpSkill: 'mechanics',
        },
        failText:
          'A defensive sentinel wakes from stasis and locks weapons on your hull!',
        failDelta: {hull: -3, stress: 8},
        triggersEncounter: 'drone',
      },
    ],
  },

  // --- STORY CHAIN 2: The Singing Filament (3 parts) ---
  {
    id: 'story_filament_1',
    title: 'Resonance in the Dust',
    subtitle: 'Story Signal [1/3] // The Singing Filament',
    systemTypes: ['nebula', 'anomaly', 'planet'],
    artKey: 'phaseloom',
    storyChainId: 'singing_filament',
    storyStep: 1,
    allowCloakSlip: true,
    body: 'Your hull plates begin vibrating in a haunting three-note chord. External sensors show luminous cyan filaments drifting between wormhole mouths, pulsing in time with your crew’s heartbeats.',
    choices: [
      {
        id: 'harmonize',
        label: 'Tune Sensor Dish to the Chord',
        description: 'Record the spatial harmonics in the Astrolab.',
        skillCheck: {skill: 'science', difficulty: 2},
        successText:
          'The filaments part peacefully, revealing a pocket of ionized fuel particles and calming the crew’s nerves.',
        successDelta: {
          fuel: 3,
          stress: -10,
          score: 190,
          revealRadius: 480,
          grantXpSkill: 'science',
        },
        failText:
          'Feedback shrieks across the comms deck, leaving everyone with ringing ears and jagged nerves.',
        failDelta: {stress: 12, score: 60},
        storyFlag: 'singing_filament:1',
      },
      {
        id: 'dampen',
        label: 'Engage Hull Dampeners',
        description: 'Shield the vessel and skim the outer rim.',
        successText:
          'You pass safely through the rim while scooping trace scrap from trapped micro-asteroids.',
        successDelta: {scrap: 12, stress: -3, score: 90},
        storyFlag: 'singing_filament:1',
      },
    ],
  },
  {
    id: 'story_filament_2',
    title: 'Loom of Echoing Minds',
    subtitle: 'Story Signal [2/3] // The Singing Filament',
    systemTypes: ['anomaly', 'nebula'],
    artKey: 'phaseloom',
    storyChainId: 'singing_filament',
    storyStep: 2,
    allowCloakSlip: true,
    body: 'The harmonic filaments weave into an immense geometric veil spanning the system. A crystalline presence traces your sensor ring, awaiting a structured response.',
    choices: [
      {
        id: 'converse',
        label: 'Broadcast Mathematical Cadence',
        description: 'Answer the resonance with diplomacy and star-chart ratios.',
        skillCheck: {skill: 'diplomacy', difficulty: 3},
        successText:
          'Warm amber waves ripple over your hull—micro-fractures weld shut and crew exhaustion lifts like mist.',
        successDelta: {
          hull: 8,
          stress: -15,
          healHp: 20,
          score: 280,
          grantXpSkill: 'diplomacy',
        },
        failText:
          'Your cadence fractures; a Phase-Loom Entity materializes directly off the bow!',
        failDelta: {stress: 8},
        triggersEncounter: 'phaseloom',
      },
      {
        id: 'probe_filament',
        label: 'Launch Telemetry Probe into the Veil',
        description: 'Spend 1 Probe to harvest safe spatial telemetry.',
        cost: {probes: 1},
        successText:
          'The probe returns rich phase coordinates before dissolving, mapping surrounding links cleanly.',
        successDelta: {revealRadius: 720, scrap: 18, score: 240},
        storyFlag: 'singing_filament:2',
      },
    ],
  },
  {
    id: 'story_filament_3',
    title: 'Choir at the Verge',
    subtitle: 'Story Signal [3/3] // The Singing Filament',
    systemTypes: ['anomaly', 'nebula', 'star'],
    artKey: 'phaseloom',
    storyChainId: 'singing_filament',
    storyStep: 3,
    allowCloakSlip: true,
    body: 'The Singing Filament converges into a radiant ring mirroring the Horizon Gate itself. It remembers your prior cadence and offers to fold a corridor of clear telemetry ahead of your vessel.',
    choices: [
      {
        id: 'accept_chorus',
        label: 'Accept the Phase Alignment',
        description: 'Let the resonance tune your propulsion coils and chart.',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'Cyan radiance saturates the helm! Your hull knits together, fuel cells top off, and distant stars blink into focus.',
        successDelta: {
          hull: 10,
          fuel: 5,
          stress: -18,
          revealRadius: 1100,
          score: 460,
          grantXpSkill: 'science',
        },
        failText:
          'The spatial shear jolts your bulkheads, though you still harvest energized condensate.',
        failDelta: {hull: -5, fuel: 3, stress: 8, score: 180},
        storyFlag: 'singing_filament:3',
      },
      {
        id: 'decline',
        label: 'Sever Resonance & Burn Clear',
        description: 'Avoid risking crew sanity near an unknown intelligence.',
        successText:
          'Your helm pulls away cleanly, leaving the singing veil intact behind you.',
        successDelta: {stress: -8, score: 150, grantXpSkill: 'piloting'},
      },
    ],
  },

  // --- STORY CHAIN 3: Chrono-Wake Signals (3 parts) ---
  {
    id: 'story_chrono_1',
    title: 'Ghost Telemetry Echo',
    subtitle: 'Story Signal [1/3] // Chrono-Wake',
    systemTypes: ['empty', 'anomaly', 'star'],
    artKey: 'ship',
    storyChainId: 'chrono_wake',
    storyStep: 1,
    allowCloakSlip: true,
    body: 'Your scope briefly paints an identical ghost silhouette of your own ship 400 kilometers ahead—matching hull registration, slightly older timestamp—before it winks out inside a localized time-dilation eddy.',
    choices: [
      {
        id: 'trace_wake',
        label: 'Sample the Chrono-Wake',
        description: 'Fly close enough to capture its jettisoned flight recorder.',
        skillCheck: {skill: 'piloting', difficulty: 2},
        successText:
          'Your pilot threads the shear pocket and snags a pristine black-box core plus two spare telemetry probes!',
        successDelta: {
          probes: 2,
          scrap: 14,
          score: 200,
          grantXpSkill: 'piloting',
        },
        failText:
          'The eddy whips the ship sideways, bruising hull plating and rattling the crew.',
        failDelta: {hull: -4, stress: 10, scrap: 6},
        storyFlag: 'chrono_wake:1',
      },
      {
        id: 'medical_check',
        label: 'Monitor Crew Temporal Sync',
        description: 'Keep distance and run neurological baseline scans in Medbay.',
        skillCheck: {skill: 'medical', difficulty: 2},
        successText:
          'Early intervention prevents time-sickness; crew vitality and focus improve.',
        successDelta: {
          healHp: 15,
          stress: -12,
          score: 140,
          grantXpSkill: 'medical',
        },
        failText: 'Mild vertigo lingers through the watch rotation.',
        failDelta: {stress: 6},
      },
    ],
  },
  {
    id: 'story_chrono_2',
    title: 'Drifting Life-Pod From Tomorrow',
    subtitle: 'Story Signal [2/3] // Chrono-Wake',
    systemTypes: ['derelict', 'empty', 'planet'],
    artKey: 'derelict',
    storyChainId: 'chrono_wake',
    storyStep: 2,
    allowCloakSlip: true,
    body: 'A battered escape capsule drifts beside a dark moonlet. Its stenciled manifest lists a survivor whose cryo-clock is stamped two weeks ahead of your ship chronometer.',
    choices: [
      {
        id: 'revive',
        label: 'Dock & Revive the Survivor',
        description: 'Stabilize their cryo-vitals and offer them a berth aboard.',
        tags: ['rescue'],
        skillCheck: {skill: 'medical', difficulty: 2},
        successText:
          'The revival succeeds! The disoriented surveyor wakes alert and shares cached supply vouchers while asking to join your roster.',
        successDelta: {
          recruitCrew: true,
          supplies: 3,
          score: 280,
          grantXpSkill: 'medical',
        },
        failText:
          'The cryo-unit fails during thaw, leaving only emergency fuel flasks and heavy silence on deck.',
        failDelta: {fuel: 2, stress: 12, score: 90},
        storyFlag: 'chrono_wake:2',
      },
      {
        id: 'salvage_pod',
        label: 'Tow Fuel & Ration Modules Only',
        description: 'Leave the temporal survivor sealed and harvest external packs.',
        tags: ['cruel', 'profitable'],
        successText:
          'You detach intact fuel bladders and sealed rations without opening the hatch.',
        successDelta: {fuel: 3, supplies: 4, score: 140},
        storyFlag: 'chrono_wake:2',
      },
    ],
  },
  {
    id: 'story_chrono_3',
    title: 'Convergence Mirror',
    subtitle: 'Story Signal [3/3] // Chrono-Wake',
    systemTypes: ['anomaly', 'empty', 'star'],
    artKey: 'ship',
    storyChainId: 'chrono_wake',
    storyStep: 3,
    allowCloakSlip: true,
    body: 'A calm lens of bent starlight opens ahead—revealing a clear reflection of your vessel crossing the Horizon Gate intact. A temporal slipstream offers to slingshot your reserves forward.',
    choices: [
      {
        id: 'ride_lens',
        label: 'Ride the Slipstream Harmonics',
        description: 'Thread the gravitational lens to supercharge ship reserves.',
        skillCheck: {skill: 'piloting', difficulty: 3},
        successText:
          'Your vessel surfs the mirror current seamlessly! Fuel, supplies, and morale surge as the exit gate resonance stabilizes.',
        successDelta: {
          fuel: 5,
          supplies: 4,
          scrap: 24,
          stress: -16,
          score: 440,
          grantXpSkill: 'piloting',
        },
        failText:
          'A hull rib groans under temporal torque, though your capacitors still gain charge.',
        failDelta: {hull: -5, fuel: 3, stress: 8, score: 170},
        storyFlag: 'chrono_wake:3',
      },
      {
        id: 'anchor_clock',
        label: 'Anchor Ship Chronometer',
        description: 'Stay clear and log the anomaly for Survey Command.',
        successText: 'Clean telemetry earned with zero risk to hull or crew.',
        successDelta: {scrap: 16, probes: 1, stress: -6, score: 220},
      },
    ],
  },

  // --- STANDALONE EVENTS (19 DISTINCT ENCOUNTERS WITH SHIP-REACTIVE CHOICES) ---
  {
    id: 'station_hub_trade',
    title: 'Deep-Space Relay Station',
    subtitle: 'Orbital Waypoint // Resupply & Drydock',
    systemTypes: ['station'],
    artKey: 'station',
    allowCloakSlip: false,
    body: 'Docking beacons flare amber along the octagonal ring of a frontier Relay Station. Automated tug drones offer fuel synthesis, hull plating patches, ordnance restocks, fresh rations, and a bulletin board of stranded specialists.',
    choices: [
      {
        id: 'vanguard_restock_missiles',
        label: 'Restock Missile Magazine (-12 Scrap)',
        description: 'Load +6 Warhead Missiles and +3 Fuel from military bays.',
        shipClasses: ['vanguard'],
        shipBadge: '[VANGUARD ORDNANCE]',
        cost: {scrap: 12},
        successText:
          'Six fresh warheads lock smoothly into Longreach’s wing pods alongside pressurized fuel cells.',
        successDelta: {missiles: 6, fuel: 3, score: 110},
      },
      {
        id: 'bulwark_restock_ammo',
        label: 'Bulk Autocannon Crates (-8 Scrap)',
        description: 'Load +24 Autocannon Rounds and +4 Fuel cheaply.',
        shipClasses: ['bulwark'],
        shipBadge: '[BULWARK AMMO]',
        cost: {scrap: 8},
        successText:
          'Belts of fresh 40mm autocannon shells clatter into Ironside’s autoloaders alongside topped-off fuel.',
        successDelta: {cannonAmmo: 24, fuel: 4, score: 110},
      },
      {
        id: 'specter_hack_station_nav',
        label: 'Hack Restricted Navigation Records',
        description:
          'Silently tap the Relay’s encrypted routing server for hidden wormhole coordinates & exit triangulation.',
        shipClasses: ['specter'],
        shipBadge: '[SPECTER HACK]',
        successText:
          'Whisper Array siphons restricted sector charts without tripping a single alarm! Hidden wormholes brighten and exit triangulation narrows.',
        successDelta: {
          scrap: 16,
          fuel: 3,
          researchData: 2,
          exitHint: 'narrow_zone',
          revealRadius: 880,
          revealExtraHop: true,
          score: 210,
          grantXpSkill: 'science',
        },
      },
      {
        id: 'refuel_pack',
        label: 'Purchase Fuel & Rations (-14 Scrap)',
        description: 'Gain +6 Fuel and +6 Supplies from station silos.',
        cost: {scrap: 14},
        successText:
          'Fuel bladders hiss full and galley lockers brim with hydroponic rations.',
        successDelta: {fuel: 6, supplies: 6, stress: -6, score: 90},
      },
      {
        id: 'hull_patch',
        label: 'Drydock Hull Overhaul (-18 Scrap)',
        description: 'Restore +14 Hull integrity and +2 Telemetry Probes.',
        cost: {scrap: 18},
        successText:
          'Station welders seal hull breaches and rack two fresh telemetry probes.',
        successDelta: {hull: 14, probes: 2, score: 100},
      },
      {
        id: 'recruit_station',
        label: 'Contract a Stranded Specialist (-20 Scrap)',
        description: 'Recruit a new crew member and relieve crew stress.',
        cost: {scrap: 20},
        successText:
          'A seasoned specialist boards with their own tool kit, lifting spirits across the deck.',
        successDelta: {recruitCrew: true, stress: -10, score: 160},
      },
      {
        id: 'trade_charts',
        label: 'Exchange Star Telemetry',
        description: 'Share your mapped wormhole readings for fuel and shore leave.',
        skillCheck: {skill: 'diplomacy', difficulty: 2},
        successText:
          'The station quartermaster eagerly trades fuel cells, scrap credits, and medbay care for your drift charts.',
        successDelta: {
          fuel: 4,
          scrap: 16,
          healHp: 25,
          stress: -15,
          score: 140,
          grantXpSkill: 'diplomacy',
        },
        failText:
          'The quartermaster offers only basic free docking and a modest fuel stipend.',
        failDelta: {fuel: 2, supplies: 2, stress: -8},
      },
    ],
  },
  {
    id: 'station_black_market',
    title: 'Shadow Dock on the Ring',
    subtitle: 'Orbital Waypoint // Unregistered Bay',
    systemTypes: ['station'],
    artKey: 'station',
    allowCloakSlip: false,
    body: 'On the dark lee of the Relay Station, an unregistered salvage syndicate offers rare telemetry probes, ordnance, and surplus drive fuel—no questions asked, provided you settle quickly.',
    choices: [
      {
        id: 'vanguard_black_missiles',
        label: 'Buy Black-Market Warheads (-10 Scrap)',
        description: 'Acquire +5 Missiles and +2 Fuel from syndicate racks.',
        shipClasses: ['vanguard'],
        shipBadge: '[VANGUARD ORDNANCE]',
        cost: {scrap: 10},
        successText:
          'Unmarked armor-piercing warheads lock cleanly into Longreach’s racks.',
        successDelta: {missiles: 5, fuel: 2, score: 110},
      },
      {
        id: 'bulwark_black_ammo',
        label: 'Buy Surplus Cannon Belts (-6 Scrap)',
        description: 'Load +30 Cannon Rounds and +3 Fuel.',
        shipClasses: ['bulwark'],
        shipBadge: '[BULWARK AMMO]',
        cost: {scrap: 6},
        successText:
          'Heavy crates of tungsten-tipped rounds stack high in Ironside’s magazine.',
        successDelta: {cannonAmmo: 30, fuel: 3, score: 110},
      },
      {
        id: 'specter_black_decrypt',
        label: 'Siphon Smuggler Jump-Table',
        description: 'Intercept encrypted broker beacons for scrap and hidden routes.',
        shipClasses: ['specter'],
        shipBadge: '[SPECTER HACK]',
        successText:
          'Your signal interceptors grab the syndicate’s private wormhole map and skim a bounty ledger.',
        successDelta: {
          scrap: 20,
          revealRadius: 720,
          revealExtraHop: true,
          score: 180,
          grantXpSkill: 'science',
        },
      },
      {
        id: 'buy_probes',
        label: 'Acquire Surplus Probes (-12 Scrap)',
        description: 'Gain +3 Telemetry Probes and +3 Fuel.',
        cost: {scrap: 12},
        successText:
          'Three military-grade probes lock into your launch rails alongside sealed fuel cells.',
        successDelta: {probes: 3, fuel: 3, score: 110},
      },
      {
        id: 'haggle_free',
        label: 'Haggle Using Sector Rumors',
        description: 'Leverage your cartographic intel for free repairs and supplies.',
        skillCheck: {skill: 'diplomacy', difficulty: 3},
        successText:
          'The broker buys your wormhole hazard map for generous scrap and fresh rations.',
        successDelta: {
          scrap: 22,
          supplies: 4,
          hull: 6,
          score: 150,
          grantXpSkill: 'diplomacy',
        },
        failText:
          'Tempers flare—a Rift Corsair skiff undocks to collect an "exit tariff"!',
        failDelta: {stress: 8},
        triggersEncounter: 'corsair',
      },
      {
        id: 'rest_dock',
        label: 'Standard Docking & Shore Rest',
        description: 'Take free maintenance fuel and let crew decompress.',
        successText:
          'The crew enjoys gravity, warm meals, and quiet berths for a full cycle.',
        successDelta: {
          fuel: 2,
          supplies: 2,
          healHp: 20,
          stress: -18,
          score: 70,
        },
      },
    ],
  },
  {
    id: 'star_corona_scoop',
    title: 'Volatile Corona Well',
    subtitle: 'Solar System // Hydrogen Harvesting',
    systemTypes: ['star'],
    artKey: 'ship',
    allowCloakSlip: true,
    body: 'A luminous blue-white dwarf throws rich hydrogen filaments across its upper corona. Dipping the sensor ring close could replenish fuel tanks—if your helm holds steady.',
    choices: [
      {
        id: 'lancer_corona_overcharge',
        label: 'Tap Corona With High-Output Reactor',
        description:
          'Use Meridian’s magnetic containment to scoop max fuel and amplify sector scans.',
        shipClasses: ['lancer'],
        shipBadge: '[LANCER REACTOR]',
        successText:
          'Meridian’s heavy reactor core channels the solar plasma seamlessly—fuel surges and deep scans illuminate the fog!',
        successDelta: {
          fuel: 7,
          revealRadius: 720,
          score: 190,
          grantXpSkill: 'mechanics',
        },
      },
      {
        id: 'deep_scoop',
        label: 'Execute Close-Corona Scoop',
        description: 'Skim the magnetic arcs for high-yield fuel.',
        tags: ['risky'],
        skillCheck: {skill: 'piloting', difficulty: 2},
        successText:
          'Brilliant plasma skims across the collector vents—fuel reserves surge!',
        successDelta: {fuel: 6, score: 140, grantXpSkill: 'piloting'},
        failText:
          'A sudden solar prominence scorches the dorsal armor before you pull up.',
        failDelta: {fuel: 2, hull: -5, stress: 9},
      },
      {
        id: 'safe_skim',
        label: 'Conservative Outer-Orbit Skim',
        description: 'Harvest a smaller amount with zero hull risk.',
        successText: 'Steady intake tops off your reserve canisters safely.',
        successDelta: {fuel: 3, score: 80},
      },
      {
        id: 'solar_study',
        label: 'Calibrate Sensors on Flare Spectrum',
        description: 'Use the starlight to triangulate hidden nearby nodes.',
        skillCheck: {skill: 'science', difficulty: 2},
        successText:
          'Interferometry reveals adjacent star signatures across the local fog!',
        successDelta: {revealRadius: 560, score: 150, grantXpSkill: 'science'},
        failText: 'Glare saturates the optic array without clear readings.',
        failDelta: {stress: 5},
      },
    ],
  },
  {
    id: 'star_amber_giant',
    title: 'Dying Amber Giant',
    subtitle: 'Solar System // Gravity Slingshot',
    systemTypes: ['star'],
    artKey: 'probe',
    allowCloakSlip: true,
    body: 'A swollen amber star sheds glowing shells of heavy minerals. An automated mining barge drifts behind a spinning asteroid choke point, its transponder looping a low-battery chirp.',
    choices: [
      {
        id: 'lancer_snipe_choke',
        label: 'Precision-Snipe Asteroid Choke Point',
        description:
          'Shatter the spinning keystone rock with Meridian’s Rail Cannon for clean salvage.',
        shipClasses: ['lancer'],
        shipBadge: '[LANCER RAIL]',
        successText:
          'One hypervelocity slug splits the keystone cleanly! Your crew docks unopposed and harvests refined ingots and fuel rods.',
        successDelta: {
          scrap: 26,
          fuel: 4,
          score: 195,
          grantXpSkill: 'mechanics',
        },
      },
      {
        id: 'salvage_barge',
        label: 'Board & Extract Refined Ore',
        description: 'Harvest refined alloys and fuel rods from the barge.',
        tags: ['profitable', 'risky'],
        skillCheck: {skill: 'mechanics', difficulty: 2},
        successText:
          'You decouple pristine alloy ingots and intact fuel rods cleanly.',
        successDelta: {
          scrap: 24,
          fuel: 3,
          score: 160,
          grantXpSkill: 'mechanics',
        },
        failText:
          'An Archon Sentinel Drone emerges from the barge shadow to defend its claim!',
        failDelta: {hull: -2},
        triggersEncounter: 'drone',
      },
      {
        id: 'slingshot',
        label: 'Gravity-Assist Calibration',
        description: 'Use the star’s well to cool propulsion coils and rest.',
        successText:
          'The crew enjoys a smooth orbital glide while repairs settle.',
        successDelta: {hull: 4, stress: -8, fuel: 1, score: 90},
      },
    ],
  },
  {
    id: 'nebula_gas_pocket',
    title: 'Bioluminescent Ion Cloud',
    subtitle: 'Ion Nebula // Sensor Blindspot',
    systemTypes: ['nebula'],
    artKey: 'phaseloom',
    allowCloakSlip: true,
    body: 'Thick cyan mist wraps your vessel in static snow. Buried within the charged clouds, faint metallic pings suggest an old smuggler cache guarded by drifting debris and mines.',
    choices: [
      {
        id: 'bulwark_plow_debris',
        label: 'Plow Straight Through Debris Field',
        description:
          'Trust Ironside’s Reinforced Plating to shrug off micro-debris and claim the stash.',
        shipClasses: ['bulwark'],
        shipBadge: '[BULWARK PLATING]',
        successText:
          'Sparks dance harmlessly off Ironside’s thick prow! You smash straight to the cargo pod and haul aboard fuel, scrap, and ammo crates.',
        successDelta: {
          scrap: 24,
          fuel: 4,
          cannonAmmo: 15,
          hull: -1,
          score: 195,
        },
      },
      {
        id: 'wraith_nebula_cloak',
        label: 'Ghost Through Sensor Mines Cloaked',
        description:
          'Phase-cloak Silent Tern to slip past proximity triggers and empty the cache.',
        shipClasses: ['wraith'],
        shipBadge: '[WRAITH CLOAK]',
        successText:
          'The mines never even chirp as Silent Tern glides inside and cleans out the smuggler reserve!',
        successDelta: {
          scrap: 22,
          fuel: 4,
          supplies: 3,
          score: 205,
          grantXpSkill: 'piloting',
        },
      },
      {
        id: 'probe_cloud',
        label: 'Fire a Telemetry Probe (-1 Probe)',
        description: 'Safely map the cache without exposing your hull.',
        cost: {probes: 1},
        successText:
          'The probe pinpoints a floating stash of fuel cells, rations, and scrap while bypassing a minefield!',
        successDelta: {fuel: 4, supplies: 4, scrap: 20, score: 190},
      },
      {
        id: 'creep_in',
        label: 'Creep In on Silent Thrusters',
        description: 'Rely on Helm skill to reach the metallic pings.',
        skillCheck: {skill: 'piloting', difficulty: 3},
        successText:
          'You slip past dormant magnetic mines and haul in a full cargo pod.',
        successDelta: {
          scrap: 24,
          fuel: 3,
          score: 180,
          grantXpSkill: 'piloting',
        },
        failText:
          'Static cracks—two Rift Corsair skiffs drop out of the mist right across your bow!',
        failDelta: {stress: 8},
        triggersEncounter: 'corsair',
        encounterTitle: 'Rift Corsair Ambush Pack',
        encounterEnemies: [{archetype: 'corsair'}, {archetype: 'corsair'}],
      },
      {
        id: 'collect_ion',
        label: 'Vent Condensers & Move On',
        description: 'Collect trace fuel dust from the outer veil.',
        successText:
          'A quiet harvest keeps supplies steady without waking whatever lurks inside.',
        successDelta: {fuel: 2, stress: -4, score: 75},
      },
    ],
  },
  {
    id: 'nebula_spore_bloom',
    title: 'Luminous Spore Drift',
    subtitle: 'Ion Nebula // Bio-Luminescence',
    systemTypes: ['nebula'],
    artKey: 'barnacle',
    allowCloakSlip: true,
    body: 'Millions of vacuum-hardened crystalline spores cling to your sensor ring, emitting soothing turquoise light while massive organic barnacle clusters drift sluggishly through the mist.',
    choices: [
      {
        id: 'culture_spores',
        label: 'Harvest Bio-Nutrients in Medbay',
        description: 'Synthesize medicinal gel and fresh rations from the bloom.',
        skillCheck: {skill: 'medical', difficulty: 2},
        successText:
          'Your medic synthesizes clean protein paste and sedative tonics—everyone breathes easier.',
        successDelta: {
          supplies: 5,
          healHp: 22,
          stress: -12,
          score: 170,
          grantXpSkill: 'medical',
        },
        failText:
          'Disturbed by your collectors, a massive Void Barnacle Drifter latches onto your approach vector!',
        failDelta: {stress: 8, supplies: 1},
        triggersEncounter: 'barnacle',
      },
      {
        id: 'purge_vents',
        label: 'Thermal Purge & Scrape Minerals',
        description: 'Burn off the spores and collect crystalline residue.',
        skillCheck: {skill: 'mechanics', difficulty: 2},
        successText:
          'The crystal slag refines into high-grade hull composite and scrap.',
        successDelta: {
          scrap: 18,
          hull: 4,
          score: 130,
          grantXpSkill: 'mechanics',
        },
        failText: 'Overheated vents warp a seal plate before cooling down.',
        failDelta: {hull: -3, scrap: 8},
      },
    ],
  },
  {
    id: 'derelict_survey_hulk',
    title: 'Split Bulkhead Freighter',
    subtitle: 'Drifting Derelict // Salvage Operation',
    systemTypes: ['derelict'],
    artKey: 'derelict',
    allowCloakSlip: true,
    body: 'A broken cargo hauler tumbles silently between two ice fragments. Amber distress strobes still blink inside its jammed armored vault, and its fuel manifold appears half-pressurized.',
    choices: [
      {
        id: 'vanguard_blast_vault',
        label: 'Blast Sealed Vault With 1 Missile',
        description:
          'Spend 1 Missile to crack the jammed ordnance bay and recover munitions + alloy.',
        shipClasses: ['vanguard'],
        shipBadge: '[VANGUARD SALVO]',
        cost: {missiles: 1},
        successText:
          'A precision warhead pops the vault bulkhead wide! Inside sit intact fuel canisters, dense alloy plates, and 4 salvageable missiles.',
        successDelta: {
          fuel: 4,
          scrap: 26,
          missiles: 4,
          score: 215,
        },
      },
      {
        id: 'bulwark_ram_hulk',
        label: 'Shear Debris With Reinforced Plating',
        description:
          'Push aside the collapsing girder plates safely with Ironside’s armored bow.',
        shipClasses: ['bulwark'],
        shipBadge: '[BULWARK PLATING]',
        successText:
          'Ironside shoves the buckled bulkheads aside effortlessly, exposing crates of scrap, fuel, and cannon rounds!',
        successDelta: {
          fuel: 3,
          scrap: 26,
          cannonAmmo: 16,
          score: 195,
        },
      },
      {
        id: 'specter_derelict_decrypt',
        label: 'Decrypt Black-Box Data Core',
        description:
          'Download hidden wormhole jump logs, expose false echoes, and unlock the cargo bay remotely.',
        shipClasses: ['specter'],
        shipBadge: '[SPECTER DECRYPT]',
        successText:
          'Whisper Array unlocks the freighter’s flight recorder—hidden wormholes illuminate and exit vectors tighten across the sector!',
        successDelta: {
          scrap: 22,
          probes: 1,
          researchData: 3,
          exitHint: 'narrow_zone',
          revealRadius: 820,
          revealExtraHop: true,
          score: 210,
          grantXpSkill: 'science',
        },
      },
      {
        id: 'breach_hold',
        label: 'Send Armed Salvage Team',
        description: 'Clear the dark hold and haul out everything usable.',
        skillCheck: {skill: 'security', difficulty: 2},
        successText:
          'Your security lead disables a malfunctioning loader turret and secures fuel, rations, and scrap!',
        successDelta: {
          fuel: 4,
          supplies: 3,
          scrap: 22,
          missiles: 2,
          cannonAmmo: 12,
          droneParts: 1,
          grantWeaponMod: true,
          score: 185,
          grantXpSkill: 'security',
        },
        failText:
          'A rogue turret opens fire in the corridor—one crew member takes shrapnel before retreating.',
        failDelta: {damageHp: 18, scrap: 10, stress: 10},
      },
      {
        id: 'siphon_exterior',
        label: 'Siphon External Fuel Manifold',
        description: 'Tap the hull lines from outside without boarding.',
        skillCheck: {skill: 'mechanics', difficulty: 2},
        successText:
          'Clean umbilical coupling yields crisp reserve fuel and spare valves.',
        successDelta: {
          fuel: 4,
          scrap: 12,
          score: 130,
          grantXpSkill: 'mechanics',
        },
        failText:
          'A Void Barnacle Drifter detaches from the shadow of the hull and lunges toward your ship!',
        failDelta: {fuel: 1, hull: -2, stress: 5},
        triggersEncounter: 'barnacle',
      },
      {
        id: 'scan_logs',
        label: 'Download Flight Telemetry Only',
        description: 'Pull navigation logs from a safe standoff distance.',
        successText:
          'The freighter’s last ping exposes surrounding star systems on your map.',
        successDelta: {revealRadius: 500, score: 110},
      },
    ],
  },
  {
    id: 'derelict_cryo_liner',
    title: 'Silent Cryo-Bark',
    subtitle: 'Drifting Derelict // Distress Signal',
    systemTypes: ['derelict'],
    artKey: 'derelict',
    allowCloakSlip: true,
    body: 'One amber cryo-berth still glows green inside an ancient research hull. A single technician sleeps inside while power reserves bleed toward zero.',
    choices: [
      {
        id: 'extract_sleeper',
        label: 'Perform Emergency Cryo-Extraction',
        description: 'Revive the sleeper and review their dossier for recruitment.',
        tags: ['rescue'],
        skillCheck: {skill: 'medical', difficulty: 2},
        successText:
          'The technician wakes steady and grateful, volunteering for station duty!',
        successDelta: {
          recruitCrew: true,
          stress: -8,
          score: 220,
          grantXpSkill: 'medical',
        },
        failText:
          'Power collapses mid-revival; the crew salvages spare probes in somber silence.',
        failDelta: {probes: 1, scrap: 12, stress: 12},
      },
      {
        id: 'strip_reactor',
        label: 'Harvest Cryo-Capacitors & Alloy',
        description: 'Abandon the sleeper to claim heavy scrap and fuel cells.',
        tags: ['cruel', 'profitable'],
        successText:
          'High-yield salvage fills your cargo racks, though idealistic crew murmur uneasily.',
        successDelta: {
          scrap: 28,
          fuel: 3,
          missiles: 2,
          cannonAmmo: 12,
          stress: 9,
          score: 120,
        },
      },
    ],
  },
  {
    id: 'planet_verdant_moon',
    title: 'Hydro-Canopy Moon',
    subtitle: 'Survey World // Surface Foraging',
    systemTypes: ['planet'],
    artKey: 'ship',
    allowCloakSlip: false,
    body: 'Sensors confirm breathable nitrogen-oxygen air and thick fungal forests across a misty moon. Clean water and edible flora could restock your pantry and calm frayed nerves.',
    choices: [
      {
        id: 'forage_team',
        label: 'Dispatch Bio-Survey Landing Party',
        description:
          'Survey the biosphere for guaranteed +2–5 Supplies, morale relief, and medical recovery.',
        skillCheck: {skill: 'science', difficulty: 2},
        successText:
          'The landing team harvests rich calorie-dense moss and pure water—morale rebounds!',
        successDelta: {
          stress: -14,
          healHp: 15,
          score: 170,
          grantXpSkill: 'science',
        },
        failText:
          'Mild airborne pollen triggers fever in the landing crew before you lift off, though ration packs are secured.',
        failDelta: {damageHp: 12, stress: 8},
      },
      {
        id: 'orbital_water',
        label: 'Skim Upper-Atmosphere Ice Clouds',
        description:
          'Complete orbital survey (Guaranteed +2–5 Supplies) and scoop +2 Fuel safely.',
        successText:
          'Quick orbital passes add clean reserves without landing.',
        successDelta: {fuel: 2, score: 100},
      },
    ],
  },
  {
    id: 'planet_ruined_observatory',
    title: 'Glass Observatory World',
    subtitle: 'Survey World // Precursor Ruins',
    systemTypes: ['planet'],
    artKey: 'station',
    allowCloakSlip: true,
    body: 'On a tidally locked desert world stands an intact crystalline observatory pointed straight at the sector’s wormhole web. Its dormant relay dish still accepts manual power injection.',
    choices: [
      {
        id: 'lancer_overcharge_dish',
        label: 'Overcharge Dormant Relay Dish',
        description:
          'Beam surplus power from Meridian’s High-Output Reactor to light up the sector chart.',
        shipClasses: ['lancer'],
        shipBadge: '[LANCER REACTOR]',
        successText:
          'A blazing cyan beam arcs across the desert sky! Huge swaths of the sector star chart lock into crystal clarity.',
        successDelta: {
          revealRadius: 1120,
          revealExtraHop: true,
          probes: 2,
          score: 290,
          grantXpSkill: 'science',
        },
      },
      {
        id: 'specter_decrypt_monolith',
        label: 'Decrypt Precursor Observatory Archive',
        description:
          'Feed Whisper Array signal decoders into the crystalline core to pinpoint the exact Exit Wormhole.',
        shipClasses: ['specter'],
        shipBadge: '[SPECTER DECRYPT]',
        successText:
          'Encrypted precursor harmonics unfold into a master wormhole ledger—Whisper Array pinpoints the EXACT Exit Wormhole coordinates!',
        successDelta: {
          revealRadius: 1060,
          revealExtraHop: true,
          researchData: 3,
          exitHint: 'pinpoint_exit',
          scrap: 24,
          score: 310,
          grantXpSkill: 'science',
        },
      },
      {
        id: 'activate_lens',
        label: 'Align the Planetary Dish',
        description: 'Chart distant star nodes and triangulate the exit wormhole bearing.',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'A sweeping cyan beam maps distant nodes and locks onto the exit wormhole bearing!',
        successDelta: {
          revealRadius: 820,
          probes: 1,
          researchData: 2,
          exitHint: 'reveal_direction',
          score: 260,
          grantXpSkill: 'science',
        },
        failText:
          'An ancient sentinel drone lifts from the dune ridge to intercept your shuttle!',
        failDelta: {stress: 8},
        triggersEncounter: 'drone',
      },
      {
        id: 'salvage_mirrors',
        label: 'Salvage Prismatic Mirrors',
        description:
          'Strip rare optical alloys and complete planetary survey (+2–5 Supplies).',
        successText:
          'Your cargo bay fills with mirror-grade scrap and sensor parts.',
        successDelta: {scrap: 24, score: 140},
      },
    ],
  },
  {
    id: 'planet_outpost_trade',
    title: 'Ice-Shelf Colony Outpost',
    subtitle: 'Survey World // Frontier Settlement',
    systemTypes: ['planet'],
    artKey: 'station',
    allowCloakSlip: false,
    body: 'A dome settlement clings to a glacier canyon, flashing an urgent request for medical supplies or spare electronics in exchange for refined fuel.',
    choices: [
      {
        id: 'share_supplies',
        label: 'Trade 3 Supplies for Fuel & Scrap',
        description:
          'Help the outpost survive the frost cycle while completing planetary survey (+2–5 Supplies).',
        tags: ['rescue', 'profitable'],
        cost: {supplies: 3},
        successText:
          'Grateful colonists pump refined deuterium into your tanks and weld bonus alloy onto your hull.',
        successDelta: {
          fuel: 6,
          scrap: 18,
          hull: 5,
          stress: -10,
          score: 180,
        },
      },
      {
        id: 'medical_aid',
        label: 'Send Medic to Stabilize Their Clinic',
        description:
          'Earn fuel, a probe, and planetary survey rations (+2–5 Supplies) via Medical expertise.',
        tags: ['rescue', 'diplomatic'],
        skillCheck: {skill: 'medical', difficulty: 2},
        successText:
          'Your medic resolves a filtration sickness; the grateful colonists gift fuel, fresh rations, and a probe!',
        successDelta: {
          fuel: 4,
          probes: 1,
          stress: -12,
          score: 210,
          grantXpSkill: 'medical',
        },
        failText:
          'The clinic requires extra hours of exhausting work, yielding modest fuel alongside planetary survey supplies.',
        failDelta: {fuel: 2, stress: 10},
      },
      {
        id: 'decline_outpost',
        label: 'Run Orbital Survey & Depart',
        description:
          'Skip the colony request and harvest orbital survey supplies (+2–5 Supplies).',
        tags: ['forgo_profit', 'cruel'],
        successText:
          'You log their coordinates for Survey Command while completing an outer-orbit supply sweep.',
        successDelta: {stress: 4, score: 50},
      },
    ],
  },
  {
    id: 'anomaly_phase_prism',
    title: 'Suspended Phase Prism',
    subtitle: 'Phase Anomaly // Spatial Refraction',
    systemTypes: ['anomaly'],
    artKey: 'phaseloom',
    allowCloakSlip: true,
    body: 'A rotating obsidian octahedron hangs motionless in space, refracting wormhole light from three different directions simultaneously.',
    choices: [
      {
        id: 'study_prism',
        label: 'Run Astrolab Spectral Scan',
        description: 'Extract deep cartographic insights and upgrade materials.',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'The prism projects a holographic sector overlay, revealing distant nodes and condensing exotic scrap!',
        successDelta: {
          revealRadius: 760,
          scrap: 24,
          grantExoticWeapon: true,
          score: 270,
          grantXpSkill: 'science',
        },
        failText:
          'Spatial refraction bends your inner decks briefly, stressing hull and minds alike.',
        failDelta: {hull: -4, stress: 12},
      },
      {
        id: 'launch_prism_probe',
        label: 'Bounce a Probe Through the Prism (-1 Probe)',
        description: 'Safely multiply telemetry across the sector.',
        cost: {probes: 1},
        successText:
          'A tripled telemetry echo illuminates nearby wormholes and rewards rich survey points.',
        successDelta: {revealRadius: 880, fuel: 2, score: 250},
      },
      {
        id: 'skirt_prism',
        label: 'Maintain Safe Distance',
        description: 'Avoid spatial distortion entirely.',
        successText: 'You plot a calm tangent around the anomaly.',
        successDelta: {stress: -5, score: 80},
      },
    ],
  },
  {
    id: 'anomaly_mirror_storm',
    title: 'Tachyon Squall',
    subtitle: 'Phase Anomaly // Electromagnetic Surge',
    systemTypes: ['anomaly'],
    artKey: 'phaseloom',
    allowCloakSlip: true,
    body: 'Ribbons of amber lightning arc across the system as two distant wormholes rub against each other. Capacitors can siphon immense energy if your shields hold.',
    choices: [
      {
        id: 'siphon_storm',
        label: 'Open Collector Fins to the Surge',
        description: 'Convert raw plasma into drive fuel and probe charges.',
        skillCheck: {skill: 'mechanics', difficulty: 3},
        successText:
          'Capacitors sing! Fuel cells top up and two probe batteries recharge completely.',
        successDelta: {
          fuel: 5,
          probes: 2,
          grantAlienReactor: true,
          score: 260,
          grantXpSkill: 'mechanics',
        },
        failText:
          'An arc punches through the shield grid and rattles every deck!',
        failDelta: {hull: -5, fuel: 2, stress: 11},
      },
      {
        id: 'phase_contact',
        label: 'Answer the Anomaly Pulse',
        description: 'Attempt contact with the phenomenon directly.',
        successText: 'An ethereal construct unfolds from the lightning!',
        successDelta: {score: 120},
        triggersEncounter: 'phaseloom',
      },
    ],
  },
  {
    id: 'corsair_toll_ambush',
    title: 'Rift Corsair Blockade',
    subtitle: 'Hostile Contact // Scavenger Tolls',
    systemTypes: ['star', 'nebula', 'derelict', 'empty'],
    artKey: 'corsair',
    allowCloakSlip: true,
    body: 'Two crimson-trimmed Rift Corsair skiffs slide out from behind a dead asteroid, painting your sensor ring with target locks. Their captain crackles over open comms demanding scrap.',
    choices: [
      {
        id: 'wraith_bypass_blockade',
        label: 'Slip Past the Blockade Cloaked',
        description:
          'Engage Silent Tern’s stealth screen to ghost right past the corsairs and raid their buoy.',
        shipClasses: ['wraith'],
        shipBadge: '[WRAITH CLOAK]',
        successText:
          'Their targeting cones sweep empty space while Silent Tern slips behind the asteroid and siphons a stray fuel pod!',
        successDelta: {fuel: 2, scrap: 12, score: 190, grantXpSkill: 'piloting'},
      },
      {
        id: 'vanguard_intimidate_salvo',
        label: 'Lock Full Missile Salvo & Demand Tribute',
        description:
          'Paint both skiffs with Longreach’s warhead locks to scare them off without firing.',
        shipClasses: ['vanguard'],
        shipBadge: '[VANGUARD SALVO]',
        successText:
          'Twelve warhead tone-locks flood their bridge! The corsairs panic, jettison salvage canisters and 2 spare missiles, and burn out of system.',
        successDelta: {scrap: 20, missiles: 2, score: 195},
      },
      {
        id: 'specter_spoof_cruiser',
        label: 'Spoof Naval Cruiser Transponder',
        description:
          'Broadcast a fake heavy-patrol IFF signature to scatter the raiders.',
        shipClasses: ['specter'],
        shipBadge: '[SPECTER SPOOF]',
        successText:
          'Thinking a patrol cruiser just dropped out of warp, the skiffs dump cargo and scatter at full burn!',
        successDelta: {scrap: 18, fuel: 2, score: 190, grantXpSkill: 'science'},
      },
      {
        id: 'negotiate_corsairs',
        label: 'Offer Wormhole Hazard Intel Instead',
        description: 'Use Diplomacy to talk them down without a fight.',
        tags: ['diplomatic'],
        skillCheck: {skill: 'diplomacy', difficulty: 2},
        successText:
          'The corsair captain laughs, accepts your safe-corridor chart, and even tosses a fuel canister as goodwill.',
        successDelta: {fuel: 2, score: 170, grantXpSkill: 'diplomacy'},
        failText: 'Both skiffs scoff at your chart and power up plasma guns!',
        failDelta: {stress: 6},
        triggersEncounter: 'corsair',
        encounterTitle: 'Rift Corsair Blockade',
        encounterEnemies: [{archetype: 'corsair'}, {archetype: 'corsair'}],
      },
      {
        id: 'pay_toll',
        label: 'Jettison 12 Scrap as Passage Toll',
        description: 'Pay to avoid hull damage and combat.',
        cost: {scrap: 12},
        successText:
          'The raiders scoop the canisters and peel away into the dark.',
        successDelta: {stress: -3, score: 70},
      },
      {
        id: 'engage_corsairs',
        label: 'Arm Countermeasures & Engage (2 Skiffs)',
        description: 'Meet both Rift Corsair skiffs in multi-ship tactical combat.',
        tags: ['risky', 'profitable'],
        successText: 'Red alert chimes across the bridge—two hostile skiffs closing!',
        successDelta: {score: 60},
        triggersEncounter: 'corsair',
        encounterTitle: 'Rift Corsair Blockade',
        encounterEnemies: [{archetype: 'corsair'}, {archetype: 'corsair'}],
      },
    ],
  },
  {
    id: 'drone_patrol_sweep',
    title: 'Archon Perimeter Sweep',
    subtitle: 'Automated Contact // Ancient Quarantine',
    systemTypes: ['star', 'derelict', 'anomaly', 'empty'],
    artKey: 'drone',
    allowCloakSlip: true,
    body: 'A diamond-armored Archon Sentinel Drone glides silently out of eclipse, sweeping your hull with cold phosphor beams and issuing an obsolete quarantine directive.',
    choices: [
      {
        id: 'specter_hack_drone',
        label: 'Inject Quarantine Override Packet',
        description:
          'Hijack the sentinel’s logic bus with Whisper Array EWAR emitters.',
        shipClasses: ['specter'],
        shipBadge: '[SPECTER HACK]',
        successText:
          'The sentinel powers down politely, ejects a maintenance crate, and transmits its local patrol chart!',
        successDelta: {
          scrap: 22,
          probes: 1,
          revealRadius: 620,
          score: 215,
          grantXpSkill: 'science',
        },
      },
      {
        id: 'lancer_rail_snipe',
        label: 'Disable Sensor Mast at Long Range',
        description:
          'Fire a standoff Rail Cannon shot to blind the drone before it achieves lock.',
        shipClasses: ['lancer'],
        shipBadge: '[LANCER RAIL]',
        successText:
          'A clean kinetic slug shears off the drone’s optic mast! Blinded, it retreats into dormancy leaving salvageable pods behind.',
        successDelta: {scrap: 20, score: 195, grantXpSkill: 'mechanics'},
      },
      {
        id: 'spoof_id',
        label: 'Spoof Maintenance Transponder',
        description: 'Feed legacy telemetry codes from Sensors.',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'The sentinel accepts your spoofed signature and drops a maintenance scrap pod before resuming patrol!',
        successDelta: {
          scrap: 20,
          probes: 1,
          score: 195,
          grantXpSkill: 'science',
        },
        failText:
          'Spoof rejected—the Archon Drone charges twin needle emitters!',
        failDelta: {stress: 7},
        triggersEncounter: 'drone',
      },
      {
        id: 'evade_burn',
        label: 'Hard Burn Around the Eclipse',
        description: 'Outmaneuver the drone’s targeting arc.',
        skillCheck: {skill: 'piloting', difficulty: 2},
        successText:
          'Your helm threads the asteroid shadow cleanly, leaving the sentinel scanning empty space.',
        successDelta: {stress: -4, score: 150, grantXpSkill: 'piloting'},
        failText: 'The drone anticipates your vector and opens fire!',
        failDelta: {hull: -3},
        triggersEncounter: 'drone',
      },
    ],
  },
  {
    id: 'void_barnacle_cluster',
    title: 'Drifting Bio-Shell Reef',
    subtitle: 'Organic Contact // Void Barnacles',
    systemTypes: ['empty', 'nebula', 'derelict', 'planet'],
    artKey: 'barnacle',
    allowCloakSlip: true,
    body: 'A calcified reef of vacuum-adapted Void Barnacles clusters around a cracked fuel tanker. Their chitinous carapaces carry zero electronic signatures—only pulsing bio-luminescent vents.',
    choices: [
      {
        id: 'bulwark_shatter_reef',
        label: 'Clear the Reef With Autocannons',
        description: 'Shred the organic cluster cleanly with kinetic rounds (-6 Ammo).',
        shipClasses: ['bulwark'],
        shipBadge: '[BULWARK CANNONS]',
        cost: {cannonAmmo: 6},
        successText:
          'Heavy kinetic bursts shatter the chitin shells before they can react, opening a clear path to the tanker’s fuel cells!',
        successDelta: {fuel: 5, scrap: 18, score: 185},
      },
      {
        id: 'careful_siphon',
        label: 'Siphon Tanker on Cold Thrusters',
        description: 'Tap the fuel pods without waking the largest drifter.',
        skillCheck: {skill: 'piloting', difficulty: 2},
        successText:
          'You thread between the sleeping shells and siphon pressurized fuel cleanly.',
        successDelta: {fuel: 4, scrap: 12, score: 155, grantXpSkill: 'piloting'},
        failText:
          'Thruster wash wakes a huge Void Barnacle Drifter—it detaches and charges!',
        failDelta: {stress: 6},
        triggersEncounter: 'barnacle',
      },
      {
        id: 'engage_barnacle',
        label: 'Engage Reef & Harvest Bio-Minerals (2 Contacts)',
        description: 'Clear the twin organic drifters for high-value fuel and scrap.',
        successText: 'Two organic bio-shells detach from the reef—weapons free!',
        successDelta: {score: 60},
        triggersEncounter: 'barnacle',
        encounterTitle: 'Void Barnacle Reef Pack',
        encounterEnemies: [
          {archetype: 'barnacle', name: 'Void Barnacle Brood-Shell'},
          {archetype: 'barnacle', name: 'Void Barnacle Drifter'},
        ],
      },
    ],
  },
  {
    id: 'corsair_escort_pack',
    title: 'Corsair Escort Wolfpack',
    subtitle: 'Multi-Contact Ambush // Raider + Drone Escort',
    systemTypes: ['star', 'derelict', 'nebula', 'empty'],
    artKey: 'corsair',
    allowCloakSlip: true,
    body: 'A scarred Rift Corsair raider sweeps the shipping lane flanked by a reprogrammed Archon Scout Drone—an electronic wolfpack hunting stragglers.',
    choices: [
      {
        id: 'wraith_wolfpack_slip',
        label: 'Slip Behind Asteroid Under Cloak',
        description:
          'Ghost past both electronic sweeps and siphon a drifting fuel pod.',
        shipClasses: ['wraith'],
        shipBadge: '[WRAITH CLOAK]',
        successText:
          'Silent Tern ghosts through their overlapping sensor cones untouched and grabs an abandoned fuel cell!',
        successDelta: {fuel: 3, scrap: 10, score: 185, grantXpSkill: 'piloting'},
      },
      {
        id: 'negotiate_wolfpack',
        label: 'Broadcast Salvage Coordinates Truce',
        description: 'Use Diplomacy to trade route data for safe passage.',
        skillCheck: {skill: 'diplomacy', difficulty: 3},
        successText:
          'The raider captain accepts your drift coordinates and recalls the escort drone.',
        successDelta: {scrap: 12, score: 175, grantXpSkill: 'diplomacy'},
        failText:
          'The raider laughs and orders its drone wingman into attack formation!',
        failDelta: {stress: 6},
        triggersEncounter: 'corsair',
        encounterTitle: 'Corsair Escort Wolfpack',
        encounterEnemies: [
          {archetype: 'corsair', name: 'Corsair Raider Lead'},
          {archetype: 'drone', name: 'Archon Escort Drone'},
        ],
      },
      {
        id: 'engage_wolfpack',
        label: 'Engage Both Contacts',
        description: 'Take on the Corsair Raider and its Archon Escort Drone.',
        successText: 'Dual target locks confirmed—weapons hot!',
        successDelta: {score: 70},
        triggersEncounter: 'corsair',
        encounterTitle: 'Corsair Escort Wolfpack',
        encounterEnemies: [
          {archetype: 'corsair', name: 'Corsair Raider Lead'},
          {archetype: 'drone', name: 'Archon Escort Drone'},
        ],
      },
    ],
  },
  {
    id: 'corsair_barnacle_ambush',
    title: 'Scavenger Reef Trap',
    subtitle: 'Mixed Hostiles // Corsair + Organic Bio-Shell',
    systemTypes: ['derelict', 'nebula', 'planet'],
    artKey: 'corsair',
    allowCloakSlip: true,
    body: 'A Rift Corsair skiff hovers beside a calcified Void Barnacle cluster, using the organic bio-shell as living cover while painting your hull with targeting lasers!',
    choices: [
      {
        id: 'evade_reef_trap',
        label: 'Thread the Debris Rim at Full Burn',
        description: 'Outfly the ambush vector before both contacts close.',
        skillCheck: {skill: 'piloting', difficulty: 3},
        successText:
          'Your helm threads the razor-thin debris gap, leaving both hostiles scrambling in your wake.',
        successDelta: {stress: -3, score: 160, grantXpSkill: 'piloting'},
        failText:
          'Both the Corsair skiff and the awakened Void Barnacle surge forward to intercept!',
        failDelta: {stress: 7},
        triggersEncounter: 'corsair',
        encounterTitle: 'Scavenger Reef Trap',
        encounterEnemies: [
          {archetype: 'corsair', name: 'Corsair Lure Skiff'},
          {archetype: 'barnacle', name: 'Void Barnacle Guard'},
        ],
      },
      {
        id: 'engage_reef_trap',
        label: 'Engage Raider & Organic Guard',
        description: 'Fight the Corsair skiff and its Void Barnacle cover.',
        successText: 'Mixed electronic and organic contacts closing!',
        successDelta: {score: 70},
        triggersEncounter: 'corsair',
        encounterTitle: 'Scavenger Reef Trap',
        encounterEnemies: [
          {archetype: 'corsair', name: 'Corsair Lure Skiff'},
          {archetype: 'barnacle', name: 'Void Barnacle Guard'},
        ],
      },
    ],
  },
  {
    id: 'archon_drone_wing',
    title: 'Archon Twin-Wing Blockade',
    subtitle: 'Automated Patrol // 2 Sentinel Drones',
    systemTypes: ['anomaly', 'star', 'derelict'],
    artKey: 'drone',
    allowCloakSlip: true,
    body: 'Two diamond-armored Archon Sentinel Drones lock synchronized phosphor beams across the wormhole approach, enforcing an ancient quarantine corridor.',
    choices: [
      {
        id: 'lancer_split_wing',
        label: 'Snipe Sync Relay Between Both Drones',
        description:
          'Fire Meridian’s Rail Cannon through their shared link beam to disrupt patrol formation.',
        shipClasses: ['lancer'],
        shipBadge: '[LANCER RAIL]',
        successText:
          'A precision slug severs their cross-link relay! Both drones drift into reset cycles while you salvage a spare probe and alloy.',
        successDelta: {scrap: 22, probes: 1, score: 205, grantXpSkill: 'mechanics'},
      },
      {
        id: 'spoof_twin_wing',
        label: 'Transmit Precursor Clearance Cipher',
        description: 'Use Science to spoof both drones simultaneously.',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'Both sentinels dip their emitters in unison and yield clear corridor passage plus telemetry data!',
        successDelta: {
          researchData: 2,
          scrap: 16,
          score: 195,
          grantXpSkill: 'science',
        },
        failText:
          'Cipher mismatch! Both Archon Sentinel Drones lock targeting beams!',
        failDelta: {stress: 7},
        triggersEncounter: 'drone',
        encounterTitle: 'Archon Twin-Wing Patrol',
        encounterEnemies: [{archetype: 'drone'}, {archetype: 'drone'}],
      },
      {
        id: 'engage_twin_wing',
        label: 'Break Through the Drone Wing (2 Drones)',
        description: 'Fight both Archon Sentinel Drones for heavy precursor scrap.',
        successText: 'Twin automated contacts inbound—deflectors up!',
        successDelta: {score: 75},
        triggersEncounter: 'drone',
        encounterTitle: 'Archon Twin-Wing Patrol',
        encounterEnemies: [{archetype: 'drone'}, {archetype: 'drone'}],
      },
    ],
  },
  {
    id: 'empty_quiet_drift',
    title: 'Stillness Between Stars',
    subtitle: 'Deep Void // Crew Downtime',
    systemTypes: ['empty'],
    artKey: 'ship',
    allowCloakSlip: false,
    body: 'Nothing stirs within ten million kilometers—only pinpoint stars and the steady hum of your drive core. A rare window opens for repairs, rest, or probe fabrication.',
    choices: [
      {
        id: 'crew_rest',
        label: 'Hold Shared Mess & Rest Cycle',
        description: 'Greatly reduce stress and heal crew injuries.',
        successText:
          'Stories, warm tea, and uninterrupted sleep restore morale across every station.',
        successDelta: {stress: -20, healHp: 22, score: 110},
      },
      {
        id: 'fabricate_probes',
        label: 'Fabricate 2 Probes (-10 Scrap)',
        description: 'Turn surplus alloy into fresh Telemetry Probes.',
        cost: {scrap: 10},
        successText:
          'Two gleaming hexagonal probes slide smoothly into the launch bay.',
        successDelta: {probes: 2, score: 120, grantXpSkill: 'mechanics'},
      },
      {
        id: 'field_weld',
        label: 'EVA Hull Patch & Tune-Up',
        description: 'Use Engineering to repair hull without spending scrap.',
        skillCheck: {skill: 'mechanics', difficulty: 2},
        successText:
          'Tight external welds restore structural hull integrity cleanly.',
        successDelta: {hull: 7, score: 130, grantXpSkill: 'mechanics'},
        failText: 'A stubborn plate resists fitting, yielding minor patchwork.',
        failDelta: {hull: 2, stress: 5},
      },
    ],
  },
  {
    id: 'empty_probe_graveyard',
    title: 'Adrift Telemetry Cache',
    subtitle: 'Deep Void // Unclaimed Beacon',
    systemTypes: ['empty', 'nebula'],
    artKey: 'probe',
    allowCloakSlip: true,
    body: 'Half a dozen spent survey probes orbit a slow tumble of ice. Several still hold intact thrusters and uncorrupted star-bearing chips.',
    choices: [
      {
        id: 'reel_probes',
        label: 'Reel In & Refurbish Probes',
        description: 'Recover usable Telemetry Probes and fuel cells.',
        skillCheck: {skill: 'mechanics', difficulty: 2},
        successText:
          'You salvage two functional probes and siphon residual fuel from the rest.',
        successDelta: {
          probes: 2,
          fuel: 2,
          scrap: 10,
          score: 165,
          grantXpSkill: 'mechanics',
        },
        failText:
          'Only spare alloy remains intact, though it still adds to your scrap bin.',
        failDelta: {scrap: 12, score: 80},
      },
      {
        id: 'read_chips',
        label: 'Dump Star-Bearing Memory',
        description: 'Map nearby systems and narrow exit triangulation data.',
        successText:
          'Fragmented bearing logs brighten your fog-of-war chart and refine your exit signal zone.',
        successDelta: {
          revealRadius: 620,
          researchData: 2,
          exitHint: 'narrow_zone',
          score: 140,
        },
      },
    ],
  },
  {
    id: 'ancient_alien_beacon',
    title: 'Ancient Gravimetric Beacon',
    subtitle: 'Precursor Signal // Exit Telemetry Relay',
    systemTypes: ['anomaly', 'derelict', 'planet', 'star'],
    artKey: 'gate',
    allowCloakSlip: true,
    body: 'A spire of obsidian lattice rotates slowly above a gravity shear, broadcasting a multi-octave gravimetric carrier wave locked straight onto this sector’s wormhole aperture.',
    choices: [
      {
        id: 'specter_pinpoint_beacon',
        label: 'Decrypt Precursor Carrier to Exact Exit Coordinates',
        description:
          'Use Whisper Array signal decryption to lock the true Exit Wormhole directly on the star chart.',
        shipClasses: ['specter'],
        shipBadge: '[SPECTER DECRYPT]',
        successText:
          'Whisper Array strips away centuries of phase drift—the exact Exit Wormhole coordinates blaze onto your navigation chart!',
        successDelta: {
          exitHint: 'pinpoint_exit',
          researchData: 3,
          score: 280,
          grantXpSkill: 'science',
        },
      },
      {
        id: 'decode_beacon_bearing',
        label: 'Analyze Carrier Harmonics',
        description:
          'Run Astrolab interferometry to reveal exit direction, jump estimate, and narrow the exit zone.',
        skillCheck: {skill: 'science', difficulty: 2},
        successText:
          'Your Astrolab isolates the primary harmonic! Exit bearing and triangulation vectors sharpen dramatically.',
        successDelta: {
          exitHint: 'reveal_direction',
          researchData: 3,
          score: 210,
          grantXpSkill: 'science',
        },
        failText:
          'Harmonic feedback jolts the receiver, yielding only a rough triangulation refinement.',
        failDelta: {
          stress: 7,
          researchData: 1,
          exitHint: 'narrow_zone',
          score: 90,
        },
      },
      {
        id: 'purge_ghost_beacon',
        label: 'Cross-Reference Echo Signatures',
        description: 'Filter out false collapsed wormhole echoes across the sector.',
        successText:
          'Comparative resonance scans expose dead wormhole signatures and yield clean Astrolab data.',
        successDelta: {
          exitHint: 'expose_ghost_echo',
          researchData: 2,
          score: 150,
        },
      },
    ],
  },
  {
    id: 'relay_trader_rumors',
    title: 'Drifting Cartography Skiff',
    subtitle: 'Frontier Broker // Exit Wormhole Rumors',
    systemTypes: ['station', 'empty', 'star', 'nebula'],
    artKey: 'station',
    allowCloakSlip: true,
    body: 'An independent deep-drift chart runner hails you on a narrowband channel. Their ship carries fresh gravimetric triangulation logs and warnings about collapsed Ghost Echo wormholes ahead.',
    choices: [
      {
        id: 'buy_exit_chart',
        label: 'Purchase Triangulation Charts (-10 Scrap)',
        description:
          'Buy verified gravimetric logs to narrow the exit zone and expose false echoes.',
        cost: {scrap: 10},
        successText:
          'The runner beams over verified triangulation data, flagging a dead Ghost Echo and tightening your exit search area!',
        successDelta: {
          exitHint: 'expose_ghost_echo',
          researchData: 2,
          fuel: 2,
          score: 175,
        },
      },
      {
        id: 'swap_telemetry_broker',
        label: 'Trade Local Telemetry Data',
        description: 'Use Diplomacy to swap wormhole logs for exit bearing rumors.',
        skillCheck: {skill: 'diplomacy', difficulty: 2},
        successText:
          'Delighted with your route notes, the broker shares their exit bearing and hands over a spare probe.',
        successDelta: {
          exitHint: 'reveal_direction',
          probes: 1,
          researchData: 2,
          score: 190,
          grantXpSkill: 'diplomacy',
        },
        failText:
          'The broker chuckles and trades only a partial sector fragment.',
        failDelta: {exitHint: 'narrow_zone', score: 85},
      },
      {
        id: 'decline_broker',
        label: 'Exchange Courtesies & Continue',
        description: 'Conserve scrap and let crew enjoy a friendly voice on comms.',
        tags: ['forgo_profit'],
        successText: 'Brief chatter with another surveyor eases cabin tension.',
        successDelta: {stress: -7, researchData: 1, score: 70},
      },
    ],
  },
  {
    id: 'derelict_stranded_pilot',
    title: 'Stranded Shuttle Beacon',
    subtitle: 'Distress Signal // Adrift Specialist',
    systemTypes: ['derelict', 'empty', 'star'],
    artKey: 'probe',
    allowCloakSlip: true,
    body: 'A burned-out courier skiff tumbles near a gravity ridge, flashing a weak SOS in standard Driftline Morse. Inside, a lone surviving specialist waves from the viewport with an intact EVA kit.',
    choices: [
      {
        id: 'rescue_stranded_pilot',
        label: 'Match Spin & Bring Survivor Aboard',
        description: 'Pull the stranded specialist to safety and inspect their dossier.',
        tags: ['rescue'],
        skillCheck: {skill: 'piloting', difficulty: 2},
        successText:
          'Clean docking! The grateful specialist brings a spare fuel cell and asks to sign onto your crew.',
        successDelta: {
          recruitCrew: true,
          fuel: 2,
          score: 210,
          grantXpSkill: 'piloting',
        },
        failText:
          'Spinning debris scuffs your airlock collar before you haul them aboard safely!',
        failDelta: {
          recruitCrew: true,
          hull: -3,
          stress: 5,
          score: 140,
        },
      },
      {
        id: 'strip_shuttle_ignore_sos',
        label: 'Strip External Cargo Pods & Leave',
        description: 'Snatch the salvageable alloy pods without opening the airlock.',
        tags: ['cruel', 'profitable'],
        successText:
          'Your grapple arms tear away intact alloy canisters as the SOS flicker fades behind you.',
        successDelta: {scrap: 24, fuel: 2, stress: 6, score: 110},
      },
      {
        id: 'beam_distress_relay',
        label: 'Relay Coordinates & Drop 1 Supply Pod',
        description: 'Spend 1 Supply to stabilize their pod for a passing relay tug.',
        tags: ['diplomatic', 'forgo_profit'],
        cost: {supplies: 1},
        successText:
          'The survivor thanks you over open comms and transmits local star bearings.',
        successDelta: {revealRadius: 520, stress: -6, score: 120},
      },
    ],
  },
  {
    id: 'corsair_defector_pod',
    title: 'Defector Escape Pod',
    subtitle: 'Encrypted Hail // Rogue Specialist',
    systemTypes: ['nebula', 'planet', 'empty', 'derelict'],
    artKey: 'corsair',
    allowCloakSlip: true,
    body: 'An unmarked escape pod glides out of an asteroid belt on cold thrusters. Its occupant hails you on an encrypted channel—a former scavenger specialist seeking asylum in exchange for service aboard your vessel.',
    choices: [
      {
        id: 'grant_asylum',
        label: 'Grant Asylum & Review Credentials',
        description: 'Bring the defector aboard and inspect their skills and background.',
        tags: ['rescue', 'diplomatic'],
        successText:
          'The defector steps through the airlock hands raised, offering local salvage intel and requesting a berth.',
        successDelta: {
          recruitCrew: true,
          scrap: 10,
          score: 180,
        },
      },
      {
        id: 'extort_defector',
        label: 'Demand Their Salvage Cache First',
        description: 'Confiscate their alloy stash and send the pod adrift.',
        tags: ['cruel', 'profitable'],
        successText:
          'With little choice, they jettison their stash of scrap and fuel cells before coasting into the dark.',
        successDelta: {scrap: 26, fuel: 2, stress: 5, score: 115},
      },
      {
        id: 'ignore_defector',
        label: 'Maintain Radio Silence',
        description: 'Avoid possible corsair traps and keep moving.',
        tags: ['forgo_profit'],
        successText: 'You slip past quietly without exposing your transponder.',
        successDelta: {stress: -4, score: 65},
      },
    ],
  },
  {
    id: 'crew_tension_event',
    title: 'Cabin Fever on Deck Two',
    subtitle: 'Internal Event // Crew Morale',
    systemTypes: ['empty', 'star', 'nebula', 'planet'],
    artKey: 'ship',
    allowCloakSlip: false,
    body: 'Weeks of jumping unstable wormholes have frayed tempers. Two crew members clash over ration schedules and probe priorities in the corridor outside the Astrolab.',
    choices: [
      {
        id: 'mediate',
        label: 'Mediate & Reaffirm Mission Purpose',
        description: 'Use Diplomacy to turn friction into solidarity.',
        skillCheck: {skill: 'diplomacy', difficulty: 2},
        successText:
          'Both specialists hear each other out; tension melts into sharpened focus across the crew.',
        successDelta: {stress: -18, score: 160, grantXpSkill: 'diplomacy'},
        failText:
          'An uneasy truce settles, leaving lingering grumbles on the bridge.',
        failDelta: {stress: 8},
      },
      {
        id: 'extra_rations',
        label: 'Issue Comfort Rations (-2 Supplies)',
        description: 'Spend supplies to guarantee a morale boost and healing.',
        cost: {supplies: 2},
        successText:
          'A hot feast and doubled coffee rations restore calm across every watch.',
        successDelta: {stress: -22, healHp: 15, score: 120},
      },
      {
        id: 'drill_focus',
        label: 'Channel Energy Into Security Drills',
        description: 'Turn restlessness into sharper readiness.',
        skillCheck: {skill: 'security', difficulty: 2},
        successText:
          'Structured tactical drills steady nerves and earn valuable experience.',
        successDelta: {stress: -10, score: 140, grantXpSkill: 'security'},
        failText: 'The drill runs harsh, straining tempers further.',
        failDelta: {stress: 10},
      },
    ],
  },

  // --- DRONE-THEMED EXPLORATION EVENTS (3 RICH BRANCHING EVENTS) ---
  {
    id: 'drone_rogue_swarm',
    title: 'Rogue Drone Swarm',
    subtitle: 'Autonomous Contact // Corrupted Utility & Combat Wing',
    systemTypes: ['star', 'nebula', 'derelict', 'anomaly', 'empty'],
    artKey: 'drone',
    allowCloakSlip: true,
    body: 'A shimmering cloud of derelict utility and combat drones spirals around a dead relay mast, their command transponders looping garbled quarantine orders. Several intact frames could be claimed—if you override their hive carrier wave before they attack.',
    choices: [
      {
        id: 'halcyon_rebind_swarm',
        label: 'Rebind Swarm Command Link via Tether Bays',
        description:
          'Use Tether Wasp’s dedicated drone telemetry bus to hijack a pristine drone cleanly and harvest parts.',
        shipClasses: ['halcyon'],
        shipBadge: '[HALCYON TETHER]',
        successText:
          'Tether Wasp’s dual-bay transceiver slips straight into the swarm’s master channel! The rogue wing powers down and a fully functional drone docks smoothly into your bay alongside spare Drone Parts.',
        successDelta: {
          grantRandomDrone: 'any',
          droneParts: 3,
          scrap: 14,
          score: 230,
          grantXpSkill: 'science',
        },
      },
      {
        id: 'specter_override_swarm',
        label: 'Inject EWAR Command Override',
        description:
          'Hijack the swarm’s frequency with Whisper Array disruptors to claim a spare drone.',
        shipClasses: ['specter'],
        shipBadge: '[SPECTER HACK]',
        successText:
          'Whisper Array floods their carrier band with a master reset key! The swarm disperses harmlessly, leaving behind an intact utility drone and salvage parts.',
        successDelta: {
          grantRandomDrone: 'utility',
          droneParts: 2,
          scrap: 12,
          score: 220,
          grantXpSkill: 'science',
        },
      },
      {
        id: 'hack_swarm_science',
        label: 'Override Swarm Transponder',
        description: 'Use Science to seize control of an intact drone and recover parts.',
        skillCheck: {skill: 'science', difficulty: 3},
        successText:
          'Your science lead cracks the corrupted loop! One intact drone breaks formation and docks with your ship alongside salvaged Drone Parts.',
        successDelta: {
          grantRandomDrone: 'any',
          droneParts: 2,
          scrap: 10,
          score: 210,
          grantXpSkill: 'science',
        },
        failText:
          'Your override ping agitates the hive—corrupted Archon Drones lock onto your hull!',
        failDelta: {stress: 6},
        triggersEncounter: 'drone',
        encounterTitle: 'Rogue Drone Swarm',
        encounterEnemies: [
          {archetype: 'drone', name: 'Corrupted Swarm Alpha', hullScale: 0.68, attackScale: 0.58},
          {archetype: 'drone', name: 'Rogue Utility Striker', hullScale: 0.45, attackScale: 0.46},
        ],
      },
      {
        id: 'fight_rogue_swarm',
        label: 'Engage & Salvage the Swarm',
        description: 'Meet the rogue drones in combat for heavy scrap and Drone Parts.',
        tags: ['risky', 'profitable'],
        successText: 'Weapons hot—rogue drone contacts closing from three vectors!',
        successDelta: {droneParts: 2, score: 80},
        triggersEncounter: 'drone',
        encounterTitle: 'Rogue Drone Swarm',
        encounterEnemies: [
          {archetype: 'drone', name: 'Corrupted Swarm Alpha', hullScale: 0.68, attackScale: 0.58},
          {archetype: 'drone', name: 'Rogue Utility Striker', hullScale: 0.45, attackScale: 0.46},
        ],
      },
      {
        id: 'evade_rogue_swarm',
        label: 'Burn Wide Around the Relay Mast',
        description: 'Outfly their short-range sensor bubble without engaging.',
        skillCheck: {skill: 'piloting', difficulty: 2},
        successText:
          'Clean wide arc! The corrupted swarm keeps circling the dead mast while you slip past untouched.',
        successDelta: {stress: -3, score: 110, grantXpSkill: 'piloting'},
        failText: 'A stray interceptor breaks off to pursue your exhaust plume!',
        failDelta: {hull: -2, stress: 5},
        triggersEncounter: 'drone',
      },
    ],
  },
  {
    id: 'derelict_drone_carrier',
    title: 'Derelict Drone Carrier',
    subtitle: 'Drifting Hulk // Sealed Drone Hangar',
    systemTypes: ['derelict', 'nebula', 'star', 'anomaly'],
    artKey: 'derelict',
    allowCloakSlip: true,
    body: 'A split deep-space drone carrier drifts silently between metallic ice shards. Its recessed flight bays still hold pressurized diagnostic racks—and faint amber power flickers behind the hangar blast doors.',
    choices: [
      {
        id: 'halcyon_dock_carrier',
        label: 'Couple Tether Umbilical & Recover Specialized Drone',
        description:
          'Safely extract a specialized drone (Scout, Mining, Salvage, Ion, or Hacking) plus Drone Parts.',
        shipClasses: ['halcyon'],
        shipBadge: '[HALCYON HANGAR]',
        successText:
          'Tether Wasp’s magnetic umbilical matches the carrier’s bay rail millimeter-for-millimeter! You recover a specialized drone chassis, 3 Drone Parts, and 18 Scrap.',
        successDelta: {
          grantRandomDrone: 'utility',
          droneParts: 3,
          scrap: 18,
          score: 235,
          grantXpSkill: 'mechanics',
        },
      },
      {
        id: 'breach_carrier_hangar',
        label: 'Cut Open Sealed Drone Hangar',
        description:
          'Use Engineering to bypass the remnant defense grid and claim a specialized drone + parts.',
        tags: ['profitable', 'risky'],
        skillCheck: {skill: 'mechanics', difficulty: 2},
        successText:
          'Your engineers disarm the blast-door interlock cleanly and pull an intact specialized drone plus fresh Drone Parts from the rack!',
        successDelta: {
          grantRandomDrone: 'utility',
          droneParts: 2,
          scrap: 16,
          score: 215,
          grantXpSkill: 'mechanics',
        },
        failText:
          'The carrier’s remnant defense grid wakes with a piercing klaxon—automated sentries launch from the bay!',
        failDelta: {hull: -3, droneParts: 1, stress: 7},
        triggersEncounter: 'drone',
        encounterTitle: 'Carrier Remnant Defense Grid',
        encounterEnemies: [
          {
            archetype: 'drone',
            name: 'Carrier Remnant Sentry',
            hullScale: 0.7,
            attackScale: 0.6,
            hasDefenseDrone: true,
          },
          {
            archetype: 'drone',
            name: 'Point-Defense Escort',
            hullScale: 0.45,
            attackScale: 0.46,
            hasPointDefense: true,
          },
        ],
      },
      {
        id: 'strip_carrier_parts',
        label: 'Harvest External Drone Parts & Plating',
        description: 'Skip the sealed vault and safely collect Drone Parts and Scrap.',
        successText:
          'You pry loose spare thruster cells, 3 Drone Parts, and clean alloy plating with zero risk.',
        successDelta: {droneParts: 3, scrap: 18, score: 130},
      },
    ],
  },
  {
    id: 'stranded_drone_technician',
    title: 'Stranded Drone Technician',
    subtitle: 'Distress Beacon // Robotics Specialist',
    systemTypes: ['station', 'derelict', 'planet', 'empty'],
    artKey: 'probe',
    allowCloakSlip: false,
    body: 'A battered repair skiff hails you on an emergency maintenance band. Inside sits a methodical robotics engineer surrounded by neatly labeled drone chasses, diagnostic coils, and half-rebuilt telemetry arrays.',
    choices: [
      {
        id: 'recruit_drone_tech',
        label: 'Bring Technician Aboard & Offer Berth',
        description:
          'Inspect their dossier in the Recruit / Swap modal (High Engineering/Science specialist).',
        tags: ['rescue'],
        successText:
          'Relieved to leave the dead skiff behind, the drone technician gathers their calibration kit and steps aboard ready for duty!',
        successDelta: {
          recruitCrew: true,
          droneParts: 2,
          score: 210,
        },
      },
      {
        id: 'calibrate_drone_wing',
        label: 'Request Full Drone Calibration & Upgrade',
        description:
          'Have the specialist tune your drone arrays (+3 Drone Parts, +5 Hull repair, and free Mk upgrade on a drone if carried).',
        tags: ['diplomatic'],
        successText:
          'The technician tunes your telemetry busses to razor perfection, handing over 3 Drone Parts, patching hull conduits, and upgrading an onboard drone firmware tier!',
        successDelta: {
          droneParts: 3,
          hull: 5,
          upgradeRandomDrone: true,
          stress: -6,
          score: 195,
        },
      },
      {
        id: 'trade_rare_drone',
        label: 'Trade 22 Scrap for a Rare Specialized Drone',
        description:
          'Purchase an inspected specialized drone (Ion, Hacking, Stealth, or Heavy Combat) directly from their rack.',
        cost: {scrap: 22},
        tags: ['profitable'],
        successText:
          'A gleaming recalibrated drone locks cleanly into your hold alongside diagnostic notes.',
        successDelta: {
          grantRandomDrone: 'any',
          droneParts: 1,
          score: 185,
        },
      },
    ],
  },
];

export const WRAITH_SILENT_APPROACH_CHOICE: EventChoice = {
  id: 'wraith_silent_slip',
  label: 'Observe & Slip Away Under Cloak',
  description:
    'Use Silent Tern’s Silent Approach to scan quietly and bypass this event with zero risk.',
  shipClasses: ['wraith'],
  shipBadge: '[WRAITH CLOAK]',
  successText:
    'Cloaked in low-emission drift, Silent Tern observes the system quietly and slips away without alerting a soul.',
  successDelta: {stress: -3, score: 65},
};

export const NIGHTSHADE_CLOAK_SLIP_CHOICE: EventChoice = {
  id: 'nightshade_cloak_slip',
  label: 'Observe & Slip Away',
  description:
    'Hold Umbra Lance under phase cloak, observe silently, and slip away with zero risk.',
  shipClasses: ['nightshade'],
  shipBadge: '[CLOAK]',
  successText:
    'Under matte-obsidian stealth drift, Umbra Lance catalogs the contact silently and vanishes back into the dark.',
  successDelta: {stress: -3, score: 65},
};

/**
 * Returns the event choices visible for the active ship class, including
 * ship-specific tactical options, Wraith/Nightshade cloaked arrival options,
 * and Nightshade's [CLOAK AMBUSH] first-strike opener on hostile contacts.
 */
export function getChoicesForShip(
  event: NarrativeEvent,
  shipId: ShipId,
): EventChoice[] {
  const filtered = event.choices.filter(
    (c) => !c.shipClasses || c.shipClasses.includes(shipId),
  );
  const alreadyHasWraithChoice = filtered.some(
    (c) => c.shipClasses?.includes('wraith'),
  );
  if (
    shipId === 'wraith' &&
    event.allowCloakSlip &&
    !alreadyHasWraithChoice
  ) {
    return [...filtered, WRAITH_SILENT_APPROACH_CHOICE];
  }

  if (shipId === 'nightshade') {
    const extras: EventChoice[] = [];
    // Find any hostile combat choice on this event to construct a [CLOAK AMBUSH] opener!
    const hostileChoice = event.choices.find((c) => Boolean(c.triggersEncounter));
    const isHostileEvent =
      Boolean(hostileChoice) &&
      (event.artKey === 'corsair' ||
        event.artKey === 'drone' ||
        event.artKey === 'barnacle' ||
        event.id.includes('corsair') ||
        event.id.includes('drone') ||
        event.id.includes('barnacle') ||
        event.id.includes('ambush'));
    if (isHostileEvent && hostileChoice?.triggersEncounter) {
      extras.push({
        id: `nightshade_ambush_${event.id}`,
        label: 'Initiate Cloaked Ambush (Guaranteed First Strike!)',
        description:
          'Open combat Cloaked with enemy ships caught flat-footed on Turn 1 — unleash a +50% Decloak Strike!',
        shipClasses: ['nightshade'],
        shipBadge: '[CLOAK AMBUSH]',
        successText:
          'Umbra Lance glides unseen into point-blank range! Enemy sensors are completely blind on Turn 1!',
        successDelta: {score: 90},
        triggersEncounter: hostileChoice.triggersEncounter,
        encounterTitle: hostileChoice.encounterTitle,
        encounterEnemies: hostileChoice.encounterEnemies,
        ambushCloaked: true,
      });
    }
    if (event.allowCloakSlip) {
      extras.push(NIGHTSHADE_CLOAK_SLIP_CHOICE);
    }
    if (extras.length > 0) {
      return [...extras.filter((e) => e.ambushCloaked), ...filtered, ...extras.filter((e) => !e.ambushCloaked)];
    }
  }

  return filtered;
}

export function pickEventForNode(
  seed: string,
  turn: number,
  nodeType: SystemType,
  seenEventIds: string[],
  storyChainId?: string,
  storyStep?: number,
): NarrativeEvent {
  if (storyChainId && storyStep) {
    const storyMatch = NARRATIVE_EVENTS.find(
      (ev) => ev.storyChainId === storyChainId && ev.storyStep === storyStep,
    );
    if (storyMatch) return storyMatch;
  }

  const rng = createRng(`${seed}:ev:${turn}:${nodeType}`);
  const matching = NARRATIVE_EVENTS.filter(
    (ev) => !ev.storyChainId && ev.systemTypes.includes(nodeType),
  );
  const unseen = matching.filter((ev) => !seenEventIds.includes(ev.id));
  const pool = unseen.length > 0 ? unseen : matching;
  if (pool.length > 0) {
    return rng.pick(pool);
  }
  return NARRATIVE_EVENTS[0];
}
