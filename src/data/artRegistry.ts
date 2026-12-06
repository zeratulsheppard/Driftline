import type {ShipId, StationTypeId} from '../../game/types';
import {ENEMY_TEMPLATE_ORDER, ENEMY_TEMPLATES, EnemyTemplateId} from './encounters';
import {
  ALL_BLUEPRINT_IDS,
  BlueprintId,
  CATEGORY_META,
  MODULAR_BLUEPRINTS,
  MODULAR_LINEAGES,
} from './modularShip';
import {RELIC_SITE_TYPE_LIST, RELIC_SITE_TYPES, RelicSiteTypeId} from './relicSites';
import {SHIP_LIST} from './ships';
import {STATION_TYPE_LIST, STATION_TYPES} from './stations';
import {
  InternalSystemId,
  TARGETING_ICON_META,
  TARGETING_ICON_ORDER,
  TargetingIconId,
} from './targeting';
import {ALL_DRONE_IDS, getWeaponDef} from './weapons';

// ============================================================================
// PART A: UNIFIED DATA-DRIVEN PROCEDURAL VECTOR ASSET REGISTRY & AUDIT ENGINE
// Single source of truth mapping id -> ArtEntry across ALL 9 player ships,
// 20 Tessera modular parts, 12+ drones (friendly & hostile), 11 enemy templates,
// 5 stations + 8 world objects, and 13 targeting UI icons.
// ============================================================================

export type ArtCategory =
  | 'player_ship'
  | 'unlockable_ship'
  | 'tessera_part'
  | 'drone'
  | 'enemy'
  | 'station'
  | 'targeting_icon'
  | 'chapter_zero';

export type ChapterZeroArtId =
  | 'ch0_portrait_maren'
  | 'ch0_portrait_astra7'
  | 'ch0_portrait_captain_presets'
  | 'ch0_crew_pilot'
  | 'ch0_crew_mechanic'
  | 'ch0_crew_science'
  | 'ch0_crew_secmed'
  | 'ch0_orrery_drydock'
  | 'ch0_ship_pathfinder'
  | 'ch0_pirate_ambush'
  | 'ch0_old_navy_relic'
  | 'ch0_wormhole_collapse';

export const CHAPTER_ZERO_ART_META: Record<
  ChapterZeroArtId,
  {
    id: ChapterZeroArtId;
    name: string;
    shortName: string;
    accentColor: string;
    secondaryColor: string;
    subtitle: string;
  }
> = {
  ch0_portrait_maren: {
    id: 'ch0_portrait_maren',
    name: 'Chief Surveyor Maren Oyelaran',
    shortName: 'Maren Oyelaran',
    accentColor: '#f59e0b',
    secondaryColor: '#22d3ee',
    subtitle: 'Orrery veteran mentor portrait over retro-terminal comms frame',
  },
  ch0_portrait_astra7: {
    id: 'ch0_portrait_astra7',
    name: 'ASTRA-7 Shipboard AI',
    shortName: 'ASTRA-7 AI',
    accentColor: '#22d3ee',
    secondaryColor: '#67e8f9',
    subtitle: 'Glowing cyan geometric crystal-eye holographic tactical avatar',
  },
  ch0_portrait_captain_presets: {
    id: 'ch0_portrait_captain_presets',
    name: 'Captain Visage Presets (6)',
    shortName: 'Captain Presets',
    accentColor: '#38bdf8',
    secondaryColor: '#f59e0b',
    subtitle: '6 deterministic Captain vector portraits across Orrery species',
  },
  ch0_crew_pilot: {
    id: 'ch0_crew_pilot',
    name: 'Sora Kael (Helm Specialist)',
    shortName: 'Sora Kael',
    accentColor: '#38bdf8',
    secondaryColor: '#bae6fd',
    subtitle: 'Vaelor Helm specialist portrait — O.S.V. Pathfinder crew',
  },
  ch0_crew_mechanic: {
    id: 'ch0_crew_mechanic',
    name: 'Bram Tovak (Systems Tech)',
    shortName: 'Bram Tovak',
    accentColor: '#f59e0b',
    secondaryColor: '#fde68a',
    subtitle: 'Kethri Mechanics specialist portrait — O.S.V. Pathfinder crew',
  },
  ch0_crew_science: {
    id: 'ch0_crew_science',
    name: 'Nadia Solis (Astrolab Lead)',
    shortName: 'Nadia Solis',
    accentColor: '#a78bfa',
    secondaryColor: '#ddd6fe',
    subtitle: 'Solari Science & Hacking specialist portrait — O.S.V. Pathfinder',
  },
  ch0_crew_secmed: {
    id: 'ch0_crew_secmed',
    name: 'Dr. Imani Osei (Tactical Medic)',
    shortName: 'Dr. Imani Osei',
    accentColor: '#34d399',
    secondaryColor: '#6ee7b7',
    subtitle: 'Terran Security & Medical specialist portrait — O.S.V. Pathfinder',
  },
  ch0_orrery_drydock: {
    id: 'ch0_orrery_drydock',
    name: 'Orrery Drydock Berth 07',
    shortName: 'Orrery Drydock',
    accentColor: '#22d3ee',
    secondaryColor: '#f59e0b',
    subtitle: 'Orrery Stellar Cartography gantry bay & mooring arms',
  },
  ch0_ship_pathfinder: {
    id: 'ch0_ship_pathfinder',
    name: 'O.S.V. Pathfinder (Survey Vessel)',
    shortName: 'O.S.V. Pathfinder',
    accentColor: '#22d3ee',
    secondaryColor: '#f59e0b',
    subtitle: 'Top-down & side vector hull in intact, damaged & critical states',
  },
  ch0_pirate_ambush: {
    id: 'ch0_pirate_ambush',
    name: 'Pirate Scout & Escort Formation',
    shortName: 'Pirate Ambush',
    accentColor: '#ef4444',
    secondaryColor: '#f97316',
    subtitle: 'Chapter 0 dual-contact Rift Corsair ambush silhouette',
  },
  ch0_old_navy_relic: {
    id: 'ch0_old_navy_relic',
    name: 'Old Navy Relic Site (Vault Alpha)',
    shortName: 'Old Navy Relic',
    accentColor: '#a78bfa',
    secondaryColor: '#22d3ee',
    subtitle: 'Derelict Old Navy modular vault & beacon spire',
  },
  ch0_wormhole_collapse: {
    id: 'ch0_wormhole_collapse',
    name: 'Collapsing Wormhole Vortex',
    shortName: 'Collapse Vortex',
    accentColor: '#f97316',
    secondaryColor: '#22d3ee',
    subtitle: 'Scene 8 destabilizing survey aperture cinematic vector canvas',
  },
};

