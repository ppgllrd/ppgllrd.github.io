import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const APP_SCRIPTS = [
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/sceneInterpolation.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'shared/js/families/linkedJavaCommon.js',
  'shared/js/families/linkedJavaPort.js',
  'apps/circulardoublelinkedlist/model.js',
  'apps/circulardoublelinkedlist/layout.js',
  'apps/circulardoublelinkedlist/adapter.js',
  'apps/circulardoublelinkedlist/descriptor.js'
];

function loadCircular() {
  const AlgoStruct = loadAlgoStruct(APP_SCRIPTS);
  return {
    AlgoStruct,
    domain: AlgoStruct.domains.circulardoublelinkedlist,
    themes: AlgoStruct.core.CORE_THEMES
  };
}

function assertCircularInvariants(model) {
  const items = model.state.items;
  const nodes = model.buildNodes(items);
  assert.equal(nodes.length, items.length);
  if (items.length === 0) return;

  if (items.length === 1) {
    assert.equal(nodes[0].prev, nodes[0].id, 'singleton prev must point to itself');
    assert.equal(nodes[0].next, nodes[0].id, 'singleton next must point to itself');
    return;
  }

  for (let i = 0; i < nodes.length; i++) {
    const expectedPrev = nodes[(i - 1 + nodes.length) % nodes.length].id;
    const expectedNext = nodes[(i + 1) % nodes.length].id;
    assert.equal(nodes[i].prev, expectedPrev, `node[${i}].prev must wrap circularly`);
    assert.equal(nodes[i].next, expectedNext, `node[${i}].next must wrap circularly`);
  }
}

function compileSnap(domain, theme, snapA, snapB = null, t = 0) {
  const resolve = snap => ({
    state: snap,
    resolved: domain.layout.resolve({ state: snap })
  });
  return domain.sceneCompiler.compile({
    snapA: resolve(snapA),
    snapB: snapB ? resolve(snapB) : null,
    t,
    theme,
    hoveredRecordId: null
  });
}

