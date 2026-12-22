(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const heap = AlgoStruct.domains.heap;

  const createHeapRecorder = (state, text = '') =>
    new core.TraceRecorder(state, heap.emptyHeapMeta(), text, 0, { getLayoutKey: s => s });

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample (7 nodes)', mode: 'insert', values: [25, 8, 15, 22, 30, 13,2] },
    { id: 'descending', name: 'Descending (Percolate Up)', mode: 'insert', values: [60, 50, 40, 30, 20, 10, 5] },
    { id: 'floyd', name: 'Floyd O(n) (11 nodes)', mode: 'buildHeap', values: [42, 19, 73, 11, 55, 28, 64, 7, 33, 91, 14] },
    { id: 'levelOrder', name: 'Sorted Level-Order (8)', mode: 'insert', values: [4, 10, 12, 20, 25, 30, 35, 45] }
  ]);

  function buildInitialHeap() {
    const model = new heap.MinHeapModel([]);
    const silent = { emit() {} };
    for (const v of PRESETS[0].values) {
      model.insert(v, silent);
    }
    const rec = createHeapRecorder(model.items, heap.descriptor.defaultStatus);
    return { state: model.items, snapshots: rec.snapshots };
  }

  AlgoStruct.registerApp('heap', {
    descriptor: heap.descriptor,
    layoutEngine: heap.HeapLayout,
    sceneCompiler: heap.HeapSceneCompiler,
    initialViewOpts: {
      showIndices: true,
      showNulls: true
    },
    viewOptionDefs: [
      { key: 'showIndices', label: 'Idx', title: 'Show array index badge (0, 1, 2...) on tree nodes', relayout: false },
      { key: 'showNulls', label: 'Nulls', title: 'Show inactive null pointer markers', relayout: false }
    ],
    buildInitial: buildInitialHeap,
    undo: {
      instant: false,
      buildSnapshots(restored, domainState) {
        const rec = createHeapRecorder(domainState);
        rec.emit(restored, { meta: heap.emptyHeapMeta(), text: 'Undo successful.' });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = heap.HeapUtils.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Array', value: stats.array },
          { label: 'Preorder', value: stats.preorder },
          { label: 'Inorder', value: stats.inorder },
          { label: 'Postorder', value: stats.postorder }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.value === 'number') {
        toolbarApi?.setInputValue(String(payload.value));
        engine.setStatus(`Selected ${payload.value} at index ${payload.index}`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;
      const inputCtrl = ui.createLabeledInput({
        preset: 'intList',
        id: 'heap-value-input',
        onEnter: () => handleInsert()
      });

      const parseNums = ({ allowEmpty = false } = {}) => {
        if (allowEmpty && !inputCtrl.input.value.trim()) return [];
        return ui.parseIntListInput(inputCtrl.input, engine, {
          min: -9999,
          max: 99999,
          duration: 750
        });
      };

      const handleInsert = () => {
        const vals = parseNums();
        if (!vals || engine.isBusy()) return;
        const domainState = getState();
        const model = new heap.MinHeapModel(domainState);
        const rec = createHeapRecorder(model.items);
        for (const v of vals) model.insert(v, rec);
        engine.runOperation(rec.snapshots, {
          nextState: model.items,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: true,
          logText: `Insert: ${vals.join(', ')}`
        });
      };

      const handleDeleteMin = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const model = new heap.MinHeapModel(domainState);
        const rec = createHeapRecorder(model.items);
        const removed = model.extractMin(rec);
        engine.runOperation(rec.snapshots, {
          nextState: model.items,
          instant,
          recordHistory: removed !== null,
          prevStateForHistory: domainState,
          logText: removed !== null ? `Delete Min (${removed})` : null
        });
      };

      const handleMinimum = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const model = new heap.MinHeapModel(domainState);
        const rec = createHeapRecorder(model.items);
        const minVal = model.minimum(rec);
        engine.runOperation(rec.snapshots, {
          nextState: model.items,
          instant,
          recordHistory: false,
          logText: minVal !== null ? `Minimum -> ${minVal}` : null
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const count = 12;
        const vals = Array.from({ length: count }, () => Math.floor(Math.random() * 99) + 1);
        const model = new heap.MinHeapModel([]);
        const rec = createHeapRecorder([], 'Start Sequential Build O(n log n)');
        for (const v of vals) {
          model.insert(v, rec);
        }
        rec.emit(model.items, {
          meta: heap.emptyHeapMeta(),
          text: 'Random Heap Ready.'
        });
        engine.runOperation(rec.snapshots, {
          nextState: model.items,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Random Heap (${vals.join(', ')})`
        });
      };

      const handleBuildHeap = () => {
        if (engine.isBusy()) return;
        const parsed = parseNums({ allowEmpty: true });
        if (parsed === null) return;
        const vals = parsed.length > 0
          ? parsed
          : Array.from({ length: 13 }, () => Math.floor(Math.random() * 99) + 1);
        const domainState = getState();
        const model = new heap.MinHeapModel([]);
        const rec = createHeapRecorder([]);
        model.buildHeap(vals, rec);
        engine.runOperation(rec.snapshots, {
          nextState: model.items,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          clearInputsOnSuccess: parsed.length > 0,
          logText: `Build Heap O(n) (${vals.join(', ')})`
        });
      };

      const handleArrayMapping = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const model = new heap.MinHeapModel(domainState);
        if (model.items.length === 0) {
          const silent = { emit() {} };
          for (let i = 0; i < 15; i++) {
            model.insert(Math.floor(Math.random() * 99) + 1, silent);
          }
        }
        const rec = createHeapRecorder(model.items);
        model.visualizeArrayMapping(rec);
        engine.runOperation(rec.snapshots, {
          nextState: model.items,
          instant,
          recordHistory: domainState.length === 0,
          prevStateForHistory: domainState,
          logText: 'Array Mapping visualization'
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        if (domainState.length > 0) {
          engine.pushHistory(domainState);
          engine.resetView([], 'Heap cleared. Ready.', 'Cleared heap');
        } else {
          engine.resetView([], 'Heap cleared. Ready.');
        }
      };

      const handlePreset = preset => {
        if (engine.isBusy()) return false;
        const domainState = getState();
        const model = new heap.MinHeapModel([]);
        const rec = createHeapRecorder([], `Loading preset "${preset.name}"...`);
        if (preset.mode === 'buildHeap') {
          model.buildHeap(preset.values, rec);
        } else {
          for (const v of preset.values) {
            model.insert(v, rec);
          }
          rec.emit(model.items, {
            meta: heap.emptyHeapMeta(),
            text: `Preset "${preset.name}" ready.`
          });
        }
        engine.runOperation(rec.snapshots, {
          nextState: model.items,
          instant,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Preset "${preset.name}" (${preset.values.join(', ')})`
        });
      };

      const presetCtrl = ui.createPresetControl({
        presets: PRESETS,
        id: 'heap-preset-select',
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
      const randomBtn = ui.createBtn({
        label: 'Build Random',
        color: 'amber',
        title: 'Sequential Insertion O(n log n)',
        onClick: handleRandom
      });
      const buildBtn = ui.createBtn({
        label: 'Build Heap',
        color: 'cyan',
        title: "Floyd's Build Heap O(n) (uses input values if given, or 13 random integers)",
        onClick: handleBuildHeap
      });
      const mappingBtn = ui.createBtn({
        label: 'Array Mapping',
        color: 'orange',
        title: 'Visualize how tree levels map to array',
        onClick: handleArrayMapping
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'heap', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the heap',
        onClick: handleClear
      });

      const actionButtons = [insertBtn, deleteBtn, minBtn, randomBtn, buildBtn, mappingBtn, clearBtn];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        inputCtrl.wrapper,
        insertBtn,
        deleteBtn,
        minBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        randomBtn,
        buildBtn,
        mappingBtn,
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
          const isEmpty = !(domainState?.length > 0);
          const emptyHint = 'Disabled: the heap is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(minBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(mappingBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the heap is already empty.');
          presetCtrl.sync(domainState, isBusy);
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
