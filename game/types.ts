import type {
  ActiveHackState,
  ContainerDifficulty,
  HackingHardwareState,
} from '../src/data/hacking';
import type {
  ModularShipDesign,
  ShipyardHazardId,
} from '../src/data/modularShip';
import type {
  RelicCargoItem,
  RelicSiteNodeData,
} from '../src/data/relicSites';
import type {
  PowerAllocation,
  ReactorState,
  ReactorTypeId,
} from '../src/data/reactors';
import type {
  EnemyWeaponSlot,
  OwnedWeaponInstance,
  WeaponHardpoint,
  WeaponModId,
} from '../src/data/weapons';
import type {
  CrewStartSnapshot,
  DepartedCrewEntry,
  FallenCrewEntry,
  GameMode,
  SectorSnapshot,
  TimelineEntry,
  UpgradeRecord,
} from '../src/data/recapData';
import type {ShipStanceId} from '../src/data/shipModes';
import type {
  ActiveEnemyDrone,
  EnemySystemStatus,
  IncomingThreat,
  InternalSystemId,
  TargetableSystemId,
  WeaponTargetAssignment,
} from '../src/data/targeting';

export type SystemType =
  | 'star'
  | 'nebula'
  | 'derelict'
  | 'planet'
  | 'anomaly'
  | 'station'
  | 'shipyard'
  | 'empty';

export type WormholeStability = 'stable' | 'decaying' | 'collapsing';

export type WormholeHazard =
  | 'none'
  | 'radiation'
  | 'time_dilation'
  | 'hull_stress';

export type SkillKey =
  | 'piloting'
  | 'mechanics'
  | 'science'
  | 'medical'
  | 'security'
  | 'diplomacy';

export type StationKey =
  | 'helm'
  | 'propulsion'
  | 'weapons'
  | 'sensors'
  | 'medbay'
  | 'lab'
  | 'unassigned';

export type SpeciesKey =
  | 'Terran'
  | 'Vaelor'
  | 'Kethri'
  | 'Solari'
  | 'Orin-Synth';

export type CrewQuirk = 'paranoia' | 'insomnia' | 'insubordination';

export type CrewTraitId =
  | 'weapons_focus'
  | 'master_engineer'
  | 'hardy'
  | 'ace_pilot'
  | 'hacking'
  | 'science_specialist';

export type PersonalityTraitId =
  | 'brave'
  | 'cautious'
  | 'greedy'
  | 'idealist'
  | 'loner'
  | 'mentor'
  | 'hothead'
  | 'optimist'
  | 'methodical'
  | 'reckless';

export type HiddenTraitId = 'thief' | 'saboteur' | 'wanted_criminal';

export type StationTypeId =
  | 'trade_hub'
  | 'military_outpost'
  | 'research_station'
  | 'mining_colony'
  | 'frontier_haven';

export type CrewLogKind =
  | 'HIRED'
  | 'INJURED'
  | 'PROMOTED'
  | 'LEFT_BEHIND'
  | 'DISMISSED'
  | 'DESERTED'
  | 'HEROIC'
  | 'REUNITED'
  | 'DIED';

export type ChoiceMoralTag =
  | 'profitable'
  | 'cruel'
  | 'rescue'
  | 'risky'
  | 'forgo_profit'
  | 'diplomatic';

export interface CrewTrait {
  id: CrewTraitId;
  label: string;
  description: string;
}

export type NodeVisibility = 'hidden' | 'rumored' | 'scanned' | 'visited';

export type StellarInterferenceType =
  | 'none'
  | 'nebula'
  | 'pulsar'
  | 'black_hole';

export type ResearchId =
  | 'wormhole_harmonics'
  | 'signal_filtering'
  | 'echo_discriminator'
  | 'long_range_telemetry';

export type SignalTrend = 'up' | 'down' | 'same' | 'none';

export type ExitHintKind =
  | 'narrow_zone'
  | 'reveal_direction'
  | 'expose_ghost_echo'
  | 'pinpoint_exit';

export type UpgradeKey = 'sensors' | 'propulsion' | 'shields' | 'lab' | 'quarters';

export type ContactArchetype = 'corsair' | 'drone' | 'phaseloom' | 'barnacle';

export type EnemyTypeTag = 'ELECTRONIC' | 'ORGANIC';

export type CombatSubsystem = 'weapons' | 'shields' | 'engines';

export type CombatTarget = 'hull' | CombatSubsystem;

export type HackMode = 'lock_weapons' | 'overload' | 'crack_cargo';

