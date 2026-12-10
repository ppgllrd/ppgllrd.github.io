import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadSortedArrayBagRuntime() {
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
    'apps/sortedarraybag/model.js',
    'apps/sortedarraybag/layout.js',
    'apps/sortedarraybag/adapter.js',
    'apps/sortedarraybag/descriptor.js',
    'apps/sortedarraybag/app.js'
  ]);
}

function wrapAndResolve(runtime, scenes, state) {
  const layout = runtime.domains.sortedarraybag.SortedArrayBagLayout;
  const wrapped = runtime.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => state,
    defaultStatus: 'keep'
  });
  return wrapped.map(snap => ({ ...snap, resolved: layout.resolve(snap) }));
}

test('SortedArrayBag initializes with sorted unique entries, occurrence counts, total size, and capacity', () => {
  const runtime = loadSortedArrayBagRuntime();
  const domain = runtime.domains.sortedarraybag;

  const model = domain.createModel();
  assert.deepEqual(model.entries, [
    [10, 2],
    [20, 1],
    [35, 3]
  ]);
  assert.equal(model.totalCount(), 6);
  assert.equal(model.capacity, 6);
});

test('SortedArrayBag ensures capacity BEFORE binary search on full array and maintains counts on insert', () => {
  const runtime = loadSortedArrayBagRuntime();
  const domain = runtime.domains.sortedarraybag;

  // Create full bag of capacity 3
  const fullState = {
    entries: [
      [10, 2],
      [20, 1],
      [30, 3]
    ],
    ids: [1, 2, 3],
    capacity: 3,
    nextId: 4
  };
  const model = domain.createModel(fullState);
  model.insert(25);

  assert.equal(model.capacity, 6, 'Capacity must double when distinctCount == capacity');
  assert.deepEqual(model.entries, [
    [10, 2],
    [20, 1],
    [25, 1],
    [30, 3]
  ]);
  assert.equal(model.totalCount(), 7);

  // ensureCapacity must happen BEFORE binary-search Finder starts
  const reallocIdx = model.scenes.findIndex(s => s.newSlots && s.newSlots.length === 6);
  const oldCrossIdx = model.scenes.findIndex(s => s.crossOldArray === true);
  const finderStartIdx = model.scenes.findIndex(s => Boolean(s.finder));
  assert.ok(reallocIdx >= 0 && oldCrossIdx > reallocIdx && finderStartIdx > oldCrossIdx,
    'ensureCapacity reallocation & GC must precede binary-search Finder');

  // Insert existing element 25 -> increments count without adding slot
  model.insert(25);
  assert.deepEqual(model.entries, [
    [10, 2],
    [20, 1],
    [25, 2],
    [30, 3]
  ]);
  assert.equal(model.totalCount(), 8);
  assert.ok(model.scenes.some(s => s.entries.some(e => e.elem === 25 && e.flashCount)));
  assert.ok(model.scenes.some(s => s.flashSize === true));
  assert.ok(model.scenes.some(s => s.crossFinder === true));
  assert.equal(model.scenes[model.scenes.length - 1].finder, undefined);
});

test('SortedArrayBag delete decrements count when > 1 and shifts + GCs entry when count hits 0', () => {
  const runtime = loadSortedArrayBagRuntime();
  const domain = runtime.domains.sortedarraybag;
  const model = domain.createModel();

  // Delete one copy of 10 (count 2 -> 1): no shift, no entry GC
  model.delete(10);
  assert.deepEqual(model.entries, [
    [10, 1],
    [20, 1],
    [35, 3]
  ]);
  assert.equal(model.totalCount(), 5);
  assert.ok(model.scenes.some(s => s.entries.some(e => e.elem === 10 && e.flashCount)));
  assert.equal(model.scenes.some(s => s.entries.some(e => e.flashEntryCross)), false);

  // Delete 10 (count 1 -> 0): shifts left, clears trailing slot, GCs entry and finder
  model.delete(10);
  assert.deepEqual(model.entries, [
    [20, 1],
    [35, 3]
  ]);
  assert.equal(model.totalCount(), 4);
  assert.ok(model.scenes.some(s => s.entries.some(e => e.elem === 10 && e.flashEntryCross)));
  assert.ok(model.scenes.some(s => s.crossFinder === true));
});

test('SortedArrayBag occurrences, minimum, maximum, and iterate work cleanly', () => {
  const runtime = loadSortedArrayBagRuntime();
  const domain = runtime.domains.sortedarraybag;
  const model = domain.createModel();

  assert.equal(model.occurrences(35), 3);
  assert.ok(model.scenes.some(s => s.searchBoxes && s.searchBoxes.length > 0));
  assert.ok(model.scenes.some(s => s.entries.some(e => e.elem === 35 && e.flashCount)));

  assert.equal(model.occurrences(99), 0);
  assert.equal(model.minimum(), 10);
  assert.equal(model.maximum(), 35);

  const yielded = model.iterate();
  assert.deepEqual(yielded, [10, 10, 20, 35, 35, 35]);

  // Iterator holds index=2 with copies 3 -> 2 -> 1 -> 0 for 35
  const copiesAt2 = model.scenes
    .filter(s => s.iterator && s.iterator.index === 2)
    .map(s => s.iterator.copies);
  assert.ok(copiesAt2.includes(3) && copiesAt2.includes(2) && copiesAt2.includes(1) && copiesAt2.includes(0));
  assert.ok(model.scenes.some(s => s.iterator && s.iterator.cross === true));
  assert.equal(model.scenes[model.scenes.length - 1].iterator, undefined);
});

