import {
  ActiveHackState,
  CIPHER_BUFFER_TIERS,
  computeHackStatsForCrew,
  CONTAINER_DIFFICULTY_SPECS,
  createActiveHackState,
  createInitialHackingHardware,
  getShipBaseHackProfile,
  HACKING_MODULE_COSTS,
  HACKING_SPECIAL_PRICES,
  HackUtilityId,
  SIGNAL_SPIKE_TIERS,
} from '../src/data/hacking';
import {pickUnownedLoreEntry} from '../src/data/loreCodex';
import {getDifficultyProfile} from '../src/data/difficulty';
import {
  ALIEN_ARTIFACT_CATALOG,
  getRelicCargoSellPrice,
  RELIC_SITE_TYPES,
  RelicCargoItem,
  RelicSiteNodeData,
  TRADE_GOODS_CATALOG,
} from '../src/data/relicSites';
import {
  createWeaponInstance,
  EXOTIC_WEAPON_IDS,
  getWeaponDef,
  WEAPON_MOD_LIST,
} from '../src/data/weapons';
import {createEncounter, SKILL_LABELS} from './data';
import {applyExitHintEffect, getPoweredSensorLevel} from './exitSignal';
import {createRng} from './prng';
import {
  addDroneToShip,
  adjustSystemPower,
  ensureAmmoCapacityForWeapon,
  findAvailableDroneByRole,
  getReactorBreakdown,
  reconcilePowerAllocation,
} from './reactorAndWeapons';
import {
  applyCrewStressAndQuirks,
  evaluateDefeatCondition,
  grantCrewXp,
  initializeEncounterCombatState,
  revealAroundNode,
} from './simulation';
import {appendTimeline, revealSectorShipyard} from './tesseraAndExtended';
import {
  CrewMember,
  ExpeditionState,
  LogEntry,
  StarNode,
  StationHackingStock,
  StationTypeId,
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

export function getSensorsScienceOfficer(state: ExpeditionState): CrewMember | null {
  const ops = state.crew.filter((c) => c.alive && c.station === 'sensors');
  if (ops.length === 0) return null;
  return ops.sort((a, b) => b.skills.science - a.skills.science)[0];
}

export function getBestDefaultHacker(state: ExpeditionState): CrewMember | null {
  const living = state.crew.filter((c) => c.alive);
  if (living.length === 0) return null;
  if (state.selectedHackerCrewId) {
    const existing = living.find((c) => c.id === state.selectedHackerCrewId);
    if (existing) return existing;
  }
  return [...living].sort((a, b) => {
    const sa = computeHackStatsForCrew(state, a);
    const sb = computeHackStatsForCrew(state, b);
    return sb.totalPower * 2 + sb.totalIntegrity - (sa.totalPower * 2 + sa.totalIntegrity);
  })[0];
}

export function getEffectiveGuardianThreshold(
  state: ExpeditionState,
  site: RelicSiteNodeData,
): number {
  const shipProf = getShipBaseHackProfile(state.shipId, state.modularDesign);
  return site.baseGuardianThreshold + shipProf.extraSafeContainerAttempts;
}

/**
 * Automatic Relic Site detection when arriving nearby or probing a system.
 * Higher Sensors level + Science crew assigned to Sensors widen detection radius & chance.
 */
export function scanForNearbyRelicSites(
  state: ExpeditionState,
  centerNodeId: string,
  fromProbe = false,
): {discoveredNodes: StarNode[]} {
  const center = state.map.nodes.find((n) => n.id === centerNodeId);
  if (!center) return {discoveredNodes: []};

  const sensorsLvl = getPoweredSensorLevel(state);
  const sensorOfficer = getSensorsScienceOfficer(state);
  const sci = sensorOfficer?.skills.science ?? 0;

  const precisionBoost =
    state.shipId === 'shardwing' && state.activeStance === 'precision' ? 1 : 0;
  const halcyonBoost = state.shipId === 'halcyon' ? 1 : 0;
  const hasStealthDrone = Boolean(findAvailableDroneByRole(state, 'stealth'));
  // Detection radius scales from ~290px (Lv.1) up to ~860px (Lv.5 + Science 5 + Stealth Drone)
  const radius =
    (fromProbe ? 340 : 270) +
    Math.max(0, sensorsLvl - 1 + precisionBoost + halcyonBoost) * 95 +
    sci * 42 +
    (hasStealthDrone ? 180 : 0) +
    (state.shipId === 'specter' ||
    state.shipId === 'halcyon' ||
    (state.shipId === 'tessera' && state.modularDesign?.electronics === 'oracle')
      ? 120
      : 0);

  const baseChance = Math.min(
    1,
    (fromProbe ? 0.65 : 0.42) +
      (sensorsLvl + precisionBoost + halcyonBoost) * 0.12 +
      sci * 0.09 +
      (hasStealthDrone ? 0.35 : 0),
  );

  // Stealth Drone covert sweep also exposes nearby hidden Old Navy Shipyards & hidden links!
  if (hasStealthDrone) {
    for (const node of state.map.nodes) {
      if (
        node.type === 'shipyard' &&
        (node.visibility === 'hidden' || node.visibility === 'rumored')
      ) {
        const dist = Math.hypot(node.x - center.x, node.y - center.y);
        if (dist <= radius * 1.15) {
          node.visibility = 'scanned';
          state.logs.unshift(
            makeLog(
              state.turn,
              'cyan',
              `STEALTH DRONE RECON: Uncovered hidden Old Navy Shipyard at ${node.name}!`,
            ),
          );
        }
      }
    }
  }

  const discoveredNodes: StarNode[] = [];
  const rng = createRng(
    `${state.seed}:relicscan:s${state.sector}:t${state.turn}:${centerNodeId}:${fromProbe ? 'p' : 'a'}`,
  );

  for (const node of state.map.nodes) {
    if (!node.relicSite || node.relicSite.discovered) continue;
    const dist = Math.hypot(node.x - center.x, node.y - center.y);
    const isDirectHit = node.id === centerNodeId;
    if (!isDirectHit && dist > radius) continue;

    // Direct arrival or probe on the node always detects it! Nearby systems roll sensor chance.
    if (isDirectHit || rng.chance(baseChance)) {
      node.relicSite.discovered = true;
      if (node.visibility === 'hidden' || node.visibility === 'rumored') {
        node.visibility = 'scanned';
      }
      discoveredNodes.push(node);
      state.stats.relicSitesFound = (state.stats.relicSitesFound ?? 0) + 1;
      state.score += 65;

      const siteDef = RELIC_SITE_TYPES[node.relicSite.siteType];
      state.logs.unshift(
        makeLog(
          state.turn,
          'cyan',
          `RELIC SITE DETECTED at ${node.name}: ${siteDef.name} (${node.relicSite.containers.length} sealed containers)!`,
        ),
      );
      appendTimeline(
        state,
        'relic',
        `Discovered ${siteDef.name} at ${node.name}`,
        `Sensors uncovered a hidden ${siteDef.name} containing ${node.relicSite.containers.length} encrypted vaults in Sector ${state.sector}.`,
      );
    }
  }

  return {discoveredNodes};
}

/**
 * Manual "Deep Scan" action on a revealed system (or current system).
 * Guaranteed to expose a hidden Relic Site on the selected system or nearby within sensor range.
 */
export function deepScanSystemForRelics(
  prev: ExpeditionState,
  targetNodeId: string,
): {next: ExpeditionState; foundCount: number; message: string} {
  const target = prev.map.nodes.find((n) => n.id === targetNodeId);
  if (!target || target.visibility === 'hidden' || target.visibility === 'rumored') {
    return {next: prev, foundCount: 0, message: 'System must be scanned first.'};
  }
  const sensorsLvl = getPoweredSensorLevel(prev);
  if (sensorsLvl <= 0) {
    return {next: prev, foundCount: 0, message: 'Sensors unpowered (0 PWR)!'};
  }

  const next = cloneState(prev);
  const nextTarget = next.map.nodes.find((n) => n.id === targetNodeId)!;
  const sensorOfficer = getSensorsScienceOfficer(next);
  const sci = sensorOfficer?.skills.science ?? 0;
  const precisionBoost =
    next.shipId === 'shardwing' && next.activeStance === 'precision' ? 1 : 0;
  const sweepRadius = 260 + (sensorsLvl + precisionBoost) * 85 + sci * 45;

  let foundCount = 0;
  for (const node of next.map.nodes) {
    if (!node.relicSite || node.relicSite.discovered) continue;
    const dist = Math.hypot(node.x - nextTarget.x, node.y - nextTarget.y);
    if (node.id === nextTarget.id || dist <= sweepRadius) {
      node.relicSite.discovered = true;
      if (node.visibility === 'hidden' || node.visibility === 'rumored') {
        node.visibility = 'scanned';
      }
      foundCount++;
      next.stats.relicSitesFound = (next.stats.relicSitesFound ?? 0) + 1;
      next.score += 65;
      const siteDef = RELIC_SITE_TYPES[node.relicSite.siteType];
      next.logs.unshift(
        makeLog(
          next.turn,
          'emerald',
          `DEEP SCAN HIT! Uncovered ${siteDef.name} at ${node.name} (${node.relicSite.containers.length} containers)!`,
        ),
      );
      appendTimeline(
        next,
        'relic',
        `Deep Scan uncovered ${siteDef.name}`,
        `Active Deep Scan around ${nextTarget.name} pinpointed ${siteDef.name} at ${node.name}.`,
      );
    }
  }

  if (nextTarget.relicSite) {
    nextTarget.relicSite.deepScannedAttempted = true;
  } else {
    // Mark tagless scan attempt via note-safe flag? Store in logs so player gets crisp feedback
  }

  if (foundCount === 0) {
    const msg = `Deep Scan around ${nextTarget.name} (Range ${Math.round(sweepRadius)}u, SNS Lv.${sensorsLvl}${sci > 0 ? ` + Sci ${sci}` : ''}): No hidden Relic Sites detected in range.`;
    next.logs.unshift(makeLog(next.turn, 'info', msg));
    next.logs = next.logs.slice(0, 40);
    return {next, foundCount: 0, message: msg};
  }

  if (nextTarget.id === next.currentNodeId && nextTarget.relicSite?.discovered) {
    next.activeRelicSiteNodeId = nextTarget.id;
  }
  next.logs = next.logs.slice(0, 40);
  return {
    next,
    foundCount,
    message: `Deep Scan located ${foundCount} hidden Relic Site${foundCount > 1 ? 's' : ''}!`,
  };
}

/**
 * Smooth 1-tap Analyzer/Intrusion Power toggle inside the Relic Site Console.
 * Outside combat, if no Reserve Power is free, automatically borrows 1 PWR from Weapons (or Lab/Medbay).
 */
export function quickToggleHackingPower(
  prev: ExpeditionState,
  system: 'signal_spike' | 'cipher_buffer',
): {next: ExpeditionState; changed: boolean} {
  const hw = prev.hacking ?? createInitialHackingHardware();
  if (system === 'signal_spike' && hw.signalSpikeTier <= 0) {
    return {next: prev, changed: false};
  }
  if (system === 'cipher_buffer' && hw.cipherBufferTier <= 0) {
    return {next: prev, changed: false};
  }

  const cur = prev.powerAllocation?.[system] ?? 0;
  if (cur >= 1) {
    return adjustSystemPower(prev, system, -1);
  }

  const bd = getReactorBreakdown(prev);
  if (bd.availablePower >= 1) {
    return adjustSystemPower(prev, system, 1);
  }

  // Outside combat: borrow 1 Power cleanly from Weapons -> Lab -> Medbay -> Shields -> Engines
  const borrowOrder: Array<'weapons' | 'lab' | 'medbay' | 'shields' | 'engines'> = [
    'weapons',
    'lab',
    'medbay',
    'shields',
    'engines',
  ];
  for (const donor of borrowOrder) {
    if ((prev.powerAllocation?.[donor] ?? 0) >= 1) {
      const freed = adjustSystemPower(prev, donor, -1);
      if (freed.changed) {
        return adjustSystemPower(freed.next, system, 1);
      }
    }
  }
  return {next: prev, changed: false};
}

/**
 * Starts a full-screen Hex-Grid Hacking session for a container at the active Relic Site.
 */
export function launchRelicContainerHack(
  prev: ExpeditionState,
  containerId: string,
  deployHackingDrone = false,
): {next: ExpeditionState; launched: boolean} {
  const siteNodeId = prev.activeRelicSiteNodeId ?? prev.currentNodeId;
  const node = prev.map.nodes.find((n) => n.id === siteNodeId);
  const site = node?.relicSite;
  if (!node || !site || !site.discovered) {
    return {next: prev, launched: false};
  }
  const container = site.containers.find(
    (c) => c.id === containerId && c.status === 'locked',
  );
  if (!container) return {next: prev, launched: false};

  const hacker = getBestDefaultHacker(prev);
  if (!hacker) return {next: prev, launched: false};

  const next = cloneState(prev);
  next.selectedHackerCrewId = hacker.id;
  if (!next.hacking) next.hacking = createInitialHackingHardware();

  const stats = computeHackStatsForCrew(next, hacker);

  // Consume 1 Utility Preloader charge if armed & available
  let preloadedUtil = stats.usesPreloaderUtility;
  if (preloadedUtil && next.hacking.preloaderCharges > 0) {
    next.hacking.preloaderCharges = Math.max(0, next.hacking.preloaderCharges - 1);
  } else {
    preloadedUtil = null;
  }

  // Hacking Drone support: deploy immediately for 1 Drone Part OR allow launching mid-hack!
  const carriedHackingDrone = findAvailableDroneByRole(next, 'hacking');
  let hackingDroneActive = false;
  let hackingDroneAvailable = false;
  if (carriedHackingDrone && next.resources.droneParts >= 1) {
    if (deployHackingDrone) {
      next.resources.droneParts = Math.max(0, next.resources.droneParts - 1);
      hackingDroneActive = true;
    } else {
      hackingDroneAvailable = true;
    }
  }

  const voyageProfile = getDifficultyProfile(next.voyageDifficulty);
  const hack = createActiveHackState({
    seed: `${next.seed}:hack:s${next.sector}:t${next.turn}:${container.id}`,
    difficulty: container.difficulty,
    sector: next.sector,
    containerName: container.name,
    basePower: stats.totalPower,
    maxIntegrity: stats.totalIntegrity,
    maxUtilitySlots: stats.maxUtilitySlots,
    isPractice: false,
    siteNodeId: node.id,
    containerId: container.id,
    hackerCrewId: hacker.id,
    hackerName: hacker.name,
    startsWithRandomUtility: stats.startsWithRandomUtility,
    startsWithMethodicalEcho: stats.startsWithMethodicalEcho,
    revealsHiddenDefenseAtStart: stats.revealsHiddenDefenseAtStart,
    preloadedUtility: preloadedUtil,
    hasAncientKey: stats.hasAncientKey,
    hackingDroneActive,
    hackingDroneAvailable,
    hackDefenseMult: voyageProfile.hackDefenseMult,
    hackVirusMult: voyageProfile.hackVirusMult,
  });

  next.activeHack = hack;
  next.pendingRelicOutcome = null;
  return {next, launched: true};
}

/**
 * Resolves a completed (Victory or Failed/Aborted) live container hack:
 * - Rolls rich site-weighted loot, Lore Codex fragments, Blueprint fragments, Science XP, Run Recap logging
 * - Applies failure backlash if failed/aborted
 * - Evaluates Relic Site Guardian alert threshold (Wraith +1 safe attempt!)
 */
export function resolveCompletedRelicHack(
  prev: ExpeditionState,
  finishedHack: ActiveHackState,
  ownedLoreIds: string[],
): {
  next: ExpeditionState;
  tookDamage: boolean;
  blueprintReward: 'full' | 'fragment' | null;
  newLoreEntryId: string | null;
  defeatReason: string | null;
} {
  const next = cloneState(prev);
  next.activeHack = null;

  const siteNode = next.map.nodes.find((n) => n.id === finishedHack.siteNodeId);
  const site = siteNode?.relicSite;
  const container = site?.containers.find(
    (c) => c.id === finishedHack.containerId,
  );
  if (!siteNode || !site || !container) {
    return {
      next,
      tookDamage: false,
      blueprintReward: null,
      newLoreEntryId: null,
      defeatReason: null,
    };
  }

  const siteDef = RELIC_SITE_TYPES[site.siteType];
  const diffSpec = CONTAINER_DIFFICULTY_SPECS[container.difficulty];
  const hacker =
    next.crew.find((c) => c.id === finishedHack.hackerCrewId && c.alive) ??
    getBestDefaultHacker(next);
  const rng = createRng(
    `${next.seed}:relicloot:s${next.sector}:t${next.turn}:${container.id}:${finishedHack.status}`,
  );

  let tookDamage = false;
  let blueprintReward: 'full' | 'fragment' | null = null;
  let newLoreEntryId: string | null = null;
  const lootChips: string[] = [];
  let summaryText = '';

  site.attemptsMade += 1;

  if (finishedHack.status === 'victory') {
    container.status = 'cracked';
    next.stats.containersCracked = (next.stats.containersCracked ?? 0) + 1;
    const scoreGain = diffSpec.scoreBonus;
    next.score += scoreGain;
    lootChips.push(`+${scoreGain} Pts`);

    // 1. Scrap (+ any Data Cache bonus scrap collected on grid)
    const diffMult =
      container.difficulty === 'easy'
        ? 1.0
        : container.difficulty === 'medium'
          ? 1.45
          : container.difficulty === 'hard'
            ? 2.0
            : 2.7;
    const baseScrap =
      Math.round(rng.int(10, 18) * diffMult) +
      next.sector * 3 +
      finishedHack.bonusScrapCollected;
    next.resources.scrap += baseScrap;
    lootChips.push(`+${baseScrap} Scrap`);

    // 2. Bonus Map Intel from Data Caches on grid
    if (finishedHack.bonusIntelCollected > 0) {
      const rev = revealAroundNode(next, siteNode.id, 520, true);
      next.stats.wormholesMapped += rev.revealedEdges;
      lootChips.push(
        `Cache Intel (+${rev.revealedNodes} Sys / +${rev.revealedEdges} Links)`,
      );
    }

    // 3. Site-Weighted Resources, Ordnance, Cargo & Special Drops
    if (!Array.isArray(next.relicCargo)) next.relicCargo = [];

    const addCargo = (kind: 'trade_goods' | 'alien_artifact') => {
      const catalog =
        kind === 'alien_artifact'
          ? ALIEN_ARTIFACT_CATALOG
          : TRADE_GOODS_CATALOG;
      const tmpl = rng.pick(catalog);
      const item: RelicCargoItem = {
        id: `rcg_${next.turn}_${rng.int(1000, 9999)}`,
        name: tmpl.name,
        kind,
        baseValue: tmpl.baseValue,
        description: tmpl.description,
      };
      next.relicCargo.push(item);
      lootChips.push(
        `${kind === 'alien_artifact' ? '★ Artifact' : 'Cargo'}: ${item.name} (${item.baseValue}S${kind === 'alien_artifact' ? ' / +50% Sci Stn' : ''})`,
      );
    };

    const grantMapData = () => {
      const roll = rng.next();
      if (roll < 0.35) {
        const sy = revealSectorShipyard(next);
        if (sy.revealed) {
          lootChips.push(`Map Data: Revealed ${sy.nodeName ?? 'Old Navy Shipyard'}!`);
          return;
        }
      }
      if (roll < 0.65) {
        const hint = applyExitHintEffect(
          next,
          container.difficulty === 'ancient' ? 'pinpoint_exit' : 'reveal_direction',
        );
        lootChips.push(`Map Data: ${hint.chipText}`);
        return;
      }
      // Reveal hidden Relic Site or wide star chart radius
      const hiddenRelic = next.map.nodes.find(
        (n) => n.relicSite && !n.relicSite.discovered,
      );
      if (hiddenRelic && hiddenRelic.relicSite) {
        hiddenRelic.relicSite.discovered = true;
        if (hiddenRelic.visibility === 'hidden' || hiddenRelic.visibility === 'rumored') {
          hiddenRelic.visibility = 'scanned';
        }
        next.stats.relicSitesFound = (next.stats.relicSitesFound ?? 0) + 1;
        lootChips.push(`Map Data: Revealed Relic Site at ${hiddenRelic.name}!`);
      } else {
        const rev = revealAroundNode(next, siteNode.id, 660, true);
        next.stats.wormholesMapped += rev.revealedEdges;
        lootChips.push(`Star Charts: +${rev.revealedNodes} Systems Mapped`);
      }
    };

    const grantOrdnanceOrSupplies = () => {
      if (site.siteType === 'old_navy_wreckage') {
        const mGain = Math.min(
          Math.max(12, next.resources.maxMissiles) - next.resources.missiles,
          rng.int(2, 4),
        );
        if (mGain > 0) {
          next.resources.maxMissiles = Math.max(12, next.resources.maxMissiles);
          next.resources.missiles += mGain;
          lootChips.push(`+${mGain} Missiles`);
        }
        const aGain = Math.min(
          Math.max(36, next.resources.maxCannonAmmo) - next.resources.cannonAmmo,
          rng.int(10, 18),
        );
        if (aGain > 0) {
          next.resources.maxCannonAmmo = Math.max(36, next.resources.maxCannonAmmo);
          next.resources.cannonAmmo += aGain;
          lootChips.push(`+${aGain} Cannon Ammo`);
        }
        if (rng.chance(0.45)) {
          next.resources.maxTorpedoes = Math.max(10, next.resources.maxTorpedoes);
          const tGain = Math.min(
            next.resources.maxTorpedoes - next.resources.torpedoes,
            rng.int(1, 2),
          );
          if (tGain > 0) {
            next.resources.torpedoes += tGain;
            lootChips.push(`+${tGain} Torpedo`);
          }
        }
        // Rare Void Bomb salvage in Old Navy Wreckage ordnance vaults!
        if (
          (container.difficulty === 'hard' ||
            container.difficulty === 'ancient' ||
            rng.chance(0.24)) &&
          (next.shipId === 'nightshade' || rng.chance(0.4))
        ) {
          next.resources.maxVoidBombs = Math.max(
            5,
            next.resources.maxVoidBombs ?? 0,
          );
          const curVb = next.resources.voidBombs ?? 0;
          if (curVb < next.resources.maxVoidBombs) {
            next.resources.voidBombs = curVb + 1;
            lootChips.push('★ +1 Void Bomb!');
          }
        }
      } else {
        const fGain = Math.min(
          next.resources.maxFuel - next.resources.fuel,
          rng.int(2, 4),
        );
        if (fGain > 0) {
          next.resources.fuel += fGain;
          lootChips.push(`+${fGain} Fuel`);
        }
        const sGain = Math.min(
          next.resources.maxSupplies - next.resources.supplies,
          rng.int(2, 5),
        );
        if (sGain > 0) {
          next.resources.supplies += sGain;
          lootChips.push(`+${sGain} Supplies`);
        }
        if (rng.chance(0.55)) {
          next.resources.probes += 1;
          lootChips.push('+1 Probe');
        }
      }
    };

    if (site.siteType === 'precursor_ruins') {
      addCargo('alien_artifact');
      if (rng.chance(0.55) || container.difficulty !== 'easy') grantMapData();
      if (rng.chance(0.45)) {
        next.exitSignal.researchData += 2;
        lootChips.push('+2 Lab Data');
      }
    } else if (site.siteType === 'old_navy_wreckage') {
      grantOrdnanceOrSupplies();
      if (rng.chance(0.45)) addCargo('trade_goods');
    } else if (site.siteType === 'lost_colony_archive') {
      grantMapData();
      addCargo('trade_goods');
      grantOrdnanceOrSupplies();
    } else {
      // Corrupted Research Vault
      if (rng.chance(0.5)) addCargo('alien_artifact');
      next.exitSignal.researchData += 2;
      lootChips.push('+2 Lab Data');
      grantOrdnanceOrSupplies();
      if (
        (container.difficulty === 'hard' || container.difficulty === 'ancient') &&
        rng.chance(0.32)
      ) {
        next.resources.maxVoidBombs = Math.max(
          5,
          next.resources.maxVoidBombs ?? 0,
        );
        const curVb = next.resources.voidBombs ?? 0;
        if (curVb < next.resources.maxVoidBombs) {
          next.resources.voidBombs = curVb + 1;
          lootChips.push('★ +1 Void Bomb!');
        }
      }
    }

    // 3B. Salvage Drone Bonus: +1 guaranteed bonus loot reward per cracked Relic Site container!
    const salvageDrone = findAvailableDroneByRole(next, 'salvage');
    if (salvageDrone) {
      const bonusScrap = 8 + salvageDrone.instance.tier * 4;
      next.resources.scrap += bonusScrap;
      if (rng.chance(0.5)) {
        addCargo(site.siteType === 'precursor_ruins' ? 'alien_artifact' : 'trade_goods');
      } else {
        next.resources.maxDroneParts = Math.max(8, next.resources.maxDroneParts);
        const dpGain = Math.min(
          next.resources.maxDroneParts - next.resources.droneParts,
          2,
        );
        if (dpGain > 0) {
          next.resources.droneParts += dpGain;
          lootChips.push(`★ SALVAGE DRONE: +${bonusScrap} Scrap & +${dpGain} Drone Parts`);
        } else {
          next.resources.scrap += 6;
          lootChips.push(`★ SALVAGE DRONE: +${bonusScrap + 6} Bonus Scrap`);
        }
      }
      if (!lootChips.some((c) => c.startsWith('★ SALVAGE DRONE'))) {
        lootChips.push(`★ SALVAGE DRONE: +${bonusScrap} Scrap + Bonus Cargo`);
      }
    }

    // 4. Equipment Drops: Weapons, Drones, Weapon Mods, Hacking Upgrades, Exotic Tech (scaled by difficulty!)
    const grantRandomWeapon = (exotic: boolean) => {
      const pool = exotic
        ? EXOTIC_WEAPON_IDS
        : [
            'burst_laser',
            'cutting_beam',
            'ion_blaster',
            'flak_cannon',
            'swarm_missiles',
            'scrambler',
            'combat_drone',
            'defense_drone',
            'ion_drone',
            'hacking_drone',
            'salvage_drone',
            'stealth_drone',
            'heavy_laser',
          ];
      const chosenId = rng.pick(pool);
      const def = getWeaponDef(chosenId);
      if (def.isDrone) {
        const added = addDroneToShip(
          next,
          chosenId,
          `relic_${next.turn}_${rng.int(10, 99)}`,
        );
        lootChips.push(
          `★ DRONE: ${def.name} (${added.destination === 'hold' ? 'Drone Hold' : 'Cargo'})`,
        );
      } else {
        next.weaponCargo.push(
          createWeaponInstance(chosenId, `relic_${next.turn}_${rng.int(10, 99)}`),
        );
        ensureAmmoCapacityForWeapon(next, chosenId);
        lootChips.push(
          `${exotic ? '★ EXOTIC WEAPON' : 'Weapon'}: ${def.name} (Cargo)`,
        );
      }
    };

    const grantHackingUpgradeDrop = (): boolean => {
      if (!next.hacking) next.hacking = createInitialHackingHardware();
      if (
        !next.hacking.hasAncientDecryptionKey &&
        (container.difficulty === 'ancient' ||
          (container.difficulty === 'hard' && site.siteType === 'corrupted_vault')) &&
        rng.chance(0.42)
      ) {
        next.hacking.hasAncientDecryptionKey = true;
        lootChips.push('★ RARE: Ancient Decryption Key!');
        return true;
      }
      if (next.hacking.signalSpikeTier < 3 && rng.chance(0.5)) {
        next.hacking.signalSpikeTier = (next.hacking.signalSpikeTier + 1) as 1 | 2 | 3;
        const t = SIGNAL_SPIKE_TIERS[next.hacking.signalSpikeTier];
        lootChips.push(`★ HARDWARE: ${t.name} (+${t.powerBonus} Power)`);
        return true;
      }
      if (next.hacking.cipherBufferTier < 3) {
        next.hacking.cipherBufferTier = (next.hacking.cipherBufferTier + 1) as 1 | 2 | 3;
        const t = CIPHER_BUFFER_TIERS[next.hacking.cipherBufferTier];
        lootChips.push(`★ HARDWARE: ${t.name} (+${t.integrityBonus} Integrity)`);
        return true;
      }
      return false;
    };

    if (container.difficulty === 'medium' && rng.chance(0.4)) {
      if (site.siteType === 'corrupted_vault') {
        if (!grantHackingUpgradeDrop()) grantRandomWeapon(false);
      } else if (rng.chance(0.55)) {
        const mod = rng.pick(WEAPON_MOD_LIST);
        const wpn =
          next.hardpoints.find((h) => h.weapon && !h.weapon.mod)?.weapon ??
          next.weaponCargo.find((w) => !w.mod);
        if (wpn) {
          wpn.mod = mod.id;
          reconcilePowerAllocation(next);
          lootChips.push(
            `★ MOD: ${mod.name} → ${getWeaponDef(wpn.weaponId).shortName}`,
          );
        } else {
          grantRandomWeapon(false);
        }
      } else {
        grantRandomWeapon(false);
      }
    } else if (container.difficulty === 'hard') {
      if (
        (site.siteType === 'precursor_ruins' || site.siteType === 'corrupted_vault') &&
        rng.chance(0.45)
      ) {
        grantRandomWeapon(true);
      } else if (site.siteType === 'corrupted_vault' && rng.chance(0.6)) {
        if (!grantHackingUpgradeDrop()) grantRandomWeapon(false);
      } else if (rng.chance(0.65)) {
        grantRandomWeapon(false);
      } else {
        grantHackingUpgradeDrop();
      }
    } else if (container.difficulty === 'ancient') {
      if (rng.chance(0.55)) {
        grantRandomWeapon(true);
      } else {
        if (!grantHackingUpgradeDrop()) grantRandomWeapon(true);
      }
      if (
        site.siteType === 'corrupted_vault' &&
        !next.reactor.hasPowerRelays &&
        rng.chance(0.35)
      ) {
        next.reactor.hasPowerRelays = true;
        lootChips.push('★ REACTOR HARDWARE: Power Relays Installed!');
      }
    }

    // 5. Rare Tessera Blueprint Fragments (concentrated in Old Navy Wreckage & Ancient containers!)
    const bpChance =
      site.siteType === 'old_navy_wreckage'
        ? container.difficulty === 'ancient'
          ? 0.72
          : container.difficulty === 'hard'
            ? 0.48
            : container.difficulty === 'medium'
              ? 0.28
              : 0.14
        : container.difficulty === 'ancient'
          ? 0.42
          : container.difficulty === 'hard'
            ? 0.16
            : 0;
    if (bpChance > 0 && rng.chance(bpChance)) {
      blueprintReward =
        container.difficulty === 'ancient' &&
        site.siteType === 'old_navy_wreckage' &&
        rng.chance(0.4)
          ? 'full'
          : 'fragment';
      lootChips.push(
        blueprintReward === 'full'
          ? '★ COMPLETE TESSERA BLUEPRINT!'
          : '★ TESSERA BLUEPRINT FRAGMENT (1/2)!',
      );
    }

    // 6. Persistent Lore Codex Fragment
    const loreChance =
      container.difficulty === 'ancient'
        ? 0.9
        : container.difficulty === 'hard'
          ? 0.72
          : container.difficulty === 'medium'
            ? 0.55
            : 0.4;
    if (rng.chance(loreChance)) {
      const lore = pickUnownedLoreEntry(
        ownedLoreIds,
        siteDef.loreCategories,
        `${next.seed}:lore:${next.sector}:${container.id}`,
      );
      if (lore) {
        newLoreEntryId = lore.id;
        lootChips.push(`★ LORE CODEX [${lore.code}]: ${lore.title}`);
        appendTimeline(
          next,
          'relic',
          `Decoded Lore [${lore.code}]: ${lore.title}`,
          `${hacker?.name ?? 'Crew'} decrypted "${lore.title}" inside ${container.name} at ${siteNode.name}.`,
        );
      }
    }

    // 7. Award Science XP (15..35) & increment hacker's containersHacked / signalsDecoded stats!
    if (hacker) {
      hacker.careerXp = (hacker.careerXp ?? 0) + diffSpec.scienceXp;
      // Grant skill XP ticks proportional to difficulty (Hard/Ancient give 2 steps -> guaranteed level up!)
      const xpSteps =
        container.difficulty === 'hard' || container.difficulty === 'ancient'
          ? 2
          : 1;
      let leveled = false;
      for (let i = 0; i < xpSteps; i++) {
        if (grantCrewXp(hacker, 'science', next.turn, next.logs, next)) {
          leveled = true;
        }
      }
      lootChips.push(
        `${hacker.name.split(' ')[0]} +${diffSpec.scienceXp} Sci XP${leveled ? ` (${SKILL_LABELS.science} UP!)` : ''}`,
      );
      if (next.crewStartSnapshots?.[hacker.id]) {
        next.crewStartSnapshots[hacker.id].signalsDecoded += 1;
        next.crewStartSnapshots[hacker.id].containersHacked =
          (next.crewStartSnapshots[hacker.id].containersHacked ?? 0) + 1;
      }
    }

    summaryText = `${hacker?.name ?? 'Breach Daemon'} cracked the ${diffSpec.label} ${container.name} at ${siteNode.name}! Vault latches popped open cleanly.`;

    // Log Hard/Ancient cracks in Run Recap timeline!
    if (container.difficulty === 'hard' || container.difficulty === 'ancient') {
      appendTimeline(
        next,
        'relic',
        `Cracked ${container.difficulty === 'ancient' ? 'an Ancient' : 'a Hard'} ${container.name} in Sector ${next.sector}`,
        `${hacker?.name ?? 'Crew'} breached ${container.name} (${siteDef.name}) at ${siteNode.name}. Loot: ${lootChips.slice(0, 4).join(', ')}.`,
      );
    }

    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        `CRACKED ${diffSpec.label} ${container.name}: ${lootChips.slice(0, 4).join(', ')}.`,
      ),
    );
  } else {
    // FAILURE / ABORT -> Permanently Seal + Difficulty-Scaled Consequence!
    container.status = 'sealed';
    if (container.difficulty === 'easy') {
      if (hacker) {
        hacker.stress = Math.min(100, hacker.stress + 5);
        lootChips.push(`${hacker.name.split(' ')[0]} +5 Stress`);
      }
      lootChips.push('Container Sealed');
      summaryText = `Intrusion terminated! ${container.name} locked permanently with a minor neural recoil.`;
    } else if (container.difficulty === 'medium' || container.difficulty === 'hard') {
      const roll = rng.next();
      if (roll < 0.4) {
        const dmg = container.difficulty === 'hard' ? rng.int(4, 5) : rng.int(3, 4);
        next.resources.hull = Math.max(0, next.resources.hull - dmg);
        if (next.cumulativeTotals) next.cumulativeTotals.damageTaken += dmg;
        tookDamage = true;
        lootChips.push(`-${dmg} Hull (Feedback Blast)`);
        summaryText = `Breach feedback overloaded ${container.name}'s capacitor bank (-${dmg} Hull). Container permanently sealed!`;
      } else if (roll < 0.72) {
        const stAmt = container.difficulty === 'hard' ? rng.int(15, 18) : rng.int(12, 15);
        if (hacker) {
          hacker.stress = Math.min(100, hacker.stress + stAmt);
          lootChips.push(`${hacker.name.split(' ')[0]} +${stAmt} Stress (Data Spike)`);
        }
        summaryText = `A retaliatory neural data spike slammed back through the console (+${stAmt} Stress). ${container.name} permanently sealed!`;
      } else {
        site.attemptsMade += 1; // Silent alarm accelerates Guardian arrival!
        lootChips.push('Silent Alarm (+1 Guardian Threat)');
        summaryText = `${container.name} tripped a silent perimeter alarm before sealing permanently!`;
      }
    } else {
      // ANCIENT failure: Heavy blast (6-8 hull) + data spike (+20 stress) OR immediate Guardian ambush!
      if (rng.chance(0.55) && !site.guardiansDefeated) {
        site.guardiansActive = true;
        site.attemptsMade = getEffectiveGuardianThreshold(next, site);
        if (hacker) hacker.stress = Math.min(100, hacker.stress + 15);
        lootChips.push('ANCIENT ALARM: Immediate Guardian Ambush!');
        lootChips.push(`${hacker?.name.split(' ')[0] ?? 'Hacker'} +15 Stress`);
        summaryText = `Ancient security lockout flashed red across the sector—activating site Guardians immediately!`;
      } else {
        const dmg = rng.int(6, 8);
        next.resources.hull = Math.max(0, next.resources.hull - dmg);
        if (next.cumulativeTotals) next.cumulativeTotals.damageTaken += dmg;
        tookDamage = true;
        if (hacker) {
          hacker.stress = Math.min(100, hacker.stress + 20);
        }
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
        lootChips.push(`-${dmg} Hull (Ancient Blast)`);
        lootChips.push(`${hacker?.name.split(' ')[0] ?? 'Hacker'} +20 Stress`);
        summaryText = `Catastrophic Ancient vault purge! Feedback detonation tore -${dmg} Hull and jolted the hacker (+20 Stress).`;
      }
    }

    next.logs.unshift(
      makeLog(
        next.turn,
        'crimson',
        `HACK FAILED on ${container.name}: ${lootChips.join(', ')}.`,
      ),
    );
  }

  // Check Relic Site Guardian Trigger!
  const guardianThreshold = getEffectiveGuardianThreshold(next, site);
  let triggeredGuardian = false;
  if (
    site.guardiansActive &&
    !site.guardiansTriggered &&
    !site.guardiansDefeated &&
    site.attemptsMade >= guardianThreshold
  ) {
    site.guardiansTriggered = true;
    triggeredGuardian = true;
    next.activeEncounter = initializeEncounterCombatState(
      next,
      createEncounter(
        siteDef.guardianArchetype,
        next.sector,
        next.shipId,
        next.systems,
        next.seed,
        next.turn + 53,
        siteDef.guardianSpecs,
        `${siteDef.guardianTitle} (${siteNode.name})`,
        next.modularDesign,
        next.customShipName,
        next.voyageDifficulty,
      ),
    );
    next.logs.unshift(
      makeLog(
        next.turn,
        'crimson',
        `RELIC GUARDIAN ALERT! ${siteDef.guardianTitle} dropped out of standby at ${siteNode.name}!`,
      ),
    );
  }

  next.pendingRelicOutcome = {
    succeeded: finishedHack.status === 'victory',
    containerName: container.name,
    difficulty: container.difficulty,
    hackerName: finishedHack.hackerName,
    summaryText,
    lootChips,
    loreEntryId: newLoreEntryId,
    blueprintReward,
    triggeredGuardian,
  };

  next.logs = next.logs.slice(0, 40);
  const defeatReason = evaluateDefeatCondition(next);
  return {
    next,
    tookDamage,
    blueprintReward,
    newLoreEntryId,
    defeatReason,
  };
}

