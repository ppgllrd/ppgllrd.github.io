(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.prim = domains.prim || {});

  const PRIM_PRESETS = [
    {
      id: 'sample',
      name: 'Sample',
      defaultSource: 'A',
      defaultDest: 'E',
      nodes: [
        { id: 'A', fx: 0.14, fy: 0.24 },
        { id: 'B', fx: 0.55, fy: 0.24 },
        { id: 'C', fx: 0.91, fy: 0.24 },
        { id: 'D', fx: 0.55, fy: 0.65 },
        { id: 'E', fx: 0.91, fy: 0.65 }
      ],
      edges: [
        { u: 'A', v: 'B', w: 3 },
        { u: 'A', v: 'D', w: 7 },
        { u: 'B', v: 'C', w: 4 },
        { u: 'B', v: 'D', w: 2 },
        { u: 'D', v: 'C', w: 5 },
        { u: 'D', v: 'E', w: 4 },
        { u: 'C', v: 'E', w: 6 }
      ]
    },
    {
      id: 'network',
      name: 'Classic (A–G)',
      defaultSource: 'A',
      defaultDest: 'G',
      nodes: [
        { id: 'A', fx: 0.10, fy: 0.45 },
        { id: 'B', fx: 0.34, fy: 0.16 },
        { id: 'C', fx: 0.36, fy: 0.78 },
        { id: 'D', fx: 0.60, fy: 0.45 },
        { id: 'E', fx: 0.64, fy: 0.14 },
        { id: 'F', fx: 0.68, fy: 0.84 },
        { id: 'G', fx: 0.92, fy: 0.48 }
      ],
      edges: [
        { u: 'A', v: 'B', w: 7 },
        { u: 'A', v: 'C', w: 5 },
        { u: 'B', v: 'C', w: 9 },
        { u: 'B', v: 'D', w: 7 },
        { u: 'B', v: 'E', w: 8 },
        { u: 'C', v: 'D', w: 15 },
        { u: 'C', v: 'F', w: 6 },
        { u: 'D', v: 'E', w: 5 },
        { u: 'D', v: 'F', w: 8 },
        { u: 'E', v: 'G', w: 9 },
        { u: 'F', v: 'G', w: 11 },
        { u: 'D', v: 'G', w: 4 }
      ]
    },
    {
      id: 'dense',
      name: 'Dense',
      defaultSource: '1',
      defaultDest: '4',
      nodes: [
        { id: '1', fx: 0.30, fy: 0.16 },
        { id: '2', fx: 0.70, fy: 0.16 },
        { id: '3', fx: 0.90, fy: 0.52 },
        { id: '4', fx: 0.70, fy: 0.86 },
        { id: '5', fx: 0.30, fy: 0.86 },
        { id: '6', fx: 0.10, fy: 0.52 },
        { id: 'C', fx: 0.50, fy: 0.52 }
      ],
      edges: [
        { u: '1', v: '2', w: 2 },
        { u: '2', v: '3', w: 3 },
        { u: '3', v: '4', w: 1 },
        { u: '4', v: '5', w: 2 },
        { u: '5', v: '6', w: 3 },
        { u: '6', v: '1', w: 1 },
        { u: 'C', v: '1', w: 4 },
        { u: 'C', v: '2', w: 3 },
        { u: 'C', v: '3', w: 5 },
        { u: 'C', v: '4', w: 2 },
        { u: 'C', v: '5', w: 4 },
        { u: 'C', v: '6', w: 3 }
      ]
    },
    {
      id: 'sparse',
      name: 'Sparse',
      defaultSource: 'S',
      defaultDest: 'T',
      nodes: [
        { id: 'S', fx: 0.08, fy: 0.52 },
        { id: 'A', fx: 0.28, fy: 0.24 },
        { id: 'B', fx: 0.28, fy: 0.80 },
        { id: 'C', fx: 0.52, fy: 0.24 },
        { id: 'D', fx: 0.52, fy: 0.80 },
        { id: 'E', fx: 0.74, fy: 0.52 },
        { id: 'T', fx: 0.96, fy: 0.52 }
      ],
      edges: [
        { u: 'S', v: 'A', w: 2 },
        { u: 'S', v: 'B', w: 4 },
        { u: 'A', v: 'C', w: 3 },
        { u: 'B', v: 'D', w: 1 },
        { u: 'C', v: 'E', w: 2 },
        { u: 'D', v: 'E', w: 5 },
        { u: 'E', v: 'T', w: 1 },
        { u: 'B', v: 'A', w: 1 }
      ]
    },
    {
      id: 'disconnected',
      name: 'Disconnected',
      defaultSource: 'A',
      defaultDest: 'C',
      nodes: [
        { id: 'A', fx: 0.12, fy: 0.28 },
        { id: 'B', fx: 0.38, fy: 0.18 },
        { id: 'C', fx: 0.38, fy: 0.80 },
        { id: 'D', fx: 0.12, fy: 0.72 },
        { id: 'X', fx: 0.68, fy: 0.28 },
        { id: 'Y', fx: 0.90, fy: 0.52 },
        { id: 'Z', fx: 0.68, fy: 0.76 }
      ],
      edges: [
        { u: 'A', v: 'B', w: 4 },
        { u: 'A', v: 'D', w: 2 },
        { u: 'D', v: 'C', w: 3 },
        { u: 'B', v: 'C', w: 5 },
        { u: 'B', v: 'D', w: 1 },
        { u: 'X', v: 'Y', w: 3 },
        { u: 'Y', v: 'Z', w: 2 },
        { u: 'X', v: 'Z', w: 6 }
      ]
    }
  ];

  const graphLayout = AlgoStruct.families?.graphLayout;
  if (graphLayout) {
    for (const p of PRIM_PRESETS) {
      if (p.id === 'sample' ||p.id === 'slides' || !p.nodes?.length) continue;
      p.nodes = graphLayout.applyLayoutToNodes(p.nodes, p.edges, { aspect: 1.25 });
    }
  }

  const PRIM_PSEUDOCODE = [
    {
      text: 'procedure Prim(source):',
      indent: 0,
      tokens: [
        { t: 'kw', v: 'procedure ' },
        { t: 'fn', v: 'Prim' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'source' },
        { t: 'op', v: '):' }
      ]
    },
    {
      text: 'tree ← ∅; inTree ← ∅; pq ← ∅',
      indent: 1,
      tokens: [
        { t: 'var', v: 'tree' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' },
        { t: 'op', v: '; ' },
        { t: 'var', v: 'inTree' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' },
        { t: 'op', v: '; ' },
        { t: 'var', v: 'pq' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' }
      ]
    },
    {
      text: 'pq.enqueue((null, source, 0))',
      indent: 1,
      tokens: [
        { t: 'var', v: 'pq' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'enqueue' },
        { t: 'op', v: '((' },
        { t: 'lit', v: 'null' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'source' },
        { t: 'op', v: ', ' },
        { t: 'lit', v: '0' },
        { t: 'op', v: '))' }
      ]
    },
    {
      text: 'while not pq.isEmpty():',
      indent: 1,
      tokens: [
        { t: 'kw', v: 'while not ' },
        { t: 'var', v: 'pq' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'isEmpty' },
        { t: 'op', v: '():' }
      ]
    },
    {
      text: '(from, to, w) ← pq.first()',
      indent: 2,
      tokens: [
        { t: 'op', v: '(' },
        { t: 'var', v: 'from' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ') ← ' },
        { t: 'var', v: 'pq' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'first' },
        { t: 'op', v: '()' }
      ]
    },
    {
      text: 'if to ∉ inTree:',
      indent: 2,
      isIfCheck: true,
      tokens: [
        { t: 'kw', v: 'if ' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ' ∉ ' },
        { t: 'var', v: 'inTree' },
        { t: 'op', v: ':' }
      ]
    },
    {
      text: 'inTree.add(to)',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'inTree' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'add' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'tree[to] ← (from, w)',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'tree' },
        { t: 'op', v: '[' },
        { t: 'var', v: 'to' },
        { t: 'op', v: '] ← (' },
        { t: 'var', v: 'from' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'for each (v, w) ∈ adj(to) \\ inTree:',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'kw', v: 'for each ' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ',' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ') ∈ ' },
        { t: 'fn', v: 'adj' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ') \\ ' },
        { t: 'var', v: 'inTree' },
        { t: 'op', v: ':' }
      ]
    },
    {
      text: 'pq.enqueue((to, v, w))',
      indent: 4,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'pq' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'enqueue' },
        { t: 'op', v: '((' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'w' },
        { t: 'op', v: '))' }
      ]
    }
  ];

  function getPreset(presetId) {
    return PRIM_PRESETS.find(p => p.id === presetId) || PRIM_PRESETS[0];
  }

  function dedupeUndirectedEdges(edges) {
    const seen = new Set();
    return (edges || []).filter(e => {
      const key = [e.u, e.v].sort().join('||');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function cloneGraph(graph) {
    return {
      id: graph.id,
      name: graph.name,
      defaultSource: graph.defaultSource,
      defaultDest: graph.defaultDest,
      nodes: (graph.nodes || []).map(n => ({ id: n.id, fx: n.fx, fy: n.fy })),
      edges: dedupeUndirectedEdges(graph.edges).map(e => ({ u: e.u, v: e.v, w: e.w }))
    };
  }

  function getActiveGraph(state) {
    if (state?.customGraph) return state.customGraph;
    return getPreset(state?.presetId || 'sample');
  }

  function getVertexIds(graph) {
    return (graph?.nodes || []).map(n => n.id);
  }

  function buildRandomGraph(rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const count = Math.floor(rand() * 3) + 6; // 6 to 8 vertices
    const labels = 'ABCDEFGH'.split('').slice(0, count);
    const nodes = labels.map((id, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      const jitterX = (rand() - 0.5) * 0.08;
      const jitterY = (rand() - 0.5) * 0.08;
      return {
        id,
        fx: Math.max(0.1, Math.min(0.9, Number((0.5 + Math.cos(angle) * 0.36 + jitterX).toFixed(3)))),
        fy: Math.max(0.16, Math.min(0.86, Number((0.52 + Math.sin(angle) * 0.33 + jitterY).toFixed(3))))
      };
    });

    const edges = [];
    const edgeExists = (u, v) =>
      edges.some(e => (e.u === u && e.v === v) || (e.u === v && e.v === u));

    for (let i = 0; i < count; i++) {
      const u = labels[i];
      const v = labels[(i + 1) % count];
      edges.push({ u, v, w: Math.floor(rand() * 9) + 1 });
    }

    const extraEdges = Math.floor(count * 0.85);
    let attempts = 0;
    while (edges.length < count + extraEdges && attempts < 120) {
      attempts++;
      const u = labels[Math.floor(rand() * count)];
      const v = labels[Math.floor(rand() * count)];
      if (u === v || edgeExists(u, v)) continue;
      edges.push({ u, v, w: Math.floor(rand() * 12) + 1 });
    }

    const laidOutNodes = graphLayout
      ? graphLayout.applyLayoutToNodes(nodes, edges, { aspect: 1.25 })
      : nodes;
    return {
      id: 'random',
      name: `Random (${count}V, ${edges.length}E)`,
      defaultSource: labels[0],
      defaultDest: labels[Math.floor(count / 2)],
      nodes: laidOutNodes,
      edges
    };
  }

  function createEmptyState(presetId, source, dest, customGraph) {
    const graph = customGraph ? cloneGraph(customGraph) : cloneGraph(getPreset(presetId || 'sample'));
    const verts = getVertexIds(graph);
    const src = source && verts.includes(source) ? source : (verts.includes(graph.defaultSource) ? graph.defaultSource : verts[0]);
    const dst = dest && verts.includes(dest) ? dest : (verts.includes(graph.defaultDest) ? graph.defaultDest : verts[verts.length - 1]);
    return {
      presetId: customGraph ? 'random' : graph.id,
      customGraph: customGraph ? graph : null,
      source: src,
      dest: dst,
      hasRun: false,
      inTree: [],
      edgeWeights: {},
      parents: {},
      dictKeysOrder: [],
      treeEdges: [],
      totalWeight: 0,
      lastPath: null,
      lastPathCost: null
    };
  }

  function cloneState(st) {
    return {
      presetId: st.presetId,
      customGraph: st.customGraph ? cloneGraph(st.customGraph) : null,
      source: st.source,
      dest: st.dest,
      hasRun: Boolean(st.hasRun),
      inTree: (st.inTree || []).slice(),
      edgeWeights: { ...(st.edgeWeights || {}) },
      parents: { ...(st.parents || {}) },
      dictKeysOrder: (st.dictKeysOrder || []).slice(),
      treeEdges: (st.treeEdges || []).map(e => [e[0], e[1]]),
      totalWeight: Number(st.totalWeight || 0),
      lastPath: st.lastPath ? st.lastPath.slice() : null,
      lastPathCost: st.lastPathCost !== undefined ? st.lastPathCost : null
    };
  }

  function buildTreeEdgesFromParents(keysOrder, parents) {
    const edges = [];
    for (const v of keysOrder) {
      const p = parents[v];
      if (p !== null && p !== undefined) {
        edges.push([p, v]);
      }
    }
    return edges;
  }

  function computeTotalTreeWeight(keysOrder, edgeWeights) {
    let total = 0;
    for (const v of keysOrder || []) {
      if (edgeWeights && edgeWeights[v] !== undefined) {
        total += Number(edgeWeights[v]);
      }
    }
    return total;
  }

  function reconstructTreePath(dest, source, parents, edgeWeights) {
    if (!parents || !Object.prototype.hasOwnProperty.call(parents, dest)) return null;
    const backward = [dest];
    const guard = new Set([dest]);
    let curr = dest;
    let cost = 0;
    while (parents[curr] !== null && parents[curr] !== undefined) {
      cost += Number(edgeWeights?.[curr] || 0);
      curr = parents[curr];
      if (guard.has(curr)) break;
      guard.add(curr);
      backward.push(curr);
    }
    if (backward[backward.length - 1] !== source) return null;
    return {
      backward,
      forward: backward.slice().reverse(),
      cost
    };
  }

  function buildAdjacencySummary(graph) {
    const map = {};
    for (const n of graph.nodes) map[n.id] = [];
    for (const e of graph.edges) {
      map[e.u]?.push(`${e.v}(${e.w})`);
      map[e.v]?.push(`${e.u}(${e.w})`);
    }
    return map;
  }

  class PrimModel {
    constructor(initialState) {
      this.state = cloneState(initialState || createEmptyState('sample'));
      this.scenes = [];
    }

    getState() {
      return cloneState(this.state);
    }

    _graphSnapshot() {
      return cloneGraph(getActiveGraph(this.state));
    }

    _buildDictOrder(keysOrder, parents, edgeWeights) {
      return (keysOrder || []).map(v => ({
        vertex: v,
        parent: parents[v] === undefined ? null : parents[v],
        weight: edgeWeights[v] ?? 0
      }));
    }

    _makeScene(overrides) {
      return {
        presetId: this.state.presetId,
        graph: this._graphSnapshot(),
        source: this.state.source,
        dest: this.state.dest,
        hasRun: this.state.hasRun,
        pq: [],
        pqAction: null,
        newItemId: null,
        sortingItemId: null,
        currentExt: null,
        currentVertex: null,
        flashVertex: null,
        alreadyVisited: false,
        inTree: this.state.inTree.slice(),
        newInTree: null,
        edgeWeights: { ...this.state.edgeWeights },
        parents: { ...this.state.parents },
        dictOrder: this._buildDictOrder(this.state.dictKeysOrder, this.state.parents, this.state.edgeWeights),
        updatedDictKey: null,
        treeEdges: this.state.treeEdges.map(e => [e[0], e[1]]),
        totalWeight: this.state.totalWeight || 0,
        candidateEdges: [],
        activeEdge: null,
        activeLine: -1,
        activeLines: [],
        pathTrace: null,
        completed: false,
        text: '',
        pause: true,
        ...(overrides || {})
      };
    }

    showCurrent(statusMsg) {
      this.scenes = [];
      const graph = getActiveGraph(this.state);
      const defaultMsg = this.state.hasRun
        ? `Prim(${this.state.source}) on ${graph.name}: MST covers ${this.state.inTree.length}/${graph.nodes.length} vertices (total weight = ${this.state.totalWeight}).`
        : `${graph.name} (Undirected) ready. Choose a source vertex and click Run Prim.`;
      this.scenes.push(
        this._makeScene({
          completed: this.state.hasRun,
          text: statusMsg || defaultMsg,
          pause: false
        })
      );
      return this.scenes;
    }

    selectPreset(presetId) {
      this.state = createEmptyState(presetId, null, null, null);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(
        `Loaded ${graph.name} (${graph.nodes.length} vertices, ${graph.edges.length} edges). Click Run Prim.`
      );
    }

    generateRandom(rng) {
      const randGraph = buildRandomGraph(rng);
      this.state = createEmptyState('random', randGraph.defaultSource, randGraph.defaultDest, randGraph);
      return this.showCurrent(
        `Generated ${randGraph.name}. Choose a source vertex and click Run Prim.`
      );
    }

    setSource(source) {
      const graph = getActiveGraph(this.state);
      const verts = getVertexIds(graph);
      if (!verts.includes(source)) return this.scenes;
      if (this.state.hasRun) {
        this.state = createEmptyState(this.state.presetId, source, this.state.dest, this.state.customGraph);
      } else {
        this.state.source = source;
      }
      return this.showCurrent(`Source set to ${source}. Click Run Prim to build the Minimum Spanning Tree.`);
    }

    resetTraversal() {
      this.state = createEmptyState(this.state.presetId, this.state.source, this.state.dest, this.state.customGraph);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(`Reset Minimum Spanning Tree on ${graph.name}.`);
    }

    clearPath() {
      this.state.lastPath = null;
      this.state.lastPathCost = null;
      const graph = getActiveGraph(this.state);
      return this.showCurrent(
        `Path cleared. Prim(${this.state.source}) on ${graph.name} (total weight = ${this.state.totalWeight}): click any tree vertex for pathTo.`
      );
    }

    runPrim(sourceOverride) {
      const graph = cloneGraph(getActiveGraph(this.state));
      const verts = getVertexIds(graph);
      const source = sourceOverride && verts.includes(sourceOverride) ? sourceOverride : this.state.source;

      this.state = createEmptyState(this.state.presetId, source, this.state.dest, this.state.customGraph);
      this.scenes = [];

      const edgeWeights = {};
      const parents = {};
      const dictKeysOrder = [];
      const inTree = [];
      const inTreeSet = new Set();
      const pq = [];
      let nextSeq = 1;

      const getNeighbors = nodeId =>
        graph.edges
          .filter(e => e.u === nodeId || e.v === nodeId)
          .map(e => ({ vertex: e.u === nodeId ? e.v : e.u, weight: e.w }))
          .sort((a, b) => a.vertex.localeCompare(b.vertex));

      const fmtExt = (from, to, w) => `(${from === null ? 'null' : from} → ${to}, ${w})`;

      const snap = extra => {
        this.scenes.push({
          presetId: this.state.presetId,
          graph,
          source,
          dest: this.state.dest,
          hasRun: false,
          pq: pq.map(item => ({ id: item.id, from: item.from, to: item.to, weight: item.weight })),
          pqAction: null,
          newItemId: null,
          sortingItemId: null,
          currentExt: null,
          currentVertex: null,
          flashVertex: null,
          alreadyVisited: false,
          inTree: inTree.slice(),
          newInTree: null,
          edgeWeights: { ...edgeWeights },
          parents: { ...parents },
          dictOrder: this._buildDictOrder(dictKeysOrder, parents, edgeWeights),
          updatedDictKey: null,
          treeEdges: buildTreeEdgesFromParents(dictKeysOrder, parents),
          totalWeight: computeTotalTreeWeight(dictKeysOrder, edgeWeights),
          candidateEdges: [],
          activeEdge: null,
          activeLine: -1,
          activeLines: [],
          pathTrace: null,
          completed: false,
          text: '',
          pause: true,
          ...extra
        });
      };

      const enqueueWithSort = (from, to, weight, lineInfo, extraBase) => {
        const entry = { id: `ext-${nextSeq++}`, from, to, weight };
        pq.push(entry);
        snap({
          ...extraBase,
          pqAction: 'add',
          newItemId: entry.id,
          activeLine: lineInfo.activeLine,
          activeLines: lineInfo.activeLines,
          text: lineInfo.addText
        });

        let k = pq.length - 1;
        while (k > 0 && pq[k].weight < pq[k - 1].weight) {
          const tmp = pq[k];
          pq[k] = pq[k - 1];
          pq[k - 1] = tmp;
          k--;
          snap({
            ...extraBase,
            pqAction: 'sort',
            sortingItemId: entry.id,
            activeLine: lineInfo.activeLine,
            activeLines: lineInfo.activeLines,
            text: `Reorder PQ by weight: bubble ${fmtExt(from, to, weight)} up to rank ${k + 1}.`
          });
        }
      };

      snap({
        activeLine: 1,
        activeLines: [1],
        text: `Prim(${source}): initialize empty tree dictionary, inTree set, and min-priority queue.`
      });

      enqueueWithSort(
        null,
        source,
        0,
        {
          activeLine: 2,
          activeLines: [2],
          addText: `Enqueue initial entry (null → ${source}, 0) into priority queue.`
        },
        {}
      );

      while (pq.length > 0) {
        const ext = pq.shift();
        const { from, to, weight } = ext;
        const curExt = { from, to, weight };

        snap({
          pqAction: 'pop',
          currentExt: curExt,
          currentVertex: to,
          activeEdge: from !== null ? [from, to] : null,
          activeLine: 4,
          activeLines: [4],
          text: `Dequeue minimum-weight candidate ${fmtExt(from, to, weight)} from priority queue.`
        });

        if (!inTreeSet.has(to)) {
          inTreeSet.add(to);
          inTree.push(to);
          snap({
            currentExt: curExt,
            currentVertex: to,
            flashVertex: to,
            newInTree: to,
            activeEdge: from !== null ? [from, to] : null,
            activeLine: 6,
            activeLines: [5, 6],
            text:
              from === null
                ? `${to} ∉ inTree (true) → add ${to} to spanning tree as root.`
                : `${to} ∉ inTree (true) → add ${to} to spanning tree via edge (${from} — ${to}, weight ${weight}).`
          });

          edgeWeights[to] = weight;
          parents[to] = from;
          dictKeysOrder.push(to);
          snap({
            currentExt: curExt,
            currentVertex: to,
            flashVertex: to,
            updatedDictKey: to,
            activeLine: 7,
            activeLines: [7],
            text:
              from === null
                ? `Record tree[${to}] ← (null, 0).`
                : `Record tree[${to}] ← (${from}, ${weight}) and add (${from} — ${to}) to spanning tree.`
          });

          const unvisitedNeighbors = getNeighbors(to).filter(nb => !inTreeSet.has(nb.vertex));
          if (unvisitedNeighbors.length === 0) {
            snap({
              currentExt: curExt,
              currentVertex: to,
              flashVertex: to,
              activeLine: 8,
              activeLines: [8],
              text: `Vertex ${to} has no adjacent vertices outside the spanning tree.`
            });
          } else {
            const checkedEdges = [];
            for (const nb of unvisitedNeighbors) {
              const v = nb.vertex;
              const w = nb.weight;
              checkedEdges.push([to, v]);

              enqueueWithSort(
                to,
                v,
                w,
                {
                  activeLine: 9,
                  activeLines: [8, 9],
                  addText: `Enqueue candidate edge (${to} → ${v}, weight ${w}) into priority queue.`
                },
                {
                  currentExt: curExt,
                  currentVertex: to,
                  flashVertex: to,
                  candidateEdges: checkedEdges.map(e => [e[0], e[1]]),
                  activeEdge: [to, v]
                }
              );
            }
          }
        } else {
          snap({
            currentExt: curExt,
            currentVertex: null,
            alreadyVisited: true,
            activeEdge: from !== null ? [from, to] : null,
            activeLine: 5,
            activeLines: [5],
            text: `Check ${to} ∉ inTree: false — ${to} is already in spanning tree, discard cycle edge ${fmtExt(from, to, weight)}.`
          });
        }
      }

      const finalTreeEdges = buildTreeEdgesFromParents(dictKeysOrder, parents);
      const totalWeight = computeTotalTreeWeight(dictKeysOrder, edgeWeights);
      this.state.hasRun = true;
      this.state.inTree = inTree.slice();
      this.state.edgeWeights = { ...edgeWeights };
      this.state.parents = { ...parents };
      this.state.dictKeysOrder = dictKeysOrder.slice();
      this.state.treeEdges = finalTreeEdges.map(e => [e[0], e[1]]);
      this.state.totalWeight = totalWeight;
      this.state.lastPath = null;
      this.state.lastPathCost = null;

      const totalNodes = graph.nodes.length;
      const unreachable = totalNodes - inTreeSet.size;
      const doneText =
        unreachable === 0
          ? `Prim(${source}) complete! Priority queue is empty; MST spans all ${totalNodes} vertices (total weight = ${totalWeight}). Click any vertex for tree pathTo.`
          : `Prim(${source}) complete! Spanning tree covers ${inTreeSet.size}/${totalNodes} vertices (total weight = ${totalWeight}; ${unreachable} unreachable).`;

      snap({
        hasRun: true,
        completed: true,
        activeLine: 3,
        activeLines: [3],
        text: doneText
      });

      return this.scenes;
    }

    runPathTo(destOverride) {
      const graph = getActiveGraph(this.state);
      const verts = getVertexIds(graph);
      const dest = destOverride && verts.includes(destOverride) ? destOverride : this.state.dest;
      this.state.dest = dest;
      this.scenes = [];

      if (!this.state.hasRun) {
        return this.showCurrent('Run Prim first before querying pathTo(dest).');
      }

      const info = reconstructTreePath(dest, this.state.source, this.state.parents, this.state.edgeWeights);
      if (!info) {
        this.state.lastPath = null;
        this.state.lastPathCost = null;
        this.scenes.push(
          this._makeScene({
            completed: true,
            text: `pathTo(${dest}): unreachable from ${this.state.source} (not in spanning tree).`,
            pathTrace: {
              dest,
              notReachable: true,
              visitedNodes: [],
              edges: [],
              dictKeys: [],
              dictJumps: [],
              currentKey: null,
              complete: true,
              forwardPath: null,
              totalCost: null
            }
          })
        );
        return this.scenes;
      }

      const { backward, forward, cost } = info;
      this.scenes.push(
        this._makeScene({
          completed: true,
          text: `pathTo(${dest}): start at ${dest} and follow spanningTree parents back to ${this.state.source}.`,
          pathTrace: {
            dest,
            visitedNodes: [backward[0]],
            edges: [],
            dictKeys: [backward[0]],
            dictJumps: [],
            currentKey: backward[0],
            complete: backward.length === 1,
            forwardPath: backward.length === 1 ? forward : null,
            totalCost: cost
          }
        })
      );

      const nodesSoFar = [backward[0]];
      const edgesSoFar = [];
      const dictKeysSoFar = [backward[0]];
      const dictJumpsSoFar = [];

      for (let i = 0; i < backward.length - 1; i++) {
        const child = backward[i];
        const parent = backward[i + 1];
        edgesSoFar.push([child, parent]);
        nodesSoFar.push(parent);
        dictKeysSoFar.push(parent);
        dictJumpsSoFar.push([child, parent]);

        this.scenes.push(
          this._makeScene({
            completed: true,
            text: `pathTo(${dest}): tree[${child}] has parent ${parent}. Reverse path: ${nodesSoFar.join(' → ')}.`,
            pathTrace: {
              dest,
              visitedNodes: nodesSoFar.slice(),
              edges: edgesSoFar.map(e => e.slice()),
              dictKeys: dictKeysSoFar.slice(),
              dictJumps: dictJumpsSoFar.map(j => j.slice()),
              currentKey: parent,
              activeEdge: [child, parent],
              complete: false,
              totalCost: cost
            }
          })
        );
      }

      this.scenes.push(
        this._makeScene({
          completed: true,
          text: `pathTo(${dest}): spanning tree path ${forward.join(' → ')} with edge sum ${cost} (tap empty canvas to clear).`,
          pathTrace: {
            dest,
            visitedNodes: backward.slice(),
            edges: edgesSoFar.map(e => e.slice()),
            dictKeys: backward.slice(),
            dictJumps: dictJumpsSoFar.map(j => j.slice()),
            currentKey: this.state.source,
            complete: true,
            forwardPath: forward.slice(),
            totalCost: cost
          }
        })
      );

      this.state.lastPath = forward.slice();
      this.state.lastPathCost = cost;
      return this.scenes;
    }
  }

  domain.PRIM_PRESETS = PRIM_PRESETS;
  domain.PRIM_PSEUDOCODE = PRIM_PSEUDOCODE;
  domain.getPreset = getPreset;
  domain.getActiveGraph = getActiveGraph;
  domain.getVertexIds = getVertexIds;
  domain.buildRandomGraph = buildRandomGraph;
  domain.buildAdjacencySummary = buildAdjacencySummary;
  domain.reconstructTreePath = reconstructTreePath;
  domain.createEmptyState = createEmptyState;
  domain.cloneState = cloneState;
  domain.PrimModel = PrimModel;
  domain.createModel = state => new PrimModel(state);
})(window);
