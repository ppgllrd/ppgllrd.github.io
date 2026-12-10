import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/families/linkedJavaCommon.js',
  'apps/linkedstack/model.js',
  'apps/linkedstack/layout.js',
  'apps/linkedstack/adapter.js',
  'apps/linkedstack/descriptor.js',
  'apps/linkedstack/app.js'
]);
const stack = AlgoStruct.domains.linkedstack;

function originalModel() {
  const html = fs.readFileSync(new URL('../../LinkedStack.html', import.meta.url), 'utf8');
  const start = html.indexOf('      class StackItem {');
  const end = html.indexOf('      /* =================================================================\n       * 4. FLAT CANVAS', start);
  assert.ok(start >= 0 && end > start);
  const context = vm.createContext({ V: AlgoStruct.core.linkedJava.V, UNINITIALIZED: AlgoStruct.core.linkedJava.UNINITIALIZED });
  return vm.runInContext(`${html.slice(start, end)}\n({ StackItem, LinkedStackState, SnapshotRecorder, LinkedStackModel })`, context);
}

function execute(api, values, operations) {
  api.StackItem.nextId = 1;
  const model = new api.LinkedStackModel();
  model.state = new api.LinkedStackState(values.map(v => new api.StackItem(v)));
  return operations.map(([method, ...args]) => {
    const recorder = new api.SnapshotRecorder(model.state);
    const result = model[method](...args, recorder);
    return JSON.parse(JSON.stringify({ result, state: model.state, snapshots: recorder.snapshots }));
  });
}

test('LinkedStack preserves original operation snapshots, coordinates and state transitions', () => {
  const original = originalModel();
  for (const [values, operations] of [
    [[], [['pop'], ['getTop'], ['clear'], ['push', 7], ['pop']]],
    [[3], [['push', 8], ['getTop'], ['pop'], ['pop'], ['clear']]],
    [[3, 5, 9], [['getTop'], ['pop'], ['push', 6], ['clear']]]
  ]) {
    assert.deepEqual(execute(stack, values, operations), execute(original, values, operations));
  }
});

test('LinkedStack compiles source positions, references and role labels', () => {
  stack.StackItem.nextId = 1;
  const state = new stack.LinkedStackState([new stack.StackItem(4), new stack.StackItem(9)]);
  const model = new stack.LinkedStackModel();
  model.state = state;
  const rec = new stack.SnapshotRecorder(state);
  model.pop(rec);
  const frame = rec.snapshots.find(s => s.detourTop);
  const resolved = stack.layout.resolve({ meta: frame });
  assert.deepEqual(resolved.nodes.map(n => [n.x, n.y]), [[360, 250], [540, 250]]);
  assert.deepEqual(stack.layout.getBounds(resolved), {
    minX: 20, maxX: 830, minY: 20, maxY: 560, hasNodes: true, centerVertically: false
  });
  const scene = stack.sceneCompiler.compile({
    snapA: { resolved }, snapB: null, t: 0,
    theme: AlgoStruct.core.CORE_THEMES.light, hoveredRecordId: null
  });
  assert.equal(scene.records.find(r => r.id === `node:${state.items[1].id}`).headerLabel.text, 'top-bottom');
  assert.equal(scene.connectors.find(c => c.id === 'struct:top:arrow').route, 'polyline');
});
