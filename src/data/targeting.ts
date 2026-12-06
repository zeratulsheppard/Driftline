import type {
  ActiveEncounter,
  CombatEnemy,
  CombatSubsystem,
  ExpeditionState,
} from '../../game/types';
import {getPoweredSensorLevel} from '../../game/exitSignal';
import {getWeaponsCrewBonus} from '../../game/reactorAndWeapons';
import {getEnemyTemplate, resolveEnemyTemplateId} from './encounters';
import {computeModularDesignStats} from './modularShip';
import {getShipStanceDef} from './shipModes';
import {
  getEffectiveWeaponStats,
  getWeaponDef,
  OwnedWeaponInstance,
  WeaponDef,
} from './weapons';

// ============================================================================
// PART B: DATA-DRIVEN PER-WEAPON TARGETING RULES, HIT CHANCE & SMART WARNINGS
// ============================================================================

export type InternalSystemId =
  | 'weapons'
  | 'shields'
  | 'engines'
  | 'sensors'
  | 'reactor'
  | 'crew'
  | 'drone_control';

export type TargetableSystemId = InternalSystemId | 'hull';

export type TargetingMode = 'focus' | 'manual' | 'auto';

export type TargetKind =
  | 'ship'
  | 'system'
  | 'incoming'
  | 'enemy_drone'
  | 'area';

export type WeaponLineStyle = 'direct' | 'missile' | 'beam' | 'ion' | 'area';

export interface EnemySystemStatus {
  hp: number;
  maxHp: number;
  disabledTurns: number;
  ionTurns: number;
}

export interface ActiveEnemyDrone {
  id: string;
  ownerEnemyId: string;
  droneId: 'light_combat_drone' | 'combat_drone' | 'ion_drone' | 'defense_drone';
  name: string;
  hull: number;
  maxHull: number;
  attack: number;
  isIon: boolean;
  destroyed: boolean;
}

export interface IncomingThreat {
  id: string;
  ownerEnemyId: string;
  ownerName: string;
  kind: 'incoming_missile' | 'incoming_torpedo' | 'incoming_drone';
  label: string;
  damage: number;
  targetPlayerSystem: TargetableSystemId;
  intercepted: boolean;
  interceptedBy?: string;
}

export interface WeaponTargetAssignment {
  sourceId: string; // hardpointId or activeDrone instanceId
  mode: TargetingMode;
  targetKind: TargetKind;
  enemyId?: string | null;
  systemId?: TargetableSystemId;
  threatId?: string | null;
  retargetDelay: number; // 0 or 1 turn penalty when retargeting mid-charge
}

export interface SystemMetaInfo {
  id: TargetableSystemId;
  label: string;
  short: string;
  color: string;
  effectOnDisable: string;
}

export const INTERNAL_SYSTEM_ORDER: InternalSystemId[] = [
  'weapons',
  'shields',
  'engines',
  'sensors',
  'reactor',
  'crew',
  'drone_control',
];

export const TARGETABLE_SYSTEM_ORDER: TargetableSystemId[] = [
  'hull',
  ...INTERNAL_SYSTEM_ORDER,
];

export const SYSTEM_TARGET_META: Record<TargetableSystemId, SystemMetaInfo> = {
  hull: {
    id: 'hull',
    label: 'Hull',
    short: 'HULL',
    color: '#cbd5e1',
    effectOnDisable: 'Direct structural hull damage; destroys vessel at 0 HP.',
  },
  weapons: {
    id: 'weapons',
    label: 'Weapons',
    short: 'WPN',
    color: '#f43f5e',
    effectOnDisable: 'Locks enemy weapon volleys & Point Defense offline.',
  },
  shields: {
    id: 'shields',
    label: 'Shields',
    short: 'SHD',
    color: '#38bdf8',
    effectOnDisable: 'Collapses active deflector layers & halts shield recharge.',
  },
  engines: {
    id: 'engines',
    label: 'Engines',
    short: 'ENG',
    color: '#f59e0b',
    effectOnDisable: 'Drops enemy Evasion to 0% & boosts player Retreat +15–25%.',
  },
  sensors: {
    id: 'sensors',
    label: 'Sensors',
    short: 'SNS',
    color: '#22d3ee',
    effectOnDisable: 'Cuts enemy weapon accuracy by -25% and disrupts target lock.',
  },
  reactor: {
    id: 'reactor',
    label: 'Reactor',
    short: 'RCT',
    color: '#facc15',
    effectOnDisable: 'Triggers +2 overload hull dmg and blocks shield recharge.',
  },
  crew: {
    id: 'crew',
    label: 'Crew',
    short: 'CRW',
    color: '#34d399',
    effectOnDisable: 'Disrupts crew stations: -15% enemy accuracy & slower reload.',
  },
  drone_control: {
    id: 'drone_control',
    label: 'Drone Control',
    short: 'DRN',
    color: '#a78bfa',
    effectOnDisable: 'Jams/shuts down enemy active combat & defense drones.',
  },
};

