import {createRng} from '../../game/prng';
import type {ContactArchetype, ShipId} from '../../game/types';
import type {ModularShipDesign} from './modularShip';

// ============================================================================
// WEAPON HARDPOINTS, 20+ WEAPONS & DRONES, MK I-III UPGRADES, MODS & ENEMIES
// ============================================================================

export type HardpointSize = 'light' | 'medium' | 'heavy' | 'bomb';

export type WeaponCategory =
  | 'laser'
  | 'beam'
  | 'missile'
  | 'kinetic'
  | 'ion'
  | 'drone'
  | 'exotic';

export type WeaponAmmoType =
  | 'none'
  | 'missiles'
  | 'torpedoes'
  | 'void_bombs'
  | 'cannon'
  | 'drone_parts';

export type WeaponModId =
  | 'targeting_computer'
  | 'capacitor'
  | 'armor_piercing'
  | 'efficient_coils';

export type WeaponRarity = 'starter' | 'common' | 'uncommon' | 'rare' | 'exotic';

export type DroneRole =
  | 'combat'
  | 'defense'
  | 'repair'
  | 'mender'
  | 'ion'
  | 'scout'
  | 'hacking'
  | 'salvage'
  | 'mining'
  | 'stealth';

export type WeaponSpecialEffect =
  | 'none'
  | 'burn_35'
  | 'beam_sweep_2'
  | 'beam_sweep_3'
  | 'ignore_shields'
  | 'swarm_pd_resist'
  | 'heavy_torpedo'
  | 'void_bomb_aoe'
  | 'rapid_missile'
  | 'hull_breach'
  | 'flak_intercept'
  | 'system_knockout_2t'
  | 'point_defense'
  | 'ion_1_2t'
  | 'ion_heavy_3t'
  | 'scrambler_2t'
  | 'combat_drone'
  | 'light_combat_drone'
  | 'heavy_combat_drone'
  | 'defense_drone'
  | 'repair_drone'
  | 'mender_drone'
  | 'ion_drone'
  | 'scout_drone'
  | 'hacking_drone'
  | 'salvage_drone'
  | 'mining_drone'
  | 'stealth_drone'
  | 'graviton_lock'
  | 'wormhole_rift'
  | 'phase_bypass';

export interface WeaponDef {
  id: string;
  name: string;
  shortName: string;
  category: WeaponCategory;
  size: HardpointSize;
  powerCost: number;
  minDmg: number;
  maxDmg: number;
  shots: number;
  chargeTurns: number; // 1 = fires every turn; 2 = fires every 2nd turn; 3 = every 3rd turn
  accuracy: number; // base hit %
  ammoType: WeaponAmmoType;
  ammoCost: number;
  shieldPierce: number; // 0 = blocked by shields; 1/2 = pierces N layers; 99 = ignores all shields
  blockedByShields?: boolean; // Cutting Beam: 0 dmg if enemy shields > 0
  beamPierceMaxShields?: number; // Lance Beam: penetrates up to 1 shield, blocked by 2+
  ionDamage: number; // strips enemy shields
  systemDamage: number; // turns targeted system is disabled
  shieldDisableTurns?: number; // Void Bomb: disables enemy shields for N turns
  sweepSystems?: number; // beam hits N systems
  isAoe?: boolean; // Hits ALL surviving enemy ships simultaneously
  oneUsePerCombat?: boolean; // Limited to 1 launch per encounter
  specialEffect: WeaponSpecialEffect;
  specialLabel: string;
  isPassiveDefense?: boolean;
  isDrone?: boolean;
  droneRole?: DroneRole;
  droneHull?: number;
  droneAccentColor?: string;
  droneActionDescription?: string;
  price: number;
  rarity: WeaponRarity;
  description: string;
}

export const HARDPOINT_SIZE_RANK: Record<HardpointSize, number> = {
  light: 1,
  medium: 2,
  heavy: 3,
  bomb: 99,
};

export const HARDPOINT_SIZE_META: Record<
  HardpointSize,
  {label: string; short: string; color: string; upgradeCost: number | null}
> = {
  light: {label: 'Light', short: 'L', color: '#38bdf8', upgradeCost: 26},
  medium: {label: 'Medium', short: 'M', color: '#f59e0b', upgradeCost: 38},
  heavy: {label: 'Heavy', short: 'H', color: '#f43f5e', upgradeCost: null},
  bomb: {label: 'Bomb Bay', short: 'BOMB', color: '#e879f9', upgradeCost: null},
};

export function canFitWeaponInHardpoint(
  weaponSize: HardpointSize,
  hardpointSize: HardpointSize,
): boolean {
  if (weaponSize === 'bomb' || hardpointSize === 'bomb') {
    return weaponSize === 'bomb' && hardpointSize === 'bomb';
  }
  return HARDPOINT_SIZE_RANK[weaponSize] <= HARDPOINT_SIZE_RANK[hardpointSize];
}

export const CATEGORY_COLOR_META: Record<
  WeaponCategory,
  {label: string; color: string}
> = {
  laser: {label: 'LASER', color: '#38bdf8'},
  beam: {label: 'BEAM', color: '#22d3ee'},
  missile: {label: 'MISSILE', color: '#f97316'},
  kinetic: {label: 'KINETIC', color: '#fbbf24'},
  ion: {label: 'ION / EWAR', color: '#34d399'},
  drone: {label: 'DRONE', color: '#a78bfa'},
  exotic: {label: 'EXOTIC', color: '#f472b6'},
};

