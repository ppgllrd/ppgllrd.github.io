import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/ui/chrome.js',
  'shared/js/families/hashCommon.js',
  'apps/separatechaininggeneric/model.js',
  'apps/separatechaininggeneric/layout.js',
  'apps/separatechaininggeneric/adapter.js',
  'apps/separatechaininggeneric/descriptor.js',
  'apps/separatechaininggeneric/app.js'
]);

const { CORE_THEMES } = AlgoStruct.core;
const domain = AlgoStruct.domains.separatechaininggeneric;

function runTrace() {
  domain.Node.nextId = 0;
  const model = new domain.SeparateChainingHashTable(5, 0.75);
  const scenes = [];
  const record = (data, meta) => scenes.push({ state: data, meta });
  for (const [method, key] of [
    ['insert', 'a'], ['insert', 'f'], ['insert', 'k'], ['search', 'f'],
    ['search', 'x'], ['insert', '3'], ['insert', 'cat'], ['insert', 'a'],
    ['delete', 'f'], ['delete', 'missing']
  ]) {
    model[method](key, record);
  }
  return { model, scenes };
}

test('SeparateChainingGeneric emits [next | elem*] nodes with external element objects, straight spines, and zero column overlap', () => {
  domain.Node.nextId = 0;
  const model = new domain.SeparateChainingHashTable(5, 3.0);
  for (const k of ['0', '5', '10', '1', '6', '2', '7', '12', '3', '4', '9']) {
    model.insert(k, () => {}, false);
  }
  const snap = { state: model.getSnapshotData(), meta: {} };
  const resolved = { ...snap, resolved: domain.layout.resolve(snap) };
  const compiled = domain.sceneCompiler.compile({
    snapA: resolved,
    snapB: null,
    rawMorphProgress: 1,
    theme: CORE_THEMES.light,
    hoveredRecordId: '0'
  });

  const nodeRecs = compiled.records.filter(r => /^\d+$/.test(r.id));
  assert.equal(nodeRecs.length, 11);

  const absBoxes = [];
  for (const rec of nodeRecs) {
    assert.equal(rec.cells.length, 3, 'Each Node<K> record must contain [nextPtr, elemPtr, externalValue]');
    const [nextCell, elemPtrCell, valCell] = rec.cells;
    assert.ok(nextCell.dotColor && nextCell.dotR > 0, 'Left cell must be next pointer cell');
    assert.ok(elemPtrCell.dotColor && elemPtrCell.dotR > 0, 'Right cell must be elem pointer cell');
    assert.ok(valCell.text !== undefined, 'Third cell must be external element value cell');

    // External element box sits strictly below-right of the node (clear of vertical next spine)
    assert.ok(valCell.offsetY >= rec.h + 12, 'External element object must sit below the Node<K> box');
    assert.ok(valCell.offsetX > nextCell.offsetX + nextCell.w / 2, 'External element object must clear the next spine');

    const elemArrow = compiled.connectors.find(c => c.id === `${rec.id}:elemArrow`);
    assert.ok(elemArrow, `Missing elemArrow for node ${rec.id}`);
    assert.equal(elemArrow.x1, elemArrow.x2, 'elem* pointer arrow must drop straight vertically to element object');

    absBoxes.push({
      id: `${rec.id}:node`,
      x1: rec.x,
      y1: rec.y,
      x2: rec.x + rec.w,
      y2: rec.y + rec.h
    });
    absBoxes.push({
      id: `${rec.id}:elem`,
      x1: rec.x + valCell.offsetX,
      y1: rec.y + valCell.offsetY,
      x2: rec.x + valCell.offsetX + valCell.w,
      y2: rec.y + valCell.offsetY + valCell.h
    });
  }

  for (const link of compiled.connectors.filter(c => c.id.includes(':link:'))) {
    assert.equal(link.x1, link.x2, `next spine link ${link.id} must be strictly vertical`);
  }

  // Pairwise non-overlap check across all nodes & external element objects in dense adjacent columns
  for (let i = 0; i < absBoxes.length; i++) {
    for (let j = i + 1; j < absBoxes.length; j++) {
      const a = absBoxes[i];
      const b = absBoxes[j];
      const overlaps = a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
      assert.equal(overlaps, false, `Box ${a.id} overlaps ${b.id}`);
    }
  }

  // Hovered node shows focus ring on both node body and external element overlay
  const hoveredRec = nodeRecs.find(r => r.id === '0');
  assert.equal(hoveredRec.ringColor, CORE_THEMES.light.RING_FOCUS);
  assert.ok(compiled.overlays.some(o => o.id === 'hover:elem:0' && o.kind === 'strokeRect'));
});

