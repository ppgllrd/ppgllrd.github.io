(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const sl = AlgoStruct.domains.skiplist;

  const createRecorder = (state, text = '') =>
    new core.TraceRecorder(state, sl.emptyMeta(), text, 0, { getLayoutKey: s => s });

  const STRUCTURE_PRESETS = [
    { id: 'initial', name: 'Sample (8)', specs: sl.PRESETS.initial.specs },
    {
      id: 'express',
      name: 'Tall Express Tower (7)',
      specs: [[10, 1], [20, 2], [30, 1], [40, 5], [50, 1], [60, 2], [70, 1]]
    },
    {
      id: 'binary',
      name: 'Binary Skip Spine (7)',
      specs: [[10, 1], [20, 2], [30, 1], [40, 3], [50, 1], [60, 2], [70, 1]]
    },
    {
      id: 'bridges',
      name: 'Express Bridges (6)',
      specs: [[8, 2], [16, 1], [24, 1], [32, 3], [48, 1], [64, 2]]
    }
  ];

  function buildInitial() {
    const state = sl.buildFromSpecs(STRUCTURE_PRESETS[0].specs, sl.MAX_LEVEL, sl.DEFAULT_P);
    const rec = createRecorder(state, sl.descriptor.defaultStatus);
    return { state, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('skiplist', {
    descriptor: sl.descriptor,
    layoutEngine: sl.SkipListLayout,
    sceneCompiler: sl.SkipListSceneCompiler,
    initialViewOpts: {
      structView: false,
      showNulls: true,
      showUpdates: true
    },
    viewOptionDefs: [
      { key: 'showNulls', label: 'Nulls', title: 'Toggle trailing null pointer indicators', relayout: false },
      { key: 'showUpdates', label: 'update[]', title: 'Toggle update[i] predecessor badges during insert/delete', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle Java Node<T>[] next array struct view', relayout: true }
    ],
    buildInitial,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createRecorder(domainState);
        rec.emit(restored, { meta: sl.emptyMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = sl.collectStats(domainState);
      const rows = [
        { label: 'L0 (Sorted Elements)', value: stats.values.length ? stats.values.join(' → ') : '∅' },
        ...stats.levelsSummary.map(item => ({ label: `Level L${item.level}`, value: item.text }))
      ];
      return {
        metaText: stats.summary,
        rows
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.value === 'number') {
        toolbarApi?.setInputValue(String(payload.value));
        engine.setStatus(`Copied element ${payload.value} (height ${payload.height}) into input.`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      let forcedHeight = 'auto';

      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'skiplist-value-input',
        onEnter: () => handleInsert()
      });
      const rangeHiCtrl = ui.createLabeledInput({
        preset: 'compactInt',
        id: 'skiplist-range-hi',
        label: 'To:',
        placeholder: 'e.g. 55',
        title: 'Upper bound for Range(lo, hi) scan.',
        onEnter: () => handleRange()
      });
      const heightSelect = ui.createSelect({
        id: 'skiplist-height-select',
        label: 'H',
        className: 'w-select-sm',
        title: 'Tower height for Insert (Auto = coin flips, or pick fixed 1..6).',
        value: 'auto',
        options: [
          { value: 'auto', label: 'Auto' },
          ...Array.from({ length: sl.MAX_LEVEL }, (_, i) => ({ value: String(i + 1), label: `${i + 1}` }))
        ],
        onChange: v => {
          forcedHeight = v;
        }
      });
      const probSelect = ui.createSelect({
        id: 'skiplist-prob-select',
        label: 'p',
        className: 'w-select-sm',
        title: 'Promotion probability p for random coin flips.',
        value: '0.5',
        options: [
          { value: '0.5', label: '0.5' },
          { value: '0.25', label: '0.25' }
        ],
        onChange: v => {
          if (engine.isBusy()) return;
          const st = getState();
          const nextP = Number(v) === 0.25 ? 0.25 : 0.5;
          if (st.p === nextP) return;
          const nextState = Object.freeze({ ...st, p: nextP });
          const rec = createRecorder(st);
          rec.emit(nextState, { meta: sl.emptyMeta(), text: `Set promotion probability p = ${nextP}.` });
          engine.runOperation(rec.snapshots, {
            nextState,
            instant: true,
            recordHistory: false,
            logText: `p = ${nextP}`
          });
        }
      });

      const parseValues = (singleOnly = false) =>
        ui.parseIntListInput(inputCtrl.input, engine, {
          singleOnly,
          singleMessage: 'Please enter a single integer.',
          min: -9999,
          max: 99999,
          duration: 750
        });

      const handleInsert = () => {
        const values = parseValues(false);
        if (!values || engine.isBusy()) return;
        const domainState = getState();
        const instance = new sl.SkipList(domainState);
        const rec = createRecorder(instance._snap());
        const opts = forcedHeight !== 'auto' ? { forcedHeight: Number(forcedHeight) } : {};
        for (const v of values) instance.insert(v, rec, opts);
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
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
        const instance = new sl.SkipList(domainState);
        const rec = createRecorder(instance._snap());
        for (const v of values) instance.delete(v, rec);
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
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
        const instance = new sl.SkipList(domainState);
        const rec = createRecorder(instance._snap());
        instance.search(values[0], rec);
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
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
          singleMessage: 'Enter a single upper-bound integer in To:.',
          min: -9999,
          max: 99999,
          duration: 750
        });
        if (!hiVals) return;
        const domainState = getState();
        const instance = new sl.SkipList(domainState);
        const rec = createRecorder(instance._snap());
        const seq = instance.rangeSearch(loVals[0], hiVals[0], rec);
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
          instant,
          recordHistory: false,
          logText: `Range [${loVals[0]}, ${hiVals[0]}] -> [${seq.join(', ')}]`
        });
      };

      const handleMin = () => {
        if (engine.isBusy()) return;
        const instance = new sl.SkipList(getState());
        const rec = createRecorder(instance._snap());
        const m = instance.findMin(rec);
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
          instant,
          recordHistory: false,
          logText: m !== null ? `Min -> ${m}` : undefined
        });
      };

      const handleMax = () => {
        if (engine.isBusy()) return;
        const instance = new sl.SkipList(getState());
        const rec = createRecorder(instance._snap());
        const m = instance.findMax(rec);
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
          instant,
          recordHistory: false,
          logText: m !== null ? `Max -> ${m}` : undefined
        });
      };

      const handleIterator = () => {
        if (engine.isBusy()) return;
        const instance = new sl.SkipList(getState());
        const rec = createRecorder(instance._snap());
        const seq = instance.iterator(rec);
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
          instant,
          recordHistory: false,
          logText: `Iterator -> [${seq.join(', ')}]`
        });
      };

      const runPreset = preset => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const base = sl.buildFromSpecs(preset.specs, sl.MAX_LEVEL, domainState.p || sl.DEFAULT_P);
        const instance = new sl.SkipList(base);
        const rec = createRecorder(instance._snap(), preset.msg);
        if (preset.op === 'search') instance.search(preset.val, rec);
        else if (preset.op === 'insert') instance.insert(preset.val, rec, { forcedHeight: preset.forcedHeight });
        else if (preset.op === 'delete') instance.delete(preset.val, rec);
        else if (preset.op === 'range') instance.rangeSearch(preset.lo, preset.hi, rec);
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
          instant: false,
          recordHistory: preset.op === 'insert' || preset.op === 'delete',
          prevStateForHistory: domainState,
          logText: preset.log
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const instance = new sl.SkipList(sl.createEmptyState(sl.MAX_LEVEL, domainState.p || sl.DEFAULT_P));
        const values = new Set();
        while (values.size < 9) values.add(Math.floor(Math.random() * 99) + 1);
        const arr = [...values];
        const rec = createRecorder(instance._snap());
        for (const v of arr) instance.insert(v, rec);
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random Skip List (${arr.join(', ')})`
        });
      };

      const handleStructurePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const domainState = getState();
        const instance = new sl.SkipList(sl.createEmptyState(sl.MAX_LEVEL, domainState.p || sl.DEFAULT_P));
        const rec = createRecorder(instance._snap(), `Loading preset "${preset.name}"...`);
        for (const [val, h] of preset.specs) instance.insert(val, rec, { forcedHeight: h });
        engine.runOperation(rec.snapshots, {
          nextState: instance._snap(),
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Preset: ${preset.name}`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const emptyState = sl.createEmptyState(sl.MAX_LEVEL, domainState.p || sl.DEFAULT_P);
        if (domainState.size > 0) {
          engine.pushHistory(domainState);
          engine.resetView(emptyState, 'Skip List cleared. Ready.', 'Cleared Skip List');
        } else {
          engine.resetView(emptyState, 'Skip List cleared. Ready.');
        }
      };

      const insertBtn = ui.createBtn({ label: 'Insert', color: 'emerald', title: 'Insert integer(s) with coin-flip or manual tower height', onClick: handleInsert });
      const deleteBtn = ui.createBtn({ label: 'Delete', color: 'rose', title: 'Delete integer(s) and collapse empty express levels', onClick: handleDelete });
      const searchBtn = ui.createBtn({ label: 'Search', color: 'sky', title: 'Search top-down via express lanes', onClick: handleSearch });
      const rangeBtn = ui.createBtn({ label: 'Range', color: 'cyan', title: 'Range scan [value .. To:] via express lanes and L0', onClick: handleRange });
      const minBtn = ui.createBtn({ label: 'Min', color: 'cyan', title: 'Find minimum element in O(1) at head.next[0]', onClick: handleMin });
      const maxBtn = ui.createBtn({ label: 'Max', color: 'cyan', title: 'Find maximum element dropping right to L0 tail', onClick: handleMax });
      const iterBtn = ui.createBtn({ label: 'Iterator', color: 'purple', title: 'Iterate all elements sequentially along base level L0', onClick: handleIterator });

      const demoExpress = ui.createBtn({ label: 'Express Search', color: 'purple', title: 'Demo: Search 55 jumping across L3 → L2 → L0', onClick: () => runPreset(sl.PRESETS.express) });
      const demoPromote = ui.createBtn({ label: 'Promote', color: 'purple', title: 'Demo: Insert 30 with height 5 raising active level', onClick: () => runPreset(sl.PRESETS.promote) });
      const demoDrop = ui.createBtn({ label: 'Drop', color: 'purple', title: 'Demo: Delete tallest tower 42 collapsing top level', onClick: () => runPreset(sl.PRESETS.drop) });
      const demoRange = ui.createBtn({ label: 'Range Demo', color: 'purple', title: 'Demo: Range [18..55] skipping directly to 18', onClick: () => runPreset(sl.PRESETS.range) });

      const presetCtrl = ui.createPresetControl({
        id: 'skiplist-preset-select',
        presets: STRUCTURE_PRESETS,
        value: STRUCTURE_PRESETS[0].id,
        getState,
        onSelect: handleStructurePreset
      });
      const randomBtn = ui.createBtn({ label: 'Build Random', color: 'amber', title: 'Generate a random 9-element Skip List', onClick: handleRandom });
      const instantCtrl = ui.createInstantToggle({ checked: false, onChange: v => { instant = v; } });
      const undoBtn = ui.createUndoButton({ appId: 'skiplist', engine, getState });
      const clearBtn = ui.createBtn({ label: 'Clear', color: 'slate', title: 'Clear the Skip List', onClick: handleClear });

      const actionButtons = [
        insertBtn, deleteBtn, searchBtn, rangeBtn, minBtn, maxBtn, iterBtn,
        demoExpress, demoPromote, demoDrop, demoRange, randomBtn, clearBtn
      ];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        inputCtrl.wrapper,
        insertBtn,
        deleteBtn,
        searchBtn,
        rangeHiCtrl.wrapper,
        rangeBtn,
        ui.createDivider(),
        heightSelect.wrapper,
        probSelect.wrapper,
        minBtn,
        maxBtn,
        iterBtn,
        ui.createDivider(),
        demoExpress,
        demoPromote,
        demoDrop,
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
          if (domainState && probSelect.select.value !== String(domainState.p)) {
            probSelect.select.value = String(domainState.p);
          }
          for (const b of actionButtons) b.disabled = isBusy;
          heightSelect.select.disabled = isBusy;
          probSelect.select.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);
          const isEmpty = !domainState || domainState.size === 0;
          const emptyHint = 'Disabled: the skip list is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(searchBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(rangeBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(minBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(maxBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(iterBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the skip list is already empty.');
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
