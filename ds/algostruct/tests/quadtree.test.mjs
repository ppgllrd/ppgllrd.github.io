import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function loadQuadtree() {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'quadtree.html'), 'utf8');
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

function makeRecorder(initialState, qt) {
  const snaps = [{ state: initialState, meta: qt.emptyQTMeta(), text: 'init' }];
  return {
    snaps,
    emit(state, extra = {}) {
      snaps.push({
        state,
        meta: extra.meta || qt.emptyQTMeta(),
        text: extra.text || '',
        pause: extra.pause ?? 0,
        speed: extra.speed ?? 1
      });
    }
  };
}

function makeFakeEl(tag) {
  const listeners = new Map();
  let _value = '';
  return {
    tagName: tag.toUpperCase(),
    className: '',
    children: [],
    attributes: {},
    style: {},
    disabled: false,
    checked: false,
    hidden: false,
    textContent: '',
    title: '',
    options: [],
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; }
    },
    get value() {
      return _value;
    },
    set value(v) {
      _value = v === undefined || v === null ? '' : String(v);
    },
    setAttribute(k, v) {
      const s = String(v);
      this.attributes[k] = s;
      if (k === 'id' || k === 'type' || k === 'title' || k === 'placeholder' || k === 'value') {
        this[k] = s;
      }
    },
    getAttribute(k) {
      return this.attributes[k] ?? null;
    },
    addEventListener(evt, fn) {
      const key = String(evt).toLowerCase();
      if (!listeners.has(key)) listeners.set(key, []);
      listeners.get(key).push(fn);
    },
    dispatchEvent(evt) {
      const type = typeof evt === 'string' ? evt : evt?.type;
      for (const fn of listeners.get(String(type).toLowerCase()) || []) fn(evt);
    },
    click() {
      if (!this.disabled) this.dispatchEvent({ type: 'click', target: this });
    },
    appendChild(child) {
      if (typeof child === 'string') {
        this.textContent += child;
        return child;
      }
      this.children.push(child);
      if (this.tagName === 'SELECT' && child?.tagName === 'OPTION') {
        this.options.push(child);
        if (this.options.length === 1 && !_value) _value = child.value;
      }
      return child;
    },
    append(...items) {
      for (const it of items) {
        if (typeof it === 'string') this.textContent += it;
        else if (it) this.appendChild(it);
      }
    },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
}

function collectBy(node, pred, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (pred(node)) out.push(node);
  for (const c of node.children || []) collectBy(c, pred, out);
  return out;
}

test('QuadtreeModel subdivides on capacity overflow and rejects duplicate points', () => {
  const runtime = loadQuadtree();
  const qt = runtime.domains.quadtree;

  // Bucket capacity = 1
  const m1 = new qt.QuadtreeModel(1);
  const r1 = makeRecorder(m1.getState(), qt);
  const a = m1.insert(20, 20, r1);
  assert.equal(a.inserted, true);
  assert.equal(m1.root.divided, false);
  assert.equal(qt.countNodes(m1.root), 1);

  // Duplicate rejected
  const dup = m1.insert(20, 20, r1);
  assert.equal(dup.inserted, false);
  assert.equal(dup.duplicate, true);
  assert.equal(qt.collectPoints(m1.root).length, 1);

  // Second point triggers subdivision
  const b = m1.insert(80, 75, r1);
  assert.equal(b.inserted, true);
  assert.equal(m1.root.divided, true);
  assert.equal(qt.countNodes(m1.root), 5);
  assert.equal(m1.root.points.length, 0);
  assert.equal(m1.root.children.nw.points.length, 1);
  assert.equal(m1.root.children.se.points.length, 1);
  assert.ok(r1.snaps.some(s => s.text.includes('subdividing')));

  // Bucket capacity = 2 delays subdivision until the 3rd point
  const m2 = new qt.QuadtreeModel(2);
  const r2 = makeRecorder(m2.getState(), qt);
  m2.insert(15, 15, r2);
  m2.insert(80, 20, r2);
  assert.equal(m2.root.divided, false);
  assert.equal(m2.root.points.length, 2);
  m2.insert(20, 80, r2);
  assert.equal(m2.root.divided, true);
  assert.equal(qt.countNodes(m2.root), 5);
  assert.equal(qt.collectPoints(m2.root).length, 3);
});

