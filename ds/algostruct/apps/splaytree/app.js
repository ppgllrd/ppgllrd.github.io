(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const splaytree = AlgoStruct.domains.splaytree;

  const createSplayRecorder = (state, text = '') =>
    new core.TraceRecorder(state, splaytree.emptySplayMeta(), text, 0, { getLayoutKey: s => s });

  const PRESETS = [
    { id: 'sample', name: 'Sample (7)', values: [10, 50, 20, 40, 30, 60, 25] },
    { id: 'sequential', name: 'Sequential (7)', values: [10, 20, 30, 40, 50, 60, 70] },
    { id: 'zigzag', name: 'Zig-Zag Chain (6)', values: [50, 10, 40, 20, 30, 25] },
    { id: 'balanced', name: 'Balanced Set (8)', values: [40, 20, 60, 10, 30, 50, 70, 35] }
  ];

  function buildInitialSplay() {
    const tree = new splaytree.SplayTree(null);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) tree.insert(v, silent);
    const rec = createSplayRecorder(tree.root, splaytree.descriptor.defaultStatus);
    return { state: tree.root, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('splaytree', {
    descriptor: splaytree.descriptor,
    layoutEngine: splaytree.SplayLayout,
    sceneCompiler: splaytree.SplaySceneCompiler,
    initialViewOpts: {
      showHeight: false,
      showNulls: true,
      structView: false
    },
    viewOptionDefs: [
      { key: 'showHeight', label: 'Height', title: 'Toggle subtree height badges on nodes', relayout: false },
      { key: 'showNulls', label: 'Nulls', title: 'Toggle Null child indicators', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle memory struct layout [Val | Elem | L | R]', relayout: true }
    ],
    buildInitial: buildInitialSplay,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createSplayRecorder(domainState);
        rec.emit(restored, { meta: splaytree.emptySplayMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = splaytree.TreeUtils.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'BST Invariant', value: stats.valid ? 'Valid' : 'Violation' },
          { label: 'Inorder (Sorted Keys)', value: stats.inorder },
          { label: 'Preorder', value: stats.preorder },
          { label: 'Postorder', value: stats.postorder },
          { label: 'Level-order', value: stats.level }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.value === 'number') {
        toolbarApi?.setInputValue(String(payload.value));
        engine.setStatus(`Copied key ${payload.value} into input.`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'splay-value-input',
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
        const tree = new splaytree.SplayTree(domainState);
        const recorder = createSplayRecorder(tree.root);
        for (const v of values) {
          tree.insert(v, recorder, values.length > 1 ? `[${v}] ` : '');
        }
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
        const tree = new splaytree.SplayTree(domainState);
        const recorder = createSplayRecorder(tree.root);
        let anyChanged = false;
        for (const v of values) {
          const prev = tree.root;
          tree.delete(v, recorder, values.length > 1 ? `[${v}] ` : '');
          if (tree.root !== prev) anyChanged = true;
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
        const tree = new splaytree.SplayTree(domainState);
        const recorder = createSplayRecorder(tree.root);
        const found = tree.search(values[0], recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: tree.root !== domainState,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Search(${values[0]}) -> ${found ? 'found' : 'miss'} (splayed)`
        });
      };

      const handleMin = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new splaytree.SplayTree(domainState);
        const recorder = createSplayRecorder(tree.root);
        const m = tree.findMin(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: tree.root !== domainState,
          prevStateForHistory: domainState,
          logText: m !== null ? `Min -> ${m} (splayed)` : undefined
        });
      };

      const handleMax = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new splaytree.SplayTree(domainState);
        const recorder = createSplayRecorder(tree.root);
        const m = tree.findMax(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: tree.root !== domainState,
          prevStateForHistory: domainState,
          logText: m !== null ? `Max -> ${m} (splayed)` : undefined
        });
      };

      const handleInOrder = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new splaytree.SplayTree(domainState);
        const recorder = createSplayRecorder(tree.root);
        const seq = tree.inOrderTraversal(recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          logText: `InOrder -> [${seq.join(', ')}]`
        });
      };

      const insertRawBst = (values) => {
        const insertNode = (n, v) => {
          if (!n) return new splaytree.SplayNode(v);
          if (v < n.value) return new splaytree.SplayNode(n.value, insertNode(n.left, v), n.right, n.id);
          if (v > n.value) return new splaytree.SplayNode(n.value, n.left, insertNode(n.right, v), n.id);
          return n;
        };
        let r = null;
        for (const v of values) r = insertNode(r, v);
        return r;
      };

      const runDemo = (setupValues, targetVal, setupMsg, logMsg) => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const startRoot = insertRawBst(setupValues);
        const tree = new splaytree.SplayTree(startRoot);
        const recorder = createSplayRecorder(tree.root, setupMsg);
        tree.search(targetVal, recorder);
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
        const tree = new splaytree.SplayTree(null);
        const values = new Set();
        while (values.size < 9) values.add(Math.floor(Math.random() * 99) + 1);
        const arr = [...values];
        const recorder = createSplayRecorder(null);
        for (const v of arr) tree.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random Splay Tree (${arr.join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const tree = new splaytree.SplayTree(null);
        const recorder = createSplayRecorder(null, `Loading preset "${preset.name}"...`);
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
          engine.resetView(null, 'Tree cleared. Ready.', 'Cleared Splay Tree');
        } else {
          engine.resetView(null, 'Tree cleared. Ready.');
        }
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert key(s) and splay to the root (duplicates are splayed without inserting a copy)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Splay key(s) to the root, remove, splay max of left subtree, and attach right subtree',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for a key and splay it (or the last visited node on a miss) to the root',
        onClick: handleSearch
      });
      const minBtn = ui.createBtn({
        label: 'Min',
        color: 'teal',
        title: 'Find minimum key and splay it to the root',
        onClick: handleMin
      });
      const maxBtn = ui.createBtn({
        label: 'Max',
        color: 'cyan',
        title: 'Find maximum key and splay it to the root',
        onClick: handleMax
      });
      const inOrderBtn = ui.createBtn({
        label: 'In-Order',
        color: 'indigo',
        title: 'Animate sorted In-Order traversal with sequence ribbon (does not mutate tree)',
        onClick: handleInOrder
      });
      const demoZigZig = ui.createBtn({
        label: 'Zig-Zig',
        color: 'purple',
        title: 'Demo: Search(10) on left chain 50→40→30→20→10 showing Zig-Zig rotations halving height',
        onClick: () =>
          runDemo(
            [50, 40, 30, 20, 10],
            10,
            'Setup: skewed chain [50, 40, 30, 20, 10]. Next: Search(10) → Zig-Zig',
            'Demo: Zig-Zig Splay'
          )
      });
      const demoZigZag = ui.createBtn({
        label: 'Zig-Zag',
        color: 'purple',
        title: 'Demo: Search(25) showing alternating LR/RL Zig-Zag double rotations',
        onClick: () =>
          runDemo(
            [50, 10, 40, 20, 30, 25],
            25,
            'Setup: zig-zag path to 25. Next: Search(25) → Zig-Zag',
            'Demo: Zig-Zag Splay'
          )
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Build a random 9-node Splay Tree',
        onClick: handleRandom
      });
      const presetCtrl = ui.createPresetControl({
        id: 'splaytree-preset-select',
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
      const undoBtn = ui.createUndoButton({ appId: 'splaytree', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the entire Splay Tree',
        onClick: handleClear
      });

      const actionButtons = [
        insertBtn,
        deleteBtn,
        searchBtn,
        minBtn,
        maxBtn,
        inOrderBtn,
        demoZigZig,
        demoZigZag,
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
        demoZigZig,
        demoZigZag,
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
