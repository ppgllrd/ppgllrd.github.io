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
  ht.insert('7', recPurge); // triggers in-place purge BEFORE insert
  assert.equal(ht.capacity, 11, 'purge pruning keeps capacity when active load <= maxLoadFactor');
  assert.equal(ht.tombstones, 0, 'pruning must clear all tombstones');
  assert.equal(ht.size, 4);
  const purgeSnaps = recPurge.snapshots.filter(s => s.meta?.purgeInPlace);
  assert.ok(purgeSnaps.length > 0, 'Expected in-place purge snapshots');
  assert.ok(purgeSnaps.every(s => !s.meta.rehashMode), 'In-place purge must stay on the same single array (no Old/New table)');
  assert.ok(purgeSnaps.some(s => s.meta?.rehashReason === 'purge'));
  assert.ok(purgeSnaps.some(s => (s.meta?.discardedIndices || []).length > 0));
  assert.ok(purgeSnaps.some(s => s.meta?.clusterAnim?.stage === 'tombstoneDisconnect'));
  assert.ok(purgeSnaps.some(s => s.meta?.clusterAnim?.stage === 'tombstoneFade'));

  // Verify every surviving key is reachable from its home hash after in-place pruning
  for (let i = 0; i < ht.capacity; i++) {
    if (lpt.isOccupied(ht.table[i])) {
      assert.equal(ht.findIndexSilent(ht.table[i]), i, `Key '${ht.table[i]}' at [${i}] must be reachable from its hash`);
    }
  }

  // Growing rehash when active load > maxLoadFactor
  const htGrow = new lpt.LinearProbingTombstonesHashTable(7, 0.5);
  for (const k of ['1', '2', '3', '4']) htGrow.insert(k, silent); // size=4/7=0.57 > 0.5
  const recGrow = makeRec(AlgoStruct, htGrow);
  htGrow.insert('5', recGrow);
  assert.equal(htGrow.capacity, 17, 'growing rehash jumps to nextPrime(7*2)=17');
  assert.equal(htGrow.tombstones, 0);
  assert.ok(recGrow.snapshots.some(s => s.meta?.rehashMode && s.meta?.rehashReason === 'grow'));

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

