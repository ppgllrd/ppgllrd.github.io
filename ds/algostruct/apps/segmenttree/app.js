(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const st = AlgoStruct.domains.segmenttree;

  const PRESETS = Object.freeze([
    { id: 'balanced', name: 'Balanced (8)', op: 'sum', values: [5, 2, 7, 3, 8, 1, 6, 4] },
    { id: 'nonpow2', name: 'Non-Power of 2 (6)', op: 'sum', values: [3, 9, 2, 6, 5, 8] },
    { id: 'negatives', name: 'Signed Min (7)', op: 'min', values: [4, -3, 7, -1, 5, -6, 2] },
    { id: 'peaks', name: 'Max Peaks (8)', op: 'max', values: [12, 4, 19, 8, 15, 2, 11, 6] }
  ]);

  function buildInitialST() {
    const p0 = PRESETS[0];
    const model = new st.SegmentTreeModel(p0.values, p0.op);
    const state = model.getState();
    const rec = new core.TraceRecorder(state, st.emptySTMeta(), st.descriptor.defaultStatus);
    return { state, snapshots: rec.snapshots };
  }

  function parseRangeInput(inputEl, engine, n) {
    const raw = (inputEl?.value || '').trim();
    if (!raw) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('Please enter a query range L, R (e.g. 2, 5).');
      return null;
    }
    const parts = raw.split(/[\s,;.\-]+/).filter(Boolean);
    if (parts.length !== 2) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('Enter two 0-based indices L, R (e.g. 1, 4).');
      return null;
    }
    const l = parseInt(parts[0], 10);
    const r = parseInt(parts[1], 10);
    if (!Number.isInteger(l) || !Number.isInteger(r) || String(l) !== parts[0] || String(r) !== parts[1]) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('Range bounds L and R must be integers.');
      return null;
    }
    if (l < 0 || r >= n || l > r) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus(`Range must satisfy 0 ≤ L ≤ R ≤ ${n - 1}.`);
      return null;
    }
    return { l, r };
  }

  AlgoStruct.registerApp('segmenttree', {
    descriptor: st.descriptor,
    layoutEngine: st.SegmentTreeLayout,
    sceneCompiler: st.SegmentTreeSceneCompiler,
    initialViewOpts: {
      showIndices: true,
      showTreeArray: false
    },
    viewOptionDefs: [
      { key: 'showIndices', label: 'Idx', title: 'Show 1-based tree[] index badge on each node', relayout: false },
      { key: 'showTreeArray', label: 'tree[]', title: 'Show 1-indexed backing array tree[1..] below A[]', relayout: true }
    ],
    buildInitial: buildInitialST,
    undo: {
      instant: false,
      mapNextState: restored => st.cloneState(restored),
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(st.cloneState(domainState), st.emptySTMeta());
        st.emitSTSnapshot(rec, restored, { text: 'Undo successful.', isCleanup: true });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = st.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Base Array A[]', value: stats.arrayText },
          { label: 'Root Aggregate', value: stats.rootText },
          { label: 'Tree Geometry', value: stats.heightText }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (!payload) return;
      if (payload.kind === 'array') {
        toolbarApi?.setIndexAndValue?.(String(payload.index), String(payload.value));
        engine.setStatus(`Selected A[${payload.index}] = ${payload.value}.`);
      } else if (payload.kind === 'node') {
        toolbarApi?.setRangeValue?.(`${payload.l}, ${payload.r}`);
        if (payload.isLeaf) {
          toolbarApi?.setIndexAndValue?.(String(payload.l), String(payload.value));
        }
        engine.setStatus(`Selected [${payload.l}, ${payload.r}] → ${payload.value}.`);
      }
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const idxCtrl = ui.createLabeledInput({
        preset: 'index',
        id: 'st-idx-input',
        onEnter: () => handleUpdate()
      });
      const valCtrl = ui.createLabeledInput({
        preset: 'intValue',
        id: 'st-val-input',
        onEnter: () => handleUpdate()
      });
      const rangeCtrl = ui.createLabeledInput({
        id: 'st-range-input',
        label: 'Range',
        placeholder: 'L, R',
        title: 'Inclusive 0-based query range L, R (e.g. 1, 5). Enter = Query.',
        className: 'w-entry-sm',
        inputMode: 'numeric',
        onEnter: () => handleQuery()
      });
      const opCtrl = ui.createSelect({
        id: 'st-op-select',
        label: 'Op',
        title: 'Associative combine operation (Sum, Min, or Max).',
        className: 'w-select-sm',
        value: PRESETS[0].op,
        options: [
          { value: 'sum', label: 'Sum' },
          { value: 'min', label: 'Min' },
          { value: 'max', label: 'Max' }
        ],
        onChange: nextOp => handleOpChange(nextOp)
      });

      const startRecorder = state =>
        new core.TraceRecorder(st.cloneState(state), st.emptySTMeta());

      const handleUpdate = () => {
        if (engine.isBusy()) return;
        const prevState = st.cloneState(getState());
        if (!prevState.arr.length) return;
        const pos = ui.parseIndexInput(idxCtrl.input, engine, prevState.arr.length);
        if (pos === null) return;
        const val = ui.parseIntInput(valCtrl.input, engine, { min: -999, max: 999 });
        if (val === null) return;

        const model = new st.SegmentTreeModel(prevState.arr, prevState.op, prevState);
        const rec = startRecorder(prevState);
        model.update(pos, val, rec);
        const nextState = model.getState();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          clearInputsOnSuccess: true,
          logText: `Update(${pos}, ${val})`
        });
      };

      const handleQuery = () => {
        if (engine.isBusy()) return;
        const prevState = st.cloneState(getState());
        if (!prevState.arr.length) return;
        const range = parseRangeInput(rangeCtrl.input, engine, prevState.arr.length);
        if (!range) return;

        const model = new st.SegmentTreeModel(prevState.arr, prevState.op, prevState);
        const rec = startRecorder(prevState);
        const res = model.query(range.l, range.r, rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `${model.getOp().label}[${range.l}..${range.r}] -> ${res?.answer}`
        });
      };

      const handleBuild = () => {
        if (engine.isBusy()) return;
        const prevState = st.cloneState(getState());
        if (!prevState.arr.length) return;
        const model = new st.SegmentTreeModel([], prevState.op);
        const rec = new core.TraceRecorder(model.getState(), st.emptySTMeta());
        model.buildAnimated(prevState.arr, prevState.op, rec);

        engine.runOperation(rec.snapshots, {
          nextState: model.getState(),
          instant,
          recordHistory: false,
          logText: `Build (${model.getOp().label})`
        });
      };

      const handleOpChange = nextOp => {
        if (engine.isBusy()) return;
        const prevState = st.cloneState(getState());
        const model = new st.SegmentTreeModel([], nextOp);
        if (!prevState.arr.length) {
          const nextState = model.getState();
          const rec = new core.TraceRecorder(nextState, st.emptySTMeta(), `Operation set to ${st.getOp(nextOp).label}.`);
          engine.runOperation(rec.snapshots, {
            nextState,
            instant: true,
            recordHistory: false
          });
          return;
        }
        const rec = new core.TraceRecorder(model.getState(), st.emptySTMeta());
        model.buildAnimated(prevState.arr, nextOp, rec);
        engine.runOperation(rec.snapshots, {
          nextState: model.getState(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Op -> ${st.getOp(nextOp).label}`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const prevState = st.cloneState(getState());
        const model = new st.SegmentTreeModel([], preset.op);
        const rec = new core.TraceRecorder(model.getState(), st.emptySTMeta(), `Loading "${preset.name}"...`);
        model.buildAnimated(preset.values, preset.op, rec);
        engine.runOperation(rec.snapshots, {
          nextState: model.getState(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Preset: ${preset.name}`
        });
      };

      const handleRandom = () => {
        if (engine.isBusy()) return;
        const prevState = st.cloneState(getState());
        const op = opCtrl.select.value || prevState.op || 'sum';
        const len = 5 + Math.floor(Math.random() * 4);
        const vals = [];
        for (let i = 0; i < len; i++) {
          const v = op === 'min' ? Math.floor(Math.random() * 29) - 9 : Math.floor(Math.random() * 20) + 1;
          vals.push(v);
        }
        const model = new st.SegmentTreeModel([], op);
        const rec = new core.TraceRecorder(model.getState(), st.emptySTMeta(), 'Building random Segment Tree...');
        model.buildAnimated(vals, op, rec);
        engine.runOperation(rec.snapshots, {
          nextState: model.getState(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Random [${vals.join(', ')}]`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevState = st.cloneState(getState());
        const model = new st.SegmentTreeModel([], prevState.op);
        const nextState = model.getState();
        const shouldRecord = prevState.arr.length > 0;
        const rec = new core.TraceRecorder(nextState, st.emptySTMeta(), 'Segment Tree cleared. Ready.');
        engine.runOperation(rec.snapshots, {
          nextState,
          instant: true,
          recordHistory: shouldRecord,
          prevStateForHistory: shouldRecord ? prevState : undefined,
          logText: shouldRecord ? 'Cleared Segment Tree' : undefined
        });
      };

      const updateBtn = ui.createBtn({
        label: 'Update',
        color: 'emerald',
        title: 'Point update A[Index] = Value and recompute ancestors in O(log n)',
        onClick: handleUpdate
      });
      const queryBtn = ui.createBtn({
        label: 'Query',
        color: 'sky',
        title: 'Run Sum / Min / Max query over inclusive Range [L, R] in O(log n)',
        onClick: handleQuery
      });
      const buildBtn = ui.createBtn({
        label: 'Build',
        color: 'teal',
        title: 'Animate bottom-up O(n) build of the segment tree from A[]',
        onClick: handleBuild
      });
      const presetCtrl = ui.createPresetControl({
        id: 'st-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Generate a random array (5–8 elements) and build its Segment Tree',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'segmenttree', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear the Segment Tree',
        onClick: handleClear
      });

      const row = ui.el('div', { className: 'toolbar-row' }, [
        idxCtrl.wrapper,
        valCtrl.wrapper,
        updateBtn,
        ui.createDivider(),
        rangeCtrl.wrapper,
        queryBtn,
        opCtrl.wrapper,
        buildBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        randomBtn,
        ui.createDivider(),
        instantCtrl.wrapper,
        ui.createDivider(),
        undoBtn,
        clearBtn
      ]);

      return {
        element: row,
        clearInputs() {
          idxCtrl.input.value = '';
          valCtrl.input.value = '';
          rangeCtrl.input.value = '';
        },
        setIndexAndValue(i, v) {
          idxCtrl.input.value = i;
          valCtrl.input.value = v;
        },
        setRangeValue(val) {
          rangeCtrl.input.value = val;
        },
        update({ isBusy, canUndo, domainState }) {
          opCtrl.select.disabled = isBusy;
          randomBtn.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);

          const isEmpty = !(domainState?.arr?.length > 0);
          const emptyHint = 'Disabled: the segment tree is empty.';
          ui.setBtnAvailability(updateBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(queryBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(buildBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the segment tree is already empty.');
          undoBtn.disabled = isBusy || !canUndo;

          if (domainState?.op && opCtrl.select.value !== domainState.op) {
            opCtrl.select.value = domainState.op;
          }
        }
      };
    }
  });
})(globalThis);
