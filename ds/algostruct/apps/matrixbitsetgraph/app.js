(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const ui = (AlgoStruct.ui = AlgoStruct.ui || {});
  const domain = AlgoStruct.domains.matrixbitsetgraph;

  function toSnapshots(scenes, nextState) {
    return (scenes || []).map(snap => ({
      ...snap,
      state: snap.state || nextState
    }));
  }

  function buildInitialMatrixBitSetGraph() {
    const state = domain.createEmptyState('sample');
    const model = domain.createModel(state);
    const snaps = model.showCurrent(domain.descriptor.defaultStatus);
    return {
      state: model.getState(),
      snapshots: toSnapshots(snaps, model.getState())
    };
  }

  AlgoStruct.registerApp('matrixbitsetgraph', {
    descriptor: domain.descriptor,
    layoutEngine: domain.MatrixBitSetGraphLayout,
    sceneCompiler: domain.MatrixBitSetGraphSceneCompiler,

    buildInitial: buildInitialMatrixBitSetGraph,

    undo: {
      instant: false,
      buildSnapshots(restored) {
        const model = domain.createModel(restored);
        return model.showCurrent('Undo successful.');
      }
    },

    getStats(domainState) {
      const st = domainState || domain.createEmptyState('sample');
      const verts = domain.getActiveVertices(st);
      const edges = domain.listEdges(st);
      const bounds = domain.getOccupiedBounds(st.occupiedIndices);
      const mapText = verts.length > 0
        ? verts.map(v => `${v}→${st.vertexToIndex[v]}`).join(', ')
        : '∅';
      const arrText = (st.indexToVertex || [])
        .map((v, i) => `${i}:${v === null ? 'null' : v}`)
        .join('  ');
      const bitsText = (st.occupiedIndices || [])
        .map((b, i) => `${i}:${b ? 'T' : 'F'}`)
        .join(' ');
      const boundsText = bounds.min >= 0 ? `[${bounds.min}..${bounds.max}]` : '(empty)';

      return {
        metaText: `capacity=${st.capacity} (${st.capacity}×${st.capacity} matrix)`,
        rows: [
          { label: 'Capacity (C)', value: `${st.capacity} (${st.capacity}×${st.capacity} matrix)` },
          { label: 'occupiedIndices (BitSet)', value: bitsText },
          { label: 'Occupied bounds [min..max]', value: boundsText },
          { label: 'vertexToIndex', value: mapText },
          { label: 'indexToVertex[]', value: arrText },
          { label: 'vertices() (keys)', value: domain.formatSet(verts) },
          { label: 'edges() (computed)', value: domain.formatEdgesSet(edges) }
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
          const existed = prevState.vertexToIndex?.[u] !== undefined;
          const curCount = domain.getActiveVertices(prevState).length;
          scenes = model.addVertex(u);
          isMutating = !existed && curCount < domain.MAX_VERTICES;
          logText = `addVertex(${u})`;
        } else if (action === 'deleteVertex') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          const existed = prevState.vertexToIndex?.[u] !== undefined;
          scenes = model.deleteVertex(u);
          isMutating = existed;
          logText = `deleteVertex(${u})`;
        } else if (action === 'addEdge') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          const v = readVertexInput(vInput, 'v');
          if (!v) return;
          const i1 = prevState.vertexToIndex?.[u];
          const i2 = prevState.vertexToIndex?.[v];
          const canAdd =
            u !== v &&
            i1 !== undefined &&
            i2 !== undefined &&
            !prevState.matrix?.[i1]?.[i2];
          scenes = model.addEdge(u, v);
          isMutating = Boolean(canAdd);
          logText = `addEdge(${u}, ${v})`;
        } else if (action === 'deleteEdge') {
          const u = readVertexInput(uInput, 'u');
          if (!u) return;
          const v = readVertexInput(vInput, 'v');
          if (!v) return;
          const i1 = prevState.vertexToIndex?.[u];
          const i2 = prevState.vertexToIndex?.[v];
          const existed = Boolean(
            u !== v &&
            i1 !== undefined &&
            i2 !== undefined &&
            prevState.matrix?.[i1]?.[i2]
          );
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
        } else if (action === 'numberOfVertices') {
          scenes = model.queryNumberOfVertices();
          isMutating = false;
          logText = 'numberOfVertices()';
        } else if (action === 'numberOfEdges') {
          scenes = model.queryNumberOfEdges();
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
          if (domain.getActiveVertices(prevState).length === 0 && prevState.capacity === domain.INITIAL_CAPACITY) {
            return;
          }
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
            id: 'mbg-u-input',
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
            id: 'mbg-v-input',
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
            title: 'Scan occupiedIndices.nextMissing(0) (expanding 2× if full) and add vertex u.',
            onClick: () => execute('addVertex')
          },
          {
            ref: 'deleteVertex',
            type: 'button',
            label: 'Delete Vertex',
            color: 'rose',
            title: 'Highlight [min..max] sub-square, clear row/col of u via ceiling(), mark BitSet bit F, and null indexToVertex[idx].',
            onClick: () => execute('deleteVertex')
          },
          {
            ref: 'addEdge',
            type: 'button',
            label: 'Add Edge',
            color: 'sky',
            title: 'Highlight [min..max] bounds and set matrix[i][j] = matrix[j][i] = T for undirected edge u - v.',
            onClick: () => execute('addEdge')
          },
          {
            ref: 'deleteEdge',
            type: 'button',
            label: 'Delete Edge',
            color: 'amber',
            title: 'Highlight [min..max] bounds and set matrix[i][j] = matrix[j][i] = F.',
            onClick: () => execute('deleteEdge')
          },
          { type: 'divider' },
          {
            ref: 'successors',
            type: 'button',
            label: 'Successors',
            color: 'teal',
            title: 'Highlight [min..max] sub-square and scan row of u via occupiedIndices.ceiling().',
            onClick: () => execute('successors')
          },
          {
            ref: 'degree',
            type: 'button',
            label: 'Degree',
            color: 'cyan',
            title: 'Highlight [min..max] sub-square and count occupied T entries in row of u.',
            onClick: () => execute('degree')
          },
          {
            ref: 'vertices',
            type: 'button',
            label: 'Vertices',
            color: 'indigo',
            title: 'Collect all keys stored in vertexToIndex.',
            onClick: () => execute('vertices')
          },
          {
            ref: 'edges',
            type: 'button',
            label: 'Edges',
            color: 'purple',
            title: 'Highlight [min..max] × [min..max] sub-square and scan occupied upper triangle (j > i).',
            onClick: () => execute('edges')
          },
          {
            ref: 'numberOfVertices',
            type: 'button',
            label: 'Num Vertices',
            color: 'violet',
            title: 'Return vertexToIndex.size().',
            onClick: () => execute('numberOfVertices')
          },
          {
            ref: 'numberOfEdges',
            type: 'button',
            label: 'Num Edges',
            color: 'slate',
            title: 'Compute edge count by scanning occupied [min..max] upper triangle (no stored field).',
            onClick: () => execute('numberOfEdges')
          },
          { type: 'divider' },
          {
            ref: 'preset',
            type: 'select',
            id: 'mbg-preset-select',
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
            title: 'Generate a random undirected graph with occupied BitSet indices.',
            onClick: () => execute('random')
          },
          {
            ref: 'clear',
            type: 'button',
            label: 'Clear',
            color: 'rose',
            title: 'Reset to empty 8×8 matrix and all-F BitSet.',
            onClick: () => execute('clear'),
            isDisabled: ({ domainState }) =>
              domain.getActiveVertices(domainState).length === 0 &&
              domainState?.capacity === domain.INITIAL_CAPACITY,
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
            appId: 'matrixbitsetgraph',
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
