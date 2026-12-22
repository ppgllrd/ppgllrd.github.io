(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const arrayqueue = AlgoStruct.domains.arrayqueue;

  const PRESETS = Object.freeze([
    { id: 'contiguous', name: 'Contiguous [11, 22, 33] (Cap 6)', values: [11, 22, 33], first: 0, capacity: 6 },
    { id: 'index2', name: 'Starts at index 2 [11, 22, 33] (Cap 6)', values: [11, 22, 33], first: 2, capacity: 6 },
    { id: 'wrapped', name: 'Wrapped [5, 9, 7, 2] (Cap 6)', values: [5, 9, 7, 2], first: 4, capacity: 6 },
    { id: 'fullWrapped', name: 'Full Wrapped (Cap 5)', values: [10, 20, 30, 40, 50], first: 2, capacity: 5 },
    { id: 'nearWrap', name: 'Near Wrap-Around (Cap 6)', values: [8, 14], first: 5, capacity: 6 },
    { id: 'empty', name: 'Empty (Cap 6)', values: [], first: 0, capacity: 6 }
  ]);

  function buildQueueState(preset) {
    const cap = Math.max(1, preset.capacity ?? 6);
    const vals = preset.values || [];
    if (!vals.length) return arrayqueue.createEmptyState(cap);
    const first = ((preset.first ?? 0) % cap + cap) % cap;
    const storage = Array(cap).fill(null);
    vals.forEach((v, k) => {
      storage[(first + k) % cap] = v;
    });
    return {
      capacity: cap,
      storage,
      first,
      last: (first + vals.length - 1) % cap,
      size: vals.length
    };
  }

  function buildInitialArrayQueue() {
    const state = buildQueueState(PRESETS[0]);
    const model = new arrayqueue.ArrayQueueModel(state);
    return {
      state,
      snapshots: [model.buildIdleSnapshot('the ArrayQueue is initialized with wrapped sample values.')]
    };
  }

  AlgoStruct.registerApp('arrayqueue', {
    descriptor: arrayqueue.descriptor,
    layoutEngine: arrayqueue.ArrayQueueLayout,
    sceneCompiler: arrayqueue.ArrayQueueSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialArrayQueue,
    undo: {
      instant: true,
      buildSnapshots: restored => [
        new arrayqueue.ArrayQueueModel(restored).buildIdleSnapshot('the previous ArrayQueue state has been restored.')
      ]
    },
    getStats(domainState) {
      const cap = domainState?.capacity ?? 0;
      const size = domainState?.size ?? 0;
      const first = domainState?.first ?? 0;
      const last = domainState?.last ?? 0;
      const vals = arrayqueue.activeList(domainState?.storage || [], first, size, Math.max(1, cap));
      return {
        metaText: `Size: ${size} | Cap: ${cap} | first: ${first} | last: ${last}`,
        rows: [
          { label: 'Queue (first → last)', value: vals.length ? `[${vals.join(', ')}]` : 'empty' },
          { label: 'first / last', value: `${first} / ${last}` },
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
        id: 'arrayqueue-value-input',
        title: 'Integer value (-9999..99999). Enter = Enqueue.',
        onEnter: () => handleEnqueue()
      });

      const capCtrl = ui.createLabeledInput({
        preset: 'capacity',
        id: 'arrayqueue-cap-input',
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
        const model = new arrayqueue.ArrayQueueModel(domainState);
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
        runOp(m => m.enqueue(e), { recordHistory: true, clearInputs: true, logText: `Enqueue(${e})` });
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
          logText: r => (r.result !== null ? `Dequeue() -> ${r.result}` : 'Dequeue() -> empty')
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
        const nextState = arrayqueue.createEmptyState(c);
        const model = new arrayqueue.ArrayQueueModel(nextState);
        const snap = model.buildIdleSnapshot(`A new empty ArrayQueue has been allocated with capacity ${c}.`);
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
        const nextState = arrayqueue.createRandomState(c);
        const model = new arrayqueue.ArrayQueueModel(nextState);
        const wrapped = nextState.size > 1 && nextState.first > nextState.last;
        const snap = model.buildIdleSnapshot(
          wrapped ? 'A wrapped sample ArrayQueue has been generated.' : 'A sample ArrayQueue has been generated.'
        );
        const vals = arrayqueue.activeList(nextState.storage, nextState.first, nextState.size, nextState.capacity);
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
        const nextState = buildQueueState(preset);
        capCtrl.input.value = String(nextState.capacity);
        const model = new arrayqueue.ArrayQueueModel(nextState);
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
        id: 'arrayqueue-preset-select',
        getState,
        onSelect: handlePreset
      });

      const enqueueBtn = ui.createBtn({
        label: 'Enqueue',
        color: 'emerald',
        title: 'Enqueue element at the rear (last) of the circular queue',
        onClick: handleEnqueue
      });
      const firstBtn = ui.createBtn({
        label: 'First',
        color: 'sky',
        title: 'Inspect the element at the front (first) of the queue',
        onClick: handleFirst
      });
      const dequeueBtn = ui.createBtn({
        label: 'Dequeue',
        color: 'rose',
        title: 'Dequeue the front element from the queue',
        onClick: handleDequeue
      });
      const emptyCheckBtn = ui.createBtn({
        label: 'isEmpty',
        color: 'violet',
        title: 'Check whether the queue is empty (size == 0)',
        onClick: handleIsEmpty
      });
      const sizeBtn = ui.createBtn({
        label: 'Size',
        color: 'violet',
        title: 'Show the current number of elements in the queue',
        onClick: handleSize
      });
      const newEmptyBtn = ui.createBtn({
        label: 'Empty',
        color: 'amber',
        title: 'Allocate a new empty ArrayQueue with the chosen capacity',
        onClick: handleEmpty
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear all elements and reset first/last pointers',
        onClick: handleClear
      });
      const randomBtn = ui.createBtn({
        label: 'Build Random',
        color: 'amber',
        title: 'Generate a random sample ArrayQueue (may wrap around)',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'arrayqueue', engine, getState });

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
          const emptyHint = 'Disabled: the queue is empty.';
          ui.setBtnAvailability(firstBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(dequeueBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the queue is already empty.');
          presetCtrl.sync(domainState, isBusy);
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
