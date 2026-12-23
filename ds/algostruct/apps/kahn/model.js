(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.kahn = domains.kahn || {});
  const gt = AlgoStruct.families.graphTraversal;

  const KAHN_PRESETS = [
    {
      id: 'diamondDag',
      name: 'Diamond DAG (A–G)',
      description: 'Layered directed acyclic graph with diamond merges and sink G.',
      nodes: [
        { id: 'A', x: 0.12, y: 0.44 },
        { id: 'B', x: 0.36, y: 0.18 },
        { id: 'C', x: 0.36, y: 0.72 },
        { id: 'D', x: 0.60, y: 0.24 },
        { id: 'E', x: 0.60, y: 0.76 },
        { id: 'F', x: 0.78, y: 0.48 },
        { id: 'G', x: 0.90, y: 0.48 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'],
        ['B', 'D'],
        ['C', 'D'], ['C', 'E'],
        ['D', 'F'], ['E', 'F'],
        ['F', 'G']
      ]
    },
    {
      id: 'multiSource',
      name: 'Multi-Source DAG (A–H)',
      description: 'Two initial sources B and C; FIFO Queue and Min-PQ (Lex) yield distinct valid topological orders.',
      nodes: [
        { id: 'B', x: 0.12, y: 0.24 },
        { id: 'C', x: 0.12, y: 0.74 },
        { id: 'A', x: 0.34, y: 0.20 },
        { id: 'F', x: 0.34, y: 0.78 },
        { id: 'D', x: 0.56, y: 0.22 },
        { id: 'E', x: 0.56, y: 0.74 },
        { id: 'G', x: 0.74, y: 0.46 },
        { id: 'H', x: 0.90, y: 0.46 }
      ],
      edges: [
        ['B', 'A'], ['B', 'F'],
        ['C', 'F'], ['C', 'E'],
        ['A', 'D'],
        ['F', 'E'],
        ['D', 'G'], ['E', 'G'],
        ['G', 'H']
      ]
    },
    {
      id: 'partialCycle',
      name: 'DAG + Cycle (A–H)',
      description: 'Emits prefix A, B, C before halting on the remaining directed cycle D → E → F → D.',
      nodes: [
        { id: 'A', x: 0.11, y: 0.26 },
        { id: 'B', x: 0.11, y: 0.74 },
        { id: 'C', x: 0.32, y: 0.50 },
        { id: 'D', x: 0.56, y: 0.24 },
        { id: 'E', x: 0.80, y: 0.48 },
        { id: 'F', x: 0.54, y: 0.76 },
        { id: 'G', x: 0.89, y: 0.18 },
        { id: 'H', x: 0.89, y: 0.80 }
      ],
      edges: [
        ['A', 'C'], ['B', 'C'],
        ['C', 'D'],
        ['D', 'E'], ['E', 'F'], ['F', 'D'],
        ['D', 'G'], ['E', 'H']
      ]
    },
    {
      id: 'twoComponents',
      name: 'Two Components (A–H)',
      description: 'Two disjoint DAGs {A,B,C,D} and {E,F,G,H} merged smoothly into one topological order.',
      nodes: [
        { id: 'A', x: 0.14, y: 0.22 },
        { id: 'B', x: 0.36, y: 0.16 },
        { id: 'C', x: 0.22, y: 0.50 },
        { id: 'D', x: 0.44, y: 0.44 },
        { id: 'E', x: 0.58, y: 0.62 },
        { id: 'F', x: 0.84, y: 0.56 },
        { id: 'G', x: 0.64, y: 0.88 },
        { id: 'H', x: 0.88, y: 0.86 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['B', 'D'], ['C', 'D'],
        ['E', 'F'], ['E', 'G'], ['F', 'H'], ['G', 'H']
      ]
    },
    {
      id: 'pureCycle',
      name: 'Pure Cycle (A–E)',
      description: 'Directed 5-cycle where every vertex starts with in-degree ≥ 1; halts immediately with cycle verdict.',
      nodes: [
        { id: 'A', x: 0.50, y: 0.14 },
        { id: 'B', x: 0.84, y: 0.38 },
        { id: 'C', x: 0.72, y: 0.82 },
        { id: 'D', x: 0.28, y: 0.82 },
        { id: 'E', x: 0.16, y: 0.38 }
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'A'], ['A', 'C']
      ]
    },
    {
      id: 'empty',
      name: 'Empty Graph (∅)',
      description: 'Empty directed graph with 0 vertices and 0 edges (empty topological order []).',
      nodes: [],
      edges: []
    }
  ];

  const graphLayout = AlgoStruct.families?.graphLayout;
  if (graphLayout) {
    for (const p of KAHN_PRESETS) {
      if (!p.nodes?.length || p.id === 'pureCycle') continue;
      p.nodes = graphLayout.applyLayoutToNodes(p.nodes, p.edges, { aspect: 1.28 });
    }
  }

  const PRESET_MAP = Object.create(null);
  for (const p of KAHN_PRESETS) PRESET_MAP[p.id] = p;

  function getKahnPseudocode(mode) {
    const isPq = mode === 'pq';
    const qName = isPq ? 'PQ' : 'Q';
    const initFn = isPq ? 'emptyPriorityQueue' : 'emptyQueue';
    const popFn = isPq ? 'dequeueMin' : 'dequeue';

    return [
      {
        indent: 0,
        tokens: [
          { t: 'kw', v: 'for each ' },
          { t: 'id', v: 'v' },
          { t: 'op', v: ' ∈ ' },
          { t: 'id', v: 'V' },
          { t: 'op', v: ': ' },
          { t: 'id', v: 'inDeg' },
          { t: 'op', v: '[' },
          { t: 'id', v: 'v' },
          { t: 'op', v: '] = ' },
          { t: 'fn', v: 'inDegree' },
          { t: 'op', v: '(' },
          { t: 'id', v: 'v' },
          { t: 'op', v: ')' }
        ]
      },
      {
        indent: 0,
        tokens: [
          { t: 'id', v: qName },
          { t: 'op', v: ' = ' },
          { t: 'fn', v: initFn },
          { t: 'op', v: '()' }
        ]
      },
      {
        indent: 0,
        tokens: [
          { t: 'kw', v: 'for each ' },
          { t: 'id', v: 'v' },
          { t: 'op', v: ' ∈ ' },
          { t: 'id', v: 'V' },
          { t: 'op', v: ':' }
        ]
      },
      {
        indent: 1,
        tokens: [
          { t: 'kw', v: 'if ' },
          { t: 'id', v: 'inDeg' },
          { t: 'op', v: '[' },
          { t: 'id', v: 'v' },
          { t: 'op', v: '] == ' },
          { t: 'lit', v: '0' },
          { t: 'op', v: ': ' },
          { t: 'id', v: qName },
          { t: 'op', v: '.' },
          { t: 'fn', v: 'enqueue' },
          { t: 'op', v: '(' },
          { t: 'id', v: 'v' },
          { t: 'op', v: ')' }
        ]
      },
      {
        indent: 0,
        tokens: [
          { t: 'id', v: 'order' },
          { t: 'op', v: ' = []' }
        ]
      },
      {
        indent: 0,
        tokens: [
          { t: 'kw', v: 'while ' },
          { t: 'id', v: qName },
          { t: 'op', v: ' is not empty:' }
        ]
      },
      {
        indent: 1,
        tokens: [
          { t: 'id', v: 'u' },
          { t: 'op', v: ' = ' },
          { t: 'id', v: qName },
          { t: 'op', v: '.' },
          { t: 'fn', v: popFn },
          { t: 'op', v: '()' }
        ]
      },
      {
        indent: 1,
        tokens: [
          { t: 'id', v: 'order' },
          { t: 'op', v: '.' },
          { t: 'fn', v: 'append' },
          { t: 'op', v: '(' },
          { t: 'id', v: 'u' },
          { t: 'op', v: ')' }
        ]
      },
      {
        indent: 1,
        tokens: [
          { t: 'kw', v: 'for each ' },
          { t: 'id', v: 'w' },
          { t: 'op', v: ' ∈ ' },
          { t: 'fn', v: 'succ' },
          { t: 'op', v: '(' },
          { t: 'id', v: 'u' },
          { t: 'op', v: '):' }
        ]
      },
      {
        indent: 2,
        tokens: [
          { t: 'id', v: 'inDeg' },
          { t: 'op', v: '[' },
          { t: 'id', v: 'w' },
          { t: 'op', v: '] = ' },
          { t: 'id', v: 'inDeg' },
          { t: 'op', v: '[' },
          { t: 'id', v: 'w' },
          { t: 'op', v: '] - ' },
          { t: 'lit', v: '1' }
        ]
      },
      {
        indent: 2,
        isIfCheck: true,
        tokens: [
          { t: 'kw', v: 'if ' },
          { t: 'id', v: 'inDeg' },
          { t: 'op', v: '[' },
          { t: 'id', v: 'w' },
          { t: 'op', v: '] == ' },
          { t: 'lit', v: '0' },
          { t: 'op', v: ':' }
        ]
      },
      {
        indent: 3,
        inIfBody: true,
        tokens: [
          { t: 'id', v: qName },
          { t: 'op', v: '.' },
          { t: 'fn', v: 'enqueue' },
          { t: 'op', v: '(' },
          { t: 'id', v: 'w' },
          { t: 'op', v: ')' }
        ]
      },
      {
        indent: 0,
        tokens: [
          { t: 'kw', v: 'if ' },
          { t: 'op', v: '|' },
          { t: 'id', v: 'order' },
          { t: 'op', v: '| < |' },
          { t: 'id', v: 'V' },
          { t: 'op', v: '|: ' },
          { t: 'kw', v: 'return ' },
          { t: 'lit', v: 'cycle!' }
        ]
      }
    ];
  }

  function getPreset(id) {
    return PRESET_MAP[id] || KAHN_PRESETS[0];
  }

  function cloneGraph(graph) {
    if (!graph) return null;
    return {
      id: graph.id || 'custom',
      name: graph.name || 'Directed Graph',
      description: graph.description || '',
      nodes: (graph.nodes || []).map(n => ({ id: n.id, x: n.x, y: n.y })),
      edges: (graph.edges || []).map(e => [e[0], e[1]])
    };
  }

  function buildDirectedAdjacency(graph) {
    const adj = Object.create(null);
    const verts = gt.getVertexIds(graph);
    for (const v of verts) adj[v] = [];
    for (const [u, v] of graph.edges || []) {
      if (adj[u] && adj[v] && !adj[u].includes(v)) {
        adj[u].push(v);
      }
    }
    for (const v of verts) {
      adj[v].sort((a, b) => a.localeCompare(b));
    }
    return adj;
  }

  function computeInDegrees(graph) {
    const inDeg = Object.create(null);
    const verts = gt.getVertexIds(graph);
    for (const v of verts) inDeg[v] = 0;
    for (const [u, v] of graph.edges || []) {
      if (Object.prototype.hasOwnProperty.call(inDeg, u) && Object.prototype.hasOwnProperty.call(inDeg, v)) {
        inDeg[v] += 1;
      }
    }
    return inDeg;
  }

  function directedEdgeKey(u, v) {
    return `${u}->${v}`;
  }

  function buildRandomDirectedGraph(rng = Math.random) {
    const pickInt = (min, max) => min + Math.floor(rng() * (max - min + 1));
    const n = pickInt(6, 8);
    const ids = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
    const order = ids.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = pickInt(0, i);
      [order[i], order[j]] = [order[j], order[i]];
    }

    const withCycle = rng() < 0.34;
    const edges = [];
    const edgeSet = new Set();
    const addDirEdge = (u, v) => {
      if (u === v) return false;
      const k = directedEdgeKey(u, v);
      if (edgeSet.has(k)) return false;
      edgeSet.add(k);
      edges.push([u, v]);
      return true;
    };

    // Place layers left-to-right initially so DAGs read naturally before layout refinement
    const layerCount = Math.min(4, Math.max(3, Math.ceil(n / 2)));
    const layerOf = Object.create(null);
    order.forEach((id, idx) => {
      layerOf[id] = Math.min(layerCount - 1, Math.floor((idx * layerCount) / n));
    });

    const buckets = Array.from({ length: layerCount }, () => []);
    for (const id of order) buckets[layerOf[id]].push(id);

    const rawNodes = [];
    for (let l = 0; l < layerCount; l++) {
      const grp = buckets[l];
      const x = layerCount > 1 ? 0.14 + (l * 0.72) / (layerCount - 1) : 0.5;
      grp.forEach((id, idx) => {
        const y = grp.length > 1 ? 0.18 + (idx * 0.64) / (grp.length - 1) : 0.5;
        rawNodes.push({ id, x, y });
      });
    }

    // Add forward edges along `order`
    for (let i = 0; i < n; i++) {
      const u = order[i];
      let outCount = 0;
      for (let j = i + 1; j < n; j++) {
        const v = order[j];
        if (outCount >= 2) break;
        const jump = j - i;
        if (jump <= 2 || rng() < 0.35) {
          if (rng() < 0.72 || outCount === 0) {
            addDirEdge(u, v);
            outCount += 1;
          }
        }
      }
    }

    // Guarantee at least one non-trivial cycle among later vertices when requested
    if (withCycle && n >= 5) {
      const tail = order.slice(Math.max(1, n - 4));
      if (tail.length >= 3) {
        addDirEdge(tail[tail.length - 1], tail[0]);
      }
    }

    const layoutEngine = AlgoStruct.families?.graphLayout;
    const nodes = layoutEngine
      ? layoutEngine.applyLayoutToNodes(rawNodes, edges, { aspect: 1.28 })
      : rawNodes;

    return {
      id: 'random',
      name: withCycle ? `Random Digraph (A–${ids[n - 1]})` : `Random DAG (A–${ids[n - 1]})`,
      description: withCycle
        ? `Random directed graph with cycle on ${n} vertices.`
        : `Random directed acyclic graph on ${n} vertices.`,
      nodes,
      edges
    };
  }

  function createEmptyState(presetId = 'diamondDag', containerMode = 'queue', customGraph = null) {
    const graph = customGraph ? cloneGraph(customGraph) : cloneGraph(getPreset(presetId));
    const verts = gt.getVertexIds(graph);
    const inDeg = computeInDegrees(graph);
    return {
      presetId: customGraph ? (customGraph.id || 'random') : graph.id,
      customGraph: customGraph ? cloneGraph(customGraph) : null,
      containerMode: containerMode === 'pq' ? 'pq' : 'queue',
      inDegree: { ...inDeg },
      initialInDegree: { ...inDeg },
      dictOrder: verts.slice(),
      container: [],
      consumedEdges: [],
      emittedSet: [],
      order: [],
      blockedVertices: [],
      blockedEdges: [],
      verdict: null,
      hasRun: false
    };
  }

  function pushContainer(container, v, mode) {
    const next = container.slice();
    next.push(v);
    if (mode === 'pq') {
      next.sort((a, b) => a.localeCompare(b));
    }
    return next;
  }

  class KahnModel {
    constructor(initialState) {
      this.state = initialState ? this._cloneState(initialState) : createEmptyState('diamondDag', 'queue');
      this.scenes = [];
    }

    _cloneState(st) {
      const graph = st.customGraph ? cloneGraph(st.customGraph) : cloneGraph(getPreset(st.presetId));
      return {
        presetId: st.presetId || 'diamondDag',
        customGraph: st.customGraph ? cloneGraph(st.customGraph) : null,
        containerMode: st.containerMode === 'pq' ? 'pq' : 'queue',
        inDegree: { ...(st.inDegree || {}) },
        initialInDegree: { ...(st.initialInDegree || computeInDegrees(graph)) },
        dictOrder: (st.dictOrder || gt.getVertexIds(graph)).slice(),
        container: (st.container || []).slice(),
        consumedEdges: (st.consumedEdges || []).map(e => [e[0], e[1]]),
        emittedSet: (st.emittedSet || []).slice(),
        order: (st.order || []).slice(),
        blockedVertices: (st.blockedVertices || []).slice(),
        blockedEdges: (st.blockedEdges || []).map(e => [e[0], e[1]]),
        verdict: st.verdict ?? null,
        hasRun: Boolean(st.hasRun)
      };
    }

    getGraph() {
      return this.state.customGraph || getPreset(this.state.presetId);
    }

    getState() {
      return this._cloneState(this.state);
    }

    _makeScene(extra = {}) {
      const graph = this.getGraph();
      return {
        presetId: this.state.presetId,
        customGraph: this.state.customGraph ? cloneGraph(this.state.customGraph) : null,
        graph: cloneGraph(graph),
        containerMode: this.state.containerMode,
        inDegree: { ...this.state.inDegree },
        initialInDegree: { ...this.state.initialInDegree },
        dictOrder: this.state.dictOrder.slice(),
        container: this.state.container.slice(),
        consumedEdges: this.state.consumedEdges.map(e => [e[0], e[1]]),
        emittedSet: this.state.emittedSet.slice(),
        order: this.state.order.slice(),
        blockedVertices: this.state.blockedVertices.slice(),
        blockedEdges: this.state.blockedEdges.map(e => [e[0], e[1]]),
        verdict: this.state.verdict,
        hasRun: this.state.hasRun,
        containerAction: null,
        enqueuedVertex: null,
        enqueuedSet: [],
        currentVertex: null,
        activeEdge: null,
        justEmitted: null,
        decrementFlash: null,
        alreadyVisited: false,
        activeLine: -1,
        activeLines: [],
        text: '',
        pause: false,
        ...extra
      };
    }

    showCurrent(text) {
      this.scenes = [this._makeScene({ text: text || domain.descriptor.defaultStatus, pause: false })];
      return this.scenes;
    }

    selectPreset(presetId) {
      const preset = getPreset(presetId);
      const next = createEmptyState(preset.id, this.state.containerMode, null);
      this.state = next;
      const modeName = next.containerMode === 'pq' ? 'Min-PQ (Lex)' : 'Queue (FIFO)';
      this.scenes = [
        this._makeScene({
          text: `${preset.name} loaded (${modeName}). Click Run Kahn to compute a topological order.`,
          pause: false
        })
      ];
      return this.scenes;
    }

    generateRandom() {
      const randomGraph = buildRandomDirectedGraph();
      const next = createEmptyState('random', this.state.containerMode, randomGraph);
      this.state = next;
      this.scenes = [
        this._makeScene({
          text: `Generated ${randomGraph.name} (|V|=${randomGraph.nodes.length}, |E|=${randomGraph.edges.length}). Click Run Kahn.`,
          pause: false
        })
      ];
      return this.scenes;
    }

    setContainerMode(mode) {
      const nextMode = mode === 'pq' ? 'pq' : 'queue';
      const base = createEmptyState(this.state.presetId, nextMode, this.state.customGraph);
      this.state = base;
      const modeLabel = nextMode === 'pq' ? 'Min-PQ (Lex)' : 'Queue (FIFO)';
      this.scenes = [
        this._makeScene({
          text: `Container set to ${modeLabel}. Click Run Kahn to execute.`,
          pause: false
        })
      ];
      return this.scenes;
    }

    reset() {
      const base = createEmptyState(this.state.presetId, this.state.containerMode, this.state.customGraph);
      this.state = base;
      this.scenes = [
        this._makeScene({
          text: `Reset complete for ${this.getGraph().name}. Click Run Kahn to restart.`,
          pause: false
        })
      ];
      return this.scenes;
    }

    runKahn(overrideMode) {
      const mode = overrideMode === 'pq' ? 'pq' : (overrideMode === 'queue' ? 'queue' : this.state.containerMode);
      const graph = this.getGraph();
      const verts = gt.getVertexIds(graph);
      const adj = buildDirectedAdjacency(graph);
      const initialInDeg = computeInDegrees(graph);

      this.state = {
        presetId: this.state.presetId,
        customGraph: this.state.customGraph ? cloneGraph(this.state.customGraph) : null,
        containerMode: mode,
        inDegree: { ...initialInDeg },
        initialInDegree: { ...initialInDeg },
        dictOrder: verts.slice(),
        container: [],
        consumedEdges: [],
        emittedSet: [],
        order: [],
        blockedVertices: [],
        blockedEdges: [],
        verdict: null,
        hasRun: true
      };

      const scenes = [];
      const containerLabel = mode === 'pq' ? 'Min-PQ' : 'Queue';

      // Empty graph special case
      if (verts.length === 0) {
        this.state.verdict = true;
        scenes.push(
          this._makeScene({
            activeLine: 12,
            text: 'Empty directed graph (|V| = 0): topological order is trivially [] (DAG).',
            pause: true
          })
        );
        scenes.push(
          this._makeScene({
            activeLine: -1,
            text: 'Done: topological order is [] (empty DAG).',
            pause: false
          })
        );
        this.scenes = scenes;
        return scenes;
      }

      // Step 1: Initialize in-degrees
      scenes.push(
        this._makeScene({
          activeLine: 0,
          activeLines: [1],
          text: `Compute initial in-degrees for ${verts.length} vertices and initialize empty ${containerLabel}.`,
          pause: true
        })
      );

      // Step 2: Seed initial zero-in-degree sources
      const initialSources = verts.filter(v => this.state.inDegree[v] === 0);
      if (initialSources.length > 0) {
        for (const v of initialSources) {
          this.state.container = pushContainer(this.state.container, v, mode);
        }
        scenes.push(
          this._makeScene({
            activeLine: 3,
            activeLines: [2],
            containerAction: 'enqueue',
            enqueuedVertex: initialSources[initialSources.length - 1],
            enqueuedSet: initialSources.slice(),
            text: `Seed ${containerLabel} with zero-in-degree sources: [${initialSources.join(', ')}].`,
            pause: true
          })
        );
      } else {
        scenes.push(
          this._makeScene({
            activeLine: 2,
            activeLines: [3],
            text: `No vertex has in-degree 0; ${containerLabel} stays empty.`,
            pause: true
          })
        );
      }

      const emittedSet = new Set();
      const consumedSet = new Set();

      // Main Kahn loop
      while (this.state.container.length > 0) {
        const u = this.state.container.shift();
        this.state.order.push(u);
        emittedSet.add(u);
        this.state.emittedSet = Array.from(emittedSet);

        scenes.push(
          this._makeScene({
            activeLine: 6,
            activeLines: [5, 7],
            containerAction: 'dequeue',
            currentVertex: u,
            justEmitted: u,
            text: `Remove ${u} from ${containerLabel} and append to topological order: [${this.state.order.join(', ')}].`,
            pause: true
          })
        );

        const neighbors = adj[u] || [];
        for (const w of neighbors) {
          const prevDeg = this.state.inDegree[w];
          const nextDeg = Math.max(0, prevDeg - 1);
          this.state.inDegree[w] = nextDeg;
          const ek = directedEdgeKey(u, w);
          if (!consumedSet.has(ek)) {
            consumedSet.add(ek);
            this.state.consumedEdges.push([u, w]);
          }

          const zeroHit = nextDeg === 0;
          if (zeroHit) {
            this.state.container = pushContainer(this.state.container, w, mode);
          }

          scenes.push(
            this._makeScene({
              activeLine: zeroHit ? 11 : 10,
              activeLines: zeroHit ? [8, 9, 10] : [8, 9],
              alreadyVisited: !zeroHit,
              currentVertex: u,
              activeEdge: [u, w],
              containerAction: zeroHit ? 'enqueue' : null,
              enqueuedVertex: zeroHit ? w : null,
              enqueuedSet: zeroHit ? [w] : [],
              decrementFlash: { vertex: w, from: prevDeg, to: nextDeg, zeroHit },
              text: zeroHit
                ? `Edge ${u} → ${w}: inDeg[${w}] decrements ${prevDeg} → 0; enqueue ${w} into ${containerLabel}.`
                : `Edge ${u} → ${w}: inDeg[${w}] decrements ${prevDeg} → ${nextDeg} (> 0, waits).`,
              pause: true
            })
          );
        }
      }

      // Final verdict
      const isDag = this.state.order.length === verts.length;
      this.state.verdict = isDag;

      if (!isDag) {
        const remaining = verts.filter(v => !emittedSet.has(v));
        const remainingSet = new Set(remaining);
        this.state.blockedVertices = remaining;
        this.state.blockedEdges = (graph.edges || [])
          .filter(([u, v]) => remainingSet.has(u) && remainingSet.has(v))
          .map(([u, v]) => [u, v]);

        const partialSummary = this.state.order.length
          ? `partial order [${this.state.order.join(', ')}]`
          : 'empty prefix []';

        scenes.push(
          this._makeScene({
            activeLine: 12,
            text: `Cycle detected! ${containerLabel} exhausted with ${this.state.order.length}/${verts.length} placed (${partialSummary}); blocked vertices: {${remaining.join(', ')}}.`,
            pause: true
          })
        );
        scenes.push(
          this._makeScene({
            activeLine: -1,
            text: `Cycle detected (${this.state.order.length}/${verts.length} vertices sorted). Remaining {${remaining.join(', ')}} form or depend on a directed cycle.`,
            pause: false
          })
        );
      } else {
        scenes.push(
          this._makeScene({
            activeLine: 12,
            text: `All ${verts.length} vertices placed! Valid topological order: [${this.state.order.join(', ')}].`,
            pause: true
          })
        );
        scenes.push(
          this._makeScene({
            activeLine: -1,
            text: `Topological Sort complete: [${this.state.order.join(', ')}] (valid DAG).`,
            pause: false
          })
        );
      }

      this.scenes = scenes;
      return scenes;
    }
  }

  domain.KAHN_PRESETS = KAHN_PRESETS;
  domain.getKahnPseudocode = getKahnPseudocode;
  domain.getPreset = getPreset;
  domain.cloneGraph = cloneGraph;
  domain.buildDirectedAdjacency = buildDirectedAdjacency;
  domain.computeInDegrees = computeInDegrees;
  domain.buildRandomDirectedGraph = buildRandomDirectedGraph;
  domain.createEmptyState = createEmptyState;
  domain.KahnModel = KahnModel;
  domain.createModel = state => new KahnModel(state);
})(globalThis);
