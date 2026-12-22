(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.bplustree;

  const createRecorder = (state, text = '') =>
    new core.TraceRecorder(state, domain.emptyMeta(), text, 0, { getLayoutKey: s => s });

  const STRUCTURE_PRESETS = [
    {
      id: 'initial',
      name: 'Sample (m=4, 12)',
      order: domain.PRESETS.initial.order,
      values: domain.PRESETS.initial.values
    },
    {
      id: 'cascade-m3',
      name: 'Cascade Growth (m=3)',
      order: 3,
      values: [10, 20, 30, 40, 50, 60, 70, 80, 90]
    },
    {
      id: 'wide-m5',
      name: 'Wide Leaves (m=5)',
      order: 5,
      values: [15, 30, 45, 60, 75, 10, 20, 40, 50, 70, 85, 95]
    },
    {
      id: 'dense-m4',
      name: 'Interleaved (m=4)',
      order: 4,
      values: [50, 15, 85, 30, 65, 5, 40, 75, 22, 58, 92]
    }
  ];

  function buildInitial() {
    const preset = STRUCTURE_PRESETS[0];
    const state = domain.buildFromValues(preset.values, preset.order, domain.NATURAL_INT_COMPARATOR);
    const rec = createRecorder(state, domain.descriptor.defaultStatus);
    return { state, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('bplustree', {
    descriptor: domain.descriptor,
    layoutEngine: domain.BPlusLayout,
    sceneCompiler: domain.BPlusSceneCompiler,
    initialViewOpts: {
      structView: false,
      showNulls: true
    },
    viewOptionDefs: [
      { key: 'showNulls', label: 'Nulls', title: 'Toggle Null pointer indicators', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle internal/leaf memory struct layout', relayout: true }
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
          { label: 'Leaf Chain (Sorted)', value: stats.leaves },
          { label: 'Internal Separators', value: stats.internal },
          { label: 'Level-order (BFS)', value: stats.level }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.value === 'number') {
        toolbarApi?.setInputValue(String(payload.value));
        engine.setStatus(`Copied Integer key ${payload.value} into input.`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'bplus-value-input',
        onEnter: () => handleInsert()
      });
      const rangeHiCtrl = ui.createLabeledInput({
        preset: 'compactInt',
        id: 'bplus-range-hi',
        label: 'To:',
        placeholder: 'e.g. 60',
        title: 'Upper bound for Range(lo, hi) scan.',
        onEnter: () => handleRange()
      });
      const orderSelect = ui.createSelect({
        id: 'bplus-order-select',
        label: 'Order',
        className: 'w-select-sm',
        title: 'Select B+ tree order m (max children per internal node).',
        value: String(domain.DEFAULT_ORDER),
        options: domain.VALID_ORDERS.map(m => ({ value: String(m), label: `m=${m}` })),
        onChange: val => handleOrderChange(Number(val))
      });

      const syncOrderSelect = state => {
        const m = domain.getOrder(state);
        if (orderSelect.select.value !== String(m)) orderSelect.select.value = String(m);
      };

      const parseValues = (singleOnly = false) =>
        ui.parseIntListInput(inputCtrl.input, engine, {
          singleOnly,
          singleMessage: 'Search accepts a single Integer key.',
          min: -9999,
          max: 99999,
          duration: 750
        });

      const handleOrderChange = nextOrder => {
        if (engine.isBusy()) {
          syncOrderSelect(getState());
          return;
        }
        const domainState = getState();
        const prevOrder = domain.getOrder(domainState);
        if (nextOrder === prevOrder) return;
        const existingKeys = domain.collectLeaves(domain.getRoot(domainState)).flatMap(l => l.keys);
        const rebuilt = domain.buildFromValues(existingKeys, nextOrder, domain.NATURAL_INT_COMPARATOR);
        const rec = createRecorder(domainState);
        rec.emit(rebuilt, {
          meta: domain.emptyMeta(),
          text: `Rebuilt B+ Tree with order m = ${nextOrder} (max ${nextOrder - 1} keys, min ${domain.minKeysFor(nextOrder)} non-root keys).`
        });
        engine.runOperation(rec.snapshots, {
          nextState: rebuilt,
          instant: true,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Order changed: m = ${prevOrder} → m = ${nextOrder}`
        });
      };

      const handleInsert = () => {
        const values = parseValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.BPlusTree(domainState, domain.getOrder(domainState), domain.NATURAL_INT_COMPARATOR);
        const rec = createRecorder(tree._snap());
        for (const v of values) tree.insert(v, rec);
        const nextState = tree._snap();
        engine.runOperation(rec.snapshots, {
          nextState,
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
        const tree = new domain.BPlusTree(domainState, domain.getOrder(domainState), domain.NATURAL_INT_COMPARATOR);
        const rec = createRecorder(tree._snap());
        for (const v of values) tree.delete(v, rec);
        const nextState = tree._snap();
        engine.runOperation(rec.snapshots, {
          nextState,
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
        const tree = new domain.BPlusTree(domainState, domain.getOrder(domainState), domain.NATURAL_INT_COMPARATOR);
        const rec = createRecorder(tree._snap());
        tree.search(values[0], rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree._snap(),
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `Search: ${values[0]}`
        });
      };

      const handleRange = () => {
        const loVals = parseValues(true);
        if (!loVals || engine.isBusy()) return;
        const hiVals = ui.parseIntListInput(rangeHiCtrl.input, engine, {
          singleOnly: true,
          singleMessage: 'Enter a single upper-bound Integer in To:.',
          min: -9999,
          max: 99999,
          duration: 750
        });
        if (!hiVals) return;
        const domainState = getState();
        const tree = new domain.BPlusTree(domainState, domain.getOrder(domainState), domain.NATURAL_INT_COMPARATOR);
        const rec = createRecorder(tree._snap());
        const seq = tree.rangeSearch(loVals[0], hiVals[0], rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree._snap(),
          instant,
          recordHistory: false,
          logText: `Range [${loVals[0]}, ${hiVals[0]}] -> [${seq.join(', ')}]`
        });
      };

      const handleMin = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.BPlusTree(domainState, domain.getOrder(domainState), domain.NATURAL_INT_COMPARATOR);
        const rec = createRecorder(tree._snap());
        const m = tree.findMin(rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree._snap(),
          instant,
          recordHistory: false,
          logText: m !== null ? `Min -> ${m}` : undefined
        });
      };

      const handleMax = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.BPlusTree(domainState, domain.getOrder(domainState), domain.NATURAL_INT_COMPARATOR);
        const rec = createRecorder(tree._snap());
        const m = tree.findMax(rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree._snap(),
          instant,
          recordHistory: false,
          logText: m !== null ? `Max -> ${m}` : undefined
        });
      };

      const handleIterator = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.BPlusTree(domainState, domain.getOrder(domainState), domain.NATURAL_INT_COMPARATOR);
        const rec = createRecorder(tree._snap());
        const seq = tree.scanLeaves(rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree._snap(),
          instant,
          recordHistory: false,
          logText: `Iterator -> [${seq.join(', ')}]`
        });
      };

      const runPreset = preset => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const tree = new domain.BPlusTree(null, preset.order, domain.NATURAL_INT_COMPARATOR);
        for (const v of preset.setup) tree.insert(v, null);
        const rec = createRecorder(tree._snap(), preset.msg);
        if (preset.op === 'insert') tree.insert(preset.val, rec);
        else if (preset.op === 'delete') tree.delete(preset.val, rec);
        else if (preset.op === 'range') tree.rangeSearch(preset.lo, preset.hi, rec);
        const nextState = tree._snap();
        syncOrderSelect(nextState);
        engine.runOperation(rec.snapshots, {
          nextState,
          instant: false,
          recordHistory: preset.op !== 'range',
          prevStateForHistory: domainState,
          logText: preset.log
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const order = domain.getOrder(domainState);
        const tree = new domain.BPlusTree(null, order, domain.NATURAL_INT_COMPARATOR);
        const values = new Set();
        while (values.size < 14) values.add(Math.floor(Math.random() * 99) + 1);
        const arr = [...values];
        const rec = createRecorder(tree._snap());
        for (const v of arr) tree.insert(v, rec);
        engine.runOperation(rec.snapshots, {
          nextState: tree._snap(),
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random B+ tree m=${order} (${arr.join(', ')})`
        });
      };

      const handleStructurePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const tree = new domain.BPlusTree(null, preset.order, domain.NATURAL_INT_COMPARATOR);
        const rec = createRecorder(tree._snap(), `Loading preset "${preset.name}"...`);
        for (const v of preset.values) tree.insert(v, rec);
        const nextState = tree._snap();
        syncOrderSelect(nextState);
        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Preset: ${preset.name} (m=${preset.order})`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const order = domain.getOrder(domainState);
        const emptyState = domain.makeState(null, order);
        if (domain.getRoot(domainState) !== null) {
          engine.pushHistory(domainState);
          engine.resetView(emptyState, 'Tree cleared. Ready.', 'Cleared tree');
        } else {
          engine.resetView(emptyState, 'Tree cleared. Ready.');
        }
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert element(s) into the B+ tree',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete Integer key(s) from the B+ tree',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for an Integer key in the B+ tree',
        onClick: handleSearch
      });
      const rangeBtn = ui.createBtn({
        label: 'Range',
        color: 'cyan',
        title: 'Range scan [value .. To:] walking linked leaf next pointers',
        onClick: handleRange
      });
      const minBtn = ui.createBtn({
        label: 'Min',
        color: 'cyan',
        title: 'Find minimum key in the leftmost leaf',
        onClick: handleMin
      });
      const maxBtn = ui.createBtn({
        label: 'Max',
        color: 'cyan',
        title: 'Find maximum key in the rightmost leaf',
        onClick: handleMax
      });
      const iteratorBtn = ui.createBtn({
        label: 'Iterator',
        color: 'purple',
        title: 'Iterate all elements in ascending order across linked leaf nodes',
        onClick: handleIterator
      });

      const demoSplit = ui.createBtn({
        label: 'Split',
        color: 'purple',
        title: 'Demo: Leaf overflow split with copy-up separator',
        onClick: () => runPreset(domain.PRESETS.split)
      });
      const demoCascade = ui.createBtn({
        label: 'Cascade',
        color: 'purple',
        title: 'Demo: Cascading leaf + internal split growing root (m=3)',
        onClick: () => runPreset(domain.PRESETS.cascade)
      });
      const demoBorrow = ui.createBtn({
        label: 'Borrow',
        color: 'purple',
        title: 'Demo: Leaf underflow borrowing from sibling (m=5)',
        onClick: () => runPreset(domain.PRESETS.borrow)
      });
      const demoMerge = ui.createBtn({
        label: 'Merge',
        color: 'purple',
        title: 'Demo: Leaf underflow merging & relinking next pointer (m=4)',
        onClick: () => runPreset(domain.PRESETS.merge)
      });
      const demoRange = ui.createBtn({
        label: 'Range Demo',
        color: 'purple',
        title: 'Demo: Range [35..60] skipping the leftmost and rightmost leaves',
        onClick: () => runPreset(domain.PRESETS.range)
      });

      const randomBtn = ui.createBtn({
        label: 'Build Random',
        color: 'amber',
        title: 'Generate a random 14-key B+ tree using current order',
        onClick: handleRandom
      });
      const presetCtrl = ui.createPresetControl({
        id: 'bplus-preset-select',
        presets: STRUCTURE_PRESETS,
        value: STRUCTURE_PRESETS[0].id,
        getState,
        onSelect: handleStructurePreset
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'bplustree', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the entire B+ tree',
        onClick: handleClear
      });

      const actionButtons = [
        insertBtn,
        deleteBtn,
        searchBtn,
        rangeBtn,
        minBtn,
        maxBtn,
        iteratorBtn,
        demoSplit,
        demoCascade,
        demoBorrow,
        demoMerge,
        demoRange,
        randomBtn,
        clearBtn
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        inputCtrl.wrapper,
        insertBtn,
        deleteBtn,
        searchBtn,
        rangeHiCtrl.wrapper,
        rangeBtn,
        ui.createDivider(),
        orderSelect.wrapper,
        minBtn,
        maxBtn,
        iteratorBtn,
        ui.createDivider(),
        demoSplit,
        demoCascade,
        demoBorrow,
        demoMerge,
        demoRange,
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
          rangeHiCtrl.input.value = '';
        },
        setInputValue(val) {
          inputCtrl.input.value = val;
        },
        update({ isBusy, canUndo, domainState }) {
          syncOrderSelect(domainState);
          for (const b of actionButtons) b.disabled = isBusy;
          orderSelect.select.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !domain.getRoot(domainState);
          const emptyHint = 'Disabled: the tree is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(searchBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(rangeBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(minBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(maxBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(iteratorBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the tree is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
