import type {ContactArchetype, EnemyTypeTag} from '../../game/types';
import type {TargetableSystemId} from './targeting';

// ============================================================================
// UNIFIED ENEMY SHIP TEMPLATES & FACTION AI PROFILES
// Used by Combat Generation, Targeting AI, Unified Procedural Vector Art,
// and the 7-Tab Art Audit Gallery.
// ============================================================================

export type EnemyTemplateId =
  | 'corsair_raider'
  | 'corsair_carrier'
  | 'corsair_flak'
  | 'military_remnant'
  | 'archon_sentinel'
  | 'archon_carrier'
  | 'rogue_ai_vessel'
  | 'void_barnacle'
  | 'phaseloom_entity'
  | 'apex_sovereign'
  | 'endless_anomaly';

export type EnemyFactionId =
  | 'corsair'
  | 'military'
  | 'carrier'
  | 'archon'
  | 'rogue_ai'
  | 'organic'
  | 'boss'
  | 'anomaly';

export interface EnemyTemplateDef {
  id: EnemyTemplateId;
  name: string;
  shortName: string;
  faction: EnemyFactionId;
  factionLabel: string;
  archetype: ContactArchetype;
  enemyTypeTag: EnemyTypeTag;
  defaultIsLeader: boolean;
  accentColor: string;
  secondaryColor: string;
  hullFill: string;
  silhouetteNote: string;
  priorityPlayerSystems: TargetableSystemId[];
  spawnsEnemyDrones: boolean;
  enemyDroneType?: 'light_combat_drone' | 'combat_drone' | 'ion_drone' | 'defense_drone';
  hasPointDefenseDefault?: boolean;
  hasDefenseDroneDefault?: boolean;
}

