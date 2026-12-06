import React, {useCallback, useEffect, useRef} from 'react';
import {getConfig} from '../../constants';
import {
  CameraState,
  OffscreenArrowTarget,
  renderStarMap,
  screenToWorld,
  StarFieldDot,
} from '../../game/canvasRenderer';
import {computeTriangulationZone} from '../../game/exitSignal';
import {getEffectiveFuelCost} from '../../game/simulation';
import {TouchState} from '../../game/TouchMode';
import {CanvasVfxState, ExpeditionState} from '../../game/types';
import {
  createFixedStepper,
  gameAudio,
  GameState,
  prepareCanvas,
  useInput,
} from '../../utils/helper';
import {LAYOUT_CONFIG} from '../data/layoutConfig';

function distPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(
    0,
    Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq),
  );
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export interface StarMapCanvasProps {
  expRef: React.MutableRefObject<ExpeditionState>;
  cameraRef: React.MutableRefObject<CameraState>;
  vfxRef: React.MutableRefObject<CanvasVfxState>;
  hoveredRef: React.MutableRefObject<{
    nodeId: string | null;
    edgeId: string | null;
  }>;
  assetsRef: React.MutableRefObject<Record<string, HTMLImageElement | null>>;
  starsRef: React.MutableRefObject<StarFieldDot[]>;
  timeSecRef: React.MutableRefObject<number>;
  canvasSizeRef: React.MutableRefObject<{width: number; height: number}>;
  touchRef: React.MutableRefObject<TouchState>;
  gameStateRef: React.MutableRefObject<GameState>;
  isAnyOverlayOpenRef: React.MutableRefObject<boolean>;
  reduceAnimationsRef: React.MutableRefObject<boolean>;
  reduceEffectsRef: React.MutableRefObject<boolean>;
  safeInsetBottomRef: React.MutableRefObject<number>;
  onStepUpdate: (
    dt: number,
    actions: {left: boolean; right: boolean; up: boolean; down: boolean},
  ) => void;
  onSelectTarget: (nodeId: string, edgeId: string | null) => void;
  onTapEmptyDouble: () => void;
  onMapActivity: () => void;
  onPanToWorldPoint: (wx: number, wy: number) => void;
  onCanvasResized: (width: number, height: number) => void;
}