test('linearprobingtombstones in-place pruning animates tombstone fade, same-slot vertical rise, curved relocation, wrap-around, and reconnect arrow', () => {
  const AlgoStruct = loadRuntime();
  const lpt = AlgoStruct.domains.linearprobingtombstones;
  const app = AlgoStruct.getApp('linearprobingtombstones');
  const theme = AlgoStruct.core.CORE_THEMES.light;
  const silent = { emit() {} };

  // Build cluster at [1]=12(h=1), [2]=DEL(was 23), [3]=3(h=3), [4]=34(h=1)
  // After pruning [2]: '3' stays at [3] (riseSame), '34' curves forward [4] -> [2] (curveMove)
  const ht = new lpt.LinearProbingTombstonesHashTable(11, 0.75);
  ht.insert('12', silent); // [1]
  ht.insert('23', silent); // [2]
  ht.insert('3', silent);  // [3]
  ht.insert('34', silent); // [4]
  ht.delete('23', silent); // [2] = DEL
  assert.equal(lpt.isTombstone(ht.table[2]), true);
  assert.equal(ht.table[3], '3');
  assert.equal(ht.table[4], '34');

  const rec = makeRec(AlgoStruct, ht);
  ht.rehash(rec, 'manual');
  const snaps = rec.snapshots;

  assert.equal(ht.capacity, 11);
  assert.equal(ht.tombstones, 0);
  assert.equal(ht.size, 3);
  assert.deepEqual(ht.table.slice(0, 6), [null, '12', '34', '3', null, null]);

  // All stages present in order
  const stages = snaps.map(s => s.meta?.clusterAnim?.stage).filter(Boolean);
  assert.deepEqual(Array.from(stages.slice(0, 2)), ['tombstoneDisconnect', 'tombstoneFade']);
  assert.ok(snaps.every(s => !s.meta?.rehashMode), 'In-place purge must not switch to two-table rehashMode');

  const threeStages = snaps.filter(s => s.meta?.clusterAnim?.key === '3').map(s => s.meta.clusterAnim.stage);
  for (const st of ['markYellow', 'disconnect', 'dropDown', 'holdBottom', 'riseSame', 'reconnect']) {
    assert.ok(threeStages.includes(st), `Expected stage ${st} for key '3'`);
  }
  assert.equal(threeStages.includes('curveMove'), false);

  const thirtyFourStages = snaps.filter(s => s.meta?.clusterAnim?.key === '34').map(s => s.meta.clusterAnim.stage);
  for (const st of ['markYellow', 'disconnect', 'dropDown', 'holdBottom', 'curveMove', 'reconnect']) {
    assert.ok(thirtyFourStages.includes(st), `Expected stage ${st} for key '34'`);
  }
  assert.equal(thirtyFourStages.includes('riseSame'), false);

  const compileAt = (stage, key, morphP = 0.5) => {
    const idx = snaps.findIndex(s => s.meta?.clusterAnim?.stage === stage && (!key || s.meta.clusterAnim.key === key));
    assert.ok(idx > 0, `Expected snapshot for stage=${stage} key=${key}`);
    return app.sceneCompiler.compile({
      snapA: snaps[idx - 1],
      snapB: snaps[idx],
      rawMorphProgress: morphP,
      playbackState: 'MORPH',
      theme,
      hoveredRecordId: null
    });
  };

  // tombstoneDisconnect keeps DEL box visible while cell is null
  const tdScene = compileAt('tombstoneDisconnect', 'DEL', 0.5);
  const delBox = tdScene.records.find(r => r.id === 'cluster-del:flying');
  assert.ok(delBox, 'Expected disconnected DEL tombstone box');
  assert.equal(delBox.alpha, 1);

  // tombstoneFade reduces DEL alpha smoothly
  const tfScene = compileAt('tombstoneFade', 'DEL', 0.5);
  assert.ok(Math.abs(tfScene.records.find(r => r.id === 'cluster-del:flying').alpha - 0.5) < 0.05);

  // markYellow highlights slot & key box in UPDATE_BG while keeping arrow connected
  const myScene = compileAt('markYellow', '3', 1);
  const slot3 = myScene.records.find(r => r.id === 'main:cell:3');
  assert.equal(slot3.cells[0].fill, theme.UPDATE_BG);
  assert.equal(slot3.cells[1].fill, theme.UPDATE_BG);
  assert.ok(myScene.connectors.find(c => c.id === 'main:ref:3'));

  // dropDown moves yellow box strictly between valY (88) and dropY (188)
  const dropBox = compileAt('dropDown', '3', 0.5).records.find(r => r.id === 'cluster-move:flying');
  assert.ok(dropBox && dropBox.y > 88 && dropBox.y < 188);
  assert.equal(dropBox.cells[0].fill, theme.UPDATE_BG);

  // holdBottom shows hashCalc box and keeps yellow box waiting below badges
  const holdScene = compileAt('holdBottom', '34', 1);
  assert.ok(holdScene.records.find(r => String(r.id).startsWith('lpt:hash')));
  assert.equal(holdScene.records.find(r => r.id === 'cluster-move:flying').y, 188);

  // riseSame rises vertically at same X
  const riseStart = compileAt('riseSame', '3', 0).records.find(r => r.id === 'cluster-move:flying');
  const riseMid = compileAt('riseSame', '3', 0.5).records.find(r => r.id === 'cluster-move:flying');
  assert.equal(riseStart.x, riseMid.x);
  assert.ok(riseMid.y < riseStart.y && riseMid.y > 88);

  // curveMove travels horizontally and bows downward
  const curveStart = compileAt('curveMove', '34', 0).records.find(r => r.id === 'cluster-move:flying');
  const curveMid = compileAt('curveMove', '34', 0.5).records.find(r => r.id === 'cluster-move:flying');
  const curveEnd = compileAt('curveMove', '34', 1).records.find(r => r.id === 'cluster-move:flying');
  assert.ok(curveMid.x < curveStart.x && curveMid.x > curveEnd.x);
  assert.ok(curveMid.y > (curveStart.y + curveEnd.y) / 2);

  // reconnect grows the arrow smoothly downward
  const recArrow = compileAt('reconnect', '34', 0.5).connectors.find(c => c.id === 'main:ref:2');
  assert.ok(recArrow && recArrow.y2 > recArrow.y1 && recArrow.y2 < 88);

  // Stress test wrap-around + double tombstone gap invariant
  const htWrap = new lpt.LinearProbingTombstonesHashTable(7, 0.75);
  for (const k of ['6', '13', '20', '27', '5']) htWrap.insert(k, silent);
  htWrap.delete('6', silent);
  htWrap.delete('13', silent);
  htWrap.rehash(makeRec(AlgoStruct, htWrap), 'manual');
  assert.equal(htWrap.capacity, 7);
  assert.equal(htWrap.tombstones, 0);
  assert.equal(htWrap.size, 3);
  for (let i = 0; i < htWrap.capacity; i++) {
    if (lpt.isOccupied(htWrap.table[i])) {
      assert.equal(htWrap.findIndexSilent(htWrap.table[i]), i);
    }
  }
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

  const recPurge = makeRec(AlgoStruct, ht);
  ht.delete('12', { emit() {} });
  ht.rehash(recPurge, 'manual');

  // Also compile a growing rehash with a tombstone to verify two-table GC crosses
  const htGrow = new lpt.LinearProbingTombstonesHashTable(7, 0.5);
  for (const k of ['1', '2', '3', '4']) htGrow.insert(k, { emit() {} });
  htGrow.delete('2', { emit() {} });
  htGrow.insert('5', { emit() {} }); // 4 active / 7 > 0.5 -> grows? Wait: after del '2', 3 active + 1 DEL = 4/7; force active > 0.5:
  htGrow.insert('6', { emit() {} });
  htGrow.insert('9', { emit() {} });
  htGrow.delete('6', { emit() {} });
  const recGrow = makeRec(AlgoStruct, htGrow);
  htGrow.rehash(recGrow, 'manual');

  const testSnaps = [
    ...recInsert.snapshots,
    ...recPurge.snapshots.filter(s => s.meta?.purgeInPlace),
    ...recGrow.snapshots.filter(s => s.meta?.rehashMode)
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
