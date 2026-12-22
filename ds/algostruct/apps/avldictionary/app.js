(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const avldict = AlgoStruct.domains.avldictionary;

  const INITIAL_ENTRIES = [
    [10, 'ant'],
    [30, 'sun'],
    [40,'you'],
    [15, 'sea'],
    [12, 'sky'],
    [20, 'fox'],
    [ 5, 'cat'],
    [ 50 ,'tea'],
    [ 7, 'arm']
  ];

  const PRESETS = [
    { id: 'sample', name: 'Sample (6)', entries: INITIAL_ENTRIES },
    {
      id: 'animals',
      name: 'Animals Alphabet (8)',
      entries: [
        [40, 'dog'],
        [20, 'bat'],
        [60, 'owl'],
        [10, 'ant'],
        [30, 'cat'],
        [5, 'fox'],
        [7, 'yak'],
        [25, 'bee']
      ]
    },
    {
      id: 'ascending',
      name: 'Ascending Rebalance (7)',
      entries: [
        [10, 'one'],
        [20, 'two'],
        [30, 'tri'],
        [40, 'for'],
        [50, 'fiv'],
        [60, 'six'],
        [70, 'sev']
      ]
    },
    {
      id: 'powers10',
      name: 'Zig-Zag Keys (6)',
      entries: [
        [50, 'oak'],
        [10, 'elm'],
        [40, 'ash'],
        [20, 'fir'],
        [35, 'yew'],
        [25, 'fig']
      ]
    }
  ];

  const createRecorder = (state, text = '') =>
    new core.TraceRecorder(state, avldict.emptyAVLDictMeta(), text, 0, { getLayoutKey: s => s });

  function buildInitialAVLDict() {
    const dict = new avldict.AVLDictionary(null);
    const silent = { emit() {} };
    for (const [k, v] of PRESETS[0].entries) dict.insert(k, v, silent);
    const rec = createRecorder(dict.root, avldict.descriptor.defaultStatus);
    return { state: dict.root, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('avldictionary', {
    descriptor: avldict.descriptor,
    layoutEngine: avldict.AVLDictLayout,
    sceneCompiler: avldict.AVLDictSceneCompiler,
    initialViewOpts: {
      structView: false,
      showBalanceFactor: false,
      showNulls: true
    },
    viewOptionDefs: [
      { key: 'showBalanceFactor', label: 'BF', title: 'Toggle Balance Factor badges', relayout: false },
      { key: 'showNulls', label: 'Nulls', title: 'Toggle Null child indicators', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle internal memory implementation view', relayout: true }
    ],
    buildInitial: buildInitialAVLDict,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createRecorder(domainState);
        rec.emit(restored, { meta: avldict.emptyAVLDictMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = avldict.TreeUtils.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'entries() [Inorder]', value: stats.entries },
          { label: 'keys()', value: stats.keys },
          { label: 'values()', value: stats.values },
          { label: 'Level-order', value: stats.level }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.key === 'number') {
        toolbarApi?.setEntryValues?.(String(payload.key), String(payload.value ?? ''));
        const bfStr = payload.bf > 0 ? `+${payload.bf}` : `${payload.bf}`;
        engine.setStatus(
          `Selected (${payload.key}, "${payload.value}") — Height: ${payload.height}, BF: ${bfStr}, Depth: ${payload.depth}, Subtree: ${payload.size}`
        );
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const keyCtrl = ui.createLabeledInput({
        preset: 'dictKeyList',
        id: 'avldict-key-input',
        onEnter: () => handleInsert()
      });

      const valCtrl = ui.createLabeledInput({
        preset: 'shortText',
        id: 'avldict-val-input',
        label: 'Value',
        placeholder: 'e.g. cat',
        title: 'Mapped string value for the key. Enter = Insert.',
        onEnter: () => handleInsert()
      });

      const flashError = (input, msg) => {
        input.classList?.add('input-error');
        input.focus?.();
        engine.setStatus(msg);
        setTimeout(() => input.classList?.remove('input-error'), 850);
      };

      const validateKeyString = str => {
        if (!/^-?\d+$/.test(str)) {
          flashError(keyCtrl.input, `Invalid integer key: "${str}".`);
          return null;
        }
        const num = parseInt(str, 10);
        if (num < -9999 || num > 99999) {
          flashError(keyCtrl.input, 'Keys must be between -9999 and 99999.');
          return null;
        }
        return num;
      };

      const parseInsertEntries = () => {
        const rawKey = keyCtrl.input.value.trim();
        const rawVal = valCtrl.input.value.trim();

        if (!rawKey) {
          flashError(keyCtrl.input, 'Enter an integer key (or key:value pairs).');
          return null;
        }

        if (rawKey.includes(':') || rawKey.includes('=') || rawKey.includes(',') || rawKey.includes(';')) {
          const tokens = rawKey
            .split(/[,;]+/)
            .map(s => s.trim())
            .filter(Boolean);
          const entries = [];
          for (const tok of tokens) {
            const m = tok.match(/^(-?\d+)\s*[:=]\s*(.+)$/);
            if (!m) {
              flashError(keyCtrl.input, `Invalid format "${tok}". Use key:value (e.g. 10:a, 20:b).`);
              return null;
            }
            const k = validateKeyString(m[1]);
            if (k === null) return null;
            const v = m[2].trim();
            if (!v) {
              flashError(keyCtrl.input, `Missing value for key ${k}.`);
              return null;
            }
            entries.push({ key: k, value: v });
          }
          return entries.length ? entries : null;
        }

        const k = validateKeyString(rawKey);
        if (k === null) return null;

        if (!rawVal) {
          flashError(valCtrl.input, `Enter a value for key ${k} (or use ${k}:value format).`);
          return null;
        }

        return [{ key: k, value: rawVal }];
      };

      const parseKeyList = (singleOnly = false) =>
        ui.parseIntListInput(keyCtrl.input, engine, {
          singleOnly,
          singleMessage: 'This query accepts a single integer key.',
          min: -9999,
          max: 99999,
          duration: 750
        });

      const handleInsert = () => {
        if (engine.isBusy()) return;
        const entries = parseInsertEntries();
        if (!entries) return;
        const domainState = getState();
        const dict = new avldict.AVLDictionary(domainState);
        const recorder = createRecorder(dict.root);
        for (const { key, value } of entries) dict.insert(key, value, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: dict.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `insert: ${entries.map(e => `(${e.key}, "${e.value}")`).join(', ')}`
        });
      };

      const handleDelete = () => {
        if (engine.isBusy()) return;
        const keys = parseKeyList(false);
        if (!keys) return;
        const domainState = getState();
        const dict = new avldict.AVLDictionary(domainState);
        const recorder = createRecorder(dict.root);
        for (const k of keys) dict.delete(k, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: dict.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `delete: ${keys.join(', ')}`
        });
      };

      const handleValueOf = () => {
        if (engine.isBusy()) return;
        const keys = parseKeyList(true);
        if (!keys) return;
        const domainState = getState();
        const dict = new avldict.AVLDictionary(domainState);
        const recorder = createRecorder(dict.root);
        const result = dict.valueOf(keys[0], recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: dict.root,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `valueOf(${keys[0]}) → ${result === null ? 'null' : `"${result}"`}`
        });
      };

      const handleIsDefinedAt = () => {
        if (engine.isBusy()) return;
        const keys = parseKeyList(true);
        if (!keys) return;
        const domainState = getState();
        const dict = new avldict.AVLDictionary(domainState);
        const recorder = createRecorder(dict.root);
        const result = dict.isDefinedAt(keys[0], recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: dict.root,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `isDefinedAt(${keys[0]}) → ${result}`
        });
      };

      const handleExtreme = side => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const dict = new avldict.AVLDictionary(domainState);
        const recorder = createRecorder(dict.root);
        const res = dict.findExtreme(side, recorder);
        const opName = side === 'L' ? 'minimum()' : 'maximum()';
        engine.runOperation(recorder.snapshots, {
          nextState: dict.root,
          instant,
          recordHistory: false,
          logText: res ? `${opName} → (${res.key}, "${res.value}")` : `${opName} → empty`
        });
      };

      const runDemo = (setupEntries, actionFn, setupMsg, logMsg) => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const dict = new avldict.AVLDictionary(null);
        const silent = { emit() {} };
        for (const [k, v] of setupEntries) dict.insert(k, v, silent);
        const recorder = createRecorder(dict.root, setupMsg);
        actionFn(dict, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: dict.root,
          instant: false,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: logMsg
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const dict = new avldict.AVLDictionary(null);
        const keySet = new Set();
        while (keySet.size < 10) keySet.add(Math.floor(Math.random() * 99) + 1);
        const shuffledWords = [...avldict.RANDOM_WORDS].sort(() => Math.random() - 0.5);
        const entries = [...keySet].map((key, i) => ({
          key,
          value: shuffledWords[i % shuffledWords.length]
        }));
        const recorder = createRecorder(null);
        for (const { key, value } of entries) dict.insert(key, value, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: dict.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random (${entries.map(e => `${e.key}:${e.value}`).join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const dict = new avldict.AVLDictionary(null);
        const recorder = createRecorder(null, `Loading preset "${preset.name}"...`);
        for (const [key, value] of preset.entries) dict.insert(key, value, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: dict.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Preset: ${preset.name} (${preset.entries.map(([k, v]) => `${k}:${v}`).join(', ')})`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        if (domainState !== null) {
          engine.pushHistory(domainState);
          engine.resetView(null, 'Dictionary cleared. Ready.', 'Cleared dictionary');
        } else {
          engine.resetView(null, 'Dictionary cleared. Ready.');
        }
      };

      const insertBtn = ui.createBtn({
        label: 'insert',
        color: 'emerald',
        title: 'Insert or update (key, value) entry',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'delete',
        color: 'rose',
        title: 'Delete entry or entries by key',
        onClick: handleDelete
      });
      const valueOfBtn = ui.createBtn({
        label: 'valueOf',
        color: 'sky',
        title: 'Look up mapped value for a key',
        onClick: handleValueOf
      });
      const isDefinedBtn = ui.createBtn({
        label: 'isDefinedAt',
        color: 'teal',
        title: 'Check whether a key is defined in the dictionary',
        onClick: handleIsDefinedAt
      });
      const minBtn = ui.createBtn({
        label: 'minimum',
        color: 'indigo',
        title: 'Find entry with minimum key',
        onClick: () => handleExtreme('L')
      });
      const maxBtn = ui.createBtn({
        label: 'maximum',
        color: 'indigo',
        title: 'Find entry with maximum key',
        onClick: () => handleExtreme('R')
      });

      const demoLL = ui.createBtn({
        label: 'Right',
        color: 'purple',
        title: 'Demo: Right Rotation (LL Line)',
        onClick: () =>
          runDemo(
            [
              [30, 'sun'],
              [20, 'sea']
            ],
            (d, r) => d.insert(10, 'sky', r),
            'Setup: (30,"sun") -> (20,"sea"). Next: insert(10,"sky") [LL Case -> Right Rotation]',
            'Demo: Right Rotation (LL)'
          )
      });
      const demoLR = ui.createBtn({
        label: 'Left-Right',
        color: 'purple',
        title: 'Demo: Double Left-Right Rotation (LR Zig-Zag)',
        onClick: () =>
          runDemo(
            [
              [30, 'sun'],
              [10, 'sky']
            ],
            (d, r) => d.insert(20, 'sea', r),
            'Setup: (30,"sun") -> (10,"sky"). Next: insert(20,"sea") [LR Case -> Double Rotation]',
            'Demo: Left-Right Rotation (LR)'
          )
      });
      const demoRR = ui.createBtn({
        label: 'Left',
        color: 'purple',
        title: 'Demo: Left Rotation (RR Line)',
        onClick: () =>
          runDemo(
            [
              [10, 'sky'],
              [20, 'sea']
            ],
            (d, r) => d.insert(30, 'sun', r),
            'Setup: (10,"sky") -> (20,"sea"). Next: insert(30,"sun") [RR Case -> Left Rotation]',
            'Demo: Left Rotation (RR)'
          )
      });
      const demoRL = ui.createBtn({
        label: 'Right-Left',
        color: 'purple',
        title: 'Demo: Double Right-Left Rotation (RL Zig-Zag)',
        onClick: () =>
          runDemo(
            [
              [10, 'sky'],
              [30, 'sun']
            ],
            (d, r) => d.insert(20, 'sea', r),
            'Setup: (10,"sky") -> (30,"sun"). Next: insert(20,"sea") [RL Case -> Double Rotation]',
            'Demo: Right-Left Rotation (RL)'
          )
      });
      const demoDel = ui.createBtn({
        label: 'Del Rot',
        color: 'purple',
        title: 'Demo: Deletion triggering rotation',
        onClick: () =>
          runDemo(
            [
              [20, 'sea'],
              [10, 'sky'],
              [30, 'sun'],
              [40, 'fox']
            ],
            (d, r) => d.delete(10, r),
            'Setup: 20:sea, 10:sky, 30:sun, 40:fox. Next: delete(10) [Triggers Left Rotation at 20]',
            'Demo: Delete triggering rotation'
          )
      });

      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Generate random 10-entry AVLDictionary',
        onClick: handleRandom
      });
      const presetCtrl = ui.createPresetControl({
        id: 'avldict-preset-select',
        presets: PRESETS,
        initialValue: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'avldictionary', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the dictionary',
        onClick: handleClear
      });

      const actionButtons = [
        insertBtn,
        deleteBtn,
        valueOfBtn,
        isDefinedBtn,
        minBtn,
        maxBtn,
        demoLL,
        demoLR,
        demoRR,
        demoRL,
        demoDel,
        randomBtn,
        clearBtn
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        keyCtrl.wrapper,
        valCtrl.wrapper,
        insertBtn,
        deleteBtn,
        valueOfBtn,
        isDefinedBtn,
        minBtn,
        maxBtn,
        ui.createDivider(),
        demoLL,
        demoLR,
        demoRR,
        demoRL,
        demoDel,
        ui.createDivider(),
        presetCtrl.wrapper,
        randomBtn,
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
        setEntryValues(key, val) {
          keyCtrl.input.value = key;
          valCtrl.input.value = val;
        },
        update({ isBusy, canUndo, domainState }) {
          for (const b of actionButtons) b.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !domainState;
          const emptyHint = 'Disabled: the dictionary is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(valueOfBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(isDefinedBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(minBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(maxBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the dictionary is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
