import type { LayoutEngine, SceneBounds, TraceSnapshot } from '../../core/types';
import { AVLNode, type AVLTraceMeta } from './model';

export interface AVLViewOptions {
  structView: boolean;
  showBalanceFactor: boolean;
  showNulls: boolean;
  bst?: boolean;
  dictionary?: boolean;
}

export interface AVLNodeLayoutPos {
  x: number;
  y: number;
}

export interface AVLNodeMetrics {
  depth: number;
  height: number;
  bf: number;
  size: number;
}

export interface AVLResolvedLayout {
  layout: Map<number, AVLNodeLayoutPos>;
  metrics: Map<number, AVLNodeMetrics>;
  bounds: SceneBounds;
}

export const AVL_METRICS = Object.freeze({
  nodeRadius: 28,
  levelHeight: 76,
  topOffset: 70,
  structPtrW: 18,
  structHeightW: 30,
  structCellGap: 1.5,
  structW: 18 * 3 + 30 + 1.5 * 3,
  structH: 40,
  structValGap: 22,
  structValMinW: 34,
  structValH: 40,
  structLevelHeight: 104,
  structTopOffset: 112
});

export function halfW(structView: boolean, bst = false, dictionary = false): number {
  return structView ? (bst ? 57 : dictionary ? 86.5 : AVL_METRICS.structW) / 2 : dictionary ? 30 : AVL_METRICS.nodeRadius;
}

export function halfH(structView: boolean, dictionary = false): number {
  return structView ? AVL_METRICS.structH / 2 : dictionary ? 30 : AVL_METRICS.nodeRadius;
}

export function levelHeight(structView: boolean, dictionary = false): number {
  return dictionary ? (structView ? 110 : 82) : structView ? AVL_METRICS.structLevelHeight : AVL_METRICS.levelHeight;
}

export function topOffset(structView: boolean, dictionary = false): number {
  return dictionary ? (structView ? 116 : 74) : structView ? AVL_METRICS.structTopOffset : AVL_METRICS.topOffset;
}

export function getValBoxWidth(val: number): number {
  return Math.max(AVL_METRICS.structValMinW, String(val).length * 10 + 14);
}

export function getDictionaryPairWidths(key: number, value: string): { key: number; value: number } {
  const shown = value.length > 8 ? value.slice(0, 7) + '…' : value;
  return { key: Math.max(32, String(key).length * 9.5 + 14), value: Math.max(36, shown.length * 8.5 + 14) };
}

export function getFloatingPos(
  resolved: AVLResolvedLayout,
  floating: AVLTraceMeta['floating'],
  structView: boolean,
  bst = false,
  dictionary = false
): { x: number; y: number; targetX: number; targetY: number } | null {
  if (!floating) return null;
  const targetPos = resolved.layout.get(floating.targetId);
  if (!targetPos) return null;
  const hh = halfH(structView, dictionary);

  if (floating.pillOnly) {
    return {
      x: targetPos.x,
      y: targetPos.y - hh - 18,
      targetX: targetPos.x,
      targetY: targetPos.y
    };
  }

  if (floating.isNullTarget) {
    const dir = floating.side === 'L' ? -1 : 1;
    return {
      x: targetPos.x + dir * (structView ? (bst ? 60 : dictionary ? 70 : 64) : dictionary ? 48 : 44),
      y: targetPos.y + (structView ? (dictionary ? 96 : 92) : dictionary ? 90 : 88),
      targetX: targetPos.x,
      targetY: targetPos.y
    };
  }

  return {
    x: targetPos.x,
    y: targetPos.y - (structView ? hh + (dictionary ? 48 : 46) : (dictionary ? 30 : AVL_METRICS.nodeRadius) * 2.15),
    targetX: targetPos.x,
    targetY: targetPos.y
  };
}

