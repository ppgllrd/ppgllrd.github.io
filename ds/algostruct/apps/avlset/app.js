(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const avlset = AlgoStruct.domains.avlset;

  const createAVLSetRecorder = (state, text = '') =>
    new core.TraceRecorder(state, avlset.emptyAVLSetMeta(), text, 0, { getLayoutKey: s => s });

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample {5, 10, 15, 20, 25, 30, 45, 50}', values: [30, 15, 45, 10, 5, 50, 25, 20] },
    { id: 'fibonacci', name: 'Fibonacci {1, 2, 3, 5, 8, 13, 21, 34}', values: [1, 2, 3, 5, 8, 13, 21, 34] },
    { id: 'powers', name: 'Powers of 2 {1, 2, 4, 8, 16, 32, 64}', values: [1, 2, 4, 8, 16, 32, 64] },
    { id: 'zigzag', name: 'Zig-Zag Rotations (7)', values: [50, 10, 40, 20, 35, 25, 30] },
    { id: 'empty', name: 'Empty Set {}', values: [] }
  ]);

  function buildInitialAVLSet() {
    const set = new avlset.AVLSet(null);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) set.insert(v, silent);
    const rec = createAVLSetRecorder(set.root, avlset.descriptor.defaultStatus);
    return { state: set.root, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('avlset', {
    descriptor: avlset.descriptor,
    layoutEngine: avlset.AVLSetLayout,
    sceneCompiler: avlset.AVLSetSceneCompiler,
    initialViewOpts: {
      structView: false,
      showBalanceFactor: false,
      showNulls: true
    },
    viewOptionDefs: [
      { key: 'showBalanceFactor', label: 'BF', title: 'Toggle Balance Factor badges', relayout: false },
      { key: 'showNulls', label: 'Nulls', title: 'Toggle Null child indicators', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle memory struct layout', relayout: true }
    ],
    buildInitial: buildInitialAVLSet,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createAVLSetRecorder(domainState);
        rec.emit(restored, { meta: avlset.emptyAVLSetMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = avlset.SetTreeUtils.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Set Elements', value: stats.elements },
          { label: 'Size', value: stats.size },
          { label: 'Height', value: stats.height },
          { label: 'Level-order', value: stats.level }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.value === 'number') {
        toolbarApi?.setInputValue(String(payload.value));
        const bfStr = payload.bf > 0 ? `+${payload.bf}` : `${payload.bf}`;
        engine.setStatus(
          `Selected element ${payload.value} (Height: ${payload.height}, BF: ${bfStr}, Depth: ${payload.depth}).`
        );
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'avlset-value-input',
        onEnter: () => handleInsert()
      });

      const parseInputValues = (singleOnly = false) =>
        ui.parseIntListInput(inputCtrl.input, engine, {
          singleOnly,
          singleMessage: 'Contains accepts a single integer.',
          min: -9999,
          max: 99999,
          duration: 750
        });

      const handleInsert = () => {
        const values = parseInputValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const set = new avlset.AVLSet(domainState);
        const recorder = createAVLSetRecorder(set.root);
        let anyInserted = false;
        let anyUpdated = false;
        for (const v of values) {
          const res = set.insert(v, recorder);
          if (res === 'inserted') anyInserted = true;
          else if (res === 'updated') anyUpdated = true;
        }
        engine.runOperation(recorder.snapshots, {
          nextState: set.root,
          instant,
          recordHistory: anyInserted || anyUpdated,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: anyUpdated && !anyInserted ? `Update: ${values.join(', ')}` : `Insert: ${values.join(', ')}`
        });
      };

      const handleDelete = () => {
        const values = parseInputValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const set = new avlset.AVLSet(domainState);
        const recorder = createAVLSetRecorder(set.root);
        let anyChanged = false;
        for (const v of values) {
          if (set.delete(v, recorder)) anyChanged = true;
        }
        engine.runOperation(recorder.snapshots, {
          nextState: set.root,
          instant,
          recordHistory: anyChanged,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Delete: ${values.join(', ')}`
        });
      };

      const handleContains = () => {
        const values = parseInputValues(true);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const set = new avlset.AVLSet(domainState);
        const recorder = createAVLSetRecorder(set.root);
        const found = set.contains(values[0], recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: set.root,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `Contains(${values[0]}) -> ${found}`
        });
      };

      const handleMinimum = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const set = new avlset.AVLSet(domainState);
        const recorder = createAVLSetRecorder(set.root);
        const m = set.minimum(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: set.root,
          instant,
          recordHistory: false,
          logText: m !== null ? `Minimum -> ${m}` : undefined
        });
      };

      const handleMaximum = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const set = new avlset.AVLSet(domainState);
        const recorder = createAVLSetRecorder(set.root);
        const m = set.maximum(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: set.root,
          instant,
          recordHistory: false,
          logText: m !== null ? `Maximum -> ${m}` : undefined
        });
      };

      const handleIterate = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const set = new avlset.AVLSet(domainState);
        const recorder = createAVLSetRecorder(set.root);
        const seq = set.iterate(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: set.root,
          instant,
          recordHistory: false,
          logText: `Iterate -> {${seq.join(', ')}}`
        });
      };

      const handleEmpty = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        if (domainState !== null) {
          engine.pushHistory(domainState);
          engine.resetView(null, 'Created new empty AVLSet {}. Ready.', 'Empty()');
        } else {
          engine.resetView(null, 'Created new empty AVLSet {}. Ready.');
        }
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        if (domainState !== null) {
          engine.pushHistory(domainState);
          engine.resetView(null, 'Set cleared. Ready.', 'Cleared set');
        } else {
          engine.resetView(null, 'Set cleared. Ready.');
        }
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const set = new avlset.AVLSet(null);
        const values = new Set();
        while (values.size < 10) values.add(Math.floor(Math.random() * 99) + 1);
        const arr = [...values];
        const recorder = createAVLSetRecorder(null, 'Generating random AVLSet...');
        for (const v of arr) set.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: set.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random set (${arr.join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const set = new avlset.AVLSet(null);
        const recorder = createAVLSetRecorder(
          null,
          preset.values.length ? `Loading preset "${preset.name}"...` : 'Loaded empty set {}.'
        );
        for (const v of preset.values) set.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: set.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Preset: ${preset.name}${preset.values.length ? ` (${preset.values.join(', ')})` : ''}`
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
        title: 'Check if an element is in the sorted set in O(log n)',
        onClick: handleContains
      });
      const minimumBtn = ui.createBtn({
        label: 'Minimum',
        color: 'cyan',
        title: 'Find minimum element in the set in O(log n)',
        onClick: handleMinimum
      });
      const maximumBtn = ui.createBtn({
        label: 'Maximum',
        color: 'cyan',
        title: 'Find maximum element in the set in O(log n)',
        onClick: handleMaximum
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'purple',
        title: 'Iterate through set elements in ascending order in O(n)',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'avlset-preset-select',
        presets: PRESETS,
        initialValue: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const emptyBtn = ui.createBtn({
        label: 'Empty',
        color: 'amber',
        title: 'Create a new empty sorted set',
        onClick: handleEmpty
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the sorted set in O(1)',
        onClick: handleClear
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Generate a random 10-element AVL sorted set',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'avlset', engine, getState });

      const actionButtons = [
        insertBtn,
        deleteBtn,
        containsBtn,
        minimumBtn,
        maximumBtn,
        iterateBtn,
        emptyBtn,
        clearBtn,
        randomBtn
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        inputCtrl.wrapper,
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
        instantCtrl.wrapper,
        ui.createDivider(),
        undoBtn
      ]);

      return {
        element: row,
        clearInputs() {
          inputCtrl.input.value = '';
        },
        setInputValue(val) {
          inputCtrl.input.value = val;
        },
        update({ isBusy, canUndo, domainState }) {
          for (const b of actionButtons) b.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !domainState;
          const emptyHint = 'Disabled: the set is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(containsBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(minimumBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(maximumBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(iterateBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the set is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
