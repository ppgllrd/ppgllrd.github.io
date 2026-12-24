import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadSegmentTreeRuntime() {
  return loadAlgoStruct([
    'shared/js/ui/chrome.js',
    'apps/segmenttree/model.js',
    'apps/segmenttree/layout.js',
    'apps/segmenttree/adapter.js',
    'apps/segmenttree/descriptor.js',
    'apps/segmenttree/app.js'
  ]);
}

function makeRecorder(st, initState) {
  const snaps = [{ state: st.cloneState(initState), meta: st.emptySTMeta() }];
  return {
    snaps,
    emit(state, opts = {}) {
      snaps.push({ state, meta: opts.meta || st.emptySTMeta(), text: opts.text || '' });
    }
  };
}

test('SegmentTree supports Sum, Min, and Max range queries accurately on power-of-2 and non-power-of-2 arrays', () => {
  const AlgoStruct = loadSegmentTreeRuntime();
  const st = AlgoStruct.domains.segmenttree;

  const samples = [
    { arr: [5, 2, 7, 3, 8, 1, 6, 4], op: 'sum', fn: slice => slice.reduce((a, b) => a + b, 0) },
    { arr: [3, 9, 2, 6, 5, 8], op: 'sum', fn: slice => slice.reduce((a, b) => a + b, 0) },
    { arr: [4, -3, 7, -1, 5, -6, 2], op: 'min', fn: slice => Math.min(...slice) },
    { arr: [12, 4, 19, 8, 15, 2, 11, 6], op: 'max', fn: slice => Math.max(...slice) }
  ];

  for (const { arr, op, fn } of samples) {
    const model = new st.SegmentTreeModel(arr, op);
    const rec = makeRecorder(st, model.getState());
    for (let l = 0; l < arr.length; l++) {
      for (let r = l; r < arr.length; r++) {
        const res = model.query(l, r, rec);
        assert.equal(res.answer, fn(arr.slice(l, r + 1)), `${op}[${l}..${r}] mismatch`);
      }
    }
  }
});

test('SegmentTree point updates preserve exact invariants across all ancestor ranges and base array A[]', () => {
  const AlgoStruct = loadSegmentTreeRuntime();
  const st = AlgoStruct.domains.segmenttree;

  const model = new st.SegmentTreeModel([3, 9, 2, 6, 5, 8], 'sum');
  const rec = makeRecorder(st, model.getState());

  model.update(2, 10, rec);
  assert.deepEqual(model.arr, [3, 9, 10, 6, 5, 8]);
  assert.equal(model.tree[1], 41);

  const q = model.query(1, 4, rec);
  assert.equal(q.answer, 9 + 10 + 6 + 5);

  model.update(5, -4, rec);
  assert.equal(model.tree[1], 29);
  assert.ok(rec.snaps.some(s => s.text?.includes('Recompute')));
});

test('SegmentTree animated build populates leaves before internal nodes and matches silent build', () => {
  const AlgoStruct = loadSegmentTreeRuntime();
  const st = AlgoStruct.domains.segmenttree;

  const arr = [4, -3, 7, -1, 5];
  const expected = new st.SegmentTreeModel(arr, 'min').getState();
  const model = new st.SegmentTreeModel([], 'min');
  const rec = makeRecorder(st, model.getState());

  model.buildAnimated(arr, 'min', rec);
  assert.deepEqual(model.getState(), expected);
  assert.ok(rec.snaps.length > arr.length, 'Animated build must emit step-by-step snapshots');
  assert.equal(rec.snaps[rec.snaps.length - 1].meta.isCleanup, true);
});

