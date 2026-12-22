import { easeInOut, interpolateScenes, mergeBounds } from './sceneInterpolation';
import { CORE_THEMES } from './themes';
import type {
  CompiledScene,
  LayoutEngine,
  PlaybackMachineState,
  PlaybackStatus,
  ResolvedSnapshot,
  SceneBounds,
  SceneCompiler,
  SceneConnector,
  SceneDot,
  SceneGuide,
  SceneOverlay,
  ScenePointer,
  SceneRecord,
  ThemePalette,
  TraceSnapshot
} from './types';

export interface SceneEngineCallbacks<TState = unknown> {
  onStatus?: (text: string) => void;
  onStateChange?: (status: PlaybackStatus) => void;
  onSnapshotChange?: (state: TState) => void;
  onRecordClick?: (payload: unknown) => void;
  onRecordRightClick?: (payload: unknown) => void;
  onCanvasClick?: (point: { x: number; y: number }) => void;
  onRecordDrag?: (payload: unknown, point: { x: number; y: number }, phase: 'start' | 'move' | 'end') => boolean;
}

export interface SceneEngineConfig<TState, TMeta, TViewOpts, TResolved> {
  theme?: ThemePalette;
  layoutEngine: LayoutEngine<TState, TMeta, TViewOpts, TResolved>;
  sceneCompiler: SceneCompiler<TState, TMeta, TViewOpts, TResolved>;
  viewOpts: TViewOpts;
  callbacks?: SceneEngineCallbacks<TState>;
}

export class SceneEngine<
  TState = unknown,
  TMeta = unknown,
  TViewOpts = Record<string, unknown>,
  TResolved = unknown
