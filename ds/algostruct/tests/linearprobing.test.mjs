import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

test('LinearProbing clear, capacity change, and load factor change emit non-empty snapshots of the empty table', () => {
  const AlgoStruct = loadAlgoStruct([
    'shared/js/ui/chrome.js',
    'shared/js/families/hashCommon.js',
    'apps/linearprobing/model.js',
    'apps/linearprobing/layout.js',
    'apps/linearprobing/adapter.js',
    'apps/linearprobing/descriptor.js',
    'apps/linearprobing/app.js'
  ]);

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

  const plugin = AlgoStruct.getApp('linearprobing');
  const { CORE_THEMES } = AlgoStruct.core;
  let currentState = plugin.buildInitial().state;
  const history = [];
  const ops = [];
  let resetCalls = 0;

  const engine = {
    isBusy: () => false,
    setStatus() {},
    pushHistory(prev) {
      history.push(prev);
    },
    restoreHistory: () => history.pop(),
    resetView() {
      resetCalls++;
    },
    runOperation(snapshots, opts) {
      if (opts.recordHistory && opts.prevStateForHistory !== undefined) {
        history.push(opts.prevStateForHistory);
      }
      ops.push({ snapshots, opts });
      if (opts.nextState !== undefined) currentState = opts.nextState;
    }
  };

  const toolbar = plugin.createToolbar({ engine, getState: () => currentState });
  for (const b of Object.values(buttons)) {
    assert.ok(b.title && b.title.trim(), `Missing tooltip for ${b.label}`);
  }

  // Change capacity to 17 and alpha to 0.75
  selects['lp-cap-select'].value = '17';
  selects['lp-cap-select'].onChange('17');
  selects['lp-lf-select'].value = '0.75';
  selects['lp-lf-select'].onChange('0.75');

  assert.equal(resetCalls, 0);
  assert.equal(currentState.capacity, 17);
  assert.equal(currentState.maxLoadFactor, 0.75);
  assert.equal(currentState.size, 0);

  // Insert a key and then clear
  inputs['lp-key-input'].value = '42';
  buttons.Insert.onClick();
  assert.equal(currentState.size, 1);

  buttons.Clear.onClick();
  const clearOp = ops[ops.length - 1];
  assert.equal(resetCalls, 0);
  assert.ok(clearOp.snapshots.length >= 1);
  assert.equal(clearOp.opts.instant, true);
  assert.equal(currentState.capacity, 17);
  assert.equal(currentState.maxLoadFactor, 0.75);
  assert.equal(currentState.size, 0);
  assert.deepEqual(currentState.table, new Array(17).fill(null));

  // Compile the cleared snapshot and confirm it draws the struct panel and all 17 empty cells
  const snap = {
    state: clearOp.snapshots[0].state,
    meta: clearOp.snapshots[0].meta,
    resolved: plugin.layoutEngine.resolve({ state: clearOp.snapshots[0].state })
  };
  const scene = plugin.sceneCompiler.compile({
    snapA: snap,
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    viewOpts: {},
    hoveredRecordId: null
  });

  const tablePtr = scene.pointers.find(p => p.id === 'lp:ptr:table');
  const keysField = scene.records.find(r => r.id === 'lp:struct:keys');
  const sizeField = scene.records.find(r => r.id === 'lp:struct:size');
  const lfField = scene.records.find(r => r.id === 'lp:struct:maxLoadFactor');
  const cellRecs = scene.records.filter(r => r.id.startsWith('main:cell:'));
  assert.ok(tablePtr, 'Struct handle pointer should render on cleared table');
  assert.ok(keysField, 'Struct keys pointer field should render on cleared table');
  assert.equal(sizeField?.cells[0]?.text, '0');
  assert.equal(lfField?.cells[0]?.text, '0.75');
  assert.equal(cellRecs.length, 17);

  // Undo restores the pre-clear state
  buttons.Undo.onClick();
  toolbar.update({ isBusy: false, canUndo: history.length > 0, domainState: currentState });
  assert.equal(currentState.size, 1);
  assert.equal(currentState.capacity, 17);
  assert.equal(currentState.maxLoadFactor, 0.75);
});

