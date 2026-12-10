import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadSortedArrayDictRuntime() {
  return loadAlgoStruct([
    'shared/js/core/themes.js',
    'shared/js/core/visualPrimitives.js',
    'shared/js/core/visualComponents.js',
    'shared/js/core/sceneInterpolation.js',
    'shared/js/core/semanticScene.js',
    'shared/js/core/trace.js',
    'shared/js/core/SceneEngine.js',
    'shared/js/ui/icons.js',
    'shared/js/ui/session.js',
    'shared/js/ui/chrome.js',
    'shared/js/appsCatalog.js',
    'apps/sortedarraydictionary/model.js',
    'apps/sortedarraydictionary/layout.js',
    'apps/sortedarraydictionary/adapter.js',
    'apps/sortedarraydictionary/descriptor.js',
    'apps/sortedarraydictionary/app.js'
  ]);
}

function wrapAndResolve(runtime, scenes, state) {
  const layout = runtime.domains.sortedarraydictionary.SortedArrayDictLayout;
  const wrapped = runtime.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => state,
    defaultStatus: 'keep'
  });
  return wrapped.map(snap => ({ ...snap, resolved: layout.resolve(snap) }));
}

test('SortedArrayDictionary binary-search Finder, insert/update, capacity doubling, delete, min/max, iterate, and left-to-right GC clear', () => {
  const runtime = loadSortedArrayDictRuntime();
  const domain = runtime.domains.sortedarraydictionary;
  const model = domain.createModel();

  assert.equal(model.capacity, 6);
  assert.deepEqual(model.pairs, [
    [10, 'ant'],
    [20, 'fox'],
    [30, 'sun'],
    [50, 'sky']
  ]);

  // O(1) min / max
  assert.deepEqual(model.minimum(), [10, 'ant']);
  assert.deepEqual(model.maximum(), [50, 'sky']);

  // Binary search valueOf hit & miss
  assert.equal(model.valueOf(30), 'sun');
  assert.ok(model.scenes.some(s => s.searchBoxes.some(b => b.label === 'mid')));
  assert.ok(model.scenes.some(s => s.searchCompare && s.searchCompare.kind === 'match'));
  assert.ok(model.scenes.some(s => s.finder && s.finder.found === true && s.finder.index === 2));
  assert.equal(model.valueOf(25), null);
  assert.ok(model.scenes.some(s => s.finder && s.finder.found === false && s.finder.index === 2));

  // isDefinedAt
  assert.equal(model.isDefinedAt(10), true);
  assert.equal(model.isDefinedAt(99), false);

  // Update existing key in-place
  model.insert(20, 'wolf');
  assert.equal(model.pairs.length, 4);
  assert.equal(model.pairs[1][1], 'wolf');

  // Insert head, mid, and trigger capacity doubling (6 -> 12)
  model.insert(5, 'bee'); // size 5
  assert.ok(model.scenes.some(s => s.newEntryVar && s.newEntryVar.label === 'newEntry'));
  assert.ok(model.scenes.some(s => s.crossFinder && s.newEntryVar?.cross));
  model.insert(25, 'owl'); // size 6 (full)
  assert.equal(model.capacity, 6);
  model.insert(60, 'yak'); // triggers 6 -> 12 reallocation BEFORE binary search
  assert.equal(model.capacity, 12);
  const firstReallocIdx = model.scenes.findIndex(s => s.newSlots && s.newSlots.length === 12);
  const firstFinderIdx = model.scenes.findIndex(s => s.finder != null);
  assert.ok(firstReallocIdx >= 0, 'Must emit 2x reallocation array');
  assert.ok(firstFinderIdx > firstReallocIdx, 'Reallocation must occur BEFORE binary search Finder');
  assert.ok(model.scenes.some(s => s.crossOldArray === true), 'Must GC-cross old array');

  // Pre-change flashing checks on insert (dict.elements & size)
  const flashElemIdx = model.scenes.findIndex(s => s.flashElements === true);
  assert.ok(flashElemIdx >= 0 && model.scenes[flashElemIdx].elementsTarget === 'old', 'flashElements must precede redirect');
  assert.equal(model.scenes[flashElemIdx + 1].elementsTarget, 'new');
  const flashSizeInsertIdx = model.scenes.findIndex(s => s.flashSize === true);
  assert.ok(flashSizeInsertIdx >= 0 && model.scenes[flashSizeInsertIdx].size === 6, 'flashSize must show old size before increment');
  assert.equal(model.scenes[flashSizeInsertIdx + 1].size, 7);
  assert.deepEqual(model.pairs.map(p => p[0]), [5, 10, 20, 25, 30, 50, 60]);

  // Delete middle & missing
  model.delete(25);
  assert.deepEqual(model.pairs.map(p => p[0]), [5, 10, 20, 30, 50, 60]);
  assert.ok(model.scenes.some(s => s.entries.some(e => e.key === 25 && e.flashEntryCross)));
  const flashSizeDelIdx = model.scenes.findIndex(s => s.flashSize === true);
  assert.ok(flashSizeDelIdx >= 0 && model.scenes[flashSizeDelIdx].size === 7, 'flashSize must show old size before decrement');
  assert.equal(model.scenes[flashSizeDelIdx + 1].size, 6);
  model.delete(777);
  assert.equal(model.pairs.length, 6);

  // Iterate (ArrayList-style above the array, no searchBoxes pills)
  model.iterate();
  const iterScenes = model.scenes.filter(s => s.iterator);
  assert.ok(iterScenes.length > 0);
  assert.ok(iterScenes.every(s => s.iterator.y === domain.VISUAL.arrayY - 185), 'Iterator must sit above array like ArrayList');
  assert.ok(iterScenes.every(s => s.searchBoxes.length === 0), 'Iterator must not render extra searchBox pills');
  assert.ok(model.scenes.some(s => s.iterator && s.iterator.index === 0));
  assert.ok(model.scenes.some(s => s.iterator && s.iterator.flash === true));
  assert.ok(model.scenes.some(s => s.iterator && s.iterator.cross === true));
  assert.equal(model.scenes[model.scenes.length - 1].iterator, undefined);

  // Clear does pre-change size flash and left-to-right one-by-one GC
  const expectedKeys = model.pairs.map(p => [p[0]]);
  model.clear();
  assert.equal(model.pairs.length, 0);
  const flashSizeClearIdx = model.scenes.findIndex(s => s.flashSize === true);
  assert.ok(flashSizeClearIdx >= 0 && model.scenes[flashSizeClearIdx].size === expectedKeys.length);
  assert.equal(model.scenes[flashSizeClearIdx + 1].size, 0);
  const crossed = model.scenes
    .map(s => s.entries.filter(e => e.flashEntryCross).map(e => e.key))
    .filter(k => k.length > 0);
  assert.deepEqual(crossed, expectedKeys, 'clear() must GC entries one by one from left to right');
});

