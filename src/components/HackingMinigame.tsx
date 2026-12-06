import {Shield, Sparkles, X, Zap} from 'lucide-react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  activateHackingDroneInHack,
  activateHackUtility,
  ActiveHackState,
  CONTAINER_DIFFICULTY_SPECS,
  getEffectiveHackPower,
  getNeighborKeys,
  HACK_DEFENSES,
  HACK_UTILITIES,
  HackHexNode,
  isNodeBlockedByDefense,
  isNodeReachable,
  resolveHackNodeClick,
} from '../data/hacking';
import {playDroneFireSfx, playDroneLaunchSfx} from '../utils/audio';
import {gameAudio} from '../../utils/helper';
import {DroneArt} from './ShipAndDroneAssets';

const HEX_RADIUS = 38;
const SQRT3 = Math.sqrt(3);

function axialToPixel(q: number, r: number): {x: number; y: number} {
  return {
    x: HEX_RADIUS * SQRT3 * (q + r / 2),
    y: HEX_RADIUS * 1.5 * r,
  };
}

function hexPolygonPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i - 30) * Math.PI) / 180;
    pts.push(
      `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`,
    );
  }
  return pts.join(' ');
}

function describeNodeForInspector(
  node: HackHexNode,
  nodes: HackHexNode[],
): {title: string; subtitle: string; detail: string; accent: string} {
  if (!node.revealed) {
    const blocked = isNodeBlockedByDefense(nodes, node.id);
    const reachable = isNodeReachable(nodes, node.id);
    if (blocked) {
      return {
        title: 'LOCKED HEX NODE',
        subtitle: 'Blocked by adjacent Defensive Subsystem',
        detail:
          'An active red Defensive Subsystem adjacent to this hex locks movement. Destroy the defense first to unlock this path.',
        accent: '#ef4444',
      };
    }
    if (reachable) {
      return {
        title: 'UNREVEALED HEX NODE',
        subtitle: 'Tap to probe & reveal',
        detail:
          'Adjacent to your explored network. Tap to uncover distance clues, utilities, caches, defenses, or the Vault Core.',
        accent: '#22d3ee',
      };
    }
    return {
      title: 'DISTANT ENCRYPTED NODE',
      subtitle: 'Out of reach',
      detail: 'Reveal adjacent nodes first to reach this sector of the grid.',
      accent: '#64748b',
    };
  }

  if (node.kind === 'entry') {
    return {
      title: 'BREACH ENTRY POINT',
      subtitle: 'Daemon Injection Node',
      detail:
        'Your Breach Daemon entered the container lattice here. Expand outward following lower cyan distance numbers.',
      accent: '#22d3ee',
    };
  }
  if (node.kind === 'empty' || node.cleared) {
    const clue = node.distanceClue;
    return {
      title: 'CLEARED MEMORY NODE',
      subtitle:
        clue !== null && clue !== undefined
          ? `Distance ${clue} step${clue === 1 ? '' : 's'} to nearest hidden target`
          : 'No unrevealed targets nearby',
      detail:
        clue !== null && clue !== undefined
          ? `The cyan number (${clue}) indicates the shortest hex path to the closest unrevealed Vault Core, Defense, or Utility.`
          : 'All important targets in this cluster have been exposed.',
      accent: '#38bdf8',
    };
  }
  if (node.kind === 'defense' && node.defenseType) {
    const def = HACK_DEFENSES[node.defenseType];
    const extras: string[] = [];
    if (node.defenseType === 'dampener_node') {
      extras.push(`Active Penalty: -${node.dampenerPenalty ?? 6} Breach Power`);
    }
    if (node.defenseType === 'repair_relay') {
      extras.push(`Heals other defenses +${node.repairAmount ?? 7}/turn`);
    }
    if (node.defenseType === 'corrupted_sentinel') {
      extras.push(`Next corruption spread in ${node.corruptCooldown ?? 2}t`);
    }
    if ((node.dotTurns ?? 0) > 0) {
      extras.push(
        `Splinter DoT: -${node.dotDamage ?? 12}/turn (${node.dotTurns}t left)`,
      );
    }
    return {
      title: def.name.toUpperCase(),
      subtitle: `INT ${node.integrity}/${node.maxIntegrity} · Counter-ATK ${node.attack}`,
      detail: `${def.description}${extras.length > 0 ? ` [${extras.join(' · ')}]` : ''}`,
      accent: def.color,
    };
  }
  if (node.kind === 'utility' && node.utilityId) {
    const u = HACK_UTILITIES[node.utilityId];
    return {
      title: `UTILITY: ${u.name.toUpperCase()}`,
      subtitle: 'Tap to collect into Utility Tray',
      detail: u.summary,
      accent: '#fbbf24',
    };
  }
  if (node.kind === 'cache') {
    const desc =
      node.cacheKind === 'integrity'
        ? `Restores +${node.cacheAmount ?? 10} Breach Daemon Integrity immediately.`
        : node.cacheKind === 'scrap'
          ? `Siphons +${node.cacheAmount ?? 8} bonus Scrap alloy immediately upon breach.`
          : 'Decrypts +1 Sector Map Intel packet revealing nearby star chart links.';
    return {
      title: 'DATA CACHE',
      subtitle: 'Tap to claim immediate bonus',
      detail: desc,
      accent: '#2dd4bf',
    };
  }
  return {
    title: 'VAULT CORE (PRIMARY TARGET)',
    subtitle: `INT ${node.integrity}/${node.maxIntegrity} · Counter-ATK ${node.attack}`,
    detail:
      'Destroy the Vault Core before your Breach Integrity reaches 0 to crack the container open and claim its rewards!',
    accent: '#f8fafc',
  };
}

