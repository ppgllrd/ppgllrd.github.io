import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

test('LinearProbing clear, capacity change, and load factor change emit non-empty snapshots of the empty table', () => {
  const AlgoStruct = loadAlgoStruct([
    'shared/js/ui/chrome.js',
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
