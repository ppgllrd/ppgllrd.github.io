import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function extractPageScripts(htmlRelPath) {
  const html = fs.readFileSync(path.join(ROOT_DIR, htmlRelPath), 'utf8');
  const scripts = [];
  const re = /<script\b[^>]*\bsrc="([^"]+)"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    scripts.push(m[1]);
  }
  return scripts;
}

function loadAppFromHtml(appId) {
  const scripts = extractPageScripts(`${appId}.html`).filter(
    src =>
      src !== 'shared/js/bootstrap.js' &&
      src !== 'shared/js/core/SceneEngine.js'
  );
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

test('all 70 apps load semanticScene.js, normalize via registerApp, expose handlesInterpolation: true, and eliminate per-app performUndo', () => {
  const base = loadAlgoStruct([]);
  const catalog = base.CATALOG;
  assert.equal(catalog.length, 70, 'Expected 70 apps in AlgoStruct.CATALOG');

  for (const entry of catalog) {
    const html = fs.readFileSync(path.join(ROOT_DIR, `${entry.id}.html`), 'utf8');
    assert.ok(
      html.includes('shared/js/core/semanticScene.js'),
      `${entry.id}.html must load shared/js/core/semanticScene.js`
    );

    const runtime = loadAppFromHtml(entry.id);
    const plugin = runtime.getApp(entry.id);
    assert.ok(plugin, `${entry.id} must register plugin via AlgoStruct.registerApp`);
    assert.equal(plugin.id, entry.id);
    assert.equal(plugin.themes, runtime.core.CORE_THEMES);
    assert.ok(typeof plugin.initialViewOpts === 'object' && plugin.initialViewOpts !== null);
    assert.ok(Array.isArray(plugin.viewOptionDefs));
    assert.equal(typeof plugin.onUndo, 'function', `${entry.id} must expose normalized onUndo handler`);
    assert.ok(plugin.sceneCompiler, `${entry.id} must expose sceneCompiler`);
    assert.equal(
      plugin.sceneCompiler.handlesInterpolation,
      true,
      `${entry.id} sceneCompiler.handlesInterpolation must be true`
    );
  }

  for (const entry of catalog) {
    const appPath = path.join(ROOT_DIR, 'apps', entry.id, 'app.js');
    if (fs.existsSync(appPath)) {
      const src = fs.readFileSync(appPath, 'utf8');
      assert.equal(
        /\bperformUndo\b/.test(src),
        false,
        `apps/${entry.id}/app.js must not define local performUndo`
      );
    }
  }
  for (const ws of ['shared/js/ui/cListWorkspace.js', 'shared/js/ui/linkedJavaWorkspace.js']) {
    const src = fs.readFileSync(path.join(ROOT_DIR, ws), 'utf8');
    assert.equal(/\bperformUndo\b/.test(src), false, `${ws} must not define local performUndo`);
  }
});

test('apps/taskscheduler uses VISUAL_STANDARD font tokens instead of hardcoded font families', () => {
  for (const file of ['model.js', 'layout.js', 'adapter.js']) {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'apps/taskscheduler', file), 'utf8');
    assert.equal(
      /Segoe UI|Consolas/.test(src),
      false,
      `apps/taskscheduler/${file} must use VISUAL_STANDARD.fonts instead of hardcoded font families`
    );
  }
});

test('executeAppUndo and ui.createUndoButton handle both instant and animated undo uniformly', () => {
  const runtime = loadAlgoStruct(['shared/js/ui/chrome.js']);
  const { ui } = runtime;

  let capturedBtnSpec = null;
  ui.createBtn = spec => {
    capturedBtnSpec = spec;
    return spec;
  };

  let syncedWith = null;
  const toolbarApi = {
    syncControls(state) {
      syncedWith = state;
    }
  };

  // Case 1: Instant undo with engine.undo() delegation
  let instantOp = null;
  let engineUndoCount = 0;
  const instantPlugin = runtime.normalizeAppPlugin('testInstant', {
    undo: {
      instant: true,
      logText: 'Undo instant',
      buildSnapshots: restored => [{ state: restored, meta: { tag: 'restored' }, text: 'Restored' }]
    }
  });
  const instantEngine = {
    isBusy: () => false,
    undo: () => {
      engineUndoCount += 1;
      runtime.executeAppUndo(instantPlugin, instantEngine, { v: 2 }, toolbarApi);
    },
    restoreHistory: () => ({ v: 1 }),
    runOperation: (snaps, opts) => {
      instantOp = { snaps, opts };
    }
  };

  const btn1 = ui.createUndoButton({
    plugin: instantPlugin,
    engine: instantEngine,
    getState: () => ({ v: 2 }),
    toolbarApi
  });
  assert.equal(btn1.label, 'Undo');
  assert.equal(btn1.title, 'Undo last modification (Ctrl+Z)');
  capturedBtnSpec.onClick();
  assert.equal(engineUndoCount, 1);
  assert.equal(instantOp.opts.instant, true);
  assert.equal(instantOp.opts.recordHistory, false);
  assert.equal(instantOp.opts.logText, 'Undo instant');
  assert.deepEqual(instantOp.opts.nextState, { v: 1 });
  assert.deepEqual(syncedWith, { v: 1 });

  // Case 2: Animated undo with mapNextState + onRestored + fallback mock engine without .undo()
  let animatedOp = null;
  let restoredCallbackArg = null;
  const animatedPlugin = runtime.normalizeAppPlugin('testAnimated', {
    undo: {
      instant: false,
      buildSnapshots: (restored, cur) => [{ state: cur }, { state: restored }],
      mapNextState: restored => ({ ...restored, cloned: true }),
      onRestored: restored => {
        restoredCallbackArg = restored;
      }
    }
  });
  const animatedEngine = {
    isBusy: () => false,
    restoreHistory: () => ({ v: 10 }),
    runOperation: (snaps, opts) => {
      animatedOp = { snaps, opts };
    }
  };

  syncedWith = null;
  const btn2 = ui.createUndoButton({
    plugin: animatedPlugin,
    engine: animatedEngine,
    getState: () => ({ v: 20 }),
    toolbarApi
  });
  btn2.onClick();
  assert.equal(animatedOp.opts.instant, false);
  assert.equal(animatedOp.opts.recordHistory, false);
  assert.deepEqual(animatedOp.opts.nextState, { v: 10, cloned: true });
  assert.deepEqual(restoredCallbackArg, { v: 10 });
  assert.deepEqual(syncedWith, { v: 10 });
});

