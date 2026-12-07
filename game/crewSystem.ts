import {
  computeCrewWage,
  HIDDEN_TRAITS,
  PERSONALITY_TRAITS,
} from '../src/data/crew';
import {getDifficultyProfile} from '../src/data/difficulty';
import {getShipBlueprint} from '../src/data/ships';
import {
  getStationTrainingCap,
  getStationTypeDef,
  getTrainingScrapCost,
  STATION_SERVICE_PRICES,
} from '../src/data/stations';
import {
  createEncounter,
  generateStationRecruitPool,
  QUIRK_META,
  SKILL_LABELS,
  STATION_META,
} from './data';
import {createRng} from './prng';
import {generateStationMarketStock} from './reactorAndWeapons';
import {ensureStationMarketState} from './stationMarket';
import {
  ChoiceMoralTag,
  CrewLogEntry,
  CrewLogKind,
  CrewMember,
  CrewQuirk,
  ExpeditionState,
  LogEntry,
  NarrativeEvent,
  SkillKey,
  StarNode,
  StationRaiseDemand,
  WormholeEdge,
} from './types';

function cloneState<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function makeTermLog(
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

export function appendCrewLog(
  state: ExpeditionState,
  kind: CrewLogKind,
  crewName: string,
  text: string,
): void {
  const entry: CrewLogEntry = {
    id: `clog_${state.turn}_${Math.random().toString(36).slice(2, 7)}`,
    turn: state.turn,
    sector: state.sector,
    kind,
    crewName,
    text,
  };
  if (!Array.isArray(state.crewLog)) state.crewLog = [];
  state.crewLog.unshift(entry);
  state.crewLog = state.crewLog.slice(0, 60);
}

export function getLivingCrew(state: ExpeditionState): CrewMember[] {
  return state.crew.filter((c) => c.alive);
}

/**
 * Ship base crew capacity + 1 per Crew Quarters upgrade level (Lv.1 = +0, Lv.4 = +3).
 */
export function getMaxCrewCapacity(state: ExpeditionState): number {
  const ship = getShipBlueprint(state.shipId, state.modularDesign);
  const quartersBonus = Math.max(0, (state.systems.quarters ?? 1) - 1);
  return ship.stats.baseCrewCapacity + quartersBonus;
}

export function isOvercapacity(state: ExpeditionState): boolean {
  return getLivingCrew(state).length > getMaxCrewCapacity(state);
}

export function canTakeOvercapacity(state: ExpeditionState): boolean {
  return getLivingCrew(state).length === getMaxCrewCapacity(state);
}

/**
 * Crew-scaled jump supply usage, plus +25% (rounded up) while overcapacity.
 */
export function getEffectiveSupplyCost(
  baseEdgeSupplyCost: number,
  state: ExpeditionState,
): number {
  const livingCount = Math.max(1, getLivingCrew(state).length);
  const crewBase = Math.max(1, Math.ceil(livingCount * 0.5));
  const extraEdgeCost = Math.max(0, baseEdgeSupplyCost - 1);
  const raw = crewBase + extraEdgeCost;
  if (isOvercapacity(state)) {
    return Math.ceil(raw * 1.25);
  }
  return raw;
}

export function adjustCrewLoyalty(member: CrewMember, delta: number): number {
  const prev = member.loyalty;
  member.loyalty = Math.max(0, Math.min(100, Math.round(member.loyalty + delta)));
  return member.loyalty - prev;
}

export function hasPersonality(
  member: CrewMember,
  trait: CrewMember['personalityTraits'][number],
): boolean {
  return Array.isArray(member.personalityTraits)
    ? member.personalityTraits.includes(trait)
    : false;
}

export function canRunBackgroundCheck(state: ExpeditionState): {
  canCheck: boolean;
  checkerName: string | null;
} {
  const checker = getLivingCrew(state).find(
    (c) => c.skills.diplomacy >= 3 || c.skills.security >= 3,
  );
  return {
    canCheck: Boolean(checker),
    checkerName: checker ? checker.name : null,
  };
}

export interface RemovalImpactRow {
  crewId: string;
  crewName: string;
  relation: 'bond' | 'clash' | 'neutral';
  stressDelta: number;
  loyaltyDelta: number;
  note: string;
}

/**
 * Previews exact expected morale/stress/loyalty impact on every remaining living crew
 * before confirming a Swap (left behind) or Station Dismiss.
 */
export function previewRemovalImpact(
  state: ExpeditionState,
  targetCrewId: string,
  context: 'swap' | 'dismiss',
): RemovalImpactRow[] {
  const others = getLivingCrew(state).filter((c) => c.id !== targetCrewId);
  return others.map((member) => {
    const isLoner = hasPersonality(member, 'loner');
    const isIdealist = hasPersonality(member, 'idealist');
    const rel = member.relationships.find((r) => r.targetId === targetCrewId);
    let stressDelta = 0;
    let loyaltyDelta = 0;
    let relation: 'bond' | 'clash' | 'neutral' = 'neutral';
    let note = context === 'dismiss' ? 'Safe discharge at station' : 'Uneasy about swap';

    if (rel?.type === 'bond') {
      relation = 'bond';
      stressDelta = context === 'swap' ? 14 : 10;
      loyaltyDelta = context === 'swap' ? -15 : -10;
      note = context === 'swap' ? 'Close friend left behind' : 'Close friend dismissed';
    } else if (rel?.type === 'clash') {
      relation = 'clash';
      stressDelta = -6;
      loyaltyDelta = 4;
      note = 'Rival departed (slight relief)';
    } else if (context === 'swap') {
      stressDelta = 4;
      loyaltyDelta = -4;
      if (isIdealist) {
        loyaltyDelta -= 6;
        note = 'Idealist objects to leaving crew behind';
      }
    }

    if (isLoner) {
      if (stressDelta > 0) stressDelta = Math.round(stressDelta * 0.5);
      if (loyaltyDelta < 0) loyaltyDelta = Math.round(loyaltyDelta * 0.5);
      if (stressDelta > 0 || loyaltyDelta < 0) {
        note += ' (Loner: -50%)';
      }
    }

    return {
      crewId: member.id,
      crewName: member.name,
      relation,
      stressDelta,
      loyaltyDelta,
      note,
    };
  });
}

export function getDismissSafetyInfo(
  state: ExpeditionState,
  targetCrewId: string,
): {
  isLastCrew: boolean;
  onlyPilot: boolean;
  onlyEngineer: boolean;
  findersFee: number;
} {
  const living = getLivingCrew(state);
  const target = living.find((c) => c.id === targetCrewId);
  const others = living.filter((c) => c.id !== targetCrewId);
  const isLastCrew = living.length <= 1;

  const onlyPilot = Boolean(
    target &&
      target.skills.piloting >= 2 &&
      !others.some((o) => o.skills.piloting >= 2),
  );
  const onlyEngineer = Boolean(
    target &&
      target.skills.mechanics >= 2 &&
      !others.some((o) => o.skills.mechanics >= 2),
  );

  let findersFee = 0;
  if (target) {
    const highestSkill = Math.max(...Object.values(target.skills));
    if ((target.careerXp ?? 0) >= 40 || highestSkill >= 4) {
      const skillBonus = Math.max(0, highestSkill - 3) * 4;
      const xpBonus = Math.min(6, Math.floor((target.careerXp ?? 0) / 20));
      findersFee = Math.max(10, Math.min(20, 10 + skillBonus + xpBonus));
    }
  }

  return {isLastCrew, onlyPilot, onlyEngineer, findersFee};
}

export function getMedicalTreatmentCost(member: CrewMember): number {
  const missingHpRatio = Math.max(
    0,
    (member.maxHp - member.hp) / Math.max(1, member.maxHp),
  );
  const stressFactor = member.stress >= 50 ? 3 : 0;
  return Math.round(
    STATION_SERVICE_PRICES.medicalBasePerCrew +
      missingHpRatio * STATION_SERVICE_PRICES.medicalPerMissingHpRatio +
      stressFactor,
  );
}

/**
 * Applies personality trait Loyalty reactions to tagged narrative event choices.
 */
export function applyChoiceMoralReactions(
  state: ExpeditionState,
  tags: ChoiceMoralTag[] | undefined,
  succeeded: boolean,
): string[] {
  if (!tags || tags.length === 0) return [];
  const chips: string[] = [];
  const living = getLivingCrew(state);

  let greedyCount = 0;
  let idealistUp = 0;
  let idealistDown = 0;
  let cautiousDown = 0;

  for (const member of living) {
    if (tags.includes('profitable') && hasPersonality(member, 'greedy')) {
      adjustCrewLoyalty(member, 8);
      greedyCount++;
    }
    if (tags.includes('forgo_profit') && hasPersonality(member, 'greedy')) {
      adjustCrewLoyalty(member, -6);
      greedyCount--;
    }
    if (
      (tags.includes('rescue') || tags.includes('diplomatic')) &&
      hasPersonality(member, 'idealist')
    ) {
      adjustCrewLoyalty(member, tags.includes('rescue') ? 8 : 6);
      idealistUp++;
    }
    if (tags.includes('cruel') && hasPersonality(member, 'idealist')) {
      adjustCrewLoyalty(member, -12);
      idealistDown++;
    }
    if (tags.includes('risky') && hasPersonality(member, 'cautious')) {
      adjustCrewLoyalty(member, succeeded ? -6 : -11);
      cautiousDown++;
    }
  }

  if (greedyCount > 0) chips.push('Greedy +8 Loyalty');
  else if (greedyCount < 0) chips.push('Greedy -6 Loyalty');
  if (idealistUp > 0) chips.push('Idealist +Loyalty');
  if (idealistDown > 0) chips.push('Idealist -12 Loyalty');
  if (cautiousDown > 0) chips.push('Cautious -Loyalty');

  return chips;
}

/**
 * Accepts a pending recruit offer (take aboard, take overcapacity, or swap out a current crew member).
 */
export function acceptRecruitOffer(
  prev: ExpeditionState,
  mode: 'take' | 'overcapacity' | 'swap',
  swapOutCrewId?: string,
): {next: ExpeditionState; ok: boolean; message: string} {
  const offer = prev.pendingRecruit;
  if (!offer) return {next: prev, ok: false, message: 'No active recruit offer'};

  const living = getLivingCrew(prev);
  const maxCap = getMaxCrewCapacity(prev);

  if (offer.hireCost > 0 && prev.resources.scrap < offer.hireCost) {
    return {next: prev, ok: false, message: 'Insufficient Scrap'};
  }
  if (mode === 'take' && living.length >= maxCap) {
    return {next: prev, ok: false, message: 'Crew capacity full'};
  }
  if (mode === 'overcapacity' && !canTakeOvercapacity(prev)) {
    return {next: prev, ok: false, message: 'Cannot exceed +1 Overcapacity'};
  }
  if (mode === 'swap' && !swapOutCrewId) {
    return {next: prev, ok: false, message: 'Select a crew member to swap'};
  }

  const next = cloneState(prev);
  const activeOffer = next.pendingRecruit!;
  const currentNode = next.map.nodes.find((n) => n.id === next.currentNodeId);

  if (activeOffer.hireCost > 0) {
    next.resources.scrap -= activeOffer.hireCost;
    if (next.cumulativeTotals) {
      next.cumulativeTotals.scrapSpent += activeOffer.hireCost;
    }
  }

  // Mark station offer hired if sourced from station
  if (activeOffer.stationOfferId) {
    const stOffer = next.stationRecruits.find(
      (o) => o.id === activeOffer.stationOfferId,
    );
    if (stOffer) stOffer.hired = true;
  }

  // Handle Swap: apply morale preview impacts and store left-behind record
  if (mode === 'swap' && swapOutCrewId) {
    const outIdx = next.crew.findIndex(
      (c) => c.id === swapOutCrewId && c.alive,
    );
    if (outIdx < 0) {
      return {next: prev, ok: false, message: 'Invalid swap target'};
    }
    const impacts = previewRemovalImpact(next, swapOutCrewId, 'swap');
    const swappedOut = next.crew[outIdx];

    for (const imp of impacts) {
      const m = next.crew.find((c) => c.id === imp.crewId);
      if (!m) continue;
      m.stress = Math.max(0, Math.min(100, m.stress + imp.stressDelta));
      adjustCrewLoyalty(m, imp.loyaltyDelta);
    }

    const friendIds = swappedOut.relationships
      .filter((r) => r.type === 'bond')
      .map((r) => r.targetId);

    next.leftBehindCrew.push({
      crew: cloneState(swappedOut),
      leftAtNodeName: currentNode?.name ?? 'Deep Space',
      leftAtSector: next.sector,
      leftAtTurn: next.turn,
      reason: 'swapped',
      reunited: false,
      formerFriendIds: friendIds,
    });

    // Remove swapped crew from active roster
    next.crew.splice(outIdx, 1);
    if (!Array.isArray(next.departedCrew)) next.departedCrew = [];
    next.departedCrew.push({
      id: swappedOut.id,
      name: swappedOut.name,
      species: swappedOut.species,
      sector: next.sector,
      reason: 'swapped',
      detail: `Swapped out at ${currentNode?.name ?? 'system'} for ${activeOffer.crew.name}.`,
    });

    appendCrewLog(
      next,
      'LEFT_BEHIND',
      swappedOut.name,
      `Left behind at ${currentNode?.name ?? 'system'} to make room for ${activeOffer.crew.name}.`,
    );
    next.logs.unshift(
      makeTermLog(
        next.turn,
        'amber',
        `Crew swap: ${swappedOut.name} left behind at ${currentNode?.name ?? 'system'}; ${activeOffer.crew.name} signed aboard.`,
      ),
    );
  }

  const incoming: CrewMember = {
    ...activeOffer.crew,
    alive: true,
    // Hidden trait stays hidden until revealed by background check OR triggered in transit!
    hiddenTraitRevealed: Boolean(activeOffer.crew.hiddenTraitRevealed),
  };

  // Update reunion record if rejoining
  if (activeOffer.reunionCrewId) {
    const rec = next.leftBehindCrew.find(
      (r) => r.crew.id === activeOffer.reunionCrewId,
    );
    if (rec) rec.reunited = true;
    appendCrewLog(
      next,
      'REUNITED',
      incoming.name,
      `Rejoined the vessel at ${currentNode?.name ?? 'system'}!`,
    );
  } else {
    appendCrewLog(
      next,
      'HIRED',
      incoming.name,
      activeOffer.hireCost > 0
        ? `Hired at ${currentNode?.name ?? 'station'} (-${activeOffer.hireCost} Scrap, wage ${incoming.wage}S/dock).`
        : `Joined aboard at ${currentNode?.name ?? 'system'} (wage ${incoming.wage}S/dock).`,
    );
  }

  next.crew.push(incoming);
  if (!next.crewStartSnapshots) next.crewStartSnapshots = {};
  if (!next.crewStartSnapshots[incoming.id]) {
    next.crewStartSnapshots[incoming.id] = {
      id: incoming.id,
      name: incoming.name,
      species: incoming.species,
      skills: {...incoming.skills},
      joinedSector: next.sector,
      joinedTurn: next.turn,
      hullBreachesSurvived: 0,
      signalsDecoded: 0,
      combatsWon: 0,
      heroicSaves: 0,
    };
  }
  next.pendingRecruit = null;
  next.stats.notableEvents.push(`Recruited ${incoming.name}`);

  if (mode === 'overcapacity') {
    next.logs.unshift(
      makeTermLog(
        next.turn,
        'amber',
        `OVERCAPACITY: ${incoming.name} boarded (${getLivingCrew(next).length}/${getMaxCrewCapacity(next)}). Cramped quarters (+6 Stress/jump & +25% Supply burn)!`,
      ),
    );
  } else if (mode === 'take') {
    next.logs.unshift(
      makeTermLog(
        next.turn,
        'emerald',
        `${incoming.name} (${incoming.species}) joined the crew!`,
      ),
    );
  }

  next.logs = next.logs.slice(0, 40);
  return {next, ok: true, message: `${incoming.name} joined the crew!`};
}

export function declineRecruitOffer(prev: ExpeditionState): ExpeditionState {
  if (!prev.pendingRecruit) return prev;
  const next = cloneState(prev);
  const offer = next.pendingRecruit!;
  next.pendingRecruit = null;

  if (offer.abandonIsCruel) {
    let idealistHits = 0;
    for (const c of getLivingCrew(next)) {
      if (hasPersonality(c, 'idealist')) {
        adjustCrewLoyalty(c, -12);
        idealistHits++;
      }
    }
    if (idealistHits > 0) {
      next.logs.unshift(
        makeTermLog(
          next.turn,
          'amber',
          `Left ${offer.crew.name} behind. Idealist crew lost -12 Loyalty.`,
        ),
      );
    }
  }
  return next;
}

// ============================================================================
// SPACE STATION SERVICES (PAYROLL, HIRE, DISMISS, TRAINING, MEDICAL & REST)
// ============================================================================

export function initializeStationVisit(
  state: ExpeditionState,
  stationNode: StarNode,
): void {
  const stType = stationNode.stationType ?? 'trade_hub';
  const existingNames = [
    ...state.crew.map((c) => c.name),
    ...state.leftBehindCrew.map((r) => r.crew.name),
  ];

  // Generate fresh 2-4 recruits & deterministic Weapons/Systems market stock for this visit
  state.stationServicesNodeId = stationNode.id;
  state.stationRecruits = generateStationRecruitPool(
    state.seed,
    state.sector,
    stationNode.id,
    state.turn,
    stType,
    existingNames,
  );
  state.stationMarketStock = generateStationMarketStock(
    state.seed,
    state.sector,
    stationNode.id,
    state.turn,
    stType,
  );
  // Ensure deterministic per-station commodity market & negotiation state (persisted across visits & saves)
  ensureStationMarketState(state, stationNode);

  // Check for Low-Loyalty Desertions (< 30) & Raise Demands on docking
  const rng = createRng(`${state.seed}:dock:${stationNode.id}:t${state.turn}`);
  const desertedNames: string[] = [];
  const raiseDemands: StationRaiseDemand[] = [];

  const living = getLivingCrew(state);
  // Voyage Difficulty may raise the desertion loyalty threshold (Advanced).
  const voyageDesertThreshold =
    getDifficultyProfile(state.voyageDifficulty).extras.crewDesertionLoyaltyThreshold;
  const desertThreshold = voyageDesertThreshold ?? 30;
  // Never desert the final living crew member
  for (let i = living.length - 1; i >= 0; i--) {
    const member = living[i];
    const currentLivingCount = getLivingCrew(state).length;
    if (member.loyalty < desertThreshold && currentLivingCount > 1) {
      const desertChance = member.loyalty < desertThreshold - 10 ? 0.72 : 0.42;
      if (rng.chance(desertChance)) {
        const idx = state.crew.findIndex((c) => c.id === member.id);
        if (idx >= 0) {
          const [deserter] = state.crew.splice(idx, 1);
          desertedNames.push(deserter.name);
          state.leftBehindCrew.push({
            crew: cloneState(deserter),
            leftAtNodeName: stationNode.name,
            leftAtSector: state.sector,
            leftAtTurn: state.turn,
            reason: 'deserted',
            reunited: false,
            formerFriendIds: deserter.relationships
              .filter((r) => r.type === 'bond')
              .map((r) => r.targetId),
          });
          if (!Array.isArray(state.departedCrew)) state.departedCrew = [];
          state.departedCrew.push({
            id: deserter.id,
            name: deserter.name,
            species: deserter.species,
            sector: state.sector,
            reason: 'deserted',
            detail: `Deserted at ${stationNode.name} (Loyalty ${deserter.loyalty}).`,
          });
          appendCrewLog(
            state,
            'DESERTED',
            deserter.name,
            `Deserted ship at ${stationNode.name} due to critically low Loyalty (${deserter.loyalty}).`,
          );
          state.logs.unshift(
            makeTermLog(
              state.turn,
              'crimson',
              `CREW DESERTION: ${deserter.name} packed their gear and left permanently at ${stationNode.name}!`,
            ),
          );
          continue;
        }
      }
      // Otherwise demand a Scrap raise
      raiseDemands.push({
        crewId: member.id,
        crewName: member.name,
        amount: Math.max(8, member.wage + rng.int(4, 7)),
        resolved: false,
      });
    }
  }

  // Hidden Trait Check on Station Dock: Thief skims Scrap; Wanted Criminal draws security fine
  for (const member of getLivingCrew(state)) {
    if (member.hiddenTrait === 'thief' && state.resources.scrap >= 5 && rng.chance(0.32)) {
      const stolen = Math.min(state.resources.scrap, rng.int(4, 8));
      state.resources.scrap -= stolen;
      member.hiddenTraitRevealed = true;
      state.logs.unshift(
        makeTermLog(
          state.turn,
          'crimson',
          `THEFT DETECTED: ${member.name} [THIEF] skimmed -${stolen} Scrap during docking inventory!`,
        ),
      );
    } else if (member.hiddenTrait === 'wanted_criminal' && rng.chance(0.38)) {
      member.hiddenTraitRevealed = true;
      if (state.resources.scrap >= 12) {
        const fine = Math.min(state.resources.scrap, rng.int(10, 16));
        state.resources.scrap -= fine;
        state.logs.unshift(
          makeTermLog(
            state.turn,
            'crimson',
            `STATION SECURITY ALERT: ${member.name} [WANTED CRIMINAL] flagged on docking scan — paid -${fine} Scrap bounty fine!`,
          ),
        );
      } else {
        state.activeEncounter = createEncounter(
          'corsair',
          state.sector,
          state.shipId,
          state.systems,
          state.seed,
          state.turn + 19,
          [{archetype: 'corsair', name: 'Bounty Hunter Skiff'}],
          `Bounty Claim on ${member.name}`,
          state.modularDesign,
          state.customShipName,
          state.voyageDifficulty,
        );
        state.logs.unshift(
          makeTermLog(
            state.turn,
            'crimson',
            `BOUNTY AMBUSH: A Corsair hunter tracked ${member.name} [WANTED CRIMINAL] to ${stationNode.name}!`,
          ),
        );
      }
    }
  }

  const totalWages = getLivingCrew(state).reduce((acc, c) => acc + (c.wage ?? 4), 0);
  state.stationPayroll = {
    nodeId: stationNode.id,
    turnArrived: state.turn,
    settled: totalWages === 0,
    paid: totalWages === 0,
    totalWages,
    raiseDemands,
    desertedNames,
  };
}

export function clearStationVisit(state: ExpeditionState): void {
  state.stationServicesNodeId = null;
  state.stationRecruits = [];
  state.stationPayroll = null;
  state.stationMarketStock = null;
  state.stationServicesOpen = false;
}

export function settleStationPayroll(
  prev: ExpeditionState,
  payWages: boolean,
): {next: ExpeditionState; ok: boolean} {
  const payroll = prev.stationPayroll;
  if (!payroll || payroll.settled) return {next: prev, ok: false};

  const next = cloneState(prev);
  const p = next.stationPayroll!;
  const living = getLivingCrew(next);

  if (payWages) {
    if (next.resources.scrap < p.totalWages) {
      return {next: prev, ok: false};
    }
    next.resources.scrap -= p.totalWages;
    if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += p.totalWages;
    p.settled = true;
    p.paid = true;
    for (const c of living) {
      adjustCrewLoyalty(c, 6);
    }
    next.logs.unshift(
      makeTermLog(
        next.turn,
        'emerald',
        `Crew Payroll settled (-${p.totalWages} Scrap). All living crew gained +6 Loyalty.`,
      ),
    );
  } else {
    p.settled = true;
    p.paid = false;
    for (const c of living) {
      const drop = hasPersonality(c, 'greedy') ? -22 : -15;
      adjustCrewLoyalty(c, drop);
      c.stress = Math.min(100, c.stress + 6);
    }
    next.logs.unshift(
      makeTermLog(
        next.turn,
        'crimson',
        'Crew went UNPAID at station! Loyalty dropped sharply (-15, Greedy -22) & +6 Stress.',
      ),
    );
  }
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true};
}