test('QuadtreeModel search hits existing points and misses absent ones', () => {
  const runtime = loadQuadtree();
  const qt = runtime.domains.quadtree;
  const model = new qt.QuadtreeModel(1);
  const rec = makeRecorder(model.getState(), qt);

  const pts = [[12, 18], [75, 22], [25, 80], [82, 78], [30, 35]];
  for (const [x, y] of pts) model.insert(x, y, rec);

  for (const [x, y] of pts) {
    const hit = model.search(x, y, rec);
    assert.ok(hit, `Expected to find (${x}, ${y})`);
    assert.equal(hit.x, x);
    assert.equal(hit.y, y);
  }
  assert.equal(model.search(50, 50, rec), null);
  assert.equal(model.search(12, 19, rec), null);
});

test('QuadtreeModel delete removes point and merges sibling leaves back into parent', () => {
  const runtime = loadQuadtree();
  const qt = runtime.domains.quadtree;
  const model = new qt.QuadtreeModel(2);
  const rec = makeRecorder(model.getState(), qt);

  model.insert(15, 20, rec);
  model.insert(75, 25, rec);
  model.insert(20, 75, rec);
  assert.equal(model.root.divided, true);
  assert.equal(qt.countNodes(model.root), 5);

  // Deleting a missing point returns false and keeps tree unchanged
  assert.equal(model.delete(99, 99, rec), false);
  assert.equal(qt.collectPoints(model.root).length, 3);

  // Deleting 1 of 3 points brings total to 2 <= cap (2), collapsing root
  assert.equal(model.delete(20, 75, rec), true);
  assert.equal(model.root.divided, false);
  assert.equal(qt.countNodes(model.root), 1);
  assert.equal(model.root.points.length, 2);
  assert.ok(rec.snaps.some(s => s.text.includes('Merged 4 leaves')));
});

test('QuadtreeModel rangeQuery matches brute-force scan across multiple rectangles', () => {
  const runtime = loadQuadtree();
  const qt = runtime.domains.quadtree;
  const model = new qt.QuadtreeModel(1);
  const rec = makeRecorder(model.getState(), qt);

  const coords = [
    [10, 12], [22, 18], [35, 38], [48, 49],
    [60, 15], [88, 22], [18, 70], [42, 85],
    [66, 66], [78, 82], [95, 92], [50, 50]
  ];
  for (const [x, y] of coords) model.insert(x, y, rec);

  const boxes = [
    [0, 0, 50, 50],
    [15, 15, 70, 70],
    [55, 55, 100, 100],
    [0, 0, 100, 100],
    [90, 0, 100, 10],
    [80, 90, 20, 10] // reversed corners
  ];

  for (const [x1, y1, x2, y2] of boxes) {
    const bx = Math.min(x1, x2);
    const by = Math.min(y1, y2);
    const ex = Math.max(x1, x2);
    const ey = Math.max(y1, y2);
    const expected = coords
      .filter(([x, y]) => x >= bx && x <= ex && y >= by && y <= ey)
      .map(([x, y]) => `${x},${y}`)
      .sort();

    const actual = model
      .rangeQuery(x1, y1, x2, y2, rec)
      .map(p => `${p.x},${p.y}`)
      .sort();

    assert.deepEqual(actual, expected, `rangeQuery mismatch for [${x1},${y1},${x2},${y2}]`);
  }
});