export const CHAPTER_ZERO_ART_ORDER: ChapterZeroArtId[] = [
  'ch0_portrait_maren',
  'ch0_portrait_astra7',
  'ch0_portrait_captain_presets',
  'ch0_crew_pilot',
  'ch0_crew_mechanic',
  'ch0_crew_science',
  'ch0_crew_secmed',
  'ch0_orrery_drydock',
  'ch0_ship_pathfinder',
  'ch0_pirate_ambush',
  'ch0_old_navy_relic',
  'ch0_wormhole_collapse',
];

export type ArtStatus = 'done' | 'missing' | 'fallback';

export type ShipViewAngle = 'top' | 'side' | 'card' | 'locked' | 'map';
export type HullDamageState = 'intact' | 'damaged' | 'critical';

export interface SystemZoneCoord {
  x: number; // 0..320 coordinate in top-down SVG space
  y: number; // 0..150 coordinate in top-down SVG space
}

export interface HardpointMountCoord {
  x: number;
  y: number;
  size: 'light' | 'medium' | 'heavy' | 'bomb';
}

export interface ShipHullDescriptor {
  /** Primary hull polygon points in 320x150 viewBox (facing right 3 o'clock) */
  hullPoints: string;
  /** Wing / sponson polygons */
  wingPolygons: string[];
  /** Side-profile hull polygon in 320x130 viewBox */
  sideHullPoints: string;
  /** Side-profile dorsal/ventral fin polygon */
  sideFinPoints?: string;
  /** Cockpit / bridge polygon */
  cockpitPoints: string;
  /** Engine exhaust mount points */
  engineMounts: Array<{x: number; y: number; r: number}>;
  /** Visible weapon hardpoint mount coordinates */
  hardpointMounts: HardpointMountCoord[];
  /** All 7 clickable/highlightable internal System Zones */
  systemZones: Record<InternalSystemId, SystemZoneCoord>;
  /** Distinctive hull base & armor plate colors */
  hullFill: string;
  plateFill: string;
  silhouetteNote: string;
}

export interface ArtEntry {
  id: string;
  category: ArtCategory;
  name: string;
  shortName: string;
  status: ArtStatus;
  accentColor: string;
  secondaryColor: string;
  subtitle: string;
  spriteUrl?: string;
  hullConfig?: ShipHullDescriptor;
}

export type WorldObjectId =
  | StationTypeId
  | 'old_navy_shipyard'
  | `relic_${RelicSiteTypeId}`
  | 'derelict_hulk'
  | 'wreck_field'
  | 'horizon_gate';

// Standard 7-system zone layout generator aligned across all player & enemy vessels
function makeStandardZones(
  cx = 160,
  cy = 75,
  spreadX = 48,
  spreadY = 22,
): Record<InternalSystemId, SystemZoneCoord> {
  return {
    weapons: {x: cx + spreadX * 1.1, y: cy - spreadY * 0.85},
    shields: {x: cx + spreadX * 0.25, y: cy - spreadY * 1.05},
    engines: {x: cx - spreadX * 1.15, y: cy},
    sensors: {x: cx + spreadX * 1.35, y: cy},
    reactor: {x: cx - spreadX * 0.3, y: cy},
    crew: {x: cx + spreadX * 0.35, y: cy + spreadY * 0.95},
    drone_control: {x: cx - spreadX * 0.55, y: cy + spreadY * 0.95},
  };
}

// ============================================================================
// 1. ALL 9 PLAYER SHIP DATA-DRIVEN HULL DESCRIPTORS
// ============================================================================

