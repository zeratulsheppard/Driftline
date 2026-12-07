import {getConfig} from '../constants';
import {
  CHAPTER_ZERO_HANDOFF_REWARDS,
  DEFAULT_CAPTAIN_NAME,
  getCaptainBackgroundDef,
  getCaptainPortraitPreset,
  PATHFINDER_TUTORIAL_CREW,
  sanitizeCaptainName,
  sanitizeShipName,
  type CaptainProfile,
} from '../src/data/chapterZero';
import {computeCrewWage} from '../src/data/crew';
import {pickDeepVoidOrOldNavyEvent} from '../src/data/endlessEvents';
import {
  computeModularDesignStats,
  ModularShipDesign,
} from '../src/data/modularShip';
import {GameMode, getSectorDifficultyScaling} from '../src/data/recapData';
import {
  CHAPTER_ZERO_DIFFICULTY,
  DEFAULT_VOYAGE_DIFFICULTY,
  getDifficultyProfile,
  normalizeVoyageDifficulty,
  type VoyageDifficulty,
} from '../src/data/difficulty';
import {createInitialHackingHardware} from '../src/data/hacking';
import {
  createInitialReactorState,
  PowerSystemKey,
} from '../src/data/reactors';
import {getShipStanceDef, ShipStanceId} from '../src/data/shipModes';
import {
  computeShipStartingResources,
  getShipBlueprint,
  getVesselDisplayName,
} from '../src/data/ships';
import {
  buildIncomingThreatsFromEnemies,
  canManuallyTargetSystems,
  computeRetargetDelay,
  createDefaultWeaponAssignment,
  createEnemySystemHealth,
  getSystemTargetingAccuracyBonus,
  getWeaponTargetingCapability,
  INTERNAL_SYSTEM_ORDER,
  InternalSystemId,
  syncEnemySystemState,
  SYSTEM_TARGET_META,
  TargetableSystemId,
  WeaponTargetAssignment,
} from '../src/data/targeting';
import {
  ALL_DRONE_IDS,
  createInitialHardpoints,
  createWeaponInstance,
  EXOTIC_WEAPON_IDS,
  getDroneLaunchChargeTurns,
  getEffectiveDroneHull,
  getEffectiveWeaponStats,
  getWeaponDef,
  isAttackingDrone,
  isCombatDeployableDrone,
  isDefensiveDrone,
  isSupportHealDrone,
  WEAPON_MOD_LIST,
} from '../src/data/weapons';
import {
  playDroneDestroyedSfx,
  playDroneFireSfx,
  playDroneHitSfx,
  playDroneLaunchSfx,
  playDroneRecallSfx,
} from '../src/utils/audio';
import {
  clearAutosave,
  inspectAutosave,
  writeAutosaveWithBackup,
} from '../src/utils/saveManager';
import {
  adjustCrewLoyalty,
  appendCrewLog,
  applyChoiceMoralReactions,
  applyJumpCrewDynamics,
  clearStationVisit,
  getEffectiveSupplyCost,
  getLivingCrew,
  hasPersonality,
  initializeStationVisit,
  maybeBuildLeftBehindReunionEvent,
} from './crewSystem';
import {
  calculateSkillCheck,
  createEncounter,
  createRecruitCrew,
  createStartingCrew,
  pickEnemyIntent,
  pickEventForNode,
  SKILL_LABELS,
  SPECIES_META,
  UPGRADE_DEFS,
} from './data';
import {
  applyExitHintEffect,
  computeTriangulationZone,
  createInitialExitSignalState,
  evaluateGravimetricReading,
  getPoweredSensorLevel,
  hasResearch,
  RESEARCH_PROJECTS,
  SENSOR_TIER_INFO,
} from './exitSignal';
import {
  activateReserveBattery,
  addDroneToShip,
  adjustSystemPower,
  createInitialDroneSystems,
  createInitialPowerAllocation,
  ensureAmmoCapacityForWeapon,
  findAvailableDroneByRole,
  getEngineerReactorBonus,
  getMaxDroneBays,
  getReactorBreakdown,
  getStanceBonusShieldLayers,
  getWeaponsCrewBonus,
  isInNebulaOrAnomaly,
  reconcilePowerAllocation,
  toggleHardpointPower,
} from './reactorAndWeapons';
import {
  createRng,
  generateRandomSeed,
  hashSeedString,
  normalizeSeed,
} from './prng';
import {scanForNearbyRelicSites} from './relicAndHacking';
import {canTraverseEdge, generateSectorMap} from './sectorGen';
import {getMaxSupplies} from './stationMarket';
import {
  appendTimeline,
  buildCrewStartSnapshots,
  captureSectorSnapshot,
  hydrateExpeditionState,
  recordFallenCrew,
  revealSectorShipyard,
  startShipyardChain,
} from './tesseraAndExtended';
import {
  ActiveCombatDroneRuntime,
  ActiveEncounter,
  CombatEnemy,
  CombatSubsystem,
  CombatTarget,
  CombatTurnPhase,
  ContactArchetype,
  CrewMember,
  CrewQuirk,
  DroneCombatState,
  EncounterEnemySpec,
  EventChoice,
  ExpeditionState,
  HackMode,
  LogEntry,
  ResearchId,
  ResourceDelta,
  ShipId,
  SkillKey,
  StationKey,
  UpgradeKey,
  WormholeEdge,
} from './types';

function cloneState<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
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

export function getEffectiveSensorLevel(state: ExpeditionState): number {
  const powered = getPoweredSensorLevel(state);
  if (powered <= 0) return 0;
  const ship = getShipBlueprint(state.shipId, state.modularDesign);
  const stanceBonus =
    state.shipId === 'shardwing' && state.activeStance === 'precision' ? 1 : 0;
  return powered + ship.modifiers.sensorRangeBonus + stanceBonus;
}

