import {ArrowLeft, Gauge, Play, Settings, Shield, Sparkles, Zap} from 'lucide-react';
import {
  DIFFICULTY_PROFILES,
  VOYAGE_DIFFICULTY_ORDER,
  type VoyageDifficulty,
} from '../src/data/difficulty';
import React, {useState} from 'react';
import {
  computeModularDesignStats,
  ModularShipDesign,
} from '../src/data/modularShip';
import {
  CHAPTER_ZERO_HANDOFF_REWARDS,
  DEFAULT_CAPTAIN_NAME,
  getCaptainBackgroundDef,
  MAX_CAPTAIN_NAME_LEN,
  MAX_SHIP_NAME_LEN,
  type CaptainProfile,
} from '../src/data/chapterZero';
import {
  DroneArt,
  HalcyonShipArt,
} from '../src/components/ShipAndDroneAssets';
import {ChapterZeroPortraitSvg} from '../src/components/UnifiedArtLibrary';
import {
  HALCYON_RELIC_HACKS_TARGET,
  isAchievementShipUnlocked,
  MetaProgressionState,
  NIGHTSHADE_CLOAK_ESCAPE_TARGET,
  SHARDWING_COMBAT_WINS_TARGET,
} from '../src/data/recapData';
import {getShipBaseReactorOutput} from '../src/data/reactors';
import {SHIP_STANCE_ORDER, SHIP_STANCES} from '../src/data/shipModes';
import {
  getShipBlueprint,
  getShipCargoCapacity,
  SHIP_LIST,
  ShipBlueprint,
} from '../src/data/ships';
import {
  getBaseHardpointLayout,
  HARDPOINT_SIZE_META,
} from '../src/data/weapons';
import {
  ShardwingStanceBadgeSvg,
  ShipSpriteImg,
  TesseraHullShowcase,
} from './canvasRenderer';
import {ShipDifficulty, ShipId} from './types';

function getDifficultyBadgeClass(diff: ShipDifficulty): string {
  if (diff === 'Easy') {
    return 'bg-emerald-950/90 border-emerald-400/70 text-emerald-200';
  }
  if (diff === 'Normal') {
    return 'bg-cyan-950/90 border-cyan-400/70 text-cyan-200';
  }
  return 'bg-rose-950/90 border-rose-400/70 text-rose-200';
}

/**
 * Custom inline SVG vector blueprint schematic unique to each of the 5 vessels,
 * rendered in each ship's neon accent color over a retro-terminal schematic grid.
 */
