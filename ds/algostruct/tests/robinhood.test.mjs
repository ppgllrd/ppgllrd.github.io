import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadRobinHoodRuntime() {
  return loadAlgoStruct([
    'shared/js/ui/chrome.js',
    'shared/js/families/hashCommon.js',
    'apps/robinhood/model.js',
    'apps/robinhood/layout.js',
    'apps/robinhood/adapter.js',
    'apps/robinhood/descriptor.js',
    'apps/robinhood/app.js'
  ]);
}

function getAllSlotsWithPSL(ht) {
  const out = [];
  for (let i = 0; i < ht.capacity; i++) {
    const key = ht.table[i];
    if (key !== null && key !== undefined) {
      const h = ht.hash(key);
      const psl = ht.probeDistance(h, i);
      out.push({ idx: i, key, hash: h, psl });
    }
  }
  return out;
}

test('RobinHood maintains PSL variance reduction via Robin Hood swaps on colliding keys', () => {
  const AlgoStruct = loadRobinHoodRuntime();
  const rh = AlgoStruct.domains.robinhood;
  const { TraceRecorder } = AlgoStruct.core;

  // In capacity 11:
  // '12' -> h = 1, slot 1 (PSL 0)
  // '2'  -> h = 2, slot 2 (PSL 0)
  // '3'  -> h = 3, slot 3 (PSL 0)
  // '23' -> h = 1 -> probes 1(0 vs 0), 2(1 > 0 -> STEAL 2! pushes '2' to 3: 1 vs 0 -> STEAL 3! pushes '3' to 4: PSL 1)
  // '34' -> h = 1 -> probes 1(0 vs 0), 2(1 vs 1), 3(2 > 1 -> STEAL 3! pushes '2' to 4: 2 > 1 -> STEAL 4! pushes '3' to 5: PSL 2)
  const ht = new rh.RobinHoodHashTable(11, 0.75);
  const rec = new TraceRecorder(ht.getSnapshotData(), rh.emptyRHMeta());

  const r1 = ht.insert('12', rec);
  const r2 = ht.insert('2', rec);
  const r3 = ht.insert('3', rec);
  const r4 = ht.insert('23', rec);
  const r5 = ht.insert('34', rec);

  assert.equal(r1.swaps, 0);
  assert.equal(r2.swaps, 0);
  assert.equal(r3.swaps, 0);
  assert.ok(r4.swaps >= 1, 'Expected 23 to trigger Robin Hood swap');
  assert.ok(r5.swaps >= 1, 'Expected 34 to trigger Robin Hood swap');
  assert.equal(ht.size, 5);

  const slots = getAllSlotsWithPSL(ht);
  const maxPSL = Math.max(...slots.map(s => s.psl));
  assert.equal(maxPSL, 2, 'Robin Hood swaps should cap max PSL at 2 instead of 4');

  // Verify swapMove and carrying metadata were emitted
  assert.ok(rec.snapshots.some(s => s.meta.swapMove && s.meta.swapIn), 'Should emit swapMove snapshots');
  assert.ok(rec.snapshots.some(s => s.meta.carrying && typeof s.meta.carrying.psl === 'number'), 'Should emit carrying PSL metadata');
});

test('RobinHood updates duplicates in place without changing size or triggering swaps/rehash', () => {
  const AlgoStruct = loadRobinHoodRuntime();
  const rh = AlgoStruct.domains.robinhood;
  const { TraceRecorder } = AlgoStruct.core;

  const ht = new rh.RobinHoodHashTable(11, 0.75);
  const silent = { emit() {} };
  for (const k of ['12', '2', '3', '23', '34']) ht.insert(k, silent);

  const beforeTable = [...ht.table];
  const rec = new TraceRecorder(ht.getSnapshotData(), rh.emptyRHMeta());
  const dupRes = ht.insert('23', rec);

  assert.equal(dupRes.updated, true);
  assert.equal(dupRes.changed, false);
  assert.equal(ht.size, 5);
  assert.deepEqual(ht.table, beforeTable);
  assert.ok(rec.snapshots.some(s => s.meta.update && s.meta.highlightIdx === dupRes.index));
});

