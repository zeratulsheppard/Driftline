import {
  createInitialReactorState,
  getReactorUpgradeCost,
  getShipBaseReactorOutput,
  MAX_REACTOR_LEVEL,
  POWER_HARDWARE_DEFS,
  POWER_SYSTEM_ORDER,
  PowerAllocation,
  PowerSystemKey,
  REACTOR_TYPES,
  ReactorTypeId,
  shipHasCloakSystem,
} from '../src/data/reactors';
import {getShipBlueprint} from '../src/data/ships';
import {
  canFitWeaponInHardpoint,
  createInitialHardpoints,
  createWeaponInstance,
  DRONE_UPGRADE_DEFS,
  DroneRole,
  EXOTIC_WEAPON_IDS,
  getBaseHardpointLayout,
  getEffectiveWeaponStats,
  getWeaponDef,
  getWeaponSellPrice,
  getWeaponUpgradeCost,
  HARDPOINT_SIZE_META,
  HardpointSize,
  isDroneWeapon,
  OwnedWeaponInstance,
  WEAPON_MODS,
  WeaponHardpoint,
  WeaponModId,
} from '../src/data/weapons';
import {playDroneLaunchSfx, playDroneRecallSfx} from '../src/utils/audio';
import {createRng} from './prng';
import {generateStationHackingStock} from './relicAndHacking';
import {
  DroneSystemsState,
  ExpeditionState,
  LogEntry,
  ShipId,
  StationMarketStock,
  StationTypeId,
  StationWeaponStockItem,
} from './types';

function cloneState<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function makeLog(
  turn: number,
  tone: LogEntry['tone'],
  text: string,
): LogEntry {
  return {
    id: `log_${turn}_${Math.random().toString(36).slice(2, 7)}`,
    turn,
    tone,
    text,
  };
}

// ============================================================================
// CREW SYNERGY: ENGINES/REACTOR BONUS & WEAPONS CREW STATION
// ============================================================================

export function getEngineerReactorBonus(state: ExpeditionState): {
  bonusPower: number;
  overheatHalved: boolean;
  engineerName: string | null;
} {
  const engineers = state.crew.filter(
    (c) => c.alive && c.station === 'propulsion',
  );
  let bestEng = 0;
  let bestName: string | null = null;
  for (const e of engineers) {
    if (e.skills.mechanics > bestEng) {
      bestEng = e.skills.mechanics;
      bestName = e.name;
    }
  }
  const qualifies = bestEng >= 3;
  return {
    bonusPower: qualifies ? 1 : 0,
    overheatHalved: qualifies,
    engineerName: qualifies ? bestName : null,
  };
}

export function getWeaponsCrewBonus(state: ExpeditionState): {
  accuracyBonusPct: number;
  damageMult: number;
  heavyChargeReduction: boolean;
  gunnerName: string | null;
  bestSecurity: number;
} {
  const gunners = state.crew.filter((c) => c.alive && c.station === 'weapons');
  let bestSec = 0;
  let bestName: string | null = null;
  for (const g of gunners) {
    if (g.skills.security > bestSec) {
      bestSec = g.skills.security;
      bestName = g.name;
    }
  }
  return {
    accuracyBonusPct: bestSec * 4,
    damageMult: 1 + bestSec * 0.06,
    heavyChargeReduction: bestSec >= 4,
    gunnerName: bestName,
    bestSecurity: bestSec,
  };
}

// ============================================================================
// REACTOR POWER CALCULATION & ALLOCATION HELPERS
// ============================================================================

export function isInNebulaOrAnomaly(state: ExpeditionState): boolean {
  const cur = state.map?.nodes?.find((n) => n.id === state.currentNodeId);
  if (!cur) return false;
  return cur.type === 'nebula' || cur.type === 'anomaly';
}

export interface ReactorBreakdown {
  baseOutput: number;
  reactorLevel: number;
  reactorTypeBonus: number;
  engineerBonus: number;
  nebulaAlienBonus: number;
  activeBatteryBonus: number;
  totalPower: number;
  allocatedPower: number;
  availablePower: number;
  atFullLoad: boolean;
  antimatterDanger: boolean;
}

export function getMaxShipShieldLayers(state: ExpeditionState): number {
  const ship = getShipBlueprint(state.shipId, state.modularDesign);
  return Math.max(
    1,
    ship.stats.shields +
      Math.max(0, state.systems.shields - ship.startingSystems.shields),
  );
}

export function getStanceBonusShieldLayers(state: ExpeditionState): number {
  if (state.shipId === 'shardwing' && (state.activeStance ?? 'bastion') === 'bastion') {
    return 1;
  }
  return 0;
}

export function getWeaponsPowerDemand(state: ExpeditionState): number {
  if (!Array.isArray(state.hardpoints)) return 1;
  let sum = 0;
  for (const hp of state.hardpoints) {
    if (hp.weapon) {
      sum += getEffectiveWeaponStats(hp.weapon).powerCost;
    }
  }
  return Math.max(1, sum);
}

export function getPoweredWeaponsCost(state: ExpeditionState): number {
  if (!Array.isArray(state.hardpoints)) return 0;
  let sum = 0;
  for (const hp of state.hardpoints) {
    if (hp.weapon && hp.powered) {
      sum += getEffectiveWeaponStats(hp.weapon).powerCost;
    }
  }
  return sum;
}

export function createInitialDroneSystems(shipId: ShipId): DroneSystemsState {
  if (shipId === 'halcyon') {
    return {
      controlUnitLevel: 1, // 2 dedicated Drone Bays at start (Lv.2 -> 3, Lv.3 -> 4)
      hasLinkAugmentor: false,
      bayExpansionLevel: 0,
      baseHoldCapacity: 6,
      droneHold: [
        createWeaponInstance('combat_drone', 'hal_start_0'),
        createWeaponInstance('combat_drone', 'hal_start_1'),
        createWeaponInstance('defense_drone', 'hal_start_2'),
        createWeaponInstance('defense_drone', 'hal_start_3'),
        createWeaponInstance('repair_drone', 'hal_start_4'),
        createWeaponInstance('scout_drone', 'hal_start_5'),
      ],
      scoutMissions: [],
      deployedOutOfCombatIds: [],
      outOfCombatPartSpent: {},
    };
  }
  return {
    controlUnitLevel: 0,
    hasLinkAugmentor: false,
    bayExpansionLevel: 0,
    baseHoldCapacity: 3,
    droneHold: [],
    scoutMissions: [],
    deployedOutOfCombatIds: [],
    outOfCombatPartSpent: {},
  };
}

export function getMaxDroneBays(state: ExpeditionState): number {
  const lvl = state.droneSystems?.controlUnitLevel ?? 0;
  if (lvl <= 0) return 0;
  return Math.min(4, 1 + lvl);
}

export function getMaxDroneHoldCapacity(state: ExpeditionState): number {
  const base = state.droneSystems?.baseHoldCapacity ?? (state.shipId === 'halcyon' ? 6 : 3);
  const expLvl = state.droneSystems?.bayExpansionLevel ?? 0;
  return base + expLvl * DRONE_UPGRADE_DEFS.bay_expansion.slotsPerLevel;
}

export function isScoutDroneOutOnMission(
  state: ExpeditionState,
  instanceId: string,
): boolean {
  return Boolean(
    state.droneSystems?.scoutMissions?.some(
      (m) => m.droneInstanceId === instanceId,
    ),
  );
}

/**
 * Finds an available operational drone of the given role across BOTH the
 * dedicated Drone Hold and mounted Weapon Hardpoints (single unified system!).
 */