test('playlist, taskscheduler, avl, separatechaining, and linearprobing compile mid-interpolation frames cleanly in light & dark themes', () => {
  function compileMidFrames(appId, produceSnapshots, viewOpts = {}) {
    const runtime = loadAppFromHtml(appId);
    const plugin = runtime.getApp(appId);
    const snaps = produceSnapshots(runtime, plugin);
    const resolvedSnaps = [];
    let prevResolved = null;
    for (const s of snaps) {
      const resolved = plugin.layoutEngine.resolve(s, viewOpts, prevResolved);
      prevResolved = resolved;
      resolvedSnaps.push({ ...s, resolved });
    }
    assert.ok(resolvedSnaps.length >= 2, `${appId} should produce >= 2 snapshots`);

    const scenes = [];
    for (const themeName of ['light', 'dark']) {
      const theme = runtime.core.CORE_THEMES[themeName];
      for (let i = 0; i + 1 < resolvedSnaps.length; i++) {
        const scene = plugin.sceneCompiler.compile({
          snapA: resolvedSnaps[i],
          snapB: resolvedSnaps[i + 1],
          t: 0.5,
          rawMorphProgress: 0.5,
          playbackState: 'MORPH',
          theme,
          viewOpts,
          hoveredRecordId: null
        });
        assert.ok(scene && Array.isArray(scene.records), `${appId} (${themeName}) step ${i} must produce records`);
        assert.ok(Array.isArray(scene.connectors), `${appId} (${themeName}) step ${i} must produce connectors`);
        assert.ok(Array.isArray(scene.overlays), `${appId} (${themeName}) step ${i} must produce overlays`);
        const bounds = scene.bounds || plugin.layoutEngine.getBounds(resolvedSnaps[i + 1].resolved, viewOpts, resolvedSnaps[i + 1]);
        assert.ok(bounds && Number.isFinite(bounds.minX), `${appId} (${themeName}) must provide finite bounds`);
        if (themeName === 'light') scenes.push(scene);
      }
    }
    return scenes;
  }

  // PlayList: insertFront + sortList (exercises swapMove floatingText progress) + deleteSong + movePlaying + deleteAll
  const plMidScenes = compileMidFrames('playlist', runtime => {
    const pl = runtime.domains.playlist;
    const model = new pl.PlayListModel(pl.EMPTY_PLAYLIST);
    const trace = pl.createPlayListTrace(model.state);
    model.insertFront('Zephyr', trace);
    model.insertFront('Alpha', trace);
    model.insertFront('Moon', trace);
    model.movePlaying(1, trace);
    model.sortList(trace);
    model.deleteSong('Moon', trace);
    model.deleteAll(trace);
    return trace.snapshots;
  });
  const swapFloat = plMidScenes
    .flatMap(s => s.overlays)
    .find(ov => ov.kind === 'floatingText' && String(ov.id).startsWith('swap:'));
  assert.ok(swapFloat, 'playlist sortList mid-morph frame must emit swap floatingText overlay');
  assert.equal(swapFloat.progress, 0.5, 'playlist floatingText overlay must track t progress');

  // TaskScheduler: enqueue + dequeue + clear
  compileMidFrames('taskscheduler', runtime => {
    const ts = runtime.domains.taskscheduler;
    ts.TaskNode.nextUid = 1;
    const model = new ts.SchedulerModel();
    model.state = new ts.SchedulerState([
      new ts.TaskNode(1, 'cmd', 2),
      new ts.TaskNode(2, 'excel', 1)
    ]);
    const rec = new ts.SnapshotRecorder(model.state);
    model.enqueue(3, 'python', 3, rec);
    model.dequeue(rec);
    model.clear(rec);
    return rec.snapshots;
  });

  // AVL: insert (triggers rotation) in both circle and struct views
  for (const structView of [false, true]) {
    compileMidFrames(
      'avl',
      runtime => {
        const avl = runtime.domains.avl;
        const tree = new avl.AVLTree();
        const snaps = [{ state: tree.root, meta: avl.emptyAVLMeta() }];
        const rec = {
          emit(text, state, meta) {
            snaps.push({ state, meta: { ...avl.emptyAVLMeta(), ...meta }, text });
          }
        };
        tree.insert(30, rec);
        tree.insert(20, rec);
        tree.insert(10, rec);
        return snaps;
      },
      { structView, showBalanceFactor: true, showNulls: true }
    );
  }

  // SeparateChaining & SeparateChainingGeneric: insert causing rehash + delete
  for (const [appId, domainKey] of [['separatechaining', 'separatechaining'], ['separatechaininggeneric', 'separatechaininggeneric']]) {
    compileMidFrames(appId, runtime => {
      const sc = runtime.domains[domainKey];
      const table = new sc.SeparateChainingHashTable(5, 0.75);
      const snaps = [{ state: table.getSnapshotData(), meta: {} }];
      const record = (st, meta = {}) => snaps.push({ state: st, meta });
      for (const k of ['a', 'f', 'k', 'p', 'u']) {
        table.insert(k, record, false);
      }
      table.delete('f', record, false);
      return snaps;
    });
  }

  // SeparateChainingDictionary: insert causing collision + update + rehash + delete
  compileMidFrames('separatechainingdictionary', runtime => {
    const scd = runtime.domains.separatechainingdictionary;
    const dict = new scd.SeparateChainingHashDictionary(5, 0.75);
    const snaps = [{ state: dict.getSnapshotData(), meta: {} }];
    const record = (st, meta = {}) => snaps.push({ state: st, meta });
    for (const [k, v] of [['a', 'one'], ['f', 'two'], ['k', 'tri'], ['p', 'for'], ['u', 'fiv']]) {
      dict.insert(k, v, record, false);
    }
    dict.insert('f', 'alt', record, false);
    dict.delete('f', record, false);
    return snaps;
  });

  // SeparateChainingSet: insert + duplicate update + rehash + delete + iterate
  compileMidFrames('separatechainingset', runtime => {
    const scs = runtime.domains.separatechainingset;
    const set = new scs.SeparateChainingHashSet(5, 0.75);
    const snaps = [{ state: set.getSnapshotData(), meta: {} }];
    const rec = (state, meta = {}) => snaps.push({ state, meta, text: meta.text });
    for (const k of ['a', 'f', 'k', 'p', 'u']) {
      set.insert(k, rec, false);
    }
    set.insert('a', rec, false);
    set.delete('f', rec, false);
    set.iterate(rec);
    return snaps;
  });

  // SeparateChainingBag: insert multiplicities + rehash + decrement/delete + iterate
  compileMidFrames('separatechainingbag', runtime => {
    const scb = runtime.domains.separatechainingbag;
    const ht = new scb.SeparateChainingHashBag(5, 0.75);
    const snaps = [{ state: ht.getSnapshotData(), meta: {} }];
    const rec = (state, meta = {}) => snaps.push({ state, meta, text: meta.text });
    for (const k of ['a', 'a', 'f', 'k', 'p', 'u']) {
      ht.insert(k, rec);
    }
    ht.delete('a', rec);
    ht.delete('f', rec);
    ht.iterate(rec);
    return snaps;
  });

  // LinearProbing: insert causing probe/rehash + delete
  compileMidFrames('linearprobing', runtime => {
    const lp = runtime.domains.linearprobing;
    const ht = new lp.LinearProbingHashTable(5, 0.75);
    const snaps = [{ state: ht.getSnapshotData(), meta: {} }];
    const rec = {
      emit(st, extra = {}) {
        snaps.push({ state: st, meta: extra.meta || {}, text: extra.text });
      }
    };
    for (const k of ['a', 'f', 'k', 'p', 'u']) {
      ht.insert(k, rec);
    }
    ht.delete('f', rec);
    return snaps;
  });

  // LinearProbingSet: insert causing probe/rehash + delete
  compileMidFrames('linearprobingset', runtime => {
    const lps = runtime.domains.linearprobingset;
    const ht = new lps.LinearProbingHashSet(5, 0.75);
    const snaps = [{ state: ht.getSnapshotData(), meta: lps.emptyLPSMeta() }];
    const rec = {
      emit(st, extra = {}) {
        snaps.push({ state: st, meta: extra.meta || lps.emptyLPSMeta(), text: extra.text });
      }
    };
    for (const k of ['a', 'f', 'k', 'p', 'u']) {
      ht.insert(k, rec);
    }
    ht.delete('f', rec);
    return snaps;
  });

  // LinearProbingBag: insert with multiplicities + rehash + decrement/delete
  compileMidFrames('linearprobingbag', runtime => {
    const lpb = runtime.domains.linearprobingbag;
    const ht = new lpb.LinearProbingHashBag(5, 0.75);
    const snaps = [{ state: ht.getSnapshotData(), meta: lpb.emptyLPBMeta() }];
    const rec = {
      emit(st, extra = {}) {
        snaps.push({ state: st, meta: extra.meta || lpb.emptyLPBMeta(), text: extra.text });
      }
    };
    for (const k of ['a', 'a', 'f', 'k', 'p', 'u']) {
      ht.insert(k, rec);
    }
    ht.delete('a', rec);
    ht.delete('f', rec);
    return snaps;
  });

  // RobinHood: insert swaps + duplicate update + early-exit search + backward-shift delete + rehash
  compileMidFrames('robinhood', runtime => {
    const rh = runtime.domains.robinhood;
    const ht = new rh.RobinHoodHashTable(5, 0.75);
    const snaps = [{ state: ht.getSnapshotData(), meta: rh.emptyRHMeta() }];
    const rec = {
      emit(st, extra = {}) {
        snaps.push({ state: st, meta: extra.meta || rh.emptyRHMeta(), text: extra.text });
      }
    };
    for (const k of ['0', '1', '5', '10', '15']) {
      ht.insert(k, rec);
    }
    ht.insert('5', rec);
    ht.search('99', rec);
    ht.delete('5', rec);
    return snaps;
  });

  // SegmentTree: animated build + range query + point update (both with and without tree[])
  for (const showTreeArray of [false, true]) {
    compileMidFrames(
      'segmenttree',
      runtime => {
        const st = runtime.domains.segmenttree;
        const model = new st.SegmentTreeModel([], 'sum');
        const snaps = [{ state: model.getState(), meta: st.emptySTMeta() }];
        const rec = {
          emit(state, extra = {}) {
            snaps.push({ state, meta: extra.meta || st.emptySTMeta(), text: extra.text });
          }
        };
        model.buildAnimated([5, 2, 7, 3, 8, 1], 'sum', rec);
        model.query(1, 4, rec);
        model.update(2, 10, rec);
        return snaps;
      },
      { showIndices: true, showTreeArray }
    );
  }

  // Quadtree: insert + subdivide + search + rangeQuery + delete + merge (both dual and Implementation struct view)
  for (const structView of [false, true]) {
    compileMidFrames(
      'quadtree',
      runtime => {
        const qt = runtime.domains.quadtree;
        const model = new qt.QuadtreeModel(1);
        const snaps = [{ state: model.getState(), meta: qt.emptyQTMeta() }];
        const rec = {
          emit(state, extra = {}) {
            snaps.push({ state, meta: extra.meta || qt.emptyQTMeta(), text: extra.text });
          }
        };
        model.insert(20, 20, rec);
        model.insert(30, 30, rec);
        model.insert(80, 75, rec);
        model.search(30, 30, rec);
        model.rangeQuery(10, 10, 45, 45, rec);
        model.delete(30, 30, rec);
        return snaps;
      },
      { showLabels: true, showNulls: true, structView }
    );
  }
});

