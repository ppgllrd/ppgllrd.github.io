import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/core/cListPort.js', 'shared/js/ui/chrome.js', 'shared/js/ui/cListWorkspace.js',
  'apps/clinkedlist/model.js', 'apps/clinkedlist/view.js', 'apps/clinkedlist/adapter.js',
  'apps/clinkedlist/descriptor.js', 'apps/clinkedlist/app.js',
  'apps/carraylist/model.js', 'apps/carraylist/view.js', 'apps/carraylist/adapter.js',
  'apps/carraylist/descriptor.js', 'apps/carraylist/app.js'
]);

function toolbarFor(id) {
  const inputs = {}, buttons = {};
  const ui = AlgoStruct.ui;
  ui.createLabeledInput = options => {
    const input = { value: '' };
    inputs[options.id] = input;
    return { input, wrapper: {} };
  };
  ui.createBtn = options => { buttons[options.label] = { ...options }; return buttons[options.label]; };
  ui.createInstantToggle = () => ({ wrapper: {} });
  ui.createDivider = () => ({});
  ui.el = () => ({});
  ui.flashInputError = input => { input.error = true; };
  const app = AlgoStruct.getApp(id);
  let state = app.buildInitial().state;
  let status = '';
  const history = [];
  const engine = {
    isBusy: () => false,
    setStatus: text => { status = text; },
    restoreHistory: () => history.pop(),
    runOperation: (snapshots, options) => {
      if (options.recordHistory) history.push(options.prevStateForHistory);
      state = options.nextState;
    }
  };
  const toolbar = app.createToolbar({ engine, getState: () => state });
  return { inputs, buttons, toolbar, get state() { return state; }, get status() { return status; } };
}

test('C LinkedList toolbar validates indices and restores deleted nodes', () => {
  const t = toolbarFor('clinkedlist');
  for (const b of Object.values(t.buttons)) assert.ok(b.title, b.label);
  t.buttons.New.onClick();
  t.inputs['clinkedlist-index'].value = '1';
  t.inputs['clinkedlist-value'].value = '5';
  t.buttons.Insert.onClick();
  assert.equal(t.status, 'Index out of bounds (expected 0..0).');
  assert.equal(t.state.length, 0);
  t.inputs['clinkedlist-index'].value = '0';
  t.buttons.Insert.onClick();
  assert.deepEqual(t.state.map(n => n.val), [5]);
  t.toolbar.setInputs('5', '0');
  t.buttons.Delete.onClick();
  assert.equal(t.state.length, 0);
  t.buttons.Undo.onClick();
  assert.deepEqual(t.state.map(n => n.val), [5]);
});

test('C ArrayList toolbar grows capacity, preserves storage on clear and supports undo', () => {
  const t = toolbarFor('carraylist');
  for (const b of Object.values(t.buttons)) assert.ok(b.title, b.label);
  t.inputs['carraylist-capacity'].value = '0';
  t.buttons.New.onClick();
  assert.equal(t.status, 'Initial capacity must be between 1 and 30.');
  t.inputs['carraylist-capacity'].value = '1';
  t.buttons.New.onClick();
  for (const n of [5, 8]) {
    t.inputs['carraylist-value'].value = String(n);
    t.buttons.Append.onClick();
  }
  assert.equal(t.state.capacity, 2);
  t.buttons.Clear.onClick();
  assert.deepEqual(t.state.values, []);
  assert.deepEqual(t.state.storage, [5, 8]);
  t.buttons.Undo.onClick();
  assert.deepEqual(t.state.values, [5, 8]);
});