export function switchShipStanceOutOfCombat(
  prev: ExpeditionState,
  stance: ShipStanceId,
): {next: ExpeditionState; changed: boolean} {
  if (prev.shipId !== 'shardwing' || prev.activeEncounter) {
    return {next: prev, changed: false};
  }
  const cur = prev.activeStance ?? 'bastion';
  if (cur === stance) return {next: prev, changed: false};

  const next = cloneState(prev);
  next.activeStance = stance;
  reconcilePowerAllocation(next);
  evaluateGravimetricReading(next, next.currentNodeId, 'upgrade', true);
  if (stance === 'precision') {
    scanForNearbyRelicSites(next, next.currentNodeId, false);
  }
  const stDef = getShipStanceDef(stance);
  next.logs.unshift(
    makeLog(
      next.turn,
      'cyan',
      `Talon Crest shifted to ${stDef.name} (${stDef.wingGeometryLabel}): ${stDef.summary}`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, changed: true};
}

export function getPostLaunchDroneState(
  state: ExpeditionState,
  weaponId: string,
  tier: 1 | 2 | 3,
): {state: DroneCombatState; chargeProgress: number; chargeTurns: number} {
  if (isAttackingDrone(weaponId)) {
    const chargeTurns = getDroneLaunchChargeTurns(weaponId);
    const fastCharge = Boolean(state.droneSystems?.hasLinkAugmentor) || tier >= 3;
    return {
      state: fastCharge ? 'ready' : 'charging',
      chargeProgress: fastCharge ? chargeTurns : 0,
      chargeTurns,
    };
  }
  return {
    state: 'ready',
    chargeProgress: 1,
    chargeTurns: 1,
  };
}

export function isDroneReadyToAct(
  drn: ActiveCombatDroneRuntime,
  state: ExpeditionState,
): boolean {
  if (drn.status === 'destroyed' || drn.state === 'destroyed') return false;
  if (drn.source === 'hardpoint') {
    const hp = state.hardpoints.find((h) => h.id === drn.key);
    if (!hp || !hp.powered || !hp.weapon) return false;
  }
  if (isAttackingDrone(drn.weaponId)) {
    if (drn.state === 'cooldown' || drn.state === 'docked') return false;
    return (
      drn.state === 'ready' ||
      (drn.state === 'launching' && drn.chargeProgress >= drn.chargeTurns)
    );
  }
  return drn.state === 'ready' || drn.state === 'launching';
}

export function getReadyWeaponAndDroneCounts(
  state: ExpeditionState,
  enc: ActiveEncounter,
): {readyWeapons: number; readyAttackingDrones: number; readyDefenseDrones: number; readyHealDrones: number} {
  const wpnCrew = getWeaponsCrewBonus(state);
  let heavyReduced = false;
  let readyWeapons = 0;

  if (enc.playerSubsystems.weapons <= 0) {
    for (const hp of state.hardpoints ?? []) {
      if (!hp.weapon || !hp.powered) continue;
      const stats = getEffectiveWeaponStats(hp.weapon);
      if (
        stats.def.isPassiveDefense ||
        stats.def.isDrone ||
        stats.def.specialEffect === 'void_bomb_aoe'
      ) {
        continue;
      }
      let effCharge = stats.chargeTurns;
      if (
        wpnCrew.heavyChargeReduction &&
        !heavyReduced &&
        stats.def.size === 'heavy' &&
        effCharge >= 2
      ) {
        effCharge = Math.max(1, effCharge - 1);
        heavyReduced = true;
      }
      const curCharge = enc.weaponCharges?.[hp.id] ?? effCharge;
      const hasAmmo =
        stats.def.ammoType === 'none' ||
        (stats.def.ammoType === 'missiles' &&
          state.resources.missiles >= stats.def.ammoCost) ||
        (stats.def.ammoType === 'torpedoes' &&
          state.resources.torpedoes >= stats.def.ammoCost) ||
        (stats.def.ammoType === 'cannon' && state.resources.cannonAmmo > 0);
      if (curCharge >= effCharge && hasAmmo) {
        readyWeapons += 1;
      }
    }
  }

  let readyAttackingDrones = 0;
  let readyDefenseDrones = 0;
  let readyHealDrones = 0;
  for (const drn of enc.activeDrones ?? []) {
    if (!isDroneReadyToAct(drn, state)) continue;
    if (isAttackingDrone(drn.weaponId)) readyAttackingDrones += 1;
    else if (isDefensiveDrone(drn.weaponId)) readyDefenseDrones += 1;
    else if (isSupportHealDrone(drn.weaponId)) readyHealDrones += 1;
  }
  return {
    readyWeapons,
    readyAttackingDrones,
    readyDefenseDrones,
    readyHealDrones,
  };
}

export function initializeEncounterCombatState(
  state: ExpeditionState,
  enc: ActiveEncounter,
  options?: {ambushCloaked?: boolean; defaultTargetingMode?: 'focus' | 'auto'},
): ActiveEncounter {
  reconcilePowerAllocation(state);
  state.reactor.batteryUsedThisCombat = false;
  const basePoweredShd = state.powerAllocation?.shields ?? enc.playerMaxShields;
  const stanceShdBonus =
    basePoweredShd > 0 ? getStanceBonusShieldLayers(state) : 0;
  const totalShd = basePoweredShd + stanceShdBonus;
  enc.playerMaxShields = totalShd;
  enc.playerShields = totalShd;
  enc.turnPhase = 'planning';
  enc.cloakActivatedThisTurn = false;
  enc.fortressActivatedThisTurn = false;
  enc.stanceSwitchedThisTurn = false;
  enc.broadsideActivatedThisTurn = false;
  enc.overchargeUsedThisTurn = false;
  enc.firedWeaponsThisTurn = false;
  enc.weaponCharges = {};
  enc.deployedDrones = {};
  enc.activeDrones = [];
  enc.lastDroneAnimEvent = null;
  enc.voidBombUsedThisCombat = false;
  enc.decloakStrikeReady = false;
  enc.ambushFlatFootedTurn = false;
  enc.stanceCooldown = 0;
  enc.weaponTargets = {};
  enc.previousTurnTargets = {};
  enc.interceptionEvents = [];
  enc.showTargetLines = true;

  if (state.shipId === 'shardwing' && state.activeStance === 'precision') {
    enc.selectedTarget = 'weapons';
  }

  if (options?.ambushCloaked) {
    enc.cloakTurns = 2;
    enc.ambushFlatFootedTurn = true;
    enc.decloakStrikeReady = true;
    enc.log.unshift(
      'CLOAK AMBUSH! Enemy ships caught flat-footed on Turn 1 — fire Torpedoes or Void Bomb for +50% DECLOAK STRIKE!',
    );
  }

  const defMode = options?.defaultTargetingMode ?? 'focus';
  for (const hp of state.hardpoints) {
    if (hp.weapon) {
      const st = getEffectiveWeaponStats(hp.weapon);
      enc.weaponCharges[hp.id] = st.chargeTurns; // start charged on turn 1
      enc.weaponTargets[hp.id] = createDefaultWeaponAssignment(
        hp.id,
        st.def,
        enc,
        defMode,
      );
    }
  }

  // Carry over any bay drones already pre-launched outside combat as Ready!
  const preDeployedIds = state.droneSystems?.deployedOutOfCombatIds ?? [];
  for (const instId of preDeployedIds) {
    const holdDrone = (state.droneSystems?.droneHold ?? []).find(
      (d) => d.instanceId === instId,
    );
    if (!holdDrone) continue;
    const st = getEffectiveWeaponStats(holdDrone);
    const maxHull = getEffectiveDroneHull(
      holdDrone,
      Boolean(state.droneSystems?.hasLinkAugmentor),
    );
    const chargeTurns = getDroneLaunchChargeTurns(holdDrone.weaponId);
    const assign = createDefaultWeaponAssignment(
      holdDrone.instanceId,
      st.def,
      enc,
      defMode,
    );
    enc.weaponTargets[holdDrone.instanceId] = assign;
    enc.activeDrones.push({
      key: holdDrone.instanceId,
      source: 'bay',
      instanceId: holdDrone.instanceId,
      weaponId: holdDrone.weaponId,
      tier: holdDrone.tier,
      powerCost: st.powerCost,
      hull: maxHull,
      maxHull,
      jammedTurns: 0,
      status: 'active',
      state: 'ready',
      chargeProgress: chargeTurns,
      chargeTurns,
      cooldownTurns: 0,
      launchedThisTurn: false,
      partSpentOnLaunch: false,
      targetAssignment: assign,
    });
  }
  if (state.droneSystems) {
    state.droneSystems.deployedOutOfCombatIds = [];
    state.droneSystems.outOfCombatPartSpent = {};
  }

  enc.incomingThreats = buildIncomingThreatsFromEnemies(enc.enemies, enc.turn);
  return enc;
}

export interface NewExpeditionOptions {
  gameMode?: GameMode;
  ironman?: boolean;
  voyageDifficulty?: import('../src/data/difficulty').VoyageDifficulty;
  modularDesign?: ModularShipDesign | null;
  customShipName?: string;
  captainName?: string;
  captainProfile?: CaptainProfile | null;
  applyChapterZeroRewards?: boolean;
  collapseHullStrain?: boolean;
}

export function createNewExpedition(
  rawSeed?: string,
  startingSector = 1,
  initialScore = 0,
  shipId: ShipId = 'vanguard',
  options?: NewExpeditionOptions,
): ExpeditionState {
  const seed = rawSeed ? normalizeSeed(rawSeed) : generateRandomSeed();
  const gameMode: GameMode = options?.gameMode ?? 'standard';
  const ironman = Boolean(options?.ironman);
  // Chapter 0 is a fixed-balance tutorial — force Easy regardless of selector.
  const voyageDifficulty: VoyageDifficulty = options?.applyChapterZeroRewards
    ? CHAPTER_ZERO_DIFFICULTY
    : normalizeVoyageDifficulty(options?.voyageDifficulty ?? DEFAULT_VOYAGE_DIFFICULTY);
  const difficultyProfile = getDifficultyProfile(voyageDifficulty);
  const modularDesign =
    shipId === 'tessera' && options?.modularDesign
      ? {...options.modularDesign}
      : undefined;
  const sector = Math.max(1, startingSector);
  const ship = getShipBlueprint(shipId, modularDesign);
  const systems = {...ship.startingSystems};
  const effectiveSensors = systems.sensors + ship.modifiers.sensorRangeBonus;
  const map = generateSectorMap(
    seed,
    sector,
    effectiveSensors,
    ship.modifiers.sensorRangeBonus > 0,
    voyageDifficulty,
  );
  const crew = createStartingCrew(seed, ship.id, modularDesign);
  const startRes = computeShipStartingResources(ship);

  const vesselName = sanitizeShipName(options?.customShipName, ship.shipName);
  if (modularDesign) {
    modularDesign.name = vesselName;
  }

  // Apply Captain Identity (All Ships & Modes) + Chapter 0 Profile/Background Bonus if set
  const capProfile = options?.captainProfile ?? null;
  const bgDef = capProfile
    ? getCaptainBackgroundDef(capProfile.background)
    : null;
  const resolvedCaptainName = sanitizeCaptainName(
    options?.captainName ?? capProfile?.name,
    DEFAULT_CAPTAIN_NAME,
  );
  if (crew.length > 0) {
    crew[0].isCaptain = true;
    crew[0].name = resolvedCaptainName;
  }
  if (capProfile && bgDef && crew.length > 0) {
    const capPreset = getCaptainPortraitPreset(capProfile.portraitId);
    const lead = crew[0];
    lead.name = resolvedCaptainName;
    lead.species = capProfile.species;
    lead.background = `Orrery ${bgDef.name}`;
    lead.portraitSeed = capPreset.seed;
    lead.skills[bgDef.primarySkill] = Math.min(
      5,
      Math.max(3, lead.skills[bgDef.primarySkill] + 1),
    );
    lead.skills[bgDef.secondarySkill] = Math.min(
      5,
      lead.skills[bgDef.secondarySkill] + 1,
    );

    // Carry over Pathfinder specialist crew cleanly trimmed to fit the chosen ship's roster
    for (let idx = 1; idx < crew.length && idx - 1 < PATHFINDER_TUTORIAL_CREW.length; idx++) {
      const tpl = PATHFINDER_TUTORIAL_CREW[idx - 1];
      const slot = crew[idx];
      slot.name = tpl.name;
      slot.species = tpl.species;
      slot.background = tpl.roleTitle;
    }

    if (bgDef.bonusFuel > 0) {
      startRes.maxFuel += bgDef.bonusFuel;
      startRes.fuel = Math.min(startRes.maxFuel, startRes.fuel + bgDef.bonusFuel);
    }
    if (bgDef.bonusProbes > 0) {
      startRes.probes += bgDef.bonusProbes;
    }
    if (bgDef.bonusScrap > 0) {
      startRes.scrap += bgDef.bonusScrap;
    }
    if (bgDef.bonusMaxHull > 0) {
      startRes.maxHull += bgDef.bonusMaxHull;
    }
    if (bgDef.bonusLoyalty > 0) {
      for (const m of crew) {
        m.loyalty = Math.min(100, m.loyalty + bgDef.bonusLoyalty);
      }
    }
  }

  // Modest balanced Chapter 0 handoff rewards (+10 Scrap, +1 Probe)
  if (options?.applyChapterZeroRewards) {
    startRes.scrap += CHAPTER_ZERO_HANDOFF_REWARDS.bonusScrap;
    startRes.probes += CHAPTER_ZERO_HANDOFF_REWARDS.bonusProbes;
  }

  // Voyage Difficulty: scale starting resources without lifting hard caps.
  {
    const srm = difficultyProfile.startingResourceMult;
    startRes.fuel = Math.max(0, Math.min(startRes.maxFuel, Math.round(startRes.fuel * srm.fuel)));
    startRes.supplies = Math.max(0, Math.round(startRes.supplies * srm.supplies));
    startRes.scrap = Math.max(0, Math.round(startRes.scrap * srm.scrap));
    startRes.probes = Math.max(0, Math.round(startRes.probes * srm.probes));
    // Advanced: 1 fewer starting probe on top of the multiplier.
    const probeDelta = difficultyProfile.extras.startingProbeDelta;
    if (probeDelta !== 0) {
      startRes.probes = Math.max(0, startRes.probes + probeDelta);
    }
  }

  const collapseHullPenalty = options?.collapseHullStrain
    ? CHAPTER_ZERO_HANDOFF_REWARDS.collapseStrainHullPenalty
    : 0;
  const startingHullNow = Math.max(
    6,
    startRes.maxHull - collapseHullPenalty,
  );

  const firstConnectedEdge = map.edges.find(
    (e) => e.from === map.startNodeId || e.to === map.startNodeId,
  );
  const firstNeighborId = firstConnectedEdge
    ? firstConnectedEdge.from === map.startNodeId
      ? firstConnectedEdge.to
      : firstConnectedEdge.from
    : null;

  const oraclePureBonusData =
    shipId === 'tessera' &&
    modularDesign &&
    computeModularDesignStats(modularDesign).pureLineage === 'oracle'
      ? 2
      : 0;
  const initExitSignal = createInitialExitSignalState(ship.id);
  initExitSignal.researchData += oraclePureBonusData + (bgDef?.bonusLabData ?? 0);

  const state: ExpeditionState = {
    seed,
    shipId: ship.id,
    modularDesign,
    customShipName: vesselName,
    captainName: resolvedCaptainName,
    gameMode,
    ironman,
    voyageDifficulty,
    playTimeSeconds: 0,
    rngState: hashSeedString(seed),
    shipJumpCounter: 0,
    sector,
    turn: 1,
    sectorStartTurn: 1,
    fastestSectorExitJumps: null,
    currentNodeId: map.startNodeId,
    selectedNodeId: firstNeighborId,
    selectedEdgeId: firstConnectedEdge?.id ?? null,
    map,
    resources: {
      fuel: startRes.fuel,
      maxFuel: startRes.maxFuel,
      supplies: startRes.supplies,
      maxSupplies: Math.max(36, startRes.supplies + 16),
      hull: startingHullNow,
      maxHull: startRes.maxHull,
      scrap: startRes.scrap,
      probes: startRes.probes,
      missiles: startRes.missiles,
      maxMissiles: startRes.maxMissiles,
      torpedoes: startRes.torpedoes,
      maxTorpedoes: startRes.maxTorpedoes,
      voidBombs: startRes.voidBombs,
      maxVoidBombs: startRes.maxVoidBombs,
      cannonAmmo: startRes.cannonAmmo,
      maxCannonAmmo: startRes.maxCannonAmmo,
      droneParts: startRes.droneParts,
      maxDroneParts: startRes.maxDroneParts,
    },
    systems,
    reactor: createInitialReactorState(),
    powerAllocation: {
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
    },
    hardpoints: createInitialHardpoints(ship.id, modularDesign),
    weaponCargo: [],
    droneSystems: createInitialDroneSystems(ship.id),
    repairDroneTickCount: 0,
    menderDroneTickCount: 0,
    stationMarketStock: null,
    stationMarkets: {},
    crew,
    storyProgress: {},
    seenEventIds: [],
    logs: [
      ...(capProfile && bgDef
        ? [
            makeLog(
              1,
              'emerald',
              `Capt. ${resolvedCaptainName} (${bgDef.name}) & survey crew transferred aboard ${vesselName}. Bonus: ${bgDef.bonusSummary}.${options?.collapseHullStrain ? ` Collapse Hull Strain active (-${collapseHullPenalty} Hull).` : ''}`,
            ),
          ]
        : []),
      makeLog(
        1,
        'cyan',
        `${vesselName} (${ship.className} · ${ship.role}${ironman ? ' · IRONMAN' : ''}) under Capt. ${resolvedCaptainName} online // Seed ${seed}. Perk: ${ship.explorationPerkName}.`,
      ),
      makeLog(
        1,
        'info',
        `Gravimetric receiver online in ${map.sectorName}. Track the Exit Signal, Log Readings to triangulate, or seek Old Navy Shipyards.`,
      ),
    ],
    stats: {
      systemsExplored: 1,
      wormholesMapped: map.edges.filter((e) => e.surveyed).length,
      probesLaunched: 0,
      probesFabricated: 0,
      eventsResolved: 0,
      encountersSurvived: 0,
      relicSitesFound: 0,
      containersCracked: 0,
      crewLost: 0,
      notableEvents: [`Capt. ${resolvedCaptainName} launched ${vesselName} into ${map.sectorName}`],
    },
    score: initialScore,
    sectorBriefingOpen: false,
    activeEvent: null,
    activeEncounter: null,
    activeShipyardChain: null,
    shipyardRefitOpen: false,
    horizonGateModalOpen: false,
    horizonGateStage: 3,
    veteranCrewPickerOpen: false,
    completedMainVoyage: false,
    milestoneBanner: null,
    tesseraEmergencyJumpUsed: false,
    tesseraNetworkPulseUsed: false,
    tesseraTransitCloakActive: false,
    activeStance: ship.id === 'shardwing' ? 'bastion' : undefined,
    exitSignal: initExitSignal,
    leftBehindCrew: [],
    crewLog: crew.map((c, idx) => ({
      id: `clog_init_${idx}`,
      turn: 1,
      sector,
      kind: 'HIRED' as const,
      crewName: c.name,
      text: c.isCaptain
        ? `Assumed command of ${vesselName} as Captain (${c.background}, ${c.species}).`
        : `Signed onto ${vesselName} as ${c.background} (${c.species}, wage ${c.wage}S/dock).`,
    })),
    hacking: createInitialHackingHardware(),
    relicCargo: [],
    activeRelicSiteNodeId: null,
    selectedHackerCrewId: null,
    activeHack: null,
    pendingRelicOutcome: null,
    pendingRecruit: null,
    stationServicesNodeId: null,
    stationRecruits: [],
    stationPayroll: null,
    stationServicesOpen: false,
    runTimeline: [],
    sectorSnapshots: [],
    upgradeHistory: [],
    crewStartSnapshots: buildCrewStartSnapshots(crew, sector, 1),
    fallenCrew: [],
    departedCrew: [],
    shipStartStats: {
      hull: startRes.maxHull,
      shields: ship.stats.shields,
      evasion: ship.stats.evasion,
      fuelCap: startRes.maxFuel,
      sensors: systems.sensors,
      crewCap: ship.stats.baseCrewCapacity,
    },
    cumulativeTotals: {
      damageTaken: 0,
      hullRepaired: 0,
      fuelSpent: 0,
      scrapSpent: 0,
      blueprintsFound: 0,
    },
  };

  state.powerAllocation = createInitialPowerAllocation(state);
  reconcilePowerAllocation(state);

  captureSectorSnapshot(state, 'start');
  appendTimeline(
    state,
    'milestone',
    `Launched ${vesselName} (${gameMode.toUpperCase()})`,
    `Capt. ${resolvedCaptainName} departed into ${map.sectorName} with ${crew.length} crew aboard ${vesselName} (${ship.className}, Seed ${seed}${ironman ? ', IRONMAN MODE' : ''}).`,
  );
  evaluateGravimetricReading(state, map.startNodeId, 'arrival', true);
  scanForNearbyRelicSites(state, map.startNodeId, false);
  return state;
}

export function saveExpeditionToStorage(state: ExpeditionState): void {
  writeAutosaveWithBackup(state);
}

export function loadExpeditionFromStorage(): ExpeditionState | null {
  const inspection = inspectAutosave();
  if (!inspection.envelope) return null;
  return hydrateExpeditionState(inspection.envelope.state);
}

export function clearSavedExpedition(includeBackup = false): void {
  clearAutosave(includeBackup);
}

export function revealAroundNode(
  state: ExpeditionState,
  centerNodeId: string,
  radius: number,
  autoSurveyEdges = false,
): {revealedNodes: number; revealedEdges: number} {
  const center = state.map.nodes.find((n) => n.id === centerNodeId);
  if (!center) return {revealedNodes: 0, revealedEdges: 0};

  let revealedNodes = 0;
  let revealedEdges = 0;

  for (const node of state.map.nodes) {
    const d = Math.hypot(node.x - center.x, node.y - center.y);
    if (d <= radius) {
      if (node.visibility === 'hidden' || node.visibility === 'rumored') {
        node.visibility = 'scanned';
        revealedNodes++;
      }
    }
  }

  if (autoSurveyEdges) {
    for (const edge of state.map.edges) {
      if (edge.surveyed) continue;
      const a = state.map.nodes.find((n) => n.id === edge.from);
      const b = state.map.nodes.find((n) => n.id === edge.to);
      if (!a || !b) continue;
      if (
        (a.visibility === 'scanned' || a.visibility === 'visited') &&
        (b.visibility === 'scanned' || b.visibility === 'visited') &&
        (Math.hypot(a.x - center.x, a.y - center.y) <= radius * 0.72 ||
          Math.hypot(b.x - center.x, b.y - center.y) <= radius * 0.72)
      ) {
        edge.surveyed = true;
        revealedEdges++;
      }
    }
  }

  return {revealedNodes, revealedEdges};
}

export function revealOneExtraHop(
  state: ExpeditionState,
  fromNodeId: string,
  surveyLinks = true,
): {nodesFound: number; edgesFound: number} {
  let nodesFound = 0;
  let edgesFound = 0;
  for (const edge of state.map.edges) {
    if (edge.collapsed) continue;
    if (edge.from === fromNodeId || edge.to === fromNodeId) {
      const farId = edge.from === fromNodeId ? edge.to : edge.from;
      const farNode = state.map.nodes.find((n) => n.id === farId);
      if (farNode && farNode.visibility === 'hidden') {
        farNode.visibility = 'scanned';
        nodesFound++;
      } else if (farNode && farNode.visibility === 'rumored') {
        farNode.visibility = 'scanned';
        nodesFound++;
      }
      if (surveyLinks && !edge.surveyed) {
        edge.surveyed = true;
        state.stats.wormholesMapped += 1;
        edgesFound++;
      }
    }
  }
  return {nodesFound, edgesFound};
}

export function getHeavyHullStrainChance(state: ExpeditionState): number {
  const ship = getShipBlueprint(state.shipId, state.modularDesign);
  const baseChance = ship.modifiers.heavyHullStrainBaseChance ?? 0;
  if (baseChance <= 0) return 0;
  const enginesLevel = Math.max(1, state.systems.propulsion ?? 1);
  return Math.max(
    0.1,
    Number((baseChance - (enginesLevel - 1) * 0.05).toFixed(4)),
  );
}

export function hasHeavyFuelPenalty(state: ExpeditionState): boolean {
  return getHeavyHullStrainChance(state) > 0;
}

export function getEffectiveFuelCost(
  baseFuelCost: number,
  state: ExpeditionState,
  _edge?: WormholeEdge | null,
  _respectFog = false,
): number {
  const ship = getShipBlueprint(state.shipId, state.modularDesign);
  let cost = baseFuelCost;
  if (state.systems.propulsion >= 2 && cost >= 2) {
    cost -= 1;
  }
  const propOfficer = state.crew.find(
    (c) => c.alive && c.station === 'propulsion',
  );
  if (propOfficer && propOfficer.skills.mechanics >= 4 && cost >= 2) {
    cost -= 1;
  }
  const vectorReduction =
    state.shipId === 'shardwing' && state.activeStance === 'vector' ? 1 : 0;
  cost = Math.max(1, cost + ship.modifiers.extraFuelPerJump - vectorReduction);
  return cost;
}

export function finalizeExpeditionScore(state: ExpeditionState): void {
  if (state.stats.shipScoreBonus !== undefined) return;
  state.stats.shipScoreBonus = 0;
}

/**
 * Rolls a deterministic seeded integer from 2 to 5 (inclusive) for Survey World
 * planetary supply recovery, advancing `state.rngState` so save/reload stays deterministic.
 */
export function rollPlanetarySurveySupplies(
  state: ExpeditionState,
  nodeId: string,
): number {
  const curRngState =
    typeof state.rngState === 'number' && Number.isFinite(state.rngState)
      ? state.rngState
      : hashSeedString(state.seed);
  const mixedState =
    (curRngState ^
      hashSeedString(`planet_survey:s${state.sector}:${nodeId}`)) |
    0;
  const rng = createRng(state.seed, mixedState);
  const supplies = 2 + Math.floor(rng.next() * 4);
  state.rngState = rng.getState();
  return supplies;
}

/**
 * Performs a one-time planetary survey on an un-surveyed Survey World ('planet'),
 * always recovering a seeded random integer of 2-5 Supplies.
 */
export function surveyPlanetSystem(
  prev: ExpeditionState,
  nodeId?: string,
): {
  next: ExpeditionState;
  surveyed: boolean;
  suppliesGained: number;
  nodeName: string;
} {
  const targetId = nodeId ?? prev.currentNodeId;
  const existing = prev.map.nodes.find((n) => n.id === targetId);
  if (
    !existing ||
    existing.id !== prev.currentNodeId ||
    existing.type !== 'planet' ||
    existing.surveyed
  ) {
    return {
      next: prev,
      surveyed: false,
      suppliesGained: 0,
      nodeName: existing?.name ?? 'Survey World',
    };
  }

  const next = cloneState(prev);
  const node = next.map.nodes.find((n) => n.id === targetId);
  if (!node || node.type !== 'planet' || node.surveyed) {
    return {
      next: prev,
      surveyed: false,
      suppliesGained: 0,
      nodeName: node?.name ?? 'Survey World',
    };
  }

  const rawSuppliesGained = rollPlanetarySurveySupplies(next, node.id);
  const suppliesGained = Math.max(
    1,
    Math.round(rawSuppliesGained * getDifficultyProfile(next.voyageDifficulty).rewardMult.resources),
  );
  node.surveyed = true;
  next.resources.supplies += suppliesGained;
  next.resources.maxSupplies = Math.max(
    next.resources.maxSupplies,
    next.resources.supplies,
  );
  const labMult = 1 + Math.max(0, next.systems.lab - 1) * 0.15;
  next.score += Math.round(50 * labMult);

  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Planetary survey complete at ${node.name}: +${suppliesGained} supplies recovered.`,
    ),
  );
  next.logs = next.logs.slice(0, 40);

  return {
    next,
    surveyed: true,
    suppliesGained,
    nodeName: node.name,
  };
}

export function applyCrewStressAndQuirks(
  crew: CrewMember[],
  rawDelta: number,
  quartersLevel: number,
  seed: string,
  turn: number,
  logs: LogEntry[],
  source: 'general' | 'combat' | 'hazard' = 'general',
  voyageDifficulty: VoyageDifficulty = DEFAULT_VOYAGE_DIFFICULTY,
): void {
  const stressMult =
    getConfig('stressGainRate') * getDifficultyProfile(voyageDifficulty).stressGainMult;
  const rng = createRng(`${seed}:stress:${turn}`);
  const quirkPool: CrewQuirk[] = ['paranoia', 'insomnia', 'insubordination'];

  for (const member of crew) {
    if (!member.alive) continue;
    const speciesFactor = SPECIES_META[member.species].stressFactor;
    let delta = rawDelta;
    if (delta > 0) {
      const quartersMit = Math.max(0.55, 1 - (quartersLevel - 1) * 0.14);
      let traitFactor = 1.0;
      if (
        (source === 'combat' || source === 'hazard') &&
        hasPersonality(member, 'brave')
      ) {
        traitFactor *= 0.75;
      }
      if (source === 'hazard' && hasPersonality(member, 'hothead')) {
        traitFactor *= 1.25;
      }
      delta = Math.round(
        delta * speciesFactor * stressMult * quartersMit * traitFactor,
      );
    } else if (delta < 0 && member.quirks.includes('insomnia')) {
      delta = Math.round(delta * 0.5);
    }

    member.stress = Math.max(0, Math.min(100, member.stress + delta));

    if (member.stress >= 72 && member.quirks.length < 2 && rng.chance(0.45)) {
      const available = quirkPool.filter((q) => !member.quirks.includes(q));
      if (available.length > 0) {
        const gained = rng.pick(available);
        member.quirks.push(gained);
        logs.unshift(
          makeLog(
            turn,
            'amber',
            `${member.name} developed stress quirk: ${gained.toUpperCase()}.`,
          ),
        );
      }
    } else if (member.stress <= 22 && member.quirks.length > 0) {
      const removed = member.quirks.pop();
      if (removed) {
        logs.unshift(
          makeLog(
            turn,
            'emerald',
            `${member.name} recovered from ${removed.toUpperCase()} after decompression.`,
          ),
        );
      }
    }
  }
}

export function grantCrewXp(
  crew: CrewMember,
  skill: SkillKey,
  turn: number,
  logs: LogEntry[],
  stateForMentorAndLog?: ExpeditionState,
): boolean {
  if (!crew.alive || crew.skills[skill] >= 5) return false;
  let xpStep = 1;
  if (stateForMentorAndLog && crew.station !== 'unassigned') {
    const hasStationMentor = stateForMentorAndLog.crew.some(
      (other) =>
        other.alive &&
        other.id !== crew.id &&
        other.station === crew.station &&
        hasPersonality(other, 'mentor'),
    );
    if (hasStationMentor) {
      xpStep = 1.5; // +50% Mentor XP bonus
    }
  }

  crew.xp[skill] = Number(((crew.xp[skill] ?? 0) + xpStep).toFixed(2));
  crew.careerXp = (crew.careerXp ?? 0) + Math.round(xpStep * 18);

  if (crew.xp[skill] >= 2) {
    crew.xp[skill] = 0;
    crew.skills[skill] = Math.min(5, crew.skills[skill] + 1);
    crew.wage = computeCrewWage(crew.skills, crew.personalityTraits ?? []);
    crew.careerXp = (crew.careerXp ?? 0) + 25;
    logs.unshift(
      makeLog(
        turn,
        'emerald',
        `${crew.name} leveled up ${SKILL_LABELS[skill]} to Lv.${crew.skills[skill]}!`,
      ),
    );
    if (stateForMentorAndLog) {
      appendCrewLog(
        stateForMentorAndLog,
        'PROMOTED',
        crew.name,
        `Leveled ${SKILL_LABELS[skill]} to Lv.${crew.skills[skill]} through field experience.`,
      );
    }
    return true;
  }
  return false;
}

/**
 * Applies a Telemetry Probe scan OR Vanguard Sensor-Head Missile scan on an adjacent link.
 */
export function resolveProbeScan(
  prev: ExpeditionState,
  edgeId: string,
  isSensorMissile = false,
): {
  next: ExpeditionState;
  summary: string;
  newlyLocatedExit: boolean;
  strongestBars: number;
} {
  const next: ExpeditionState = cloneState(prev);
  const edge = next.map.edges.find((e) => e.id === edgeId);
  if (!edge) {
    return {
      next: prev,
      summary: 'Invalid wormhole',
      newlyLocatedExit: false,
      strongestBars: 0,
    };
  }

  if (isSensorMissile) {
    if (next.resources.missiles <= 0) {
      return {
        next: prev,
        summary: 'No missiles available',
        newlyLocatedExit: false,
        strongestBars: 0,
      };
    }
    next.resources.missiles -= 1;
  } else {
    if (next.resources.probes <= 0) {
      return {
        next: prev,
        summary: 'No probes available',
        newlyLocatedExit: false,
        strongestBars: 0,
      };
    }
    next.resources.probes -= 1;
  }
  next.stats.probesLaunched += 1;

  const targetId = edge.from === next.currentNodeId ? edge.to : edge.from;
  const targetNode = next.map.nodes.find((n) => n.id === targetId);

  let mappedNew = false;
  if (!edge.surveyed) {
    edge.surveyed = true;
    next.stats.wormholesMapped += 1;
    mappedNew = true;
  }

  if (targetNode && targetNode.visibility !== 'visited') {
    targetNode.visibility = 'scanned';
  }

  let newlyLocatedExit = false;
  let strongestBars = 0;
  let probeSignalSummary = '';

  // Capture gravimetric reading from the probed destination system!
  if (targetNode) {
    scanForNearbyRelicSites(next, targetNode.id, true);
    const res = evaluateGravimetricReading(
      next,
      targetNode.id,
      isSensorMissile ? 'sensor_missile' : 'probe',
      false,
    );
    strongestBars = res.reading.bars;
    if (res.newlyLocatedExit) newlyLocatedExit = true;
    probeSignalSummary = ` Exit Signal: ${res.reading.bars}/5 bars${
      res.reading.uncertain ? ' (?)' : ''
    }.`;

    // Long-Range Telemetry research lets probes narrow triangulation zone passively
    if (hasResearch(next, 'long_range_telemetry')) {
      next.exitSignal.eventZoneBonus += 0.25;
    }
  }

  let extraHops = 0;
  let secondHopSignalCount = 0;
  if (isSensorMissile && targetNode) {
    // Vanguard "Longreach" Sensor-Head Missile scans an extra hop AND takes gravimetric readings 2 jumps away!
    const hopRes = revealOneExtraHop(next, targetNode.id, true);
    extraHops = hopRes.edgesFound + hopRes.nodesFound;

    for (const neighborEdge of next.map.edges) {
      if (neighborEdge.collapsed) continue;
      if (
        neighborEdge.from === targetNode.id ||
        neighborEdge.to === targetNode.id
      ) {
        const farId =
          neighborEdge.from === targetNode.id
            ? neighborEdge.to
            : neighborEdge.from;
        if (farId === next.currentNodeId) continue;
        const farRes = evaluateGravimetricReading(
          next,
          farId,
          'sensor_missile',
          false,
        );
        secondHopSignalCount += 1;
        if (farRes.reading.bars > strongestBars) {
          strongestBars = farRes.reading.bars;
        }
        if (farRes.newlyLocatedExit) newlyLocatedExit = true;
      }
    }
  } else {
    const effSensors = getEffectiveSensorLevel(next);
    const sensorsOfficer = next.crew.find(
      (c) => c.alive && c.station === 'sensors',
    );
    if (
      targetNode &&
      (effSensors >= 2 || (sensorsOfficer && sensorsOfficer.skills.science >= 3))
    ) {
      for (const neighborEdge of next.map.edges) {
        if (
          neighborEdge.from === targetNode.id ||
          neighborEdge.to === targetNode.id
        ) {
          const farId =
            neighborEdge.from === targetNode.id
              ? neighborEdge.to
              : neighborEdge.from;
          const farNode = next.map.nodes.find((n) => n.id === farId);
          if (farNode && farNode.visibility === 'hidden') {
            farNode.visibility = 'rumored';
          }
          if (effSensors >= 3 && !neighborEdge.surveyed) {
            neighborEdge.surveyed = true;
            next.stats.wormholesMapped += 1;
          }
        }
      }
    }
  }

  const labBonus = 1 + (next.systems.lab - 1) * 0.15;
  const pts = Math.round(
    (mappedNew ? getConfig('scorePerWormhole') : 20) * labBonus +
      (isSensorMissile ? 35 : 0),
  );
  next.score += pts;

  const hazLabel =
    edge.hazard === 'none' ? 'Clear' : edge.hazard.replace('_', ' ');
  const dirLabel = edge.directed ? 'One-Way' : 'Two-Way';
  const summary = isSensorMissile
    ? `Sensor-Head Missile scanned ${targetNode?.name ?? 'system'} (${edge.stability}, ${dirLabel}, ${hazLabel}) + ${extraHops} 2-hop links (${secondHopSignalCount} remote signal pings, peak ${strongestBars}/5 bars)!`
    : `Probe scanned ${targetNode?.name ?? 'system'} (${edge.stability}, ${dirLabel}, ${hazLabel}).${probeSignalSummary}`;
  next.logs.unshift(makeLog(next.turn, isSensorMissile ? 'amber' : 'cyan', summary));
  if (newlyLocatedExit) {
    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        'HORIZON EXIT SIGNAL LOCKED! Probe telemetry pinpointed the Exit Wormhole!',
      ),
    );
  }
  next.logs = next.logs.slice(0, 40);

  return {next, summary, newlyLocatedExit, strongestBars};
}

/**
 * Resolves a Scout Drone recon flight into an adjacent star-chart node/wormhole.
 * Captures Exit Signal reading, reveals node, wormhole & hidden sites.
 * If the wormhole is collapsing or hostiles lurk at destination, the Scout Drone
 * is permanently destroyed; otherwise it returns automatically after 1 jump!
 */
export function resolveScoutDroneScan(
  prev: ExpeditionState,
  edgeId: string,
  scoutInstanceId?: string,
): {
  next: ExpeditionState;
  summary: string;
  newlyLocatedExit: boolean;
  strongestBars: number;
  droneDestroyed: boolean;
} {
  const next: ExpeditionState = cloneState(prev);
  if (!next.droneSystems) {
    next.droneSystems = createInitialDroneSystems(next.shipId);
  }
  const edge = next.map.edges.find((e) => e.id === edgeId);
  if (!edge) {
    return {
      next: prev,
      summary: 'Invalid wormhole link.',
      newlyLocatedExit: false,
      strongestBars: 0,
      droneDestroyed: false,
    };
  }

  // Locate the Scout Drone in Drone Hold or mounted hardpoint
  const foundScout = scoutInstanceId
    ? next.droneSystems.droneHold.find((d) => d.instanceId === scoutInstanceId)
      ? {
          instance: next.droneSystems.droneHold.find(
            (d) => d.instanceId === scoutInstanceId,
          )!,
          source: 'hold' as const,
          hardpointId: undefined,
        }
      : findAvailableDroneByRole(next, 'scout')
    : findAvailableDroneByRole(next, 'scout');

  if (!foundScout) {
    return {
      next: prev,
      summary: 'No available Scout Drone ready for launch.',
      newlyLocatedExit: false,
      strongestBars: 0,
      droneDestroyed: false,
    };
  }

  const targetId = edge.from === next.currentNodeId ? edge.to : edge.from;
  const targetNode = next.map.nodes.find((n) => n.id === targetId);
  if (!targetNode) {
    return {
      next: prev,
      summary: 'Destination system not found.',
      newlyLocatedExit: false,
      strongestBars: 0,
      droneDestroyed: false,
    };
  }

  if (!edge.surveyed) {
    edge.surveyed = true;
    next.stats.wormholesMapped += 1;
  }
  if (targetNode.visibility !== 'visited') {
    targetNode.visibility = 'scanned';
  }

  // Scan for hidden Relic Sites and Old Navy Shipyards at & around destination!
  scanForNearbyRelicSites(next, targetNode.id, true);
  if (foundScout.instance.tier >= 2) {
    revealOneExtraHop(next, targetNode.id, false);
  }
  const grav = evaluateGravimetricReading(next, targetNode.id, 'probe', false);
  const newlyLocatedExit = grav.newlyLocatedExit;
  const strongestBars = grav.reading.bars;

  // Determine whether destination harbors hostiles or unstable collapsing corridor
  const previewEvent =
    !targetNode.eventResolved &&
    targetNode.type !== 'station' &&
    targetNode.type !== 'shipyard' &&
    !targetNode.isExit
      ? pickEventForNode(
          next.seed,
          next.turn + 1,
          targetNode.type,
          next.seenEventIds,
          targetNode.storyChainId,
          targetNode.storyStep,
        )
      : null;
  const hasHostiles = Boolean(
    previewEvent &&
      (previewEvent.artKey === 'corsair' ||
        previewEvent.artKey === 'drone' ||
        previewEvent.artKey === 'barnacle' ||
        previewEvent.id.includes('ambush') ||
        previewEvent.id.includes('swarm')),
  );
  const isUnstableCollapse =
    edge.stability === 'collapsing' || edge.hazard === 'hull_stress';

  let droneDestroyed = false;
  let summary = '';
  if (isUnstableCollapse || hasHostiles) {
    droneDestroyed = true;
    // Permanently remove destroyed Scout Drone from Hold or Hardpoint
    if (foundScout.source === 'hold') {
      next.droneSystems.droneHold = next.droneSystems.droneHold.filter(
        (d) => d.instanceId !== foundScout.instance.instanceId,
      );
    } else if (foundScout.hardpointId) {
      const hp = next.hardpoints.find((h) => h.id === foundScout.hardpointId);
      if (hp) {
        hp.weapon = null;
        hp.powered = false;
      }
      reconcilePowerAllocation(next);
    }
    const cause = isUnstableCollapse
      ? 'unstable collapsing wormhole shear'
      : `hostile ships detected at ${targetNode.name}`;
    summary = `SCOUT DRONE DESTROYED by ${cause}! Final telemetry received before signal loss: ${targetNode.name} (${targetNode.type.toUpperCase()}) · Exit Signal ${strongestBars}/5.`;
    next.logs.unshift(makeLog(next.turn, 'crimson', summary));
    playDroneDestroyedSfx();
  } else {
    next.droneSystems.scoutMissions.push({
      droneInstanceId: foundScout.instance.instanceId,
      fromNodeId: next.currentNodeId,
      targetNodeId: targetNode.id,
      edgeId: edge.id,
      returnsAtJumpCount: (next.shipJumpCounter ?? 0) + 1,
    });
    summary = `Scout Drone mapped ${targetNode.name} (${edge.stability}, Exit Signal ${strongestBars}/5${targetNode.relicSite?.discovered ? ', ★ RELIC SITE!' : ''}). Safe return scheduled after 1 jump!`;
    next.logs.unshift(makeLog(next.turn, 'cyan', summary));
    playDroneFireSfx('scout_drone');
  }

  next.score += 55;
  next.logs = next.logs.slice(0, 40);
  return {next, summary, newlyLocatedExit, strongestBars, droneDestroyed};
}

/**
 * Resolves arrival at target node after wormhole warp transit completes.
 */
export function resolveWormholeArrival(
  prev: ExpeditionState,
  edgeId: string,
  targetNodeId: string,
): {
  next: ExpeditionState;
  tookDamage: boolean;
  reachedSectorExit: boolean;
  reachedHorizonGate: boolean;
  defeatReason: string | null;
  newlyLocatedExit: boolean;
  signalBars: number;
} {
  const next: ExpeditionState = cloneState(prev);
  const edge = next.map.edges.find((e) => e.id === edgeId);
  const targetNode = next.map.nodes.find((n) => n.id === targetNodeId);

  if (!edge || !targetNode) {
    return {
      next: prev,
      tookDamage: false,
      reachedSectorExit: false,
      reachedHorizonGate: false,
      defeatReason: null,
      newlyLocatedExit: false,
      signalBars: prev.exitSignal.currentReading?.bars ?? 0,
    };
  }

  const ship = getShipBlueprint(next.shipId, next.modularDesign);
  const vesselName = getVesselDisplayName(
    next.shipId,
    next.customShipName,
    next.modularDesign,
  );
  // Leaving any previously docked station clears cached station recruits so they refresh next visit
  clearStationVisit(next);
  next.shipyardRefitOpen = false;
  next.activeRelicSiteNodeId = null;
  next.pendingRelicOutcome = null;
  next.milestoneBanner = null;

  next.turn += 1;
  next.shipJumpCounter = (next.shipJumpCounter ?? 0) + 1;

  const baseFuelSpent = getEffectiveFuelCost(edge.fuelCost, next, edge, false);
  const strainChance = getHeavyHullStrainChance(next);
  let hullStrainTriggered = false;
  if (strainChance > 0) {
    const curRngState =
      typeof next.rngState === 'number' && Number.isFinite(next.rngState)
        ? next.rngState
        : hashSeedString(next.seed);
    const mixedState =
      (curRngState ^
        hashSeedString(
          `hull_strain:s${next.sector}:j${next.shipJumpCounter}:${edge.id}`,
        )) |
      0;
    const strainRng = createRng(next.seed, mixedState);
    hullStrainTriggered = strainRng.chance(strainChance);
    next.rngState = strainRng.getState();
  }
  const extraStrainFuel = hullStrainTriggered ? 1 : 0;
  const supplySpent = getEffectiveSupplyCost(edge.supplyCost, next);

  const fuelBefore = next.resources.fuel;
  next.resources.fuel = Math.max(
    0,
    fuelBefore - (baseFuelSpent + extraStrainFuel),
  );
  const fuelSpent = fuelBefore - next.resources.fuel;
  if (next.cumulativeTotals) next.cumulativeTotals.fuelSpent += fuelSpent;
  let tookDamage = false;

  if (next.resources.supplies >= supplySpent) {
    next.resources.supplies -= supplySpent;
  } else {
    const hitZeroNow = next.resources.supplies > 0;
    next.resources.supplies = 0;
    tookDamage = true;
    if (hitZeroNow) {
      appendTimeline(
        next,
        'danger',
        'Rations depleted (0 Supplies)',
        `Supplies ran completely dry arriving at ${targetNode.name}, forcing emergency rationing.`,
      );
    }
    applyCrewStressAndQuirks(
      next.crew,
      10,
      next.systems.quarters,
      next.seed,
      next.turn,
      next.logs,
      'general',
      next.voyageDifficulty,
    );
    for (const c of next.crew) {
      if (c.alive) c.hp = Math.max(0, c.hp - 8);
    }
    next.logs.unshift(
      makeLog(
        next.turn,
        'crimson',
        'Rations depleted! Crew suffers fatigue (-8 HP, +10 Stress).',
      ),
    );
  }

  if (!edge.surveyed) {
    edge.surveyed = true;
    next.stats.wormholesMapped += 1;
    next.score += getConfig('scorePerWormhole');
  }
  edge.traversed = true;

  if (edge.singleUse || edge.stability === 'collapsing') {
    edge.usesRemaining = Math.max(0, edge.usesRemaining - 1);
    if (edge.usesRemaining <= 0) {
      edge.collapsed = true;
      next.logs.unshift(
        makeLog(
          next.turn,
          'amber',
          `Wormhole collapsed directly behind ${vesselName}!`,
        ),
      );
    }
  }

  // Apply wormhole transit hazards with ship-specific perks & weaknesses
  const helmOfficer = next.crew.find((c) => c.alive && c.station === 'helm');
  const shieldHullMit = (next.systems.shields - 1) * 1;
  const helmHullMit = helmOfficer
    ? Math.floor(helmOfficer.skills.piloting * 0.5)
    : 0;
  const shieldRadMit = (next.systems.shields - 1) * 2;

  if (edge.hazard === 'hull_stress') {
    const rawDmg = Math.max(2, 6 - shieldHullMit - helmHullMit);
    const dmg = Math.max(
      1,
      Math.round(rawDmg * ship.modifiers.hullHazardDamageMult),
    );
    next.resources.hull = Math.max(0, next.resources.hull - dmg);
    if (next.cumulativeTotals) next.cumulativeTotals.damageTaken += dmg;
    tookDamage = true;
    applyCrewStressAndQuirks(
      next.crew,
      6,
      next.systems.quarters,
      next.seed,
      next.turn,
      next.logs,
      'hazard',
      next.voyageDifficulty,
    );
    const platingNote =
      ship.modifiers.hullHazardDamageMult < 1
        ? ` (Reinforced Plating -50%)`
        : '';
    next.logs.unshift(
      makeLog(
        next.turn,
        'crimson',
        `Gravimetric shear in transit! Hull -${dmg}${platingNote}.`,
      ),
    );
  } else if (edge.hazard === 'radiation') {
    const rawRadDmg = Math.max(3, 10 - shieldRadMit);
    const radDmg = Math.max(
      1,
      Math.round(rawRadDmg * ship.modifiers.radiationHazardMult),
    );
    const radStress = Math.max(
      1,
      Math.round(8 * ship.modifiers.radiationHazardMult),
    );
    for (const c of next.crew) {
      if (c.alive) c.hp = Math.max(0, c.hp - radDmg);
    }
    tookDamage = true;
    applyCrewStressAndQuirks(
      next.crew,
      radStress,
      next.systems.quarters,
      next.seed,
      next.turn,
      next.logs,
      'hazard',
      next.voyageDifficulty,
    );
    const radNote =
      ship.modifiers.radiationHazardMult > 1
        ? ' (2x Sensitive Electronics!)'
        : '';
    next.logs.unshift(
      makeLog(
        next.turn,
        ship.modifiers.radiationHazardMult > 1 ? 'crimson' : 'amber',
        `Ionizing transit radiation! Crew -${radDmg} HP, +${radStress} Stress${radNote}.`,
      ),
    );
  } else if (edge.hazard === 'time_dilation') {
    const chronoStress = Math.max(
      3,
      Math.round(9 * Math.min(1, ship.modifiers.radiationHazardMult)),
    );
    applyCrewStressAndQuirks(
      next.crew,
      chronoStress,
      next.systems.quarters,
      next.seed,
      next.turn,
      next.logs,
      'hazard',
      next.voyageDifficulty,
    );
    next.logs.unshift(
      makeLog(
        next.turn,
        'amber',
        `Chrono-dilation wake stretched subjective transit (+${chronoStress} Stress).`,
      ),
    );
  }

  // Tick out-of-combat Reserve Batteries & reconcile Alien Core nebula power
  if ((next.reactor?.batteryActiveTurns ?? 0) > 0) {
    next.reactor.batteryActiveTurns = Math.max(
      0,
      next.reactor.batteryActiveTurns - 1,
    );
  }
  next.currentNodeId = targetNodeId;
  reconcilePowerAllocation(next);

  // Return any surviving Scout Drones whose 1-jump recon window completed!
  if (next.droneSystems?.scoutMissions?.length) {
    const stillOut: typeof next.droneSystems.scoutMissions = [];
    for (const mission of next.droneSystems.scoutMissions) {
      if ((next.shipJumpCounter ?? 0) >= mission.returnsAtJumpCount) {
        next.logs.unshift(
          makeLog(
            next.turn,
            'emerald',
            'Scout Drone completed recon sweep and returned safely to Drone Hold!',
          ),
        );
        playDroneRecallSfx();
      } else {
        stillOut.push(mission);
      }
    }
    next.droneSystems.scoutMissions = stillOut;
  }

  // Unified Repair Drone passive hull repair (+2/+3/+4 Hull by Mk tier; works from Hold OR powered hardpoint!)
  const repairDrone = findAvailableDroneByRole(next, 'repair');
  if (repairDrone && next.resources.hull < next.resources.maxHull) {
    const needsPartNow = (next.repairDroneTickCount ?? 0) % 3 === 0;
    if (!needsPartNow || next.resources.droneParts > 0) {
      if (needsPartNow) {
        next.resources.droneParts = Math.max(0, next.resources.droneParts - 1);
      }
      next.repairDroneTickCount = (next.repairDroneTickCount ?? 0) + 1;
      const healAmt = 1 + repairDrone.instance.tier; // Mk I: +2, Mk II: +3, Mk III: +4
      const beforeHull = next.resources.hull;
      next.resources.hull = Math.min(
        next.resources.maxHull,
        next.resources.hull + healAmt,
      );
      const gained = next.resources.hull - beforeHull;
      if (gained > 0) {
        if (next.cumulativeTotals) next.cumulativeTotals.hullRepaired += gained;
        next.logs.unshift(
          makeLog(
            next.turn,
            'emerald',
            `Repair Drone Mk ${repairDrone.instance.tier} welded +${gained} Hull in transit${needsPartNow ? ' (-1 Drone Part)' : ''}.`,
          ),
        );
      }
    }
  }

  // Unified Mender Drone passive crew healing (+8/+11/+14 HP by Mk tier after jumps!)
  const menderDrone = findAvailableDroneByRole(next, 'mender');
  const injuredCrew = next.crew.filter((c) => c.alive && c.hp < c.maxHp);
  if (menderDrone && injuredCrew.length > 0) {
    const needsPartNow = (next.menderDroneTickCount ?? 0) % 3 === 0;
    if (!needsPartNow || next.resources.droneParts > 0) {
      if (needsPartNow) {
        next.resources.droneParts = Math.max(0, next.resources.droneParts - 1);
      }
      next.menderDroneTickCount = (next.menderDroneTickCount ?? 0) + 1;
      const hpHeal = 5 + menderDrone.instance.tier * 3; // Mk I: +8, Mk II: +11, Mk III: +14
      for (const c of injuredCrew) {
        c.hp = Math.min(c.maxHp, c.hp + hpHeal);
      }
      next.logs.unshift(
        makeLog(
          next.turn,
          'emerald',
          `Mender Drone Mk ${menderDrone.instance.tier} bio-emitted +${hpHeal} HP to ${injuredCrew.length} injured crew${needsPartNow ? ' (-1 Drone Part)' : ''}.`,
        ),
      );
    }
  }

  // Antimatter Reactor containment breach risk below 15% hull on jump
  const reactorBd = getReactorBreakdown(next);
  if (reactorBd.antimatterDanger) {
    const amRng = createRng(`${next.seed}:am_jump:${next.turn}`);
    if (amRng.chance(0.25)) {
      next.resources.hull = Math.max(0, next.resources.hull - 3);
      tookDamage = true;
      applyCrewStressAndQuirks(
        next.crew,
        8,
        next.systems.quarters,
        next.seed,
        next.turn,
        next.logs,
        'hazard',
        next.voyageDifficulty,
      );
      next.logs.unshift(
        makeLog(
          next.turn,
          'crimson',
          'ANTIMATTER CONTAINMENT FLICKER! Hull < 15% caused magnetic bottle slip (-3 Hull, +8 Stress)!',
        ),
      );
    }
  }

  // Salvaged Alien Core flavor & nebula resonance
  if (next.reactor?.type === 'salvaged_alien_core') {
    if (isInNebulaOrAnomaly(next)) {
      next.logs.unshift(
        makeLog(
          next.turn,
          'cyan',
          'Salvaged Alien Core resonates with ambient distortion (+2 Extra Reactor Power)!',
        ),
      );
    } else {
      const alienRng = createRng(`${next.seed}:alien_core:${next.turn}`);
      if (alienRng.chance(0.14)) {
        applyCrewStressAndQuirks(
          next.crew,
          2,
          next.systems.quarters,
          next.seed,
          next.turn,
          next.logs,
          'general',
          next.voyageDifficulty,
        );
        next.logs.unshift(
          makeLog(
            next.turn,
            'amber',
            'Salvaged Alien Core hummed in an impossible harmonic (+2 micro-stress, brief sensor static).',
          ),
        );
      }
    }
  }

  // Passive per-jump station recovery (Medbay requires >= 1 Power allocated!)
  const medbayPowered = (next.powerAllocation?.medbay ?? 1) >= 1;
  const medOfficer = next.crew.find((c) => c.alive && c.station === 'medbay');
  const medHeal = medbayPowered
    ? medOfficer
      ? 4 + medOfficer.skills.medical * 2
      : 2
    : 0;
  const quartersCalm = (next.systems.quarters - 1) * 3;
  for (const c of next.crew) {
    if (!c.alive) continue;
    if (medHeal > 0 && c.hp < c.maxHp) {
      c.hp = Math.min(c.maxHp, c.hp + medHeal);
    }
    const restRelief =
      (c.station === 'unassigned' ? 8 : 0) +
      (medbayPowered && medOfficer ? 3 : 0) +
      quartersCalm;
    if (restRelief > 0) {
      const actual = c.quirks.includes('insomnia')
        ? Math.floor(restRelief * 0.5)
        : restRelief;
      c.stress = Math.max(0, c.stress - actual);
    }
  }

  // Apply crew trait ticks, overcapacity cramped stress, loyalty shifts & hidden traits
  const crewDyn = applyJumpCrewDynamics(next, edge, targetNode);
  if (crewDyn.tookDamage) tookDamage = true;

  // Check crew permadeath
  for (const c of next.crew) {
    if (c.alive && c.hp <= 0) {
      c.alive = false;
      c.station = 'unassigned';
      next.stats.crewLost += 1;
      next.stats.notableEvents.push(`${c.name} lost in ${targetNode.name}`);
      recordFallenCrew(
        next,
        c,
        `Succumbed during wormhole transit near ${targetNode.name}.`,
      );
      appendCrewLog(
        next,
        'DIED',
        c.name,
        `Succumbed during wormhole transit near ${targetNode.name}.`,
      );
      next.logs.unshift(
        makeLog(
          next.turn,
          'crimson',
          `CREW LOST: ${c.name} succumbed during transit.`,
        ),
      );
      // Bonded friends suffer heavy Loyalty loss (-18; half for Loner)
      for (const mate of getLivingCrew(next)) {
        const isFriend = mate.relationships.some(
          (r) => r.targetId === c.id && r.type === 'bond',
        );
        if (isFriend) {
          adjustCrewLoyalty(mate, hasPersonality(mate, 'loner') ? -9 : -18);
        }
      }
      applyCrewStressAndQuirks(
        next.crew,
        14,
        next.systems.quarters,
        next.seed,
        next.turn,
        next.logs,
        'general',
        next.voyageDifficulty,
      );
    }
  }

  // Shift unstable links occasionally
  if (next.turn % 3 === 0) {
    const shiftingEdge = next.map.edges.find(
      (e) =>
        e.shifting &&
        !e.collapsed &&
        e.id !== edgeId &&
        e.from !== targetNodeId &&
        e.to !== targetNodeId,
    );
    if (shiftingEdge && shiftingEdge.stability === 'decaying') {
      shiftingEdge.stability = 'collapsing';
      shiftingEdge.usesRemaining = 1;
      shiftingEdge.singleUse = true;
      next.logs.unshift(
        makeLog(
          next.turn,
          'amber',
          'Subspace tremor: a distant unstable wormhole is beginning to collapse.',
        ),
      );
    }
  }

  // Arrive at node
  const firstVisit = targetNode.visibility !== 'visited';
  targetNode.visibility = 'visited';
  next.currentNodeId = targetNodeId;
  next.selectedNodeId = targetNodeId;
  next.selectedEdgeId = null;

  const labPowered = (next.powerAllocation?.lab ?? 1) >= 1;
  const effLabLvl = labPowered
    ? Math.min(next.systems.lab, next.powerAllocation?.lab ?? next.systems.lab)
    : 0;
  const labMult = labPowered ? 1 + Math.max(0, effLabLvl - 1) * 0.15 : 1.0;
  if (firstVisit) {
    next.stats.systemsExplored += 1;
    next.score += Math.round(getConfig('scorePerNode') * labMult);

    // Earn Lab Research Data automatically ONLY when Astrolab is powered (>= 1 PWR)!
    let dataGain = 0;
    if (targetNode.type === 'anomaly') dataGain = 3;
    else if (targetNode.type === 'derelict' || targetNode.type === 'planet')
      dataGain = 2;
    else if (targetNode.type === 'nebula') dataGain = 1;

    if (dataGain > 0 && labPowered) {
      const labOfficer = next.crew.find((c) => c.alive && c.station === 'lab');
      const labBonusData =
        (effLabLvl >= 2 ? 1 : 0) +
        (labOfficer && labOfficer.skills.science >= 3 ? 1 : 0);
      const totalData = dataGain + labBonusData;
      next.exitSignal.researchData += totalData;
      next.logs.unshift(
        makeLog(
          next.turn,
          'cyan',
          `Astrolab logged +${totalData} Research Data from ${targetNode.name}.`,
        ),
      );
    }
  }

  // Reveal adjacent nodes using effective sensor range (Lancer gets +1 permanent range!)
  const effSensors = getEffectiveSensorLevel(next);
  const sensorsOfficer = next.crew.find(
    (c) => c.alive && c.station === 'sensors',
  );
  const autoScanLinks =
    effSensors >= 3 ||
    (sensorsOfficer !== undefined && sensorsOfficer.skills.science >= 4);

  const adjacentEdges = next.map.edges.filter(
    (e) => !e.collapsed && (e.from === targetNodeId || e.to === targetNodeId),
  );
  for (const adj of adjacentEdges) {
    const otherId = adj.from === targetNodeId ? adj.to : adj.from;
    const otherNode = next.map.nodes.find((n) => n.id === otherId);
    if (otherNode && otherNode.visibility === 'hidden') {
      otherNode.visibility = effSensors >= 2 ? 'scanned' : 'rumored';
    }
    if (autoScanLinks && !adj.surveyed) {
      adj.surveyed = true;
      next.stats.wormholesMapped += 1;
      if (otherNode && otherNode.visibility === 'rumored') {
        otherNode.visibility = 'scanned';
      }
    }
  }

  // Lancer High-Output Reactor: permanent +1 sensor sweep pings extra distant nodes
  if (ship.modifiers.sensorRangeBonus > 0 && firstVisit) {
    const {revealedNodes} = revealAroundNode(next, targetNodeId, 480, false);
    if (revealedNodes > 0) {
      next.logs.unshift(
        makeLog(
          next.turn,
          'cyan',
          `High-Output Reactor swept +${revealedNodes} distant system${revealedNodes > 1 ? 's' : ''}.`,
        ),
      );
    }
  }

  // Specter Signal Decryption: visiting a derelict or anomaly reveals hidden/distant wormholes!
  if (
    ship.modifiers.signalDecryption &&
    firstVisit &&
    (targetNode.type === 'derelict' || targetNode.type === 'anomaly')
  ) {
    const {revealedNodes, revealedEdges} = revealAroundNode(
      next,
      targetNodeId,
      680,
      true,
    );
    if (revealedNodes > 0 || revealedEdges > 0) {
      next.stats.wormholesMapped += revealedEdges;
      next.logs.unshift(
        makeLog(
          next.turn,
          'emerald',
          `Signal Decryption: Decoded ${targetNode.type} beacons — revealed ${revealedNodes} nodes & ${revealedEdges} wormholes!`,
        ),
      );
    }
  }

  // Mining Drone passive resource extraction on first visit to resource-bearing systems!
  const miningDrone = findAvailableDroneByRole(next, 'mining');
  if (
    miningDrone &&
    firstVisit &&
    (targetNode.type === 'star' ||
      targetNode.type === 'anomaly' ||
      targetNode.type === 'derelict' ||
      targetNode.type === 'planet')
  ) {
    const fuelGain = miningDrone.instance.tier >= 3 ? 2 : 1;
    const scrapGain = 4 + miningDrone.instance.tier * 2;
    next.resources.fuel = Math.min(
      next.resources.maxFuel,
      next.resources.fuel + fuelGain,
    );
    next.resources.scrap += scrapGain;
    next.logs.unshift(
      makeLog(
        next.turn,
        'amber',
        `Mining Drone Mk ${miningDrone.instance.tier} extracted +${fuelGain} Fuel & +${scrapGain} Scrap from ${targetNode.name}!`,
      ),
    );
  }

  // Salvage Drone passive extra salvage on derelicts!
  const salvageDrone = findAvailableDroneByRole(next, 'salvage');
  if (salvageDrone && firstVisit && targetNode.type === 'derelict') {
    const bonusScrap = 8 + salvageDrone.instance.tier * 3;
    next.resources.scrap += bonusScrap;
    let partText = '';
    if (next.resources.droneParts < next.resources.maxDroneParts) {
      next.resources.droneParts += 1;
      partText = ' & +1 Drone Part';
    }
    next.logs.unshift(
      makeLog(
        next.turn,
        'amber',
        `Salvage Drone Mk ${salvageDrone.instance.tier} stripped +${bonusScrap} Scrap${partText} from ${targetNode.name}!`,
      ),
    );
  }

  // Stealth Drone covert sweep reveals hidden links & warns of ambushes!
  const stealthDrone = findAvailableDroneByRole(next, 'stealth');
  if (stealthDrone && firstVisit) {
    const extra = revealOneExtraHop(next, targetNodeId, true);
    if (extra.edgesFound > 0 || extra.nodesFound > 0) {
      next.logs.unshift(
        makeLog(
          next.turn,
          'cyan',
          `Stealth Drone covert sweep mapped +${extra.nodesFound} nodes & +${extra.edgesFound} hidden wormholes!`,
        ),
      );
    }
  }

  // Automatically sweep for hidden Relic Sites on arrival!
  scanForNearbyRelicSites(next, targetNodeId, false);

  // Automatically take a gravimetric Exit Signal reading on arrival!
  const wasGhostUnexposed = Boolean(
    targetNode.isGhostEcho && !targetNode.ghostEchoExposed,
  );
  const gravRes = evaluateGravimetricReading(
    next,
    targetNodeId,
    'arrival',
    true,
  );
  const newlyLocatedExit = gravRes.newlyLocatedExit;
  const signalBars = gravRes.reading.bars;

  if (wasGhostUnexposed) {
    next.logs.unshift(
      makeLog(
        next.turn,
        'amber',
        `GHOST ECHO EXPOSED: ${targetNode.name} is a collapsed dead wormhole — false gravimetric signature cleared!`,
      ),
    );
  } else if (gravRes.newlyExposedGhostIds.length > 0) {
    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        `Echo Filter flagged ${gravRes.newlyExposedGhostIds.length} [FALSE ECHO] signature${gravRes.newlyExposedGhostIds.length > 1 ? 's' : ''} on the star chart.`,
      ),
    );
  }

  if (newlyLocatedExit) {
    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        'HORIZON EXIT SIGNAL LOCKED! Exit Wormhole revealed on star chart!',
      ),
    );
  }

  next.logs.unshift(
    makeLog(
      next.turn,
      'cyan',
      `Arrived at ${targetNode.name} (-${fuelSpent}F, -${supplySpent}S) · Exit Signal ${signalBars}/5${
        gravRes.reading.uncertain ? ' (?)' : ''
      }.`,
    ),
  );
  if (hullStrainTriggered) {
    next.logs.unshift(
      makeLog(next.turn, 'amber', 'Heavy hull strain: +1 fuel used'),
    );
  }

  // Near-death telemetry logging (Hull < 20%)
  if (
    next.resources.hull > 0 &&
    next.resources.hull <= Math.ceil(next.resources.maxHull * 0.2)
  ) {
    appendTimeline(
      next,
      'danger',
      `Near-death hull breach (${next.resources.hull}/${next.resources.maxHull} Hull)`,
      `Arrived at ${targetNode.name} with critical hull integrity below 20%.`,
    );
    for (const c of getLivingCrew(next)) {
      const snap = next.crewStartSnapshots?.[c.id];
      if (snap) snap.hullBreachesSurvived += 1;
    }
  }

  // Check Defeat conditions before opening events
  const defeatReason = evaluateDefeatCondition(next);
  if (defeatReason) {
    captureSectorSnapshot(next, 'end');
    next.stats.defeatReason = defeatReason;
    finalizeExpeditionScore(next);
    next.logs = next.logs.slice(0, 40);
    return {
      next,
      tookDamage,
      reachedSectorExit: false,
      reachedHorizonGate: false,
      defeatReason,
      newlyLocatedExit,
      signalBars,
    };
  }

  // Check Exit Wormhole / Horizon Gate
  if (targetNode.isExit) {
    const sectorScore = Math.round(getConfig('scorePerSector') * labMult);
    next.score += sectorScore;
    captureSectorSnapshot(next, 'end');

    const jumpsThisSector = Math.max(1, next.turn - (next.sectorStartTurn ?? 1));
    if (
      next.fastestSectorExitJumps === null ||
      jumpsThisSector < next.fastestSectorExitJumps
    ) {
      next.fastestSectorExitJumps = jumpsThisSector;
    }
    appendTimeline(
      next,
      'exit',
      `Charted Sector ${next.sector} Exit (${jumpsThisSector} jumps)`,
      `Stabilized ${targetNode.name} in ${jumpsThisSector} jumps (+${sectorScore} Score).`,
    );

    // Milestone Sector Reward every 5th sector (5, 10, 15...)!
    const secScaling = getSectorDifficultyScaling(next.sector, next.voyageDifficulty);
    if (secScaling.isMilestoneSector) {
      const mRew = getDifficultyProfile(next.voyageDifficulty).rewardMult.resources;
      const mFuel = Math.max(1, Math.round(6 * mRew));
      const mSup = Math.max(1, Math.round(5 * mRew));
      const mScrap = Math.max(1, Math.round(35 * mRew));
      const mProbe = Math.max(0, Math.round(1 * mRew));
      next.resources.fuel = Math.min(next.resources.maxFuel, next.resources.fuel + mFuel);
      next.resources.supplies = Math.min(
        next.resources.maxSupplies,
        next.resources.supplies + mSup,
      );
      next.resources.scrap += mScrap;
      next.resources.probes += mProbe;
      next.score += 500;
      next.milestoneBanner = `★ MILESTONE SECTOR ${next.sector} CHARTED! +${mFuel} Fuel, +${mSup} Supplies, +${mScrap} Scrap, +${mProbe} Probe, +500 Pts!`;
      appendTimeline(
        next,
        'milestone',
        `Milestone Sector ${next.sector} Reward`,
        next.milestoneBanner,
      );
    }

    // Horizon Gate Decision at Sector 3 (Standard) or Sector 6 (Extended)!
    if (next.sector === 3 && next.gameMode === 'standard') {
      next.completedMainVoyage = true;
      next.horizonGateModalOpen = true;
      next.horizonGateStage = 3;
      next.stats.notableEvents.push('Reached the Horizon Gate (Sector 3)!');
      next.logs.unshift(
        makeLog(
          next.turn,
          'emerald',
          `HORIZON GATE REACHED! Choose to End Voyage, launch Extended Voyage (+3 Sectors), or enter Endless Mode!`,
        ),
      );
      next.logs = next.logs.slice(0, 40);
      return {
        next,
        tookDamage,
        reachedSectorExit: true,
        reachedHorizonGate: false,
        defeatReason: null,
        newlyLocatedExit,
        signalBars: 5,
      };
    }

    if (next.sector === 6 && next.gameMode === 'extended') {
      next.horizonGateModalOpen = true;
      next.horizonGateStage = 6;
      next.stats.notableEvents.push('Conquered Extended Voyage (Sector 6)!');
      next.logs.unshift(
        makeLog(
          next.turn,
          'emerald',
          `EXTENDED VOYAGE COMPLETE (Sector 6)! Choose to End Voyage or continue into Endless Mode!`,
        ),
      );
      next.logs = next.logs.slice(0, 40);
      return {
        next,
        tookDamage,
        reachedSectorExit: true,
        reachedHorizonGate: false,
        defeatReason: null,
        newlyLocatedExit,
        signalBars: 5,
      };
    }

    next.sectorBriefingOpen = true;
    next.stats.notableEvents.push(`Charted ${next.map.sectorName}`);
    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        `Sector ${next.sector} Exit Wormhole stabilized! +${sectorScore} Score.`,
      ),
    );
    next.logs = next.logs.slice(0, 40);
    return {
      next,
      tookDamage,
      reachedSectorExit: true,
      reachedHorizonGate: false,
      defeatReason: null,
      newlyLocatedExit,
      signalBars: 5,
    };
  }

  // Old Navy Shipyard Multi-Step Event Chain!
  if (targetNode.type === 'shipyard' && !targetNode.eventResolved) {
    startShipyardChain(next, targetNode);
    next.logs = next.logs.slice(0, 40);
    return {
      next,
      tookDamage,
      reachedSectorExit: false,
      reachedHorizonGate: false,
      defeatReason: null,
      newlyLocatedExit,
      signalBars,
    };
  }

  // Initialize Space Station visit (cached recruits, payroll, desertion & raise checks)
  if (targetNode.type === 'station') {
    initializeStationVisit(next, targetNode);
  }

  // Arriving at a discovered Relic Site opens the Relic Site Console cleanly!
  if (
    targetNode.relicSite &&
    targetNode.relicSite.discovered &&
    targetNode.relicSite.containers.some((c) => c.status === 'locked') &&
    !next.activeEncounter
  ) {
    targetNode.eventResolved = true;
    next.activeRelicSiteNodeId = targetNode.id;
    next.logs = next.logs.slice(0, 40);
    return {
      next,
      tookDamage,
      reachedSectorExit: false,
      reachedHorizonGate: false,
      defeatReason: null,
      newlyLocatedExit,
      signalBars,
    };
  }

  // Tessera Tempest Specialization: Active Transit Phase Cloak bypasses risky arrival events!
  if (
    next.tesseraTransitCloakActive &&
    !targetNode.eventResolved &&
    targetNode.type !== 'station' &&
    targetNode.type !== 'shipyard'
  ) {
    next.tesseraTransitCloakActive = false;
    targetNode.eventResolved = true;
    next.stats.eventsResolved += 1;
    next.score += 110;
    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        `PHASE CLOAK TRANSIT: ${vesselName} bypassed arrival hazards at ${targetNode.name} completely unseen (+110 Pts)!`,
      ),
    );
    next.logs = next.logs.slice(0, 40);
    return {
      next,
      tookDamage,
      reachedSectorExit: false,
      reachedHorizonGate: false,
      defeatReason: null,
      newlyLocatedExit,
      signalBars,
    };
  }

  // Trigger narrative event (reunion -> deep-void/Old Navy special -> standard pool)
  if (!targetNode.eventResolved && !next.activeEncounter) {
    const reunionEvent = maybeBuildLeftBehindReunionEvent(next, targetNode);
    const specialEvent =
      reunionEvent ??
      (!targetNode.storyChainId
        ? pickDeepVoidOrOldNavyEvent(
            next.seed,
            next.turn,
            next.sector,
            targetNode.type,
            next.seenEventIds,
            Boolean(targetNode.isMilestoneAnomaly),
          )
        : null);
    const event =
      specialEvent ??
      pickEventForNode(
        next.seed,
        next.turn,
        targetNode.type,
        next.seenEventIds,
        targetNode.storyChainId,
        targetNode.storyStep,
      );

    const isHostileArrival =
      event.id === 'corsair_toll_ambush' ||
      event.id === 'drone_patrol_sweep' ||
      event.id === 'void_barnacle_cluster' ||
      event.id === 'corsair_escort_pack' ||
      event.id === 'corsair_barnacle_ambush' ||
      event.id === 'archon_drone_wing';
    const stealthRng = createRng(
      `${next.seed}:stealth:${next.turn}:${targetNode.id}`,
    );
    next.rngState = stealthRng.getState();
    if (
      isHostileArrival &&
      ship.modifiers.stealthAvoidChance > 0 &&
      stealthRng.chance(ship.modifiers.stealthAvoidChance)
    ) {
      targetNode.eventResolved = true;
      next.stats.eventsResolved += 1;
      next.score += 110;
      next.logs.unshift(
        makeLog(
          next.turn,
          'emerald',
          `Silent Approach: ${vesselName} cloaked past ${event.title} undetected (+110 Pts)!`,
        ),
      );
    } else {
      next.activeEvent = {
        event,
        nodeId: targetNode.id,
      };
      if (!next.seenEventIds.includes(event.id)) {
        next.seenEventIds.push(event.id);
      }
    }
  }

  next.logs = next.logs.slice(0, 40);
  return {
    next,
    tookDamage,
    reachedSectorExit: false,
    reachedHorizonGate: false,
    defeatReason: null,
    newlyLocatedExit,
    signalBars,
  };
}

export function applyResourceDelta(
  state: ExpeditionState,
  delta: ResourceDelta,
  crewUsed: CrewMember | null,
): string[] {
  const chips: string[] = [];
  const eventRewardMult = getDifficultyProfile(state.voyageDifficulty).rewardMult.events;
  const scaleGain = (v: number): number =>
    v > 0 ? Math.max(1, Math.round(v * eventRewardMult)) : v;

  if (delta.fuel) {
    const fuelDelta = scaleGain(delta.fuel);
    state.resources.fuel = Math.max(
      0,
      Math.min(state.resources.maxFuel, state.resources.fuel + fuelDelta),
    );
    chips.push(`${fuelDelta > 0 ? '+' : ''}${fuelDelta} Fuel`);
  }
  if (delta.supplies) {
    const supDelta = scaleGain(delta.supplies);
    state.resources.supplies = Math.max(
      0,
      Math.min(
        state.resources.maxSupplies,
        state.resources.supplies + supDelta,
      ),
    );
    chips.push(`${supDelta > 0 ? '+' : ''}${supDelta} Supplies`);
  }
  if (delta.hull) {
    let effHullDelta = delta.hull;
    if (
      effHullDelta > 0 &&
      state.shipId === 'tessera' &&
      state.modularDesign &&
      computeModularDesignStats(state.modularDesign).pureLineage === 'aegis'
    ) {
      effHullDelta = Math.ceil(effHullDelta * 1.15);
    }
    const prevHull = state.resources.hull;
    state.resources.hull = Math.max(
      0,
      Math.min(state.resources.maxHull, state.resources.hull + effHullDelta),
    );
    if (state.cumulativeTotals) {
      if (effHullDelta < 0) {
        state.cumulativeTotals.damageTaken += Math.abs(effHullDelta);
      } else {
        state.cumulativeTotals.hullRepaired += Math.max(
          0,
          state.resources.hull - prevHull,
        );
      }
    }
    chips.push(`${effHullDelta > 0 ? '+' : ''}${effHullDelta} Hull`);
  }
  if (delta.scrap) {
    const scrapDelta = scaleGain(delta.scrap);
    state.resources.scrap = Math.max(0, state.resources.scrap + scrapDelta);
    chips.push(`${scrapDelta > 0 ? '+' : ''}${scrapDelta} Scrap`);
  }
  if (delta.probes) {
    const probeDelta = scaleGain(delta.probes);
    state.resources.probes = Math.max(0, state.resources.probes + probeDelta);
    chips.push(`${probeDelta > 0 ? '+' : ''}${probeDelta} Probes`);
  }
  if (delta.missiles && state.resources.maxMissiles > 0) {
    state.resources.missiles = Math.max(
      0,
      Math.min(
        state.resources.maxMissiles,
        state.resources.missiles + delta.missiles,
      ),
    );
    chips.push(`${delta.missiles > 0 ? '+' : ''}${delta.missiles} Missiles`);
  }
  if (delta.torpedoes) {
    state.resources.maxTorpedoes = Math.max(10, state.resources.maxTorpedoes);
    state.resources.torpedoes = Math.max(
      0,
      Math.min(
        state.resources.maxTorpedoes,
        state.resources.torpedoes + delta.torpedoes,
      ),
    );
    chips.push(`${delta.torpedoes > 0 ? '+' : ''}${delta.torpedoes} Torpedoes`);
  }
  if (delta.voidBombs) {
    state.resources.maxVoidBombs = Math.max(
      5,
      state.resources.maxVoidBombs ?? 0,
    );
    state.resources.voidBombs = Math.max(
      0,
      Math.min(
        state.resources.maxVoidBombs,
        (state.resources.voidBombs ?? 0) + delta.voidBombs,
      ),
    );
    chips.push(`${delta.voidBombs > 0 ? '+' : ''}${delta.voidBombs} Void Bomb`);
  }
  if (delta.droneParts) {
    state.resources.maxDroneParts = Math.max(8, state.resources.maxDroneParts);
    state.resources.droneParts = Math.max(
      0,
      Math.min(
        state.resources.maxDroneParts,
        state.resources.droneParts + delta.droneParts,
      ),
    );
    chips.push(`${delta.droneParts > 0 ? '+' : ''}${delta.droneParts} Drone Parts`);
  }
  if (delta.cannonAmmo && state.resources.maxCannonAmmo > 0) {
    state.resources.cannonAmmo = Math.max(
      0,
      Math.min(
        state.resources.maxCannonAmmo,
        state.resources.cannonAmmo + delta.cannonAmmo,
      ),
    );
    chips.push(
      `${delta.cannonAmmo > 0 ? '+' : ''}${delta.cannonAmmo} Rounds`,
    );
  }
  if (delta.grantExoticWeapon) {
    const rng = createRng(`${state.seed}:exotic:${state.turn}:${state.sector}`);
    const ownedIds = new Set([
      ...state.hardpoints.map((h) => h.weapon?.weaponId).filter(Boolean),
      ...state.weaponCargo.map((w) => w.weaponId),
    ]);
    const unowned = EXOTIC_WEAPON_IDS.filter((id) => !ownedIds.has(id));
    const chosenId = rng.pick(unowned.length > 0 ? unowned : EXOTIC_WEAPON_IDS);
    const def = getWeaponDef(chosenId);
    state.weaponCargo.push(createWeaponInstance(chosenId, `ex_${state.turn}`));
    ensureAmmoCapacityForWeapon(state, chosenId);
    chips.push(`★ EXOTIC: ${def.name} (Cargo)`);
    state.logs.unshift(
      makeLog(
        state.turn,
        'emerald',
        `EXOTIC WEAPON RECOVERED: ${def.name} stowed in Weapon Cargo Hold!`,
      ),
    );
  }
  if (delta.grantAlienReactor) {
    state.reactor.type = 'salvaged_alien_core';
    reconcilePowerAllocation(state);
    chips.push('★ INSTALLED: Salvaged Alien Core (+2/+4 PWR)');
    state.logs.unshift(
      makeLog(
        state.turn,
        'emerald',
        'SALVAGED ALIEN CORE INSTALLED! +2 Base Power (+4 inside Nebulae & Anomalies)!',
      ),
    );
  }
  if (delta.grantWeaponMod) {
    const rng = createRng(`${state.seed}:wmod:${state.turn}:${state.sector}`);
    const modDef = rng.pick(WEAPON_MOD_LIST);
    const targetWpn =
      state.hardpoints.find((h) => h.weapon && !h.weapon.mod)?.weapon ??
      state.weaponCargo.find((w) => !w.mod) ??
      null;
    if (targetWpn) {
      targetWpn.mod = modDef.id;
      reconcilePowerAllocation(state);
      chips.push(`★ MOD: ${modDef.name} → ${getWeaponDef(targetWpn.weaponId).shortName}`);
    } else {
      state.resources.scrap += 20;
      chips.push('+20 Scrap (Mod Salvage)');
    }
  }
  if (delta.grantDroneId || delta.grantRandomDrone) {
    const drnRng = createRng(`${state.seed}:drngrant:${state.turn}:${state.sector}`);
    const utilityPool = [
      'scout_drone',
      'mining_drone',
      'salvage_drone',
      'ion_drone',
      'hacking_drone',
      'mender_drone',
      'stealth_drone',
    ];
    const combatPool = [
      'light_combat_drone',
      'combat_drone',
      'heavy_combat_drone',
      'defense_drone',
      'ion_drone',
    ];
    const chosenDroneId =
      delta.grantDroneId ??
      drnRng.pick(
        delta.grantRandomDrone === 'utility'
          ? utilityPool
          : delta.grantRandomDrone === 'combat'
            ? combatPool
            : ALL_DRONE_IDS,
      );
    const added = addDroneToShip(
      state,
      chosenDroneId,
      `ev_${state.turn}_${drnRng.int(10, 99)}`,
    );
    const def = getWeaponDef(chosenDroneId);
    chips.push(
      `★ DRONE: ${def.name} (${added.destination === 'hold' ? 'Drone Hold' : added.destination === 'hardpoint' ? 'Mounted' : 'Cargo'})`,
    );
    state.logs.unshift(
      makeLog(
        state.turn,
        'emerald',
        `Recovered ${def.name} → ${added.destination === 'hold' ? 'Drone Hold' : added.destination === 'hardpoint' ? 'Weapon Hardpoint' : 'Cargo Hold'}!`,
      ),
    );
  }
  if (delta.upgradeRandomDrone) {
    const allDrones = [
      ...(state.droneSystems?.droneHold ?? []),
      ...state.hardpoints
        .map((h) => h.weapon)
        .filter((w): w is NonNullable<typeof w> => Boolean(w && getWeaponDef(w.weaponId).isDrone)),
    ].filter((d) => d.tier < 3);
    if (allDrones.length > 0) {
      const target = allDrones[0];
      target.tier = (target.tier + 1) as 2 | 3;
      const def = getWeaponDef(target.weaponId);
      chips.push(
        `★ UPGRADED: ${def.shortName} → Mk ${target.tier === 3 ? 'III' : 'II'}`,
      );
    } else {
      state.resources.scrap += 16;
      chips.push('+16 Scrap (Calibration Surplus)');
    }
  }
  if (delta.stress) {
    applyCrewStressAndQuirks(
      state.crew,
      delta.stress,
      state.systems.quarters,
      state.seed,
      state.turn,
      state.logs,
      'general',
      state.voyageDifficulty,
    );
    chips.push(`${delta.stress > 0 ? '+' : ''}${delta.stress} Stress`);
  }
  if (delta.healHp) {
    for (const c of state.crew) {
      if (c.alive) c.hp = Math.min(c.maxHp, c.hp + delta.healHp);
    }
    chips.push(`+${delta.healHp} Crew HP`);
  }
  if (delta.damageHp) {
    const target =
      crewUsed && crewUsed.alive
        ? crewUsed
        : state.crew.find((c) => c.alive);
    if (target) {
      target.hp = Math.max(0, target.hp - delta.damageHp);
      chips.push(`${target.name.split(' ')[0]} -${delta.damageHp} HP`);
      if (target.hp <= 0) {
        target.alive = false;
        target.station = 'unassigned';
        state.stats.crewLost += 1;
        state.stats.notableEvents.push(`${target.name} perished in field ops`);
        recordFallenCrew(state, target, 'Perished during field operations.');
        appendCrewLog(
          state,
          'DIED',
          target.name,
          'Perished during field operations.',
        );
        for (const mate of getLivingCrew(state)) {
          const isFriend = mate.relationships.some(
            (r) => r.targetId === target.id && r.type === 'bond',
          );
          if (isFriend) {
            adjustCrewLoyalty(mate, hasPersonality(mate, 'loner') ? -9 : -18);
          }
        }
        state.logs.unshift(
          makeLog(
            state.turn,
            'crimson',
            `CREW LOST: ${target.name} did not survive.`,
          ),
        );
      } else {
        appendCrewLog(
          state,
          'INJURED',
          target.name,
          `Injured in field ops (-${delta.damageHp} HP, now ${target.hp}/${target.maxHp}).`,
        );
      }
    }
  }
  if (delta.revealRadius) {
    const {revealedNodes, revealedEdges} = revealAroundNode(
      state,
      state.currentNodeId,
      delta.revealRadius,
      true,
    );
    state.stats.wormholesMapped += revealedEdges;
    if (revealedNodes > 0) {
      chips.push(`Charted ${revealedNodes} Systems`);
    }
  }
  if (delta.revealExtraHop) {
    const hop = revealOneExtraHop(state, state.currentNodeId, true);
    if (hop.edgesFound > 0) {
      chips.push(`+${hop.edgesFound} Hidden Links`);
    }
  }
  if (delta.recruitCrew) {
    const existingNames = [
      ...state.crew.map((c) => c.name),
      ...state.leftBehindCrew.map((r) => r.crew.name),
    ];
    const recruit = createRecruitCrew(
      state.seed,
      state.crew.length + state.turn * 3,
      existingNames,
    );
    if (state.activeEvent?.event.id === 'stranded_drone_technician') {
      recruit.background = 'Autonomous Drone Architect';
      recruit.skills.mechanics = Math.max(4, recruit.skills.mechanics);
      recruit.skills.science = Math.max(3, recruit.skills.science);
      recruit.station = 'propulsion';
      if (!recruit.personalityTraits.includes('methodical')) {
        recruit.personalityTraits = [
          'methodical',
          ...recruit.personalityTraits.slice(0, 1),
        ];
      }
      recruit.wage = computeCrewWage(recruit.skills, recruit.personalityTraits);
    }
    state.pendingRecruit = {
      crew: recruit,
      source: 'event',
      title: `New Recruit Offer: ${recruit.name}`,
      subtitle: `${recruit.species} // ${recruit.background}`,
      hireCost: 0,
      abandonIsCruel: true,
    };
    chips.push(`Recruit Available: ${recruit.name}`);
  }
  if (delta.grantXpSkill && crewUsed) {
    const leveled = grantCrewXp(
      crewUsed,
      delta.grantXpSkill,
      state.turn,
      state.logs,
      state,
    );
    chips.push(
      leveled
        ? `${SKILL_LABELS[delta.grantXpSkill]} UP!`
        : `+XP ${SKILL_LABELS[delta.grantXpSkill]}`,
    );
  }
  if (delta.researchData) {
    state.exitSignal.researchData += delta.researchData;
    chips.push(`+${delta.researchData} Lab Data`);
  }
  if (delta.exitHint) {
    const hintRes = applyExitHintEffect(state, delta.exitHint);
    chips.push(hintRes.chipText);
    if (crewUsed && state.crewStartSnapshots?.[crewUsed.id]) {
      state.crewStartSnapshots[crewUsed.id].signalsDecoded += 1;
    }
  }
  if (delta.revealShipyard) {
    const syRes = revealSectorShipyard(state);
    if (syRes.revealed) {
      chips.push(`Revealed ${syRes.nodeName ?? 'Old Navy Shipyard'}!`);
      appendTimeline(
        state,
        'blueprint',
        `Located ${syRes.nodeName ?? 'Old Navy Shipyard'}`,
        `Mapped the hidden Old Navy Shipyard coordinates in Sector ${state.sector}.`,
      );
    }
  }
  if (delta.grantBlueprint) {
    chips.push(
      delta.grantBlueprint === 'full'
        ? '★ +1 Complete Blueprint!'
        : '★ +1/2 Blueprint Fragment',
    );
  }
  if (delta.score) {
    const labMult = 1 + (state.systems.lab - 1) * 0.15;
    const pts = Math.round(delta.score * labMult);
    state.score += pts;
    chips.push(`+${pts} Pts`);
  }

  return chips;
}