test('all 20 apps load trace.js, freeze CORE_THEMES, and produce deterministic seeded initial states with canonical step schema', () => {
  const base = loadAlgoStruct([]);
  assert.ok(Object.isFrozen(base.core.CORE_THEMES));
  assert.ok(Object.isFrozen(base.core.CORE_THEMES.light));
  assert.ok(Object.isFrozen(base.core.CORE_THEMES.dark));
  assert.equal(base.core.getTheme(false), base.core.CORE_THEMES.light);
  assert.equal(base.core.getTheme(true), base.core.CORE_THEMES.dark);

  for (const entry of base.CATALOG) {
    const html = fs.readFileSync(path.join(ROOT_DIR, `${entry.id}.html`), 'utf8');
    assert.ok(
      html.includes('shared/js/core/trace.js'),
      `${entry.id}.html must load shared/js/core/trace.js`
    );

    const runtime = loadAppFromHtml(entry.id);
    const plugin = runtime.getApp(entry.id);
    const first = plugin.buildInitial();
    const second = plugin.buildInitial();
    assert.deepEqual(
      plugin.getStats(first.state),
      plugin.getStats(second.state),
      `${entry.id} buildInitial() must be deterministic with default seed`
    );

    for (const snap of first.snapshots) {
      assert.equal(typeof snap.pause, 'number', `${entry.id} snap.pause must be numeric seconds`);
      assert.ok(snap.pause >= 0 && Number.isFinite(snap.pause), `${entry.id} snap.pause must be finite >= 0`);
      assert.ok(snap.kind === 'step' || snap.kind === 'transition', `${entry.id} snap.kind must be canonical`);
      assert.ok(
        snap.status === 'update' || snap.status === 'keep' || snap.status === 'clear',
        `${entry.id} snap.status must be canonical`
      );
      assert.ok(typeof snap.speed === 'number' && snap.speed > 0, `${entry.id} snap.speed must be > 0`);
      assert.equal('visualOnly' in snap, false, `${entry.id} snap must not contain legacy visualOnly`);
      assert.equal('keepStatus' in snap, false, `${entry.id} snap must not contain legacy keepStatus`);
      assert.equal('speedScale' in snap, false, `${entry.id} snap must not contain legacy speedScale`);
    }
  }
});

