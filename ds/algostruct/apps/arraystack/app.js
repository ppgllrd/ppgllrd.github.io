(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const arraystack = AlgoStruct.domains.arraystack;

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample [3, 8, 5, 2] (Cap 6)', values: [3, 8, 5, 2], capacity: 6 },
    { id: 'full', name: 'Full Stack [10..50] (Cap 5)', values: [10, 20, 30, 40, 50], capacity: 5 },
    { id: 'tall', name: 'Ascending [4, 9, 15, 23, 31] (Cap 8)', values: [4, 9, 15, 23, 31], capacity: 8 },
    { id: 'single', name: 'Single Element [77] (Cap 4)', values: [77], capacity: 4 },
    { id: 'empty', name: 'Empty (Cap 6)', values: [], capacity: 6 }
  ]);

  function buildStateFromPreset(preset) {
    const cap = Math.max(1, preset.capacity ?? 6);
    const values = [...(preset.values || [])];
    return {
      values,
      capacity: cap,
      storage: Array.from({ length: cap }, (_, i) => (i < values.length ? values[i] : null))
    };
  }

  function buildInitialArrayStack() {
    const state = buildStateFromPreset(PRESETS[0]);
    const model = new arraystack.ArrayStackModel(state);
    return {
      state,
      snapshots: [model.buildIdleSnapshot('the ArrayStack is initialized with sample values.')]
    };
  }

  AlgoStruct.registerApp('arraystack', {
    descriptor: arraystack.descriptor,
    layoutEngine: arraystack.ArrayStackLayout,
    sceneCompiler: arraystack.ArrayStackSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialArrayStack,
    undo: {
      instant: true,
      buildSnapshots: restored => [
        new arraystack.ArrayStackModel(restored).buildIdleSnapshot('the previous ArrayStack state has been restored.')
      ]
    },
    getStats(domainState) {
      const vals = domainState?.values || [];
      const cap = domainState?.capacity ?? 0;
      const topVal = vals.length > 0 ? vals[vals.length - 1] : null;
      return {
        metaText: `Size: ${vals.length} | Cap: ${cap} | Top: ${topVal !== null ? topVal : '-'}`,
        rows: [
          { label: 'Elements (bottom → top)', value: vals.length ? `[${vals.join(', ')}]` : 'empty' },
          { label: 'Size', value: String(vals.length) },
          { label: 'Capacity', value: String(cap) },
          { label: 'Top', value: topVal !== null ? String(topVal) : 'empty' }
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
        id: 'arraystack-value-input',
        title: 'Integer value (-9999..99999). Enter = Push.',
        onEnter: () => handlePush()
      });

      const capCtrl = ui.createLabeledInput({
        preset: 'capacity',
        id: 'arraystack-cap-input',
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
        const model = new arraystack.ArrayStackModel(domainState);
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

      const handlePush = () => {
        if (engine.isBusy()) return;
        const e = parseVal();
        if (e === null) return;
        runOp(m => m.push(e), { recordHistory: true, clearInputs: true, logText: `Push(${e})` });
      };

      const handleTop = () => {
        if (engine.isBusy()) return;
        runOp(m => m.top(), {
          recordHistory: false,
          logText: r => (r.result !== null ? `Top() -> ${r.result}` : 'Top() -> empty')
        });
      };

      const handlePop = () => {
        if (engine.isBusy()) return;
        const hasItems = (getState()?.values || []).length > 0;
        runOp(m => m.pop(), {
          recordHistory: hasItems,
          logText: r => (r.result !== null ? `Pop() -> ${r.result}` : 'Pop() -> empty')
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
        const nextState = arraystack.createEmptyState(c);
        const model = new arraystack.ArrayStackModel(nextState);
        const snap = model.buildIdleSnapshot(`A new empty ArrayStack has been allocated with capacity ${c}.`);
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
        const hadItems = (getState()?.values || []).length > 0;
        runOp(m => m.clear(), { recordHistory: hadItems, logText: 'Clear()' });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const c = parseCap();
        if (c === null) return;
        const prev = getState();
        const nextState = arraystack.createRandomState(c);
        const model = new arraystack.ArrayStackModel(nextState);
        const snap = model.buildIdleSnapshot('A random sample ArrayStack has been generated.');
        engine.runOperation([snap], {
          instant: true,
          recordHistory: true,
          prevStateForHistory: prev,
          nextState,
          logText: `Build Random [${nextState.values.join(', ')}]`
        });
      };

      const handlePreset = preset => {
        if (engine.isBusy()) return false;
        const prev = getState();
        const nextState = buildStateFromPreset(preset);
        capCtrl.input.value = String(nextState.capacity);
        const model = new arraystack.ArrayStackModel(nextState);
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
        id: 'arraystack-preset-select',
        getState,
        onSelect: handlePreset
      });

      const pushBtn = ui.createBtn({
        label: 'Push',
        color: 'emerald',
        title: 'Push element onto the top of the stack',
        onClick: handlePush
      });
      const topBtn = ui.createBtn({
        label: 'Top',
        color: 'sky',
        title: 'Inspect the element at the top of the stack',
        onClick: handleTop
      });
      const popBtn = ui.createBtn({
        label: 'Pop',
        color: 'rose',
        title: 'Pop the top element off the stack',
        onClick: handlePop
      });
      const emptyCheckBtn = ui.createBtn({
        label: 'isEmpty',
        color: 'violet',
        title: 'Check whether the stack is empty (size == 0)',
        onClick: handleIsEmpty
      });
      const sizeBtn = ui.createBtn({
        label: 'Size',
        color: 'violet',
        title: 'Show the current number of elements on the stack',
        onClick: handleSize
      });
      const newEmptyBtn = ui.createBtn({
        label: 'Empty',
        color: 'amber',
        title: 'Allocate a new empty ArrayStack with the chosen capacity',
        onClick: handleEmpty
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear all elements from the stack',
        onClick: handleClear
      });
      const randomBtn = ui.createBtn({
        label: 'Build Random',
        color: 'amber',
        title: 'Generate a random sample ArrayStack',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'arraystack', engine, getState });

      const baseButtons = [pushBtn, topBtn, popBtn, emptyCheckBtn, sizeBtn, newEmptyBtn, clearBtn, randomBtn];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        valueCtrl.wrapper,
        capCtrl.wrapper,
        pushBtn,
        topBtn,
        popBtn,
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
          const isEmpty = !(domainState?.values?.length > 0);
          const emptyHint = 'Disabled: the stack is empty.';
          ui.setBtnAvailability(topBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(popBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the stack is already empty.');
          presetCtrl.sync(domainState, isBusy);
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