// ============================================================================
// STATION HACKING UPGRADES & RELIC CARGO SALES
// ============================================================================

export function generateStationHackingStock(
  seed: string,
  sector: number,
  nodeId: string,
  visitTurn: number,
  stationType: StationTypeId,
): StationHackingStock {
  const rng = createRng(`${seed}:hackmkt:s${sector}:${nodeId}:t${visitTurn}`);
  // Best tiers at Research Stations & Frontier Havens (Black Market)
  let spikeTier: 0 | 1 | 2 | 3 = 1;
  let bufferTier: 0 | 1 | 2 | 3 = 1;
  if (stationType === 'research_station') {
    spikeTier = (Math.min(3, sector + 1)) as 1 | 2 | 3;
    bufferTier = (Math.min(3, sector + 1)) as 1 | 2 | 3;
  } else if (stationType === 'frontier_haven') {
    spikeTier = (Math.min(3, sector + (rng.chance(0.55) ? 1 : 0))) as 1 | 2 | 3;
    bufferTier = (Math.min(3, sector)) as 1 | 2 | 3;
  } else {
    spikeTier = (Math.min(2, sector)) as 1 | 2;
    bufferTier = (Math.min(2, sector)) as 1 | 2;
  }

  const hasPreloader =
    stationType === 'research_station' ||
    stationType === 'trade_hub' ||
    rng.chance(0.55);
  const hasAncientKey =
    (stationType === 'research_station' && sector >= 2 && rng.chance(0.5)) ||
    (stationType === 'frontier_haven' && rng.chance(sector >= 2 ? 0.55 : 0.3));

  return {
    signalSpikeTierAvailable: spikeTier,
    cipherBufferTierAvailable: bufferTier,
    hasPreloader,
    hasAncientKey,
  };
}

