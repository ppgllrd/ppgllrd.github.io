import type { CompiledScene, CompileContext, SceneCompiler, ThemePalette } from '../../core/types';
import { interpolateScenes } from '../../core/sceneInterpolation';
import { LinearProbingHashTable } from './linear';
import type { TableResolved, TableViewOptions } from './layout';
import type { ChainItem, TableMeta, TableState } from './model';

function color(meta: TableMeta, index: number, theme: ThemePalette) {
  if (meta.holeIdx === index || meta.highlightIdx === index && meta.miss || meta.missIndex === index) return theme.DELETE;
  if (meta.highlightIdx === index && meta.hit) return theme.FOUND;
  if (meta.highlightIdx === index && meta.update) return theme.CHILD;
  if (meta.highlightIdx === index && meta.probeCheck) return theme.HEAP_NEW;
  return theme.NODE_PTR_BG;
}
function compileTable({ snapA, theme, hoveredRecordId }: CompileContext<TableState, TableMeta, TableViewOptions, TableResolved>): CompiledScene {
    const scene: CompiledScene = { backConnectors: [], records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    if (!snapA) return scene;
    const { state, meta } = snapA, linear = state.kind === 'linearprobing', cell = linear ? 46 : 44;
    const label = (id: string, text: string, x: number, y: number) => scene.records.push({ id, interactive: false,
      shape: 'cells', x, y, w: 0, h: 0, cells: [], headerLabel: { text, offsetX: 0, offsetY: 0,
        color: theme.TEXT_DARK, align: 'center', font: 'bold 14px sans-serif' } });
    const draw = (table: (string | null)[] | ChainItem[][], x: number, y: number, prefix: string, active: TableMeta) => {
      table.forEach((value, i) => {
        const cx = x + i * cell + cell / 2, key = `${prefix}:${i}`;
        scene.records.push({ id: `slot:${key}`, interactive: false, shape: 'cells', x: cx - cell / 2 + 1.5, y: y + 1.5, w: cell - 3, h: cell - 3,
          cells: [{ offsetX: 0, w: cell - 3, fill: color(active, i, theme), dotColor: theme.PTR_BLUE, dotR: 5 }],
          headerLabel: { text: String(i), offsetX: (cell - 3) / 2, offsetY: -6, font: '14px monospace', color: theme.TEXT_DARK } });
        if (linear && typeof value === 'string') {
          const hash = new LinearProbingHashTable(table.length).hash(value), dist = (i - hash + table.length) % table.length;
          const dataY = y + cell / 2 + 56;
          scene.connectors.push({ id: `ref:${value}`, route: 'straight', x1: cx, y1: y + cell / 2, x2: cx, y2: dataY,
            color: theme.PTR_BLUE, lineWidth: 3, head: 9 });
          scene.records.push({ id: `value:${value}`, entityId: value, payload: value, interactive: true, shape: 'cells',
            x: cx - 18, y: dataY, w: 36, h: 32, ringColor: hoveredRecordId === `value:${value}` ? theme.RING_FOCUS : null,
            cells: [{ offsetX: 0, w: 36, fill: active.highlightIdx === i ? color(active, i, theme) : theme.NODE_VAL_BG,
              text: value, textColor: theme.VAL_TEXT, font: `bold ${value.length > 3 ? 10 : 16}px sans-serif` }],
            tooltip: { text: `'${value}' | hash ${hash} | displacement ${dist}`, color: theme.EDGE, anchorY: dataY },
            headerLabel: { text: `h:${hash}${dist ? ` +${dist}` : ''}`, offsetX: 18, offsetY: 48, font: '10px monospace', color: theme.TEXT_DARK } });
        } else if (Array.isArray(value)) {
          for (let depth = 0; depth < value.length; depth++) {
            const node = value[depth], ny = y + cell + 20 + depth * 62;
            const type = active.highlightNode?.col === i && active.highlightNode.depth === depth ? active.highlightNode.type : '';
            const fill = type === 'HIT' ? theme.FOUND : type === 'UPDATE' ? theme.CHILD : type === 'EXAMINE' ? theme.HEAP_NEW : theme.NODE_VAL_BG;
            scene.connectors.push({ id: `ref:${node.id}`, route: 'straight', x1: cx,
              y1: depth ? ny - 22 : y + cell / 2, x2: cx, y2: ny, color: theme.PTR_BLUE, lineWidth: 3, head: 8 });
            scene.records.push({ id: `node:${node.id}`, entityId: node.id, payload: node.key, interactive: true,
              shape: 'cells', x: cx - 19, y: ny, w: 38, h: 50, ringColor: hoveredRecordId === `node:${node.id}` ? theme.RING_FOCUS : null,
              cells: [{ offsetX: 0, w: 38, h: 30, fill, text: node.key, textColor: theme.VAL_TEXT, font: `bold ${node.key.length > 3 ? 10 : 16}px sans-serif` },
                { offsetX: 0, offsetY: 30, w: 38, h: 20, fill: type === 'MISS_PTR' ? theme.DELETE : theme.NODE_PTR_BG, dotColor: theme.PTR_BLUE, dotR: 4 }],
              tooltip: { text: `'${node.key}' | bucket ${i} | depth ${depth}`, color: theme.EDGE, anchorY: ny } });
          }
        }
      });
    };
    if (meta.rehashMode && meta.oldTable && meta.oldCapacity) {
      if (linear) {
        const old = [...meta.oldTable as (string | null)[]];
        for (const i of meta.processedIndices ?? []) old[i] = null;
        if (meta.flyingNode) old[meta.flyingNode.fromIdx] = null;
        draw(old, -old.length * cell / 2, -210, 'old', {});
        draw(state.table, -state.capacity * cell / 2, 45, 'new', {});
        label('old-label', 'Old Table', -old.length * cell / 2 - 50, -185);
        label('new-label', 'New Table', -state.capacity * cell / 2 - 50, 70);
      } else {
        const old = (meta.oldTable as ChainItem[][]).map(list => list.filter(node => !(meta.processedIds ?? []).includes(node.id) && node.id !== meta.flyingNode?.id));
        const x = -(old.length * cell + 180 + state.capacity * cell) / 2;
        draw(old, x, 10, 'old', {});
        draw(state.table, x + old.length * cell + 180, 10, 'new', {});
        label('old-label', 'Old Table', x + old.length * cell / 2, -22);
        label('new-label', 'New Table', x + old.length * cell + 180 + state.capacity * cell / 2, -22);
      }
    } else {
      const start = linear ? -state.capacity * cell / 2 : -(100 + state.capacity * cell) / 2 + 100;
      const y = linear ? 0 : -90;
      draw(state.table, start, y, 'table', meta);
      const sx = start - (linear ? 125 : 90), width = linear ? 72 : 44, height = linear ? 36 : 32;
      for (const [i, title, value] of [[0, 'keys', ''], [1, 'size', String(state.size)], [2, 'maxLoadFactor', String(state.maxLoadFactor)]] as const) {
        scene.records.push({ id: `struct:${title}`, interactive: false, shape: 'cells', x: sx, y: y + i * height, w: width, h: height,
          cells: [{ offsetX: 0, w: width, fill: i ? theme.NODE_VAL_BG : theme.NODE_PTR_BG,
            text: value || undefined, textColor: theme.VAL_TEXT, dotColor: i ? undefined : theme.PTR_BLUE, dotR: 5 }],
          leftLabel: { text: title, offsetX: -7, offsetY: height / 2, font: '14px monospace', color: theme.TEXT_DARK } });
      }
      scene.connectors.push({ id: 'keys-ref', route: 'straight', x1: sx + width / 2, y1: y + height / 2,
        x2: start, y2: y + cell / 2, color: theme.PTR_BLUE, lineWidth: 2, head: 9 });
      if (meta.hashCalc) label('hash', `hash(${meta.hashCalc.key}) = ${meta.hashCalc.hash}`, 0, y - 100);
      for (const [i, arrow] of (meta.probeArrows ?? []).entries()) {
        const x1 = start + (arrow.from + 0.5) * cell, x2 = start + (arrow.to + 0.5) * cell;
        scene.connectors.push({ id: `probe:${i}`, route: 'wrapArrow', x1, y1: y - 12, x2, y2: y - 12,
          bottom: y - 45 - i * 4, color: theme.TRAV_CONSIDERED });
      }
      if (meta.shiftArrow) {
        const { from, to } = meta.shiftArrow, lineY = y + cell / 2 + 108;
        scene.connectors.push({ id: 'shift', route: 'wrapArrow', x1: start + (from + 0.5) * cell, y1: lineY,
          x2: start + (to + 0.5) * cell, y2: lineY,
          bottom: lineY + Math.min(68, 28 + Math.abs(from - to) * 14), color: theme.RED });
      }
    }
    return scene;
}

export const TableSceneCompiler: SceneCompiler<TableState, TableMeta, TableViewOptions, TableResolved> = {
  handlesInterpolation: true,
  compile(ctx) {
    const before = compileTable(ctx);
    if (!ctx.snapB) return before;
    const after = compileTable({ ...ctx, snapA: ctx.snapB, snapB: null });
    const scene = interpolateScenes(before, after, ctx.t);
    const meta = ctx.snapB.meta;
    if (ctx.snapB.state.kind === 'linearprobing') {
      const move = meta.flyingMove;
      const flying = meta.rehashMode ? meta.flyingNode : undefined;
      const record = scene.records.find(item => item.id === `value:${move?.key ?? flying?.key}`);
      if (record && move) {
        record.y += Math.sin(ctx.rawMorphProgress * Math.PI) * Math.min(62, 26 + Math.abs(move.toIdx - move.fromIdx) * 8);
      } else if (record && flying) {
        record.x += Math.sin(ctx.rawMorphProgress * Math.PI) * 28;
      }
      if ((move || flying) && ctx.t < 1) {
        scene.connectors = scene.connectors.filter(connector => connector.id !== `ref:${move?.key ?? flying?.key}`);
      }
    }
    return scene;
  }
};
