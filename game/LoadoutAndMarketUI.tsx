import {Shield, Sparkles, Zap} from 'lucide-react';
import React, {useState} from 'react';
import {
  CIPHER_BUFFER_TIERS,
  createInitialHackingHardware,
  HACK_UTILITIES,
  HACK_UTILITY_LIST,
  HACKING_MODULE_COSTS,
  HACKING_SPECIAL_PRICES,
  HackUtilityId,
  SIGNAL_SPIKE_TIERS,
} from '../src/data/hacking';
import {
  getReactorUpgradeCost,
  MAX_REACTOR_LEVEL,
  POWER_HARDWARE_DEFS,
  POWER_SYSTEM_META,
  POWER_SYSTEM_ORDER,
  PowerSystemKey,
  REACTOR_TYPES,
  ReactorTypeId,
} from '../src/data/reactors';
import {getRelicCargoSellPrice} from '../src/data/relicSites';
import {MAX_SHIP_NAME_LEN} from '../src/data/chapterZero';
import {getShipBlueprint, getVesselDisplayName} from '../src/data/ships';
import {getStationTypeDef} from '../src/data/stations';
import {
  DroneArt,
  DroneBayIcon,
  DroneHealthBar,
  DroneHoldIcon,
  DronePartsIcon,
  PowerCostBadge,
} from '../src/components/ShipAndDroneAssets';
import {
  canFitWeaponInHardpoint,
  CATEGORY_COLOR_META,
  DRONE_UPGRADE_DEFS,
  getEffectiveDroneHull,
  getEffectiveWeaponStats,
  getWeaponDef,
  getWeaponSellPrice,
  getWeaponUpgradeCost,
  HARDPOINT_SIZE_META,
  OwnedWeaponInstance,
  WEAPON_MODS,
  WeaponModId,
} from '../src/data/weapons';
import {ShipSpriteImg} from './canvasRenderer';
import {InfoTooltip} from './CrewPortrait';
import {calculateSkillCheck} from './data';
import {
  AmmoPurchaseKind,
  canUpgradeHardpointsHere,
  getEngineerReactorBonus,
  getMaxDroneBays,
  getMaxDroneHoldCapacity,
  getMaxHardpointsForShip,
  getReactorBreakdown,
  getSystemMaxPower,
  getWeaponsCrewBonus,
  isScoutDroneOutOnMission,
  STATION_AMMO_PACKS,
} from './reactorAndWeapons';
import {
  getActiveStationMarket,
  getAllMarketItemStatuses,
  getMarketItemStatus,
  MarketItemStatus,
} from './stationMarket';
import {ExpeditionState, MarketGoodId} from './types';

function formatWeaponStatLine(inst: OwnedWeaponInstance): string {
  const st = getEffectiveWeaponStats(inst);
  const def = st.def;
  const parts: string[] = [];
  if (st.maxDmg > 0) {
    parts.push(
      st.shots > 1
        ? `${st.shots}× ${st.minDmg}–${st.maxDmg} dmg`
        : `${st.minDmg}–${st.maxDmg} dmg`,
    );
  }
  if (def.ionDamage > 0) parts.push(`-${def.ionDamage} Shd`);
  if (def.systemDamage > 0) parts.push(`Lock ${def.systemDamage}t`);
  if (st.chargeTurns > 1) parts.push(`${st.chargeTurns}t chg`);
  parts.push(`${st.accuracy}% acc`);
  if (def.ammoType !== 'none') {
    const ammoShort =
      def.ammoType === 'missiles'
        ? 'MSL'
        : def.ammoType === 'torpedoes'
          ? 'TORP'
          : def.ammoType === 'void_bombs'
            ? 'VBMB'
            : def.ammoType === 'cannon'
              ? 'AMMO'
              : 'DRN';
    parts.push(`${def.ammoCost} ${ammoShort}`);
  }
  return parts.join(' · ');
}

// ============================================================================
// INTERACTIVE RETRO-TERMINAL REACTOR POWER GRID (LOADOUT & IN-COMBAT)
// ============================================================================