export interface HackingMinigameProps {
  hack: ActiveHackState;
  onUpdateHack: (next: ActiveHackState) => void;
  onCompleteHack: (finalHack: ActiveHackState) => void;
  onDeployHackingDrone?: () => void;
  reducedMotion?: boolean;
  onPracticeRestart?: () => void;
  onClosePractice?: () => void;
}

export function HackingMinigame({
  hack,
  onUpdateHack,
  onCompleteHack,
  onDeployHackingDrone,
  reducedMotion = false,
  onPracticeRestart,
  onClosePractice,
}: HackingMinigameProps) {
  const [inspectedNodeId, setInspectedNodeId] = useState<string | null>(null);
  const [confirmAbort, setConfirmAbort] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({x: 0, y: 0});
  const [glitchFlash, setGlitchFlash] = useState<'none' | 'hit' | 'hurt'>('none');
  const [popups, setPopups] = useState<
    Array<{id: string; x: number; y: number; text: string; color: string}>
  >([]);

  const dragPanRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({active: false, pointerId: null, lastX: 0, lastY: 0, moved: false});

  const diffSpec = CONTAINER_DIFFICULTY_SPECS[hack.difficulty];
  const {effectivePower, dampenerTotal} = getEffectiveHackPower(hack);
  const intPct = Math.max(
    0,
    Math.min(100, Math.round((hack.integrity / Math.max(1, hack.maxIntegrity)) * 100)),
  );

  // Compute tight bounding box for responsive SVG auto-fit
  const layout = useMemo(() => {
    const posMap = new Map<string, {x: number; y: number}>();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const n of hack.nodes) {
      const p = axialToPixel(n.q, n.r);
      posMap.set(n.id, p);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const pad = HEX_RADIUS * 1.65;
    const width = Math.max(240, maxX - minX + pad * 2);
    const height = Math.max(200, maxY - minY + pad * 2);
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;

    // Build revealed adjacency circuit edges
    const nodeById = new Map(hack.nodes.map((n) => [n.id, n]));
    const edges: Array<{id: string; x1: number; y1: number; x2: number; y2: number; active: boolean}> = [];
    const seen = new Set<string>();
    for (const n of hack.nodes) {
      const pa = posMap.get(n.id);
      if (!pa) continue;
      for (const nk of getNeighborKeys(n.q, n.r)) {
        const nb = nodeById.get(nk);
        if (!nb) continue;
        const pair = n.id < nb.id ? `${n.id}|${nb.id}` : `${nb.id}|${n.id}`;
        if (seen.has(pair)) continue;
        seen.add(pair);
        const pb = posMap.get(nb.id);
        if (!pb) continue;
        edges.push({
          id: pair,
          x1: pa.x,
          y1: pa.y,
          x2: pb.x,
          y2: pb.y,
          active: n.revealed && nb.revealed,
        });
      }
    }

    return {posMap, minX, maxX, minY, maxY, width, height, cx, cy, edges};
  }, [hack.nodes]);

  // Reset pan/zoom when starting a brand new hack grid
  useEffect(() => {
    setZoom(1);
    setPan({x: 0, y: 0});
    setConfirmAbort(false);
    setInspectedNodeId(null);
  }, [hack.id]);

  // Trigger floating damage popups & glitch flash when hack updates
  const triggerPopupsFromState = (nextState: ActiveHackState) => {
    if (nextState.lastPopups && nextState.lastPopups.length > 0) {
      const mapped = nextState.lastPopups
        .map((p, idx) => {
          const pos = layout.posMap.get(p.nodeId);
          if (!pos) return null;
          return {
            id: `${p.id}_${Date.now()}_${idx}`,
            x: pos.x,
            y: pos.y - 12 - idx * 14,
            text: p.text,
            color: p.color,
          };
        })
        .filter(
          (x): x is {id: string; x: number; y: number; text: string; color: string} =>
            Boolean(x),
        );
      if (mapped.length > 0) {
        setPopups((prev) => [...prev.slice(-8), ...mapped]);
        window.setTimeout(() => {
          const ids = new Set(mapped.map((m) => m.id));
          setPopups((prev) => prev.filter((item) => !ids.has(item.id)));
        }, 950);
      }
    }
    if (nextState.lastDamagedPlayer) {
      setGlitchFlash('hurt');
      window.setTimeout(() => setGlitchFlash('none'), 260);
    } else if (nextState.lastHitNodeId) {
      setGlitchFlash('hit');
      window.setTimeout(() => setGlitchFlash('none'), 180);
    }
  };

  const handleNodeTap = (node: HackHexNode) => {
    if (dragPanRef.current.moved) return;
    setInspectedNodeId(node.id);
    if (hack.status !== 'active') return;

    const res = resolveHackNodeClick(hack, node.id);
    if (res.sfx === 'blocked') {
      gameAudio.playErrorBuzz();
      return;
    }
    if (!res.changed) {
      gameAudio.playCrispClick();
      return;
    }

    if (res.sfx === 'victory') gameAudio.playLevelUpStinger();
    else if (res.sfx === 'defeat') gameAudio.playDefeatMotif();
    else if (res.sfx === 'kill') gameAudio.playChiptuneExplosion();
    else if (res.sfx === 'hit') {
      if (res.next.lastDamagedPlayer) gameAudio.playGeneralDamage();
      else gameAudio.playArcadeLaser();
    }    else if (res.sfx === 'utility') gameAudio.playPowerupChime();
    else if (res.sfx === 'cache') gameAudio.playCoinPickup();
    else gameAudio.playCrispClick();

    if (res.next.hackingDroneActive) {
      playDroneFireSfx('hacking_drone');
    }
    triggerPopupsFromState(res.next);
    onUpdateHack(res.next);
  };

  const handleLaunchHackingDroneMidHack = () => {
    if (hack.status !== 'active' || hack.hackingDroneActive || !hack.hackingDroneAvailable) {
      return;
    }
    const res = activateHackingDroneInHack(hack);
    if (!res.activated) return;
    playDroneLaunchSfx('hacking_drone');
    triggerPopupsFromState(res.next);
    onDeployHackingDrone?.();
    onUpdateHack(res.next);
  };

  const handleUseUtility = (idx: number) => {
    if (hack.status !== 'active') return;
    const res = activateHackUtility(hack, idx);
    if (!res.changed) return;
    gameAudio.playPowerupChime();
    triggerPopupsFromState(res.next);
    onUpdateHack(res.next);
  };

  const handleConfirmAbort = () => {
    setConfirmAbort(false);
    gameAudio.playDefeatMotif();
    const aborted: ActiveHackState = {
      ...hack,
      status: 'failed',
      log: ['INTRUSION ABORTED BY OPERATOR — Container seal engaged!', ...hack.log],
    };
    onUpdateHack(aborted);
    if (!hack.isPractice) {
      onCompleteHack(aborted);
    }
  };

  const inspectedNode =
    hack.nodes.find((n) => n.id === inspectedNodeId) ??
    hack.nodes.find((n) => n.kind === 'core' && n.revealed) ??
    hack.nodes.find((n) => n.kind === 'entry') ??
    null;
  const inspector = inspectedNode
    ? describeNodeForInspector(inspectedNode, hack.nodes)
    : null;

  const vw = layout.width / zoom;
  const vh = layout.height / zoom;
  const vx = layout.cx - vw / 2 - pan.x;
  const vy = layout.cy - vh / 2 - pan.y;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      className={`fixed inset-0 z-50 bg-[#050a10] text-slate-100 flex flex-col overflow-hidden font-mono select-none ${
        glitchFlash === 'hurt'
          ? 'ring-4 ring-inset ring-red-500/80'
          : glitchFlash === 'hit'
            ? 'ring-2 ring-inset ring-cyan-400/60'
            : ''
      }`}>
      <style>{`
        @keyframes hackFloatUp {
          0% { transform: translateY(0px); opacity: 1; }
          100% { transform: translateY(-28px); opacity: 0; }
        }
        @keyframes hackCorePulse {
          0%, 100% { opacity: 0.75; }
          50% { opacity: 1; }
        }
      `}</style>

      {/* =====================================================================
          TOP RETRO-TERMINAL HUD BAR (RESPONSIVE & COMPACT)
         ===================================================================== */}
      <div className="w-full shrink-0 bg-[#0b131d] border-b border-cyan-500/50 px-2.5 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 z-20">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          <span
            className="px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-black text-slate-950 shrink-0"
            style={{backgroundColor: diffSpec.badgeColor}}>
            {diffSpec.label}
          </span>
          <span className="text-xs sm:text-sm font-black text-cyan-200 truncate max-w-[160px] sm:max-w-[240px]">
            {hack.containerName}
          </span>
          {hack.isPractice && (
            <span className="px-1.5 py-0.5 rounded bg-violet-950 border border-violet-400 text-violet-200 text-[9px] font-black">
              PRACTICE
            </span>
          )}
          <span className="text-[10px] text-slate-400 max-[460px]:hidden">
            // {hack.hackerName} · T{hack.turn}
          </span>
        </div>

        {/* Breach Daemon Stats: Integrity Bar + Attack Power + Active Buffs */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          {/* Integrity Bar */}
          <div className="flex items-center gap-1.5 bg-[#070c12] border border-emerald-500/45 rounded px-2 py-1">
            <Shield size={12} className="text-emerald-400 shrink-0" />
            <div className="w-16 sm:w-24 h-2 bg-slate-900 rounded overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  intPct <= 30
                    ? 'bg-red-500'
                    : intPct <= 60
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                }`}
                style={{width: `${intPct}%`}}
              />
            </div>
            <span
              className={`text-[10px] sm:text-xs font-black whitespace-nowrap ${
                intPct <= 30 ? 'text-red-300' : 'text-emerald-200'
              }`}>
              {hack.integrity}/{hack.maxIntegrity}
            </span>
          </div>

          {/* Attack Power Pill */}
          <div
            title={
              dampenerTotal > 0
                ? `Base Power ${hack.basePower} reduced by -${dampenerTotal} from active Dampener Node(s)!`
                : `Breach Daemon Attack Power: ${effectivePower}`
            }
            className={`px-2 py-1 rounded border text-[10px] sm:text-xs font-black whitespace-nowrap flex items-center gap-1 ${
              dampenerTotal > 0
                ? 'bg-rose-950/80 border-rose-400 text-rose-200'
                : 'bg-[#070c12] border-cyan-500/50 text-cyan-200'
            }`}>
            <Zap size={12} className="text-amber-300 shrink-0" />
            <span>PWR {effectivePower}</span>
            {dampenerTotal > 0 && (
              <span className="text-[9px] text-rose-300">(-{dampenerTotal})</span>
            )}
          </div>

          {/* Active Utility Status Pips */}
          {hack.phaseShellCharges > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-sky-500 text-slate-950 text-[10px] font-black whitespace-nowrap">
              ◈ SHELL ×{hack.phaseShellCharges}
            </span>
          )}
          {hack.patchLoopTurns > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[10px] font-black whitespace-nowrap">
              +10 PATCH ({hack.patchLoopTurns}t)
            </span>
          )}
          {hack.cleaverArmed && (
            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black whitespace-nowrap animate-pulse">
              ÷ CLEAVER ARMED
            </span>
          )}
          {hack.splinterArmed && (
            <span className="px-1.5 py-0.5 rounded bg-orange-400 text-slate-950 text-[10px] font-black whitespace-nowrap animate-pulse">
              ⚡ SPLINTER ARMED
            </span>
          )}
          {hack.hackingDroneActive && (
            <span className="px-1.5 py-0.5 rounded bg-yellow-400 text-slate-950 text-[10px] font-black whitespace-nowrap flex items-center gap-1">
              <DroneArt
                droneId="hacking_drone"
                variant="sprite"
                state="active"
                reducedMotion={reducedMotion}
                className="w-4 h-4"
              />
              <span>DRONE +1/TURN</span>
            </span>
          )}
          {!hack.hackingDroneActive && hack.hackingDroneAvailable && hack.status === 'active' && (
            <button
              type="button"
              onClick={handleLaunchHackingDroneMidHack}
              className="min-h-[34px] px-2 rounded border border-yellow-400 bg-yellow-950/80 hover:bg-yellow-900 text-yellow-200 font-black text-[10px] flex items-center gap-1 whitespace-nowrap">
              <DroneArt droneId="hacking_drone" variant="sprite" state="docked" className="w-4 h-4" />
              <span>LAUNCH HACK DRONE (-1 PART)</span>
            </button>
          )}

          {/* Abort / Close Button */}
          {hack.status === 'active' ? (
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setConfirmAbort(true);
              }}
              className="min-h-[36px] px-2.5 rounded border border-red-500/70 bg-red-950/60 hover:bg-red-900/70 text-red-200 font-black text-[10px] sm:text-xs flex items-center gap-1 shrink-0">
              <X size={13} />
              <span>ABORT</span>
            </button>
          ) : hack.isPractice && onClosePractice ? (
            <button
              type="button"
              onClick={onClosePractice}
              className="min-h-[36px] px-3 rounded bg-cyan-400 text-slate-950 font-black text-xs shrink-0">
              EXIT SANDBOX
            </button>
          ) : null}
        </div>
      </div>

      {/* =====================================================================
          MAIN PLAYFIELD: RESPONSIVE HEX-GRID CANVAS + SIDEBAR / BOTTOM TRAY
         ===================================================================== */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
        {/* HEXAGONAL INTRUSION GRID SURFACE */}
        <div
          className="flex-1 min-w-0 min-h-0 relative bg-[#050a10] overflow-hidden touch-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 50%, rgba(34,211,238,0.08) 0%, rgba(5,10,16,0.98) 72%)',
          }}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            dragPanRef.current = {
              active: true,
              pointerId: e.pointerId,
              lastX: e.clientX,
              lastY: e.clientY,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            if (
              !dragPanRef.current.active ||
              dragPanRef.current.pointerId !== e.pointerId
            ) {
              return;
            }
            const dx = e.clientX - dragPanRef.current.lastX;
            const dy = e.clientY - dragPanRef.current.lastY;
            if (Math.hypot(dx, dy) > 5) dragPanRef.current.moved = true;
            if (dragPanRef.current.moved) {
              setPan((p) => ({
                x: Math.max(-260, Math.min(260, p.x + dx / zoom)),
                y: Math.max(-220, Math.min(220, p.y + dy / zoom)),
              }));
            }
            dragPanRef.current.lastX = e.clientX;
            dragPanRef.current.lastY = e.clientY;
          }}
          onPointerUp={() => {
            dragPanRef.current.active = false;
            window.setTimeout(() => {
              dragPanRef.current.moved = false;
            }, 20);
          }}
          onPointerCancel={() => {
            dragPanRef.current.active = false;
            dragPanRef.current.moved = false;
          }}>
          <svg
            viewBox={`${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full block">
            {/* Circuit Connection Lines */}
            {layout.edges.map((ed) => (
              <line
                key={ed.id}
                x1={ed.x1}
                y1={ed.y1}
                x2={ed.x2}
                y2={ed.y2}
                stroke={ed.active ? 'rgba(34,211,238,0.42)' : 'rgba(51,65,85,0.28)'}
                strokeWidth={ed.active ? 2.4 : 1.2}
              />
            ))}

            {/* Hexagonal Nodes */}
            {hack.nodes.map((node) => {
              const pos = layout.posMap.get(node.id);
              if (!pos) return null;
              const blocked = isNodeBlockedByDefense(hack.nodes, node.id);
              const reachable = isNodeReachable(hack.nodes, node.id);
              const isInspected = inspectedNodeId === node.id;
              const isCoreActive = node.kind === 'core' && node.revealed && !node.cleared;
              const isDefActive = node.kind === 'defense' && node.revealed && !node.cleared;
              const isUtilReady = node.kind === 'utility' && node.revealed && !node.cleared;
              const isCacheReady = node.kind === 'cache' && node.revealed && !node.cleared;
              const isHit = hack.lastHitNodeId === node.id && glitchFlash !== 'none';

              let fill = '#0b1522';
              let stroke = '#1e354a';
              let strokeW = 1.6;

              if (!node.revealed) {
                if (blocked) {
                  fill = '#240b14';
                  stroke = '#ef4444';
                  strokeW = 2;
                } else if (reachable) {
                  fill = '#0d2234';
                  stroke = '#22d3ee';
                  strokeW = 2.4;
                } else {
                  fill = '#08101a';
                  stroke = '#1b2d3e';
                }
              } else if (node.kind === 'entry') {
                fill = '#0a2a3a';
                stroke = '#22d3ee';
                strokeW = 2.5;
              } else if (isCoreActive) {
                fill = '#172d40';
                stroke = '#f8fafc';
                strokeW = 3.2;
              } else if (isDefActive && node.defenseType) {
                const defColor = HACK_DEFENSES[node.defenseType].color;
                fill = node.defenseType === 'corrupted_sentinel' ? '#2e0d36' : '#2f0c14';
                stroke = defColor;
                strokeW = 2.8;
              } else if (isUtilReady) {
                fill = '#2b2009';
                stroke = '#fbbf24';
                strokeW = 2.6;
              } else if (isCacheReady) {
                fill = '#0a2b29';
                stroke = '#2dd4bf';
                strokeW = 2.5;
              } else {
                fill = '#0c1c2a';
                stroke = '#1e4b66';
                strokeW = 1.5;
              }

              if (isInspected) {
                strokeW += 1;
              }

              const clue = node.distanceClue;
              const clueColor =
                clue === 1
                  ? '#fbbf24'
                  : clue === 2
                    ? '#22d3ee'
                    : clue === 3 || clue === 4
                      ? '#7dd3fc'
                      : '#475569';

              return (
                <g
                  key={node.id}
                  onClick={() => handleNodeTap(node)}
                  onMouseEnter={() => setInspectedNodeId(node.id)}
                  className={
                    reachable || isDefActive || isCoreActive || isUtilReady || isCacheReady
                      ? 'cursor-pointer'
                      : 'cursor-default'
                  }
                  opacity={isHit ? 0.65 : 1}>
                  {/* Subtle Lock Aura on Defense-Blocked Hexes */}
                  {blocked && (
                    <polygon
                      points={hexPolygonPoints(pos.x, pos.y, HEX_RADIUS + 2)}
                      fill="rgba(239,68,68,0.16)"
                      stroke="rgba(239,68,68,0.65)"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                  )}

                  {/* Pulsing Halo on Active Vault Core */}
                  {isCoreActive && (
                    <polygon
                      points={hexPolygonPoints(pos.x, pos.y, HEX_RADIUS + 4)}
                      fill="rgba(248,250,252,0.14)"
                      stroke="#22d3ee"
                      strokeWidth="2"
                      style={{animation: 'hackCorePulse 1.2s ease-in-out infinite'}}
                    />
                  )}

                  {/* Main Hex Tile */}
                  <polygon
                    points={hexPolygonPoints(pos.x, pos.y, HEX_RADIUS - 3)}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeW}
                  />

                  {/* Unrevealed Node Glyphs */}
                  {!node.revealed && blocked && (
                    <text
                      x={pos.x}
                      y={pos.y + 4}
                      textAnchor="middle"
                      fill="#f87171"
                      fontSize="13"
                      fontWeight="900">
                      ✖
                    </text>
                  )}
                  {!node.revealed && reachable && (
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r="5"
                      fill="#22d3ee"
                      fillOpacity="0.65"
                    />
                  )}

                  {/* Entry Node */}
                  {node.revealed && node.kind === 'entry' && (
                    <>
                      <text
                        x={pos.x}
                        y={pos.y - 2}
                        textAnchor="middle"
                        fill="#22d3ee"
                        fontSize="13"
                        fontWeight="900">
                        ◎
                      </text>
                      <text
                        x={pos.x}
                        y={pos.y + 13}
                        textAnchor="middle"
                        fill="#7dd3fc"
                        fontSize="8"
                        fontWeight="800">
                        ENTRY
                      </text>
                    </>
                  )}

                  {/* Revealed Empty / Cleared Distance Clue Number */}
                  {node.revealed &&
                    node.kind !== 'entry' &&
                    (node.kind === 'empty' || node.cleared) && (
                      <text
                        x={pos.x}
                        y={pos.y + 6}
                        textAnchor="middle"
                        fill={clueColor}
                        fontSize={clue !== null && clue !== undefined && clue <= 2 ? '18' : '15'}
                        fontWeight="900">
                        {clue !== null && clue !== undefined
                          ? clue >= 5
                            ? '·'
                            : String(clue)
                          : '·'}
                      </text>
                    )}

                  {/* Active Defensive Subsystem */}
                  {isDefActive && node.defenseType && (
                    <>
                      <text
                        x={pos.x}
                        y={pos.y - 8}
                        textAnchor="middle"
                        fill={HACK_DEFENSES[node.defenseType].color}
                        fontSize="14"
                        fontWeight="900">
                        {HACK_DEFENSES[node.defenseType].glyph}
                      </text>
                      <text
                        x={pos.x}
                        y={pos.y + 6}
                        textAnchor="middle"
                        fill="#fecaca"
                        fontSize="11"
                        fontWeight="900">
                        {node.integrity}
                      </text>
                      <text
                        x={pos.x}
                        y={pos.y + 18}
                        textAnchor="middle"
                        fill="#fda4af"
                        fontSize="8.5"
                        fontWeight="800">
                        ATK {node.attack}
                        {(node.dotTurns ?? 0) > 0 ? ' ⚡' : ''}
                      </text>
                    </>
                  )}

                  {/* Active Vault Core */}
                  {isCoreActive && (
                    <>
                      <text
                        x={pos.x}
                        y={pos.y - 10}
                        textAnchor="middle"
                        fill="#f8fafc"
                        fontSize="10"
                        fontWeight="900">
                        CORE
                      </text>
                      <text
                        x={pos.x}
                        y={pos.y + 6}
                        textAnchor="middle"
                        fill="#22d3ee"
                        fontSize="14"
                        fontWeight="900">
                        {node.integrity}
                      </text>
                      <text
                        x={pos.x}
                        y={pos.y + 18}
                        textAnchor="middle"
                        fill="#fde68a"
                        fontSize="8.5"
                        fontWeight="800">
                        ATK {node.attack}
                        {(node.dotTurns ?? 0) > 0 ? ' ⚡' : ''}
                      </text>
                    </>
                  )}

                  {/* Collectible Utility Node (Gold) */}
                  {isUtilReady && node.utilityId && (
                    <>
                      <text
                        x={pos.x}
                        y={pos.y - 2}
                        textAnchor="middle"
                        fill="#fbbf24"
                        fontSize="15"
                        fontWeight="900">
                        {HACK_UTILITIES[node.utilityId].glyph}
                      </text>
                      <text
                        x={pos.x}
                        y={pos.y + 14}
                        textAnchor="middle"
                        fill="#fde68a"
                        fontSize="7.5"
                        fontWeight="800">
                        {HACK_UTILITIES[node.utilityId].shortName}
                      </text>
                    </>
                  )}

                  {/* Collectible Data Cache (Teal/Amber) */}
                  {isCacheReady && (
                    <>
                      <text
                        x={pos.x}
                        y={pos.y - 2}
                        textAnchor="middle"
                        fill="#2dd4bf"
                        fontSize="14"
                        fontWeight="900">
                        ◆
                      </text>
                      <text
                        x={pos.x}
                        y={pos.y + 14}
                        textAnchor="middle"
                        fill="#99f6e4"
                        fontSize="7.5"
                        fontWeight="800">
                        {node.cacheKind === 'integrity'
                          ? '+10 INT'
                          : node.cacheKind === 'scrap'
                            ? 'SCRAP'
                            : 'INTEL'}
                      </text>
                    </>
                  )}
                </g>
              );
            })}

            {/* Floating Damage / Heal / Block Popups */}
            {popups.map((p) => (
              <g
                key={p.id}
                style={{
                  animation: 'hackFloatUp 0.9s ease-out forwards',
                  pointerEvents: 'none',
                }}>
                <text
                  x={p.x}
                  y={p.y}
                  textAnchor="middle"
                  fill={p.color}
                  stroke="#050a10"
                  strokeWidth="3"
                  paintOrder="stroke"
                  fontSize="13"
                  fontWeight="900">
                  {p.text}
                </text>
              </g>
            ))}
          </svg>

          {/* Compact Zoom & Fit Controls */}
          <div className="absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Zoom In Grid"
              onClick={() => setZoom((z) => Math.min(1.85, Number((z + 0.2).toFixed(2))))}
              className="w-10 h-10 rounded-lg bg-[#0b131d]/90 border border-cyan-500/50 text-cyan-200 font-black text-base flex items-center justify-center">
              +
            </button>
            <button
              type="button"
              aria-label="Zoom Out Grid"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.2).toFixed(2))))}
              className="w-10 h-10 rounded-lg bg-[#0b131d]/90 border border-cyan-500/50 text-cyan-200 font-black text-base flex items-center justify-center">
              −
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({x: 0, y: 0});
              }}
              className="min-h-[40px] px-2.5 rounded-lg bg-[#0b131d]/90 border border-slate-700 text-slate-200 font-bold text-[10px]">
              FIT
            </button>
          </div>

          {/* Victory / Defeat Resolution Overlay Card */}
          {hack.status !== 'active' && (
            <div className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
              <div
                className={`w-full max-w-md rounded-xl border-2 bg-[#0b131d] p-5 flex flex-col items-center gap-3 text-center shadow-2xl ${
                  hack.status === 'victory'
                    ? 'border-emerald-400'
                    : 'border-red-500'
                }`}>
                <div
                  className={`text-[11px] uppercase tracking-[0.22em] font-black ${
                    hack.status === 'victory' ? 'text-emerald-300' : 'text-red-400'
                  }`}>
                  {hack.status === 'victory'
                    ? 'CYBER-LOCK DISENGAGED'
                    : 'BREACH DAEMON TERMINATED'}
                </div>
                <h2 className="driftline-display text-2xl font-black text-slate-100">
                  {hack.status === 'victory'
                    ? 'VAULT CORE BREACHED!'
                    : 'INTRUSION FAILED'}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {hack.status === 'victory'
                    ? `${hack.containerName} (${diffSpec.label}) cracked cleanly in ${hack.turn} turns with ${hack.integrity}/${hack.maxIntegrity} Integrity remaining!`
                    : `Breach Integrity collapsed on ${hack.containerName}. ${hack.isPractice ? 'No ship damage in Practice Sandbox.' : diffSpec.failSummary}`}
                </p>

                {hack.isPractice ? (
                  <div className="w-full grid grid-cols-2 gap-2 pt-1">
                    {onPracticeRestart && (
                      <button
                        type="button"
                        autoFocus
                        onClick={onPracticeRestart}
                        className="min-h-[48px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs">
                        NEW GRID
                      </button>
                    )}
                    {onClosePractice && (
                      <button
                        type="button"
                        onClick={onClosePractice}
                        className="min-h-[48px] rounded-lg bg-[#101c2a] border border-slate-600 text-slate-200 font-bold text-xs">
                        MAIN MENU
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    autoFocus
                    onClick={() => onCompleteHack(hack)}
                    className={`w-full min-h-[48px] rounded-lg font-black text-sm ${
                      hack.status === 'victory'
                        ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                        : 'bg-red-500 hover:bg-red-400 text-white'
                    }`}>
                    {hack.status === 'victory'
                      ? 'OPEN VAULT & COLLECT LOOT →'
                      : 'ACCEPT BREACH CONSEQUENCES →'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Abort Confirmation Modal */}
          {confirmAbort && hack.status === 'active' && (
            <div className="absolute inset-0 z-30 bg-black/80 flex items-center justify-center p-4">
              <div className="w-full max-w-sm rounded-xl border-2 border-red-500 bg-[#0b131d] p-4 flex flex-col gap-3 text-center shadow-2xl">
                <h3 className="driftline-display text-base font-black text-red-300">
                  ABORT INTRUSION?
                </h3>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {hack.isPractice
                    ? 'Aborting ends this practice grid cleanly.'
                    : `Aborting counts as a FAILED hack, permanently sealing ${hack.containerName} and triggering backlash (${diffSpec.failSummary}).`}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmAbort(false)}
                    className="min-h-[44px] rounded-lg bg-[#101c2a] border border-slate-600 text-slate-200 font-bold text-xs">
                    KEEP HACKING
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmAbort}
                    className="min-h-[44px] rounded-lg bg-red-600 hover:bg-red-500 text-white font-black text-xs">
                    CONFIRM ABORT
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ===================================================================
            UTILITY TRAY, NODE INSPECTOR & LOG (BOTTOM ON MOBILE, RIGHT ON DESKTOP)
           =================================================================== */}
        <aside className="w-full lg:w-[320px] shrink-0 bg-[#0b131d] border-t lg:border-t-0 lg:border-l border-cyan-500/40 p-2.5 flex flex-col gap-2 max-h-[38vh] lg:max-h-none overflow-y-auto touch-auto">
          {/* Held Utilities Tray */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-black uppercase">
              <span className="text-amber-300 flex items-center gap-1">
                <Sparkles size={12} />
                UTILITIES TRAY ({hack.utilities.length}/{hack.maxUtilitySlots})
              </span>
              <span className="text-slate-400">Tap to activate (1t)</span>
            </div>

            {hack.utilities.length === 0 ? (
              <div className="rounded border border-slate-800 bg-[#070c12] px-2.5 py-2 text-[10px] text-slate-400">
                No utilities held. Reveal gold utility hexes to collect Cleavers,
                Phase Shells, Patch Loops, Splinters &amp; Signal Echoes!
              </div>
            ) : (
              <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible pb-0.5">
                {hack.utilities.map((uId, idx) => {
                  const u = HACK_UTILITIES[uId];
                  return (
                    <button
                      key={`${uId}_${idx}`}
                      type="button"
                      disabled={hack.status !== 'active'}
                      onClick={() => handleUseUtility(idx)}
                      style={{borderColor: `${u.color}88`}}
                      className="shrink-0 min-h-[44px] lg:w-full px-2.5 py-1.5 rounded-lg border bg-[#070c12] hover:bg-[#122030] text-left flex items-center gap-2 transition-colors disabled:opacity-40">
                      <span
                        className="w-7 h-7 rounded flex items-center justify-center font-black text-sm shrink-0 bg-[#0b131d] border"
                        style={{borderColor: u.color, color: u.color}}>
                        {u.glyph}
                      </span>
                      <div className="min-w-0">
                        <div
                          className="text-[11px] font-black leading-tight"
                          style={{color: u.color}}>
                          {u.name}
                        </div>
                        <div className="text-[9px] text-slate-300 leading-tight line-clamp-2 max-w-[190px] lg:max-w-none">
                          {u.summary}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Hover / Tap Node Tooltip Inspector */}
          {inspector && (
            <div
              className="rounded-lg bg-[#070c12] border p-2 flex flex-col gap-0.5"
              style={{borderColor: `${inspector.accent}66`}}>
              <div className="flex items-center justify-between gap-1">
                <span
                  className="text-[10px] font-black uppercase tracking-wide"
                  style={{color: inspector.accent}}>
                  {inspector.title}
                </span>
                <span className="text-[9px] text-slate-400 font-bold">
                  {inspector.subtitle}
                </span>
              </div>
              <p className="text-[10px] text-slate-300 leading-snug">
                {inspector.detail}
              </p>
            </div>
          )}

          {/* Short Intrusion Log */}
          <div className="rounded-lg bg-[#070c12] border border-slate-800 p-2 flex-1 min-h-[68px] max-h-[140px] lg:max-h-none overflow-y-auto flex flex-col gap-0.5 text-[10px]">
            <div className="text-[9px] uppercase font-bold text-slate-500 mb-0.5">
              INTRUSION TELEMETRY LOG
            </div>
            {hack.log.map((line, i) => (
              <div
                key={i}
                className={i === 0 ? 'text-cyan-200 font-semibold' : 'text-slate-400'}>
                &gt; {line}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
