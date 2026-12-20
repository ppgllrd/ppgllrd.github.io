(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.kruskal;
  const gt = AlgoStruct.families.graphTraversal;
  const snapshots = gt.createTraversalSnapshots;

  function buildInitialKruskal() {
    const state = domain.createEmptyState('sample', 'size', null);
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  AlgoStruct.registerApp('kruskal', {
    descriptor: domain.descriptor,
    layoutEngine: domain.KruskalLayout,
    sceneCompiler: domain.KruskalSceneCompiler,
    initialViewOpts: { showPseudocode: true },
    viewOptionDefs: [
      {
        key: 'showPseudocode',
        label: 'Pseudocode',
        type: 'checkbox',
        relayout: true,
        title: 'Show or hide the live Kruskal pseudocode panel and reclaim canvas space.'
      }
    ],

    buildInitial: buildInitialKruskal,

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
      const mstText = st.mstEdges?.length
        ? st.mstEdges.map(e => `${e.u}—${e.v}(${e.weight})`).join(', ')
        : '∅';
      const parentText = (st.vertices || [])
        .map(v => `${v}→${st.parent?.[v] ?? v}`)
        .join(', ');
      const adjText = verts.map(v => `${v}:[${adj[v].join(',')}]`).join('  ');

      return {
        metaText: `|V|=${graph.nodes.length} · |E|=${graph.edges.length} · Undirected`,
        rows: [
          { label: 'Graph', value: `${graph.name} · Undirected (|V|=${graph.nodes.length}, |E|=${graph.edges.length})` },
          { label: 'Union mode', value: st.unionMode === 'alpha' ? 'Alphabetical' : 'By Size' },
          { label: 'Components', value: String(st.componentCount ?? verts.length) },
          { label: 'MST weight', value: st.hasRun ? String(st.totalWeight) : '—' },
          { label: 'MST edges', value: mstText },
          { label: 'parent', value: parentText || '∅' },
          { label: 'neighbors', value: adjText }
        ]
      };
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;

      const initPreset = domain.getPreset('sample');

      const syncControls = st => {
        if (!toolbar || !st) return;
        const presetEl = toolbar.refs?.preset?.select;
        const unionEl = toolbar.refs?.unionMode?.select;
        if (presetEl && st.presetId !== 'random' && presetEl.value !== st.presetId) {
          presetEl.value = st.presetId;
        }
        if (unionEl && unionEl.value !== st.unionMode) {
          unionEl.value = st.unionMode;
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
        } else if (action === 'unionMode') {
          const nextMode = overrideVal || toolbar?.refs?.unionMode?.select?.value || 'size';
          scenes = model.setUnionMode(nextMode);
          isMutating = true;
          forceInstant = true;
          logText = `unionMode(${nextMode})`;
        } else if (action === 'run') {
          scenes = model.runKruskal();
          isMutating = true;
          logText = `Kruskal(${model.getState().unionMode})`;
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

      const presetOptions = domain.KRUSKAL_PRESETS.map(p => ({ value: p.id, label: p.name }));
      const unionOptions = [
        { value: 'size', label: 'By Size' },
        { value: 'alpha', label: 'Alphabetical' }
      ];
      const whenNotRun = ({ domainState }) => !domainState?.hasRun;

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'preset',
            type: 'select',
            id: 'kruskal-preset-select',
            label: 'Graph',
            className: 'w-select-md',
            value: initPreset.id,
            options: presetOptions,
            title: 'Select a weighted undirected graph preset.',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'indigo',
            title: 'Generate a random planar weighted graph (connected or disconnected).',
            onClick: () => execute('random')
          },
          {
            ref: 'unionMode',
            type: 'select',
            id: 'kruskal-union-select',
            label: 'Union',
            className: 'w-select-sm',
            value: 'size',
            options: unionOptions,
            title: 'Choose Union-Find merge rule (By Size or Alphabetical).',
            onChange: val => execute('unionMode', val)
          },
          {
            ref: 'run',
            type: 'button',
            label: 'Run Kruskal',
            color: 'emerald',
            title: 'Run step-by-step Kruskal MST algorithm.',
            onClick: () => execute('run')
          },
          { type: 'divider' },
          {
            ref: 'reset',
            type: 'button',
            label: 'Reset',
            color: 'slate',
            title: 'Reset disjoint sets and clear MST edges.',
            onClick: () => execute('reset'),
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: Run Kruskal first.'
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
            appId: 'kruskal',
            title: 'Undo the last graph or Kruskal change (Ctrl+Z).'
          }
        ],
        { engine, getState }
      );

      syncControls(getState());
      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        syncControls,
        update(info) {
          const st = info?.domainState || getState();
          syncControls(st);
          toolbar.update({ ...info, domainState: st });
        }
      };
    }
  });
})(globalThis);
