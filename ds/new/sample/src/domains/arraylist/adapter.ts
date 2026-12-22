import { lerp } from '../../core/sceneInterpolation';
import type { CompiledScene, SceneCompiler } from '../../core/types';
import { ARRAYLIST_VISUAL as V, type ArrayListState, type ArrayTraceMeta } from './model';
import type { ArrayListResolved, ArrayListViewOptions } from './layout';

type Positioned = { id: string; x: number; y: number; alpha?: number; fromId?: string };

function mix<T extends Positioned>(a: T[], b: T[], t: number): T[] {
  const before = new Map(a.map(item => [item.id, item]));
  const after = new Map(b.map(item => [item.id, item]));
  const sources = new Set(b.map(item => item.fromId));
  const result: T[] = [];
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(id);
    const next = after.get(id);
    const source = old ?? (next?.fromId ? before.get(next.fromId) : undefined);
    if (source && next) result.push({ ...next, x: lerp(source.x, next.x, t), y: lerp(source.y, next.y, t), alpha: 1 });
    else if (next) result.push({ ...next, alpha: Math.min(1, t * 1.5) });
    else if (old && !sources.has(id) && t < 0.85) result.push({ ...old, alpha: Math.max(0, 1 - t * 1.15) });
  }
  return result;
}

function target(meta: ArrayListResolved) {
  if (meta.arrayPointer === false) return undefined;
  const cell = meta.cells.find(c => c.id === meta.arrayPointerId) ?? meta.cells[0];
  return cell && { x: cell.x, y: cell.y + V.cell / 2 };
}

export function interpolateArrayListMeta(a: ArrayListResolved, b: ArrayListResolved, t: number): ArrayListResolved {
  const from = target(a);
  const to = target(b);
  return {
    ...b, cells: mix(a.cells, b.cells, t), ghosts: mix(a.ghosts ?? [], b.ghosts ?? [], t),
    ptrs: mix(a.ptrs, b.ptrs, t),
    ...(from && to ? { arrayPtrTipX: lerp(from.x, to.x, t), arrayPtrTipY: lerp(from.y, to.y, t) } : {})
  };
}

