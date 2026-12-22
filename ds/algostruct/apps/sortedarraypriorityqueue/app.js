(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const sapq = AlgoStruct.domains.sortedarraypriorityqueue;

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample [9, 7, 5, 2] (Cap 6)', values: [9, 7, 5, 2], capacity: 6 },
    { id: 'duplicates', name: 'Duplicates [30, 20, 20, 10, 10]', values: [30, 20, 20, 10, 10], capacity: 6 },
    { id: 'full', name: 'Full Queue [50..10] (Cap 5)', values: [50, 40, 30, 20, 10], capacity: 5 },
    { id: 'single', name: 'Single Element [15] (Cap 6)', values: [15], capacity: 6 },
    { id: 'empty', name: 'Empty (Cap 6)', values: [], capacity: 6 }
  ]);

  function buildPQueueState(preset) {
    const vals = [...(preset.values || [])].sort((a, b) => b - a);
    const cap = Math.max(1, preset.capacity ?? 6, vals.length);
    const storage = Array(cap).fill(null);
    vals.forEach((v, i) => {
      storage[i] = v;
    });
    return { capacity: cap, storage, size: vals.length };
  }

  function buildInitialSortedArrayPriorityQueue() {
    const state = buildPQueueState(PRESETS[0]);
    const model = new sapq.SortedArrayPriorityQueueModel(state);
    return {
      state,
      snapshots: [model.buildIdleSnapshot('the SortedArrayPriorityQueue is initialized in reverse order (first = elements[size - 1]).')]
    };
  }

  AlgoStruct.registerApp('sortedarraypriorityqueue', {
    descriptor: sapq.descriptor,
    layoutEngine: sapq.SortedArrayPriorityQueueLayout,
    sceneCompiler: sapq.SortedArrayPriorityQueueSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialSortedArrayPriorityQueue,
    undo: {
      instant: true,
      buildSnapshots: restored => [
        new sapq.SortedArrayPriorityQueueModel(restored).buildIdleSnapshot('the previous SortedArrayPriorityQueue state has been restored.')
      ]
    },
    getStats(domainState) {
      const cap = domainState?.capacity ?? 0;
      const size = domainState?.size ?? 0;
      const arrVals = sapq.activeList(domainState?.storage || [], size);
      const priorityVals = [...arrVals].reverse();
      return {
        metaText: `Size: ${size} | Cap: ${cap}`,
        rows: [
          { label: 'Queue (first → last)', value: priorityVals.length ? `[${priorityVals.join(', ')}]` : 'empty' },
          { label: 'Array (last → first)', value: arrVals.length ? `[${arrVals.join(', ')}]` : 'empty' },
          { label: 'Size / Capacity', value: `${size} / ${cap}` }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || payload.v === null || payload.v === undefined) return;
      toolbarApi?.setValue(String(payload.v));
      engine.setStatus(`Copied value ${payload.v} from index ${payload.i}.`);
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const valueCtrl = ui.createLabeledInput({
        preset: 'intValue',
        id: 'sapq-value-input',
        title: 'Integer value (-9999..99999). Enter = Enqueue.',
        onEnter: () => handleEnqueue()
      });

      const capCtrl = ui.createLabeledInput({
        preset: 'capacity',
        id: 'sapq-cap-input',
        title: 'Initial array capacity (1..64) used by Empty / Build Random. Enter = Empty.',
        onEnter: () => handleEmpty()
      });
      capCtrl.input.value = '6';

      const parseVal = () => {
        const raw = valueCtrl.input.value.trim();
        if (!raw || !/^-?\d+$/.test(raw)) {
          ui.flashInputError(valueCtrl.input, 600);
          engine.setStatus('Please enter a valid integer value.');
          return null;
        }
        const n = parseInt(raw, 10);
        if (n < -9999 || n > 99999) {
          ui.flashInputError(valueCtrl.input, 600);
          engine.setStatus('Value must be between -9999 and 99999.');
          return null;
        }
        return n;
      };

      const parseCap = () => {
        const raw = capCtrl.input.value.trim();
        const c = parseInt(raw, 10);
        if (!/^\d+$/.test(raw) || isNaN(c) || c < 1 || c > 64) {
          ui.flashInputError(capCtrl.input, 600);
          engine.setStatus('Capacity must be between 1 and 64.');
          return null;
        }
        return c;
      };

      const runOp = (fn, opts) => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const model = new sapq.SortedArrayPriorityQueueModel(domainState);
        const res = fn(model);
        if (!res) return;

        const logMsg = typeof opts.logText === 'function' ? opts.logText(res) : opts.logText;
        engine.runOperation(res.snapshots, {
          instant: opts.instant !== undefined ? opts.instant : instant,
          clearInputsOnSuccess: Boolean(opts.clearInputs),
          recordHistory: opts.recordHistory,
          prevStateForHistory: domainState,
          nextState: res.nextState,
          logText: logMsg
        });
      };

      const handleEnqueue = () => {
        if (engine.isBusy()) return;
        const e = parseVal();
        if (e === null) return;
        runOp(m => m.enqueue(e), {
          recordHistory: true,
          clearInputs: true,
          logText: r => `Enqueue(${e}) @ [${r.result}]`
        });
      };

      const handleFirst = () => {
        if (engine.isBusy()) return;
        runOp(m => m.firstOp(), {
          recordHistory: false,
          logText: r => (r.result !== null ? `First() -> ${r.result}` : 'First() -> empty')
        });
      };

      const handleDequeue = () => {
        if (engine.isBusy()) return;
        const hasItems = (getState()?.size ?? 0) > 0;
        runOp(m => m.dequeue(), {
          recordHistory: hasItems,
          logText: () => (hasItems ? 'Dequeue()' : 'Dequeue() (empty)')
        });
      };

      const handleIsEmpty = () => {
        if (engine.isBusy()) return;
        runOp(m => m.isEmpty(), { recordHistory: false, logText: r => `isEmpty() -> ${r.result}` });
      };

      const handleSize = () => {
        if (engine.isBusy()) return;
        runOp(m => m.sizeOp(), { recordHistory: false, logText: r => `Size() -> ${r.result}` });
      };

      const handleEmpty = () => {
        if (engine.isBusy()) return;
        const c = parseCap();
        if (c === null) return;
        const prev = getState();
        const nextState = sapq.createEmptyState(c);
        const model = new sapq.SortedArrayPriorityQueueModel(nextState);
        const snap = model.buildIdleSnapshot(`A new empty SortedArrayPriorityQueue has been allocated with capacity ${c}.`);
        engine.runOperation([snap], {
          instant: true,
          recordHistory: true,
          prevStateForHistory: prev,
          nextState,
          logText: `Empty(cap=${c})`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const hadItems = (getState()?.size ?? 0) > 0;
        runOp(m => m.clear(), { recordHistory: hadItems, logText: 'Clear()' });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const c = parseCap();
        if (c === null) return;
        const prev = getState();
        const nextState = sapq.createRandomState(c);
        const model = new sapq.SortedArrayPriorityQueueModel(nextState);
        const snap = model.buildIdleSnapshot('A random SortedArrayPriorityQueue has been generated in descending order.');
        const vals = sapq.activeList(nextState.storage, nextState.size);
        engine.runOperation([snap], {
          instant: true,
          recordHistory: true,
          prevStateForHistory: prev,
          nextState,
          logText: `Build Random [${vals.join(', ')}]`
        });
      };

      const handlePreset = preset => {
        if (engine.isBusy()) return false;
        const prev = getState();
        const nextState = buildPQueueState(preset);
        capCtrl.input.value = String(nextState.capacity);
        const model = new sapq.SortedArrayPriorityQueueModel(nextState);
        const snap = model.buildIdleSnapshot(`Loaded preset "${preset.name}".`);
        engine.runOperation([snap], {
          instant: true,
          recordHistory: true,
          prevStateForHistory: prev,
          nextState,
          logText: `Preset "${preset.name}"`
        });
      };

      const presetCtrl = ui.createPresetControl({
        presets: PRESETS,
        id: 'sapq-preset-select',
        getState,
        onSelect: handlePreset
      });

      const enqueueBtn = ui.createBtn({
        label: 'Enqueue',
        color: 'emerald',
        title: 'Binary search descending array and insert element in priority order (duplicates placed left)',
        onClick: handleEnqueue
      });
      const firstBtn = ui.createBtn({
        label: 'First',
        color: 'sky',
        title: 'Return elements[size - 1] (highest priority) without removing it',
        onClick: handleFirst
      });
      const dequeueBtn = ui.createBtn({
        label: 'Dequeue',
        color: 'rose',
        title: 'Remove elements[size - 1] in O(1) without returning a value',
        onClick: handleDequeue
      });
      const emptyCheckBtn = ui.createBtn({
        label: 'isEmpty',
        color: 'violet',
        title: 'Check whether the priority queue is empty (size == 0)',
        onClick: handleIsEmpty
      });
      const sizeBtn = ui.createBtn({
        label: 'Size',
        color: 'violet',
        title: 'Show the current number of elements in the priority queue',
        onClick: handleSize
      });
      const newEmptyBtn = ui.createBtn({
        label: 'Empty',
        color: 'amber',
        title: 'Allocate a new empty SortedArrayPriorityQueue with the chosen capacity',
        onClick: handleEmpty
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear all elements and reset size = 0',
        onClick: handleClear
      });
      const randomBtn = ui.createBtn({
        label: 'Build Random',
        color: 'amber',
        title: 'Generate a random reverse-sorted SortedArrayPriorityQueue',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'sortedarraypriorityqueue', engine, getState });

      const baseButtons = [enqueueBtn, firstBtn, dequeueBtn, emptyCheckBtn, sizeBtn, newEmptyBtn, clearBtn, randomBtn];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        valueCtrl.wrapper,
        capCtrl.wrapper,
        enqueueBtn,
        firstBtn,
        dequeueBtn,
        emptyCheckBtn,
        sizeBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        newEmptyBtn,
        clearBtn,
        randomBtn,
        instantCtrl.wrapper,
        ui.createDivider(),
        undoBtn
      ]);

      return {
        element: row,
        clearInputs() {
          valueCtrl.input.value = '';
        },
        setValue(valStr) {
          valueCtrl.input.value = valStr;
        },
        update({ isBusy, canUndo, domainState }) {
          for (const b of baseButtons) b.disabled = isBusy;
          const isEmpty = !(domainState?.size > 0);
          const emptyHint = 'Disabled: the priority queue is empty.';
          ui.setBtnAvailability(firstBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(dequeueBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the priority queue is already empty.');
          presetCtrl.sync(domainState, isBusy);
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
