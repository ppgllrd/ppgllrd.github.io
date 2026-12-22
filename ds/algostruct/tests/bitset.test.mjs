import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function makeMockCanvas() {
  const ctx = {
    save() {},
    restore() {},
    setTransform() {},
    clearRect() {},
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fill() {},
    arc() {},
    fillText() {},
    strokeText() {},
    measureText(str) {
      return { width: String(str).length * 7 };
    },
    translate() {},
    scale() {},
    rotate() {},
    roundRect() {},
    clip() {}
  };
  return {
    width: 1120,
    height: 700,
    style: {},
    parentElement: {
      clientWidth: 1120,
      clientHeight: 700,
      getBoundingClientRect() {
        return { width: 1120, height: 700, left: 0, top: 0 };
      }
    },
    getBoundingClientRect() {
      return { width: 1120, height: 700, left: 0, top: 0 };
    },
    getContext() {
      return ctx;
    },
    addEventListener() {},
    removeEventListener() {}
  };
}

function loadApp() {
  return loadAlgoStruct([
    'shared/js/core/SceneEngine.js',
    'shared/js/ui/icons.js',
    'shared/js/ui/session.js',
    'shared/js/ui/chrome.js',
    'apps/bitset/model.js',
    'apps/bitset/layout.js',
    'apps/bitset/adapter.js',
    'apps/bitset/descriptor.js',
    'apps/bitset/app.js'
  ]);
}

test('bitset model: setBit, dynamic resize, clearBit, flipBit, containsBit, validation', () => {
  const AlgoStruct = loadApp();
  const bs = AlgoStruct.domains.bitset;
  const model = bs.createModel(bs.createEmptyState('empty'));

  assert.equal(model.getState().words.length, 2);
  assert.deepEqual(bs.toElements(model.getState().words), []);

  // Insert 5 (word 0, bit 5)
  const setSnaps = model.setBit(5);
  assert.ok(setSnaps.some(s => s.meta?.maskRow && s.meta.maskRow.opLabel === '|'));
  assert.deepEqual(bs.toElements(model.getState().words), [5]);

  // Dynamic resize: insert 37 (word 4, bit 5) -> expands words from 2 to 5
  model.setBit(37);
  assert.equal(model.getState().words.length, 5);
  assert.deepEqual(bs.toElements(model.getState().words), [5, 37]);

  // Contains
  const foundSnaps = model.containsBit(37);
  assert.ok(foundSnaps.some(s => /true/.test(s.meta?.formulaText || '')));
  const missSnaps = model.containsBit(60);
  assert.ok(missSnaps.some(s => /false/.test(s.meta?.formulaText || '')));

  // Flip
  model.flipBit(5);
  assert.deepEqual(bs.toElements(model.getState().words), [37]);
  model.flipBit(10);
  assert.deepEqual(bs.toElements(model.getState().words), [10, 37]);

  // Clear
  const clrSnaps = model.clearBit(37);
  assert.ok(clrSnaps.some(s => s.meta?.maskRow && s.meta.maskRow.invert === true));
  assert.deepEqual(bs.toElements(model.getState().words), [10]);

  // Out-of-range rejected without changing state
  model.setBit(64);
  model.setBit(-3);
  assert.deepEqual(bs.toElements(model.getState().words), [10]);
});