export const PLAYER_SHIP_HULLS: Record<ShipId, ShipHullDescriptor> = {
  vanguard: {
    hullPoints: '62,48 178,42 276,75 178,108 62,102 48,75',
    wingPolygons: [
      '78,18 172,18 186,40 72,44',
      '78,132 172,132 186,110 72,106',
    ],
    sideHullPoints: '48,54 196,46 286,69 258,82 48,84',
    sideFinPoints: '88,46 144,24 166,46',
    cockpitPoints: '208,67 244,72 244,78 208,83',
    engineMounts: [
      {x: 44, y: 61, r: 6},
      {x: 44, y: 89, r: 6},
    ],
    hardpointMounts: [
      {x: 178, y: 29, size: 'medium'},
      {x: 178, y: 121, size: 'medium'},
      {x: 242, y: 75, size: 'light'},
    ],
    systemZones: makeStandardZones(156, 75, 48, 24),
    hullFill: '#141214',
    plateFill: '#211815',
    silhouetteNote: 'Twin armored missile-pod wings flanking an angular strike nose',
  },
  lancer: {
    hullPoints: '46,56 144,50 156,64 294,67 294,72 158,72 158,78 294,78 294,83 156,86 144,100 46,94 36,75',
    wingPolygons: [
      '68,30 132,48 76,54 50,38',
      '68,120 132,102 76,96 50,112',
    ],
    sideHullPoints: '42,56 138,48 294,65 294,76 138,84 42,80',
    sideFinPoints: '72,50 56,26 104,44',
    cockpitPoints: '112,68 142,71 142,79 112,82',
    engineMounts: [
      {x: 34, y: 66, r: 5.5},
      {x: 34, y: 84, r: 5.5},
    ],
    hardpointMounts: [
      {x: 264, y: 75, size: 'heavy'},
      {x: 136, y: 46, size: 'medium'},
      {x: 136, y: 104, size: 'light'},
    ],
    systemZones: makeStandardZones(132, 75, 44, 20),
    hullFill: '#0b1822',
    plateFill: '#122736',
    silhouetteNote: 'Long split-prong spine railgun frigate with heavy stern reactor drum',
  },
  bulwark: {
    hullPoints: '56,42 222,42 252,58 252,92 222,108 56,108 44,75',
    wingPolygons: [
      '52,18 214,18 238,34 218,44 52,44',
      '52,132 214,132 238,116 218,106 52,106',
    ],
    sideHullPoints: '42,46 236,44 268,62 268,84 236,92 42,90',
    sideFinPoints: '80,44 188,32 204,44',
    cockpitPoints: '188,63 224,66 224,84 188,87',
    engineMounts: [
      {x: 42, y: 54, r: 6.5},
      {x: 42, y: 75, r: 7},
      {x: 42, y: 96, r: 6.5},
    ],
    hardpointMounts: [
      {x: 238, y: 31, size: 'heavy'},
      {x: 238, y: 119, size: 'medium'},
      {x: 248, y: 60, size: 'medium'},
      {x: 248, y: 90, size: 'light'},
    ],
    systemZones: makeStandardZones(148, 75, 52, 27),
    hullFill: '#181510',
    plateFill: '#272014',
    silhouetteNote: 'Heavy double-sponson armored gunboat with quad autocannon barrels',
  },
  wraith: {
    hullPoints: '294,75 112,54 58,75 112,96',
    wingPolygons: [
      '170,60 66,14 98,56 122,60',
      '170,90 66,136 98,94 122,90',
    ],
    sideHullPoints: '52,70 156,56 292,70 250,78 52,78',
    sideFinPoints: '96,60 60,34 128,54',
    cockpitPoints: '164,70 214,73 214,77 164,80',
    engineMounts: [{x: 54, y: 75, r: 5.5}],
    hardpointMounts: [
      {x: 186, y: 63, size: 'light'},
      {x: 186, y: 87, size: 'medium'},
    ],
    systemZones: makeStandardZones(146, 75, 42, 18),
    hullFill: '#111124',
    plateFill: '#1c1836',
    silhouetteNote: 'Needle-nosed swept razor delta stealth dart with phase baffles',
  },
  specter: {
    hullPoints: '56,58 214,56 244,75 214,94 56,92 46,75',
    wingPolygons: [
      '104,58 156,18 202,58 156,42',
      '104,92 156,132 202,92 156,108',
    ],
    sideHullPoints: '48,58 220,56 268,68 220,82 48,80',
    sideFinPoints: '134,56 154,22 174,56',
    cockpitPoints: '176,68 212,71 212,79 176,82',
    engineMounts: [
      {x: 42, y: 66, r: 5},
      {x: 42, y: 84, r: 5},
    ],
    hardpointMounts: [
      {x: 244, y: 62, size: 'medium'},
      {x: 244, y: 88, size: 'light'},
      {x: 190, y: 75, size: 'light'},
    ],
    systemZones: makeStandardZones(152, 75, 44, 22),
    hullFill: '#0a1c19',
    plateFill: '#112c27',
    silhouetteNote: 'Parabolic EWAR lattice booms with twin forward disruptor antennae',
  },
  nightshade: {
    hullPoints: '124,56 284,65 296,75 284,85 124,94 98,75',
    wingPolygons: [
      '146,60 72,14 196,18 134,46',
      '146,90 72,136 196,132 134,104',
    ],
    sideHullPoints: '64,66 156,54 294,68 268,78 64,78',
    sideFinPoints: '112,56 84,32 146,52',
    cockpitPoints: '198,69 242,72 242,78 198,81',
    engineMounts: [
      {x: 92, y: 67, r: 5},
      {x: 92, y: 83, r: 5},
    ],
    hardpointMounts: [
      {x: 218, y: 62, size: 'medium'},
      {x: 218, y: 88, size: 'medium'},
      {x: 152, y: 75, size: 'bomb'},
    ],
    systemZones: makeStandardZones(162, 75, 44, 18),
    hullFill: '#180d22',
    plateFill: '#281336',
    silhouetteNote: 'Crescent-winged obsidian striker with Void Bomb spine & torpedo bays',
  },
  shardwing: {
    hullPoints: '60,54 196,48 286,75 196,102 60,96 48,75',
    wingPolygons: [
      '118,50 74,12 114,18 156,48',
      '118,100 74,138 114,132 156,102',
    ],
    sideHullPoints: '48,58 198,50 286,69 246,82 48,80',
    sideFinPoints: '112,52 78,24 146,48',
    cockpitPoints: '198,67 240,72 240,78 198,83',
    engineMounts: [
      {x: 44, y: 62, r: 5.5},
      {x: 44, y: 75, r: 6},
      {x: 44, y: 88, r: 5.5},
    ],
    hardpointMounts: [
      {x: 174, y: 42, size: 'medium'},
      {x: 174, y: 108, size: 'medium'},
      {x: 236, y: 65, size: 'medium'},
      {x: 236, y: 85, size: 'light'},
    ],
    systemZones: makeStandardZones(156, 75, 48, 22),
    hullFill: '#0b1826',
    plateFill: '#12263b',
    silhouetteNote: 'Articulated variable-geometry destroyer shifting across 3 stances',
  },
  halcyon: {
    hullPoints: '54,52 136,44 158,64 182,62 238,52 288,68 288,82 238,98 182,88 158,86 136,106 54,98 46,75',
    wingPolygons: [
      '178,52 108,14 68,20 116,54',
      '178,98 108,136 68,130 116,96',
    ],
    sideHullPoints: '52,52 136,42 154,58 176,56 232,44 292,69 258,80 52,84',
    sideFinPoints: '186,48 162,24 214,44',
    cockpitPoints: '214,68 242,71 242,79 214,82',
    engineMounts: [
      {x: 44, y: 61, r: 5.5},
      {x: 44, y: 89, r: 5.5},
    ],
    hardpointMounts: [
      {x: 248, y: 75, size: 'light'},
      {x: 204, y: 58, size: 'medium'},
      {x: 204, y: 92, size: 'medium'},
    ],
    systemZones: makeStandardZones(158, 75, 50, 23),
    hullFill: '#0b1820',
    plateFill: '#122733',
    silhouetteNote: 'Wasp-waisted drone exploration cruiser with twin recessed launch bays',
  },
  tessera: {
    hullPoints: '72,50 124,42 216,48 256,75 216,102 124,108 72,100 62,75',
    wingPolygons: [
      '96,46 62,20 132,34 148,46',
      '96,104 62,130 132,116 148,104',
    ],
    sideHullPoints: '56,54 198,46 276,68 236,84 56,82',
    sideFinPoints: '132,48 158,24 188,46',
    cockpitPoints: '192,67 230,72 230,78 192,83',
    engineMounts: [
      {x: 52, y: 56, r: 6},
      {x: 52, y: 94, r: 6},
    ],
    hardpointMounts: [
      {x: 246, y: 56, size: 'heavy'},
      {x: 246, y: 94, size: 'medium'},
      {x: 214, y: 75, size: 'light'},
    ],
    systemZones: makeStandardZones(156, 75, 48, 22),
    hullFill: '#0c1622',
    plateFill: '#152436',
    silhouetteNote: 'Snap-together 5-part Old Navy modular cruiser with Pure Lineage crest',
  },
};

