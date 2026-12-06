import assert from 'node:assert/strict';
import test from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { SinglyListNode } from '../singly/model';
import { interpolateLinkedMeta, LinkedSceneCompiler } from './adapter';
import { LinkedListModel, LinkedSnapshotRecorder } from './model';

test('scene displays first, last and size fields with matching theme colors', () => {
  const model = new LinkedListModel(Object.freeze([1, 2].map(n => new SinglyListNode(n))));
  const recorder = new LinkedSnapshotRecorder(model.items);
  recorder.emit('ready', model.buildBaseNodes(), { statsItems: model.items, preserveLinks: true });
  const snapshot = { ...recorder.snapshots[0], resolved: recorder.snapshots[0].meta };
  for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const scene = LinkedSceneCompiler.compile({
      snapA: snapshot, snapB: null, t: 0, rawMorphProgress: 0, playbackState: 'IDLE',
      theme, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null
    });
    assert.equal(scene.records.find(r => r.id === 'struct:size')?.headerLabel?.text, '2');
    assert.equal(scene.records.find(r => r.id === 'struct:last')?.y, 213);
    assert.equal(scene.pointers?.find(p => p.id === 'ptr:p_list')?.fill, theme.LIST_BG);
    const arrow = scene.connectors?.find(c => c.id === 'struct:last:arrow');
    assert.equal(arrow?.route, 'tailArrow');
    assert.equal(arrow?.x2, 534);
    assert.equal(arrow?.y2, 213);
  }
});

test('tail pointer interpolates from NULL and retains freed-node coordinates', () => {
  const model = new LinkedListModel();
  const recorder = new LinkedSnapshotRecorder();
  model.append(1, recorder);
  const write = recorder.snapshots.findIndex(s => s.meta.redPLast);
  const before = recorder.snapshots[write - 1].meta;
  const after = recorder.snapshots[write].meta;
  const midpoint = interpolateLinkedMeta(before, after, 0.5);
  assert.deepEqual(midpoint.lastTip, { x: (234 + 360) / 2, y: (242 + 136) / 2 });
  const clear = new LinkedSnapshotRecorder(model.items);
  model.clear(clear);
  const dangling = clear.snapshots.find(s => s.meta.lastDangling)!;
  const snap = { ...dangling, resolved: dangling.meta };
  const scene = LinkedSceneCompiler.compile({
    snapA: snap, snapB: null, t: 0, rawMorphProgress: 0, playbackState: 'STEP_WAIT',
    theme: CORE_THEMES.dark, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null
  });
  const arrow = scene.connectors?.find(c => c.id === 'struct:last:arrow');
  assert.equal(arrow?.color, CORE_THEMES.dark.DANGLING);
  assert.equal(arrow?.x2, 360);
  assert.equal(arrow?.y2, 213);
});

test('all insertion, removal and clear snapshots compile between steps', () => {
  const model = new LinkedListModel(Object.freeze([1, 2, 3].map(n => new SinglyListNode(n))));
  for (const op of [
    (recorder: LinkedSnapshotRecorder) => model.insert(1, 4, recorder),
    (recorder: LinkedSnapshotRecorder) => model.deleteAt(2, recorder),
    (recorder: LinkedSnapshotRecorder) => model.clear(recorder)
  ]) {
    const recorder = new LinkedSnapshotRecorder(model.items);
    op(recorder);
    const snapshots = recorder.snapshots.map(s => ({ ...s, resolved: s.meta }));
    for (let i = 0; i < snapshots.length - 1; i++) {
      for (const t of [0, 0.5, 0.99]) {
        const scene = LinkedSceneCompiler.compile({
          snapA: snapshots[i], snapB: snapshots[i + 1], t, rawMorphProgress: t,
          playbackState: 'MORPH', theme: CORE_THEMES.light, viewOpts: {},
          hoveredRecordId: null, dimGroupIds: null
        });
        for (const arrow of scene.connectors ?? []) {
          assert.ok([arrow.x1, arrow.y1, arrow.x2, arrow.y2].every(Number.isFinite), arrow.id);
        }
      }
    }
  }
});
