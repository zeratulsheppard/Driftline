// ============================================================================
// CENTRALIZED RESPONSIVE LAYOUT CONFIG, TYPOGRAPHY SCALE & PANEL PERSISTENCE
// ============================================================================

export type LayoutMode =
  | 'portrait-phone'
  | 'landscape-phone'
  | 'tablet'
  | 'desktop';

export type LayoutBucket = 'portrait' | 'landscape' | 'desktop';

export type InterfaceScale = 'compact' | 'standard' | 'large';

export type HudStatKey =
  | 'hull'
  | 'fuel'
  | 'supplies'
  | 'scrap'
  | 'probes'
  | 'power'
  | 'sector';

export type PrimaryNavTab = 'map' | 'crew' | 'ship' | 'station' | 'cargo' | 'log';

export type ExpandedPanelKind =
  | null
  | 'tab_sheet'
  | 'resource_detail'
  | 'more_resources'
  | 'exit_signal'
  | 'ship_system'
  | 'node_detail';

export type SheetSnapState = 'closed' | 'half' | 'full';

export const HUD_PRIORITY_ORDER: HudStatKey[] = [
  'hull',
  'fuel',
  'supplies',
  'scrap',
  'probes',
  'power',
  'sector',
];

export const HUD_NARROW_VISIBLE_STATS: HudStatKey[] = [
  'hull',
  'fuel',
  'supplies',
  'scrap',
  'sector',
];

export const LAYOUT_CONFIG = {
  breakpoints: {
    narrowHudMaxWidth: 520,
    portraitPhoneMaxWidth: 767,
    landscapePhoneMaxHeight: 500,
    tabletMaxWidth: 1179,
  },
  mapTargets: {
    minPortraitHeightRatio: 0.55,
    minLandscapeWidthRatio: 0.6,
  },
  chrome: {
    topHudHeightPx: 46,
    subtitleHeightPx: 22,
    portraitBottomNavHeightPx: 58,
    landscapeLeftRailWidthPx: 62,
    tabletLeftSidebarWidthPx: 112,
    desktopLeftSidebarWidthPx: 140,
    landscapeRightPanelWidthPx: 278,
    tabletRightPanelWidthPx: 304,
    desktopRightPanelWidthPx: 348,
  },
  bottomSheet: {
    halfSnapHeightPct: 48,
    fullSnapHeightPct: 82,
    swipeCloseThresholdPx: 64,
    swipeExpandThresholdPx: 44,
  },
  mapControls: {
    zoomAutoHideMs: 3500,
    doubleTapWindowMs: 320,
    doubleTapMaxDistPx: 34,
    lowPriorityLabelZoomThreshold: 0.85,
    offscreenArrowPadX: 32,
    offscreenArrowPadY: 54,
  },
  storageKeys: {
    panelPrefs: 'driftline_layout_panel_prefs_v1',
    uiSettings: 'driftline_ui_settings_v1',
  },
} as const;

/**
 * Strictly 3 typography tokens (--text-sm, --text-md, --text-lg) + consistent
 * spacing scale for Compact, Standard, and Large interface presets.
 */
export const INTERFACE_SCALE_TOKENS: Record<
  InterfaceScale,
  {
    label: string;
    textSm: string;
    textMd: string;
    textLg: string;
    spaceXs: string;
    spaceSm: string;
    spaceMd: string;
    tapMinPx: number;
  }
> = {
  compact: {
    label: 'Compact',
    textSm: '10px',
    textMd: '11.5px',
    textLg: '14px',
    spaceXs: '4px',
    spaceSm: '6px',
    spaceMd: '10px',
    tapMinPx: 44,
  },
  standard: {
    label: 'Standard',
    textSm: '11px',
    textMd: '13px',
    textLg: '16px',
    spaceXs: '6px',
    spaceSm: '8px',
    spaceMd: '12px',
    tapMinPx: 44,
  },
  large: {
    label: 'Large',
    textSm: '12.5px',
    textMd: '15px',
    textLg: '18.5px',
    spaceXs: '8px',
    spaceSm: '10px',
    spaceMd: '14px',
    tapMinPx: 48,
  },
};