test('RobinHood search supports early termination when curPsl > residentPsl', () => {
  const AlgoStruct = loadRobinHoodRuntime();
  const rh = AlgoStruct.domains.robinhood;
  const { TraceRecorder } = AlgoStruct.core;

  // Capacity 11:
  // '12' -> slot 1 (h=1, psl=0)
  // '2'  -> slot 2 (h=2, psl=0)
  // Searching '1' (h=1):
  //   slot 1 has '12' (resPsl=0), curPsl=0 -> equal, keep probing
  //   slot 2 has '2'  (resPsl=0), curPsl=1 > 0 -> EARLY STOP!
  const ht = new rh.RobinHoodHashTable(11, 0.75);
  const silent = { emit() {} };
  ht.insert('12', silent);
  ht.insert('2', silent);

  const rec = new TraceRecorder(ht.getSnapshotData(), rh.emptyRHMeta());
  const found = ht.search('1', rec);
  assert.equal(found, -1);

  const earlyFrame = rec.snapshots.find(s => s.meta.earlyStop && s.meta.miss);
  assert.ok(earlyFrame, 'Expected Search(1) to stop early at slot 2 where curPsl (1) > resPsl (0)');
  assert.equal(earlyFrame.meta.highlightIdx, 2);
});

test('RobinHood delete performs backward shift and stops on null or resident PSL === 0', () => {
  const AlgoStruct = loadRobinHoodRuntime();
  const rh = AlgoStruct.domains.robinhood;
  const { TraceRecorder } = AlgoStruct.core;

  // Capacity 11:
  // '12' -> slot 1 (PSL 0)
  // '2'  -> slot 3 (PSL 1) after '23' steals slot 2 (PSL 1)
  // '15' -> slot 4 (h=4, PSL 0)
  // Deleting '12' shifts '23' -> 1, '2' -> 2, and MUST NOT shift '15' (since its PSL === 0).
  const ht = new rh.RobinHoodHashTable(11, 0.75);
  const silent = { emit() {} };
  for (const k of ['12', '2', '23', '15']) ht.insert(k, silent);
  assert.equal(ht.table[4], '15');

  const rec = new TraceRecorder(ht.getSnapshotData(), rh.emptyRHMeta());
  const ok = ht.delete('12', rec);
  assert.equal(ok, true);
  assert.equal(ht.size, 3);
  assert.equal(ht.table[4], '15', 'Key with PSL = 0 at slot 4 must not shift backward');
  assert.equal(ht.table[3], null, 'Slot 3 should become null after cluster backward shift');
  assert.equal(ht.search('23', silent), 1);
  assert.equal(ht.search('2', silent), 2);
  assert.ok(rec.snapshots.some(s => s.meta.shiftArrow && s.meta.flyingMove));
});

test('RobinHood rehash preserves keys and Robin Hood PSL invariants', () => {
  const AlgoStruct = loadRobinHoodRuntime();
  const rh = AlgoStruct.domains.robinhood;
  const { TraceRecorder } = AlgoStruct.core;

  const ht = new rh.RobinHoodHashTable(5, 0.5);
  const rec = new TraceRecorder(ht.getSnapshotData(), rh.emptyRHMeta());
  for (const k of ['0', '5', '10', '15']) {
    ht.insert(k, rec);
  }
  assert.equal(ht.capacity, 11, 'Capacity should rehash from 5 -> 11 when exceeding alpha 0.5');
  assert.equal(ht.size, 4);
  for (const k of ['0', '5', '10', '15']) {
    assert.notEqual(ht.search(k, { emit() {} }), -1);
  }
  assert.ok(rec.snapshots.some(s => s.meta.rehashMode && s.meta.phase === 'FLYING'));
});

