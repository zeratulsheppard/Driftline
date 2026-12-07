// tslint:disable
/* eslint-disable */
import {
  Activity,
  HelpCircle,
  Home,
  Package,
  Play,
  RotateCw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  GAME_VERSION_LABEL,
  getConfig,
  MUSIC_ENCOUNTER_URL,
  MUSIC_EXPLORATION_URL,
  THEME,
} from './constants';
import {
  CameraState,
  createStarfield,
  getEdgeControlPoint,
  ShipSpriteImg,
  StarFieldDot,
} from './game/canvasRenderer';
import {RecruitOfferModal, StationServicesModal} from './game/CrewModals';
import {
  acceptRecruitOffer,
  beginStationHire,
  cureCrewQuirkAtStation,
  declineRecruitOffer,
  dismissCrewAtStation,
  getMaxCrewCapacity,
  initializeStationVisit,
  resolveRaiseDemand,
  runRecruitBackgroundCheck,
  settleStationPayroll,
  takeShoreLeaveAtStation,
  trainCrewAtStation,
  treatCrewMedicalAtStation,
} from './game/crewSystem';
import {getChoicesForShip, SYSTEM_TYPE_META} from './game/data';
import {playGravimetricSonarPing} from './game/exitSignal';
import {
  HorizonGateDecisionModal,
  SettingsModal,
  ShipDesignerModal,
  ShipUnlockModal,
  ShipyardArchiveModal,
  ShipyardChainModal,
  ShipyardRefitModal,
  TesseraUnlockModal,
  VeteranCrewPickerModal,
} from './game/ExpansionModals';
import {generateRandomSeed, normalizeSeed} from './game/prng';
import {
  activateReserveBattery,
  adjustSystemPower,
  AmmoPurchaseKind,
  buyAmmoFromStation,
  buyBayExpansion,
  buyDroneControlUnit,
  buyDroneLinkAugmentor,
  buyPowerHardware,
  buyReactorType,
  buyWeaponFromStation,
  equipWeaponFromCargo,
  installExtraHardpoint,
  installWeaponMod,
  launchDroneOutOfCombat,
  recallDroneOutOfCombat,
  sellDroneFromHold,
  sellWeaponFromCargo,
  toggleHardpointPower,
  unequipWeaponToCargo,
  upgradeHardpointSize,
  upgradeOwnedWeapon,
  upgradeReactorLevel,
} from './game/reactorAndWeapons';
import {
  CaptainsArchiveModal,
  ConfirmActionModal,
  RunRecapModal,
  SaveLoadModal,
} from './game/RecapAndSaveModals';
import {
  buyAncientDecryptionKeyAtStation,
  buyCipherBufferUpgrade,
  buyOrRechargePreloaderAtStation,
  buySignalSpikeUpgrade,
  deepScanSystemForRelics,
  launchRelicContainerHack,
  quickToggleHackingPower,
  resolveCompletedRelicHack,
  sellRelicCargoAtStation,
  setPreloadedUtilityChoice,
  upgradeHackingModuleAtStation,
} from './game/relicAndHacking';
import {canTraverseEdge} from './game/sectorGen';
import {ShipSelectionScreen} from './game/ShipSelectionScreen';
import {
  advanceToNextSector,
  applyVeteranSkillAndAdvance,
  assignCrewStation,
  clearSavedExpedition,
  createNewExpedition,
  EmergencyAction,
  EncounterAction,
  evaluateDefeatCondition,
  finalizeExpeditionScore,
  getEffectiveFuelCost,
  getReadyWeaponAndDroneCounts,
  isCombatPlanningAction,
  logTriangulationReading,
  performEmergencyAction,
  purchaseShipUpgrade,
  renameExpeditionCaptain,
  renameExpeditionShip,
  resolveCombatEnemyResponsePhase,
  resolveCombatFiringPhase,
  resolveCombatPlanningAction,
  resolveCombatResolutionPhase,
  resolveEncounterAction,
  resolveEventChoice,
  resolveProbeScan,
  resolveScoutDroneScan,
  resolveWormholeArrival,
  saveExpeditionToStorage,
  surveyPlanetSystem,
  switchShipStanceOutOfCombat,
  toggleNodeTag,
  toggleSignalHistoryOverlay,
  toggleSignalPingMute,
  unlockResearchProject,
  updateNodeNote,
} from './game/simulation';
import {
  CrewRosterPanel,
  EncounterModal,
  EventModal,
  NavInspectorPanel,
  SectorBriefingModal,
  ShipUpgradesPanel,
  TelemetryLogPanel,
} from './game/TerminalPanels';
import {
  appendTimeline,
  beginHorizonContinuation,
  captureSectorSnapshot,
  closeShipyardChain,
  hydrateExpeditionState,
  refitTesseraSubsystem,
  resolveShipyardStep,
  startShipyardChain,
  toggleTesseraTransitCloak,
  triggerTesseraNetworkPulse,
} from './game/tesseraAndExtended';
import {createTouchState, useTouchMode, useTouchReset} from './game/TouchMode';
import {
  ensureStationMarketState,
  negotiateStationMarketPrices,
  purchaseMarketGood,
} from './game/stationMarket';
import {
  CanvasVfxState,
  CrewQuirk,
  EventChoice,
  ExpeditionState,
  MarketGoodId,
  ResearchId,
  ShipId,
  SkillKey,
  StationKey,
  UpgradeKey,
} from './game/types';
import {AssetGalleryModal} from './src/components/AssetGalleryModal';
import {ChapterZeroCampaign} from './src/components/ChapterZeroCampaign';
import {FirstDroneLaunchTipBanner} from './src/components/CombatTargetingUI';
import {FieldManualModal} from './src/components/FieldManualModal';
import {HackingMinigame} from './src/components/HackingMinigame';
import {
  CHAPTER_ZERO_SCENES,
  createDefaultCaptainProfile,
  DEFAULT_CAPTAIN_NAME,
  DEFAULT_CHAPTER_ZERO_SHIP_NAME,
  pickRandomCaptainName,
  pickRandomShipName,
  sanitizeCaptainName,
  sanitizeShipName,
  type CaptainProfile,
  type ChapterZeroProgress,
  clearChapterZeroProgress,
  loadChapterZeroProgress,
} from './src/data/chapterZero';
import {
  DEFAULT_VOYAGE_DIFFICULTY,
  DIFFICULTY_PROFILES,
  type VoyageDifficulty,
} from './src/data/difficulty';
import {ALL_FIELD_MANUAL_IDS, FIELD_MANUAL_ENTRIES} from './src/data/fieldManual';
import {
  LoreCodexModal,
  PracticeHackModal,
  RelicOutcomeModal,
  RelicSiteConsoleModal,
} from './src/components/RelicAndCodexModals';
import {
  AutoHidingZoomStack,
  CargoHoldPanel,
  CollapsibleMapStatusChips,
  computeTabAttention,
  ExitSignalExpandedContent,
  PrimaryNavBar,
  ResourceDetailContent,
  SelectedSystemJumpCard,
  ShipSystemExpandedContent,
  SingleRowTopHud,
  SwipeableBottomSheet,
} from './src/components/ResponsiveHudShell';
import {StarMapCanvas} from './src/components/StarMapCanvas';
import {
  detectLayoutMode,
  ExpandedPanelKind,
  getLayoutBucket,
  getRightPanelWidthPx,
  HudStatKey,
  INTERFACE_SCALE_TOKENS,
  InterfaceScale,
  LAYOUT_CONFIG,
  loadLayoutPanelPrefs,
  loadUiSettings,
  PrimaryNavTab,
  saveLayoutPanelPrefs,
  saveUiSettings,
  SheetSnapState,
} from './src/data/layoutConfig';
import {playDroneLaunchSfx} from './src/utils/audio';
import {ActiveHackState, HackUtilityId} from './src/data/hacking';
import {LORE_CODEX_ENTRIES} from './src/data/loreCodex';
import {
  awardBlueprintOrFragment,
  CATEGORY_META,
  countOwnedBlueprints,
  createDefaultTesseraDesign,
  createEmptyBlueprintCollection,
  createFullBlueprintCollection,
  isTesseraUnlocked,
  MODULAR_LINEAGES,
  ModularCategory,
  ModularLineage,
  ModularShipDesign,
} from './src/data/modularShip';
import {
  buildRunRecap,
  evaluateShipUnlocks,
  GameMode,
  MetaProgressionState,
  RunOutcome,
  RunRecapRecord,
  updateMetaWithCompletedRun,
} from './src/data/recapData';
import {PowerSystemKey, ReactorTypeId} from './src/data/reactors';
import {getShipStanceDef, ShipStanceId} from './src/data/shipModes';
import {
  getShipBlueprint,
  getVesselDisplayName,
  SHIP_ASSETS_MANIFEST,
  UnlockableShipId,
} from './src/data/ships';
import {WeaponModId} from './src/data/weapons';
import {
  deleteManualSlot,
  inspectAutosave,
  listManualSlots,
  loadMetaProgression,
  ManualSlotNumber,
  readManualSlot,
  restoreBackupAutosave,
  SaveEnvelope,
  saveMetaProgression,
  SaveSlotPreview,
  writeAutosaveWithBackup,
  writeManualSlot,
} from './src/utils/saveManager';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  gameAudio,
  GameState,
  MenuOverlay,
  useAssets,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

const ASSETS_MANIFEST: Record<string, string> = SHIP_ASSETS_MANIFEST;