test('bitset model: iterator, size, min, max, and word-by-word set operations', () => {
  const AlgoStruct = loadApp();
  const bs = AlgoStruct.domains.bitset;
  const model = bs.createModel(bs.createEmptyState('sparse'));

  // Sparse: [1, 15, 32, 41, 46] across 6 words (words 2 and 3 are 0)
  const itSnaps = model.iterate();
  assert.ok(itSnaps.some(s => /Skipping empty word/.test(s.text)), 'Iterator should skip zero words');
  const lastYield = itSnaps.filter(s => (s.meta?.sequence || []).length === 5).pop();
  assert.ok(lastYield, 'Iterator should yield all 5 elements');
  assert.deepEqual(lastYield.meta.sequence, ['1', '15', '32', '41', '46']);
  assert.equal(lastYield.meta.sequenceHighlightLast, true);

  const szSnaps = model.querySize();
  assert.ok(szSnaps.some(s => /size\(\) = 5/.test(s.text)));

  const minSnaps = model.queryMin();
  assert.ok(minSnaps.some(s => /min\(\) = 1/.test(s.text)));
  const maxSnaps = model.queryMax();
  assert.ok(maxSnaps.some(s => /max\(\) = 46/.test(s.text)));

  // Set operations against COMPANION_B_DEFAULT
  const unionModel = bs.createModel(bs.createEmptyState('sample'));
  const origA = bs.toElements(unionModel.getState().words);
  const bElems = Array.from(bs.COMPANION_B_DEFAULT);
  const expectedUnion = Array.from(new Set([...origA, ...bElems])).sort((a, b) => a - b);
  unionModel.applySetOp('union');
  assert.deepEqual(bs.toElements(unionModel.getState().words), expectedUnion);

  const intModel = bs.createModel(bs.createEmptyState('sample'));
  const expectedInt = origA.filter(x => bElems.includes(x));
  intModel.applySetOp('intersect');
  assert.deepEqual(bs.toElements(intModel.getState().words), expectedInt);

  const diffModel = bs.createModel(bs.createEmptyState('sample'));
  const expectedDiff = origA.filter(x => !bElems.includes(x));
  diffModel.applySetOp('diff');
  assert.deepEqual(bs.toElements(diffModel.getState().words), expectedDiff);

  const xorModel = bs.createModel(bs.createEmptyState('sample'));
  const expectedXor = Array.from(
    new Set([...origA.filter(x => !bElems.includes(x)), ...bElems.filter(x => !origA.includes(x))])
  ).sort((a, b) => a - b);
  xorModel.applySetOp('xor');
  assert.deepEqual(bs.toElements(xorModel.getState().words), expectedXor);
});

test('bitset descriptor clarifies 64-bit real implementations and sources contain no hardcoded colors', () => {
  const AlgoStruct = loadApp();
  const desc = AlgoStruct.domains.bitset.descriptor;
  const helpBlob = JSON.stringify(desc.helpSections);
  assert.match(helpBlob, /64-bit/);
  assert.match(helpBlob, /long\[\]/);

  const dir = path.join(ROOT_DIR, 'apps/bitset');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
  assert.equal(files.length, 5);
  for (const file of files) {
    const content = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.equal(
      /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(content),
      false,
      `Found hardcoded color literal in apps/bitset/${file}`
    );
  }
});

test('bitset scene compiler renders MSB-to-LSB bits, mask band, set-op band, and clean light/dark SVG', () => {
  const AlgoStruct = loadApp();
  const bs = AlgoStruct.domains.bitset;
  const app = AlgoStruct.getApp('bitset');
  const canvas = makeMockCanvas();
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  const engine = new AlgoStruct.core.SceneEngine(canvas, {
    layoutEngine: app.layoutEngine,
    sceneCompiler: app.sceneCompiler,
    theme: AlgoStruct.core.CORE_THEMES.light
  });

  const model = bs.createModel(bs.createEmptyState('sample'));
  const maskSnap = model.setBit(14).find(s => s.meta?.maskRow);
  assert.ok(maskSnap);
  engine.enqueueOperation([maskSnap], true);
  const maskScene = engine.currentScene();
  assert.ok(maskScene.overlays.some(o => o.id === 'bs-aux-bg'));
  assert.ok(maskScene.overlays.some(o => o.id === 'bs-mask:m:label'));

  // Verify MSB (bit 7) is placed to the left of LSB (bit 0)
  const bit7 = maskScene.records.find(r => r.id === 'bs-bit:7');
  const bit0 = maskScene.records.find(r => r.id === 'bs-bit:0');
  assert.ok(bit7 && bit0 && bit7.x < bit0.x, 'MSB bit 7 must be left of LSB bit 0');

  // Structured calculation breakdown card must explain word/bit index and mask
  assert.ok(maskScene.overlays.some(o => o.id === 'bs-calc-bg'));
  assert.ok(maskScene.overlays.some(o => o.id === 'bs-calc:l:0'));
  const calcTextBlob = maskScene.overlays
    .filter(o => o.id.startsWith('bs-calc:t:'))
    .map(o => o.text)
    .join('\n');
  assert.match(calcTextBlob, />>> 3/);
  assert.match(calcTextBlob, /\/ 8/);
  assert.match(calcTextBlob, /& 7/);
  assert.match(calcTextBlob, /mod 8/);

  // clearBit must render 4 aligned rows: words[wi], 1 << bi, ~(1 << bi), result
  const clrSnap = model.clearBit(14).find(s => s.meta?.maskRow);
  assert.ok(clrSnap);
  engine.enqueueOperation([clrSnap], true);
  const clrScene = engine.currentScene();
  assert.ok(clrScene.overlays.some(o => o.id === 'bs-mask:w:label'));
  assert.ok(clrScene.overlays.some(o => o.id === 'bs-mask:raw:label'));
  assert.ok(clrScene.overlays.some(o => o.id === 'bs-mask:m:label'));
  assert.ok(clrScene.overlays.some(o => o.id === 'bs-mask:r:label'));
  assert.ok(clrScene.overlays.some(o => o.id === 'bs-aux-rule'));

  // Set operation (intersect) must render full Set B grid + aligned A/B word rows
  const opSnap = model.applySetOp('intersect', [1, 5, 13, 27, 35]).find(s => s.meta?.setOpView?.phase === 'word');
  assert.ok(opSnap);
  engine.enqueueOperation([opSnap], true);
  const opScene = engine.currentScene();
  assert.ok(opScene.overlays.some(o => o.id === 'bs-b-grid'));
  const bTitle = opScene.overlays.find(o => o.id === 'bs-b-title');
  assert.ok(bTitle && bTitle.text.includes('{ 1, 5, 13, 27, 35 }'));
  assert.ok(opScene.overlays.some(o => o.id === 'bs-b-r:0:t:5'));
  assert.ok(opScene.overlays.some(o => o.id === 'bs-b-r:4:t:3'));
  assert.ok(opScene.overlays.some(o => o.id === 'bs-op:a:label'));
  assert.ok(opScene.overlays.some(o => o.id === 'bs-op:b:label'));
  assert.ok(opScene.overlays.some(o => o.id === 'bs-op:r:label'));

  // Difference (A & ~B) must render 4 aligned rows including ~B[wi]
  const diffModel = bs.createModel(bs.createEmptyState('sample'));
  const diffSnap = diffModel.applySetOp('diff', [2, 5, 13]).find(s => s.meta?.setOpView?.phase === 'word');
  assert.ok(diffSnap && diffSnap.meta.setOpView.invertB === true);
  engine.enqueueOperation([diffSnap], true);
  const diffScene = engine.currentScene();
  assert.ok(diffScene.overlays.some(o => o.id === 'bs-op:binv:label'));
  assert.ok(diffScene.overlays.some(o => o.id === 'bs-op:r:label'));

  for (const mode of ['light', 'dark']) {
    engine.theme = AlgoStruct.core.CORE_THEMES[mode];
    const svg = engine.exportSvg();
    assert.ok(svg.includes('<svg'));
    assert.equal(svg.includes('NaN'), false);
    assert.equal(svg.includes('[object Object]'), false);
  }
});