export function ShipSchematicSvg({
  ship,
  className = 'w-full h-full',
}: {
  ship: ShipBlueprint;
  className?: string;
}) {
  const c = ship.accentColor;
  const s = ship.secondaryColor;

  return (
    <svg
      viewBox="0 0 320 130"
      className={className}
      aria-label={`${ship.name} Vector Schematic`}>
      {/* Blueprint gridlines */}
      <defs>
        <pattern
          id={`grid-${ship.id}`}
          width="20"
          height="20"
          patternUnits="userSpaceOnUse">
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke={c}
            strokeOpacity="0.14"
            strokeWidth="0.7"
          />
        </pattern>
      </defs>
      <rect width="320" height="130" fill="#060c13" />
      <rect width="320" height="130" fill={`url(#grid-${ship.id})`} />

      {/* Centerline axis */}
      <line
        x1="14"
        y1="65"
        x2="306"
        y2="65"
        stroke={c}
        strokeOpacity="0.28"
        strokeDasharray="6 4"
        strokeWidth="1"
      />

      {ship.id === 'vanguard' && (
        <g>
          {/* Twin armored wing missile pods */}
          <rect
            x="76"
            y="18"
            width="92"
            height="24"
            rx="3"
            fill="#111d2a"
            stroke={c}
            strokeWidth="2"
          />
          <rect
            x="76"
            y="88"
            width="92"
            height="24"
            rx="3"
            fill="#111d2a"
            stroke={c}
            strokeWidth="2"
          />
          {/* Missile tube pips */}
          {[92, 112, 132, 152].map((mx) => (
            <React.Fragment key={mx}>
              <circle cx={mx} cy="30" r="3" fill={s} />
              <circle cx={mx} cy="100" r="3" fill={s} />
            </React.Fragment>
          ))}
          {/* Main angular hull */}
          <polygon
            points="66,44 176,38 268,65 176,92 66,86 52,65"
            fill="#0d1722"
            stroke={c}
            strokeWidth="2.2"
          />
          {/* Twin thruster bells */}
          <rect x="40" y="48" width="16" height="12" fill={c} fillOpacity="0.5" stroke={c} />
          <rect x="40" y="70" width="16" height="12" fill={c} fillOpacity="0.5" stroke={c} />
          {/* Callout line */}
          <polyline points="152,20 170,10 250,10" fill="none" stroke={c} strokeWidth="1" />
          <text x="253" y="13" fill={c} fontSize="7.5" fontFamily="monospace">
            SALVO RACKS
          </text>
        </g>
      )}

      {ship.id === 'lancer' && (
        <g>
          {/* Twin forward split railgun accelerator prongs */}
          <polygon
            points="135,51 286,55 286,60 135,59"
            fill="#0d1a26"
            stroke={c}
            strokeWidth="2"
          />
          <polygon
            points="135,71 286,70 286,75 135,79"
            fill="#0d1a26"
            stroke={c}
            strokeWidth="2"
          />
          {/* Glowing plasma coil line between prongs */}
          <line
            x1="138"
            y1="65"
            x2="282"
            y2="65"
            stroke={s}
            strokeWidth="2.4"
            strokeDasharray="10 4"
          />
          {/* Spine body & heavy stern reactor core */}
          <polygon
            points="54,42 140,48 150,65 140,82 54,88 38,65"
            fill="#0d1722"
            stroke={c}
            strokeWidth="2.2"
          />
          <circle cx="80" cy="65" r="15" fill="#07121c" stroke={c} strokeWidth="2" />
          <circle cx="80" cy="65" r="7" fill={c} fillOpacity="0.7" />
          <polyline points="220,54 234,22 292,22" fill="none" stroke={c} strokeWidth="1" />
          <text x="206" y="17" fill={c} fontSize="7.5" fontFamily="monospace">
            MAG-RAIL ACCEL
          </text>
        </g>
      )}

      {ship.id === 'bulwark' && (
        <g>
          {/* Heavy twin armored sponsons */}
          <polygon
            points="58,20 218,20 236,36 218,46 58,46"
            fill="#121c27"
            stroke={c}
            strokeWidth="2.2"
          />
          <polygon
            points="58,84 218,84 236,94 218,110 58,110"
            fill="#121c27"
            stroke={c}
            strokeWidth="2.2"
          />
          {/* Reinforced central hull */}
          <rect
            x="64"
            y="46"
            width="162"
            height="38"
            rx="4"
            fill="#0c151f"
            stroke={c}
            strokeWidth="2.4"
          />
          {/* Autocannon barrels */}
          <line x1="232" y1="30" x2="266" y2="30" stroke={s} strokeWidth="3" />
          <line x1="232" y1="37" x2="260" y2="37" stroke={s} strokeWidth="2.5" />
          <line x1="232" y1="93" x2="260" y2="93" stroke={s} strokeWidth="2.5" />
          <line x1="232" y1="100" x2="266" y2="100" stroke={s} strokeWidth="3" />
          {/* Rib bulkheads */}
          {[96, 130, 164, 198].map((rx) => (
            <line
              key={rx}
              x1={rx}
              y1="48"
              x2={rx}
              y2="82"
              stroke={c}
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
          ))}
          <text x="218" y="13" fill={c} fontSize="7.5" fontFamily="monospace">
            AUTOCANNONS
          </text>
        </g>
      )}

      {ship.id === 'wraith' && (
        <g>
          {/* Swept razor stealth delta wings */}
          <polygon
            points="286,65 110,48 64,14 96,52 60,65 96,78 64,116 110,82"
            fill="#101526"
            stroke={c}
            strokeWidth="2.2"
          />
          {/* Phase cloak emitter ribs */}
          <line x1="88" y1="32" x2="150" y2="57" stroke={s} strokeWidth="1.8" />
          <line x1="88" y1="98" x2="150" y2="73" stroke={s} strokeWidth="1.8" />
          {/* Ghost silhouette echo */}
          <polygon
            points="296,65 120,48 74,14 106,52 70,65 106,78 74,116 120,82"
            fill="none"
            stroke={c}
            strokeOpacity="0.3"
            strokeDasharray="4 3"
            strokeWidth="1.2"
          />
          <circle cx="155" cy="65" r="5" fill={s} />
          <text x="208" y="18" fill={c} fontSize="7.5" fontFamily="monospace">
            PHASE CLOAK
          </text>
        </g>
      )}

      {ship.id === 'specter' && (
        <g>
          {/* Lattice booms & parabolic EWAR dishes */}
          <polygon
            points="100,65 154,22 204,65 154,108"
            fill="none"
            stroke={c}
            strokeOpacity="0.65"
            strokeWidth="1.6"
          />
          {/* Parabolic dish top & bottom */}
          <path
            d="M 136 22 Q 154 6 172 22"
            fill="none"
            stroke={c}
            strokeWidth="2.6"
          />
          <path
            d="M 136 108 Q 154 124 172 108"
            fill="none"
            stroke={c}
            strokeWidth="2.6"
          />
          {/* EWAR pulse rings */}
          <circle
            cx="154"
            cy="65"
            r="34"
            fill="none"
            stroke={s}
            strokeOpacity="0.35"
            strokeDasharray="6 5"
            strokeWidth="1.4"
          />
          {/* Core spire & twin disruptor antennae */}
          <polygon
            points="58,54 214,57 224,65 214,73 58,76"
            fill="#0b171d"
            stroke={c}
            strokeWidth="2.2"
          />
          <line x1="214" y1="59" x2="288" y2="59" stroke={c} strokeWidth="2" />
          <line x1="214" y1="71" x2="288" y2="71" stroke={c} strokeWidth="2" />
          <circle cx="288" cy="59" r="2.5" fill={s} />
          <circle cx="288" cy="71" r="2.5" fill={s} />
          <text x="216" y="18" fill={c} fontSize="7.5" fontFamily="monospace">
            ION / EWAR ARRAY
          </text>
        </g>
      )}

      {ship.id === 'nightshade' && (
        <g>
          {/* Swept matte-obsidian crescent wings */}
          <path
            d="M 150 65 C 122 30, 88 12, 186 12 C 138 26, 126 44, 134 54 L 278 58 L 288 65 L 278 72 L 134 76 C 126 86, 138 104, 186 118 C 88 118, 122 100, 150 65 Z"
            fill="#140d1f"
            stroke={c}
            strokeWidth="2.1"
          />
          {/* Twin recessed heavy torpedo launch bays */}
          <rect x="172" y="57" width="46" height="5" rx="2" fill="#070c12" stroke={s} strokeWidth="1.3" />
          <rect x="172" y="68" width="46" height="5" rx="2" fill="#070c12" stroke={s} strokeWidth="1.3" />
          {/* Glowing magenta-crimson Void Bomb core along spine */}
          <ellipse cx="136" cy="65" rx="16" ry="7" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="1.8" />
          <ellipse cx="136" cy="65" rx="7" ry="3.5" fill={s} />
          <text x="200" y="18" fill={c} fontSize="7.5" fontFamily="monospace">
            VOID BOMB + TORPEDOES
          </text>
        </g>
      )}

      {ship.id === 'shardwing' && (
        <g>
          {/* Articulated variable-geometry folding wings */}
          <polygon
            points="116,44 74,10 108,16 144,44"
            fill="#0d1a2a"
            stroke={s}
            strokeWidth="2"
          />
          <polygon
            points="116,86 74,120 108,114 144,86"
            fill="#0d1a2a"
            stroke={s}
            strokeWidth="2"
          />
          <polygon
            points="92,48 48,26 76,34 114,50"
            fill="#0b1522"
            stroke={c}
            strokeWidth="1.8"
          />
          <polygon
            points="92,82 48,104 76,96 114,80"
            fill="#0b1522"
            stroke={c}
            strokeWidth="1.8"
          />
          {/* Main destroyer fuselage + triple thruster bells */}
          <polygon
            points="66,52 196,48 282,65 196,82 66,78 52,65"
            fill="#0c1724"
            stroke={c}
            strokeWidth="2.2"
          />
          {/* Dorsal Point Defense turret crown */}
          <circle cx="176" cy="65" r="7" fill="#07121c" stroke={c} strokeWidth="2" />
          <circle cx="176" cy="65" r="2.5" fill={s} />
          <text x="196" y="18" fill={c} fontSize="7.5" fontFamily="monospace">
            3-STANCE WING GEOMETRY
          </text>
        </g>
      )}

      {ship.id === 'halcyon' && (
        <g>
          {/* Swept-back wasp wings with luminous teal conduits */}
          <polygon
            points="178,48 112,12 72,18 118,52"
            fill="#102430"
            stroke={c}
            strokeWidth="2.1"
          />
          <polygon
            points="178,82 112,118 72,112 118,78"
            fill="#102430"
            stroke={c}
            strokeWidth="2.1"
          />
          {/* Aft carrier hull + twin recessed amber drone bays */}
          <polygon
            points="54,46 138,40 162,56 186,52 246,56 288,65 246,74 186,78 162,74 138,90 54,84 44,65"
            fill="#0b1820"
            stroke={c}
            strokeWidth="2.2"
          />
          <rect
            x="78"
            y="45"
            width="48"
            height="13"
            rx="2"
            fill="#050b10"
            stroke={s}
            strokeWidth="1.6"
          />
          <rect
            x="78"
            y="72"
            width="48"
            height="13"
            rx="2"
            fill="#050b10"
            stroke={s}
            strokeWidth="1.6"
          />
          <circle cx="268" cy="65" r="3" fill={s} />
          <text x="198" y="18" fill={c} fontSize="7.5" fontFamily="monospace">
            2 DRONE BAYS · HOLD 6
          </text>
        </g>
      )}

      {/* Corner telemetry code */}
      <text x="8" y="122" fill={c} fillOpacity="0.7" fontSize="7" fontFamily="monospace">
        {ship.className.toUpperCase()} // {ship.shipName.toUpperCase()}
      </text>
    </svg>
  );
}

