(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const heap = AlgoStruct.domains.heap;

  function buildInitialHeap() {
    const model = new heap.MinHeapModel([]);
    const silent = { emit() {} };
    for (const v of [8, 15, 22, 30, 18, 25]) {
      model.insert(v, silent);
    }
    const rec = new core.TraceRecorder(model.items, heap.emptyHeapMeta(), heap.descriptor.defaultStatus);
    return { state: model.items, snapshots: rec.snapshots };
  }

  function performUndo(engine, domainState) {
    if (engine.isBusy()) return;
    const restored = engine.restoreHistory();
    if (!restored) return;
    const rec = new core.TraceRecorder(domainState, heap.emptyHeapMeta());
    rec.emit(restored, { meta: heap.emptyHeapMeta(), text: 'Undo successful.' });
    engine.runOperation(rec.snapshots, {
      nextState: restored,
      instant: false,
      recordHistory: false,
      logText: 'Undo'
    });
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
    onUndo: performUndo,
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
        id: 'heap-value-input',
        label: 'Integer value(s)',
        srOnlyLabel: true,
        placeholder: 'e.g. 25 or 10,20,30',
        title: 'Enter an integer or comma-separated integers (Enter = Insert)',
        className: 'w-heap',
        onEnter: () => handleInsert()
      });

      const parseNums = ({ allowEmpty = false } = {}) => {
        const raw = inputCtrl.input.value.trim();
        if (!raw) {
          if (allowEmpty) return [];
          ui.flashInputError(inputCtrl.input, 750);
          engine.setStatus('Please enter an integer first.');
          return null;
        }
        const parts = raw.split(/[\s,;]+/).filter(Boolean);
        const out = [];
        for (const p of parts) {
          if (!/^-?\d+$/.test(p)) {
            ui.flashInputError(inputCtrl.input, 750);
            engine.setStatus(`Invalid integer: "${p}"`);
            return null;
          }
          const num = parseInt(p, 10);
          if (num < -9999 || num > 99999) {
            ui.flashInputError(inputCtrl.input, 750);
            engine.setStatus('Values must be between -9999 and 99999.');
            return null;
          }
          out.push(num);
        }
        return out;
      };

      const handleInsert = () => {
        const vals = parseNums();
        if (!vals || engine.isBusy()) return;
        const domainState = getState();
        const model = new heap.MinHeapModel(domainState);
        const rec = new core.TraceRecorder(model.items, heap.emptyHeapMeta());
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
        const rec = new core.TraceRecorder(model.items, heap.emptyHeapMeta());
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
        const rec = new core.TraceRecorder(model.items, heap.emptyHeapMeta());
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
        const rec = new core.TraceRecorder([], heap.emptyHeapMeta(), 'Start Sequential Build O(n log n)');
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
        const rec = new core.TraceRecorder([], heap.emptyHeapMeta());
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
        const rec = new core.TraceRecorder(model.items, heap.emptyHeapMeta());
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
      const undoBtn = ui.createBtn({
        label: 'Undo',
        color: 'violet',
        title: 'Undo last modification (Ctrl+Z)',
        onClick: () => performUndo(engine, getState())
      });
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
        update({ isBusy, canUndo }) {
          for (const b of actionButtons) b.disabled = isBusy;
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