export function buySignalSpikeUpgrade(
  prev: ExpeditionState,
  tier: 1 | 2 | 3,
): {next: ExpeditionState; ok: boolean} {
  const hw = prev.hacking ?? createInitialHackingHardware();
  if (hw.signalSpikeTier >= tier) return {next: prev, ok: false};
  const def = SIGNAL_SPIKE_TIERS[tier];
  if (prev.resources.scrap < def.price) return {next: prev, ok: false};

  const next = cloneState(prev);
  if (!next.hacking) next.hacking = createInitialHackingHardware();
  next.resources.scrap -= def.price;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += def.price;
  next.hacking.signalSpikeTier = tier;
  next.score += 95;
  if (!Array.isArray(next.upgradeHistory)) next.upgradeHistory = [];
  next.upgradeHistory.push({
    sector: next.sector,
    turn: next.turn,
    name: def.name,
    level: tier,
    cost: def.price,
  });
  reconcilePowerAllocation(next);
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Installed ${def.name} (+${def.powerBonus} Breach Power while powered, -${def.price} Scrap)!`,
    ),
  );
  return {next, ok: true};
}

export function buyCipherBufferUpgrade(
  prev: ExpeditionState,
  tier: 1 | 2 | 3,
): {next: ExpeditionState; ok: boolean} {
  const hw = prev.hacking ?? createInitialHackingHardware();
  if (hw.cipherBufferTier >= tier) return {next: prev, ok: false};
  const def = CIPHER_BUFFER_TIERS[tier];
  if (prev.resources.scrap < def.price) return {next: prev, ok: false};

  const next = cloneState(prev);
  if (!next.hacking) next.hacking = createInitialHackingHardware();
  next.resources.scrap -= def.price;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += def.price;
  next.hacking.cipherBufferTier = tier;
  next.score += 95;
  if (!Array.isArray(next.upgradeHistory)) next.upgradeHistory = [];
  next.upgradeHistory.push({
    sector: next.sector,
    turn: next.turn,
    name: def.name,
    level: tier,
    cost: def.price,
  });
  reconcilePowerAllocation(next);
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Installed ${def.name} (+${def.integrityBonus} Breach Integrity while powered, -${def.price} Scrap)!`,
    ),
  );
  return {next, ok: true};
}