// ============================================================================
// 2. ALL 11 ENEMY SHIP DATA-DRIVEN HULL DESCRIPTORS (FACING LEFT 9 O'CLOCK)
// ============================================================================

export const ENEMY_SHIP_HULLS: Record<EnemyTemplateId, ShipHullDescriptor> = {
  corsair_raider: {
    hullPoints: '42,75 112,48 252,52 268,75 252,98 112,102',
    wingPolygons: [
      '146,50 236,16 206,52',
      '146,100 236,134 206,98',
    ],
    sideHullPoints: '36,72 132,52 268,58 258,82 114,84',
    cockpitPoints: '92,68 128,64 128,86 92,82',
    engineMounts: [
      {x: 270, y: 62, r: 5.5},
      {x: 270, y: 88, r: 5.5},
    ],
    hardpointMounts: [
      {x: 68, y: 58, size: 'medium'},
      {x: 68, y: 92, size: 'light'},
    ],
    systemZones: makeStandardZones(162, 75, 46, 22),
    hullFill: '#241013',
    plateFill: '#34161b',
    silhouetteNote: 'Jagged pirate raider with hooked mandibles',
  },
  corsair_carrier: {
    hullPoints: '56,46 254,40 272,75 254,110 56,104 44,75',
    wingPolygons: [
      '96,18 228,18 242,40 84,42',
      '96,132 228,132 242,110 84,108',
    ],
    sideHullPoints: '44,50 264,44 276,84 44,86',
    cockpitPoints: '72,66 108,64 108,86 72,84',
    engineMounts: [
      {x: 276, y: 54, r: 6.5},
      {x: 276, y: 75, r: 6.5},
      {x: 276, y: 96, r: 6.5},
    ],
    hardpointMounts: [
      {x: 66, y: 56, size: 'medium'},
      {x: 150, y: 28, size: 'medium'},
      {x: 150, y: 122, size: 'medium'},
    ],
    systemZones: makeStandardZones(162, 75, 50, 25),
    hullFill: '#26140d',
    plateFill: '#381e12',
    silhouetteNote: 'Bulkhead drone-barge carrier with port/starboard hangar slits',
  },
  corsair_flak: {
    hullPoints: '46,62 126,38 246,44 266,75 246,106 126,112 46,88',
    wingPolygons: [
      '128,40 176,12 224,42',
      '128,110 176,138 224,108',
    ],
    sideHullPoints: '40,62 146,42 264,52 264,86 40,80',
    cockpitPoints: '88,67 124,63 124,87 88,83',
    engineMounts: [
      {x: 270, y: 60, r: 6},
      {x: 270, y: 90, r: 6},
    ],
    hardpointMounts: [
      {x: 78, y: 54, size: 'heavy'},
      {x: 78, y: 96, size: 'medium'},
      {x: 162, y: 75, size: 'light'},
    ],
    systemZones: makeStandardZones(160, 75, 48, 24),
    hullFill: '#251111',
    plateFill: '#3a1717',
    silhouetteNote: 'Spiked broad-beam flak gunship leader',
  },
  military_remnant: {
    hullPoints: '34,75 118,40 258,46 270,75 258,104 118,110',
    wingPolygons: [
      '118,42 196,20 248,46',
      '118,108 196,130 248,104',
    ],
    sideHullPoints: '32,70 132,46 268,52 268,84 116,86',
    cockpitPoints: '104,67 146,64 146,86 104,83',
    engineMounts: [
      {x: 274, y: 58, r: 6},
      {x: 274, y: 75, r: 6.5},
      {x: 274, y: 92, r: 6},
    ],
    hardpointMounts: [
      {x: 76, y: 62, size: 'heavy'},
      {x: 76, y: 88, size: 'medium'},
      {x: 170, y: 42, size: 'light'},
    ],
    systemZones: makeStandardZones(164, 75, 48, 23),
    hullFill: '#24170c',
    plateFill: '#362312',
    silhouetteNote: 'Armored wedge patrol frigate with twin dorsal gun mounts',
  },
  archon_sentinel: {
    hullPoints: '54,75 138,28 242,46 266,75 242,104 138,122',
    wingPolygons: [
      '138,28 194,14 230,44',
      '138,122 194,136 230,106',
    ],
    sideHullPoints: '52,70 156,38 264,66 156,94',
    cockpitPoints: '116,66 156,56 156,94 116,84',
    engineMounts: [{x: 270, y: 75, r: 7}],
    hardpointMounts: [
      {x: 76, y: 75, size: 'medium'},
      {x: 146, y: 44, size: 'light'},
      {x: 146, y: 106, size: 'light'},
    ],
    systemZones: makeStandardZones(162, 75, 44, 22),
    hullFill: '#1e1311',
    plateFill: '#2f1c17',
    silhouetteNote: 'Hex-diamond autonomous sentinel with glowing orange eye',
  },
  archon_carrier: {
    hullPoints: '48,75 112,30 236,30 274,75 236,120 112,120',
    wingPolygons: [
      '128,30 176,10 224,30',
      '128,120 176,140 224,120',
    ],
    sideHullPoints: '46,66 124,38 268,46 268,90 124,94',
    cockpitPoints: '118,64 166,56 166,94 118,86',
    engineMounts: [
      {x: 278, y: 58, r: 6},
      {x: 278, y: 92, r: 6},
    ],
    hardpointMounts: [
      {x: 82, y: 56, size: 'medium'},
      {x: 82, y: 94, size: 'medium'},
      {x: 178, y: 75, size: 'heavy'},
    ],
    systemZones: makeStandardZones(164, 75, 48, 25),
    hullFill: '#23130c',
    plateFill: '#351c11',
    silhouetteNote: 'Crowned autonomous carrier hull with dual drone apertures',
  },
  rogue_ai_vessel: {
    hullPoints: '38,75 128,44 218,32 266,75 218,118 128,106',
    wingPolygons: [
      '84,54 156,12 184,40',
      '84,96 156,138 184,110',
    ],
    sideHullPoints: '36,70 156,42 266,64 156,92',
    cockpitPoints: '126,64 168,75 126,86',
    engineMounts: [
      {x: 270, y: 66, r: 5},
      {x: 270, y: 84, r: 5},
    ],
    hardpointMounts: [
      {x: 72, y: 75, size: 'heavy'},
      {x: 158, y: 34, size: 'medium'},
      {x: 158, y: 116, size: 'medium'},
    ],
    systemZones: makeStandardZones(160, 75, 46, 22),
    hullFill: '#210e15',
    plateFill: '#331521',
    silhouetteNote: 'Tri-spire corrupted logic dreadnought with toxic green static',
  },
  void_barnacle: {
    hullPoints: '56,75 88,42 158,30 232,42 264,75 232,108 158,120 88,108',
    wingPolygons: [
      '106,38 134,14 166,32',
      '106,112 134,136 166,118',
    ],
    sideHullPoints: '54,74 106,40 218,44 264,74 218,96 106,96',
    cockpitPoints: '92,68 128,60 128,90 92,82',
    engineMounts: [{x: 268, y: 75, r: 6}],
    hardpointMounts: [
      {x: 74, y: 62, size: 'medium'},
      {x: 74, y: 88, size: 'medium'},
    ],
    systemZones: makeStandardZones(160, 75, 44, 24),
    hullFill: '#16210d',
    plateFill: '#233614',
    silhouetteNote: 'Organic calcified bio-shell organism with glowing acid pods',
  },
  phaseloom_entity: {
    hullPoints: '40,75 118,52 162,20 206,52 276,75 206,98 162,130 118,98',
    wingPolygons: [
      '118,52 96,20 154,36',
      '118,98 96,130 154,114',
    ],
    sideHullPoints: '38,72 162,36 274,72 162,98',
    cockpitPoints: '142,63 182,75 142,87',
    engineMounts: [{x: 280, y: 75, r: 6}],
    hardpointMounts: [
      {x: 76, y: 75, size: 'heavy'},
      {x: 162, y: 36, size: 'light'},
      {x: 162, y: 114, size: 'light'},
    ],
    systemZones: makeStandardZones(160, 75, 46, 22),
    hullFill: '#142010',
    plateFill: '#203318',
    silhouetteNote: 'Organic crystalline harmonic ribbon entity',
  },
  apex_sovereign: {
    hullPoints: '28,75 104,32 222,22 284,54 284,96 222,128 104,118',
    wingPolygons: [
      '96,34 156,8 232,22',
      '96,116 156,142 232,128',
    ],
    sideHullPoints: '26,72 126,34 282,48 282,92 126,98',
    cockpitPoints: '108,60 176,54 176,96 108,90',
    engineMounts: [
      {x: 288, y: 54, r: 7},
      {x: 288, y: 75, r: 8},
      {x: 288, y: 96, r: 7},
    ],
    hardpointMounts: [
      {x: 68, y: 58, size: 'heavy'},
      {x: 68, y: 92, size: 'heavy'},
      {x: 158, y: 28, size: 'medium'},
      {x: 158, y: 122, size: 'medium'},
    ],
    systemZones: makeStandardZones(164, 75, 52, 26),
    hullFill: '#240f12',
    plateFill: '#3b151b',
    silhouetteNote: 'Colossal Milestone Boss dreadnought with radiant resonance crown',
  },
  endless_anomaly: {
    hullPoints: '36,75 112,38 168,54 226,28 274,75 226,122 168,96 112,112',
    wingPolygons: [
      '112,38 158,14 196,42',
      '112,112 158,136 196,108',
    ],
    sideHullPoints: '36,70 156,38 274,64 156,96',
    cockpitPoints: '134,62 178,75 134,88',
    engineMounts: [{x: 278, y: 75, r: 7}],
    hardpointMounts: [
      {x: 78, y: 75, size: 'heavy'},
      {x: 214, y: 44, size: 'medium'},
      {x: 214, y: 106, size: 'medium'},
    ],
    systemZones: makeStandardZones(162, 75, 48, 22),
    hullFill: '#1c1410',
    plateFill: '#2e2017',
    silhouetteNote: 'Fractured void-mirror anomaly warping space around its ribs',
  },
};

