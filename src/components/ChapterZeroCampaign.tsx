import {
  Activity,
  CheckCircle2,
  HelpCircle,
  Menu,
  Play,
  RotateCw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {StationKey} from '../../game/types';
import {gameAudio} from '../../utils/helper';
import {
  CAPTAIN_BACKGROUNDS,
  CAPTAIN_PORTRAIT_PRESETS,
  CaptainBackgroundId,
  CaptainPortraitPresetId,
  CaptainProfile,
  CHAPTER_ZERO_HANDOFF_REWARDS,
  CHAPTER_ZERO_SCENES,
  CHAPTER_ZERO_SPEAKERS,
  ChapterZeroProgress,
  clearChapterZeroProgress,
  createDefaultCaptainProfile,
  DEFAULT_CAPTAIN_NAME,
  DEFAULT_CHAPTER_ZERO_SHIP_NAME,
  getCaptainBackgroundDef,
  MAX_CAPTAIN_NAME_LEN,
  MAX_SHIP_NAME_LEN,
  PATHFINDER_TUTORIAL_CREW,
  pickRandomCaptainName,
  pickRandomShipName,
  sanitizeCaptainName,
  sanitizeShipName,
  saveChapterZeroProgress,
} from '../data/chapterZero';
import {ALL_FIELD_MANUAL_IDS} from '../data/fieldManual';
import {
  ActiveHackState,
  createActiveHackState,
} from '../data/hacking';
import {
  playChapterZeroAmbientBar,
  playCommsStaticFade,
  playDialogueBlip,
  playDroneFireSfx,
  playDroneLaunchSfx,
  playSpotlightChime,
} from '../utils/audio';
import {HackingMinigame} from './HackingMinigame';
import {
  ChapterZeroPortraitSvg,
  ChapterZeroSceneArt,
  PathfinderShipArt,
  UnifiedDroneArt,
} from './UnifiedArtLibrary';

// ============================================================================
// RESPONSIVE NON-OCCLUDING SPOTLIGHT OVERLAY
// Uses 4 perimeter scrim panes around `[data-ch0-target="..."]` so the target
// remains 100% clickable/tappable and unobstructed in portrait & landscape!
// ============================================================================

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function SpotlightOverlay({
  targetId,
  reducedMotion,
  dismissed,
  onDismiss,
}: {
  targetId?: string;
  reducedMotion: boolean;
  dismissed: boolean;
  onDismiss: () => void;
}) {
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  useEffect(() => {
    if (!targetId || dismissed) {
      setRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector<HTMLElement>(
        `[data-ch0-target="${targetId}"]`,
      );
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        setRect(null);
        return;
      }
      const pad = 6;
      setRect({
        top: Math.max(4, r.top - pad),
        left: Math.max(4, r.left - pad),
        width: Math.min(window.innerWidth - 8, r.width + pad * 2),
        height: Math.min(window.innerHeight - 8, r.height + pad * 2),
      });
    };

    measure();
    const t1 = window.setTimeout(measure, 100);
    const poll = window.setInterval(measure, 320);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(t1);
      window.clearInterval(poll);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [targetId, dismissed]);

  if (!rect || dismissed) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const bottomY = Math.min(vh, rect.top + rect.height);
  const rightX = Math.min(vw, rect.left + rect.width);
  const showArrowAbove = rect.top > 48;

  return (
    <div className="pointer-events-none fixed inset-0 z-[54]">
      {/* 4 non-blocking shaded scrim panes surrounding the target */}
      <div
        className="fixed left-0 right-0 top-0 bg-black/45"
        style={{height: `${rect.top}px`}}
      />
      <div
        className="fixed left-0 right-0 bottom-0 bg-black/45"
        style={{top: `${bottomY}px`}}
      />
      <div
        className="fixed left-0 bg-black/45"
        style={{
          top: `${rect.top}px`,
          height: `${Math.max(0, bottomY - rect.top)}px`,
          width: `${rect.left}px`,
        }}
      />
      <div
        className="fixed right-0 bg-black/45"
        style={{
          top: `${rect.top}px`,
          height: `${Math.max(0, bottomY - rect.top)}px`,
          left: `${rightX}px`,
        }}
      />

      {/* Glowing Cyan Reticle Framing Target */}
      <div
        className={`fixed rounded-xl border-2 border-cyan-300 shadow-[0_0_22px_rgba(34,211,238,0.55)] ${
          reducedMotion ? '' : 'animate-pulse'
        }`}
        style={{
          top: `${rect.top}px`,
          left: `${rect.left}px`,
          width: `${rect.width}px`,
          height: `${rect.height}px`,
        }}>
        {/* Directional Pointer Badge + Dismiss Arrow */}
        <div
          className={`pointer-events-auto absolute left-2 flex items-center gap-1.5 px-2 py-0.5 rounded bg-cyan-400 text-slate-950 text-[10px] font-black shadow-lg ${
            showArrowAbove ? '-top-7' : '-bottom-7'
          }`}>
          <span>{showArrowAbove ? '▼ INTERACT HERE' : '▲ INTERACT HERE'}</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hide spotlight frame"
            className="ml-1 px-1 rounded bg-slate-950/20 hover:bg-slate-950/35 text-slate-950 font-black">
            ×
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// CHAPTER 0 CAMPAIGN COMPONENT PROPS
// ============================================================================

export interface ChapterZeroCampaignProps {
  initialProgress?: ChapterZeroProgress | null;
  initialSceneIndex?: number;
  isReplay?: boolean;
  savedCaptainProfile?: CaptainProfile | null;
  unlockedManualIds: string[];
  reducedMotion: boolean;
  musicMuted: boolean;
  onUnlockManualEntries: (ids: string[]) => void;
  onOpenFieldManual: () => void;
  onCompleteHandoff: (result: {
    captainProfile: CaptainProfile;
    isReplay: boolean;
    awardTesseraFragment: boolean;
  }) => void;
  onSkipTutorial: (captainProfile: CaptainProfile | null) => void;
  onExitToMenu: () => void;
}

// ============================================================================
// MAIN CHAPTER 0 INTERACTIVE 8-SCENE COMPONENT
// ============================================================================

export function ChapterZeroCampaign({
  initialProgress,
  initialSceneIndex,
  isReplay = false,
  savedCaptainProfile,
  unlockedManualIds,
  reducedMotion,
  musicMuted,
  onUnlockManualEntries,
  onOpenFieldManual,
  onCompleteHandoff,
  onSkipTutorial,
  onExitToMenu,
}: ChapterZeroCampaignProps) {
  const startSceneIdx =
    typeof initialSceneIndex === 'number'
      ? Math.max(0, Math.min(CHAPTER_ZERO_SCENES.length - 1, initialSceneIndex))
      : initialProgress?.sceneIndex ?? 0;
  const startStepIdx =
    typeof initialSceneIndex === 'number'
      ? 0
      : initialProgress?.stepIndex ?? 0;

  const [sceneIdx, setSceneIdx] = useState<number>(startSceneIdx);
  const [stepIdx, setStepIdx] = useState<number>(startStepIdx);
  const [completedScenes, setCompletedScenes] = useState<number[]>(
    initialProgress?.completedScenes ?? [],
  );
  const [quickMode, setQuickMode] = useState<boolean>(
    initialProgress?.quickMode ?? false,
  );
  const [captain, setCaptain] = useState<CaptainProfile>(() => {
    const base =
      initialProgress?.captainProfile ??
      savedCaptainProfile ??
      createDefaultCaptainProfile();
    return {
      ...createDefaultCaptainProfile(),
      ...base,
      shipName: base.shipName ?? DEFAULT_CHAPTER_ZERO_SHIP_NAME,
    };
  });

  // Dialogue typewriter, hints, mentor notes, pause/scene selector, manual badge
  const [typedLen, setTypedLen] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [showMentorNotes, setShowMentorNotes] = useState<boolean>(false);
  const [showPauseMenu, setShowPauseMenu] = useState<boolean>(false);
  const [confirmSkipTutorial, setConfirmSkipTutorial] = useState<boolean>(false);
  const [spotlightDismissed, setSpotlightDismissed] = useState<boolean>(false);
  const [manualUpdatedBadge, setManualUpdatedBadge] = useState<boolean>(false);
  const manualBadgeTimerRef = useRef<number | null>(null);

  // --- SCENE 1 STATE: Commissioning & Bridge HUD ---
  const [hudResourceDetail, setHudResourceDetail] = useState<string | null>(null);
  const [moreHudOpen, setMoreHudOpen] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  // --- SCENE 2 STATE: The Survey Route ---
  const [s2NodeTagAdded, setS2NodeTagAdded] = useState<boolean>(false);
  const [s2NodeNote, setS2NodeNote] = useState<string>('Orrery relay — safe fuel stop');
  const [s2Probed, setS2Probed] = useState<boolean>(false);
  const [s2Jumped, setS2Jumped] = useState<boolean>(false);
  const [s2EventOutcome, setS2EventOutcome] = useState<string | null>(null);

  // --- SCENE 3 STATE: Faint Echoes ---
  const [s3NadiaAssigned, setS3NadiaAssigned] = useState<boolean>(false);
  const [s3ReadingsLogged, setS3ReadingsLogged] = useState<number>(2);
  const [s3GhostExposed, setS3GhostExposed] = useState<boolean>(false);

  // --- SCENE 4 STATE: Crew Quarters ---
  const [s4CrewStations, setS4CrewStations] = useState<Record<string, StationKey>>({
    ch0_crew_pilot: 'helm',
    ch0_crew_mechanic: 'propulsion',
    ch0_crew_science: 'sensors',
    ch0_crew_secmed: 'medbay',
  });
  const [s4BramStress, setS4BramStress] = useState<number>(18);
  const [s4StressTriggered, setS4StressTriggered] = useState<boolean>(false);
  const [s4RecruitResolved, setS4RecruitResolved] = useState<string | null>(null);
  const [s4SelectedSwapId, setS4SelectedSwapId] = useState<string>('ch0_crew_pilot');

  // --- SCENE 5 STATE: Port of Call (Station, Market & Negotiation) ---
  const [s5Tab, setS5Tab] = useState<'negotiate' | 'market' | 'crew' | 'upgrades'>('negotiate');
  const [s5NegRound, setS5NegRound] = useState<number>(1);
  const [s5TraderMood, setS5TraderMood] = useState<number>(48); // 0..100
  const [s5DiscountPct, setS5DiscountPct] = useState<number>(0);
  const [s5Scrap, setS5Scrap] = useState<number>(85);
  const [s5Supplies, setS5Supplies] = useState<number>(12);
  const [s5Fuel, setS5Fuel] = useState<number>(10);
  const [s5SoldMapData, setS5SoldMapData] = useState<boolean>(false);
  const [s5UpgradeBought, setS5UpgradeBought] = useState<string | null>(null);

  // --- SCENE 6 STATE: Contact (Guided 4-Phase Combat) ---
  const [s6Power, setS6Power] = useState<{
    weapons: number;
    shields: number;
    engines: number;
    drones: number;
  }>({weapons: 2, shields: 2, engines: 2, drones: 2}); // Max 8 PWR
  const [s6Weapons, setS6Weapons] = useState<
    Array<{
      id: string;
      name: string;
      mode: 'focus' | 'manual' | 'auto';
      targetEnemyId: 'scout' | 'escort';
      targetSys: 'hull' | 'weapons' | 'shields';
      charge: number;
      maxCharge: number;
      dmg: number;
    }>
  >([
    {
      id: 'pulse_laser',
      name: 'Pulse Laser Mk I',
      mode: 'focus',
      targetEnemyId: 'scout',
      targetSys: 'shields',
      charge: 1,
      maxCharge: 1,
      dmg: 7,
    },
    {
      id: 'light_missile',
      name: 'Survey Missile Rack',
      mode: 'manual',
      targetEnemyId: 'escort',
      targetSys: 'weapons',
      charge: 1,
      maxCharge: 1,
      dmg: 8,
    },
  ]);
  const [s6Drones, setS6Drones] = useState<{
    combat: 'docked' | 'charging' | 'ready';
    defense: 'docked' | 'ready';
  }>({combat: 'docked', defense: 'docked'});
  const [s6Enemies, setS6Enemies] = useState<
    Array<{
      id: 'scout' | 'escort';
      name: string;
      hull: number;
      maxHull: number;
      shields: number;
      maxShields: number;
      intent: string;
    }>
  >([
    {
      id: 'scout',
      name: 'Pirate Scout',
      hull: 14,
      maxHull: 14,
      shields: 1,
      maxShields: 1,
      intent: 'Laser Burst (3 dmg)',
    },
    {
      id: 'escort',
      name: 'Pirate Escort',
      hull: 12,
      maxHull: 12,
      shields: 1,
      maxShields: 1,
      intent: 'Missile Salvo (Interceptable!)',
    },
  ]);
  const [s6PlayerHull, setS6PlayerHull] = useState<number>(30);
  const [s6Phase, setS6Phase] = useState<
    'planning' | 'firing' | 'enemy_response' | 'resolution'
  >('planning');
  const [s6CombatLog, setS6CombatLog] = useState<string[]>([
    'Pirate Scout & Escort locked weapons! Prepare in Planning, then Fire Volley.',
  ]);
  const [s6TacticsPreview, setS6TacticsPreview] = useState<'cloak' | 'ewar' | 'escape'>('cloak');

  // --- SCENE 7 STATE: The Old Relic (Hex-Grid Hacking) ---
  const buildTutorialHack = useCallback((): ActiveHackState => {
    return createActiveHackState({
      seed: 'CH0_OLD_NAVY_VAULT_ALPHA',
      difficulty: 'easy',
      sector: 1,
      containerName: 'Old Navy Vault Alpha (Tutorial)',
      basePower: 26,
      maxIntegrity: 72,
      maxUtilitySlots: 4,
      isPractice: false,
      hackerName: 'Nadia Solis',
      startsWithRandomUtility: true,
      startsWithMethodicalEcho: true,
      preloadedUtility: 'phase_shell',
      hackingDroneActive: false,
      hackingDroneAvailable: false,
    });
  }, []);
  const [s7HackOpen, setS7HackOpen] = useState<boolean>(false);
  const [s7HackState, setS7HackState] = useState<ActiveHackState>(() =>
    buildTutorialHack(),
  );
  const [s7HackWon, setS7HackWon] = useState<boolean>(false);

  // --- SCENE 8 STATE: The Collapse ---
  const [s8Beat, setS8Beat] = useState<number>(0); // 0..4 (4 = cinematic finale + briefing)
  const [s8ShowBriefing, setS8ShowBriefing] = useState<boolean>(false);

  const activeCaptainName = sanitizeCaptainName(
    captain.name,
    DEFAULT_CAPTAIN_NAME,
  );
  const activeShipName = sanitizeShipName(
    captain.shipName,
    DEFAULT_CHAPTER_ZERO_SHIP_NAME,
  );
  const formatCh0Text = useCallback(
    (raw: string): string =>
      raw.replace(/\bPathfinder\b/g, activeShipName),
    [activeShipName],
  );

  const scene = CHAPTER_ZERO_SCENES[sceneIdx] ?? CHAPTER_ZERO_SCENES[0];
  const step = scene.steps[stepIdx] ?? scene.steps[0];
  const speakerMeta = CHAPTER_ZERO_SPEAKERS[step.speaker];
  const fullLineText = formatCh0Text(
    quickMode && step.quickText ? step.quickText : step.text,
  );
  const isTypingDone = reducedMotion || quickMode || typedLen >= fullLineText.length;

  // Persist per-scene progress cleanly on every transition (sandboxed!)
  useEffect(() => {
    saveChapterZeroProgress({
      sceneIndex: sceneIdx,
      stepIndex: stepIdx,
      completedScenes,
      captainProfile: captain,
      quickMode,
      unlockedManualIds,
      isReplay,
      savedAt: Date.now(),
    });
  }, [
    sceneIdx,
    stepIdx,
    completedScenes,
    captain,
    quickMode,
    unlockedManualIds,
    isReplay,
  ]);

  // Auto-unlock Field Manual entries for the active scene with badge notification
  useEffect(() => {
    const newIds = scene.unlocksManualIds.filter(
      (id) => !unlockedManualIds.includes(id),
    );
    if (newIds.length > 0) {
      onUnlockManualEntries(newIds);
      setManualUpdatedBadge(true);
      if (manualBadgeTimerRef.current !== null) {
        window.clearTimeout(manualBadgeTimerRef.current);
      }
      manualBadgeTimerRef.current = window.setTimeout(() => {
        setManualUpdatedBadge(false);
        manualBadgeTimerRef.current = null;
      }, 3600);
    }
  }, [scene, unlockedManualIds, onUnlockManualEntries]);

  useEffect(() => {
    return () => {
      if (manualBadgeTimerRef.current !== null) {
        window.clearTimeout(manualBadgeTimerRef.current);
      }
    };
  }, []);

  // Synthesized Ambient Motif Loop: Calm Orrery Chords (Scenes 1-7) -> Tense Collapse Pulse (Scene 8)
  useEffect(() => {
    if (musicMuted) return;
    let bar = 0;
    const isCollapse = scene.sceneNumber === 8;
    const intervalMs = isCollapse ? 1250 : 2800;
    playChapterZeroAmbientBar(isCollapse ? 'collapse' : 'calm', bar++, musicMuted);
    const id = window.setInterval(() => {
      playChapterZeroAmbientBar(isCollapse ? 'collapse' : 'calm', bar++, musicMuted);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [scene.sceneNumber, musicMuted]);

  // Typewriter effect + speaker blip + spotlight chime on step change
  useEffect(() => {
    setShowHint(false);
    setSpotlightDismissed(false);
    if (step.spotlightTarget) {
      playSpotlightChime();
    }
    if (scene.sceneNumber === 8 && stepIdx === 4) {
      playCommsStaticFade();
    }
    if (reducedMotion || quickMode) {
      setTypedLen(fullLineText.length);
      playDialogueBlip(speakerMeta.blipFreq);
      return;
    }
    setTypedLen(0);
    let cur = 0;
    const id = window.setInterval(() => {
      cur += 3;
      if (cur % 9 === 0) {
        playDialogueBlip(speakerMeta.blipFreq);
      }
      if (cur >= fullLineText.length) {
        setTypedLen(fullLineText.length);
        window.clearInterval(id);
      } else {
        setTypedLen(cur);
      }
    }, 22);
    return () => window.clearInterval(id);
  }, [sceneIdx, stepIdx, fullLineText, reducedMotion, quickMode, speakerMeta.blipFreq, step.spotlightTarget, scene.sceneNumber]);

  // Reset scene-specific sandbox state when jumping cleanly via Scene Selector
  const resetSceneSandbox = useCallback(
    (targetSceneIdx: number) => {
      if (targetSceneIdx === 0) {
        setHudResourceDetail(null);
        setDrawerOpen(false);
      } else if (targetSceneIdx === 1) {
        setS2NodeTagAdded(false);
        setS2Probed(false);
        setS2Jumped(false);
        setS2EventOutcome(null);
      } else if (targetSceneIdx === 2) {
        setS3NadiaAssigned(false);
        setS3ReadingsLogged(2);
        setS3GhostExposed(false);
      } else if (targetSceneIdx === 3) {
        setS4BramStress(18);
        setS4StressTriggered(false);
        setS4RecruitResolved(null);
      } else if (targetSceneIdx === 4) {
        setS5Tab('negotiate');
        setS5NegRound(1);
        setS5TraderMood(48);
        setS5DiscountPct(0);
        setS5Scrap(85);
        setS5Supplies(12);
        setS5Fuel(10);
        setS5SoldMapData(false);
        setS5UpgradeBought(null);
      } else if (targetSceneIdx === 5) {
        setS6Power({weapons: 2, shields: 2, engines: 2, drones: 2});
        setS6Drones({combat: 'docked', defense: 'docked'});
        setS6Enemies([
          {
            id: 'scout',
            name: 'Pirate Scout',
            hull: 14,
            maxHull: 14,
            shields: 1,
            maxShields: 1,
            intent: 'Laser Burst (3 dmg)',
          },
          {
            id: 'escort',
            name: 'Pirate Escort',
            hull: 12,
            maxHull: 12,
            shields: 1,
            maxShields: 1,
            intent: 'Missile Salvo (Interceptable!)',
          },
        ]);
        setS6PlayerHull(30);
        setS6Phase('planning');
        setS6CombatLog([
          'Pirate Scout & Escort locked weapons! Prepare in Planning, then Fire Volley.',
        ]);
      } else if (targetSceneIdx === 6) {
        setS7HackState(buildTutorialHack());
        setS7HackOpen(false);
        setS7HackWon(false);
      } else if (targetSceneIdx === 7) {
        setS8Beat(0);
        setS8ShowBriefing(false);
      }
    },
    [buildTutorialHack],
  );

  const jumpToScene = useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(
        0,
        Math.min(CHAPTER_ZERO_SCENES.length - 1, targetIdx),
      );
      resetSceneSandbox(clamped);
      setSceneIdx(clamped);
      setStepIdx(0);
      setShowPauseMenu(false);
      gameAudio.playConfirmSelect();
    },
    [resetSceneSandbox],
  );

  const advanceStep = useCallback(() => {
    const curScene = CHAPTER_ZERO_SCENES[sceneIdx];
    if (!curScene) return;
    if (stepIdx < curScene.steps.length - 1) {
      const nextStep = stepIdx + 1;
      // Trigger Scene 4 controlled Stress Event right as step 1 begins
      if (sceneIdx === 3 && nextStep === 1) {
        setS4BramStress(76);
        setS4StressTriggered(true);
      }
      // Switch Scene 5 tab cleanly for each guided step
      if (sceneIdx === 4 && nextStep === 1) setS5Tab('market');
      if (sceneIdx === 4 && nextStep === 2) setS5Tab('upgrades');
      setStepIdx(nextStep);
      return;
    }

    // Scene complete -> mark & move to next scene (or finish Chapter 0)
    setCompletedScenes((prev) =>
      prev.includes(sceneIdx) ? prev : [...prev, sceneIdx],
    );
    if (sceneIdx < CHAPTER_ZERO_SCENES.length - 1) {
      const nextScene = sceneIdx + 1;
      resetSceneSandbox(nextScene);
      setSceneIdx(nextScene);
      setStepIdx(0);
      gameAudio.playLevelUpStinger();
    } else {
      clearChapterZeroProgress();
      onCompleteHandoff({
        captainProfile: {
          ...captain,
          name: activeCaptainName,
          shipName: activeShipName,
        },
        isReplay,
        awardTesseraFragment: !isReplay,
      });
    }
  }, [
    sceneIdx,
    stepIdx,
    resetSceneSandbox,
    onCompleteHandoff,
    captain,
    activeCaptainName,
    activeShipName,
    isReplay,
  ]);

  // --- SCENE 6 COMBAT VOLLEY HANDLER (4-Phase Paced Flow) ---
  const handleS6FireVolley = () => {
    if (s6Phase !== 'planning') return;
    setS6Phase('firing');
    gameAudio.playArcadeLaser();

    const nextEnemies = s6Enemies.map((e) => ({...e}));
    const newLogs: string[] = [];

    // Firing phase: Weapons + Ready Combat Drone strike together!
    const wpnBonus = Math.max(0, s6Power.weapons - 2) * 2;
    for (const w of s6Weapons) {
      const target =
        nextEnemies.find((e) => e.id === w.targetEnemyId && e.hull > 0) ??
        nextEnemies.find((e) => e.hull > 0);
      if (!target) continue;
      const dmg = w.dmg + wpnBonus;
      if (target.shields > 0 && w.id !== 'light_missile') {
        target.shields = 0;
        const overflow = Math.max(2, dmg - 3);
        target.hull = Math.max(0, target.hull - overflow);
        newLogs.push(
          `[FIRING] ${w.name} (${w.mode.toUpperCase()}) stripped ${target.name} Shield & dealt ${overflow} Hull dmg!`,
        );
      } else {
        target.hull = Math.max(0, target.hull - dmg);
        newLogs.push(
          `[FIRING] ${w.name} (${w.mode.toUpperCase()}) hit ${target.name} (${w.targetSys.toUpperCase()}) for ${dmg} Hull dmg!`,
        );
      }
    }

    if (s6Drones.combat === 'ready') {
      const dTarget = nextEnemies.find((e) => e.hull > 0);
      if (dTarget) {
        dTarget.hull = Math.max(0, dTarget.hull - 5);
        playDroneFireSfx('combat_drone');
        newLogs.push(
          `[FIRING] Combat Drone Mk I fired alongside volley → ${dTarget.name} (-5 Hull)!`,
        );
      }
    }

    setS6Enemies(nextEnemies);
    const allDead = nextEnemies.every((e) => e.hull <= 0);
    if (allDead) {
      gameAudio.playChiptuneExplosion();
      setS6CombatLog((prev) => [
        'VICTORY! Both Pirate Scout & Escort neutralized! Salvage secured.',
        ...newLogs,
        ...prev,
      ].slice(0, 8));
      setS6Phase('planning');
      if (step.actionRequired === 'win_tutorial_combat') {
        advanceStep();
      }
      return;
    }

    const delay = reducedMotion ? 40 : 320;
    window.setTimeout(() => {
      setS6Phase('enemy_response');
      const respLogs: string[] = [];
      let hullTaken = 0;
      const escortAlive = nextEnemies.find((e) => e.id === 'escort' && e.hull > 0);
      const scoutAlive = nextEnemies.find((e) => e.id === 'scout' && e.hull > 0);
      if (escortAlive) {
        if (s6Drones.defense === 'ready') {
          playDroneFireSfx('defense_drone');
          respLogs.push(
            '[ENEMY RESPONSE] DEFENSE DRONE intercepted Pirate Escort’s incoming missile mid-flight!',
          );
        } else {
          hullTaken += 3;
          respLogs.push('[ENEMY RESPONSE] Pirate Escort missile grazed hull (-3 Hull).');
        }
      }
      if (scoutAlive) {
        if (s6Power.shields >= 2) {
          gameAudio.playShieldBlock();
          respLogs.push(`[ENEMY RESPONSE] ${activeShipName} Shields absorbed Pirate Scout laser burst!`);
        } else {
          hullTaken += 2;
          respLogs.push('[ENEMY RESPONSE] Pirate Scout laser scorched hull (-2 Hull).');
        }
      }
      if (hullTaken > 0) {
        // Safe tutorial floor: never drops below 12 Hull
        setS6PlayerHull((h) => Math.max(12, h - hullTaken));
      }

      setS6CombatLog((prev) => [...respLogs, ...newLogs, ...prev].slice(0, 8));

      window.setTimeout(() => {
        setS6Phase('resolution');
        setS6Drones((prev) => ({
          ...prev,
          combat: prev.combat === 'charging' ? 'ready' : prev.combat,
        }));
        window.setTimeout(() => {
          setS6Phase('planning');
        }, delay);
      }, delay);
    }, delay);
  };

  // --- SCENE 6 POWER ROUTING HELPER (Over-Budget Auto-Trim!) ---
  const handleS6AdjustPower = (
    key: 'weapons' | 'shields' | 'engines' | 'drones',
    delta: number,
  ) => {
    gameAudio.playCrispClick();
    setS6Power((prev) => {
      const nextVal = Math.max(0, Math.min(4, prev[key] + delta));
      const updated = {...prev, [key]: nextVal};
      const total =
        updated.weapons + updated.shields + updated.engines + updated.drones;
      // Over-budget rule: auto-trim another system cleanly so total <= 8 PWR!
      if (total > 8) {
        const order: Array<'engines' | 'shields' | 'weapons' | 'drones'> = [
          'engines',
          'shields',
          'weapons',
          'drones',
        ];
        for (const k of order) {
          if (k !== key && updated[k] > 0) {
            updated[k] -= 1;
            break;
          }
        }
      }
      return updated;
    });
    if (step.actionRequired === 'adjust_combat_power') {
      advanceStep();
    }
  };

  // --- SCENE 8 4-BEAT EMERGENCY ACTION ---
  const handleS8BeatAction = (beatNum: number) => {
    if (beatNum === 1) gameAudio.playPowerupChime();
    else if (beatNum === 2) gameAudio.playArcadeLaser();
    else if (beatNum === 3) gameAudio.playShieldBlock();
    else gameAudio.playChiptuneExplosion();
    setS8Beat(beatNum);
    advanceStep();
  };

  const speakerDisplayName =
    step.speaker === 'captain'
      ? `Captain ${activeCaptainName}`
      : speakerMeta.name;
  const speakerDisplayTitle = formatCh0Text(speakerMeta.title);

  // ============================================================================
  // RENDER ACTIVE SCENE WORKSPACE (SCENES 1–8)
  // ============================================================================
  const renderSceneWorkspace = () => {
    // --------------------------------------------------------------------------
    // SCENE 1: COMMISSIONING (ORRERY DRYDOCK)
    // --------------------------------------------------------------------------
    if (scene.sceneNumber === 1) {
      const bgDef = getCaptainBackgroundDef(captain.background);
      return (
        <div className="flex flex-col gap-3 max-w-5xl mx-auto w-full">
          {/* Interactive Single-Row Top HUD Demo Bar (Spotlighted in Step 3!) */}
          <div
            data-ch0-target="ch0_hud_bar"
            className="w-full rounded-xl bg-[#0b131d] border border-cyan-500/45 px-2.5 py-2 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {[
                {
                  id: 'hull',
                  label: 'HULL 30/30',
                  color: '#34d399',
                  desc: 'Hull Integrity keeps your vessel intact in wormhole shear and combat. Reaching 0 ends the voyage.',
                },
                {
                  id: 'fuel',
                  label: `FUEL ${18 + bgDef.bonusFuel}`,
                  color: '#f59e0b',
                  desc: 'Spent on every wormhole jump (1–3 Fuel). Synthesize emergency Fuel from Scrap or refuel at Stations.',
                },
                {
                  id: 'supplies',
                  label: 'SUP 20',
                  color: '#22d3ee',
                  desc: 'Rations consumed on jumps & Log Readings. Running dry causes crew fatigue and stress.',
                },
                {
                  id: 'scrap',
                  label: `SCRAP ${45 + bgDef.bonusScrap}`,
                  color: '#fbbf24',
                  desc: 'Universal currency for Ship Upgrades, Market Trade, Crew Wages, Weapons, and Repairs.',
                },
                {
                  id: 'probes',
                  label: `PRB ${5 + bgDef.bonusProbes}`,
                  color: '#38bdf8',
                  desc: 'Telemetry Probes scan unknown "?" wormholes before jumping so you never leap blind.',
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setHudResourceDetail(`${item.label}: ${item.desc}`);
                    if (step.actionRequired === 'inspect_hud_resource') {
                      advanceStep();
                    }
                  }}
                  style={{borderColor: `${item.color}66`, color: item.color}}
                  className="min-h-[38px] px-2 rounded-lg bg-[#070c12] hover:bg-[#101f30] border text-[10px] sm:text-xs font-black whitespace-nowrap">
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setMoreHudOpen((v) => !v);
                  setHudResourceDetail(
                    '+MORE OVERFLOW: Shows Reactor Power (8/8 PWR), Sector I Depth, and Cargo Hold (0/6) cleanly on narrow phones!',
                  );
                  if (step.actionRequired === 'inspect_hud_resource') {
                    advanceStep();
                  }
                }}
                className="min-h-[38px] px-2 rounded-lg bg-[#101c2a] border border-slate-600 text-slate-200 text-[10px] sm:text-xs font-bold whitespace-nowrap">
                {moreHudOpen ? 'PWR 8/8 · S1 · CARGO 0/6' : '+More'}
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-2 py-1 rounded bg-emerald-950/80 border border-emerald-500/60 text-emerald-300 text-[10px] font-bold">
                ● AUTOSAVE ON
              </span>
              <button
                type="button"
                data-ch0-target="ch0_collapsible_drawer"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  setDrawerOpen((v) => !v);
                  if (step.actionRequired === 'toggle_drawer') {
                    advanceStep();
                  }
                }}
                className="min-h-[38px] px-2.5 rounded-lg bg-cyan-950/80 border border-cyan-400 text-cyan-200 text-[10px] sm:text-xs font-black">
                {drawerOpen ? '▾ HIDE DRAWER' : '▸ BRIDGE DRAWER'}
              </button>
            </div>
          </div>

          {hudResourceDetail && (
            <div className="rounded-lg bg-cyan-950/50 border border-cyan-400/70 px-3 py-2 text-xs text-cyan-100">
              ℹ {hudResourceDetail}
            </div>
          )}

          {drawerOpen && (
            <div className="rounded-lg bg-[#0b131d] border border-amber-400/60 p-2.5 text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-amber-300">COLLAPSIBLE BRIDGE DRAWER:</strong>{' '}
                In portrait phones, tabs slide up as half-open bottom sheets; in landscape &amp; desktop, this collapses to a slim side rail so the star map stays dominant!
              </span>
              <span className="text-[10px] text-emerald-300 font-bold">
                ✓ Responsive Layout Verified
              </span>
            </div>
          )}

          {/* Main Split: Orrery Drydock + O.S.V. Pathfinder Art & Captain Creation Form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 flex flex-col gap-2.5">
              <div className="rounded-xl bg-[#0b131d] border border-cyan-500/45 overflow-hidden">
                <div className="h-32 sm:h-36">
                  <ChapterZeroSceneArt
                    kind="orrery_drydock"
                    reducedMotion={reducedMotion}
                  />
                </div>
                <div className="p-2.5 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="text-cyan-300 font-black truncate">
                      O.S.V. {activeShipName.toUpperCase()}
                    </div>
                    <div className="text-slate-400 text-[10px]">
                      Orrery Stellar Cartography Corp · Full Survey Suite
                    </div>
                  </div>
                  <div className="w-24 h-12 shrink-0">
                    <PathfinderShipArt
                      view="side"
                      damageState="intact"
                      reducedMotion={reducedMotion}
                    />
                  </div>
                </div>
              </div>

              {/* 4 Starting Tutorial Crew Roll Call */}
              <div className="rounded-xl bg-[#0b131d] border border-slate-800 p-2.5 flex flex-col gap-1.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-300 truncate">
                  {activeShipName.toUpperCase()} STARTING CREW (4 SPECIALISTS)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {PATHFINDER_TUTORIAL_CREW.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg bg-[#070c12] border border-slate-800 p-2 flex items-start gap-2">
                      <ChapterZeroPortraitSvg
                        speaker={m.speakerId}
                        reducedMotion={reducedMotion}
                        className="w-10 h-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <div
                          className="text-[11px] font-black truncate"
                          style={{color: m.accentColor}}>
                          {m.name}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">
                          {m.roleTitle}
                        </div>
                        <div className="text-[9px] text-slate-300 italic line-clamp-2 mt-0.5">
                          {formatCh0Text(quickMode ? m.quickIntroLine : m.introLine)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive Captain Creation Card */}
            <div
              data-ch0-target="ch0_captain_form"
              className="lg:col-span-7 rounded-xl bg-[#0b131d] border-2 border-cyan-400/70 p-3 sm:p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-cyan-400">
                    ORRERY COMMISSIONING DOSSIER
                  </div>
                  <h3 className="driftline-display text-sm sm:text-base font-black text-slate-100">
                    CREATE YOUR CAPTAIN
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setConfirmSkipTutorial(true);
                  }}
                  className="min-h-[38px] px-2.5 rounded-lg bg-[#070c12] border border-slate-600 hover:border-amber-400 text-slate-300 hover:text-amber-200 text-[10px] font-bold">
                  Skip Tutorial →
                </button>
              </div>

              {/* Captain Name, Ship Name & Live Portrait Preview */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <ChapterZeroPortraitSvg
                  speaker="captain"
                  captainPresetId={captain.portraitId}
                  reducedMotion={reducedMotion}
                  className="w-16 h-16 shrink-0"
                />
                <div className="w-full flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                      <label htmlFor="ch0-captain-name" className="text-cyan-300">
                        Captain Name
                      </label>
                      <span className="text-[9px] text-slate-500">
                        {captain.name.length}/{MAX_CAPTAIN_NAME_LEN}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <input
                        id="ch0-captain-name"
                        type="text"
                        maxLength={MAX_CAPTAIN_NAME_LEN}
                        value={captain.name}
                        onChange={(e) =>
                          setCaptain((prev) => ({...prev, name: e.target.value}))
                        }
                        placeholder={DEFAULT_CAPTAIN_NAME}
                        className="flex-1 min-w-0 min-h-[44px] rounded-lg bg-[#070c12] border border-cyan-500/60 focus:border-cyan-300 outline-none px-2.5 text-sm font-black text-cyan-200"
                      />
                      <button
                        type="button"
                        title="Randomize Captain Name"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          setCaptain((prev) => ({
                            ...prev,
                            name: pickRandomCaptainName(prev.name),
                          }));
                        }}
                        className="min-h-[44px] px-2 rounded-lg bg-[#101c2a] border border-slate-700 hover:border-cyan-400 text-cyan-200 text-xs font-black shrink-0">
                        🎲
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                      <label htmlFor="ch0-ship-name" className="text-amber-300">
                        Ship Name (O.S.V.)
                      </label>
                      <span className="text-[9px] text-slate-500">
                        {(captain.shipName ?? '').length}/{MAX_SHIP_NAME_LEN}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <input
                        id="ch0-ship-name"
                        type="text"
                        maxLength={MAX_SHIP_NAME_LEN}
                        value={captain.shipName ?? ''}
                        onChange={(e) =>
                          setCaptain((prev) => ({
                            ...prev,
                            shipName: e.target.value,
                          }))
                        }
                        placeholder={DEFAULT_CHAPTER_ZERO_SHIP_NAME}
                        className="flex-1 min-w-0 min-h-[44px] rounded-lg bg-[#070c12] border border-amber-500/60 focus:border-amber-300 outline-none px-2.5 text-sm font-black text-amber-200"
                      />
                      <button
                        type="button"
                        title="Randomize Ship Name"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          setCaptain((prev) => ({
                            ...prev,
                            shipName: pickRandomShipName(prev.shipName),
                          }));
                        }}
                        className="min-h-[44px] px-2 rounded-lg bg-[#101c2a] border border-slate-700 hover:border-amber-400 text-amber-200 text-xs font-black shrink-0">
                        🎲
                      </button>
                      {(captain.shipName ?? '').trim() !==
                        DEFAULT_CHAPTER_ZERO_SHIP_NAME && (
                        <button
                          type="button"
                          title="Reset ship name to Pathfinder"
                          onClick={() => {
                            gameAudio.playCrispClick();
                            setCaptain((prev) => ({
                              ...prev,
                              shipName: DEFAULT_CHAPTER_ZERO_SHIP_NAME,
                            }));
                          }}
                          className="min-h-[44px] px-2 rounded-lg bg-[#070c12] border border-slate-700 hover:border-slate-400 text-slate-300 text-[10px] font-bold shrink-0">
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 6 Portrait Presets */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  Appearance &amp; Species ({captain.species})
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {CAPTAIN_PORTRAIT_PRESETS.map((preset) => {
                    const selected = captain.portraitId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          setCaptain((prev) => ({
                            ...prev,
                            portraitId: preset.id as CaptainPortraitPresetId,
                            species: preset.species,
                          }));
                        }}
                        style={{
                          borderColor: selected ? preset.accentColor : '#1e293b',
                        }}
                        className={`p-1.5 rounded-lg border-2 flex flex-col items-center gap-1 transition-colors ${
                          selected ? 'bg-[#102234]' : 'bg-[#070c12] hover:bg-[#0e1a28]'
                        }`}>
                        <ChapterZeroPortraitSvg
                          speaker="captain"
                          captainPresetId={preset.id}
                          reducedMotion={reducedMotion}
                          className="w-10 h-10"
                        />
                        <span className="text-[8px] font-bold text-slate-200 truncate w-full text-center">
                          {preset.species}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Balanced Backgrounds */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  Service Background (Main-Game Starting Bonus)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {CAPTAIN_BACKGROUNDS.map((bg) => {
                    const active = captain.background === bg.id;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          setCaptain((prev) => ({
                            ...prev,
                            background: bg.id as CaptainBackgroundId,
                          }));
                        }}
                        style={{
                          borderColor: active ? bg.accentColor : '#1e293b',
                        }}
                        className={`min-h-[54px] p-2 rounded-lg border-2 text-left flex flex-col gap-0.5 transition-colors ${
                          active ? 'bg-[#102234]' : 'bg-[#070c12] hover:bg-[#0e1a28]'
                        }`}>
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="text-xs font-black"
                            style={{color: bg.accentColor}}>
                            {bg.name}
                          </span>
                          {active && (
                            <span className="text-[9px] font-black text-emerald-300">
                              ✓ SELECTED
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-bold text-amber-200">
                          {bg.bonusSummary}
                        </div>
                        <div className="text-[9px] text-slate-400 leading-tight">
                          {bg.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {step.actionRequired === 'commission_captain' && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    setCaptain((prev) => ({
                      ...prev,
                      name: sanitizeCaptainName(prev.name, DEFAULT_CAPTAIN_NAME),
                      shipName: sanitizeShipName(
                        prev.shipName,
                        DEFAULT_CHAPTER_ZERO_SHIP_NAME,
                      ),
                    }));
                    advanceStep();
                  }}
                  className="w-full min-h-[48px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2">
                  <CheckCircle2 size={18} className="shrink-0" />
                  <span className="truncate">
                    COMMISSION O.S.V. {activeShipName.toUpperCase()} AS CAPT.{' '}
                    {activeCaptainName.toUpperCase()}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    // --------------------------------------------------------------------------
    // SCENE 2: THE SURVEY ROUTE (FIRST JUMPS)
    // --------------------------------------------------------------------------
    if (scene.sceneNumber === 2) {
      return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 max-w-5xl mx-auto w-full">
          {/* Interactive Mini-Sector Map */}
          <div className="lg:col-span-7 rounded-xl bg-[#060c13] border border-cyan-500/50 p-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
              <span className="font-black text-cyan-300 uppercase">
                PROVING VERGE // MINI-SECTOR STAR CHART
              </span>
              <div className="flex flex-wrap gap-1.5 text-[9px] font-bold">
                <span className="text-emerald-300">● Stable</span>
                <span className="text-amber-300">● Decaying</span>
                <span className="text-red-400">● Collapsing</span>
                <span className="text-sky-300">→ One-Way</span>
                <span className="text-slate-400">? Unknown</span>
              </div>
            </div>

            <svg
              viewBox="0 0 420 220"
              className="w-full h-52 sm:h-60 rounded-lg bg-[#04080e] border border-slate-800">
              {/* Edges */}
              {/* Drydock -> Helios Relay (Stable, 1F) */}
              <line x1="66" y1="115" x2="178" y2="62" stroke="#10b981" strokeWidth="2.6" />
              <text x="115" y="78" fill="#6ee7b7" fontSize="9" fontFamily="monospace">
                STABLE · 1F
              </text>

              {/* Drydock -> Driftpoint Beacon (Unknown ? until Probed!) */}
              <line
                x1="66"
                y1="115"
                x2="224"
                y2="132"
                stroke={s2Probed ? '#22d3ee' : '#64748b'}
                strokeWidth={s2Probed ? 3 : 2.2}
                strokeDasharray={s2Probed ? undefined : '6 5'}
              />
              <text
                x="128"
                y="142"
                fill={s2Probed ? '#67e8f9' : '#cbd5e1'}
                fontSize="9.5"
                fontWeight="800"
                fontFamily="monospace">
                {s2Probed ? 'STABLE · CLEAR · 1F' : '??? UNKNOWN'}
              </text>

              {/* Helios -> Ember Rift (Decaying, One-Way) */}
              <line x1="178" y1="62" x2="334" y2="54" stroke="#f59e0b" strokeWidth="2" strokeDasharray="7 4" />
              <text x="234" y="48" fill="#fcd34d" fontSize="8.5" fontFamily="monospace">
                DECAYING → 1-WAY
              </text>

              {/* Driftpoint -> Shattered Hulk (Collapsing, Radiation) */}
              <line x1="224" y1="132" x2="352" y2="168" stroke="#ef4444" strokeWidth="2" strokeDasharray="4 4" />
              <text x="260" y="166" fill="#fca5a5" fontSize="8.5" fontFamily="monospace">
                COLLAPSING · RAD
              </text>

              {/* Nodes */}
              {/* Orrery Drydock */}
              <circle cx="66" cy="115" r="14" fill="#0c2233" stroke="#22d3ee" strokeWidth="2.5" />
              <text x="66" y="142" textAnchor="middle" fill="#e2f5ff" fontSize="9" fontFamily="monospace">
                Orrery Drydock
              </text>

              {/* Helios Relay (Station) */}
              <circle cx="178" cy="62" r="13" fill="#0b2426" stroke="#38bdf8" strokeWidth="2.2" />
              <text x="178" y="88" textAnchor="middle" fill="#7dd3fc" fontSize="9" fontFamily="monospace">
                Helios Relay {s2NodeTagAdded ? '[TAGGED]' : ''}
              </text>

              {/* Driftpoint Beacon (Target) */}
              <circle
                cx="224"
                cy="132"
                r="14"
                fill={s2Probed ? '#0e2c3a' : '#111827'}
                stroke={s2Probed ? '#fbbf24' : '#64748b'}
                strokeWidth="2.6"
              />
              <text x="224" y="136" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="900">
                {s2Probed ? '◈' : '?'}
              </text>
              <text x="224" y="159" textAnchor="middle" fill="#fde68a" fontSize="9" fontFamily="monospace">
                {s2Probed ? 'Driftpoint Beacon' : 'Uncharted System'}
              </text>

              {/* Ember Rift (Fog) */}
              <circle cx="334" cy="54" r="11" fill="#1b102c" stroke="#a78bfa" strokeOpacity="0.6" strokeWidth="1.8" />
              <text x="334" y="77" textAnchor="middle" fill="#c4b5fd" fontSize="8.5" fontFamily="monospace">
                Ember Nebula (Fog)
              </text>

              {/* Shattered Hulk (Fog) */}
              <circle cx="352" cy="168" r="11" fill="#21120c" stroke="#fb923c" strokeOpacity="0.6" strokeWidth="1.8" />
              <text x="352" y="191" textAnchor="middle" fill="#fdba74" fontSize="8.5" fontFamily="monospace">
                Derelict Hulk (Fog)
              </text>

              {/* O.S.V. Pathfinder Ship Marker */}
              <g
                transform={
                  s2Jumped
                    ? 'translate(224, 110)'
                    : 'translate(66, 93)'
                }>
                <polygon
                  points="-11,-5 12,0 -11,5 -7,0"
                  fill="#22d3ee"
                  stroke="#f8fafc"
                  strokeWidth="1.2"
                />
              </g>
            </svg>
          </div>

          {/* Right Action Inspector */}
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            {/* Step 1: Tag & Note */}
            <div
              data-ch0-target="ch0_note_tag"
              className="rounded-xl bg-[#0b131d] border border-sky-500/45 p-3 flex flex-col gap-2">
              <div className="text-[10px] font-black uppercase text-sky-300">
                SYSTEM NOTES &amp; TAGS // HELIOS RELAY
              </div>
              <input
                type="text"
                value={s2NodeNote}
                onChange={(e) => setS2NodeNote(e.target.value)}
                className="w-full min-h-[40px] rounded-lg bg-[#070c12] border border-slate-700 px-2.5 text-xs text-slate-100"
              />
              <button
                type="button"
                disabled={s2NodeTagAdded}
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  setS2NodeTagAdded(true);
                  if (step.actionRequired === 'add_note_tag') advanceStep();
                }}
                className="min-h-[44px] rounded-lg bg-sky-400 hover:bg-sky-300 disabled:bg-emerald-950 disabled:text-emerald-300 text-slate-950 font-black text-xs">
                {s2NodeTagAdded ? '✓ TAGGED: SAFE RELAY' : '+ ADD TAG & SAVE NOTE'}
              </button>
            </div>

            {/* Step 2 & 3: Probe & Jump */}
            <div className="rounded-xl bg-[#0b131d] border border-cyan-500/45 p-3 flex flex-col gap-2">
              <div className="text-[10px] font-black uppercase text-cyan-300">
                CORRIDOR ACTIONS // DRIFTPOINT BEACON
              </div>
              <button
                type="button"
                data-ch0-target="ch0_launch_probe"
                disabled={!s2NodeTagAdded || s2Probed}
                onClick={() => {
                  gameAudio.playArcadeLaser();
                  setS2Probed(true);
                  if (step.actionRequired === 'launch_probe') advanceStep();
                }}
                className="min-h-[46px] rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-black text-xs">
                {s2Probed
                  ? '✓ PROBE TELEMETRY RECEIVED (STABLE · 1 FUEL)'
                  : 'LAUNCH TELEMETRY PROBE (-1 PROBE)'}
              </button>

              <button
                type="button"
                data-ch0-target="ch0_engage_jump"
                disabled={!s2Probed || s2Jumped}
                onClick={() => {
                  gameAudio.playPowerupChime();
                  setS2Jumped(true);
                  if (step.actionRequired === 'engage_jump') advanceStep();
                }}
                className="min-h-[46px] rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-black text-xs">
                {s2Jumped
                  ? '✓ ARRIVED AT DRIFTPOINT BEACON'
                  : 'ENGAGE WORMHOLE JUMP (-1 FUEL, -1 SUPPLY)'}
              </button>
            </div>

            {/* Step 4: Guided Arrival Event */}
            {s2Jumped && (
              <div
                data-ch0-target="ch0_arrival_event"
                className="rounded-xl bg-[#0b131d] border-2 border-amber-400/80 p-3 flex flex-col gap-2">
                <div className="text-[10px] font-black uppercase text-amber-300">
                  ARRIVAL EVENT // DRIFTING ORRERY BUOY
                </div>
                <p className="text-xs text-slate-200 leading-snug">
                  An older Orrery marker buoy tumbles beside the jump point with
                  an intact telemetry spool.
                </p>
                {s2EventOutcome ? (
                  <div className="rounded-lg bg-emerald-950/70 border border-emerald-400 p-2 text-xs text-emerald-200 font-bold">
                    ✓ {s2EventOutcome}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playCoinPickup();
                        setS2EventOutcome(
                          'Sora matched the buoy’s spin cleanly (+15 Scrap, +1 Lab Data, +4 Loyalty)!',
                        );
                        if (step.actionRequired === 'resolve_arrival_event') {
                          advanceStep();
                        }
                      }}
                      className="min-h-[44px] px-3 py-2 rounded-lg bg-[#070c12] hover:bg-cyan-950 border border-cyan-400 text-left text-xs">
                      <span className="font-black text-cyan-300">
                        [PILOTING · 95% (Sora Lv.4)]
                      </span>{' '}
                      <span className="text-slate-200">
                        Match spin &amp; reel in spool
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playCoinPickup();
                        setS2EventOutcome(
                          'Nadia decrypted the remote broadcast (+15 Scrap, +2 Lab Data)!',
                        );
                        if (step.actionRequired === 'resolve_arrival_event') {
                          advanceStep();
                        }
                      }}
                      className="min-h-[44px] px-3 py-2 rounded-lg bg-[#070c12] hover:bg-violet-950 border border-violet-400 text-left text-xs">
                      <span className="font-black text-violet-300">
                        [SCIENCE · 95% (Nadia Lv.4)]
                      </span>{' '}
                      <span className="text-slate-200">
                        Download telemetry remotely
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      );
    }

    // --------------------------------------------------------------------------
    // SCENE 3: FAINT ECHOES (EXIT SIGNAL)
    // --------------------------------------------------------------------------
    if (scene.sceneNumber === 3) {
      const bars = s3NadiaAssigned ? 3 : 2;
      return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 max-w-5xl mx-auto w-full">
          {/* Left: Exit Signal Meter + Triangulation Chart */}
          <div className="lg:col-span-7 rounded-xl bg-[#0b131d] border border-amber-400/60 p-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-black uppercase text-amber-300">
                  GRAVIMETRIC EXIT SIGNAL RECEIVER
                </div>
                <div className="text-xs text-slate-300">
                  {s3NadiaAssigned
                    ? 'Signal Strength 3/5 ▲ WARMER (Nadia on Sensors)'
                    : 'Signal Strength 2/5 (?) UNCERTAIN — No Sensor Officer'}
                </div>
              </div>
              <div className="flex items-end gap-1 bg-[#070c12] border border-slate-700 rounded-lg px-2.5 py-1.5">
                {[1, 2, 3, 4, 5].map((b) => (
                  <div
                    key={b}
                    className="w-2.5 rounded-sm transition-all"
                    style={{
                      height: `${6 + b * 4}px`,
                      backgroundColor:
                        b <= bars
                          ? s3NadiaAssigned
                            ? '#fbbf24'
                            : '#94a3b8'
                          : '#1e293b',
                    }}
                  />
                ))}
                <span className="ml-1.5 text-xs font-black text-emerald-300">
                  {s3NadiaAssigned ? '▲' : '?'}
                </span>
              </div>
            </div>

            {/* Interactive Triangulation + Nebula + Ghost Echo Chart */}
            <svg
              viewBox="0 0 420 200"
              className="w-full h-48 rounded-lg bg-[#050a10] border border-slate-800">
              {/* Triangulation Zone (Appears at 3 readings!) */}
              {s3ReadingsLogged >= 3 && (
                <g>
                  <circle
                    cx="326"
                    cy="86"
                    r="58"
                    fill="rgba(34,211,238,0.12)"
                    stroke="#22d3ee"
                    strokeWidth="2"
                    strokeDasharray="7 4"
                  />
                  <text
                    x="326"
                    y="156"
                    textAnchor="middle"
                    fill="#67e8f9"
                    fontSize="9"
                    fontWeight="800"
                    fontFamily="monospace">
                    TRIANGULATION ZONE (3/3)
                  </text>
                </g>
              )}

              {/* Nebula Interference Cloud */}
              <ellipse
                cx="166"
                cy="144"
                rx="46"
                ry="26"
                fill="rgba(167,139,250,0.16)"
                stroke="#a78bfa"
                strokeDasharray="4 4"
              />
              <text x="166" y="148" textAnchor="middle" fill="#ddd6fe" fontSize="8.5" fontFamily="monospace">
                NEBULA (?) STATIC
              </text>

              {/* Ghost Echo (False Signal!) */}
              <circle
                cx="228"
                cy="58"
                r="14"
                fill={s3GhostExposed ? '#1e293b' : '#3b1510'}
                stroke={s3GhostExposed ? '#64748b' : '#f97316'}
                strokeWidth="2.2"
                strokeDasharray="3 3"
              />
              <text
                x="228"
                y="36"
                textAnchor="middle"
                fill={s3GhostExposed ? '#94a3b8' : '#fdba74'}
                fontSize="9"
                fontWeight="800"
                fontFamily="monospace">
                {s3GhostExposed
                  ? '✖ [FALSE GHOST ECHO]'
                  : '4/5 SPIKE (SUSPECT)'}
              </text>

              {/* True Exit Node inside Triangulation Zone */}
              <circle
                cx="332"
                cy="82"
                r="13"
                fill="#0b2833"
                stroke="#fbbf24"
                strokeWidth="2.6"
              />
              <text x="332" y="86" textAnchor="middle" fill="#fde68a" fontSize="11" fontWeight="900">
                ✦
              </text>
              <text x="332" y="108" textAnchor="middle" fill="#fbbf24" fontSize="9" fontWeight="800" fontFamily="monospace">
                TRUE EXIT
              </text>

              {/* Logged Reading Pins */}
              <circle cx="62" cy="54" r="6" fill="#22d3ee" />
              <circle cx="96" cy="148" r="6" fill="#22d3ee" />
              {s3ReadingsLogged >= 3 && <circle cx="192" cy="102" r="7" fill="#34d399" />}
            </svg>
          </div>

          {/* Right: Guided Actions & Sensor Upgrade Preview */}
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            <button
              type="button"
              data-ch0-target="ch0_assign_sensors"
              disabled={s3NadiaAssigned}
              onClick={() => {
                gameAudio.playConfirmSelect();
                setS3NadiaAssigned(true);
                if (step.actionRequired === 'assign_sensors') advanceStep();
              }}
              className="min-h-[48px] px-3 rounded-xl bg-violet-400 hover:bg-violet-300 disabled:bg-emerald-950 disabled:text-emerald-300 text-slate-950 font-black text-xs">
              {s3NadiaAssigned
                ? '✓ NADIA SOLIS ASSIGNED TO SENSORS'
                : '1. ASSIGN NADIA SOLIS (SCIENCE LV.4) → SENSORS'}
            </button>

            <button
              type="button"
              data-ch0-target="ch0_log_reading"
              disabled={!s3NadiaAssigned || s3ReadingsLogged >= 3}
              onClick={() => {
                gameAudio.playPowerupChime();
                setS3ReadingsLogged(3);
                if (step.actionRequired === 'log_reading') advanceStep();
              }}
              className="min-h-[48px] px-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-black text-xs">
              {s3ReadingsLogged >= 3
                ? '✓ TRIANGULATION ZONE COMPUTED (3/3 READINGS)'
                : '2. LOG READING (-1 SUPPLY) → TRIANGULATE'}
            </button>

            <button
              type="button"
              data-ch0-target="ch0_expose_ghost"
              disabled={s3ReadingsLogged < 3 || s3GhostExposed}
              onClick={() => {
                gameAudio.playLevelUpStinger();
                setS3GhostExposed(true);
                if (step.actionRequired === 'expose_ghost') advanceStep();
              }}
              className="min-h-[48px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-black text-xs">
              {s3GhostExposed
                ? '✓ GHOST ECHO EXPOSED — TRUE EXIT CONFIRMED'
                : '3. RUN ECHO FILTER & EXPOSE GHOST ECHO'}
            </button>

            <div className="rounded-xl bg-[#0b131d] border border-slate-800 p-2.5 text-[10px] text-slate-300 flex flex-col gap-1">
              <div className="font-black text-cyan-300 uppercase">
                SENSOR UPGRADE TIER PREVIEW (LV.1–5)
              </div>
              <div>• Lv.1: Basic 5-bar signal &amp; adjacent scan</div>
              <div>• Lv.2–3: Auto-scan adjacent links &amp; narrower bearing arc</div>
              <div>• Lv.4–5: Auto-expose Ghost Echoes &amp; deep Relic Site sweeps</div>
            </div>
          </div>
        </div>
      );
    }

    // --------------------------------------------------------------------------
    // SCENE 4: CREW QUARTERS (CREW MANAGEMENT & FULL-CAPACITY SWAP)
    // --------------------------------------------------------------------------
    if (scene.sceneNumber === 4) {
      const stations: Array<{id: StationKey; label: string}> = [
        {id: 'helm', label: 'Helm'},
        {id: 'propulsion', label: 'Engines'},
        {id: 'weapons', label: 'Weapons'},
        {id: 'sensors', label: 'Sensors'},
        {id: 'medbay', label: 'Medbay'},
        {id: 'lab', label: 'Lab'},
      ];
      return (
        <div className="flex flex-col gap-3 max-w-5xl mx-auto w-full">
          {/* 4 Crew Cards with Interactive Station Assignments */}
          <div
            data-ch0-target="ch0_crew_stations"
            className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {PATHFINDER_TUTORIAL_CREW.map((c) => {
              const isBram = c.id === 'ch0_crew_mechanic';
              const stress = isBram ? s4BramStress : 16;
              const curStation = s4CrewStations[c.id] ?? c.station;
              return (
                <div
                  key={c.id}
                  className={`rounded-xl bg-[#0b131d] border p-3 flex flex-col gap-2 ${
                    isBram && stress >= 70
                      ? 'border-red-400 bg-red-950/20'
                      : 'border-slate-800'
                  }`}>
                  <div className="flex items-start gap-2.5">
                    <ChapterZeroPortraitSvg
                      speaker={c.speakerId}
                      reducedMotion={reducedMotion}
                      className="w-12 h-12 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="text-xs font-black truncate"
                          style={{color: c.accentColor}}>
                          {c.name}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-300">
                          Loyalty 78
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {c.species} · {c.roleTitle} · Traits:{' '}
                        {c.personalityTraits.join(', ')}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[10px]">
                        <span
                          className={
                            stress >= 70
                              ? 'text-red-300 font-black'
                              : 'text-cyan-300 font-bold'
                          }>
                          Stress: {stress}%{stress >= 70 ? ' (⚠ QUIRK RISK!)' : ''}
                        </span>
                        {c.bondLabel && (
                          <span className="text-amber-300">♥ {c.bondLabel}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Clickable Station Assignment Strip */}
                  <div className="flex flex-wrap gap-1">
                    {stations.map((st) => {
                      const active = curStation === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            gameAudio.playCrispClick();
                            setS4CrewStations((prev) => ({
                              ...prev,
                              [c.id]: st.id,
                            }));
                            if (step.actionRequired === 'reassign_station') {
                              advanceStep();
                            }
                          }}
                          className={`min-h-[34px] px-2 rounded border text-[10px] font-bold ${
                            active
                              ? 'bg-cyan-400 text-slate-950 border-cyan-200 font-black'
                              : 'bg-[#070c12] border-slate-700 text-slate-300 hover:border-cyan-400'
                          }`}>
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Step 2: Controlled Stress Event Mitigation */}
          {s4StressTriggered && s4BramStress >= 70 && (
            <div
              data-ch0-target="ch0_stress_relief"
              className="rounded-xl bg-red-950/45 border-2 border-red-400 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-red-100">
                <strong className="text-red-300">STRESS EVENT:</strong> Bram Tovak
                hit 76% Stress! High stress reduces skill checks and risks Quirks
                (Paranoia / Insomnia / Insubordination).
              </div>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playPowerupChime();
                  setS4BramStress(44);
                  if (step.actionRequired === 'relieve_stress') advanceStep();
                }}
                className="min-h-[44px] px-4 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs">
                MEDBAY DECOMPRESSION (-32 STRESS)
              </button>
            </div>
          )}

          {/* Step 3: Stranded Survivor Rescue & Full-Capacity Crew Swap Screen */}
          {stepIdx >= 2 && (
            <div
              data-ch0-target="ch0_recruit_swap"
              className="rounded-xl bg-[#0b131d] border-2 border-amber-400/80 p-3 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-black uppercase text-amber-300">
                    RECRUIT OFFER // QUARTERS AT FULL CAPACITY (4/4)
                  </div>
                  <div className="text-xs font-black text-slate-100">
                    Stranded Survivor: Kaelen Ryn (Solari Astrogator · Piloting 3, Science 3)
                  </div>
                </div>
                {s4RecruitResolved && (
                  <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-200 text-[10px] font-black">
                    ✓ {s4RecruitResolved}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg bg-[#070c12] border border-cyan-500/45 p-2.5 flex flex-col gap-1.5">
                  <div className="font-black text-cyan-300">
                    OPTION A: CREW SWAP SCREEN
                  </div>
                  <div className="text-slate-300">
                    Swap Kaelen in for a crewmate (who safely transfers to Orrery
                    shuttle). Impact preview:{' '}
                    <span className="text-amber-300 font-bold">
                      Bonded partner -6 Loyalty
                    </span>
                    .
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {PATHFINDER_TUTORIAL_CREW.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setS4SelectedSwapId(m.id)}
                        className={`px-2 py-1 rounded border text-[10px] font-bold ${
                          s4SelectedSwapId === m.id
                            ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                            : 'bg-[#0b131d] border-slate-700 text-slate-300'
                        }`}>
                        {m.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playConfirmSelect();
                      setS4RecruitResolved('Swap Preview Confirmed');
                      if (step.actionRequired === 'resolve_recruit') advanceStep();
                    }}
                    className="min-h-[42px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs">
                    SIMULATE CREW SWAP (SANDBOX)
                  </button>
                </div>

                <div className="rounded-lg bg-[#070c12] border border-amber-500/45 p-2.5 flex flex-col justify-between gap-1.5">
                  <div>
                    <div className="font-black text-amber-300">
                      OPTION B: TRANSFER TO ORRERY PICKUP / LEAVE BEHIND
                    </div>
                    <div className="text-slate-300 mt-0.5">
                      Morale/Loyalty Impact Preview if abandoned in deep space:{' '}
                      <span className="text-red-300 font-bold">
                        Idealist crew -8 Loyalty, +5 Stress
                      </span>
                      ; here in Drydock corridor, Orrery rescue tug retrieves them
                      safely!
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playConfirmSelect();
                      setS4RecruitResolved('Orrery Rescue Tug Called');
                      if (step.actionRequired === 'resolve_recruit') advanceStep();
                    }}
                    className="min-h-[42px] rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs">
                    KEEP 4/4 CREW &amp; CALL ORRERY TUG
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // --------------------------------------------------------------------------
    // SCENE 5: PORT OF CALL (STATION, MARKET, CREW SERVICES & 3-ROUND NEGOTIATION)
    // --------------------------------------------------------------------------
    if (scene.sceneNumber === 5) {
      const priceMult = 1 - s5DiscountPct / 100;
      const supplyPrice = Math.max(4, Math.round(12 * priceMult));
      const fuelPrice = Math.max(4, Math.round(10 * priceMult));
      const moodLabel =
        s5TraderMood >= 75
          ? 'GENEROUS (20% OFF)'
          : s5TraderMood >= 55
            ? 'RECEPTIVE (12% OFF)'
            : 'WARY (STANDARD)';

      const handleNegChoice = (moodDelta: number) => {
        gameAudio.playConfirmSelect();
        const nextMood = Math.max(20, Math.min(95, s5TraderMood + moodDelta));
        setS5TraderMood(nextMood);
        if (s5NegRound < 3) {
          setS5NegRound((r) => r + 1);
        } else {
          const disc = nextMood >= 70 ? 20 : 12;
          setS5DiscountPct(disc);
          gameAudio.playPowerupChime();
          if (step.actionRequired === 'complete_negotiation') advanceStep();
        }
      };

      return (
        <div className="flex flex-col gap-2.5 max-w-5xl mx-auto w-full">
          {/* Station Header & Tabs */}
          <div className="rounded-xl bg-[#0b131d] border border-teal-400/60 p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-black text-teal-300 uppercase">
                ORRERY WAYSTATION SIGMA-4 // FACTION STANDING: FRIENDLY (+15)
              </div>
              <div className="text-xs text-slate-200 font-bold">
                Scrap: <span className="text-amber-300">{s5Scrap}S</span> · Supplies:{' '}
                <span className="text-cyan-300">{s5Supplies}</span> · Fuel:{' '}
                <span className="text-emerald-300">{s5Fuel}</span>
                {s5DiscountPct > 0 && (
                  <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-300 text-[10px]">
                    -{s5DiscountPct}% NEGOTIATED
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  {id: 'negotiate', label: '1. Negotiate'},
                  {id: 'market', label: '2. Market'},
                  {id: 'crew', label: 'Crew Services'},
                  {id: 'upgrades', label: '3. Upgrades'},
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setS5Tab(t.id);
                  }}
                  className={`min-h-[38px] px-2.5 rounded-lg border text-[11px] font-black ${
                    s5Tab === t.id
                      ? 'bg-teal-400 text-slate-950 border-teal-200'
                      : 'bg-[#070c12] border-slate-700 text-slate-200'
                  }`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {s5Tab === 'negotiate' && (
            <div
              data-ch0-target="ch0_station_negotiate"
              className="rounded-xl bg-[#0b131d] border-2 border-amber-400/75 p-3 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-amber-300">
                  3-ROUND TRADER NEGOTIATION — ROUND {Math.min(3, s5NegRound)}/3
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-slate-400 font-bold">TRADER MOOD:</span>
                  <div className="w-24 h-2.5 bg-slate-900 rounded overflow-hidden border border-slate-700">
                    <div
                      className="h-full bg-teal-400 transition-all"
                      style={{width: `${s5TraderMood}%`}}
                    />
                  </div>
                  <span className="text-teal-300 font-black">{moodLabel}</span>
                </div>
              </div>

              {s5DiscountPct > 0 ? (
                <div className="rounded-lg bg-emerald-950/70 border border-emerald-400 p-2.5 text-xs text-emerald-200 font-bold">
                  ✓ Deal struck! Factor Korin granted a {s5DiscountPct}% station-wide
                  discount on Market &amp; Upgrades.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleNegChoice(16)}
                    className="min-h-[52px] p-2.5 rounded-lg bg-[#070c12] hover:bg-teal-950 border border-teal-400 text-left text-xs">
                    <div className="font-black text-teal-300">
                      Share Survey Telemetry
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Appeal to Orrery Guild data-sharing (+Mood)
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNegChoice(12)}
                    className="min-h-[52px] p-2.5 rounded-lg bg-[#070c12] hover:bg-cyan-950 border border-cyan-400 text-left text-xs">
                    <div className="font-black text-cyan-300">
                      Cite Waystation Charter
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Steady diplomatic leverage (+Mood)
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNegChoice(8)}
                    className="min-h-[52px] p-2.5 rounded-lg bg-[#070c12] hover:bg-amber-950 border border-amber-400 text-left text-xs">
                    <div className="font-black text-amber-300">
                      Promise Bulk Trade Order
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Pragmatic commercial angle (+Mood)
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {s5Tab === 'market' && (
            <div
              data-ch0-target="ch0_station_market"
              className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#0b131d] border border-cyan-500/50 p-3 flex flex-col gap-2">
                <div className="text-[10px] font-black uppercase text-cyan-300">
                  BUY SUPPLIES &amp; FUEL (DISCOUNTED)
                </div>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCoinPickup();
                    setS5Scrap((s) => Math.max(30, s - supplyPrice));
                    setS5Supplies((v) => v + 6);
                    if (step.actionRequired === 'buy_market_item') advanceStep();
                  }}
                  className="min-h-[46px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center justify-between">
                  <span>BUY +6 SUPPLIES</span>
                  <span>{supplyPrice} SCRAP</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCoinPickup();
                    setS5Scrap((s) => Math.max(30, s - fuelPrice));
                    setS5Fuel((v) => v + 5);
                    if (step.actionRequired === 'buy_market_item') advanceStep();
                  }}
                  className="min-h-[46px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-between">
                  <span>BUY +5 FUEL CELLS</span>
                  <span>{fuelPrice} SCRAP</span>
                </button>
              </div>

              <div className="rounded-xl bg-[#0b131d] border border-emerald-500/45 p-3 flex flex-col gap-2">
                <div className="text-[10px] font-black uppercase text-emerald-300">
                  SELL MAP DATA &amp; STATION BOUNTIES
                </div>
                <button
                  type="button"
                  disabled={s5SoldMapData}
                  onClick={() => {
                    gameAudio.playCoinPickup();
                    setS5SoldMapData(true);
                    setS5Scrap((s) => s + 25);
                    if (step.actionRequired === 'buy_market_item') advanceStep();
                  }}
                  className="min-h-[44px] px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:bg-emerald-950 disabled:text-emerald-300 text-slate-950 font-black text-xs">
                  {s5SoldMapData
                    ? '✓ SOLD SURVEY MAP DATA (+25 SCRAP)'
                    : 'SELL PROVING VERGE MAP DATA (+25 SCRAP)'}
                </button>
                <div className="rounded-lg bg-[#070c12] border border-slate-800 p-2 text-[10px] text-slate-300">
                  <strong className="text-amber-300">STATION JOB BOARD:</strong>{' '}
                  Chart 3 Unknown Filaments (+30S) · Clear Pirate Scout Bounty (+40S)
                </div>
              </div>
            </div>
          )}

          {s5Tab === 'crew' && (
            <div className="rounded-xl bg-[#0b131d] border border-emerald-500/45 p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg bg-[#070c12] border border-slate-800 p-2.5">
                <div className="font-black text-cyan-300">HIRE &amp; DISMISS</div>
                <p className="text-[10px] text-slate-300 mt-1">
                  Run Background Checks before hiring to uncover hidden traits, or
                  dismiss crew safely at stations.
                </p>
              </div>
              <div className="rounded-lg bg-[#070c12] border border-slate-800 p-2.5">
                <div className="font-black text-amber-300">WAGES &amp; PAYROLL</div>
                <p className="text-[10px] text-slate-300 mt-1">
                  Settle crew wages on arrival to boost Loyalty and prevent desertion.
                </p>
              </div>
              <div className="rounded-lg bg-[#070c12] border border-slate-800 p-2.5">
                <div className="font-black text-violet-300">SKILL TRAINING</div>
                <p className="text-[10px] text-slate-300 mt-1">
                  Invest Scrap at docks to promote specialists directly up to Lv.5.
                </p>
              </div>
              <div className="rounded-lg bg-[#070c12] border border-slate-800 p-2.5">
                <div className="font-black text-emerald-300">MEDBAY &amp; SHORE LEAVE</div>
                <p className="text-[10px] text-slate-300 mt-1">
                  Heal injuries, cure stress Quirks, and give the entire crew Shore Leave.
                </p>
              </div>
            </div>
          )}

          {s5Tab === 'upgrades' && (
            <div
              data-ch0-target="ch0_station_upgrades"
              className="rounded-xl bg-[#0b131d] border-2 border-cyan-400/75 p-3 flex flex-col gap-2">
              <div className="text-[10px] font-black uppercase text-cyan-300">
                SHIP UPGRADES BAY — INSTALL ANY 1 UPGRADE
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  {id: 'Sensors Lv.2', cost: 22, desc: '+1 Scan Range & Echo Filter'},
                  {id: 'Engines Lv.2', cost: 22, desc: '-1 Multi-Fuel Jump & +5% Evade'},
                  {id: 'Reactor +1 PWR', cost: 25, desc: '+1 Permanent Reactor Block'},
                  {id: 'Hacking Suite Mk I', cost: 24, desc: '+5 Breach Power & +10 Int'},
                  {id: 'Pulse Laser Mk II', cost: 24, desc: '+2 Weapon Damage'},
                  {id: 'Hardpoint Expansion', cost: 26, desc: 'Upgrade Light → Medium Mount'},
                ].map((upg) => {
                  const owned = s5UpgradeBought === upg.id;
                  return (
                    <button
                      key={upg.id}
                      type="button"
                      disabled={Boolean(s5UpgradeBought)}
                      onClick={() => {
                        gameAudio.playLevelUpStinger();
                        setS5Scrap((s) => Math.max(15, s - upg.cost));
                        setS5UpgradeBought(upg.id);
                        if (step.actionRequired === 'buy_ship_upgrade') advanceStep();
                      }}
                      className={`min-h-[58px] p-2 rounded-lg border text-left flex flex-col justify-between ${
                        owned
                          ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                          : 'bg-[#070c12] hover:bg-cyan-950/60 border-cyan-500/50 text-slate-100 disabled:opacity-50'
                      }`}>
                      <div className="text-[11px] font-black">
                        {owned ? `✓ ${upg.id}` : upg.id}
                      </div>
                      <div className="text-[9px] text-slate-400">{upg.desc}</div>
                      <div className="text-[10px] font-black text-amber-300">
                        {upg.cost} SCRAP
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );
    }

    // --------------------------------------------------------------------------
    // SCENE 6: CONTACT (COMBAT, POWER, WEAPONS, DRONES, TARGETING & EWAR)
    // --------------------------------------------------------------------------
    if (scene.sceneNumber === 6) {
      const totalPwrUsed =
        s6Power.weapons + s6Power.shields + s6Power.engines + s6Power.drones;
      const allDefeated = s6Enemies.every((e) => e.hull <= 0);
      return (
        <div className="flex flex-col gap-2.5 max-w-5xl mx-auto w-full">
          {/* 4-Phase Turn Stepper + Hull/Retry Bar */}
          <div className="rounded-xl bg-[#0b131d] border border-red-500/55 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  {id: 'planning', label: '1. PLANNING'},
                  {id: 'firing', label: '2. FIRING'},
                  {id: 'enemy_response', label: '3. ENEMY RESPONSE'},
                  {id: 'resolution', label: '4. RESOLUTION'},
                ] as const
              ).map((ph) => (
                <span
                  key={ph.id}
                  className={`px-2 py-0.5 rounded font-black ${
                    s6Phase === ph.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-[#070c12] text-slate-400 border border-slate-800'
                  }`}>
                  {ph.label}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-black text-emerald-300">
                {activeShipName.toUpperCase()} HULL: {s6PlayerHull}/30 · SHIELDS:{' '}
                {s6Power.shields}
              </span>
              <button
                type="button"
                onClick={() => {
                  resetSceneSandbox(5);
                  setStepIdx(0);
                  gameAudio.playCrispClick();
                }}
                className="min-h-[32px] px-2 rounded bg-[#070c12] border border-slate-600 text-slate-200 font-bold flex items-center gap-1">
                <RotateCw size={11} /> Free Retry
              </button>
            </div>
          </div>

          {/* Battle Arena: Pathfinder vs 2 Enemies (Scout & Escort) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
            <div className="md:col-span-5 rounded-xl bg-[#070c12] border border-cyan-500/45 p-2.5 flex flex-col justify-between gap-2">
              <div className="h-24">
                <PathfinderShipArt
                  view="top"
                  damageState={s6PlayerHull < 20 ? 'damaged' : 'intact'}
                  reducedMotion={reducedMotion}
                />
              </div>
              {/* Reactor Power Grid */}
              <div
                data-ch0-target="ch0_combat_power"
                className="rounded-lg bg-[#0b131d] border border-amber-400/50 p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] font-black text-amber-300">
                  <span>REACTOR POWER ({totalPwrUsed}/8 PWR)</span>
                  <span className="text-slate-400">Auto-trims over 8</span>
                </div>
                {(
                  [
                    {k: 'weapons', lbl: 'WPN', col: '#fb923c'},
                    {k: 'shields', lbl: 'SHD', col: '#38bdf8'},
                    {k: 'engines', lbl: 'ENG', col: '#34d399'},
                    {k: 'drones', lbl: 'DRN', col: '#14b8a6'},
                  ] as const
                ).map((sys) => (
                  <div
                    key={sys.k}
                    className="flex items-center justify-between gap-1.5 text-[10px]">
                    <span className="font-black w-9" style={{color: sys.col}}>
                      {sys.lbl}
                    </span>
                    <div className="flex-1 flex gap-1">
                      {[1, 2, 3, 4].map((pip) => (
                        <div
                          key={pip}
                          className="h-2.5 flex-1 rounded-sm"
                          style={{
                            backgroundColor:
                              pip <= s6Power[sys.k] ? sys.col : '#1e293b',
                          }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleS6AdjustPower(sys.k, -1)}
                      className="w-7 h-7 rounded bg-[#070c12] border border-slate-700 text-slate-200 font-black">
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => handleS6AdjustPower(sys.k, 1)}
                      className="w-7 h-7 rounded bg-[#070c12] border border-slate-700 text-slate-200 font-black">
                      +
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: 2 Enemies + Per-Weapon Targeting + Drone Bay */}
            <div className="md:col-span-7 flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                {s6Enemies.map((foe) => (
                  <div
                    key={foe.id}
                    className={`rounded-xl border p-2.5 text-xs ${
                      foe.hull <= 0
                        ? 'bg-slate-900/50 border-slate-700 opacity-50'
                        : 'bg-[#1a0b0d] border-red-500/70'
                    }`}>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-black text-red-300">{foe.name}</span>
                      <span className="text-[10px] font-bold text-amber-300">
                        {foe.hull <= 0 ? 'DESTROYED' : `SHD ${foe.shields}`}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-950 rounded overflow-hidden my-1">
                      <div
                        className="h-full bg-red-500 transition-all"
                        style={{
                          width: `${Math.round((foe.hull / foe.maxHull) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Hull {foe.hull}/{foe.maxHull} · Intent:{' '}
                      <span className="text-amber-200">{foe.intent}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Per-Weapon Targeting Panel */}
              <div
                data-ch0-target="ch0_combat_targeting"
                className="rounded-xl bg-[#0b131d] border border-cyan-500/50 p-2.5 flex flex-col gap-1.5">
                <div className="text-[10px] font-black text-cyan-300 uppercase">
                  PER-WEAPON TARGETING (FOCUS / MANUAL / AUTO)
                </div>
                {s6Weapons.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-lg bg-[#070c12] border border-slate-800 p-2 flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                    <div>
                      <span className="font-black text-slate-100">{w.name}</span>{' '}
                      <span className="text-amber-300">
                        → {w.targetEnemyId.toUpperCase()} ({w.targetSys.toUpperCase()})
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(['focus', 'manual', 'auto'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            gameAudio.playCrispClick();
                            setS6Weapons((prev) =>
                              prev.map((item) =>
                                item.id === w.id ? {...item, mode: m} : item,
                              ),
                            );
                            if (step.actionRequired === 'set_weapon_target') {
                              advanceStep();
                            }
                          }}
                          className={`min-h-[30px] px-2 rounded border font-black uppercase ${
                            w.mode === m
                              ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                              : 'bg-[#0b131d] border-slate-700 text-slate-300'
                          }`}>
                          {m}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          setS6Weapons((prev) =>
                            prev.map((item) =>
                              item.id === w.id
                                ? {
                                    ...item,
                                    targetEnemyId:
                                      item.targetEnemyId === 'scout'
                                        ? 'escort'
                                        : 'scout',
                                  }
                                : item,
                            ),
                          );
                          if (step.actionRequired === 'set_weapon_target') {
                            advanceStep();
                          }
                        }}
                        className="min-h-[30px] px-2 rounded border border-amber-400/70 bg-amber-950/60 text-amber-200 font-black">
                        SWAP TARGET
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Drone Bay (Launch in Planning WITHOUT ending turn!) */}
              <div
                data-ch0-target="ch0_combat_drones"
                className="rounded-xl bg-[#0b131d] border border-teal-400/55 p-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UnifiedDroneArt
                    droneId="combat_drone"
                    state={s6Drones.combat === 'docked' ? 'docked' : 'active'}
                    className="w-9 h-9"
                  />
                  <div className="text-[10px]">
                    <div className="font-black text-teal-300">Combat Drone</div>
                    <div className="text-slate-400 uppercase">{s6Drones.combat}</div>
                  </div>
                  <button
                    type="button"
                    disabled={s6Drones.combat !== 'docked'}
                    onClick={() => {
                      playDroneLaunchSfx('combat_drone');
                      setS6Drones((prev) => {
                        const next = {...prev, combat: 'charging' as const};
                        if (
                          next.defense !== 'docked' &&
                          step.actionRequired === 'launch_drones'
                        ) {
                          advanceStep();
                        }
                        return next;
                      });
                    }}
                    className="min-h-[36px] px-2.5 rounded-lg bg-teal-400 hover:bg-teal-300 disabled:bg-emerald-950 disabled:text-emerald-300 text-slate-950 font-black text-[10px]">
                    {s6Drones.combat === 'docked' ? 'LAUNCH' : '✓ LAUNCHED'}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <UnifiedDroneArt
                    droneId="defense_drone"
                    state={s6Drones.defense === 'docked' ? 'docked' : 'active'}
                    className="w-9 h-9"
                  />
                  <div className="text-[10px]">
                    <div className="font-black text-sky-300">Defense Drone</div>
                    <div className="text-slate-400 uppercase">{s6Drones.defense}</div>
                  </div>
                  <button
                    type="button"
                    disabled={s6Drones.defense !== 'docked'}
                    onClick={() => {
                      playDroneLaunchSfx('defense_drone');
                      setS6Drones((prev) => {
                        const next = {...prev, defense: 'ready' as const};
                        if (
                          next.combat !== 'docked' &&
                          step.actionRequired === 'launch_drones'
                        ) {
                          advanceStep();
                        }
                        return next;
                      });
                    }}
                    className="min-h-[36px] px-2.5 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:bg-emerald-950 disabled:text-emerald-300 text-slate-950 font-black text-[10px]">
                    {s6Drones.defense === 'docked' ? 'LAUNCH' : '✓ GUARDING'}
                  </button>
                </div>
              </div>

              {/* Fire Volley CTA OR Stealth/EWAR/Escape Brief */}
              {!allDefeated ? (
                <button
                  type="button"
                  data-ch0-target="ch0_combat_fire"
                  disabled={s6Phase !== 'planning'}
                  onClick={handleS6FireVolley}
                  className="w-full min-h-[48px] rounded-xl bg-red-500 hover:bg-red-400 disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2">
                  <Zap size={17} />
                  {s6Phase === 'planning'
                    ? 'FIRE COORDINATED VOLLEY (ADVANCE 4 PHASES)'
                    : `RESOLVING: ${s6Phase.replace('_', ' ').toUpperCase()}...`}
                </button>
              ) : (
                <div
                  data-ch0-target="ch0_combat_tactics_brief"
                  className="rounded-xl bg-[#0b131d] border-2 border-violet-400/75 p-3 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[10px] font-black uppercase text-violet-300">
                      TACTICAL OPTIONS: ESCAPE, STEALTH CLOAK &amp; EWAR
                    </span>
                    <div className="flex gap-1">
                      {(
                        [
                          {id: 'cloak', label: 'Stealth Cloak'},
                          {id: 'ewar', label: 'EWAR'},
                          {id: 'escape', label: 'Evade / Retreat'},
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setS6TacticsPreview(tab.id)}
                          className={`px-2 py-1 rounded text-[10px] font-black ${
                            s6TacticsPreview === tab.id
                              ? 'bg-violet-400 text-slate-950'
                              : 'bg-[#070c12] text-slate-300 border border-slate-700'
                          }`}>
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-snug">
                    {s6TacticsPreview === 'cloak'
                      ? 'STEALTH CLOAK (Wraith & Nightshade excel): Grants 100% Evasion, 100% safe Retreat, and +50% to 2.5× ambush strikes when decloaking. Passive/Defense drones stay cloaked!'
                      : s6TacticsPreview === 'ewar'
                        ? 'EWAR SUITE (Specter excels): JAM cuts enemy accuracy -50%, HACK locks enemy weapons / overloads reactors / cracks cargo, and SPOOF broadcasts false military IFF to rout electronic foes!'
                        : 'ESCAPE OPTIONS (All Ships): EVADE (+30% Evasion & Shield recharge), NEGOTIATE (Diplomacy ceasefire), BRIBE (pay Scrap to disengage), and RETREAT (engine burn to break lock).'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playConfirmSelect();
                      if (step.actionRequired === 'ack_tactics_brief') advanceStep();
                    }}
                    className="min-h-[44px] rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs">
                    ACKNOWLEDGE TACTICAL BRIEF → SCENE 7
                  </button>
                </div>
              )}

              {/* Short Combat Log */}
              <div className="rounded-lg bg-[#050a10] border border-slate-800 p-2 text-[10px] text-slate-300 max-h-24 overflow-y-auto">
                {s6CombatLog.map((ln, idx) => (
                  <div
                    key={idx}
                    className={idx === 0 ? 'text-cyan-200 font-bold' : 'text-slate-400'}>
                    &gt; {ln}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // --------------------------------------------------------------------------
    // SCENE 7: THE OLD RELIC (RELIC SITE & HEX-GRID HACKING)
    // --------------------------------------------------------------------------
    if (scene.sceneNumber === 7) {
      return (
        <div className="max-w-4xl mx-auto w-full flex flex-col gap-3">
          <div className="rounded-xl bg-[#0b131d] border border-violet-400/65 overflow-hidden grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-5 h-40 md:h-auto">
              <ChapterZeroSceneArt
                kind="old_navy_relic"
                reducedMotion={reducedMotion}
              />
            </div>
            <div className="md:col-span-7 p-3 sm:p-4 flex flex-col justify-between gap-2.5">
              <div>
                <div className="text-[10px] font-black uppercase text-violet-300">
                  OLD NAVY RELIC SITE // VAULT ALPHA (DIFFICULTY: STARTER)
                </div>
                <h3 className="driftline-display text-base font-black text-slate-100 mt-0.5">
                  DERELICT MODULAR ARCHIVE CONTAINER
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mt-1">
                  Breach Daemon loaded: <strong className="text-emerald-300">72 Integrity</strong>{' '}
                  / <strong className="text-cyan-300">26 Power</strong> (Nadia Solis).
                  Follow lower cyan distance numbers, clear blocking red defenses
                  (<strong>Bulkhead Gate</strong>, <strong>Hunter-Trace</strong>,{' '}
                  <strong>Repair Relay</strong>, <strong>Dampener Node</strong>), collect
                  gold <strong>Utilities</strong>, and destroy the white{' '}
                  <strong>Vault Core</strong>!
                </p>
              </div>

              {!s7HackWon ? (
                <button
                  type="button"
                  data-ch0-target="ch0_relic_launch"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    setS7HackState(buildTutorialHack());
                    setS7HackOpen(true);
                    if (step.actionRequired === 'launch_relic_hack') {
                      setStepIdx(1);
                    }
                  }}
                  className="w-full min-h-[48px] rounded-lg bg-violet-400 hover:bg-violet-300 text-slate-950 font-black text-sm">
                  INJECT BREACH DAEMON (START HEX-GRID HACK)
                </button>
              ) : (
                <div
                  data-ch0-target="ch0_relic_reward"
                  className="rounded-lg bg-emerald-950/65 border-2 border-emerald-400 p-3 flex flex-col gap-2">
                  <div className="text-xs font-black text-emerald-300">
                    ★ VAULT CORE BREACHED — OLD NAVY RECOVERY COMPLETE!
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-black">
                    <span className="px-2 py-0.5 rounded bg-violet-950 border border-violet-400 text-violet-200">
                      ⬢ FIRST TESSERA BLUEPRINT FRAGMENT (1/2)
                    </span>
                    <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-400 text-cyan-200">
                      ◆ LORE CODEX: OLD NAVY MODULAR CHARTER
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-400 text-amber-200">
                      CARGO HOLD: 1/6 SLOTS
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playLevelUpStinger();
                      advanceStep();
                    }}
                    className="w-full min-h-[46px] rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs">
                    ARCHIVE TESSERA FRAGMENT &amp; CONTINUE → SCENE 8
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Embedded Real HackingMinigame (Zero-Penalty Instant Retry!) */}
          {s7HackOpen && (
            <div data-ch0-target="ch0_hack_grid">
              <HackingMinigame
                hack={s7HackState}
                reducedMotion={reducedMotion}
                onUpdateHack={(next) => {
                  setS7HackState(next);
                  if (next.status === 'victory') {
                    setS7HackWon(true);
                  }
                }}
                onCompleteHack={(final) => {
                  if (final.status === 'victory') {
                    setS7HackWon(true);
                    setS7HackOpen(false);
                    setStepIdx(2);
                  } else {
                    setS7HackState(buildTutorialHack());
                  }
                }}
                onPracticeRestart={() => {
                  setS7HackState(buildTutorialHack());
                }}
                onClosePractice={() => {
                  setS7HackOpen(false);
                  if (s7HackState.status === 'victory') {
                    setS7HackWon(true);
                    setStepIdx(2);
                  }
                }}
              />
            </div>
          )}
        </div>
      );
    }

    // --------------------------------------------------------------------------
    // SCENE 8: THE COLLAPSE (4-BEAT CLIMAX, CINEMATIC & EXPEDITION BRIEFING)
    // --------------------------------------------------------------------------
    const beats = [
      {
        num: 1,
        label: 'BEAT 1/4: REROUTE REACTOR POWER → STRUCTURAL SHIELDS',
        color: '#facc15',
        detail: 'Divert spare lab & cargo power blocks into forward gravimetric deflectors.',
      },
      {
        num: 2,
        label: 'BEAT 2/4: BURN EMERGENCY FUEL THRUSTERS',
        color: '#fb923c',
        detail: 'Punch full impulse through the collapsing aperture throat before pinch-off!',
      },
      {
        num: 3,
        label: 'BEAT 3/4: HARD HELM VECTOR — EVADE COLLAPSING DEBRIS',
        color: '#22d3ee',
        detail: `Sora banks ${activeShipName} cleanly past sheared survey pylon struts.`,
      },
      {
        num: 4,
        label: 'BEAT 4/4: ISSUE CREW EMERGENCY BRACE & SEAL BULKHEADS',
        color: '#34d399',
        detail: `Dr. Imani & Bram lock crash harnesses as ${activeShipName} flings clear!`,
      },
    ];
    const currentBeatObj = beats[Math.min(3, s8Beat)];

    return (
      <div className="max-w-4xl mx-auto w-full flex flex-col gap-3">
        {s8Beat < 4 ? (
          <div className="rounded-xl bg-[#0b131d] border-2 border-orange-500/80 overflow-hidden flex flex-col">
            <div className="h-44 sm:h-52 relative">
              <ChapterZeroSceneArt
                kind="wormhole_collapse"
                reducedMotion={reducedMotion}
              />
              <div className="absolute top-2 right-2 px-2.5 py-1 rounded bg-red-950/90 border border-red-400 text-red-200 text-[10px] font-black">
                APERTURE INTEGRITY: {Math.max(8, 72 - s8Beat * 20)}%
              </div>
            </div>
            <div className="p-3 sm:p-4 flex flex-col gap-3">
              {/* 4-Beat Progress Strip */}
              <div className="grid grid-cols-4 gap-1.5">
                {beats.map((b) => (
                  <div
                    key={b.num}
                    className={`h-2 rounded ${
                      s8Beat >= b.num
                        ? 'bg-emerald-400'
                        : s8Beat + 1 === b.num
                          ? 'bg-orange-400'
                          : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              <div className="text-xs text-slate-200">
                {currentBeatObj.detail}
              </div>
              <button
                type="button"
                data-ch0-target="ch0_collapse_action"
                onClick={() => handleS8BeatAction(s8Beat + 1)}
                style={{backgroundColor: currentBeatObj.color}}
                className="w-full min-h-[52px] rounded-xl text-slate-950 hover:brightness-110 font-black text-xs sm:text-sm">
                {currentBeatObj.label}
              </button>
            </div>
          </div>
        ) : (
          <div
            data-ch0-target="ch0_collapse_cinematic"
            className="rounded-xl bg-[#070c12] border-2 border-cyan-400/85 overflow-hidden flex flex-col">
            {/* Cinematic Ending Card */}
            {!s8ShowBriefing ? (
              <div className="p-4 sm:p-6 flex flex-col items-center text-center gap-3">
                <div className="w-full max-w-md h-36 rounded-lg overflow-hidden border border-orange-500/50">
                  <ChapterZeroSceneArt
                    kind="wormhole_collapse"
                    reducedMotion={reducedMotion}
                  />
                </div>
                <div className="px-3 py-1 rounded bg-red-950/85 border border-red-500/80 text-red-200 text-xs font-bold italic">
                  &ldquo;Captain—if you can hear this, chart the—[STATIC]—[CARRIER LOST]&rdquo;
                </div>
                <div className="text-[10px] tracking-[0.3em] uppercase text-amber-300 font-black">
                  WORMHOLE APERTURE SNAPPED SHUT // UNCHARTED SPACE
                </div>
                <h2 className="driftline-display text-2xl sm:text-3xl font-black text-cyan-300 tracking-wider">
                  SECTOR I: OUTER DRIFT VERGE
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    setS8ShowBriefing(true);
                  }}
                  className="min-h-[48px] px-6 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-sm">
                  OPEN EXPEDITION BRIEFING →
                </button>
              </div>
            ) : (
              /* Expedition Briefing Card */
              <div className="p-4 sm:p-5 flex flex-col gap-3">
                <div className="border-b border-slate-800 pb-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                    CHAPTER 0 COMPLETE // EXPEDITION BRIEFING
                  </div>
                  <h3 className="driftline-display text-lg sm:text-xl font-black text-cyan-300">
                    CHART THE DRIFT. FIND THE HORIZON GATE.
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-[#0b131d] border border-slate-800 p-2.5">
                    <div className="font-black text-cyan-300">MAIN OBJECTIVE</div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Track the gravimetric Exit Signal across Sectors I–III to reach
                      the Horizon Gate and chart a route home.
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#0b131d] border border-slate-800 p-2.5">
                    <div className="font-black text-amber-300">
                      SCORING, EXTENDED (+3) &amp; ENDLESS
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Clearing Sector III unlocks Extended Voyages (+3 harder sectors)
                      and Endless Mode with Milestone Sectors and safe retirement.
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#0b131d] border border-slate-800 p-2.5">
                    <div className="font-black text-emerald-300">
                      RUN RECAP &amp; CAPTAIN&apos;S ARCHIVE
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Every run archives a 5-tab Logbook Recap, Crew Awards, shareable
                      Seed, and progress toward Nightshade, Shardwing, Halcyon &amp;
                      Tessera.
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#0b131d] border border-violet-500/50 p-2.5">
                    <div className="font-black text-violet-300">
                      CARRYOVER &amp; REWARDS
                    </div>
                    <p className="text-[11px] text-slate-200 mt-0.5">
                      Capt. <strong>{activeCaptainName}</strong> (
                      {getCaptainBackgroundDef(captain.background).name}), O.S.V.{' '}
                      <strong>{activeShipName}</strong> crew roles, +
                      {CHAPTER_ZERO_HANDOFF_REWARDS.bonusScrap} Scrap, +
                      {CHAPTER_ZERO_HANDOFF_REWARDS.bonusProbes} Probe &amp; your first{' '}
                      <strong>Tessera Blueprint Fragment</strong>!
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playLevelUpStinger();
                    clearChapterZeroProgress();
                    onCompleteHandoff({
                      captainProfile: {
                        ...captain,
                        name: activeCaptainName,
                        shipName: activeShipName,
                      },
                      isReplay,
                      awardTesseraFragment: !isReplay,
                    });
                  }}
                  className="w-full min-h-[50px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2">
                  <Play size={18} />
                  {isReplay
                    ? 'FINISH SANDBOX REPLAY → RETURN TO MENU'
                    : 'PROCEED TO SHIP SELECTION & SECTOR I →'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chapter 0: The First Survey"
      data-playground-modal="true"
      className="fixed inset-0 z-50 bg-[#070c12] text-slate-100 flex flex-col overflow-hidden font-mono">
      {/* =====================================================================
          COMPACT TOP CHAPTER 0 HEADER BAR
         ===================================================================== */}
      <header className="w-full max-w-full overflow-x-hidden shrink-0 bg-[#0b131d] border-b border-cyan-500/45 px-2 sm:px-3 py-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 z-30">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span
            className="px-1.5 py-0.5 rounded text-[10px] font-black text-slate-950 whitespace-nowrap"
            style={{backgroundColor: scene.accentColor}}>
            CH.0 · SCENE {scene.sceneNumber}/8
          </span>
          <span className="text-xs sm:text-sm font-black text-slate-100 truncate">
            {scene.title}
          </span>
          <span className="text-[10px] text-slate-400 max-[520px]:hidden truncate">
            // {scene.location}
          </span>
          {isReplay && (
            <span className="px-1.5 py-0.5 rounded bg-violet-950 border border-violet-400 text-violet-200 text-[9px] font-black whitespace-nowrap">
              SANDBOX REPLAY
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setQuickMode((q) => !q);
            }}
            className={`min-h-[36px] px-2 rounded-lg border text-[10px] font-black whitespace-nowrap ${
              quickMode
                ? 'bg-amber-400 text-slate-950 border-amber-200'
                : 'bg-[#070c12] border-slate-700 text-slate-300'
            }`}>
            QUICK: {quickMode ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setManualUpdatedBadge(false);
              onOpenFieldManual();
            }}
            className="relative min-h-[36px] px-2 rounded-lg bg-[#070c12] border border-cyan-500/60 text-cyan-200 text-[10px] font-black flex items-center gap-1 whitespace-nowrap">
            <Sparkles size={12} />
            <span>MANUAL</span>
            {manualUpdatedBadge && (
              <span className="px-1 py-0.2 rounded bg-emerald-400 text-slate-950 text-[8px] font-black">
                UPDATED
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setShowPauseMenu(true);
            }}
            className="min-h-[36px] px-2.5 rounded-lg bg-[#101c2a] border border-slate-600 text-slate-100 text-[10px] font-black flex items-center gap-1 whitespace-nowrap shrink-0">
            <Menu size={13} />
            <span>SCENES</span>
          </button>
        </div>
      </header>

      {/* =====================================================================
          INTERACTIVE SANDBOX PLAYFIELD
         ===================================================================== */}
      <main className="flex-1 min-h-0 overflow-y-auto touch-auto p-2.5 sm:p-4">
        {renderSceneWorkspace()}
      </main>

      {/* =====================================================================
          COMPACT RETRO-TERMINAL DIALOGUE CONSOLE (PORTRAIT & LANDSCAPE SAFE)
         ===================================================================== */}
      {!s7HackOpen && (
        <section className="shrink-0 bg-[#0b131d] border-t-2 border-cyan-400/70 px-2.5 sm:px-4 py-2 z-[56] flex flex-col gap-1.5">
          <div className="max-w-5xl mx-auto w-full flex flex-col gap-1.5">
            {/* Optional Hint / Mentor Notes Drawer */}
            {showHint && (
              <div className="rounded-lg bg-amber-950/75 border border-amber-400 px-2.5 py-1.5 text-[11px] text-amber-100 flex items-center justify-between gap-2">
                <span>
                  <strong className="text-amber-300">HINT:</strong> {step.hint}
                </span>
                <button
                  type="button"
                  onClick={() => setShowHint(false)}
                  className="text-amber-200 font-black px-1">
                  ×
                </button>
              </div>
            )}

            {showMentorNotes && (
              <div className="rounded-lg bg-[#070c12] border border-cyan-500/60 p-2.5 text-[11px] text-slate-200 flex flex-col gap-1 max-h-32 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-cyan-300 uppercase">
                    MENTOR NOTES // SCENE {scene.sceneNumber}: {scene.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowMentorNotes(false)}
                    className="text-slate-400 hover:text-white font-black">
                    ×
                  </button>
                </div>
                {scene.mentorNotes.map((note, idx) => (
                  <div key={idx} className="text-[10px] text-slate-300">
                    ▸ {note}
                  </div>
                ))}
              </div>
            )}

            {/* Speaker Row + Dialogue Text + Controls */}
            <div className="flex items-start gap-2.5">
              <ChapterZeroPortraitSvg
                speaker={step.speaker}
                captainPresetId={captain.portraitId}
                reducedMotion={reducedMotion}
                className="w-12 h-12 sm:w-14 sm:h-14 shrink-0"
              />

              <div
                className="flex-1 min-w-0 cursor-pointer"
                onClick={() => {
                  if (!isTypingDone) setTypedLen(fullLineText.length);
                }}>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="text-xs font-black truncate"
                      style={{color: speakerMeta.accentColor}}>
                      {speakerDisplayName}
                    </span>
                    <span className="text-[9px] text-slate-400 max-[480px]:hidden truncate">
                      // {speakerDisplayTitle}
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 font-bold">
                    STEP {stepIdx + 1}/{scene.steps.length}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-100 leading-snug mt-0.5">
                  {fullLineText.slice(0, typedLen)}
                  {!isTypingDone && (
                    <span className="text-cyan-300 font-black"> ▌</span>
                  )}
                </p>
              </div>
            </div>

            {/* Bottom Controls Strip */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setShowHint((v) => !v);
                  }}
                  className="min-h-[38px] px-2.5 rounded-lg bg-[#070c12] border border-amber-500/50 text-amber-200 text-[10px] font-bold flex items-center gap-1">
                  <HelpCircle size={12} /> Hint
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setShowMentorNotes((v) => !v);
                  }}
                  className="min-h-[38px] px-2.5 rounded-lg bg-[#070c12] border border-cyan-500/50 text-cyan-200 text-[10px] font-bold">
                  Mentor Notes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    if (sceneIdx < CHAPTER_ZERO_SCENES.length - 1) {
                      jumpToScene(sceneIdx + 1);
                    } else {
                      setS8Beat(4);
                      setS8ShowBriefing(true);
                    }
                  }}
                  className="min-h-[38px] px-2.5 rounded-lg bg-[#070c12] border border-slate-700 text-slate-300 hover:text-white text-[10px] font-bold">
                  Skip Scene ⏭
                </button>
              </div>

              {!isTypingDone ? (
                <button
                  type="button"
                  onClick={() => setTypedLen(fullLineText.length)}
                  className="min-h-[40px] px-3.5 rounded-lg bg-cyan-400 text-slate-950 font-black text-xs">
                  SHOW ALL
                </button>
              ) : step.actionRequired ? (
                <div className="min-h-[40px] px-3 py-1 rounded-lg bg-amber-950/80 border border-amber-400 text-amber-200 text-[10px] sm:text-xs font-black flex items-center gap-1.5">
                  <Activity size={13} className="shrink-0" />
                  <span>{step.actionLabel}</span>
                </div>
              ) : (
                <button
                  type="button"
                  autoFocus
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    advanceStep();
                  }}
                  className="min-h-[42px] px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs">
                  CONTINUE →
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* NON-OCCLUDING RESPONSIVE SPOTLIGHT OVERLAY */}
      {!s7HackOpen && !showPauseMenu && !confirmSkipTutorial && (
        <SpotlightOverlay
          targetId={step.spotlightTarget}
          reducedMotion={reducedMotion}
          dismissed={spotlightDismissed}
          onDismiss={() => setSpotlightDismissed(true)}
        />
      )}

      {/* =====================================================================
          TUTORIAL PAUSE & SCENE SELECTOR (SCENES 1–8)
         ===================================================================== */}
      {showPauseMenu && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-black/82 overflow-y-auto touch-auto flex flex-col items-center p-3">
          <div className="m-auto w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-cyan-400/80 rounded-xl p-4 [@media(max-height:450px)]:p-3 flex flex-col gap-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <div className="text-[10px] font-black uppercase text-cyan-400">
                  CHAPTER 0 // THE FIRST SURVEY
                </div>
                <h2 className="driftline-display text-lg font-black text-slate-100">
                  SCENE SELECTOR &amp; PAUSE
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPauseMenu(false)}
                className="min-h-[40px] px-3 rounded-lg bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1">
                <X size={14} /> RESUME
              </button>
            </div>

            {/* Scene Selector Grid (Scenes 1–8) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {CHAPTER_ZERO_SCENES.map((sc) => {
                const isCur = sc.index === sceneIdx;
                const isDone = completedScenes.includes(sc.index);
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => jumpToScene(sc.index)}
                    style={{borderColor: isCur ? sc.accentColor : '#1e293b'}}
                    className={`min-h-[46px] px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 ${
                      isCur ? 'bg-[#102234]' : 'bg-[#070c12] hover:bg-[#0f1c2b]'
                    }`}>
                    <div className="min-w-0">
                      <div
                        className="text-[11px] font-black truncate"
                        style={{color: sc.accentColor}}>
                        Scene {sc.sceneNumber}: {sc.title}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">
                        {sc.location}
                      </div>
                    </div>
                    {isDone && (
                      <CheckCircle2
                        size={14}
                        className="text-emerald-400 shrink-0"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowPauseMenu(false);
                  onOpenFieldManual();
                }}
                className="min-h-[44px] rounded-lg bg-[#101c2a] border border-cyan-500/60 text-cyan-200 font-bold text-xs">
                Orrery Field Manual
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPauseMenu(false);
                  setConfirmSkipTutorial(true);
                }}
                className="min-h-[44px] rounded-lg bg-amber-950/70 border border-amber-400 text-amber-200 font-bold text-xs">
                Skip Tutorial
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setShowPauseMenu(false);
                  onExitToMenu();
                }}
                className="col-span-2 min-h-[44px] rounded-lg bg-[#070c12] border border-red-500/50 text-red-200 font-bold text-xs">
                Save Progress &amp; Return to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SKIP TUTORIAL CONFIRMATION */}
      {confirmSkipTutorial && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] bg-black/85 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#0b131d] border-2 border-amber-400 rounded-xl p-4 flex flex-col gap-3 text-center shadow-2xl">
            <h3 className="driftline-display text-base font-black text-amber-300">
              SKIP CHAPTER 0 TUTORIAL?
            </h3>
            <p className="text-xs text-slate-200 leading-relaxed">
              Skipping jumps directly to Ship Selection with standard crew and
              immediately unlocks all {ALL_FIELD_MANUAL_IDS.length} entries in the
              Orrery Field Manual. You can replay any scene anytime from the Main
              Menu!
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmSkipTutorial(false)}
                className="min-h-[44px] rounded-lg bg-[#101c2a] border border-slate-600 text-slate-200 font-bold text-xs">
                STAY IN CHAPTER 0
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  clearChapterZeroProgress();
                  setConfirmSkipTutorial(false);
                  onSkipTutorial({
                    ...captain,
                    name: activeCaptainName,
                    shipName: activeShipName,
                  });
                }}
                className="min-h-[44px] rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs">
                SKIP TO SHIPS
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
