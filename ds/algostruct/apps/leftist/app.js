(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const leftist = AlgoStruct.domains.leftist;

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample (7 nodes)', values: [4, 15, 3,10, 2,28, 22,] },
    { id: 'ascending', name: 'Ascending (Spine Swaps)', values: [5, 12, 19, 26, 33, 41, 48] },
    { id: 'descending', name: 'Descending (Root Replaces)', values: [70, 60, 50, 40, 30, 20, 10] },
    { id: 'balanced', name: 'Wide Balanced (10 nodes)', values: [25, 12, 40, 8, 18, 30, 50, 3, 15, 22] }
  ]);

  function buildInitialLeftist() {
    const model = new leftist.WBLTHeapModel(null);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) {
      model.insert(v, silent);
    }
    const initState = leftist.makeLeftistState(model.root ? [model.root] : [], [0], model.root);
    const rec = new core.TraceRecorder(
      initState,
      leftist.emptyLeftistMeta(),
      leftist.descriptor.defaultStatus
    );
    return { state: initState, snapshots: rec.snapshots };
  }

  function createRandomTree(n) {
    const silent = { emit() {} };
    const tempHeap = new leftist.WBLTHeapModel(null);
    for (let i = 0; i < n; i++) {
      tempHeap.insert(Math.floor(Math.random() * 99) + 1, silent);
    }
    return tempHeap.root;
  }

  AlgoStruct.registerApp('leftist', {
    descriptor: leftist.descriptor,
    layoutEngine: leftist.LeftistLayout,
    sceneCompiler: leftist.LeftistSceneCompiler,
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
    buildInitial: buildInitialLeftist,
    undo: {
      instant: false,
      mapNextState: restoredRoot => leftist.makeLeftistState(restoredRoot ? [restoredRoot] : [], [0], restoredRoot),
      buildSnapshots(restoredRoot, domainState) {
        const currentRoot = leftist.extractHeapRoot(domainState);
        const initialState = leftist.makeLeftistState(currentRoot ? [currentRoot] : [], [0], currentRoot);
        const rec = new core.TraceRecorder(initialState, leftist.emptyLeftistMeta());
        leftist.emitLeftistSnapshot(rec, restoredRoot ? [restoredRoot] : [], {
          statsRoot: restoredRoot,
          text: 'Undo successful.'
        });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const statsRoot = domainState?.statsRoot ?? null;
      const stats = leftist.TreeUtils.formatSummary(statsRoot);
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
        id: 'leftist-value-input',
        onEnter: () => handleInsert()
      });

      const parseInputValues = () =>
        ui.parseIntListInput(inputCtrl.input, engine, {
          min: -9999,
          max: 99999,
          duration: 750
        });

      const startRecorderForCurrentRoot = (prevRoot, initialText = '') => {
        const initState = leftist.makeLeftistState(prevRoot ? [prevRoot] : [], [0], prevRoot);
        return new core.TraceRecorder(initState, leftist.emptyLeftistMeta(), initialText);
      };

      const handleInsert = () => {
        const values = parseInputValues();
        if (!values || engine.isBusy()) return;
        const prevRoot = leftist.extractHeapRoot(getState());
        const model = new leftist.WBLTHeapModel(prevRoot);
        const rec = startRecorderForCurrentRoot(prevRoot);
        const prefixFn = val => (values.length > 1 ? `Insert ${val}: ` : '');

        for (const val of values) {
          model.insert(val, rec, prefixFn(val));
        }
        leftist.emitLeftistSnapshot(rec, model.root ? [model.root] : [], {
          statsRoot: model.root,
          text: model.root ? `Inserted ${values.join(', ')}. Ready.` : 'Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: leftist.makeLeftistState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          clearInputsOnSuccess: true,
          logText: `Insert: ${values.join(', ')}`
        });
      };

      const handleDeleteMin = () => {
        if (engine.isBusy()) return;
        const prevRoot = leftist.extractHeapRoot(getState());
        const model = new leftist.WBLTHeapModel(prevRoot);
        const rec = startRecorderForCurrentRoot(prevRoot);
        const removed = model.deleteMin(rec);

        engine.runOperation(rec.snapshots, {
          nextState: leftist.makeLeftistState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: removed !== null,
          prevStateForHistory: removed !== null ? prevRoot : undefined,
          logText: removed !== null ? `Delete Min (${removed})` : undefined
        });
      };

      const handleMinimum = () => {
        if (engine.isBusy()) return;
        const prevRoot = leftist.extractHeapRoot(getState());
        const model = new leftist.WBLTHeapModel(prevRoot);
        const rec = startRecorderForCurrentRoot(prevRoot);
        const minVal = model.minimum(rec);

        engine.runOperation(rec.snapshots, {
          nextState: leftist.makeLeftistState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: false,
          logText: minVal !== null ? `Minimum -> ${minVal}` : undefined
        });
      };

      const handleMerge = () => {
        if (engine.isBusy()) return;
        const prevRoot = leftist.extractHeapRoot(getState());
        const model = new leftist.WBLTHeapModel(null);
        const h1 = createRandomTree(6);
        const h2 = createRandomTree(5);
        const tree2Ids = leftist.TreeUtils.collectIds(h2);

        const rec = new core.TraceRecorder(
          leftist.makeLeftistState([], [], null),
          leftist.emptyLeftistMeta(),
          'Generated two new random heaps to merge.'
        );
        model.root = model.mergeWithSteps(h1, h2, rec, {
          tree2Ids,
          shouldFit: false,
          statsRoot: null
        });
        leftist.emitLeftistSnapshot(rec, [model.root], {
          statsRoot: model.root,
          shouldFit: false,
          text: 'Merge complete. Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: leftist.makeLeftistState([model.root], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: 'Merged two new random heaps'
        });
      };

      const handleRandomBuild = () => {
        if (engine.isBusy()) return;
        const prevRoot = leftist.extractHeapRoot(getState());
        const model = new leftist.WBLTHeapModel(null);
        const vals = Array.from({ length: 9 }, () => Math.floor(Math.random() * 99) + 1);
        const rec = new core.TraceRecorder(
          leftist.makeLeftistState([], [], null),
          leftist.emptyLeftistMeta(),
          'Start Sequential Build O(n log n)'
        );

        for (const val of vals) {
          model.insert(val, rec, `Insert ${val}: `);
        }
        leftist.emitLeftistSnapshot(rec, [model.root], {
          statsRoot: model.root,
          text: 'Random Heap Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: leftist.makeLeftistState([model.root], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: `Build Random (${vals.join(', ')})`
        });
      };

      const handleBottomUpBuild = () => {
        if (engine.isBusy()) return;
        const prevRoot = leftist.extractHeapRoot(getState());
        const model = new leftist.WBLTHeapModel(null);
        const count = 12;
        const vals = Array.from({ length: count }, () => Math.floor(Math.random() * 99) + 1);
        const queue = vals.map(v => new leftist.LeftistNode(v));

        const initTree2Ids = new Set();
        queue.forEach((n, i) => {
          if (i % 2 === 1) initTree2Ids.add(n.id);
        });

        const rec = new core.TraceRecorder(
          leftist.makeLeftistState(queue, queue.map(() => 0), null),
          leftist.emptyLeftistMeta({ tree2Ids: initTree2Ids, shouldFit: true }),
          'Initial Queue of 1-node Heaps (Bottom-Up O(n))'
        );

        while (queue.length > 1) {
          const h1 = queue.shift();
          const h2 = queue.shift();
          const rest = [...queue];

          const pairTree2Ids = leftist.TreeUtils.collectIds(h2);
          rest.forEach((r, idx) => {
            if (idx % 2 === 1) leftist.TreeUtils.collectIds(r, pairTree2Ids);
          });

          leftist.emitLeftistSnapshot(rec, [h1, h2, ...rest], {
            statsRoot: null,
            tree2Ids: pairTree2Ids,
            focusIndices: [0, 1],
            shouldFit: true,
            pause: 0.45,
            text: `Focusing on front pair (${h1.val}, ${h2.val})...`
          });

          const merged = model.mergeWithSteps(h1, h2, rec, {
            tree2Ids: leftist.TreeUtils.collectIds(h2),
            shouldFit: true,
            speed: 2.6,
            msgPrefix: 'Merging Pair: ',
            statsRoot: null
          });

          if (rest.length > 0) {
            const queueTree2Ids = new Set();
            rest.forEach((r, idx) => {
              if (idx % 2 === 0) leftist.TreeUtils.collectIds(r, queueTree2Ids);
            });

            leftist.emitLeftistSnapshot(rec, [merged, ...rest], {
              statsRoot: null,
              tree2Ids: queueTree2Ids,
              focusIndices: [0],
              shouldFit: true,
              pause: 0.45,
              text: `Pair merged (root ${merged.val}). Enqueuing at back...`
            });

            leftist.emitLeftistSnapshot(rec, [merged, ...rest], {
              statsRoot: null,
              tree2Ids: queueTree2Ids,
              shouldFit: true,
              pause: 0.45,
              text: 'Zooming out to queue...'
            });

            queue.push(merged);
            leftist.emitLeftistSnapshot(rec, queue, {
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
        leftist.emitLeftistSnapshot(rec, [model.root], {
          statsRoot: model.root,
          shouldFit: true,
          text: 'Bottom-Up Build complete. Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: leftist.makeLeftistState([model.root], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: `Build Bottom-Up (${vals.join(', ')})`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevRoot = leftist.extractHeapRoot(getState());
        const emptyState = leftist.makeLeftistState([], [], null);
        if (prevRoot !== null) {
          engine.pushHistory(prevRoot);
          engine.resetView(emptyState, 'Heap cleared. Ready.', 'Cleared heap');
        } else {
          engine.resetView(emptyState, 'Heap cleared. Ready.');
        }
      };

      const handlePreset = preset => {
        if (engine.isBusy()) return false;
        const prevRoot = leftist.extractHeapRoot(getState());
        const model = new leftist.WBLTHeapModel(null);
        const rec = new core.TraceRecorder(
          leftist.makeLeftistState([], [], null),
          leftist.emptyLeftistMeta(),
          `Loading preset "${preset.name}"...`
        );
        for (const val of preset.values) {
          model.insert(val, rec, `Insert ${val}: `);
        }
        leftist.emitLeftistSnapshot(rec, model.root ? [model.root] : [], {
          statsRoot: model.root,
          text: `Preset "${preset.name}" ready.`
        });
        engine.runOperation(rec.snapshots, {
          nextState: leftist.makeLeftistState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: `Preset "${preset.name}" (${preset.values.join(', ')})`
        });
      };

      const presetCtrl = ui.createPresetControl({
        presets: PRESETS,
        id: 'leftist-preset-select',
        getState,
        onSelect: handlePreset
      });

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert value(s) along the right spine and restore weight-biased leftist order',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete Min',
        color: 'rose',
        title: 'Delete minimum element (Root) and merge subheaps',
        onClick: handleDeleteMin
      });
      const minBtn = ui.createBtn({
        label: 'Minimum',
        color: 'sky',
        title: 'Show minimum element at the root O(1)',
        onClick: handleMinimum
      });
      const mergeBtn = ui.createBtn({
        label: 'Merge',
        color: 'orange',
        title: 'Generate two random heaps and merge them along the right spine',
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
      const undoBtn = ui.createUndoButton({ appId: 'leftist', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the entire heap',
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
          const isEmpty = !leftist.extractHeapRoot(domainState);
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