export function upgradeHackingModuleAtStation(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  const hw = prev.hacking ?? createInitialHackingHardware();
  if (hw.moduleLevel >= 3) return {next: prev, ok: false};
  const nextLvl = (hw.moduleLevel + 1) as 1 | 2 | 3;
  const cost = HACKING_MODULE_COSTS[nextLvl];
  if (prev.resources.scrap < cost) return {next: prev, ok: false};

  const next = cloneState(prev);
  if (!next.hacking) next.hacking = createInitialHackingHardware();
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.hacking.moduleLevel = nextLvl;
  next.score += 110;
  if (!Array.isArray(next.upgradeHistory)) next.upgradeHistory = [];
  next.upgradeHistory.push({
    sector: next.sector,
    turn: next.turn,
    name: 'Hacking Module',
    level: nextLvl,
    cost,
  });
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Upgraded Hacking Module to Lv.${nextLvl} (+1 Utility Slot [max ${3 + nextLvl}], +3 Power, +5 Integrity, -${cost} Scrap)!`,
    ),
  );
  return {next, ok: true};
}

export function buyOrRechargePreloaderAtStation(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  const hw = prev.hacking ?? createInitialHackingHardware();
  if (!hw.hasUtilityPreloader) {
    const cost = HACKING_SPECIAL_PRICES.utilityPreloader;
    if (prev.resources.scrap < cost) return {next: prev, ok: false};
    const next = cloneState(prev);
    if (!next.hacking) next.hacking = createInitialHackingHardware();
    next.resources.scrap -= cost;
    if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
    next.hacking.hasUtilityPreloader = true;
    next.hacking.preloaderCharges = 2;
    if (!next.hacking.preloadedUtility) {
      next.hacking.preloadedUtility = 'phase_shell';
    }
    next.score += 90;
    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        `Installed Utility Preloader (2/2 charges, -${cost} Scrap)! Select a starting utility before hacking.`,
      ),
    );
    return {next, ok: true};
  }
  if (hw.preloaderCharges >= 2) return {next: prev, ok: false};
  const cost = HACKING_SPECIAL_PRICES.preloaderRecharge;
  if (prev.resources.scrap < cost) return {next: prev, ok: false};
  const next = cloneState(prev);
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.hacking.preloaderCharges = 2;
  next.logs.unshift(
    makeLog(
      next.turn,
      'cyan',
      `Recharged Utility Preloader to 2/2 charges (-${cost} Scrap).`,
    ),
  );
  return {next, ok: true};
}

export function setPreloadedUtilityChoice(
  prev: ExpeditionState,
  utilId: HackUtilityId,
): ExpeditionState {
  const next = cloneState(prev);
  if (!next.hacking) next.hacking = createInitialHackingHardware();
  next.hacking.preloadedUtility = utilId;
  return next;
}

export function buyAncientDecryptionKeyAtStation(prev: ExpeditionState): {
  next: ExpeditionState;
  ok: boolean;
} {
  const hw = prev.hacking ?? createInitialHackingHardware();
  if (hw.hasAncientDecryptionKey) return {next: prev, ok: false};
  const cost = HACKING_SPECIAL_PRICES.ancientDecryptionKey;
  if (prev.resources.scrap < cost) return {next: prev, ok: false};

  const next = cloneState(prev);
  if (!next.hacking) next.hacking = createInitialHackingHardware();
  next.resources.scrap -= cost;
  if (next.cumulativeTotals) next.cumulativeTotals.scrapSpent += cost;
  next.hacking.hasAncientDecryptionKey = true;
  next.score += 160;
  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Acquired ANCIENT DECRYPTION KEY (-${cost} Scrap)! Halves starting integrity of Corrupted Sentinels & Ancient Vault Cores!`,
    ),
  );
  return {next, ok: true};
}