export function findAvailableDroneByRole(
  state: ExpeditionState,
  role: DroneRole,
): {instance: OwnedWeaponInstance; source: 'hold' | 'hardpoint'; hardpointId?: string} | null {
  const hold = state.droneSystems?.droneHold ?? [];
  let bestHold: OwnedWeaponInstance | null = null;
  for (const d of hold) {
    if (role === 'scout' && isScoutDroneOutOnMission(state, d.instanceId)) {
      continue;
    }
    const def = getWeaponDef(d.weaponId);
    if (def.isDrone && def.droneRole === role) {
      if (!bestHold || d.tier > bestHold.tier) {
        bestHold = d;
      }
    }
  }
  if (bestHold) {
    return {instance: bestHold, source: 'hold'};
  }

  for (const hp of state.hardpoints ?? []) {
    if (!hp.weapon) continue;
    const def = getWeaponDef(hp.weapon.weaponId);
    if (def.isDrone && def.droneRole === role) {
      if (role === 'scout' && isScoutDroneOutOnMission(state, hp.weapon.instanceId)) {
        continue;
      }
      // For repair/mender in hardpoints require powered; utility roles work when mounted
      if ((role === 'repair' || role === 'mender') && !hp.powered) continue;
      return {instance: hp.weapon, source: 'hardpoint', hardpointId: hp.id};
    }
  }
  return null;
}

export function addDroneToShip(
  state: ExpeditionState,
  weaponId: string,
  salt: string,
  tier: 1 | 2 | 3 = 1,
): {destination: 'hold' | 'hardpoint' | 'cargo'; instance: OwnedWeaponInstance} {
  if (!state.droneSystems) {
    state.droneSystems = createInitialDroneSystems(state.shipId);
  }
  const inst = createWeaponInstance(weaponId, salt, tier);
  ensureAmmoCapacityForWeapon(state, weaponId);

  const maxHold = getMaxDroneHoldCapacity(state);
  if (
    isDroneWeapon(weaponId) &&
    (getMaxDroneBays(state) > 0 || state.shipId === 'halcyon') &&
    state.droneSystems.droneHold.length < maxHold
  ) {
    state.droneSystems.droneHold.push(inst);
    return {destination: 'hold', instance: inst};
  }

  const def = getWeaponDef(weaponId);
  const emptyCompatible = state.hardpoints.find(
    (hp) => !hp.weapon && canFitWeaponInHardpoint(def.size, hp.size),
  );
  if (emptyCompatible) {
    emptyCompatible.weapon = inst;
    emptyCompatible.powered = false;
    return {destination: 'hardpoint', instance: inst};
  }

  if (isDroneWeapon(weaponId) && state.droneSystems.droneHold.length < maxHold) {
    state.droneSystems.droneHold.push(inst);
    return {destination: 'hold', instance: inst};
  }

  state.weaponCargo.push(inst);
  return {destination: 'cargo', instance: inst};
}

export function getActiveBayDronesPowerDemand(state: ExpeditionState): number {
  if (state.activeEncounter && !state.activeEncounter.resolved) {
    const active = state.activeEncounter.activeDrones ?? [];
    let sum = 0;
    for (const d of active) {
      if (d.source === 'bay' && d.status !== 'destroyed' && d.state !== 'destroyed') {
        sum += d.powerCost;
      }
    }
    return sum;
  }
  const deployedIds = state.droneSystems?.deployedOutOfCombatIds ?? [];
  if (deployedIds.length === 0) return 0;
  let sum = 0;
  for (const id of deployedIds) {
    const inst = (state.droneSystems?.droneHold ?? []).find(
      (d) => d.instanceId === id,
    );
    if (inst) {
      sum += getEffectiveWeaponStats(inst).powerCost;
    }
  }
  return sum;
}

/**
 * Launches a bay drone outside combat (e.g. from Ship Loadout or Drone chip).
 * NEVER starts combat, NEVER advances turns, NEVER triggers enemy actions!
 */