test('RobinHood scene compiler renders borderless slots, h:idx +d PSL badges, swapMove flight, carrying pill, and iterator across themes', () => {
  const AlgoStruct = loadRobinHoodRuntime();
  const rh = AlgoStruct.domains.robinhood;
  const { CORE_THEMES, TraceRecorder } = AlgoStruct.core;

  const ht = new rh.RobinHoodHashTable(11, 0.75);
  const rec = new TraceRecorder(ht.getSnapshotData(), rh.emptyRHMeta());
  for (const k of ['12', '2', '3', '23']) ht.insert(k, rec);
  ht.iterate(rec);

  let sawSwapFlying = false;
  let sawCarryingPill = false;
  let sawBadge = false;

  for (const mode of ['light', 'dark', 'highContrast']) {
    const theme = CORE_THEMES[mode];
    for (let i = 0; i < rec.snapshots.length; i++) {
      const cur = rec.snapshots[i];
      const prev = i > 0 ? rec.snapshots[i - 1] : null;
      const scene = rh.RobinHoodSceneCompiler.compile({
        snapA: { state: (prev || cur).state, meta: (prev || cur).meta },
        snapB: prev ? { state: cur.state, meta: cur.meta } : null,
        rawMorphProgress: 0.5,
        playbackState: prev ? 'MORPH' : 'IDLE',
        theme,
        hoveredRecordId: null
      });

      assert.ok(scene.records.some(r => r.id === 'rh:struct:keys'));
      assert.ok(scene.pointers.some(p => p.id === 'rh:ptr:table'));

      // Check borderless array pointer & value cells and PSL badge extraCells
      const slotRecs = scene.records.filter(r => r.id.startsWith('main:cell:'));
      assert.equal(slotRecs.length, cur.state.capacity);
      for (const srec of slotRecs) {
        const ptrCell = srec.cells[0];
        assert.ok(
          !ptrCell.lineWidth || ptrCell.stroke === ptrCell.fill || ptrCell.stroke === null,
          'Hash table pointer cells must have no contrasting border'
        );
        if (srec.cells.length >= 2) {
          const valCell = srec.cells[1];
          assert.ok(
            !valCell.lineWidth || valCell.stroke === valCell.fill || valCell.stroke === null,
            'Hash table value cells must have no contrasting border'
          );
        }
        if (srec.cells.some(c => /h:\d+ \+\d+/.test(c.text || ''))) {
          sawBadge = true;
        }
      }

      if (cur.meta.carrying && !cur.meta.shiftArrow && !cur.meta.swapMove) {
        const pill = scene.overlays.find(ov => ov.id === 'main:carrying-pill');
        assert.ok(pill && pill.kind === 'pill');
        assert.equal(pill.stroke, pill.fill, 'Carrying pill should be borderless (stroke === fill)');
        sawCarryingPill = true;
      }

      if (cur.meta.swapMove) {
        const swapBox = scene.records.find(r => r.id === 'swap:flying');
        assert.ok(swapBox, 'Swap flight should render swapMove flying box');
        sawSwapFlying = true;
      }

      if (cur.meta.iterator) {
        const yldRec = scene.records.find(r => r.id === 'rh:iter:yielded');
        assert.ok(yldRec && yldRec.y + yldRec.h < -36, 'Iterator panel should stay clear above array');
      }
    }
  }

  assert.ok(sawBadge, 'Expected h:idx +d PSL badges on occupied slots');
  assert.ok(sawCarryingPill, 'Expected carrying comparison pill overlay');
  assert.ok(sawSwapFlying, 'Expected swapMove flying box record');
});

