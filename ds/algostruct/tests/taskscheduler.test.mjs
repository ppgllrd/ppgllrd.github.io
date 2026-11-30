import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const domain = loadAlgoStruct([
  'apps/taskscheduler/model.js', 'apps/taskscheduler/view.js', 'apps/taskscheduler/adapter.js'
]).domains.taskscheduler;
const html = fs.readFileSync(new URL('../../c/TaskScheduler.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const context = vm.createContext({ window: { addEventListener() {} }, performance: { now: () => 1000 } });
vm.runInContext(script.replace(
  "window.addEventListener('DOMContentLoaded', () => app.init());",
  'globalThis.exports = { TaskNode, SchedulerState, SchedulerModel, SnapshotRecorder, Visualizer, THEMES };'
), context);
const original = context.exports;
const plain = value => JSON.parse(JSON.stringify(value));

function prepare(api, count) {
  api.TaskNode.nextUid = 1;
  const items = [
    new api.TaskNode(1, 'cmd', 2),
    new api.TaskNode(2, 'excel', 1),
    new api.TaskNode(3, 'twitter', 3)
  ].slice(0, count);
  const model = new api.SchedulerModel();
  model.state = new api.SchedulerState(items);
  return model;
}

test('scheduler operations preserve original states, steps and coordinates', () => {
  for (const count of [0, 1, 3]) {
    for (const [method, args] of [
      ['enqueue', [4, 'python', 5]], ['first', []], ['dequeue', []], ['size', []],
      ['printScheduler', []], ['runFirst', []], ['clear', []]
    ]) {
      const source = prepare(original, count);
      const port = prepare(domain, count);
      const sr = new original.SnapshotRecorder(source.state);
      const pr = new domain.SnapshotRecorder(port.state);
      const expected = source[method](...args, sr);
      const actual = port[method](...args, pr);
      assert.deepEqual(plain(pr.snapshots), plain(sr.snapshots), `${method}, ${count} tasks: snapshots`);
      assert.deepEqual(plain(port.state), plain(source.state), `${method}, ${count} tasks: state`);
      assert.deepEqual(plain(actual ?? null), plain(expected ?? null), `${method}, ${count} tasks: result`);
    }
  }
});

test('bounds and interpolation match the original through pointer transitions', () => {
  const model = prepare(domain, 3);
  const recorder = new domain.SnapshotRecorder(model.state);
  model.dequeue(recorder);
  const source = Object.create(original.Visualizer.prototype);
  const renderer = new domain.SchedulerRenderer(null, null, domain.THEMES.light);
  const scenes = recorder.snapshots.map(scene => {
    const raw = plain(scene);
    source.layoutScene(raw);
    const resolved = domain.layout.resolve({ meta: scene });
    assert.deepEqual(plain(resolved.scene), raw);
    assert.deepEqual(plain(resolved.bounds), { ...plain(source.getSceneBounds(raw)), hasNodes: true });
    return raw;
  });
  for (let i = 0; i + 1 < scenes.length; i++) {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      assert.deepEqual(plain(renderer.interpolate(scenes[i], scenes[i + 1], t)),
        plain(source.interpolate(scenes[i], scenes[i + 1], t)), `transition ${i}, t=${t}`);
    }
  }
  const camera = domain.layout.fitCamera({ minX: 20, minY: 20, maxX: 780, maxY: 500 }, 1000, 700);
  source.viewWidth = 1000;
  source.viewHeight = 700;
  source.camera = {};
  source.fitBoundsToScreen({ minX: 20, minY: 20, maxX: 780, maxY: 500 });
  assert.deepEqual(camera, { scale: source.camera.targetScale, x: source.camera.targetX, y: source.camera.targetY });
});

test('drawing order, overlays and hovered nodes match the original', () => {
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

    for (const [method, args] of [['enqueue', [4, 'python', 5]], ['first', []], ['dequeue', []], ['runFirst', []], ['clear', []]]) {
      const model = prepare(domain, 3);
      const recorder = new domain.SnapshotRecorder(model.state);
      model[method](...args, recorder);
      for (const theme of ['light', 'dark']) {
        for (let i = 0; i < recorder.snapshots.length; i++) {
          const a = domain.layout.resolve({ meta: recorder.snapshots[i] });
          const b = i + 1 < recorder.snapshots.length ? domain.layout.resolve({ meta: recorder.snapshots[i + 1] }) : null;
          const t = b ? 0.5 : 0;
          const camera = { scale: 0.8, x: 20, y: 30 };
          const scene = b ? new domain.SchedulerRenderer(null, null, domain.THEMES[theme]).interpolate(a.scene, b.scene, t) : a.scene;
          const hovered = scene.nodes?.[0] || null;
          const sourceCtx = canvasContext();
          const source = Object.create(original.Visualizer.prototype);
          Object.assign(source, {
            canvas: { width: 1000, height: 700 }, ctx: sourceCtx.ctx, camera, dpr: 1,
            theme: original.THEMES[theme], hoveredNode: hovered,
            currentScene: () => scene, drawDotGrid() {}
          });
          source.draw();
          const transforms = sourceCtx.calls.map((call, index) => call[0] === 'setTransform' ? index : -1).filter(index => index >= 0);
          const expected = sourceCtx.calls.slice(transforms[2] + 1, -1);
          const portCtx = canvasContext();
          const compiled = domain.sceneCompiler.compile({ snapA: { resolved: a }, snapB: b && { resolved: b }, t, theme: domain.themes[theme] });
          compiled.drawWorld(portCtx.ctx, camera, hovered ? String(hovered.uid) : null);
          assert.deepEqual(plain(portCtx.calls), plain(expected), `${method} frame ${i}, ${theme}`);
        }
      }
    }
  } finally {
    globalThis.performance = savedPerformance;
  }
});