// ============================================================================
// 3. WORLD OBJECTS & STATIONS METADATA
// ============================================================================

export const WORLD_OBJECT_META: Record<
  WorldObjectId,
  {id: WorldObjectId; name: string; shortName: string; accentColor: string; secondaryColor: string; subtitle: string}
> = {
  trade_hub: {
    id: 'trade_hub',
    name: 'Trade Hub Station',
    shortName: 'Trade Hub',
    accentColor: '#38bdf8',
    secondaryColor: '#f59e0b',
    subtitle: 'Octagonal commercial concourse with rotating docking rings',
  },
  military_outpost: {
    id: 'military_outpost',
    name: 'Military Outpost',
    shortName: 'Mil. Outpost',
    accentColor: '#f97316',
    secondaryColor: '#ef4444',
    subtitle: 'Fortified armored bastion with quad turret arms',
  },
  research_station: {
    id: 'research_station',
    name: 'Research Station',
    shortName: 'Research Spire',
    accentColor: '#22d3ee',
    secondaryColor: '#a78bfa',
    subtitle: 'Deep-field telemetry spire with concentric sensor rings',
  },
  mining_colony: {
    id: 'mining_colony',
    name: 'Mining Colony',
    shortName: 'Mining Colony',
    accentColor: '#f59e0b',
    secondaryColor: '#fb923c',
    subtitle: 'Asteroid-clamped industrial ore refinery & fuel gantry',
  },
  frontier_haven: {
    id: 'frontier_haven',
    name: 'Frontier Haven',
    shortName: 'Frontier Haven',
    accentColor: '#f43f5e',
    secondaryColor: '#fbbf24',
    subtitle: 'Cobbled black-market anchorage & salvage docks',
  },
  old_navy_shipyard: {
    id: 'old_navy_shipyard',
    name: 'Old Navy Shipyard',
    shortName: 'Old Navy Yard',
    accentColor: '#60a5fa',
    secondaryColor: '#f59e0b',
    subtitle: 'Hexagonal modular drydock framing Tessera blueprint vaults',
  },
  relic_precursor_ruins: {
    id: 'relic_precursor_ruins',
    name: 'Precursor Ruins (Relic Site)',
    shortName: 'Precursor Ruins',
    accentColor: '#22d3ee',
    secondaryColor: '#fbbf24',
    subtitle: 'Crystalline obelisk monolith ring around a gravimetric anchor',
  },
  relic_old_navy_wreckage: {
    id: 'relic_old_navy_wreckage',
    name: 'Old Navy Wreckage (Relic Site)',
    shortName: 'Old Navy Wreck',
    accentColor: '#38bdf8',
    secondaryColor: '#f59e0b',
    subtitle: 'Sheared naval cruiser ribs with active black-box beacons',
  },
  relic_lost_colony_archive: {
    id: 'relic_lost_colony_archive',
    name: 'Lost Colony Archive (Relic Site)',
    shortName: 'Colony Archive',
    accentColor: '#f59e0b',
    secondaryColor: '#34d399',
    subtitle: 'Cryo-ark beacon dome & civic ledger vaults',
  },
  relic_corrupted_vault: {
    id: 'relic_corrupted_vault',
    name: 'Corrupted Research Vault (Relic Site)',
    shortName: 'Corrupted Vault',
    accentColor: '#a78bfa',
    secondaryColor: '#f43f5e',
    subtitle: 'Quarantined black-site core crackling with rogue security arcs',
  },
  derelict_hulk: {
    id: 'derelict_hulk',
    name: 'Drifting Derelict Hulk',
    shortName: 'Derelict',
    accentColor: '#fb923c',
    secondaryColor: '#f59e0b',
    subtitle: 'Split cargo hull tumbling with flickering distress strobe',
  },
  wreck_field: {
    id: 'wreck_field',
    name: 'Salvage Wreck Field',
    shortName: 'Wreck Field',
    accentColor: '#94a3b8',
    secondaryColor: '#fb923c',
    subtitle: 'Drifting hull plates & fractured reactor struts',
  },
  horizon_gate: {
    id: 'horizon_gate',
    name: 'Horizon Gate',
    shortName: 'Horizon Gate',
    accentColor: '#22d3ee',
    secondaryColor: '#f59e0b',
    subtitle: 'Twin-ring ancient wormhole aperture anchoring sector transit',
  },
};

