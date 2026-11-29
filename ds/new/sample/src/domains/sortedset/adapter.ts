import type { CompiledScene, SceneCompiler, CompileContext } from '../../core/types';
import { interpolateScenes } from '../../core/sceneInterpolation';
import type { SetMeta, SetState } from './model';
import type { SetResolved, SetViewOptions } from './layout';
import { compileLinked } from './linked-adapter';
import { compileArray, compileArrayTransition } from './array-adapter';

function compileSingle({ snapA, theme, hoveredRecordId }: CompileContext<SetState, SetMeta, SetViewOptions, SetResolved>): CompiledScene {
    const scene: CompiledScene = { backConnectors: [], records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    if (!snapA) return scene;
    const { state, meta } = snapA, array = state.kind === 'sortedarrayset';
    if (meta.linked) return compileLinked(meta.linked, theme, hoveredRecordId);
    if (meta.array) return compileArray(meta.array, theme, hoveredRecordId);
    const label = (id: string, text: string, x: number, y: number) => scene.records.push({
      id, interactive: false, shape: 'cells', x, y, w: 0, h: 0, cells: [],
      headerLabel: { text, offsetX: 0, offsetY: 0, font: '22px monospace', color: theme.TEXT_DARK, align: 'right' }
    });
    const arrow = (id: string, x1: number, y1: number, x2: number, y2: number) =>
      scene.connectors.push({ id, route: 'straight', x1, y1, x2, y2, color: theme.PTR_BLUE, lineWidth: 3, head: 12 });
    const draw = (id: string, values: readonly number[], y: number, count: number, focus?: number) => {
      const cell = array ? 58 : 60, x = array ? 325 : 380, step = array ? 62 : 180;
      scene.pointers.push({ id: `${id}:set`, label: id, x: (array ? 210 : 220) - 125, y: y - 108,
        w: cell, h: cell, fill: theme.LIST_BG, dotColor: theme.LIST_ARROW, dotR: 8,
        labelPosition: 'left', labelOffsetX: -20, labelOffsetY: 41, labelFont: '25px monospace', labelColor: theme.TEXT_DARK });
      arrow(`${id}:set-ref`, (array ? 210 : 220) - 95, y - 78, array ? 210 : 220, y);
      for (const [index, title] of [array ? 'elements' : 'first', 'size'].entries()) {
        const target = id === 'set' && !array && !index && meta.assignment === -1;
        const color = target && meta.phase === 'write' ? theme.RED : theme.PTR_BLUE;
        scene.records.push({ id: `${id}:struct:${title}`, interactive: false, shape: 'cells',
          x: array ? 210 : 220, y: y + index * cell, w: cell, h: cell,
          leftLabel: { text: title, offsetX: -16, offsetY: cell / 2, color: theme.TEXT_DARK, font: '25px monospace' },
          cells: [{ offsetX: 0, w: cell, fill: index ? theme.NODE_VAL_BG : theme.NODE_PTR_BG,
            text: index ? String(values.length) : undefined, textColor: theme.VAL_TEXT, dotColor: index ? undefined : color, dotR: 8 }] });
        if (target && meta.phase === 'flash') scene.overlays.push({ id: 'flash:first', kind: 'circleFlash', x: 250, y: y + cell / 2, r: 28 });
      }
      if (array || values.length) arrow(`${id}:head`, array ? 239 : 250, y + cell / 2, x, y + cell / 2);
      for (let i = 0; i < count; i++) {
        const value = values[i], has = i < values.length, cx = x + i * step;
        const entryId = id === 'set' && has ? state.items[i].id : i;
        if (array) {
          const target = id === 'set' && meta.assignment === i;
          scene.records.push({ id: `${id}:cell:${i}`, interactive: false, shape: 'cells', x: cx, y, w: cell, h: cell,
            cells: [{ offsetX: 0, w: cell, fill: theme.NODE_PTR_BG, dotColor: target && meta.phase === 'write' ? theme.RED : theme.PTR_BLUE, dotR: 8 }],
            headerLabel: { text: String(i), offsetX: cell / 2, offsetY: -8, color: theme.TEXT_DARK, font: '22px monospace' } });
          if (target && meta.phase === 'flash') scene.overlays.push({ id: 'flash:cell', kind: 'circleFlash', x: cx + cell / 2, y: y + cell / 2, r: 28 });
          if (has) arrow(`${id}:ref:${entryId}`, cx + cell / 2, y + cell / 2, cx + cell / 2, y + 88);
        } else if (has && i + 1 < values.length) arrow(`${id}:next:${entryId}`, cx + 90, y + 30, cx + step, y + 30);
        if (has) {
          const recordId = `${id}:item:${entryId}`, py = array ? y + 88 : y - 90;
          scene.records.push({ id: recordId, entityId: entryId, payload: value, interactive: id === 'set',
            shape: 'cells', x: cx, y: py, w: cell, h: cell,
            ringColor: hoveredRecordId === recordId ? theme.RING_FOCUS : null,
            cells: [{ offsetX: 0, w: cell, fill: focus === i ? theme.FOUND : theme.NODE_VAL_BG,
              text: String(value), textColor: theme.VAL_TEXT, font: '700 24px sans-serif' }] });
          if (!array) {
            const target = id === 'set' && meta.assignment === i;
            const elementTarget = target && meta.assignmentTarget === 'element';
            scene.records.push({ id: `${id}:node:${entryId}`, entityId: entryId, payload: value, interactive: id === 'set',
              shape: 'cells', x: cx, y, w: cell * 2, h: cell,
              cells: [{ offsetX: 0, w: cell, fill: theme.NODE_PTR_BG, dotColor: elementTarget && meta.phase === 'write' ? theme.RED : theme.PTR_BLUE, dotR: 8 },
                { offsetX: cell, w: cell, fill: theme.NODE_PTR_BG, dotColor: target && !elementTarget && meta.phase === 'write' ? theme.RED : theme.PTR_BLUE, dotR: 8 }] });
            if (target && meta.phase === 'flash') scene.overlays.push({ id: 'flash:next', kind: 'circleFlash',
              x: cx + cell * (elementTarget ? 0.5 : 1.5), y: y + cell / 2, r: 28 });
            arrow(`${id}:element:${entryId}`, cx + cell / 2, y + cell / 2, cx + cell / 2, py + cell);
          }
        }
      }
      if (id === 'set' && focus !== undefined) {
        const fx = x + focus * step;
        label('finder', `Finder: ${meta.found === undefined ? 'checking' : meta.found ? 'found' : 'not found'}`, 280, y + 235);
        if (array) {
          for (const [name, index] of [['left', meta.left], ['right', meta.right], ['mid', focus]] as const) {
            if (index !== undefined) label(`finder:${name}`, name, x + index * step + cell / 2, y - 40 - (name === 'mid' ? 28 : 0));
          }
        } else if (focus < values.length) {
          scene.pointers.push({ id: 'finder:current', label: 'current', x: fx - 30, y: y + 115, w: cell, h: cell,
            fill: theme.NODE_PTR_BG, dotColor: theme.PTR_BLUE, dotR: 8, labelPosition: 'top', labelOffsetY: -8,
            labelColor: theme.TEXT_DARK, labelFont: '22px monospace' });
          arrow('finder:current-ref', fx, y + 145, fx + cell / 2, y + cell);
        }
      }
    };
    if (meta.merge) {
      draw('set1', state.items.map(x => x.value), 170, array ? state.capacity : state.items.length, meta.merge.i);
      draw('set2', meta.merge.other, 470, meta.merge.other.length, meta.merge.j);
      draw('result', meta.merge.result, 730, meta.merge.result.length);
    } else {
      draw('set', state.items.map(x => x.value), array ? 160 : 170,
        array ? state.capacity : state.items.length, meta.focus);
    }
    return scene;
}

export const SetSceneCompiler: SceneCompiler<SetState, SetMeta, SetViewOptions, SetResolved> = {
  handlesInterpolation: true,
  compile(ctx) {
    if (ctx.snapA?.meta.linked) return compileLinked(ctx.snapA.meta.linked, ctx.theme, ctx.hoveredRecordId, ctx.snapB?.meta.linked, ctx.t);
    if (ctx.snapA?.meta.array && ctx.snapB?.meta.array) {
      return compileArrayTransition(ctx.snapA.meta.array, ctx.snapB.meta.array, ctx.t, ctx.theme, ctx.hoveredRecordId);
    }
    const a = compileSingle(ctx);
    return ctx.snapB ? interpolateScenes(a, compileSingle({ ...ctx, snapA: ctx.snapB, snapB: null }), ctx.t) : a;
  }
};