export const WEAPONS_CATALOG: Record<string, WeaponDef> = {
  // ==========================================================================
  // 1. LASERS (No Ammo)
  // ==========================================================================
  pulse_laser: {
    id: 'pulse_laser',
    name: 'Pulse Laser',
    shortName: 'Pulse Laser',
    category: 'laser',
    size: 'light',
    powerCost: 1,
    minDmg: 3,
    maxDmg: 4,
    shots: 1,
    chargeTurns: 1,
    accuracy: 90,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'none',
    specialLabel: 'Fast 1t · No Ammo',
    price: 22,
    rarity: 'common',
    description:
      'Reliable low-draw optical emitter dealing 3–4 dmg every turn with zero ammo cost.',
  },
  burst_laser: {
    id: 'burst_laser',
    name: 'Burst Laser',
    shortName: 'Burst Laser',
    category: 'laser',
    size: 'medium',
    powerCost: 2,
    minDmg: 2,
    maxDmg: 3,
    shots: 3,
    chargeTurns: 1,
    accuracy: 85,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'none',
    specialLabel: '3× Bolts · Shield Stripper',
    price: 40,
    rarity: 'common',
    description:
      'Fires 3 synchronized bolts (2–3 dmg each) every turn—excels at peeling enemy shields before heavier beams fire.',
  },
  heavy_laser: {
    id: 'heavy_laser',
    name: 'Heavy Laser',
    shortName: 'Heavy Laser',
    category: 'laser',
    size: 'heavy',
    powerCost: 3,
    minDmg: 8,
    maxDmg: 10,
    shots: 1,
    chargeTurns: 1,
    accuracy: 84,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 1,
    specialEffect: 'burn_35',
    specialLabel: '35% On-Fire (2 dmg/t, 2t)',
    price: 58,
    rarity: 'uncommon',
    description:
      'High-intensity 8–10 dmg plasma bolt with 35% chance to ignite an On-Fire burn (2 dmg/turn for 2 turns).',
  },

  // ==========================================================================
  // 2. BEAMS (No Ammo, Sweep Multiple Systems, Blocked by Shields)
  // ==========================================================================
  cutting_beam: {
    id: 'cutting_beam',
    name: 'Cutting Beam',
    shortName: 'Cutting Beam',
    category: 'beam',
    size: 'medium',
    powerCost: 2,
    minDmg: 5,
    maxDmg: 6,
    shots: 1,
    chargeTurns: 1,
    accuracy: 98,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    blockedByShields: true,
    ionDamage: 0,
    systemDamage: 1,
    sweepSystems: 2,
    specialEffect: 'beam_sweep_2',
    specialLabel: 'Sweeps 2 Systems · Needs 0 Shd',
    price: 44,
    rarity: 'common',
    description:
      'Surgical thermal beam sweeping across 2 enemy systems (5–6 hull dmg + disrupts 2 systems) when enemy shields are at 0. Completely blocked by active shields.',
  },
  lance_beam: {
    id: 'lance_beam',
    name: 'Lance Beam',
    shortName: 'Lance Beam',
    category: 'beam',
    size: 'heavy',
    powerCost: 4,
    minDmg: 11,
    maxDmg: 13,
    shots: 1,
    chargeTurns: 2,
    accuracy: 98,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 1,
    beamPierceMaxShields: 1,
    ionDamage: 0,
    systemDamage: 1,
    sweepSystems: 3,
    specialEffect: 'beam_sweep_3',
    specialLabel: 'Sweeps ALL 3 Systems · Pierces <=1 Shd',
    price: 74,
    rarity: 'rare',
    description:
      'Devastating capital beam slicing all 3 enemy systems for 11–13 dmg (2t charge). Slices through 0–1 shield layer, but blocked by 2+ shields.',
  },

  // ==========================================================================
  // 3. MISSILES & TORPEDOES (Ammo: Missiles / Torpedoes)
  // ==========================================================================
  light_missile_pod: {
    id: 'light_missile_pod',
    name: 'Light Missile Pod',
    shortName: 'Lt. Missile',
    category: 'missile',
    size: 'light',
    powerCost: 1,
    minDmg: 4,
    maxDmg: 5,
    shots: 1,
    chargeTurns: 1,
    accuracy: 86,
    ammoType: 'missiles',
    ammoCost: 1,
    shieldPierce: 99,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'ignore_shields',
    specialLabel: 'Ignores Shields · 1 MSL',
    price: 28,
    rarity: 'common',
    description:
      'Compact warhead tube delivering 4–5 shield-ignoring hull dmg (1 Missile per volley).',
  },
  swarm_missiles: {
    id: 'swarm_missiles',
    name: 'Swarm Missiles',
    shortName: 'Swarm MSL',
    category: 'missile',
    size: 'medium',
    powerCost: 2,
    minDmg: 2,
    maxDmg: 3,
    shots: 3,
    chargeTurns: 1,
    accuracy: 84,
    ammoType: 'missiles',
    ammoCost: 1,
    shieldPierce: 99,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'swarm_pd_resist',
    specialLabel: '3× Micro-MSL · Resists PD',
    price: 46,
    rarity: 'uncommon',
    description:
      'Launches 3 micro-missiles (2–3 dmg each) for just 1 Missile ammo. Ignores shields and overwhelms enemy Point Defense & Defense Drones!',
  },
  heavy_torpedo_launcher: {
    id: 'heavy_torpedo_launcher',
    name: 'Heavy Torpedo Launcher',
    shortName: 'Heavy Torp',
    category: 'missile',
    size: 'medium',
    powerCost: 1,
    minDmg: 9,
    maxDmg: 11,
    shots: 1,
    chargeTurns: 2,
    accuracy: 86,
    ammoType: 'torpedoes',
    ammoCost: 1,
    shieldPierce: 99,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'heavy_torpedo',
    specialLabel: 'Ignores Shields · 2t Reload · 1 TORP (PD Vulnerable)',
    price: 52,
    rarity: 'uncommon',
    description:
      'Recessed ambush torpedo tube dealing 9–11 shield-ignoring hull damage (2-turn reload, 1 Torpedo). Triggers +50% Decloak Strike from Cloak, but vulnerable to enemy Point Defense & Defense Drones.',
  },
  void_bomb_launcher: {
    id: 'void_bomb_launcher',
    name: 'Void Bomb Launcher',
    shortName: 'Void Bomb',
    category: 'exotic',
    size: 'bomb',
    powerCost: 1,
    minDmg: 10,
    maxDmg: 12,
    shots: 1,
    chargeTurns: 1,
    accuracy: 96,
    ammoType: 'void_bombs',
    ammoCost: 1,
    shieldPierce: 99,
    ionDamage: 99,
    systemDamage: 0,
    shieldDisableTurns: 2,
    isAoe: true,
    oneUsePerCombat: true,
    specialEffect: 'void_bomb_aoe',
    specialLabel: '[AOE — HITS ALL ENEMIES] 10–12 dmg + Strips/Locks Shields 2t · 1/Combat',
    price: 96,
    rarity: 'exotic',
    description:
      'Special Bomb Bay ordnance that detonates a gravimetric void pulse across ALL surviving enemy ships (10–12 dmg each), collapsing and disabling enemy shields for 2 turns! 1 use per encounter; can fire from Cloak for +50% Decloak Strike.',
  },
  rapid_missile_launcher: {
    id: 'rapid_missile_launcher',
    name: 'Rapid Missile Launcher',
    shortName: 'Rapid MSL',
    category: 'missile',
    size: 'medium',
    powerCost: 1,
    minDmg: 4,
    maxDmg: 5,
    shots: 1,
    chargeTurns: 1,
    accuracy: 88,
    ammoType: 'missiles',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'rapid_missile',
    specialLabel: 'Fast 1t · 1 MSL · Reduced by Heavy Shields',
    price: 34,
    rarity: 'common',
    description:
      'High-cadence destroyer micro-pod firing 4–5 dmg every turn (1 Missile). Cheap 1-Power draw, but light warheads lose punch against heavily shielded foes unless shields are stripped or upgraded.',
  },
  breach_torpedo: {
    id: 'breach_torpedo',
    name: 'Breach Torpedo',
    shortName: 'Breach Torp',
    category: 'missile',
    size: 'heavy',
    powerCost: 3,
    minDmg: 12,
    maxDmg: 14,
    shots: 1,
    chargeTurns: 2,
    accuracy: 82,
    ammoType: 'torpedoes',
    ammoCost: 1,
    shieldPierce: 99,
    ionDamage: 0,
    systemDamage: 1,
    specialEffect: 'hull_breach',
    specialLabel: 'Hull Breach (-2/t, -15% Evd) · 1 TORP',
    price: 64,
    rarity: 'rare',
    description:
      'Massive 12–14 shield-ignoring warhead (2t charge, 1 Torpedo) that tears a Hull Breach: target bleeds 2 hull/turn & loses 15% evasion for 3 turns.',
  },

  // ==========================================================================
  // 4. KINETIC
  // ==========================================================================
  flak_cannon: {
    id: 'flak_cannon',
    name: 'Flak Cannon',
    shortName: 'Flak Cannon',
    category: 'kinetic',
    size: 'medium',
    powerCost: 2,
    minDmg: 2,
    maxDmg: 2,
    shots: 4,
    chargeTurns: 1,
    accuracy: 80,
    ammoType: 'cannon',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'flak_intercept',
    specialLabel: '4× Shrapnel + Intercepts 1 MSL/t',
    price: 44,
    rarity: 'common',
    description:
      'Blasts 4 shrapnel bursts (2 dmg each, 1 Cannon Ammo) that shred shields AND passively intercepts 1 incoming enemy missile each turn while powered!',
  },
  mass_driver: {
    id: 'mass_driver',
    name: 'Mass Driver',
    shortName: 'Mass Driver',
    category: 'kinetic',
    size: 'heavy',
    powerCost: 3,
    minDmg: 10,
    maxDmg: 12,
    shots: 1,
    chargeTurns: 2,
    accuracy: 86,
    ammoType: 'cannon',
    ammoCost: 1,
    shieldPierce: 1,
    ionDamage: 0,
    systemDamage: 2,
    specialEffect: 'system_knockout_2t',
    specialLabel: '2t Charge · Knocks Out Sys 2t',
    price: 60,
    rarity: 'uncommon',
    description:
      'Heavy electromagnetic slug (10–12 dmg, pierces 1 shield, 2t charge, 1 Cannon Ammo) that knocks out the targeted enemy system for 2 turns.',
  },
  point_defense_turret: {
    id: 'point_defense_turret',
    name: 'Point Defense Turret',
    shortName: 'PD Turret',
    category: 'kinetic',
    size: 'light',
    powerCost: 1,
    minDmg: 0,
    maxDmg: 0,
    shots: 0,
    chargeTurns: 1,
    accuracy: 90,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'point_defense',
    specialLabel: 'Passive: Shoots Down 1–2 MSL / Drones',
    isPassiveDefense: true,
    price: 30,
    rarity: 'common',
    description:
      'Automated defensive gimbal. Does not attack offensively; while powered, shoots down up to 1–2 incoming enemy missiles/torpedoes or weakens enemy drones every turn!',
  },

  // ==========================================================================
  // 5. ION & EWAR
  // ==========================================================================
  ion_blaster: {
    id: 'ion_blaster',
    name: 'Ion Blaster',
    shortName: 'Ion Blaster',
    category: 'ion',
    size: 'light',
    powerCost: 1,
    minDmg: 0,
    maxDmg: 0,
    shots: 1,
    chargeTurns: 1,
    accuracy: 90,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 1,
    systemDamage: 2,
    specialEffect: 'ion_1_2t',
    specialLabel: '-1 Shd & Disables Sys 1–2t',
    price: 28,
    rarity: 'common',
    description:
      'Fast low-power ion emitter draining 1 enemy shield and locking the targeted system for 1–2 turns (reduced vs Organic).',
  },
  heavy_ion_cannon: {
    id: 'heavy_ion_cannon',
    name: 'Heavy Ion Cannon',
    shortName: 'Heavy Ion',
    category: 'ion',
    size: 'heavy',
    powerCost: 3,
    minDmg: 0,
    maxDmg: 0,
    shots: 1,
    chargeTurns: 2,
    accuracy: 88,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 3,
    systemDamage: 3,
    specialEffect: 'ion_heavy_3t',
    specialLabel: '-2..3 Shd & Locks Sys 3t',
    price: 58,
    rarity: 'rare',
    description:
      'Massive arc projector (2t charge) stripping 2–3 enemy shields and disabling the targeted system for 3 full turns (reduced vs Organic).',
  },
  scrambler: {
    id: 'scrambler',
    name: 'Scrambler',
    shortName: 'Scrambler',
    category: 'ion',
    size: 'medium',
    powerCost: 2,
    minDmg: 0,
    maxDmg: 0,
    shots: 1,
    chargeTurns: 1,
    accuracy: 92,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 1,
    systemDamage: 0,
    specialEffect: 'scrambler_2t',
    specialLabel: '-35% Enemy Acc & Locks Specials 2t',
    price: 44,
    rarity: 'uncommon',
    description:
      'Electronic disruptor beam lowering enemy accuracy by 35% and locking out enemy heavy/special attacks for 2 turns.',
  },

  // ==========================================================================
  // 6. UNIFIED DRONES CATALOG (12 TYPES — MK I / II / III, SHARED DRONE PARTS)
  // ==========================================================================
  light_combat_drone: {
    id: 'light_combat_drone',
    name: 'Light Combat Drone',
    shortName: 'Lt. Combat Drn',
    category: 'drone',
    size: 'light',
    powerCost: 1,
    minDmg: 2,
    maxDmg: 3,
    shots: 1,
    chargeTurns: 1,
    accuracy: 88,
    ammoType: 'drone_parts',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'light_combat_drone',
    specialLabel: '1 PWR · Hull 9 · Auto 2–3 dmg/t',
    isDrone: true,
    droneRole: 'combat',
    droneHull: 9,
    droneAccentColor: '#fb923c',
    droneActionDescription:
      'Fast, inexpensive 1-Power striker firing a rapid 2–3 dmg pulse bolt every combat turn.',
    price: 30,
    rarity: 'common',
    description:
      'Cheap fast-fire light attack drone (Hull 9, 1 PWR). Launches for 1 Drone Part and peppers enemy shields and hull every turn.',
  },
  combat_drone: {
    id: 'combat_drone',
    name: 'Combat Drone',
    shortName: 'Combat Drone',
    category: 'drone',
    size: 'medium',
    powerCost: 2,
    minDmg: 3,
    maxDmg: 4,
    shots: 1,
    chargeTurns: 1,
    accuracy: 86,
    ammoType: 'drone_parts',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'combat_drone',
    specialLabel: '2 PWR · Hull 14 · Auto 3–4 dmg/t',
    isDrone: true,
    droneRole: 'combat',
    droneHull: 14,
    droneAccentColor: '#f97316',
    droneActionDescription:
      'Balanced orbital gunship firing a reliable 3–4 dmg laser bolt every combat turn.',
    price: 46,
    rarity: 'uncommon',
    description:
      'Deploy for 1 Drone Part in combat (Hull 14, 2 PWR); autonomously orbits and fires a 3–4 laser bolt every single turn while powered!',
  },
  heavy_combat_drone: {
    id: 'heavy_combat_drone',
    name: 'Heavy Combat Drone',
    shortName: 'Hvy Combat Drn',
    category: 'drone',
    size: 'heavy',
    powerCost: 3,
    minDmg: 3,
    maxDmg: 5,
    shots: 2,
    chargeTurns: 2,
    accuracy: 84,
    ammoType: 'drone_parts',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'heavy_combat_drone',
    specialLabel: '3 PWR · Hull 22 · 2t Charge · 2× 3–5 dmg',
    isDrone: true,
    droneRole: 'combat',
    droneHull: 22,
    droneAccentColor: '#ef4444',
    droneActionDescription:
      'Armored twin-cannon striker (2-turn charge) unleashing 2× 3–5 dmg plasma salvos with heavy 22 Hull.',
    price: 72,
    rarity: 'rare',
    description:
      'Expensive heavy twin-cannon combat drone (Hull 22, 3 PWR, 2t charge) that fires twin salvos alongside weapons while resisting flak fire.',
  },
  defense_drone: {
    id: 'defense_drone',
    name: 'Defense Drone',
    shortName: 'Defense Drone',
    category: 'drone',
    size: 'medium',
    powerCost: 2,
    minDmg: 0,
    maxDmg: 0,
    shots: 0,
    chargeTurns: 1,
    accuracy: 70,
    ammoType: 'drone_parts',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'defense_drone',
    specialLabel: '2 PWR · Hull 14 · 70% Intercept MSL/Drn',
    isPassiveDefense: true,
    isDrone: true,
    droneRole: 'defense',
    droneHull: 14,
    droneAccentColor: '#38bdf8',
    droneActionDescription:
      'Intercepts incoming missiles, torpedoes, heavy kinetics & enemy drones automatically (70%+).',
    price: 48,
    rarity: 'uncommon',
    description:
      'Deploy for 1 Drone Part in combat (Hull 14, 2 PWR); automatically intercepts incoming missiles, torpedoes, heavy kinetics & enemy drones while powered!',
  },
  repair_drone: {
    id: 'repair_drone',
    name: 'Repair Drone',
    shortName: 'Repair Drone',
    category: 'drone',
    size: 'light',
    powerCost: 1,
    minDmg: 0,
    maxDmg: 0,
    shots: 0,
    chargeTurns: 1,
    accuracy: 100,
    ammoType: 'drone_parts',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'repair_drone',
    specialLabel: '1 PWR · Hull 12 · +2–4 Hull/Jump',
    isPassiveDefense: true,
    isDrone: true,
    droneRole: 'repair',
    droneHull: 12,
    droneAccentColor: '#22c55e',
    droneActionDescription:
      'Repairs +2/+3/+4 Hull (Mk I/II/III) outside combat after each jump (1 Drone Part per 3 repairs).',
    price: 38,
    rarity: 'uncommon',
    description:
      'Hull-crawling nano-welder (Hull 12). Outside combat, passively repairs +2–4 Hull after every wormhole jump (consumes 1 Drone Part every 3 repairs).',
  },
  mender_drone: {
    id: 'mender_drone',
    name: 'Mender Drone',
    shortName: 'Mender Drone',
    category: 'drone',
    size: 'light',
    powerCost: 1,
    minDmg: 0,
    maxDmg: 0,
    shots: 0,
    chargeTurns: 1,
    accuracy: 100,
    ammoType: 'drone_parts',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'mender_drone',
    specialLabel: '1 PWR · Hull 11 · Heals Crew +8–14 HP/Jump',
    isPassiveDefense: true,
    isDrone: true,
    droneRole: 'mender',
    droneHull: 11,
    droneAccentColor: '#4ade80',
    droneActionDescription:
      'Bio-emitter healing injured crew +8/+11/+14 HP (Mk I/II/III) after jumps (1 Part per 3 cycles).',
    price: 36,
    rarity: 'uncommon',
    description:
      'Medical bio-emitter drone (Hull 11) that gently mends injured crew (+8–14 HP) outside combat after every wormhole jump.',
  },
  ion_drone: {
    id: 'ion_drone',
    name: 'Ion Drone',
    shortName: 'Ion Drone',
    category: 'drone',
    size: 'medium',
    powerCost: 2,
    minDmg: 0,
    maxDmg: 0,
    shots: 1,
    chargeTurns: 1,
    accuracy: 88,
    ammoType: 'drone_parts',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 1,
    systemDamage: 1,
    specialEffect: 'ion_drone',
    specialLabel: '2 PWR · Hull 14 · Auto -1..2 Shd & Lock Sys',
    isDrone: true,
    droneRole: 'ion',
    droneHull: 14,
    droneAccentColor: '#a855f7',
    droneActionDescription:
      'Drains 1–2 enemy shields & disrupts targeted enemy systems every combat turn.',
    price: 50,
    rarity: 'uncommon',
    description:
      'Deploy for 1 Drone Part in combat (Hull 14, 2 PWR); fires forked ion arcs every turn draining 1–2 enemy shields and disrupting subsystems.',
  },
  scout_drone: {
    id: 'scout_drone',
    name: 'Scout Drone',
    shortName: 'Scout Drone',
    category: 'drone',
    size: 'light',
    powerCost: 1,
    minDmg: 0,
    maxDmg: 0,
    shots: 0,
    chargeTurns: 1,
    accuracy: 95,
    ammoType: 'drone_parts',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'scout_drone',
    specialLabel: '1 PWR · Hull 8 · Recon Adjacent Node (Returns 1j)',
    isPassiveDefense: true,
    isDrone: true,
    droneRole: 'scout',
    droneHull: 8,
    droneAccentColor: '#22d3ee',
    droneActionDescription:
      'Launch into an adjacent wormhole on the Star Chart to scan system, Exit Signal & hidden sites; returns after 1 jump if safe.',
    price: 34,
    rarity: 'common',
    description:
      'Star-chart recon drone (Hull 8). Scans adjacent system, wormhole stability, hidden Relic Sites & Exit Signal before jumping—lost if wormhole is collapsing or hostiles ambush it, otherwise returns after 1 jump!',
  },
  hacking_drone: {
    id: 'hacking_drone',
    name: 'Hacking Drone',
    shortName: 'Hacking Drone',
    category: 'drone',
    size: 'light',
    powerCost: 1,
    minDmg: 0,
    maxDmg: 0,
    shots: 0,
    chargeTurns: 1,
    accuracy: 100,
    ammoType: 'drone_parts',
    ammoCost: 1,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'hacking_drone',
    specialLabel: '1 PWR · Hull 10 · +1 Auto-Reveal/Turn in Hacks',
    isPassiveDefense: true,
    isDrone: true,
    droneRole: 'hacking',
    droneHull: 10,
    droneAccentColor: '#eab308',
    droneActionDescription:
      'Deploy inside Hex-Grid Hacking (-1 Drone Part) to auto-reveal +1 extra adjacent node every turn!',
    price: 42,
    rarity: 'uncommon',
    description:
      'Intrusion relay drone (Hull 10). Deploy for 1 Drone Part inside any Relic Site hack to automatically reveal +1 extra adjacent hex node per turn!',
  },
  salvage_drone: {
    id: 'salvage_drone',
    name: 'Salvage Drone',
    shortName: 'Salvage Drone',
    category: 'drone',
    size: 'light',
    powerCost: 1,
    minDmg: 0,
    maxDmg: 0,
    shots: 0,
    chargeTurns: 1,
    accuracy: 100,
    ammoType: 'drone_parts',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'salvage_drone',
    specialLabel: '1 PWR · Hull 12 · Extra Wreck Loot & +1 Relic Reward',
    isPassiveDefense: true,
    isDrone: true,
    droneRole: 'salvage',
    droneHull: 12,
    droneAccentColor: '#fb923c',
    droneActionDescription:
      'Recovers extra scrap/parts from derelicts & wrecks AND grants +1 bonus loot reward per Relic Site container!',
    price: 40,
    rarity: 'uncommon',
    description:
      'Dual-claw recovery drone (Hull 12). Automatically extracts bonus scrap from derelicts/wrecks and grants +1 extra reward drop on cracked Relic Site containers!',
  },
  mining_drone: {
    id: 'mining_drone',
    name: 'Mining Drone',
    shortName: 'Mining Drone',
    category: 'drone',
    size: 'light',
    powerCost: 1,
    minDmg: 0,
    maxDmg: 0,
    shots: 0,
    chargeTurns: 1,
    accuracy: 100,
    ammoType: 'drone_parts',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'mining_drone',
    specialLabel: '1 PWR · Hull 13 · Bonus Fuel & Scrap on Arrivals',
    isPassiveDefense: true,
    isDrone: true,
    droneRole: 'mining',
    droneHull: 13,
    droneAccentColor: '#d97706',
    droneActionDescription:
      'Harvests bonus Fuel & Scrap from star, anomaly, planet & derelict systems upon first visit.',
    price: 38,
    rarity: 'common',
    description:
      'Tapered rotary-drill drone (Hull 13). Automatically harvests bonus Fuel and Scrap alloy from stars, anomalies, planets, and wrecks.',
  },
  stealth_drone: {
    id: 'stealth_drone',
    name: 'Stealth Drone',
    shortName: 'Stealth Drone',
    category: 'drone',
    size: 'medium',
    powerCost: 2,
    minDmg: 0,
    maxDmg: 0,
    shots: 0,
    chargeTurns: 1,
    accuracy: 95,
    ammoType: 'drone_parts',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'stealth_drone',
    specialLabel: '2 PWR · Hull 10 · Exposes Relics/Shipyards & Ambushes',
    isPassiveDefense: true,
    isDrone: true,
    droneRole: 'stealth',
    droneHull: 10,
    droneAccentColor: '#94a3b8',
    droneActionDescription:
      'Covert recon drone that exposes hidden Relic Sites, Old Navy Shipyards & hidden wormholes nearby and warns of ambushes.',
    price: 54,
    rarity: 'rare',
    description:
      'Low-observable reconnaissance drone (Hull 10). Sweeps ahead silently to expose hidden Relic Sites, Old Navy Shipyards, hidden links, and hostile ambushes.',
  },

  // ==========================================================================
  // 7. EXOTIC (Rare — Events, Black Markets, Old Navy Shipyards, Milestones)
  // ==========================================================================
  graviton_lance: {
    id: 'graviton_lance',
    name: 'Graviton Lance',
    shortName: 'Graviton Lance',
    category: 'exotic',
    size: 'medium',
    powerCost: 3,
    minDmg: 6,
    maxDmg: 7,
    shots: 1,
    chargeTurns: 1,
    accuracy: 95,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 1,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'graviton_lock',
    specialLabel: 'EXOTIC: -30% Enemy Evade (3t)',
    price: 88,
    rarity: 'exotic',
    description:
      'Precursor gravity-lock beam dealing 6–7 dmg and anchoring the target (-30% enemy evasion for 3 turns, making follow-up heavy shots nearly guaranteed!).',
  },
  wormhole_disruptor: {
    id: 'wormhole_disruptor',
    name: 'Wormhole Disruptor',
    shortName: 'Wormhole Disr.',
    category: 'exotic',
    size: 'heavy',
    powerCost: 4,
    minDmg: 14,
    maxDmg: 16,
    shots: 1,
    chargeTurns: 2,
    accuracy: 90,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 2,
    ionDamage: 0,
    systemDamage: 1,
    specialEffect: 'wormhole_rift',
    specialLabel: 'EXOTIC: 14–16 dmg · Pierces 2 Shd (2t)',
    price: 110,
    rarity: 'exotic',
    description:
      'Collapses a micro-rift inside the enemy hull for 14–16 devastating damage, piercing 2 shield layers (2t charge, massive 4 Power draw).',
  },
  phase_cannon: {
    id: 'phase_cannon',
    name: 'Phase Cannon',
    shortName: 'Phase Cannon',
    category: 'exotic',
    size: 'heavy',
    powerCost: 3,
    minDmg: 11,
    maxDmg: 13,
    shots: 1,
    chargeTurns: 3,
    accuracy: 94,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 99,
    ionDamage: 0,
    systemDamage: 2,
    specialEffect: 'phase_bypass',
    specialLabel: 'EXOTIC: Phases ALL Shields (3t Charge)',
    price: 102,
    rarity: 'exotic',
    description:
      'Experimental dimensional projector whose bolts phase straight through ALL shields for 11–13 hull & 2t system damage (long 3-turn charge).',
  },

  // ==========================================================================
  // SIGNATURE STARTER WEAPONS (Ships & Tessera Lineages)
  // ==========================================================================
  vanguard_missile_rack: {
    id: 'vanguard_missile_rack',
    name: 'Missile Rack',
    shortName: 'Missile Rack',
    category: 'missile',
    size: 'medium',
    powerCost: 2,
    minDmg: 7,
    maxDmg: 9,
    shots: 1,
    chargeTurns: 1,
    accuracy: 88,
    ammoType: 'missiles',
    ammoCost: 1,
    shieldPierce: 99,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'ignore_shields',
    specialLabel: 'Signature · Ignores Shields (1 MSL)',
    price: 42,
    rarity: 'starter',
    description:
      'Vanguard signature heavy warhead pod dealing 7–9 shield-ignoring damage (1 Missile per volley).',
  },
  lancer_rail_cannon: {
    id: 'lancer_rail_cannon',
    name: 'Rail Cannon',
    shortName: 'Rail Cannon',
    category: 'kinetic',
    size: 'heavy',
    powerCost: 3,
    minDmg: 8,
    maxDmg: 10,
    shots: 1,
    chargeTurns: 2,
    accuracy: 92,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 1,
    ionDamage: 0,
    systemDamage: 2,
    specialEffect: 'system_knockout_2t',
    specialLabel: 'Signature · Pierces 1 Shd · Disables 2t',
    price: 54,
    rarity: 'starter',
    description:
      'Lancer spine-mounted accelerator dealing 8–10 dmg, piercing 1 shield and disabling the targeted system for 2 turns (2t charge, no ammo).',
  },
  bulwark_autocannon: {
    id: 'bulwark_autocannon',
    name: 'Autocannon Battery',
    shortName: 'Autocannon',
    category: 'kinetic',
    size: 'heavy',
    powerCost: 2,
    minDmg: 2,
    maxDmg: 3,
    shots: 3,
    chargeTurns: 1,
    accuracy: 85,
    ammoType: 'cannon',
    ammoCost: 3,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'none',
    specialLabel: 'Signature · 3× Rapid Rounds (3 Ammo)',
    price: 46,
    rarity: 'starter',
    description:
      'Bulwark rapid-fire 40mm battery firing 3 rounds (2–3 dmg each) to chew through enemy shields and hull.',
  },
  specter_ion_projector: {
    id: 'specter_ion_projector',
    name: 'Ion Projector',
    shortName: 'Ion Projector',
    category: 'ion',
    size: 'medium',
    powerCost: 2,
    minDmg: 0,
    maxDmg: 0,
    shots: 1,
    chargeTurns: 1,
    accuracy: 92,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 2,
    systemDamage: 2,
    specialEffect: 'ion_1_2t',
    specialLabel: 'Signature · -2 Shd & Locks Sys 2t',
    price: 40,
    rarity: 'starter',
    description:
      'Specter parabolic disruptor stripping 2 enemy shields and locking the targeted subsystem for 2 turns (resisted by Organic).',
  },
  tessera_kinetic_battery: {
    id: 'tessera_kinetic_battery',
    name: 'Heavy Kinetic Battery',
    shortName: 'Kinetic Bat.',
    category: 'kinetic',
    size: 'medium',
    powerCost: 2,
    minDmg: 6,
    maxDmg: 8,
    shots: 1,
    chargeTurns: 1,
    accuracy: 88,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'none',
    specialLabel: 'Aegis Lineage · Unlimited Ammo',
    price: 46,
    rarity: 'starter',
    description:
      'Old Navy Aegis twin mass-drivers firing reliable 6–8 dmg salvos with unlimited ammo.',
  },
  tessera_twin_pulse: {
    id: 'tessera_twin_pulse',
    name: 'Twin Pulse Blasters',
    shortName: 'Twin Pulse',
    category: 'laser',
    size: 'medium',
    powerCost: 2,
    minDmg: 3,
    maxDmg: 4,
    shots: 2,
    chargeTurns: 1,
    accuracy: 90,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 0,
    systemDamage: 0,
    specialEffect: 'none',
    specialLabel: 'Tempest Lineage · 2× Ambush Surge',
    price: 48,
    rarity: 'starter',
    description:
      'Old Navy Tempest twin pulse repeaters firing 2× 3–4 hits; surges +50% after Evade or 2× from Phase Cloak!',
  },
  tessera_dual_ion: {
    id: 'tessera_dual_ion',
    name: 'Dual Ion Disruptor',
    shortName: 'Dual Ion',
    category: 'ion',
    size: 'medium',
    powerCost: 2,
    minDmg: 0,
    maxDmg: 0,
    shots: 1,
    chargeTurns: 1,
    accuracy: 93,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 0,
    ionDamage: 2,
    systemDamage: 2,
    specialEffect: 'ion_1_2t',
    specialLabel: 'Oracle Lineage · -2 Shd & 2t Lock',
    price: 50,
    rarity: 'starter',
    description:
      'Old Navy Oracle synchronized ion emitters draining 2 shields and locking targeted systems for 2 turns.',
  },
  tessera_dual_rails: {
    id: 'tessera_dual_rails',
    name: 'Dual Heavy Rail Cannons',
    shortName: 'Dual Rails',
    category: 'kinetic',
    size: 'heavy',
    powerCost: 3,
    minDmg: 10,
    maxDmg: 13,
    shots: 1,
    chargeTurns: 1,
    accuracy: 88,
    ammoType: 'none',
    ammoCost: 0,
    shieldPierce: 1,
    ionDamage: 0,
    systemDamage: 1,
    specialEffect: 'none',
    specialLabel: 'Havoc Lineage · Pierces 1 Shd & Disables',
    price: 68,
    rarity: 'starter',
    description:
      'Old Navy Havoc twin hypervelocity rails delivering 10–13 dmg, piercing 1 shield and disrupting targeted systems.',
  },
};

