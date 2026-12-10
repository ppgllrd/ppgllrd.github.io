(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const sortedarrayset = AlgoStruct.domains.sortedarrayset;

  function buildInitialSortedArraySet() {
    const state = sortedarrayset.createSampleState(8);
    const model = new sortedarrayset.SortedArraySetModel(state);
    return {
      state,
      snapshots: [model.buildIdleSnapshot('Sample SortedArraySet initialized. Select an operation or enter a value.')]
    };
  }

  function performUndo(engine) {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (!restored) return;
    const model = new sortedarrayset.SortedArraySetModel(restored);
    const snap = model.buildIdleSnapshot('Undo successful. Restored previous SortedArraySet state.');
    engine.runOperation([snap], {
      instant: true,
      recordHistory: false,
      nextState: restored,
      logText: 'Undo'
    });
  }

  AlgoStruct.registerApp('sortedarrayset', {
    descriptor: sortedarrayset.descriptor,
    layoutEngine: sortedarrayset.SortedArraySetLayout,
    sceneCompiler: sortedarrayset.SortedArraySetSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialSortedArraySet,
    onUndo: engine => performUndo(engine),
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
        id: 'set-val-input',
        label: 'Element',
        placeholder: '15 or 5,12',
        title: 'Single integer or comma/space-separated integers (-9999..99999). Press Enter to Insert.',
        className: 'w-set-val',
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createLabeledInput({
        id: 'set-cap-input',
        label: 'Cap',
        placeholder: '8',
        title: 'Initial array capacity (1..64) used by Empty / Random.',
        className: 'w-array-cap',
        onEnter: () => handleEmpty()
      });
      capCtrl.input.value = '8';

      const otherCtrl = ui.createLabeledInput({
        id: 'set-other-input',
        label: 'Other set',
        placeholder: '2, 5, 9',
        title: 'Comma or space-separated integers for Union / Intersection / Difference.',
        className: 'w-set-other',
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

        if (opts.clearInputs) valueCtrl.input.value = '';
        const shouldRecord = typeof opts.recordHistory === 'function' ? opts.recordHistory(res) : Boolean(opts.recordHistory);
        const logMsg = typeof opts.logText === 'function' ? opts.logText(res) : opts.logText;

        engine.runOperation(res.snapshots, {
          instant: opts.instant !== undefined ? opts.instant : instant,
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
      const undoBtn = ui.createBtn({
        label: 'Undo',
        color: 'violet',
        title: 'Undo last modification (Ctrl+Z)',
        onClick: () => performUndo(engine)
      });

      const baseButtons = [
        insertBtn,
        deleteBtn,
        containsBtn,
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
        iterateBtn,
        ui.createDivider(),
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
        update({ isBusy, canUndo }) {
          for (const b of baseButtons) b.disabled = isBusy;
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