export function resolveRaiseDemand(
  prev: ExpeditionState,
  crewId: string,
  accept: boolean,
): {next: ExpeditionState; ok: boolean} {
  const payroll = prev.stationPayroll;
  if (!payroll) return {next: prev, ok: false};
  const targetDemand = payroll.raiseDemands.find(
    (d) => d.crewId === crewId && !d.resolved,
  );
  if (!targetDemand) return {next: prev, ok: false};
  if (accept && prev.resources.scrap < targetDemand.amount) {
    return {next: prev, ok: false};
  }

  const next = cloneState(prev);
  const demand = next.stationPayroll!.raiseDemands.find(
    (d) => d.crewId === crewId,
  );
  const member = next.crew.find((c) => c.id === crewId && c.alive);
  if (!demand || !member) return {next: prev, ok: false};
  demand.resolved = true;

  if (accept) {
    next.resources.scrap -= demand.amount;
    if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += demand.amount;
    member.wage = Math.min(14, member.wage + 1);
    adjustCrewLoyalty(member, 16);
    next.logs.unshift(
      makeTermLog(
        next.turn,
        'emerald',
        `Paid ${member.name}'s raise bonus (-${demand.amount} Scrap, +16 Loyalty).`,
      ),
    );
  } else {
    adjustCrewLoyalty(member, -10);
    member.stress = Math.min(100, member.stress + 6);
    next.logs.unshift(
      makeTermLog(
        next.turn,
        'amber',
        `Refused ${member.name}'s raise demand (-10 Loyalty). Desertion risk rising!`,
      ),
    );
  }
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true};
}