export type ShipDifficulty = 'Easy' | 'Normal' | 'Hard';

export type ShipId =
  | 'vanguard'
  | 'lancer'
  | 'bulwark'
  | 'wraith'
  | 'specter'
  | 'nightshade'
  | 'shardwing'
  | 'halcyon'
  | 'tessera';

export interface StarNode {
  id: string;
  name: string;
  code: string;
  type: SystemType;
  x: number;
  y: number;
  visibility: NodeVisibility;
  isStart: boolean;
  isExit: boolean;
  eventResolved: boolean;
  surveyed?: boolean;
  tags: string[];
  note: string;
  storyChainId?: string;
  storyStep?: number;
  beaconPulsePhase: number;
  interference?: StellarInterferenceType;
  isGhostEcho?: boolean;
  ghostEchoExposed?: boolean;
  stationType?: StationTypeId;
  isMilestoneAnomaly?: boolean;
  shipyardSecured?: boolean;
  shipyardRefitUsed?: boolean;
  relicSite?: RelicSiteNodeData;
}

export interface WormholeEdge {
  id: string;
  from: string;
  to: string;
  directed: boolean;
  stability: WormholeStability;
  fuelCost: number;
  supplyCost: number;
  hazard: WormholeHazard;
  singleUse: boolean;
  shifting: boolean;
  surveyed: boolean;
  traversed: boolean;
  collapsed: boolean;
  usesRemaining: number;
}

export interface CrewRelationship {
  targetId: string;
  type: 'bond' | 'clash';
  label: string;
}

export interface CrewMember {
  id: string;
  name: string;
  isCaptain?: boolean;
  species: SpeciesKey;
  background: string;
  alive: boolean;
  hp: number;
  maxHp: number;
  stress: number;
  loyalty: number;
  wage: number;
  careerXp: number;
  skills: Record<SkillKey, number>;
  xp: Record<SkillKey, number>;
  station: StationKey;
  quirks: CrewQuirk[];
  traits?: CrewTrait[];
  personalityTraits: PersonalityTraitId[];
  hiddenTrait?: HiddenTraitId | null;
  hiddenTraitRevealed?: boolean;
  portraitSeed: string;
  relationships: CrewRelationship[];
}

export interface LeftBehindCrewRecord {
  crew: CrewMember;
  leftAtNodeName: string;
  leftAtSector: number;
  leftAtTurn: number;
  reason: 'swapped' | 'dismissed' | 'deserted';
  reunited: boolean;
  formerFriendIds: string[];
}

export interface CrewLogEntry {
  id: string;
  turn: number;
  sector: number;
  kind: CrewLogKind;
  crewName: string;
  text: string;
}

export interface StationRecruitOffer {
  id: string;
  crew: CrewMember;
  hireCost: number;
  backgroundChecked: boolean;
  hired: boolean;
}

export interface PendingRecruitOffer {
  crew: CrewMember;
  source: 'event' | 'station' | 'reunion';
  title: string;
  subtitle: string;
  hireCost: number;
  stationOfferId?: string;
  abandonIsCruel?: boolean;
  reunionCrewId?: string;
}

export interface StationRaiseDemand {
  crewId: string;
  crewName: string;
  amount: number;
  resolved: boolean;
}

export interface StationPayrollState {
  nodeId: string;
  turnArrived: number;
  settled: boolean;
  paid: boolean;
  totalWages: number;
  raiseDemands: StationRaiseDemand[];
  desertedNames: string[];
}

export interface ShipSystems {
  sensors: number;
  propulsion: number;
  shields: number;
  lab: number;
  quarters: number;
}

export interface ShipResources {
  fuel: number;
  maxFuel: number;
  supplies: number;
  maxSupplies: number;
  hull: number;
  maxHull: number;
  scrap: number;
  probes: number;
  missiles: number;
  maxMissiles: number;
  torpedoes: number;
  maxTorpedoes: number;
  voidBombs: number;
  maxVoidBombs: number;
  cannonAmmo: number;
  maxCannonAmmo: number;
  droneParts: number;
  maxDroneParts: number;
}

