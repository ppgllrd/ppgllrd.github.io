(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.findcycle;
  const gt = AlgoStruct.families.graphTraversal;
  const snapshots = gt.createTraversalSnapshots;
  const repopulateSelect = (selectEl, values, selectedValue) =>
    ui.repopulateSelect(selectEl, values, selectedValue);

  function buildInitialFindCycle() {
    const state = domain.createEmptyState('stemCycle', 'A', 'DFT');
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  AlgoStruct.registerApp('findcycle', {
    descriptor: domain.descriptor,
    layoutEngine: domain.FindCycleLayout,
    sceneCompiler: domain.FindCycleSceneCompiler,
    initialViewOpts: { showPseudocode: true },
    viewOptionDefs: [
      {
        key: 'showPseudocode',
        label: 'Pseudocode',
        type: 'checkbox',
        relayout: true,
        title: 'Show or hide the live Cycle Finder pseudocode panel.'
      }
    ],

    buildInitial: buildInitialFindCycle,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('stemCycle', 'A', 'DFT');
      const graph = domain.getActiveGraph(st);
      const unprocText = st.unprocessed?.length ? `{${st.unprocessed.join(', ')}}` : '∅';
      const parentText = st.dictOrder?.length
        ? st.dictOrder.map(([k, v]) => `${k}→${v === null ? 'null' : v}`).join(', ')
        : '∅';
      const cycleText = st.verdict === true
        ? st.cycle.join(' → ')
        : st.verdict === false
          ? '[] (Acyclic)'
          : '—';
      return {
        metaText: `|V|=${graph.nodes.length} · |E|=${graph.edges.length} · ${st.method}`,
        rows: [
          { label: 'Graph', value: `${graph.name} (|V|=${graph.nodes.length}, |E|=${graph.edges.length})` },
          { label: 'Method', value: `${st.method} (${st.method === 'BFT' ? 'Queue' : 'Stack'})` },
          { label: 'Start', value: st.source || '—' },
          { label: 'unprocessed', value: unprocText },
          { label: 'parentOf', value: parentText },
          { label: 'Cycle', value: cycleText }
        ]
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || !payload.vertex || engine.isBusy()) return;
      toolbarApi?.handleVertexClick?.(payload.vertex);
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;
      let lastGraphKey = null;

      const initGraph = domain.getPreset('stemCycle');
      const initVerts = gt.getVertexIds(initGraph);

      const syncControls = st => {
        if (!toolbar || !st) return;
        const graph = domain.getActiveGraph(st);
        const verts = gt.getVertexIds(graph);
        const presetEl = toolbar.refs?.preset?.select;
        const methodEl = toolbar.refs?.method?.select;
        const sourceEl = toolbar.refs?.source?.select;

        if (presetEl && st.presetId !== 'random' && presetEl.value !== st.presetId) {
          presetEl.value = st.presetId;
        }
        if (methodEl && methodEl.value !== st.method) {
          methodEl.value = st.method;
        }
        const graphKey = `${st.presetId}:${verts.join(',')}`;
        if (lastGraphKey !== graphKey) {
          repopulateSelect(sourceEl, verts.length ? verts : ['—'], st.source || '—');
          lastGraphKey = graphKey;
        } else if (sourceEl && st.source && verts.includes(st.source)) {
          sourceEl.value = st.source;
        }
      };

      const execute = (action, overrideVal) => {
        if (engine.isBusy()) return;
        const prevState = getState();
        const model = domain.createModel(prevState);

        let scenes = [];
        let isMutating = false;
        let logText = '';
        let forceInstant = false;

        if (action === 'preset') {
          const nextId = overrideVal || toolbar?.refs?.preset?.select?.value || 'stemCycle';
          scenes = model.selectPreset(nextId);
          isMutating = true;
          forceInstant = true;
          logText = `graph(${domain.getPreset(nextId).name})`;
        } else if (action === 'random') {
          scenes = model.generateRandom();
          isMutating = true;
          forceInstant = true;
          logText = 'randomGraph()';
        } else if (action === 'method') {
          const m = overrideVal || toolbar?.refs?.method?.select?.value || 'DFT';
          scenes = model.setMethod(m);
          isMutating = true;
          forceInstant = true;
          logText = `method(${m})`;
        } else if (action === 'source') {
          const src = overrideVal || toolbar?.refs?.source?.select?.value || prevState.source;
          scenes = model.setSource(src);
          isMutating = false;
          forceInstant = true;
          logText = `start(${src})`;
        } else if (action === 'run') {
          const src = overrideVal || toolbar?.refs?.source?.select?.value || prevState.source;
          scenes = model.runCheck(src);
          isMutating = true;
          logText = `findCycle(${model.getState().method})`;
        } else if (action === 'reset') {
          if (!prevState.hasRun) return;
          scenes = model.reset();
          isMutating = true;
          forceInstant = true;
          logText = 'reset()';
        }

        if (!scenes.length) return;
        const nextState = model.getState();
        const snaps = snapshots(scenes, nextState);
        engine.runOperation(snaps, {
          instant: forceInstant || instant,
          recordHistory: isMutating,
          prevStateForHistory: prevState,
          nextState,
          logText
        });
      };

      const presetOptions = domain.CYCLE_PRESETS.map(p => ({ value: p.id, label: p.name }));
      const methodOptions = [
        { value: 'DFT', label: 'DFT (Stack)' },
        { value: 'BFT', label: 'BFT (Queue)' }
      ];
      const vertOptions = initVerts.map(v => ({ value: v, label: v }));
      const whenNotRun = ({ domainState }) => !domainState?.hasRun;

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'preset',
            type: 'select',
            id: 'findcycle-preset-select',
            label: 'Graph',
            className: 'w-select-md',
            value: initGraph.id,
            options: presetOptions,
            title: 'Select an undirected graph preset.',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'indigo',
            title: 'Generate a random planar cyclic or acyclic graph.',
            onClick: () => execute('random')
          },
          {
            ref: 'method',
            type: 'select',
            id: 'findcycle-method-select',
            label: 'Method',
            className: 'w-select-sm',
            value: 'DFT',
            options: methodOptions,
            title: 'Choose DFT (Stack) or BFT (Queue).',
            onChange: val => execute('method', val)
          },
          {
            ref: 'source',
            type: 'select',
            id: 'findcycle-source-select',
            label: 'Start',
            className: 'w-select-sm',
            value: initGraph.defaultSource,
            options: vertOptions,
            title: 'Choose the first candidate vertex in unprocessed.',
            onChange: val => execute('source', val)
          },
          {
            ref: 'run',
            type: 'button',
            label: 'Find Cycle',
            color: 'emerald',
            title: 'Run step-by-step cycle detection and extraction.',
            onClick: () => execute('run')
          },
          { type: 'divider' },
          {
            ref: 'reset',
            type: 'button',
            label: 'Reset',
            color: 'slate',
            title: 'Restore unprocessed vertices and clear extracted cycle.',
            onClick: () => execute('reset'),
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: Run Find Cycle first.'
          },
          {
            type: 'instant',
            onChange: checked => {
              instant = Boolean(checked);
            }
          },
          { type: 'divider' },
          {
            type: 'undo',
            appId: 'findcycle',
            title: 'Undo the last graph or cycle search change (Ctrl+Z).'
          }
        ],
        { engine, getState }
      );

      syncControls(getState());
      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        syncControls,
        handleVertexClick(vertex) {
          if (toolbar.refs?.source?.select) toolbar.refs.source.select.value = vertex;
          execute('run', vertex);
        },
        update(info) {
          const st = info?.domainState || getState();
          syncControls(st);
          toolbar.update({ ...info, domainState: st });
        }
      };
    }
  });
})(globalThis);
