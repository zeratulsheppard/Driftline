import {CheckCircle2, Sparkles, Volume2, X} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {ShipId} from '../../game/types';
import {
  ART_REGISTRY,
  CHAPTER_ZERO_ART_META,
  CHAPTER_ZERO_ART_ORDER,
  computeArtAuditSummary,
  getRuntimeFallbackIds,
  HullDamageState,
  ShipViewAngle,
  WORLD_OBJECT_META,
  WORLD_OBJECT_ORDER,
} from '../data/artRegistry';
import {CAPTAIN_PORTRAIT_PRESETS} from '../data/chapterZero';
import {
  DRONE_ASSET_ORDER,
  DRONE_ASSET_REGISTRY,
  DroneVisualState,
} from '../data/assetRegistry';
import {ENEMY_TEMPLATE_ORDER, ENEMY_TEMPLATES} from '../data/encounters';
import {
  ALL_BLUEPRINT_IDS,
  CATEGORY_META,
  LINEAGE_ORDER,
  MODULAR_BLUEPRINTS,
  MODULAR_LINEAGES,
  ModularLineage,
  ModularShipDesign,
} from '../data/modularShip';
import {SHIP_STANCE_ORDER, ShipStanceId} from '../data/shipModes';
import {getShipBlueprint} from '../data/ships';
import {
  TARGETING_ICON_META,
  TARGETING_ICON_ORDER,
  WeaponLineStyle,
} from '../data/targeting';
import {getEffectiveDroneHull, getWeaponDef} from '../data/weapons';
import {playDroneFireSfx, playDroneLaunchSfx} from '../utils/audio';
import {
  DroneHealthBar,
  PowerCostBadge,
} from './ShipAndDroneAssets';
import {
  ChapterZeroPortraitSvg,
  ChapterZeroSceneArt,
  FallbackArtFrame,
  InterceptionBurstSvg,
  PathfinderShipArt,
  ProceduralEnemyArt,
  ProceduralShipArt,
  TargetModeBadge,
  TargetingIconSvg,
  TesseraPartArt,
  UnifiedDroneArt,
  WeaponLineStylePreviewSvg,
  WorldObjectArt,
} from './UnifiedArtLibrary';

// ============================================================================
// 7-TAB RETRO-TERMINAL ART AUDIT GALLERY SCREEN
// Tabs: Player Ships | Unlockables | Tessera Parts | Drones | Enemies |
//       Stations | Targeting Icons
// Displays live Art Audit Checklist (Total, Done, Fallback, Missing Art: 0)
// and Small (32px) / Medium (64px) / Large (128px) previews!
// ============================================================================

type GalleryTab =
  | 'player_ships'
  | 'unlockables'
  | 'tessera_parts'
  | 'drones'
  | 'enemies'
  | 'stations'
  | 'targeting_icons'
  | 'chapter_zero';

const GALLERY_TABS: Array<{id: GalleryTab; label: string}> = [
  {id: 'player_ships', label: 'Player Ships'},
  {id: 'unlockables', label: 'Unlockables'},
  {id: 'tessera_parts', label: 'Tessera Parts'},
  {id: 'drones', label: 'Drones'},
  {id: 'enemies', label: 'Enemies'},
  {id: 'stations', label: 'Stations'},
  {id: 'targeting_icons', label: 'Targeting Icons'},
  {id: 'chapter_zero', label: 'Chapter 0'},
];

const STARTER_SHIP_IDS: ShipId[] = [
  'vanguard',
  'lancer',
  'bulwark',
  'wraith',
  'specter',
];
const UNLOCKABLE_GALLERY_IDS: ShipId[] = [
  'nightshade',
  'shardwing',
  'halcyon',
  'tessera',
];

