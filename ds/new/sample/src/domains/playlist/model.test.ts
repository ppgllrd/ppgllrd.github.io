import assert from 'node:assert/strict';
import test from 'node:test';
import { EMPTY_PLAYLIST, ListUtils, PlayListModel, createPlayListTrace } from './model';
import { DoublyLinkedListLayout } from './layout';
import { interpolatePlayListLayout, PlayListSceneCompiler } from './adapter';
import { CORE_THEMES } from '../../core/themes';

test('PlayListModel supports front, end, ordered, and relative insertions', () => {
  const model = new PlayListModel(EMPTY_PLAYLIST);
  const tr = createPlayListTrace(model.state);

  model.insertFront('Delta', tr);
  assert.deepEqual(ListUtils.toArray(model.state), ['Delta']);
  assert.equal(ListUtils.getPlayingName(model.state), 'Delta');

  model.insertFront('Alpha', tr);
  model.insertEnd('Echo', tr);
  assert.deepEqual(ListUtils.toArray(model.state), ['Alpha', 'Delta', 'Echo']);
  assert.equal(ListUtils.isSorted(model.state), true);

  model.insertOrder('Charlie', tr);
  assert.deepEqual(ListUtils.toArray(model.state), ['Alpha', 'Charlie', 'Delta', 'Echo']);

  assert.equal(model.insertRelative('Bravo', 'Alpha', true, tr), true);
  assert.equal(model.insertRelative('Zeta', 'Missing', true, tr), false);
  assert.deepEqual(ListUtils.toArray(model.state), ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo']);
});

test('PlayListModel emits 4-phase assignment snapshots and visualOnly flags', () => {
  const model = new PlayListModel(EMPTY_PLAYLIST);
  const tr = createPlayListTrace(model.state);
  model.insertFront('Aurora', tr);

  const hasGreen = tr.snapshots.some(s => (s.meta.greenStruct?.length ?? 0) > 0 || (s.meta.greenPtrs?.length ?? 0) > 0);
  const hasFlash = tr.snapshots.some(s => Boolean(s.meta.flashStruct || (s.meta.flashPtrs?.length ?? 0) > 0));
  const hasRed = tr.snapshots.some(s => (s.meta.redStruct?.length ?? 0) > 0);
  const hasVisualOnly = tr.snapshots.some(s => s.visualOnly);

  assert.ok(hasGreen);
  assert.ok(hasFlash);
  assert.ok(hasRed);
  assert.ok(hasVisualOnly);
});

test('PlayListModel handles playing navigation, deletion, sorting, and deleteAll', () => {
  const model = new PlayListModel(EMPTY_PLAYLIST);
  const tr = createPlayListTrace(model.state);
  model.insertEnd('Zephyr', tr);
  model.insertEnd('Moon', tr);
  model.insertEnd('Aurora', tr);

  assert.equal(ListUtils.getPlayingName(model.state), 'Zephyr');
  assert.equal(model.movePlaying(1, tr), true);
  assert.equal(ListUtils.getPlayingName(model.state), 'Moon');
  assert.equal(model.movePlaying(-1, tr), true);
  assert.equal(model.movePlaying(-1, tr), false);

  model.sortList(tr);
  assert.deepEqual(ListUtils.toArray(model.state), ['Aurora', 'Moon', 'Zephyr']);

  assert.equal(model.deleteSong('Moon', tr), true);
  assert.equal(model.deleteFront(tr), 'Aurora');
  assert.deepEqual(ListUtils.toArray(model.state), ['Zephyr']);

  model.deleteAll(tr);
  assert.equal(ListUtils.getSize(model.state), 0);
  assert.equal(ListUtils.getPlayingName(model.state), null);
});

test('playback states advance at pointer writes and finish at the model state', () => {
  const model = new PlayListModel(EMPTY_PLAYLIST);
  const insert = createPlayListTrace(model.state);
  model.insertFront('Alpha', insert);
  const firstWrite = insert.snapshots.findIndex(s => s.meta.redStruct.includes('first'));
  const playingWrite = insert.snapshots.findIndex(s => s.meta.redStruct.includes('playing'));
  assert.equal(ListUtils.getSize(insert.snapshots[firstWrite - 1].state), 0);
  assert.equal(ListUtils.getSize(insert.snapshots[firstWrite].state), 1);
  assert.equal(ListUtils.getPlayingName(insert.snapshots[playingWrite - 1].state), null);
  assert.equal(ListUtils.getPlayingName(insert.snapshots[playingWrite].state), 'Alpha');
  assert.deepEqual(insert.snapshots.at(-1)?.state, model.state);

  const remove = createPlayListTrace(model.state);
  model.deleteFront(remove);
  assert.deepEqual(remove.snapshots.at(-1)?.state, model.state);
});

test('playlist interpolates pointer tips and fades allocated and freed records', () => {
  const model = new PlayListModel(EMPTY_PLAYLIST);
  const trace = createPlayListTrace(model.state);
  model.insertFront('Alpha', trace);
  let previous: ReturnType<typeof DoublyLinkedListLayout.resolve> | null = null;
  const snapshots = trace.snapshots.map(snapshot => {
    const resolved = DoublyLinkedListLayout.resolve(snapshot, { stepMode: false }, previous);
    previous = resolved;
    return { ...snapshot, resolved };
  });
  const firstWrite = snapshots.findIndex(s => s.meta.redStruct.includes('first'));
  const before = snapshots[firstWrite - 1];
  const after = snapshots[firstWrite];
  const mid = interpolatePlayListLayout(before, after, 0.5);
  const target = after.resolved.nodes.find(n => n.id === after.meta.first)!;
  assert.equal(mid.firstTip?.x, (234 + target.x) / 2);
  assert.equal(mid.firstTip?.y, (273 + target.y + 28) / 2);

  const alloc = snapshots.findIndex(s => s.text.includes('malloc reserves'));
  const fading = interpolatePlayListLayout(snapshots[alloc - 1], snapshots[alloc], 0.25);
  assert.equal(fading.nodes[0].alpha, 0.4);
  const scene = PlayListSceneCompiler.compile({
    snapA: snapshots[alloc - 1], snapB: snapshots[alloc], t: 0.25, rawMorphProgress: 0.25,
    playbackState: 'MORPH', theme: CORE_THEMES.light, viewOpts: { stepMode: false },
    hoveredRecordId: null, dimGroupIds: null
  });
  assert.equal(scene.records.find(r => r.id.startsWith('node:'))?.alpha, 0.4);
  const removed = interpolatePlayListLayout(snapshots[alloc], snapshots[alloc - 1], 0.5);
  assert.equal(removed.nodes[0].alpha, 1 - 0.5 * 1.15);
});
