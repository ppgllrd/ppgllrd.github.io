import type { LayoutEngine, SceneBounds } from '../../core/types';
import { SchedulerInterpolator } from './interpolation';
import { V, type SchedulerMeta, type SchedulerState } from './model';

export type SchedulerViewOptions = Record<string, never>;
const interpolator = new SchedulerInterpolator();
export const SchedulerLayout: LayoutEngine<SchedulerState, SchedulerMeta, SchedulerViewOptions, SchedulerMeta> = {
  resolve: snapshot => snapshot.meta,
  getBounds(meta): SceneBounds {
    let minX = 20, maxX = 780, minY = 20, maxY = 500;
    const box = interpolator.resolveLastBox(meta, new Map(meta.nodes.map(n => [n.uid, n])));
    minX = Math.min(minX, box.x - 140); maxX = Math.max(maxX, box.x + V.lastBoxW + 80);
    minY = Math.min(minY, box.y - 50); maxY = Math.max(maxY, box.y + V.lastBoxH + 80);
    for (const n of meta.nodes) {
      minX = Math.min(minX, n.x - 180); maxX = Math.max(maxX, n.x + V.nodeW + 170);
      minY = Math.min(minY, n.y - 150); maxY = Math.max(maxY, n.y + V.nodeH + 135);
    }
    for (const p of meta.ptrs) {
      minX = Math.min(minX, p.x - 150); maxX = Math.max(maxX, p.x + V.ptrBoxW + 100);
      minY = Math.min(minY, p.y - 50); maxY = Math.max(maxY, p.y + V.ptrBoxH + 80);
    }
    for (const s of meta.scalars) {
      minX = Math.min(minX, s.x - 70); maxX = Math.max(maxX, s.x + 120);
      maxY = Math.max(maxY, s.y + 110);
    }
    if (meta.copy) {
      minY = Math.min(minY, (meta.copy.taskY ?? meta.copy.y) - 60);
      maxX = Math.max(maxX, (meta.copy.taskX ?? meta.copy.x) + V.taskW + 140);
      maxY = Math.max(maxY, (meta.copy.taskY ?? meta.copy.y) + V.nodeH + 80);
    }
    if (meta.message) maxY = Math.max(maxY, V.originY + V.nodeH + 150);
    return { minX, maxX, minY, maxY };
  }
};
