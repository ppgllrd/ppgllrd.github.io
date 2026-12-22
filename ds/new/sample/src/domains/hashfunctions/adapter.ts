import type { CompiledScene, CompileContext, SceneCompiler } from '../../core/types';
import { interpolateScenes } from '../../core/sceneInterpolation';
import type { HashLayoutData, HashViewOptions } from './layout';
import type { HashState } from './model';

function compileHistogram({ snapA, theme }: CompileContext<HashState, Record<string, never>, HashViewOptions, HashLayoutData>): CompiledScene {
    const scene: CompiledScene = { backConnectors: [], records: [], pointers: [], connectors: [], overlays: [] };
    if (!snapA || !snapA.state.buckets.length) return scene;
    const { buckets, samples, stats } = snapA.state;
    const width = 1000, height = 400, barWidth = width / stats.m;
    const yMax = Math.max(stats.max * 1.08, stats.mean * 1.8, 10);
    const label = (id: string, text: string, x: number, y: number, align: CanvasTextAlign = 'center') => {
      scene.records.push({ id, interactive: false, shape: 'cells', x, y, w: 0, h: 0, cells: [],
        headerLabel: { text, offsetX: 0, offsetY: 0, color: theme.LEVEL_TEXT, font: '11px monospace', align } });
    };
    for (let tick = 0; tick <= 4; tick++) {
      const y = height - tick * height / 4;
      scene.backConnectors!.push({ id: `grid:${tick}`, route: 'line', x1: 0, y1: y, x2: width, y2: y, color: theme.LEVEL_LINE, lineWidth: 1 });
      label(`ytick:${tick}`, String(Math.round(yMax * tick / 4)), -7, y + 4, 'right');
    }
    scene.backConnectors!.push({ id: 'y-axis', route: 'line', x1: 0, y1: 0, x2: 0, y2: height, color: theme.EDGE, lineWidth: 1.5 });
    const step = Math.max(1, Math.ceil(stats.m / Math.floor(width / 55)));
    for (let i = 0; i < stats.m; i += step) label(`xtick:${i}`, String(i), (i + 0.5) * barWidth, height + 18);
    if ((stats.m - 1) % step) label('xtick:last', String(stats.m - 1), (stats.m - 0.5) * barWidth, height + 18);
    for (let i = 0; i < stats.m; i++) {
      const count = buckets[i], dev = Math.abs(count - stats.mean) / (stats.mean || 1);
      const fill = dev > 1 ? '#D32F2F' : dev > 0.5 ? '#F57C00' : '#388E3C';
      const barHeight = count / yMax * height;
      scene.records.push({ id: `bucket:${i}`, entityId: i, payload: i, interactive: true, shape: 'cells',
        x: i * barWidth, y: height - barHeight, w: Math.max(barWidth - (barWidth > 4 ? 1 : 0.3), 0.7), h: barHeight,
        cells: count ? [{ offsetX: 0, w: Math.max(barWidth - (barWidth > 4 ? 1 : 0.3), 0.7), h: barHeight, fill, radius: 0 }] : [],
        hitBoxes: [{ shape: 'rect', x: 0, y: -height + barHeight, w: Math.max(barWidth, 1), h: height }],
        tooltip: { text: `Bucket ${i}: ${count} | Samples: ${samples[i].join(', ') || 'none'}`, color: theme.EDGE, anchorY: height - barHeight } });
    }
    const lineY = height - stats.mean / yMax * height;
    scene.connectors.push({ id: 'expected', route: 'straight', x1: 0, y1: lineY, x2: width, y2: lineY,
      color: '#AA00FF', lineWidth: 2, dashed: true, showHead: false });
    label('expected-label', `Expected: ${stats.mean.toFixed(1)}`, 8, Math.max(12, lineY - 7), 'left');
    return scene;
}

export const HashSceneCompiler: SceneCompiler<HashState, Record<string, never>, HashViewOptions, HashLayoutData> = {
  handlesInterpolation: true,
  compile(ctx) {
    const before = compileHistogram(ctx);
    if (!ctx.snapB) return before;
    const after = compileHistogram({ ...ctx, snapA: ctx.snapB, snapB: null });
    const scene = interpolateScenes(before, after, ctx.t);
    const old = new Map(before.records.map(record => [record.id, record]));
    for (const record of scene.records) {
      if (!record.id.startsWith('bucket:')) continue;
      const start = old.get(record.id)?.h ?? 0, end = record.h ?? 0;
      record.h = start + (end - start) * ctx.t;
      if (record.cells?.[0]) record.cells[0].h = record.h;
    }
    return scene;
  }
};
