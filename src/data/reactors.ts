import {
  computeModularDesignStats,
  ModularShipDesign,
} from './modularShip';
import type {ShipId} from '../../game/types';

// ============================================================================
// REACTOR TYPES, POWER ALLOCATION & AUXILIARY POWER HARDWARE
// ============================================================================

export type ReactorTypeId =
  | 'standard_fusion'
  | 'overclocked_core'
  | 'military_grade'
  | 'antimatter_reactor'
  | 'salvaged_alien_core';

export type PowerSystemKey =
  | 'weapons'
  | 'drones'
  | 'shields'
  | 'engines'
  | 'sensors'
  | 'cloak'
  | 'medbay'
  | 'lab'
  | 'signal_spike'
  | 'cipher_buffer';

export const POWER_SYSTEM_ORDER: PowerSystemKey[] = [
  'weapons',
  'drones',
  'shields',
  'engines',
  'sensors',
  'cloak',
  'medbay',
  'lab',
  'signal_spike',
  'cipher_buffer',
];

export interface ReactorTypeDef {
  id: ReactorTypeId;
  name: string;
  shortName: string;
  bonusPower: number;
  nebulaBonusPower: number;
  price: number;
  shopTier: 'common' | 'military' | 'high_tier' | 'event_only';
  accentColor: string;
  summary: string;
  drawback: string;
  tooltip: string;
}

export const REACTOR_TYPES: Record<ReactorTypeId, ReactorTypeDef> = {
  standard_fusion: {
    id: 'standard_fusion',
    name: 'Standard Fusion',
    shortName: 'STD FUSION',
    bonusPower: 0,
    nebulaBonusPower: 0,
    price: 20,
    shopTier: 'common',
    accentColor: '#38bdf8',
    summary: '+0 Bonus Power · Rock-solid thermal stability with zero side effects.',
    drawback: 'None',
    tooltip:
      'Baseline commercial fusion bottle. Reliable output under sustained combat loads with no overheat or containment hazards.',
  },
  overclocked_core: {
    id: 'overclocked_core',
    name: 'Overclocked Core',
    shortName: 'OVERCLOCKED',
    bonusPower: 2,
    nebulaBonusPower: 0,
    price: 46,
    shopTier: 'common',
    accentColor: '#f97316',
    summary: '+2 Bonus Power · High output at thin thermal margins.',
    drawback:
      '20% overheat risk each combat turn at 100% power load (disables 1 random system for 1t; Engineer >= 3 halves risk to 10%).',
    tooltip:
      'Bypassed plasma governors squeeze +2 extra Power Units out of standard containment coils. Keep 1 reserve power free or assign a skilled Engineer to Engines to curb overheat spikes.',
  },
  military_grade: {
    id: 'military_grade',
    name: 'Military Grade',
    shortName: 'MIL-GRADE',
    bonusPower: 1,
    nebulaBonusPower: 0,
    price: 54,
    shopTier: 'military',
    accentColor: '#22d3ee',
    summary:
      '+1 Bonus Power · Hardened buses cut enemy Ion & EWAR disable duration by 50%.',
    drawback: 'Expensive military surplus hardware.',
    tooltip:
      'Shielded naval power conduits resist electronic warfare and ion cascades, halving incoming system lockout durations.',
  },
  antimatter_reactor: {
    id: 'antimatter_reactor',
    name: 'Antimatter Reactor',
    shortName: 'ANTIMATTER',
    bonusPower: 4,
    nebulaBonusPower: 0,
    price: 92,
    shopTier: 'high_tier',
    accentColor: '#f43f5e',
    summary: '+4 Bonus Power · Massive capital-grade output for heavy arsenals.',
    drawback:
      'CRITICAL: Below 15% Hull, risks magnetic containment breach each combat turn or jump (-4 Hull & +10 Stress)!',
    tooltip:
      'Rare positron-bottle core found only at high-tier stations. Powers heavy beams, drones, and shields effortlessly—never let hull integrity drop into the red!',
  },
  salvaged_alien_core: {
    id: 'salvaged_alien_core',
    name: 'Salvaged Alien Core',
    shortName: 'ALIEN CORE',
    bonusPower: 2,
    nebulaBonusPower: 2,
    price: 0,
    shopTier: 'event_only',
    accentColor: '#c084fc',
    summary:
      '+2 Base Power PLUS +2 Extra Power inside Ion Nebulae & Phase Anomalies!',
    drawback:
      'Event-only precursor relic; occasional eerie harmonic whispers (+2 micro-stress or brief sensor flicker).',
    tooltip:
      'Recovered only from deep anomalies and precursor derelicts. Feeds off ambient subspace distortion inside Nebulae and Anomalies for +4 total bonus Power!',
  },
};

export const REACTOR_TYPE_LIST: ReactorTypeDef[] = [
  REACTOR_TYPES.standard_fusion,
  REACTOR_TYPES.overclocked_core,
  REACTOR_TYPES.military_grade,
  REACTOR_TYPES.antimatter_reactor,
  REACTOR_TYPES.salvaged_alien_core,
];

export const SHIP_BASE_REACTOR_OUTPUT: Record<Exclude<ShipId, 'tessera'>, number> = {
  wraith: 6,
  vanguard: 7,
  specter: 7,
  nightshade: 7,
  bulwark: 8,
  halcyon: 8,
  lancer: 9,
  shardwing: 9,
};

