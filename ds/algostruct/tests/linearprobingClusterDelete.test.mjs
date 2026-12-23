import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function loadLinearProbing() {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'linearprobing.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)]
    .map(m => m[1])
    .filter(src => src !== 'shared/js/bootstrap.js' && src !== 'shared/js/core/SceneEngine.js');

  globalThis.AlgoStruct = {};
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = globalThis;
  }
  for (const relPath of scripts) {
    const code = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
    vm.runInThisContext(code, { filename: relPath });
  }
  return globalThis.AlgoStruct;
}

test('LinearProbing rehashCluster delete emits full sequence for both curved relocation and vertical same-slot return', () => {
  const runtime = loadLinearProbing();
  const lp = runtime.domains.linearprobing;
  const theme = runtime.core.CORE_THEMES.light;

  // Build a cluster at indices 1, 2, 3 with cap=11 (keys hash to 1, 2, 1 so deleting 'a' causes
  // one element to stay at its slot [2] and the third element to curve forward from [3] to [1])
  const ht = new lp.LinearProbingHashTable(11, 0.9);
  // Find keys with known hashes modulo 11
  const silent = { emit() {} };
  ht.insert('1', silent);  // hash 1 -> [1]
  ht.insert('2', silent);  // hash 2 -> [2]
  ht.insert('12', silent); // hash 1 -> probes 1,2 -> lands [3]
  assert.deepEqual(ht.table.slice(0, 5), [null, '1', '2', '12', null]);

  const snaps = [{ state: ht.getSnapshotData(), meta: lp.emptyLPMeta(), text: 'init' }];
  const rec = {
    emit(state, opts = {}) {
      snaps.push({ state, meta: opts.meta, text: opts.text, pause: opts.pause, speed: opts.speed });
    }
  };

  const ok = ht.delete('1', rec, 'rehashCluster');
  assert.equal(ok, true);
  // Final table: '2' stays at [2], '12' moves forward to [1]
  assert.deepEqual(ht.table.slice(0, 5), [null, '12', '2', null, null]);

  const stages = snaps.map(s => s.meta?.clusterAnim?.stage).filter(Boolean);
  assert.deepEqual(stages.slice(0, 2), ['deleteDisconnect', 'deleteFade']);

  // First subsequent element ('2' at [2]) stays at [2] -> must use riseSame
  const twoStages = snaps
    .filter(s => s.meta?.clusterAnim?.key === '2')
    .map(s => s.meta.clusterAnim.stage);
  assert.ok(twoStages.includes('markYellow'));
  assert.ok(twoStages.includes('disconnect'));
  assert.ok(twoStages.includes('dropDown'));
  assert.ok(twoStages.includes('holdBottom'));
  assert.ok(twoStages.includes('riseSame'));
  assert.ok(twoStages.includes('reconnect'));
  assert.equal(twoStages.includes('curveMove'), false);

  // Second subsequent element ('12' at [3]) moves forward to [1] -> must use curveMove
  const twelveStages = snaps
    .filter(s => s.meta?.clusterAnim?.key === '12')
    .map(s => s.meta.clusterAnim.stage);
  assert.ok(twelveStages.includes('markYellow'));
  assert.ok(twelveStages.includes('disconnect'));
  assert.ok(twelveStages.includes('dropDown'));
  assert.ok(twelveStages.includes('holdBottom'));
  assert.ok(twelveStages.includes('curveMove'));
  assert.ok(twelveStages.includes('reconnect'));
  assert.equal(twelveStages.includes('riseSame'), false);

  // Verify scene compilation geometry for key stages
  const compileAt = (stage, key, morphP = 0.5) => {
    const idx = snaps.findIndex(s => s.meta?.clusterAnim?.stage === stage && (!key || s.meta.clusterAnim.key === key));
    assert.ok(idx > 0, `Expected snapshot for stage=${stage} key=${key}`);
    return lp.LinearProbingSceneCompiler.compile({
      snapA: snaps[idx - 1],
      snapB: snaps[idx],
      rawMorphProgress: morphP,
      playbackState: 'MORPH',
      theme,
      hoveredRecordId: null
    });
  };

  // deleteDisconnect keeps value box visible while cell is null
  const ddScene = compileAt('deleteDisconnect', '1', 0.5);
  const delBox = ddScene.records.find(r => r.id === 'cluster-del:flying');
  assert.ok(delBox, 'Expected disconnected deleted element box');
  assert.equal(delBox.alpha, 1);

  // deleteFade reduces alpha smoothly to 0.5 at mid-morph
  const dfScene = compileAt('deleteFade', '1', 0.5);
  assert.ok(Math.abs(dfScene.records.find(r => r.id === 'cluster-del:flying').alpha - 0.5) < 0.05);

  // markYellow highlights slot & value box in UPDATE_BG while keeping arrow connected
  const myScene = compileAt('markYellow', '2', 1);
  const slot2 = myScene.records.find(r => r.id === 'main:cell:2');
  assert.equal(slot2.cells[0].fill, theme.UPDATE_BG);
  assert.equal(slot2.cells[1].fill, theme.UPDATE_BG);
  assert.ok(myScene.connectors.find(c => c.id === 'main:ref:2'), 'Arrow must still be connected in markYellow');

  // dropDown moves yellow box strictly downward between valY (88) and dropY (188)
  const dropScene = compileAt('dropDown', '2', 0.5);
  const dropBox = dropScene.records.find(r => r.id === 'cluster-move:flying');
  assert.ok(dropBox && dropBox.y > 88 && dropBox.y < 188, `Expected mid-drop y in (88, 188), got ${dropBox?.y}`);
  assert.equal(dropBox.cells[0].fill, theme.UPDATE_BG);

  // holdBottom shows hashCalc box and keeps yellow box waiting below table
  const holdScene = compileAt('holdBottom', '12', 1);
  assert.ok(holdScene.records.find(r => String(r.id).startsWith('lp:hash')), 'Expected hash box during holdBottom');
  assert.equal(holdScene.records.find(r => r.id === 'cluster-move:flying').y, 188);

  // riseSame rises vertically from dropY to valY at same X
  const riseStart = compileAt('riseSame', '2', 0).records.find(r => r.id === 'cluster-move:flying');
  const riseMid = compileAt('riseSame', '2', 0.5).records.find(r => r.id === 'cluster-move:flying');
  assert.equal(riseStart.x, riseMid.x, 'riseSame must move strictly vertically');
  assert.ok(riseMid.y < riseStart.y && riseMid.y > 88);

  // curveMove moves horizontally AND dips below straight line (curved arc)
  const curveStart = compileAt('curveMove', '12', 0).records.find(r => r.id === 'cluster-move:flying');
  const curveMid = compileAt('curveMove', '12', 0.5).records.find(r => r.id === 'cluster-move:flying');
  const curveEnd = compileAt('curveMove', '12', 1).records.find(r => r.id === 'cluster-move:flying');
  assert.ok(curveMid.x < curveStart.x && curveMid.x > curveEnd.x, 'curveMove must interpolate X toward dest');
  const linearMidY = (curveStart.y + curveEnd.y) / 2;
  assert.ok(curveMid.y > linearMidY, `curveMove must bow downward (${curveMid.y} > ${linearMidY})`);

  // reconnect grows the arrow smoothly from dotY toward valY
  const recMid = compileAt('reconnect', '12', 0.5);
  const recArrow = recMid.connectors.find(c => c.id === 'main:ref:1');
  assert.ok(recArrow, 'Expected growing arrow during reconnect');
  assert.ok(recArrow.y2 > recArrow.y1 && recArrow.y2 < 88, `Expected mid-reconnect arrow tip in (${recArrow.y1}, 88), got ${recArrow.y2}`);
});

