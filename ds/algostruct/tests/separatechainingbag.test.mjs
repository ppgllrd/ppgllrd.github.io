import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadSCB() {
  return loadAlgoStruct([
    'shared/js/core/deepLink.js',
    'shared/js/ui/chrome.js',
    'shared/js/families/hashCommon.js',
    'apps/separatechainingbag/model.js',
    'apps/separatechainingbag/layout.js',
    'apps/separatechainingbag/adapter.js',
    'apps/separatechainingbag/descriptor.js',
    'apps/separatechainingbag/app.js'
  ]);
}

const plain = v => JSON.parse(JSON.stringify(v));

function rectsOverlap(a, b, minGap = 0) {
  return !(
    a.x + a.w + minGap <= b.x ||
    b.x + b.w + minGap <= a.x ||
    a.y + a.h + minGap <= b.y ||
    b.y + b.h + minGap <= a.y
  );
}

test('SeparateChainingHashBag emits [next*|elem*] -> Entry[purple elem* borderless | count] -> Element with zero overlap across adjacent chains', () => {
  const AlgoStruct = loadSCB();
  const { CORE_THEMES } = AlgoStruct.core;
  const domain = AlgoStruct.domains.separatechainingbag;
  domain.BagNode.nextId = 0;

  const bag = new domain.SeparateChainingHashBag(5, 3.0);
  const items = [
    '0', '0', '5', '10',
    '1', '6', '6',
    '2', '7',
    '3', '8',
    '4', '9', '9', '9'
  ];
  for (const x of items) {
    bag.insert(x, () => {}, false);
  }
  assert.equal(bag.distinct, 11);
  assert.equal(bag.size, 15);

  const snap = { state: bag.getSnapshotData(), meta: {} };
  const resolved = { ...snap, resolved: domain.layout.resolve(snap) };
  const firstItem = bag.table.find(Boolean);

  for (const themeName of ['light', 'dark', 'highContrast']) {
    const theme = CORE_THEMES[themeName];
    const compiled = domain.sceneCompiler.compile({
      snapA: resolved,
      snapB: null,
      rawMorphProgress: 1,
      theme,
      hoveredRecordId: `main:node:${firstItem.id}`
    });

    const nodeRecs = compiled.records.filter(r => r.id.startsWith('main:node:'));
    const entryRecs = compiled.records.filter(r => r.id.startsWith('main:entry:'));
    const elemRecs = compiled.records.filter(r => r.id.startsWith('main:elem:'));

    assert.equal(nodeRecs.length, 11);
    assert.equal(entryRecs.length, 11);
    assert.equal(elemRecs.length, 11);

    // Every hovered group highlights all 3 parts (node, entry, elem)
    for (const prefix of ['main:node:', 'main:entry:', 'main:elem:']) {
      const targetId = prefix === 'main:node:' ? firstItem.id : firstItem.entryId;
      const hovered = compiled.records.find(r => r.id === `${prefix}${targetId}`);
      assert.equal(hovered.ringColor, theme.RING_FOCUS, `Missing hover ring on ${prefix}${targetId}`);
    }

    // Verify hierarchy & borderless purple Entry.elem* invariants
    for (let i = 0; i < nodeRecs.length; i++) {
      const node = nodeRecs[i];
      const entry = entryRecs[i];
      const elem = elemRecs[i];

      assert.equal(node.cells.length, 2, 'Node must hold [next*, elem*]');
      assert.equal(node.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(node.cells[1].fill, theme.STRUCT_ELEM_PTR_BG);
      assert.equal(node.cells[1].stroke, theme.STRUCT_ELEM_PTR_BG);
      assert.equal(node.cells[1].insetStroke, false);
      assert.equal(entry.cells.length, 2, 'Entry must hold [elem*, count]');
      assert.equal(entry.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(entry.cells[0].stroke, theme.NODE_PTR_BG);
      assert.equal(entry.cells[0].insetStroke, false);
      assert.equal(entry.cells[1].fill, theme.NODE_VAL_BG);
      assert.equal(entry.cells[1].stroke, theme.NODE_VAL_BG);
      assert.equal(entry.cells[1].insetStroke, false);

      assert.ok(entry.y > node.y + node.h, 'Entry must sit below Node');
      assert.ok(elem.y > entry.y + entry.h, 'Element must sit below Entry');

      const spineX = node.x + domain.VISUAL.nodePtrW / 2;
      assert.ok(entry.x > spineX, `Entry ${entry.id} must clear vertical spineX`);
      assert.ok(elem.x > spineX, `Element ${elem.id} must clear vertical spineX`);
    }

    // Vertical spine links must be straight vertical lines
    for (const link of compiled.connectors.filter(c => c.id.startsWith('main:link:'))) {
      assert.equal(link.x1, link.x2, `next spine link ${link.id} must be strictly vertical`);
    }

    // Zero pairwise overlap among all boxes across dense adjacent columns
    const allBoxes = [...nodeRecs, ...entryRecs, ...elemRecs];
    for (let i = 0; i < allBoxes.length; i++) {
      for (let j = i + 1; j < allBoxes.length; j++) {
        assert.equal(
          rectsOverlap(allBoxes[i], allBoxes[j], 2),
          false,
          `${allBoxes[i].id} overlaps ${allBoxes[j].id} in ${themeName}`
        );
      }
    }
  }
});

test('SeparateChainingHashBag supports multiplicities, occurrences, decrement-vs-unlink delete, rehash, and multi-copy iterator', () => {
  const AlgoStruct = loadSCB();
  const { CORE_THEMES } = AlgoStruct.core;
  const domain = AlgoStruct.domains.separatechainingbag;
  domain.BagNode.nextId = 0;

  const bag = new domain.SeparateChainingHashBag(5, 0.75);
  const snaps = [];
  const rec = (state, meta) => snaps.push({ state, meta });

  bag.insert('0', rec);
  bag.insert('0', rec); // increment count -> 2 (distinct stays 1)
  bag.insert('5', rec);
  bag.insert('10', rec);
  assert.equal(bag.distinct, 3);
  assert.equal(bag.size, 4);
  assert.equal(bag.occurrences('0', rec), 2);
  assert.equal(bag.occurrences('missing', rec), 0);

  // Inserting duplicate '0' keeps distinct=3 (3/5=0.6 <= 0.75), does NOT rehash
  bag.insert('0', rec);
  assert.equal(bag.distinct, 3);
  assert.equal(bag.size, 5);
  assert.equal(bag.capacity, 5);
  assert.equal(bag.occurrences('0', rec), 3);

  // Triggers rehash on distinct insertion when distinct/cap > 0.75 (insert 4th distinct -> 0.8 > 0.75, triggers on 5th)
  bag.insert('1', rec);
  bag.insert('2', rec);
  assert.equal(bag.capacity, 11);
  assert.equal(bag.distinct, 5);
  assert.equal(bag.size, 7);
  assert.equal(bag.occurrences('0', rec), 3);

  // Verify FLYING rehash snapshot compiles cleanly
  const resolved = snaps.map(s => ({ ...s, resolved: domain.layout.resolve(s) }));
  const flyingIdx = resolved.findIndex(s => s.meta.rehashMode && s.meta.phase === 'FLYING');
  assert.ok(flyingIdx > 0, 'Expected FLYING rehash snapshot');
  const compiledFly = domain.sceneCompiler.compile({
    snapA: resolved[flyingIdx - 1],
    snapB: resolved[flyingIdx],
    rawMorphProgress: 0.6,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledFly.overlays.some(o => o.text === 'Old Table'));
  assert.ok(compiledFly.overlays.some(o => o.text === 'New Table'));
  assert.ok(compiledFly.records.some(r => r.id.startsWith('rehash:flying:node:')));
  assert.ok(compiledFly.records.some(r => r.id.startsWith('rehash:flying:entry:')));
  assert.ok(compiledFly.records.some(r => r.id.startsWith('rehash:flying:elem:')));

  // Delete decrements when count > 1, unlinks when count == 1
  assert.equal(bag.delete('0', rec), 'decremented');
  assert.equal(bag.occurrences('0', rec), 2);
  assert.equal(bag.distinct, 5);
  assert.equal(bag.size, 6);

  assert.equal(bag.delete('5', rec), 'removed');
  assert.equal(bag.occurrences('5', rec), 0);
  assert.equal(bag.distinct, 4);
  assert.equal(bag.size, 5);
  assert.equal(bag.delete('nope', rec), false);

  // Multi-copy Iterator + translucent inactive chains + gutter arrow clearance
  const iterSnaps = [];
  const visited = plain(bag.iterate((state, meta) => iterSnaps.push({ state, meta })));
  assert.equal(visited.length, 5);
  assert.equal(visited.filter(x => x === '0').length, 2);

  function segIntersectsRect(ax, ay, bx, by, rx, ry, rw, rh) {
    const eps = 0.5;
    const minX = rx + eps;
    const maxX = rx + rw - eps;
    const minY = ry + eps;
    const maxY = ry + rh - eps;
    if (Math.abs(ax - bx) < 0.01) {
      if (ax <= minX || ax >= maxX) return false;
      return Math.max(ay, by) > minY && Math.min(ay, by) < maxY;
    }
    if (Math.abs(ay - by) < 0.01) {
      if (ay <= minY || ay >= maxY) return false;
      return Math.max(ax, bx) > minX && Math.min(ax, bx) < maxX;
    }
    return false;
  }

  for (let i = 0; i < iterSnaps.length; i++) {
    const cur = { ...iterSnaps[i], resolved: domain.layout.resolve(iterSnaps[i]) };
    const prev = i > 0 ? { ...iterSnaps[i - 1], resolved: domain.layout.resolve(iterSnaps[i - 1]) } : null;
    for (const rawMorphProgress of prev ? [0.2, 0.5, 0.8, 1] : [1]) {
      const compiledIter = domain.sceneCompiler.compile({
        snapA: prev || cur,
        snapB: prev ? cur : null,
        rawMorphProgress,
        theme: CORE_THEMES.light,
        hoveredRecordId: null
      });
      const nodeRecs = compiledIter.records.filter(r => r.id.startsWith('main:node:'));

      if (rawMorphProgress === 1 && cur.meta.iterator?.current) {
        const activeCol = cur.meta.iterator.current.col;
        const activeNodeIds = new Set((cur.state.table[activeCol] || []).map(n => `main:node:${n.id}`));
        for (const nr of nodeRecs) {
          if (activeNodeIds.has(nr.id)) {
            assert.equal(nr.alpha, 1);
          } else {
            assert.ok(nr.alpha < 0.3, `Expected inactive chain node ${nr.id} translucent, got alpha=${nr.alpha}`);
          }
        }
      }

      const arrow = compiledIter.connectors.find(c => c.id === 'scb:ptr:iter:arrow');
      if (!arrow) continue;
      const activeCol = cur.meta.iterator?.current?.col ?? prev?.meta?.iterator?.current?.col;
      if (activeCol === undefined) continue;
      const activeNodes = cur.state.table[activeCol] || [];
      const activeBoxes = compiledIter.records.filter(r =>
        activeNodes.some(n =>
          r.id === `main:node:${n.id}` ||
          r.id === `main:entry:${n.entryId}` ||
          r.id === `main:elem:${n.entryId}`
        )
      );
      for (let k = 0; k < arrow.points.length - 1; k++) {
        const p1 = arrow.points[k];
        const p2 = arrow.points[k + 1];
        for (const box of activeBoxes) {
          assert.equal(
            segIntersectsRect(p1.x, p1.y, p2.x, p2.y, box.x, box.y, box.w, box.h),
            false,
            `Iterator arrow segment intersects ${box.id}`
          );
        }
      }
    }
  }

  const yieldSnap = iterSnaps.find(s => s.meta.iterator?.current && s.meta.iterator?.flashYieldNode);
  assert.ok(yieldSnap);
  const yieldResolved = { ...yieldSnap, resolved: domain.layout.resolve(yieldSnap) };
  const compiledYield = domain.sceneCompiler.compile({
    snapA: yieldResolved,
    snapB: null,
    rawMorphProgress: 1,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledYield.overlays.some(o => o.id === 'scb:iter:flash:elem'));
  assert.ok(compiledYield.overlays.some(o => o.id === 'scb:iter:flash:copies'));
});

test('SeparateChainingHashBag toolbar executes deep links and undo cleanly', () => {
  const AlgoStruct = loadSCB();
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
    const plugin = AlgoStruct.getApp('separatechainingbag');
    let domainState = plugin.buildInitial().state;
    const logs = [];
    const history = [];
    let toolbar = null;
    const engine = {
      isBusy: () => false,
      setStatus() {},
      restoreHistory: () => history.pop(),
      runOperation(_snaps, opts = {}) {
        if (opts.recordHistory) history.push(opts.prevStateForHistory);
        if (opts.nextState !== undefined) domainState = opts.nextState;
        if (opts.logText) logs.push(opts.logText);
        if (opts.clearInputsOnSuccess) toolbar?.clearInputs?.();
        toolbar?.update?.({ isBusy: false, canUndo: history.length > 0, domainState });
      }
    };
    toolbar = plugin.createToolbar({ engine, getState: () => domainState });
    toolbar.update({ isBusy: false, canUndo: false, domainState });

    const controls = AlgoStruct.core.deepLink.collectControls(toolbar.element);
    const btnLabels = controls.buttons.map(b => b.label);
    for (const req of ['Insert', 'Delete', 'Occurrences', 'Iterate', 'Random', 'Undo', 'Clear']) {
      assert.ok(btnLabels.includes(req), `Missing expected button ${req}`);
    }

    AlgoStruct.core.deepLink.runDeepLink(
      { appPlugin: plugin, descriptor: plugin.descriptor, toolbarEl: toolbar.element, session: { engineHandle: engine } },
      '?cap=5&alpha=1.5&empty=1&instant=1&ops=ins:10,ins:10,ins:15,occ:10,occ:99,iter,del:10'
    );
    assert.equal(domainState.capacity, 5);
    assert.equal(domainState.distinct, 2);
    assert.equal(domainState.size, 2);
    assert.ok(logs.includes("occurrences('10') -> 2"));
    assert.ok(logs.includes("occurrences('99') -> 0"));
    assert.ok(logs.some(l => l.startsWith('Iterate -> [') && l.includes('10, 10') && l.includes('15')));
  } finally {
    globalThis.document = prevDoc;
  }
});