test('SortedArrayDictionary renders borderless 3-level cells, green size, unquoted values, valid helpSections, and zero overlaps across all ops', () => {
  const runtime = loadSortedArrayDictRuntime();
  const domain = runtime.domains.sortedarraydictionary;
  const compiler = domain.SortedArrayDictSceneCompiler;
  const themes = runtime.core.CORE_THEMES;

  assert.equal(domain.descriptor.drawerTitle, 'Inspector');
  for (const sec of domain.descriptor.helpSections) {
    assert.equal(sec.body, undefined);
    assert.ok((sec.paragraphs?.length || 0) > 0 || (sec.bullets?.length || 0) > 0);
  }

  const rectsOverlap = (a, b) =>
    !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);

  // Check initial scene colors & borderless cells in both themes
  const initModel = domain.createModel();
  initModel.showCurrent();
  const [initSnap] = wrapAndResolve(runtime, initModel.scenes, initModel.getState());
  for (const mode of ['light', 'dark']) {
    const theme = themes[mode];
    const sc = compiler.compile({ snapA: initSnap, snapB: null, t: 1, theme, hoveredRecordId: null });
    const sizeRec = sc.records.find(r => r.id === 'val:dict:size');
    assert.equal(sizeRec.cells[0].fill, theme.NODE_VAL_BG);
    assert.equal(sizeRec.cells[0].textColor, theme.VAL_TEXT);

    for (const r of sc.records) {
      for (const cell of r.cells) {
        assert.ok(
          cell.stroke == null || cell.stroke === cell.fill || cell.stroke === theme.TRANSPARENT,
          `Record ${r.id} has visible border stroke`
        );
      }
    }

    for (const en of initSnap.resolved.scene.entries) {
      const valBox = sc.records.find(r => r.id === `box:val:${en.id}`);
      assert.equal(valBox.cells[0].text, String(en.val), 'Value text must not have quotes');
      assert.equal(valBox.cells[0].fill, theme.DICT_VAL_BG);
      const entryRec = sc.records.find(r => r.id === `entry:${en.id}`);
      assert.equal(entryRec.cells.length, 2, 'Entry must have 2 pointer cells [key|val]');
    }

    // Verify z-order: array pointer arrow renders ABOVE array cell record and BELOW its dot
    const cellOrder = sc.drawOrder.findIndex(d => d.value?.id === 'arr:c0');
    const arrowOrder = sc.drawOrder.findIndex(d => d.value?.id === 'arr:c0:arrow');
    const dotOrder = sc.drawOrder.findIndex(d => d.value?.id === 'arr:c0:dot');
    assert.ok(cellOrder >= 0 && arrowOrder > cellOrder && dotOrder > arrowOrder, 'arr:c0:arrow must render above arr:c0 and below arr:c0:dot');

    // Verify array-to-Entry pointer arrows exit vertically downward past the array cells then curve obliquely
    const arrayArrows = sc.connectors.filter(c => /^arr:c\d+:arrow$/.test(c.id));
    assert.equal(arrayArrows.length, 4);
    for (const arrow of arrayArrows) {
      assert.equal(arrow.route, 'verticalExitArrow');
      assert.equal(arrow.useVerticalExit, true);
      assert.ok(arrow.exitY - (arrow.bend ?? 0) > domain.VISUAL.arrayY + domain.VISUAL.cell,
        'Arrow curve must start below array cell bottom edge');
      const svgCtx = runtime.core.createSvgRecordingContext(1400, 800, null, { background: theme.BG });
      runtime.core.SceneEngine.prototype.drawConnector.call(
        { ctx: svgCtx, effectiveArrowHead: runtime.core.SceneEngine.prototype.effectiveArrowHead, drawCurvedArrowHead: runtime.core.SceneEngine.prototype.drawCurvedArrowHead },
        arrow
      );
      const svg = svgCtx.toSvg();
      assert.ok(svg.includes(' Q'), `Expected curved bend Q command in SVG for ${arrow.id}`);
      assert.ok(!svg.includes('NaN'), `Unexpected NaN in SVG for ${arrow.id}`);
    }

    // Verify circleFlash (red circle) is used for dict.size and array pointer cell flashes
    const flashSnap = structuredClone(initSnap);
    flashSnap.resolved.scene.flashSize = true;
    flashSnap.resolved.scene.flashSlots = [0];
    const fsc = compiler.compile({ snapA: flashSnap, snapB: null, t: 1, theme, hoveredRecordId: null });
    assert.equal(fsc.overlays.find(o => o.id === 'fl:size')?.kind, 'circleFlash');
    assert.equal(fsc.overlays.find(o => o.id === 'fl:arr:c0')?.kind, 'circleFlash');
  }

  // Stress-test every operation & mid-interpolation for crashes and record/pointer overlaps
  const model = domain.createModel();
  const ops = [
    ['insert head', () => model.insert(5, 'bee')],
    ['insert dup', () => model.insert(20, 'wolf')],
    ['insert mid', () => model.insert(25, 'owl')],
    ['insert realloc', () => model.insert(60, 'yak')],
    ['valueOf hit', () => model.valueOf(30)],
    ['valueOf miss', () => model.valueOf(22)],
    ['isDefinedAt', () => model.isDefinedAt(50)],
    ['minimum', () => model.minimum()],
    ['maximum', () => model.maximum()],
    ['iterate', () => model.iterate()],
    ['delete head', () => model.delete(5)],
    ['delete mid', () => model.delete(25)],
    ['delete tail', () => model.delete(60)],
    ['delete miss', () => model.delete(999)],
    ['clear', () => model.clear()],
    ['insert empty', () => model.insert(42, 'cat')],
    ['delete sole', () => model.delete(42)],
    ['random', () => model.random()]
  ];

  const theme = themes.light;
  for (const [name, fn] of ops) {
    model.scenes = [];
    fn();
    const snaps = wrapAndResolve(runtime, model.scenes, model.getState());
    for (let i = 0; i < snaps.length; i++) {
      const sc = compiler.compile({ snapA: snaps[i], snapB: null, t: 1, theme, hoveredRecordId: null });
      const boxes = [
        ...(sc.records || []).map(r => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h })),
        ...(sc.pointers || []).map(p => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h }))
      ];
      for (let a = 0; a < boxes.length; a++) {
        for (let b = a + 1; b < boxes.length; b++) {
          assert.equal(
            rectsOverlap(boxes[a], boxes[b]),
            false,
            `Overlap in "${name}" step ${i}: ${boxes[a].id} overlaps ${boxes[b].id}`
          );
        }
      }
      if (i + 1 < snaps.length) {
        for (const t of [0.25, 0.5, 0.75, 0.96]) {
          compiler.compile({ snapA: snaps[i], snapB: snaps[i + 1], t, theme, hoveredRecordId: null });
        }
      }
    }
  }
});