export function launchDroneOutOfCombat(
  prev: ExpeditionState,
  instanceId: string,
): {next: ExpeditionState; ok: boolean; reason?: string} {
  if (prev.activeEncounter && !prev.activeEncounter.resolved) {
    return {next: prev, ok: false, reason: 'In combat'};
  }
  const maxBays = getMaxDroneBays(prev);
  if (maxBays <= 0) {
    return {next: prev, ok: false, reason: 'No Drone Bays installed'};
  }
  const hold = prev.droneSystems?.droneHold ?? [];
  const inst = hold.find((d) => d.instanceId === instanceId);
  if (!inst) return {next: prev, ok: false, reason: 'Drone not found in hold'};
  if (isScoutDroneOutOnMission(prev, instanceId)) {
    return {next: prev, ok: false, reason: 'Scout Drone currently on recon'};
  }
  const deployed = prev.droneSystems?.deployedOutOfCombatIds ?? [];
  if (deployed.includes(instanceId)) {
    return {next: prev, ok: false, reason: 'Already deployed'};
  }
  if (deployed.length >= maxBays) {
    return {next: prev, ok: false, reason: 'All Drone Bays occupied'};
  }
  const st = getEffectiveWeaponStats(inst);
  const bd = getReactorBreakdown(prev);
  if (bd.availablePower < st.powerCost) {
    return {
      next: prev,
      ok: false,
      reason: `Needs ${st.powerCost} Free PWR (${bd.availablePower} available)`,
    };
  }
  const needsPart = st.def.ammoCost > 0;
  if (needsPart && prev.resources.droneParts < 1) {
    return {next: prev, ok: false, reason: 'Needs 1 Drone Part'};
  }

  const next = cloneState(prev);
  if (!next.droneSystems.deployedOutOfCombatIds) {
    next.droneSystems.deployedOutOfCombatIds = [];
  }
  if (!next.droneSystems.outOfCombatPartSpent) {
    next.droneSystems.outOfCombatPartSpent = {};
  }
  if (needsPart) {
    next.resources.droneParts = Math.max(0, next.resources.droneParts - 1);
    next.droneSystems.outOfCombatPartSpent[instanceId] = true;
  } else {
    next.droneSystems.outOfCombatPartSpent[instanceId] = false;
  }
  next.droneSystems.deployedOutOfCombatIds.push(instanceId);
  next.powerAllocation.drones =
    (next.powerAllocation.drones ?? 0) + st.powerCost;
  reconcilePowerAllocation(next);
  playDroneLaunchSfx(inst.weaponId);
  next.logs.unshift(
    makeLog(
      next.turn,
      'cyan',
      `DRONE STANDBY: Launched ${st.def.name} ${st.tierLabel} (${st.powerCost} PWR${needsPart ? ', -1 Part' : ''}). Ready on standby — zero hostile alert.`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true};
}

/**
 * Recalls a pre-deployed bay drone outside combat cleanly to Docked,
 * freeing Reactor Power and refunding its Drone Part if spent out of combat.
 * NEVER starts combat or advances turns!
 */
export function recallDroneOutOfCombat(
  prev: ExpeditionState,
  instanceId: string,
): {next: ExpeditionState; ok: boolean; refundedPart: boolean} {
  if (prev.activeEncounter && !prev.activeEncounter.resolved) {
    return {next: prev, ok: false, refundedPart: false};
  }
  const deployed = prev.droneSystems?.deployedOutOfCombatIds ?? [];
  if (!deployed.includes(instanceId)) {
    return {next: prev, ok: false, refundedPart: false};
  }
  const next = cloneState(prev);
  const inst = (next.droneSystems?.droneHold ?? []).find(
    (d) => d.instanceId === instanceId,
  );
  const pwrCost = inst ? getEffectiveWeaponStats(inst).powerCost : 0;
  next.droneSystems.deployedOutOfCombatIds = (
    next.droneSystems.deployedOutOfCombatIds ?? []
  ).filter((id) => id !== instanceId);

  const spentPart = Boolean(
    next.droneSystems.outOfCombatPartSpent?.[instanceId],
  );
  if (next.droneSystems.outOfCombatPartSpent) {
    delete next.droneSystems.outOfCombatPartSpent[instanceId];
  }
  let refundedPart = false;
  if (spentPart) {
    next.resources.droneParts = Math.min(
      next.resources.maxDroneParts,
      next.resources.droneParts + 1,
    );
    refundedPart = true;
  }
  next.powerAllocation.drones = Math.max(
    0,
    (next.powerAllocation.drones ?? 0) - pwrCost,
  );
  reconcilePowerAllocation(next);
  playDroneRecallSfx();
  if (inst) {
    next.logs.unshift(
      makeLog(
        next.turn,
        'info',
        `DRONE DOCKED: Recalled ${getWeaponDef(inst.weaponId).name} (+${pwrCost} PWR${refundedPart ? ', +1 Drone Part refunded' : ''}).`,
      ),
    );
    next.logs = next.logs.slice(0, 40);
  }
  return {next, ok: true, refundedPart};
}

/**
 * Swaps an out-of-combat deployed drone with a docked drone cleanly in one action.
 * NEVER starts combat or advances turns!
 */
export function swapDroneOutOfCombat(
  prev: ExpeditionState,
  recallInstanceId: string,
  launchInstanceId: string,
): {next: ExpeditionState; ok: boolean; reason?: string} {
  const recalled = recallDroneOutOfCombat(prev, recallInstanceId);
  if (!recalled.ok) return {next: prev, ok: false, reason: 'Recall failed'};
  const launched = launchDroneOutOfCombat(recalled.next, launchInstanceId);
  if (!launched.ok) {
    return {next: prev, ok: false, reason: launched.reason};
  }
  return {next: launched.next, ok: true};
}

export function getSystemMaxPower(
  state: ExpeditionState,
  sys: PowerSystemKey,
): number {
  if (sys === 'weapons') return Math.max(1, getWeaponsPowerDemand(state));
  if (sys === 'drones') return getActiveBayDronesPowerDemand(state);
  if (sys === 'shields') return getMaxShipShieldLayers(state);
  if (sys === 'engines') return Math.max(1, state.systems.propulsion);
  if (sys === 'sensors') return Math.max(1, state.systems.sensors);
  if (sys === 'cloak') {
    return shipHasCloakSystem(state.shipId, state.modularDesign) ? 2 : 0;
  }
  if (sys === 'medbay') return 1;
  if (sys === 'lab') return Math.max(1, state.systems.lab);
  if (sys === 'signal_spike') {
    return (state.hacking?.signalSpikeTier ?? 0) > 0 ? 1 : 0;
  }
  if (sys === 'cipher_buffer') {
    return (state.hacking?.cipherBufferTier ?? 0) > 0 ? 1 : 0;
  }
  return 1;
}

export function getReactorBreakdown(state: ExpeditionState): ReactorBreakdown {
  const reactor = state.reactor ?? createInitialReactorState();
  const typeDef = REACTOR_TYPES[reactor.type] ?? REACTOR_TYPES.standard_fusion;
  const baseOutput = getShipBaseReactorOutput(state.shipId, state.modularDesign);
  const reactorLevel = Math.max(0, Math.min(MAX_REACTOR_LEVEL, reactor.level ?? 0));
  const reactorTypeBonus = typeDef.bonusPower;
  const engineerBonus = getEngineerReactorBonus(state).bonusPower;
  const nebulaAlienBonus =
    reactor.type === 'salvaged_alien_core' && isInNebulaOrAnomaly(state)
      ? typeDef.nebulaBonusPower
      : 0;
  const activeBatteryBonus =
    (reactor.batteryActiveTurns ?? 0) > 0
      ? POWER_HARDWARE_DEFS.batteries.bonusPower
      : 0;

  const totalPower = Math.max(
    1,
    baseOutput +
      reactorLevel +
      reactorTypeBonus +
      engineerBonus +
      nebulaAlienBonus +
      activeBatteryBonus,
  );

  const alloc = state.powerAllocation;
  let allocatedPower = 0;
  if (alloc) {
    for (const k of POWER_SYSTEM_ORDER) {
      allocatedPower += Math.max(0, alloc[k] ?? 0);
    }
  }

  const availablePower = Math.max(0, totalPower - allocatedPower);
  const hullRatio =
    state.resources.hull / Math.max(1, state.resources.maxHull);
  const antimatterDanger =
    reactor.type === 'antimatter_reactor' && hullRatio < 0.15;

  return {
    baseOutput,
    reactorLevel,
    reactorTypeBonus,
    engineerBonus,
    nebulaAlienBonus,
    activeBatteryBonus,
    totalPower,
    allocatedPower,
    availablePower,
    atFullLoad: allocatedPower >= totalPower,
    antimatterDanger,
  };
}

export function getEffectivePowerForSystem(
  state: ExpeditionState,
  sys: PowerSystemKey,
): number {
  const maxP = getSystemMaxPower(state, sys);
  return Math.max(0, Math.min(maxP, state.powerAllocation?.[sys] ?? 0));
}

export function createInitialPowerAllocation(
  state: ExpeditionState,
): PowerAllocation {
  const total = getReactorBreakdown(state).totalPower;
  const alloc: PowerAllocation = {
    weapons: 0,
    drones: 0,
    shields: 0,
    engines: 0,
    sensors: 0,
    cloak: 0,
    medbay: 0,
    lab: 0,
    signal_spike: 0,
    cipher_buffer: 0,
  };
  let rem = total;

  const allocateUpTo = (sys: PowerSystemKey, desired: number) => {
    const cap = getSystemMaxPower(state, sys);
    const give = Math.max(0, Math.min(rem, cap, desired));
    alloc[sys] = give;
    rem -= give;
  };

  // Prioritize weapons, shields, engines, sensors, then medbay & lab (cloak starts 0 so player chooses!)
  allocateUpTo('weapons', getPoweredWeaponsCost(state));
  allocateUpTo('shields', getMaxShipShieldLayers(state));
  allocateUpTo('engines', Math.min(2, getSystemMaxPower(state, 'engines')));
  allocateUpTo('sensors', getSystemMaxPower(state, 'sensors'));
  allocateUpTo('medbay', 1);
  allocateUpTo('lab', 1);

  return alloc;
}

/**
 * Ensures powerAllocation stays within system caps & total reactor output,
 * syncs individual weapon powered flags to the weapons pool, and trims active
 * combat shields if shields power dropped below current shield pips.
 */
export function reconcilePowerAllocation(state: ExpeditionState): void {
  if (!state.reactor) state.reactor = createInitialReactorState();
  if (!Array.isArray(state.hardpoints)) {
    state.hardpoints = createInitialHardpoints(state.shipId, state.modularDesign);
  }
  if (!Array.isArray(state.weaponCargo)) state.weaponCargo = [];
  if (!state.powerAllocation) {
    state.powerAllocation = createInitialPowerAllocation(state);
  }

  // Clamp each system to its max
  for (const sys of POWER_SYSTEM_ORDER) {
    const maxP = getSystemMaxPower(state, sys);
    state.powerAllocation[sys] = Math.max(
      0,
      Math.min(maxP, state.powerAllocation[sys] ?? 0),
    );
  }

  // Trim total if exceeding reactor output (trim least critical systems first)
  const trimOrder: PowerSystemKey[] = [
    'signal_spike',
    'cipher_buffer',
    'lab',
    'medbay',
    'cloak',
    'sensors',
    'engines',
    'drones',
    'shields',
    'weapons',
  ];
  const bd = getReactorBreakdown(state);
  let excess = bd.allocatedPower - bd.totalPower;
  for (const sys of trimOrder) {
    if (excess <= 0) break;
    const take = Math.min(excess, state.powerAllocation[sys]);
    state.powerAllocation[sys] -= take;
    excess -= take;
  }

  // Sync mounted hardpoints powered flags with weapons power pool
  let wpnPool = state.powerAllocation.weapons;
  // First keep currently powered weapons that fit within wpnPool
  for (const hp of state.hardpoints) {
    if (!hp.weapon) {
      hp.powered = false;
      continue;
    }
    const cost = getEffectiveWeaponStats(hp.weapon).powerCost;
    if (hp.powered) {
      if (wpnPool >= cost) {
        wpnPool -= cost;
      } else {
        hp.powered = false;
      }
    }
  }
  // If extra weapons pool remains unspent, auto-power unpowered weapons that fit
  for (const hp of state.hardpoints) {
    if (!hp.weapon || hp.powered) continue;
    const cost = getEffectiveWeaponStats(hp.weapon).powerCost;
    if (wpnPool >= cost) {
      hp.powered = true;
      wpnPool -= cost;
    }
  }

  // If out of combat and reactor shrank below deployed standby drones, dock excess cleanly
  if (
    (!state.activeEncounter || state.activeEncounter.resolved) &&
    state.droneSystems?.deployedOutOfCombatIds?.length
  ) {
    while (
      state.droneSystems.deployedOutOfCombatIds.length > 0 &&
      getActiveBayDronesPowerDemand(state) > state.powerAllocation.drones
    ) {
      const removedId = state.droneSystems.deployedOutOfCombatIds.pop()!;
      if (state.droneSystems.outOfCombatPartSpent?.[removedId]) {
        state.resources.droneParts = Math.min(
          state.resources.maxDroneParts,
          state.resources.droneParts + 1,
        );
        delete state.droneSystems.outOfCombatPartSpent[removedId];
      }
    }
    state.powerAllocation.drones = getActiveBayDronesPowerDemand(state);
  }

  // If in combat, dock excess bay drones if power dropped below demand, drop unpowered shield layers & cancel cloak if cloak < 2
  if (state.activeEncounter && !state.activeEncounter.resolved) {
    if (
      Array.isArray(state.activeEncounter.activeDrones) &&
      getActiveBayDronesPowerDemand(state) > state.powerAllocation.drones
    ) {
      for (
        let i = state.activeEncounter.activeDrones.length - 1;
        i >= 0 &&
        getActiveBayDronesPowerDemand(state) > state.powerAllocation.drones;
        i--
      ) {
        const d = state.activeEncounter.activeDrones[i];
        if (
          d.source === 'bay' &&
          d.status !== 'destroyed' &&
          d.state !== 'destroyed'
        ) {
          state.activeEncounter.activeDrones.splice(i, 1);
          if (state.activeEncounter.weaponTargets) {
            delete state.activeEncounter.weaponTargets[d.instanceId];
          }
          if (d.launchedThisTurn && d.partSpentOnLaunch) {
            state.resources.droneParts = Math.min(
              state.resources.maxDroneParts,
              state.resources.droneParts + 1,
            );
          }
        }
      }
      state.powerAllocation.drones = getActiveBayDronesPowerDemand(state);
    }
    const stanceBonusShd =
      state.powerAllocation.shields > 0 ? getStanceBonusShieldLayers(state) : 0;
    const poweredMaxShd = state.powerAllocation.shields + stanceBonusShd;
    state.activeEncounter.playerMaxShields = poweredMaxShd;
    if (state.activeEncounter.playerShields > poweredMaxShd) {
      state.activeEncounter.playerShields = poweredMaxShd;
    }
    if (
      state.activeEncounter.cloakTurns > 0 &&
      !state.activeEncounter.ambushFlatFootedTurn &&
      state.powerAllocation.cloak < 2
    ) {
      state.activeEncounter.cloakTurns = 0;
      state.activeEncounter.log.unshift(
        'CLOAK POWER LOST (< 2 PWR)! Phase cloak collapsed.',
      );
    }
  }
}

export function adjustSystemPower(
  prev: ExpeditionState,
  system: PowerSystemKey,
  delta: number,
): {next: ExpeditionState; changed: boolean} {
  const next = cloneState(prev);
  reconcilePowerAllocation(next);

  const curVal = next.powerAllocation[system] ?? 0;
  const maxVal = getSystemMaxPower(next, system);
  const bd = getReactorBreakdown(next);

  if (delta > 0) {
    const add = Math.min(delta, maxVal - curVal, bd.availablePower);
    if (add <= 0) return {next: prev, changed: false};
    next.powerAllocation[system] = curVal + add;
  } else if (delta < 0) {
    const sub = Math.min(-delta, curVal);
    if (sub <= 0) return {next: prev, changed: false};
    next.powerAllocation[system] = curVal - sub;
    // If reducing weapons below powered cost, unpower from last hardpoint backwards
    if (system === 'weapons') {
      let used = getPoweredWeaponsCost(next);
      for (let i = next.hardpoints.length - 1; i >= 0; i--) {
        if (used <= next.powerAllocation.weapons) break;
        const hp = next.hardpoints[i];
        if (hp.weapon && hp.powered) {
          hp.powered = false;
          used -= getEffectiveWeaponStats(hp.weapon).powerCost;
        }
      }
    }
  } else {
    return {next: prev, changed: false};
  }

  reconcilePowerAllocation(next);
  return {next, changed: true};
}

/**
 * Toggles an individual mounted weapon hardpoint ON or OFF directly,
 * cleanly borrowing from or returning to Available Reserve Power!
 */
export function toggleHardpointPower(
  prev: ExpeditionState,
  hardpointId: string,
): {next: ExpeditionState; changed: boolean} {
  const next = cloneState(prev);
  reconcilePowerAllocation(next);
  const hp = next.hardpoints.find((h) => h.id === hardpointId);
  if (!hp || !hp.weapon) return {next: prev, changed: false};

  const cost = getEffectiveWeaponStats(hp.weapon).powerCost;
  if (hp.powered) {
    hp.powered = false;
    next.powerAllocation.weapons = Math.max(
      0,
      getPoweredWeaponsCost(next),
    );
    reconcilePowerAllocation(next);
    return {next, changed: true};
  }

  // Trying to turn weapon ON
  const usedWpn = getPoweredWeaponsCost(next);
  const spareInWpnPool = Math.max(0, next.powerAllocation.weapons - usedWpn);
  const extraNeeded = Math.max(0, cost - spareInWpnPool);
  const bd = getReactorBreakdown(next);
  if (extraNeeded > bd.availablePower) {
    return {next: prev, changed: false};
  }
  next.powerAllocation.weapons += extraNeeded;
  hp.powered = true;
  reconcilePowerAllocation(next);
  return {next, changed: true};
}

export function activateReserveBattery(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  const reactor = prev.reactor;
  if (
    !reactor?.hasBatteries ||
    reactor.batteryActiveTurns > 0 ||
    (prev.activeEncounter && reactor.batteryUsedThisCombat)
  ) {
    return {next: prev, ok: false};
  }
  const next = cloneState(prev);
  next.reactor.batteryActiveTurns = POWER_HARDWARE_DEFS.batteries.durationTurns;
  if (next.activeEncounter) {
    next.reactor.batteryUsedThisCombat = true;
    next.activeEncounter.log.unshift(
      `RESERVE BATTERIES ENGAGED! +${POWER_HARDWARE_DEFS.batteries.bonusPower} Bonus Power online for ${POWER_HARDWARE_DEFS.batteries.durationTurns} turns!`,
    );
  } else {
    next.logs.unshift(
      makeLog(
        next.turn,
        'cyan',
        `Reserve Batteries discharged: +${POWER_HARDWARE_DEFS.batteries.bonusPower} Power available for ${POWER_HARDWARE_DEFS.batteries.durationTurns} cycles.`,
      ),
    );
  }
  return {next, ok: true};
}

// ============================================================================
// WEAPON HARDPOINT EQUIP / UNEQUIP / SELL (SHIP LOADOUT)
// ============================================================================

export function equipWeaponFromCargo(
  prev: ExpeditionState,
  instanceId: string,
  hardpointId: string,
): {next: ExpeditionState; ok: boolean} {
  const next = cloneState(prev);
  const cargoIdx = next.weaponCargo.findIndex((w) => w.instanceId === instanceId);
  const hp = next.hardpoints.find((h) => h.id === hardpointId);
  if (cargoIdx < 0 || !hp) return {next: prev, ok: false};

  const incoming = next.weaponCargo[cargoIdx];
  const def = getWeaponDef(incoming.weaponId);
  if (!canFitWeaponInHardpoint(def.size, hp.size)) {
    return {next: prev, ok: false};
  }

  // Remove from cargo
  next.weaponCargo.splice(cargoIdx, 1);

  // Move any currently mounted weapon back to cargo
  if (hp.weapon) {
    next.weaponCargo.push(hp.weapon);
  }

  hp.weapon = incoming;
  hp.powered = false;

  // Auto-power if enough reserve power is available
  const cost = getEffectiveWeaponStats(incoming).powerCost;
  const bd = getReactorBreakdown(next);
  const spareWpn = Math.max(
    0,
    next.powerAllocation.weapons - getPoweredWeaponsCost(next),
  );
  const extraNeed = Math.max(0, cost - spareWpn);
  if (extraNeed <= bd.availablePower) {
    next.powerAllocation.weapons += extraNeed;
    hp.powered = true;
  }

  // Ensure ship can hold ammo for newly mounted weapon
  ensureAmmoCapacityForWeapon(next, incoming.weaponId);
  reconcilePowerAllocation(next);
  next.logs.unshift(
    makeLog(
      next.turn,
      'cyan',
      `Mounted ${def.name} onto ${HARDPOINT_SIZE_META[hp.size].label} hardpoint${hp.powered ? ' (ONLINE)' : ' (OFFLINE — allocate power)'}.`,
    ),
  );
  return {next, ok: true};
}

export function unequipWeaponToCargo(
  prev: ExpeditionState,
  hardpointId: string,
): {next: ExpeditionState; ok: boolean} {
  const next = cloneState(prev);
  const hp = next.hardpoints.find((h) => h.id === hardpointId);
  if (!hp || !hp.weapon) return {next: prev, ok: false};

  const removed = hp.weapon;
  hp.weapon = null;
  hp.powered = false;
  next.weaponCargo.push(removed);
  next.powerAllocation.weapons = getPoweredWeaponsCost(next);
  reconcilePowerAllocation(next);
  return {next, ok: true};
}

export function sellWeaponFromCargo(
  prev: ExpeditionState,
  instanceId: string,
): {next: ExpeditionState; ok: boolean; value: number} {
  const curNode = prev.map.nodes.find((n) => n.id === prev.currentNodeId);
  if (!curNode || curNode.type !== 'station') {
    return {next: prev, ok: false, value: 0};
  }
  const next = cloneState(prev);
  const idx = next.weaponCargo.findIndex((w) => w.instanceId === instanceId);
  if (idx < 0) return {next: prev, ok: false, value: 0};
  const [sold] = next.weaponCargo.splice(idx, 1);
  const value = getWeaponSellPrice(sold);
  next.resources.scrap += value;
  next.logs.unshift(
    makeLog(
      next.turn,
      'amber',
      `Sold ${getWeaponDef(sold.weaponId).name} for +${value} Scrap.`,
    ),
  );
  return {next, ok: true, value};
}

export function ensureAmmoCapacityForWeapon(
  state: ExpeditionState,
  weaponId: string,
): void {
  const def = getWeaponDef(weaponId);
  if (def.ammoType === 'missiles' && state.resources.maxMissiles < 12) {
    state.resources.maxMissiles = 12;
  } else if (def.ammoType === 'torpedoes' && state.resources.maxTorpedoes < 10) {
    state.resources.maxTorpedoes = 10;
  } else if (def.ammoType === 'void_bombs' && (state.resources.maxVoidBombs ?? 0) < 5) {
    state.resources.maxVoidBombs = 5;
  } else if (def.ammoType === 'cannon' && state.resources.maxCannonAmmo < 36) {
    state.resources.maxCannonAmmo = 36;
  } else if (def.ammoType === 'drone_parts' && state.resources.maxDroneParts < 8) {
    state.resources.maxDroneParts = 8;
  }
}

// ============================================================================
// STATION "WEAPONS & SYSTEMS" MARKET STOCK & TRANSACTIONS
// ============================================================================

export function generateStationMarketStock(
  seed: string,
  sector: number,
  nodeId: string,
  visitTurn: number,
  stationType: StationTypeId,
): StationMarketStock {
  const rng = createRng(`${seed}:mkt:s${sector}:${nodeId}:t${visitTurn}`);

  const militaryPool = [
    'heavy_laser',
    'mass_driver',
    'flak_cannon',
    'breach_torpedo',
    'swarm_missiles',
    'light_missile_pod',
    'point_defense_turret',
    'burst_laser',
  ];
  const researchPool = [
    'cutting_beam',
    'lance_beam',
    'ion_blaster',
    'heavy_ion_cannon',
    'scrambler',
    'pulse_laser',
  ];
  const frontierPool = [
    'swarm_missiles',
    'flak_cannon',
    'light_missile_pod',
    'burst_laser',
    'scrambler',
    'heavy_laser',
    'breach_torpedo',
  ];
  const tradePool = [
    'pulse_laser',
    'burst_laser',
    'cutting_beam',
    'light_missile_pod',
    'flak_cannon',
    'point_defense_turret',
    'ion_blaster',
  ];

  const primaryPool =
    stationType === 'military_outpost'
      ? militaryPool
      : stationType === 'research_station'
        ? researchPool
        : stationType === 'frontier_haven'
          ? frontierPool
          : tradePool;

  const pickedIds = rng.shuffle([...primaryPool]).slice(0, 4);
  const priceMult =
    stationType === 'frontier_haven'
      ? 0.92
      : stationType === 'military_outpost'
        ? 1.05
        : 1.0;

  const weapons: StationWeaponStockItem[] = pickedIds.map((wid, i) => {
    const def = getWeaponDef(wid);
    return {
      stockId: `stwpn_${nodeId}_${visitTurn}_${i}_${wid}`,
      weaponId: wid,
      price: Math.max(16, Math.round(def.price * priceMult)),
      sold: false,
    };
  });

  // Dedicated weighted drone bay stock across all 12 drone types!
  const dronePoolByStation: Record<StationTypeId, string[]> = {
    research_station: [
      'ion_drone',
      'hacking_drone',
      'mender_drone',
      'scout_drone',
      'repair_drone',
      'stealth_drone',
    ],
    military_outpost: [
      'combat_drone',
      'heavy_combat_drone',
      'defense_drone',
      'light_combat_drone',
      'ion_drone',
    ],
    mining_colony: [
      'mining_drone',
      'salvage_drone',
      'repair_drone',
      'light_combat_drone',
      'defense_drone',
      'combat_drone',
    ],
    frontier_haven: [
      'salvage_drone',
      'mining_drone',
      'light_combat_drone',
      'stealth_drone',
      'hacking_drone',
      'combat_drone',
    ],
    trade_hub: [
      'salvage_drone',
      'mining_drone',
      'light_combat_drone',
      'combat_drone',
      'defense_drone',
      'repair_drone',
      'scout_drone',
    ],
  };
  const pickedDrones = rng.shuffle([...dronePoolByStation[stationType]]).slice(0, 4);
  const drones: StationWeaponStockItem[] = pickedDrones.map((did, i) => {
    const def = getWeaponDef(did);
    return {
      stockId: `stdrn_${nodeId}_${visitTurn}_${i}_${did}`,
      weaponId: did,
      price: Math.max(18, Math.round(def.price * priceMult)),
      sold: false,
    };
  });

  // Frontier Havens carry a rare Black-Market Exotic chance (35% S1, 55% S2+)!
  if (
    stationType === 'frontier_haven' &&
    rng.chance(sector >= 2 ? 0.55 : 0.35)
  ) {
    const exoticId = rng.pick(EXOTIC_WEAPON_IDS);
    const exDef = getWeaponDef(exoticId);
    weapons.push({
      stockId: `stwpn_exotic_${nodeId}_${visitTurn}_${exoticId}`,
      weaponId: exoticId,
      price: Math.round(exDef.price * 1.05),
      sold: false,
      isBlackMarket: true,
    });
  }

  // Reactor Types in stock (never Salvaged Alien Core!)
  const reactors: ReactorTypeId[] = ['standard_fusion', 'overclocked_core'];
  if (stationType === 'military_outpost' || stationType === 'trade_hub') {
    reactors.push('military_grade');
  }
  if (
    (sector >= 2 &&
      (stationType === 'military_outpost' ||
        stationType === 'research_station')) ||
    (stationType === 'frontier_haven' && sector >= 3)
  ) {
    reactors.push('antimatter_reactor');
  }

  const allMods: WeaponModId[] = [
    'targeting_computer',
    'capacitor',
    'armor_piercing',
    'efficient_coils',
  ];
  const mods = rng.shuffle(allMods).slice(0, 3);

  const sellsVoidBombs =
    stationType === 'military_outpost' || stationType === 'frontier_haven';
  const voidBombPrice = stationType === 'frontier_haven' ? 34 : 38;
  const sellsTorpedoes =
    stationType === 'military_outpost' ||
    stationType === 'trade_hub' ||
    stationType === 'frontier_haven';

  return {
    nodeId,
    weapons,
    drones,
    reactors,
    mods,
    allowHardpointUpgrade: stationType === 'military_outpost',
    sellsVoidBombs,
    voidBombPrice,
    sellsTorpedoes,
    hackingStock: generateStationHackingStock(
      seed,
      sector,
      nodeId,
      visitTurn,
      stationType,
    ),
  };
}

export function buyWeaponFromStation(
  prev: ExpeditionState,
  stockId: string,
): {next: ExpeditionState; ok: boolean; autoMounted: boolean} {
  const stock = prev.stationMarketStock;
  if (!stock) return {next: prev, ok: false, autoMounted: false};
  const fromWeapons = stock.weapons.find((w) => w.stockId === stockId && !w.sold);
  const fromDrones = (stock.drones ?? []).find(
    (w) => w.stockId === stockId && !w.sold,
  );
  const item = fromWeapons ?? fromDrones;
  if (!item || prev.resources.scrap < item.price) {
    return {next: prev, ok: false, autoMounted: false};
  }

  const next = cloneState(prev);
  const nextItem =
    next.stationMarketStock!.weapons.find((w) => w.stockId === stockId) ??
    (next.stationMarketStock!.drones ?? []).find((w) => w.stockId === stockId)!;
  nextItem.sold = true;
  next.resources.scrap -= item.price;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += item.price;

  const def = getWeaponDef(item.weaponId);
  const salt = `${next.turn}_${Math.random().toString(36).slice(2, 6)}`;

  if (def.isDrone) {
    const added = addDroneToShip(next, item.weaponId, salt, 1);
    reconcilePowerAllocation(next);
    const destText =
      added.destination === 'hold'
        ? 'Loaded into Drone Hold!'
        : added.destination === 'hardpoint'
          ? 'Mounted on empty weapon hardpoint!'
          : 'Stored in Weapon Cargo Hold.';
    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        `Purchased ${def.name} (-${item.price} Scrap) → ${destText}`,
      ),
    );
    return {next, ok: true, autoMounted: added.destination !== 'cargo'};
  }

  const inst = createWeaponInstance(item.weaponId, salt);
  ensureAmmoCapacityForWeapon(next, item.weaponId);

  // Auto-mount if an empty compatible hardpoint exists, otherwise store in Weapon Cargo!
  const emptyCompatible = next.hardpoints.find(
    (hp) => !hp.weapon && canFitWeaponInHardpoint(def.size, hp.size),
  );
  let autoMounted = false;
  if (emptyCompatible) {
    emptyCompatible.weapon = inst;
    const cost = getEffectiveWeaponStats(inst).powerCost;
    const bd = getReactorBreakdown(next);
    const spareWpn = Math.max(
      0,
      next.powerAllocation.weapons - getPoweredWeaponsCost(next),
    );
    const extraNeed = Math.max(0, cost - spareWpn);
    if (extraNeed <= bd.availablePower) {
      next.powerAllocation.weapons += extraNeed;
      emptyCompatible.powered = true;
    } else {
      emptyCompatible.powered = false;
    }
    autoMounted = true;
  } else {
    next.weaponCargo.push(inst);
  }

  reconcilePowerAllocation(next);
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Purchased ${def.name} (-${item.price} Scrap) → ${autoMounted ? 'Mounted on empty hardpoint!' : 'Stored in Weapon Cargo Hold.'}`,
    ),
  );
  return {next, ok: true, autoMounted};
}

export function sellDroneFromHold(
  prev: ExpeditionState,
  instanceId: string,
): {next: ExpeditionState; ok: boolean; value: number} {
  const curNode = prev.map.nodes.find((n) => n.id === prev.currentNodeId);
  if (!curNode || curNode.type !== 'station') {
    return {next: prev, ok: false, value: 0};
  }
  if (isScoutDroneOutOnMission(prev, instanceId)) {
    return {next: prev, ok: false, value: 0};
  }
  if (prev.droneSystems?.deployedOutOfCombatIds?.includes(instanceId)) {
    const rec = recallDroneOutOfCombat(prev, instanceId);
    if (rec.ok) {
      return sellDroneFromHold(rec.next, instanceId);
    }
  }
  const next = cloneState(prev);
  const hold = next.droneSystems?.droneHold ?? [];
  const idx = hold.findIndex((d) => d.instanceId === instanceId);
  if (idx < 0) return {next: prev, ok: false, value: 0};
  const [sold] = hold.splice(idx, 1);
  const value = getWeaponSellPrice(sold);
  next.resources.scrap += value;
  next.logs.unshift(
    makeLog(
      next.turn,
      'amber',
      `Sold ${getWeaponDef(sold.weaponId).name} from Drone Hold for +${value} Scrap.`,
    ),
  );
  return {next, ok: true, value};
}

export function buyDroneControlUnit(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  const ds = prev.droneSystems ?? createInitialDroneSystems(prev.shipId);
  const curLvl = ds.controlUnitLevel ?? 0;
  if (curLvl >= DRONE_UPGRADE_DEFS.drone_control_unit.maxLevel) {
    return {next: prev, ok: false};
  }
  const nextLvl = (curLvl + 1) as 1 | 2 | 3;
  const cost = DRONE_UPGRADE_DEFS.drone_control_unit.costs[nextLvl];
  if (prev.resources.scrap < cost) return {next: prev, ok: false};

  const next = cloneState(prev);
  if (!next.droneSystems) {
    next.droneSystems = createInitialDroneSystems(next.shipId);
  }
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.droneSystems.controlUnitLevel = nextLvl;
  next.resources.maxDroneParts = Math.max(10, next.resources.maxDroneParts);
  next.score += 130;
  if (!Array.isArray(next.upgradeHistory)) next.upgradeHistory = [];
  next.upgradeHistory.push({
    sector: next.sector,
    turn: next.turn,
    name: 'Drone Control Unit',
    level: nextLvl,
    cost,
  });
  const newBays = getMaxDroneBays(next);
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Installed Drone Control Unit Lv.${nextLvl} (${newBays} simultaneous Drone Bays online, -${cost} Scrap)!`,
    ),
  );
  return {next, ok: true};
}

