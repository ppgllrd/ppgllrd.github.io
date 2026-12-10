/**
 * A scene owns the ordering and opacity of visual objects, not their geometry
 * or rendering. Objects must provide id, zIndex, draw, bounds, hitTest and
 * interpolateTo; connector anchors remain the objects' responsibility.
 */
export class Scene {
  constructor(objects = []) {
    this.entries = new Map();
    for (const object of objects) this.add(object);
  }

  add(object, opacity = 1) {
    if (object == null || object.id == null) {
      throw new TypeError('A visual object must have an id');
    }
    if (this.entries.has(object.id)) {
      throw new Error(`Duplicate visual object id: ${object.id}`);
    }
    if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
      throw new RangeError('Opacity must be between 0 and 1');
    }
    for (const method of ['draw', 'bounds', 'hitTest', 'interpolateTo']) {
      if (typeof object[method] !== 'function') {
        throw new TypeError(`Visual object ${object.id} must implement ${method}`);
      }
    }
    if (!Number.isFinite(object.zIndex)) {
      throw new TypeError(`Visual object ${object.id} must have a finite zIndex`);
    }
    this.entries.set(object.id, { object, opacity });
    return this;
  }

  get(id) {
    return this.entries.get(id)?.object;
  }

  orderedEntries() {
    return [...this.entries.values()].sort((a, b) => a.object.zIndex - b.object.zIndex);
  }

  bounds() {
    let result = null;
    for (const { object } of this.entries.values()) {
      const bounds = object.bounds();
      if (bounds == null) continue;
      const { minX, minY, maxX, maxY } = bounds;
      if (![minX, minY, maxX, maxY].every(Number.isFinite) || minX > maxX || minY > maxY) {
        throw new RangeError(`Invalid bounds for visual object ${object.id}`);
      }
      result = result
        ? {
            minX: Math.min(result.minX, minX),
            minY: Math.min(result.minY, minY),
            maxX: Math.max(result.maxX, maxX),
            maxY: Math.max(result.maxY, maxY)
          }
        : { minX, minY, maxX, maxY };
    }
    return result;
  }

  draw(ctx) {
    for (const { object, opacity } of this.orderedEntries()) {
      if (opacity === 0) continue;
      ctx.save();
      try {
        ctx.globalAlpha *= opacity;
        object.draw(ctx);
      } finally {
        ctx.restore();
      }
    }
  }

  hitTest(point) {
    const entries = this.orderedEntries();
    for (let i = entries.length - 1; i >= 0; i--) {
      const { object, opacity } = entries[i];
      if (opacity > 0 && object.hitTest(point)) return object;
    }
    return null;
  }

  static interpolate(from, to, progress, options = {}) {
    if (!(from instanceof Scene) || !(to instanceof Scene)) {
      throw new TypeError('Both interpolation endpoints must be scenes');
    }
    if (!Number.isFinite(progress) || progress < 0 || progress > 1) {
      throw new RangeError(`Progress must be between 0 and 1 (received ${progress})`);
    }
    if (options.transition) {
      const scene = options.transition(from, to, progress, options);
      if (!(scene instanceof Scene)) throw new TypeError('Transition must return a Scene');
      return scene;
    }

    const result = new Scene();
    const ids = new Set([...from.entries.keys(), ...to.entries.keys()]);
    for (const id of ids) {
      const a = from.entries.get(id);
      const b = to.entries.get(id);
      if (a && b) {
        const object = a.object.interpolateTo(b.object, progress, options);
        if (object?.id !== id) throw new Error(`Interpolation changed visual object id: ${id}`);
        result.add(object, a.opacity + (b.opacity - a.opacity) * progress);
      } else if (b) {
        result.add(b.object, b.opacity * progress);
      } else {
        result.add(a.object, a.opacity * (1 - progress));
      }
    }
    return result;
  }
}