export type TargetingIconId =
  | 'target_enemy_ship'
  | 'target_weapons'
  | 'target_shields'
  | 'target_engines'
  | 'target_sensors'
  | 'target_reactor'
  | 'target_crew'
  | 'target_drone_control'
  | 'target_hull'
  | 'target_incoming_missile'
  | 'target_incoming_torpedo'
  | 'target_incoming_drone'
  | 'target_enemy_drone';

export const TARGETING_ICON_META: Record<
  TargetingIconId,
  {id: TargetingIconId; name: string; shortName: string; color: string; description: string}
> = {
  target_enemy_ship: {
    id: 'target_enemy_ship',
    name: 'Enemy Ship Target',
    shortName: 'Enemy Ship',
    color: '#ef4444',
    description: 'Primary hostile vessel lock reticle for multi-ship combat.',
  },
  target_weapons: {
    id: 'target_weapons',
    name: 'Weapons System',
    shortName: 'Weapons',
    color: '#f43f5e',
    description: 'Target enemy offensive batteries and point defense mounts.',
  },
  target_shields: {
    id: 'target_shields',
    name: 'Shields System',
    shortName: 'Shields',
    color: '#38bdf8',
    description: 'Target enemy deflector emitters to strip & lock shields.',
  },
  target_engines: {
    id: 'target_engines',
    name: 'Engines System',
    shortName: 'Engines',
    color: '#f59e0b',
    description: 'Target enemy thrusters to eliminate evasion & aid retreat.',
  },
  target_sensors: {
    id: 'target_sensors',
    name: 'Sensors System',
    shortName: 'Sensors',
    color: '#22d3ee',
    description: 'Target enemy telemetry array to degrade hostile accuracy.',
  },
  target_reactor: {
    id: 'target_reactor',
    name: 'Reactor Core',
    shortName: 'Reactor',
    color: '#facc15',
    description: 'Target enemy fusion core for overload hull damage.',
  },
  target_crew: {
    id: 'target_crew',
    name: 'Crew Quarters',
    shortName: 'Crew',
    color: '#34d399',
    description: 'Target enemy bridge & crew decks to disrupt efficiency.',
  },
  target_drone_control: {
    id: 'target_drone_control',
    name: 'Drone Control',
    shortName: 'Drone Ctrl',
    color: '#a78bfa',
    description: 'Target enemy drone bays to shut down hostile drones.',
  },
  target_hull: {
    id: 'target_hull',
    name: 'Hull Structure',
    shortName: 'Hull',
    color: '#cbd5e1',
    description: 'Target main hull superstructure for direct structural damage.',
  },
  target_incoming_missile: {
    id: 'target_incoming_missile',
    name: 'Incoming Missile',
    shortName: 'Inc. Missile',
    color: '#fb923c',
    description: 'Telegraphed hostile missile — intercept with PD, Flak, or Defense Drone.',
  },
  target_incoming_torpedo: {
    id: 'target_incoming_torpedo',
    name: 'Incoming Torpedo',
    shortName: 'Inc. Torpedo',
    color: '#f43f5e',
    description: 'Heavy shield-ignoring torpedo threat — high-priority intercept.',
  },
  target_incoming_drone: {
    id: 'target_incoming_drone',
    name: 'Incoming Drone',
    shortName: 'Inc. Drone',
    color: '#a3e635',
    description: 'Incoming hostile attack drone sweep — intercept mid-flight.',
  },
  target_enemy_drone: {
    id: 'target_enemy_drone',
    name: 'Active Enemy Drone',
    shortName: 'Enemy Drone',
    color: '#ef4444',
    description: 'Deployed hostile drone orbiting an enemy carrier — shoot down directly.',
  },
};

export const TARGETING_ICON_ORDER: TargetingIconId[] = [
  'target_enemy_ship',
  'target_weapons',
  'target_shields',
  'target_engines',
  'target_sensors',
  'target_reactor',
  'target_crew',
  'target_drone_control',
  'target_hull',
  'target_incoming_missile',
  'target_incoming_torpedo',
  'target_incoming_drone',
  'target_enemy_drone',
];

