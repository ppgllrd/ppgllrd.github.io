(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const sortedarrayset = AlgoStruct.domains.sortedarrayset;

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample {2, 6, 11, 15, 21} (Cap 8)', values: [2, 6, 11, 15, 21], capacity: 8 },
    { id: 'full', name: 'Full Set {5..30} (Cap 6)', values: [5, 10, 15, 20, 25, 30], capacity: 6 },
    { id: 'powers', name: 'Powers of 2 {1..32} (Cap 8)', values: [1, 2, 4, 8, 16, 32], capacity: 8 },
    { id: 'primes', name: 'Primes {2..17} (Cap 8)', values: [2, 3, 5, 7, 11, 13, 17], capacity: 8 },
    { id: 'empty', name: 'Empty (Cap 8)', values: [], capacity: 8 }
  ]);

  function buildSetState(preset) {
    const values = [...new Set(preset.values || [])].sort((a, b) => a - b);
    const cap = Math.max(1, preset.capacity ?? 8, values.length);
    return {
      values,
      capacity: cap,
      storage: [...values]
    };
  }

  function buildInitialSortedArraySet() {
    const state = buildSetState(PRESETS[0]);
    const model = new sortedarrayset.SortedArraySetModel(state);
    return {
      state,
      snapshots: [model.buildIdleSnapshot('Sample SortedArraySet initialized. Select an operation or enter a value.')]
    };
  }

  AlgoStruct.registerApp('sortedarrayset', {
    descriptor: sortedarrayset.descriptor,
    layoutEngine: sortedarrayset.SortedArraySetLayout,
    sceneCompiler: sortedarrayset.SortedArraySetSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialSortedArraySet,
    undo: {
      instant: true,
      buildSnapshots: restored => [
        new sortedarrayset.SortedArraySetModel(restored).buildIdleSnapshot(
          'Undo successful. Restored previous SortedArraySet state.'
        )
      ]
    },
    getStats(domainState) {
      const vals = domainState?.values || [];
      const cap = domainState?.capacity ?? 0;
      return {
        metaText: `Size: ${vals.length} | Cap: ${cap}`,
        rows: [
          { label: 'Set Elements', value: vals.length ? `{${vals.join(', ')}}` : '{}' },
          { label: 'Size', value: String(vals.length) },
          { label: 'Capacity', value: String(cap) }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || payload.v === undefined || payload.v === '?') return;
      toolbarApi?.setValue(String(payload.v));
      engine.setStatus(`Selected value ${payload.v} from elements[${payload.i}].`);
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const valueCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'set-val-input',
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createLabeledInput({
        preset: 'capacity',
        id: 'set-cap-input',
        placeholder: '8',
        title: 'Initial array capacity (1..64) used by Empty / Random. Enter = Empty.',
        onEnter: () => handleEmpty()
      });
      capCtrl.input.value = '8';

      const otherCtrl = ui.createLabeledInput({
        preset: 'otherSet',
        id: 'set-other-input',
        onEnter: () => handleSetOp('Union')
      });
      otherCtrl.input.value = '1, 6, 12, 21';

      const parseValList = (singleOnly = false) => {
        const raw = valueCtrl.input.value.trim();
        if (!raw) {
          ui.flashInputError(valueCtrl.input, 600);
          engine.setStatus('Please enter an integer first.');
          return null;
        }
        const parts = raw.split(/[\s,;]+/).filter(Boolean);
        if (singleOnly && parts.length > 1) {
          ui.flashInputError(valueCtrl.input, 600);
          engine.setStatus('Contains accepts a single integer.');
          return null;
        }
        const nums = [];
        for (const p of parts) {
          if (!/^-?\d+$/.test(p)) {
            ui.flashInputError(valueCtrl.input, 600);
            engine.setStatus(`Invalid integer: "${p}"`);
            return null;
          }
          const n = parseInt(p, 10);
          if (n < -9999 || n > 99999) {
            ui.flashInputError(valueCtrl.input, 600);
            engine.setStatus('Values must be between -9999 and 99999.');
            return null;
          }
          nums.push(n);
        }
        return nums;
      };

      const parseCap = () => {
        const raw = capCtrl.input.value.trim();
        const c = parseInt(raw, 10);
        if (!/^\d+$/.test(raw) || isNaN(c) || c < 1 || c > 64) {
          ui.flashInputError(capCtrl.input, 600);
          engine.setStatus('Initial capacity must be between 1 and 64.');
          return null;
        }
        return c;
      };

      const parseOther = () => {
        const raw = otherCtrl.input.value.trim();
        if (!raw) return [];
        const tokens = raw.split(/[\s,;]+/).filter(Boolean);
        const elems = [];
        for (const tok of tokens) {
          if (!/^-?\d+$/.test(tok)) {
            ui.flashInputError(otherCtrl.input, 600);
            engine.setStatus(`Invalid integer in Other set: "${tok}"`);
            return undefined;
          }
          const n = parseInt(tok, 10);
          if (n < -9999 || n > 99999) {
            ui.flashInputError(otherCtrl.input, 600);
            engine.setStatus('Other set values must be between -9999 and 99999.');
            return undefined;
          }
          elems.push(n);
        }
        return [...new Set(elems)].sort((a, b) => a - b);
      };

      const runOp = (fn, opts) => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const model = new sortedarrayset.SortedArraySetModel(domainState);
        const res = fn(model);
        if (!res) return;

        const shouldRecord = typeof opts.recordHistory === 'function' ? opts.recordHistory(res) : Boolean(opts.recordHistory);
        const logMsg = typeof opts.logText === 'function' ? opts.logText(res) : opts.logText;

        engine.runOperation(res.snapshots, {
          instant: opts.instant !== undefined ? opts.instant : instant,
          clearInputsOnSuccess: Boolean(opts.clearInputs),
          recordHistory: shouldRecord,
          prevStateForHistory: domainState,
          nextState: res.nextState,
          logText: logMsg
        });
      };

      const handleInsert = () => {
        if (engine.isBusy()) return;
        const inputList = parseValList(false);
        if (!inputList) return;
        runOp(m => m.insertMany(inputList), {
          clearInputs: true,
          recordHistory: true,
          logText: r =>
            r.result.anyUpdated && !r.result.anyInserted
              ? `Update (${inputList.join(', ')})`
              : `Insert (${inputList.join(', ')})`
        });
      };

      const handleDelete = () => {
        if (engine.isBusy()) return;
        const inputList = parseValList(false);
        if (!inputList) return;
        runOp(m => m.deleteMany(inputList), {
          clearInputs: true,
          recordHistory: r => Boolean(r.result),
          logText: `Delete (${inputList.join(', ')})`
        });
      };

      const handleContains = () => {
        if (engine.isBusy()) return;
        const list = parseValList(true);
        if (!list) return;
        const e = list[0];
        runOp(m => m.contains(e), {
          recordHistory: false,
          logText: r => `Contains(${e}) -> ${r.result}`
        });
      };

      const handleMinimum = () => {
        if (engine.isBusy()) return;
        if (!(getState()?.values?.length > 0)) return;
        runOp(m => m.minimum(), {
          recordHistory: false,
          logText: r => (r.result != null ? `Minimum -> ${r.result}` : 'Minimum')
        });
      };

      const handleMaximum = () => {
        if (engine.isBusy()) return;
        if (!(getState()?.values?.length > 0)) return;
        runOp(m => m.maximum(), {
          recordHistory: false,
          logText: r => (r.result != null ? `Maximum -> ${r.result}` : 'Maximum')
        });
      };

      const handleIterate = () => {
        if (engine.isBusy()) return;
        const sz = (getState()?.values || []).length;
        runOp(m => m.iterate(), {
          recordHistory: false,
          logText: `Iterate (${sz} items)`
        });
      };

      const handleEmpty = () => {
        if (engine.isBusy()) return;
        const c = parseCap();
        if (c === null) return;
        const prev = getState();
        const nextState = sortedarrayset.createEmptyState(c);
        const model = new sortedarrayset.SortedArraySetModel(nextState);
        const snap = model.buildIdleSnapshot(`Created new empty SortedArraySet (capacity ${c}).`);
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
        runOp(m => m.clear(), { recordHistory: hadItems, logText: 'Clear set' });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const c = parseCap();
        if (c === null) return;
        const prev = getState();
        const nextState = sortedarrayset.createRandomState(c);
        const model = new sortedarrayset.SortedArraySetModel(nextState);
        const snap = model.buildIdleSnapshot('Generated random SortedArraySet.');
        engine.runOperation([snap], {
          instant: true,
          recordHistory: true,
          prevStateForHistory: prev,
          nextState,
          logText: `Random {${nextState.values.join(', ')}}`
        });
      };

      const handleSetOp = kind => {
        if (engine.isBusy()) return;
        const R = parseOther();
        if (R === undefined) return;
        runOp(m => m.setOp(kind, R), {
          recordHistory: true,
          logText: r => `${kind} {${R.join(', ')}} -> {${r.result.join(', ')}}`
        });
      };

      const handlePreset = preset => {
        if (engine.isBusy()) return false;
        const prev = getState();
        const nextState = buildSetState(preset);
        capCtrl.input.value = String(nextState.capacity);
        const model = new sortedarrayset.SortedArraySetModel(nextState);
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
        id: 'set-preset-select',
        getState,
        onSelect: handlePreset
      });

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert element(s) into the sorted set (duplicates update in place)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete element(s) from the sorted set',
        onClick: handleDelete
      });
      const containsBtn = ui.createBtn({
        label: 'Contains',
        color: 'sky',
        title: 'Check membership using binary search',
        onClick: handleContains
      });
      const minimumBtn = ui.createBtn({
        label: 'Minimum',
        color: 'sky',
        title: 'Return smallest element in O(1) via elements[0]',
        onClick: handleMinimum
      });
      const maximumBtn = ui.createBtn({
        label: 'Maximum',
        color: 'sky',
        title: 'Return largest element in O(1) via elements[size - 1]',
        onClick: handleMaximum
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate through the set in ascending order',
        onClick: handleIterate
      });
      const emptyBtn = ui.createBtn({
        label: 'Empty',
        color: 'amber',
        title: 'Allocate a new empty SortedArraySet with the chosen capacity',
        onClick: handleEmpty
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear all elements from the set',
        onClick: handleClear
      });
      const randomBtn = ui.createBtn({
        label: 'Build Random',
        color: 'amber',
        title: 'Generate a random sorted set sample',
        onClick: handleRandom
      });
      const unionBtn = ui.createBtn({
        label: 'Union',
        color: 'indigo',
        title: 'Compute set union with Other set',
        onClick: () => handleSetOp('Union')
      });
      const interBtn = ui.createBtn({
        label: 'Intersection',
        color: 'indigo',
        title: 'Compute set intersection with Other set',
        onClick: () => handleSetOp('Intersection')
      });
      const diffBtn = ui.createBtn({
        label: 'Difference',
        color: 'indigo',
        title: 'Compute set difference (this \\ Other set)',
        onClick: () => handleSetOp('Difference')
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'sortedarrayset', engine, getState });

      const baseButtons = [
        insertBtn,
        deleteBtn,
        containsBtn,
        minimumBtn,
        maximumBtn,
        iterateBtn,
        emptyBtn,
        clearBtn,
        randomBtn,
        unionBtn,
        interBtn,
        diffBtn
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        valueCtrl.wrapper,
        capCtrl.wrapper,
        insertBtn,
        deleteBtn,
        containsBtn,
        minimumBtn,
        maximumBtn,
        iterateBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        emptyBtn,
        clearBtn,
        randomBtn,
        ui.createDivider(),
        otherCtrl.wrapper,
        unionBtn,
        interBtn,
        diffBtn,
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
          const emptyHint = 'Disabled: the set is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(containsBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(minimumBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(maximumBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(iterateBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the set is already empty.');
          presetCtrl.sync(domainState, isBusy);
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
