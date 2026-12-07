import {AUTOSAVE_STORAGE_KEY} from '../../constants';
import {ExpeditionState, ShipId} from '../../game/types';
import {getDroneLaunchChargeTurns} from '../data/weapons';
import {
  ALL_BLUEPRINT_IDS,
  BlueprintId,
  createEmptyBlueprintCollection,
  ModularShipDesign,
} from '../data/modularShip';
import {
  CAPTAIN_BACKGROUNDS,
  CAPTAIN_PORTRAIT_PRESETS,
  DEFAULT_CAPTAIN_NAME,
  DEFAULT_CHAPTER_ZERO_SHIP_NAME,
  sanitizeCaptainName,
  sanitizeShipName,
  type CaptainProfile,
} from '../data/chapterZero';
import {
  createEmptyModeRecords,
  createEmptyRecordsByDifficulty,
  createInitialMetaProgression,
  GameMode,
  MetaProgressionState,
} from '../data/recapData';
import {
  DEFAULT_VOYAGE_DIFFICULTY,
  normalizeVoyageDifficulty,
  type VoyageDifficulty,
} from '../data/difficulty';
import {
  getShipBlueprint,
  getVesselDisplayName,
  migrateShipId,
} from '../data/ships';

// ============================================================================
// PILLAR 3: EXPANDED VERSIONED SAVE SYSTEM (AUTOSAVE + BACKUP + 3 SLOTS + I/O)
// ============================================================================

export const SAVE_VERSION = 3;

export const STORAGE_KEYS = {
  autosave: 'driftline_autosave_v2',
  autosaveBackup: 'driftline_autosave_backup_v2',
  manualSlot1: 'driftline_manual_slot_1_v2',
  manualSlot2: 'driftline_manual_slot_2_v2',
  manualSlot3: 'driftline_manual_slot_3_v2',
  metaProgression: 'driftline_meta_progression_v2',
  legacyV1Autosave: AUTOSAVE_STORAGE_KEY,
} as const;

export type ManualSlotNumber = 1 | 2 | 3;

export interface SaveSlotPreview {
  shipName: string;
  shipClass: string;
  captainName?: string;
  shipId: ShipId;
  gameMode: GameMode;
  ironman: boolean;
  voyageDifficulty: VoyageDifficulty;
  sector: number;
  crewCount: number;
  hull: number;
  maxHull: number;
  score: number;
  playTimeSeconds: number;
  seed: string;
  savedAt: number;
  version: number;
}

export interface SaveEnvelope {
  kind: 'driftline_run_save';
  version: number;
  savedAt: number;
  preview: SaveSlotPreview;
  state: ExpeditionState;
}

export interface MetaEnvelope {
  kind: 'driftline_meta_save';
  version: number;
  savedAt: number;
  meta: MetaProgressionState;
}

export function buildSavePreview(state: ExpeditionState): SaveSlotPreview {
  const ship = getShipBlueprint(state.shipId, state.modularDesign);
  const captainName = sanitizeCaptainName(
    state.captainName ??
      state.crew?.find((c) => c.isCaptain)?.name ??
      state.crew?.[0]?.name,
    DEFAULT_CAPTAIN_NAME,
  );
  return {
    shipName: getVesselDisplayName(
      state.shipId,
      state.customShipName,
      state.modularDesign,
    ),
    shipClass: ship.className,
    captainName,
    shipId: state.shipId,
    gameMode: state.gameMode ?? 'standard',
    ironman: Boolean(state.ironman),
    voyageDifficulty: normalizeVoyageDifficulty(state.voyageDifficulty),
    sector: state.sector || 1,
    crewCount: Array.isArray(state.crew)
      ? state.crew.filter((c) => c.alive).length
      : 0,
    hull: state.resources?.hull ?? 0,
    maxHull: state.resources?.maxHull ?? 30,
    score: state.score ?? 0,
    playTimeSeconds: Math.round(state.playTimeSeconds ?? 0),
    seed: state.seed ?? 'DRFT-0000',
    savedAt: Date.now(),
    version: SAVE_VERSION,
  };
}

