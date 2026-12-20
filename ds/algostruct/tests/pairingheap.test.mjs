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
    'apps/pairingheap/model.js',
    'apps/pairingheap/layout.js',
    'apps/pairingheap/adapter.js',
    'apps/pairingheap/descriptor.js',
    'apps/pairingheap/app.js'
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return sandbox.AlgoStruct;
}

const plain = v => JSON.parse(JSON.stringify(v));

function makeRec(AlgoStruct, root) {
  const ph = AlgoStruct.domains.pairingheap;
  return new AlgoStruct.core.TraceRecorder(
    ph.makePairingState(root ? [root] : [], [0], root),
    ph.emptyPairingMeta()
  );
}

test('pairingheap model: O(1) insert/meld prepends child, preserves duplicates, minimum works', () => {
  const AlgoStruct = loadRuntime();
  const ph = AlgoStruct.domains.pairingheap;
  const silent = { emit() {} };
  const h = new ph.PairingHeapModel(null);

  h.insert(10, silent);
  h.insert(20, silent); // 20 attached as children[0] of 10
  h.insert(15, silent); // 15 prepended as children[0] of 10 -> children = [15, 20]
  assert.equal(h.root.val, 10);
  assert.deepEqual(plain(h.root.children.map(c => c.val)), [15, 20]);

  h.insert(10, silent); // duplicate allowed
  assert.equal(ph.TreeUtils.getSize(h.root), 4);
  assert.equal(ph.TreeUtils.isValidMinHeap(h.root), true);

  h.insert(3, silent); // 3 wins root; previous heap 10 becomes children[0] of 3
  assert.equal(h.root.val, 3);
  assert.equal(h.root.children.length, 1);
  assert.equal(h.root.children[0].val, 10);

  const recMin = makeRec(AlgoStruct, h.root);
  assert.equal(h.minimum(recMin), 3);
  assert.ok(recMin.snapshots.some(s => s.meta?.highlights?.get(h.root.id) === 'MINIMUM'));
});

test('pairingheap model: two-pass deleteMin (even & odd children) and sorted heap-sort drain', () => {
  const AlgoStruct = loadRuntime();
  const ph = AlgoStruct.domains.pairingheap;
  const silent = { emit() {} };

  // Build root 1 with 5 direct children (odd count -> triggers Pass 1 Carry + Pass 2 R->L)
  const hOdd = new ph.PairingHeapModel(null);
  hOdd.insert(1, silent);
  for (const v of [50, 20, 40, 10, 30]) hOdd.insert(v, silent);
  assert.equal(hOdd.root.children.length, 5);

  const recOdd = makeRec(AlgoStruct, hOdd.root);
  assert.equal(hOdd.deleteMin(recOdd), 1);
  assert.equal(ph.TreeUtils.isValidMinHeap(hOdd.root), true);
  assert.equal(hOdd.root.val, 10);
  assert.ok(
    recOdd.snapshots.some(s => /Pass 1.*Carry|carried over/i.test(s.text)),
    'Odd number of children should emit Carry step in Pass 1'
  );
  assert.ok(
    recOdd.snapshots.some(s => /Pass 2/i.test(s.text)),
    'Should emit Pass 2 right-to-left merge steps'
  );

  // Build root 1 with 4 direct children (even count)
  const hEven = new ph.PairingHeapModel(null);
  hEven.insert(1, silent);
  for (const v of [40, 20, 30, 10]) hEven.insert(v, silent);
  assert.equal(hEven.root.children.length, 4);
  const recEven = makeRec(AlgoStruct, hEven.root);
  assert.equal(hEven.deleteMin(recEven), 1);
  assert.equal(hEven.root.val, 10);
  assert.equal(ph.TreeUtils.isValidMinHeap(hEven.root), true);

  // Empty deleteMin returns null
  const hEmpty = new ph.PairingHeapModel(null);
  assert.equal(hEmpty.deleteMin(silent), null);

  // Stress heap-sort drain of 30 pseudo-random values (with duplicates)
  const hSort = new ph.PairingHeapModel(null);
  let seed = 42;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed % 50;
  };
  const input = Array.from({ length: 30 }, () => rand());
  for (const v of input) hSort.insert(v, silent);
  const extracted = [];
  while (hSort.root) {
    assert.equal(ph.TreeUtils.isValidMinHeap(hSort.root), true);
    extracted.push(hSort.deleteMin(silent));
  }
  const expected = [...input].sort((a, b) => a - b);
  assert.deepEqual(plain(extracted), plain(expected));
});