export function ReactorPowerGrid({
  exp,
  inCombat = false,
  onAdjustPower,
  onActivateBattery,
}: {
  exp: ExpeditionState;
  inCombat?: boolean;
  onAdjustPower: (system: PowerSystemKey, delta: number) => void;
  onActivateBattery: () => void;
}) {
  const bd = getReactorBreakdown(exp);
  const reactor = exp.reactor;
  const rDef = REACTOR_TYPES[reactor.type] ?? REACTOR_TYPES.standard_fusion;
  const engBonus = getEngineerReactorBonus(exp);
  const canUseBattery =
    reactor.hasBatteries &&
    reactor.batteryActiveTurns <= 0 &&
    (!inCombat || !reactor.batteryUsedThisCombat);

  const visibleSystems = POWER_SYSTEM_ORDER.filter(
    (sys) => getSystemMaxPower(exp, sys) > 0,
  );

  return (
    <div className="bg-[#070c12] border border-cyan-500/45 rounded-lg p-2.5 flex flex-col gap-2 font-mono">
      {/* Top Reactor Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800 pb-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Zap size={13} style={{color: rDef.accentColor}} />
          <InfoTooltip
            title={`${rDef.name} Reactor`}
            text={`${rDef.tooltip} Drawback: ${rDef.drawback}`}
            label={
              <span
                className="text-[11px] font-black uppercase tracking-wide"
                style={{color: rDef.accentColor}}>
                {rDef.shortName}
              </span>
            }
          />
          {engBonus.bonusPower > 0 && (
            <span
              title={`${engBonus.engineerName} (Engineering >= 3 on Engines): +1 Power & -50% overheat risk`}
              className="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/60 text-emerald-200 text-[9px] font-black">
              +1 ENG
            </span>
          )}
          {bd.nebulaAlienBonus > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-violet-950/80 border border-violet-400 text-violet-200 text-[9px] font-black">
              +2 NEBULA
            </span>
          )}
          {bd.activeBatteryBonus > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-black">
              BAT +2 ({reactor.batteryActiveTurns}t)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {inCombat && (
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${
                reactor.hasPowerRelays
                  ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
                  : 'bg-amber-950/70 border-amber-400/60 text-amber-200'
              }`}>
              {reactor.hasPowerRelays ? 'RELAYS: KEEP CHG' : 'PLANNING: FREE PWR'}
            </span>
          )}
          <span className="text-[11px] font-black text-cyan-200">
            {bd.allocatedPower}/{bd.totalPower} PWR
          </span>
        </div>
      </div>

      {/* Antimatter Containment Breach Alert */}
      {bd.antimatterDanger && (
        <div className="px-2 py-1 rounded bg-red-950/90 border border-red-400 text-red-100 text-[10px] font-black animate-pulse">
          ⚠ ANTIMATTER CONTAINMENT RISK! Hull below 15% — repair immediately!
        </div>
      )}

      {/* Overclocked 100% Load Alert */}
      {reactor.type === 'overclocked_core' && bd.atFullLoad && (
        <div className="px-2 py-1 rounded bg-orange-950/75 border border-orange-400/70 text-orange-200 text-[9px] font-bold">
          ⚠ OVERCLOCKED AT 100% LOAD: {engBonus.overheatHalved ? '10%' : '20%'}{' '}
          overheat trip chance per combat turn (leave 1 Reserve PWR to run cool).
        </div>
      )}

      {/* Glowing Reserve Power Bar + Reserve Battery Trigger */}
      <div className="flex items-center justify-between gap-2 bg-[#0b131d] border border-slate-800 rounded px-2 py-1.5">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span className="text-[10px] font-bold text-slate-300 shrink-0">
            RESERVE:
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            {bd.availablePower === 0 ? (
              <span className="text-[10px] text-amber-300 font-bold">
                0 FREE
              </span>
            ) : (
              Array.from({length: bd.availablePower}).map((_, i) => (
                <span
                  key={i}
                  className="w-3 h-3 rounded-[2px] bg-emerald-400 border border-emerald-200 shadow-[0_0_6px_rgba(52,211,153,0.75)]"
                />
              ))
            )}
          </div>
        </div>

        {reactor.hasBatteries && (
          <button
            type="button"
            disabled={!canUseBattery}
            onClick={onActivateBattery}
            className="min-h-[34px] px-2 rounded border border-amber-400 bg-amber-950/80 hover:bg-amber-800/80 text-amber-200 font-black text-[9px] shrink-0 disabled:opacity-40">
            {reactor.batteryActiveTurns > 0
              ? `BAT ON (${reactor.batteryActiveTurns}t)`
              : inCombat && reactor.batteryUsedThisCombat
                ? 'BAT USED'
                : '⚡ +2 BAT'}
          </button>
        )}
      </div>

      {/* System Power Rows */}
      <div className="flex flex-col gap-1.5">
        {visibleSystems.map((sys) => {
          const meta = POWER_SYSTEM_META[sys];
          const maxP = getSystemMaxPower(exp, sys);
          const curP = exp.powerAllocation?.[sys] ?? 0;
          const canAdd = curP < maxP && bd.availablePower > 0;
          const canSub = curP > 0;
          const isWarnZero =
            curP === 0 && (sys === 'engines' || sys === 'sensors' || sys === 'shields');

          return (
            <div
              key={sys}
              className="flex items-center justify-between gap-1.5 bg-[#0b131d] border border-slate-800/90 rounded px-2 py-1">
              <div className="flex items-center gap-1.5 min-w-[74px] shrink-0">
                <InfoTooltip
                  title={meta.label}
                  text={meta.tooltip}
                  label={
                    <span
                      className="text-[10px] font-black uppercase"
                      style={{color: isWarnZero ? '#f87171' : meta.color}}>
                      {meta.short}
                    </span>
                  }
                />
                <span className="text-[9px] text-slate-400">
                  {curP}/{maxP}
                </span>
              </div>

              {/* Clickable Phosphor Blocks */}
              <div className="flex items-center gap-1 flex-1 flex-wrap">
                {Array.from({length: maxP}).map((_, idx) => {
                  const lit = idx < curP;
                  const targetLvl = idx + 1;
                  return (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Set ${meta.label} power to ${targetLvl}`}
                      onClick={() => {
                        const desired = lit && targetLvl === curP ? curP - 1 : targetLvl;
                        const delta = desired - curP;
                        if (delta !== 0) onAdjustPower(sys, delta);
                      }}
                      className="w-4 h-4 rounded-[2px] border transition-all"
                      style={{
                        backgroundColor: lit ? meta.color : '#0f172a',
                        borderColor: lit ? '#f8fafc' : '#334155',
                        boxShadow: lit ? `0 0 6px ${meta.color}aa` : 'none',
                      }}
                    />
                  );
                })}
                {isWarnZero && (
                  <span className="text-[8px] text-red-400 font-black ml-1">
                    {sys === 'engines'
                      ? '0% EVD'
                      : sys === 'sensors'
                        ? 'BLIND'
                        : 'NO SHD'}
                  </span>
                )}
              </div>

              {/* Tap-Friendly - / + Buttons */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label={`Decrease ${meta.label} power`}
                  disabled={!canSub}
                  onClick={() => onAdjustPower(sys, -1)}
                  className="min-w-[34px] min-h-[34px] rounded border border-slate-700 bg-[#070c12] hover:border-amber-400 text-slate-200 font-black text-sm flex items-center justify-center disabled:opacity-30">
                  −
                </button>
                <button
                  type="button"
                  aria-label={`Increase ${meta.label} power`}
                  disabled={!canAdd}
                  onClick={() => onAdjustPower(sys, 1)}
                  className="min-w-[34px] min-h-[34px] rounded border border-cyan-500/60 bg-cyan-950/60 hover:bg-cyan-800/70 text-cyan-100 font-black text-sm flex items-center justify-center disabled:opacity-30">
                  +
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// SHIP LOADOUT & REACTOR PANEL (HARDPOINTS + CARGO HOLD + POWER GRID)
// ============================================================================

export function ShipLoadoutPanel({
  exp,
  reducedMotion = false,
  onRenameShip,
  onAdjustPower,
  onToggleHardpointPower,
  onActivateBattery,
  onEquipFromCargo,
  onUnequipToCargo,
  onSellFromCargo,
  onSellDroneFromHold,
  onLaunchDroneOutOfCombat,
  onRecallDroneOutOfCombat,
  onUpgradeHardpoint,
  onInstallExtraHardpoint,
}: {
  exp: ExpeditionState;
  reducedMotion?: boolean;
  onRenameShip?: (name: string) => void;
  onAdjustPower: (system: PowerSystemKey, delta: number) => void;
  onToggleHardpointPower: (hardpointId: string) => void;
  onActivateBattery: () => void;
  onEquipFromCargo: (instanceId: string, hardpointId: string) => void;
  onUnequipToCargo: (hardpointId: string) => void;
  onSellFromCargo: (instanceId: string) => void;
  onSellDroneFromHold?: (instanceId: string) => void;
  onLaunchDroneOutOfCombat?: (instanceId: string) => void;
  onRecallDroneOutOfCombat?: (instanceId: string) => void;
  onUpgradeHardpoint: (hardpointId: string) => void;
  onInstallExtraHardpoint: () => void;
}) {
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const vesselName = getVesselDisplayName(
    exp.shipId,
    exp.customShipName,
    exp.modularDesign,
  );
  const [editingShipName, setEditingShipName] = useState(false);
  const [shipNameDraft, setShipNameDraft] = useState(vesselName);
  const wpnCrew = getWeaponsCrewBonus(exp);
  const curNode = exp.map.nodes.find((n) => n.id === exp.currentNodeId);
  const isDockedStation = curNode?.type === 'station';
  const canUpgradeHp = canUpgradeHardpointsHere(exp);
  const maxHpCap = getMaxHardpointsForShip(exp);
  const maxDroneBays = getMaxDroneBays(exp);
  const maxDroneHold = getMaxDroneHoldCapacity(exp);
  const droneHold = exp.droneSystems?.droneHold ?? [];
  const hasLinkAug = Boolean(exp.droneSystems?.hasLinkAugmentor);

  return (
    <div className="flex flex-col gap-3 text-xs font-mono">
      {/* Active Vessel Hull Banner (with inline Mid-Run Ship Rename) */}
      <div
        className="bg-[#0e1a27] border rounded-lg p-2 flex flex-col gap-2"
        style={{borderColor: `${ship.accentColor}55`}}>
        <div className="flex items-center gap-2.5">
          <div
            className="w-16 h-11 shrink-0 rounded bg-[#070c12] border p-1 flex items-center justify-center"
            style={{borderColor: `${ship.accentColor}55`}}>
            <ShipSpriteImg
              shipId={exp.shipId}
              modularDesign={exp.modularDesign}
              faceRight
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="text-[10px] font-black uppercase tracking-wider truncate"
              style={{color: ship.accentColor}}>
              {ship.className} // {ship.role}
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <div className="text-xs sm:text-sm font-black text-slate-100 truncate">
                {vesselName}
              </div>
              {onRenameShip && !editingShipName && (
                <button
                  type="button"
                  title="Rename vessel"
                  aria-label="Rename vessel"
                  onClick={() => {
                    setShipNameDraft(vesselName);
                    setEditingShipName(true);
                  }}
                  className="min-h-[36px] px-2 rounded border border-cyan-500/55 bg-[#070c12] hover:bg-cyan-950/60 hover:border-cyan-300 text-cyan-200 text-[10px] font-bold shrink-0 flex items-center gap-1">
                  <span aria-hidden="true">✎</span>
                  <span>Rename</span>
                </button>
              )}
            </div>
            <div className="text-[9px] text-slate-400 truncate">
              Mounts {exp.hardpoints.length}/{maxHpCap}
              {maxDroneBays > 0 ? ` · ${maxDroneBays} Drone Bays` : ''} · Cargo{' '}
              {exp.weaponCargo.length}
            </div>
          </div>
        </div>

        {editingShipName && onRenameShip && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRenameShip(shipNameDraft);
              setEditingShipName(false);
            }}
            className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-800">
            <input
              type="text"
              autoFocus
              aria-label="New Ship Name"
              maxLength={MAX_SHIP_NAME_LEN}
              value={shipNameDraft}
              onChange={(e) => setShipNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setEditingShipName(false);
                }
              }}
              placeholder={ship.shipName}
              className="flex-1 min-w-[130px] min-h-[44px] bg-[#070c12] border border-cyan-400/80 focus:border-cyan-300 outline-none rounded-lg px-2.5 text-xs font-bold text-cyan-100"
            />
            <button
              type="submit"
              className="min-h-[44px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs shrink-0">
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingShipName(false)}
              className="min-h-[44px] px-2.5 rounded-lg bg-[#070c12] border border-slate-700 text-slate-300 hover:text-white font-bold text-xs shrink-0">
              Cancel
            </button>
          </form>
        )}
      </div>

      {/* Interactive Reactor Power Grid */}
      <ReactorPowerGrid
        exp={exp}
        inCombat={false}
        onAdjustPower={onAdjustPower}
        onActivateBattery={onActivateBattery}
      />

      {/* Ordnance & Weapons Crew Synergy Strip */}
      <div className="bg-[#0e1a27] border border-slate-800 rounded-lg p-2 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
          <span className="font-bold text-amber-300">ORDNANCE RESERVES</span>
          <div className="flex flex-wrap gap-1.5 font-bold">
            <span className="text-orange-300">
              MSL {exp.resources.missiles}/{Math.max(exp.resources.maxMissiles, 12)}
            </span>
            <span className="text-rose-300">
              TORP {exp.resources.torpedoes}/{exp.resources.maxTorpedoes}
            </span>
            {((exp.resources.maxVoidBombs ?? 0) > 0 ||
              (exp.resources.voidBombs ?? 0) > 0) && (
              <span className="text-fuchsia-300">
                VBMB {exp.resources.voidBombs ?? 0}/
                {Math.max(exp.resources.maxVoidBombs ?? 0, 5)}
              </span>
            )}
            <span className="text-amber-200">
              AMMO {exp.resources.cannonAmmo}/{Math.max(exp.resources.maxCannonAmmo, 36)}
            </span>
            <span className="text-violet-300">
              DRN {exp.resources.droneParts}/{exp.resources.maxDroneParts}
            </span>
          </div>
        </div>
        <div className="text-[10px] text-slate-300 border-t border-slate-800 pt-1">
          {wpnCrew.gunnerName ? (
            <span className="text-emerald-300 font-bold">
              ★ Weapons Officer ({wpnCrew.gunnerName.split(' ')[0]} · Sec{' '}
              {wpnCrew.bestSecurity}): +{wpnCrew.accuracyBonusPct}% Acc, +
              {Math.round((wpnCrew.damageMult - 1) * 100)}% Dmg
              {wpnCrew.heavyChargeReduction ? ' · -1 Heavy Charge Turn!' : ''}
            </span>
          ) : (
            <span className="text-slate-400">
              Assign crew to <strong className="text-cyan-200">Weapons</strong>{' '}
              station in Crew tab for +Accuracy, +Damage &amp; faster Heavy charge!
            </span>
          )}
        </div>
      </div>

      {/* Mounted Weapon Hardpoints */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span
            className="text-[10px] uppercase tracking-wider font-bold"
            style={{color: ship.accentColor}}>
            WEAPON HARDPOINTS ({exp.hardpoints.length}/{maxHpCap})
          </span>
          {canUpgradeHp && exp.hardpoints.length < maxHpCap && (
            <button
              type="button"
              disabled={exp.resources.scrap < 48}
              onClick={onInstallExtraHardpoint}
              className="min-h-[32px] px-2 rounded border border-emerald-400/70 bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-200 text-[9px] font-black disabled:opacity-40">
              + ADD SLOT (-48S)
            </button>
          )}
        </div>

        {exp.hardpoints.map((hp, idx) => {
          const sizeMeta = HARDPOINT_SIZE_META[hp.size];
          const inst = hp.weapon;
          const st = inst ? getEffectiveWeaponStats(inst) : null;
          const catMeta = st ? CATEGORY_COLOR_META[st.def.category] : null;
          const upgCost = sizeMeta.upgradeCost;

          return (
            <div
              key={hp.id}
              className={`rounded-lg border p-2.5 flex flex-col gap-1.5 ${
                inst && hp.powered
                  ? 'bg-[#0e1a27] border-cyan-500/50'
                  : inst && !hp.powered
                    ? 'bg-[#12141c] border-amber-500/50'
                    : 'bg-[#070c12] border-dashed border-slate-700'
              }`}>
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="px-1.5 py-0.5 rounded text-[9px] font-black text-slate-950 shrink-0"
                    style={{backgroundColor: sizeMeta.color}}>
                    {sizeMeta.short}
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">
                    MOUNT #{idx + 1}
                  </span>
                  {st && catMeta && (
                    <span
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0"
                      style={{
                        color: catMeta.color,
                        borderColor: `${catMeta.color}55`,
                      }}>
                      {catMeta.label}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {canUpgradeHp && upgCost !== null && (
                    <button
                      type="button"
                      disabled={exp.resources.scrap < upgCost}
                      onClick={() => onUpgradeHardpoint(hp.id)}
                      className="min-h-[30px] px-1.5 rounded border border-amber-400/70 bg-amber-950/60 hover:bg-amber-900/60 text-amber-200 text-[9px] font-bold disabled:opacity-40">
                      ↑ {hp.size === 'light' ? 'MED' : 'HVY'} (-{upgCost}S)
                    </button>
                  )}
                  {inst && st && (
                    <button
                      type="button"
                      onClick={() => onToggleHardpointPower(hp.id)}
                      className={`min-h-[34px] px-2.5 rounded border font-black text-[10px] transition-colors ${
                        hp.powered
                          ? 'bg-emerald-400 border-emerald-200 text-slate-950'
                          : 'bg-amber-950/80 border-amber-400 text-amber-200 hover:bg-amber-900/70'
                      }`}>
                      {hp.powered
                        ? `ON (${st.powerCost}P)`
                        : `OFF (${st.powerCost}P)`}
                    </button>
                  )}
                </div>
              </div>

              {inst && st ? (
                <>
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <InfoTooltip
                      title={`${st.def.name} ${st.tierLabel}`}
                      text={`${st.def.description}${st.modDef ? ` Mod: ${st.modDef.name} (${st.modDef.summary}).` : ''}`}
                      label={
                        <span className="text-xs font-black text-slate-100">
                          {st.def.name}{' '}
                          <span className="text-cyan-300">{st.tierLabel}</span>
                        </span>
                      }
                    />
                    {st.modDef && (
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-black border"
                        style={{
                          color: st.modDef.accentColor,
                          borderColor: `${st.modDef.accentColor}66`,
                        }}>
                        ★ {st.modDef.shortName}
                      </span>
                    )}
                  </div>

                  <div className="text-[10px] text-slate-300">
                    {formatWeaponStatLine(inst)}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-cyan-300/90 truncate">
                      {st.def.specialLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUnequipToCargo(hp.id)}
                      className="min-h-[30px] px-2 rounded border border-slate-700 bg-[#070c12] hover:border-amber-400 text-slate-300 text-[9px] font-bold shrink-0">
                      UNEQUIP
                    </button>
                  </div>

                  {!hp.powered && (
                    <div className="text-[9px] font-black text-amber-300 bg-amber-950/60 border border-amber-500/45 rounded px-2 py-0.5">
                      [OFFLINE — NEED {st.powerCost} PWR] Tap ON or free power in Reactor Grid
                    </div>
                  )}
                </>
              ) : (
                <div className="text-[10px] text-slate-500 italic">
                  Empty {sizeMeta.label} Hardpoint — equip a{' '}
                  {hp.size === 'bomb'
                    ? 'Special Bomb Bay'
                    : hp.size === 'heavy'
                      ? 'Light / Medium / Heavy'
                      : hp.size === 'medium'
                        ? 'Light / Medium'
                        : 'Light'}{' '}
                  weapon from Cargo below.
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Dedicated Drone Bays & Drone Hold (Halcyon & Drone Control Unit Ships) */}
      {(maxDroneBays > 0 || droneHold.length > 0) && (
        <div className="flex flex-col gap-2 bg-[#07131a] border border-teal-500/55 rounded-lg p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800 pb-1.5">
            <div className="flex items-center gap-1.5">
              <DroneBayIcon className="w-4 h-4 shrink-0" />
              <span className="text-[10px] uppercase tracking-wider font-black text-teal-300">
                DRONE BAYS ({maxDroneBays} MAX ACTIVE)
              </span>
            </div>
            <div className="flex items-center gap-2 text-[10px]">
              <span className="flex items-center gap-1 text-amber-300 font-bold">
                <DroneHoldIcon className="w-3.5 h-3.5 shrink-0" />
                HOLD {droneHold.length}/{maxDroneHold}
              </span>
              <span className="flex items-center gap-1 text-teal-200 font-bold">
                <DronePartsIcon className="w-3.5 h-3.5 shrink-0" />
                {exp.resources.droneParts}/{exp.resources.maxDroneParts} PARTS
              </span>
            </div>
          </div>

          {hasLinkAug && (
            <div className="text-[9px] px-2 py-1 rounded bg-teal-950/75 border border-teal-400/60 text-teal-200 font-black">
              ★ DRONE LINK AUGMENTOR ACTIVE: +15% Accuracy &amp; +35% Drone Hull across all drones!
            </div>
          )}

          {droneHold.length === 0 ? (
            <div className="text-[10px] text-slate-400">
              Drone Hold empty. Purchase drones at Station &ldquo;Weapons &amp; Systems → Drones&rdquo; or salvage them from derelicts.
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {maxDroneBays > 0 && (
                <div className="text-[9px] text-teal-200/85">
                  Pre-launch or recall drones freely here (Standby: {(exp.droneSystems?.deployedOutOfCombatIds ?? []).length}/{maxDroneBays} Bays · never starts combat).
                </div>
              )}
              {droneHold.map((inst) => {
                const st = getEffectiveWeaponStats(inst);
                const maxHull = getEffectiveDroneHull(inst, hasLinkAug);
                const onScoutMission = isScoutDroneOutOnMission(exp, inst.instanceId);
                const deployedIds = exp.droneSystems?.deployedOutOfCombatIds ?? [];
                const isDeployedOut = deployedIds.includes(inst.instanceId);
                const bdNow = getReactorBreakdown(exp);
                const needsPart = st.def.ammoCost > 0;
                const canPreLaunch =
                  maxDroneBays > 0 &&
                  !isDeployedOut &&
                  !onScoutMission &&
                  deployedIds.length < maxDroneBays &&
                  bdNow.availablePower >= st.powerCost &&
                  (!needsPart || exp.resources.droneParts >= 1);
                const sellVal = getWeaponSellPrice(inst);

                return (
                  <div
                    key={inst.instanceId}
                    className={`rounded-lg border p-2 flex items-center gap-2 ${
                      isDeployedOut
                        ? 'bg-teal-950/35 border-teal-400/75'
                        : 'bg-[#0b131d] border-slate-800'
                    }`}>
                    <DroneArt
                      droneId={inst.weaponId}
                      variant="icon"
                      tier={inst.tier}
                      state={
                        onScoutMission
                          ? 'launching'
                          : isDeployedOut
                            ? 'active'
                            : 'docked'
                      }
                      reducedMotion={reducedMotion}
                      className="w-11 h-11 shrink-0"
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-1 flex-wrap">
                        <InfoTooltip
                          title={`${st.def.name} ${st.tierLabel}`}
                          text={st.def.description}
                          label={
                            <span
                              className="text-[11px] font-black truncate"
                              style={{color: st.def.droneAccentColor ?? '#14b8a6'}}>
                              {st.def.name} {st.tierLabel}
                            </span>
                          }
                        />
                        <div className="flex items-center gap-1">
                          <span
                            title={
                              isDeployedOut
                                ? 'Active on Standby — enters next fight Ready. Recall anytime to refund power & part.'
                                : onScoutMission
                                  ? 'Scout Drone currently surveying an adjacent system.'
                                  : 'Stored in Drone Hold (0 power used).'
                            }
                            className={`px-1.5 py-0.5 rounded border text-[8px] font-black uppercase ${
                              isDeployedOut
                                ? 'bg-emerald-400 border-emerald-200 text-slate-950'
                                : onScoutMission
                                  ? 'bg-cyan-950 border-cyan-400 text-cyan-200'
                                  : 'bg-slate-900 border-slate-600 text-slate-300'
                            }`}>
                            {isDeployedOut
                              ? 'READY (STANDBY)'
                              : onScoutMission
                                ? 'RECON'
                                : 'DOCKED'}
                          </span>
                          <PowerCostBadge powerCost={st.powerCost} compact />
                        </div>
                      </div>
                      <DroneHealthBar hull={maxHull} maxHull={maxHull} compact />
                      <div className="flex items-center justify-between gap-1.5 text-[9px] text-slate-300 flex-wrap">
                        <span className="truncate flex-1 min-w-[110px]">
                          {onScoutMission
                            ? 'OUT ON RECON (Returns after 1 jump)'
                            : st.def.specialLabel}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {maxDroneBays > 0 && !onScoutMission && isDeployedOut && onRecallDroneOutOfCombat && (
                            <button
                              type="button"
                              onClick={() => onRecallDroneOutOfCombat(inst.instanceId)}
                              className="min-h-[44px] px-2.5 rounded border border-amber-400 bg-amber-950/70 hover:bg-amber-900/80 text-amber-200 font-black text-[9px]">
                              RECALL
                            </button>
                          )}
                          {maxDroneBays > 0 && !onScoutMission && !isDeployedOut && onLaunchDroneOutOfCombat && (
                            <button
                              type="button"
                              disabled={!canPreLaunch}
                              onClick={() => onLaunchDroneOutOfCombat(inst.instanceId)}
                              className="min-h-[44px] px-2.5 rounded bg-teal-400 hover:bg-teal-300 text-slate-950 font-black text-[9px] disabled:opacity-40 disabled:bg-slate-700 disabled:text-slate-300">
                              {deployedIds.length >= maxDroneBays
                                ? 'BAYS FULL'
                                : bdNow.availablePower < st.powerCost
                                  ? `NEED ${st.powerCost}P`
                                  : 'LAUNCH'}
                            </button>
                          )}
                          {isDockedStation && onSellDroneFromHold && !onScoutMission && (
                            <button
                              type="button"
                              onClick={() => onSellDroneFromHold(inst.instanceId)}
                              className="min-h-[44px] px-2 rounded border border-amber-500/60 bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 font-bold text-[9px]">
                              SELL +{sellVal}S
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Weapon Cargo Hold */}
      <div className="flex flex-col gap-2">
        <div className="text-[10px] uppercase tracking-wider font-bold text-amber-300">
          WEAPON CARGO HOLD ({exp.weaponCargo.length})
        </div>
        {exp.weaponCargo.length === 0 ? (
          <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 text-[10px] text-slate-400">
            No spare weapons in Cargo. Visit a Station&apos;s{' '}
            <strong className="text-cyan-300">Weapons &amp; Systems</strong>{' '}
            market or explore anomalies &amp; derelicts!
          </div>
        ) : (
          exp.weaponCargo.map((inst) => {
            const st = getEffectiveWeaponStats(inst);
            const sizeMeta = HARDPOINT_SIZE_META[st.def.size];
            const compatibleHps = exp.hardpoints.filter((hp) =>
              canFitWeaponInHardpoint(st.def.size, hp.size),
            );
            const sellVal = getWeaponSellPrice(inst);

            return (
              <div
                key={inst.instanceId}
                className="bg-[#0e1a27] border border-slate-700/90 rounded-lg p-2.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] font-black text-slate-950 shrink-0"
                      style={{backgroundColor: sizeMeta.color}}>
                      {sizeMeta.short}
                    </span>
                    <InfoTooltip
                      title={`${st.def.name} ${st.tierLabel}`}
                      text={st.def.description}
                      label={
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {st.def.name} {st.tierLabel}
                        </span>
                      }
                    />
                  </div>
                  <span className="text-[10px] font-bold text-amber-300 shrink-0">
                    {st.powerCost} PWR
                  </span>
                </div>
                <div className="text-[10px] text-slate-300">
                  {formatWeaponStatLine(inst)} · {st.def.specialLabel}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {compatibleHps.length > 0 ? (
                    compatibleHps.map((hp) => {
                      const hpIdx = exp.hardpoints.findIndex(
                        (h) => h.id === hp.id,
                      );
                      return (
                        <button
                          key={hp.id}
                          type="button"
                          onClick={() => onEquipFromCargo(inst.instanceId, hp.id)}
                          className="min-h-[34px] px-2 rounded border border-cyan-400/70 bg-cyan-950/75 hover:bg-cyan-800/80 text-cyan-100 font-bold text-[10px]">
                          {hp.weapon ? `SWAP #${hpIdx + 1}` : `MOUNT #${hpIdx + 1}`}
                        </button>
                      );
                    })
                  ) : (
                    <span className="text-[9px] text-amber-300 font-bold">
                      [NEEDS {sizeMeta.label.toUpperCase()} HARDPOINT]
                    </span>
                  )}

                  {isDockedStation && (
                    <button
                      type="button"
                      onClick={() => onSellFromCargo(inst.instanceId)}
                      className="ml-auto min-h-[34px] px-2 rounded border border-amber-500/60 bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 font-bold text-[10px]">
                      SELL +{sellVal}S
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ============================================================================
// STATION "WEAPONS & SYSTEMS" MARKET TAB (WEAPONS, AMMO, REACTORS, UPGRADES, MODS)
// ============================================================================

export function StationWeaponsMarketTab({
  exp,
  reducedMotion = false,
  onBuyWeapon,
  onBuyAmmo,
  onUpgradeReactor,
  onBuyReactorType,
  onBuyHardware,
  onUpgradeHardpoint,
  onInstallExtraHardpoint,
  onUpgradeWeapon,
  onInstallMod,
  onSellFromCargo,
  onSellDroneFromHold,
  onBuyDroneControlUnit,
  onBuyDroneLinkAugmentor,
  onBuyBayExpansion,
  onBuySignalSpike,
  onBuyCipherBuffer,
  onUpgradeHackingModule,
  onBuyOrRechargePreloader,
  onSelectPreloadedUtility,
  onBuyAncientKey,
  onSellRelicCargo,
}: {
  exp: ExpeditionState;
  reducedMotion?: boolean;
  onBuyWeapon: (stockId: string) => void;
  onBuyAmmo: (kind: AmmoPurchaseKind) => void;
  onUpgradeReactor: () => void;
  onBuyReactorType: (reactorType: ReactorTypeId) => void;
  onBuyHardware: (hardware: 'batteries' | 'relays') => void;
  onUpgradeHardpoint: (hardpointId: string) => void;
  onInstallExtraHardpoint: () => void;
  onUpgradeWeapon: (instanceId: string) => void;
  onInstallMod: (instanceId: string, modId: WeaponModId) => void;
  onSellFromCargo: (instanceId: string) => void;
  onSellDroneFromHold: (instanceId: string) => void;
  onBuyDroneControlUnit: () => void;
  onBuyDroneLinkAugmentor: () => void;
  onBuyBayExpansion: () => void;
  onBuySignalSpike: (tier: 1 | 2 | 3) => void;
  onBuyCipherBuffer: (tier: 1 | 2 | 3) => void;
  onUpgradeHackingModule: () => void;
  onBuyOrRechargePreloader: () => void;
  onSelectPreloadedUtility: (utilId: HackUtilityId) => void;
  onBuyAncientKey: () => void;
  onSellRelicCargo: (cargoId?: string) => void;
}) {
  const [section, setSection] = useState<
    'weapons' | 'drones' | 'reactor' | 'upgrades' | 'hacking'
  >('weapons');
  const stock = exp.stationMarketStock;
  const bd = getReactorBreakdown(exp);
  const curNode = exp.map.nodes.find((n) => n.id === exp.currentNodeId);
  const stDef = getStationTypeDef(curNode?.stationType);
  const canUpgradeHp = canUpgradeHardpointsHere(exp);
  const maxHpCap = getMaxHardpointsForShip(exp);
  const hw = exp.hacking ?? createInitialHackingHardware();
  const hStock = stock?.hackingStock;
  const relicCargo = exp.relicCargo ?? [];
  const droneSys = exp.droneSystems;
  const maxDroneBays = getMaxDroneBays(exp);
  const maxDroneHold = getMaxDroneHoldCapacity(exp);
  const droneHold = droneSys?.droneHold ?? [];

  const ownedWeapons: Array<{inst: OwnedWeaponInstance; location: string}> = [
    ...exp.hardpoints
      .map((hp, i) =>
        hp.weapon ? {inst: hp.weapon, location: `Mount #${i + 1}`} : null,
      )
      .filter((x): x is {inst: OwnedWeaponInstance; location: string} =>
        Boolean(x),
      ),
    ...droneHold.map((inst) => ({inst, location: 'Drone Hold'})),
    ...exp.weaponCargo.map((inst) => ({inst, location: 'Cargo'})),
  ];

  const [selectedUpgradeWpnId, setSelectedUpgradeWpnId] = useState<string>(
    ownedWeapons[0]?.inst.instanceId ?? '',
  );
  const activeUpgradeEntry =
    ownedWeapons.find((o) => o.inst.instanceId === selectedUpgradeWpnId) ??
    ownedWeapons[0] ??
    null;

  return (
    <div className="flex flex-col gap-2.5 text-xs font-mono">
      {/* Sub-Section Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-[#070c12] p-1 rounded-lg border border-slate-800">
        {(
          [
            {id: 'weapons', label: 'WEAPONS'},
            {id: 'drones', label: `DRONES (${(stock?.drones ?? []).filter((d) => !d.sold).length})`},
            {id: 'reactor', label: 'REACTOR'},
            {id: 'upgrades', label: 'MODS / MK'},
            {
              id: 'hacking',
              label: `HACKING${relicCargo.length > 0 ? ` (${relicCargo.length})` : ''}`,
            },
          ] as const
        ).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            style={
              section === s.id
                ? {backgroundColor: stDef.badgeColor, color: '#020617'}
                : undefined
            }
            className={`min-h-[38px] rounded font-black text-[10px] transition-colors ${
              section === s.id ? '' : 'text-slate-300 hover:bg-slate-900'
            }`}>
            {s.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: WEAPONS FOR SALE + AMMO & ORDNANCE RESUPPLY */}
      {section === 'weapons' && (
        <div className="flex flex-col gap-2.5">
          {/* Ordnance & Ammo Resupply Strip */}
          <div className="bg-[#070c12] border border-amber-500/40 rounded-lg p-2.5 flex flex-col gap-1.5">
            <div className="text-[10px] uppercase font-black text-amber-300">
              ORDNANCE &amp; DRONE PARTS RESUPPLY
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {(
                [
                  'missiles',
                  'torpedoes',
                  'void_bombs',
                  'cannon',
                  'drone_parts',
                ] as AmmoPurchaseKind[]
              ).map((kind) => {
                const pk = STATION_AMMO_PACKS[kind];
                const stType = curNode?.stationType ?? 'trade_hub';
                const soldHere =
                  kind === 'void_bombs'
                    ? stType === 'military_outpost' || stType === 'frontier_haven'
                    : kind === 'torpedoes'
                      ? stType !== 'research_station'
                      : true;
                const price =
                  kind === 'void_bombs'
                    ? stock?.voidBombPrice ?? (stType === 'frontier_haven' ? 34 : 38)
                    : pk.cost;
                const cur =
                  kind === 'missiles'
                    ? exp.resources.missiles
                    : kind === 'torpedoes'
                      ? exp.resources.torpedoes
                      : kind === 'void_bombs'
                        ? exp.resources.voidBombs ?? 0
                        : kind === 'cannon'
                          ? exp.resources.cannonAmmo
                          : exp.resources.droneParts;
                const max =
                  kind === 'missiles'
                    ? Math.max(12, exp.resources.maxMissiles)
                    : kind === 'torpedoes'
                      ? Math.max(10, exp.resources.maxTorpedoes)
                      : kind === 'void_bombs'
                        ? Math.max(5, exp.resources.maxVoidBombs ?? 0)
                        : kind === 'cannon'
                          ? Math.max(36, exp.resources.maxCannonAmmo)
                          : Math.max(8, exp.resources.maxDroneParts);
                const full = cur >= max;
                const canAfford = soldHere && !full && exp.resources.scrap >= price;
                return (
                  <button
                    key={kind}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyAmmo(kind)}
                    className={`min-h-[44px] px-2 py-1 rounded border text-left flex flex-col justify-center disabled:opacity-40 ${
                      kind === 'void_bombs' && soldHere
                        ? 'border-fuchsia-400/75 bg-fuchsia-950/35 hover:bg-fuchsia-950/60'
                        : 'border-cyan-500/45 bg-[#0b131d] hover:bg-cyan-950/60'
                    }`}>
                    <span
                      className={`text-[10px] font-black ${
                        kind === 'void_bombs' ? 'text-fuchsia-200' : 'text-cyan-200'
                      }`}>
                      {pk.label}
                    </span>
                    <span className="text-[9px] text-amber-300 font-bold">
                      {!soldHere
                        ? kind === 'void_bombs'
                          ? 'MIL/HAVEN ONLY'
                          : 'N/A HERE'
                        : full
                          ? `FULL (${cur}/${max})`
                          : `-${price}S (${cur}/${max})`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weapons Stock Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(stock?.weapons ?? []).map((item) => {
              const def = getWeaponDef(item.weaponId);
              const sizeMeta = HARDPOINT_SIZE_META[def.size];
              const catMeta = CATEGORY_COLOR_META[def.category];
              const hasMatchingHardpoint = exp.hardpoints.some((hp) =>
                canFitWeaponInHardpoint(def.size, hp.size),
              );
              const insufficientPower = def.powerCost > bd.availablePower;
              const canBuy = !item.sold && exp.resources.scrap >= item.price;

              return (
                <div
                  key={item.stockId}
                  className={`rounded-lg border p-2.5 flex flex-col gap-1.5 ${
                    item.sold
                      ? 'bg-emerald-950/20 border-emerald-500/35 opacity-60'
                      : item.isBlackMarket
                        ? 'bg-[#1a0d1d] border-pink-400/75'
                        : 'bg-[#070c12] border-slate-700/90'
                  }`}>
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-black text-slate-950 shrink-0"
                        style={{backgroundColor: sizeMeta.color}}>
                        {sizeMeta.short}
                      </span>
                      <InfoTooltip
                        title={def.name}
                        text={def.description}
                        label={
                          <span className="text-xs font-black text-slate-100">
                            {def.name}
                          </span>
                        }
                      />
                    </div>
                    <span className="text-[10px] font-black text-amber-300 shrink-0">
                      {item.price}S
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap text-[9px]">
                    <span
                      className="px-1.5 py-0.5 rounded border font-bold"
                      style={{
                        color: catMeta.color,
                        borderColor: `${catMeta.color}66`,
                      }}>
                      {catMeta.label}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#0b131d] border border-slate-700 text-cyan-200 font-bold">
                      {def.powerCost} PWR
                    </span>
                    {item.isBlackMarket && (
                      <span className="px-1.5 py-0.5 rounded bg-pink-500 text-slate-950 font-black">
                        BLACK MARKET EXOTIC
                      </span>
                    )}
                  </div>

                  <div className="text-[10px] text-slate-300 leading-snug">
                    {def.maxDmg > 0
                      ? def.shots > 1
                        ? `${def.shots}× ${def.minDmg}–${def.maxDmg} dmg`
                        : `${def.minDmg}–${def.maxDmg} dmg`
                      : def.ionDamage > 0
                        ? `-${def.ionDamage} Shd / Lock ${def.systemDamage}t`
                        : 'Utility / Defense'}{' '}
                    · {def.chargeTurns}t chg · {def.accuracy}% acc
                  </div>
                  <div className="text-[10px] text-cyan-300/90 leading-snug">
                    {def.specialLabel}
                  </div>

                  {/* Compatibility & Power Warning Badges (still purchasable into Cargo!) */}
                  {!item.sold && (insufficientPower || !hasMatchingHardpoint) && (
                    <div className="flex flex-wrap gap-1">
                      {!hasMatchingHardpoint && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-400 text-amber-200 text-[9px] font-black">
                          [NO MATCHING HARDPOINT]
                        </span>
                      )}
                      {insufficientPower && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-400 text-amber-200 text-[9px] font-black">
                          [INSUFFICIENT PWR]
                        </span>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onBuyWeapon(item.stockId)}
                    style={
                      canBuy
                        ? {backgroundColor: stDef.badgeColor}
                        : undefined
                    }
                    className="mt-auto min-h-[40px] px-2.5 rounded font-black text-[11px] text-slate-950 bg-slate-700 hover:brightness-110 disabled:opacity-40">
                    {item.sold
                      ? 'PURCHASED ✓'
                      : `BUY (-${item.price} SCRAP)`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Quick Sell Cargo Weapons While Docked */}
          {exp.weaponCargo.length > 0 && (
            <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="text-[10px] font-black text-amber-300 uppercase">
                SELL WEAPON CARGO (50% SCRAP)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {exp.weaponCargo.map((w) => {
                  const def = getWeaponDef(w.weaponId);
                  const val = getWeaponSellPrice(w);
                  return (
                    <button
                      key={w.instanceId}
                      type="button"
                      onClick={() => onSellFromCargo(w.instanceId)}
                      className="min-h-[36px] px-2.5 rounded border border-amber-500/60 bg-amber-950/40 hover:bg-amber-900/50 text-amber-200 text-[10px] font-bold">
                      Sell {def.shortName} (+{val}S)
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 1B: UNIFIED DRONE MARKET & 3 DRONE UPGRADES */}
      {section === 'drones' && (
        <div className="flex flex-col gap-2.5">
          {/* 3 Drone Hardware Upgrades */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {/* 1. Drone Control Unit Lv.1-3 */}
            {(() => {
              const curLvl = droneSys?.controlUnitLevel ?? 0;
              const maxed = curLvl >= DRONE_UPGRADE_DEFS.drone_control_unit.maxLevel;
              const nextLvl = Math.min(3, curLvl + 1) as 1 | 2 | 3;
              const cost = DRONE_UPGRADE_DEFS.drone_control_unit.costs[nextLvl];
              return (
                <div className="rounded-lg border border-teal-500/55 bg-[#07131a] p-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-black text-teal-300 flex items-center gap-1">
                      <DroneBayIcon className="w-4 h-4 shrink-0" />
                      <span>DRONE CTRL (LV {curLvl}/3)</span>
                    </span>
                    <span className="text-[10px] font-bold text-amber-300">
                      {maxed ? 'MAX' : `${cost}S`}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-snug">
                    Active Bays: <strong>{maxDroneBays}/4</strong>. {DRONE_UPGRADE_DEFS.drone_control_unit.summary}
                  </p>
                  <button
                    type="button"
                    disabled={maxed || exp.resources.scrap < cost}
                    onClick={onBuyDroneControlUnit}
                    className="mt-auto min-h-[40px] px-2 rounded bg-teal-400 hover:bg-teal-300 text-slate-950 font-black text-[10px] disabled:opacity-40 disabled:bg-slate-700 disabled:text-slate-300">
                    {maxed ? 'MAXED (4 BAYS) ✓' : `UPGRADE LV.${nextLvl} (-${cost}S)`}
                  </button>
                </div>
              );
            })()}

            {/* 2. Drone Link Augmentor */}
            {(() => {
              const owned = Boolean(droneSys?.hasLinkAugmentor);
              const cost = DRONE_UPGRADE_DEFS.drone_link_augmentor.price;
              return (
                <div className="rounded-lg border border-amber-500/50 bg-[#070c12] p-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-black text-amber-300">
                      DRONE LINK AUG
                    </span>
                    <span className="text-[10px] font-bold text-amber-300">
                      {owned ? 'OWNED' : `${cost}S`}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-snug">
                    {DRONE_UPGRADE_DEFS.drone_link_augmentor.summary}
                  </p>
                  <button
                    type="button"
                    disabled={owned || exp.resources.scrap < cost}
                    onClick={onBuyDroneLinkAugmentor}
                    className="mt-auto min-h-[40px] px-2 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] disabled:opacity-40 disabled:bg-slate-700 disabled:text-slate-300">
                    {owned ? 'INSTALLED ✓' : `INSTALL (-${cost}S)`}
                  </button>
                </div>
              );
            })()}

            {/* 3. Bay Expansion Lv.1-2 */}
            {(() => {
              const curLvl = droneSys?.bayExpansionLevel ?? 0;
              const maxed = curLvl >= DRONE_UPGRADE_DEFS.bay_expansion.maxLevel;
              const nextLvl = Math.min(2, curLvl + 1) as 1 | 2;
              const cost = DRONE_UPGRADE_DEFS.bay_expansion.costs[nextLvl];
              return (
                <div className="rounded-lg border border-cyan-500/45 bg-[#070c12] p-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-black text-cyan-300 flex items-center gap-1">
                      <DroneHoldIcon className="w-4 h-4 shrink-0" />
                      <span>BAY EXP ({curLvl}/2)</span>
                    </span>
                    <span className="text-[10px] font-bold text-amber-300">
                      {maxed ? 'MAX' : `${cost}S`}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-snug">
                    Drone Hold: <strong>{droneHold.length}/{maxDroneHold}</strong>. {DRONE_UPGRADE_DEFS.bay_expansion.summary}
                  </p>
                  <button
                    type="button"
                    disabled={maxed || exp.resources.scrap < cost}
                    onClick={onBuyBayExpansion}
                    className="mt-auto min-h-[40px] px-2 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[10px] disabled:opacity-40 disabled:bg-slate-700 disabled:text-slate-300">
                    {maxed ? 'MAXED ✓' : `+3 HOLD SLOTS (-${cost}S)`}
                  </button>
                </div>
              );
            })()}
          </div>

          {/* Station Drone Stock Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(stock?.drones ?? []).map((item) => {
              const def = getWeaponDef(item.weaponId);
              const hullVal = getEffectiveDroneHull(
                {instanceId: item.stockId, weaponId: item.weaponId, tier: 1, mod: null},
                Boolean(droneSys?.hasLinkAugmentor),
              );
              const canBuy = !item.sold && exp.resources.scrap >= item.price;
              const sizeMeta = HARDPOINT_SIZE_META[def.size];

              return (
                <div
                  key={item.stockId}
                  className={`rounded-lg border p-2.5 flex flex-col gap-2 ${
                    item.sold
                      ? 'bg-emerald-950/20 border-emerald-500/35 opacity-60'
                      : 'bg-[#070c12] border-teal-500/45'
                  }`}>
                  <div className="flex items-center gap-2.5">
                    <DroneArt
                      droneId={item.weaponId}
                      variant="icon"
                      tier={1}
                      state={item.sold ? 'docked' : 'active'}
                      reducedMotion={reducedMotion}
                      className="w-14 h-14 shrink-0"
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-start justify-between gap-1">
                        <span
                          className="text-xs font-black leading-tight"
                          style={{color: def.droneAccentColor ?? '#14b8a6'}}>
                          {def.name}
                        </span>
                        <span className="text-[11px] font-black text-amber-300 shrink-0">
                          {item.price}S
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <PowerCostBadge powerCost={def.powerCost} compact />
                        <span
                          className="px-1.5 py-0.5 rounded text-[9px] font-black text-slate-950"
                          style={{backgroundColor: sizeMeta.color}}>
                          {sizeMeta.short}
                        </span>
                        <span className="text-[9px] font-bold text-slate-300">
                          HULL {hullVal}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-300 leading-snug">
                    {def.droneActionDescription ?? def.description}
                  </p>

                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onBuyWeapon(item.stockId)}
                    style={canBuy ? {backgroundColor: '#14b8a6'} : undefined}
                    className="mt-auto min-h-[40px] px-2.5 rounded font-black text-[11px] text-slate-950 bg-slate-700 hover:brightness-110 disabled:opacity-40">
                    {item.sold
                      ? 'PURCHASED ✓'
                      : `BUY DRONE (-${item.price} SCRAP)`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Sell Drones from Drone Hold */}
          {droneHold.length > 0 && (
            <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="text-[10px] font-black text-amber-300 uppercase">
                SELL DRONES FROM DRONE HOLD (50% SCRAP) · UPGRADE IN MODS / MK TAB
              </div>
              <div className="flex flex-wrap gap-1.5">
                {droneHold.map((d) => {
                  const def = getWeaponDef(d.weaponId);
                  const val = getWeaponSellPrice(d);
                  const out = isScoutDroneOutOnMission(exp, d.instanceId);
                  return (
                    <button
                      key={d.instanceId}
                      type="button"
                      disabled={out}
                      onClick={() => onSellDroneFromHold(d.instanceId)}
                      className="min-h-[36px] px-2.5 rounded border border-amber-500/60 bg-amber-950/40 hover:bg-amber-900/50 text-amber-200 text-[10px] font-bold disabled:opacity-40">
                      Sell {def.shortName} Mk {d.tier} (+{val}S)
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: REACTOR LEVEL, REACTOR TYPES, HARDWARE & HARDPOINT UPGRADES */}
      {section === 'reactor' && (
        <div className="flex flex-col gap-2.5">
          {/* Reactor Level +1 Power (up to +8) */}
          <div className="bg-[#0e1e2b] border border-cyan-500/55 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-black text-cyan-200 flex items-center gap-1.5">
                <Zap size={13} className="text-amber-300" />
                <span>
                  REACTOR OUTPUT UPGRADE (+{exp.reactor.level}/{MAX_REACTOR_LEVEL}{' '}
                  PWR)
                </span>
              </div>
              <div className="text-[10px] text-slate-300">
                Total Output: <strong className="text-cyan-300">{bd.totalPower} PWR</strong>{' '}
                (Base {bd.baseOutput} + Upg {bd.reactorLevel} + Type{' '}
                {bd.reactorTypeBonus}
                {bd.engineerBonus > 0 ? ` + Eng ${bd.engineerBonus}` : ''})
              </div>
            </div>
            <button
              type="button"
              disabled={
                exp.reactor.level >= MAX_REACTOR_LEVEL ||
                exp.resources.scrap < getReactorUpgradeCost(exp.reactor.level)
              }
              onClick={onUpgradeReactor}
              className="min-h-[44px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs shrink-0 disabled:opacity-40">
              {exp.reactor.level >= MAX_REACTOR_LEVEL
                ? 'MAXED (+8)'
                : `+1 POWER (-${getReactorUpgradeCost(exp.reactor.level)}S)`}
            </button>
          </div>

          {/* Auxiliary Power Hardware */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(['batteries', 'relays'] as const).map((hw) => {
              const def = POWER_HARDWARE_DEFS[hw];
              const owned =
                hw === 'batteries'
                  ? exp.reactor.hasBatteries
                  : exp.reactor.hasPowerRelays;
              return (
                <div
                  key={hw}
                  className={`rounded-lg border p-2.5 flex flex-col gap-1.5 ${
                    owned
                      ? 'bg-emerald-950/30 border-emerald-500/60'
                      : 'bg-[#070c12] border-slate-700'
                  }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-100">
                      {def.name}
                    </span>
                    <span className="text-[10px] font-bold text-amber-300">
                      {owned ? 'INSTALLED ✓' : `${def.price}S`}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-snug">
                    {def.summary}
                  </p>
                  <button
                    type="button"
                    disabled={owned || exp.resources.scrap < def.price}
                    onClick={() => onBuyHardware(hw)}
                    className="mt-auto min-h-[38px] px-2.5 rounded border border-amber-400/70 bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 font-black text-[10px] disabled:opacity-40">
                    {owned ? 'OWNED ✓' : `INSTALL (-${def.price} SCRAP)`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Reactor Types For Sale */}
          <div className="flex flex-col gap-1.5">
            <div className="text-[10px] uppercase font-black text-cyan-300">
              REACTOR CORE MODELS (ACTIVE: {REACTOR_TYPES[exp.reactor.type].name})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(stock?.reactors ?? ['standard_fusion', 'overclocked_core']).map(
                (rId) => {
                  const rDef = REACTOR_TYPES[rId];
                  const active = exp.reactor.type === rId;
                  return (
                    <div
                      key={rId}
                      className={`rounded-lg border p-2.5 flex flex-col gap-1.5 ${
                        active
                          ? 'bg-cyan-950/35 border-cyan-400'
                          : 'bg-[#070c12] border-slate-700'
                      }`}>
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="text-xs font-black"
                          style={{color: rDef.accentColor}}>
                          {rDef.name}
                        </span>
                        <span className="text-[10px] font-bold text-amber-300">
                          {active ? 'ACTIVE' : `${rDef.price}S`}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-200 leading-snug">
                        {rDef.summary}
                      </p>
                      <p className="text-[9px] text-amber-300/90 leading-snug">
                        Drawback: {rDef.drawback}
                      </p>
                      <button
                        type="button"
                        disabled={active || exp.resources.scrap < rDef.price}
                        onClick={() => onBuyReactorType(rId)}
                        className="mt-auto min-h-[38px] px-2.5 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[10px] disabled:opacity-40 disabled:bg-slate-700 disabled:text-slate-300">
                        {active ? 'EQUIPPED ✓' : `SWAP CORE (-${rDef.price}S)`}
                      </button>
                    </div>
                  );
                },
              )}
            </div>
          </div>

          {/* Hardpoint Upgrades (Military Outposts & Secured Shipyards) */}
          <div className="bg-[#070c12] border border-slate-700 rounded-lg p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10px] uppercase font-black text-amber-300">
                HARDPOINT STRUCTURAL REFITS ({exp.hardpoints.length}/{maxHpCap})
              </span>
              {!canUpgradeHp && (
                <span className="text-[9px] text-slate-400">
                  Available at Military Outposts &amp; Old Navy Shipyards
                </span>
              )}
            </div>
            {canUpgradeHp && (
              <div className="flex flex-wrap gap-1.5">
                {exp.hardpoints.map((hp, i) => {
                  const sm = HARDPOINT_SIZE_META[hp.size];
                  const cost = sm.upgradeCost;
                  return (
                    <button
                      key={hp.id}
                      type="button"
                      disabled={cost === null || exp.resources.scrap < cost}
                      onClick={() => onUpgradeHardpoint(hp.id)}
                      className="min-h-[38px] px-2.5 rounded border border-amber-400/70 bg-amber-950/50 hover:bg-amber-900/60 text-amber-100 text-[10px] font-bold disabled:opacity-40">
                      #{i + 1} [{sm.short}]{' '}
                      {cost === null
                        ? hp.size === 'bomb'
                          ? 'BOMB BAY'
                          : 'MAX (HVY)'
                        : `→ ${hp.size === 'light' ? 'MED' : 'HVY'} (-${cost}S)`}
                    </button>
                  );
                })}
                {exp.hardpoints.length < maxHpCap && (
                  <button
                    type="button"
                    disabled={exp.resources.scrap < 48}
                    onClick={onInstallExtraHardpoint}
                    className="min-h-[38px] px-2.5 rounded border border-emerald-400 bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-100 text-[10px] font-black disabled:opacity-40">
                    + INSTALL EXTRA LIGHT SLOT (-48S)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: WEAPON MK II / MK III UPGRADES & MOD INSTALLATION */}
      {section === 'upgrades' && (
        <div className="flex flex-col gap-2.5">
          {ownedWeapons.length === 0 ? (
            <div className="bg-[#070c12] border border-slate-800 rounded-lg p-3 text-slate-400">
              No weapons owned to upgrade or modify.
            </div>
          ) : (
            <>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {ownedWeapons.map(({inst, location}) => {
                  const st = getEffectiveWeaponStats(inst);
                  const isSel =
                    activeUpgradeEntry?.inst.instanceId === inst.instanceId;
                  return (
                    <button
                      key={inst.instanceId}
                      type="button"
                      onClick={() => setSelectedUpgradeWpnId(inst.instanceId)}
                      className={`shrink-0 min-h-[42px] px-2.5 py-1 rounded-lg border text-left ${
                        isSel
                          ? 'bg-cyan-950/70 border-cyan-400 text-cyan-100'
                          : 'bg-[#070c12] border-slate-800 text-slate-300'
                      }`}>
                      <div className="text-[10px] font-black">
                        {st.def.shortName} {st.tierLabel}
                      </div>
                      <div className="text-[9px] text-slate-400">
                        {location}
                        {st.modDef ? ` · ${st.modDef.shortName}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeUpgradeEntry && (() => {
                const inst = activeUpgradeEntry.inst;
                const st = getEffectiveWeaponStats(inst);
                const upgCost = getWeaponUpgradeCost(inst.weaponId, inst.tier);

                return (
                  <div className="flex flex-col gap-2.5">
                    {/* Mk I -> Mk II -> Mk III Card */}
                    <div className="bg-[#0e1e2b] border border-cyan-500/50 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-cyan-200 flex items-center gap-1.5">
                          <Sparkles size={13} className="text-amber-300" />
                          <span>
                            {st.def.name} ({st.tierLabel})
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-300 mt-0.5">
                          {formatWeaponStatLine(inst)}
                        </div>
                        <div className="text-[9px] text-emerald-300 mt-0.5">
                          Mk II: +20% Dmg, +5% Acc · Mk III: +40% Dmg, +10% Acc
                          &amp; -1 Charge Turn on slow weapons!
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={
                          upgCost === null || exp.resources.scrap < upgCost
                        }
                        onClick={() => onUpgradeWeapon(inst.instanceId)}
                        className="min-h-[44px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs shrink-0 disabled:opacity-40">
                        {upgCost === null
                          ? 'MAX MK III ✓'
                          : `UPGRADE MK ${inst.tier === 1 ? 'II' : 'III'} (-${upgCost}S)`}
                      </button>
                    </div>

                    {/* Weapon Mods (1 per Weapon) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(stock?.mods ?? [
                        'targeting_computer',
                        'capacitor',
                        'armor_piercing',
                        'efficient_coils',
                      ]).map((modId) => {
                        const mod = WEAPON_MODS[modId];
                        const installed = inst.mod === modId;
                        return (
                          <div
                            key={modId}
                            className={`rounded-lg border p-2.5 flex flex-col gap-1.5 ${
                              installed
                                ? 'bg-emerald-950/35 border-emerald-400'
                                : 'bg-[#070c12] border-slate-700'
                            }`}>
                            <div className="flex items-center justify-between">
                              <span
                                className="text-xs font-black"
                                style={{color: mod.accentColor}}>
                                {mod.name}
                              </span>
                              <span className="text-[10px] font-bold text-amber-300">
                                {installed ? 'INSTALLED' : `${mod.price}S`}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-300 leading-snug">
                              {mod.tooltip}
                            </p>
                            <button
                              type="button"
                              disabled={
                                installed || exp.resources.scrap < mod.price
                              }
                              onClick={() =>
                                onInstallMod(inst.instanceId, modId)
                              }
                              className="mt-auto min-h-[38px] px-2.5 rounded border border-cyan-400/70 bg-cyan-950/75 hover:bg-cyan-800/80 text-cyan-100 font-black text-[10px] disabled:opacity-40">
                              {installed
                                ? 'ACTIVE MOD ✓'
                                : inst.mod
                                  ? `REPLACE MOD (-${mod.price}S)`
                                  : `INSTALL MOD (-${mod.price}S)`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>
      )}

      {/* SECTION 4: HACKING UPGRADES & RELIC CARGO / ARTIFACT MARKET */}
      {section === 'hacking' && (
        <div className="flex flex-col gap-2.5">
          {/* Sell Recovered Trade Goods & Alien Artifacts (+50% at Research Stations!) */}
          <div className="bg-[#070c12] border border-amber-500/45 rounded-lg p-2.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase font-black text-amber-300">
                  RECOVERED RELIC CARGO &amp; ARTIFACTS ({relicCargo.length})
                </div>
                <div className="text-[10px] text-slate-400">
                  {curNode?.stationType === 'research_station'
                    ? '★ RESEARCH STATION BONUS ACTIVE: Paying +50% Scrap for all Alien Artifacts!'
                    : 'Sell Trade Goods here, or hold Alien Artifacts for +50% value at Research Stations.'}
                </div>
              </div>
              {relicCargo.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSellRelicCargo(undefined)}
                  className="min-h-[38px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] shrink-0">
                  SELL ALL (+
                  {relicCargo.reduce(
                    (s, it) => s + getRelicCargoSellPrice(it, curNode?.stationType),
                    0,
                  )}
                  S)
                </button>
              )}
            </div>
            {relicCargo.length === 0 ? (
              <div className="text-[10px] text-slate-500">
                No Trade Goods or Alien Artifacts in hold. Crack Relic Site containers to haul valuable salvage!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {relicCargo.map((item) => {
                  const price = getRelicCargoSellPrice(item, curNode?.stationType);
                  const boosted =
                    item.kind === 'alien_artifact' &&
                    curNode?.stationType === 'research_station';
                  return (
                    <div
                      key={item.id}
                      className={`rounded border p-2 flex items-center justify-between gap-2 ${
                        item.kind === 'alien_artifact'
                          ? 'bg-cyan-950/35 border-cyan-400/60'
                          : 'bg-[#0b131d] border-slate-800'
                      }`}>
                      <div className="min-w-0">
                        <div className="text-[11px] font-black text-slate-100 truncate">
                          {item.kind === 'alien_artifact' ? '★ ' : ''}
                          {item.name}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">
                          {item.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSellRelicCargo(item.id)}
                        className="min-h-[36px] px-2.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] shrink-0">
                        +{price}S{boosted ? ' ★' : ''}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Hacking Module Service Upgrade (Lv.1 -> 2 -> 3) */}
          <div className="bg-[#0e1e2b] border border-cyan-500/55 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-black text-cyan-200">
                HACKING MODULE UPGRADE (LV {hw.moduleLevel}/3)
              </div>
              <div className="text-[10px] text-slate-300">
                Each level adds <strong>+1 Utility Slot</strong> (currently{' '}
                {3 + hw.moduleLevel}/5) AND <strong>+3 Breach Power / +5 Integrity</strong>{' '}
                permanently!
              </div>
            </div>
            <button
              type="button"
              disabled={
                hw.moduleLevel >= 3 ||
                exp.resources.scrap <
                  HACKING_MODULE_COSTS[(hw.moduleLevel + 1) as 1 | 2 | 3]
              }
              onClick={onUpgradeHackingModule}
              className="min-h-[42px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs shrink-0 disabled:opacity-40">
              {hw.moduleLevel >= 3
                ? 'MAXED (LV 3)'
                : `UPGRADE LV.${hw.moduleLevel + 1} (-${HACKING_MODULE_COSTS[(hw.moduleLevel + 1) as 1 | 2 | 3]}S)`}
            </button>
          </div>

          {/* Signal Spike & Cipher Buffer (Powered 1-PWR Hacking Hardware) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="bg-[#070c12] border border-amber-500/45 rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-300">
                  SIGNAL SPIKE (OWNED: {hw.signalSpikeTier > 0 ? `Mk ${hw.signalSpikeTier}` : 'NONE'})
                </span>
                <span className="text-[9px] text-slate-400 font-bold">1 PWR</span>
              </div>
              <p className="text-[10px] text-slate-300">
                Boosts Breach Daemon Power (+5 / +10 / +15) when powered in Relic Sites.
              </p>
              <div className="flex flex-wrap gap-1.5 mt-auto">
                {([1, 2, 3] as const).map((tier) => {
                  const t = SIGNAL_SPIKE_TIERS[tier];
                  const stocked = (hStock?.signalSpikeTierAvailable ?? 1) >= tier;
                  const owned = hw.signalSpikeTier >= tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      disabled={owned || !stocked || exp.resources.scrap < t.price}
                      onClick={() => onBuySignalSpike(tier)}
                      className="flex-1 min-h-[38px] px-2 rounded border border-amber-400/70 bg-amber-950/60 hover:bg-amber-900/70 text-amber-100 font-black text-[10px] disabled:opacity-35">
                      {owned
                        ? `Mk ${tier} ✓`
                        : !stocked
                          ? `Mk ${tier} N/A`
                          : `Mk ${tier} (+${t.powerBonus}) -${t.price}S`}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#070c12] border border-violet-500/45 rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-violet-300">
                  CIPHER BUFFER (OWNED: {hw.cipherBufferTier > 0 ? `Mk ${hw.cipherBufferTier}` : 'NONE'})
                </span>
                <span className="text-[9px] text-slate-400 font-bold">1 PWR</span>
              </div>
              <p className="text-[10px] text-slate-300">
                Boosts Breach Daemon Integrity (+10 / +20 / +30) when powered in Relic Sites.
              </p>
              <div className="flex flex-wrap gap-1.5 mt-auto">
                {([1, 2, 3] as const).map((tier) => {
                  const t = CIPHER_BUFFER_TIERS[tier];
                  const stocked = (hStock?.cipherBufferTierAvailable ?? 1) >= tier;
                  const owned = hw.cipherBufferTier >= tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      disabled={owned || !stocked || exp.resources.scrap < t.price}
                      onClick={() => onBuyCipherBuffer(tier)}
                      className="flex-1 min-h-[38px] px-2 rounded border border-violet-400/70 bg-violet-950/60 hover:bg-violet-900/70 text-violet-100 font-black text-[10px] disabled:opacity-35">
                      {owned
                        ? `Mk ${tier} ✓`
                        : !stocked
                          ? `Mk ${tier} N/A`
                          : `Mk ${tier} (+${t.integrityBonus}) -${t.price}S`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Utility Preloader & Rare Ancient Decryption Key */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="bg-[#070c12] border border-cyan-500/45 rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-cyan-200">
                  UTILITY PRELOADER
                </span>
                <span className="text-[10px] font-bold text-amber-300">
                  {hw.hasUtilityPreloader
                    ? `CHARGES ${hw.preloaderCharges}/2`
                    : `${HACKING_SPECIAL_PRICES.utilityPreloader}S`}
                </span>
              </div>
              <p className="text-[10px] text-slate-300">
                Choose 1 starting Utility to inject at the start of each hack (2 charges; cheap recharge at stations).
              </p>
              {hw.hasUtilityPreloader && (
                <select
                  aria-label="Select Preloaded Utility"
                  value={hw.preloadedUtility ?? 'phase_shell'}
                  onChange={(e) =>
                    onSelectPreloadedUtility(e.target.value as HackUtilityId)
                  }
                  className="bg-[#0b131d] border border-cyan-500/50 text-amber-200 rounded px-2 py-1 text-[10px] font-bold">
                  {HACK_UTILITY_LIST.map((u) => (
                    <option key={u} value={u}>
                      Preload: {HACK_UTILITIES[u].name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={
                  hw.hasUtilityPreloader
                    ? hw.preloaderCharges >= 2 ||
                      exp.resources.scrap < HACKING_SPECIAL_PRICES.preloaderRecharge
                    : !hStock?.hasPreloader ||
                      exp.resources.scrap < HACKING_SPECIAL_PRICES.utilityPreloader
                }
                onClick={onBuyOrRechargePreloader}
                className="mt-auto min-h-[38px] px-2.5 rounded border border-cyan-400/70 bg-cyan-950/70 hover:bg-cyan-800/80 text-cyan-100 font-black text-[10px] disabled:opacity-40">
                {hw.hasUtilityPreloader
                  ? hw.preloaderCharges >= 2
                    ? 'FULLY CHARGED (2/2) ✓'
                    : `RECHARGE 2/2 (-${HACKING_SPECIAL_PRICES.preloaderRecharge}S)`
                  : !hStock?.hasPreloader
                    ? 'OUT OF STOCK HERE'
                    : `INSTALL (-${HACKING_SPECIAL_PRICES.utilityPreloader} SCRAP)`}
              </button>
            </div>

            <div className="bg-[#150d1e] border border-violet-400/70 rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-violet-200">
                  ★ ANCIENT DECRYPTION KEY
                </span>
                <span className="text-[10px] font-bold text-amber-300">
                  {hw.hasAncientDecryptionKey
                    ? 'OWNED ✓'
                    : `${HACKING_SPECIAL_PRICES.ancientDecryptionKey}S`}
                </span>
              </div>
              <p className="text-[10px] text-slate-300">
                Rare relic hardware! Automatically HALVES the starting integrity of all Corrupted Sentinels &amp; Ancient Vault Cores!
              </p>
              <button
                type="button"
                disabled={
                  hw.hasAncientDecryptionKey ||
                  !hStock?.hasAncientKey ||
                  exp.resources.scrap < HACKING_SPECIAL_PRICES.ancientDecryptionKey
                }
                onClick={onBuyAncientKey}
                className="mt-auto min-h-[38px] px-2.5 rounded bg-violet-400 hover:bg-violet-300 text-slate-950 font-black text-[10px] disabled:opacity-35 disabled:bg-slate-800 disabled:text-slate-400">
                {hw.hasAncientDecryptionKey
                  ? 'INSTALLED ✓'
                  : !hStock?.hasAncientKey
                    ? 'RARE — NOT IN STOCK HERE'
                    : `ACQUIRE KEY (-${HACKING_SPECIAL_PRICES.ancientDecryptionKey} SCRAP)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// UNIVERSAL STATION MARKET TAB (SUPPLIES, FUEL, PROBES, REPAIRS, ORDNANCE & TRADE)
// ============================================================================

function MarketItemRow({
  status,
  accentColor,
  onBuy,
}: {
  status: MarketItemStatus;
  accentColor: string;
  onBuy: (goodId: MarketGoodId, qty: number) => void;
}) {
  const isSupplies = status.goodId === 'supplies';
  const isOutOfStock = status.stock <= 0;
  const pct = Math.min(
    100,
    Math.round((status.currentOwned / Math.max(1, status.maxCapacity)) * 100),
  );

  // Batch +5 (clamped cleanly to remaining stock & tank room when >= 2 units)
  const batch5Qty =
    status.unitAmount === 1
      ? Math.min(5, status.stock, status.roomUnits)
      : 0;
  const batch5Cost = batch5Qty * status.unitPrice;
  const canBuy5 =
    batch5Qty >= 2 &&
    status.maxQty >= batch5Qty;

  const canBuyMax = status.maxQty >= 2;
  const maxCost = status.maxQty * status.unitPrice;

  const priceChanged = status.unitPrice !== status.baseUnitPrice;

  return (
    <div
      className={`rounded-lg border p-2.5 flex flex-col gap-2 transition-colors ${
        isOutOfStock
          ? 'bg-[#070c12]/80 border-rose-500/45'
          : isSupplies
            ? 'bg-[#0c1c24] border-emerald-400/65 shadow-[0_0_12px_rgba(16,185,129,0.12)]'
            : 'bg-[#070c12] border-slate-700/90'
      }`}>
      {/* Row Header: Name + Tank Fill + Stock Badge + Price */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`text-xs font-black ${
                isSupplies ? 'text-emerald-200' : 'text-slate-100'
              }`}>
              {status.label}
            </span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#0b131d] border border-slate-700 text-slate-300 font-bold">
              {status.unitLabel}
            </span>
            {isSupplies && (
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/60 text-emerald-200 font-bold">
                SUPPLY TANK
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-1 text-[10px]">
            <span className="text-slate-300 font-bold">
              Hold: {status.currentOwned}/{status.maxCapacity}
            </span>
            <div className="w-20 h-1.5 bg-slate-900 rounded overflow-hidden">
              <div
                className="h-full transition-all"
                style={{
                  width: `${pct}%`,
                  backgroundColor: isSupplies ? '#34d399' : accentColor,
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <div className="flex items-center gap-1.5">
            {isOutOfStock ? (
              <span className="px-1.5 py-0.5 rounded bg-rose-950/90 border border-rose-500 text-rose-200 text-[9px] font-black uppercase">
                OUT OF STOCK
              </span>
            ) : status.lowStock ? (
              <span className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-400 text-amber-200 text-[9px] font-black uppercase">
                LOW STOCK: {status.stock} (+{status.scarcityMarkupPct}%)
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded bg-[#0b131d] border border-slate-700 text-cyan-200 text-[9px] font-bold">
                STOCK: {status.stock}
              </span>
            )}
          </div>
          <div className="text-xs font-black text-amber-300 flex items-center gap-1">
            {priceChanged && !isOutOfStock && (
              <span className="text-[10px] text-slate-500 line-through font-normal">
                {status.baseUnitPrice}S
              </span>
            )}
            <span>{status.unitPrice} Scrap</span>
          </div>
        </div>
      </div>

      {/* Purchase Controls (All >= 44px tap targets; never stuck at 0; explicit disabled labels) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={!status.buyable}
          onClick={() => onBuy(status.goodId, 1)}
          style={
            status.buyable
              ? {
                  backgroundColor: isSupplies ? '#34d399' : accentColor,
                  color: '#020617',
                }
              : undefined
          }
          className="flex-1 min-w-[130px] min-h-[44px] px-3 py-1.5 rounded-lg font-black text-[11px] bg-slate-800 text-slate-300 hover:brightness-110 transition-all disabled:opacity-55 disabled:cursor-not-allowed">
          {status.buyable
            ? `BUY ${status.unitLabel.toUpperCase()} (-${status.unitPrice}S)`
            : status.reason}
        </button>

        {batch5Qty >= 2 && (
          <button
            type="button"
            disabled={!canBuy5}
            onClick={() => onBuy(status.goodId, batch5Qty)}
            className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-cyan-400/70 bg-cyan-950/75 hover:bg-cyan-800/80 text-cyan-100 font-black text-[11px] shrink-0 disabled:opacity-35 disabled:cursor-not-allowed">
            +{batch5Qty} (-{batch5Cost}S)
          </button>
        )}

        <button
          type="button"
          disabled={!canBuyMax}
          onClick={() => onBuy(status.goodId, status.maxQty)}
          className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-amber-400/70 bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 font-black text-[11px] shrink-0 disabled:opacity-35 disabled:cursor-not-allowed">
          {canBuyMax ? `MAX +${status.maxQty} (-${maxCost}S)` : 'MAX'}
        </button>
      </div>

      {/* Explicit Disabled Reason Banner (Zero Silent Failures) */}
      {!status.buyable && (
        <div
          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
            isOutOfStock
              ? 'bg-rose-950/50 border-rose-500/50 text-rose-200'
              : 'bg-slate-900/80 border-slate-700 text-amber-200'
          }`}>
          Status: {status.reason}
        </div>
      )}
    </div>
  );
}

export function StationMarketTab({
  exp,
  assistOn,
  lastPurchaseMsg,
  onBuyMarketGood,
  onNegotiatePrices,
  onSellRelicCargo,
}: {
  exp: ExpeditionState;
  assistOn: boolean;
  lastPurchaseMsg: string | null;
  onBuyMarketGood: (goodId: MarketGoodId, qty: number) => void;
  onNegotiatePrices: () => void;
  onSellRelicCargo: (cargoId?: string) => void;
}) {
  const curNode = exp.map.nodes.find((n) => n.id === exp.currentNodeId);
  const stDef = getStationTypeDef(curNode?.stationType);
  const market = getActiveStationMarket(exp);
  const statuses = getAllMarketItemStatuses(exp, market);

  const essentials = statuses.filter(
    (s) => s.category === 'essential' || s.category === 'repair',
  );
  const ordnance = statuses.filter((s) => s.category === 'ordnance');
  const relicCargo = exp.relicCargo ?? [];

  const negCheck = calculateSkillCheck(
    exp.crew,
    exp.systems,
    'diplomacy',
    stDef.negotiateDifficulty,
    assistOn,
    exp.shipId,
    ['diplomatic'],
    exp.modularDesign,
  );
  const negotiation = market?.negotiation;
  const negPct = negotiation
    ? Math.round((negotiation.priceMultiplier - 1) * 100)
    : 0;

  // Verify live supplies status for top summary callout
  const suppliesStatus = getMarketItemStatus(exp, 'supplies', 1, market);

  return (
    <div className="flex flex-col gap-3 text-xs font-mono">
      {/* Negotiation / Haggling Bar (Safe: failure adds +20% markup, NEVER locks out buying!) */}
      <div className="bg-[#070c12] border border-cyan-500/45 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-black uppercase text-cyan-300">
              STATION EXCHANGE RATES
            </span>
            {negotiation?.attempted ? (
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${
                  negotiation.succeeded
                    ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
                    : 'bg-amber-950/80 border-amber-400 text-amber-200'
                }`}>
                {negPct < 0
                  ? `${negPct}% DISCOUNT ACTIVE`
                  : `+${negPct}% MARKUP (OPEN)`}
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#0b131d] border border-slate-700 text-slate-300">
                STANDARD (1.00×)
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-300 mt-0.5 leading-snug">
            {negotiation?.attempted && negotiation.summary
              ? negotiation.summary
              : `Attempt 1 Diplomacy negotiation (${negCheck.bonusText}): Success = -18% discount · Fail = +20% markup (buying stays open).`}
          </p>
        </div>

        {!negotiation?.attempted && (
          <button
            type="button"
            onClick={onNegotiatePrices}
            className="min-h-[44px] px-3 py-1.5 rounded-lg border border-cyan-400 bg-cyan-950/80 hover:bg-cyan-800/80 text-cyan-100 font-black text-[11px] shrink-0">
            NEGOTIATE ({negCheck.chance}%)
          </button>
        )}
      </div>

      {/* Live Purchase Feedback Toast */}
      {lastPurchaseMsg && (
        <div className="px-3 py-2 rounded-lg bg-emerald-950/75 border border-emerald-400 text-emerald-200 text-[11px] font-black">
          ✓ {lastPurchaseMsg}
        </div>
      )}

      {/* SECTION 1: ESSENTIAL SUPPLIES, FUEL, PROBES & HULL REPAIR */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-[10px] uppercase tracking-wider font-black text-emerald-300">
            ESSENTIALS &amp; DRYDOCK RESUPPLY
          </span>
          <span className="text-[10px] text-slate-400">
            Supply Tank: {suppliesStatus.currentOwned}/
            {suppliesStatus.maxCapacity} (Separate from Weapon Cargo)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {essentials.map((st) => (
            <MarketItemRow
              key={st.goodId}
              status={st}
              accentColor={stDef.badgeColor}
              onBuy={onBuyMarketGood}
            />
          ))}
        </div>
      </div>

      {/* SECTION 2: ORDNANCE & DRONE PARTS */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-[10px] uppercase tracking-wider font-black text-amber-300">
            ORDNANCE &amp; MUNITIONS EXCHANGE
          </span>
          <span className="text-[10px] text-slate-400">
            Low stock (&le; 3) carries +30% scarcity pricing
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ordnance.map((st) => (
            <MarketItemRow
              key={st.goodId}
              status={st}
              accentColor={stDef.badgeColor}
              onBuy={onBuyMarketGood}
            />
          ))}
        </div>
      </div>

      {/* SECTION 3: SELL RECOVERED TRADE GOODS & ALIEN ARTIFACTS */}
      <div className="bg-[#070c12] border border-amber-500/45 rounded-lg p-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] uppercase font-black text-amber-300">
              SELL TRADE GOODS &amp; ALIEN ARTIFACTS ({relicCargo.length})
            </div>
            <div className="text-[10px] text-slate-400">
              {curNode?.stationType === 'research_station'
                ? '★ RESEARCH STATION BONUS: +50% Scrap payout for Alien Artifacts!'
                : 'Sell Trade Goods for Scrap here, or carry Alien Artifacts to Research Stations for +50%.'}
            </div>
          </div>
          {relicCargo.length > 0 && (
            <button
              type="button"
              onClick={() => onSellRelicCargo(undefined)}
              className="min-h-[44px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] shrink-0">
              SELL ALL (+
              {relicCargo.reduce(
                (sum, item) =>
                  sum + getRelicCargoSellPrice(item, curNode?.stationType),
                0,
              )}
              S)
            </button>
          )}
        </div>
        {relicCargo.length === 0 ? (
          <div className="text-[10px] text-slate-500">
            No Trade Goods or Alien Artifacts currently in cargo hold.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {relicCargo.map((item) => {
              const price = getRelicCargoSellPrice(item, curNode?.stationType);
              const boosted =
                item.kind === 'alien_artifact' &&
                curNode?.stationType === 'research_station';
              return (
                <div
                  key={item.id}
                  className={`rounded border p-2 flex items-center justify-between gap-2 ${
                    item.kind === 'alien_artifact'
                      ? 'bg-cyan-950/35 border-cyan-400/60'
                      : 'bg-[#0b131d] border-slate-800'
                  }`}>
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-slate-100 truncate">
                      {item.kind === 'alien_artifact' ? '★ ' : ''}
                      {item.name}
                    </div>
                    <div className="text-[9px] text-slate-400 truncate">
                      {item.description}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSellRelicCargo(item.id)}
                    className="min-h-[40px] px-2.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] shrink-0">
                    +{price}S{boosted ? ' ★' : ''}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function LoadoutIcons() {
  return {Shield, Zap};
}