function loadAppPage(htmlFile) {
  const html = fs.readFileSync(path.join(ROOT_DIR, htmlFile), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)]
    .map(m => m[1])
    .filter(src => src !== 'shared/js/bootstrap.js' && src !== 'shared/js/core/SceneEngine.js');

  globalThis.AlgoStruct = {};
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = globalThis;
  }
  for (const relPath of scripts) {
    const code = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
    vm.runInThisContext(code, { filename: relPath });
  }
  return globalThis.AlgoStruct;
}

test('LinearProbingSet rehashCluster delete emits full sequence for both curved relocation and vertical same-slot return', () => {
  const runtime = loadAppPage('linearprobingset.html');
  const lps = runtime.domains.linearprobingset;
  const theme = runtime.core.CORE_THEMES.light;

  const hs = new lps.LinearProbingHashSet(11, 0.9);
  const silent = { emit() {} };
  hs.insert('1', silent);
  hs.insert('2', silent);
  hs.insert('12', silent);
  assert.deepEqual(hs.table.slice(0, 5), [null, '1', '2', '12', null]);

  const snaps = [{ state: hs.getSnapshotData(), meta: lps.emptyLPSMeta(), text: 'init' }];
  const rec = {
    emit(state, opts = {}) {
      snaps.push({ state, meta: opts.meta, text: opts.text, pause: opts.pause, speed: opts.speed });
    }
  };

  assert.equal(hs.delete('1', rec, 'rehashCluster'), true);
  assert.deepEqual(hs.table.slice(0, 5), [null, '12', '2', null, null]);

  const stages = snaps.map(s => s.meta?.clusterAnim?.stage).filter(Boolean);
  assert.deepEqual(stages.slice(0, 2), ['deleteDisconnect', 'deleteFade']);

  const twoStages = snaps.filter(s => s.meta?.clusterAnim?.key === '2').map(s => s.meta.clusterAnim.stage);
  assert.deepEqual(
    ['markYellow', 'disconnect', 'dropDown', 'holdBottom', 'riseSame', 'reconnect'].every(st => twoStages.includes(st)),
    true
  );
  assert.equal(twoStages.includes('curveMove'), false);

  const twelveStages = snaps.filter(s => s.meta?.clusterAnim?.key === '12').map(s => s.meta.clusterAnim.stage);
  assert.deepEqual(
    ['markYellow', 'disconnect', 'dropDown', 'holdBottom', 'curveMove', 'reconnect'].every(st => twelveStages.includes(st)),
    true
  );
  assert.equal(twelveStages.includes('riseSame'), false);

  const compileAt = (stage, key, morphP = 0.5) => {
    const idx = snaps.findIndex(s => s.meta?.clusterAnim?.stage === stage && (!key || s.meta.clusterAnim.key === key));
    assert.ok(idx > 0, `Expected snapshot for stage=${stage} key=${key}`);
    return lps.LinearProbingSetSceneCompiler.compile({
      snapA: snaps[idx - 1],
      snapB: snaps[idx],
      rawMorphProgress: morphP,
      playbackState: 'MORPH',
      theme,
      hoveredRecordId: null
    });
  };

  const dfScene = compileAt('deleteFade', '1', 0.5);
  assert.ok(Math.abs(dfScene.records.find(r => r.id === 'cluster-del:flying').alpha - 0.5) < 0.05);

  const myScene = compileAt('markYellow', '2', 1);
  const slot2 = myScene.records.find(r => r.id === 'main:cell:2');
  assert.equal(slot2.cells[0].fill, theme.UPDATE_BG);
  assert.equal(slot2.cells[1].fill, theme.UPDATE_BG);
  assert.ok(myScene.connectors.find(c => c.id === 'main:ref:2'));

  const holdScene = compileAt('holdBottom', '12', 1);
  assert.ok(holdScene.records.find(r => String(r.id).startsWith('lps:hash')));
  assert.equal(holdScene.records.find(r => r.id === 'cluster-move:flying').y, 188);

  const riseStart = compileAt('riseSame', '2', 0).records.find(r => r.id === 'cluster-move:flying');
  const riseMid = compileAt('riseSame', '2', 0.5).records.find(r => r.id === 'cluster-move:flying');
  assert.equal(riseStart.x, riseMid.x);
  assert.ok(riseMid.y < riseStart.y && riseMid.y > 88);

  const curveStart = compileAt('curveMove', '12', 0).records.find(r => r.id === 'cluster-move:flying');
  const curveMid = compileAt('curveMove', '12', 0.5).records.find(r => r.id === 'cluster-move:flying');
  const curveEnd = compileAt('curveMove', '12', 1).records.find(r => r.id === 'cluster-move:flying');
  assert.ok(curveMid.x < curveStart.x && curveMid.x > curveEnd.x);
  assert.ok(curveMid.y > (curveStart.y + curveEnd.y) / 2);

  const recArrow = compileAt('reconnect', '12', 0.5).connectors.find(c => c.id === 'main:ref:1');
  assert.ok(recArrow && recArrow.y2 > recArrow.y1 && recArrow.y2 < 88);
});

