(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  /**
   * Owns canvas playback, camera state, pointer/hover interaction, and scene rendering.
   * A layout engine supplies snapshots and a scene compiler supplies the visual scene data.
   *
   * @class
   * @property {HTMLCanvasElement} canvas - Canvas element rendered by the engine.
   * @property {CanvasRenderingContext2D} ctx - Two-dimensional drawing context.
   * @property {Object} camera - Current and target pan/zoom camera values.
   * @property {Object[]} snapshots - Resolved scenes waiting to be played.
   */
  class SceneEngine {
    constructor(canvas, config) {
      const {
        easeInOut,
        interpolateScenes,
        mergeBounds,
        resolveCameraPolicy,
        computeFittedCamera,
        computeDefaultCamera
      } = core;
      this._easeInOut = easeInOut;
      this._interpolateScenes = interpolateScenes;
      this._mergeBounds = mergeBounds;
      this._resolveCameraPolicy = resolveCameraPolicy;
      this._computeFittedCamera = computeFittedCamera;
      this._computeDefaultCamera = computeDefaultCamera;

      this.canvas = canvas;
      this.container = canvas.parentElement;
      const ctx = this.canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize 2D canvas context');
      }
      this.ctx = ctx;
      this.theme = config.theme || core.CORE_THEMES.light;
      this.layoutEngine = config.layoutEngine;
      this.cameraPolicy = this._resolveCameraPolicy(this.layoutEngine);
      this.sceneCompiler = config.sceneCompiler;
      this.viewOpts = config.viewOpts || {};
      this.callbacks = config.callbacks || {};

      this.dpr = 1;
      this.viewWidth = 800;
      this.viewHeight = 600;
      this.hasInitializedView = false;
      this.camera = { scale: 1, targetScale: 1, x: 0, targetX: 0, y: 0, targetY: 0 };

      this.snapshots = [];
      this.currentSnapshotIndex = 0;
      this.lastDrawnRecords = [];
      this.hoveredRecordId = null;
      this.hoveredGroupIds = null;

      this.state = 'IDLE';
      this.isPaused = false;
      this.stepMode = false;
      this.singleStepTarget = null;
      this.morphProgress = 0;
      this.baseMorphSpeed = this.layoutEngine.baseMorphSpeed ?? 2.6;
      this.speedMultiplier = 1;
      this.pauseTimer = 0;
      this.autoFit = true;
      this.hasDynamicFit = false;

      this.rafId = null;
      this.lastTime = null;
      this.needsRender = false;

      this.isDragging = false;
      this.dragMoved = false;
      this.pointerDownRecord = null;
      this.dragStart = { x: 0, y: 0 };
      this.initialCamera = { x: 0, y: 0 };
      this.initialPinchDist = 0;
      this.initialScale = 1;

      this.resizeObserver = null;
      this.destroyed = false;

      this.handleResizeBound = () => this.resize();
      this.handleMouseDownBound = e => this.onMouseDown(e);
      this.handleMouseMoveBound = e => this.onMouseMove(e);
      this.handleMouseUpBound = () => this.onMouseUp();
      this.handleMouseLeaveBound = () => this.onMouseLeave();
      this.handleContextMenuBound = e => this.onContextMenu(e);
      this.handleWheelBound = e => this.onWheel(e);
      this.handleTouchStartBound = e => this.onTouchStart(e);
      this.handleTouchMoveBound = e => this.onTouchMove(e);
      this.handleTouchEndBound = e => this.onTouchEnd(e);

      this.bindEvents();
      this.resize();
    }

    bindEvents() {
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

    destroy() {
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

    setCallbacks(callbacks) {
      this.callbacks = callbacks || {};
    }

    setPlugin(layoutEngine, sceneCompiler, viewOpts) {
      this.layoutEngine = layoutEngine;
      this.sceneCompiler = sceneCompiler;
      this.viewOpts = viewOpts || {};
      this.hasInitializedView = false;
      this.reset('Ready.');
    }

    setTheme(theme) {
      this.theme = theme;
      this.requestRender();
    }

    setAutoFit(enabled) {
      this.autoFit = Boolean(enabled);
      if (this.autoFit) this.fitCurrentScene();
    }

    setSpeed(mult) {
      this.speedMultiplier = mult;
    }

    setStepMode(enabled) {
      this.stepMode = Boolean(enabled);
      if (!this.stepMode && this.state === 'STEP_WAIT') {
        this.isPaused = false;
        this.finalizeStep();
      }
      this.notifyState();
      this.requestRender();
    }

    setViewOptions(patch, relayout = false) {
      this.viewOpts = { ...this.viewOpts, ...patch };
      if (relayout && this.snapshots.length > 0) {
        this.snapshots = this.resolveAllSnapshots(this.snapshots, this.viewOpts);
      }
      if (relayout && this.autoFit) {
        this.fitCurrentScene();
      }
      this.requestRender();
    }

    isBusy() {
      return (
        this.state !== 'IDLE' ||
        (this.isPaused && this.currentSnapshotIndex < this.snapshots.length - 1)
      );
    }

    getPlaybackStatus() {
      return {
        state: this.state,
        isPaused: this.isPaused,
        stepMode: this.stepMode,
        isBusy: this.isBusy(),
        index: this.currentSnapshotIndex,
        total: this.snapshots.length
      };
    }

    requestRender() {
      if (this.destroyed) return;
      this.needsRender = true;
      if (this.rafId === null) {
        this.rafId = requestAnimationFrame(t => this.loop(t));
      }
    }

    notifyState() {
      this.callbacks.onStateChange?.(this.getPlaybackStatus());
    }

    notifySnapshot(snap) {
      if (snap && this.callbacks.onSnapshotChange) {
        this.callbacks.onSnapshotChange(snap.state);
      }
    }

    setStatus(text) {
      this.callbacks.onStatus?.(text);
    }

    resolveAllSnapshots(rawSnapshots, viewOpts) {
      const cache = new Map();
      let prevResolved = null;

      return rawSnapshots.map(rawSnap => {
        const snap = core.normalizeStepSnapshot ? core.normalizeStepSnapshot(rawSnap) : rawSnap;
        const cacheKey =
          snap.layoutKey !== undefined ? snap.layoutKey : this.layoutEngine.getCacheKey?.(snap);
        let resolved;
        if (cacheKey !== undefined && cache.has(cacheKey)) {
          resolved = cache.get(cacheKey);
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

    getSnapBounds(snap, useFocus = false) {
      if (!snap) {
        return { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
      }
      if (useFocus) {
        const directFocus = snap.focusBounds || snap.meta?.focusBounds;
        if (directFocus) return directFocus;
        if (this.layoutEngine.getFocusBounds) {
          return this.layoutEngine.getFocusBounds(snap.resolved, this.viewOpts, snap);
        }
      }
      return this.layoutEngine.getBounds(snap.resolved, this.viewOpts, snap);
    }

    combineBounds(b1, b2) {
      return this._mergeBounds(b1, b2);
    }

    getRecordAtScreenPos(mx, my) {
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

    resolveHoverGroup(record) {
      if (!record) return null;
      if (record.relatedIds instanceof Set) return record.relatedIds;
      if (Array.isArray(record.relatedIds)) return new Set(record.relatedIds);
      if (record.groupKey !== undefined && record.groupKey !== null) {
        const set = new Set();
        for (const r of this.lastDrawnRecords) {
          if (r.groupKey === record.groupKey && r.entityId !== undefined) {
            set.add(r.entityId);
          }
        }
        return set.size > 0 ? set : null;
      }
      if (
        record.entityId !== undefined &&
        this.snapshots.length > 0 &&
        this.layoutEngine.getRelatedIds
      ) {
        const idx = Math.min(this.currentSnapshotIndex, this.snapshots.length - 1);
        return this.layoutEngine.getRelatedIds(this.snapshots[idx].state, record.entityId);
      }
      return null;
    }

    updateHover(nextHover) {
      const prevId = this.hoveredRecordId;
      const nextId = nextHover ? nextHover.id : null;
      this.hoveredRecordId = nextId;
      this.canvas.style.cursor = nextHover ? 'pointer' : 'default';

      if (prevId !== nextId) {
        this.hoveredGroupIds = this.resolveHoverGroup(nextHover);
        this.requestRender();
      }
    }

    onMouseDown(e) {
      if (e.button !== 0) return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      this.isDragging = true;
      this.dragMoved = false;
      this.pointerDownRecord = this.getRecordAtScreenPos(mx, my);
      this.dragStart = { x: mx, y: my };
      this.initialCamera = { x: this.camera.targetX, y: this.camera.targetY };
    }

    onMouseMove(e) {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (this.isDragging) {
        const dx = mx - this.dragStart.x;
        const dy = my - this.dragStart.y;
        if (Math.hypot(dx, dy) > 4) this.dragMoved = true;

        if (this.dragMoved) {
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

    onMouseUp() {
      if (this.isDragging && !this.dragMoved && this.pointerDownRecord) {
        this.callbacks.onRecordClick?.(this.pointerDownRecord.payload);
      }
      this.isDragging = false;
      this.pointerDownRecord = null;
      this.canvas.style.cursor = this.hoveredRecordId ? 'pointer' : 'default';
    }

    onMouseLeave() {
      this.isDragging = false;
      this.pointerDownRecord = null;
      this.updateHover(null);
    }

    onContextMenu(e) {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const rec = this.getRecordAtScreenPos(mx, my);
      if (rec && this.callbacks.onRecordRightClick) {
        e.preventDefault();
        this.callbacks.onRecordRightClick(rec.payload);
      }
    }

    onWheel(e) {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = Math.exp(-e.deltaY * 0.0012);
      this.zoomAt(this.camera.targetScale * factor, mx, my);
    }

    zoomAt(newScale, anchorX, anchorY) {
      newScale = Math.min(Math.max(0.08, newScale), 4.5);
      const worldX = (anchorX - this.camera.targetX) / this.camera.targetScale;
      const worldY = (anchorY - this.camera.targetY) / this.camera.targetScale;
      this.camera.targetScale = newScale;
      this.camera.targetX = anchorX - worldX * newScale;
      this.camera.targetY = anchorY - worldY * newScale;
      this.requestRender();
    }

    zoomBy(multiplier) {
      this.zoomAt(this.camera.targetScale * multiplier, this.viewWidth / 2, this.viewHeight / 2);
    }

    getTouchDistance(touches) {
      return Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY
      );
    }

    onTouchStart(e) {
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
      } else if (e.touches.length === 2) {
        this.isDragging = false;
        this.pointerDownRecord = null;
        this.initialPinchDist = this.getTouchDistance(e.touches);
        this.initialScale = this.camera.targetScale;
      }
    }

    onTouchMove(e) {
      e.preventDefault();
      if (e.touches.length === 1 && this.isDragging) {
        const t = e.touches[0];
        const rect = this.canvas.getBoundingClientRect();
        const dx = t.clientX - rect.left - this.dragStart.x;
        const dy = t.clientY - rect.top - this.dragStart.y;
        if (Math.hypot(dx, dy) > 6) this.dragMoved = true;

        if (this.dragMoved) {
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

    onTouchEnd(e) {
      if (this.isDragging && !this.dragMoved && this.pointerDownRecord) {
        this.callbacks.onRecordClick?.(this.pointerDownRecord.payload);
      }
      if (e.touches.length === 0) {
        this.isDragging = false;
        this.pointerDownRecord = null;
        this.initialPinchDist = 0;
      }
    }

    resize() {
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
        } else {
          this.fitBoundsToScreen(this.getSnapBounds(null));
        }
        this.camera.scale = this.camera.targetScale;
        this.camera.x = this.camera.targetX;
        this.camera.y = this.camera.targetY;
        this.hasInitializedView = true;
      } else if (this.autoFit && this.snapshots.length > 0) {
        const snap = this.snapshots[Math.min(this.currentSnapshotIndex, this.snapshots.length - 1)];
        this.fitBoundsToScreen(this.getSnapBounds(snap));
      }

      this.requestRender();
    }

    fitCurrentScene() {
      if (this.snapshots.length === 0) {
        const cam = this._computeDefaultCamera(this.cameraPolicy, this.viewWidth, this.viewHeight);
        this.camera.targetScale = cam.scale;
        this.camera.targetX = cam.x;
        this.camera.targetY = cam.y;
      } else {
        const snap = this.snapshots[Math.min(this.currentSnapshotIndex, this.snapshots.length - 1)];
        this.fitBoundsToScreen(this.getSnapBounds(snap));
      }
      this.requestRender();
    }

    fitBoundsToScreen(bounds) {
      if (this.viewWidth <= 0 || this.viewHeight <= 0) return;
      const cam = this._computeFittedCamera(this.cameraPolicy, bounds, this.viewWidth, this.viewHeight);
      this.camera.targetScale = cam.scale;
      this.camera.targetX = cam.x;
      this.camera.targetY = cam.y;
    }

    reset(statusText = 'Ready.') {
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
      this.hasDynamicFit = false;
      this.fitCurrentScene();
      this.setStatus(statusText);
      this.notifyState();
      this.requestRender();
    }

    enqueueOperation(rawSnapshots, instant = false) {
      if (!rawSnapshots || rawSnapshots.length === 0) return;

      const prepared = this.resolveAllSnapshots(rawSnapshots, this.viewOpts);
      this.hasDynamicFit = prepared.some(s => Boolean(s.shouldFit));

      let gBounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, hasNodes: false };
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
        if (this.autoFit || startedFromEmpty) {
          this.fitBoundsToScreen(this.getSnapBounds(last, false));
        }
        this.setStatus(last.status === 'clear' ? 'Ready.' : last.text || 'Ready.');
        this.notifySnapshot(last);
        this.notifyState();
        this.requestRender();
        return;
      }

      if (this.autoFit || startedFromEmpty) {
        if (this.hasDynamicFit) {
          this.fitBoundsToScreen(this.getSnapBounds(prepared[0], true));
        } else if (this.cameraPolicy.fitGlobalOnStart && gBounds.hasNodes !== false) {
          this.fitBoundsToScreen(gBounds);
        } else {
          const firstActive = prepared.find(s => this.getSnapBounds(s).hasNodes !== false);
          const initialBounds = firstActive
            ? this.combineBounds(this.getSnapBounds(prepared[0]), this.getSnapBounds(firstActive))
            : gBounds;
          this.fitBoundsToScreen(initialBounds);
        }
      }

      const first = this.snapshots[0];
      this.notifySnapshot(first);
      this.setStatus(first.status === 'clear' ? '\u00A0' : first.text || 'Ready.');

      if (this.autoFit || startedFromEmpty) {
        this.state = 'CAMERA';
      } else {
        this.startMorphStep();
      }

      this.notifyState();
      this.requestRender();
    }

    startMorphStep() {
      if (this.currentSnapshotIndex >= this.snapshots.length - 1) {
        this.state = 'IDLE';
        this.singleStepTarget = null;
        const last = this.snapshots[this.snapshots.length - 1];
        if (this.autoFit && last) this.fitBoundsToScreen(this.getSnapBounds(last, false));
        this.setStatus(last && last.status !== 'clear' ? last.text || 'Ready.' : 'Ready.');
        this.notifyState();
        return;
      }

      const cur = this.snapshots[this.currentSnapshotIndex];
      const next = this.snapshots[this.currentSnapshotIndex + 1];

      if (this.autoFit) {
        if (this.hasDynamicFit) {
          if (next?.shouldFit) {
            this.fitBoundsToScreen(this.getSnapBounds(next, true));
          }
        } else if (!this.cameraPolicy.fitGlobalOnStart) {
          this.fitBoundsToScreen(this.combineBounds(this.getSnapBounds(cur), this.getSnapBounds(next)));
        }
      }

      if (next.status === 'update') {
        this.setStatus(next.text || 'Ready.');
      } else if (next.status === 'clear') {
        this.setStatus('\u00A0');
      }

      this.notifySnapshot(next);
      this.state = 'MORPH';
      this.morphProgress = 0;
      this.notifyState();
      this.requestRender();
    }

    togglePause() {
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

    stepForward() {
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

    stepBackward() {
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
          while (target > 0 && this.snapshots[target].kind === 'transition') target--;
          this.currentSnapshotIndex = target;
        } else if (this.currentSnapshotIndex > 0 && this.state === 'STEP_WAIT') {
          this.currentSnapshotIndex--;
        }
        this.morphProgress = 0;
        this.state = 'IDLE';
      } else if (this.currentSnapshotIndex > 0) {
        let target = this.currentSnapshotIndex - 1;
        if (this.stepMode) {
          while (target > 0 && this.snapshots[target].kind === 'transition') target--;
        }
        this.currentSnapshotIndex = target;
        this.morphProgress = 0;
        this.state = 'IDLE';
      }

      const cur = this.snapshots[this.currentSnapshotIndex];
      if (this.autoFit && cur) {
        const useFocus = Boolean(this.hasDynamicFit && (cur.shouldFit || this.currentSnapshotIndex === 0));
        this.fitBoundsToScreen(this.getSnapBounds(cur, useFocus));
      }
      this.setStatus(cur.status === 'clear' ? '\u00A0' : cur.text || 'Ready.');
      this.notifySnapshot(cur);
      this.notifyState();
      this.requestRender();
    }

    skipToEnd() {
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
      this.setStatus(last.status === 'clear' ? 'Ready.' : last.text || 'Ready.');
      this.notifySnapshot(last);
      this.notifyState();
      this.requestRender();
    }

    isCameraSettled() {
      return (
        Math.hypot(this.camera.x - this.camera.targetX, this.camera.y - this.camera.targetY) < 0.25 &&
        Math.abs(this.camera.scale - this.camera.targetScale) < 0.0005
      );
    }

    hasAnimatedOverlays(scene) {
      return Boolean(
        scene?.animated ||
        scene?.overlays?.some(
          o => o.kind === 'circleFlash' || o.kind === 'boxFlash' || o.kind === 'cross' || o.kind === 'lFlash'
        )
      );
    }

    loop(timestamp) {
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

    update(dt) {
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
        const stepSpeed = nextSnap?.speed > 0 ? nextSnap.speed : 1;
        this.morphProgress += this.baseMorphSpeed * stepSpeed * this.speedMultiplier * dt;
        if (this.morphProgress >= 1) {
          this.morphProgress = 1;
          const isTransition = nextSnap?.kind === 'transition';
          const pauseSec = typeof nextSnap?.pause === 'number' && nextSnap.pause > 0 ? nextSnap.pause : 0;

          if (playingSingleStep && this.singleStepTarget !== null) {
            this.currentSnapshotIndex = this.singleStepTarget;
            this.singleStepTarget = null;
            this.morphProgress = 0;
            this.state = 'IDLE';
            const cur = this.snapshots[this.currentSnapshotIndex];
            if (this.autoFit && this.currentSnapshotIndex === this.snapshots.length - 1) {
              this.fitBoundsToScreen(this.getSnapBounds(cur));
            }
            this.setStatus(cur && cur.status !== 'clear' ? cur.text || 'Ready.' : '\u00A0');
            this.notifySnapshot(cur);
            this.notifyState();
          } else if (this.stepMode && !isTransition) {
            this.state = 'STEP_WAIT';
            this.notifySnapshot(nextSnap);
            this.notifyState();
          } else if (nextSnap && pauseSec > 0 && !isTransition) {
            this.state = 'WAITING';
            this.pauseTimer = pauseSec / (this.speedMultiplier * stepSpeed);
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

    finalizeStep() {
      this.currentSnapshotIndex++;
      this.morphProgress = 0;
      const cur = this.snapshots[this.currentSnapshotIndex];
      this.notifySnapshot(cur);

      if (this.currentSnapshotIndex < this.snapshots.length - 1) {
        this.startMorphStep();
      } else {
        this.state = 'IDLE';
        if (this.autoFit && cur) this.fitBoundsToScreen(this.getSnapBounds(cur));
        this.setStatus(cur && cur.status !== 'clear' ? cur.text || 'Ready.' : 'Ready.');
        this.notifyState();
      }
    }

    currentScene() {
      const hasSnaps = this.snapshots.length > 0;
      const idx = hasSnaps ? Math.min(this.currentSnapshotIndex, this.snapshots.length - 1) : 0;
      const snapA = hasSnaps ? this.snapshots[idx] : null;
      const isMorphing =
        hasSnaps &&
        (this.state === 'MORPH' || this.state === 'WAITING' || this.state === 'STEP_WAIT') &&
        idx + 1 < this.snapshots.length;
      const snapB = isMorphing ? this.snapshots[idx + 1] : null;
      const t = isMorphing ? this._easeInOut(this.morphProgress) : 0;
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
        return this._interpolateScenes(sceneA, sceneB, t);
      }

      return sceneA;
    }

    draw() {
      const c = this.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, this.canvas.width, this.canvas.height);

      c.save();
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const scene = this.currentScene();
      if (!scene.hideGrid) this.drawDotGrid(c);
      if (scene.guides) {
        this.drawHorizontalGuides(c, scene.guides);
      }
      c.restore();

      this.lastDrawnRecords = scene.records || [];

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
      if (scene.drawWorld) {
        scene.drawWorld(c, this.camera, this.hoveredRecordId);
      } else if (scene.drawOrder) {
        const topRecords = [];
        for (const item of scene.drawOrder) {
          if (item.kind === 'record') {
            if (item.value?.abovePointers) topRecords.push(item.value);
            else this.drawRecord(item.value);
          } else if (item.kind === 'pointer') this.drawPointerBox(item.value);
          else if (item.kind === 'connector') this.drawConnector(item.value);
          else if (item.kind === 'dot') this.drawDot(item.value);
        }
        for (const rec of topRecords) this.drawRecord(rec);
      } else {
        for (const rec of scene.records || []) {
          if (!rec.abovePointers) this.drawRecord(rec);
        }
        for (const ptr of scene.pointers || []) this.drawPointerBox(ptr);
        for (const con of scene.connectors || []) this.drawConnector(con);
        for (const dot of scene.dots || []) this.drawDot(dot);
        for (const rec of scene.records || []) {
          if (rec.abovePointers) this.drawRecord(rec);
        }
      }
      for (const ov of scene.overlays || []) this.drawOverlay(ov);

      if (this.hoveredRecordId && !scene.drawWorld) {
        const hovered = this.lastDrawnRecords.find(r => r.id === this.hoveredRecordId && r.tooltip);
        if (hovered && hovered.tooltip) this.drawTooltip(hovered);
      }

      c.restore();

      if (scene.screenOverlays && scene.screenOverlays.length > 0) {
        c.save();
        c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        for (const sov of scene.screenOverlays) this.drawScreenOverlay(sov);
        c.restore();
      }
      return scene;
    }

    drawDotGrid(ctx) {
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

    drawHorizontalGuides(ctx, guides) {
      if (!guides.length) return;
      ctx.save();
      ctx.font = '600 10px "Consolas", monospace';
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

    rect(x, y, w, h, fill, alpha = 1, stroke = null, lineWidth = 0, r = 6) {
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

    text(t, x, y, font = '20px sans-serif', align = 'center', color = this.theme.TEXT_DARK, alpha = 1, maxWidth = undefined, baseline = 'middle') {
      const c = this.ctx;
      c.save();
      c.globalAlpha *= alpha;
      c.font = font;
      c.textAlign = align;
      c.textBaseline = baseline;
      c.fillStyle = color;
      if (maxWidth !== undefined && maxWidth !== null) {
        c.fillText(String(t), x, y, maxWidth);
      } else {
        c.fillText(String(t), x, y);
      }
      c.restore();
    }

    drawDot(d) {
      const c = this.ctx;
      c.save();
      c.globalAlpha *= d.alpha ?? 1;
      c.beginPath();
      c.fillStyle = d.color;
      c.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    drawStyledRect(x, y, w, h, spec) {
      const fill = spec.fill;
      const hasVisibleFill = Boolean(fill && fill !== 'transparent');
      const stroke =
        spec.stroke !== undefined && spec.stroke !== null
          ? spec.stroke
          : (hasVisibleFill ? fill : null);
      const lineWidth = stroke
        ? (spec.lineWidth !== undefined && spec.lineWidth > 0 ? spec.lineWidth : 2)
        : 0;
      const radius = spec.radius ?? 6;
      const inset = spec.insetStroke !== undefined ? spec.insetStroke : Boolean(stroke && lineWidth > 0);
      if (inset && stroke && lineWidth > 0) {
        const half = lineWidth / 2;
        this.rect(x, y, w, h, fill, 1, null, 0, radius);
        this.rect(
          x + half,
          y + half,
          Math.max(0, w - lineWidth),
          Math.max(0, h - lineWidth),
          'transparent',
          1,
          stroke,
          lineWidth,
          Math.max(0, radius - half)
        );
      } else {
        this.rect(x, y, w, h, fill, 1, stroke, lineWidth, radius);
      }
    }

    effectiveArrowHead(len, head = 13, minHead = 4) {
      if (!head || !Number.isFinite(len) || len < minHead * 1.4) return 0;
      return Math.min(head, len / 1.4);
    }

    drawCurvedArrowHead(x, y, angle, col, head = 13) {
      if (!head || head <= 0) return;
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

    drawArrow(x1, y1, x2, y2, col, alpha = 1, lineWidth = 2.8, head = 13, dashed = false, showHead = true) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 2) return;
      const c = this.ctx;
      c.save();
      c.globalAlpha *= alpha;
      c.strokeStyle = col;
      c.fillStyle = col;
      c.lineWidth = lineWidth;
      if (dashed) c.setLineDash([8, 6]);
      const a = Math.atan2(y2 - y1, x2 - x1);
      const effHead = showHead ? this.effectiveArrowHead(len, head) : 0;
      const shorten = effHead > 0 ? Math.min(effHead * 0.88, len) : 0;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2 - shorten * Math.cos(a), y2 - shorten * Math.sin(a));
      c.stroke();
      c.setLineDash([]);
      if (effHead > 0) {
        this.drawCurvedArrowHead(x2, y2, a, col, effHead);
      }
      c.restore();
    }

    drawRoutedArrow(
      x1,
      y1,
      x2,
      y2,
      below,
      col,
      lineWidth = 3,
      alpha = 1,
      head = 14
    ) {
      const totalLen = Math.hypot(x2 - x1, y2 - y1);
      if (totalLen < 2) return;
      const c = this.ctx;
      const dir = x2 >= x1 ? 1 : -1;
      const v = below ? 1 : -1;
      const offset = 30;
      const r = 14;

      const routeY =
        (below ? Math.max(y1, y2) : Math.min(y1, y2)) +
        v * offset;

      const startX = x1 + dir * 40;
      const endX = x2 - dir * 40;

      const effHead = this.effectiveArrowHead(totalLen, head);
      const shorten = effHead > 0 ? effHead * 0.88 : 0;
      const lineEndX = x2 - dir * shorten;

      c.save();
      c.globalAlpha *= alpha;
      c.strokeStyle = col;
      c.lineWidth = lineWidth;

      c.beginPath();
      c.moveTo(x1, y1);

      c.lineTo(
        startX - dir * r,
        y1
      );

      c.quadraticCurveTo(
        startX,
        y1,
        startX,
        y1 + v * r
      );

      c.lineTo(
        startX,
        routeY - v * r
      );

      c.quadraticCurveTo(
        startX,
        routeY,
        startX + dir * r,
        routeY
      );

      c.lineTo(
        endX - dir * r,
        routeY
      );

      c.quadraticCurveTo(
        endX,
        routeY,
        endX,
        routeY - v * r
      );

      c.lineTo(
        endX,
        y2 + v * r
      );

      c.quadraticCurveTo(
        endX,
        y2,
        endX + dir * r,
        y2
      );

      c.lineTo(lineEndX, y2);

      c.stroke();

      if (effHead > 0) {
        this.drawCurvedArrowHead(
          x2,
          y2,
          dir > 0 ? 0 : Math.PI,
          col,
          effHead
        );
      }

      c.restore();
    }

    drawDetourArrow(x1, y1, x2, y2, amount, offset, col, lineWidth = 3, head = 16, alpha = 1) {
      const totalLen = Math.hypot(x2 - x1, y2 - y1);
      if (totalLen < 2) return;
      const c = this.ctx;
      const d = offset * amount;
      c.save();
      c.globalAlpha *= alpha;
      c.strokeStyle = col;
      c.lineWidth = lineWidth;
      const midY = y1 + d;
      const r = d / 3;
      const a = Math.atan2(y2 - midY, x2 - (x2 - d));
      const effHead = this.effectiveArrowHead(totalLen, head);
      const shorten = effHead > 0 ? Math.min(effHead * 0.8, totalLen) : 0;
      const endX = x2 - shorten * Math.cos(a);
      const endY = y2 - shorten * Math.sin(a);
      c.beginPath();
      c.moveTo(x1, y1);
      c.arcTo(x1 + d, midY, x2 - d, midY, r);
      c.arcTo(x2 - d, midY, x2, y2, r);
      c.lineTo(endX, endY);
      c.stroke();
      if (effHead > 0) {
        this.drawCurvedArrowHead(x2, y2, a, col, effHead);
      }
      c.restore();
    }

    drawConnector(con) {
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
        if (con.dashed) c.setLineDash([8, 6]);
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
        const totalLen = Math.hypot(dxTotal, dyTotal);
        if (totalLen < 3) return;

        const angle = useVerticalExit ? Math.atan2(y2 - exitY, x2 - x1) : Math.atan2(dyTotal, dxTotal);
        const effHead = this.effectiveArrowHead(totalLen, con.head || 13);
        const shorten = effHead > 0 ? Math.min(effHead * 0.8, totalLen) : 0;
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

        if (effHead > 0) {
          this.drawCurvedArrowHead(x2, y2, angle, con.color, effHead);
        }
        c.restore();
      } else if (con.route === 'bezierArrow') {
        const totalLen = Math.hypot(con.x2 - con.x1, con.y2 - con.y1);
        if (totalLen < 2) return;
        c.save();
        c.globalAlpha *= alpha;
        c.beginPath();
        c.strokeStyle = con.color;
        c.lineWidth = con.lineWidth || 4.5;
        c.lineCap = 'round';
        c.moveTo(con.x1, con.y1);
        c.bezierCurveTo(con.cp1X, con.cp1Y, con.cp2X, con.cp2Y, con.endX2, con.y2);
        c.stroke();

        const effHead = this.effectiveArrowHead(totalLen, con.head || 15);
        if (effHead > 0) {
          const angle = Math.atan2(con.y2 - con.cp2Y, con.x2 - con.cp2X);
          this.drawCurvedArrowHead(con.x2, con.y2, angle, con.color, effHead);
        }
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
          alpha,
          con.head || 14
        );
      } else if (con.route === 'polyline') {
          const pts = con.points || [];
          if (pts.length < 2) return;

          const radius = con.cornerRadius ?? 12;
          const rawHead = con.head || 13;

          const previous = pts[pts.length - 2];
          const tip = pts[pts.length - 1];

          const dx = tip.x - previous.x;
          const dy = tip.y - previous.y;
          const length = Math.hypot(dx, dy);

          if (length < 0.001) return;

          let totalLen = 0;
          for (let i = 1; i < pts.length; i++) {
            totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
          }
          const effHead = con.showHead ? this.effectiveArrowHead(totalLen, rawHead) : 0;

          const ux = dx / length;
          const uy = dy / length;

          const shorten = effHead > 0
            ? Math.min(effHead * 0.88, length)
            : 0;

          const lineEnd = {
            x: tip.x - ux * shorten,
            y: tip.y - uy * shorten
          };

          c.save();
          c.globalAlpha *= alpha;
          c.strokeStyle = con.color;
          c.lineWidth = con.lineWidth || 3;
          c.lineCap = con.lineCap || 'butt';
          c.lineJoin = con.lineJoin || 'round';

          if (con.dashed) {
            c.setLineDash([8, 6]);
          }

          c.beginPath();
          c.moveTo(pts[0].x, pts[0].y);

          for (let i = 1; i < pts.length - 1; i++) {
            const prev = pts[i - 1];
            const curr = pts[i];

            const next =
              i === pts.length - 2
                ? lineEnd
                : pts[i + 1];

            const dx1 = curr.x - prev.x;
            const dy1 = curr.y - prev.y;
            const len1 = Math.hypot(dx1, dy1);

            const dx2 = next.x - curr.x;
            const dy2 = next.y - curr.y;
            const len2 = Math.hypot(dx2, dy2);

            if (len1 < 0.001 || len2 < 0.001) {
              c.lineTo(curr.x, curr.y);
              continue;
            }

            const r = Math.min(
              radius,
              len1 / 2,
              len2 / 2
            );

            const x1 = curr.x - (dx1 / len1) * r;
            const y1 = curr.y - (dy1 / len1) * r;

            const x2 = curr.x + (dx2 / len2) * r;
            const y2 = curr.y + (dy2 / len2) * r;

            c.lineTo(x1, y1);
            c.quadraticCurveTo(
              curr.x,
              curr.y,
              x2,
              y2
            );
          }

          c.lineTo(lineEnd.x, lineEnd.y);
          c.stroke();

          if (effHead > 0) {
            const angle = Math.atan2(dy, dx);

            this.drawCurvedArrowHead(
              tip.x,
              tip.y,
              angle,
              con.color,
              effHead
            );
          }

          c.restore();
      } else if (con.route === 'quadArc') {
        const rawHead = con.head || 9;

        const dx = con.x2 - con.cpX;
        const dy = con.y2 - con.cpY;
        const length = Math.hypot(dx, dy);

        if (length < 0.001) return;

        const chordLen = Math.hypot(con.x2 - con.x1, con.y2 - con.y1);
        const effHead = con.showHead ? this.effectiveArrowHead(chordLen, rawHead) : 0;
        const angle = Math.atan2(dy, dx);

        const shorten = effHead > 0
          ? Math.min(effHead * 0.88, length)
          : 0;

        const lineEndX = con.x2 - (dx / length) * shorten;
        const lineEndY = con.y2 - (dy / length) * shorten;

        c.save();
        c.globalAlpha *= alpha;
        c.strokeStyle = con.color;
        c.lineWidth = con.lineWidth || 3;

        if (con.roundCap) c.lineCap = 'round';
        if (con.dashed) c.setLineDash([8, 6]);

        c.beginPath();
        c.moveTo(con.x1, con.y1);

        c.quadraticCurveTo(
          con.cpX,
          con.cpY,
          lineEndX,
          lineEndY
        );

        c.stroke();

        if (effHead > 0) {
          this.drawCurvedArrowHead(
            con.x2,
            con.y2,
            angle,
            con.color,
            effHead
          );
        }

        c.restore();
      } else if (con.route === 'doubleQuadArc') {
        const cx = con.cx ?? 0;
        const cy = con.cy ?? 0;
        const scale = con.scale ?? 1;
        const arrowY = cy + (con.halfH ?? 28) + (con.offsetY ?? 20);
        const span = con.span ?? 30;
        const startX = cx - span;
        const endX = cx + span;
        const cpY = arrowY + (con.bow ?? 13);
        const headLen = con.headLen ?? 12;

        c.save();
        c.globalAlpha *= alpha;
        c.translate(cx, cy);
        c.scale(scale, scale);
        c.translate(-cx, -cy);

        c.beginPath();
        c.strokeStyle = con.color;
        c.lineWidth = con.lineWidth || 2.8;
        c.lineCap = 'round';
        c.moveTo(startX, arrowY);
        c.quadraticCurveTo(cx, cpY, endX, arrowY);
        c.stroke();

        const drawHead = (tipX, tipY, ang) => {
          c.beginPath();
          c.fillStyle = con.color;
          c.moveTo(tipX, tipY);
          c.lineTo(tipX - headLen * Math.cos(ang - 0.45), tipY - headLen * Math.sin(ang - 0.45));
          c.lineTo(tipX - headLen * Math.cos(ang + 0.45), tipY - headLen * Math.sin(ang + 0.45));
          c.closePath();
          c.fill();
        };
        drawHead(endX, arrowY, Math.atan2(arrowY - cpY, endX - cx));
        drawHead(startX, arrowY, Math.atan2(arrowY - cpY, startX - cx));
        c.restore();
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

    drawPointerBox(ptr) {
      const a = ptr.alpha ?? 1;
      const c = this.ctx;
      c.save();
      c.globalAlpha *= a;

      if (ptr.labelPosition === 'left') {
        c.font = ptr.labelFont || '600 15px "Consolas", monospace';
        c.fillStyle = ptr.labelColor || this.theme.TEXT_DARK;
        c.textAlign = 'right';
        c.textBaseline = ptr.labelBaseline || 'middle';
        c.fillText(
          ptr.label,
          ptr.x + (ptr.labelOffsetX ?? -7),
          ptr.y + (ptr.labelOffsetY ?? ptr.h / 2)
        );
      } else {
        c.font = ptr.labelFont || '19px "Consolas", monospace';
        c.fillStyle = ptr.labelColor || this.theme.TEXT_DARK;
        c.textAlign = 'center';
        c.textBaseline = ptr.labelBaseline || 'middle';
        c.fillText(
          ptr.label,
          ptr.x + (ptr.labelOffsetX ?? ptr.w / 2),
          ptr.y + (ptr.labelOffsetY ?? -12)
        );
      }

      this.drawStyledRect(ptr.x, ptr.y, ptr.w, ptr.h, ptr);

      if (ptr.showDot !== false && ptr.dotColor) {
        this.drawDot({
          x: ptr.x + ptr.w / 2 + (ptr.dotOffsetX ?? 0),
          y: ptr.y + ptr.h / 2 + (ptr.dotOffsetY ?? 0),
          r: ptr.dotR || 7,
          color: ptr.dotColor,
          alpha: 1
        });
      }

      c.restore();
    }

    drawRecord(rec) {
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
        c.fillStyle = rec.fill || this.theme.NODE_VAL_BG;
        c.fill();
        c.strokeStyle = rec.stroke || rec.fill || this.theme.NODE_VAL_STROKE;
        c.lineWidth = rec.lineWidth || 2.2;
        c.stroke();

        if (rec.subText !== undefined && rec.subText !== null) {
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          if (rec.text) {
            c.fillStyle = rec.textColor || this.theme.VAL_TEXT;
            c.font = rec.font || '700 14px sans-serif';
            c.fillText(rec.text, 0, -r * 0.28);
          }
          c.beginPath();
          c.moveTo(-r * 0.58, r * 0.04);
          c.lineTo(r * 0.58, r * 0.04);
          c.strokeStyle = rec.dividerColor || this.theme.CIRCLE_DIVIDER;
          c.lineWidth = 1;
          c.stroke();
          c.fillStyle = rec.subTextColor || this.theme.TEXT_DARK;
          c.font = rec.subFont || '600 11px sans-serif';
          c.fillText(String(rec.subText), 0, r * 0.38);
        } else if (rec.text) {
          c.fillStyle = rec.textColor || this.theme.VAL_TEXT;
          c.font = rec.font || '700 18px sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(rec.text, 0, 1);
        }
      } else if (rec.shape === 'emptySlot') {
        c.strokeStyle = rec.stemColor || this.theme.PTR_BLUE;
        c.lineWidth = 2.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(0, -16);
        c.lineTo(0, 4);
        c.moveTo(-5, 4);
        c.lineTo(5, 4);
        c.stroke();

        const pillText = rec.pillText || '∅ (w=0)';
        c.font = 'bold 10.5px "Segoe UI", Arial, sans-serif';
        const pillW = c.measureText(pillText).width + 12;
        const pillH = 18;
        const pillY = 10;

        c.fillStyle = rec.pillFill || this.theme.PILL_BG;
        c.strokeStyle = rec.pillStroke || this.theme.PTR_BLUE;
        c.lineWidth = 1.4;
        c.beginPath();
        c.roundRect(-pillW / 2, pillY, pillW, pillH, 9);
        c.fill();
        c.stroke();

        c.fillStyle = rec.pillTextColor || this.theme.TEXT_DARK;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(pillText, 0, pillY + pillH / 2 + 0.5);
      } else {
        const w = rec.w ?? 0;
        const h = rec.h ?? 0;
        if (rec.ringColor) {
          const pad = rec.ringPadding ?? 2;
          this.rect(-pad, -pad, w + pad * 2, h + pad * 2, 'transparent', 1, rec.ringColor, 2.5, rec.ringRadius ?? 8);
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
            rec.leftLabel.font || '25px "Consolas", monospace',
            'right',
            rec.leftLabel.color || this.theme.TEXT_DARK,
            1
          );
        }

        for (const cell of rec.cells || []) {
          const cx = cell.offsetX;
          const cy = cell.offsetY ?? 0;
          const ch = cell.h ?? h;
          this.drawStyledRect(cx, cy, cell.w, ch, cell);

          if (cell.text !== undefined && cell.text !== null && cell.text !== '') {
            const textAlign = cell.textAlign || 'center';
            const textX =
              textAlign === 'right'
                ? cx + cell.w + (cell.textOffsetX ?? 0)
                : textAlign === 'left'
                  ? cx + (cell.textOffsetX ?? 0)
                  : cx + cell.w / 2 + (cell.textOffsetX ?? 0);
            this.text(
              cell.text,
              textX,
              cy + ch / 2 + 1 + (cell.textOffsetY ?? 0),
              cell.font || '700 18px sans-serif',
              textAlign,
              cell.textColor || this.theme.TEXT_DARK,
              1,
              cell.maxWidth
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
            const tl = typeof cell.topLabel === 'object' ? cell.topLabel : { text: cell.topLabel };
            this.text(
              tl.text,
              cx + cell.w / 2 + (tl.offsetX ?? 0),
              cy - (tl.offsetY ?? 13),
              tl.font || '15px "Consolas", monospace',
              'center',
              tl.color || this.theme.TEXT_DARK,
              tl.alpha ?? 1,
              undefined,
              tl.baseline || 'middle'
            );
          }
          if (cell.bottomLabel) {
            this.text(
              cell.bottomLabel,
              cx + cell.w / 2,
              cy + ch + 14,
              '600 12px "Consolas", monospace',
              'center',
              this.theme.LEVEL_TEXT,
              1
            );
          }
          if (cell.leftLabel) {
            this.text(
              cell.leftLabel.text,
              cx + cell.leftLabel.offsetX,
              cy + cell.leftLabel.offsetY,
              cell.leftLabel.font,
              cell.leftLabel.align,
              cell.leftLabel.color,
              1
            );
          }
        }

        if (rec.headerLabel) {
          c.save();
          c.font = rec.headerLabel.font || '24px "Consolas", monospace';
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

      if (rec.topTag) {
        const tt = rec.topTag;
        c.font = tt.font || 'bold 10.5px "Segoe UI", Arial, sans-serif';
        const tagW = c.measureText(tt.text).width + 12;
        const tagH = 17;
        const tagX = -tagW / 2;
        const tagY = -(tt.topOffset ?? 28) - 24;
        this.rect(tagX, tagY, tagW, tagH, tt.bg, 1, null, 0, 4);
        c.fillStyle = tt.textColor;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(tt.text, 0, tagY + tagH / 2 + 0.5);
      }

      c.restore();
    }

    drawOverlay(ov) {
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
        const w = ov.w ?? Math.max(ov.minW || 0, c.measureText(ov.text).width + (ov.padX ?? 14));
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
        c.setLineDash([8, 6]);
        c.beginPath();
        c.moveTo(ov.x1, ov.y1);
        c.lineTo(ov.x2, ov.y2);
        c.stroke();
        c.restore();
      } else if (ov.kind === 'callout') {
        c.save();
        if (ov.alpha !== undefined) c.globalAlpha *= ov.alpha;
        c.font = ov.font || '700 14px "Segoe UI", Arial, sans-serif';
        const w = ov.w ?? Math.max(76, Math.ceil(c.measureText(ov.text).width + 22));
        const h = ov.h ?? 30;
        const x = ov.cx - w / 2;
        const topY = ov.topY;

        c.fillStyle = ov.fill;
        c.strokeStyle = ov.stroke;
        c.lineWidth = ov.lineWidth || 2;
        c.beginPath();
        c.roundRect(x, topY, w, h, ov.radius ?? 8);
        c.fill();
        c.stroke();

        c.beginPath();
        c.moveTo(ov.cx, topY - 7);
        c.lineTo(ov.cx - 6, topY + 1);
        c.lineTo(ov.cx + 6, topY + 1);
        c.closePath();
        c.fill();

        c.beginPath();
        c.moveTo(ov.cx - 6, topY);
        c.lineTo(ov.cx, topY - 7);
        c.lineTo(ov.cx + 6, topY);
        c.stroke();

        c.fillStyle = ov.textColor;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ov.text, ov.cx, topY + h / 2 + 0.5);
        c.restore();
      } else if (ov.kind === 'textLabel') {
        c.save();
        if (ov.alpha !== undefined) c.globalAlpha *= ov.alpha;
        c.font = ov.font || '18px "Consolas", monospace';
        c.fillStyle = ov.color || this.theme.TEXT_DARK;
        c.textAlign = ov.align || 'center';
        c.textBaseline = ov.baseline || 'alphabetic';
        if (ov.maxWidth != null) c.fillText(String(ov.text), ov.x, ov.y, ov.maxWidth);
        else c.fillText(String(ov.text), ov.x, ov.y);
        c.restore();
      } else if (ov.kind === 'lFlash') {
        const p = ov.pad ?? 8;
        const r = ov.radius ?? 8;
        const w = ov.cellW ?? 60;
        const nw = ov.nodeW ?? 120;
        const ey = ov.y + (ov.elemOffsetY ?? -85);
        c.save();
        c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(performance.now() / 110));
        c.strokeStyle = this.theme.RED;
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(ov.x - p + r, ey - p);
        c.lineTo(ov.x + w + p - r, ey - p);
        c.arcTo(ov.x + w + p, ey - p, ov.x + w + p, ey - p + r, r);
        c.lineTo(ov.x + w + p, ov.y - p - r);
        c.arcTo(ov.x + w + p, ov.y - p, ov.x + w + p + r, ov.y - p, r);
        c.lineTo(ov.x + nw + p - r, ov.y - p);
        c.arcTo(ov.x + nw + p, ov.y - p, ov.x + nw + p, ov.y - p + r, r);
        c.lineTo(ov.x + nw + p, ov.y + w + p - r);
        c.arcTo(ov.x + nw + p, ov.y + w + p, ov.x + nw + p - r, ov.y + w + p, r);
        c.lineTo(ov.x - p + r, ov.y + w + p);
        c.arcTo(ov.x - p, ov.y + w + p, ov.x - p, ov.y + w + p - r, r);
        c.lineTo(ov.x - p, ey - p + r);
        c.arcTo(ov.x - p, ey - p, ov.x - p + r, ey - p, r);
        c.closePath();
        c.stroke();
        c.restore();
      } else if (ov.kind === 'ring') {
        c.save();
        if (ov.alpha !== undefined) c.globalAlpha *= ov.alpha;
        c.beginPath();
        c.arc(ov.x, ov.y, ov.r ?? 12, 0, Math.PI * 2);
        c.strokeStyle = ov.color || this.theme.RED;
        c.lineWidth = ov.lineWidth || 3;
        c.stroke();
        c.restore();
      } else if (ov.kind === 'fillRect') {
        this.rect(
          ov.x,
          ov.y,
          ov.w,
          ov.h,
          ov.fill,
          ov.alpha ?? 1,
          ov.stroke || null,
          ov.lineWidth || 0,
          ov.radius ?? 6
        );
      } else if (ov.kind === 'strokeRect') {
        c.save();
        if (ov.alpha !== undefined) c.globalAlpha *= ov.alpha;
        c.strokeStyle = ov.stroke || this.theme.RED;
        c.lineWidth = ov.lineWidth || 3;
        c.beginPath();
        c.roundRect(ov.x, ov.y, ov.w, ov.h, ov.radius ?? 8);
        c.stroke();
        c.restore();
      }
    }

    drawScreenOverlay(sov) {
      if (sov.kind !== 'sequenceRibbon' || !sov.sequence || !sov.sequence.length) return;
      const ctx = this.ctx;
      const maxRight = this.viewWidth - 135;
      const startX = 14;
      const y = this.viewHeight - 46;
      const h = 32;
      if (maxRight - startX < 140) return;

      ctx.save();
      ctx.font = '700 12px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

      const label = sov.label || 'In-Order:';
      const labelW = ctx.measureText(label).width;
      const chipGap = 5;
      const chips = sov.sequence.map((val, idx) => {
        const txt = String(val);
        const w = Math.max(24, ctx.measureText(txt).width + 12);
        return { txt, w, isLast: idx === sov.sequence.length - 1 };
      });

      const availForChips = maxRight - startX - 24 - labelW;
      let usedW = 0;
      const visible = [];
      for (let i = chips.length - 1; i >= 0; i--) {
        const needed = chips[i].w + (visible.length > 0 ? chipGap : 0);
        if (usedW + needed > availForChips && visible.length > 0) break;
        visible.unshift(chips[i]);
        usedW += needed;
      }
      const truncated = visible.length < chips.length;
      const ellipsisW = truncated ? 18 : 0;
      const totalW = 12 + labelW + 8 + ellipsisW + usedW + 10;

      ctx.fillStyle = this.theme.PILL_BG;
      ctx.strokeStyle = this.theme.PILL_BORDER;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(startX, y, totalW, h, 6);
      ctx.fill();
      ctx.stroke();

      let curX = startX + 10;
      ctx.fillStyle = this.theme.PILL_TEXT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, curX, y + h / 2);
      curX += labelW + 8;

      if (truncated) {
        ctx.fillStyle = this.theme.LEVEL_TEXT;
        ctx.fillText('…', curX, y + h / 2);
        curX += ellipsisW;
      }

      visible.forEach(chip => {
        ctx.fillStyle = chip.isLast ? this.theme.PROCESSED : this.theme.NODE_VAL_BG;
        ctx.strokeStyle = chip.isLast ? this.theme.PROCESSED : ctx.fillStyle;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(curX, y + 5, chip.w, h - 10, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = chip.isLast ? this.theme.TEXT_ON_SOLID : this.theme.VAL_TEXT;
        ctx.textAlign = 'center';
        ctx.fillText(chip.txt, curX + chip.w / 2, y + h / 2 + 0.5);
        curX += chip.w + chipGap;
      });

      ctx.restore();
    }

    drawTooltip(rec) {
      const tooltip = rec.tooltip;
      if (!tooltip) return;

      const ctx = this.ctx;
      const invScale = 1 / this.camera.scale;
      const tx = rec.shape === 'circle' || rec.shape === 'emptySlot' ? rec.x : rec.x + (rec.w ?? 0) / 2;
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
      ctx.moveTo(-w / 2 + 5, -h);
      ctx.lineTo(w / 2 - 5, -h);
      ctx.quadraticCurveTo(w / 2, -h, w / 2, -h + 5);
      ctx.lineTo(w / 2, -5);
      ctx.quadraticCurveTo(w / 2, 0, w / 2 - 5, 0);

      ctx.lineTo(5, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-5, 0);

      ctx.lineTo(-w / 2 + 5, 0);
      ctx.quadraticCurveTo(-w / 2, 0, -w / 2, -5);
      ctx.lineTo(-w / 2, -h + 5);
      ctx.quadraticCurveTo(-w / 2, -h, -w / 2 + 5, -h);

      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = tooltip.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tooltip.text, 0, -h / 2);

      ctx.restore();
    }
  }

  core.SceneEngine = SceneEngine;
})(globalThis);
