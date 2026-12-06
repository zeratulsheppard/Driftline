import {Crosshair, Eye, EyeOff, RotateCcw, Shield, Sparkles, X} from 'lucide-react';
import React from 'react';
import {EncounterAction, isEnemyActive} from '../../game/simulation';
import type {
  ActiveCombatDroneRuntime,
  ActiveEncounter,
  CombatEnemy,
  CombatTurnPhase,
  DroneCombatState,
  ExpeditionState,
} from '../../game/types';
import {resolveEnemyTemplateId} from '../data/encounters';
import {
  canManuallyTargetSystems,
  createDefaultWeaponAssignment,
  createEnemySystemHealth,
  evaluateTargetPreview,
  getWeaponTargetingCapability,
  INTERNAL_SYSTEM_ORDER,
  InternalSystemId,
  SYSTEM_TARGET_META,
  TargetableSystemId,
  WeaponTargetAssignment,
} from '../data/targeting';
import {
  getEffectiveWeaponStats,
  getWeaponDef,
  isAttackingDrone,
  isDefensiveDrone,
  isSupportHealDrone,
  OwnedWeaponInstance,
} from '../data/weapons';
import {
  InterceptionBurstSvg,
  ProceduralEnemyArt,
  TargetingIconSvg,
  TargetModeBadge,
  UnifiedDroneArt,
} from './UnifiedArtLibrary';

// ============================================================================
// 1. 5-STYLE COLOR-CODED SVG TARGETING LINES BANNER (PLAYER WEAPONS -> HOSTILES)
// ============================================================================