test('Quadtree renders borderless dual and Implementation struct views across all 3 themes', () => {
  const runtime = loadQuadtree();
  const plugin = runtime.getApp('quadtree');
  const qt = runtime.domains.quadtree;

  const init = plugin.buildInitial();
  const model = new qt.QuadtreeModel(init.state.capacity, init.state);
  const rec = makeRecorder(model.getState(), qt);
  model.rangeQuery(10, 10, 45, 45, rec);
  const querySnap = rec.snaps.find(s => s.meta?.resultPill && s.meta.queryBox);
  assert.ok(querySnap, 'Expected a snapshot with queryBox and resultPill');

  for (const structView of [false, true]) {
    const viewOpts = { showLabels: true, showNulls: true, structView };
    const resolved = plugin.layoutEngine.resolve(querySnap, viewOpts);
    const bounds = plugin.layoutEngine.getBounds(resolved, viewOpts, querySnap);
    assert.ok(Number.isFinite(bounds.minX) && Number.isFinite(bounds.maxX));
    assert.ok(Number.isFinite(bounds.minY) && Number.isFinite(bounds.maxY));

    for (const themeName of ['light', 'dark', 'highContrast']) {
      const theme = runtime.core.CORE_THEMES[themeName];
      const scene = plugin.sceneCompiler.compile({
        snapA: { ...querySnap, resolved },
        snapB: null,
        t: 1,
        rawMorphProgress: 1,
        playbackState: 'IDLE',
        theme,
        viewOpts,
        hoveredRecordId: null
      });

      assert.ok(scene.records.length > 0, `Expected records (${themeName}, structView=${structView})`);
      assert.ok(scene.connectors.length > 0, `Expected connectors (${themeName}, structView=${structView})`);

      const pill = scene.overlays.find(o => o.id === 'qt:result-pill');
      assert.ok(pill, `Expected result pill overlay (${themeName}, structView=${structView})`);

      if (structView) {
        // Verify root handle and borderless QuadNode struct cells using purple pts* and cyan child pointers
        const handlePtr =
          (scene.pointers || []).find(p => p.id === 'qt:ptr:root') ||
          scene.records.find(r => r.id === 'qt:ptr:root');
        assert.ok(handlePtr, `structView (${themeName}) should render root handle`);

        const allCells = scene.records.flatMap(r => r.cells || []);
        const ptsPtrCells = allCells.filter(c => c.fill === theme.STRUCT_ELEM_PTR_BG);
        assert.ok(ptsPtrCells.length > 0, `structView (${themeName}) should color pts* cells with STRUCT_ELEM_PTR_BG`);
        for (const c of ptsPtrCells) {
          assert.ok(!c.lineWidth || c.stroke === null || c.stroke === c.fill, 'pts* cell must be borderless');
        }

        const quadPtrCells = allCells.filter(c => c.fill === theme.NODE_PTR_BG);
        assert.ok(quadPtrCells.length > 0, `structView (${themeName}) should color NW/NE/SW/SE cells with NODE_PTR_BG`);
        for (const c of quadPtrCells) {
          assert.ok(!c.lineWidth || c.stroke === null || c.stroke === c.fill, 'quad pointer cell must be borderless');
        }

        const ptBoxes = scene.records
          .filter(r => String(r.id).startsWith('qt:struct:pt:'))
          .flatMap(r => r.cells || []);
        assert.ok(ptBoxes.length > 0, `structView (${themeName}) should render linked (x, y) point boxes`);
        for (const c of ptBoxes) {
          assert.ok(!c.lineWidth || c.stroke === null || c.stroke === c.fill, 'point box must be borderless');
        }
      } else {
        // Verify dual 2D plane + 4-way tree elements are borderless
        const treeNodes = scene.records.filter(r => r.interactive && String(r.id).startsWith('qt:node:'));
        assert.ok(treeNodes.length > 0, `dual view (${themeName}) should render clickable tree nodes`);
        const pts = scene.records.filter(r => r.interactive && String(r.id).startsWith('qt:pt:'));
        assert.ok(pts.length > 0, `dual view (${themeName}) should render clickable 2D points`);
      }
    }
  }
});

