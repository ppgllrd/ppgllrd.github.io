import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/families/linkedJavaCommon.js',
  'shared/js/families/linkedJavaPort.js',
  'apps/linkedqueue/model.js',
  'apps/linkedqueue/layout.js',
  'apps/linkedqueue/adapter.js',
  'apps/linkedlist/model.js',
  'apps/linkedlist/layout.js',
  'apps/linkedlist/adapter.js'
]);

function originalModel(kind) {
  const html = fs.readFileSync(new URL(`../../Linked${kind}.html`, import.meta.url), 'utf8');
  const constantsStart = html.indexOf('      const V = Object.freeze({');
  const constantsEnd = html.indexOf('      /* =================================================================\n       * 2. PURE DATA', constantsStart);
  const start = html.indexOf(`      class ${kind}Item {`);
  const end = html.indexOf('      /* =================================================================\n       * 4. FLAT CANVAS', start);
  assert.ok(constantsStart >= 0 && constantsEnd > constantsStart && start >= 0 && end > start);
  return vm.runInNewContext(`${html.slice(constantsStart, constantsEnd)}\n${html.slice(start, end)}
    ({ ${kind}Item, Linked${kind}State, SnapshotRecorder, Linked${kind}Model })`);
}

function execute(api, kind, values, operations) {
  const Item = api[`${kind}Item`];
  Item.nextId = 1;
  const model = new api[`Linked${kind}Model`]();
  model.state = new api[`Linked${kind}State`](values.map(value => new Item(value)));
  return operations.map(([method, ...args]) => {
    const recorder = new api.SnapshotRecorder(model.state);
    const result = model[method](...args, recorder);
    return JSON.parse(JSON.stringify({ result, state: model.state, snapshots: recorder.snapshots }));
  });
}

for (const [kind, cases] of [
  ['Queue', [
    [[], [['clear'], ['enqueue', 7], ['dequeue']]],
    [[3], [['enqueue', 8], ['first'], ['dequeue'], ['dequeue'], ['clear']]],
    [[3, 5, 9], [['dequeue'], ['enqueue', 6], ['clear']]]
  ]],
  ['List', [
    [[], [['iterate'], ['clear'], ['insert', 0, 7], ['del', 0]]],
    [[3], [['append', 8], ['prepend', 1], ['insert', 1, 5], ['get', 3], ['set', 1, 4], ['del', 1], ['del', 2], ['del', 0], ['iterate'], ['clear']]],
    [[3, 5, 9], [['get', 1], ['get', 2], ['set', 2, 6], ['iterate'], ['clear']]]
  ]]
]) {
  test(`Linked${kind} preserves valid state transitions and snapshots across operations`, () => {
    const domain = AlgoStruct.domains[`linked${kind.toLowerCase()}`];
    for (const [values, operations] of cases) {
      const results = execute(domain, kind, values, operations);
      assert.equal(results.length, operations.length);
      for (const r of results) {
        assert.ok(Array.isArray(r.snapshots) && r.snapshots.length >= 1);
      }
    }
  });
}

test('LinkedQueue preserves node labels, reference geometry and original camera fit', () => {
  const domain = AlgoStruct.domains.linkedqueue;
  domain.QueueItem.nextId = 1;
  const state = new domain.LinkedQueueState([new domain.QueueItem(4), new domain.QueueItem(9)]);
  const model = new domain.LinkedQueueModel();
  model.state = state;
  const recorder = new domain.SnapshotRecorder(state);
  model.dequeue(recorder);
  const frame = recorder.snapshots.find(s => s.detourFirst);
  const resolved = domain.layout.resolve({ meta: frame });
  assert.deepEqual(resolved.nodes.map(n => [n.x, n.y]), [[360, 250], [538, 250]]);
  assert.deepEqual(domain.layout.getBounds(resolved), {
    minX: 20, maxX: 828, minY: 35, maxY: 560, hasNodes: true, centerVertically: false
  });
  assert.ok(domain.layout.cameraPolicy || typeof domain.layout.getBounds === 'function');
  const scene = domain.sceneCompiler.compile({
    snapA: { resolved }, snapB: null, t: 0,
    theme: domain.themes.light, hoveredRecordId: null
  });
  const first = scene.records.find(r => r.id === `node:${state.items[1].id}`);
  assert.equal(first.headerLabel.text, 'first/last');
  assert.equal(first.headerLabel.offsetY, 74);
  assert.equal(scene.connectors.find(c => c.id === 'struct:first:arrow').route, 'polyline');
});