export function buyDroneLinkAugmentor(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  const ds = prev.droneSystems ?? createInitialDroneSystems(prev.shipId);
  const cost = DRONE_UPGRADE_DEFS.drone_link_augmentor.price;
  if (ds.hasLinkAugmentor || prev.resources.scrap < cost) {
    return {next: prev, ok: false};
  }
  const next = cloneState(prev);
  if (!next.droneSystems) {
    next.droneSystems = createInitialDroneSystems(next.shipId);
  }
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.droneSystems.hasLinkAugmentor = true;
  next.score += 130;
  if (!Array.isArray(next.upgradeHistory)) next.upgradeHistory = [];
  next.upgradeHistory.push({
    sector: next.sector,
    turn: next.turn,
    name: 'Drone Link Augmentor',
    level: 1,
    cost,
  });
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Installed Drone Link Augmentor (+15% Drone Accuracy & +35% Drone Hull, -${cost} Scrap)!`,
    ),
  );
  return {next, ok: true};
}

export function buyBayExpansion(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  const ds = prev.droneSystems ?? createInitialDroneSystems(prev.shipId);
  const curLvl = ds.bayExpansionLevel ?? 0;
  if (curLvl >= DRONE_UPGRADE_DEFS.bay_expansion.maxLevel) {
    return {next: prev, ok: false};
  }
  const nextLvl = (curLvl + 1) as 1 | 2;
  const cost = DRONE_UPGRADE_DEFS.bay_expansion.costs[nextLvl];
  if (prev.resources.scrap < cost) return {next: prev, ok: false};

  const next = cloneState(prev);
  if (!next.droneSystems) {
    next.droneSystems = createInitialDroneSystems(next.shipId);
  }
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.droneSystems.bayExpansionLevel = nextLvl;
  next.score += 105;
  if (!Array.isArray(next.upgradeHistory)) next.upgradeHistory = [];
  next.upgradeHistory.push({
    sector: next.sector,
    turn: next.turn,
    name: 'Bay Expansion',
    level: nextLvl,
    cost,
  });
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Installed Bay Expansion Lv.${nextLvl} (Drone Hold expanded to ${getMaxDroneHoldCapacity(next)} slots, -${cost} Scrap)!`,
    ),
  );
  return {next, ok: true};
}