export function resolveEventChoice(
  prev: ExpeditionState,
  choice: EventChoice,
  assistOn: boolean,
  defaultTargetingMode: 'focus' | 'auto' = 'focus',
): {
  next: ExpeditionState;
  succeeded: boolean;
  tookDamage: boolean;
  defeatReason: string | null;
  newlyLocatedExit: boolean;
  blueprintReward: 'full' | 'fragment' | null;
} {
  if (!prev.activeEvent) {
    return {
      next: prev,
      succeeded: true,
      tookDamage: false,
      defeatReason: null,
      newlyLocatedExit: false,
      blueprintReward: null,
    };
  }
  const next: ExpeditionState = cloneState(prev);

  if (choice.cost) {
    if (
      (choice.cost.fuel && next.resources.fuel < choice.cost.fuel) ||
      (choice.cost.supplies && next.resources.supplies < choice.cost.supplies) ||
      (choice.cost.scrap && next.resources.scrap < choice.cost.scrap) ||
      (choice.cost.probes && next.resources.probes < choice.cost.probes) ||
      (choice.cost.missiles && next.resources.missiles < choice.cost.missiles) ||
      (choice.cost.cannonAmmo &&
        next.resources.cannonAmmo < choice.cost.cannonAmmo)
    ) {
      return {
        next: prev,
        succeeded: false,
        tookDamage: false,
        defeatReason: null,
        newlyLocatedExit: false,
        blueprintReward: null,
      };
    }
    if (choice.cost.fuel) next.resources.fuel -= choice.cost.fuel;
    if (choice.cost.supplies) next.resources.supplies -= choice.cost.supplies;
    if (choice.cost.scrap) {
      next.resources.scrap -= choice.cost.scrap;
      if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += choice.cost.scrap;
    }
    if (choice.cost.probes) next.resources.probes -= choice.cost.probes;
    if (choice.cost.missiles) next.resources.missiles -= choice.cost.missiles;
    if (choice.cost.cannonAmmo) {
      next.resources.cannonAmmo -= choice.cost.cannonAmmo;
    }
  }

  let succeeded = true;
  let crewUsed: CrewMember | null = null;
  let heroicTriggered = false;
  let orderRefused = false;
  const isRiskyChoice = Boolean(
    choice.tags?.includes('risky') ||
      (choice.skillCheck && choice.skillCheck.difficulty >= 3),
  );

  const rollRng = createRng(`${next.seed}:roll:${next.turn}:${choice.id}`);
  next.rngState = rollRng.getState();

  if (choice.skillCheck) {
    const evalCheck = calculateSkillCheck(
      next.crew,
      next.systems,
      choice.skillCheck.skill,
      choice.skillCheck.difficulty,
      assistOn,
      next.shipId,
      choice.tags,
      next.modularDesign,
    );
    crewUsed = evalCheck.bestCrew
      ? next.crew.find((c) => c.id === evalCheck.bestCrew?.id) ?? null
      : null;

    // Low Loyalty (< 30) may refuse risky orders!
    if (isRiskyChoice && crewUsed && crewUsed.loyalty < 30 && rollRng.chance(0.45)) {
      orderRefused = true;
      succeeded = false;
    } else {
      succeeded = rollRng.next() * 100 < evalCheck.chance;
      // High Loyalty (>= 80) has 35% chance to trigger a HEROIC ACTION turning failure into clutch rescue!
      if (!succeeded && crewUsed && crewUsed.loyalty >= 80 && rollRng.chance(0.35)) {
        succeeded = true;
        heroicTriggered = true;
      }
    }
  } else {
    crewUsed = next.crew.find((c) => c.alive) ?? null;
    if (
      isRiskyChoice &&
      crewUsed &&
      crewUsed.loyalty < 30 &&
      rollRng.chance(0.4)
    ) {
      orderRefused = true;
      succeeded = false;
    }
  }

  const rawDelta = orderRefused
    ? {stress: 5}
    : succeeded
      ? choice.successDelta
      : choice.failDelta ?? {};

  let outcomeText = orderRefused
    ? `ORDER REFUSED! ${crewUsed?.name ?? 'Crew'} (Loyalty ${crewUsed?.loyalty ?? 0}) refused to carry out the risky command, forcing an immediate stand-down.`
    : succeeded
      ? choice.successText
      : choice.failText ?? 'The maneuver faltered, forcing a hasty retreat.';

  if (heroicTriggered && crewUsed) {
    outcomeText = `★ HEROIC ACTION! ${crewUsed.name} pushed past the brink (Loyalty ${crewUsed.loyalty}) and turned a looming failure into a clutch success! ${outcomeText}`;
  }

  const wasExitLocated = next.exitSignal.exitLocated;
  const node = next.map.nodes.find((n) => n.id === next.activeEvent?.nodeId);

  const shouldTriggerEncounter =
    !orderRefused &&
    Boolean(choice.triggersEncounter) &&
    (!choice.skillCheck || !succeeded);

  const isCloakSkip =
    choice.id === 'wraith_silent_slip' || choice.id === 'nightshade_cloak_slip';

  // Survey World guarantee: surveying an un-surveyed 'planet' system ALWAYS awards
  // a seeded random integer of 2-5 Supplies once per planet (unless skipped via Cloak,
  // order refused, or interrupted by immediate combat — in which case the world stays
  // unsurveyed so the player can still survey it from the star chart!).
  let surveySuppliesRecovered: number | undefined;
  const delta: ResourceDelta = {...rawDelta};
  if (
    node &&
    node.type === 'planet' &&
    !node.surveyed &&
    !isCloakSkip &&
    !orderRefused &&
    !shouldTriggerEncounter
  ) {
    surveySuppliesRecovered = rollPlanetarySurveySupplies(next, node.id);
    node.surveyed = true;
    delta.supplies = surveySuppliesRecovered;
    next.resources.maxSupplies = Math.max(
      next.resources.maxSupplies,
      next.resources.supplies + surveySuppliesRecovered,
    );
    outcomeText = `${outcomeText} Planetary survey complete: +${surveySuppliesRecovered} supplies recovered.`;
  }

  const chips = applyResourceDelta(next, delta, crewUsed);
  if (surveySuppliesRecovered !== undefined) {
    const plainIdx = chips.indexOf(`+${surveySuppliesRecovered} Supplies`);
    const surveyChip = `◉ Planetary Survey: +${surveySuppliesRecovered} Supplies`;
    if (plainIdx >= 0) {
      chips[plainIdx] = surveyChip;
    } else {
      chips.unshift(surveyChip);
    }
  }

  if (heroicTriggered && crewUsed) {
    next.score += 100;
    chips.unshift(`★ HEROIC (${crewUsed.name.split(' ')[0]}) +100 Pts`);
    if (next.crewStartSnapshots?.[crewUsed.id]) {
      next.crewStartSnapshots[crewUsed.id].heroicSaves += 1;
    }
    appendTimeline(
      next,
      'crew',
      `Heroic Save by ${crewUsed.name}`,
      outcomeText,
      choice.label,
    );
    appendCrewLog(
      next,
      'HEROIC',
      crewUsed.name,
      `Pulled off a heroic clutch rescue during "${next.activeEvent?.event.title ?? 'operation'}"!`,
    );
  } else if (orderRefused && crewUsed) {
    adjustCrewLoyalty(crewUsed, -3);
    chips.unshift(`Refused Order (${crewUsed.name.split(' ')[0]})`);
  }

  // Successful skill checks lift Loyalty (+6 acting crew, +4 crewmates)
  if (choice.skillCheck && succeeded && !orderRefused) {
    for (const m of getLivingCrew(next)) {
      adjustCrewLoyalty(m, crewUsed && m.id === crewUsed.id ? 6 : 4);
    }
    chips.push('+Loyalty');
  }

  // Personality moral reactions (Greedy / Idealist / Cautious)
  if (!orderRefused) {
    const moralChips = applyChoiceMoralReactions(next, choice.tags, succeeded);
    chips.push(...moralChips);
  }

  // Handle Left-Behind Reunion Outcomes
  if (choice.reunionCrewId) {
    const rec = next.leftBehindCrew.find(
      (r) => r.crew.id === choice.reunionCrewId,
    );
    if (rec) {
      rec.reunited = true;
      if (choice.reunionOutcome === 'rejoin') {
        next.pendingRecruit = {
          crew: {
            ...rec.crew,
            alive: true,
            hp: rec.crew.maxHp,
            stress: Math.min(35, rec.crew.stress),
            loyalty: Math.max(68, rec.crew.loyalty),
          },
          source: 'reunion',
          title: `Reunion: ${rec.crew.name} Requests Reinstatement`,
          subtitle: `Former ${rec.crew.species} crewmate from ${rec.leftAtNodeName}`,
          hireCost: 0,
          abandonIsCruel: true,
          reunionCrewId: rec.crew.id,
        };
        chips.push(`Rejoin Offer: ${rec.crew.name}`);
      } else if (choice.reunionOutcome === 'wreckage') {
        appendCrewLog(
          next,
          'DIED',
          rec.crew.name,
          `Found drifting pod wreckage after being left at ${rec.leftAtNodeName}.`,
        );
        let friendGriefCount = 0;
        for (const friendId of rec.formerFriendIds) {
          const mate = next.crew.find((c) => c.id === friendId && c.alive);
          if (!mate) continue;
          const mult = hasPersonality(mate, 'loner') ? 0.5 : 1.0;
          mate.stress = Math.min(100, mate.stress + Math.round(18 * mult));
          adjustCrewLoyalty(mate, Math.round(-18 * mult));
          friendGriefCount++;
        }
        if (friendGriefCount > 0) {
          chips.push('Former Friends: +18 Stress, -18 Loyalty');
        }
      } else {
        appendCrewLog(
          next,
          'REUNITED',
          rec.crew.name,
          `Crossed paths again at ${node?.name ?? 'system'} (${choice.label}).`,
        );
      }
    }
  }

  const newlyLocatedExit = !wasExitLocated && next.exitSignal.exitLocated;
  const tookDamage = Boolean((delta.hull && delta.hull < 0) || delta.damageHp);

  if (node) node.eventResolved = true;
  next.stats.eventsResolved += 1;

  if (choice.storyFlag && succeeded) {
    const [chainId, stepStr] = choice.storyFlag.split(':');
    next.storyProgress[chainId] = Math.max(
      next.storyProgress[chainId] ?? 0,
      Number(stepStr) || 1,
    );
    if (next.activeEvent) {
      next.stats.notableEvents.push(next.activeEvent.event.title);
    }
  }

  if (shouldTriggerEncounter && choice.triggersEncounter) {
    next.activeEncounter = initializeEncounterCombatState(
      next,
      createEncounter(
        choice.triggersEncounter,
        next.sector,
        next.shipId,
        next.systems,
        next.seed,
        next.turn,
        choice.encounterEnemies,
        choice.encounterTitle,
        next.modularDesign,
        next.customShipName,
        next.voyageDifficulty,
      ),
      {
        ambushCloaked: Boolean(choice.ambushCloaked),
        defaultTargetingMode,
      },
    );
    next.activeEvent = null;
    const count = next.activeEncounter.enemies.length;
    const tagSummary =
      count > 1
        ? `${count} hostile contacts`
        : next.activeEncounter.enemies[0]?.enemyTypeTag ?? 'HOSTILE';
    next.logs.unshift(
      makeLog(
        next.turn,
        'crimson',
        `CONTACT ALERT: ${next.activeEncounter.name} (${tagSummary}) engaged!`,
      ),
    );
  } else if (next.activeEvent) {
    next.activeEvent.resolved = {
      choiceLabel: choice.label,
      succeeded,
      outcomeText,
      crewUsedName: crewUsed?.name,
      summaryChips: chips,
      surveySuppliesRecovered,
    };
    if (surveySuppliesRecovered !== undefined && node) {
      next.logs.unshift(
        makeLog(
          next.turn,
          'emerald',
          `Planetary survey complete at ${node.name}: +${surveySuppliesRecovered} supplies recovered.`,
        ),
      );
    }
    next.logs.unshift(
      makeLog(
        next.turn,
        succeeded ? 'emerald' : 'amber',
        `${next.activeEvent.event.title}: ${chips.join(', ') || 'Resolved'}`,
      ),
    );
  }

  if (next.activeEvent?.event.storyChainId || delta.grantBlueprint || choice.reunionCrewId) {
    appendTimeline(
      next,
      delta.grantBlueprint
        ? 'blueprint'
        : next.activeEvent?.event.storyChainId
          ? 'story'
          : 'crew',
      `${next.activeEvent?.event.title ?? 'Event'} (${succeeded ? 'Success' : 'Complication'})`,
      outcomeText,
      choice.label,
    );
  }

  const blueprintReward = delta.grantBlueprint ?? null;
  if (blueprintReward === 'full' && next.cumulativeTotals) {
    next.cumulativeTotals.blueprintsFound += 1;
  }

  const defeatReason = evaluateDefeatCondition(next);
  if (defeatReason) {
    captureSectorSnapshot(next, 'end');
    next.stats.defeatReason = defeatReason;
    finalizeExpeditionScore(next);
  }
  next.logs = next.logs.slice(0, 40);
  return {
    next,
    succeeded,
    tookDamage,
    defeatReason,
    newlyLocatedExit,
    blueprintReward,
  };
}