export const ALL_DRONE_IDS: string[] = [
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

export const COMBAT_DRONE_ROLES: DroneRole[] = [
  'combat',
  'defense',
  'ion',
  'repair',
  'mender',
  'scout',
  'hacking',
  'salvage',
  'mining',
  'stealth',
];

export function isDroneWeapon(weaponId: string): boolean {
  return Boolean(WEAPONS_CATALOG[weaponId]?.isDrone);
}

export function isAttackingDrone(weaponId: string): boolean {
  const def = WEAPONS_CATALOG[weaponId];
  return Boolean(
    def?.isDrone && (def.droneRole === 'combat' || def.droneRole === 'ion'),
  );
}

export function isDefensiveDrone(weaponId: string): boolean {
  const def = WEAPONS_CATALOG[weaponId];
  return Boolean(def?.isDrone && def.droneRole === 'defense');
}

export function isSupportHealDrone(weaponId: string): boolean {
  const def = WEAPONS_CATALOG[weaponId];
  return Boolean(
    def?.isDrone && (def.droneRole === 'repair' || def.droneRole === 'mender'),
  );
}

export function isPassiveUtilityDrone(weaponId: string): boolean {
  const def = WEAPONS_CATALOG[weaponId];
  return Boolean(
    def?.isDrone &&
      (def.droneRole === 'scout' ||
        def.droneRole === 'stealth' ||
        def.droneRole === 'salvage' ||
        def.droneRole === 'mining' ||
        def.droneRole === 'hacking'),
  );
}

export function getDroneLaunchChargeTurns(weaponId: string): number {
  if (!isAttackingDrone(weaponId)) return 1;
  if (weaponId === 'heavy_combat_drone') return 2;
  return 1;
}

export function isCombatDeployableDrone(weaponId: string): boolean {
  const def = WEAPONS_CATALOG[weaponId];
  return Boolean(
    def?.isDrone && def.droneRole && COMBAT_DRONE_ROLES.includes(def.droneRole),
  );
}

export function getEffectiveDroneHull(
  inst: OwnedWeaponInstance,
  hasLinkAugmentor = false,
): number {
  const def = getWeaponDef(inst.weaponId);
  const baseHull = def.droneHull ?? 12;
  const tierMult = inst.tier === 3 ? 1.5 : inst.tier === 2 ? 1.25 : 1.0;
  const augMult = hasLinkAugmentor ? 1.35 : 1.0;
  return Math.max(4, Math.round(baseHull * tierMult * augMult));
}

export const DRONE_UPGRADE_DEFS = {
  drone_control_unit: {
    id: 'drone_control_unit' as const,
    name: 'Drone Control Unit',
    shortName: 'DRONE CTRL',
    maxLevel: 3,
    costs: {1: 36, 2: 46, 3: 62} as Record<1 | 2 | 3, number>,
    summary:
      'Lv.1 unlocks 2 dedicated Drone Bays; Lv.2 -> 3 bays; Lv.3 -> 4 simultaneous active bays.',
  },
  drone_link_augmentor: {
    id: 'drone_link_augmentor' as const,
    name: 'Drone Link Augmentor',
    shortName: 'LINK AUG',
    price: 44,
    accuracyBonus: 15,
    hullBonusPct: 35,
    summary:
      '+15% accuracy, +35% hull & newly launched drones enter Ready immediately.',
  },
  bay_expansion: {
    id: 'bay_expansion' as const,
    name: 'Bay Expansion',
    shortName: 'BAY EXP',
    maxLevel: 2,
    costs: {1: 30, 2: 44} as Record<1 | 2, number>,
    slotsPerLevel: 3,
    summary: '+3 Drone Hold storage slots per upgrade (up to 2 upgrades).',
  },
};

export const SHOP_WEAPON_IDS: string[] = [
  'pulse_laser',
  'burst_laser',
  'heavy_laser',
  'cutting_beam',
  'lance_beam',
  'light_missile_pod',
  'rapid_missile_launcher',
  'swarm_missiles',
  'heavy_torpedo_launcher',
  'breach_torpedo',
  'flak_cannon',
  'mass_driver',
  'point_defense_turret',
  'ion_blaster',
  'heavy_ion_cannon',
  'scrambler',
  ...ALL_DRONE_IDS,
];

export const EXOTIC_WEAPON_IDS: string[] = [
  'graviton_lance',
  'wormhole_disruptor',
  'phase_cannon',
];

export function getWeaponDef(weaponId: string): WeaponDef {
  return WEAPONS_CATALOG[weaponId] ?? WEAPONS_CATALOG.pulse_laser;
}

// ============================================================================
// WEAPON MODS (1 Mod Per Weapon)
// ============================================================================

export interface WeaponModDef {
  id: WeaponModId;
  name: string;
  shortName: string;
  price: number;
  accentColor: string;
  summary: string;
  tooltip: string;
}

export const WEAPON_MODS: Record<WeaponModId, WeaponModDef> = {
  targeting_computer: {
    id: 'targeting_computer',
    name: 'Targeting Computer',
    shortName: 'TGT COMP',
    price: 24,
    accentColor: '#38bdf8',
    summary: '+15% Accuracy',
    tooltip:
      'Predictive fire-control module adding +15% hit chance to this weapon.',
  },
  capacitor: {
    id: 'capacitor',
    name: 'Flux Capacitor',
    shortName: 'FLUX CAP',
    price: 28,
    accentColor: '#fbbf24',
    summary: '-1 Charge Turn (min 1) or +15% dmg on 1t weapons',
    tooltip:
      'Accelerates weapon cycle speed by -1 Charge Turn on slow weapons (2t->1t, 3t->2t), or boosts damage +15% on fast 1-turn weapons.',
  },
  armor_piercing: {
    id: 'armor_piercing',
    name: 'Armor Piercing',
    shortName: 'AP COIL',
    price: 30,
    accentColor: '#f43f5e',
    summary: '+25% damage directly to Hull',
    tooltip:
      'Superheated penetrators deal +25% bonus damage on every hit that connects with enemy Hull.',
  },
  efficient_coils: {
    id: 'efficient_coils',
    name: 'Efficient Coils',
    shortName: 'EFF COIL',
    price: 32,
    accentColor: '#34d399',
    summary: '-1 Power Cost (min 1 Power)',
    tooltip:
      'Superconducting windings reduce this weapon’s Reactor Power requirement by 1 (minimum 1 Power).',
  },
};

export const WEAPON_MOD_LIST: WeaponModDef[] = [
  WEAPON_MODS.targeting_computer,
  WEAPON_MODS.capacitor,
  WEAPON_MODS.armor_piercing,
  WEAPON_MODS.efficient_coils,
];

// ============================================================================
// OWNED WEAPON INSTANCES & SHIP HARDPOINTS
// ============================================================================

export interface OwnedWeaponInstance {
  instanceId: string;
  weaponId: string;
  tier: 1 | 2 | 3; // Mk I, Mk II, Mk III
  mod: WeaponModId | null;
}

export interface WeaponHardpoint {
  id: string;
  size: HardpointSize;
  weapon: OwnedWeaponInstance | null;
  powered: boolean;
}

export interface EffectiveWeaponStats {
  def: WeaponDef;
  tier: 1 | 2 | 3;
  tierLabel: string;
  powerCost: number;
  minDmg: number;
  maxDmg: number;
  shots: number;
  chargeTurns: number;
  accuracy: number;
  hullDamageMult: number;
  modDef: WeaponModDef | null;
}

export function createWeaponInstance(
  weaponId: string,
  salt: string,
  tier: 1 | 2 | 3 = 1,
  mod: WeaponModId | null = null,
): OwnedWeaponInstance {
  return {
    instanceId: `wpn_${weaponId}_${salt}`,
    weaponId,
    tier,
    mod,
  };
}

export function getEffectiveWeaponStats(
  inst: OwnedWeaponInstance,
): EffectiveWeaponStats {
  const def = getWeaponDef(inst.weaponId);
  const tier = inst.tier ?? 1;
  const tierMult = tier === 3 ? 1.4 : tier === 2 ? 1.2 : 1.0;
  const tierAccBonus = tier === 3 ? 10 : tier === 2 ? 5 : 0;
  const modDef = inst.mod ? WEAPON_MODS[inst.mod] : null;

  let powerCost = def.powerCost;
  if (inst.mod === 'efficient_coils') {
    powerCost = Math.max(1, powerCost - 1);
  }

  let chargeTurns = def.chargeTurns;
  if (tier === 3 && chargeTurns >= 2) {
    chargeTurns = Math.max(1, chargeTurns - 1);
  }
  let fastCapBonus = 1.0;
  if (inst.mod === 'capacitor') {
    if (chargeTurns >= 2) {
      chargeTurns = Math.max(1, chargeTurns - 1);
    } else {
      fastCapBonus = 1.15;
    }
  }

  const dmgScale = tierMult * fastCapBonus;
  const minDmg =
    def.minDmg > 0 ? Math.max(1, Math.round(def.minDmg * dmgScale)) : 0;
  const maxDmg =
    def.maxDmg > 0
      ? Math.max(minDmg, Math.round(def.maxDmg * dmgScale))
      : 0;

  const accuracy = Math.min(
    99,
    def.accuracy +
      tierAccBonus +
      (inst.mod === 'targeting_computer' ? 15 : 0),
  );
  const hullDamageMult = inst.mod === 'armor_piercing' ? 1.25 : 1.0;

  return {
    def,
    tier,
    tierLabel: tier === 3 ? 'Mk III' : tier === 2 ? 'Mk II' : 'Mk I',
    powerCost,
    minDmg,
    maxDmg,
    shots: def.shots,
    chargeTurns,
    accuracy,
    hullDamageMult,
    modDef,
  };
}

export function getWeaponUpgradeCost(
  weaponId: string,
  currentTier: 1 | 2 | 3,
): number | null {
  if (currentTier >= 3) return null;
  const def = getWeaponDef(weaponId);
  if (currentTier === 1) {
    return Math.max(18, Math.round(def.price * 0.65));
  }
  return Math.max(30, Math.round(def.price * 1.0));
}

export function getWeaponSellPrice(inst: OwnedWeaponInstance): number {
  const def = getWeaponDef(inst.weaponId);
  let total = def.price;
  if (inst.tier >= 2) total += Math.round(def.price * 0.65);
  if (inst.tier >= 3) total += Math.round(def.price * 1.0);
  if (inst.mod) total += WEAPON_MODS[inst.mod].price;
  return Math.max(8, Math.round(total * 0.5));
}

export function getBaseHardpointLayout(
  shipId: ShipId,
  modularDesign?: ModularShipDesign | null,
): {sizes: HardpointSize[]; starters: Array<{slot: number; weaponId: string}>} {
  if (shipId === 'wraith') {
    return {
      sizes: ['light', 'medium'],
      starters: [{slot: 0, weaponId: 'pulse_laser'}],
    };
  }
  if (shipId === 'vanguard') {
    return {
      sizes: ['medium', 'medium', 'light'],
      starters: [{slot: 0, weaponId: 'vanguard_missile_rack'}],
    };
  }
  if (shipId === 'lancer') {
    return {
      sizes: ['heavy', 'medium', 'light'],
      starters: [{slot: 0, weaponId: 'lancer_rail_cannon'}],
    };
  }
  if (shipId === 'specter') {
    return {
      sizes: ['medium', 'light', 'light'],
      starters: [
        {slot: 0, weaponId: 'specter_ion_projector'},
        {slot: 1, weaponId: 'pulse_laser'},
      ],
    };
  }
  if (shipId === 'bulwark') {
    return {
      sizes: ['heavy', 'medium', 'medium', 'light'],
      starters: [{slot: 0, weaponId: 'bulwark_autocannon'}],
    };
  }
  if (shipId === 'nightshade') {
    return {
      sizes: ['medium', 'medium', 'bomb'],
      starters: [
        {slot: 0, weaponId: 'heavy_torpedo_launcher'},
        {slot: 1, weaponId: 'heavy_torpedo_launcher'},
        {slot: 2, weaponId: 'void_bomb_launcher'},
      ],
    };
  }
  if (shipId === 'shardwing') {
    return {
      sizes: ['medium', 'medium', 'medium', 'light'],
      starters: [
        {slot: 0, weaponId: 'rapid_missile_launcher'},
        {slot: 1, weaponId: 'rapid_missile_launcher'},
        {slot: 2, weaponId: 'rapid_missile_launcher'},
        {slot: 3, weaponId: 'point_defense_turret'},
      ],
    };
  }
  if (shipId === 'halcyon') {
    return {
      sizes: ['light', 'medium', 'medium'],
      starters: [
        {slot: 0, weaponId: 'pulse_laser'},
        {slot: 1, weaponId: 'burst_laser'},
      ],
    };
  }

  // Tessera-class Modular Cruiser: 2–4 hardpoints based on Core + Weapons lineages
  const core = modularDesign?.core ?? 'oracle';
  const wpn = modularDesign?.weapons ?? 'aegis';
  let sizes: HardpointSize[];
  if (core === 'havoc') {
    sizes = ['heavy', 'medium', 'medium', 'light'];
  } else if (core === 'aegis') {
    sizes = ['heavy', 'medium', 'light'];
  } else if (core === 'oracle') {
    sizes = wpn === 'havoc' ? ['heavy', 'medium', 'light'] : ['medium', 'medium', 'light'];
  } else {
    // Tempest core: 2–3 slots; Havoc weapons guarantees a Heavy mount
    sizes = wpn === 'havoc' ? ['heavy', 'light'] : ['medium', 'light'];
  }
  if (wpn === 'havoc' && !sizes.includes('heavy')) {
    sizes[0] = 'heavy';
  }

  const starterId =
    wpn === 'havoc'
      ? 'tessera_dual_rails'
      : wpn === 'oracle'
        ? 'tessera_dual_ion'
        : wpn === 'tempest'
          ? 'tessera_twin_pulse'
          : 'tessera_kinetic_battery';

  const starters: Array<{slot: number; weaponId: string}> = [
    {slot: 0, weaponId: starterId},
  ];
  if (wpn === 'oracle' && sizes.length >= 2) {
    starters.push({slot: 1, weaponId: 'pulse_laser'});
  }
  return {sizes, starters};
}

export function createInitialHardpoints(
  shipId: ShipId,
  modularDesign?: ModularShipDesign | null,
): WeaponHardpoint[] {
  const layout = getBaseHardpointLayout(shipId, modularDesign);
  return layout.sizes.map((size, idx) => {
    const starter = layout.starters.find((s) => s.slot === idx);
    return {
      id: `hp_${idx}`,
      size,
      weapon: starter ? createWeaponInstance(starter.weaponId, `start_${idx}`) : null,
      powered: Boolean(starter),
    };
  });
}

// ============================================================================
// ENEMY WEAPON LOADOUTS & POWER PROFILES (FOR SENSOR SCANNING & COUNTERPLAY)
// ============================================================================

export interface EnemyWeaponSlot {
  name: string;
  category: WeaponCategory;
  damage: number;
  chargeTurns: number;
  chargeProgress: number;
  powerCost: number;
  isMissile?: boolean;
  isIon?: boolean;
  isDrone?: boolean;
}

export interface EnemyCombatProfile {
  archetypeLabel: string;
  reactorPower: number;
  powerBreakdown: {weapons: number; shields: number; engines: number};
  weapons: EnemyWeaponSlot[];
  hasPointDefense?: boolean;
  hasDefenseDrone?: boolean;
}

export function generateEnemyCombatProfile(
  archetype: ContactArchetype,
  sector: number,
  maxShields: number,
  attack: number,
  seed: string,
): EnemyCombatProfile {
  const rng = createRng(`${seed}:eloadout:${archetype}:s${sector}`);

  if (archetype === 'corsair') {
    const variant = rng.int(0, 2);
    if (variant === 0) {
      return {
        archetypeLabel: 'Corsair Missile Raider',
        reactorPower: 5 + sector,
        powerBreakdown: {
          weapons: 3,
          shields: Math.max(1, maxShields),
          engines: 2,
        },
        hasPointDefense: rng.chance(sector >= 2 ? 0.34 : 0.2),
        weapons: [
          {
            name: 'Light Missile Pod',
            category: 'missile',
            damage: Math.max(3, attack),
            chargeTurns: 1,
            chargeProgress: 1,
            powerCost: 1,
            isMissile: true,
          },
          {
            name: sector >= 2 ? 'Burst Laser' : 'Pulse Laser',
            category: 'laser',
            damage: Math.max(3, attack - 1),
            chargeTurns: 1,
            chargeProgress: 1,
            powerCost: 2,
          },
        ],
      };
    }
    if (variant === 1) {
      return {
        archetypeLabel: 'Drone Carrier Skiff',
        reactorPower: 6 + sector,
        powerBreakdown: {
          weapons: 4,
          shields: Math.max(1, maxShields),
          engines: 1,
        },
        hasDefenseDrone: rng.chance(sector >= 2 ? 0.45 : 0.28),
        weapons: [
          {
            name: 'Combat Drone Bay',
            category: 'drone',
            damage: Math.max(3, attack - 1),
            chargeTurns: 1,
            chargeProgress: 1,
            powerCost: 2,
            isDrone: true,
          },
          {
            name: 'Swarm Missiles',
            category: 'missile',
            damage: Math.max(4, attack),
            chargeTurns: 2,
            chargeProgress: 1,
            powerCost: 2,
            isMissile: true,
          },
        ],
      };
    }
    return {
      archetypeLabel: 'Laser Interceptor',
      reactorPower: 5 + sector,
      powerBreakdown: {
        weapons: 3,
        shields: Math.max(1, maxShields),
        engines: 2,
      },
      hasPointDefense: rng.chance(sector >= 2 ? 0.32 : 0.18),
      weapons: [
        {
          name: 'Burst Laser',
          category: 'laser',
          damage: Math.max(3, attack),
          chargeTurns: 1,
          chargeProgress: 1,
          powerCost: 2,
        },
        {
          name: 'Ion Blaster',
          category: 'ion',
          damage: Math.max(2, attack - 2),
          chargeTurns: 2,
          chargeProgress: 2,
          powerCost: 1,
          isIon: true,
        },
      ],
    };
  }

  if (archetype === 'drone') {
    const isBastion = rng.chance(0.55);
    return {
      archetypeLabel: isBastion
        ? 'Archon Shield Bastion'
        : 'Archon Ion Hunter',
      reactorPower: 6 + sector,
      powerBreakdown: {
        weapons: 3 + (sector >= 3 ? 1 : 0),
        shields: Math.max(2, maxShields),
        engines: 1,
      },
      hasPointDefense: !isBastion && rng.chance(0.32),
      hasDefenseDrone: isBastion && rng.chance(sector >= 2 ? 0.4 : 0.24),
      weapons: [
        {
          name: isBastion ? 'Cutting Beam' : 'Heavy Ion Cannon',
          category: isBastion ? 'beam' : 'ion',
          damage: Math.max(4, attack),
          chargeTurns: isBastion ? 1 : 2,
          chargeProgress: 1,
          powerCost: 2,
          isIon: !isBastion,
        },
        {
          name: 'Archon Needle Drone',
          category: 'drone',
          damage: Math.max(3, attack - 1),
          chargeTurns: 1,
          chargeProgress: 1,
          powerCost: 2,
          isDrone: true,
        },
      ],
    };
  }

  if (archetype === 'barnacle') {
    return {
      archetypeLabel: 'Organic Bio-Shell Drifter',
      reactorPower: 4 + sector,
      powerBreakdown: {weapons: 2, shields: maxShields, engines: 2},
      weapons: [
        {
          name: 'Bio-Acid Volley',
          category: 'kinetic',
          damage: Math.max(3, attack),
          chargeTurns: 1,
          chargeProgress: 1,
          powerCost: 2,
        },
      ],
    };
  }

  // Phase-Loom Entity
  return {
    archetypeLabel: 'Organic Phase-Loom Entity',
    reactorPower: 6 + sector,
    powerBreakdown: {
      weapons: 4,
      shields: Math.max(1, maxShields),
      engines: 2,
    },
    weapons: [
      {
        name: 'Harmonic Phase Lance',
        category: 'exotic',
        damage: Math.max(4, attack),
        chargeTurns: 1,
        chargeProgress: 1,
        powerCost: 2,
      },
      {
        name: 'Resonance Disruptor',
        category: 'ion',
        damage: Math.max(3, attack - 1),
        chargeTurns: 2,
        chargeProgress: 1,
        powerCost: 2,
        isIon: true,
      },
    ],
  };
}
