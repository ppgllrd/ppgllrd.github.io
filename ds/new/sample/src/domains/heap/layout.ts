import type { LayoutEngine, SceneBounds } from '../../core/types';
import type { HeapItem, HeapTraceMeta } from './model';

export interface HeapViewOptions {
  showArray: boolean;
  showIndices: boolean;
}

export interface HeapNodePos {
  id: number;
  value: number;
  index: number;
  depth: number;
  treeX: number;
  treeY: number;
  arrayX: number;
  arrayY: number;
}

export interface HeapResolvedLayout {
  nodes: HeapNodePos[];
  maxDepth: number;
  bounds: SceneBounds;
}

export const HEAP_GEOM = Object.freeze({
  radius: 26,
  levelH: 82,
  topY: 64,
  cellW: 54,
  cellH: 46,
  cellGap: 8
});

export const HeapLayout: LayoutEngine<
  ReadonlyArray<HeapItem>,
  HeapTraceMeta,
  HeapViewOptions,
  HeapResolvedLayout
> = {
  getCacheKey(snapshot) {
    return snapshot.state;
  },

  resolve(snapshot, viewOpts) {
    const items = snapshot.state;
    if (!items || items.length === 0) {
      return {
        nodes: [],
        maxDepth: 0,
        bounds: { minX: -200, maxX: 200, minY: 0, maxY: 280, hasNodes: false }
      };
    }

    const n = items.length;
    const maxDepth = Math.floor(Math.log2(n));
    const leafSlots = Math.pow(2, maxDepth);
    const totalTreeW = Math.max(360, leafSlots * 74);
    const arrayY = HEAP_GEOM.topY + (maxDepth + 1) * HEAP_GEOM.levelH + 34;
    const totalArrW = n * HEAP_GEOM.cellW + Math.max(0, n - 1) * HEAP_GEOM.cellGap;
    const arrStartX = -totalArrW / 2;

    const nodes: HeapNodePos[] = items.map((item, idx) => {
      const depth = Math.floor(Math.log2(idx + 1));
      const levelStart = Math.pow(2, depth) - 1;
      const posInLevel = idx - levelStart;
      const countInLevel = Math.pow(2, depth);
      const span = totalTreeW / countInLevel;
      const treeX = -totalTreeW / 2 + span * (posInLevel + 0.5);
      const treeY = HEAP_GEOM.topY + depth * HEAP_GEOM.levelH;

      const arrayX = arrStartX + idx * (HEAP_GEOM.cellW + HEAP_GEOM.cellGap);

      return {
        id: item.id,
        value: item.value,
        index: idx,
        depth,
        treeX,
        treeY,
        arrayX,
        arrayY
      };
    });

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const p of nodes) {
      minX = Math.min(minX, p.treeX - HEAP_GEOM.radius - 16);
      maxX = Math.max(maxX, p.treeX + HEAP_GEOM.radius + 16);
      minY = Math.min(minY, p.treeY - HEAP_GEOM.radius - 12);
      maxY = Math.max(maxY, p.treeY + HEAP_GEOM.radius + 16);

      if (viewOpts.showArray) {
        minX = Math.min(minX, p.arrayX - 10);
        maxX = Math.max(maxX, p.arrayX + HEAP_GEOM.cellW + 10);
        maxY = Math.max(maxY, p.arrayY + HEAP_GEOM.cellH + 30);
      }
    }

    return {
      nodes,
      maxDepth,
      bounds: { minX, maxX, minY, maxY, hasNodes: true }
    };
  },

  getBounds(resolved) {
    return resolved.bounds;
  }
};