export interface ResourceDelta {
  fuel?: number;
  supplies?: number;
  hull?: number;
  scrap?: number;
  probes?: number;
  missiles?: number;
  torpedoes?: number;
  voidBombs?: number;
  cannonAmmo?: number;
  droneParts?: number;
  stress?: number;
  healHp?: number;
  damageHp?: number;
  score?: number;
  revealRadius?: number;
  revealExtraHop?: boolean;
  recruitCrew?: boolean;
  grantXpSkill?: SkillKey;
  researchData?: number;
  exitHint?: ExitHintKind;
  revealShipyard?: boolean;
  grantBlueprint?: 'full' | 'fragment';
  grantExoticWeapon?: boolean;
  grantAlienReactor?: boolean;
  grantWeaponMod?: boolean;
  grantDroneId?: string;
  grantRandomDrone?: 'any' | 'utility' | 'combat';
  upgradeRandomDrone?: boolean;
}

export interface EncounterEnemySpec {
  archetype: ContactArchetype;
  name?: string;
  subtitle?: string;
  hullScale?: number;
  attackScale?: number;
  shieldsOverride?: number;
  hasPointDefense?: boolean;
  hasDefenseDrone?: boolean;
}

export interface EventChoice {
  id: string;
  label: string;
  description: string;
  shipClasses?: ShipId[];
  shipBadge?: string;
  tags?: ChoiceMoralTag[];
  reunionCrewId?: string;
  reunionOutcome?: 'rejoin' | 'restitution' | 'wreckage';
  skillCheck?: {
    skill: SkillKey;
    difficulty: number;
  };
  requiresUpgrade?: {
    system: UpgradeKey;
    minLevel: number;
  };
  cost?: {
    fuel?: number;
    supplies?: number;
    scrap?: number;
    probes?: number;
    missiles?: number;
    cannonAmmo?: number;
  };
  successText: string;
  successDelta: ResourceDelta;
  failText?: string;
  failDelta?: ResourceDelta;
  triggersEncounter?: ContactArchetype;
  encounterTitle?: string;
  encounterEnemies?: EncounterEnemySpec[];
  ambushCloaked?: boolean;
  storyFlag?: string;
}

export interface NarrativeEvent {
  id: string;
  title: string;
  subtitle: string;
  systemTypes: SystemType[];
  artKey:
    | 'station'
    | 'derelict'
    | 'phaseloom'
    | 'corsair'
    | 'drone'
    | 'barnacle'
    | 'gate'
    | 'ship'
    | 'probe'
    | 'shipyard';
  body: string;
  storyChainId?: string;
  storyStep?: number;
  allowCloakSlip?: boolean;
  choices: EventChoice[];
}

export interface ActiveEventModal {
  event: NarrativeEvent;
  nodeId: string;
  resolved?: {
    choiceLabel: string;
    succeeded: boolean;
    outcomeText: string;
    crewUsedName?: string;
    summaryChips: string[];
    surveySuppliesRecovered?: number;
  };
}

export interface ShipyardChainState {
  nodeId: string;
  nodeName: string;
  step: 1 | 2 | 3 | 4;
  hazardId: ShipyardHazardId;
  hazardCleared: boolean;
  vaultBonusPct: number;
  lastStepNote?: string;
  outcome?: {
    kind: 'full' | 'fragment' | 'duplicate' | 'failure';
    title: string;
    text: string;
    blueprintName?: string;
    blueprintLineage?: string;
    blueprintCategory?: string;
    completedFromFragment?: boolean;
    chips: string[];
  };
}

export interface EnemyIntent {
  type: 'attack' | 'heavy_attack' | 'recharge_shields' | 'disable_system';
  damage: number;
  label: string;
  targetSystem?: CombatSubsystem;
  targetPlayerSystem?: TargetableSystemId;
  isMissile?: boolean;
  isTorpedo?: boolean;
  isDrone?: boolean;
  isIon?: boolean;
  weaponName?: string;
  threatId?: string;
}

export interface CombatEnemy {
  id: string;
  templateId?: string;
  isLeader?: boolean;
  archetype: ContactArchetype;
  enemyTypeTag: EnemyTypeTag;
  name: string;
  subtitle: string;
  combatArchetypeLabel?: string;
  hull: number;
  maxHull: number;
  shields: number;
  maxShields: number;
  attack: number;
  evasion?: number;
  reactorPower?: number;
  powerBreakdown?: {weapons: number; shields: number; engines: number};
  weapons?: EnemyWeaponSlot[];
  hasPointDefense?: boolean;
  hasDefenseDrone?: boolean;
  subsystems: Record<CombatSubsystem, number>;
  systemHealth?: Record<InternalSystemId, EnemySystemStatus>;
  activeEnemyDrones?: ActiveEnemyDrone[];
  jammedTurns: number;
  burnTurns?: number;
  breachTurns?: number;
  scrambledTurns?: number;
  gravitonTurns?: number;
  hackEffect: {mode: HackMode; turns: number} | null;
  intent: EnemyIntent;
  fled: boolean;
  rewardClaimed: boolean;
  scrapReward: number;
  scoreReward: number;
}