test('SeparateChainingGeneric compiles rehash flying frames and non-overlapping iterator gutter arrows', () => {
  const { scenes } = runTrace();
  const resolved = scenes.map(s => ({ ...s, resolved: domain.layout.resolve(s) }));
  const flyingIdx = resolved.findIndex(s => s.meta.rehashMode && s.meta.phase === 'FLYING');
  assert.ok(flyingIdx > 0);

  for (const theme of [CORE_THEMES.light, CORE_THEMES.dark, CORE_THEMES.highContrast]) {
    const compiledFly = domain.sceneCompiler.compile({
      snapA: resolved[flyingIdx - 1],
      snapB: resolved[flyingIdx],
      rawMorphProgress: 0.75,
      theme,
      hoveredRecordId: null
    });
    assert.ok(compiledFly.overlays.some(o => o.text === 'Old Table'));
    assert.ok(compiledFly.overlays.some(o => o.text === 'New Table'));
    const flyRec = compiledFly.records.find(r => r.id.startsWith('rehash:flying:'));
    assert.ok(flyRec && flyRec.cells.length === 3);
    assert.ok(compiledFly.connectors.some(c => c.id === `${flyRec.id}:elemArrow`));
  }

  domain.Node.nextId = 0;
  const model = new domain.SeparateChainingHashTable(5, 3.0);
  for (const k of ['0', '5', '10', '1', '6', '2', '7', '12', '3', '4', '9']) {
    model.insert(k, () => {}, false);
  }
  const iterSnaps = [];
  const visited = model.iterate((d, m) => iterSnaps.push({ state: d, meta: m }));
  assert.equal(visited.length, 11);
  const iterResolved = iterSnaps.map(s => ({ ...s, resolved: domain.layout.resolve(s) }));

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

  for (let i = 0; i < iterResolved.length; i++) {
    const cur = iterResolved[i];
    const prev = i > 0 ? iterResolved[i - 1] : null;
    for (const rawMorphProgress of prev ? [0.2, 0.5, 0.8, 1] : [1]) {
      const compiled = domain.sceneCompiler.compile({
        snapA: prev || cur,
        snapB: prev ? cur : null,
        rawMorphProgress,
        theme: CORE_THEMES.light,
        hoveredRecordId: null
      });
      const nodeRecs = compiled.records.filter(r => /^\d+$/.test(r.id));

      // Verify inactive chains dim to translucent alpha while active chain remains opaque
      if (rawMorphProgress === 1 && cur.meta.iterator?.current) {
        const activeCol = cur.meta.iterator.current.col;
        const activeNodeIds = new Set((cur.state.table[activeCol] || []).map(n => String(n.id)));
        for (const nr of nodeRecs) {
          if (activeNodeIds.has(nr.id)) {
            assert.equal(nr.alpha, 1, `Active chain node ${nr.id} must stay opaque`);
          } else {
            assert.ok(nr.alpha < 0.25, `Inactive chain node ${nr.id} must become translucent during iteration (got ${nr.alpha})`);
          }
        }
        // Bucket head arrows for inactive chains dim too, while array cells themselves remain opaque
        for (let b = 0; b < cur.state.capacity; b++) {
          const bucketRec = compiled.records.find(r => r.id === `main:bucket:${b}`);
          assert.equal(bucketRec.alpha, 1, `Bucket array slot ${b} must remain solid`);
          const headArrow = compiled.connectors.find(c => c.id === `main:bucket:${b}:head`);
          if (headArrow) {
            if (b === activeCol) assert.equal(headArrow.alpha, 1);
            else assert.ok(headArrow.alpha < 0.25);
          }
        }
      }

      // After iteration ends (current === null), all chains return to alpha === 1
      if (rawMorphProgress === 1 && !cur.meta.iterator?.current) {
        for (const nr of nodeRecs) {
          assert.equal(nr.alpha, 1, `Node ${nr.id} must restore full opacity after iteration`);
        }
      }

      const arrow = compiled.connectors.find(c => c.id === 'sc:ptr:iter:arrow');
      if (!arrow) continue;

      // Active chain nodes and elements must never be overlapped by the iterator gutter arrow
      const activeCol = cur.meta.iterator?.current?.col ?? prev?.meta?.iterator?.current?.col;
      const activeIds = activeCol !== undefined
        ? new Set((cur.state.table[activeCol] || []).map(n => String(n.id)))
        : new Set();
      for (let k = 0; k < arrow.points.length - 1; k++) {
        const p1 = arrow.points[k];
        const p2 = arrow.points[k + 1];
        for (const nr of nodeRecs) {
          if (!activeIds.has(nr.id)) continue;
          assert.equal(segIntersectsRect(p1.x, p1.y, p2.x, p2.y, nr.x, nr.y, nr.w, nr.h), false);
          const valCell = nr.cells[2];
          assert.equal(
            segIntersectsRect(p1.x, p1.y, p2.x, p2.y, nr.x + valCell.offsetX, nr.y + valCell.offsetY, valCell.w, valCell.h),
            false
          );
        }
      }
    }
  }
});

test('SeparateChainingGeneric UI preserves controls, rehash, and undo', () => {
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
    const select = { value: options.value, onChange: options.onChange };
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
  ui.flashInputError = input => { input.error = true; };

  const app = AlgoStruct.getApp('separatechaininggeneric');
  let state = app.buildInitial().state;
  const history = [];
  const engine = {
    isBusy: () => false,
    setStatus: () => {},
    restoreHistory: () => history.pop(),
    runOperation: (steps, opts) => {
      if (opts.recordHistory) history.push(opts.prevStateForHistory);
      state = opts.nextState;
    }
  };
  const toolbar = app.createToolbar({ engine, getState: () => state });
  assert.equal(state.size, 10);
  toolbar.update({ isBusy: false, canUndo: false, domainState: state });
  assert.equal(selects['chaining-generic-preset'].value, 'sample');

  inputs['chaining-generic-key'].value = 'a, f, k, p, u, z, 42, cat';
  buttons.Insert.onClick();
  assert.equal(state.size, 17);
  assert.equal(state.capacity, 11);

  buttons.Undo.onClick();
  assert.equal(state.size, 10);
  assert.equal(selects['chaining-generic-capacity'].value, '5');
});
