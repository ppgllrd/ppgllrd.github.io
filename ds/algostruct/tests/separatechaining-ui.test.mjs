import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/ui/chrome.js', 'shared/js/families/hashCommon.js', 'apps/separatechaining/model.js', 'apps/separatechaining/layout.js',
  'apps/separatechaining/adapter.js', 'apps/separatechaining/descriptor.js', 'apps/separatechaining/app.js'
]);

test('Separate Chaining controls preserve history, validation and capacity selection', () => {
  const ui = AlgoStruct.ui, buttons = {}, inputs = {}, selects = {};
  ui.createLabeledInput = options => {
    const input = { value: '' };
    inputs[options.id] = input;
    return { input, wrapper: {} };
  };
  ui.createSelect = options => {
    const select = { value: options.value, onChange: options.onChange };
    selects[options.id] = select;
    return { select, wrapper: {} };
  };
  ui.createBtn = options => { buttons[options.label] = { ...options }; return buttons[options.label]; };
  ui.createInstantToggle = () => ({ wrapper: {} });
  ui.createDivider = () => ({});
  ui.el = () => ({});
  ui.flashInputError = input => { input.error = true; };
  const app = AlgoStruct.getApp('separatechaining');
  let state = app.buildInitial().state, status = '', snapshots = [];
  const history = [];
  const engine = {
    isBusy: () => false,
    setStatus: text => { status = text; },
    restoreHistory: () => history.pop(),
    runOperation: (steps, opts) => {
      if (opts.recordHistory) history.push(opts.prevStateForHistory);
      state = opts.nextState;
      snapshots = steps;
    }
  };
  const toolbar = app.createToolbar({ engine, getState: () => state });
  for (const b of Object.values(buttons)) assert.ok(b.title, b.label);
  assert.equal(state.size, 5);
  assert.equal(history.length, 0);
  toolbar.update({ isBusy: false, canUndo: false, domainState: state });
  assert.equal(selects['chaining-preset'].value, 'sample');
  buttons.Clear.onClick();
  assert.equal(state.size, 0);
  assert.equal(selects['chaining-preset'].value, 'sample');
  buttons.Insert.onClick();
  assert.equal(status, 'Please enter a key first.');
  const input = inputs['chaining-key'];
  input.value = 'a, f, k, p, u, z, 42, cat, x, y, w, q';
  buttons.Insert.onClick();
  assert.equal(state.size, 12);
  assert.equal(state.capacity, 11);
  assert.ok(snapshots.every(step => step.meta.shouldFit));
  assert.ok(snapshots.some(step => step.meta.phase === 'FLYING' && step.speed === 0.55));
  toolbar.update({ isBusy: false, canUndo: true, domainState: state });
  assert.equal(selects['chaining-capacity'].value, '5');
  input.value = 'f';
  buttons.Delete.onClick();
  assert.equal(state.size, 11);
  buttons.Undo.onClick();
  assert.equal(state.size, 12);
  assert.equal(selects['chaining-capacity'].value, '11');
  input.value = 'not-found';
  buttons.Search.onClick();
  assert.match(status, /too long/);
  assert.equal(state.size, 12);
  selects['chaining-load'].value = '0.75';
  selects['chaining-load'].onChange();
  assert.equal(state.maxLoadFactor, 0.75);
  assert.equal(state.capacity, 23);
  buttons.Undo.onClick();
  assert.equal(state.capacity, 11);
  assert.equal(state.maxLoadFactor, 0.75);
});