test('LinearProbing iterator tracks currentIndex and yielded, stops at yielded == size, and renders without overlaps', () => {
  const AlgoStruct = loadAlgoStruct([
    'shared/js/families/hashCommon.js',
    'apps/linearprobing/model.js',
    'apps/linearprobing/layout.js',
    'apps/linearprobing/adapter.js'
  ]);
  const lp = AlgoStruct.domains.linearprobing;
  const { CORE_THEMES, TraceRecorder } = AlgoStruct.core;

  // Populated table
  const ht = new lp.LinearProbingHashTable(11, 0.5);
  const silent = { emit() {} };
  for (const k of ['12', '23', '5']) ht.insert(k, silent);
  const rec = new TraceRecorder(ht.getSnapshotData(), lp.emptyLPMeta());
  const visited = ht.iterate(rec);

  const expected = ht.table.filter(v => v !== null);
  assert.deepEqual(visited, expected);
  assert.ok(rec.snapshots.some(s => s.meta.iterator?.flashCurrentIndex));
  assert.ok(rec.snapshots.some(s => s.meta.iterator?.flashYielded));
  assert.ok(rec.snapshots.some(s => s.meta.iterator?.cross));
  assert.equal(rec.snapshots[rec.snapshots.length - 1].meta.iterator, null);

  const seenIterX = new Set();
  let sawNextFlash = false;
  // Compile every frame and check iterator struct records + red circleFlash + vertical clearance above array
  for (let i = 0; i < rec.snapshots.length; i++) {
    const cur = rec.snapshots[i];
    const prev = i > 0 ? rec.snapshots[i - 1] : null;
    const snapA = { state: (prev || cur).state, meta: (prev || cur).meta };
    const snapB = prev ? { state: cur.state, meta: cur.meta } : null;
    const scene = lp.LinearProbingSceneCompiler.compile({
      snapA,
      snapB,
      rawMorphProgress: 1,
      playbackState: snapB ? 'MORPH' : 'IDLE',
      theme: CORE_THEMES.light,
      hoveredRecordId: null
    });
    if (cur.meta.iterator) {
      const curRec = scene.records.find(r => r.id === 'lp:iter:currentIndex');
      const yldRec = scene.records.find(r => r.id === 'lp:iter:yielded');
      const handlePtr = scene.pointers.find(p => p.id === 'lp:ptr:iter');
      assert.ok(curRec && yldRec && handlePtr, 'Expected iterator handle, currentIndex, and yielded');
      assert.equal(scene.overlays.find(o => o.id === 'lp:iter:visited'), undefined, 'Should not render Yielded values list label');
      seenIterX.add(curRec.x);
      assert.ok(yldRec.y + yldRec.h < -36, 'Iterator panel should stay clear above array index labels and probe arrow');
      if (cur.meta.iterator.activeKey !== undefined) {
        const nf = scene.overlays.find(o => o.id === 'lp:iter:flash:next');
        assert.equal(nf?.kind, 'circleFlash');
        sawNextFlash = true;
      }
      if (cur.meta.iterator.flashCurrentIndex) {
        const fl = scene.overlays.find(o => o.id === 'lp:iter:flash:cur');
        assert.equal(fl?.kind, 'circleFlash');
      }
      if (cur.meta.iterator.flashYielded) {
        const fl = scene.overlays.find(o => o.id === 'lp:iter:flash:yielded');
        assert.equal(fl?.kind, 'circleFlash');
      }
    }
  }
  assert.ok(seenIterX.size >= 3, 'Iterator should move horizontally with currentIndex');
  assert.equal(sawNextFlash, true, 'Expected circleFlash on yielded next() values');

  // Empty table
  const emptyHt = new lp.LinearProbingHashTable(7, 0.5);
  const emptyRec = new TraceRecorder(emptyHt.getSnapshotData(), lp.emptyLPMeta());
  const emptyVisited = emptyHt.iterate(emptyRec);
  assert.deepEqual(emptyVisited, []);
  assert.ok(emptyRec.snapshots.some(s => s.text.includes('hasNext() -> false')));
});