export type AmmoPurchaseKind =
  | 'missiles'
  | 'torpedoes'
  | 'void_bombs'
  | 'cannon'
  | 'drone_parts';

export const STATION_AMMO_PACKS: Record<
  AmmoPurchaseKind,
  {label: string; amount: number; cost: number; short: string}
> = {
  missiles: {label: '+4 Missiles', amount: 4, cost: 10, short: 'MSL'},
  torpedoes: {label: '+2 Torpedoes', amount: 2, cost: 16, short: 'TORP'},
  void_bombs: {label: '+1 Void Bomb', amount: 1, cost: 36, short: 'VBMB'},
  cannon: {label: '+18 Cannon Ammo', amount: 18, cost: 8, short: 'AMMO'},
  drone_parts: {label: '+2 Drone Parts', amount: 2, cost: 12, short: 'DRN'},
};

export function buyAmmoFromStation(
  prev: ExpeditionState,
  kind: AmmoPurchaseKind,
): {next: ExpeditionState; ok: boolean} {
  const pack = STATION_AMMO_PACKS[kind];
  const curNode = prev.map.nodes.find((n) => n.id === prev.currentNodeId);
  const stType = curNode?.stationType ?? 'trade_hub';

  // Void Bombs ONLY sold at Military Outposts & Frontier/Black-Market Havens!
  if (
    kind === 'void_bombs' &&
    stType !== 'military_outpost' &&
    stType !== 'frontier_haven'
  ) {
    return {next: prev, ok: false};
  }
  // Torpedoes sold at Military Outposts, Trade Hubs & Frontier Havens
  if (kind === 'torpedoes' && stType === 'research_station') {
    return {next: prev, ok: false};
  }

  const effectiveCost =
    kind === 'void_bombs'
      ? prev.stationMarketStock?.voidBombPrice ??
        (stType === 'frontier_haven' ? 34 : 38)
      : pack.cost;

  if (prev.resources.scrap < effectiveCost) return {next: prev, ok: false};

  const next = cloneState(prev);
  // Ensure capacity is unlocked when buying any ordnance type
  if (kind === 'missiles') {
    next.resources.maxMissiles = Math.max(12, next.resources.maxMissiles);
    if (next.resources.missiles >= next.resources.maxMissiles) {
      return {next: prev, ok: false};
    }
    next.resources.missiles = Math.min(
      next.resources.maxMissiles,
      next.resources.missiles + pack.amount,
    );
  } else if (kind === 'torpedoes') {
    next.resources.maxTorpedoes = Math.max(10, next.resources.maxTorpedoes);
    if (next.resources.torpedoes >= next.resources.maxTorpedoes) {
      return {next: prev, ok: false};
    }
    next.resources.torpedoes = Math.min(
      next.resources.maxTorpedoes,
      next.resources.torpedoes + pack.amount,
    );
  } else if (kind === 'void_bombs') {
    next.resources.maxVoidBombs = Math.max(5, next.resources.maxVoidBombs ?? 0);
    const curBombs = next.resources.voidBombs ?? 0;
    if (curBombs >= next.resources.maxVoidBombs) {
      return {next: prev, ok: false};
    }
    next.resources.voidBombs = Math.min(
      next.resources.maxVoidBombs,
      curBombs + pack.amount,
    );
  } else if (kind === 'cannon') {
    next.resources.maxCannonAmmo = Math.max(36, next.resources.maxCannonAmmo);
    if (next.resources.cannonAmmo >= next.resources.maxCannonAmmo) {
      return {next: prev, ok: false};
    }
    next.resources.cannonAmmo = Math.min(
      next.resources.maxCannonAmmo,
      next.resources.cannonAmmo + pack.amount,
    );
  } else {
    next.resources.maxDroneParts = Math.max(8, next.resources.maxDroneParts);
    if (next.resources.droneParts >= next.resources.maxDroneParts) {
      return {next: prev, ok: false};
    }
    next.resources.droneParts = Math.min(
      next.resources.maxDroneParts,
      next.resources.droneParts + pack.amount,
    );
  }

  next.resources.scrap -= effectiveCost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += effectiveCost;
  next.logs.unshift(
    makeLog(
      next.turn,
      'cyan',
      `Station Ordnance: ${pack.label} (-${effectiveCost} Scrap).`,
    ),
  );
  return {next, ok: true};
}

