import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadLPB() {
  return loadAlgoStruct([
    'shared/js/core/deepLink.js',
    'shared/js/ui/chrome.js',
    'shared/js/families/hashCommon.js',
    'apps/linearprobingbag/model.js',
    'apps/linearprobingbag/layout.js',
    'apps/linearprobingbag/adapter.js',
    'apps/linearprobingbag/descriptor.js',
    'apps/linearprobingbag/app.js'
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

test('LinearProbingHashBag supports distinct Entry counts, occurrences, decrement-or-repair deletion, rehash, and multi-copy iterator', () => {
  const AlgoStruct = loadLPB();
  const lpb = AlgoStruct.domains.linearprobingbag;
  const ht = new lpb.LinearProbingHashBag(7, 0.75);
  const rec = createFakeRec(ht.getSnapshotData(), lpb.emptyLPBMeta);

  // Collide 6, 13, 20 with duplicate inserts incrementing count without increasing distinct
  ht.insert('6', rec);
  ht.insert('13', rec);
  const prev13Id = ht.table[0].id;
  ht.insert('13', rec);
  ht.insert('13', rec);
  ht.insert('20', rec);

  assert.equal(ht.distinct, 3);
  assert.equal(ht.size, 5);
  assert.equal(ht.table[6]?.elem, '6');
  assert.equal(ht.table[6]?.count, 1);
  assert.equal(ht.table[0]?.id, prev13Id);
  assert.equal(ht.table[0]?.count, 3);
  assert.equal(ht.table[1]?.elem, '20');

  // Occurrences hit and miss
  assert.equal(ht.occurrences('13', rec), 3);
  assert.equal(ht.occurrences('99', rec), 0);

  // Multi-copy iterate yields each copy count times
  const iterated = ht.iterate(rec);
  assert.deepEqual(iterated, ['13', '13', '13', '20', '6']);
  assert.ok(
    rec.snapshots.some(s => s.text.includes("next() yields '13'") && s.text.includes('copy 2 of 3')),
    'Multi-copy iterate should emit copy progress snapshots'
  );

  // Delete when count > 1 decrements in place without shifting cluster
  assert.equal(ht.delete('13', rec, 'backward'), 'decremented');
  assert.equal(ht.table[0]?.elem, '13');
  assert.equal(ht.table[0]?.count, 2);
  assert.equal(ht.distinct, 3);
  assert.equal(ht.size, 4);

  // Backward shift delete when count == 1 ('6') pulls '13' (x2) and '20' (x1) back
  assert.equal(ht.delete('6', rec, 'backward'), 'removed');
  assert.equal(ht.distinct, 2);
  assert.equal(ht.size, 3);
  assert.equal(ht.table[6]?.elem, '13');
  assert.equal(ht.table[6]?.count, 2);
  assert.equal(ht.table[0]?.elem, '20');
  assert.equal(ht.table[1], null);

  // Rehash cluster delete of '13' twice removes it and relocates '20'
  assert.equal(ht.delete('13', rec, 'rehashCluster'), 'decremented');
  assert.equal(ht.delete('13', rec, 'rehashCluster'), 'removed');
  assert.equal(ht.distinct, 1);
  assert.equal(ht.size, 1);
  assert.equal(ht.table[6]?.elem, '20');

  // Rehash expands capacity to next prime >= 2*7 (17) while preserving multiplicities
  ht.insert('20', rec);
  ht.rehash(rec);
  assert.equal(ht.capacity, 17);
  assert.equal(ht.occurrences('20', rec), 2);
});

test('LinearProbingHashBag scene compiles non-overlapping Entry [elem* | count], Element, and badges across themes + mid-rehash FLYING unit', () => {
  const AlgoStruct = loadLPB();
  const lpb = AlgoStruct.domains.linearprobingbag;
  const plugin = AlgoStruct.getApp('linearprobingbag');
  const ht = new lpb.LinearProbingHashBag(7, 0.75);
  const rec = createFakeRec(ht.getSnapshotData(), lpb.emptyLPBMeta);

  for (const el of ['0', '0', '1', '2', '3', '3', '4', '5']) {
    ht.insert(el, rec);
  }
  const denseSnap = { state: ht.getSnapshotData(), meta: lpb.emptyLPBMeta() };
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
      hoveredRecordId: 'main:cell:3'
    });

    const slotCells = scene.records.filter(r => r.id.startsWith('main:cell:'));
    const entries = scene.records.filter(r => r.id.startsWith('main:entry:'));
    const elems = scene.records.filter(r => r.id.startsWith('main:elem:'));
    assert.equal(slotCells.length, 7);
    for (const sc of slotCells) {
      assert.equal(sc.cells[0].fill, theme.STRUCT_ELEM_PTR_BG);
      assert.equal(sc.cells[0].stroke, theme.STRUCT_ELEM_PTR_BG);
    }
    assert.equal(entries.length, 6);
    for (const en of entries) {
      assert.equal(en.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(en.cells[0].stroke, theme.NODE_PTR_BG);
    }
    assert.equal(elems.length, 6);
    assert.ok(
      Array.isArray(scene.drawOrder) && scene.drawOrder.length >= scene.records.length + scene.connectors.length,
      'scene.drawOrder must include all compiled records and connectors'
    );
    assert.ok(scene.drawOrder.some(d => d.kind === 'record' && String(d.value?.id).startsWith('main:cell:')));
    assert.ok(scene.drawOrder.some(d => d.kind === 'record' && String(d.value?.id).startsWith('main:entry:')));
    assert.ok(scene.drawOrder.some(d => d.kind === 'record' && String(d.value?.id).startsWith('main:elem:')));

    for (let idx = 0; idx < entries.length; idx++) {
      assert.ok(entries[idx].y + entries[idx].h < elems[idx].y, 'Entry box must sit strictly above Element box');
    }

    const allBoxes = [...entries, ...elems];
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

  // Verify mid-rehash FLYING Entry -> Element unit renders cleanly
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
  assert.ok(rehashScene.records.some(r => r.id === 'rehash:flying:elem'));
});

test('LinearProbingHashBag toolbar omits Minimum/Maximum and executes occurrences/iterate/del deep links', () => {
  const AlgoStruct = loadLPB();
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
    const plugin = AlgoStruct.getApp('linearprobingbag');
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
    for (const req of ['Insert', 'Delete', 'Occurrences', 'Iterate', 'Random', 'Undo', 'Clear']) {
      assert.ok(btnLabels.includes(req), `Missing expected button ${req}`);
    }
    for (const forbidden of ['Minimum', 'Min', 'Maximum', 'Max']) {
      assert.equal(btnLabels.includes(forbidden), false, `Unordered HashBag must not expose ${forbidden}`);
    }

    AlgoStruct.core.deepLink.runDeepLink(
      { appPlugin: plugin, descriptor: plugin.descriptor, toolbarEl: toolbar.element, session: { engineHandle: engine } },
      '?cap=7&alpha=0.75&empty=1&instant=1&ops=ins:10,ins:10,ins:17,occ:10,occ:99,iter,del:10'
    );
    assert.equal(domainState.capacity, 7);
    assert.equal(domainState.distinct, 2);
    assert.equal(domainState.size, 2);
    assert.ok(logs.includes("Occurrences('10') -> 2"));
    assert.ok(logs.includes("Occurrences('99') -> 0"));
    assert.ok(logs.some(l => l.startsWith('Iterate -> [') && l.includes('10, 10') && l.includes('17')));
  } finally {
    globalThis.document = prevDoc;
  }
});
