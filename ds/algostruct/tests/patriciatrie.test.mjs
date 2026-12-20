import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const PT_SCRIPTS = [
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'apps/patriciatrie/model.js',
  'apps/patriciatrie/layout.js',
  'apps/patriciatrie/adapter.js',
  'apps/patriciatrie/descriptor.js'
];

function loadDomain() {
  const AlgoStruct = loadAlgoStruct(PT_SCRIPTS);
  return { pt: AlgoStruct.domains.patriciatrie, core: AlgoStruct.core };
}

test('patriciatrie preserves compression invariants across splits, duplicates, prefixes, deletes, and merges', () => {
  const { pt } = loadDomain();
  const words = [
    'romane', 'romanus', 'romulus', 'rubens', 'ruber', 'rubicon', 'rubicundus',
    'rom', 'r', 'car', 'card', 'care', 'careful', 'cat', 'catalog', 'dog', 'dove'
  ];

  const t = new pt.PatriciaTrie(null);
  const expected = new Set();

  for (const w of words) {
    assert.equal(t.insert(w, null), true);
    expected.add(w);
    const check = pt.validate(t.root);
    assert.equal(check.valid, true, `After insert(${w}): ${check.errors.join('; ')}`);
    assert.deepEqual(check.words, [...expected].sort());
  }

  // Duplicate rejected
  assert.equal(t.insert('romane', null), false);
  assert.equal(pt.validate(t.root).valid, true);

  // Search checks
  for (const w of words) assert.equal(t.search(w, null), true);
  assert.equal(t.search('roma', null), false); // prefix only
  assert.equal(t.search('rub', null), false); // prefix only
  assert.equal(t.search('romanex', null), false);

  // Mid-edge and node-aligned startsWith
  assert.deepEqual(t.startsWith('ru', null), ['rubens', 'ruber', 'rubicon', 'rubicundus']);
  assert.deepEqual(t.startsWith('rubi', null), ['rubicon', 'rubicundus']);
  assert.deepEqual(t.startsWith('rubicu', null), ['rubicundus']);
  assert.deepEqual(t.startsWith('xyz', null), []);

  // Longest prefix
  assert.equal(t.longestPrefix('romanesque', null), 'romane');
  assert.equal(t.longestPrefix('carefully', null), 'careful');
  assert.equal(t.longestPrefix('zebra', null), null);

  // Alphabetical DFS
  assert.deepEqual(t.allWords(null), [...expected].sort());

  // Stats show real compression savings vs plain Trie
  const stats = pt.countStats(t.root);
  assert.ok(stats.savedNodes > 0, 'Patricia Trie should save nodes vs plain Trie');

  // Delete everything, checking merge/prune compression invariant at every step
  const delOrder = [...words].reverse();
  for (const w of delOrder) {
    assert.equal(t.delete(w, null), true);
    expected.delete(w);
    const check = pt.validate(t.root);
    assert.equal(check.valid, true, `After delete(${w}): ${check.errors.join('; ')}`);
    assert.deepEqual(check.words, [...expected].sort());
  }
  assert.equal(t.delete('romane', null), false);
  assert.equal(pt.countStats(t.root).words, 0);
});

test('patriciatrie ends all operations with clean resting frame and green final ribbon for Words/StartsWith', () => {
  const { pt, core } = loadDomain();
  const base = new pt.PatriciaTrie(null);
  for (const w of pt.PRESETS[0].words) base.insert(w, null);

  const runOp = fn => {
    const t = new pt.PatriciaTrie(base.root);
    const rec = new core.TraceRecorder(t._snap(), pt.emptyMeta(), '', 0, { getLayoutKey: s => s });
    fn(t, rec);
    return { snaps: rec.snapshots, lastMeta: rec.snapshots[rec.snapshots.length - 1].meta };
  };

  for (const [name, fn] of [
    ['insert split', (t, r) => t.insert('roman', r)],
    ['insert leaf', (t, r) => t.insert('alpha', r)],
    ['delete merge', (t, r) => t.delete('romulus', r)],
    ['search hit', (t, r) => t.search('ruber', r)],
    ['search miss', (t, r) => t.search('rub', r)],
    ['startsWith', (t, r) => t.startsWith('rubi', r)],
    ['longestPrefix', (t, r) => t.longestPrefix('romanes', r)],
    ['allWords', (t, r) => t.allWords(r)]
  ]) {
    const { lastMeta } = runOp(fn);
    assert.equal(lastMeta.highlights.size, 0, `${name} final frame should clear highlights`);
    assert.equal(lastMeta.pathIds.length, 0, `${name} final frame should clear pathIds`);
    assert.equal(lastMeta.processedIds.length, 0, `${name} final frame should clear processedIds`);
    assert.equal(lastMeta.floating, null, `${name} final frame should clear floating probe`);
    assert.equal(lastMeta.sequence.length, 0, `${name} final frame should clear ribbon`);
  }

  const wordsRes = runOp((t, r) => t.allWords(r));
  const penultWords = wordsRes.snaps[wordsRes.snaps.length - 2].meta;
  assert.equal(penultWords.sequenceHighlightLast, false);
  assert.equal(penultWords.sequence.length, pt.PRESETS[0].words.length);

  const pfxRes = runOp((t, r) => t.startsWith('rubi', r));
  const penultPfx = pfxRes.snaps[pfxRes.snaps.length - 2].meta;
  assert.equal(penultPfx.sequenceHighlightLast, false);
  assert.deepEqual(penultPfx.sequence, ['rubicon', 'rubicundus']);
});

test('patriciatrie compiles borderless logical and struct scenes in light and dark themes and interpolates splits', () => {
  const { pt, core } = loadDomain();
  const base = new pt.PatriciaTrie(null);
  for (const w of ['romane', 'romanus', 'ruber']) base.insert(w, null);
  const t = new pt.PatriciaTrie(base.root);
  const rec = new core.TraceRecorder(t._snap(), pt.emptyMeta(), '', 0, { getLayoutKey: s => s });
  t.insert('romulus', rec);

  for (const structView of [false, true]) {
    for (const mode of ['light', 'dark']) {
      const theme = core.CORE_THEMES[mode];
      const snapA = { ...rec.snapshots[0], resolved: pt.PatriciaLayout.resolve(rec.snapshots[0], { structView }) };
      const snapB = { ...rec.snapshots[rec.snapshots.length - 1], resolved: pt.PatriciaLayout.resolve(rec.snapshots[rec.snapshots.length - 1], { structView }) };

      for (const frac of [0, 0.35, 0.7, 1]) {
        const scene = pt.PatriciaSceneCompiler.compile({
          snapA,
          snapB,
          t: frac,
          theme,
          viewOpts: { structView, showEndBadges: true, showPrefixes: true },
          hoveredRecordId: null
        });
        assert.ok(scene.records.length >= 3);
        if (!structView) {
          for (const recObj of scene.records) {
            if (String(recObj.id).startsWith('node:')) {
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

test('patriciatrie files contain zero hardcoded hex/rgb color literals', () => {
  const colorRe = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(/;
  for (const file of ['model.js', 'layout.js', 'adapter.js', 'descriptor.js', 'app.js']) {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'apps', 'patriciatrie', file), 'utf8');
    assert.equal(colorRe.test(src), false, `Hardcoded color found in apps/patriciatrie/${file}`);
  }
});
