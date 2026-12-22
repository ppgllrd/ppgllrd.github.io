import type { CompiledScene, SceneCompiler } from '../../core/types';
import { JavaArrayListInterpolator } from './interpolation';
import { BASE, type JavaArrayListState, type JavaArrayListSnapshot } from './model';
import type { JavaArrayListResolved, JavaArrayListViewOptions } from './layout';

const interpolator = new JavaArrayListInterpolator();
export const JavaArrayListSceneCompiler: SceneCompiler<JavaArrayListState, JavaArrayListSnapshot, JavaArrayListViewOptions, JavaArrayListResolved> = {
  handlesInterpolation: true,
  compile({ snapA, snapB, t, theme, hoveredRecordId }): CompiledScene {
    const scene: CompiledScene = { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    if (!snapA) return scene;
    const s = snapB ? interpolator.interp(snapA.resolved, snapB.resolved, t) : snapA.resolved;
    const w = 58, half = 29, sx = BASE.structLeftX, sy = BASE.structTopY;
    const label = (id: string, text: string, x: number, y: number, font: string, color = theme.TEXT_DARK, align: CanvasTextAlign = 'center') =>
      scene.records.push({ id, interactive: false, shape: 'cells', x, y, w: 0, h: 0, cells: [],
        headerLabel: { text, offsetX: 0, offsetY: 0, font, color, align, baseline: 'alphabetic' } });
    const arrow = (id: string, x1: number, y1: number, x2: number, y2: number, color: string, lineWidth = 3) =>
      scene.connectors.push({ id, route: 'straight', x1, y1, x2, y2, color, lineWidth, head: 16 });
    const refColor = (i: number) => s.redObjectArrows?.includes(i) ? theme.RED : s.greenObjectArrows?.includes(i) ? theme.GREEN : theme.PTR_BLUE;
    scene.pointers.push({ id: 'list', label: 'list', x: sx - 125, y: sy - 108, w, h: w, fill: theme.LIST_BG,
      labelPosition: 'left', labelOffsetX: -20, labelOffsetY: 41, labelFont: '26px monospace', labelColor: theme.TEXT_DARK,
      dotColor: s.greenList ? theme.GREEN : theme.LIST_ARROW, dotR: 8 });
    arrow('list-arrow', sx - 96, sy - 79, sx, sy, s.greenList ? theme.GREEN : theme.LIST_ARROW);
    for (const [i, name] of ['elements', 'size'].entries()) scene.records.push({
      id: `struct:${name}`, interactive: false, shape: 'cells', x: sx, y: sy + i * w, w, h: w,
      leftLabel: { text: name, offsetX: -16, offsetY: half, font: '25px monospace', color: theme.TEXT_DARK },
      cells: [{ offsetX: 0, w, h: w - 2.32, radius: 7, fill: i ? theme.NODE_VAL_BG : theme.NODE_PTR_BG,
        ...(i ? { text: String(s.size), textColor: theme.VAL_TEXT, font: '700 30px \"Segoe UI\", Arial, sans-serif' } : {}) }]
    });
    const elementsColor = s.redElements ? theme.RED : s.greenElements ? theme.GREEN : theme.PTR_BLUE;
    scene.dots!.push({ x: sx + half, y: sy + half, r: 8, color: elementsColor });
    const first = s.cells.find(c => c.id === s.arrayPointerId) ?? s.cells[0];
    if (first && s.arrayPointer !== false) arrow('elements-arrow', sx + half, sy + half, first.x, first.y + half, elementsColor);
    for (const l of s.labels || []) label(`label:${l.text}`, l.text, l.x, l.y, l.font || 'bold 24px Arial',
      l.color === '#777' ? theme.ARRAY_LABEL_OLD : l.color === '#2E7D32' ? theme.ARRAY_LABEL_NEW : theme.TEXT_DARK, l.align);
    for (const cell of s.cells) {
      const visible = cell.v !== '?' && !s.hideObjectIds?.includes(cell.id) && !s.hideObjectIndices?.includes(cell.i);
      const color = refColor(cell.i);
      scene.records.push({ id: `cell:${cell.id}`, entityId: cell.id, payload: cell, interactive: true, shape: 'cells',
        x: cell.x, y: cell.y, w, h: visible ? 146 : w,
        ringColor: hoveredRecordId === `cell:${cell.id}` && visible ? theme.RING_FOCUS : null,
        headerLabel: { text: String(cell.i), offsetX: half, offsetY: -8, font: '22px monospace', color: theme.TEXT_DARK, baseline: 'alphabetic' },
        cells: [
          { offsetX: 0, w, h: w, fill: theme.NODE_PTR_BG, radius: 7, dotColor: color, dotR: 8 },
          ...(visible ? [{ offsetX: 0, offsetY: 88, w, h: w, fill: theme.NODE_VAL_BG, radius: 7,
            text: String(cell.v), textColor: theme.VAL_TEXT, font: '700 28px \"Segoe UI\", Arial, sans-serif' }] : [])
        ],
        hitBoxes: [{ shape: 'rect', x: 0, y: 0, w, h: visible ? 146 : w }],
        tooltip: { text: `Index: ${cell.i} | Value: ${cell.v}`, color, anchorY: cell.y }
      });
      if (visible) arrow(`reference:${cell.id}`, cell.x + half, cell.y + half, cell.x + half, cell.y + 88, color,
        s.greenObjectArrows?.includes(cell.i) ? 4 : 3);
    }
    for (const ghost of s.ghosts) {
      scene.dots!.push({ x: ghost.x + half, y: ghost.y + half, r: 8, color: theme.PTR_BLUE, alpha: 0.82 });
      if (ghost.v !== '?') {
        arrow(`ghost-arrow:${ghost.id}`, ghost.x + half, ghost.y + half, ghost.x + half, ghost.y + 88, theme.PTR_BLUE);
        scene.records.push({ id: `ghost:${ghost.id}`, interactive: false, shape: 'cells', x: ghost.x, y: ghost.y + 88, w, h: w, alpha: 0.82,
          cells: [{ offsetX: 0, w, h: w, fill: theme.NODE_VAL_BG, radius: 7, stroke: ghost.border === false ? undefined : theme.RED,
            lineWidth: 3, text: String(ghost.v), textColor: theme.VAL_TEXT, font: '700 28px \"Segoe UI\", Arial, sans-serif' }] });
      }
    }
    for (const obj of s.objBoxes) scene.records.push({ id: `object:${obj.id}`, interactive: false, shape: 'cells',
      x: obj.x, y: obj.y + 88, w, h: w, alpha: obj.alpha, cells: [{ offsetX: 0, w, h: w, fill: theme.NODE_VAL_BG,
        radius: 7, stroke: obj.border === false ? undefined : theme.RED, lineWidth: 3,
        text: String(obj.v), textColor: theme.VAL_TEXT, font: '700 28px \"Segoe UI\", Arial, sans-serif' }] });
    for (const ref of s.refArrows || []) {
      const cell = s.cells.find(c => c.i === ref.from), obj = s.objBoxes.find(o => o.id === ref.objId);
      if (cell && obj) arrow(`ref:${ref.id ?? ref.from}`, cell.x + half, cell.y + half, ref.tipX ?? obj.x + half, ref.tipY ?? obj.y + 88, refColor(ref.from));
    }
    for (const move of s.moves || []) {
      const from = s.cells.find(c => c.i === move.from), to = s.cells.find(c => c.i === move.to);
      if (from && to) arrow(`move:${move.from}:${move.to}`, from.x + half, from.y - 35, to.x + half, to.y - 35, theme.RED);
    }
    for (const p of s.ptrs) {
      scene.pointers.push({ id: `ptr:${p.id}`, label: p.label, x: p.x, y: p.y, w, h: w, fill: theme.NODE_PTR_BG,
        labelPosition: 'top', labelOffsetY: -10, labelFont: '22px monospace', labelColor: theme.TEXT_DARK, dotColor: theme.PTR_BLUE, dotR: 8 });
      const target = s.cells.find(c => c.i === p.i);
      if (target) arrow(`ptr-arrow:${p.id}`, p.x + half, p.y + half, target.x + half, target.y, theme.PTR_BLUE);
    }
    for (const it of s.iterators) {
      scene.pointers.push({ id: `iterator:${it.id}`, label: it.label || 'iterator', x: it.x - 60, y: it.y, w, h: w, fill: theme.LIST_BG,
        labelPosition: 'left', labelOffsetX: -50, labelOffsetY: half, labelFont: '18px monospace', labelColor: theme.TEXT_DARK,
        dotColor: theme.LIST_ARROW, dotR: 8 });
      arrow(`iterator-arrow:${it.id}`, it.x - 31, it.y + half, it.x, it.y + 96, theme.LIST_ARROW);
      scene.records.push({ id: `iterator-index:${it.id}`, interactive: false, shape: 'cells', x: it.x, y: it.y + 96, w, h: w,
        leftLabel: { text: 'currentIndex', offsetX: -w - 10, offsetY: half, font: '18px monospace', color: theme.TEXT_DARK },
        cells: [{ offsetX: 0, w, h: w, fill: theme.NODE_VAL_BG, radius: 7, text: String(it.index), textColor: theme.VAL_TEXT,
          font: '700 28px \"Segoe UI\", Arial, sans-serif' }] });
    }
    const findCell = (i: number) => s.cells.find(c => c.i === i && !c.id.startsWith('old')) ?? s.cells.find(c => c.i === i);
    if (s.flashElements) scene.overlays.push({ id: 'flash-elements', kind: 'circleFlash', x: sx + half, y: sy + half, r: 28 });
    if (s.flashSize) scene.overlays.push({ id: 'flash-size', kind: 'circleFlash', x: sx + half, y: sy + w + half, r: 28 });
    for (const i of s.flashRefDots || []) { const c = findCell(i); if (c) scene.overlays.push({ id: `flash-ref:${i}`, kind: 'circleFlash', x: c.x + half, y: c.y + half, r: 25 }); }
    for (const i of s.flashObjects || []) { const c = s.cells.find(c => c.i === i); if (c && c.v !== '?') scene.overlays.push({ id: `flash-object:${i}`, kind: 'boxFlash', x: c.x, y: c.y + 88, w, h: w }); }
    for (const i of s.flashCells || []) { const c = s.cells.find(c => c.i === i); if (c) scene.overlays.push({ id: `flash:${i}`, kind: 'boxFlash', x: c.x, y: c.y, w, h: c.v === '?' ? w : 146 }); }
    for (const id of s.flashCellIds || []) { const c = s.cells.find(c => c.id === id); if (c) scene.overlays.push({ id: `flash-cell:${id}`, kind: 'boxFlash', x: c.x, y: c.y, w, h: c.v === '?' ? w : 146 }); }
    for (const id of s.crossObjectIds || []) { const o = s.objBoxes.find(o => o.id === id); if (o) scene.overlays.push({ id: `cross-object:${id}`, kind: 'cross', x: o.x, y: o.y + 88, w, h: w }); }
    for (const i of s.crossObjects || []) { const c = s.cells.find(c => c.i === i); if (c && c.v !== '?') scene.overlays.push({ id: `cross-object:${i}`, kind: 'cross', x: c.x, y: c.y + 88, w, h: w }); }
    for (const i of s.crossCells || []) { const c = s.cells.find(c => c.i === i); if (c) scene.overlays.push({ id: `cross:${i}`, kind: 'cross', x: c.x, y: c.y, w, h: c.v === '?' ? w : 146 }); }
    return scene;
  }
};
