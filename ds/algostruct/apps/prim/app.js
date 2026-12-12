(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.prim;

  const gt = AlgoStruct.families.graphTraversal;
  const snapshots = gt.createTraversalSnapshots;
  const repopulateSelect = (selectEl, values, selectedValue) =>
    ui.repopulateSelect(selectEl, values, selectedValue);

  function buildInitialPrim() {
    const state = domain.createEmptyState('sample', 'A', 'E', null);
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  AlgoStruct.registerApp('prim', {
    descriptor: domain.descriptor,
    layoutEngine: domain.PrimLayout,
    sceneCompiler: domain.PrimSceneCompiler,
    initialViewOpts: { showPseudocode: true },
    viewOptionDefs: [
      {
        key: 'showPseudocode',
        label: 'Pseudocode',
        type: 'checkbox',
        relayout: true,
        title: 'Show or hide the live Prim pseudocode panel and reclaim canvas space.'
      }
    ],

    buildInitial: buildInitialPrim,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('sample');
      const graph = domain.getActiveGraph(st);
      const verts = domain.getVertexIds(graph);
      const adj = domain.buildAdjacencySummary(graph);
      const inTreeText = st.inTree?.length ? st.inTree.join(' - ') : '∅';
      const dictText = st.dictKeysOrder?.length
        ? st.dictKeysOrder
            .map(v => `${v}:(${st.parents[v] === null ? 'null' : st.parents[v]},${st.edgeWeights[v]})`)
            .join(', ')
        : '∅';
      const adjText = verts.map(v => `${v}:[${adj[v].join(',')}]`).join('  ');
      const rows = [
        { label: 'Graph', value: `${graph.name} · Undirected (|V|=${graph.nodes.length}, |E|=${graph.edges.length})` },
        { label: 'inTree', value: inTreeText },
        { label: 'MST weight', value: st.hasRun ? String(st.totalWeight) : '—' },
        { label: 'spanningTree', value: dictText },
        { label: 'neighbors', value: adjText }
      ];
      if (st.lastPath?.length) {
        rows.splice(3, 0, {
          label: `pathTo(${st.dest})`,
          value: `${st.lastPath.join(' → ')} (sum ${st.lastPathCost})`
        });
      }
      return {
        metaText: `|V|=${graph.nodes.length} · |E|=${graph.edges.length} · Undirected`,
        rows
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || !payload.vertex || engine.isBusy()) return;
      toolbarApi?.handleVertexClick?.(payload.vertex, Boolean(payload.visited));
    },

    onBackgroundClick(engine, toolbarApi) {
      if (engine.isBusy()) return;
      toolbarApi?.handleBackgroundClick?.();
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;
      let lastGraphSig = null;

      const initPreset = domain.getPreset('sample');
      const initVerts = domain.getVertexIds(initPreset);

      const syncSelects = st => {
        if (!toolbar || !st) return;
        const graph = domain.getActiveGraph(st);
        const verts = domain.getVertexIds(graph);
        const presetEl = toolbar.refs?.preset?.select;
        const sourceEl = toolbar.refs?.source?.select;
        const destEl = toolbar.refs?.dest?.select;

        if (presetEl && st.presetId !== 'random' && presetEl.value !== st.presetId) {
          presetEl.value = st.presetId;
        }

        const sig = `${st.presetId}:${verts.join(',')}`;
        if (lastGraphSig !== sig) {
          repopulateSelect(sourceEl, verts, st.source);
          repopulateSelect(destEl, verts, st.dest);
          lastGraphSig = sig;
        } else {
          if (sourceEl && verts.includes(st.source)) sourceEl.value = st.source;
          if (destEl && verts.includes(st.dest)) destEl.value = st.dest;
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
          const nextId = overrideVal || toolbar?.refs?.preset?.select?.value || 'sample';
          scenes = model.selectPreset(nextId);
          isMutating = true;
          forceInstant = true;
          logText = `graph(${domain.getPreset(nextId).name})`;
        } else if (action === 'random') {
          scenes = model.generateRandom();
          isMutating = true;
          forceInstant = true;
          logText = 'randomGraph()';
        } else if (action === 'source') {
          const src = overrideVal || toolbar?.refs?.source?.select?.value || prevState.source;
          scenes = model.setSource(src);
          isMutating = false;
          forceInstant = true;
          logText = `source(${src})`;
        } else if (action === 'run') {
          const src = overrideVal || toolbar?.refs?.source?.select?.value || prevState.source;
          scenes = model.runPrim(src);
          isMutating = true;
          logText = `Prim(${src})`;
        } else if (action === 'pathTo') {
          if (!prevState.hasRun) return;
          const dst = overrideVal || toolbar?.refs?.dest?.select?.value || prevState.dest;
          scenes = model.runPathTo(dst);
          isMutating = false;
          logText = `pathTo(${dst})`;
        } else if (action === 'clearPath') {
          if (!prevState.hasRun) return;
          scenes = model.clearPath();
          isMutating = false;
          logText = 'clearPath()';
        } else if (action === 'reset') {
          if (!prevState.hasRun) return;
          scenes = model.resetTraversal();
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

      const presetOptions = domain.PRIM_PRESETS.map(p => ({ value: p.id, label: p.name }));
      const vertOptions = initVerts.map(v => ({ value: v, label: v }));
      const whenNotRun = ({ domainState }) => !domainState?.hasRun;

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'preset',
            type: 'select',
            id: 'prim-preset-select',
            label: 'Graph',
            className: 'w-select-md',
            value: initPreset.id,
            options: presetOptions,
            title: 'Select a prebuilt weighted undirected graph example.',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'indigo',
            title: 'Generate a random connected weighted undirected graph.',
            onClick: () => execute('random')
          },
          {
            ref: 'source',
            type: 'select',
            id: 'prim-source-select',
            label: 'Source',
            className: 'w-select-sm',
            value: initPreset.defaultSource,
            options: vertOptions,
            title: 'Select the starting vertex for Prim MST algorithm.',
            onChange: val => execute('source', val)
          },
          {
            ref: 'run',
            type: 'button',
            label: 'Run Prim',
            color: 'emerald',
            title: 'Run Prim MST algorithm from the selected starting vertex.',
            onClick: () => execute('run')
          },
          { type: 'divider' },
          {
            ref: 'dest',
            type: 'select',
            id: 'prim-dest-select',
            label: 'Dest',
            className: 'w-select-sm',
            value: initPreset.defaultDest,
            options: vertOptions,
            title: 'Select a vertex in the spanning tree for pathTo reconstruction.',
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: Run Prim first.'
          },
          {
            ref: 'pathTo',
            type: 'button',
            label: 'Path To',
            color: 'purple',
            title: 'Animate backward path reconstruction inside the spanning tree from destination to source.',
            onClick: () => execute('pathTo'),
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: Run Prim first.'
          },
          {
            ref: 'reset',
            type: 'button',
            label: 'Reset',
            color: 'indigo',
            title: 'Clear the current Minimum Spanning Tree while keeping the selected graph.',
            onClick: () => execute('reset'),
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: No spanning tree to reset.'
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
            appId: 'prim',
            title: 'Undo the last graph or MST change (Ctrl+Z).'
          }
        ],
        { engine, getState }
      );

      syncSelects(getState());
      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        syncControls: st => syncSelects(st),
        handleVertexClick(vertex, isVisited) {
          const st = getState();
          if (st.hasRun && isVisited) {
            if (toolbar.refs?.dest?.select) toolbar.refs.dest.select.value = vertex;
            execute('pathTo', vertex);
          } else {
            if (toolbar.refs?.source?.select) toolbar.refs.source.select.value = vertex;
            execute('source', vertex);
          }
        },
        handleBackgroundClick() {
          const st = getState();
          if (st.hasRun && st.lastPath) {
            execute('clearPath');
          }
        },
        update(info) {
          const st = info?.domainState || getState();
          syncSelects(st);
          toolbar.update({ ...info, domainState: st });
        }
      };
    }
  });
})(globalThis);
