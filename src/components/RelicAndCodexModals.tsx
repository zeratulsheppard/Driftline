import {Shield, Sparkles, X, Zap} from 'lucide-react';
import React, {useState} from 'react';
import {CrewPortrait} from '../../game/CrewPortrait';
import {
  findAvailableDroneByRole,
  getReactorBreakdown,
} from '../../game/reactorAndWeapons';
import {
  getBestDefaultHacker,
  getEffectiveGuardianThreshold,
} from '../../game/relicAndHacking';
import {DroneArt} from './ShipAndDroneAssets';
import {ExpeditionState, ShipId} from '../../game/types';
import {PERSONALITY_TRAITS} from '../data/crew';
import {
  ActiveHackState,
  CIPHER_BUFFER_TIERS,
  computeHackStatsForCrew,
  CONTAINER_DIFFICULTY_SPECS,
  ContainerDifficulty,
  createActiveHackState,
  createInitialHackingHardware,
  getShipBaseHackProfile,
  HACK_UTILITIES,
  HACK_UTILITY_LIST,
  HackUtilityId,
  SIGNAL_SPIKE_TIERS,
} from '../data/hacking';
import {
  getLoreEntry,
  LORE_CATEGORY_META,
  LORE_CODEX_ENTRIES,
  LoreCategory,
} from '../data/loreCodex';
import {RELIC_SITE_TYPES} from '../data/relicSites';
import {getShipBlueprint} from '../data/ships';
import {HackingMinigame} from './HackingMinigame';

// ============================================================================
// 1. RELIC SITE ARRIVAL & CONTAINER SELECTION CONSOLE
// ============================================================================

