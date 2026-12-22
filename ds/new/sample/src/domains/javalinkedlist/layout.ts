import type { LayoutEngine, SceneBounds } from '../../core/types';
import { QueueLayout } from '../linkedqueue/layout';
import { V, type JavaListMeta, type LinkedListState } from './model';

export type JavaListViewOptions = Record<string, never>;
export const JavaListLayout: LayoutEngine<LinkedListState, JavaListMeta, JavaListViewOptions, JavaListMeta> = {
  resolve: snapshot => snapshot.meta,
  getBounds(meta): SceneBounds {
    const bounds = QueueLayout.getBounds(meta, {});
    if (meta.iterator) {
      bounds.minX = Math.min(bounds.minX, meta.iterator.x - 200);
      bounds.maxX = Math.max(bounds.maxX, meta.iterator.x + V.ptrW + 90);
      bounds.minY = Math.min(bounds.minY, meta.iterator.y - 100);
    }
    return bounds;
  }
};