function computeBounds(
  root: AVLNode | null,
  layout: Map<number, AVLNodeLayoutPos>,
  structView: boolean,
  bst: boolean,
  dictionary: boolean
): SceneBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let hasNodes = false;
  const hw = halfW(structView, bst, dictionary);
  const hh = halfH(structView, dictionary);

  const walk = (node: AVLNode | null, isRoot: boolean) => {
    if (!node) return;
    const pos = layout.get(node.id);
    if (pos) {
      hasNodes = true;
      const pair = dictionary ? getDictionaryPairWidths(node.value, node.entryValue ?? '') : null;
      const extLeft = structView ? (pair ? 20 + pair.key + 1.5 + pair.value + 8
        : AVL_METRICS.structValGap + getValBoxWidth(node.value) + 6) : 0;
      minX = Math.min(minX, pos.x - hw - extLeft);
      maxX = Math.max(maxX, pos.x + hw);
      minY = Math.min(minY, pos.y - hh);
      maxY = Math.max(maxY, pos.y + hh);

      if (isRoot && structView) {
        minY = Math.min(minY, pos.y - hh - 88);
        minX = Math.min(minX, pos.x - 66);
      }
    }
    walk(node.left, false);
    walk(node.right, false);
  };

  walk(root, true);
  return { minX, maxX, minY, maxY, hasNodes };
}

export const AVLLayout: LayoutEngine<AVLNode | null, AVLTraceMeta, AVLViewOptions, AVLResolvedLayout> = {
  getCacheKey(snapshot: TraceSnapshot<AVLNode | null, AVLTraceMeta>) {
    return snapshot.state;
  },

  resolve(snapshot, viewOpts) {
    const root = snapshot.state;
    const structView = Boolean(viewOpts.structView);
    const layout = new Map<number, AVLNodeLayoutPos>();
    const metrics = new Map<number, AVLNodeMetrics>();

    if (!root) {
      return { layout, metrics, bounds: { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false } };
    }

    let order = 0;
    let maxPairWidth = 0;
    if (viewOpts.dictionary && structView) {
      const walk = (node: AVLNode | null) => {
        if (!node) return;
        const pair = getDictionaryPairWidths(node.value, node.entryValue ?? '');
        maxPairWidth = Math.max(maxPairWidth, pair.key + 1.5 + pair.value);
        walk(node.left);
        walk(node.right);
      };
      walk(root);
    }
    const spacingX = structView ? (viewOpts.bst ? 132 : viewOpts.dictionary
      ? Math.max(198, 86.5 + 20 + maxPairWidth + 18) : 162) : (viewOpts.dictionary ? 30 : AVL_METRICS.nodeRadius) * 2.65;
    const lvlH = levelHeight(structView, viewOpts.dictionary);
    const topOff = topOffset(structView, viewOpts.dictionary);

    const traverse = (node: AVLNode | null, depth: number): { size: number } => {
      if (!node) return { size: 0 };
      const l = traverse(node.left, depth + 1);
      layout.set(node.id, {
        x: order * spacingX,
        y: depth * lvlH + topOff
      });
      order++;
      const r = traverse(node.right, depth + 1);

      const bf = (node.left ? node.left.height : 0) - (node.right ? node.right.height : 0);
      const size = 1 + l.size + r.size;
      metrics.set(node.id, { depth, height: node.height, bf, size });
      return { size };
    };
    traverse(root, 0);

    const offset = ((order > 0 ? order - 1 : 0) * spacingX) / 2;
    layout.forEach(pos => {
      pos.x -= offset;
    });

    const bounds = computeBounds(root, layout, structView, Boolean(viewOpts.bst), Boolean(viewOpts.dictionary));
    return { layout, metrics, bounds };
  },

  getBounds(resolved) {
    return resolved.bounds;
  },

  mergeBounds(b1, b2) {
    if (!b1 || !b1.hasNodes) return b2 || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
    if (!b2 || !b2.hasNodes) return b1;
    return {
      minX: Math.min(b1.minX, b2.minX),
      maxX: Math.max(b1.maxX, b2.maxX),
      minY: Math.min(b1.minY, b2.minY),
      maxY: Math.max(b1.maxY, b2.maxY),
      hasNodes: true
    };
  },

  getRelatedIds(root, entityId) {
    if (entityId === null || entityId === undefined || !root) return null;
    const nodeId = Number(entityId);
    const findTarget = (n: AVLNode | null): AVLNode | null => {
      if (!n) return null;
      if (n.id === nodeId) return n;
      return findTarget(n.left) || findTarget(n.right);
    };
    const target = findTarget(root);
    if (!target) return null;

    const set = new Set<string | number>();
    const collect = (n: AVLNode | null) => {
      if (!n) return;
      set.add(n.id);
      collect(n.left);
      collect(n.right);
    };
    collect(target);
    return set;
  }
};
