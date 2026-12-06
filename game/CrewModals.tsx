import {Heart, Shield, Sparkles, X, Zap} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {
  HIDDEN_TRAITS,
  PERSONALITY_TRAITS,
  SKILL_TOOLTIPS,
  STAT_TOOLTIPS,
} from '../src/data/crew';
import {HackUtilityId} from '../src/data/hacking';
import {ReactorTypeId} from '../src/data/reactors';
import {getShipBlueprint} from '../src/data/ships';
import {
  getStationTrainingCap,
  getStationTypeDef,
  getTrainingScrapCost,
  STATION_SERVICE_PRICES,
} from '../src/data/stations';
import {WorldObjectArt} from '../src/components/UnifiedArtLibrary';
import {WeaponModId} from '../src/data/weapons';
import {CrewPortrait, InfoTooltip} from './CrewPortrait';
import {StationMarketTab, StationWeaponsMarketTab} from './LoadoutAndMarketUI';
import {AmmoPurchaseKind} from './reactorAndWeapons';
import {getMaxSupplies} from './stationMarket';
import {
  canRunBackgroundCheck,
  canTakeOvercapacity,
  getDismissSafetyInfo,
  getEffectiveSupplyCost,
  getLivingCrew,
  getMaxCrewCapacity,
  getMedicalTreatmentCost,
  hasPersonality,
  isOvercapacity,
  previewRemovalImpact,
} from './crewSystem';
import {QUIRK_META, SKILL_LABELS, STATION_META} from './data';
import {
  CrewMember,
  CrewQuirk,
  ExpeditionState,
  MarketGoodId,
  SkillKey,
} from './types';

const SKILL_LIST: SkillKey[] = [
  'piloting',
  'mechanics',
  'science',
  'medical',
  'security',
  'diplomacy',
];

function TraitPillsRow({
  member,
  accentColor,
}: {
  member: CrewMember;
  accentColor: string;
}) {
  const showHidden = Boolean(member.hiddenTrait && member.hiddenTraitRevealed);
  const showUnverified = Boolean(
    !member.hiddenTraitRevealed && member.hiddenTrait !== undefined,
  );

  return (
    <div className="flex flex-wrap gap-1">
      {(member.traits ?? []).map((tr) => (
        <InfoTooltip
          key={tr.id}
          title={tr.label}
          text={tr.description}
          label={`★ ${tr.label}`}
          style={{borderColor: `${accentColor}66`, color: accentColor}}
          className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#070c12] border"
        />
      ))}
      {(member.personalityTraits ?? []).map((ptId) => {
        const def = PERSONALITY_TRAITS[ptId];
        if (!def) return null;
        return (
          <InfoTooltip
            key={ptId}
            title={def.label}
            text={def.detail}
            label={def.label}
            style={{borderColor: `${def.color}66`, color: def.color}}
            className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#070c12] border"
          />
        );
      })}
      {showHidden && member.hiddenTrait && (
        <InfoTooltip
          title={`HIDDEN RISK: ${HIDDEN_TRAITS[member.hiddenTrait].label}`}
          text={HIDDEN_TRAITS[member.hiddenTrait].detail}
          label={`⚠ ${HIDDEN_TRAITS[member.hiddenTrait].label.toUpperCase()}`}
          className="px-1.5 py-0.5 rounded text-[9px] font-black bg-red-950/90 border border-red-500 text-red-200"
        />
      )}
      {!showHidden && showUnverified && (
        <InfoTooltip
          title="Unverified Background"
          text="This recruit's background has not been vetted. Use a crew member with Diplomacy >= 3 or Security >= 3 to run a Background Check before hiring."
          label="[UNVERIFIED]"
          className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-950/80 border border-amber-500/60 text-amber-200"
        />
      )}
      {member.quirks.map((q) => (
        <InfoTooltip
          key={q}
          title={`Stress Quirk: ${QUIRK_META[q].label}`}
          text={QUIRK_META[q].description}
          label={`! ${QUIRK_META[q].label}`}
          className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-950/70 border border-red-500/50 text-red-200"
        />
      ))}
    </div>
  );
}

// ============================================================================
// RECRUIT OFFER & SIDE-BY-SIDE CREW SWAP MODAL
// ============================================================================

