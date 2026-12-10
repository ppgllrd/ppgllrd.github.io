(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.dijkstra;

  const gt = AlgoStruct.families.graphTraversal;
  const snapshots = gt.createTraversalSnapshots;
  const repopulateSelect = (selectEl, values, selectedValue) =>
    ui.repopulateSelect(selectEl, values, selectedValue);

  function buildInitialDijkstra() {
    const state = domain.createEmptyState('sample', 'A', 'E', false, null, false);
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  function isPathsEnabled(domainState, viewOpts) {
    if (viewOpts?.showPaths !== undefined) return Boolean(viewOpts.showPaths);
    return Boolean(domainState?.paths);
  }

  AlgoStruct.registerApp('dijkstra', {
    descriptor: domain.descriptor,
    layoutEngine: domain.DijkstraLayout,
    sceneCompiler: domain.DijkstraSceneCompiler,
    initialViewOpts: { showPseudocode: true, showPaths: false },
    viewOptionDefs: [
      {
        key: 'showPseudocode',
        label: 'Pseudocode',
        type: 'checkbox',
        relayout: true,
        title: 'Show or hide the live Dijkstra pseudocode panel and reclaim canvas space.'
      }
    ],

    buildInitial: buildInitialDijkstra,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState, viewOpts) {
      const st = domainState || domain.createEmptyState('sample');
      const showPaths = isPathsEnabled(st, viewOpts);
      const graph = domain.getActiveGraph(st);
      const verts = domain.getVertexIds(graph);
      const adj = domain.buildAdjacencySummary(graph, st.directed);
      const finalizedText = st.finalized?.length ? st.finalized.join(' - ') : '∅';
      const dictText = st.dictKeysOrder?.length
        ? st.dictKeysOrder
            .map(v =>
              showPaths
                ? `${v}:(${st.distances[v]},${st.predecessors[v] === null ? 'null' : st.predecessors[v]})`
                : `${v}:${st.distances[v]}`
            )
            .join(', ')
        : '∅';
      const adjText = verts.map(v => `${v}:[${adj[v].join(',')}]`).join('  ');
      const modeText = st.directed ? 'Directed' : 'Undirected';
      const rows = [
        { label: 'Graph', value: `${graph.name} · ${modeText} (|V|=${graph.nodes.length}, |E|=${graph.edges.length})` },
        { label: 'finalized', value: finalizedText },
        { label: showPaths ? 'dict (cost, parent)' : 'dict (cost)', value: dictText },
        { label: 'successors', value: adjText }
      ];
      if (showPaths && st.lastPath?.length) {
        rows.splice(2, 0, {
          label: `pathTo(${st.dest})`,
          value: `${st.lastPath.join(' → ')} (cost ${st.lastPathCost})`
        });
      }
      return {
        metaText: `|V|=${graph.nodes.length} · |E|=${graph.edges.length} · ${modeText}`,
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

    createToolbar({ engine, getState, getViewOpts, setViewOption }) {
      let instant = false;
      let toolbar = null;
      let lastGraphSig = null;

      const initPreset = domain.getPreset('sample');
      const initVerts = domain.getVertexIds(initPreset);

      const syncSelects = (st, viewOpts) => {
        if (!toolbar || !st) return;
        const graph = domain.getActiveGraph(st);
        const verts = domain.getVertexIds(graph);
        const presetEl = toolbar.refs?.preset?.select;
        const modeEl = toolbar.refs?.mode?.select;
        const sourceEl = toolbar.refs?.source?.select;
        const destEl = toolbar.refs?.dest?.select;
        const pathsCb = toolbar.refs?.paths?.checkbox;

        if (presetEl && st.presetId !== 'random' && presetEl.value !== st.presetId) {
          presetEl.value = st.presetId;
        }
        const modeVal = st.directed ? 'directed' : 'undirected';
        if (modeEl && modeEl.value !== modeVal) {
          modeEl.value = modeVal;
        }
        if (pathsCb) {
          pathsCb.checked = isPathsEnabled(st, viewOpts);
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
        const activePaths = isPathsEnabled(prevState, getViewOpts?.());
        const model = domain.createModel({ ...prevState, paths: activePaths });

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
          logText = `randomGraph()`;
        } else if (action === 'mode') {
          const val = overrideVal || toolbar?.refs?.mode?.select?.value || 'undirected';
          const isDir = val === 'directed';
          scenes = model.setDirected(isDir);
          isMutating = true;
          forceInstant = true;
          logText = `mode(${isDir ? 'directed' : 'undirected'})`;
        } else if (action === 'source') {
          const src = overrideVal || toolbar?.refs?.source?.select?.value || prevState.source;
          scenes = model.setSource(src);
          isMutating = false;
          forceInstant = true;
          logText = `source(${src})`;
        } else if (action === 'paths') {
          const nextPaths = Boolean(overrideVal);
          setViewOption?.({ showPaths: nextPaths }, true);
          if (!nextPaths && prevState.lastPath) {
            scenes = model.setPaths(false);
            isMutating = false;
            forceInstant = true;
            logText = 'paths(off)';
          } else if (!prevState.hasRun) {
            scenes = model.setPaths(nextPaths);
            isMutating = false;
            forceInstant = true;
            logText = '';
          } else {
            return;
          }
        } else if (action === 'run') {
          const src = overrideVal || toolbar?.refs?.source?.select?.value || prevState.source;
          scenes = model.runDijkstra(src, activePaths);
          isMutating = true;
          logText = `Dijkstra(${src})`;
        } else if (action === 'pathTo') {
          if (!prevState.hasRun || !activePaths) return;
          const dst = overrideVal || toolbar?.refs?.dest?.select?.value || prevState.dest;
          scenes = model.runPathTo(dst);
          isMutating = false;
          logText = `pathTo(${dst})`;
        } else if (action === 'clearPath') {
          if (!prevState.hasRun || !activePaths) return;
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

      const presetOptions = domain.DIJKSTRA_PRESETS.map(p => ({ value: p.id, label: p.name }));
      const modeOptions = [
        { value: 'undirected', label: 'Undirected' },
        { value: 'directed', label: 'Directed' }
      ];
      const vertOptions = initVerts.map(v => ({ value: v, label: v }));
      const whenNotRun = ({ domainState }) => !domainState?.hasRun;
      const whenPathUnavailable = ({ domainState, viewOpts }) =>
        !isPathsEnabled(domainState, viewOpts) || !domainState?.hasRun;
      const pathDisabledReason = ({ domainState, viewOpts }) =>
        !isPathsEnabled(domainState, viewOpts)
          ? 'Disabled: Enable Paths to reconstruct shortest paths.'
          : 'Disabled: Run Dijkstra first.';

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'preset',
            type: 'select',
            id: 'dijkstra-preset-select',
            label: 'Graph',
            className: 'w-select-md',
            value: initPreset.id,
            options: presetOptions,
            title: 'Select a prebuilt weighted graph example.',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'indigo',
            title: 'Generate a random connected weighted graph.',
            onClick: () => execute('random')
          },
          {
            ref: 'mode',
            type: 'select',
            id: 'dijkstra-mode-select',
            label: 'Type',
            className: 'w-select-md',
            value: 'undirected',
            options: modeOptions,
            title: 'Switch between undirected and directed graph edges.',
            onChange: val => execute('mode', val)
          },
          {
            ref: 'source',
            type: 'select',
            id: 'dijkstra-source-select',
            label: 'Source',
            className: 'w-select-sm',
            value: initPreset.defaultSource,
            options: vertOptions,
            title: 'Select the source vertex for Dijkstra algorithm.',
            onChange: val => execute('source', val)
          },
          {
            ref: 'run',
            type: 'button',
            label: 'Run Dijkstra',
            color: 'emerald',
            title: 'Run Dijkstra algorithm from the selected source vertex.',
            onClick: () => execute('run')
          },
          { type: 'divider' },
          {
            ref: 'paths',
            type: 'toggle',
            id: 'dijkstra-paths-toggle',
            label: 'Paths',
            checked: false,
            title: 'Compute and visualize shortest paths, parent dictionary, Spanning Tree, and pathTo.',
            onChange: checked => execute('paths', checked)
          },
          {
            ref: 'dest',
            type: 'select',
            id: 'dijkstra-dest-select',
            label: 'Dest',
            className: 'w-select-sm',
            value: initPreset.defaultDest,
            options: vertOptions,
            title: 'Select the destination vertex for shortest pathTo reconstruction.',
            isDisabled: whenPathUnavailable,
            disabledTitle: pathDisabledReason
          },
          {
            ref: 'pathTo',
            type: 'button',
            label: 'Path To',
            color: 'purple',
            title: 'Animate backward shortest-path reconstruction from destination to source.',
            onClick: () => execute('pathTo'),
            isDisabled: whenPathUnavailable,
            disabledTitle: pathDisabledReason
          },
          {
            ref: 'reset',
            type: 'button',
            label: 'Reset',
            color: 'indigo',
            title: 'Clear the current Dijkstra results while keeping the selected graph.',
            onClick: () => execute('reset'),
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: No traversal to reset.'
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
            appId: 'dijkstra',
            title: 'Undo the last graph or shortest-paths change (Ctrl+Z).'
          }
        ],
        { engine, getState }
      );

      const initialViewOpts = getViewOpts?.() || { showPaths: false };
      syncSelects(getState(), initialViewOpts);
      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        syncControls: (st, viewOpts) => syncSelects(st, viewOpts ?? getViewOpts?.()),
        handleVertexClick(vertex, isVisited) {
          const st = getState();
          const pathsOn = isPathsEnabled(st, getViewOpts?.());
          if (st.hasRun && isVisited) {
            if (!pathsOn) return;
            if (toolbar.refs?.dest?.select) toolbar.refs.dest.select.value = vertex;
            execute('pathTo', vertex);
          } else {
            if (toolbar.refs?.source?.select) toolbar.refs.source.select.value = vertex;
            execute('source', vertex);
          }
        },
        handleBackgroundClick() {
          const st = getState();
          const pathsOn = isPathsEnabled(st, getViewOpts?.());
          if (pathsOn && st.hasRun && st.lastPath) {
            execute('clearPath');
          }
        },
        update(info) {
          const st = info?.domainState || getState();
          const viewOpts = info?.viewOpts ?? getViewOpts?.();
          syncSelects(st, viewOpts);
          if (toolbar.refs?.paths?.checkbox) {
            toolbar.refs.paths.checkbox.disabled = Boolean(info?.isBusy);
          }
          toolbar.update({ ...info, domainState: st, viewOpts });
        }
      };
    }
  });
})(globalThis);
