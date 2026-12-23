(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const lpd = AlgoStruct.domains.linearprobingdictionary;

  const PRESETS = [
    {
      id: 'cluster',
      name: 'Cluster Sample (5)',
      cap: 11,
      lf: 0.5,
      entries: [['12', 'ant'], ['5', 'fox'], ['18', 'sun'], ['23', 'sky'], ['34', 'cat']]
    },
    {
      id: 'wrap',
      name: 'Wrap-Around (Cap 7)',
      cap: 7,
      lf: 0.75,
      entries: [['6', 'oak'], ['13', 'bee'], ['20', 'owl'], ['27', 'gem'], ['5', 'ram']]
    },
    {
      id: 'rehash',
      name: 'Auto-Rehash (Cap 7)',
      cap: 7,
      lf: 0.5,
      entries: [['10', 'one'], ['17', 'two'], ['24', 'tri'], ['31', 'for'], ['38', 'fiv'], ['45', 'six']]
    },
    {
      id: 'words',
      name: 'String Keys (Cap 11)',
      cap: 11,
      lf: 0.65,
      entries: [['cat', 'miau'], ['dog', 'woof'], ['fox', 'yipp'], ['ant', 'tiny'], ['bee', 'buzz'], ['owl', 'hoot']]
    }
  ];

  const RANDOM_VALUES = ['ant', 'bee', 'cat', 'dog', 'elk', 'fox', 'gem', 'owl', 'ram', 'sky', 'sun', 'yak'];

  function buildInitialLPD() {
    const p0 = PRESETS[0];
    const ht = new lpd.LinearProbingHashDictionary(p0.cap, p0.lf);
    const silent = { emit() {} };
    for (const [k, v] of p0.entries) {
      ht.insert(k, v, silent);
    }
    const initState = ht.getSnapshotData();
    const rec = new core.TraceRecorder(
      initState,
      lpd.emptyLPDMeta(),
      lpd.descriptor.defaultStatus
    );
    return { state: initState, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('linearprobingdictionary', {
    descriptor: lpd.descriptor,
    layoutEngine: lpd.LinearProbingDictLayout,
    sceneCompiler: lpd.LinearProbingDictSceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialLPD,
    undo: {
      instant: false,
      mapNextState: restored => lpd.cloneTableState(restored),
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(
          lpd.cloneTableState(domainState),
          lpd.emptyLPDMeta()
        );
        lpd.emitLPDSnapshot(rec, restored, { text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = lpd.formatStats(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Load & Capacity', value: stats.loadStats },
          { label: 'Clustering & Probes', value: stats.probeStats },
          { label: 'Active Entries', value: stats.entries }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && payload.key !== undefined) {
        toolbarApi?.setEntryValues?.(String(payload.key), String(payload.value ?? ''));
        engine.setStatus(
          `Selected (${payload.key}, ${payload.value}) · ${payload.desc}, probe dist = +${payload.dist}`
        );
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let deleteMode = 'rehashCluster';

      const keyCtrl = ui.createLabeledInput({
        preset: 'hashKey',
        id: 'lpd-key-input',
        placeholder: '12, cat or 10:ant',
        title: 'Key or comma-separated key:value pairs (max 14 chars). Enter = Insert.',
        onEnter: () => handleInsert()
      });

      const valCtrl = ui.createLabeledInput({
        preset: 'shortText',
        id: 'lpd-val-input',
        label: 'Value',
        placeholder: 'e.g. ant',
        title: 'Value string for the key (max 14 chars). Enter = Insert.',
        maxLength: 14,
        onEnter: () => handleInsert()
      });

      const capCtrl = ui.createSelect({
        preset: 'selectCap',
        id: 'lpd-cap-select',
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
        id: 'lpd-lf-select',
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
        id: 'lpd-del-select',
        value: 'rehashCluster',
        options: [
          { value: 'rehashCluster', label: 'Rehash Cluster' },
          { value: 'backward', label: 'Backward Shift' }
        ],
        onChange: v => {
          deleteMode = v;
        }
      });

      const flashError = (input, msg) => {
        input.classList?.add('input-error');
        input.focus?.();
        engine.setStatus(msg);
        setTimeout(() => input.classList?.remove('input-error'), 700);
      };

      const readKey = () =>
        ui.parseShortStringInput(keyCtrl.input, engine, {
          maxLength: 14,
          label: 'key',
          duration: 700,
          emptyMessage: 'Please enter a key first.'
        });

      const parseInsertEntries = () => {
        const rawKey = keyCtrl.input.value.trim();
        const rawVal = valCtrl.input.value.trim();
        if (!rawKey) {
          flashError(keyCtrl.input, 'Enter a key (and Value, or key:value pairs).');
          return null;
        }

        if (rawKey.includes(':') || rawKey.includes('=') || rawKey.includes(',') || rawKey.includes(';')) {
          const tokens = rawKey.split(/[,;]+/).map(s => s.trim()).filter(Boolean);
          const entries = [];
          for (const tok of tokens) {
            const parts = tok.split(/[:=]/).map(s => s.trim());
            const k = parts[0];
            const v = parts[1] || rawVal || 'val';
            if (!k || k.length > 14) {
              flashError(keyCtrl.input, `Invalid key "${k}" (1..14 chars).`);
              return null;
            }
            entries.push([k, v.slice(0, 14)]);
          }
          return entries.length ? entries : null;
        }

        if (rawKey.length > 14) {
          flashError(keyCtrl.input, 'Key must be at most 14 characters.');
          return null;
        }
        return [[rawKey, (rawVal || 'val').slice(0, 14)]];
      };

      const startRecorder = stateData =>
        new core.TraceRecorder(lpd.cloneTableState(stateData), lpd.emptyLPDMeta());

      const handleInsert = () => {
        if (engine.isBusy()) return;
        const entries = parseInsertEntries();
        if (!entries) return;
        const prevState = lpd.cloneTableState(getState());
        const ht = new lpd.LinearProbingHashDictionary(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        let anyChanged = false;
        let lastRes = null;
        for (const [k, v] of entries) {
          lastRes = ht.insert(k, v, rec);
          if (lastRes.changed) anyChanged = true;
        }
        const nextState = ht.getSnapshotData();
        const logText = entries.length === 1
          ? (lastRes?.updated ? `Update(${entries[0][0]}, ${entries[0][1]})` : `Insert(${entries[0][0]}, ${entries[0][1]}) -> [${lastRes?.index}]`)
          : `Insert: ${entries.map(([k, v]) => `(${k}, ${v})`).join(', ')}`;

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
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = lpd.cloneTableState(getState());
        const ht = new lpd.LinearProbingHashDictionary(prevState.capacity, prevState.maxLoadFactor, prevState);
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

      const handleValueOf = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = lpd.cloneTableState(getState());
        const ht = new lpd.LinearProbingHashDictionary(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const result = ht.valueOf(key, rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: result !== null ? `valueOf('${key}') -> '${result}'` : `valueOf('${key}') -> null`
        });
      };

      const handleIsDefinedAt = () => {
        const key = readKey();
        if (!key || engine.isBusy()) return;
        const prevState = lpd.cloneTableState(getState());
        const ht = new lpd.LinearProbingHashDictionary(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const found = ht.isDefinedAt(key, rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `isDefinedAt('${key}') -> ${found}`
        });
      };

      const handleIterate = () => {
        if (engine.isBusy()) return;
        const prevState = lpd.cloneTableState(getState());
        const ht = new lpd.LinearProbingHashDictionary(prevState.capacity, prevState.maxLoadFactor, prevState);
        const rec = startRecorder(prevState);
        const visited = ht.iterate(rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          logText: `Iterate -> [${visited.map(e => `(${e.key}, ${e.value})`).join(', ')}]`
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const prevState = lpd.cloneTableState(getState());
        const baseCap = parseInt(capCtrl.select.value, 10) || 11;
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new lpd.LinearProbingHashDictionary(baseCap, maxLF);
        const rec = new core.TraceRecorder(ht.getSnapshotData(), lpd.emptyLPDMeta(), 'Building random dictionary...');

        const count = Math.max(4, Math.floor(baseCap * maxLF));
        const used = new Set();
        while (used.size < count) {
          used.add(String(Math.floor(Math.random() * 90) + 10));
        }
        const entries = [...used].map((k, idx) => [k, RANDOM_VALUES[idx % RANDOM_VALUES.length]]);
        for (const [k, v] of entries) {
          ht.insert(k, v, rec);
        }

        engine.runOperation(rec.snapshots, {
          nextState: ht.getSnapshotData(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Random fill (${entries.map(([k, v]) => `${k}:${v}`).join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const prevState = lpd.cloneTableState(getState());
        const ht = new lpd.LinearProbingHashDictionary(preset.cap, preset.lf);
        const rec = new core.TraceRecorder(
          ht.getSnapshotData(),
          lpd.emptyLPDMeta(),
          `Loading preset "${preset.name}"...`
        );
        for (const [k, v] of preset.entries) ht.insert(k, v, rec);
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
        const prevState = lpd.cloneTableState(getState());
        const maxLF = parseFloat(lfCtrl.select.value) || 0.5;
        const ht = new lpd.LinearProbingHashDictionary(newCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== newCap;
        const status = shouldRecord
          ? `Dictionary reconfigured (Capacity = ${newCap}, Max α = ${maxLF}).`
          : `Dictionary capacity set to ${newCap}.`;
        const rec = new core.TraceRecorder(nextState, lpd.emptyLPDMeta(), status);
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
        const prevState = lpd.cloneTableState(getState());
        const ht = new lpd.LinearProbingHashDictionary(prevState.capacity, prevState.maxLoadFactor, prevState);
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
          const rec = new core.TraceRecorder(nextState, lpd.emptyLPDMeta(), status);
          engine.runOperation(rec.snapshots, {
            nextState,
            instant: true,
            recordHistory: false
          });
        }
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevState = lpd.cloneTableState(getState());
        const baseCap = prevState.capacity;
        const maxLF = prevState.maxLoadFactor;
        const ht = new lpd.LinearProbingHashDictionary(baseCap, maxLF);
        const nextState = ht.getSnapshotData();
        const shouldRecord = prevState.size > 0 || prevState.capacity !== baseCap;
        const status = `Dictionary cleared (Cap=${baseCap}, Max α=${maxLF}). Ready.`;
        const rec = new core.TraceRecorder(nextState, lpd.emptyLPDMeta(), status);
        engine.runOperation(rec.snapshots, {
          nextState,
          instant: true,
          recordHistory: shouldRecord,
          prevStateForHistory: shouldRecord ? prevState : undefined,
          logText: shouldRecord ? 'Cleared hash dictionary' : undefined
        });
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert or update (key, value) mapping using Linear Probing (rehashes when α > Max α)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete entry for key and repair cluster using selected Delete mode',
        onClick: handleDelete
      });
      const valueOfBtn = ui.createBtn({
        label: 'valueOf',
        color: 'sky',
        title: 'Probe along cluster to return the value mapped to key (or null)',
        onClick: handleValueOf
      });
      const isDefinedAtBtn = ui.createBtn({
        label: 'isDefinedAt',
        color: 'purple',
        title: 'Check via linear probing whether key is defined in the dictionary',
        onClick: handleIsDefinedAt
      });
      const iterateBtn = ui.createBtn({
        label: 'Iterate',
        color: 'teal',
        title: 'Iterate over all active (key, value) entries using index and yielded',
        onClick: handleIterate
      });
      const presetCtrl = ui.createPresetControl({
        id: 'lpd-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Populate dictionary with random entries using selected capacity and Max α',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'linearprobingdictionary', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the hash dictionary',
        onClick: handleClear
      });

      const actionControls = [
        insertBtn,
        deleteBtn,
        valueOfBtn,
        isDefinedAtBtn,
        iterateBtn,
        randomBtn,
        clearBtn,
        capCtrl.select,
        lfCtrl.select,
        delModeCtrl.select
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        keyCtrl.wrapper,
        valCtrl.wrapper,
        insertBtn,
        deleteBtn,
        valueOfBtn,
        isDefinedAtBtn,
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
          keyCtrl.input.value = '';
          valCtrl.input.value = '';
        },
        setInputValue(val) {
          keyCtrl.input.value = val;
        },
        setEntryValues(k, v) {
          keyCtrl.input.value = k;
          valCtrl.input.value = v;
        },
        update({ isBusy, canUndo, domainState }) {
          for (const c of actionControls) c.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !(domainState?.size > 0);
          const emptyHint = 'Disabled: the hash dictionary is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(valueOfBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(isDefinedAtBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the hash dictionary is already empty.');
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