function getManualKey(slot: ManualSlotNumber): string {
  if (slot === 1) return STORAGE_KEYS.manualSlot1;
  if (slot === 2) return STORAGE_KEYS.manualSlot2;
  return STORAGE_KEYS.manualSlot3;
}

function safeLocalStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalStorageSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeLocalStorageRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function isValidExpeditionStateShape(
  raw: unknown,
): raw is ExpeditionState {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Partial<ExpeditionState>;
  return Boolean(
    typeof s.seed === 'string' &&
      s.map &&
      Array.isArray(s.map.nodes) &&
      s.map.nodes.length > 0 &&
      Array.isArray(s.map.edges) &&
      Array.isArray(s.crew) &&
      s.resources &&
      typeof s.resources.hull === 'number' &&
      s.systems &&
      typeof s.currentNodeId === 'string',
  );
}

function normalizeSavedDronesInPlace(state: ExpeditionState): void {
  if (state.droneSystems) {
    if (!Array.isArray(state.droneSystems.deployedOutOfCombatIds)) {
      state.droneSystems.deployedOutOfCombatIds = [];
    }
    if (
      !state.droneSystems.outOfCombatPartSpent ||
      typeof state.droneSystems.outOfCombatPartSpent !== 'object'
    ) {
      state.droneSystems.outOfCombatPartSpent = {};
    }
  }
  const enc = state.activeEncounter;
  if (enc) {
    enc.turnPhase = 'planning';
    if (Array.isArray(enc.activeDrones)) {
      enc.activeDrones = enc.activeDrones.map((d) => {
        const defTurns = getDroneLaunchChargeTurns(d.weaponId);
        const chargeTurns =
          typeof d.chargeTurns === 'number' && Number.isFinite(d.chargeTurns)
            ? Math.max(1, d.chargeTurns)
            : defTurns;
        const isDestroyed = d.status === 'destroyed' || d.state === 'destroyed';
        const chargeProgress =
          typeof d.chargeProgress === 'number' && Number.isFinite(d.chargeProgress)
            ? Math.max(0, Math.min(chargeTurns, d.chargeProgress))
            : isDestroyed
              ? 0
              : chargeTurns;
        const normalizedState = isDestroyed
          ? 'destroyed'
          : d.state === 'charging' ||
              d.state === 'ready' ||
              d.state === 'cooldown' ||
              d.state === 'docked'
            ? d.state
            : chargeProgress >= chargeTurns
              ? 'ready'
              : 'charging';
        const tgtAssign =
          d.targetAssignment ?? enc.weaponTargets?.[d.instanceId] ?? null;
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
      });
    }
  }
}

/**
 * Parses a versioned SaveEnvelope OR legacy v1 bare ExpeditionState cleanly.
 */
