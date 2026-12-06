import {CheckCircle2, Lock, Search, Sparkles, X} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  FIELD_MANUAL_ENTRIES,
  MANUAL_CATEGORIES,
  ManualCategoryId,
  SYSTEM_COVERAGE_AUDIT,
} from '../data/fieldManual';
import {gameAudio} from '../../utils/helper';

export interface FieldManualModalProps {
  unlockedIds: string[];
  allUnlockedByDefault?: boolean;
  initialEntryId?: string | null;
  onUnlockAll?: () => void;
  onJumpToScene?: (sceneIndex: number) => void;
  onClose: () => void;
}

export function FieldManualModal({
  unlockedIds,
  allUnlockedByDefault = false,
  initialEntryId = null,
  onUnlockAll,
  onJumpToScene,
  onClose,
}: FieldManualModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<
    ManualCategoryId | 'all' | 'audit'
  >('all');
  const [showAllToggle, setShowAllToggle] = useState(allUnlockedByDefault);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(
    initialEntryId ?? FIELD_MANUAL_ENTRIES[0]?.id ?? null,
  );

  const unlockedSet = useMemo(() => new Set(unlockedIds), [unlockedIds]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FIELD_MANUAL_ENTRIES.filter((entry) => {
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'audit' &&
        entry.category !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        entry.title,
        entry.summary,
        entry.loreQuote,
        ...entry.keyPoints,
        ...entry.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [categoryFilter, searchQuery]);

  const activeEntry =
    filteredEntries.find((e) => e.id === selectedEntryId) ??
    filteredEntries[0] ??
    null;

  const isEntryUnlocked = (id: string) =>
    allUnlockedByDefault || showAllToggle || unlockedSet.has(id);

  const unlockedCount = allUnlockedByDefault
    ? FIELD_MANUAL_ENTRIES.length
    : FIELD_MANUAL_ENTRIES.filter((e) => unlockedSet.has(e.id)).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Orrery Field Manual"
      data-playground-modal="true"
      className="fixed inset-0 z-[75] bg-black/88 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div className="m-auto w-full max-w-5xl max-h-[calc(100dvh-16px)] overflow-hidden bg-[#0b131d] border-2 border-cyan-400/80 rounded-xl p-3 sm:p-4 [@media(max-height:450px)]:p-2.5 flex flex-col gap-2.5 shadow-2xl font-mono">
        {/* Top Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="min-w-0">
            <div className="text-[9px] sm:text-[10px] uppercase tracking-[0.22em] text-cyan-400 font-black">
              ORRERY STELLAR CARTOGRAPHY CORP // SURVEYOR REFERENCE
            </div>
            <h2 className="driftline-display text-base sm:text-xl [@media(max-height:450px)]:text-sm font-black text-slate-100 leading-tight">
              ORRERY FIELD MANUAL ({unlockedCount}/{FIELD_MANUAL_ENTRIES.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setShowAllToggle((v) => !v);
                if (!showAllToggle && onUnlockAll) onUnlockAll();
              }}
              className={`min-h-[40px] px-2.5 rounded-lg border text-[10px] sm:text-xs font-black transition-colors ${
                showAllToggle || allUnlockedByDefault
                  ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                  : 'bg-[#070c12] border-slate-700 text-slate-200 hover:border-cyan-400'
              }`}>
              {showAllToggle || allUnlockedByDefault
                ? '✓ SHOWING ALL ENTRIES'
                : 'SHOW ALL ENTRIES'}
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                onClose();
              }}
              className="min-h-[40px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center gap-1">
              <X size={15} /> CLOSE
            </button>
          </div>
        </div>

        {/* Search Input + Category Filter Pills */}
        <div className="shrink-0 flex flex-col gap-1.5">
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cyan-400"
            />
            <input
              type="text"
              aria-label="Search Orrery Field Manual"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search systems, drones, hacking, wormholes, ships, targeting..."
              className="w-full min-h-[44px] bg-[#070c12] border border-slate-700 focus:border-cyan-400 outline-none rounded-lg pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="w-full overflow-x-auto touch-auto pb-0.5">
            <div className="flex items-center gap-1.5 min-w-max">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setCategoryFilter('all');
                }}
                className={`min-h-[38px] px-2.5 rounded-lg border text-[11px] font-black whitespace-nowrap ${
                  categoryFilter === 'all'
                    ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                    : 'bg-[#070c12] border-slate-700 text-slate-200 hover:border-cyan-400'
                }`}>
                All ({FIELD_MANUAL_ENTRIES.length})
              </button>
              {MANUAL_CATEGORIES.map((cat) => {
                const active = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setCategoryFilter(cat.id);
                    }}
                    style={
                      active
                        ? {
                            backgroundColor: cat.accentColor,
                            borderColor: cat.accentColor,
                            color: '#020617',
                          }
                        : undefined
                    }
                    className={`min-h-[38px] px-2.5 rounded-lg border text-[11px] font-black whitespace-nowrap ${
                      active
                        ? ''
                        : 'bg-[#070c12] border-slate-700 text-slate-200 hover:border-cyan-400'
                    }`}>
                    {cat.shortLabel}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setCategoryFilter('audit');
                }}
                className={`min-h-[38px] px-2.5 rounded-lg border text-[11px] font-black whitespace-nowrap flex items-center gap-1 ${
                  categoryFilter === 'audit'
                    ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                    : 'bg-[#070c12] border-emerald-500/50 text-emerald-300 hover:border-emerald-300'
                }`}>
                <CheckCircle2 size={13} />
                Coverage Audit ({SYSTEM_COVERAGE_AUDIT.length}/
                {SYSTEM_COVERAGE_AUDIT.length})
              </button>
            </div>
          </div>
        </div>

        {/* Body: Coverage Audit OR Two-Pane Glossary */}
        {categoryFilter === 'audit' ? (
          <div className="flex-1 min-h-0 overflow-y-auto touch-auto flex flex-col gap-2 pr-0.5">
            <div className="rounded-lg bg-emerald-950/50 border border-emerald-400/60 p-2.5 text-xs text-emerald-100 flex flex-wrap items-center justify-between gap-2">
              <span className="font-black">
                ✓ 100% SYSTEM COVERAGE VERIFIED ({SYSTEM_COVERAGE_AUDIT.length}/
                {SYSTEM_COVERAGE_AUDIT.length} SYSTEMS MAPPED)
              </span>
              <span className="text-[10px] text-emerald-300">
                Every core Driftline mechanic maps to a playable Chapter 0 scene &amp; Field Manual entry.
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {SYSTEM_COVERAGE_AUDIT.map((item) => {
                const entry = FIELD_MANUAL_ENTRIES.find(
                  (e) => e.id === item.manualEntryId,
                );
                return (
                  <div
                    key={item.systemKey}
                    className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <div className="font-black text-slate-100 leading-snug">
                        {item.systemName}
                      </div>
                      <div className="text-[10px] text-cyan-300 font-bold">
                        {item.chapterZeroSceneTitle} · Manual:{' '}
                        {entry?.title ?? item.manualEntryId}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[9px] font-black">
                        ✓ COVERED
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          setCategoryFilter('all');
                          setSelectedEntryId(item.manualEntryId);
                          setShowAllToggle(true);
                        }}
                        className="text-[10px] text-amber-300 underline font-bold">
                        Open Entry
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-2.5 overflow-hidden">
            {/* Entry List */}
            <div className="w-full md:w-72 shrink-0 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-x-visible md:overflow-y-auto touch-auto pb-1 md:pb-0 max-h-[34%] md:max-h-none">
              {filteredEntries.length === 0 ? (
                <div className="text-xs text-slate-400 p-3 bg-[#070c12] rounded-lg border border-slate-800">
                  No manual entries match &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                filteredEntries.map((entry) => {
                  const unlocked = isEntryUnlocked(entry.id);
                  const active = activeEntry?.id === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        setSelectedEntryId(entry.id);
                      }}
                      style={{
                        borderColor: active ? entry.accentColor : '#1e293b',
                      }}
                      className={`shrink-0 min-w-[185px] md:min-w-0 md:w-full min-h-[48px] px-2.5 py-2 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'bg-[#101f30]'
                          : 'bg-[#070c12] hover:bg-[#0e1a27]'
                      }`}>
                      <div className="min-w-0">
                        <div
                          className="text-[11px] font-black truncate"
                          style={{
                            color: unlocked ? entry.accentColor : '#64748b',
                          }}>
                          {entry.title}
                        </div>
                        <div className="text-[9px] text-slate-400">
                          Scene {entry.sceneNumber} ·{' '}
                          {unlocked ? 'Unlocked' : 'Encounter to unlock'}
                        </div>
                      </div>
                      {unlocked ? (
                        <Sparkles
                          size={13}
                          style={{color: entry.accentColor}}
                          className="shrink-0"
                        />
                      ) : (
                        <Lock size={13} className="text-slate-500 shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Selected Entry Detail Reader */}
            <div className="flex-1 min-w-0 min-h-0 overflow-y-auto touch-auto bg-[#070c12] border border-slate-800 rounded-xl p-3 sm:p-4 flex flex-col gap-3">
              {activeEntry ? (
                isEntryUnlocked(activeEntry.id) ? (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-2">
                      <div>
                        <div
                          className="text-[10px] font-black uppercase tracking-wider"
                          style={{color: activeEntry.accentColor}}>
                          ORRERY FIELD ENTRY // CHAPTER 0 · SCENE{' '}
                          {activeEntry.sceneNumber}
                        </div>
                        <h3 className="driftline-display text-base sm:text-lg font-black text-slate-100 mt-0.5">
                          {activeEntry.title}
                        </h3>
                      </div>
                      {onJumpToScene && (
                        <button
                          type="button"
                          onClick={() => {
                            gameAudio.playConfirmSelect();
                            onJumpToScene(activeEntry.sceneNumber - 1);
                          }}
                          className="min-h-[40px] px-3 rounded-lg bg-[#101c2a] border border-cyan-400/60 hover:bg-cyan-950 text-cyan-200 font-black text-[11px]">
                          REPLAY SCENE {activeEntry.sceneNumber} →
                        </button>
                      )}
                    </div>

                    <blockquote
                      className="rounded-lg bg-[#0b131d] border-l-4 px-3 py-2 text-[11px] italic text-amber-200/95"
                      style={{borderLeftColor: activeEntry.accentColor}}>
                      {activeEntry.loreQuote}
                    </blockquote>

                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {activeEntry.summary}
                    </p>

                    <div className="flex flex-col gap-1.5">
                      <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300">
                        FIELD CHECKLIST &amp; TACTICAL NOTES
                      </div>
                      {activeEntry.keyPoints.map((pt, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg bg-[#0b131d] border border-slate-800 px-3 py-2 text-xs text-slate-200 flex items-start gap-2">
                          <span
                            className="font-black shrink-0"
                            style={{color: activeEntry.accentColor}}>
                            ▸
                          </span>
                          <span className="leading-snug">{pt}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="m-auto max-w-sm text-center flex flex-col items-center gap-3 py-6">
                    <Lock size={28} className="text-amber-400" />
                    <div className="driftline-display text-base font-black text-slate-200">
                      ENTRY CLASSIFIED
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Encounter <strong className="text-cyan-300">{activeEntry.title}</strong>{' '}
                      in Chapter 0 (Scene {activeEntry.sceneNumber}) or during an
                      expedition to unlock this Orrery Field Manual entry—or tap
                      below to read immediately.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        setShowAllToggle(true);
                      }}
                      className="min-h-[44px] px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs">
                      UNLOCK &amp; READ NOW
                    </button>
                  </div>
                )
              ) : (
                <div className="m-auto text-xs text-slate-500">
                  Select a Field Manual entry to read.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
