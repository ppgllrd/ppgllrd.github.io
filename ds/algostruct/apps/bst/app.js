(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const bst = AlgoStruct.domains.bst;

  const PRESETS = [
    { id: 'sample', name: 'Sample (8)', values: [50, 25, 75, 10, 4, 65, 85,70] },
    { id: 'balanced-11', name: 'Balanced (11)', values: [50, 25, 75, 12, 37, 62, 87, 6, 18, 31, 43] },
    { id: 'ascending', name: 'Right-Skewed (7)', values: [10, 20, 30, 40, 50, 60, 70] },
    { id: 'zigzag', name: 'Zig-Zag Chain (7)', values: [50, 10, 45, 15, 40, 20, 35] }
  ];

  function buildInitialBST() {
    const tree = new bst.BST(null);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) tree.insert(v, silent);
    const rec = new core.TraceRecorder(tree.root, bst.emptyBSTMeta(), bst.descriptor.defaultStatus);
    return { state: tree.root, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('bst', {
    descriptor: bst.descriptor,
    layoutEngine: bst.BSTLayout,
    sceneCompiler: bst.BSTSceneCompiler,
    initialViewOpts: {
      structView: false,
      showDepthHeight: false,
      showNulls: true
    },
    viewOptionDefs: [
      { key: 'showDepthHeight', label: 'D/H', title: 'Toggle Depth (d) and Height (h) badges on nodes', relayout: false },
      { key: 'showNulls', label: 'Nulls', title: 'Toggle Null child indicators', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle memory struct layout', relayout: true }
    ],
    buildInitial: buildInitialBST,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(domainState, bst.emptyBSTMeta());
        rec.emit(restored, { meta: bst.emptyBSTMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = bst.TreeUtils.getStats(domainState);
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
      if (payload && typeof payload.val === 'number') {
        toolbarApi?.setInputValue(String(payload.val));
        engine.setStatus(`Selected node ${payload.val} (Depth ${payload.depth}, Height ${payload.height}).`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'bst-value-input',
        onEnter: () => handleInsert()
      });

      const parseValues = (singleOnly = false) => {
        const raw = inputCtrl.input.value.trim();
        if (!raw) {
          ui.flashInputError(inputCtrl.input, 700);
          engine.setStatus('Please enter an integer first.');
          return null;
        }
        const parts = raw.split(/[\s,;]+/).filter(Boolean);
        if (singleOnly && parts.length > 1) {
          ui.flashInputError(inputCtrl.input, 700);
          engine.setStatus('Search accepts a single integer.');
          return null;
        }
        const vals = [];
        for (const p of parts) {
          if (!/^-?\d+$/.test(p)) {
            ui.flashInputError(inputCtrl.input, 700);
            engine.setStatus(`Invalid integer: "${p}"`);
            return null;
          }
          const num = parseInt(p, 10);
          if (num < -9999 || num > 99999) {
            ui.flashInputError(inputCtrl.input, 700);
            engine.setStatus('Values must be between -9999 and 99999.');
            return null;
          }
          vals.push(num);
        }
        return vals;
      };

      const handleInsert = () => {
        const vals = parseValues(false);
        if (!vals || engine.isBusy()) return;
        const domainState = getState();
        const tree = new bst.BST(domainState);
        const rec = new core.TraceRecorder(tree.root, bst.emptyBSTMeta());
        let anyChanged = false;
        for (const v of vals) {
          if (tree.insert(v, rec, vals.length > 1 ? `[${v}] ` : '')) anyChanged = true;
        }
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: anyChanged,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Insert: ${vals.join(', ')}`
        });
      };

      const handleDelete = () => {
        const vals = parseValues(false);
        if (!vals || engine.isBusy()) return;
        const domainState = getState();
        const tree = new bst.BST(domainState);
        const rec = new core.TraceRecorder(tree.root, bst.emptyBSTMeta());
        let anyChanged = false;
        for (const v of vals) {
          if (tree.delete(v, rec, vals.length > 1 ? `[${v}] ` : '')) anyChanged = true;
        }
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: anyChanged,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Delete: ${vals.join(', ')}`
        });
      };

      const handleSearch = () => {
        const vals = parseValues(true);
        if (!vals || engine.isBusy()) return;
        const domainState = getState();
        const tree = new bst.BST(domainState);
        const rec = new core.TraceRecorder(tree.root, bst.emptyBSTMeta());
        const found = tree.search(vals[0], rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `Search ${vals[0]} -> ${found ? 'Found' : 'Not found'}`
        });
      };

      const handleMin = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new bst.BST(domainState);
        const rec = new core.TraceRecorder(tree.root, bst.emptyBSTMeta());
        const m = tree.findMin(rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          logText: m !== null ? `Min -> ${m}` : undefined
        });
      };

      const handleMax = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new bst.BST(domainState);
        const rec = new core.TraceRecorder(tree.root, bst.emptyBSTMeta());
        const m = tree.findMax(rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          logText: m !== null ? `Max -> ${m}` : undefined
        });
      };

      const handleInOrder = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new bst.BST(domainState);
        const rec = new core.TraceRecorder(tree.root, bst.emptyBSTMeta());
        const seq = tree.inOrderTraversal(rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          logText: `InOrder -> [${seq.join(', ')}]`
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new bst.BST(null);
        const set = new Set();
        while (set.size < 10) set.add(Math.floor(Math.random() * 99) + 1);
        const vals = [...set];
        const rec = new core.TraceRecorder(null, bst.emptyBSTMeta(), 'Generating random BST...');
        for (const v of vals) tree.insert(v, rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random BST (${vals.join(', ')})`
        });
      };

      const handleSkewed = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new bst.BST(null);
        const set = new Set();
        while (set.size < 7) set.add(Math.floor(Math.random() * 89) + 10);
        const vals = [...set].sort((a, b) => a - b);
        if (Math.random() < 0.5) vals.reverse();
        const rec = new core.TraceRecorder(null, bst.emptyBSTMeta(), 'Building degenerate O(n) skewed BST...');
        for (const v of vals) tree.insert(v, rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Skewed O(n) BST (${vals.join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const tree = new bst.BST(null);
        const rec = new core.TraceRecorder(null, bst.emptyBSTMeta(), `Loading preset "${preset.name}"...`);
        for (const v of preset.values) tree.insert(v, rec, `[${v}] `);
        engine.runOperation(rec.snapshots, {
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
          engine.resetView(null, 'Tree cleared. Ready.', 'Cleared BST');
        } else {
          engine.resetView(null, 'Tree cleared. Ready.');
        }
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert integer value(s) into the BST',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete integer value(s) from the BST',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for a value in the BST',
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
        title: 'Animate In-Order traversal with sorted sequence ribbon',
        onClick: handleInOrder
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Build a random 10-node BST',
        onClick: handleRandom
      });
      /*
      const skewedBtn = ui.createBtn({
        label: 'Skewed O(n)',
        color: 'orange',
        title: 'Insert sorted values to demonstrate worst-case O(n) degeneration',
        onClick: handleSkewed
      });
      */
      const presetCtrl = ui.createPresetControl({
        id: 'bst-preset-select',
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
      const undoBtn = ui.createUndoButton({ appId: 'bst', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the entire BST',
        onClick: handleClear
      });

      const actionButtons = [
        insertBtn,
        deleteBtn,
        searchBtn,
        minBtn,
        maxBtn,
        inOrderBtn,
        randomBtn,
        // skewedBtn,
        clearBtn
      ];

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
        presetCtrl.wrapper,
        randomBtn,
        // skewedBtn,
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
