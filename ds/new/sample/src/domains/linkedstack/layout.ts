import type { LayoutEngine, SceneBounds } from '../../core/types';
import { V, type LinkedStackState, type StackMeta } from './model';

export type StackViewOptions = Record<string, never>;
export const StackLayout: LayoutEngine<LinkedStackState, StackMeta, StackViewOptions, StackMeta> = {
  resolve: snapshot => snapshot.meta,
  getBounds(meta): SceneBounds {
    let minX = 20, maxX = 760, minY = 20, maxY = 560;
    for (const n of meta.nodes) {
      minX = Math.min(minX, n.x - 160);
      maxX = Math.max(maxX, n.x + V.nodeW + 170);
      minY = Math.min(minY, n.y + V.elemOffsetY - 80);
      maxY = Math.max(maxY, n.y + V.cell + 140);
    }
    if (meta.pnode) {
      minX = Math.min(minX, meta.pnode.x - 130);
      maxX = Math.max(maxX, meta.pnode.x + V.ptrW + 90);
      minY = Math.min(minY, meta.pnode.y - 60);
    }
    return { minX, maxX, minY, maxY };
  }
};
