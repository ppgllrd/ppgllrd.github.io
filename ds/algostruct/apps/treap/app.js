(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const treap = AlgoStruct.domains.treap;

  const createTreapRecorder = (state, text = '') =>
    new core.TraceRecorder(state, treap.emptyTreapMeta(), text, 0, { getLayoutKey: s => s });

  const PRESETS = [
    {
      id: 'balanced',
      name: 'Sample (8)',
      pairs: [
        [30, 22],
        [15, 28],
        [45, 18],
        [10, 44],
        [20, 35],
        [40, 12],
        [55, 19],
        [25, 17]
      ]
    },
    {
      id: 'asc-bubble',
      name: 'Priority Rise Ladder (7)',
      pairs: [
        [10, 65],
        [20, 52],
        [30, 41],
        [40, 30],
        [50, 22],
        [60, 14],
        [70, 5]
      ]
    },
    {
      id: 'desc-rot',
      name: 'Right-Rotation Chain (7)',
      pairs: [
        [70, 60],
        [60, 48],
        [50, 36],
        [40, 27],
        [30, 18],
        [20, 11],
        [10, 4]
      ]
    },
    {
      id: 'zigzag',
      name: 'Zig-Zag Heap (7)',
      pairs: [
        [50, 10],
        [20, 50],
        [80, 45],
        [35, 20],
        [65, 25],
        [10, 60],
        [90, 65]
      ]
    }
  ];

  function buildInitialTreap() {
    const tree = new treap.Treap(null);
    const silent = { emit() {} };
    for (const [v, p] of PRESETS[0].pairs) tree.insert(v, silent, '', p);
    const rec = createTreapRecorder(tree.root, treap.descriptor.defaultStatus);
    return { state: tree.root, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('treap', {
    descriptor: treap.descriptor,
    layoutEngine: treap.TreapLayout,
    sceneCompiler: treap.TreapSceneCompiler,
    initialViewOpts: {
      showPriority: true,
      showHeight: false,
      showNulls: true,
      structView: false
    },
    viewOptionDefs: [
      { key: 'showPriority', label: 'Prio', title: 'Toggle Min-Heap priority badges on nodes', relayout: false },
      { key: 'showHeight', label: 'Height', title: 'Toggle subtree height badges on nodes', relayout: false },
      { key: 'showNulls', label: 'Nulls', title: 'Toggle Null child indicators', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle memory struct layout [Val | Elem | Prio | L | R]', relayout: true }
    ],
    buildInitial: buildInitialTreap,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createTreapRecorder(domainState);
        rec.emit(restored, { meta: treap.emptyTreapMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = treap.TreeUtils.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Treap Invariants', value: stats.valid ? 'Valid (BST + Min-Heap)' : 'Violation' },
          { label: 'Inorder (Sorted Keys)', value: stats.inorder },
          { label: 'Preorder', value: stats.preorder },
          { label: 'Postorder', value: stats.postorder },
          { label: 'Level-order (key, p)', value: stats.level }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.value === 'number') {
        toolbarApi?.setInputValue(String(payload.value));
        engine.setStatus(`Copied key ${payload.value} (priority = ${payload.priority}) into input.`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'treap-value-input',
        onEnter: () => handleInsert()
      });

      const prioCtrl = ui.createLabeledInput({
        preset: 'compactInt',
        id: 'treap-prio-input',
        label: 'Prio:',
        placeholder: 'auto',
        title: 'Optional explicit priority for single insert (smaller rises higher; blank = random 1..99).',
        onEnter: () => handleInsert()
      });

      const parseInputValues = (singleOnly = false, label = 'Search') =>
        ui.parseIntListInput(inputCtrl.input, engine, {
          singleOnly,
          singleMessage: `${label} accepts a single integer.`,
          min: -9999,
          max: 99999,
          duration: 750
        });

      const readOptionalPriority = () => {
        const raw = prioCtrl.input.value.trim();
        if (!raw) return null;
        if (!/^-?\d+$/.test(raw)) {
          engine.flashInvalid(prioCtrl.input, 'Priority must be an integer (or leave blank for random).', 750);
          return undefined;
        }
        return parseInt(raw, 10);
      };

      const handleInsert = () => {
        const values = parseInputValues(false);
        if (!values || engine.isBusy()) return;
        const explicitPrio = values.length === 1 ? readOptionalPriority() : null;
        if (explicitPrio === undefined) return;
        const domainState = getState();
        const tree = new treap.Treap(domainState);
        const recorder = createTreapRecorder(tree.root);
        let lastRes = null;
        for (const v of values) {
          lastRes = tree.insert(v, recorder, values.length > 1 ? `[${v}] ` : '', values.length === 1 ? explicitPrio : null);
        }
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText:
            values.length === 1 && lastRes
              ? `Insert(${values[0]}, p=${lastRes.priority})`
              : `Insert: ${values.join(', ')}`
        });
      };

      const handleDelete = () => {
        const values = parseInputValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new treap.Treap(domainState);
        const recorder = createTreapRecorder(tree.root);
        let anyChanged = false;
        for (const v of values) {
          if (tree.delete(v, recorder, values.length > 1 ? `[${v}] ` : '')) anyChanged = true;
        }
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: anyChanged,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Delete: ${values.join(', ')}`
        });
      };

      const handleSearch = () => {
        const values = parseInputValues(true, 'Search');
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new treap.Treap(domainState);
        const recorder = createTreapRecorder(tree.root);
        tree.search(values[0], recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `Search: ${values[0]}`
        });
      };

      const handleMin = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new treap.Treap(domainState);
        const recorder = createTreapRecorder(tree.root);
        const m = tree.findMin(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          logText: m !== null ? `Min -> ${m}` : undefined
        });
      };

      const handleMax = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new treap.Treap(domainState);
        const recorder = createTreapRecorder(tree.root);
        const m = tree.findMax(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          logText: m !== null ? `Max -> ${m}` : undefined
        });
      };

      const handleInOrder = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new treap.Treap(domainState);
        const recorder = createTreapRecorder(tree.root);
        const seq = tree.inOrderTraversal(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          logText: `InOrder -> [${seq.join(', ')}]`
        });
      };

      const runDemo = (setupPairs, actionFn, setupMsg, logMsg) => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new treap.Treap(null);
        const silent = { emit() {} };
        for (const [v, p] of setupPairs) tree.insert(v, silent, '', p);
        const recorder = createTreapRecorder(tree.root, setupMsg);
        actionFn(tree, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant: false,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: logMsg
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new treap.Treap(null);
        const values = new Set();
        while (values.size < 10) values.add(Math.floor(Math.random() * 99) + 1);
        const arr = [...values];
        const recorder = createTreapRecorder(null);
        for (const v of arr) tree.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random Treap (${arr.join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const tree = new treap.Treap(null);
        const recorder = createTreapRecorder(null, `Loading preset "${preset.name}"...`);
        for (const [v, p] of preset.pairs) tree.insert(v, recorder, `[${v}] `, p);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Preset: ${preset.name}`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        if (domainState !== null) {
          engine.pushHistory(domainState);
          engine.resetView(null, 'Tree cleared. Ready.', 'Cleared Treap');
        } else {
          engine.resetView(null, 'Tree cleared. Ready.');
        }
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert key(s) with optional explicit priority (blank = random); existing keys update in place',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete key(s) by rotating down to a leaf promoting smaller-priority children',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for a key in the Treap',
        onClick: handleSearch
      });
      const minBtn = ui.createBtn({
        label: 'Min',
        color: 'teal',
        title: 'Find minimum key along the left spine',
        onClick: handleMin
      });
      const maxBtn = ui.createBtn({
        label: 'Max',
        color: 'cyan',
        title: 'Find maximum key along the right spine',
        onClick: handleMax
      });
      const inOrderBtn = ui.createBtn({
        label: 'In-Order',
        color: 'indigo',
        title: 'Animate sorted In-Order traversal with sequence ribbon',
        onClick: handleInOrder
      });
      const demoRight = ui.createBtn({
        label: 'Rot Right',
        color: 'purple',
        title: 'Demo: Insert key 10 with low priority p=5 bubbling up via Right Rotations',
        onClick: () =>
          runDemo(
            [[30, 20], [20, 35], [40, 50]],
            (t, r) => t.insert(10, r, '', 5),
            'Setup: [30(p:20), 20(p:35), 40(p:50)]. Next: Insert 10(p:5)',
            'Demo: Bubble-Up Right Rotations'
          )
      });
      const demoLeft = ui.createBtn({
        label: 'Rot Left',
        color: 'purple',
        title: 'Demo: Insert key 40 with low priority p=5 bubbling up via Left Rotations',
        onClick: () =>
          runDemo(
            [[20, 20], [10, 40], [30, 35]],
            (t, r) => t.insert(40, r, '', 5),
            'Setup: [20(p:20), 10(p:40), 30(p:35)]. Next: Insert 40(p:5)',
            'Demo: Bubble-Up Left Rotations'
          )
      });
      const demoDel = ui.createBtn({
        label: 'Del Rot',
        color: 'purple',
        title: 'Demo: Delete root node rotating it down by smaller-priority child',
        onClick: () =>
          runDemo(
            [[30, 10], [15, 25], [45, 18], [10, 50], [20, 40], [40, 35], [55, 48]],
            (t, r) => t.delete(30, r),
            'Setup: Root 30(p:10). Next: Delete 30 (Rotate Down)',
            'Demo: Delete Root Rotate-Down'
          )
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Generate a random 10-node Treap',
        onClick: handleRandom
      });
      const presetCtrl = ui.createPresetControl({
        id: 'treap-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'treap', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the entire Treap',
        onClick: handleClear
      });

      const actionButtons = [
        insertBtn,
        deleteBtn,
        searchBtn,
        minBtn,
        maxBtn,
        inOrderBtn,
        demoRight,
        demoLeft,
        demoDel,
        randomBtn,
        clearBtn
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        inputCtrl.wrapper,
        prioCtrl.wrapper,
        insertBtn,
        deleteBtn,
        searchBtn,
        minBtn,
        maxBtn,
        inOrderBtn,
        ui.createDivider(),
        demoRight,
        demoLeft,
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
          inputCtrl.input.value = '';
          prioCtrl.input.value = '';
        },
        setInputValue(val) {
          inputCtrl.input.value = val;
        },
        update({ isBusy, canUndo, domainState }) {
          for (const b of actionButtons) b.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !domainState;
          const emptyHint = 'Disabled: the tree is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(searchBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(minBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(maxBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(inOrderBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the tree is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