test('LinearProbingDictionary rehashCluster delete emits full sequence and preserves purple borderless slot cells', () => {
  const runtime = loadAppPage('linearprobingdictionary.html');
  const lpd = runtime.domains.linearprobingdictionary;
  const theme = runtime.core.CORE_THEMES.light;

  const dict = new lpd.LinearProbingHashDictionary(11, 0.9);
  const silent = { emit() {} };
  dict.insert('1', 'a', silent);
  dict.insert('2', 'b', silent);
  dict.insert('12', 'c', silent);
  assert.equal(dict.table[1]?.key, '1');
  assert.equal(dict.table[2]?.key, '2');
  assert.equal(dict.table[3]?.key, '12');

  const snaps = [{ state: dict.getSnapshotData(), meta: lpd.emptyLPDMeta(), text: 'init' }];
  const rec = {
    emit(state, opts = {}) {
      snaps.push({ state, meta: opts.meta, text: opts.text, pause: opts.pause, speed: opts.speed });
    }
  };

  assert.equal(dict.delete('1', rec, 'rehashCluster'), true);
  assert.equal(dict.table[1]?.key, '12');
  assert.equal(dict.table[1]?.value, 'c');
  assert.equal(dict.table[2]?.key, '2');
  assert.equal(dict.table[3], null);

  const stages = snaps.map(s => s.meta?.clusterAnim?.stage).filter(Boolean);
  assert.deepEqual(stages.slice(0, 2), ['deleteDisconnect', 'deleteFade']);

  const twoStages = snaps.filter(s => s.meta?.clusterAnim?.key === '2').map(s => s.meta.clusterAnim.stage);
  for (const st of ['markYellow', 'disconnect', 'dropDown', 'holdBottom', 'riseSame', 'reconnect']) {
    assert.ok(twoStages.includes(st), `Dictionary missing stage ${st} for key '2'`);
  }
  assert.equal(twoStages.includes('curveMove'), false);

  const twelveStages = snaps.filter(s => s.meta?.clusterAnim?.key === '12').map(s => s.meta.clusterAnim.stage);
  for (const st of ['markYellow', 'disconnect', 'dropDown', 'holdBottom', 'curveMove', 'reconnect']) {
    assert.ok(twelveStages.includes(st), `Dictionary missing stage ${st} for key '12'`);
  }
  assert.equal(twelveStages.includes('riseSame'), false);

  const compileAt = (stage, key, morphP = 0.5) => {
    const idx = snaps.findIndex(s => s.meta?.clusterAnim?.stage === stage && (!key || s.meta.clusterAnim.key === key));
    assert.ok(idx > 0, `Expected snapshot for stage=${stage} key=${key}`);
    return lpd.LinearProbingDictSceneCompiler.compile({
      snapA: snaps[idx - 1],
      snapB: snaps[idx],
      rawMorphProgress: morphP,
      playbackState: 'MORPH',
      theme,
      hoveredRecordId: null
    });
  };

  const L = lpd.LPD_METRICS;
  const entryTopY = L.boxSize + L.objGap;
  const dropY = L.slotStackHeight + 24;

  // Normal untouched slot keeps purple borderless fill during markYellow of neighbor
  const myScene = compileAt('markYellow', '2', 1);
  assert.equal(myScene.records.find(r => r.id === 'main:cell:2').cells[0].fill, theme.UPDATE_BG);
  assert.equal(myScene.records.find(r => r.id === 'main:cell:3').cells[0].fill, theme.STRUCT_ELEM_PTR_BG);
  assert.equal(myScene.records.find(r => r.id === 'main:cell:3').cells[0].stroke, theme.STRUCT_ELEM_PTR_BG);

  // deleteFade smoothly reduces alpha of the whole Entry/Key/Value stack
  const dfScene = compileAt('deleteFade', '1', 0.5);
  assert.ok(Math.abs(dfScene.records.find(r => r.id === 'cluster-del:flying:entry').alpha - 0.5) < 0.05);
  assert.ok(Math.abs(dfScene.records.find(r => r.id === 'cluster-del:flying:key').alpha - 0.5) < 0.05);
  assert.ok(Math.abs(dfScene.records.find(r => r.id === 'cluster-del:flying:val').alpha - 0.5) < 0.05);

  // holdBottom places yellow borderless Entry stack cleanly below badges with hash box visible
  const holdScene = compileAt('holdBottom', '12', 1);
  assert.ok(holdScene.records.find(r => String(r.id).startsWith('lpd:hash')));
  const holdEntry = holdScene.records.find(r => r.id === 'cluster-move:flying:entry');
  assert.equal(holdEntry.y, dropY);
  assert.equal(holdEntry.cells[0].fill, theme.UPDATE_BG);
  assert.equal(holdEntry.cells[0].stroke, theme.UPDATE_BG);
  assert.ok(holdYInsideBounds(holdScene.bounds, dropY + L.valOffsetY + L.valBoxH));

  // riseSame rises vertically at same X
  const riseStart = compileAt('riseSame', '2', 0).records.find(r => r.id === 'cluster-move:flying:entry');
  const riseMid = compileAt('riseSame', '2', 0.5).records.find(r => r.id === 'cluster-move:flying:entry');
  assert.equal(riseStart.x, riseMid.x);
  assert.ok(riseMid.y < riseStart.y && riseMid.y > entryTopY);

  // curveMove travels horizontally and bows downward
  const curveStart = compileAt('curveMove', '12', 0).records.find(r => r.id === 'cluster-move:flying:entry');
  const curveMid = compileAt('curveMove', '12', 0.5).records.find(r => r.id === 'cluster-move:flying:entry');
  const curveEnd = compileAt('curveMove', '12', 1).records.find(r => r.id === 'cluster-move:flying:entry');
  assert.ok(curveMid.x < curveStart.x && curveMid.x > curveEnd.x);
  assert.ok(curveMid.y > (curveStart.y + curveEnd.y) / 2);

  // reconnect animates slot -> entry arrow growing smoothly downward
  const recArrow = compileAt('reconnect', '12', 0.5).connectors.find(c => c.id === 'main:slot-arrow:1');
  assert.ok(recArrow && recArrow.y2 > recArrow.y1 && recArrow.y2 < entryTopY);
});