// ============================================================================
// TACTICAL TURN-BASED COMBAT ENGINE (SINGLE & MULTI-SHIP ENCOUNTERS)
// ============================================================================

export function isEnemyActive(enemy: CombatEnemy | undefined | null): boolean {
  return Boolean(enemy && enemy.hull > 0 && !enemy.fled);
}

export function getActiveEnemies(enc: ActiveEncounter): CombatEnemy[] {
  return enc.enemies.filter((e) => e.hull > 0 && !e.fled);
}

export function ensureValidSelectedEnemyIndex(enc: ActiveEncounter): number {
  if (isEnemyActive(enc.enemies[enc.selectedEnemyIndex])) {
    return enc.selectedEnemyIndex;
  }
  const nextAlive = enc.enemies.findIndex((e) => e.hull > 0 && !e.fled);
  enc.selectedEnemyIndex = nextAlive >= 0 ? nextAlive : 0;
  return enc.selectedEnemyIndex;
}

export function getSelectedEnemy(enc: ActiveEncounter): CombatEnemy | null {
  const chosen = enc.enemies[enc.selectedEnemyIndex];
  if (isEnemyActive(chosen)) return chosen;
  return enc.enemies.find((e) => e.hull > 0 && !e.fled) ?? null;
}

export type EncounterAction =
  | {type: 'attack'}
  | {type: 'end_turn'}
  | {type: 'fire_void_bomb'}
  | {type: 'switch_stance'; stance: ShipStanceId}
  | {type: 'ability'; abilityId: string}
  | {type: 'deploy_drone'; hardpointId: string}
  | {type: 'recall_hardpoint_drone'; hardpointId: string}
  | {type: 'launch_bay_drone'; instanceId: string}
  | {type: 'recall_bay_drone'; instanceId: string}
  | {type: 'swap_bay_drone'; recallInstanceId: string; launchInstanceId: string}
  | {type: 'finish_drone_launch_anim'}
  | {type: 'enter_planning_phase'}
  | {type: 'combat_adjust_power'; system: PowerSystemKey; delta: number}
  | {type: 'combat_toggle_weapon'; hardpointId: string}
  | {type: 'combat_activate_battery'}
  | {type: 'evade'}
  | {type: 'negotiate'}
  | {type: 'bribe'}
  | {type: 'retreat'}
  | {type: 'emergency_jump'}
  | {type: 'select_enemy'; index: number}
  | {type: 'set_target'; target: CombatTarget}
  | {type: 'set_weapon_mode'; mode: 'primary' | 'backup'}
  | {type: 'set_hack_mode'; mode: HackMode}
  | {
      type: 'assign_weapon_target';
      sourceId: string;
      assignment: Partial<WeaponTargetAssignment>;
    }
  | {
      type: 'assign_all_to_target';
      enemyId: string;
      systemId?: TargetableSystemId;
    }
  | {type: 'restore_previous_targets'}
  | {type: 'toggle_target_lines'};

export interface CombatPhaseResult {
  next: ExpeditionState;
  changed: boolean;
  hitEnemy: boolean;
  tookDamage: boolean;
  enemyDestroyed: boolean;
  defeatReason: string | null;
  escapedUnderCloak?: boolean;
  wonCombatVictory?: boolean;
  droneLaunched?: boolean;
  phaseAfter: CombatTurnPhase;
  proceedToNextPhase: boolean;
}

const PLANNING_DEFENSIVE_ABILITIES = new Set([
  'cloak',
  'improved_cloak',
  'phase_cloak',
  'fortress_protocol',
]);

export function isCombatPlanningAction(action: EncounterAction): boolean {
  if (
    action.type === 'select_enemy' ||
    action.type === 'set_target' ||
    action.type === 'set_weapon_mode' ||
    action.type === 'set_hack_mode' ||
    action.type === 'toggle_target_lines' ||
    action.type === 'assign_weapon_target' ||
    action.type === 'assign_all_to_target' ||
    action.type === 'restore_previous_targets' ||
    action.type === 'combat_activate_battery' ||
    action.type === 'combat_adjust_power' ||
    action.type === 'combat_toggle_weapon' ||
    action.type === 'deploy_drone' ||
    action.type === 'recall_hardpoint_drone' ||
    action.type === 'launch_bay_drone' ||
    action.type === 'recall_bay_drone' ||
    action.type === 'swap_bay_drone' ||
    action.type === 'finish_drone_launch_anim' ||
    action.type === 'enter_planning_phase' ||
    action.type === 'switch_stance'
  ) {
    return true;
  }
  if (
    action.type === 'ability' &&
    PLANNING_DEFENSIVE_ABILITIES.has(action.abilityId)
  ) {
    return true;
  }
  return false;
}

export function getPlayerEffectiveEvasion(
  exp: ExpeditionState,
  enc: ActiveEncounter,
): number {
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  if (enc.cloakTurns > 0) return 100;
  if (enc.playerSubsystems.engines > 0) return 0;
  const engPower = exp.powerAllocation?.engines ?? exp.systems.propulsion;
  if (engPower <= 0) return 0;

  const helmOfficer = exp.crew.find((c) => c.alive && c.station === 'helm');
  const helmBonus = helmOfficer ? helmOfficer.skills.piloting * 2 : 0;
  const propBonus = Math.max(0, engPower - 1) * 5;
  const evadeBoost = enc.playerEvadeBoost ? 30 : 0;
  const firstTurnBoost = enc.firstTurnBoostActive && enc.turn === 1 ? 15 : 0;
  const stanceEvadeDelta =
    exp.shipId === 'shardwing'
      ? getShipStanceDef(exp.activeStance).evasionDelta
      : 0;
  return Math.max(
    0,
    Math.min(
      90,
      ship.stats.evasion +
        helmBonus +
        propBonus +
        evadeBoost +
        firstTurnBoost +
        stanceEvadeDelta,
    ),
  );
}

export function getRetreatChance(
  exp: ExpeditionState,
  enc: ActiveEncounter,
  assistOn: boolean,
): number {
  const engPower = exp.powerAllocation?.engines ?? exp.systems.propulsion;
  if (engPower <= 0) return 0;
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  if (enc.cloakTurns > 0) return 100;
  if (exp.shipId === 'shardwing' && exp.activeStance === 'vector') return 100;

  const helmOfficer = exp.crew.find((c) => c.alive && c.station === 'helm');
  const pilotSkill = helmOfficer?.skills.piloting ?? 1;
  let chance =
    45 +
    Math.round(ship.stats.evasion * 0.7) +
    pilotSkill * 4 +
    Math.max(0, engPower - 1) * 8 -
    ship.modifiers.retreatChancePenaltyPct +
    (assistOn ? 12 : 0);

  const activeEnemies = getActiveEnemies(enc);
  if (activeEnemies.length > 0) {
    if (activeEnemies.every((e) => e.subsystems.engines > 0)) {
      chance += 25;
    } else if (activeEnemies.some((e) => e.subsystems.engines > 0)) {
      chance += 15;
    }
  }
  if (enc.playerSubsystems.engines > 0) chance -= 25;

  return Math.max(15, Math.min(95, Math.round(chance)));
}

export function getSpecterSpoofChanceForEnemy(
  exp: ExpeditionState,
  enemy: CombatEnemy,
): number {
  if (enemy.enemyTypeTag === 'ORGANIC') return 0;
  const hasHacker = exp.crew.some(
    (c) => c.alive && c.traits?.some((t) => t.id === 'hacking'),
  );
  const bonus = hasHacker ? 10 : 0;
  if (enemy.archetype === 'corsair') return Math.min(95, 80 + bonus);
  if (enemy.archetype === 'drone') return Math.min(75, 35 + bonus);
  return 0;
}

export function getSpecterSpoofChance(
  exp: ExpeditionState,
  enc: ActiveEncounter,
): number {
  const active = getActiveEnemies(enc);
  if (active.length === 0) return 0;
  return Math.max(...active.map((e) => getSpecterSpoofChanceForEnemy(exp, e)));
}

function getEffectivePlayerMaxShields(
  enc: ActiveEncounter,
  exp?: ExpeditionState,
): number {
  const basePowered =
    exp?.powerAllocation !== undefined
      ? exp.powerAllocation.shields
      : enc.playerMaxShields;
  const stanceBonus =
    exp && basePowered > 0 ? getStanceBonusShieldLayers(exp) : 0;
  return Math.max(
    0,
    basePowered + stanceBonus - (enc.playerShieldPenaltyTurns > 0 ? 1 : 0),
  );
}

function getWeaponsFocusMult(crew: CrewMember[]): number {
  const hasFocus = crew.some(
    (c) => c.alive && c.traits?.some((t) => t.id === 'weapons_focus'),
  );
  const hasHothead = crew.some(
    (c) => c.alive && hasPersonality(c, 'hothead'),
  );
  let mult = 1.0;
  if (hasFocus) mult += 0.15;
  if (hasHothead) mult += 0.1;
  return mult;
}

function checkLancerReactorOverheat(
  next: ExpeditionState,
  enc: ActiveEncounter,
  rng: ReturnType<typeof createRng>,
): boolean {
  const ship = getShipBlueprint(next.shipId);
  if (!ship.modifiers.reactorOverheatRisk) return false;
  const engCrew = next.crew.filter(
    (c) =>
      c.alive &&
      (c.station === 'propulsion' ||
        c.skills.mechanics >= 3 ||
        c.traits?.some((t) => t.id === 'master_engineer')),
  );
  const injuredEngineer = engCrew.find((c) => c.hp < c.maxHp * 0.7);
  if (!injuredEngineer) return false;

  const engSyn = getEngineerReactorBonus(next);
  const chance = engSyn.overheatHalved ? 0.2 : 0.4;
  if (rng.chance(chance)) {
    next.resources.hull = Math.max(0, next.resources.hull - 2);
    injuredEngineer.stress = Math.min(100, injuredEngineer.stress + 1);
    enc.log.unshift(
      `REACTOR OVERHEAT! Injured ${injuredEngineer.name.split(' ')[0]} could not vent coils (-2 Hull, +1 Stress)!`,
    );
    return true;
  }
  return false;
}

function applyVictoryRewards(
  next: ExpeditionState,
  enc: ActiveEncounter,
  outcome: 'victory' | 'spoofed',
  summaryText: string,
): void {
  const lootMult = getDifficultyProfile(next.voyageDifficulty).rewardMult.loot;
  const minScrap =
    outcome === 'spoofed' ? 14 + next.sector * 4 : 18 + next.sector * 7;
  const totalScrap = Math.max(1, Math.round(Math.max(minScrap, enc.rewardPool.scrap) * lootMult));
  const fuelGain = Math.max(
    1,
    Math.round(Math.max(2, Math.min(4, enc.rewardPool.fuel || 2)) * lootMult),
  );
  const minPts = outcome === 'spoofed' ? 240 : 270;
  const pts = Math.max(minPts, enc.rewardPool.score);

  next.resources.scrap += totalScrap;
  next.resources.fuel = Math.min(
    next.resources.maxFuel,
    next.resources.fuel + fuelGain,
  );
  next.score += pts;
  next.stats.encountersSurvived += 1;
  next.stats.notableEvents.push(
    outcome === 'spoofed' ? `Spoofed ${enc.name}` : `Defeated ${enc.name}`,
  );

  const chips = [`+${totalScrap} Scrap`, `+${fuelGain} Fuel`, `+${pts} Pts`];

  // Reset Reserve Batteries & return Bay Drone power between fights (surviving drones auto-repair for free!)
  if (next.powerAllocation) {
    next.powerAllocation.drones = 0;
  }
  if (enc.activeDrones) {
    enc.activeDrones = [];
  }
  if (next.reactor) {
    next.reactor.batteryActiveTurns = 0;
    next.reactor.batteryUsedThisCombat = false;
    reconcilePowerAllocation(next);
  }

  // Ordnance salvage for any equipped missile, torpedo, cannon, or drone weapons
  const usesMissiles =
    next.shipId === 'vanguard' ||
    next.hardpoints.some(
      (h) => h.weapon && getWeaponDef(h.weapon.weaponId).ammoType === 'missiles',
    );
  const usesCannon =
    next.shipId === 'bulwark' ||
    next.hardpoints.some(
      (h) => h.weapon && getWeaponDef(h.weapon.weaponId).ammoType === 'cannon',
    );
  const usesTorp = next.hardpoints.some(
    (h) => h.weapon && getWeaponDef(h.weapon.weaponId).ammoType === 'torpedoes',
  );
  const usesDrones =
    next.shipId === 'halcyon' ||
    (next.droneSystems?.droneHold?.length ?? 0) > 0 ||
    next.hardpoints.some(
      (h) => h.weapon && getWeaponDef(h.weapon.weaponId).ammoType === 'drone_parts',
    );

  if (usesMissiles && next.resources.maxMissiles > 0) {
    const desired = Math.max(
      outcome === 'spoofed' ? 2 : 3,
      enc.rewardPool.missiles,
    );
    const mGain = Math.min(
      next.resources.maxMissiles - next.resources.missiles,
      desired,
    );
    if (mGain > 0) {
      next.resources.missiles += mGain;
      chips.push(`+${mGain} Missiles`);
    }
  }
  if (usesCannon && next.resources.maxCannonAmmo > 0) {
    const desired = Math.max(12, enc.rewardPool.cannonAmmo);
    const aGain = Math.min(
      next.resources.maxCannonAmmo - next.resources.cannonAmmo,
      desired,
    );
    if (aGain > 0) {
      next.resources.cannonAmmo += aGain;
      chips.push(`+${aGain} Rounds`);
    }
  }
  if (usesTorp && next.resources.torpedoes < next.resources.maxTorpedoes) {
    next.resources.torpedoes += 1;
    chips.push('+1 Torpedo');
  }
  if (usesDrones && next.resources.droneParts < next.resources.maxDroneParts) {
    next.resources.droneParts += 1;
    chips.push('+1 Drone Part');
  }

  const secOfficer = next.crew.find((c) => c.alive);
  if (secOfficer) {
    grantCrewXp(
      secOfficer,
      outcome === 'spoofed' ? 'science' : 'security',
      next.turn,
      next.logs,
      next,
    );
  }
  for (const m of getLivingCrew(next)) {
    adjustCrewLoyalty(m, 4);
    if (next.crewStartSnapshots?.[m.id]) {
      next.crewStartSnapshots[m.id].combatsWon += 1;
    }
  }
  appendTimeline(
    next,
    'combat',
    `${outcome === 'spoofed' ? 'Spoofed' : 'Defeated'} ${enc.name}`,
    `${summaryText} (${chips.join(', ')})`,
  );

  enc.resolved = {
    outcome,
    summary: summaryText,
    chips,
  };
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `${outcome === 'spoofed' ? 'Spoofed' : 'Cleared'} ${enc.name} (${chips.join(', ')}).`,
    ),
  );
}

function emptyPhaseResult(prev: ExpeditionState): CombatPhaseResult {
  return {
    next: prev,
    changed: false,
    hitEnemy: false,
    tookDamage: false,
    enemyDestroyed: false,
    defeatReason: null,
    phaseAfter: prev.activeEncounter?.turnPhase ?? 'planning',
    proceedToNextPhase: false,
  };
}

/**
 * PHASE 1 (PLANNING): Handles ALL preparation actions without EVER advancing
 * the turn, ticking enemy cooldowns, firing weapons, breaking Cloak, or
 * triggering enemy responses!
 */
export function resolveCombatPlanningAction(
  prev: ExpeditionState,
  action: EncounterAction,
  reduceAnimations = false,
): CombatPhaseResult {
  if (!prev.activeEncounter || prev.activeEncounter.resolved) {
    return emptyPhaseResult(prev);
  }

  if (action.type === 'enter_planning_phase') {
    const next = cloneState(prev);
    next.activeEncounter!.turnPhase = 'planning';
    return {
      ...emptyPhaseResult(next),
      next,
      changed: true,
      phaseAfter: 'planning',
    };
  }

  if (action.type === 'finish_drone_launch_anim') {
    const encPrev = prev.activeEncounter;
    const anyLaunching = (encPrev.activeDrones ?? []).some(
      (d) => d.state === 'launching',
    );
    if (!anyLaunching) return emptyPhaseResult(prev);
    const next = cloneState(prev);
    for (const d of next.activeEncounter!.activeDrones ?? []) {
      if (d.state === 'launching') {
        d.state = d.chargeProgress >= d.chargeTurns ? 'ready' : 'charging';
      }
    }
    return {
      ...emptyPhaseResult(next),
      next,
      changed: true,
      phaseAfter: next.activeEncounter!.turnPhase ?? 'planning',
    };
  }

  // Only allow other planning actions while in planning phase
  if (
    prev.activeEncounter.turnPhase &&
    prev.activeEncounter.turnPhase !== 'planning'
  ) {
    return emptyPhaseResult(prev);
  }

  if (action.type === 'select_enemy') {
    const candidate = prev.activeEncounter.enemies[action.index];
    if (!isEnemyActive(candidate)) return emptyPhaseResult(prev);
    const next = cloneState(prev);
    const enc0 = next.activeEncounter!;
    enc0.selectedEnemyIndex = action.index;
    if (enc0.weaponTargets) {
      for (const assign of Object.values(enc0.weaponTargets)) {
        if (
          assign.mode === 'focus' &&
          (assign.targetKind === 'ship' || assign.targetKind === 'system')
        ) {
          assign.enemyId = candidate.id;
        }
      }
      for (const drn of enc0.activeDrones ?? []) {
        if (enc0.weaponTargets[drn.instanceId]) {
          drn.targetAssignment = enc0.weaponTargets[drn.instanceId];
        }
      }
    }
    return {...emptyPhaseResult(next), next, changed: true};
  }

  if (action.type === 'set_target') {
    const next = cloneState(prev);
    const enc0 = next.activeEncounter!;
    enc0.selectedTarget = action.target;
    if (enc0.weaponTargets) {
      for (const [srcId, assign] of Object.entries(enc0.weaponTargets)) {
        if (
          assign.mode !== 'focus' ||
          (assign.targetKind !== 'ship' && assign.targetKind !== 'system')
        ) {
          continue;
        }
        const hp = next.hardpoints.find((h) => h.id === srcId);
        const drn = (enc0.activeDrones ?? []).find((d) => d.instanceId === srcId);
        const def = hp?.weapon
          ? getWeaponDef(hp.weapon.weaponId)
          : drn
            ? getWeaponDef(drn.weaponId)
            : null;
        const canSys =
          action.target !== 'hull' &&
          Boolean(def && canManuallyTargetSystems(next, def).allowed);
        assign.targetKind = canSys ? 'system' : 'ship';
        assign.systemId = canSys ? action.target : 'hull';
        if (drn) drn.targetAssignment = assign;
      }
    }
    return {...emptyPhaseResult(next), next, changed: true};
  }

  if (action.type === 'set_weapon_mode') {
    const next = cloneState(prev);
    next.activeEncounter!.selectedWeaponMode = action.mode;
    return {...emptyPhaseResult(next), next, changed: true};
  }

  if (action.type === 'set_hack_mode') {
    const next = cloneState(prev);
    next.activeEncounter!.selectedHackMode = action.mode;
    return {...emptyPhaseResult(next), next, changed: true};
  }

  if (action.type === 'toggle_target_lines') {
    const next = cloneState(prev);
    const enc0 = next.activeEncounter!;
    enc0.showTargetLines = !(enc0.showTargetLines ?? true);
    return {...emptyPhaseResult(next), next, changed: true};
  }

  if (action.type === 'assign_weapon_target') {
    const next = cloneState(prev);
    const enc0 = next.activeEncounter!;
    if (!enc0.weaponTargets) enc0.weaponTargets = {};
    const hp = next.hardpoints.find((h) => h.id === action.sourceId);
    const activeDrn = (enc0.activeDrones ?? []).find(
      (d) =>
        d.instanceId === action.sourceId &&
        d.status !== 'destroyed' &&
        d.state !== 'destroyed',
    );
    const weaponDef = hp?.weapon
      ? getWeaponDef(hp.weapon.weaponId)
      : activeDrn
        ? getWeaponDef(activeDrn.weaponId)
        : null;
    if (!weaponDef) return emptyPhaseResult(prev);

    const existing =
      enc0.weaponTargets[action.sourceId] ??
      createDefaultWeaponAssignment(action.sourceId, weaponDef, enc0, 'focus');
    const changedTarget =
      (action.assignment.enemyId !== undefined &&
        action.assignment.enemyId !== existing.enemyId) ||
      (action.assignment.systemId !== undefined &&
        action.assignment.systemId !== existing.systemId) ||
      (action.assignment.threatId !== undefined &&
        action.assignment.threatId !== existing.threatId) ||
      (action.assignment.targetKind !== undefined &&
        action.assignment.targetKind !== existing.targetKind);

    let retargetDelay = existing.retargetDelay ?? 0;
    if (hp?.weapon && changedTarget) {
      const st = getEffectiveWeaponStats(hp.weapon);
      const curCh = enc0.weaponCharges?.[hp.id] ?? st.chargeTurns;
      const delayInfo = computeRetargetDelay(next, curCh, st.chargeTurns);
      retargetDelay = Math.max(retargetDelay, delayInfo.delay);
      if (delayInfo.delay > 0) {
        enc0.log.unshift(
          `${st.def.shortName} retargeted mid-charge: +1t RETARGETING delay!`,
        );
      }
    }

    let nextSystemId = action.assignment.systemId ?? existing.systemId ?? 'hull';
    let nextTargetKind = action.assignment.targetKind ?? existing.targetKind;
    if (
      nextTargetKind === 'system' &&
      nextSystemId !== 'hull' &&
      !canManuallyTargetSystems(next, weaponDef).allowed
    ) {
      nextTargetKind = 'ship';
      nextSystemId = 'hull';
    }

    const updatedAssign: WeaponTargetAssignment = {
      ...existing,
      ...action.assignment,
      sourceId: action.sourceId,
      targetKind: nextTargetKind,
      systemId: nextSystemId,
      retargetDelay,
    };
    enc0.weaponTargets[action.sourceId] = updatedAssign;
    if (activeDrn) {
      activeDrn.targetAssignment = updatedAssign;
    }
    if (action.assignment.enemyId) {
      const eIdx = enc0.enemies.findIndex((e) => e.id === action.assignment.enemyId);
      if (eIdx >= 0 && isEnemyActive(enc0.enemies[eIdx])) {
        enc0.selectedEnemyIndex = eIdx;
      }
    }
    return {...emptyPhaseResult(next), next, changed: true};
  }

  if (action.type === 'assign_all_to_target') {
    const next = cloneState(prev);
    const enc0 = next.activeEncounter!;
    const tgtEnemy = enc0.enemies.find(
      (e) => e.id === action.enemyId && isEnemyActive(e),
    );
    if (!tgtEnemy) return emptyPhaseResult(prev);
    const eIdx = enc0.enemies.findIndex((e) => e.id === tgtEnemy.id);
    if (eIdx >= 0) enc0.selectedEnemyIndex = eIdx;
    if (!enc0.weaponTargets) enc0.weaponTargets = {};

    for (const hp of next.hardpoints) {
      if (!hp.weapon) continue;
      const st = getEffectiveWeaponStats(hp.weapon);
      const cap = getWeaponTargetingCapability(st.def);
      if (cap.isAreaWeapon || cap.isPassiveInterceptOnly || st.def.isDrone) continue;
      const prevAssign = enc0.weaponTargets[hp.id];
      const changed =
        prevAssign?.enemyId !== tgtEnemy.id ||
        (action.systemId && prevAssign?.systemId !== action.systemId);
      const curCh = enc0.weaponCharges?.[hp.id] ?? st.chargeTurns;
      const delayInfo = changed
        ? computeRetargetDelay(next, curCh, st.chargeTurns)
        : {delay: 0};
      const sysAllowed =
        action.systemId &&
        action.systemId !== 'hull' &&
        canManuallyTargetSystems(next, st.def).allowed;
      enc0.weaponTargets[hp.id] = {
        sourceId: hp.id,
        mode: 'focus',
        targetKind: sysAllowed ? 'system' : 'ship',
        enemyId: tgtEnemy.id,
        systemId: sysAllowed ? action.systemId : 'hull',
        threatId: null,
        retargetDelay: Math.max(prevAssign?.retargetDelay ?? 0, delayInfo.delay),
      };
    }
    for (const drn of enc0.activeDrones ?? []) {
      if (drn.status === 'destroyed' || drn.state === 'destroyed') continue;
      const def = getWeaponDef(drn.weaponId);
      if (!isAttackingDrone(drn.weaponId)) continue;
      const sysAllowed =
        action.systemId &&
        action.systemId !== 'hull' &&
        canManuallyTargetSystems(next, def).allowed;
      const drnAssign: WeaponTargetAssignment = {
        sourceId: drn.instanceId,
        mode: 'focus',
        targetKind: sysAllowed ? 'system' : 'ship',
        enemyId: tgtEnemy.id,
        systemId: sysAllowed ? action.systemId : 'hull',
        threatId: null,
        retargetDelay: 0,
      };
      enc0.weaponTargets[drn.instanceId] = drnAssign;
      drn.targetAssignment = drnAssign;
    }
    enc0.log.unshift(
      `FOCUS ALL: Assigned all offensive weapons & drones to ${tgtEnemy.name}${
        action.systemId && action.systemId !== 'hull'
          ? ` (${SYSTEM_TARGET_META[action.systemId].label})`
          : ''
      }!`,
    );
    return {...emptyPhaseResult(next), next, changed: true};
  }

  if (action.type === 'restore_previous_targets') {
    const next = cloneState(prev);
    const enc0 = next.activeEncounter!;
    if (
      enc0.previousTurnTargets &&
      Object.keys(enc0.previousTurnTargets).length > 0
    ) {
      enc0.weaponTargets = cloneState(enc0.previousTurnTargets);
      for (const drn of enc0.activeDrones ?? []) {
        if (enc0.weaponTargets[drn.instanceId]) {
          drn.targetAssignment = enc0.weaponTargets[drn.instanceId];
        }
      }
      enc0.log.unshift('Restored previous turn weapon & drone target assignments.');
    }
    return {...emptyPhaseResult(next), next, changed: true};
  }

  if (action.type === 'combat_activate_battery') {
    const res = activateReserveBattery(prev);
    if (!res.ok) return emptyPhaseResult(prev);
    return {...emptyPhaseResult(res.next), next: res.next, changed: true};
  }

  // Preparation: Power allocation & weapon toggles NEVER end the turn in Planning!
  if (action.type === 'combat_adjust_power') {
    const res = adjustSystemPower(prev, action.system, action.delta);
    if (!res.changed) return emptyPhaseResult(prev);
    res.next.activeEncounter!.log.unshift(
      `[PLANNING] Rerouted ${action.system.toUpperCase()} power (${res.next.powerAllocation[action.system]} PWR).`,
    );
    return {...emptyPhaseResult(res.next), next: res.next, changed: true};
  }

  if (action.type === 'combat_toggle_weapon') {
    const prevCharge = prev.activeEncounter.weaponCharges?.[action.hardpointId];
    const res = toggleHardpointPower(prev, action.hardpointId);
    if (!res.changed) return emptyPhaseResult(prev);
    const nextEnc = res.next.activeEncounter!;
    const hp = res.next.hardpoints.find((h) => h.id === action.hardpointId);
    if (hp && !hp.powered) {
      if (!res.next.reactor?.hasPowerRelays && nextEnc.weaponCharges) {
        nextEnc.weaponCharges[hp.id] = 0;
      }
      // If unpowering a hardpoint drone that was deployed, keep its state docked cleanly
      if (hp.weapon && getWeaponDef(hp.weapon.weaponId).isDrone) {
        const idx = (nextEnc.activeDrones ?? []).findIndex(
          (d) =>
            d.source === 'hardpoint' &&
            d.key === hp.id &&
            d.status !== 'destroyed',
        );
        if (idx >= 0) {
          const [rec] = nextEnc.activeDrones!.splice(idx, 1);
          if (nextEnc.deployedDrones) delete nextEnc.deployedDrones[hp.id];
          if (rec.launchedThisTurn && rec.partSpentOnLaunch) {
            res.next.resources.droneParts = Math.min(
              res.next.resources.maxDroneParts,
              res.next.resources.droneParts + 1,
            );
          }
        }
      }
    } else if (hp && hp.powered && res.next.reactor?.hasPowerRelays && typeof prevCharge === 'number') {
      if (!nextEnc.weaponCharges) nextEnc.weaponCharges = {};
      nextEnc.weaponCharges[hp.id] = prevCharge;
    }
    nextEnc.log.unshift(
      `[PLANNING] Toggled ${hp?.weapon ? getWeaponDef(hp.weapon.weaponId).shortName : 'weapon'} ${hp?.powered ? 'ONLINE' : 'OFFLINE'}.`,
    );
    return {...emptyPhaseResult(res.next), next: res.next, changed: true};
  }

  // Hardpoint Drone Launch (Planning-only — NEVER breaks Cloak or advances turn!)
  if (action.type === 'deploy_drone') {
    const next = cloneState(prev);
    const enc = next.activeEncounter!;
    const hp = next.hardpoints.find((h) => h.id === action.hardpointId);
    if (!hp || !hp.weapon || !hp.powered) return emptyPhaseResult(prev);
    const def = getWeaponDef(hp.weapon.weaponId);
    const needsPart = def.ammoCost > 0;
    if (
      !isCombatDeployableDrone(hp.weapon.weaponId) ||
      enc.deployedDrones?.[hp.id] ||
      (needsPart && next.resources.droneParts <= 0)
    ) {
      return emptyPhaseResult(prev);
    }
    if (needsPart) next.resources.droneParts -= 1;
    if (!enc.deployedDrones) enc.deployedDrones = {};
    enc.deployedDrones[hp.id] = true;
    if (!Array.isArray(enc.activeDrones)) enc.activeDrones = [];
    if (!enc.weaponTargets) enc.weaponTargets = {};
    const maxHull = getEffectiveDroneHull(
      hp.weapon,
      Boolean(next.droneSystems?.hasLinkAugmentor),
    );
    const st = getEffectiveWeaponStats(hp.weapon);
    const postLaunch = getPostLaunchDroneState(
      next,
      hp.weapon.weaponId,
      hp.weapon.tier,
    );
    const assign = createDefaultWeaponAssignment(
      hp.weapon.instanceId,
      def,
      enc,
      'focus',
    );
    enc.weaponTargets[hp.weapon.instanceId] = assign;
    enc.activeDrones.push({
      key: hp.id,
      source: 'hardpoint',
      instanceId: hp.weapon.instanceId,
      weaponId: hp.weapon.weaponId,
      tier: hp.weapon.tier,
      powerCost: st.powerCost,
      hull: maxHull,
      maxHull,
      jammedTurns: 0,
      status: 'active',
      state: reduceAnimations ? postLaunch.state : 'launching',
      chargeProgress: postLaunch.chargeProgress,
      chargeTurns: postLaunch.chargeTurns,
      cooldownTurns: 0,
      launchedThisTurn: true,
      partSpentOnLaunch: needsPart,
      launchedAtMs: Date.now(),
      targetAssignment: assign,
    });
    enc.lastDroneAnimEvent = {
      id: `drn_launch_${enc.turn}_${hp.id}_${Date.now()}`,
      kind: 'launch',
      droneId: hp.weapon.weaponId,
      turn: enc.turn,
    };
    playDroneLaunchSfx(hp.weapon.weaponId);
    const stateDesc =
      postLaunch.state === 'ready'
        ? isDefensiveDrone(hp.weapon.weaponId)
          ? 'READY (Guard)'
          : isSupportHealDrone(hp.weapon.weaponId)
            ? 'READY (End of Turn)'
            : 'READY (Fast-Charge)'
        : `CHARGING (${postLaunch.chargeProgress}/${postLaunch.chargeTurns})`;
    enc.log.unshift(
      `[PLANNING] LAUNCHED ${def.name} ${st.tierLabel} → ${stateDesc}${needsPart ? ' (-1 Part)' : ''}.`,
    );
    return {
      ...emptyPhaseResult(next),
      next,
      changed: true,
      droneLaunched: true,
    };
  }

  // Hardpoint Drone Recall (Planning-only — refunds Part if same-turn!)
  if (action.type === 'recall_hardpoint_drone') {
    const next = cloneState(prev);
    const enc = next.activeEncounter!;
    if (!Array.isArray(enc.activeDrones)) return emptyPhaseResult(prev);
    const idx = enc.activeDrones.findIndex(
      (d) =>
        d.source === 'hardpoint' &&
        d.key === action.hardpointId &&
        d.status !== 'destroyed' &&
        d.state !== 'destroyed',
    );
    if (idx < 0) return emptyPhaseResult(prev);
    const [recalled] = enc.activeDrones.splice(idx, 1);
    if (enc.deployedDrones) delete enc.deployedDrones[action.hardpointId];
    if (enc.weaponTargets) delete enc.weaponTargets[recalled.instanceId];
    let refunded = false;
    if (recalled.launchedThisTurn && recalled.partSpentOnLaunch) {
      next.resources.droneParts = Math.min(
        next.resources.maxDroneParts,
        next.resources.droneParts + 1,
      );
      refunded = true;
    }
    enc.lastDroneAnimEvent = {
      id: `drn_rec_${enc.turn}_${recalled.instanceId}_${Date.now()}`,
      kind: 'recall',
      droneId: recalled.weaponId,
      turn: enc.turn,
    };
    playDroneRecallSfx();
    enc.log.unshift(
      `[PLANNING] RECALLED ${getWeaponDef(recalled.weaponId).name} to Docked${refunded ? ' (+1 Drone Part refunded)' : ''}.`,
    );
    return {...emptyPhaseResult(next), next, changed: true};
  }

  // Dedicated Bay Drone Launch (Planning-only — NEVER breaks Cloak or advances turn!)
  if (action.type === 'launch_bay_drone') {
    const next = cloneState(prev);
    const enc = next.activeEncounter!;
    const maxBays = getMaxDroneBays(next);
    if (!Array.isArray(enc.activeDrones)) enc.activeDrones = [];
    const activeBayCount = enc.activeDrones.filter(
      (d) => d.source === 'bay' && d.status !== 'destroyed' && d.state !== 'destroyed',
    ).length;
    const holdDrone = (next.droneSystems?.droneHold ?? []).find(
      (d) => d.instanceId === action.instanceId,
    );
    const alreadyLaunched = enc.activeDrones.some(
      (d) =>
        d.instanceId === action.instanceId &&
        d.status !== 'destroyed' &&
        d.state !== 'destroyed',
    );
    if (
      !holdDrone ||
      alreadyLaunched ||
      activeBayCount >= maxBays ||
      !isCombatDeployableDrone(holdDrone.weaponId)
    ) {
      return emptyPhaseResult(prev);
    }
    const st = getEffectiveWeaponStats(holdDrone);
    const needsPart = st.def.ammoCost > 0;
    if (needsPart && next.resources.droneParts <= 0) {
      return emptyPhaseResult(prev);
    }
    const bd = getReactorBreakdown(next);
    if (bd.availablePower < st.powerCost) {
      enc.log.unshift(
        `INSUFFICIENT REACTOR POWER! ${st.def.name} needs ${st.powerCost} Free PWR (Available: ${bd.availablePower}).`,
      );
      return emptyPhaseResult(prev);
    }
    if (needsPart) next.resources.droneParts -= 1;
    const maxHull = getEffectiveDroneHull(
      holdDrone,
      Boolean(next.droneSystems?.hasLinkAugmentor),
    );
    const postLaunch = getPostLaunchDroneState(
      next,
      holdDrone.weaponId,
      holdDrone.tier,
    );
    if (!enc.weaponTargets) enc.weaponTargets = {};
    const assign = createDefaultWeaponAssignment(
      holdDrone.instanceId,
      st.def,
      enc,
      'focus',
    );
    enc.weaponTargets[holdDrone.instanceId] = assign;
    enc.activeDrones.push({
      key: holdDrone.instanceId,
      source: 'bay',
      instanceId: holdDrone.instanceId,
      weaponId: holdDrone.weaponId,
      tier: holdDrone.tier,
      powerCost: st.powerCost,
      hull: maxHull,
      maxHull,
      jammedTurns: 0,
      status: 'active',
      state: reduceAnimations ? postLaunch.state : 'launching',
      chargeProgress: postLaunch.chargeProgress,
      chargeTurns: postLaunch.chargeTurns,
      cooldownTurns: 0,
      launchedThisTurn: true,
      partSpentOnLaunch: needsPart,
      launchedAtMs: Date.now(),
      targetAssignment: assign,
    });
    next.powerAllocation.drones =
      (next.powerAllocation.drones ?? 0) + st.powerCost;
    reconcilePowerAllocation(next);
    enc.lastDroneAnimEvent = {
      id: `drn_bay_${enc.turn}_${holdDrone.instanceId}_${Date.now()}`,
      kind: 'launch',
      droneId: holdDrone.weaponId,
      turn: enc.turn,
    };
    playDroneLaunchSfx(holdDrone.weaponId);
    const stateDesc =
      postLaunch.state === 'ready'
        ? isDefensiveDrone(holdDrone.weaponId)
          ? 'READY (Guard)'
          : isSupportHealDrone(holdDrone.weaponId)
            ? 'READY (End of Turn)'
            : isAttackingDrone(holdDrone.weaponId)
              ? 'READY (Fast-Charge)'
              : 'READY (Passive)'
        : `CHARGING (${postLaunch.chargeProgress}/${postLaunch.chargeTurns})`;
    enc.log.unshift(
      `[PLANNING] BAY LAUNCH: ${st.def.name} ${st.tierLabel} → ${stateDesc} (${st.powerCost} PWR${needsPart ? ', -1 Part' : ''}).`,
    );
    return {
      ...emptyPhaseResult(next),
      next,
      changed: true,
      droneLaunched: true,
    };
  }

  // Dedicated Bay Drone Recall (Planning-only — refunds 1 Part if launched same turn!)
  if (action.type === 'recall_bay_drone') {
    const next = cloneState(prev);
    const enc = next.activeEncounter!;
    if (!Array.isArray(enc.activeDrones)) return emptyPhaseResult(prev);
    const idx = enc.activeDrones.findIndex(
      (d) =>
        d.source === 'bay' &&
        d.instanceId === action.instanceId &&
        d.status !== 'destroyed' &&
        d.state !== 'destroyed',
    );
    if (idx < 0) return emptyPhaseResult(prev);
    const [recalled] = enc.activeDrones.splice(idx, 1);
    if (enc.weaponTargets) delete enc.weaponTargets[recalled.instanceId];
    let refunded = false;
    if (recalled.launchedThisTurn && recalled.partSpentOnLaunch) {
      next.resources.droneParts = Math.min(
        next.resources.maxDroneParts,
        next.resources.droneParts + 1,
      );
      refunded = true;
    }
    next.powerAllocation.drones = Math.max(
      0,
      (next.powerAllocation.drones ?? 0) - recalled.powerCost,
    );
    reconcilePowerAllocation(next);
    enc.lastDroneAnimEvent = {
      id: `drn_rec_${enc.turn}_${recalled.instanceId}_${Date.now()}`,
      kind: 'recall',
      droneId: recalled.weaponId,
      turn: enc.turn,
    };
    playDroneRecallSfx();
    enc.log.unshift(
      `[PLANNING] BAY RECALL: ${getWeaponDef(recalled.weaponId).name} docked (+${recalled.powerCost} PWR${refunded ? ', +1 Part refunded' : ''}).`,
    );
    return {...emptyPhaseResult(next), next, changed: true};
  }

  // Atomic Bay Drone Swap in Planning (Recall old -> Launch new, 0 turn advance!)
  if (action.type === 'swap_bay_drone') {
    const recRes = resolveCombatPlanningAction(
      prev,
      {type: 'recall_bay_drone', instanceId: action.recallInstanceId},
      reduceAnimations,
    );
    if (!recRes.changed) return emptyPhaseResult(prev);
    const launchRes = resolveCombatPlanningAction(
      recRes.next,
      {type: 'launch_bay_drone', instanceId: action.launchInstanceId},
      reduceAnimations,
    );
    if (!launchRes.changed) return emptyPhaseResult(prev);
    return launchRes;
  }

  // Shardwing Stance Shift in Planning (keeps player in Planning to fire/execute turn!)
  if (action.type === 'switch_stance') {
    const next = cloneState(prev);
    const enc = next.activeEncounter!;
    if (
      next.shipId !== 'shardwing' ||
      (enc.stanceCooldown ?? 0) > 0 ||
      (next.activeStance ?? 'bastion') === action.stance
    ) {
      return emptyPhaseResult(prev);
    }
    const prevStance = next.activeStance ?? 'bastion';
    next.activeStance = action.stance;
    enc.stanceCooldown = 1;
    enc.stanceSwitchedThisTurn = true;
    const newStDef = getShipStanceDef(action.stance);
    const newMaxSh = getEffectivePlayerMaxShields(enc, next);
    enc.playerMaxShields = newMaxSh;
    if (action.stance === 'bastion' && (next.powerAllocation?.shields ?? 0) > 0) {
      enc.playerShields = Math.min(newMaxSh, enc.playerShields + 1);
    } else if (enc.playerShields > newMaxSh) {
      enc.playerShields = newMaxSh;
    }
    if (action.stance === 'precision' && enc.selectedTarget === 'hull') {
      enc.selectedTarget = 'weapons';
    }
    if (prevStance === 'precision' && action.stance !== 'precision') {
      enc.selectedTarget = 'hull';
    }
    enc.log.unshift(
      `[PLANNING] STANCE SHIFT → ${newStDef.name.toUpperCase()} (${newStDef.wingGeometryLabel})! ${newStDef.summary}`,
    );
    return {...emptyPhaseResult(next), next, changed: true};
  }

  // Defensive Planning Abilities (Cloak, Improved Cloak, Phase Cloak, Fortress Protocol)
  if (action.type === 'ability' && PLANNING_DEFENSIVE_ABILITIES.has(action.abilityId)) {
    const abId = action.abilityId;
    if ((prev.activeEncounter.abilityCooldowns[abId] ?? 0) > 0) {
      return emptyPhaseResult(prev);
    }
    const next = cloneState(prev);
    const enc = next.activeEncounter!;
    if (abId === 'cloak' && next.shipId === 'wraith') {
      if ((next.powerAllocation?.cloak ?? 0) < 2) {
        enc.log.unshift('CLOAK NEEDS 2 REACTOR POWER! Allocate 2 PWR to Cloak first.');
        return emptyPhaseResult(prev);
      }
      enc.cloakTurns = 2;
      enc.cloakActivatedThisTurn = true;
      enc.abilityCooldowns.cloak = 5;
      enc.log.unshift(
        '[PLANNING] CLOAK ENGAGED (2 turns)! Passive/defensive drones stay cloaked; attacking drones only break Cloak on Fire.',
      );
      return {...emptyPhaseResult(next), next, changed: true};
    }
    if (abId === 'improved_cloak' && next.shipId === 'nightshade') {
      if ((next.powerAllocation?.cloak ?? 0) < 2) {
        enc.log.unshift('IMPROVED CLOAK NEEDS 2 REACTOR POWER! Allocate 2 PWR to Cloak first.');
        return emptyPhaseResult(prev);
      }
      enc.cloakTurns = 2;
      enc.cloakActivatedThisTurn = true;
      enc.decloakStrikeReady = true;
      enc.abilityCooldowns.improved_cloak = 3;
      enc.log.unshift(
        '[PLANNING] IMPROVED CLOAK ENGAGED (2t invisible, 3t CD)! Launch drones, Retreat 100%, or strike for +50% DECLOAK STRIKE!',
      );
      return {...emptyPhaseResult(next), next, changed: true};
    }
    if (abId === 'phase_cloak' && next.shipId === 'tessera') {
      if ((next.powerAllocation?.cloak ?? 0) < 2) {
        enc.log.unshift('PHASE CLOAK NEEDS 2 REACTOR POWER! Allocate 2 PWR to Cloak first.');
        return emptyPhaseResult(prev);
      }
      enc.cloakTurns = 2;
      enc.cloakActivatedThisTurn = true;
      enc.abilityCooldowns.phase_cloak = 5;
      enc.log.unshift(
        '[PLANNING] PHASE CLOAK ENGAGED (2t): Passive drones stay cloaked; fire weapons/drones for 2x Ambush or Retreat 100%!',
      );
      return {...emptyPhaseResult(next), next, changed: true};
    }
    if (abId === 'fortress_protocol' && next.shipId === 'tessera') {
      enc.fortressTurns = 2;
      enc.fortressActivatedThisTurn = true;
      enc.abilityCooldowns.fortress_protocol = 5;
      const maxSh = getEffectivePlayerMaxShields(enc, next);
      if (enc.playerShields < maxSh) enc.playerShields += 1;
      enc.log.unshift(
        '[PLANNING] FORTRESS PROTOCOL ACTIVE (2 turns): Incoming damage cut by 75% & deflectors reinforced!',
      );
      return {...emptyPhaseResult(next), next, changed: true};
    }
  }

  return emptyPhaseResult(prev);
}

