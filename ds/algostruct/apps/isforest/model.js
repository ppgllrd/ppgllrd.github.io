(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.isforest = domains.isforest || {});
  const gt = AlgoStruct.families.graphTraversal;

  const FOREST_PRESETS = [
    {
      id: 'forest3',
      name: 'Forest (3 trees, A–I)',
      description: 'Three acyclic connected components: a 4-vertex tree, a 3-vertex path, and a 2-vertex edge.',
      nodes: [
        { id: 'A', x: 0.22, y: 0.16 },
        { id: 'B', x: 0.10, y: 0.45 },
        { id: 'C', x: 0.34, y: 0.45 },
        { id: 'D', x: 0.10, y: 0.78 },
        { id: 'E', x: 0.56, y: 0.18 },
        { id: 'F', x: 0.56, y: 0.52 },
        { id: 'G', x: 0.72, y: 0.80 },
        { id: 'H', x: 0.86, y: 0.22 },
        { id: 'I', x: 0.86, y: 0.56 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['B', 'D'],
        ['E', 'F'], ['F', 'G'],
        ['H', 'I']
      ]
    },
{
  id: 'graph28',
  name: 'Graph (28 vertices, 3 components)',
  description: 'Undirected graph with 28 vertices,  three connected components, cycles and irregular branching.',
  nodes: [
    { id: 'A',  x: 0.06, y: 0.07 },
    { id: 'B',  x: 0.23, y: 0.07 },
    { id: 'C',  x: 0.06, y: 0.24 },
    { id: 'D',  x: 0.23, y: 0.24 },

    { id: 'E',  x: 0.33, y: 0.07 },
    { id: 'F',  x: 0.60, y: 0.07 },
    { id: 'G',  x: 0.94, y: 0.07 },
    { id: 'H',  x: 0.46, y: 0.21 },
    { id: 'I',  x: 0.77, y: 0.21 },
    { id: 'J',  x: 0.94, y: 0.21 },

    { id: 'K',  x: 0.06, y: 0.34 },
    { id: 'L',  x: 0.33, y: 0.34 },
    { id: 'M',  x: 0.46, y: 0.34 },
    { id: 'N',  x: 0.77, y: 0.34 },
    { id: 'O',  x: 0.94, y: 0.34 },

    { id: 'P',  x: 0.19, y: 0.44 },
    { id: 'Q',  x: 0.60, y: 0.44 },
    { id: 'R',  x: 0.19, y: 0.58 },
    { id: 'S',  x: 0.94, y: 0.51 },

    { id: 'T',  x: 0.06, y: 0.67 },
    { id: 'U',  x: 0.33, y: 0.67 },
    { id: 'V',  x: 0.55, y: 0.75 },
    { id: 'W',  x: 0.77, y: 0.82 },

    { id: 'X',  x: 0.06, y: 0.82 },
    { id: 'Y',  x: 0.33, y: 0.82 },
    { id: 'Z',  x: 0.46, y: 0.91 },
    { id: 'AA', x: 0.64, y: 0.91 },
    { id: 'AB', x: 0.92, y: 0.91 }
  ],
  edges: [
    // Component 1: 4 vertices, one cycle
    ['A', 'B'],
    ['B', 'C'],
    ['B', 'D'],

    // Component 2: 24 vertices
    ['E', 'H'],
    ['F', 'H'],
    ['F', 'I'],
    ['G', 'I'],
    ['G', 'J'],

    ['H', 'L'],
    ['H', 'M'],
    ['H', 'N'],

    ['K', 'P'],
    ['L', 'P'],
    ['M', 'Q'],
    ['N', 'Q'],

    ['O', 'S'],
    ['P', 'R'],
    ['R', 'T'],
    ['R', 'U'],

    ['T', 'X'],
    ['U', 'Y'],
    ['X', 'Y'],

    ['V', 'AA'],
    ['W', 'AA'],
    ['W', 'AB'],
    ['Z', 'AA']
  ]
},  
  {
      id: 'mixed',
      name: 'Tree + Cycle (A–I)',
      description: 'Component 1 is a tree, Component 2 contains a cycle, and Component 3 remains unprocessed when returning false.',
      nodes: [
        { id: 'A', x: 0.20, y: 0.16 },
        { id: 'B', x: 0.09, y: 0.46 },
        { id: 'C', x: 0.31, y: 0.46 },
        { id: 'D', x: 0.20, y: 0.78 },
        { id: 'E', x: 0.54, y: 0.22 },
        { id: 'F', x: 0.44, y: 0.56 },
        { id: 'G', x: 0.65, y: 0.56 },
        { id: 'H', x: 0.86, y: 0.26 },
        { id: 'I', x: 0.86, y: 0.64 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['B', 'D'],
        ['E', 'F'], ['F', 'G'], ['E', 'G'],
        ['H', 'I']
      ]
    },
    {
      id: 'singleTree',
      name: 'Single Tree (A–G)',
      description: 'One connected acyclic component on 7 vertices and 6 edges.',
      nodes: [
        { id: 'A', x: 0.50, y: 0.14 },
        { id: 'B', x: 0.27, y: 0.42 },
        { id: 'C', x: 0.73, y: 0.42 },
        { id: 'D', x: 0.13, y: 0.78 },
        { id: 'E', x: 0.39, y: 0.78 },
        { id: 'F', x: 0.63, y: 0.78 },
        { id: 'G', x: 0.87, y: 0.78 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'],
        ['B', 'D'], ['B', 'E'],
        ['C', 'F'], ['C', 'G']
      ]
    },
    {
      id: 'isolated',
      name: 'Isolated Vertices (A–E)',
      description: 'Five trivial 1-vertex tree components with 0 edges (0 = 1 − 1).',
      nodes: [
        { id: 'A', x: 0.22, y: 0.24 },
        { id: 'B', x: 0.78, y: 0.24 },
        { id: 'C', x: 0.50, y: 0.50 },
        { id: 'D', x: 0.22, y: 0.78 },
        { id: 'E', x: 0.78, y: 0.78 }
      ],
      edges: []
    },
    {
      id: 'empty',
      name: 'Empty Graph (∅)',
      description: 'Graph with 0 vertices and 0 connected components (vacuously a forest).',
      nodes: [],
      edges: []
    },
    {
      id: 'cycleSingle',
      name: 'Cycle Graph (A–F)',
      description: 'Single connected component with 6 vertices and 7 edges (contains cycles).',
      nodes: [
        { id: 'A', x: 0.50, y: 0.14 },
        { id: 'B', x: 0.82, y: 0.34 },
        { id: 'C', x: 0.82, y: 0.68 },
        { id: 'D', x: 0.50, y: 0.86 },
        { id: 'E', x: 0.18, y: 0.68 },
        { id: 'F', x: 0.18, y: 0.34 }
      ],
      edges: [
        ['A', 'B'], ['B', 'C'], ['C', 'D'],
        ['D', 'E'], ['E', 'F'], ['F', 'A'],
        ['B', 'E']
      ]
    },
    {
      id: 'slides',
      name: 'Slides (A–H)',
      description: gt.getPreset('slides').description,
      nodes: gt.getPreset('slides').nodes.map(n => ({ ...n })),
      edges: gt.getPreset('slides').edges.map(e => [e[0], e[1]])
    },
    {
      id: 'disconnected',
      name: 'Disconnected Cycles (A–H)',
      description: gt.getPreset('disconnected').description,
      nodes: gt.getPreset('disconnected').nodes.map(n => ({ ...n })),
      edges: gt.getPreset('disconnected').edges.map(e => [e[0], e[1]])
    }
  ];

  const graphLayout = AlgoStruct.families?.graphLayout;
  if (graphLayout) {
    for (const p of FOREST_PRESETS) {
      if (p.id === 'slides' || p.id === 'graph28' || !p.nodes?.length) continue;
      p.nodes = graphLayout.applyLayoutToNodes(p.nodes, p.edges, { aspect: 1.25 });
    }
  }

  const PRESET_MAP = Object.create(null);
  for (const p of FOREST_PRESETS) PRESET_MAP[p.id] = p;

  function getPreset(id) {
    return PRESET_MAP[id] || FOREST_PRESETS[0];
  }

  function cloneGraph(graph) {
    if (!graph) return null;
    return {
      id: graph.id || 'custom',
      name: graph.name || 'Custom Graph',
      description: graph.description || '',
      nodes: (graph.nodes || []).map(n => ({ id: n.id, x: n.x, y: n.y })),
      edges: (graph.edges || []).map(e => [e[0], e[1]])
    };
  }

  function getActiveGraph(state) {
    if (state?.presetId === 'random' && state.customGraph) {
      return state.customGraph;
    }
    return getPreset(state?.presetId || 'forest3');
  }

  function getPseudocode(method = 'DFT') {
    const fnName = method === 'BFT' ? 'BFT' : 'DFT';
    return [
      {
        text: 'function isForest(G):',
        indent: 0,
        tokens: [
          { t: 'kw', v: 'function ' },
          { t: 'fn', v: 'isForest' },
          { t: 'op', v: '(' },
          { t: 'var', v: 'G' },
          { t: 'op', v: '):' }
        ]
      },
      {
        text: 'forest ← true',
        indent: 1,
        tokens: [
          { t: 'var', v: 'forest' },
          { t: 'op', v: ' ← ' },
          { t: 'lit', v: 'true' }
        ]
      },
      {
        text: 'unprocessed ← Set(G.vertices())',
        indent: 1,
        tokens: [
          { t: 'var', v: 'unprocessed' },
          { t: 'op', v: ' ← ' },
          { t: 'fn', v: 'Set' },
          { t: 'op', v: '(' },
          { t: 'var', v: 'G' },
          { t: 'op', v: '.' },
          { t: 'fn', v: 'vertices' },
          { t: 'op', v: '())' }
        ]
      },
      {
        text: 'while forest and unprocessed ≠ ∅:',
        indent: 1,
        tokens: [
          { t: 'kw', v: 'while ' },
          { t: 'var', v: 'forest' },
          { t: 'kw', v: ' and ' },
          { t: 'var', v: 'unprocessed' },
          { t: 'op', v: ' ≠ ∅:' }
        ]
      },
      {
        text: 'v ← unprocessed.any()',
        indent: 2,
        tokens: [
          { t: 'var', v: 'v' },
          { t: 'op', v: ' ← ' },
          { t: 'var', v: 'unprocessed' },
          { t: 'op', v: '.' },
          { t: 'fn', v: 'any' },
          { t: 'op', v: '()' }
        ]
      },
      {
        text: `comp ← ${fnName}(G, v)`,
        indent: 2,
        tokens: [
          { t: 'var', v: 'comp' },
          { t: 'op', v: ' ← ' },
          { t: 'fn', v: fnName },
          { t: 'op', v: '(' },
          { t: 'var', v: 'G' },
          { t: 'op', v: ', ' },
          { t: 'var', v: 'v' },
          { t: 'op', v: ')' }
        ]
      },
      {
        text: 'unprocessed ← unprocessed \\ comp',
        indent: 2,
        tokens: [
          { t: 'var', v: 'unprocessed' },
          { t: 'op', v: ' ← ' },
          { t: 'var', v: 'unprocessed' },
          { t: 'op', v: ' \\ ' },
          { t: 'var', v: 'comp' }
        ]
      },
      {
        text: 'sub ← subgraph(G, comp)',
        indent: 2,
        tokens: [
          { t: 'var', v: 'sub' },
          { t: 'op', v: ' ← ' },
          { t: 'fn', v: 'subgraph' },
          { t: 'op', v: '(' },
          { t: 'var', v: 'G' },
          { t: 'op', v: ', ' },
          { t: 'var', v: 'comp' },
          { t: 'op', v: ')' }
        ]
      },
      {
        text: 'if |sub.E| ≠ |sub.V| - 1:',
        indent: 2,
        tokens: [
          { t: 'kw', v: 'if ' },
          { t: 'var', v: '|sub.E|' },
          { t: 'op', v: ' ≠ ' },
          { t: 'var', v: '|sub.V|' },
          { t: 'op', v: ' - ' },
          { t: 'lit', v: '1' },
          { t: 'op', v: ':' }
        ]
      },
      {
        text: 'forest ← false',
        indent: 3,
        inIfBody: true,
        tokens: [
          { t: 'var', v: 'forest' },
          { t: 'op', v: ' ← ' },
          { t: 'lit', v: 'false' }
        ]
      },
      {
        text: 'return forest',
        indent: 1,
        tokens: [
          { t: 'kw', v: 'return ' },
          { t: 'var', v: 'forest' }
        ]
      }
    ];
  }

  function distPts(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function pointToSegDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-9) return distPts(p, a);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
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

  function buildRandomGraph(rng = Math.random) {
    const pickInt = (min, max) => min + Math.floor(rng() * (max - min + 1));
    const n = pickInt(6, 19);
    const ids = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));

    // Partition vertices into 2 or 3 components of size 2..4 so every component stays spacious
    const compCount = n === 9 ? 3 : (n >= 7 && rng() < 0.68 ? 3 : 2);
    const sizes = Array(compCount).fill(Math.floor(n / compCount));
    let rem = n - sizes.reduce((a, b) => a + b, 0);
    for (let i = 0; i < compCount && rem > 0; i++) {
      sizes[i]++;
      rem--;
    }
    if (compCount === 3 && n === 9 && rng() < 0.45) {
      sizes[0] = 4;
      sizes[1] = 3;
      sizes[2] = 2;
    }

    // Select well-separated non-overlapping bounding regions matching the Graph G portrait box
    let regions;
    if (compCount === 2) {
      if (rng() < 0.65) {
        // Top & Bottom bands
        regions = [
          { x0: 0.08, x1: 0.92, y0: 0.06, y1: 0.41 },
          { x0: 0.08, x1: 0.92, y0: 0.59, y1: 0.94 }
        ];
        if (rng() < 0.5) regions.reverse();
      } else {
        // Left & Right columns
        regions = [
          { x0: 0.07, x1: 0.42, y0: 0.08, y1: 0.92 },
          { x0: 0.58, x1: 0.93, y0: 0.08, y1: 0.92 }
        ];
        if (rng() < 0.5) regions.reverse();
      }
    } else {
      // 3-component triangular split: place the largest component in the wide horizontal band
      const wideTop = rng() < 0.5;
      const smallA = { x0: 0.06, x1: 0.42, y0: wideTop ? 0.56 : 0.06, y1: wideTop ? 0.94 : 0.44 };
      const smallB = { x0: 0.58, x1: 0.94, y0: wideTop ? 0.56 : 0.06, y1: wideTop ? 0.94 : 0.44 };
      const wideBand = { x0: 0.14, x1: 0.86, y0: wideTop ? 0.06 : 0.56, y1: wideTop ? 0.42 : 0.94 };
      let maxIdx = 0;
      for (let i = 1; i < sizes.length; i++) {
        if (sizes[i] > sizes[maxIdx]) maxIdx = i;
      }
      regions = [null, null, null];
      regions[maxIdx] = wideBand;
      const smallSlots = rng() < 0.5 ? [smallA, smallB] : [smallB, smallA];
      let sPtr = 0;
      for (let i = 0; i < 3; i++) {
        if (!regions[i]) regions[i] = smallSlots[sPtr++];
      }
    }

    const groups = [];
    let cursor = 0;
    for (const sz of sizes) {
      groups.push(ids.slice(cursor, cursor + sz));
      cursor += sz;
    }

    const posById = Object.create(null);
    const nodes = [];

    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      const reg = regions[g];
      const cx = (reg.x0 + reg.x1) / 2;
      const cy = (reg.y0 + reg.y1) / 2;
      const rx = (reg.x1 - reg.x0) * 0.44;
      const ry = (reg.y1 - reg.y0) * 0.44;
      const k = grp.length;
      const baseAngle = rng() * Math.PI * 2;

      for (let i = 0; i < k; i++) {
        let ang;
        let radial = 1;
        if (k === 2) {
          // Always pick a crisp diagonal inside the box so subgraph never flattens to a line
          const diagAngles = [Math.PI * 0.22, Math.PI * 0.78];
          const chosen = diagAngles[pickInt(0, 1)] + (rng() - 0.5) * 0.25;
          ang = chosen + i * Math.PI;
          radial = 0.95;
        } else {
          ang = baseAngle + (i * Math.PI * 2) / k + (rng() - 0.5) * (0.24 / Math.max(1, k - 2));
          radial = 0.88 + rng() * 0.14;
        }
        const pt = {
          id: grp[i],
          x: Math.max(0.06, Math.min(0.94, cx + Math.cos(ang) * rx * radial)),
          y: Math.max(0.06, Math.min(0.94, cy + Math.sin(ang) * ry * radial))
        };
        posById[grp[i]] = pt;
        nodes.push(pt);
      }
    }

    // Ensure minimum pairwise clearance across component boundaries
    const minNodeDist = 0.145;
    for (let iter = 0; iter < 16; iter++) {
      let moved = false;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d < minNodeDist) {
            const nx = d > 1e-4 ? dx / d : 1;
            const ny = d > 1e-4 ? dy / d : 0;
            const push = (minNodeDist - d) / 2 + 0.002;
            a.x = Math.max(0.06, Math.min(0.94, a.x - nx * push));
            a.y = Math.max(0.06, Math.min(0.94, a.y - ny * push));
            b.x = Math.max(0.06, Math.min(0.94, b.x + nx * push));
            b.y = Math.max(0.06, Math.min(0.94, b.y + ny * push));
            moved = true;
          }
        }
      }
      if (!moved) break;
    }

    const edges = [];
    const edgeSet = new Set();
    const canAddEdge = (u, v) => {
      if (u === v) return false;
      const ek = gt.edgeKey(u, v);
      if (edgeSet.has(ek)) return false;
      const pu = posById[u];
      const pv = posById[v];
      // Prevent any edge from crossing existing edges
      for (const [eu, ev] of edges) {
        if (eu === u || eu === v || ev === u || ev === v) continue;
        if (segmentsCross(pu, pv, posById[eu], posById[ev])) return false;
      }
      // Prevent any edge from passing right behind another vertex
      for (const node of nodes) {
        if (node.id === u || node.id === v) continue;
        if (pointToSegDist(node, pu, pv) < 0.085) return false;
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

    const makeForest = rng() < 0.55;
    const cycleCandidates = groups
      .map((grp, idx) => (grp.length >= 3 ? idx : -1))
      .filter(idx => idx >= 0);
    const cycleGroupIdx =
      !makeForest && cycleCandidates.length > 0
        ? cycleCandidates[pickInt(0, cycleCandidates.length - 1)]
        : -1;

    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      if (grp.length <= 1) continue;

      // Build a clean non-crossing spanning tree for this component.
      // Try candidate pairs in shuffled order prioritizing planar perimeter edges.
      const treePairs = [];
      for (let i = 0; i < grp.length; i++) {
        for (let j = i + 1; j < grp.length; j++) {
          treePairs.push([grp[i], grp[j]]);
        }
      }
      for (let i = treePairs.length - 1; i > 0; i--) {
        const j = pickInt(0, i);
        [treePairs[i], treePairs[j]] = [treePairs[j], treePairs[i]];
      }

      // Union-Find within group to connect all vertices with non-crossing edges
      const uf = Object.create(null);
      for (const id of grp) uf[id] = id;
      const find = x => (uf[x] === x ? x : (uf[x] = find(uf[x])));

      for (const [u, v] of treePairs) {
        if (find(u) !== find(v) && canAddEdge(u, v)) {
          addEdge(u, v);
          uf[find(u)] = find(v);
        }
      }
      // Fallback: if strict clearance blocked any needed spanning edge, connect without crossing check
      for (const [u, v] of treePairs) {
        if (find(u) !== find(v)) {
          addEdge(u, v);
          uf[find(u)] = find(v);
        }
      }

      // Optionally add one non-crossing cycle edge inside the chosen component
      if (g === cycleGroupIdx && grp.length >= 3) {
        const validCycle = treePairs.filter(([u, v]) => !edgeSet.has(gt.edgeKey(u, v)) && canAddEdge(u, v));
        if (validCycle.length > 0) {
          const [u, v] = validCycle[pickInt(0, validCycle.length - 1)];
          addEdge(u, v);
        } else {
          const anyCycle = treePairs.find(([u, v]) => !edgeSet.has(gt.edgeKey(u, v)));
          if (anyCycle) addEdge(anyCycle[0], anyCycle[1]);
        }
      }
    }

    return {
      id: 'random',
      name: `Random (A–${ids[n - 1]})`,
      description: makeForest
        ? `Randomly generated forest on ${n} vertices and ${edges.length} edges.`
        : `Randomly generated undirected graph on ${n} vertices and ${edges.length} edges.`,
      nodes: graphLayout ? graphLayout.applyLayoutToNodes(nodes, edges, { aspect: 1.0 }) : nodes,
      edges
    };
  }

  function createEmptyState(presetId = 'forest3', method = 'DFT', customGraph = null) {
    const resolvedId = presetId === 'random' && customGraph ? 'random' : getPreset(presetId).id;
    const graph = resolvedId === 'random' ? cloneGraph(customGraph) : getPreset(resolvedId);
    const verts = gt.getVertexIds(graph);
    return {
      presetId: resolvedId,
      method: method === 'BFT' ? 'BFT' : 'DFT',
      customGraph: resolvedId === 'random' ? cloneGraph(graph) : null,
      hasRun: false,
      unprocessed: verts.slice(),
      visited: [],
      components: [],
      verdict: null
    };
  }

  function cloneState(st) {
    return {
      presetId: st.presetId,
      method: st.method === 'BFT' ? 'BFT' : 'DFT',
      customGraph: st.customGraph ? cloneGraph(st.customGraph) : null,
      hasRun: Boolean(st.hasRun),
      unprocessed: (st.unprocessed || []).slice(),
      visited: (st.visited || []).slice(),
      components: (st.components || []).map(c => ({
        index: c.index,
        vertices: c.vertices.slice(),
        edgeCount: c.edgeCount,
        isTree: Boolean(c.isTree)
      })),
      verdict: st.verdict === true ? true : st.verdict === false ? false : null
    };
  }

  /**
   * Computes a single-step connected component traversal (DFT or BFT) starting at `seed`,
   * returning ordered vertices, traversal edges, and all induced subgraph edges.
   */
  function extractComponent(graph, seed, method) {
    const adj = gt.buildAdjacency(graph);
    const visitedSet = new Set();
    const order = [];
    const spanningEdges = [];

    if (method === 'BFT') {
      const queue = [[null, seed]];
      while (queue.length > 0) {
        const [from, to] = queue.shift();
        if (visitedSet.has(to)) continue;
        visitedSet.add(to);
        order.push(to);
        if (from !== null) spanningEdges.push([from, to]);
        for (const u of adj[to] || []) {
          if (!visitedSet.has(u)) queue.push([to, u]);
        }
      }
    } else {
      const stack = [[null, seed]];
      while (stack.length > 0) {
        const [from, to] = stack.pop();
        if (visitedSet.has(to)) continue;
        visitedSet.add(to);
        order.push(to);
        if (from !== null) spanningEdges.push([from, to]);
        // Push neighbors in reverse alphabetical order onto the LIFO stack
        // so that successors are visited in alphabetical order.
        const neighbors = adj[to] || [];
        for (let i = neighbors.length - 1; i >= 0; i--) {
          const u = neighbors[i];
          if (!visitedSet.has(u)) stack.push([to, u]);
        }
      }
    }

    const sortedVerts = order.slice().sort((a, b) => a.localeCompare(b));
    const inducedEdges = [];
    const spanSet = new Set(spanningEdges.map(([u, v]) => gt.edgeKey(u, v)));
    const extraCycleEdges = [];

    for (const [u, v] of graph.edges || []) {
      if (visitedSet.has(u) && visitedSet.has(v)) {
        inducedEdges.push([u, v]);
        if (!spanSet.has(gt.edgeKey(u, v))) {
          extraCycleEdges.push([u, v]);
        }
      }
    }

    return {
      order,
      sortedVerts,
      spanningEdges,
      inducedEdges,
      extraCycleEdges
    };
  }

  class ForestModel {
    constructor(initialState) {
      this.state = cloneState(initialState || createEmptyState('forest3', 'DFT'));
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
        hasRun: this.state.hasRun,
        unprocessed: this.state.unprocessed.slice(),
        visited: this.state.visited.slice(),
        newlyVisited: [],
        removedFromUnprocessed: [],
        activeComponentVertices: [],
        activeComponentEdges: [],
        cycleEdges: [],
        currentVertex: null,
        flashVertex: null,
        components: this.state.components.map(c => ({
          index: c.index,
          vertices: c.vertices.slice(),
          edgeCount: c.edgeCount,
          isTree: Boolean(c.isTree)
        })),
        subgraph: null,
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
      let defaultMsg = `${graph.name} ready. Click Check Forest to verify each component.`;
      if (this.state.hasRun) {
        defaultMsg = this.state.verdict
          ? `${graph.name}: isForest = true (${this.state.components.length} ${this.state.components.length === 1 ? 'tree' : 'trees'}).`
          : `${graph.name}: isForest = false (cycle detected in component C${this.state.components.length}).`;
      }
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
      this.state = createEmptyState(presetId, this.state.method);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(`Loaded ${graph.name}. All ${graph.nodes.length} vertices start in unprocessed (green).`);
    }

    generateRandom(rng = Math.random) {
      const custom = buildRandomGraph(rng);
      this.state = createEmptyState('random', this.state.method, custom);
      return this.showCurrent(`Generated ${custom.name} (|V|=${custom.nodes.length}, |E|=${custom.edges.length}).`);
    }

    setMethod(method) {
      const nextMethod = method === 'BFT' ? 'BFT' : 'DFT';
      const base = createEmptyState(this.state.presetId, nextMethod, this.state.customGraph);
      this.state = base;
      return this.showCurrent(`Component extraction method set to ${nextMethod}.`);
    }

    reset() {
      this.state = createEmptyState(this.state.presetId, this.state.method, this.state.customGraph);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(`Reset: all ${graph.nodes.length} vertices restored to unprocessed (green).`);
    }

    runCheck(preferredStart = null) {
      const graph = getActiveGraph(this.state);
      const allVerts = gt.getVertexIds(graph);
      const method = this.state.method;

      this.scenes = [];
      this.state = createEmptyState(this.state.presetId, method, this.state.customGraph);

      // Step 0: Current graph state (all green)
      this.scenes.push(
        this._makeScene({
          text: `Starting isForest(G) using ${method} on ${graph.name} (|V|=${allVerts.length}, |E|=${graph.edges.length}).`,
          pause: false
        })
      );

      // Step 1: Initialize boolean sentinel forest ← true
      this.scenes.push(
        this._makeScene({
          activeLine: 1,
          text: 'Initialize boolean sentinel: forest ← true.'
        })
      );

      // Step 2: Initialize unprocessed Set
      this.scenes.push(
        this._makeScene({
          activeLine: 2,
          text:
            allVerts.length > 0
              ? `Initialize unprocessed set: { ${allVerts.join(', ')} } (all vertices shown in green).`
              : 'Initialize unprocessed set: ∅ (empty graph with 0 vertices).'
        })
      );

      let forest = true;
      let lastCycleSubgraph = null;
      let lastCycleCompVerts = [];
      let lastCycleInducedEdges = [];
      let lastCycleExtraEdges = [];
      let remaining = allVerts.slice();
      const visited = [];
      const visitedSet = new Set();
      const components = [];
      let isFirstSeed = true;

      while (forest && remaining.length > 0) {
        // Choose next vertex from unprocessed set
        const seed =
          isFirstSeed && preferredStart && remaining.includes(preferredStart)
            ? preferredStart
            : remaining[0];
        isFirstSeed = false;

        // Check while condition true + select seed vertex
        this.scenes.push(
          this._makeScene({
            unprocessed: remaining.slice(),
            visited: visited.slice(),
            components: components.map(c => ({ ...c, vertices: c.vertices.slice() })),
            currentVertex: seed,
            flashVertex: seed,
            activeLine: 4,
            activeLines: [3, 4],
            text: `While forest and unprocessed ≠ ∅: pick seed ${seed} ∈ unprocessed for component C${components.length + 1}.`
          })
        );

        // Single-step DFT / BFT component extraction + set difference
        const comp = extractComponent(graph, seed, method);
        for (const u of comp.order) {
          if (!visitedSet.has(u)) {
            visitedSet.add(u);
            visited.push(u);
          }
        }
        const compSet = new Set(comp.sortedVerts);
        remaining = remaining.filter(u => !compSet.has(u));

        this.scenes.push(
          this._makeScene({
            unprocessed: remaining.slice(),
            visited: visited.slice(),
            newlyVisited: comp.order.slice(),
            removedFromUnprocessed: comp.sortedVerts.slice(),
            activeComponentVertices: comp.sortedVerts.slice(),
            activeComponentEdges: comp.spanningEdges.map(e => [e[0], e[1]]),
            currentVertex: seed,
            activeLine: 5,
            activeLines: [5, 6],
            text: `${method}(G, ${seed}) finds C${components.length + 1} = { ${comp.sortedVerts.join(', ')} } in one step (spanning tree shown); remove from unprocessed.`
          })
        );

        // Build induced subgraph: Step A — vertices
        const compIdx = components.length + 1;
        this.scenes.push(
          this._makeScene({
            unprocessed: remaining.slice(),
            visited: visited.slice(),
            activeComponentVertices: comp.sortedVerts.slice(),
            activeComponentEdges: comp.inducedEdges.map(e => [e[0], e[1]]),
            subgraph: {
              compIndex: compIdx,
              vertices: comp.sortedVerts.slice(),
              edges: [],
              cycleEdges: [],
              phase: 'vertices',
              checked: false,
              isTree: null
            },
            activeLine: 7,
            text: `Construct induced subgraph sub for C${compIdx}: add ${comp.sortedVerts.length} ${comp.sortedVerts.length === 1 ? 'vertex' : 'vertices'} { ${comp.sortedVerts.join(', ')} }.`
          })
        );

        // Build induced subgraph: Step B — edges
        this.scenes.push(
          this._makeScene({
            unprocessed: remaining.slice(),
            visited: visited.slice(),
            activeComponentVertices: comp.sortedVerts.slice(),
            activeComponentEdges: comp.inducedEdges.map(e => [e[0], e[1]]),
            subgraph: {
              compIndex: compIdx,
              vertices: comp.sortedVerts.slice(),
              edges: comp.inducedEdges.map(e => [e[0], e[1]]),
              cycleEdges: [],
              phase: 'edges',
              checked: false,
              isTree: null
            },
            activeLine: 7,
            text: `Add all ${comp.inducedEdges.length} induced ${comp.inducedEdges.length === 1 ? 'edge' : 'edges'} of C${compIdx} to subgraph sub (|V|=${comp.sortedVerts.length}, |E|=${comp.inducedEdges.length}).`
          })
        );

        // Verify |E| === |V| - 1
        const vCount = comp.sortedVerts.length;
        const eCount = comp.inducedEdges.length;
        const isTree = eCount === vCount - 1;
        const nextCompRecord = {
          index: compIdx,
          vertices: comp.sortedVerts.slice(),
          edgeCount: eCount,
          isTree
        };
        components.push(nextCompRecord);

        if (isTree) {
          this.scenes.push(
            this._makeScene({
              unprocessed: remaining.slice(),
              visited: visited.slice(),
              activeComponentVertices: comp.sortedVerts.slice(),
              activeComponentEdges: comp.inducedEdges.map(e => [e[0], e[1]]),
              components: components.map(c => ({ ...c, vertices: c.vertices.slice() })),
              subgraph: {
                compIndex: compIdx,
                vertices: comp.sortedVerts.slice(),
                edges: comp.inducedEdges.map(e => [e[0], e[1]]),
                cycleEdges: [],
                phase: 'checked',
                checked: true,
                isTree: true
              },
              activeLine: 8,
              alreadyVisited: true,
              text: `Check |sub.E| ≠ |sub.V| − 1 → ${eCount} == ${vCount - 1}: C${compIdx} is a tree ✓ (forest remains true).`
            })
          );
        } else {
          lastCycleCompVerts = comp.sortedVerts.slice();
          lastCycleInducedEdges = comp.inducedEdges.map(e => [e[0], e[1]]);
          lastCycleExtraEdges = comp.extraCycleEdges.map(e => [e[0], e[1]]);
          lastCycleSubgraph = {
            compIndex: compIdx,
            vertices: comp.sortedVerts.slice(),
            edges: comp.inducedEdges.map(e => [e[0], e[1]]),
            cycleEdges: comp.extraCycleEdges.map(e => [e[0], e[1]]),
            phase: 'checked',
            checked: true,
            isTree: false
          };

          this.scenes.push(
            this._makeScene({
              unprocessed: remaining.slice(),
              visited: visited.slice(),
              activeComponentVertices: lastCycleCompVerts.slice(),
              activeComponentEdges: lastCycleInducedEdges.map(e => [e[0], e[1]]),
              cycleEdges: lastCycleExtraEdges.map(e => [e[0], e[1]]),
              components: components.map(c => ({ ...c, vertices: c.vertices.slice() })),
              subgraph: lastCycleSubgraph,
              activeLine: 8,
              alreadyVisited: false,
              text: `Check |sub.E| ≠ |sub.V| − 1 → ${eCount} ≠ ${vCount - 1}: cycle detected in C${compIdx} ✗.`
            })
          );

          forest = false;
          this.scenes.push(
            this._makeScene({
              unprocessed: remaining.slice(),
              visited: visited.slice(),
              activeComponentVertices: lastCycleCompVerts.slice(),
              activeComponentEdges: lastCycleInducedEdges.map(e => [e[0], e[1]]),
              cycleEdges: lastCycleExtraEdges.map(e => [e[0], e[1]]),
              components: components.map(c => ({ ...c, vertices: c.vertices.slice() })),
              subgraph: lastCycleSubgraph,
              activeLine: 9,
              text: `Set sentinel forest ← false (${remaining.length} unprocessed ${remaining.length === 1 ? 'vertex remains' : 'vertices remain'} in green).`
            })
          );
        }
      }

      // Loop condition fails: either forest is false or unprocessed is empty
      this.scenes.push(
        this._makeScene({
          unprocessed: remaining.slice(),
          visited: visited.slice(),
          activeComponentVertices: forest ? [] : lastCycleCompVerts.slice(),
          activeComponentEdges: forest ? [] : lastCycleInducedEdges.map(e => [e[0], e[1]]),
          cycleEdges: forest ? [] : lastCycleExtraEdges.map(e => [e[0], e[1]]),
          components: components.map(c => ({ ...c, vertices: c.vertices.slice() })),
          subgraph: forest ? null : lastCycleSubgraph,
          activeLine: 3,
          text: !forest
            ? 'Loop stops: sentinel forest is false.'
            : components.length === 0
              ? 'Loop stops: unprocessed = ∅ (0 components).'
              : `Loop stops: unprocessed = ∅ after checking all ${components.length} ${components.length === 1 ? 'component' : 'components'}.`
        })
      );

      this.scenes.push(
        this._makeScene({
          unprocessed: remaining.slice(),
          visited: visited.slice(),
          activeComponentVertices: forest ? [] : lastCycleCompVerts.slice(),
          activeComponentEdges: forest ? [] : lastCycleInducedEdges.map(e => [e[0], e[1]]),
          cycleEdges: forest ? [] : lastCycleExtraEdges.map(e => [e[0], e[1]]),
          components: components.map(c => ({ ...c, vertices: c.vertices.slice() })),
          subgraph: forest ? null : lastCycleSubgraph,
          verdict: forest,
          activeLine: 10,
          completed: true,
          text: !forest
            ? `Return forest (false): cycle detected in C${components.length} (${remaining.length} unprocessed ${remaining.length === 1 ? 'vertex left' : 'vertices left'} in green).`
            : components.length === 0
              ? 'Return forest (true): the empty graph (0 components) is a forest.'
              : `Return forest (true): all ${components.length} ${components.length === 1 ? 'component is a tree' : 'components are trees'}.`
        })
      );

      this.state = {
        ...cloneState(this.state),
        hasRun: true,
        unprocessed: remaining.slice(),
        visited: visited.slice(),
        components: components.map(c => ({ ...c, vertices: c.vertices.slice() })),
        verdict: forest
      };
      return this.scenes;
    }
  }

  domain.FOREST_PRESETS = FOREST_PRESETS;
  domain.getPreset = getPreset;
  domain.getActiveGraph = getActiveGraph;
  domain.getPseudocode = getPseudocode;
  domain.buildRandomGraph = buildRandomGraph;
  domain.extractComponent = extractComponent;
  domain.createEmptyState = createEmptyState;
  domain.createModel = st => new ForestModel(st);
  domain.ForestModel = ForestModel;
})(globalThis);
