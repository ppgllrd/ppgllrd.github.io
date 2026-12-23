import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadSCS() {
  return loadAlgoStruct([
    'shared/js/core/deepLink.js',
    'shared/js/ui/chrome.js',
    'shared/js/families/hashCommon.js',
    'apps/separatechainingset/model.js',
    'apps/separatechainingset/layout.js',
    'apps/separatechainingset/adapter.js',
    'apps/separatechainingset/descriptor.js',
    'apps/separatechainingset/app.js'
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

test('SeparateChainingHashSet emits borderless cyan [next*|elem*] nodes -> Element with zero overlap across adjacent chains', () => {
  const AlgoStruct = loadSCS();
  const { CORE_THEMES } = AlgoStruct.core;
  const domain = AlgoStruct.domains.separatechainingset;
  domain.SetNode.nextId = 0;

  const set = new domain.SeparateChainingHashSet(5, 3.0);
  for (const x of ['0', '5', '10', '1', '6', '2', '7', '12', '3', '4', '9']) {
    set.insert(x, () => {}, false);
  }
  assert.equal(set.size, 11);

  const snap = { state: set.getSnapshotData(), meta: {} };
  const resolved = { ...snap, resolved: domain.layout.resolve(snap) };
  const firstItem = set.table.find(Boolean);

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
    const elemRecs = compiled.records.filter(r => r.id.startsWith('main:elem:'));

    assert.equal(nodeRecs.length, 11);
    assert.equal(elemRecs.length, 11);

    for (const prefix of ['main:node:', 'main:elem:']) {
      const hovered = compiled.records.find(r => r.id === `${prefix}${firstItem.id}`);
      assert.equal(hovered.ringColor, theme.RING_FOCUS, `Missing hover ring on ${prefix}${firstItem.id}`);
    }

    for (let i = 0; i < nodeRecs.length; i++) {
      const node = nodeRecs[i];
      const elem = elemRecs[i];

      assert.equal(node.cells.length, 2, 'Node<T> must hold [next*, elem*]');
      assert.equal(node.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(node.cells[0].stroke, theme.NODE_PTR_BG);
      assert.equal(node.cells[0].insetStroke, false);
      assert.equal(node.cells[1].fill, theme.NODE_PTR_BG);
      assert.equal(node.cells[1].stroke, theme.NODE_PTR_BG);
      assert.equal(node.cells[1].insetStroke, false);
      assert.equal(elem.cells[0].fill, theme.NODE_VAL_BG);
      assert.equal(elem.cells[0].stroke, theme.NODE_VAL_BG);
      assert.equal(elem.cells[0].insetStroke, false);

      assert.ok(elem.y > node.y + node.h, 'Element must sit below Node<T>');
      const spineX = node.x + domain.VISUAL.nodePtrW / 2;
      assert.ok(elem.x > spineX, `Element ${elem.id} must clear vertical spineX`);
    }

    for (const link of compiled.connectors.filter(c => c.id.startsWith('main:link:'))) {
      assert.equal(link.x1, link.x2, `next spine link ${link.id} must be strictly vertical`);
    }

    const allBoxes = [...nodeRecs, ...elemRecs];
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

test('SeparateChainingHashSet enforces uniqueness, in-place update without spurious rehash, contains, delete, rehash, and iterator', () => {
  const AlgoStruct = loadSCS();
  const { CORE_THEMES } = AlgoStruct.core;
  const domain = AlgoStruct.domains.separatechainingset;
  domain.SetNode.nextId = 0;

  const set = new domain.SeparateChainingHashSet(5, 0.75);
  const snaps = [];
  const rec = (state, meta) => snaps.push({ state, meta });

  set.insert('0', rec);
  set.insert('5', rec);
  set.insert('10', rec);
  set.insert('1', rec); // size=4, LF = 0.8 > 0.75
  assert.equal(set.size, 4);
  assert.equal(set.capacity, 5);

  // Duplicate insert updates in place and does NOT trigger rehash
  const dup = set.insert('0', rec);
  assert.equal(dup.updated, true);
  assert.equal(dup.changed, false);
  assert.equal(set.size, 4);
  assert.equal(set.capacity, 5);

  assert.equal(set.contains('10', rec), true);
  assert.equal(set.contains('missing', rec), false);

  // Distinct insert triggers rehash (0.8 > 0.75)
  set.insert('2', rec);
  assert.equal(set.capacity, 11);
  assert.equal(set.size, 5);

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
  assert.ok(compiledFly.records.some(r => r.id.startsWith('rehash:flying:elem:')));

  assert.equal(set.delete('5', rec), true);
  assert.equal(set.contains('5', rec), false);
  assert.equal(set.size, 4);
  assert.equal(set.delete('nope', rec), false);

  const iterSnaps = [];
  const visited = plain(set.iterate((state, meta) => iterSnaps.push({ state, meta })));
  assert.equal(visited.length, 4);
  assert.deepEqual([...visited].sort(), ['0', '1', '10', '2']);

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
          if (activeNodeIds.has(nr.id)) assert.equal(nr.alpha, 1);
          else assert.ok(nr.alpha < 0.25, `Expected inactive chain node ${nr.id} translucent`);
        }
      }

      const arrow = compiledIter.connectors.find(c => c.id === 'scs:ptr:iter:arrow');
      if (!arrow) continue;
      const activeCol = cur.meta.iterator?.current?.col ?? prev?.meta?.iterator?.current?.col;
      if (activeCol === undefined) continue;
      const activeNodes = cur.state.table[activeCol] || [];
      const activeBoxes = compiledIter.records.filter(r =>
        activeNodes.some(n => r.id === `main:node:${n.id}` || r.id === `main:elem:${n.id}`)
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
});

test('SeparateChainingHashSet toolbar executes deep links and undo cleanly', () => {
  const AlgoStruct = loadSCS();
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
    const plugin = AlgoStruct.getApp('separatechainingset');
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
    for (const req of ['Insert', 'Delete', 'Contains', 'Iterate', 'Random', 'Undo', 'Clear']) {
      assert.ok(btnLabels.includes(req), `Missing expected button ${req}`);
    }

    AlgoStruct.core.deepLink.runDeepLink(
      { appPlugin: plugin, descriptor: plugin.descriptor, toolbarEl: toolbar.element, session: { engineHandle: engine } },
      '?cap=5&alpha=1.5&empty=1&instant=1&ops=ins:10,ins:10,ins:15,contains:10,contains:99,iter,del:10'
    );
    assert.equal(domainState.capacity, 5);
    assert.equal(domainState.size, 1);
    assert.ok(logs.includes("Update('10')"));
    assert.ok(logs.includes("Contains('10') -> true"));
    assert.ok(logs.includes("Contains('99') -> false"));
    assert.ok(logs.some(l => l.startsWith('Iterate -> {') && l.includes('10') && l.includes('15')));
  } finally {
    globalThis.document = prevDoc;
  }
});