function StatBar({
  label,
  valueText,
  pct,
  color,
}: {
  label: string;
  valueText: string;
  pct: number;
  color: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-bold">
        <span className="text-slate-400 uppercase">{label}</span>
        <span className="text-slate-100">{valueText}</span>
      </div>
      <div className="h-2 bg-[#070c12] border border-slate-800 rounded overflow-hidden">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${Math.max(4, Math.min(100, Math.round(pct)))}%`,
            backgroundColor: color,
          }}
        />
      </div>
    </div>
  );
}

export interface ShipSelectionScreenProps {
  selectedShipId: ShipId;
  seedInput: string;
  captainNameInput: string;
  shipNameInput: string;
  shipNameEdited: boolean;
  meta: MetaProgressionState;
  tesseraUnlocked: boolean;
  activeTesseraDesign: ModularShipDesign;
  savedTesseraDesigns: ModularShipDesign[];
  ironman: boolean;
  voyageDifficulty: import('../src/data/difficulty').VoyageDifficulty;
  onChangeVoyageDifficulty: (d: import('../src/data/difficulty').VoyageDifficulty) => void;
  endlessUnlocked: boolean;
  startInEndless: boolean;
  captainProfile?: CaptainProfile | null;
  fromChapterZeroHandoff?: boolean;
  collapseHullStrain?: boolean;
  onToggleCollapseHullStrain?: () => void;
  onChangeCaptainName: (name: string) => void;
  onRandomizeCaptainName: () => void;
  onChangeShipName: (name: string) => void;
  onRandomizeShipName: () => void;
  onResetShipName: () => void;
  onSelectShip: (id: ShipId) => void;
  onSelectTesseraDesign: (design: ModularShipDesign) => void;
  onOpenDesigner: () => void;
  onToggleIronman: () => void;
  onToggleEndless: () => void;
  onChangeSeed: (seed: string) => void;
  onRandomizeSeed: () => void;
  onBack: () => void;
  onLaunch: () => void;
}

export function ShipSelectionScreen({
  selectedShipId,
  seedInput,
  captainNameInput,
  shipNameInput,
  shipNameEdited,
  meta,
  tesseraUnlocked,
  activeTesseraDesign,
  savedTesseraDesigns,
  ironman,
  voyageDifficulty,
  onChangeVoyageDifficulty,
  endlessUnlocked,
  startInEndless,
  captainProfile,
  fromChapterZeroHandoff = false,
  collapseHullStrain = false,
  onToggleCollapseHullStrain,
  onChangeCaptainName,
  onRandomizeCaptainName,
  onChangeShipName,
  onRandomizeShipName,
  onResetShipName,
  onSelectShip,
  onSelectTesseraDesign,
  onOpenDesigner,
  onToggleIronman,
  onToggleEndless,
  onChangeSeed,
  onRandomizeSeed,
  onBack,
  onLaunch,
}: ShipSelectionScreenProps) {
  const [halcyonViewMode, setHalcyonViewMode] = useState<'hull' | 'schematic'>(
    'hull',
  );
  const tesseraBp = getShipBlueprint('tessera', activeTesseraDesign);
  const tesseraStats = computeModularDesignStats(activeTesseraDesign);
  const availableShips = tesseraUnlocked ? [...SHIP_LIST, tesseraBp] : SHIP_LIST;
  const ship = getShipBlueprint(selectedShipId, activeTesseraDesign);
  const selectedLocked = !isAchievementShipUnlocked(meta, selectedShipId);
  const unlockedCount = availableShips.filter((s) =>
    isAchievementShipUnlocked(meta, s.id),
  ).length;
  const launchBlocked =
    selectedLocked ||
    (selectedShipId === 'tessera' && !tesseraStats.isPowerValid);
  const effectiveCaptainName =
    captainNameInput.trim() || captainProfile?.name?.trim() || DEFAULT_CAPTAIN_NAME;
  const defaultCallsign = ship.shipName;
  const effectiveShipName = shipNameInput.trim() || defaultCallsign;
  const showResetShipBtn =
    shipNameEdited || shipNameInput.trim() !== defaultCallsign;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ship Selection Screen"
      data-overlay-container=""
      data-playground-modal="true"
      className="fixed inset-0 z-40 bg-[#070c12]/96 overflow-y-auto touch-auto flex flex-col">
      <div className="min-h-full flex flex-col items-center p-2 sm:p-4">
        <div
          className="m-auto w-full max-w-5xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 rounded-xl shadow-2xl p-3 sm:p-4 [@media(max-height:450px)]:p-2.5 flex flex-col gap-2.5 sm:gap-3"
          style={{
            borderColor: `${ship.accentColor}99`,
            boxShadow: `0 0 32px rgba(${ship.accentRgb}, 0.16)`,
          }}>
          {/* Top Action Bar: Back, Heading, Seed, Launch CTA (always above fold!) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-slate-700 hover:border-slate-400 text-slate-200 font-bold text-xs flex items-center gap-1.5 shrink-0">
                <ArrowLeft size={15} />
                <span>BACK</span>
              </button>
              <div className="min-w-0">
                <div
                  className="text-[9px] sm:text-[10px] uppercase tracking-[0.2em] font-bold truncate"
                  style={{color: selectedLocked ? '#94a3b8' : ship.accentColor}}>
                  DRIFTLINE DRYDOCK // {unlockedCount}/{availableShips.length} VESSELS UNLOCKED
                </div>
                <h1 className="driftline-display text-base sm:text-xl [@media(max-height:450px)]:text-sm font-black text-slate-100 leading-tight truncate">
                  SELECT EXPEDITION VESSEL
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
              <input
                type="text"
                aria-label="Expedition Seed"
                value={seedInput}
                onChange={(e) => onChangeSeed(e.target.value.toUpperCase())}
                placeholder="SEED"
                className="w-28 sm:w-32 min-h-[44px] bg-[#070c12] border border-slate-700 focus:border-cyan-300 outline-none rounded-lg px-2.5 text-xs font-bold text-amber-300 tracking-wider"
              />
              <button
                type="button"
                onClick={onRandomizeSeed}
                className="min-h-[44px] px-2.5 rounded-lg bg-[#101c2a] border border-slate-700 hover:border-cyan-400 text-cyan-200 text-xs font-bold shrink-0">
                RND
              </button>
              <button
                type="button"
                autoFocus
                disabled={launchBlocked}
                data-testid="launch-expedition-button"
                onClick={onLaunch}
                style={{backgroundColor: launchBlocked ? undefined : ship.accentColor}}
                className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-lg text-slate-950 bg-slate-700 hover:brightness-110 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all disabled:opacity-45">
                <Play size={16} />
                <span>
                  {selectedLocked
                    ? 'LOCKED VESSEL'
                    : `LAUNCH ${effectiveShipName.toUpperCase()}`}
                </span>
              </button>
            </div>
          </div>

          {/* Captain & Vessel Naming Strip (All Ships & Modes, Portrait & Landscape >= 44px) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 bg-[#070c12] border border-cyan-500/40 rounded-lg p-2.5">
            {/* Captain Name Input + Randomize */}
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase">
                <label
                  htmlFor="ship-select-captain-name"
                  className="text-cyan-300 tracking-wider">
                  CAPTAIN NAME
                </label>
                <span className="text-[9px] text-slate-500 font-bold">
                  {captainNameInput.length}/{MAX_CAPTAIN_NAME_LEN}
                </span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <input
                  id="ship-select-captain-name"
                  type="text"
                  maxLength={MAX_CAPTAIN_NAME_LEN}
                  value={captainNameInput}
                  onChange={(e) => onChangeCaptainName(e.target.value)}
                  placeholder={DEFAULT_CAPTAIN_NAME}
                  className="flex-1 min-w-0 min-h-[44px] bg-[#0b131d] border border-slate-700 focus:border-cyan-300 outline-none rounded-lg px-2.5 text-xs sm:text-sm font-bold text-cyan-100 placeholder:text-slate-500"
                />
                <button
                  type="button"
                  title="Randomize sci-fi captain name"
                  onClick={onRandomizeCaptainName}
                  className="min-h-[44px] px-2.5 rounded-lg bg-[#101c2a] border border-slate-700 hover:border-cyan-400 text-cyan-200 text-xs font-black shrink-0 flex items-center gap-1">
                  <span aria-hidden="true">🎲</span>
                  <span>Rand</span>
                </button>
              </div>
            </div>

            {/* Ship Name Input + Randomize + Reset to Default */}
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase">
                <label
                  htmlFor="ship-select-ship-name"
                  className="tracking-wider"
                  style={{color: selectedLocked ? '#94a3b8' : ship.accentColor}}>
                  SHIP NAME
                </label>
                <span className="text-[9px] text-slate-500 font-bold truncate">
                  Default: {defaultCallsign} · {shipNameInput.length}/
                  {MAX_SHIP_NAME_LEN}
                </span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <input
                  id="ship-select-ship-name"
                  type="text"
                  maxLength={MAX_SHIP_NAME_LEN}
                  value={shipNameInput}
                  onChange={(e) => onChangeShipName(e.target.value)}
                  placeholder={defaultCallsign}
                  style={{
                    borderColor: selectedLocked
                      ? undefined
                      : `${ship.accentColor}66`,
                  }}
                  className="flex-1 min-w-0 min-h-[44px] bg-[#0b131d] border border-slate-700 focus:border-amber-300 outline-none rounded-lg px-2.5 text-xs sm:text-sm font-bold text-amber-100 placeholder:text-slate-500"
                />
                <button
                  type="button"
                  title="Randomize sci-fi vessel name"
                  onClick={onRandomizeShipName}
                  className="min-h-[44px] px-2.5 rounded-lg bg-[#101c2a] border border-slate-700 hover:border-amber-400 text-amber-200 text-xs font-black shrink-0 flex items-center gap-1">
                  <span aria-hidden="true">🎲</span>
                  <span>Rand</span>
                </button>
                {showResetShipBtn && (
                  <button
                    type="button"
                    title={`Reset ship name to default "${defaultCallsign}"`}
                    onClick={onResetShipName}
                    className="min-h-[44px] px-2.5 rounded-lg bg-[#0b131d] border border-slate-700 hover:border-slate-400 text-slate-300 hover:text-white text-[11px] font-bold shrink-0">
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Mode & Ironman Configuration Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#070c12] border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleIronman}
                className={`min-h-[38px] px-2.5 py-1 rounded-lg border font-black text-[11px] flex items-center gap-1.5 transition-colors ${
                  ironman
                    ? 'bg-amber-500 text-slate-950 border-amber-200'
                    : 'bg-[#0b131d] border-slate-700 text-slate-300 hover:border-amber-400'
                }`}>
                <Shield size={13} />
                <span>IRONMAN: {ironman ? 'ON (+25% SCORE)' : 'OFF'}</span>
              </button>

              {endlessUnlocked && (
                <button
                  type="button"
                  onClick={onToggleEndless}
                  className={`min-h-[38px] px-2.5 py-1 rounded-lg border font-black text-[11px] flex items-center gap-1.5 transition-colors ${
                    startInEndless
                      ? 'bg-violet-400 text-slate-950 border-violet-200'
                      : 'bg-[#0b131d] border-slate-700 text-slate-300 hover:border-violet-400'
                  }`}>
                  <Sparkles size={13} />
                  <span>MODE: {startInEndless ? 'ENDLESS (S1+)' : 'STANDARD (S1-3)'}</span>
                </button>
              )}
            </div>
            <span className="text-[10px] text-slate-400">
              {ironman
                ? '⚠ Ironman: Single autosave only, manual save/load disabled, death wipes run save.'
                : 'Standard saves & 3 manual slots available during expedition.'}
            </span>
          </div>

          {/* Voyage Difficulty Selector — baseline balance (Medium) matches the prior
              game exactly. Easy softens the run for -score; Hard/Advanced raise the
              stakes for bonus score. Tap-to-explain description below the buttons. */}
          <div className="flex flex-col gap-1.5 bg-[#070c12] border border-slate-800 rounded-lg px-2.5 py-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1 text-cyan-300 font-black uppercase tracking-wide text-[10px] shrink-0">
                <Gauge size={12} />
                Voyage Difficulty
              </span>
              <div
                role="radiogroup"
                aria-label="Voyage Difficulty"
                className="flex flex-wrap gap-1.5">
                {VOYAGE_DIFFICULTY_ORDER.map((diffId) => {
                  const prof = DIFFICULTY_PROFILES[diffId];
                  const active = voyageDifficulty === diffId;
                  return (
                    <button
                      key={diffId}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      title={prof.description}
                      onClick={() => onChangeVoyageDifficulty(diffId)}
                      className={`min-h-[36px] min-w-[60px] px-2.5 py-1 rounded-lg border font-black text-[11px] transition-colors ${
                        active
                          ? diffId === 'easy'
                            ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                            : diffId === 'medium'
                              ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                              : diffId === 'hard'
                                ? 'bg-amber-400 text-slate-950 border-amber-200'
                                : 'bg-rose-400 text-slate-950 border-rose-200'
                          : 'bg-[#0b131d] border-slate-700 text-slate-300 hover:border-cyan-400'
                      }`}>
                      {prof.label.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="text-[10px] text-slate-300 leading-snug">
              <span className="text-slate-100 font-bold">
                {DIFFICULTY_PROFILES[voyageDifficulty].label}:
              </span>{' '}
              {DIFFICULTY_PROFILES[voyageDifficulty].description}
            </div>
            <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-400">
              {DIFFICULTY_PROFILES[voyageDifficulty].summary.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </div>

          {/* Chapter 0 Captain Carryover & Optional Collapse Hull Strain Strip */}
          {captainProfile && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#070c12] border border-cyan-500/45 rounded-lg px-2.5 py-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <ChapterZeroPortraitSvg
                  speaker="captain"
                  captainPresetId={captainProfile.portraitId}
                  reducedMotion={meta.reduceAnimations}
                  className="w-9 h-9 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-cyan-300 font-black truncate">
                    CAPT. {effectiveCaptainName.toUpperCase()} ·{' '}
                    {getCaptainBackgroundDef(captainProfile.background).name.toUpperCase()}
                    {fromChapterZeroHandoff && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[9px]">
                        CH.0 HANDOFF (+{CHAPTER_ZERO_HANDOFF_REWARDS.bonusScrap}S, +{CHAPTER_ZERO_HANDOFF_REWARDS.bonusProbes}P)
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-amber-200 truncate">
                    Carryover Bonus: {getCaptainBackgroundDef(captainProfile.background).bonusSummary} · Pathfinder Crew Adapted
                  </div>
                </div>
              </div>

              {onToggleCollapseHullStrain && (
                <button
                  type="button"
                  onClick={onToggleCollapseHullStrain}
                  className={`min-h-[38px] px-2.5 py-1 rounded-lg border font-black text-[10px] transition-colors ${
                    collapseHullStrain
                      ? 'bg-orange-400 text-slate-950 border-orange-200'
                      : 'bg-[#0b131d] border-slate-700 text-slate-300 hover:border-orange-400'
                  }`}>
                  COLLAPSE HULL STRAIN: {collapseHullStrain ? 'ON (-4 HULL)' : 'OFF (OPTIONAL)'}
                </button>
              )}
            </div>
          )}

          {/* Main Content: Left Ship Rail (desktop) / Scrollable Horizontal Tabs (mobile) + Dossier */}
          <div className="flex flex-col lg:flex-row gap-3 min-h-0">
            {/* Ship Selector Rail / Mobile Horizontal Strip (5 Starters + 2 Unlockables + Tessera) */}
            <div className="w-full lg:w-64 shrink-0 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible touch-auto pb-1 lg:pb-0 snap-x">
              {availableShips.map((s) => {
                const isSel = s.id === selectedShipId;
                const locked = !isAchievementShipUnlocked(meta, s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={isSel}
                    onClick={() => onSelectShip(s.id)}
                    style={{
                      borderColor: isSel
                        ? locked
                          ? '#94a3b8'
                          : s.accentColor
                        : '#1e293b',
                      boxShadow:
                        isSel && !locked
                          ? `0 0 14px rgba(${s.accentRgb}, 0.25)`
                          : 'none',
                    }}
                    className={`snap-start shrink-0 min-w-[152px] lg:min-w-0 lg:w-full min-h-[58px] px-2.5 py-2 rounded-lg border-2 text-left flex items-center gap-2.5 transition-all ${
                      locked
                        ? isSel
                          ? 'bg-[#0e1520]'
                          : 'bg-[#060a10] opacity-80 hover:opacity-100'
                        : isSel
                          ? 'bg-[#101f30]'
                          : 'bg-[#070c12]/90 hover:bg-[#0d1926]'
                    }`}>
                    <div className="w-12 h-8 shrink-0 flex items-center justify-center relative">
                      <ShipSpriteImg
                        shipId={s.id}
                        modularDesign={s.id === 'tessera' ? activeTesseraDesign : undefined}
                        faceRight
                        silhouette={locked}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="text-xs font-black truncate"
                          style={{
                            color: locked
                              ? '#94a3b8'
                              : isSel
                                ? s.accentColor
                                : '#e2e8f0',
                          }}>
                          {locked ? s.className.replace('-class', '') : s.shipName}
                        </span>
                        {locked ? (
                          <span className="text-[8px] px-1.5 py-0.5 rounded border border-amber-500/60 bg-amber-950/70 text-amber-300 font-black uppercase shrink-0">
                            LOCKED
                          </span>
                        ) : (
                          <span
                            className={`text-[8px] px-1.5 py-0.5 rounded border font-bold uppercase shrink-0 ${getDifficultyBadgeClass(
                              s.difficulty,
                            )}`}>
                            {s.difficulty}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {locked
                          ? s.id === 'nightshade'
                            ? `Cloak Escapes ${Math.min(NIGHTSHADE_CLOAK_ESCAPE_TARGET, meta.cloakEscapesTotal ?? 0)}/${NIGHTSHADE_CLOAK_ESCAPE_TARGET}`
                            : s.id === 'halcyon'
                              ? `Relic Hacks ${Math.min(HALCYON_RELIC_HACKS_TARGET, meta.relicContainersHackedTotal ?? 0)}/${HALCYON_RELIC_HACKS_TARGET}`
                              : `Combat Wins ${Math.min(SHARDWING_COMBAT_WINS_TARGET, meta.combatVictoriesTotal ?? 0)}/${SHARDWING_COMBAT_WINS_TARGET}`
                          : `${s.className} · ${s.role}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Detailed Vessel Dossier OR Locked Silhouette Card with Live Progress Bars */}
            {selectedLocked ? (
              <div className="flex-1 min-w-0 bg-[#070c12] border border-slate-700 rounded-xl p-3 sm:p-4 flex flex-col gap-3">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  {/* Dark Silhouette Preview Box */}
                  <div className="md:col-span-7 h-32 sm:h-36 [@media(max-height:450px)]:h-24 rounded-lg border border-slate-700 bg-[#04070b] relative overflow-hidden flex items-center justify-center p-4">
                    <ShipSpriteImg
                      shipId={ship.id}
                      faceRight
                      silhouette
                      className="w-full h-full max-h-28"
                    />
                    <div className="pointer-events-none absolute px-2.5 py-0.5 rounded bg-[#020617]/85 border border-slate-600/80 text-slate-300 text-xs font-black tracking-widest">
                      ???
                    </div>
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400/70 text-amber-300 text-[9px] font-black uppercase tracking-wider">
                      CLASSIFIED // LOCKED SILHOUETTE
                    </div>
                    <div className="absolute bottom-2 right-2 text-[9px] text-slate-500 font-bold">
                      {ship.className.toUpperCase()}
                    </div>
                  </div>

                  {/* Masked ??? Stats */}
                  <div className="md:col-span-5 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {ship.className} // CLASSIFIED
                        </div>
                        <h2 className="driftline-display text-lg sm:text-xl font-black text-slate-200 leading-tight">
                          &ldquo;{ship.shipName}&rdquo;
                        </h2>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded border border-amber-500/70 bg-amber-950/80 text-amber-300 font-black uppercase shrink-0">
                        LOCKED
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                      {['Hull', 'Shields', 'Evasion', 'Fuel Cap'].map((lbl) => (
                        <div key={lbl} className="flex flex-col gap-1">
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span className="text-slate-500 uppercase">{lbl}</span>
                            <span className="text-slate-400">???</span>
                          </div>
                          <div className="h-2 bg-[#0b131d] border border-slate-800 rounded overflow-hidden">
                            <div className="h-full w-1/4 bg-slate-700/60" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Unlock Condition Progress Card */}
                {ship.id === 'halcyon' ? (
                  <div className="bg-[#0b131d] border border-teal-500/50 rounded-lg p-3 flex flex-col gap-2.5 text-xs">
                    <div className="text-[11px] font-black uppercase tracking-wider text-teal-300">
                      UNLOCK CONDITIONS — COMPLETE EITHER OBJECTIVE:
                    </div>

                    {/* Condition A: 25 Relic Containers Hacked */}
                    <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-100">
                          1. Hack 25 Relic Containers across all runs
                        </span>
                        <span className="font-black text-teal-300 shrink-0">
                          Relic Containers Hacked:{' '}
                          {Math.min(
                            HALCYON_RELIC_HACKS_TARGET,
                            meta.relicContainersHackedTotal ?? 0,
                          )}{' '}
                          / {HALCYON_RELIC_HACKS_TARGET}
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-900 border border-slate-800 rounded overflow-hidden">
                        <div
                          className="h-full bg-teal-400 transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                ((meta.relicContainersHackedTotal ?? 0) /
                                  HALCYON_RELIC_HACKS_TARGET) *
                                  100,
                              ),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="text-center text-[10px] font-black text-amber-300">
                      — OR —
                    </div>

                    {/* Condition B: Specter Victory */}
                    <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-100">
                          2. Complete a run (Sector 3+) with Specter &ldquo;Whisper Array&rdquo;
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Reach the Sector 3 Horizon Gate aboard the Specter-class EWAR vessel.
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-black shrink-0 ${
                          (meta.completedShips ?? []).includes('specter')
                            ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}>
                        {(meta.completedShips ?? []).includes('specter')
                          ? 'SPECTER VICTORY ✓'
                          : 'INCOMPLETE'}
                      </span>
                    </div>
                  </div>
                ) : ship.id === 'nightshade' ? (
                  <div className="bg-[#0b131d] border border-fuchsia-500/45 rounded-lg p-3 flex flex-col gap-2.5 text-xs">
                    <div className="text-[11px] font-black uppercase tracking-wider text-fuchsia-300">
                      UNLOCK CONDITIONS — COMPLETE EITHER OBJECTIVE:
                    </div>

                    {/* Condition A: Wraith Victory */}
                    <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-100">
                          1. Complete a run (reach Horizon Gate Sector 3+) with Wraith &ldquo;Silent Tern&rdquo;
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Reach the Sector 3 Horizon Gate aboard the Wraith-class stealth ship.
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-black shrink-0 ${
                          (meta.completedShips ?? []).includes('wraith')
                            ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}>
                        {(meta.completedShips ?? []).includes('wraith')
                          ? 'COMPLETE ✓'
                          : 'INCOMPLETE'}
                      </span>
                    </div>

                    <div className="text-center text-[10px] font-black text-amber-300">
                      — OR —
                    </div>

                    {/* Condition B: 15 Cloak Escapes */}
                    <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-100">
                          2. Escape 15 hostile encounters using Cloak (across all runs)
                        </span>
                        <span className="font-black text-fuchsia-300 shrink-0">
                          Cloak Escapes: {Math.min(NIGHTSHADE_CLOAK_ESCAPE_TARGET, meta.cloakEscapesTotal ?? 0)} / {NIGHTSHADE_CLOAK_ESCAPE_TARGET}
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-900 border border-slate-800 rounded overflow-hidden">
                        <div
                          className="h-full bg-fuchsia-400 transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                ((meta.cloakEscapesTotal ?? 0) /
                                  NIGHTSHADE_CLOAK_ESCAPE_TARGET) *
                                  100,
                              ),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#0b131d] border border-sky-500/45 rounded-lg p-3 flex flex-col gap-2.5 text-xs">
                    <div className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                      UNLOCK CONDITIONS — COMPLETE EITHER OBJECTIVE:
                    </div>

                    {/* Condition A: 20 Combat Wins */}
                    <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-100">
                          1. Win 20 combat encounters across all runs
                        </span>
                        <span className="font-black text-sky-300 shrink-0">
                          Combat Wins: {Math.min(SHARDWING_COMBAT_WINS_TARGET, meta.combatVictoriesTotal ?? 0)} / {SHARDWING_COMBAT_WINS_TARGET}
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-900 border border-slate-800 rounded overflow-hidden">
                        <div
                          className="h-full bg-sky-400 transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                ((meta.combatVictoriesTotal ?? 0) /
                                  SHARDWING_COMBAT_WINS_TARGET) *
                                  100,
                              ),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="text-center text-[10px] font-black text-amber-300">
                      — OR —
                    </div>

                    {/* Condition B: Lancer or Vanguard Victory */}
                    <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-100">
                          2. Complete a run with Lancer &ldquo;Meridian&rdquo; or Vanguard &ldquo;Longreach&rdquo;
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Reach the Sector 3 Horizon Gate aboard either vessel.
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-black shrink-0 ${
                          (meta.completedShips ?? []).includes('lancer') ||
                          (meta.completedShips ?? []).includes('vanguard')
                            ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}>
                        {(meta.completedShips ?? []).includes('lancer') ||
                        (meta.completedShips ?? []).includes('vanguard')
                          ? 'COMPLETE ✓'
                          : 'INCOMPLETE'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-500">
                  <div className="bg-[#0b131d] border border-slate-800 rounded-lg p-2.5">
                    <div className="font-bold uppercase text-slate-400">ARMAMENT</div>
                    <div className="mt-0.5">??? (Classified until unlocked)</div>
                  </div>
                  <div className="bg-[#0b131d] border border-slate-800 rounded-lg p-2.5">
                    <div className="font-bold uppercase text-slate-400">ABILITIES &amp; PERKS</div>
                    <div className="mt-0.5">??? (Classified until unlocked)</div>
                  </div>
                </div>
              </div>
            ) : (
            <div
              className="flex-1 min-w-0 bg-[#070c12] border rounded-xl p-3 sm:p-4 flex flex-col gap-3"
              style={{borderColor: `${ship.accentColor}55`}}>
              {/* Header + Schematic + Sprite */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                {/* Hull Artwork & Interactive Schematic Preview */}
                {ship.id === 'tessera' ? (
                  <TesseraHullShowcase
                    design={activeTesseraDesign}
                    className="md:col-span-7 h-32 sm:h-36 [@media(max-height:450px)]:h-24"
                    allowToggle
                    defaultView="hull"
                  />
                ) : ship.id === 'halcyon' ? (
                  <div
                    className="md:col-span-7 h-32 sm:h-36 [@media(max-height:450px)]:h-24 rounded-lg border overflow-hidden relative flex flex-col bg-[#060c13]"
                    style={{
                      borderColor: `${ship.accentColor}77`,
                      backgroundImage: `linear-gradient(to right, rgba(${ship.accentRgb}, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(${ship.accentRgb}, 0.08) 1px, transparent 1px)`,
                      backgroundSize: '20px 20px',
                    }}>
                    {/* Top Overlay: Halcyon Hull Art / Schematic Toggle */}
                    <div className="relative z-10 flex items-center justify-between gap-1.5 px-2 pt-1">
                      <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#070c12]/90 border border-teal-400/60 text-teal-300 truncate">
                        TETHER WASP · 2 DRONE BAYS
                      </span>
                      <div className="flex items-center rounded bg-[#070c12]/90 border border-slate-700/80 p-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setHalcyonViewMode('hull')}
                          style={
                            halcyonViewMode === 'hull'
                              ? {backgroundColor: ship.accentColor, color: '#020617'}
                              : undefined
                          }
                          className={`px-2 py-0.5 rounded text-[9px] font-black transition-colors ${
                            halcyonViewMode === 'hull'
                              ? ''
                              : 'text-slate-300 hover:text-white'
                          }`}>
                          HULL ART
                        </button>
                        <button
                          type="button"
                          onClick={() => setHalcyonViewMode('schematic')}
                          style={
                            halcyonViewMode === 'schematic'
                              ? {backgroundColor: ship.accentColor, color: '#020617'}
                              : undefined
                          }
                          className={`px-2 py-0.5 rounded text-[9px] font-black transition-colors ${
                            halcyonViewMode === 'schematic'
                              ? ''
                              : 'text-slate-300 hover:text-white'
                          }`}>
                          SCHEMATIC
                        </button>
                      </div>
                    </div>

                    {halcyonViewMode === 'hull' ? (
                      <div className="flex-1 min-h-0 grid grid-cols-12 items-center px-2 pb-1">
                        <div className="col-span-8 h-full min-h-0 relative flex items-center justify-center p-1">
                          <div
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background:
                                'radial-gradient(ellipse 56% 64% at 50% 50%, rgba(20, 184, 166, 0.24) 0%, rgba(245, 158, 11, 0.1) 52%, transparent 78%)',
                            }}
                          />
                          <ShipSpriteImg
                            shipId="halcyon"
                            faceRight
                            className="relative z-10 w-full h-full max-h-full"
                          />
                        </div>
                        <div className="col-span-4 h-full border-l border-teal-500/30 pl-1.5 flex flex-col items-center justify-center gap-1">
                          <span className="text-[8px] font-black uppercase text-amber-300 tracking-wider">
                            DRONE WING
                          </span>
                          <div className="grid grid-cols-2 gap-1">
                            {(['combat_drone', 'defense_drone', 'repair_drone', 'scout_drone'] as const).map(
                              (did) => (
                                <DroneArt
                                  key={did}
                                  droneId={did}
                                  variant="icon"
                                  tier={1}
                                  state="active"
                                  reducedMotion={meta.reduceAnimations}
                                  className="w-6 h-6 sm:w-7 sm:h-7"
                                />
                              ),
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 min-h-0 grid grid-cols-12 items-center">
                        <div className="col-span-7 h-full min-h-0 p-1">
                          <HalcyonShipArt
                            view="card"
                            reducedMotion={meta.reduceAnimations}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="col-span-5 h-full min-h-0 border-l border-teal-500/30 p-1 flex flex-col justify-between">
                          <HalcyonShipArt
                            view="side"
                            reducedMotion={meta.reduceAnimations}
                            className="w-full h-14 sm:h-16"
                          />
                          <div className="flex items-center justify-center gap-1 pb-0.5">
                            {(['combat_drone', 'defense_drone', 'repair_drone', 'scout_drone'] as const).map(
                              (did) => (
                                <DroneArt
                                  key={did}
                                  droneId={did}
                                  variant="icon"
                                  tier={1}
                                  state="active"
                                  reducedMotion={meta.reduceAnimations}
                                  className="w-5 h-5 sm:w-6 sm:h-6"
                                />
                              ),
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    className="md:col-span-7 h-28 sm:h-32 [@media(max-height:450px)]:h-20 rounded-lg border overflow-hidden relative"
                    style={{borderColor: `${ship.accentColor}66`}}>
                    <ShipSchematicSvg ship={ship} className="w-full h-full" />
                    <div className="absolute top-1.5 right-1.5 w-14 h-9 bg-[#070c12]/85 border border-slate-700/80 rounded p-1 flex items-center justify-center">
                      <ShipSpriteImg
                        shipId={ship.id}
                        faceRight
                        className="w-full h-full"
                      />
                    </div>
                  </div>
                )}

                {/* Title, Role, Difficulty & 4 Visual Stat Bars */}
                <div className="md:col-span-5 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div
                        className="text-[10px] font-bold uppercase tracking-wider"
                        style={{color: ship.accentColor}}>
                        {ship.className} // {ship.role}
                      </div>
                      <h2 className="driftline-display text-lg sm:text-xl font-black text-slate-100 leading-tight truncate">
                        &ldquo;{effectiveShipName}&rdquo;
                      </h2>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded border font-black uppercase shrink-0 ${getDifficultyBadgeClass(
                        ship.difficulty,
                      )}`}>
                      {ship.difficulty}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                    <StatBar
                      label="Hull"
                      valueText={`${ship.stats.hull}`}
                      pct={(ship.stats.hull / 42) * 100}
                      color={ship.accentColor}
                    />
                    <StatBar
                      label="Shields"
                      valueText={`${ship.stats.shields} Layer${ship.stats.shields > 1 ? 's' : ''}`}
                      pct={(ship.stats.shields / 3) * 100}
                      color="#38bdf8"
                    />
                    <StatBar
                      label="Evasion"
                      valueText={`${ship.stats.evasion}%`}
                      pct={(ship.stats.evasion / 40) * 100}
                      color="#a78bfa"
                    />
                    <StatBar
                      label="Fuel Cap"
                      valueText={`${ship.stats.fuelCapacity}`}
                      pct={(ship.stats.fuelCapacity / 24) * 100}
                      color="#f59e0b"
                    />
                  </div>
                </div>
              </div>

              {/* Tessera Modular Cruiser Designer & 3 Saved Design Selector Bar */}
              {ship.id === 'tessera' && (
                <div
                  className="bg-[#0b131d] border rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2"
                  style={{borderColor: `${ship.accentColor}66`}}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-black uppercase text-slate-400">
                      DESIGNS:
                    </span>
                    {savedTesseraDesigns.map((d) => {
                      const isCur = d.id === activeTesseraDesign.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onSelectTesseraDesign(d)}
                          style={
                            isCur
                              ? {
                                  borderColor: ship.accentColor,
                                  color: ship.accentColor,
                                }
                              : undefined
                          }
                          className={`min-h-[36px] px-2.5 rounded border text-[10px] font-bold ${
                            isCur
                              ? 'bg-[#101c2a]'
                              : 'bg-[#070c12] border-slate-700 text-slate-300'
                          }`}>
                          {d.name}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={onOpenDesigner}
                    style={{backgroundColor: ship.accentColor}}
                    className="min-h-[40px] px-3.5 rounded-lg text-slate-950 font-black text-xs flex items-center gap-1.5 hover:brightness-110">
                    <Settings size={14} />
                    <span>DESIGN MODULAR CRUISER</span>
                  </button>
                </div>
              )}

              {/* Shardwing 3-Stance Variable-Geometry Preview Strip */}
              {ship.id === 'shardwing' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {SHIP_STANCE_ORDER.map((stId) => {
                    const st = SHIP_STANCES[stId];
                    return (
                      <div
                        key={stId}
                        className="bg-[#0b131d] border rounded-lg p-2 flex items-center gap-2"
                        style={{borderColor: `${st.accentColor}66`}}>
                        <ShardwingStanceBadgeSvg
                          stance={stId}
                          className="w-11 h-7 shrink-0"
                        />
                        <div className="min-w-0">
                          <div
                            className="text-[10px] font-black uppercase truncate"
                            style={{color: st.accentColor}}>
                            {st.name}
                          </div>
                          <div className="text-[9px] text-slate-300 leading-tight">
                            {st.summary}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tactical Systems & Traits Callout Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] leading-snug">
                {/* Weapon System, Hardpoints & Base Reactor Output */}
                <div className="bg-[#0b131d] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-1.5 text-[10px] uppercase tracking-wider font-black text-amber-300 flex-wrap">
                    <span className="flex items-center gap-1">
                      <Zap size={12} />
                      <span>WEAPON // {ship.weaponName}</span>
                    </span>
                    <span className="text-cyan-300">
                      PWR {getShipBaseReactorOutput(ship.id, ship.id === 'tessera' ? activeTesseraDesign : undefined)}
                    </span>
                  </div>
                    <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[9px] text-slate-400 font-bold">
                      HARDPOINTS:
                    </span>
                    {getBaseHardpointLayout(
                      ship.id,
                      ship.id === 'tessera' ? activeTesseraDesign : undefined,
                    ).sizes.map((sz, idx) => (
                      <span
                        key={idx}
                        className="px-1.5 py-0.2 rounded text-[9px] font-black text-slate-950"
                        style={{backgroundColor: HARDPOINT_SIZE_META[sz].color}}>
                        {HARDPOINT_SIZE_META[sz].short}
                      </span>
                    ))}
                    {ship.id === 'halcyon' && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-teal-400 text-slate-950">
                        2 DRONE BAYS · HOLD 6
                      </span>
                    )}
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold border border-slate-700 text-slate-300">
                      CARGO {getShipCargoCapacity(ship)}
                    </span>
                  </div>
                  <p className="text-slate-200">{ship.weaponSummary}</p>
                </div>

                {/* Special Ability / Abilities */}
                <div
                  className="bg-[#0b131d] border rounded-lg p-2.5 flex flex-col gap-1"
                  style={{borderColor: `${ship.accentColor}44`}}>
                  <div
                    className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-black"
                    style={{color: ship.accentColor}}>
                    <Sparkles size={12} />
                    <span>
                      SPECIAL ABILIT{ship.abilities.length > 1 ? 'IES' : 'Y'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {ship.abilities.map((ab) => (
                      <div key={ab.id} className="text-slate-200">
                        <span
                          className="font-bold mr-1"
                          style={{color: ship.accentColor}}>
                          {ab.name} (CD {ab.cooldown}t):
                        </span>
                        <span>{ab.summary}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Exploration Perk */}
                <div className="bg-[#0b131d] border border-emerald-500/35 rounded-lg p-2.5 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-black text-emerald-300">
                    <Shield size={12} />
                    <span>EXPLORATION PERK // {ship.explorationPerkName}</span>
                  </div>
                  <p className="text-slate-200">{ship.explorationPerkSummary}</p>
                </div>

                {/* Weakness & Starting Crew */}
                <div className="bg-[#0b131d] border border-rose-500/35 rounded-lg p-2.5 flex flex-col gap-1.5">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider font-black text-rose-300">
                      WEAKNESS // {ship.weaknessName}
                    </div>
                    <p className="text-slate-300 mt-0.5">{ship.weaknessSummary}</p>
                  </div>
                  <div className="pt-1 border-t border-slate-800/80 text-[10px] text-cyan-200">
                    <span className="font-bold text-slate-400 uppercase mr-1">
                      CREW ({ship.crewArchetypes.length}/{ship.stats.baseCrewCapacity} MAX):
                    </span>
                    {ship.crewSummary}
                  </div>
                </div>
              </div>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
