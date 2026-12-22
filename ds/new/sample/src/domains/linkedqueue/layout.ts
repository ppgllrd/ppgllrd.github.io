import type { LayoutEngine, SceneBounds } from '../../core/types';
import { V, type LinkedQueueState, type QueueMeta } from './model';

export type QueueViewOptions = Record<string, never>;
export const QueueLayout: LayoutEngine<LinkedQueueState, QueueMeta, QueueViewOptions, QueueMeta> = {
  resolve: snapshot => snapshot.meta,
  getBounds(meta): SceneBounds {
    let minX = 20, maxX = 760, minY = 35, maxY = 560;
    for (const n of meta.nodes) {
      minX = Math.min(minX, n.x - 160); maxX = Math.max(maxX, n.x + V.nodeW + 170);
      minY = Math.min(minY, n.y + V.elemOffsetY - 80); maxY = Math.max(maxY, n.y + V.cell + 140);
    }
    for (const p of meta.ptrs) {
      minX = Math.min(minX, p.x - 90); maxX = Math.max(maxX, p.x + V.ptrW + 90);
      minY = Math.min(minY, p.y - 50);
    }
    if (meta.pnode) {
      minX = Math.min(minX, meta.pnode.x - 130); maxX = Math.max(maxX, meta.pnode.x + V.ptrW + 90);
      minY = Math.min(minY, meta.pnode.y - 60); maxY = Math.max(maxY, meta.pnode.y + V.ptrH + 100);
    }
    return { minX, maxX, minY, maxY };
  }
};
