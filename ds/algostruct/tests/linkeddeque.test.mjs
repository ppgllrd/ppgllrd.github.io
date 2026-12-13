import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

const AlgoStruct = loadAlgoStruct([
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/sceneInterpolation.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'shared/js/families/linkedJavaCommon.js',
  'shared/js/families/linkedJavaPort.js',
  'shared/js/core/SceneEngine.js',
  'shared/js/ui/icons.js',
  'shared/js/ui/chrome.js',
  'apps/linkeddeque/model.js',
  'apps/linkeddeque/layout.js',
  'apps/linkeddeque/adapter.js',
  'apps/linkeddeque/descriptor.js',
  'apps/linkeddeque/app.js'
]);

const { core, domains } = AlgoStruct;
const { CORE_THEMES } = core;
const { linkeddeque } = domains;
const {
  DequeItem,
  LinkedDequeState,
  EMPTY_STATE,
  DequeUtils,
  SnapshotRecorder,
  LinkedDequeModel
} = linkeddeque;

function makeMockCanvas() {
  const noop = () => {};
  const ctx = {
    font: '14px sans-serif',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    roundRect: noop,
    rect: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    strokeText: noop,
    setLineDash: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    clearRect: noop,
    measureText: text => ({ width: String(text || '').length * 8 })
  };
  return {
    width: 1200,
    height: 700,
    style: {},
    clientWidth: 1200,
    clientHeight: 700,
    getContext: () => ctx,
    addEventListener: noop,
    removeEventListener: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 700 })
  };
}

function makeModel(values = []) {
  DequeItem.nextId = 1;
  const m = new LinkedDequeModel();
  m.state = new LinkedDequeState(values.map(v => new DequeItem(v)));
  return m;
}

test.afterEach(() => {
  core.setInterpolateNullPointerArrows(true);
});

