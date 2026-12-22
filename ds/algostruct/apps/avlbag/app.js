(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const avlbag = AlgoStruct.domains.avlbag;

  const INITIAL_VALUES = [30, 15, 50, 15, 10, 20, 30,5,15, 10, 55, 25,5,10,0,5,5,0];

  const PRESETS = [
    { id: 'sample', name: 'Sample (6 / 9)', values: INITIAL_VALUES },
    { id: 'multiplicity', name: 'High Multiplicity', values: [25, 25, 10, 40, 25, 40, 10] },
    { id: 'rotations', name: 'Rotation Sequence', values: [10, 20, 30, 30, 40, 50, 20, 60] },
    { id: 'pairs', name: 'Ordered Pairs', values: [50, 50, 20, 20, 70, 70, 10, 10, 30, 30] }
  ];

  const createRecorder = (state, text = '') =>
    new core.TraceRecorder(state, avlbag.emptyAVLBagMeta(), text, 0, { getLayoutKey: s => s });

  function buildInitialAVLBag() {
    const bag = new avlbag.AVLBag(null);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) bag.insert(v, silent);
    const rec = createRecorder(bag.root, avlbag.descriptor.defaultStatus);
    return { state: bag.root, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('avlbag', {
    descriptor: avlbag.descriptor,
    layoutEngine: avlbag.AVLBagLayout,
    sceneCompiler: avlbag.AVLBagSceneCompiler,
    initialViewOpts: {
      structView: false,
      showBalanceFactor: false,
      showNulls: true
    },
    viewOptionDefs: [
      { key: 'showBalanceFactor', label: 'BF', title: 'Toggle Balance Factor badges', relayout: false },
      { key: 'showNulls', label: 'Nulls', title: 'Toggle Null child indicators', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle internal memory implementation view', relayout: true }
    ],
    buildInitial: buildInitialAVLBag,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createRecorder(domainState);
        rec.emit(restored, { meta: avlbag.emptyAVLBagMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = avlbag.TreeUtils.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'elements()', value: stats.elements },
          { label: 'multiplicities()', value: stats.multiplicities },
          { label: 'size()', value: stats.size },
          { label: 'Level-order', value: stats.level }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.elem === 'number') {
        toolbarApi?.setInputValue?.(String(payload.elem));
        const bfStr = payload.bf > 0 ? `+${payload.bf}` : `${payload.bf}`;
        engine.setStatus(
          `Selected ${payload.elem} (×${payload.count}) — Height: ${payload.height}, BF: ${bfStr}, Depth: ${payload.depth}, Subtree nodes: ${payload.size}`
        );
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const valCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'avlbag-val-input',
        onEnter: () => handleInsert()
      });

      const parseValues = (singleOnly = false) =>
        ui.parseIntListInput(valCtrl.input, engine, {
          singleOnly,
          singleMessage: 'occurrences accepts a single integer element.',
          min: -9999,
          max: 99999,
          duration: 750
        });

      const handleInsert = () => {
        if (engine.isBusy()) return;
        const nums = parseValues(false);
        if (!nums) return;
        const domainState = getState();
        const bag = new avlbag.AVLBag(domainState);
        const recorder = createRecorder(bag.root);
        for (const v of nums) bag.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: bag.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `insert: ${nums.join(', ')}`
        });
      };

      const handleDelete = () => {
        if (engine.isBusy()) return;
        const nums = parseValues(false);
        if (!nums) return;
        const domainState = getState();
        const bag = new avlbag.AVLBag(domainState);
        const recorder = createRecorder(bag.root);
        for (const v of nums) bag.delete(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: bag.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `delete: ${nums.join(', ')}`
        });
      };

      const handleOccurrences = () => {
        if (engine.isBusy()) return;
        const nums = parseValues(true);
        if (!nums) return;
        const domainState = getState();
        const bag = new avlbag.AVLBag(domainState);
        const recorder = createRecorder(bag.root);
        const res = bag.occurrences(nums[0], recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: bag.root,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `occurrences(${nums[0]}) → ${res}`
        });
      };

      const handleExtreme = side => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const bag = new avlbag.AVLBag(domainState);
        const recorder = createRecorder(bag.root);
        const res = bag.findExtreme(side, recorder);
        const opName = side === 'L' ? 'minimum()' : 'maximum()';
        engine.runOperation(recorder.snapshots, {
          nextState: bag.root,
          instant,
          recordHistory: false,
          logText: res ? `${opName} → ${res.elem} (×${res.count})` : `${opName} → empty`
        });
      };

      const runDemo = (setupElems, actionFn, setupMsg, logMsg) => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const bag = new avlbag.AVLBag(null);
        const silent = { emit() {} };
        for (const v of setupElems) bag.insert(v, silent);
        const recorder = createRecorder(bag.root, setupMsg);
        actionFn(bag, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: bag.root,
          instant: false,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: logMsg
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const bag = new avlbag.AVLBag(null);
        const pool = [];
        for (let i = 0; i < 6; i++) pool.push(Math.floor(Math.random() * 89) + 10);
        const seq = [];
        for (let i = 0; i < 10; i++) {
          seq.push(pool[Math.floor(Math.random() * pool.length)]);
        }
        const recorder = createRecorder(null);
        for (const v of seq) bag.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: bag.root,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random (${seq.join(', ')})`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const bag = new avlbag.AVLBag(null);
        const recorder = createRecorder(null, `Loading preset "${preset.name}"...`);
        for (const v of preset.values) bag.insert(v, recorder);
        engine.runOperation(recorder.snapshots, {
          nextState: bag.root,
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
          engine.resetView(null, 'Bag cleared. Ready.', 'Cleared bag');
        } else {
          engine.resetView(null, 'Bag cleared. Ready.');
        }
      };

      const insertBtn = ui.createBtn({
        label: 'insert',
        color: 'emerald',
        title: 'Insert element(s); increments count if present',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'delete',
        color: 'rose',
        title: 'Decrement occurrence count (or remove node when count reaches 1)',
        onClick: handleDelete
      });
      const occBtn = ui.createBtn({
        label: 'occurrences',
        color: 'sky',
        title: 'Return total occurrences of element (0 if absent)',
        onClick: handleOccurrences
      });
      const minBtn = ui.createBtn({
        label: 'minimum',
        color: 'indigo',
        title: 'Find minimum element',
        onClick: () => handleExtreme('L')
      });
      const maxBtn = ui.createBtn({
        label: 'maximum',
        color: 'indigo',
        title: 'Find maximum element',
        onClick: () => handleExtreme('R')
      });

      const demoLL = ui.createBtn({
        label: 'Right',
        color: 'purple',
        title: 'Demo: Right Rotation (LL Line)',
        onClick: () =>
          runDemo(
            [30, 30, 20],
            (b, r) => b.insert(10, r),
            'Setup: 30(×2) -> 20. Next: insert(10) [LL Case -> Right Rotation]',
            'Demo: Right Rotation (LL)'
          )
      });
      const demoLR = ui.createBtn({
        label: 'Left-Right',
        color: 'purple',
        title: 'Demo: Double Left-Right Rotation (LR Zig-Zag)',
        onClick: () =>
          runDemo(
            [30, 10, 10],
            (b, r) => b.insert(20, r),
            'Setup: 30 -> 10(×2). Next: insert(20) [LR Case -> Double Rotation]',
            'Demo: Left-Right Rotation (LR)'
          )
      });
      const demoRR = ui.createBtn({
        label: 'Left',
        color: 'purple',
        title: 'Demo: Left Rotation (RR Line)',
        onClick: () =>
          runDemo(
            [10, 20, 20],
            (b, r) => b.insert(30, r),
            'Setup: 10 -> 20(×2). Next: insert(30) [RR Case -> Left Rotation]',
            'Demo: Left Rotation (RR)'
          )
      });
      const demoRL = ui.createBtn({
        label: 'Right-Left',
        color: 'purple',
        title: 'Demo: Double Right-Left Rotation (RL Zig-Zag)',
        onClick: () =>
          runDemo(
            [10, 30, 30],
            (b, r) => b.insert(20, r),
            'Setup: 10 -> 30(×2). Next: insert(20) [RL Case -> Double Rotation]',
            'Demo: Right-Left Rotation (RL)'
          )
      });
      const demoDel = ui.createBtn({
        label: 'Del Rot',
        color: 'purple',
        title: 'Demo: Deletion triggering rotation',
        onClick: () =>
          runDemo(
            [20, 10, 30, 30, 40],
            (b, r) => b.delete(10, r),
            'Setup: 20, 10, 30(×2), 40. Next: delete(10) [Triggers Left Rotation at 20]',
            'Demo: Delete triggering rotation'
          )
      });

      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Generate random AVLBag with duplicate occurrences',
        onClick: handleRandom
      });
      const presetCtrl = ui.createPresetControl({
        id: 'avlbag-preset-select',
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
      const undoBtn = ui.createUndoButton({ appId: 'avlbag', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the bag',
        onClick: handleClear
      });

      const actionButtons = [
        insertBtn,
        deleteBtn,
        occBtn,
        minBtn,
        maxBtn,
        demoLL,
        demoLR,
        demoRR,
        demoRL,
        demoDel,
        randomBtn,
        clearBtn
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        valCtrl.wrapper,
        insertBtn,
        deleteBtn,
        occBtn,
        minBtn,
        maxBtn,
        ui.createDivider(),
        demoLL,
        demoLR,
        demoRR,
        demoRL,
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
          valCtrl.input.value = '';
        },
        setInputValue(val) {
          valCtrl.input.value = val;
        },
        update({ isBusy, canUndo, domainState }) {
          for (const b of actionButtons) b.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !domainState;
          const emptyHint = 'Disabled: the bag is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(occBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(minBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(maxBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the bag is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
