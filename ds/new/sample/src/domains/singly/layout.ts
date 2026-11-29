import type { LayoutEngine, SceneBounds } from '../../core/types';
import { SINGLY_VISUAL, type SinglyListState, type SinglyTraceMeta } from './model';

export interface SinglyViewOptions {
  readonly showStepMode?: boolean;
}

export function getSinglySceneBounds(s: SinglyTraceMeta | null | undefined): SceneBounds {
  const b: SceneBounds = {
    minX: SINGLY_VISUAL.bounds.defaultMinX,
    minY: SINGLY_VISUAL.bounds.defaultMinY,
    maxX: SINGLY_VISUAL.bounds.defaultMaxX,
    maxY: SINGLY_VISUAL.bounds.defaultMaxY,
    hasNodes: true
  };
  if (!s) return b;

  (s.nodes || []).forEach(n => {
    b.minX = Math.min(b.minX, n.x - SINGLY_VISUAL.bounds.nodeLeftPadding);
    b.maxX = Math.max(b.maxX, n.x + SINGLY_VISUAL.bounds.nodeRightPadding);
    b.minY = Math.min(b.minY, n.y - SINGLY_VISUAL.bounds.nodeTopPadding);
    b.maxY = Math.max(b.maxY, n.y + SINGLY_VISUAL.bounds.nodeBottomPadding);
  });

  if (s.pnode) {
    b.minX = Math.min(b.minX, s.pnode.x - SINGLY_VISUAL.bounds.pnodeLeftPadding);
    b.maxX = Math.max(b.maxX, s.pnode.x + SINGLY_VISUAL.bounds.pnodeRightPadding);
    b.minY = Math.min(b.minY, s.pnode.y - SINGLY_VISUAL.bounds.pnodeTopPadding);
    b.maxY = Math.max(b.maxY, s.pnode.y + SINGLY_VISUAL.bounds.pnodeBottomPadding);
  }

  (s.ptrs || []).forEach(p => {
    b.minX = Math.min(b.minX, p.x - SINGLY_VISUAL.bounds.pointerLeftPadding);
    b.maxX = Math.max(b.maxX, p.x + SINGLY_VISUAL.bounds.pointerRightPadding);
    b.minY = Math.min(b.minY, p.y - SINGLY_VISUAL.bounds.pointerTopPadding);
    b.maxY = Math.max(b.maxY, p.y + SINGLY_VISUAL.bounds.pointerBottomPadding);
  });

  return b;
}

export const SinglyLayout: LayoutEngine<SinglyListState, SinglyTraceMeta, SinglyViewOptions, SinglyTraceMeta> = {
  resolve(snapshot) {
    return snapshot.meta;
  },
  getBounds(resolved) {
    return getSinglySceneBounds(resolved);
  }
};
