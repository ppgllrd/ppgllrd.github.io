(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const lps = AlgoStruct.domains.linearprobingset;

  const PRESETS = [
    { id: 'cluster', name: 'Cluster Sample {5, 12, 18, 23, 34}', cap: 11, lf: 0.5, elems: ['12', '5', '18', '23', '34'] },
    { id: 'wrap', name: 'Wrap-Around (Cap 7)', cap: 7, lf: 0.75, elems: ['6', '13', '20', '27', '5'] },
    { id: 'rehash', name: 'Auto-Rehash (Cap 7)', cap: 7, lf: 0.5, elems: ['10', '17', '24', '31', '38', '45'] },
    { id: 'words', name: 'String Elements (Cap 11)', cap: 11, lf: 0.65, elems: ['cat', 'dog', 'fox', 'ant', 'bee', 'owl'] }
  ];

  function buildInitialLPS() {
    const p0 = PRESETS[0];
    const ht = new lps.LinearProbingHashSet(p0.cap, p0.lf);
    const silent = { emit() {} };
    for (const k of p0.elems) {
      ht.insert(k, silent);
    }
    const initState = ht.getSnapshotData();
    const rec = new core.TraceRecorder(
      initState,
      lps.emptyLPSMeta(),
      lps.descriptor.defaultStatus
    );
    return { state: initState, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('linearprobingset', {
    descriptor: lps.descriptor,
    layoutEngine: lps.LinearProbingSetLayout,
    sceneCompiler: lps.LinearProbingSetSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialLPS,
    undo: {
      instant: false,
      mapNextState: restored => lps.cloneTableState(restored),
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(
          lps.cloneTableState(domainState),
          lps.emptyLPSMeta()
        );
        lps.emitLPSSnapshot(rec, restored, { text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = lps.formatStats(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Load & Capacity', value: stats.loadStats },
          { label: 'Clustering & Probes', value: stats.probeStats },
          { label: 'Set Elements', value: stats.elements }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && payload.elem !== undefined) {
        toolbarApi?.setInputValue(String(payload.elem));
        engine.setStatus(`Selected '${payload.elem}' (${payload.desc}, probe dist = +${payload.dist}).`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let deleteMode = 'rehashCluster';

      const inputCtrl = ui.createLabeledInput({
        preset: 'hashKey',
        id: 'lps-elem-input',
        label: 'Value',
        placeholder: 'e.g. 42 or 12, 5, 18',
        title: 'Element or comma-separated elements (max 14 chars). Enter = Insert.',
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createSelect({
        preset: 'selectCap',
        id: 'lps-cap-select',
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
        id: 'lps-lf-select',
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
        id: 'lps-del-select',
        value: 'rehashCluster',
        options: [
          { value: 'rehashCluster', label: 'Rehash Cluster' },
          { value: 'backward', label: 'Backward Shift' }
        ],
        onChange: v => {
          deleteMode = v;
        }
      });

      const flashError = msg => {
        inputCtrl.input.classList?.add('input-error');
        inputCtrl.input.focus?.();
        engine.setStatus(msg);
        setTimeout(() => inputCtrl.input.classList?.remove('input-error'), 700);
      };

      const readSingleElem = () =>
        ui.parseShortStringInput(inputCtrl.input, engine, {
          maxLength: 14,
          label: 'element',
          duration: 700,
          emptyMessage: 'Please enter an element first.'
        });

      const readElemList = () => {
        const raw = inputCtrl.input.value.trim();
        if (!raw) {
          flashError('Please enter an element (or comma-separated list).');
          return null;
        }
        if (raw.includes(',') || raw.includes(';')) {
          const items = raw.split(/[,;]+/).map(s => s.trim()).filter(Boolean);
          if (!items.length || items.some(x => x.length > 14)) {
            flashError('Each element must be 1..14 characters.');
            return null;
          }
          return items;
        }
        if (raw.length > 14) {
          flashError('Element must be at most 14 characters.');
          return null;
        }
        return [raw];
      };

      const startRecorder = stateData =>
        new core.TraceRecorder(lps.cloneTableState(stateData), lps.emptyLPSMeta());

      const handleInsert = () => {
        const elems = readElemList();
        if (!elems || engine.isBusy()) return;
        const prevState = lps.cloneTableState(getState());
        const ht = new lps.LinearProbingHashSet(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        let anyChanged = false;
        let lastRes = null;
        for (const el of elems) {
          lastRes = ht.insert(el, rec);
          if (lastRes.changed) anyChanged = true;
        }
        const nextState = ht.getSnapshotData();
        const logText = elems.length === 1
          ? (lastRes?.updated ? `Update('${elems[0]}')` : `Insert('${elems[0]}') -> [${lastRes?.index}]`)
          : `Insert: {${elems.join(', ')}}`;

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: anyChanged,
          prevStateForHistory: anyChanged ? prevState : undefined,
          clearInputsOnSuccess: true,
          logText
        });
      };

      const handleDelete = () => {
        const elems = readElemList();
        if (!elems || engine.isBusy()) return;
        const prevState = lps.cloneTableState(getState());
        const ht = new lps.LinearProbingHashSet(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        let anyChanged = false;
        for (const el of elems) {
          if (ht.delete(el, rec, deleteMode)) anyChanged = true;
        }
        const nextState = ht.getSnapshotData();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: anyChanged,
          prevStateForHistory: anyChanged ? prevState : undefined,
          clearInputsOnSuccess: true,
          logText: anyChanged
            ? `Delete('${elems.join(', ')}') [${deleteMode === 'backward' ? 'Shift' : 'Rehash'}]`
            : undefined
        });
      };

      const handleContains = () => {
        const elem = readSingleElem();
        if (!elem || engine.isBusy()) return;
        const prevState = lps.cloneTableState(getState());
        const ht = new lps.LinearProbingHashSet(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const found = ht.contains(elem, rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `Contains('${elem}') -> ${found}`
        });
      };

      const handleIterate = () => {
        if (engine.isBusy()) return;
        const prevState = lps.cloneTableState(getState());
        const ht = new lps.LinearProbingHashSet(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const visited = ht.iterate(rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          logText: `Iterate -> {${visited.join(', ')}}`
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const prevState = lps.cloneTableState(getState());
        const baseCap = parseInt(capCtrl.select.value, 10) || 11;
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new lps.LinearProbingHashSet(baseCap, maxLF);
        const rec = new core.TraceRecorder(ht.getSnapshotData(), lps.emptyLPSMeta(), 'Building random hash set...');

        const count = Math.max(4, Math.floor(baseCap * maxLF));
        const used = new Set();
        while (used.size < count) {
          used.add(String(Math.floor(Math.random() * 90) + 10));
        }
        const elems = [...used];
        for (const k of elems) {
          ht.insert(k, rec);
        }

        engine.runOperation(rec.snapshots, {
          nextState: ht.getSnapshotData(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Random set {${elems.join(', ')}}`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const prevState = lps.cloneTableState(getState());
        const ht = new lps.LinearProbingHashSet(preset.cap, preset.lf);
        const rec = new core.TraceRecorder(
          ht.getSnapshotData(),
          lps.emptyLPSMeta(),
          `Loading preset "${preset.name}"...`
        );
        for (const k of preset.elems) ht.insert(k, rec);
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
        const prevState = lps.cloneTableState(getState());
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new lps.LinearProbingHashSet(newCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== newCap;
        const status = shouldRecord
          ? `Set reconfigured (Capacity = ${newCap}, Max α = ${maxLF}).`
          : `Set capacity set to ${newCap}.`;
        const rec = new core.TraceRecorder(nextState, lps.emptyLPSMeta(), status);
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
        const prevState = lps.cloneTableState(getState());
        const ht = new lps.LinearProbingHashSet(prevState.capacity, prevState.maxLoadFactor, prevState);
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
          const rec = new core.TraceRecorder(nextState, lps.emptyLPSMeta(), status);
          engine.runOperation(rec.snapshots, {
            nextState,
            instant: true,
            recordHistory: false
          });
        }
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevState = lps.cloneTableState(getState());
        const baseCap = prevState.capacity;
        const maxLF = prevState.maxLoadFactor;
        const ht = new lps.LinearProbingHashSet(baseCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== baseCap;
        const status = `Hash set cleared (Cap=${baseCap}, Max α=${maxLF}). Ready.`;
        const rec = new core.TraceRecorder(nextState, lps.emptyLPSMeta(), status);
        engine.runOperation(rec.snapshots, {
          nextState,
          instant: true,
          recordHistory: shouldRecord,
          prevStateForHistory: shouldRecord ? prevState : undefined,
          logText: shouldRecord ? 'Cleared hash set' : undefined
        });
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert element(s) into the set using Linear Probing (duplicates update in place; rehashes when α > Max α)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete element from set and repair cluster using selected Delete mode',
        onClick: handleDelete
      });
      const containsBtn = ui.createBtn({
        label: 'Contains',
        color: 'sky',
        title: 'Check via linear probing whether element belongs to the set',
        onClick: handleContains
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all elements in the set using index and yielded',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'lps-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Populate set with random unique elements using selected capacity and Max α',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'linearprobingset', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the hash set',
        onClick: handleClear
      });

      const actionControls = [
        insertBtn,
        deleteBtn,
        containsBtn,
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
        containsBtn,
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
          const emptyHint = 'Disabled: the hash set is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(containsBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the hash set is already empty.');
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
