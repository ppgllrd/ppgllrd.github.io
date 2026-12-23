import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadLPD() {
  return loadAlgoStruct([
    'shared/js/core/deepLink.js',
    'shared/js/ui/chrome.js',
    'shared/js/families/hashCommon.js',
    'apps/linearprobingdictionary/model.js',
    'apps/linearprobingdictionary/layout.js',
    'apps/linearprobingdictionary/adapter.js',
    'apps/linearprobingdictionary/descriptor.js',
    'apps/linearprobingdictionary/app.js'
  ]);
}

function createFakeRec(state, metaFn) {
  const snapshots = [{ state, meta: metaFn(), text: '' }];
  return {
    snapshots,
    emit(nextState, opts = {}) {
      snapshots.push({
        state: nextState,
        meta: opts.meta || metaFn(),
        text: opts.text || ''
      });
    }
  };
}

function rectsOverlap(a, b, minGap = 0) {
  return !(
    a.x + a.w + minGap <= b.x ||
    b.x + b.w + minGap <= a.x ||
    a.y + a.h + minGap <= b.y ||
    b.y + b.h + minGap <= a.y
  );
}

test('LinearProbingHashDictionary supports insert, in-place update, valueOf, isDefinedAt, delete modes, rehash, and single entry iterator', () => {
  const AlgoStruct = loadLPD();
  const lpd = AlgoStruct.domains.linearprobingdictionary;
  const ht = new lpd.LinearProbingHashDictionary(7, 0.75);
  const rec = createFakeRec(ht.getSnapshotData(), lpd.emptyLPDMeta);

  // Collide keys 6, 13, 20 (all hash to index 6 mod 7 -> wraps to 6, 0, 1)
  ht.insert('6', 'oak', rec);
  ht.insert('13', 'bee', rec);
  ht.insert('20', 'owl', rec);
  assert.equal(ht.size, 3);
  assert.equal(ht.table[6]?.key, '6');
  assert.equal(ht.table[6]?.value, 'oak');
  assert.equal(ht.table[0]?.key, '13');
  assert.equal(ht.table[1]?.key, '20');

  // Update existing key in place (size preserved, entry id preserved)
  const prevId = ht.table[0].id;
  const updRes = ht.insert('13', 'ant', rec);
  assert.equal(updRes.updated, true);
  assert.equal(updRes.changed, true);
  assert.equal(ht.size, 3);
  assert.equal(ht.table[0].id, prevId);
  assert.equal(ht.table[0].value, 'ant');

  // valueOf & isDefinedAt
  assert.equal(ht.valueOf('13', rec), 'ant');
  assert.equal(ht.valueOf('99', rec), null);
  assert.equal(ht.isDefinedAt('20', rec), true);
  assert.equal(ht.isDefinedAt('99', rec), false);

  // Iterate yields (key, value) entry objects in slot order
  const iterated = ht.iterate(rec);
  assert.deepEqual(iterated, [
    { key: '13', value: 'ant' },
    { key: '20', value: 'owl' },
    { key: '6', value: 'oak' }
  ]);
  assert.ok(
    rec.snapshots.some(s => s.text.includes('next() yields (13, ant)')),
    'Iterate should emit yielded entry pair message'
  );

  // Backward shift delete of '6' pulls '13' back to slot 6 and '20' back to slot 0
  assert.equal(ht.delete('6', rec, 'backward'), true);
  assert.equal(ht.size, 2);
  assert.equal(ht.table[6]?.key, '13');
  assert.equal(ht.table[0]?.key, '20');
  assert.equal(ht.table[1], null);

  // Rehash cluster delete of '13' relocates '20' to slot 6
  assert.equal(ht.delete('13', rec, 'rehashCluster'), true);
  assert.equal(ht.size, 1);
  assert.equal(ht.table[6]?.key, '20');
  assert.equal(ht.table[6]?.value, 'owl');

  // Rehash doubles to next prime (17)
  ht.rehash(rec);
  assert.equal(ht.capacity, 17);
  assert.equal(ht.valueOf('20', rec), 'owl');
});

