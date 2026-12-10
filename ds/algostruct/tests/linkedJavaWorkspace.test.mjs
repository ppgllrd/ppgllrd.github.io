import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/families/linkedJavaCommon.js',
  'shared/js/families/linkedJavaPort.js',
  'shared/js/ui/chrome.js',
  'shared/js/ui/linkedJavaWorkspace.js',
  'apps/linkedqueue/model.js',
  'apps/linkedqueue/layout.js',
  'apps/linkedqueue/adapter.js',
  'apps/linkedqueue/descriptor.js',
  'apps/linkedqueue/app.js',
  'apps/linkedlist/model.js',
  'apps/linkedlist/layout.js',
  'apps/linkedlist/adapter.js',
  'apps/linkedlist/descriptor.js',
  'apps/linkedlist/app.js'
]);

function toolbarFor(id) {
  const inputs = {};
  const buttons = {};
  const ui = AlgoStruct.ui;
  ui.createLabeledInput = options => {
    const input = { value: '' };
    inputs[options.id] = input;
    return { input, wrapper: {} };
  };
  ui.createBtn = options => {
    const button = { ...options, disabled: false };
    buttons[options.label] = button;
    return button;
  };
  ui.createInstantToggle = () => ({ wrapper: {} });
  ui.createDivider = () => ({});
  ui.el = () => ({});
  ui.flashInputError = input => { input.error = true; };

  const app = AlgoStruct.getApp(id);
  let state = app.buildInitial().state;
  let history = [];
  let status = '';
  let lastOperation;
  const engine = {
    isBusy: () => false,
    setStatus: text => { status = text; },
    restoreHistory: () => history.pop(),
    runOperation: (snapshots, options) => {
      if (options.recordHistory) history.push(options.prevStateForHistory);
      state = options.nextState;
      lastOperation = snapshots;
    }
  };
  const toolbar = app.createToolbar({ engine, getState: () => state });
  return {
    inputs, buttons, toolbar, app, engine,
    get state() { return state; },
    get status() { return status; },
    get snapshots() { return lastOperation; },
    canUndo: () => history.length > 0
  };
}

test('LinkedQueue buttons have tooltips and respect empty, enqueue and undo', () => {
  const t = toolbarFor('linkedqueue');
  for (const button of Object.values(t.buttons)) assert.ok(button.title, button.label);
  t.buttons.Empty.onClick();
  t.toolbar.update({ isBusy: false, canUndo: t.canUndo(), domainState: t.state });
  assert.equal(t.buttons.Dequeue.disabled, true);
  assert.equal(t.buttons.First.disabled, true);
  t.inputs['queue-value'].value = '42';
  t.buttons.Enqueue.onClick();
  assert.deepEqual(t.state.items.map(item => item.value), [42]);
  assert.ok(t.snapshots.some(s => s.meta.pnode));
  t.buttons.Dequeue.onClick();
  assert.equal(t.state.items.length, 0);
  t.buttons.Undo.onClick();
  assert.deepEqual(t.state.items.map(item => item.value), [42]);
});

test('LinkedList buttons have tooltips and reject invalid indices without modifying state', () => {
  const t = toolbarFor('linkedlist');
  for (const button of Object.values(t.buttons)) assert.ok(button.title, button.label);
  t.buttons.Empty.onClick();
  t.inputs['list-index'].value = '1';
  t.inputs['list-value'].value = '5';
  t.buttons.Insert.onClick();
  assert.equal(t.state.items.length, 0);
  assert.equal(t.status, 'Please enter an index in [0, 0].');
  t.inputs['list-index'].value = '0';
  t.buttons.Insert.onClick();
  assert.deepEqual(t.state.items.map(item => item.value), [5]);
  t.toolbar.setNode({ e: 5, index: 0 });
  assert.equal(t.inputs['list-value'].value, '5');
  assert.equal(t.inputs['list-index'].value, 0);
  t.buttons.Delete.onClick();
  assert.equal(t.state.items.length, 0);
  t.buttons.Undo.onClick();
  assert.deepEqual(t.state.items.map(item => item.value), [5]);
});
