import {computeCrewWage, pickPersonalityTraits} from '../src/data/crew';
import {
  computeModularDesignStats,
  getRefitScrapCost,
  MODULAR_BLUEPRINTS,
  MODULAR_LINEAGES,
  ModularCategory,
  ModularLineage,
  SHIPYARD_HAZARDS,
} from '../src/data/modularShip';
import {
  CrewStartSnapshot,
  generateCrewEpitaph,
  TimelineCategory,
} from '../src/data/recapData';
import {
  DEFAULT_CAPTAIN_NAME,
  sanitizeCaptainName,
  sanitizeShipName,
} from '../src/data/chapterZero';
import {createInitialHackingHardware} from '../src/data/hacking';
import {createInitialReactorState} from '../src/data/reactors';
import {getShipBlueprint, migrateShipId} from '../src/data/ships';
import {pickStationType} from '../src/data/stations';
import {
  createInitialHardpoints,
  createWeaponInstance,
  getBaseHardpointLayout,
  getDroneLaunchChargeTurns,
} from '../src/data/weapons';
import {initializeStationVisit} from './crewSystem';
import {
  createInitialDroneSystems,
  createInitialPowerAllocation,
  reconcilePowerAllocation,
} from './reactorAndWeapons';
import {ensureStationMarketState, getMaxSupplies} from './stationMarket';
import {calculateSkillCheck, createEncounter, SKILL_LABELS} from './data';
import {
  applyExitHintEffect,
  createInitialExitSignalState,
  evaluateGravimetricReading,
} from './exitSignal';
import {resolveEnemyTemplateId} from '../src/data/encounters';
import {
  buildIncomingThreatsFromEnemies,
  createEnemySystemHealth,
} from '../src/data/targeting';
import {createRng, hashSeedString} from './prng';
import {
  ActiveEncounter,
  CombatEnemy,
  CombatSubsystem,
  ContactArchetype,
  CrewMember,
  EnemyIntent,
  EnemyTypeTag,
  ExpeditionState,
  HackMode,
  LogEntry,
  SkillKey,
  StarNode,
} from './types';

function cloneState<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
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

export function nextStatefulRng(state: ExpeditionState, salt: string) {
  const cur =
    typeof state.rngState === 'number' && Number.isFinite(state.rngState)
      ? state.rngState
      : hashSeedString(state.seed);
  const mixed = (cur ^ hashSeedString(salt)) | 0;
  const rng = createRng(state.seed, mixed);
  // Advance stored cursor deterministically
  state.rngState = rng.getState();
  return rng;
}

export function appendTimeline(
  state: ExpeditionState,
  category: TimelineCategory,
  summary: string,
  eventText: string,
  choiceMade?: string,
): void {
  if (!Array.isArray(state.runTimeline)) state.runTimeline = [];
  state.runTimeline.push({
    id: `tl_${state.sector}_${state.turn}_${state.runTimeline.length}`,
    sector: state.sector,
    turn: state.turn,
    category,
    summary,
    eventText,
    choiceMade,
  });
  if (state.runTimeline.length > 160) {
    state.runTimeline = state.runTimeline.slice(-160);
  }
}

export function captureSectorSnapshot(
  state: ExpeditionState,
  phase: 'start' | 'end',
): void {
  if (!Array.isArray(state.sectorSnapshots)) state.sectorSnapshots = [];
  const livingCount = state.crew.filter((c) => c.alive).length;
  state.sectorSnapshots.push({
    sector: state.sector,
    phase,
    hull: state.resources.hull,
    maxHull: state.resources.maxHull,
    crewCount: livingCount,
    scrap: state.resources.scrap,
    fuel: state.resources.fuel,
  });
}

export function buildCrewStartSnapshots(
  crew: CrewMember[],
  sector: number,
  turn: number,
): Record<string, CrewStartSnapshot> {
  const out: Record<string, CrewStartSnapshot> = {};
  for (const c of crew) {
    out[c.id] = {
      id: c.id,
      name: c.name,
      isCaptain: Boolean(c.isCaptain),
      species: c.species,
      skills: {...c.skills},
      joinedSector: sector,
      joinedTurn: turn,
      hullBreachesSurvived: 0,
      signalsDecoded: 0,
      containersHacked: 0,
      combatsWon: 0,
      heroicSaves: 0,
    };
  }
  return out;
}

export function recordFallenCrew(
  state: ExpeditionState,
  member: CrewMember,
  causeOfDeath: string,
): void {
  if (!Array.isArray(state.fallenCrew)) state.fallenCrew = [];
  if (state.fallenCrew.some((f) => f.id === member.id)) return;
  state.fallenCrew.push({
    id: member.id,
    name: member.name,
    isCaptain: Boolean(member.isCaptain),
    species: member.species,
    background: member.background,
    sector: state.sector,
    turn: state.turn,
    causeOfDeath,
    epitaph: generateCrewEpitaph(member.name, state.sector),
    portraitSeed: member.portraitSeed,
  });
  appendTimeline(
    state,
    'crew',
    `${member.name} perished`,
    `${member.name} (${member.species}, ${member.background}) died in Sector ${state.sector}: ${causeOfDeath}`,
  );
}

export function revealSectorShipyard(state: ExpeditionState): {
  revealed: boolean;
  nodeName?: string;
} {
  const yard = state.map.nodes.find((n) => n.type === 'shipyard');
  if (!yard) return {revealed: false};
  if (yard.visibility === 'hidden' || yard.visibility === 'rumored') {
    yard.visibility = 'scanned';
  }
  return {revealed: true, nodeName: yard.name};
}

// ============================================================================
// OLD NAVY SHIPYARD MULTI-STEP EVENT CHAIN
// ============================================================================

export function startShipyardChain(
  state: ExpeditionState,
  node: StarNode,
): void {
  const rng = createRng(`${state.seed}:shipyard:s${state.sector}:${node.id}`);
  const hazard = rng.pick(SHIPYARD_HAZARDS);
  state.activeShipyardChain = {
    nodeId: node.id,
    nodeName: node.name,
    step: 1,
    hazardId: hazard.id,
    hazardCleared: false,
    vaultBonusPct: 0,
  };
}

