import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadLPS() {
  return loadAlgoStruct([
    'shared/js/core/deepLink.js',
    'shared/js/ui/chrome.js',
    'shared/js/families/hashCommon.js',
    'apps/linearprobingset/model.js',
    'apps/linearprobingset/layout.js',
    'apps/linearprobingset/adapter.js',
    'apps/linearprobingset/descriptor.js',
    'apps/linearprobingset/app.js'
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

test('LinearProbingHashSet supports insert, duplicate in-place update, contains, delete modes, rehash, and element iterator', () => {
  const AlgoStruct = loadLPS();
  const lps = AlgoStruct.domains.linearprobingset;
  const ht = new lps.LinearProbingHashSet(7, 0.75);
  const rec = createFakeRec(ht.getSnapshotData(), lps.emptyLPSMeta);

  // Collide elements 6, 13, 20 (all hash to 6 mod 7 -> wraps to 6, 0, 1)
  ht.insert('6', rec);
  ht.insert('13', rec);
  ht.insert('20', rec);
  assert.equal(ht.size, 3);
  assert.equal(ht.table[6], '6');
  assert.equal(ht.table[0], '13');
  assert.equal(ht.table[1], '20');

  // Duplicate insert updates in place without increasing size or creating duplicates
  const dupRes = ht.insert('13', rec);
  assert.equal(dupRes.updated, true);
  assert.equal(dupRes.changed, false);
  assert.equal(ht.size, 3);
  assert.equal(ht.table[0], '13');

  // Contains hit and miss
  assert.equal(ht.contains('13', rec), true);
  assert.equal(ht.contains('99', rec), false);

  // Iterate yields active elements in backing-array slot order
  const iterated = ht.iterate(rec);
  assert.deepEqual(iterated, ['13', '20', '6']);
  assert.ok(
    rec.snapshots.some(s => s.text.includes("next() yields '13'")),
    'Iterate should emit yielded element message'
  );

  // Backward shift delete of '6' pulls '13' to slot 6 and '20' to slot 0
  assert.equal(ht.delete('6', rec, 'backward'), true);
  assert.equal(ht.size, 2);
  assert.equal(ht.table[6], '13');
  assert.equal(ht.table[0], '20');
  assert.equal(ht.table[1], null);

  // Rehash cluster delete of '13' relocates '20' to slot 6
  assert.equal(ht.delete('13', rec, 'rehashCluster'), true);
  assert.equal(ht.size, 1);
  assert.equal(ht.table[6], '20');

  // Rehash expands to next prime >= 2*7 (17)
  ht.rehash(rec);
  assert.equal(ht.capacity, 17);
  assert.equal(ht.contains('20', rec), true);
});

test('LinearProbingHashSet scene compiles non-overlapping boxes across themes, drawOrder completeness, and mid-rehash flying box', () => {
  const AlgoStruct = loadLPS();
  const lps = AlgoStruct.domains.linearprobingset;
  const plugin = AlgoStruct.getApp('linearprobingset');
  const ht = new lps.LinearProbingHashSet(7, 0.75);
  const rec = createFakeRec(ht.getSnapshotData(), lps.emptyLPSMeta);

  for (const el of ['0', '1', '2', '3', '4', '5']) {
    ht.insert(el, rec);
  }
  const denseSnap = { state: ht.getSnapshotData(), meta: lps.emptyLPSMeta() };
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

    const cells = scene.records.filter(r => r.id.startsWith('main:cell:'));
    assert.equal(cells.length, 7);
    assert.ok(
      Array.isArray(scene.drawOrder) && scene.drawOrder.length >= scene.records.length + scene.connectors.length,
      'scene.drawOrder must include all compiled records and connectors'
    );
    assert.ok(scene.drawOrder.some(d => d.kind === 'record' && String(d.value?.id).startsWith('main:cell:')));
    assert.ok(scene.drawOrder.some(d => d.kind === 'record' && String(d.value?.id).startsWith('lps:struct')));

    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        assert.equal(
          rectsOverlap(cells[i], cells[j], 2),
          false,
          `${cells[i].id} overlaps ${cells[j].id} in ${themeMode}`
        );
      }
    }
  }

  // Verify mid-rehash FLYING snapshot compiles cleanly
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
  assert.ok(rehashScene.records.some(r => r.id === 'rehash:flying'));
});

test('LinearProbingHashSet toolbar omits Minimum/Maximum and executes unordered set operations & deep links', () => {
  const AlgoStruct = loadLPS();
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
    const plugin = AlgoStruct.getApp('linearprobingset');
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
    for (const req of ['Insert', 'Delete', 'Contains', 'Iterate', 'Random', 'Undo', 'Clear']) {
      assert.ok(btnLabels.includes(req), `Missing expected button ${req}`);
    }
    for (const forbidden of ['Minimum', 'Min', 'Maximum', 'Max', 'Union', 'Intersection', 'Difference']) {
      assert.equal(btnLabels.includes(forbidden), false, `Unordered HashSet must not expose ${forbidden}`);
    }

    AlgoStruct.core.deepLink.runDeepLink(
      { appPlugin: plugin, descriptor: plugin.descriptor, toolbarEl: toolbar.element, session: { engineHandle: engine } },
      '?cap=7&alpha=0.75&empty=1&instant=1&ops=ins:10,ins:10,ins:17,contains:10,contains:99,iter,del:10'
    );
    assert.equal(domainState.capacity, 7);
    assert.equal(domainState.size, 1);
    assert.ok(logs.includes("Update('10')"), `Expected Update('10') log, got ${JSON.stringify(logs)}`);
    assert.ok(logs.includes("Contains('10') -> true"));
    assert.ok(logs.includes("Contains('99') -> false"));
    assert.ok(logs.some(l => l.startsWith('Iterate -> {') && l.includes('10') && l.includes('17')));
  } finally {
    globalThis.document = prevDoc;
  }
});
