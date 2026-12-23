(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const lpb = AlgoStruct.domains.linearprobingbag;

  const PRESETS = [
    {
      id: 'cluster',
      name: 'Bag Sample (7 elements, 4 distinct)',
      cap: 11,
      lf: 0.5,
      elems: ['12', '12', '5', '18', '18', '18', '23']
    },
    {
      id: 'wrap',
      name: 'Wrap-Around Cluster (Cap 7)',
      cap: 7,
      lf: 0.75,
      elems: ['6', '13', '6', '20', '13', '27', '5']
    },
    {
      id: 'rehash',
      name: 'Auto-Rehash on Distinct (Cap 7)',
      cap: 7,
      lf: 0.5,
      elems: ['10', '10', '17', '24', '31', '38']
    },
    {
      id: 'words',
      name: 'Word Bag (Cap 11)',
      cap: 11,
      lf: 0.65,
      elems: ['cat', 'dog', 'cat', 'fox', 'ant', 'cat', 'dog']
    }
  ];

  function buildInitialLPB() {
    const p0 = PRESETS[0];
    const ht = new lpb.LinearProbingHashBag(p0.cap, p0.lf);
    const silent = { emit() {} };
    for (const el of p0.elems) {
      ht.insert(el, silent);
    }
    const initState = ht.getSnapshotData();
    const rec = new core.TraceRecorder(
      initState,
      lpb.emptyLPBMeta(),
      lpb.descriptor.defaultStatus
    );
    return { state: initState, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('linearprobingbag', {
    descriptor: lpb.descriptor,
    layoutEngine: lpb.LinearProbingBagLayout,
    sceneCompiler: lpb.LinearProbingBagSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialLPB,
    undo: {
      instant: false,
      mapNextState: restored => lpb.cloneTableState(restored),
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(
          lpb.cloneTableState(domainState),
          lpb.emptyLPBMeta()
        );
        lpb.emitLPBSnapshot(rec, restored, { text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = lpb.formatStats(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Load & Distinct', value: stats.loadStats },
          { label: 'Clustering & Probes', value: stats.probeStats },
          { label: 'Bag Entries', value: stats.entries }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && payload.elem !== undefined) {
        toolbarApi?.setInputValue(String(payload.elem));
        engine.setStatus(
          `Selected '${payload.elem}' (×${payload.count}) · ${payload.desc}, probe dist = +${payload.dist}`
        );
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let deleteMode = 'rehashCluster';

      const inputCtrl = ui.createLabeledInput({
        preset: 'hashKey',
        id: 'lpb-elem-input',
        label: 'Value',
        placeholder: 'e.g. 12 or 10, 10, cat',
        title: 'Element or comma-separated elements (duplicates allowed, max 14 chars). Enter = Insert.',
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createSelect({
        preset: 'selectCap',
        id: 'lpb-cap-select',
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
        id: 'lpb-lf-select',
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
        id: 'lpb-del-select',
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
        new core.TraceRecorder(lpb.cloneTableState(stateData), lpb.emptyLPBMeta());

      const handleInsert = () => {
        const elems = readElemList();
        if (!elems || engine.isBusy()) return;
        const prevState = lpb.cloneTableState(getState());
        const ht = new lpb.LinearProbingHashBag(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        let lastRes = null;
        for (const el of elems) {
          lastRes = ht.insert(el, rec);
        }
        const nextState = ht.getSnapshotData();
        const logText = elems.length === 1
          ? `Insert('${elems[0]}') -> ×${lastRes?.count} [${lastRes?.index}]`
          : `Insert: [${elems.join(', ')}]`;

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          clearInputsOnSuccess: true,
          logText
        });
      };

      const handleDelete = () => {
        const elems = readElemList();
        if (!elems || engine.isBusy()) return;
        const prevState = lpb.cloneTableState(getState());
        const ht = new lpb.LinearProbingHashBag(prevState.capacity, prevState.maxLoadFactor, prevState);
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

      const handleOccurrences = () => {
        const elem = readSingleElem();
        if (!elem || engine.isBusy()) return;
        const prevState = lpb.cloneTableState(getState());
        const ht = new lpb.LinearProbingHashBag(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const count = ht.occurrences(elem, rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `Occurrences('${elem}') -> ${count}`
        });
      };

      const handleIterate = () => {
        if (engine.isBusy()) return;
        const prevState = lpb.cloneTableState(getState());
        const ht = new lpb.LinearProbingHashBag(prevState.capacity, prevState.maxLoadFactor, prevState);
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
        const prevState = lpb.cloneTableState(getState());
        const baseCap = parseInt(capCtrl.select.value, 10) || 11;
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new lpb.LinearProbingHashBag(baseCap, maxLF);
        const rec = new core.TraceRecorder(ht.getSnapshotData(), lpb.emptyLPBMeta(), 'Building random hash bag...');

        const distinctTarget = Math.max(3, Math.floor(baseCap * maxLF));
        const used = [];
        const seen = new Set();
        while (seen.size < distinctTarget) {
          const val = String(Math.floor(Math.random() * 90) + 10);
          if (!seen.has(val)) {
            seen.add(val);
            used.push(val);
          }
        }
        const stream = [];
        for (const val of used) {
          const copies = 1 + Math.floor(Math.random() * 3);
          for (let c = 0; c < copies; c++) stream.push(val);
        }
        for (const el of stream) {
          ht.insert(el, rec);
        }

        engine.runOperation(rec.snapshots, {
          nextState: ht.getSnapshotData(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Random bag (${used.length} distinct, ${stream.length} total)`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const prevState = lpb.cloneTableState(getState());
        const ht = new lpb.LinearProbingHashBag(preset.cap, preset.lf);
        const rec = new core.TraceRecorder(
          ht.getSnapshotData(),
          lpb.emptyLPBMeta(),
          `Loading preset "${preset.name}"...`
        );
        for (const el of preset.elems) ht.insert(el, rec);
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
        const prevState = lpb.cloneTableState(getState());
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new lpb.LinearProbingHashBag(newCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== newCap;
        const status = shouldRecord
          ? `Bag reconfigured (Capacity = ${newCap}, Max α = ${maxLF}).`
          : `Bag capacity set to ${newCap}.`;
        const rec = new core.TraceRecorder(nextState, lpb.emptyLPBMeta(), status);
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
        const prevState = lpb.cloneTableState(getState());
        const ht = new lpb.LinearProbingHashBag(prevState.capacity, prevState.maxLoadFactor, prevState);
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
          const rec = new core.TraceRecorder(nextState, lpb.emptyLPBMeta(), status);
          engine.runOperation(rec.snapshots, {
            nextState,
            instant: true,
            recordHistory: false
          });
        }
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevState = lpb.cloneTableState(getState());
        const baseCap = prevState.capacity;
        const maxLF = prevState.maxLoadFactor;
        const ht = new lpb.LinearProbingHashBag(baseCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== baseCap;
        const status = `Hash bag cleared (Cap=${baseCap}, Max α=${maxLF}). Ready.`;
        const rec = new core.TraceRecorder(nextState, lpb.emptyLPBMeta(), status);
        engine.runOperation(rec.snapshots, {
          nextState,
          instant: true,
          recordHistory: shouldRecord,
          prevStateForHistory: shouldRecord ? prevState : undefined,
          logText: shouldRecord ? 'Cleared hash bag' : undefined
        });
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert element(s) into the bag using Linear Probing (increments count if present; rehashes distinct slots when α > Max α)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Remove one occurrence of element (decrements count or repairs cluster on last copy)',
        onClick: handleDelete
      });
      const occurrencesBtn = ui.createBtn({
        label: 'Occurrences',
        color: 'sky',
        title: 'Probe along cluster to return the multiplicity count of element (or 0)',
        onClick: handleOccurrences
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all elements in the bag, yielding each copy count times',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'lpb-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Populate bag with random elements and multiplicities using selected capacity and Max α',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'linearprobingbag', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the hash bag',
        onClick: handleClear
      });

      const actionControls = [
        insertBtn,
        deleteBtn,
        occurrencesBtn,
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
        occurrencesBtn,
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
          const emptyHint = 'Disabled: the hash bag is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(occurrencesBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the hash bag is already empty.');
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
