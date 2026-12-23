(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const avl = AlgoStruct.domains.avl;

  const createAVLRecorder = (state, text = '') =>
    new core.TraceRecorder(state, avl.emptyAVLMeta(), text, 0, { getLayoutKey: s => s });

  const PRESETS = [
    { id: 'sample', name: 'Sample (8)', values: [30, 15, 45, 10, 5, 50, 25, 20] },
    { id: 'fibonacci', name: 'Fibonacci AVL (8)', values: [1, 2, 3, 5, 8, 13, 21, 34] },
    { id: 'ascending', name: 'Sorted Ascending (8)', values: [10, 20, 30, 40, 50, 60, 70, 80] },
    { id: 'descending', name: 'Sorted Descending (8)', values: [80,70,60,50,40,30,20,10] },
    { id: 'zigzag', name: 'Zig-Zag Rotations (7)', values: [50, 10, 40, 20, 35, 25, 30] }
  ];

  function buildInitialAVL() {
    const tree = new avl.AVLTree(null);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) tree.insert(v, silent);
    const rec = createAVLRecorder(tree.root, avl.descriptor.defaultStatus);
    return { state: tree.root, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('avl', {
    descriptor: avl.descriptor,
    layoutEngine: avl.AVLLayout,
    sceneCompiler: avl.AVLSceneCompiler,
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
    buildInitial: buildInitialAVL,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createAVLRecorder(domainState);
        rec.emit(restored, { meta: avl.emptyAVLMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = avl.TreeUtils.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Inorder (Sorted)', value: stats.inorder },
          { label: 'Preorder', value: stats.preorder },
          { label: 'Postorder', value: stats.postorder },
          { label: 'Level-order (BFS)', value: stats.level }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.value === 'number') {
        toolbarApi?.setInputValue(String(payload.value));
        engine.setStatus(`Copied node value ${payload.value} into input.`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'avl-value-input',
        onEnter: () => handleInsert()
      });

      const parseInputValues = (singleOnly = false) =>
        ui.parseIntListInput(inputCtrl.input, engine, {
          singleOnly,
          singleMessage: 'Search accepts a single integer.',
          min: -9999,
          max: 99999,
          duration: 750
        });

      const handleInsert = () => {
        const values = parseInputValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new avl.AVLTree(domainState);
        const recorder = createAVLRecorder(tree.root);
        for (const v of values) tree.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Insert: ${values.join(', ')}`
        });
      };

      const handleDelete = () => {
        const values = parseInputValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new avl.AVLTree(domainState);
        const recorder = createAVLRecorder(tree.root);
        for (const v of values) tree.delete(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Delete: ${values.join(', ')}`
        });
      };

      const handleSearch = () => {
        const values = parseInputValues(true);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new avl.AVLTree(domainState);
        const recorder = createAVLRecorder(tree.root);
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
        const tree = new avl.AVLTree(domainState);
        const recorder = createAVLRecorder(tree.root);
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
        const tree = new avl.AVLTree(domainState);
        const recorder = createAVLRecorder(tree.root);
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
        const tree = new avl.AVLTree(domainState);
        const recorder = createAVLRecorder(tree.root);
        const seq = tree.inOrderIterator(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          logText: `InOrder -> [${seq.join(', ')}]`
        });
      };

      const runDemo = (setupValues, actionFn, setupMsg, logMsg) => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new avl.AVLTree(null);
        const silent = { emit() {} };
        for (const v of setupValues) tree.insert(v, silent);
        const recorder = createAVLRecorder(tree.root, setupMsg);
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
        const tree = new avl.AVLTree(null);
        const values = new Set();
        while (values.size < 12) values.add(Math.floor(Math.random() * 99) + 1);
        const arr = [...values];
        const recorder = createAVLRecorder(null);
        for (const v of arr) tree.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random tree (${arr.join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const tree = new avl.AVLTree(null);
        const recorder = createAVLRecorder(null, `Loading preset "${preset.name}"...`);
        for (const v of preset.values) tree.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Preset: ${preset.name} (${preset.values.join(', ')})`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        if (domainState !== null) {
          engine.pushHistory(domainState);
          engine.resetView(null, 'Tree cleared. Ready.', 'Cleared tree');
        } else {
          engine.resetView(null, 'Tree cleared. Ready.');
        }
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert integer value(s) into the AVL tree',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete integer value(s) from the AVL tree',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for a value in the AVL tree',
        onClick: handleSearch
      });
      const minBtn = ui.createBtn({
        label: 'Min',
        color: 'cyan',
        title: 'Find minimum key by following left pointers',
        onClick: handleMin
      });
      const maxBtn = ui.createBtn({
        label: 'Max',
        color: 'cyan',
        title: 'Find maximum key by following right pointers',
        onClick: handleMax
      });
      const inOrderBtn = ui.createBtn({
        label: 'InOrder',
        color: 'purple',
        title: 'Animate In-Order iterator with sorted sequence ribbon',
        onClick: handleInOrder
      });
      const demoLL = ui.createBtn({
        label: 'Right',
        color: 'purple',
        title: 'Demo: Left-Left case triggering a single Right Rotation',
        onClick: () =>
          runDemo(
            [30, 20],
            (t, r) => t.insert(10, r),
            'Setup: 30 -> 20. Next: Insert 10 (LL Case -> Right Rotation)',
            'Demo: Right Rotation (LL)'
          )
      });
      const demoLR = ui.createBtn({
        label: 'Left-Right',
        color: 'purple',
        title: 'Demo: Left-Right case triggering a Double Rotation',
        onClick: () =>
          runDemo(
            [30, 10],
            (t, r) => t.insert(20, r),
            'Setup: 30 -> 10. Next: Insert 20 (LR Case -> Double Rotation)',
            'Demo: Left-Right Rotation (LR)'
          )
      });
      const demoRR = ui.createBtn({
        label: 'Left',
        color: 'purple',
        title: 'Demo: Right-Right case triggering a single Left Rotation',
        onClick: () =>
          runDemo(
            [10, 20],
            (t, r) => t.insert(30, r),
            'Setup: 10 -> 20. Next: Insert 30 (RR Case -> Left Rotation)',
            'Demo: Left Rotation (RR)'
          )
      });
      const demoRL = ui.createBtn({
        label: 'Right-Left',
        color: 'purple',
        title: 'Demo: Right-Left case triggering a Double Rotation',
        onClick: () =>
          runDemo(
            [10, 30],
            (t, r) => t.insert(20, r),
            'Setup: 10 -> 30. Next: Insert 20 (RL Case -> Double Rotation)',
            'Demo: Right-Left Rotation (RL)'
          )
      });
      const demoDel = ui.createBtn({
        label: 'Del Rot',
        color: 'purple',
        title: 'Demo: Delete node triggering an ancestor rotation',
        onClick: () =>
          runDemo(
            [20, 10, 30, 40],
            (t, r) => t.delete(10, r),
            'Setup: [20, 10, 30, 40]. Next: Delete 10 (Triggers Left Rotation at 20)',
            'Demo: Delete triggering rotation'
          )
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Generate a random 12-node AVL tree',
        onClick: handleRandom
      });
      const presetCtrl = ui.createPresetControl({
        id: 'avl-preset-select',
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
      const undoBtn = ui.createUndoButton({ appId: 'avl', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the entire AVL tree',
        onClick: handleClear
      });

      const actionButtons = [insertBtn, deleteBtn, searchBtn, minBtn, maxBtn, inOrderBtn, demoLL, demoLR, demoRR, demoRL, /* demoDel */ randomBtn, clearBtn];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        inputCtrl.wrapper,
        insertBtn,
        deleteBtn,
        searchBtn,
        ui.createDivider(),
        minBtn,
        maxBtn,
        inOrderBtn,
        ui.createDivider(),
        demoLL,
        demoLR,
        demoRR,
        demoRL,
        /* demoDel */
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
