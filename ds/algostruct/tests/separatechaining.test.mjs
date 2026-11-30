import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const domain = loadAlgoStruct([
  'apps/separatechaining/model.js', 'apps/separatechaining/view.js',
  'apps/separatechaining/adapter.js'
]).domains.separatechaining;
const html = fs.readFileSync(new URL('../../SeparateChaining.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const context = vm.createContext({ window: { addEventListener() {} } });
vm.runInContext(script.replace("window.addEventListener('DOMContentLoaded', () => app.init());",
  'globalThis.exports = { Node, SeparateChainingHashTable, Visualizer, setDark(dark) { COLORS = dark ? DARK_THEME : LIGHT_THEME; } };'), context);
const original = context.exports;
const plain = x => JSON.parse(JSON.stringify(x));

function run(api) {
  api.Node.nextId = 0;
  const model = new api.SeparateChainingHashTable(5, 0.75);
  const scenes = [];
  const record = (data, meta) => scenes.push({ tableData: data, meta });
  const results = [];
  for (const [method, key] of [
    ['insert', 'a'], ['insert', 'f'], ['insert', 'k'], ['search', 'f'],
    ['search', 'x'], ['insert', '3'], ['insert', 'cat'], ['insert', 'a'],
    ['delete', 'f'], ['delete', 'missing']
  ]) results.push(model[method](key, record));
  return { scenes, results, state: model.getSnapshotData(), history: model.history.length };
}

test('Separate Chaining matches original collision, search, delete and rehash traces', () => {
  const expected = run(original);
  const actual = run(domain);
  assert.deepEqual(plain(actual), plain(expected));
  assert.ok(actual.scenes.some(s => s.meta.phase === 'FLYING'));
  assert.ok(actual.scenes.some(s => s.meta.animation === 'slideUp'));
});

test('Separate Chaining preserves original camera and drawing at every rehash frame', () => {
  const scenes = run(domain).scenes;
  const source = Object.create(original.Visualizer.prototype);
  source.layout = new domain.Renderer(null, false, 1, false, null).layout;
  source.viewWidth = 1000;
  source.viewHeight = 700;
  function fakeContext() {
    const calls = [], values = { globalAlpha: 1 };
    const ctx = new Proxy(values, {
      get(target, prop) {
        if (prop === 'measureText') return text => ({ width: String(text).length * 7 });
        if (prop in target) return target[prop];
        return (...args) => calls.push([prop, ...args]);
      },
      set(target, prop, value) { target[prop] = value; calls.push(['set', prop, value]); return true; }
    });
    return { ctx, calls };
  }
  for (const scene of scenes) {
    const resolved = domain.layout.resolve({ state: scene.tableData, meta: scene.meta });
    assert.deepEqual(plain(resolved.bounds), { ...plain(source.getSnapshotBounds(scene)), hasNodes: true });
    source.camera = {};
    source.fitBoundsToScreen(resolved.bounds);
    const cam = domain.layout.fitCamera(resolved.bounds, 1000, 700);
    assert.deepEqual(cam, { scale: source.camera.targetScale, x: 500 - source.camera.targetX * cam.scale, y: 350 - source.camera.targetY * cam.scale });
    for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
      for (const dark of [false, true]) {
        original.setDark(dark);
        const expected = fakeContext();
        Object.assign(source, { ctx: expected.ctx, state: 'MORPH', morphProgress: progress, hoveredItem: null });
        source.drawScene(scene.tableData, scene.meta);
        const actual = fakeContext();
        const draw = new domain.Renderer(actual.ctx, dark, progress, true, null);
        draw.drawScene(scene.tableData, scene.meta);
        assert.deepEqual(plain(actual.calls), plain(expected.calls), `${scene.meta.text}, ${progress}, dark=${dark}`);
        const compiledContext = fakeContext();
        const compiled = domain.sceneCompiler.compile({
          snapA: { resolved }, snapB: { resolved }, rawMorphProgress: progress,
          theme: dark ? domain.themes.dark : domain.themes.light
        });
        compiled.drawWorld(compiledContext.ctx, cam, null);
        assert.deepEqual(plain(compiledContext.calls), plain(expected.calls), `${scene.meta.text}, compiled ${progress}, dark=${dark}`);
      }
    }
  }
});