export interface WeaponTargetingCapability {
  freeSystemTargeting: boolean;
  isAreaWeapon: boolean;
  canInterceptIncoming: boolean;
  isPassiveInterceptOnly: boolean;
  canTargetEnemyDrones: boolean;
  isBeam: boolean;
  isIon: boolean;
  isMissileOrTorp: boolean;
  lineStyle: WeaponLineStyle;
  lineColor: string;
}

export function getWeaponTargetingCapability(
  def: WeaponDef,
): WeaponTargetingCapability {
  const isAreaWeapon = Boolean(def.isAoe || def.specialEffect === 'void_bomb_aoe');
  const isBeam = def.category === 'beam';
  const isIon = def.category === 'ion' || def.droneRole === 'ion';
  const isMissileOrTorp =
    def.category === 'missile' ||
    def.ammoType === 'missiles' ||
    def.ammoType === 'torpedoes';
  const canInterceptIncoming =
    def.specialEffect === 'point_defense' ||
    def.specialEffect === 'flak_intercept' ||
    def.droneRole === 'defense';
  const isPassiveInterceptOnly =
    def.specialEffect === 'point_defense' || def.droneRole === 'defense';
  const freeSystemTargeting =
    def.id === 'lancer_rail_cannon' ||
    def.id === 'mass_driver' ||
    def.id === 'tessera_dual_rails';

  let lineStyle: WeaponLineStyle = 'direct';
  let lineColor = '#38bdf8';
  if (isAreaWeapon) {
    lineStyle = 'area';
    lineColor = '#e879f9';
  } else if (isIon) {
    lineStyle = 'ion';
    lineColor = '#22d3ee';
  } else if (isBeam) {
    lineStyle = 'beam';
    lineColor = '#67e8f9';
  } else if (isMissileOrTorp) {
    lineStyle = 'missile';
    lineColor = '#fb923c';
  } else if (isPassiveInterceptOnly) {
    lineStyle = 'direct';
    lineColor = '#38bdf8';
  } else if (def.category === 'kinetic') {
    lineStyle = 'direct';
    lineColor = '#fbbf24';
  } else if (def.category === 'exotic') {
    lineStyle = 'beam';
    lineColor = '#f472b6';
  }

  return {
    freeSystemTargeting,
    isAreaWeapon,
    canInterceptIncoming,
    isPassiveInterceptOnly,
    canTargetEnemyDrones: !isAreaWeapon && !isPassiveInterceptOnly,
    isBeam,
    isIon,
    isMissileOrTorp,
    lineStyle,
    lineColor,
  };
}

/**
 * Checks whether the player can manually target specific enemy systems with a given weapon.
 * - Rail Cannons, Mass Drivers, and Shardwing Precision Stance can ALWAYS target any system freely.
 * - Other weapons require effective Sensors >= Lv.2 OR a Sensors officer with Science >= 3
 *   OR Specter / Tessera Oracle Electronics (which always read enemy systems clearly).
 */
export function canManuallyTargetSystems(
  exp: ExpeditionState,
  weaponDef: WeaponDef,
): {allowed: boolean; reason: string} {
  const cap = getWeaponTargetingCapability(weaponDef);
  if (cap.isAreaWeapon) {
    return {allowed: false, reason: 'Area weapon hits all hostile ships'};
  }
  if (cap.isPassiveInterceptOnly) {
    return {allowed: false, reason: 'Defensive weapon intercepts incoming threats'};
  }
  if (cap.freeSystemTargeting) {
    return {allowed: true, reason: 'Precision ballistic optics (Free System Lock)'};
  }
  if (exp.shipId === 'shardwing' && exp.activeStance === 'precision') {
    return {allowed: true, reason: 'Precision Stance (Free System Lock, 0 Retarget Delay)'};
  }
  if (
    exp.shipId === 'specter' ||
    (exp.shipId === 'tessera' && exp.modularDesign?.electronics === 'oracle')
  ) {
    return {allowed: true, reason: 'Deep-Scan EWAR Telemetry (Always Sees Enemy Systems)'};
  }
  const poweredSensors = getPoweredSensorLevel(exp);
  const shipBonus =
    exp.shipId === 'lancer' || exp.shipId === 'halcyon' ? 1 : 0;
  const effSensors = poweredSensors > 0 ? poweredSensors + shipBonus : 0;
  if (effSensors >= 2) {
    return {allowed: true, reason: `Sensors Lv.${effSensors} System Lock Online`};
  }
  const sensorCrew = exp.crew.find((c) => c.alive && c.station === 'sensors');
  if (sensorCrew && sensorCrew.skills.science >= 3) {
    return {
      allowed: true,
      reason: `${sensorCrew.name.split(' ')[0]} (Science ${sensorCrew.skills.science} on Sensors)`,
    };
  }
  return {
    allowed: false,
    reason: 'Needs Sensors Lv.2+, Science 3+ on Sensors, Railgun/Mass Driver, or Precision Stance',
  };
}