export function sellRelicCargoAtStation(
  prev: ExpeditionState,
  cargoId?: string, // if omitted, sells ALL relic cargo
): {next: ExpeditionState; ok: boolean; earned: number} {
  const curNode = prev.map.nodes.find((n) => n.id === prev.currentNodeId);
  if (!curNode || curNode.type !== 'station') {
    return {next: prev, ok: false, earned: 0};
  }
  const cargo = prev.relicCargo ?? [];
  if (cargo.length === 0) return {next: prev, ok: false, earned: 0};

  const next = cloneState(prev);
  let earned = 0;
  if (cargoId) {
    const idx = next.relicCargo.findIndex((i) => i.id === cargoId);
    if (idx < 0) return {next: prev, ok: false, earned: 0};
    const [sold] = next.relicCargo.splice(idx, 1);
    earned = getRelicCargoSellPrice(sold, curNode.stationType);
    next.resources.scrap += earned;
    next.logs.unshift(
      makeLog(
        next.turn,
        'amber',
        `Sold ${sold.name} for +${earned} Scrap${sold.kind === 'alien_artifact' && curNode.stationType === 'research_station' ? ' (+50% Research Station premium!)' : ''}.`,
      ),
    );
  } else {
    for (const item of next.relicCargo) {
      earned += getRelicCargoSellPrice(item, curNode.stationType);
    }
    const count = next.relicCargo.length;
    next.relicCargo = [];
    next.resources.scrap += earned;
    next.logs.unshift(
      makeLog(
        next.turn,
        'amber',
        `Sold ${count} recovered relic cargo item${count > 1 ? 's' : ''} for +${earned} Scrap!`,
      ),
    );
  }
  next.logs = next.logs.slice(0, 40);
  return {next, ok: true, earned};
}