export const ENEMY_TEMPLATES: Record<EnemyTemplateId, EnemyTemplateDef> = {
  corsair_raider: {
    id: 'corsair_raider',
    name: 'Rift Corsair Raider',
    shortName: 'Corsair Raider',
    faction: 'corsair',
    factionLabel: 'Rift Corsairs',
    archetype: 'corsair',
    enemyTypeTag: 'ELECTRONIC',
    defaultIsLeader: false,
    accentColor: '#ef4444',
    secondaryColor: '#f97316',
    hullFill: '#241013',
    silhouetteNote: 'Jagged swept-forward pirate skiff with twin mandible cannons',
    priorityPlayerSystems: ['engines', 'shields', 'weapons'],
    spawnsEnemyDrones: false,
  },
  corsair_carrier: {
    id: 'corsair_carrier',
    name: 'Corsair Drone Carrier',
    shortName: 'Corsair Carrier',
    faction: 'carrier',
    factionLabel: 'Rift Corsairs',
    archetype: 'corsair',
    enemyTypeTag: 'ELECTRONIC',
    defaultIsLeader: true,
    accentColor: '#f97316',
    secondaryColor: '#ef4444',
    hullFill: '#26140d',
    silhouetteNote: 'Asymmetric hangar-barge raider with exposed launch bays',
    priorityPlayerSystems: ['drone_control', 'shields', 'engines'],
    spawnsEnemyDrones: true,
    enemyDroneType: 'light_combat_drone',
    hasDefenseDroneDefault: true,
  },
  corsair_flak: {
    id: 'corsair_flak',
    name: 'Corsair Flak Leader',
    shortName: 'Flak Leader',
    faction: 'corsair',
    factionLabel: 'Rift Corsairs',
    archetype: 'corsair',
    enemyTypeTag: 'ELECTRONIC',
    defaultIsLeader: true,
    accentColor: '#dc2626',
    secondaryColor: '#fb923c',
    hullFill: '#251111',
    silhouetteNote: 'Broad gunship leader with dorsal flak batteries & command spikes',
    priorityPlayerSystems: ['engines', 'weapons', 'shields'],
    spawnsEnemyDrones: false,
    hasPointDefenseDefault: true,
  },
  military_remnant: {
    id: 'military_remnant',
    name: 'Military Remnant Frigate',
    shortName: 'Mil. Remnant',
    faction: 'military',
    factionLabel: 'Military Remnants',
    archetype: 'corsair',
    enemyTypeTag: 'ELECTRONIC',
    defaultIsLeader: true,
    accentColor: '#fb923c',
    secondaryColor: '#facc15',
    hullFill: '#24170c',
    silhouetteNote: 'Angular armored wedge frigate with twin heavy dorsal turrets',
    priorityPlayerSystems: ['weapons', 'shields', 'reactor'],
    spawnsEnemyDrones: false,
    hasPointDefenseDefault: true,
  },
  archon_sentinel: {
    id: 'archon_sentinel',
    name: 'Archon Automated Sentinel',
    shortName: 'Archon Sentinel',
    faction: 'archon',
    factionLabel: 'Archon Defenses',
    archetype: 'drone',
    enemyTypeTag: 'ELECTRONIC',
    defaultIsLeader: false,
    accentColor: '#f97316',
    secondaryColor: '#ef4444',
    hullFill: '#1e1311',
    silhouetteNote: 'Hex-faceted autonomous precursor warden with triad emitter fins',
    priorityPlayerSystems: ['weapons', 'shields', 'sensors'],
    spawnsEnemyDrones: false,
  },
  archon_carrier: {
    id: 'archon_carrier',
    name: 'Archon Command Carrier',
    shortName: 'Archon Carrier',
    faction: 'carrier',
    factionLabel: 'Archon Defenses',
    archetype: 'drone',
    enemyTypeTag: 'ELECTRONIC',
    defaultIsLeader: true,
    accentColor: '#ea580c',
    secondaryColor: '#fde047',
    hullFill: '#23130c',
    silhouetteNote: 'Twin-ringed autonomous carrier crown launching combat & ion drones',
    priorityPlayerSystems: ['drone_control', 'weapons', 'shields'],
    spawnsEnemyDrones: true,
    enemyDroneType: 'ion_drone',
    hasDefenseDroneDefault: true,
  },
  rogue_ai_vessel: {
    id: 'rogue_ai_vessel',
    name: 'Rogue AI Enforcer',
    shortName: 'Rogue AI',
    faction: 'rogue_ai',
    factionLabel: 'Rogue AI Vessels',
    archetype: 'drone',
    enemyTypeTag: 'ELECTRONIC',
    defaultIsLeader: true,
    accentColor: '#f43f5e',
    secondaryColor: '#a3e635',
    hullFill: '#210e15',
    silhouetteNote: 'Glitching tri-spire logic core vessel with corrosive neon arcs',
    priorityPlayerSystems: ['sensors', 'weapons', 'drone_control'],
    spawnsEnemyDrones: true,
    enemyDroneType: 'combat_drone',
  },
  void_barnacle: {
    id: 'void_barnacle',
    name: 'Void Barnacle Drifter',
    shortName: 'Void Barnacle',
    faction: 'organic',
    factionLabel: 'Space Creatures',
    archetype: 'barnacle',
    enemyTypeTag: 'ORGANIC',
    defaultIsLeader: false,
    accentColor: '#a3e635',
    secondaryColor: '#84cc16',
    hullFill: '#16210d',
    silhouetteNote: 'Calcified chitin carapace with toxic bioluminescent acid sacs',
    priorityPlayerSystems: ['hull', 'reactor', 'crew'],
    spawnsEnemyDrones: false,
  },
  phaseloom_entity: {
    id: 'phaseloom_entity',
    name: 'Phase-Loom Entity',
    shortName: 'Phase-Loom',
    faction: 'organic',
    factionLabel: 'Void Drifters',
    archetype: 'phaseloom',
    enemyTypeTag: 'ORGANIC',
    defaultIsLeader: true,
    accentColor: '#84cc16',
    secondaryColor: '#f97316',
    hullFill: '#142010',
    silhouetteNote: 'Crystalline bio-harmonic lattice organism trailing caustic ribbons',
    priorityPlayerSystems: ['sensors', 'reactor', 'hull'],
    spawnsEnemyDrones: false,
  },
  apex_sovereign: {
    id: 'apex_sovereign',
    name: 'Apex Convergence Sovereign',
    shortName: 'Apex Sovereign',
    faction: 'boss',
    factionLabel: 'Convergence Boss',
    archetype: 'phaseloom',
    enemyTypeTag: 'ORGANIC',
    defaultIsLeader: true,
    accentColor: '#ef4444',
    secondaryColor: '#a3e635',
    hullFill: '#240f12',
    silhouetteNote: 'Colossal crowned resonance dreadnought spanning twin phase rings',
    priorityPlayerSystems: ['reactor', 'weapons', 'shields'],
    spawnsEnemyDrones: true,
    enemyDroneType: 'ion_drone',
  },
  endless_anomaly: {
    id: 'endless_anomaly',
    name: 'Endless Rim Anomaly',
    shortName: 'Rim Anomaly',
    faction: 'anomaly',
    factionLabel: 'Endless Anomalies',
    archetype: 'phaseloom',
    enemyTypeTag: 'ORGANIC',
    defaultIsLeader: true,
    accentColor: '#f97316',
    secondaryColor: '#a3e635',
    hullFill: '#1c1410',
    silhouetteNote: 'Fractured void-mirror hull distortion pulsing with unstable rifts',
    priorityPlayerSystems: ['sensors', 'reactor', 'engines'],
    spawnsEnemyDrones: false,
  },
};