/**
 * Computes retargeting delay (0 or 1 turn) when switching a weapon's target mid-charge.
 * - Changing targets on a fully charged (or 0-charge) weapon costs nothing.
 * - Mid-charge retargeting adds +1 turn delay UNLESS Weapons Security >= 4 or Shardwing Precision Stance!
 */
export function computeRetargetDelay(
  exp: ExpeditionState,
  curCharge: number,
  maxCharge: number,
): {delay: number; mitigatedBy: string | null} {
  if (maxCharge <= 1 || curCharge <= 0 || curCharge >= maxCharge) {
    return {delay: 0, mitigatedBy: null};
  }
  if (exp.shipId === 'shardwing' && exp.activeStance === 'precision') {
    return {delay: 0, mitigatedBy: 'Precision Stance'};
  }
  const wpnOfficer = exp.crew.find((c) => c.alive && c.station === 'weapons');
  if (wpnOfficer && wpnOfficer.skills.security >= 4) {
    return {delay: 0, mitigatedBy: `${wpnOfficer.name.split(' ')[0]} (Security ${wpnOfficer.skills.security})`};
  }
  return {delay: 1, mitigatedBy: null};
}

/**
 * Security officer bonus to system targeting accuracy (+5% per Security level).
 */
export function getSystemTargetingAccuracyBonus(exp: ExpeditionState): number {
  const wpnOfficer = exp.crew.find((c) => c.alive && c.station === 'weapons');
  if (!wpnOfficer) return 0;
  return wpnOfficer.skills.security * 5;
}

/**
 * Creates initial 7-system health map for any CombatEnemy.
 */
export function createEnemySystemHealth(
  enemy: Pick<CombatEnemy, 'maxHull' | 'maxShields' | 'hasDefenseDrone' | 'weapons'>,
): Record<InternalSystemId, EnemySystemStatus> {
  const baseSysHp = Math.max(4, Math.round(enemy.maxHull * 0.35));
  const hasDrones = Boolean(
    enemy.hasDefenseDrone || enemy.weapons?.some((w) => w.isDrone),
  );
  return {
    weapons: {hp: baseSysHp + 2, maxHp: baseSysHp + 2, disabledTurns: 0, ionTurns: 0},
    shields: {
      hp: Math.max(3, enemy.maxShields * 3 + 2),
      maxHp: Math.max(3, enemy.maxShields * 3 + 2),
      disabledTurns: 0,
      ionTurns: 0,
    },
    engines: {hp: baseSysHp, maxHp: baseSysHp, disabledTurns: 0, ionTurns: 0},
    sensors: {hp: Math.max(3, baseSysHp - 1), maxHp: Math.max(3, baseSysHp - 1), disabledTurns: 0, ionTurns: 0},
    reactor: {hp: baseSysHp + 3, maxHp: baseSysHp + 3, disabledTurns: 0, ionTurns: 0},
    crew: {hp: Math.max(4, baseSysHp), maxHp: Math.max(4, baseSysHp), disabledTurns: 0, ionTurns: 0},
    drone_control: {
      hp: hasDrones ? baseSysHp : Math.max(2, Math.round(baseSysHp * 0.6)),
      maxHp: hasDrones ? baseSysHp : Math.max(2, Math.round(baseSysHp * 0.6)),
      disabledTurns: 0,
      ionTurns: 0,
    },
  };
}

/**
 * Keeps the 7-system `systemHealth` synchronized with legacy `subsystems: {weapons, shields, engines}`.
 */
export function syncEnemySystemState(enemy: CombatEnemy): void {
  if (!enemy.systemHealth) {
    enemy.systemHealth = createEnemySystemHealth(enemy);
  }
  const coreKeys: CombatSubsystem[] = ['weapons', 'shields', 'engines'];
  for (const key of coreKeys) {
    const legacyTurns = enemy.subsystems[key] ?? 0;
    const sys = enemy.systemHealth[key];
    const maxDisabled = Math.max(legacyTurns, sys.disabledTurns, sys.ionTurns);
    enemy.subsystems[key] = maxDisabled;
    sys.disabledTurns = Math.max(sys.disabledTurns, legacyTurns);
  }
}