test('shared UI validators and createToolbarFromSchema handle valid and invalid inputs uniformly', () => {
  const runtime = loadAlgoStruct(['shared/js/ui/chrome.js']);
  const { ui } = runtime;
  let lastStatus = '';
  const engine = { setStatus: msg => { lastStatus = msg; }, isBusy: () => false };
  ui.flashInputError = () => {};

  const mkInput = value => ({ value });
  assert.equal(ui.parseIntInput(mkInput('42'), engine, { min: 0, max: 100 }), 42);
  assert.equal(ui.parseIntInput(mkInput('-5'), engine, { min: 0, max: 100 }), null);
  assert.equal(ui.parseIntInput(mkInput('abc'), engine), null);

  assert.equal(ui.parseIndexInput(mkInput('2'), engine, 3), 2);
  assert.equal(ui.parseIndexInput(mkInput('3'), engine, 3), null);
  assert.equal(ui.parseIndexInput(mkInput('3'), engine, 3, { allowEnd: true }), 3);
  assert.equal(ui.parseIndexInput(mkInput('0'), engine, 0), null);

  assert.deepEqual(ui.parseIntListInput(mkInput('10, 20; 30'), engine), [10, 20, 30]);
  assert.equal(ui.parseIntListInput(mkInput('10, 20'), engine, { singleOnly: true }), null);
  assert.equal(ui.parseShortStringInput(mkInput('  hi  '), engine, { maxLength: 5 }), 'hi');
  assert.equal(ui.parseShortStringInput(mkInput('toolong'), engine, { maxLength: 5 }), null);
  assert.deepEqual(ui.parseKeyListInput(mkInput('A, 42, cat'), engine, { maxLength: 6 }), ['A', '42', 'cat']);
  assert.equal(ui.parseKeyListInput(mkInput('abcdefg'), engine, { maxLength: 6 }), null);
  assert.ok(lastStatus.length > 0);
});

