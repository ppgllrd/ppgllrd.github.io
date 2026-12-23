(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const robinhood = AlgoStruct.domains.robinhood;

  const PRESETS = [
    { id: 'swaps', name: 'Robin Hood Swaps (5)', cap: 11, lf: 0.75, keys: ['12', '2', '3', '23', '34'] },
    { id: 'wrap', name: 'Wrap-Around Steal (Cap 7)', cap: 7, lf: 0.75, keys: ['6', '0', '13', '20', '5'] },
    { id: 'rehash', name: 'Auto-Rehash (Cap 7)', cap: 7, lf: 0.5, keys: ['10', '4', '17', '24', '31'] },
    { id: 'words', name: 'String Keys (Cap 11)', cap: 11, lf: 0.75, keys: ['cat', 'dog', 'fox', 'ant', 'bee', 'owl'] }
  ];

  function buildInitialRH() {
    const p0 = PRESETS[0];
    const ht = new robinhood.RobinHoodHashTable(p0.cap, p0.lf);
    const silent = { emit() {} };
    for (const k of p0.keys) {
      ht.insert(k, silent);
    }
    const initState = ht.getSnapshotData();
    const rec = new core.TraceRecorder(
      initState,
      robinhood.emptyRHMeta(),
      robinhood.descriptor.defaultStatus
    );
    return { state: initState, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('robinhood', {
    descriptor: robinhood.descriptor,
    layoutEngine: robinhood.RobinHoodLayout,
    sceneCompiler: robinhood.RobinHoodSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialRH,
    undo: {
      instant: false,
      mapNextState: restored => robinhood.cloneTableState(restored),
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(
          robinhood.cloneTableState(domainState),
          robinhood.emptyRHMeta()
        );
        robinhood.emitRHSnapshot(rec, restored, { text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = robinhood.formatStats(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Load & Capacity', value: stats.loadStats },
          { label: 'PSL & Clustering', value: stats.probeStats },
          { label: 'Active Slots', value: stats.entries }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && payload.key !== undefined) {
        toolbarApi?.setInputValue(String(payload.key));
        engine.setStatus(`Selected '${payload.key}' (${payload.desc}, PSL = +${payload.dist})`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const inputCtrl = ui.createLabeledInput({
        preset: 'hashKey',
        id: 'rh-key-input',
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createSelect({
        preset: 'selectCap',
        id: 'rh-cap-select',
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
        id: 'rh-lf-select',
        value: '0.75',
        options: [
          { value: '0.5', label: '0.50' },
          { value: '0.65', label: '0.65' },
          { value: '0.75', label: '0.75' },
          { value: '0.9', label: '0.90' }
        ],
        onChange: v => handleLoadFactorChange(parseFloat(v))
      });

      const readKey = () =>
        ui.parseShortStringInput(inputCtrl.input, engine, {
          maxLength: 14,
          label: 'key',
          duration: 700,
          emptyMessage: 'Please enter a key first.'
        });

      const startRecorder = stateData =>
        new core.TraceRecorder(robinhood.cloneTableState(stateData), robinhood.emptyRHMeta());

      const handleInsert = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = robinhood.cloneTableState(getState());
        const ht = new robinhood.RobinHoodHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const res = ht.insert(key, rec);
        const nextState = ht.getSnapshotData();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: res.changed,
          prevStateForHistory: res.changed ? prevState : undefined,
          clearInputsOnSuccess: true,
          logText: res.updated
            ? `Update('${key}')`
            : res.swaps > 0
              ? `Insert('${key}') -> [${res.index}] (${res.swaps} swap${res.swaps > 1 ? 's' : ''})`
              : `Insert('${key}') -> [${res.index}]`
        });
      };

      const handleDelete = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = robinhood.cloneTableState(getState());
        const ht = new robinhood.RobinHoodHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const deleted = ht.delete(key, rec);
        const nextState = ht.getSnapshotData();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: deleted,
          prevStateForHistory: deleted ? prevState : undefined,
          clearInputsOnSuccess: true,
          logText: deleted ? `Delete('${key}')` : undefined
        });
      };

      const handleSearch = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = robinhood.cloneTableState(getState());
        const ht = new robinhood.RobinHoodHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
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
        const prevState = robinhood.cloneTableState(getState());
        const ht = new robinhood.RobinHoodHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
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
        const prevState = robinhood.cloneTableState(getState());
        const baseCap = parseInt(capCtrl.select.value, 10) || 11;
        const maxLF = parseFloat(lfCtrl.select.value) || 0.75;
        const ht = new robinhood.RobinHoodHashTable(baseCap, maxLF);
        const rec = new core.TraceRecorder(ht.getSnapshotData(), robinhood.emptyRHMeta(), 'Building random table...');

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
        const prevState = robinhood.cloneTableState(getState());
        const ht = new robinhood.RobinHoodHashTable(preset.cap, preset.lf);
        const rec = new core.TraceRecorder(
          ht.getSnapshotData(),
          robinhood.emptyRHMeta(),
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
        const prevState = robinhood.cloneTableState(getState());
        const maxLF = parseFloat(lfCtrl.select.value) || 0.75;
        const ht = new robinhood.RobinHoodHashTable(newCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== newCap;
        const status = shouldRecord
          ? `Table reconfigured (Capacity = ${newCap}, Max α = ${maxLF}).`
          : `Table capacity set to ${newCap}.`;
        const rec = new core.TraceRecorder(nextState, robinhood.emptyRHMeta(), status);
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
        const prevState = robinhood.cloneTableState(getState());
        const ht = new robinhood.RobinHoodHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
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
          const rec = new core.TraceRecorder(nextState, robinhood.emptyRHMeta(), status);
          engine.runOperation(rec.snapshots, {
            nextState,
            instant: true,
            recordHistory: false
          });
        }
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevState = robinhood.cloneTableState(getState());
        const baseCap = prevState.capacity;
        const maxLF = prevState.maxLoadFactor;
        const ht = new robinhood.RobinHoodHashTable(baseCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== baseCap;
        const status = `Table cleared (Cap=${baseCap}, Max α=${maxLF}). Ready.`;
        const rec = new core.TraceRecorder(nextState, robinhood.emptyRHMeta(), status);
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
        title: 'Insert key using Robin Hood swapping (steals slot if incoming PSL > resident PSL)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete key and repair via backward shift until null or PSL = 0',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for key with Robin Hood early-exit when searched PSL > resident PSL',
        onClick: handleSearch
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all active keys using currentIndex and yielded',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'rh-preset-select',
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
      const undoBtn = ui.createUndoButton({ appId: 'robinhood', engine, getState });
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
        lfCtrl.select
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