test('Quadtree toolbar handles Insert, Search, Query, Delete, Cap change, Clear, and Undo', () => {
  const runtime = loadQuadtree();
  const plugin = runtime.getApp('quadtree');
  const qt = runtime.domains.quadtree;

  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: tag => makeFakeEl(tag),
    createTextNode: s => String(s)
  };

  try {
    const init = plugin.buildInitial();
    let currentState = init.state;
    const history = [];
    const ops = [];

    const mockEngine = {
      isBusy: () => false,
      setStatus() {},
      restoreHistory() {
        return history.pop();
      },
      undo() {
        if (history.length > 0) {
          const restored = history.pop();
          runtime.executeAppUndo(plugin, mockEngine, currentState, toolbar);
          currentState = restored;
          toolbar.update({ isBusy: false, canUndo: history.length > 0, domainState: currentState });
        }
      },
      runOperation(snaps, opts = {}) {
        if (opts.recordHistory && opts.prevStateForHistory !== undefined) {
          history.push(opts.prevStateForHistory);
        }
        ops.push({ snaps, opts });
        if (Object.prototype.hasOwnProperty.call(opts, 'nextState')) {
          currentState = opts.nextState;
        }
        toolbar.update({ isBusy: false, canUndo: history.length > 0, domainState: currentState });
      }
    };

    const toolbar = plugin.createToolbar({
      engine: mockEngine,
      getState: () => currentState,
      getViewOpts: () => plugin.initialViewOpts,
      onViewOptionChange() {}
    });
    toolbar.update({ isBusy: false, canUndo: false, domainState: currentState });

    const buttons = new Map(
      collectBy(toolbar.element, el => el.tagName === 'BUTTON').map(b => [b.textContent.trim(), b])
    );
    const pointInput = collectBy(toolbar.element, el => el.id === 'qt-point-input')[0];
    const rangeInput = collectBy(toolbar.element, el => el.id === 'qt-range-input')[0];
    const capSelect = collectBy(toolbar.element, el => el.id === 'qt-cap-select')[0];

    const initialCount = qt.collectPoints(currentState.root).length;

    // Insert new point
    pointInput.value = '55, 45';
    buttons.get('Insert').click();
    assert.equal(qt.collectPoints(currentState.root).length, initialCount + 1);
    assert.equal(ops[ops.length - 1].opts.recordHistory, true);

    // Search
    pointInput.value = '55, 45';
    buttons.get('Search').click();
    assert.ok(ops[ops.length - 1].opts.logText.includes('Found'));

    // Range Query
    rangeInput.value = '0, 0, 100, 100';
    buttons.get('Query').click();
    assert.ok(ops[ops.length - 1].opts.logText.includes(`-> ${initialCount + 1}`));

    // Delete
    pointInput.value = '55, 45';
    buttons.get('Delete').click();
    assert.equal(qt.collectPoints(currentState.root).length, initialCount);

    // Cap change rebuilds with new capacity preserving all points
    capSelect.value = '3';
    capSelect.dispatchEvent({ type: 'change', target: capSelect });
    assert.equal(currentState.capacity, 3);
    assert.equal(qt.collectPoints(currentState.root).length, initialCount);

    // Clear empties tree and disables buttons
    buttons.get('Clear').click();
    assert.equal(qt.collectPoints(currentState.root).length, 0);
    assert.equal(buttons.get('Delete').disabled, true);
    assert.equal(buttons.get('Search').disabled, true);
    assert.equal(buttons.get('Query').disabled, true);
    assert.equal(buttons.get('Clear').disabled, true);

    // Undo restores previous state
    buttons.get('Undo').click();
    assert.equal(qt.collectPoints(currentState.root).length, initialCount);
    assert.equal(buttons.get('Delete').disabled, false);
  } finally {
    globalThis.document = prevDoc;
  }
});

