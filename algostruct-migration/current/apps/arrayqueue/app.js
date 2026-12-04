(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const arrayqueue = AlgoStruct.domains.arrayqueue;

  function buildInitialArrayQueue() {
    const state = arrayqueue.createSampleState(6);
    const model = new arrayqueue.ArrayQueueModel(state);
    return {
      state,
      snapshots: [model.buildIdleSnapshot('the ArrayQueue is initialized with wrapped sample values.')]
    };
  }

  function performUndo(engine) {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (!restored) return;
    const model = new arrayqueue.ArrayQueueModel(restored);
    const snap = model.buildIdleSnapshot('the previous ArrayQueue state has been restored.');
    engine.runOperation([snap], {
      instant: true,
      recordHistory: false,
      nextState: restored,
      logText: 'Undo'
    });
  }

  AlgoStruct.registerApp('arrayqueue', {
    descriptor: arrayqueue.descriptor,
    layoutEngine: arrayqueue.ArrayQueueLayout,
    sceneCompiler: arrayqueue.ArrayQueueSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialArrayQueue,
    onUndo: engine => performUndo(engine),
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
        id: 'arrayqueue-value-input',
        label: 'Value',
        placeholder: 'value',
        title: 'Integer value (-9999..99999). Press Enter to Enqueue.',
        className: 'w-array-val',
        onEnter: () => handleEnqueue()
      });

      const capCtrl = ui.createLabeledInput({
        id: 'arrayqueue-cap-input',
        label: 'Initial capacity',
        placeholder: 'cap',
        title: 'Initial array capacity (1..64) used by Empty / Build Random.',
        className: 'w-array-cap',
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

        if (opts.clearInputs) valueCtrl.input.value = '';

        const logMsg = typeof opts.logText === 'function' ? opts.logText(res) : opts.logText;
        engine.runOperation(res.snapshots, {
          instant: opts.instant !== undefined ? opts.instant : instant,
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
      const undoBtn = ui.createBtn({
        label: 'Undo',
        color: 'violet',
        title: 'Undo last modification (Ctrl+Z)',
        onClick: () => performUndo(engine)
      });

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
        update({ isBusy, canUndo }) {
          for (const b of baseButtons) b.disabled = isBusy;
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
