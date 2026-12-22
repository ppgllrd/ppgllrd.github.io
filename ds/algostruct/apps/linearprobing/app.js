(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const linearprobing = AlgoStruct.domains.linearprobing;

  const PRESETS = [
    { id: 'cluster', name: 'Cluster Sample (5)', cap: 11, lf: 0.5, keys: ['12', '5','18', '23','34'] },
    { id: 'wrap', name: 'Wrap-Around (Cap 7)', cap: 7, lf: 0.75, keys: ['6', '13', '20', '27', '5'] },
    { id: 'rehash', name: 'Auto-Rehash (Cap 7)', cap: 7, lf: 0.5, keys: ['10', '17', '24', '31', '38', '45'] },
    { id: 'words', name: 'String Keys (Cap 11)', cap: 11, lf: 0.65, keys: ['cat', 'dog', 'fox', 'ant', 'bee', 'owl'] }
  ];

  function buildInitialLP() {
    const p0 = PRESETS[0];
    const ht = new linearprobing.LinearProbingHashTable(p0.cap, p0.lf);
    const silent = { emit() {} };
    for (const k of p0.keys) {
      ht.insert(k, silent);
    }
    const initState = ht.getSnapshotData();
    const rec = new core.TraceRecorder(
      initState,
      linearprobing.emptyLPMeta(),
      linearprobing.descriptor.defaultStatus
    );
    return { state: initState, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('linearprobing', {
    descriptor: linearprobing.descriptor,
    layoutEngine: linearprobing.LinearProbingLayout,
    sceneCompiler: linearprobing.LinearProbingSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialLP,
    undo: {
      instant: false,
      mapNextState: restored => linearprobing.cloneTableState(restored),
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(
          linearprobing.cloneTableState(domainState),
          linearprobing.emptyLPMeta()
        );
        linearprobing.emitLPSnapshot(rec, restored, { text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = linearprobing.formatStats(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Load & Capacity', value: stats.loadStats },
          { label: 'Clustering & Probes', value: stats.probeStats },
          { label: 'Active Slots', value: stats.entries }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && payload.key !== undefined) {
        toolbarApi?.setInputValue(String(payload.key));
        engine.setStatus(`Selected '${payload.key}' (${payload.desc}, probe dist = ${payload.dist})`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let deleteMode = 'rehashCluster';

      const inputCtrl = ui.createLabeledInput({
        preset: 'hashKey',
        id: 'lp-key-input',
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createSelect({
        preset: 'selectCap',
        id: 'lp-cap-select',
        value: '11',
        options: [
          { value: '7', label: '7' },
          { value: '11', label: '11' },
          { value: '17', label: '17' }
        ],
        onChange: v => handleReconfigure(parseInt(v, 10))
      });

      const lfCtrl = ui.createSelect({
        preset: 'selectMaxLoad',
        id: 'lp-lf-select',
        value: '0.5',
        options: [
          { value: '0.5', label: '0.50' },
          { value: '0.65', label: '0.65' },
          { value: '0.75', label: '0.75' }
        ],
        onChange: v => handleLoadFactorChange(parseFloat(v))
      });

      const delModeCtrl = ui.createSelect({
        preset: 'selectDelMode',
        id: 'lp-del-select',
        value: 'rehashCluster',
        options: [
          { value: 'rehashCluster', label: 'Rehash Cluster' },
          { value: 'backward', label: 'Backward Shift' }
        ],
        onChange: v => {
          deleteMode = v;
        }
      });

      const readKey = () =>
        ui.parseShortStringInput(inputCtrl.input, engine, {
          maxLength: 14,
          label: 'key',
          duration: 700,
          emptyMessage: 'Please enter a key first.'
        });

      const startRecorder = stateData =>
        new core.TraceRecorder(linearprobing.cloneTableState(stateData), linearprobing.emptyLPMeta());

      const handleInsert = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = linearprobing.cloneTableState(getState());
        const ht = new linearprobing.LinearProbingHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const res = ht.insert(key, rec);
        const nextState = ht.getSnapshotData();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: res.changed,
          prevStateForHistory: res.changed ? prevState : undefined,
          clearInputsOnSuccess: true,
          logText: res.updated ? `Update('${key}')` : `Insert('${key}') -> [${res.index}]`
        });
      };

      const handleDelete = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = linearprobing.cloneTableState(getState());
        const ht = new linearprobing.LinearProbingHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const deleted = ht.delete(key, rec, deleteMode);
        const nextState = ht.getSnapshotData();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: deleted,
          prevStateForHistory: deleted ? prevState : undefined,
          clearInputsOnSuccess: true,
          logText: deleted ? `Delete('${key}') [${deleteMode === 'backward' ? 'Shift' : 'Rehash'}]` : undefined
        });
      };

      const handleSearch = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = linearprobing.cloneTableState(getState());
        const ht = new linearprobing.LinearProbingHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const idx = ht.search(key, rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: idx !== -1 ? `Search('${key}') -> Found at [${idx}]` : `Search('${key}') -> Miss`
        });
      };

      const handleIterate = () => {
        if (engine.isBusy()) return;
        const prevState = linearprobing.cloneTableState(getState());
        const ht = new linearprobing.LinearProbingHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const visited = ht.iterate(rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          logText: `Iterate -> [${visited.join(', ')}]`
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const prevState = linearprobing.cloneTableState(getState());
        const baseCap = parseInt(capCtrl.select.value, 10) || 11;
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new linearprobing.LinearProbingHashTable(baseCap, maxLF);
        const rec = new core.TraceRecorder(ht.getSnapshotData(), linearprobing.emptyLPMeta(), 'Building random table...');

        const count = Math.max(4, Math.floor(baseCap * maxLF));
        const used = new Set();
        while (used.size < count) {
          used.add(String(Math.floor(Math.random() * 90) + 10));
        }
        const keys = [...used];
        for (const k of keys) {
          ht.insert(k, rec);
        }

        engine.runOperation(rec.snapshots, {
          nextState: ht.getSnapshotData(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Random fill (${keys.join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const prevState = linearprobing.cloneTableState(getState());
        const ht = new linearprobing.LinearProbingHashTable(preset.cap, preset.lf);
        const rec = new core.TraceRecorder(
          ht.getSnapshotData(),
          linearprobing.emptyLPMeta(),
          `Loading preset "${preset.name}"...`
        );
        for (const k of preset.keys) ht.insert(k, rec);
        engine.runOperation(rec.snapshots, {
          nextState: ht.getSnapshotData(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Preset: ${preset.name}`
        });
      };

      const handleReconfigure = newCap => {
        if (engine.isBusy()) return;
        const prevState = linearprobing.cloneTableState(getState());
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new linearprobing.LinearProbingHashTable(newCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== newCap;
        const status = shouldRecord
          ? `Table reconfigured (Capacity = ${newCap}, Max α = ${maxLF}).`
          : `Table capacity set to ${newCap}.`;
        const rec = new core.TraceRecorder(nextState, linearprobing.emptyLPMeta(), status);
        engine.runOperation(rec.snapshots, {
          nextState,
          instant: true,
          recordHistory: shouldRecord,
          prevStateForHistory: shouldRecord ? prevState : undefined,
          logText: shouldRecord ? `Capacity -> ${newCap}` : undefined
        });
      };

      const handleLoadFactorChange = newLF => {
        if (engine.isBusy()) return;
        const prevState = linearprobing.cloneTableState(getState());
        const ht = new linearprobing.LinearProbingHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        if (ht.loadFactor() > newLF) {
          const rec = startRecorder(prevState);
          ht.maxLoadFactor = newLF;
          ht.rehash(rec);
          ht.cleanUp(rec, `Rehashed for Max α = ${newLF}. Ready.`);
          engine.runOperation(rec.snapshots, {
            nextState: ht.getSnapshotData(),
            instant,
            recordHistory: true,
            prevStateForHistory: prevState,
            logText: `Max α -> ${newLF} (rehash)`
          });
        } else {
          ht.maxLoadFactor = newLF;
          const nextState = ht.getSnapshotData();
          const status = `Max Load Factor set to ${newLF}.`;
          const rec = new core.TraceRecorder(nextState, linearprobing.emptyLPMeta(), status);
          engine.runOperation(rec.snapshots, {
            nextState,
            instant: true,
            recordHistory: false
          });
        }
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevState = linearprobing.cloneTableState(getState());
        const baseCap = prevState.capacity; // parseInt(capCtrl.select.value, 10) || 11;
        const maxLF = prevState.maxLoadFactor; // parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new linearprobing.LinearProbingHashTable(baseCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== baseCap;
        const status = `Table cleared (Cap=${baseCap}, Max α=${maxLF}). Ready.`;
        const rec = new core.TraceRecorder(nextState, linearprobing.emptyLPMeta(), status);
        engine.runOperation(rec.snapshots, {
          nextState,
          instant: true,
          recordHistory: shouldRecord,
          prevStateForHistory: shouldRecord ? prevState : undefined,
          logText: shouldRecord ? 'Cleared hash table' : undefined
        });
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert key using Linear Probing (updates existing keys or rehashes when α > Max α)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete key and repair cluster using selected Delete mode',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for key along probe sequence',
        onClick: handleSearch
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all active keys using currentIndex and yielded',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'lp-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Populate table with random keys using selected capacity and Max α',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'linearprobing', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the hash table',
        onClick: handleClear
      });

      const actionControls = [
        insertBtn,
        deleteBtn,
        searchBtn,
        iterateBtn,
        randomBtn,
        clearBtn,
        capCtrl.select,
        lfCtrl.select,
        delModeCtrl.select
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        inputCtrl.wrapper,
        insertBtn,
        deleteBtn,
        searchBtn,
        iterateBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        randomBtn,
        capCtrl.wrapper,
        lfCtrl.wrapper,
        delModeCtrl.wrapper,
        ui.createDivider(),
        instantCtrl.wrapper,
        ui.createDivider(),
        undoBtn,
        clearBtn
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
          for (const c of actionControls) c.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !(domainState?.size > 0);
          const emptyHint = 'Disabled: the hash table is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(searchBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the hash table is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
          if (domainState) {
            const capVal = String(domainState.capacity);
            if ([...capCtrl.select.options].some(o => o.value === capVal)) {
              capCtrl.select.value = capVal;
            }
            const lfVal = String(domainState.maxLoadFactor);
            if ([...lfCtrl.select.options].some(o => o.value === lfVal)) {
              lfCtrl.select.value = lfVal;
            }
          }
        }
      };
    }
  });
})(globalThis);