/**
 * Builds active enemy drones for Drone Carriers / Archon Command / Rogue AI ships.
 */
export function createInitialEnemyDrones(
  enemy: CombatEnemy,
  sector: number,
): ActiveEnemyDrone[] {
  const tplId = resolveEnemyTemplateId(enemy);
  const tpl = getEnemyTemplate(tplId);
  const shouldSpawn =
    tpl.spawnsEnemyDrones ||
    enemy.hasDefenseDrone ||
    Boolean(enemy.weapons?.some((w) => w.isDrone));
  if (!shouldSpawn) return [];

  const droneType = enemy.hasDefenseDrone
    ? 'defense_drone'
    : tpl.enemyDroneType ?? 'light_combat_drone';
  const maxHull = Math.max(5, 5 + sector * 2);
  return [
    {
      id: `edrn_${enemy.id}_0`,
      ownerEnemyId: enemy.id,
      droneId: droneType,
      name:
        droneType === 'defense_drone'
          ? 'Hostile Defense Drone'
          : droneType === 'ion_drone'
            ? 'Hostile Ion Drone'
            : droneType === 'combat_drone'
              ? 'Hostile Combat Drone'
              : 'Hostile Striker Drone',
      hull: maxHull,
      maxHull,
      attack: droneType === 'defense_drone' ? 0 : Math.max(2, Math.round(enemy.attack * 0.45)),
      isIon: droneType === 'ion_drone',
      destroyed: false,
    },
  ];
}

/**
 * Rebuilds previewed Incoming Threats list from all living enemies' telegraphed intents!
 */
export function buildIncomingThreatsFromEnemies(
  enemies: CombatEnemy[],
  turn: number,
): IncomingThreat[] {
  const threats: IncomingThreat[] = [];
  for (const enemy of enemies) {
    if (enemy.hull <= 0 || enemy.fled) continue;
    if (
      enemy.subsystems.weapons > 0 ||
      enemy.hackEffect?.mode === 'lock_weapons' ||
      enemy.intent.type === 'recharge_shields'
    ) {
      continue;
    }
    let kind: IncomingThreat['kind'] | null = null;
    if (enemy.intent.isTorpedo || enemy.intent.label.toLowerCase().includes('torpedo')) {
      kind = 'incoming_torpedo';
    } else if (enemy.intent.isMissile) {
      kind = 'incoming_missile';
    } else if (enemy.intent.isDrone) {
      kind = 'incoming_drone';
    }
    if (!kind) continue;

    const threatId = `threat_t${turn}_${enemy.id}`;
    enemy.intent.threatId = threatId;
    threats.push({
      id: threatId,
      ownerEnemyId: enemy.id,
      ownerName: enemy.name,
      kind,
      label:
        kind === 'incoming_torpedo'
          ? `Torpedo (${enemy.intent.damage}d)`
          : kind === 'incoming_missile'
            ? `Missile (${enemy.intent.damage}d)`
            : `Attack Drone (${enemy.intent.damage}d)`,
      damage: enemy.intent.damage,
      targetPlayerSystem:
        enemy.intent.targetPlayerSystem ?? enemy.intent.targetSystem ?? 'hull',
      intercepted: false,
    });
  }
  return threats;
}

/**
 * Faction-aware enemy AI target system picker.
 */
export function pickEnemyTargetPlayerSystem(
  enemy: Pick<CombatEnemy, 'templateId' | 'archetype' | 'name' | 'combatArchetypeLabel'>,
  hasActivePlayerDrones: boolean,
  roll: number,
): TargetableSystemId {
  const tplId = resolveEnemyTemplateId(enemy);
  const tpl = getEnemyTemplate(tplId);
  if (tpl.faction === 'carrier' && hasActivePlayerDrones && roll < 0.65) {
    return 'drone_control';
  }
  const list = tpl.priorityPlayerSystems;
  if (roll < 0.55) return list[0] ?? 'hull';
  if (roll < 0.85) return list[1] ?? list[0] ?? 'hull';
  return list[2] ?? list[0] ?? 'hull';
}

/**
 * Builds default per-weapon target assignments at the start of combat or when syncing.
 */
