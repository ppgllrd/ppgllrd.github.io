(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const singly = AlgoStruct.domains.singly;

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample [12, 24, 37, 45]', values: [12, 24, 37, 45] },
    { id: 'sorted', name: 'Sorted [5, 15, 25, 35, 45]', values: [5, 15, 25, 35, 45] },
    { id: 'unsorted', name: 'Unsorted [40, 10, 85, 22]', values: [40, 10, 85, 22] },
    { id: 'single', name: 'Single Node [99]', values: [99] },
    { id: 'empty', name: 'Empty (NULL)', values: [] }
  ]);

  function buildListState(values) {
    return Object.freeze((values || []).map(val => new singly.SinglyListNode(val)));
  }

  function buildInitialSingly() {
    const items = buildListState(PRESETS[0].values);
    const model = new singly.SinglyLinkedListModel(items);
    const recorder = new singly.SinglySnapshotRecorder(items);
    recorder.emit(singly.descriptor.defaultStatus, model.buildBaseNodes(), {
      statsItems: items,
      keepStatus: true,
      preserveLinks: true
    });
    return { state: items, snapshots: recorder.snapshots };
  }

  AlgoStruct.registerApp('singly', {
    descriptor: singly.descriptor,
    layoutEngine: singly.SinglyLayout,
    sceneCompiler: singly.SinglySceneCompiler,
    initialViewOpts: {},
    viewOptionDefs: [],
    buildInitial: buildInitialSingly,
    undo: {
      instant: true,
      buildSnapshots(restored) {
        const model = new singly.SinglyLinkedListModel(restored);
        const recorder = new singly.SinglySnapshotRecorder(restored);
        recorder.emit('Undo successful.', model.buildBaseNodes(), {
          statsItems: restored,
          visualOnly: false,
          preserveLinks: true
        });
        return recorder.snapshots;
      }
    },
    getStats(domainState) {
      const size = singly.SinglyListUtils.getSize(domainState);
      const first = singly.SinglyListUtils.getFirst(domainState);
      const arr = singly.SinglyListUtils.toArray(domainState);
      const sorted = singly.SinglyListUtils.isSortedAscending(domainState);

      return {
        metaText: `Size: ${size} | First: ${first !== null ? first : '-'}`,
        rows: [
          { label: 'Elements', value: arr.length ? `[${arr.join(', ')}]` : 'empty' },
          { label: 'Length', value: String(size) },
          { label: 'p_first', value: first !== null ? String(first) : 'NULL' },
          { label: 'Sorted ascending', value: sorted ? 'Yes' : 'No' }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (payload && typeof payload.e === 'number') {
        const idxStr = payload.index !== undefined ? String(payload.index) : '';
        toolbarApi?.setInputs(String(payload.e), idxStr);
        engine.setStatus(`Selected node ${payload.e} at index ${payload.index ?? '-'} — ready for Get, Set, Insert, or Delete.`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const valueCtrl = ui.createLabeledInput({
        preset: 'intValue',
        id: 'singly-value-input',
        title: 'Integer value (-9999..99999). Enter = Append, Shift+Enter = Prepend.'
      });
      valueCtrl.input.addEventListener?.('keydown', e => {
        if (e.key === 'Enter') {
          if (e.shiftKey) handlePrepend();
          else handleAppend();
        }
      });

      const indexCtrl = ui.createLabeledInput({
        preset: 'index',
        id: 'singly-index-input',
        onEnter: () => {
          if (valueCtrl.input.value.trim() !== '') handleInsert();
          else handleGet();
        }
      });

      const parseVal = () => {
        const raw = valueCtrl.input.value.trim();
        if (!raw || !/^-?\d+$/.test(raw)) {
          ui.flashInputError(valueCtrl.input, 600);
          valueCtrl.input.focus?.();
          engine.setStatus('Please enter a valid integer value.');
          return null;
        }
        const num = parseInt(raw, 10);
        if (num < -9999 || num > 99999) {
          ui.flashInputError(valueCtrl.input, 600);
          valueCtrl.input.focus?.();
          engine.setStatus('Value must be between -9999 and 99999.');
          return null;
        }
        return num;
      };

      const parseIdx = allowEnd => {
        const domainState = getState();
        const size = domainState.length;
        const maxAllowed = allowEnd ? size : size - 1;
        const raw = indexCtrl.input.value.trim();

        if (!allowEnd && size === 0) {
          ui.flashInputError(indexCtrl.input, 600);
          indexCtrl.input.focus?.();
          engine.setStatus('List is empty.');
          return null;
        }
        if (!raw || !/^-?\d+$/.test(raw)) {
          ui.flashInputError(indexCtrl.input, 600);
          indexCtrl.input.focus?.();
          engine.setStatus(`Please enter a valid index (0..${maxAllowed}).`);
          return null;
        }
        const idx = parseInt(raw, 10);
        if (idx < 0 || idx > maxAllowed) {
          ui.flashInputError(indexCtrl.input, 600);
          indexCtrl.input.focus?.();
          engine.setStatus(`Index out of bounds (expected 0..${maxAllowed}).`);
          return null;
        }
        return idx;
      };

      const runOp = (fn, opts) => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const model = new singly.SinglyLinkedListModel(domainState);
        const recorder = new singly.SinglySnapshotRecorder(domainState);
        const result = fn(model, recorder);
        const logMsg = typeof opts.logText === 'function' ? opts.logText(result) : opts.logText;

        engine.runOperation(recorder.snapshots, {
          instant: opts.instant !== undefined ? opts.instant : instant,
          clearInputsOnSuccess: Boolean(opts.clearInputs),
          recordHistory: opts.recordHistory,
          prevStateForHistory: domainState,
          logText: logMsg
        });
      };

      const handleAppend = () => {
        if (engine.isBusy()) return;
        const val = parseVal();
        if (val === null) return;
        runOp((m, r) => m.append(val, r), {
          recordHistory: true,
          clearInputs: true,
          logText: `Append(${val})`
        });
      };

      const handlePrepend = () => {
        if (engine.isBusy()) return;
        const val = parseVal();
        if (val === null) return;
        runOp((m, r) => m.prepend(val, r), {
          recordHistory: true,
          clearInputs: true,
          logText: `Prepend(${val})`
        });
      };

      const handleInsert = () => {
        if (engine.isBusy()) return;
        const val = parseVal();
        if (val === null) return;
        const idx = parseIdx(true);
        if (idx === null) return;
        runOp((m, r) => m.insert(idx, val, r), {
          recordHistory: true,
          clearInputs: true,
          logText: `Insert(${idx}, ${val})`
        });
      };

      const handleSortedInsert = () => {
        const domainState = getState();
        if (engine.isBusy() || !singly.SinglyListUtils.isSortedAscending(domainState)) return;
        const val = parseVal();
        if (val === null) return;
        runOp((m, r) => m.sortedInsert(val, r), {
          recordHistory: true,
          clearInputs: true,
          logText: `SortedInsert(${val})`
        });
      };

      const handleGet = () => {
        if (engine.isBusy()) return;
        const idx = parseIdx(false);
        if (idx === null) return;
        runOp((m, r) => m.get(idx, r), {
          recordHistory: false,
          logText: got => `Get(${idx}) -> ${got}`
        });
      };

      const handleSet = () => {
        if (engine.isBusy()) return;
        const val = parseVal();
        if (val === null) return;
        const idx = parseIdx(false);
        if (idx === null) return;
        runOp((m, r) => m.set(idx, val, r), {
          recordHistory: true,
          clearInputs: true,
          logText: `Set(${idx}, ${val})`
        });
      };

      const handleDelete = () => {
        if (engine.isBusy()) return;
        const idx = parseIdx(false);
        if (idx === null) return;
        runOp((m, r) => m.deleteAt(idx, r), {
          recordHistory: true,
          clearInputs: true,
          logText: removed => `Delete(${idx}) -> ${removed}`
        });
      };

      const handleSize = () => {
        if (engine.isBusy()) return;
        runOp((m, r) => m.length(r), {
          recordHistory: false,
          logText: size => `Size() -> ${size}`
        });
      };

      const handleNew = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const recorder = new singly.SinglySnapshotRecorder(singly.EMPTY_SLL_ITEMS);
        recorder.emit('Visualization only: a new empty list has been initialized for practice.', [], {
          firstId: null,
          statsItems: singly.EMPTY_SLL_ITEMS,
          preserveLinks: true
        });
        engine.runOperation(recorder.snapshots, {
          instant: true,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: 'New() -> empty list'
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const hadItems = getState().length > 0;
        runOp((m, r) => m.clear(r), {
          recordHistory: hadItems,
          logText: 'Clear()'
        });
      };

      const handleBuildRandom = () => {
        if (engine.isBusy()) return;
        const domainState = getState();
        const R = singly.SINGLY_VISUAL.random;
        const sz = Math.floor(Math.random() * R.sizeRange) + R.minSize;
        const vals = [];
        while (vals.length < sz) {
          const v = Math.floor(Math.random() * R.valueRange) + R.minValue;
          if (!vals.includes(v)) vals.push(v);
        }
        if (Math.random() < R.sortedProbability) vals.sort((a, b) => a - b);

        const nextItems = Object.freeze(vals.map(v => new singly.SinglyListNode(v)));
        const model = new singly.SinglyLinkedListModel(nextItems);
        const recorder = new singly.SinglySnapshotRecorder(nextItems);
        recorder.emit('Visualization only: a random sample list has been created for practice.', model.buildBaseNodes(), {
          statsItems: nextItems,
          preserveLinks: true
        });

        engine.runOperation(recorder.snapshots, {
          instant: true,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Build Random [${vals.join(', ')}]`
        });
      };

      const handlePreset = preset => {
        if (engine.isBusy()) return false;
        const domainState = getState();
        const nextItems = buildListState(preset.values);
        const model = new singly.SinglyLinkedListModel(nextItems);
        const recorder = new singly.SinglySnapshotRecorder(nextItems);
        recorder.emit(`Loaded preset "${preset.name}".`, model.buildBaseNodes(), {
          firstId: nextItems[0]?.id ?? null,
          statsItems: nextItems,
          preserveLinks: true
        });
        engine.runOperation(recorder.snapshots, {
          instant: true,
          recordHistory: true,
          prevStateForHistory: domainState,
          logText: `Preset "${preset.name}"`
        });
      };

      const presetCtrl = ui.createPresetControl({
        presets: PRESETS,
        id: 'singly-preset-select',
        getState,
        onSelect: handlePreset
      });

      const appendBtn = ui.createBtn({
        label: 'Append',
        color: 'emerald',
        title: 'Append value at the tail of the list',
        onClick: handleAppend
      });
      const prependBtn = ui.createBtn({
        label: 'Prepend',
        color: 'emerald',
        title: 'Prepend value at the head of the list',
        onClick: handlePrepend
      });
      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'sky',
        title: 'Insert value at the given 0-based index',
        onClick: handleInsert
      });
      const sortedBtn = ui.createBtn({
        label: 'Sorted Insert',
        color: 'sky',
        title: 'Sorted Insert: insert value preserving ascending order',
        onClick: handleSortedInsert
      });
      const getBtn = ui.createBtn({
        label: 'Get',
        color: 'violet',
        title: 'Read element at the given 0-based index',
        onClick: handleGet
      });
      const setBtn = ui.createBtn({
        label: 'Set',
        color: 'sky',
        title: 'Replace element at the given 0-based index',
        onClick: handleSet
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete node at the given 0-based index',
        onClick: handleDelete
      });
      const sizeBtn = ui.createBtn({
        label: 'Size',
        color: 'violet',
        title: 'Compute list length by traversing from p_first',
        onClick: handleSize
      });
      const newBtn = ui.createBtn({
        label: 'New',
        color: 'amber',
        title: 'Create a new empty singly linked list',
        onClick: handleNew
      });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Free all nodes and reset p_first to NULL',
        onClick: handleClear
      });
      const randomBtn = ui.createBtn({
        label: 'Build Random',
        color: 'amber',
        title: 'Generate a random sample linked list',
        onClick: handleBuildRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'singly', engine, getState });

      const baseButtons = [appendBtn, prependBtn, insertBtn, getBtn, setBtn, deleteBtn, sizeBtn, newBtn, clearBtn, randomBtn];

      const row = ui.el('div', { className: 'toolbar-row' }, [
        valueCtrl.wrapper,
        indexCtrl.wrapper,
        appendBtn,
        prependBtn,
        insertBtn,
        sortedBtn,
        getBtn,
        setBtn,
        deleteBtn,
        sizeBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        newBtn,
        clearBtn,
        randomBtn,
        instantCtrl.wrapper,
        ui.createDivider(),
        undoBtn
      ]);

      return {
        element: row,
        clearInputs() {
          valueCtrl.input.value = '';
          indexCtrl.input.value = '';
        },
        setInputs(valStr, idxStr) {
          valueCtrl.input.value = valStr;
          indexCtrl.input.value = idxStr;
        },
        update({ isBusy, canUndo, domainState }) {
          for (const b of baseButtons) b.disabled = isBusy;
          const isEmpty = !(domainState?.length > 0);
          const emptyHint = 'Disabled: the list is empty.';
          ui.setBtnAvailability(getBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(setBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the list is already empty.');
          const sortedOk = singly.SinglyListUtils.isSortedAscending(domainState);
          ui.setBtnAvailability(
            sortedBtn,
            isBusy,
            !sortedOk,
            'Disabled: the current list is not sorted ascending.'
          );
          presetCtrl.sync(domainState, isBusy);
          undoBtn.disabled = isBusy || !canUndo;
        }
      };
    }
  });
})(globalThis);