test('pairingheap scene compiler: circle view, LCRS structView, child/sibling arrows, light/dark, interpolation', () => {
  const AlgoStruct = loadRuntime();
  const ph = AlgoStruct.domains.pairingheap;
  const app = AlgoStruct.getApp('pairingheap');
  assert.ok(app, 'pairingheap app must be registered');

  const { state } = app.buildInitial();
  const root = ph.extractHeapRoot(state);
  assert.ok(root && ph.TreeUtils.isValidMinHeap(root));

  // Force a multi-child root so both child-edge and sib-edge render
  const silent = { emit() {} };
  const hMulti = new ph.PairingHeapModel(null);
  hMulti.insert(2, silent);
  hMulti.insert(15, silent);
  hMulti.insert(9, silent);
  hMulti.insert(24, silent);
  const multiSnap = {
    state: ph.makePairingState([hMulti.root], [0], hMulti.root),
    meta: ph.emptyPairingMeta()
  };

  const circleOpts = { structView: false, showNulls: true };
  const structOpts = { structView: true, showNulls: true };
  const resCircle = app.layoutEngine.resolve(multiSnap, circleOpts);
  const resStruct = app.layoutEngine.resolve(multiSnap, structOpts);

  for (const mode of ['light', 'dark']) {
    const theme = AlgoStruct.core.CORE_THEMES[mode];
    const sC = app.sceneCompiler.compile({
      snapA: { ...multiSnap, resolved: resCircle },
      snapB: null,
      t: 1,
      theme,
      viewOpts: circleOpts
    });
    assert.ok(sC.guides.some(g => g.label === 'L0'), 'circle view should emit L0 guide');
    assert.equal(sC.records.length, 4);
    assert.equal(sC.backConnectors.length + sC.connectors.length, 3);

    const sS = app.sceneCompiler.compile({
      snapA: { ...multiSnap, resolved: resStruct },
      snapB: null,
      t: 1,
      theme,
      viewOpts: structOpts
    });
    assert.ok(sS.guides.some(g => g.label === 'L0'), 'struct view should emit L0 guide');
    assert.ok(sS.pointers.some(p => String(p.id).startsWith('ptr:root:')), 'struct view should render root pointer');
    const childEdges = sS.connectors.filter(c => String(c.id).startsWith('child-edge:'));
    const sibEdges = sS.connectors.filter(c => String(c.id).startsWith('sib-edge:'));
    assert.equal(childEdges.length, 1, 'root should have 1 first-child vertical pointer');
    assert.equal(sibEdges.length, 2, '3 siblings should have 2 next-sibling overhead pointers');
    assert.equal(
      sS.dots.filter(d => String(d.id).startsWith('child-dot:')).length,
      childEdges.length,
      'every non-null child pointer cell should render its origin dot'
    );
    assert.equal(
      sS.dots.filter(d => String(d.id).startsWith('sib-dot:')).length,
      sibEdges.length,
      'every non-null sibling pointer cell should render its origin dot'
    );
    for (const c of sibEdges) {
      assert.equal(c.color, theme.PTR_BLUE, `sibling pointer ${c.id} should use theme.PTR_BLUE`);
      const drop = c.points[3].y - c.points[2].y;
      assert.ok(drop >= 28, `sibling pointer ${c.id} descending segment should show line above arrowhead (got ${drop})`);
    }
    for (const c of sS.connectors) {
      for (const pt of c.points || []) {
        assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `connector ${c.id} points must be finite`);
      }
    }
  }

  // Interpolation across deleteMin two-pass pairing snapshots
  const recDel = makeRec(AlgoStruct, hMulti.root);
  hMulti.deleteMin(recDel);
  for (let i = 0; i < recDel.snapshots.length - 1; i++) {
    const a = recDel.snapshots[i];
    const b = recDel.snapshots[i + 1];
    const compiled = app.sceneCompiler.compile({
      snapA: { ...a, resolved: app.layoutEngine.resolve(a, circleOpts) },
      snapB: { ...b, resolved: app.layoutEngine.resolve(b, circleOpts) },
      t: 0.5,
      theme: AlgoStruct.core.CORE_THEMES.light,
      viewOpts: circleOpts
    });
    for (const r of compiled.records) {
      assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y), `interpolated record ${r.id} must be finite`);
    }
  }

  // Zero hardcoded colors
  const dir = path.join(ROOT, 'apps', 'pairingheap');
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(src), false, `${f} must not hardcode hex colors`);
    assert.equal(/\brgba?\s*\(/.test(src), false, `${f} must not hardcode rgb/rgba colors`);
  }
});