export default function App() {
  // Playground SDK integration
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);
  const assetsRef = useRef<Record<string, HTMLImageElement | null>>({});
  assetsRef.current = assets;

  const totalSectors = getConfig('totalSectors') as number;
  const baseCanvasWidth = getConfig('baseCanvasWidth') as number;
  const baseCanvasHeight = getConfig('baseCanvasHeight') as number;

  // Touch mode tracking (direct manipulation star chart, no virtual pad)
  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.max(1, Math.min(initialLevel, totalSectors));
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  // Meta-Progression State (Blueprints, 3 Custom Designs, Endless Unlock, Records, Last 20 Runs)
  const [meta, setMeta] = useState<MetaProgressionState>(() =>
    loadMetaProgression(),
  );
  const metaRef = useRef(meta);
  metaRef.current = meta;

  const persistMeta = useCallback((nextMeta: MetaProgressionState) => {
    metaRef.current = nextMeta;
    setMeta(nextMeta);
    saveMetaProgression(nextMeta);
  }, []);

  // Save System State (Autosave + Backup Corruption Detection + 3 Manual Slots + Corner Saving Indicator)
  const [autosaveInfo, setAutosaveInfo] = useState(() => inspectAutosave());
  const [manualSlots, setManualSlots] = useState<
    Record<ManualSlotNumber, SaveSlotPreview | null>
  >(() => listManualSlots());
  const [savingIndicator, setSavingIndicator] = useState(false);
  const savingTimerRef = useRef<number | null>(null);

  const refreshSavePreviews = useCallback(() => {
    setAutosaveInfo(inspectAutosave());
    setManualSlots(listManualSlots());
  }, []);

  const flashSavingIndicator = useCallback(() => {
    if (savingTimerRef.current !== null) {
      window.clearTimeout(savingTimerRef.current);
    }
    setSavingIndicator(true);
    savingTimerRef.current = window.setTimeout(() => {
      setSavingIndicator(false);
      savingTimerRef.current = null;
    }, 900);
  }, []);

  // Title vs Ship Selection + Expansion Modals
  const [startScreenStep, setStartScreenStep] = useState<'title' | 'ship_select'>(
    'title',
  );
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isShipyardArchiveOpen, setIsShipyardArchiveOpen] = useState(false);
  const [isCaptainsArchiveOpen, setIsCaptainsArchiveOpen] = useState(false);
  const [isDesignerOpen, setIsDesignerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSaveLoadOpen, setIsSaveLoadOpen] = useState(false);
  const [isPracticeHackOpen, setIsPracticeHackOpen] = useState(false);
  const [isLoreCodexOpen, setIsLoreCodexOpen] = useState(false);
  const [isAssetGalleryOpen, setIsAssetGalleryOpen] = useState(false);
  const [isFieldManualOpen, setIsFieldManualOpen] = useState(false);
  const [isChapterZeroOpen, setIsChapterZeroOpen] = useState(false);
  const [isChapterZeroScenePickerOpen, setIsChapterZeroScenePickerOpen] =
    useState(false);
  const [chapterZeroIsReplay, setChapterZeroIsReplay] = useState(false);
  const [chapterZeroInitialScene, setChapterZeroInitialScene] = useState<
    number | undefined
  >(undefined);
  const [chapterZeroSaved, setChapterZeroSaved] =
    useState<ChapterZeroProgress | null>(() => loadChapterZeroProgress());
  const [chapterZeroHandoffActive, setChapterZeroHandoffActive] =
    useState(false);
  const chapterZeroHandoffRef = useRef(chapterZeroHandoffActive);
  chapterZeroHandoffRef.current = chapterZeroHandoffActive;
  const [collapseHullStrain, setCollapseHullStrain] = useState(false);
  const collapseHullStrainRef = useRef(collapseHullStrain);
  collapseHullStrainRef.current = collapseHullStrain;
  const [confirmSkipFirstTutorial, setConfirmSkipFirstTutorial] =
    useState(false);
  const [manualUpdatedToast, setManualUpdatedToast] = useState<string | null>(
    null,
  );
  const manualToastTimerRef = useRef<number | null>(null);
  const [showTesseraUnlockModal, setShowTesseraUnlockModal] = useState(false);
  const [unlockModalQueue, setUnlockModalQueue] = useState<UnlockableShipId[]>(
    [],
  );
  const [confirmOverwriteNewGame, setConfirmOverwriteNewGame] = useState(false);
  const [confirmRetireOpen, setConfirmRetireOpen] = useState(false);
  const [latestRecap, setLatestRecap] = useState<RunRecapRecord | null>(null);

  const unlockManualEntries = useCallback(
    (ids: string[], showToast = false) => {
      const existing = metaRef.current.unlockedManualIds ?? [];
      const newlyAdded = ids.filter((id) => !existing.includes(id));
      if (newlyAdded.length === 0) return;
      persistMeta({
        ...metaRef.current,
        unlockedManualIds: [...existing, ...newlyAdded],
      });
      if (showToast) {
        const firstEntry = FIELD_MANUAL_ENTRIES.find(
          (e) => e.id === newlyAdded[0],
        );
        if (manualToastTimerRef.current !== null) {
          window.clearTimeout(manualToastTimerRef.current);
        }
        setManualUpdatedToast(
          `Field Manual Updated: ${firstEntry?.title ?? 'New Entry'}`,
        );
        manualToastTimerRef.current = window.setTimeout(() => {
          setManualUpdatedToast(null);
          manualToastTimerRef.current = null;
        }, 3200);
      }
    },
    [persistMeta],
  );

  // Audio, Assist, Scanlines, UI Scale & Reduce Effects (Persisted)
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [assistOn, setAssistOn] = useState(false);
  const [scanlinesOn, setScanlinesOn] = useState<boolean>(
    getConfig('scanlinesEnabled') as boolean,
  );
  const [uiSettings, setUiSettings] = useState(() => loadUiSettings());
  const interfaceScale = uiSettings.interfaceScale;
  const reduceEffects = uiSettings.reduceEffects;
  const reduceAnimationsRef = useRef(Boolean(meta.reduceAnimations));
  reduceAnimationsRef.current = Boolean(meta.reduceAnimations);
  const reduceEffectsRef = useRef(reduceEffects);
  reduceEffectsRef.current = reduceEffects;

  // Responsive Viewport & Layout Mode Tracking
  const [viewport, setViewport] = useState<{width: number; height: number}>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : baseCanvasWidth,
    height: typeof window !== 'undefined' ? window.innerHeight : baseCanvasHeight,
  }));
  const layoutMode = detectLayoutMode(viewport.width, viewport.height);
  const layoutBucket = getLayoutBucket(layoutMode);
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;

  // Per-Layout-Mode Persisted Panel Preferences & Mutually Exclusive Overlays
  const [panelPrefs, setPanelPrefs] = useState(() => loadLayoutPanelPrefs());
  const panelPrefsRef = useRef(panelPrefs);
  panelPrefsRef.current = panelPrefs;
  const [activeNavTab, setActiveNavTab] = useState<PrimaryNavTab>('map');
  const [expandedPanel, setExpandedPanel] = useState<ExpandedPanelKind>(() =>
    panelPrefs[layoutBucket].sidePanelOpen && layoutMode !== 'portrait-phone'
      ? 'tab_sheet'
      : null,
  );
  const [sheetSnap, setSheetSnap] = useState<SheetSnapState>('closed');
  const [activeResourceKey, setActiveResourceKey] = useState<HudStatKey | null>(
    null,
  );
  const [lastViewedLogCount, setLastViewedLogCount] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Auto-hiding zoom stack activity state
  const [zoomStackVisible, setZoomStackVisible] = useState<boolean>(true);
  const zoomHideTimerRef = useRef<number | null>(null);

  const handleMapActivity = useCallback(() => {
    setZoomStackVisible(true);
    if (zoomHideTimerRef.current !== null) {
      window.clearTimeout(zoomHideTimerRef.current);
    }
    zoomHideTimerRef.current = window.setTimeout(() => {
      setZoomStackVisible(false);
      zoomHideTimerRef.current = null;
    }, LAYOUT_CONFIG.mapControls.zoomAutoHideMs);
  }, []);

  useEffect(() => {
    const updateViewport = () => {
      setViewport({width: window.innerWidth, height: window.innerHeight});
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      document.removeEventListener('fullscreenchange', onFsChange);
      if (zoomHideTimerRef.current !== null) {
        window.clearTimeout(zoomHideTimerRef.current);
      }
    };
  }, []);

  // Sync panel open preference smoothly when switching layout buckets (e.g. portrait <-> landscape)
  const prevBucketRef = useRef(layoutBucket);
  useEffect(() => {
    if (prevBucketRef.current !== layoutBucket) {
      prevBucketRef.current = layoutBucket;
      const pref = panelPrefs[layoutBucket];
      if (layoutBucket === 'portrait') {
        if (pref.sheetSnap !== 'closed' && activeNavTab !== 'map') {
          setExpandedPanel('tab_sheet');
          setSheetSnap(pref.sheetSnap);
        } else {
          setExpandedPanel(null);
          setSheetSnap('closed');
        }
      } else {
        setSheetSnap('closed');
        setExpandedPanel(pref.sidePanelOpen ? 'tab_sheet' : null);
      }
    }
  }, [activeNavTab, layoutBucket, panelPrefs]);

  const updateCurrentBucketPref = useCallback(
    (patch: Partial<{sidePanelOpen: boolean; sheetSnap: SheetSnapState; lastTab: PrimaryNavTab}>) => {
      setPanelPrefs((prev) => {
        const next = {
          ...prev,
          [layoutBucket]: {
            ...prev[layoutBucket],
            ...patch,
          },
        };
        saveLayoutPanelPrefs(next);
        return next;
      });
    },
    [layoutBucket],
  );

  const handleToggleFullscreen = useCallback(() => {
    gameAudio.playCrispClick();
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.();
      } else {
        void document.documentElement.requestFullscreen?.();
      }
    } catch {
      // Ignore if blocked by iframe sandbox
    }
  }, []);

  const handleChangeInterfaceScale = useCallback((scale: InterfaceScale) => {
    gameAudio.playCrispClick();
    setUiSettings((prev) => {
      const next = {...prev, interfaceScale: scale};
      saveUiSettings(next);
      return next;
    });
  }, []);

  const handleToggleReduceEffects = useCallback(() => {
    gameAudio.playCrispClick();
    setUiSettings((prev) => {
      const next = {...prev, reduceEffects: !prev.reduceEffects};
      saveUiSettings(next);
      return next;
    });
  }, []);

  // Ship Selection Options (Seed, Ship, Active Tessera Design, Ironman, Endless)
  const [seedInput, setSeedInput] = useState<string>(() => generateRandomSeed());
  const [selectedShipId, setSelectedShipId] = useState<ShipId>('vanguard');
  const selectedShipIdRef = useRef<ShipId>(selectedShipId);
  selectedShipIdRef.current = selectedShipId;
  const [ironmanEnabled, setIronmanEnabled] = useState(false);
  const ironmanRef = useRef(ironmanEnabled);
  ironmanRef.current = ironmanEnabled;
  const [voyageDifficulty, setVoyageDifficulty] =
    useState<VoyageDifficulty>(DEFAULT_VOYAGE_DIFFICULTY);
  const voyageDifficultyRef = useRef(voyageDifficulty);
  voyageDifficultyRef.current = voyageDifficulty;
  const [startInEndless, setStartInEndless] = useState(false);
  const startInEndlessRef = useRef(startInEndless);
  startInEndlessRef.current = startInEndless;

  const [activeTesseraDesign, setActiveTesseraDesign] =
    useState<ModularShipDesign>(() => {
      const m = loadMetaProgression();
      const found = m.customDesigns.find((d) => d.id === m.activeDesignId);
      return found ?? m.customDesigns[0] ?? createDefaultTesseraDesign(m.blueprints);
    });
  const activeTesseraDesignRef = useRef(activeTesseraDesign);
  activeTesseraDesignRef.current = activeTesseraDesign;

  // Ship Selection Custom Captain & Ship Name Inputs
  const [captainNameInput, setCaptainNameInput] = useState<string>(
    () => meta.captainProfile?.name?.trim() || DEFAULT_CAPTAIN_NAME,
  );
  const captainNameInputRef = useRef(captainNameInput);
  captainNameInputRef.current = captainNameInput;

  const [shipNameInput, setShipNameInput] = useState<string>(
    () => getShipBlueprint('vanguard').shipName,
  );
  const shipNameInputRef = useRef(shipNameInput);
  shipNameInputRef.current = shipNameInput;

  const [shipNameEdited, setShipNameEdited] = useState<boolean>(false);
  const shipNameEditedRef = useRef(shipNameEdited);
  shipNameEditedRef.current = shipNameEdited;

  // Expedition state + ref mirror
  const [expedition, setExpedition] = useState<ExpeditionState>(() =>
    createNewExpedition(seedInput, startLevel, startScore, 'vanguard'),
  );
  const expRef = useRef<ExpeditionState>(expedition);
  expRef.current = expedition;

  const isAnyOverlayOpen =
    isGameMenuOpen ||
    isHowToPlayOpen ||
    isSettingsOpen ||
    isSaveLoadOpen ||
    isShipyardArchiveOpen ||
    isCaptainsArchiveOpen ||
    isDesignerOpen ||
    isPracticeHackOpen ||
    isLoreCodexOpen ||
    isAssetGalleryOpen ||
    isFieldManualOpen ||
    isChapterZeroOpen ||
    isChapterZeroScenePickerOpen ||
    confirmSkipFirstTutorial ||
    showTesseraUnlockModal ||
    unlockModalQueue.length > 0 ||
    confirmOverwriteNewGame ||
    confirmRetireOpen;
  const isAnyOverlayOpenRef = useRef(isAnyOverlayOpen);
  isAnyOverlayOpenRef.current = isAnyOverlayOpen;

  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  // High-frequency Canvas refs
  const canvasSizeRef = useRef({width: baseCanvasWidth, height: baseCanvasHeight});
  const starsRef = useRef<StarFieldDot[]>(createStarfield(140));
  const timeSecRef = useRef(0);
  const safeInsetBottomRef = useRef<number>(36);
  const cameraRef = useRef<CameraState>({
    x: expedition.map.nodes[0]?.x ?? 300,
    y: expedition.map.nodes[0]?.y ?? 500,
    zoom: 0.92,
    targetX: expedition.map.nodes[0]?.x ?? 300,
    targetY: expedition.map.nodes[0]?.y ?? 500,
    targetZoom: 0.92,
  });
  const vfxRef = useRef<CanvasVfxState>({
    warp: null,
    probes: [],
    shakeTime: 0,
    shakeMagnitude: 0,
    damageFlash: 0,
    arrivalPulse: null,
    exitRevealWave: null,
  });
  const hoveredRef = useRef<{nodeId: string | null; edgeId: string | null}>({
    nodeId: null,
    edgeId: null,
  });
  const [isWarpingUi, setIsWarpingUi] = useState(false);
  const [signalSweeping, setSignalSweeping] = useState(false);
  const [exitLockedBanner, setExitLockedBanner] = useState(false);
  const [surveyToast, setSurveyToast] = useState<string | null>(null);
  const [marketPurchaseMsg, setMarketPurchaseMsg] = useState<string | null>(null);
  const [droneLaunchTipVisible, setDroneLaunchTipVisible] = useState(false);
  const sweepTimerRef = useRef<number | null>(null);
  const exitBannerTimerRef = useRef<number | null>(null);
  const surveyToastTimerRef = useRef<number | null>(null);
  const marketToastTimerRef = useRef<number | null>(null);
  const combatTimersRef = useRef<number[]>([]);
  const pingCadenceRef = useRef(0);

  const clearCombatTimers = useCallback(() => {
    for (const id of combatTimersRef.current) {
      window.clearTimeout(id);
    }
    combatTimersRef.current = [];
  }, []);

  const maybeShowFirstDroneLaunchTip = useCallback(() => {
    if (!metaRef.current.droneLaunchTipSeen) {
      setDroneLaunchTipVisible(true);
    }
  }, []);

  const handleDismissDroneLaunchTip = useCallback(() => {
    gameAudio.playConfirmSelect();
    setDroneLaunchTipVisible(false);
    persistMeta({...metaRef.current, droneLaunchTipSeen: true});
  }, [persistMeta]);

  useEffect(() => {
    return () => {
      if (sweepTimerRef.current !== null) window.clearTimeout(sweepTimerRef.current);
      if (exitBannerTimerRef.current !== null) window.clearTimeout(exitBannerTimerRef.current);
      if (surveyToastTimerRef.current !== null) window.clearTimeout(surveyToastTimerRef.current);
      if (marketToastTimerRef.current !== null) window.clearTimeout(marketToastTimerRef.current);
      if (manualToastTimerRef.current !== null) window.clearTimeout(manualToastTimerRef.current);
      if (savingTimerRef.current !== null) window.clearTimeout(savingTimerRef.current);
      clearCombatTimers();
    };
  }, [clearCombatTimers]);

  // Auto-unlock relevant Orrery Field Manual entries during normal main-game play
  useEffect(() => {
    if (gameState.status !== 'PLAYING') return;
    const toUnlock: string[] = ['nav_starmap', 'wormholes_hazards', 'exit_signal'];
    if (expedition.stationServicesOpen) {
      toUnlock.push('stations_market', 'trader_negotiation');
    }
    if (expedition.activeEncounter) {
      toUnlock.push(
        'power_reactors',
        'weapons_hardpoints',
        'weapon_targeting',
        'drones_bays',
        'stealth_ewar',
      );
    }
    if (expedition.activeRelicSiteNodeId || expedition.activeHack) {
      toUnlock.push('relic_hacking');
    }
    if (expedition.activeShipyardChain) {
      toUnlock.push('old_navy_blueprints');
    }
    if (expedition.horizonGateModalOpen) {
      toUnlock.push('scoring_modes', 'recap_archive', 'unlockable_fleet');
    }
    unlockManualEntries(toUnlock, true);
  }, [
    gameState.status,
    expedition.stationServicesOpen,
    expedition.activeEncounter,
    expedition.activeRelicSiteNodeId,
    expedition.activeHack,
    expedition.activeShipyardChain,
    expedition.horizonGateModalOpen,
    unlockManualEntries,
  ]);

  // Play time counter (ticks 1s while actively playing, stored in ref for zero re-render overhead)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        gameStateRef.current.status === 'PLAYING' &&
        !isAnyOverlayOpenRef.current
      ) {
        expRef.current.playTimeSeconds =
          (expRef.current.playTimeSeconds ?? 0) + 1;
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Autosave on beforeunload and visibilitychange (hidden)
  useEffect(() => {
    const saveOnExit = () => {
      if (gameStateRef.current.status === 'PLAYING') {
        writeAutosaveWithBackup(expRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        saveOnExit();
      }
    };
    window.addEventListener('beforeunload', saveOnExit);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', saveOnExit);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const triggerSignalSweep = useCallback((bars: number, pingMuted: boolean) => {
    if (sweepTimerRef.current !== null) window.clearTimeout(sweepTimerRef.current);
    setSignalSweeping(true);
    pingCadenceRef.current = 0;
    playGravimetricSonarPing(bars, false, pingMuted, false);
    sweepTimerRef.current = window.setTimeout(() => {
      setSignalSweeping(false);
      sweepTimerRef.current = null;
    }, 550);
  }, []);

  const triggerExitLocatedFeedback = useCallback((exp: ExpeditionState) => {
    const exitNode = exp.map.nodes.find((n) => n.id === exp.map.exitNodeId);
    if (exitNode) {
      vfxRef.current.exitRevealWave = {
        x: exitNode.x,
        y: exitNode.y,
        elapsed: 0,
        duration: 2.1,
      };
    }
    playGravimetricSonarPing(5, true, exp.exitSignal.pingMuted, false);
    if (exitBannerTimerRef.current !== null) {
      window.clearTimeout(exitBannerTimerRef.current);
    }
    setExitLockedBanner(true);
    exitBannerTimerRef.current = window.setTimeout(() => {
      setExitLockedBanner(false);
      exitBannerTimerRef.current = null;
    }, 3600);
  }, []);

  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen);

  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume') as number);
  }, []);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    const canHandleBackKey = gameState.status !== 'START';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  // --- Finalize & Archive Completed/Lost/Retired Run ---
  const concludeRunWithRecap = useCallback(
    (finalExp: ExpeditionState, outcome: RunOutcome) => {
      const nextExp: ExpeditionState = JSON.parse(
        JSON.stringify(finalExp),
      ) as ExpeditionState;
      nextExp.playTimeSeconds = Math.max(
        nextExp.playTimeSeconds ?? 0,
        expRef.current.playTimeSeconds ?? 0,
      );
      nextExp.horizonGateModalOpen = false;
      nextExp.sectorBriefingOpen = false;
      nextExp.veteranCrewPickerOpen = false;
      captureSectorSnapshot(nextExp, 'end');

      const ship = getShipBlueprint(nextExp.shipId, nextExp.modularDesign);
      const endStats = {
        hull: nextExp.resources.hull,
        maxHull: nextExp.resources.maxHull,
        shields:
          ship.stats.shields +
          Math.max(0, nextExp.systems.shields - ship.startingSystems.shields),
        evasion: ship.stats.evasion + (nextExp.systems.propulsion - 1) * 5,
        fuelCap: nextExp.resources.maxFuel,
        sensors: nextExp.systems.sensors,
        crewCap: getMaxCrewCapacity(nextExp),
      };

      const modeRecordsBefore = metaRef.current.records[nextExp.gameMode];
      const recap = buildRunRecap(
        nextExp,
        outcome,
        getVesselDisplayName(
          nextExp.shipId,
          nextExp.customShipName,
          nextExp.modularDesign,
        ),
        ship.className,
        endStats,
        modeRecordsBefore,
      );
      nextExp.score = recap.finalScore;

      const prevUnlockedSet = new Set(metaRef.current.unlockedShips ?? []);
      const updatedMeta = updateMetaWithCompletedRun(
        metaRef.current,
        recap,
        nextExp.fastestSectorExitJumps,
      );
      const newlyUnlockedOnRunEnd = (updatedMeta.unlockedShips ?? []).filter(
        (id): id is UnlockableShipId =>
          (id === 'nightshade' || id === 'shardwing' || id === 'halcyon') &&
          !prevUnlockedSet.has(id),
      );
      persistMeta(updatedMeta);
      if (newlyUnlockedOnRunEnd.length > 0) {
        setUnlockModalQueue((q) => [...q, ...newlyUnlockedOnRunEnd]);
        gameAudio.playLevelUpStinger();
      }
      setLatestRecap(recap);

      // Clear autosave (in Ironman mode wipe backup too on death!)
      clearSavedExpedition(Boolean(nextExp.ironman));
      refreshSavePreviews();

      expRef.current = nextExp;
      setExpedition(nextExp);

      const isWinPhase = outcome === 'victory' || outcome === 'retired';
      if (isWinPhase) {
        runWonRef.current = true;
        gameAudio.playVictoryFanfare();
      } else {
        gameAudio.playDefeatMotif();
      }

      setGameState((prev) => ({
        ...prev,
        score: recap.finalScore,
        level: Math.min(nextExp.sector, totalSectors),
        status: isWinPhase ? 'VICTORY' : 'GAME_OVER',
      }));
    },
    [persistMeta, refreshSavePreviews, totalSectors],
  );

  // --- Blueprint Award Helper (Updates Meta + Unlock Modal + Timeline) ---
  const processBlueprintReward = useCallback(
    (kind: 'full' | 'fragment', targetExp: ExpeditionState) => {
      const award = awardBlueprintOrFragment(
        metaRef.current.blueprints,
        kind,
        () => Math.random(),
      );
      let nextMeta: MetaProgressionState = {
        ...metaRef.current,
        blueprints: award.next,
      };

      if (award.wasDuplicateScrapFallback) {
        targetExp.resources.scrap += 25;
        if (targetExp.activeShipyardChain?.outcome) {
          targetExp.activeShipyardChain.outcome.kind = 'duplicate';
          targetExp.activeShipyardChain.outcome.title =
            'ALL 20 BLUEPRINTS ALREADY OWNED (+25 SCRAP)';
          targetExp.activeShipyardChain.outcome.chips.push('+25 Scrap Salvage');
        }
      } else if (award.blueprint) {
        const bp = award.blueprint;
        const lin = MODULAR_LINEAGES[bp.lineage];
        const cat = CATEGORY_META[bp.category];
        if (award.completedFromFragment && targetExp.cumulativeTotals) {
          targetExp.cumulativeTotals.blueprintsFound += 1;
        }
        if (targetExp.activeShipyardChain?.outcome) {
          targetExp.activeShipyardChain.outcome.blueprintName = bp.name;
          targetExp.activeShipyardChain.outcome.blueprintLineage = lin.name;
          targetExp.activeShipyardChain.outcome.blueprintCategory = cat.label;
          targetExp.activeShipyardChain.outcome.completedFromFragment =
            award.completedFromFragment;
        }
        appendTimeline(
          targetExp,
          'blueprint',
          award.completedFromFragment
            ? `Assembled Blueprint: ${bp.shortName}`
            : kind === 'full'
              ? `Recovered Blueprint: ${bp.shortName}`
              : `Found Fragment: ${bp.shortName} (1/2)`,
          `${bp.name} (${lin.name} ${cat.label}) archived into Shipyard Archive.`,
        );
      }

      if (award.newlyUnlockedTessera && !nextMeta.tesseraUnlockedNotified) {
        nextMeta = {
          ...nextMeta,
          tesseraUnlockedNotified: true,
        };
        if (nextMeta.customDesigns.length === 0) {
          const defDesign = createDefaultTesseraDesign(nextMeta.blueprints);
          nextMeta.customDesigns = [defDesign];
          nextMeta.activeDesignId = defDesign.id;
          setActiveTesseraDesign(defDesign);
        }
        setShowTesseraUnlockModal(true);
        gameAudio.playLevelUpStinger();
      }

      persistMeta(nextMeta);
    },
    [persistMeta],
  );

  const commitExpedition = useCallback(
    (
      next: ExpeditionState,
      nextStatus?: GameState['status'],
      shouldAutosave = true,
    ) => {
      // Preserve live playTimeSeconds counter
      next.playTimeSeconds = Math.max(
        next.playTimeSeconds ?? 0,
        expRef.current.playTimeSeconds ?? 0,
      );
      if (nextStatus === 'GAME_OVER') {
        const reason = next.stats.defeatReason ?? '';
        const outcome: RunOutcome = next.completedMainVoyage
          ? 'extended_loss'
          : reason.toLowerCase().includes('stranded')
            ? 'stranded'
            : 'destroyed';
        concludeRunWithRecap(next, outcome);
        return;
      }
      if (nextStatus === 'VICTORY') {
        concludeRunWithRecap(next, 'victory');
        return;
      }

      expRef.current = next;
      setExpedition(next);
      setGameState((prev) => ({
        ...prev,
        score: next.score,
        level: Math.min(next.sector, totalSectors),
        status: nextStatus ?? prev.status,
      }));
      if (shouldAutosave && (!nextStatus || nextStatus === 'PLAYING')) {
        saveExpeditionToStorage(next);
        refreshSavePreviews();
        flashSavingIndicator();
      }
    },
    [concludeRunWithRecap, flashSavingIndicator, refreshSavePreviews, totalSectors],
  );

  const focusCameraOnNode = useCallback(
    (exp: ExpeditionState, nodeId: string, snap = false) => {
      const node = exp.map.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      // Offset slightly downward in world Y on portrait phone so node sits cleanly above the bottom card
      const portraitShiftY =
        layoutModeRef.current === 'portrait-phone'
          ? 24 / Math.max(0.55, cameraRef.current.targetZoom)
          : 0;
      cameraRef.current.targetX = node.x;
      cameraRef.current.targetY = node.y + portraitShiftY;
      if (snap) {
        cameraRef.current.x = node.x;
        cameraRef.current.y = node.y + portraitShiftY;
      }
    },
    [],
  );

  const handleFitMap = useCallback(() => {
    const exp = expRef.current;
    const visible = exp.map.nodes.filter((n) => n.visibility !== 'hidden');
    if (visible.length === 0) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of visible) {
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }
    const {width, height} = canvasSizeRef.current;
    const padW = 140;
    const padH = 150;
    const spanW = Math.max(240, maxX - minX + padW);
    const spanH = Math.max(200, maxY - minY + padH);
    const minZ = getConfig('minZoom') as number;
    const maxZ = getConfig('maxZoom') as number;
    const fitZoom = Math.max(
      minZ,
      Math.min(maxZ, Math.min((width * 0.86) / spanW, (height * 0.8) / spanH)),
    );
    cameraRef.current.targetX = (minX + maxX) * 0.5;
    cameraRef.current.targetY = (minY + maxY) * 0.5;
    cameraRef.current.targetZoom = fitZoom;
    gameAudio.playCrispClick();
  }, []);

  const handlePanToWorldPoint = useCallback((wx: number, wy: number) => {
    cameraRef.current.targetX = wx;
    cameraRef.current.targetY = wy;
  }, []);

  const handleCanvasResized = useCallback(() => {
    // Orientation change / resize preservation: preserve zoom & selection, smooth-center selected or current node
    const exp = expRef.current;
    const targetId = exp.selectedNodeId ?? exp.currentNodeId;
    if (targetId) {
      focusCameraOnNode(exp, targetId, false);
    }
  }, [focusCameraOnNode]);

  const loadExpeditionIntoPlay = useCallback(
    (rawState: ExpeditionState) => {
      clearCombatTimers();
      const loaded = hydrateExpeditionState(rawState);
      const clampedLevel = Math.max(1, Math.min(loaded.sector, totalSectors));
      levelStartScoreRef.current = loaded.score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;
      vfxRef.current = {
        warp: null,
        probes: [],
        shakeTime: 0,
        shakeMagnitude: 0,
        damageFlash: 0,
        arrivalPulse: null,
        exitRevealWave: null,
      };
      setIsWarpingUi(false);
      setExitLockedBanner(false);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsSaveLoadOpen(false);
      setIsSettingsOpen(false);
      setExpandedPanel(
        layoutModeRef.current !== 'portrait-phone' &&
          panelPrefsRef.current[getLayoutBucket(layoutModeRef.current)]
            .sidePanelOpen
          ? 'tab_sheet'
          : null,
      );
      setSheetSnap('closed');
      setActiveNavTab('map');
      setLastViewedLogCount(loaded.logs.length);
      setStartScreenStep('title');
      setLatestRecap(null);

      expRef.current = loaded;
      setExpedition(loaded);
      setSelectedShipId(loaded.shipId);
      if (loaded.modularDesign) {
        setActiveTesseraDesign(loaded.modularDesign);
      }
      focusCameraOnNode(loaded, loaded.currentNodeId, true);
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: clampedLevel,
        score: loaded.score,
      }));
      if (sdk) sdk.startGame();
      gameAudio.playConfirmSelect();
    },
    [clearCombatTimers, focusCameraOnNode, sdk, totalSectors],
  );

  // --- Core Lifecycle Functions ---
  const startRun = useCallback(
    (
      level: number,
      score: number,
      customSeed?: string,
      shipOverride?: ShipId,
      designOverride?: ModularShipDesign,
      modeOverride?: GameMode,
      ironmanOverride?: boolean,
      voyageDifficultyOverride?: VoyageDifficulty,
    ) => {
      clearCombatTimers();
      const clampedLevel = Math.max(1, Math.min(level, totalSectors));
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;

      const freshSeed = customSeed
        ? normalizeSeed(customSeed)
        : generateRandomSeed();
      const chosenShip = shipOverride ?? selectedShipIdRef.current;
      const chosenDesign =
        chosenShip === 'tessera'
          ? designOverride ?? activeTesseraDesignRef.current
          : undefined;
      const chosenMode: GameMode =
        modeOverride ?? (startInEndlessRef.current ? 'endless' : 'standard');
      const chosenIronman = ironmanOverride ?? ironmanRef.current;
      const chosenVoyageDifficulty =
        voyageDifficultyOverride ?? voyageDifficultyRef.current;

      const defaultShipCallsign = getShipBlueprint(
        chosenShip,
        chosenDesign,
      ).shipName;
      const resolvedCaptainName = sanitizeCaptainName(
        captainNameInputRef.current || metaRef.current.captainProfile?.name,
        DEFAULT_CAPTAIN_NAME,
      );
      const resolvedShipName = sanitizeShipName(
        shipNameEditedRef.current
          ? shipNameInputRef.current
          : shipNameInputRef.current || defaultShipCallsign,
        defaultShipCallsign,
      );

      setCaptainNameInput(resolvedCaptainName);
      setShipNameInput(resolvedShipName);

      // Persist chosen Captain Name cleanly into meta.captainProfile for future runs
      const existingProfile = metaRef.current.captainProfile;
      const nextProfile: CaptainProfile = existingProfile
        ? {...existingProfile, name: resolvedCaptainName}
        : {...createDefaultCaptainProfile(), name: resolvedCaptainName};
      if (
        !existingProfile ||
        existingProfile.name !== resolvedCaptainName
      ) {
        persistMeta({
          ...metaRef.current,
          captainProfile: nextProfile,
        });
      }

      setSeedInput(freshSeed);
      setSelectedShipId(chosenShip);
      const freshExp = createNewExpedition(
        freshSeed,
        clampedLevel,
        score,
        chosenShip,
        {
          gameMode: chosenMode,
          ironman: chosenIronman,
          voyageDifficulty: chosenVoyageDifficulty,
          modularDesign: chosenDesign,
          customShipName: resolvedShipName,
          captainName: resolvedCaptainName,
          captainProfile: existingProfile ? nextProfile : null,
          applyChapterZeroRewards: chapterZeroHandoffRef.current,
          collapseHullStrain: collapseHullStrainRef.current,
        },
      );
      if (chapterZeroHandoffRef.current) {
        setChapterZeroHandoffActive(false);
      }

      vfxRef.current = {
        warp: null,
        probes: [],
        shakeTime: 0,
        shakeMagnitude: 0,
        damageFlash: 0,
        arrivalPulse: null,
        exitRevealWave: null,
      };
      setIsWarpingUi(false);
      setExitLockedBanner(false);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsDesignerOpen(false);
      setIsSaveLoadOpen(false);
      setExpandedPanel(
        layoutModeRef.current !== 'portrait-phone' &&
          panelPrefsRef.current[getLayoutBucket(layoutModeRef.current)]
            .sidePanelOpen
          ? 'tab_sheet'
          : null,
      );
      setSheetSnap('closed');
      setActiveNavTab('map');
      setLastViewedLogCount(freshExp.logs.length);
      setStartScreenStep('title');
      setLatestRecap(null);
      pingCadenceRef.current = 0;

      expRef.current = freshExp;
      setExpedition(freshExp);
      saveExpeditionToStorage(freshExp);
      refreshSavePreviews();
      flashSavingIndicator();

      const startN = freshExp.map.nodes.find(
        (n) => n.id === freshExp.currentNodeId,
      );
      if (startN) {
        const initZoom = window.innerWidth < 768 ? 0.78 : 0.94;
        cameraRef.current = {
          x: startN.x + 120,
          y: startN.y,
          zoom: initZoom,
          targetX: startN.x + 120,
          targetY: startN.y,
          targetZoom: initZoom,
        };
      }

      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: clampedLevel,
        score,
      }));

      if (sdk) sdk.startGame();
      gameAudio.playConfirmSelect();
      triggerSignalSweep(
        freshExp.exitSignal.currentReading?.bars ?? 0,
        freshExp.exitSignal.pingMuted,
      );
    },
    [clearCombatTimers, flashSavingIndicator, persistMeta, refreshSavePreviews, sdk, totalSectors, triggerSignalSweep],
  );

  const continueSavedExpedition = useCallback(() => {
    const insp = inspectAutosave();
    if (!insp.envelope) {
      startRun(1, 0);
      return;
    }
    loadExpeditionIntoPlay(insp.envelope.state);
  }, [loadExpeditionIntoPlay, startRun]);

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(
        gameStateRef.current.level,
        levelStartScoreRef.current,
        undefined,
        selectedShipIdRef.current,
      );
    } else {
      startRun(1, 0, undefined, selectedShipIdRef.current);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0, undefined, selectedShipIdRef.current);
  }, [startRun]);

  const replaySameSeed = useCallback(() => {
    startRun(
      1,
      0,
      expRef.current.seed,
      expRef.current.shipId,
      expRef.current.modularDesign,
      expRef.current.gameMode,
      expRef.current.ironman,
      expRef.current.voyageDifficulty,
    );
  }, [startRun]);

  usePlaygroundGameLifecycle(gameState, sdk);

  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  // --- Gameplay Actions ---
  const triggerDamageFeedback = useCallback(() => {
    vfxRef.current.shakeTime = 0.35;
    vfxRef.current.shakeMagnitude = 8;
    vfxRef.current.damageFlash = 0.7;
    gameAudio.playGeneralDamage();
  }, []);

  const launchScanProjectile = useCallback(
    (edgeId: string, isSensorMissile: boolean) => {
      const exp = expRef.current;
      if (vfxRef.current.warp) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (isSensorMissile && exp.resources.missiles <= 0) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (!isSensorMissile && exp.resources.probes <= 0) {
        gameAudio.playErrorBuzz();
        return;
      }
      const edge = exp.map.edges.find((e) => e.id === edgeId);
      if (!edge || edge.collapsed || edge.surveyed) {
        gameAudio.playErrorBuzz();
        return;
      }
      const fromNode = exp.map.nodes.find((n) => n.id === exp.currentNodeId);
      const targetId = edge.from === exp.currentNodeId ? edge.to : edge.from;
      const toNode = exp.map.nodes.find((n) => n.id === targetId);
      if (!fromNode || !toNode) return;
      if (vfxRef.current.probes.some((p) => p.edgeId === edgeId)) return;

      gameAudio.playArcadeLaser();
      vfxRef.current.probes.push({
        fromX: fromNode.x,
        fromY: fromNode.y,
        toX: toNode.x,
        toY: toNode.y,
        elapsed: 0,
        duration: getConfig('probeFlightSec') as number,
        edgeId,
        targetNodeId: targetId,
        isSensorMissile,
      });
    },
    [],
  );

  const handleLaunchProbe = useCallback(
    (edgeId: string) => launchScanProjectile(edgeId, false),
    [launchScanProjectile],
  );

  const handleLaunchSensorMissile = useCallback(
    (edgeId: string) => launchScanProjectile(edgeId, true),
    [launchScanProjectile],
  );

  const handleLaunchScoutDrone = useCallback(
    (edgeId: string, scoutInstanceId: string) => {
      const exp = expRef.current;
      if (vfxRef.current.warp) {
        gameAudio.playErrorBuzz();
        return;
      }
      const edge = exp.map.edges.find((e) => e.id === edgeId);
      if (!edge || edge.collapsed) {
        gameAudio.playErrorBuzz();
        return;
      }
      const fromNode = exp.map.nodes.find((n) => n.id === exp.currentNodeId);
      const targetId = edge.from === exp.currentNodeId ? edge.to : edge.from;
      const toNode = exp.map.nodes.find((n) => n.id === targetId);
      if (!fromNode || !toNode) return;
      if (vfxRef.current.probes.some((p) => p.edgeId === edgeId)) return;

      playDroneLaunchSfx('scout_drone');
      maybeShowFirstDroneLaunchTip();
      vfxRef.current.probes.push({
        fromX: fromNode.x,
        fromY: fromNode.y,
        toX: toNode.x,
        toY: toNode.y,
        elapsed: 0,
        duration: getConfig('probeFlightSec') as number,
        edgeId,
        targetNodeId: targetId,
        isScoutDrone: true,
        scoutDroneInstanceId: scoutInstanceId,
      });
    },
    [maybeShowFirstDroneLaunchTip],
  );

  const handleEngageJump = useCallback((edgeId: string, targetNodeId: string) => {
    const exp = expRef.current;
    if (
      vfxRef.current.warp ||
      exp.activeEvent ||
      exp.activeEncounter ||
      exp.activeShipyardChain ||
      exp.sectorBriefingOpen ||
      exp.horizonGateModalOpen ||
      exp.veteranCrewPickerOpen ||
      exp.pendingRecruit ||
      exp.stationServicesOpen
    ) {
      return;
    }
    const edge = exp.map.edges.find((e) => e.id === edgeId);
    const fromNode = exp.map.nodes.find((n) => n.id === exp.currentNodeId);
    const toNode = exp.map.nodes.find((n) => n.id === targetNodeId);
    if (!edge || !fromNode || !toNode) return;

    const trav = canTraverseEdge(edge, exp.currentNodeId);
    const fuelCost = getEffectiveFuelCost(edge.fuelCost, exp, edge, true);
    if (!trav.allowed || exp.resources.fuel < fuelCost) {
      gameAudio.playErrorBuzz();
      return;
    }

    const {cx, cy} = getEdgeControlPoint(fromNode, toNode, edge.id);
    vfxRef.current.warp = {
      fromX: fromNode.x,
      fromY: fromNode.y,
      toX: toNode.x,
      toY: toNode.y,
      ctrlX: cx,
      ctrlY: cy,
      elapsed: 0,
      duration: getConfig('warpDurationSec') as number,
      targetNodeId,
      edgeId,
      angle: Math.atan2(toNode.y - fromNode.y, toNode.x - fromNode.x),
    };
    setIsWarpingUi(true);
    if (layoutModeRef.current === 'portrait-phone') {
      setExpandedPanel(null);
      setSheetSnap('closed');
    }
    gameAudio.playConfirmSelect();
  }, []);

  const handleSelectEventChoice = useCallback(
    (choice: EventChoice) => {
      const res = resolveEventChoice(
        expRef.current,
        choice,
        assistOnRef.current,
        metaRef.current.defaultWeaponTargeting ?? 'focus',
      );
      if (res.next === expRef.current) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (res.blueprintReward) {
        processBlueprintReward(res.blueprintReward, res.next);
      }
      if (res.tookDamage) {
        triggerDamageFeedback();
      } else if (res.succeeded) {
        gameAudio.playCoinPickup();
      } else {
        gameAudio.playErrorBuzz();
      }
      if (res.newlyLocatedExit) {
        triggerExitLocatedFeedback(res.next);
      }
      if (res.defeatReason) {
        commitExpedition(res.next, 'GAME_OVER');
      } else {
        commitExpedition(res.next);
      }
    },
    [
      commitExpedition,
      processBlueprintReward,
      triggerDamageFeedback,
      triggerExitLocatedFeedback,
    ],
  );

  const handleCloseEvent = useCallback(() => {
    const next: ExpeditionState = JSON.parse(
      JSON.stringify(expRef.current),
    ) as ExpeditionState;
    next.activeEvent = null;
    const defeatReason = evaluateDefeatCondition(next);
    if (defeatReason) {
      next.stats.defeatReason = defeatReason;
      finalizeExpeditionScore(next);
      commitExpedition(next, 'GAME_OVER');
    } else {
      commitExpedition(next);
    }
    gameAudio.playCrispClick();
  }, [commitExpedition]);

  const handleShipyardStepAction = useCallback(
    (
      action:
        | 'dock_breach'
        | 'leave_dock'
        | 'hazard_primary'
        | 'hazard_secondary'
        | 'hazard_ewar'
        | 'search_vault',
    ) => {
      const res = resolveShipyardStep(expRef.current, action, assistOnRef.current);
      if (res.blueprintReward) {
        processBlueprintReward(res.blueprintReward, res.next);
      }
      if (res.tookDamage) triggerDamageFeedback();
      else if (res.blueprintReward) gameAudio.playPowerupChime();
      else gameAudio.playConfirmSelect();

      const defeatReason = evaluateDefeatCondition(res.next);
      if (defeatReason) {
        res.next.stats.defeatReason = defeatReason;
        commitExpedition(res.next, 'GAME_OVER');
      } else {
        commitExpedition(res.next);
      }
    },
    [commitExpedition, processBlueprintReward, triggerDamageFeedback],
  );

  const handleCloseShipyardChain = useCallback(() => {
    const next = closeShipyardChain(expRef.current);
    gameAudio.playCrispClick();
    commitExpedition(next);
  }, [commitExpedition]);

  const handleReenterShipyard = useCallback(() => {
    const next: ExpeditionState = JSON.parse(
      JSON.stringify(expRef.current),
    ) as ExpeditionState;
    const node = next.map.nodes.find((n) => n.id === next.currentNodeId);
    if (node && node.type === 'shipyard' && !node.eventResolved) {
      startShipyardChain(next, node);
      gameAudio.playConfirmSelect();
      commitExpedition(next);
    }
  }, [commitExpedition]);

  const handleRefitSubsystem = useCallback(
    (category: ModularCategory, lineage: ModularLineage) => {
      const res = refitTesseraSubsystem(expRef.current, category, lineage);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleTesseraNetworkPulse = useCallback(() => {
    const res = triggerTesseraNetworkPulse(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    if (res.newlyLocatedExit) triggerExitLocatedFeedback(res.next);
    else gameAudio.playConfirmSelect();
    commitExpedition(res.next);
  }, [commitExpedition, triggerExitLocatedFeedback]);

  const handleToggleTesseraCloak = useCallback(() => {
    const next = toggleTesseraTransitCloak(expRef.current);
    gameAudio.playCrispClick();
    commitExpedition(next);
  }, [commitExpedition]);

  const handleSwitchStanceOutOfCombat = useCallback(
    (stance: ShipStanceId) => {
      const res = switchShipStanceOutOfCombat(expRef.current, stance);
      if (!res.changed) return;
      gameAudio.playConfirmSelect();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const recordCombatMetaUnlocks = useCallback(
    (escapedUnderCloak?: boolean, wonCombatVictory?: boolean) => {
      if (!escapedUnderCloak && !wonCombatVictory) return;
      const baseMeta = metaRef.current;
      const bumped: MetaProgressionState = {
        ...baseMeta,
        cloakEscapesTotal:
          (baseMeta.cloakEscapesTotal ?? 0) + (escapedUnderCloak ? 1 : 0),
        combatVictoriesTotal:
          (baseMeta.combatVictoriesTotal ?? 0) + (wonCombatVictory ? 1 : 0),
      };
      const evalRes = evaluateShipUnlocks(bumped);
      persistMeta(evalRes.next);
      if (evalRes.newlyUnlocked.length > 0) {
        setUnlockModalQueue((q) => [...q, ...evalRes.newlyUnlocked]);
        gameAudio.playLevelUpStinger();
      }
    },
    [persistMeta],
  );

  const handleEncounterAction = useCallback(
    (action: EncounterAction) => {
      const reduceAnim = reduceAnimationsRef.current;

      // PHASE 1 (PLANNING): All preparation actions stay strictly in Planning with ZERO enemy response!
      if (isCombatPlanningAction(action)) {
        const pRes = resolveCombatPlanningAction(
          expRef.current,
          action,
          reduceAnim,
        );
        if (!pRes.changed) {
          if (action.type !== 'finish_drone_launch_anim') {
            gameAudio.playErrorBuzz();
          }
          return;
        }
        const isDronePrep =
          action.type === 'deploy_drone' ||
          action.type === 'recall_hardpoint_drone' ||
          action.type === 'launch_bay_drone' ||
          action.type === 'recall_bay_drone' ||
          action.type === 'swap_bay_drone';
        if (!isDronePrep && action.type !== 'finish_drone_launch_anim' && action.type !== 'enter_planning_phase') {
          gameAudio.playCrispClick();
        }
        if (pRes.droneLaunched) {
          maybeShowFirstDroneLaunchTip();
          if (!reduceAnim) {
            const animTimer = window.setTimeout(() => {
              const fin = resolveCombatPlanningAction(
                expRef.current,
                {type: 'finish_drone_launch_anim'},
                false,
              );
              if (fin.changed) {
                commitExpedition(fin.next, undefined, false);
              }
            }, 400);
            combatTimersRef.current.push(animTimer);
          }
        }
        const shouldSave =
          isDronePrep ||
          action.type === 'assign_weapon_target' ||
          action.type === 'assign_all_to_target' ||
          action.type === 'restore_previous_targets' ||
          action.type === 'combat_adjust_power' ||
          action.type === 'combat_toggle_weapon' ||
          action.type === 'ability' ||
          action.type === 'switch_stance';
        commitExpedition(pRes.next, undefined, shouldSave);
        return;
      }

      // Guard against double-clicking while phases 2->3->4 are executing
      const curPhase = expRef.current.activeEncounter?.turnPhase ?? 'planning';
      if (curPhase !== 'planning') return;

      // Instant synchronous execution when Reduce Animations is ON
      if (reduceAnim) {
        const res = resolveEncounterAction(
          expRef.current,
          action,
          assistOnRef.current,
          true,
        );
        if (res.next === expRef.current) {
          gameAudio.playErrorBuzz();
          return;
        }
        if (res.enemyDestroyed) gameAudio.playChiptuneExplosion();
        else if (res.hitEnemy) gameAudio.playArcadeLaser();
        if (res.tookDamage) triggerDamageFeedback();
        else if (res.next.activeEncounter?.resolved) gameAudio.playPowerupChime();
        else if (!res.enemyDestroyed) gameAudio.playShieldBlock();

        recordCombatMetaUnlocks(res.escapedUnderCloak, res.wonCombatVictory);
        if (res.defeatReason) {
          commitExpedition(res.next, 'GAME_OVER');
        } else {
          commitExpedition(res.next);
        }
        return;
      }

      // Paced 4-Phase Sequence: 2. FIRING (~290ms) -> 3. ENEMY RESPONSE (~290ms) -> 4. RESOLUTION (~260ms) -> 1. PLANNING
      clearCombatTimers();
      const fRes = resolveCombatFiringPhase(
        expRef.current,
        action,
        assistOnRef.current,
      );
      if (!fRes.changed) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (fRes.enemyDestroyed) gameAudio.playChiptuneExplosion();
      else if (fRes.hitEnemy) gameAudio.playArcadeLaser();
      if (fRes.tookDamage) triggerDamageFeedback();
      else if (fRes.next.activeEncounter?.resolved) gameAudio.playPowerupChime();

      recordCombatMetaUnlocks(fRes.escapedUnderCloak, fRes.wonCombatVictory);
      if (fRes.defeatReason) {
        commitExpedition(fRes.next, 'GAME_OVER');
        return;
      }
      commitExpedition(fRes.next, undefined, !fRes.proceedToNextPhase);
      if (!fRes.proceedToNextPhase) return;

      const tEnemy = window.setTimeout(() => {
        const eRes = resolveCombatEnemyResponsePhase(
          expRef.current,
          assistOnRef.current,
        );
        if (eRes.tookDamage) triggerDamageFeedback();
        else if (!eRes.defeatReason) gameAudio.playShieldBlock();
        if (eRes.defeatReason) {
          commitExpedition(eRes.next, 'GAME_OVER');
          return;
        }
        commitExpedition(eRes.next, undefined, false);
        if (!eRes.proceedToNextPhase) return;

        const tResolve = window.setTimeout(() => {
          const rRes = resolveCombatResolutionPhase(
            expRef.current,
            assistOnRef.current,
          );
          if (rRes.enemyDestroyed) gameAudio.playChiptuneExplosion();
          if (rRes.tookDamage) triggerDamageFeedback();
          else if (rRes.next.activeEncounter?.resolved) gameAudio.playPowerupChime();

          recordCombatMetaUnlocks(false, rRes.wonCombatVictory);
          if (rRes.defeatReason) {
            commitExpedition(rRes.next, 'GAME_OVER');
            return;
          }
          commitExpedition(rRes.next, undefined, Boolean(rRes.next.activeEncounter?.resolved));
          if (!rRes.proceedToNextPhase) return;

          const tPlan = window.setTimeout(() => {
            const pBack = resolveCombatPlanningAction(
              expRef.current,
              {type: 'enter_planning_phase'},
              false,
            );
            if (pBack.changed) {
              commitExpedition(pBack.next, undefined, true);
            }
          }, 260);
          combatTimersRef.current.push(tPlan);
        }, 290);
        combatTimersRef.current.push(tResolve);
      }, 290);
      combatTimersRef.current.push(tEnemy);
    },
    [
      clearCombatTimers,
      commitExpedition,
      maybeShowFirstDroneLaunchTip,
      recordCombatMetaUnlocks,
      triggerDamageFeedback,
    ],
  );

  const handleCloseEncounter = useCallback(() => {
    clearCombatTimers();
    const next: ExpeditionState = JSON.parse(
      JSON.stringify(expRef.current),
    ) as ExpeditionState;
    const encOutcome = next.activeEncounter?.resolved?.outcome;
    next.activeEncounter = null;

    if (next.activeRelicSiteNodeId) {
      const rNode = next.map.nodes.find((n) => n.id === next.activeRelicSiteNodeId);
      if (rNode?.relicSite) {
        if (encOutcome === 'retreated') {
          rNode.relicSite.guardiansDefeated = true;
          next.activeRelicSiteNodeId = null;
        } else if (encOutcome && encOutcome !== 'defeat') {
          rNode.relicSite.guardiansDefeated = true;
        }
      }
    }

    const defeatReason = evaluateDefeatCondition(next);
    if (defeatReason) {
      next.stats.defeatReason = defeatReason;
      finalizeExpeditionScore(next);
      commitExpedition(next, 'GAME_OVER');
    } else {
      commitExpedition(next);
    }
    gameAudio.playCrispClick();
  }, [clearCombatTimers, commitExpedition]);

  const handleAdvanceSector = useCallback(() => {
    const next = advanceToNextSector(expRef.current);
    gameAudio.playLevelUpStinger();
    commitExpedition(next);
    focusCameraOnNode(next, next.currentNodeId, true);
    triggerSignalSweep(
      next.exitSignal.currentReading?.bars ?? 0,
      next.exitSignal.pingMuted,
    );
  }, [commitExpedition, focusCameraOnNode, triggerSignalSweep]);

  const handleVeteranSkillSelect = useCallback(
    (crewId: string, skill: SkillKey) => {
      const next = applyVeteranSkillAndAdvance(expRef.current, crewId, skill);
      gameAudio.playLevelUpStinger();
      commitExpedition(next);
      focusCameraOnNode(next, next.currentNodeId, true);
      triggerSignalSweep(
        next.exitSignal.currentReading?.bars ?? 0,
        next.exitSignal.pingMuted,
      );
    },
    [commitExpedition, focusCameraOnNode, triggerSignalSweep],
  );

  const handleUpgrade = useCallback(
    (key: UpgradeKey) => {
      const {next, purchased, newlyLocatedExit} = purchaseShipUpgrade(
        expRef.current,
        key,
      );
      if (!purchased) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      if (newlyLocatedExit) triggerExitLocatedFeedback(next);
      else if (key === 'sensors') {
        triggerSignalSweep(
          next.exitSignal.currentReading?.bars ?? 0,
          next.exitSignal.pingMuted,
        );
      }
      commitExpedition(next);
    },
    [commitExpedition, triggerExitLocatedFeedback, triggerSignalSweep],
  );

  const handleLogReading = useCallback(() => {
    const res = logTriangulationReading(
      expRef.current,
      metaRef.current.defaultWeaponTargeting ?? 'focus',
    );
    if (!res.logged) {
      gameAudio.playErrorBuzz();
      return;
    }
    if (res.triggeredPatrol) triggerDamageFeedback();
    else gameAudio.playConfirmSelect();
    if (res.newlyLocatedExit) triggerExitLocatedFeedback(res.next);
    commitExpedition(res.next);
  }, [commitExpedition, triggerDamageFeedback, triggerExitLocatedFeedback]);

  const handleUnlockResearch = useCallback(
    (id: ResearchId, payWith: 'data' | 'scrap') => {
      const res = unlockResearchProject(expRef.current, id, payWith);
      if (!res.unlocked) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      if (res.newlyLocatedExit) triggerExitLocatedFeedback(res.next);
      else {
        triggerSignalSweep(
          res.next.exitSignal.currentReading?.bars ?? 0,
          res.next.exitSignal.pingMuted,
        );
      }
      commitExpedition(res.next);
    },
    [commitExpedition, triggerExitLocatedFeedback, triggerSignalSweep],
  );

  const handleToggleSignalHistory = useCallback(() => {
    const next = toggleSignalHistoryOverlay(expRef.current);
    gameAudio.playCrispClick();
    commitExpedition(next, undefined, false);
  }, [commitExpedition]);

  const handleTogglePingMute = useCallback(() => {
    const next = toggleSignalPingMute(expRef.current);
    if (!next.exitSignal.pingMuted) {
      playGravimetricSonarPing(
        next.exitSignal.currentReading?.bars ?? 2,
        false,
        false,
        true,
      );
    }
    commitExpedition(next, undefined, false);
  }, [commitExpedition]);

  const handleEmergencyAction = useCallback(
    (action: EmergencyAction) => {
      const {next, ok} = performEmergencyAction(expRef.current, action);
      if (!ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playConfirmSelect();
      commitExpedition(next);
    },
    [commitExpedition],
  );

  const handleAssignStation = useCallback(
    (crewId: string, station: StationKey) => {
      const next = assignCrewStation(expRef.current, crewId, station);
      gameAudio.playCrispClick();
      commitExpedition(next);
    },
    [commitExpedition],
  );

  const handleToggleTag = useCallback(
    (nodeId: string, tag: string) => {
      const next = toggleNodeTag(expRef.current, nodeId, tag);
      gameAudio.playCrispClick();
      commitExpedition(next);
    },
    [commitExpedition],
  );

  const handleChangeNote = useCallback(
    (nodeId: string, note: string) => {
      const next = updateNodeNote(expRef.current, nodeId, note);
      commitExpedition(next, undefined, false);
    },
    [commitExpedition],
  );

  const handleRenameShipMidRun = useCallback(
    (rawName: string) => {
      const {next, vesselName} = renameExpeditionShip(expRef.current, rawName);
      setShipNameInput(vesselName);
      gameAudio.playConfirmSelect();
      commitExpedition(next, undefined, true);
    },
    [commitExpedition],
  );

  const handleRenameCaptainMidRun = useCallback(
    (rawName: string) => {
      const {next, captainName} = renameExpeditionCaptain(
        expRef.current,
        rawName,
      );
      setCaptainNameInput(captainName);
      const existingProfile = metaRef.current.captainProfile;
      const updatedProfile: CaptainProfile = existingProfile
        ? {...existingProfile, name: captainName}
        : {...createDefaultCaptainProfile(), name: captainName};
      persistMeta({
        ...metaRef.current,
        captainProfile: updatedProfile,
      });
      gameAudio.playConfirmSelect();
      commitExpedition(next, undefined, true);
    },
    [commitExpedition, persistMeta],
  );

  // --- Station Market & Crew Services Callbacks ---
  const handleOpenStationServices = useCallback(() => {
    const cur = expRef.current;
    const curNode = cur.map.nodes.find((n) => n.id === cur.currentNodeId);
    if (!curNode || curNode.type !== 'station') return;
    const next: ExpeditionState = JSON.parse(
      JSON.stringify(cur),
    ) as ExpeditionState;
    const nextNode = next.map.nodes.find((n) => n.id === curNode.id);
    if (nextNode) {
      if (next.stationServicesNodeId !== curNode.id) {
        initializeStationVisit(next, nextNode);
      } else {
        ensureStationMarketState(next, nextNode);
      }
    }
    next.activeEvent = null;
    next.stationServicesOpen = true;
    setMarketPurchaseMsg(null);
    gameAudio.playConfirmSelect();
    if (layoutModeRef.current === 'portrait-phone') {
      setExpandedPanel(null);
      setSheetSnap('closed');
    }
    commitExpedition(next);
  }, [commitExpedition]);

  const handleCloseStationServices = useCallback(() => {
    gameAudio.playCrispClick();
    setMarketPurchaseMsg(null);
    commitExpedition({...expRef.current, stationServicesOpen: false});
  }, [commitExpedition]);

  const handleBuyMarketGood = useCallback(
    (goodId: MarketGoodId, qty: number) => {
      const res = purchaseMarketGood(expRef.current, goodId, qty);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCoinPickup();
      const label =
        goodId === 'supplies'
          ? 'Supplies'
          : goodId === 'fuel'
            ? 'Fuel'
            : goodId === 'probes'
              ? 'Probes'
              : goodId === 'hull_repair'
                ? 'Hull'
                : goodId === 'cannonAmmo'
                  ? 'Cannon Rounds'
                  : goodId === 'droneParts'
                    ? 'Drone Parts'
                    : goodId === 'voidBombs'
                      ? 'Void Bombs'
                      : goodId.charAt(0).toUpperCase() + goodId.slice(1);
      if (marketToastTimerRef.current !== null) {
        window.clearTimeout(marketToastTimerRef.current);
      }
      setMarketPurchaseMsg(
        `Purchased +${res.amountAdded} ${label} for ${res.totalCost} Scrap!`,
      );
      marketToastTimerRef.current = window.setTimeout(() => {
        setMarketPurchaseMsg(null);
        marketToastTimerRef.current = null;
      }, 2800);
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleNegotiateStationPrices = useCallback(() => {
    const res = negotiateStationMarketPrices(expRef.current, assistOnRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    if (res.succeeded) gameAudio.playPowerupChime();
    else gameAudio.playErrorBuzz();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleAcceptRecruit = useCallback(
    (mode: 'take' | 'overcapacity' | 'swap', swapOutCrewId?: string) => {
      const res = acceptRecruitOffer(expRef.current, mode, swapOutCrewId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleDeclineRecruit = useCallback(() => {
    const next = declineRecruitOffer(expRef.current);
    gameAudio.playCrispClick();
    commitExpedition(next);
  }, [commitExpedition]);

  const handleSettlePayroll = useCallback(
    (pay: boolean) => {
      const res = settleStationPayroll(expRef.current, pay);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (pay) gameAudio.playCoinPickup();
      else gameAudio.playErrorBuzz();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleResolveRaise = useCallback(
    (crewId: string, accept: boolean) => {
      const res = resolveRaiseDemand(expRef.current, crewId, accept);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (accept) gameAudio.playCoinPickup();
      else gameAudio.playCrispClick();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleBackgroundCheck = useCallback(
    (offerId: string) => {
      const res = runRecruitBackgroundCheck(expRef.current, offerId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playConfirmSelect();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleHireStationRecruit = useCallback(
    (offerId: string) => {
      const res = beginStationHire(expRef.current, offerId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (res.openedSwap) gameAudio.playConfirmSelect();
      else gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleDismissCrew = useCallback(
    (crewId: string) => {
      const res = dismissCrewAtStation(expRef.current, crewId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (res.findersFee > 0) gameAudio.playCoinPickup();
      else gameAudio.playCrispClick();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleTrainCrew = useCallback(
    (crewId: string, skill: SkillKey) => {
      const res = trainCrewAtStation(expRef.current, crewId, skill);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playLevelUpStinger();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleTreatMedical = useCallback(
    (crewId: string) => {
      const res = treatCrewMedicalAtStation(expRef.current, crewId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleShoreLeave = useCallback(() => {
    const res = takeShoreLeaveAtStation(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playPowerupChime();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleCureQuirk = useCallback(
    (crewId: string, quirk: CrewQuirk) => {
      const res = cureCrewQuirkAtStation(expRef.current, crewId, quirk);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  // --- Reactor Power Allocation, Hardpoint Loadout & Station Market Callbacks ---
  const handleAdjustPower = useCallback(
    (system: PowerSystemKey, delta: number) => {
      const res = adjustSystemPower(expRef.current, system, delta);
      if (!res.changed) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCrispClick();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleToggleHardpointPower = useCallback(
    (hardpointId: string) => {
      const res = toggleHardpointPower(expRef.current, hardpointId);
      if (!res.changed) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCrispClick();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleActivateBattery = useCallback(() => {
    const res = activateReserveBattery(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playPowerupChime();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleEquipFromCargo = useCallback(
    (instanceId: string, hardpointId: string) => {
      const res = equipWeaponFromCargo(expRef.current, instanceId, hardpointId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playConfirmSelect();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleUnequipToCargo = useCallback(
    (hardpointId: string) => {
      const res = unequipWeaponToCargo(expRef.current, hardpointId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCrispClick();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleSellFromCargo = useCallback(
    (instanceId: string) => {
      const res = sellWeaponFromCargo(expRef.current, instanceId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCoinPickup();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleSellDroneFromHold = useCallback(
    (instanceId: string) => {
      const res = sellDroneFromHold(expRef.current, instanceId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCoinPickup();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleLaunchDroneOutOfCombat = useCallback(
    (instanceId: string) => {
      const res = launchDroneOutOfCombat(expRef.current, instanceId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      maybeShowFirstDroneLaunchTip();
      commitExpedition(res.next);
    },
    [commitExpedition, maybeShowFirstDroneLaunchTip],
  );

  const handleRecallDroneOutOfCombat = useCallback(
    (instanceId: string) => {
      const res = recallDroneOutOfCombat(expRef.current, instanceId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleBuyDroneControlUnit = useCallback(() => {
    const res = buyDroneControlUnit(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playLevelUpStinger();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleBuyDroneLinkAugmentor = useCallback(() => {
    const res = buyDroneLinkAugmentor(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playPowerupChime();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleBuyBayExpansion = useCallback(() => {
    const res = buyBayExpansion(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playPowerupChime();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleBuyWeapon = useCallback(
    (stockId: string) => {
      const res = buyWeaponFromStation(expRef.current, stockId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleBuyAmmo = useCallback(
    (kind: AmmoPurchaseKind) => {
      const res = buyAmmoFromStation(expRef.current, kind);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCoinPickup();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleUpgradeReactor = useCallback(() => {
    const res = upgradeReactorLevel(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playPowerupChime();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleBuyReactorType = useCallback(
    (reactorType: ReactorTypeId) => {
      const res = buyReactorType(expRef.current, reactorType);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleBuyHardware = useCallback(
    (hardware: 'batteries' | 'relays') => {
      const res = buyPowerHardware(expRef.current, hardware);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleUpgradeHardpoint = useCallback(
    (hardpointId: string) => {
      const res = upgradeHardpointSize(expRef.current, hardpointId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleInstallExtraHardpoint = useCallback(() => {
    const res = installExtraHardpoint(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playLevelUpStinger();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleUpgradeWeapon = useCallback(
    (instanceId: string) => {
      const res = upgradeOwnedWeapon(expRef.current, instanceId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playLevelUpStinger();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleInstallMod = useCallback(
    (instanceId: string, modId: WeaponModId) => {
      const res = installWeaponMod(expRef.current, instanceId, modId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  // --- Relic Sites, Hex-Grid Hacking & Station Hacking Market Callbacks ---
  const handleOpenRelicSite = useCallback(
    (nodeId: string) => {
      gameAudio.playConfirmSelect();
      if (layoutModeRef.current === 'portrait-phone') {
        setExpandedPanel(null);
        setSheetSnap('closed');
      }
      commitExpedition(
        {...expRef.current, activeRelicSiteNodeId: nodeId},
        undefined,
        false,
      );
    },
    [commitExpedition],
  );

  const handleCloseRelicSite = useCallback(() => {
    gameAudio.playCrispClick();
    commitExpedition(
      {...expRef.current, activeRelicSiteNodeId: null},
      undefined,
      true,
    );
  }, [commitExpedition]);

  const handleDeepScanSystem = useCallback(
    (nodeId: string) => {
      const res = deepScanSystemForRelics(expRef.current, nodeId);
      if (res.foundCount > 0) gameAudio.playLevelUpStinger();
      else gameAudio.playConfirmSelect();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleSurveyPlanet = useCallback(
    (nodeId: string) => {
      const res = surveyPlanetSystem(expRef.current, nodeId);
      if (!res.surveyed) {
        gameAudio.playErrorBuzz();
        return;
      }
      const pNode = res.next.map.nodes.find((n) => n.id === nodeId);
      if (pNode) {
        vfxRef.current.arrivalPulse = {
          x: pNode.x,
          y: pNode.y,
          elapsed: 0,
          color: THEME.emerald,
        };
      }
      gameAudio.playCoinPickup();
      if (surveyToastTimerRef.current !== null) {
        window.clearTimeout(surveyToastTimerRef.current);
      }
      setSurveyToast(
        `Planetary survey complete: +${res.suppliesGained} supplies recovered.`,
      );
      surveyToastTimerRef.current = window.setTimeout(() => {
        setSurveyToast(null);
        surveyToastTimerRef.current = null;
      }, 3000);
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleSelectHacker = useCallback(
    (crewId: string) => {
      gameAudio.playCrispClick();
      commitExpedition(
        {...expRef.current, selectedHackerCrewId: crewId},
        undefined,
        false,
      );
    },
    [commitExpedition],
  );

  const handleToggleHackingPower = useCallback(
    (system: 'signal_spike' | 'cipher_buffer') => {
      const res = quickToggleHackingPower(expRef.current, system);
      if (!res.changed) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCrispClick();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleLaunchRelicHack = useCallback(
    (containerId: string, deployHackingDrone = false) => {
      const res = launchRelicContainerHack(
        expRef.current,
        containerId,
        deployHackingDrone,
      );
      if (!res.launched) {
        gameAudio.playErrorBuzz();
        return;
      }
      if (deployHackingDrone && res.next.activeHack?.hackingDroneActive) {
        playDroneLaunchSfx('hacking_drone');
      } else {
        gameAudio.playConfirmSelect();
      }
      commitExpedition(res.next, undefined, true);
    },
    [commitExpedition],
  );

  const handleDeployHackingDroneMidHack = useCallback(() => {
    const cur = expRef.current;
    if (cur.resources.droneParts < 1) return;
    const nextExp: ExpeditionState = {
      ...cur,
      resources: {
        ...cur.resources,
        droneParts: Math.max(0, cur.resources.droneParts - 1),
      },
    };
    expRef.current = nextExp;
    setExpedition(nextExp);
  }, []);

  const handleUpdateActiveHack = useCallback(
    (nextHack: ActiveHackState) => {
      const nextExp: ExpeditionState = {
        ...expRef.current,
        activeHack: nextHack,
      };
      commitExpedition(nextExp, undefined, true);
    },
    [commitExpedition],
  );

  const handleCompleteRelicHack = useCallback(
    (finalHack: ActiveHackState) => {
      const res = resolveCompletedRelicHack(
        expRef.current,
        finalHack,
        metaRef.current.loreCodex ?? [],
      );
      if (res.blueprintReward) {
        processBlueprintReward(res.blueprintReward, res.next);
      }

      let updatedMeta = metaRef.current;
      let metaDirty = false;
      if (res.newLoreEntryId) {
        const existingLore = updatedMeta.loreCodex ?? [];
        if (!existingLore.includes(res.newLoreEntryId)) {
          updatedMeta = {
            ...updatedMeta,
            loreCodex: [...existingLore, res.newLoreEntryId],
          };
          metaDirty = true;
        }
      }
      if (finalHack.status === 'victory') {
        const bumped: MetaProgressionState = {
          ...updatedMeta,
          relicContainersHackedTotal:
            (updatedMeta.relicContainersHackedTotal ?? 0) + 1,
        };
        const evalRes = evaluateShipUnlocks(bumped);
        updatedMeta = evalRes.next;
        metaDirty = true;
        if (evalRes.newlyUnlocked.length > 0) {
          setUnlockModalQueue((q) => [...q, ...evalRes.newlyUnlocked]);
          gameAudio.playLevelUpStinger();
        }
      }
      if (metaDirty) {
        persistMeta(updatedMeta);
      }

      if (res.tookDamage) triggerDamageFeedback();
      else if (finalHack.status === 'victory') gameAudio.playPowerupChime();
      else gameAudio.playErrorBuzz();

      if (res.defeatReason) {
        res.next.stats.defeatReason = res.defeatReason;
        finalizeExpeditionScore(res.next);
        commitExpedition(res.next, 'GAME_OVER');
      } else {
        commitExpedition(res.next, undefined, true);
      }
    },
    [commitExpedition, persistMeta, processBlueprintReward, triggerDamageFeedback],
  );

  const handleCloseRelicOutcome = useCallback(() => {
    gameAudio.playCrispClick();
    commitExpedition(
      {...expRef.current, pendingRelicOutcome: null},
      undefined,
      true,
    );
  }, [commitExpedition]);

  const handleBuySignalSpike = useCallback(
    (tier: 1 | 2 | 3) => {
      const res = buySignalSpikeUpgrade(expRef.current, tier);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleBuyCipherBuffer = useCallback(
    (tier: 1 | 2 | 3) => {
      const res = buyCipherBufferUpgrade(expRef.current, tier);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playPowerupChime();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  const handleUpgradeHackingModule = useCallback(() => {
    const res = upgradeHackingModuleAtStation(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playLevelUpStinger();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleBuyOrRechargePreloader = useCallback(() => {
    const res = buyOrRechargePreloaderAtStation(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playPowerupChime();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleSelectPreloadedUtility = useCallback(
    (utilId: HackUtilityId) => {
      gameAudio.playCrispClick();
      commitExpedition(setPreloadedUtilityChoice(expRef.current, utilId));
    },
    [commitExpedition],
  );

  const handleBuyAncientKey = useCallback(() => {
    const res = buyAncientDecryptionKeyAtStation(expRef.current);
    if (!res.ok) {
      gameAudio.playErrorBuzz();
      return;
    }
    gameAudio.playLevelUpStinger();
    commitExpedition(res.next);
  }, [commitExpedition]);

  const handleSellRelicCargo = useCallback(
    (cargoId?: string) => {
      const res = sellRelicCargoAtStation(expRef.current, cargoId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCoinPickup();
      commitExpedition(res.next);
    },
    [commitExpedition],
  );

  // --- Ship Designer & Debug Blueprint Callbacks ---
  const handleSaveCustomDesign = useCallback(
    (design: ModularShipDesign, slotIndex: number) => {
      const nextDesigns = [...metaRef.current.customDesigns];
      while (nextDesigns.length <= slotIndex) {
        nextDesigns.push(
          createDefaultTesseraDesign(
            metaRef.current.blueprints,
            `tessera_slot_${nextDesigns.length + 1}`,
            `Tessera-0${nextDesigns.length + 1}`,
          ),
        );
      }
      nextDesigns[slotIndex] = design;
      const nextMeta: MetaProgressionState = {
        ...metaRef.current,
        customDesigns: nextDesigns.slice(0, 3),
        activeDesignId: design.id,
      };
      persistMeta(nextMeta);
      setActiveTesseraDesign(design);
      gameAudio.playConfirmSelect();
    },
    [persistMeta],
  );

  const handleDebugUnlockAllBlueprints = useCallback(() => {
    const fullBps = createFullBlueprintCollection();
    const defDesign =
      metaRef.current.customDesigns[0] ??
      createDefaultTesseraDesign(fullBps, 'tessera_slot_1', 'Tessera-01');
    const nextMeta: MetaProgressionState = {
      ...metaRef.current,
      blueprints: fullBps,
      tesseraUnlockedNotified: true,
      customDesigns:
        metaRef.current.customDesigns.length > 0
          ? metaRef.current.customDesigns
          : [defDesign],
      activeDesignId: metaRef.current.activeDesignId ?? defDesign.id,
    };
    persistMeta(nextMeta);
    setActiveTesseraDesign(
      nextMeta.customDesigns.find((d) => d.id === nextMeta.activeDesignId) ??
        defDesign,
    );
    gameAudio.playLevelUpStinger();
  }, [persistMeta]);

  const handleDebugResetBlueprints = useCallback(() => {
    const nextMeta: MetaProgressionState = {
      ...metaRef.current,
      blueprints: createEmptyBlueprintCollection(),
      tesseraUnlockedNotified: false,
      customDesigns: [],
      activeDesignId: null,
    };
    persistMeta(nextMeta);
    if (selectedShipIdRef.current === 'tessera') {
      setSelectedShipId('vanguard');
    }
    gameAudio.playCrispClick();
  }, [persistMeta]);

  const handleDebugUnlockAllShips = useCallback(() => {
    const prevUnlocked = new Set(metaRef.current.unlockedShips ?? []);
    const toReveal: UnlockableShipId[] = [];
    if (!prevUnlocked.has('nightshade')) toReveal.push('nightshade');
    if (!prevUnlocked.has('shardwing')) toReveal.push('shardwing');
    if (!prevUnlocked.has('halcyon')) toReveal.push('halcyon');
    const nextMeta: MetaProgressionState = {
      ...metaRef.current,
      unlockedShips: Array.from(
        new Set([
          ...(metaRef.current.unlockedShips ?? []),
          'nightshade',
          'shardwing',
          'halcyon',
        ]),
      ),
    };
    persistMeta(nextMeta);
    if (toReveal.length > 0) {
      setUnlockModalQueue((q) => [...q, ...toReveal]);
    }
    gameAudio.playLevelUpStinger();
  }, [persistMeta]);

  const handleToggleReduceAnimations = useCallback(() => {
    gameAudio.playCrispClick();
    persistMeta({
      ...metaRef.current,
      reduceAnimations: !metaRef.current.reduceAnimations,
    });
  }, [persistMeta]);

  // --- Zoom & Center Helpers ---
  const adjustZoom = useCallback((delta: number) => {
    const minZ = getConfig('minZoom') as number;
    const maxZ = getConfig('maxZoom') as number;
    cameraRef.current.targetZoom = Math.max(
      minZ,
      Math.min(maxZ, cameraRef.current.targetZoom + delta),
    );
    gameAudio.playCrispClick();
  }, []);

  const recenterOnShip = useCallback(() => {
    focusCameraOnNode(expRef.current, expRef.current.currentNodeId, false);
    gameAudio.playCrispClick();
  }, [focusCameraOnNode]);

  // --- Keyboard Shortcuts ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.closest('input, textarea, select') ||
        activeEl?.isContentEditable ||
        activeEl?.tagName === 'INPUT' ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.tagName === 'SELECT'
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (isSettingsOpen) {
          e.preventDefault();
          setIsSettingsOpen(false);
          return;
        }
        if (isSaveLoadOpen) {
          e.preventDefault();
          setIsSaveLoadOpen(false);
          return;
        }
        if (isShipyardArchiveOpen) {
          e.preventDefault();
          setIsShipyardArchiveOpen(false);
          return;
        }
        if (isCaptainsArchiveOpen) {
          e.preventDefault();
          setIsCaptainsArchiveOpen(false);
          return;
        }
        if (isDesignerOpen) {
          e.preventDefault();
          setIsDesignerOpen(false);
          return;
        }
        if (isPracticeHackOpen) {
          e.preventDefault();
          setIsPracticeHackOpen(false);
          return;
        }
        if (isLoreCodexOpen) {
          e.preventDefault();
          setIsLoreCodexOpen(false);
          return;
        }
        if (isAssetGalleryOpen) {
          e.preventDefault();
          setIsAssetGalleryOpen(false);
          return;
        }
        if (isFieldManualOpen) {
          e.preventDefault();
          setIsFieldManualOpen(false);
          return;
        }
        if (isChapterZeroScenePickerOpen) {
          e.preventDefault();
          setIsChapterZeroScenePickerOpen(false);
          return;
        }
        if (isHowToPlayOpen) {
          e.preventDefault();
          setIsHowToPlayOpen(false);
          return;
        }
        if (gameStateRef.current.status === 'PLAYING') {
          if (expRef.current.stationServicesOpen) {
            e.preventDefault();
            handleCloseStationServices();
            return;
          }
          e.preventDefault();
          setIsGameMenuOpen((prev) => !prev);
          return;
        }
        if (gameStateRef.current.status === 'START') {
          if (startScreenStep === 'ship_select') {
            e.preventDefault();
            setStartScreenStep('title');
            return;
          }
          exitChat({}).catch(() => {});
          return;
        }
        if (['GAME_OVER', 'VICTORY'].includes(gameStateRef.current.status)) {
          e.preventDefault();
          setStartScreenStep('title');
          setGameState((prev) => ({...prev, status: 'START'}));
          return;
        }
      }

      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isAnyOverlayOpenRef.current
      ) {
        return;
      }

      const exp = expRef.current;

      if (
        exp.activeEncounter &&
        !exp.activeEncounter.resolved &&
        exp.activeEncounter.enemies.length > 1 &&
        (e.key === 'Tab' || e.key === 'q' || e.key === 'Q')
      ) {
        const enc = exp.activeEncounter;
        const aliveIndices = enc.enemies
          .map((enemy, idx) => (enemy.hull > 0 && !enemy.fled ? idx : -1))
          .filter((idx) => idx >= 0);
        if (aliveIndices.length > 1) {
          e.preventDefault();
          const pos = aliveIndices.indexOf(enc.selectedEnemyIndex);
          const nextIdx = aliveIndices[(pos + 1) % aliveIndices.length];
          handleEncounterAction({type: 'select_enemy', index: nextIdx});
        }
        return;
      }

      if (['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (exp.activeEvent && !exp.activeEvent.resolved) {
          const choices = getChoicesForShip(exp.activeEvent.event, exp.shipId);
          const choice = choices[idx];
          if (choice) {
            e.preventDefault();
            handleSelectEventChoice(choice);
          }
          return;
        }
        if (exp.activeEncounter && !exp.activeEncounter.resolved && idx < 4) {
          if ((exp.activeEncounter.turnPhase ?? 'planning') !== 'planning') {
            return;
          }
          const shipBp = getShipBlueprint(exp.shipId, exp.modularDesign);
          const counts = getReadyWeaponAndDroneCounts(exp, exp.activeEncounter);
          const primaryAct: EncounterAction =
            counts.readyWeapons > 0 || counts.readyAttackingDrones > 0
              ? {type: 'attack'}
              : {type: 'end_turn'};
          const actions: EncounterAction[] = [
            primaryAct,
            {type: 'ability', abilityId: shipBp.abilities[0].id},
            {type: 'evade'},
            {type: 'retreat'},
          ];
          const act = actions[idx];
          if (act) {
            e.preventDefault();
            handleEncounterAction(act);
          }
          return;
        }
      }

      if (
        e.key === ' ' &&
        !exp.activeEvent &&
        !exp.activeEncounter &&
        !exp.activeShipyardChain &&
        !exp.sectorBriefingOpen
      ) {
        e.preventDefault();
        recenterOnShip();
      } else if (
        (e.key === 'p' || e.key === 'P') &&
        !exp.activeEvent &&
        !exp.activeEncounter
      ) {
        if (exp.selectedEdgeId) {
          handleLaunchProbe(exp.selectedEdgeId);
        } else if (exp.selectedNodeId) {
          const edge = exp.map.edges.find(
            (ed) =>
              (ed.from === exp.currentNodeId && ed.to === exp.selectedNodeId) ||
              (ed.to === exp.currentNodeId && ed.from === exp.selectedNodeId),
          );
          if (edge) handleLaunchProbe(edge.id);
        }
      } else if (e.key === '+' || e.key === '=') {
        adjustZoom(0.18);
      } else if (e.key === '-' || e.key === '_') {
        adjustZoom(-0.18);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    adjustZoom,
    exitChat,
    handleCloseStationServices,
    handleEncounterAction,
    handleLaunchProbe,
    handleSelectEventChoice,
    isCaptainsArchiveOpen,
    isAssetGalleryOpen,
    isChapterZeroScenePickerOpen,
    isDesignerOpen,
    isFieldManualOpen,
    isHowToPlayOpen,
    isLoreCodexOpen,
    isPracticeHackOpen,
    isSaveLoadOpen,
    isSettingsOpen,
    isShipyardArchiveOpen,
    recenterOnShip,
    startScreenStep,
  ]);

  // --- Star Map Selection & Auto-Pan Handler ---
  const handleSelectMapTarget = useCallback(
    (nodeId: string, edgeId: string | null) => {
      const next: ExpeditionState = {
        ...expRef.current,
        selectedNodeId: nodeId,
        selectedEdgeId: edgeId,
      };
      expRef.current = next;
      setExpedition(next);
      setActiveNavTab('map');
      // On portrait, close any open sheet so the Selected System Card & map stay unobstructed;
      // on landscape/tablet/desktop, show the map inspector side panel cleanly.
      if (layoutModeRef.current === 'portrait-phone') {
        setExpandedPanel(null);
        setSheetSnap('closed');
      } else {
        setExpandedPanel('tab_sheet');
      }
      focusCameraOnNode(next, nodeId, false);
      gameAudio.playCrispClick();
    },
    [focusCameraOnNode],
  );

  // --- Fixed-Step Simulation Tick (Invoked by Memoized StarMapCanvas) ---
  const handleStepUpdate = useCallback(
    (
      dt: number,
      actions: {left: boolean; right: boolean; up: boolean; down: boolean},
    ) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isAnyOverlayOpenRef.current
      ) {
        return;
      }

      timeSecRef.current += dt;

      const cam = cameraRef.current;
      const smooth =
        1 - Math.exp(-(getConfig('cameraSmoothRate') as number) * dt);
      cam.x += (cam.targetX - cam.x) * smooth;
      cam.y += (cam.targetY - cam.y) * smooth;
      cam.zoom += (cam.targetZoom - cam.zoom) * smooth;

      const activeEl = document.activeElement as HTMLElement | null;
      const typingInInput = Boolean(
        activeEl?.isContentEditable ||
          activeEl?.tagName === 'INPUT' ||
          activeEl?.tagName === 'TEXTAREA' ||
          activeEl?.tagName === 'SELECT',
      );
      if (!typingInInput) {
        const panSpeed = (520 / Math.max(0.5, cam.zoom)) * dt;
        if (actions.left) cam.targetX -= panSpeed;
        if (actions.right) cam.targetX += panSpeed;
        if (actions.up) cam.targetY -= panSpeed;
        if (actions.down) cam.targetY += panSpeed;
      }

    const map = expRef.current.map;
    cam.targetX = Math.max(-180, Math.min(map.worldWidth + 180, cam.targetX));
    cam.targetY = Math.max(-180, Math.min(map.worldHeight + 180, cam.targetY));

    const vfx = vfxRef.current;
    if (vfx.shakeTime > 0) vfx.shakeTime = Math.max(0, vfx.shakeTime - dt);
    if (vfx.damageFlash > 0)
      vfx.damageFlash = Math.max(0, vfx.damageFlash - dt * 1.8);
    if (vfx.arrivalPulse) {
      vfx.arrivalPulse.elapsed += dt;
      if (vfx.arrivalPulse.elapsed >= 0.8) vfx.arrivalPulse = null;
    }
    if (vfx.exitRevealWave) {
      vfx.exitRevealWave.elapsed += dt;
      if (vfx.exitRevealWave.elapsed >= vfx.exitRevealWave.duration) {
        vfx.exitRevealWave = null;
      }
    }

    const curExp = expRef.current;
    const curBars = curExp.exitSignal?.currentReading?.bars ?? 0;
    if (
      curBars >= 2 &&
      !curExp.exitSignal.pingMuted &&
      !curExp.activeEvent &&
      !curExp.activeEncounter &&
      !curExp.activeShipyardChain &&
      !curExp.sectorBriefingOpen &&
      !curExp.horizonGateModalOpen &&
      !vfx.warp
    ) {
      const interval =
        curBars >= 5 ? 1.5 : curBars === 4 ? 1.9 : curBars === 3 ? 2.6 : 3.6;
      pingCadenceRef.current += dt;
      if (pingCadenceRef.current >= interval) {
        pingCadenceRef.current = 0;
        playGravimetricSonarPing(curBars, false, false, true);
      }
    } else {
      pingCadenceRef.current = 0;
    }

    if (vfx.probes.length > 0) {
      const completed: Array<{
        edgeId: string;
        isSensorMissile: boolean;
        isScoutDrone: boolean;
        scoutDroneInstanceId?: string;
      }> = [];
      for (const p of vfx.probes) {
        p.elapsed += dt;
        if (p.elapsed >= p.duration) {
          completed.push({
            edgeId: p.edgeId,
            isSensorMissile: Boolean(p.isSensorMissile),
            isScoutDrone: Boolean(p.isScoutDrone),
            scoutDroneInstanceId: p.scoutDroneInstanceId,
          });
          vfx.arrivalPulse = {
            x: p.toX,
            y: p.toY,
            elapsed: 0,
            color: p.isScoutDrone
              ? '#14b8a6'
              : p.isSensorMissile
                ? '#f97316'
                : THEME.cyan,
          };
        }
      }
      if (completed.length > 0) {
        const doneIds = new Set(completed.map((c) => c.edgeId));
        vfx.probes = vfx.probes.filter((p) => !doneIds.has(p.edgeId));
        let cur = expRef.current;
        let locatedAny = false;
        let peakBars = 0;
        for (const item of completed) {
          if (item.isScoutDrone) {
            const scoutRes = resolveScoutDroneScan(
              cur,
              item.edgeId,
              item.scoutDroneInstanceId,
            );
            cur = scoutRes.next;
            if (scoutRes.newlyLocatedExit) locatedAny = true;
            if (scoutRes.strongestBars > peakBars) peakBars = scoutRes.strongestBars;
          } else {
            const probeRes = resolveProbeScan(
              cur,
              item.edgeId,
              item.isSensorMissile,
            );
            cur = probeRes.next;
            if (probeRes.newlyLocatedExit) locatedAny = true;
            if (probeRes.strongestBars > peakBars) peakBars = probeRes.strongestBars;
          }
        }
        if (locatedAny) triggerExitLocatedFeedback(cur);
        else {
          gameAudio.playConfirmSelect();
          if (peakBars > 0) {
            playGravimetricSonarPing(
              peakBars,
              false,
              cur.exitSignal.pingMuted,
              true,
            );
          }
        }
        commitExpedition(cur);
      }
    }

    if (vfx.warp) {
      vfx.warp.elapsed += dt;
      const frac = Math.min(
        1,
        vfx.warp.elapsed / Math.max(0.1, vfx.warp.duration),
      );
      cam.targetX = vfx.warp.fromX + (vfx.warp.toX - vfx.warp.fromX) * frac;
      cam.targetY = vfx.warp.fromY + (vfx.warp.toY - vfx.warp.fromY) * frac;

      if (vfx.warp.elapsed >= vfx.warp.duration) {
        const {edgeId, targetNodeId, toX, toY} = vfx.warp;
        const activeShip = getShipBlueprint(
          expRef.current.shipId,
          expRef.current.modularDesign,
        );
        vfx.warp = null;
        vfx.arrivalPulse = {
          x: toX,
          y: toY,
          elapsed: 0,
          color: activeShip.accentColor,
        };
        setIsWarpingUi(false);

        const arrival = resolveWormholeArrival(
          expRef.current,
          edgeId,
          targetNodeId,
        );
        if (arrival.tookDamage) triggerDamageFeedback();
        if (arrival.reachedHorizonGate) {
          commitExpedition(arrival.next, 'VICTORY');
        } else if (arrival.defeatReason) {
          commitExpedition(arrival.next, 'GAME_OVER');
        } else {
          if (arrival.reachedSectorExit) {
            gameAudio.playLevelUpStinger();
            // Record Sector 3+ Horizon Gate ship completion immediately (even if player chooses Extended/Endless)
            if (arrival.next.sector >= 3) {
              const compSet = new Set(metaRef.current.completedShips ?? []);
              compSet.add(arrival.next.shipId);
              const evalRes = evaluateShipUnlocks({
                ...metaRef.current,
                completedShips: Array.from(compSet),
              });
              persistMeta(evalRes.next);
              if (evalRes.newlyUnlocked.length > 0) {
                setUnlockModalQueue((q) => [...q, ...evalRes.newlyUnlocked]);
              }
            }
          } else if (arrival.newlyLocatedExit) {
            triggerExitLocatedFeedback(arrival.next);
          } else {
            triggerSignalSweep(
              arrival.signalBars,
              arrival.next.exitSignal.pingMuted,
            );
          }
          commitExpedition(arrival.next);
        }
      }
    }
    },
    [
      commitExpedition,
      persistMeta,
      triggerDamageFeedback,
      triggerExitLocatedFeedback,
      triggerSignalSweep,
    ],
  );

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isAnyOverlayOpen;
  const activeMusicUrl = expedition.activeEncounter
    ? MUSIC_ENCOUNTER_URL
    : MUSIC_EXPLORATION_URL;

  const currentNodeObj = expedition.map.nodes.find(
    (n) => n.id === expedition.currentNodeId,
  );
  const dockedAtStation = Boolean(
    currentNodeObj && currentNodeObj.type === 'station',
  );
  const atDiscoveredRelicSite = Boolean(
    currentNodeObj?.relicSite?.discovered,
  );
  const canSurveyCurrentPlanet = Boolean(
    currentNodeObj &&
      currentNodeObj.type === 'planet' &&
      !currentNodeObj.surveyed,
  );
  const lockedRelicContainersHere =
    currentNodeObj?.relicSite?.containers.filter((c) => c.status === 'locked')
      .length ?? 0;
  const stationPayrollAlert = Boolean(
    dockedAtStation &&
      expedition.stationPayroll &&
      (!expedition.stationPayroll.settled ||
        expedition.stationPayroll.raiseDemands.some((d) => !d.resolved)),
  );
  const activeShip = getShipBlueprint(
    expedition.shipId,
    expedition.modularDesign,
  );
  const activeVesselName = getVesselDisplayName(
    expedition.shipId,
    expedition.customShipName,
    expedition.modularDesign,
  );
  const activeStanceDef =
    expedition.shipId === 'shardwing'
      ? getShipStanceDef(expedition.activeStance)
      : null;
  const activeAccentColor = activeStanceDef
    ? activeStanceDef.accentColor
    : activeShip.accentColor;
  const activeAccentRgb = activeStanceDef
    ? activeStanceDef.accentRgb
    : activeShip.accentRgb;
  const selectedHangarShip = getShipBlueprint(
    selectedShipId,
    activeTesseraDesign,
  );
  const themeAccentColor =
    gameState.status === 'PLAYING'
      ? activeAccentColor
      : selectedHangarShip.accentColor;
  const themeAccentRgb =
    gameState.status === 'PLAYING'
      ? activeAccentRgb
      : selectedHangarShip.accentRgb;

  const tesseraUnlocked = isTesseraUnlocked(meta.blueprints);
  const ownedBpCount = countOwnedBlueprints(meta.blueprints);
  const savedDesignsForUi =
    meta.customDesigns.length > 0
      ? meta.customDesigns
      : [activeTesseraDesign];
  const personalBestDepth =
    meta.records[expedition.gameMode]?.mostSectors ?? 0;
  const canRetireCurrentRun =
    expedition.gameMode === 'endless' || expedition.gameMode === 'extended';

  useEffect(() => {
    if (expandedPanel === 'tab_sheet' && activeNavTab === 'log') {
      setLastViewedLogCount(expedition.logs.length);
    }
  }, [activeNavTab, expandedPanel, expedition.logs.length]);

  const tabAttention = computeTabAttention(
    expedition,
    lastViewedLogCount,
    dockedAtStation,
  );
  const scaleTokens = INTERFACE_SCALE_TOKENS[interfaceScale];
  const isPortraitPhone = layoutMode === 'portrait-phone';
  const showSidePanel = !isPortraitPhone && expandedPanel !== null;
  const rightPanelW = getRightPanelWidthPx(layoutMode);

  // Mutually Exclusive Panel Open/Close Helpers
  const closeExpandedPanel = useCallback(() => {
    setExpandedPanel(null);
    setSheetSnap('closed');
    setActiveResourceKey(null);
    if (layoutModeRef.current === 'portrait-phone') {
      setActiveNavTab('map');
      updateCurrentBucketPref({sheetSnap: 'closed', lastTab: 'map'});
    } else {
      updateCurrentBucketPref({sidePanelOpen: false});
    }
  }, [updateCurrentBucketPref]);

  const handleSelectNavTab = useCallback(
    (tab: PrimaryNavTab) => {
      gameAudio.playCrispClick();
      if (tab === 'station' && dockedAtStation) {
        handleOpenStationServices();
        return;
      }
      if (tab === 'log') {
        setLastViewedLogCount(expRef.current.logs.length);
      }
      if (tab === 'map') {
        setActiveNavTab('map');
        setActiveResourceKey(null);
        if (layoutModeRef.current === 'portrait-phone') {
          setExpandedPanel(null);
          setSheetSnap('closed');
          updateCurrentBucketPref({sheetSnap: 'closed', lastTab: 'map'});
        } else {
          // On landscape/tablet/desktop, toggling Map toggles the context inspector panel cleanly
          const nextOpen =
            expandedPanel === 'tab_sheet' && activeNavTab === 'map'
              ? false
              : true;
          setExpandedPanel(nextOpen ? 'tab_sheet' : null);
          updateCurrentBucketPref({sidePanelOpen: nextOpen, lastTab: 'map'});
        }
        return;
      }

      const tappingSameOpenTab =
        expandedPanel === 'tab_sheet' && activeNavTab === tab;
      if (tappingSameOpenTab) {
        closeExpandedPanel();
        return;
      }

      setActiveNavTab(tab);
      setActiveResourceKey(null);
      setExpandedPanel('tab_sheet');
      if (layoutModeRef.current === 'portrait-phone') {
        setSheetSnap('half');
        updateCurrentBucketPref({sheetSnap: 'half', lastTab: tab});
      } else {
        updateCurrentBucketPref({sidePanelOpen: true, lastTab: tab});
      }
    },
    [
      activeNavTab,
      closeExpandedPanel,
      dockedAtStation,
      expandedPanel,
      handleOpenStationServices,
      updateCurrentBucketPref,
    ],
  );

  const handleTapResourceChip = useCallback(
    (key: HudStatKey) => {
      gameAudio.playCrispClick();
      if (expandedPanel === 'resource_detail' && activeResourceKey === key) {
        closeExpandedPanel();
        return;
      }
      setActiveResourceKey(key);
      setExpandedPanel('resource_detail');
      if (layoutModeRef.current === 'portrait-phone') {
        setSheetSnap('half');
      }
    },
    [activeResourceKey, closeExpandedPanel, expandedPanel],
  );

  const handleToggleMoreResources = useCallback(() => {
    gameAudio.playCrispClick();
    if (expandedPanel === 'more_resources') {
      closeExpandedPanel();
      return;
    }
    setActiveResourceKey(null);
    setExpandedPanel('more_resources');
    if (layoutModeRef.current === 'portrait-phone') {
      setSheetSnap('half');
    }
  }, [closeExpandedPanel, expandedPanel]);

  const handleToggleExitSignalSheet = useCallback(() => {
    gameAudio.playCrispClick();
    if (expandedPanel === 'exit_signal') {
      closeExpandedPanel();
      return;
    }
    setActiveResourceKey(null);
    setExpandedPanel('exit_signal');
    if (layoutModeRef.current === 'portrait-phone') {
      setSheetSnap('half');
    }
  }, [closeExpandedPanel, expandedPanel]);

  const handleToggleShipSystemSheet = useCallback(() => {
    gameAudio.playCrispClick();
    if (expandedPanel === 'ship_system') {
      closeExpandedPanel();
      return;
    }
    setActiveResourceKey(null);
    setExpandedPanel('ship_system');
    if (layoutModeRef.current === 'portrait-phone') {
      setSheetSnap('half');
    }
  }, [closeExpandedPanel, expandedPanel]);

  const handleOpenNodeDetailSheet = useCallback(() => {
    gameAudio.playCrispClick();
    setActiveResourceKey(null);
    setExpandedPanel('node_detail');
    if (layoutModeRef.current === 'portrait-phone') {
      setSheetSnap('half');
    }
  }, []);

  const showPortraitSelectedCard = Boolean(
    isPortraitPhone &&
      gameState.status === 'PLAYING' &&
      expedition.selectedNodeId &&
      expandedPanel === null &&
      !expedition.activeEvent &&
      !expedition.activeEncounter &&
      !expedition.activeShipyardChain &&
      !expedition.sectorBriefingOpen &&
      !expedition.horizonGateModalOpen,
  );

  // Keep off-screen '?' arrows safely above any bottom card
  safeInsetBottomRef.current = showPortraitSelectedCard ? 28 : 28;

  const getExpandedTitle = (): string => {
    if (expandedPanel === 'resource_detail' && activeResourceKey) {
      return `RESOURCE // ${activeResourceKey.toUpperCase()}`;
    }
    if (expandedPanel === 'more_resources') return 'SHIP RESOURCES & CARGO';
    if (expandedPanel === 'exit_signal') return 'EXIT SIGNAL TELEMETRY';
    if (expandedPanel === 'ship_system') return `${activeVesselName} SYSTEMS`;
    if (expandedPanel === 'node_detail') return 'SYSTEM TELEMETRY';
    if (activeNavTab === 'crew') return 'CREW ROSTER';
    if (activeNavTab === 'ship') return 'SHIP & REACTOR';
    if (activeNavTab === 'cargo') return 'CARGO & DRONE HOLD';
    if (activeNavTab === 'log') return 'TELEMETRY LOG';
    return 'NAVIGATION INSPECTOR';
  };

  const renderExpandedBody = () => {
    if (expandedPanel === 'resource_detail' || expandedPanel === 'more_resources') {
      return (
        <ResourceDetailContent
          exp={expedition}
          statKey={activeResourceKey}
          showAllMore={expandedPanel === 'more_resources'}
          onSelectStat={(k) => {
            setActiveResourceKey(k);
            setExpandedPanel('resource_detail');
          }}
          onJumpToShipTab={() => {
            setActiveNavTab('ship');
            setExpandedPanel('tab_sheet');
            if (isPortraitPhone) setSheetSnap('full');
          }}
        />
      );
    }
    if (expandedPanel === 'exit_signal') {
      return (
        <ExitSignalExpandedContent
          exp={expedition}
          sweeping={signalSweeping}
          isWarping={isWarpingUi}
          onLogReading={handleLogReading}
          onToggleHistory={handleToggleSignalHistory}
          onTogglePingMute={handleTogglePingMute}
        />
      );
    }
    if (expandedPanel === 'ship_system') {
      return (
        <ShipSystemExpandedContent
          exp={expedition}
          isWarping={isWarpingUi}
          onSwitchStance={handleSwitchStanceOutOfCombat}
          onTesseraNetworkPulse={handleTesseraNetworkPulse}
          onToggleTesseraCloak={handleToggleTesseraCloak}
          onLaunchDroneOutOfCombat={handleLaunchDroneOutOfCombat}
          onRecallDroneOutOfCombat={handleRecallDroneOutOfCombat}
          onJumpToShipTab={() => {
            setActiveNavTab('ship');
            setExpandedPanel('tab_sheet');
            if (isPortraitPhone) setSheetSnap('full');
          }}
        />
      );
    }
    if (expandedPanel === 'node_detail' || activeNavTab === 'map') {
      return (
        <NavInspectorPanel
          exp={expedition}
          isWarping={isWarpingUi}
          onLaunchProbe={handleLaunchProbe}
          onLaunchSensorMissile={handleLaunchSensorMissile}
          onLaunchScoutDrone={handleLaunchScoutDrone}
          onEngageJump={handleEngageJump}
          onToggleTag={handleToggleTag}
          onChangeNote={handleChangeNote}
          onLogReading={handleLogReading}
          onOpenStationServices={handleOpenStationServices}
          onOpenShipyardRefit={() =>
            commitExpedition(
              {...expRef.current, shipyardRefitOpen: true},
              undefined,
              false,
            )
          }
          onReenterShipyard={handleReenterShipyard}
          onTesseraNetworkPulse={handleTesseraNetworkPulse}
          onToggleTesseraCloak={handleToggleTesseraCloak}
          onOpenRelicSite={handleOpenRelicSite}
          onDeepScanSystem={handleDeepScanSystem}
          onSurveyPlanet={handleSurveyPlanet}
        />
      );
    }
    if (activeNavTab === 'crew') {
      return (
        <CrewRosterPanel
          exp={expedition}
          onAssignStation={handleAssignStation}
          onRenameCaptain={handleRenameCaptainMidRun}
        />
      );
    }
    if (activeNavTab === 'ship') {
      return (
        <ShipUpgradesPanel
          exp={expedition}
          reducedMotion={meta.reduceAnimations}
          onRenameShip={handleRenameShipMidRun}
          onUpgrade={handleUpgrade}
          onEmergencyAction={handleEmergencyAction}
          onUnlockResearch={handleUnlockResearch}
          onAdjustPower={handleAdjustPower}
          onToggleHardpointPower={handleToggleHardpointPower}
          onActivateBattery={handleActivateBattery}
          onEquipFromCargo={handleEquipFromCargo}
          onUnequipToCargo={handleUnequipToCargo}
          onSellFromCargo={handleSellFromCargo}
          onSellDroneFromHold={handleSellDroneFromHold}
          onLaunchDroneOutOfCombat={handleLaunchDroneOutOfCombat}
          onRecallDroneOutOfCombat={handleRecallDroneOutOfCombat}
          onUpgradeHardpoint={handleUpgradeHardpoint}
          onInstallExtraHardpoint={handleInstallExtraHardpoint}
          onSwitchStance={handleSwitchStanceOutOfCombat}
        />
      );
    }
    if (activeNavTab === 'cargo') {
      return (
        <CargoHoldPanel
          exp={expedition}
          reducedMotion={meta.reduceAnimations}
          onEquipFromCargo={handleEquipFromCargo}
          onJumpToShipTab={() => {
            setActiveNavTab('ship');
            setExpandedPanel('tab_sheet');
          }}
        />
      );
    }
    return <TelemetryLogPanel exp={expedition} />;
  };

  return (
    <div
      className={`fixed inset-0 overflow-hidden touch-none flex flex-col bg-[#070c12] text-slate-100 select-none ${
        reduceEffects ? 'driftline-reduce-effects' : ''
      }`}
      style={
        {
          fontFamily: THEME.fontMono,
          '--accent-color': themeAccentColor,
          '--accent-rgb': themeAccentRgb,
          '--text-sm': scaleTokens.textSm,
          '--text-md': scaleTokens.textMd,
          '--text-lg': scaleTokens.textLg,
          '--space-xs': scaleTokens.spaceXs,
          '--space-sm': scaleTokens.spaceSm,
          '--space-md': scaleTokens.spaceMd,
        } as React.CSSProperties
      }>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700;800&family=Orbitron:wght@700;900&display=swap');
        .driftline-display { font-family: 'Orbitron', 'JetBrains Mono', monospace; }
        .driftline-scanlines {
          background-image: repeating-linear-gradient(
            0deg,
            rgba(var(--accent-rgb, 34, 211, 238), 0.026) 0px,
            rgba(var(--accent-rgb, 34, 211, 238), 0.026) 1px,
            transparent 1px,
            transparent 3px
          );
        }
        .driftline-reduce-effects * {
          box-shadow: none !important;
          text-shadow: none !important;
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes driftlineSweep {
          0% { transform: translateX(-16px); opacity: 0.9; }
          100% { transform: translateX(48px); opacity: 0; }
        }
      `}</style>

      <BackgroundMusic
        url={activeMusicUrl}
        isPlaying={isMusicPlaying}
        isMuted={musicMuted}
        volume={getConfig('defaultMusicVolume') as number}
      />

      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#070c12] text-cyan-300">
          <div className="text-lg font-bold tracking-widest">
            INITIALIZING TELEMETRY...
          </div>
        </div>
      )}

      {/* =====================================================================
          SINGLE-ROW TOP HUD + OPTIONAL 1-LINE SUBTITLE STRIP
         ===================================================================== */}
      {gameState.status === 'PLAYING' && (
        <SingleRowTopHud
          exp={expedition}
          layoutMode={layoutMode}
          viewportWidth={viewport.width}
          interfaceScale={interfaceScale}
          accentColor={activeAccentColor}
          reduceAnimations={meta.reduceAnimations}
          reduceEffects={reduceEffects}
          isFullscreen={isFullscreen}
          personalBestDepth={personalBestDepth}
          activeResourceDetail={
            expandedPanel === 'resource_detail' ? activeResourceKey : null
          }
          moreResourcesOpen={expandedPanel === 'more_resources'}
          onTapResource={handleTapResourceChip}
          onToggleMoreResources={handleToggleMoreResources}
          onToggleFullscreen={handleToggleFullscreen}
          onOpenMenu={() => {
            gameAudio.playCrispClick();
            setIsGameMenuOpen(true);
          }}
        />
      )}

      {/* =====================================================================
          MAP-FIRST NON-OVERLAPPING SHELL (PORTRAIT / LANDSCAPE / TABLET / DESKTOP)
         ===================================================================== */}
      <div className="flex-1 w-full min-h-0 flex flex-row relative overflow-hidden">
        {/* LANDSCAPE RAIL / TABLET & DESKTOP LEFT SIDEBAR */}
        {gameState.status === 'PLAYING' && !isPortraitPhone && (
          <PrimaryNavBar
            layoutMode={layoutMode}
            activeTab={activeNavTab}
            dockedAtStation={dockedAtStation}
            attention={tabAttention}
            accentColor={activeAccentColor}
            onSelectTab={handleSelectNavTab}
          />
        )}

        {/* CENTER COLUMN: STAR MAP CANVAS (>= 55% PORTRAIT H / >= 60% LANDSCAPE W) + PORTRAIT DOCKED CARD */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden bg-[#070c12]">
          <div className="flex-1 w-full min-w-0 min-h-0 relative overflow-hidden">
            {/* MEMOIZED 60FPS FRUSTUM-CULLED STAR MAP CANVAS */}
            <StarMapCanvas
              expRef={expRef}
              cameraRef={cameraRef}
              vfxRef={vfxRef}
              hoveredRef={hoveredRef}
              assetsRef={assetsRef}
              starsRef={starsRef}
              timeSecRef={timeSecRef}
              canvasSizeRef={canvasSizeRef}
              touchRef={touchRef}
              gameStateRef={gameStateRef}
              isAnyOverlayOpenRef={isAnyOverlayOpenRef}
              reduceAnimationsRef={reduceAnimationsRef}
              reduceEffectsRef={reduceEffectsRef}
              safeInsetBottomRef={safeInsetBottomRef}
              onStepUpdate={handleStepUpdate}
              onSelectTarget={handleSelectMapTarget}
              onTapEmptyDouble={recenterOnShip}
              onMapActivity={handleMapActivity}
              onPanToWorldPoint={handlePanToWorldPoint}
              onCanvasResized={handleCanvasResized}
            />

            {scanlinesOn && !reduceEffects && (
              <div className="pointer-events-none absolute inset-0 z-10 driftline-scanlines" />
            )}

            {/* Unobtrusive Corner "Saving..." Indicator */}
            {gameState.status === 'PLAYING' && savingIndicator && (
              <div className="pointer-events-none absolute top-2 right-2 z-30 px-2 py-0.5 rounded bg-[#070c12]/92 border border-emerald-400/70 text-emerald-300 text-[10px] font-bold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>Saving...</span>
              </div>
            )}

            {/* Exit Located Banner */}
            {gameState.status === 'PLAYING' && exitLockedBanner && (
              <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-lg bg-[#070c12]/95 border border-amber-400 flex items-center gap-2 whitespace-nowrap">
                <span className="driftline-display text-xs font-black tracking-widest text-amber-300">
                  HORIZON EXIT SIGNAL LOCKED
                </span>
              </div>
            )}

            {/* Planetary Survey Toast */}
            {gameState.status === 'PLAYING' &&
              surveyToast &&
              !exitLockedBanner && (
                <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-lg bg-[#070c12]/95 border border-emerald-400 flex items-center gap-2 max-w-[92%]">
                  <span className="text-emerald-300 font-black text-xs">
                    ◉ {surveyToast}
                  </span>
                </div>
              )}

            {/* Field Manual Updated Toast */}
            {gameState.status === 'PLAYING' &&
              manualUpdatedToast &&
              !exitLockedBanner &&
              !surveyToast && (
                <button
                  type="button"
                  onClick={() => {
                    setManualUpdatedToast(null);
                    setIsFieldManualOpen(true);
                  }}
                  className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-lg bg-[#070c12]/95 border border-cyan-400 flex items-center gap-2 max-w-[92%] hover:bg-cyan-950/80">
                  <span className="text-cyan-300 font-black text-xs">
                    ◆ {manualUpdatedToast}
                  </span>
                </button>
              )}

            {/* First Drone Launch Tutorial Tip Toast (Out-of-Combat) */}
            {gameState.status === 'PLAYING' &&
              droneLaunchTipVisible &&
              !expedition.activeEncounter && (
                <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[min(94%,460px)]">
                  <FirstDroneLaunchTipBanner
                    onDismiss={handleDismissDroneLaunchTip}
                  />
                </div>
              )}

            {/* Collapsible Top-Left Map Status Chips (Exit Signal + Ship System + Landmark Action) */}
            {gameState.status === 'PLAYING' && (
              <CollapsibleMapStatusChips
                exp={expedition}
                sweeping={signalSweeping}
                isWarping={isWarpingUi}
                accentColor={activeAccentColor}
                exitSignalOpen={expandedPanel === 'exit_signal'}
                shipSystemOpen={expandedPanel === 'ship_system'}
                dockedAtStation={
                  dockedAtStation &&
                  !expedition.activeEvent &&
                  !expedition.activeEncounter &&
                  !expedition.pendingRecruit
                }
                stationPayrollAlert={stationPayrollAlert}
                canSurveyCurrentPlanet={
                  canSurveyCurrentPlanet &&
                  !expedition.activeEvent &&
                  !expedition.activeEncounter &&
                  !expedition.activeRelicSiteNodeId &&
                  !expedition.activeHack &&
                  !expedition.pendingRecruit
                }
                atDiscoveredRelicSite={
                  atDiscoveredRelicSite &&
                  !expedition.activeEvent &&
                  !expedition.activeEncounter &&
                  !expedition.activeRelicSiteNodeId &&
                  !expedition.activeHack
                }
                lockedRelicContainersHere={lockedRelicContainersHere}
                reduceAnimations={meta.reduceAnimations}
                reduceEffects={reduceEffects}
                onToggleExitSignal={handleToggleExitSignalSheet}
                onToggleShipSystem={handleToggleShipSystemSheet}
                onOpenStationServices={handleOpenStationServices}
                onSurveyCurrentPlanet={() => {
                  if (currentNodeObj) handleSurveyPlanet(currentNodeObj.id);
                }}
                onOpenRelicSite={() => {
                  if (currentNodeObj) handleOpenRelicSite(currentNodeObj.id);
                }}
              />
            )}

            {/* Auto-Hiding Right-Edge Zoom Stack (+, -, Recenter, Fit Map) */}
            {gameState.status === 'PLAYING' &&
              (!isPortraitPhone || expandedPanel === null) && (
                <AutoHidingZoomStack
                  visible={zoomStackVisible}
                  accentColor={activeAccentColor}
                  bottomOffsetPx={12}
                  onZoomIn={() => adjustZoom(0.2)}
                  onZoomOut={() => adjustZoom(-0.2)}
                  onRecenter={recenterOnShip}
                  onFitMap={handleFitMap}
                  onActivity={handleMapActivity}
                />
              )}

            {/* Collapsed Right Panel Re-Open Pill (Landscape / Tablet / Desktop when panel closed) */}
            {gameState.status === 'PLAYING' &&
              !isPortraitPhone &&
              !showSidePanel && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setExpandedPanel('tab_sheet');
                    updateCurrentBucketPref({sidePanelOpen: true});
                  }}
                  aria-label="Expand Context Panel"
                  style={{borderColor: `${activeAccentColor}77`}}
                  className="absolute top-2 right-2 z-20 min-h-[44px] px-2.5 rounded-lg bg-[#0b131d]/92 border text-xs font-bold text-slate-100 hover:bg-[#101c2a] flex items-center gap-1">
                  <span style={{color: activeAccentColor}}>◂</span>
                  <span>Panel</span>
                </button>
              )}

            {/* PORTRAIT PHONE SWIPEABLE BOTTOM SHEET (HALF-OPEN PEEK ~48% + FULL ~82% + SWIPE CLOSE) */}
            {gameState.status === 'PLAYING' && isPortraitPhone && (
              <SwipeableBottomSheet
                open={expandedPanel !== null}
                snap={sheetSnap}
                title={getExpandedTitle()}
                accentColor={activeAccentColor}
                onChangeSnap={(nextSnap) => {
                  setSheetSnap(nextSnap);
                  updateCurrentBucketPref({sheetSnap: nextSnap});
                }}
                onClose={closeExpandedPanel}>
                {renderExpandedBody()}
              </SwipeableBottomSheet>
            )}
          </div>

          {/* PORTRAIT PHONE DOCKED SELECTED-SYSTEM JUMP CARD (BELOW MAP, ABOVE BOTTOM NAV — ZERO OVERLAP) */}
          {showPortraitSelectedCard && (
            <div className="shrink-0 z-20">
              <SelectedSystemJumpCard
                exp={expedition}
                isWarping={isWarpingUi}
                accentColor={activeAccentColor}
                compact
                onLaunchProbe={handleLaunchProbe}
                onLaunchSensorMissile={handleLaunchSensorMissile}
                onLaunchScoutDrone={handleLaunchScoutDrone}
                onEngageJump={handleEngageJump}
                onOpenNodeDetails={handleOpenNodeDetailSheet}
                onOpenStationServices={handleOpenStationServices}
                onSurveyPlanet={handleSurveyPlanet}
                onOpenRelicSite={handleOpenRelicSite}
                onReenterShipyard={handleReenterShipyard}
                onDismiss={() => {
                  const next = {
                    ...expRef.current,
                    selectedNodeId: null,
                    selectedEdgeId: null,
                  };
                  expRef.current = next;
                  setExpedition(next);
                }}
              />
            </div>
          )}
        </div>

        {/* COLLAPSIBLE RIGHT CONTEXT / TAB SIDE PANEL (LANDSCAPE PHONE, TABLET & DESKTOP) */}
        {gameState.status === 'PLAYING' && showSidePanel && (
          <aside
            className="shrink-0 flex flex-col bg-[#0b131d] border-l border-slate-800 min-h-0 z-20"
            style={{
              width: `${rightPanelW}px`,
              maxWidth: '40vw',
              borderLeftColor: `${activeAccentColor}44`,
              paddingRight: 'env(safe-area-inset-right, 0px)',
            }}>
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-[#0e1926]">
              <span
                className="font-black uppercase tracking-wider truncate"
                style={{color: activeAccentColor, fontSize: 'var(--text-sm)'}}>
                {getExpandedTitle()}
              </span>
              <button
                type="button"
                aria-label="Collapse side panel"
                onClick={closeExpandedPanel}
                className="min-w-[38px] min-h-[38px] rounded border border-slate-700 bg-[#070c12] text-slate-300 hover:text-white flex items-center justify-center shrink-0">
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto touch-auto p-2.5 sm:p-3">
              {renderExpandedBody()}
            </div>
          </aside>
        )}
      </div>

      {/* PORTRAIT PHONE FIXED 5-TAB BOTTOM NAVIGATION BAR (CLEANLY BELOW MAP, ZERO OVERLAP) */}
      {gameState.status === 'PLAYING' && isPortraitPhone && (
        <PrimaryNavBar
          layoutMode={layoutMode}
          activeTab={activeNavTab}
          dockedAtStation={dockedAtStation}
          attention={tabAttention}
          accentColor={activeAccentColor}
          onSelectTab={handleSelectNavTab}
        />
      )}

      {/* CONTEXTUAL GAMEPLAY MODALS */}
      {gameState.status === 'PLAYING' && !isAnyOverlayOpen && (
        <>
          <EventModal
            exp={expedition}
            assistOn={assistOn}
            showTouchControls={showTouchControls}
            onSelectChoice={handleSelectEventChoice}
            onCloseEvent={handleCloseEvent}
            onOpenStationMarket={handleOpenStationServices}
          />
          <EncounterModal
            exp={expedition}
            assistOn={assistOn}
            showTouchControls={showTouchControls}
            reducedMotion={meta.reduceAnimations}
            reduceEffects={reduceEffects}
            layoutMode={layoutMode}
            defaultWeaponTargeting={meta.defaultWeaponTargeting ?? 'focus'}
            showHitChance={meta.showHitChance ?? true}
            targetingTutorialSeen={Boolean(meta.targetingTutorialSeen)}
            showDroneLaunchTip={droneLaunchTipVisible}
            onDismissTargetingTutorial={() => {
              gameAudio.playConfirmSelect();
              persistMeta({...metaRef.current, targetingTutorialSeen: true});
            }}
            onDismissDroneLaunchTip={handleDismissDroneLaunchTip}
            onAction={handleEncounterAction}
            onClose={handleCloseEncounter}
          />
          <ShipyardChainModal
            exp={expedition}
            assistOn={assistOn}
            onAction={handleShipyardStepAction}
            onClose={handleCloseShipyardChain}
          />
          <ShipyardRefitModal
            exp={expedition}
            blueprints={meta.blueprints}
            onRefit={handleRefitSubsystem}
            onClose={() =>
              commitExpedition(
                {...expRef.current, shipyardRefitOpen: false},
                undefined,
                false,
              )
            }
          />
          <HorizonGateDecisionModal
            exp={expedition}
            onEndVoyage={() => concludeRunWithRecap(expRef.current, 'victory')}
            onContinueExtended={() => {
              const next = beginHorizonContinuation(expRef.current, 'extended');
              gameAudio.playLevelUpStinger();
              commitExpedition(next);
            }}
            onContinueEndless={() => {
              const next = beginHorizonContinuation(expRef.current, 'endless');
              gameAudio.playLevelUpStinger();
              commitExpedition(next);
            }}
          />
          <VeteranCrewPickerModal
            exp={expedition}
            onSelectVeteranBonus={handleVeteranSkillSelect}
          />
          <SectorBriefingModal
            exp={expedition}
            onAdvanceSector={handleAdvanceSector}
            onRetireVoyage={
              canRetireCurrentRun ? () => setConfirmRetireOpen(true) : undefined
            }
          />
          <RecruitOfferModal
            exp={expedition}
            onAccept={handleAcceptRecruit}
            onDecline={handleDeclineRecruit}
          />
          <StationServicesModal
            exp={expedition}
            assistOn={assistOn}
            reducedMotion={meta.reduceAnimations}
            lastPurchaseMsg={marketPurchaseMsg}
            onClose={handleCloseStationServices}
            onBuyMarketGood={handleBuyMarketGood}
            onNegotiatePrices={handleNegotiateStationPrices}
            onSettlePayroll={handleSettlePayroll}
            onResolveRaise={handleResolveRaise}
            onBackgroundCheck={handleBackgroundCheck}
            onHireRecruit={handleHireStationRecruit}
            onDismissCrew={handleDismissCrew}
            onTrainCrew={handleTrainCrew}
            onTreatMedical={handleTreatMedical}
            onShoreLeave={handleShoreLeave}
            onCureQuirk={handleCureQuirk}
            onBuyWeapon={handleBuyWeapon}
            onBuyAmmo={handleBuyAmmo}
            onUpgradeReactor={handleUpgradeReactor}
            onBuyReactorType={handleBuyReactorType}
            onBuyHardware={handleBuyHardware}
            onUpgradeHardpoint={handleUpgradeHardpoint}
            onInstallExtraHardpoint={handleInstallExtraHardpoint}
            onUpgradeWeapon={handleUpgradeWeapon}
            onInstallMod={handleInstallMod}
            onSellFromCargo={handleSellFromCargo}
            onSellDroneFromHold={handleSellDroneFromHold}
            onBuyDroneControlUnit={handleBuyDroneControlUnit}
            onBuyDroneLinkAugmentor={handleBuyDroneLinkAugmentor}
            onBuyBayExpansion={handleBuyBayExpansion}
            onBuySignalSpike={handleBuySignalSpike}
            onBuyCipherBuffer={handleBuyCipherBuffer}
            onUpgradeHackingModule={handleUpgradeHackingModule}
            onBuyOrRechargePreloader={handleBuyOrRechargePreloader}
            onSelectPreloadedUtility={handleSelectPreloadedUtility}
            onBuyAncientKey={handleBuyAncientKey}
            onSellRelicCargo={handleSellRelicCargo}
          />
          <RelicSiteConsoleModal
            exp={expedition}
            onSelectHacker={handleSelectHacker}
            onToggleHackingPower={handleToggleHackingPower}
            onSelectPreloadedUtility={handleSelectPreloadedUtility}
            onLaunchHack={handleLaunchRelicHack}
            onClose={handleCloseRelicSite}
          />
          {expedition.activeHack && (
            <HackingMinigame
              hack={expedition.activeHack}
              reducedMotion={meta.reduceAnimations}
              onDeployHackingDrone={handleDeployHackingDroneMidHack}
              onUpdateHack={handleUpdateActiveHack}
              onCompleteHack={handleCompleteRelicHack}
            />
          )}
          <RelicOutcomeModal
            exp={expedition}
            onClose={handleCloseRelicOutcome}
          />
        </>
      )}

      {/* =====================================================================
          TITLE SCREEN (CONTINUE PREVIEW, NEW VOYAGE, ARCHIVES, SAVES, SETTINGS)
         ===================================================================== */}
      {gameState.status === 'START' &&
        !autoStartPending &&
        assetsReady &&
        startScreenStep === 'title' && (
          <MenuOverlay tone="neutral" zIndex={40}>
            <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#0b131d] border-2 border-cyan-400/75 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl text-center">
              <div className="text-[10px] uppercase tracking-[0.26em] text-cyan-400 font-bold [@media(max-height:450px)]:hidden">
                DEEP-SPACE CARTOGRAPHY // ROGUELIKE
              </div>
              <h1 className="driftline-display text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-cyan-300 tracking-wider leading-tight">
                DRIFTLINE
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-snug line-clamp-2">
                Chart unstable wormholes, recover Old Navy modular blueprints,
                and survive beyond the Horizon Gate.
              </p>

              {/* Corrupted Autosave Backup Recovery Alert */}
              {autosaveInfo.corrupted && (
                <div className="w-full rounded-lg bg-red-950/70 border border-red-400 p-2.5 text-left text-[11px] flex flex-col gap-1.5">
                  <div className="text-red-200 font-black">
                    ⚠ Latest autosave could not be parsed!
                  </div>
                  {autosaveInfo.hasBackup ? (
                    <button
                      type="button"
                      onClick={() => {
                        const restored = restoreBackupAutosave();
                        refreshSavePreviews();
                        if (restored) {
                          loadExpeditionIntoPlay(restored.state);
                        }
                      }}
                      className="min-h-[40px] px-3 rounded bg-amber-400 text-slate-950 font-black text-xs">
                      RESTORE BACKUP AUTOSAVE
                    </button>
                  ) : (
                    <div className="text-slate-300">
                      No backup autosave available. Use Import Save or start a new voyage.
                    </div>
                  )}
                </div>
              )}

              {/* Fleet Preview Strip (hidden in short landscape) */}
              <div className="w-full grid grid-cols-5 gap-1.5 bg-[#070c12] border border-slate-800 rounded-lg p-2 [@media(max-height:450px)]:hidden">
                {(['vanguard', 'lancer', 'bulwark', 'wraith', 'specter'] as ShipId[]).map(
                  (id) => (
                    <div
                      key={id}
                      className="h-9 flex items-center justify-center p-0.5 opacity-90">
                      <ShipSpriteImg
                        shipId={id}
                        faceRight
                        className="w-full h-full"
                      />
                    </div>
                  ),
                )}
              </div>

              {/* Primary CTAs */}
              <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                {!meta.chapterZeroCompleted && !autosaveInfo.envelope && (
                  <button
                    type="button"
                    autoFocus
                    onClick={() => {
                      gameAudio.playConfirmSelect();
                      const saved = loadChapterZeroProgress();
                      setChapterZeroSaved(saved);
                      setChapterZeroIsReplay(false);
                      setChapterZeroInitialScene(undefined);
                      setIsChapterZeroOpen(true);
                    }}
                    className="w-full min-h-[48px] px-3 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm rounded-lg flex flex-col items-center justify-center transition-colors">
                    <span className="flex items-center gap-1.5">
                      <Sparkles size={15} />
                      <span>
                        {chapterZeroSaved
                          ? `RESUME CHAPTER 0 (SCENE ${chapterZeroSaved.sceneIndex + 1}/8)`
                          : 'CHAPTER 0: THE FIRST SURVEY'}
                      </span>
                    </span>
                    <span className="text-[10px] font-bold opacity-85 [@media(max-height:450px)]:hidden">
                      Interactive Story Tutorial · Captain Creation · Orrery Drydock
                    </span>
                  </button>
                )}

                {autosaveInfo.envelope && (
                  <button
                    type="button"
                    onClick={continueSavedExpedition}
                    className="w-full min-h-[48px] px-3 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2.5 transition-colors">
                    <div className="w-10 h-7 shrink-0 rounded bg-[#070c12]/90 border border-slate-900/50 p-0.5 flex items-center justify-center [@media(max-height:450px)]:hidden">
                      <ShipSpriteImg
                        shipId={autosaveInfo.envelope.preview.shipId}
                        modularDesign={autosaveInfo.envelope.state.modularDesign}
                        faceRight
                        className="w-full h-full"
                      />
                    </div>
                    <div className="flex flex-col items-center justify-center min-w-0">
                      <span className="flex items-center gap-1.5 truncate max-w-full">
                        <Activity size={15} className="shrink-0" />
                        <span className="truncate">
                          CONTINUE ({autosaveInfo.envelope.preview.shipName})
                        </span>
                      </span>
                      <span className="text-[10px] font-bold opacity-85 [@media(max-height:450px)]:hidden">
                        {autosaveInfo.envelope.preview.captainName
                          ? `Capt. ${autosaveInfo.envelope.preview.captainName} · `
                          : ''}
                        {autosaveInfo.envelope.preview.gameMode.toUpperCase()}
                        {autosaveInfo.envelope.preview.ironman ? ' · IRONMAN' : ''} · S
                        {autosaveInfo.envelope.preview.sector} · Crew{' '}
                        {autosaveInfo.envelope.preview.crewCount} · Hull{' '}
                        {autosaveInfo.envelope.preview.hull}/
                        {autosaveInfo.envelope.preview.maxHull}
                      </span>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  autoFocus={Boolean(meta.chapterZeroCompleted && !autosaveInfo.envelope)}
                  data-testid="start-button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    if (autosaveInfo.envelope) {
                      setConfirmOverwriteNewGame(true);
                    } else if (!meta.chapterZeroCompleted) {
                      setConfirmSkipFirstTutorial(true);
                    } else {
                      setStartScreenStep('ship_select');
                    }
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-sm sm:text-base rounded-lg flex items-center justify-center gap-2 transition-colors">
                  <Play size={18} />
                  {!meta.chapterZeroCompleted && !autosaveInfo.envelope
                    ? 'SKIP TUTORIAL / NEW VOYAGE'
                    : 'NEW VOYAGE'}
                </button>
              </div>

              {/* Compact 2-Column (3-col in short landscape) Secondary Menu Grid */}
              <div className="w-full grid grid-cols-2 [@media(max-height:450px)]:grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    setChapterZeroSaved(loadChapterZeroProgress());
                    setIsChapterZeroScenePickerOpen(true);
                  }}
                  className="min-h-[44px] px-2 py-1.5 bg-[#101c2a] hover:bg-amber-950/60 border border-amber-400/65 text-amber-200 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1">
                  <span>▸</span>
                  <span>
                    {meta.chapterZeroCompleted ? 'REPLAY CH.0' : 'CH.0 SCENES'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsFieldManualOpen(true);
                  }}
                  className="min-h-[44px] px-2 py-1.5 bg-[#101c2a] hover:bg-cyan-950 border border-cyan-400/65 text-cyan-200 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1">
                  <HelpCircle size={13} />
                  <span>
                    MANUAL ({(meta.unlockedManualIds ?? []).length}/
                    {FIELD_MANUAL_ENTRIES.length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    setIsPracticeHackOpen(true);
                  }}
                  className="min-h-[44px] px-2 py-1.5 bg-[#101c2a] hover:bg-emerald-950/70 border border-emerald-400/65 text-emerald-200 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1">
                  <span>◆</span>
                  <span>PRACTICE HACK</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsShipyardArchiveOpen(true);
                  }}
                  className="min-h-[44px] px-2 py-1.5 bg-[#101c2a] hover:bg-sky-950 border border-sky-400/50 text-sky-200 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1">
                  <span>⬢</span>
                  <span>SHIPYARD ({ownedBpCount}/20)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsCaptainsArchiveOpen(true);
                  }}
                  className="min-h-[44px] px-2 py-1.5 bg-[#101c2a] hover:bg-amber-950/60 border border-amber-400/50 text-amber-200 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1">
                  <Trophy size={13} />
                  <span>ARCHIVE ({meta.runHistory.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsSettingsOpen(true);
                  }}
                  className="min-h-[44px] px-2 py-1.5 bg-[#101c2a] hover:bg-slate-800 border border-slate-600 text-slate-200 font-bold text-[11px] rounded-lg flex items-center justify-center gap-1">
                  <Settings size={13} />
                  <span>SETTINGS</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 text-[11px] [@media(max-height:450px)]:hidden">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    refreshSavePreviews();
                    setIsSaveLoadOpen(true);
                  }}
                  className="text-cyan-300 hover:text-cyan-200 font-bold underline">
                  Saves / Import
                </button>
                <span className="text-slate-600">·</span>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsLoreCodexOpen(true);
                  }}
                  className="text-violet-300 hover:text-violet-200 font-bold underline">
                  Lore ({(meta.loreCodex ?? []).length}/{LORE_CODEX_ENTRIES.length})
                </button>
                <span className="text-slate-600">·</span>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsAssetGalleryOpen(true);
                  }}
                  className="text-teal-300 hover:text-teal-200 font-bold underline">
                  Art Gallery
                </button>
                <span className="text-slate-600">·</span>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHowToPlayOpen(true);
                  }}
                  className="text-amber-300 hover:text-amber-200 underline">
                  Quick Guide{meta.endlessUnlocked ? ' · ★' : ''}
                </button>
              </div>

              {/* Version Counter Footer Strip */}
              <div
                data-testid="version-counter"
                className="w-full pt-2 [@media(max-height:450px)]:pt-1 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] uppercase tracking-[0.1em] text-slate-400"
                style={{
                  paddingBottom: 'env(safe-area-inset-bottom, 0px)',
                  paddingRight: 'env(safe-area-inset-right, 0px)',
                }}>
                <span className="flex items-center gap-1.5 text-cyan-400/75 font-semibold whitespace-nowrap">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-cyan-400/70 shrink-0"
                    aria-hidden="true"
                  />
                  <span>SYS // OK</span>
                </span>
                <span className="font-bold text-cyan-300/80 tabular-nums whitespace-nowrap">
                  {GAME_VERSION_LABEL}
                </span>
              </div>
            </div>
          </MenuOverlay>
        )}

      {/* SHIP SELECTION SCREEN (5 STANDARD + UNLOCKABLE TESSERA) */}
      {gameState.status === 'START' &&
        !autoStartPending &&
        assetsReady &&
        startScreenStep === 'ship_select' && (
          <ShipSelectionScreen
            selectedShipId={selectedShipId}
            seedInput={seedInput}
            captainNameInput={captainNameInput}
            shipNameInput={shipNameInput}
            shipNameEdited={shipNameEdited}
            meta={meta}
            tesseraUnlocked={tesseraUnlocked}
            activeTesseraDesign={activeTesseraDesign}
            savedTesseraDesigns={savedDesignsForUi}
            ironman={ironmanEnabled}
            voyageDifficulty={voyageDifficulty}
            onChangeVoyageDifficulty={(d) => {
              gameAudio.playCrispClick();
              setVoyageDifficulty(d);
            }}
            endlessUnlocked={meta.endlessUnlocked}
            startInEndless={startInEndless}
            captainProfile={meta.captainProfile}
            fromChapterZeroHandoff={chapterZeroHandoffActive}
            collapseHullStrain={collapseHullStrain}
            onToggleCollapseHullStrain={() => {
              gameAudio.playCrispClick();
              setCollapseHullStrain((v) => !v);
            }}
            onChangeCaptainName={setCaptainNameInput}
            onRandomizeCaptainName={() => {
              gameAudio.playCrispClick();
              setCaptainNameInput((prev) => pickRandomCaptainName(prev));
            }}
            onChangeShipName={(name) => {
              setShipNameInput(name);
              setShipNameEdited(true);
            }}
            onRandomizeShipName={() => {
              gameAudio.playCrispClick();
              setShipNameInput((prev) => pickRandomShipName(prev));
              setShipNameEdited(true);
            }}
            onResetShipName={() => {
              gameAudio.playCrispClick();
              const defName = getShipBlueprint(
                selectedShipId,
                activeTesseraDesign,
              ).shipName;
              setShipNameInput(defName);
              setShipNameEdited(false);
            }}
            onSelectShip={(id) => {
              gameAudio.playCrispClick();
              setSelectedShipId(id);
              if (!shipNameEditedRef.current) {
                setShipNameInput(
                  getShipBlueprint(id, activeTesseraDesignRef.current).shipName,
                );
              }
            }}
            onSelectTesseraDesign={(design) => {
              gameAudio.playCrispClick();
              setActiveTesseraDesign(design);
              if (!shipNameEditedRef.current && selectedShipIdRef.current === 'tessera') {
                setShipNameInput(
                  getShipBlueprint('tessera', design).shipName,
                );
              }
              persistMeta({...metaRef.current, activeDesignId: design.id});
            }}
            onOpenDesigner={() => {
              gameAudio.playConfirmSelect();
              setIsDesignerOpen(true);
            }}
            onToggleIronman={() => {
              gameAudio.playCrispClick();
              setIronmanEnabled((v) => !v);
            }}
            onToggleEndless={() => {
              gameAudio.playCrispClick();
              setStartInEndless((v) => !v);
            }}
            onChangeSeed={setSeedInput}
            onRandomizeSeed={() => {
              gameAudio.playCrispClick();
              setSeedInput(generateRandomSeed());
            }}
            onBack={() => {
              gameAudio.playCrispClick();
              setStartScreenStep('title');
            }}
            onLaunch={() =>
              startRun(
                1,
                0,
                seedInput,
                selectedShipId,
                activeTesseraDesign,
                startInEndless ? 'endless' : 'standard',
                ironmanEnabled,
                voyageDifficulty,
              )
            }
          />
        )}

      {/* =====================================================================
          GAME MENU / PAUSE OVERLAY (ONLY RESUME FULL-WIDTH; ALL OTHERS 2-COL)
         ===================================================================== */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={50}>
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#0b131d] border-2 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl"
            style={{borderColor: `${activeShip.accentColor}99`}}>
            <div className="text-center">
              <h2 className="driftline-display text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-cyan-300 leading-tight">
                GAME MENU
              </h2>
              <div className="text-[11px] text-amber-300 font-bold mt-0.5 [@media(max-height:450px)]:hidden">
                {activeVesselName}
                {expedition.captainName ? ` · Capt. ${expedition.captainName}` : ''} ·{' '}
                {expedition.gameMode.toUpperCase()}
                {expedition.voyageDifficulty && expedition.voyageDifficulty !== 'medium'
                  ? ` · ${expedition.voyageDifficulty.toUpperCase()}`
                  : ''}
                {expedition.ironman ? ' · IRONMAN' : ''} · S{expedition.sector}
              </div>
            </div>

            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              style={{backgroundColor: activeShip.accentColor}}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 text-slate-950 hover:brightness-110 font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm rounded-lg flex items-center justify-center gap-2 transition-all">
              <Play size={20} />
              RESUME
            </button>

            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  refreshSavePreviews();
                  setIsSaveLoadOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#101c2a] hover:bg-cyan-950/60 border border-cyan-400/60 text-cyan-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <Package size={15} />
                Save &amp; Load
              </button>

              {canRetireCurrentRun ? (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setConfirmRetireOpen(true);
                  }}
                  className="min-h-[48px] px-3 py-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-400/70 text-emerald-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  <Trophy size={15} />
                  Retire Voyage
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsGameMenuOpen(false);
                    startRun(
                      gameStateRef.current.level,
                      levelStartScoreRef.current,
                    );
                  }}
                  className="min-h-[48px] px-3 py-2 rounded-lg bg-[#101c2a] hover:bg-amber-950/60 border border-amber-500/50 text-amber-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  <RotateCw size={15} />
                  Try Level Again
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsSettingsOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#101c2a] hover:bg-slate-800 border border-slate-600 text-slate-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <Settings size={15} />
                Settings
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((prev) => !prev);
                }}
                className={`min-h-[48px] px-3 py-2 rounded-lg border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 ${
                  assistOn
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                    : 'bg-[#101c2a] border-slate-700 text-slate-200 hover:border-cyan-400'
                }`}>
                <Shield size={15} />
                Assist: {assistOn ? 'On' : 'Off'}
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsFieldManualOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#101c2a] hover:bg-cyan-950/60 border border-cyan-500/50 text-cyan-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <HelpCircle size={15} />
                Field Manual
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  writeAutosaveWithBackup(expRef.current);
                  refreshSavePreviews();
                  setIsGameMenuOpen(false);
                  setIsHowToPlayOpen(false);
                  setExpandedPanel(null);
                  setSheetSnap('closed');
                  setStartScreenStep('title');
                  setGameState((prev) => ({...prev, status: 'START'}));
                }}
                className="min-h-[48px] px-3 py-2 rounded-lg bg-[#101c2a] hover:bg-red-950/60 border border-red-500/50 text-red-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <Home size={15} />
                Quit to Menu
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* =====================================================================
          EXPANSION MODALS (ARCHIVE, DESIGNER, CAPTAIN'S LOG, SAVES, SETTINGS)
         ===================================================================== */}
      {isShipyardArchiveOpen && (
        <ShipyardArchiveModal
          blueprints={meta.blueprints}
          onClose={() => setIsShipyardArchiveOpen(false)}
          onOpenDesigner={
            tesseraUnlocked
              ? () => {
                  setIsShipyardArchiveOpen(false);
                  setIsDesignerOpen(true);
                }
              : undefined
          }
        />
      )}

      {isDesignerOpen && (
        <ShipDesignerModal
          blueprints={meta.blueprints}
          savedDesigns={meta.customDesigns}
          initialDesign={activeTesseraDesign}
          onSaveDesign={handleSaveCustomDesign}
          onLaunchDesign={
            gameState.status === 'START'
              ? (design) => {
                  setSelectedShipId('tessera');
                  setActiveTesseraDesign(design);
                  if (!shipNameEditedRef.current) {
                    const dName = getShipBlueprint('tessera', design).shipName;
                    setShipNameInput(dName);
                    shipNameInputRef.current = dName;
                  }
                  setIsDesignerOpen(false);
                  startRun(
                    1,
                    0,
                    seedInput,
                    'tessera',
                    design,
                    startInEndless ? 'endless' : 'standard',
                    ironmanEnabled,
                    voyageDifficulty,
                  );
                }
              : undefined
          }
          onClose={() => setIsDesignerOpen(false)}
        />
      )}

      {showTesseraUnlockModal && (
        <TesseraUnlockModal
          onClose={() => setShowTesseraUnlockModal(false)}
          onOpenArchive={() => {
            setShowTesseraUnlockModal(false);
            setIsShipyardArchiveOpen(true);
          }}
        />
      )}

      {unlockModalQueue.length > 0 && (
        <ShipUnlockModal
          shipId={unlockModalQueue[0]}
          onClose={() => setUnlockModalQueue((q) => q.slice(1))}
        />
      )}

      {isCaptainsArchiveOpen && (
        <CaptainsArchiveModal
          meta={meta}
          onClose={() => setIsCaptainsArchiveOpen(false)}
        />
      )}

      {isPracticeHackOpen && (
        <PracticeHackModal onClose={() => setIsPracticeHackOpen(false)} />
      )}

      {isLoreCodexOpen && (
        <LoreCodexModal
          ownedLoreIds={meta.loreCodex ?? []}
          onClose={() => setIsLoreCodexOpen(false)}
        />
      )}

      {isSaveLoadOpen && (
        <SaveLoadModal
          activeExpedition={
            gameState.status === 'PLAYING' ? expRef.current : null
          }
          autosavePreview={autosaveInfo.envelope?.preview ?? null}
          manualSlots={manualSlots}
          onSaveToSlot={(slot) => {
            writeManualSlot(slot, expRef.current);
            refreshSavePreviews();
            gameAudio.playConfirmSelect();
          }}
          onLoadAutosave={() => {
            const insp = inspectAutosave();
            if (insp.envelope) {
              loadExpeditionIntoPlay(insp.envelope.state);
            }
          }}
          onLoadSlot={(slot) => {
            const env = readManualSlot(slot);
            if (env) {
              loadExpeditionIntoPlay(env.state);
            }
          }}
          onDeleteSlot={(slot) => {
            deleteManualSlot(slot);
            refreshSavePreviews();
            gameAudio.playCrispClick();
          }}
          onImportRunSave={(env: SaveEnvelope) => {
            writeAutosaveWithBackup(env.state);
            refreshSavePreviews();
            loadExpeditionIntoPlay(env.state);
          }}
          onClose={() => setIsSaveLoadOpen(false)}
        />
      )}

      {isAssetGalleryOpen && (
        <AssetGalleryModal
          reducedMotion={meta.reduceAnimations}
          reduceEffects={reduceEffects}
          onClose={() => setIsAssetGalleryOpen(false)}
        />
      )}

      {isFieldManualOpen && (
        <FieldManualModal
          unlockedIds={meta.unlockedManualIds ?? []}
          allUnlockedByDefault={Boolean(meta.chapterZeroCompleted)}
          onUnlockAll={() => unlockManualEntries(ALL_FIELD_MANUAL_IDS, false)}
          onJumpToScene={
            gameState.status === 'START'
              ? (sceneIndex) => {
                  setIsFieldManualOpen(false);
                  setChapterZeroIsReplay(Boolean(meta.chapterZeroCompleted));
                  setChapterZeroInitialScene(sceneIndex);
                  setIsChapterZeroOpen(true);
                }
              : undefined
          }
          onClose={() => setIsFieldManualOpen(false)}
        />
      )}

      {/* REPLAY CHAPTER 0 / SCENE SELECTOR (SCENES 1–8) FROM MAIN MENU */}
      {isChapterZeroScenePickerOpen && (
        <MenuOverlay tone="neutral" zIndex={60}>
          <div className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0b131d] border-2 border-amber-400/80 rounded-xl p-4 [@media(max-height:450px)]:p-3 flex flex-col gap-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <div className="text-[10px] font-black uppercase text-amber-300">
                  CHAPTER 0 // THE FIRST SURVEY
                </div>
                <h2 className="driftline-display text-lg font-black text-cyan-300">
                  SELECT TUTORIAL SCENE (1–8)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsChapterZeroScenePickerOpen(false)}
                className="min-h-[40px] px-3 rounded-lg bg-cyan-400 text-slate-950 font-black text-xs">
                CLOSE
              </button>
            </div>

            {chapterZeroSaved && (
              <button
                type="button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  setIsChapterZeroScenePickerOpen(false);
                  setChapterZeroIsReplay(chapterZeroSaved.isReplay);
                  setChapterZeroInitialScene(undefined);
                  setIsChapterZeroOpen(true);
                }}
                className="w-full min-h-[46px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs">
                RESUME SAVED PROGRESS (SCENE {chapterZeroSaved.sceneIndex + 1}:{' '}
                {CHAPTER_ZERO_SCENES[chapterZeroSaved.sceneIndex]?.title.toUpperCase()})
              </button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {CHAPTER_ZERO_SCENES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    gameAudio.playConfirmSelect();
                    setIsChapterZeroScenePickerOpen(false);
                    setChapterZeroIsReplay(Boolean(meta.chapterZeroCompleted));
                    setChapterZeroInitialScene(sc.index);
                    setIsChapterZeroOpen(true);
                  }}
                  style={{borderColor: `${sc.accentColor}66`}}
                  className="min-h-[48px] px-2.5 py-2 rounded-lg border bg-[#070c12] hover:bg-[#102030] text-left flex flex-col gap-0.5">
                  <div
                    className="text-xs font-black truncate"
                    style={{color: sc.accentColor}}>
                    Scene {sc.sceneNumber}: {sc.title}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {sc.subtitle}
                  </div>
                </button>
              ))}
            </div>

            <div className="text-[10px] text-slate-400 text-center">
              Replays run in a safe sandbox — they never overwrite main-game saves,
              records, or Captain&apos;s Archive.
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* CHAPTER 0: "THE FIRST SURVEY" PLAYABLE 8-SCENE STORY TUTORIAL */}
      {isChapterZeroOpen && (
        <ChapterZeroCampaign
          initialProgress={chapterZeroInitialScene === undefined ? chapterZeroSaved : null}
          initialSceneIndex={chapterZeroInitialScene}
          isReplay={chapterZeroIsReplay}
          savedCaptainProfile={meta.captainProfile}
          unlockedManualIds={meta.unlockedManualIds ?? []}
          reducedMotion={meta.reduceAnimations}
          musicMuted={musicMuted}
          onUnlockManualEntries={(ids) => unlockManualEntries(ids, false)}
          onOpenFieldManual={() => setIsFieldManualOpen(true)}
          onCompleteHandoff={({captainProfile, isReplay: wasReplay, awardTesseraFragment}) => {
            setIsChapterZeroOpen(false);
            setChapterZeroSaved(null);
            if (wasReplay) {
              // Sandboxed replay returns cleanly to Main Menu without altering main saves/records
              persistMeta({
                ...metaRef.current,
                captainProfile,
              });
              return;
            }
            // First completion: save captainProfile, unlock all Manual entries, award first Tessera fragment & transition to Ship Selection!
            let nextBlueprints = metaRef.current.blueprints;
            if (awardTesseraFragment && countOwnedBlueprints(nextBlueprints) === 0) {
              const fragRes = awardBlueprintOrFragment(
                nextBlueprints,
                'fragment',
                () => 0.25,
              );
              nextBlueprints = fragRes.next;
            }
            persistMeta({
              ...metaRef.current,
              chapterZeroCompleted: true,
              captainProfile,
              blueprints: nextBlueprints,
              unlockedManualIds: Array.from(
                new Set([
                  ...(metaRef.current.unlockedManualIds ?? []),
                  ...ALL_FIELD_MANUAL_IDS,
                ]),
              ),
            });
            const carriedCapName = sanitizeCaptainName(
              captainProfile.name,
              DEFAULT_CAPTAIN_NAME,
            );
            const carriedShipName = sanitizeShipName(
              captainProfile.shipName,
              DEFAULT_CHAPTER_ZERO_SHIP_NAME,
            );
            setCaptainNameInput(carriedCapName);
            setShipNameInput(carriedShipName);
            setShipNameEdited(
              carriedShipName !== DEFAULT_CHAPTER_ZERO_SHIP_NAME,
            );
            setChapterZeroHandoffActive(true);
            setStartScreenStep('ship_select');
          }}
          onSkipTutorial={(cap: CaptainProfile | null) => {
            setIsChapterZeroOpen(false);
            setChapterZeroSaved(null);
            const finalCap = cap ?? metaRef.current.captainProfile;
            if (finalCap) {
              setCaptainNameInput(
                sanitizeCaptainName(finalCap.name, DEFAULT_CAPTAIN_NAME),
              );
              if (
                finalCap.shipName?.trim() &&
                finalCap.shipName.trim() !== DEFAULT_CHAPTER_ZERO_SHIP_NAME
              ) {
                setShipNameInput(
                  sanitizeShipName(
                    finalCap.shipName,
                    DEFAULT_CHAPTER_ZERO_SHIP_NAME,
                  ),
                );
                setShipNameEdited(true);
              }
            }
            persistMeta({
              ...metaRef.current,
              chapterZeroCompleted: true,
              captainProfile: finalCap,
              unlockedManualIds: Array.from(
                new Set([
                  ...(metaRef.current.unlockedManualIds ?? []),
                  ...ALL_FIELD_MANUAL_IDS,
                ]),
              ),
            });
            setStartScreenStep('ship_select');
          }}
          onExitToMenu={() => {
            setChapterZeroSaved(loadChapterZeroProgress());
            setIsChapterZeroOpen(false);
          }}
        />
      )}

      {confirmSkipFirstTutorial && (
        <ConfirmActionModal
          title="SKIP CHAPTER 0: THE FIRST SURVEY?"
          body="Jumping straight to Ship Selection skips the 8-scene Orrery story tutorial, launches with standard crew, and immediately unlocks all 17 Orrery Field Manual entries. You can replay any Chapter 0 scene anytime from the Main Menu."
          confirmLabel="SKIP TO SHIP SELECTION"
          confirmTone="amber"
          onConfirm={() => {
            clearChapterZeroProgress();
            setChapterZeroSaved(null);
            setConfirmSkipFirstTutorial(false);
            persistMeta({
              ...metaRef.current,
              chapterZeroCompleted: true,
              unlockedManualIds: Array.from(
                new Set([
                  ...(metaRef.current.unlockedManualIds ?? []),
                  ...ALL_FIELD_MANUAL_IDS,
                ]),
              ),
            });
            setStartScreenStep('ship_select');
          }}
          onCancel={() => setConfirmSkipFirstTutorial(false)}
        />
      )}

      {isSettingsOpen && (
        <SettingsModal
          sfxMuted={sfxMuted}
          musicMuted={musicMuted}
          assistOn={assistOn}
          scanlinesOn={scanlinesOn}
          reduceAnimations={meta.reduceAnimations}
          reduceEffects={reduceEffects}
          interfaceScale={interfaceScale}
          meta={meta}
          activeExpedition={gameState.status === 'PLAYING' ? expedition : null}
          onToggleSfx={() => {
            const nextMuted = gameAudio.toggleMute();
            setSfxMuted(nextMuted);
            if (!nextMuted) gameAudio.playCrispClick();
          }}
          onToggleMusic={() => {
            gameAudio.playCrispClick();
            setMusicMuted((v) => !v);
          }}
          onToggleAssist={() => {
            gameAudio.playCrispClick();
            setAssistOn((v) => !v);
          }}
          onToggleScanlines={() => {
            gameAudio.playCrispClick();
            setScanlinesOn((v) => !v);
          }}
          onToggleReduceAnimations={handleToggleReduceAnimations}
          onToggleReduceEffects={handleToggleReduceEffects}
          onChangeInterfaceScale={handleChangeInterfaceScale}
          onToggleDefaultTargeting={() => {
            gameAudio.playCrispClick();
            persistMeta({
              ...metaRef.current,
              defaultWeaponTargeting:
                (metaRef.current.defaultWeaponTargeting ?? 'focus') === 'focus'
                  ? 'auto'
                  : 'focus',
            });
          }}
          onToggleShowHitChance={() => {
            gameAudio.playCrispClick();
            persistMeta({
              ...metaRef.current,
              showHitChance: !(metaRef.current.showHitChance ?? true),
            });
          }}
          onOpenAssetGallery={() => {
            gameAudio.playCrispClick();
            setIsSettingsOpen(false);
            setIsAssetGalleryOpen(true);
          }}
          onDebugUnlockAllBlueprints={handleDebugUnlockAllBlueprints}
          onDebugResetBlueprints={handleDebugResetBlueprints}
          onDebugUnlockAllShips={handleDebugUnlockAllShips}
          onImportMeta={(importedMeta) => {
            persistMeta(importedMeta);
            if (importedMeta.customDesigns.length > 0) {
              setActiveTesseraDesign(importedMeta.customDesigns[0]);
            }
            gameAudio.playPowerupChime();
          }}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}

      {confirmOverwriteNewGame && (
        <ConfirmActionModal
          title="ACTIVE AUTOSAVE DETECTED"
          body={`You have an active autosave (${autosaveInfo.envelope?.preview.shipName}, Sector ${autosaveInfo.envelope?.preview.sector}). Launching a new voyage will rotate it to backup and overwrite the active autosave. Continue to Ship Selection?`}
          confirmLabel="PROCEED TO NEW VOYAGE"
          confirmTone="amber"
          onConfirm={() => {
            setConfirmOverwriteNewGame(false);
            setStartScreenStep('ship_select');
          }}
          onCancel={() => setConfirmOverwriteNewGame(false)}
        />
      )}

      {confirmRetireOpen && (
        <ConfirmActionModal
          title="RETIRE VOYAGE SAFELY?"
          body={`Retiring now in Sector ${expedition.sector} ends your ${expedition.gameMode.toUpperCase()} expedition safely with full score credit and records your complete Logbook Recap in Captain's Archive.`}
          confirmLabel="RETIRE & VIEW RECAP"
          confirmTone="emerald"
          onConfirm={() => {
            setConfirmRetireOpen(false);
            setIsGameMenuOpen(false);
            concludeRunWithRecap(expRef.current, 'retired');
          }}
          onCancel={() => setConfirmRetireOpen(false)}
        />
      )}

      {/* =====================================================================
          HOW TO PLAY MODAL
         ===================================================================== */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={60}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#0b131d] border-2 border-amber-400/70 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h2 className="driftline-display text-lg sm:text-xl font-black text-amber-300">
                HOW TO PLAY
              </h2>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(false);
                }}
                className="min-h-[40px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs">
                CLOSE
              </button>
            </div>

            <div className="flex flex-col gap-2 text-xs text-slate-200 leading-relaxed">
              <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5">
                <div className="text-cyan-300 font-bold mb-1">
                  1. OLD NAVY SHIPYARDS &amp; TESSERA CRUISER
                </div>
                Seek hidden hexagonal Old Navy Shipyards (⬢) to recover 20
                modular blueprints across Aegis, Tempest, Oracle, and Havoc
                lineages. Owning 1 blueprint in all 5 categories unlocks the
                TESSERA-class Modular Cruiser &amp; Power-Budget Designer!
              </div>
              <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5">
                <div className="text-amber-300 font-bold mb-1">
                  2. HORIZON GATE, EXTENDED &amp; ENDLESS
                </div>
                Clearing Sector 3 unlocks the Horizon Gate Decision: return home
                victorious, continue into Extended Voyage (+3 Sectors with
                resupply &amp; Veteran +1 Skill), or push indefinitely in
                Endless Mode with Milestone Sectors every 5th sector!
              </div>
              <div className="bg-[#070c12] border border-slate-800 rounded-lg p-2.5">
                <div className="text-emerald-300 font-bold mb-1">
                  3. SAVES, IRONMAN &amp; LOGBOOK ARCHIVE
                </div>
                Runs autosave with automatic backup rotation and 3 manual slots
                (disabled in Ironman Mode for +25% Score). Every completed run
                saves a 5-tab Logbook Recap to Captain&apos;s Archive.
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-300 bg-[#070c12] border border-slate-800 rounded-lg p-2">
                {(
                  Object.keys(SYSTEM_TYPE_META) as Array<
                    keyof typeof SYSTEM_TYPE_META
                  >
                ).map((k) => (
                  <div key={k}>
                    <span
                      style={{color: SYSTEM_TYPE_META[k].color}}
                      className="mr-1 font-bold">
                      {SYSTEM_TYPE_META[k].symbol}
                    </span>
                    {SYSTEM_TYPE_META[k].label}
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsHowToPlayOpen(false);
              }}
              className="w-full min-h-[48px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm rounded-lg">
              BACK
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* =====================================================================
          END-OF-RUN 5-TAB LOGBOOK RUN RECAP (GAME OVER / VICTORY / RETIRED)
         ===================================================================== */}
      {(gameState.status === 'GAME_OVER' || gameState.status === 'VICTORY') &&
        latestRecap && (
          <RunRecapModal
            recap={latestRecap}
            meta={meta}
            onTryAgain={gameState.status === 'VICTORY' ? resetGame : initGame}
            onReplaySeed={replaySameSeed}
            onSelectShip={() => {
              gameAudio.playCrispClick();
              setStartScreenStep('ship_select');
              setGameState((prev) => ({...prev, status: 'START'}));
            }}
          />
        )}
    </div>
  );
}