export interface EncounterRewardPool {
  scrap: number;
  fuel: number;
  score: number;
  missiles: number;
  cannonAmmo: number;
  destroyedCount: number;
  fledCount: number;
}

export type DroneCombatState =
  | 'docked'
  | 'launching'
  | 'charging'
  | 'ready'
  | 'cooldown'
  | 'destroyed';

export type CombatTurnPhase =
  | 'planning'
  | 'firing'
  | 'enemy_response'
  | 'resolution';

export interface ActiveEncounter {
  archetype: ContactArchetype;
  name: string;
  subtitle: string;
  enemies: CombatEnemy[];
  selectedEnemyIndex: number;
  rewardPool: EncounterRewardPool;
  playerShields: number;
  playerMaxShields: number;
  playerShieldPenaltyTurns: number;
  playerSubsystems: Record<CombatSubsystem, number>;
  playerEvadeBoost: boolean;
  postEvadeBoost?: boolean;
  fortressTurns?: number;
  firstTurnBoostActive?: boolean;
  railgunCharged: boolean;
  weaponCharges: Record<string, number>; // hardpointId -> current charge turns accumulated
  deployedDrones: Record<string, boolean>; // hardpointId -> deployed for this combat
  activeDrones?: ActiveCombatDroneRuntime[];
  turnPhase?: CombatTurnPhase;
  cloakActivatedThisTurn?: boolean;
  fortressActivatedThisTurn?: boolean;
  stanceSwitchedThisTurn?: boolean;
  broadsideActivatedThisTurn?: boolean;
  overchargeUsedThisTurn?: boolean;
  firedWeaponsThisTurn?: boolean;
  lastDroneAnimEvent?: {
    id: string;
    kind:
      | 'launch'
      | 'fire'
      | 'ion'
      | 'defense'
      | 'heal'
      | 'hit'
      | 'destroyed'
      | 'recall';
    droneId: string;
    turn: number;
  } | null;
  broadsideTurns: number;
  cloakTurns: number;
  decloakStrikeReady?: boolean;
  voidBombUsedThisCombat?: boolean;
  ambushFlatFootedTurn?: boolean;
  stanceCooldown?: number;
  abilityCooldowns: Record<string, number>;
  selectedWeaponMode: 'primary' | 'backup';
  selectedTarget: CombatTarget;
  selectedHackMode: HackMode;
  weaponTargets?: Record<string, WeaponTargetAssignment>;
  previousTurnTargets?: Record<string, WeaponTargetAssignment>;
  incomingThreats?: IncomingThreat[];
  interceptionEvents?: Array<{
    id: string;
    threatKind: 'incoming_missile' | 'incoming_torpedo' | 'incoming_drone';
    blockerName: string;
    enemyName: string;
    turn: number;
  }>;
  showTargetLines?: boolean;
  bribeScrapCost: number;
  negotiateDifficulty: number;
  canNegotiate: boolean;
  turn: number;
  log: string[];
  resolved?: {
    outcome:
      | 'victory'
      | 'retreated'
      | 'negotiated'
      | 'bribed'
      | 'spoofed'
      | 'defeat';
    summary: string;
    chips: string[];
  };
}

export type EncounterState = ActiveEncounter;

export interface LogEntry {
  id: string;
  turn: number;
  tone: 'info' | 'cyan' | 'amber' | 'crimson' | 'emerald';
  text: string;
}

export interface RunStats {
  systemsExplored: number;
  wormholesMapped: number;
  probesLaunched: number;
  probesFabricated?: number;
  eventsResolved: number;
  encountersSurvived: number;
  relicSitesFound?: number;
  containersCracked?: number;
  crewLost: number;
  notableEvents: string[];
  defeatReason?: string;
  shipScoreBonus?: number;
}

export interface SectorMapData {
  sectorNumber: number;
  sectorName: string;
  nodes: StarNode[];
  edges: WormholeEdge[];
  startNodeId: string;
  exitNodeId: string;
  worldWidth: number;
  worldHeight: number;
}

