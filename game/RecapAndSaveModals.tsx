import {
  Activity,
  Clock,
  Home,
  Package,
  Play,
  RotateCw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import React, {useState} from 'react';
import {
  formatDuration,
  formatShareableRunSummary,
  GameMode,
  MetaProgressionState,
  RunRecapRecord,
  SectorSnapshot,
  TimelineCategory,
} from '../src/data/recapData';
import {
  exportRunSaveCode,
  exportRunSaveJson,
  importRunSaveText,
  ManualSlotNumber,
  SaveEnvelope,
  SaveSlotPreview,
  triggerJsonDownload,
} from '../src/utils/saveManager';
import {
  ModularPartBadges,
  ShipSpriteImg,
  TesseraHullShowcase,
} from './canvasRenderer';
import {CrewPortrait} from './CrewPortrait';
import {SKILL_LABELS} from './data';
import {ExpeditionState, SkillKey} from './types';

// ============================================================================
// SIMPLE RESPONSIVE SVG LINE CHART FOR SHIP HISTORY
// ============================================================================

function SectorMetricChart({
  title,
  color,
  snapshots,
  accessor,
  unit = '',
}: {
  title: string;
  color: string;
  snapshots: SectorSnapshot[];
  accessor: (s: SectorSnapshot) => number;
  unit?: string;
}) {
  const pts =
    snapshots.length > 0
      ? snapshots
      : [{sector: 1, phase: 'start' as const, hull: 0, maxHull: 1, crewCount: 0, scrap: 0, fuel: 0}];
  const vals = pts.map(accessor);
  const maxVal = Math.max(1, ...vals);
  const w = 220;
  const h = 70;
  const padX = 14;
  const padY = 12;

  const coords = vals.map((v, i) => {
    const x =
      pts.length === 1
        ? w / 2
        : padX + (i / (pts.length - 1)) * (w - padX * 2);
    const y = h - padY - (v / maxVal) * (h - padY * 2);
    return {x, y, v, label: `S${pts[i].sector}`};
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const latest = vals[vals.length - 1] ?? 0;

  return (
    <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2 flex flex-col gap-1">
      <div className="flex items-center justify-between text-[10px] font-bold">
        <span className="text-slate-400 uppercase">{title}</span>
        <span style={{color}}>
          {latest}
          {unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-16">
        <line
          x1={padX}
          y1={h - padY}
          x2={w - padX}
          y2={h - padY}
          stroke="#1e293b"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={padY}
          x2={w - padX}
          y2={padY}
          stroke="#1e293b"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke={color}
            strokeWidth="2"
            points={polyline}
          />
        )}
        {coords.map((c, idx) => (
          <circle key={idx} cx={c.x} cy={c.y} r="3" fill={color} />
        ))}
      </svg>
    </div>
  );
}

const TIMELINE_ICON: Record<TimelineCategory, {glyph: string; cls: string}> = {
  crew: {glyph: '♦', cls: 'text-emerald-300 border-emerald-500/40'},
  upgrade: {glyph: '▲', cls: 'text-cyan-300 border-cyan-500/40'},
  blueprint: {glyph: '⬢', cls: 'text-sky-300 border-sky-400/60'},
  story: {glyph: '❖', cls: 'text-violet-300 border-violet-400/50'},
  combat: {glyph: '⚔', cls: 'text-rose-300 border-rose-500/50'},
  danger: {glyph: '!', cls: 'text-amber-300 border-amber-500/50'},
  exit: {glyph: '◎', cls: 'text-amber-200 border-amber-400/60'},
  milestone: {glyph: '★', cls: 'text-emerald-200 border-emerald-400/60'},
  relic: {glyph: '◆', cls: 'text-amber-300 border-cyan-400/70'},
  event: {glyph: '•', cls: 'text-slate-300 border-slate-700'},
};

// ============================================================================
// 1. LOGBOOK RUN RECAP MODAL (5 CLEAN TABS, MOBILE & SHORT-LANDSCAPE FRIENDLY)
// ============================================================================

export function RunRecapModal({
  recap,
  meta,
  isArchiveView = false,
  onTryAgain,
  onReplaySeed,
  onSelectShip,
  onCloseArchive,
}: {
  recap: RunRecapRecord;
  meta: MetaProgressionState;
  isArchiveView?: boolean;
  onTryAgain?: () => void;
  onReplaySeed?: () => void;
  onSelectShip?: () => void;
  onCloseArchive?: () => void;
}) {
  const [tab, setTab] = useState<
    'summary' | 'timeline' | 'crew' | 'ship' | 'records'
  >('summary');
  const [expandedTlId, setExpandedTlId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isWin =
    recap.outcome === 'victory' ||
    recap.outcome === 'retired' ||
    recap.outcome === 'extended_loss';
  const borderCls = isWin ? 'border-emerald-400' : 'border-red-500/85';
  const modeRec = meta.records[recap.gameMode];

  // Group timeline by sector
  const timelineBySector = new Map<number, typeof recap.timeline>();
  for (const item of recap.timeline) {
    const arr = timelineBySector.get(item.sector) ?? [];
    arr.push(item);
    timelineBySector.set(item.sector, arr);
  }
  const sectorKeys = Array.from(timelineBySector.keys()).sort((a, b) => a - b);

  const handleCopySummary = async () => {
    const text = formatShareableRunSummary(recap);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-overlay-container=""
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/88 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div
        className={`m-auto w-full max-w-4xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 ${borderCls} rounded-xl p-3 sm:p-5 [@media(max-height:450px)]:p-2.5 flex flex-col gap-2.5 sm:gap-3 shadow-2xl font-mono`}>
        {/* Header + Primary Actions Always Reachable Above Fold */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-14 h-9 shrink-0 bg-[#070c12] border border-slate-700 rounded p-0.5 flex items-center justify-center [@media(max-height:450px)]:hidden">
              <ShipSpriteImg
                shipId={recap.shipId}
                modularDesign={recap.modularDesign}
                faceRight
                className="w-full h-full"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase">
                <span
                  className={`px-1.5 py-0.5 rounded border ${
                    isWin
                      ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                      : 'bg-red-950 border-red-400 text-red-200'
                  }`}>
                  {recap.outcomeLabel}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/50 text-cyan-200">
                  {recap.gameMode.toUpperCase()}
                </span>
                {recap.voyageDifficulty && (
                  <span
                    className={`px-1.5 py-0.5 rounded font-black ${
                      recap.voyageDifficulty === 'easy'
                        ? 'bg-emerald-500 text-slate-950'
                        : recap.voyageDifficulty === 'hard'
                          ? 'bg-amber-400 text-slate-950'
                          : recap.voyageDifficulty === 'advanced'
                            ? 'bg-rose-400 text-slate-950'
                            : 'bg-cyan-500 text-slate-950'
                    }`}>
                    {recap.voyageDifficulty.toUpperCase()}
                  </span>
                )}
                {recap.ironman && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black">
                    IRONMAN +25%
                  </span>
                )}
              </div>
              <h1 className="driftline-display text-lg sm:text-2xl [@media(max-height:450px)]:text-base font-black text-slate-100 leading-tight truncate mt-0.5">
                {recap.shipName}{' '}
                <span className="text-amber-300 text-sm sm:text-base">
                  · {recap.finalScore.toLocaleString()} PTS
                </span>
              </h1>
              {recap.captainName && (
                <div className="text-[10px] text-cyan-300 font-bold truncate">
                  Capt. {recap.captainName} · {recap.shipClass}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isArchiveView ? (
              <button
                type="button"
                autoFocus
                onClick={onCloseArchive}
                className="min-h-[44px] px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center gap-1">
                <X size={15} /> CLOSE RECAP
              </button>
            ) : (
              <>
                {onTryAgain && (
                  <button
                    type="button"
                    autoFocus
                    data-testid="start-button"
                    onClick={onTryAgain}
                    className={`min-h-[44px] px-4 rounded-lg font-black text-xs sm:text-sm flex items-center gap-1.5 ${
                      isWin
                        ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                        : 'bg-red-500 hover:bg-red-400 text-white'
                    }`}>
                    <RotateCw size={15} />
                    {isWin ? 'PLAY AGAIN' : 'TRY AGAIN'}
                  </button>
                )}
                {onReplaySeed && (
                  <button
                    type="button"
                    onClick={onReplaySeed}
                    className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-cyan-500/50 text-cyan-200 font-bold text-xs">
                    REPLAY SEED
                  </button>
                )}
                {onSelectShip && (
                  <button
                    type="button"
                    onClick={onSelectShip}
                    className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-amber-500/50 text-amber-200 font-bold text-xs">
                    SELECT SHIP
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* 5 Section Tabs */}
        <div className="w-full overflow-x-auto touch-auto">
          <div className="flex gap-1 min-w-[460px] bg-[#070c12] p-1 rounded-lg border border-slate-800">
            {(
              [
                {id: 'summary', label: 'A. SUMMARY'},
                {id: 'timeline', label: `B. TIMELINE (${recap.timeline.length})`},
                {id: 'crew', label: 'C. CREW & MEMORIAL'},
                {id: 'ship', label: 'D. SHIP & CHARTS'},
                {id: 'records', label: 'E. RECORDS & SHARE'},
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-1 min-h-[38px] px-2 rounded text-[10px] sm:text-[11px] font-black transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-900'
                }`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB A: VOYAGE SUMMARY & SCORE BREAKDOWN */}
        {tab === 'summary' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
            <div className="md:col-span-6 flex flex-col gap-2">
              {recap.defeatReason && !isWin && (
                <div className="rounded-lg bg-red-950/50 border border-red-500/60 px-3 py-2 text-red-100">
                  <strong>Cause of Loss:</strong> {recap.defeatReason}
                </div>
              )}
              {recap.newRecords.length > 0 && (
                <div className="rounded-lg bg-amber-950/45 border border-amber-400 px-3 py-2 text-amber-200 font-bold flex flex-wrap gap-1.5 items-center">
                  <Trophy size={14} className="text-amber-300" />
                  <span>NEW RECORD!</span>
                  {recap.newRecords.map((nr) => (
                    <span
                      key={nr}
                      className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                      {nr}
                    </span>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 bg-[#070c12] border border-slate-800 rounded-lg p-2.5 text-center">
                <div>
                  <div className="text-[9px] text-slate-400">SECTORS</div>
                  <div className="text-sm font-black text-cyan-300">
                    {recap.sectorsCharted} (S{recap.deepestSector})
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-400">SYSTEMS</div>
                  <div className="text-sm font-black text-emerald-300">
                    {recap.systemsExplored}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-400">WORMHOLES</div>
                  <div className="text-sm font-black text-amber-300">
                    {recap.wormholesMapped}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-400">JUMPS</div>
                  <div className="text-sm font-bold text-slate-100">
                    {recap.jumpsMade}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-400">BLUEPRINTS</div>
                  <div className="text-sm font-bold text-sky-300">
                    {recap.blueprintsFound}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-slate-400">PLAY TIME</div>
                  <div className="text-sm font-bold text-slate-100">
                    {formatDuration(recap.playTimeSeconds)}
                  </div>
                </div>
              </div>
              <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 text-[11px] text-slate-300 flex flex-wrap justify-between gap-2">
                {recap.captainName && (
                  <span>
                    Captain:{' '}
                    <strong className="text-cyan-200">{recap.captainName}</strong>
                  </span>
                )}
                <span>
                  Class: <strong className="text-cyan-200">{recap.shipClass}</strong>
                </span>
                <span>
                  Seed: <strong className="text-amber-300">{recap.seed}</strong>
                </span>
              </div>
            </div>

            {/* Score Breakdown */}
            <div className="md:col-span-6 bg-[#070c12] border border-slate-800 rounded-lg p-3 flex flex-col gap-1.5 text-[11px]">
              <div className="text-[10px] uppercase font-black text-amber-300 border-b border-slate-800 pb-1">
                FINAL SCORE BREAKDOWN
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Sectors Charted</span>
                <span className="text-cyan-200 font-bold">
                  +{recap.scoreBreakdown.sectorsPoints}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Systems &amp; Wormholes</span>
                <span className="text-cyan-200 font-bold">
                  +{recap.scoreBreakdown.systemsPoints + recap.scoreBreakdown.wormholesPoints}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Blueprints, Crew &amp; Events</span>
                <span className="text-emerald-300 font-bold">
                  +
                  {recap.scoreBreakdown.blueprintsPoints +
                    recap.scoreBreakdown.survivingCrewPoints +
                    recap.scoreBreakdown.eventsPoints}
                </span>
              </div>
              {(recap.scoreBreakdown.hackingPoints ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400">Relic Sites &amp; Vault Hacks</span>
                  <span className="text-amber-300 font-bold">
                    +{recap.scoreBreakdown.hackingPoints}
                  </span>
                </div>
              )}
              {(recap.scoreBreakdown.crewLossPenalty > 0 ||
                recap.scoreBreakdown.leftBehindPenalty > 0) && (
                <div className="flex justify-between text-rose-300">
                  <span>Crew Loss / Left-Behind Penalty</span>
                  <span className="font-bold">
                    -
                    {recap.scoreBreakdown.crewLossPenalty +
                      recap.scoreBreakdown.leftBehindPenalty}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-300">
                <span>Ship &amp; Depth Multipliers</span>
                <span className="font-bold">
                  ×{recap.scoreBreakdown.shipMultiplier} · ×
                  {recap.scoreBreakdown.depthMultiplier}
                </span>
              </div>
              {typeof recap.scoreBreakdown.difficultyMultiplier === 'number' &&
                recap.scoreBreakdown.difficultyMultiplier !== 1 && (
                  <div className="flex justify-between text-cyan-300">
                    <span>Voyage Difficulty Multiplier</span>
                    <span className="font-bold">
                      ×{recap.scoreBreakdown.difficultyMultiplier}
                    </span>
                  </div>
                )}
              {recap.scoreBreakdown.ironmanBonus > 0 && (
                <div className="flex justify-between text-amber-300 font-bold">
                  <span>Ironman Mode Bonus (+25%)</span>
                  <span>+{recap.scoreBreakdown.ironmanBonus}</span>
                </div>
              )}
              {recap.scoreBreakdown.endlessDestructionPenalty > 0 && (
                <div className="flex justify-between text-rose-300">
                  <span>Endless Hull-Loss Penalty (-10%)</span>
                  <span>-{recap.scoreBreakdown.endlessDestructionPenalty}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-800 pt-1.5 text-sm font-black text-amber-300">
                <span>FINAL SCORE</span>
                <span>{recap.finalScore.toLocaleString()}</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB B: EXPANDABLE VOYAGE TIMELINE GROUPED BY SECTOR */}
        {tab === 'timeline' && (
          <div className="flex flex-col gap-2.5 max-h-[340px] overflow-y-auto pr-1">
            {sectorKeys.length === 0 ? (
              <div className="text-xs text-slate-400 bg-[#070c12] border border-slate-800 rounded-lg p-3">
                No major logbook entries recorded during this voyage.
              </div>
            ) : (
              sectorKeys.map((sec) => (
                <div key={sec} className="flex flex-col gap-1">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-300 px-1">
                    SECTOR {sec}
                  </div>
                  {(timelineBySector.get(sec) ?? []).map((entry) => {
                    const icon = TIMELINE_ICON[entry.category] ?? TIMELINE_ICON.event;
                    const expanded = expandedTlId === entry.id;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() =>
                          setExpandedTlId(expanded ? null : entry.id)
                        }
                        className="w-full text-left bg-[#070c12] border border-slate-800 hover:border-cyan-500/50 rounded-lg px-2.5 py-2 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-5 h-5 rounded border text-[10px] font-black flex items-center justify-center shrink-0 ${icon.cls}`}>
                              {icon.glyph}
                            </span>
                            <span className="font-bold text-slate-100 truncate">
                              {entry.summary}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 shrink-0">
                            T{entry.turn} {expanded ? '▲' : '▼'}
                          </span>
                        </div>
                        {expanded && (
                          <div className="pl-7 text-[11px] text-slate-300 leading-relaxed border-t border-slate-800/80 pt-1.5">
                            <p>{entry.eventText}</p>
                            {entry.choiceMade && (
                              <div className="text-[10px] text-cyan-300 mt-1">
                                Choice: {entry.choiceMade}
                              </div>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB C: CREW MEMORIAL, ROSTER & AWARDS */}
        {tab === 'crew' && (
          <div className="flex flex-col gap-3 max-h-[340px] overflow-y-auto pr-1 text-xs">
            {/* Standout Crew Awards */}
            {recap.crewAwards.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {recap.crewAwards.map((aw) => (
                  <div
                    key={aw.title}
                    className="bg-[#070c12] border border-slate-800 rounded-lg p-2 flex flex-col gap-0.5">
                    <div
                      className="text-[9px] uppercase font-black"
                      style={{color: aw.accent}}>
                      ★ {aw.title}
                    </div>
                    <div className="text-xs font-black text-slate-100 truncate">
                      {aw.crewName}
                    </div>
                    <div className="text-[10px] text-slate-400 leading-tight">
                      {aw.detail}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Living Roster */}
            <div className="flex flex-col gap-1.5">
              <div className="text-[10px] uppercase font-black text-emerald-300">
                SURVIVING CREW ({recap.livingCrew.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {recap.livingCrew.map((m) => (
                  <div
                    key={m.id}
                    className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex items-start gap-2.5">
                    <CrewPortrait
                      species={m.species}
                      seed={m.portraitSeed}
                      hpPct={Math.round((m.hp / Math.max(1, m.maxHp)) * 100)}
                      stress={m.stress}
                      size={44}
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex justify-between gap-1">
                        <span className="flex items-center gap-1 min-w-0">
                          {m.isCaptain && (
                            <span
                              title="Ship Captain"
                              className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 text-[8px] font-black uppercase shrink-0">
                              CPT
                            </span>
                          )}
                          <span className="font-bold text-slate-100 truncate">
                            {m.name}
                          </span>
                        </span>
                        <span className="text-[10px] text-cyan-300 shrink-0">
                          XP {m.careerXp} · LOY {m.loyalty}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {m.species} · {m.background}
                      </div>
                      <div className="flex flex-wrap gap-1 text-[9px]">
                        {(Object.keys(SKILL_LABELS) as SkillKey[]).map((sk) => {
                          const s0 = m.startSkills[sk] ?? 1;
                          const s1 = m.endSkills[sk] ?? 1;
                          if (s1 <= 1 && s1 === s0) return null;
                          return (
                            <span
                              key={sk}
                              className="px-1.5 py-0.5 rounded bg-[#0b131d] border border-slate-800 text-slate-200">
                              {SKILL_LABELS[sk].slice(0, 3)}{' '}
                              {s1 > s0 ? (
                                <span className="text-emerald-300 font-bold">
                                  {s0}→{s1}
                                </span>
                              ) : (
                                s1
                              )}
                            </span>
                          );
                        })}
                      </div>
                      {m.achievements.length > 0 && (
                        <div className="text-[9px] text-amber-300">
                          ★ {m.achievements.join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Fallen Crew Memorial */}
            {recap.fallenCrew.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <div className="text-[10px] uppercase font-black text-rose-300">
                  FALLEN CREW MEMORIAL ({recap.fallenCrew.length})
                </div>
                {recap.fallenCrew.map((f) => (
                  <div
                    key={f.id}
                    className="bg-red-950/25 border border-red-800/60 rounded-lg p-2.5 flex items-center gap-2.5">
                    <CrewPortrait
                      species={f.species}
                      seed={f.portraitSeed}
                      alive={false}
                      size={40}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-red-200 flex items-center gap-1.5 flex-wrap">
                        {f.isCaptain && (
                          <span
                            title="Ship Captain"
                            className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 text-[8px] font-black uppercase shrink-0">
                            CPT
                          </span>
                        )}
                        <span>
                          {f.name} ({f.species}) — Sector {f.sector}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-300">
                        {f.causeOfDeath}
                      </div>
                      <div className="text-[10px] text-slate-400 italic">
                        &ldquo;{f.epitaph}&rdquo;
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Departed Crew */}
            {recap.departedCrew.length > 0 && (
              <div className="flex flex-col gap-1">
                <div className="text-[10px] uppercase font-black text-amber-300">
                  DEPARTED CREW ({recap.departedCrew.length})
                </div>
                {recap.departedCrew.map((d, idx) => (
                  <div
                    key={`${d.id}_${idx}`}
                    className="bg-[#070c12] border border-slate-800 rounded px-2.5 py-1.5 text-[11px] text-slate-300">
                    <strong className="text-slate-100">{d.name}</strong> ({d.reason.toUpperCase()}, S{d.sector}): {d.detail}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB D: SHIP HISTORY, UPGRADES & SVG LINE CHARTS */}
        {tab === 'ship' && (
          <div className="flex flex-col gap-3 max-h-[340px] overflow-y-auto pr-1 text-xs">
            {/* Vessel Hull Portrait & Modular Loadout Recap */}
            {recap.shipId === 'tessera' && recap.modularDesign ? (
              <TesseraHullShowcase
                design={recap.modularDesign}
                className="h-32 sm:h-36 shrink-0"
                allowToggle
                defaultView="hull"
              />
            ) : (
              <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex items-center gap-3">
                <div className="w-20 h-12 shrink-0 bg-[#0b131d] border border-slate-700 rounded p-1 flex items-center justify-center">
                  <ShipSpriteImg
                    shipId={recap.shipId}
                    modularDesign={recap.modularDesign}
                    faceRight
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-cyan-200 truncate">
                    {recap.shipName}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {recap.shipClass}
                  </div>
                </div>
              </div>
            )}

            {/* Start vs End Ship Stats + Cumulative Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1 text-[11px]">
                <div className="text-[10px] font-black uppercase text-cyan-300">
                  VESSEL START → END STATS
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Max Hull</span>
                  <span>
                    {recap.shipStartStats.hull} →{' '}
                    <strong className="text-cyan-200">{recap.shipEndStats.maxHull}</strong>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Shields</span>
                  <span>
                    {recap.shipStartStats.shields} →{' '}
                    <strong className="text-cyan-200">{recap.shipEndStats.shields}</strong>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Sensors</span>
                  <span>
                    Lv.{recap.shipStartStats.sensors} →{' '}
                    <strong className="text-cyan-200">Lv.{recap.shipEndStats.sensors}</strong>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Crew Capacity</span>
                  <span>
                    {recap.shipStartStats.crewCap} →{' '}
                    <strong className="text-cyan-200">{recap.shipEndStats.crewCap}</strong>
                  </span>
                </div>
              </div>

              <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1 text-[11px]">
                <div className="text-[10px] font-black uppercase text-amber-300">
                  VOYAGE CUMULATIVE TOTALS
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Hull Damage Taken</span>
                  <span className="text-rose-300 font-bold">
                    {recap.cumulativeTotals.damageTaken}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Hull Repaired</span>
                  <span className="text-emerald-300 font-bold">
                    {recap.cumulativeTotals.hullRepaired}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Fuel Spent</span>
                  <span className="text-amber-300 font-bold">
                    {recap.cumulativeTotals.fuelSpent}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Scrap Spent</span>
                  <span className="text-cyan-300 font-bold">
                    {recap.cumulativeTotals.scrapSpent}
                  </span>
                </div>
              </div>
            </div>

            {/* 4 Simple SVG Line Charts across Sectors */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <SectorMetricChart
                title="Hull"
                color="#22d3ee"
                snapshots={recap.sectorSnapshots}
                accessor={(s) => s.hull}
              />
              <SectorMetricChart
                title="Crew"
                color="#34d399"
                snapshots={recap.sectorSnapshots}
                accessor={(s) => s.crewCount}
              />
              <SectorMetricChart
                title="Scrap"
                color="#f59e0b"
                snapshots={recap.sectorSnapshots}
                accessor={(s) => s.scrap}
              />
              <SectorMetricChart
                title="Fuel"
                color="#c084fc"
                snapshots={recap.sectorSnapshots}
                accessor={(s) => s.fuel}
              />
            </div>

            {/* Chronological Upgrade Purchase Log */}
            <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-1">
              <div className="text-[10px] font-black uppercase text-emerald-300">
                UPGRADE &amp; REFIT LOG ({recap.upgradeHistory.length})
              </div>
              {recap.upgradeHistory.length === 0 ? (
                <div className="text-[11px] text-slate-400">
                  No system upgrades or drydock refits purchased.
                </div>
              ) : (
                recap.upgradeHistory.map((u, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-[11px] text-slate-200 border-b border-slate-800/60 last:border-0 py-0.5">
                    <span>
                      <span className="text-slate-500 mr-1.5">
                        S{u.sector}·T{u.turn}
                      </span>
                      {u.name} (Lv.{u.level})
                    </span>
                    <span className="text-amber-300 font-bold">-{u.cost}S</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB E: PERSONAL RECORDS & SHARE SUMMARY */}
        {tab === 'records' && (
          <div className="flex flex-col gap-3 text-xs">
            <div className="bg-[#070c12] border border-slate-800 rounded-lg p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-black text-amber-300">
                  PERSONAL RECORDS — {recap.gameMode.toUpperCase()} MODE
                </span>
                <span className="text-[10px] text-slate-400">
                  Runs: {modeRec.totalRuns} · Wins: {modeRec.victories}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="bg-[#0b131d] border border-slate-800 rounded p-2">
                  <div className="text-[9px] text-slate-400">HIGHEST SCORE</div>
                  <div className="text-sm font-black text-amber-300">
                    {modeRec.highestScore.toLocaleString()}
                  </div>
                  {recap.newRecords.includes('Highest Score') && (
                    <span className="text-[9px] font-black text-emerald-300">
                      NEW RECORD!
                    </span>
                  )}
                </div>
                <div className="bg-[#0b131d] border border-slate-800 rounded p-2">
                  <div className="text-[9px] text-slate-400">MOST SECTORS</div>
                  <div className="text-sm font-black text-cyan-300">
                    {modeRec.mostSectors}
                  </div>
                  {recap.newRecords.includes('Most Sectors Charted') && (
                    <span className="text-[9px] font-black text-emerald-300">
                      NEW RECORD!
                    </span>
                  )}
                </div>
                <div className="bg-[#0b131d] border border-slate-800 rounded p-2">
                  <div className="text-[9px] text-slate-400">FEWEST CREW LOST</div>
                  <div className="text-sm font-black text-emerald-300">
                    {modeRec.fewestCrewLost === null ? '—' : modeRec.fewestCrewLost}
                  </div>
                  {recap.newRecords.includes('Fewest Crew Lost') && (
                    <span className="text-[9px] font-black text-emerald-300">
                      NEW RECORD!
                    </span>
                  )}
                </div>
                <div className="bg-[#0b131d] border border-slate-800 rounded p-2">
                  <div className="text-[9px] text-slate-400">FASTEST EXIT</div>
                  <div className="text-sm font-black text-violet-300">
                    {modeRec.fastestExitJumps === null
                      ? '—'
                      : `${modeRec.fastestExitJumps} jumps`}
                  </div>
                  {recap.newRecords.includes('Fastest Exit Found') && (
                    <span className="text-[9px] font-black text-emerald-300">
                      NEW RECORD!
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-[#070c12] border border-cyan-500/40 rounded-lg p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-black text-cyan-300">
                  SHAREABLE LOGBOOK SUMMARY (INCLUDES SEED)
                </span>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="min-h-[40px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs">
                  {copied ? 'COPIED ✓' : 'COPY RUN SUMMARY'}
                </button>
              </div>
              <pre className="text-[10px] text-slate-300 whitespace-pre-wrap bg-[#0b131d] border border-slate-800 rounded p-2.5 overflow-x-auto">
                {formatShareableRunSummary(recap)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 2. CAPTAIN'S ARCHIVE MODAL (LAST 20 RUNS, SORTABLE BY DATE OR SCORE)
// ============================================================================

export function CaptainsArchiveModal({
  meta,
  onClose,
}: {
  meta: MetaProgressionState;
  onClose: () => void;
}) {
  const [sortBy, setSortBy] = useState<'date' | 'score'>('date');
  const [modeFilter, setModeFilter] = useState<'all' | GameMode>('all');
  const [viewingRecap, setViewingRecap] = useState<RunRecapRecord | null>(null);

  if (viewingRecap) {
    return (
      <RunRecapModal
        recap={viewingRecap}
        meta={meta}
        isArchiveView
        onCloseArchive={() => setViewingRecap(null)}
      />
    );
  }

  const filtered = (meta.runHistory ?? [])
    .filter((r) => modeFilter === 'all' || r.gameMode === modeFilter)
    .sort((a, b) =>
      sortBy === 'score' ? b.finalScore - a.finalScore : b.timestamp - a.timestamp,
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/85 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div className="m-auto w-full max-w-3xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-amber-400/75 rounded-xl p-3 sm:p-5 flex flex-col gap-3 shadow-2xl font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-amber-300 font-black">
              DRIFTLINE CAPTAIN&apos;S LOGBOOK // LAST 20 VOYAGES
            </div>
            <h2 className="driftline-display text-lg sm:text-2xl font-black text-slate-100">
              CAPTAIN&apos;S ARCHIVE ({meta.runHistory.length}/20)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-3 rounded-lg bg-[#101c2a] border border-amber-400/60 text-amber-200 font-bold text-xs flex items-center gap-1">
            <X size={15} /> CLOSE
          </button>
        </div>

        {/* Mode Personal Best Strip */}
        <div className="grid grid-cols-3 gap-2 text-[10px]">
          {(['standard', 'extended', 'endless'] as GameMode[]).map((m) => (
            <div
              key={m}
              className="bg-[#070c12] border border-slate-800 rounded-lg p-2">
              <div className="text-cyan-300 font-black uppercase">{m}</div>
              <div className="text-amber-300 font-bold">
                Best: {meta.records[m].highestScore.toLocaleString()} pts
              </div>
              <div className="text-slate-400">
                Max S{meta.records[m].mostSectors} · {meta.records[m].victories}/
                {meta.records[m].totalRuns} Wins
              </div>
            </div>
          ))}
        </div>

        {/* Sort & Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {(['all', 'standard', 'extended', 'endless'] as const).map((mf) => (
              <button
                key={mf}
                type="button"
                onClick={() => setModeFilter(mf)}
                className={`min-h-[36px] px-2.5 rounded border text-[10px] font-bold uppercase ${
                  modeFilter === mf
                    ? 'bg-cyan-400 text-slate-950 border-cyan-200 font-black'
                    : 'bg-[#070c12] border-slate-700 text-slate-300'
                }`}>
                {mf}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setSortBy('date')}
              className={`min-h-[36px] px-2.5 rounded border text-[10px] font-bold ${
                sortBy === 'date'
                  ? 'bg-amber-400 text-slate-950 border-amber-200 font-black'
                  : 'bg-[#070c12] border-slate-700 text-slate-300'
              }`}>
              Sort: Date
            </button>
            <button
              type="button"
              onClick={() => setSortBy('score')}
              className={`min-h-[36px] px-2.5 rounded border text-[10px] font-bold ${
                sortBy === 'score'
                  ? 'bg-amber-400 text-slate-950 border-amber-200 font-black'
                  : 'bg-[#070c12] border-slate-700 text-slate-300'
              }`}>
              Sort: Score
            </button>
          </div>
        </div>

        {/* Run List */}
        <div className="flex flex-col gap-2 max-h-[320px] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="bg-[#070c12] border border-slate-800 rounded-lg p-4 text-xs text-slate-400 text-center">
              No archived voyages yet. Complete or conclude an expedition to record it in the Captain&apos;s Archive!
            </div>
          ) : (
            filtered.map((run) => (
              <button
                key={run.id}
                type="button"
                onClick={() => setViewingRecap(run)}
                className="w-full min-h-[56px] bg-[#070c12] hover:bg-[#101c2a] border border-slate-800 hover:border-cyan-400/70 rounded-lg p-2.5 text-left flex flex-wrap items-center justify-between gap-2 transition-colors">
                <div className="w-12 h-8 shrink-0 bg-[#0b131d] border border-slate-800 rounded p-0.5 flex items-center justify-center">
                  <ShipSpriteImg
                    shipId={run.shipId}
                    modularDesign={run.modularDesign}
                    faceRight
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-black">
                    <span className="text-slate-100">{run.shipName}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/40 text-cyan-200 uppercase">
                      {run.gameMode}
                    </span>
                    {run.voyageDifficulty && (
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded font-black uppercase ${
                          run.voyageDifficulty === 'easy'
                            ? 'bg-emerald-500 text-slate-950'
                            : run.voyageDifficulty === 'hard'
                              ? 'bg-amber-400 text-slate-950'
                              : run.voyageDifficulty === 'advanced'
                                ? 'bg-rose-400 text-slate-950'
                                : 'bg-cyan-500 text-slate-950'
                        }`}>
                        {run.voyageDifficulty}
                      </span>
                    )}
                    {run.ironman && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black">
                        IRONMAN
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {run.captainName ? `Capt. ${run.captainName} · ` : ''}
                    {run.outcomeLabel} · S{run.deepestSector} ·{' '}
                    {new Date(run.timestamp).toLocaleDateString()} · Seed {run.seed}
                  </div>
                  {run.shipId === 'tessera' && run.modularDesign && (
                    <div className="mt-1">
                      <ModularPartBadges design={run.modularDesign} compact />
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-black text-amber-300">
                    {run.finalScore.toLocaleString()} PTS
                  </div>
                  <div className="text-[10px] text-cyan-300 font-bold">
                    VIEW RECAP →
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. SAVE & LOAD SLOTS MODAL (AUTOSAVE + 3 MANUAL SLOTS + EXPORT/IMPORT)
// ============================================================================

export function SaveLoadModal({
  activeExpedition,
  autosavePreview,
  manualSlots,
  onSaveToSlot,
  onLoadAutosave,
  onLoadSlot,
  onDeleteSlot,
  onImportRunSave,
  onClose,
}: {
  activeExpedition: ExpeditionState | null;
  autosavePreview: SaveSlotPreview | null;
  manualSlots: Record<ManualSlotNumber, SaveSlotPreview | null>;
  onSaveToSlot: (slot: ManualSlotNumber) => void;
  onLoadAutosave: () => void;
  onLoadSlot: (slot: ManualSlotNumber) => void;
  onDeleteSlot: (slot: ManualSlotNumber) => void;
  onImportRunSave: (env: SaveEnvelope) => void;
  onClose: () => void;
}) {
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] =
    useState<ManualSlotNumber | null>(null);

  const manualSaveBlockedReason = !activeExpedition
    ? 'Start a voyage to save into a manual slot.'
    : activeExpedition.ironman
      ? 'Manual saving & loading is disabled in IRONMAN MODE.'
      : activeExpedition.activeEncounter
        ? 'Cannot manual-save during active tactical combat.'
        : activeExpedition.activeEvent ||
            activeExpedition.activeShipyardChain ||
            activeExpedition.pendingRecruit
          ? 'Finish the current event before manual-saving.'
          : null;

  const manualLoadBlocked = Boolean(activeExpedition?.ironman);

  const handleCopyRunCode = async () => {
    if (!activeExpedition) return;
    const code = exportRunSaveCode(activeExpedition);
    try {
      await navigator.clipboard.writeText(code);
      setStatusMsg('Run Save code copied to clipboard!');
      setErrorMsg(null);
    } catch {
      setImportText(code);
      setStatusMsg('Run Save code placed in text box below.');
      setErrorMsg(null);
    }
  };

  const handleDownloadRunJson = () => {
    if (!activeExpedition) return;
    triggerJsonDownload(
      `driftline_run_s${activeExpedition.sector}_${activeExpedition.seed}.json`,
      exportRunSaveJson(activeExpedition),
    );
    setStatusMsg('Downloaded Run Save .JSON file!');
    setErrorMsg(null);
  };

  const handleImportRunClick = () => {
    const res = importRunSaveText(importText);
    if (!res.ok || !res.envelope) {
      setErrorMsg(res.error ?? 'Invalid Run Save data.');
      setStatusMsg(null);
      return;
    }
    onImportRunSave(res.envelope);
    setStatusMsg('Imported & loaded Run Save successfully!');
    setErrorMsg(null);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importRunSaveText(String(reader.result ?? ''));
      if (!res.ok || !res.envelope) {
        setErrorMsg(res.error ?? 'Invalid Run Save JSON file.');
        setStatusMsg(null);
      } else {
        onImportRunSave(res.envelope);
        setStatusMsg('Imported & loaded Run Save from file!');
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
      className="fixed inset-0 z-[65] bg-black/88 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div className="m-auto w-full max-w-2xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-cyan-400/75 rounded-xl p-4 sm:p-5 flex flex-col gap-3 shadow-2xl font-mono">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-cyan-400 font-black">
              VERSIONED SAVE TELEMETRY // V2
            </div>
            <h2 className="driftline-display text-lg font-black text-slate-100">
              SAVE &amp; LOAD SLOTS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs">
            CLOSE
          </button>
        </div>

        {manualSaveBlockedReason && (
          <div className="rounded-lg bg-amber-950/45 border border-amber-500/60 px-3 py-2 text-[11px] text-amber-200 font-bold">
            ⚠ {manualSaveBlockedReason}
          </div>
        )}

        {/* Autosave Card */}
        <div className="rounded-lg bg-[#070c12] border border-amber-400/50 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {autosavePreview && (
              <div className="w-12 h-8 shrink-0 bg-[#0b131d] border border-slate-700 rounded p-0.5 flex items-center justify-center">
                <ShipSpriteImg
                  shipId={autosavePreview.shipId}
                  faceRight
                  className="w-full h-full"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase text-amber-300">
                AUTOSAVE SLOT (AUTO-BACKUP ENABLED)
              </div>
              {autosavePreview ? (
                <div className="text-xs text-slate-200 mt-0.5">
                <strong>{autosavePreview.shipName}</strong>
                {autosavePreview.captainName
                  ? ` · Capt. ${autosavePreview.captainName}`
                  : ''}{' '}
                ({autosavePreview.gameMode.toUpperCase()}
                {autosavePreview.ironman ? ' · IRONMAN' : ''}) · S
                {autosavePreview.sector} · Crew {autosavePreview.crewCount} · Hull{' '}
                {autosavePreview.hull}/{autosavePreview.maxHull}
                <div className="text-[10px] text-slate-400">
                  Saved {new Date(autosavePreview.savedAt).toLocaleString()} ·{' '}
                  {formatDuration(autosavePreview.playTimeSeconds)}
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500">No active autosave.</div>
            )}
            </div>
          </div>
          {autosavePreview && (
            <button
              type="button"
              onClick={onLoadAutosave}
              className="min-h-[42px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shrink-0">
              LOAD AUTOSAVE
            </button>
          )}
        </div>

        {/* 3 Manual Save Slots */}
        <div className="flex flex-col gap-2">
          {([1, 2, 3] as ManualSlotNumber[]).map((slot) => {
            const prev = manualSlots[slot];
            return (
              <div
                key={slot}
                className="rounded-lg bg-[#070c12] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {prev && (
                    <div className="w-12 h-8 shrink-0 bg-[#0b131d] border border-slate-700 rounded p-0.5 flex items-center justify-center">
                      <ShipSpriteImg
                        shipId={prev.shipId}
                        faceRight
                        className="w-full h-full"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-black uppercase text-cyan-300">
                      MANUAL SLOT {slot}
                    </div>
                  {prev ? (
                    <div className="text-xs text-slate-200 mt-0.5">
                      <strong>{prev.shipName}</strong>
                      {prev.captainName ? ` · Capt. ${prev.captainName}` : ''} ·{' '}
                      {prev.shipClass} · {prev.gameMode.toUpperCase()} · Sector{' '}
                      {prev.sector} · Crew {prev.crewCount}
                      <div className="text-[10px] text-slate-400">
                        Play Time {formatDuration(prev.playTimeSeconds)} ·{' '}
                        {new Date(prev.savedAt).toLocaleString()}
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">Empty Slot</div>
                  )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={Boolean(manualSaveBlockedReason)}
                    onClick={() => {
                      onSaveToSlot(slot);
                      setStatusMsg(`Saved expedition to Manual Slot ${slot}!`);
                      setErrorMsg(null);
                    }}
                    className="min-h-[40px] px-2.5 rounded-lg bg-cyan-950 border border-cyan-400/70 hover:bg-cyan-900 text-cyan-100 font-bold text-[11px] disabled:opacity-35">
                    {prev ? 'OVERWRITE' : 'SAVE'}
                  </button>
                  {prev && (
                    <>
                      <button
                        type="button"
                        disabled={manualLoadBlocked}
                        onClick={() => onLoadSlot(slot)}
                        className="min-h-[40px] px-2.5 rounded-lg bg-emerald-950 border border-emerald-400/70 hover:bg-emerald-900 text-emerald-100 font-bold text-[11px] disabled:opacity-35">
                        LOAD
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSlot(slot)}
                        className="min-h-[40px] px-2.5 rounded-lg bg-rose-950/70 border border-rose-500/60 hover:bg-rose-900 text-rose-200 font-bold text-[11px]">
                        DEL
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Confirm Delete Inline Banner */}
        {confirmDeleteSlot !== null && (
          <div className="rounded-lg bg-red-950/70 border border-red-400 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-red-100 font-bold">
              Permanently delete Manual Slot {confirmDeleteSlot}?
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteSlot(null)}
                className="min-h-[38px] px-3 rounded bg-[#101c2a] border border-slate-600 text-slate-200 font-bold">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSlot(confirmDeleteSlot);
                  setStatusMsg(`Deleted Manual Slot ${confirmDeleteSlot}.`);
                  setConfirmDeleteSlot(null);
                }}
                className="min-h-[38px] px-3 rounded bg-red-500 text-white font-black">
                Confirm Delete
              </button>
            </div>
          </div>
        )}

        {/* Export / Import Run Save */}
        <div className="rounded-lg bg-[#070c12] border border-slate-800 p-3 flex flex-col gap-2">
          <div className="text-[10px] uppercase font-black text-cyan-300">
            EXPORT / IMPORT RUN SAVE
          </div>
          {activeExpedition && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyRunCode}
                className="min-h-[40px] px-2.5 rounded-lg bg-[#101c2a] border border-cyan-500/50 text-cyan-200 font-bold text-[11px]">
                ↑ Copy Run Save Code
              </button>
              <button
                type="button"
                onClick={handleDownloadRunJson}
                className="min-h-[40px] px-2.5 rounded-lg bg-[#101c2a] border border-cyan-500/50 text-cyan-200 font-bold text-[11px]">
                ↓ Download Run .JSON
              </button>
            </div>
          )}

          <textarea
            rows={2}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste DRFT-RUN2 save code or Run JSON here..."
            className="w-full bg-[#0b131d] border border-slate-700 focus:border-cyan-400 outline-none rounded p-2 text-[10px] text-slate-200"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleImportRunClick}
              className="flex-1 min-h-[40px] px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs">
              IMPORT &amp; LOAD RUN SAVE
            </button>
            <label className="min-h-[40px] px-3 rounded-lg bg-[#101c2a] border border-slate-600 text-slate-200 font-bold text-xs flex items-center justify-center cursor-pointer hover:border-cyan-400">
              <span>Upload .JSON</span>
              <input
                type="file"
                accept=".json,application/json,text/plain"
                onChange={handleUploadFile}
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

        <div className="rounded-lg bg-amber-950/35 border border-amber-500/40 px-3 py-2 text-[10px] text-amber-200 leading-snug">
          <strong>Browser Storage Notice:</strong> Local saves are stored in your browser. Clearing browser data deletes them—use Export Save for permanent backups.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. REUSABLE CONFIRMATION MODAL (NEW GAME OVERWRITE / RETIRE VOYAGE)
// ============================================================================

export function ConfirmActionModal({
  title,
  body,
  confirmLabel,
  confirmTone = 'amber',
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  confirmTone?: 'amber' | 'danger' | 'emerald';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const btnCls =
    confirmTone === 'danger'
      ? 'bg-red-500 hover:bg-red-400 text-white'
      : confirmTone === 'emerald'
        ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
        : 'bg-amber-400 hover:bg-amber-300 text-slate-950';

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-[75] bg-black/85 overflow-y-auto touch-auto flex flex-col items-center p-4">
      <div className="m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-amber-400/80 rounded-xl p-5 flex flex-col gap-3 shadow-2xl font-mono text-center">
        <h3 className="driftline-display text-lg font-black text-amber-300">
          {title}
        </h3>
        <p className="text-xs text-slate-200 leading-relaxed">{body}</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[46px] rounded-lg bg-[#101c2a] border border-slate-700 text-slate-200 font-bold text-xs">
            CANCEL
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            className={`min-h-[46px] rounded-lg font-black text-xs ${btnCls}`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function RecapIconsUnusedGuard() {
  return {Activity, Clock, Home, Package, Play, Shield, Sparkles, Star};
}
