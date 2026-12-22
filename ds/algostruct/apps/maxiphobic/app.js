(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const maxiphobic = AlgoStruct.domains.maxiphobic;

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample (7 nodes)', values: [5, 18, 12, 3,30, 25,22,] },
    { id: 'balanced', name: 'Weight-Balanced (9 nodes)', values: [20, 10, 30, 5, 15, 25, 35, 2, 12] },
    { id: 'ascending', name: 'Ascending [8..64]', values: [8, 16, 24, 32, 40, 48, 56, 64] },
    { id: 'descending', name: 'Descending (Root Swaps)', values: [64, 52, 44, 36, 28, 18, 9] }
  ]);

  function buildInitialMaxiphobic() {
    const model = new maxiphobic.MaxiphobicHeapModel(null);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) {
      model.insert(v, silent);
    }
    const initState = maxiphobic.makeMaxiState(model.root ? [model.root] : [], [0], model.root);
    const rec = new core.TraceRecorder(
      initState,
      maxiphobic.emptyMaxiMeta(),
      maxiphobic.descriptor.defaultStatus
    );
    return { state: initState, snapshots: rec.snapshots };
  }

  function createRandomTree(n) {
    const silent = { emit() {} };
    const tempHeap = new maxiphobic.MaxiphobicHeapModel(null);
    for (let i = 0; i < n; i++) {
      tempHeap.insert(Math.floor(Math.random() * 99) + 1, silent);
    }
    return tempHeap.root;
  }

  AlgoStruct.registerApp('maxiphobic', {
    descriptor: maxiphobic.descriptor,
    layoutEngine: maxiphobic.MaxiphobicLayout,
    sceneCompiler: maxiphobic.MaxiphobicSceneCompiler,
    initialViewOpts: {
      structView: false,
      showNulls: true
    },
    viewOptionDefs: [
      { key: 'showNulls', label: 'Nulls', title: 'Show inactive null pointer markers', relayout: false },
      {
        key: 'structView',
        label: 'Implementation',
        title: 'Toggle between circular nodes and internal memory implementation view',
        relayout: true
      }
    ],
    buildInitial: buildInitialMaxiphobic,
    undo: {
      instant: false,
      mapNextState: restoredRoot => maxiphobic.makeMaxiState(restoredRoot ? [restoredRoot] : [], [0], restoredRoot),
      buildSnapshots(restoredRoot, domainState) {
        const currentRoot = maxiphobic.extractHeapRoot(domainState);
        const initialState = maxiphobic.makeMaxiState(currentRoot ? [currentRoot] : [], [0], currentRoot);
        const rec = new core.TraceRecorder(initialState, maxiphobic.emptyMaxiMeta());
        maxiphobic.emitMaxiSnapshot(rec, restoredRoot ? [restoredRoot] : [], {
          statsRoot: restoredRoot,
          text: 'Undo successful.'
        });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const statsRoot = domainState?.statsRoot ?? null;
      const stats = maxiphobic.TreeUtils.formatSummary(statsRoot);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Level', value: stats.level },
          { label: 'Preorder', value: stats.preorder },
          { label: 'Inorder', value: stats.inorder },
          { label: 'Postorder', value: stats.postorder }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && !payload.isEmptySlot && typeof payload.val === 'number') {
        toolbarApi?.setInputValue(String(payload.val));
        engine.setStatus(
          `Selected node ${payload.val} (Weight: ${payload.weight}, L: ${payload.leftWeight}, R: ${payload.rightWeight})`
        );
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'maxiphobic-value-input',
        onEnter: () => handleInsert()
      });

      const parseInputValues = () =>
        ui.parseIntListInput(inputCtrl.input, engine, {
          min: -9999,
          max: 99999,
          duration: 750
        });

      const startRecorderForCurrentRoot = (prevRoot, initialText = '') => {
        const initState = maxiphobic.makeMaxiState(prevRoot ? [prevRoot] : [], [0], prevRoot);
        return new core.TraceRecorder(initState, maxiphobic.emptyMaxiMeta(), initialText);
      };

      const handleInsert = () => {
        const values = parseInputValues();
        if (!values || engine.isBusy()) return;
        const prevRoot = maxiphobic.extractHeapRoot(getState());
        const model = new maxiphobic.MaxiphobicHeapModel(prevRoot);
        const rec = startRecorderForCurrentRoot(prevRoot);
        const prefixFn = val => (values.length > 1 ? `Insert ${val}: ` : '');

        for (const val of values) {
          model.insert(val, rec, prefixFn(val));
        }
        maxiphobic.emitMaxiSnapshot(rec, model.root ? [model.root] : [], {
          statsRoot: model.root,
          text: model.root ? `Inserted ${values.join(', ')}. Ready.` : 'Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: maxiphobic.makeMaxiState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          clearInputsOnSuccess: true,
          logText: `Insert: ${values.join(', ')}`
        });
      };

      const handleDeleteMin = () => {
        if (engine.isBusy()) return;
        const prevRoot = maxiphobic.extractHeapRoot(getState());
        const model = new maxiphobic.MaxiphobicHeapModel(prevRoot);
        const rec = startRecorderForCurrentRoot(prevRoot);
        const removed = model.deleteMin(rec);

        engine.runOperation(rec.snapshots, {
          nextState: maxiphobic.makeMaxiState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: removed !== null,
          prevStateForHistory: removed !== null ? prevRoot : undefined,
          logText: removed !== null ? `Delete Min (${removed})` : undefined
        });
      };

      const handleMinimum = () => {
        if (engine.isBusy()) return;
        const prevRoot = maxiphobic.extractHeapRoot(getState());
        const model = new maxiphobic.MaxiphobicHeapModel(prevRoot);
        const rec = startRecorderForCurrentRoot(prevRoot);
        const minVal = model.minimum(rec);

        engine.runOperation(rec.snapshots, {
          nextState: maxiphobic.makeMaxiState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: false,
          logText: minVal !== null ? `Minimum -> ${minVal}` : undefined
        });
      };

      const handleMerge = () => {
        if (engine.isBusy()) return;
        const prevRoot = maxiphobic.extractHeapRoot(getState());
        const model = new maxiphobic.MaxiphobicHeapModel(null);
        const h1 = createRandomTree(6);
        const h2 = createRandomTree(5);
        const tree2Ids = maxiphobic.TreeUtils.collectIds(h2);

        const rec = new core.TraceRecorder(
          maxiphobic.makeMaxiState([], [], null),
          maxiphobic.emptyMaxiMeta(),
          'Generated two new random heaps to merge.'
        );
        model.root = model.mergeWithSteps(h1, h2, rec, {
          tree2Ids,
          statsRoot: null
        });
        maxiphobic.emitMaxiSnapshot(rec, [model.root], {
          statsRoot: model.root,
          text: 'Merge complete. Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: maxiphobic.makeMaxiState([model.root], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: 'Merged two new random heaps'
        });
      };

      const handleRandomBuild = () => {
        if (engine.isBusy()) return;
        const prevRoot = maxiphobic.extractHeapRoot(getState());
        const model = new maxiphobic.MaxiphobicHeapModel(null);
        const vals = Array.from({ length: 9 }, () => Math.floor(Math.random() * 99) + 1);
        const rec = new core.TraceRecorder(
          maxiphobic.makeMaxiState([], [], null),
          maxiphobic.emptyMaxiMeta(),
          'Start Sequential Build O(n log n)'
        );

        for (const val of vals) {
          model.insert(val, rec, `Insert ${val}: `);
        }
        maxiphobic.emitMaxiSnapshot(rec, [model.root], {
          statsRoot: model.root,
          text: 'Random Heap Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: maxiphobic.makeMaxiState([model.root], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: `Build Random (${vals.join(', ')})`
        });
      };

      const handleBottomUpBuild = () => {
        if (engine.isBusy()) return;
        const prevRoot = maxiphobic.extractHeapRoot(getState());
        const model = new maxiphobic.MaxiphobicHeapModel(null);
        const count = 12;
        const vals = Array.from({ length: count }, () => Math.floor(Math.random() * 99) + 1);
        const queue = vals.map(v => new maxiphobic.MaxNode(v));

        const initTree2Ids = new Set();
        queue.forEach((n, i) => {
          if (i % 2 === 1) initTree2Ids.add(n.id);
        });

        const rec = new core.TraceRecorder(
          maxiphobic.makeMaxiState(queue, queue.map(() => 0), null),
          maxiphobic.emptyMaxiMeta({ tree2Ids: initTree2Ids, shouldFit: true }),
          'Initial Queue of 1-node Heaps (Bottom-Up O(n))'
        );

        while (queue.length > 1) {
          const h1 = queue.shift();
          const h2 = queue.shift();
          const rest = [...queue];

          const pairTree2Ids = maxiphobic.TreeUtils.collectIds(h2);
          rest.forEach((r, idx) => {
            if (idx % 2 === 1) maxiphobic.TreeUtils.collectIds(r, pairTree2Ids);
          });

          maxiphobic.emitMaxiSnapshot(rec, [h1, h2, ...rest], {
            statsRoot: null,
            tree2Ids: pairTree2Ids,
            focusIndices: [0, 1],
            shouldFit: true,
            pause: 0.45,
            text: `Focusing on front pair (${h1.val}, ${h2.val})...`
          });

          const merged = model.mergeWithSteps(h1, h2, rec, {
            tree2Ids: maxiphobic.TreeUtils.collectIds(h2),
            shouldFit: true,
            speed: 2.6,
            msgPrefix: 'Merging Pair: ',
            statsRoot: null
          });

          if (rest.length > 0) {
            const queueTree2Ids = new Set();
            rest.forEach((r, idx) => {
              if (idx % 2 === 0) maxiphobic.TreeUtils.collectIds(r, queueTree2Ids);
            });

            maxiphobic.emitMaxiSnapshot(rec, [merged, ...rest], {
              statsRoot: null,
              tree2Ids: queueTree2Ids,
              focusIndices: [0],
              shouldFit: true,
              pause: 0.45,
              text: `Pair merged (root ${merged.val}). Enqueuing at back...`
            });

            maxiphobic.emitMaxiSnapshot(rec, [merged, ...rest], {
              statsRoot: null,
              tree2Ids: queueTree2Ids,
              shouldFit: true,
              pause: 0.45,
              text: 'Zooming out to queue...'
            });

            queue.push(merged);
            maxiphobic.emitMaxiSnapshot(rec, queue, {
              statsRoot: null,
              tree2Ids: queueTree2Ids,
              shouldFit: true,
              pause: 0.45,
              text: 'Moved merged heap to end of queue.'
            });
          } else {
            queue.push(merged);
          }
        }

        model.root = queue[0];
        maxiphobic.emitMaxiSnapshot(rec, [model.root], {
          statsRoot: model.root,
          shouldFit: true,
          text: 'Bottom-Up Build complete. Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: maxiphobic.makeMaxiState([model.root], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: `Build Bottom-Up (${vals.join(', ')})`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevRoot = maxiphobic.extractHeapRoot(getState());
        const emptyState = maxiphobic.makeMaxiState([], [], null);
        if (prevRoot !== null) {
          engine.pushHistory(prevRoot);
          engine.resetView(emptyState, 'Heap cleared. Ready.', 'Cleared heap');
        } else {
          engine.resetView(emptyState, 'Heap cleared. Ready.');
        }
      };

      const handlePreset = preset => {
        if (engine.isBusy()) return false;
        const prevRoot = maxiphobic.extractHeapRoot(getState());
        const model = new maxiphobic.MaxiphobicHeapModel(null);
        const rec = new core.TraceRecorder(
          maxiphobic.makeMaxiState([], [], null),
          maxiphobic.emptyMaxiMeta(),
          `Loading preset "${preset.name}"...`
        );
        for (const val of preset.values) {
          model.insert(val, rec, `Insert ${val}: `);
        }
        maxiphobic.emitMaxiSnapshot(rec, model.root ? [model.root] : [], {
          statsRoot: model.root,
          text: `Preset "${preset.name}" ready.`
        });
        engine.runOperation(rec.snapshots, {
          nextState: maxiphobic.makeMaxiState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: `Preset "${preset.name}" (${preset.values.join(', ')})`
        });
      };

      const presetCtrl = ui.createPresetControl({
        presets: PRESETS,
        id: 'maxiphobic-preset-select',
        getState,
        onSelect: handlePreset
      });

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert value(s)',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete Min',
        color: 'rose',
        title: 'Delete minimum element (Root)',
        onClick: handleDeleteMin
      });
      const minBtn = ui.createBtn({
        label: 'Minimum',
        color: 'sky',
        title: 'Show minimum element',
        onClick: handleMinimum
      });
      const mergeBtn = ui.createBtn({
        label: 'Merge',
        color: 'orange',
        title: 'Generate two new random heaps and merge them',
        onClick: handleMerge
      });
      const randomBuildBtn = ui.createBtn({
        label: 'Build Random',
        color: 'purple',
        title: 'Sequential Insertion O(n log n)',
        onClick: handleRandomBuild
      });
      const bottomUpBtn = ui.createBtn({
        label: 'Build Bottom-Up',
        color: 'cyan',
        title: 'Pairwise Queue Merge O(n)',
        onClick: handleBottomUpBuild
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'maxiphobic', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear heap',
        onClick: handleClear
      });

      const actionButtons = [insertBtn, deleteBtn, minBtn, mergeBtn, randomBuildBtn, bottomUpBtn, clearBtn];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        inputCtrl.wrapper,
        insertBtn,
        deleteBtn,
        minBtn,
        ui.createDivider(),
        mergeBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        randomBuildBtn,
        bottomUpBtn,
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
          const isEmpty = !maxiphobic.extractHeapRoot(domainState);
          const emptyHint = 'Disabled: the heap is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(minBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the heap is already empty.');
          presetCtrl.sync(domainState, isBusy);
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
