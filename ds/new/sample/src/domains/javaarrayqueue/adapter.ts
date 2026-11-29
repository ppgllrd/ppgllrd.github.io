import type { CompiledScene, SceneCompiler } from '../../core/types';
import { compileArrayReferenceScene, mixArrayObjects } from '../javaarraystack/adapter';
import type { ArrayStackResolved } from '../javaarraystack/layout';
import { BASE, type ArrayQueueSnapshot, type ArrayQueueState } from './model';
import type { ArrayQueueResolved, ArrayQueueViewOptions } from './layout';

export const ArrayQueueSceneCompiler: SceneCompiler<ArrayQueueState, ArrayQueueSnapshot, ArrayQueueViewOptions, ArrayQueueResolved> = {
  handlesInterpolation: true,
  compile(ctx): CompiledScene {
    const { snapA, snapB, t, theme } = ctx;
    if (!snapA) return { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    const a = snapA.resolved, b = snapB?.resolved;
    const s = b ? { ...b, cells: mixArrayObjects(a.cells, b.cells, t), ghosts: mixArrayObjects(a.ghosts, b.ghosts, t), ptrs: mixArrayObjects(a.ptrs, b.ptrs, t) } : a;
    const cells = s.cells.map(c => ({ ...c, active: c.active ?? (s.size > 0 &&
      (s.first <= s.last ? c.i >= s.first && c.i <= s.last : c.i >= s.first || c.i <= s.last)) }));
    const resolved: ArrayStackResolved = { ...s, cells, values: [] };
    const stackSnap = { ...snapA, state: { values: [], capacity: s.capacity }, meta: resolved, resolved };
    const scene = compileArrayReferenceScene({ ...ctx, snapA: stackSnap, snapB: null }, BASE,
      { first: s.first, last: s.last, flashFirst: s.flashFirst, flashLast: s.flashLast });
    if (s.size > 1 && s.first > s.last) {
      let candidates = s.cells;
      if (s.arrayPointerId === 'old0') candidates = candidates.filter(c => c.id.startsWith('old'));
      else if (candidates.some(c => c.id.startsWith('new'))) candidates = candidates.filter(c => !c.id.startsWith('old'));
      const left = candidates.find(c => c.i === 0), right = candidates.find(c => c.i === s.capacity - 1) ?? candidates.at(-1);
      if (left && right) {
        const cy = right.y + 80, bottom = right.y + 138, turnR = right.x + 64, turnL = left.x - 30, endY = left.y + 80;
        const points = [[right.x + 42, cy], [turnR, cy], [turnR, bottom], [turnL, bottom], [turnL, endY], [left.x - 15, endY]];
        for (let i = 0; i < points.length - 1; i++) scene.connectors.push({
          id: `wrap:${i}`, route: 'line', x1: points[i][0], y1: points[i][1], x2: points[i + 1][0], y2: points[i + 1][1],
          color: theme.QUEUE_WRAP, lineWidth: 3, roundCap: true
        });
        scene.connectors.push({ id: 'wrap-head', route: 'straight', x1: left.x - 15, y1: endY, x2: left.x, y2: endY,
          color: theme.QUEUE_WRAP, lineWidth: 2.5, head: 12 });
      }
    }
    return scene;
  }
};
