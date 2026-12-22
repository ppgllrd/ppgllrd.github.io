import type { CompiledScene, SceneCompiler } from '../../core/types';
import { StackSceneCompiler } from '../linkedstack/adapter';
import type { StackMeta } from '../linkedstack/model';
import { QueueInterpolator } from './interpolation';
import { UNINITIALIZED, V, type LinkedQueueState, type QueueMeta } from './model';
import type { QueueViewOptions } from './layout';

const interpolator = new QueueInterpolator();

export const QueueSceneCompiler: SceneCompiler<LinkedQueueState, QueueMeta, QueueViewOptions, QueueMeta> = {
  handlesInterpolation: true,
  compile(ctx): CompiledScene {
    const { snapA, snapB, t, theme } = ctx;
    if (!snapA) return { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    const s = snapB ? interpolator.interpolate(snapA.resolved, snapB.resolved, t) : snapA.resolved;
    const toStackMarks = (marks: string[]) => marks.map(mark => mark === 'first' ? 'top' : mark);
    const common: StackMeta = {
      ...s, topId: s.firstId, topTipX: s.firstTipX, topTipY: s.firstTipY,
      topDetourAmount: s.firstDetourAmount, detourTop: s.detourFirst,
      redStruct: toStackMarks(s.redStruct), greenStruct: toStackMarks(s.greenStruct),
      flashStruct: toStackMarks(s.flashStruct)
    };
    const scene = StackSceneCompiler.compile({ ...ctx, snapA: { ...snapA, meta: common, resolved: common }, snapB: null });
    const nodes = new Map(s.nodes.map(n => [n.id, n]));
    const color = (red: boolean, green: boolean) => red ? theme.RED : green ? theme.GREEN : theme.PTR_BLUE;
    const first = scene.records.find(r => r.id === 'top-label');
    if (first?.headerLabel) first.headerLabel.text = 'first';
    const queueLabel = scene.records.find(r => r.id === 'stack-label');
    if (queueLabel?.headerLabel) queueLabel.headerLabel.text = 'queue';
    for (const id of ['size-label', 'size-box']) {
      const record = scene.records.find(r => r.id === id);
      if (record) record.y += V.cell;
    }
    const sizeFlash = scene.overlays.find(o => o.id === 'flash-size');
    if (sizeFlash?.kind === 'circleFlash') sizeFlash.y += V.cell;
    scene.records = scene.records.filter(r => !r.id.startsWith('role:'));
    for (const n of s.nodes) {
      const role = n.id === s.firstId
        ? s.nodes.length > 1 && s.firstId !== s.lastId ? 'first' : 'first/last'
        : n.id === s.lastId ? 'last' : '';
      if (role) scene.records.push({ id: `role:${n.id}`, interactive: false, shape: 'cells', x: n.x + V.cell,
        y: n.y + V.cell + 15, w: 0, h: 0, alpha: n.alpha, cells: [],
        headerLabel: { text: role, offsetX: 0, offsetY: 0, font: '22px monospace', color: theme.TEXT_DARK,
          align: 'center', baseline: 'middle' } });
    }
    const sx = V.structX, sy = V.structY;
    scene.records.push({ id: 'last-label', interactive: false, shape: 'cells', x: sx - 16, y: sy + 90, w: 0, h: 0,
      cells: [], headerLabel: { text: 'last', offsetX: 0, offsetY: 0, font: '25px monospace',
        color: theme.TEXT_DARK, align: 'right', baseline: 'middle' } });
    scene.records.push({ id: 'last-box', interactive: false, shape: 'cells', x: sx, y: sy + V.cell, w: V.cell, h: V.cell,
      cells: [{ offsetX: 0.873, offsetY: -0.873, w: 58.2, h: 58.2, fill: theme.NODE_PTR_BG, radius: 7 }] });
    const lastColor = color(s.redStruct.includes('last'), s.greenStruct.includes('last'));
    scene.dots!.push({ x: sx + 30, y: sy + 90, r: 7.5, color: lastColor });
    const last = s.lastId === null ? undefined : nodes.get(s.lastId);
    const tx = s.lastTipX ?? last?.x, ty = s.lastTipY ?? (last ? last.y + V.cell * 0.75 : undefined);
    if (tx !== undefined && ty !== undefined) {
      const straight = (s.nodes.length === 1 || s.straightLastArrow) && !s.keepCurvedLastArrow;
      const mx = s.lastMidX ?? (straight ? (sx + 30 + tx) / 2 : tx - 24);
      const my = s.lastMidY ?? (straight ? (sy + 90 + ty) / 2 : sy + 90);
      scene.connectors.push({ id: 'last-arrow', route: 'viaArrow', x1: sx + 30, y1: sy + 90,
        x2: tx, y2: ty, midX: mx, midY: my, color: lastColor, lineWidth: 3, head: 17 });
    }
    if (s.flashStruct.includes('last')) scene.overlays.push({ id: 'flash-last', kind: 'circleFlash', x: sx + 30, y: sy + 90, r: 28 });
    for (const p of s.ptrs) {
      const col = color(s.redPtrs.includes(p.label), s.greenPtrs.includes(p.label));
      scene.pointers.push({ id: `aux:${p.label}`, label: p.label, x: p.x, y: p.y, w: V.ptrW, h: V.ptrH,
        fill: theme.NODE_PTR_BG, labelPosition: 'top', labelOffsetY: -10, labelFont: '21px monospace',
        labelColor: theme.TEXT_DARK, labelBaseline: 'alphabetic', dotColor: col, dotR: 7.5,
        showDot: p.target !== UNINITIALIZED, alpha: p.alpha });
      if (p.target !== UNINITIALIZED) {
        const target = p.target === null ? undefined : nodes.get(p.target);
        const x = p.tipX ?? target?.x, y = p.tipY ?? target?.y;
        if (x !== undefined && y !== undefined) scene.connectors.push({
          id: `aux-arrow:${p.label}`, route: 'straight', x1: p.x + 30, y1: p.y + 30, x2: x, y2: y,
          color: col, alpha: p.alpha, lineWidth: 3, head: 17
        });
      }
      if (s.flashPtrs.includes(p.label)) scene.overlays.push({ id: `flash:${p.label}`, kind: 'circleFlash', x: p.x + 30, y: p.y + 30 });
      if (s.crossPtrs.includes(p.label)) scene.overlays.push({ id: `cross:${p.label}`, kind: 'cross', x: p.x, y: p.y, w: V.ptrW, h: V.ptrH });
    }
    return scene;
  }
};
