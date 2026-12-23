import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadSCD() {
  return loadAlgoStruct([
    'shared/js/core/deepLink.js',
    'shared/js/ui/chrome.js',
    'shared/js/families/hashCommon.js',
    'apps/separatechainingdictionary/model.js',
    'apps/separatechainingdictionary/layout.js',
    'apps/separatechainingdictionary/adapter.js',
    'apps/separatechainingdictionary/descriptor.js',
    'apps/separatechainingdictionary/app.js'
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

test('SeparateChainingHashDictionary Option 1 emits [next*|elem*] -> Entry[key*|val*] -> staggered Key/Value with zero overlap across adjacent chains', () => {
  const AlgoStruct = loadSCD();
  const { CORE_THEMES } = AlgoStruct.core;
  const domain = AlgoStruct.domains.separatechainingdictionary;
  domain.DictionaryNode.nextId = 0;

  const dict = new domain.SeparateChainingHashDictionary(5, 3.0);
  const entries = [
    ['0', 'k0'], ['5', 'k5'], ['10', 'k10'],
    ['1', 'k1'], ['6', 'k6'],
    ['2', 'k2'], ['7', 'k7'],
    ['3', 'k3'], ['8', 'k8'],
    ['4', 'k4'], ['9', 'k9']
  ];
  for (const [k, v] of entries) {
    dict.insert(k, v, () => {}, false);
  }

  const snap = { state: dict.getSnapshotData(), meta: {} };
  const resolved = { ...snap, resolved: domain.layout.resolve(snap) };
  const firstItem = dict.table.find(Boolean);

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
    const keyRecs = compiled.records.filter(r => r.id.startsWith('main:key:'));
    const valRecs = compiled.records.filter(r => r.id.startsWith('main:val:'));

    assert.equal(nodeRecs.length, entries.length);
    assert.equal(entryRecs.length, entries.length);
    assert.equal(keyRecs.length, entries.length);
    assert.equal(valRecs.length, entries.length);

    // Every hovered group highlights all 4 parts (node, entry, key, val)
    for (const prefix of ['main:node:', 'main:entry:', 'main:key:', 'main:val:']) {
      const targetId = prefix === 'main:node:' ? firstItem.id : firstItem.entryId;
      const hovered = compiled.records.find(r => r.id === `${prefix}${targetId}`);
      assert.equal(hovered.ringColor, theme.RING_FOCUS, `Missing hover ring on ${prefix}${targetId}`);
    }

    // Verify vertical cascade invariants for every item
    for (let i = 0; i < nodeRecs.length; i++) {
      const node = nodeRecs[i];
      const entry = entryRecs[i];
      const key = keyRecs[i];
      const val = valRecs[i];

      assert.equal(node.cells.length, 2, 'Node must hold [next*, elem*]');
      assert.equal(node.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(node.cells[0].stroke, theme.NODE_PTR_BG);
      assert.equal(node.cells[1].fill, theme.STRUCT_ELEM_PTR_BG);
      assert.equal(node.cells[1].stroke, theme.STRUCT_ELEM_PTR_BG);
      assert.equal(entry.cells.length, 2, 'Entry must hold [key*, val*]');
      assert.equal(entry.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(entry.cells[1].fill, theme.NODE_PTR_BG);
      assert.equal(entry.cells[0].stroke, theme.NODE_PTR_BG);
      assert.equal(entry.cells[1].stroke, theme.NODE_PTR_BG);
      assert.ok(entry.y > node.y + node.h, 'Entry must sit below Node');
      assert.ok(key.y > entry.y + entry.h, 'Key (Level 1) must sit below Entry');
      assert.ok(val.y > key.y + key.h, 'Value (Level 2) must sit strictly below Key (staggered)');
      assert.ok(key.x < val.x, 'Key must sit under key* (left) and Value under val* (right)');
      assert.equal(val.cells[0].fill, theme.DICT_VAL_BG);

      // Vertical spine clearance: next* center is at node.x + nodePtrW/2; key/entry/val must stay strictly right of spine
      const spineX = node.x + domain.VISUAL.nodePtrW / 2;
      assert.ok(entry.x > spineX, `Entry ${entry.id} must clear vertical spineX`);
      assert.ok(key.x > spineX, `Key ${key.id} must clear vertical spineX`);
      assert.ok(val.x > spineX, `Value ${val.id} must clear vertical spineX`);
    }

    // Vertical spine links must be straight vertical lines
    for (const link of compiled.connectors.filter(c => c.id.startsWith('main:link:'))) {
      assert.equal(link.x1, link.x2, `next spine link ${link.id} must be strictly vertical`);
    }

    // Zero pairwise overlap among all boxes (nodes, entries, keys, values) across dense adjacent columns
    const allBoxes = [...nodeRecs, ...entryRecs, ...keyRecs, ...valRecs];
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

test('SeparateChainingHashDictionary supports insert/update, valueOf, isDefinedAt, delete, rehash, and translucent chain iteration', () => {
  const AlgoStruct = loadSCD();
  const { CORE_THEMES } = AlgoStruct.core;
  const domain = AlgoStruct.domains.separatechainingdictionary;
  domain.DictionaryNode.nextId = 0;

  const dict = new domain.SeparateChainingHashDictionary(5, 0.75);
  const snaps = [];
  const rec = (state, meta) => snaps.push({ state, meta });

  dict.insert('0', 'ant', rec);
  dict.insert('5', 'bee', rec);
  dict.insert('10', 'cat', rec);
  assert.equal(dict.size, 3);

  // Update existing key in place (size preserved, node/entry ids preserved)
  const existing = dict.table[0].next; // '5'
  const prevNodeId = existing.id;
  const prevEntryId = existing.entryId;
  const updRes = dict.insert('5', 'fox', rec);
  assert.equal(updRes.updated, true);
  assert.equal(updRes.changed, true);
  assert.equal(dict.size, 3);
  assert.equal(existing.id, prevNodeId);
  assert.equal(existing.entryId, prevEntryId);
  assert.equal(existing.value, 'fox');

  // Lookup operations
  assert.equal(dict.valueOf('5', rec), 'fox');
  assert.equal(dict.valueOf('missing', rec), null);
  assert.equal(dict.isDefinedAt('10', rec), true);
  assert.equal(dict.isDefinedAt('missing', rec), false);

  // Triggers rehash when inserting 5th item (load 4/5 = 0.8 > 0.75)
  dict.insert('1', 'owl', rec);
  dict.insert('2', 'ram', rec);
  assert.equal(dict.capacity, 11);
  assert.equal(dict.valueOf('5', rec), 'fox');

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
  assert.ok(compiledFly.records.some(r => r.id.startsWith('rehash:flying:key:')));
  assert.ok(compiledFly.records.some(r => r.id.startsWith('rehash:flying:val:')));

  // Delete
  assert.equal(dict.delete('5', rec), true);
  assert.equal(dict.delete('nope', rec), false);
  assert.equal(dict.isDefinedAt('5', rec), false);

  // Single Entry Iterator + translucent inactive chains
  const iterSnaps = [];
  const visited = plain(dict.iterate((state, meta) => iterSnaps.push({ state, meta })));
  assert.equal(visited.length, 4);
  assert.ok(visited.some(p => p.key === '0' && p.value === 'ant'));
  assert.ok(visited.some(p => p.key === '10' && p.value === 'cat'));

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

      const arrow = compiledIter.connectors.find(c => c.id === 'sc:ptr:iter:arrow');
      if (!arrow) continue;
      const activeCol = cur.meta.iterator?.current?.col ?? prev?.meta?.iterator?.current?.col;
      if (activeCol === undefined) continue;
      const activeNodes = cur.state.table[activeCol] || [];
      const activeBoxes = compiledIter.records.filter(r =>
        activeNodes.some(n =>
          r.id === `main:node:${n.id}` ||
          r.id === `main:entry:${n.entryId}` ||
          r.id === `main:key:${n.entryId}` ||
          r.id === `main:val:${n.entryId}`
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
  assert.ok(compiledYield.overlays.some(o => o.id === 'sc:iter:flash:key'));
  assert.ok(compiledYield.overlays.some(o => o.id === 'sc:iter:flash:val'));
});

test('SeparateChainingHashDictionary toolbar executes deep links and undo cleanly', () => {
  const AlgoStruct = loadSCD();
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
    const plugin = AlgoStruct.getApp('separatechainingdictionary');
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
    for (const req of ['Insert', 'Delete', 'valueOf', 'isDefinedAt', 'Iterate', 'Random', 'Undo', 'Clear']) {
      assert.ok(btnLabels.includes(req), `Missing expected button ${req}`);
    }

    AlgoStruct.core.deepLink.runDeepLink(
      { appPlugin: plugin, descriptor: plugin.descriptor, toolbarEl: toolbar.element, session: { engineHandle: engine } },
      '?cap=5&alpha=1.5&empty=1&instant=1&ops=ins:10:ant,ins:15:bee,valueOf:10,isDefinedAt:15,iter,del:10'
    );
    assert.equal(domainState.capacity, 5);
    assert.equal(domainState.size, 1);
    assert.ok(logs.includes("valueOf('10') -> 'ant'"));
    assert.ok(logs.includes("isDefinedAt('15') -> true"));
    assert.ok(logs.some(l => l.startsWith('Iterate -> [') && l.includes('(10, ant)') && l.includes('(15, bee)')));
  } finally {
    globalThis.document = prevDoc;
  }
});
