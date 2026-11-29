import { lerp } from '../../core/sceneInterpolation';
import type { CompiledScene, CompileContext, SceneCompiler } from '../../core/types';
import { BASE, type ArrayStackSnapshot, type ArrayStackState } from './model';
import type { ArrayStackResolved, ArrayStackViewOptions } from './layout';

type Positioned = { id: string; fromId?: string; x: number; y: number };
export function mixArrayObjects<T extends Positioned>(a: T[], b: T[], t: number): T[] {
  const before = new Map(a.map(x => [x.id, x])), after = new Map(b.map(x => [x.id, x]));
  const sources = new Set(b.map(x => x.fromId));
  const out: T[] = [];
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(id), next = after.get(id), source = old ?? (next?.fromId ? before.get(next.fromId) : undefined);
    if (source && next) out.push({ ...next, x: lerp(source.x, next.x, t), y: lerp(source.y, next.y, t) });
    else if (next) out.push(next);
    else if (old && !sources.has(id) && t < 0.85) out.push(old);
  }
  return out;
}
export function compileArrayReferenceScene(
  { snapA, snapB, t, theme, hoveredRecordId }: CompileContext<ArrayStackState, ArrayStackSnapshot, ArrayStackViewOptions, ArrayStackResolved>,
  base: { structX: number; structY: number } = BASE,
  queue?: { first: number; last: number; flashFirst?: boolean; flashLast?: boolean }
): CompiledScene {
    const scene: CompiledScene = { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    if (!snapA) return scene;
    const a = snapA.resolved, b = snapB?.resolved;
    const s = b ? { ...b, cells: mixArrayObjects(a.cells, b.cells, t), ghosts: mixArrayObjects(a.ghosts, b.ghosts, t), ptrs: mixArrayObjects(a.ptrs, b.ptrs, t) } : a;
    const w = 40, sx = base.structX, sy = base.structY;
    const label = (id: string, text: string, x: number, y: number, font = '18px monospace', color = theme.TEXT_DARK, align: CanvasTextAlign = 'center') =>
      scene.records.push({ id, interactive: false, shape: 'cells', x, y, w: 0, h: 0, cells: [],
        headerLabel: { text, offsetX: 0, offsetY: 0, font, color, align, baseline: 'alphabetic' } });
    const arrow = (id: string, x1: number, y1: number, x2: number, y2: number, color: string, lineWidth = 2.5) =>
      scene.connectors.push({ id, route: 'straight', x1, y1, x2, y2, color, lineWidth, head: 12 });
    scene.pointers.push({ id: 'stack', label: queue ? 'queue' : 'stack', x: sx - 45, y: sy - 60, w, h: w, fill: theme.LIST_BG,
      labelPosition: 'left', labelOffsetX: -10, labelOffsetY: 22, labelFont: '18px monospace', labelColor: theme.TEXT_DARK,
      dotColor: theme.LIST_ARROW, dotR: 6 });
    arrow('stack-arrow', sx - 25, sy - 40, sx, sy, theme.LIST_ARROW);
    for (const [i, name] of (queue ? ['elements', 'first', 'last', 'size'] : ['elements', 'size']).entries()) scene.records.push({
      id: `struct:${name}`, interactive: false, shape: 'cells', x: sx, y: sy + i * w, w, h: w,
      leftLabel: { text: name, offsetX: -10, offsetY: 20, font: '18px monospace', color: theme.TEXT_DARK },
      cells: [{ offsetX: 0, offsetY: 1.2, w, h: 38.8, radius: 7, fill: i ? theme.NODE_VAL_BG : theme.NODE_PTR_BG,
        ...(i ? { text: String(name === 'first' ? queue?.first : name === 'last' ? queue?.last : s.size),
          textColor: theme.VAL_TEXT, font: '700 24px \"Segoe UI\", Arial, sans-serif' } : {}) }]
    });
    scene.dots!.push({ x: sx + 20, y: sy + 20, r: 6, color: theme.PTR_BLUE });
    const first = s.cells.find(c => c.id === s.arrayPointerId) ?? s.cells[0];
    if (first && s.arrayPointer !== false) arrow('elements-arrow', sx + 20, sy + 20, first.x, first.y + 20, theme.PTR_BLUE);
    for (const l of s.labels || []) label(`label:${l.text}`, l.text, l.x, l.y, l.font || 'bold 19px Arial',
      l.color === '#777' ? theme.ARRAY_LABEL_OLD : l.color === '#2E7D32' ? theme.ARRAY_LABEL_NEW : theme.TEXT_DARK, l.align);
    for (const cell of s.cells) {
      const active = cell.active ?? cell.i < s.size;
      const referenced = active && cell.v !== null, garbage = cell.garbageV !== undefined;
      const value = referenced ? cell.v : cell.garbageV;
      const col = s.greenReferenceCells?.includes(cell.i) ? theme.GREEN : theme.PTR_BLUE;
      scene.records.push({ id: `cell:${cell.id}`, entityId: cell.id, payload: cell, interactive: true, shape: 'cells',
        x: cell.x, y: cell.y, w, h: referenced || garbage ? 100 : w,
        ringColor: hoveredRecordId === `cell:${cell.id}` && (referenced || garbage) ? theme.RING_FOCUS : null,
        headerLabel: { text: String(cell.i), offsetX: 20, offsetY: -9, font: '18px monospace', color: theme.TEXT_DARK, baseline: 'alphabetic' },
        cells: [
          { offsetX: 0, w, h: w, fill: theme.NODE_PTR_BG, stroke: '#fff', lineWidth: 2, radius: 7, dotColor: col, dotR: 6 },
          ...(referenced || garbage ? [{ offsetX: 0, offsetY: 60, w, h: w, fill: theme.NODE_VAL_BG, stroke: '#fff', lineWidth: 2,
            radius: 7, text: String(value), textColor: theme.VAL_TEXT, font: '700 24px \"Segoe UI\", Arial, sans-serif' }] : [])
        ],
        hitBoxes: [{ shape: 'rect', x: 0, y: 0, w, h: referenced || garbage ? 100 : w }],
        tooltip: { text: `Index: ${cell.i} | Value: ${value ?? 'null'}`, color: col, anchorY: cell.y }
      });
      if (referenced) arrow(`reference:${cell.id}`, cell.x + 20, cell.y + 26, cell.x + 20, cell.y + 60, col, col === theme.GREEN ? 3.5 : 2.5);
    }
    for (const g of s.ghosts) {
      arrow(`ghost-arrow:${g.id}`, g.x + 20, g.y + 26, g.x + 20, g.y + 60, theme.PTR_BLUE);
      scene.records.push({ id: `ghost:${g.id}`, interactive: false, shape: 'cells', x: g.x, y: g.y + 60, w, h: w, alpha: 0.82,
        cells: [{ offsetX: 0, w, h: w, fill: theme.NODE_VAL_BG, text: String(g.v), textColor: theme.VAL_TEXT,
          font: '700 24px \"Segoe UI\", Arial, sans-serif', radius: 7 }] });
    }
    const findCell = (i: number) => s.cells.find(c => c.i === i && !c.id.startsWith('old')) ?? s.cells.find(c => c.i === i);
    for (const l of s.cellLabels || []) {
      const c = findCell(l.i);
      if (c) label(`cell-label:${l.i}:${l.text}`, l.text, c.x + 20, c.y - 40, l.font || '14px monospace');
    }
    for (const p of s.ptrs) {
      scene.pointers.push({ id: `ptr:${p.id}`, label: p.label, x: p.x, y: p.y, w, h: w, fill: theme.NODE_PTR_BG,
        labelPosition: 'top', labelOffsetX: 30, labelOffsetY: -8, labelFont: '18px monospace', labelColor: theme.TEXT_DARK, dotColor: theme.PTR_BLUE, dotR: 6 });
      const target = s.cells.find(c => c.i === p.i);
      if (target) arrow(`ptr-arrow:${p.id}`, p.x + 20, p.y + 20, target.x + 20, target.y, theme.PTR_BLUE);
    }
    const top = s.size > 0 ? s.cells.find(c => c.i === (queue ? queue.last : s.size - 1)) : undefined;
    if (top) label('top', queue ? queue.first === queue.last ? 'first/last' : 'last' : s.size > 1 ? 'top' : 'top/bottom', top.x + 20, top.y + 124, '14px monospace');
    const bottom = s.size > 1 ? s.cells.find(c => c.i === (queue ? queue.first : 0)) : undefined;
    if (bottom) label('bottom', queue ? 'first' : 'bottom', bottom.x + 20, bottom.y + 124, '14px monospace');
    if (s.flashElements) scene.overlays.push({ id: 'flash-elements', kind: 'circleFlash', x: sx + 20, y: sy + 20, r: 22 });
    if (queue?.flashFirst) scene.overlays.push({ id: 'flash-first', kind: 'circleFlash', x: sx + 20, y: sy + 60, r: 22 });
    if (queue?.flashLast) scene.overlays.push({ id: 'flash-last', kind: 'circleFlash', x: sx + 20, y: sy + 100, r: 22 });
    if (s.flashSize) scene.overlays.push({ id: 'flash-size', kind: 'circleFlash', x: sx + 20, y: sy + (queue ? 140 : 60), r: 22 });
    for (const i of s.flashCells || []) { const c = findCell(i); if (c) scene.overlays.push({ id: `flash:${i}`, kind: 'circleFlash', x: c.x + 20, y: c.y + 20, r: 18 }); }
    for (const i of s.flashValueCells || []) { const c = findCell(i); if (c) scene.overlays.push({ id: `flash-value:${i}`, kind: 'boxFlash', x: c.x, y: c.y + 60, w, h: w }); }
    for (const id of s.flashCellIds || []) { const c = s.cells.find(x => x.id === id); if (c) scene.overlays.push(queue
      ? { id: `flash-cell:${id}`, kind: 'circleFlash', x: c.x + 20, y: c.y + 20, r: 18 }
      : { id: `flash-cell:${id}`, kind: 'boxFlash', x: c.x - 4, y: c.y - 4, w: 48, h: 48 }); }
    for (const i of s.crossCells || []) { const c = findCell(i); if (c) scene.overlays.push({ id: `cross:${i}`, kind: 'cross', x: c.x, y: c.y + 60, w, h: w }); }
    return scene;
}
export const ArrayStackSceneCompiler: SceneCompiler<ArrayStackState, ArrayStackSnapshot, ArrayStackViewOptions, ArrayStackResolved> = {
  handlesInterpolation: true,
  compile: ctx => compileArrayReferenceScene(ctx)
};