export function resolveShipyardStep(
  prev: ExpeditionState,
  action: 'dock_breach' | 'leave_dock' | 'hazard_primary' | 'hazard_secondary' | 'hazard_ewar' | 'search_vault',
  assistOn: boolean,
): {
  next: ExpeditionState;
  tookDamage: boolean;
  blueprintReward: 'full' | 'fragment' | null;
  triggeredCombat: boolean;
} {
  const chain = prev.activeShipyardChain;
  if (!chain) {
    return {
      next: prev,
      tookDamage: false,
      blueprintReward: null,
      triggeredCombat: false,
    };
  }

  const next = cloneState(prev);
  const c = next.activeShipyardChain!;
  const node = next.map.nodes.find((n) => n.id === c.nodeId);
  const hazard =
    SHIPYARD_HAZARDS.find((h) => h.id === c.hazardId) ?? SHIPYARD_HAZARDS[0];
  const rng = createRng(
    `${next.seed}:sy_step:${next.sector}:${next.turn}:${c.step}:${action}`,
  );
  next.rngState = rng.getState();

  if (action === 'leave_dock') {
    next.activeShipyardChain = null;
    next.logs.unshift(
      makeLog(
        next.turn,
        'info',
        `Held standoff distance outside ${c.nodeName}. You can dock again anytime.`,
      ),
    );
    return {
      next,
      tookDamage: false,
      blueprintReward: null,
      triggeredCombat: false,
    };
  }

  // Step 1: Dock & Breach -> moves to Step 2 (Randomized Shipyard Hazard)
  if (c.step === 1 && action === 'dock_breach') {
    c.step = 2;
    c.lastStepNote = `Airlock clamps locked onto ${c.nodeName}. Emergency drydock beacons flared alive!`;
    return {
      next,
      tookDamage: false,
      blueprintReward: null,
      triggeredCombat: false,
    };
  }

  // Step 2: Overcome Randomized Hazard
  if (c.step === 2) {
    let tookDamage = false;
    let triggeredCombat = false;
    let succeeded = false;
    let crewName = 'Crew';

    const hasEwarAdvantage =
      hazard.specterBonus &&
      (next.shipId === 'specter' ||
        (next.shipId === 'tessera' &&
          (next.modularDesign?.electronics === 'oracle' ||
            next.modularDesign?.specialization === 'oracle')));

    if (action === 'hazard_ewar' && hasEwarAdvantage) {
      succeeded = true;
      c.hazardCleared = true;
      c.vaultBonusPct = 22;
      c.lastStepNote =
        'EWAR Override cleanly silenced the Old Navy automated security grid! Archive vault wide open (+22% vault recovery).';
      c.step = 3;
      next.score += 140;
      if (node) node.shipyardSecured = true;
      return {
        next,
        tookDamage: false,
        blueprintReward: null,
        triggeredCombat: false,
      };
    }

    const skill: SkillKey =
      action === 'hazard_secondary'
        ? hazard.secondarySkill
        : hazard.primarySkill;
    const check = calculateSkillCheck(
      next.crew,
      next.systems,
      skill,
      hazard.difficulty,
      assistOn,
      next.shipId,
      undefined,
      next.modularDesign,
    );
    crewName = check.bestCrew?.name ?? 'Crew';
    succeeded = rng.next() * 100 < check.chance;

    if (succeeded) {
      c.hazardCleared = true;
      c.vaultBonusPct = 15;
      c.step = 3;
      c.lastStepNote = `${crewName} (${SKILL_LABELS[skill]}) neutralized ${hazard.title}! Drydock secured for archive extraction.`;
      if (node) node.shipyardSecured = true;
      next.score += 120;
    } else {
      tookDamage = true;
      if (hazard.failCombat && rng.chance(0.6)) {
        triggeredCombat = true;
        c.step = 3;
        c.vaultBonusPct = -10;
        c.lastStepNote = `${hazard.title} tripped an Archon Defense Sentry! Clear the hostile contact to finish searching the vault.`;
        next.activeEncounter = createEncounter(
          hazard.id === 'scavenger_crew' ? 'corsair' : 'drone',
          next.sector,
          next.shipId,
          next.systems,
          next.seed,
          next.turn + 41,
          [
            {
              archetype: hazard.id === 'scavenger_crew' ? 'corsair' : 'drone',
              name:
                hazard.id === 'scavenger_crew'
                  ? 'Rival Shipyard Boarder'
                  : 'Old Navy Archon Sentry',
            },
          ],
          `${c.nodeName} Security Breach`,
          next.modularDesign,
          next.customShipName,
          next.voyageDifficulty,
        );
      } else {
        const dmgHull = rng.int(3, 5);
        next.resources.hull = Math.max(0, next.resources.hull - dmgHull);
        if (next.cumulativeTotals) next.cumulativeTotals.damageTaken += dmgHull;
        const target = check.bestCrew
          ? next.crew.find((m) => m.id === check.bestCrew?.id && m.alive)
          : next.crew.find((m) => m.alive);
        if (target) {
          target.hp = Math.max(1, target.hp - 12);
          target.stress = Math.min(100, target.stress + 8);
        }
        c.step = 3;
        c.vaultBonusPct = -15;
        c.lastStepNote = `Complication during ${hazard.title}: -${dmgHull} Hull & crew bruised, but you forced the archive hatch open!`;
      }
    }

    return {next, tookDamage, blueprintReward: null, triggeredCombat};
  }

  // Step 3: Search the Archive Vault -> Full Blueprint, Damaged Fragment, or Failure
  if (c.step === 3 && action === 'search_vault') {
    const sciCheck = calculateSkillCheck(
      next.crew,
      next.systems,
      'science',
      2,
      assistOn,
      next.shipId,
      undefined,
      next.modularDesign,
    );
    const roll = rng.next() * 100;
    const fullThreshold = Math.max(
      25,
      Math.min(82, sciCheck.chance * 0.65 + c.vaultBonusPct),
    );
    const partialThreshold = Math.min(95, fullThreshold + 28);

    if (node) {
      node.eventResolved = true;
      node.shipyardSecured = true;
    }
    next.stats.eventsResolved += 1;

    if (roll < fullThreshold) {
      next.resources.scrap += 16;
      next.score += 280;
      if (next.cumulativeTotals) next.cumulativeTotals.blueprintsFound += 1;
      c.step = 4;
      c.outcome = {
        kind: 'full',
        title: 'COMPLETE OLD NAVY BLUEPRINT RECOVERED!',
        text: `Inside ${c.nodeName}'s cryo-sealed archive vault, your team extracted an intact Tessera-class modular schematic core plus 16 Scrap!`,
        chips: ['+1 Complete Blueprint', '+16 Scrap', '+280 Pts'],
      };
      next.logs.unshift(
        makeLog(
          next.turn,
          'emerald',
          `Old Navy Shipyard ${c.nodeName}: Recovered a COMPLETE Tessera blueprint!`,
        ),
      );
      return {
        next,
        tookDamage: false,
        blueprintReward: 'full',
        triggeredCombat: false,
      };
    }

    if (roll < partialThreshold) {
      next.resources.scrap += 12;
      next.score += 175;
      c.step = 4;
      c.outcome = {
        kind: 'fragment',
        title: 'DAMAGED BLUEPRINT FRAGMENT RECOVERED',
        text: `Radiation scarred half the schematic crystal, but you salvaged a Damaged Fragment (counts as 1/2 Blueprint — 2 fragments combine automatically!) plus 12 Scrap.`,
        chips: ['+1/2 Blueprint Fragment', '+12 Scrap', '+175 Pts'],
      };
      next.logs.unshift(
        makeLog(
          next.turn,
          'cyan',
          `Old Navy Shipyard ${c.nodeName}: Recovered a Damaged Blueprint Fragment!`,
        ),
      );
      return {
        next,
        tookDamage: false,
        blueprintReward: 'fragment',
        triggeredCombat: false,
      };
    }

    // Failure: Vault corrupted, minor hull damage + scrap consolation
    const dmg = 3;
    next.resources.hull = Math.max(1, next.resources.hull - dmg);
    next.resources.scrap += 10;
    if (next.cumulativeTotals) next.cumulativeTotals.damageTaken += dmg;
    c.step = 4;
    c.outcome = {
      kind: 'failure',
      title: 'ARCHIVE VAULT PURGED',
      text: `A fail-safe magnetic pulse wiped the schematic core as the vault cracked open (-${dmg} Hull). You still hauled out 10 Scrap and secured the drydock cradle.`,
      chips: [`-${dmg} Hull`, '+10 Scrap', 'Drydock Secured'],
    };
    next.logs.unshift(
      makeLog(
        next.turn,
        'amber',
        `Old Navy Shipyard ${c.nodeName}: Archive fail-safe purged blueprint (-${dmg} Hull, +10 Scrap).`,
      ),
    );
    return {
      next,
      tookDamage: true,
      blueprintReward: null,
      triggeredCombat: false,
    };
  }

  return {
    next,
    tookDamage: false,
    blueprintReward: null,
    triggeredCombat: false,
  };
}

