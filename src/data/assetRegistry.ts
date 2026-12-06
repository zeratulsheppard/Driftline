// ============================================================================
// SHARED PROCEDURAL VECTOR ASSET REGISTRY (HALCYON CRUISER + 12 DRONE TYPES)
// Single metadata source used by Ship Selection, Loadout, Combat, Star Chart,
// Station Market, and Asset Gallery.
// ============================================================================

export type HalcyonView = 'top' | 'side' | 'card' | 'locked' | 'map';
export type HalcyonDamageState = 'intact' | 'damaged' | 'critical';

export type DroneVisualState =
  | 'docked'
  | 'launching'
  | 'active'
  | 'damaged'
  | 'destroyed';

export type DroneAssetId =
  | 'light_combat_drone'
  | 'combat_drone'
  | 'heavy_combat_drone'
  | 'defense_drone'
  | 'repair_drone'
  | 'mender_drone'
  | 'ion_drone'
  | 'scout_drone'
  | 'hacking_drone'
  | 'salvage_drone'
  | 'mining_drone'
  | 'stealth_drone';

export interface DroneAssetMeta {
  id: DroneAssetId;
  name: string;
  shortName: string;
  roleLabel: string;
  accentColor: string;
  secondaryColor: string;
  hullFill: string;
  silhouetteTag: string;
  sfxLabel: string;
}

export const HALCYON_ASSET_META = {
  id: 'halcyon' as const,
  assetKey: 'ship_halcyon' as const,
  spriteUrl: 'assets/images/ship_halcyon.png',
  aspectRatio: 880 / 678,
  className: 'HALCYON-class',
  shipName: 'Tether Wasp',
  primaryAccent: '#14b8a6', // Teal
  secondaryAccent: '#f59e0b', // Amber
  accentRgb: '20, 184, 166',
  hullBase: '#0b1820',
  hullPlate: '#112530',
  views: ['top', 'side', 'card', 'locked'] as HalcyonView[],
  damageStates: ['intact', 'damaged', 'critical'] as HalcyonDamageState[],
};