> {
  private canvas: HTMLCanvasElement;
  private container: HTMLElement | null;
  private ctx: CanvasRenderingContext2D;
  private theme: ThemePalette;
  private layoutEngine: LayoutEngine<TState, TMeta, TViewOpts, TResolved>;
  private sceneCompiler: SceneCompiler<TState, TMeta, TViewOpts, TResolved>;
  private viewOpts: TViewOpts;
  private callbacks: SceneEngineCallbacks<TState>;

  private dpr = 1;
  private viewWidth = 800;
  private viewHeight = 600;
  private hasInitializedView = false;
  private camera = { scale: 1, targetScale: 1, x: 0, targetX: 0, y: 0, targetY: 0 };

  private snapshots: ResolvedSnapshot<TState, TMeta, TResolved>[] = [];
  private currentSnapshotIndex = 0;
  private lastDrawnRecords: SceneRecord[] = [];
  private hoveredRecordId: string | null = null;
  private hoveredGroupIds: Set<string | number> | null = null;

  private state: PlaybackMachineState = 'IDLE';
  private isPaused = false;
  private stepMode = false;
  private singleStepTarget: number | null = null;
  private morphProgress = 0;
  private baseMorphSpeed = 2.6;
  private speedMultiplier = 1;
  private pauseTimer = 0;
  private autoFit = true;

  private rafId: number | null = null;
  private lastTime: number | null = null;
  private needsRender = false;

  private isDragging = false;
  private dragMoved = false;
  private pointerDownRecord: SceneRecord | null = null;
  private dragStart = { x: 0, y: 0 };
  private initialCamera = { x: 0, y: 0 };
  private initialPinchDist = 0;
  private initialScale = 1;
  private draggingRecord = false;

  private resizeObserver: ResizeObserver | null = null;
  private destroyed = false;

  // Bound listeners for clean disposal
  private handleResizeBound = () => this.resize();
  private handleMouseDownBound = (e: MouseEvent) => this.onMouseDown(e);
  private handleMouseMoveBound = (e: MouseEvent) => this.onMouseMove(e);
  private handleMouseUpBound = () => this.onMouseUp();
  private handleMouseLeaveBound = () => this.onMouseLeave();
  private handleContextMenuBound = (e: MouseEvent) => this.onContextMenu(e);
  private handleWheelBound = (e: WheelEvent) => this.onWheel(e);
  private handleTouchStartBound = (e: TouchEvent) => this.onTouchStart(e);
  private handleTouchMoveBound = (e: TouchEvent) => this.onTouchMove(e);
  private handleTouchEndBound = (e: TouchEvent) => this.onTouchEnd(e);

  constructor(canvas: HTMLCanvasElement, config: SceneEngineConfig<TState, TMeta, TViewOpts, TResolved>) {
    this.canvas = canvas;
    this.container = canvas.parentElement;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.theme = config.theme || CORE_THEMES.light;
    this.layoutEngine = config.layoutEngine;
    this.sceneCompiler = config.sceneCompiler;
    this.viewOpts = config.viewOpts;
    this.callbacks = config.callbacks || {};

    this.bindEvents();
    this.resize();
  }

  private bindEvents(): void {
    if (typeof ResizeObserver !== 'undefined' && this.container) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.handleResizeBound);
    }

    this.canvas.addEventListener('mousedown', this.handleMouseDownBound);
    this.canvas.addEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.addEventListener('mouseup', this.handleMouseUpBound);
    this.canvas.addEventListener('mouseleave', this.handleMouseLeaveBound);
    this.canvas.addEventListener('contextmenu', this.handleContextMenuBound);
    this.canvas.addEventListener('wheel', this.handleWheelBound, { passive: false });
    this.canvas.addEventListener('touchstart', this.handleTouchStartBound, { passive: false });
    this.canvas.addEventListener('touchmove', this.handleTouchMoveBound, { passive: false });
    this.canvas.addEventListener('touchend', this.handleTouchEndBound);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    } else {
      window.removeEventListener('resize', this.handleResizeBound);
    }
    this.canvas.removeEventListener('mousedown', this.handleMouseDownBound);
    this.canvas.removeEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.removeEventListener('mouseup', this.handleMouseUpBound);
    this.canvas.removeEventListener('mouseleave', this.handleMouseLeaveBound);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenuBound);
    this.canvas.removeEventListener('wheel', this.handleWheelBound);
    this.canvas.removeEventListener('touchstart', this.handleTouchStartBound);
    this.canvas.removeEventListener('touchmove', this.handleTouchMoveBound);
    this.canvas.removeEventListener('touchend', this.handleTouchEndBound);
  }

  setCallbacks(callbacks: SceneEngineCallbacks<TState>): void {
    this.callbacks = callbacks;
  }

  setPlugin(
    layoutEngine: LayoutEngine<TState, TMeta, TViewOpts, TResolved>,
    sceneCompiler: SceneCompiler<TState, TMeta, TViewOpts, TResolved>,
    viewOpts: TViewOpts
  ): void {
    this.layoutEngine = layoutEngine;
    this.sceneCompiler = sceneCompiler;
    this.viewOpts = viewOpts;
    this.hasInitializedView = false;
    this.reset('Ready.');
  }

  setTheme(theme: ThemePalette): void {
    this.theme = theme;
    this.requestRender();
  }

  setAutoFit(enabled: boolean): void {
    this.autoFit = enabled;
    if (enabled) this.fitCurrentScene();
  }

  setSpeed(mult: number): void {
    this.speedMultiplier = mult;
  }

  setStepMode(enabled: boolean): void {
    this.stepMode = enabled;
    if (!enabled && this.state === 'STEP_WAIT') {
      this.isPaused = false;
      this.finalizeStep();
    }
    this.notifyState();
    this.requestRender();
  }

  setViewOptions(patch: Partial<TViewOpts>, relayout = false): void {
    this.viewOpts = { ...this.viewOpts, ...patch };
    if (relayout && this.snapshots.length > 0) {
      this.snapshots = this.resolveAllSnapshots(this.snapshots, this.viewOpts);
    }
    if (relayout && this.autoFit) {
      this.fitCurrentScene();
    }
    this.requestRender();
  }

  isBusy(): boolean {
    return (
      this.state !== 'IDLE' ||
      (this.isPaused && this.currentSnapshotIndex < this.snapshots.length - 1)
    );
  }

  getPlaybackStatus(): PlaybackStatus {
    return {
      state: this.state,
      isPaused: this.isPaused,
      stepMode: this.stepMode,
      isBusy: this.isBusy(),
      index: this.currentSnapshotIndex,
      total: this.snapshots.length
    };
  }

  requestRender(): void {
    if (this.destroyed) return;
    this.needsRender = true;
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(t => this.loop(t));
    }
  }

  private notifyState(): void {
    this.callbacks.onStateChange?.(this.getPlaybackStatus());
  }

  private notifySnapshot(snap: ResolvedSnapshot<TState, TMeta, TResolved> | null): void {
    if (snap && this.callbacks.onSnapshotChange) {
      this.callbacks.onSnapshotChange(snap.state);
    }
  }

  private setStatus(text: string): void {
    this.callbacks.onStatus?.(text);
  }

  private resolveAllSnapshots(
    rawSnapshots: TraceSnapshot<TState, TMeta>[],
    viewOpts: TViewOpts
  ): ResolvedSnapshot<TState, TMeta, TResolved>[] {
    const cache = new Map<unknown, TResolved>();
    let prevResolved: TResolved | null = null;

    return rawSnapshots.map(snap => {
      const cacheKey = this.layoutEngine.getCacheKey?.(snap);
      let resolved: TResolved;
      if (cacheKey !== undefined && cache.has(cacheKey)) {
        resolved = cache.get(cacheKey)!;
      } else {
        resolved = this.layoutEngine.resolve(snap, viewOpts, prevResolved);
        if (cacheKey !== undefined) {
          cache.set(cacheKey, resolved);
        }
      }
      prevResolved = resolved;
      return { ...snap, resolved };
    });
  }

  private getSnapBounds(snap: ResolvedSnapshot<TState, TMeta, TResolved> | null): SceneBounds {
    if (!snap) {
      return { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
    }
    return this.layoutEngine.getBounds(snap.resolved, this.viewOpts);
  }

  private combineBounds(b1: SceneBounds, b2: SceneBounds): SceneBounds {
    if (this.layoutEngine.mergeBounds) {
      return this.layoutEngine.mergeBounds(b1, b2);
    }
    return mergeBounds(b1, b2);
  }

  private getRecordAtScreenPos(mx: number, my: number): SceneRecord | null {
    for (let i = this.lastDrawnRecords.length - 1; i >= 0; i--) {
      const r = this.lastDrawnRecords[i];
      if (!r.interactive) continue;

      const sx = r.x * this.camera.scale + this.camera.x;
      const sy = r.y * this.camera.scale + this.camera.y;
      const sc = (r.scale ?? 1) * this.camera.scale;

      if (r.hitBoxes && r.hitBoxes.length > 0) {
        for (const box of r.hitBoxes) {
          if (box.shape === 'circle') {
            const cx = sx + (box.offsetX || 0) * sc;
            const cy = sy + (box.offsetY || 0) * sc;
            if (Math.hypot(mx - cx, my - cy) <= box.r * sc) return r;
          } else {
            const left = sx + box.x * sc;
            const right = sx + (box.x + box.w) * sc;
            const top = sy + box.y * sc;
            const bottom = sy + (box.y + box.h) * sc;
            if (mx >= left && mx <= right && my >= top && my <= bottom) return r;
          }
        }
      } else if (r.shape === 'circle' && r.r) {
        if (Math.hypot(mx - sx, my - sy) <= r.r * sc) return r;
      } else if (r.w !== undefined && r.h !== undefined) {
        if (mx >= sx && mx <= sx + r.w * sc && my >= sy && my <= sy + r.h * sc) return r;
      }
    }
    return null;
  }

  private updateHover(nextHover: SceneRecord | null): void {
    const prevId = this.hoveredRecordId;
    const nextId = nextHover ? nextHover.id : null;
    this.hoveredRecordId = nextId;
    this.canvas.style.cursor = nextHover ? 'pointer' : 'default';

    if (prevId !== nextId) {
      if (
        nextHover &&
        nextHover.entityId !== undefined &&
        this.snapshots.length > 0 &&
        this.layoutEngine.getRelatedIds
      ) {
        const idx = Math.min(this.currentSnapshotIndex, this.snapshots.length - 1);
        const snap = this.snapshots[idx];
        this.hoveredGroupIds = this.layoutEngine.getRelatedIds(snap.state, nextHover.entityId);
      } else {
        this.hoveredGroupIds = null;
      }
      this.requestRender();
    }
  }

  private onMouseDown(e: MouseEvent): void {
    if (e.button !== 0) return;
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    this.isDragging = true;
    this.dragMoved = false;
    this.pointerDownRecord = this.getRecordAtScreenPos(mx, my);
    this.dragStart = { x: mx, y: my };
    this.initialCamera = { x: this.camera.targetX, y: this.camera.targetY };
    this.draggingRecord = this.pointerDownRecord
      ? Boolean(this.callbacks.onRecordDrag?.(this.pointerDownRecord.payload, this.screenToWorld(mx, my), 'start')) : false;
  }

  private screenToWorld(x: number, y: number): { x: number; y: number } {
    return { x: (x - this.camera.x) / this.camera.scale, y: (y - this.camera.y) / this.camera.scale };
  }

  private onMouseMove(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    if (this.isDragging) {
      const dx = mx - this.dragStart.x;
      const dy = my - this.dragStart.y;
      if (Math.hypot(dx, dy) > 4) this.dragMoved = true;

      if (this.dragMoved) {
        if (this.draggingRecord && this.pointerDownRecord) {
          this.callbacks.onRecordDrag?.(this.pointerDownRecord.payload, this.screenToWorld(mx, my), 'move');
          return;
        }
        this.camera.targetX = this.initialCamera.x + dx;
        this.camera.targetY = this.initialCamera.y + dy;
        this.canvas.style.cursor = 'grabbing';
        this.hoveredRecordId = null;
        this.hoveredGroupIds = null;
        this.requestRender();
        return;
      }
    }

    this.updateHover(this.getRecordAtScreenPos(mx, my));
  }

  private onMouseUp(): void {
    if (this.isDragging) {
      if (this.draggingRecord && this.pointerDownRecord) {
        this.callbacks.onRecordDrag?.(this.pointerDownRecord.payload, this.screenToWorld(this.dragStart.x, this.dragStart.y), 'end');
      }
      if (!this.dragMoved) {
        if (this.pointerDownRecord) this.callbacks.onRecordClick?.(this.pointerDownRecord.payload);
        else this.callbacks.onCanvasClick?.(this.screenToWorld(this.dragStart.x, this.dragStart.y));
      }
    }
    this.isDragging = false;
    this.draggingRecord = false;
    this.pointerDownRecord = null;
    this.canvas.style.cursor = this.hoveredRecordId ? 'pointer' : 'default';
  }

  private onMouseLeave(): void {
    if (this.draggingRecord && this.pointerDownRecord) {
      this.callbacks.onRecordDrag?.(this.pointerDownRecord.payload, this.screenToWorld(this.dragStart.x, this.dragStart.y), 'end');
    }
    this.isDragging = false;
    this.draggingRecord = false;
    this.pointerDownRecord = null;
    this.updateHover(null);
  }

  private onContextMenu(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const rec = this.getRecordAtScreenPos(mx, my);
    if (rec && this.callbacks.onRecordRightClick) {
      e.preventDefault();
      this.callbacks.onRecordRightClick(rec.payload);
    }
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = Math.exp(-e.deltaY * 0.0012);
    this.zoomAt(this.camera.targetScale * factor, mx, my);
  }

  zoomAt(newScale: number, anchorX: number, anchorY: number): void {
    newScale = Math.min(Math.max(0.08, newScale), 4.5);
    const worldX = (anchorX - this.camera.targetX) / this.camera.targetScale;
    const worldY = (anchorY - this.camera.targetY) / this.camera.targetScale;
    this.camera.targetScale = newScale;
    this.camera.targetX = anchorX - worldX * newScale;
    this.camera.targetY = anchorY - worldY * newScale;
    this.requestRender();
  }

  zoomBy(multiplier: number): void {
    this.zoomAt(this.camera.targetScale * multiplier, this.viewWidth / 2, this.viewHeight / 2);
  }

  private getTouchDistance(touches: TouchList): number {
    return Math.hypot(
      touches[0].clientX - touches[1].clientX,
      touches[0].clientY - touches[1].clientY
    );
  }

  private onTouchStart(e: TouchEvent): void {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      const rect = this.canvas.getBoundingClientRect();
      const mx = t.clientX - rect.left;
      const my = t.clientY - rect.top;

      this.isDragging = true;
      this.dragMoved = false;
      this.pointerDownRecord = this.getRecordAtScreenPos(mx, my);
      this.dragStart = { x: mx, y: my };
      this.initialCamera = { x: this.camera.targetX, y: this.camera.targetY };
      this.draggingRecord = this.pointerDownRecord
        ? Boolean(this.callbacks.onRecordDrag?.(this.pointerDownRecord.payload, this.screenToWorld(mx, my), 'start')) : false;
    } else if (e.touches.length === 2) {
      if (this.draggingRecord && this.pointerDownRecord) {
        this.callbacks.onRecordDrag?.(this.pointerDownRecord.payload, this.screenToWorld(this.dragStart.x, this.dragStart.y), 'end');
      }
      this.draggingRecord = false;
      this.isDragging = false;
      this.pointerDownRecord = null;
      this.initialPinchDist = this.getTouchDistance(e.touches);
      this.initialScale = this.camera.targetScale;
    }
  }

  private onTouchMove(e: TouchEvent): void {
    e.preventDefault();
    if (e.touches.length === 1 && this.isDragging) {
      const t = e.touches[0];
      const rect = this.canvas.getBoundingClientRect();
      const dx = t.clientX - rect.left - this.dragStart.x;
      const dy = t.clientY - rect.top - this.dragStart.y;
      if (Math.hypot(dx, dy) > 6) this.dragMoved = true;

      if (this.dragMoved) {
        if (this.draggingRecord && this.pointerDownRecord) {
          this.callbacks.onRecordDrag?.(this.pointerDownRecord.payload,
            this.screenToWorld(t.clientX - rect.left, t.clientY - rect.top), 'move');
          return;
        }
        this.camera.targetX = this.initialCamera.x + dx;
        this.camera.targetY = this.initialCamera.y + dy;
        this.requestRender();
      }
    } else if (e.touches.length === 2 && this.initialPinchDist > 0) {
      const rect = this.canvas.getBoundingClientRect();
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
      const scaleFactor = this.getTouchDistance(e.touches) / this.initialPinchDist;
      this.zoomAt(this.initialScale * scaleFactor, midX, midY);
    }
  }

  private onTouchEnd(e: TouchEvent): void {
    if (this.isDragging) {
      if (this.draggingRecord && this.pointerDownRecord) {
        this.callbacks.onRecordDrag?.(this.pointerDownRecord.payload, this.screenToWorld(this.dragStart.x, this.dragStart.y), 'end');
      }
      if (!this.dragMoved) {
        if (this.pointerDownRecord) this.callbacks.onRecordClick?.(this.pointerDownRecord.payload);
        else this.callbacks.onCanvasClick?.(this.screenToWorld(this.dragStart.x, this.dragStart.y));
      }
    }
    if (e.touches.length === 0) {
      this.isDragging = false;
      this.draggingRecord = false;
      this.pointerDownRecord = null;
      this.initialPinchDist = 0;
    }
  }

  resize(): void {
    const rect = (this.container || this.canvas).getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    this.dpr = window.devicePixelRatio || 1;
    this.viewWidth = rect.width;
    this.viewHeight = rect.height;
    this.canvas.width = Math.max(1, Math.floor(this.viewWidth * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.viewHeight * this.dpr));

    if (!this.hasInitializedView) {
      if (this.snapshots.length > 0) {
        const snap = this.snapshots[Math.min(this.currentSnapshotIndex, this.snapshots.length - 1)];
        this.fitBoundsToScreen(this.getSnapBounds(snap));
        this.camera.scale = this.camera.targetScale;
        this.camera.x = this.camera.targetX;
        this.camera.y = this.camera.targetY;
      } else if (this.layoutEngine.defaultCamera) {
        const cam = this.layoutEngine.defaultCamera(this.viewWidth, this.viewHeight);
        this.camera.targetScale = this.camera.scale = cam.scale;
        this.camera.targetX = this.camera.x = cam.x;
        this.camera.targetY = this.camera.y = cam.y;
      } else {
        this.fitBoundsToScreen(this.getSnapBounds(null));
        this.camera.scale = this.camera.targetScale;
        this.camera.x = this.camera.targetX;
        this.camera.y = this.camera.targetY;
      }
      this.hasInitializedView = true;
    } else if (this.autoFit && this.snapshots.length > 0) {
      const snap = this.snapshots[Math.min(this.currentSnapshotIndex, this.snapshots.length - 1)];
      this.fitBoundsToScreen(this.getSnapBounds(snap));
    }

    this.requestRender();
  }

  fitCurrentScene(): void {
    if (this.snapshots.length === 0) {
      if (this.layoutEngine.defaultCamera) {
        const cam = this.layoutEngine.defaultCamera(this.viewWidth, this.viewHeight);
        this.camera.targetScale = cam.scale;
        this.camera.targetX = cam.x;
        this.camera.targetY = cam.y;
      } else {
        this.fitBoundsToScreen(this.getSnapBounds(null));
      }
    } else {
      const snap = this.snapshots[Math.min(this.currentSnapshotIndex, this.snapshots.length - 1)];
      this.fitBoundsToScreen(this.getSnapBounds(snap));
    }
    this.requestRender();
  }

  private fitBoundsToScreen(bounds: SceneBounds): void {
    if (this.viewWidth <= 0 || this.viewHeight <= 0) return;

    if (bounds.hasNodes === false) {
      if (this.layoutEngine.defaultCamera) {
        const cam = this.layoutEngine.defaultCamera(this.viewWidth, this.viewHeight);
        this.camera.targetScale = cam.scale;
        this.camera.targetX = cam.x;
        this.camera.targetY = cam.y;
        return;
      }
      this.camera.targetScale = 1;
      this.camera.targetX = this.viewWidth / 2;
      this.camera.targetY = 60;
      return;
    }

    const padX = Math.min(96, this.viewWidth * 0.1);
    const padY = 84;
    const rawW = Math.max(1, bounds.maxX - bounds.minX);
    const rawH = Math.max(1, bounds.maxY - bounds.minY);
    const sceneW = rawW + padX;
    const sceneH = rawH + padY;

    let scale = Math.min(1.15, Math.max(0.12, Math.min(this.viewWidth / sceneW, this.viewHeight / sceneH)));
    const sceneCX = (bounds.minX + bounds.maxX) / 2;
    const sceneCY = (bounds.minY + bounds.maxY) / 2;
    let targetX = this.viewWidth / 2 - sceneCX * scale;

    // On desktop viewports, keep wide scenes clear of the floating top-left Legend panel (width ~240px)
    const legendSafeLeft = 248;
    const rightSafePad = 28;
    if (this.viewWidth >= 880 && bounds.minX * scale + targetX < legendSafeLeft) {
      const availW = Math.max(200, this.viewWidth - legendSafeLeft - rightSafePad);
      scale = Math.min(1.15, Math.max(0.12, Math.min(availW / rawW, this.viewHeight / sceneH)));
      const safeCenterX = legendSafeLeft + availW / 2;
      targetX = safeCenterX - sceneCX * scale;
    }

    this.camera.targetScale = scale;
    this.camera.targetX = targetX;
    if (sceneH * scale < this.viewHeight * 0.72) {
      this.camera.targetY = 48 - bounds.minY * scale;
    } else {
      this.camera.targetY = this.viewHeight / 2 - sceneCY * scale;
    }
  }

  reset(statusText = 'Ready.'): void {
    this.snapshots = [];
    this.currentSnapshotIndex = 0;
    this.lastDrawnRecords = [];
    this.hoveredRecordId = null;
    this.hoveredGroupIds = null;
    this.state = 'IDLE';
    this.isPaused = false;
    this.singleStepTarget = null;
    this.morphProgress = 0;
    this.pauseTimer = 0;
    this.fitCurrentScene();
    this.setStatus(statusText);
    this.notifyState();
    this.requestRender();
  }

  enqueueOperation(rawSnapshots: TraceSnapshot<TState, TMeta>[], instant = false): void {
    if (!rawSnapshots || rawSnapshots.length === 0) return;

    const prepared = this.resolveAllSnapshots(rawSnapshots, this.viewOpts);

    let gBounds: SceneBounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, hasNodes: false };
    for (const s of prepared) {
      const b = this.getSnapBounds(s);
      gBounds = this.combineBounds(gBounds, b);
    }

    const prevHadNodes =
      this.snapshots.length > 0 &&
      this.getSnapBounds(this.snapshots[this.currentSnapshotIndex]).hasNodes !== false;
    const startedFromEmpty = !prevHadNodes || this.getSnapBounds(prepared[0]).hasNodes === false;

    this.snapshots = prepared;
    this.currentSnapshotIndex = 0;
    this.morphProgress = 0;
    this.pauseTimer = 0;
    this.singleStepTarget = null;
    this.isPaused = false;
    this.hoveredRecordId = null;
    this.hoveredGroupIds = null;

    if (instant || prepared.length === 1) {
      this.currentSnapshotIndex = prepared.length - 1;
      this.state = 'IDLE';
      const last = this.snapshots[this.currentSnapshotIndex];
      if (this.autoFit && !this.draggingRecord || startedFromEmpty) {
        this.fitBoundsToScreen(this.getSnapBounds(last));
      }
      this.setStatus(last.visualOnly && !last.keepStatus ? 'Ready.' : last.text || 'Ready.');
      this.notifySnapshot(last);
      this.notifyState();
      this.requestRender();
      return;
    }

    if (this.autoFit || startedFromEmpty) {
      const firstActive = prepared.find(s => this.getSnapBounds(s).hasNodes !== false);
      const initialBounds = firstActive
        ? this.combineBounds(this.getSnapBounds(prepared[0]), this.getSnapBounds(firstActive))
        : gBounds;
      this.fitBoundsToScreen(initialBounds);
    }

    const first = this.snapshots[0];
    this.notifySnapshot(first);
    this.setStatus(first.visualOnly ? '\u00A0' : first.text || 'Ready.');

    if (this.autoFit || startedFromEmpty) {
      this.state = 'CAMERA';
    } else {
      this.startMorphStep();
    }

    this.notifyState();
    this.requestRender();
  }

  private startMorphStep(): void {
    if (this.currentSnapshotIndex >= this.snapshots.length - 1) {
      this.state = 'IDLE';
      this.singleStepTarget = null;
      const last = this.snapshots[this.snapshots.length - 1];
      if (this.autoFit && last) this.fitBoundsToScreen(this.getSnapBounds(last));
      this.setStatus(last?.text || 'Ready.');
      this.notifyState();
      return;
    }

    const cur = this.snapshots[this.currentSnapshotIndex];
    const next = this.snapshots[this.currentSnapshotIndex + 1];

    if (this.autoFit) {
      this.fitBoundsToScreen(this.combineBounds(this.getSnapBounds(cur), this.getSnapBounds(next)));
    }

    if (!next.visualOnly) {
      this.setStatus(next.text || 'Ready.');
    } else if (!next.keepStatus) {
      this.setStatus('\u00A0');
    }

    this.notifySnapshot(next);
    this.state = 'MORPH';
    this.morphProgress = 0;
    this.notifyState();
    this.requestRender();
  }

  togglePause(): boolean {
    if (this.state === 'STEP_WAIT') {
      this.isPaused = false;
      this.finalizeStep();
      return false;
    }
    if (this.state === 'IDLE' && this.currentSnapshotIndex >= this.snapshots.length - 1) {
      return this.isPaused;
    }
    this.isPaused = !this.isPaused;
    if (!this.isPaused) {
      this.hoveredGroupIds = null;
      this.singleStepTarget = null;
      if (this.state === 'IDLE' && this.currentSnapshotIndex < this.snapshots.length - 1) {
        this.startMorphStep();
      }
    }
    this.notifyState();
    this.requestRender();
    return this.isPaused;
  }

  stepForward(): void {
    if (this.snapshots.length <= 1) return;

    if (this.state === 'STEP_WAIT') {
      this.isPaused = false;
      this.finalizeStep();
      return;
    }

    this.isPaused = true;

    if (this.state === 'CAMERA') {
      this.camera.scale = this.camera.targetScale;
      this.camera.x = this.camera.targetX;
      this.camera.y = this.camera.targetY;
      this.state = 'MORPH';
      this.morphProgress = 0;
    } else if (this.state === 'WAITING' || (this.state === 'MORPH' && this.morphProgress > 0.08)) {
      if (this.currentSnapshotIndex < this.snapshots.length - 1) {
        this.currentSnapshotIndex++;
        this.morphProgress = 0;
        this.notifySnapshot(this.snapshots[this.currentSnapshotIndex]);
      }
    }

    if (this.currentSnapshotIndex >= this.snapshots.length - 1) {
      this.state = 'IDLE';
      this.singleStepTarget = null;
      const last = this.snapshots[this.currentSnapshotIndex];
      if (this.autoFit && last) this.fitBoundsToScreen(this.getSnapBounds(last));
      this.setStatus(last?.text || 'Ready.');
      this.notifySnapshot(last);
      this.notifyState();
      this.requestRender();
      return;
    }

    if (this.stepMode) {
      this.isPaused = false;
      this.singleStepTarget = null;
      this.startMorphStep();
    } else {
      this.singleStepTarget = this.currentSnapshotIndex + 1;
      this.startMorphStep();
    }
  }

  stepBackward(): void {
    if (this.snapshots.length <= 1) return;
    this.isPaused = true;
    this.singleStepTarget = null;

    if (
      this.state === 'STEP_WAIT' ||
      this.state === 'WAITING' ||
      (this.state === 'MORPH' && this.morphProgress > 0.15)
    ) {
      if (this.state === 'STEP_WAIT' && this.currentSnapshotIndex < this.snapshots.length - 1) {
        this.currentSnapshotIndex++;
      }
      if (this.stepMode && this.currentSnapshotIndex > 0) {
        let target = this.currentSnapshotIndex - 1;
        while (target > 0 && this.snapshots[target].visualOnly) target--;
        this.currentSnapshotIndex = target;
      } else if (this.currentSnapshotIndex > 0 && this.state === 'STEP_WAIT') {
        this.currentSnapshotIndex--;
      }
      this.morphProgress = 0;
      this.state = 'IDLE';
    } else if (this.currentSnapshotIndex > 0) {
      let target = this.currentSnapshotIndex - 1;
      if (this.stepMode) {
        while (target > 0 && this.snapshots[target].visualOnly) target--;
      }
      this.currentSnapshotIndex = target;
      this.morphProgress = 0;
      this.state = 'IDLE';
    }

    const cur = this.snapshots[this.currentSnapshotIndex];
    if (this.autoFit && cur) {
      this.fitBoundsToScreen(this.getSnapBounds(cur));
    }
    this.setStatus(cur.visualOnly && !cur.keepStatus ? '\u00A0' : cur.text || 'Ready.');
    this.notifySnapshot(cur);
    this.notifyState();
    this.requestRender();
  }

  skipToEnd(): void {
    if (this.snapshots.length === 0) return;
    this.isPaused = false;
    this.singleStepTarget = null;
    this.currentSnapshotIndex = this.snapshots.length - 1;
    this.morphProgress = 0;
    this.pauseTimer = 0;
    this.state = 'IDLE';
    const last = this.snapshots[this.currentSnapshotIndex];
    if (this.autoFit && last) {
      this.fitBoundsToScreen(this.getSnapBounds(last));
    }
    this.setStatus(last.visualOnly && !last.keepStatus ? 'Ready.' : last.text || 'Ready.');
    this.notifySnapshot(last);
    this.notifyState();
    this.requestRender();
  }

  seek(index: number): void {
    if (!this.snapshots.length || !Number.isInteger(index)) return;
    this.currentSnapshotIndex = Math.max(0, Math.min(index, this.snapshots.length - 1));
    this.isPaused = true;
    this.singleStepTarget = null;
    this.morphProgress = 0;
    this.pauseTimer = 0;
    this.state = 'IDLE';
    const snapshot = this.snapshots[this.currentSnapshotIndex];
    if (this.autoFit) this.fitBoundsToScreen(this.getSnapBounds(snapshot));
    this.setStatus(snapshot.visualOnly && !snapshot.keepStatus ? '\u00A0' : snapshot.text || 'Ready.');
    this.notifySnapshot(snapshot);
    this.notifyState();
    this.requestRender();
  }

  private isCameraSettled(): boolean {
    return (
      Math.hypot(this.camera.x - this.camera.targetX, this.camera.y - this.camera.targetY) < 0.25 &&
      Math.abs(this.camera.scale - this.camera.targetScale) < 0.0005
    );
  }

  private hasAnimatedOverlays(scene: CompiledScene | null): boolean {
    return Boolean(
      scene?.overlays?.some(o => o.kind === 'circleFlash' || o.kind === 'boxFlash' || o.kind === 'linkedNodeFlash' || o.kind === 'cross')
    );
  }

  private loop(timestamp: number): void {
    this.rafId = null;
    if (this.destroyed) return;
    if (this.lastTime === null) this.lastTime = timestamp;
    const dt = Math.min(Math.max((timestamp - this.lastTime) / 1000, 0), 0.1);
    this.lastTime = timestamp;

    this.needsRender = false;
    this.update(dt);
    const scene = this.draw();

    const playingSingleStep = this.isPaused && this.singleStepTarget !== null && this.state === 'MORPH';
    const animating =
      this.state !== 'IDLE' && this.state !== 'STEP_WAIT' && (!this.isPaused || playingSingleStep);
    const movingCamera = !this.isCameraSettled();
    const flashing = this.hasAnimatedOverlays(scene);

    if (animating || movingCamera || flashing || this.needsRender) {
      this.rafId = requestAnimationFrame(t => this.loop(t));
    } else {
      this.lastTime = null;
    }
  }

  private update(dt: number): void {
    const camFactor = 1 - Math.exp(-10.0 * dt);
    this.camera.scale += (this.camera.targetScale - this.camera.scale) * camFactor;
    this.camera.x += (this.camera.targetX - this.camera.x) * camFactor;
    this.camera.y += (this.camera.targetY - this.camera.y) * camFactor;

    if (this.isCameraSettled()) {
      this.camera.scale = this.camera.targetScale;
      this.camera.x = this.camera.targetX;
      this.camera.y = this.camera.targetY;
    }

    const playingSingleStep = this.isPaused && this.singleStepTarget !== null && this.state === 'MORPH';
    if (this.isPaused && !playingSingleStep) return;

    if (this.state === 'CAMERA') {
      const dist = Math.hypot(this.camera.x - this.camera.targetX, this.camera.y - this.camera.targetY);
      if (dist < 5 && Math.abs(this.camera.scale - this.camera.targetScale) < 0.01) {
        this.startMorphStep();
      }
    } else if (this.state === 'MORPH') {
      const nextSnap = this.snapshots[this.currentSnapshotIndex + 1];
      const slowSwap = (nextSnap?.meta as { swapMove?: unknown } | undefined)?.swapMove ? 0.38 : 1;
      const stepSpeed = nextSnap?.speedScale ?? 1;
      const morphSpeed = nextSnap?.morphDurationSeconds ? 1 / nextSnap.morphDurationSeconds : this.baseMorphSpeed;
      this.morphProgress += morphSpeed * slowSwap * this.speedMultiplier * stepSpeed * dt;
      if (this.morphProgress >= 1) {
        this.morphProgress = 1;
        const isVisualOnly = Boolean(nextSnap?.visualOnly);

        if (playingSingleStep && this.singleStepTarget !== null) {
          this.currentSnapshotIndex = this.singleStepTarget;
          this.singleStepTarget = null;
          this.morphProgress = 0;
          this.state = 'IDLE';
          const cur = this.snapshots[this.currentSnapshotIndex];
          if (this.autoFit && this.currentSnapshotIndex === this.snapshots.length - 1) {
            this.fitBoundsToScreen(this.getSnapBounds(cur));
          }
          if (cur && (!cur.visualOnly || cur.keepStatus)) {
            this.setStatus(cur.text || 'Ready.');
          } else {
            this.setStatus('\u00A0');
          }
          this.notifySnapshot(cur);
          this.notifyState();
        } else if (this.stepMode && !isVisualOnly) {
          this.state = 'STEP_WAIT';
          this.notifySnapshot(nextSnap);
          this.notifyState();
        } else if (nextSnap && nextSnap.pause && !isVisualOnly) {
          this.state = 'WAITING';
          this.pauseTimer = (nextSnap.pauseSeconds ?? 0.72) / (this.speedMultiplier * stepSpeed);
          this.notifySnapshot(nextSnap);
        } else {
          this.finalizeStep();
        }
      }
    } else if (this.state === 'WAITING') {
      this.pauseTimer -= dt;
      if (this.pauseTimer <= 0) this.finalizeStep();
    }
  }

  private finalizeStep(): void {
    this.currentSnapshotIndex++;
    this.morphProgress = 0;
    const cur = this.snapshots[this.currentSnapshotIndex];
    this.notifySnapshot(cur);

    if (this.currentSnapshotIndex < this.snapshots.length - 1) {
      this.startMorphStep();
    } else {
      this.state = 'IDLE';
      if (this.autoFit && cur) this.fitBoundsToScreen(this.getSnapBounds(cur));
      this.setStatus(cur && (!cur.visualOnly || cur.keepStatus) ? cur.text || 'Ready.' : 'Ready.');
      this.notifyState();
    }
  }

  private currentScene(): CompiledScene {
    const hasSnaps = this.snapshots.length > 0;
    const idx = hasSnaps ? Math.min(this.currentSnapshotIndex, this.snapshots.length - 1) : 0;
    const snapA = hasSnaps ? this.snapshots[idx] : null;
    const isMorphing =
      hasSnaps &&
      (this.state === 'MORPH' || this.state === 'WAITING' || this.state === 'STEP_WAIT') &&
      idx + 1 < this.snapshots.length;
    const snapB = isMorphing ? this.snapshots[idx + 1] : null;
    const t = isMorphing ? easeInOut(this.morphProgress) : 0;
    const canDimHover =
      (!hasSnaps || this.state === 'IDLE' || this.isPaused) &&
      this.hoveredRecordId !== null &&
      this.hoveredGroupIds !== null;

    if (this.sceneCompiler.handlesInterpolation) {
      return this.sceneCompiler.compile({
        snapA,
        snapB,
        t,
        rawMorphProgress: this.morphProgress,
        playbackState: this.state,
        theme: this.theme,
        viewOpts: this.viewOpts,
        hoveredRecordId: this.hoveredRecordId,
        dimGroupIds: canDimHover ? this.hoveredGroupIds : null
      });
    }

    const sceneA = this.sceneCompiler.compile({
      snapA,
      snapB: null,
      t: 0,
      rawMorphProgress: 0,
      playbackState: this.state,
      theme: this.theme,
      viewOpts: this.viewOpts,
      hoveredRecordId: this.hoveredRecordId,
      dimGroupIds: canDimHover ? this.hoveredGroupIds : null
    });

    if (snapB) {
      const sceneB = this.sceneCompiler.compile({
        snapA: snapB,
        snapB: null,
        t: 0,
        rawMorphProgress: 0,
        playbackState: this.state,
        theme: this.theme,
        viewOpts: this.viewOpts,
        hoveredRecordId: this.hoveredRecordId,
        dimGroupIds: canDimHover ? this.hoveredGroupIds : null
      });
      return interpolateScenes(sceneA, sceneB, t);
    }

    return sceneA;
  }

  private draw(): CompiledScene {
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);

    c.save();
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawDotGrid(c);

    const scene = this.currentScene();
    if (scene.guides) {
      this.drawHorizontalGuides(c, scene.guides);
    }
    c.restore();

    this.lastDrawnRecords = [...scene.records, ...(scene.foreground?.records || [])];

    c.save();
    c.setTransform(
      this.dpr * this.camera.scale,
      0,
      0,
      this.dpr * this.camera.scale,
      this.dpr * this.camera.x,
      this.dpr * this.camera.y
    );

    for (const con of scene.backConnectors || []) this.drawConnector(con);
    for (const rec of scene.records || []) this.drawRecord(rec);
    for (const ptr of scene.pointers || []) this.drawPointerBox(ptr);
    for (const con of scene.connectors || []) this.drawConnector(con);
    for (const dot of scene.dots || []) this.drawDot(dot);
    if (scene.foreground) {
      for (const ptr of scene.foreground.pointers) this.drawPointerBox(ptr);
      for (const rec of scene.foreground.records) this.drawRecord(rec);
      for (const con of scene.foreground.connectors) this.drawConnector(con);
      for (const dot of scene.foreground.dots) this.drawDot(dot);
    }
    for (const ov of scene.overlays || []) this.drawOverlay(ov);

    if (this.hoveredRecordId) {
      const hovered = this.lastDrawnRecords.find(r => r.id === this.hoveredRecordId && r.tooltip);
      if (hovered && hovered.tooltip) this.drawTooltip(hovered);
    }

    c.restore();
    if (scene.sequenceRibbon) {
      c.save();
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.drawSequenceRibbon(scene.sequenceRibbon);
      c.restore();
    }
    return scene;
  }

  private drawSequenceRibbon(ribbon: NonNullable<CompiledScene['sequenceRibbon']>): void {
    const ctx = this.ctx;
    const { theme, values, label } = ribbon;
    const startX = 14, maxRight = this.viewWidth - 135, y = this.viewHeight - 46, h = 32;
    if (!values.length || maxRight - startX < 140) return;
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    const labelW = ctx.measureText(label).width;
    const chips = values.map(value => {
      const text = String(value);
      return { text, w: Math.max(24, ctx.measureText(text).width + 12) };
    });
    const visible: typeof chips = [];
    let usedW = 0;
    for (let i = chips.length - 1; i >= 0; i--) {
      const needed = chips[i].w + (visible.length ? 5 : 0);
      if (usedW + needed > maxRight - startX - 24 - labelW && visible.length) break;
      visible.unshift(chips[i]);
      usedW += needed;
    }
    const truncated = visible.length < chips.length;
    ctx.fillStyle = theme.PILL_BG;
    ctx.strokeStyle = theme.PILL_BORDER;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(startX, y, 12 + labelW + 8 + (truncated ? 18 : 0) + usedW + 10, h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme.PILL_TEXT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, startX + 10, y + h / 2);
    let x = startX + 10 + labelW + 8;
    if (truncated) {
      ctx.fillStyle = theme.LEVEL_TEXT;
      ctx.fillText('…', x, y + h / 2);
      x += 18;
    }
    visible.forEach((chip, index) => {
      const last = index === visible.length - 1;
      ctx.fillStyle = last ? theme.PROCESSED : theme.DEFAULT;
      ctx.beginPath();
      ctx.roundRect(x, y + 5, chip.w, h - 10, 4);
      ctx.fill();
      ctx.fillStyle = last ? '#FFFFFF' : theme.TEXT;
      ctx.textAlign = 'center';
      ctx.fillText(chip.text, x + chip.w / 2, y + h / 2 + 0.5);
      x += chip.w + 5;
    });
  }

  private drawDotGrid(ctx: CanvasRenderingContext2D): void {
    let step = 36 * this.camera.scale;
    while (step < 16) step *= 2;
    while (step > 90) step /= 2;

    const offsetX = ((this.camera.x % step) + step) % step;
    const offsetY = ((this.camera.y % step) + step) % step;

    ctx.fillStyle = this.theme.BG_DOT;
    for (let x = offsetX; x < this.viewWidth; x += step) {
      for (let y = offsetY; y < this.viewHeight; y += step) {
        ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
      }
    }
  }

  private drawHorizontalGuides(ctx: CanvasRenderingContext2D, guides: SceneGuide[]): void {
    if (!guides.length) return;
    ctx.save();
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (const g of guides) {
      const screenY = g.y * this.camera.scale + this.camera.y;
      if (screenY < -10 || screenY > this.viewHeight + 10) continue;

      ctx.strokeStyle = this.theme.LEVEL_LINE;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(0, screenY);
      ctx.lineTo(this.viewWidth - 36, screenY);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = this.theme.LEVEL_TEXT;
      ctx.fillText(g.label, this.viewWidth - 12, screenY);
    }
    ctx.restore();
  }

  private rect(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    alpha = 1,
    stroke: string | null = null,
    lineWidth = 0,
    r = 6
  ): void {
    const c = this.ctx;
    c.save();
    c.globalAlpha *= alpha;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill && fill !== 'transparent') {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke && lineWidth > 0) {
      c.strokeStyle = stroke;
      c.lineWidth = lineWidth;
      c.stroke();
    }
    c.restore();
  }

  private text(
    t: string,
    x: number,
    y: number,
    font = '20px sans-serif',
    align: CanvasTextAlign = 'center',
    color = this.theme.TEXT_DARK,
    alpha = 1
  ): void {
    const c = this.ctx;
    c.save();
    c.globalAlpha *= alpha;
    c.font = font;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(String(t), x, y);
    c.restore();
  }

  private drawDot(d: SceneDot): void {
    const c = this.ctx;
    c.save();
    c.globalAlpha *= d.alpha ?? 1;
    c.beginPath();
    c.fillStyle = d.color;
    c.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  private drawCurvedArrowHead(x: number, y: number, angle: number, col: string, head = 13): void {
    const c = this.ctx;
    c.save();
    c.fillStyle = col;
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-head * 1.4, -head / 2);
    c.quadraticCurveTo(-head * 0.9, 0, -head * 1.4, head / 2);
    c.closePath();
    c.fill();
    c.restore();
  }

  private drawArrow(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    col: string,
    alpha = 1,
    lineWidth = 2.8,
    head = 13,
    dashed = false,
    showHead = true
  ): void {
    if (Math.hypot(x2 - x1, y2 - y1) < 2) return;
    const c = this.ctx;
    c.save();
    c.globalAlpha *= alpha;
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineWidth = lineWidth;
    if (dashed) c.setLineDash([7, 5]);
    const a = Math.atan2(y2 - y1, x2 - x1);
    const shorten = showHead ? head * 0.88 : 0;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2 - shorten * Math.cos(a), y2 - shorten * Math.sin(a));
    c.stroke();
    c.setLineDash([]);
    if (showHead) {
      this.drawCurvedArrowHead(x2, y2, a, col, head);
    }
    c.restore();
  }

  private drawRoutedArrow(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    below: boolean,
    col: string,
    lineWidth = 3,
    alpha = 1
  ): void {
    const c = this.ctx;
    const dir = x2 >= x1 ? 1 : -1;
    const v = below ? 1 : -1;
    const offset = 41;
    const r = 14;
    const routeY = (below ? Math.max(y1, y2) : Math.min(y1, y2)) + v * offset;
    const startX = x1 + dir * 34;
    const endX = x2 - dir * 34;

    c.save();
    c.globalAlpha *= alpha;
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineWidth = lineWidth;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(startX - dir * r, y1);
    c.quadraticCurveTo(startX, y1, startX, y1 + v * r);
    c.lineTo(startX, routeY - v * r);
    c.quadraticCurveTo(startX, routeY, startX + dir * r, routeY);
    c.lineTo(endX - dir * r, routeY);
    c.quadraticCurveTo(endX, routeY, endX, routeY - v * r);
    c.lineTo(endX, y2 + v * r);
    c.quadraticCurveTo(endX, y2, endX + dir * r, y2);
    c.lineTo(x2, y2);
    c.stroke();

    this.drawCurvedArrowHead(x2, y2, dir > 0 ? 0 : Math.PI, col, 14);
    c.restore();
  }

  private drawPlayingArrow(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    col: string,
    dash = false,
    lineWidth = 3,
    alpha = 1
  ): void {
    if (x2 - x1 < 45) {
      this.drawArrow(x1, y1, x2, y2, col, alpha, lineWidth, 14, dash, true);
      return;
    }
    const c = this.ctx;
    const r = 10;
    const dy = y1 - y2;
    const diag = Math.max(24, dy);
    const bendX = x2 - diag;
    const straightEndX = bendX - r;

    c.save();
    c.globalAlpha *= alpha;
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineWidth = lineWidth;
    if (dash) c.setLineDash([8, 6]);
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(straightEndX, y1);
    c.quadraticCurveTo(bendX, y1, bendX + r, y1 - r);
    c.lineTo(x2, y2);
    c.stroke();

    c.setLineDash([]);
    const a = Math.atan2(y2 - (y1 - r), x2 - (bendX + r));
    this.drawCurvedArrowHead(x2, y2, a, col, 14);
    c.restore();
  }

  private drawDetourArrow(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    amount: number,
    offset: number,
    col: string,
    lineWidth = 3,
    head = 16,
    alpha = 1
  ): void {
    const c = this.ctx;
    const d = offset * amount;
    c.save();
    c.globalAlpha *= alpha;
    c.strokeStyle = col;
    c.lineWidth = lineWidth;
    const midY = y1 + d;
    const r = d / 3;
    const a = Math.atan2(y2 - midY, x2 - (x2 - d));
    const shorten = head * 0.8;
    const endX = x2 - shorten * Math.cos(a);
    const endY = y2 - shorten * Math.sin(a);
    c.beginPath();
    c.moveTo(x1, y1);
    c.arcTo(x1 + d, midY, x2 - d, midY, r);
    c.arcTo(x2 - d, midY, x2, y2, r);
    c.lineTo(endX, endY);
    c.stroke();
    this.drawCurvedArrowHead(x2, y2, a, col, head);
    c.restore();
  }

  private drawConnector(con: SceneConnector): void {
    const c = this.ctx;
    const alpha = con.alpha ?? 1;
    if (alpha <= 0.01) return;

    if (con.route === 'line') {
      c.save();
      c.globalAlpha *= alpha;
      c.beginPath();
      c.strokeStyle = con.color;
      c.lineWidth = con.lineWidth || 2.5;
      if (con.roundCap) c.lineCap = 'round';
      c.moveTo(con.x1, con.y1);
      c.lineTo(con.x2, con.y2);
      c.stroke();
      c.restore();
    } else if (con.route === 'nullTick') {
      c.save();
      c.globalAlpha *= alpha;
      c.beginPath();
      c.strokeStyle = con.color;
      c.lineWidth = con.lineWidth || 2.5;
      c.moveTo(con.x1, con.y1);
      c.lineTo(con.x2, con.y2);
      c.stroke();

      const perp = con.perpSize || 6;
      const angle = Math.atan2(con.y2 - con.y1, con.x2 - con.x1) + Math.PI / 2;
      c.beginPath();
      c.moveTo(con.x2 - perp * Math.cos(angle), con.y2 - perp * Math.sin(angle));
      c.lineTo(con.x2 + perp * Math.cos(angle), con.y2 + perp * Math.sin(angle));
      c.stroke();
      c.restore();
    } else if (con.route === 'verticalExitArrow') {
      const { x1, y1, x2, y2, exitY, useVerticalExit, bend = 8 } = con;
      const dxTotal = x2 - x1;
      const dyTotal = y2 - y1;
      if (Math.hypot(dxTotal, dyTotal) < 3) return;

      const angle = useVerticalExit ? Math.atan2(y2 - exitY, x2 - x1) : Math.atan2(dyTotal, dxTotal);
      const head = con.head || 13;
      const shorten = head * 0.8;
      const lineEndX = x2 - Math.cos(angle) * shorten;
      const lineEndY = y2 - Math.sin(angle) * shorten;

      c.save();
      c.globalAlpha *= alpha;
      c.beginPath();
      c.strokeStyle = con.color;
      c.lineWidth = con.lineWidth || 2.5;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.moveTo(x1, y1);

      if (useVerticalExit) {
        const dxOut = lineEndX - x1;
        const dyOut = lineEndY - exitY;
        const lenOut = Math.hypot(dxOut, dyOut) || 1;
        const b = Math.min(bend, lenOut * 0.35);
        const p1Y = exitY - b;
        const p2X = x1 + (dxOut / lenOut) * b;
        const p2Y = exitY + (dyOut / lenOut) * b;

        c.lineTo(x1, p1Y);
        c.quadraticCurveTo(x1, exitY, p2X, p2Y);
        c.lineTo(lineEndX, lineEndY);
      } else {
        c.lineTo(lineEndX, lineEndY);
      }
      c.stroke();

      this.drawCurvedArrowHead(x2, y2, angle, con.color, head);
      c.restore();
    } else if (con.route === 'bezierArrow') {
      c.save();
      c.globalAlpha *= alpha;
      c.beginPath();
      c.strokeStyle = con.color;
      c.lineWidth = con.lineWidth || 4.5;
      c.lineCap = 'round';
      c.moveTo(con.x1, con.y1);
      c.bezierCurveTo(con.cp1X, con.cp1Y, con.cp2X, con.cp2Y, con.endX2, con.y2);
      c.stroke();

      const angle = Math.atan2(con.y2 - con.cp2Y, con.x2 - con.cp2X);
      this.drawCurvedArrowHead(con.x2, con.y2, angle, con.color, con.head || 15);
      c.restore();
    } else if (con.route === 'wrapArrow') {
      const radius = 12;
      const right = con.x1 + 48;
      const left = con.x2 - 48;
      c.save();
      c.globalAlpha *= alpha;
      c.strokeStyle = con.color;
      c.lineWidth = 3;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      if (con.dashed) c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(con.x1, con.y1);
      c.lineTo(right - radius, con.y1);
      c.quadraticCurveTo(right, con.y1, right, con.y1 + radius);
      c.lineTo(right, con.bottom - radius);
      c.quadraticCurveTo(right, con.bottom, right - radius, con.bottom);
      c.lineTo(left + radius, con.bottom);
      c.quadraticCurveTo(left, con.bottom, left, con.bottom - radius);
      c.lineTo(left, con.y2 + radius);
      c.quadraticCurveTo(left, con.y2, left + radius, con.y2);
      c.lineTo(con.x2 - 14, con.y2);
      c.stroke();
      c.setLineDash([]);
      this.drawCurvedArrowHead(con.x2, con.y2, 0, con.color, 20);
      c.restore();
    } else if (con.route === 'viaArrow') {
      const angle = Math.atan2(con.y2 - con.midY, con.x2 - con.midX);
      const head = con.head ?? 17;
      c.save();
      c.globalAlpha *= alpha;
      c.strokeStyle = con.color;
      c.lineWidth = con.lineWidth ?? 3;
      c.beginPath();
      c.moveTo(con.x1, con.y1);
      c.arcTo(con.midX, con.midY, con.x2, con.y2, 16);
      c.lineTo(con.x2 - head * 0.8 * Math.cos(angle), con.y2 - head * 0.8 * Math.sin(angle));
      c.stroke();
      this.drawCurvedArrowHead(con.x2, con.y2, angle, con.color, head);
      c.restore();
    } else if (con.route === 'tailArrow') {
      const cornerX = con.x2 - con.offset;
      const angle = Math.atan2(con.y2 - con.y1, con.x2 - cornerX);
      const head = con.head ?? 16;
      const shorten = head * 0.8;
      c.save();
      c.globalAlpha *= alpha;
      c.strokeStyle = con.color;
      c.lineWidth = con.lineWidth ?? 3;
      if (con.dashed) c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(con.x1, con.y1);
      if (cornerX > con.x1) c.arcTo(cornerX, con.y1, con.x2, con.y2, con.radius);
      c.lineTo(con.x2 - shorten * Math.cos(angle), con.y2 - shorten * Math.sin(angle));
      c.stroke();
      this.drawCurvedArrowHead(con.x2, con.y2, angle, con.color, head);
      c.restore();
    } else if (con.route === 'detour') {
      this.drawDetourArrow(
        con.x1,
        con.y1,
        con.x2,
        con.y2,
        con.amount,
        con.offset ?? 46,
        con.color,
        con.lineWidth || 3,
        con.head || 16,
        alpha
      );
    } else if (con.route === 'routed') {
      this.drawRoutedArrow(
        con.x1,
        con.y1,
        con.x2,
        con.y2,
        con.below !== false,
        con.color,
        con.lineWidth || 3,
        alpha
      );
    } else if (con.route === 'playing') {
      this.drawPlayingArrow(
        con.x1,
        con.y1,
        con.x2,
        con.y2,
        con.color,
        Boolean(con.dashed),
        con.lineWidth || 3,
        alpha
      );
    } else {
      this.drawArrow(
        con.x1,
        con.y1,
        con.x2,
        con.y2,
        con.color,
        alpha,
        con.lineWidth || 2.8,
        con.head || 13,
        Boolean(con.dashed),
        con.showHead !== false
      );
    }
  }

  private drawPointerBox(ptr: ScenePointer): void {
    const a = ptr.alpha ?? 1;
    const c = this.ctx;
    c.save();
    c.globalAlpha *= a;

    if (ptr.labelPosition === 'left') {
      c.font = ptr.labelFont || '600 15px "IBM Plex Mono", monospace';
      c.fillStyle = ptr.labelColor || this.theme.TEXT_DARK;
      c.textAlign = 'right';
      c.textBaseline = ptr.labelBaseline || 'middle';
      c.fillText(
        ptr.label,
        ptr.x + (ptr.labelOffsetX ?? -7),
        ptr.y + (ptr.labelOffsetY ?? ptr.h / 2)
      );
    } else {
      c.font = ptr.labelFont || '19px "IBM Plex Mono", monospace';
      c.fillStyle = ptr.labelColor || this.theme.TEXT_DARK;
      c.textAlign = 'center';
      c.textBaseline = ptr.labelBaseline || 'middle';
      c.fillText(
        ptr.label,
        ptr.x + (ptr.labelOffsetX ?? ptr.w / 2),
        ptr.y + (ptr.labelOffsetY ?? -12)
      );
    }

    this.rect(ptr.x, ptr.y, ptr.w, ptr.h, ptr.fill, 1, null, 0, ptr.radius ?? 6);

    if (ptr.showDot !== false && ptr.dotColor) {
      this.drawDot({
        x: ptr.x + ptr.w / 2,
        y: ptr.y + ptr.h / 2,
        r: ptr.dotR || 7,
        color: ptr.dotColor,
        alpha: ptr.dotAlpha ?? 1
      });
    }

    c.restore();
  }

  private drawRecord(rec: SceneRecord): void {
    const scale = rec.scale ?? 1;
    const alpha = rec.alpha ?? 1;
    if (scale <= 0.02 || alpha <= 0.02) return;

    const c = this.ctx;
    c.save();
    c.globalAlpha *= alpha;
    c.translate(rec.x, rec.y);
    c.scale(scale, scale);

    if (rec.shape === 'circle') {
      const r = rec.r ?? 28;
      if (rec.ringColor) {
        c.beginPath();
        c.arc(0, 0, r + 5, 0, Math.PI * 2);
        c.strokeStyle = rec.ringColor;
        c.lineWidth = 2.5;
        c.stroke();
      }

      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.fillStyle = rec.fill || this.theme.DEFAULT;
      c.fill();
      c.strokeStyle = rec.stroke || rec.fill || this.theme.STROKE;
      c.lineWidth = rec.lineWidth || 2.2;
      c.stroke();

      if (rec.text) {
        c.fillStyle = rec.textColor || this.theme.TEXT;
        c.font = rec.font || '700 18px sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(rec.text, 0, 1);
      }
      if (rec.separator) {
        c.strokeStyle = rec.separator.color;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(rec.separator.x1, rec.separator.y);
        c.lineTo(rec.separator.x2, rec.separator.y);
        c.stroke();
      }
      for (const line of rec.textLines || []) {
        c.fillStyle = line.color;
        c.font = line.font;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(line.text, 0, line.y);
      }
    } else {
      const w = rec.w ?? 0;
      const h = rec.h ?? 0;
      if (rec.ringColor) {
        this.rect(-4, -4, w + 8, h + 8, 'transparent', 1, rec.ringColor, 2.5, 8);
      }
      if (rec.outlineColor) {
        c.strokeStyle = rec.outlineColor;
        c.lineWidth = 2.5;
        c.strokeRect(-2.5, -2.5, w + 5, h + 5);
      }
      if (rec.leftLabel) {
        this.text(
          rec.leftLabel.text,
          rec.leftLabel.offsetX,
          rec.leftLabel.offsetY,
          rec.leftLabel.font || '25px "IBM Plex Mono", monospace',
          'right',
          rec.leftLabel.color || this.theme.TEXT_DARK,
          1
        );
      }

      for (const cell of rec.cells || []) {
        const cx = cell.offsetX;
        const cy = cell.offsetY ?? 0;
        const ch = cell.h ?? h;
        this.rect(cx, cy, cell.w, ch, cell.fill, 1, cell.stroke ?? null, cell.lineWidth ?? 0, cell.radius ?? 6);

        if (cell.fieldLabel) {
          c.fillStyle = cell.fieldLabel.color;
          c.font = '700 8px "IBM Plex Mono", monospace';
          c.textAlign = 'left';
          c.textBaseline = 'top';
          c.fillText(cell.fieldLabel.text, cx + 3.5, cy + 2);
        }
        if (cell.text) {
          this.text(
            cell.text,
            cx + cell.w / 2,
            cy + ch / 2 + (cell.textOffsetY ?? 1),
            cell.font || '700 18px sans-serif',
            'center',
            cell.textColor || this.theme.TEXT_DARK,
            1
          );
        }
        if (cell.dotColor) {
          this.drawDot({
            x: cx + cell.w / 2,
            y: cy + ch / 2,
            r: cell.dotR ?? 6.5,
            color: cell.dotColor,
            alpha: 1
          });
        }
        if (cell.topLabel) {
          this.text(
            cell.topLabel,
            cx + cell.w / 2,
            cy - 13,
            '15px "IBM Plex Mono", monospace',
            'center',
            this.theme.TEXT_DARK,
            1
          );
        }
        if (cell.bottomLabel) {
          this.text(
            cell.bottomLabel,
            cx + cell.w / 2,
            cy + ch + 14,
            '600 12px "IBM Plex Mono", monospace',
            'center',
            this.theme.LEVEL_TEXT,
            1
          );
        }
      }

      if (rec.headerLabel) {
        c.save();
        c.font = rec.headerLabel.font || '24px "IBM Plex Mono", monospace';
        c.fillStyle = rec.headerLabel.color || this.theme.TEXT_DARK;
        c.textAlign = rec.headerLabel.align || 'center';
        c.textBaseline = rec.headerLabel.baseline || 'alphabetic';
        c.fillText(rec.headerLabel.text, rec.headerLabel.offsetX, rec.headerLabel.offsetY);
        c.restore();
      }
    }

    for (const b of rec.badges || []) {
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      c.fillStyle = b.fill;
      c.fill();
      c.strokeStyle = b.stroke;
      c.lineWidth = b.lineWidth || 1.2;
      c.stroke();
      c.fillStyle = b.textColor;
      c.font = b.font;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(b.text, b.x, b.y + 0.5);
    }

    c.restore();
  }

  private drawOverlay(ov: SceneOverlay): void {
    const c = this.ctx;
    if (ov.kind === 'circleFlash') {
      c.save();
      c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(performance.now() / 110));
      c.strokeStyle = this.theme.RED;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(ov.x, ov.y, ov.r ?? 29, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    } else if (ov.kind === 'boxFlash') {
      c.save();
      c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(performance.now() / 110));
      c.strokeStyle = this.theme.RED;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(ov.x, ov.y, ov.w, ov.h, 10);
      c.stroke();
      c.restore();
    } else if (ov.kind === 'linkedNodeFlash') {
      const { x, y, cell: w, nodeWidth: nw, elementOffsetY } = ov;
      const p = 8, r = 8, ey = y + elementOffsetY;
      c.save();
      c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(performance.now() / 110));
      c.strokeStyle = this.theme.RED;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x - p + r, ey - p); c.lineTo(x + w + p - r, ey - p);
      c.arcTo(x + w + p, ey - p, x + w + p, ey - p + r, r); c.lineTo(x + w + p, y - p - r);
      c.arcTo(x + w + p, y - p, x + w + p + r, y - p, r); c.lineTo(x + nw + p - r, y - p);
      c.arcTo(x + nw + p, y - p, x + nw + p, y - p + r, r); c.lineTo(x + nw + p, y + w + p - r);
      c.arcTo(x + nw + p, y + w + p, x + nw + p - r, y + w + p, r); c.lineTo(x - p + r, y + w + p);
      c.arcTo(x - p, y + w + p, x - p, y + w + p - r, r); c.lineTo(x - p, ey - p + r);
      c.arcTo(x - p, ey - p, x - p + r, ey - p, r); c.closePath();
      c.stroke();
      c.restore();
    } else if (ov.kind === 'cross') {
      c.save();
      c.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(performance.now() / 110));
      c.strokeStyle = this.theme.RED;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(ov.x - 6, ov.y - 6);
      c.lineTo(ov.x + ov.w + 6, ov.y + ov.h + 6);
      c.moveTo(ov.x + ov.w + 6, ov.y - 6);
      c.lineTo(ov.x - 6, ov.y + ov.h + 6);
      c.stroke();
      c.restore();
    } else if (ov.kind === 'floatingText') {
      const t = ov.progress ?? 1;
      const x = ov.x1 + (ov.x2 - ov.x1) * t;
      const y = ov.y1 + (ov.y2 - ov.y1) * t;
      this.text(ov.text, x, y, ov.font, 'center', ov.color, 1);
    } else if (ov.kind === 'pill') {
      c.save();
      if (ov.alpha !== undefined) c.globalAlpha *= ov.alpha;
      c.font = ov.font || '700 11.5px "Plus Jakarta Sans", sans-serif';
      const w = ov.w ?? c.measureText(ov.text).width + (ov.padX ?? 14);
      const h = ov.h ?? 22;
      const px = ov.x - w / 2;
      const py = ov.y - h / 2;

      c.fillStyle = ov.fill;
      c.strokeStyle = ov.stroke;
      c.lineWidth = ov.lineWidth || 1.5;
      c.beginPath();
      c.roundRect(px, py, w, h, ov.radius ?? h / 2);
      c.fill();
      c.stroke();

      c.fillStyle = ov.textColor;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ov.text, ov.x, ov.y + 0.5);
      c.restore();
    } else if (ov.kind === 'dashedLine') {
      c.save();
      if (ov.alpha !== undefined) c.globalAlpha *= ov.alpha;
      c.strokeStyle = ov.color;
      c.lineWidth = ov.lineWidth || 2;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(ov.x1, ov.y1);
      c.lineTo(ov.x2, ov.y2);
      c.stroke();
      c.restore();
    }
  }

  private drawTooltip(rec: SceneRecord): void {
    const tooltip = rec.tooltip;
    if (!tooltip) return;

    const ctx = this.ctx;
    const invScale = 1 / this.camera.scale;
    const tx = rec.shape === 'circle' ? rec.x : rec.x + (rec.w ?? 0) / 2;
    const ty = tooltip.anchorY - 12 * invScale;

    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(invScale, invScale);

    ctx.font = '600 12.5px "Plus Jakarta Sans", sans-serif';
    const metrics = ctx.measureText(tooltip.text);
    const w = metrics.width + 18;
    const h = 26;

    ctx.fillStyle = this.theme.PILL_BG;
    ctx.strokeStyle = this.theme.PILL_BORDER;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h, w, h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-5, -1);
    ctx.lineTo(5, -1);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fillStyle = this.theme.PILL_BG;
    ctx.fill();

    ctx.fillStyle = tooltip.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tooltip.text, 0, -h / 2);

    ctx.restore();
  }
}