test('RobinHood positions displaced keys vertically below occupied destination cells without overlap', () => {
  const AlgoStruct = loadRobinHoodRuntime();
  const rh = AlgoStruct.domains.robinhood;
  const { CORE_THEMES, TraceRecorder } = AlgoStruct.core;

  // Insert '12'(1), '2'(2), '3'(3), then '23'(h=1) triggers swap at slot 2 -> occupied slot 3 ('3')
  // and then swap at slot 3 -> empty slot 4.
  const ht = new rh.RobinHoodHashTable(11, 0.75);
  const silent = { emit() {} };
  for (const k of ['12', '2', '3']) ht.insert(k, silent);

  const rec = new TraceRecorder(ht.getSnapshotData(), rh.emptyRHMeta());
  ht.insert('23', rec);

  const L = rh.RH_METRICS;
  const valY = L.boxSize + L.objGap;
  const valBottom = valY + L.boxSize;
  const badgeBottom = valBottom + 22;

  const swapToOccupiedIdx = rec.snapshots.findIndex(
    s => s.meta.swapMove && s.state.table[s.meta.swapMove.toIdx] !== null
  );
  assert.ok(swapToOccupiedIdx > 0, 'Expected swapMove into occupied slot 3');

  const swapToEmptyIdx = rec.snapshots.findIndex(
    s => s.meta.swapMove && s.state.table[s.meta.swapMove.toIdx] === null
  );
  assert.ok(swapToEmptyIdx > swapToOccupiedIdx, 'Expected subsequent swapMove into empty slot 4');

  // 1) Before the swap starts, even the first willSwap comparison shows the incoming box below slot 2.
  const occSnap = rec.snapshots[swapToOccupiedIdx];
  const prevOcc = rec.snapshots[swapToOccupiedIdx - 1];
  assert.equal(prevOcc.meta.carrying?.willSwap, true);
  const scenePreSwap = rh.RobinHoodSceneCompiler.compile({
    snapA: rec.snapshots[swapToOccupiedIdx - 2],
    snapB: prevOcc,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  const preSwapBox = scenePreSwap.records.find(r => r.id === 'swap:flying');
  assert.ok(preSwapBox, 'Incoming key box must already be visible below slot before the first swap begins');
  assert.ok(preSwapBox.y > badgeBottom, 'Pre-swap incoming key box must sit below value+PSL badge');

  // 2) Mid-morph during swapMove: source cell static value is hidden, incoming rises smoothly from
  //    displacedY -> valY, and evicted resident glides smoothly rightward -> (toIdx, displacedY).
  const sampleP = p =>
    rh.RobinHoodSceneCompiler.compile({
      snapA: prevOcc,
      snapB: occSnap,
      rawMorphProgress: p,
      playbackState: 'MORPH',
      theme: CORE_THEMES.light,
      hoveredRecordId: null
    });
  const s0 = sampleP(0);
  const s5 = sampleP(0.5);
  const s8 = sampleP(0.8);
  const srcSlotMid = s5.records.find(r => r.id === `main:cell:${occSnap.meta.swapMove.fromIdx}`);
  assert.equal(srcSlotMid.cells.length, 1, 'Static value box at swap source must stay hidden during morph');

  const in0 = s0.records.find(r => r.id === 'swap-in:flying');
  const in5 = s5.records.find(r => r.id === 'swap-in:flying');
  const in8 = s8.records.find(r => r.id === 'swap-in:flying');
  const out0 = s0.records.find(r => r.id === 'swap:flying');
  const out5 = s5.records.find(r => r.id === 'swap:flying');
  const out8 = s8.records.find(r => r.id === 'swap:flying');
  assert.ok(in0 && in5 && in8 && out0 && out5 && out8, 'Both rising and evicted boxes must render during swap morph');
  assert.equal(in0.y, preSwapBox.y, 'Rising incoming key must start from pre-swap lower position without jumping');
  assert.ok(in5.y < in0.y && in8.y < in5.y && in8.y > valY, 'Incoming key must rise smoothly toward valY');
  assert.ok(out5.x > out0.x && out8.x > out5.x, 'Evicted resident must glide smoothly to the right');
  assert.ok(out5.y > valBottom, 'Evicted resident must drop below occupied destination row before arriving');

  // 3) At morph completion (rawMorphProgress: 1), static incoming box docks at valY and displaced key
  //    stays visible vertically below slot 3's badge.
  const sceneEnd = rh.RobinHoodSceneCompiler.compile({
    snapA: prevOcc,
    snapB: occSnap,
    rawMorphProgress: 1,
    playbackState: 'WAITING',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.equal(
    sceneEnd.records.find(r => r.id === 'swap-in:flying'),
    undefined,
    'swap-in:flying hands off seamlessly to static slot value at morph completion'
  );
  const srcSlotEnd = sceneEnd.records.find(r => r.id === `main:cell:${occSnap.meta.swapMove.fromIdx}`);
  assert.ok(srcSlotEnd.cells.length >= 2, 'Static incoming value box must appear at morph completion');
  const targetSlot = sceneEnd.records.find(r => r.id === `main:cell:${occSnap.meta.swapMove.toIdx}`);
  const parkedSwapBox = sceneEnd.records.find(r => r.id === 'swap:flying');
  assert.ok(targetSlot && parkedSwapBox, 'Displaced key box must remain rendered at end of swapMove');
  assert.equal(parkedSwapBox.x, targetSlot.x, 'Displaced key box must align vertically beneath occupied slot');
  assert.ok(
    parkedSwapBox.y > badgeBottom,
    `Displaced key box (${parkedSwapBox.y}) must sit strictly below value+PSL badge (${badgeBottom})`
  );

  // 4) On the next comparison frame (displaced === true), the key box stays parked below slot 3
  //    and the carrying comparison pill renders below the displaced box without overlapping it.
  const cmpSnap = rec.snapshots[swapToOccupiedIdx + 1];
  assert.equal(cmpSnap.meta.carrying?.displaced, true);
  const sceneCmp = rh.RobinHoodSceneCompiler.compile({
    snapA: occSnap,
    snapB: cmpSnap,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  const heldBox = sceneCmp.records.find(r => r.id === 'swap:flying');
  const pill = sceneCmp.overlays.find(ov => ov.id === 'main:carrying-pill');
  assert.ok(heldBox && pill, 'Both displaced key box and carrying pill must render on comparison frame');
  assert.equal(heldBox.x, parkedSwapBox.x, 'Displaced key box should not jump between swap arrival and comparison');
  assert.equal(heldBox.y, parkedSwapBox.y, 'Displaced key box Y should stay stable between swap arrival and comparison');
  assert.ok(
    pill.y - pill.h / 2 > heldBox.y + heldBox.h,
    'Carrying pill must sit cleanly below the displaced key box'
  );

  // 5) When swapping into an empty slot, the evicted box slides right to the first height (valY)
  //    while the incoming key rises smoothly up into fromIdx.
  const emptySnap = rec.snapshots[swapToEmptyIdx];
  const prevEmpty = rec.snapshots[swapToEmptyIdx - 1];
  const emptyMid = rh.RobinHoodSceneCompiler.compile({
    snapA: prevEmpty,
    snapB: emptySnap,
    rawMorphProgress: 0.5,
    playbackState: 'MORPH',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  const emptyMidIn = emptyMid.records.find(r => r.id === 'swap-in:flying');
  const emptyMidOut = emptyMid.records.find(r => r.id === 'swap:flying');
  assert.ok(emptyMidIn && emptyMidOut, 'Dual animation must run for empty-destination swap too');
  assert.ok(emptyMidOut.x > emptyMidIn.x + 30, 'Evicted key must clear source slot rightward before incoming arrives');

  const sceneEmpty = rh.RobinHoodSceneCompiler.compile({
    snapA: prevEmpty,
    snapB: emptySnap,
    rawMorphProgress: 1,
    playbackState: 'WAITING',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  const emptySwapBox = sceneEmpty.records.find(r => r.id === 'swap:flying');
  assert.ok(emptySwapBox, 'Swap flying box should render for empty destination');
  assert.equal(emptySwapBox.y, valY, 'Swap into empty slot should land directly at valY');
});

test('RobinHood toolbar clear, capacity change, load factor change, and undo work seamlessly', () => {
  const AlgoStruct = loadRobinHoodRuntime();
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

  const plugin = AlgoStruct.getApp('robinhood');
  let currentState = plugin.buildInitial().state;
  const history = [];
  const ops = [];

  const engine = {
    isBusy: () => false,
    setStatus() {},
    pushHistory(prev) {
      history.push(prev);
    },
    restoreHistory: () => history.pop(),
    resetView() {},
    runOperation(snapshots, opts) {
      if (opts.recordHistory && opts.prevStateForHistory !== undefined) {
        history.push(opts.prevStateForHistory);
      }
      ops.push({ snapshots, opts });
      if (opts.nextState !== undefined) currentState = opts.nextState;
    }
  };

  const toolbar = plugin.createToolbar({ engine, getState: () => currentState });
  selects['rh-cap-select'].value = '17';
  selects['rh-cap-select'].onChange('17');
  assert.equal(currentState.capacity, 17);
  assert.equal(currentState.size, 0);

  inputs['rh-key-input'].value = '42';
  buttons.Insert.onClick();
  assert.equal(currentState.size, 1);

  buttons.Clear.onClick();
  assert.equal(currentState.size, 0);

  buttons.Undo.onClick();
  toolbar.update({ isBusy: false, canUndo: history.length > 0, domainState: currentState });
  assert.equal(currentState.size, 1);
  assert.equal(currentState.capacity, 17);
});