export function upgradeReactorLevel(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  const curLvl = prev.reactor?.level ?? 0;
  if (curLvl >= MAX_REACTOR_LEVEL) return {next: prev, ok: false};
  const cost = getReactorUpgradeCost(curLvl);
  if (prev.resources.scrap < cost) return {next: prev, ok: false};

  const next = cloneState(prev);
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.reactor.level = curLvl + 1;
  next.score += 110;
  if (!Array.isArray(next.upgradeHistory)) next.upgradeHistory = [];
  next.upgradeHistory.push({
    sector: next.sector,
    turn: next.turn,
    name: 'Reactor Output',
    level: next.reactor.level,
    cost,
  });
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Reactor Output upgraded (+1 Power, Lv.+${next.reactor.level}/${MAX_REACTOR_LEVEL}, -${cost} Scrap).`,
    ),
  );
  return {next, ok: true};
}

export function buyReactorType(
  prev: ExpeditionState,
  reactorTypeId: ReactorTypeId,
): {next: ExpeditionState; ok: boolean} {
  const def = REACTOR_TYPES[reactorTypeId];
  if (!def || def.shopTier === 'event_only') return {next: prev, ok: false};
  if (prev.reactor?.type === reactorTypeId) return {next: prev, ok: false};
  if (prev.resources.scrap < def.price) return {next: prev, ok: false};

  const next = cloneState(prev);
  next.resources.scrap -= def.price;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += def.price;
  next.reactor.type = reactorTypeId;
  reconcilePowerAllocation(next);
  next.score += 130;
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Installed ${def.name} Reactor (${def.bonusPower >= 0 ? `+${def.bonusPower}` : def.bonusPower} PWR, -${def.price} Scrap).`,
    ),
  );
  return {next, ok: true};
}