test('Quadtree draws struct arrows above node boxes, backs NW/NE/SW/SE labels with BADGE_BG, shows (x,y) in leaves, and cross-highlights on click', () => {
  const runtime = loadQuadtree();
  const plugin = runtime.getApp('quadtree');
  const qt = runtime.domains.quadtree;
  const theme = runtime.core.CORE_THEMES.light;

  // Multi-point leaf (cap = 2) to verify stacked (x,y) coordinates in dual view
  const m = new qt.QuadtreeModel(2);
  const silent = { emit() {} };
  m.insert(15, 20, silent);
  m.insert(30, 35, silent);
  m.insert(80, 20, silent);
  const state = m.getState();
  const baseSnap = { state, meta: qt.emptyQTMeta(), text: 'ready' };

  // 1. Struct view drawOrder: connectors must follow all QuadNode struct boxes
  const structOpts = { showLabels: true, showNulls: true, structView: true };
  const structResolved = plugin.layoutEngine.resolve(baseSnap, structOpts);
  const structScene = plugin.sceneCompiler.compile({
    snapA: { ...baseSnap, resolved: structResolved },
    snapB: null,
    t: 1,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme,
    viewOpts: structOpts,
    hoveredRecordId: null
  });
  assert.ok(Array.isArray(structScene.drawOrder), 'structView must provide drawOrder');
  let lastStructIdx = -1;
  let firstEdgeIdx = Infinity;
  let firstPtsArrowIdx = Infinity;
  structScene.drawOrder.forEach((item, idx) => {
    const id = String(item.value?.id || '');
    if (item.kind === 'record' && /^qt:struct:\d+$/.test(id)) lastStructIdx = Math.max(lastStructIdx, idx);
    if (item.kind === 'connector' && id.startsWith('qt:struct:edge:')) firstEdgeIdx = Math.min(firstEdgeIdx, idx);
    if (item.kind === 'connector' && id.startsWith('qt:struct:pts-arrow:')) firstPtsArrowIdx = Math.min(firstPtsArrowIdx, idx);
  });
  assert.ok(lastStructIdx >= 0, 'Expected QuadNode struct records');
  assert.ok(firstEdgeIdx > lastStructIdx, 'Child pointer arrows must draw AFTER all QuadNode boxes');
  assert.ok(firstPtsArrowIdx > lastStructIdx, 'pts* arrows must draw AFTER all QuadNode boxes');

  // 2. Dual view: NW/NE/SW/SE labels have BADGE_BG pill background; leaves show (x,y) coordinates
  const dualOpts = { showLabels: true, showNulls: true, structView: false };
  const dualResolved = plugin.layoutEngine.resolve(baseSnap, dualOpts);
  const dualScene = plugin.sceneCompiler.compile({
    snapA: { ...baseSnap, resolved: dualResolved },
    snapB: null,
    t: 1,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme,
    viewOpts: dualOpts,
    hoveredRecordId: null
  });
  const edgePills = dualScene.overlays.filter(o => String(o.id).startsWith('qt:edge-lbl:'));
  assert.equal(edgePills.length, 4, 'Expected 4 quadrant edge labels');
  for (const pill of edgePills) {
    assert.equal(pill.kind, 'pill', 'Edge label must use pill background to avoid blending with blue connector');
    assert.equal(pill.fill, theme.BADGE_BG, 'Edge label pill must use theme.BADGE_BG');
  }
  const nwLeafRec = dualScene.records.find(r => r.id === `qt:node:${state.root.children.nw.id}`);
  assert.ok(nwLeafRec, 'Expected NW leaf node record');
  const nwTexts = (nwLeafRec.cells || []).map(c => c.text).filter(Boolean);
  assert.deepEqual(nwTexts, ['(15,20)', '(30,35)'], 'Multi-point leaf must display stacked (x,y) coordinates');
  const neLeafRec = dualScene.records.find(r => r.id === `qt:node:${state.root.children.ne.id}`);
  assert.equal(neLeafRec.cells[0].text, '(80,20)', 'Single-point leaf must display its (x,y) coordinate');

  // 3. Bidirectional click cross-highlighting (leaf <-> point) + background clear
  let lastRun = null;
  const mockEngine = {
    isBusy: () => false,
    setStatus() {},
    runOperation(snaps, opts) {
      lastRun = { snaps, opts };
    }
  };
  const mockToolbar = {
    setPointValue() {},
    setRangeValue() {},
    getDomainState: () => state
  };

  // Click single-point NE leaf -> highlights both leaf and point (80, 20)
  const nePt = state.root.children.ne.points[0];
  plugin.onRecordClick({ kind: 'node', id: state.root.children.ne.id, x: 50, y: 0, w: 50, h: 50 }, mockEngine, mockToolbar);
  assert.ok(lastRun?.opts?.instant, 'Click cross-highlight should be instant');
  assert.deepEqual(lastRun.snaps[0].meta.selectedNodeIds, [state.root.children.ne.id]);
  assert.deepEqual(lastRun.snaps[0].meta.selectedPointIds, [nePt.id]);

  // Compile highlighted scene and verify RING_FOCUS on both node and point
  const hlScene = plugin.sceneCompiler.compile({
    snapA: { ...lastRun.snaps[0], resolved: dualResolved },
    snapB: null,
    t: 1,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme,
    viewOpts: dualOpts,
    hoveredRecordId: null
  });
  assert.equal(hlScene.records.find(r => r.id === `qt:node:${state.root.children.ne.id}`).ringColor, theme.RING_FOCUS);
  const hlPt = hlScene.records.find(r => r.id === `qt:pt:${nePt.id}`);
  assert.equal(hlPt.ringColor, theme.RING_FOCUS);
  assert.equal(hlPt.fill, theme.FOUND);
  assert.equal(hlPt.shape, 'circle');
  const scale = dualResolved.planeSize / qt.WORLD_SIZE;
  assert.equal(hlPt.x, dualResolved.planeX + nePt.x * scale);
  assert.equal(hlPt.y, dualResolved.planeY + nePt.y * scale);
  assert.equal(hlPt.hitBoxes[0].shape, 'circle');
  assert.equal(hlScene.overlays.find(o => o.id === 'qt:active-pt-ring'), undefined, 'Selecting a leaf must not draw stray orange active-pt-ring');

  // Click point (80, 20) -> highlights owning leaf #ne and point without stray orange ring
  plugin.onRecordClick({ kind: 'point', id: nePt.id, x: 80, y: 20, leafId: state.root.children.ne.id }, mockEngine, mockToolbar);
  assert.deepEqual(lastRun.snaps[0].meta.selectedNodeIds, [state.root.children.ne.id]);
  assert.deepEqual(lastRun.snaps[0].meta.selectedPointIds, [nePt.id]);
  assert.equal(lastRun.snaps[0].meta.activePoint, null, 'Selecting a point must not set activePoint');
  const hlPtScene = plugin.sceneCompiler.compile({
    snapA: { ...lastRun.snaps[0], resolved: dualResolved },
    snapB: null,
    t: 1,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme,
    viewOpts: dualOpts,
    hoveredRecordId: null
  });
  assert.equal(hlPtScene.overlays.find(o => o.id === 'qt:active-pt-ring'), undefined, 'Selecting a point must not draw stray orange active-pt-ring');

  // Background click clears highlight
  plugin.onBackgroundClick(mockEngine, mockToolbar);
  assert.deepEqual(lastRun.snaps[0].meta.selectedNodeIds, []);
  assert.deepEqual(lastRun.snaps[0].meta.selectedPointIds, []);
});

