import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadRuntime() {
  const sandbox = {
    console,
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Boolean,
    RegExp,
    Error,
    JSON,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    performance: { now: () => 0 },
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    devicePixelRatio: 1
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const files = [
    'shared/js/core/themes.js',
    'shared/js/core/visualPrimitives.js',
    'shared/js/core/visualComponents.js',
    'shared/js/core/sceneInterpolation.js',
    'shared/js/core/semanticScene.js',
    'shared/js/core/trace.js',
    'shared/js/core/SceneEngine.js',
    'shared/js/ui/icons.js',
    'shared/js/ui/session.js',
    'shared/js/ui/chrome.js',
    'shared/js/appsCatalog.js',
    'apps/trie/model.js',
    'apps/trie/layout.js',
    'apps/trie/adapter.js',
    'apps/trie/descriptor.js',
    'apps/trie/app.js'
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return sandbox.AlgoStruct;
}

const plain = v => JSON.parse(JSON.stringify(v));

function makeRec(AlgoStruct, t) {
  return new AlgoStruct.core.TraceRecorder(t._snap(), AlgoStruct.domains.trie.emptyTrieMeta());
}

test('trie model: insert, shared prefixes, duplicate word, validation, search', () => {
  const AlgoStruct = loadRuntime();
  const trie = AlgoStruct.domains.trie;

  assert.equal(trie.normalizeWord('  Car '), 'car');
  assert.equal(trie.normalizeWord('car2'), null);
  assert.equal(trie.normalizeWord(''), null);
  assert.equal(trie.normalizeWord('a'.repeat(trie.MAX_WORD_LEN + 1)), null);

  const t = new trie.Trie(null);
  const rec = makeRec(AlgoStruct, t);

  assert.equal(t.insert('car', rec), true);
  assert.equal(t.insert('card', rec), true);
  assert.equal(t.insert('cart', rec), true);
  assert.equal(t.insert('cat', rec), true);
  assert.equal(t.insert('car', rec), false); // duplicate

  const stats = trie.countStats(t.root);
  assert.equal(stats.words, 4);
  assert.deepEqual(plain(stats.wordList), ['car', 'card', 'cart', 'cat']);
  assert.equal(t.contains('car'), true);
  assert.equal(t.contains('ca'), false);
  assert.equal(t.contains('dog'), false);

  // Floating probe emitted during insert
  assert.ok(rec.snapshots.some(s => s.meta?.floating && s.meta.floating.word === 'car'));

  // Search exact word -> found
  const recFound = makeRec(AlgoStruct, t);
  assert.equal(t.search('cart', recFound), true);
  assert.ok(
    recFound.snapshots.some(s => s.meta?.highlights?.get('t:cart') === 'FOUND'),
    'search should highlight found end-of-word node with FOUND'
  );

  // Search prefix-only -> false with PIVOT
  const recPrefix = makeRec(AlgoStruct, t);
  assert.equal(t.search('ca', recPrefix), false);
  assert.ok(
    recPrefix.snapshots.some(s => s.meta?.highlights?.get('t:ca') === 'PIVOT'),
    'search on prefix-only node should highlight with PIVOT'
  );

  // Search missing -> false with DELETE
  const recMiss = makeRec(AlgoStruct, t);
  assert.equal(t.search('cow', recMiss), false);
  assert.ok(
    recMiss.snapshots.some(s => [...(s.meta?.highlights?.values() || [])].includes('DELETE')),
    'search on missing path should emit DELETE highlight'
  );
});

test('trie model: startsWith autocomplete, longestPrefix, and alphabetical allWords', () => {
  const AlgoStruct = loadRuntime();
  const trie = AlgoStruct.domains.trie;
  const t = new trie.Trie(null);
  const silent = { emit() {} };
  for (const w of ['dove', 'car', 'do', 'cart', 'dog', 'cat', 'card']) {
    t.insert(w, silent);
  }

  // startsWith emits incremental sorted sequence
  const recSw = makeRec(AlgoStruct, t);
  t.startsWith('ca', recSw);
  const lastSw = recSw.snapshots[recSw.snapshots.length - 1];
  assert.deepEqual(plain(lastSw.meta.sequence), ['car', 'card', 'cart', 'cat']);
  assert.ok(
    recSw.snapshots.some(s => (s.meta?.sequence || []).length === 2),
    'startsWith should build sequence incrementally'
  );

  // startsWith missing prefix -> empty sequence
  const recSwMiss = makeRec(AlgoStruct, t);
  t.startsWith('zz', recSwMiss);
  const lastSwMiss = recSwMiss.snapshots[recSwMiss.snapshots.length - 1];
  assert.deepEqual(plain(lastSwMiss.meta.sequence), []);

  // longestPrefix finds deepest isEnd node
  const recLp = makeRec(AlgoStruct, t);
  t.longestPrefix('cartoon', recLp);
  const lastLp = recLp.snapshots[recLp.snapshots.length - 1];
  assert.ok(
    recLp.snapshots.some(s => s.meta?.highlights?.get('t:cart') === 'FOUND'),
    'longestPrefix("cartoon") should match "cart"'
  );
  assert.match(lastLp.text, /cart/i);

  // longestPrefix with no matching prefix
  const recLpNone = makeRec(AlgoStruct, t);
  t.longestPrefix('xyz', recLpNone);
  assert.ok(recLpNone.snapshots.every(s => s.meta?.highlights?.get('t:cart') !== 'FOUND'));

  // allWords emits lexicographically sorted words
  const recAll = makeRec(AlgoStruct, t);
  t.allWords(recAll);
  const lastAll = recAll.snapshots[recAll.snapshots.length - 1];
  assert.deepEqual(plain(lastAll.meta.sequence), ['car', 'card', 'cart', 'cat', 'do', 'dog', 'dove']);
});

test('trie model: delete keeps tree intact during search, unmarks prefix words, and prunes unused suffixes bottom-up', () => {
  const AlgoStruct = loadRuntime();
  const trie = AlgoStruct.domains.trie;
  const t = new trie.Trie(null);
  const silent = { emit() {} };
  for (const w of ['car', 'card', 'cart', 'cat', 'do', 'dog', 'dove']) {
    t.insert(w, silent);
  }

  const initialNodeCount = trie.countStats(t.root).nodes;

  // Delete "car" (still prefix of card & cart): unmarks isEnd without pruning any node
  const recCar = makeRec(AlgoStruct, t);
  const beforeUnmarkJson = JSON.stringify(t.root);
  assert.equal(t.delete('car', recCar), true);
  assert.equal(t.contains('car'), false);
  assert.equal(t.contains('card'), true);
  assert.equal(t.contains('cart'), true);
  assert.equal(trie.countStats(t.root).nodes, initialNodeCount, 'deleting "car" must not prune shared prefix nodes');

  // Verify search phase snapshots kept tree structure identical before unmark
  const searchSnaps = recCar.snapshots.filter(s => s.meta?.floating && !(s.meta?.crossedEndIds || []).length);
  assert.ok(searchSnaps.length >= 3, 'delete should animate character-by-character search');
  assert.equal(JSON.stringify(searchSnaps[0].state), beforeUnmarkJson);
  assert.ok(
    recCar.snapshots.some(s => (s.meta?.crossedEndIds || []).includes('t:car')),
    'delete should emit crossedEndIds when unmarking isEnd'
  );

  // Delete "dove" (unique suffix 'v', 'e' under "do"): prunes 'e' then 'v', stops at 'o' (isEnd=true)
  const recDove = makeRec(AlgoStruct, t);
  assert.equal(t.delete('dove', recDove), true);
  assert.equal(t.contains('dove'), false);
  assert.equal(t.contains('do'), true);
  assert.equal(t.contains('dog'), true);
  assert.ok(
    recDove.snapshots.some(s => (s.meta?.crossedNodeIds || []).includes('t:dove')),
    'delete("dove") should cross out leaf node t:dove'
  );
  assert.ok(
    recDove.snapshots.some(s => (s.meta?.crossedNodeIds || []).includes('t:dov')),
    'delete("dove") should prune t:dov'
  );
  assert.equal(
    recDove.snapshots.some(s => (s.meta?.crossedNodeIds || []).includes('t:do')),
    false,
    'delete("dove") must stop before pruning t:do because "do" is a stored word'
  );
  assert.equal(trie.countStats(t.root).nodes, initialNodeCount - 2);

  // Delete missing word -> returns false and leaves tree untouched
  const recMiss = makeRec(AlgoStruct, t);
  const beforeMiss = trie.countStats(t.root).nodes;
  assert.equal(t.delete('ghost', recMiss), false);
  assert.equal(trie.countStats(t.root).nodes, beforeMiss);
});

test('trie scene compiler: circle view, struct view, level guides, End badge, prefix pills, sequenceRibbon, delete crosses, light/dark', () => {
  const AlgoStruct = loadRuntime();
  const trie = AlgoStruct.domains.trie;
  const app = AlgoStruct.getApp('trie');
  assert.ok(app, 'trie app must be registered');

  const { state } = app.buildInitial();
  const t = new trie.Trie(state);
  const rec = makeRec(AlgoStruct, t);
  t.startsWith('ca', rec);
  const activeSnap = rec.snapshots[rec.snapshots.length - 1];

  const circleOpts = { showEndBadges: true, showPrefixes: true, structView: false };
  const structOpts = { showEndBadges: true, showPrefixes: false, structView: true };
  const resolvedCircle = app.layoutEngine.resolve(activeSnap, circleOpts);
  const resolvedStruct = app.layoutEngine.resolve(activeSnap, structOpts);

  // Ensure both layouts produce valid finite coordinates for all preset nodes
  assert.ok(resolvedCircle.layout.size >= 10, 'preset trie should lay out all nodes');
  for (const pos of resolvedCircle.layout.values()) {
    assert.ok(Number.isFinite(pos.x) && Number.isFinite(pos.y), 'circle layout positions must be finite');
  }
  for (const pos of resolvedStruct.layout.values()) {
    assert.ok(Number.isFinite(pos.x) && Number.isFinite(pos.y), 'struct layout positions must be finite');
  }

  for (const mode of ['light', 'dark']) {
    const theme = AlgoStruct.core.CORE_THEMES[mode];
    const sceneCircle = app.sceneCompiler.compile({
      snapA: { state: activeSnap.state, meta: activeSnap.meta, resolved: resolvedCircle },
      snapB: null,
      t: 1,
      theme,
      viewOpts: circleOpts,
      viewport: { width: 1200, height: 700, offsetX: 0, offsetY: 0, scale: 1 }
    });

    assert.ok(sceneCircle.guides && sceneCircle.guides.length >= 5, 'circle view should emit L0..L4 level guides');
    assert.ok(sceneCircle.guides.some(g => g.label === 'L0'), 'guides should include L0');
    assert.ok(sceneCircle.guides.some(g => g.label === 'L4'), 'guides should include L4');
    const rootRec = sceneCircle.records.find(r => r.id === 'node:root');
    assert.ok(rootRec, 'circle view should render node:root record');
    const endNodeRec = sceneCircle.records.find(r => r.id === 'node:t:car');
    assert.ok(
      endNodeRec &&
      (
        (Array.isArray(endNodeRec.badges) && endNodeRec.badges.length > 0) ||
        sceneCircle.overlays.some(o => String(o.id || '').includes('end')) ||
        sceneCircle.dots.some(d => String(d.id || '').includes('end'))
      ),
      'End badge markers should be rendered on end-of-word nodes'
    );
    assert.ok(
      sceneCircle.overlays.some(o => String(o.id || '').startsWith('trie-pfx:')),
      'Prefix labels should be rendered when showPrefixes is true'
    );
    assert.ok(
      sceneCircle.screenOverlays.some(o => o.kind === 'sequenceRibbon'),
      'sequenceRibbon should be rendered during startsWith'
    );

    const sceneStruct = app.sceneCompiler.compile({
      snapA: { state: activeSnap.state, meta: activeSnap.meta, resolved: resolvedStruct },
      snapB: null,
      t: 1,
      theme,
      viewOpts: structOpts,
      viewport: { width: 1200, height: 700, offsetX: 0, offsetY: 0, scale: 1 }
    });

    assert.ok(sceneStruct.records.length >= 10, 'struct view should emit node records');
    assert.ok(sceneStruct.pointers.some(p => p.id === 'ptr:root'), 'struct view should emit root pointer');
    assert.ok(sceneStruct.connectors.length >= 9, 'struct view should emit orthogonal child arrows');
    assert.ok(sceneStruct.guides.length >= 5, 'struct view should emit L0..L4 guides');
    for (const c of sceneStruct.connectors) {
      for (const coord of ['x1', 'y1', 'x2', 'y2']) {
        if (typeof c[coord] === 'number') {
          assert.ok(Number.isFinite(c[coord]), `struct connector ${c.id}.${coord} must be finite`);
        }
      }
    }
  }

  // Verify floating probe + cross overlays compile cleanly during delete trace
  const tDel = new trie.Trie(state);
  const recDel = makeRec(AlgoStruct, tDel);
  tDel.delete('dove', recDel);
  const unmarkSnap = recDel.snapshots.find(s => (s.meta?.crossedEndIds || []).length > 0);
  const pruneSnap = recDel.snapshots.find(s => (s.meta?.crossedNodeIds || []).length > 0);
  const floatSnap = recDel.snapshots.find(s => s.meta?.floating && s.meta.floating.word === 'dove');
  assert.ok(unmarkSnap && pruneSnap && floatSnap, 'delete trace should emit floating, unmark, and prune steps');

  const theme = AlgoStruct.core.CORE_THEMES.light;
  const floatScene = app.sceneCompiler.compile({
    snapA: { ...floatSnap, resolved: app.layoutEngine.resolve(floatSnap, circleOpts) },
    snapB: null,
    t: 1,
    theme,
    viewOpts: circleOpts
  });
  assert.ok(floatScene.overlays.some(o => o.id === 'trie-probe:bg'), 'floating ghost probe should render');
  assert.ok(floatScene.overlays.some(o => o.id === 'trie-probe:txt'), 'floating ghost probe text should render');

  const pruneScene = app.sceneCompiler.compile({
    snapA: { ...pruneSnap, resolved: app.layoutEngine.resolve(pruneSnap, circleOpts) },
    snapB: null,
    t: 1,
    theme,
    viewOpts: circleOpts
  });
  assert.ok(pruneScene.overlays.some(o => String(o.id || '').startsWith('trie-cross-node:')), 'prune cross overlay should render');

  // Verify interpolation across consecutive insert snapshots compiles cleanly
  const tIns = new trie.Trie(state);
  const recIns = makeRec(AlgoStruct, tIns);
  tIns.insert('crate', recIns);
  for (let i = 0; i < recIns.snapshots.length - 1; i++) {
    const sA = recIns.snapshots[i];
    const sB = recIns.snapshots[i + 1];
    const compiled = app.sceneCompiler.compile({
      snapA: { ...sA, resolved: app.layoutEngine.resolve(sA, circleOpts) },
      snapB: { ...sB, resolved: app.layoutEngine.resolve(sB, circleOpts) },
      t: 0.5,
      theme,
      viewOpts: circleOpts
    });
    for (const r of compiled.records) {
      assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y), `interpolated record ${r.id} must be finite`);
    }
  }

  // Zero hardcoded hex/rgb colors in apps/trie/*.js
  const trieDir = path.join(ROOT, 'apps', 'trie');
  for (const fname of fs.readdirSync(trieDir).filter(f => f.endsWith('.js'))) {
    const content = fs.readFileSync(path.join(trieDir, fname), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(content), false, `${fname} must not contain hex colors`);
    assert.equal(/\brgba?\s*\(/.test(content), false, `${fname} must not contain rgb/rgba colors`);
  }
});