/**
 * PHASE 2 (FIRING): Commits the player's turn action. Ready weapons and ready
 * attacking drones fire TOGETHER in one unified volley! Cloak breaks here ONLY
 * if an offensive weapon or attacking drone actually fires.
 */
export function resolveCombatFiringPhase(
  prev: ExpeditionState,
  action: EncounterAction,
  assistOn: boolean,
): CombatPhaseResult {
  if (!prev.activeEncounter || prev.activeEncounter.resolved) {
    return emptyPhaseResult(prev);
  }
  if (isCombatPlanningAction(action)) {
    return resolveCombatPlanningAction(prev, action, false);
  }

  const next: ExpeditionState = cloneState(prev);
  const ship = getShipBlueprint(next.shipId, next.modularDesign);
  const tesseraStats =
    next.shipId === 'tessera' && next.modularDesign
      ? computeModularDesignStats(next.modularDesign)
      : null;
  const enc: ActiveEncounter = next.activeEncounter!;
  enc.turnPhase = 'firing';
  enc.broadsideActivatedThisTurn = false;
  enc.overchargeUsedThisTurn = false;
  enc.firedWeaponsThisTurn = false;
  ensureValidSelectedEnemyIndex(enc);
  const selectedEnemy = getSelectedEnemy(enc);
  if (!selectedEnemy) {
    return emptyPhaseResult(prev);
  }

  const rng = createRng(
    `${next.seed}:enc:${next.turn}:${enc.turn}:${action.type}:${
      action.type === 'ability' ? action.abilityId : ''
    }:${selectedEnemy.id}`,
  );

  let hitEnemy = false;
  let tookDamage = false;
  let enemyDestroyed = false;
  enc.playerEvadeBoost = false;

  const weaponsCrew = getWeaponsCrewBonus(next);
  const firstTurnDmgMult =
    enc.firstTurnBoostActive && enc.turn === 1 ? 1.15 : 1.0;
  const stanceDef =
    next.shipId === 'shardwing' ? getShipStanceDef(next.activeStance) : null;
  const stanceDmgMult = stanceDef ? stanceDef.weaponDamageMult : 1.0;
  const stanceAccBonus = stanceDef ? stanceDef.accuracyBonus : 0;
  const wpnMult =
    getWeaponsFocusMult(next.crew) *
    weaponsCrew.damageMult *
    (tesseraStats ? tesseraStats.weaponDamageMult : 1.0) *
    firstTurnDmgMult *
    stanceDmgMult;
  const targetSub: CombatSubsystem =
    enc.selectedTarget === 'hull' ? 'weapons' : enc.selectedTarget;
  const playerWeaponsDisabled = enc.playerSubsystems.weapons > 0;

  /**
   * Marks an individual ship destroyed or fled, banks its salvage into the
   * encounter victory pool, logs remaining contacts, and auto-shifts target
   * to the next surviving ship. NEVER ends combat prematurely while any
   * other enemy remains active!
   */
  const markEnemyNeutralized = (
    enemy: CombatEnemy,
    reason: 'destroyed' | 'fled',
  ): void => {
    if (enemy.rewardClaimed) return;
    enemy.rewardClaimed = true;
    if (reason === 'destroyed') {
      enemy.hull = 0;
      enemy.shields = 0;
      enemyDestroyed = true;
      enc.rewardPool.destroyedCount += 1;
      enc.rewardPool.scrap += enemy.scrapReward;
      enc.rewardPool.score += enemy.scoreReward;
      enc.rewardPool.fuel += 1;
      if (next.shipId === 'vanguard') enc.rewardPool.missiles += 2;
      if (next.shipId === 'bulwark') enc.rewardPool.cannonAmmo += 8;
    } else {
      enemy.fled = true;
      enc.rewardPool.fledCount += 1;
      enc.rewardPool.scrap += Math.max(6, Math.round(enemy.scrapReward * 0.7));
      enc.rewardPool.score += Math.round(enemy.scoreReward * 0.85);
      enc.rewardPool.fuel += 1;
      if (next.shipId === 'vanguard') enc.rewardPool.missiles += 1;
    }

    // Auto-switch any weapon/drone manually targeting this neutralized enemy to AUTO!
    if (enc.weaponTargets) {
      for (const [srcId, assign] of Object.entries(enc.weaponTargets)) {
        if (assign.enemyId === enemy.id && assign.mode === 'manual') {
          assign.mode = 'auto';
          assign.targetKind = 'ship';
          assign.enemyId = null;
          assign.threatId = null;
          const hp = next.hardpoints.find((h) => h.id === srcId);
          const drn = (enc.activeDrones ?? []).find((d) => d.instanceId === srcId);
          const label = hp?.weapon
            ? getWeaponDef(hp.weapon.weaponId).shortName
            : drn
              ? getWeaponDef(drn.weaponId).shortName
              : 'Weapon';
          enc.log.unshift(`${label} target destroyed — switched to AUTO`);
        }
      }
    }
    // Destroy any active enemy drones belonging to this carrier
    if (enemy.activeEnemyDrones) {
      for (const ed of enemy.activeEnemyDrones) {
        ed.destroyed = true;
      }
    }

    const remainingCount = getActiveEnemies(enc).length;
    if (remainingCount > 0) {
      ensureValidSelectedEnemyIndex(enc);
      const nextTarget = getSelectedEnemy(enc);
      if (nextTarget && enc.weaponTargets) {
        for (const assign of Object.values(enc.weaponTargets)) {
          if (
            assign.mode === 'focus' &&
            assign.enemyId === enemy.id &&
            (assign.targetKind === 'ship' || assign.targetKind === 'system')
          ) {
            assign.enemyId = nextTarget.id;
          }
        }
      }
      enc.log.unshift(
        reason === 'destroyed'
          ? `${enemy.name} destroyed! ${remainingCount} hostile contact${remainingCount === 1 ? '' : 's'} remain${remainingCount === 1 ? 's' : ''}${nextTarget ? ` — retargeting ${nextTarget.name}` : ''}.`
          : `${enemy.name} panicked and fled! ${remainingCount} hostile contact${remainingCount === 1 ? '' : 's'} remain${remainingCount === 1 ? 's' : ''}${nextTarget ? ` — targeting ${nextTarget.name}` : ''}.`,
      );
    } else {
      enc.log.unshift(
        reason === 'destroyed'
          ? `${enemy.name} destroyed! All hostile contacts neutralized.`
          : `${enemy.name} panicked and fled! All hostile contacts cleared.`,
      );
    }
  };

  // Helper to apply targeted system damage/ion across ALL 7 internal enemy systems!
  const applySystemHitEffect = (
    enemy: CombatEnemy,
    sysId: TargetableSystemId,
    sysDmg: number,
    disableTurns: number,
    isIon: boolean,
  ): void => {
    if (sysId === 'hull' || enemy.hull <= 0) return;
    if (!enemy.systemHealth) {
      enemy.systemHealth = createEnemySystemHealth(enemy);
    }
    const st = enemy.systemHealth[sysId];
    if (!st) return;
    if (!isIon && sysDmg > 0) {
      st.hp = Math.max(0, st.hp - sysDmg);
    }
    const extraBreakTurns = st.hp <= 0 ? 2 : 0;
    const totalTurns = Math.max(disableTurns, extraBreakTurns);
    if (isIon) {
      st.ionTurns = Math.max(st.ionTurns, Math.max(1, totalTurns));
    } else if (totalTurns > 0) {
      st.disabledTurns = Math.max(st.disabledTurns, totalTurns);
    }
    if (sysId === 'weapons' || sysId === 'shields' || sysId === 'engines') {
      enemy.subsystems[sysId] = Math.max(
        enemy.subsystems[sysId],
        st.disabledTurns,
        st.ionTurns,
      );
    }
    if (sysId === 'reactor' && (st.hp <= 0 || totalTurns > 0)) {
      enemy.hull = Math.max(0, enemy.hull - 2);
      enemy.subsystems.shields = Math.max(enemy.subsystems.shields, 1);
      enc.log.unshift(`${enemy.name} REACTOR overloaded (+2 bonus hull dmg)!`);
      if (enemy.hull <= 0) {
        markEnemyNeutralized(enemy, 'destroyed');
      }
    }
    if (sysId === 'drone_control' && (st.hp <= 0 || totalTurns > 0)) {
      const liveEd = (enemy.activeEnemyDrones ?? []).filter((d) => !d.destroyed);
      if (liveEd.length > 0) {
        liveEd[0].destroyed = true;
        enemy.hasDefenseDrone = false;
        enc.log.unshift(
          `${enemy.name} DRONE CONTROL disrupted — ${liveEd[0].name} went offline!`,
        );
      }
    }
    syncEnemySystemState(enemy);
  };

  // Helper to apply shield + hull damage to a specific enemy ship
  const dealDamageToEnemy = (
    enemy: CombatEnemy,
    dmg: number,
    pierceShields: number, // 99 = ignore all shields
    label: string,
    suppressLog = false,
  ): {hullDmg: number; shieldsBroken: number; killed: boolean} => {
    const effDmg = Math.max(1, Math.round(dmg * wpnMult) + (assistOn ? 1 : 0));
    let remaining = effDmg;
    let shieldsBroken = 0;
    const shieldsOffline = enemy.subsystems.shields > 0;

    if (pierceShields < 99 && !shieldsOffline && enemy.shields > 0) {
      const activeShields = Math.max(0, enemy.shields - pierceShields);
      if (activeShields > 0) {
        shieldsBroken = 1;
        enemy.shields = Math.max(0, enemy.shields - 1);
        remaining = Math.max(0, remaining - 3);
      }
    }

    if (remaining > 0) {
      enemy.hull = Math.max(0, enemy.hull - remaining);
    }
    hitEnemy = true;
    if (!suppressLog) {
      enc.log.unshift(
        `${label} → ${enemy.name}: ${
          shieldsBroken > 0 ? '-1 Shield, ' : ''
        }${remaining} Hull dmg${pierceShields >= 99 ? ' (shield-ignoring)' : ''}!`,
      );
    }
    const killed = enemy.hull <= 0;
    if (killed) {
      markEnemyNeutralized(enemy, 'destroyed');
    }
    return {hullDmg: remaining, shieldsBroken, killed};
  };

  // Helper for Bulwark multi-round autocannon / broadside bursts with clean spillover retargeting
  const fireAutocannonBurst = (
    maxRounds: number,
    isBroadside: boolean,
  ): void => {
    const shotsAvailable = Math.min(maxRounds, next.resources.cannonAmmo);
    let shotsFired = 0;
    let shStripped = 0;
    let hullHitTotal = 0;
    const targetsHit = new Set<string>();

    for (let i = 0; i < shotsAvailable; i++) {
      const target = getSelectedEnemy(enc);
      if (!target) break;
      shotsFired += 1;
      targetsHit.add(target.name);
      const hitDmg = rng.int(2, 3);
      if (target.shields > 0 && target.subsystems.shields === 0) {
        target.shields -= 1;
        shStripped += 1;
      } else {
        target.hull = Math.max(0, target.hull - hitDmg);
        hullHitTotal += hitDmg;
        if (target.hull <= 0) {
          markEnemyNeutralized(target, 'destroyed');
        }
      }
    }

    if (shotsFired > 0) {
      next.resources.cannonAmmo -= shotsFired;
      hitEnemy = true;
      const targetNote =
        targetsHit.size > 1
          ? ` across ${targetsHit.size} targets`
          : targetsHit.size === 1
            ? ` into ${Array.from(targetsHit)[0]}`
            : '';
      enc.log.unshift(
        `${isBroadside ? 'BROADSIDE ' : ''}Autocannons fire ${shotsFired} rounds (-${shotsFired} ammo)${targetNote}: -${shStripped} Shield, ${hullHitTotal} Hull dmg!`,
      );
    }
  };

  // Helper to execute Tessera primary weapon volley (reused by Overload Barrage!)
  const fireTesseraPrimaryWeapon = (volleyLabelPrefix = ''): void => {
    const target = getSelectedEnemy(enc);
    if (!target || !next.modularDesign) return;
    const wpnLin = next.modularDesign.weapons;
    const hasCritMatrix = (tesseraStats?.combatAccuracyBonusPct ?? 0) > 0;
    const checkCrit = (): {bonus: number; critHit: boolean} => {
      if (hasCritMatrix && rng.chance(0.25)) {
        return {bonus: 3, critHit: true};
      }
      return {bonus: 0, critHit: false};
    };

    if (wpnLin === 'aegis') {
      const crit = checkCrit();
      const raw = rng.int(6, 8) + crit.bonus;
      const hitRes = dealDamageToEnemy(
        target,
        raw,
        0,
        `${volleyLabelPrefix}Heavy Kinetic Battery${crit.critHit ? ' [CRIT]' : ''}`,
      );
      if (crit.critHit && !hitRes.killed) {
        target.subsystems[targetSub] = Math.max(target.subsystems[targetSub], 1);
      }
    } else if (wpnLin === 'tempest') {
      const ambushMult =
        enc.cloakTurns > 0 ? 2.0 : enc.postEvadeBoost ? 1.5 : 1.0;
      const ambushTag =
        enc.cloakTurns > 0
          ? ' [CLOAK SNEAK 2x]'
          : enc.postEvadeBoost
            ? ' [EVADE SURGE +50%]'
            : '';
      if (enc.cloakTurns > 0) enc.cloakTurns = 0;
      enc.postEvadeBoost = false;
      for (let shot = 0; shot < 2; shot++) {
        const curTarget = getSelectedEnemy(enc);
        if (!curTarget) break;
        const crit = checkCrit();
        const raw = Math.round(rng.int(3, 4) * ambushMult) + crit.bonus;
        dealDamageToEnemy(
          curTarget,
          raw,
          shot === 0 && ambushMult >= 2 ? 1 : 0,
          `${volleyLabelPrefix}Twin Pulse #${shot + 1}${ambushTag}${crit.critHit ? ' [CRIT]' : ''}`,
        );
      }
    } else if (wpnLin === 'oracle') {
      if (enc.selectedWeaponMode === 'primary') {
        if (target.enemyTypeTag === 'ORGANIC') {
          enc.log.unshift(
            `Dual Ion Disruptor resisted by ORGANIC ${target.name}! Switch to Backup Laser.`,
          );
        } else {
          const shBefore = target.shields;
          target.shields = Math.max(0, target.shields - 2);
          target.subsystems[targetSub] = Math.max(target.subsystems[targetSub], 2);
          hitEnemy = true;
          enc.log.unshift(
            `${volleyLabelPrefix}Dual Ion Disruptor → ${target.name}: -${shBefore - target.shields} Shd & ${targetSub.toUpperCase()} locked 2t!`,
          );
        }
      } else {
        const crit = checkCrit();
        const raw = rng.int(4, 5) + crit.bonus;
        dealDamageToEnemy(
          target,
          raw,
          0,
          `${volleyLabelPrefix}Backup Laser${crit.critHit ? ' [CRIT]' : ''}`,
        );
      }
    } else if (wpnLin === 'havoc') {
      const crit = checkCrit();
      const raw = rng.int(10, 13) + crit.bonus;
      const hitRes = dealDamageToEnemy(
        target,
        raw,
        1,
        `${volleyLabelPrefix}Dual Heavy Rails (${targetSub.toUpperCase()})${crit.critHit ? ' [CRIT]' : ''}`,
      );
      if (!hitRes.killed) {
        target.subsystems[targetSub] = Math.max(
          target.subsystems[targetSub],
          crit.critHit ? 2 : 1,
        );
        enc.log.unshift(
          `${target.name} ${targetSub.toUpperCase()} disrupted for ${crit.critHit ? 2 : 1}t!`,
        );
      }
    }
  };

  // --- 1. HANDLE PLAYER ACTION ---
  if (action.type === 'emergency_jump') {
    if (
      tesseraStats?.emergencyJumpPerSector &&
      !next.tesseraEmergencyJumpUsed
    ) {
      next.tesseraEmergencyJumpUsed = true;
      const bankedPts = 140 + Math.round(enc.rewardPool.score * 0.5);
      next.score += bankedPts;
      next.stats.encountersSurvived += 1;
      appendTimeline(
        next,
        'combat',
        `Tempest Emergency Jump from ${enc.name}`,
        `Triggered once-per-sector Tempest Emergency Jump for a 100% clean escape.`,
      );
      enc.resolved = {
        outcome: 'retreated',
        summary: `TEMPEST EMERGENCY JUMP! ${getVesselDisplayName(next.shipId, next.customShipName, next.modularDesign)} micro-warps straight out of weapons lock with zero damage!`,
        chips: ['Emergency Jump (100%)', `+${bankedPts} Pts`],
      };
      if (next.powerAllocation) next.powerAllocation.drones = 0;
      enc.activeDrones = [];
      reconcilePowerAllocation(next);
      next.logs.unshift(
        makeLog(
          next.turn,
          'cyan',
          `Tempest Emergency Jump executed to escape ${enc.name} (1/sector expended).`,
        ),
      );
      return {...emptyPhaseResult(next), next, changed: true};
    }
    return emptyPhaseResult(prev);
  }

  if (action.type === 'bribe') {
    if (enc.bribeScrapCost > 0 && next.resources.scrap >= enc.bribeScrapCost) {
      next.resources.scrap -= enc.bribeScrapCost;
      const bankedScrap = enc.rewardPool.scrap;
      if (bankedScrap > 0) next.resources.scrap += bankedScrap;
      const chips = [`-${enc.bribeScrapCost} Scrap`, 'Safe Passage'];
      if (bankedScrap > 0) chips.push(`+${bankedScrap} Salvage`);
      enc.resolved = {
        outcome: 'bribed',
        summary: `You jettison ${enc.bribeScrapCost} Scrap. ${enc.name} scoops the canisters and breaks lock.`,
        chips,
      };
      if (next.powerAllocation) next.powerAllocation.drones = 0;
      enc.activeDrones = [];
      reconcilePowerAllocation(next);
      next.stats.encountersSurvived += 1;
      next.logs.unshift(
        makeLog(next.turn, 'amber', `Bribed ${enc.name} to disengage.`),
      );
      return {...emptyPhaseResult(next), next, changed: true};
    }
    return emptyPhaseResult(prev);
  }

  let shouldFireAttackingDrones = false;

  if (action.type === 'negotiate') {
    if (!enc.canNegotiate) {
      return emptyPhaseResult(prev);
    }
    const check = calculateSkillCheck(
      next.crew,
      next.systems,
      'diplomacy',
      enc.negotiateDifficulty,
      assistOn,
      next.shipId,
    );
    if (rng.next() * 100 < check.chance) {
      const crewObj = check.bestCrew
        ? next.crew.find((c) => c.id === check.bestCrew?.id) ?? null
        : null;
      if (crewObj) grantCrewXp(crewObj, 'diplomacy', next.turn, next.logs);
      const rewardScrap = Math.max(
        1,
        Math.round(
          (10 + next.sector * 4 + enc.rewardPool.scrap) *
            getDifficultyProfile(next.voyageDifficulty).rewardMult.loot,
        ),
      );
      const rewardPts = 210 + enc.rewardPool.score;
      next.resources.scrap += rewardScrap;
      next.score += rewardPts;
      next.stats.encountersSurvived += 1;
      enc.resolved = {
        outcome: 'negotiated',
        summary: `Calm diplomacy de-escalates the standoff! ${enc.name} stands down and shares salvage coordinates.`,
        chips: [`+${rewardScrap} Scrap`, `+${rewardPts} Pts`],
      };
      if (next.powerAllocation) next.powerAllocation.drones = 0;
      enc.activeDrones = [];
      reconcilePowerAllocation(next);
      next.logs.unshift(
        makeLog(next.turn, 'emerald', `Negotiated ceasefire with ${enc.name}.`),
      );
      return {...emptyPhaseResult(next), next, changed: true};
    } else {
      enc.log.unshift('Hailing frequency rejected—hostiles hold weapons lock!');
    }
  } else if (action.type === 'end_turn') {
    enc.log.unshift(
      enc.cloakTurns > 0
        ? 'HOLD FIRE: Holding offensive fire to preserve active Cloak.'
        : 'END TURN: Holding weapons fire — advancing to Enemy Response & Resolution.',
    );
  } else if (action.type === 'fire_void_bomb') {
    const bombHp = next.hardpoints.find(
      (h) =>
        h.powered &&
        h.weapon &&
        getWeaponDef(h.weapon.weaponId).specialEffect === 'void_bomb_aoe',
    );
    if (
      playerWeaponsDisabled ||
      !bombHp ||
      !bombHp.weapon ||
      enc.voidBombUsedThisCombat ||
      (next.resources.voidBombs ?? 0) <= 0
    ) {
      enc.log.unshift(
        'VOID BOMB UNAVAILABLE! Check Bomb Bay power, ammo, or 1/combat limit.',
      );
      return emptyPhaseResult(prev);
    }

    shouldFireAttackingDrones = true;
    const st = getEffectiveWeaponStats(bombHp.weapon);
    next.resources.voidBombs = Math.max(0, (next.resources.voidBombs ?? 0) - 1);
    enc.voidBombUsedThisCombat = true;

    const isDecloakStrike =
      next.shipId === 'nightshade' &&
      (enc.cloakTurns > 0 || Boolean(enc.decloakStrikeReady));
    if (enc.cloakTurns > 0) enc.cloakTurns = 0;
    enc.decloakStrikeReady = false;

    const decloakMult = isDecloakStrike ? 1.5 : 1.0;
    const aliveTargets = getActiveEnemies(enc);
    let totalHit = 0;
    let totalKilled = 0;

    if (isDecloakStrike) {
      enc.log.unshift(
        'DECLOAK STRIKE +50%! Umbra Lance drops cloak and unleashes a Void Bomb across the entire hostile formation!',
      );
    }

    for (const foe of aliveTargets) {
      const baseRoll = rng.int(st.minDmg, st.maxDmg);
      const finalDmg = Math.max(
        1,
        Math.round(baseRoll * decloakMult * wpnMult * st.hullDamageMult) +
          (assistOn ? 1 : 0),
      );
      foe.shields = 0;
      foe.subsystems.shields = Math.max(
        foe.subsystems.shields,
        st.def.shieldDisableTurns ?? 2,
      );
      foe.hull = Math.max(0, foe.hull - finalDmg);
      totalHit += 1;
      hitEnemy = true;
      if (foe.hull <= 0) {
        totalKilled += 1;
        markEnemyNeutralized(foe, 'destroyed');
      }
    }

    enc.log.unshift(
      `VOID BOMB [AOE] detonated across ${totalHit} ship${totalHit === 1 ? '' : 's'}${
        isDecloakStrike ? ' (+50% DECLOAK STRIKE!)' : ''
      }: stripped & locked ALL Shields (2t)${
        totalKilled > 0 ? `, destroyed ${totalKilled}!` : '!'
      }`,
    );
  } else if (action.type === 'retreat') {
    if ((next.powerAllocation?.engines ?? 1) <= 0) {
      enc.log.unshift('ENGINES UNPOWERED (0 PWR)! Cannot initiate Retreat.');
      return emptyPhaseResult(prev);
    }
    const wasCloakedEscape = enc.cloakTurns > 0;
    const isVectorEscape =
      next.shipId === 'shardwing' && next.activeStance === 'vector';
    const retreatChance = getRetreatChance(next, enc, assistOn);
    if (wasCloakedEscape || isVectorEscape || rng.next() * 100 < retreatChance) {
      const helm = next.crew.find((c) => c.alive && c.station === 'helm');
      if (helm) grantCrewXp(helm, 'piloting', next.turn, next.logs);
      const bankedPts = 120 + Math.round(enc.rewardPool.score * 0.5);
      next.score += bankedPts;
      next.stats.encountersSurvived += 1;
      enc.resolved = {
        outcome: 'retreated',
        summary: wasCloakedEscape
          ? `${getVesselDisplayName(next.shipId, next.customShipName, next.modularDesign)} vanishes under Cloak and disengages with zero scratch!`
          : isVectorEscape
            ? `${getVesselDisplayName(next.shipId, next.customShipName, next.modularDesign)} sweeps wings into Vector Stance and breaks away with zero penalty!`
            : `${getVesselDisplayName(next.shipId, next.customShipName, next.modularDesign)} executes a hard vector burn and breaks sensor lock cleanly!`,
        chips: [
          wasCloakedEscape
            ? 'Cloaked Escape (100%)'
            : isVectorEscape
              ? 'Vector Stance Escape (100%)'
              : 'Retreated',
          `+${bankedPts} Pts`,
        ],
      };
      if (next.powerAllocation) next.powerAllocation.drones = 0;
      enc.activeDrones = [];
      reconcilePowerAllocation(next);
      next.logs.unshift(
        makeLog(next.turn, 'cyan', `Retreated cleanly from ${enc.name}.`),
      );
      return {
        ...emptyPhaseResult(next),
        next,
        changed: true,
        escapedUnderCloak: wasCloakedEscape,
      };
    } else {
      enc.log.unshift(
        `Retreat burn failed (${retreatChance}% chance)—hostiles track your exhaust!`,
      );
    }
  } else if (action.type === 'evade') {
    enc.playerEvadeBoost = true;
    enc.postEvadeBoost = true;
    const maxSh = getEffectivePlayerMaxShields(enc, next);
    let shieldNote = '';
    if (
      enc.cloakTurns === 0 &&
      (enc.playerSubsystems.shields === 0 ||
        (tesseraStats?.shieldRechargeStability ?? 0) > 0) &&
      enc.playerShields < maxSh
    ) {
      enc.playerShields += 1;
      shieldNote = ' & +1 Shield recharged';
    } else if (enc.cloakTurns > 0) {
      shieldNote = ' (Cloak pauses shield recharge)';
    }
    enc.log.unshift(
      `Evasive thrusters engaged (+30% Evasion this turn${shieldNote}).`,
    );
  } else if (action.type === 'attack') {
    const readyAttackDronesNow = (enc.activeDrones ?? []).filter(
      (d) => isAttackingDrone(d.weaponId) && isDroneReadyToAct(d, next),
    );
    shouldFireAttackingDrones = true;

    // Coordinated Multi-Weapon Volley across all powered & charged offensive hardpoints!
    if (!enc.weaponCharges) enc.weaponCharges = {};
    let heavyReductionUsed = false;
    const readyHardpoints: Array<{
      hpId: string;
      stats: ReturnType<typeof getEffectiveWeaponStats>;
      effChargeTurns: number;
      orderPriority: number;
    }> = [];

    if (!playerWeaponsDisabled) {
      for (const hp of next.hardpoints) {
        if (!hp.weapon || !hp.powered) continue;
        const stats = getEffectiveWeaponStats(hp.weapon);
        if (
          stats.def.isPassiveDefense ||
          stats.def.isDrone ||
          stats.def.specialEffect === 'void_bomb_aoe'
        ) {
          continue;
        }

        let effCharge = stats.chargeTurns;
        if (
          weaponsCrew.heavyChargeReduction &&
          !heavyReductionUsed &&
          stats.def.size === 'heavy' &&
          effCharge >= 2
        ) {
          effCharge = Math.max(1, effCharge - 1);
          heavyReductionUsed = true;
        }
        const curCharge = enc.weaponCharges[hp.id] ?? effCharge;
        if (curCharge < effCharge) continue;

        const priority =
          stats.def.category === 'ion'
            ? 1
            : stats.def.specialEffect === 'flak_intercept' || stats.shots >= 3
              ? 2
              : stats.def.category === 'beam'
                ? 4
                : 3;

        readyHardpoints.push({
          hpId: hp.id,
          stats,
          effChargeTurns: effCharge,
          orderPriority: priority,
        });
      }
    }

    readyHardpoints.sort((a, b) => a.orderPriority - b.orderPriority);

    if (readyHardpoints.length === 0 && readyAttackDronesNow.length === 0) {
      enc.log.unshift(
        playerWeaponsDisabled
          ? 'WEAPONS OFFLINE & NO READY ATTACK DRONES — ending turn.'
          : 'NO READY WEAPONS OR ATTACKING DRONES — ending turn.',
      );
    }

    // Save snapshot for "Same as Previous Turn" quick button
    if (!enc.weaponTargets) enc.weaponTargets = {};
    enc.previousTurnTargets = cloneState(enc.weaponTargets);
    enc.interceptionEvents = [];

    let sneakUsed = false;
    let firedAny = false;
    const isCloakSneak = enc.cloakTurns > 0;
    const isNightshadeDecloakStrike =
      next.shipId === 'nightshade' &&
      (enc.cloakTurns > 0 || Boolean(enc.decloakStrikeReady));
    let loggedDecloakStrike = false;
    const isTempestPostEvade = Boolean(
      enc.postEvadeBoost &&
        next.shipId === 'tessera' &&
        next.modularDesign?.weapons === 'tempest',
    );

    for (const item of readyHardpoints) {
      const {stats} = item;
      const def = stats.def;
      const assign =
        enc.weaponTargets[item.hpId] ??
        createDefaultWeaponAssignment(item.hpId, def, enc, 'focus');
      enc.weaponTargets[item.hpId] = assign;

      // Retargeting mid-charge delay (+1t alignment cost)
      if ((assign.retargetDelay ?? 0) > 0) {
        assign.retargetDelay = Math.max(0, assign.retargetDelay - 1);
        firedAny = true;
        enc.log.unshift(
          `${def.shortName} RETARGETING — locked onto new target for next turn!`,
        );
        continue;
      }

      // Manual Incoming Threat Interception (e.g. Flak Cannon targeting incoming missile/torpedo)
      if (assign.targetKind === 'incoming' && assign.threatId) {
        const threat = (enc.incomingThreats ?? []).find(
          (t) => t.id === assign.threatId && !t.intercepted,
        );
        if (threat) {
          threat.intercepted = true;
          threat.interceptedBy = def.shortName;
          firedAny = true;
          enc.weaponCharges[item.hpId] = 0;
          enc.interceptionEvents.push({
            id: `int_${enc.turn}_${item.hpId}`,
            threatKind: threat.kind,
            blockerName: def.shortName,
            enemyName: threat.ownerName,
            turn: enc.turn,
          });
          enc.log.unshift(
            `INTERCEPTED! ${def.shortName} shattered ${threat.ownerName}'s ${threat.label}!`,
          );
          continue;
        }
      }

      // Direct targeting of an Active Enemy Drone!
      if (assign.targetKind === 'enemy_drone' && assign.threatId) {
        let targetDrone: NonNullable<CombatEnemy['activeEnemyDrones']>[number] | null = null;
        let ownerShip: CombatEnemy | null = null;
        for (const foe of enc.enemies) {
          if (!isEnemyActive(foe)) continue;
          const found = (foe.activeEnemyDrones ?? []).find(
            (ed) => ed.id === assign.threatId && !ed.destroyed,
          );
          if (found) {
            targetDrone = found;
            ownerShip = foe;
            break;
          }
        }
        if (targetDrone && ownerShip) {
          firedAny = true;
          enc.weaponCharges[item.hpId] = 0;
          const drnDmg = Math.max(
            2,
            Math.round(((stats.minDmg + stats.maxDmg) / 2) * Math.max(1, stats.shots) * wpnMult),
          );
          targetDrone.hull = Math.max(0, targetDrone.hull - drnDmg);
          hitEnemy = true;
          if (targetDrone.hull <= 0) {
            targetDrone.destroyed = true;
            if (targetDrone.droneId === 'defense_drone') {
              ownerShip.hasDefenseDrone = false;
            }
            assign.mode = 'auto';
            assign.targetKind = 'ship';
            assign.threatId = null;
            enc.log.unshift(
              `${def.shortName} destroyed ${ownerShip.name}'s ${targetDrone.name}! Switched to AUTO.`,
            );
          } else {
            enc.log.unshift(
              `${def.shortName} damaged ${targetDrone.name} (-${drnDmg} HP → ${targetDrone.hull}/${targetDrone.maxHull})!`,
            );
          }
          continue;
        } else {
          assign.mode = 'auto';
          assign.targetKind = 'ship';
          assign.threatId = null;
          enc.log.unshift(`${def.shortName} target destroyed — switched to AUTO`);
        }
      }

      // Resolve per-weapon enemy ship target!
      let target: CombatEnemy | null = null;
      if (assign.enemyId) {
        const assignedFoe = enc.enemies.find((e) => e.id === assign.enemyId);
        if (isEnemyActive(assignedFoe)) {
          target = assignedFoe!;
        } else if (assign.mode === 'manual') {
          assign.mode = 'auto';
          assign.enemyId = null;
          enc.log.unshift(`${def.shortName} target destroyed — switched to AUTO`);
        }
      }
      if (!target) {
        target = getSelectedEnemy(enc);
      }
      if (!target) break;

      const weaponTargetSys: TargetableSystemId =
        assign.targetKind === 'system' &&
        assign.systemId &&
        assign.systemId !== 'hull' &&
        canManuallyTargetSystems(next, def).allowed
          ? assign.systemId
          : assign.mode === 'manual' && assign.targetKind === 'ship'
            ? 'hull'
            : enc.selectedTarget;
      const sysAccBonus =
        assign.targetKind === 'system' && weaponTargetSys !== 'hull'
          ? getSystemTargetingAccuracyBonus(next)
          : 0;

      // Check & spend ammo
      const ammoCost =
        def.id === 'bulwark_autocannon' && enc.broadsideTurns > 0
          ? 6
          : def.ammoCost;
      if (def.ammoType === 'missiles') {
        if (next.resources.missiles < ammoCost) {
          enc.log.unshift(`${def.shortName}: OUT OF MISSILES!`);
          continue;
        }
        next.resources.missiles -= ammoCost;
      } else if (def.ammoType === 'torpedoes') {
        if (next.resources.torpedoes < ammoCost) {
          enc.log.unshift(`${def.shortName}: OUT OF TORPEDOES!`);
          continue;
        }
        next.resources.torpedoes -= ammoCost;
      } else if (def.ammoType === 'cannon') {
        if (next.resources.cannonAmmo <= 0) {
          enc.log.unshift(`${def.shortName}: OUT OF CANNON AMMO!`);
          continue;
        }
        const spent = Math.min(next.resources.cannonAmmo, ammoCost);
        next.resources.cannonAmmo -= spent;
      }

      firedAny = true;
      enc.weaponCharges[item.hpId] = 0;

      const enemyEvade = Math.max(
        0,
        (target.subsystems.engines > 0 ? 0 : target.evasion ?? 10) -
          ((target.gravitonTurns ?? 0) > 0 ? 30 : 0) -
          ((target.breachTurns ?? 0) > 0 ? 15 : 0),
      );
      const hitChance = Math.max(
        25,
        Math.min(
          99,
          stats.accuracy +
            weaponsCrew.accuracyBonusPct +
            (tesseraStats?.combatAccuracyBonusPct ?? 0) +
            stanceAccBonus +
            sysAccBonus +
            (assistOn ? 8 : 0) -
            enemyEvade,
        ),
      );

      // 1. ION & SCRAMBLER WEAPONS
      if (def.category === 'ion') {
        if (enc.cloakTurns > 0) {
          enc.cloakTurns = 0;
          enc.decloakStrikeReady = false;
        }
        if (rng.next() * 100 >= hitChance) {
          enc.log.unshift(`${def.shortName} missed ${target.name}!`);
          continue;
        }
        if (def.specialEffect === 'scrambler_2t') {
          const dur = target.enemyTypeTag === 'ORGANIC' ? 1 : 2;
          target.scrambledTurns = Math.max(target.scrambledTurns ?? 0, dur);
          if (target.shields > 0 && target.enemyTypeTag !== 'ORGANIC') {
            target.shields = Math.max(0, target.shields - 1);
          }
          hitEnemy = true;
          enc.log.unshift(
            `Scrambler → ${target.name}: -35% Accuracy & Specials locked (${dur}t)!`,
          );
          continue;
        }
        if (target.enemyTypeTag === 'ORGANIC') {
          const reducedShd = Math.min(target.shields, 1);
          target.shields = Math.max(0, target.shields - reducedShd);
          const appliedOrganicIonSys =
            def.ionDamage >= 2 && weaponTargetSys !== 'hull';
          if (appliedOrganicIonSys) {
            applySystemHitEffect(target, weaponTargetSys, 0, 1, true);
          }
          hitEnemy = true;
          enc.log.unshift(
            `${def.shortName} partially resisted by ORGANIC ${target.name} (-${reducedShd} Shd${appliedOrganicIonSys ? `, ${SYSTEM_TARGET_META[weaponTargetSys].short} 1t` : ''}).`,
          );
        } else {
          const shBefore = target.shields;
          const drain = def.ionDamage + (stats.tier >= 3 ? 1 : 0);
          target.shields = Math.max(0, target.shields - drain);
          const lockDur = Math.max(1, def.systemDamage);
          const ionSys: TargetableSystemId =
            weaponTargetSys === 'hull' ? 'shields' : weaponTargetSys;
          applySystemHitEffect(target, ionSys, 0, lockDur, true);
          hitEnemy = true;
          enc.log.unshift(
            `${def.shortName} ${stats.tierLabel} → ${target.name}: -${shBefore - target.shields} Shd & ${SYSTEM_TARGET_META[ionSys].label} ion-locked ${lockDur}t!`,
          );
        }
        continue;
      }

      // 2. BEAM WEAPONS (Blocked by shields rules + multi-system sweep starting from chosen system!)
      if (def.category === 'beam') {
        if (enc.cloakTurns > 0) {
          enc.cloakTurns = 0;
          enc.decloakStrikeReady = false;
        }
        const shActive =
          target.subsystems.shields > 0 ? 0 : target.shields;
        if (def.blockedByShields && shActive > 0) {
          enc.log.unshift(
            `${def.shortName} BLOCKED by ${target.name}'s shields (${shActive} Shd)! Strip shields first.`,
          );
          continue;
        }
        if (
          def.beamPierceMaxShields !== undefined &&
          shActive > def.beamPierceMaxShields
        ) {
          enc.log.unshift(
            `${def.shortName} BLOCKED by heavy shields (${shActive} Shd — max pierce ${def.beamPierceMaxShields})!`,
          );
          continue;
        }
        const raw = rng.int(stats.minDmg, stats.maxDmg);
        const effRaw = Math.max(
          1,
          Math.round(raw * stats.hullDamageMult) - (shActive > 0 ? 3 : 0),
        );
        const hitRes = dealDamageToEnemy(
          target,
          effRaw,
          99,
          `${def.shortName} ${stats.tierLabel} (SWEEP ${def.sweepSystems ?? 2} SYS)`,
        );
        if (!hitRes.killed && def.sweepSystems) {
          const startSys: InternalSystemId =
            weaponTargetSys !== 'hull' ? weaponTargetSys : 'weapons';
          const startIdx = INTERNAL_SYSTEM_ORDER.indexOf(startSys);
          const swept: InternalSystemId[] = [];
          for (let k = 0; k < def.sweepSystems; k++) {
            swept.push(
              INTERNAL_SYSTEM_ORDER[(startIdx + k) % INTERNAL_SYSTEM_ORDER.length],
            );
          }
          for (const sub of swept) {
            applySystemHitEffect(
              target,
              sub,
              Math.max(2, Math.round(effRaw * 0.4)),
              Math.max(1, def.systemDamage),
              false,
            );
          }
          enc.log.unshift(
            `Beam swept ${swept.map((s) => SYSTEM_TARGET_META[s].short).join(' → ')} on ${target.name}!`,
          );
        }
        continue;
      }

      // 3. STANDARD / MULTI-SHOT / MISSILE / KINETIC / EXOTIC WEAPONS
      const totalShots =
        def.id === 'bulwark_autocannon' && enc.broadsideTurns > 0
          ? 6
          : Math.max(1, stats.shots);

      let shotsLanded = 0;
      let totalHull = 0;
      let totalShd = 0;
      const targetsHit = new Set<string>();

      for (let s = 0; s < totalShots; s++) {
        const curTarget = isEnemyActive(target) ? target : getSelectedEnemy(enc);
        if (!curTarget) break;

        // Enemy Point Defense / Defense Drone counterplay against missiles & torpedoes!
        const isInterceptableOrdnance =
          (def.ammoType === 'torpedoes' || def.ammoType === 'missiles') &&
          def.specialEffect !== 'swarm_pd_resist';
        const enemyDefensesOnline =
          curTarget.subsystems.weapons === 0 &&
          (curTarget.scrambledTurns ?? 0) <= 0 &&
          curTarget.hackEffect?.mode !== 'lock_weapons';
        if (
          isInterceptableOrdnance &&
          enemyDefensesOnline &&
          (curTarget.hasPointDefense || curTarget.hasDefenseDrone)
        ) {
          const basePdChance = curTarget.hasDefenseDrone ? 0.42 : 0.32;
          const effPdChance = enc.ambushFlatFootedTurn
            ? basePdChance * 0.45
            : basePdChance;
          if (rng.chance(effPdChance)) {
            enc.log.unshift(
              `${curTarget.name}'s ${
                curTarget.hasDefenseDrone ? 'DEFENSE DRONE' : 'POINT DEFENSE'
              } intercepted ${def.shortName}!`,
            );
            continue;
          }
        }

        if (rng.next() * 100 >= hitChance) continue;
        shotsLanded += 1;
        targetsHit.add(curTarget.name);

        let raw = rng.int(stats.minDmg, stats.maxDmg);
        let extraPierce = 0;
        let sneakTag = '';

        if (
          isNightshadeDecloakStrike &&
          (def.ammoType === 'torpedoes' || def.specialEffect === 'heavy_torpedo')
        ) {
          raw = Math.round(raw * 1.5);
          if (enc.cloakTurns > 0) enc.cloakTurns = 0;
          enc.decloakStrikeReady = false;
          sneakTag = ' [DECLOAK STRIKE +50%!]';
          if (!loggedDecloakStrike) {
            loggedDecloakStrike = true;
            enc.log.unshift('DECLOAK STRIKE +50%! Ambush torpedoes lock straight onto exposed vitals!');
          }
        } else if (isCloakSneak && !sneakUsed) {
          sneakUsed = true;
          const mult = next.shipId === 'wraith' ? 2.5 : 2.0;
          raw = Math.round(raw * mult);
          extraPierce = 1;
          enc.cloakTurns = 0;
          sneakTag = ` [CLOAK ${mult}x]`;
        } else if (isTempestPostEvade && !sneakUsed) {
          sneakUsed = true;
          raw = Math.round(raw * 1.5);
          enc.postEvadeBoost = false;
          sneakTag = ' [EVADE +50%]';
        }

        const pierce = Math.min(99, def.shieldPierce + extraPierce);
        const effDmg = Math.max(1, Math.round(raw * wpnMult) + (assistOn ? 1 : 0));
        const shieldsOffline = curTarget.subsystems.shields > 0;
        let rem = effDmg;

        if (pierce < 99 && !shieldsOffline && curTarget.shields > 0) {
          const blockingShd = Math.max(0, curTarget.shields - pierce);
          if (blockingShd > 0) {
            // Light Rapid Missiles struggle against heavy shields (2+) unless upgraded to Mk II/III
            if (
              def.specialEffect === 'rapid_missile' &&
              curTarget.shields >= 2 &&
              stats.tier === 1
            ) {
              curTarget.shields = Math.max(0, curTarget.shields - 1);
              totalShd += 1;
              rem = Math.max(0, rem - 4);
            } else {
              curTarget.shields = Math.max(0, curTarget.shields - 1);
              totalShd += 1;
              rem = totalShots >= 3 ? 0 : Math.max(0, rem - 3);
            }
          }
        }

        if (rem > 0) {
          const finalHull = Math.max(1, Math.round(rem * stats.hullDamageMult));
          curTarget.hull = Math.max(0, curTarget.hull - finalHull);
          totalHull += finalHull;
        }
        hitEnemy = true;

        // Special On-Hit Effects + Per-Weapon Targeted System Damage!
        if (curTarget.hull > 0) {
          if (weaponTargetSys !== 'hull' && (rem > 0 || pierce >= 1)) {
            const sysDmgAmt = Math.max(1, Math.round(rem * 0.55));
            const disTurns =
              def.systemDamage > 0
                ? def.systemDamage
                : stanceDef?.unlockSubsystemTargeting && rng.chance(0.6)
                  ? 1
                  : assign.targetKind === 'system' && rng.chance(0.4)
                    ? 1
                    : 0;
            applySystemHitEffect(curTarget, weaponTargetSys, sysDmgAmt, disTurns, false);
          }
          if (def.specialEffect === 'burn_35' && rng.chance(0.35)) {
            curTarget.burnTurns = Math.max(curTarget.burnTurns ?? 0, 2);
            enc.log.unshift(`${curTarget.name} IGNITED (On-Fire: 2 dmg/t for 2t)!`);
          }
          if (def.specialEffect === 'hull_breach') {
            curTarget.breachTurns = Math.max(curTarget.breachTurns ?? 0, 3);
            enc.log.unshift(
              `${curTarget.name} HULL BREACHED (-2 Hull/t & -15% Evade, 3t)!`,
            );
          }
          if (def.specialEffect === 'graviton_lock') {
            curTarget.gravitonTurns = Math.max(curTarget.gravitonTurns ?? 0, 3);
            enc.log.unshift(
              `Graviton Lock on ${curTarget.name} (-30% Evasion for 3t)!`,
            );
          }
          if (sneakTag && next.shipId === 'wraith') {
            curTarget.subsystems.weapons = Math.max(
              curTarget.subsystems.weapons,
              1,
            );
          }
        } else {
          markEnemyNeutralized(curTarget, 'destroyed');
        }
      }

      if (enc.cloakTurns > 0) {
        enc.cloakTurns = 0;
        enc.decloakStrikeReady = false;
      }

      if (shotsLanded === 0) {
        enc.log.unshift(`${def.shortName} missed (${hitChance}% hit)!`);
      } else {
        const tgtSummary =
          targetsHit.size > 1
            ? `${targetsHit.size} ships`
            : Array.from(targetsHit)[0] ?? target.name;
        enc.log.unshift(
          `${def.shortName} ${stats.tierLabel}${totalShots > 1 ? ` (${shotsLanded}/${totalShots})` : ''} → ${tgtSummary}: ${
            totalShd > 0 ? `-${totalShd} Shd${totalHull > 0 ? ', ' : ''}` : ''
          }${totalHull > 0 ? `${totalHull} Hull` : totalShd > 0 ? '' : 'Glanced'}!`,
        );
      }

      if (def.id === 'lancer_rail_cannon') {
        enc.railgunCharged = false;
        if (checkLancerReactorOverheat(next, enc, rng)) {
          tookDamage = true;
        }
      }
    }

    if (firedAny) {
      enc.firedWeaponsThisTurn = true;
    } else if (readyHardpoints.length > 0 && readyAttackDronesNow.length === 0) {
      enc.log.unshift('Volley aborted — out of ordnance! Resupply or switch weapons.');
      return emptyPhaseResult(prev);
    }
  } else if (action.type === 'ability') {
    const abId = action.abilityId;
    if ((enc.abilityCooldowns[abId] ?? 0) > 0) {
      return emptyPhaseResult(prev);
    }
    shouldFireAttackingDrones = true;

    if (abId === 'salvo' && next.shipId === 'vanguard') {
      if (next.resources.missiles < 2 || playerWeaponsDisabled) {
        return emptyPhaseResult(prev);
      }
      const maxShots = Math.min(3, next.resources.missiles);
      let fired = 0;
      let totalDmg = 0;
      const targetsHit = new Set<string>();
      for (let i = 0; i < maxShots; i++) {
        const target = getSelectedEnemy(enc);
        if (!target) break;
        fired += 1;
        next.resources.missiles -= 1;
        targetsHit.add(target.name);
        const raw = rng.int(7, 9);
        const res = dealDamageToEnemy(target, raw, 99, 'SALVO', true);
        totalDmg += res.hullDmg;
      }
      enc.abilityCooldowns.salvo = 4;
      enc.log.unshift(
        `SALVO (${fired}x Missiles${
          targetsHit.size > 1 ? ` retargeted across ${targetsHit.size} ships` : ''
        }): ${totalDmg} total shield-ignoring hull dmg!`,
      );
    } else if (abId === 'overcharge' && next.shipId === 'lancer') {
      if (playerWeaponsDisabled) {
        return emptyPhaseResult(prev);
      }
      enc.overchargeUsedThisTurn = true;
      const raw = rng.int(11, 13);
      const hitRes = dealDamageToEnemy(
        selectedEnemy,
        raw,
        99,
        'OVERCHARGE RAIL SHOT',
      );
      if (!hitRes.killed) {
        const allSubs: CombatSubsystem[] = ['weapons', 'shields', 'engines'];
        const secondary =
          allSubs.find(
            (s) => s !== targetSub && selectedEnemy.subsystems[s] === 0,
          ) ??
          allSubs.find((s) => s !== targetSub) ??
          'shields';
        selectedEnemy.subsystems[targetSub] = Math.max(
          selectedEnemy.subsystems[targetSub],
          2,
        );
        selectedEnemy.subsystems[secondary] = Math.max(
          selectedEnemy.subsystems[secondary],
          2,
        );
        enc.log.unshift(
          `Disabled ${selectedEnemy.name} ${targetSub.toUpperCase()} & ${secondary.toUpperCase()}! Power draw -1 Shield for 1 turn.`,
        );
      } else {
        enc.log.unshift('Overcharge power draw: -1 Shield for 1 turn.');
      }
      enc.playerShieldPenaltyTurns = 1;
      enc.playerShields = Math.max(0, enc.playerShields - 1);
      enc.railgunCharged = false;
      enc.abilityCooldowns.overcharge = 4;
      if (checkLancerReactorOverheat(next, enc, rng)) {
        tookDamage = true;
      }
    } else if (abId === 'broadside' && next.shipId === 'bulwark') {
      if (playerWeaponsDisabled) {
        return emptyPhaseResult(prev);
      }
      enc.broadsideTurns = 2;
      enc.broadsideActivatedThisTurn = true;
      enc.abilityCooldowns.broadside = 5;
      if (next.resources.cannonAmmo > 0) {
        fireAutocannonBurst(6, true);
      } else {
        enc.log.unshift('BROADSIDE activated, but autocannon magazines are dry!');
      }
    } else if (abId === 'network_intrusion' && next.shipId === 'tessera') {
      enc.abilityCooldowns.network_intrusion = 4;
      if (selectedEnemy.enemyTypeTag === 'ORGANIC') {
        enc.log.unshift(
          `NETWORK INTRUSION partially resisted by ORGANIC ${selectedEnemy.name} (-1 Shield only).`,
        );
        selectedEnemy.shields = Math.max(0, selectedEnemy.shields - 1);
      } else {
        const subs: CombatSubsystem[] = ['weapons', 'shields', 'engines'];
        const first = targetSub;
        const second = subs.find((s) => s !== first) ?? 'shields';
        selectedEnemy.subsystems[first] = Math.max(
          selectedEnemy.subsystems[first],
          2,
        );
        selectedEnemy.subsystems[second] = Math.max(
          selectedEnemy.subsystems[second],
          2,
        );
        selectedEnemy.shields = Math.max(0, selectedEnemy.shields - 1);
        hitEnemy = true;
        enc.log.unshift(
          `NETWORK INTRUSION → ${selectedEnemy.name}: Hacked ${first.toUpperCase()} & ${second.toUpperCase()} (2t) + -1 Shield!`,
        );
      }
    } else if (abId === 'overload_barrage' && next.shipId === 'tessera') {
      if (playerWeaponsDisabled) {
        return emptyPhaseResult(prev);
      }
      enc.abilityCooldowns.overload_barrage = 5;
      fireTesseraPrimaryWeapon('OVERLOAD [1/2] ');
      if (getActiveEnemies(enc).length > 0) {
        ensureValidSelectedEnemyIndex(enc);
        fireTesseraPrimaryWeapon('OVERLOAD [2/2] ');
      }
      const heatDmg = tesseraStats?.pureLineage === 'havoc' ? 1 : 2;
      next.resources.hull = Math.max(0, next.resources.hull - heatDmg);
      if (next.cumulativeTotals) next.cumulativeTotals.damageTaken += heatDmg;
      tookDamage = true;
      enc.log.unshift(
        `OVERLOAD BARRAGE thermal kickback: -${heatDmg} self-hull damage!`,
      );
    } else if (
      abId === 'jam' &&
      (next.shipId === 'specter' ||
        (next.shipId === 'tessera' && tesseraStats?.unlocksEwarHack))
    ) {
      enc.abilityCooldowns.jam = 4;
      if (selectedEnemy.enemyTypeTag === 'ORGANIC') {
        enc.log.unshift(`JAM resisted by ORGANIC ${selectedEnemy.name}!`);
      } else {
        selectedEnemy.jammedTurns = 3;
        hitEnemy = true;
        enc.log.unshift(
          `JAM broadcast active! ${selectedEnemy.name} accuracy cut by -50% for 3 turns.`,
        );
      }
    } else if (abId === 'hack' && next.shipId === 'specter') {
      enc.abilityCooldowns.hack = 4;
      if (selectedEnemy.enemyTypeTag === 'ORGANIC') {
        enc.log.unshift(
          `HACK resisted by ORGANIC ${selectedEnemy.name} (no electronic bus)!`,
        );
      } else {
        const mode = enc.selectedHackMode;
        selectedEnemy.hackEffect = {mode, turns: 2};
        hitEnemy = true;
        if (mode === 'lock_weapons') {
          selectedEnemy.subsystems.weapons = Math.max(
            selectedEnemy.subsystems.weapons,
            2,
          );
          enc.log.unshift(
            `HACK [LOCK WEAPONS]: Hijacked ${selectedEnemy.name} fire-control for 2 turns!`,
          );
        } else if (mode === 'overload') {
          selectedEnemy.hull = Math.max(0, selectedEnemy.hull - 6);
          enc.log.unshift(
            `HACK [OVERLOAD]: Turned ${selectedEnemy.name} capacitors for 6 self-damage!`,
          );
          if (selectedEnemy.hull <= 0) {
            markEnemyNeutralized(selectedEnemy, 'destroyed');
          }
        } else {
          next.resources.scrap += 14;
          selectedEnemy.shields = 0;
          enc.log.unshift(
            `HACK [CRACK CARGO]: Siphoned +14 Scrap & collapsed ${selectedEnemy.name} shields to 0!`,
          );
        }
      }
    } else if (abId === 'spoof' && next.shipId === 'specter') {
      enc.abilityCooldowns.spoof = 5;
      const targets = getActiveEnemies(enc);
      let anyFled = false;
      for (const foe of targets) {
        const chance = getSpecterSpoofChanceForEnemy(next, foe);
        if (chance <= 0) {
          enc.log.unshift(
            `SPOOF ignored by ORGANIC ${foe.name}—does not recognize cruiser transponders!`,
          );
        } else if (rng.next() * 100 < chance) {
          anyFled = true;
          hitEnemy = true;
          markEnemyNeutralized(foe, 'fled');
        } else {
          enc.log.unshift(
            `SPOOF challenged (${chance}%)—${foe.name} holds position!`,
          );
        }
      }
      if (anyFled) {
        ensureValidSelectedEnemyIndex(enc);
      }
    } else if (abId === 'drone_overdrive' && next.shipId === 'halcyon') {
      const liveDrones = (enc.activeDrones ?? []).filter(
        (d) => d.status !== 'destroyed' && d.state !== 'destroyed',
      );
      if (liveDrones.length === 0) {
        enc.log.unshift('SWARM SYNC requires at least 1 launched Drone!');
        return emptyPhaseResult(prev);
      }
      shouldFireAttackingDrones = false;
      enc.abilityCooldowns.drone_overdrive = 4;
      for (const drn of liveDrones) {
        drn.jammedTurns = 0;
        drn.hull = Math.min(drn.maxHull, drn.hull + 4);
        if (drn.hull > drn.maxHull * 0.5) drn.status = 'active';
      }
      enc.log.unshift(
        `SWARM SYNC ACTIVE! Cleared jamming, reinforced +4 Hull on ${liveDrones.length} active drone${liveDrones.length > 1 ? 's' : ''}, and triggered overdrive strike!`,
      );
      for (const drn of liveDrones) {
        const def = getWeaponDef(drn.weaponId);
        const tgt = getSelectedEnemy(enc);
        if (!tgt) break;
        if (def.droneRole === 'combat') {
          const st = getEffectiveWeaponStats({
            instanceId: drn.instanceId,
            weaponId: drn.weaponId,
            tier: drn.tier,
            mod: null,
          });
          dealDamageToEnemy(
            tgt,
            rng.int(st.minDmg, st.maxDmg) + 1,
            0,
            `[SYNC] ${def.shortName} ${st.tierLabel}`,
          );
          playDroneFireSfx(drn.weaponId);
        } else if (def.droneRole === 'ion' && tgt.enemyTypeTag !== 'ORGANIC') {
          const drain = drn.tier >= 3 ? 2 : 1;
          tgt.shields = Math.max(0, tgt.shields - drain);
          tgt.subsystems[targetSub] = Math.max(tgt.subsystems[targetSub], 1);
          hitEnemy = true;
          enc.log.unshift(
            `[SYNC] Ion Drone Mk ${drn.tier} drained -${drain} Shd & locked ${tgt.name} ${targetSub.toUpperCase()}!`,
          );
          playDroneFireSfx(drn.weaponId);
        }
      }
    }
  }

  // --- 1B. READY ATTACKING DRONES FIRE TOGETHER WITH WEAPONS IN PHASE 2 ---
  // Passive/defensive/repair/mender/utility drones NEVER fire offensively and NEVER break Cloak!
  // Newly launched attacking drones start in Charging (unless Link Augmentor / Mk III) so they don't fire on launch turn!
  const linkAccBonus = next.droneSystems?.hasLinkAugmentor ? 15 : 0;
  const readyAttackingDrones = shouldFireAttackingDrones
    ? (enc.activeDrones ?? []).filter(
        (d) => isAttackingDrone(d.weaponId) && isDroneReadyToAct(d, next),
      )
    : [];

  const markAttackingDroneFired = (drn: ActiveCombatDroneRuntime) => {
    if (drn.weaponId === 'heavy_combat_drone') {
      drn.state = 'cooldown';
      drn.cooldownTurns = 2; // Resolution decrements 2 -> 1 so next Planning shows COOLDOWN!
      drn.chargeProgress = 0;
    } else {
      drn.state = 'charging';
      drn.chargeProgress = 0; // Resolution advances 0 -> 1/1 -> READY for next turn
    }
  };

  for (const drn of readyAttackingDrones) {
    if (getActiveEnemies(enc).length === 0) break;
    const def = getWeaponDef(drn.weaponId);
    if (!enc.weaponTargets) enc.weaponTargets = {};
    const drnAssign =
      enc.weaponTargets[drn.instanceId] ??
      drn.targetAssignment ??
      createDefaultWeaponAssignment(drn.instanceId, def, enc, 'focus');
    enc.weaponTargets[drn.instanceId] = drnAssign;
    drn.targetAssignment = drnAssign;

    if (drn.jammedTurns > 0) {
      drn.jammedTurns = Math.max(0, drn.jammedTurns - 1);
      if (rng.chance(0.5)) {
        drn.lastActionText = 'JAMMED!';
        enc.log.unshift(
          `${def.shortName} disrupted by enemy EWAR Jamming — skipped fire!`,
        );
        continue;
      }
    }

    // Cloak Interaction: Attacking drones break Cloak ONLY at the moment they actually fire!
    let droneCloakMult = 1.0;
    if (enc.cloakTurns > 0) {
      droneCloakMult =
        next.shipId === 'wraith'
          ? 2.0
          : next.shipId === 'nightshade' || next.shipId === 'tessera'
            ? 1.5
            : 1.0;
      enc.cloakTurns = 0;
      enc.decloakStrikeReady = false;
      enc.log.unshift(
        `DECLOAKED! ${def.shortName} fired and broke Cloak${droneCloakMult > 1 ? ` (${droneCloakMult}× strike)` : ''}!`,
      );
    }

    // Friendly Combat/Ion Drone targeting an active Enemy Drone!
    if (drnAssign.targetKind === 'enemy_drone' && drnAssign.threatId) {
      let foeDrone: NonNullable<CombatEnemy['activeEnemyDrones']>[number] | null = null;
      let foeCarrier: CombatEnemy | null = null;
      for (const foe of enc.enemies) {
        if (!isEnemyActive(foe)) continue;
        const found = (foe.activeEnemyDrones ?? []).find(
          (ed) => ed.id === drnAssign.threatId && !ed.destroyed,
        );
        if (found) {
          foeDrone = found;
          foeCarrier = foe;
          break;
        }
      }
      if (foeDrone && foeCarrier) {
        const dmg = Math.max(2, Math.round((drn.tier + 2) * droneCloakMult));
        foeDrone.hull = Math.max(0, foeDrone.hull - dmg);
        hitEnemy = true;
        markAttackingDroneFired(drn);
        if (foeDrone.hull <= 0) {
          foeDrone.destroyed = true;
          if (foeDrone.droneId === 'defense_drone') foeCarrier.hasDefenseDrone = false;
          drnAssign.mode = 'auto';
          drnAssign.targetKind = 'ship';
          drnAssign.threatId = null;
          drn.targetAssignment = drnAssign;
          enc.log.unshift(
            `${def.shortName} destroyed ${foeDrone.name}! Switched to AUTO.`,
          );
        } else {
          enc.log.unshift(
            `${def.shortName} hit ${foeDrone.name} (-${dmg} HP).`,
          );
        }
        playDroneFireSfx(drn.weaponId);
        continue;
      }
    }

    let droneTarget: CombatEnemy | null = null;
    if (drnAssign.enemyId) {
      const assignedFoe = enc.enemies.find((e) => e.id === drnAssign.enemyId);
      if (isEnemyActive(assignedFoe)) {
        droneTarget = assignedFoe!;
      } else if (drnAssign.mode === 'manual') {
        drnAssign.mode = 'auto';
        drnAssign.enemyId = null;
        drn.targetAssignment = drnAssign;
        enc.log.unshift(`${def.shortName} target destroyed — switched to AUTO`);
      }
    }
    if (!droneTarget) {
      droneTarget = getSelectedEnemy(enc);
    }
    if (!droneTarget) break;
    const droneSysTarget: TargetableSystemId =
      drnAssign.targetKind === 'system' &&
      drnAssign.systemId &&
      drnAssign.systemId !== 'hull'
        ? drnAssign.systemId
        : drnAssign.mode === 'manual' && drnAssign.targetKind === 'ship'
          ? 'hull'
          : enc.selectedTarget;

    const st = getEffectiveWeaponStats({
      instanceId: drn.instanceId,
      weaponId: drn.weaponId,
      tier: drn.tier,
      mod: null,
    });
    const drnAcc = Math.min(98, st.accuracy + linkAccBonus - (drn.jammedTurns > 0 ? 30 : 0));
    markAttackingDroneFired(drn);

    if (def.droneRole === 'ion') {
      if (rng.next() * 100 >= drnAcc) {
        drn.lastActionText = 'Missed';
        enc.log.unshift(`${def.shortName} ${st.tierLabel} arc missed ${droneTarget.name}.`);
        continue;
      }
      const drain = drn.tier >= 3 ? 2 : 1;
      const shBefore = droneTarget.shields;
      if (droneTarget.enemyTypeTag === 'ORGANIC') {
        droneTarget.shields = Math.max(0, droneTarget.shields - Math.min(1, drain));
        enc.log.unshift(
          `Ion Drone ${st.tierLabel} → ORGANIC ${droneTarget.name} (-${shBefore - droneTarget.shields} Shd).`,
        );
      } else {
        droneTarget.shields = Math.max(0, droneTarget.shields - drain);
        const lockDur = drn.tier >= 2 ? 2 : 1;
        const ionDroneSys: InternalSystemId =
          droneSysTarget === 'hull' ? 'shields' : droneSysTarget;
        applySystemHitEffect(droneTarget, ionDroneSys, 0, lockDur, true);
        enc.log.unshift(
          `Ion Drone ${st.tierLabel} → ${droneTarget.name}: -${shBefore - droneTarget.shields} Shd & ${SYSTEM_TARGET_META[ionDroneSys].label} disrupted (${lockDur}t)!`,
        );
      }
      hitEnemy = true;
      drn.lastActionText = `-${drain} SHD`;
      enc.lastDroneAnimEvent = {
        id: `drn_ion_${enc.turn}_${drn.instanceId}`,
        kind: 'ion',
        droneId: drn.weaponId,
        turn: enc.turn,
      };
      playDroneFireSfx(drn.weaponId);
    } else {
      const shots = Math.max(1, st.shots);
      let hitCount = 0;
      for (let s = 0; s < shots; s++) {
        const curTgt = isEnemyActive(droneTarget)
          ? droneTarget
          : getSelectedEnemy(enc);
        if (!curTgt) break;
        if (rng.next() * 100 >= drnAcc) continue;
        hitCount++;
        const dmg = Math.max(1, Math.round(rng.int(st.minDmg, st.maxDmg) * droneCloakMult));
        const drnRes = dealDamageToEnemy(curTgt, dmg, 0, `${def.shortName} ${st.tierLabel}`);
        if (!drnRes.killed && drnRes.hullDmg > 0 && droneSysTarget !== 'hull') {
          applySystemHitEffect(
            curTgt,
            droneSysTarget,
            Math.max(1, Math.round(drnRes.hullDmg * 0.5)),
            0,
            false,
          );
        }
      }
      if (hitCount > 0) {
        drn.lastActionText = shots > 1 ? `${hitCount}/${shots} HIT` : 'FIRED';
        enc.lastDroneAnimEvent = {
          id: `drn_fire_${enc.turn}_${drn.instanceId}`,
          kind: 'fire',
          droneId: drn.weaponId,
          turn: enc.turn,
        };
        playDroneFireSfx(drn.weaponId);
      } else {
        drn.lastActionText = 'Missed';
        enc.log.unshift(`${def.shortName} ${st.tierLabel} missed (${drnAcc}% acc).`);
      }
    }
  }

  // --- VICTORY CHECK AFTER PHASE 2 (FIRING) ---
  const remainingActive = getActiveEnemies(enc);
  if (remainingActive.length === 0) {
    const defeatOnSelfHit = evaluateDefeatCondition(next);
    if (defeatOnSelfHit) {
      next.stats.defeatReason = defeatOnSelfHit;
      finalizeExpeditionScore(next);
      enc.resolved = {
        outcome: 'defeat',
        summary: `Critical reactor breach—${ship.name} lost structural integrity.`,
        chips: ['Vessel Lost'],
      };
      return {
        next,
        changed: true,
        hitEnemy,
        tookDamage,
        enemyDestroyed,
        defeatReason: defeatOnSelfHit,
        phaseAfter: 'firing',
        proceedToNextPhase: false,
      };
    }

    const allFled = enc.enemies.every((e) => e.fled);
    const anyFled = enc.enemies.some((e) => e.fled);
    const outcome: 'victory' | 'spoofed' = allFled ? 'spoofed' : 'victory';
    const summary = allFled
      ? `Whisper Array broadcasts a heavy military cruiser IFF! ${
          enc.enemies.length > 1
            ? 'All hostile ships panic, dump cargo, and flee into the dark!'
            : `${enc.enemies[0].name} panics, dumps cargo, and flees into the dark!`
        }`
      : anyFled
        ? `Hostile formation broken! ${enc.rewardPool.destroyedCount} destroyed, ${enc.rewardPool.fledCount} routed. Salvage arms reel in the spoils.`
        : enc.enemies.length > 1
          ? `All ${enc.enemies.length} hostile vessels disabled! Salvage arms reel in fuel cells, scrap alloy, and ordnance.`
          : `${enc.enemies[0].name} disabled! Salvage arms reel in fuel cells, scrap alloy, and ordnance.`;

    applyVictoryRewards(next, enc, outcome, summary);
    return {
      next,
      changed: true,
      hitEnemy: true,
      tookDamage,
      enemyDestroyed,
      defeatReason: null,
      wonCombatVictory: true,
      phaseAfter: 'firing',
      proceedToNextPhase: false,
    };
  }

  ensureValidSelectedEnemyIndex(enc);
  enc.log = enc.log.slice(0, 14);
  return {
    next,
    changed: true,
    hitEnemy,
    tookDamage,
    enemyDestroyed,
    defeatReason: null,
    phaseAfter: 'firing',
    proceedToNextPhase: true,
  };
}

