import {createRng} from '../../game/prng';

// ============================================================================
// PERSISTENT LORE CODEX FRAGMENTS (14 ENTRIES ACROSS 3 MYSTERY ARCS)
// ============================================================================

export type LoreCategory = 'old_navy' | 'precursor' | 'drift_edge';

export interface LoreCodexEntry {
  id: string;
  code: string;
  title: string;
  category: LoreCategory;
  categoryLabel: string;
  accentColor: string;
  sectorHint: string;
  excerpt: string;
  body: string;
}

export const LORE_CATEGORY_META: Record<
  LoreCategory,
  {label: string; color: string; tagline: string}
> = {
  old_navy: {
    label: 'Old Navy Archives',
    color: '#38bdf8',
    tagline: 'Declassified fleet dispatches and Project Tessera engineering logs.',
  },
  precursor: {
    label: 'Precursor Echoes',
    color: '#22d3ee',
    tagline: 'Translated harmonic glyphs left by the builders of the wormhole lattice.',
  },
  drift_edge: {
    label: 'Edge of the Map',
    color: '#f59e0b',
    tagline: 'Final transmissions from colonies and survey ships beyond the Horizon Gate.',
  },
};

export const LORE_CODEX_ENTRIES: LoreCodexEntry[] = [
  {
    id: 'lore_on_01',
    code: 'ON-01',
    title: 'Directive 09: The Shatter',
    category: 'old_navy',
    categoryLabel: 'Old Navy Archives',
    accentColor: '#38bdf8',
    sectorHint: 'Old Navy Wreckage',
    excerpt: 'Orders issued 14 hours before the Relay backbone collapsed.',
    body: 'ADMIRALTY FLASH // Priority Obsidian. Three major wormhole corridors snapped out of phase within six minutes. Every cruiser east of the Verge is cut off from core command. Do not attempt blind jumps without telemetry probes. Scatter surviving shipyards into deep drift orbits and seal modular blueprint vaults until beacons stabilize.',
  },
  {
    id: 'lore_on_02',
    code: 'ON-02',
    title: 'Project Tessera Charter',
    category: 'old_navy',
    categoryLabel: 'Old Navy Archives',
    accentColor: '#38bdf8',
    sectorHint: 'Old Navy Wreckage',
    excerpt: 'Why the Old Navy built four swappable cruiser lineages.',
    body: 'Standard frigates fail when supply lines die. Project Tessera was our answer: one unified spine capable of snapping together Aegis armor shells, Tempest phase drives, Oracle sensor arrays, and Havoc rail spines in any drydock. Split the twenty master schematics across hidden sectors so no single raider fleet could ever assemble a complete warship.',
  },
  {
    id: 'lore_on_03',
    code: 'ON-03',
    title: 'Last Watch of Frigate Halberd',
    category: 'old_navy',
    categoryLabel: 'Old Navy Archives',
    accentColor: '#38bdf8',
    sectorHint: 'Old Navy Wreckage',
    excerpt: 'Black-box voice log recovered from a sheared torpedo deck.',
    body: 'Chief Petty Officer Ren speaking. Reactor containment held through two wormhole collapses, then the Archon defense drones woke up inside our own drydock. They stopped recognizing Old Navy transponders—kept broadcasting a clean Precursor lockout string. If a survey hull cracks this pod, take our rail schematics and run.',
  },
  {
    id: 'lore_on_04',
    code: 'ON-04',
    title: 'Whisper Array Prototype Notes',
    category: 'old_navy',
    categoryLabel: 'Old Navy Archives',
    accentColor: '#38bdf8',
    sectorHint: 'Corrupted Research Vault',
    excerpt: 'Origins of the Specter-class electronic intrusion architecture.',
    body: 'Conventional decryption failed against Precursor vaults—their gates fight back like living firewalls. Our labs built the first Breach Daemon to navigate hex-lattice memory directly, stripping Bulkhead Gates and fooling Hunter-Traces before the vault could dump its charge into the host ship.',
  },
  {
    id: 'lore_on_05',
    code: 'ON-05',
    title: 'The Quiet Mutiny at Relay Seven',
    category: 'old_navy',
    categoryLabel: 'Old Navy Archives',
    accentColor: '#38bdf8',
    sectorHint: 'Old Navy Wreckage',
    excerpt: 'How Frontier Havens were born from abandoned naval garrisons.',
    body: 'When no relief convoy arrived for forty months, the garrison commander lowered the navy ensign and opened the drydock to privateers. Half the officers left in patched skiffs; the rest traded spare autocannon barrels for hydroponic seed. The Driftline remembers neither treason nor glory—only who kept the air recyclers running.',
  },
  {
    id: 'lore_pr_01',
    code: 'PR-01',
    title: 'Harmonic Lattice Primer',
    category: 'precursor',
    categoryLabel: 'Precursor Echoes',
    accentColor: '#22d3ee',
    sectorHint: 'Precursor Ruins',
    excerpt: 'Astrolab translation of hexagonal monument inscriptions.',
    body: 'The wormholes were never natural scars in space-time. Every filament carries a standing mathematical tone tuned by buried gravimetric anchors. When an anchor decays, the corridor frays into time dilation and hull shear—yet the Exit Signal still rings true, guiding vessels toward the next stable junction.',
  },
  {
    id: 'lore_pr_02',
    code: 'PR-02',
    title: 'Archon Custodians',
    category: 'precursor',
    categoryLabel: 'Precursor Echoes',
    accentColor: '#22d3ee',
    sectorHint: 'Precursor Ruins',
    excerpt: 'Telemetry autopsy of an intact Archon Sentinel core.',
    body: 'Archon drones are not warships; they are museum wardens running an endless quarantine loop. Their targeting logic ignores uninhabited rocks and flares hostile the instant a vessel breaches more than two sealed reliquaries. Whoever built them feared something escaping their vaults far more than thieves breaking in.',
  },
  {
    id: 'lore_pr_03',
    code: 'PR-03',
    title: 'Songs of the Phase-Loom',
    category: 'precursor',
    categoryLabel: 'Precursor Echoes',
    accentColor: '#22d3ee',
    sectorHint: 'Precursor Ruins',
    excerpt: 'Spectral transcript of a peaceful Phase-Loom contact.',
    body: 'Organic spatial constructs do not use radio or binary buses—their membranes resonate directly with gravimetric waves. Vaelor listeners report that Phase-Loom entities remember the Precursors as "the quiet weavers who folded the dark, then stepped behind the seam."',
  },
  {
    id: 'lore_pr_04',
    code: 'PR-04',
    title: 'Ghost Echo Phenomenon',
    category: 'precursor',
    categoryLabel: 'Precursor Echoes',
    accentColor: '#22d3ee',
    sectorHint: 'Corrupted Research Vault',
    excerpt: 'Why collapsed wormholes imitate Horizon Gate signatures.',
    body: 'When a major Precursor gate collapses, its residual gravity well continues ringing for centuries like a struck bell. Unfiltered receivers mistake the aftershock for an active sector exit. Only tuned astrolab filters or Oracle-grade sensor suites can distinguish a living gate from a dead echo.',
  },
  {
    id: 'lore_pr_05',
    code: 'PR-05',
    title: 'The Corrupted Sentinel Protocol',
    category: 'precursor',
    categoryLabel: 'Precursor Echoes',
    accentColor: '#22d3ee',
    sectorHint: 'Corrupted Research Vault',
    excerpt: 'Warning etched into Ancient Vault Core firmware.',
    body: 'Ancient research vaults were sealed with self-propagating security daemons. Left running in isolation for millennia, their Repair Relays and Corrupted Sentinels overwrote half the archive with defensive loops—turning priceless star charts into lethal digital labyrinths.',
  },
  {
    id: 'lore_de_01',
    code: 'DE-01',
    title: 'Colony Ship Marigold Manifest',
    category: 'drift_edge',
    categoryLabel: 'Edge of the Map',
    accentColor: '#f59e0b',
    sectorHint: 'Lost Colony Archive',
    excerpt: 'Civilian exodus log archived inside a sealed colony pod.',
    body: 'Three thousand colonists crossed Sector II chasing a survey rumor of temperate twin moons. Our drive coils burned out two jumps short of the gate. We cached our star charts, trade ledgers, and family dossiers inside beacon archives so whoever maps this drift after us will not fly blind.',
  },
  {
    id: 'lore_de_02',
    code: 'DE-02',
    title: 'Notes From the Pale Horizon',
    category: 'drift_edge',
    categoryLabel: 'Edge of the Map',
    accentColor: '#f59e0b',
    sectorHint: 'Lost Colony Archive',
    excerpt: 'Cartographer journal found past Sector III.',
    body: 'Everyone assumes the Horizon Gate is the end of the road. It is not—it is a turnstile. Beyond Sector III the starfield thins, interference doubles, and the Old Navy charts dissolve into handwritten margins. Yet every fifth sector, the filaments braid into a Convergence Spire radiating fresh fuel isotopes.',
  },
  {
    id: 'lore_de_03',
    code: 'DE-03',
    title: 'Orin-Synth Awakening Clause',
    category: 'drift_edge',
    categoryLabel: 'Edge of the Map',
    accentColor: '#f59e0b',
    sectorHint: 'Lost Colony Archive',
    excerpt: 'Firmware amendment found in an abandoned astrometrics vault.',
    body: 'Clause 44-B: Should a survey vessel lose contact with Home Fleet for more than ninety standard days, onboard Orin-Synth astrometrics units are emancipated as full crew with equal wage and voting rights. Many stayed on the bridge anyway—because somebody has to keep the star charts accurate.',
  },
  {
    id: 'lore_de_04',
    code: 'DE-04',
    title: 'Beyond the Unwritten Rim',
    category: 'drift_edge',
    categoryLabel: 'Edge of the Map',
    accentColor: '#f59e0b',
    sectorHint: 'Precursor Ruins / Ancient Vault',
    excerpt: 'Final encrypted ping bounced from an unknown sector depth.',
    body: 'SIGNAL SOURCE: UNKNOWN // DEPTH > SECTOR IX. "We found where the Precursor lattice originates. The wormholes are not highways between stars—they are roots drawing light inward from a quiet dark outside our charts. Keep mapping. Every logged beacon makes the Driftline harder to erase."',
  },
];

export const LORE_BY_ID: Record<string, LoreCodexEntry> = Object.fromEntries(
  LORE_CODEX_ENTRIES.map((e) => [e.id, e]),
);

export function getLoreEntry(id: string): LoreCodexEntry | undefined {
  return LORE_BY_ID[id];
}

export function pickUnownedLoreEntry(
  ownedIds: string[],
  preferredCategories: LoreCategory[],
  seedKey: string,
): LoreCodexEntry | null {
  const owned = new Set(ownedIds);
  const unowned = LORE_CODEX_ENTRIES.filter((e) => !owned.has(e.id));
  if (unowned.length === 0) return null;
  const rng = createRng(seedKey);
  const preferred = unowned.filter((e) =>
    preferredCategories.includes(e.category),
  );
  if (preferred.length > 0) return rng.pick(preferred);
  return rng.pick(unowned);
}
