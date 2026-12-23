(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const qt = AlgoStruct.domains.quadtree;

  const PRESETS = Object.freeze([
    {
      id: 'clustered',
      name: 'Clustered (8)',
      cap: 1,
      points: [
        [20, 22],
        [78, 25],
        [18, 76],
        [72, 72],
        [32, 34],
        [84, 82],
        [24, 15],
        [68, 66]
      ]
    },
    {
      id: 'balanced',
      name: 'Balanced (8)',
      cap: 2,
      points: [
        [15, 20],
        [35, 30],
        [70, 20],
        [85, 40],
        [20, 75],
        [40, 82],
        [65, 68],
        [82, 85]
      ]
    },
    {
      id: 'deep',
      name: 'Deep Split (7)',
      cap: 1,
      points: [
        [10, 10],
        [30, 28],
        [40, 38],
        [45, 42],
        [75, 25],
        [22, 80],
        [80, 80]
      ]
    },
    {
      id: 'bucket3',
      name: 'Bucket Cap 3 (10)',
      cap: 3,
      points: [
        [12, 18],
        [26, 22],
        [38, 15],
        [18, 36],
        [72, 20],
        [82, 32],
        [22, 74],
        [35, 82],
        [68, 72],
        [84, 84]
      ]
    }
  ]);

  function buildInitialQT() {
    const p0 = PRESETS[0];
    const model = new qt.QuadtreeModel(p0.cap);
    const silent = { emit() {} };
    for (const [x, y] of p0.points) {
      model.insert(x, y, silent);
    }
    const state = model.getState();
    const rec = new core.TraceRecorder(state, qt.emptyQTMeta(), qt.descriptor.defaultStatus);
    return { state, snapshots: rec.snapshots };
  }

  function parsePointInput(inputEl, engine) {
    const raw = (inputEl?.value || '').trim();
    if (!raw) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('Please enter a point x, y (0..100).');
      return null;
    }
    const parts = raw.split(/[\s,;()]+/).filter(Boolean);
    if (parts.length !== 2) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('Enter two coordinates x, y (e.g. 25, 60).');
      return null;
    }
    const x = parseInt(parts[0], 10);
    const y = parseInt(parts[1], 10);
    if (Number.isNaN(x) || Number.isNaN(y) || String(x) !== parts[0] || String(y) !== parts[1]) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('Point coordinates must be integers in 0..100.');
      return null;
    }
    if (x < 0 || x > 100 || y < 0 || y > 100) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('Coordinates must be between 0 and 100.');
      return null;
    }
    return { x, y };
  }

  function parseRangeInput(inputEl, engine) {
    const raw = (inputEl?.value || '').trim();
    if (!raw) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('Please enter a query rectangle x1, y1, x2, y2 (0..100).');
      return null;
    }
    const parts = raw.split(/[\s,;()]+/).filter(Boolean);
    if (parts.length !== 4) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('Enter four coordinates: x1, y1, x2, y2 (e.g. 15, 15, 65, 65).');
      return null;
    }
    const nums = parts.map(p => parseInt(p, 10));
    if (nums.some((n, i) => Number.isNaN(n) || String(n) !== parts[i] || n < 0 || n > 100)) {
      ui.flashInputError?.(inputEl, 700);
      engine.setStatus('All range coordinates must be integers in 0..100.');
      return null;
    }
    return { x1: nums[0], y1: nums[1], x2: nums[2], y2: nums[3] };
  }

  AlgoStruct.registerApp('quadtree', {
    descriptor: qt.descriptor,
    layoutEngine: qt.QuadtreeLayout,
    sceneCompiler: qt.QuadtreeSceneCompiler,
    initialViewOpts: {
      showLabels: true,
      showNulls: true,
      structView: false
    },
    viewOptionDefs: [
      { key: 'showLabels', label: 'Coords', title: 'Toggle (x, y) labels on 2D points', relayout: false },
      { key: 'showNulls', label: 'Nulls', title: 'Toggle null child indicators in Implementation view', relayout: false },
      { key: 'structView', label: 'Implementation', title: 'Toggle QuadNode memory struct layout [pts* | NW | NE | SW | SE]', relayout: true }
    ],
    buildInitial: buildInitialQT,
    undo: {
      instant: false,
      mapNextState: restored => qt.cloneState(restored),
      buildSnapshots(restored, domainState) {
        const rec = new core.TraceRecorder(qt.cloneState(domainState), qt.emptyQTMeta());
        qt.emitQTSnapshot(rec, restored, { text: 'Undo successful.', isCleanup: true });
        return rec.snapshots;
      }
    },
    getStats(domainState) {
      const stats = qt.formatSummary(domainState);
      return {
        metaText: stats.summary,
        rows: [
          { label: 'Points', value: stats.pointsText },
          { label: 'Tree Stats', value: stats.treeStats },
          { label: 'Bucket Capacity', value: stats.capacityText }
        ]
      };
    },
    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || engine.isBusy()) return;
      const state = toolbarApi?.getDomainState?.();

      const findNodeById = (node, id) => {
        if (!node) return null;
        if (node.id === id) return node;
        if (node.divided && node.children) {
          for (const qk of qt.QUAD_KEYS) {
            const hit = findNodeById(node.children[qk], id);
            if (hit) return hit;
          }
        }
        return null;
      };

      const findLeafContainingPoint = (node, ptId) => {
        if (!node) return null;
        if (!node.divided && (node.points || []).some(p => p.id === ptId)) return node;
        if (node.divided && node.children) {
          for (const qk of qt.QUAD_KEYS) {
            const hit = findLeafContainingPoint(node.children[qk], ptId);
            if (hit) return hit;
          }
        }
        return null;
      };

      const emitHighlight = (metaOverrides, statusText) => {
        if (!state?.root) {
          engine.setStatus(statusText);
          return;
        }
        const rec = {
          snaps: [],
          emit(st, extra) {
            this.snaps.push({
              state: st,
              meta: extra.meta,
              text: extra.text,
              pause: extra.pause ?? 0,
              speed: extra.speed ?? 1,
              kind: 'step',
              status: 'update'
            });
          }
        };
        qt.emitQTSnapshot(rec, state, { ...metaOverrides, text: statusText });
        engine.runOperation(rec.snaps, { instant: true, recordHistory: false });
        engine.setStatus(statusText);
      };

      if (payload.kind === 'point') {
        toolbarApi?.setPointValue?.(`${payload.x}, ${payload.y}`);
        const leaf =
          (payload.leafId !== undefined ? findNodeById(state?.root, payload.leafId) : null) ||
          findLeafContainingPoint(state?.root, payload.id);
        const statusText = leaf
          ? `Selected point (${payload.x}, ${payload.y}) in leaf #${leaf.id}.`
          : `Selected point (${payload.x}, ${payload.y}).`;
        emitHighlight(
          {
            nodeStates: leaf ? { [leaf.id]: 'found' } : {},
            pointStates: { [payload.id]: 'found' },
            selectedNodeIds: leaf ? [leaf.id] : [],
            selectedPointIds: [payload.id],
            resultPill: {
              text: leaf ? `(${payload.x}, ${payload.y}) ↔ Leaf #${leaf.id}` : `Selected (${payload.x}, ${payload.y})`,
              tone: 'found'
            }
          },
          statusText
        );
      } else if (payload.kind === 'node') {
        toolbarApi?.setRangeValue?.(`${payload.x}, ${payload.y}, ${payload.x + payload.w}, ${payload.y + payload.h}`);
        const nd = findNodeById(state?.root, payload.id);
        const pts = nd && !nd.divided ? nd.points || [] : [];
        if (pts.length === 1) {
          const p = pts[0];
          toolbarApi?.setPointValue?.(`${p.x}, ${p.y}`);
          emitHighlight(
            {
              nodeStates: { [payload.id]: 'found' },
              pointStates: { [p.id]: 'found' },
              selectedNodeIds: [payload.id],
              selectedPointIds: [p.id],
              resultPill: { text: `Leaf #${payload.id} ↔ (${p.x}, ${p.y})`, tone: 'found' }
            },
            `Selected leaf #${payload.id} containing (${p.x}, ${p.y}).`
          );
        } else if (pts.length > 1) {
          const pointStates = {};
          for (const p of pts) pointStates[p.id] = 'found';
          emitHighlight(
            {
              nodeStates: { [payload.id]: 'found' },
              pointStates,
              selectedNodeIds: [payload.id],
              selectedPointIds: pts.map(p => p.id),
              resultPill: { text: `Leaf #${payload.id} (${pts.length} pts)`, tone: 'found' }
            },
            `Selected leaf #${payload.id} with ${pts.length} points.`
          );
        } else {
          emitHighlight(
            {
              nodeStates: { [payload.id]: 'visiting' },
              selectedNodeIds: [payload.id],
              resultPill: {
                text: `Node #${payload.id} [${payload.x}..${payload.x + payload.w}, ${payload.y}..${payload.y + payload.h}]`,
                tone: 'info'
              }
            },
            `Selected node #${payload.id} [${payload.x}..${payload.x + payload.w}, ${payload.y}..${payload.y + payload.h}].`
          );
        }
      }
    },
    onBackgroundClick(engine, toolbarApi) {
      if (engine.isBusy()) return;
      const state = toolbarApi?.getDomainState?.();
      if (!state?.root) return;
      const rec = {
        snaps: [],
        emit(st, extra) {
          this.snaps.push({
            state: st,
            meta: extra.meta,
            text: extra.text,
            pause: 0,
            speed: 1,
            kind: 'step',
            status: 'clear'
          });
        }
      };
      qt.emitQTSnapshot(rec, state, { text: 'Ready.', isCleanup: true });
      engine.runOperation(rec.snaps, { instant: true, recordHistory: false });
    },
    createToolbar({ engine, getState }) {
      let instant = false;

      const pointCtrl = ui.createLabeledInput({
        id: 'qt-point-input',
        label: 'Point',
        placeholder: 'x, y',
        title: '2D point coordinates x, y (0..100). Enter = Insert.',
        className: 'w-entry-sm',
        inputMode: 'numeric',
        onEnter: () => handleInsert()
      });
      const rangeCtrl = ui.createLabeledInput({
        id: 'qt-range-input',
        label: 'Range',
        placeholder: 'x1,y1,x2,y2',
        title: 'Query rectangle x1, y1, x2, y2 (0..100). Enter = Query.',
        className: 'w-entry-md',
        inputMode: 'numeric',
        onEnter: () => handleQuery()
      });
      const capCtrl = ui.createSelect({
        id: 'qt-cap-select',
        label: 'Cap',
        title: 'Bucket capacity per leaf before subdividing into 4 quadrants.',
        className: 'w-select-sm',
        value: String(PRESETS[0].cap),
        options: [
          { value: '1', label: '1' },
          { value: '2', label: '2' },
          { value: '3', label: '3' },
          { value: '4', label: '4' }
        ],
        onChange: v => handleCapChange(parseInt(v, 10))
      });

      const startRecorder = state =>
        new core.TraceRecorder(qt.cloneState(state), qt.emptyQTMeta());

      const handleInsert = () => {
        if (engine.isBusy()) return;
        const pt = parsePointInput(pointCtrl.input, engine);
        if (!pt) return;
        const prevState = qt.cloneState(getState());
        const model = new qt.QuadtreeModel(prevState.capacity, prevState);
        const rec = startRecorder(prevState);
        const res = model.insert(pt.x, pt.y, rec);
        const nextState = model.getState();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: res.inserted,
          prevStateForHistory: res.inserted ? prevState : undefined,
          clearInputsOnSuccess: true,
          logText: res.inserted ? `Insert(${pt.x}, ${pt.y})` : `Duplicate(${pt.x}, ${pt.y})`
        });
      };

      const handleDelete = () => {
        if (engine.isBusy()) return;
        const pt = parsePointInput(pointCtrl.input, engine);
        if (!pt) return;
        const prevState = qt.cloneState(getState());
        const model = new qt.QuadtreeModel(prevState.capacity, prevState);
        const rec = startRecorder(prevState);
        const removed = model.delete(pt.x, pt.y, rec);
        const nextState = model.getState();

        engine.runOperation(rec.snapshots, {
          nextState,
          instant,
          recordHistory: removed,
          prevStateForHistory: removed ? prevState : undefined,
          clearInputsOnSuccess: true,
          logText: removed ? `Delete(${pt.x}, ${pt.y})` : undefined
        });
      };

      const handleSearch = () => {
        if (engine.isBusy()) return;
        const pt = parsePointInput(pointCtrl.input, engine);
        if (!pt) return;
        const prevState = qt.cloneState(getState());
        const model = new qt.QuadtreeModel(prevState.capacity, prevState);
        const rec = startRecorder(prevState);
        const hit = model.search(pt.x, pt.y, rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: hit ? `Search(${pt.x}, ${pt.y}) -> Found` : `Search(${pt.x}, ${pt.y}) -> Miss`
        });
      };

      const handleQuery = () => {
        if (engine.isBusy()) return;
        const box = parseRangeInput(rangeCtrl.input, engine);
        if (!box) return;
        const prevState = qt.cloneState(getState());
        const model = new qt.QuadtreeModel(prevState.capacity, prevState);
        const rec = startRecorder(prevState);
        const found = model.rangeQuery(box.x1, box.y1, box.x2, box.y2, rec);

        engine.runOperation(rec.snapshots, {
          nextState: prevState,
          instant,
          recordHistory: false,
          clearInputsOnSuccess: true,
          logText: `Query(${box.x1},${box.y1},${box.x2},${box.y2}) -> ${found.length}`
        });
      };

      const handleCapChange = newCap => {
        if (engine.isBusy()) return;
        const prevState = qt.cloneState(getState());
        const existingPts = qt.collectPoints(prevState.root);
        const model = new qt.QuadtreeModel(newCap);
        const rec = new core.TraceRecorder(model.getState(), qt.emptyQTMeta(), `Rebuilding with Cap = ${newCap}...`);
        for (const p of existingPts) {
          model.insert(p.x, p.y, rec);
        }
        engine.runOperation(rec.snapshots, {
          nextState: model.getState(),
          instant: existingPts.length === 0 ? true : instant,
          recordHistory: prevState.capacity !== newCap,
          prevStateForHistory: prevState.capacity !== newCap ? prevState : undefined,
          logText: `Capacity -> ${newCap}`
        });
      };

      const handlePreset = preset => {
        if (!preset || engine.isBusy()) return false;
        const prevState = qt.cloneState(getState());
        const model = new qt.QuadtreeModel(preset.cap);
        const rec = new core.TraceRecorder(model.getState(), qt.emptyQTMeta(), `Loading "${preset.name}"...`);
        for (const [x, y] of preset.points) {
          model.insert(x, y, rec);
        }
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
        const prevState = qt.cloneState(getState());
        const cap = parseInt(capCtrl.select.value, 10) || prevState.capacity || 1;
        const model = new qt.QuadtreeModel(cap);
        const rec = new core.TraceRecorder(model.getState(), qt.emptyQTMeta(), 'Building random Quadtree...');
        const seen = new Set();
        const count = 7;
        while (seen.size < count) {
          const x = 6 + Math.floor(Math.random() * 88);
          const y = 6 + Math.floor(Math.random() * 88);
          const key = `${x},${y}`;
          if (!seen.has(key)) {
            seen.add(key);
            model.insert(x, y, rec);
          }
        }
        engine.runOperation(rec.snapshots, {
          nextState: model.getState(),
          instant,
          recordHistory: true,
          prevStateForHistory: prevState,
          logText: `Random (${count} points)`
        });
      };

      const handleClear = () => {
        if (engine.isBusy()) return;
        const prevState = qt.cloneState(getState());
        const model = new qt.QuadtreeModel(prevState.capacity);
        const nextState = model.getState();
        const hasPts = qt.collectPoints(prevState.root).length > 0;
        const rec = new core.TraceRecorder(nextState, qt.emptyQTMeta(), 'Quadtree cleared. Ready.');
        engine.runOperation(rec.snapshots, {
          nextState,
          instant: true,
          recordHistory: hasPts,
          prevStateForHistory: hasPts ? prevState : undefined,
          logText: hasPts ? 'Cleared Quadtree' : undefined
        });
      };

      const insertBtn = ui.createBtn({
        label: 'Insert',
        color: 'emerald',
        title: 'Insert point (x, y) into the Quadtree, subdividing if bucket capacity is reached',
        onClick: handleInsert
      });
      const deleteBtn = ui.createBtn({
        label: 'Delete',
        color: 'rose',
        title: 'Delete point (x, y) and merge sibling leaves when possible',
        onClick: handleDelete
      });
      const searchBtn = ui.createBtn({
        label: 'Search',
        color: 'sky',
        title: 'Search for point (x, y) descending NW/NE/SW/SE',
        onClick: handleSearch
      });
      const queryBtn = ui.createBtn({
        label: 'Query',
        color: 'teal',
        title: 'Run rectangular range query over x1, y1, x2, y2',
        onClick: handleQuery
      });
      const presetCtrl = ui.createPresetControl({
        id: 'qt-preset-select',
        presets: PRESETS,
        value: PRESETS[0].id,
        getState,
        onSelect: handlePreset
      });
      const randomBtn = ui.createBtn({
        label: 'Random',
        color: 'amber',
        title: 'Generate 7 random points in [0..100]²',
        onClick: handleRandom
      });
      const instantCtrl = ui.createInstantToggle({
        checked: false,
        onChange: v => {
          instant = v;
        }
      });
      const undoBtn = ui.createUndoButton({ appId: 'quadtree', engine, getState });
      const clearBtn = ui.createBtn({
        label: 'Clear',
        color: 'slate',
        title: 'Clear all points from the Quadtree',
        onClick: handleClear
      });

      const row = ui.el('div', { className: 'toolbar-row' }, [
        pointCtrl.wrapper,
        insertBtn,
        deleteBtn,
        searchBtn,
        ui.createDivider(),
        rangeCtrl.wrapper,
        queryBtn,
        ui.createDivider(),
        presetCtrl.wrapper,
        randomBtn,
        capCtrl.wrapper,
        ui.createDivider(),
        instantCtrl.wrapper,
        ui.createDivider(),
        undoBtn,
        clearBtn
      ]);

      return {
        element: row,
        clearInputs() {
          pointCtrl.input.value = '';
          rangeCtrl.input.value = '';
        },
        setPointValue(val) {
          pointCtrl.input.value = val;
        },
        setRangeValue(val) {
          rangeCtrl.input.value = val;
        },
        getDomainState() {
          return getState();
        },
        update({ isBusy, canUndo, domainState }) {
          insertBtn.disabled = isBusy;
          randomBtn.disabled = isBusy;
          capCtrl.select.disabled = isBusy;
          presetCtrl.sync(domainState, isBusy);

          const isEmpty = qt.collectPoints(domainState?.root).length === 0;
          const emptyHint = 'Disabled: the quadtree is empty.';
          ui.setBtnAvailability(deleteBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(searchBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(queryBtn, isBusy, isEmpty, emptyHint);
          ui.setBtnAvailability(clearBtn, isBusy, isEmpty, 'Disabled: the quadtree is already empty.');
          undoBtn.disabled = isBusy || !canUndo;

          if (domainState?.capacity && String(domainState.capacity) !== capCtrl.select.value) {
            capCtrl.select.value = String(domainState.capacity);
          }
        }
      };
    }
  });
})(globalThis);