export interface GravimetricReading {
  nodeId: string;
  bars: number; // 0..5 displayed bars
  trueBars: number; // underlying bars toward true exit
  trueJumps: number; // BFS shortest-path jumps to true exit
  trend: SignalTrend;
  uncertain: boolean;
  uncertaintyReason?: string;
  interfered: boolean;
  interferenceType: StellarInterferenceType;
  fooledByGhostEcho: boolean;
  ghostEchoNodeId?: string;
  estimatedRangeText?: string;
  bearingRad?: number;
  bearingHalfAngleRad?: number;
  source: 'arrival' | 'probe' | 'sensor_missile' | 'event' | 'upgrade';
  turn: number;
}

export interface TriangulationReading {
  nodeId: string;
  x: number;
  y: number;
  bars: number;
  estimatedJumps: number;
  reliable: boolean;
  turn: number;
}

export interface TriangulationZone {
  centerX: number;
  centerY: number;
  radius: number;
  spreadLabel: 'WIDE' | 'MODERATE' | 'NARROW';
  readingsCount: number;
  candidateNodeIds: string[];
  fromDeepField: boolean;
  tightLock: boolean;
}

export interface ExitSignalState {
  currentReading: GravimetricReading | null;
  previousBars: number | null;
  signalHistory: Record<string, GravimetricReading>;
  triangulationReadings: TriangulationReading[];
  eventZoneBonus: number;
  eventDirectionHintRad: number | null;
  eventJumpHintText: string | null;
  exitLocated: boolean;
  exitLocatedBannerTurn: number | null;
  researchData: number;
  unlockedResearch: ResearchId[];
  signalHistoryOverlayOn: boolean;
  pingMuted: boolean;
}

export interface StationWeaponStockItem {
  stockId: string;
  weaponId: string;
  price: number;
  sold: boolean;
  isBlackMarket?: boolean;
}

export interface StationHackingStock {
  signalSpikeTierAvailable: 0 | 1 | 2 | 3;
  cipherBufferTierAvailable: 0 | 1 | 2 | 3;
  hasPreloader: boolean;
  hasAncientKey: boolean;
}

export interface RelicHackOutcomeModal {
  succeeded: boolean;
  containerName: string;
  difficulty: ContainerDifficulty;
  hackerName: string;
  summaryText: string;
  lootChips: string[];
  loreEntryId?: string | null;
  blueprintReward?: 'full' | 'fragment' | null;
  triggeredGuardian?: boolean;
}

export type MarketGoodId =
  | 'supplies'
  | 'fuel'
  | 'probes'
  | 'hull_repair'
  | 'missiles'
  | 'torpedoes'
  | 'cannonAmmo'
  | 'droneParts'
  | 'voidBombs';

export interface StationMarketItemEntry {
  goodId: MarketGoodId;
  stock: number;
  basePrice: number;
}

export interface StationNegotiationState {
  attempted: boolean;
  succeeded: boolean | null;
  priceMultiplier: number;
  summary: string | null;
}

export interface StationMarketState {
  nodeId: string;
  stationType: StationTypeId;
  items: Record<MarketGoodId, StationMarketItemEntry>;
  negotiation: StationNegotiationState;
}

export interface ActiveCombatDroneRuntime {
  key: string; // hardpointId or bay drone instanceId
  source: 'bay' | 'hardpoint';
  instanceId: string;
  weaponId: string;
  tier: 1 | 2 | 3;
  powerCost: number;
  hull: number;
  maxHull: number;
  jammedTurns: number;
  status: 'active' | 'damaged' | 'destroyed';
  state: DroneCombatState;
  chargeProgress: number;
  chargeTurns: number;
  cooldownTurns?: number;
  launchedThisTurn: boolean;
  partSpentOnLaunch?: boolean;
  launchedAtMs?: number;
  targetAssignment?: WeaponTargetAssignment | null;
  lastActionText?: string;
}

export interface DeployedScoutMission {
  droneInstanceId: string;
  fromNodeId: string;
  targetNodeId: string;
  edgeId: string;
  returnsAtJumpCount: number;
}

export interface DroneSystemsState {
  controlUnitLevel: number; // 0 = none (hardpoints only), 1 = 2 bays, 2 = 3 bays, 3 = 4 bays
  hasLinkAugmentor: boolean; // +15% accuracy, +35% hull & fast-charge on launch
  bayExpansionLevel: number; // 0..2 (+3 hold slots each)
  baseHoldCapacity: number; // 6 for Halcyon, 3 for other ships
  droneHold: OwnedWeaponInstance[];
  scoutMissions: DeployedScoutMission[];
  deployedOutOfCombatIds?: string[];
  outOfCombatPartSpent?: Record<string, boolean>;
}