export const ENEMY_TEMPLATE_ORDER: EnemyTemplateId[] = [
  'corsair_raider',
  'corsair_carrier',
  'corsair_flak',
  'military_remnant',
  'archon_sentinel',
  'archon_carrier',
  'rogue_ai_vessel',
  'void_barnacle',
  'phaseloom_entity',
  'apex_sovereign',
  'endless_anomaly',
];

/**
 * Resolves any combat enemy (from events, relic guardians, endless anomalies, or saves)
 * to a concrete EnemyTemplateId so every enemy has dedicated original vector art and AI!
 */
export function resolveEnemyTemplateId(input: {
  templateId?: string;
  archetype: ContactArchetype;
  name?: string;
  combatArchetypeLabel?: string;
  hasDefenseDrone?: boolean;
  hasPointDefense?: boolean;
}): EnemyTemplateId {
  if (input.templateId && input.templateId in ENEMY_TEMPLATES) {
    return input.templateId as EnemyTemplateId;
  }
  const n = `${input.name ?? ''} ${input.combatArchetypeLabel ?? ''}`.toLowerCase();
  if (n.includes('apex') || n.includes('sovereign') || n.includes('leviathan')) {
    return 'apex_sovereign';
  }
  if (n.includes('rim') || n.includes('anomaly') || n.includes('ghost')) {
    return 'endless_anomaly';
  }
  if (n.includes('rogue') || n.includes('corrupted') || n.includes('vault ai')) {
    return 'rogue_ai_vessel';
  }
  if (n.includes('remnant') || n.includes('military') || n.includes('old navy')) {
    return 'military_remnant';
  }
  if (input.archetype === 'corsair') {
    if (n.includes('carrier')) return 'corsair_carrier';
    if (n.includes('flak') || n.includes('leader')) return 'corsair_flak';
    return 'corsair_raider';
  }
  if (input.archetype === 'drone') {
    if (n.includes('command') || n.includes('carrier') || n.includes('prime')) {
      return 'archon_carrier';
    }
    return 'archon_sentinel';
  }
  if (input.archetype === 'barnacle') {
    return 'void_barnacle';
  }
  return 'phaseloom_entity';
}

export function getEnemyTemplate(id?: string): EnemyTemplateDef {
  if (id && id in ENEMY_TEMPLATES) {
    return ENEMY_TEMPLATES[id as EnemyTemplateId];
  }
  return ENEMY_TEMPLATES.corsair_raider;
}
