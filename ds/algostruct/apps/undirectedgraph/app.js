(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});
  const domain = AlgoStruct.domains.undirectedgraph;

  function toSnapshots(scenes, nextState) {
    return (scenes || []).map(snap => ({
      ...snap,
      state: snap.state || nextState
    }));
  }

  function buildInitialUndirectedGraph() {
    const state = domain.createEmptyState('sample');
    const model = domain.createModel(state);
    const snaps = model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: toSnapshots(snaps, model.getState())
    };
  }

  AlgoStruct.registerApp('undirectedgraph', {
    descriptor: domain.descriptor,
    layoutEngine: domain.UndirectedGraphLayout,
    sceneCompiler: domain.UndirectedGraphSceneCompiler,

    buildInitial: buildInitialUndirectedGraph,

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
          ? verts.map(v => `${v} → ${domain.formatSet(st.adj?.[v] || [])}`).join('  |  ')
          : '∅';

      return {
        metaText: `|V|=${verts.length} · |E|=${edges.length}`,
        rows: [
          { label: '|V| (Vertices)', value: String(verts.length) },
          { label: '|E| (Edges)', value: String(edges.length) },
          { label: 'vertices()', value: domain.formatSet(verts) },
          { label: 'edges()', value: domain.formatEdgesSet(edges) },
          { label: 'dict : V → Set<V>', value: dictSummary }
        ]
      };
    },

    onRecordClick(payload, engine, toolbarApi) {
      if (!payload || engine.isBusy()) return;
      if (Array.isArray(payload.edge) && payload.edge.length === 2) {
        toolbarApi?.handleEdgeClick?.(payload.edge[0], payload.edge[1]);
        return;
      }
      if (payload.vertex) {
        toolbarApi?.handleVertexClick?.(payload.vertex, false);
      }
    },

    onRecordRightClick(payload, engine, toolbarApi) {
      if (!payload || engine.isBusy()) return;
      if (Array.isArray(payload.edge) && payload.edge.length === 2) {
        toolbarApi?.handleEdgeClick?.(payload.edge[0], payload.edge[1]);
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
        } else if (action === 'addEdge') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          const v = readVertexInput(vInput, 'v');
          if (!v) return;
          const canAdd =
            u !== v &&
            Boolean(prevState.adj?.[u]) &&
            Boolean(prevState.adj?.[v]) &&
            !prevState.adj[u].includes(v);
          scenes = model.addEdge(u, v);
          isMutating = canAdd;
          logText = `addEdge(${u}, ${v})`;
        } else if (action === 'deleteEdge') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          const v = readVertexInput(vInput, 'v');
          if (!v) return;
          const existed = Boolean(u !== v && prevState.adj?.[u]?.includes(v));
          scenes = model.deleteEdge(u, v);
          isMutating = existed;
          logText = `deleteEdge(${u}, ${v})`;
        } else if (action === 'successors') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          scenes = model.querySuccessors(u);
          isMutating = false;
          logText = `successors(${u})`;
        } else if (action === 'degree') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          scenes = model.queryDegree(u);
          isMutating = false;
          logText = `degree(${u})`;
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
          logText = 'numVertices()';
        } else if (action === 'numEdges') {
          scenes = model.queryNumEdges();
          isMutating = false;
          logText = 'numEdges()';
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
            id: 'ug-u-input',
            label: 'u',
            className: 'w-entry-xs',
            placeholder: 'F',
            defaultValue: 'F',
            maxLength: 3,
            clearable: false,
            title: 'Vertex u (uppercase letter e.g. A..Z). Enter = Add Vertex.',
            onEnter: () => execute('addVertex')
          },
          {
            ref: 'v',
            type: 'input',
            preset: 'shortText',
            id: 'ug-v-input',
            label: 'v',
            className: 'w-entry-xs',
            placeholder: 'E',
            defaultValue: 'E',
            maxLength: 3,
            clearable: false,
            title: 'Vertex v (uppercase letter e.g. A..Z). Enter = Add Edge (u, v).',
            onEnter: () => execute('addEdge')
          },
          {
            ref: 'addVertex',
            type: 'button',
            label: 'Add Vertex',
            color: 'emerald',
            title: 'Add vertex u to Keys mapped to the empty set ∅.',
            onClick: () => execute('addVertex')
          },
          {
            ref: 'deleteVertex',
            type: 'button',
            label: 'Delete Vertex',
            color: 'rose',
            title: 'Remove vertex u and all its incident edges from neighbors.',
            onClick: () => execute('deleteVertex')
          },
          {
            ref: 'addEdge',
            type: 'button',
            label: 'Add Edge',
            color: 'sky',
            title: 'Add undirected edge {u, v} (requires both u and v in Keys, u ≠ v).',
            onClick: () => execute('addEdge')
          },
          {
            ref: 'deleteEdge',
            type: 'button',
            label: 'Delete Edge',
            color: 'amber',
            title: 'Remove undirected edge {u, v} from adj(u) and adj(v).',
            onClick: () => execute('deleteEdge')
          },
          { type: 'divider' },
          {
            ref: 'successors',
            type: 'button',
            label: 'Successors',
            color: 'teal',
            title: 'Query adj(u): neighbors adjacent to vertex u.',
            onClick: () => execute('successors')
          },
          {
            ref: 'degree',
            type: 'button',
            label: 'Degree',
            color: 'cyan',
            title: 'Query degree(u) = |adj(u)|.',
            onClick: () => execute('degree')
          },
          {
            ref: 'vertices',
            type: 'button',
            label: 'Vertices',
            color: 'indigo',
            title: 'Query vertices(): collect all keys V from the dictionary.',
            onClick: () => execute('vertices')
          },
          {
            ref: 'edges',
            type: 'button',
            label: 'Edges',
            color: 'purple',
            title: 'Query edges(): collect all undirected edges {u, v}.',
            onClick: () => execute('edges')
          },
          {
            ref: 'numVertices',
            type: 'button',
            label: 'Num Vertices',
            color: 'violet',
            title: 'Query numVertices(): return |V|, the number of vertices.',
            onClick: () => execute('numVertices')
          },
          {
            ref: 'numEdges',
            type: 'button',
            label: 'Num Edges',
            color: 'slate',
            title: 'Query numEdges(): return |E|, the number of undirected edges.',
            onClick: () => execute('numEdges')
          },
          { type: 'divider' },
          {
            ref: 'preset',
            type: 'select',
            id: 'ug-preset-select',
            label: 'Preset',
            className: 'w-select-md',
            value: 'sample',
            options: presetOptions,
            title: 'Load a prebuilt undirected graph.',
            onChange: val => execute('preset', val)
          },
          {
            ref: 'random',
            type: 'button',
            label: 'Random',
            color: 'slate',
            title: 'Generate a random undirected graph.',
            onClick: () => execute('random')
          },
          {
            ref: 'clear',
            type: 'button',
            label: 'Clear',
            color: 'rose',
            title: 'Clear all vertices and edges (empty dictionary).',
            onClick: () => execute('clear'),
            isDisabled: ({ domainState }) => !domainState?.vertices?.length,
            disabledTitle: 'Disabled: Graph is already empty.'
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
            appId: 'undirectedgraph',
            title: 'Undo the last graph change (Ctrl+Z).'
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

      syncControls(getState());
      return {
        element: toolbar.element,
        clearInputs: toolbar.clearInputs,
        syncControls,
        handleEdgeClick(uLabel, vLabel) {
          const uInput = toolbar?.refs?.u?.input;
          const vInput = toolbar?.refs?.v?.input;
          if (uInput) {
            uInput.classList.remove('is-invalid');
            uInput.value = String(uLabel);
          }
          if (vInput) {
            vInput.classList.remove('is-invalid');
            vInput.value = String(vLabel);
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
