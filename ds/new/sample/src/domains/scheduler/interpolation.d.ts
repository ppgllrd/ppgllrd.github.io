import type { SchedulerMeta, SchedulerVisualNode } from './source';
export class SchedulerInterpolator {
  resolveLastBox(meta: SchedulerMeta, map: Map<number, SchedulerVisualNode>): { x: number; y: number };
  interpolate(a: SchedulerMeta, b: SchedulerMeta, t: number): SchedulerMeta;
}