test('LinkedDequeModel: prepend, append, first, last, deleteFirst, deleteLast, and clear', () => {
  const m = makeModel([]);

  // 1. Prepend on empty -> first === last
  let rec = new SnapshotRecorder(m.state);
  m.prepend(10, rec);
  assert.deepEqual(DequeUtils.toArray(m.state), [10]);
  assert.equal(DequeUtils.getSize(m.state), 1);
  assert.equal(DequeUtils.getFirst(m.state), 10);
  assert.equal(DequeUtils.getLast(m.state), 10);

  // Compile single-node scene -> 'first/last' role label
  const singleSnap = rec.snapshots.at(-1);
  const singleResolved = linkeddeque.layout.resolve({ meta: singleSnap });
  const singleScene = linkeddeque.sceneCompiler.compile({
    snapA: { resolved: singleResolved },
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  const onlyRec = singleScene.records.find(r => r.id.startsWith('node:'));
  assert.equal(onlyRec.headerLabel.text, 'first/last');

  // 2. Append on non-empty -> [10, 20]
  rec = new SnapshotRecorder(m.state);
  m.append(20, rec);
  assert.deepEqual(DequeUtils.toArray(m.state), [10, 20]);
  assert.equal(DequeUtils.getSize(m.state), 2);
  assert.equal(DequeUtils.getFirst(m.state), 10);
  assert.equal(DequeUtils.getLast(m.state), 20);

  // 3. Prepend on non-empty -> [5, 10, 20]
  rec = new SnapshotRecorder(m.state);
  m.prepend(5, rec);
  assert.deepEqual(DequeUtils.toArray(m.state), [5, 10, 20]);
  assert.equal(DequeUtils.getSize(m.state), 3);

  // 4. Append on empty starting fresh
  const m2 = makeModel([]);
  rec = new SnapshotRecorder(m2.state);
  m2.append(99, rec);
  assert.deepEqual(DequeUtils.toArray(m2.state), [99]);

  // 5. first() and last() inspect with read highlight and flash
  const firstId = m.state.items[0].id;
  const lastId = m.state.items[2].id;

  rec = new SnapshotRecorder(m.state);
  assert.equal(m.first(rec), 5);
  assert.ok(rec.snapshots.some(s => (s.greenStruct || []).includes('first')));
  assert.ok(rec.snapshots.some(s => (s.greenElement || []).includes(firstId) && (s.flashElement || []).includes(firstId)));

  rec = new SnapshotRecorder(m.state);
  assert.equal(m.last(rec), 20);
  assert.ok(rec.snapshots.some(s => (s.greenStruct || []).includes('last')));
  assert.ok(rec.snapshots.some(s => (s.greenElement || []).includes(lastId) && (s.flashElement || []).includes(lastId)));

  // 6. deleteFirst() on multi-node -> [10, 20]
  rec = new SnapshotRecorder(m.state);
  assert.equal(m.deleteFirst(rec), 5);
  assert.deepEqual(DequeUtils.toArray(m.state), [10, 20]);
  assert.ok(rec.snapshots.some(s => (s.crossNodes || []).includes(firstId)), 'deleteFirst must mark removed node with GC cross');
  assert.ok(
    rec.snapshots.some(s => s.nodes.some(n => n.id === m.state.items[0].id && n.prev === null)),
    'deleteFirst must explicitly set new first.previous = null'
  );

  // 7. deleteLast() on multi-node -> [10]
  const removedLastId = m.state.items[1].id;
  rec = new SnapshotRecorder(m.state);
  assert.equal(m.deleteLast(rec), 20);
  assert.deepEqual(DequeUtils.toArray(m.state), [10]);
  assert.ok(rec.snapshots.some(s => (s.crossNodes || []).includes(removedLastId)), 'deleteLast must mark removed node with GC cross');
  assert.ok(
    rec.snapshots.some(s => s.nodes.some(n => n.id === m.state.items[0].id && n.next === null)),
    'deleteLast must explicitly set new last.next = null'
  );

  // 8. deleteFirst() on single-node -> empty
  rec = new SnapshotRecorder(m.state);
  assert.equal(m.deleteFirst(rec), 10);
  assert.equal(DequeUtils.getSize(m.state), 0);
  assert.ok(rec.snapshots.some(s => s.firstId === null && s.lastId === null && s.size === 0));

  // 9. deleteLast() on single-node -> empty
  const mSingle = makeModel([42]);
  rec = new SnapshotRecorder(mSingle.state);
  assert.equal(mSingle.deleteLast(rec), 42);
  assert.equal(DequeUtils.getSize(mSingle.state), 0);
  assert.ok(rec.snapshots.some(s => s.firstId === null && s.lastId === null && s.size === 0));

  // 10. clear() on empty and populated
  rec = new SnapshotRecorder(EMPTY_STATE);
  mSingle.clear(rec);
  assert.equal(DequeUtils.getSize(mSingle.state), 0);
});

test('LinkedDeque clear() preserves dangling previous arrows in DANGLING orange dashed style until node GC', () => {
  const m = makeModel([10, 20, 30]);
  const [n1, n2, n3] = m.state.items;
  const rec = new SnapshotRecorder(m.state);
  m.clear(rec);

  assert.equal(DequeUtils.getSize(m.state), 0);

  const danglingSnap1 = rec.snapshots.find(
    s => s.ghosts && s.ghosts[n1.id] && (s.nodes || []).some(n => n.id === n2.id && n.prev === n1.id)
  );
  assert.ok(danglingSnap1, 'clear() must retain n2.prev pointing to freed n1 while n1 is in ghosts');

  const resolved = linkeddeque.layout.resolve({ meta: danglingSnap1 });
  const compiled = linkeddeque.sceneCompiler.compile({
    snapA: { resolved },
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light
  });

  const n2PrevArrow = compiled.connectors.find(c => c.id === `node:${n2.id}:prev`);
  assert.ok(n2PrevArrow, 'Compiled scene must include n2 dangling prev connector');
  assert.equal(n2PrevArrow.dashed, true);
  assert.equal(n2PrevArrow.color, CORE_THEMES.light.DANGLING);

  const danglingSnap2 = rec.snapshots.find(
    s => s.ghosts && s.ghosts[n2.id] && (s.nodes || []).some(n => n.id === n3.id && n.prev === n2.id)
  );
  assert.ok(danglingSnap2, 'clear() must retain n3.prev pointing to freed n2 until n3 is collected');
});

test('LinkedDequeSceneCompiler compiles deque struct, doublyObject nodes without indices, dots, drawOrder, and null-pointer retraction', () => {
  const m = makeModel([10, 20, 30]);
  const [n1, n2, n3] = m.state.items;
  const rec = new SnapshotRecorder(m.state);
  rec.emit('idle', m.buildNodes(), { size: 3, firstId: n1.id, lastId: n3.id });

  const resolved = linkeddeque.layout.resolve({ meta: rec.snapshots[0] });

  for (const themeName of ['light', 'dark']) {
    const theme = CORE_THEMES[themeName];
    const scene = linkeddeque.sceneCompiler.compile({
      snapA: { resolved },
      snapB: null,
      t: 0,
      theme,
      hoveredRecordId: `node:${n1.id}`
    });

    const header = scene.records.find(r => r.id === 'struct:header');
    assert.ok(header);
    assert.equal(header.leftLabel.text, 'deque');
    assert.ok(scene.records.some(r => r.id === 'struct:first'));
    assert.ok(scene.records.some(r => r.id === 'struct:last'));
    assert.ok(scene.records.some(r => r.id === 'struct:size'));

    const nodeRecords = scene.records.filter(r => r.id.startsWith('node:'));
    assert.equal(nodeRecords.length, 3);
    for (const nr of nodeRecords) {
      assert.equal(nr.cells.length, 4);
      assert.equal(nr.w, 182);
      assert.equal(nr.h, 58);
      assert.equal(nr.cells[0].topLabel, undefined, 'LinkedDeque nodes must not render index badges');
    }

    assert.equal(scene.records.find(r => r.id === `node:${n1.id}`).headerLabel.text, 'first');
    assert.equal(scene.records.find(r => r.id === `node:${n2.id}`).headerLabel, undefined);
    assert.equal(scene.records.find(r => r.id === `node:${n3.id}`).headerLabel.text, 'last');

    // Centered null dots (y + 29 = 279) vs track dots (prev = 288, next = 270)
    assert.equal(scene.dots.find(d => d.id === `dot:node:${n1.id}:prev`).y, 279);
    assert.equal(scene.dots.find(d => d.id === `dot:node:${n1.id}:next`).y, 270);
    assert.equal(scene.dots.find(d => d.id === `dot:node:${n2.id}:prev`).y, 288);
    assert.equal(scene.dots.find(d => d.id === `dot:node:${n2.id}:next`).y, 270);
    assert.equal(scene.dots.find(d => d.id === `dot:node:${n3.id}:prev`).y, 288);
    assert.equal(scene.dots.find(d => d.id === `dot:node:${n3.id}:next`).y, 279);

    const all = [...scene.records, ...scene.pointers, ...scene.connectors, ...scene.dots];
    assert.equal(scene.drawOrder.length, all.length);
    assert.equal(new Set(scene.drawOrder.map(e => e.value)).size, all.length);
  }

  // Null-pointer retraction on deleteFirst (n2.prev -> null)
  {
    const mdf = makeModel([10, 20]);
    const secondId = mdf.state.items[1].id;
    const rdf = new SnapshotRecorder(mdf.state);
    mdf.deleteFirst(rdf);
    const snaps = rdf.snapshots.map(meta => ({ meta, resolved: linkeddeque.layout.resolve({ meta }) }));
    const idx = snaps.findIndex((s, i) => {
      if (i + 1 >= snaps.length) return false;
      const a = s.resolved.nodes.find(n => n.id === secondId);
      const b = snaps[i + 1].resolved.nodes.find(n => n.id === secondId);
      return a && b && a.prev != null && b.prev === null;
    });
    assert.ok(idx >= 0, 'Expected deleteFirst n2.prev -> null transition');

    core.setInterpolateNullPointerArrows(true);
    const retractMid = linkeddeque.sceneCompiler.compile({
      snapA: snaps[idx],
      snapB: snaps[idx + 1],
      t: 0.5,
      theme: CORE_THEMES.light
    });
    assert.ok(retractMid.connectors.some(c => c.id === `node:${secondId}:prev`));

    core.setInterpolateNullPointerArrows(false);
    const dropMid = linkeddeque.sceneCompiler.compile({
      snapA: snaps[idx],
      snapB: snaps[idx + 1],
      t: 0.5,
      theme: CORE_THEMES.light
    });
    assert.equal(dropMid.connectors.find(c => c.id === `node:${secondId}:prev`), undefined);
  }

  // Null-pointer retraction on deleteLast (n1.next -> null)
  {
    const mdl = makeModel([10, 20]);
    const firstId = mdl.state.items[0].id;
    const rdl = new SnapshotRecorder(mdl.state);
    mdl.deleteLast(rdl);
    const snaps = rdl.snapshots.map(meta => ({ meta, resolved: linkeddeque.layout.resolve({ meta }) }));
    const idx = snaps.findIndex((s, i) => {
      if (i + 1 >= snaps.length) return false;
      const a = s.resolved.nodes.find(n => n.id === firstId);
      const b = snaps[i + 1].resolved.nodes.find(n => n.id === firstId);
      return a && b && a.next != null && b.next === null;
    });
    assert.ok(idx >= 0, 'Expected deleteLast n1.next -> null transition');

    core.setInterpolateNullPointerArrows(true);
    const retractMid = linkeddeque.sceneCompiler.compile({
      snapA: snaps[idx],
      snapB: snaps[idx + 1],
      t: 0.5,
      theme: CORE_THEMES.light
    });
    assert.ok(retractMid.connectors.some(c => c.id === `node:${firstId}:next`));

    core.setInterpolateNullPointerArrows(false);
    const dropMid = linkeddeque.sceneCompiler.compile({
      snapA: snaps[idx],
      snapB: snaps[idx + 1],
      t: 0.5,
      theme: CORE_THEMES.light
    });
    assert.equal(dropMid.connectors.find(c => c.id === `node:${firstId}:next`), undefined);
  }
});

test('LinkedDeque toolbar disables empty-deque operations with hints, supports undo & SVG export, and HTML loads cleanly', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'linkeddeque.html'), 'utf8');
  assert.ok(html.includes('shared/js/families/linkedJavaCommon.js'));
  assert.ok(html.includes('shared/js/families/linkedJavaPort.js'));
  assert.ok(html.includes('data-app="linkeddeque"'));

  const inputs = {};
  const buttons = {};
  const ui = AlgoStruct.ui;
  const origCreateInput = ui.createLabeledInput;
  const origCreateBtn = ui.createBtn;
  const origCreateInstant = ui.createInstantToggle;
  const origCreateDivider = ui.createDivider;
  const origEl = ui.el;
  const origFlash = ui.flashInputError;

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

  try {
    const plugin = AlgoStruct.getApp('linkeddeque');
    assert.ok(plugin);
    assert.equal(plugin.descriptor.id, 'linkeddeque');

    let state = plugin.buildInitial().state;
    const history = [];
    let status = '';
    const engine = {
      isBusy: () => false,
      setStatus: text => { status = text; },
      restoreHistory: () => history.pop(),
      runOperation: (_snaps, opts) => {
        if (opts.recordHistory) history.push(opts.prevStateForHistory);
        state = opts.nextState;
      }
    };

    const toolbar = plugin.createToolbar({ engine, getState: () => state });
    toolbar.update({ isBusy: false, canUndo: false, domainState: state });

    for (const label of ['First', 'Last', 'Del First', 'Del Last', 'Clear']) {
      assert.equal(buttons[label].disabled, false, `${label} must be enabled on populated deque`);
    }

    // Empty the deque -> verify First, Last, Del First, Del Last, Clear become disabled with Disabled: hints
    buttons.Empty.onClick();
    toolbar.update({ isBusy: false, canUndo: history.length > 0, domainState: state });
    assert.equal(DequeUtils.getSize(state), 0);
    for (const label of ['First', 'Last', 'Del First', 'Del Last', 'Clear']) {
      assert.equal(buttons[label].disabled, true, `${label} must be disabled on empty deque`);
      assert.ok(buttons[label].title.startsWith('Disabled:'), `${label} must expose Disabled: hint`);
    }

    // Prepend 7, Append 14 -> buttons re-enabled
    inputs['deque-value'].value = '7';
    buttons.Prepend.onClick();
    inputs['deque-value'].value = '14';
    buttons.Append.onClick();
    toolbar.update({ isBusy: false, canUndo: history.length > 0, domainState: state });
    assert.deepEqual(DequeUtils.toArray(state), [7, 14]);
    for (const label of ['First', 'Last', 'Del First', 'Del Last', 'Clear']) {
      assert.equal(buttons[label].disabled, false);
    }

    const stats = plugin.getStats(state);
    assert.ok(stats.metaText.includes('Size: 2') && stats.metaText.includes('First: 7') && stats.metaText.includes('Last: 14'));

    plugin.onRecordClick({ e: 14 }, engine, toolbar);
    assert.equal(inputs['deque-value'].value, '14');
    assert.ok(status.includes('14'));

    // SceneEngine SVG export without NaN
    const noop = () => {};
    globalThis.addEventListener = globalThis.addEventListener || noop;
    globalThis.removeEventListener = globalThis.removeEventListener || noop;
    globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
    globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
    globalThis.devicePixelRatio = 1;

    const canvasEngine = new core.SceneEngine(makeMockCanvas(), {
      theme: CORE_THEMES.light,
      layoutEngine: plugin.layoutEngine,
      sceneCompiler: plugin.sceneCompiler,
      viewOpts: {}
    });
    const mSvg = makeModel([7, 14]);
    const recSvg = new SnapshotRecorder(mSvg.state);
    mSvg.prepend(3, recSvg);
    mSvg.deleteLast(recSvg);
    const resolvedSnaps = canvasEngine.resolveAllSnapshots(core.linkedJavaPort.snapshots(recSvg), {});
    canvasEngine.snapshots = resolvedSnaps;
    for (let i = 0; i < resolvedSnaps.length; i++) {
      canvasEngine.currentSnapshotIndex = i;
      const svg = canvasEngine.exportSvg();
      assert.ok(svg.includes('<svg ') && !svg.includes('NaN'), `SVG at frame ${i} must be valid`);
    }
    canvasEngine.destroy();
  } finally {
    ui.createLabeledInput = origCreateInput;
    ui.createBtn = origCreateBtn;
    ui.createInstantToggle = origCreateInstant;
    ui.createDivider = origCreateDivider;
    ui.el = origEl;
    ui.flashInputError = origFlash;
  }
});
