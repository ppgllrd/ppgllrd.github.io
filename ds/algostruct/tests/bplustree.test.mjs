import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const BPLUS_SCRIPTS = [
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'apps/bplustree/model.js',
  'apps/bplustree/layout.js',
  'apps/bplustree/adapter.js',
  'apps/bplustree/descriptor.js'
];

function loadDomain() {
  const AlgoStruct = loadAlgoStruct(BPLUS_SCRIPTS);
  return { AlgoStruct, domain: AlgoStruct.domains.bplustree, core: AlgoStruct.core };
}

test('bplustree satisfies B+ invariants across orders 3, 4, and 5 for bulk inserts and deletes', () => {
  const { domain } = loadDomain();
  const seq = [45, 12, 88, 3, 67, 29, 91, 54, 18, 72, 6, 39, 81, 23, 60, 15, 99, 33, 50, 77, 1, 41, 64, 27, 85];

  for (const order of domain.VALID_ORDERS) {
    const tree = new domain.BPlusTree(null, order, domain.NATURAL_INT_COMPARATOR);
    const inserted = [];
    for (const v of seq) {
      assert.equal(tree.insert(v, null), true);
      inserted.push(v);
      const check = domain.validate(tree._snap());
      assert.equal(check.valid, true, `Order ${order} insert ${v} invalid: ${check.errors.join('; ')}`);
      assert.deepEqual(check.keys, [...inserted].sort((a, b) => a - b));
    }

    // Duplicate insert rejected cleanly
    assert.equal(tree.insert(45, null), false);
    assert.equal(domain.validate(tree._snap()).valid, true);

    // Search hits and misses
    for (const v of seq) assert.equal(tree.search(v, null), true);
    assert.equal(tree.search(999, null), false);
    assert.equal(tree.search(-10, null), false);

    // Min, max, scanLeaves, rangeSearch
    assert.equal(tree.findMin(null), Math.min(...seq));
    assert.equal(tree.findMax(null), Math.max(...seq));
    assert.deepEqual(tree.scanLeaves(null), [...seq].sort((a, b) => a - b));
    const expectedRange = [...seq].sort((a, b) => a - b).filter(x => x >= 20 && x <= 70);
    assert.deepEqual(tree.rangeSearch(20, 70, null), expectedRange);

    // Delete in mixed order down to empty tree
    const delOrder = [...seq.slice(10), ...seq.slice(0, 10)];
    const remaining = new Set(seq);
    for (const v of delOrder) {
      assert.equal(tree.delete(v, null), true);
      remaining.delete(v);
      const check = domain.validate(tree._snap());
      assert.equal(check.valid, true, `Order ${order} delete ${v} invalid: ${check.errors.join('; ')}`);
      assert.deepEqual(check.keys, [...remaining].sort((a, b) => a - b));
    }
    assert.equal(tree.root, null);
    assert.equal(tree.delete(10, null), false);
  }
});

test('bplustree honors custom Comparator<T> (descending Integer order)', () => {
  const { domain } = loadDomain();
  const desc = (a, b) => (a > b ? -1 : a < b ? 1 : 0);
  const tree = new domain.BPlusTree(null, 4, desc);
  for (const v of [10, 40, 20, 50, 30, 60, 25, 35]) tree.insert(v, null);

  const check = domain.validate(tree._snap(), desc);
  assert.equal(check.valid, true, check.errors.join('; '));
  assert.deepEqual(check.keys, [60, 50, 40, 35, 30, 25, 20, 10]);
  assert.equal(tree.findMin(null), 60);
  assert.equal(tree.findMax(null), 10);
  assert.deepEqual(tree.rangeSearch(40, 20, null), [40, 35, 30, 25, 20]);
});

