import { lerp } from '../../core/sceneInterpolation';
import type { CompiledScene, SceneCompiler, ThemePalette } from '../../core/types';
import { BINARY_HEAP_VISUAL as V, type BinaryHeapViewOptions, type HeapPosition, type HeapResolved } from './layout';
import { HeapUtils, type HeapRawSnapshot, type HeapRole, type HeapState } from './model';

function style(index: number, meta: HeapRawSnapshot, theme: ThemePalette) {
  const role: HeapRole = meta.highlights.get(index) ?? (meta.heapifiedSet?.has(index) ? 'HEAPIFIED' : 'DEFAULT');
  if (!meta.highlights.has(index) && meta.levelMap?.has(index)) {
    return { fill: theme.HEAP_LEVELS[meta.levelMap.get(index)! % theme.HEAP_LEVELS.length], text: theme.HEAP_LEVEL_TEXT };
  }
  switch (role) {
    case 'NEW': return { fill: theme.HEAP_NEW, text: theme.HEAP_NEW_TEXT };
    case 'SELECTED':
    case 'COMPARING': return { fill: theme.HEAP_COMPARING, text: theme.HEAP_COMPARING_TEXT };
    case 'SATISFIED': return { fill: theme.HEAP_SATISFIED, text: theme.HEAP_SATISFIED_TEXT };
    case 'HEAPIFIED': return { fill: theme.HEAP_HEAPIFIED, text: theme.HEAP_HEAPIFIED_TEXT };
    case 'DELETE': return { fill: theme.DELETE, text: theme.HEAP_DELETE_TEXT };
    default: return { fill: theme.DEFAULT, text: theme.TEXT };
  }
}