export interface StationMarketStock {
  nodeId: string;
  weapons: StationWeaponStockItem[];
  drones?: StationWeaponStockItem[];
  reactors: ReactorTypeId[];
  mods: WeaponModId[];
  allowHardpointUpgrade: boolean;
  sellsVoidBombs?: boolean;
  voidBombPrice?: number;
  sellsTorpedoes?: boolean;
  hackingStock?: StationHackingStock;
}

export interface ExpeditionState {
  seed: string;
  shipId: ShipId;
  modularDesign?: ModularShipDesign;
  customShipName?: string;
  captainName?: string;
  gameMode: GameMode;
  ironman: boolean;
  voyageDifficulty: import('../src/data/difficulty').VoyageDifficulty;
  playTimeSeconds: number;
  rngState: number;
  shipJumpCounter: number;
  sector: number;
  turn: number;
  sectorStartTurn: number;
  fastestSectorExitJumps: number | null;
  currentNodeId: string;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  map: SectorMapData;
  resources: ShipResources;
  systems: ShipSystems;
  reactor: ReactorState;
  powerAllocation: PowerAllocation;
  hardpoints: WeaponHardpoint[];
  weaponCargo: OwnedWeaponInstance[];
  droneSystems: DroneSystemsState;
  repairDroneTickCount: number;
  menderDroneTickCount?: number;
  stationMarketStock: StationMarketStock | null;
  stationMarkets?: Record<string, StationMarketState>;
  crew: CrewMember[];
  storyProgress: Record<string, number>;
  seenEventIds: string[];
  logs: LogEntry[];
  stats: RunStats;
  score: number;
  sectorBriefingOpen: boolean;
  activeEvent: ActiveEventModal | null;
  activeEncounter: ActiveEncounter | null;
  activeShipyardChain: ShipyardChainState | null;
  shipyardRefitOpen: boolean;
  horizonGateModalOpen: boolean;
  horizonGateStage: 3 | 6;
  veteranCrewPickerOpen: boolean;
  pendingModeAfterVeteran?: 'extended' | 'endless';
  completedMainVoyage: boolean;
  milestoneBanner: string | null;
  tesseraEmergencyJumpUsed: boolean;
  tesseraNetworkPulseUsed: boolean;
  tesseraTransitCloakActive: boolean;
  activeStance?: ShipStanceId;
  exitSignal: ExitSignalState;
  leftBehindCrew: LeftBehindCrewRecord[];
  crewLog: CrewLogEntry[];
  pendingRecruit: PendingRecruitOffer | null;
  hacking: HackingHardwareState;
  relicCargo: RelicCargoItem[];
  activeRelicSiteNodeId: string | null;
  selectedHackerCrewId: string | null;
  activeHack: ActiveHackState | null;
  pendingRelicOutcome: RelicHackOutcomeModal | null;
  stationServicesNodeId: string | null;
  stationRecruits: StationRecruitOffer[];
  stationPayroll: StationPayrollState | null;
  stationServicesOpen: boolean;
  runTimeline: TimelineEntry[];
  sectorSnapshots: SectorSnapshot[];
  upgradeHistory: UpgradeRecord[];
  crewStartSnapshots: Record<string, CrewStartSnapshot>;
  fallenCrew: FallenCrewEntry[];
  departedCrew: DepartedCrewEntry[];
  shipStartStats: {
    hull: number;
    shields: number;
    evasion: number;
    fuelCap: number;
    sensors: number;
    crewCap: number;
  };
  cumulativeTotals: {
    damageTaken: number;
    hullRepaired: number;
    fuelSpent: number;
    scrapSpent: number;
    blueprintsFound: number;
  };
}

export interface WarpAnimation {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  ctrlX: number;
  ctrlY: number;
  elapsed: number;
  duration: number;
  targetNodeId: string;
  edgeId: string;
  angle: number;
}

export interface ProbeAnimation {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  elapsed: number;
  duration: number;
  edgeId: string;
  targetNodeId: string;
  isSensorMissile?: boolean;
  isScoutDrone?: boolean;
  scoutDroneInstanceId?: string;
}

export interface CanvasVfxState {
  warp: WarpAnimation | null;
  probes: ProbeAnimation[];
  shakeTime: number;
  shakeMagnitude: number;
  damageFlash: number;
  arrivalPulse: {x: number; y: number; elapsed: number; color: string} | null;
  exitRevealWave: {
    x: number;
    y: number;
    elapsed: number;
    duration: number;
  } | null;
}
