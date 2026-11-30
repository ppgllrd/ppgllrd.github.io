import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/core/cListPort.js',
  'apps/clinkedlist/model.js', 'apps/clinkedlist/view.js', 'apps/clinkedlist/adapter.js',
  'apps/carraylist/model.js', 'apps/carraylist/view.js', 'apps/carraylist/adapter.js'
]);
const plain = value => JSON.parse(JSON.stringify(value));

function original(file, exports) {
  const html = fs.readFileSync(new URL(`../../c/${file}.html`, import.meta.url), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const context = vm.createContext({ window: { addEventListener() {} }, performance: { now: () => 1000 } });
  vm.runInContext(script.replace(
    "window.addEventListener('DOMContentLoaded', () => app.init());",
    `globalThis.exports = { ${exports}, SnapshotRecorder, Visualizer, THEMES };`
  ), context);
  return context.exports;
}

const cases = [
  {
    name: 'C LinkedList', domain: AlgoStruct.domains.clinkedlist,
    source: original('LinkedList', 'ListNode, LinkedList'),
    prepare(api, vals) {
      api.ListNode.nextId = 0;
      const model = new api.LinkedList();
      model.items = Object.freeze(vals.map(v => new api.ListNode(v)));
      return model;
    },
    state: model => model.items,
    operations: [
      ['append', [8]], ['prepend', [8]], ['insert', [0, 8]], ['insert', [1, 8]],
      ['insert', [3, 8]], ['get', [1]], ['set', [1, 8]],
      ['deleteAt', [0]], ['deleteAt', [1]], ['deleteAt', [2]], ['clear', []]
    ]
  },
  {
    name: 'C ArrayList', domain: AlgoStruct.domains.carraylist,
    source: original('ArrayList', 'ArrayListState, ArrayListModel'),
    prepare(api, vals) {
      const model = new api.ArrayListModel(3);
      model.state = new api.ArrayListState(vals, 3);
      return model;
    },
    state: model => model.state,
    operations: [
      ['append', [8]], ['insert', [0, 8]], ['insert', [1, 8]], ['insert', [3, 8]],
      ['get', [1]], ['set', [1, 8]], ['deleteAt', [0]], ['deleteAt', [1]], ['deleteAt', [2]], ['clear', []]
    ]
  }
];

for (const c of cases) {
  test(`${c.name} preserves operations, states and original snapshots`, () => {
    for (const [method, args] of c.operations) {
      const source = c.prepare(c.source, [2, 4, 6]);
      const port = c.prepare(c.domain, [2, 4, 6]);
      const sr = new c.source.SnapshotRecorder(c.state(source));
      const pr = new c.domain.SnapshotRecorder(c.state(port));
      const expected = source[method](...args, sr);
      const actual = port[method](...args, pr);
      assert.deepEqual(plain(pr.snapshots), plain(sr.snapshots), `${method}: snapshots`);
      assert.deepEqual(plain(c.state(port)), plain(c.state(source)), `${method}: state`);
      assert.deepEqual(plain(actual ?? null), plain(expected ?? null), `${method}: result`);
    }
    for (const [method, args] of [['append', [8]], ['clear', []], ['insert', [0, 8]]]) {
      const source = c.prepare(c.source, []);
      const port = c.prepare(c.domain, []);
      const sr = new c.source.SnapshotRecorder(c.state(source));
      const pr = new c.domain.SnapshotRecorder(c.state(port));
      source[method](...args, sr);
      port[method](...args, pr);
      assert.deepEqual(plain(pr.snapshots), plain(sr.snapshots), `${method} empty: snapshots`);
    }
  });

  test(`${c.name} preserves camera, interpolation and drawing in both themes`, () => {
    const savedPerformance = globalThis.performance;
    globalThis.performance = { now: () => 1000 };
    try {
      function canvasContext() {
        const calls = [];
        const values = { globalAlpha: 1 };
        return {
          calls,
          ctx: new Proxy(values, {
            get(target, prop) {
              if (prop === 'measureText') return text => ({ width: String(text).length * 7 });
              if (prop in target) return target[prop];
              return (...args) => calls.push([prop, ...args]);
            },
            set(target, prop, value) {
              target[prop] = value;
              calls.push(['set', prop, value]);
              return true;
            }
          })
        };
      }

      for (const [method, args] of c.operations) {
        const model = c.prepare(c.domain, [2, 4, 6]);
        const recorder = new c.domain.SnapshotRecorder(c.state(model));
        model[method](...args, recorder);
        const source = Object.create(c.source.Visualizer.prototype);
        source.cell = c.name === 'C ArrayList' ? c.domain.VISUAL.cell : c.domain.VISUAL.node.cell;
        source.nodeW = c.domain.VISUAL.node?.width;
        source.viewWidth = 1000;
        source.viewHeight = 700;
        const resolved = recorder.snapshots.map(scene => {
          const raw = plain(scene);
          if (source.layoutScene) source.layoutScene(raw);
          const out = c.domain.layout.resolve({ meta: scene });
          assert.deepEqual(plain(out.scene), raw, `${method}: layout`);
          assert.deepEqual(plain(out.bounds), { ...plain(source.getSceneBounds(raw)), hasNodes: true });
          source.camera = {};
          source.fitBoundsToScreen(out.bounds);
          assert.deepEqual(c.domain.layout.fitCamera(out.bounds, 1000, 700), {
            scale: source.camera.targetScale, x: source.camera.targetX, y: source.camera.targetY
          });
          return out;
        });
        const renderer = new c.domain.Renderer(null, null, c.domain.THEMES.light);
        for (let i = 0; i < resolved.length; i++) {
          const a = resolved[i].scene;
          const b = resolved[i + 1]?.scene;
          for (const t of b ? [0, 0.5, 1] : [0]) {
            const scene = b ? renderer.interp(a, b, t) : a;
            if (b) assert.deepEqual(plain(scene), plain(source.interp(a, b, t)), `${method} frame ${i}: interpolation`);
            for (const theme of ['light', 'dark']) {
              const elements = scene.cells || scene.nodes || [];
              const hovered = elements[0] || null;
              const camera = { scale: 0.8, x: 20, y: 30 };
              const sourceCtx = canvasContext();
              Object.assign(source, {
                ctx: sourceCtx.ctx, camera, theme: c.source.THEMES[theme],
                hoveredCell: hovered, hoveredNode: hovered
              });
              source.renderScene(scene);
              const portCtx = canvasContext();
              const compiled = c.domain.sceneCompiler.compile({
                snapA: { resolved: resolved[i] },
                snapB: b ? { resolved: resolved[i + 1] } : null,
                t, theme: c.domain.themes[theme]
              });
              compiled.drawWorld(portCtx.ctx, camera, hovered ? String(hovered.id) : null);
              assert.deepEqual(plain(portCtx.calls), plain(sourceCtx.calls), `${method} frame ${i}: ${theme} drawing`);
            }
          }
        }
      }
    } finally {
      globalThis.performance = savedPerformance;
    }
  });
}