export const BinaryHeapSceneCompiler: SceneCompiler<HeapState, HeapRawSnapshot, BinaryHeapViewOptions, HeapResolved> = {
  handlesInterpolation: true,
  compile({ snapA, snapB, t, theme, viewOpts, hoveredRecordId }): CompiledScene {
    const scene: CompiledScene = { guides: [], backConnectors: [], records: [], pointers: [], connectors: [], overlays: [] };
    if (!snapA) return scene;
    const a = snapA, b = snapB ?? snapA, progress = snapB ? t : 1;
    const ref = progress > 0.5 ? b : a;
    const byA = new Map(a.resolved.nodes.map(n => [n.id, n]));
    const byB = new Map(b.resolved.nodes.map(n => [n.id, n]));
    const rendered = new Map<number, HeapPosition & { alpha: number; scale: number }>();
    for (const id of new Set([...byA.keys(), ...byB.keys()])) {
      const before = byA.get(id), after = byB.get(id);
      if (before && after) {
        const dimA = a.meta.activeSubtree && !a.meta.activeSubtree.has(before.index) ? 0.45 : 1;
        const dimB = b.meta.activeSubtree && !b.meta.activeSubtree.has(after.index) ? 0.45 : 1;
        rendered.set(id, { ...(progress > 0.5 ? after : before), x: lerp(before.x, after.x, progress),
          y: lerp(before.y, after.y, progress), arrayX: lerp(before.arrayX, after.arrayX, progress),
          arrayY: lerp(before.arrayY, after.arrayY, progress), alpha: lerp(dimA, dimB, progress), scale: 1 });
      } else if (after) {
        const parent = after.index > 0 ? a.state[HeapUtils.parent(after.index)] : null;
        const start = parent ? byA.get(parent.id) : undefined;
        rendered.set(id, { ...after, x: lerp(start?.x ?? after.x, after.x, progress), y: lerp(start?.y ?? after.y, after.y, progress),
          scale: lerp(start ? 0.25 : 0.4, 1, progress),
          alpha: Math.min(1, progress * 1.3) * (b.meta.activeSubtree && !b.meta.activeSubtree.has(after.index) ? 0.45 : 1) });
      } else if (before) rendered.set(id, { ...before, scale: Math.max(0, 1 - progress * 0.85), alpha: Math.max(0, 1 - progress) });
    }
    const maxDepth = Math.max(0, ...[...rendered.values()].map(n => n.depth));
    for (let d = 0; d <= maxDepth && rendered.size; d++) scene.guides!.push({ y: V.topY + d * V.levelHeight, label: `L${d}` });
    for (let index = 1; index < ref.state.length; index++) {
      const parentIndex = HeapUtils.parent(index);
      const parent = rendered.get(ref.state[parentIndex].id), child = rendered.get(ref.state[index].id);
      if (!parent || !child) continue;
      const dx = child.x - parent.x, dy = child.y - parent.y, len = Math.hypot(dx, dy) || 1;
      const active = ref.meta.activeEdges.some(([p, c]) => p === parentIndex && c === index);
      scene.backConnectors!.push({ id: `edge:${parent.id}:${child.id}`, route: 'line',
        x1: parent.x + dx / len * V.radius * parent.scale, y1: parent.y + dy / len * V.radius * parent.scale,
        x2: child.x - dx / len * V.radius * child.scale, y2: child.y - dy / len * V.radius * child.scale,
        color: active ? theme.PATH_EDGE : theme.EDGE, lineWidth: active ? 4.5 : 2.5,
        roundCap: active, alpha: Math.min(parent.alpha, child.alpha) });
    }
    if (viewOpts.showNulls) for (let i = 0; i < ref.state.length; i++) {
      const n = rendered.get(ref.state[i].id); if (!n) continue;
      for (const [side, child] of [['L', HeapUtils.left(i)], ['R', HeapUtils.right(i)]] as const) {
        if (child < ref.state.length) continue;
        const dir = side === 'L' ? -1 : 1;
        scene.backConnectors!.push({ id: `null:${n.id}:${side}`, route: 'nullTick',
          x1: n.x + V.radius * 0.5 * dir, y1: n.y + V.radius * 0.8,
          x2: n.x + (V.radius + 8) * dir, y2: n.y + V.radius + 15,
          color: theme.NULL_LINK, alpha: n.alpha, lineWidth: 2 });
      }
    }
    for (const n of rendered.values()) {
      const before = byA.get(n.id), after = byB.get(n.id);
      const index = progress > 0.5 && after ? after.index : before?.index ?? n.index;
      const visual = !after ? { fill: theme.DELETE, text: theme.HEAP_DELETE_TEXT } : style(index, ref.meta, theme);
      const val = String(n.value);
      const fontSize = val.length <= 2 ? 20 : val.length === 3 ? 17 : val.length === 4 ? 14 : 11;
      const hover = hoveredRecordId === `tree:${n.id}` || hoveredRecordId === `array:${n.id}`;
      const tooltip = `Index: ${index} | Parent: ${index ? HeapUtils.parent(index) : '-'} | Children: (${HeapUtils.left(index) < ref.state.length ? HeapUtils.left(index) : '∅'}, ${HeapUtils.right(index) < ref.state.length ? HeapUtils.right(index) : '∅'}) | Lvl: ${Math.floor(Math.log2(index + 1))}`;
      scene.records.push({ id: `tree:${n.id}`, entityId: n.id, payload: n, interactive: true, shape: 'circle',
        x: n.x, y: n.y, r: V.radius, scale: n.scale, alpha: n.alpha, fill: visual.fill, stroke: visual.fill,
        ringColor: hover ? theme.RING_FOCUS : null, text: val, textColor: visual.text,
        font: `700 ${fontSize}px "Segoe UI", Arial, sans-serif`, hitBoxes: [{ shape: 'circle', r: V.radius }],
        badges: viewOpts.showIndices ? [{ x: V.radius * 0.72, y: -V.radius * 0.72, r: 10,
          fill: theme.BADGE_BG, stroke: theme.EDGE, text: String(index), textColor: theme.EDGE,
          font: '700 10px monospace' }] : [],
        tooltip: { text: tooltip, color: theme.EDGE, anchorY: n.y - V.radius } });
      const len = lerp(a.state.length, b.state.length, progress);
      const currentIndex = before && after ? lerp(before.index, after.index, progress) : (after?.index ?? before!.index);
      const arrayX = -len * V.arrayCell / 2 + currentIndex * V.arrayCell;
      const arrayY = lerp(a.state.length ? a.resolved.arrayY : b.resolved.arrayY, b.state.length ? b.resolved.arrayY : a.resolved.arrayY, progress);
      scene.records.push({ id: `array:${n.id}`, entityId: n.id, payload: { ...n, index }, interactive: true,
        shape: 'cells', x: arrayX + 1, y: arrayY, w: V.arrayCell - 2, h: V.arrayCell,
        alpha: after && before ? 1 : after ? Math.min(1, progress * 1.3) : Math.max(0, 1 - progress),
        ringColor: hover ? theme.RING_FOCUS : null,
        cells: [{ offsetX: 0, w: V.arrayCell - 2, h: V.arrayCell, fill: visual.fill, radius: 6,
          text: val, textColor: visual.text, font: `700 ${fontSize - 1}px "Segoe UI", Arial, sans-serif` }],
        tooltip: { text: tooltip, color: theme.EDGE, anchorY: arrayY - 16 } });
    }
    const count = Math.max(a.state.length, b.state.length);
    const len = lerp(a.state.length, b.state.length, progress);
    const arrayY = lerp(a.state.length ? a.resolved.arrayY : b.resolved.arrayY, b.state.length ? b.resolved.arrayY : a.resolved.arrayY, progress);
    for (let i = 0; i < count; i++) {
      const alpha = i >= a.state.length ? progress : i >= b.state.length ? 1 - progress : 1;
      scene.records.push({ id: `index:${i}`, interactive: false, shape: 'cells',
        x: -len * V.arrayCell / 2 + i * V.arrayCell + V.arrayCell / 2, y: arrayY - 6, w: 0, h: 0, alpha, cells: [],
        headerLabel: { text: String(i), offsetX: 0, offsetY: 0, color: theme.HEAP_INDEX,
          font: 'bold 12px monospace', baseline: 'bottom', align: 'center' } });
    }
    for (const arr of ref.meta.arrows) {
      const from = rendered.get(ref.state[arr.from]?.id), to = rendered.get(ref.state[arr.to]?.id);
      if (from && to) scene.connectors.push({ id: `replacement:${arr.from}:${arr.to}`, route: 'straight',
        x1: from.x, y1: from.y, x2: to.x, y2: to.y, color: theme.ARROW, lineWidth: 3, head: 15 });
    }
    return scene;
  }
};