test('bplustree presets and copy-up vs push-up splits work and trace cleanly', () => {
  const { domain, core } = loadDomain();
  const init = domain.buildFromValues(domain.PRESETS.initial.values, domain.PRESETS.initial.order);
  assert.equal(domain.validate(init).valid, true);

  for (const name of ['split', 'cascade', 'borrow', 'merge', 'range']) {
    const p = domain.PRESETS[name];
    const tree = new domain.BPlusTree(null, p.order, domain.NATURAL_INT_COMPARATOR);
    for (const v of p.setup) tree.insert(v, null);
    const rec = new core.TraceRecorder(tree._snap(), domain.emptyMeta(), p.msg, 0, { getLayoutKey: s => s });
    if (p.op === 'insert') tree.insert(p.val, rec);
    else if (p.op === 'delete') tree.delete(p.val, rec);
    else tree.rangeSearch(p.lo, p.hi, rec);
    assert.ok(rec.snapshots.length >= 2, `Preset ${name} should emit animation steps`);
    assert.equal(domain.validate(tree._snap()).valid, true, `Preset ${name} violated B+ invariants`);
  }

  // Leaf split copies key up (exists in both leaf and parent)
  const sp = new domain.BPlusTree(null, 4);
  for (const v of [10, 20, 30]) sp.insert(v, null);
  const rec = new core.TraceRecorder(sp._snap(), domain.emptyMeta(), '', 0, { getLayoutKey: s => s });
  sp.insert(40, rec);
  assert.equal(sp.root.isLeaf, false);
  assert.equal(sp.root.keys[0], 30);
  assert.deepEqual(sp.root.children[0].keys, [10, 20]);
  assert.deepEqual(sp.root.children[1].keys, [30, 40]);
  assert.equal(sp.root.children[0].nextId, sp.root.children[1].id);
  assert.equal(sp.root.children[1].nextId, null);
  const splitSnap = rec.snapshots.find(s => s.meta?.splitInfo);
  assert.ok(splitSnap && splitSnap.meta.splitInfo.copyUp === true);
});

test('bplustree compiles borderless logical and struct scenes in light and dark themes and interpolates safely', () => {
  const { domain, core } = loadDomain();
  const stateA = domain.buildFromValues([10, 20, 30, 40, 50, 60, 70, 80], 4);
  const tree = new domain.BPlusTree(stateA, 4);
  const rec = new core.TraceRecorder(tree._snap(), domain.emptyMeta(), '', 0, { getLayoutKey: s => s });
  tree.insert(25, rec);

  for (const structView of [false, true]) {
    for (const mode of ['light', 'dark']) {
      const theme = core.CORE_THEMES[mode];
      const snapA = { ...rec.snapshots[0], resolved: domain.BPlusLayout.resolve(rec.snapshots[0], { structView }) };
      const snapB = { ...rec.snapshots[rec.snapshots.length - 1], resolved: domain.BPlusLayout.resolve(rec.snapshots[rec.snapshots.length - 1], { structView }) };

      for (const t of [0, 0.3, 0.55, 0.85, 1]) {
        const scene = domain.BPlusSceneCompiler.compile({
          snapA,
          snapB,
          t,
          theme,
          viewOpts: { structView, showNulls: true },
          hoveredRecordId: null
        });
        assert.ok(scene.records.length > 0, `Expected records for ${mode} structView=${structView} t=${t}`);
        if (t === 0 || t === 1) {
          const leafNextArrows = scene.connectors.filter(c => String(c.id).startsWith('leafnext:'));
          assert.ok(leafNextArrows.length >= 1, 'Should render horizontal leaf next pointer arrows');
        }
        // Ensure zero borders on logical node circles/capsules in both light & dark themes
        if (!structView) {
          for (const recObj of scene.records) {
            if (String(recObj.id).startsWith('node:') && !String(recObj.id).includes(':k:')) {
              if (recObj.shape === 'circle') {
                assert.equal(recObj.lineWidth, 0, `Logical circle ${recObj.id} must be borderless`);
              } else if (Array.isArray(recObj.cells)) {
                for (const cell of recObj.cells) {
                  assert.equal(cell.lineWidth, 0, `Logical capsule cell in ${recObj.id} must be borderless`);
                }
              }
            }
          }
        }
      }
    }
  }
});

test('bplustree files contain zero hardcoded hex/rgb color literals', () => {
  const colorRe = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(/;
  for (const file of ['model.js', 'layout.js', 'adapter.js', 'descriptor.js', 'app.js']) {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'apps', 'bplustree', file), 'utf8');
    assert.equal(colorRe.test(src), false, `Hardcoded color found in apps/bplustree/${file}`);
  }
});