test('LinearProbingHashDictionary staggered Variant 2 layout keeps Entry, Key, Value, and badges non-overlapping across dense clusters and rehash', () => {
  const AlgoStruct = loadLPD();
  const lpd = AlgoStruct.domains.linearprobingdictionary;
  const plugin = AlgoStruct.getApp('linearprobingdictionary');
  const ht = new lpd.LinearProbingHashDictionary(7, 0.75);
  const rec = createFakeRec(ht.getSnapshotData(), lpd.emptyLPDMeta);

  // Fill 5 contiguous slots across wrap boundary to stress-test neighbor clearance
  for (const [k, v] of [['0', 'k0'], ['1', 'k1'], ['2', 'k2'], ['3', 'k3'], ['4', 'k4'], ['5', 'k5']]) {
    ht.insert(k, v, rec);
  }
  const denseSnap = { state: ht.getSnapshotData(), meta: lpd.emptyLPDMeta() };
  denseSnap.resolved = plugin.layoutEngine.resolve(denseSnap);

  for (const themeMode of ['light', 'dark', 'highContrast']) {
    const theme = AlgoStruct.core.CORE_THEMES[themeMode];
    const scene = plugin.sceneCompiler.compile({
      snapA: denseSnap,
      snapB: null,
      t: 1,
      rawMorphProgress: 1,
      playbackState: 'IDLE',
      theme,
      viewOpts: {},
      hoveredRecordId: 'main:cell:2'
    });

    const slotCells = scene.records.filter(r => r.id.startsWith('main:cell:'));
    const entries = scene.records.filter(r => r.id.startsWith('main:entry:'));
    const keys = scene.records.filter(r => r.id.startsWith('main:key:'));
    const vals = scene.records.filter(r => r.id.startsWith('main:val:'));
    assert.equal(slotCells.length, 7);
    for (const sc of slotCells) {
      assert.equal(sc.cells[0].fill, theme.STRUCT_ELEM_PTR_BG);
      assert.equal(sc.cells[0].stroke, theme.STRUCT_ELEM_PTR_BG);
    }
    assert.equal(entries.length, 6);
    for (const en of entries) {
      assert.equal(en.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(en.cells[1].fill, theme.NODE_PTR_BG);
      assert.equal(en.cells[0].stroke, theme.NODE_PTR_BG);
      assert.equal(en.cells[1].stroke, theme.NODE_PTR_BG);
    }
    assert.equal(keys.length, 6);
    assert.equal(vals.length, 6);
    assert.ok(Array.isArray(scene.drawOrder) && scene.drawOrder.length >= scene.records.length + scene.connectors.length, 'scene.drawOrder must include all compiled records and connectors');
    assert.ok(scene.drawOrder.some(d => d.kind === 'record' && String(d.value?.id).startsWith('main:cell:')));
    assert.ok(scene.drawOrder.some(d => d.kind === 'record' && String(d.value?.id).startsWith('main:entry:')));

    // Every Key must sit strictly above its Value (staggered Variant 2)
    for (let idx = 0; idx < keys.length; idx++) {
      assert.ok(keys[idx].y + keys[idx].h < vals[idx].y, 'Key level must sit above Value level');
      assert.ok(keys[idx].x < vals[idx].x, 'Key must sit under left pointer, Value under right pointer');
    }

    // No pair among Entry/Key/Value boxes may overlap
    const allBoxes = [...entries, ...keys, ...vals];
    for (let i = 0; i < allBoxes.length; i++) {
      for (let j = i + 1; j < allBoxes.length; j++) {
        assert.equal(
          rectsOverlap(allBoxes[i], allBoxes[j], 2),
          false,
          `${allBoxes[i].id} overlaps ${allBoxes[j].id} in ${themeMode}`
        );
      }
    }
  }

  // Also compile mid-rehash FLYING and backward-shift FLYING snapshots cleanly
  ht.rehash(rec);
  const flyingRehashSnap = rec.snapshots.find(s => s.meta?.rehashMode && s.meta?.phase === 'FLYING');
  assert.ok(flyingRehashSnap, 'Expected FLYING rehash snapshot');
  flyingRehashSnap.resolved = plugin.layoutEngine.resolve(flyingRehashSnap);
  const rehashScene = plugin.sceneCompiler.compile({
    snapA: denseSnap,
    snapB: flyingRehashSnap,
    t: 0.5,
    rawMorphProgress: 0.5,
    playbackState: 'MORPH',
    theme: AlgoStruct.core.CORE_THEMES.light,
    viewOpts: {},
    hoveredRecordId: null
  });
  assert.ok(rehashScene.records.some(r => r.id === 'rehash:flying:entry'));
  assert.ok(rehashScene.records.some(r => r.id === 'rehash:flying:key'));
  assert.ok(rehashScene.records.some(r => r.id === 'rehash:flying:val'));
});

test('LinearProbingHashDictionary toolbar exposes single Iterate button (entries) and executes deep links', () => {
  const AlgoStruct = loadLPD();
  const prevDoc = globalThis.document;
  const makeEl = tag => {
    const listeners = new Map();
    return {
      tagName: tag.toUpperCase(),
      id: '',
      type: '',
      placeholder: '',
      title: '',
      className: '',
      parentNode: null,
      children: [],
      attributes: {},
      style: {},
      options: [],
      _listeners: listeners,
      value: '',
      disabled: false,
      checked: false,
      textContent: '',
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute(k, v) {
        const s = String(v);
        this.attributes[k] = s;
        if (k === 'id' || k === 'type' || k === 'title' || k === 'placeholder' || k === 'value') this[k] = s;
      },
      getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener(e, fn) { const k = e.toLowerCase(); if (!listeners.has(k)) listeners.set(k, []); listeners.get(k).push(fn); },
      dispatchEvent(e) { const t = typeof e === 'string' ? e : e.type; for (const fn of listeners.get(t.toLowerCase()) || []) fn(e); },
      click() { if (!this.disabled) this.dispatchEvent({ type: 'click', target: this }); },
      appendChild(c) {
        if (typeof c === 'string') { this.textContent += c; return c; }
        c.parentNode = this;
        this.children.push(c);
        if (this.tagName === 'SELECT' && c?.tagName === 'OPTION') {
          this.options.push(c);
          if (this.options.length === 1 && !this.value) this.value = c.value;
        }
        return c;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = n => {
          if (!n || typeof n !== 'object') return;
          if (n.tagName === sel.toUpperCase()) out.push(n);
          for (const ch of n.children || []) walk(ch);
        };
        walk(this);
        return out;
      }
    };
  };
  globalThis.document = { createElement: makeEl, createTextNode: s => String(s) };

  try {
    const plugin = AlgoStruct.getApp('linearprobingdictionary');
    let domainState = plugin.buildInitial().state;
    const logs = [];
    let toolbar = null;
    const engine = {
      isBusy: () => false,
      setStatus() {},
      runOperation(_snaps, opts = {}) {
        if (opts.nextState !== undefined) domainState = opts.nextState;
        if (opts.logText) logs.push(opts.logText);
        if (opts.clearInputsOnSuccess) toolbar?.clearInputs?.();
        toolbar?.update?.({ isBusy: false, canUndo: false, domainState });
      }
    };
    toolbar = plugin.createToolbar({ engine, getState: () => domainState });
    toolbar.update({ isBusy: false, canUndo: false, domainState });

    const controls = AlgoStruct.core.deepLink.collectControls(toolbar.element);
    const btnLabels = controls.buttons.map(b => b.label);
    const iterButtons = btnLabels.filter(l => l.toLowerCase().includes('iter'));
    assert.deepEqual(iterButtons, ['Iterate'], 'Must have exactly one Iterate button');
    for (const req of ['Insert', 'Delete', 'valueOf', 'isDefinedAt', 'Iterate', 'Random', 'Undo', 'Clear']) {
      assert.ok(btnLabels.includes(req), `Missing expected button ${req}`);
    }

    AlgoStruct.core.deepLink.runDeepLink(
      { appPlugin: plugin, descriptor: plugin.descriptor, toolbarEl: toolbar.element, session: { engineHandle: engine } },
      '?cap=7&alpha=0.75&empty=1&instant=1&ops=ins:10:ant,ins:17:bee,valueOf:10,isDefinedAt:17,iter,del:10'
    );
    assert.equal(domainState.capacity, 7);
    assert.equal(domainState.size, 1);
    assert.ok(logs.includes("valueOf('10') -> 'ant'"));
    assert.ok(logs.includes("isDefinedAt('17') -> true"));
    assert.ok(logs.some(l => l.startsWith('Iterate -> [') && l.includes('(10, ant)') && l.includes('(17, bee)')));
  } finally {
    globalThis.document = prevDoc;
  }
});