export function getShipBaseReactorOutput(
  shipId: ShipId,
  modularDesign?: ModularShipDesign | null,
): number {
  if (shipId === 'tessera') {
    if (modularDesign) {
      return computeModularDesignStats(modularDesign).powerOutput;
    }
    return 10;
  }
  return SHIP_BASE_REACTOR_OUTPUT[shipId] ?? 7;
}

export const MAX_REACTOR_LEVEL = 8;

export function getReactorUpgradeCost(currentLevel: number): number {
  return 20 + currentLevel * 12;
}

export const POWER_HARDWARE_DEFS = {
  batteries: {
    id: 'batteries' as const,
    name: 'Reserve Batteries',
    shortName: 'BATTERIES',
    price: 34,
    bonusPower: 2,
    durationTurns: 3,
    summary:
      'Activatable in combat (or emergency) for +2 Bonus Power for 3 turns. Automatically recharges between fights!',
  },
  relays: {
    id: 'relays' as const,
    name: 'Power Relays',
    shortName: 'PWR RELAYS',
    price: 42,
    summary:
      'Reallocate reactor power freely during tactical combat WITHOUT spending your combat turn action!',
  },
};

export interface PowerSystemMeta {
  key: PowerSystemKey;
  label: string;
  short: string;
  color: string;
  tooltip: string;
}

export const POWER_SYSTEM_META: Record<PowerSystemKey, PowerSystemMeta> = {
  weapons: {
    key: 'weapons',
    label: 'Weapons',
    short: 'WPN',
    color: '#f97316',
    tooltip:
      'Powers mounted weapon hardpoints and hardpoint-mounted drones. Unpowered weapons cannot fire or intercept! Toggle individual weapons ON/OFF directly.',
  },
  drones: {
    key: 'drones',
    label: 'Drone Bays',
    short: 'DRN',
    color: '#14b8a6',
    tooltip:
      'Powers active drones launched from dedicated Drone Bays. Launching a drone draws its powerCost from Reactor Power; recalling or losing a drone returns that power.',
  },
  shields: {
    key: 'shields',
    label: 'Shields',
    short: 'SHD',
    color: '#38bdf8',
    tooltip:
      '1 Power per active Deflector Shield layer. Dropping power below max shields takes unpowered shield layers offline immediately.',
  },
  engines: {
    key: 'engines',
    label: 'Engines',
    short: 'ENG',
    color: '#fbbf24',
    tooltip:
      'Powers evasion thrusters and combat retreat drive. At 0 Power: 0% Evasion and Retreat is locked! Upgrading Engines also reduces Bulwark heavy hull strain by 5% per level (25% -> min 10%).',
  },
  sensors: {
    key: 'sensors',
    label: 'Sensors',
    short: 'SNS',
    color: '#22d3ee',
    tooltip:
      'Caps effective Sensor level (Exit Signal range & combat enemy scanning). At 0 Power: blind to Exit Signal & enemy weapon scans.',
  },
  cloak: {
    key: 'cloak',
    label: 'Cloak',
    short: 'CLK',
    color: '#a78bfa',
    tooltip:
      'Requires 2 Power allocated to activate or maintain Phase Cloak in combat. Diverting power to Cloak forces tough reactor trade-offs!',
  },
  medbay: {
    key: 'medbay',
    label: 'Medbay',
    short: 'MED',
    color: '#10b981',
    tooltip:
      'Needs 1 Power to run passive between-jump crew healing and Medbay recovery bonuses. Idle when unpowered.',
  },
  lab: {
    key: 'lab',
    label: 'Astrolab',
    short: 'LAB',
    color: '#34d399',
    tooltip:
      'Needs >= 1 Power to generate Lab Research Data on arrivals/readings and apply Astrolab charting score bonuses. Idle when unpowered.',
  },
  signal_spike: {
    key: 'signal_spike',
    label: 'Signal Spike',
    short: 'SPK',
    color: '#fbbf24',
    tooltip:
      'Uses 1 Reactor Power while hacking Relic Sites to boost Breach Daemon Attack Power (+5/+10/+15 by tier). Freely shift power outside combat!',
  },
  cipher_buffer: {
    key: 'cipher_buffer',
    label: 'Cipher Buffer',
    short: 'BUF',
    color: '#c084fc',
    tooltip:
      'Uses 1 Reactor Power while hacking Relic Sites to boost Breach Daemon Integrity (+10/+20/+30 by tier). Freely shift power outside combat!',
  },
};

export interface ReactorState {
  type: ReactorTypeId;
  level: number; // 0..8 (+1 power each)
  hasBatteries: boolean;
  hasPowerRelays: boolean;
  batteryActiveTurns: number; // > 0 when Reserve Batteries active
  batteryUsedThisCombat: boolean;
}

export type PowerAllocation = Record<PowerSystemKey, number>;

export function shipHasCloakSystem(
  shipId: ShipId,
  modularDesign?: ModularShipDesign | null,
): boolean {
  if (shipId === 'wraith' || shipId === 'nightshade') return true;
  if (shipId === 'tessera' && modularDesign?.specialization === 'tempest') {
    return true;
  }
  return false;
}

export function createInitialReactorState(): ReactorState {
  return {
    type: 'standard_fusion',
    level: 0,
    hasBatteries: false,
    hasPowerRelays: false,
    batteryActiveTurns: 0,
    batteryUsedThisCombat: false,
  };
}
