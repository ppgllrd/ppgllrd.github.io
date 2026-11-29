import type { LayoutEngine, SceneBounds, TraceSnapshot } from '../../core/types';
import { AVLNode, type AVLTraceMeta } from './model';

export interface AVLViewOptions {
  structView: boolean;
  showBalanceFactor: boolean;
  showNulls: boolean;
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

export function halfW(structView: boolean): number {
  return structView ? AVL_METRICS.structW / 2 : AVL_METRICS.nodeRadius;
}

export function halfH(structView: boolean): number {
  return structView ? AVL_METRICS.structH / 2 : AVL_METRICS.nodeRadius;
}

export function levelHeight(structView: boolean): number {
  return structView ? AVL_METRICS.structLevelHeight : AVL_METRICS.levelHeight;
}

export function topOffset(structView: boolean): number {
  return structView ? AVL_METRICS.structTopOffset : AVL_METRICS.topOffset;
}

export function getValBoxWidth(val: number): number {
  return Math.max(AVL_METRICS.structValMinW, String(val).length * 10 + 14);
}

export function getFloatingPos(
  resolved: AVLResolvedLayout,
  floating: AVLTraceMeta['floating'],
  structView: boolean
): { x: number; y: number; targetX: number; targetY: number } | null {
  if (!floating) return null;
  const targetPos = resolved.layout.get(floating.targetId);
  if (!targetPos) return null;
  const hh = halfH(structView);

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
      x: targetPos.x + dir * (structView ? 64 : 44),
      y: targetPos.y + (structView ? 92 : 88),
      targetX: targetPos.x,
      targetY: targetPos.y
    };
  }

  return {
    x: targetPos.x,
    y: targetPos.y - (structView ? hh + 46 : AVL_METRICS.nodeRadius * 2.15),
    targetX: targetPos.x,
    targetY: targetPos.y
  };
}

function computeBounds(
  root: AVLNode | null,
  layout: Map<number, AVLNodeLayoutPos>,
  structView: boolean
): SceneBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let hasNodes = false;
  const hw = halfW(structView);
  const hh = halfH(structView);

  const walk = (node: AVLNode | null, isRoot: boolean) => {
    if (!node) return;
    const pos = layout.get(node.id);
    if (pos) {
      hasNodes = true;
      const extLeft = structView ? AVL_METRICS.structValGap + getValBoxWidth(node.value) + 6 : 0;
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
    const spacingX = structView ? 162 : AVL_METRICS.nodeRadius * 2.65;
    const lvlH = levelHeight(structView);
    const topOff = topOffset(structView);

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

    const bounds = computeBounds(root, layout, structView);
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