test('bplustree uses generic comparable wording, element-by-element Iterator/Range, green final ribbon, clean final frames for all ops, and trimmed Range preset', () => {
  const { domain, core } = loadDomain();
  const desc = domain.descriptor;
  assert.ok(desc.helpSections[0].paragraphs[0].includes('generic ordered unique comparable elements'));
  const helpText = JSON.stringify(desc.helpSections);
  assert.equal(/comparator/i.test(helpText), false, 'Help text must not explicitly mention Comparator');
  assert.equal(/comparator/i.test(desc.subtitle), false, 'Subtitle must not explicitly mention Comparator');

  const init = domain.buildFromValues([10, 20, 30, 40, 50, 60, 70, 80], 4);
  const runOp = fn => {
    const tree = new domain.BPlusTree(init, 4);
    const rec = new core.TraceRecorder(tree._snap(), domain.emptyMeta(), '', 0, { getLayoutKey: s => s });
    fn(tree, rec);
    return { tree, snaps: rec.snapshots, lastMeta: rec.snapshots[rec.snapshots.length - 1].meta };
  };

  for (const [name, fn] of [
    ['insert', (t, r) => t.insert(25, r)],
    ['delete', (t, r) => t.delete(10, r)],
    ['search hit', (t, r) => t.search(30, r)],
    ['search miss', (t, r) => t.search(99, r)],
    ['iterator', (t, r) => t.scanLeaves(r)],
    ['range', (t, r) => t.rangeSearch(20, 60, r)],
    ['min', (t, r) => t.findMin(r)],
    ['max', (t, r) => t.findMax(r)]
  ]) {
    const { lastMeta } = runOp(fn);
    assert.equal(lastMeta.highlights.size, 0, `${name} final frame should have no node highlights`);
    assert.equal(lastMeta.keyHighlights.size, 0, `${name} final frame should have no key highlights`);
    assert.equal(lastMeta.badgeOverrides.size, 0, `${name} final frame should have no badges/chips`);
    assert.equal(lastMeta.pathIds.length, 0, `${name} final frame should clear pathIds`);
    assert.equal(lastMeta.leafPathIds.length, 0, `${name} final frame should clear leafPathIds`);
    assert.equal(lastMeta.floating, null, `${name} final frame should clear floating probe`);
    assert.equal(lastMeta.sequence.length, 0, `${name} final frame should clear sequence ribbon`);
  }

  // Iterator yields elements one-by-one, highlighting only that element, then green final ribbon, then clean tree
  const iter = runOp((t, r) => t.scanLeaves(r));
  const iterItemSnaps = iter.snaps.filter(s => s.meta.sequence.length > 0 && s.meta.sequenceHighlightLast);
  assert.equal(iterItemSnaps.length, 8, 'Iterator should emit one step per element');
  iterItemSnaps.forEach((s, idx) => {
    assert.equal(s.meta.sequence.length, idx + 1);
    assert.equal(s.meta.highlights.size, 0, 'Iterator step should not highlight whole leaf');
    assert.equal(s.meta.keyHighlights.size, 1, 'Iterator step should highlight exactly one element');
    assert.equal(s.meta.sequenceLabel, 'Iterator:');
  });
  const iterSummary = iter.snaps[iter.snaps.length - 2].meta;
  assert.equal(iterSummary.sequence.length, 8);
  assert.equal(iterSummary.sequenceHighlightLast, false, 'Penultimate Iterator frame should show all ribbon chips in green');

  // Min and Max penultimate frames highlight ONLY the single target element
  const minRes = runOp((t, r) => t.findMin(r));
  const minPenult = minRes.snaps[minRes.snaps.length - 2].meta;
  assert.equal(minPenult.highlights.size, 0);
  assert.equal(minPenult.pathIds.length, 0);
  assert.equal(minPenult.keyHighlights.size, 1);
  assert.ok([...minPenult.keyHighlights.keys()][0].endsWith(':10'));

  const maxRes = runOp((t, r) => t.findMax(r));
  const maxPenult = maxRes.snaps[maxRes.snaps.length - 2].meta;
  assert.equal(maxPenult.highlights.size, 0);
  assert.equal(maxPenult.pathIds.length, 0);
  assert.equal(maxPenult.keyHighlights.size, 1);
  assert.ok([...maxPenult.keyHighlights.keys()][0].endsWith(':80'));

  // Range preset excludes both leftmost and rightmost leaves completely
  const rp = domain.PRESETS.range;
  const rTree = new domain.BPlusTree(null, rp.order);
  for (const v of rp.setup) rTree.insert(v, null);
  const rLeaves = domain.collectLeaves(rTree.root);
  assert.ok(rLeaves.length >= 4);
  const leftLeaf = rLeaves[0].keys;
  const rightLeaf = rLeaves[rLeaves.length - 1].keys;
  const rRec = new core.TraceRecorder(rTree._snap(), domain.emptyMeta(), '', 0, { getLayoutKey: s => s });
  const rSeq = rTree.rangeSearch(rp.lo, rp.hi, rRec);
  assert.ok(rSeq.length >= 2);
  assert.equal(rSeq.some(x => leftLeaf.includes(x)), false, 'Range preset must exclude leftmost leaf');
  assert.equal(rSeq.some(x => rightLeaf.includes(x)), false, 'Range preset must exclude rightmost leaf');
  const rSummary = rRec.snapshots[rRec.snapshots.length - 2].meta;
  assert.equal(rSummary.sequenceHighlightLast, false, 'Penultimate Range frame should show all ribbon chips in green');
});