test('LinearProbingBag rehashCluster delete emits full sequence and preserves purple borderless slot cells', () => {
  const runtime = loadAppPage('linearprobingbag.html');
  const lpb = runtime.domains.linearprobingbag;
  const theme = runtime.core.CORE_THEMES.light;

  const bag = new lpb.LinearProbingHashBag(11, 0.9);
  const silent = { emit() {} };
  bag.insert('1', silent);
  bag.insert('2', silent);
  bag.insert('12', silent);
  bag.insert('12', silent); // multiplicity 2 should be preserved through relocation
  assert.equal(bag.table[1]?.elem, '1');
  assert.equal(bag.table[2]?.elem, '2');
  assert.equal(bag.table[3]?.elem, '12');
  assert.equal(bag.table[3]?.count, 2);

  const snaps = [{ state: bag.getSnapshotData(), meta: lpb.emptyLPBMeta(), text: 'init' }];
  const rec = {
    emit(state, opts = {}) {
      snaps.push({ state, meta: opts.meta, text: opts.text, pause: opts.pause, speed: opts.speed });
    }
  };

  assert.equal(bag.delete('1', rec, 'rehashCluster'), 'removed');
  assert.equal(bag.table[1]?.elem, '12');
  assert.equal(bag.table[1]?.count, 2);
  assert.equal(bag.table[2]?.elem, '2');
  assert.equal(bag.table[3], null);

  const stages = snaps.map(s => s.meta?.clusterAnim?.stage).filter(Boolean);
  assert.deepEqual(stages.slice(0, 2), ['deleteDisconnect', 'deleteFade']);

  const twoStages = snaps.filter(s => s.meta?.clusterAnim?.key === '2').map(s => s.meta.clusterAnim.stage);
  for (const st of ['markYellow', 'disconnect', 'dropDown', 'holdBottom', 'riseSame', 'reconnect']) {
    assert.ok(twoStages.includes(st), `Bag missing stage ${st} for elem '2'`);
  }
  assert.equal(twoStages.includes('curveMove'), false);

  const twelveStages = snaps.filter(s => s.meta?.clusterAnim?.key === '12').map(s => s.meta.clusterAnim.stage);
  for (const st of ['markYellow', 'disconnect', 'dropDown', 'holdBottom', 'curveMove', 'reconnect']) {
    assert.ok(twelveStages.includes(st), `Bag missing stage ${st} for elem '12'`);
  }
  assert.equal(twelveStages.includes('riseSame'), false);

  const compileAt = (stage, key, morphP = 0.5) => {
    const idx = snaps.findIndex(s => s.meta?.clusterAnim?.stage === stage && (!key || s.meta.clusterAnim.key === key));
    assert.ok(idx > 0, `Expected snapshot for stage=${stage} key=${key}`);
    return lpb.LinearProbingBagSceneCompiler.compile({
      snapA: snaps[idx - 1],
      snapB: snaps[idx],
      rawMorphProgress: morphP,
      playbackState: 'MORPH',
      theme,
      hoveredRecordId: null
    });
  };

  const L = lpb.LPB_METRICS;
  const entryTopY = L.boxSize + L.objGap;
  const dropY = L.slotStackHeight + 24;

  const myScene = compileAt('markYellow', '2', 1);
  assert.equal(myScene.records.find(r => r.id === 'main:cell:2').cells[0].fill, theme.UPDATE_BG);
  assert.equal(myScene.records.find(r => r.id === 'main:cell:3').cells[0].fill, theme.STRUCT_ELEM_PTR_BG);
  assert.equal(myScene.records.find(r => r.id === 'main:cell:3').cells[0].stroke, theme.STRUCT_ELEM_PTR_BG);

  const dfScene = compileAt('deleteFade', '1', 0.5);
  assert.ok(Math.abs(dfScene.records.find(r => r.id === 'cluster-del:flying:entry').alpha - 0.5) < 0.05);
  assert.ok(Math.abs(dfScene.records.find(r => r.id === 'cluster-del:flying:elem').alpha - 0.5) < 0.05);

  const holdScene = compileAt('holdBottom', '12', 1);
  assert.ok(holdScene.records.find(r => String(r.id).startsWith('lpb:hash')));
  const holdEntry = holdScene.records.find(r => r.id === 'cluster-move:flying:entry');
  assert.equal(holdEntry.y, dropY);
  assert.equal(holdEntry.cells[0].fill, theme.UPDATE_BG);
  assert.equal(holdEntry.cells[1].fill, theme.UPDATE_BG);
  assert.equal(holdEntry.cells[0].stroke, theme.UPDATE_BG);
  assert.ok(holdYInsideBounds(holdScene.bounds, dropY + L.elemOffsetY + L.elemBoxH));

  const riseStart = compileAt('riseSame', '2', 0).records.find(r => r.id === 'cluster-move:flying:entry');
  const riseMid = compileAt('riseSame', '2', 0.5).records.find(r => r.id === 'cluster-move:flying:entry');
  assert.equal(riseStart.x, riseMid.x);
  assert.ok(riseMid.y < riseStart.y && riseMid.y > entryTopY);

  const curveStart = compileAt('curveMove', '12', 0).records.find(r => r.id === 'cluster-move:flying:entry');
  const curveMid = compileAt('curveMove', '12', 0.5).records.find(r => r.id === 'cluster-move:flying:entry');
  const curveEnd = compileAt('curveMove', '12', 1).records.find(r => r.id === 'cluster-move:flying:entry');
  assert.ok(curveMid.x < curveStart.x && curveMid.x > curveEnd.x);
  assert.ok(curveMid.y > (curveStart.y + curveEnd.y) / 2);

  const recArrow = compileAt('reconnect', '12', 0.5).connectors.find(c => c.id === 'main:slot-arrow:1');
  assert.ok(recArrow && recArrow.y2 > recArrow.y1 && recArrow.y2 < entryTopY);
});

function holdYInsideBounds(bounds, bottomY) {
  return Boolean(bounds && bounds.maxY >= bottomY);
}