test('SortedArrayBag compiles scenes across all ops with green/red count cells, zero NaN, and zero overlaps', () => {
  const runtime = loadSortedArrayBagRuntime();
  const domain = runtime.domains.sortedarraybag;
  const compiler = domain.SortedArrayBagSceneCompiler;

  const rectsOverlap = (a, b) =>
    !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);

  const assertNoNaN = val => {
    if (typeof val === 'number') assert.ok(Number.isFinite(val), 'Non-finite coordinate in scene');
    else if (Array.isArray(val)) val.forEach(assertNoNaN);
    else if (val && typeof val === 'object') Object.values(val).forEach(assertNoNaN);
  };

  for (const mode of ['light', 'dark']) {
    const theme = runtime.core.CORE_THEMES[mode];
    const model = domain.createModel({
      entries: [
        [10, 2],
        [20, 1],
        [35, 3]
      ],
      ids: [1, 2, 3],
      capacity: 3,
      nextId: 4
    });

    const ops = [
      ['insert trigger capacity + mid', () => model.insert(25)],
      ['insert dup', () => model.insert(20)],
      ['occurrences found', () => model.occurrences(35)],
      ['occurrences missing', () => model.occurrences(99)],
      ['minimum', () => model.minimum()],
      ['maximum', () => model.maximum()],
      ['iterate', () => model.iterate()],
      ['delete decrement', () => model.delete(10)],
      ['delete remove', () => model.delete(25)],
      ['clear', () => model.clear()],
      ['insert empty', () => model.insert(42)],
      ['random', () => model.random()]
    ];

    for (const [name, fn] of ops) {
      model.scenes = [];
      fn();
      const snaps = wrapAndResolve(runtime, model.scenes, model.getState());
      for (let i = 0; i < snaps.length; i++) {
        const sc = compiler.compile({ snapA: snaps[i], snapB: null, t: 1, theme, hoveredRecordId: null });
        assertNoNaN(sc.bounds);
        assertNoNaN(sc.records);
        assertNoNaN(sc.connectors);

        for (const en of snaps[i].resolved.scene.entries) {
          const entryRec = sc.records.find(r => r.id === `entry:${en.id}`);
          const elemBox = sc.records.find(r => r.id === `box:key:${en.id}`);
          assert.ok(entryRec && entryRec.cells.length === 2);
          assert.equal(entryRec.cells[0].fill, theme.NODE_PTR_BG);
          assert.equal(entryRec.cells[1].fill, theme.NODE_VAL_BG);
          assert.equal(entryRec.cells[1].textColor, theme.VAL_TEXT);
          assert.equal(entryRec.cells[1].text, String(en.count));
          assert.equal(entryRec.cells[1].stroke, theme.NODE_VAL_BG);
          if (String(en.count).length <= 2) {
            assert.ok(String(entryRec.cells[1].font).includes('700 28px'), `Expected standard 28px font on count, got ${entryRec.cells[1].font}`);
          }
          if (en.flashCount) {
            assert.equal(
              sc.overlays.find(o => o.id === `fl:count:${en.id}`)?.kind,
              'circleFlash',
              'Entry count highlight must flash with circleFlash only'
            );
          }
          assert.ok(elemBox);
          assert.equal(elemBox.cells[0].fill, theme.NODE_VAL_BG);
          assert.equal(elemBox.cells[0].textColor, theme.VAL_TEXT);
          if (String(en.elem).length <= 2) {
            assert.ok(String(elemBox.cells[0].font).includes('700 28px'), `Expected standard 28px font on element, got ${elemBox.cells[0].font}`);
          }
        }

        if (snaps[i].resolved.scene.flashIteratorCopies) {
          const copiesRec = sc.records.find(r => r.id === 'val:iterator:copies');
          assert.ok(copiesRec);
          assert.equal(copiesRec.cells[0].stroke, theme.NODE_VAL_BG);
          assert.equal(
            sc.overlays.find(o => o.id === 'fl:it:copies')?.kind,
            'circleFlash',
            'iterator.copies highlight must flash with circleFlash only'
          );
        }

        const boxes = [
          ...(sc.records || []).map(r => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h })),
          ...(sc.pointers || []).map(p => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h }))
        ];
        for (let a = 0; a < boxes.length; a++) {
          for (let b = a + 1; b < boxes.length; b++) {
            assert.equal(
              rectsOverlap(boxes[a], boxes[b]),
              false,
              `Overlap in "${name}" (${mode}) step ${i}: ${boxes[a].id} overlaps ${boxes[b].id}`
            );
          }
        }

        const arrayArrows = sc.connectors.filter(c => /^(?:arr|newarr):c\d+:arrow$/.test(c.id));
        for (const arrow of arrayArrows) {
          assert.equal(arrow.route, 'verticalExitArrow');
          assert.equal(arrow.useVerticalExit, true);
          const svgCtx = runtime.core.createSvgRecordingContext(1400, 800, null, { background: theme.BG });
          runtime.core.SceneEngine.prototype.drawConnector.call(
            {
              ctx: svgCtx,
              effectiveArrowHead: runtime.core.SceneEngine.prototype.effectiveArrowHead,
              drawCurvedArrowHead: runtime.core.SceneEngine.prototype.drawCurvedArrowHead
            },
            arrow
          );
          const svg = svgCtx.toSvg();
          assert.ok(svg.includes(' Q'), `Expected curved bend Q command in SVG for ${arrow.id}`);
          assert.ok(!svg.includes('NaN'), `Unexpected NaN in SVG for ${arrow.id}`);
        }

        if (i + 1 < snaps.length) {
          const midSc = compiler.compile({ snapA: snaps[i], snapB: snaps[i + 1], t: 0.5, theme, hoveredRecordId: null });
          assertNoNaN(midSc.records);
        }
      }
    }
  }
});