export function buyPowerHardware(
  prev: ExpeditionState,
  hardware: 'batteries' | 'relays',
): {next: ExpeditionState; ok: boolean} {
  const def = POWER_HARDWARE_DEFS[hardware];
  if (hardware === 'batteries' && prev.reactor?.hasBatteries) {
    return {next: prev, ok: false};
  }
  if (hardware === 'relays' && prev.reactor?.hasPowerRelays) {
    return {next: prev, ok: false};
  }
  if (prev.resources.scrap < def.price) return {next: prev, ok: false};

  const next = cloneState(prev);
  next.resources.scrap -= def.price;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += def.price;
  if (hardware === 'batteries') {
    next.reactor.hasBatteries = true;
  } else {
    next.reactor.hasPowerRelays = true;
  }
  next.score += 120;
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Installed ${def.name} (-${def.price} Scrap)! ${def.summary}`,
    ),
  );
  return {next, ok: true};
}

export function canUpgradeHardpointsHere(state: ExpeditionState): boolean {
  const cur = state.map.nodes.find((n) => n.id === state.currentNodeId);
  if (!cur) return false;
  if (cur.type === 'station' && cur.stationType === 'military_outpost') {
    return true;
  }
  if (cur.type === 'shipyard' && cur.shipyardSecured) {
    return true;
  }
  return false;
}

export function getMaxHardpointsForShip(state: ExpeditionState): number {
  const baseCount = getBaseHardpointLayout(
    state.shipId,
    state.modularDesign,
  ).sizes.length;
  return Math.min(5, baseCount + 1);
}

export function upgradeHardpointSize(
  prev: ExpeditionState,
  hardpointId: string,
): {next: ExpeditionState; ok: boolean} {
  if (!canUpgradeHardpointsHere(prev)) return {next: prev, ok: false};
  const target = prev.hardpoints.find((h) => h.id === hardpointId);
  if (!target || target.size === 'heavy' || target.size === 'bomb') {
    return {next: prev, ok: false};
  }
  const cost = HARDPOINT_SIZE_META[target.size].upgradeCost;
  if (!cost || prev.resources.scrap < cost) return {next: prev, ok: false};

  const next = cloneState(prev);
  const hp = next.hardpoints.find((h) => h.id === hardpointId)!;
  const nextSize: HardpointSize = hp.size === 'light' ? 'medium' : 'heavy';
  hp.size = nextSize;
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.score += 120;
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Upgraded Hardpoint to ${HARDPOINT_SIZE_META[nextSize].label.toUpperCase()} mount (-${cost} Scrap)!`,
    ),
  );
  return {next, ok: true};
}