export function runRecruitBackgroundCheck(
  prev: ExpeditionState,
  offerId: string,
): {next: ExpeditionState; ok: boolean} {
  const check = canRunBackgroundCheck(prev);
  if (!check.canCheck) return {next: prev, ok: false};
  const target = prev.stationRecruits.find((o) => o.id === offerId);
  if (!target || target.backgroundChecked) return {next: prev, ok: false};

  const next = cloneState(prev);
  const offer = next.stationRecruits.find((o) => o.id === offerId);
  if (!offer) return {next: prev, ok: false};

  offer.backgroundChecked = true;
  offer.crew.hiddenTraitRevealed = true;

  const exposed = offer.crew.hiddenTrait
    ? `WARNING — exposed hidden trait: ${HIDDEN_TRAITS[offer.crew.hiddenTrait].label.toUpperCase()}!`
    : 'Record verified CLEAN.';
  next.logs.unshift(
    makeTermLog(
      next.turn,
      offer.crew.hiddenTrait ? 'crimson' : 'cyan',
      `Background Check (${check.checkerName?.split(' ')[0]}) on ${offer.crew.name}: ${exposed}`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true};
}

export function beginStationHire(
  prev: ExpeditionState,
  offerId: string,
): {next: ExpeditionState; ok: boolean; openedSwap: boolean} {
  const offer = prev.stationRecruits.find((o) => o.id === offerId && !o.hired);
  if (!offer || prev.resources.scrap < offer.hireCost) {
    return {next: prev, ok: false, openedSwap: false};
  }

  const living = getLivingCrew(prev);
  const maxCap = getMaxCrewCapacity(prev);
  const currentNode = prev.map.nodes.find((n) => n.id === prev.currentNodeId);
  const stDef = getStationTypeDef(currentNode?.stationType);

  const next = cloneState(prev);
  next.pendingRecruit = {
    crew: cloneState(offer.crew),
    source: 'station',
    title: `Station Contract: ${offer.crew.name}`,
    subtitle: `${stDef.name} // Hire Cost: ${offer.hireCost} Scrap`,
    hireCost: offer.hireCost,
    stationOfferId: offer.id,
    abandonIsCruel: false,
  };

  if (living.length < maxCap) {
    // Direct hire cleanly via acceptRecruitOffer
    const res = acceptRecruitOffer(next, 'take');
    return {next: res.next, ok: res.ok, openedSwap: false};
  }

  // Crew full -> open Swap / Temporary Overcapacity flow
  next.stationServicesOpen = false;
  return {next, ok: true, openedSwap: true};
}

export function dismissCrewAtStation(
  prev: ExpeditionState,
  crewId: string,
): {next: ExpeditionState; ok: boolean; findersFee: number} {
  const safety = getDismissSafetyInfo(prev, crewId);
  if (safety.isLastCrew) return {next: prev, ok: false, findersFee: 0};

  const next = cloneState(prev);
  const idx = next.crew.findIndex((c) => c.id === crewId && c.alive);
  if (idx < 0) return {next: prev, ok: false, findersFee: 0};

  const impacts = previewRemovalImpact(next, crewId, 'dismiss');
  for (const imp of impacts) {
    const m = next.crew.find((c) => c.id === imp.crewId);
    if (!m) continue;
    m.stress = Math.max(0, Math.min(100, m.stress + imp.stressDelta));
    adjustCrewLoyalty(m, imp.loyaltyDelta);
  }

  const [dismissed] = next.crew.splice(idx, 1);
  const currentNode = next.map.nodes.find((n) => n.id === next.currentNodeId);
  if (!Array.isArray(next.departedCrew)) next.departedCrew = [];
  next.departedCrew.push({
    id: dismissed.id,
    name: dismissed.name,
    species: dismissed.species,
    sector: next.sector,
    reason: 'dismissed',
    detail: `Safely discharged at ${currentNode?.name ?? 'station'}.`,
  });

  let feeText = '';
  if (safety.findersFee > 0) {
    next.resources.scrap += safety.findersFee;
    feeText = ` Signed on with another freighter and wired you a +${safety.findersFee} Scrap finder's fee!`;
  }

  appendCrewLog(
    next,
    'DISMISSED',
    dismissed.name,
    `Safely discharged at ${currentNode?.name ?? 'station'}.${feeText}`,
  );
  next.logs.unshift(
    makeTermLog(
      next.turn,
      safety.findersFee > 0 ? 'emerald' : 'cyan',
      `Dismissed ${dismissed.name} at ${currentNode?.name ?? 'station'}.${feeText}`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true, findersFee: safety.findersFee};
}

export function trainCrewAtStation(
  prev: ExpeditionState,
  crewId: string,
  skill: SkillKey,
): {next: ExpeditionState; ok: boolean} {
  const currentNode = prev.map.nodes.find((n) => n.id === prev.currentNodeId);
  const stType = currentNode?.stationType ?? 'trade_hub';
  const member = prev.crew.find((c) => c.id === crewId && c.alive);
  if (!member) return {next: prev, ok: false};

  const cap = getStationTrainingCap(stType, skill);
  const currentSkill = member.skills[skill];
  if (currentSkill >= cap || currentSkill >= 5) return {next: prev, ok: false};

  const targetLevel = currentSkill + 1;
  const scrapCost = getTrainingScrapCost(targetLevel);
  const supplyCost = getEffectiveSupplyCost(1, prev);

  if (
    prev.resources.scrap < scrapCost ||
    prev.resources.supplies < supplyCost
  ) {
    return {next: prev, ok: false};
  }

  const next = cloneState(prev);
  const target = next.crew.find((c) => c.id === crewId && c.alive)!;
  next.resources.scrap -= scrapCost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += scrapCost;
  next.resources.supplies -= supplyCost;
  next.turn += 1;

  target.skills[skill] = targetLevel;
  target.xp[skill] = 0;
  target.careerXp = (target.careerXp ?? 0) + 30;
  target.wage = computeCrewWage(target.skills, target.personalityTraits);
  adjustCrewLoyalty(target, 5);
  next.score += 65;

  appendCrewLog(
    next,
    'PROMOTED',
    target.name,
    `Trained ${SKILL_LABELS[skill]} to Lv.${targetLevel} at ${currentNode?.name ?? 'station'} (-${scrapCost}S, -${supplyCost} Sup).`,
  );
  next.logs.unshift(
    makeTermLog(
      next.turn,
      'emerald',
      `Training Complete: ${target.name} raised ${SKILL_LABELS[skill]} to Lv.${targetLevel} (+5 Loyalty, new wage ${target.wage}S).`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true};
}

export function treatCrewMedicalAtStation(
  prev: ExpeditionState,
  crewId: string,
): {next: ExpeditionState; ok: boolean} {
  const member = prev.crew.find((c) => c.id === crewId && c.alive);
  if (!member) return {next: prev, ok: false};
  if (member.hp >= member.maxHp && member.stress === 0) {
    return {next: prev, ok: false};
  }
  const cost = getMedicalTreatmentCost(member);
  if (prev.resources.scrap < cost) return {next: prev, ok: false};

  const next = cloneState(prev);
  const target = next.crew.find((c) => c.id === crewId && c.alive)!;
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  target.hp = target.maxHp;
  target.stress = Math.max(0, target.stress - 30);
  adjustCrewLoyalty(target, 4);

  next.logs.unshift(
    makeTermLog(
      next.turn,
      'emerald',
      `Station Medical: ${target.name} restored to full HP & -30 Stress (-${cost} Scrap).`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true};
}

export function takeShoreLeaveAtStation(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  const scrapCost = STATION_SERVICE_PRICES.shoreLeaveScrap;
  const supplyCost = getEffectiveSupplyCost(1, prev);
  if (
    prev.resources.scrap < scrapCost ||
    prev.resources.supplies < supplyCost
  ) {
    return {next: prev, ok: false};
  }

  const next = cloneState(prev);
  next.resources.scrap -= scrapCost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += scrapCost;
  next.resources.supplies -= supplyCost;
  next.turn += 1;

  for (const c of getLivingCrew(next)) {
    c.stress = Math.max(0, c.stress - 25);
    adjustCrewLoyalty(c, 12);
  }
  next.score += 50;
  next.logs.unshift(
    makeTermLog(
      next.turn,
      'emerald',
      `Shore Leave complete (-${scrapCost} Scrap, -${supplyCost} Supplies): Entire crew -25 Stress & +12 Loyalty!`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true};
}

export function cureCrewQuirkAtStation(
  prev: ExpeditionState,
  crewId: string,
  quirk: CrewQuirk,
): {next: ExpeditionState; ok: boolean} {
  const cost = STATION_SERVICE_PRICES.quirkTherapyScrap;
  const member = prev.crew.find((c) => c.id === crewId && c.alive);
  if (!member || !member.quirks.includes(quirk) || prev.resources.scrap < cost) {
    return {next: prev, ok: false};
  }

  const next = cloneState(prev);
  const target = next.crew.find((c) => c.id === crewId && c.alive)!;
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  target.quirks = target.quirks.filter((q) => q !== quirk);
  target.stress = Math.max(0, target.stress - 18);
  adjustCrewLoyalty(target, 6);

  next.logs.unshift(
    makeTermLog(
      next.turn,
      'emerald',
      `Quirk Therapy (-${cost} Scrap): ${target.name} cured of ${QUIRK_META[quirk].label}!`,
    ),
  );
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true};
}

// ============================================================================
// PER-JUMP CREW TRAITS, OVERCAPACITY, LOYALTY & HIDDEN TRAITS
// ============================================================================

export function applyJumpCrewDynamics(
  state: ExpeditionState,
  edge: WormholeEdge,
  targetNode: StarNode,
): {tookDamage: boolean} {
  let tookDamage = false;
  const living = getLivingCrew(state);
  const isSafeJump = edge.hazard === 'none';

  // 1. Temporary Overcapacity cramped stress (+6 per jump)
  if (isOvercapacity(state)) {
    for (const c of living) {
      c.stress = Math.min(100, c.stress + 6);
    }
    state.logs.unshift(
      makeTermLog(
        state.turn,
        'amber',
        `Cramped Quarters (Overcapacity ${living.length}/${getMaxCrewCapacity(state)}): +6 Stress & +25% Supply burn.`,
      ),
    );
  }

  // 2. Optimist (-2 stress/jump for self & crewmates sharing same station)
  const optimistStations = new Set(
    living
      .filter((c) => hasPersonality(c, 'optimist') && c.station !== 'unassigned')
      .map((c) => c.station),
  );
  for (const c of living) {
    if (
      hasPersonality(c, 'optimist') ||
      (c.station !== 'unassigned' && optimistStations.has(c.station))
    ) {
      c.stress = Math.max(0, c.stress - 2);
    }

    // 3. Cautious gets extra calm on safe jumps
    if (isSafeJump && hasPersonality(c, 'cautious')) {
      c.stress = Math.max(0, c.stress - 3);
    }

    // 4. Loyalty rises +2 when staffing a ship station matching their strength
    const stMeta = STATION_META[c.station];
    if (stMeta.skill) {
      const topVal = Math.max(...Object.values(c.skills));
      if (c.skills[stMeta.skill] >= 3 || c.skills[stMeta.skill] === topVal) {
        adjustCrewLoyalty(c, 2);
      }
    }

    // 5. High stress (>= 75) erodes Loyalty -3 per jump
    if (c.stress >= 75) {
      adjustCrewLoyalty(c, -3);
    }
  }

  // 6. Hothead clashes slightly faster with Cautious/Idealist crew on stressful ships
  const hotheads = living.filter((c) => hasPersonality(c, 'hothead'));
  if (hotheads.length > 0 && !isSafeJump) {
    for (const hh of hotheads) {
      hh.stress = Math.min(100, hh.stress + 2);
      const foil = living.find(
        (other) =>
          other.id !== hh.id &&
          (hasPersonality(other, 'cautious') ||
            hasPersonality(other, 'idealist')),
      );
      if (foil && !hasPersonality(foil, 'loner')) {
        foil.stress = Math.min(100, foil.stress + 2);
      }
    }
  }

  // 7. Hidden Negative Traits in transit
  const rng = createRng(
    `${state.seed}:htrait:t${state.turn}:${targetNode.id}`,
  );
  for (const c of living) {
    if (!c.hiddenTrait) continue;
    if (
      c.hiddenTrait === 'thief' &&
      state.resources.scrap >= 5 &&
      rng.chance(0.18)
    ) {
      const skimmed = Math.min(state.resources.scrap, rng.int(4, 8));
      state.resources.scrap -= skimmed;
      c.hiddenTraitRevealed = true;
      state.logs.unshift(
        makeTermLog(
          state.turn,
          'crimson',
          `SCRAP MISSING: Caught ${c.name} [THIEF] skimming -${skimmed} Scrap from cargo stores!`,
        ),
      );
    } else if (c.hiddenTrait === 'saboteur' && rng.chance(0.17)) {
      const wear = rng.int(1, 2);
      state.resources.hull = Math.max(0, state.resources.hull - wear);
      tookDamage = true;
      c.hiddenTraitRevealed = true;
      state.logs.unshift(
        makeTermLog(
          state.turn,
          'crimson',
          `SABOTAGE: ${c.name} [SABOTEUR] triggered a conduit glitch (-${wear} Hull)! Dismiss at a station!`,
        ),
      );
    } else if (
      c.hiddenTrait === 'wanted_criminal' &&
      targetNode.type === 'star' &&
      !state.activeEncounter &&
      rng.chance(0.2)
    ) {
      c.hiddenTraitRevealed = true;
      state.activeEncounter = createEncounter(
        'corsair',
        state.sector,
        state.shipId,
        state.systems,
        state.seed,
        state.turn + 31,
        [{archetype: 'corsair', name: 'Corsair Bounty Hunter'}],
        `Bounty Hunter Seeking ${c.name}`,
        state.modularDesign,
        state.customShipName,
        state.voyageDifficulty,
      );
      state.logs.unshift(
        makeTermLog(
          state.turn,
          'crimson',
          `BOUNTY INTERCEPT: Corsair hunters tracked ${c.name} [WANTED CRIMINAL] along the trade lane!`,
        ),
      );
    }
  }

  return {tookDamage};
}

// ============================================================================
// LEFT-BEHIND REUNION EVENT GENERATOR (3 SEEDED OUTCOMES)
// ============================================================================

export function maybeBuildLeftBehindReunionEvent(
  state: ExpeditionState,
  targetNode: StarNode,
): NarrativeEvent | null {
  if (
    targetNode.type !== 'station' &&
    targetNode.type !== 'derelict' &&
    targetNode.type !== 'planet' &&
    targetNode.type !== 'empty'
  ) {
    return null;
  }

  const eligible = (state.leftBehindCrew ?? []).filter(
    (r) => !r.reunited && state.turn - r.leftAtTurn >= 2,
  );
  if (eligible.length === 0) return null;

  const rng = createRng(
    `${state.seed}:reunion:s${state.sector}:t${state.turn}:${targetNode.id}`,
  );
  const triggerChance = targetNode.type === 'station' ? 0.45 : 0.3;
  if (!rng.chance(triggerChance)) return null;

  const record = rng.pick(eligible);
  const former = record.crew;
  const outcomeRoll = rng.next();

  // Outcome 1: Grateful (survived, offers salvage/map intel or asks to rejoin)
  if (outcomeRoll < 0.4) {
    return {
      id: `reunion_grateful_${former.id}_${state.turn}`,
      title: `Familiar Transponder: ${former.name}`,
      subtitle: `Left-Behind Reunion // Former Crewmate`,
      systemTypes: [targetNode.type],
      artKey: 'ship',
      allowCloakSlip: false,
      body: `A battered shuttle flashes an old Driftline recognition code! It’s ${former.name} (${former.species}), whom you left behind at ${record.leftAtNodeName}. Against the odds they patched a drift skiff together and tracked your wake—grateful to see a friendly hull, they offer salvaged charts or ask to rejoin your crew.`,
      choices: [
        {
          id: 'reunion_rejoin',
          label: `Welcome ${former.name} Back Aboard`,
          description: 'Review their dossier and re-add them to your roster.',
          tags: ['rescue'],
          reunionCrewId: former.id,
          reunionOutcome: 'rejoin',
          successText: `${former.name} grins over comms and docks cleanly, sharing spare fuel cells as they step aboard!`,
          successDelta: {fuel: 2, stress: -8, score: 180},
        },
        {
          id: 'reunion_take_intel',
          label: 'Accept Their Salvage & Map Intel Only',
          description:
            'Part on warm terms while receiving scrap, map reveals, and exit intel.',
          tags: ['diplomatic'],
          reunionCrewId: former.id,
          successText: `${former.name} beams over their compiled wormhole charts and a crate of salvaged alloy before wishing you fair drift.`,
          successDelta: {
            scrap: 20,
            revealRadius: 680,
            exitHint: 'narrow_zone',
            stress: -6,
            score: 170,
          },
        },
      ],
    };
  }

  // Outcome 2: Bitter (demands scrap restitution or leads a hostile shakedown)
  if (outcomeRoll < 0.75) {
    const demand = 14 + state.sector * 3;
    return {
      id: `reunion_bitter_${former.id}_${state.turn}`,
      title: `Unsettled Score: ${former.name}`,
      subtitle: `Left-Behind Reunion // Hostile Intercept`,
      systemTypes: [targetNode.type],
      artKey: 'corsair',
      allowCloakSlip: true,
      body: `An armed scavenger skiff cuts across your bow—and ${former.name}’s face fills your comms screen, eyes cold. “Remember ${record.leftAtNodeName}?” they snap. Having survived with Rift Corsair salvagers, they demand ${demand} Scrap in severance restitution—or they’ll take it off your hull.`,
      choices: [
        {
          id: 'reunion_pay_restitution',
          label: `Pay ${demand} Scrap Severance Restitution`,
          description: 'Settle the debt cleanly and avoid bloodshed.',
          tags: ['diplomatic'],
          reunionCrewId: former.id,
          reunionOutcome: 'restitution',
          cost: {scrap: demand},
          successText: `${former.name} confirms the alloy transfer with a curt nod and clears your flight lane without firing a shot.`,
          successDelta: {stress: -3, score: 90},
        },
        {
          id: 'reunion_apologize_diplomacy',
          label: 'Appeal to Shared History (Diplomacy)',
          description: 'De-escalate the confrontation without paying scrap.',
          tags: ['diplomatic'],
          reunionCrewId: former.id,
          skillCheck: {skill: 'diplomacy', difficulty: 3},
          successText: `Tempers cool over open comms. ${former.name} lowers weapons, accepts your apology, and peels away quietly.`,
          successDelta: {stress: -5, score: 175, grantXpSkill: 'diplomacy'},
          failText: `“Save the speeches!” ${former.name} powers weapons and signals their skiff forward!`,
          failDelta: {stress: 8},
          triggersEncounter: 'corsair',
          encounterTitle: `${former.name}’s Shakedown Skiff`,
          encounterEnemies: [
            {archetype: 'corsair', name: `${former.name}'s Raider Skiff`},
          ],
        },
        {
          id: 'reunion_refuse_fight',
          label: 'Refuse & Raise Deflectors',
          description: `Meet ${former.name}’s shakedown skiff in tactical combat.`,
          tags: ['risky'],
          reunionCrewId: former.id,
          successText: `${former.name} locks plasma cannons onto your prow—weapons free!`,
          successDelta: {score: 60},
          triggersEncounter: 'corsair',
          encounterTitle: `${former.name}’s Shakedown Skiff`,
          encounterEnemies: [
            {archetype: 'corsair', name: `${former.name}'s Raider Skiff`},
          ],
        },
      ],
    };
  }

  // Outcome 3: Lost / Wreckage (recover distress log & gear; former friends suffer heavy stress/loyalty hit)
  return {
    id: `reunion_wreckage_${former.id}_${state.turn}`,
    title: `Silent Beacon: ${former.name}’s Pod`,
    subtitle: `Left-Behind Reunion // Wreckage Recovery`,
    systemTypes: [targetNode.type],
    artKey: 'derelict',
    allowCloakSlip: false,
    body: `Your sensors catch a faint distress chime bouncing off a fractured ice ridge. Grappling the battered escape hull closer, your crew recognizes the stenciled callsign of ${former.name}, left behind at ${record.leftAtNodeName}. The life-support tank ran dry cycles ago—only their final log spool and kit remain.`,
    choices: [
      {
        id: 'reunion_recover_wreck',
        label: 'Recover Distress Log & Salvage Kit',
        description:
          'Hold a quiet vigil and bring aboard their salvaged gear (+16 Scrap, +1 Probe). Former friends take heavy grief.',
        tags: ['rescue'],
        reunionCrewId: former.id,
        reunionOutcome: 'wreckage',
        successText: `The bridge falls hushed as ${former.name}’s final telemetry spool plays out. You stow their intact probe and alloy kit in solemn silence.`,
        successDelta: {scrap: 16, probes: 1, stress: 6, score: 130},
      },
    ],
  };
}

export function describePersonalityTrait(
  id: CrewMember['personalityTraits'][number],
): string {
  return PERSONALITY_TRAITS[id]?.summary ?? '';
}
