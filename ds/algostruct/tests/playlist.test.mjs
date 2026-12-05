import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct(['apps/playlist/model.js']);
const { EMPTY_PLAYLIST, ListUtils, PlayListModel, createPlayListTrace } = AlgoStruct.domains.playlist;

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

test('PlayListModel emits 4-phase assignment snapshots and transition steps', () => {
  const model = new PlayListModel(EMPTY_PLAYLIST);
  const tr = createPlayListTrace(model.state);
  model.insertFront('Aurora', tr);

  const hasGreen = tr.snapshots.some(s => (s.meta.greenStruct?.length ?? 0) > 0 || (s.meta.greenPtrs?.length ?? 0) > 0);
  const hasFlash = tr.snapshots.some(s => Boolean(s.meta.flashStruct || (s.meta.flashPtrs?.length ?? 0) > 0));
  const hasRed = tr.snapshots.some(s => (s.meta.redStruct?.length ?? 0) > 0);
  const hasTransition = tr.snapshots.some(s => s.kind === 'transition');

  assert.ok(hasGreen);
  assert.ok(hasFlash);
  assert.ok(hasRed);
  assert.ok(hasTransition);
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