export function closeShipyardChain(prev: ExpeditionState): ExpeditionState {
  const next = cloneState(prev);
  next.activeShipyardChain = null;
  return next;
}

// ============================================================================
// IN-RUN TESSERA REFITTING & SPECIAL STAR-CHART ABILITIES
// ============================================================================

export function refitTesseraSubsystem(
  prev: ExpeditionState,
  category: ModularCategory,
  newLineage: ModularLineage,
): {next: ExpeditionState; ok: boolean; message: string} {
  if (prev.shipId !== 'tessera' || !prev.modularDesign) {
    return {next: prev, ok: false, message: 'Only Tessera cruisers can refit.'};
  }
  const curNode = prev.map.nodes.find((n) => n.id === prev.currentNodeId);
  if (!curNode || curNode.type !== 'shipyard' || !curNode.shipyardSecured) {
    return {next: prev, ok: false, message: 'Must dock at a secured Old Navy Shipyard.'};
  }
  if (curNode.shipyardRefitUsed) {
    return {next: prev, ok: false, message: 'Drydock crane already used this visit.'};
  }
  if (prev.modularDesign[category] === newLineage) {
    return {next: prev, ok: false, message: 'Subsystem already equipped.'};
  }

  const cost = getRefitScrapCost(category);
  if (prev.resources.scrap < cost) {
    return {next: prev, ok: false, message: `Need ${cost} Scrap to refit.`};
  }

  const candidateDesign = {
    ...prev.modularDesign,
    [category]: newLineage,
  };
  const newStats = computeModularDesignStats(candidateDesign);
  if (!newStats.isPowerValid) {
    return {
      next: prev,
      ok: false,
      message: `Exceeds Core Power Budget (${newStats.powerUsed}/${newStats.powerOutput})!`,
    };
  }

  const oldStats = computeModularDesignStats(prev.modularDesign);
  const next = cloneState(prev);
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.modularDesign = candidateDesign;

  // Adjust max hull, max fuel & sensors cleanly preserving upgrades
  const hullDiff = newStats.hull - oldStats.hull;
  next.resources.maxHull = Math.max(12, next.resources.maxHull + hullDiff);
  next.resources.hull = Math.max(
    1,
    Math.min(next.resources.maxHull, next.resources.hull + Math.max(0, hullDiff)),
  );
  const fuelDiff = newStats.fuelCapacity - oldStats.fuelCapacity;
  next.resources.maxFuel = Math.max(12, next.resources.maxFuel + fuelDiff);
  next.resources.fuel = Math.min(next.resources.maxFuel, next.resources.fuel);

  if (newStats.startingSensors > next.systems.sensors) {
    next.systems.sensors = newStats.startingSensors;
  }

  // Update Tessera hardpoint layout if Core or Weapons lineage changed
  if (category === 'core' || category === 'weapons') {
    const newLayout = getBaseHardpointLayout('tessera', candidateDesign);
    while (next.hardpoints.length < newLayout.sizes.length) {
      next.hardpoints.push({
        id: `hp_refit_${next.hardpoints.length}_${next.turn}`,
        size: newLayout.sizes[next.hardpoints.length],
        weapon: null,
        powered: false,
      });
    }
    if (category === 'weapons' && newLayout.starters[0]) {
      const starterId = newLayout.starters[0].weaponId;
      if (next.hardpoints[0]) {
        if (next.hardpoints[0].weapon) {
          next.weaponCargo.push(next.hardpoints[0].weapon);
        }
        if (newLayout.sizes[0] === 'heavy') {
          next.hardpoints[0].size = 'heavy';
        }
        next.hardpoints[0].weapon = createWeaponInstance(
          starterId,
          `refit_${next.turn}`,
        );
        next.hardpoints[0].powered = true;
      }
    }
  }
  reconcilePowerAllocation(next);

  const nextNode = next.map.nodes.find((n) => n.id === next.currentNodeId);
  if (nextNode) nextNode.shipyardRefitUsed = true;
  next.shipyardRefitOpen = false;

  const bp = MODULAR_BLUEPRINTS[`${newLineage}_${category}`];
  const lin = MODULAR_LINEAGES[newLineage];
  if (!Array.isArray(next.upgradeHistory)) next.upgradeHistory = [];
  next.upgradeHistory.push({
    sector: next.sector,
    turn: next.turn,
    name: `Refit: ${bp.name}`,
    level: 1,
    cost,
  });
  appendTimeline(
    next,
    'upgrade',
    `Refitted ${bp.shortName} (-${cost}S)`,
    `Swapped ${category} slot to ${bp.name} (${lin.name}) at ${curNode.name}.`,
  );
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Drydock Refit Complete: Installed ${bp.name} (-${cost} Scrap). Power ${newStats.powerUsed}/${newStats.powerOutput}.`,
    ),
  );
  evaluateGravimetricReading(next, next.currentNodeId, 'upgrade', true);

  return {next, ok: true, message: `Installed ${bp.name}!`};
}

export function triggerTesseraNetworkPulse(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
  newlyLocatedExit: boolean;
} {
  if (
    prev.shipId !== 'tessera' ||
    prev.modularDesign?.specialization !== 'oracle' ||
    prev.tesseraNetworkPulseUsed
  ) {
    return {next: prev, ok: false, newlyLocatedExit: false};
  }
  const next = cloneState(prev);
  next.tesseraNetworkPulseUsed = true;
  const res = applyExitHintEffect(next, 'pinpoint_exit');
  appendTimeline(
    next,
    'exit',
    'Network Intrusion Pulse locked Sector Exit',
    `Oracle Network Intrusion hijacked Sector ${next.sector} relay beacons and revealed the exact Exit Wormhole location.`,
  );
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `ORACLE NETWORK INTRUSION: ${res.chipText} (1/sector pulse expended).`,
    ),
  );
  return {next, ok: true, newlyLocatedExit: res.newlyLocatedExit};
}

export function toggleTesseraTransitCloak(
  prev: ExpeditionState,
): ExpeditionState {
  if (
    prev.shipId !== 'tessera' ||
    prev.modularDesign?.specialization !== 'tempest'
  ) {
    return prev;
  }
  const next = cloneState(prev);
  next.tesseraTransitCloakActive = !next.tesseraTransitCloakActive;
  next.logs.unshift(
    makeLog(
      next.turn,
      'cyan',
      next.tesseraTransitCloakActive
        ? 'Phase Cloak Transit Screen ARMED: next wormhole jump will bypass risky arrival events.'
        : 'Phase Cloak Transit Screen stood down.',
    ),
  );
  return next;
}

// ============================================================================
// EXTENDED VOYAGE (+3 SECTORS) & ENDLESS CONTINUATION HELPERS
// ============================================================================

export function beginHorizonContinuation(
  prev: ExpeditionState,
  targetMode: 'extended' | 'endless',
): ExpeditionState {
  const next = cloneState(prev);
  next.horizonGateModalOpen = false;
  next.completedMainVoyage = true;
  next.pendingModeAfterVeteran = targetMode;
  next.gameMode = targetMode;

  // One-time Resupply on crossing into Extended / Endless Voyage!
  next.resources.fuel = Math.min(
    next.resources.maxFuel,
    next.resources.fuel + 6,
  );
  next.resources.supplies = Math.min(
    next.resources.maxSupplies,
    next.resources.supplies + 6,
  );
  next.resources.scrap += 30;
  next.resources.probes += 2;
  next.resources.hull = Math.min(
    next.resources.maxHull,
    next.resources.hull + 8,
  );
  if (next.cumulativeTotals) next.cumulativeTotals.hullRepaired += 8;

  next.veteranCrewPickerOpen = true;
  appendTimeline(
    next,
    'milestone',
    `Committed to ${targetMode === 'extended' ? 'Extended Voyage (+3 Sectors)' : 'Endless Voyage'}`,
    `After clearing Sector ${next.sector}, the crew accepted Horizon Gate resupply (+6 Fuel, +6 Supplies, +30 Scrap, +2 Probes, +8 Hull) and pressed deeper into uncharted space.`,
  );
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `HORIZON GATE RESUPPLY: +6 Fuel, +6 Supplies, +30 Scrap, +2 Probes, +8 Hull! Select a crew member for Veteran +1 Skill bonus.`,
    ),
  );
  return next;
}

// ============================================================================
// SAFE FULL-STATE HYDRATION & MIGRATION FOR V1/V2 SAVES
// ============================================================================

function normalizeSavedEncounterSafe(
  raw: Record<string, unknown>,
  sector: number,
): ActiveEncounter | null {
  if (!raw || typeof raw !== 'object') return null;
  if (Array.isArray(raw.enemies) && raw.enemies.length > 0) {
    const enc = raw as unknown as ActiveEncounter;
    enc.enemies = enc.enemies.map((e, idx) => ({
      ...e,
      id: e.id || `enemy_saved_${idx}`,
      templateId: e.templateId ?? resolveEnemyTemplateId(e),
      isLeader: typeof e.isLeader === 'boolean' ? e.isLeader : idx === 0,
      subsystems: e.subsystems ?? {weapons: 0, shields: 0, engines: 0},
      systemHealth:
        e.systemHealth && typeof e.systemHealth === 'object'
          ? e.systemHealth
          : createEnemySystemHealth(e),
      activeEnemyDrones: Array.isArray(e.activeEnemyDrones)
        ? e.activeEnemyDrones
        : [],
      jammedTurns: typeof e.jammedTurns === 'number' ? e.jammedTurns : 0,
      hackEffect: e.hackEffect ?? null,
      fled: Boolean(e.fled),
      rewardClaimed: Boolean(e.rewardClaimed),
      scrapReward:
        typeof e.scrapReward === 'number' ? e.scrapReward : 14 + sector * 5,
      scoreReward: typeof e.scoreReward === 'number' ? e.scoreReward : 200,
    }));
    enc.rewardPool = enc.rewardPool ?? {
      scrap: 0,
      fuel: 0,
      score: 0,
      missiles: 0,
      cannonAmmo: 0,
      destroyedCount: 0,
      fledCount: 0,
    };
    enc.fortressTurns = typeof enc.fortressTurns === 'number' ? enc.fortressTurns : 0;
    enc.firstTurnBoostActive = Boolean(enc.firstTurnBoostActive);
    enc.postEvadeBoost = Boolean(enc.postEvadeBoost);
    enc.decloakStrikeReady = Boolean(enc.decloakStrikeReady);
    enc.voidBombUsedThisCombat = Boolean(enc.voidBombUsedThisCombat);
    enc.ambushFlatFootedTurn = Boolean(enc.ambushFlatFootedTurn);
    enc.stanceCooldown = typeof enc.stanceCooldown === 'number' ? enc.stanceCooldown : 0;
    enc.weaponCharges =
      enc.weaponCharges && typeof enc.weaponCharges === 'object'
        ? enc.weaponCharges
        : {};
    enc.deployedDrones =
      enc.deployedDrones && typeof enc.deployedDrones === 'object'
        ? enc.deployedDrones
        : {};
    enc.weaponTargets =
      enc.weaponTargets && typeof enc.weaponTargets === 'object'
        ? enc.weaponTargets
        : {};
    enc.previousTurnTargets =
      enc.previousTurnTargets && typeof enc.previousTurnTargets === 'object'
        ? enc.previousTurnTargets
        : {};
    enc.turnPhase = 'planning';
    enc.cloakActivatedThisTurn = false;
    enc.fortressActivatedThisTurn = false;
    enc.stanceSwitchedThisTurn = false;
    enc.broadsideActivatedThisTurn = false;
    enc.overchargeUsedThisTurn = false;
    enc.firedWeaponsThisTurn = false;
    enc.activeDrones = Array.isArray(enc.activeDrones)
      ? enc.activeDrones.map((d) => {
          const defaultChargeTurns = getDroneLaunchChargeTurns(d.weaponId);
          const chargeTurns =
            typeof d.chargeTurns === 'number' && Number.isFinite(d.chargeTurns)
              ? Math.max(1, d.chargeTurns)
              : defaultChargeTurns;
          const isDestroyed =
            d.status === 'destroyed' || d.state === 'destroyed';
          const chargeProgress =
            typeof d.chargeProgress === 'number' &&
            Number.isFinite(d.chargeProgress)
              ? Math.max(0, Math.min(chargeTurns, d.chargeProgress))
              : isDestroyed
                ? 0
                : chargeTurns;
          const rawState = d.state;
          const normalizedState = isDestroyed
            ? 'destroyed'
            : rawState === 'charging' ||
                rawState === 'ready' ||
                rawState === 'cooldown' ||
                rawState === 'docked'
              ? rawState
              : chargeProgress >= chargeTurns
                ? 'ready'
                : 'charging';
          const tgtAssign =
            d.targetAssignment ?? enc.weaponTargets?.[d.instanceId] ?? null;
          if (tgtAssign && enc.weaponTargets && !enc.weaponTargets[d.instanceId]) {
            enc.weaponTargets[d.instanceId] = tgtAssign;
          }
          return {
            ...d,
            state: normalizedState,
            chargeProgress,
            chargeTurns,
            cooldownTurns:
              typeof d.cooldownTurns === 'number' ? d.cooldownTurns : 0,
            launchedThisTurn: Boolean(d.launchedThisTurn),
            partSpentOnLaunch: Boolean(d.partSpentOnLaunch),
            targetAssignment: tgtAssign,
          };
        })
      : [];
    enc.lastDroneAnimEvent = enc.lastDroneAnimEvent ?? null;
    enc.incomingThreats = Array.isArray(enc.incomingThreats)
      ? enc.incomingThreats
      : buildIncomingThreatsFromEnemies(enc.enemies, enc.turn || 1);
    enc.interceptionEvents = Array.isArray(enc.interceptionEvents)
      ? enc.interceptionEvents
      : [];
    enc.showTargetLines =
      typeof enc.showTargetLines === 'boolean' ? enc.showTargetLines : true;
    return enc;
  }
  // Legacy single-enemy migration
  if (raw.enemySubsystems && raw.enemyIntent) {
    const arch = (raw.archetype as ContactArchetype) ?? 'corsair';
    const tag: EnemyTypeTag =
      (raw.enemyTypeTag as EnemyTypeTag) ??
      (arch === 'barnacle' || arch === 'phaseloom' ? 'ORGANIC' : 'ELECTRONIC');
    const singleEnemy: CombatEnemy = {
      id: `enemy_migrated_0_${arch}`,
      archetype: arch,
      enemyTypeTag: tag,
      name: String(raw.name ?? 'Hostile Contact'),
      subtitle: String(raw.subtitle ?? 'Hostile Vessel'),
      hull: Number(raw.enemyHull ?? 15),
      maxHull: Number(raw.enemyMaxHull ?? 20),
      shields: Number(raw.enemyShields ?? 0),
      maxShields: Number(raw.enemyMaxShields ?? 1),
      attack: Number(raw.enemyAttack ?? 5),
      subsystems: raw.enemySubsystems as Record<CombatSubsystem, number>,
      jammedTurns: Number(raw.enemyJammedTurns ?? 0),
      hackEffect:
        (raw.enemyHackEffect as {mode: HackMode; turns: number} | null) ?? null,
      intent: raw.enemyIntent as EnemyIntent,
      fled: false,
      rewardClaimed: false,
      scrapReward: 18 + sector * 7,
      scoreReward: 270,
    };
    return {
      archetype: arch,
      name: singleEnemy.name,
      subtitle: singleEnemy.subtitle,
      enemies: [singleEnemy],
      selectedEnemyIndex: 0,
      rewardPool: {
        scrap: 0,
        fuel: 0,
        score: 0,
        missiles: 0,
        cannonAmmo: 0,
        destroyedCount: 0,
        fledCount: 0,
      },
      playerShields: Number(raw.playerShields ?? 1),
      playerMaxShields: Number(raw.playerMaxShields ?? 1),
      playerShieldPenaltyTurns: Number(raw.playerShieldPenaltyTurns ?? 0),
      playerSubsystems: (raw.playerSubsystems as Record<
        CombatSubsystem,
        number
      >) ?? {weapons: 0, shields: 0, engines: 0},
      playerEvadeBoost: Boolean(raw.playerEvadeBoost),
      postEvadeBoost: false,
      fortressTurns: 0,
      firstTurnBoostActive: false,
      railgunCharged: raw.railgunCharged !== false,
      weaponCharges: {},
      deployedDrones: {},
      broadsideTurns: Number(raw.broadsideTurns ?? 0),
      cloakTurns: Number(raw.cloakTurns ?? 0),
      abilityCooldowns: (raw.abilityCooldowns as Record<string, number>) ?? {},
      selectedWeaponMode:
        raw.selectedWeaponMode === 'backup' ? 'backup' : 'primary',
      selectedTarget: (raw.selectedTarget as ActiveEncounter['selectedTarget']) ?? 'hull',
      selectedHackMode: (raw.selectedHackMode as HackMode) ?? 'lock_weapons',
      bribeScrapCost: Number(raw.bribeScrapCost ?? 0),
      negotiateDifficulty: Number(raw.negotiateDifficulty ?? 2),
      canNegotiate: Boolean(raw.canNegotiate),
      turn: Number(raw.turn ?? 1),
      log: Array.isArray(raw.log) ? (raw.log as string[]) : [],
      resolved: raw.resolved as ActiveEncounter['resolved'],
    };
  }
  return null;
}

export function hydrateExpeditionState(raw: ExpeditionState): ExpeditionState {
  const parsed = cloneState(raw);
  parsed.shipId = migrateShipId(parsed.shipId);
  const ship = getShipBlueprint(parsed.shipId, parsed.modularDesign);

  parsed.customShipName = sanitizeShipName(
    parsed.customShipName,
    ship.shipName,
  );
  if (!parsed.gameMode) parsed.gameMode = 'standard';
  if (typeof parsed.ironman !== 'boolean') parsed.ironman = false;
  // Legacy saves default to Medium so pre-difficulty runs load unchanged.
  if (
    parsed.voyageDifficulty !== 'easy' &&
    parsed.voyageDifficulty !== 'medium' &&
    parsed.voyageDifficulty !== 'hard' &&
    parsed.voyageDifficulty !== 'advanced'
  ) {
    parsed.voyageDifficulty = 'medium';
  }
  if (typeof parsed.playTimeSeconds !== 'number') parsed.playTimeSeconds = 0;
  if (typeof parsed.rngState !== 'number') {
    parsed.rngState = hashSeedString(parsed.seed || 'DRFT-0000');
  }
  if (typeof parsed.shipJumpCounter !== 'number') parsed.shipJumpCounter = 0;
  if (typeof parsed.sectorStartTurn !== 'number') parsed.sectorStartTurn = 1;
  if (parsed.fastestSectorExitJumps === undefined) {
    parsed.fastestSectorExitJumps = null;
  }
  if (typeof parsed.tesseraEmergencyJumpUsed !== 'boolean') {
    parsed.tesseraEmergencyJumpUsed = false;
  }
  if (typeof parsed.tesseraNetworkPulseUsed !== 'boolean') {
    parsed.tesseraNetworkPulseUsed = false;
  }
  if (typeof parsed.tesseraTransitCloakActive !== 'boolean') {
    parsed.tesseraTransitCloakActive = false;
  }
  if (
    parsed.shipId === 'shardwing' &&
    parsed.activeStance !== 'bastion' &&
    parsed.activeStance !== 'vector' &&
    parsed.activeStance !== 'precision'
  ) {
    parsed.activeStance = 'bastion';
  }
  if (parsed.activeShipyardChain === undefined) parsed.activeShipyardChain = null;
  if (typeof parsed.shipyardRefitOpen !== 'boolean') parsed.shipyardRefitOpen = false;
  if (typeof parsed.horizonGateModalOpen !== 'boolean') {
    parsed.horizonGateModalOpen = false;
  }
  if (parsed.horizonGateStage !== 3 && parsed.horizonGateStage !== 6) {
    parsed.horizonGateStage = 3;
  }
  if (typeof parsed.veteranCrewPickerOpen !== 'boolean') {
    parsed.veteranCrewPickerOpen = false;
  }
  if (typeof parsed.completedMainVoyage !== 'boolean') {
    parsed.completedMainVoyage = parsed.sector > 3;
  }
  if (parsed.milestoneBanner === undefined) parsed.milestoneBanner = null;

  if (!Array.isArray(parsed.runTimeline)) parsed.runTimeline = [];
  if (!Array.isArray(parsed.sectorSnapshots)) parsed.sectorSnapshots = [];
  if (!Array.isArray(parsed.upgradeHistory)) parsed.upgradeHistory = [];
  if (!Array.isArray(parsed.fallenCrew)) parsed.fallenCrew = [];
  if (!Array.isArray(parsed.departedCrew)) parsed.departedCrew = [];
  if (!parsed.crewStartSnapshots || typeof parsed.crewStartSnapshots !== 'object') {
    parsed.crewStartSnapshots = buildCrewStartSnapshots(
      parsed.crew,
      parsed.sector || 1,
      1,
    );
  }
  if (!parsed.shipStartStats) {
    parsed.shipStartStats = {
      hull: ship.stats.hull,
      shields: ship.stats.shields,
      evasion: ship.stats.evasion,
      fuelCap: ship.stats.fuelCapacity,
      sensors: ship.startingSystems.sensors,
      crewCap: ship.stats.baseCrewCapacity,
    };
  }
  if (!parsed.cumulativeTotals) {
    parsed.cumulativeTotals = {
      damageTaken: 0,
      hullRepaired: 0,
      fuelSpent: 0,
      scrapSpent: 0,
      blueprintsFound: 0,
    };
  }

  if (parsed.resources) {
    if (typeof parsed.resources.missiles !== 'number') {
      parsed.resources.missiles = ship.startingOrdnance.missiles;
    }
    if (typeof parsed.resources.maxMissiles !== 'number') {
      parsed.resources.maxMissiles = ship.startingOrdnance.maxMissiles;
    }
    if (typeof parsed.resources.cannonAmmo !== 'number') {
      parsed.resources.cannonAmmo = ship.startingOrdnance.cannonAmmo;
    }
    if (typeof parsed.resources.maxCannonAmmo !== 'number') {
      parsed.resources.maxCannonAmmo = ship.startingOrdnance.maxCannonAmmo;
    }
    if (typeof parsed.resources.torpedoes !== 'number') {
      parsed.resources.torpedoes = 0;
    }
    if (typeof parsed.resources.maxTorpedoes !== 'number') {
      parsed.resources.maxTorpedoes = ship.startingOrdnance.maxTorpedoes ?? 6;
    }
    if (typeof parsed.resources.voidBombs !== 'number') {
      parsed.resources.voidBombs = ship.startingOrdnance.voidBombs ?? 0;
    }
    if (typeof parsed.resources.maxVoidBombs !== 'number') {
      parsed.resources.maxVoidBombs = ship.startingOrdnance.maxVoidBombs ?? 0;
    }
    if (typeof parsed.resources.droneParts !== 'number') {
      parsed.resources.droneParts = 2;
    }
    if (typeof parsed.resources.maxDroneParts !== 'number') {
      parsed.resources.maxDroneParts = 8;
    }
    if (
      typeof parsed.resources.maxFuel !== 'number' ||
      parsed.resources.maxFuel < 10
    ) {
      parsed.resources.maxFuel = ship.stats.fuelCapacity;
    }
    if (
      typeof parsed.resources.supplies !== 'number' ||
      !Number.isFinite(parsed.resources.supplies)
    ) {
      parsed.resources.supplies = 12;
    }
    parsed.resources.maxSupplies = getMaxSupplies(parsed);
  }

  // Migrate Reactor, Power Allocation, Weapon Hardpoints & Cargo cleanly for v1/v2 saves
  if (!parsed.reactor || typeof parsed.reactor !== 'object') {
    parsed.reactor = createInitialReactorState();
  } else {
    const defReactor = createInitialReactorState();
    parsed.reactor = {
      ...defReactor,
      ...parsed.reactor,
    };
  }
  if (!Array.isArray(parsed.hardpoints) || parsed.hardpoints.length === 0) {
    parsed.hardpoints = createInitialHardpoints(
      parsed.shipId,
      parsed.modularDesign,
    );
  }
  if (!Array.isArray(parsed.weaponCargo)) {
    parsed.weaponCargo = [];
  }
  if (!parsed.droneSystems || typeof parsed.droneSystems !== 'object') {
    parsed.droneSystems = createInitialDroneSystems(parsed.shipId);
  } else {
    const defDs = createInitialDroneSystems(parsed.shipId);
    parsed.droneSystems = {
      ...defDs,
      ...parsed.droneSystems,
      droneHold: Array.isArray(parsed.droneSystems.droneHold)
        ? parsed.droneSystems.droneHold
        : defDs.droneHold,
      scoutMissions: Array.isArray(parsed.droneSystems.scoutMissions)
        ? parsed.droneSystems.scoutMissions
        : [],
      deployedOutOfCombatIds: Array.isArray(
        parsed.droneSystems.deployedOutOfCombatIds,
      )
        ? parsed.droneSystems.deployedOutOfCombatIds
        : [],
      outOfCombatPartSpent:
        parsed.droneSystems.outOfCombatPartSpent &&
        typeof parsed.droneSystems.outOfCombatPartSpent === 'object'
          ? parsed.droneSystems.outOfCombatPartSpent
          : {},
    };
  }
  if (typeof parsed.repairDroneTickCount !== 'number') {
    parsed.repairDroneTickCount = 0;
  }
  if (typeof parsed.menderDroneTickCount !== 'number') {
    parsed.menderDroneTickCount = 0;
  }
  if (parsed.stationMarketStock === undefined) {
    parsed.stationMarketStock = null;
  }
  if (!parsed.stationMarkets || typeof parsed.stationMarkets !== 'object') {
    parsed.stationMarkets = {};
  }
  if (!parsed.hacking || typeof parsed.hacking !== 'object') {
    parsed.hacking = createInitialHackingHardware();
  } else {
    parsed.hacking = {
      ...createInitialHackingHardware(),
      ...parsed.hacking,
    };
  }
  if (!Array.isArray(parsed.relicCargo)) parsed.relicCargo = [];
  if (parsed.activeRelicSiteNodeId === undefined) {
    parsed.activeRelicSiteNodeId = null;
  }
  if (parsed.selectedHackerCrewId === undefined) {
    parsed.selectedHackerCrewId = null;
  }
  if (parsed.activeHack === undefined) parsed.activeHack = null;
  if (parsed.pendingRelicOutcome === undefined) {
    parsed.pendingRelicOutcome = null;
  }
  if (!parsed.powerAllocation || typeof parsed.powerAllocation !== 'object') {
    parsed.powerAllocation = createInitialPowerAllocation(parsed);
  } else {
    if (typeof parsed.powerAllocation.drones !== 'number') {
      parsed.powerAllocation.drones = 0;
    }
    if (typeof parsed.powerAllocation.signal_spike !== 'number') {
      parsed.powerAllocation.signal_spike = 0;
    }
    if (typeof parsed.powerAllocation.cipher_buffer !== 'number') {
      parsed.powerAllocation.cipher_buffer = 0;
    }
  }
  reconcilePowerAllocation(parsed);

  const hasExplicitCaptain = parsed.crew.some((c) => Boolean(c.isCaptain));
  if (!hasExplicitCaptain && parsed.crew.length > 0) {
    parsed.crew[0].isCaptain = true;
  }
  const captainMember =
    parsed.crew.find((c) => c.isCaptain) ?? parsed.crew[0] ?? null;
  if (captainMember) {
    const normalizedCap = sanitizeCaptainName(
      parsed.captainName || captainMember.name,
      DEFAULT_CAPTAIN_NAME,
    );
    parsed.captainName = normalizedCap;
    if (/^capt\.?\s+/i.test(captainMember.name)) {
      captainMember.name = normalizedCap;
    }
  } else {
    parsed.captainName = sanitizeCaptainName(
      parsed.captainName,
      DEFAULT_CAPTAIN_NAME,
    );
  }

  parsed.crew.forEach((c, idx) => {
    if (!Array.isArray(c.traits)) c.traits = [];
    if (!Array.isArray(c.personalityTraits) || c.personalityTraits.length === 0) {
      c.personalityTraits = pickPersonalityTraits(
        `${parsed.seed ?? 'S'}:migr:${c.id}:${idx}`,
      );
    }
    if (typeof c.loyalty !== 'number' || !Number.isFinite(c.loyalty)) {
      c.loyalty = 70;
    }
    if (typeof c.wage !== 'number' || !Number.isFinite(c.wage)) {
      c.wage = computeCrewWage(c.skills, c.personalityTraits);
    }
    if (typeof c.careerXp !== 'number' || !Number.isFinite(c.careerXp)) {
      c.careerXp = 15;
    }
    if (typeof c.portraitSeed !== 'string' || !c.portraitSeed) {
      c.portraitSeed = `${parsed.seed ?? 'S'}:p:${c.id}:${c.species}`;
    }
    if (c.hiddenTrait === undefined) c.hiddenTrait = null;
    if (typeof c.hiddenTraitRevealed !== 'boolean') {
      c.hiddenTraitRevealed = !c.hiddenTrait;
    }
  });

  if (!Array.isArray(parsed.leftBehindCrew)) parsed.leftBehindCrew = [];
  if (!Array.isArray(parsed.crewLog)) parsed.crewLog = [];
  if (parsed.pendingRecruit === undefined) parsed.pendingRecruit = null;
  if (parsed.stationServicesNodeId === undefined) {
    parsed.stationServicesNodeId = null;
  }
  if (!Array.isArray(parsed.stationRecruits)) parsed.stationRecruits = [];
  if (parsed.stationPayroll === undefined) parsed.stationPayroll = null;
  if (typeof parsed.stationServicesOpen !== 'boolean') {
    parsed.stationServicesOpen = false;
  }

  if (parsed.activeEncounter) {
    parsed.activeEncounter = normalizeSavedEncounterSafe(
      parsed.activeEncounter as unknown as Record<string, unknown>,
      parsed.sector || 1,
    );
  }

  let stationCounter = 0;
  for (const n of parsed.map.nodes) {
    if (!n.interference) {
      n.interference = n.type === 'nebula' ? 'nebula' : 'none';
    }
    if (typeof n.isGhostEcho !== 'boolean') n.isGhostEcho = false;
    if (typeof n.ghostEchoExposed !== 'boolean') n.ghostEchoExposed = false;
    if (typeof n.surveyed !== 'boolean') {
      n.surveyed =
        n.type === 'planet'
          ? Boolean(n.eventResolved && n.visibility === 'visited')
          : false;
    }
    if (n.type === 'station' && !n.stationType) {
      n.stationType = pickStationType(
        parsed.seed ?? 'SEED',
        parsed.sector || 1,
        stationCounter++,
      );
    }
  }

  if (!parsed.exitSignal || typeof parsed.exitSignal !== 'object') {
    parsed.exitSignal = createInitialExitSignalState(parsed.shipId);
    evaluateGravimetricReading(parsed, parsed.currentNodeId, 'arrival', true);
  } else {
    const defaults = createInitialExitSignalState(parsed.shipId);
    parsed.exitSignal = {
      ...defaults,
      ...parsed.exitSignal,
      signalHistory: parsed.exitSignal.signalHistory ?? {},
      triangulationReadings: Array.isArray(
        parsed.exitSignal.triangulationReadings,
      )
        ? parsed.exitSignal.triangulationReadings
        : [],
      unlockedResearch: Array.isArray(parsed.exitSignal.unlockedResearch)
        ? parsed.exitSignal.unlockedResearch
        : [],
      researchData:
        typeof parsed.exitSignal.researchData === 'number'
          ? parsed.exitSignal.researchData
          : defaults.researchData,
    };
    if (!parsed.exitSignal.currentReading) {
      evaluateGravimetricReading(parsed, parsed.currentNodeId, 'arrival', true);
    }
  }

  // Repair any existing saved station market records so missing/NaN goods always heal cleanly
  for (const n of parsed.map.nodes) {
    if (n.type === 'station' && parsed.stationMarkets[n.id]) {
      ensureStationMarketState(parsed, n);
    }
  }

  const curNodeOnLoad = parsed.map.nodes.find(
    (n) => n.id === parsed.currentNodeId,
  );
  if (curNodeOnLoad && curNodeOnLoad.type === 'station') {
    if (parsed.stationServicesNodeId !== curNodeOnLoad.id) {
      initializeStationVisit(parsed, curNodeOnLoad);
    } else {
      ensureStationMarketState(parsed, curNodeOnLoad);
    }
  }

  return parsed;
}