export const WORLD_OBJECT_ORDER: WorldObjectId[] = [
  'trade_hub',
  'military_outpost',
  'research_station',
  'mining_colony',
  'frontier_haven',
  'old_navy_shipyard',
  'relic_precursor_ruins',
  'relic_old_navy_wreckage',
  'relic_lost_colony_archive',
  'relic_corrupted_vault',
  'derelict_hulk',
  'wreck_field',
  'horizon_gate',
];

// ============================================================================
// 4. BUILD UNIFIED ART REGISTRY MAP (id -> ArtEntry)
// ============================================================================

function buildUnifiedArtRegistry(): Record<string, ArtEntry> {
  const reg: Record<string, ArtEntry> = {};

  // 5 Starter Player Ships + 4 Unlockables (All 9 Ships)
  const starterIds = new Set<ShipId>(['vanguard', 'lancer', 'bulwark', 'wraith', 'specter']);
  for (const s of SHIP_LIST) {
    const isStarter = starterIds.has(s.id);
    reg[`ship_${s.id}`] = {
      id: `ship_${s.id}`,
      category: isStarter ? 'player_ship' : 'unlockable_ship',
      name: s.name,
      shortName: s.shipName,
      status: 'done',
      accentColor: s.accentColor,
      secondaryColor: s.secondaryColor,
      subtitle: `${s.className} · ${s.role}`,
      spriteUrl: s.spriteUrl,
      hullConfig: PLAYER_SHIP_HULLS[s.id],
    };
  }
  reg.ship_tessera = {
    id: 'ship_tessera',
    category: 'unlockable_ship',
    name: 'Tessera-class Modular Cruiser',
    shortName: 'Tessera',
    status: 'done',
    accentColor: '#a78bfa',
    secondaryColor: '#34d399',
    subtitle: 'Modular Old Navy Cruiser · 4 Lineages × 5 Subsystems',
    hullConfig: PLAYER_SHIP_HULLS.tessera,
  };

  // 20 Tessera Modular Parts
  for (const bpId of ALL_BLUEPRINT_IDS) {
    const bp = MODULAR_BLUEPRINTS[bpId];
    const lin = MODULAR_LINEAGES[bp.lineage];
    reg[`part_${bpId}`] = {
      id: `part_${bpId}`,
      category: 'tessera_part',
      name: bp.name,
      shortName: bp.shortName,
      status: 'done',
      accentColor: lin.accentColor,
      secondaryColor: lin.secondaryColor,
      subtitle: `${lin.shortName} · ${CATEGORY_META[bp.category].label}`,
    };
  }

  // 12 Drones + Drone Parts
  for (const droneId of ALL_DRONE_IDS) {
    const def = getWeaponDef(droneId);
    reg[`drone_${droneId}`] = {
      id: `drone_${droneId}`,
      category: 'drone',
      name: def.name,
      shortName: def.shortName,
      status: 'done',
      accentColor: def.droneAccentColor ?? '#14b8a6',
      secondaryColor: '#f59e0b',
      subtitle: `Friendly + Hostile · Mk I–III · ${def.specialLabel}`,
    };
  }
  reg.drone_parts = {
    id: 'drone_parts',
    category: 'drone',
    name: 'Drone Parts Assembly',
    shortName: 'Drone Parts',
    status: 'done',
    accentColor: '#f59e0b',
    secondaryColor: '#14b8a6',
    subtitle: 'Shared ordnance resource for Drone launch & repair',
  };

  // 11 Enemy Ship Templates
  for (const tplId of ENEMY_TEMPLATE_ORDER) {
    const tpl = ENEMY_TEMPLATES[tplId];
    reg[`enemy_${tplId}`] = {
      id: `enemy_${tplId}`,
      category: 'enemy',
      name: tpl.name,
      shortName: tpl.shortName,
      status: 'done',
      accentColor: tpl.accentColor,
      secondaryColor: tpl.secondaryColor,
      subtitle: `${tpl.factionLabel} · ${tpl.enemyTypeTag}`,
      hullConfig: ENEMY_SHIP_HULLS[tplId],
    };
  }

  // 13 Stations & World Objects
  for (const objId of WORLD_OBJECT_ORDER) {
    const meta = WORLD_OBJECT_META[objId];
    reg[`world_${objId}`] = {
      id: `world_${objId}`,
      category: 'station',
      name: meta.name,
      shortName: meta.shortName,
      status: 'done',
      accentColor: meta.accentColor,
      secondaryColor: meta.secondaryColor,
      subtitle: meta.subtitle,
    };
  }

  // 13 Targeting UI Icons
  for (const iconId of TARGETING_ICON_ORDER) {
    const meta = TARGETING_ICON_META[iconId];
    reg[`icon_${iconId}`] = {
      id: `icon_${iconId}`,
      category: 'targeting_icon',
      name: meta.name,
      shortName: meta.shortName,
      status: 'done',
      accentColor: meta.color,
      secondaryColor: '#22d3ee',
      subtitle: meta.description,
    };
  }

  // 12 Chapter 0 Portraits, Drydock, Pathfinder Hull, Ambush, Relic & Collapse Vortex
  for (const chId of CHAPTER_ZERO_ART_ORDER) {
    const meta = CHAPTER_ZERO_ART_META[chId];
    reg[chId] = {
      id: chId,
      category: 'chapter_zero',
      name: meta.name,
      shortName: meta.shortName,
      status: 'done',
      accentColor: meta.accentColor,
      secondaryColor: meta.secondaryColor,
      subtitle: meta.subtitle,
    };
  }

  return reg;
}