export function createDefaultWeaponAssignment(
  sourceId: string,
  weaponDef: WeaponDef,
  enc: ActiveEncounter,
  defaultMode: 'focus' | 'auto',
): WeaponTargetAssignment {
  const cap = getWeaponTargetingCapability(weaponDef);
  const primaryEnemy =
    enc.enemies[enc.selectedEnemyIndex] &&
    enc.enemies[enc.selectedEnemyIndex].hull > 0 &&
    !enc.enemies[enc.selectedEnemyIndex].fled
      ? enc.enemies[enc.selectedEnemyIndex]
      : enc.enemies.find((e) => e.hull > 0 && !e.fled) ?? enc.enemies[0];

  if (cap.isAreaWeapon) {
    return {
      sourceId,
      mode: 'auto',
      targetKind: 'area',
      enemyId: null,
      systemId: 'hull',
      threatId: null,
      retargetDelay: 0,
    };
  }
  if (cap.isPassiveInterceptOnly) {
    return {
      sourceId,
      mode: 'auto',
      targetKind: 'incoming',
      enemyId: null,
      systemId: undefined,
      threatId: null,
      retargetDelay: 0,
    };
  }
  return {
    sourceId,
    mode: defaultMode,
    targetKind:
      enc.selectedTarget && enc.selectedTarget !== 'hull' ? 'system' : 'ship',
    enemyId: primaryEnemy?.id ?? null,
    systemId:
      enc.selectedTarget && enc.selectedTarget !== 'hull'
        ? enc.selectedTarget
        : 'hull',
    threatId: null,
    retargetDelay: 0,
  };
}

export interface TargetPreviewWarning {
  severity: 'amber' | 'crimson';
  text: string;
}

export interface TargetPreviewResult {
  hitChancePct: number;
  expectedShieldsBlocked: number;
  expectedHullDmg: number;
  summaryText: string;
  targetLabel: string;
  warnings: TargetPreviewWarning[];
}

/**
 * Computes live hit probability, expected shield/hull impact, target label, and smart warnings
 * for any weapon or active combat/ion/defense drone!
 */
