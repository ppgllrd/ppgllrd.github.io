(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const lpt = AlgoStruct.domains.linearprobingtombstones;

  const PRESETS = [
    {
      id: 'tombstone-cluster',
      name: 'Tombstone Bridge (5→4)',
      cap: 11,
      lf: 0.65,
      keys: ['12', '23', '34', '5', '16'],
      deletes: ['23']
    },
    {
      id: 'multi-tombstone',
      name: 'Multi-Tombstone (Cap 7)',
      cap: 7,
      lf: 0.65,
      keys: ['7', '14', '21', '28', '35'],
      deletes: ['14', '21']
    },
    {
      id: 'wrap-del',
      name: 'Wrap-Around Chain (Cap 7)',
      cap: 7,
      lf: 0.75,
      keys: ['6', '13', '20', '27', '5'],
      deletes: ['13']
    },
    {
      id: 'purge-tomb',
      name: 'High-Tombstone (Cap 7)',
      cap: 7,
      lf: 0.5,
      keys: ['10', '17', '24'],
      deletes: ['10', '17']
    }
  ];

  function buildInitialLPT() {
    const p0 = PRESETS[0];
    const ht = new lpt.LinearProbingTombstonesHashTable(p0.cap, p0.lf);
    const silent = { emit() {} };
    for (const k of p0.keys) {
      ht.insert(k, silent);
    }
    // Delete '23' so a tombstone sits right in the middle of the [1..3] collision cluster
    for (const d of p0.deletes) {
      ht.delete(d, silent);
    }
    const initState = ht.getSnapshotData();
    const rec = new core.TraceRecorder(
      initState,
      lpt.emptyLPTMeta(),
      lpt.descriptor.defaultStatus
    );
    return { state: initState, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('linearprobingtombstones', {
    descriptor: lpt.descriptor,
    layoutEngine: lpt.LinearProbingTombstonesLayout,
    sceneCompiler: lpt.LinearProbingTombstonesSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialLPT,
    undo: {
      instant: false,
      mapNextState: restored => lpt.cloneTableState(restored),
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(
          lpt.cloneTableState(domainState),
          lpt.emptyLPTMeta()
        );
        lpt.emitLPTSnapshot(rec, restored, { text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = lpt.formatStats(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Load & Tombstones', value: stats.loadStats },
          { label: 'Clustering & Probes', value: stats.probeStats },
          { label: 'Table Slots', value: stats.entries }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (!payload) return;
      if (payload.kind === 'tombstone') {
        engine.setStatus(`Tombstone (DEL) at [${payload.index}] — deleted slot keeping probe chains intact.`);
        return;
      }
      if (payload.key !== undefined) {
        toolbarApi?.setInputValue(String(payload.key));
        engine.setStatus(`Selected '${payload.key}' (${payload.desc}, probe dist = ${payload.dist})`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const inputCtrl = ui.createLabeledInput({
        preset: 'hashKey',
        id: 'lpt-key-input',
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createSelect({
        preset: 'selectCap',
        id: 'lpt-cap-select',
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
        id: 'lpt-lf-select',
        value: '0.5',
        options: [
          { value: '0.5', label: '0.50' },
          { value: '0.65', label: '0.65' },
          { value: '0.75', label: '0.75' }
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
        new core.TraceRecorder(lpt.cloneTableState(stateData), lpt.emptyLPTMeta());

      const handleInsert = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = lpt.cloneTableState(getState());
        const ht = new lpt.LinearProbingTombstonesHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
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
            : res.reusedTombstone
              ? `Insert('${key}') -> reused DEL [${res.index}]`
              : `Insert('${key}') -> [${res.index}]`
        });
      };

      const handleDelete = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = lpt.cloneTableState(getState());
        const ht = new lpt.LinearProbingTombstonesHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const deleted = ht.delete(key, rec);
        const nextState = ht.getSnapshotData();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: deleted,
          prevStateForHistory: deleted ? prevState : undefined,
          clearInputsOnSuccess: true,
          logText: deleted ? `Delete('${key}') [Tombstone]` : undefined
        });
      };

      const handleSearch = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = lpt.cloneTableState(getState());
        const ht = new lpt.LinearProbingTombstonesHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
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

      const handleRehash = () => {
        if (engine.isBusy()) return;
        const prevState = lpt.cloneTableState(getState());
        const ht = new lpt.LinearProbingTombstonesHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const prevTomb = ht.tombstones;
        const prevCap = ht.capacity;
        ht.rehash(rec, 'manual');
        const nextState = ht.getSnapshotData();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: prevTomb > 0 || nextState.capacity !== prevCap,
          prevStateForHistory: prevState,
          logText:
            nextState.capacity === prevCap
              ? `Purge tombstones (${prevTomb} removed)`
              : `Rehash (${prevCap} -> ${nextState.capacity})`
        });
      };

      const handleIterate = () => {
        if (engine.isBusy()) return;
        const prevState = lpt.cloneTableState(getState());
        const ht = new lpt.LinearProbingTombstonesHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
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
        const prevState = lpt.cloneTableState(getState());
        const baseCap = parseInt(capCtrl.select.value, 10) || 11;
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new lpt.LinearProbingTombstonesHashTable(baseCap, maxLF);
        const rec = new core.TraceRecorder(ht.getSnapshotData(), lpt.emptyLPTMeta(), 'Building random table...');

        const count = Math.max(4, Math.floor(baseCap * maxLF));
        const used = new Set();
        while (used.size < count) {
          used.add(String(Math.floor(Math.random() * 90) + 10));
        }
        const keys = [...used];
        for (const k of keys) {
          ht.insert(k, rec);
        }
        // Delete one key so the user immediately has a live tombstone to inspect
        if (keys.length >= 3) {
          ht.delete(keys[1], rec);
        }

        engine.runOperation(rec.snapshots, {
          nextState: ht.getSnapshotData(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Random fill (${keys.length} keys, 1 deleted)`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const prevState = lpt.cloneTableState(getState());
        const ht = new lpt.LinearProbingTombstonesHashTable(preset.cap, preset.lf);
        const rec = new core.TraceRecorder(
          ht.getSnapshotData(),
          lpt.emptyLPTMeta(),
          `Loading preset "${preset.name}"...`
        );
        for (const k of preset.keys) ht.insert(k, rec);
        for (const d of preset.deletes || []) ht.delete(d, rec);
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
        const prevState = lpt.cloneTableState(getState());
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new lpt.LinearProbingTombstonesHashTable(newCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.tombstones > 0 || prevState.capacity !== newCap;
        const status = shouldRecord
          ? `Table reconfigured (Capacity = ${newCap}, Max α = ${maxLF}).`
          : `Table capacity set to ${newCap}.`;
        const rec = new core.TraceRecorder(nextState, lpt.emptyLPTMeta(), status);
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
        const prevState = lpt.cloneTableState(getState());
        const ht = new lpt.LinearProbingTombstonesHashTable(prevState.capacity, prevState.maxLoadFactor, prevState);
        if (ht.effectiveLoadFactor() > newLF) {
          const reason = ht.loadFactor() > newLF ? 'load' : 'tombstones';
          const rec = startRecorder(prevState);
          ht.maxLoadFactor = newLF;
          ht.rehash(rec, reason);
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
          const rec = new core.TraceRecorder(nextState, lpt.emptyLPTMeta(), status);
          engine.runOperation(rec.snapshots, {
            nextState,
            instant: true,
            recordHistory: false
          });
        }
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevState = lpt.cloneTableState(getState());
        const baseCap = prevState.capacity;
        const maxLF = prevState.maxLoadFactor;
        const ht = new lpt.LinearProbingTombstonesHashTable(baseCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.tombstones > 0;
        const status = `Table cleared (Cap=${baseCap}, Max α=${maxLF}). Ready.`;
        const rec = new core.TraceRecorder(nextState, lpt.emptyLPTMeta(), status);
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
        title: 'Insert key (remembers first tombstone, checks for duplicates, reuses DEL on null)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Lazily delete key by replacing it with a tombstone (DEL)',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for key skipping tombstones along probe sequence',
        onClick: handleSearch
      });
      const rehashBtn = ui.createBtn({
        label: 'Rehash',
        color: 'violet',
        title: 'Rehash table to purge accumulated tombstones (grows capacity if active α > Max α)',
        onClick: handleRehash
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all active keys (skipping null and DEL slots)',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'lpt-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Populate table with random keys and delete one to show a tombstone',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'linearprobingtombstones', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the hash table and remove all tombstones',
        onClick: handleClear
      });

      const actionControls = [
        insertBtn,
        deleteBtn,
        searchBtn,
        rehashBtn,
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
        rehashBtn,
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
          const hasAnySlot = isEmpty ? (domainState?.tombstones ?? 0) > 0 : true;
          const emptyHint = 'Disabled: the hash table has no active keys.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(searchBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, !hasAnySlot, 'Disabled: the hash table is already empty.');
          ui.setBtnAvailability(rehashBtn, isBusy, !hasAnySlot, 'Disabled: the hash table has no keys or tombstones to rehash.');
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
