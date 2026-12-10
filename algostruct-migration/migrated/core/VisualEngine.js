import { Scene } from './Scene.js';

export class VisualEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D context is unavailable');
    this.legendHeight = options.legendHeight ?? 46;
    this.legendBounds = options.legendBounds ?? null;
    this.theme = options.theme;
    this.scene = new Scene();
    this.camera = { x: 0, y: 0, scale: 1 };
    this.hasFit = false;
    this.cameraTouched = false;
    this.hovered = null;
    this.pointer = null;
    this.drag = null;
    this.onClick = options.onClick ?? (() => {});
    this.onChange = options.onChange ?? (() => {});
    this.tooltipElement = options.tooltipElement ?? null;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.onWheel = event => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      this.zoomAt(this.camera.scale * Math.exp(-event.deltaY * 0.0012),
        event.clientX - rect.left, event.clientY - rect.top);
    };
    this.onPointerDown = event => {
      if (event.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      this.drag = {
        x: event.clientX, y: event.clientY, cameraX: this.camera.x, cameraY: this.camera.y,
        moved: false, object: this.pick(event.clientX - rect.left, event.clientY - rect.top)
      };
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture(event.pointerId);
    };
    this.onPointerMove = event => {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left, y = event.clientY - rect.top;
      this.pointer = { x, y };
      if (this.drag) {
        const dx = event.clientX - this.drag.x, dy = event.clientY - this.drag.y;
        this.drag.moved ||= Math.hypot(dx, dy) > 4;
        if (this.drag.moved) {
          this.camera.x = this.drag.cameraX + dx;
          this.camera.y = this.drag.cameraY + dy;
          this.cameraTouched = true;
          this.render();
          return;
        }
      }
      this.updateHover(this.pick(x, y));
      this.updateTooltip();
      this.render();
    };
    this.onPointerUp = event => {
      if (this.drag && !this.drag.moved && this.drag.object) this.onClick(this.drag.object);
      this.drag = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    this.onPointerLeave = () => { if (!this.drag) this.pointer = null; this.updateHover(null); this.render(); };
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.resize();
  }

  resize() {
    const initialized = Boolean(this.width && this.height);
    const rect = this.canvas.parentElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    if (initialized && this.hasFit && !this.cameraTouched) this.fit();
    else this.render();
  }

  setScene(scene) {
    this.scene = scene;
    this.render();
  }

  interpolate(from, to, progress, options = {}) {
    return Scene.interpolate(from, to, progress, options);
  }

  fit() {
    const bounds = this.scene.bounds();
    if (!bounds || !this.width || !this.height) return;
    const padX = 52, padTop = 94, padBottom = 54;
    const availableHeight = Math.max(100, this.height - this.legendHeight);
    const sceneWidth = Math.max(1, bounds.maxX - bounds.minX);
    const sceneHeight = Math.max(1, bounds.maxY - bounds.minY);
    this.camera.scale = Math.min(1.18, Math.max(0.2,
      Math.min((this.width - padX * 2) / sceneWidth,
        (availableHeight - padTop - padBottom) / sceneHeight)));
    this.camera.x = (this.width - (bounds.minX + bounds.maxX) * this.camera.scale) / 2;
    this.camera.y = padTop - bounds.minY * this.camera.scale;
    if (this.legendBounds) {
      const legend = this.legendBounds;
      const left = bounds.minX * this.camera.scale + this.camera.x;
      const right = bounds.maxX * this.camera.scale + this.camera.x;
      const top = bounds.minY * this.camera.scale + this.camera.y;
      const bottom = bounds.maxY * this.camera.scale + this.camera.y;
      if (left < legend.maxX && right > legend.minX && top < legend.maxY && bottom > legend.minY) {
        const targetLeft = legend.maxX + 16;
        this.camera.scale = Math.min(this.camera.scale,
          (this.width - padX - targetLeft) / sceneWidth);
        this.camera.x = targetLeft - bounds.minX * this.camera.scale;
      }
    }
    this.hasFit = true;
    this.cameraTouched = false;
    this.render();
  }

  zoomAt(scale, screenX, screenY) {
    const next = Math.max(0.08, Math.min(4.5, scale));
    const worldX = (screenX - this.camera.x) / this.camera.scale;
    const worldY = (screenY - this.camera.y) / this.camera.scale;
    this.camera.scale = next;
    this.camera.x = screenX - worldX * next;
    this.camera.y = screenY - worldY * next;
    this.cameraTouched = true;
    this.render();
  }

  panBy(x, y) { this.camera.x += x; this.camera.y += y; this.cameraTouched = true; this.render(); }
  zoomBy(factor) { this.zoomAt(this.camera.scale * factor, this.width / 2, this.height / 2); }

  screenToWorld(x, y) {
    return { x: (x - this.camera.x) / this.camera.scale, y: (y - this.camera.y) / this.camera.scale };
  }

  pick(x, y) { return this.scene.hitTest(this.screenToWorld(x, y)); }

  updateHover(object) {
    if (this.hovered?.id === object?.id) return;
    this.hovered = object;
    this.canvas.style.cursor = object ? 'pointer' : 'grab';
    this.onChange({ hovered: object });
    this.updateTooltip();
  }

  updateTooltip() {
    const element = this.tooltipElement;
    const tooltip = this.hovered?.tooltip;
    if (!element) return;
    if (!tooltip || !this.pointer) {
      element.hidden = true;
      return;
    }
    element.hidden = false;
    element.textContent = tooltip.text;
    element.style.borderColor = tooltip.color ?? this.theme.PTR_BLUE;
    const x = Math.max(8, Math.min(this.width - 238, this.pointer.x + 14));
    const y = Math.max(8, this.pointer.y - 36);
    element.style.transform = `translate(${x}px, ${y}px)`;
  }

  drawGrid(ctx) {
    const bounds = this.scene.bounds();
    if (!bounds) return;
    const startX = Math.floor(bounds.minX / 24) * 24;
    const startY = Math.floor(bounds.minY / 24) * 24;
    ctx.fillStyle = this.theme.BG_DOT;
    for (let x = startX; x <= bounds.maxX; x += 24) {
      for (let y = startY; y <= bounds.maxY; y += 24) {
        ctx.beginPath();
        ctx.arc(x, y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  render() {
    if (!this.ctx || !this.width) return;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.save();
    ctx.translate(this.camera.x, this.camera.y);
    ctx.scale(this.camera.scale, this.camera.scale);
    this.drawGrid(ctx);
    this.scene.draw(ctx);
    if (this.hovered) {
      const bounds = this.hovered.bounds();
      if (bounds) {
        ctx.strokeStyle = this.theme.RING_FOCUS ?? this.theme.PTR_BLUE;
        ctx.lineWidth = 2 / this.camera.scale;
        ctx.setLineDash([5 / this.camera.scale, 3 / this.camera.scale]);
        ctx.beginPath();
        ctx.roundRect(bounds.minX - 3, bounds.minY - 3,
          bounds.maxX - bounds.minX + 6, bounds.maxY - bounds.minY + 6, 8);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  destroy() {
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
  }
}