export function CombatTargetingLinesSvg({
  exp,
  enc,
  reducedMotion = false,
}: {
  exp: ExpeditionState;
  enc: ActiveEncounter;
  reducedMotion?: boolean;
}) {
  if (!(enc.showTargetLines ?? true)) return null;

  const sources: Array<{
    id: string;
    label: string;
    weaponId: string;
    assignment: WeaponTargetAssignment;
  }> = [];

  for (const hp of exp.hardpoints ?? []) {
    if (!hp.weapon || !hp.powered) continue;
    const def = getWeaponDef(hp.weapon.weaponId);
    if (def.isDrone) continue;
    const assign =
      enc.weaponTargets?.[hp.id] ??
      createDefaultWeaponAssignment(hp.id, def, enc, 'focus');
    sources.push({
      id: hp.id,
      label: def.shortName,
      weaponId: hp.weapon.weaponId,
      assignment: assign,
    });
  }

  for (const drn of enc.activeDrones ?? []) {
    if (drn.status === 'destroyed' || drn.state === 'destroyed') continue;
    const def = getWeaponDef(drn.weaponId);
    if (!isAttackingDrone(drn.weaponId) && !isDefensiveDrone(drn.weaponId)) {
      continue;
    }
    const assign =
      enc.weaponTargets?.[drn.instanceId] ??
      drn.targetAssignment ??
      createDefaultWeaponAssignment(drn.instanceId, def, enc, 'focus');
    sources.push({
      id: drn.instanceId,
      label: `${def.shortName} (Drn)`,
      weaponId: drn.weaponId,
      assignment: assign,
    });
  }

  const activeEnemies = enc.enemies.filter((e) => isEnemyActive(e));
  if (sources.length === 0 || activeEnemies.length === 0) return null;

  const rowH = 22;
  const svgH = Math.max(58, Math.max(sources.length, activeEnemies.length) * rowH + 18);

  return (
    <div className="bg-[#060c13] border border-cyan-500/35 rounded-lg p-1.5 overflow-hidden">
      <div className="flex items-center justify-between text-[8px] uppercase font-black text-cyan-300 px-1 mb-0.5">
        <span>FIRE-CONTROL VECTORS ({sources.length} ACTIVE)</span>
        <span className="text-slate-400">
          SOLID=DIRECT · DASH=MSL · ARC=BEAM · WAVE=ION · RING=AOE
        </span>
      </div>
      <svg
        viewBox={`0 0 420 ${svgH}`}
        className="w-full h-auto max-h-28"
        aria-label="Color-coded weapon-to-target firing vectors">
        {/* Left column: Player Weapons & Drones */}
        {sources.map((src, sIdx) => {
          const def = getWeaponDef(src.weaponId);
          const cap = getWeaponTargetingCapability(def);
          const sy = 14 + sIdx * rowH;

          // Determine target Y on right column
          let tIdx = 0;
          if (src.assignment.enemyId) {
            const idx = activeEnemies.findIndex((e) => e.id === src.assignment.enemyId);
            if (idx >= 0) tIdx = idx;
          } else {
            const sel = enc.enemies[enc.selectedEnemyIndex];
            const idx = sel ? activeEnemies.findIndex((e) => e.id === sel.id) : 0;
            tIdx = idx >= 0 ? idx : 0;
          }
          const ty = 14 + tIdx * rowH;
          const x1 = 116;
          const x2 = 296;
          const midX = (x1 + x2) / 2;

          return (
            <g key={src.id}>
              <rect
                x="4"
                y={sy - 8}
                width="110"
                height="16"
                rx="3"
                fill="#0b1522"
                stroke={cap.lineColor}
                strokeOpacity="0.65"
                strokeWidth="1"
              />
              <text
                x="10"
                y={sy + 3}
                fill="#e2e8f0"
                fontSize="8.5"
                fontWeight="700"
                fontFamily="monospace">
                {src.label.slice(0, 15)}
              </text>

              {/* 5 Color-Coded Weapon-to-Target Line Styles */}
              {cap.lineStyle === 'area' ? (
                <g>
                  <line
                    x1={x1}
                    y1={sy}
                    x2={midX + 34}
                    y2={svgH / 2}
                    stroke={cap.lineColor}
                    strokeWidth="2"
                    strokeDasharray="5 3"
                  />
                  <circle
                    cx={midX + 54}
                    cy={svgH / 2}
                    r={Math.min(24, svgH * 0.38)}
                    fill={cap.lineColor}
                    fillOpacity="0.14"
                    stroke={cap.lineColor}
                    strokeWidth="1.8"
                  />
                  <circle
                    cx={midX + 54}
                    cy={svgH / 2}
                    r={Math.min(13, svgH * 0.22)}
                    fill="none"
                    stroke={cap.lineColor}
                    strokeDasharray="3 2"
                    strokeWidth="1.4"
                  />
                </g>
              ) : cap.lineStyle === 'ion' ? (
                <path
                  d={`M ${x1} ${sy} L ${x1 + 30} ${sy - 6} L ${x1 + 60} ${(sy + ty) / 2 + 6} L ${x1 + 95} ${(sy + ty) / 2 - 6} L ${x1 + 135} ${ty + 5} L ${x2} ${ty}`}
                  fill="none"
                  stroke={cap.lineColor}
                  strokeWidth="2"
                  className={reducedMotion ? '' : 'animate-pulse'}
                />
              ) : cap.lineStyle === 'beam' ? (
                <g>
                  <path
                    d={`M ${x1} ${sy} Q ${midX} ${Math.min(sy, ty) - 10} ${x2} ${ty}`}
                    fill="none"
                    stroke={cap.lineColor}
                    strokeOpacity="0.32"
                    strokeWidth="8"
                  />
                  <path
                    d={`M ${x1} ${sy} Q ${midX} ${Math.min(sy, ty) - 10} ${x2} ${ty}`}
                    fill="none"
                    stroke={cap.lineColor}
                    strokeWidth="2"
                  />
                </g>
              ) : cap.lineStyle === 'missile' ? (
                <path
                  d={`M ${x1} ${sy} Q ${midX} ${Math.min(sy, ty) - 14} ${x2} ${ty}`}
                  fill="none"
                  stroke={cap.lineColor}
                  strokeWidth="2"
                  strokeDasharray="6 4"
                  className={reducedMotion ? '' : 'animate-pulse'}
                />
              ) : (
                <line
                  x1={x1}
                  y1={sy}
                  x2={x2}
                  y2={ty}
                  stroke={cap.lineColor}
                  strokeWidth="2.2"
                />
              )}

              {cap.lineStyle !== 'area' && (
                <polygon
                  points={`${x2 + 2},${ty} ${x2 - 6},${ty - 4} ${x2 - 6},${ty + 4}`}
                  fill={cap.lineColor}
                />
              )}
            </g>
          );
        })}

        {/* Right column: Active Hostile Ships */}
        {activeEnemies.map((foe, eIdx) => {
          const ey = 14 + eIdx * rowH;
          return (
            <g key={foe.id}>
              <rect
                x="300"
                y={ey - 8}
                width="116"
                height="16"
                rx="3"
                fill="#1d0c10"
                stroke="#ef4444"
                strokeOpacity="0.7"
                strokeWidth="1"
              />
              <text
                x="306"
                y={ey + 3}
                fill="#fca5a5"
                fontSize="8.5"
                fontWeight="700"
                fontFamily="monospace">
                {foe.name.slice(0, 16)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ============================================================================
// 2. INTERCEPTION FX BANNER (FLASH & SHATTER BURST WHEN PD/FLAK/DRONE BLOCKS)
// ============================================================================

export function InterceptionFxBanner({
  enc,
  reducedMotion = false,
}: {
  enc: ActiveEncounter;
  reducedMotion?: boolean;
}) {
  const recent = (enc.interceptionEvents ?? []).filter(
    (ev) => ev.turn >= enc.turn - 1,
  );
  if (recent.length === 0) return null;

  return (
    <div className="bg-sky-950/70 border border-sky-400 rounded-lg px-2.5 py-1.5 flex items-center gap-2">
      <InterceptionBurstSvg
        reducedMotion={reducedMotion}
        className="w-8 h-8 shrink-0"
      />
      <div className="min-w-0 flex-1 text-[10px] leading-snug">
        <div className="font-black text-sky-200 uppercase">
          INTERCEPTION CONFIRMED ({recent.length})
        </div>
        {recent.slice(0, 2).map((ev) => (
          <div key={ev.id} className="text-amber-200 truncate">
            ★ {ev.blockerName} shattered {ev.enemyName}&apos;s{' '}
            {ev.threatKind.replace('incoming_', '').toUpperCase()}!
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 3. INTERACTIVE TARGET PICKER (BOTTOM SHEET ON PORTRAIT / PANEL ON DESKTOP)
// ============================================================================

export function TargetPickerSheet({
  exp,
  enc,
  sourceId,
  weaponInst,
  curCharge,
  maxCharge,
  isPowered,
  assistOn,
  showHitChance,
  isPortrait,
  reducedMotion = false,
  reduceEffects = false,
  onAction,
  onClose,
}: {
  exp: ExpeditionState;
  enc: ActiveEncounter;
  sourceId: string;
  weaponInst: OwnedWeaponInstance;
  curCharge: number;
  maxCharge: number;
  isPowered: boolean;
  assistOn: boolean;
  showHitChance: boolean;
  isPortrait: boolean;
  reducedMotion?: boolean;
  reduceEffects?: boolean;
  onAction: (action: EncounterAction) => void;
  onClose: () => void;
}) {
  const st = getEffectiveWeaponStats(weaponInst);
  const def = st.def;
  const cap = getWeaponTargetingCapability(def);
  const sysPerm = canManuallyTargetSystems(exp, def);
  const assignment =
    enc.weaponTargets?.[sourceId] ??
    createDefaultWeaponAssignment(sourceId, def, enc, 'focus');
  const preview = evaluateTargetPreview(
    exp,
    enc,
    weaponInst,
    assignment,
    curCharge,
    maxCharge,
    assistOn,
    isPowered,
  );
  const activeEnemies = enc.enemies.filter((e) => isEnemyActive(e));
  const incomingThreats = (enc.incomingThreats ?? []).filter(
    (t) => !t.intercepted,
  );
  const enemyDrones = activeEnemies.flatMap((foe) =>
    (foe.activeEnemyDrones ?? [])
      .filter((d) => !d.destroyed)
      .map((drone) => ({drone, owner: foe})),
  );

  const assignTarget = (patch: Partial<WeaponTargetAssignment>) => {
    onAction({type: 'assign_weapon_target', sourceId, assignment: patch});
  };

  const innerContent = (
    <div className="flex flex-col gap-2.5 text-xs font-mono">
      {/* Header: Weapon + Live Hit Chance + Warnings */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Crosshair size={14} className="text-amber-300 shrink-0" />
            <span className="font-black text-slate-100 truncate">
              TARGET: {def.name} {st.tierLabel}
            </span>
            <TargetModeBadge
              mode={assignment.mode}
              retargeting={(assignment.retargetDelay ?? 0) > 0}
            />
          </div>
          {showHitChance && (
            <div className="text-[11px] text-cyan-200 font-bold mt-0.5">
              {preview.summaryText}
            </div>
          )}
          <div className="text-[9px] text-slate-400 mt-0.5">
            System Lock: {sysPerm.allowed ? `✓ ${sysPerm.reason}` : `AUTO (${sysPerm.reason})`}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-w-[44px] min-h-[44px] rounded-lg border border-slate-700 bg-[#070c12] text-slate-200 hover:border-cyan-400 flex items-center justify-center shrink-0">
          <X size={16} />
        </button>
      </div>

      {/* Smart Warnings */}
      {preview.warnings.length > 0 && (
        <div className="flex flex-col gap-1">
          {preview.warnings.map((w, i) => (
            <div
              key={i}
              className={`px-2 py-1 rounded border text-[10px] font-bold ${
                w.severity === 'crimson'
                  ? 'bg-red-950/75 border-red-500 text-red-200'
                  : 'bg-amber-950/70 border-amber-400 text-amber-200'
              }`}>
              ⚠ {w.text}
            </div>
          ))}
        </div>
      )}

      {/* Quick Action Bar: Auto / Focus All / Prev Turn / Toggle Lines */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() =>
            assignTarget({
              mode: 'auto',
              targetKind: cap.isPassiveInterceptOnly ? 'incoming' : 'ship',
              enemyId: null,
              systemId: 'hull',
              threatId: null,
            })
          }
          className={`min-h-[40px] px-2.5 rounded-lg border text-[10px] font-black ${
            assignment.mode === 'auto'
              ? 'bg-cyan-400 text-slate-950 border-cyan-200'
              : 'bg-[#070c12] border-slate-700 text-slate-200'
          }`}>
          AUTO MODE
        </button>

        {!cap.isAreaWeapon && !cap.isPassiveInterceptOnly && activeEnemies[0] && (
          <button
            type="button"
            onClick={() =>
              onAction({
                type: 'assign_all_to_target',
                enemyId: assignment.enemyId ?? activeEnemies[0].id,
                systemId: assignment.systemId,
              })
            }
            className="min-h-[40px] px-2.5 rounded-lg border border-amber-400/75 bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 text-[10px] font-black">
            FOCUS ALL ON THIS TARGET
          </button>
        )}

        {enc.previousTurnTargets &&
          Object.keys(enc.previousTurnTargets).length > 0 && (
            <button
              type="button"
              onClick={() => onAction({type: 'restore_previous_targets'})}
              className="min-h-[40px] px-2.5 rounded-lg border border-slate-700 bg-[#070c12] hover:border-cyan-400 text-slate-200 text-[10px] font-bold flex items-center gap-1">
              <RotateCcw size={12} /> PREV TURN
            </button>
          )}

        <button
          type="button"
          onClick={() => onAction({type: 'toggle_target_lines'})}
          className="min-h-[40px] px-2.5 rounded-lg border border-slate-700 bg-[#070c12] hover:border-cyan-400 text-cyan-200 text-[10px] font-bold flex items-center gap-1 ml-auto">
          {enc.showTargetLines ?? true ? <Eye size={12} /> : <EyeOff size={12} />}
          <span>LINES: {enc.showTargetLines ?? true ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* SECTION A: INCOMING THREATS (For Point Defense, Flak & Defense Drones!) */}
      {cap.canInterceptIncoming && (
        <div className="bg-[#070c12] border border-sky-500/45 rounded-lg p-2 flex flex-col gap-1.5">
          <div className="text-[10px] font-black uppercase text-sky-300 flex items-center gap-1.5">
            <Shield size={12} />
            <span>INCOMING THREATS ({incomingThreats.length} PREVIEWED)</span>
          </div>
          {incomingThreats.length === 0 ? (
            <div className="text-[10px] text-slate-400">
              No telegraphed missiles, torpedoes, or attack drones this turn — Auto Guard standing by.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {incomingThreats.map((th) => {
                const selected =
                  assignment.targetKind === 'incoming' &&
                  assignment.threatId === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() =>
                      assignTarget({
                        mode: 'manual',
                        targetKind: 'incoming',
                        threatId: th.id,
                        enemyId: th.ownerEnemyId,
                      })
                    }
                    className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-left flex items-center gap-2 ${
                      selected
                        ? 'bg-sky-950/85 border-sky-300 text-sky-100'
                        : 'bg-[#0b131d] border-slate-700 text-slate-200 hover:border-sky-400'
                    }`}>
                    <TargetingIconSvg
                      iconId={`target_${th.kind}`}
                      className="w-7 h-7 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-black truncate">
                        {th.label}
                      </div>
                      <div className="text-[9px] text-amber-300 truncate">
                        From {th.ownerName} → {SYSTEM_TARGET_META[th.targetPlayerSystem].label}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION B: ACTIVE ENEMY DRONES (Target directly to shoot down!) */}
      {cap.canTargetEnemyDrones && enemyDrones.length > 0 && (
        <div className="bg-[#070c12] border border-red-500/50 rounded-lg p-2 flex flex-col gap-1.5">
          <div className="text-[10px] font-black uppercase text-red-300">
            ACTIVE ENEMY DRONES ({enemyDrones.length}) — SHOOT DOWN DIRECTLY
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {enemyDrones.map(({drone, owner}) => {
              const selected =
                assignment.targetKind === 'enemy_drone' &&
                assignment.threatId === drone.id;
              return (
                <button
                  key={drone.id}
                  type="button"
                  onClick={() =>
                    assignTarget({
                      mode: 'manual',
                      targetKind: 'enemy_drone',
                      threatId: drone.id,
                      enemyId: owner.id,
                    })
                  }
                  className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-left flex items-center gap-2 ${
                    selected
                      ? 'bg-red-950/85 border-red-300 text-red-100'
                      : 'bg-[#0b131d] border-slate-700 text-slate-200 hover:border-red-400'
                  }`}>
                  <UnifiedDroneArt
                    droneId={drone.droneId}
                    hostile
                    state={drone.hull < drone.maxHull ? 'damaged' : 'active'}
                    reducedMotion={reducedMotion}
                    className="w-8 h-8 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-black text-red-200 truncate">
                      {drone.name} ({drone.hull}/{drone.maxHull} HP)
                    </div>
                    <div className="text-[9px] text-slate-400 truncate">
                      Carrier: {owner.name}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION C: ENEMY SHIPS & EXPANDABLE 7-SYSTEM PICKER */}
      {!cap.isAreaWeapon && !cap.isPassiveInterceptOnly && (
        <div className="flex flex-col gap-2">
          {activeEnemies.map((foe) => {
            const isShipSelected =
              (assignment.targetKind === 'ship' ||
                assignment.targetKind === 'system') &&
              (assignment.enemyId === foe.id ||
                (!assignment.enemyId &&
                  foe.id === enc.enemies[enc.selectedEnemyIndex]?.id));
            const tplId = resolveEnemyTemplateId(foe);
            const hullRatio = foe.hull / Math.max(1, foe.maxHull);
            const dmgState =
              hullRatio <= 0.35
                ? 'critical'
                : hullRatio <= 0.72
                  ? 'damaged'
                  : 'intact';
            const sysHealth =
              foe.systemHealth ?? createEnemySystemHealth(foe);

            return (
              <div
                key={foe.id}
                className={`rounded-xl border p-2.5 flex flex-col gap-2 ${
                  isShipSelected
                    ? 'bg-[#0e1a27] border-amber-400'
                    : 'bg-[#070c12] border-slate-700'
                }`}>
                <div className="flex items-center gap-2.5">
                  <div className="w-24 h-12 shrink-0 rounded bg-[#050a10] border border-red-900/60 overflow-hidden">
                    <ProceduralEnemyArt
                      templateId={tplId}
                      damageState={dmgState}
                      isLeader={Boolean(foe.isLeader)}
                      showSystemZones={sysPerm.allowed}
                      systemHealth={sysHealth}
                      highlightedSystem={
                        isShipSelected ? assignment.systemId ?? 'hull' : null
                      }
                      onClickSystem={
                        sysPerm.allowed
                          ? (sys) =>
                              assignTarget({
                                mode: 'manual',
                                targetKind: sys === 'hull' ? 'ship' : 'system',
                                enemyId: foe.id,
                                systemId: sys,
                                threatId: null,
                              })
                          : undefined
                      }
                      reducedMotion={reducedMotion}
                      reduceEffects={reduceEffects}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-red-300 truncate">
                        {foe.isLeader ? '★ ' : ''}
                        {foe.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          assignTarget({
                            mode: 'manual',
                            targetKind: 'ship',
                            enemyId: foe.id,
                            systemId: 'hull',
                            threatId: null,
                          })
                        }
                        className={`min-h-[36px] px-2.5 rounded border text-[10px] font-black shrink-0 ${
                          isShipSelected && assignment.systemId === 'hull'
                            ? 'bg-amber-400 text-slate-950 border-amber-200'
                            : 'bg-[#0b131d] border-slate-600 text-slate-200 hover:border-amber-400'
                        }`}>
                        LOCK HULL
                      </button>
                    </div>
                    <div className="text-[10px] text-slate-300 mt-0.5">
                      HULL {foe.hull}/{foe.maxHull} · SHD {foe.shields}/{foe.maxShields} ·{' '}
                      <span
                        className={
                          foe.enemyTypeTag === 'ORGANIC'
                            ? 'text-lime-300 font-bold'
                            : 'text-cyan-300 font-bold'
                        }>
                        {foe.enemyTypeTag}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Clickable 7-System List (Health bars + Status Icons + Disabled/Ion Overlays!) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                  {INTERNAL_SYSTEM_ORDER.map((sysId) => {
                    const sMeta = SYSTEM_TARGET_META[sysId];
                    const stInfo = sysHealth[sysId];
                    const pct = Math.round(
                      (stInfo.hp / Math.max(1, stInfo.maxHp)) * 100,
                    );
                    const isIon = stInfo.ionTurns > 0;
                    const isOff = stInfo.disabledTurns > 0 || stInfo.hp <= 0;
                    const isPicked =
                      isShipSelected &&
                      assignment.targetKind === 'system' &&
                      assignment.systemId === sysId;
                    const barCol =
                      stInfo.hp <= 0
                        ? '#64748b'
                        : isIon
                          ? '#22d3ee'
                          : isOff || pct <= 35
                            ? '#ef4444'
                            : pct < 100
                              ? '#f59e0b'
                              : '#34d399';

                    return (
                      <button
                        key={sysId}
                        type="button"
                        disabled={!sysPerm.allowed}
                        title={
                          sysPerm.allowed
                            ? `${sMeta.label}: ${sMeta.effectOnDisable}`
                            : sysPerm.reason
                        }
                        onClick={() =>
                          assignTarget({
                            mode: 'manual',
                            targetKind: 'system',
                            enemyId: foe.id,
                            systemId: sysId,
                            threatId: null,
                          })
                        }
                        className={`min-h-[44px] px-1.5 py-1 rounded-lg border text-left flex flex-col justify-between gap-1 disabled:opacity-45 ${
                          isPicked
                            ? 'bg-amber-950/75 border-amber-300 text-amber-100'
                            : 'bg-[#0b131d] border-slate-800 hover:border-cyan-400 text-slate-200'
                        }`}>
                        <div className="flex items-center justify-between gap-1">
                          <span className="flex items-center gap-1 min-w-0">
                            <TargetingIconSvg
                              iconId={`target_${sysId}`}
                              className="w-4 h-4 shrink-0"
                            />
                            <span className="text-[9px] font-black truncate">
                              {sMeta.short}
                            </span>
                          </span>
                          <span
                            className="text-[8px] font-black shrink-0"
                            style={{color: barCol}}>
                            {stInfo.hp <= 0
                              ? '✖'
                              : isIon
                                ? `⚡${stInfo.ionTurns}t`
                                : stInfo.disabledTurns > 0
                                  ? `OFF ${stInfo.disabledTurns}t`
                                  : `${stInfo.hp}/${stInfo.maxHp}`}
                          </span>
                        </div>
                        <div className="h-1 bg-slate-900 rounded overflow-hidden">
                          <div
                            className="h-full"
                            style={{width: `${pct}%`, backgroundColor: barCol}}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // Mobile Portrait: Bottom Sheet! Landscape/Desktop: Side/Floating Panel!
  if (isPortrait) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 bg-black/75 flex flex-col justify-end">
        <div className="w-full max-h-[80dvh] overflow-y-auto touch-auto bg-[#0b131d] border-t-2 border-amber-400 rounded-t-2xl p-3 shadow-2xl">
          <div className="w-10 h-1 rounded-full bg-slate-600 mx-auto mb-2" />
          {innerContent}
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-end p-3">
      <div className="w-full max-w-xl max-h-[calc(100dvh-24px)] overflow-y-auto touch-auto bg-[#0b131d] border-2 border-amber-400 rounded-xl p-3.5 shadow-2xl">
        {innerContent}
      </div>
    </div>
  );
}

// ============================================================================
// 4. FIRST MULTI-ENEMY FIGHT 1-TIME TARGETING TUTORIAL OVERLAY
// ============================================================================

export function MultiEnemyTargetingTutorial({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] bg-black/82 flex flex-col items-center justify-center p-3">
      <div className="w-full max-w-md max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#0b131d] border-2 border-cyan-400 rounded-xl p-4 [@media(max-height:450px)]:p-3 flex flex-col gap-2.5 shadow-2xl font-mono">
        <div className="flex items-center gap-2 text-cyan-300">
          <Sparkles size={16} />
          <span className="text-[10px] font-black uppercase tracking-widest">
            TACTICAL BRIEFING // MULTI-SHIP COMBAT
          </span>
        </div>
        <h3 className="driftline-display text-lg font-black text-slate-100 leading-tight">
          PER-WEAPON TARGETING
        </h3>
        <div className="flex flex-col gap-2 text-xs text-slate-200 leading-snug">
          <div className="bg-[#070c12] border border-cyan-500/40 rounded-lg p-2">
            <strong className="text-cyan-300">FOCUS:</strong> Concentrate all
            weapons &amp; drones onto one priority enemy (default for fast fights).
          </div>
          <div className="bg-[#070c12] border border-amber-500/45 rounded-lg p-2">
            <strong className="text-amber-300">MANUAL:</strong> Tap any weapon or
            launched drone (or drag on desktop) to split fire across different
            ships, target specific enemy systems (Weapons, Shields, Engines,
            Drone Control), or intercept incoming missiles!
          </div>
          <div className="bg-[#070c12] border border-slate-700 rounded-lg p-2">
            <strong className="text-slate-200">AUTO:</strong> Weapons
            automatically engage surviving hostiles (and fall back to AUTO if
            their target is destroyed). Changing a mid-charge weapon adds +1t
            delay unless mitigated by Weapons Security Lv.4+ or Precision Stance.
          </div>
        </div>
        <button
          type="button"
          autoFocus
          onClick={onDismiss}
          className="w-full min-h-[48px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-sm">
          GOT IT — ENGAGE TARGETING
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 5. 4-PHASE COMBAT FLOW STRIP (PLANNING ▸ FIRING ▸ ENEMY RESPONSE ▸ RESOLUTION)
// ============================================================================

const PHASE_STEPS: Array<{id: CombatTurnPhase; num: number; label: string; short: string; tip: string}> = [
  {
    id: 'planning',
    num: 1,
    label: 'PLANNING',
    short: '1. PLAN',
    tip: 'Allocate Reactor Power, launch/recall drones, assign targets, and use defensive abilities freely without advancing enemy turns.',
  },
  {
    id: 'firing',
    num: 2,
    label: 'FIRING',
    short: '2. FIRE',
    tip: 'All Ready weapons and Ready attacking drones fire together in one synchronized volley.',
  },
  {
    id: 'enemy_response',
    num: 3,
    label: 'ENEMY RESPONSE',
    short: '3. ENEMY',
    tip: 'Surviving hostiles execute telegraphed attacks while Point Defense, Flak, and Ready Defense Drones intercept incoming threats.',
  },
  {
    id: 'resolution',
    num: 4,
    label: 'RESOLUTION',
    short: '4. RESOLVE',
    tip: 'Repair/Mender drones heal hull & crew, charging weapons/drones advance charge bars, shields regenerate, and cooldowns tick.',
  },
];

export function CombatTurnPhaseStrip({
  phase = 'planning',
  compact = false,
}: {
  phase?: CombatTurnPhase;
  compact?: boolean;
}) {
  return (
    <div
      role="status"
      aria-label={`Combat Turn Phase: ${phase.replace('_', ' ')}`}
      className="shrink-0 w-full bg-[#070d15] border-b border-slate-800 px-2 py-1 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
      {PHASE_STEPS.map((step, idx) => {
        const isActive = step.id === phase;
        const activeCls =
          step.id === 'planning'
            ? 'bg-cyan-400 text-slate-950 border-cyan-200'
            : step.id === 'firing'
              ? 'bg-amber-400 text-slate-950 border-amber-200'
              : step.id === 'enemy_response'
                ? 'bg-red-500 text-slate-950 border-red-200'
                : 'bg-emerald-400 text-slate-950 border-emerald-200';
        return (
          <React.Fragment key={step.id}>
            <div
              title={step.tip}
              className={`flex-1 min-w-0 px-1.5 py-1 rounded border text-center font-black whitespace-nowrap truncate transition-all ${
                compact ? 'text-[9px]' : 'text-[9px] sm:text-[10px]'
              } ${
                isActive
                  ? activeCls
                  : 'bg-[#0b131d] border-slate-800 text-slate-500'
              }`}>
              {compact ? step.short : `${step.num}. ${step.label}`}
            </div>
            {idx < PHASE_STEPS.length - 1 && (
              <span className="text-[10px] text-slate-600 font-black shrink-0">
                ▸
              </span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ============================================================================
// 6. EXPLICIT 6-STATE DRONE BADGE + WEAPON-PARITY CHARGE PROGRESS BAR
// ============================================================================

export function getDroneStateMeta(
  state: DroneCombatState,
  weaponId: string,
  chargeProgress: number,
  chargeTurns: number,
  cooldownTurns = 0,
): {label: string; badgeCls: string; tooltip: string; barPct: number; barColor: string} {
  const isAtk = isAttackingDrone(weaponId);
  const isDef = isDefensiveDrone(weaponId);
  const isHeal = isSupportHealDrone(weaponId);

  if (state === 'destroyed') {
    return {
      label: 'DESTROYED',
      badgeCls: 'bg-red-950/90 border-red-500 text-red-200',
      tooltip: 'Destroyed in combat — permanently lost for this run.',
      barPct: 0,
      barColor: '#ef4444',
    };
  }
  if (state === 'docked') {
    return {
      label: 'DOCKED',
      badgeCls: 'bg-slate-900 border-slate-600 text-slate-300',
      tooltip: 'Stored in Drone Hold (0 Reactor Power used). Launch during Planning without advancing enemy turns.',
      barPct: 0,
      barColor: '#64748b',
    };
  }
  if (state === 'launching') {
    return {
      label: 'LAUNCHING',
      badgeCls: 'bg-cyan-950/90 border-cyan-300 text-cyan-200 animate-pulse',
      tooltip: 'Deploying from drone bay (~400ms transition). Does not trigger enemy turns.',
      barPct: chargeTurns > 0 ? Math.round((chargeProgress / chargeTurns) * 100) : 50,
      barColor: '#22d3ee',
    };
  }
  if (state === 'cooldown') {
    return {
      label: `COOLDOWN${cooldownTurns > 0 ? ` (${cooldownTurns}t)` : ''}`,
      badgeCls: 'bg-orange-950/90 border-orange-400 text-orange-200',
      tooltip: 'Heavy drone cycling capacitors after firing — will begin recharging next Resolution.',
      barPct: 15,
      barColor: '#f97316',
    };
  }
  if (state === 'charging') {
    const pct = Math.max(
      8,
      Math.min(100, Math.round((chargeProgress / Math.max(1, chargeTurns)) * 100)),
    );
    return {
      label: `CHARGING (${chargeProgress}/${chargeTurns})`,
      badgeCls: 'bg-amber-950/85 border-amber-400 text-amber-200',
      tooltip: `Charging weapons (${chargeProgress}/${chargeTurns}). Advances +1 during Resolution — will not fire until Ready (Drone Link Augmentor or Mk III launches Ready immediately).`,
      barPct: pct,
      barColor: '#f59e0b',
    };
  }
  // Ready!
  if (isDef) {
    return {
      label: 'READY (GUARD)',
      badgeCls: 'bg-sky-400 border-sky-200 text-slate-950',
      tooltip: 'Ready on Guard: intercepts incoming enemy missiles, torpedoes & drones during Enemy Response. Never breaks Cloak.',
      barPct: 100,
      barColor: '#38bdf8',
    };
  }
  if (isHeal) {
    return {
      label: 'READY (END OF TURN)',
      badgeCls: 'bg-emerald-400 border-emerald-200 text-slate-950',
      tooltip: 'Ready: repairs hull or heals injured crew automatically during Phase 4 (Resolution). Never breaks Cloak.',
      barPct: 100,
      barColor: '#34d399',
    };
  }
  if (!isAtk) {
    return {
      label: 'READY (PASSIVE)',
      badgeCls: 'bg-teal-400 border-teal-200 text-slate-950',
      tooltip: 'Utility drone active on passive telemetry. Never initiates hostile fire and never breaks Cloak.',
      barPct: 100,
      barColor: '#2dd4bf',
    };
  }
  return {
    label: 'READY',
    badgeCls: 'bg-emerald-400 border-emerald-200 text-slate-950',
    tooltip: 'Fully charged! Fires together with your weapons when you press Fire Volley (breaks Cloak on Fire).',
    barPct: 100,
    barColor: '#10b981',
  };
}

export function DroneStateBadgeAndChargeBar({
  state,
  weaponId,
  chargeProgress,
  chargeTurns,
  cooldownTurns = 0,
  showBar = true,
}: {
  state: DroneCombatState;
  weaponId: string;
  chargeProgress: number;
  chargeTurns: number;
  cooldownTurns?: number;
  showBar?: boolean;
}) {
  const meta = getDroneStateMeta(
    state,
    weaponId,
    chargeProgress,
    chargeTurns,
    cooldownTurns,
  );
  const showProgressBar =
    showBar &&
    (state === 'charging' ||
      state === 'cooldown' ||
      state === 'launching' ||
      (state === 'ready' && isAttackingDrone(weaponId)));

  return (
    <div className="flex flex-col gap-0.5 min-w-0" title={meta.tooltip}>
      <span
        className={`inline-flex items-center self-start px-1.5 py-0.5 rounded border text-[8px] sm:text-[9px] font-black uppercase tracking-wide whitespace-nowrap ${meta.badgeCls}`}>
        {meta.label}
      </span>
      {showProgressBar && (
        <div className="w-full h-1.5 bg-slate-900 rounded overflow-hidden border border-slate-800">
          <div
            className="h-full transition-all duration-200"
            style={{width: `${meta.barPct}%`, backgroundColor: meta.barColor}}
          />
        </div>
      )}
    </div>
  );
}

export function FirstDroneLaunchTipBanner({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="bg-[#081a24] border-2 border-teal-400 rounded-lg px-3 py-2 flex items-center justify-between gap-2.5 shadow-lg font-mono">
      <div className="min-w-0 flex-1">
        <div className="text-[11px] sm:text-xs font-black text-teal-200">
          ★ Drones fire together with your weapons
        </div>
        <div className="text-[10px] text-slate-300 leading-snug mt-0.5">
          Launch or recall drones freely during <strong>Planning</strong> without
          triggering enemies. Attacking drones build charge bars and fire with
          your volley; Defense guards in Enemy Response; Repair/Mender heal in
          Resolution.
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="min-w-[44px] min-h-[44px] px-2.5 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-black text-[10px] shrink-0">
        GOT IT
      </button>
    </div>
  );
}

export function getDroneVisualStateFromCombat(
  drn: ActiveCombatDroneRuntime,
): 'docked' | 'launching' | 'active' | 'damaged' | 'destroyed' {
  if (drn.state === 'destroyed' || drn.status === 'destroyed') return 'destroyed';
  if (drn.state === 'docked') return 'docked';
  if (drn.state === 'launching') return 'launching';
  if (drn.status === 'damaged') return 'damaged';
  return 'active';
}
