(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.twothreetree;

  const createRecorder = (state, text = '') =>
    new core.TraceRecorder(state, domain.emptyMeta(), text, 0, { getLayoutKey: s => s });

  function buildInitial() {
    const rootNode = domain.buildFromValues(domain.PRESETS.initial);
    const rec = createRecorder(rootNode, domain.descriptor.defaultStatus);
    return { state: rootNode, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('twothreetree', {
    descriptor: domain.descriptor,
    layoutEngine: domain.TwoThreeLayout,
    sceneCompiler: domain.TwoThreeSceneCompiler,
    initialViewOpts: {
      structView: false,
      showNulls: true
    },
    viewOptionDefs: [
      { key: 'showNulls', label: 'Nulls', title: 'Toggle Null child indicators', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle Node23<T> memory struct layout', relayout: true }
    ],
    buildInitial,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createRecorder(domainState);
        rec.emit(restored, { meta: domain.emptyMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = domain.collectTraversals(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Inorder (Sorted)', value: stats.inorder },
          { label: 'Preorder (Nodes)', value: stats.preorder },
          { label: 'Level-order (BFS)', value: stats.level }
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
        id: 'twothree-value-input',
        onEnter: () => handleInsert()
      });

      const parseValues = (singleOnly = false) =>
        ui.parseIntListInput(inputCtrl.input, engine, {
          singleOnly,
          singleMessage: 'Search accepts a single integer.',
          min: -9999,
          max: 99999,
          duration: 750
        });

      const handleInsert = () => {
        const values = parseValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.TwoThreeTree(domainState);
        const rec = createRecorder(tree._snap());
        for (const v of values) tree.insert(v, rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Insert: ${values.join(', ')}`
        });
      };

      const handleDelete = () => {
        const values = parseValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.TwoThreeTree(domainState);
        const rec = createRecorder(tree._snap());
        for (const v of values) tree.delete(v, rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Delete: ${values.join(', ')}`
        });
      };

      const handleSearch = () => {
        const values = parseValues(true);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.TwoThreeTree(domainState);
        const rec = createRecorder(tree._snap());
        tree.search(values[0], rec);
        engine.runOperation(rec.snapshots, {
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
        const tree = new domain.TwoThreeTree(domainState);
        const rec = createRecorder(tree._snap());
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
        const tree = new domain.TwoThreeTree(domainState);
        const rec = createRecorder(tree._snap());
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
        const tree = new domain.TwoThreeTree(domainState);
        const rec = createRecorder(tree._snap());
        const seq = tree.inOrderTraversal(rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: false,
          logText: `InOrder -> [${seq.join(', ')}]`
        });
      };

      const runPreset = preset => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.TwoThreeTree(null);
        for (const v of preset.setup) tree.insert(v, null);
        const rec = createRecorder(tree._snap(), preset.msg);
        if (preset.op === 'insert') tree.insert(preset.val, rec);
        else tree.delete(preset.val, rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant: false,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: preset.log
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.TwoThreeTree(null);
        const values = new Set();
        while (values.size < 12) values.add(Math.floor(Math.random() * 99) + 1);
        const arr = [...values];
        const rec = createRecorder(null);
        for (const v of arr) tree.insert(v, rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random 2-3 tree (${arr.join(', ')})`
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
        title: 'Insert integer value(s) into the 2-3 tree',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete integer value(s) from the 2-3 tree',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for a key in the 2-3 tree',
        onClick: handleSearch
      });
      const minBtn = ui.createBtn({
        label: 'Min',
        color: 'cyan',
        title: 'Find minimum key by following leftmost child pointers',
        onClick: handleMin
      });
      const maxBtn = ui.createBtn({
        label: 'Max',
        color: 'cyan',
        title: 'Find maximum key by following rightmost child pointers',
        onClick: handleMax
      });
      const inOrderBtn = ui.createBtn({
        label: 'InOrder',
        color: 'purple',
        title: 'Animate In-Order traversal with sorted sequence ribbon',
        onClick: handleInOrder
      });

      const demoSplit = ui.createBtn({
        label: 'Split',
        color: 'purple',
        title: 'Demo: Leaf 4-node overflow split promoting median to parent',
        onClick: () => runPreset(domain.PRESETS.split)
      });
      const demoCascade = ui.createBtn({
        label: 'Cascade',
        color: 'purple',
        title: 'Demo: Cascading split creating a new root (height +1)',
        onClick: () => runPreset(domain.PRESETS.cascade)
      });
      const demoBorrow = ui.createBtn({
        label: 'Borrow',
        color: 'purple',
        title: 'Demo: Delete underflow borrowing a key from a 3-node sibling',
        onClick: () => runPreset(domain.PRESETS.borrow)
      });
      const demoMerge = ui.createBtn({
        label: 'Merge',
        color: 'purple',
        title: 'Demo: Delete underflow merging with a 2-node sibling',
        onClick: () => runPreset(domain.PRESETS.merge)
      });
      const demoCollapse = ui.createBtn({
        label: 'Collapse',
        color: 'purple',
        title: 'Demo: Cascading merge collapsing the root (height −1)',
        onClick: () => runPreset(domain.PRESETS.collapse)
      });

      const randomBtn = ui.createBtn({
        label: 'Build Random',
        color: 'amber',
        title: 'Generate a random 12-key 2-3 tree',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'twothreetree', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the entire 2-3 tree',
        onClick: handleClear
      });

      const actionButtons = [
        insertBtn,
        deleteBtn,
        searchBtn,
        minBtn,
        maxBtn,
        inOrderBtn,
        demoSplit,
        demoCascade,
        demoBorrow,
        demoMerge,
        demoCollapse,
        randomBtn,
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
        demoSplit,
        demoCascade,
        demoBorrow,
        demoMerge,
        demoCollapse,
        ui.createDivider(),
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