function SizeTriplePreview({
  renderAt,
}: {
  renderAt: (px: number) => React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-around gap-2 bg-[#050a10] border border-slate-800/90 rounded-lg p-2">
      {[
        {px: 32, lbl: '32px (S)'},
        {px: 64, lbl: '64px (M)'},
        {px: 128, lbl: '128px (L)'},
      ].map(({px, lbl}) => (
        <div key={px} className="flex flex-col items-center gap-1">
          <div
            style={{width: `${px}px`, height: `${Math.round(px * 0.62)}px`}}
            className="flex items-center justify-center overflow-hidden">
            {renderAt(px)}
          </div>
          <span className="text-[8px] text-slate-400 font-bold">{lbl}</span>
        </div>
      ))}
    </div>
  );
}

function SquareSizeTriplePreview({
  renderAt,
}: {
  renderAt: (px: number) => React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-around gap-2 bg-[#050a10] border border-slate-800/90 rounded-lg p-2">
      {[
        {px: 32, lbl: '32px'},
        {px: 64, lbl: '64px'},
        {px: 128, lbl: '128px'},
      ].map(({px, lbl}) => (
        <div key={px} className="flex flex-col items-center gap-1">
          <div
            style={{width: `${px}px`, height: `${px}px`}}
            className="flex items-center justify-center overflow-hidden">
            {renderAt(px)}
          </div>
          <span className="text-[8px] text-slate-400 font-bold">{lbl}</span>
        </div>
      ))}
    </div>
  );
}

export function AssetGalleryModal({
  reducedMotion,
  reduceEffects = false,
  onClose,
}: {
  reducedMotion: boolean;
  reduceEffects?: boolean;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<GalleryTab>('player_ships');

  // Interactive Ship toggles
  const [shipRenderStyle, setShipRenderStyle] = useState<'hull' | 'vector'>(
    'hull',
  );
  const [shipView, setShipView] = useState<ShipViewAngle>('top');
  const [shipDamage, setShipDamage] = useState<HullDamageState>('intact');
  const [shipJumping, setShipJumping] = useState(false);
  const [shipCloaked, setShipCloaked] = useState(false);
  const [showZones, setShowZones] = useState(true);
  const [shardStance, setShardStance] = useState<ShipStanceId>('bastion');
  const [halcyonLaunched, setHalcyonLaunched] = useState(true);
  const [tesseraPureLineage, setTesseraPureLineage] =
    useState<ModularLineage | 'mixed'>('oracle');

  // Interactive Drone toggles
  const [droneTier, setDroneTier] = useState<1 | 2 | 3>(1);
  const [droneState, setDroneState] = useState<DroneVisualState>('active');
  const [droneHostile, setDroneHostile] = useState(false);
  const [lastSfxLabel, setLastSfxLabel] = useState<string | null>(null);

  // Interactive Enemy toggles
  const [enemyDamage, setEnemyDamage] = useState<HullDamageState>('intact');
  const [enemyLeader, setEnemyLeader] = useState(true);
  const [enemyZones, setEnemyZones] = useState(true);

  const audit = useMemo(() => computeArtAuditSummary(), []);
  const runtimeFallbacks = getRuntimeFallbackIds();

  const previewTesseraDesign: ModularShipDesign =
    tesseraPureLineage === 'mixed'
      ? {
          id: 'gal_mix',
          name: 'Tessera-Mix',
          core: 'oracle',
          engines: 'tempest',
          electronics: 'oracle',
          weapons: 'havoc',
          specialization: 'aegis',
        }
      : {
          id: `gal_${tesseraPureLineage}`,
          name: `Tessera ${tesseraPureLineage.toUpperCase()} Prime`,
          core: tesseraPureLineage,
          engines: tesseraPureLineage,
          electronics: tesseraPureLineage,
          weapons: tesseraPureLineage,
          specialization: tesseraPureLineage,
        };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Driftline Art Audit Gallery"
      data-playground-modal="true"
      className="fixed inset-0 z-[70] bg-black/90 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div className="m-auto w-full max-w-6xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-cyan-400/80 rounded-xl p-3 sm:p-5 [@media(max-height:450px)]:p-2.5 flex flex-col gap-3 shadow-2xl font-mono">
        {/* Top Bar + Live Art Audit Checklist */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[0.22em] text-cyan-400 font-black">
              UNIFIED PROCEDURAL VECTOR LIBRARY // 7-TAB ART AUDIT
            </div>
            <h2 className="driftline-display text-lg sm:text-2xl font-black text-slate-100 leading-tight">
              ASSET AUDIT GALLERY
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-1 rounded bg-[#070c12] border border-slate-700 text-slate-200 text-[10px] font-bold">
              Total: <strong className="text-cyan-300">{audit.total}</strong>
            </span>
            <span className="px-2 py-1 rounded bg-emerald-950/80 border border-emerald-400/70 text-emerald-200 text-[10px] font-black flex items-center gap-1">
              <CheckCircle2 size={12} />
              Done: {audit.done}
            </span>
            <span className="px-2 py-1 rounded bg-[#070c12] border border-slate-700 text-amber-300 text-[10px] font-bold">
              Fallback: {audit.fallback}
            </span>
            <span
              className={`px-2.5 py-1 rounded border text-[10px] font-black ${
                audit.missing === 0
                  ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                  : 'bg-red-500 text-white border-red-300'
              }`}>
              Missing Art: {audit.missing}
            </span>
            {lastSfxLabel && (
              <span className="px-2 py-1 rounded bg-teal-950/80 border border-teal-400/60 text-teal-200 text-[10px] font-bold">
                ♪ {lastSfxLabel}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center gap-1">
              <X size={15} /> CLOSE
            </button>
          </div>
        </div>

        {/* 7-Tab Navigation Strip (Horizontally scrollable on narrow mobile) */}
        <div className="w-full overflow-x-auto touch-auto pb-1">
          <div className="flex items-center gap-1.5 min-w-max">
            {GALLERY_TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`min-h-[44px] px-3 rounded-lg border text-xs font-black transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                      : 'bg-[#070c12] border-slate-700 text-slate-200 hover:border-cyan-400'
                  }`}>
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Shared Ship Preview Control Strip (Tabs 1 & 2) */}
        {(activeTab === 'player_ships' || activeTab === 'unlockables') && (
          <div className="flex flex-wrap items-center gap-1.5 bg-[#070c12] border border-slate-800 rounded-lg p-2 text-[10px]">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-slate-400 font-bold">ART:</span>
              {(['hull', 'vector'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setShipRenderStyle(mode)}
                  className={`min-h-[34px] px-2 rounded border font-bold uppercase ${
                    shipRenderStyle === mode
                      ? 'bg-teal-400 text-slate-950 border-teal-200 font-black'
                      : 'bg-[#0b131d] border-slate-700 text-slate-200'
                  }`}>
                  {mode === 'hull' ? 'HULL ART' : 'VECTOR'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-slate-400 font-bold">VIEW:</span>
              {(['top', 'side', 'card', 'locked', 'map'] as ShipViewAngle[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setShipView(v)}
                  className={`min-h-[34px] px-2 rounded border font-bold uppercase ${
                    shipView === v
                      ? 'bg-cyan-400 text-slate-950 border-cyan-200 font-black'
                      : 'bg-[#0b131d] border-slate-700 text-slate-200'
                  }`}>
                  {v}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-slate-400 font-bold">DMG:</span>
              {(['intact', 'damaged', 'critical'] as HullDamageState[]).map((ds) => (
                <button
                  key={ds}
                  type="button"
                  onClick={() => setShipDamage(ds)}
                  className={`min-h-[34px] px-2 rounded border font-bold uppercase ${
                    shipDamage === ds
                      ? ds === 'critical'
                        ? 'bg-red-500 text-white border-red-300 font-black'
                        : ds === 'damaged'
                          ? 'bg-amber-400 text-slate-950 border-amber-200 font-black'
                          : 'bg-emerald-400 text-slate-950 border-emerald-200 font-black'
                      : 'bg-[#0b131d] border-slate-700 text-slate-200'
                  }`}>
                  {ds}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShipJumping((v) => !v)}
              className={`min-h-[34px] px-2 rounded border font-black ${
                shipJumping
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : 'bg-[#0b131d] border-slate-700 text-slate-300'
              }`}>
              WARP: {shipJumping ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setShipCloaked((v) => !v)}
              className={`min-h-[34px] px-2 rounded border font-black ${
                shipCloaked
                  ? 'bg-violet-400 text-slate-950 border-violet-200'
                  : 'bg-[#0b131d] border-slate-700 text-slate-300'
              }`}>
              CLOAK: {shipCloaked ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setShowZones((v) => !v)}
              className={`min-h-[34px] px-2 rounded border font-black ${
                showZones
                  ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                  : 'bg-[#0b131d] border-slate-700 text-slate-300'
              }`}>
              7 ZONES: {showZones ? 'ON' : 'OFF'}
            </button>
          </div>
        )}

        {/* TAB 1: PLAYER SHIPS (5 STARTERS) */}
        {activeTab === 'player_ships' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {STARTER_SHIP_IDS.map((sId) => {
              const bp = getShipBlueprint(sId);
              const entry = ART_REGISTRY[`ship_${sId}`];
              return (
                <div
                  key={sId}
                  className="bg-[#070c12] border rounded-xl p-3 flex flex-col gap-2"
                  style={{borderColor: `${bp.accentColor}66`}}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-black" style={{color: bp.accentColor}}>
                        {bp.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {bp.className} · {bp.role}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[9px] font-black">
                      {entry?.status.toUpperCase() ?? 'DONE'}
                    </span>
                  </div>
                  <SizeTriplePreview
                    renderAt={() => (
                      <ProceduralShipArt
                        shipId={sId}
                        view={shipView}
                        damageState={shipDamage}
                        jumping={shipJumping}
                        cloaked={shipCloaked && sId === 'wraith'}
                        showSystemZones={showZones}
                        useRasterArt={shipRenderStyle === 'hull'}
                        reducedMotion={reducedMotion}
                        reduceEffects={reduceEffects}
                        className="w-full h-full"
                      />
                    )}
                  />
                  <div className="text-[10px] text-slate-300">
                    {entry?.hullConfig?.silhouetteNote}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: UNLOCKABLES (NIGHTSHADE, SHARDWING, HALCYON, TESSERA) */}
        {activeTab === 'unlockables' && (
          <div className="flex flex-col gap-3">
            {/* Special Unlockable Variant Toggles */}
            <div className="flex flex-wrap items-center gap-2 bg-[#070c12] border border-slate-800 rounded-lg p-2 text-[10px]">
              <div className="flex items-center gap-1">
                <span className="text-sky-300 font-bold">SHARDWING STANCE:</span>
                {SHIP_STANCE_ORDER.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setShardStance(st)}
                    className={`min-h-[34px] px-2 rounded border font-black uppercase ${
                      shardStance === st
                        ? 'bg-sky-400 text-slate-950 border-sky-200'
                        : 'bg-[#0b131d] border-slate-700 text-slate-200'
                    }`}>
                    {st}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setHalcyonLaunched((v) => !v)}
                className={`min-h-[34px] px-2.5 rounded border font-black ${
                  halcyonLaunched
                    ? 'bg-teal-400 text-slate-950 border-teal-200'
                    : 'bg-[#0b131d] border-slate-700 text-slate-200'
                }`}>
                HALCYON BAYS: {halcyonLaunched ? 'LAUNCHED' : 'CLOSED'}
              </button>
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-violet-300 font-bold">TESSERA:</span>
                {(['mixed', ...LINEAGE_ORDER] as Array<'mixed' | ModularLineage>).map((lin) => (
                  <button
                    key={lin}
                    type="button"
                    onClick={() => setTesseraPureLineage(lin)}
                    className={`min-h-[34px] px-2 rounded border font-black uppercase ${
                      tesseraPureLineage === lin
                        ? 'bg-violet-400 text-slate-950 border-violet-200'
                        : 'bg-[#0b131d] border-slate-700 text-slate-200'
                    }`}>
                    {lin === 'mixed' ? 'Mixed' : `Pure ${lin}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {UNLOCKABLE_GALLERY_IDS.map((sId) => {
                const bp = getShipBlueprint(
                  sId,
                  sId === 'tessera' ? previewTesseraDesign : undefined,
                );
                const entry = ART_REGISTRY[`ship_${sId}`];
                return (
                  <div
                    key={sId}
                    className="bg-[#070c12] border rounded-xl p-3 flex flex-col gap-2"
                    style={{borderColor: `${bp.accentColor}66`}}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black" style={{color: bp.accentColor}}>
                          {bp.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {bp.className} · {bp.role}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[9px] font-black">
                        DONE
                      </span>
                    </div>
                    <SizeTriplePreview
                      renderAt={() => (
                        <ProceduralShipArt
                          shipId={sId}
                          view={shipView}
                          damageState={shipDamage}
                          jumping={shipJumping}
                          cloaked={
                            shipCloaked &&
                            (sId === 'nightshade' || sId === 'tessera')
                          }
                          stance={shardStance}
                          dronesLaunched={halcyonLaunched}
                          modularDesign={
                            sId === 'tessera' ? previewTesseraDesign : undefined
                          }
                          showSystemZones={showZones}
                          useRasterArt={shipRenderStyle === 'hull'}
                          reducedMotion={reducedMotion}
                          reduceEffects={reduceEffects}
                          className="w-full h-full"
                        />
                      )}
                    />
                    <div className="text-[10px] text-slate-300">
                      {entry?.hullConfig?.silhouetteNote}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: ALL 20 TESSERA MODULAR PARTS */}
        {activeTab === 'tessera_parts' && (
          <div className="flex flex-col gap-3">
            <div className="bg-[#070c12] border border-violet-500/45 rounded-xl p-3 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-violet-300">
                  LIVE ASSEMBLED TESSERA CRUISER ({tesseraPureLineage === 'mixed' ? 'MIXED BUILD' : `PURE ${tesseraPureLineage.toUpperCase()} FLOURISH`})
                </span>
                <div className="flex flex-wrap gap-1">
                  {(['mixed', ...LINEAGE_ORDER] as Array<'mixed' | ModularLineage>).map((lin) => (
                    <button
                      key={lin}
                      type="button"
                      onClick={() => setTesseraPureLineage(lin)}
                      className={`min-h-[34px] px-2.5 rounded border text-[10px] font-black uppercase ${
                        tesseraPureLineage === lin
                          ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                          : 'bg-[#0b131d] border-slate-700 text-slate-200'
                      }`}>
                      {lin === 'mixed' ? 'Mixed' : `Pure ${lin}`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-36 w-full">
                <ProceduralShipArt
                  shipId="tessera"
                  view="card"
                  modularDesign={previewTesseraDesign}
                  reducedMotion={reducedMotion}
                  reduceEffects={reduceEffects}
                  className="w-full h-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {ALL_BLUEPRINT_IDS.map((bpId) => {
                const bp = MODULAR_BLUEPRINTS[bpId];
                const lin = MODULAR_LINEAGES[bp.lineage];
                return (
                  <div
                    key={bpId}
                    className="bg-[#070c12] border rounded-lg p-2.5 flex flex-col gap-2"
                    style={{borderColor: `${lin.accentColor}66`}}>
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="text-[11px] font-black truncate"
                        style={{color: lin.accentColor}}>
                        {bp.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[8px] font-black shrink-0">
                        DONE
                      </span>
                    </div>
                    <SquareSizeTriplePreview
                      renderAt={() => (
                        <TesseraPartArt blueprintId={bpId} className="w-full h-full" />
                      )}
                    />
                    <div className="text-[9px] text-slate-400">
                      {lin.name} · {CATEGORY_META[bp.category].label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: ALL 12 DRONES (FRIENDLY + HOSTILE VARIANTS) & DRONE PARTS */}
        {activeTab === 'drones' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 bg-[#070c12] border border-slate-800 rounded-lg p-2 text-[10px]">
              <button
                type="button"
                onClick={() => setDroneHostile((v) => !v)}
                className={`min-h-[38px] px-3 rounded border font-black ${
                  droneHostile
                    ? 'bg-red-500 text-white border-red-300'
                    : 'bg-teal-400 text-slate-950 border-teal-200'
                }`}>
                FACTION: {droneHostile ? 'HOSTILE ENEMY VARIANT' : 'FRIENDLY PLAYER VARIANT'}
              </button>
              <div className="flex items-center gap-1">
                <span className="text-slate-400 font-bold">TIER:</span>
                {([1, 2, 3] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDroneTier(t)}
                    className={`min-h-[36px] px-2 rounded border font-black ${
                      droneTier === t
                        ? 'bg-amber-400 text-slate-950 border-amber-200'
                        : 'bg-[#0b131d] border-slate-700 text-slate-200'
                    }`}>
                    Mk {t === 3 ? 'III' : t === 2 ? 'II' : 'I'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-slate-400 font-bold">STATE:</span>
                {(['docked', 'launching', 'active', 'damaged', 'destroyed'] as DroneVisualState[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setDroneState(st)}
                    className={`min-h-[36px] px-2 rounded border font-bold uppercase ${
                      droneState === st
                        ? 'bg-cyan-400 text-slate-950 border-cyan-200 font-black'
                        : 'bg-[#0b131d] border-slate-700 text-slate-200'
                    }`}>
                    {st}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  playDroneLaunchSfx('scout_drone');
                  setLastSfxLabel('Bay Launch Sweep');
                }}
                className="min-h-[36px] px-2.5 rounded border border-amber-400/70 bg-amber-950/60 text-amber-200 font-bold flex items-center gap-1 ml-auto">
                <Volume2 size={13} /> LAUNCH SFX
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {DRONE_ASSET_ORDER.map((id) => {
                const meta = DRONE_ASSET_REGISTRY[id];
                const def = getWeaponDef(id);
                const maxHull = getEffectiveDroneHull(
                  {instanceId: id, weaponId: id, tier: droneTier, mod: null},
                  false,
                );
                const previewHull =
                  droneState === 'destroyed'
                    ? 0
                    : droneState === 'damaged'
                      ? Math.max(1, Math.round(maxHull * 0.42))
                      : maxHull;
                return (
                  <div
                    key={id}
                    className="bg-[#070c12] border rounded-lg p-2.5 flex flex-col gap-2"
                    style={{
                      borderColor: droneHostile ? '#ef444488' : `${meta.accentColor}66`,
                    }}>
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="text-xs font-black truncate"
                        style={{color: droneHostile ? '#f87171' : meta.accentColor}}>
                        {droneHostile ? `Hostile ${meta.shortName}` : meta.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <PowerCostBadge powerCost={def.powerCost} compact />
                        <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[8px] font-black">
                          DONE
                        </span>
                      </div>
                    </div>
                    <SquareSizeTriplePreview
                      renderAt={() => (
                        <UnifiedDroneArt
                          droneId={id}
                          hostile={droneHostile}
                          tier={droneTier}
                          state={droneState}
                          reducedMotion={reducedMotion}
                          className="w-full h-full"
                        />
                      )}
                    />
                    <DroneHealthBar hull={previewHull} maxHull={maxHull} compact />
                    <div className="flex items-center justify-between gap-2 text-[9px]">
                      <span className="text-slate-400 truncate">{meta.roleLabel}</span>
                      <button
                        type="button"
                        onClick={() => {
                          playDroneFireSfx(id);
                          setLastSfxLabel(`${meta.shortName}: ${meta.sfxLabel}`);
                        }}
                        className="min-h-[34px] px-2 rounded border border-teal-400/70 bg-teal-950/60 text-teal-200 font-black flex items-center gap-1 shrink-0">
                        <Volume2 size={12} /> SFX
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Drone Parts Resource Card */}
              <div className="bg-[#070c12] border border-amber-500/60 rounded-lg p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-black text-amber-300">
                    Drone Parts Assembly
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[8px] font-black">
                    DONE
                  </span>
                </div>
                <SquareSizeTriplePreview
                  renderAt={() => (
                    <UnifiedDroneArt droneId="drone_parts" className="w-full h-full" />
                  )}
                />
                <div className="text-[10px] text-slate-300">
                  Crisp vector ordnance icon for Drone Bays, Station Market &amp; Loot Cards.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: ALL 11 ENEMY SHIPS */}
        {activeTab === 'enemies' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 bg-[#070c12] border border-slate-800 rounded-lg p-2 text-[10px]">
              <div className="flex items-center gap-1">
                <span className="text-slate-400 font-bold">STATE:</span>
                {(['intact', 'damaged', 'critical'] as HullDamageState[]).map((ds) => (
                  <button
                    key={ds}
                    type="button"
                    onClick={() => setEnemyDamage(ds)}
                    className={`min-h-[36px] px-2.5 rounded border font-black uppercase ${
                      enemyDamage === ds
                        ? 'bg-red-500 text-white border-red-300'
                        : 'bg-[#0b131d] border-slate-700 text-slate-200'
                    }`}>
                    {ds}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setEnemyLeader((v) => !v)}
                className={`min-h-[36px] px-2.5 rounded border font-black ${
                  enemyLeader
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-[#0b131d] border-slate-700 text-slate-200'
                }`}>
                CLASS: {enemyLeader ? 'LEADER (CROWNED)' : 'ESCORT (COMPACT)'}
              </button>
              <button
                type="button"
                onClick={() => setEnemyZones((v) => !v)}
                className={`min-h-[36px] px-2.5 rounded border font-black ${
                  enemyZones
                    ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                    : 'bg-[#0b131d] border-slate-700 text-slate-200'
                }`}>
                7 SYSTEM ZONES: {enemyZones ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ENEMY_TEMPLATE_ORDER.map((tplId) => {
                const tpl = ENEMY_TEMPLATES[tplId];
                return (
                  <div
                    key={tplId}
                    className="bg-[#070c12] border rounded-xl p-3 flex flex-col gap-2"
                    style={{borderColor: `${tpl.accentColor}77`}}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black" style={{color: tpl.accentColor}}>
                          {tpl.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {tpl.factionLabel} · {tpl.enemyTypeTag} · Priority:{' '}
                          {tpl.priorityPlayerSystems.join(' > ').toUpperCase()}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[9px] font-black shrink-0">
                        DONE
                      </span>
                    </div>
                    <SizeTriplePreview
                      renderAt={() => (
                        <ProceduralEnemyArt
                          templateId={tplId}
                          damageState={enemyDamage}
                          isLeader={enemyLeader}
                          showSystemZones={enemyZones}
                          reducedMotion={reducedMotion}
                          reduceEffects={reduceEffects}
                          className="w-full h-full"
                        />
                      )}
                    />
                    <div className="text-[10px] text-slate-300">{tpl.silhouetteNote}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 6: STATIONS & WORLD OBJECTS */}
        {activeTab === 'stations' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {WORLD_OBJECT_ORDER.map((objId) => {
              const meta = WORLD_OBJECT_META[objId];
              return (
                <div
                  key={objId}
                  className="bg-[#070c12] border rounded-xl p-2.5 flex flex-col gap-2"
                  style={{borderColor: `${meta.accentColor}66`}}>
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="text-xs font-black truncate"
                      style={{color: meta.accentColor}}>
                      {meta.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[8px] font-black shrink-0">
                      DONE
                    </span>
                  </div>
                  <SquareSizeTriplePreview
                    renderAt={() => (
                      <WorldObjectArt
                        objectId={objId}
                        reducedMotion={reducedMotion}
                        className="w-full h-full"
                      />
                    )}
                  />
                  <div className="text-[10px] text-slate-300 leading-snug">
                    {meta.subtitle}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 7: TARGETING ICONS, 5 LINE STYLES, BADGES & INTERCEPTION FX */}
        {activeTab === 'targeting_icons' && (
          <div className="flex flex-col gap-3">
            {/* 5 Color-Coded Weapon-to-Target Line Styles */}
            <div className="bg-[#070c12] border border-cyan-500/45 rounded-xl p-3 flex flex-col gap-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Sparkles size={13} />
                <span>5 COLOR-CODED WEAPON-TO-TARGET LINE STYLES</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {(
                  [
                    {id: 'direct', label: 'Direct (Laser/Rail)', color: '#38bdf8'},
                    {id: 'missile', label: 'Missile / Torpedo', color: '#fb923c'},
                    {id: 'beam', label: 'Sweeping Beam Arc', color: '#67e8f9'},
                    {id: 'ion', label: 'Ion / EWAR Pulse', color: '#22d3ee'},
                    {id: 'area', label: 'AoE Burst Ring', color: '#e879f9'},
                  ] as Array<{id: WeaponLineStyle; label: string; color: string}>
                ).map((ln) => (
                  <div
                    key={ln.id}
                    className="bg-[#0b131d] border border-slate-800 rounded-lg p-2 flex flex-col gap-1">
                    <span className="text-[10px] font-black" style={{color: ln.color}}>
                      {ln.label}
                    </span>
                    <WeaponLineStylePreviewSvg
                      styleKind={ln.id}
                      color={ln.color}
                      reducedMotion={reducedMotion}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Target Badges & Interception FX */}
            <div className="bg-[#070c12] border border-amber-500/45 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-black uppercase text-amber-300">
                  TARGET MODE &amp; RETICLE BADGES
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <TargetModeBadge mode="crosshair" />
                  <TargetModeBadge mode="locked" />
                  <TargetModeBadge mode="auto" />
                  <TargetModeBadge mode="focus" />
                  <TargetModeBadge mode="manual" />
                  <TargetModeBadge mode="manual" retargeting />
                </div>
              </div>
              <div className="flex items-center gap-2 bg-[#0b131d] border border-cyan-500/40 rounded-lg px-3 py-1.5">
                <InterceptionBurstSvg reducedMotion={reducedMotion} className="w-10 h-10" />
                <div className="text-[10px]">
                  <div className="font-black text-amber-300">INTERCEPTION FX</div>
                  <div className="text-slate-400">PD / Flak / Defense Drone shatter flash</div>
                </div>
              </div>
            </div>

            {/* All 13 Targeting Icons at 32px / 64px / 128px */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {TARGETING_ICON_ORDER.map((iconId) => {
                const meta = TARGETING_ICON_META[iconId];
                return (
                  <div
                    key={iconId}
                    className="bg-[#070c12] border rounded-xl p-2.5 flex flex-col gap-2"
                    style={{borderColor: `${meta.color}66`}}>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black" style={{color: meta.color}}>
                        {meta.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[8px] font-black">
                        DONE
                      </span>
                    </div>
                    <SquareSizeTriplePreview
                      renderAt={() => (
                        <TargetingIconSvg iconId={iconId} className="w-full h-full" />
                      )}
                    />
                    <div className="text-[10px] text-slate-300">{meta.description}</div>
                  </div>
                );
              })}
            </div>

            {runtimeFallbacks.length > 0 && (
              <div className="bg-amber-950/40 border border-amber-400 rounded-xl p-3 flex flex-col gap-2">
                <div className="text-xs font-black text-amber-300">
                  RUNTIME FALLBACKS DETECTED ({runtimeFallbacks.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {runtimeFallbacks.map((fid) => (
                    <FallbackArtFrame key={fid} assetId={fid} className="w-16 h-16" />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 8: CHAPTER 0 PORTRAITS, O.S.V. PATHFINDER & STORY ART */}
        {activeTab === 'chapter_zero' && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {CHAPTER_ZERO_ART_ORDER.map((chId) => {
                const meta = CHAPTER_ZERO_ART_META[chId];
                return (
                  <div
                    key={chId}
                    className="bg-[#070c12] border rounded-xl p-2.5 flex flex-col gap-2"
                    style={{borderColor: `${meta.accentColor}66`}}>
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="text-xs font-black truncate"
                        style={{color: meta.accentColor}}>
                        {meta.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[8px] font-black shrink-0">
                        DONE
                      </span>
                    </div>

                    {chId === 'ch0_portrait_maren' && (
                      <SquareSizeTriplePreview
                        renderAt={() => (
                          <ChapterZeroPortraitSvg
                            speaker="maren"
                            reducedMotion={reducedMotion}
                            className="w-full h-full"
                          />
                        )}
                      />
                    )}
                    {chId === 'ch0_portrait_astra7' && (
                      <SquareSizeTriplePreview
                        renderAt={() => (
                          <ChapterZeroPortraitSvg
                            speaker="astra7"
                            reducedMotion={reducedMotion}
                            className="w-full h-full"
                          />
                        )}
                      />
                    )}
                    {chId === 'ch0_portrait_captain_presets' && (
                      <div className="grid grid-cols-6 gap-1 bg-[#050a10] border border-slate-800 rounded-lg p-2">
                        {CAPTAIN_PORTRAIT_PRESETS.map((p) => (
                          <ChapterZeroPortraitSvg
                            key={p.id}
                            speaker="captain"
                            captainPresetId={p.id}
                            reducedMotion={reducedMotion}
                            className="w-full aspect-square"
                          />
                        ))}
                      </div>
                    )}
                    {(chId === 'ch0_crew_pilot' ||
                      chId === 'ch0_crew_mechanic' ||
                      chId === 'ch0_crew_science' ||
                      chId === 'ch0_crew_secmed') && (
                      <SquareSizeTriplePreview
                        renderAt={() => (
                          <ChapterZeroPortraitSvg
                            speaker={
                              chId === 'ch0_crew_pilot'
                                ? 'crew_pilot'
                                : chId === 'ch0_crew_mechanic'
                                  ? 'crew_mechanic'
                                  : chId === 'ch0_crew_science'
                                    ? 'crew_science'
                                    : 'crew_secmed'
                            }
                            reducedMotion={reducedMotion}
                            className="w-full h-full"
                          />
                        )}
                      />
                    )}
                    {chId === 'ch0_ship_pathfinder' && (
                      <div className="grid grid-cols-2 gap-1.5 bg-[#050a10] border border-slate-800 rounded-lg p-2">
                        <PathfinderShipArt
                          view="top"
                          damageState="intact"
                          reducedMotion={reducedMotion}
                          className="w-full h-24"
                        />
                        <PathfinderShipArt
                          view="side"
                          damageState="damaged"
                          reducedMotion={reducedMotion}
                          className="w-full h-24"
                        />
                      </div>
                    )}
                    {chId === 'ch0_orrery_drydock' && (
                      <div className="bg-[#050a10] border border-slate-800 rounded-lg p-1.5 h-28">
                        <ChapterZeroSceneArt
                          kind="orrery_drydock"
                          reducedMotion={reducedMotion}
                        />
                      </div>
                    )}
                    {chId === 'ch0_pirate_ambush' && (
                      <div className="bg-[#050a10] border border-slate-800 rounded-lg p-1.5 h-28">
                        <ChapterZeroSceneArt
                          kind="pirate_ambush"
                          reducedMotion={reducedMotion}
                        />
                      </div>
                    )}
                    {chId === 'ch0_old_navy_relic' && (
                      <div className="bg-[#050a10] border border-slate-800 rounded-lg p-1.5 h-28">
                        <ChapterZeroSceneArt
                          kind="old_navy_relic"
                          reducedMotion={reducedMotion}
                        />
                      </div>
                    )}
                    {chId === 'ch0_wormhole_collapse' && (
                      <div className="bg-[#050a10] border border-slate-800 rounded-lg p-1.5 h-28">
                        <ChapterZeroSceneArt
                          kind="wormhole_collapse"
                          reducedMotion={reducedMotion}
                        />
                      </div>
                    )}
                    <div className="text-[10px] text-slate-300 leading-snug">
                      {meta.subtitle}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