export const ART_REGISTRY: Record<string, ArtEntry> = buildUnifiedArtRegistry();

// Runtime fallback tracker so any missing/unknown ID emits console.warn and appears in the Gallery
const runtimeFallbackIds = new Set<string>();

export function resolveArtEntry(id: string): ArtEntry {
  if (ART_REGISTRY[id]) {
    return ART_REGISTRY[id];
  }
  if (!runtimeFallbackIds.has(id)) {
    runtimeFallbackIds.add(id);
    console.warn(`[ArtRegistry] Unknown asset id requested: "${id}". Rendering labelled fallback frame.`);
  }
  return {
    id,
    category: 'targeting_icon',
    name: `Fallback (${id})`,
    shortName: id,
    status: 'fallback',
    accentColor: '#f59e0b',
    secondaryColor: '#ef4444',
    subtitle: 'Graceful fallback frame for unregistered asset id',
  };
}

export function getRuntimeFallbackIds(): string[] {
  return Array.from(runtimeFallbackIds);
}

export interface ArtAuditSummary {
  total: number;
  done: number;
  fallback: number;
  missing: number;
  missingIds: string[];
  byCategory: Record<ArtCategory, {total: number; done: number; missing: number}>;
}

/**
 * Dynamically audits EVERY ship, blueprint part, drone, enemy template, station type,
 * relic site type, and targeting icon defined across the game data files against ART_REGISTRY.
 */
