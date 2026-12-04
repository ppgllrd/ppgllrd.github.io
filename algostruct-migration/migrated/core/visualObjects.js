function interpolatePart(from, to, progress, discreteAt) {
  const result = {};
  const keys = new Set([...Object.keys(from), ...Object.keys(to)]);
  for (const key of keys) {
    const a = from[key];
    const b = to[key];
    if (typeof a === 'number' && typeof b === 'number') {
      result[key] = a + (b - a) * progress;
    } else if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
      result[key] = a.map((part, i) => interpolatePart(part, b[i], progress, discreteAt));
    } else {
      result[key] = progress < discreteAt ? a : b;
    }
  }
  return result;
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawPart(ctx, part) {
  if (part.type === 'rect') {
    roundedRect(ctx, part.x, part.y, part.w, part.h, part.radius ?? 0);
    ctx.fillStyle = part.fill ?? 'transparent';
    ctx.fill();
    if (part.stroke) {
      ctx.strokeStyle = part.stroke;
      ctx.lineWidth = part.lineWidth ?? 1;
      ctx.stroke();
    }
    if (part.dotColor) {
      ctx.beginPath();
      ctx.arc(part.x + part.w / 2, part.y + part.h / 2, part.dotR ?? 7.5, 0, Math.PI * 2);
      ctx.fillStyle = part.dotColor;
      ctx.fill();
    }
    if (part.text !== undefined) {
      ctx.fillStyle = part.textColor ?? '#111';
      ctx.font = part.font ?? '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(part.text), part.x + part.w / 2, part.y + part.h / 2);
    }
  } else if (part.type === 'text') {
    ctx.font = part.font ?? '16px sans-serif';
    ctx.fillStyle = part.color ?? '#111';
    ctx.textAlign = part.align ?? 'center';
    ctx.textBaseline = part.baseline ?? 'alphabetic';
    ctx.fillText(String(part.text), part.x, part.y);
  } else if (part.type === 'line') {
    const dx = part.x2 - part.x1;
    const dy = part.y2 - part.y1;
    const angle = Math.atan2(dy, dx);
    const head = part.head ?? 16;
    ctx.beginPath();
    if (part.dashed) ctx.setLineDash([6, 5]);
    ctx.moveTo(part.x1, part.y1);
    ctx.lineTo(part.x2, part.y2);
    ctx.strokeStyle = part.color;
    ctx.lineWidth = part.lineWidth ?? 3;
    ctx.stroke();
    ctx.setLineDash([]);
    if (head > 0) {
      ctx.beginPath();
      ctx.moveTo(part.x2, part.y2);
      ctx.lineTo(part.x2 - head * Math.cos(angle - Math.PI / 6),
        part.y2 - head * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(part.x2 - head * Math.cos(angle + Math.PI / 6),
        part.y2 - head * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fillStyle = part.color;
      ctx.fill();
    }
  } else if (part.type === 'circle') {
    ctx.beginPath();
    ctx.arc(part.x, part.y, part.r, 0, Math.PI * 2);
    if (part.fill) {
      ctx.fillStyle = part.fill;
      ctx.fill();
    }
    if (part.stroke) {
      ctx.strokeStyle = part.stroke;
      ctx.lineWidth = part.lineWidth ?? 3;
      ctx.stroke();
    }
  } else if (part.type === 'cross') {
    const s = part.size ?? 13;
    ctx.beginPath();
    ctx.moveTo(part.x - s / 2, part.y - s / 2);
    ctx.lineTo(part.x + s / 2, part.y + s / 2);
    ctx.moveTo(part.x + s / 2, part.y - s / 2);
    ctx.lineTo(part.x - s / 2, part.y + s / 2);
    ctx.strokeStyle = part.color;
    ctx.lineWidth = part.lineWidth ?? 6;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

function partBounds(part) {
  if (part.type === 'rect') return { minX: part.x, minY: part.y, maxX: part.x + part.w, maxY: part.y + part.h };
  if (part.type === 'text') {
    const size = Number(String(part.font).match(/([\d.]+)px/)?.[1] ?? 16);
    const width = String(part.text).length * size * 0.62;
    const left = part.align === 'left' ? part.x : part.align === 'right' ? part.x - width : part.x - width / 2;
    return { minX: left, minY: part.y - size, maxX: left + width, maxY: part.y + size * 0.25 };
  }
  if (part.type === 'line') {
    const pad = (part.lineWidth ?? 3) + (part.head ?? 0);
    return {
      minX: Math.min(part.x1, part.x2) - pad, minY: Math.min(part.y1, part.y2) - pad,
      maxX: Math.max(part.x1, part.x2) + pad, maxY: Math.max(part.y1, part.y2) + pad
    };
  }
  const r = part.type === 'circle' ? part.r : (part.size ?? 13) / 2;
  return { minX: part.x - r, minY: part.y - r, maxX: part.x + r, maxY: part.y + r };
}

function contains(part, point) {
  if (part.type === 'rect') {
    return point.x >= part.x && point.x <= part.x + part.w &&
      point.y >= part.y && point.y <= part.y + part.h;
  }
  if (part.type === 'circle') return Math.hypot(point.x - part.x, point.y - part.y) <= part.r;
  return false;
}

export class VisualObject {
  constructor({ id, zIndex = 0, parts = [], hitParts = [], payload = null, tooltip = null }) {
    this.id = id;
    this.zIndex = zIndex;
    this.parts = parts;
    this.hitParts = hitParts;
    this.payload = payload;
    this.tooltip = tooltip;
  }

  draw(ctx) {
    for (const part of this.parts) drawPart(ctx, part);
  }

  bounds() {
    let result = null;
    for (const part of [...this.parts, ...this.hitParts]) {
      const bounds = partBounds(part);
      result = result
        ? {
            minX: Math.min(result.minX, bounds.minX), minY: Math.min(result.minY, bounds.minY),
            maxX: Math.max(result.maxX, bounds.maxX), maxY: Math.max(result.maxY, bounds.maxY)
          }
        : bounds;
    }
    return result;
  }

  hitTest(point) {
    return this.hitParts.some(part => contains(part, point));
  }

  anchors() {
    const b = this.bounds();
    return b ? {
      center: { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 },
      top: { x: (b.minX + b.maxX) / 2, y: b.minY },
      bottom: { x: (b.minX + b.maxX) / 2, y: b.maxY },
      left: { x: b.minX, y: (b.minY + b.maxY) / 2 },
      right: { x: b.maxX, y: (b.minY + b.maxY) / 2 }
    } : {};
  }

  interpolateTo(other, progress, options = {}) {
    if (!(other instanceof VisualObject) || this.parts.length !== other.parts.length) {
      return progress < (options.discreteAt ?? 0.5) ? this : other;
    }
    const discreteAt = options.discreteAt ?? 0.5;
    return new VisualObject({
      id: other.id,
      zIndex: progress < discreteAt ? this.zIndex : other.zIndex,
      parts: this.parts.map((part, i) =>
        part.type === other.parts[i].type
          ? interpolatePart(part, other.parts[i], progress, discreteAt)
          : (progress < discreteAt ? part : other.parts[i])),
      hitParts: progress < discreteAt ? this.hitParts : other.hitParts,
      payload: progress < discreteAt ? this.payload : other.payload,
      tooltip: progress < discreteAt ? this.tooltip : other.tooltip
    });
  }
}

export function rect(x, y, w, h, style = {}) { return { type: 'rect', x, y, w, h, ...style }; }
export function text(x, y, value, style = {}) { return { type: 'text', x, y, text: value, ...style }; }
export function line(x1, y1, x2, y2, style = {}) { return { type: 'line', x1, y1, x2, y2, ...style }; }
export function circle(x, y, r, style = {}) { return { type: 'circle', x, y, r, ...style }; }
export function cross(x, y, style = {}) { return { type: 'cross', x, y, ...style }; }