export function installExtraHardpoint(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  if (!canUpgradeHardpointsHere(prev)) return {next: prev, ok: false};
  const cap = getMaxHardpointsForShip(prev);
  if (prev.hardpoints.length >= cap) return {next: prev, ok: false};
  const cost = 48;
  if (prev.resources.scrap < cost) return {next: prev, ok: false};

  const next = cloneState(prev);
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.hardpoints.push({
    id: `hp_${next.hardpoints.length}_${next.turn}`,
    size: 'light',
    weapon: null,
    powered: false,
  });
  next.score += 150;
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Installed Extra Light Weapon Hardpoint (${next.hardpoints.length}/${cap}, -${cost} Scrap)!`,
    ),
  );
  return {next, ok: true};
}

export function findOwnedWeapon(
  state: ExpeditionState,
  instanceId: string,
): {weapon: OwnedWeaponInstance; hardpoint: WeaponHardpoint | null} | null {
  for (const hp of state.hardpoints) {
    if (hp.weapon?.instanceId === instanceId) {
      return {weapon: hp.weapon, hardpoint: hp};
    }
  }
  const holdDrone = (state.droneSystems?.droneHold ?? []).find(
    (d) => d.instanceId === instanceId,
  );
  if (holdDrone) return {weapon: holdDrone, hardpoint: null};
  const cargo = state.weaponCargo.find((w) => w.instanceId === instanceId);
  if (cargo) return {weapon: cargo, hardpoint: null};
  return null;
}

export function upgradeOwnedWeapon(
  prev: ExpeditionState,
  instanceId: string,
): {next: ExpeditionState; ok: boolean} {
  const found = findOwnedWeapon(prev, instanceId);
  if (!found || found.weapon.tier >= 3) return {next: prev, ok: false};
  const cost = getWeaponUpgradeCost(found.weapon.weaponId, found.weapon.tier);
  if (!cost || prev.resources.scrap < cost) return {next: prev, ok: false};

  const next = cloneState(prev);
  const nextFound = findOwnedWeapon(next, instanceId)!;
  nextFound.weapon.tier = (nextFound.weapon.tier + 1) as 2 | 3;
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.score += 110;
  const def = getWeaponDef(nextFound.weapon.weaponId);
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Upgraded ${def.name} to Mk ${nextFound.weapon.tier === 3 ? 'III' : 'II'} (-${cost} Scrap)!`,
    ),
  );
  return {next, ok: true};
}

export function installWeaponMod(
  prev: ExpeditionState,
  instanceId: string,
  modId: WeaponModId,
): {next: ExpeditionState; ok: boolean} {
  const modDef = WEAPON_MODS[modId];
  const found = findOwnedWeapon(prev, instanceId);
  if (!modDef || !found) return {next: prev, ok: false};
  if (found.weapon.mod === modId) return {next: prev, ok: false};
  if (prev.resources.scrap < modDef.price) return {next: prev, ok: false};

  const next = cloneState(prev);
  const nextFound = findOwnedWeapon(next, instanceId)!;
  nextFound.weapon.mod = modId;
  next.resources.scrap -= modDef.price;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += modDef.price;
  reconcilePowerAllocation(next);
  next.score += 90;
  const def = getWeaponDef(nextFound.weapon.weaponId);
  next.logs.unshift(
    makeLog(
      next.turn,
      'cyan',
      `Installed ${modDef.name} mod on ${def.name} (-${modDef.price} Scrap)!`,
    ),
  );
  return {next, ok: true};
}
