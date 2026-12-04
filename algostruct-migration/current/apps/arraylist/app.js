(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const arraylist = AlgoStruct.domains.arraylist;

  function buildInitialArrayList() {
    const state = arraylist.createSampleState(6);
    const model = new arraylist.ArrayListModel(state);
    return {
      state,
      snapshots: [model.buildIdleSnapshot('the initial sample ArrayList is displayed.')]
    };
  }

  function performUndo(engine) {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (!restored) return;
    const model = new arraylist.ArrayListModel(restored);
    const snap = model.buildIdleSnapshot('the previous ArrayList state has been restored.');
    engine.runOperation([snap], {
      instant: true,
      recordHistory: false,
      nextState: restored,
      logText: 'Undo'
    });
  }

  AlgoStruct.registerApp('arraylist', {
    descriptor: arraylist.descriptor,
    layoutEngine: arraylist.ArrayListLayout,
    sceneCompiler: arraylist.ArrayListSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialArrayList,
    onUndo: engine => performUndo(engine),
    getStats(domainState) {
      const vals = domainState?.values || [];
      const cap = domainState?.capacity ?? 0;
      return {
        metaText: `Size: ${vals.length} | Capacity: ${cap}`,
        rows: [
          { label: 'Elements', value: vals.length ? `[${vals.join(', ')}]` : 'empty' },
          { label: 'Size', value: String(vals.length) },
          { label: 'Capacity', value: String(cap) }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || payload.i === undefined) return;
      const valStr = payload.v !== undefined && payload.v !== '?' ? String(payload.v) : '';
      toolbarApi?.setInputs(valStr, String(payload.i));
      engine.setStatus(
        valStr
          ? `Copied value ${valStr} and index ${payload.i}.`
          : `Copied index ${payload.i}.`
      );
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const valueCtrl = ui.createLabeledInput({
        id: 'arraylist-value-input',
        label: 'Element',
        placeholder: 'value',
        title: 'Integer value (-9999..99999). Press Enter to Append.',
        className: 'w-array-val',
        onEnter: () => handleAppend()
      });

      const indexCtrl = ui.createLabeledInput({
        id: 'arraylist-index-input',
        label: 'Index',
        placeholder: 'idx',
        title: '0-based index.',
        className: 'w-array-idx',
        onEnter: () => {
          if (valueCtrl.input.value.trim() !== '') handleInsert();
          else handleGet();
        }
      });

      const capCtrl = ui.createLabeledInput({
        id: 'arraylist-cap-input',
        label: 'Initial capacity',
        placeholder: 'cap',
        title: 'Initial array capacity (1..64) used by New / Build Random.',
        className: 'w-array-cap',
        onEnter: () => handleNew()
      });
      capCtrl.input.value = '6';

      const parseVal = () => {
        const raw = valueCtrl.input.value.trim();
        if (!raw || !/^-?\d+$/.test(raw)) {
          ui.flashInputError(valueCtrl.input, 600);
          engine.setStatus('Please enter a valid integer element.');
          return null;
        }
        const n = parseInt(raw, 10);
        if (n < -9999 || n > 99999) {
          ui.flashInputError(valueCtrl.input, 600);
          engine.setStatus('Element must be between -9999 and 99999.');
          return null;
        }
        return n;
      };

      const parseIdx = allowEnd => {
        const st = getState();
        const size = (st?.values || []).length;
        const maxAllowed = allowEnd ? size : size - 1;
        const raw = indexCtrl.input.value.trim();
        if (!allowEnd && size === 0) {
          ui.flashInputError(indexCtrl.input, 600);
          engine.setStatus('ArrayList is empty.');
          return null;
        }
        if (!raw || !/^-?\d+$/.test(raw)) {
          ui.flashInputError(indexCtrl.input, 600);
          engine.setStatus(`Please enter a valid index (0..${maxAllowed}).`);
          return null;
        }
        const idx = parseInt(raw, 10);
        if (idx < 0 || idx > maxAllowed) {
          ui.flashInputError(indexCtrl.input, 600);
          engine.setStatus(`Index out of bounds (expected 0..${maxAllowed}).`);
          return null;
        }
        return idx;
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
        const model = new arraylist.ArrayListModel(domainState);
        const res = fn(model);
        if (!res) return;

        if (opts.clearInputs) {
          valueCtrl.input.value = '';
          indexCtrl.input.value = '';
        }

        const logMsg = typeof opts.logText === 'function' ? opts.logText(res) : opts.logText;
        engine.runOperation(res.snapshots, {
          instant: opts.instant !== undefined ? opts.instant : instant,
          recordHistory: opts.recordHistory,
          prevStateForHistory: domainState,
          nextState: res.nextState,
          logText: logMsg
        });
      };

      const handleAppend = () => {
        if (engine.isBusy()) return;
        const e = parseVal();
        if (e === null) return;
        runOp(m => m.append(e), { recordHistory: true, clearInputs: true, logText: `Append(${e})` });
      };

      const handlePrepend = () => {
        if (engine.isBusy()) return;
        const e = parseVal();
        if (e === null) return;
        runOp(m => m.insert(0, e), { recordHistory: true, clearInputs: true, logText: `Prepend(${e})` });
      };

      const handleInsert = () => {
        if (engine.isBusy()) return;
        const idx = parseIdx(true);
        const e = parseVal();
        if (idx === null || e === null) return;
        runOp(m => m.insert(idx, e), { recordHistory: true, clearInputs: true, logText: `Insert(${idx}, ${e})` });
      };

      const handleGet = () => {
        if (engine.isBusy()) return;
        const idx = parseIdx(false);
        if (idx === null) return;
        runOp(m => m.get(idx), { recordHistory: false, logText: r => `Get(${idx}) -> ${r.result}` });
      };

      const handleSet = () => {
        if (engine.isBusy()) return;
        const idx = parseIdx(false);
        const e = parseVal();
        if (idx === null || e === null) return;
        runOp(m => m.set(idx, e), { recordHistory: true, clearInputs: true, logText: `Set(${idx}, ${e})` });
      };

      const handleDelete = () => {
        if (engine.isBusy()) return;
        const idx = parseIdx(false);
        if (idx === null) return;
        runOp(m => m.deleteAt(idx), { recordHistory: true, clearInputs: true, logText: r => `Delete(${idx}) -> ${r.result}` });
      };

      const handleIterate = () => {
        if (engine.isBusy()) return;
        runOp(m => m.iterate(), { recordHistory: false, logText: `Iterate(${(getState()?.values || []).length} items)` });
      };

      const handleNew = () => {
        if (engine.isBusy()) return;
        const c = parseCap();
        if (c === null) return;
        const prev = getState();
        const nextState = arraylist.createEmptyState(c);
        const model = new arraylist.ArrayListModel(nextState);
        const snap = model.buildIdleSnapshot(`A new empty ArrayList has been allocated with capacity ${c}.`);
        engine.runOperation([snap], {
          instant: true,
          recordHistory: true,
          prevStateForHistory: prev,
          nextState,
          logText: `New(cap=${c})`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const hadItems = (getState()?.values || []).length > 0;
        runOp(m => m.clear(), { recordHistory: hadItems, logText: 'Clear()' });
      };

      const handleBuildRandom = () => {
        if (engine.isBusy()) return;
        const c = parseCap();
        if (c === null) return;
        const prev = getState();
        const nextState = arraylist.createRandomState(c);
        const model = new arraylist.ArrayListModel(nextState);
        const snap = model.buildIdleSnapshot('A random sample ArrayList has been generated.');
        engine.runOperation([snap], {
          instant: true,
          recordHistory: true,
          prevStateForHistory: prev,
          nextState,
          logText: `Build Random [${nextState.values.join(', ')}]`
        });
      };

      const appendBtn = ui.createBtn({
        label: 'Append',
        color: 'emerald',
        title: 'Append element at the end of the ArrayList',
        onClick: handleAppend
      });
      const prependBtn = ui.createBtn({
        label: 'Prepend',
        color: 'emerald',
        title: 'Prepend element at index 0 (shifts elements right)',
        onClick: handlePrepend
      });
      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'sky',
        title: 'Insert element at the specified 0-based index',
        onClick: handleInsert
      });
      const getBtn = ui.createBtn({
        label: 'Get',
        color: 'violet',
        title: 'Read element at the specified 0-based index',
        onClick: handleGet
      });
      const setBtn = ui.createBtn({
        label: 'Set',
        color: 'sky',
        title: 'Replace element at the specified 0-based index',
        onClick: handleSet
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete element at the specified 0-based index',
        onClick: handleDelete
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all elements in the ArrayList',
        onClick: handleIterate
      });
      const newBtn = ui.createBtn({
        label: 'New',
        color: 'amber',
        title: 'Allocate a new empty ArrayList with the chosen capacity',
        onClick: handleNew
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear all elements while preserving capacity',
        onClick: handleClear
      });
      const randomBtn = ui.createBtn({
        label: 'Build Random',
        color: 'amber',
        title: 'Generate a random sample ArrayList',
        onClick: handleBuildRandom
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

      const baseButtons = [appendBtn, prependBtn, insertBtn, getBtn, setBtn, deleteBtn, iterateBtn, newBtn, clearBtn, randomBtn];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        valueCtrl.wrapper,
        indexCtrl.wrapper,
        capCtrl.wrapper,
        appendBtn,
        prependBtn,
        insertBtn,
        getBtn,
        setBtn,
        deleteBtn,
        iterateBtn,
        ui.createDivider(),
        newBtn,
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
          indexCtrl.input.value = '';
        },
        setInputs(valStr, idxStr) {
          if (valStr !== undefined) valueCtrl.input.value = valStr;
          if (idxStr !== undefined) indexCtrl.input.value = idxStr;
        },
        update({ isBusy, canUndo }) {
          for (const b of baseButtons) b.disabled = isBusy;
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
