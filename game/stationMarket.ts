import {
  getStationTypeDef,
  MARKET_GOOD_DEFS,
  MARKET_GOOD_ORDER,
} from '../src/data/stations';
import {getDifficultyProfile} from '../src/data/difficulty';
import {calculateSkillCheck} from './data';
import {createRng} from './prng';
import {
  ExpeditionState,
  LogEntry,
  MarketGoodId,
  StarNode,
  StationMarketItemEntry,
  StationMarketState,
  StationTypeId,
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
// DEDICATED TANK CAPACITIES (SUPPLIES NEVER COMPETE WITH WEAPON / TRADE CARGO)
// ============================================================================

export function getMaxSupplies(state: ExpeditionState): number {
  const quartersLvl = Math.max(1, Number(state.systems?.quarters) || 1);
  const quartersScaled = 36 + (quartersLvl - 1) * 6; // 36, 42, 48, 54
  const stored =
    typeof state.resources?.maxSupplies === 'number' &&
    Number.isFinite(state.resources.maxSupplies)
      ? Math.floor(state.resources.maxSupplies)
      : 0;
  const cur =
    typeof state.resources?.supplies === 'number' &&
    Number.isFinite(state.resources.supplies)
      ? Math.floor(state.resources.supplies)
      : 0;
  return Math.max(36, quartersScaled, stored, cur);
}

export function getMaxProbes(state: ExpeditionState): number {
  const sensorsLvl = Math.max(1, Number(state.systems?.sensors) || 1);
  const sensorScaled = 15 + (sensorsLvl - 1) * 2; // 15..23
  const cur =
    typeof state.resources?.probes === 'number' &&
    Number.isFinite(state.resources.probes)
      ? Math.floor(state.resources.probes)
      : 0;
  return Math.max(15, sensorScaled, cur);
}

// ============================================================================
// DETERMINISTIC PER-STATION MARKET GENERATION & SAVE HYDRATION
// ============================================================================

export const LOW_STOCK_THRESHOLD = 3;
export const LOW_STOCK_MARKUP_MULT = 1.3;
export const NEGOTIATION_DISCOUNT_MULT = 0.82; // -18% discount on Diplomacy success
export const NEGOTIATION_PENALTY_MULT = 1.2; // +20% penalty on Diplomacy failure (NEVER locks out buying!)

export function generateStationMarketState(
  seed: string,
  sector: number,
  nodeId: string,
  stationType: StationTypeId,
): StationMarketState {
  const stDef = getStationTypeDef(stationType);
  const rng = createRng(
    `${seed || 'DRFT'}:stmarket:s${sector || 1}:${nodeId}:${stDef.id}`,
  );

  const items = {} as Record<MarketGoodId, StationMarketItemEntry>;
  for (const goodId of MARKET_GOOD_ORDER) {
    const cfg = stDef.marketConfig[goodId];
    const minS = Math.max(0, Math.floor(cfg?.minStock ?? 0));
    const maxS = Math.max(minS, Math.floor(cfg?.maxStock ?? minS));
    const stock = maxS === minS ? minS : rng.int(minS, maxS);
    const basePrice = Math.max(
      1,
      Math.round(cfg?.basePrice ?? MARKET_GOOD_DEFS[goodId].defaultPrice),
    );
    items[goodId] = {
      goodId,
      stock,
      basePrice,
    };
  }

  return {
    nodeId,
    stationType: stDef.id,
    items,
    negotiation: {
      attempted: false,
      succeeded: null,
      priceMultiplier: 1.0,
      summary: null,
    },
  };
}

/**
 * Ensures the given station node has a complete, finite, persisted StationMarketState
 * stored inside `state.stationMarkets`. Repopulates any missing/NaN goods automatically
 * (e.g. when loading older saves that predated persistent station markets).
 */
export function ensureStationMarketState(
  state: ExpeditionState,
  stationNode: StarNode,
): StationMarketState {
  if (!state.stationMarkets || typeof state.stationMarkets !== 'object') {
    state.stationMarkets = {};
  }
  const stType = stationNode.stationType ?? 'trade_hub';
  const existing = state.stationMarkets[stationNode.id];
  const fallback = generateStationMarketState(
    state.seed,
    state.sector,
    stationNode.id,
    stType,
  );

  if (!existing || typeof existing !== 'object' || !existing.items) {
    state.stationMarkets[stationNode.id] = fallback;
    return fallback;
  }

  const repairedItems = {} as Record<MarketGoodId, StationMarketItemEntry>;
  for (const goodId of MARKET_GOOD_ORDER) {
    const raw = existing.items[goodId];
    const fb = fallback.items[goodId];
    const validStock =
      raw && typeof raw.stock === 'number' && Number.isFinite(raw.stock)
        ? Math.max(0, Math.floor(raw.stock))
        : fb.stock;
    const validPrice =
      raw &&
      typeof raw.basePrice === 'number' &&
      Number.isFinite(raw.basePrice) &&
      raw.basePrice > 0
        ? Math.max(1, Math.round(raw.basePrice))
        : fb.basePrice;
    repairedItems[goodId] = {
      goodId,
      stock: validStock,
      basePrice: validPrice,
    };
  }

  const rawNeg = existing.negotiation;
  const validMult =
    rawNeg &&
    typeof rawNeg.priceMultiplier === 'number' &&
    Number.isFinite(rawNeg.priceMultiplier) &&
    rawNeg.priceMultiplier > 0
      ? rawNeg.priceMultiplier
      : 1.0;

  const normalized: StationMarketState = {
    nodeId: stationNode.id,
    stationType: stType,
    items: repairedItems,
    negotiation: {
      attempted: Boolean(rawNeg?.attempted),
      succeeded:
        typeof rawNeg?.succeeded === 'boolean' ? rawNeg.succeeded : null,
      priceMultiplier: validMult,
      summary: typeof rawNeg?.summary === 'string' ? rawNeg.summary : null,
    },
  };

  state.stationMarkets[stationNode.id] = normalized;
  return normalized;
}

/**
 * Pure read-only accessor for the currently docked station's market state.
 * Falls back to deterministic generation if the state hasn't been hydrated yet.
 */
export function getActiveStationMarket(
  state: ExpeditionState,
): StationMarketState | null {
  const curNode = state.map?.nodes?.find((n) => n.id === state.currentNodeId);
  if (!curNode || curNode.type !== 'station') return null;
  const stType = curNode.stationType ?? 'trade_hub';
  const stored = state.stationMarkets?.[curNode.id];
  const fallback = generateStationMarketState(
    state.seed,
    state.sector,
    curNode.id,
    stType,
  );
  if (!stored || !stored.items) return fallback;

  const items = {} as Record<MarketGoodId, StationMarketItemEntry>;
  for (const goodId of MARKET_GOOD_ORDER) {
    const raw = stored.items[goodId];
    const fb = fallback.items[goodId];
    items[goodId] = {
      goodId,
      stock:
        raw && typeof raw.stock === 'number' && Number.isFinite(raw.stock)
          ? Math.max(0, Math.floor(raw.stock))
          : fb.stock,
      basePrice:
        raw &&
        typeof raw.basePrice === 'number' &&
        Number.isFinite(raw.basePrice) &&
        raw.basePrice > 0
          ? Math.max(1, Math.round(raw.basePrice))
          : fb.basePrice,
    };
  }

  const rawNeg = stored.negotiation;
  const priceMultiplier =
    rawNeg &&
    typeof rawNeg.priceMultiplier === 'number' &&
    Number.isFinite(rawNeg.priceMultiplier) &&
    rawNeg.priceMultiplier > 0
      ? rawNeg.priceMultiplier
      : 1.0;

  return {
    nodeId: curNode.id,
    stationType: stType,
    items,
    negotiation: {
      attempted: Boolean(rawNeg?.attempted),
      succeeded:
        typeof rawNeg?.succeeded === 'boolean' ? rawNeg.succeeded : null,
      priceMultiplier,
      summary: typeof rawNeg?.summary === 'string' ? rawNeg.summary : null,
    },
  };
}

// ============================================================================
// SINGLE-SOURCE-OF-TRUTH BUYABILITY & PRICING EVALUATOR
// ============================================================================

export interface MarketItemStatus {
  goodId: MarketGoodId;
  label: string;
  shortLabel: string;
  unitLabel: string;
  category: 'essential' | 'repair' | 'ordnance';
  unitAmount: number;
  stock: number;
  baseUnitPrice: number;
  unitPrice: number;
  totalPrice: number;
  lowStock: boolean;
  scarcityMarkupPct: number;
  negotiationPct: number;
  currentOwned: number;
  maxCapacity: number;
  roomUnits: number;
  maxAffordableUnits: number;
  maxQty: number;
  buyable: boolean;
  reason: string;
}

function getGoodTankNumbers(
  state: ExpeditionState,
  goodId: MarketGoodId,
): {currentOwned: number; maxCapacity: number; fullReason: string} {
  const r = state.resources;
  const safe = (n: unknown, fallback = 0) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;

  switch (goodId) {
    case 'supplies':
      return {
        currentOwned: safe(r?.supplies, 0),
        maxCapacity: getMaxSupplies(state),
        fullReason: 'Supplies full',
      };
    case 'fuel':
      return {
        currentOwned: safe(r?.fuel, 0),
        maxCapacity: Math.max(10, safe(r?.maxFuel, 18)),
        fullReason: 'Fuel tank full',
      };
    case 'probes':
      return {
        currentOwned: safe(r?.probes, 0),
        maxCapacity: getMaxProbes(state),
        fullReason: 'Probe bay full',
      };
    case 'hull_repair':
      return {
        currentOwned: safe(r?.hull, 0),
        maxCapacity: Math.max(1, safe(r?.maxHull, 30)),
        fullReason: 'Hull at 100%',
      };
    case 'missiles':
      return {
        currentOwned: safe(r?.missiles, 0),
        maxCapacity: Math.max(12, safe(r?.maxMissiles, 12)),
        fullReason: 'Ordnance bay full',
      };
    case 'torpedoes':
      return {
        currentOwned: safe(r?.torpedoes, 0),
        maxCapacity: Math.max(10, safe(r?.maxTorpedoes, 10)),
        fullReason: 'Ordnance bay full',
      };
    case 'cannonAmmo':
      return {
        currentOwned: safe(r?.cannonAmmo, 0),
        maxCapacity: Math.max(36, safe(r?.maxCannonAmmo, 36)),
        fullReason: 'Ordnance bay full',
      };
    case 'droneParts':
      return {
        currentOwned: safe(r?.droneParts, 0),
        maxCapacity: Math.max(8, safe(r?.maxDroneParts, 8)),
        fullReason: 'Ordnance bay full',
      };
    case 'voidBombs':
      return {
        currentOwned: safe(r?.voidBombs, 0),
        maxCapacity: Math.max(5, safe(r?.maxVoidBombs, 5)),
        fullReason: 'Ordnance bay full',
      };
  }
}

/**
 * Pure helper evaluating pricing, stock, tank capacity, and buyability for any market good.
 * Used identically by the Station Market UI, purchase transactions, and Settings Debug Inspector.
 */
export function getMarketItemStatus(
  state: ExpeditionState,
  item: MarketGoodId,
  qty = 1,
  marketOverride?: StationMarketState | null,
): MarketItemStatus {
  const def = MARKET_GOOD_DEFS[item];
  const market = marketOverride ?? getActiveStationMarket(state);
  const entry = market?.items?.[item];

  const stock =
    entry && typeof entry.stock === 'number' && Number.isFinite(entry.stock)
      ? Math.max(0, Math.floor(entry.stock))
      : 0;
  const baseUnitPrice =
    entry &&
    typeof entry.basePrice === 'number' &&
    Number.isFinite(entry.basePrice) &&
    entry.basePrice > 0
      ? Math.max(1, Math.round(entry.basePrice))
      : def.defaultPrice;

  const lowStock = stock > 0 && stock <= LOW_STOCK_THRESHOLD;
  const scarcityMult = lowStock ? LOW_STOCK_MARKUP_MULT : 1.0;
  const scarcityMarkupPct = lowStock ? Math.round((LOW_STOCK_MARKUP_MULT - 1) * 100) : 0;

  const negMult =
    market?.negotiation &&
    typeof market.negotiation.priceMultiplier === 'number' &&
    Number.isFinite(market.negotiation.priceMultiplier) &&
    market.negotiation.priceMultiplier > 0
      ? market.negotiation.priceMultiplier
      : 1.0;
  const negotiationPct = Math.round((negMult - 1) * 100);

  const diffPriceMult = getDifficultyProfile(state.voyageDifficulty).marketPriceMult;
  const unitPrice = Math.max(
    1,
    Math.round(baseUnitPrice * scarcityMult * negMult * diffPriceMult),
  );
  const requestedQty = Math.max(1, Math.floor(Number.isFinite(qty) ? qty : 1));
  const totalPrice = unitPrice * requestedQty;

  const {currentOwned, maxCapacity, fullReason} = getGoodTankNumbers(state, item);
  const missingAmount = Math.max(0, maxCapacity - currentOwned);
  const roomUnits = Math.ceil(missingAmount / def.unitAmount);

  const scrap =
    typeof state.resources?.scrap === 'number' &&
    Number.isFinite(state.resources.scrap)
      ? Math.max(0, Math.floor(state.resources.scrap))
      : 0;
  const maxAffordableUnits = Math.floor(scrap / unitPrice);
  const maxQty = Math.max(0, Math.min(stock, roomUnits, maxAffordableUnits));

  let buyable = true;
  let reason = lowStock ? `Available (Low stock +${scarcityMarkupPct}%)` : 'Available';

  if (!market) {
    buyable = false;
    reason = 'Not docked at station';
  } else if (stock <= 0) {
    buyable = false;
    reason = 'Out of stock';
  } else if (roomUnits <= 0) {
    buyable = false;
    reason = fullReason;
  } else if (requestedQty > stock) {
    buyable = false;
    reason = `Only ${stock} in stock`;
  } else if (requestedQty > roomUnits) {
    buyable = false;
    reason = fullReason;
  } else if (scrap < totalPrice) {
    buyable = false;
    reason = 'Not enough scrap';
  }

  return {
    goodId: item,
    label: def.label,
    shortLabel: def.shortLabel,
    unitLabel: def.unitLabel,
    category: def.category,
    unitAmount: def.unitAmount,
    stock,
    baseUnitPrice,
    unitPrice,
    totalPrice,
    lowStock,
    scarcityMarkupPct,
    negotiationPct,
    currentOwned,
    maxCapacity,
    roomUnits,
    maxAffordableUnits,
    maxQty,
    buyable,
    reason,
  };
}

export function getAllMarketItemStatuses(
  state: ExpeditionState,
  marketOverride?: StationMarketState | null,
): MarketItemStatus[] {
  return MARKET_GOOD_ORDER.map((id) =>
    getMarketItemStatus(state, id, 1, marketOverride),
  );
}

// ============================================================================
// MARKET PURCHASE & SAFE NEGOTIATION TRANSACTIONS
// ============================================================================

export function purchaseMarketGood(
  prev: ExpeditionState,
  goodId: MarketGoodId,
  requestedQty: number,
): {
  next: ExpeditionState;
  ok: boolean;
  reason: string;
  unitsBought: number;
  amountAdded: number;
  totalCost: number;
} {
  const curNode = prev.map.nodes.find((n) => n.id === prev.currentNodeId);
  if (!curNode || curNode.type !== 'station') {
    return {
      next: prev,
      ok: false,
      reason: 'Not docked at station',
      unitsBought: 0,
      amountAdded: 0,
      totalCost: 0,
    };
  }

  const qty = Math.max(1, Math.floor(Number.isFinite(requestedQty) ? requestedQty : 1));
  const status = getMarketItemStatus(prev, goodId, qty);
  if (!status.buyable) {
    return {
      next: prev,
      ok: false,
      reason: status.reason,
      unitsBought: 0,
      amountAdded: 0,
      totalCost: 0,
    };
  }

  const next = cloneState(prev);
  const nextNode = next.map.nodes.find((n) => n.id === next.currentNodeId)!;
  const market = ensureStationMarketState(next, nextNode);
  const stDef = getStationTypeDef(nextNode.stationType);
  const def = MARKET_GOOD_DEFS[goodId];

  // Re-evaluate against hydrated market state to guarantee consistency
  const confirmed = getMarketItemStatus(next, goodId, qty, market);
  if (!confirmed.buyable) {
    return {
      next: prev,
      ok: false,
      reason: confirmed.reason,
      unitsBought: 0,
      amountAdded: 0,
      totalCost: 0,
    };
  }

  const totalCost = confirmed.totalPrice;
  next.resources.scrap = Math.max(0, next.resources.scrap - totalCost);
  if (next.cumulativeTotals) {
    next.cumulativeTotals.scrapSpent += totalCost;
  }

  market.items[goodId].stock = Math.max(0, market.items[goodId].stock - qty);

  let amountAdded = 0;
  const rawGain = qty * def.unitAmount;
  if (goodId === 'supplies') {
    const cap = getMaxSupplies(next);
    next.resources.maxSupplies = cap;
    const before = next.resources.supplies;
    next.resources.supplies = Math.min(cap, before + rawGain);
    amountAdded = next.resources.supplies - before;
  } else if (goodId === 'fuel') {
    const cap = Math.max(10, next.resources.maxFuel);
    const before = next.resources.fuel;
    next.resources.fuel = Math.min(cap, before + rawGain);
    amountAdded = next.resources.fuel - before;
  } else if (goodId === 'probes') {
    const cap = getMaxProbes(next);
    const before = next.resources.probes;
    next.resources.probes = Math.min(cap, before + rawGain);
    amountAdded = next.resources.probes - before;
  } else if (goodId === 'hull_repair') {
    const cap = Math.max(1, next.resources.maxHull);
    const before = next.resources.hull;
    next.resources.hull = Math.min(cap, before + rawGain);
    amountAdded = next.resources.hull - before;
    if (next.cumulativeTotals) {
      next.cumulativeTotals.hullRepaired += amountAdded;
    }
  } else if (goodId === 'missiles') {
    next.resources.maxMissiles = Math.max(12, next.resources.maxMissiles);
    const before = next.resources.missiles;
    next.resources.missiles = Math.min(next.resources.maxMissiles, before + rawGain);
    amountAdded = next.resources.missiles - before;
  } else if (goodId === 'torpedoes') {
    next.resources.maxTorpedoes = Math.max(10, next.resources.maxTorpedoes);
    const before = next.resources.torpedoes;
    next.resources.torpedoes = Math.min(next.resources.maxTorpedoes, before + rawGain);
    amountAdded = next.resources.torpedoes - before;
  } else if (goodId === 'cannonAmmo') {
    next.resources.maxCannonAmmo = Math.max(36, next.resources.maxCannonAmmo);
    const before = next.resources.cannonAmmo;
    next.resources.cannonAmmo = Math.min(next.resources.maxCannonAmmo, before + rawGain);
    amountAdded = next.resources.cannonAmmo - before;
  } else if (goodId === 'droneParts') {
    next.resources.maxDroneParts = Math.max(8, next.resources.maxDroneParts);
    const before = next.resources.droneParts;
    next.resources.droneParts = Math.min(next.resources.maxDroneParts, before + rawGain);
    amountAdded = next.resources.droneParts - before;
  } else if (goodId === 'voidBombs') {
    next.resources.maxVoidBombs = Math.max(5, next.resources.maxVoidBombs ?? 0);
    const before = next.resources.voidBombs ?? 0;
    next.resources.voidBombs = Math.min(next.resources.maxVoidBombs, before + rawGain);
    amountAdded = next.resources.voidBombs - before;
  }

  const displayName =
    goodId === 'hull_repair'
      ? 'Hull Repair'
      : goodId === 'cannonAmmo'
        ? 'Cannon Rounds'
        : def.shortLabel;

  next.logs.unshift(
    makeLog(
      next.turn,
      'emerald',
      `Purchased +${amountAdded} ${displayName} for ${totalCost} Scrap at ${stDef.name} (${nextNode.name}).`,
    ),
  );
  next.logs = next.logs.slice(0, 40);

  return {
    next,
    ok: true,
    reason: 'Purchased',
    unitsBought: qty,
    amountAdded,
    totalCost,
  };
}

/**
 * Station Diplomacy negotiation (once per station).
 * Success: -18% discount across this station's Market.
 * Failure: +20% markup penalty (NEVER locks out or disables normal buying!).
 */
export function negotiateStationMarketPrices(
  prev: ExpeditionState,
  assistOn: boolean,
): {next: ExpeditionState; ok: boolean; succeeded: boolean} {
  const curNode = prev.map.nodes.find((n) => n.id === prev.currentNodeId);
  if (!curNode || curNode.type !== 'station') {
    return {next: prev, ok: false, succeeded: false};
  }

  const activeMarket = getActiveStationMarket(prev);
  if (activeMarket?.negotiation.attempted) {
    return {next: prev, ok: false, succeeded: false};
  }

  const next = cloneState(prev);
  const nextNode = next.map.nodes.find((n) => n.id === next.currentNodeId)!;
  const market = ensureStationMarketState(next, nextNode);
  const stDef = getStationTypeDef(nextNode.stationType);

  const diffShift = getDifficultyProfile(next.voyageDifficulty).negotiationDifficultyShift;
  const check = calculateSkillCheck(
    next.crew,
    next.systems,
    'diplomacy',
    Math.max(1, stDef.negotiateDifficulty + diffShift),
    assistOn,
    next.shipId,
    ['diplomatic'],
    next.modularDesign,
  );
  const rng = createRng(
    `${next.seed}:negotiate:s${next.sector}:${nextNode.id}:t${next.turn}`,
  );
  const succeeded = rng.next() * 100 < check.chance;
  const diplomatName = check.bestCrew?.name ?? 'Captain';

  if (succeeded) {
    market.negotiation = {
      attempted: true,
      succeeded: true,
      priceMultiplier: NEGOTIATION_DISCOUNT_MULT,
      summary: `${diplomatName} secured a -18% trade discount across ${stDef.name}!`,
    };
    next.score += 60;
    next.logs.unshift(
      makeLog(
        next.turn,
        'emerald',
        `Negotiated Prices (${check.chance}%): ${diplomatName} won a -18% discount at ${nextNode.name}!`,
      ),
    );
  } else {
    market.negotiation = {
      attempted: true,
      succeeded: false,
      priceMultiplier: NEGOTIATION_PENALTY_MULT,
      summary: `${diplomatName}'s haggling backfired (+20% penalty markup) — market remains fully open for purchases.`,
    };
    next.logs.unshift(
      makeLog(
        next.turn,
        'amber',
        `Negotiation Failed (${check.chance}%): ${nextNode.name} raised prices +20% (market stays open).`,
      ),
    );
  }
  next.logs = next.logs.slice(0, 40);

  return {next, ok: true, succeeded};
}
