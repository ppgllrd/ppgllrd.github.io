(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const rbtree = AlgoStruct.domains.rbtree;

  const createRBRecorder = (state, text = '') =>
    new core.TraceRecorder(state, rbtree.emptyRBMeta(), text, 0, { getLayoutKey: s => s });

  const PRESETS = [
    { id: 'sample', name: 'Sample (12)', values: [20, 15,30,10,8,12,25,35, 2,9,7,6] },
    { id: 'ascending', name: 'Ascending (9)', values: [10, 20, 30, 40, 50, 60, 70, 80, 90] },
    { id: 'descending', name: 'Descending (9)', values: [90, 80, 70, 60, 50, 40, 30, 20, 10] },
    { id: 'wide', name: 'Wide Balanced (11)', values: [50, 25, 75, 12, 37, 62, 87, 6, 18, 31, 43] }
  ];

  function buildInitialRB() {
    const tree = new rbtree.RBTree(null);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) tree.insert(v, silent);
    const rec = createRBRecorder(tree.root, rbtree.descriptor.defaultStatus);
    return { state: tree.root, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('rbtree', {
    descriptor: rbtree.descriptor,
    layoutEngine: rbtree.RBLayout,
    sceneCompiler: rbtree.RBSceneCompiler,
    initialViewOpts: {
      showColorBadges: true,
      showBlackHeight: false,
      showNulls: true,
      structView: false
    },
    viewOptionDefs: [
      { key: 'showColorBadges', label: 'R/B', title: 'Toggle Red/Black color badges on nodes', relayout: false },
      { key: 'showBlackHeight', label: 'BH', title: 'Toggle Black-Height badges on nodes', relayout: false },
      { key: 'showNulls', label: 'Nulls', title: 'Toggle Null (NIL) child indicators', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle memory struct layout [Val | Elem | R/B | L | R]', relayout: true }
    ],
    buildInitial: buildInitialRB,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createRBRecorder(domainState);
        rec.emit(restored, { meta: rbtree.emptyRBMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = rbtree.TreeUtils.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'RB Invariants', value: stats.valid ? `Valid (BH = ${stats.blackHeight})` : 'Violation' },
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
        id: 'rbtree-value-input',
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

      const handleInsert = () => {
        const values = parseInputValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new rbtree.RBTree(domainState);
        const recorder = createRBRecorder(tree.root);
        for (const v of values) tree.insert(v, recorder, values.length > 1 ? `[${v}] ` : '');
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
        const tree = new rbtree.RBTree(domainState);
        const recorder = createRBRecorder(tree.root);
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
        const tree = new rbtree.RBTree(domainState);
        const recorder = createRBRecorder(tree.root);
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
        const tree = new rbtree.RBTree(domainState);
        const recorder = createRBRecorder(tree.root);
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
        const tree = new rbtree.RBTree(domainState);
        const recorder = createRBRecorder(tree.root);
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
        const tree = new rbtree.RBTree(domainState);
        const recorder = createRBRecorder(tree.root);
        const seq = tree.inOrderTraversal(recorder);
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
        const tree = new rbtree.RBTree(null);
        const silent = { emit() {} };
        for (const v of setupValues) tree.insert(v, silent);
        const recorder = createRBRecorder(tree.root, setupMsg);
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
        const tree = new rbtree.RBTree(null);
        const values = new Set();
        while (values.size < 12) values.add(Math.floor(Math.random() * 99) + 1);
        const arr = [...values];
        const recorder = createRBRecorder(null);
        for (const v of arr) tree.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random Red-Black Tree (${arr.join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const tree = new rbtree.RBTree(null);
        const recorder = createRBRecorder(null, `Loading preset "${preset.name}"...`);
        for (const v of preset.values) tree.insert(v, recorder, `[${v}] `);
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
          engine.resetView(null, 'Tree cleared. Ready.', 'Cleared Red-Black Tree');
        } else {
          engine.resetView(null, 'Tree cleared. Ready.');
        }
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert integer value(s); duplicates update the existing node in place',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete integer value(s) from the Red-Black tree',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for a value in the Red-Black tree',
        onClick: handleSearch
      });
      const minBtn = ui.createBtn({
        label: 'Min',
        color: 'teal',
        title: 'Find minimum value along the left spine',
        onClick: handleMin
      });
      const maxBtn = ui.createBtn({
        label: 'Max',
        color: 'cyan',
        title: 'Find maximum value along the right spine',
        onClick: handleMax
      });
      const inOrderBtn = ui.createBtn({
        label: 'In-Order',
        color: 'indigo',
        title: 'Animate sorted In-Order traversal with sequence ribbon',
        onClick: handleInOrder
      });
      const demoRecolor = ui.createBtn({
        label: 'Recolor',
        color: 'purple',
        title: 'Demo: Red Uncle (Case 1) triggering recoloring',
        onClick: () =>
          runDemo(
            [20, 10, 30],
            (t, r) => t.insert(5, r),
            'Setup: [20, 10, 30]. Next: Insert 5 (Red Uncle → Recolor)',
            'Demo: Red Uncle Recolor'
          )
      });
      const demoLL = ui.createBtn({
        label: 'Right',
        color: 'purple',
        title: 'Demo: Left-Left Black Uncle triggering a Right Rotation',
        onClick: () =>
          runDemo(
            [30, 20],
            (t, r) => t.insert(10, r),
            'Setup: [30, 20]. Next: Insert 10 (LL Case → Right Rotation)',
            'Demo: Right Rotation (LL)'
          )
      });
      const demoLR = ui.createBtn({
        label: 'Left-Right',
        color: 'purple',
        title: 'Demo: Left-Right Black Uncle triggering a Double Rotation',
        onClick: () =>
          runDemo(
            [30, 10],
            (t, r) => t.insert(20, r),
            'Setup: [30, 10]. Next: Insert 20 (LR Case → Double Rotation)',
            'Demo: Left-Right Rotation (LR)'
          )
      });
      const demoDel = ui.createBtn({
        label: 'Del Fix',
        color: 'purple',
        title: 'Demo: Delete BLACK leaf triggering Double-Black fixup',
        onClick: () =>
          runDemo(
            [20, 10, 30, 40],
            (t, r) => t.delete(10, r),
            'Setup: [20, 10, 30, 40]. Next: Delete 10 (Double-Black Fixup)',
            'Demo: Delete Double-Black Fixup'
          )
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Generate a random 12-node Red-Black tree',
        onClick: handleRandom
      });
      const presetCtrl = ui.createPresetControl({
        id: 'rbtree-preset-select',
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
      const undoBtn = ui.createUndoButton({ appId: 'rbtree', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the entire Red-Black tree',
        onClick: handleClear
      });

      const actionButtons = [
        insertBtn,
        deleteBtn,
        searchBtn,
        minBtn,
        maxBtn,
        inOrderBtn,
        demoRecolor,
        demoLL,
        demoLR,
        demoDel,
        randomBtn,
        clearBtn
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        inputCtrl.wrapper,
        insertBtn,
        deleteBtn,
        searchBtn,
        minBtn,
        maxBtn,
        inOrderBtn,
        ui.createDivider(),
        demoRecolor,
        demoLL,
        demoLR,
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