/**
 * PHASE 3 (ENEMY RESPONSE): Surviving hostiles execute telegraphed actions;
 * Point Defense, Flak, and Ready Defense Drones intercept incoming threats!
 */
export function resolveCombatEnemyResponsePhase(
  prev: ExpeditionState,
  assistOn: boolean,
): CombatPhaseResult {
  if (!prev.activeEncounter || prev.activeEncounter.resolved) {
    return emptyPhaseResult(prev);
  }
  const next: ExpeditionState = cloneState(prev);
  const ship = getShipBlueprint(next.shipId, next.modularDesign);
  const tesseraStats =
    next.shipId === 'tessera' && next.modularDesign
      ? computeModularDesignStats(next.modularDesign)
      : null;
  const stanceDef =
    next.shipId === 'shardwing' ? getShipStanceDef(next.activeStance) : null;
  const enc: ActiveEncounter = next.activeEncounter!;
  enc.turnPhase = 'enemy_response';
  const rng = createRng(`${next.seed}:enc_enemy:${next.turn}:${enc.turn}`);
  let tookDamage = false;

  // --- 2. RESOLVE TELEGRAPHED ACTIONS FOR ALL REMAINING LIVING ENEMIES ---
  // Count powered Point Defense / Flak / Deployed Defense Drones for this enemy phase
  let flakInterceptsLeft = next.hardpoints.filter(
    (h) =>
      h.powered &&
      h.weapon &&
      getWeaponDef(h.weapon.weaponId).specialEffect === 'flak_intercept',
  ).length;
  let pdInterceptsLeft =
    next.hardpoints.filter(
      (h) =>
        h.powered &&
        h.weapon &&
        getWeaponDef(h.weapon.weaponId).specialEffect === 'point_defense',
    ).length * 2;
  const activeDefenseDrones = (enc.activeDrones ?? []).filter(
    (d) => isDefensiveDrone(d.weaponId) && isDroneReadyToAct(d, next),
  );
  const hasDefenseDrone = activeDefenseDrones.length > 0;
  const bestDefDrone =
    activeDefenseDrones.reduce<ActiveCombatDroneRuntime | null>(
      (best, cur) => (!best || cur.tier > best.tier ? cur : best),
      null,
    );
  const extraDefenseDroneBonus = Math.max(0, activeDefenseDrones.length - 1) * 0.08;
  const defenseInterceptChance = bestDefDrone
    ? Math.min(
        0.95,
        0.7 +
          (bestDefDrone.tier - 1) * 0.05 +
          extraDefenseDroneBonus +
          (next.droneSystems?.hasLinkAugmentor ? 0.1 : 0) -
          (bestDefDrone.jammedTurns > 0 ? 0.25 : 0),
      )
    : 0.7;

  let stressAppliedThisTurn = false;
  for (const enemy of enc.enemies) {
    if (!isEnemyActive(enemy)) continue;
    if (next.resources.hull <= 0) break;

    const enemyWeaponsOffline =
      enemy.subsystems.weapons > 0 ||
      enemy.hackEffect?.mode === 'lock_weapons';

    if (enc.ambushFlatFootedTurn) {
      enc.log.unshift(
        `${enemy.name} caught FLAT-FOOTED by your Cloak Ambush — unable to return fire on Turn 1!`,
      );
      continue;
    }

    if (enemy.intent.type === 'recharge_shields') {
      if (enemy.subsystems.shields > 0 || (enemy.scrambledTurns ?? 0) > 0) {
        enc.log.unshift(
          `${enemy.name} attempts shield recharge, but its systems are disrupted!`,
        );
      } else if (enemy.shields < enemy.maxShields) {
        enemy.shields += 1;
        enc.log.unshift(`${enemy.name} recharges +1 Deflector Shield.`);
      }
    } else if (enemyWeaponsOffline) {
      enc.log.unshift(
        `${enemy.name} weapons are OFFLINE—enemy volley aborted!`,
      );
    } else if (enc.cloakTurns > 0) {
      enc.log.unshift(
        `${enemy.name} fires blindly into empty space—CLOAK evades completely!`,
      );
    } else {
      // Check if threat was already intercepted manually this turn!
      const matchedThreat = enemy.intent.threatId
        ? (enc.incomingThreats ?? []).find((t) => t.id === enemy.intent.threatId)
        : null;
      if (matchedThreat?.intercepted) {
        continue;
      }

      // Check manual defense assignments targeting this specific incoming threat!
      let intercepted = false;
      let droneWeakened = false;
      const manualDefenderEntry =
        matchedThreat && enc.weaponTargets
          ? Object.values(enc.weaponTargets).find(
              (wt) =>
                wt.targetKind === 'incoming' &&
                wt.threatId === matchedThreat.id,
            )
          : null;

      if (manualDefenderEntry && matchedThreat) {
        const defHp = next.hardpoints.find((h) => h.id === manualDefenderEntry.sourceId && h.powered);
        const defDrn = activeDefenseDrones.find((d) => d.instanceId === manualDefenderEntry.sourceId);
        if (defHp?.weapon || defDrn) {
          const blockerName = defHp?.weapon
            ? getWeaponDef(defHp.weapon.weaponId).shortName
            : 'Defense Drone';
          intercepted = true;
          matchedThreat.intercepted = true;
          matchedThreat.interceptedBy = blockerName;
          if (!enc.interceptionEvents) enc.interceptionEvents = [];
          enc.interceptionEvents.push({
            id: `int_man_${enc.turn}_${enemy.id}`,
            threatKind: matchedThreat.kind,
            blockerName,
            enemyName: enemy.name,
            turn: enc.turn,
          });
          if (defDrn) playDroneFireSfx('defense_drone');
          enc.log.unshift(
            `MANUAL INTERCEPT! ${blockerName} locked & shattered ${enemy.name}'s ${matchedThreat.label}!`,
          );
        }
      }

      // Auto Missile / Torpedo / Drone / Heavy Kinetic Interception!
      if (!intercepted && (enemy.intent.isMissile || enemy.intent.isTorpedo)) {
        const threatKind = enemy.intent.isTorpedo
          ? 'incoming_torpedo'
          : 'incoming_missile';
        if (pdInterceptsLeft > 0) {
          pdInterceptsLeft -= 1;
          intercepted = true;
          if (matchedThreat) matchedThreat.intercepted = true;
          if (!enc.interceptionEvents) enc.interceptionEvents = [];
          enc.interceptionEvents.push({
            id: `int_pd_${enc.turn}_${enemy.id}`,
            threatKind,
            blockerName: 'Point Defense',
            enemyName: enemy.name,
            turn: enc.turn,
          });
          enc.log.unshift(
            `POINT DEFENSE TURRET shot down ${enemy.name}'s incoming ${enemy.intent.isTorpedo ? 'torpedo' : 'missile'}!`,
          );
        } else if (flakInterceptsLeft > 0) {
          flakInterceptsLeft -= 1;
          intercepted = true;
          if (matchedThreat) matchedThreat.intercepted = true;
          if (!enc.interceptionEvents) enc.interceptionEvents = [];
          enc.interceptionEvents.push({
            id: `int_flk_${enc.turn}_${enemy.id}`,
            threatKind,
            blockerName: 'Flak Cannon',
            enemyName: enemy.name,
            turn: enc.turn,
          });
          enc.log.unshift(
            `FLAK CANNON flak screen intercepted ${enemy.name}'s incoming ${enemy.intent.isTorpedo ? 'torpedo' : 'missile'}!`,
          );
        } else if (hasDefenseDrone && rng.chance(defenseInterceptChance)) {
          intercepted = true;
          if (matchedThreat) matchedThreat.intercepted = true;
          if (!enc.interceptionEvents) enc.interceptionEvents = [];
          enc.interceptionEvents.push({
            id: `int_dd_${enc.turn}_${enemy.id}`,
            threatKind,
            blockerName: 'Defense Drone',
            enemyName: enemy.name,
            turn: enc.turn,
          });
          enc.lastDroneAnimEvent = {
            id: `drn_def_${enc.turn}_${enemy.id}`,
            kind: 'defense',
            droneId: 'defense_drone',
            turn: enc.turn,
          };
          playDroneFireSfx('defense_drone');
          enc.log.unshift(
            `DEFENSE DRONE intercepted ${enemy.name}'s ${enemy.intent.isTorpedo ? 'torpedo' : 'missile'} mid-flight!`,
          );
        }
      } else if (
        !intercepted &&
        enemy.intent.type === 'heavy_attack' &&
        hasDefenseDrone &&
        rng.chance(defenseInterceptChance)
      ) {
        intercepted = true;
        enc.lastDroneAnimEvent = {
          id: `drn_defh_${enc.turn}_${enemy.id}`,
          kind: 'defense',
          droneId: 'defense_drone',
          turn: enc.turn,
        };
        playDroneFireSfx('defense_drone');
        enc.log.unshift(
          `DEFENSE DRONE intercepted ${enemy.name}'s heavy kinetic salvo!`,
        );
      } else if (!intercepted && enemy.intent.isDrone) {
        if (hasDefenseDrone && rng.chance(defenseInterceptChance * 0.85)) {
          intercepted = true;
          if (matchedThreat) matchedThreat.intercepted = true;
          if (!enc.interceptionEvents) enc.interceptionEvents = [];
          enc.interceptionEvents.push({
            id: `int_ddr_${enc.turn}_${enemy.id}`,
            threatKind: 'incoming_drone',
            blockerName: 'Defense Drone',
            enemyName: enemy.name,
            turn: enc.turn,
          });
          playDroneFireSfx('defense_drone');
          enc.log.unshift(
            `DEFENSE DRONE shot down ${enemy.name}'s attack drone sweep!`,
          );
        } else if (pdInterceptsLeft > 0) {
          pdInterceptsLeft -= 1;
          droneWeakened = true;
        }
      }

      if (intercepted) continue;

      const playerEvade = getPlayerEffectiveEvasion(next, enc);
      const jamPenalty = enemy.jammedTurns > 0 ? 50 : 0;
      const scramblePenalty = (enemy.scrambledTurns ?? 0) > 0 ? 35 : 0;
      const sensorDmgPenalty =
        enemy.systemHealth?.sensors &&
        (enemy.systemHealth.sensors.hp <= 0 ||
          enemy.systemHealth.sensors.disabledTurns > 0 ||
          enemy.systemHealth.sensors.ionTurns > 0)
          ? 25
          : 0;
      const crewDmgPenalty =
        enemy.systemHealth?.crew &&
        (enemy.systemHealth.crew.hp <= 0 ||
          enemy.systemHealth.crew.disabledTurns > 0)
          ? 15
          : 0;
      const hitChance = Math.max(
        10,
        92 -
          playerEvade -
          jamPenalty -
          scramblePenalty -
          sensorDmgPenalty -
          crewDmgPenalty,
      );

      if (rng.next() * 100 >= hitChance) {
        enc.log.unshift(
          `${enemy.name} misses! (${
            jamPenalty > 0
              ? 'Jammed -50% · '
              : scramblePenalty > 0
                ? 'Scrambled -35% · '
                : ''
          }Evasion ${playerEvade}%)`,
        );
      } else {
        let incoming = Math.max(1, enemy.intent.damage - (assistOn ? 1 : 0));
        if (droneWeakened) {
          incoming = Math.max(1, Math.floor(incoming * 0.5));
        }
        if (stanceDef && stanceDef.damageTakenMult < 1) {
          incoming = Math.max(1, Math.round(incoming * stanceDef.damageTakenMult));
        }
        if ((enc.fortressTurns ?? 0) > 0) {
          incoming = Math.max(1, Math.round(incoming * 0.25));
        }
        let hullDmg = incoming;
        let absorbedByShield = false;

        if (
          !enemy.intent.isMissile &&
          enc.playerShields > 0 &&
          enc.playerSubsystems.shields === 0
        ) {
          enc.playerShields -= 1;
          absorbedByShield = true;
          hullDmg = Math.max(0, incoming - 4);
        }

        if (hullDmg > 0) {
          next.resources.hull = Math.max(0, next.resources.hull - hullDmg);
          if (next.cumulativeTotals) next.cumulativeTotals.damageTaken += hullDmg;
          tookDamage = true;
          if (!stressAppliedThisTurn) {
            stressAppliedThisTurn = true;
            applyCrewStressAndQuirks(
              next.crew,
              4,
              next.systems.quarters,
              next.seed,
              next.turn + enc.turn,
              next.logs,
              'combat',
              next.voyageDifficulty,
            );
          }
        }

        let subMsg = '';
        if (
          enemy.intent.type === 'disable_system' &&
          enemy.intent.targetSystem &&
          hullDmg > 0 &&
          (enemy.scrambledTurns ?? 0) <= 0
        ) {
          if (
            enemy.intent.targetSystem === 'shields' &&
            (tesseraStats?.shieldRechargeStability ?? 0) > 0
          ) {
            subMsg = ' (Aegis Telemetry blocked SHD disrupt!)';
          } else if (
            next.reactor?.type === 'military_grade' &&
            rng.chance(0.5)
          ) {
            subMsg = ' (Military Reactor resisted Ion/EWAR!)';
          } else {
            enc.playerSubsystems[enemy.intent.targetSystem] = 1;
            subMsg = ` & disrupted your ${enemy.intent.targetSystem.toUpperCase()} (1t)`;
          }
        }

        enc.log.unshift(
          `${enemy.name} strikes${droneWeakened ? ' (PD weakened -50%)' : ''}! ${
            absorbedByShield ? 'Shield -1' : ''
          }${absorbedByShield && hullDmg > 0 ? ', ' : ''}${
            hullDmg > 0
              ? `Hull -${hullDmg}`
              : absorbedByShield
                ? ' (Blocked!)'
                : ''
          }${subMsg}.`,
        );

        // Vanguard Volatile Magazine check (>= 5 hull dmg in a single hit while holding missiles)
        if (
          ship.modifiers.volatileMagazine &&
          hullDmg >= 5 &&
          next.resources.missiles > 0 &&
          rng.chance(0.35)
        ) {
          const lostMissiles = Math.min(next.resources.missiles, rng.int(1, 2));
          next.resources.missiles -= lostMissiles;
          next.resources.hull = Math.max(0, next.resources.hull - 3);
          enc.log.unshift(
            `VOLATILE MAGAZINE COOK-OFF! Secondary blast deals +3 Hull dmg & destroys ${lostMissiles} Missile${lostMissiles > 1 ? 's' : ''}!`,
          );
          next.logs.unshift(
            makeLog(
              next.turn,
              'crimson',
              `Volatile Magazine cook-off aboard ${ship.name}: -3 Hull, -${lostMissiles} Missiles!`,
            ),
          );
        }
      }
    }

    // --- ENEMY COUNTERPLAY VS ACTIVE PLAYER DRONES (FLAK, POINT DEFENSE, EWAR JAM) ---
    const livePlayerDrones = (enc.activeDrones ?? []).filter(
      (d) => d.status !== 'destroyed',
    );
    if (livePlayerDrones.length > 0 && !enemyWeaponsOffline && enc.cloakTurns === 0) {
      // Enemy Point Defense / Defense Drone / Flak hits active drones hard!
      const antiDroneChance =
        enemy.hasPointDefense || enemy.hasDefenseDrone ? 0.55 : 0.24;
      if (rng.chance(antiDroneChance)) {
        const victim = rng.pick(livePlayerDrones);
        const dmg =
          enemy.hasPointDefense || enemy.hasDefenseDrone
            ? rng.int(4, 7)
            : rng.int(2, 4);
        victim.hull = Math.max(0, victim.hull - dmg);
        const vDef = getWeaponDef(victim.weaponId);
        if (victim.hull <= 0) {
          victim.status = 'destroyed';
          victim.state = 'destroyed';
          victim.chargeProgress = 0;
          enc.lastDroneAnimEvent = {
            id: `drn_dest_${enc.turn}_${victim.instanceId}`,
            kind: 'destroyed',
            droneId: victim.weaponId,
            turn: enc.turn,
          };
          playDroneDestroyedSfx();
          // Permanently remove destroyed drone from Drone Hold or Hardpoint & return Reactor Power!
          if (victim.source === 'bay') {
            next.droneSystems.droneHold = next.droneSystems.droneHold.filter(
              (d) => d.instanceId !== victim.instanceId,
            );
            next.powerAllocation.drones = Math.max(
              0,
              (next.powerAllocation.drones ?? 0) - victim.powerCost,
            );
            reconcilePowerAllocation(next);
          } else {
            const hp = next.hardpoints.find((h) => h.id === victim.key);
            if (hp) {
              hp.weapon = null;
              hp.powered = false;
            }
            if (enc.deployedDrones) delete enc.deployedDrones[victim.key];
            reconcilePowerAllocation(next);
          }
          enc.log.unshift(
            `DRONE DESTROYED! ${enemy.name}'s ${enemy.hasPointDefense ? 'Point Defense' : 'anti-drone fire'} shattered ${vDef.name} — permanently lost!`,
          );
        } else {
          victim.status = victim.hull <= victim.maxHull * 0.55 ? 'damaged' : 'active';
          enc.lastDroneAnimEvent = {
            id: `drn_hit_${enc.turn}_${victim.instanceId}`,
            kind: 'hit',
            droneId: victim.weaponId,
            turn: enc.turn,
          };
          playDroneHitSfx();
          enc.log.unshift(
            `${enemy.name} anti-drone fire grazed ${vDef.shortName} (-${dmg} Hull → ${victim.hull}/${victim.maxHull}).`,
          );
        }
      }

      // Enemy Ion / Scrambler EWAR jams active drones!
      if (enemy.intent.isIon && rng.chance(0.5)) {
        const stillLive = (enc.activeDrones ?? []).filter(
          (d) => d.status !== 'destroyed',
        );
        if (stillLive.length > 0) {
          const jammed = rng.pick(stillLive);
          jammed.jammedTurns = Math.max(jammed.jammedTurns, 2);
          enc.log.unshift(
            `${enemy.name} EWAR SCRAMBLER jammed ${getWeaponDef(jammed.weaponId).shortName} for 2 turns!`,
          );
        }
      }
    }
  }

  const defeatMid = evaluateDefeatCondition(next);
  if (defeatMid) {
    next.stats.defeatReason = defeatMid;
    finalizeExpeditionScore(next);
    enc.resolved = {
      outcome: 'defeat',
      summary: `Critical hull breach—${ship.name} lost structural integrity.`,
      chips: ['Vessel Lost'],
    };
    enc.log = enc.log.slice(0, 14);
    return {
      next,
      changed: true,
      hitEnemy: false,
      tookDamage,
      enemyDestroyed: false,
      defeatReason: defeatMid,
      phaseAfter: 'enemy_response',
      proceedToNextPhase: false,
    };
  }

  enc.log = enc.log.slice(0, 14);
  return {
    next,
    changed: true,
    hitEnemy: false,
    tookDamage,
    enemyDestroyed: false,
    defeatReason: null,
    phaseAfter: 'enemy_response',
    proceedToNextPhase: true,
  };
}

