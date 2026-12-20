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
    'shared/js/families/hashCommon.js',
    'apps/linearprobingtombstones/model.js',
    'apps/linearprobingtombstones/layout.js',
    'apps/linearprobingtombstones/adapter.js',
    'apps/linearprobingtombstones/descriptor.js',
    'apps/linearprobingtombstones/app.js'
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return sandbox.AlgoStruct;
}

function makeRec(AlgoStruct, ht) {
  const lpt = AlgoStruct.domains.linearprobingtombstones;
  return new AlgoStruct.core.TraceRecorder(ht.getSnapshotData(), lpt.emptyLPTMeta());
}

test('linearprobingtombstones model: lazy delete, search past DEL, duplicate detection, tombstone reuse, and literal DEL key safety', () => {
  const AlgoStruct = loadRuntime();
  const lpt = AlgoStruct.domains.linearprobingtombstones;
  const silent = { emit() {} };

  const ht = new lpt.LinearProbingTombstonesHashTable(11, 0.5);
  ht.insert('12', silent); // [1]
  ht.insert('23', silent); // [2]
  ht.insert('34', silent); // [3]
  assert.equal(ht.size, 3);
  assert.equal(ht.tombstones, 0);

  // Lazy delete middle key '23' -> leaves tombstone at [2]
  const recDel = makeRec(AlgoStruct, ht);
  assert.equal(ht.delete('23', recDel), true);
  assert.equal(ht.size, 2);
  assert.equal(ht.tombstones, 1);
  assert.equal(lpt.isTombstone(ht.table[2]), true);
  assert.equal(ht.table[3], '34');
  assert.ok(recDel.snapshots.some(s => s.meta?.tombstonePlaced && s.meta?.highlightIdx === 2));

  // Search for '34' must skip tombstone at [2] and succeed at [3]
  const recSearch = makeRec(AlgoStruct, ht);
  assert.equal(ht.search('34', recSearch), 3);
  assert.ok(recSearch.snapshots.some(s => s.meta?.tombstoneSkip && s.meta?.highlightIdx === 2));

  // Updating existing key '34' past tombstone MUST NOT reuse [2] or create duplicate
  const recUpd = makeRec(AlgoStruct, ht);
  const resUpd = ht.insert('34', recUpd);
  assert.equal(resUpd.updated, true);
  assert.equal(resUpd.reusedTombstone, false);
  assert.equal(resUpd.index, 3);
  assert.equal(ht.size, 2);
  assert.equal(ht.tombstones, 1);
  assert.equal(lpt.isTombstone(ht.table[2]), true);

  // Inserting new colliding key '45' (h=1) probes past DEL [2] and '34' [3] to null [4], then reuses [2]
  const recReuse = makeRec(AlgoStruct, ht);
  const resReuse = ht.insert('45', recReuse);
  assert.equal(resReuse.updated, false);
  assert.equal(resReuse.reusedTombstone, true);
  assert.equal(resReuse.index, 2);
  assert.equal(ht.table[2], '45');
  assert.equal(ht.size, 3);
  assert.equal(ht.tombstones, 0);
  assert.ok(recReuse.snapshots.some(s => s.meta?.reuseArrow && s.meta.reuseArrow.to === 2));

  // User inserting literal string 'DEL' works without being mistaken for a tombstone
  ht.insert('DEL', silent);
  assert.equal(ht.tombstones, 0);
  const delIdx = ht.search('DEL', silent);
  assert.ok(delIdx >= 0 && lpt.isOccupied(ht.table[delIdx]) && !lpt.isTombstone(ht.table[delIdx]));
});