export const StarMapCanvas = React.memo(function StarMapCanvas({
  expRef,
  cameraRef,
  vfxRef,
  hoveredRef,
  assetsRef,
  starsRef,
  timeSecRef,
  canvasSizeRef,
  touchRef,
  gameStateRef,
  isAnyOverlayOpenRef,
  reduceAnimationsRef,
  reduceEffectsRef,
  safeInsetBottomRef,
  onStepUpdate,
  onSelectTarget,
  onTapEmptyDouble,
  onMapActivity,
  onPanToWorldPoint,
  onCanvasResized,
}: StarMapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const offscreenArrowsRef = useRef<OffscreenArrowTarget[]>([]);
  const lastEmptyTapRef = useRef<{at: number; x: number; y: number} | null>(
    null,
  );

  if (!stepperRef.current) {
    stepperRef.current = createFixedStepper(
      getConfig('stepMs'),
      getConfig('maxSubSteps'),
    );
  }

  const inputRef = useInput(canvasRef, true, {
    width: canvasSizeRef.current.width,
    height: canvasSizeRef.current.height,
  });

  // Multi-pointer drag / pinch state
  const pointersRef = useRef<Map<number, {x: number; y: number}>>(new Map());
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });
  const pinchDistRef = useRef<number | null>(null);

  // Sync ResizeObserver cleanly (preserves zoom/selection on orientation change)
  const prevSizeRef = useRef<{w: number; h: number}>({w: 0, h: 0});
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const syncSize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w > 10 && h > 10) {
        const changed =
          Math.abs(w - prevSizeRef.current.w) > 2 ||
          Math.abs(h - prevSizeRef.current.h) > 2;
        canvasSizeRef.current = {width: w, height: h};
        if (changed) {
          const hadPrev = prevSizeRef.current.w > 0;
          prevSizeRef.current = {w, h};
          if (hadPrev) {
            onCanvasResized(w, h);
          }
        }
      }
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(wrap);
    window.addEventListener('resize', syncSize);
    window.addEventListener('orientationchange', syncSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncSize);
      window.removeEventListener('orientationchange', syncSize);
    };
  }, [canvasSizeRef, onCanvasResized]);

  // Ref-cached update & draw for 60fps loop (never re-created on UI state changes)
  const updateCbRef = useRef(onStepUpdate);
  updateCbRef.current = onStepUpdate;

  const drawFrame = useCallback((ctx: CanvasRenderingContext2D) => {
    const {width, height} = canvasSizeRef.current;
    if (width <= 0 || height <= 0) return;
    prepareCanvas(ctx, width, height);

    const exp = expRef.current;
    if (!exp?.map?.nodes?.length) return;

    renderStarMap({
      ctx,
      width,
      height,
      map: exp.map,
      cam: cameraRef.current,
      stars: starsRef.current,
      currentNodeId: exp.currentNodeId,
      selectedNodeId: exp.selectedNodeId,
      selectedEdgeId: exp.selectedEdgeId,
      hoveredNodeId: hoveredRef.current.nodeId,
      hoveredEdgeId: hoveredRef.current.edgeId,
      vfx: vfxRef.current,
      timeSec: timeSecRef.current,
      shipId: exp.shipId,
      modularDesign: exp.modularDesign,
      activeStance: exp.activeStance,
      shipAssets: assetsRef.current,
      getEdgeFuelDisplay: (edge) =>
        getEffectiveFuelCost(edge.fuelCost, exp, edge, true),
      exitSignal: exp.exitSignal,
      triangulationZone: computeTriangulationZone(exp),
      playerHullRatio: exp.resources.hull / Math.max(1, exp.resources.maxHull),
      reducedMotion: reduceAnimationsRef.current,
      reduceEffects: reduceEffectsRef.current,
      safeInsetBottomPx: safeInsetBottomRef.current,
      offscreenArrowsOut: offscreenArrowsRef.current,
    });
  }, [
    assetsRef,
    cameraRef,
    canvasSizeRef,
    expRef,
    hoveredRef,
    reduceAnimationsRef,
    reduceEffectsRef,
    safeInsetBottomRef,
    starsRef,
    timeSecRef,
    vfxRef,
  ]);

  const drawRef = useRef(drawFrame);
  drawRef.current = drawFrame;

  useEffect(() => {
    let raf = 0;
    const loop = (time: number) => {
      stepperRef.current?.(time, (dt) => {
        const actions = inputRef.current?.actions ?? {
          left: false,
          right: false,
          up: false,
          down: false,
        };
        updateCbRef.current(dt, actions);
      });
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [inputRef]);

  const hitTestChart = useCallback(
    (
      localX: number,
      localY: number,
    ): {
      nodeId: string | null;
      edgeId: string | null;
      arrow?: OffscreenArrowTarget;
    } => {
      // Check off-screen '?' directional edge arrows first (generous 24px touch radius)
      for (const arr of offscreenArrowsRef.current) {
        if (Math.hypot(localX - arr.screenX, localY - arr.screenY) <= 24) {
          return {nodeId: null, edgeId: null, arrow: arr};
        }
      }

      const exp = expRef.current;
      const {width, height} = canvasSizeRef.current;
      const world = screenToWorld(
        localX,
        localY,
        cameraRef.current,
        width,
        height,
      );
      const hitBoost = touchRef.current.usingTouch
        ? (getConfig('touchHitRadiusBoost') as number)
        : 0;
      const nodeHitR = (28 + hitBoost) / Math.max(0.55, cameraRef.current.zoom);

      let bestNode: string | null = null;
      let bestDist = nodeHitR;
      for (const n of exp.map.nodes) {
        if (n.visibility === 'hidden') continue;
        const d = Math.hypot(world.x - n.x, world.y - n.y);
        if (d < bestDist) {
          bestDist = d;
          bestNode = n.id;
        }
      }
      if (bestNode) {
        const directEdge = exp.map.edges.find(
          (e) =>
            (e.from === exp.currentNodeId && e.to === bestNode) ||
            (e.to === exp.currentNodeId && e.from === bestNode),
        );
        return {nodeId: bestNode, edgeId: directEdge?.id ?? null};
      }

      const edgeHitDist =
        (16 + hitBoost * 0.6) / Math.max(0.55, cameraRef.current.zoom);
      for (const e of exp.map.edges) {
        const a = exp.map.nodes.find((n) => n.id === e.from);
        const b = exp.map.nodes.find((n) => n.id === e.to);
        if (!a || !b || a.visibility === 'hidden' || b.visibility === 'hidden') {
          continue;
        }
        const d = distPointToSegment(world.x, world.y, a.x, a.y, b.x, b.y);
        if (d < edgeHitDist) {
          const targetNode = e.from === exp.currentNodeId ? e.to : e.from;
          return {nodeId: targetNode, edgeId: e.id};
        }
      }
      return {nodeId: null, edgeId: null};
    },
    [cameraRef, canvasSizeRef, expRef, touchRef],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      onMapActivity();
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isAnyOverlayOpenRef.current
      ) {
        return;
      }
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        if (canvas.isConnected) canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      pointersRef.current.set(e.pointerId, {x: lx, y: ly});

      if (pointersRef.current.size === 1) {
        dragRef.current = {
          active: true,
          pointerId: e.pointerId,
          startX: lx,
          startY: ly,
          lastX: lx,
          lastY: ly,
          moved: false,
        };
        pinchDistRef.current = null;
      } else if (pointersRef.current.size === 2) {
        const pts = Array.from(pointersRef.current.values());
        pinchDistRef.current = Math.hypot(
          pts[1].x - pts[0].x,
          pts[1].y - pts[0].y,
        );
        dragRef.current.moved = true;
      }
    },
    [gameStateRef, isAnyOverlayOpenRef, onMapActivity],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;

      if (pointersRef.current.has(e.pointerId)) {
        pointersRef.current.set(e.pointerId, {x: lx, y: ly});
      }

      if (pointersRef.current.size === 2 && pinchDistRef.current !== null) {
        onMapActivity();
        const pts = Array.from(pointersRef.current.values());
        const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (newDist > 10) {
          const ratio = newDist / Math.max(10, pinchDistRef.current);
          const minZ = getConfig('minZoom') as number;
          const maxZ = getConfig('maxZoom') as number;
          cameraRef.current.targetZoom = Math.max(
            minZ,
            Math.min(maxZ, cameraRef.current.targetZoom * ratio),
          );
          pinchDistRef.current = newDist;
        }
        return;
      }

      if (dragRef.current.active && dragRef.current.pointerId === e.pointerId) {
        const dx = lx - dragRef.current.lastX;
        const dy = ly - dragRef.current.lastY;
        const totalMove = Math.hypot(
          lx - dragRef.current.startX,
          ly - dragRef.current.startY,
        );
        if (totalMove > 7) {
          dragRef.current.moved = true;
          onMapActivity();
        }
        if (dragRef.current.moved) {
          const z = Math.max(0.4, cameraRef.current.zoom);
          cameraRef.current.targetX -= dx / z;
          cameraRef.current.targetY -= dy / z;
          cameraRef.current.x -= dx / z;
          cameraRef.current.y -= dy / z;
        }
        dragRef.current.lastX = lx;
        dragRef.current.lastY = ly;
        return;
      }

      if (
        e.pointerType === 'mouse' &&
        gameStateRef.current.status === 'PLAYING'
      ) {
        onMapActivity();
        const hit = hitTestChart(lx, ly);
        if (
          hit.nodeId !== hoveredRef.current.nodeId ||
          hit.edgeId !== hoveredRef.current.edgeId
        ) {
          hoveredRef.current = {nodeId: hit.nodeId, edgeId: hit.edgeId};
          if (hit.nodeId) gameAudio.playHoverMicroTone();
        }
      }
    },
    [cameraRef, gameStateRef, hitTestChart, hoveredRef, onMapActivity],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      pointersRef.current.delete(e.pointerId);
      if (pointersRef.current.size < 2) pinchDistRef.current = null;

      if (dragRef.current.pointerId === e.pointerId) {
        const wasClick = !dragRef.current.moved;
        dragRef.current.active = false;
        dragRef.current.pointerId = null;

        if (wasClick && canvas && gameStateRef.current.status === 'PLAYING') {
          onMapActivity();
          const rect = canvas.getBoundingClientRect();
          const lx = e.clientX - rect.left;
          const ly = e.clientY - rect.top;
          const hit = hitTestChart(lx, ly);

          if (hit.arrow) {
            lastEmptyTapRef.current = null;
            onPanToWorldPoint(hit.arrow.worldX, hit.arrow.worldY);
            gameAudio.playCrispClick();
          } else if (hit.nodeId) {
            lastEmptyTapRef.current = null;
            onSelectTarget(hit.nodeId, hit.edgeId);
          } else {
            // Double-tap on empty map space to recenter on player ship!
            const now = performance.now();
            const prev = lastEmptyTapRef.current;
            if (
              prev &&
              now - prev.at <= LAYOUT_CONFIG.mapControls.doubleTapWindowMs &&
              Math.hypot(lx - prev.x, ly - prev.y) <=
                LAYOUT_CONFIG.mapControls.doubleTapMaxDistPx
            ) {
              lastEmptyTapRef.current = null;
              onTapEmptyDouble();
            } else {
              lastEmptyTapRef.current = {at: now, x: lx, y: ly};
            }
          }
        }
      }

      if (canvas) {
        try {
          if (canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore
        }
      }
    },
    [
      gameStateRef,
      hitTestChart,
      onMapActivity,
      onPanToWorldPoint,
      onSelectTarget,
      onTapEmptyDouble,
    ],
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      onMapActivity();
      const minZ = getConfig('minZoom') as number;
      const maxZ = getConfig('maxZoom') as number;
      const step = e.deltaY < 0 ? 0.12 : -0.12;
      cameraRef.current.targetZoom = Math.max(
        minZ,
        Math.min(maxZ, cameraRef.current.targetZoom + step),
      );
    },
    [cameraRef, onMapActivity],
  );

  return (
    <div ref={wrapRef} className="absolute inset-0 w-full h-full">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        style={{width: '100%', height: '100%', display: 'block'}}
        className="cursor-grab active:cursor-grabbing touch-none"
      />
    </div>
  );
});