export function detectLayoutMode(width: number, height: number): LayoutMode {
  const safeW = Math.max(320, width);
  const safeH = Math.max(300, height);
  if (
    safeH <= LAYOUT_CONFIG.breakpoints.landscapePhoneMaxHeight &&
    safeW > safeH
  ) {
    return 'landscape-phone';
  }
  if (safeW <= LAYOUT_CONFIG.breakpoints.portraitPhoneMaxWidth) {
    return safeW > safeH && safeH <= 560 ? 'landscape-phone' : 'portrait-phone';
  }
  if (safeW <= LAYOUT_CONFIG.breakpoints.tabletMaxWidth) {
    return 'tablet';
  }
  return 'desktop';
}

export function getLayoutBucket(mode: LayoutMode): LayoutBucket {
  if (mode === 'portrait-phone') return 'portrait';
  if (mode === 'landscape-phone') return 'landscape';
  return 'desktop';
}

export function getRightPanelWidthPx(mode: LayoutMode): number {
  if (mode === 'landscape-phone') {
    return LAYOUT_CONFIG.chrome.landscapeRightPanelWidthPx;
  }
  if (mode === 'tablet') {
    return LAYOUT_CONFIG.chrome.tabletRightPanelWidthPx;
  }
  return LAYOUT_CONFIG.chrome.desktopRightPanelWidthPx;
}

export interface LayoutModePanelPref {
  sidePanelOpen: boolean;
  sheetSnap: SheetSnapState;
  lastTab: PrimaryNavTab;
}

export type PersistedPanelPrefs = Record<LayoutBucket, LayoutModePanelPref>;

export const DEFAULT_PANEL_PREFS: PersistedPanelPrefs = {
  portrait: {
    sidePanelOpen: false,
    sheetSnap: 'closed',
    lastTab: 'map',
  },
  landscape: {
    sidePanelOpen: false,
    sheetSnap: 'closed',
    lastTab: 'map',
  },
  desktop: {
    sidePanelOpen: true,
    sheetSnap: 'closed',
    lastTab: 'map',
  },
};

export function loadLayoutPanelPrefs(): PersistedPanelPrefs {
  try {
    const raw = localStorage.getItem(LAYOUT_CONFIG.storageKeys.panelPrefs);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_PANEL_PREFS));
    const parsed = JSON.parse(raw) as Partial<PersistedPanelPrefs>;
    return {
      portrait: {
        ...DEFAULT_PANEL_PREFS.portrait,
        ...(parsed.portrait ?? {}),
      },
      landscape: {
        ...DEFAULT_PANEL_PREFS.landscape,
        ...(parsed.landscape ?? {}),
      },
      desktop: {
        ...DEFAULT_PANEL_PREFS.desktop,
        ...(parsed.desktop ?? {}),
      },
    };
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_PANEL_PREFS));
  }
}

export function saveLayoutPanelPrefs(prefs: PersistedPanelPrefs): void {
  try {
    localStorage.setItem(
      LAYOUT_CONFIG.storageKeys.panelPrefs,
      JSON.stringify(prefs),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export interface PersistedUiSettings {
  interfaceScale: InterfaceScale;
  reduceEffects: boolean;
}

export const DEFAULT_UI_SETTINGS: PersistedUiSettings = {
  interfaceScale: 'standard',
  reduceEffects: false,
};

export function loadUiSettings(): PersistedUiSettings {
  try {
    const raw = localStorage.getItem(LAYOUT_CONFIG.storageKeys.uiSettings);
    if (!raw) return {...DEFAULT_UI_SETTINGS};
    const parsed = JSON.parse(raw) as Partial<PersistedUiSettings>;
    const scale: InterfaceScale =
      parsed.interfaceScale === 'compact' ||
      parsed.interfaceScale === 'standard' ||
      parsed.interfaceScale === 'large'
        ? parsed.interfaceScale
        : 'standard';
    return {
      interfaceScale: scale,
      reduceEffects: Boolean(parsed.reduceEffects),
    };
  } catch {
    return {...DEFAULT_UI_SETTINGS};
  }
}

export function saveUiSettings(settings: PersistedUiSettings): void {
  try {
    localStorage.setItem(
      LAYOUT_CONFIG.storageKeys.uiSettings,
      JSON.stringify(settings),
    );
  } catch {
    // Ignore storage errors
  }
}
