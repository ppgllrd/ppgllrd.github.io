import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/sortedlinkedset/view.js', 'apps/sortedlinkedset/model.js',
  'apps/sortedlinkedset/layout.js', 'apps/sortedlinkedset/adapter.js',
  'apps/sortedlinkedset/descriptor.js', 'apps/sortedlinkedset/app.js'
]);
const domain = AlgoStruct.domains.sortedlinkedset;
const source = fs.readFileSync(new URL('../../SortedLinkedSet.html', import.meta.url), 'utf8');

function original(state) {
  const constants = source.slice(source.indexOf('            const LIGHT_THEME = {'), source.indexOf('            class VisualizationEngine {'));
  const app = source.slice(source.indexOf('            function relink(nodes) {'), source.indexOf("            window.addEventListener('DOMContentLoaded'"));
  const inputs = { val: { value: '' }, other: { value: '' }, chkInstant: { checked: false } };
  const context = vm.createContext({ window: {}, document: { getElementById: id => inputs[id] } });
  const result = vm.runInContext(`${constants}\n${app}\n({ app, setNextId(n) { nextId = n; }, getNextId() { return nextId; } })`, context);
  result.setNextId(state.nextId);
  result.app.values = [...state.values];
  result.app.ids = [...state.ids];
  result.app.history = [];
  result.app.viz = {
    base: () => ({ x: 380, y: 170, up: 15 }),
    enqueue: scenes => { result.scenes = scenes; }
  };
  result.app.isBusy = () => false;
  result.app.updateSetInfo = () => {};
  result.app.updateUI = () => {};
  result.app.addLog = text => { result.log = text; };
  result.app.showInputError = (id, message) => { result.error = { id, message }; };
  result.inputs = inputs;
  return result;
}

function plain(value) { return JSON.parse(JSON.stringify(value)); }

test('all SortedLinkedSet operations preserve original steps, coordinates and results', () => {
  for (const [initial, method, input, other, arg] of [
    [[], 'insert', '5, 2, 5, 9'],
    [[2, 5, 9], 'insert', '1, 7, 9, 12'],
    [[2, 5, 9], 'del', '2, 9, 7'],
    [[], 'del', '4'],
    [[2, 5, 9], 'contains', '5'],
    [[2, 5, 9], 'contains', '8'],
    [[], 'contains', '8'],
    [[2, 5, 9], 'iterate'],
    [[], 'iterate'],
    [[2, 5, 9], 'clear'],
    [[], 'clear'],
    [[2, 5, 9], 'setOperation', '', '1, 5, 12', 'Union'],
    [[2, 5, 9], 'setOperation', '', '1, 5, 12', 'Intersection'],
    [[2, 5, 9], 'setOperation', '', '1, 5, 12', 'Difference'],
    [[], 'setOperation', '', '', 'Union'],
    [[2, 5, 9], 'setOperation', '', '', 'Difference']
  ]) {
    const state = { values: initial, ids: initial.map((_, i) => i), nextId: 50 };
    const port = domain.createModel(state);
    const orig = original(state);
    port.input = orig.inputs.val.value = input || '';
    port.other = orig.inputs.other.value = other || '';
    if (arg === undefined) { port[method](); orig.app[method](); }
    else { port[method](arg); orig.app[method](arg); }
    const actual = port.result();
    assert.deepEqual(plain(actual.scenes), plain(orig.scenes), `${method} snapshots`);
    assert.deepEqual(plain(actual.state), plain({ values: orig.app.values, ids: orig.app.ids, nextId: orig.getNextId() }), `${method} state`);
    assert.equal(actual.log, orig.log ?? null, `${method} log`);
    assert.equal(port.input, orig.inputs.val.value, `${method} input`);
    assert.equal(actual.changed, orig.app.history.length > 0, `${method} history`);
  }
});

test('invalid input preserves state and exposes the original validation message', () => {
  const state = { values: [2], ids: [0], nextId: 1 };
  for (const [method, input, other, arg] of [
    ['insert', '2, nope'], ['contains', '1, 2'], ['del', '100000'],
    ['setOperation', '', '1, nope', 'Union']
  ]) {
    const port = domain.createModel(state);
    const orig = original(state);
    port.input = orig.inputs.val.value = input;
    port.other = orig.inputs.other.value = other || '';
    if (arg === undefined) { port[method](); orig.app[method](); }
    else { port[method](arg); orig.app[method](arg); }
    assert.deepEqual(plain(port.result().error), plain(orig.error));
    assert.deepEqual(plain(port.result().state), state);
    assert.equal(port.result().changed, false);
  }
});

test('compiler preserves layered objects and original interpolation and camera bounds', () => {
  const model = domain.createModel({ values: [2, 5], ids: [0, 1], nextId: 2 });
  model.input = '3';
  model.insert();
  const first = model.scenes.findIndex(s => s.finder && s.nodes.length === 2);
  const scenes = model.scenes.slice(first, first + 2);
  const resolved = scenes.map(scene => ({ resolved: domain.layout.resolve({ meta: scene }) }));
  const theme = domain.themes.light;
  const compiled = domain.sceneCompiler.compile({ snapA: resolved[0], snapB: resolved[1], t: 0.5, theme });
  assert.ok(compiled.records.length > 0);
  assert.equal(compiled.hideGrid, true);
  assert.deepEqual(resolved[0].resolved.bounds, { ...domain.createView().scene(scenes[0]).bounds, hasNodes: true });
  const camera = domain.layout.fitCamera(resolved[0].resolved.bounds, 1000, 700);
  assert.ok(camera.scale > 0 && camera.scale <= 1.25);
});
