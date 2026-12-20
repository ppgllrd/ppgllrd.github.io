(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});
  const domain = AlgoStruct.domains.weighteddigraph;

  function toSnapshots(scenes, nextState) {
    return (scenes || []).map(snap => ({
      ...snap,
      state: snap.state || nextState
    }));
  }

  function buildInitialWeightedDiGraph() {
    const state = domain.createEmptyState('sample');
    const model = domain.createModel(state);
    const snaps = model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: toSnapshots(snaps, model.getState())
    };
  }

  AlgoStruct.registerApp('weighteddigraph', {
    descriptor: domain.descriptor,
    layoutEngine: domain.WeightedDiGraphLayout,
    sceneCompiler: domain.WeightedDiGraphSceneCompiler,

    buildInitial: buildInitialWeightedDiGraph,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        return model.showCurrent('Undo successful.');
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('sample');
      const verts = st.vertices || [];
      const edges = domain.listEdges(st);
      const dictSummary =
        verts.length > 0
          ? verts.map(v => `${v} → ${domain.formatDict(st.adj?.[v] || [])}`).join('  |  ')
          : '∅';

      return {
        metaText: `|V|=${verts.length} · |E|=${edges.length}`,
        rows: [
          { label: '|V| (numberOfVertices)', value: String(verts.length) },
          { label: '|E| (numberOfEdges)', value: String(edges.length) },
          { label: 'vertices()', value: domain.formatSet(verts) },
          { label: 'edges()', value: domain.formatEdgesSet(edges) },
          { label: 'successorsOf : V → Dict<V, W>', value: dictSummary }
        ]
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || engine.isBusy()) return;
      if (Array.isArray(payload.edge) && payload.edge.length >= 2) {
        toolbarApi?.handleEdgeClick?.(payload.edge[0], payload.edge[1], payload.edge[2]);
        return;
      }
      if (payload.vertex) {
        toolbarApi?.handleVertexClick?.(payload.vertex, false);
      }
    },

    onRecordRightClick(payload, engine, toolbarApi) {
      if (!payload || engine.isBusy()) return;
      if (Array.isArray(payload.edge) && payload.edge.length >= 2) {
        toolbarApi?.handleEdgeClick?.(payload.edge[0], payload.edge[1], payload.edge[2]);
        return;
      }
      if (payload.vertex) {
        toolbarApi?.handleVertexClick?.(payload.vertex, true);
      }
    },

    createToolbar({ engine, getState }) {
      let instant = false;
      let toolbar = null;
      let nextClickToV = false;

      const syncControls = st => {
        if (!toolbar || !st) return;
        const presetEl = toolbar.refs?.preset?.select;
        if (presetEl && st.presetId && st.presetId !== 'random' && presetEl.value !== st.presetId) {
          presetEl.value = st.presetId;
        }
      };

      const readVertexInput = (inputEl, labelName) => {
        const raw = inputEl ? inputEl.value : '';
        const v = domain.normalizeVertexLabel(raw);
        if (!v) {
          inputEl?.classList.add('is-invalid');
          engine.setStatus?.(`Enter a valid uppercase label for ${labelName} (e.g. A..Z).`);
          return null;
        }
        inputEl.classList.remove('is-invalid');
        inputEl.value = v;
        return v;
      };

      const readWeightInput = inputEl => {
        const raw = inputEl ? inputEl.value : '';
        const w = domain.normalizeWeight(raw);
        if (w === null) {
          inputEl?.classList.add('is-invalid');
          engine.setStatus?.('Enter a valid integer weight w (-999..9999).');
          return null;
        }
        inputEl.classList.remove('is-invalid');
        inputEl.value = String(w);
        return w;
      };

      const execute = (action, overrideVal) => {
        if (engine.isBusy()) return;
        const prevState = getState();
        const model = domain.createModel(prevState);

        let scenes = [];
        let isMutating = false;
        let forceInstant = false;
        let logText = '';

        const uInput = toolbar?.refs?.u?.input;
        const vInput = toolbar?.refs?.v?.input;
        const wInput = toolbar?.refs?.w?.input;

        if (action === 'addVertex') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          const existed = Boolean(prevState.adj?.[u]);
          scenes = model.addVertex(u);
          isMutating = !existed && prevState.vertices.length < domain.MAX_VERTICES;
          logText = `addVertex(${u})`;
        } else if (action === 'deleteVertex') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          const existed = Boolean(prevState.adj?.[u]);
          scenes = model.deleteVertex(u);
          isMutating = existed;
          logText = `deleteVertex(${u})`;
        } else if (action === 'addDiEdge') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          const v = readVertexInput(vInput, 'v');
          if (!v) return;
          const w = readWeightInput(wInput);
          if (w === null) return;
          const existing = domain.getEdgeEntry(prevState, u, v);
          const canMutate =
            Boolean(prevState.adj?.[u]) &&
            Boolean(prevState.adj?.[v]) &&
            (!existing || existing.w !== w);
          scenes = model.addDiEdge(u, v, w);
          isMutating = canMutate;
          logText = `addDiEdge(${u}, ${v}, ${w})`;
        } else if (action === 'deleteDiEdge') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          const v = readVertexInput(vInput, 'v');
          if (!v) return;
          const existed = Boolean(domain.getEdgeEntry(prevState, u, v));
          scenes = model.deleteDiEdge(u, v);
          isMutating = existed;
          logText = `deleteDiEdge(${u}, ${v})`;
        } else if (action === 'successors') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          scenes = model.querySuccessors(u);
          isMutating = false;
          logText = `successors(${u})`;
        } else if (action === 'predecessors') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          scenes = model.queryPredecessors(u);
          isMutating = false;
          logText = `predecessors(${u})`;
        } else if (action === 'outDegree') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          scenes = model.queryOutDegree(u);
          isMutating = false;
          logText = `outDegree(${u})`;
        } else if (action === 'inDegree') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          scenes = model.queryInDegree(u);
          isMutating = false;
          logText = `inDegree(${u})`;
        } else if (action === 'vertices') {
          scenes = model.queryVertices();
          isMutating = false;
          logText = 'vertices()';
        } else if (action === 'edges') {
          scenes = model.queryEdges();
          isMutating = false;
          logText = 'edges()';
        } else if (action === 'numVertices') {
          scenes = model.queryNumVertices();
          isMutating = false;
          logText = 'numberOfVertices()';
        } else if (action === 'numEdges') {
          scenes = model.queryNumEdges();
          isMutating = false;
          logText = 'numberOfEdges()';
        } else if (action === 'preset') {
          const pId = overrideVal ?? toolbar?.refs?.preset?.select?.value ?? 'sample';
          scenes = model.selectPreset(pId);
          isMutating = true;
          forceInstant = true;
          logText = `preset(${pId})`;
        } else if (action === 'random') {
          scenes = model.randomize();
          isMutating = true;
          forceInstant = true;
          logText = 'random()';
        } else if (action === 'clear') {
          if (prevState.vertices.length === 0) return;
          scenes = model.clearGraph();
          isMutating = true;
          logText = 'clear()';
        }

        if (!scenes.length) return;
        const nextState = model.getState();
        const snaps = toSnapshots(scenes, nextState);
        engine.runOperation(snaps, {
          instant: forceInstant || instant,
          recordHistory: isMutating,
          prevStateForHistory: prevState,
          nextState,
          logText
        });
      };

      const presetOptions = domain.PRESETS.map(p => ({ value: p.id, label: p.name }));

      toolbar = ui.createToolbarFromSchema(
        [
          {
            ref: 'u',
            type: 'input',
            preset: 'shortText',
            id: 'wd-u-input',
            label: 'u',
            className: 'w-entry-xs',
            placeholder: 'D',
            defaultValue: 'D',
            maxLength: 3,
            clearable: false,
            title: 'Source / vertex u (uppercase letter e.g. A..Z). Enter = Add Vertex.',
            onEnter: () => execute('addVertex')
          },
          {
            ref: 'v',
            type: 'input',
            preset: 'shortText',
            id: 'wd-v-input',
            label: 'v',
            className: 'w-entry-xs',
            placeholder: 'E',
            defaultValue: 'E',
            maxLength: 3,
            clearable: false,
            title: 'Destination vertex v (uppercase letter e.g. A..Z). Enter = Add DiEdge (u → v, w).',
            onEnter: () => execute('addDiEdge')
          },
          {
            ref: 'w',
            type: 'input',
            preset: 'int',
            id: 'wd-w-input',
            label: 'w',
            className: 'w-entry-xs',
            placeholder: '7',
            defaultValue: '7',
            maxLength: 5,
            clearable: false,
            title: 'Integer edge weight w (-999..9999). Enter = Add DiEdge (u → v, w).',
            onEnter: () => execute('addDiEdge')
          },
          {
            ref: 'addVertex',
            type: 'button',
            label: 'Add Vertex',
            color: 'emerald',
            title: 'Insert vertex u mapped to an empty inner dictionary ∅.',
            onClick: () => execute('addVertex')
          },
          {
            ref: 'deleteVertex',
            type: 'button',
            label: 'Delete Vertex',
            color: 'rose',
            title: 'Delete vertex u after scanning inner dictionaries for incoming edges.',
            onClick: () => execute('deleteVertex')
          },
          {
            ref: 'addDiEdge',
            type: 'button',
            label: 'Add DiEdge',
            color: 'sky',
            title: 'Add weighted directed edge (u → v, w) or overwrite its weight in successorsOf[u].',
            onClick: () => execute('addDiEdge')
          },
          {
            ref: 'deleteDiEdge',
            type: 'button',
            label: 'Delete DiEdge',
            color: 'amber',
            title: 'Remove directed edge (u → v) from successorsOf[u] without affecting (v → u).',
            onClick: () => execute('deleteDiEdge')
          },
          { type: 'divider' },
          {
            ref: 'successors',
            type: 'button',
            label: 'Successors',
            color: 'teal',
            title: 'Query successors(u): return (vertex, weight) pairs from successorsOf[u].',
            onClick: () => execute('successors')
          },
          {
            ref: 'predecessors',
            type: 'button',
            label: 'Predecessors',
            color: 'teal',
            title: 'Query predecessors(u): scan successorsOf and return (source, weight) pairs targeting u.',
            onClick: () => execute('predecessors')
          },
          {
            ref: 'outDegree',
            type: 'button',
            label: 'Out-Degree',
            color: 'cyan',
            title: 'Query outDegree(u) = |successorsOf[u]|.',
            onClick: () => execute('outDegree')
          },
          {
            ref: 'inDegree',
            type: 'button',
            label: 'In-Degree',
            color: 'cyan',
            title: 'Query inDegree(u): count inner dictionaries containing u.',
            onClick: () => execute('inDegree')
          },
          {
            ref: 'vertices',
            type: 'button',
            label: 'Vertices',
            color: 'indigo',
            title: 'Query vertices(): return the set V of all keys in successorsOf.',
            onClick: () => execute('vertices')
          },
          {
            ref: 'edges',
            type: 'button',
            label: 'Edges',
            color: 'purple',
            title: 'Query edges(): collect all weighted directed edges (u → v, w).',
            onClick: () => execute('edges')
          },
          {
            ref: 'numVertices',
            type: 'button',
            label: 'Num Vertices',
            color: 'violet',
            title: 'Query numberOfVertices(): return |V|.',
            onClick: () => execute('numVertices')
          },
          {
            ref: 'numEdges',
            type: 'button',
            label: 'Num Edges',
            color: 'slate',
            title: 'Query numberOfEdges(): sum |d[v]| across all vertices.',
            onClick: () => execute('numEdges')
          },
          { type: 'divider' },
          {
            ref: 'preset',
            type: 'select',
            id: 'wd-preset-select',
            label: 'Preset',
            className: 'w-select-md',
            value: 'sample',
            options: presetOptions,
            title: 'Load a prebuilt weighted digraph.',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'slate',
            title: 'Generate a random weighted digraph.',
            onClick: () => execute('random')
          },
          {
            ref: 'clear',
            type: 'button',
            label: 'Clear',
            color: 'rose',
            title: 'Clear all vertices and directed edges (empty successorsOf).',
            onClick: () => execute('clear'),
            isDisabled: ({ domainState }) => !domainState?.vertices?.length,
            disabledTitle: 'Disabled: DiGraph is already empty.'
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
            appId: 'weighteddigraph',
            title: 'Undo the last digraph change (Ctrl+Z).'
          }
        ],
        { engine, getState }
      );

      for (const refName of ['u', 'v']) {
        const input = toolbar.refs?.[refName]?.input;
        if (input) {
          input.addEventListener('input', () => {
            input.classList.remove('is-invalid');
            const upper = input.value.toUpperCase();
            if (input.value !== upper) input.value = upper;
          });
        }
      }
      const wEl = toolbar.refs?.w?.input;
      if (wEl) {
        wEl.addEventListener('input', () => {
          wEl.classList.remove('is-invalid');
        });
      }

      syncControls(getState());
      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        syncControls,
        handleEdgeClick(uLabel, vLabel, wVal) {
          const uInput = toolbar?.refs?.u?.input;
          const vInput = toolbar?.refs?.v?.input;
          const wInput = toolbar?.refs?.w?.input;
          if (uInput) {
            uInput.classList.remove('is-invalid');
            uInput.value = String(uLabel);
          }
          if (vInput) {
            vInput.classList.remove('is-invalid');
            vInput.value = String(vLabel);
          }
          if (wInput && wVal !== undefined && wVal !== null) {
            wInput.classList.remove('is-invalid');
            wInput.value = String(wVal);
          }
          nextClickToV = false;
        },
        handleVertexClick(vertexLabel, forceV = false) {
          const uInput = toolbar?.refs?.u?.input;
          const vInput = toolbar?.refs?.v?.input;
          if (forceV && vInput) {
            vInput.classList.remove('is-invalid');
            vInput.value = String(vertexLabel);
            nextClickToV = false;
            return;
          }
          if (!nextClickToV && uInput) {
            uInput.classList.remove('is-invalid');
            uInput.value = String(vertexLabel);
            nextClickToV = true;
          } else if (vInput) {
            vInput.classList.remove('is-invalid');
            vInput.value = String(vertexLabel);
            nextClickToV = false;
          }
        },
        update(info) {
          syncControls(info?.domainState || getState());
          toolbar.update(info);
        }
      };
    }
  });
})(globalThis);