function assertFiniteCanvas(canvas, label) {
  assert.ok(canvas, `${label}: canvas should exist`);
  for (const r of canvas.records || []) {
    assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y), `${label}: record ${r.id} has finite coords`);
  }
  for (const c of canvas.connectors || []) {
    if (c.route === 'polyline') {
      assert.ok(Array.isArray(c.points) && c.points.length >= 2, `${label}: polyline ${c.id} has >= 2 points`);
      for (const p of c.points) {
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${label}: polyline ${c.id} point finite`);
      }
    } else {
      assert.ok(
        Number.isFinite(c.x1) && Number.isFinite(c.y1) && Number.isFinite(c.x2) && Number.isFinite(c.y2),
        `${label}: connector ${c.id} has finite coords`
      );
    }
  }
}

test('circular doubly linked list maintains circular invariants across append, prepend, insert, get, set, del, iterate, and clear', () => {
  const { domain } = loadCircular();
  const model = new domain.CircularDoubleLinkedListModel();
  const rec = () => new domain.SnapshotRecorder(model.state);

  assertCircularInvariants(model);

  // Empty iterate returns []
  const emptyRec = rec();
  assert.deepEqual([...model.iterate(emptyRec)], []);

  // Append 0 -> 1 (self-loop)
  model.append(10, rec());
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], [10]);
  assertCircularInvariants(model);

  // Prepend 1 -> 2
  model.prepend(5, rec());
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], [5, 10]);
  assertCircularInvariants(model);

  // Append 2 -> 3
  model.append(20, rec());
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], [5, 10, 20]);
  assertCircularInvariants(model);

  // Insert middle 3 -> 4
  model.insert(2, 15, rec());
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], [5, 10, 15, 20]);
  assertCircularInvariants(model);

  // Get & Set (ends + middle)
  assert.equal(model.get(0, rec()), 5);
  assert.equal(model.get(2, rec()), 15);
  assert.equal(model.get(3, rec()), 20);
  model.set(1, 11, rec());
  model.set(3, 25, rec());
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], [5, 11, 15, 25]);
  assertCircularInvariants(model);

  // Iterate visits exactly size elements in order and terminates
  const iterOut = model.iterate(rec());
  assert.deepEqual([...iterOut], [5, 11, 15, 25]);

  // Delete middle
  assert.equal(model.del(1, rec()), 11);
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], [5, 15, 25]);
  assertCircularInvariants(model);

  // Delete first (3 -> 2)
  assert.equal(model.del(0, rec()), 5);
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], [15, 25]);
  assertCircularInvariants(model);

  // Delete first (2 -> 1, collapses back to self-loop)
  assert.equal(model.del(0, rec()), 15);
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], [25]);
  assertCircularInvariants(model);

  // Delete last remaining node (1 -> 0)
  assert.equal(model.del(0, rec()), 25);
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], []);
  assertCircularInvariants(model);

  // Repopulate and clear
  model.append(1, rec());
  model.append(2, rec());
  model.append(3, rec());
  model.clear(rec());
  assert.deepEqual([...domain.CircularDoubleListUtils.toArray(model.state)], []);
  assertCircularInvariants(model);
});

test('scene compiler emits wrap-around and self-loop polylines with finite coords in light and dark themes and during interpolation', () => {
  const { domain, themes } = loadCircular();
  const model = new domain.CircularDoubleLinkedListModel();

  const makeSnap = () => {
    const r = new domain.SnapshotRecorder(model.state);
    const nodes = model.buildNodes();
    const firstId = model.state.items[0]?.id ?? null;
    const lastId = model.state.items.at(-1)?.id ?? null;
    r.emit('Visualization only: state.', nodes, { size: nodes.length, firstId, lastId });
    return r.snapshots.at(-1);
  };

  for (const mode of ['light', 'dark']) {
    const theme = themes[mode];
    const m = new domain.CircularDoubleLinkedListModel();
    const snapFor = () => {
      const r = new domain.SnapshotRecorder(m.state);
      const nodes = m.buildNodes();
      r.emit('Visualization only: state.', nodes, {
        size: nodes.length,
        firstId: m.state.items[0]?.id ?? null,
        lastId: m.state.items.at(-1)?.id ?? null
      });
      return r.snapshots.at(-1);
    };

    // Empty (0)
    assertFiniteCanvas(compileSnap(domain, theme, snapFor()), `empty-${mode}`);

    // Singleton (1) — both next and prev are self-loop polylines
    m.append(42, new domain.SnapshotRecorder(m.state));
    const singleSnap = snapFor();
    const singleCanvas = compileSnap(domain, theme, singleSnap);
    assertFiniteCanvas(singleCanvas, `singleton-${mode}`);
    const singleId = m.state.items[0].id;
    const singleNext = singleCanvas.connectors.find(c => c.id === `node:${singleId}:next`);
    const singlePrev = singleCanvas.connectors.find(c => c.id === `node:${singleId}:prev`);
    assert.equal(singleNext?.route, 'polyline', 'singleton next should be a wrap/self-loop polyline');
    assert.equal(singlePrev?.route, 'polyline', 'singleton prev should be a wrap/self-loop polyline');

    // 3 nodes — last.next -> first and first.prev -> last are wrap-around polylines
    m.append(55, new domain.SnapshotRecorder(m.state));
    const rec3 = new domain.SnapshotRecorder(m.state);
    m.append(77, rec3);
    const multiSnap = snapFor();
    const multiCanvas = compileSnap(domain, theme, multiSnap);
    assertFiniteCanvas(multiCanvas, `multi-${mode}`);
    const firstId = m.state.items[0].id;
    const lastId = m.state.items.at(-1).id;
    assert.equal(multiCanvas.connectors.find(c => c.id === `node:${lastId}:next`)?.route, 'polyline');
    assert.equal(multiCanvas.connectors.find(c => c.id === `node:${firstId}:prev`)?.route, 'polyline');
    assert.equal(multiCanvas.records.find(r => r.id === 'struct:first') != null, true, 'struct:first must exist');
    assert.equal(multiCanvas.records.find(r => r.id === 'struct:size') != null, true, 'struct:size must exist');
    assert.equal(multiCanvas.records.find(r => r.id === 'struct:last'), undefined, 'struct:last must be removed');
    assert.equal(multiCanvas.connectors.find(c => c.id === 'struct:last:arrow'), undefined, 'struct:last:arrow must be removed');

    // Interpolation across every recorded step in append
    for (let i = 0; i < rec3.snapshots.length - 1; i++) {
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const c = compileSnap(domain, theme, rec3.snapshots[i], rec3.snapshots[i + 1], t);
        assertFiniteCanvas(c, `interp-${mode}-${i}-${t}`);
      }
    }
  }

  // Backward traversal starts at list.first.previous when index >= size / 2
  const btModel = new domain.CircularDoubleLinkedListModel();
  for (const v of [10, 20, 30, 40, 50]) {
    btModel.append(v, new domain.SnapshotRecorder(btModel.state));
  }
  const btRec = new domain.SnapshotRecorder(btModel.state);
  assert.equal(btModel.get(3, btRec), 40);
  const btFirstId = btModel.state.items[0].id;
  const btLastId = btModel.state.items[4].id;
  const initFromTail = btRec.snapshots.find(
    s =>
      (s.greenStruct || []).includes('first') &&
      (s.greenPrev || []).includes(btFirstId) &&
      (s.ptrs || []).some(p => p.label === 'current' && p.target === btLastId)
  );
  assert.ok(initFromTail, 'backward traversal must initialize current from list.first.previous to tail node');

  // Delete 2 -> 1 transition also produces valid finite scenes
  model.append(10, new domain.SnapshotRecorder(model.state));
  model.append(20, new domain.SnapshotRecorder(model.state));
  const delRec = new domain.SnapshotRecorder(model.state);
  model.del(0, delRec);
  for (let i = 0; i < delRec.snapshots.length - 1; i++) {
    assertFiniteCanvas(compileSnap(domain, themes.dark, delRec.snapshots[i], delRec.snapshots[i + 1], 0.5), `del-${i}`);
  }
  assertFiniteCanvas(compileSnap(domain, themes.light, makeSnap()), 'after-del');
});

test('circulardoublelinkedlist files contain zero hardcoded hex/rgb color literals', () => {
  const dir = path.join(ROOT_DIR, 'apps', 'circulardoublelinkedlist');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
  const hexRe = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(/;
  for (const file of files) {
    const content = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.equal(hexRe.test(content), false, `${file} must not contain hardcoded color literals`);
  }
});
