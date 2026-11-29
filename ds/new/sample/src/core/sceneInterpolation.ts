import type {
  CompiledScene,
  SceneBounds,
  SceneConnector,
  SceneOverlay,
  ScenePointer,
  SceneRecord
} from './types';

export function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function mergeBounds(a?: SceneBounds, b?: SceneBounds): SceneBounds {
  if (!a || a.hasNodes === false) return b || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
  if (!b || b.hasNodes === false) return a;
  return {
    minX: Math.min(a.minX, b.minX),
    maxX: Math.max(a.maxX, b.maxX),
    minY: Math.min(a.minY, b.minY),
    maxY: Math.max(a.maxY, b.maxY),
    hasNodes: true
  };
}

function indexById<T extends { id: string }>(arr: T[] | undefined): Map<string, T> {
  return new Map((arr || []).map(item => [item.id, item]));
}

function interpolateConnectorList(
  listA: SceneConnector[] | undefined,
  listB: SceneConnector[] | undefined,
  t: number
): SceneConnector[] {
  const mapA = indexById(listA);
  const mapB = indexById(listB);
  const result: SceneConnector[] = [];

  for (const id of new Set([...mapA.keys(), ...mapB.keys()])) {
    const x = mapA.get(id);
    const y = mapB.get(id);

    if (x && y) {
      result.push({
        ...y,
        x1: lerp(x.x1, y.x1, t),
        y1: lerp(x.y1, y.y1, t),
        x2: lerp(x.x2, y.x2, t),
        y2: lerp(x.y2, y.y2, t),
        alpha: 1
      } as SceneConnector);
    } else if (y) {
      if (y.route === 'straight' || y.route === 'playing' || y.route === 'line' || y.route === 'nullTick') {
        result.push({
          ...y,
          x2: lerp(y.x1, y.x2, t),
          y2: lerp(y.y1, y.y2, t),
          alpha: Math.min(1, t * 1.4)
        });
      } else {
        result.push({ ...y, alpha: Math.min(1, t * 1.4) });
      }
    } else if (x && t < 0.96) {
      if (x.route === 'straight' || x.route === 'playing' || x.route === 'line' || x.route === 'nullTick') {
        result.push({
          ...x,
          x2: lerp(x.x2, x.x1, t),
          y2: lerp(x.y2, x.y1, t),
          alpha: Math.max(0, 1 - t)
        });
      } else {
        result.push({ ...x, alpha: Math.max(0, 1 - t * 1.2) });
      }
    }
  }

  return result;
}

/**
 * Generic scene-level morphing used when a plugin's SceneCompiler compiles single snapshots.
 * Interpolates records, pointers, connectors, and overlays smoothly by stable `id`.
 */
export function interpolateScenes(a: CompiledScene, b: CompiledScene, t: number): CompiledScene {
  const recA = indexById(a.records);
  const recB = indexById(b.records);
  const records: SceneRecord[] = [];

  for (const id of new Set([...recA.keys(), ...recB.keys()])) {
    const x = recA.get(id);
    const y = recB.get(id);
    if (x && y) {
      records.push({
        ...y,
        x: lerp(x.x, y.x, t),
        y: lerp(x.y, y.y, t),
        scale: lerp(x.scale ?? 1, y.scale ?? 1, t),
        alpha: 1
      });
    } else if (y) {
      records.push({ ...y, alpha: Math.min(1, t * 1.6) });
    } else if (x && t < 0.85) {
      records.push({ ...x, alpha: Math.max(0, 1 - t * 1.15) });
    }
  }

  const ptrA = indexById(a.pointers);
  const ptrB = indexById(b.pointers);
  const pointers: ScenePointer[] = [];

  for (const id of new Set([...ptrA.keys(), ...ptrB.keys()])) {
    const x = ptrA.get(id);
    const y = ptrB.get(id);
    if (x && y) {
      pointers.push({ ...y, x: lerp(x.x, y.x, t), y: lerp(x.y, y.y, t), alpha: 1 });
    } else if (y) {
      pointers.push({ ...y, alpha: Math.min(1, t * 1.6) });
    } else if (x && t < 0.85) {
      pointers.push({ ...x, alpha: Math.max(0, 1 - t * 1.4) });
    }
  }

  const backConnectors = interpolateConnectorList(a.backConnectors, b.backConnectors, t);
  const connectors = interpolateConnectorList(a.connectors, b.connectors, t);

  const overlays: SceneOverlay[] = (b.overlays || []).map(o =>
    o.kind === 'floatingText' ? { ...o, progress: t } : o
  );

  return {
    guides: b.guides || a.guides,
    backConnectors,
    records,
    pointers,
    connectors,
    dots: b.dots,
    overlays,
    bounds: b.bounds || a.bounds
  };
}