export function computeArtAuditSummary(): ArtAuditSummary {
  const expectedIds: Array<{id: string; category: ArtCategory}> = [
    // All 9 player ships (5 starters + 4 unlockables)
    ...(['vanguard', 'lancer', 'bulwark', 'wraith', 'specter'] as ShipId[]).map((id) => ({
      id: `ship_${id}`,
      category: 'player_ship' as ArtCategory,
    })),
    ...(['nightshade', 'shardwing', 'halcyon', 'tessera'] as ShipId[]).map((id) => ({
      id: `ship_${id}`,
      category: 'unlockable_ship' as ArtCategory,
    })),
    // All 20 Tessera parts
    ...ALL_BLUEPRINT_IDS.map((bpId: BlueprintId) => ({
      id: `part_${bpId}`,
      category: 'tessera_part' as ArtCategory,
    })),
    // All 12 drones + drone parts
    ...ALL_DRONE_IDS.map((dId) => ({
      id: `drone_${dId}`,
      category: 'drone' as ArtCategory,
    })),
    {id: 'drone_parts', category: 'drone' as ArtCategory},
    // All 11 enemy templates
    ...ENEMY_TEMPLATE_ORDER.map((eId) => ({
      id: `enemy_${eId}`,
      category: 'enemy' as ArtCategory,
    })),
    // All 5 station types + shipyard + 4 relic sites + derelicts/wrecks/gate
    ...STATION_TYPE_LIST.map((sId) => ({
      id: `world_${sId}`,
      category: 'station' as ArtCategory,
    })),
    {id: 'world_old_navy_shipyard', category: 'station' as ArtCategory},
    ...RELIC_SITE_TYPE_LIST.map((rId) => ({
      id: `world_relic_${rId}`,
      category: 'station' as ArtCategory,
    })),
    {id: 'world_derelict_hulk', category: 'station' as ArtCategory},
    {id: 'world_wreck_field', category: 'station' as ArtCategory},
    {id: 'world_horizon_gate', category: 'station' as ArtCategory},
    // All 13 targeting icons
    ...TARGETING_ICON_ORDER.map((tId) => ({
      id: `icon_${tId}`,
      category: 'targeting_icon' as ArtCategory,
    })),
    // All 12 Chapter 0 portraits & story art assets
    ...CHAPTER_ZERO_ART_ORDER.map((chId) => ({
      id: chId,
      category: 'chapter_zero' as ArtCategory,
    })),
  ];

  const byCategory: ArtAuditSummary['byCategory'] = {
    player_ship: {total: 0, done: 0, missing: 0},
    unlockable_ship: {total: 0, done: 0, missing: 0},
    tessera_part: {total: 0, done: 0, missing: 0},
    drone: {total: 0, done: 0, missing: 0},
    enemy: {total: 0, done: 0, missing: 0},
    station: {total: 0, done: 0, missing: 0},
    targeting_icon: {total: 0, done: 0, missing: 0},
    chapter_zero: {total: 0, done: 0, missing: 0},
  };

  let done = 0;
  let missing = 0;
  const missingIds: string[] = [];

  for (const item of expectedIds) {
    byCategory[item.category].total += 1;
    const entry = ART_REGISTRY[item.id];
    if (entry && entry.status === 'done') {
      done += 1;
      byCategory[item.category].done += 1;
    } else {
      missing += 1;
      byCategory[item.category].missing += 1;
      missingIds.push(item.id);
    }
  }

  return {
    total: expectedIds.length,
    done,
    fallback: runtimeFallbackIds.size,
    missing,
    missingIds,
    byCategory,
  };
}

export function getStationWorldObjectId(stationType?: StationTypeId | null): WorldObjectId {
  if (stationType && STATION_TYPES[stationType]) return stationType;
  return 'trade_hub';
}

export function getRelicWorldObjectId(siteType: RelicSiteTypeId): WorldObjectId {
  if (RELIC_SITE_TYPES[siteType]) return `relic_${siteType}`;
  return 'relic_precursor_ruins';
}
