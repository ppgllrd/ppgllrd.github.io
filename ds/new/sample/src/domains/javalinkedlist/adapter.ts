import type { CompiledScene, SceneCompiler } from '../../core/types';
import { QueueSceneCompiler } from '../linkedqueue/adapter';
import { ListInterpolator } from './interpolation';
import { UNINITIALIZED, V, type JavaListMeta, type LinkedListState } from './model';
import type { JavaListViewOptions } from './layout';

const interpolator = new ListInterpolator();
export const JavaListSceneCompiler: SceneCompiler<LinkedListState, JavaListMeta, JavaListViewOptions, JavaListMeta> = {
  handlesInterpolation: true,
  compile(ctx): CompiledScene {
    const { snapA, snapB, t, theme } = ctx;
    if (!snapA) return { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    const s = snapB ? interpolator.interpolate(snapA.resolved, snapB.resolved, t) : snapA.resolved;
    const scene = QueueSceneCompiler.compile({ ...ctx, snapA: { ...snapA, meta: s, resolved: s }, snapB: null });
    const title = scene.records.find(r => r.id === 'stack-label');
    if (title?.headerLabel) title.headerLabel.text = 'list';
    const foreground: NonNullable<CompiledScene['foreground']> = { records: [], pointers: [], connectors: [], dots: [] };
    const ids = new Set(s.overArrowNodeIds.map(String));
    const nodeId = (id: string) => {
      const match = /^(?:node|role|element|next):(.+)$/.exec(id);
      return !!match && ids.has(match[1]);
    };
    foreground.records = scene.records.filter(r => nodeId(r.id));
    scene.records = scene.records.filter(r => !nodeId(r.id));
    foreground.connectors = scene.connectors.filter(c => nodeId(c.id) || (s.pnodeOverArrow && c.id === 'new-node-arrow'));
    scene.connectors = scene.connectors.filter(c => !foreground.connectors.includes(c));
    foreground.dots = (scene.dots || []).filter(d => d.id && nodeId(d.id));
    scene.dots = (scene.dots || []).filter(d => !foreground.dots.includes(d));
    if (s.pnodeOverArrow) {
      foreground.pointers = scene.pointers.filter(p => p.id === 'new-node');
      scene.pointers = scene.pointers.filter(p => p.id !== 'new-node');
    }
    scene.foreground = foreground;
    if (s.iterator) {
      const it = s.iterator, a = it.alpha ?? 1, cx = it.x, cy = it.y;
      const color = s.redIterator ? theme.RED : s.greenIterator ? theme.GREEN : theme.PTR_BLUE;
      scene.pointers.push({ id: 'iterator-ref', label: 'iterator', x: cx - 85, y: cy - 60, w: V.ptrW, h: V.ptrH,
        fill: theme.LIST_BG, labelPosition: 'left', labelOffsetX: -10, labelOffsetY: 38,
        labelFont: '22px monospace', labelColor: theme.TEXT_DARK, labelBaseline: 'alphabetic', dotColor: theme.LIST_ARROW, dotR: 7.5, alpha: a });
      scene.pointers.push({ id: 'iterator-current', label: 'current', x: cx, y: cy, w: V.ptrW, h: V.ptrH,
        fill: theme.NODE_PTR_BG, labelPosition: 'top', labelOffsetY: -10,
        labelFont: '22px monospace', labelColor: theme.TEXT_DARK, labelBaseline: 'alphabetic',
        dotColor: color, dotR: 7.5, showDot: it.target !== UNINITIALIZED, alpha: a });
      scene.connectors.push({ id: 'iterator-ref-arrow', route: 'straight', x1: cx - 55, y1: cy - 30,
        x2: cx, y2: cy + 30, color: theme.LIST_ARROW, alpha: a, lineWidth: 3, head: 17 });
      const target = s.nodes.find(n => n.id === it.target);
      const tx = it.tipX ?? target?.x, ty = it.tipY ?? target?.y;
      if (it.target !== UNINITIALIZED && tx !== undefined && ty !== undefined) scene.connectors.push({
        id: 'iterator-arrow', route: 'straight', x1: cx + 30, y1: cy + 30,
        x2: tx, y2: ty, color, alpha: a, lineWidth: 3, head: 17
      });
      if (s.flashIterator) scene.overlays.push({ id: 'flash-iterator', kind: 'circleFlash', x: cx + 30, y: cy + 30 });
      if (s.crossIterator) scene.overlays.push({ id: 'cross-iterator', kind: 'cross', x: cx - 85, y: cy - 60, w: V.ptrW, h: V.ptrH });
    }
    return scene;
  }
};
