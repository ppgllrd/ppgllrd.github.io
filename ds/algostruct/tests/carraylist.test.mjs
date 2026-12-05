import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/carraylist/model.js',
  'apps/carraylist/layout.js',
  'apps/carraylist/adapter.js'
]);

const { CORE_THEMES } = AlgoStruct.core;
const { carraylist } = AlgoStruct.domains;

function wrapSnaps(snapshots) {
  return snapshots.map(meta => ({
    state: meta.statsState,
    meta,
    text: meta.text,
    pause: meta.pause ? 0.72 : 0,
    visualOnly: meta.visualOnly,
    keepStatus: meta.keepStatus,
    resolved: carraylist.layout.resolve({ meta })
  }));
}

test('CArrayListLayout resolves cell, ghost, and ptr coordinates with camera framing', () => {
  const rec = new carraylist.SnapshotRecorder(new carraylist.ArrayListState([4, 7], 3));
  rec.emit('idle', [4, 7], 3, {
    ghosts: [{ id: 'g0', i: 1, v: 7 }],
    ptrs: [{ id: 'p0', label: 'elements[1]', i: 1 }]
  });

  const resolved = carraylist.layout.resolve({ meta: rec.snapshots[0] });
  assert.equal(resolved.scene.cells[0].x, carraylist.VISUAL.arrayLeftX);
  assert.equal(resolved.scene.cells[1].x, carraylist.VISUAL.arrayLeftX + carraylist.VISUAL.cellPitch);
  assert.equal(resolved.scene.cells[0].y, carraylist.VISUAL.arrayTopY);
  assert.equal(resolved.scene.ghosts[0].y, carraylist.VISUAL.transientValueY);
  assert.equal(resolved.scene.ptrs[0].x, resolved.scene.cells[1].x);
  assert.equal(resolved.bounds.hasNodes, true);

  const cam = AlgoStruct.core.computeFittedCamera(carraylist.layout, resolved.bounds, 1000, 700);
  assert.ok(cam.scale > 0.2 && cam.scale <= 1.22);
  const defCam = AlgoStruct.core.computeDefaultCamera(carraylist.layout, 1000, 700);
  assert.ok(defCam.scale > 0.2 && defCam.scale <= 1.22);
});

test('CArrayListSceneCompiler emits declarative primitives without drawWorld', () => {
  const model = new carraylist.ArrayListModel(2);
  model.state = new carraylist.ArrayListState([10, 20], 2);

  // 1. Append triggers doubling reallocation (labels, ghosts, fromId transition, circleFlash, boxFlash)
  const recAppend = new carraylist.SnapshotRecorder(model.state);
  model.append(30, recAppend);
  const appendSnaps = wrapSnaps(recAppend.snapshots);

  const reallocCopyIdx = appendSnaps.findIndex(s => s.meta.ghosts?.length === 1 && s.meta.labels?.length === 2);
  assert.ok(reallocCopyIdx >= 0);

  const compiledCopy = carraylist.sceneCompiler.compile({
    snapA: appendSnaps[reallocCopyIdx - 1],
    snapB: appendSnaps[reallocCopyIdx],
    t: 0.5,
    theme: CORE_THEMES.light,
    hoveredRecordId: 'cell:old0'
  });

  assert.equal(compiledCopy.drawWorld, undefined);
  assert.ok(compiledCopy.pointers.some(p => p.id === 'ptr:p_list' && p.label === 'p_list'));
  assert.ok(compiledCopy.records.some(r => r.id === 'struct:elements'));
  assert.ok(compiledCopy.records.some(r => r.id === 'struct:capacity'));
  assert.ok(compiledCopy.records.some(r => r.id === 'struct:size'));
  assert.ok(compiledCopy.connectors.some(c => c.id === 'struct:elements:arrow'));
  assert.ok(compiledCopy.overlays.some(o => o.kind === 'textLabel' && o.text === 'old elements'));
  assert.ok(compiledCopy.overlays.some(o => o.kind === 'textLabel' && o.text === 'new elements'));
  assert.ok(compiledCopy.records.some(r => r.id === 'ghost:copy0'));

  const hoveredOld0 = compiledCopy.records.find(r => r.id === 'cell:old0');
  assert.ok(hoveredOld0);
  assert.equal(hoveredOld0.ringColor, CORE_THEMES.light.RING_FOCUS);
  assert.match(hoveredOld0.tooltip.text, /Index: 0 \| Value: 10 \| Active element/);

  // Verify fromId interpolation smoothly moves migrated cells (`new0` -> `c0`)
  const freedIdx = appendSnaps.findIndex(s => s.meta.cells.some(c => c.fromId === 'new0'));
  assert.ok(freedIdx > 0);
  const midMorph = carraylist.sceneCompiler.compile({
    snapA: appendSnaps[freedIdx - 1],
    snapB: appendSnaps[freedIdx],
    t: 0.5,
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  const c0Mid = midMorph.records.find(r => r.id === 'cell:c0');
  assert.ok(c0Mid);
  assert.ok(c0Mid.y > carraylist.VISUAL.arrayTopY && c0Mid.y < carraylist.VISUAL.reallocNewArrayY);

  // 2. Get emits temporary pointer and boxFlash
  const recGet = new carraylist.SnapshotRecorder(model.state);
  model.get(1, recGet);
  const getSnaps = wrapSnaps(recGet.snapshots);
  const getPtrSnap = getSnaps.find(s => (s.meta.ptrs || []).length > 0);
  const compiledGet = carraylist.sceneCompiler.compile({
    snapA: getPtrSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledGet.pointers.some(p => p.label === 'elements[1]'));
  assert.ok(compiledGet.connectors.some(c => c.id === 'ptr:pget:arrow'));
  assert.ok(compiledGet.overlays.some(o => o.kind === 'boxFlash'));
  assert.equal(compiledGet.animated, true);

  // 3. Delete emits crossCells, moves arrows, flashSize, and unused warm cell tooltip
  const recDel = new carraylist.SnapshotRecorder(model.state);
  model.deleteAt(0, recDel);
  const delSnaps = wrapSnaps(recDel.snapshots);

  const crossSnap = delSnaps.find(s => (s.meta.crossCells || []).length > 0);
  const compiledCross = carraylist.sceneCompiler.compile({
    snapA: crossSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  assert.ok(compiledCross.overlays.some(o => o.kind === 'cross'));
  assert.equal(compiledCross.animated, true);

  const moveSnap = delSnaps.find(s => (s.meta.moves || []).length > 0);
  const compiledMove = carraylist.sceneCompiler.compile({
    snapA: moveSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledMove.connectors.some(c => c.id.startsWith('move:')));

  const flashSizeSnap = delSnaps.find(s => s.meta.flashSize);
  const compiledFlashSize = carraylist.sceneCompiler.compile({
    snapA: flashSizeSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledFlashSize.overlays.some(o => o.id === 'flash:struct:size' && o.kind === 'circleFlash'));

  const finalDel = carraylist.sceneCompiler.compile({
    snapA: delSnaps[delSnaps.length - 1],
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  const unusedCell = finalDel.records.find(r => r.id === 'cell:c2');
  assert.ok(unusedCell);
  assert.equal(unusedCell.cells[0].fill, CORE_THEMES.light.WARM_CELL_BG);
  assert.match(unusedCell.tooltip.text, /Unused \(outside size\)/);
});