export function parseSaveEnvelope(rawStr: string): SaveEnvelope | null {
  try {
    const parsed = JSON.parse(rawStr) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    if (
      parsed.kind === 'driftline_run_save' &&
      isValidExpeditionStateShape(parsed.state)
    ) {
      const state = parsed.state;
      state.shipId = migrateShipId(state.shipId);
      for (const n of state.map.nodes) {
        if (typeof n.surveyed !== 'boolean') {
          n.surveyed =
            n.type === 'planet'
              ? Boolean(n.eventResolved && n.visibility === 'visited')
              : false;
        }
      }
      // SAVE_VERSION 2 → 3: default missing voyageDifficulty to 'medium'.
      const incomingVersion = Number(parsed.version) || 1;
      if (incomingVersion < 3 || !state.voyageDifficulty) {
        state.voyageDifficulty = normalizeVoyageDifficulty(state.voyageDifficulty);
      }
      normalizeSavedDronesInPlace(state);
      const computedPreview = buildSavePreview(state);
      const rawPreview =
        parsed.preview && typeof parsed.preview === 'object'
          ? (parsed.preview as Partial<SaveSlotPreview>)
          : null;
      const preview: SaveSlotPreview = rawPreview
        ? {
            ...computedPreview,
            ...rawPreview,
            shipName:
              rawPreview.shipName?.trim() || computedPreview.shipName,
            captainName:
              rawPreview.captainName?.trim() || computedPreview.captainName,
          }
        : computedPreview;
      return {
        kind: 'driftline_run_save',
        version: Number(parsed.version) || SAVE_VERSION,
        savedAt: Number(parsed.savedAt) || preview.savedAt || Date.now(),
        preview,
        state,
      };
    }

    // Legacy v1 bare ExpeditionState migration
    if (isValidExpeditionStateShape(parsed)) {
      const legacy = parsed as ExpeditionState;
      legacy.shipId = migrateShipId(legacy.shipId);
      for (const n of legacy.map.nodes) {
        if (typeof n.surveyed !== 'boolean') {
          n.surveyed =
            n.type === 'planet'
              ? Boolean(n.eventResolved && n.visibility === 'visited')
              : false;
        }
      }
      // v1 saves predate Voyage Difficulty — treat them as Medium.
      legacy.voyageDifficulty = normalizeVoyageDifficulty(legacy.voyageDifficulty);
      normalizeSavedDronesInPlace(legacy);
      const preview = buildSavePreview(legacy);
      return {
        kind: 'driftline_run_save',
        version: 1,
        savedAt: Date.now(),
        preview,
        state: legacy,
      };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Saves the current run to Autosave, rotating the previous valid autosave into
 * the Backup Autosave slot BEFORE overwriting!
 */
export function writeAutosaveWithBackup(state: ExpeditionState): SaveEnvelope | null {
  const existingRaw = safeLocalStorageGet(STORAGE_KEYS.autosave);
  if (existingRaw) {
    const existingValid = parseSaveEnvelope(existingRaw);
    if (existingValid) {
      safeLocalStorageSet(STORAGE_KEYS.autosaveBackup, existingRaw);
    }
  }

  const env: SaveEnvelope = {
    kind: 'driftline_run_save',
    version: SAVE_VERSION,
    savedAt: Date.now(),
    preview: buildSavePreview(state),
    state,
  };
  const ok = safeLocalStorageSet(STORAGE_KEYS.autosave, JSON.stringify(env));
  // Keep legacy key cleaned once migrated
  safeLocalStorageRemove(STORAGE_KEYS.legacyV1Autosave);
  return ok ? env : null;
}

export interface AutosaveInspection {
  envelope: SaveEnvelope | null;
  corrupted: boolean;
  hasBackup: boolean;
  backupPreview: SaveSlotPreview | null;
}

/**
 * Inspects Autosave (with v1 migration) and detects corruption so the Title Screen
 * can alert the player and offer "Restore Backup Autosave".
 */
export function inspectAutosave(): AutosaveInspection {
  const backupRaw = safeLocalStorageGet(STORAGE_KEYS.autosaveBackup);
  const backupEnv = backupRaw ? parseSaveEnvelope(backupRaw) : null;

  let raw = safeLocalStorageGet(STORAGE_KEYS.autosave);
  if (!raw) {
    // Check legacy v1 autosave key
    const legacyRaw = safeLocalStorageGet(STORAGE_KEYS.legacyV1Autosave);
    if (legacyRaw) {
      raw = legacyRaw;
    }
  }

  if (!raw) {
    return {
      envelope: null,
      corrupted: false,
      hasBackup: Boolean(backupEnv),
      backupPreview: backupEnv?.preview ?? null,
    };
  }

  const parsed = parseSaveEnvelope(raw);
  if (!parsed) {
    return {
      envelope: null,
      corrupted: true,
      hasBackup: Boolean(backupEnv),
      backupPreview: backupEnv?.preview ?? null,
    };
  }

  return {
    envelope: parsed,
    corrupted: false,
    hasBackup: Boolean(backupEnv),
    backupPreview: backupEnv?.preview ?? null,
  };
}

export function restoreBackupAutosave(): SaveEnvelope | null {
  const backupRaw = safeLocalStorageGet(STORAGE_KEYS.autosaveBackup);
  if (!backupRaw) return null;
  const parsed = parseSaveEnvelope(backupRaw);
  if (!parsed) return null;
  safeLocalStorageSet(STORAGE_KEYS.autosave, backupRaw);
  return parsed;
}

export function clearAutosave(includeBackup = false): void {
  safeLocalStorageRemove(STORAGE_KEYS.autosave);
  safeLocalStorageRemove(STORAGE_KEYS.legacyV1Autosave);
  if (includeBackup) {
    safeLocalStorageRemove(STORAGE_KEYS.autosaveBackup);
  }
}

// ============================================================================
// 3 MANUAL SAVE SLOTS
// ============================================================================

export function writeManualSlot(
  slot: ManualSlotNumber,
  state: ExpeditionState,
): SaveEnvelope | null {
  const env: SaveEnvelope = {
    kind: 'driftline_run_save',
    version: SAVE_VERSION,
    savedAt: Date.now(),
    preview: buildSavePreview(state),
    state,
  };
  const ok = safeLocalStorageSet(getManualKey(slot), JSON.stringify(env));
  return ok ? env : null;
}

export function readManualSlot(slot: ManualSlotNumber): SaveEnvelope | null {
  const raw = safeLocalStorageGet(getManualKey(slot));
  if (!raw) return null;
  return parseSaveEnvelope(raw);
}

export function deleteManualSlot(slot: ManualSlotNumber): void {
  safeLocalStorageRemove(getManualKey(slot));
}

export function listManualSlots(): Record<
  ManualSlotNumber,
  SaveSlotPreview | null
> {
  return {
    1: readManualSlot(1)?.preview ?? null,
    2: readManualSlot(2)?.preview ?? null,
    3: readManualSlot(3)?.preview ?? null,
  };
}

// ============================================================================
// META-PROGRESSION STORAGE (BLUEPRINTS, DESIGNS, ENDLESS, RECORDS, HISTORY)
// ============================================================================

export function normalizeMetaProgression(
  raw: unknown,
): MetaProgressionState {
  const base = createInitialMetaProgression();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<MetaProgressionState>;

  const blueprints = createEmptyBlueprintCollection();
  if (obj.blueprints && typeof obj.blueprints === 'object') {
    for (const id of ALL_BLUEPRINT_IDS) {
      const val = (obj.blueprints as Record<string, unknown>)[id as BlueprintId];
      if (val === 'owned' || val === 'partial' || val === 'none') {
        blueprints[id] = val;
      }
    }
  }

  const customDesigns: ModularShipDesign[] = Array.isArray(obj.customDesigns)
    ? obj.customDesigns
        .filter(
          (d): d is ModularShipDesign =>
            Boolean(d && typeof d === 'object' && typeof d.id === 'string'),
        )
        .slice(0, 3)
    : [];

  const records = {
    standard: {
      ...createEmptyModeRecords(),
      ...(obj.records?.standard ?? {}),
    },
    extended: {
      ...createEmptyModeRecords(),
      ...(obj.records?.extended ?? {}),
    },
    endless: {
      ...createEmptyModeRecords(),
      ...(obj.records?.endless ?? {}),
    },
  };

  // Per-difficulty records added in meta version 3. Older meta saves default
  // to empty tables; the aggregate `records` above remains for compatibility.
  const emptyByDiff = createEmptyRecordsByDifficulty();
  const rawByDiff =
    obj.recordsByDifficulty && typeof obj.recordsByDifficulty === 'object'
      ? (obj.recordsByDifficulty as Record<string, unknown>)
      : {};
  const recordsByDifficulty = emptyByDiff;
  for (const mode of ['standard', 'extended', 'endless'] as GameMode[]) {
    const modeRaw = rawByDiff[mode] as Record<string, unknown> | undefined;
    if (!modeRaw) continue;
    for (const d of ['easy', 'medium', 'hard', 'advanced'] as VoyageDifficulty[]) {
      const v = modeRaw[d] as Partial<typeof recordsByDifficulty[typeof mode][typeof d]> | undefined;
      if (v && typeof v === 'object') {
        recordsByDifficulty[mode][d] = {
          ...createEmptyModeRecords(),
          ...v,
        };
      }
    }
  }

  const runHistory = Array.isArray(obj.runHistory)
    ? obj.runHistory.slice(0, 20)
    : [];

  const loreCodex = Array.isArray(obj.loreCodex)
    ? Array.from(
        new Set(obj.loreCodex.filter((id): id is string => typeof id === 'string')),
      )
    : [];

  const cloakEscapesTotal =
    typeof obj.cloakEscapesTotal === 'number' &&
    Number.isFinite(obj.cloakEscapesTotal)
      ? Math.max(0, Math.floor(obj.cloakEscapesTotal))
      : 0;
  const combatVictoriesTotal =
    typeof obj.combatVictoriesTotal === 'number' &&
    Number.isFinite(obj.combatVictoriesTotal)
      ? Math.max(0, Math.floor(obj.combatVictoriesTotal))
      : 0;
  const relicContainersHackedTotal =
    typeof obj.relicContainersHackedTotal === 'number' &&
    Number.isFinite(obj.relicContainersHackedTotal)
      ? Math.max(0, Math.floor(obj.relicContainersHackedTotal))
      : 0;
  const reduceAnimations = Boolean(obj.reduceAnimations);
  const defaultWeaponTargeting: 'focus' | 'auto' =
    obj.defaultWeaponTargeting === 'auto' ? 'auto' : 'focus';
  const showHitChance =
    typeof obj.showHitChance === 'boolean' ? obj.showHitChance : true;
  const targetingTutorialSeen = Boolean(obj.targetingTutorialSeen);
  const droneLaunchTipSeen = Boolean(obj.droneLaunchTipSeen);
  const chapterZeroCompleted = Boolean(obj.chapterZeroCompleted);
  const unlockedManualIds = Array.isArray(obj.unlockedManualIds)
    ? Array.from(
        new Set(
          obj.unlockedManualIds.filter(
            (id): id is string => typeof id === 'string',
          ),
        ),
      )
    : [];
  let captainProfile: CaptainProfile | null = null;
  if (obj.captainProfile && typeof obj.captainProfile === 'object') {
    const rawCap = obj.captainProfile as Partial<CaptainProfile>;
    const validBg = CAPTAIN_BACKGROUNDS.some((b) => b.id === rawCap.background)
      ? rawCap.background!
      : 'navigator';
    const matchedPreset =
      CAPTAIN_PORTRAIT_PRESETS.find((p) => p.id === rawCap.portraitId) ??
      CAPTAIN_PORTRAIT_PRESETS[0];
    if (typeof rawCap.name === 'string' && rawCap.name.trim()) {
      captainProfile = {
        name: sanitizeCaptainName(rawCap.name, DEFAULT_CAPTAIN_NAME),
        shipName: sanitizeShipName(
          rawCap.shipName,
          DEFAULT_CHAPTER_ZERO_SHIP_NAME,
        ),
        portraitId: matchedPreset.id,
        species: matchedPreset.species,
        background: validBg,
      };
    }
  }
  const completedShips = Array.isArray(obj.completedShips)
    ? Array.from(
        new Set(
          obj.completedShips.filter((id): id is string => typeof id === 'string'),
        ),
      )
    : [];
  const unlockedShips = Array.isArray(obj.unlockedShips)
    ? Array.from(
        new Set(
          obj.unlockedShips.filter((id): id is string => typeof id === 'string'),
        ),
      )
    : [];

  return {
    version: SAVE_VERSION,
    blueprints,
    tesseraUnlockedNotified: Boolean(obj.tesseraUnlockedNotified),
    customDesigns,
    activeDesignId:
      typeof obj.activeDesignId === 'string' ? obj.activeDesignId : null,
    endlessUnlocked: Boolean(obj.endlessUnlocked),
    loreCodex,
    cloakEscapesTotal,
    combatVictoriesTotal,
    relicContainersHackedTotal,
    reduceAnimations,
    defaultWeaponTargeting,
    showHitChance,
    targetingTutorialSeen,
    droneLaunchTipSeen,
    chapterZeroCompleted,
    captainProfile,
    unlockedManualIds,
    completedShips,
    unlockedShips,
    records,
    recordsByDifficulty,
    runHistory,
  };
}

export function loadMetaProgression(): MetaProgressionState {
  const raw = safeLocalStorageGet(STORAGE_KEYS.metaProgression);
  if (!raw) return createInitialMetaProgression();
  try {
    return normalizeMetaProgression(JSON.parse(raw));
  } catch {
    return createInitialMetaProgression();
  }
}

export function saveMetaProgression(meta: MetaProgressionState): boolean {
  return safeLocalStorageSet(
    STORAGE_KEYS.metaProgression,
    JSON.stringify({...meta, version: SAVE_VERSION}),
  );
}

// ============================================================================
// EXPORT / IMPORT (BASE64 CODE & JSON FILE) FOR RUN SAVES & META-PROGRESSION
// ============================================================================

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function decodeUtf8Base64(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function exportRunSaveJson(state: ExpeditionState): string {
  const env: SaveEnvelope = {
    kind: 'driftline_run_save',
    version: SAVE_VERSION,
    savedAt: Date.now(),
    preview: buildSavePreview(state),
    state,
  };
  return JSON.stringify(env, null, 2);
}

export function exportRunSaveCode(state: ExpeditionState): string {
  const env: SaveEnvelope = {
    kind: 'driftline_run_save',
    version: SAVE_VERSION,
    savedAt: Date.now(),
    preview: buildSavePreview(state),
    state,
  };
  return `DRFT-RUN2:${encodeUtf8Base64(JSON.stringify(env))}`;
}

export function importRunSaveText(rawInput: string): {
  ok: boolean;
  envelope?: SaveEnvelope;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {ok: false, error: 'Input is empty. Paste a save code or JSON.'};
  }

  let jsonStr = trimmed;
  if (trimmed.startsWith('DRFT-RUN2:')) {
    try {
      jsonStr = decodeUtf8Base64(trimmed.slice('DRFT-RUN2:'.length).trim());
    } catch {
      return {ok: false, error: 'Corrupted save code: invalid Base64 encoding.'};
    }
  } else if (!trimmed.startsWith('{')) {
    try {
      jsonStr = decodeUtf8Base64(trimmed);
    } catch {
      return {
        ok: false,
        error: 'Unrecognized format. Expected DRFT-RUN2 code or JSON file.',
      };
    }
  }

  const parsed = parseSaveEnvelope(jsonStr);
  if (!parsed) {
    return {
      ok: false,
      error:
        'Invalid Run Save schema. Missing map, crew, resources, or vessel telemetry.',
    };
  }
  return {ok: true, envelope: parsed};
}

export function exportMetaJson(meta: MetaProgressionState): string {
  const env: MetaEnvelope = {
    kind: 'driftline_meta_save',
    version: SAVE_VERSION,
    savedAt: Date.now(),
    meta,
  };
  return JSON.stringify(env, null, 2);
}

export function exportMetaCode(meta: MetaProgressionState): string {
  const env: MetaEnvelope = {
    kind: 'driftline_meta_save',
    version: SAVE_VERSION,
    savedAt: Date.now(),
    meta,
  };
  return `DRFT-META2:${encodeUtf8Base64(JSON.stringify(env))}`;
}

export function importMetaText(rawInput: string): {
  ok: boolean;
  meta?: MetaProgressionState;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {ok: false, error: 'Input is empty. Paste a Meta-Progression code or JSON.'};
  }

  let jsonStr = trimmed;
  if (trimmed.startsWith('DRFT-META2:')) {
    try {
      jsonStr = decodeUtf8Base64(trimmed.slice('DRFT-META2:'.length).trim());
    } catch {
      return {ok: false, error: 'Corrupted Meta code: invalid Base64 encoding.'};
    }
  } else if (!trimmed.startsWith('{')) {
    try {
      jsonStr = decodeUtf8Base64(trimmed);
    } catch {
      return {
        ok: false,
        error: 'Unrecognized format. Expected DRFT-META2 code or JSON file.',
      };
    }
  }

  try {
    const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
    if (
      parsed &&
      parsed.kind === 'driftline_meta_save' &&
      parsed.meta &&
      typeof parsed.meta === 'object'
    ) {
      return {ok: true, meta: normalizeMetaProgression(parsed.meta)};
    }
    if (parsed && typeof parsed === 'object' && 'blueprints' in parsed) {
      return {ok: true, meta: normalizeMetaProgression(parsed)};
    }
    return {
      ok: false,
      error: 'Invalid Meta-Progression file: expected blueprints, records & archive.',
    };
  } catch {
    return {ok: false, error: 'Invalid JSON syntax in Meta-Progression data.'};
  }
}

export function triggerJsonDownload(filename: string, content: string): void {
  try {
    const blob = new Blob([content], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch {
    // Fallback ignored
  }
}