/**
 * PHASE 4 (RESOLUTION): Repair/Mender Drones heal hull/crew, weapons & drones
 * advance charge/cooldown bars, shields regenerate, cooldowns & DoTs tick down,
 * and next turn intents roll!
 */
export function resolveCombatResolutionPhase(
  prev: ExpeditionState,
  _assistOn: boolean,
): CombatPhaseResult {
  if (!prev.activeEncounter || prev.activeEncounter.resolved) {
    return emptyPhaseResult(prev);
  }
  const next: ExpeditionState = cloneState(prev);
  const ship = getShipBlueprint(next.shipId, next.modularDesign);
  const enc: ActiveEncounter = next.activeEncounter!;
  enc.turnPhase = 'resolution';
  const rng = createRng(`${next.seed}:enc_res:${next.turn}:${enc.turn}`);
  let tookDamage = false;
  let enemyDestroyed = false;

  // Helper to neutralize enemy killed by Burn/Breach DoT
  const neutralizeDotEnemy = (enemy: CombatEnemy) => {
    if (enemy.rewardClaimed) return;
    enemy.rewardClaimed = true;
    enemy.hull = 0;
    enemy.shields = 0;
    enemyDestroyed = true;
    enc.rewardPool.destroyedCount += 1;
    enc.rewardPool.scrap += enemy.scrapReward;
    enc.rewardPool.score += enemy.scoreReward;
    enc.rewardPool.fuel += 1;
    if (next.shipId === 'vanguard') enc.rewardPool.missiles += 2;
    if (next.shipId === 'bulwark') enc.rewardPool.cannonAmmo += 8;
    if (enemy.activeEnemyDrones) {
      for (const ed of enemy.activeEnemyDrones) ed.destroyed = true;
    }
    enc.log.unshift(`${enemy.name} destroyed by hull breaches / fire!`);
  };

  // --- 3A. READY REPAIR & MENDER DRONES HEAL DURING RESOLUTION (NEVER BREAKS CLOAK) ---
  for (const drn of enc.activeDrones ?? []) {
    if (!isDroneReadyToAct(drn, next)) continue;
    const def = getWeaponDef(drn.weaponId);
    if (def.droneRole === 'repair' && next.resources.hull < next.resources.maxHull) {
      const healAmt = 1 + drn.tier; // Mk I: +2, Mk II: +3, Mk III: +4
      const before = next.resources.hull;
      next.resources.hull = Math.min(next.resources.maxHull, next.resources.hull + healAmt);
      const gained = next.resources.hull - before;
      if (gained > 0) {
        if (next.cumulativeTotals) next.cumulativeTotals.hullRepaired += gained;
        drn.lastActionText = `+${gained} HULL`;
        enc.lastDroneAnimEvent = {
          id: `drn_rep_${enc.turn}_${drn.instanceId}`,
          kind: 'heal',
          droneId: drn.weaponId,
          turn: enc.turn,
        };
        enc.log.unshift(
          `REPAIR DRONE Mk ${drn.tier} welded +${gained} Hull during Resolution.`,
        );
      }
    } else if (def.droneRole === 'mender') {
      const injured = next.crew.filter((c) => c.alive && c.hp < c.maxHp);
      if (injured.length > 0) {
        const hpHeal = 4 + drn.tier * 2; // Mk I: +6, Mk II: +8, Mk III: +10
        for (const c of injured) {
          c.hp = Math.min(c.maxHp, c.hp + hpHeal);
        }
        drn.lastActionText = `+${hpHeal} HP`;
        enc.lastDroneAnimEvent = {
          id: `drn_mnd_${enc.turn}_${drn.instanceId}`,
          kind: 'heal',
          droneId: drn.weaponId,
          turn: enc.turn,
        };
        enc.log.unshift(
          `MENDER DRONE Mk ${drn.tier} healed +${hpHeal} HP on ${injured.length} injured crew during Resolution.`,
        );
      }
    }
  }

  // --- 3B. ADVANCE DRONE CHARGE & COOLDOWN BARS + CLEAR SAME-TURN LAUNCH FLAG ---
  const hasLinkAug = Boolean(next.droneSystems?.hasLinkAugmentor);
  for (const drn of enc.activeDrones ?? []) {
    if (drn.status === 'destroyed' || drn.state === 'destroyed') continue;
    drn.launchedThisTurn = false;
    if (isAttackingDrone(drn.weaponId)) {
      if (drn.state === 'cooldown') {
        const nextCd = Math.max(0, (drn.cooldownTurns ?? 1) - 1);
        drn.cooldownTurns = nextCd;
        if (nextCd <= 0) {
          drn.chargeProgress = hasLinkAug || drn.tier >= 3 ? drn.chargeTurns : 1;
          drn.state = drn.chargeProgress >= drn.chargeTurns ? 'ready' : 'charging';
        }
      } else if (
        drn.state === 'charging' ||
        (drn.state === 'launching' && drn.chargeProgress < drn.chargeTurns)
      ) {
        drn.chargeProgress = Math.min(drn.chargeTurns, drn.chargeProgress + 1);
        drn.state = drn.chargeProgress >= drn.chargeTurns ? 'ready' : 'charging';
      } else if (drn.state === 'launching') {
        drn.state = 'ready';
      }
    } else if (drn.state === 'launching') {
      drn.state = 'ready';
    }
  }

  // --- 3C. END-OF-TURN COOLDOWNS, REACTOR CHECKS, WEAPON CHARGES & DOT ---
  enc.turn += 1;

  // Tick Reserve Batteries in combat
  if ((next.reactor?.batteryActiveTurns ?? 0) > 0) {
    next.reactor.batteryActiveTurns = Math.max(
      0,
      next.reactor.batteryActiveTurns - 1,
    );
    if (next.reactor.batteryActiveTurns === 0) {
      reconcilePowerAllocation(next);
      enc.log.unshift('Reserve Batteries depleted — excess systems trimmed.');
    }
  }

  // Overclocked Core 20% overheat risk when at 100% power load (10% with Engineer >= 3)
  const combatBd = getReactorBreakdown(next);
  if (next.reactor?.type === 'overclocked_core' && combatBd.atFullLoad) {
    const engSyn = getEngineerReactorBonus(next);
    const risk = engSyn.overheatHalved ? 0.1 : 0.2;
    if (rng.chance(risk)) {
      const targetSys = rng.pick(['weapons', 'shields', 'engines'] as const);
      enc.playerSubsystems[targetSys] = Math.max(
        enc.playerSubsystems[targetSys],
        1,
      );
      enc.log.unshift(
        `OVERCLOCKED CORE SPIKE! Thermal trip disabled ${targetSys.toUpperCase()} for 1t!`,
      );
    }
  }

  // Antimatter Reactor < 15% Hull containment breach hazard in combat
  if (combatBd.antimatterDanger && rng.chance(0.25)) {
    next.resources.hull = Math.max(0, next.resources.hull - 3);
    tookDamage = true;
    enc.log.unshift(
      'ANTIMATTER CONTAINMENT BREACH! Hull < 15% caused core arc (-3 Hull)!',
    );
  }

  // Advance charge timers for all powered mounted hardpoints
  if (!enc.weaponCharges) enc.weaponCharges = {};
  for (const hp of next.hardpoints) {
    if (!hp.weapon) continue;
    const st = getEffectiveWeaponStats(hp.weapon);
    if (hp.powered) {
      enc.weaponCharges[hp.id] = Math.min(
        st.chargeTurns,
        (enc.weaponCharges[hp.id] ?? 0) + 1,
      );
    } else {
      enc.weaponCharges[hp.id] = 0;
    }
  }

  // Tick player ability cooldowns (persist cleanly across kills in multi-ship combat)
  for (const k of Object.keys(enc.abilityCooldowns)) {
    if (enc.abilityCooldowns[k] > 0) {
      enc.abilityCooldowns[k] -= 1;
    }
  }

  // Lancer Rail Cannon auto-recharges after 1 non-firing turn
  if (
    next.shipId === 'lancer' &&
    !enc.railgunCharged &&
    !enc.firedWeaponsThisTurn &&
    !enc.overchargeUsedThisTurn
  ) {
    enc.railgunCharged = true;
    enc.log.unshift('Rail Cannon magnetic coils CHARGED and ready to fire.');
  }

  // Tick Broadside & Cloak durations
  if (enc.broadsideTurns > 0 && !enc.broadsideActivatedThisTurn) {
    enc.broadsideTurns = Math.max(0, enc.broadsideTurns - 1);
  }
  if (enc.ambushFlatFootedTurn) {
    enc.ambushFlatFootedTurn = false;
  }

  const prevCloakTurns = enc.cloakTurns;
  if (enc.cloakTurns > 0 && !enc.cloakActivatedThisTurn) {
    enc.cloakTurns = Math.max(0, enc.cloakTurns - 1);
  }
  // If Nightshade's Cloak expires naturally, arm Decloak Strike (+50%) for the immediate next turn!
  if (next.shipId === 'nightshade') {
    if (prevCloakTurns === 1 && enc.cloakTurns === 0) {
      enc.decloakStrikeReady = true;
      enc.log.unshift(
        'DECLOAKED! Decloak Strike (+50% Torpedo/Void Bomb dmg) READY for this turn!',
      );
    } else if (prevCloakTurns === 0 && enc.decloakStrikeReady) {
      enc.decloakStrikeReady = false;
    }
  }
  if ((enc.stanceCooldown ?? 0) > 0 && !enc.stanceSwitchedThisTurn) {
    enc.stanceCooldown = Math.max(0, (enc.stanceCooldown ?? 0) - 1);
  }
  if ((enc.fortressTurns ?? 0) > 0 && !enc.fortressActivatedThisTurn) {
    enc.fortressTurns = Math.max(0, (enc.fortressTurns ?? 0) - 1);
  }
  if (enc.playerShieldPenaltyTurns > 0 && !enc.overchargeUsedThisTurn) {
    enc.playerShieldPenaltyTurns = Math.max(
      0,
      enc.playerShieldPenaltyTurns - 1,
    );
  }
  enc.cloakActivatedThisTurn = false;
  enc.fortressActivatedThisTurn = false;
  enc.stanceSwitchedThisTurn = false;
  enc.broadsideActivatedThisTurn = false;
  enc.overchargeUsedThisTurn = false;
  enc.firedWeaponsThisTurn = false;

  // Passive shield trickle recharge every 2 turns if not cloaked & shields online
  const effMaxSh = getEffectivePlayerMaxShields(enc, next);
  if (
    enc.turn % 2 === 1 &&
    enc.cloakTurns === 0 &&
    enc.playerSubsystems.shields === 0 &&
    enc.playerShields < effMaxSh
  ) {
    enc.playerShields += 1;
  }

  // Tick player subsystem disables
  for (const s of ['weapons', 'shields', 'engines'] as const) {
    if (enc.playerSubsystems[s] > 0) enc.playerSubsystems[s] -= 1;
  }

  // Tick debuffs, Burn / Hull Breach DoT & roll next telegraphed intent for surviving active enemies
  const isMultiEncounter = enc.enemies.length > 1;
  for (const enemy of enc.enemies) {
    if (!isEnemyActive(enemy)) continue;
    if ((enemy.burnTurns ?? 0) > 0) {
      enemy.hull = Math.max(0, enemy.hull - 2);
      enemy.burnTurns = Math.max(0, (enemy.burnTurns ?? 0) - 1);
      enc.log.unshift(`${enemy.name} burns for 2 fire damage!`);
      if (enemy.hull <= 0) {
        neutralizeDotEnemy(enemy);
        continue;
      }
    }
    if ((enemy.breachTurns ?? 0) > 0) {
      enemy.hull = Math.max(0, enemy.hull - 2);
      enemy.breachTurns = Math.max(0, (enemy.breachTurns ?? 0) - 1);
      enc.log.unshift(`${enemy.name} bleeds 2 hull from Hull Breach!`);
      if (enemy.hull <= 0) {
        neutralizeDotEnemy(enemy);
        continue;
      }
    }
    for (const s of ['weapons', 'shields', 'engines'] as const) {
      if (enemy.subsystems[s] > 0) enemy.subsystems[s] -= 1;
    }
    if (enemy.systemHealth) {
      for (const sysId of INTERNAL_SYSTEM_ORDER) {
        const st = enemy.systemHealth[sysId];
        if (!st) continue;
        if (st.disabledTurns > 0) st.disabledTurns -= 1;
        if (st.ionTurns > 0) st.ionTurns -= 1;
      }
      syncEnemySystemState(enemy);
    }
    if (enemy.jammedTurns > 0) enemy.jammedTurns -= 1;
    if ((enemy.scrambledTurns ?? 0) > 0) {
      enemy.scrambledTurns = Math.max(0, (enemy.scrambledTurns ?? 0) - 1);
    }
    if ((enemy.gravitonTurns ?? 0) > 0) {
      enemy.gravitonTurns = Math.max(0, (enemy.gravitonTurns ?? 0) - 1);
    }
    if (enemy.hackEffect) {
      enemy.hackEffect.turns -= 1;
      if (enemy.hackEffect.turns <= 0) enemy.hackEffect = null;
    }
    const hasPlayerDronesActive = (enc.activeDrones ?? []).some(
      (d) => d.status !== 'destroyed',
    );
    enemy.intent = pickEnemyIntent(
      enemy.archetype,
      enemy.attack,
      enemy.shields,
      enemy.maxShields,
      enc.turn,
      `${next.seed}:${next.turn}:${enemy.id}`,
      isMultiEncounter,
      enemy.weapons,
      enemy.scrambledTurns ?? 0,
      {
        templateId: enemy.templateId,
        name: enemy.name,
        combatArchetypeLabel: enemy.combatArchetypeLabel,
        hasActivePlayerDrones: hasPlayerDronesActive,
      },
    );
  }
  enc.incomingThreats = buildIncomingThreatsFromEnemies(enc.enemies, enc.turn);

  // Re-check victory if Burn/Breach finished off the final hostile!
  if (getActiveEnemies(enc).length === 0) {
    applyVictoryRewards(
      next,
      enc,
      'victory',
      'All hostile contacts succumbed to hull breaches and fires! Salvage arms reel in the spoils.',
    );
    return {
      next,
      changed: true,
      hitEnemy: true,
      tookDamage,
      enemyDestroyed: true,
      defeatReason: null,
      wonCombatVictory: true,
      phaseAfter: 'resolution',
      proceedToNextPhase: false,
    };
  }

  ensureValidSelectedEnemyIndex(enc);
  enc.log = enc.log.slice(0, 14);

  const defeatReason = evaluateDefeatCondition(next);
  if (defeatReason) {
    next.stats.defeatReason = defeatReason;
    finalizeExpeditionScore(next);
    enc.resolved = {
      outcome: 'defeat',
      summary: `Critical hull breach—${ship.name} lost structural integrity.`,
      chips: ['Vessel Lost'],
    };
  }

  return {
    next,
    changed: true,
    hitEnemy: false,
    tookDamage,
    enemyDestroyed,
    defeatReason,
    phaseAfter: 'resolution',
    proceedToNextPhase: !defeatReason,
  };
}