test('tree apps emit declarative record.relatedIds and avl/heap snapshots carry declarative layoutKey', () => {
  for (const appId of ['avl', 'avlset', 'avldictionary', 'bst', 'leftist', 'maxiphobic']) {
    const runtime = loadAppFromHtml(appId);
    const plugin = runtime.getApp(appId);
    assert.equal(plugin.layoutEngine.getRelatedIds, undefined, `${appId} layout must not define imperative getRelatedIds`);
    const init = plugin.buildInitial();
    const snap = init.snapshots[0];
    const resolved = plugin.layoutEngine.resolve(snap, plugin.initialViewOpts);
    const scene = plugin.sceneCompiler.compile({
      snapA: { ...snap, resolved },
      snapB: null,
      t: 1,
      rawMorphProgress: 1,
      playbackState: 'IDLE',
      theme: runtime.core.CORE_THEMES.light,
      viewOpts: plugin.initialViewOpts,
      hoveredRecordId: null
    });
    const nodeRecs = scene.records.filter(r => r.interactive && String(r.id).startsWith('node:'));
    assert.ok(nodeRecs.length > 0, `${appId} must emit interactive node records`);
    for (const rec of nodeRecs) {
      assert.ok(rec.relatedIds instanceof Set, `${appId} node ${rec.id} must declare relatedIds Set`);
      assert.ok(rec.relatedIds.has(rec.entityId), `${appId} node ${rec.id} relatedIds must include self`);
    }
  }

  for (const appId of ['avl', 'avlset', 'avldictionary', 'heap']) {
    const runtime = loadAppFromHtml(appId);
    const plugin = runtime.getApp(appId);
    assert.equal(plugin.layoutEngine.getCacheKey, undefined, `${appId} layout must not define imperative getCacheKey`);
    const init = plugin.buildInitial();
    assert.equal(init.snapshots[0].layoutKey, init.state, `${appId} initial snapshot must declare layoutKey === state`);
  }
});

test('all 20 apps declare declarative cameraPolicy profiles with zero fitCamera/defaultCamera/mergeBounds overrides', () => {
  const base = loadAlgoStruct([]);
  const validProfiles = new Set(Object.keys(base.core.CAMERA_PROFILES));
  assert.ok(Object.isFrozen(base.core.CAMERA_PROFILES));
  assert.ok(validProfiles.has('centered') && validProfiles.has('horizontalFlow'));

  for (const entry of base.CATALOG) {
    const runtime = loadAppFromHtml(entry.id);
    const plugin = runtime.getApp(entry.id);
    const layout = plugin.layoutEngine;

    assert.ok(
      layout.cameraPolicy && typeof layout.cameraPolicy === 'object',
      `${entry.id} layoutEngine must declare cameraPolicy`
    );
    assert.ok(
      validProfiles.has(layout.cameraPolicy.profile),
      `${entry.id} cameraPolicy.profile (${layout.cameraPolicy.profile}) must be in CAMERA_PROFILES`
    );
    assert.equal(layout.fitCamera, undefined, `${entry.id} layoutEngine must not override fitCamera`);
    assert.equal(layout.defaultCamera, undefined, `${entry.id} layoutEngine must not override defaultCamera`);
    assert.equal(layout.mergeBounds, undefined, `${entry.id} layoutEngine must not override mergeBounds`);

    const defCam = runtime.core.computeDefaultCamera(layout, 1440, 900);
    assert.ok(
      Number.isFinite(defCam.scale) && defCam.scale > 0 && Number.isFinite(defCam.x) && Number.isFinite(defCam.y),
      `${entry.id} default camera must be finite`
    );

    const init = plugin.buildInitial();
    const firstSnap = init.snapshots[0];
    const resolved = layout.resolve(firstSnap, plugin.initialViewOpts);
    const bounds = layout.getBounds(resolved, plugin.initialViewOpts, firstSnap);
    const fitCam = runtime.core.computeFittedCamera(layout, bounds, 1440, 900);
    assert.ok(
      Number.isFinite(fitCam.scale) && fitCam.scale > 0 && Number.isFinite(fitCam.x) && Number.isFinite(fitCam.y),
      `${entry.id} fitted camera must be finite`
    );
  }

  // mergeBounds preserves centerVertically only when explicitly present
  const plain = base.core.mergeBounds(
    { minX: 0, maxX: 10, minY: 0, maxY: 10, hasNodes: true },
    { minX: -5, maxX: 20, minY: 5, maxY: 30, hasNodes: true }
  );
  assert.equal('centerVertically' in plain, false);
  const centered = base.core.mergeBounds(
    { minX: 0, maxX: 10, minY: 0, maxY: 10, hasNodes: true, centerVertically: false },
    { minX: -5, maxX: 20, minY: 5, maxY: 30, hasNodes: true, centerVertically: true }
  );
  assert.equal(centered.centerVertically, true);

  // Canonical trace step preserves optional focusBounds alongside shouldFit
  const focusSnap = base.core.createStepSnapshot({ v: 1 }, {
    text: 'Zoom to focus region',
    shouldFit: true,
    focusBounds: { minX: 10, maxX: 110, minY: 20, maxY: 120, hasNodes: true }
  });
  assert.equal(focusSnap.shouldFit, true);
  assert.deepEqual(focusSnap.focusBounds, { minX: 10, maxX: 110, minY: 20, maxY: 120, hasNodes: true });
});

