(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.dijkstra = domains.dijkstra || {});

  const DIJKSTRA_PRESETS = [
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
        { id: 'T', fx: 0.99, fy: 0.52 }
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
      id: 'diamond',
      name: 'Equal Costs',
      defaultSource: 'S',
      defaultDest: 'E',
      nodes: [
        { id: 'S', fx: 0.10, fy: 0.52 },
        { id: 'U1', fx: 0.30, fy: 0.20 },
        { id: 'D1', fx: 0.30, fy: 0.84 },
        { id: 'M', fx: 0.50, fy: 0.52 },
        { id: 'U2', fx: 0.70, fy: 0.20 },
        { id: 'D2', fx: 0.70, fy: 0.84 },
        { id: 'E', fx: 0.90, fy: 0.52 }
      ],
      edges: [
        { u: 'S', v: 'U1', w: 5 },
        { u: 'S', v: 'D1', w: 5 },
        { u: 'U1', v: 'M', w: 5 },
        { u: 'D1', v: 'M', w: 5 },
        { u: 'M', v: 'U2', w: 5 },
        { u: 'M', v: 'D2', w: 5 },
        { u: 'U2', v: 'E', w: 5 },
        { u: 'D2', v: 'E', w: 5 }
      ]
    },
    {
      id: 'disconnected',
      name: 'Disconnected',
      defaultSource: 'A',
      defaultDest: 'Y',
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
    for (const p of DIJKSTRA_PRESETS) {
      if (p.id === 'sample' || p.id === 'slides' || !p.nodes?.length) continue;
      p.nodes = graphLayout.applyLayoutToNodes(p.nodes, p.edges, { aspect: 1.25 });
    }
  }

  // Concise pseudocode for extension-based Dijkstra(weightedGraph, source)
  const DIJKSTRA_PSEUDOCODE = [
    {
      text: 'procedure Dijkstra(source):',
      indent: 0,
      tokens: [
        { t: 'kw', v: 'procedure ' },
        { t: 'fn', v: 'Dijkstra' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'source' },
        { t: 'op', v: '):' }
      ]
    },
    {
      text: 'dict ← ∅; finalized ← ∅; pq ← ∅',
      indent: 1,
      tokens: [
        { t: 'var', v: 'dict' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' },
        { t: 'op', v: '; ' },
        { t: 'var', v: 'finalized' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' },
        { t: 'op', v: '; ' },
        { t: 'var', v: 'pq' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' }
      ]
    },
    {
      text: 'pq.enqueue(Ext(null, source, 0))',
      indent: 1,
      tokens: [
        { t: 'var', v: 'pq' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'enqueue' },
        { t: 'op', v: '(' },
        { t: 'var',v: 'Ext' },
        { t: 'op', v: '(' },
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
      text: 'Ext(from, to, cost) ← pq.dequeue()',
      indent: 2,
      tokens: [
        { t: 'var',v: 'Ext' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'from' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'cost' },
        { t: 'op', v: ') ← ' },
        { t: 'var', v: 'pq' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'dequeue' },
        { t: 'op', v: '()' }
      ]
    },
    {
      text: 'if to ∉ finalized:',
      indent: 2,
      isIfCheck: true,
      tokens: [
        { t: 'kw', v: 'if ' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ' ∉ ' },
        { t: 'var', v: 'finalized' },
        { t: 'op', v: ':' }
      ]
    },
    {
      text: 'finalized.add(to)',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'finalized' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'add' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'dict[to] ← (cost, from)',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'dict' },
        { t: 'op', v: '[' },
        { t: 'var', v: 'to' },
        { t: 'op', v: '] ← (' },
        { t: 'var', v: 'cost' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'from' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'for each (v, w) ∈ succ(to) \\ finalized:',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'kw', v: 'for each ' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ',' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ') ∈ ' },
        { t: 'fn', v: 'succ' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ') \\ ' },
        { t: 'var', v: 'finalized' },
        { t: 'op', v: ':' }
      ]
    },
    {
      text: 'pq.enqueue(Ext(to, v, cost + w))',
      indent: 4,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'pq' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'enqueue' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'Ext' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'to' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'cost' },
        { t: 'op', v: ' + ' },
        { t: 'var', v: 'w' },
        { t: 'op', v: '))' }
      ]
    }
  ];

  const DIJKSTRA_COST_PSEUDOCODE = DIJKSTRA_PSEUDOCODE.map((line, idx) =>
    idx === 7
      ? {
          text: 'dict[to] ← cost',
          indent: 3,
          inIfBody: true,
          tokens: [
            { t: 'var', v: 'dict' },
            { t: 'op', v: '[' },
            { t: 'var', v: 'to' },
            { t: 'op', v: '] ← ' },
            { t: 'var', v: 'cost' }
          ]
        }
      : line
  );

  function getPseudocode(pathsEnabled) {
    return pathsEnabled ? DIJKSTRA_PSEUDOCODE : DIJKSTRA_COST_PSEUDOCODE;
  }

  function getPreset(presetId) {
    return DIJKSTRA_PRESETS.find(p => p.id === presetId) || DIJKSTRA_PRESETS[0];
  }

  function cloneGraph(graph) {
    return {
      id: graph.id,
      name: graph.name,
      defaultSource: graph.defaultSource,
      defaultDest: graph.defaultDest,
      nodes: (graph.nodes || []).map(n => ({ id: n.id, fx: n.fx, fy: n.fy })),
      edges: (graph.edges || []).map(e => ({ u: e.u, v: e.v, w: e.w }))
    };
  }

  function getActiveGraph(state) {
    if (state?.customGraph) return state.customGraph;
    return getPreset(state?.presetId || 'sample');
  }

  function getVertexIds(graph) {
    return (graph?.nodes || []).map(n => n.id);
  }

  function dedupeUndirectedEdges(edges) {
    const seen = new Set();
    return edges.filter(e => {
      const key = [e.u, e.v].sort().join('||');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function buildRandomGraph(directed, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const count = Math.floor(rand() * 3) + 6; // 6 to 8 nodes
    const labels = 'abcdefgh'.split('').slice(0, count);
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
      edges.some(e =>
        directed ? e.u === u && e.v === v : (e.u === u && e.v === v) || (e.u === v && e.v === u)
      );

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

  function createEmptyState(presetId, source, dest, directed, customGraph, paths = false) {
    const graph = customGraph ? cloneGraph(customGraph) : cloneGraph(getPreset(presetId || 'sample'));
    if (!directed) {
      graph.edges = dedupeUndirectedEdges(graph.edges);
    }
    const verts = getVertexIds(graph);
    const src = source && verts.includes(source) ? source : graph.defaultSource;
    const dst = dest && verts.includes(dest) ? dest : graph.defaultDest;
    return {
      presetId: customGraph ? 'random' : graph.id,
      customGraph: customGraph ? graph : null,
      directed: Boolean(directed),
      paths: Boolean(paths),
      source: src,
      dest: dst,
      hasRun: false,
      finalized: [],
      distances: {},
      predecessors: {},
      dictKeysOrder: [],
      treeEdges: [],
      lastPath: null,
      lastPathCost: null
    };
  }

  function cloneState(st) {
    return {
      presetId: st.presetId,
      customGraph: st.customGraph ? cloneGraph(st.customGraph) : null,
      directed: Boolean(st.directed),
      paths: Boolean(st.paths),
      source: st.source,
      dest: st.dest,
      hasRun: Boolean(st.hasRun),
      finalized: (st.finalized || []).slice(),
      distances: { ...(st.distances || {}) },
      predecessors: { ...(st.predecessors || {}) },
      dictKeysOrder: (st.dictKeysOrder || []).slice(),
      treeEdges: (st.treeEdges || []).map(e => [e[0], e[1]]),
      lastPath: st.lastPath ? st.lastPath.slice() : null,
      lastPathCost: st.lastPathCost !== undefined ? st.lastPathCost : null
    };
  }

  function buildTreeEdgesFromPredecessors(keysOrder, predecessors) {
    const edges = [];
    for (const v of keysOrder) {
      const p = predecessors[v];
      if (p !== null && p !== undefined) {
        edges.push([p, v]);
      }
    }
    return edges;
  }

  function reconstructPath(dest, distances, predecessors) {
    if (!distances || distances[dest] === undefined) return null;
    const backward = [dest];
    const guard = new Set([dest]);
    let curr = dest;
    while (predecessors && predecessors[curr] !== null && predecessors[curr] !== undefined) {
      curr = predecessors[curr];
      if (guard.has(curr)) break;
      guard.add(curr);
      backward.push(curr);
    }
    return {
      backward,
      forward: backward.slice().reverse(),
      cost: distances[dest]
    };
  }

  function buildAdjacencySummary(graph, directed) {
    const map = {};
    for (const n of graph.nodes) map[n.id] = [];
    for (const e of graph.edges) {
      map[e.u]?.push(`${e.v}(${e.w})`);
      if (!directed) map[e.v]?.push(`${e.u}(${e.w})`);
    }
    return map;
  }

  class DijkstraModel {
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

    _buildDictOrder(keysOrder, distances, predecessors) {
      return (keysOrder || []).map(v => ({
        vertex: v,
        dist: distances[v],
        pred: predecessors[v] === undefined ? null : predecessors[v]
      }));
    }

    _makeScene(overrides) {
      return {
        presetId: this.state.presetId,
        graph: this._graphSnapshot(),
        directed: this.state.directed,
        paths: Boolean(this.state.paths),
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
        finalized: this.state.finalized.slice(),
        newFinalized: null,
        distances: { ...this.state.distances },
        predecessors: { ...this.state.predecessors },
        dictOrder: this._buildDictOrder(this.state.dictKeysOrder, this.state.distances, this.state.predecessors),
        updatedDictKey: null,
        treeEdges: this.state.treeEdges.map(e => [e[0], e[1]]),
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
      const modeLabel = this.state.directed ? 'Directed' : 'Undirected';
      const defaultMsg = this.state.hasRun
        ? this.state.paths
          ? `Dijkstra(${this.state.source}) on ${graph.name} (${modeLabel}): finalized ${this.state.finalized.length}/${graph.nodes.length} vertices.`
          : `Dijkstra(${this.state.source}) on ${graph.name} (${modeLabel}): computed optimal costs for ${this.state.finalized.length}/${graph.nodes.length} vertices.`
        : `${graph.name} (${modeLabel}) ready. Choose a source vertex and click Run Dijkstra.`;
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
      this.state = createEmptyState(presetId, null, null, this.state.directed, null, this.state.paths);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(
        `Loaded ${graph.name} (${graph.nodes.length} vertices, ${graph.edges.length} edges). Click Run Dijkstra.`
      );
    }

    generateRandom(rng) {
      const randGraph = buildRandomGraph(this.state.directed, rng);
      this.state = createEmptyState('random', randGraph.defaultSource, randGraph.defaultDest, this.state.directed, randGraph, this.state.paths);
      return this.showCurrent(
        `Generated ${randGraph.name}. Choose a source vertex and click Run Dijkstra.`
      );
    }

    setDirected(directed) {
      const nextDirected = Boolean(directed);
      const baseGraph = this.state.customGraph ? cloneGraph(this.state.customGraph) : null;
      this.state = createEmptyState(
        this.state.presetId,
        this.state.source,
        this.state.dest,
        nextDirected,
        baseGraph,
        this.state.paths
      );
      return this.showCurrent(
        `Switched graph mode to ${nextDirected ? 'Directed' : 'Undirected'}. Click Run Dijkstra.`
      );
    }

    setPaths(paths) {
      const nextPaths = Boolean(paths);
      this.state.paths = nextPaths;
      if (!nextPaths) {
        this.state.lastPath = null;
        this.state.lastPathCost = null;
      }
      const graph = getActiveGraph(this.state);
      const statusMsg = this.state.hasRun
        ? nextPaths
          ? `Paths enabled on ${graph.name}: click any finalized vertex or use Dest + Path To.`
          : `Paths disabled on ${graph.name}: showing optimal costs only.`
        : nextPaths
          ? `Paths enabled: will compute shortest paths and spanning tree.`
          : `Paths disabled: will compute optimal costs only.`;
      return this.showCurrent(statusMsg);
    }

    setSource(source) {
      const graph = getActiveGraph(this.state);
      const verts = getVertexIds(graph);
      if (!verts.includes(source)) return this.scenes;
      if (this.state.hasRun) {
        this.state = createEmptyState(
          this.state.presetId,
          source,
          this.state.dest,
          this.state.directed,
          this.state.customGraph,
          this.state.paths
        );
      } else {
        this.state.source = source;
      }
      const goal = this.state.paths ? 'shortest paths' : 'optimal costs';
      return this.showCurrent(`Source set to ${source}. Click Run Dijkstra to compute ${goal}.`);
    }

    resetTraversal() {
      this.state = createEmptyState(
        this.state.presetId,
        this.state.source,
        this.state.dest,
        this.state.directed,
        this.state.customGraph,
        this.state.paths
      );
      const graph = getActiveGraph(this.state);
      const goal = this.state.paths ? 'shortest paths' : 'optimal costs';
      return this.showCurrent(`Reset ${goal} on ${graph.name}.`);
    }

    clearPath() {
      this.state.lastPath = null;
      this.state.lastPathCost = null;
      const graph = getActiveGraph(this.state);
      const msg = this.state.paths
        ? `Path cleared. Dijkstra(${this.state.source}) on ${graph.name}: click any finalized vertex for pathTo.`
        : `Path cleared. Dijkstra(${this.state.source}) on ${graph.name}: optimal costs computed.`;
      return this.showCurrent(msg);
    }

    /**
     * Traces extension-based Dijkstra(weightedGraph, source):
     *   - Vertices are either unseen (green) or finalized (yellow).
     *   - pq stores extensions (from, to, totalCost) ordered by smallest totalCost.
     *   - dict maps each finalized vertex to (optimalCost, parent).
     *   - Init: pq.enqueue((null, source, 0)).
     *   - Loop while (!pq.isEmpty()):
     *       (from, to, cost) = pq.first()
     *       if (to ∉ finalized) {
     *         finalized.add(to);
     *         dict[to] = (cost, from);
     *         for each successor (v, w) of to where v ∉ finalized:
     *           pq.enqueue((to, v, cost + w));
     *       }
     */
    runDijkstra(sourceOverride, pathsOverride) {
      const graph = cloneGraph(getActiveGraph(this.state));
      const directed = this.state.directed;
      const paths = pathsOverride !== undefined ? Boolean(pathsOverride) : Boolean(this.state.paths);
      const verts = getVertexIds(graph);
      const source = sourceOverride && verts.includes(sourceOverride) ? sourceOverride : this.state.source;

      this.state = createEmptyState(
        this.state.presetId,
        source,
        this.state.dest,
        directed,
        this.state.customGraph,
        paths
      );
      this.scenes = [];

      const distances = {};
      const predecessors = {};
      const dictKeysOrder = [];
      const finalized = [];
      const finalizedSet = new Set();
      const pq = [];
      let nextSeq = 1;

      const getSuccessors = nodeId => {
        if (directed) {
          return graph.edges.filter(e => e.u === nodeId).map(e => ({ vertex: e.v, weight: e.w }));
        }
        return graph.edges
          .filter(e => e.u === nodeId || e.v === nodeId)
          .map(e => ({ vertex: e.u === nodeId ? e.v : e.u, weight: e.w }));
      };

      const fmtExt = (from, to, cost) => `(${from === null ? 'null' : from} → ${to}, ${cost})`;

      const snap = extra => {
        this.scenes.push({
          presetId: this.state.presetId,
          graph,
          directed,
          paths,
          source,
          dest: this.state.dest,
          hasRun: false,
          pq: pq.map(item => ({ id: item.id, from: item.from, to: item.to, cost: item.cost })),
          pqAction: null,
          newItemId: null,
          sortingItemId: null,
          currentExt: null,
          currentVertex: null,
          flashVertex: null,
          alreadyVisited: false,
          finalized: finalized.slice(),
          newFinalized: null,
          distances: { ...distances },
          predecessors: { ...predecessors },
          dictOrder: this._buildDictOrder(dictKeysOrder, distances, predecessors),
          updatedDictKey: null,
          treeEdges: buildTreeEdgesFromPredecessors(dictKeysOrder, predecessors),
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

      const enqueueWithSort = (from, to, cost, lineInfo, extraBase) => {
        const entry = { id: `ext-${nextSeq++}`, from, to, cost };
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
        while (k > 0 && pq[k].cost < pq[k - 1].cost) {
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
            text: `Reorder PQ: bubble ${fmtExt(from, to, cost)} up to rank ${k + 1}.`
          });
        }
      };

      // Step 0: Initialize empty structures
      snap({
        activeLine: 1,
        activeLines: [1],
        text: `Dijkstra(${source}): initialize empty dict, finalized set, and priority queue of extensions.`
      });

      // Step 1: pq.enqueue((null, source, 0))
      enqueueWithSort(
        null,
        source,
        0,
        {
          activeLine: 2,
          activeLines: [2],
          addText: `Enqueue initial extension (null → ${source}, 0) into priority queue.`
        },
        {}
      );

      // Main loop: while (!pq.isEmpty())
      while (pq.length > 0) {
        const ext = pq.shift();
        const { from, to, cost } = ext;
        const curExt = { from, to, cost };

        snap({
          pqAction: 'pop',
          currentExt: curExt,
          currentVertex: to,
          activeEdge: from !== null ? [from, to] : null,
          activeLine: 4,
          activeLines: [4],
          text: `Dequeue min extension ${fmtExt(from, to, cost)} from priority queue.`
        });

        // Evaluate if to ∉ finalized
        if (!finalizedSet.has(to)) {
          // Move destination vertex to finalized (yellow)
          finalizedSet.add(to);
          finalized.push(to);
          snap({
            currentExt: curExt,
            currentVertex: to,
            flashVertex: to,
            newFinalized: to,
            activeEdge: from !== null ? [from, to] : null,
            activeLine: 6,
            activeLines: [5, 6],
            text: `${to} ∉ finalized (true) → finalize ${to}: optimal shortest-path cost from ${source} is ${cost}.`
          });

          // Record entry dict[to] = (cost, from) [or dict[to] = cost when !paths] and keep edge in treeEdges
          distances[to] = cost;
          predecessors[to] = from;
          dictKeysOrder.push(to);
          snap({
            currentExt: curExt,
            currentVertex: to,
            flashVertex: to,
            updatedDictKey: to,
            activeLine: 7,
            activeLines: [7],
            text: paths
              ? from === null
                ? `Record dict[${to}] ← (0, null).`
                : `Record dict[${to}] ← (${cost}, ${from}) and add (${from} → ${to}) to spanning tree.`
              : `Record dict[${to}] ← ${cost}.`
          });

          // Enqueue extensions to unfinalized adjacent vertices one by one (cumulative highlight)
          const unfinalizedSuccs = getSuccessors(to).filter(s => !finalizedSet.has(s.vertex));
          if (unfinalizedSuccs.length === 0) {
            snap({
              currentExt: curExt,
              currentVertex: to,
              flashVertex: to,
              activeLine: 8,
              activeLines: [8],
              text: `Vertex ${to} has no unfinalized adjacent vertices.`
            });
          } else {
            const checkedEdges = [];
            for (const succ of unfinalizedSuccs) {
              const v = succ.vertex;
              const w = succ.weight;
              const totalCost = cost + w;
              checkedEdges.push([to, v]);

              enqueueWithSort(
                to,
                v,
                totalCost,
                {
                  activeLine: 9,
                  activeLines: [8, 9],
                  addText: `Enqueue extension (${to} → ${v}, ${cost} + ${w} = ${totalCost}) into priority queue.`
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
            activeLine: 5,
            activeLines: [5],
            text: `Check ${to} ∉ finalized: false — ${to} is already finalized (optimal cost ${distances[to]}), discard obsolete ${fmtExt(from, to, cost)}.`
          });
        }
      }

      // Commit final state
      const finalTreeEdges = buildTreeEdgesFromPredecessors(dictKeysOrder, predecessors);
      this.state.hasRun = true;
      this.state.finalized = finalized.slice();
      this.state.distances = { ...distances };
      this.state.predecessors = { ...predecessors };
      this.state.dictKeysOrder = dictKeysOrder.slice();
      this.state.treeEdges = finalTreeEdges.map(e => [e[0], e[1]]);
      this.state.lastPath = null;
      this.state.lastPathCost = null;

      const totalNodes = graph.nodes.length;
      const unreachable = totalNodes - finalizedSet.size;
      const doneText = paths
        ? unreachable === 0
          ? `Dijkstra(${source}) complete! Priority queue is empty; all ${totalNodes} vertices finalized. Click any vertex for pathTo.`
          : `Dijkstra(${source}) complete! ${unreachable} ${unreachable === 1 ? 'vertex' : 'vertices'} unreachable from ${source}. Click any finalized vertex for pathTo.`
        : unreachable === 0
          ? `Dijkstra(${source}) complete! Priority queue is empty; optimal costs computed for all ${totalNodes} vertices.`
          : `Dijkstra(${source}) complete! ${unreachable} ${unreachable === 1 ? 'vertex' : 'vertices'} unreachable from ${source}.`;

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

      if (!this.state.paths) {
        return this.showCurrent('Enable Paths to compute and visualize shortest paths.');
      }

      if (!this.state.hasRun) {
        return this.showCurrent('Run Dijkstra first before querying pathTo(dest).');
      }

      const info = reconstructPath(dest, this.state.distances, this.state.predecessors);
      if (!info) {
        this.state.lastPath = null;
        this.state.lastPathCost = null;
        this.scenes.push(
          this._makeScene({
            completed: true,
            text: `pathTo(${dest}): unreachable from ${this.state.source} (not in distances).`,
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
          text: `pathTo(${dest}): start at ${dest} (distance ${cost}) and follow predecessors back to ${this.state.source}.`,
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
            text: `pathTo(${dest}): predecessors[${child}] = ${parent}. Reverse path: ${nodesSoFar.join(' → ')}.`,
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
          text: `pathTo(${dest}): shortest path ${forward.join(' → ')} with total cost ${cost} (tap empty canvas to clear).`,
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

  domain.DIJKSTRA_PRESETS = DIJKSTRA_PRESETS;
  domain.DIJKSTRA_PSEUDOCODE = DIJKSTRA_PSEUDOCODE;
  domain.DIJKSTRA_COST_PSEUDOCODE = DIJKSTRA_COST_PSEUDOCODE;
  domain.getPseudocode = getPseudocode;
  domain.getPreset = getPreset;
  domain.getActiveGraph = getActiveGraph;
  domain.getVertexIds = getVertexIds;
  domain.buildRandomGraph = buildRandomGraph;
  domain.buildAdjacencySummary = buildAdjacencySummary;
  domain.reconstructPath = reconstructPath;
  domain.createEmptyState = createEmptyState;
  domain.cloneState = cloneState;
  domain.DijkstraModel = DijkstraModel;
  domain.createModel = state => new DijkstraModel(state);
})(window);
