(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bicolor = domains.bicolor || {});
  const gt = AlgoStruct.families.graphTraversal;

  const RED_COLOR = 'Red';
  const BLUE_COLOR = 'Blue';
  const oppositeColor = c => (c === RED_COLOR ? BLUE_COLOR : RED_COLOR);

  const BICOLOR_PRESETS = [
    {
      id: 'bipartiteSample1',
      name: 'Bipartite Graph (A–H)',
      description: 'Connected 8-vertex bipartite graph with even cycles (2-colorable).',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.14, y: 0.22 },
        { id: 'B', x: 0.38, y: 0.12 },
        { id: 'C', x: 0.14, y: 0.66 },
        { id: 'D', x: 0.38, y: 0.52 },
        { id: 'E', x: 0.64, y: 0.22 },
        { id: 'F', x: 0.88, y: 0.14 },
        { id: 'G', x: 0.64, y: 0.78 },
        { id: 'H', x: 0.88, y: 0.66 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'],
        ['B', 'D'], ['B', 'E'],
        ['C', 'D'], ['C', 'G'],
        ['D', 'H'],
        ['E', 'F'], ['E', 'H'],
        ['G', 'H']
      ]
    },
  {
      id: 'bipartitek34',
      name: 'Complete Bipartite K3,4 (A–G)',
      description: 'Two independent 3 and 4 vertex layers {A,B,C} and {D,E,F,G} with all cross edges.',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.30, y: 0.4 },
        { id: 'B', x: 0.50, y: 0.4 },
        { id: 'C', x: 0.70, y: 0.4 },
        { id: 'D', x: 0.20, y: 0.78 },
        { id: 'E', x: 0.40, y: 0.78 },
        { id: 'F', x: 0.60, y: 0.78 },
        { id: 'G', x: 0.80, y: 0.78 }
      ],
      edges: [
        ['A', 'D'], ['A', 'E'],['A', 'F'], ['A', 'G'],
        ['B', 'D'], ['B', 'E'],['B', 'F'], ['B', 'G'],
        ['C', 'D'], ['C', 'E'],['C', 'F'], ['C', 'G']
      ]
    },
    {
      id: 'oddCycleC5',
      name: 'Odd Cycle C5 (A–E)',
      description: '5-vertex odd cycle where any 2-coloring produces a contradiction.',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.50, y: 0.12 },
        { id: 'B', x: 0.86, y: 0.39 },
        { id: 'C', x: 0.72, y: 0.84 },
        { id: 'D', x: 0.28, y: 0.84 },
        { id: 'E', x: 0.14, y: 0.39 }
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'A']
      ]
    },
    {
      id: 'evenCycleC4',
      name: 'Even Cycle C4 (A–D)',
      description: '4-vertex even cycle where any 2-coloring produces a contradiction.',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.50, y: 0.12 },
        { id: 'B', x: 0.86, y: 0.39 },
        { id: 'C', x: 0.72, y: 0.84 },
        { id: 'D', x: 0.28, y: 0.49 },
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']
      ]
    },
    {
      id: 'bipartiteK33',
      name: 'Complete Bipartite K3,3 (A–F)',
      description: 'Two independent 3-vertex layers {A,C,E} and {B,D,F} with all cross edges.',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.22, y: 0.16 },
        { id: 'C', x: 0.22, y: 0.50 },
        { id: 'E', x: 0.22, y: 0.84 },
        { id: 'B', x: 0.78, y: 0.16 },
        { id: 'D', x: 0.78, y: 0.50 },
        { id: 'F', x: 0.78, y: 0.84 }
      ],
      edges: [
        ['A', 'B'], ['A', 'D'], ['A', 'F'],
        ['C', 'B'], ['C', 'D'], ['C', 'F'],
        ['E', 'B'], ['E', 'D'], ['E', 'F']
      ]
    },
    {
      id: 'tree7',
      name: 'Binary Tree (A–G)',
      description: 'Acyclic 7-vertex tree (every tree is 2-colorable by level parity).',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.50, y: 0.14 },
        { id: 'B', x: 0.27, y: 0.44 },
        { id: 'C', x: 0.73, y: 0.44 },
        { id: 'D', x: 0.13, y: 0.80 },
        { id: 'E', x: 0.39, y: 0.80 },
        { id: 'F', x: 0.62, y: 0.80 },
        { id: 'G', x: 0.87, y: 0.80 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'],
        ['B', 'D'], ['B', 'E'],
        ['C', 'F'], ['C', 'G']
      ]
    },
    {
      id: 'slides',
      name: 'Slides (A–H)',
      description: gt.getPreset('slides').description,
      defaultSource: 'A',
      nodes: gt.getPreset('slides').nodes.map(n => ({ ...n })),
      edges: gt.getPreset('slides').edges.map(e => [e[0], e[1]])
    },
    {
      id: 'grid4x4',
      name: 'Grid 4×4 (A–P)',
      description: 'Planar 4×4 grid (16 vertices, checkerboard 2-colorable).',
      defaultSource: 'A',
      nodes: gt.getPreset('grid4x4').nodes.map(n => ({ ...n })),
      edges: gt.getPreset('grid4x4').edges.map(e => [e[0], e[1]])
    },
    {
      id: 'k5',
      name: 'Complete K5 (A–E)',
      description: gt.getPreset('k5').description,
      defaultSource: 'A',
      nodes: gt.getPreset('k5').nodes.map(n => ({ ...n })),
      edges: gt.getPreset('k5').edges.map(e => [e[0], e[1]])
    }
  ];

  const graphLayout = AlgoStruct.families?.graphLayout;
  if (graphLayout) {
    for (const p of BICOLOR_PRESETS) {
      if (p.id === 'slides' || p.id === 'bipartitek33' || p.id === 'bipartitek34' || !p.nodes?.length) continue;
      p.nodes = graphLayout.applyLayoutToNodes(p.nodes, p.edges, { aspect: 1.25 });
    }
  }

  const PRESET_MAP = Object.create(null);
  for (const p of BICOLOR_PRESETS) PRESET_MAP[p.id] = p;

  function getPreset(id) {
    return PRESET_MAP[id] || BICOLOR_PRESETS[0];
  }

  function cloneGraph(graph) {
    if (!graph) return null;
    return {
      id: graph.id || 'custom',
      name: graph.name || 'Custom Graph',
      description: graph.description || '',
      defaultSource: graph.defaultSource || 'A',
      nodes: (graph.nodes || []).map(n => ({ id: n.id, x: n.x, y: n.y })),
      edges: (graph.edges || []).map(e => [e[0], e[1]])
    };
  }

  function getActiveGraph(state) {
    if (state?.presetId === 'random' && state.customGraph) {
      return state.customGraph;
    }
    return getPreset(state?.presetId || 'bipartiteSample');
  }

  function getPseudocode(method = 'DFT') {
    const isBft = method === 'BFT';
    const cont = isBft ? 'queue' : 'stack';
    const pushOp = isBft ? 'enqueue' : 'push';
    const popOp = isBft ? 'dequeue' : 'pop';

    return [
      {
        text: 'biColor(G, source):',
        indent: 0,
        tokens: [
          { t: 'kw', v: 'function ' },
          { t: 'fn', v: 'biColor' },
          { t: 'op', v: '(' },
          { t: 'var', v: 'G' },
          { t: 'op', v: ', ' },
          { t: 'var', v: 'source' },
          { t: 'op', v: '):' }
        ]
      },
      {
        text: 'colorOf ← ∅; biColored ← true',
        indent: 1,
        tokens: [
          { t: 'var', v: 'colorOf' },
          { t: 'op', v: ' ← ' },
          { t: 'lit', v: '∅' },
          { t: 'op', v: '; ' },
          { t: 'var', v: 'biColored' },
          { t: 'op', v: ' ← ' },
          { t: 'lit', v: 'true' }
        ]
      },
      {
        text: `${cont}.${pushOp}((null → source, Red))`,
        indent: 1,
        tokens: [
          { t: 'var', v: cont },
          { t: 'op', v: '.' },
          { t: 'fn', v: pushOp },
          { t: 'op', v: '((' },
          { t: 'lit', v: 'null' },
          { t: 'op', v: ' → ' },
          { t: 'var', v: 'source' },
          { t: 'op', v: ', ' },
          { t: 'lit', v: 'Red' },
          { t: 'op', v: '))' }
        ]
      },
      {
        text: `while biColored and not ${cont}.isEmpty():`,
        indent: 1,
        tokens: [
          { t: 'kw', v: 'while ' },
          { t: 'var', v: 'biColored' },
          { t: 'kw', v: ' and not ' },
          { t: 'var', v: cont },
          { t: 'op', v: '.' },
          { t: 'fn', v: 'isEmpty' },
          { t: 'op', v: '():' }
        ]
      },
      {
        text: `(v → w, c) ← ${cont}.${popOp}()`,
        indent: 2,
        tokens: [
          { t: 'op', v: '(' },
          { t: 'var', v: 'v' },
          { t: 'op', v: ' → ' },
          { t: 'var', v: 'w' },
          { t: 'op', v: ', ' },
          { t: 'var', v: 'c' },
          { t: 'op', v: ') ← ' },
          { t: 'var', v: cont },
          { t: 'op', v: '.' },
          { t: 'fn', v: popOp },
          { t: 'op', v: '()' }
        ]
      },
      {
        text: 'if w ∉ colorOf:',
        indent: 2,
        isIfCheck: true,
        tokens: [
          { t: 'kw', v: 'if ' },
          { t: 'var', v: 'w' },
          { t: 'op', v: ' ∉ ' },
          { t: 'var', v: 'colorOf' },
          { t: 'op', v: ':' }
        ]
      },
      {
        text: 'colorOf[w] ← c',
        indent: 3,
        inIfBody: true,
        tokens: [
          { t: 'var', v: 'colorOf' },
          { t: 'op', v: '[' },
          { t: 'var', v: 'w' },
          { t: 'op', v: '] ← ' },
          { t: 'var', v: 'c' }
        ]
      },
      {
        text: 'for each u ∈ adj(w) \\ {v}:',
        indent: 3,
        inIfBody: true,
        tokens: [
          { t: 'kw', v: 'for ' },
          { t: 'var', v: 'u' },
          { t: 'op', v: ' ∈ ' },
          { t: 'fn', v: 'adj' },
          { t: 'op', v: '(' },
          { t: 'var', v: 'w' },
          { t: 'op', v: ') \\ {' },
          { t: 'var', v: 'v' },
          { t: 'op', v: '}:' }
        ]
      },
      {
        text: `${cont}.${pushOp}((w → u, ¬c))`,
        indent: 4,
        inIfBody: true,
        tokens: [
          { t: 'var', v: cont },
          { t: 'op', v: '.' },
          { t: 'fn', v: pushOp },
          { t: 'op', v: '((' },
          { t: 'var', v: 'w' },
          { t: 'op', v: ' → ' },
          { t: 'var', v: 'u' },
          { t: 'op', v: ', ¬' },
          { t: 'var', v: 'c' },
          { t: 'op', v: '))' }
        ]
      },
      {
        text: 'else if colorOf[w] ≠ c:',
        indent: 2,
        tokens: [
          { t: 'kw', v: 'else if ' },
          { t: 'var', v: 'colorOf' },
          { t: 'op', v: '[' },
          { t: 'var', v: 'w' },
          { t: 'op', v: '] ≠ ' },
          { t: 'var', v: 'c' },
          { t: 'op', v: ':' }
        ]
      },
      {
        text: 'biColored ← false',
        indent: 3,
        inElseIfBody: true,
        tokens: [
          { t: 'var', v: 'biColored' },
          { t: 'op', v: ' ← ' },
          { t: 'lit', v: 'false' }
        ]
      },
      {
        text: 'return biColored',
        indent: 1,
        tokens: [
          { t: 'kw', v: 'return ' },
          { t: 'var', v: 'biColored' }
        ]
      }
    ];
  }

  function segmentsCross(a, b, c, d) {
    const ccw = (p1, p2, p3) => (p3.y - p1.y) * (p2.x - p1.x) - (p2.y - p1.y) * (p3.x - p1.x);
    const d1 = ccw(a, b, c);
    const d2 = ccw(a, b, d);
    const d3 = ccw(c, d, a);
    const d4 = ccw(c, d, b);
    return ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
           ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6));
  }

  /**
   * Generates a clean, well-spaced, planar connected graph on an even number of polygon vertices
   * (6 or 8) with ~50% bipartite (perimeter + opposite-parity non-crossing chords) and ~50%
   * non-bipartite (includes a same-parity chord creating an odd cycle without edge crossings).
   */
  function buildRandomGraph(rng = Math.random) {
    const pickInt = (min, max) => min + Math.floor(rng() * (max - min + 1));
    const n = rng() < 0.5 ? 6 : 8;
    const ids = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
    const startAngle = -Math.PI / 2 + (rng() - 0.5) * 0.45;
    const nodes = [];
    const posById = Object.create(null);

    for (let i = 0; i < n; i++) {
      const ang = startAngle + (i * Math.PI * 2) / n;
      const radJitter = 0.94 + rng() * 0.08;
      const pt = {
        id: ids[i],
        x: Math.max(0.08, Math.min(0.92, 0.5 + Math.cos(ang) * 0.40 * radJitter)),
        y: Math.max(0.08, Math.min(0.92, 0.5 + Math.sin(ang) * 0.40 * radJitter))
      };
      nodes.push(pt);
      posById[pt.id] = pt;
    }

    const edges = [];
    const edgeSet = new Set();
    const canAdd = (u, v) => {
      if (u === v) return false;
      const ek = gt.edgeKey(u, v);
      if (edgeSet.has(ek)) return false;
      const pu = posById[u];
      const pv = posById[v];
      for (const [eu, ev] of edges) {
        if (eu === u || eu === v || ev === u || ev === v) continue;
        if (segmentsCross(pu, pv, posById[eu], posById[ev])) return false;
      }
      return true;
    };
    const addEdge = (u, v) => {
      const ek = gt.edgeKey(u, v);
      if (!edgeSet.has(ek)) {
        edgeSet.add(ek);
        edges.push([u, v]);
        return true;
      }
      return false;
    };

    // Start with a perimeter cycle (always bipartite since n is even: 6 or 8)
    // Optionally remove 1 perimeter edge if we add a cross-chord to keep graph connected
    for (let i = 0; i < n; i++) {
      addEdge(ids[i], ids[(i + 1) % n]);
    }

    const makeBipartite = rng() < 0.52;
    const chords = [];
    for (let i = 0; i < n; i++) {
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue; // perimeter edge already added
        const diffParity = (j - i) % 2 === 1;
        if (makeBipartite ? diffParity : !diffParity) {
          chords.push([ids[i], ids[j]]);
        }
      }
    }
    for (let i = chords.length - 1; i > 0; i--) {
      const j = pickInt(0, i);
      [chords[i], chords[j]] = [chords[j], chords[i]];
    }

    const chordLimit = makeBipartite ? pickInt(1, 2) : pickInt(1, 2);
    let addedChords = 0;
    for (const [u, v] of chords) {
      if (addedChords >= chordLimit) break;
      if (canAdd(u, v)) {
        addEdge(u, v);
        addedChords++;
      }
    }

    // Occasionally drop one perimeter edge in bipartite graphs if we added a chord (ensures variety)
    if (makeBipartite && addedChords > 0 && rng() < 0.4 && edges.length > n) {
      const idx = pickInt(0, n - 1);
      const [u, v] = edges[idx];
      const testEdges = edges.filter((_, k) => k !== idx);
      const testG = { nodes, edges: testEdges };
      const adj = gt.buildAdjacency(testG);
      const seen = new Set([ids[0]]);
      const q = [ids[0]];
      while (q.length) {
        const cur = q.shift();
        for (const nxt of adj[cur] || []) {
          if (!seen.has(nxt)) {
            seen.add(nxt);
            q.push(nxt);
          }
        }
      }
      if (seen.size === n && u && v) {
        edges.splice(idx, 1);
      }
    }

    return {
      id: 'random',
      name: `Random (A–${ids[n - 1]})`,
      description: makeBipartite
        ? `Randomly generated connected bipartite graph on ${n} vertices.`
        : `Randomly generated connected graph with odd cycle on ${n} vertices.`,
      defaultSource: 'A',
      nodes: graphLayout ? graphLayout.applyLayoutToNodes(nodes, edges, { aspect: 1.25 }) : nodes,
      edges
    };
  }

  function createEmptyState(presetId = 'bipartiteSample', source = null, method = 'DFT', customGraph = null) {
    const resolvedId = presetId === 'random' && customGraph ? 'random' : getPreset(presetId).id;
    const graph = resolvedId === 'random' ? cloneGraph(customGraph) : getPreset(resolvedId);
    const verts = gt.getVertexIds(graph);
    const src = source && verts.includes(source) ? source : (graph.defaultSource || verts[0] || 'A');
    return {
      presetId: resolvedId,
      method: method === 'BFT' ? 'BFT' : 'DFT',
      customGraph: resolvedId === 'random' ? cloneGraph(graph) : null,
      source: src,
      hasRun: false,
      colorOf: {},
      dictOrder: [],
      treeEdges: [],
      verdict: null,
      conflict: null
    };
  }

  function cloneState(st) {
    return {
      presetId: st.presetId,
      method: st.method === 'BFT' ? 'BFT' : 'DFT',
      customGraph: st.customGraph ? cloneGraph(st.customGraph) : null,
      source: st.source,
      hasRun: Boolean(st.hasRun),
      colorOf: { ...(st.colorOf || {}) },
      dictOrder: (st.dictOrder || []).map(([k, v]) => [k, v]),
      treeEdges: (st.treeEdges || []).map(e => [e[0], e[1]]),
      verdict: st.verdict === true ? true : st.verdict === false ? false : null,
      conflict: st.conflict ? { ...st.conflict, edge: st.conflict.edge ? [...st.conflict.edge] : null } : null
    };
  }

  class BiColorModel {
    constructor(initialState) {
      this.state = cloneState(initialState || createEmptyState('bipartiteSample', 'A', 'DFT'));
      this.scenes = [];
    }

    getState() {
      return cloneState(this.state);
    }

    _makeScene(overrides) {
      const graph = getActiveGraph(this.state);
      return {
        presetId: this.state.presetId,
        method: this.state.method,
        customGraph: graph ? cloneGraph(graph) : null,
        source: this.state.source,
        hasRun: this.state.hasRun,
        colorOf: { ...(this.state.colorOf || {}) },
        dictOrder: (this.state.dictOrder || []).map(([k, v]) => [k, v]),
        treeEdges: (this.state.treeEdges || []).map(e => [e[0], e[1]]),
        container: [],
        containerAction: null,
        pushedCount: 0,
        currentItem: null,
        candidateEdges: [],
        compatibleEdge: null,
        compatibleNote: null,
        conflictEdge: null,
        conflictVertex: null,
        conflictNote: null,
        currentVertex: null,
        flashVertex: null,
        newDictKey: null,
        newlyColored: null,
        biColored: true,
        verdict: this.state.verdict,
        activeLine: -1,
        activeLines: [],
        alreadyVisited: false,
        completed: false,
        text: '',
        pause: true,
        ...(overrides || {})
      };
    }

    showCurrent(statusMsg) {
      this.scenes = [];
      const graph = getActiveGraph(this.state);
      let defaultMsg = `${graph.name} ready. Choose source vertex and click Check 2-Color.`;
      if (this.state.hasRun) {
        defaultMsg = this.state.verdict
          ? `${graph.name}: Bi-colored (true) starting from ${this.state.source}.`
          : `${graph.name}: Not bi-colored (false · conflict on ${this.state.conflict?.vertex || ''}).`;
      }
      this.scenes.push(
        this._makeScene({
          biColored: this.state.verdict !== false,
          conflictEdge: this.state.conflict?.edge || null,
          conflictVertex: this.state.conflict?.vertex || null,
          conflictNote: this.state.conflict?.note || null,
          completed: this.state.hasRun,
          text: statusMsg || defaultMsg,
          pause: false
        })
      );
      return this.scenes;
    }

    selectPreset(presetId) {
      this.state = createEmptyState(presetId, null, this.state.method);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(`Loaded ${graph.name}. Click Check 2-Color to test 2-colorability from ${this.state.source}.`);
    }

    generateRandom(rng = Math.random) {
      const custom = buildRandomGraph(rng);
      this.state = createEmptyState('random', custom.defaultSource, this.state.method, custom);
      return this.showCurrent(`Generated ${custom.name} (|V|=${custom.nodes.length}, |E|=${custom.edges.length}).`);
    }

    setMethod(method) {
      const nextMethod = method === 'BFT' ? 'BFT' : 'DFT';
      this.state = createEmptyState(this.state.presetId, this.state.source, nextMethod, this.state.customGraph);
      return this.showCurrent(`Traversal method set to ${nextMethod} (${nextMethod === 'BFT' ? 'Queue' : 'Stack'}).`);
    }

    setSource(source) {
      const graph = getActiveGraph(this.state);
      const verts = gt.getVertexIds(graph);
      if (!verts.includes(source)) return [];
      this.state = createEmptyState(this.state.presetId, source, this.state.method, this.state.customGraph);
      return this.showCurrent(`Source set to ${source}. Click Check 2-Color to start.`);
    }

    reset() {
      this.state = createEmptyState(this.state.presetId, this.state.source, this.state.method, this.state.customGraph);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(`Reset ${graph.name}. Ready to check 2-coloring from ${this.state.source}.`);
    }

    runCheck(startOverride = null) {
      const graph = getActiveGraph(this.state);
      const verts = gt.getVertexIds(graph);
      const source = startOverride && verts.includes(startOverride) ? startOverride : this.state.source;
      const method = this.state.method;
      const isBft = method === 'BFT';
      const contName = isBft ? 'queue' : 'stack';
      const pushVerb = isBft ? 'Enqueue' : 'Push';
      const popVerb = isBft ? 'Dequeue' : 'Pop';

      this.scenes = [];
      this.state = createEmptyState(this.state.presetId, source, method, this.state.customGraph);

      const adj = gt.buildAdjacency(graph);
      const colorOf = Object.create(null);
      const dictOrder = [];
      const treeEdges = [];
      const container = [];
      let biColored = true;
      let conflict = null;

      const cloneContainer = () => container.map(item => ({ ...item }));
      const cloneDictOrder = () => dictOrder.map(([k, v]) => [k, v]);
      const cloneTreeEdges = () => treeEdges.map(e => [e[0], e[1]]);

      // Step 0: Initial state
      this.scenes.push(
        this._makeScene({
          text: `Starting biColor(G, ${source}) with ${method} (${isBft ? 'Queue' : 'Stack'}).`,
          pause: false
        })
      );

      // Step 1: Initialize colorOf and sentinel biColored ← true
      this.scenes.push(
        this._makeScene({
          activeLine: 1,
          text: 'Initialize empty colorOf dictionary and sentinel biColored ← true.'
        })
      );

      // Step 2: Push/Enqueue (null -> source, Red)
      container.push({ from: null, to: source, color: RED_COLOR });
      this.scenes.push(
        this._makeScene({
          container: cloneContainer(),
          containerAction: isBft ? 'enqueue' : 'push',
          pushedCount: 1,
          activeLine: 2,
          text: `${pushVerb} initial triple (null → ${source}, ${RED_COLOR}) into ${contName}.`
        })
      );

      while (biColored && container.length > 0) {
        const item = isBft ? container.shift() : container.pop();
        const { from, to, color } = item;
        const tripleText = `(${from === null ? 'null' : from} → ${to}, ${color})`;

        // Step: Pop/Dequeue triple
        this.scenes.push(
          this._makeScene({
            colorOf: { ...colorOf },
            dictOrder: cloneDictOrder(),
            treeEdges: cloneTreeEdges(),
            container: cloneContainer(),
            containerAction: isBft ? 'dequeue' : 'pop',
            currentItem: { ...item },
            currentVertex: to,
            activeLine: 4,
            activeLines: [3, 4],
            text: `${popVerb} ${tripleText} from ${contName}.`
          })
        );

        // Step: Check if w not in colorOf
        const unvisited = !Object.prototype.hasOwnProperty.call(colorOf, to);
        if (unvisited) {
          this.scenes.push(
            this._makeScene({
              colorOf: { ...colorOf },
              dictOrder: cloneDictOrder(),
              treeEdges: cloneTreeEdges(),
              container: cloneContainer(),
              currentItem: { ...item },
              currentVertex: to,
              activeLine: 5,
              alreadyVisited: false,
              text: `${to} ∉ colorOf: assign ${color} to ${to}.`
            })
          );

          // Step: Assign colorOf[w] ← c
          colorOf[to] = color;
          dictOrder.push([to, color]);
          if (from !== null) treeEdges.push([from, to]);

          this.scenes.push(
            this._makeScene({
              colorOf: { ...colorOf },
              dictOrder: cloneDictOrder(),
              treeEdges: cloneTreeEdges(),
              container: cloneContainer(),
              currentItem: { ...item },
              currentVertex: to,
              flashVertex: to,
              newDictKey: to,
              newlyColored: to,
              activeLine: 6,
              text: `Record colorOf[${to}] ← ${color} and color vertex ${to} ${color.toLowerCase()}.`
            })
          );

          // Gather successors u in adj(w) \ {v}
          const neighbors = (adj[to] || []).filter(u => u !== from);
          const nextColor = oppositeColor(color);
          if (neighbors.length > 0) {
            const orderedNeighbors = isBft ? neighbors.slice() : neighbors.slice().reverse();
            for (const u of orderedNeighbors) {
              container.push({ from: to, to: u, color: nextColor });
            }
            const pushedLabel = orderedNeighbors.map(u => `(${to} → ${u}, ${nextColor})`).join(', ');
            this.scenes.push(
              this._makeScene({
                colorOf: { ...colorOf },
                dictOrder: cloneDictOrder(),
                treeEdges: cloneTreeEdges(),
                container: cloneContainer(),
                containerAction: isBft ? 'enqueue' : 'push',
                pushedCount: orderedNeighbors.length,
                currentItem: { ...item },
                candidateEdges: neighbors.map(u => [to, u]),
                currentVertex: to,
                activeLine: 8,
                activeLines: [7, 8],
                text: `${pushVerb} ${neighbors.length} ${neighbors.length === 1 ? 'successor' : 'successors'} with opposite color ${nextColor}: ${pushedLabel}.`
              })
            );
          } else {
            this.scenes.push(
              this._makeScene({
                colorOf: { ...colorOf },
                dictOrder: cloneDictOrder(),
                treeEdges: cloneTreeEdges(),
                container: cloneContainer(),
                currentItem: { ...item },
                currentVertex: to,
                activeLine: 7,
                text: `No successors of ${to} other than parent ${from === null ? 'null' : from}.`
              })
            );
          }
        } else {
          // w is already in colorOf
          const assigned = colorOf[to];
          this.scenes.push(
            this._makeScene({
              colorOf: { ...colorOf },
              dictOrder: cloneDictOrder(),
              treeEdges: cloneTreeEdges(),
              container: cloneContainer(),
              currentItem: { ...item },
              currentVertex: to,
              activeLine: 5,
              alreadyVisited: true,
              text: `${to} ∈ colorOf (already ${assigned}): check color compatibility.`
            })
          );

          if (assigned === color) {
            // Compatible!
            const compatEdge = from !== null ? [from, to] : null;
            this.scenes.push(
              this._makeScene({
                colorOf: { ...colorOf },
                dictOrder: cloneDictOrder(),
                treeEdges: cloneTreeEdges(),
                container: cloneContainer(),
                currentItem: { ...item },
                compatibleEdge: compatEdge,
                compatibleNote: `OK: ${to} is ${assigned}`,
                currentVertex: to,
                activeLine: 9,
                alreadyVisited: true,
                text: `Compatible: colorOf[${to}] == ${color}. Discard ${tripleText}.`
              })
            );
          } else {
            // Contradiction!
            const confEdge = from !== null ? [from, to] : null;
            const note = `${assigned} ≠ ${color}`;
            conflict = { edge: confEdge, vertex: to, expected: color, actual: assigned, note };
            this.scenes.push(
              this._makeScene({
                colorOf: { ...colorOf },
                dictOrder: cloneDictOrder(),
                treeEdges: cloneTreeEdges(),
                container: cloneContainer(),
                currentItem: { ...item },
                conflictEdge: confEdge,
                conflictVertex: to,
                conflictNote: note,
                currentVertex: to,
                activeLine: 9,
                alreadyVisited: false,
                text: `Contradiction on ${to}: colorOf[${to}] is ${assigned}, expected ${color} via ${from} → ${to}!`
              })
            );

            biColored = false;
            this.scenes.push(
              this._makeScene({
                colorOf: { ...colorOf },
                dictOrder: cloneDictOrder(),
                treeEdges: cloneTreeEdges(),
                container: cloneContainer(),
                currentItem: { ...item },
                conflictEdge: confEdge,
                conflictVertex: to,
                conflictNote: note,
                currentVertex: to,
                biColored: false,
                activeLine: 10,
                text: `Set sentinel biColored ← false.`
              })
            );
          }
        }
      }

      // Loop terminates
      this.scenes.push(
        this._makeScene({
          colorOf: { ...colorOf },
          dictOrder: cloneDictOrder(),
          treeEdges: cloneTreeEdges(),
          container: cloneContainer(),
          conflictEdge: conflict?.edge || null,
          conflictVertex: conflict?.vertex || null,
          conflictNote: conflict?.note || null,
          biColored,
          activeLine: 3,
          text: biColored
            ? `${contName} is empty with no contradictions.`
            : 'While loop exits: biColored sentinel is false.'
        })
      );

      // Final return
      this.scenes.push(
        this._makeScene({
          colorOf: { ...colorOf },
          dictOrder: cloneDictOrder(),
          treeEdges: cloneTreeEdges(),
          container: cloneContainer(),
          conflictEdge: conflict?.edge || null,
          conflictVertex: conflict?.vertex || null,
          conflictNote: conflict?.note || null,
          biColored,
          verdict: biColored,
          activeLine: 11,
          completed: true,
          text: biColored
            ? `Return true: valid 2-coloring found for ${dictOrder.length} ${dictOrder.length === 1 ? 'vertex' : 'vertices'}.`
            : `Return false: graph is not 2-colorable (conflict at ${conflict?.vertex || ''} via ${conflict?.edge ? `${conflict.edge[0]}–${conflict.edge[1]}` : ''}).`
        })
      );

      this.state = {
        ...cloneState(this.state),
        hasRun: true,
        colorOf: { ...colorOf },
        dictOrder: cloneDictOrder(),
        treeEdges: cloneTreeEdges(),
        verdict: biColored,
        conflict
      };
      return this.scenes;
    }
  }

  domain.RED_COLOR = RED_COLOR;
  domain.BLUE_COLOR = BLUE_COLOR;
  domain.oppositeColor = oppositeColor;
  domain.BICOLOR_PRESETS = BICOLOR_PRESETS;
  domain.getPreset = getPreset;
  domain.getActiveGraph = getActiveGraph;
  domain.getPseudocode = getPseudocode;
  domain.buildRandomGraph = buildRandomGraph;
  domain.createEmptyState = createEmptyState;
  domain.createModel = st => new BiColorModel(st);
  domain.BiColorModel = BiColorModel;
})(globalThis);
