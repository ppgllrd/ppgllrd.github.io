import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function loadSkipList() {
  return loadAlgoStruct([
    'shared/js/core/visualPrimitives.js',
    'shared/js/core/visualComponents.js',
    'shared/js/core/semanticScene.js',
    'apps/skiplist/model.js',
    'apps/skiplist/layout.js',
    'apps/skiplist/adapter.js',
    'apps/skiplist/descriptor.js'
  ]);
}

function makeRecorder() {
  const frames = [];
  return {
    frames,
    emit(state, opts = {}) {
      frames.push({ state, meta: opts.meta, text: opts.text, duration: opts.duration });
    }
  };
}

function assertCleanFinalFrame(frame, label) {
  assert.ok(frame, `${label}: expected at least one emitted frame`);
  const m = frame.meta;
  assert.ok(m, `${label}: final frame missing meta`);
  assert.equal(m.highlights.size, 0, `${label}: final frame should have no node highlights`);
  assert.equal(m.cellHighlights.size, 0, `${label}: final frame should have no cell highlights`);
  assert.equal(m.activeEdges.length, 0, `${label}: final frame should have no activeEdges`);
  assert.equal(m.activeDrops.length, 0, `${label}: final frame should have no activeDrops`);
  assert.equal(m.updateBadges.size, 0, `${label}: final frame should have no updateBadges`);
  assert.equal(m.floating, null, `${label}: final frame should have no floating probe`);
  assert.equal(m.coinInfo, null, `${label}: final frame should have no coinInfo`);
  assert.equal(m.sequence.length, 0, `${label}: final frame should have empty sequence ribbon`);
}

test('skiplist invariants hold across deterministic and randomized inserts, duplicates, deletes, and collapse to empty', () => {
  const AS = loadSkipList();
  const sl = AS.domains.skiplist;

  // Deterministic preset
  const initState = sl.buildFromSpecs(sl.PRESETS.initial.specs);
  let check = sl.validate(initState);
  assert.equal(check.valid, true, check.errors.join('; '));
  assert.deepEqual(check.values, [5, 12, 18, 25, 34, 42, 55, 68]);
  assert.equal(initState.level, 3); // height 4 on node 42

  // Promote demo raises level to L4
  const tree = new sl.SkipList(initState);
  assert.equal(tree.insert(30, null, { forcedHeight: 5 }), true);
  assert.equal(tree.state.level, 4);
  assert.equal(sl.validate(tree.state).valid, true);

  // Duplicate insert is rejected
  assert.equal(tree.insert(30, null, { forcedHeight: 2 }), false);
  assert.equal(tree.state.size, 9);
  assert.equal(sl.validate(tree.state).valid, true);

  // Delete tallest nodes collapses active levels
  assert.equal(tree.delete(30), true);
  assert.equal(tree.state.level, 3);
  assert.equal(tree.delete(42), true);
  assert.equal(tree.state.level, 2);
  assert.equal(sl.validate(tree.state).valid, true);

  // Delete non-existent
  assert.equal(tree.delete(999), false);

  // Seeded PRNG stress test
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const randTree = new sl.SkipList(sl.createEmptyState(sl.MAX_LEVEL, 0.5));
  const inserted = [];
  for (let i = 0; i < 40; i++) {
    const val = (i * 7 + 3) % 97;
    if (randTree.insert(val, null, { rng })) inserted.push(val);
    const v = sl.validate(randTree.state);
    assert.equal(v.valid, true, `After insert ${val}: ${v.errors.join('; ')}`);
  }
  const sortedExpected = [...inserted].sort((a, b) => a - b);
  assert.deepEqual(randTree.iterator(), sortedExpected);

  for (const val of inserted) {
    assert.equal(randTree.delete(val), true);
    const v = sl.validate(randTree.state);
    assert.equal(v.valid, true, `After delete ${val}: ${v.errors.join('; ')}`);
  }
  assert.equal(randTree.state.size, 0);
  assert.equal(randTree.state.level, 0);
  assert.equal(randTree.findMin(), null);
  assert.equal(randTree.findMax(), null);
  assert.deepEqual(randTree.iterator(), []);
});

