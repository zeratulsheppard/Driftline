import {
  Play,
  RotateCw,
  Settings,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {useState} from 'react';
import {
  BlueprintCollection,
  BlueprintId,
  CATEGORY_META,
  CATEGORY_ORDER,
  computeModularDesignStats,
  countOwnedBlueprints,
  countPartialBlueprints,
  getOwnedBlueprintsByCategory,
  getRefitScrapCost,
  isTesseraUnlocked,
  LINEAGE_ORDER,
  MODULAR_BLUEPRINTS,
  MODULAR_LINEAGES,
  ModularCategory,
  ModularLineage,
  ModularShipDesign,
  SHIPYARD_HAZARDS,
} from '../src/data/modularShip';
import {MetaProgressionState} from '../src/data/recapData';
import {getShipBlueprint, UnlockableShipId} from '../src/data/ships';
import {
  INTERFACE_SCALE_TOKENS,
  InterfaceScale,
} from '../src/data/layoutConfig';
import {
  getStationTypeDef,
  STATION_TYPE_LIST,
} from '../src/data/stations';
import {
  exportMetaCode,
  exportMetaJson,
  importMetaText,
  triggerJsonDownload,
} from '../src/utils/saveManager';
import {
  ManifestArtSvg,
  ShipSpriteImg,
  TesseraHullShowcase,
  TesseraLineageSprite,
} from './canvasRenderer';
import {calculateSkillCheck, SKILL_LABELS} from './data';
import {
  generateStationMarketState,
  getActiveStationMarket,
  getAllMarketItemStatuses,
  getMaxProbes,
  getMaxSupplies,
} from './stationMarket';
import {ExpeditionState, SkillKey, StationTypeId} from './types';

// ============================================================================
// 1. SHIPYARD ARCHIVE MODAL (4 LINEAGES × 5 SUBSYSTEM CATEGORIES GRID)
// ============================================================================

export function ShipyardArchiveModal({
  blueprints,
  onClose,
  onOpenDesigner,
}: {
  blueprints: BlueprintCollection;
  onClose: () => void;
  onOpenDesigner?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<BlueprintId>('aegis_core');
  const ownedCount = countOwnedBlueprints(blueprints);
  const partialCount = countPartialBlueprints(blueprints);
  const unlocked = isTesseraUnlocked(blueprints);
  const selBp = MODULAR_BLUEPRINTS[selectedId];
  const selStatus = blueprints[selectedId];
  const selLin = MODULAR_LINEAGES[selBp.lineage];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/85 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div className="m-auto w-full max-w-4xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-cyan-400/75 rounded-xl p-3 sm:p-5 [@media(max-height:450px)]:p-3 flex flex-col gap-3 shadow-2xl font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-lg bg-[#070c12] border border-sky-400/55 p-1 flex items-center justify-center [@media(max-height:450px)]:hidden">
              <ManifestArtSvg artKey="shipyard" className="w-full h-full" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.2em] text-cyan-400 font-bold truncate">
                OLD NAVY SCHEMATIC ARCHIVE // PROJECT TESSERA
              </div>
              <h2 className="driftline-display text-lg sm:text-2xl font-black text-slate-100 leading-tight truncate">
                SHIPYARD ARCHIVE ({ownedCount}/20)
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unlocked && onOpenDesigner && (
              <button
                type="button"
                onClick={onOpenDesigner}
                className="min-h-[44px] px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs">
                OPEN DESIGNER
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-cyan-400/60 text-cyan-200 font-bold text-xs flex items-center gap-1">
              <X size={15} /> CLOSE
            </button>
          </div>
        </div>

        {/* Unlock Status Strip */}
        <div
          className={`rounded-lg border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
            unlocked
              ? 'bg-emerald-950/40 border-emerald-400/70 text-emerald-200'
              : 'bg-[#070c12] border-slate-800 text-slate-300'
          }`}>
          <span>
            {unlocked
              ? '★ TESSERA-CLASS MODULAR CRUISER UNLOCKED! Assemble custom builds in Ship Selection.'
              : 'Recover at least 1 Blueprint in ALL 5 categories from Old Navy Shipyards to unlock the hidden TESSERA-class Modular Cruiser.'}
          </span>
          <span className="text-[11px] font-bold text-amber-300 shrink-0">
            Owned: {ownedCount}/20 · Fragments: {partialCount}
          </span>
        </div>

        {/* 4x5 Blueprint Grid (Horizontal scroll guard for 360px portrait) */}
        <div className="w-full overflow-x-auto touch-auto">
          <div className="min-w-[540px] flex flex-col gap-1.5">
            {/* Column Headers */}
            <div className="grid grid-cols-6 gap-1.5 text-[10px] font-black uppercase text-slate-400 px-1">
              <div>LINEAGE</div>
              {CATEGORY_ORDER.map((cat) => {
                const hasAny =
                  getOwnedBlueprintsByCategory(blueprints, cat).length > 0;
                return (
                  <div
                    key={cat}
                    className={`text-center ${hasAny ? 'text-emerald-300' : 'text-slate-400'}`}>
                    {CATEGORY_META[cat].shortLabel} {hasAny ? '✓' : ''}
                  </div>
                );
              })}
            </div>

            {LINEAGE_ORDER.map((lin) => {
              const meta = MODULAR_LINEAGES[lin];
              const ownedInLineage = CATEGORY_ORDER.filter(
                (cat) => blueprints[`${lin}_${cat}` as BlueprintId] === 'owned',
              ).length;
              return (
                <div
                  key={lin}
                  className="grid grid-cols-6 gap-1.5 items-stretch">
                  <div
                    className="rounded-lg bg-[#070c12] border px-2 py-1.5 flex flex-col justify-center gap-1"
                    style={{
                      borderColor:
                        ownedInLineage > 0
                          ? `${meta.accentColor}88`
                          : `${meta.accentColor}33`,
                    }}>
                    <div className="flex items-center justify-between gap-1">
                      <TesseraLineageSprite
                        lineage={lin}
                        dimmed={ownedInLineage === 0}
                        glowing={ownedInLineage > 0}
                        className="w-11 h-6 shrink-0"
                      />
                      <span
                        className="text-[9px] font-black"
                        style={{
                          color:
                            ownedInLineage > 0 ? meta.accentColor : '#475569',
                        }}>
                        {ownedInLineage}/5
                      </span>
                    </div>
                    <div>
                      <div
                        className="text-[11px] font-black leading-tight"
                        style={{color: meta.accentColor}}>
                        {meta.shortName}
                      </div>
                      <div className="text-[8px] text-slate-400 leading-tight truncate">
                        {meta.role}
                      </div>
                    </div>
                  </div>

                  {CATEGORY_ORDER.map((cat) => {
                    const id = `${lin}_${cat}` as BlueprintId;
                    const status = blueprints[id];
                    const bp = MODULAR_BLUEPRINTS[id];
                    const isSel = selectedId === id;

                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedId(id)}
                        style={
                          status === 'owned'
                            ? {
                                borderColor: isSel
                                  ? '#ffffff'
                                  : meta.accentColor,
                                backgroundColor: `rgba(${meta.accentRgb}, ${isSel ? 0.28 : 0.14})`,
                                boxShadow: isSel
                                  ? `0 0 14px rgba(${meta.accentRgb}, 0.45)`
                                  : 'none',
                              }
                            : status === 'partial'
                              ? {
                                  borderColor: isSel
                                    ? '#fbbf24'
                                    : `${meta.accentColor}77`,
                                  background: `linear-gradient(135deg, rgba(${meta.accentRgb}, 0.22) 50%, #070c12 50%)`,
                                }
                              : {
                                  borderColor: isSel ? '#64748b' : '#1e293b',
                                }
                        }
                        className="min-h-[54px] rounded-lg border-2 p-1.5 flex flex-col items-center justify-center text-center transition-all">
                        {status === 'owned' ? (
                          <>
                            <span
                              className="text-[10px] font-black leading-tight line-clamp-2"
                              style={{color: meta.accentColor}}>
                              {bp.shortName}
                            </span>
                            <span className="text-[8px] text-slate-200 mt-0.5 font-bold">
                              {cat === 'core'
                                ? `PWR +${bp.powerOutput}`
                                : `PWR -${bp.powerCost}`}
                            </span>
                          </>
                        ) : status === 'partial' ? (
                          <>
                            <span className="text-[9px] font-black text-amber-300">
                              1/2 FRAGMENT
                            </span>
                            <span className="text-[8px] text-slate-300 truncate max-w-full">
                              {bp.shortName}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-[10px] text-slate-600 font-black">
                              [LOCK]
                            </span>
                            <span className="text-[10px] font-bold text-slate-600">
                              ???
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Blueprint Detail Inspector */}
        <div
          className="rounded-lg bg-[#070c12] border p-3 flex flex-col gap-1.5 text-xs"
          style={{borderColor: `${selLin.accentColor}66`}}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span
                className="text-[10px] uppercase font-black tracking-wider mr-2"
                style={{color: selLin.accentColor}}>
                {selLin.name} // {CATEGORY_META[selBp.category].label}
              </span>
              <span className="text-sm font-black text-slate-100">
                {selStatus === 'none' ? 'UNRECOVERED SCHEMATIC' : selBp.name}
              </span>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                selStatus === 'owned'
                  ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                  : selStatus === 'partial'
                    ? 'bg-amber-950 border-amber-400 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}>
              {selStatus === 'owned'
                ? 'OWNED'
                : selStatus === 'partial'
                  ? '1/2 DAMAGED FRAGMENT'
                  : 'MISSING'}
            </span>
          </div>

          {selStatus === 'none' ? (
            <p className="text-[11px] text-slate-400">
              Search abandoned Old Navy Shipyards (hexagonal drydocks hidden under fog of war) or rare Old Navy exploration contacts to recover this subsystem blueprint.
            </p>
          ) : (
            <>
              <p className="text-[11px] text-slate-200">{selBp.summary}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[10px] text-cyan-200">
                {selBp.specLines.map((line, i) => (
                  <div
                    key={i}
                    className="bg-[#0b131d] border border-slate-800 rounded px-2 py-1">
                    {line}
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 italic">{selBp.lore}</p>
            </>
          )}
          <div className="pt-1 border-t border-slate-800 text-[10px] text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              <strong style={{color: selLin.accentColor}}>3+ Synergy:</strong>{' '}
              {selLin.synergy3Summary}
            </span>
            <span>
              <strong style={{color: selLin.accentColor}}>Pure 5/5:</strong>{' '}
              {selLin.pureTitle}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. TESSERA UNLOCK NOTIFICATION MODAL (DRAMATIC RETRO-TERMINAL REVEAL)
// ============================================================================

export function TesseraUnlockModal({
  onClose,
  onOpenArchive,
}: {
  onClose: () => void;
  onOpenArchive: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-[70] bg-black/90 overflow-y-auto touch-auto flex flex-col items-center p-4">
      <div className="m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-cyan-300 rounded-xl p-5 [@media(max-height:450px)]:p-3 flex flex-col items-center gap-3 text-center shadow-[0_0_40px_rgba(34,211,238,0.4)] font-mono">
        <div className="text-[10px] uppercase tracking-[0.25em] text-amber-300 font-black animate-pulse">
          ★ CLASSIFIED OLD NAVY ARCHIVE DECRYPTED ★
        </div>
        <h2 className="driftline-display text-2xl sm:text-3xl font-black text-cyan-200 leading-tight">
          TESSERA-CLASS UNLOCKED!
        </h2>
        <div className="w-full flex flex-col gap-2 [@media(max-height:450px)]:hidden">
          <TesseraHullShowcase
            design={{
              id: 'preview',
              name: 'TESSERA',
              core: 'oracle',
              engines: 'tempest',
              electronics: 'oracle',
              weapons: 'havoc',
              specialization: 'aegis',
            }}
            className="w-full h-36"
            allowToggle
            defaultView="hull"
          />
          <div className="grid grid-cols-4 gap-1.5 bg-[#070c12] border border-slate-800 rounded-lg p-1.5">
            {LINEAGE_ORDER.map((lin) => (
              <div
                key={lin}
                className="flex flex-col items-center gap-0.5 py-0.5">
                <TesseraLineageSprite
                  lineage={lin}
                  glowing
                  className="w-12 h-7"
                />
                <span
                  className="text-[8px] font-black uppercase"
                  style={{color: MODULAR_LINEAGES[lin].accentColor}}>
                  {MODULAR_LINEAGES[lin].shortName}
                </span>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-200 leading-relaxed">
          You have recovered blueprints across all 5 Old Navy subsystem categories! The experimental{' '}
          <strong className="text-cyan-300">TESSERA-class Modular Cruiser</strong>{' '}
          is now permanently available in Ship Selection with a custom Power-Budget Ship Designer.
        </p>
        <div className="w-full grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenArchive}
            className="min-h-[48px] px-3 rounded-lg bg-[#101c2a] border border-cyan-400/60 text-cyan-200 font-bold text-xs">
            SHIPYARD ARCHIVE
          </button>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="min-h-[48px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs">
            CONTINUE
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2B. ACHIEVEMENT SHIP UNLOCK MODAL (NIGHTSHADE & SHARDWING DRAMATIC REVEAL)
// ============================================================================

export function ShipUnlockModal({
  shipId,
  onClose,
}: {
  shipId: UnlockableShipId;
  onClose: () => void;
}) {
  const ship = getShipBlueprint(shipId);
  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-[72] bg-black/90 overflow-y-auto touch-auto flex flex-col items-center p-4">
      <div
        className="m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 rounded-xl p-5 [@media(max-height:450px)]:p-3 flex flex-col items-center gap-3 text-center font-mono"
        style={{
          borderColor: ship.accentColor,
          boxShadow: `0 0 42px rgba(${ship.accentRgb}, 0.45)`,
        }}>
        <div className="text-[10px] uppercase tracking-[0.25em] text-amber-300 font-black animate-pulse">
          ★ ACHIEVEMENT CLEARANCE GRANTED ★
        </div>
        <h2
          className="driftline-display text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black leading-tight"
          style={{color: ship.accentColor}}>
          {ship.className.toUpperCase()} UNLOCKED!
        </h2>
        <div className="text-xs font-bold text-slate-200">
          &ldquo;{ship.shipName}&rdquo; — {ship.role}
        </div>

        <div
          className="w-full h-36 [@media(max-height:450px)]:hidden rounded-lg bg-[#070c12] border p-3 flex items-center justify-center relative overflow-hidden"
          style={{
            borderColor: `${ship.accentColor}77`,
            backgroundImage: `radial-gradient(circle at 50% 50%, rgba(${ship.accentRgb}, 0.24) 0%, transparent 72%)`,
          }}>
          <ShipSpriteImg
            shipId={ship.id}
            faceRight
            className="w-full h-full max-h-28"
          />
        </div>

        <p className="text-xs text-slate-200 leading-relaxed">
          {ship.tagline} Permanently unlocked in{' '}
          <strong style={{color: ship.accentColor}}>Ship Selection</strong>!
        </p>

        <div className="w-full bg-[#070c12] border border-slate-800 rounded-lg p-2.5 text-left text-[11px] flex flex-col gap-1 [@media(max-height:450px)]:hidden">
          <div>
            <span className="text-amber-300 font-bold">ARMAMENT: </span>
            <span className="text-slate-200">{ship.weaponName}</span>
          </div>
          <div>
            <span className="text-emerald-300 font-bold">PERK: </span>
            <span className="text-slate-200">{ship.explorationPerkName}</span>
          </div>
        </div>

        <button
          type="button"
          autoFocus
          onClick={onClose}
          style={{backgroundColor: ship.accentColor}}
          className="w-full min-h-[48px] px-4 rounded-lg text-slate-950 hover:brightness-110 font-black text-sm">
          ACKNOWLEDGE &amp; CONTINUE
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 3. POWER-BUDGET SHIP DESIGNER MODAL (3 CUSTOM DESIGN SLOTS + LIVE SVG)
// ============================================================================

export function ShipDesignerModal({
  blueprints,
  savedDesigns,
  initialDesign,
  onSaveDesign,
  onLaunchDesign,
  onClose,
}: {
  blueprints: BlueprintCollection;
  savedDesigns: ModularShipDesign[];
  initialDesign: ModularShipDesign;
  onSaveDesign: (design: ModularShipDesign, slotIndex: number) => void;
  onLaunchDesign?: (design: ModularShipDesign) => void;
  onClose: () => void;
}) {
  const [slotIndex, setSlotIndex] = useState<number>(() => {
    const found = savedDesigns.findIndex((d) => d.id === initialDesign.id);
    return found >= 0 ? found : 0;
  });
  const [draft, setDraft] = useState<ModularShipDesign>({...initialDesign});
  const [savedToast, setSavedToast] = useState(false);

  const stats = computeModularDesignStats(draft);
  const powerPct = Math.min(
    100,
    Math.round((stats.powerUsed / Math.max(1, stats.powerOutput)) * 100),
  );

  const selectPresetSlot = (idx: number) => {
    setSlotIndex(idx);
    const existing = savedDesigns[idx];
    if (existing) {
      setDraft({...existing});
    } else {
      setDraft({
        ...draft,
        id: `tessera_slot_${idx + 1}`,
        name: `Tessera-0${idx + 1}`,
      });
    }
  };

  const handleSave = () => {
    if (!stats.isPowerValid) return;
    const clean: ModularShipDesign = {
      ...draft,
      id: `tessera_slot_${slotIndex + 1}`,
      name: draft.name.trim() || `Tessera-0${slotIndex + 1}`,
    };
    onSaveDesign(clean, slotIndex);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/88 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div
        className="m-auto w-full max-w-5xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 rounded-xl p-3 sm:p-4 [@media(max-height:450px)]:p-2.5 flex flex-col gap-3 shadow-2xl font-mono"
        style={{borderColor: `${stats.accentColor}aa`}}>
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="min-w-0">
            <div
              className="text-[10px] uppercase tracking-[0.2em] font-black"
              style={{color: stats.accentColor}}>
              {stats.classTitle.toUpperCase()} // MODULAR DRYDOCK
            </div>
            <h2 className="driftline-display text-base sm:text-xl font-black text-slate-100 leading-tight">
              TESSERA SHIP DESIGNER
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!stats.isPowerValid}
              onClick={handleSave}
              className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-cyan-400/70 hover:bg-cyan-950 text-cyan-200 font-bold text-xs flex items-center gap-1.5 disabled:opacity-40">
              <span>{savedToast ? 'SAVED ✓' : `✓ SAVE SLOT ${slotIndex + 1}`}</span>
            </button>
            {onLaunchDesign && (
              <button
                type="button"
                disabled={!stats.isPowerValid}
                onClick={() => {
                  handleSave();
                  onLaunchDesign({
                    ...draft,
                    id: `tessera_slot_${slotIndex + 1}`,
                    name: draft.name.trim() || `Tessera-0${slotIndex + 1}`,
                  });
                }}
                style={{backgroundColor: stats.isPowerValid ? stats.accentColor : undefined}}
                className="min-h-[44px] px-4 rounded-lg text-slate-950 bg-slate-700 hover:brightness-110 font-black text-xs flex items-center gap-1.5 disabled:opacity-40">
                <Play size={14} />
                <span>USE &amp; LAUNCH</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-slate-700 text-slate-200 font-bold text-xs">
              CLOSE
            </button>
          </div>
        </div>

        {/* Saved Design Slot Selector + Custom Name */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#070c12] border border-slate-800 rounded-lg p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[0, 1, 2].map((idx) => {
              const saved = savedDesigns[idx];
              const active = slotIndex === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => selectPresetSlot(idx)}
                  style={
                    active
                      ? {borderColor: stats.accentColor, color: stats.accentColor}
                      : undefined
                  }
                  className={`min-h-[38px] px-2.5 rounded border text-[11px] font-bold ${
                    active
                      ? 'bg-[#101c2a]'
                      : 'bg-[#0b131d] border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}>
                  Slot {idx + 1}: {saved ? saved.name : 'Empty'}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5 flex-1 sm:flex-initial justify-end">
            <span className="text-[10px] text-slate-400 uppercase font-bold">
              Hull Name:
            </span>
            <input
              type="text"
              maxLength={20}
              value={draft.name}
              onChange={(e) => setDraft({...draft, name: e.target.value})}
              placeholder="Tessera-01"
              className="w-40 min-h-[38px] bg-[#0b131d] border border-slate-700 focus:border-cyan-400 outline-none rounded px-2 text-xs font-bold text-cyan-200"
            />
          </div>
        </div>

        {/* Main 2-Col Designer Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Left: Live Hull Art / Schematic Toggle Preview + Power Meter + Stat Bars + Synergies */}
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            <TesseraHullShowcase
              design={draft}
              className="h-44 sm:h-48"
              allowToggle
              defaultView="hull"
            />

            {/* Power Budget Meter */}
            <div
              className={`rounded-lg border p-2.5 flex flex-col gap-1.5 ${
                stats.isPowerValid
                  ? 'bg-[#070c12] border-cyan-500/45'
                  : 'bg-red-950/60 border-red-500'
              }`}>
              <div className="flex items-center justify-between text-xs font-black">
                <span className="flex items-center gap-1 text-slate-200">
                  <Zap size={13} className="text-amber-400" />
                  REACTOR POWER BUDGET
                </span>
                <span
                  className={
                    stats.isPowerValid ? 'text-emerald-300' : 'text-red-300'
                  }>
                  {stats.powerUsed} / {stats.powerOutput} PWR
                </span>
              </div>
              <div className="h-2.5 bg-slate-900 rounded overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    stats.isPowerValid ? 'bg-cyan-400' : 'bg-red-500'
                  }`}
                  style={{width: `${powerPct}%`}}
                />
              </div>
              {!stats.isPowerValid && (
                <div className="text-[10px] text-red-200 font-bold">
                  ⚠ OVER POWER BUDGET! Equip a higher-output Core or lower-draw subsystems to Save/Launch.
                </div>
              )}
            </div>

            {/* Live Stat Bars */}
            <div className="rounded-lg bg-[#070c12] border border-slate-800 p-2.5 grid grid-cols-2 gap-2 text-[10px]">
              {[
                {label: 'Hull', val: `${stats.hull}`, pct: (stats.hull / 45) * 100, col: stats.accentColor},
                {label: 'Shields', val: `${stats.shields}`, pct: (stats.shields / 3) * 100, col: '#38bdf8'},
                {label: 'Evasion', val: `${stats.evasion}%`, pct: (stats.evasion / 40) * 100, col: '#c084fc'},
                {label: 'Fuel Cap', val: `${stats.fuelCapacity}`, pct: (stats.fuelCapacity / 26) * 100, col: '#f59e0b'},
                {label: 'Sensors', val: `Lv.${stats.startingSensors}${stats.sensorRangeBonus > 0 ? '+1' : ''}`, pct: (stats.startingSensors / 4) * 100, col: '#34d399'},
                {label: 'Firepower', val: `${stats.firepowerRating}`, pct: stats.firepowerRating, col: '#fb7185'},
                {label: 'Crew Cap', val: `${stats.crewCapacity}`, pct: (stats.crewCapacity / 6) * 100, col: '#22d3ee'},
              ].map((st) => (
                <div key={st.label} className="flex flex-col gap-0.5">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-400 uppercase">{st.label}</span>
                    <span className="text-slate-100">{st.val}</span>
                  </div>
                  <div className="h-1.5 bg-slate-900 rounded overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.max(8, Math.min(100, Math.round(st.pct)))}%`,
                        backgroundColor: st.col,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Lineage Synergy / Pure Lineage Callout */}
            <div className="rounded-lg bg-[#070c12] border border-slate-800 p-2.5 text-[11px] flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                <span>LINEAGE SYNERGY</span>
                <span className="flex gap-1.5">
                  {LINEAGE_ORDER.map((lin) => (
                    <span
                      key={lin}
                      style={{
                        color:
                          stats.lineageCounts[lin] > 0
                            ? MODULAR_LINEAGES[lin].accentColor
                            : '#475569',
                      }}>
                      {MODULAR_LINEAGES[lin].shortName.slice(0, 3)}:
                      {stats.lineageCounts[lin]}
                    </span>
                  ))}
                </span>
              </div>
              {stats.purePerkText ? (
                <div className="text-emerald-300 font-bold">
                  ★ PURE LINEAGE ({stats.classTitle}): {stats.purePerkText}
                </div>
              ) : stats.synergyText ? (
                <div className="text-cyan-200 font-bold">
                  ✦ {stats.synergyText}
                </div>
              ) : (
                <div className="text-slate-400 text-[10px]">
                  Equip 3+ parts from one lineage for a Synergy bonus, or all 5 for Pure Lineage Prime status.
                </div>
              )}
            </div>
          </div>

          {/* Right: 5 Subsystem Slot Pickers */}
          <div className="lg:col-span-7 flex flex-col gap-2">
            {CATEGORY_ORDER.map((cat) => {
              const currentLin = draft[cat];
              const currentBp = MODULAR_BLUEPRINTS[`${currentLin}_${cat}`];
              return (
                <div
                  key={cat}
                  className="rounded-lg bg-[#070c12] border border-slate-800 p-2.5 flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[10px] uppercase tracking-wider font-black text-cyan-300">
                      {CATEGORY_META[cat].label}
                    </span>
                    <span className="text-[10px] font-bold text-slate-200">
                      {currentBp.name}{' '}
                      <span className="text-amber-300">
                        ({cat === 'core'
                          ? `+${currentBp.powerOutput} PWR`
                          : `-${currentBp.powerCost} PWR`})
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {LINEAGE_ORDER.map((lin) => {
                      const bpId = `${lin}_${cat}` as BlueprintId;
                      const owned = blueprints[bpId] === 'owned';
                      const bp = MODULAR_BLUEPRINTS[bpId];
                      const lMeta = MODULAR_LINEAGES[lin];
                      const selected = currentLin === lin;

                      return (
                        <button
                          key={lin}
                          type="button"
                          disabled={!owned}
                          onClick={() => setDraft({...draft, [cat]: lin})}
                          style={
                            selected
                              ? {
                                  borderColor: lMeta.accentColor,
                                  backgroundColor: `rgba(${lMeta.accentRgb}, 0.22)`,
                                }
                              : undefined
                          }
                          className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-left flex flex-col justify-center transition-all ${
                            !owned
                              ? 'bg-slate-950/60 border-slate-800/80 text-slate-600 opacity-50 cursor-not-allowed'
                              : selected
                                ? 'border-2 text-slate-100'
                                : 'bg-[#0b131d] border-slate-700 hover:border-slate-500 text-slate-300'
                          }`}>
                          <div className="flex items-center justify-between gap-1 text-[10px] font-black">
                            <span style={{color: owned ? lMeta.accentColor : '#475569'}}>
                              {lMeta.shortName}
                            </span>
                            <span className="text-[9px] text-slate-400">
                              {!owned
                                ? 'LOCK'
                                : cat === 'core'
                                  ? `+${bp.powerOutput}P`
                                  : `-${bp.powerCost}P`}
                            </span>
                          </div>
                          <div className="text-[9px] truncate opacity-85">
                            {owned ? bp.shortName : 'Not owned'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[10px] text-slate-300 leading-snug">
                    {currentBp.summary}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. OLD NAVY SHIPYARD MULTI-STEP EVENT MODAL + IN-RUN REFIT MODAL
// ============================================================================

export function ShipyardChainModal({
  exp,
  assistOn,
  onAction,
  onClose,
}: {
  exp: ExpeditionState;
  assistOn: boolean;
  onAction: (
    action:
      | 'dock_breach'
      | 'leave_dock'
      | 'hazard_primary'
      | 'hazard_secondary'
      | 'hazard_ewar'
      | 'search_vault',
  ) => void;
  onClose: () => void;
}) {
  const chain = exp.activeShipyardChain;
  if (!chain || exp.activeEncounter) return null;
  const hazard =
    SHIPYARD_HAZARDS.find((h) => h.id === chain.hazardId) ??
    SHIPYARD_HAZARDS[0];

  const primaryCheck = calculateSkillCheck(
    exp.crew,
    exp.systems,
    hazard.primarySkill,
    hazard.difficulty,
    assistOn,
    exp.shipId,
    undefined,
    exp.modularDesign,
  );
  const secondaryCheck = calculateSkillCheck(
    exp.crew,
    exp.systems,
    hazard.secondarySkill,
    hazard.difficulty,
    assistOn,
    exp.shipId,
    undefined,
    exp.modularDesign,
  );
  const hasEwarBonus =
    hazard.specterBonus &&
    (exp.shipId === 'specter' ||
      (exp.shipId === 'tessera' &&
        (exp.modularDesign?.electronics === 'oracle' ||
          exp.modularDesign?.specialization === 'oracle')));

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-40 bg-black/82 overflow-y-auto touch-auto flex flex-col items-center p-3">
      <div className="m-auto w-full max-w-xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#0b131d] border-2 border-sky-400/80 rounded-xl p-4 sm:p-5 flex flex-col gap-3 shadow-2xl font-mono">
        <div className="flex items-center justify-between gap-2.5 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 shrink-0 rounded-lg bg-[#070c12] border border-sky-400/65 p-1 flex items-center justify-center shadow-[0_0_16px_rgba(56,189,248,0.22)]">
              <ManifestArtSvg artKey="shipyard" className="w-full h-full" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.2em] text-sky-400 font-black">
                OLD NAVY SHIPYARD // STEP {Math.min(3, chain.step)} OF 3
              </div>
              <h2 className="driftline-display text-base sm:text-lg font-black text-slate-100 truncate">
                ⬢ {chain.nodeName}
              </h2>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded bg-sky-950 border border-sky-400/60 text-sky-200 text-[10px] font-bold shrink-0">
            PROJECT TESSERA
          </span>
        </div>

        {chain.lastStepNote && (
          <div className="rounded-lg bg-cyan-950/35 border border-cyan-500/45 px-3 py-2 text-xs text-cyan-100">
            {chain.lastStepNote}
          </div>
        )}

        {chain.step === 1 && (
          <>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#070c12] border border-slate-800 rounded-lg p-3">
              A massive hexagonal Old Navy drydock drifts silently in the void, its steel gantry still framing half-built experimental cruiser hulls. Sensors pick up faint power inside the sealed Blueprint Archive Vault.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => onAction('dock_breach')}
                className="w-full min-h-[50px] px-3 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs sm:text-sm">
                STEP 1: DOCK &amp; BREACH AIRLOCK GANTRY →
              </button>
              <button
                type="button"
                onClick={() => onAction('leave_dock')}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#101c2a] border border-slate-700 text-slate-300 font-bold text-xs">
                Stand Off (Return Later)
              </button>
            </div>
          </>
        )}

        {chain.step === 2 && (
          <>
            <div className="bg-[#070c12] border border-amber-500/50 rounded-lg p-3 flex flex-col gap-1.5">
              <div className="text-[11px] font-black uppercase text-amber-300">
                SHIPYARD HAZARD: {hazard.title}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {hazard.description}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              {hasEwarBonus && (
                <button
                  type="button"
                  onClick={() => onAction('hazard_ewar')}
                  className="w-full min-h-[52px] px-3 py-2 rounded-lg border-2 border-emerald-400 bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-100 text-left flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-emerald-300">
                      [EWAR OVERRIDE] Hijack Old Navy Defense Bus
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Guaranteed bypass + 22% Archive Vault recovery boost!
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 font-black text-[10px] shrink-0">
                    100%
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onAction('hazard_primary')}
                className="w-full min-h-[52px] px-3 py-2 rounded-lg border border-cyan-500/60 bg-[#101c2a] hover:bg-cyan-950/60 text-left flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-100">
                    Overcome via {SKILL_LABELS[hazard.primarySkill]}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {primaryCheck.bonusText}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-400 text-cyan-200 font-black text-[10px] shrink-0">
                  {primaryCheck.chance}%
                </span>
              </button>

              <button
                type="button"
                onClick={() => onAction('hazard_secondary')}
                className="w-full min-h-[52px] px-3 py-2 rounded-lg border border-amber-500/50 bg-[#101c2a] hover:bg-amber-950/50 text-left flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-100">
                    Counter via {SKILL_LABELS[hazard.secondarySkill]}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {secondaryCheck.bonusText}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-400 text-amber-200 font-black text-[10px] shrink-0">
                  {secondaryCheck.chance}%
                </span>
              </button>
            </div>
          </>
        )}

        {chain.step === 3 && (
          <>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#070c12] border border-slate-800 rounded-lg p-3">
              The armored Archive Vault doors stand before your salvage team. Crystalline Old Navy blueprint spools glimmer behind the frost-rimmed containment glass.
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => onAction('search_vault')}
              className="w-full min-h-[52px] px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm">
              STEP 3: EXTRACT ARCHIVE VAULT BLUEPRINTS →
            </button>
          </>
        )}

        {chain.step === 4 && chain.outcome && (
          <div className="flex flex-col gap-3">
            <div
              className={`rounded-lg border p-3 flex flex-col gap-1.5 ${
                chain.outcome.kind === 'full'
                  ? 'bg-emerald-950/45 border-emerald-400 text-emerald-100'
                  : chain.outcome.kind === 'fragment'
                    ? 'bg-cyan-950/45 border-cyan-400 text-cyan-100'
                    : 'bg-amber-950/45 border-amber-500 text-amber-100'
              }`}>
              <div className="text-xs font-black uppercase tracking-wider">
                {chain.outcome.title}
              </div>
              {chain.outcome.blueprintName && (
                <div className="text-sm font-black text-white bg-[#070c12]/80 border border-white/15 rounded px-2.5 py-1.5">
                  ★ {chain.outcome.blueprintName}
                  {chain.outcome.blueprintLineage && (
                    <span className="text-xs text-cyan-300 ml-2">
                      ({chain.outcome.blueprintLineage} · {chain.outcome.blueprintCategory})
                    </span>
                  )}
                  {chain.outcome.completedFromFragment && (
                    <div className="text-[10px] text-emerald-300 mt-0.5">
                      2 Damaged Fragments combined into a Complete Blueprint!
                    </div>
                  )}
                </div>
              )}
              <p className="text-xs leading-relaxed">{chain.outcome.text}</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {chain.outcome.chips.map((ch, i) => (
                <span
                  key={i}
                  className="px-2 py-1 rounded bg-[#070c12] border border-cyan-500/40 text-cyan-200 text-[11px] font-bold">
                  {ch}
                </span>
              ))}
            </div>

            <button
              type="button"
              autoFocus
              onClick={onClose}
              className="w-full min-h-[48px] rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-sm">
              RETURN TO STAR CHART
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ShipyardRefitModal({
  exp,
  blueprints,
  onRefit,
  onClose,
}: {
  exp: ExpeditionState;
  blueprints: BlueprintCollection;
  onRefit: (category: ModularCategory, lineage: ModularLineage) => void;
  onClose: () => void;
}) {
  const [selectedCat, setSelectedCat] = useState<ModularCategory>('weapons');
  if (!exp.shipyardRefitOpen || exp.shipId !== 'tessera' || !exp.modularDesign) {
    return null;
  }

  const design = exp.modularDesign;
  const cost = getRefitScrapCost(selectedCat);
  const ownedForCat = getOwnedBlueprintsByCategory(blueprints, selectedCat);

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/85 overflow-y-auto touch-auto flex flex-col items-center p-3">
      <div className="m-auto w-full max-w-2xl max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#0b131d] border-2 border-sky-400 rounded-xl p-4 flex flex-col gap-3 shadow-2xl font-mono">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-lg bg-[#070c12] border border-sky-400/65 p-1 flex items-center justify-center">
              <ManifestArtSvg artKey="shipyard" className="w-full h-full" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-widest text-sky-400 font-black truncate">
                OLD NAVY DRYDOCK CRADLE // IN-RUN REFIT
              </div>
              <h2 className="driftline-display text-base sm:text-lg font-black text-slate-100 truncate">
                SWAP 1 TESSERA SUBSYSTEM
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 rounded-lg bg-[#101c2a] border border-slate-700 text-slate-200 text-xs font-bold shrink-0">
            CLOSE
          </button>
        </div>

        <TesseraHullShowcase
          design={design}
          className="h-32 sm:h-36 [@media(max-height:450px)]:hidden"
          allowToggle
          defaultView="hull"
        />

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_ORDER.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`min-h-[40px] px-3 rounded-lg border text-xs font-bold ${
                selectedCat === cat
                  ? 'bg-sky-400 text-slate-950 border-sky-200 font-black'
                  : 'bg-[#070c12] border-slate-700 text-slate-300'
              }`}>
              {CATEGORY_META[cat].shortLabel} (-{getRefitScrapCost(cat)}S)
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-300 bg-[#070c12] border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between">
          <span>
            Current {CATEGORY_META[selectedCat].label}:{' '}
            <strong className="text-cyan-300">
              {MODULAR_BLUEPRINTS[`${design[selectedCat]}_${selectedCat}`].name}
            </strong>
          </span>
          <span className="text-amber-300 font-bold">
            Your Scrap: {exp.resources.scrap}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ownedForCat.map((bp) => {
            const isEquipped = design[selectedCat] === bp.lineage;
            const candDesign = {...design, [selectedCat]: bp.lineage};
            const candStats = computeModularDesignStats(candDesign);
            const canAfford = exp.resources.scrap >= cost;
            const disabled = isEquipped || !candStats.isPowerValid || !canAfford;
            const lMeta = MODULAR_LINEAGES[bp.lineage];

            return (
              <button
                key={bp.id}
                type="button"
                disabled={disabled}
                onClick={() => onRefit(selectedCat, bp.lineage)}
                style={{borderColor: isEquipped ? lMeta.accentColor : undefined}}
                className="min-h-[68px] p-2.5 rounded-lg border bg-[#070c12] hover:bg-[#101c2a] text-left flex flex-col gap-1 disabled:opacity-45">
                <div className="flex items-center justify-between gap-1 text-xs font-black">
                  <span style={{color: lMeta.accentColor}}>{bp.name}</span>
                  <span className="text-[10px] text-amber-300">
                    {isEquipped
                      ? 'EQUIPPED'
                      : !candStats.isPowerValid
                        ? `OVER PWR (${candStats.powerUsed}/${candStats.powerOutput})`
                        : `REFIT -${cost}S`}
                  </span>
                </div>
                <p className="text-[10px] text-slate-300 leading-snug">
                  {bp.summary}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 5. HORIZON GATE DECISION MODAL + VETERAN CREW SKILL PICKER
// ============================================================================

export function HorizonGateDecisionModal({
  exp,
  onEndVoyage,
  onContinueExtended,
  onContinueEndless,
}: {
  exp: ExpeditionState;
  onEndVoyage: () => void;
  onContinueExtended: () => void;
  onContinueEndless: () => void;
}) {
  if (!exp.horizonGateModalOpen) return null;
  const isStage6 = exp.horizonGateStage === 6;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/88 overflow-y-auto touch-auto flex flex-col items-center p-3">
      <div className="m-auto w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-emerald-400 rounded-xl p-5 [@media(max-height:450px)]:p-3 flex flex-col gap-3 text-center shadow-2xl font-mono">
        <div className="text-[10px] uppercase tracking-[0.22em] text-emerald-300 font-black">
          ★ {isStage6 ? 'EXTENDED VOYAGE COMPLETE (SECTOR 6)' : 'HORIZON GATE REACHED (SECTOR 3)'} ★
        </div>
        <h2 className="driftline-display text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-cyan-200 leading-tight">
          {isStage6 ? 'BEYOND THE OUTER RIM' : 'HORIZON GATE DECISION'}
        </h2>
        <p className="text-xs text-slate-200 leading-relaxed">
          {isStage6
            ? 'You conquered all 6 sectors of the Extended Voyage! Return home in glory for your complete Logbook Recap, or push into the Endless Void indefinitely.'
            : 'The Horizon Gate stands open! Return home victorious now, or accept a Horizon Resupply (+6 Fuel, +6 Supplies, +30 Scrap, +2 Probes, +8 Hull) + Veteran Crew (+1 Skill) to press beyond the map!'}
        </p>

        <div className="flex flex-col gap-2 text-left">
          <button
            type="button"
            autoFocus
            onClick={onEndVoyage}
            className="w-full min-h-[52px] px-4 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-sm flex items-center justify-between">
            <span>1. END VOYAGE (VICTORY RECAP)</span>
            <span className="text-xs">SAFE RETURN</span>
          </button>

          {!isStage6 && (
            <button
              type="button"
              onClick={onContinueExtended}
              className="w-full min-h-[54px] px-4 py-2.5 rounded-lg border-2 border-cyan-400 bg-cyan-950/55 hover:bg-cyan-900/70 text-cyan-100 font-bold text-xs sm:text-sm flex flex-col">
              <span className="font-black text-cyan-300">
                2. EXTENDED VOYAGE (+3 SECTORS → SECTORS 4–6)
              </span>
              <span className="text-[10px] text-slate-300 font-normal">
                Resupply + Veteran Crew (+1 Skill) · Bigger maps, ancient ruins &amp; main win credit preserved!
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onContinueEndless}
            className="w-full min-h-[54px] px-4 py-2.5 rounded-lg border-2 border-amber-400 bg-amber-950/50 hover:bg-amber-900/65 text-amber-100 font-bold text-xs sm:text-sm flex flex-col">
            <span className="font-black text-amber-300">
              {isStage6 ? '2.' : '3.'} ENDLESS VOYAGE (UNLIMITED SECTORS)
            </span>
            <span className="text-[10px] text-slate-300 font-normal">
              Resupply + Veteran Skill · Milestone Sectors every 5th sector · Retire safely anytime!
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function VeteranCrewPickerModal({
  exp,
  onSelectVeteranBonus,
}: {
  exp: ExpeditionState;
  onSelectVeteranBonus: (crewId: string, skill: SkillKey) => void;
}) {
  const living = exp.crew.filter((c) => c.alive);
  const [selectedCrewId, setSelectedCrewId] = useState<string>(
    living[0]?.id ?? '',
  );
  const [selectedSkill, setSelectedSkill] = useState<SkillKey>('science');

  if (!exp.veteranCrewPickerOpen || living.length === 0) return null;
  const activeCrew = living.find((c) => c.id === selectedCrewId) ?? living[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/88 overflow-y-auto touch-auto flex flex-col items-center p-3">
      <div className="m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-amber-400 rounded-xl p-4 flex flex-col gap-3 shadow-2xl font-mono">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-amber-300 font-black">
            HORIZON GATE VETERAN PROMOTION
          </div>
          <h2 className="driftline-display text-lg font-black text-slate-100">
            GRANT +1 VETERAN SKILL
          </h2>
          <p className="text-[11px] text-slate-300 mt-1">
            Resupply complete! Choose one crew member and any skill below Lv.5 to promote before entering Sector {exp.sector + 1}.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          {living.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedCrewId(m.id)}
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-left text-xs flex items-center justify-between ${
                activeCrew.id === m.id
                  ? 'bg-cyan-950/70 border-cyan-400 text-cyan-100 font-bold'
                  : 'bg-[#070c12] border-slate-800 text-slate-300'
              }`}>
              <span>
                {m.name} ({m.species})
              </span>
              <span className="text-[10px] text-amber-300">
                LOY {m.loyalty}
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(SKILL_LABELS) as SkillKey[]).map((sk) => {
            const val = activeCrew.skills[sk];
            const maxed = val >= 5;
            return (
              <button
                key={sk}
                type="button"
                disabled={maxed}
                onClick={() => setSelectedSkill(sk)}
                className={`min-h-[42px] px-2.5 py-1.5 rounded border text-xs flex items-center justify-between disabled:opacity-35 ${
                  selectedSkill === sk && !maxed
                    ? 'bg-amber-400 text-slate-950 border-amber-200 font-black'
                    : 'bg-[#070c12] border-slate-700 text-slate-200'
                }`}>
                <span>{SKILL_LABELS[sk]}</span>
                <span>Lv.{val}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onSelectVeteranBonus(activeCrew.id, selectedSkill)}
          className="w-full min-h-[48px] rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-sm">
          PROMOTE &amp; JUMP TO SECTOR {exp.sector + 1} →
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 6. SETTINGS MODAL (AUDIO, SCANLINES, ASSIST, DEBUG BLUEPRINT UNLOCK, META I/O)
// ============================================================================

function createBaselineDebugState(): ExpeditionState {
  return {
    seed: 'DEBUG-MKT',
    sector: 1,
    resources: {
      fuel: 14,
      maxFuel: 20,
      supplies: 20,
      maxSupplies: 36,
      hull: 24,
      maxHull: 30,
      scrap: 45,
      probes: 5,
      missiles: 6,
      maxMissiles: 12,
      torpedoes: 2,
      maxTorpedoes: 10,
      voidBombs: 1,
      maxVoidBombs: 5,
      cannonAmmo: 18,
      maxCannonAmmo: 36,
      droneParts: 2,
      maxDroneParts: 8,
    },
    systems: {
      sensors: 1,
      propulsion: 1,
      shields: 1,
      lab: 1,
      quarters: 1,
    },
  } as ExpeditionState;
}

export function SettingsModal({
  sfxMuted,
  musicMuted,
  assistOn,
  scanlinesOn,
  reduceAnimations,
  reduceEffects = false,
  interfaceScale = 'standard',
  meta,
  activeExpedition = null,
  onToggleSfx,
  onToggleMusic,
  onToggleAssist,
  onToggleScanlines,
  onToggleReduceAnimations,
  onToggleReduceEffects,
  onChangeInterfaceScale,
  onToggleDefaultTargeting,
  onToggleShowHitChance,
  onOpenAssetGallery,
  onDebugUnlockAllBlueprints,
  onDebugResetBlueprints,
  onDebugUnlockAllShips,
  onImportMeta,
  onClose,
}: {
  sfxMuted: boolean;
  musicMuted: boolean;
  assistOn: boolean;
  scanlinesOn: boolean;
  reduceAnimations: boolean;
  reduceEffects?: boolean;
  interfaceScale?: InterfaceScale;
  meta: MetaProgressionState;
  activeExpedition?: ExpeditionState | null;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onToggleAssist: () => void;
  onToggleScanlines: () => void;
  onToggleReduceAnimations: () => void;
  onToggleReduceEffects?: () => void;
  onChangeInterfaceScale?: (scale: InterfaceScale) => void;
  onToggleDefaultTargeting?: () => void;
  onToggleShowHitChance?: () => void;
  onOpenAssetGallery: () => void;
  onDebugUnlockAllBlueprints: () => void;
  onDebugResetBlueprints: () => void;
  onDebugUnlockAllShips: () => void;
  onImportMeta: (meta: MetaProgressionState) => void;
  onClose: () => void;
}) {
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentNode = activeExpedition?.map?.nodes?.find(
    (n) => n.id === activeExpedition.currentNodeId,
  );
  const dockedStationNode =
    currentNode && currentNode.type === 'station' ? currentNode : null;

  const [marketDebugOpen, setMarketDebugOpen] = useState<boolean>(
    Boolean(dockedStationNode),
  );
  const [previewStationType, setPreviewStationType] =
    useState<StationTypeId>('trade_hub');
  const [useLiveDocked, setUseLiveDocked] = useState<boolean>(
    Boolean(dockedStationNode),
  );

  const evalState = activeExpedition ?? createBaselineDebugState();
  const liveMarket =
    activeExpedition && dockedStationNode
      ? getActiveStationMarket(activeExpedition)
      : null;
  const showingLive = Boolean(liveMarket && useLiveDocked);
  const inspectedMarket = showingLive
    ? liveMarket!
    : generateStationMarketState(
        evalState.seed || 'DEBUG-MKT',
        evalState.sector || 1,
        `debug_preview_${previewStationType}`,
        previewStationType,
      );
  const inspectedStDef = getStationTypeDef(inspectedMarket.stationType);
  const inspectedStatuses = getAllMarketItemStatuses(evalState, inspectedMarket);
  const negMult = inspectedMarket.negotiation.priceMultiplier;
  const negLabel =
    negMult < 1
      ? `${negMult.toFixed(2)}× (${Math.round((negMult - 1) * 100)}% Discount)`
      : negMult > 1
        ? `${negMult.toFixed(2)}× (+${Math.round((negMult - 1) * 100)}% Penalty)`
        : '1.00× (Standard)';

  const ownedBps = countOwnedBlueprints(meta.blueprints);

  const handleCopyMeta = async () => {
    const code = exportMetaCode(meta);
    try {
      await navigator.clipboard.writeText(code);
      setStatusMsg('Meta-Progression code copied to clipboard!');
      setErrorMsg(null);
    } catch {
      setImportText(code);
      setStatusMsg('Code placed in box below — copy manually.');
      setErrorMsg(null);
    }
  };

  const handleDownloadMeta = () => {
    triggerJsonDownload(
      `driftline_meta_${new Date().toISOString().slice(0, 10)}.json`,
      exportMetaJson(meta),
    );
    setStatusMsg('Downloaded Meta-Progression JSON backup!');
    setErrorMsg(null);
  };

  const handleImportMetaClick = () => {
    const res = importMetaText(importText);
    if (!res.ok || !res.meta) {
      setErrorMsg(res.error ?? 'Failed to import Meta-Progression.');
      setStatusMsg(null);
      return;
    }
    onImportMeta(res.meta);
    setStatusMsg(
      `Imported Meta-Progression (${countOwnedBlueprints(res.meta.blueprints)}/20 Blueprints, ${res.meta.runHistory.length} Archive Runs)!`,
    );
    setErrorMsg(null);
    setImportText('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importMetaText(String(reader.result ?? ''));
      if (!res.ok || !res.meta) {
        setErrorMsg(res.error ?? 'Invalid Meta JSON file.');
        setStatusMsg(null);
      } else {
        onImportMeta(res.meta);
        setStatusMsg('Imported Meta-Progression from JSON file!');
        setErrorMsg(null);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-[65] bg-black/85 overflow-y-auto touch-auto flex flex-col items-center p-3">
      <div className="m-auto w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-cyan-400/75 rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 flex flex-col gap-3 shadow-2xl font-mono">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <Settings size={18} className="text-cyan-400" />
            <h2 className="driftline-display text-lg font-black text-cyan-200">
              TERMINAL SETTINGS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs">
            CLOSE
          </button>
        </div>

        {/* Core Audio / Display / Assist Toggles */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleSfx}
            className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-cyan-500/40 text-cyan-100 font-bold text-xs flex items-center justify-center gap-1.5">
            {sfxMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            SFX: {sfxMuted ? 'Off' : 'On'}
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-cyan-500/40 text-cyan-100 font-bold text-xs flex items-center justify-center gap-1.5">
            {musicMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            Music: {musicMuted ? 'Off' : 'On'}
          </button>
          <button
            type="button"
            onClick={onToggleAssist}
            className={`min-h-[44px] px-3 rounded-lg border font-bold text-xs flex items-center justify-center gap-1.5 ${
              assistOn
                ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                : 'bg-[#101c2a] border-slate-700 text-slate-200'
            }`}>
            <Shield size={14} />
            Assist: {assistOn ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={onToggleScanlines}
            className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5">
            <Sparkles size={14} />
            Scanlines: {scanlinesOn ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={onToggleReduceAnimations}
            className={`min-h-[44px] px-3 rounded-lg border font-bold text-xs flex items-center justify-center gap-1.5 ${
              reduceAnimations
                ? 'bg-teal-950/80 border-teal-400 text-teal-200'
                : 'bg-[#101c2a] border-slate-700 text-slate-200'
            }`}>
            <Sparkles size={14} />
            Reduce Animations: {reduceAnimations ? 'On' : 'Off'}
          </button>
          {onToggleReduceEffects && (
            <button
              type="button"
              onClick={onToggleReduceEffects}
              className={`min-h-[44px] px-3 rounded-lg border font-bold text-xs flex items-center justify-center gap-1.5 ${
                reduceEffects
                  ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
                  : 'bg-[#101c2a] border-slate-700 text-slate-200'
              }`}>
              <Sparkles size={14} />
              Reduce Effects: {reduceEffects ? 'On' : 'Off'}
            </button>
          )}
          {onToggleDefaultTargeting && (
            <button
              type="button"
              onClick={onToggleDefaultTargeting}
              className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-amber-400/60 text-amber-200 font-bold text-xs flex items-center justify-center gap-1">
              Default Targeting:{' '}
              {(meta.defaultWeaponTargeting ?? 'focus') === 'focus'
                ? 'Focus'
                : 'Auto'}
            </button>
          )}
          {onToggleShowHitChance && (
            <button
              type="button"
              onClick={onToggleShowHitChance}
              className={`min-h-[44px] px-3 rounded-lg border font-bold text-xs flex items-center justify-center gap-1 ${
                (meta.showHitChance ?? true)
                  ? 'bg-cyan-950/70 border-cyan-400 text-cyan-200'
                  : 'bg-[#101c2a] border-slate-700 text-slate-300'
              }`}>
              Show Hit Chance: {(meta.showHitChance ?? true) ? 'On' : 'Off'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAssetGallery}
            className="col-span-2 min-h-[44px] px-3 rounded-lg bg-teal-950/75 hover:bg-teal-900/80 border border-teal-400/80 text-teal-200 font-black text-xs flex items-center justify-center gap-1.5">
            <Sparkles size={14} />
            Asset Audit Gallery (7 Tabs)
          </button>
        </div>

        {/* Interface Size Preset (Compact / Standard / Large) */}
        {onChangeInterfaceScale && (
          <div className="rounded-lg bg-[#070c12] border border-cyan-500/40 p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-black uppercase text-cyan-300">
              <span>INTERFACE SIZE</span>
              <span className="text-slate-400">
                {INTERFACE_SCALE_TOKENS[interfaceScale].label}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['compact', 'standard', 'large'] as InterfaceScale[]).map((sc) => {
                const active = interfaceScale === sc;
                return (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => onChangeInterfaceScale(sc)}
                    className={`min-h-[44px] px-2 rounded-lg border font-black text-xs transition-colors ${
                      active
                        ? 'bg-cyan-400 border-cyan-200 text-slate-950'
                        : 'bg-[#0b131d] border-slate-700 text-slate-200 hover:border-cyan-400'
                    }`}>
                    {INTERFACE_SCALE_TOKENS[sc].label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Debug Blueprint & Unlockable Ship Testing Controls */}
        <div className="rounded-lg bg-[#070c12] border border-amber-500/45 p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[10px] font-black uppercase text-amber-300">
            <span>SHIPYARD &amp; ROSTER TESTING</span>
            <span>
              {ownedBps}/20 BPs · {(meta.unlockedShips ?? []).length}/3 SHIPS
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onDebugUnlockAllShips}
              className="min-h-[44px] px-3 py-2 rounded-lg bg-fuchsia-400 hover:bg-fuchsia-300 text-slate-950 font-black text-xs">
              [DEBUG] Unlock All Ships
            </button>
            <button
              type="button"
              onClick={onDebugUnlockAllBlueprints}
              className="min-h-[44px] px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs">
              [DEBUG] Unlock All 20 Blueprints
            </button>
            <button
              type="button"
              onClick={onDebugResetBlueprints}
              className="sm:col-span-2 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#101c2a] border border-rose-500/50 hover:bg-rose-950/60 text-rose-200 font-bold text-xs flex items-center justify-center gap-1">
              <RotateCw size={13} />
              Reset Blueprints
            </button>
          </div>
        </div>

        {/* [DEBUG] Station Market Inspector (Uses identical getMarketItemStatus() helper) */}
        <div className="rounded-lg bg-[#070c12] border border-emerald-500/45 p-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setMarketDebugOpen((v) => !v)}
            className="w-full min-h-[38px] flex items-center justify-between gap-2 text-left">
            <span className="text-[10px] font-black uppercase text-emerald-300">
              [DEBUG] STATION MARKET INSPECTOR
            </span>
            <span className="text-[10px] font-bold text-cyan-300 shrink-0">
              {marketDebugOpen ? 'HIDE ▲' : 'INSPECT ▼'}
            </span>
          </button>

          {marketDebugOpen && (
            <div className="flex flex-col gap-2 pt-1 border-t border-slate-800">
              {dockedStationNode ? (
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] bg-[#0b131d] border border-cyan-500/40 rounded px-2 py-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-emerald-300 font-black">DOCKED:</span>
                    <span className="text-slate-100 font-bold">
                      {dockedStationNode.name}
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] font-black text-slate-950"
                      style={{
                        backgroundColor: getStationTypeDef(
                          dockedStationNode.stationType,
                        ).badgeColor,
                      }}>
                      {getStationTypeDef(dockedStationNode.stationType).shortName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUseLiveDocked((v) => !v)}
                    className="min-h-[30px] px-2 rounded border border-cyan-400/60 bg-cyan-950/60 text-cyan-200 font-bold text-[9px]">
                    {showingLive ? 'Preview Other Types' : 'Back to Live Station'}
                  </button>
                </div>
              ) : (
                <div className="text-[10px] bg-amber-950/45 border border-amber-500/50 rounded px-2.5 py-1.5 text-amber-200 font-bold">
                  Not docked at a station — select any station type below to preview &amp; verify generated stock, pricing, and buyability rules.
                </div>
              )}

              {/* Station Type Preview Selector */}
              {!showingLive && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                  {STATION_TYPE_LIST.map((stId) => {
                    const def = getStationTypeDef(stId);
                    const active = previewStationType === stId;
                    return (
                      <button
                        key={stId}
                        type="button"
                        onClick={() => {
                          setPreviewStationType(stId);
                          setUseLiveDocked(false);
                        }}
                        style={
                          active
                            ? {backgroundColor: def.badgeColor, color: '#020617'}
                            : {borderColor: `${def.badgeColor}55`}
                        }
                        className={`min-h-[38px] px-1.5 py-1 rounded border text-[9px] font-black transition-colors ${
                          active ? '' : 'bg-[#0b131d] text-slate-200 hover:bg-slate-900'
                        }`}>
                        {def.shortName}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Inspector Header Metadata */}
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-300 bg-[#0b131d] border border-slate-800 rounded px-2 py-1">
                <span>
                  <strong style={{color: inspectedStDef.badgeColor}}>
                    {showingLive
                      ? `${dockedStationNode?.name} (${inspectedStDef.name})`
                      : `Preview: ${inspectedStDef.name}`}
                  </strong>
                </span>
                <span className="text-amber-300 font-bold">
                  Mod: {negLabel}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 text-[9px] text-slate-400 px-0.5">
                <span>
                  {activeExpedition ? 'Live Ship' : 'Baseline Sample'}: Scrap{' '}
                  <strong className="text-amber-300">
                    {evalState.resources.scrap}
                  </strong>
                </span>
                <span>
                  SUP{' '}
                  <strong className="text-emerald-300">
                    {evalState.resources.supplies}/{getMaxSupplies(evalState)}
                  </strong>
                </span>
                <span>
                  FUEL{' '}
                  <strong className="text-amber-200">
                    {evalState.resources.fuel}/{evalState.resources.maxFuel}
                  </strong>
                </span>
                <span>
                  PRB{' '}
                  <strong className="text-cyan-300">
                    {evalState.resources.probes}/{getMaxProbes(evalState)}
                  </strong>
                </span>
              </div>

              {/* Scrollable Diagnostic Market Table */}
              <div className="w-full overflow-x-auto touch-auto rounded border border-slate-800 bg-[#0b131d]">
                <table className="w-full min-w-[420px] text-left text-[10px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[9px] uppercase text-slate-400 bg-[#070c12]">
                      <th className="py-1.5 px-2">Good</th>
                      <th className="py-1.5 px-1.5 text-right">Stock</th>
                      <th className="py-1.5 px-1.5 text-right">Price</th>
                      <th className="py-1.5 px-1.5 text-center">Buyable</th>
                      <th className="py-1.5 px-2">Reason / Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inspectedStatuses.map((row) => (
                      <tr
                        key={row.goodId}
                        className={`border-b border-slate-800/70 last:border-0 ${
                          row.goodId === 'supplies' ? 'bg-emerald-950/20' : ''
                        }`}>
                        <td className="py-1.5 px-2 font-bold text-slate-100 whitespace-nowrap">
                          {row.shortLabel}
                        </td>
                        <td
                          className={`py-1.5 px-1.5 text-right font-bold whitespace-nowrap ${
                            row.stock <= 0
                              ? 'text-rose-400'
                              : row.lowStock
                                ? 'text-amber-300'
                                : 'text-cyan-200'
                          }`}>
                          {row.stock}
                          {row.lowStock ? ' (LOW)' : ''}
                        </td>
                        <td className="py-1.5 px-1.5 text-right font-bold text-amber-300 whitespace-nowrap">
                          {row.unitPrice}S
                        </td>
                        <td className="py-1.5 px-1.5 text-center">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                              row.buyable
                                ? 'bg-emerald-950 border border-emerald-400/70 text-emerald-200'
                                : 'bg-rose-950 border border-rose-500/70 text-rose-200'
                            }`}>
                            {row.buyable ? 'YES' : 'NO'}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-slate-300 whitespace-nowrap">
                          {row.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Export / Import Meta-Progression */}
        <div className="rounded-lg bg-[#070c12] border border-cyan-500/35 p-3 flex flex-col gap-2">
          <div className="text-[10px] font-black uppercase text-cyan-300">
            META-PROGRESSION BACKUP (BLUEPRINTS, DESIGNS, RECORDS, ARCHIVE)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyMeta}
              className="min-h-[42px] px-2.5 rounded-lg bg-[#101c2a] border border-cyan-500/50 text-cyan-200 font-bold text-[11px] flex items-center justify-center gap-1">
              ↑ Copy Meta Code
            </button>
            <button
              type="button"
              onClick={handleDownloadMeta}
              className="min-h-[42px] px-2.5 rounded-lg bg-[#101c2a] border border-cyan-500/50 text-cyan-200 font-bold text-[11px] flex items-center justify-center gap-1">
              ↓ Download .JSON
            </button>
          </div>

          <textarea
            rows={2}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste DRFT-META2 code or Meta JSON here..."
            className="w-full bg-[#0b131d] border border-slate-700 focus:border-cyan-400 outline-none rounded p-2 text-[10px] text-slate-200"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleImportMetaClick}
              className="flex-1 min-h-[40px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs">
              IMPORT META CODE
            </button>
            <label className="min-h-[40px] px-3 rounded-lg bg-[#101c2a] border border-slate-600 text-slate-200 font-bold text-xs flex items-center justify-center cursor-pointer hover:border-cyan-400">
              <span>Upload .JSON</span>
              <input
                type="file"
                accept=".json,application/json,text/plain"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          {statusMsg && (
            <div className="text-[11px] text-emerald-300 font-bold">
              ✓ {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="text-[11px] text-rose-300 font-bold">
              ✖ {errorMsg}
            </div>
          )}
        </div>

        {/* Browser Storage Notice */}
        <div className="rounded-lg bg-amber-950/35 border border-amber-500/40 px-3 py-2 text-[10px] text-amber-200 leading-snug">
          <strong>Browser Storage Notice:</strong> Driftline saves runs &amp; Shipyard Archive locally in browser storage. Clearing browser data deletes local saves—use Export Save / Export Meta to keep a permanent backup.
        </div>
      </div>
    </div>
  );
}
