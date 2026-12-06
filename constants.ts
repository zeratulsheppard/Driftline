import {SpriteConfig} from './utils/helper';

/**
 * Configuration for Driftline.
 */
export const CONFIG = {
  // Core game metadata & canvas dimensions
  title: {
    value: 'Driftline',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Survey Vessel Sprite',
    group: 'Visuals',
  },
  baseCanvasWidth: {
    value: 1440,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 900,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // System Constants for fixed-step loop
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Theme colors & typography
  backgroundColor: {
    value: '#070c12',
    type: 'color',
    label: 'Obsidian Space Background',
    group: 'THEME',
  },
  primaryColor: {
    value: '#22d3ee',
    type: 'color',
    label: 'Phosphor Cyan',
    group: 'THEME',
  },
  accentColor: {
    value: '#f59e0b',
    type: 'color',
    label: 'Telemetry Amber',
    group: 'THEME',
  },
  dangerColor: {
    value: '#ef4444',
    type: 'color',
    label: 'Alert Crimson',
    group: 'THEME',
  },
  fontFamily: {
    value: '"JetBrains Mono", "Space Mono", ui-monospace, monospace',
    type: 'string',
    label: 'Terminal Font Family',
    group: 'THEME',
  },
  scanlinesEnabled: {
    value: true,
    type: 'boolean',
    label: 'Terminal Scanlines',
    group: 'THEME',
  },

  // Audio defaults
  defaultMusicVolume: {
    value: 0.16,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.55,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Rules & Expedition Tuning
  totalSectors: {
    value: 3,
    type: 'number',
    label: 'Total Sectors',
    group: 'Rules',
  },
  sector1Nodes: {
    value: 32,
    type: 'number',
    label: 'Sector 1 Star Nodes',
    group: 'Rules',
  },
  sectorNodeStep: {
    value: 8,
    type: 'number',
    label: 'Extra Nodes Per Sector',
    group: 'Rules',
  },
  startingFuel: {
    value: 18,
    type: 'number',
    label: 'Starting Fuel',
    group: 'Rules',
  },
  startingSupplies: {
    value: 20,
    type: 'number',
    label: 'Starting Supplies',
    group: 'Rules',
  },
  startingHull: {
    value: 30,
    type: 'number',
    label: 'Max Hull Integrity',
    group: 'Rules',
  },
  startingScrap: {
    value: 45,
    type: 'number',
    label: 'Starting Scrap',
    group: 'Rules',
  },
  startingProbes: {
    value: 5,
    type: 'number',
    label: 'Starting Telemetry Probes',
    group: 'Rules',
  },
  stressGainRate: {
    value: 1.0,
    type: 'number',
    label: 'Crew Stress Gain Multiplier',
    group: 'Rules',
  },
  warpDurationSec: {
    value: 0.95,
    type: 'number',
    label: 'Wormhole Transit Duration (s)',
    group: 'Rules',
  },
  probeFlightSec: {
    value: 0.55,
    type: 'number',
    label: 'Probe Flight Duration (s)',
    group: 'Rules',
  },
  scorePerNode: {
    value: 75,
    type: 'number',
    label: 'Score Per Charted Node',
    group: 'Rules',
  },
  scorePerWormhole: {
    value: 40,
    type: 'number',
    label: 'Score Per Mapped Wormhole',
    group: 'Rules',
  },
  scorePerSector: {
    value: 600,
    type: 'number',
    label: 'Score Per Charted Sector',
    group: 'Rules',
  },

  // Controls / Camera Tuning
  minZoom: {
    value: 0.55,
    type: 'number',
    label: 'Min Star Chart Zoom',
    group: 'CONTROLS',
  },
  maxZoom: {
    value: 1.85,
    type: 'number',
    label: 'Max Star Chart Zoom',
    group: 'CONTROLS',
  },
  cameraSmoothRate: {
    value: 6.5,
    type: 'number',
    label: 'Camera Spring Smooth Rate',
    group: 'CONTROLS',
  },
  touchHitRadiusBoost: {
    value: 14,
    type: 'number',
    label: 'Touch Target Hit Radius Boost',
    group: 'CONTROLS',
  },

  // Asset Aspect Ratios & Target Render Dimensions (Measured from Asset Metadata)
  assetVanguardAspectRatio: {
    value: 816 / 498,
    type: 'number',
    label: 'Vanguard Longreach Aspect Ratio',
    group: 'ASSETS',
  },
  assetVanguardWidth: {
    value: 68,
    type: 'number',
    label: 'Vanguard Longreach Render Width',
    group: 'ASSETS',
  },
  assetLancerAspectRatio: {
    value: 915 / 212,
    type: 'number',
    label: 'Lancer Meridian Aspect Ratio',
    group: 'ASSETS',
  },
  assetLancerWidth: {
    value: 82,
    type: 'number',
    label: 'Lancer Meridian Render Width',
    group: 'ASSETS',
  },
  assetIroncladAspectRatio: {
    value: 843 / 640,
    type: 'number',
    label: 'Bulwark Ironside Aspect Ratio',
    group: 'ASSETS',
  },
  assetIroncladWidth: {
    value: 66,
    type: 'number',
    label: 'Bulwark Ironside Render Width',
    group: 'ASSETS',
  },
  assetWraithlineAspectRatio: {
    value: 835 / 506,
    type: 'number',
    label: 'Wraith Silent Tern Aspect Ratio',
    group: 'ASSETS',
  },
  assetWraithlineWidth: {
    value: 68,
    type: 'number',
    label: 'Wraith Silent Tern Render Width',
    group: 'ASSETS',
  },
  assetSpecterAspectRatio: {
    value: 828 / 601,
    type: 'number',
    label: 'Specter Whisper Array Aspect Ratio',
    group: 'ASSETS',
  },
  assetSpecterWidth: {
    value: 66,
    type: 'number',
    label: 'Specter Whisper Array Render Width',
    group: 'ASSETS',
  },
  assetNightshadeAspectRatio: {
    value: 791 / 738,
    type: 'number',
    label: 'Nightshade Umbra Lance Aspect Ratio',
    group: 'ASSETS',
  },
  assetNightshadeWidth: {
    value: 68,
    type: 'number',
    label: 'Nightshade Umbra Lance Render Width',
    group: 'ASSETS',
  },
  assetShardwingAspectRatio: {
    value: 765 / 772,
    type: 'number',
    label: 'Shardwing Talon Crest Aspect Ratio',
    group: 'ASSETS',
  },
  assetShardwingWidth: {
    value: 68,
    type: 'number',
    label: 'Shardwing Talon Crest Render Width',
    group: 'ASSETS',
  },
  assetHalcyonAspectRatio: {
    value: 880 / 678,
    type: 'number',
    label: 'Halcyon Tether Wasp Aspect Ratio',
    group: 'ASSETS',
  },
  assetHalcyonWidth: {
    value: 72,
    type: 'number',
    label: 'Halcyon Tether Wasp Render Width',
    group: 'ASSETS',
  },
  assetTesseraAegisAspectRatio: {
    value: 891 / 618,
    type: 'number',
    label: 'Tessera Aegis Aspect Ratio',
    group: 'ASSETS',
  },
  assetTesseraAegisWidth: {
    value: 72,
    type: 'number',
    label: 'Tessera Aegis Render Width',
    group: 'ASSETS',
  },
  assetTesseraTempestAspectRatio: {
    value: 888 / 603,
    type: 'number',
    label: 'Tessera Tempest Aspect Ratio',
    group: 'ASSETS',
  },
  assetTesseraTempestWidth: {
    value: 72,
    type: 'number',
    label: 'Tessera Tempest Render Width',
    group: 'ASSETS',
  },
  assetTesseraOracleAspectRatio: {
    value: 888 / 485,
    type: 'number',
    label: 'Tessera Oracle Aspect Ratio',
    group: 'ASSETS',
  },
  assetTesseraOracleWidth: {
    value: 76,
    type: 'number',
    label: 'Tessera Oracle Render Width',
    group: 'ASSETS',
  },
  assetTesseraHavocAspectRatio: {
    value: 835 / 494,
    type: 'number',
    label: 'Tessera Havoc Aspect Ratio',
    group: 'ASSETS',
  },
  assetTesseraHavocWidth: {
    value: 74,
    type: 'number',
    label: 'Tessera Havoc Render Width',
    group: 'ASSETS',
  },
  assetOldNavyShipyardAspectRatio: {
    value: 796 / 854,
    type: 'number',
    label: 'Old Navy Shipyard Aspect Ratio',
    group: 'ASSETS',
  },
  assetOldNavyShipyardWidth: {
    value: 48,
    type: 'number',
    label: 'Old Navy Shipyard Render Width',
    group: 'ASSETS',
  },
  assetSurveyShipAspectRatio: {
    value: 864 / 498,
    type: 'number',
    label: 'Legacy Survey Ship Aspect Ratio',
    group: 'ASSETS',
  },
  assetSurveyShipWidth: {
    value: 66,
    type: 'number',
    label: 'Legacy Survey Ship Render Width',
    group: 'ASSETS',
  },
  assetSurveyShipHeight: {
    value: 38,
    type: 'number',
    label: 'Legacy Survey Ship Render Height',
    group: 'ASSETS',
  },
  assetHorizonGateAspectRatio: {
    value: 1,
    type: 'number',
    label: 'Horizon Gate Aspect Ratio',
    group: 'ASSETS',
  },
  assetHorizonGateWidth: {
    value: 66,
    type: 'number',
    label: 'Horizon Gate Render Width',
    group: 'ASSETS',
  },
  assetHorizonGateHeight: {
    value: 66,
    type: 'number',
    label: 'Horizon Gate Render Height',
    group: 'ASSETS',
  },
  assetOrbitalStationAspectRatio: {
    value: 1,
    type: 'number',
    label: 'Orbital Station Aspect Ratio',
    group: 'ASSETS',
  },
  assetOrbitalStationWidth: {
    value: 44,
    type: 'number',
    label: 'Orbital Station Render Width',
    group: 'ASSETS',
  },
  assetOrbitalStationHeight: {
    value: 44,
    type: 'number',
    label: 'Orbital Station Render Height',
    group: 'ASSETS',
  },
  assetDerelictAspectRatio: {
    value: 1,
    type: 'number',
    label: 'Derelict Hulk Aspect Ratio',
    group: 'ASSETS',
  },
  assetDerelictWidth: {
    value: 42,
    type: 'number',
    label: 'Derelict Hulk Render Width',
    group: 'ASSETS',
  },
  assetDerelictHeight: {
    value: 42,
    type: 'number',
    label: 'Derelict Hulk Render Height',
    group: 'ASSETS',
  },
  assetProbeAspectRatio: {
    value: 1,
    type: 'number',
    label: 'Telemetry Probe Aspect Ratio',
    group: 'ASSETS',
  },
  assetProbeWidth: {
    value: 26,
    type: 'number',
    label: 'Telemetry Probe Render Width',
    group: 'ASSETS',
  },
  assetProbeHeight: {
    value: 26,
    type: 'number',
    label: 'Telemetry Probe Render Height',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/**
 * Type helper for reading values in game code.
 */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const THEME = {
  obsidian: '#070c12',
  obsidianPanel: '#0b131d',
  obsidianElevated: '#101c2a',
  borderMuted: '#1c3347',
  borderBright: '#22d3ee',
  cyan: '#22d3ee',
  cyanDim: '#0e7490',
  amber: '#f59e0b',
  amberDim: '#92400e',
  crimson: '#ef4444',
  emerald: '#10b981',
  violet: '#a78bfa',
  textPrimary: '#e2f5ff',
  textSecondary: '#8fb4c9',
  textMuted: '#537388',
  fontDisplay: '"Orbitron", "Space Mono", monospace',
  fontMono: '"JetBrains Mono", "Space Mono", ui-monospace, monospace',
};

export const PRESETS = {};

export const GAME_VERSION = 'v1.9.0';
export const GAME_BUILD = 24;
export const GAME_VERSION_LABEL = `DRIFTLINE ${GAME_VERSION} (BUILD ${GAME_BUILD})`;

export const AUTOSAVE_STORAGE_KEY = 'driftline_expedition_autosave_v1';

export const MUSIC_EXPLORATION_URL =
  'https://storage.googleapis.com/assets-gen-playground/musiclibrary/automated_dream.mp3';

export const MUSIC_ENCOUNTER_URL =
  'https://storage.googleapis.com/assets-gen-playground/musiclibrary/grid_runner.mp3';
