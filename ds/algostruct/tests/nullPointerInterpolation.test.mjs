import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/families/linkedJavaCommon.js',
  'shared/js/families/linkedJavaPort.js',
  'shared/js/families/arrayCommon.js',
  'apps/playlist/model.js',
  'apps/playlist/layout.js',
  'apps/playlist/adapter.js',
  'apps/singly/model.js',
  'apps/singly/layout.js',
  'apps/singly/adapter.js',
  'apps/clinkedlist/model.js',
  'apps/clinkedlist/layout.js',
  'apps/clinkedlist/adapter.js',
  'apps/sortedlinkedset/model.js',
  'apps/sortedlinkedset/layout.js',
  'apps/sortedlinkedset/adapter.js',
  'apps/linkedlist/model.js',
  'apps/linkedlist/layout.js',
  'apps/linkedlist/adapter.js',
  'apps/linkedstack/model.js',
  'apps/linkedstack/layout.js',
  'apps/linkedstack/adapter.js',
  'apps/linkedqueue/model.js',
  'apps/linkedqueue/layout.js',
  'apps/linkedqueue/adapter.js',
  'apps/taskscheduler/model.js',
  'apps/taskscheduler/layout.js',
  'apps/taskscheduler/adapter.js',
  'apps/carraylist/model.js',
  'apps/carraylist/layout.js',
  'apps/carraylist/adapter.js',
  'apps/arraylist/model.js',
  'apps/arraylist/layout.js',
  'apps/arraylist/adapter.js',
  'apps/sortedarrayset/model.js',
  'apps/sortedarrayset/layout.js',
  'apps/sortedarrayset/adapter.js',
  'apps/arraystack/model.js',
  'apps/arraystack/layout.js',
  'apps/arraystack/adapter.js',
  'apps/arrayqueue/model.js',
  'apps/arrayqueue/layout.js',
  'apps/arrayqueue/adapter.js',
  'shared/js/families/hashCommon.js',
  'apps/separatechaining/model.js',
  'apps/separatechaining/layout.js',
  'apps/separatechaining/adapter.js',
  'apps/linearprobing/model.js',
  'apps/linearprobing/layout.js',
  'apps/linearprobing/adapter.js'
]);

const { core, domains } = AlgoStruct;
const LIGHT = core.CORE_THEMES.light;

test.afterEach(() => {
  core.setInterpolateNullPointerArrows(true);
});

function withNullFlag(enabled, fn) {
  core.setInterpolateNullPointerArrows(enabled);
  try {
    return fn();
  } finally {
    core.setInterpolateNullPointerArrows(true);
  }
}

function assertRetractsHalfway(conn, label) {
  assert.ok(conn, `Expected retracting connector ${label} when INTERPOLATE_NULL_POINTER_ARROWS = true`);
  assert.equal(conn.alpha ?? 1, 1, `Retracting connector ${label} should stay opaque while retracting`);
}

test('core flag defaults to true and updates dynamically', () => {
  assert.equal(core.INTERPOLATE_NULL_POINTER_ARROWS, true);
  assert.equal(core.shouldInterpolateNullPointerArrows(), true);
  assert.equal(core.setInterpolateNullPointerArrows(false), false);
  assert.equal(core.INTERPOLATE_NULL_POINTER_ARROWS, false);
  assert.equal(core.shouldInterpolateNullPointerArrows(), false);
  assert.equal(core.setInterpolateNullPointerArrows(true), true);
});

