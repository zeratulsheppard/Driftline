// ============================================================================
// SHARDWING-CLASS "TALON CREST" — 3-MODE VARIABLE-GEOMETRY TACTICAL STANCES
// ============================================================================

export type ShipStanceId = 'bastion' | 'vector' | 'precision';

export interface ShipStanceDef {
  id: ShipStanceId;
  name: string;
  shortName: string;
  accentColor: string;
  secondaryColor: string;
  accentRgb: string;
  wingGeometryLabel: string;
  summary: string;
  combatEffects: string[];
  explorationEffects: string[];
  /** +1 max & active shield layer while Bastion is active */
  shieldBonus: number;
  /** Incoming damage multiplier (0.75 = -25% damage taken) */
  damageTakenMult: number;
  /** Flat evasion modifier (-10% in Bastion, +25% in Vector) */
  evasionDelta: number;
  /** Guaranteed 100% penalty-free escape in combat */
  guaranteedEscape: boolean;
  /** Fuel cost reduction per wormhole jump (min 1) */
  fuelReduction: number;
  /** Weapon damage multiplier (+30% in Precision) */
  weaponDamageMult: number;
  /** Flat weapon accuracy bonus (+30% in Precision) */
  accuracyBonus: number;
  /** Unlocks enemy Weapons / Shields / Engines subsystem targeting */
  unlockSubsystemTargeting: boolean;
  /** Bonus sensor range for Exit Signal & Relic scanning */
  sensorRangeBonus: number;
}

export const SHIP_STANCES: Record<ShipStanceId, ShipStanceDef> = {
  bastion: {
    id: 'bastion',
    name: 'Bastion Stance',
    shortName: 'BASTION',
    accentColor: '#38bdf8',
    secondaryColor: '#7dd3fc',
    accentRgb: '56, 189, 248',
    wingGeometryLabel: 'Folded Compact Armored Wings',
    summary: '+1 Shield layer, -25% damage taken, -10% evasion.',
    combatEffects: ['+1 Max/Active Shield', '-25% Incoming Damage', '-10% Evasion'],
    explorationEffects: ['Reinforced deflector profile for hazardous arrivals'],
    shieldBonus: 1,
    damageTakenMult: 0.75,
    evasionDelta: -10,
    guaranteedEscape: false,
    fuelReduction: 0,
    weaponDamageMult: 1.0,
    accuracyBonus: 0,
    unlockSubsystemTargeting: false,
    sensorRangeBonus: 0,
  },
  vector: {
    id: 'vector',
    name: 'Vector Stance',
    shortName: 'VECTOR',
    accentColor: '#fbbf24',
    secondaryColor: '#fde047',
    accentRgb: '251, 191, 36',
    wingGeometryLabel: 'Swept-Back Aerodynamic Wings',
    summary: '+25% evasion, guaranteed zero-penalty escape, -1 Fuel/jump (min 1).',
    combatEffects: ['+25% Evasion', '100% Guaranteed Escape (0 penalty)'],
    explorationEffects: ['-1 Fuel per wormhole jump (min 1)'],
    shieldBonus: 0,
    damageTakenMult: 1.0,
    evasionDelta: 25,
    guaranteedEscape: true,
    fuelReduction: 1,
    weaponDamageMult: 1.0,
    accuracyBonus: 0,
    unlockSubsystemTargeting: false,
    sensorRangeBonus: 0,
  },
  precision: {
    id: 'precision',
    name: 'Precision Stance',
    shortName: 'PRECISION',
    accentColor: '#f43f5e',
    secondaryColor: '#fbbf24',
    accentRgb: '244, 63, 94',
    wingGeometryLabel: 'Flared Sensor & Targeting Wings',
    summary: '+30% weapon dmg & accuracy, subsystem targeting, +1 Sensor range.',
    combatEffects: [
      '+30% Weapon Damage & Accuracy',
      'Unlocks WPN / SHD / ENG Targeting',
    ],
    explorationEffects: ['+1 Sensor Range (Exit Signal & Relic Scans)'],
    shieldBonus: 0,
    damageTakenMult: 1.0,
    evasionDelta: 0,
    guaranteedEscape: false,
    fuelReduction: 0,
    weaponDamageMult: 1.3,
    accuracyBonus: 30,
    unlockSubsystemTargeting: true,
    sensorRangeBonus: 1,
  },
};

export const SHIP_STANCE_ORDER: ShipStanceId[] = [
  'bastion',
  'vector',
  'precision',
];

export function isValidShipStance(val: unknown): val is ShipStanceId {
  return val === 'bastion' || val === 'vector' || val === 'precision';
}

export function getShipStanceDef(stance?: ShipStanceId | null): ShipStanceDef {
  if (stance && isValidShipStance(stance)) {
    return SHIP_STANCES[stance];
  }
  return SHIP_STANCES.bastion;
}
