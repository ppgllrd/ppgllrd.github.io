(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.bft;
  const gt = AlgoStruct.families.graphTraversal;

  const snapshots = gt.createTraversalSnapshots;
  const repopulateSelect = (selectEl, values, selectedValue) =>
    ui.repopulateSelect(selectEl, values, selectedValue);

  function buildInitialBft() {
    const state = domain.createEmptyState('slides', 'A', 'B');
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  AlgoStruct.registerApp('bft', {
    descriptor: domain.descriptor,
    layoutEngine: domain.BftLayout,
    sceneCompiler: domain.BftSceneCompiler,
    initialViewOpts: { showPseudocode: true },
    viewOptionDefs: [
      {
        key: 'showPseudocode',
        label: 'Pseudocode',
        type: 'checkbox',
        relayout: true,
        title: 'Show or hide the live BFT pseudocode panel and reclaim canvas space.'
      }
    ],

    buildInitial: buildInitialBft,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('slides');
      const preset = domain.getActiveGraph(st);
      const adj = gt.buildAdjacency(preset);
      const verts = gt.getVertexIds(preset);
      const traversalText = st.traversal?.length ? st.traversal.join(' - ') : '∅';
      const parentText = st.dictOrder?.length
        ? st.dictOrder.map(([k, v]) => `${k}→${v === null ? 'null' : v}`).join(', ')
        : '∅';
      const adjText = verts.map(v => `${v}:[${adj[v].join(',')}]`).join('  ');
      const rows = [
        { label: 'Graph', value: `${preset.name} (|V|=${preset.nodes.length}, |E|=${preset.edges.length})` },
        { label: 'traversal()', value: traversalText },
        { label: 'parentOf', value: parentText },
        { label: 'adjacents', value: adjText }
      ];
      if (st.lastPath?.length) {
        rows.splice(2, 0, { label: `pathTo(${st.dest})`, value: st.lastPath.join(' → ') });
      }
      return {
        metaText: `|V|=${preset.nodes.length} · |E|=${preset.edges.length}`,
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
      let lastGraphKey = null;

      const initPreset = gt.getPreset('slides');
      const initVerts = gt.getVertexIds(initPreset);

      const syncSelects = st => {
        if (!toolbar || !st) return;
        const preset = domain.getActiveGraph(st);
        const verts = gt.getVertexIds(preset);
        const presetEl = toolbar.refs?.preset?.select;
        const sourceEl = toolbar.refs?.source?.select;
        const destEl = toolbar.refs?.dest?.select;

        ui.syncPresetSelect?.(presetEl, st.presetId === 'random' ? '__custom__' : st.presetId);
        const graphKey = `${st.presetId}:${verts.join(',')}:${preset.edges.length}`;
        if (lastGraphKey !== graphKey) {
          repopulateSelect(sourceEl, verts, st.source);
          repopulateSelect(destEl, verts, st.dest);
          lastGraphKey = graphKey;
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
          const nextId = overrideVal || toolbar?.refs?.preset?.select?.value || 'slides';
          scenes = model.selectPreset(nextId);
          isMutating = true;
          forceInstant = true;
          logText = `Preset: ${gt.getPreset(nextId).name}`;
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
          scenes = model.runBft(src);
          isMutating = true;
          logText = `BFT(${src})`;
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

      const presetOptions = gt.GRAPH_PRESETS.map(p => ({ value: p.id, label: p.name }));
      const vertOptions = initVerts.map(v => ({ value: v, label: v }));
      const whenNotRun = ({ domainState }) => !domainState?.hasRun;

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'preset',
            type: 'select',
            id: 'bft-preset-select',
            label: 'Graph',
            className: 'w-select-md',
            value: initPreset.id,
            options: presetOptions,
            title: 'Select a prebuilt undirected graph example.',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'indigo',
            title: 'Generate a random undirected graph with clean spacing.',
            onClick: () => execute('random')
          },
          {
            ref: 'source',
            type: 'select',
            id: 'bft-source-select',
            label: 'Source',
            className: 'w-select-sm',
            value: initPreset.defaultSource,
            options: vertOptions,
            title: 'Select the starting vertex for breadth-first traversal.',
            onChange: val => execute('source', val)
          },
          {
            ref: 'run',
            type: 'button',
            label: 'Run BFT',
            color: 'emerald',
            title: 'Run breadth-first traversal from the selected source vertex.',
            onClick: () => execute('run')
          },
          { type: 'divider' },
          {
            ref: 'dest',
            type: 'select',
            id: 'bft-dest-select',
            label: 'Dest',
            className: 'w-select-sm',
            value: initPreset.defaultDest,
            options: vertOptions,
            title: 'Select the destination vertex for shortest pathTo reconstruction.'
          },
          {
            ref: 'pathTo',
            type: 'button',
            label: 'Path To',
            color: 'purple',
            title: 'Animate backward shortest-path reconstruction from destination to source.',
            onClick: () => execute('pathTo'),
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: Run BFT first.'
          },
          {
            ref: 'reset',
            type: 'button',
            label: 'Reset',
            color: 'indigo',
            title: 'Clear the current traversal while keeping the selected graph.',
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
            appId: 'bft',
            title: 'Undo the last graph or traversal change (Ctrl+Z).'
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
          syncSelects(info?.domainState || getState());
          toolbar.update(info);
        }
      };
    }
  });
})(globalThis);