/**
 * Synchronous full-turn / planning dispatcher used for instant mode (`reduceAnimations`)
 * and backward-compatible callers. Planning actions return immediately with ZERO turn advance!
 */
export function resolveEncounterAction(
  prev: ExpeditionState,
  action: EncounterAction,
  assistOn: boolean,
  reduceAnimations = false,
): {
  next: ExpeditionState;
  hitEnemy: boolean;
  tookDamage: boolean;
  enemyDestroyed: boolean;
  defeatReason: string | null;
  escapedUnderCloak?: boolean;
  wonCombatVictory?: boolean;
  droneLaunched?: boolean;
} {
  if (isCombatPlanningAction(action)) {
    const p = resolveCombatPlanningAction(prev, action, reduceAnimations);
    return {
      next: p.next,
      hitEnemy: false,
      tookDamage: false,
      enemyDestroyed: false,
      defeatReason: null,
      droneLaunched: p.droneLaunched,
    };
  }
  const f = resolveCombatFiringPhase(prev, action, assistOn);
  if (!f.changed || !f.proceedToNextPhase) {
    return {
      next: f.next,
      hitEnemy: f.hitEnemy,
      tookDamage: f.tookDamage,
      enemyDestroyed: f.enemyDestroyed,
      defeatReason: f.defeatReason,
      escapedUnderCloak: f.escapedUnderCloak,
      wonCombatVictory: f.wonCombatVictory,
    };
  }
  const e = resolveCombatEnemyResponsePhase(f.next, assistOn);
  if (!e.proceedToNextPhase) {
    return {
      next: e.next,
      hitEnemy: f.hitEnemy,
      tookDamage: f.tookDamage || e.tookDamage,
      enemyDestroyed: f.enemyDestroyed,
      defeatReason: e.defeatReason,
    };
  }
  const r = resolveCombatResolutionPhase(e.next, assistOn);
  if (r.next.activeEncounter && !r.next.activeEncounter.resolved) {
    r.next.activeEncounter.turnPhase = 'planning';
  }
  return {
    next: r.next,
    hitEnemy: f.hitEnemy || r.hitEnemy,
    tookDamage: f.tookDamage || e.tookDamage || r.tookDamage,
    enemyDestroyed: f.enemyDestroyed || r.enemyDestroyed,
    defeatReason: r.defeatReason,
    wonCombatVictory: r.wonCombatVictory,
  };
}

export function advanceToNextSector(prev: ExpeditionState): ExpeditionState {
  const next: ExpeditionState = cloneState(prev);
  const nextSector = next.sector + 1;
  next.sector = nextSector;
  next.sectorStartTurn = next.turn;
  next.sectorBriefingOpen = false;
  next.horizonGateModalOpen = false;
  next.veteranCrewPickerOpen = false;
  next.activeEvent = null;
  next.activeEncounter = null;
  next.activeShipyardChain = null;
  next.shipyardRefitOpen = false;
  next.activeRelicSiteNodeId = null;
  next.activeHack = null;
  next.pendingRelicOutcome = null;
  next.tesseraEmergencyJumpUsed = false;
  next.tesseraNetworkPulseUsed = false;
  next.tesseraTransitCloakActive = false;
  next.stationMarkets = {};
  clearStationVisit(next);

  const scaling = getSectorDifficultyScaling(nextSector, next.voyageDifficulty);
  const supplyGain = Math.max(2, Math.round(3 * scaling.supplyScarcityMult));

  next.resources.fuel = Math.min(
    next.resources.maxFuel,
    next.resources.fuel + 4,
  );
  next.resources.supplies = Math.min(
    next.resources.maxSupplies,
    next.resources.supplies + supplyGain,
  );
  next.resources.probes += 1;
  if (next.shipId === 'vanguard' || next.shipId === 'shardwing') {
    next.resources.missiles = Math.min(
      next.resources.maxMissiles,
      next.resources.missiles + (next.shipId === 'shardwing' ? 4 : 2),
    );
  }
  if (next.shipId === 'nightshade') {
    next.resources.torpedoes = Math.min(
      next.resources.maxTorpedoes,
      next.resources.torpedoes + 2,
    );
  }
  if (next.shipId === 'bulwark') {
    next.resources.cannonAmmo = Math.min(
      next.resources.maxCannonAmmo,
      next.resources.cannonAmmo + 10,
    );
  }
  if (next.shipId === 'halcyon') {
    next.resources.droneParts = Math.min(
      next.resources.maxDroneParts,
      next.resources.droneParts + 3,
    );
  }

  const ship = getShipBlueprint(next.shipId, next.modularDesign);
  applyCrewStressAndQuirks(
    next.crew,
    -10,
    next.systems.quarters,
    next.seed,
    next.turn,
    next.logs,
    'general',
    next.voyageDifficulty,
  );

  next.map = generateSectorMap(
    next.seed,
    nextSector,
    getEffectiveSensorLevel(next),
    ship.modifiers.sensorRangeBonus > 0,
    next.voyageDifficulty,
  );
  next.currentNodeId = next.map.startNodeId;
  const firstEdge = next.map.edges.find(
    (e) => e.from === next.map.startNodeId || e.to === next.map.startNodeId,
  );
  next.selectedEdgeId = firstEdge?.id ?? null;
  next.selectedNodeId = firstEdge
    ? firstEdge.from === next.map.startNodeId
      ? firstEdge.to
      : firstEdge.from
    : null;

  const oraclePureBonus =
    next.shipId === 'tessera' &&
    next.modularDesign &&
    computeModularDesignStats(next.modularDesign).pureLineage === 'oracle'
      ? 2
      : 0;

  // Reset sector-scoped Exit Signal state while preserving permanent Lab Research unlocks & audio prefs
  const prevSignal = next.exitSignal;
  next.exitSignal = {
    ...createInitialExitSignalState(
      next.shipId,
      prevSignal.unlockedResearch,
      prevSignal.researchData + oraclePureBonus,
      prevSignal.pingMuted,
    ),
    signalHistoryOverlayOn: prevSignal.signalHistoryOverlayOn,
  };
  evaluateGravimetricReading(next, next.currentNodeId, 'arrival', true);
  scanForNearbyRelicSites(next, next.currentNodeId, false);
  captureSectorSnapshot(next, 'start');

  next.stats.systemsExplored += 1;
  next.stats.wormholesMapped += next.map.edges.filter((e) => e.surveyed).length;
  next.logs.unshift(
    makeLog(
      next.turn,
      scaling.isMilestoneSector ? 'amber' : 'cyan',
      `Entered ${next.map.sectorName}. Reserve surge: +4 Fuel, +${supplyGain} Supplies, +1 Probe.${
        scaling.isMilestoneSector
          ? ' ★ MILESTONE SECTOR: Special Convergence landmark detected!'
          : ''
      }`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return next;
}

export function applyVeteranSkillAndAdvance(
  prev: ExpeditionState,
  crewId: string,
  skill: SkillKey,
): ExpeditionState {
  const next = cloneState(prev);
  const target = next.crew.find((c) => c.id === crewId && c.alive);
  if (target && target.skills[skill] < 5) {
    target.skills[skill] += 1;
    target.wage = computeCrewWage(target.skills, target.personalityTraits ?? []);
    target.careerXp = (target.careerXp ?? 0) + 40;
    appendCrewLog(
      next,
      'PROMOTED',
      target.name,
      `Horizon Gate Veteran Promotion: ${SKILL_LABELS[skill]} raised to Lv.${target.skills[skill]}!`,
    );
    appendTimeline(
      next,
      'crew',
      `Veteran Promotion: ${target.name} (+1 ${SKILL_LABELS[skill]})`,
      `${target.name} earned Horizon Gate veteran mastery, raising ${SKILL_LABELS[skill]} to Lv.${target.skills[skill]}.`,
    );
  }
  return advanceToNextSector(next);
}

export function purchaseShipUpgrade(
  prev: ExpeditionState,
  upgradeKey: UpgradeKey,
): {next: ExpeditionState; purchased: boolean; newlyLocatedExit: boolean} {
  const def = UPGRADE_DEFS.find((u) => u.key === upgradeKey);
  if (!def) return {next: prev, purchased: false, newlyLocatedExit: false};

  const currentLvl = prev.systems[upgradeKey];
  if (currentLvl >= def.maxLevel) {
    return {next: prev, purchased: false, newlyLocatedExit: false};
  }

  const cost = def.baseCost + (currentLvl - 1) * def.costStep;
  if (prev.resources.scrap < cost) {
    return {next: prev, purchased: false, newlyLocatedExit: false};
  }

  const next: ExpeditionState = cloneState(prev);
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.systems[upgradeKey] = currentLvl + 1;
  next.score += 120;
  if (!Array.isArray(next.upgradeHistory)) next.upgradeHistory = [];
  next.upgradeHistory.push({
    sector: next.sector,
    turn: next.turn,
    name: def.name,
    level: currentLvl + 1,
    cost,
  });
  appendTimeline(
    next,
    'upgrade',
    `Upgraded ${def.name} Lv.${currentLvl + 1} (-${cost}S)`,
    `Installed ${def.name} Lv.${currentLvl + 1} for ${cost} Scrap.`,
  );

  let newlyLocatedExit = false;
  let extraLog = '';
  if (upgradeKey === 'sensors') {
    revealAroundNode(next, next.currentNodeId, 420 + currentLvl * 90, true);
    const tier = SENSOR_TIER_INFO[next.systems.sensors];
    const grav = evaluateGravimetricReading(
      next,
      next.currentNodeId,
      'upgrade',
      true,
    );
    newlyLocatedExit = grav.newlyLocatedExit;
    if (tier) {
      extraLog = ` Online: ${tier.name} (Range ${tier.maxRangeJumps}j).`;
    }
  } else if (upgradeKey === 'shields') {
    next.resources.maxHull += 4;
    next.resources.hull = Math.min(
      next.resources.maxHull,
      next.resources.hull + 4,
    );
  } else if (upgradeKey === 'quarters') {
    next.resources.maxSupplies = getMaxSupplies(next);
    applyCrewStressAndQuirks(
      next.crew,
      -12,
      next.systems.quarters,
      next.seed,
      next.turn,
      next.logs,
      'general',
      next.voyageDifficulty,
    );
    extraLog = ` Supply Tank expanded to ${next.resources.maxSupplies}.`;
  }

  // Auto-allocate free reserve power to newly upgraded powered system if available
  const powerKey: PowerSystemKey | null =
    upgradeKey === 'sensors'
      ? 'sensors'
      : upgradeKey === 'propulsion'
        ? 'engines'
        : upgradeKey === 'shields'
          ? 'shields'
          : upgradeKey === 'lab'
            ? 'lab'
            : null;
  if (powerKey && getReactorBreakdown(next).availablePower >= 1) {
    next.powerAllocation[powerKey] = (next.powerAllocation[powerKey] ?? 0) + 1;
  }
  reconcilePowerAllocation(next);

  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Upgraded ${def.name} to Lv.${currentLvl + 1} (-${cost} Scrap).${extraLog}`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, purchased: true, newlyLocatedExit};
}

/**
 * Logs a triangulation reading at the current system (-1 Supply).
 * 3+ distinct systems project a shrinking triangulation zone rewarding wide geometric spread.
 * Non-Wraith vessels risk alerting hostile patrols (~18-30%); Wraith stealth sensors are 100% silent.
 */
export function logTriangulationReading(
  prev: ExpeditionState,
  defaultTargetingMode: 'focus' | 'auto' = 'focus',
): {
  next: ExpeditionState;
  logged: boolean;
  triggeredPatrol: boolean;
  newlyLocatedExit: boolean;
} {
  if (prev.resources.supplies < 1) {
    return {
      next: prev,
      logged: false,
      triggeredPatrol: false,
      newlyLocatedExit: false,
    };
  }
  const alreadyLogged = prev.exitSignal.triangulationReadings.some(
    (r) => r.nodeId === prev.currentNodeId,
  );
  if (alreadyLogged) {
    return {
      next: prev,
      logged: false,
      triggeredPatrol: false,
      newlyLocatedExit: false,
    };
  }

  const next: ExpeditionState = cloneState(prev);
  const currentNode = next.map.nodes.find((n) => n.id === next.currentNodeId);
  if (!currentNode) {
    return {
      next: prev,
      logged: false,
      triggeredPatrol: false,
      newlyLocatedExit: false,
    };
  }

  next.resources.supplies -= 1;
  const reading =
    next.exitSignal.currentReading ??
    evaluateGravimetricReading(next, next.currentNodeId, 'arrival', true)
      .reading;

  next.exitSignal.triangulationReadings.push({
    nodeId: currentNode.id,
    x: currentNode.x,
    y: currentNode.y,
    bars: reading.bars,
    estimatedJumps: reading.trueJumps,
    reliable: !reading.uncertain && !reading.fooledByGhostEcho,
    turn: next.turn,
  });

  // Grant Lab Research Data
  const labOfficer = next.crew.find((c) => c.alive && c.station === 'lab');
  const dataEarned = 1 + (next.systems.lab >= 2 || labOfficer ? 1 : 0);
  next.exitSignal.researchData += dataEarned;
  next.score += 45;

  const zone = computeTriangulationZone(next);
  let newlyLocatedExit = false;

  if (zone) {
    next.logs.unshift(
      makeLog(
        next.turn,
        'cyan',
        `Triangulation logged (${next.exitSignal.triangulationReadings.length} pts — spread: ${zone.spreadLabel}, +${dataEarned} Lab Data). Exit region narrowed to ${zone.candidateNodeIds.length} candidate${zone.candidateNodeIds.length === 1 ? '' : 's'}!`,
      ),
    );
    // If tightly narrowed down to 1-2 candidates including exit, reveal exit!
    if (
      zone.tightLock &&
      zone.candidateNodeIds.length <= 2 &&
      zone.candidateNodeIds.includes(next.map.exitNodeId)
    ) {
      const exitNode = next.map.nodes.find(
        (n) => n.id === next.map.exitNodeId,
      );
      if (exitNode && exitNode.visibility !== 'visited') {
        exitNode.visibility = 'scanned';
      }
      if (!next.exitSignal.exitLocated) {
        next.exitSignal.exitLocated = true;
        next.exitSignal.exitLocatedBannerTurn = next.turn;
        newlyLocatedExit = true;
        next.logs.unshift(
          makeLog(
            next.turn,
            'emerald',
            'TRIANGULATION LOCK! Exit Wormhole pinpointed on the star chart!',
          ),
        );
      }
    }
  } else {
    const remaining = Math.max(
      0,
      3 - next.exitSignal.triangulationReadings.length,
    );
    next.logs.unshift(
      makeLog(
        next.turn,
        'cyan',
        `Logged gravimetric reading at ${currentNode.name} (${next.exitSignal.triangulationReadings.length}/3 — ${remaining} more for triangulation zone, +${dataEarned} Lab Data).`,
      ),
    );
  }

  const isSilentSensors =
    next.shipId === 'wraith' ||
    next.shipId === 'nightshade' ||
    (next.shipId === 'tessera' &&
      next.modularDesign?.electronics === 'tempest');

  // Hostile patrol ping chance for non-stealth ships in non-safe systems
  let triggeredPatrol = false;
  if (
    !isSilentSensors &&
    !currentNode.isStart &&
    currentNode.type !== 'station' &&
    currentNode.type !== 'shipyard' &&
    !next.activeEvent &&
    !next.activeEncounter &&
    !next.sectorBriefingOpen
  ) {
    const pingChance =
      next.sector === 1 ? 0.18 : next.sector === 2 ? 0.24 : 0.3;
    const rng = createRng(
      `${next.seed}:triping:s${next.sector}:t${next.turn}:${currentNode.id}`,
    );
    if (rng.chance(pingChance)) {
      triggeredPatrol = true;
      const arch: ContactArchetype = rng.chance(0.55) ? 'corsair' : 'drone';
      let patrolSpecs: EncounterEnemySpec[] | undefined;
      let patrolTitle: string | undefined;
      if (next.sector >= 2 && rng.chance(0.55)) {
        if (arch === 'corsair') {
          patrolSpecs = [{archetype: 'corsair'}, {archetype: 'corsair'}];
          patrolTitle = 'Rift Corsair Interceptor Pair';
        } else {
          patrolSpecs = [
            {archetype: 'drone', name: 'Archon Hunter Drone'},
            {archetype: 'drone', name: 'Archon Scout Drone'},
          ];
          patrolTitle = 'Archon Hunter-Scout Patrol';
        }
      }
      next.activeEncounter = initializeEncounterCombatState(
        next,
        createEncounter(
          arch,
          next.sector,
          next.shipId,
          next.systems,
          next.seed,
          next.turn + 7,
          patrolSpecs,
          patrolTitle,
          next.modularDesign,
          next.customShipName,
          next.voyageDifficulty,
        ),
        {defaultTargetingMode},
      );
      next.logs.unshift(
        makeLog(
          next.turn,
          'crimson',
          `ACTIVE PING DETECTED! ${next.activeEncounter.name} (${next.activeEncounter.enemies.length} contact${next.activeEncounter.enemies.length > 1 ? 's' : ''}) homed in on your triangulation broadcast!`,
        ),
      );
    }
  } else if (isSilentSensors) {
    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        'Passive stealth sensors completed reading with 0% patrol signature.',
      ),
    );
  }

  next.logs = next.logs.slice(0, 40);
  return {next, logged: true, triggeredPatrol, newlyLocatedExit};
}

/**
 * Unlocks a permanent expedition Lab Research project using Research Data or Scrap.
 */
export function unlockResearchProject(
  prev: ExpeditionState,
  projectId: ResearchId,
  payWith: 'data' | 'scrap',
): {next: ExpeditionState; unlocked: boolean; newlyLocatedExit: boolean} {
  if (prev.exitSignal.unlockedResearch.includes(projectId)) {
    return {next: prev, unlocked: false, newlyLocatedExit: false};
  }
  const def = RESEARCH_PROJECTS.find((p) => p.id === projectId);
  if (!def) return {next: prev, unlocked: false, newlyLocatedExit: false};

  if (payWith === 'data' && prev.exitSignal.researchData < def.dataCost) {
    return {next: prev, unlocked: false, newlyLocatedExit: false};
  }
  if (payWith === 'scrap' && prev.resources.scrap < def.scrapCost) {
    return {next: prev, unlocked: false, newlyLocatedExit: false};
  }

  const next: ExpeditionState = cloneState(prev);
  if (payWith === 'data') {
    next.exitSignal.researchData -= def.dataCost;
  } else {
    next.resources.scrap -= def.scrapCost;
  }
  next.exitSignal.unlockedResearch.push(projectId);
  next.score += 150;

  const grav = evaluateGravimetricReading(
    next,
    next.currentNodeId,
    'upgrade',
    true,
  );
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Lab Research Complete: ${def.name} (${def.summary})`,
    ),
  );
  next.logs = next.logs.slice(0, 40);

  return {
    next,
    unlocked: true,
    newlyLocatedExit: grav.newlyLocatedExit,
  };
}

export function toggleSignalHistoryOverlay(
  prev: ExpeditionState,
): ExpeditionState {
  const next: ExpeditionState = cloneState(prev);
  next.exitSignal.signalHistoryOverlayOn =
    !next.exitSignal.signalHistoryOverlayOn;
  return next;
}

export function toggleSignalPingMute(prev: ExpeditionState): ExpeditionState {
  const next: ExpeditionState = cloneState(prev);
  next.exitSignal.pingMuted = !next.exitSignal.pingMuted;
  return next;
}

export type EmergencyAction =
  | 'siphon_fuel'
  | 'craft_probe'
  | 'field_repair'
  | 'craft_missiles'
  | 'craft_cannon_ammo'
  | 'craft_drone_parts';

export function performEmergencyAction(
  prev: ExpeditionState,
  action: EmergencyAction,
): {next: ExpeditionState; ok: boolean} {
  const next: ExpeditionState = cloneState(prev);
  if (action === 'siphon_fuel') {
    if (
      next.resources.scrap < 10 ||
      next.resources.fuel >= next.resources.maxFuel
    ) {
      return {next: prev, ok: false};
    }
    next.resources.scrap -= 10;
    next.resources.fuel = Math.min(
      next.resources.maxFuel,
      next.resources.fuel + 3,
    );
    next.logs.unshift(
      makeLog(next.turn, 'amber', 'Synthesized +3 Fuel from 10 Scrap reserve.'),
    );
    return {next, ok: true};
  }
  if (action === 'craft_probe') {
    if (next.resources.scrap < 8) return {next: prev, ok: false};
    next.resources.scrap -= 8;
    next.resources.probes += 1;
    next.logs.unshift(
      makeLog(next.turn, 'cyan', 'Fabricated +1 Telemetry Probe (-8 Scrap).'),
    );
    return {next, ok: true};
  }
  if (action === 'field_repair') {
    if (
      next.resources.scrap < 12 ||
      next.resources.hull >= next.resources.maxHull
    ) {
      return {next: prev, ok: false};
    }
    next.resources.scrap -= 12;
    next.resources.hull = Math.min(
      next.resources.maxHull,
      next.resources.hull + 8,
    );
    next.logs.unshift(
      makeLog(next.turn, 'emerald', 'Field hull weld restored +8 Hull (-12 Scrap).'),
    );
    return {next, ok: true};
  }
  if (action === 'craft_missiles') {
    if (
      next.resources.scrap < 8 ||
      next.resources.maxMissiles <= 0 ||
      next.resources.missiles >= next.resources.maxMissiles
    ) {
      return {next: prev, ok: false};
    }
    next.resources.scrap -= 8;
    next.resources.missiles = Math.min(
      next.resources.maxMissiles,
      next.resources.missiles + 3,
    );
    next.logs.unshift(
      makeLog(next.turn, 'amber', 'Assembled +3 Warhead Missiles (-8 Scrap).'),
    );
    return {next, ok: true};
  }
  if (action === 'craft_cannon_ammo') {
    if (
      next.resources.scrap < 6 ||
      next.resources.maxCannonAmmo <= 0 ||
      next.resources.cannonAmmo >= next.resources.maxCannonAmmo
    ) {
      return {next: prev, ok: false};
    }
    next.resources.scrap -= 6;
    next.resources.cannonAmmo = Math.min(
      next.resources.maxCannonAmmo,
      next.resources.cannonAmmo + 15,
    );
    next.logs.unshift(
      makeLog(next.turn, 'amber', 'Milled +15 Autocannon Rounds (-6 Scrap).'),
    );
    return {next, ok: true};
  }
  if (action === 'craft_drone_parts') {
    if (
      next.resources.scrap < 10 ||
      next.resources.droneParts >= next.resources.maxDroneParts
    ) {
      return {next: prev, ok: false};
    }
    next.resources.scrap -= 10;
    next.resources.droneParts = Math.min(
      next.resources.maxDroneParts,
      next.resources.droneParts + 2,
    );
    next.logs.unshift(
      makeLog(next.turn, 'cyan', 'Fabricated +2 Drone Parts (-10 Scrap).'),
    );
    return {next, ok: true};
  }
  return {next: prev, ok: false};
}

export function assignCrewStation(
  prev: ExpeditionState,
  crewId: string,
  station: StationKey,
): ExpeditionState {
  const next: ExpeditionState = cloneState(prev);
  const member = next.crew.find((c) => c.id === crewId && c.alive);
  if (!member) return prev;
  const touchedSensors =
    member.station === 'sensors' || station === 'sensors';
  const touchedEngines =
    member.station === 'propulsion' || station === 'propulsion';
  member.station = station;
  if (touchedEngines) {
    reconcilePowerAllocation(next);
  }
  if (touchedSensors) {
    evaluateGravimetricReading(next, next.currentNodeId, 'upgrade', true);
  }
  return next;
}

export function toggleNodeTag(
  prev: ExpeditionState,
  nodeId: string,
  tag: string,
): ExpeditionState {
  const next: ExpeditionState = cloneState(prev);
  const node = next.map.nodes.find((n) => n.id === nodeId);
  if (!node) return prev;
  if (node.tags.includes(tag)) {
    node.tags = node.tags.filter((t) => t !== tag);
  } else {
    node.tags = [tag, ...node.tags].slice(0, 3);
  }
  return next;
}

export function updateNodeNote(
  prev: ExpeditionState,
  nodeId: string,
  note: string,
): ExpeditionState {
  const next: ExpeditionState = cloneState(prev);
  const node = next.map.nodes.find((n) => n.id === nodeId);
  if (!node) return prev;
  node.note = note.slice(0, 120);
  return next;
}

export function renameExpeditionShip(
  prev: ExpeditionState,
  rawName: string,
): {next: ExpeditionState; vesselName: string} {
  const ship = getShipBlueprint(prev.shipId, prev.modularDesign);
  const vesselName = sanitizeShipName(rawName, ship.shipName);
  const prevName = getVesselDisplayName(
    prev.shipId,
    prev.customShipName,
    prev.modularDesign,
  );
  if (vesselName === prevName && prev.customShipName === vesselName) {
    return {next: prev, vesselName};
  }
  const next: ExpeditionState = cloneState(prev);
  next.customShipName = vesselName;
  if (next.shipId === 'tessera' && next.modularDesign) {
    next.modularDesign.name = vesselName;
  }
  next.logs.unshift(
    makeLog(
      next.turn,
      'cyan',
      `Vessel registry updated: "${prevName}" renamed to "${vesselName}".`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, vesselName};
}

export function renameExpeditionCaptain(
  prev: ExpeditionState,
  rawName: string,
): {next: ExpeditionState; captainName: string} {
  const captainName = sanitizeCaptainName(rawName, DEFAULT_CAPTAIN_NAME);
  const next: ExpeditionState = cloneState(prev);
  const prevCapName =
    next.captainName?.trim() ||
    next.crew.find((c) => c.isCaptain)?.name ||
    next.crew[0]?.name ||
    DEFAULT_CAPTAIN_NAME;
  next.captainName = captainName;

  const capMember =
    next.crew.find((c) => c.isCaptain) ?? next.crew[0] ?? null;
  if (capMember) {
    capMember.isCaptain = true;
    capMember.name = captainName;
    if (next.crewStartSnapshots?.[capMember.id]) {
      next.crewStartSnapshots[capMember.id].name = captainName;
    }
  }
  const fallenCap = next.fallenCrew?.find((f) => f.isCaptain);
  if (fallenCap) {
    fallenCap.name = captainName;
  }
  if (captainName !== prevCapName) {
    next.logs.unshift(
      makeLog(
        next.turn,
        'cyan',
        `Command roster updated: Captain "${prevCapName}" renamed to "${captainName}".`,
      ),
    );
    next.logs = next.logs.slice(0, 40);
  }
  return {next, captainName};
}

export function evaluateDefeatCondition(state: ExpeditionState): string | null {
  const vesselName = getVesselDisplayName(
    state.shipId,
    state.customShipName,
    state.modularDesign,
  );
  if (state.resources.hull <= 0) {
    return `${vesselName} hull integrity reached 0%.`;
  }
  if (state.crew.every((c) => !c.alive)) {
    return `All crew members aboard ${vesselName} have perished.`;
  }
  if (
    state.activeEvent ||
    state.activeEncounter ||
    state.activeShipyardChain ||
    state.sectorBriefingOpen ||
    state.horizonGateModalOpen ||
    state.veteranCrewPickerOpen ||
    state.pendingRecruit ||
    state.stationServicesOpen ||
    state.activeRelicSiteNodeId ||
    state.activeHack ||
    state.pendingRelicOutcome
  ) {
    return null;
  }
  const currentNode = state.map.nodes.find(
    (n) => n.id === state.currentNodeId,
  );
  if (currentNode && !currentNode.eventResolved) {
    return null;
  }

  const outboundEdges = state.map.edges.filter(
    (e) => canTraverseEdge(e, state.currentNodeId).allowed,
  );
  if (outboundEdges.length === 0) {
    return 'All local wormholes collapsed—vessel stranded in deep void.';
  }

  const minFuelNeeded = Math.min(
    ...outboundEdges.map((e) =>
      getEffectiveFuelCost(e.fuelCost, state, e, false),
    ),
  );
  const canSynthesizeFuel = state.resources.scrap >= 10;

  if (state.resources.fuel < minFuelNeeded && !canSynthesizeFuel) {
    return 'Fuel depleted with no remaining scrap to synthesize reserves—vessel stranded.';
  }

  return null;
}