export const DRONE_ASSET_REGISTRY: Record<DroneAssetId, DroneAssetMeta> = {
  light_combat_drone: {
    id: 'light_combat_drone',
    name: 'Light Combat Drone',
    shortName: 'Lt. Combat',
    roleLabel: 'Fast Striker',
    accentColor: '#fb923c',
    secondaryColor: '#fde047',
    hullFill: '#1d1410',
    silhouetteTag: 'Compact dart interceptor',
    sfxLabel: 'High Pulse Laser',
  },
  combat_drone: {
    id: 'combat_drone',
    name: 'Combat Drone',
    shortName: 'Combat',
    roleLabel: 'Laser Attacker',
    accentColor: '#f97316',
    secondaryColor: '#ef4444',
    hullFill: '#1c120d',
    silhouetteTag: 'Balanced angular gunship',
    sfxLabel: 'Tactical Laser Burst',
  },
  heavy_combat_drone: {
    id: 'heavy_combat_drone',
    name: 'Heavy Combat Drone',
    shortName: 'Hvy. Combat',
    roleLabel: 'Twin-Cannon Striker',
    accentColor: '#ef4444',
    secondaryColor: '#fb923c',
    hullFill: '#220f11',
    silhouetteTag: 'Broad winged heavy striker',
    sfxLabel: 'Twin Heavy Cannons',
  },
  defense_drone: {
    id: 'defense_drone',
    name: 'Defense Drone',
    shortName: 'Defense',
    roleLabel: 'Missile & Drone Interceptor',
    accentColor: '#38bdf8',
    secondaryColor: '#7dd3fc',
    hullFill: '#0b1929',
    silhouetteTag: 'Rounded shield-ring interceptor',
    sfxLabel: 'Point-Defense Pulse',
  },
  repair_drone: {
    id: 'repair_drone',
    name: 'Repair Drone',
    shortName: 'Repair',
    roleLabel: 'Hull Nano-Welder',
    accentColor: '#22c55e',
    secondaryColor: '#86efac',
    hullFill: '#0b1e14',
    silhouetteTag: 'Cylindrical welder pod',
    sfxLabel: 'Welding Harmonic Chime',
  },
  mender_drone: {
    id: 'mender_drone',
    name: 'Mender Drone',
    shortName: 'Mender',
    roleLabel: 'Crew Bio-Emitter',
    accentColor: '#4ade80',
    secondaryColor: '#a7f3d0',
    hullFill: '#0c2119',
    silhouetteTag: 'Medical cross bio-emitter',
    sfxLabel: 'Bio-Mender Chime',
  },
  ion_drone: {
    id: 'ion_drone',
    name: 'Ion Drone',
    shortName: 'Ion',
    roleLabel: 'Shield & System Disruptor',
    accentColor: '#a855f7',
    secondaryColor: '#e879f9',
    hullFill: '#1a0f26',
    silhouetteTag: 'Forked arc-coil hull',
    sfxLabel: 'Electric Arc Buzz',
  },
  scout_drone: {
    id: 'scout_drone',
    name: 'Scout Drone',
    shortName: 'Scout',
    roleLabel: 'Star-Chart Recon',
    accentColor: '#22d3ee',
    secondaryColor: '#67e8f9',
    hullFill: '#091b22',
    silhouetteTag: 'Sleek teardrop optical lens',
    sfxLabel: 'Gravimetric Sonar Ping',
  },
  hacking_drone: {
    id: 'hacking_drone',
    name: 'Hacking Drone',
    shortName: 'Hacking',
    roleLabel: 'Hex-Grid Intruder',
    accentColor: '#eab308',
    secondaryColor: '#fef08a',
    hullFill: '#1f1909',
    silhouetteTag: 'Radial antenna array',
    sfxLabel: 'Digital Cipher Chirp',
  },
  salvage_drone: {
    id: 'salvage_drone',
    name: 'Salvage Drone',
    shortName: 'Salvage',
    roleLabel: 'Wreck & Relic Harvester',
    accentColor: '#fb923c',
    secondaryColor: '#fdba74',
    hullFill: '#1f150c',
    silhouetteTag: 'Dual articulated grabber claws',
    sfxLabel: 'Grapple Servo Whirr',
  },
  mining_drone: {
    id: 'mining_drone',
    name: 'Mining Drone',
    shortName: 'Mining',
    roleLabel: 'Fuel & Ore Extractor',
    accentColor: '#d97706',
    secondaryColor: '#b45309',
    hullFill: '#1d140a',
    silhouetteTag: 'Tapered drill nose extractor',
    sfxLabel: 'Rotary Drill Whirr',
  },
  stealth_drone: {
    id: 'stealth_drone',
    name: 'Stealth Drone',
    shortName: 'Stealth',
    roleLabel: 'Covert Scanner',
    accentColor: '#94a3b8',
    secondaryColor: '#cbd5e1',
    hullFill: '#0d131c',
    silhouetteTag: 'Shimmering ghost chevron',
    sfxLabel: 'Phase Shimmer Pulse',
  },
};

export const DRONE_ASSET_ORDER: DroneAssetId[] = [
  'light_combat_drone',
  'combat_drone',
  'heavy_combat_drone',
  'defense_drone',
  'repair_drone',
  'mender_drone',
  'ion_drone',
  'scout_drone',
  'hacking_drone',
  'salvage_drone',
  'mining_drone',
  'stealth_drone',
];

export function isDroneAssetId(id: string): id is DroneAssetId {
  return id in DRONE_ASSET_REGISTRY;
}

export function getDroneAssetMeta(id: string): DroneAssetMeta {
  if (isDroneAssetId(id)) return DRONE_ASSET_REGISTRY[id];
  return DRONE_ASSET_REGISTRY.combat_drone;
}

export function getHalcyonDamageStateFromHull(
  hull: number,
  maxHull: number,
): HalcyonDamageState {
  const ratio = hull / Math.max(1, maxHull);
  if (ratio <= 0.32) return 'critical';
  if (ratio <= 0.68) return 'damaged';
  return 'intact';
}