test('PlayList (handlesInterpolation: false) respects global flag for null assignment vs removed node fade', () => {
  const { EMPTY_PLAYLIST, PlayListModel, DoublyLinkedListLayout, PlayListSceneCompiler, createPlayListTrace } = domains.playlist;
  const model = new PlayListModel(EMPTY_PLAYLIST);
  const tr = createPlayListTrace(model.state);
  model.insertEnd('Song1', tr);
  model.deleteFront(tr);

  let prevResolved = null;
  const resolvedSnaps = tr.snapshots.map(s => {
    prevResolved = DoublyLinkedListLayout.resolve(s, null, prevResolved);
    return {
      ...s,
      resolved: prevResolved
    };
  });

  // Find snapshot pair where p_first goes from pointing to Song1 -> null while dot:struct:first remains
  let nullPairIdx = -1;
  let removedNodePairIdx = -1;
  for (let i = 0; i + 1 < resolvedSnaps.length; i++) {
    const a = resolvedSnaps[i];
    const b = resolvedSnaps[i + 1];
    if (a.meta.first != null && b.meta.first == null) {
      nullPairIdx = i;
    }
    const scA = PlayListSceneCompiler.compile({ snapA: a, snapB: null, t: 0, theme: LIGHT, hoveredRecordId: null });
    const scB = PlayListSceneCompiler.compile({ snapA: b, snapB: null, t: 0, theme: LIGHT, hoveredRecordId: null });
    const hasPrevA = scA.connectors.some(c => c.id.endsWith(':prev'));
    const hasDotA = scA.dots.some(d => d.id.startsWith('dot:prev:'));
    const hasDotB = scB.dots.some(d => d.id.startsWith('dot:prev:'));
    if (hasPrevA && hasDotA && !hasDotB) {
      removedNodePairIdx = i;
    }
  }
  assert.ok(nullPairIdx >= 0, 'Expected a p_first non-null -> null transition in playlist');

  const sceneA = PlayListSceneCompiler.compile({ snapA: resolvedSnaps[nullPairIdx], snapB: null, t: 0, theme: LIGHT, hoveredRecordId: null });
  const sceneB = PlayListSceneCompiler.compile({ snapA: resolvedSnaps[nullPairIdx + 1], snapB: null, t: 0, theme: LIGHT, hoveredRecordId: null });
  const origArrow = sceneA.connectors.find(c => c.id === 'struct:first');
  assert.ok(origArrow);

  withNullFlag(true, () => {
    const mid = core.interpolateScenes(sceneA, sceneB, 0.5);
    const arrow = mid.connectors.find(c => c.id === 'struct:first');
    assertRetractsHalfway(arrow, 'playlist struct:first');
    const expectedX2 = (origArrow.x2 + origArrow.x1) / 2;
    assert.ok(Math.abs(arrow.x2 - expectedX2) < 1e-6);
  });

  withNullFlag(false, () => {
    const mid = core.interpolateScenes(sceneA, sceneB, 0.5);
    const arrow = mid.connectors.find(c => c.id === 'struct:first');
    assert.equal(arrow, undefined, 'playlist struct:first must disappear immediately when flag is false');
  });

  // Also test removed origin dot case via interpolateScenes directly
  const sDotA = {
    records: [],
    pointers: [],
    dots: [{ id: 'dot:n1', x: 100, y: 100, r: 7, color: LIGHT.PTR_BLUE }],
    connectors: [{ id: 'n1:next', route: 'straight', x1: 100, y1: 100, x2: 200, y2: 100, color: LIGHT.PTR_BLUE, alpha: 1 }],
    overlays: []
  };
  const sDotB = { records: [], pointers: [], dots: [], connectors: [], overlays: [] };
  withNullFlag(true, () => {
    const mid = core.interpolateScenes(sDotA, sDotB, 0.5);
    const fadeArrow = mid.connectors.find(c => c.id === 'n1:next');
    assert.ok(fadeArrow);
    assert.equal(fadeArrow.x2, 200, 'Removed origin dot connector must fade out in place rather than retracting');
    assert.ok(fadeArrow.alpha < 1 && fadeArrow.alpha > 0);
  });
});

