(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.bicolor;
  const gt = AlgoStruct.families.graphTraversal;
  const snapshots = gt.createTraversalSnapshots;
  const repopulateSelect = (selectEl, values, selectedValue) =>
    ui.repopulateSelect(selectEl, values, selectedValue);

  function buildInitialBiColor() {
    const state = domain.createEmptyState('bipartiteSample', 'A', 'DFT');
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  AlgoStruct.registerApp('bicolor', {
    descriptor: domain.descriptor,
    layoutEngine: domain.BiColorLayout,
    sceneCompiler: domain.BiColorSceneCompiler,
    initialViewOpts: { showPseudocode: true },
    viewOptionDefs: [
      {
        key: 'showPseudocode',
        label: 'Pseudocode',
        type: 'checkbox',
        relayout: true,
        title: 'Show or hide the live 2-Coloring pseudocode panel.'
      }
    ],

    buildInitial: buildInitialBiColor,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('bipartiteSample', 'A', 'DFT');
      const graph = domain.getActiveGraph(st);
      const colorText = st.dictOrder?.length
        ? st.dictOrder.map(([k, v]) => `${k}→${v}`).join(', ')
        : '∅';
      const verdictText = st.verdict === true
        ? 'true (Bi-Colored)'
        : st.verdict === false
          ? `false (Conflict at ${st.conflict?.vertex || '?'})`
          : '—';
      return {
        metaText: `|V|=${graph.nodes.length} · |E|=${graph.edges.length} · ${st.method}`,
        rows: [
          { label: 'Graph', value: `${graph.name} (|V|=${graph.nodes.length}, |E|=${graph.edges.length})` },
          { label: 'Method', value: `${st.method} (${st.method === 'BFT' ? 'Queue' : 'Stack'})` },
          { label: 'Source', value: st.source },
          { label: 'colorOf', value: colorText },
          { label: 'biColored', value: verdictText }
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

      const initGraph = domain.getPreset('bipartiteSample');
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
          repopulateSelect(sourceEl, verts, st.source);
          lastGraphKey = graphKey;
        } else if (sourceEl && verts.includes(st.source)) {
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
          const nextId = overrideVal || toolbar?.refs?.preset?.select?.value || 'bipartiteSample';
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
          logText = `source(${src})`;
        } else if (action === 'run') {
          const src = overrideVal || toolbar?.refs?.source?.select?.value || prevState.source;
          scenes = model.runCheck(src);
          isMutating = true;
          logText = `biColor(${src}, ${model.getState().method})`;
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

      const presetOptions = domain.BICOLOR_PRESETS.map(p => ({ value: p.id, label: p.name }));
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
            id: 'bicolor-preset-select',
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
            title: 'Generate a random planar bipartite or odd-cycle graph.',
            onClick: () => execute('random')
          },
          {
            ref: 'method',
            type: 'select',
            id: 'bicolor-method-select',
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
            id: 'bicolor-source-select',
            label: 'Source',
            className: 'w-select-sm',
            value: initGraph.defaultSource,
            options: vertOptions,
            title: 'Select the starting vertex colored Red.',
            onChange: val => execute('source', val)
          },
          {
            ref: 'run',
            type: 'button',
            label: 'Check 2-Color',
            color: 'emerald',
            title: 'Run step-by-step 2-coloring verification from source.',
            onClick: () => execute('run')
          },
          { type: 'divider' },
          {
            ref: 'reset',
            type: 'button',
            label: 'Reset',
            color: 'slate',
            title: 'Clear colorOf and container while keeping the selected graph.',
            onClick: () => execute('reset'),
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: Run Check 2-Color first.'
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
            appId: 'bicolor',
            title: 'Undo the last graph or 2-coloring change (Ctrl+Z).'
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