test('all 20 apps use homogeneous ENTRY_PRESETS and semantic width classes with no legacy per-app .w-* classes', () => {
  const legacyRe = /\bw-(avl|bst|heap|lp|singly|linked|playlist|array|set)\b/;
  const cssSrc = fs.readFileSync(path.join(ROOT_DIR, 'shared/css/studio.css'), 'utf8');
  assert.equal(legacyRe.test(cssSrc), false, 'studio.css must not contain legacy per-app .w-* classes');

  const base = loadAlgoStruct(['shared/js/ui/chrome.js']);
  assert.ok(Object.isFrozen(base.ui.ENTRY_PRESETS), 'ui.ENTRY_PRESETS must be frozen');

  function makeFakeEl(tag) {
    const node = {
      tagName: tag.toUpperCase(),
      className: '',
      children: [],
      attributes: {},
      style: {},
      value: '',
      disabled: false,
      checked: false,
      textContent: '',
      classList: {
        add() {},
        remove() {}
      },
      setAttribute(k, v) {
        const str = String(v);
        this.attributes[k] = str;
        if (k === 'id' || k === 'type' || k === 'title' || k === 'placeholder') {
          this[k] = str;
        }
      },
      getAttribute(k) {
        return this.attributes[k];
      },
      addEventListener() {},
      appendChild(child) {
        this.children.push(child);
        return child;
      },
      append(...items) {
        for (const it of items) this.children.push(it);
      }
    };
    return node;
  }

  function walk(node, fn) {
    if (!node || typeof node !== 'object') return;
    fn(node);
    for (const child of node.children || []) walk(child, fn);
  }

  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: tag => makeFakeEl(tag),
    createTextNode: text => ({ textContent: String(text) })
  };

  try {
    for (const entry of base.CATALOG) {
      const runtime = loadAppFromHtml(entry.id);
      const plugin = runtime.getApp(entry.id);
      const init = plugin.buildInitial();
      const mockEngine = {
        isBusy: () => false,
        setStatus() {},
        runOperation() {},
        restoreHistory: () => undefined,
        undo() {}
      };
      const toolbar = plugin.createToolbar({
        engine: mockEngine,
        getState: () => init.state,
        onViewOptionChange() {}
      });

      const entries = [];
      walk(toolbar.element, node => {
        if (node.tagName === 'LABEL' && node.className.includes('input-group')) {
          const span = node.children.find(c => c.tagName === 'SPAN');
          const ctrl = node.children.find(c => c.tagName === 'INPUT' || c.tagName === 'SELECT');
          if (ctrl) entries.push({ label: span?.textContent || '', ctrl });
        }
        if (node.tagName === 'SPAN' && node.className.includes('input-group')) {
          const sr = node.children.find(c => c.tagName === 'LABEL' && c.className.includes('sr-only'));
          assert.equal(sr, undefined, `${entry.id} toolbar entry "${sr?.textContent}" must have a visible label`);
        }
      });

      assert.ok(entries.length > 0, `${entry.id} must expose at least one labeled entry`);
      for (const { label, ctrl } of entries) {
        assert.ok(label.length > 0, `${entry.id} entry ${ctrl.id} must have a visible label`);
        assert.equal(
          ['Element', 'Initial cap', 'Initial capacity'].includes(label),
          false,
          `${entry.id} entry ${ctrl.id} uses deprecated label "${label}"`
        );
        assert.equal(legacyRe.test(ctrl.className), false, `${entry.id} entry ${ctrl.id} uses legacy width class "${ctrl.className}"`);
        assert.ok(ctrl.title && ctrl.title.trim().endsWith('.'), `${entry.id} entry ${ctrl.id} title hint must end with "."`);

        if (ctrl.tagName === 'INPUT') {
          assert.equal(ctrl.type, 'text', `${entry.id} input ${ctrl.id} must use type="text" for consistent styling`);
          assert.match(ctrl.className, /\bw-entry-(xs|sm|md|lg)\b/, `${entry.id} input ${ctrl.id} must use a semantic .w-entry-* width`);
          assert.ok(ctrl.placeholder && ctrl.placeholder.length > 0, `${entry.id} input ${ctrl.id} must have a placeholder`);
          if (label === 'Index') {
            assert.match(ctrl.className, /\bw-entry-xs\b/);
            assert.equal(ctrl.placeholder, '0..n');
          } else if (label === 'Cap') {
            assert.match(ctrl.className, /\bw-entry-xs\b/);
          } else if (label === 'Other set') {
            assert.match(ctrl.className, /\bw-entry-md\b/);
            assert.equal(ctrl.placeholder, '2, 5, 9');
          } else if (label === 'Key') {
            assert.match(ctrl.className, /\bw-entry-lg\b/);
          }
        } else if (ctrl.tagName === 'SELECT') {
          assert.match(ctrl.className, /\bw-select-(sm|md)\b/, `${entry.id} select ${ctrl.id} must use a semantic .w-select-* width`);
        }
      }
    }
  } finally {
    globalThis.document = prevDoc;
  }
});