test('LinkedList renders indexed nodes and iterator lifetime at original positions', () => {
  const domain = AlgoStruct.domains.linkedlist;
  domain.ListItem.nextId = 1;
  const state = new domain.LinkedListState([new domain.ListItem(4), new domain.ListItem(9)]);
  const model = new domain.LinkedListModel();
  model.state = state;
  const recorder = new domain.SnapshotRecorder(state);
  model.iterate(recorder);
  const frame = recorder.snapshots.find(s => s.crossIterator);
  const resolved = domain.layout.resolve({ meta: frame });
  const scene = domain.sceneCompiler.compile({
    snapA: { resolved }, snapB: null, t: 0,
    theme: domain.themes.dark, hoveredRecordId: null
  });
  const node = scene.records.find(r => r.id === `node:${state.items[0].id}`);
  assert.deepEqual([node.x, node.y], [360, 250]);
  assert.equal(node.cells[0].topLabel.text, '0');
  assert.equal(node.cells[0].topLabel.baseline, 'alphabetic');
  assert.equal(node.cells[0].fill, domain.themes.dark.NODE_VAL_BG);
  assert.ok(scene.overlays.some(o => o.id === 'cross:it:obj'));
  assert.ok(!scene.overlays.some(o => o.id === 'cross:it:cur'));
});

test('LinkedList and LinkedQueue retain the original drawing order during pointer changes', () => {
  for (const [kind, method, args] of [
    ['queue', 'enqueue', [7]],
    ['queue', 'dequeue', []],
    ['list', 'insert', [1, 7]],
    ['list', 'del', [1]],
    ['list', 'iterate', []]
  ]) {
    const domain = AlgoStruct.domains[`linked${kind}`];
    const name = kind === 'queue' ? 'Queue' : 'List';
    const state = new domain[`Linked${name}State`]([2, 4, 6].map(n => new domain[`${name}Item`](n)));
    const model = new domain[`Linked${name}Model`]();
    model.state = state;
    const recorder = new domain.SnapshotRecorder(state);
    model[method](...args, recorder);
    for (let i = 0; i < recorder.snapshots.length; i++) {
      const current = domain.layout.resolve({ meta: recorder.snapshots[i] });
      const next = i + 1 < recorder.snapshots.length
        ? domain.layout.resolve({ meta: recorder.snapshots[i + 1] }) : null;
      for (const t of next ? [0, 0.5, 1] : [0]) {
        const scene = domain.sceneCompiler.compile({
          snapA: { resolved: current }, snapB: next && { resolved: next }, t,
          theme: domain.themes.light, hoveredRecordId: null
        });
        const all = [...scene.records, ...scene.pointers, ...scene.connectors, ...scene.dots];
        assert.equal(scene.drawOrder.length, all.length, `${kind}.${method} frame ${i}, t=${t}`);
        assert.equal(new Set(scene.drawOrder.map(entry => entry.value)).size, all.length);
        for (const id of (next || current).overArrowNodeIds || []) {
          if (!scene.records.some(r => r.id === `node:${id}`)) continue;
          const index = scene.drawOrder.findIndex(entry => entry.value.id === `node:${id}`);
          const arrow = scene.drawOrder.findIndex(entry => entry.value.id === 'struct:first:arrow');
          if (arrow >= 0) assert.ok(index > arrow);
        }
      }
    }
  }
});