test('all skiplist operations end on a clean unhighlighted resting frame and iterator/range finish ribbon in green', () => {
  const AS = loadSkipList();
  const sl = AS.domains.skiplist;
  const initState = sl.buildFromSpecs(sl.PRESETS.initial.specs);

  // Search hit & miss
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    assert.equal(t.search(55, rec), true);
    assertCleanFinalFrame(rec.frames.at(-1), 'search hit');
  }
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    assert.equal(t.search(33, rec), false);
    assertCleanFinalFrame(rec.frames.at(-1), 'search miss');
  }

  // Insert & duplicate
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    assert.equal(t.insert(30, rec, { forcedHeight: 5 }), true);
    assertCleanFinalFrame(rec.frames.at(-1), 'insert');
  }
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    assert.equal(t.insert(18, rec), false);
    assertCleanFinalFrame(rec.frames.at(-1), 'insert duplicate');
  }

  // Delete hit & miss
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    assert.equal(t.delete(42, rec), true);
    assertCleanFinalFrame(rec.frames.at(-1), 'delete hit');
  }
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    assert.equal(t.delete(77, rec), false);
    assertCleanFinalFrame(rec.frames.at(-1), 'delete miss');
  }

  // Min & Max highlight only single element before final clean frame
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    assert.equal(t.findMin(rec), 5);
    const penult = rec.frames.at(-2);
    assert.equal(penult.meta.cellHighlights.size, 1);
    assert.equal([...penult.meta.cellHighlights.values()][0], 'FOUND');
    assertCleanFinalFrame(rec.frames.at(-1), 'findMin');
  }
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    assert.equal(t.findMax(rec), 68);
    const penult = rec.frames.at(-2);
    assert.equal(penult.meta.cellHighlights.size, 1);
    assert.equal([...penult.meta.cellHighlights.values()][0], 'FOUND');
    assertCleanFinalFrame(rec.frames.at(-1), 'findMax');
  }

  // Iterator emits one by one, penultimate ribbon all green (sequenceHighlightLast: false), then clean frame
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    const seq = t.iterator(rec);
    assert.deepEqual(seq, [5, 12, 18, 25, 34, 42, 55, 68]);
    assert.equal(rec.frames.length, seq.length + 2);
    for (let i = 0; i < seq.length; i++) {
      assert.deepEqual(rec.frames[i].meta.sequence, seq.slice(0, i + 1));
      assert.equal(rec.frames[i].meta.sequenceHighlightLast, true);
    }
    const penult = rec.frames.at(-2);
    assert.deepEqual(penult.meta.sequence, seq);
    assert.equal(penult.meta.sequenceHighlightLast, false);
    assertCleanFinalFrame(rec.frames.at(-1), 'iterator');
  }

  // Range emits one by one, penultimate ribbon all green, then clean frame
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    const seq = t.rangeSearch(18, 55, rec);
    assert.deepEqual(seq, [18, 25, 34, 42, 55]);
    const penult = rec.frames.at(-2);
    assert.deepEqual(penult.meta.sequence, seq);
    assert.equal(penult.meta.sequenceHighlightLast, false);
    assertCleanFinalFrame(rec.frames.at(-1), 'rangeSearch');
  }

  // Range miss / invalid
  {
    const t = new sl.SkipList(initState);
    const rec = makeRecorder();
    assert.deepEqual(t.rangeSearch(100, 200, rec), []);
    assertCleanFinalFrame(rec.frames.at(-1), 'range miss');
  }
});

test('skiplist compiles borderless logical and struct scenes cleanly in light and dark themes with interpolation', () => {
  const AS = loadSkipList();
  const sl = AS.domains.skiplist;
  const { CORE_THEMES } = AS.core;

  const stateA = sl.buildFromSpecs(sl.PRESETS.initial.specs);
  const tInst = new sl.SkipList(stateA);
  const rec = makeRecorder();
  tInst.insert(30, rec, { forcedHeight: 5 });
  const stateB = tInst.state;
  const midMeta = rec.frames.find(f => f.meta.coinInfo)?.meta || sl.emptyMeta();

  for (const mode of ['light', 'dark']) {
    const theme = CORE_THEMES[mode];
    for (const structView of [false, true]) {
      const viewOpts = { structView, showNulls: true, showUpdates: true };
      const snapA = {
        state: stateA,
        meta: midMeta,
        resolved: sl.SkipListLayout.resolve({ state: stateA }, viewOpts)
      };
      const snapB = {
        state: stateB,
        meta: sl.emptyMeta(),
        resolved: sl.SkipListLayout.resolve({ state: stateB }, viewOpts)
      };

      for (const t of [0, 0.35, 0.7, 1]) {
        const scene = sl.SkipListSceneCompiler.compile({
          snapA,
          snapB,
          t,
          theme,
          viewOpts,
          hoveredRecordId: null
        });
        assert.ok(scene && Array.isArray(scene.records) && scene.records.length > 0);
        // Ensure every node cell is borderless
        for (const r of scene.records) {
          for (const cell of r.cells || []) {
            assert.equal(cell.lineWidth || 0, 0, `${mode} struct=${structView} t=${t} record=${r.id} should be borderless`);
          }
        }
      }
    }
  }
});

test('apps/skiplist/*.js contain zero hardcoded hex/rgb/hsl color literals', () => {
  const dir = path.join(ROOT_DIR, 'apps', 'skiplist');
  const colorRe = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/;
  const violations = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.js')) continue;
    const content = fs.readFileSync(path.join(dir, name), 'utf8');
    content.split('\n').forEach((line, idx) => {
      if (colorRe.test(line)) violations.push(`${name}:${idx + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(violations, []);
});
