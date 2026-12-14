(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = AlgoStruct.ui;
  const domain = AlgoStruct.domains.isforest;
  const gt = AlgoStruct.families.graphTraversal;
  const snapshots = gt.createTraversalSnapshots;

  function buildInitialForest() {
    const state = domain.createEmptyState('forest3', 'DFT');
    const model = domain.createModel(state);
    model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: snapshots(model.scenes, model.getState())
    };
  }

  AlgoStruct.registerApp('isforest', {
    descriptor: domain.descriptor,
    layoutEngine: domain.ForestLayout,
    sceneCompiler: domain.ForestSceneCompiler,
    initialViewOpts: { showPseudocode: true },
    viewOptionDefs: [
      {
        key: 'showPseudocode',
        label: 'Pseudocode',
        type: 'checkbox',
        relayout: true,
        title: 'Show or hide the live IsForest pseudocode panel.'
      }
    ],

    buildInitial: buildInitialForest,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        model.showCurrent('Undo successful.');
        return snapshots(model.scenes, restored);
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('forest3', 'DFT');
      const graph = domain.getActiveGraph(st);
      const unprocText = st.unprocessed?.length ? `{ ${st.unprocessed.join(', ')} }` : '∅';
      const compText = st.components?.length
        ? st.components
            .map(c => `C${c.index}:{${c.vertices.join(',')}} (|V|=${c.vertices.length},|E|=${c.edgeCount} ${c.isTree ? '✓' : '✗'})`)
            .join('  ')
        : '∅';
      const verdictText = st.verdict === true ? 'true (Forest)' : st.verdict === false ? 'false (Not a forest)' : '—';
      return {
        metaText: `|V|=${graph.nodes.length} · |E|=${graph.edges.length} · ${st.method}`,
        rows: [
          { label: 'Graph', value: `${graph.name} (|V|=${graph.nodes.length}, |E|=${graph.edges.length})` },
          { label: 'Method', value: st.method },
          { label: 'unprocessed (Set)', value: unprocText },
          { label: 'Components', value: compText },
          { label: 'isForest', value: verdictText }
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

      const initPreset = domain.getPreset('forest3');

      const syncControls = st => {
        if (!toolbar || !st) return;
        const presetEl = toolbar.refs?.preset?.select;
        const methodEl = toolbar.refs?.method?.select;
        if (presetEl && st.presetId !== 'random' && presetEl.value !== st.presetId) {
          presetEl.value = st.presetId;
        }
        if (methodEl && methodEl.value !== st.method) {
          methodEl.value = st.method;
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
          const nextId = overrideVal || toolbar?.refs?.preset?.select?.value || 'forest3';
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
        } else if (action === 'run') {
          scenes = model.runCheck(overrideVal || null);
          isMutating = true;
          logText = `isForest(${model.getState().method})`;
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

      const presetOptions = domain.FOREST_PRESETS.map(p => ({ value: p.id, label: p.name }));
      const methodOptions = [
        { value: 'DFT', label: 'DFT' },
        { value: 'BFT', label: 'BFT' }
      ];
      const whenNotRun = ({ domainState }) => !domainState?.hasRun;

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'preset',
            type: 'select',
            id: 'isforest-preset-select',
            label: 'Graph',
            className: 'w-select-md',
            value: initPreset.id,
            options: presetOptions,
            title: 'Select an undirected graph preset (0, 1, or more connected components).',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'indigo',
            title: 'Generate a random undirected graph with multiple components.',
            onClick: () => execute('random')
          },
          {
            ref: 'method',
            type: 'select',
            id: 'isforest-method-select',
            label: 'Method',
            className: 'w-select-sm',
            value: 'DFT',
            options: methodOptions,
            title: 'Choose whether each component is extracted via DFT or BFT.',
            onChange: val => execute('method', val)
          },
          {
            ref: 'run',
            type: 'button',
            label: 'Check Forest',
            color: 'emerald',
            title: 'Run isForest(G) component by component and verify |E| = |V| − 1.',
            onClick: () => execute('run')
          },
          { type: 'divider' },
          {
            ref: 'reset',
            type: 'button',
            label: 'Reset',
            color: 'slate',
            title: 'Clear processed components and restore all vertices to unprocessed.',
            onClick: () => execute('reset'),
            isDisabled: whenNotRun,
            disabledTitle: 'Disabled: Run Check Forest first.'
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
            appId: 'isforest',
            title: 'Undo the last graph or check change (Ctrl+Z).'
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
