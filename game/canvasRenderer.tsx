import React, {useEffect, useState} from 'react';
import {getConfig, THEME} from '../constants';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  computeModularDesignStats,
  getTesseraAssetInfo,
  MODULAR_LINEAGES,
  ModularLineage,
  ModularShipDesign,
  OLD_NAVY_SHIPYARD_ASSET_URL,
  TESSERA_LINEAGE_ASSETS,
} from '../src/data/modularShip';
import {
  drawHalcyonOnCanvas,
  HalcyonShipArt,
} from '../src/components/ShipAndDroneAssets';
import {
  drawStationByTypeCanvas,
  ProceduralShipArt,
} from '../src/components/UnifiedArtLibrary';
import {getHalcyonDamageStateFromHull} from '../src/data/assetRegistry';
import {getShipStanceDef, ShipStanceId} from '../src/data/shipModes';
import {getShipBlueprint, ShipBlueprint} from '../src/data/ships';
import {SYSTEM_TYPE_META} from './data';
import {getSignalHeatColor} from './exitSignal';
import {drawModularShipCanvas, ModularShipVector} from './ModularShipVector';
import {
  CanvasVfxState,
  ExitSignalState,
  SectorMapData,
  ShipId,
  StarNode,
  TriangulationZone,
  WormholeEdge,
} from './types';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(34, 211, 238, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getShipCanvasDimensions(ship: ShipBlueprint): {
  width: number;
  height: number;
} {
  let targetW = getConfig('assetVanguardWidth') as number;
  let aspect = getConfig('assetVanguardAspectRatio') as number;
  if (ship.id === 'lancer') {
    targetW = getConfig('assetLancerWidth') as number;
    aspect = getConfig('assetLancerAspectRatio') as number;
  } else if (ship.id === 'bulwark') {
    targetW = getConfig('assetIroncladWidth') as number;
    aspect = getConfig('assetIroncladAspectRatio') as number;
  } else if (ship.id === 'wraith') {
    targetW = getConfig('assetWraithlineWidth') as number;
    aspect = getConfig('assetWraithlineAspectRatio') as number;
  } else if (ship.id === 'specter') {
    targetW = getConfig('assetSpecterWidth') as number;
    aspect = getConfig('assetSpecterAspectRatio') as number;
  } else if (ship.id === 'nightshade') {
    targetW = getConfig('assetNightshadeWidth') as number;
    aspect = getConfig('assetNightshadeAspectRatio') as number;
  } else if (ship.id === 'shardwing') {
    targetW = getConfig('assetShardwingWidth') as number;
    aspect = getConfig('assetShardwingAspectRatio') as number;
  } else if (ship.id === 'halcyon') {
    targetW = getConfig('assetHalcyonWidth') as number;
    aspect = getConfig('assetHalcyonAspectRatio') as number;
  } else if (ship.assetKey === 'ship_tessera_aegis') {
    targetW = getConfig('assetTesseraAegisWidth') as number;
    aspect = getConfig('assetTesseraAegisAspectRatio') as number;
  } else if (ship.assetKey === 'ship_tessera_tempest') {
    targetW = getConfig('assetTesseraTempestWidth') as number;
    aspect = getConfig('assetTesseraTempestAspectRatio') as number;
  } else if (ship.assetKey === 'ship_tessera_oracle') {
    targetW = getConfig('assetTesseraOracleWidth') as number;
    aspect = getConfig('assetTesseraOracleAspectRatio') as number;
  } else if (ship.assetKey === 'ship_tessera_havoc') {
    targetW = getConfig('assetTesseraHavocWidth') as number;
    aspect = getConfig('assetTesseraHavocAspectRatio') as number;
  }
  const safeAspect =
    Number.isFinite(aspect) && aspect > 0.2 ? aspect : ship.aspectRatio;
  return {
    width: targetW,
    height: targetW / safeAspect,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

// ============================================================================
// PROCEDURAL CANVAS RENDERER FOR INTERACTIVE WORMHOLE STAR CHART
// ============================================================================

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  targetX: number;
  targetY: number;
  targetZoom: number;
}

export interface StarFieldDot {
  x: number;
  y: number;
  r: number;
  alpha: number;
  tint: string;
  parallax: number;
}

export interface OffscreenArrowTarget {
  nodeId: string;
  screenX: number;
  screenY: number;
  worldX: number;
  worldY: number;
  angle: number;
  isExit: boolean;
}

export function createStarfield(count = 140): StarFieldDot[] {
  const dots: StarFieldDot[] = [];
  let s = 133791;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const tints = ['#cbd5e1', '#7dd3fc', '#94a3b8', '#67e8f9', '#cbd5e1'];
  for (let i = 0; i < count; i++) {
    dots.push({
      x: rand() * 3400 - 400,
      y: rand() * 2400 - 400,
      r: 0.65 + rand() * 1.25,
      alpha: 0.15 + rand() * 0.2, // Low visual noise 0.15-0.35
      tint: tints[Math.floor(rand() * tints.length)],
      parallax: 0.15 + rand() * 0.3,
    });
  }
  return dots;
}

export function worldToScreen(
  wx: number,
  wy: number,
  cam: CameraState,
  viewW: number,
  viewH: number,
): {x: number; y: number} {
  return {
    x: (wx - cam.x) * cam.zoom + viewW / 2,
    y: (wy - cam.y) * cam.zoom + viewH / 2,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  cam: CameraState,
  viewW: number,
  viewH: number,
): {x: number; y: number} {
  return {
    x: (sx - viewW / 2) / cam.zoom + cam.x,
    y: (sy - viewH / 2) / cam.zoom + cam.y,
  };
}

/**
 * Computes a gentle quadratic Bezier control point for a wormhole edge.
 */
export function getEdgeControlPoint(
  a: StarNode,
  b: StarNode,
  edgeId: string,
): {cx: number; cy: number} {
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  let hash = 0;
  for (let i = 0; i < edgeId.length; i++) {
    hash = (hash * 31 + edgeId.charCodeAt(i)) | 0;
  }
  const sign = hash % 2 === 0 ? 1 : -1;
  const bow = Math.min(46, dist * 0.13) * sign;
  return {
    cx: mx + (-dy / dist) * bow,
    cy: my + (dx / dist) * bow,
  };
}

export function evalQuadBezier(
  t: number,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
): {x: number; y: number; angle: number} {
  const mt = 1 - t;
  const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
  const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
  const tx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx);
  const ty = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
  return {x, y, angle: Math.atan2(ty, tx)};
}

function drawPlayerShipCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  ship: ShipBlueprint,
  shipImg: HTMLImageElement | null | undefined,
  timeSec: number,
  warping: boolean,
  modularDesign?: ModularShipDesign | null,
  activeStance?: ShipStanceId | null,
  playerHullRatio = 1,
  reducedMotion = false,
) {
  // If Halcyon raster sprite is unavailable or still loading, fall back smoothly to procedural canvas art
  if (
    ship.id === 'halcyon' &&
    !(shipImg && shipImg.complete && shipImg.naturalWidth > 0)
  ) {
    const dmgState = getHalcyonDamageStateFromHull(
      Math.round(playerHullRatio * 100),
      100,
    );
    drawHalcyonOnCanvas(
      ctx,
      x,
      y,
      angle,
      timeSec,
      warping,
      dmgState,
      reducedMotion,
    );
    return;
  }

  // If Tessera raster sprite is unavailable, fall back smoothly to modular vector art
  if (
    ship.id === 'tessera' &&
    modularDesign &&
    !(shipImg && shipImg.complete && shipImg.naturalWidth > 0)
  ) {
    drawModularShipCanvas(ctx, x, y, angle, modularDesign, timeSec, warping);
    return;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const {width: drawW, height: drawH} = getShipCanvasDimensions(ship);
  const auraBase = Math.max(drawW, drawH) * 0.52;
  const stanceDef =
    ship.id === 'shardwing' ? getShipStanceDef(activeStance) : null;
  const primaryAccent = stanceDef ? stanceDef.accentColor : ship.accentColor;

  const engAccent = modularDesign
    ? MODULAR_LINEAGES[modularDesign.engines].accentColor
    : primaryAccent;
  const specAccent = modularDesign
    ? MODULAR_LINEAGES[modularDesign.specialization].accentColor
    : primaryAccent;
  const elcAccent = modularDesign
    ? MODULAR_LINEAGES[modularDesign.electronics].accentColor
    : stanceDef
      ? stanceDef.secondaryColor
      : ship.secondaryColor;
  const wpnAccent = modularDesign
    ? MODULAR_LINEAGES[modularDesign.weapons].accentColor
    : stanceDef
      ? stanceDef.secondaryColor
      : ship.secondaryColor;

  // Ship theme underglow & pulsing telemetry ring
  const glowR = Math.max(6, auraBase * (warping ? 1.32 : 1.08));
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
  glow.addColorStop(0, hexToRgba(primaryAccent, warping ? 0.44 : 0.26));
  glow.addColorStop(1, 'rgba(7, 12, 18, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Shardwing active stance wing-geometry aura indicator
  if (stanceDef) {
    ctx.save();
    ctx.strokeStyle = hexToRgba(stanceDef.accentColor, 0.78);
    ctx.lineWidth = 1.8;
    if (stanceDef.id === 'bastion') {
      // Compact armored hexagonal shield frame
      const hr = Math.max(8, auraBase * 0.92);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const hx = Math.cos(a) * hr;
        const hy = Math.sin(a) * hr;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
    } else if (stanceDef.id === 'vector') {
      // Swept-back aerodynamic speed chevrons
      ctx.beginPath();
      ctx.moveTo(drawW * 0.22, -drawH * 0.46);
      ctx.lineTo(-drawW * 0.56, -drawH * 0.34);
      ctx.moveTo(drawW * 0.22, drawH * 0.46);
      ctx.lineTo(-drawW * 0.56, drawH * 0.34);
      ctx.stroke();
    } else {
      // Flared Precision targeting sensor arcs forward
      const pr = Math.max(10, auraBase * 1.08);
      ctx.beginPath();
      ctx.arc(0, 0, pr, -0.65, 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(drawW * 0.45, -drawH * 0.35);
      ctx.lineTo(drawW * 0.72, 0);
      ctx.lineTo(drawW * 0.45, drawH * 0.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  const auraR = Math.max(
    4,
    auraBase * (0.98 + Math.sin(timeSec * 3.5) * 0.08),
  );
  ctx.strokeStyle = hexToRgba(specAccent, warping ? 0.82 : 0.52);
  ctx.lineWidth = warping ? 2.0 : 1.4;
  if (modularDesign) {
    ctx.setLineDash(
      modularDesign.specialization === 'aegis'
        ? [8, 4]
        : modularDesign.specialization === 'tempest'
          ? [4, 5]
          : modularDesign.specialization === 'oracle'
            ? [3, 4]
            : [10, 3],
    );
  }
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Secondary subtle Electronics telemetry arc for mixed Tessera builds
  if (modularDesign) {
    const innerR = Math.max(4, auraR * 0.84);
    ctx.strokeStyle = hexToRgba(elcAccent, warping ? 0.65 : 0.36);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, -0.75, 0.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, innerR, Math.PI - 0.75, Math.PI + 0.75);
    ctx.stroke();

    // Subtle idle engine exhaust glow tinted by equipped Engines lineage
    if (!warping) {
      const exhaustR = Math.max(3, drawH * 0.26);
      const exGrad = ctx.createRadialGradient(
        -drawW * 0.46,
        0,
        1,
        -drawW * 0.46,
        0,
        exhaustR,
      );
      exGrad.addColorStop(0, hexToRgba(engAccent, 0.65));
      exGrad.addColorStop(1, 'rgba(7, 12, 18, 0)');
      ctx.fillStyle = exGrad;
      ctx.beginPath();
      ctx.arc(-drawW * 0.46, 0, exhaustR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Luminous warp streaks trailing aft during wormhole transit (tinted by Engines lineage on Tessera)
  if (warping) {
    const offsets = [-drawH * 0.26, 0, drawH * 0.26];
    offsets.forEach((oy, idx) => {
      const len =
        drawW *
        (0.65 + (idx === 1 ? 0.35 : 0.1) + Math.sin(timeSec * 22 + idx) * 0.1);
      const streakGrad = ctx.createLinearGradient(
        -drawW * 0.42,
        oy,
        -drawW * 0.42 - len,
        oy,
      );
      streakGrad.addColorStop(
        0,
        hexToRgba(
          idx === 1
            ? engAccent
            : modularDesign
              ? specAccent
              : ship.secondaryColor,
          0.92,
        ),
      );
      streakGrad.addColorStop(1, 'rgba(7, 12, 18, 0)');
      ctx.strokeStyle = streakGrad;
      ctx.lineWidth = idx === 1 ? 3.2 : 2.0;
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.42, oy);
      ctx.lineTo(-drawW * 0.42 - len, oy);
      ctx.stroke();
    });
  }

  // Render preloaded ship PNG sprite preserving natural aspect ratio & facing direction
  if (shipImg && shipImg.complete && shipImg.naturalWidth > 0) {
    ctx.save();
    if (ship.baseFacing === 'left') {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(shipImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Halcyon twin-bay amber glow pulse & hull damage spark indicator
    if (ship.id === 'halcyon') {
      const bayPulse = reducedMotion
        ? 0.55
        : 0.45 + Math.sin(timeSec * 4.4) * 0.25;
      ctx.fillStyle = hexToRgba('#f59e0b', bayPulse);
      ctx.beginPath();
      ctx.arc(-drawW * 0.12, -drawH * 0.16, 2.1, 0, Math.PI * 2);
      ctx.arc(-drawW * 0.12, drawH * 0.16, 2.1, 0, Math.PI * 2);
      ctx.fill();

      const halDmg = getHalcyonDamageStateFromHull(
        Math.round(playerHullRatio * 100),
        100,
      );
      if (
        halDmg !== 'intact' &&
        (reducedMotion || Math.sin(timeSec * 12) > 0)
      ) {
        ctx.strokeStyle = halDmg === 'critical' ? '#ef4444' : '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-drawW * 0.1, -drawH * 0.12);
        ctx.lineTo(drawW * 0.04, drawH * 0.05);
        ctx.lineTo(-drawW * 0.03, drawH * 0.18);
        ctx.stroke();
      }
    }

    // Subtle Weapons-lineage prow charge glints on Tessera mixed builds
    if (modularDesign) {
      const glintAlpha = 0.55 + Math.sin(timeSec * 5.2) * 0.25;
      ctx.fillStyle = hexToRgba(wpnAccent, glintAlpha);
      ctx.beginPath();
      ctx.arc(drawW * 0.44, -drawH * 0.16, 2.2, 0, Math.PI * 2);
      ctx.arc(drawW * 0.44, drawH * 0.16, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const r = drawW * 0.3;
    ctx.fillStyle = '#0f1d2c';
    ctx.strokeStyle = ship.accentColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(r * 1.45, 0);
    ctx.lineTo(-r * 0.9, -r * 0.95);
    ctx.lineTo(-r * 0.45, 0);
    ctx.lineTo(-r * 0.9, r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ship.accentColor;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, r * 0.28), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawHorizonGateCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  isFinalGate: boolean,
) {
  ctx.save();
  ctx.translate(x, y);

  const r = size * 0.44;
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(4, r * 1.35));
  grad.addColorStop(
    0,
    isFinalGate ? 'rgba(245,158,11,0.9)' : 'rgba(34,211,238,0.85)',
  );
  grad.addColorStop(0.5, 'rgba(34,211,238,0.35)');
  grad.addColorStop(1, 'rgba(7,12,18,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r * 1.35), 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(timeSec * 0.6);
  ctx.strokeStyle = THEME.cyan;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.save();
  ctx.rotate(-timeSec * 0.9);
  ctx.strokeStyle = THEME.amber;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r * 0.68), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const px = Math.cos(a) * r * 1.04;
    const py = Math.sin(a) * r * 1.04;
    ctx.fillStyle = THEME.amber;
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawOldNavyShipyardCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  secured: boolean,
  shipyardImg?: HTMLImageElement | null,
) {
  ctx.save();
  ctx.translate(x, y);

  const targetW = getConfig('assetOldNavyShipyardWidth') as number;
  const aspect = getConfig('assetOldNavyShipyardAspectRatio') as number;
  const safeAspect = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 796 / 854;
  const drawW = Number.isFinite(targetW) && targetW > 10 ? targetW : size;
  const drawH = drawW / safeAspect;
  const r = Math.max(drawW, drawH) * 0.52;

  // Ambient drydock beacon glow
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(4, r * 1.45));
  grad.addColorStop(
    0,
    secured ? 'rgba(52, 211, 153, 0.52)' : 'rgba(56, 189, 248, 0.58)',
  );
  grad.addColorStop(0.65, secured ? 'rgba(52, 211, 153, 0.14)' : 'rgba(56, 189, 248, 0.16)');
  grad.addColorStop(1, 'rgba(7, 12, 18, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(4, r * 1.45), 0, Math.PI * 2);
  ctx.fill();

  // Glowing drydock telemetry ring around landmark
  ctx.save();
  ctx.rotate(timeSec * 0.16);
  ctx.strokeStyle = secured ? 'rgba(52, 211, 153, 0.85)' : 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([8, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(4, r * 1.05), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  if (shipyardImg && shipyardImg.complete && shipyardImg.naturalWidth > 0) {
    ctx.drawImage(shipyardImg, -drawW / 2, -drawH / 2, drawW, drawH);

    // Subtle pulsing status pip at top of drydock
    const pulse = 0.65 + Math.sin(timeSec * 4.5) * 0.35;
    ctx.fillStyle = secured
      ? `rgba(52, 211, 153, ${pulse})`
      : `rgba(245, 158, 11, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, -r * 1.05, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Fallback procedural hexagonal Old Navy drydock gantry frame
    ctx.rotate(timeSec * 0.14);
    ctx.fillStyle = '#091826';
    ctx.strokeStyle = secured ? '#34d399' : '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * r * 0.9;
      const py = Math.sin(a) * r * 0.9;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-r * 0.38, -r * 0.25, r * 0.76, r * 0.5);

    const pulse = 0.65 + Math.sin(timeSec * 4.5) * 0.35;
    ctx.fillStyle = secured
      ? `rgba(52, 211, 153, ${pulse})`
      : `rgba(56, 189, 248, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, r * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawOrbitalStationCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(timeSec * 0.25);

  const r = size * 0.42;
  ctx.strokeStyle = '#38bdf8';
  ctx.fillStyle = '#0e1f30';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
    ctx.stroke();
  }

  ctx.fillStyle = THEME.amber;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r * 0.28), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDerelictCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  const r = size * 0.4;

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.35);
  ctx.lineTo(r * 0.35, -r * 0.45);
  ctx.lineTo(r * 0.95, 0);
  ctx.lineTo(r * 0.2, r * 0.52);
  ctx.lineTo(-r * 0.8, r * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (Math.sin(timeSec * 5) > 0) {
    ctx.fillStyle = THEME.amber;
    ctx.beginPath();
    ctx.arc(r * 0.3, -r * 0.1, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawTelemetryProbeCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  isSensorMissile = false,
  angle = 0,
  isScoutDrone = false,
) {
  ctx.save();
  ctx.translate(x, y);
  const r = size * 0.4;

  if (isScoutDrone) {
    // Cyan Scout Drone with expanding scanner ripple
    const ripple = (timeSec * 3.2) % 1;
    ctx.strokeStyle = `rgba(34, 211, 238, ${Math.max(0, 0.75 * (1 - ripple))})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, r * (1.2 + ripple * 2.2)), 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(angle);
    ctx.fillStyle = '#091b22';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(r * 1.35, 0);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.9, -r * 0.9, -r * 0.45);
    ctx.lineTo(-r * 1.15, 0);
    ctx.lineTo(-r * 0.9, r * 0.45);
    ctx.quadraticCurveTo(r * 0.3, r * 0.9, r * 1.35, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(r * 0.35, 0, Math.max(1.8, r * 0.34), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (isSensorMissile) {
    ctx.rotate(angle);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0);
    ctx.lineTo(-r * 0.8, -r * 0.55);
    ctx.lineTo(-r * 0.45, 0);
    ctx.lineTo(-r * 0.8, r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(-r * 0.7, 0, Math.max(1.5, r * 0.28), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.rotate(timeSec * 4.5);

  ctx.strokeStyle = THEME.cyan;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.4);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = THEME.amber;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.cos(a) * r * 0.72;
    const py = Math.sin(a) * r * 0.72;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = THEME.amber;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.5, r * 0.32), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSystemMarker(
  ctx: CanvasRenderingContext2D,
  node: StarNode,
  timeSec: number,
  isCurrent: boolean,
  isSelected: boolean,
  isReachable: boolean,
  sectorNumber: number,
  shipAccent: string,
  shipyardImg?: HTMLImageElement | null,
) {
  const {x, y, type, visibility, isExit} = node;
  const meta = SYSTEM_TYPE_META[type];

  if (visibility === 'hidden') return;

  const isRumored = visibility === 'rumored';
  const baseRadius = isExit
    ? 26
    : type === 'station' || type === 'shipyard'
      ? 21
      : 16;

  if (isReachable && !isCurrent) {
    const pulse = 1 + Math.sin(timeSec * 3.8 + node.beaconPulsePhase) * 0.14;
    ctx.strokeStyle = hexToRgba(shipAccent, 0.55);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, (baseRadius + 8) * pulse), 0, Math.PI * 2);
    ctx.stroke();
  }

  if (isSelected) {
    const br = baseRadius + 13;
    ctx.strokeStyle = shipAccent;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const startA = i * (Math.PI / 2) + 0.35;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(4, br), startA, startA + 0.85);
      ctx.stroke();
    }
  }

  if (node.storyChainId && !node.eventResolved && !isRumored) {
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, baseRadius + 10), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (isRumored) {
    ctx.fillStyle = '#0d1824';
    ctx.strokeStyle = isExit ? THEME.amber : '#476b82';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, baseRadius * 0.86), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = isExit ? THEME.amber : '#7ca4bc';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isExit ? '◎' : '?', x, y + 0.5);
  } else if (isExit) {
    const gateSize = getConfig('assetHorizonGateWidth');
    drawHorizonGateCanvas(ctx, x, y, gateSize, timeSec, sectorNumber === 3);
  } else if (type === 'station') {
    const stSize = getConfig('assetOrbitalStationWidth');
    drawStationByTypeCanvas(ctx, x, y, stSize, timeSec, node.stationType);
  } else if (type === 'shipyard') {
    drawOldNavyShipyardCanvas(
      ctx,
      x,
      y,
      48,
      timeSec,
      Boolean(node.shipyardSecured),
      shipyardImg,
    );
  } else if (type === 'derelict') {
    const dSize = getConfig('assetDerelictWidth');
    drawDerelictCanvas(ctx, x, y, dSize, timeSec);
  } else {
    ctx.save();
    ctx.translate(x, y);

    if (type === 'star') {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      grad.addColorStop(0, 'rgba(245,158,11,0.95)');
      grad.addColorStop(0.5, 'rgba(245,158,11,0.28)');
      grad.addColorStop(1, 'rgba(7,12,18,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = THEME.amber;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 13 : 5;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (type === 'nebula') {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
      grad.addColorStop(0, 'rgba(129,140,248,0.65)');
      grad.addColorStop(0.6, 'rgba(34,211,238,0.2)');
      grad.addColorStop(1, 'rgba(7,12,18,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 9, 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 9, -0.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (type === 'planet') {
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = THEME.emerald;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(16,185,129,0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 6, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    } else if (type === 'anomaly') {
      ctx.rotate(timeSec * 0.7);
      ctx.fillStyle = '#083344';
      ctx.strokeStyle = THEME.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = THEME.cyan;
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#0b131d';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  if (visibility === 'visited' && !isCurrent) {
    ctx.fillStyle = THEME.emerald;
    ctx.beginPath();
    ctx.arc(x + baseRadius * 0.75, y - baseRadius * 0.75, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Note: System name labels are drawn in screen-space pass with priority + bounding-box de-collision!

  // Revealed Relic Site glowing golden-cyan diamond/beacon indicator & tag!
  if (node.relicSite?.discovered && !isRumored) {
    const lockedLeft = node.relicSite.containers.filter(
      (c) => c.status === 'locked',
    ).length;
    const pulse = 0.72 + Math.sin(timeSec * 4.2 + node.beaconPulsePhase) * 0.28;
    ctx.save();
    // Glowing golden-cyan orbital ring
    const ringR = Math.max(6, baseRadius + 9);
    const rg = ctx.createRadialGradient(x, y, baseRadius * 0.4, x, y, ringR + 8);
    rg.addColorStop(
      0,
      lockedLeft > 0
        ? `rgba(251, 191, 36, ${0.28 * pulse})`
        : 'rgba(52, 211, 153, 0.14)',
    );
    rg.addColorStop(
      0.7,
      lockedLeft > 0
        ? `rgba(34, 211, 238, ${0.22 * pulse})`
        : 'rgba(34, 211, 238, 0.08)',
    );
    rg.addColorStop(1, 'rgba(7, 12, 18, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, ringR + 8, 0, Math.PI * 2);
    ctx.fill();

    // Rotating golden-cyan Relic diamond beacon on top-right
    const bx = x + baseRadius * 0.92;
    const by = y - baseRadius * 0.92;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = lockedLeft > 0 ? '#fbbf24' : '#34d399';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const relicTag =
      lockedLeft > 0 ? `[RELIC SITE · ${lockedLeft}]` : '[RELIC CLEARED]';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    const rw = ctx.measureText(relicTag).width;
    ctx.fillStyle =
      lockedLeft > 0 ? 'rgba(12, 24, 38, 0.92)' : 'rgba(6, 78, 59, 0.85)';
    ctx.strokeStyle = lockedLeft > 0 ? '#fbbf24' : '#34d399';
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, x - rw / 2 - 5, y - baseRadius - 21, rw + 10, 14, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = lockedLeft > 0 ? '#fde68a' : '#a7f3d0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(relicTag, x, y - baseRadius - 19);
    ctx.restore();
  }

  // Exposed Ghost Echo [FALSE ECHO] indicator
  if (node.isGhostEcho && node.ghostEchoExposed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, baseRadius + 7), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const echoTag = '[FALSE ECHO]';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    const ew = ctx.measureText(echoTag).width;
    ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
    ctx.fillRect(x - ew / 2 - 4, y - baseRadius - 20, ew + 8, 13);
    ctx.fillStyle = '#fca5a5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(echoTag, x, y - baseRadius - 18);
    ctx.restore();
  }

  // Stellar Interference sub-hazard visual cue (Pulsar / Black Hole)
  if (
    !isRumored &&
    (node.interference === 'pulsar' || node.interference === 'black_hole')
  ) {
    ctx.save();
    const isBh = node.interference === 'black_hole';
    const pulse = 1 + Math.sin(timeSec * 5 + node.beaconPulsePhase) * 0.1;
    ctx.strokeStyle = isBh
      ? 'rgba(217, 70, 239, 0.65)'
      : 'rgba(167, 139, 250, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, (baseRadius + 5) * pulse), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

}

export interface RenderStarMapParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  map: SectorMapData;
  cam: CameraState;
  stars: StarFieldDot[];
  currentNodeId: string;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  hoveredNodeId: string | null;
  hoveredEdgeId: string | null;
  vfx: CanvasVfxState;
  timeSec: number;
  shipId: ShipId;
  modularDesign?: ModularShipDesign | null;
  activeStance?: ShipStanceId | null;
  shipAssets?: Record<string, HTMLImageElement | null>;
  getEdgeFuelDisplay?: (edge: WormholeEdge) => number;
  exitSignal?: ExitSignalState;
  triangulationZone?: TriangulationZone | null;
  playerHullRatio?: number;
  reducedMotion?: boolean;
  reduceEffects?: boolean;
  safeInsetBottomPx?: number;
  offscreenArrowsOut?: OffscreenArrowTarget[];
}

interface ScreenBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function boxesOverlap(a: ScreenBox, b: ScreenBox): boolean {
  return !(a.x2 <= b.x1 || a.x1 >= b.x2 || a.y2 <= b.y1 || a.y1 >= b.y2);
}

export function renderStarMap(params: RenderStarMapParams): void {
  const {
    ctx,
    width,
    height,
    map,
    cam,
    stars,
    currentNodeId,
    selectedNodeId,
    selectedEdgeId,
    hoveredNodeId,
    hoveredEdgeId,
    vfx,
    timeSec,
    shipId,
    modularDesign,
    activeStance,
    shipAssets,
    getEdgeFuelDisplay,
    exitSignal,
    triangulationZone,
    playerHullRatio = 1,
    reducedMotion = false,
    reduceEffects = false,
    safeInsetBottomPx = 28,
    offscreenArrowsOut,
  } = params;
  const ship = getShipBlueprint(shipId, modularDesign);
  const stanceAccent =
    shipId === 'shardwing'
      ? getShipStanceDef(activeStance).accentColor
      : ship.accentColor;

  ctx.fillStyle = THEME.obsidian;
  ctx.fillRect(0, 0, width, height);

  if (!reduceEffects) {
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      40,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72,
    );
    bgGrad.addColorStop(0, hexToRgba(stanceAccent, 0.055));
    bgGrad.addColorStop(1, 'rgba(7, 12, 18, 0)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  }

  let shakeX = 0;
  let shakeY = 0;
  if (vfx.shakeTime > 0 && !reducedMotion) {
    shakeX = (Math.random() - 0.5) * vfx.shakeMagnitude;
    shakeY = (Math.random() - 0.5) * vfx.shakeMagnitude;
  }

  // Frustum-culled low-noise starfield (opacity strictly 0.15..0.35)
  const starScale = reduceEffects ? 0.75 : 1;
  for (const star of stars) {
    const sx = (((star.x - cam.x * star.parallax) % width) + width) % width;
    const sy = (((star.y - cam.y * star.parallax) % height) + height) % height;
    if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
    ctx.fillStyle = star.tint;
    const twinkle = reducedMotion
      ? 0.9
      : 0.8 + Math.sin(timeSec * 1.2 + star.x) * 0.2;
    ctx.globalAlpha = Math.min(0.35, Math.max(0.12, star.alpha * twinkle * starScale));
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.5, star.r), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // World-space frustum bounds with padding for 60fps culling
  const safeZoom = Math.max(0.35, cam.zoom);
  const halfViewW = width / (2 * safeZoom);
  const halfViewH = height / (2 * safeZoom);
  const cullPad = 140 / safeZoom;
  const viewMinX = cam.x - halfViewW - cullPad;
  const viewMaxX = cam.x + halfViewW + cullPad;
  const viewMinY = cam.y - halfViewH - cullPad;
  const viewMaxY = cam.y + halfViewH + cullPad;

  ctx.save();
  ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  const gridStep = 180;
  const startX = Math.floor((cam.x - halfViewW) / gridStep) * gridStep;
  const endX = cam.x + halfViewW + gridStep;
  const startY = Math.floor((cam.y - halfViewH) / gridStep) * gridStep;
  const endY = cam.y + halfViewH + gridStep;

  // Crisp subtle coordinate grid (0.06-0.08 opacity)
  ctx.strokeStyle = hexToRgba(stanceAccent, reduceEffects ? 0.05 : 0.072);
  ctx.lineWidth = 1 / safeZoom;
  for (let gx = startX; gx <= endX; gx += gridStep) {
    ctx.beginPath();
    ctx.moveTo(gx, startY);
    ctx.lineTo(gx, endY);
    ctx.stroke();
  }
  for (let gy = startY; gy <= endY; gy += gridStep) {
    ctx.beginPath();
    ctx.moveTo(startX, gy);
    ctx.lineTo(endX, gy);
    ctx.stroke();
  }

  const nodeMap = new Map<string, StarNode>();
  map.nodes.forEach((n) => nodeMap.set(n.id, n));
  const currentNode = nodeMap.get(currentNodeId);

  // --- TRIANGULATION ZONE / DEEP FIELD BOUNDED EXIT REGION ---
  if (triangulationZone && !exitSignal?.exitLocated) {
    ctx.save();
    const {centerX, centerY, radius, spreadLabel, fromDeepField, tightLock} =
      triangulationZone;
    const safeR = Math.max(24, radius);
    const zoneGrad = ctx.createRadialGradient(
      centerX,
      centerY,
      safeR * 0.1,
      centerX,
      centerY,
      safeR,
    );
    zoneGrad.addColorStop(
      0,
      tightLock ? 'rgba(245, 158, 11, 0.18)' : 'rgba(34, 211, 238, 0.14)',
    );
    zoneGrad.addColorStop(
      0.7,
      tightLock ? 'rgba(245, 158, 11, 0.08)' : 'rgba(34, 211, 238, 0.07)',
    );
    zoneGrad.addColorStop(1, 'rgba(7, 12, 18, 0)');
    ctx.fillStyle = zoneGrad;
    ctx.beginPath();
    ctx.arc(centerX, centerY, safeR, 0, Math.PI * 2);
    ctx.fill();

    // Rotating dashed telemetry perimeter
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(timeSec * 0.12);
    ctx.strokeStyle = tightLock
      ? 'rgba(251, 191, 36, 0.78)'
      : 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = tightLock ? 2.4 : 1.8;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, safeR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Crosshair & Zone label
    ctx.strokeStyle = tightLock
      ? 'rgba(251, 191, 36, 0.45)'
      : 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(centerX - 14, centerY);
    ctx.lineTo(centerX + 14, centerY);
    ctx.moveTo(centerX, centerY - 14);
    ctx.lineTo(centerX, centerY + 14);
    ctx.stroke();

    const zoneText = fromDeepField
      ? 'DEEP FIELD EXIT REGION'
      : tightLock
        ? `EXIT ZONE LOCK (${spreadLabel})`
        : `TRIANGULATION ZONE (${spreadLabel})`;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const zw = ctx.measureText(zoneText).width + 14;
    ctx.fillStyle = 'rgba(7, 12, 18, 0.86)';
    ctx.strokeStyle = tightLock
      ? 'rgba(251, 191, 36, 0.7)'
      : 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 1.1;
    drawRoundedRect(
      ctx,
      centerX - zw / 2,
      centerY - safeR - 18,
      zw,
      18,
      4,
    );
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tightLock ? '#fde68a' : '#67e8f9';
    ctx.fillText(zoneText, centerX, centerY - safeR - 9);
    ctx.restore();
  }

  // Logged triangulation reading anchor beacons
  if (exitSignal && exitSignal.triangulationReadings.length > 0) {
    ctx.save();
    for (const tr of exitSignal.triangulationReadings) {
      ctx.strokeStyle = tr.reliable
        ? 'rgba(34, 211, 238, 0.55)'
        : 'rgba(245, 158, 11, 0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tr.x, tr.y - 24);
      ctx.lineTo(tr.x + 6, tr.y - 18);
      ctx.lineTo(tr.x, tr.y - 12);
      ctx.lineTo(tr.x - 6, tr.y - 18);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (currentNode) {
    const precisionRangeExtra =
      shipId === 'shardwing' && activeStance === 'precision' ? 1 : 0;
    ctx.strokeStyle = hexToRgba(stanceAccent, 0.16);
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(currentNode.x, currentNode.y, 260, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(
      currentNode.x,
      currentNode.y,
      440 + (ship.modifiers.sensorRangeBonus + precisionRangeExtra) * 120,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // --- DIRECTIONAL SENSORS ARC (Sensors Lv.3+ or Event Direction Hint) ---
    const curRead = exitSignal?.currentReading;
    const bearing =
      curRead?.bearingRad ?? exitSignal?.eventDirectionHintRad ?? undefined;
    if (bearing !== undefined && !exitSignal?.exitLocated) {
      const halfAngle = curRead?.bearingHalfAngleRad ?? 0.42;
      const interfered = Boolean(curRead?.interfered);
      const jitter = interfered ? Math.sin(timeSec * 14) * 0.12 : 0;
      const startA = bearing + jitter - halfAngle;
      const endA = bearing + jitter + halfAngle;
      const arcR = 132 + Math.sin(timeSec * 3.2) * 6;

      ctx.save();
      const arcGrad = ctx.createRadialGradient(
        currentNode.x,
        currentNode.y,
        24,
        currentNode.x,
        currentNode.y,
        Math.max(30, arcR),
      );
      arcGrad.addColorStop(
        0,
        interfered ? 'rgba(245, 158, 11, 0.04)' : 'rgba(34, 211, 238, 0.05)',
      );
      arcGrad.addColorStop(
        0.75,
        interfered ? 'rgba(245, 158, 11, 0.24)' : 'rgba(34, 211, 238, 0.24)',
      );
      arcGrad.addColorStop(1, 'rgba(7, 12, 18, 0)');

      ctx.fillStyle = arcGrad;
      ctx.beginPath();
      ctx.moveTo(currentNode.x, currentNode.y);
      ctx.arc(currentNode.x, currentNode.y, Math.max(20, arcR), startA, endA);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = interfered
        ? 'rgba(245, 158, 11, 0.88)'
        : 'rgba(34, 211, 238, 0.9)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(currentNode.x, currentNode.y, Math.max(20, arcR), startA, endA);
      ctx.stroke();

      // Bearing center chevron tick
      const midA = bearing + jitter;
      const tx = currentNode.x + Math.cos(midA) * (arcR + 10);
      const ty = currentNode.y + Math.sin(midA) * (arcR + 10);
      ctx.translate(tx, ty);
      ctx.rotate(midA);
      ctx.fillStyle = interfered ? '#fbbf24' : '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const reachableNodes = new Set<string>();
  for (const edge of map.edges) {
    if (edge.collapsed) continue;
    if (edge.from === currentNodeId) reachableNodes.add(edge.to);
    else if (edge.to === currentNodeId && !edge.directed) {
      reachableNodes.add(edge.from);
    }
  }

  // Track which unknown ('rumored') nodes are adjacent to known/reachable space for off-screen '?' edge arrows
  const revealedUnknownIds = new Set<string>();

  for (const edge of map.edges) {
    const a = nodeMap.get(edge.from);
    const b = nodeMap.get(edge.to);
    if (!a || !b) continue;
    if (a.visibility === 'hidden' || b.visibility === 'hidden') continue;
    const connectedToKnown =
      a.visibility === 'visited' ||
      b.visibility === 'visited' ||
      a.visibility === 'scanned' ||
      b.visibility === 'scanned';
    if (!connectedToKnown) continue;

    if (!edge.collapsed) {
      if (a.visibility === 'rumored') revealedUnknownIds.add(a.id);
      if (b.visibility === 'rumored') revealedUnknownIds.add(b.id);
    }

    const {cx, cy} = getEdgeControlPoint(a, b, edge.id);

    // Viewport frustum culling for wormhole edges
    const edgeMinX = Math.min(a.x, b.x, cx);
    const edgeMaxX = Math.max(a.x, b.x, cx);
    const edgeMinY = Math.min(a.y, b.y, cy);
    const edgeMaxY = Math.max(a.y, b.y, cy);
    if (
      edgeMaxX < viewMinX ||
      edgeMinX > viewMaxX ||
      edgeMaxY < viewMinY ||
      edgeMinY > viewMaxY
    ) {
      continue;
    }
    const isConnectedToShip =
      edge.from === currentNodeId || edge.to === currentNodeId;
    const isHighlighted =
      edge.id === selectedEdgeId ||
      edge.id === hoveredEdgeId ||
      (isConnectedToShip &&
        (edge.to === selectedNodeId ||
          edge.from === selectedNodeId ||
          edge.to === hoveredNodeId ||
          edge.from === hoveredNodeId));

    ctx.save();
    if (edge.collapsed) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 7]);
    } else if (!edge.surveyed) {
      ctx.strokeStyle = isHighlighted
        ? ship.accentColor
        : isConnectedToShip
          ? 'rgba(148, 197, 214, 0.65)'
          : 'rgba(100, 130, 150, 0.35)';
      ctx.lineWidth = isHighlighted ? 3 : 1.9;
      ctx.setLineDash([7, 7]);
      if (isHighlighted) {
        ctx.lineDashOffset = -timeSec * 36;
      }
    } else {
      const baseColor =
        edge.stability === 'collapsing' || edge.hazard === 'hull_stress'
          ? THEME.crimson
          : edge.stability === 'decaying' || edge.hazard !== 'none'
            ? THEME.amber
            : THEME.cyan;
      ctx.strokeStyle = isHighlighted ? '#fef08a' : baseColor;
      ctx.globalAlpha = isHighlighted ? 1 : isConnectedToShip ? 0.88 : 0.45;
      ctx.lineWidth = isHighlighted ? 3.4 : isConnectedToShip ? 2.4 : 1.7;
      if (edge.singleUse) {
        ctx.setLineDash([12, 4]);
      }
    }

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(cx, cy, b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    if (
      !edge.collapsed &&
      edge.surveyed &&
      (isConnectedToShip || isHighlighted)
    ) {
      const pulseT =
        (timeSec * 0.45 +
          (edge.id.charCodeAt(edge.id.length - 1) % 7) * 0.14) %
        1;
      const pt = evalQuadBezier(pulseT, a.x, a.y, cx, cy, b.x, b.y);
      ctx.fillStyle = isHighlighted ? ship.accentColor : THEME.cyan;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isHighlighted ? 3.5 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const mid = evalQuadBezier(0.5, a.x, a.y, cx, cy, b.x, b.y);
    if (
      !edge.collapsed &&
      (isConnectedToShip || isHighlighted || edge.surveyed)
    ) {
      if (edge.surveyed && edge.directed) {
        const ch = evalQuadBezier(0.62, a.x, a.y, cx, cy, b.x, b.y);
        ctx.save();
        ctx.translate(ch.x, ch.y);
        ctx.rotate(ch.angle);
        ctx.fillStyle = THEME.amber;
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-5, -5);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (!edge.surveyed && isConnectedToShip) {
        ctx.fillStyle = '#0c1824';
        ctx.strokeStyle = isHighlighted ? ship.accentColor : '#648da3';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(mid.x, mid.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHighlighted ? ship.accentColor : '#9ec5da';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', mid.x, mid.y + 0.5);
      } else if (edge.surveyed && (isConnectedToShip || isHighlighted)) {
        const hazMark =
          edge.hazard === 'radiation'
            ? '☢'
            : edge.hazard === 'time_dilation'
              ? '⏳'
              : edge.hazard === 'hull_stress'
                ? '⚡'
                : '';
        const dispFuel = getEdgeFuelDisplay
          ? getEdgeFuelDisplay(edge)
          : edge.fuelCost;
        const badgeText = `${dispFuel}F${hazMark ? ' ' + hazMark : ''}`;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const bw = ctx.measureText(badgeText).width + 10;
        ctx.fillStyle = 'rgba(7, 12, 18, 0.9)';
        ctx.strokeStyle =
          edge.hazard !== 'none' || edge.stability === 'collapsing'
            ? THEME.crimson
            : edge.stability === 'decaying'
              ? THEME.amber
              : THEME.cyan;
        ctx.lineWidth = 1.2;
        drawRoundedRect(ctx, mid.x - bw / 2, mid.y - 9, bw, 18, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = THEME.textPrimary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, mid.x, mid.y + 0.5);
      }
    }

    ctx.restore();
  }

  // --- SIGNAL HISTORY HEAT-TRAIL OVERLAY ---
  if (exitSignal?.signalHistoryOverlayOn) {
    for (const node of map.nodes) {
      const hist = exitSignal.signalHistory[node.id];
      if (!hist || node.visibility === 'hidden') continue;
      const heat = getSignalHeatColor(hist.bars);
      const auraR = Math.max(18, 28 + hist.bars * 4 + Math.sin(timeSec * 3) * 2);

      ctx.save();
      const grad = ctx.createRadialGradient(
        node.x,
        node.y,
        6,
        node.x,
        node.y,
        auraR,
      );
      grad.addColorStop(0, heat.fill);
      grad.addColorStop(1, 'rgba(7, 12, 18, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(node.x, node.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = heat.stroke;
      ctx.lineWidth = hist.bars >= 4 ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc(node.x, node.y, Math.max(12, 23 + hist.bars * 1.4), 0, Math.PI * 2);
      ctx.stroke();

      // Compact heat badge (e.g. "3/5" or "4/5?")
      const badge = `${hist.bars}/5${hist.uncertain ? '?' : ''}`;
      ctx.font = '800 9px "JetBrains Mono", monospace';
      const bw = ctx.measureText(badge).width + 8;
      ctx.fillStyle = heat.badgeBg;
      ctx.strokeStyle = heat.stroke;
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, node.x - bw / 2, node.y - 38, bw, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = heat.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, node.x, node.y - 31);
      ctx.restore();
    }
  }

  // Tight triangulation candidate highlights
  const tightCandidates = new Set<string>(
    triangulationZone?.tightLock ? triangulationZone.candidateNodeIds : [],
  );

  const visibleNodesForLabels: StarNode[] = [];
  for (const node of map.nodes) {
    if (node.visibility === 'hidden') continue;
    // Viewport frustum culling for star nodes
    if (
      node.x < viewMinX ||
      node.x > viewMaxX ||
      node.y < viewMinY ||
      node.y > viewMaxY
    ) {
      continue;
    }

    visibleNodesForLabels.push(node);

    if (tightCandidates.has(node.id)) {
      ctx.save();
      const r = Math.max(10, 26 + Math.sin(timeSec * 5.2) * 4);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    drawSystemMarker(
      ctx,
      node,
      timeSec,
      node.id === currentNodeId,
      node.id === selectedNodeId || node.id === hoveredNodeId,
      reachableNodes.has(node.id),
      map.sectorNumber,
      stanceAccent,
      shipAssets?.old_navy_shipyard ?? null,
    );
  }

  // Pulsing beacon aura around Exit Wormhole once located!
  if (exitSignal?.exitLocated) {
    const exitNode = nodeMap.get(map.exitNodeId);
    if (exitNode && exitNode.visibility !== 'hidden') {
      ctx.save();
      const p1 = (timeSec * 0.7) % 1;
      const p2 = (timeSec * 0.7 + 0.5) % 1;
      for (const p of [p1, p2]) {
        const rr = Math.max(8, 28 + p * 48);
        ctx.strokeStyle = p < 0.5 ? '#22d3ee' : '#f59e0b';
        ctx.globalAlpha = Math.max(0, (1 - p) * 0.65);
        ctx.lineWidth = 2.2 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.arc(exitNode.x, exitNode.y, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  // Celebratory Exit Located gravitational shockwave rings!
  if (vfx.exitRevealWave) {
    const w = vfx.exitRevealWave;
    const progress = Math.min(1, w.elapsed / Math.max(0.2, w.duration));
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const localP = Math.max(0, Math.min(1, progress * 1.25 - i * 0.14));
      if (localP <= 0 || localP >= 1) continue;
      const ringR = Math.max(8, 24 + localP * 240);
      ctx.strokeStyle = i % 2 === 0 ? '#22d3ee' : '#f59e0b';
      ctx.globalAlpha = Math.max(0, (1 - localP) * 0.9);
      ctx.lineWidth = Math.max(1, 4.5 * (1 - localP * 0.7));
      ctx.beginPath();
      ctx.arc(w.x, w.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  if (vfx.arrivalPulse) {
    const p = vfx.arrivalPulse;
    const t = Math.min(1, p.elapsed / 0.75);
    const radius = Math.max(4, 18 + t * 72);
    ctx.strokeStyle = p.color;
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.lineWidth = 3 * (1 - t * 0.6);
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  for (const probe of vfx.probes) {
    const t = Math.min(1, probe.elapsed / Math.max(0.05, probe.duration));
    const px = probe.fromX + (probe.toX - probe.fromX) * t;
    const py = probe.fromY + (probe.toY - probe.fromY) * t;
    const angle = Math.atan2(probe.toY - probe.fromY, probe.toX - probe.fromX);

    ctx.strokeStyle = probe.isScoutDrone
      ? 'rgba(20, 184, 166, 0.9)'
      : probe.isSensorMissile
        ? 'rgba(249, 115, 22, 0.85)'
        : 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = probe.isSensorMissile || probe.isScoutDrone ? 3 : 2.5;
    ctx.beginPath();
    ctx.moveTo(probe.fromX, probe.fromY);
    ctx.lineTo(px, py);
    ctx.stroke();

    drawTelemetryProbeCanvas(
      ctx,
      px,
      py,
      getConfig('assetProbeWidth'),
      timeSec,
      Boolean(probe.isSensorMissile),
      angle,
      Boolean(probe.isScoutDrone),
    );
  }

  const shipImg = shipAssets?.[ship.assetKey] ?? null;
  if (vfx.warp) {
    const w = vfx.warp;
    const rawT = Math.min(1, w.elapsed / Math.max(0.1, w.duration));
    const eased =
      rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
    const pos = evalQuadBezier(
      eased,
      w.fromX,
      w.fromY,
      w.ctrlX,
      w.ctrlY,
      w.toX,
      w.toY,
    );

    for (let i = 0; i < 4; i++) {
      const ringT = Math.max(0, eased - i * 0.07);
      const rp = evalQuadBezier(
        ringT,
        w.fromX,
        w.fromY,
        w.ctrlX,
        w.ctrlY,
        w.toX,
        w.toY,
      );
      ctx.strokeStyle = i % 2 === 0 ? ship.accentColor : ship.secondaryColor;
      ctx.globalAlpha = Math.max(0.06, 0.72 - i * 0.17);
      ctx.lineWidth = i === 0 ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, Math.max(2, 18 + i * 7), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    drawPlayerShipCanvas(
      ctx,
      pos.x,
      pos.y,
      pos.angle,
      ship,
      shipImg,
      timeSec,
      true,
      shipId === 'tessera' ? modularDesign : undefined,
      shipId === 'shardwing' ? activeStance : undefined,
      playerHullRatio,
      reducedMotion,
    );
  } else if (currentNode) {
    let idleAngle = 0;
    if (selectedNodeId && selectedNodeId !== currentNodeId) {
      const sel = nodeMap.get(selectedNodeId);
      if (sel) {
        idleAngle = Math.atan2(sel.y - currentNode.y, sel.x - currentNode.x);
      }
    }
    drawPlayerShipCanvas(
      ctx,
      currentNode.x,
      currentNode.y,
      idleAngle,
      ship,
      shipImg,
      timeSec,
      false,
      shipId === 'tessera' ? modularDesign : undefined,
      shipId === 'shardwing' ? activeStance : undefined,
      playerHullRatio,
      reducedMotion,
    );
  }

  ctx.restore();

  // ============================================================================
  // SCREEN-SPACE PASS 1: PRIORITY LABEL FILTERING & GREEDY DE-COLLISION
  // ============================================================================
  const occupiedBoxes: ScreenBox[] = [];
  // Reserve node icon circles as soft obstacles so labels avoid covering neighbor icons
  for (const node of visibleNodesForLabels) {
    const sp = worldToScreen(node.x, node.y, cam, width, height);
    const iconR =
      (node.isExit
        ? 24
        : node.type === 'station' || node.type === 'shipyard'
          ? 20
          : 15) * Math.min(1.15, Math.max(0.7, cam.zoom));
    occupiedBoxes.push({
      x1: sp.x - iconR,
      y1: sp.y - iconR,
      x2: sp.x + iconR,
      y2: sp.y + iconR,
    });
  }

  interface LabelCandidate {
    node: StarNode;
    priority: number;
    sx: number;
    sy: number;
    iconR: number;
    text: string;
    tagText: string | null;
    color: string;
  }

  const labelCandidates: LabelCandidate[] = [];
  const lowZoom = cam.zoom < 0.85;

  for (const node of visibleNodesForLabels) {
    const isCurrent = node.id === currentNodeId;
    const isSelected = node.id === selectedNodeId;
    const isHovered = node.id === hoveredNodeId;
    const isReachable = reachableNodes.has(node.id);
    const isLandmark =
      node.isExit ||
      node.type === 'station' ||
      node.type === 'shipyard' ||
      Boolean(node.relicSite?.discovered);
    const isRumored = node.visibility === 'rumored';

    // Hide low-priority labels when zoomed out (< 0.85); always show high-priority nodes
    let priority = 10;
    if (isSelected) priority = 100;
    else if (isHovered) priority = 95;
    else if (isCurrent) priority = 90;
    else if (node.isExit) priority = 85;
    else if (node.relicSite?.discovered) priority = 80;
    else if (node.type === 'shipyard' || node.type === 'station') priority = 75;
    else if (isReachable && !isRumored) priority = 55;
    else if (isReachable && isRumored) priority = 40;
    else if (!isRumored) priority = 25;
    else priority = 12;

    if (lowZoom && priority < 70) {
      continue;
    }

    const sp = worldToScreen(node.x, node.y, cam, width, height);
    if (sp.x < -60 || sp.x > width + 60 || sp.y < -40 || sp.y > height + 40) {
      continue;
    }

    const meta = SYSTEM_TYPE_META[node.type];
    const baseR =
      (node.isExit
        ? 26
        : node.type === 'station' || node.type === 'shipyard'
          ? 21
          : 16) * Math.min(1.2, Math.max(0.72, cam.zoom));

    const rawText = isRumored
      ? node.isExit
        ? 'EXIT SIGNAL'
        : `? ${node.code}`
      : node.name.toUpperCase();
    const text =
      rawText.length > 18 && !isSelected && !isHovered
        ? `${rawText.slice(0, 16)}…`
        : rawText;

    const color = node.isExit
      ? THEME.amber
      : isSelected || isHovered
        ? stanceAccent
        : isRumored
          ? '#8fb4c9'
          : meta.color;

    labelCandidates.push({
      node,
      priority,
      sx: sp.x + shakeX,
      sy: sp.y + shakeY,
      iconR: baseR,
      text,
      tagText: node.tags.length > 0 && !isRumored ? `[${node.tags[0]}]` : null,
      color,
    });
  }

  labelCandidates.sort((a, b) => b.priority - a.priority);

  ctx.save();
  ctx.font = '700 10.5px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  for (const cand of labelCandidates) {
    const textW = ctx.measureText(cand.text).width;
    const boxW = textW + 10;
    const boxH = 16;
    const pad = 5;

    // Candidate placements: below, above, right, left (greedy collision avoidance)
    const slots: Array<{x: number; y: number}> = [
      {x: cand.sx - boxW / 2, y: cand.sy + cand.iconR + pad},
      {x: cand.sx - boxW / 2, y: cand.sy - cand.iconR - pad - boxH},
      {x: cand.sx + cand.iconR + pad + 2, y: cand.sy - boxH / 2},
      {x: cand.sx - cand.iconR - pad - 2 - boxW, y: cand.sy - boxH / 2},
      {x: cand.sx - boxW / 2, y: cand.sy + cand.iconR + pad + boxH + 4},
    ];

    let chosen: ScreenBox | null = null;
    for (const sl of slots) {
      const box: ScreenBox = {
        x1: sl.x,
        y1: sl.y,
        x2: sl.x + boxW,
        y2: sl.y + boxH,
      };
      if (
        box.x1 < 6 ||
        box.x2 > width - 6 ||
        box.y1 < 6 ||
        box.y2 > height - 6
      ) {
        continue;
      }
      const collides = occupiedBoxes.some((ob) => boxesOverlap(box, ob));
      if (!collides) {
        chosen = box;
        break;
      }
    }

    // Always force selected/current/exit even if tight
    if (!chosen && cand.priority >= 85) {
      const sx = Math.max(8, Math.min(width - boxW - 8, cand.sx - boxW / 2));
      const sy = Math.max(
        8,
        Math.min(height - boxH - 8, cand.sy + cand.iconR + pad),
      );
      chosen = {x1: sx, y1: sy, x2: sx + boxW, y2: sy + boxH};
    }

    if (!chosen) continue;

    occupiedBoxes.push({
      x1: chosen.x1 - 2,
      y1: chosen.y1 - 2,
      x2: chosen.x2 + 2,
      y2: chosen.y2 + 2,
    });

    ctx.fillStyle = 'rgba(7, 12, 18, 0.86)';
    ctx.strokeStyle =
      cand.priority >= 90
        ? hexToRgba(stanceAccent, 0.72)
        : 'rgba(30, 51, 71, 0.85)';
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, chosen.x1, chosen.y1, boxW, boxH, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cand.color;
    ctx.textAlign = 'center';
    ctx.fillText(
      cand.text,
      chosen.x1 + boxW / 2,
      chosen.y1 + boxH / 2 + 0.5,
    );

    if (cand.tagText && cam.zoom >= 0.82) {
      ctx.save();
      ctx.font = '700 9px "JetBrains Mono", monospace';
      const tw = ctx.measureText(cand.tagText).width + 8;
      const tBox: ScreenBox = {
        x1: chosen.x1 + (boxW - tw) / 2,
        y1: chosen.y2 + 2,
        x2: chosen.x1 + (boxW + tw) / 2,
        y2: chosen.y2 + 15,
      };
      if (!occupiedBoxes.some((ob) => boxesOverlap(tBox, ob))) {
        occupiedBoxes.push(tBox);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, tBox.x1, tBox.y1, tw, 13, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = THEME.amber;
        ctx.textAlign = 'center';
        ctx.fillText(cand.tagText, (tBox.x1 + tBox.x2) / 2, tBox.y1 + 6.5);
      }
      ctx.restore();
    }
  }
  ctx.restore();

  // ============================================================================
  // SCREEN-SPACE PASS 2: OFF-SCREEN UNKNOWN '?' DIRECTIONAL EDGE ARROWS
  // ============================================================================
  if (offscreenArrowsOut) {
    offscreenArrowsOut.length = 0;
  }

  const arrowPadX = 24;
  const arrowPadTop = 54;
  const arrowPadBottom = Math.max(28, safeInsetBottomPx);
  const centerScreenX = width * 0.5;
  const centerScreenY = (arrowPadTop + (height - arrowPadBottom)) * 0.5;
  const halfBoundX = Math.max(20, width * 0.5 - arrowPadX);
  const halfBoundY = Math.max(20, (height - arrowPadTop - arrowPadBottom) * 0.5);

  const arrowPlaced: Array<{x: number; y: number}> = [];
  const offscreenList: Array<{node: StarNode; sx: number; sy: number; dist: number}> = [];

  for (const uId of revealedUnknownIds) {
    const node = nodeMap.get(uId);
    if (!node || node.visibility !== 'rumored') continue;
    const sp = worldToScreen(node.x, node.y, cam, width, height);
    const inBounds =
      sp.x >= 16 &&
      sp.x <= width - 16 &&
      sp.y >= 16 &&
      sp.y <= height - 16;
    if (!inBounds) {
      const dist = Math.hypot(sp.x - centerScreenX, sp.y - centerScreenY);
      offscreenList.push({node, sx: sp.x, sy: sp.y, dist});
    }
  }

  offscreenList.sort((a, b) => a.dist - b.dist);

  ctx.save();
  for (const item of offscreenList.slice(0, 8)) {
    const dx = item.sx - centerScreenX;
    const dy = item.sy - centerScreenY;
    const scaleX = Math.abs(dx) > 0.001 ? halfBoundX / Math.abs(dx) : Infinity;
    const scaleY = Math.abs(dy) > 0.001 ? halfBoundY / Math.abs(dy) : Infinity;
    const t = Math.min(scaleX, scaleY);
    const ax = Math.max(
      arrowPadX,
      Math.min(width - arrowPadX, centerScreenX + dx * t),
    );
    const ay = Math.max(
      arrowPadTop,
      Math.min(height - arrowPadBottom, centerScreenY + dy * t),
    );

    // Avoid crowding identical edge sectors
    if (arrowPlaced.some((p) => Math.hypot(p.x - ax, p.y - ay) < 34)) {
      continue;
    }
    arrowPlaced.push({x: ax, y: ay});

    const angle = Math.atan2(dy, dx);
    const isExit = Boolean(item.node.isExit);
    const strokeCol = isExit ? THEME.amber : '#67e8f9';

    if (offscreenArrowsOut) {
      offscreenArrowsOut.push({
        nodeId: item.node.id,
        screenX: ax,
        screenY: ay,
        worldX: item.node.x,
        worldY: item.node.y,
        angle,
        isExit,
      });
    }

    // Crisp subtle pill + directional chevron
    ctx.save();
    ctx.translate(ax, ay);
    ctx.fillStyle = 'rgba(7, 12, 18, 0.88)';
    ctx.strokeStyle = isExit
      ? 'rgba(245, 158, 11, 0.85)'
      : 'rgba(103, 232, 249, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Directional chevron outside the badge rim
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = strokeCol;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(12, -4.5);
    ctx.lineTo(13.5, 0);
    ctx.lineTo(12, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = strokeCol;
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isExit ? '◎' : '?', 0, 0.5);
    ctx.restore();
  }
  ctx.restore();

  if (vfx.damageFlash > 0 && !reduceEffects) {
    ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.35, vfx.damageFlash * 0.45)})`;
    ctx.fillRect(0, 0, width, height);
  }
}

// ============================================================================
// SPRITE & SVG ART HELPERS FOR EVENTS, ENCOUNTERS & DOSSIERS
// ============================================================================

export function ShipSpriteImg({
  shipId = 'vanguard',
  modularDesign,
  className = 'w-full h-full',
  faceRight = false,
  silhouette = false,
}: {
  shipId?: ShipId;
  modularDesign?: ModularShipDesign | null;
  className?: string;
  faceRight?: boolean;
  silhouette?: boolean;
}) {
  const ship = getShipBlueprint(shipId, modularDesign);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [ship.spriteUrl]);

  const flipClass =
    faceRight && ship.baseFacing === 'left' ? '-scale-x-100' : '';

  if (imgFailed || !ship.spriteUrl) {
    if (shipId === 'halcyon') {
      return (
        <HalcyonShipArt
          view={silhouette ? 'locked' : 'map'}
          className={className}
        />
      );
    }
    if (shipId === 'tessera' && modularDesign) {
      return <ModularShipVector design={modularDesign} className={className} />;
    }
    return (
      <svg viewBox="0 0 100 100" className={className} aria-label={ship.name}>
        <polygon
          points="86,50 18,18 34,50 18,82"
          fill={silhouette ? '#020617' : '#0f1d2c'}
          stroke={silhouette ? '#475569' : ship.accentColor}
          strokeWidth="4"
        />
        <circle
          cx="48"
          cy="50"
          r="10"
          fill={silhouette ? '#334155' : ship.accentColor}
        />
      </svg>
    );
  }

  return (
    <img
      src={ship.spriteUrl}
      alt={silhouette ? 'Locked Vessel Silhouette' : ship.name}
      draggable={false}
      onError={() => setImgFailed(true)}
      style={
        silhouette
          ? {
              filter:
                'brightness(0.08) contrast(1.4) drop-shadow(0 0 4px rgba(148,163,184,0.45))',
            }
          : undefined
      }
      className={`${className} ${flipClass} object-contain select-none`}
    />
  );
}

/**
 * Mode-transformed SVG wing-geometry badge for Shardwing "Talon Crest" showing
 * distinct compact folded (Bastion), swept-back aerodynamic (Vector), or flared
 * targeting sensor (Precision) silhouette geometry.
 */
export function ShardwingStanceBadgeSvg({
  stance = 'bastion',
  className = 'w-10 h-6',
}: {
  stance?: ShipStanceId | null;
  className?: string;
}) {
  const def = getShipStanceDef(stance);
  const c = def.accentColor;
  const s = def.secondaryColor;
  return (
    <svg
      viewBox="0 0 80 48"
      className={className}
      aria-label={`${def.name} wing geometry`}>
      <rect width="80" height="48" rx="4" fill="#060c13" />
      {def.id === 'bastion' && (
        <g>
          {/* Compact folded armored wings + hex shield */}
          <polygon
            points="16,12 52,12 64,24 52,36 16,36 10,24"
            fill="none"
            stroke={c}
            strokeOpacity="0.45"
            strokeDasharray="4 2"
            strokeWidth="1.4"
          />
          <polygon
            points="22,16 54,19 66,24 54,29 22,32 16,24"
            fill="#0d1b2a"
            stroke={c}
            strokeWidth="2"
          />
          <line x1="28" y1="17" x2="28" y2="31" stroke={s} strokeWidth="1.6" />
          <line x1="42" y1="18" x2="42" y2="30" stroke={s} strokeWidth="1.6" />
        </g>
      )}
      {def.id === 'vector' && (
        <g>
          {/* Sharply swept-back aerodynamic speed wings */}
          <polygon
            points="70,24 38,18 10,6 24,20 12,24 24,28 10,42 38,30"
            fill="#1a1408"
            stroke={c}
            strokeWidth="2"
          />
          <line x1="6" y1="18" x2="18" y2="18" stroke={s} strokeWidth="1.8" />
          <line x1="4" y1="24" x2="15" y2="24" stroke={c} strokeWidth="2.2" />
          <line x1="6" y1="30" x2="18" y2="30" stroke={s} strokeWidth="1.8" />
        </g>
      )}
      {def.id === 'precision' && (
        <g>
          {/* Extended flared sensor/targeting wings + forward lock reticle */}
          <polygon
            points="64,24 44,18 32,4 22,16 14,24 22,32 32,44 44,30"
            fill="#1f0b12"
            stroke={c}
            strokeWidth="2"
          />
          <path
            d="M 60 12 A 16 16 0 0 1 60 36"
            fill="none"
            stroke={s}
            strokeWidth="1.8"
          />
          <circle cx="68" cy="24" r="3" fill={s} />
        </g>
      )}
    </svg>
  );
}

/**
 * Compact 5-subsystem lineage color badge row for Tessera modular cruisers
 * so mixed builds clearly showcase their Core, Engines, Electronics, Weapons & Spec.
 */
export function ModularPartBadges({
  design,
  compact = false,
}: {
  design: ModularShipDesign;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {CATEGORY_ORDER.map((cat) => {
        const lin = design[cat];
        const lMeta = MODULAR_LINEAGES[lin];
        return (
          <span
            key={cat}
            title={`${CATEGORY_META[cat].label}: ${lMeta.shortName}`}
            style={{
              borderColor: `${lMeta.accentColor}88`,
              color: lMeta.accentColor,
              backgroundColor: `rgba(${lMeta.accentRgb}, 0.14)`,
            }}
            className={`rounded border font-black uppercase leading-none ${
              compact ? 'px-1 py-0.5 text-[8px]' : 'px-1.5 py-0.5 text-[9px]'
            }`}>
            {CATEGORY_META[cat].shortLabel}·{lMeta.shortName.slice(0, 3)}
          </span>
        );
      })}
    </div>
  );
}

/**
 * Crisp lineage cruiser silhouette/icon for Shipyard Archive row headers.
 */
export function TesseraLineageSprite({
  lineage,
  dimmed = false,
  glowing = false,
  className = 'w-12 h-7',
}: {
  lineage: ModularLineage;
  dimmed?: boolean;
  glowing?: boolean;
  className?: string;
}) {
  const asset = TESSERA_LINEAGE_ASSETS[lineage];
  const meta = MODULAR_LINEAGES[lineage];
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [asset.spriteUrl]);

  if (failed) {
    return (
      <div
        className={`${className} rounded border border-slate-700/60 flex items-center justify-center text-[9px] font-black`}
        style={{color: meta.accentColor}}>
        {meta.shortName.slice(0, 3)}
      </div>
    );
  }

  return (
    <img
      src={asset.spriteUrl}
      alt={`${meta.name} Tessera Cruiser`}
      draggable={false}
      onError={() => setFailed(true)}
      style={{
        filter: dimmed
          ? 'grayscale(0.85) brightness(0.55)'
          : glowing
            ? `drop-shadow(0 0 6px rgba(${meta.accentRgb}, 0.75))`
            : undefined,
      }}
      className={`${className} ${asset.baseFacing === 'left' ? '-scale-x-100' : ''} object-contain select-none transition-all ${
        dimmed ? 'opacity-40' : 'opacity-100'
      }`}
    />
  );
}

/**
 * Interactive Tessera-class preview card layering the crisp lineage hull PNG
 * (`object-contain`, never stretched) with dynamic modular part glow/badges AND
 * a clean toggle to inspect the part-by-part `<ModularShipVector />` schematic!
 */
export function TesseraHullShowcase({
  design,
  className = 'h-36 sm:h-40',
  allowToggle = true,
  defaultView = 'hull',
}: {
  design: ModularShipDesign;
  className?: string;
  allowToggle?: boolean;
  defaultView?: 'hull' | 'schematic';
}) {
  const [viewMode, setViewMode] = useState<'hull' | 'schematic'>(defaultView);
  const stats = computeModularDesignStats(design);
  const asset = getTesseraAssetInfo(design);
  const visualMeta = MODULAR_LINEAGES[asset.lineage];
  const engMeta = MODULAR_LINEAGES[design.engines];
  const specMeta = MODULAR_LINEAGES[design.specialization];

  return (
    <div
      className={`relative rounded-lg border overflow-hidden bg-[#060c13] flex flex-col justify-between ${className}`}
      style={{
        borderColor: `${stats.accentColor}77`,
        backgroundImage: `linear-gradient(to right, rgba(${stats.accentRgb}, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(${stats.accentRgb}, 0.08) 1px, transparent 1px)`,
        backgroundSize: '20px 20px',
      }}>
      {/* Top Overlay: Visual Lineage Label + HULL ART / SCHEMATIC Toggle */}
      <div className="relative z-10 flex items-center justify-between gap-1.5 px-2 pt-1.5">
        <span
          className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#070c12]/90 border truncate"
          style={{
            borderColor: `${visualMeta.accentColor}66`,
            color: visualMeta.accentColor,
          }}>
          {visualMeta.shortName} HULL · PWR {stats.powerUsed}/{stats.powerOutput}
        </span>

        {allowToggle && (
          <div className="flex items-center rounded bg-[#070c12]/90 border border-slate-700/80 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('hull')}
              style={
                viewMode === 'hull'
                  ? {backgroundColor: stats.accentColor, color: '#020617'}
                  : undefined
              }
              className={`px-2 py-0.5 rounded text-[9px] font-black transition-colors ${
                viewMode === 'hull'
                  ? ''
                  : 'text-slate-300 hover:text-white'
              }`}>
              HULL ART
            </button>
            <button
              type="button"
              onClick={() => setViewMode('schematic')}
              style={
                viewMode === 'schematic'
                  ? {backgroundColor: stats.accentColor, color: '#020617'}
                  : undefined
              }
              className={`px-2 py-0.5 rounded text-[9px] font-black transition-colors ${
                viewMode === 'schematic'
                  ? ''
                  : 'text-slate-300 hover:text-white'
              }`}>
              SCHEMATIC
            </button>
          </div>
        )}
      </div>

      {/* Center Artwork or Interactive Modular Vector Schematic */}
      {viewMode === 'schematic' ? (
        <div className="flex-1 min-h-0 w-full flex items-center justify-center px-1">
          <ProceduralShipArt
            shipId="tessera"
            view="top"
            modularDesign={design}
            showSystemZones={false}
            className="w-full h-full"
          />
        </div>
      ) : (
        <div className="relative flex-1 min-h-0 w-full flex items-center justify-center px-4 py-1">
          {/* Dynamic Specialization & Engines Radial Glow Backdrop */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 46% 58% at 50% 50%, rgba(${specMeta.accentRgb}, 0.24) 0%, rgba(${engMeta.accentRgb}, 0.1) 48%, transparent 78%)`,
            }}
          />
          <ProceduralShipArt
            shipId="tessera"
            view="map"
            modularDesign={design}
            useRasterArt
            className="relative z-10 w-full h-full max-h-full"
          />
        </div>
      )}

      {/* Bottom Strip: 5 Equipped Modular Subsystem Lineage Badges */}
      <div className="relative z-10 px-2 pb-1.5 flex items-center justify-center">
        <ModularPartBadges design={design} compact />
      </div>
    </div>
  );
}

function AssetImgWithFallback({
  src,
  alt,
  className,
  fallback,
}: {
  src: string;
  alt: string;
  className: string;
  fallback: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (failed) return <>{fallback}</>;
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      onError={() => setFailed(true)}
      className={`${className} object-contain select-none`}
    />
  );
}

export function ManifestArtSvg({
  artKey,
  shipId = 'vanguard',
  modularDesign,
  className = 'w-14 h-14',
}: {
  artKey:
    | 'ship'
    | 'gate'
    | 'station'
    | 'derelict'
    | 'probe'
    | 'corsair'
    | 'drone'
    | 'phaseloom'
    | 'barnacle'
    | 'shipyard';
  shipId?: ShipId;
  modularDesign?: ModularShipDesign | null;
  className?: string;
}) {
  switch (artKey) {
    case 'ship':
      return (
        <ShipSpriteImg
          shipId={shipId}
          modularDesign={modularDesign}
          className={className}
          faceRight
        />
      );
    case 'shipyard':
      return (
        <AssetImgWithFallback
          src={OLD_NAVY_SHIPYARD_ASSET_URL}
          alt="Old Navy Shipyard"
          className={className}
          fallback={
            <svg viewBox="0 0 100 100" className={className} aria-label="Old Navy Shipyard">
              <polygon
                points="50,8 88,29 88,71 50,92 12,71 12,29"
                fill="#091826"
                stroke="#38bdf8"
                strokeWidth="4"
              />
              <rect
                x="28"
                y="36"
                width="44"
                height="28"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="3"
              />
              <circle cx="50" cy="50" r="8" fill="#38bdf8" />
            </svg>
          }
        />
      );
    case 'corsair':
      return (
        <AssetImgWithFallback
          src="assets/images/corsair_skiff.png"
          alt="Rift Corsair Skiff"
          className={className}
          fallback={
            <svg viewBox="0 0 100 100" className={className}>
              <polygon
                points="14,50 86,20 58,44 92,50 58,56 86,80"
                fill="#1f2937"
                stroke="#ef4444"
                strokeWidth="3.5"
              />
            </svg>
          }
        />
      );
    case 'drone':
      return (
        <AssetImgWithFallback
          src="assets/images/archon_drone.png"
          alt="Archon Sentinel Drone"
          className={className}
          fallback={
            <svg viewBox="0 0 100 100" className={className}>
              <polygon
                points="50,12 88,50 50,88 12,50"
                fill="#0f172a"
                stroke="#22d3ee"
                strokeWidth="3.5"
              />
            </svg>
          }
        />
      );
    case 'phaseloom':
      return (
        <AssetImgWithFallback
          src="assets/images/phaseloom_entity.png"
          alt="Phase-Loom Entity"
          className={className}
          fallback={
            <svg viewBox="0 0 100 100" className={className}>
              <polygon
                points="50,8 61,39 92,50 61,61 50,92 39,61 8,50 39,39"
                fill="none"
                stroke="#22d3ee"
                strokeWidth="3"
              />
            </svg>
          }
        />
      );
    case 'barnacle':
      return (
        <svg
          viewBox="0 0 100 100"
          className={className}
          aria-label="Void Barnacle Drifter">
          <path
            d="M22 64 C14 44, 28 20, 52 22 C76 24, 88 44, 78 66 C70 82, 32 82, 22 64 Z"
            fill="#1f2933"
            stroke="#84cc16"
            strokeWidth="3.5"
          />
          <polygon
            points="35,28 45,10 54,26"
            fill="#365314"
            stroke="#a3e635"
            strokeWidth="2.5"
          />
          <polygon
            points="58,28 72,14 72,34"
            fill="#365314"
            stroke="#a3e635"
            strokeWidth="2.5"
          />
          <circle cx="42" cy="52" r="7" fill="#bef264" fillOpacity="0.85" />
          <circle cx="62" cy="48" r="5" fill="#4ade80" fillOpacity="0.85" />
          <circle cx="52" cy="65" r="4" fill="#bef264" fillOpacity="0.7" />
        </svg>
      );
    case 'gate':
      return (
        <AssetImgWithFallback
          src="assets/images/horizon_gate.png"
          alt="Horizon Gate"
          className={className}
          fallback={
            <svg viewBox="0 0 100 100" className={className}>
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="#082f49"
                stroke="#22d3ee"
                strokeWidth="4"
              />
            </svg>
          }
        />
      );
    case 'station':
      return (
        <AssetImgWithFallback
          src="assets/images/orbital_station.png"
          alt="Deep-Space Relay Station"
          className={className}
          fallback={
            <svg viewBox="0 0 100 100" className={className}>
              <polygon
                points="34,12 66,12 88,34 88,66 66,88 34,88 12,66 12,34"
                fill="#0e1f30"
                stroke="#38bdf8"
                strokeWidth="4"
              />
            </svg>
          }
        />
      );
    case 'derelict':
      return (
        <AssetImgWithFallback
          src="assets/images/derelict_hulk.png"
          alt="Drifting Derelict"
          className={className}
          fallback={
            <svg viewBox="0 0 100 100" className={className}>
              <polygon
                points="12,38 56,22 88,46 66,76 20,66"
                fill="#1e293b"
                stroke="#fb923c"
                strokeWidth="3.5"
              />
            </svg>
          }
        />
      );
    case 'probe':
      return (
        <AssetImgWithFallback
          src="assets/images/survey_probe.png"
          alt="Telemetry Probe"
          className={className}
          fallback={
            <svg viewBox="0 0 100 100" className={className}>
              <polygon
                points="50,24 72,37 72,63 50,76 28,63 28,37"
                fill="#0f172a"
                stroke="#f59e0b"
                strokeWidth="3.5"
              />
            </svg>
          }
        />
      );
  }
}