export const ArrayListSceneCompiler: SceneCompiler<ArrayListState, ArrayTraceMeta, ArrayListViewOptions, ArrayListResolved> = {
  handlesInterpolation: true,
  compile({ snapA, snapB, t, theme, hoveredRecordId }): CompiledScene {
    const scene: CompiledScene = { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    if (!snapA) return scene;
    const meta = snapB ? interpolateArrayListMeta(snapA.resolved, snapB.resolved, t) : snapA.resolved;
    const half = V.cell / 2;
    const sx = V.structLeftX;
    const sy = V.structTopY;
    const ptrColor = meta.redElements ? theme.RED : theme.PTR_BLUE;
    const listColor = meta.greenList ? theme.GREEN : theme.LIST_ARROW;
    scene.pointers.push({ id: 'list', label: 'p_list', x: sx - V.listPointerBoxOffsetX, y: sy - V.listPointerBoxOffsetY,
      w: V.cell, h: V.cell, fill: theme.LIST_BG, radius: 7, showDot: true, dotColor: listColor, dotR: V.dotRadius,
      labelPosition: 'left', labelOffsetX: -V.listPointerLabelGap, labelOffsetY: V.cell * 0.71,
      labelBaseline: 'alphabetic', labelFont: '26px monospace', labelColor: theme.TEXT_DARK });
    scene.connectors.push({ id: 'list-arrow', route: 'straight', x1: sx - V.listPointerBoxOffsetX + half,
      y1: sy - V.listPointerBoxOffsetY + half, x2: sx, y2: sy + 8, color: listColor, lineWidth: 3, head: V.arrowHeadLength });
    (['elements', 'capacity', 'size'] as const).forEach((label, index) => {
      const red = index === 1 ? meta.redCapacity : meta.redSize;
      scene.records.push({ id: `struct:${label}`, interactive: false, shape: 'cells', x: sx, y: sy + index * V.cell,
        w: V.cell, h: V.cell,
        leftLabel: { text: label, offsetX: -V.structLabelGap, offsetY: half, font: '25px monospace', color: theme.TEXT_DARK },
        cells: [{ offsetX: 0, w: V.cell, h: V.cell - V.rowStrokeComp, radius: 7,
          fill: index === 0 ? theme.NODE_PTR_BG : theme.NODE_VAL_BG,
          stroke: index && red ? theme.RED : undefined, lineWidth: index && red ? 3 : undefined,
          ...(index ? { text: String(index === 1 ? meta.capacity : meta.size), font: '700 30px "Segoe UI", Arial, sans-serif',
            textOffsetY: 2 + V.rowStrokeComp / 2, textColor: red ? theme.RED : theme.VAL_TEXT } : {}) }] });
    });
    scene.dots!.push({ x: sx + half, y: sy + half, r: V.dotRadius, color: ptrColor });
    const tip = meta.arrayPtrTipX !== undefined && meta.arrayPtrTipY !== undefined
      ? { x: meta.arrayPtrTipX, y: meta.arrayPtrTipY } : target(meta);
    if (tip && meta.arrayPointer !== false) scene.connectors.push({
      id: 'elements-arrow', route: 'straight', x1: sx + half, y1: sy + half, x2: tip.x, y2: tip.y,
      color: ptrColor, lineWidth: 3, head: V.arrowHeadLength
    });
    for (const cell of meta.cells) {
      const active = !meta.staleCells?.includes(cell.i) && (cell.active ?? (cell.i < meta.size || !!meta.greenCells?.includes(cell.i)));
      const value = String(cell.v);
      const fontSize = value === '?' ? 25 : value.length <= 2 ? 28 : value.length === 3 ? 21 : value.length === 4 ? 17 : 13;
      scene.records.push({ id: `cell:${cell.id}`, entityId: cell.id, payload: cell, interactive: true, shape: 'cells',
        x: cell.x, y: cell.y, w: V.cell, h: V.cell, alpha: cell.alpha,
        ringColor: hoveredRecordId === `cell:${cell.id}` ? theme.RING_FOCUS : null,
        headerLabel: { text: String(cell.i), offsetX: half, offsetY: -V.indexLabelGap, font: '21px monospace',
          color: theme.TEXT_DARK, align: 'center', baseline: 'alphabetic' },
        cells: [{ offsetX: 0, w: V.cell, h: V.cell, radius: 7, fill: active ? theme.NODE_VAL_BG : theme.ARRAY_UNUSED_BG,
          text: value, textOffsetY: 2, textColor: active ? theme.VAL_TEXT : theme.ARRAY_UNUSED_TEXT,
          font: `${value === '?' ? 600 : 700} ${fontSize}px "Segoe UI", Arial, sans-serif` }],
        tooltip: { text: `Index: ${cell.i} | Value: ${value} | ${active ? 'active' : 'unused'}`, color: theme.PTR_BLUE, anchorY: cell.y } });
    }
    for (const ghost of meta.ghosts ?? []) scene.records.push({
      id: `ghost:${ghost.id}`, interactive: false, shape: 'cells', x: ghost.x, y: ghost.y,
      w: V.cell, h: V.cell, alpha: (ghost.alpha ?? 1) * 0.85,
      cells: [{ offsetX: 0, w: V.cell, h: V.cell, radius: 7, fill: theme.NODE_VAL_BG,
        stroke: ghost.border !== false ? theme.RED : undefined, lineWidth: 2.5,
        text: String(ghost.v), textOffsetY: 2, textColor: theme.VAL_TEXT, font: '700 28px "Segoe UI", Arial, sans-serif' }]
    });
    for (const label of meta.labels ?? []) scene.records.push({ id: `label:${label.text}`, interactive: false,
      shape: 'cells', x: label.x, y: label.y, w: 0, h: 0, cells: [],
      headerLabel: { text: label.text, offsetX: 0, offsetY: 0, align: 'center', baseline: 'alphabetic',
        font: 'bold 22px "Segoe UI", Arial, sans-serif',
        color: label.colorKey === 'LABEL_OLD' ? theme.ARRAY_LABEL_OLD : theme.ARRAY_LABEL_NEW } });
    for (const p of meta.ptrs) {
      scene.pointers.push({ id: `pointer:${p.id}`, label: p.label, x: p.x, y: p.y, w: V.cell, h: V.cell,
        fill: theme.NODE_PTR_BG, radius: 7, alpha: p.alpha, showDot: true, dotColor: theme.PTR_BLUE, dotR: V.dotRadius,
        labelPosition: 'top', labelOffsetX: half, labelOffsetY: -V.pointerLabelGap, labelBaseline: 'alphabetic',
        labelFont: '20px monospace', labelColor: theme.TEXT_DARK });
      const cell = meta.cells.find(c => c.i === p.i);
      if (cell) scene.connectors.push({ id: `pointer:${p.id}:arrow`, route: 'straight', x1: p.x + half, y1: p.y + half,
        x2: cell.x + half, y2: cell.y, color: theme.PTR_BLUE, lineWidth: 3, head: V.arrowHeadLength, alpha: p.alpha });
    }
    for (const move of meta.moves ?? []) {
      const from = meta.cells.find(c => c.i === move.from);
      const to = meta.cells.find(c => c.i === move.to);
      if (from && to) scene.connectors.push({ id: `move:${move.from}:${move.to}`, route: 'straight',
        x1: from.x + half, y1: from.y + V.cell + 20, x2: to.x + half, y2: to.y + V.cell + 20,
        color: theme.RED, lineWidth: 3, head: V.arrowHeadLength });
    }
    [meta.flashElements, meta.flashCapacity, meta.flashSize].forEach((flash, i) => {
      if (flash) scene.overlays.push({ id: `struct-flash:${i}`, kind: 'circleFlash', x: sx + half, y: sy + i * V.cell + half, r: V.structFlashRadius });
    });
    for (const cell of meta.cells) {
      if (meta.flashCells?.includes(cell.i) || meta.flashCellIds?.includes(cell.id))
        scene.overlays.push({ id: `flash:${cell.id}`, kind: 'boxFlash', x: cell.x, y: cell.y, w: V.cell, h: V.cell });
      if (meta.crossCells?.includes(cell.i)) scene.overlays.push({ id: `cross:${cell.id}`, kind: 'cross', x: cell.x, y: cell.y, w: V.cell, h: V.cell });
    }
    return scene;
  }
};
