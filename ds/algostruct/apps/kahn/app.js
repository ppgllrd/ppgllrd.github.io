(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.kahn;
  const gt = AlgoStruct.families.graphTraversal;
  const snapshots = gt.createTraversalSnapshots;

  function buildInitialKahn() {
    const state = domain.createEmptyState('diamondDag', 'queue');
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  AlgoStruct.registerApp('kahn', {
    descriptor: domain.descriptor,
    layoutEngine: domain.KahnLayout,
    sceneCompiler: domain.KahnSceneCompiler,
    initialViewOpts: { showPseudocode: true },
    viewOptionDefs: [
      {
        key: 'showPseudocode',
        label: 'Pseudocode',
        type: 'checkbox',
        relayout: true,
        title: 'Show or hide the live Kahn pseudocode panel.'
      }
    ],

    buildInitial: buildInitialKahn,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('diamondDag', 'queue');
      const graph = st.customGraph || domain.getPreset(st.presetId);
      const verts = gt.getVertexIds(graph);
      const inDegText = verts.length
        ? verts.map(v => `${v}:${st.inDegree?.[v] ?? 0}`).join(', ')
        : '∅';
      const orderText = st.order?.length
        ? `[${st.order.join(', ')}]`
        : (st.verdict === true && verts.length === 0 ? '[] (Empty DAG)' : '—');
      const statusTag = !st.hasRun
        ? 'Ready'
        : st.verdict === true
          ? 'Valid DAG'
          : st.verdict === false
            ? `Cycle (${st.blockedVertices?.length || 0} blocked)`
            : 'Running';

      return {
        metaText: `|V|=${graph.nodes.length} · |E|=${graph.edges.length} · ${st.containerMode === 'pq' ? 'Min-PQ' : 'Queue'}`,
        rows: [
          { label: 'Graph', value: `${graph.name} (|V|=${graph.nodes.length}, |E|=${graph.edges.length})` },
          { label: 'Container', value: st.containerMode === 'pq' ? 'Min-PQ (Lexicographical)' : 'Queue (FIFO)' },
          { label: 'inDegree', value: inDegText },
          { label: 'Order', value: orderText },
          { label: 'Status', value: statusTag }
        ]
      };
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;

      const initGraph = domain.getPreset('diamondDag');

      const syncControls = st => {
        if (!toolbar || !st) return;
        const presetEl = toolbar.refs?.preset?.select;
        const containerEl = toolbar.refs?.container?.select;
        ui.syncPresetSelect?.(presetEl, st.presetId === 'random' ? '__custom__' : st.presetId);
        if (containerEl && containerEl.value !== st.containerMode) {
          containerEl.value = st.containerMode;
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
          const nextId = overrideVal || toolbar?.refs?.preset?.select?.value || 'diamondDag';
          scenes = model.selectPreset(nextId);
          isMutating = true;
          forceInstant = true;
          logText = `Preset: ${domain.getPreset(nextId).name}`;
        } else if (action === 'random') {
          scenes = model.generateRandom();
          isMutating = true;
          forceInstant = true;
          logText = 'randomDigraph()';
        } else if (action === 'container') {
          const mode = overrideVal || toolbar?.refs?.container?.select?.value || 'queue';
          scenes = model.setContainerMode(mode);
          isMutating = true;
          forceInstant = true;
          logText = `container(${mode})`;
        } else if (action === 'run') {
          const mode = overrideVal || toolbar?.refs?.container?.select?.value || prevState.containerMode;
          scenes = model.runKahn(mode);
          isMutating = true;
          logText = `kahn(${mode === 'pq' ? 'Min-PQ' : 'Queue'})`;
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

      const presetOptions = domain.KAHN_PRESETS.map(p => ({ value: p.id, label: p.name }));
      const containerOptions = [
        { value: 'queue', label: 'Queue (FIFO)' },
        { value: 'pq', label: 'Min-PQ (Lex)' }
      ];
      const whenNotRun = ({ domainState }) => !domainState?.hasRun;

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'preset',
            type: 'select',
            id: 'kahn-preset-select',
            label: 'Graph',
            className: 'w-select-md',
            value: initGraph.id,
            options: presetOptions,
            title: 'Select a directed graph preset (DAG or cyclic).',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'indigo',
            title: 'Generate a random directed acyclic or cyclic graph.',
            onClick: () => execute('random')
          },
          {
            ref: 'container',
            type: 'select',
            id: 'kahn-container-select',
            label: 'Container',
            className: 'w-select-md',
            value: 'queue',
            options: containerOptions,
            title: 'Choose Queue (FIFO) or Min-PQ (Lexicographical) for ready sources.',
            onChange: val => execute('container', val)
          },
          {
            ref: 'run',
            type: 'button',
            label: 'Run Kahn',
            color: 'emerald',
            title: 'Run step-by-step Kahn topological sort and cycle detection.',
            onClick: () => execute('run')
          },
          { type: 'divider' },
          {
            ref: 'reset',
            type: 'button',
            label: 'Reset',
            color: 'slate',
            title: 'Restore initial in-degrees and clear topological order.',
            onClick: () => execute('reset'),
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: Run Kahn first.'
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
            appId: 'kahn',
            title: 'Undo the last graph or topological sort change (Ctrl+Z).'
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