export function RelicSiteConsoleModal({
  exp,
  onSelectHacker,
  onToggleHackingPower,
  onSelectPreloadedUtility,
  onLaunchHack,
  onClose,
}: {
  exp: ExpeditionState;
  onSelectHacker: (crewId: string) => void;
  onToggleHackingPower: (system: 'signal_spike' | 'cipher_buffer') => void;
  onSelectPreloadedUtility: (utilId: HackUtilityId) => void;
  onLaunchHack: (containerId: string, deployHackingDrone?: boolean) => void;
  onClose: () => void;
}) {
  const [armHackingDrone, setArmHackingDrone] = useState(true);
  if (
    !exp.activeRelicSiteNodeId ||
    exp.activeHack ||
    exp.pendingRelicOutcome ||
    exp.activeEncounter
  ) {
    return null;
  }

  const node = exp.map.nodes.find((n) => n.id === exp.activeRelicSiteNodeId);
  const site = node?.relicSite;
  if (!node || !site || !site.discovered) return null;

  const siteDef = RELIC_SITE_TYPES[site.siteType];
  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const shipHack = getShipBaseHackProfile(exp.shipId, exp.modularDesign);
  const livingCrew = exp.crew.filter((c) => c.alive);
  const activeHacker = getBestDefaultHacker(exp);
  const hackStats = computeHackStatsForCrew(exp, activeHacker);
  const hw = exp.hacking ?? createInitialHackingHardware();
  const bd = getReactorBreakdown(exp);

  const guardianThresh = getEffectiveGuardianThreshold(exp, site);
  const attemptsLeftBeforeAlert = Math.max(0, guardianThresh - site.attemptsMade);
  const spikePowered = (exp.powerAllocation?.signal_spike ?? 0) >= 1;
  const bufferPowered = (exp.powerAllocation?.cipher_buffer ?? 0) >= 1;
  const hackingDrone = findAvailableDroneByRole(exp, 'hacking');
  const salvageDrone = findAvailableDroneByRole(exp, 'salvage');
  const canLaunchWithHackingDrone = Boolean(
    hackingDrone && exp.resources.droneParts >= 1,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-40 bg-black/85 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div
        className="m-auto w-full max-w-4xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 rounded-xl p-3.5 sm:p-5 [@media(max-height:450px)]:p-2.5 flex flex-col gap-3 shadow-2xl font-mono"
        style={{borderColor: `${siteDef.accentColor}cc`}}>
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="px-2 py-0.5 rounded text-[10px] font-black text-slate-950"
                style={{backgroundColor: siteDef.accentColor}}>
                ◆ {siteDef.shortName}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#070c12] border border-emerald-500/45 text-emerald-300 text-[10px] font-bold">
                0 SUPPLIES COST
              </span>
              {site.guardiansActive && !site.guardiansDefeated && (
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-black ${
                    attemptsLeftBeforeAlert <= 1
                      ? 'bg-red-950/90 border-red-400 text-red-200 animate-pulse'
                      : 'bg-amber-950/70 border-amber-400/70 text-amber-200'
                  }`}>
                  GUARDIAN ALERT IN {attemptsLeftBeforeAlert} ATTEMPT
                  {attemptsLeftBeforeAlert === 1 ? '' : 'S'}
                  {shipHack.extraSafeContainerAttempts > 0 ? ' (WRAITH +1)' : ''}
                </span>
              )}
              {site.guardiansDefeated && (
                <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-400 text-emerald-200 text-[10px] font-black">
                  ✓ GUARDIANS CLEARED
                </span>
              )}
              {!site.guardiansActive && (
                <span className="px-2 py-0.5 rounded bg-cyan-950/70 border border-cyan-500/50 text-cyan-200 text-[10px] font-bold">
                  NO ACTIVE GUARDIANS
                </span>
              )}
            </div>
            <h2 className="driftline-display text-lg sm:text-xl font-black text-slate-100 mt-1">
              {siteDef.name} — {node.name}
            </h2>
            <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
              {siteDef.introText}
            </p>
            <div className="text-[10px] text-amber-300/95 font-semibold mt-1">
              Loot Profile: {siteDef.lootFocus}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-3 rounded-lg bg-[#101c2a] border border-slate-600 hover:border-cyan-400 text-slate-200 font-bold text-xs flex items-center gap-1 shrink-0">
            <X size={15} /> DEPART
          </button>
        </div>

        {/* Row 2: Crew Hacker Picker + Inline Intrusion Suite Power & Hardware Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          {/* Crew Hacker Picker */}
          <div className="lg:col-span-7 bg-[#070c12] border border-cyan-500/40 rounded-lg p-2.5 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-[10px] font-black uppercase text-cyan-300">
                SELECT CREW HACKER (SCIENCE &amp; TRAITS)
              </span>
              <span className="text-[10px] text-slate-400">
                {ship.name}: Base {hackStats.shipBasePower} PWR / {hackStats.shipBaseIntegrity} INT
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {livingCrew.map((member) => {
                const isSel = activeHacker?.id === member.id;
                const mStats = computeHackStatsForCrew(exp, member);
                const stressed = member.stress >= 65;
                const hasMethodical = member.personalityTraits?.includes('methodical');
                const hasReckless = member.personalityTraits?.includes('reckless');
                const hasHacking = member.traits?.some((t) => t.id === 'hacking');

                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onSelectHacker(member.id)}
                    className={`min-h-[54px] text-left p-2 rounded-lg border flex items-center gap-2 transition-colors ${
                      isSel
                        ? 'bg-cyan-950/45 border-cyan-400'
                        : 'bg-[#0b131d] border-slate-800 hover:border-slate-600'
                    }`}>
                    <CrewPortrait
                      species={member.species}
                      seed={member.portraitSeed}
                      hpPct={Math.round((member.hp / member.maxHp) * 100)}
                      stress={member.stress}
                      size={38}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-black text-slate-100 truncate">
                          {member.name}
                        </span>
                        <span className="text-[10px] font-black text-cyan-300 shrink-0">
                          SCI {member.skills.science}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 text-[9px] mt-0.5">
                        <span className="text-amber-300 font-bold">
                          PWR {mStats.totalPower}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-emerald-300 font-bold">
                          INT {mStats.totalIntegrity}
                        </span>
                        {hasHacking && (
                          <span className="px-1 rounded bg-emerald-950 text-emerald-200 border border-emerald-500/40 font-bold">
                            ★ HACK
                          </span>
                        )}
                        {hasMethodical && (
                          <span className="px-1 rounded bg-cyan-950 text-cyan-200 border border-cyan-500/40 font-bold">
                            MTH
                          </span>
                        )}
                        {hasReckless && (
                          <span className="px-1 rounded bg-rose-950 text-rose-200 border border-rose-500/40 font-bold">
                            RCK
                          </span>
                        )}
                        {stressed && (
                          <span className="px-1 rounded bg-red-950 text-red-200 border border-red-500 font-black">
                            STR {member.stress}%!
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {hackStats.notes.length > 0 && (
              <div className="text-[10px] text-cyan-200/90 bg-[#0b131d] border border-slate-800 rounded px-2 py-1">
                Active Modifiers: {hackStats.notes.join(' · ')}
              </div>
            )}
          </div>

          {/* Inline Intrusion Power & Hardware Summary */}
          <div className="lg:col-span-5 bg-[#070c12] border border-amber-500/40 rounded-lg p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-black uppercase text-amber-300 flex items-center gap-1">
                <Zap size={12} />
                INTRUSION SUITE POWER
              </span>
              <span className="text-[10px] font-bold text-cyan-200">
                FREE PWR: {bd.availablePower} (WPN {exp.powerAllocation.weapons})
              </span>
            </div>

            {/* Live Computed Breach Daemon Summary Box */}
            <div className="grid grid-cols-3 gap-1.5 bg-[#0b131d] border border-slate-800 rounded-lg p-2 text-center">
              <div>
                <div className="text-[9px] text-slate-400">BREACH PWR</div>
                <div className="text-base font-black text-cyan-300">
                  {hackStats.totalPower}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-slate-400">INTEGRITY</div>
                <div className="text-base font-black text-emerald-300">
                  {hackStats.totalIntegrity}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-slate-400">UTIL SLOTS</div>
                <div className="text-base font-black text-amber-300">
                  {hackStats.maxUtilitySlots}
                </div>
              </div>
            </div>

            {/* Quick-Power Toggles for Signal Spike & Cipher Buffer (auto-borrows 1 PWR from Weapons outside combat!) */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={hw.signalSpikeTier <= 0}
                onClick={() => onToggleHackingPower('signal_spike')}
                className={`min-h-[42px] px-2 py-1 rounded border text-left transition-colors disabled:opacity-40 ${
                  spikePowered
                    ? 'bg-amber-400 border-amber-200 text-slate-950'
                    : 'bg-[#0b131d] border-amber-500/50 text-amber-200 hover:bg-amber-950/50'
                }`}>
                <div className="text-[10px] font-black">
                  {hw.signalSpikeTier > 0
                    ? `SIGNAL SPIKE Mk ${hw.signalSpikeTier === 3 ? 'III' : hw.signalSpikeTier === 2 ? 'II' : 'I'}`
                    : 'NO SIGNAL SPIKE'}
                </div>
                <div className="text-[9px] font-bold opacity-85">
                  {hw.signalSpikeTier > 0
                    ? spikePowered
                      ? `ON (+${SIGNAL_SPIKE_TIERS[hw.signalSpikeTier as 1 | 2 | 3].powerBonus} PWR · 1P)`
                      : 'OFF — Tap to power (1P)'
                    : 'Buy at Stations'}
                </div>
              </button>

              <button
                type="button"
                disabled={hw.cipherBufferTier <= 0}
                onClick={() => onToggleHackingPower('cipher_buffer')}
                className={`min-h-[42px] px-2 py-1 rounded border text-left transition-colors disabled:opacity-40 ${
                  bufferPowered
                    ? 'bg-violet-400 border-violet-200 text-slate-950'
                    : 'bg-[#0b131d] border-violet-500/50 text-violet-200 hover:bg-violet-950/50'
                }`}>
                <div className="text-[10px] font-black">
                  {hw.cipherBufferTier > 0
                    ? `CIPHER BUF Mk ${hw.cipherBufferTier === 3 ? 'III' : hw.cipherBufferTier === 2 ? 'II' : 'I'}`
                    : 'NO CIPHER BUFFER'}
                </div>
                <div className="text-[9px] font-bold opacity-85">
                  {hw.cipherBufferTier > 0
                    ? bufferPowered
                      ? `ON (+${CIPHER_BUFFER_TIERS[hw.cipherBufferTier as 1 | 2 | 3].integrityBonus} INT · 1P)`
                      : 'OFF — Tap to power (1P)'
                    : 'Buy at Stations'}
                </div>
              </button>
            </div>

            {/* Utility Preloader & Ancient Decryption Key Badges */}
            {hw.hasUtilityPreloader && (
              <div className="flex flex-wrap items-center justify-between gap-1 bg-[#0b131d] border border-cyan-500/40 rounded px-2 py-1 text-[10px]">
                <span className="text-cyan-300 font-bold">
                  PRELOADER ({hw.preloaderCharges}/2):
                </span>
                <select
                  aria-label="Preloaded Utility"
                  value={hw.preloadedUtility ?? 'phase_shell'}
                  onChange={(e) =>
                    onSelectPreloadedUtility(e.target.value as HackUtilityId)
                  }
                  className="bg-[#070c12] border border-slate-700 text-amber-200 rounded px-1.5 py-0.5 text-[10px] font-bold">
                  {HACK_UTILITY_LIST.map((u) => (
                    <option key={u} value={u}>
                      {HACK_UTILITIES[u].name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Hacking Drone & Salvage Drone Synergy Strip */}
            {hackingDrone && (
              <div className="flex items-center justify-between gap-2 bg-[#141106] border border-yellow-400/70 rounded-lg px-2 py-1.5 text-[10px]">
                <div className="flex items-center gap-2 min-w-0">
                  <DroneArt
                    droneId="hacking_drone"
                    tier={hackingDrone.instance.tier}
                    state={canLaunchWithHackingDrone && armHackingDrone ? 'active' : 'docked'}
                    className="w-8 h-8 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-black text-yellow-300 truncate">
                      HACKING DRONE READY (+1 Node/Turn)
                    </div>
                    <div className="text-[9px] text-slate-300">
                      Costs 1 Drone Part ({exp.resources.droneParts} avail.)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canLaunchWithHackingDrone}
                  onClick={() => setArmHackingDrone((v) => !v)}
                  className={`min-h-[34px] px-2 rounded border font-black text-[9px] shrink-0 disabled:opacity-40 ${
                    canLaunchWithHackingDrone && armHackingDrone
                      ? 'bg-yellow-400 text-slate-950 border-yellow-200'
                      : 'bg-[#0b131d] border-slate-700 text-slate-300'
                  }`}>
                  {canLaunchWithHackingDrone && armHackingDrone ? 'ARMED ✓' : 'OFF'}
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-1 text-[9px]">
              <span className="px-1.5 py-0.5 rounded bg-[#0b131d] border border-slate-700 text-cyan-200">
                {shipHack.perkLabel}
              </span>
              {salvageDrone && (
                <span className="px-1.5 py-0.5 rounded bg-orange-950/80 border border-orange-400 text-orange-200 font-black">
                  ★ SALVAGE DRONE: +1 BONUS LOOT PER VAULT!
                </span>
              )}
              {hw.hasAncientDecryptionKey && (
                <span className="px-1.5 py-0.5 rounded bg-violet-950 border border-violet-400 text-violet-200 font-black">
                  ★ ANCIENT DECRYPTION KEY ACTIVE (½ Ancient Core &amp; Sentinels)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Row 3: 2-6 Sealed Relic Containers Grid */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[10px] uppercase font-black text-slate-300">
            <span>
              SEALED CONTAINERS ({site.containers.filter((c) => c.status === 'locked').length}{' '}
              REMAINING / {site.containers.length} TOTAL)
            </span>
            <span className="text-cyan-300">
              Any ship may attempt any difficulty!
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {site.containers.map((container) => {
              const spec = CONTAINER_DIFFICULTY_SPECS[container.difficulty];
              const pwrOk = hackStats.totalPower >= spec.recPower;
              const intOk = hackStats.totalIntegrity >= spec.recIntegrity;
              const isLocked = container.status === 'locked';
              const isCracked = container.status === 'cracked';

              return (
                <div
                  key={container.id}
                  className={`rounded-lg border p-3 flex flex-col gap-2 ${
                    isCracked
                      ? 'bg-emerald-950/25 border-emerald-500/50 opacity-75'
                      : !isLocked
                        ? 'bg-red-950/25 border-red-900/60 opacity-65'
                        : 'bg-[#070c12] border-slate-700/95'
                  }`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className="inline-block px-1.5 py-0.5 rounded text-[9px] font-black text-slate-950"
                        style={{backgroundColor: spec.badgeColor}}>
                        {spec.label}
                      </span>
                      <div className="text-xs sm:text-sm font-black text-slate-100 mt-1 leading-tight">
                        {container.name}
                      </div>
                    </div>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-black border shrink-0 ${
                        isCracked
                          ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                          : !isLocked
                            ? 'bg-red-950 border-red-500 text-red-200'
                            : 'bg-cyan-950/70 border-cyan-500/50 text-cyan-200'
                      }`}>
                      {isCracked ? 'CRACKED ✓' : !isLocked ? 'SEALED' : 'LOCKED'}
                    </span>
                  </div>

                  {/* Recommended vs Current Breach Power & Integrity */}
                  <div className="bg-[#0b131d] border border-slate-800 rounded p-2 text-[10px] flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Rec. Power:</span>
                      <span>
                        <strong className="text-slate-200">{spec.recPower}</strong>{' '}
                        <span
                          className={
                            pwrOk
                              ? 'text-emerald-300 font-bold'
                              : 'text-amber-300 font-bold'
                          }>
                          (Yours: {hackStats.totalPower})
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Rec. Integrity:</span>
                      <span>
                        <strong className="text-slate-200">{spec.recIntegrity}</strong>{' '}
                        <span
                          className={
                            intOk
                              ? 'text-emerald-300 font-bold'
                              : 'text-amber-300 font-bold'
                          }>
                          (Yours: {hackStats.totalIntegrity})
                        </span>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!isLocked}
                    onClick={() =>
                      onLaunchHack(
                        container.id,
                        Boolean(canLaunchWithHackingDrone && armHackingDrone),
                      )
                    }
                    style={
                      isLocked
                        ? {backgroundColor: spec.badgeColor}
                        : undefined
                    }
                    className="mt-auto min-h-[44px] px-3 rounded-lg font-black text-xs text-slate-950 bg-slate-800 hover:brightness-110 disabled:opacity-45 disabled:text-slate-400">
                    {isLocked
                      ? `HACK ${spec.label} CONTAINER →`
                      : isCracked
                        ? 'VAULT LOOTED ✓'
                        : 'SEALED [FAILED]'}
                  </button>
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
// 2. RELIC HACK LOOT REVEAL / FAILURE OUTCOME MODAL
// ============================================================================

export function RelicOutcomeModal({
  exp,
  onClose,
}: {
  exp: ExpeditionState;
  onClose: () => void;
}) {
  const outcome = exp.pendingRelicOutcome;
  if (!outcome) return null;
  const spec = CONTAINER_DIFFICULTY_SPECS[outcome.difficulty];
  const loreEntry = outcome.loreEntryId ? getLoreEntry(outcome.loreEntryId) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/88 overflow-y-auto touch-auto flex flex-col items-center p-3">
      <div
        className={`m-auto w-full max-w-lg max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#0b131d] border-2 rounded-xl p-5 [@media(max-height:450px)]:p-3 flex flex-col gap-3 shadow-2xl font-mono ${
          outcome.succeeded ? 'border-emerald-400' : 'border-red-500'
        }`}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <div
              className={`text-[10px] uppercase tracking-widest font-black ${
                outcome.succeeded ? 'text-emerald-300' : 'text-red-400'
              }`}>
              {outcome.succeeded
                ? `✓ ${spec.label} VAULT CRACKED // ${outcome.hackerName}`
                : `✖ INTRUSION FAILED // ${outcome.hackerName}`}
            </div>
            <h2 className="driftline-display text-lg sm:text-xl font-black text-slate-100">
              {outcome.containerName}
            </h2>
          </div>
          <Sparkles
            size={22}
            className={outcome.succeeded ? 'text-amber-300' : 'text-red-400'}
          />
        </div>

        <p className="text-xs text-slate-200 leading-relaxed bg-[#070c12] border border-slate-800 rounded-lg p-3">
          {outcome.summaryText}
        </p>

        {/* Recovered Loot Chips / Consequence Chips */}
        <div className="flex flex-wrap gap-1.5">
          {outcome.lootChips.map((chip, i) => (
            <span
              key={i}
              className={`px-2 py-1 rounded text-[11px] font-bold border ${
                outcome.succeeded
                  ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                  : 'bg-red-950/45 border-red-500/50 text-red-200'
              }`}>
              {chip}
            </span>
          ))}
        </div>

        {/* Lore Codex Discovery Preview */}
        {loreEntry && (
          <div className="rounded-lg bg-[#070c12] border border-cyan-400/70 p-3 flex flex-col gap-1">
            <div className="text-[10px] font-black uppercase text-cyan-300">
              ★ NEW LORE CODEX ENTRY ARCHIVED [{loreEntry.code}]
            </div>
            <div className="text-xs font-black text-amber-200">
              {loreEntry.title}
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {loreEntry.body}
            </p>
          </div>
        )}

        {outcome.triggeredGuardian && (
          <div className="rounded-lg bg-red-950/75 border border-red-400 p-2.5 text-xs text-red-100 font-black animate-pulse">
            ⚠ SITE GUARDIANS ACTIVATED! Hostile contacts are closing on your hull!
          </div>
        )}

        <button
          type="button"
          autoFocus
          onClick={onClose}
          className={`w-full min-h-[48px] rounded-lg font-black text-sm ${
            outcome.triggeredGuardian
              ? 'bg-red-500 hover:bg-red-400 text-white'
              : outcome.succeeded
                ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
          }`}>
          {outcome.triggeredGuardian
            ? 'ENGAGE RELIC GUARDIANS →'
            : 'RETURN TO RELIC SITE CONSOLE →'}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 3. MAIN MENU "PRACTICE HACK" SANDBOX MODAL
// ============================================================================

const PRACTICE_PROFILES: Array<{
  id: string;
  label: string;
  shipId: ShipId;
  power: number;
  integrity: number;
  maxSlots: number;
  randomUtil: boolean;
  revealDef: boolean;
  ancientKey: boolean;
}> = [
  {
    id: 'specter',
    label: 'Specter Stock (25 PWR / 60 INT + 1 Util)',
    shipId: 'specter',
    power: 25,
    integrity: 60,
    maxSlots: 3,
    randomUtil: true,
    revealDef: false,
    ancientKey: false,
  },
  {
    id: 'lancer',
    label: 'Lancer + Sci 2 (26 PWR / 60 INT)',
    shipId: 'lancer',
    power: 26,
    integrity: 60,
    maxSlots: 3,
    randomUtil: false,
    revealDef: false,
    ancientKey: false,
  },
  {
    id: 'upgraded',
    label: 'Upgraded Cruiser (42 PWR / 95 INT / 5 Slots)',
    shipId: 'bulwark',
    power: 42,
    integrity: 95,
    maxSlots: 5,
    randomUtil: true,
    revealDef: true,
    ancientKey: true,
  },
];

export function PracticeHackModal({onClose}: {onClose: () => void}) {
  const [difficulty, setDifficulty] = useState<ContainerDifficulty>('medium');
  const [profileId, setProfileId] = useState<string>('specter');
  const [practiceHack, setPracticeHack] = useState<ActiveHackState | null>(null);

  const launchPractice = (diff: ContainerDifficulty, profId: string) => {
    const prof =
      PRACTICE_PROFILES.find((p) => p.id === profId) ?? PRACTICE_PROFILES[0];
    const hack = createActiveHackState({
      seed: `PRACTICE_${diff}_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      difficulty: diff,
      sector: diff === 'ancient' ? 3 : diff === 'hard' ? 2 : 1,
      containerName: `Practice ${CONTAINER_DIFFICULTY_SPECS[diff].label} Vault`,
      basePower: prof.power,
      maxIntegrity: prof.integrity,
      maxUtilitySlots: prof.maxSlots,
      isPractice: true,
      hackerName: 'Sandbox Operator',
      startsWithRandomUtility: prof.randomUtil,
      revealsHiddenDefenseAtStart: prof.revealDef,
      hasAncientKey: prof.ancientKey,
    });
    setPracticeHack(hack);
  };

  if (practiceHack) {
    return (
      <HackingMinigame
        hack={practiceHack}
        onUpdateHack={setPracticeHack}
        onCompleteHack={() => setPracticeHack(null)}
        onPracticeRestart={() => launchPractice(difficulty, profileId)}
        onClosePractice={() => {
          setPracticeHack(null);
          onClose();
        }}
      />
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/88 overflow-y-auto touch-auto flex flex-col items-center p-2.5 sm:p-4">
      <div className="m-auto w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-cyan-400/80 rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 flex flex-col gap-3 shadow-2xl font-mono">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-cyan-400 font-black">
              INTRUSION SIMULATOR // ZERO RISK
            </div>
            <h2 className="driftline-display text-lg sm:text-xl font-black text-slate-100">
              PRACTICE HACK SANDBOX
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 rounded-lg bg-[#101c2a] border border-slate-600 text-slate-200 font-bold text-xs flex items-center gap-1">
            <X size={14} /> CLOSE
          </button>
        </div>

        {/* 3-Bullet Quick Rules Summary */}
        <ul className="bg-[#070c12] border border-slate-800 rounded-lg p-3 text-[11px] text-slate-200 flex flex-col gap-1.5 list-disc pl-6">
          <li>
            <strong className="text-cyan-300">Follow Cyan Numbers:</strong>{' '}
            Revealed empty hexes show the shortest step count to the nearest
            hidden Vault Core, Defense, or Utility.
          </li>
          <li>
            <strong className="text-red-300">Break Red Defenses:</strong>{' '}
            Defensive Subsystems block all adjacent unrevealed hexes and strike
            back—watch out for Repair Relays, Dampeners, and Ancient Sentinels!
          </li>
          <li>
            <strong className="text-amber-300">Use Gold Utilities:</strong>{' '}
            Collect Half-Bit Cleavers, Phase Shells, Patch Loops, Splinters &amp;
            Signal Echoes to crack the pulsing white <strong>Vault Core</strong>.
          </li>
        </ul>

        {/* Difficulty Selector */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[10px] uppercase font-black text-amber-300">
            1. SELECT CONTAINER DIFFICULTY
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(['easy', 'medium', 'hard', 'ancient'] as ContainerDifficulty[]).map(
              (d) => {
                const sp = CONTAINER_DIFFICULTY_SPECS[d];
                const active = difficulty === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    style={
                      active
                        ? {backgroundColor: sp.badgeColor, color: '#020617'}
                        : {borderColor: `${sp.badgeColor}66`, color: sp.badgeColor}
                    }
                    className={`min-h-[46px] px-2 py-1.5 rounded-lg border font-black text-xs flex flex-col items-center justify-center ${
                      active ? '' : 'bg-[#070c12] hover:bg-slate-900'
                    }`}>
                    <span>{sp.label}</span>
                    <span className="text-[9px] opacity-85 font-bold">
                      {sp.minNodes}–{sp.maxNodes} hex
                    </span>
                  </button>
                );
              },
            )}
          </div>
        </div>

        {/* Simulated Loadout Preset */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[10px] uppercase font-black text-cyan-300">
            2. SIMULATED DAEMON RIG
          </div>
          <div className="flex flex-col gap-1.5">
            {PRACTICE_PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProfileId(p.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-left text-[11px] font-bold transition-colors ${
                  profileId === p.id
                    ? 'bg-cyan-950/60 border-cyan-400 text-cyan-100'
                    : 'bg-[#070c12] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          autoFocus
          onClick={() => launchPractice(difficulty, profileId)}
          className="w-full min-h-[48px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2">
          <Shield size={16} />
          LAUNCH PRACTICE INTRUSION →
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 4. MAIN MENU PERSISTENT "LORE CODEX" MODAL
// ============================================================================

export function LoreCodexModal({
  ownedLoreIds,
  onClose,
}: {
  ownedLoreIds: string[];
  onClose: () => void;
}) {
  const [filter, setFilter] = useState<'all' | LoreCategory>('all');
  const [selectedId, setSelectedId] = useState<string | null>(
    ownedLoreIds[0] ?? null,
  );
  const ownedSet = new Set(ownedLoreIds);

  const visible = LORE_CODEX_ENTRIES.filter(
    (e) => filter === 'all' || e.category === filter,
  );
  const activeEntry =
    visible.find((e) => e.id === selectedId && ownedSet.has(e.id)) ??
    visible.find((e) => ownedSet.has(e.id)) ??
    null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-black/88 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div className="m-auto w-full max-w-4xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-cyan-400/75 rounded-xl p-3.5 sm:p-5 [@media(max-height:450px)]:p-2.5 flex flex-col gap-3 shadow-2xl font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-cyan-400 font-black">
              PERSISTENT RELIC ARCHIVE // ACROSS ALL RUNS
            </div>
            <h2 className="driftline-display text-lg sm:text-2xl font-black text-slate-100">
              LORE CODEX ({ownedSet.size}/{LORE_CODEX_ENTRIES.length} DECODED)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-3 rounded-lg bg-[#101c2a] border border-cyan-400/60 text-cyan-200 font-bold text-xs flex items-center gap-1">
            <X size={15} /> CLOSE
          </button>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[36px] px-2.5 rounded border text-[10px] font-black ${
              filter === 'all'
                ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                : 'bg-[#070c12] border-slate-700 text-slate-300'
            }`}>
            ALL ({ownedSet.size}/{LORE_CODEX_ENTRIES.length})
          </button>
          {(['old_navy', 'precursor', 'drift_edge'] as LoreCategory[]).map(
            (cat) => {
              const meta = LORE_CATEGORY_META[cat];
              const catAll = LORE_CODEX_ENTRIES.filter((e) => e.category === cat);
              const catOwned = catAll.filter((e) => ownedSet.has(e.id)).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  style={
                    filter === cat
                      ? {backgroundColor: meta.color, color: '#020617'}
                      : {borderColor: `${meta.color}55`, color: meta.color}
                  }
                  className={`min-h-[36px] px-2.5 rounded border text-[10px] font-black ${
                    filter === cat ? '' : 'bg-[#070c12]'
                  }`}>
                  {meta.label.toUpperCase()} ({catOwned}/{catAll.length})
                </button>
              );
            },
          )}
        </div>

        {/* Two-Pane Codex Grid + Reader */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 min-h-[260px]">
          <div className="md:col-span-5 flex flex-col gap-1.5 max-h-[340px] overflow-y-auto pr-1">
            {visible.map((entry) => {
              const unlocked = ownedSet.has(entry.id);
              const isSel = activeEntry?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setSelectedId(entry.id)}
                  className={`min-h-[46px] p-2.5 rounded-lg border text-left transition-colors ${
                    !unlocked
                      ? 'bg-[#070c12]/70 border-slate-800/80 opacity-55 cursor-not-allowed'
                      : isSel
                        ? 'bg-cyan-950/55 border-cyan-400'
                        : 'bg-[#070c12] border-slate-700 hover:border-cyan-500/60'
                  }`}>
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span
                      className="font-black"
                      style={{color: unlocked ? entry.accentColor : '#64748b'}}>
                      [{entry.code}]
                    </span>
                    <span className="text-[9px] text-slate-500">
                      {unlocked ? entry.sectorHint : 'LOCKED'}
                    </span>
                  </div>
                  <div
                    className={`text-xs font-bold mt-0.5 truncate ${
                      unlocked ? 'text-slate-100' : 'text-slate-500'
                    }`}>
                    {unlocked ? entry.title : '[ENCRYPTED SIGNAL]'}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-7 bg-[#070c12] border border-slate-800 rounded-lg p-4 flex flex-col gap-2.5">
            {activeEntry ? (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                  <div>
                    <div
                      className="text-[10px] font-black uppercase tracking-widest"
                      style={{color: activeEntry.accentColor}}>
                      {activeEntry.categoryLabel} // {activeEntry.code}
                    </div>
                    <h3 className="driftline-display text-base sm:text-lg font-black text-slate-100 mt-0.5">
                      {activeEntry.title}
                    </h3>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#0b131d] border border-slate-700 text-amber-300 font-bold shrink-0">
                    {activeEntry.sectorHint}
                  </span>
                </div>
                <div className="text-[11px] text-cyan-300 italic">
                  {activeEntry.excerpt}
                </div>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                  {activeEntry.body}
                </p>
              </>
            ) : (
              <div className="m-auto text-center flex flex-col items-center gap-2 py-6">
                <div className="text-xs font-black text-slate-400">
                  [NO DECODED TRANSMISSIONS IN THIS BAND]
                </div>
                <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
                  Scan sectors for hidden Relic Sites and crack sealed containers
                  to recover Lore Codex fragments—permanently saved across runs!
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function RelicCodexTraitNoteGuard() {
  return PERSONALITY_TRAITS.methodical.label;
}