export function evaluateTargetPreview(
  exp: ExpeditionState,
  enc: ActiveEncounter,
  weaponInst: OwnedWeaponInstance,
  assignment: WeaponTargetAssignment,
  curCharge: number,
  maxCharge: number,
  assistOn: boolean,
  isPowered = true,
): TargetPreviewResult {
  const stats = getEffectiveWeaponStats(weaponInst);
  const def = stats.def;
  const cap = getWeaponTargetingCapability(def);
  const warnings: TargetPreviewWarning[] = [];

  if (!isPowered) {
    warnings.push({severity: 'crimson', text: 'Weapon unpowered — allocate Reactor Power'});
  }
  if (assignment.retargetDelay > 0) {
    warnings.push({
      severity: 'amber',
      text: `Mid-charge retarget: +${assignment.retargetDelay}t delay`,
    });
  }

  // Area weapons (Void Bomb)
  if (cap.isAreaWeapon) {
    const aliveCount = enc.enemies.filter((e) => e.hull > 0 && !e.fled).length;
    const avgDmg = Math.round((stats.minDmg + stats.maxDmg) / 2);
    return {
      hitChancePct: stats.accuracy,
      expectedShieldsBlocked: 0,
      expectedHullDmg: avgDmg * aliveCount,
      summaryText: `${stats.accuracy}% AoE · strips shields · ~${avgDmg} dmg × ${aliveCount}`,
      targetLabel: 'ALL ENEMIES',
      warnings,
    };
  }

  // Passive Point Defense / Defense Drone
  if (cap.isPassiveInterceptOnly) {
    const threat = assignment.threatId
      ? (enc.incomingThreats ?? []).find((t) => t.id === assignment.threatId && !t.intercepted)
      : null;
    const interceptPct =
      def.droneRole === 'defense'
        ? Math.min(92, 70 + (stats.tier - 1) * 5 + (exp.droneSystems?.hasLinkAugmentor ? 10 : 0))
        : 88;
    const label = threat
      ? `Intercept ${threat.label}`
      : 'Auto Guard Ship';
    return {
      hitChancePct: interceptPct,
      expectedShieldsBlocked: 0,
      expectedHullDmg: 0,
      summaryText: threat
        ? `${interceptPct}% intercept lock on ${threat.label}`
        : `${interceptPct}% auto-intercept incoming missiles/drones`,
      targetLabel: label,
      warnings,
    };
  }

  // Manual Incoming Threat intercept (e.g., Flak assigned to intercept)
  if (assignment.targetKind === 'incoming' && assignment.threatId) {
    const threat = (enc.incomingThreats ?? []).find(
      (t) => t.id === assignment.threatId && !t.intercepted,
    );
    if (!threat) {
      warnings.push({severity: 'amber', text: 'Target will be out of reach'});
      return {
        hitChancePct: 0,
        expectedShieldsBlocked: 0,
        expectedHullDmg: 0,
        summaryText: 'Threat already cleared',
        targetLabel: 'AUTO',
        warnings,
      };
    }
    return {
      hitChancePct: 90,
      expectedShieldsBlocked: 0,
      expectedHullDmg: 0,
      summaryText: `90% intercept · destroys ${threat.label}`,
      targetLabel: `Intercept: ${threat.label}`,
      warnings,
    };
  }

  // Targeting an active Enemy Drone
  if (assignment.targetKind === 'enemy_drone' && assignment.threatId) {
    let foundDrone: ActiveEnemyDrone | null = null;
    let ownerEnemy: CombatEnemy | null = null;
    for (const foe of enc.enemies) {
      if (foe.hull <= 0 || foe.fled) continue;
      const d = (foe.activeEnemyDrones ?? []).find(
        (ed) => ed.id === assignment.threatId && !ed.destroyed,
      );
      if (d) {
        foundDrone = d;
        ownerEnemy = foe;
        break;
      }
    }
    if (!foundDrone || !ownerEnemy) {
      warnings.push({severity: 'amber', text: 'Target will be out of reach'});
      return {
        hitChancePct: 0,
        expectedShieldsBlocked: 0,
        expectedHullDmg: 0,
        summaryText: 'Enemy drone destroyed — falls back to AUTO',
        targetLabel: 'AUTO',
        warnings,
      };
    }
    const wpnCrew = getWeaponsCrewBonus(exp);
    const hitChance = Math.max(
      35,
      Math.min(99, stats.accuracy + wpnCrew.accuracyBonusPct - 10 + (assistOn ? 8 : 0)),
    );
    const avgDmg = Math.round(((stats.minDmg + stats.maxDmg) / 2) * Math.max(1, stats.shots));
    return {
      hitChancePct: hitChance,
      expectedShieldsBlocked: 0,
      expectedHullDmg: avgDmg,
      summaryText: `${hitChance}% hit · ~${avgDmg} dmg vs drone (${foundDrone.hull}/${foundDrone.maxHull} HP)`,
      targetLabel: `${foundDrone.name}`,
      warnings,
    };
  }

  // Targeting an Enemy Ship (or System on that Ship)
  const targetEnemy =
    (assignment.enemyId
      ? enc.enemies.find((e) => e.id === assignment.enemyId && e.hull > 0 && !e.fled)
      : null) ??
    (enc.enemies[enc.selectedEnemyIndex]?.hull > 0 &&
    !enc.enemies[enc.selectedEnemyIndex]?.fled
      ? enc.enemies[enc.selectedEnemyIndex]
      : enc.enemies.find((e) => e.hull > 0 && !e.fled)) ??
    null;

  if (!targetEnemy) {
    warnings.push({severity: 'crimson', text: 'Target will be out of reach'});
    return {
      hitChancePct: 0,
      expectedShieldsBlocked: 0,
      expectedHullDmg: 0,
      summaryText: 'No valid hostile target',
      targetLabel: 'NO TARGET',
      warnings,
    };
  }

  const wpnCrew = getWeaponsCrewBonus(exp);
  const tesseraStats =
    exp.shipId === 'tessera' && exp.modularDesign
      ? computeModularDesignStats(exp.modularDesign)
      : null;
  const stanceDef =
    exp.shipId === 'shardwing' ? getShipStanceDef(exp.activeStance) : null;
  const sysAccBonus =
    assignment.targetKind === 'system' &&
    assignment.systemId &&
    assignment.systemId !== 'hull'
      ? getSystemTargetingAccuracyBonus(exp)
      : 0;
  const enemyEvade = Math.max(
    0,
    (targetEnemy.subsystems.engines > 0 ? 0 : targetEnemy.evasion ?? 10) -
      ((targetEnemy.gravitonTurns ?? 0) > 0 ? 30 : 0) -
      ((targetEnemy.breachTurns ?? 0) > 0 ? 15 : 0),
  );
  const hitChance = Math.max(
    25,
    Math.min(
      99,
      stats.accuracy +
        wpnCrew.accuracyBonusPct +
        (tesseraStats?.combatAccuracyBonusPct ?? 0) +
        (stanceDef?.accuracyBonus ?? 0) +
        sysAccBonus +
        (assistOn ? 8 : 0) -
        enemyEvade,
    ),
  );

  const activeShd =
    targetEnemy.subsystems.shields > 0 ? 0 : targetEnemy.shields;

  // Smart weapon-specific warnings
  if (cap.isBeam) {
    if (def.blockedByShields && activeShd > 0) {
      warnings.push({severity: 'crimson', text: 'Shield will block this beam'});
    } else if (
      def.beamPierceMaxShields !== undefined &&
      activeShd > def.beamPierceMaxShields
    ) {
      warnings.push({
        severity: 'crimson',
        text: `Shield will block this beam (${activeShd} > ${def.beamPierceMaxShields} pierce)`,
      });
    }
  }

  if (
    cap.isMissileOrTorp &&
    def.specialEffect !== 'swarm_pd_resist' &&
    (targetEnemy.hasPointDefense || targetEnemy.hasDefenseDrone)
  ) {
    warnings.push({
      severity: 'amber',
      text: 'Target has Point Defense — risk of interception',
    });
  }

  if (cap.isIon) {
    if (targetEnemy.enemyTypeTag === 'ORGANIC') {
      warnings.push({
        severity: 'amber',
        text: "Ion weapon can't disable this system (ORGANIC target)",
      });
    } else if (assignment.systemId === 'hull') {
      warnings.push({
        severity: 'amber',
        text: "Ion weapon can't disable Hull — pick a system",
      });
    }
  }

  if (curCharge > 0 && curCharge < maxCharge) {
    const retargetInfo = computeRetargetDelay(exp, curCharge, maxCharge);
    if (retargetInfo.delay > 0 && assignment.retargetDelay === 0) {
      warnings.push({
        severity: 'amber',
        text: 'Mid-charge: changing target adds +1t delay',
      });
    }
  }

  const avgPerShot = (stats.minDmg + stats.maxDmg) / 2;
  const totalShots = Math.max(1, stats.shots);
  let shieldsBlocked = 0;
  let estHull = 0;

  if (cap.isIon) {
    shieldsBlocked = Math.min(activeShd, def.ionDamage);
    estHull = 0;
  } else if (cap.isBeam) {
    const blocked =
      (def.blockedByShields && activeShd > 0) ||
      (def.beamPierceMaxShields !== undefined &&
        activeShd > def.beamPierceMaxShields);
    shieldsBlocked = blocked ? activeShd : 0;
    estHull = blocked ? 0 : Math.max(1, Math.round(avgPerShot * stats.hullDamageMult));
  } else {
    let remShd = def.shieldPierce >= 99 ? 0 : Math.max(0, activeShd - def.shieldPierce);
    for (let i = 0; i < totalShots; i++) {
      if (remShd > 0) {
        remShd -= 1;
        shieldsBlocked += 1;
        estHull += totalShots >= 3 ? 0 : Math.max(0, Math.round(avgPerShot - 3));
      } else {
        estHull += Math.max(1, Math.round(avgPerShot * stats.hullDamageMult));
      }
    }
  }

  const sysName =
    assignment.targetKind === 'system' &&
    assignment.systemId &&
    assignment.systemId !== 'hull'
      ? SYSTEM_TARGET_META[assignment.systemId].label
      : assignment.mode === 'auto'
        ? 'Auto'
        : 'Hull';

  const shortShip =
    enc.enemies.length > 1
      ? targetEnemy.name
          .replace(/^Corsair\s+/i, '')
          .replace(/^Archon\s+/i, '')
          .slice(0, 16)
      : targetEnemy.name.slice(0, 16);

  const targetLabel = `${shortShip} / ${sysName}`;
  const summaryParts = [`${hitChance}% hit`];
  if (cap.isIon) {
    summaryParts.push(`-${def.ionDamage} shd`);
    if (targetEnemy.enemyTypeTag !== 'ORGANIC' && assignment.systemId && assignment.systemId !== 'hull') {
      summaryParts.push(`ion ${SYSTEM_TARGET_META[assignment.systemId].short}`);
    }
  } else {
    if (shieldsBlocked > 0) {
      summaryParts.push(`shield blocks ${shieldsBlocked}`);
    }
    summaryParts.push(`~${estHull} hull dmg`);
  }

  return {
    hitChancePct: hitChance,
    expectedShieldsBlocked: shieldsBlocked,
    expectedHullDmg: estHull,
    summaryText: summaryParts.join(' · '),
    targetLabel,
    warnings,
  };
}