test('Singly and CLinkedList respect global flag on node.next, firstId, lastId, and pnode', () => {
  // Singly: deleteFirst transitions p_first from node0 -> null when single element, or p_delete -> null
  {
    const { SinglyLinkedListModel, SinglyListNode, SinglySnapshotRecorder, SinglyLayout, SinglySceneCompiler } = domains.singly;
    SinglyListNode.nextId = 0;
    const m = new SinglyLinkedListModel(Object.freeze([new SinglyListNode(10)]));
    const rec = new SinglySnapshotRecorder(m.items);
    m.deleteAt(0, rec);
    const snaps = rec.snapshots.map(s => ({ ...s, resolved: SinglyLayout.resolve(s) }));
    const idx = snaps.findIndex((s, i) =>
      i + 1 < snaps.length && s.meta.firstId != null && snaps[i + 1].meta.firstId == null
    );
    assert.ok(idx >= 0, 'Expected singly firstId non-null -> null transition');

    withNullFlag(true, () => {
      const mid = SinglySceneCompiler.compile({
        snapA: snaps[idx],
        snapB: snaps[idx + 1],
        t: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      const arrow = mid.connectors.find(c => c.id === 'struct:first:arrow');
      assertRetractsHalfway(arrow, 'singly struct:first:arrow');
    });
    withNullFlag(false, () => {
      const mid = SinglySceneCompiler.compile({
        snapA: snaps[idx],
        snapB: snaps[idx + 1],
        t: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      assert.equal(mid.connectors.find(c => c.id === 'struct:first:arrow'), undefined);
    });
  }

  // CLinkedList: delete last of single node -> lastId & firstId -> null
  {
    const { clinkedlist } = domains;
    clinkedlist.ListNode.nextId = 0;
    const model = new clinkedlist.LinkedList();
    model.items = Object.freeze([new clinkedlist.ListNode(10), new clinkedlist.ListNode(20)]);
    const rec = new clinkedlist.SnapshotRecorder(model.items);
    model.clear(rec);
    const snaps = rec.snapshots.map(meta => ({ meta, resolved: clinkedlist.layout.resolve({ meta }) }));
    const idx = snaps.findIndex((s, i) =>
      i + 1 < snaps.length && s.meta.lastId != null && snaps[i + 1].meta.lastId == null
    );
    assert.ok(idx >= 0, 'Expected clinkedlist lastId non-null -> null transition');

    withNullFlag(true, () => {
      const mid = clinkedlist.sceneCompiler.compile({
        snapA: snaps[idx],
        snapB: snaps[idx + 1],
        t: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      assertRetractsHalfway(mid.connectors.find(c => c.id === 'struct:last:arrow'), 'clinkedlist struct:last:arrow');
    });
    withNullFlag(false, () => {
      const mid = clinkedlist.sceneCompiler.compile({
        snapA: snaps[idx],
        snapB: snaps[idx + 1],
        t: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      assert.equal(mid.connectors.find(c => c.id === 'struct:last:arrow'), undefined);
    });
  }
});

test('SortedLinkedSet retracts/drops node.next (fix line 679), firstId, and builder arrows', () => {
  const { sortedlinkedset } = domains;
  const m = sortedlinkedset.createModel({ values: [10], ids: [0], nextId: 1 });
  m.input = '10';
  m.del();
  const snaps = m.scenes.map(meta => ({ meta, resolved: sortedlinkedset.layout.resolve({ meta }) }));
  const firstNullIdx = snaps.findIndex((s, i) =>
    i + 1 < snaps.length && s.meta.firstId != null && snaps[i + 1].meta.firstId == null
  );
  assert.ok(firstNullIdx >= 0);

  withNullFlag(true, () => {
    const mid = sortedlinkedset.sceneCompiler.compile({
      snapA: snaps[firstNullIdx],
      snapB: snaps[firstNullIdx + 1],
      t: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assertRetractsHalfway(mid.connectors.find(c => c.id === 'struct:first:arrow'), 'sortedlinkedset struct:first:arrow');
  });
  withNullFlag(false, () => {
    const mid = sortedlinkedset.sceneCompiler.compile({
      snapA: snaps[firstNullIdx],
      snapB: snaps[firstNullIdx + 1],
      t: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assert.equal(mid.connectors.find(c => c.id === 'struct:first:arrow'), undefined);
  });

  // Synthetic node.next -> null transition verifies line 679 rendering fix
  const baseA = snaps[0];
  const metaNextNull = JSON.parse(JSON.stringify({
    ...baseA.meta,
    nodes: [
      { id: 0, value: 10, next: 1, x: 360, y: 155 },
      { id: 1, value: 20, next: 99, x: 534, y: 155 }
    ]
  }));
  const metaNextAfter = JSON.parse(JSON.stringify({
    ...metaNextNull,
    nodes: [
      { id: 0, value: 10, next: null, x: 360, y: 155 },
      { id: 1, value: 20, next: null, x: 534, y: 155 }
    ]
  }));
  // Point node 0 -> node 1 in A, node 0 -> null in B
  metaNextNull.nodes[1].next = null;
  const wrapA = { meta: metaNextNull, resolved: sortedlinkedset.layout.resolve({ meta: metaNextNull }) };
  const wrapB = { meta: metaNextAfter, resolved: sortedlinkedset.layout.resolve({ meta: metaNextAfter }) };

  withNullFlag(true, () => {
    const mid = sortedlinkedset.sceneCompiler.compile({ snapA: wrapA, snapB: wrapB, t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assertRetractsHalfway(mid.connectors.find(c => c.id === 'node:0:next'), 'sortedlinkedset node:0:next');
  });
  withNullFlag(false, () => {
    const mid = sortedlinkedset.sceneCompiler.compile({ snapA: wrapA, snapB: wrapB, t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assert.equal(mid.connectors.find(c => c.id === 'node:0:next'), undefined);
  });
});

test('LinkedList, LinkedStack, and LinkedQueue respect global flag via linkedJavaCommon', () => {
  // LinkedStack clear -> topId = null
  {
    const domain = domains.linkedstack;
    domain.StackItem.nextId = 1;
    const state = new domain.LinkedStackState([new domain.StackItem(10)]);
    const model = new domain.LinkedStackModel();
    model.state = state;
    const rec = new domain.SnapshotRecorder(state);
    model.pop(rec);
    const snaps = rec.snapshots.map(meta => ({ meta, resolved: domain.layout.resolve({ meta }) }));
    const idx = snaps.findIndex((s, i) =>
      i + 1 < snaps.length && s.meta.topId != null && snaps[i + 1].meta.topId == null
    );
    assert.ok(idx >= 0, 'Expected linkedstack topId non-null -> null');

    withNullFlag(true, () => {
      const mid = domain.sceneCompiler.compile({ snapA: snaps[idx], snapB: snaps[idx + 1], t: 0.5, theme: LIGHT, hoveredRecordId: null });
      assertRetractsHalfway(mid.connectors.find(c => c.id === 'struct:top:arrow'), 'linkedstack struct:top:arrow');
    });
    withNullFlag(false, () => {
      const mid = domain.sceneCompiler.compile({ snapA: snaps[idx], snapB: snaps[idx + 1], t: 0.5, theme: LIGHT, hoveredRecordId: null });
      assert.equal(mid.connectors.find(c => c.id === 'struct:top:arrow'), undefined);
    });
  }

  // LinkedQueue dequeue last -> firstId = null, lastId = null
  {
    const domain = domains.linkedqueue;
    domain.QueueItem.nextId = 1;
    const state = new domain.LinkedQueueState([new domain.QueueItem(7)]);
    const model = new domain.LinkedQueueModel();
    model.state = state;
    const rec = new domain.SnapshotRecorder(state);
    model.dequeue(rec);
    const snaps = rec.snapshots.map(meta => ({ meta, resolved: domain.layout.resolve({ meta }) }));
    const idx = snaps.findIndex((s, i) =>
      i + 1 < snaps.length && s.meta.lastId != null && snaps[i + 1].meta.lastId == null
    );
    assert.ok(idx >= 0, 'Expected linkedqueue lastId non-null -> null');

    withNullFlag(true, () => {
      const mid = domain.sceneCompiler.compile({ snapA: snaps[idx], snapB: snaps[idx + 1], t: 0.5, theme: LIGHT, hoveredRecordId: null });
      assertRetractsHalfway(mid.connectors.find(c => c.id === 'struct:last:arrow'), 'linkedqueue struct:last:arrow');
    });
    withNullFlag(false, () => {
      const mid = domain.sceneCompiler.compile({ snapA: snaps[idx], snapB: snaps[idx + 1], t: 0.5, theme: LIGHT, hoveredRecordId: null });
      assert.equal(mid.connectors.find(c => c.id === 'struct:last:arrow'), undefined);
    });
  }

  // LinkedList deleteLast -> lastNode.next -> null & firstId -> null
  {
    const domain = domains.linkedlist;
    domain.ListItem.nextId = 1;
    const state = new domain.LinkedListState([new domain.ListItem(5)]);
    const model = new domain.LinkedListModel();
    model.state = state;
    const rec = new domain.SnapshotRecorder(state);
    model.del(0, rec);
    const snaps = rec.snapshots.map(meta => ({ meta, resolved: domain.layout.resolve({ meta }) }));
    const idx = snaps.findIndex((s, i) =>
      i + 1 < snaps.length && s.meta.firstId != null && snaps[i + 1].meta.firstId == null
    );
    assert.ok(idx >= 0, 'Expected linkedlist firstId non-null -> null');

    withNullFlag(true, () => {
      const mid = domain.sceneCompiler.compile({ snapA: snaps[idx], snapB: snaps[idx + 1], t: 0.5, theme: LIGHT, hoveredRecordId: null });
      assertRetractsHalfway(mid.connectors.find(c => c.id === 'struct:first:arrow'), 'linkedlist struct:first:arrow');
    });
    withNullFlag(false, () => {
      const mid = domain.sceneCompiler.compile({ snapA: snaps[idx], snapB: snaps[idx + 1], t: 0.5, theme: LIGHT, hoveredRecordId: null });
      assert.equal(mid.connectors.find(c => c.id === 'struct:first:arrow'), undefined);
    });
  }
});

test('TaskScheduler respects global flag on p_last, ptrs, and node.next wrap link', () => {
  const domain = domains.taskscheduler;
  domain.TaskNode.nextUid = 1;
  const state = new domain.SchedulerState([new domain.TaskNode(1, 'cmd', 2)]);
  const model = new domain.SchedulerModel();
  model.state = state;
  const rec = new domain.SnapshotRecorder(state);
  model.clear(rec);
  const snaps = rec.snapshots.map(meta => ({ meta, resolved: domain.layout.resolve({ meta }) }));

  const lastNullIdx = snaps.findIndex((s, i) =>
    i + 1 < snaps.length && s.meta.lastUid != null && snaps[i + 1].meta.lastUid == null
  );
  assert.ok(lastNullIdx >= 0, 'Expected taskscheduler lastUid -> null');

  // Synthetic node.next wrap-around -> null transition (single node self-loop -> null)
  const baseWrapMeta = JSON.parse(JSON.stringify(snaps[0].meta));
  const afterWrapMeta = JSON.parse(JSON.stringify(snaps[0].meta));
  afterWrapMeta.nodes = afterWrapMeta.nodes.map(n => ({ ...n, next: null }));
  const wrapSnapA = { meta: baseWrapMeta, resolved: domain.layout.resolve({ meta: baseWrapMeta }) };
  const wrapSnapB = { meta: afterWrapMeta, resolved: domain.layout.resolve({ meta: afterWrapMeta }) };

  withNullFlag(true, () => {
    const midLast = domain.sceneCompiler.compile({ snapA: snaps[lastNullIdx], snapB: snaps[lastNullIdx + 1], t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assertRetractsHalfway(midLast.connectors.find(c => c.id === 'ptr:p_last:arrow'), 'taskscheduler ptr:p_last:arrow');

    const midWrap = domain.sceneCompiler.compile({ snapA: wrapSnapA, snapB: wrapSnapB, t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assertRetractsHalfway(midWrap.connectors.find(c => c.id === 'node:1:next'), 'taskscheduler node:1:next wrap retract');
  });

  withNullFlag(false, () => {
    const midLast = domain.sceneCompiler.compile({ snapA: snaps[lastNullIdx], snapB: snaps[lastNullIdx + 1], t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assert.equal(midLast.connectors.find(c => c.id === 'ptr:p_last:arrow'), undefined);

    const midWrap = domain.sceneCompiler.compile({ snapA: wrapSnapA, snapB: wrapSnapB, t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assert.equal(midWrap.connectors.find(c => c.id === 'node:1:next'), undefined);
  });
});

test('CArrayList respects global flag on ptrs and elements arrayPointer', () => {
  const { carraylist } = domains;
  const model = new carraylist.ArrayListModel(2);
  model.state = new carraylist.ArrayListState([10, 20], 2);
  const rec = new carraylist.SnapshotRecorder(model.state);
  model.clear(rec);
  const snaps = rec.snapshots.map(meta => ({ meta, resolved: carraylist.layout.resolve({ meta }) }));

  // Check ptrs departure (non-null -> null on a ptr if present, plus synthetic elements -> null)
  const snapA = snaps[0];
  const snapB = {
    meta: { ...snapA.meta, arrayPointer: false },
    resolved: carraylist.layout.resolve({ meta: { ...snapA.meta, arrayPointer: false } })
  };

  withNullFlag(true, () => {
    const mid = carraylist.sceneCompiler.compile({ snapA, snapB, t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assertRetractsHalfway(mid.connectors.find(c => c.id === 'struct:elements:arrow'), 'carraylist struct:elements:arrow');
  });
  withNullFlag(false, () => {
    const mid = carraylist.sceneCompiler.compile({ snapA, snapB, t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assert.equal(mid.connectors.find(c => c.id === 'struct:elements:arrow'), undefined);
  });

  // Check auxiliary ptr non-null -> null
  const rA = new carraylist.SnapshotRecorder(model.state);
  rA.emit('a', [10, 20], 2, { ptrs: [{ id: 'p0', label: 'p', i: 1 }] });
  const rB = new carraylist.SnapshotRecorder(model.state);
  rB.emit('b', [10, 20], 2, { ptrs: [{ id: 'p0', label: 'p', i: null }] });
  const pA = { meta: rA.snapshots[0], resolved: carraylist.layout.resolve({ meta: rA.snapshots[0] }) };
  const pB = { meta: rB.snapshots[0], resolved: carraylist.layout.resolve({ meta: rB.snapshots[0] }) };

  withNullFlag(true, () => {
    const mid = carraylist.sceneCompiler.compile({ snapA: pA, snapB: pB, t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assertRetractsHalfway(mid.connectors.find(c => c.id === 'ptr:p0:arrow'), 'carraylist ptr:p0:arrow');
  });
  withNullFlag(false, () => {
    const mid = carraylist.sceneCompiler.compile({ snapA: pA, snapB: pB, t: 0.5, theme: LIGHT, hoveredRecordId: null });
    assert.equal(mid.connectors.find(c => c.id === 'ptr:p0:arrow'), undefined);
  });
});

test('ArrayList respects global flag on inline cell nulling, refArrows, and arrayPointer', () => {
  const { arraylist } = domains;
  const m = new arraylist.ArrayListModel({ values: [10, 20, 30], capacity: 4, storage: [10, 20, 30] });
  const delLast = m.deleteAt(2);
  const delLastSnaps = delLast.snapshots.map(s => ({ ...s, resolved: arraylist.ArrayListLayout.resolve(s) }));

  const cellHasInline = (snap, idx) => {
    const res = snap.resolved;
    const cell = res.cells.find(c => c.i === idx);
    if (!cell || cell.v === '?' || cell.v == null || cell.active === false) return false;
    if ((res.hideObjectIds || []).includes(cell.id) || (res.hideObjectIndices || []).includes(cell.i)) return false;
    return true;
  };

  // Pair where cell[2] inline value arrow goes non-null -> null
  const cellNullIdx = delLastSnaps.findIndex((s, i) =>
    i + 1 < delLastSnaps.length &&
    cellHasInline(s, 2) &&
    !cellHasInline(delLastSnaps[i + 1], 2) &&
    !(delLastSnaps[i + 1].resolved.refArrows || []).some(r => r.from === 2)
  );
  assert.ok(cellNullIdx >= 0, 'Expected ArrayList cell[2] inline arrow -> null transition');

  withNullFlag(true, () => {
    const mid = arraylist.ArrayListSceneCompiler.compile({
      snapA: delLastSnaps[cellNullIdx],
      snapB: delLastSnaps[cellNullIdx + 1],
      t: 0.5,
      rawMorphProgress: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assertRetractsHalfway(mid.connectors.find(c => c.id === 'cell:c2:valArrow'), 'arraylist cell:c2:valArrow');
  });
  withNullFlag(false, () => {
    const mid = arraylist.ArrayListSceneCompiler.compile({
      snapA: delLastSnaps[cellNullIdx],
      snapB: delLastSnaps[cellNullIdx + 1],
      t: 0.5,
      rawMorphProgress: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assert.equal(mid.connectors.find(c => c.id === 'cell:c2:valArrow'), undefined);
  });

  const del = m.deleteAt(1);
  const snaps = del.snapshots.map(s => ({ ...s, resolved: arraylist.ArrayListLayout.resolve(s) }));

  // refArrow non-null -> null when crossed/cleared or shifted slot loses refArrow without inline arrow
  const refA = snaps.find(s => (s.resolved.refArrows || []).length > 0);
  assert.ok(refA);
  const fromIdx = refA.resolved.refArrows[0].from;
  const refB = {
    ...refA,
    resolved: {
      ...refA.resolved,
      refArrows: refA.resolved.refArrows.filter(r => r.from !== fromIdx),
      cells: refA.resolved.cells.map(c => (c.i === fromIdx ? { ...c, v: null, active: false } : c))
    }
  };
  withNullFlag(true, () => {
    const mid = arraylist.ArrayListSceneCompiler.compile({
      snapA: refA,
      snapB: refB,
      t: 0.5,
      rawMorphProgress: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assertRetractsHalfway(mid.connectors.find(c => c.id.startsWith(`refArrow:${fromIdx}:`)), 'arraylist refArrow');
  });
  withNullFlag(false, () => {
    const mid = arraylist.ArrayListSceneCompiler.compile({
      snapA: refA,
      snapB: refB,
      t: 0.5,
      rawMorphProgress: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assert.equal(mid.connectors.find(c => c.id.startsWith(`refArrow:${fromIdx}:`)), undefined);
  });
});

test('SortedArraySet respects global flag on cells, setOp custom arrow (elem1:arr), and skips retraction on removed dot', () => {
  const { sortedarrayset } = domains;
  const m = new sortedarrayset.SortedArraySetModel({ values: [2, 6, 11], capacity: 4, storage: [2, 6, 11] });

  // 1. Delete single element -> cell[2] goes active -> null
  const del = m.deleteMany([11]);
  const delSnaps = del.snapshots.map(s => ({ ...s, resolved: sortedarrayset.SortedArraySetLayout.resolve(s) }));
  const sasHasInline = (snap, idx) => {
    const res = snap.resolved;
    const cell = res.cells.find(c => c.i === idx);
    if (!cell || cell.v === '?' || cell.v == null || cell.active === false) return false;
    if ((res.hideObjectIds || []).includes(cell.id) || (res.hideObjectIndices || []).includes(cell.i)) return false;
    return true;
  };
  const cellNullIdx = delSnaps.findIndex((s, i) =>
    i + 1 < delSnaps.length &&
    sasHasInline(s, 2) &&
    !sasHasInline(delSnaps[i + 1], 2) &&
    !(delSnaps[i + 1].resolved.refArrows || []).some(r => r.from === 2)
  );
  assert.ok(cellNullIdx >= 0);
  withNullFlag(true, () => {
    const mid = sortedarrayset.SortedArraySetSceneCompiler.compile({
      snapA: delSnaps[cellNullIdx],
      snapB: delSnaps[cellNullIdx + 1],
      t: 0.5,
      rawMorphProgress: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assertRetractsHalfway(mid.connectors.find(c => c.id === 'cell:c2:valArrow'), 'sortedarrayset cell:c2:valArrow');
  });
  withNullFlag(false, () => {
    const mid = sortedarrayset.SortedArraySetSceneCompiler.compile({
      snapA: delSnaps[cellNullIdx],
      snapB: delSnaps[cellNullIdx + 1],
      t: 0.5,
      rawMorphProgress: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assert.equal(mid.connectors.find(c => c.id === 'cell:c2:valArrow'), undefined);
  });

  // 2. setOp: elem1:arr disappears while elem1:dot remains -> retracts into elem1:dot when flag is true
  const uni = m.setOp('Union', [1, 6]);
  const uniSnaps = uni.snapshots.map(s => ({ ...s, resolved: sortedarrayset.SortedArraySetLayout.resolve(s) }));
  const elemNullIdx = uniSnaps.findIndex((s, i) => {
    if (i + 1 >= uniSnaps.length) return false;
    const cosA = s.resolved.customObjects || [];
    const cosB = uniSnaps[i + 1].resolved.customObjects || [];
    return cosA.some(o => o.id === 'elem1:arr') && !cosB.some(o => o.id === 'elem1:arr') && cosB.some(o => o.id === 'elem1:dot');
  });
  assert.ok(elemNullIdx >= 0, 'Expected elem1:arr non-null -> null transition while elem1:dot stays');
  withNullFlag(true, () => {
    const mid = sortedarrayset.SortedArraySetSceneCompiler.compile({
      snapA: uniSnaps[elemNullIdx],
      snapB: uniSnaps[elemNullIdx + 1],
      t: 0.5,
      rawMorphProgress: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assertRetractsHalfway(mid.connectors.find(c => c.id === 'co:elem1:arr'), 'sortedarrayset co:elem1:arr');
  });
  withNullFlag(false, () => {
    const mid = sortedarrayset.SortedArraySetSceneCompiler.compile({
      snapA: uniSnaps[elemNullIdx],
      snapB: uniSnaps[elemNullIdx + 1],
      t: 0.5,
      rawMorphProgress: 0.5,
      theme: LIGHT,
      hoveredRecordId: null
    });
    assert.equal(mid.connectors.find(c => c.id === 'co:elem1:arr'), undefined);
  });

  // 3. setOp finale (onlyResult): elem1:dot itself disappears -> must NOT retract toward missing dot (only fade if at all)
  const finalRemovedIdx = uniSnaps.findIndex((s, i) => {
    if (i + 1 >= uniSnaps.length) return false;
    const cosA = s.resolved.customObjects || [];
    const cosB = uniSnaps[i + 1].resolved.customObjects || [];
    return cosA.some(o => o.id === 'elem1:arr') && !cosB.some(o => o.id === 'elem1:dot');
  });
  if (finalRemovedIdx >= 0) {
    withNullFlag(true, () => {
      const origArr = uniSnaps[finalRemovedIdx].resolved.customObjects.find(o => o.id === 'elem1:arr');
      const mid = sortedarrayset.SortedArraySetSceneCompiler.compile({
        snapA: uniSnaps[finalRemovedIdx],
        snapB: uniSnaps[finalRemovedIdx + 1],
        t: 0.5,
        rawMorphProgress: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      const co = mid.connectors.find(c => c.id === 'co:elem1:arr');
      if (co) {
        assert.equal(co.x2, origArr.x2, 'Removed pointer box connector should fade in place rather than retracting');
      }
    });
  }
});

test('ArrayStack and ArrayQueue respect global flag on pop/dequeue cell arrows and arrayPointer', () => {
  // ArrayStack pop
  {
    const { arraystack } = domains;
    const m = new arraystack.ArrayStackModel({ values: [11, 22], capacity: 4, storage: [11, 22] });
    const pop = m.pop();
    const snaps = pop.snapshots.map(s => ({ ...s, resolved: arraystack.ArrayStackLayout.resolve(s) }));
    const idx = snaps.findIndex((s, i) => {
      if (i + 1 >= snaps.length) return false;
      const cA = s.resolved.cells.find(c => c.i === 1 && c.v != null && c.active !== false);
      const cB = snaps[i + 1].resolved.cells.find(c => c.i === 1);
      return cA && cB && (cB.v == null || cB.active === false);
    });
    assert.ok(idx >= 0, 'Expected ArrayStack cell[1] pop -> null transition');

    withNullFlag(true, () => {
      const mid = arraystack.ArrayStackSceneCompiler.compile({
        snapA: snaps[idx],
        snapB: snaps[idx + 1],
        t: 0.5,
        rawMorphProgress: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      const arrow = mid.connectors.find(c => c.id === 'cell:c1:arrow');
      assertRetractsHalfway(arrow, 'arraystack cell:c1:arrow');
      assert.equal(arrow.y1, snaps[idx].resolved.cells[1].y + arraystack.ARRAYSTACK_VISUAL.cell / 2);
    });
    withNullFlag(false, () => {
      const mid = arraystack.ArrayStackSceneCompiler.compile({
        snapA: snaps[idx],
        snapB: snaps[idx + 1],
        t: 0.5,
        rawMorphProgress: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      assert.equal(mid.connectors.find(c => c.id === 'cell:c1:arrow'), undefined);
    });
  }

  // ArrayQueue dequeue
  {
    const { arrayqueue } = domains;
    const m = new arrayqueue.ArrayQueueModel({ storage: [5, 9, null, null], first: 0, last: 1, size: 2, capacity: 4 });
    const dq = m.dequeue();
    const snaps = dq.snapshots.map(s => ({ ...s, resolved: arrayqueue.ArrayQueueLayout.resolve(s) }));
    const idx = snaps.findIndex((s, i) => {
      if (i + 1 >= snaps.length) return false;
      const cA = s.resolved.cells.find(c => c.i === 0);
      const cB = snaps[i + 1].resolved.cells.find(c => c.i === 0);
      const aActive = cA && (cA.active !== undefined ? cA.active : arrayqueue.isActiveIndex(0, s.resolved)) && cA.v != null;
      const bActive = cB && (cB.active !== undefined ? cB.active : arrayqueue.isActiveIndex(0, snaps[i + 1].resolved)) && cB.v != null;
      return aActive && !bActive;
    });
    assert.ok(idx >= 0, 'Expected ArrayQueue cell[0] dequeue -> null transition');

    withNullFlag(true, () => {
      const mid = arrayqueue.ArrayQueueSceneCompiler.compile({
        snapA: snaps[idx],
        snapB: snaps[idx + 1],
        t: 0.5,
        rawMorphProgress: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      assertRetractsHalfway(mid.connectors.find(c => c.id === 'cell:c0:arrow'), 'arrayqueue cell:c0:arrow');
    });
    withNullFlag(false, () => {
      const mid = arrayqueue.ArrayQueueSceneCompiler.compile({
        snapA: snaps[idx],
        snapB: snaps[idx + 1],
        t: 0.5,
        rawMorphProgress: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      assert.equal(mid.connectors.find(c => c.id === 'cell:c0:arrow'), undefined);
    });
  }
});

test('SeparateChaining respects global flag for deleting head-only node and tail node during slideUp', () => {
  const { separatechaining } = domains;
  separatechaining.Node.nextId = 0;

  // 1. Delete single node in bucket -> bucket head pointer -> null
  {
    const ht = new separatechaining.SeparateChainingHashTable(5, 2.0);
    const noop = () => {};
    ht.insert('1', noop, false); // bucket 1
    const snaps = [];
    ht.delete('1', (tableData, meta) => {
      snaps.push({ resolved: separatechaining.SeparateChainingLayout.resolve({ state: tableData, meta }) });
    }, false);
    const idx = snaps.findIndex(s => s.resolved.scene.meta.animation === 'slideUp');
    assert.ok(idx > 0);

    withNullFlag(true, () => {
      const mid = separatechaining.SeparateChainingSceneCompiler.compile({
        snapA: snaps[idx - 1],
        snapB: snaps[idx],
        rawMorphProgress: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      const headArrow = mid.connectors.find(c => c.id === 'main:bucket:1:head');
      assertRetractsHalfway(headArrow, 'separatechaining main:bucket:1:head');
      assert.ok(headArrow.y2 < headArrow.y1 + 58 + 20 && headArrow.y2 > headArrow.y1);
    });
    withNullFlag(false, () => {
      const mid = separatechaining.SeparateChainingSceneCompiler.compile({
        snapA: snaps[idx - 1],
        snapB: snaps[idx],
        rawMorphProgress: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      assert.equal(mid.connectors.find(c => c.id === 'main:bucket:1:head'), undefined);
    });
  }

  // 2. Delete tail node in 2-node bucket -> prev.next -> null
  {
    const ht = new separatechaining.SeparateChainingHashTable(5, 2.0);
    const noop = () => {};
    ht.insert('1', noop, false); // bucket 1 (becomes tail after '6' is inserted at head)
    ht.insert('6', noop, false); // bucket 1 head -> '1' tail
    const snaps = [];
    ht.delete('1', (tableData, meta) => {
      snaps.push({ resolved: separatechaining.SeparateChainingLayout.resolve({ state: tableData, meta }) });
    }, false);
    const idx = snaps.findIndex(s => s.resolved.scene.meta.animation === 'slideUp');
    assert.ok(idx > 0);
    const headNodeId = snaps[idx].resolved.scene.tableData.table[1][0].id;

    withNullFlag(true, () => {
      const mid = separatechaining.SeparateChainingSceneCompiler.compile({
        snapA: snaps[idx - 1],
        snapB: snaps[idx],
        rawMorphProgress: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      const linkArrow = mid.connectors.find(c => c.id === `main:link:${headNodeId}`);
      assertRetractsHalfway(linkArrow, `separatechaining main:link:${headNodeId}`);
    });
    withNullFlag(false, () => {
      const mid = separatechaining.SeparateChainingSceneCompiler.compile({
        snapA: snaps[idx - 1],
        snapB: snaps[idx],
        rawMorphProgress: 0.5,
        theme: LIGHT,
        hoveredRecordId: null
      });
      assert.equal(mid.connectors.find(c => c.id === `main:link:${headNodeId}`), undefined);
    });
  }
});

test('LinearProbing respects global flag when a slot value transitions non-null -> null', () => {
  const { linearprobing } = domains;
  const ht = new linearprobing.LinearProbingHashTable(11, 0.5);
  const snaps = [];
  const rec = {
    emit(state, opts) {
      snaps.push({ state, meta: opts.meta });
    }
  };
  ht.insert('5', { emit() {} }); // index 5
  ht.delete('5', rec, 'backward');

  const idx = snaps.findIndex((s, i) =>
    i + 1 < snaps.length && s.state.table[5] != null && snaps[i + 1].state.table[5] == null
  );
  assert.ok(idx >= 0, 'Expected linearprobing slot[5] non-null -> null transition');

  withNullFlag(true, () => {
    const mid = linearprobing.LinearProbingSceneCompiler.compile({
      snapA: snaps[idx],
      snapB: snaps[idx + 1],
      rawMorphProgress: 0.5,
      playbackState: 'MORPH',
      theme: LIGHT,
      hoveredRecordId: null
    });
    const refArrow = mid.connectors.find(c => c.id === 'main:ref:5');
    assertRetractsHalfway(refArrow, 'linearprobing main:ref:5');
    assert.equal(refArrow.y2, refArrow.y1 + linearprobing.LP_METRICS.dataOffsetY * 0.5);
  });
  withNullFlag(false, () => {
    const mid = linearprobing.LinearProbingSceneCompiler.compile({
      snapA: snaps[idx],
      snapB: snaps[idx + 1],
      rawMorphProgress: 0.5,
      playbackState: 'MORPH',
      theme: LIGHT,
      hoveredRecordId: null
    });
    assert.equal(mid.connectors.find(c => c.id === 'main:ref:5'), undefined);
  });
});