test('linearprobingtombstones model: effective load rehash purges tombstones in place and grows when active load exceeds maxLF', () => {
  const AlgoStruct = loadRuntime();
  const lpt = AlgoStruct.domains.linearprobingtombstones;
  const silent = { emit() {} };

  // Active load stays <= 0.50, but tombstones push (size + tombstones)/11 > 0.50 -> purge in place at cap 11
  const ht = new lpt.LinearProbingTombstonesHashTable(11, 0.5);
  for (const k of ['1', '2', '3', '4', '5']) ht.insert(k, silent); // size=5, cap=11 (0.45)
  ht.delete('2', silent);
  ht.delete('3', silent);
  ht.delete('4', silent); // size=2, tombstones=3, eff=5/11=0.45
  ht.insert('6', silent); // size=3, tombstones=3 -> eff=6/11=0.545 > 0.50
  assert.equal(ht.capacity, 11);
  assert.equal(ht.tombstones, 3);

  const recPurge = makeRec(AlgoStruct, ht);
  ht.insert('7', recPurge); // triggers purge rehash BEFORE insert
  assert.equal(ht.capacity, 11, 'purge rehash keeps capacity when active load <= maxLoadFactor');
  assert.equal(ht.tombstones, 0, 'rehash must clear all tombstones');
  assert.equal(ht.size, 4);
  assert.ok(recPurge.snapshots.some(s => s.meta?.rehashMode && s.meta?.rehashReason === 'purge'));
  assert.ok(recPurge.snapshots.some(s => (s.meta?.discardedIndices || []).length > 0));

  // Growing rehash when active load > maxLoadFactor
  const htGrow = new lpt.LinearProbingTombstonesHashTable(7, 0.5);
  for (const k of ['1', '2', '3', '4']) htGrow.insert(k, silent); // size=4/7=0.57 > 0.5
  const recGrow = makeRec(AlgoStruct, htGrow);
  htGrow.insert('5', recGrow);
  assert.equal(htGrow.capacity, 17, 'growing rehash jumps to nextPrime(7*2)=17');
  assert.equal(htGrow.tombstones, 0);

  // Iterator skips null and DEL slots and stops at yielded == size
  const htIter = new lpt.LinearProbingTombstonesHashTable(11, 0.5);
  htIter.insert('12', silent);
  htIter.insert('23', silent);
  htIter.insert('34', silent);
  htIter.delete('23', silent);
  const recIter = makeRec(AlgoStruct, htIter);
  const visited = htIter.iterate(recIter);
  assert.deepEqual([...visited], ['12', '34']);
  assert.ok(recIter.snapshots.some(s => s.meta?.iterator && s.meta?.tombstoneSkip));
});

test('linearprobingtombstones scene compiler: initial tombstone, reuse arc, rehash GC crosses, light/dark, zero hardcoded colors', () => {
  const AlgoStruct = loadRuntime();
  const lpt = AlgoStruct.domains.linearprobingtombstones;
  const app = AlgoStruct.getApp('linearprobingtombstones');
  assert.ok(app, 'linearprobingtombstones app must be registered');

  const init = app.buildInitial();
  assert.equal(init.state.tombstones, 1, 'initial table should include a live tombstone inside cluster');
  assert.equal(init.state.size, 4);

  const ht = new lpt.LinearProbingTombstonesHashTable(init.state.capacity, init.state.maxLoadFactor, init.state);
  const recInsert = makeRec(AlgoStruct, ht);
  ht.insert('45', recInsert);

  const recRehash = makeRec(AlgoStruct, ht);
  ht.delete('12', { emit() {} });
  ht.rehash(recRehash, 'manual');

  const testSnaps = [
    ...recInsert.snapshots,
    ...recRehash.snapshots.filter(s => s.meta?.rehashMode)
  ];

  for (const mode of ['light', 'dark']) {
    const theme = AlgoStruct.core.CORE_THEMES[mode];
    for (const snap of testSnaps) {
      const resolved = app.layoutEngine.resolve(snap);
      const scene = app.sceneCompiler.compile({
        snapA: { ...snap, resolved },
        snapB: null,
        t: 1,
        theme,
        viewOpts: {}
      });
      for (const rec of scene.records) {
        assert.ok(Number.isFinite(rec.x) && Number.isFinite(rec.y), `record ${rec.id} must be finite`);
      }
      for (const c of scene.connectors) {
        for (const pt of c.points || []) {
          assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `connector ${c.id} points must be finite`);
        }
      }
    }
  }

  // Zero hardcoded colors
  const dir = path.join(ROOT, 'apps', 'linearprobingtombstones');
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(src), false, `${f} must not hardcode hex colors`);
    assert.equal(/\brgba?\s*\(/.test(src), false, `${f} must not hardcode rgb/rgba colors`);
  }
});