test('bitset editable set B: parseElementList, setSecondSet, showSetB view toggle, and stats', () => {
  const AlgoStruct = loadApp();
  const bs = AlgoStruct.domains.bitset;
  const app = AlgoStruct.getApp('bitset');

  assert.deepEqual(bs.parseElementList(''), []);
  assert.deepEqual(bs.parseElementList('∅'), []);
  assert.deepEqual(bs.parseElementList('{}'), []);
  assert.deepEqual(bs.parseElementList('13, 2; 5 2 63'), [2, 5, 13, 63]);
  assert.equal(bs.parseElementList('2, 64'), null);
  assert.equal(bs.parseElementList('2, -1'), null);
  assert.equal(bs.parseElementList('2, abc'), null);

  const model = bs.createModel(bs.createEmptyState('sample'));
  const bSnaps = model.setSecondSet([3, 9, 20]);
  assert.ok(bSnaps.some(s => /\{ 3, 9, 20 \}/.test(s.text)));
  assert.deepEqual(model.getState().bElements, [3, 9, 20]);

  // Preset & clearAll preserve custom B
  model.selectPreset('sparse');
  assert.deepEqual(model.getState().bElements, [3, 9, 20]);
  model.clearAll();
  assert.deepEqual(model.getState().bElements, [3, 9, 20]);

  // Stats expose Set B and B words[] (hex)
  const stats = app.getStats(model.getState());
  assert.ok(stats.rows.some(r => r.label === 'Set B' && r.value === '{ 3, 9, 20 }'));
  assert.ok(stats.rows.some(r => r.label === 'B words[] (hex)' && r.value.includes('0x08')));

  // Show B view option renders Set B grid even on an idle snapshot
  const idleSnap = model.showCurrent('Idle')[0];
  const resolvedHidden = bs.BitSetLayout.resolve(idleSnap, { showSetB: false });
  assert.equal(resolvedHidden.bSectionBox, null);
  const resolvedShown = bs.BitSetLayout.resolve(idleSnap, { showSetB: true });
  assert.ok(resolvedShown.bSectionBox && resolvedShown.bWords.length >= 3);
  assert.notEqual(
    bs.BitSetLayout.getCacheKey(idleSnap, { showSetB: false }),
    bs.BitSetLayout.getCacheKey(idleSnap, { showSetB: true })
  );
});

