import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/taskscheduler/model.js',
  'apps/taskscheduler/layout.js',
  'apps/taskscheduler/adapter.js'
]);

const { CORE_THEMES } = AlgoStruct.core;
const domain = AlgoStruct.domains.taskscheduler;

function prepare(count) {
  domain.TaskNode.nextUid = 1;
  const items = [
    new domain.TaskNode(1, 'cmd', 2),
    new domain.TaskNode(2, 'excel', 1),
    new domain.TaskNode(3, 'twitter', 3)
  ].slice(0, count);
  const model = new domain.SchedulerModel();
  model.state = new domain.SchedulerState(items);
  return model;
}

function wrapSnaps(snapshots) {
  return snapshots.map(meta => ({
    state: meta.statsState,
    meta,
    text: meta.text,
    pause: meta.pause ? 0.68 : 0,
    visualOnly: meta.visualOnly,
    keepStatus: meta.keepStatus,
    resolved: domain.layout.resolve({ meta })
  }));
}

test('TaskScheduler model operations maintain circular WRR state and produce clean snapshots', () => {
  const m1 = prepare(3);
  const rEnq = new domain.SnapshotRecorder(m1.state);
  m1.enqueue(4, 'python', 5, rEnq);
  assert.equal(domain.SchedulerUtils.getSize(m1.state), 4);
  assert.equal(domain.SchedulerUtils.getLast(m1.state).name, 'python');
  assert.ok(rEnq.snapshots.length > 3);

  const mRun = prepare(3);
  const rRun = new domain.SnapshotRecorder(mRun.state);
  const ran = mRun.runFirst(rRun);
  assert.equal(ran.name, 'cmd');
  assert.equal(domain.SchedulerUtils.getFirst(mRun.state).name, 'excel');
  assert.equal(domain.SchedulerUtils.getLast(mRun.state).name, 'cmd');

  const mDeq = prepare(3);
  const rDeq = new domain.SnapshotRecorder(mDeq.state);
  const removed = mDeq.dequeue(rDeq);
  assert.equal(removed.name, 'cmd');
  assert.equal(domain.SchedulerUtils.getSize(mDeq.state), 2);
  assert.ok(rDeq.snapshots.some(s => s.crossNodes?.length > 0));

  const mFirst = prepare(2);
  const rFirst = new domain.SnapshotRecorder(mFirst.state);
  const copied = mFirst.first(rFirst);
  assert.equal(copied.name, 'cmd');
  assert.ok(rFirst.snapshots.some(s => s.copy && s.copy.task.name === 'cmd'));
  assert.ok(rFirst.snapshots.some(s => s.crossCopy === true));

  const mSize = prepare(3);
  const rSize = new domain.SnapshotRecorder(mSize.state);
  assert.equal(mSize.size(rSize), 3);
  assert.ok(rSize.snapshots.some(s => s.scalars?.some(sc => sc.label === 'size' && sc.value === 3)));

  const mClear = prepare(2);
  const rClear = new domain.SnapshotRecorder(mClear.state);
  mClear.clear(rClear);
  assert.equal(domain.SchedulerUtils.getSize(mClear.state), 0);
  assert.ok(rClear.snapshots.some(s => s.crossPtrs?.length === 3));
});

test('TaskSchedulerLayout resolves positions, bounds, and legend-safe camera framing', () => {
  const model = prepare(3);
  const rec = new domain.SnapshotRecorder(model.state);
  rec.emit('idle', model.buildNodes(), { lastUid: 3 });

  const resolved = domain.layout.resolve({ meta: rec.snapshots[0] });
  assert.equal(resolved.scene.nodes.length, 3);
  assert.equal(resolved.scene.nodes[0].x, domain.V.originX);
  assert.equal(resolved.scene.nodes[1].x, domain.V.originX + domain.V.step);
  assert.equal(resolved.bounds.hasNodes, true);

  const cam = AlgoStruct.core.computeFittedCamera(domain.layout, resolved.bounds, 1440, 900);
  assert.ok(cam.scale > 0.2 && cam.scale <= 1.15);
  assert.ok(resolved.bounds.minX * cam.scale + cam.x >= 247.9);

  const defCam = AlgoStruct.core.computeDefaultCamera(domain.layout, 1440, 900);
  assert.ok(defCam.scale > 0.2 && defCam.scale <= 1.15);
});

test('TaskSchedulerSceneCompiler emits declarative primitives for nodes, wrap-around links, local ptrs, copy, and overlays', () => {
  const model = prepare(3);
  const rec = new domain.SnapshotRecorder(model.state);
  rec.emit('idle', model.buildNodes(), { lastUid: 3 });
  const baseSnap = wrapSnaps(rec.snapshots)[0];

  const compiled = domain.sceneCompiler.compile({
    snapA: baseSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: '1'
  });

  assert.equal(compiled.drawWorld, undefined);
  assert.ok(Array.isArray(compiled.drawOrder) && compiled.drawOrder.length > 0);
  assert.ok(compiled.pointers.some(p => p.id === 'ptr:p_last'));
  assert.equal(compiled.records.filter(r => r.interactive).length, 3);

  const hovered = compiled.records.find(r => r.id === '1');
  assert.equal(hovered.ringColor, CORE_THEMES.light.RING_FOCUS);
  assert.equal(hovered.cells.length, 4);
  assert.equal(hovered.cells[0].textAlign, 'right');
  assert.equal(hovered.tooltip.text, '#1 "cmd" (q=2) | p_next -> #2 excel');

  const wrapLink = compiled.connectors.find(c => c.id === 'node:3:next');
  assert.ok(wrapLink);
  assert.equal(wrapLink.route, 'polyline');
  assert.equal(wrapLink.points.length, 6);
  assert.equal(wrapLink.showHead, true);

  // Interpolation + dark theme + overlays across clear()
  const clearRec = new domain.SnapshotRecorder(model.state);
  model.clear(clearRec);
  const clearSnaps = wrapSnaps(clearRec.snapshots);
  for (let i = 0; i + 1 < clearSnaps.length; i++) {
    const mid = domain.sceneCompiler.compile({
      snapA: clearSnaps[i],
      snapB: clearSnaps[i + 1],
      t: 0.5,
      theme: CORE_THEMES.dark,
      hoveredRecordId: null
    });
    assert.equal(mid.drawWorld, undefined);
    assert.ok(mid.drawOrder.length > 0);
  }

  const freeSnap = clearSnaps.find(s => s.meta.crossNodes?.length > 0);
  const freeCompiled = domain.sceneCompiler.compile({
    snapA: freeSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  assert.equal(freeCompiled.animated, true);
  assert.ok(freeCompiled.overlays.some(o => o.kind === 'cross'));

  // Print message banner + scalars
  const printModel = prepare(2);
  const printRec = new domain.SnapshotRecorder(printModel.state);
  printModel.printScheduler(printRec);
  const printSnaps = wrapSnaps(printRec.snapshots);
  const msgSnap = printSnaps.find(s => Boolean(s.meta.message));
  const msgCompiled = domain.sceneCompiler.compile({
    snapA: msgSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(msgCompiled.overlays.some(o => o.kind === 'pill' && o.text === msgSnap.meta.message));
});