export function RecruitOfferModal({
  exp,
  onAccept,
  onDecline,
}: {
  exp: ExpeditionState;
  onAccept: (
    mode: 'take' | 'overcapacity' | 'swap',
    swapOutCrewId?: string,
  ) => void;
  onDecline: () => void;
}) {
  const offer = exp.pendingRecruit;
  const living = getLivingCrew(exp);
  const maxCap = getMaxCrewCapacity(exp);
  const isFull = living.length >= maxCap;
  const allowOvercap = canTakeOvercapacity(exp);
  const [selectedSwapId, setSelectedSwapId] = useState<string>(
    living[0]?.id ?? '',
  );

  useEffect(() => {
    if (offer && living.length > 0) {
      if (!living.some((c) => c.id === selectedSwapId)) {
        setSelectedSwapId(living[0].id);
      }
    }
  }, [offer, living, selectedSwapId]);

  if (!offer || exp.activeEvent || exp.activeEncounter) return null;

  const ship = getShipBlueprint(exp.shipId, exp.modularDesign);
  const recruit = offer.crew;
  const swapTarget =
    living.find((c) => c.id === selectedSwapId) ?? living[0] ?? null;
  const swapImpacts =
    isFull && swapTarget ? previewRemovalImpact(exp, swapTarget.id, 'swap') : [];
  const hasIdealist = living.some((c) => hasPersonality(c, 'idealist'));
  const cannotAfford = offer.hireCost > 0 && exp.resources.scrap < offer.hireCost;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-40 bg-black/85 overflow-y-auto touch-auto flex flex-col items-center p-2.5 sm:p-4">
      <div
        className={`m-auto w-full ${
          isFull ? 'max-w-3xl' : 'max-w-lg'
        } max-h-[calc(100dvh-20px)] overflow-y-auto bg-[#0b131d] border-2 rounded-xl shadow-2xl p-3.5 sm:p-4 [@media(max-height:450px)]:p-2.5 flex flex-col gap-3 font-mono`}
        style={{borderColor: `${ship.accentColor}aa`}}>
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-widest text-amber-400 font-black">
              {isFull
                ? `CREW SWAP SCREEN // BERTHS FULL (${living.length}/${maxCap})`
                : offer.subtitle}
            </div>
            <h2 className="text-base sm:text-lg font-black text-cyan-100 leading-tight truncate">
              {offer.title}
            </h2>
          </div>
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-black shrink-0 ${
              isFull
                ? 'bg-amber-950/80 border-amber-400 text-amber-200'
                : 'bg-cyan-950/80 border-cyan-400 text-cyan-200'
            }`}>
            CREW {living.length}/{maxCap}
          </span>
        </div>

        {/* Body: Single Recruit Card OR Side-by-Side Swap Comparison */}
        <div
          className={`grid grid-cols-1 ${
            isFull ? 'md:grid-cols-2' : ''
          } gap-3 items-start`}>
          {/* NEW RECRUIT DOSSIER */}
          <div className="bg-[#070c12] border border-cyan-500/50 rounded-lg p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-black text-cyan-300">
              <span>INCOMING RECRUIT</span>
              {offer.hireCost > 0 && (
                <span className="text-amber-300">
                  CONTRACT: -{offer.hireCost} SCRAP
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <CrewPortrait
                species={recruit.species}
                seed={recruit.portraitSeed}
                hpPct={Math.round((recruit.hp / recruit.maxHp) * 100)}
                stress={recruit.stress}
                size={54}
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black text-slate-100 truncate">
                  {recruit.name}
                </div>
                <div className="text-[11px] text-cyan-300">
                  {recruit.species} · {recruit.background}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-300 mt-1">
                  <InfoTooltip
                    title={STAT_TOOLTIPS.health.title}
                    text={STAT_TOOLTIPS.health.text}
                    label={
                      <span className="text-emerald-300 font-bold">
                        HP {recruit.hp}/{recruit.maxHp}
                      </span>
                    }
                  />
                  <InfoTooltip
                    title={STAT_TOOLTIPS.loyalty.title}
                    text={STAT_TOOLTIPS.loyalty.text}
                    label={
                      <span className="text-cyan-200 font-bold">
                        LOY {recruit.loyalty}
                      </span>
                    }
                  />
                  <InfoTooltip
                    title={STAT_TOOLTIPS.wage.title}
                    text={STAT_TOOLTIPS.wage.text}
                    label={
                      <span className="text-amber-300 font-bold">
                        WAGE {recruit.wage}S/dock
                      </span>
                    }
                  />
                </div>
              </div>
            </div>

            {/* 6 Skills with side-by-side deltas when swapping */}
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {SKILL_LIST.map((sk) => {
                const delta =
                  isFull && swapTarget
                    ? recruit.skills[sk] - swapTarget.skills[sk]
                    : 0;
                return (
                  <div
                    key={sk}
                    className="bg-[#0b131d] border border-slate-800 rounded px-2 py-1 flex items-center justify-between gap-1">
                    <InfoTooltip
                      title={SKILL_LABELS[sk]}
                      text={SKILL_TOOLTIPS[sk]}
                      label={
                        <span className="text-slate-400">
                          {SKILL_LABELS[sk].slice(0, 3).toUpperCase()}
                        </span>
                      }
                    />
                    <div className="flex items-center gap-1">
                      <span className="text-cyan-200 font-black">
                        Lv.{recruit.skills[sk]}
                      </span>
                      {isFull && swapTarget && delta !== 0 && (
                        <span
                          className={`text-[10px] font-black ${
                            delta > 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}>
                          ({delta > 0 ? `+${delta}` : delta})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <TraitPillsRow member={recruit} accentColor={ship.accentColor} />
          </div>

          {/* RIGHT SIDE (ONLY WHEN FULL): CURRENT CREW SELECTOR + MORALE IMPACT PREVIEW */}
          {isFull && (
            <div className="bg-[#070c12] border border-amber-500/45 rounded-lg p-3 flex flex-col gap-2.5">
              <div className="text-[10px] uppercase tracking-wider font-black text-amber-300">
                SELECT CURRENT CREW TO SWAP OUT
              </div>
              <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-0.5">
                {living.map((m) => {
                  const isSel = swapTarget?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedSwapId(m.id)}
                      className={`w-full min-h-[44px] text-left p-2 rounded-lg border flex items-center gap-2 transition-colors ${
                        isSel
                          ? 'bg-amber-950/40 border-amber-400'
                          : 'bg-[#0b131d] border-slate-800 hover:border-slate-600'
                      }`}>
                      <CrewPortrait
                        species={m.species}
                        seed={m.portraitSeed}
                        hpPct={Math.round((m.hp / m.maxHp) * 100)}
                        stress={m.stress}
                        size={36}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="flex items-center gap-1 min-w-0">
                            {m.isCaptain && (
                              <span
                                title="Ship Captain"
                                className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 text-[8px] font-black uppercase shrink-0">
                                CPT
                              </span>
                            )}
                            <span className="text-xs font-bold text-slate-100 truncate">
                              {m.name}
                            </span>
                          </span>
                          <span className="text-[10px] text-amber-300 shrink-0">
                            {m.wage}S · LOY {m.loyalty}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {STATION_META[m.station].label} ·{' '}
                          {SKILL_LIST.filter((sk) => m.skills[sk] >= 3)
                            .map((sk) => `${SKILL_LABELS[sk].slice(0, 3)} ${m.skills[sk]}`)
                            .join(', ') || 'Generalist'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Morale / Loyalty Impact Preview */}
              {swapTarget && (
                <div className="bg-[#0b131d] border border-slate-800 rounded-lg p-2 flex flex-col gap-1">
                  <div className="text-[10px] font-black text-amber-300 uppercase">
                    EXPECTED MORALE IMPACT IF {swapTarget.name.split(' ')[0]} IS LEFT BEHIND:
                  </div>
                  <div className="flex flex-col gap-1 max-h-28 overflow-y-auto text-[10px]">
                    {swapImpacts.map((imp) => (
                      <div
                        key={imp.crewId}
                        className="flex items-center justify-between gap-1.5 border-b border-slate-800/70 pb-0.5 last:border-0">
                        <span className="text-slate-200 truncate">
                          {imp.crewName.split(' ')[0]}{' '}
                          <span className="text-slate-400">({imp.note})</span>
                        </span>
                        <span className="shrink-0 font-bold whitespace-nowrap">
                          {imp.stressDelta !== 0 && (
                            <span
                              className={
                                imp.stressDelta > 0
                                  ? 'text-amber-400 mr-1.5'
                                  : 'text-emerald-400 mr-1.5'
                              }>
                              {imp.stressDelta > 0 ? `+${imp.stressDelta}` : imp.stressDelta}{' '}
                              STR
                            </span>
                          )}
                          {imp.loyaltyDelta !== 0 && (
                            <span
                              className={
                                imp.loyaltyDelta < 0
                                  ? 'text-rose-400'
                                  : 'text-emerald-400'
                              }>
                              {imp.loyaltyDelta > 0 ? `+${imp.loyaltyDelta}` : imp.loyaltyDelta}{' '}
                              LOY
                            </span>
                          )}
                          {imp.stressDelta === 0 && imp.loyaltyDelta === 0 && (
                            <span className="text-slate-500">No change</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Warning Banners */}
        {isFull && allowOvercap && (
          <div className="text-[11px] bg-amber-950/55 border border-amber-500/60 rounded-lg px-3 py-2 text-amber-200 leading-snug">
            <strong>Temporary Overcapacity (+1 Max):</strong> You can squeeze{' '}
            {recruit.name} aboard ({living.length + 1}/{maxCap}), but cramped
            quarters inflict <strong>+6 Stress/jump</strong> on all crew and{' '}
            <strong>+25% faster Supply burn</strong> until you expand Crew
            Quarters or dismiss someone at a station.
          </div>
        )}

        {offer.abandonIsCruel && hasIdealist && (
          <div className="text-[10px] bg-emerald-950/40 border border-emerald-500/40 rounded px-2.5 py-1.5 text-emerald-200">
            Idealist crew aboard will lose <strong>-12 Loyalty</strong> if you
            leave this survivor behind.
          </div>
        )}

        {/* Action Buttons */}
        {!isFull ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              autoFocus
              disabled={cannotAfford}
              onClick={() => onAccept('take')}
              style={{backgroundColor: ship.accentColor}}
              className="min-h-[48px] px-4 py-2 rounded-lg text-slate-950 font-black text-xs sm:text-sm hover:brightness-110 disabled:opacity-40">
              TAKE ABOARD
              {offer.hireCost > 0 ? ` (-${offer.hireCost} SCRAP)` : ''}
            </button>
            <button
              type="button"
              onClick={onDecline}
              className="min-h-[48px] px-4 py-2 rounded-lg bg-[#101c2a] border border-slate-600 hover:border-slate-400 text-slate-200 font-bold text-xs sm:text-sm">
              LEAVE THEM
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={!swapTarget || cannotAfford}
              onClick={() => swapTarget && onAccept('swap', swapTarget.id)}
              style={{backgroundColor: ship.accentColor}}
              className="min-h-[48px] px-3 py-2 rounded-lg text-slate-950 font-black text-xs hover:brightness-110 disabled:opacity-40">
              SWAP WITH {swapTarget?.name.split(' ')[0].toUpperCase() ?? 'CREW'}
            </button>

            <button
              type="button"
              disabled={!allowOvercap || cannotAfford}
              onClick={() => onAccept('overcapacity')}
              className="min-h-[48px] px-3 py-2 rounded-lg bg-amber-950/80 border border-amber-400 hover:bg-amber-900/80 text-amber-100 font-black text-xs disabled:opacity-40">
              {allowOvercap
                ? `OVERCAPACITY (${living.length + 1}/${maxCap})`
                : 'MAX OVERCAP REACHED'}
            </button>

            <button
              type="button"
              onClick={onDecline}
              className="min-h-[48px] px-3 py-2 rounded-lg bg-[#101c2a] border border-slate-600 hover:border-slate-400 text-slate-200 font-bold text-xs">
              DECLINE RECRUIT
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// UNIVERSAL SPACE STATION MODAL (MARKET | WEAPONS & SYSTEMS | CREW SERVICES)
// ============================================================================

type StationPrimaryTab = 'market' | 'weapons' | 'crew';
type StationCrewSubTab = 'hire' | 'dismiss' | 'training' | 'medical';

export function StationServicesModal({
  exp,
  assistOn,
  reducedMotion = false,
  lastPurchaseMsg,
  onClose,
  onBuyMarketGood,
  onNegotiatePrices,
  onSettlePayroll,
  onResolveRaise,
  onBackgroundCheck,
  onHireRecruit,
  onDismissCrew,
  onTrainCrew,
  onTreatMedical,
  onShoreLeave,
  onCureQuirk,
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
  assistOn: boolean;
  reducedMotion?: boolean;
  lastPurchaseMsg: string | null;
  onClose: () => void;
  onBuyMarketGood: (goodId: MarketGoodId, qty: number) => void;
  onNegotiatePrices: () => void;
  onSettlePayroll: (pay: boolean) => void;
  onResolveRaise: (crewId: string, accept: boolean) => void;
  onBackgroundCheck: (offerId: string) => void;
  onHireRecruit: (offerId: string) => void;
  onDismissCrew: (crewId: string) => void;
  onTrainCrew: (crewId: string, skill: SkillKey) => void;
  onTreatMedical: (crewId: string) => void;
  onShoreLeave: () => void;
  onCureQuirk: (crewId: string, quirk: CrewQuirk) => void;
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
  const [primaryTab, setPrimaryTab] = useState<StationPrimaryTab>('market');
  const [crewTab, setCrewTab] = useState<StationCrewSubTab>('hire');
  const living = getLivingCrew(exp);
  const [selectedDismissId, setSelectedDismissId] = useState<string>(
    living[0]?.id ?? '',
  );
  const [selectedTrainCrewId, setSelectedTrainCrewId] = useState<string>(
    living[0]?.id ?? '',
  );

  // Reset to MARKET whenever docked station changes or modal opens fresh
  useEffect(() => {
    if (exp.stationServicesOpen) {
      setPrimaryTab('market');
    }
  }, [exp.stationServicesOpen, exp.currentNodeId]);

  useEffect(() => {
    if (living.length > 0) {
      if (!living.some((c) => c.id === selectedDismissId)) {
        setSelectedDismissId(living[0].id);
      }
      if (!living.some((c) => c.id === selectedTrainCrewId)) {
        setSelectedTrainCrewId(living[0].id);
      }
    }
  }, [living, selectedDismissId, selectedTrainCrewId]);

  if (!exp.stationServicesOpen || exp.pendingRecruit) return null;

  const currentNode = exp.map.nodes.find((n) => n.id === exp.currentNodeId);
  if (!currentNode || currentNode.type !== 'station') return null;

  const stType = currentNode.stationType ?? 'trade_hub';
  const stDef = getStationTypeDef(stType);
  const maxCap = getMaxCrewCapacity(exp);
  const maxSupplies = getMaxSupplies(exp);
  const overcap = isOvercapacity(exp);
  const bgCheck = canRunBackgroundCheck(exp);
  const payroll = exp.stationPayroll;
  const unresolvedRaises = (payroll?.raiseDemands ?? []).filter(
    (d) => !d.resolved,
  );
  const turnSupplyCost = getEffectiveSupplyCost(1, exp);

  const dismissTarget =
    living.find((c) => c.id === selectedDismissId) ?? living[0] ?? null;
  const dismissSafety = dismissTarget
    ? getDismissSafetyInfo(exp, dismissTarget.id)
    : null;
  const dismissImpacts = dismissTarget
    ? previewRemovalImpact(exp, dismissTarget.id, 'dismiss')
    : [];

  const trainTarget =
    living.find((c) => c.id === selectedTrainCrewId) ?? living[0] ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className="fixed inset-0 z-40 bg-black/85 overflow-y-auto touch-auto flex flex-col items-center p-2 sm:p-4">
      <div
        className="m-auto w-full max-w-3xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 rounded-xl shadow-2xl p-3 sm:p-4 [@media(max-height:450px)]:p-2.5 flex flex-col gap-3 font-mono"
        style={{borderColor: `${stDef.badgeColor}aa`}}>
        {/* Top Station Header */}
        <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <WorldObjectArt
              objectId={stType}
              reducedMotion={reducedMotion}
              className="w-12 h-12 shrink-0 hidden sm:block"
            />
            <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="px-2 py-0.5 rounded text-[9px] font-black text-slate-950"
                style={{backgroundColor: stDef.badgeColor}}>
                {stDef.shortName}
              </span>
              <span className="px-2 py-0.5 rounded border border-amber-500/40 bg-[#070c12] text-amber-300 text-[9px] font-bold">
                SCRAP: {exp.resources.scrap}
              </span>
              <span className="px-2 py-0.5 rounded border border-emerald-500/40 bg-[#070c12] text-emerald-300 text-[9px] font-bold">
                SUP: {exp.resources.supplies}/{maxSupplies}
              </span>
              <span className="px-2 py-0.5 rounded border border-amber-400/40 bg-[#070c12] text-amber-200 text-[9px] font-bold">
                FUEL: {exp.resources.fuel}/{exp.resources.maxFuel}
              </span>
              <span className="px-2 py-0.5 rounded border border-cyan-500/40 bg-[#070c12] text-cyan-200 text-[9px] font-bold">
                PRB: {exp.resources.probes}
              </span>
              <span
                className={`px-2 py-0.5 rounded border text-[9px] font-black ${
                  overcap
                    ? 'bg-red-950/90 border-red-400 text-red-200 animate-pulse'
                    : 'bg-[#070c12] border-slate-700 text-slate-200'
                }`}>
                {overcap ? 'OVR ' : 'CREW '}
                {living.length}/{maxCap}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-100 mt-1 truncate">
              {currentNode.name} — Station Market &amp; Services
            </h2>
            <p className="text-[11px] text-slate-400 leading-snug">
              {stDef.tagline}
            </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Station Market & Services"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-[#101c2a] border border-slate-700 hover:border-cyan-400 text-slate-200 flex items-center justify-center shrink-0">
            <X size={18} />
          </button>
        </div>

        {/* Inline Station Payroll, Desertion & Raise Demand Banner */}
        {payroll &&
          (!payroll.settled ||
            unresolvedRaises.length > 0 ||
            payroll.desertedNames.length > 0) && (
            <div className="bg-[#070c12] border border-amber-400/70 rounded-lg p-2.5 flex flex-col gap-2">
              {payroll.desertedNames.length > 0 && (
                <div className="text-[11px] bg-red-950/75 border border-red-500/70 rounded px-2.5 py-1.5 text-red-200 font-bold">
                  ⚠ DESERTION ON DOCKING: {payroll.desertedNames.join(', ')} left
                  the vessel permanently due to low Loyalty!
                </div>
              )}

              {!payroll.settled && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase font-black text-amber-300">
                      DOCKING PAYROLL DUE ({living.length} CREW)
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Total Wages:{' '}
                      <strong className="text-amber-300">
                        {payroll.totalWages} Scrap
                      </strong>{' '}
                      (Pay for +6 Loyalty, or skip for -15 / Greedy -22 Loyalty)
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={exp.resources.scrap < payroll.totalWages}
                      onClick={() => onSettlePayroll(true)}
                      className="min-h-[44px] px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[11px] disabled:opacity-40">
                      PAY -{payroll.totalWages}S
                    </button>
                    <button
                      type="button"
                      onClick={() => onSettlePayroll(false)}
                      className="min-h-[44px] px-2.5 rounded-lg bg-red-950/70 border border-red-500/60 hover:bg-red-900/70 text-red-200 font-bold text-[11px]">
                      DEFER (UNPAID)
                    </button>
                  </div>
                </div>
              )}

              {unresolvedRaises.map((demand) => (
                <div
                  key={demand.crewId}
                  className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800">
                  <div className="text-[11px] text-amber-200">
                    <strong>{demand.crewName}</strong> (Low Loyalty) demands a{' '}
                    <strong>{demand.amount} Scrap</strong> retention bonus (+16
                    Loyalty) or threatens desertion!
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={exp.resources.scrap < demand.amount}
                      onClick={() => onResolveRaise(demand.crewId, true)}
                      className="min-h-[40px] px-2.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] disabled:opacity-40">
                      PAY -{demand.amount}S
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveRaise(demand.crewId, false)}
                      className="min-h-[40px] px-2.5 rounded bg-[#101c2a] border border-slate-600 text-slate-200 font-bold text-[10px]">
                      REFUSE (-10 LOY)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

        {/* 3 Primary Station Tabs: MARKET | WEAPONS & SYSTEMS | CREW SERVICES (>= 44px targets) */}
        <div className="grid grid-cols-3 gap-1.5 bg-[#070c12] p-1 rounded-lg border border-slate-800">
          {(
            [
              {id: 'market', label: 'MARKET'},
              {id: 'weapons', label: 'WEAPONS & SYSTEMS'},
              {
                id: 'crew',
                label: `CREW (${exp.stationRecruits.filter((o) => !o.hired).length})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPrimaryTab(t.id)}
              style={
                primaryTab === t.id
                  ? {backgroundColor: stDef.badgeColor, color: '#020617'}
                  : undefined
              }
              className={`min-h-[44px] px-2 rounded-md font-black text-[10px] sm:text-xs transition-colors truncate ${
                primaryTab === t.id
                  ? ''
                  : 'text-slate-200 hover:bg-slate-900'
              }`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* =================================================================
            PRIMARY TAB 1: UNIVERSAL STATION MARKET
           ================================================================= */}
        {primaryTab === 'market' && (
          <StationMarketTab
            exp={exp}
            assistOn={assistOn}
            lastPurchaseMsg={lastPurchaseMsg}
            onBuyMarketGood={onBuyMarketGood}
            onNegotiatePrices={onNegotiatePrices}
            onSellRelicCargo={onSellRelicCargo}
          />
        )}

        {/* =================================================================
            PRIMARY TAB 2: WEAPONS & SYSTEMS MARKET
           ================================================================= */}
        {primaryTab === 'weapons' && (
          <StationWeaponsMarketTab
            exp={exp}
            reducedMotion={reducedMotion}
            onBuyWeapon={onBuyWeapon}
            onBuyAmmo={onBuyAmmo}
            onUpgradeReactor={onUpgradeReactor}
            onBuyReactorType={onBuyReactorType}
            onBuyHardware={onBuyHardware}
            onUpgradeHardpoint={onUpgradeHardpoint}
            onInstallExtraHardpoint={onInstallExtraHardpoint}
            onUpgradeWeapon={onUpgradeWeapon}
            onInstallMod={onInstallMod}
            onSellFromCargo={onSellFromCargo}
            onSellDroneFromHold={onSellDroneFromHold}
            onBuyDroneControlUnit={onBuyDroneControlUnit}
            onBuyDroneLinkAugmentor={onBuyDroneLinkAugmentor}
            onBuyBayExpansion={onBuyBayExpansion}
            onBuySignalSpike={onBuySignalSpike}
            onBuyCipherBuffer={onBuyCipherBuffer}
            onUpgradeHackingModule={onUpgradeHackingModule}
            onBuyOrRechargePreloader={onBuyOrRechargePreloader}
            onSelectPreloadedUtility={onSelectPreloadedUtility}
            onBuyAncientKey={onBuyAncientKey}
            onSellRelicCargo={onSellRelicCargo}
          />
        )}

        {/* =================================================================
            PRIMARY TAB 3: CREW SERVICES (4 SUB-TABS: HIRE / DISMISS / TRAIN / MED)
           ================================================================= */}
        {primaryTab === 'crew' && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-4 gap-1 bg-[#070c12] p-1 rounded-lg border border-slate-800">
              {(
                [
                  {
                    id: 'hire',
                    label: `HIRE (${exp.stationRecruits.filter((o) => !o.hired).length})`,
                  },
                  {id: 'dismiss', label: 'DISMISS'},
                  {id: 'training', label: 'TRAIN'},
                  {id: 'medical', label: 'MED'},
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCrewTab(t.id)}
                  style={
                    crewTab === t.id
                      ? {backgroundColor: stDef.badgeColor, color: '#020617'}
                      : undefined
                  }
                  className={`min-h-[40px] px-1 rounded font-black text-[10px] sm:text-[11px] transition-colors truncate ${
                    crewTab === t.id
                      ? ''
                      : 'text-slate-300 hover:bg-slate-900'
                  }`}>
                  {t.label}
                </button>
              ))}
            </div>

        {/* =================================================================
            CREW SUB-TAB 1: HIRE RECRUITS
           ================================================================= */}
        {crewTab === 'hire' && (
          <div className="flex flex-col gap-2.5">
            {bgCheck.canCheck ? (
              <div className="text-[10px] bg-cyan-950/40 border border-cyan-500/40 rounded px-2.5 py-1.5 text-cyan-200">
                ★ Background Checks Online ({bgCheck.checkerName} has Diplomacy
                / Security &ge; 3): Vet [UNVERIFIED] applicants to expose hidden
                risks before signing!
              </div>
            ) : (
              <div className="text-[10px] bg-[#070c12] border border-slate-800 rounded px-2.5 py-1.5 text-slate-400">
                Need crew with Diplomacy &ge; 3 or Security &ge; 3 to run free
                Background Checks on [UNVERIFIED] applicants.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {exp.stationRecruits.map((offer) => {
                const c = offer.crew;
                const canAfford = exp.resources.scrap >= offer.hireCost;
                const needsCheck = !offer.backgroundChecked && !offer.hired;

                return (
                  <div
                    key={offer.id}
                    className={`rounded-lg border p-2.5 flex flex-col gap-2 ${
                      offer.hired
                        ? 'bg-emerald-950/20 border-emerald-500/40 opacity-65'
                        : 'bg-[#070c12] border-slate-700/90'
                    }`}>
                    <div className="flex items-start gap-2.5">
                      <CrewPortrait
                        species={c.species}
                        seed={c.portraitSeed}
                        hpPct={100}
                        stress={c.stress}
                        size={48}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-black text-slate-100 truncate">
                            {c.name}
                          </span>
                          <span className="text-[10px] font-black text-amber-300 shrink-0">
                            {offer.hireCost}S
                          </span>
                        </div>
                        <div className="text-[10px] text-cyan-300 truncate">
                          {c.species} · {c.background}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-2">
                          <span>Wage {c.wage}S/dock</span>
                          <span>·</span>
                          <span>Loy {c.loyalty}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1 text-[10px]">
                      {SKILL_LIST.map((sk) => (
                        <div
                          key={sk}
                          className="bg-[#0b131d] border border-slate-800 rounded px-1.5 py-0.5 flex items-center justify-between">
                          <span className="text-slate-400">
                            {SKILL_LABELS[sk].slice(0, 3).toUpperCase()}
                          </span>
                          <span
                            className={`font-bold ${
                              c.skills[sk] >= 3
                                ? 'text-cyan-300'
                                : 'text-slate-300'
                            }`}>
                            {c.skills[sk]}
                          </span>
                        </div>
                      ))}
                    </div>

                    <TraitPillsRow member={c} accentColor={stDef.badgeColor} />

                    {offer.backgroundChecked && !c.hiddenTrait && stType === 'frontier_haven' && (
                      <div className="text-[9px] text-emerald-300 font-bold">
                        ✓ [VERIFIED CLEAN]
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 mt-auto pt-1">
                      {needsCheck && bgCheck.canCheck && (
                        <button
                          type="button"
                          onClick={() => onBackgroundCheck(offer.id)}
                          className="min-h-[40px] px-2.5 rounded border border-cyan-400/70 bg-cyan-950/70 hover:bg-cyan-900/70 text-cyan-100 font-bold text-[10px] shrink-0">
                          BG CHECK
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={offer.hired || !canAfford}
                        onClick={() => onHireRecruit(offer.id)}
                        style={
                          !offer.hired && canAfford
                            ? {backgroundColor: stDef.badgeColor}
                            : undefined
                        }
                        className="flex-1 min-h-[40px] px-2.5 rounded font-black text-[11px] text-slate-950 bg-slate-700 hover:brightness-110 disabled:opacity-40">
                        {offer.hired
                          ? 'SIGNED ON ✓'
                          : living.length >= maxCap
                            ? `HIRE / SWAP (-${offer.hireCost}S)`
                            : `HIRE (-${offer.hireCost} SCRAP)`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =================================================================
            CREW SUB-TAB 2: DISMISS CREW
           ================================================================= */}
        {crewTab === 'dismiss' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div className="flex flex-col gap-1.5">
              <div className="text-[10px] uppercase font-bold text-slate-400">
                SELECT CREW MEMBER TO DISCHARGE
              </div>
              {living.map((m) => {
                const isSel = dismissTarget?.id === m.id;
                const info = getDismissSafetyInfo(exp, m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedDismissId(m.id)}
                    className={`w-full min-h-[48px] text-left p-2 rounded-lg border flex items-center gap-2 ${
                      isSel
                        ? 'bg-amber-950/35 border-amber-400'
                        : 'bg-[#070c12] border-slate-800 hover:border-slate-600'
                    }`}>
                    <CrewPortrait
                      species={m.species}
                      seed={m.portraitSeed}
                      hpPct={Math.round((m.hp / m.maxHp) * 100)}
                      stress={m.stress}
                      size={38}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="flex items-center gap-1 min-w-0">
                          {m.isCaptain && (
                            <span
                              title="Ship Captain"
                              className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 text-[8px] font-black uppercase shrink-0">
                              CPT
                            </span>
                          )}
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {m.name}
                          </span>
                        </span>
                        <span className="text-[10px] text-amber-300 shrink-0">
                          {m.wage}S/dock
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span>{STATION_META[m.station].label}</span>
                        {info.findersFee > 0 && (
                          <span className="text-emerald-300 font-bold">
                            +{info.findersFee}S Fee
                          </span>
                        )}
                        {m.hiddenTrait && m.hiddenTraitRevealed && (
                          <span className="text-red-400 font-black">
                            [{HIDDEN_TRAITS[m.hiddenTrait].label.toUpperCase()}]
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {dismissTarget && dismissSafety && (
              <div className="bg-[#070c12] border border-slate-700 rounded-lg p-3 flex flex-col gap-2.5">
                <div className="flex items-center gap-2.5">
                  <CrewPortrait
                    species={dismissTarget.species}
                    seed={dismissTarget.portraitSeed}
                    hpPct={Math.round(
                      (dismissTarget.hp / dismissTarget.maxHp) * 100,
                    )}
                    stress={dismissTarget.stress}
                    size={46}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-black text-slate-100 truncate">
                      {dismissTarget.name}
                    </div>
                    <div className="text-[10px] text-cyan-300">
                      {dismissTarget.species} · Wage {dismissTarget.wage}S · Loy{' '}
                      {dismissTarget.loyalty}
                    </div>
                  </div>
                </div>

                {/* Safety Warnings */}
                {dismissSafety.isLastCrew && (
                  <div className="text-[11px] bg-red-950/75 border border-red-500 text-red-200 rounded px-2.5 py-1.5 font-bold">
                    ✖ Cannot dismiss your last living crew member!
                  </div>
                )}
                {!dismissSafety.isLastCrew && dismissSafety.onlyPilot && (
                  <div className="text-[11px] bg-amber-950/80 border border-amber-400 text-amber-200 rounded px-2.5 py-1.5 font-bold">
                    ⚠ WARNING: {dismissTarget.name} is your ONLY Pilot (Piloting
                    &ge; 2)!
                  </div>
                )}
                {!dismissSafety.isLastCrew && dismissSafety.onlyEngineer && (
                  <div className="text-[11px] bg-amber-950/80 border border-amber-400 text-amber-200 rounded px-2.5 py-1.5 font-bold">
                    ⚠ WARNING: {dismissTarget.name} is your ONLY Engineer
                    (Engineering &ge; 2)!
                  </div>
                )}

                {dismissSafety.findersFee > 0 && (
                  <div className="text-[11px] bg-emerald-950/50 border border-emerald-500/50 text-emerald-200 rounded px-2.5 py-1.5">
                    ★ Experienced Specialist: Grants{' '}
                    <strong>+{dismissSafety.findersFee} Scrap</strong> finder’s
                    fee (&ldquo;Signed on with another freighter&rdquo;).
                  </div>
                )}

                {/* Morale Impact Preview */}
                <div className="bg-[#0b131d] border border-slate-800 rounded p-2 flex flex-col gap-1 text-[10px]">
                  <div className="text-slate-400 font-bold uppercase">
                    EXPECTED MORALE IMPACT ON REMAINING CREW:
                  </div>
                  {dismissImpacts.length === 0 ? (
                    <div className="text-slate-500">No remaining crew.</div>
                  ) : (
                    dismissImpacts.map((imp) => (
                      <div
                        key={imp.crewId}
                        className="flex items-center justify-between gap-2">
                        <span className="text-slate-200 truncate">
                          {imp.crewName.split(' ')[0]} ({imp.note})
                        </span>
                        <span className="font-bold shrink-0">
                          {imp.stressDelta !== 0 && (
                            <span
                              className={
                                imp.stressDelta > 0
                                  ? 'text-amber-400 mr-1'
                                  : 'text-emerald-400 mr-1'
                              }>
                              {imp.stressDelta > 0
                                ? `+${imp.stressDelta}`
                                : imp.stressDelta}{' '}
                              STR
                            </span>
                          )}
                          {imp.loyaltyDelta !== 0 && (
                            <span
                              className={
                                imp.loyaltyDelta < 0
                                  ? 'text-rose-400'
                                  : 'text-emerald-400'
                              }>
                              {imp.loyaltyDelta > 0
                                ? `+${imp.loyaltyDelta}`
                                : imp.loyaltyDelta}{' '}
                              LOY
                            </span>
                          )}
                          {imp.stressDelta === 0 && imp.loyaltyDelta === 0 && (
                            <span className="text-slate-500">Neutral</span>
                          )}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  disabled={dismissSafety.isLastCrew}
                  onClick={() => onDismissCrew(dismissTarget.id)}
                  className="w-full min-h-[44px] rounded-lg bg-red-600 hover:bg-red-500 text-white font-black text-xs disabled:opacity-40">
                  CONFIRM SAFE DISMISSAL
                  {dismissSafety.findersFee > 0
                    ? ` (+${dismissSafety.findersFee} SCRAP)`
                    : ''}
                </button>
              </div>
            )}
          </div>
        )}

        {/* =================================================================
            CREW SUB-TAB 3: TRAINING
           ================================================================= */}
        {crewTab === 'training' && (
          <div className="flex flex-col gap-2.5">
            <div className="text-[10px] bg-[#070c12] border border-slate-800 rounded px-2.5 py-1.5 text-slate-300">
              Each session costs Scrap + <strong>1 turn of Supplies (-{turnSupplyCost} Sup)</strong>,
              raises a skill by <strong>+1</strong>, grants <strong>+5 Loyalty</strong>, and logs a{' '}
              <span className="text-emerald-300 font-bold">PROMOTED</span> entry.
            </div>

            {/* Crew Selector Strip */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {living.map((m) => {
                const isSel = trainTarget?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedTrainCrewId(m.id)}
                    className={`shrink-0 min-h-[44px] px-2.5 py-1.5 rounded-lg border flex items-center gap-2 ${
                      isSel
                        ? 'bg-cyan-950/60 border-cyan-400 text-cyan-100'
                        : 'bg-[#070c12] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}>
                    <CrewPortrait
                      species={m.species}
                      seed={m.portraitSeed}
                      size={28}
                    />
                    <span className="text-xs font-bold whitespace-nowrap">
                      {m.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>

            {trainTarget && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SKILL_LIST.map((sk) => {
                  const lvl = trainTarget.skills[sk];
                  const cap = getStationTrainingCap(stType, sk);
                  const nextLvl = lvl + 1;
                  const scrapCost = getTrainingScrapCost(nextLvl);
                  const atCap = lvl >= cap || lvl >= 5;
                  const canTrain =
                    !atCap &&
                    exp.resources.scrap >= scrapCost &&
                    exp.resources.supplies >= turnSupplyCost;
                  const isSpecialty = cap >= 5;

                  return (
                    <div
                      key={sk}
                      className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 ${
                        isSpecialty
                          ? 'bg-[#0d1d2b] border-cyan-500/50'
                          : 'bg-[#070c12] border-slate-800'
                      }`}>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-100">
                            {SKILL_LABELS[sk]}
                          </span>
                          {isSpecialty && (
                            <span className="text-[9px] px-1 rounded bg-cyan-950 border border-cyan-400/60 text-cyan-200 font-bold">
                              CAP LV.{cap}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Current: <strong className="text-cyan-300">Lv.{lvl}</strong> / Station Cap Lv.{cap}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canTrain}
                        onClick={() => onTrainCrew(trainTarget.id, sk)}
                        className="min-h-[40px] px-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[10px] shrink-0 disabled:opacity-40 disabled:bg-slate-700 disabled:text-slate-300">
                        {atCap
                          ? 'AT CAP'
                          : `TRAIN (-${scrapCost}S, -${turnSupplyCost}Sup)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =================================================================
            CREW SUB-TAB 4: MEDICAL & REST (TREATMENT, SHORE LEAVE, QUIRK THERAPY)
           ================================================================= */}
        {crewTab === 'medical' && (
          <div className="flex flex-col gap-3">
            {/* Full-Crew Shore Leave Card */}
            <div className="bg-[#0e1e2b] border border-emerald-500/55 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                  <Sparkles size={14} />
                  <span>FULL-CREW SHORE LEAVE</span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Grant gravity berths and hot meals across the entire roster:{' '}
                  <strong className="text-emerald-200">-25 Stress</strong> &amp;{' '}
                  <strong className="text-cyan-200">+12 Loyalty</strong> for all
                  living crew!
                </p>
              </div>
              <button
                type="button"
                disabled={
                  exp.resources.scrap < STATION_SERVICE_PRICES.shoreLeaveScrap ||
                  exp.resources.supplies < turnSupplyCost
                }
                onClick={onShoreLeave}
                className="min-h-[44px] px-3.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs shrink-0 disabled:opacity-40">
                SHORE LEAVE (-{STATION_SERVICE_PRICES.shoreLeaveScrap}S, -
                {turnSupplyCost} Sup)
              </button>
            </div>

            {/* Per-Crew Medical Treatment & Quirk Therapy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {living.map((m) => {
                const medCost = getMedicalTreatmentCost(m);
                const needsCare = m.hp < m.maxHp || m.stress > 0;
                const canMed = needsCare && exp.resources.scrap >= medCost;
                const canQuirk =
                  exp.resources.scrap >=
                  STATION_SERVICE_PRICES.quirkTherapyScrap;

                return (
                  <div
                    key={m.id}
                    className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <CrewPortrait
                        species={m.species}
                        seed={m.portraitSeed}
                        hpPct={Math.round((m.hp / m.maxHp) * 100)}
                        stress={m.stress}
                        size={40}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {m.name}
                        </div>
                        <div className="text-[10px] text-slate-300 flex items-center gap-2">
                          <span className="text-emerald-300">
                            HP {m.hp}/{m.maxHp}
                          </span>
                          <span className="text-amber-300">
                            STR {m.stress}%
                          </span>
                          <span className="text-cyan-300">
                            LOY {m.loyalty}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canMed}
                      onClick={() => onTreatMedical(m.id)}
                      className="w-full min-h-[38px] px-2.5 rounded border border-emerald-400/70 bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-100 font-bold text-[11px] flex items-center justify-between disabled:opacity-40">
                      <span className="flex items-center gap-1">
                        <Heart size={12} />
                        {needsCare ? 'Full HP & -30 Stress' : 'Healthy ✓'}
                      </span>
                      {needsCare && <span>-{medCost}S</span>}
                    </button>

                    {m.quirks.length > 0 && (
                      <div className="flex flex-col gap-1 pt-1 border-t border-slate-800">
                        <div className="text-[9px] uppercase text-rose-300 font-bold">
                          QUIRK THERAPY (-
                          {STATION_SERVICE_PRICES.quirkTherapyScrap} SCRAP):
                        </div>
                        {m.quirks.map((q) => (
                          <button
                            key={q}
                            type="button"
                            disabled={!canQuirk}
                            onClick={() => onCureQuirk(m.id, q)}
                            className="w-full min-h-[36px] px-2 rounded border border-rose-400/60 bg-rose-950/50 hover:bg-rose-900/60 text-rose-100 font-bold text-[10px] flex items-center justify-between disabled:opacity-40">
                            <span>Cure {QUIRK_META[q].label}</span>
                            <span>
                              -{STATION_SERVICE_PRICES.quirkTherapyScrap}S
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
          </div>
        )}
      </div>
    </div>
  );
}

export function CrewModalIcons() {
  return {Shield, Zap};
}