test('SegmentTree scene compiler renders borderless nodes, [l, r] labels, optional tree[], A[], and result pills across themes', () => {
  const AlgoStruct = loadSegmentTreeRuntime();
  const st = AlgoStruct.domains.segmenttree;
  const { CORE_THEMES } = AlgoStruct.core;

  const model = new st.SegmentTreeModel([5, 2, 7, 3, 8, 1], 'sum');
  const rec = makeRecorder(st, model.getState());
  model.query(1, 4, rec);
  model.update(2, 9, rec);

  let sawResultPill = false;
  let sawTreeArray = false;

  for (const mode of ['light', 'dark', 'highContrast']) {
    const theme = CORE_THEMES[mode];
    for (const showTreeArray of [false, true]) {
      const viewOpts = { showIndices: true, showTreeArray };
      for (const snap of rec.snaps) {
        const resolved = st.SegmentTreeLayout.resolve(snap, viewOpts);
        const scene = st.SegmentTreeSceneCompiler.compile({
          snapA: { ...snap, resolved },
          snapB: null,
          rawMorphProgress: 1,
          playbackState: 'IDLE',
          theme,
          viewOpts,
          hoveredRecordId: null
        });

        const nodeRecs = scene.records.filter(r => r.id.startsWith('st:node:'));
        assert.equal(nodeRecs.length, snap.state.nodes.length);
        for (const nr of nodeRecs) {
          assert.equal(nr.cells[0].lineWidth, 0, 'Segment Tree node cells must be borderless');
        }

        const arrRecs = scene.records.filter(r => r.id.startsWith('st:arr:'));
        assert.equal(arrRecs.length, snap.state.arr.length);
        for (const ar of arrRecs) {
          assert.equal(ar.cells[0].lineWidth, 0, 'Segment Tree A[] cells must be borderless');
        }

        if (showTreeArray) {
          const tRecs = scene.records.filter(r => r.id.startsWith('st:tarr:'));
          assert.equal(tRecs.length, snap.state.tree.length - 1);
          sawTreeArray = true;
        }
        if (scene.overlays.some(ov => ov.id === 'st:result-pill')) {
          const pill = scene.overlays.find(ov => ov.id === 'st:result-pill');
          assert.equal(pill.stroke, pill.fill, 'Result pill should be borderless');
          sawResultPill = true;
        }

        const rootNode = nodeRecs.find(r => r.id === 'st:node:1');
        const rootRange = scene.overlays.find(ov => ov.id === 'st:range:1');
        assert.equal(rootRange?.kind, 'pill', 'Range label must use pill background');
        assert.equal(rootRange?.fill, theme.BADGE_BG, 'Range pill must use theme.BADGE_BG');
        const rootEdges = scene.connectors.filter(c => c.id.startsWith('st:edge:1:'));
        for (const edge of rootEdges) {
          assert.ok(
            edge.y1 >= rootRange.y + rootRange.h / 2 - 1,
            'Child edges must start at or below the [l, r] pill bottom so arcs never mix with the label'
          );
          assert.ok(edge.y1 > rootNode.y + rootNode.h, 'Child edges must originate below the node box and pill');
        }
      }
    }
  }

  assert.ok(sawResultPill, 'Expected result pill overlay during query/update');
  assert.ok(sawTreeArray, 'Expected optional 1-based tree[] backing array records');
});

test('SegmentTree toolbar Update, Query, Op change, Build, Clear, and Undo work seamlessly', () => {
  const AlgoStruct = loadSegmentTreeRuntime();
  const ui = AlgoStruct.ui;
  const buttons = {};
  const inputs = {};
  const selects = {};

  ui.createLabeledInput = options => {
    const input = { value: '' };
    inputs[options.id] = input;
    return { input, wrapper: {} };
  };
  ui.createSelect = options => {
    const select = {
      value: options.value,
      options: options.options.map(o => ({ value: o.value })),
      onChange: options.onChange
    };
    selects[options.id] = select;
    return { select, wrapper: {} };
  };
  ui.createBtn = options => {
    buttons[options.label] = { ...options };
    return buttons[options.label];
  };
  ui.createInstantToggle = () => ({ wrapper: {} });
  ui.createDivider = () => ({});
  ui.el = () => ({});
  ui.flashInputError = input => {
    input.error = true;
  };

  const plugin = AlgoStruct.getApp('segmenttree');
  let currentState = plugin.buildInitial().state;
  const history = [];
  const logs = [];

  const engine = {
    isBusy: () => false,
    setStatus() {},
    pushHistory(prev) {
      history.push(prev);
    },
    restoreHistory: () => history.pop(),
    resetView() {},
    runOperation(snapshots, opts) {
      if (opts.recordHistory && opts.prevStateForHistory !== undefined) {
        history.push(opts.prevStateForHistory);
      }
      if (opts.logText) logs.push(opts.logText);
      if (opts.nextState !== undefined) currentState = opts.nextState;
    }
  };

  const toolbar = plugin.createToolbar({ engine, getState: () => currentState });

  // Update index 1 to 10
  inputs['st-idx-input'].value = '1';
  inputs['st-val-input'].value = '10';
  buttons.Update.onClick();
  assert.equal(currentState.arr[1], 10);
  assert.equal(currentState.tree[1], 44);

  // Query range 0..2
  inputs['st-range-input'].value = '0, 2';
  buttons.Query.onClick();
  assert.ok(logs.some(l => l === 'Sum[0..2] -> 22'), `Expected Sum[0..2] -> 22, got ${JSON.stringify(logs)}`);

  // Switch Op to max
  selects['st-op-select'].value = 'max';
  selects['st-op-select'].onChange('max');
  assert.equal(currentState.op, 'max');
  assert.equal(currentState.tree[1], 10);

  // Build, Clear, Undo
  buttons.Build.onClick();
  buttons.Clear.onClick();
  assert.equal(currentState.arr.length, 0);

  buttons.Undo.onClick();
  toolbar.update({ isBusy: false, canUndo: history.length > 0, domainState: currentState });
  assert.equal(currentState.arr.length, 8);
  assert.equal(currentState.op, 'max');
});
