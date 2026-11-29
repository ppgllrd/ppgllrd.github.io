import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { TraceRecorder } from '../../core/trace';
import { AVLSceneCompiler } from '../avl/adapter';
import { AVLLayout } from '../avl/layout';
import { emptyAVLMeta, type AVLNode, type AVLTraceMeta } from '../avl/model';
import { DictionaryModel } from './model';

test('dictionary balances keys, replaces values, and preserves both fields on successor deletion', () => {
  const dict = new DictionaryModel();
  const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
  for (const [k, v] of [[30, 'sun'], [10, 'sky'], [20, 'sea'], [40, 'fox']] as const) {
    assert.equal(dict.insert(k, v, rec), 'inserted');
  }
  assert.equal(dict.root?.value, 20);
  assert.equal(dict.insert(30, 'new', rec), 'updated');
  assert.equal(dict.valueOf(30, rec), 'new');
  assert.equal(dict.isDefinedAt(10, rec), true);
  assert.equal(dict.isDefinedAt(99, rec), false);
  assert.equal(dict.findExtreme('L', rec)?.key, 10);
  assert.equal(dict.findExtreme('R', rec)?.value, 'fox');
  const before = dict.root;
  assert.equal(dict.delete(20, rec), true);
  assert.equal(dict.root?.value, 30);
  assert.equal(dict.root?.entryValue, 'new');
  assert.equal(before?.value, 20);
  assert.ok(rec.snapshots.some(s => s.meta.transfer?.label === '30: new'));
});

test('dictionary compiles key-value records, traces, and geometry in both themes and views', () => {
  const dict = new DictionaryModel();
  const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
  dict.insert(30, 'longvalue', rec);
  dict.insert(10, 'sky', rec);
  dict.insert(20, 'sea', rec);
  dict.delete(20, rec);
  for (const structView of [false, true]) {
    const opts = { dictionary: true, structView, showBalanceFactor: true, showNulls: true };
    const snaps = rec.snapshots.map(s => ({ ...s, resolved: AVLLayout.resolve(s, opts) }));
    for (let i = 0; i < snaps.length; i++) {
      for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
        const scene = AVLSceneCompiler.compile({
          snapA: snaps[i], snapB: snaps[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
          playbackState: 'MORPH', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
        });
        for (const record of scene.records.filter(r => r.id.startsWith('node:'))) {
          assert.ok(Number.isFinite(record.x) && Number.isFinite(record.y));
          if (structView) {
            assert.equal(record.w, 86.5);
            assert.equal(record.cells?.length, 6);
            assert.equal(record.cells?.[0].fieldLabel?.text, 'key');
            assert.equal(record.cells?.[1].fieldLabel?.text, 'value');
          } else {
            assert.equal(record.r, 30);
            assert.equal(record.textLines?.length, 2);
          }
        }
      }
    }
    const populated = snaps.find(s => s.state && s.state.right)!.resolved;
    const positions = [...populated.layout.values()];
    assert.equal(Math.max(...positions.map(p => p.y)), structView ? 226 : 156);
  }
});