test('Quadtree smoothly interpolates new nodes (fade-in, scale, glide from parent) on subdivide and merge in both views', () => {
  const runtime = loadQuadtree();
  const plugin = runtime.getApp('quadtree');
  const qt = runtime.domains.quadtree;
  const theme = runtime.core.CORE_THEMES.light;

  const model = new qt.QuadtreeModel(1);
  const rec = makeRecorder(model.getState(), qt);
  model.insert(20, 22, rec);
  const preSplitIdx = rec.snaps.length;
  model.insert(80, 78, rec);

  // Locate the split transition: snapA has undivided root, snapB has 4 new children
  const splitIdx = rec.snaps.findIndex((s, i) => i > preSplitIdx && s.state.root.divided && !rec.snaps[i - 1].state.root.divided);
  assert.ok(splitIdx > 0, 'Expected subdivision transition snapshot');
  const snapA = rec.snaps[splitIdx - 1];
  const snapB = rec.snaps[splitIdx];
  const nwId = snapB.state.root.children.nw.id;
  const pt1Id = snapB.state.root.children.nw.points[0].id;

  // Dual view interpolation
  const dualOpts = { showLabels: true, showNulls: true, structView: false };
  const dualResA = plugin.layoutEngine.resolve(snapA, dualOpts);
  const dualResB = plugin.layoutEngine.resolve(snapB, dualOpts);
  const endDual = plugin.sceneCompiler.compile({
    snapA: { ...snapB, resolved: dualResB },
    snapB: null,
    t: 1,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme,
    viewOpts: dualOpts
  });
  const endChild = endDual.records.find(r => r.id === `qt:node:${nwId}`);
  const endRoot = endDual.records.find(r => r.id === 'qt:node:1');

  const midDual = plugin.sceneCompiler.compile({
    snapA: { ...snapA, resolved: dualResA },
    snapB: { ...snapB, resolved: dualResB },
    t: 0.4,
    rawMorphProgress: 0.4,
    playbackState: 'MORPH',
    theme,
    viewOpts: dualOpts
  });
  const midChild = midDual.records.find(r => r.id === `qt:node:${nwId}`);
  assert.ok(midChild, 'New child must exist during morph');
  assert.ok(midChild.alpha > 0 && midChild.alpha < 1, `Expected fade-in alpha (got ${midChild.alpha})`);
  assert.ok(midChild.scale > 0.3 && midChild.scale < 1, `Expected scale-up (got ${midChild.scale})`);
  assert.ok(midChild.y > endRoot.y && midChild.y < endChild.y, 'Child should glide smoothly downward from parent');
  const midEdge = midDual.connectors.find(c => c.id === `qt:edge:1:${nwId}`);
  assert.ok(midEdge && midEdge.alpha > 0 && midEdge.alpha < 1, 'New child edge must fade in smoothly');

  // Implementation (structView) interpolation: child struct fades/glides and redistributed point box glides smoothly
  const structOpts = { showLabels: true, showNulls: true, structView: true };
  const stResA = plugin.layoutEngine.resolve(snapA, structOpts);
  const stResB = plugin.layoutEngine.resolve(snapB, structOpts);
  const startStruct = plugin.sceneCompiler.compile({
    snapA: { ...snapA, resolved: stResA },
    snapB: null,
    t: 1,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme,
    viewOpts: structOpts
  });
  const endStruct = plugin.sceneCompiler.compile({
    snapA: { ...snapB, resolved: stResB },
    snapB: null,
    t: 1,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme,
    viewOpts: structOpts
  });
  const midStruct = plugin.sceneCompiler.compile({
    snapA: { ...snapA, resolved: stResA },
    snapB: { ...snapB, resolved: stResB },
    t: 0.4,
    rawMorphProgress: 0.4,
    playbackState: 'MORPH',
    theme,
    viewOpts: structOpts
  });
  const midStructChild = midStruct.records.find(r => r.id === `qt:struct:${nwId}`);
  const endStructChild = endStruct.records.find(r => r.id === `qt:struct:${nwId}`);
  assert.ok(midStructChild.alpha > 0 && midStructChild.alpha < 1, 'New struct node must fade in smoothly');
  assert.ok(midStructChild.scale > 0.3 && midStructChild.scale < 1, 'New struct node must scale smoothly');
  assert.ok(midStructChild.y < endStructChild.y, 'New struct node must glide downward from parent');

  const startPtBox = startStruct.records.find(r => r.id === `qt:struct:pt:${pt1Id}`);
  const midPtBox = midStruct.records.find(r => r.id === `qt:struct:pt:${pt1Id}`);
  const endPtBox = endStruct.records.find(r => r.id === `qt:struct:pt:${pt1Id}`);
  assert.ok(midPtBox.y > startPtBox.y && midPtBox.y < endPtBox.y, 'Redistributed point box must glide smoothly to new child leaf');
});