test('all 20 apps disable invalid buttons with Disabled: tooltips when empty and re-enable when populated', () => {
  const base = loadAlgoStruct(['shared/js/ui/chrome.js']);

  function makeFakeEl(tag) {
    const node = {
      tagName: tag.toUpperCase(),
      className: '',
      children: [],
      attributes: {},
      style: {},
      value: '',
      disabled: false,
      checked: false,
      textContent: '',
      title: '',
      options: [],
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute(k, v) {
        const s = String(v);
        this.attributes[k] = s;
        if (k === 'id' || k === 'type' || k === 'title' || k === 'placeholder') this[k] = s;
      },
      getAttribute(k) {
        return this.attributes[k] ?? null;
      },
      addEventListener() {},
      appendChild(child) {
        if (typeof child === 'string') {
          this.textContent += child;
          return child;
        }
        this.children.push(child);
        if (this.tagName === 'SELECT' && child?.tagName === 'OPTION') this.options.push(child);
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
    return node;
  }

  function collectButtons(node, out = new Map()) {
    if (!node || typeof node !== 'object') return out;
    if (node.tagName === 'BUTTON' && node.textContent) {
      out.set(node.textContent.trim(), node);
    }
    for (const c of node.children || []) collectButtons(c, out);
    return out;
  }

  const emptyStateFor = (id, runtime) => {
    const d = runtime.domains;
    switch (id) {
      case 'singly': return d.singly.EMPTY_SLL_ITEMS;
      case 'clinkedlist': return [];
      case 'carraylist': return new d.carraylist.ArrayListModel(6).state;
      case 'linkedlist': return d.linkedlist.EMPTY_STATE;
      case 'linkedqueue': return d.linkedqueue.EMPTY_STATE;
      case 'sortedlinkedpriorityqueue': return d.sortedlinkedpriorityqueue.EMPTY_STATE;
      case 'linkedstack': return d.linkedstack.EMPTY_STATE;
      case 'arraylist': return d.arraylist.createEmptyState(6);
      case 'arrayqueue': return d.arrayqueue.createEmptyState(6);
      case 'sortedarraypriorityqueue': return d.sortedarraypriorityqueue.createEmptyState(6);
      case 'arraystack': return d.arraystack.createEmptyState(6);
      case 'sortedarrayset': return d.sortedarrayset.createEmptyState(8);
      case 'sortedarraydictionary': return d.sortedarraydictionary.createEmptyState(6, 1);
      case 'sortedlinkedset': return { values: [], nextId: 1 };
      case 'sortedlinkeddictionary': return d.sortedlinkeddictionary.createEmptyState(1);
      case 'playlist': return d.playlist.EMPTY_PLAYLIST_STATE;
      case 'taskscheduler': return d.taskscheduler.EMPTY_STATE;
      case 'avl': return null;
      case 'avlset': return null;
      case 'avldictionary': return null;
      case 'bst': return null;
      case 'heap': return [];
      case 'leftist': return d.leftist.makeLeftistState([], [], null);
      case 'maxiphobic': return d.maxiphobic.makeMaxiState([], [], null);
      case 'segmenttree': return new d.segmenttree.SegmentTreeModel([], 'sum').getState();
      case 'quadtree': return new d.quadtree.QuadtreeModel(1).getState();
      case 'linearprobing': return new d.linearprobing.LinearProbingHashTable(11, 0.5).getSnapshotData();
      case 'linearprobingdictionary': return new d.linearprobingdictionary.LinearProbingHashDictionary(11, 0.5).getSnapshotData();
      case 'linearprobingset': return new d.linearprobingset.LinearProbingHashSet(11, 0.5).getSnapshotData();
      case 'linearprobingbag': return new d.linearprobingbag.LinearProbingHashBag(11, 0.5).getSnapshotData();
      case 'robinhood': return new d.robinhood.RobinHoodHashTable(11, 0.75).getSnapshotData();
      case 'separatechaining': return new d.separatechaining.SeparateChainingHashTable(5, 2).getSnapshotData();
      case 'separatechaininggeneric': return new d.separatechaininggeneric.SeparateChainingHashTable(5, 2).getSnapshotData();
      case 'separatechainingdictionary': return new d.separatechainingdictionary.SeparateChainingHashDictionary(5, 2).getSnapshotData();
      case 'separatechainingset': return new d.separatechainingset.SeparateChainingHashSet(5, 2).getSnapshotData();
      case 'separatechainingbag': return new d.separatechainingbag.SeparateChainingHashBag(5, 2).getSnapshotData();
      case 'dft': return d.dft.createEmptyState('slides', 'A', 'B');
      case 'bft': return d.bft.createEmptyState('slides', 'A', 'B');
      case 'dijkstra': return d.dijkstra.createEmptyState('sample', 'a', 'e', false);
      default: throw new Error(`Missing empty state factory for ${id}`);
    }
  };

  const expectedDisabledWhenEmpty = {
    singly: ['Get', 'Set', 'Delete', 'Clear'],
    carraylist: ['Get', 'Set', 'Delete', 'Clear'],
    clinkedlist: ['Get', 'Set', 'Delete', 'Clear'],
    linkedlist: ['Get', 'Set', 'Delete', 'Iterate', 'Clear'],
    linkedqueue: ['Dequeue', 'First', 'Clear'],
    sortedlinkedpriorityqueue: ['Dequeue', 'First', 'Clear'],
    linkedstack: ['Pop', 'Top', 'Clear'],
    arraylist: ['Get', 'Set', 'Delete', 'Iterate', 'Clear'],
    arrayqueue: ['First', 'Dequeue', 'Clear'],
    sortedarraypriorityqueue: ['First', 'Dequeue', 'Clear'],
    arraystack: ['Top', 'Pop', 'Clear'],
    sortedarrayset: ['Delete', 'Contains', 'Minimum', 'Maximum', 'Iterate', 'Clear'],
    sortedarraydictionary: ['Delete', 'valueOf', 'isDefinedAt', 'minimum', 'maximum', 'Iterate', 'Clear'],
    sortedlinkedset: ['Delete', 'Contains', 'Minimum', 'Maximum', 'Iterate', 'Clear'],
    sortedlinkeddictionary: ['Delete', 'valueOf', 'isDefinedAt', 'minimum', 'maximum', 'Iterate', 'Clear'],
    playlist: ['Insert after', 'Insert before', 'Delete front', 'Delete song', 'Previous', 'Next', 'Playing song', 'Print', 'Sort', 'Delete all'],
    taskscheduler: ['First', 'Dequeue', 'Print', 'Run first', 'Clear'],
    avl: ['Delete', 'Search', 'Min', 'Max', 'InOrder', 'Clear'],
    avlset: ['Delete', 'Contains', 'Minimum', 'Maximum', 'Iterate', 'Clear'],
    avldictionary: ['delete', 'valueOf', 'isDefinedAt', 'minimum', 'maximum', 'Clear'],
    bst: ['Delete', 'Search', 'Min', 'Max', 'InOrder', 'Clear'],
    heap: ['Delete Min', 'Minimum', 'Array Mapping', 'Clear'],
    leftist: ['Delete Min', 'Minimum', 'Clear'],
    maxiphobic: ['Delete Min', 'Minimum', 'Clear'],
    segmenttree: ['Update', 'Query', 'Build', 'Clear'],
    quadtree: ['Delete', 'Search', 'Query', 'Clear'],
    linearprobing: ['Delete', 'Search', 'Clear'],
    linearprobingdictionary: ['Delete', 'valueOf', 'isDefinedAt', 'Clear'],
    linearprobingset: ['Delete', 'Contains', 'Clear'],
    linearprobingbag: ['Delete', 'Occurrences', 'Clear'],
    robinhood: ['Delete', 'Search', 'Clear'],
    separatechaining: ['Delete', 'Search', 'Clear'],
    separatechaininggeneric: ['Delete', 'Search', 'Clear'],
    separatechainingdictionary: ['Delete', 'valueOf', 'isDefinedAt', 'Clear'],
    separatechainingset: ['Delete', 'Contains', 'Clear'],
    separatechainingbag: ['Delete', 'Occurrences', 'Clear'],
    dft: ['Path To', 'Reset'],
    bft: ['Path To', 'Reset'],
    dijkstra: ['Path To', 'Reset']
  };

  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: makeFakeEl,
    createTextNode: s => String(s)
  };
  try {
    for (const entry of base.CATALOG.filter(e => Object.prototype.hasOwnProperty.call(expectedDisabledWhenEmpty, e.id))) {
      const runtime = loadAppFromHtml(entry.id);
      const plugin = runtime.getApp(entry.id);
      const init = plugin.buildInitial();
      const empty = emptyStateFor(entry.id, runtime);
      let currentState = init.state;

      const toolbar = plugin.createToolbar({
        engine: {
          isBusy: () => false,
          setStatus() {},
          runOperation() {},
          restoreHistory: () => undefined,
          undo() {}
        },
        getState: () => currentState,
        onViewOptionChange() {}
      });

      const buttons = collectButtons(toolbar.element);
      const labels = expectedDisabledWhenEmpty[entry.id];
      assert.ok(Array.isArray(labels) && labels.length > 0, `Missing expected labels for ${entry.id}`);

      // First update with empty state
      currentState = empty;
      toolbar.update({ isBusy: false, canUndo: false, domainState: empty });
      for (const label of labels) {
        const btn = buttons.get(label);
        assert.ok(btn, `${entry.id}: button "${label}" not found`);
        assert.equal(btn.disabled, true, `${entry.id}: "${label}" should be disabled when empty`);
        assert.match(btn.title, /^Disabled:/, `${entry.id}: "${label}" should explain why it is disabled`);
      }

      // Then update with a non-empty state (except if playlist is already sorted)
      const populatedState =
        entry.id === 'separatechaining' && !(init.state?.size > 0)
          ? { ...init.state, size: 1 }
          : entry.id === 'linearprobing' && !(init.state?.size > 0)
            ? { ...init.state, size: 1 }
            : entry.id === 'dijkstra'
              ? { ...init.state, hasRun: true, paths: true }
              : (entry.id === 'dft' || entry.id === 'bft') && !init.state?.hasRun
                ? { ...init.state, hasRun: true }
                : init.state;
      currentState = populatedState;
      toolbar.update({ isBusy: false, canUndo: false, domainState: populatedState });
      for (const label of labels) {
        if (entry.id === 'playlist' && label === 'Sort' && runtime.domains.playlist.ListUtils.isSorted(populatedState)) {
          continue;
        }
        const btn = buttons.get(label);
        assert.equal(btn.disabled, false, `${entry.id}: "${label}" should be enabled when populated`);
        assert.equal(btn.title.startsWith('Disabled:'), false, `${entry.id}: "${label}" title should restore when enabled`);
      }
    }
  } finally {
    globalThis.document = prevDoc;
  }
});



