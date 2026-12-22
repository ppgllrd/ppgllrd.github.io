(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const pairingheap = AlgoStruct.domains.pairingheap;

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample (8 nodes)', values: [10, 4, 15, 7, 22, 12, 2, 19] },
    { id: 'wideFan', name: 'Wide Root Fan (8 nodes)', values: [3, 40, 30, 20, 50, 15, 60, 25] },
    { id: 'descending', name: 'Descending (Root Links)', values: [80, 65, 50, 35, 20, 10, 5] },
    { id: 'multi', name: 'Multi-Subheap (10 nodes)', values: [18, 7, 32, 14, 29, 3, 24, 41, 11, 6] }
  ]);

  function buildInitialPairing() {
    const model = new pairingheap.PairingHeapModel(null);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) {
      model.insert(v, silent);
    }
    const initState = pairingheap.makePairingState(model.root ? [model.root] : [], [0], model.root);
    const rec = new core.TraceRecorder(
      initState,
      pairingheap.emptyPairingMeta(),
      pairingheap.descriptor.defaultStatus
    );
    return { state: initState, snapshots: rec.snapshots };
  }

  function createRandomTree(n) {
    const silent = { emit() {} };
    const tempHeap = new pairingheap.PairingHeapModel(null);
    for (let i = 0; i < n; i++) {
      tempHeap.insert(Math.floor(Math.random() * 99) + 1, silent);
    }
    return tempHeap.root;
  }

  AlgoStruct.registerApp('pairingheap', {
    descriptor: pairingheap.descriptor,
    layoutEngine: pairingheap.PairingLayout,
    sceneCompiler: pairingheap.PairingSceneCompiler,
    initialViewOpts: {
      structView: false,
      showNulls: true
    },
    viewOptionDefs: [
      { key: 'showNulls', label: 'Nulls', title: 'Show inactive null pointer markers in Implementation view', relayout: false },
      {
        key: 'structView',
        label: 'Implementation',
        title: 'Toggle between multi-way tree and Left-Child / Next-Sibling memory view',
        relayout: true
      }
    ],
    buildInitial: buildInitialPairing,
    undo: {
      instant: false,
      mapNextState: restoredRoot =>
        pairingheap.makePairingState(restoredRoot ? [restoredRoot] : [], [0], restoredRoot),
      buildSnapshots(restoredRoot, domainState) {
        const currentRoot = pairingheap.extractHeapRoot(domainState);
        const initialState = pairingheap.makePairingState(currentRoot ? [currentRoot] : [], [0], currentRoot);
        const rec = new core.TraceRecorder(initialState, pairingheap.emptyPairingMeta());
        pairingheap.emitPairingSnapshot(rec, restoredRoot ? [restoredRoot] : [], {
          statsRoot: restoredRoot,
          text: 'Undo successful.'
        });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const statsRoot = domainState?.statsRoot ?? null;
      const stats = pairingheap.TreeUtils.formatSummary(statsRoot);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Level', value: stats.level },
          { label: 'Preorder', value: stats.preorder },
          { label: 'Postorder', value: stats.postorder },
          { label: 'Root Children', value: stats.children }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && !payload.isEmptySlot && typeof payload.val === 'number') {
        toolbarApi?.setInputValue(String(payload.val));
        engine.setStatus(`Selected node ${payload.val} (Depth: ${payload.depth}, Children: ${payload.childCount})`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'pairingheap-value-input',
        onEnter: () => handleInsert()
      });

      const parseInputValues = () =>
        ui.parseIntListInput(inputCtrl.input, engine, {
          min: -9999,
          max: 99999,
          duration: 750
        });

      const startRecorderForCurrentRoot = (prevRoot, initialText = '') => {
        const initState = pairingheap.makePairingState(prevRoot ? [prevRoot] : [], [0], prevRoot);
        return new core.TraceRecorder(initState, pairingheap.emptyPairingMeta(), initialText);
      };

      const handleInsert = () => {
        const values = parseInputValues();
        if (!values || engine.isBusy()) return;
        const prevRoot = pairingheap.extractHeapRoot(getState());
        const model = new pairingheap.PairingHeapModel(prevRoot);
        const rec = startRecorderForCurrentRoot(prevRoot);
        const prefixFn = val => (values.length > 1 ? `Insert ${val}: ` : '');

        for (const val of values) {
          model.insert(val, rec, prefixFn(val));
        }
        pairingheap.emitPairingSnapshot(rec, model.root ? [model.root] : [], {
          statsRoot: model.root,
          text: model.root ? `Inserted ${values.join(', ')}. Ready.` : 'Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: pairingheap.makePairingState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          clearInputsOnSuccess: true,
          logText: `Insert: ${values.join(', ')}`
        });
      };

      const handleDeleteMin = () => {
        if (engine.isBusy()) return;
        const prevRoot = pairingheap.extractHeapRoot(getState());
        const model = new pairingheap.PairingHeapModel(prevRoot);
        const rec = startRecorderForCurrentRoot(prevRoot);
        const removed = model.deleteMin(rec);

        engine.runOperation(rec.snapshots, {
          nextState: pairingheap.makePairingState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: removed !== null,
          prevStateForHistory: removed !== null ? prevRoot : undefined,
          logText: removed !== null ? `Delete Min (${removed})` : undefined
        });
      };

      const handleMinimum = () => {
        if (engine.isBusy()) return;
        const prevRoot = pairingheap.extractHeapRoot(getState());
        const model = new pairingheap.PairingHeapModel(prevRoot);
        const rec = startRecorderForCurrentRoot(prevRoot);
        const minVal = model.minimum(rec);

        engine.runOperation(rec.snapshots, {
          nextState: pairingheap.makePairingState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: false,
          logText: minVal !== null ? `Minimum -> ${minVal}` : undefined
        });
      };

      const handleMerge = () => {
        if (engine.isBusy()) return;
        const prevRoot = pairingheap.extractHeapRoot(getState());
        const model = new pairingheap.PairingHeapModel(null);
        const h1 = createRandomTree(6);
        const h2 = createRandomTree(5);
        const tree2Ids = pairingheap.TreeUtils.collectIds(h2);

        const rec = new core.TraceRecorder(
          pairingheap.makePairingState([], [], null),
          pairingheap.emptyPairingMeta(),
          'Generated two new random pairing heaps to merge.'
        );
        model.root = model.meldWithSteps(h1, h2, rec, {
          tree2Ids,
          shouldFit: false,
          statsRoot: null
        });
        pairingheap.emitPairingSnapshot(rec, [model.root], {
          statsRoot: model.root,
          shouldFit: false,
          text: 'Merge complete. Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: pairingheap.makePairingState([model.root], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: 'Merged two new random pairing heaps'
        });
      };

      const handleRandomBuild = () => {
        if (engine.isBusy()) return;
        const prevRoot = pairingheap.extractHeapRoot(getState());
        const model = new pairingheap.PairingHeapModel(null);
        const vals = Array.from({ length: 9 }, () => Math.floor(Math.random() * 99) + 1);
        const rec = new core.TraceRecorder(
          pairingheap.makePairingState([], [], null),
          pairingheap.emptyPairingMeta(),
          'Start Sequential Build O(n)'
        );

        for (const val of vals) {
          model.insert(val, rec, `Insert ${val}: `);
        }
        pairingheap.emitPairingSnapshot(rec, [model.root], {
          statsRoot: model.root,
          text: 'Random Pairing Heap Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: pairingheap.makePairingState([model.root], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: `Build Random (${vals.join(', ')})`
        });
      };

      const handleBottomUpBuild = () => {
        if (engine.isBusy()) return;
        const prevRoot = pairingheap.extractHeapRoot(getState());
        const model = new pairingheap.PairingHeapModel(null);
        const count = 12;
        const vals = Array.from({ length: count }, () => Math.floor(Math.random() * 99) + 1);
        const queue = vals.map(v => new pairingheap.PairingNode(v));

        const initTree2Ids = new Set();
        queue.forEach((n, i) => {
          if (i % 2 === 1) initTree2Ids.add(n.id);
        });

        const rec = new core.TraceRecorder(
          pairingheap.makePairingState(queue, queue.map(() => 0), null),
          pairingheap.emptyPairingMeta({ tree2Ids: initTree2Ids, shouldFit: true }),
          'Initial Queue of 1-node Heaps (Bottom-Up Pairwise O(n))'
        );

        while (queue.length > 1) {
          const h1 = queue.shift();
          const h2 = queue.shift();
          const rest = [...queue];

          const merged = model.meldWithSteps(h1, h2, rec, {
            restRoots: rest,
            tree2Ids: pairingheap.TreeUtils.collectIds(h2),
            shouldFit: true,
            speed: 2.2,
            msgPrefix: 'Merging Pair: ',
            statsRoot: null,
            labelA: 'Pair A',
            labelB: 'Pair B'
          });

          if (rest.length > 0) {
            queue.push(merged);
            const queueTree2Ids = new Set();
            queue.forEach((r, idx) => {
              if (idx % 2 === 1) pairingheap.TreeUtils.collectIds(r, queueTree2Ids);
            });
            pairingheap.emitPairingSnapshot(rec, queue, {
              statsRoot: null,
              tree2Ids: queueTree2Ids,
              shouldFit: true,
              pause: 0.4,
              text: `Pair merged (root ${merged.val}). Enqueued at back.`
            });
          } else {
            queue.push(merged);
          }
        }

        model.root = queue[0];
        pairingheap.emitPairingSnapshot(rec, [model.root], {
          statsRoot: model.root,
          shouldFit: true,
          text: 'Bottom-Up Build complete. Ready.'
        });

        engine.runOperation(rec.snapshots, {
          nextState: pairingheap.makePairingState([model.root], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: `Build Bottom-Up (${vals.join(', ')})`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevRoot = pairingheap.extractHeapRoot(getState());
        const emptyState = pairingheap.makePairingState([], [], null);
        if (prevRoot !== null) {
          engine.pushHistory(prevRoot);
          engine.resetView(emptyState, 'Heap cleared. Ready.', 'Cleared heap');
        } else {
          engine.resetView(emptyState, 'Heap cleared. Ready.');
        }
      };

      const handlePreset = preset => {
        if (engine.isBusy()) return false;
        const prevRoot = pairingheap.extractHeapRoot(getState());
        const model = new pairingheap.PairingHeapModel(null);
        const rec = new core.TraceRecorder(
          pairingheap.makePairingState([], [], null),
          pairingheap.emptyPairingMeta(),
          `Loading preset "${preset.name}"...`
        );
        for (const val of preset.values) {
          model.insert(val, rec, `Insert ${val}: `);
        }
        pairingheap.emitPairingSnapshot(rec, model.root ? [model.root] : [], {
          statsRoot: model.root,
          text: `Preset "${preset.name}" ready.`
        });
        engine.runOperation(rec.snapshots, {
          nextState: pairingheap.makePairingState(model.root ? [model.root] : [], [0], model.root),
          instant,
          recordHistory: true,
          prevStateForHistory: prevRoot,
          logText: `Preset "${preset.name}" (${preset.values.join(', ')})`
        });
      };

      const presetCtrl = ui.createPresetControl({
        presets: PRESETS,
        id: 'pairingheap-preset-select',
        getState,
        onSelect: handlePreset
      });

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert value(s) by O(1) root melding',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete Min',
        color: 'rose',
        title: 'Delete minimum element (Root) using two-pass pairing',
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
        title: 'Generate two random pairing heaps and meld them in O(1)',
        onClick: handleMerge
      });
      const randomBuildBtn = ui.createBtn({
        label: 'Build Random',
        color: 'purple',
        title: 'Sequential Insertion O(n)',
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
      const undoBtn = ui.createUndoButton({ appId: 'pairingheap', engine, getState });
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
          const isEmpty = !pairingheap.extractHeapRoot(domainState);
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
