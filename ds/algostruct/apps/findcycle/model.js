(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.findcycle = domains.findcycle || {});
  const gt = AlgoStruct.families.graphTraversal;

  const CYCLE_PRESETS = [
    {
      id: 'stemCycle',
      name: 'Stem + Cycle (A–F)',
      description: 'Stem A–B leading into 4-cycle B–C–D–E–B with tail E–F; stem A is excluded from the extracted cycle.',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.12, y: 0.50 },
        { id: 'B', x: 0.38, y: 0.50 },
        { id: 'C', x: 0.58, y: 0.16 },
        { id: 'D', x: 0.86, y: 0.34 },
        { id: 'E', x: 0.62, y: 0.80 },
        { id: 'F', x: 0.88, y: 0.84 }
      ],
      edges: [
        ['A', 'B'],
        ['B', 'C'],
        ['B', 'E'],
        ['C', 'D'],
        ['D', 'E'],
        ['E', 'F']
      ]
    },
    {
      id: 'dftVsBft',
      name: 'DFT vs BFT (A–G)',
      description: 'From A, DFT extracts the 6-cycle A–B–C–F–G–D–A while BFT extracts the shorter 3-cycle A–D–E–A.',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.22, y: 0.52 },
        { id: 'B', x: 0.16, y: 0.18 },
        { id: 'C', x: 0.50, y: 0.12 },
        { id: 'F', x: 0.84, y: 0.22 },
        { id: 'G', x: 0.84, y: 0.66 },
        { id: 'D', x: 0.52, y: 0.62 },
        { id: 'E', x: 0.24, y: 0.86 }
      ],
      edges: [
        ['A', 'B'],
        ['A', 'D'],
        ['A', 'E'],
        ['D', 'E'],
        ['B', 'C'],
        ['C', 'F'],
        ['F', 'G'],
        ['G', 'D']
      ]
    },
    {
      id: 'treePlusCycle',
      name: 'Tree + Cycle (A–H)',
      description: 'Disconnected graph: C1 {A,B,C,D} is an acyclic tree; C2 {E,F,G,H} yields a 4-cycle.',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.24, y: 0.14 },
        { id: 'B', x: 0.10, y: 0.46 },
        { id: 'C', x: 0.38, y: 0.46 },
        { id: 'D', x: 0.10, y: 0.82 },
        { id: 'E', x: 0.64, y: 0.16 },
        { id: 'F', x: 0.88, y: 0.38 },
        { id: 'G', x: 0.84, y: 0.80 },
        { id: 'H', x: 0.56, y: 0.68 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['B', 'D'],
        ['E', 'F'], ['F', 'G'], ['G', 'H'], ['H', 'E']
      ]
    },
    {
      id: 'triangle',
      name: 'Triangle K3 (A–C)',
      description: 'Minimal 3-cycle highlighting LCA extraction on BFT (parent[B]=A, parent[C]=A, closing B–C).',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.50, y: 0.16 },
        { id: 'B', x: 0.20, y: 0.78 },
        { id: 'C', x: 0.80, y: 0.78 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['B', 'C']
      ]
    },
    {
      id: 'forestAcyclic',
      name: 'Acyclic Forest (A–G)',
      description: 'Two disconnected trees on 7 vertices with 0 cycles (returns empty cycle []).',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.24, y: 0.18 },
        { id: 'B', x: 0.11, y: 0.52 },
        { id: 'C', x: 0.37, y: 0.52 },
        { id: 'D', x: 0.24, y: 0.84 },
        { id: 'E', x: 0.68, y: 0.20 },
        { id: 'F', x: 0.84, y: 0.52 },
        { id: 'G', x: 0.68, y: 0.84 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['B', 'D'],
        ['E', 'F'], ['F', 'G']
      ]
    },
    {
      id: 'singleTree',
      name: 'Binary Tree (A–G)',
      description: 'Connected acyclic 7-vertex tree (no cycle exists).',
      defaultSource: 'A',
      nodes: [
        { id: 'A', x: 0.50, y: 0.14 },
        { id: 'B', x: 0.26, y: 0.44 },
        { id: 'C', x: 0.74, y: 0.44 },
        { id: 'D', x: 0.12, y: 0.80 },
        { id: 'E', x: 0.38, y: 0.80 },
        { id: 'F', x: 0.62, y: 0.80 },
        { id: 'G', x: 0.88, y: 0.80 }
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
      id: 'disconnected',
      name: 'Disconnected Cycles (A–H)',
      description: gt.getPreset('disconnected').description,
      defaultSource: 'A',
      nodes: gt.getPreset('disconnected').nodes.map(n => ({ ...n })),
      edges: gt.getPreset('disconnected').edges.map(e => [e[0], e[1]])
    },
    {
      id: 'empty',
      name: 'Empty Graph (∅)',
      description: 'Graph with 0 vertices and 0 edges (acyclic).',
      defaultSource: null,
      nodes: [],
      edges: []
    }
  ];

  const graphLayout = AlgoStruct.families?.graphLayout;
  if (graphLayout) {
    for (const p of CYCLE_PRESETS) {
      if (p.id === 'slides' || !p.nodes?.length) continue;
      p.nodes = graphLayout.applyLayoutToNodes(p.nodes, p.edges, { aspect: 1.25 });
    }
  }

  const PRESET_MAP = Object.create(null);
  for (const p of CYCLE_PRESETS) PRESET_MAP[p.id] = p;

  function getPreset(id) {
    return PRESET_MAP[id] || CYCLE_PRESETS[0];
  }

  function cloneGraph(graph) {
    if (!graph) return null;
    return {
      id: graph.id || 'custom',
      name: graph.name || 'Custom Graph',
      description: graph.description || '',
      defaultSource: graph.defaultSource ?? null,
      nodes: (graph.nodes || []).map(n => ({ id: n.id, x: n.x, y: n.y })),
      edges: (graph.edges || []).map(e => [e[0], e[1]])
    };
  }

  function getActiveGraph(state) {
    if (state?.presetId === 'random' && state.customGraph) {
      return state.customGraph;
    }
    return getPreset(state?.presetId || 'stemCycle');
  }

  function getPseudocode(method = 'DFT') {
    const isBft = method === 'BFT';
    const cont = isBft ? 'queue' : 'stack';
    const pushOp = isBft ? 'enqueue' : 'push';
    const popOp = isBft ? 'dequeue' : 'pop';

    return [
      {
        text: 'findCycle(G):',
        indent: 0,
        tokens: [
          { t: 'kw', v: 'function ' },
          { t: 'fn', v: 'findCycle' },
          { t: 'op', v: '(' },
          { t: 'var', v: 'G' },
          { t: 'op', v: '):' }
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
        text: 'found ← false; closing ← null',
        indent: 1,
        tokens: [
          { t: 'var', v: 'found' },
          { t: 'op', v: ' ← ' },
          { t: 'lit', v: 'false' },
          { t: 'op', v: '; ' },
          { t: 'var', v: 'closing' },
          { t: 'op', v: ' ← ' },
          { t: 'lit', v: 'null' }
        ]
      },
      {
        text: 'while not found and unprocessed ≠ ∅:',
        indent: 1,
        tokens: [
          { t: 'kw', v: 'while not ' },
          { t: 'var', v: 'found' },
          { t: 'kw', v: ' and ' },
          { t: 'var', v: 'unprocessed' },
          { t: 'op', v: ' ≠ ' },
          { t: 'lit', v: '∅' },
          { t: 'op', v: ':' }
        ]
      },
      {
        text: 's ← unprocessed.any()',
        indent: 2,
        tokens: [
          { t: 'var', v: 's' },
          { t: 'op', v: ' ← ' },
          { t: 'var', v: 'unprocessed' },
          { t: 'op', v: '.' },
          { t: 'fn', v: 'any' },
          { t: 'op', v: '()' }
        ]
      },
      {
        text: `parentOf ← ∅; ${cont}.${pushOp}(null → s)`,
        indent: 2,
        tokens: [
          { t: 'var', v: 'parentOf' },
          { t: 'op', v: ' ← ' },
          { t: 'lit', v: '∅' },
          { t: 'op', v: '; ' },
          { t: 'var', v: cont },
          { t: 'op', v: '.' },
          { t: 'fn', v: pushOp },
          { t: 'op', v: '(' },
          { t: 'lit', v: 'null' },
          { t: 'op', v: ' → ' },
          { t: 'var', v: 's' },
          { t: 'op', v: ')' }
        ]
      },
      {
        text: `while not found and not ${cont}.isEmpty():`,
        indent: 2,
        tokens: [
          { t: 'kw', v: 'while not ' },
          { t: 'var', v: 'found' },
          { t: 'kw', v: ' and not ' },
          { t: 'var', v: cont },
          { t: 'op', v: '.' },
          { t: 'fn', v: 'isEmpty' },
          { t: 'op', v: '():' }
        ]
      },
      {
        text: `(v → w) ← ${cont}.${popOp}()`,
        indent: 3,
        tokens: [
          { t: 'op', v: '(' },
          { t: 'var', v: 'v' },
          { t: 'op', v: ' → ' },
          { t: 'var', v: 'w' },
          { t: 'op', v: ') ← ' },
          { t: 'var', v: cont },
          { t: 'op', v: '.' },
          { t: 'fn', v: popOp },
          { t: 'op', v: '()' }
        ]
      },
      {
        text: 'if w ∉ parentOf:',
        indent: 3,
        isIfCheck: true,
        tokens: [
          { t: 'kw', v: 'if ' },
          { t: 'var', v: 'w' },
          { t: 'op', v: ' ∉ ' },
          { t: 'var', v: 'parentOf' },
          { t: 'op', v: ':' }
        ]
      },
      {
        text: 'parentOf[w] ← v; unprocessed \\= {w}',
        indent: 4,
        inIfBody: true,
        tokens: [
          { t: 'var', v: 'parentOf' },
          { t: 'op', v: '[' },
          { t: 'var', v: 'w' },
          { t: 'op', v: '] ← ' },
          { t: 'var', v: 'v' },
          { t: 'op', v: '; ' },
          { t: 'var', v: 'unprocessed' },
          { t: 'op', v: ' \\= {' },
          { t: 'var', v: 'w' },
          { t: 'op', v: '}' }
        ]
      },
      {
        text: 'for u ∈ adj(w) \\ {v}:',
        indent: 4,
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
        text: `${cont}.${pushOp}(w → u)`,
        indent: 5,
        inIfBody: true,
        tokens: [
          { t: 'var', v: cont },
          { t: 'op', v: '.' },
          { t: 'fn', v: pushOp },
          { t: 'op', v: '(' },
          { t: 'var', v: 'w' },
          { t: 'op', v: ' → ' },
          { t: 'var', v: 'u' },
          { t: 'op', v: ')' }
        ]
      },
      {
        text: 'else:',
        indent: 3,
        tokens: [
          { t: 'kw', v: 'else' },
          { t: 'op', v: ':' }
        ]
      },
      {
        text: 'found ← true; closing ← (v → w)',
        indent: 4,
        tokens: [
          { t: 'var', v: 'found' },
          { t: 'op', v: ' ← ' },
          { t: 'lit', v: 'true' },
          { t: 'op', v: '; ' },
          { t: 'var', v: 'closing' },
          { t: 'op', v: ' ← (' },
          { t: 'var', v: 'v' },
          { t: 'op', v: ' → ' },
          { t: 'var', v: 'w' },
          { t: 'op', v: ')' }
        ]
      },
      {
        text: 'return found ? extractCycle() : []',
        indent: 1,
        tokens: [
          { t: 'kw', v: 'return ' },
          { t: 'var', v: 'found' },
          { t: 'op', v: ' ? ' },
          { t: 'fn', v: 'extractCycle' },
          { t: 'op', v: '() : ' },
          { t: 'lit', v: '[]' }
        ]
      }
    ];
  }

  function pointToSegDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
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
    const twoComponents = rng() < 0.42;
    const n = twoComponents ? pickInt(6, 8) : pickInt(5, 8);
    const ids = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
    const posById = Object.create(null);
    const nodes = [];

    const groups = [];
    let regions;
    if (twoComponents) {
      const split = Math.floor(n / 2);
      groups.push(ids.slice(0, split));
      groups.push(ids.slice(split));
      regions = [
        { x0: 0.08, x1: 0.44, y0: 0.10, y1: 0.90 },
        { x0: 0.56, x1: 0.92, y0: 0.10, y1: 0.90 }
      ];
    } else {
      groups.push(ids.slice());
      regions = [{ x0: 0.08, x1: 0.92, y0: 0.08, y1: 0.92 }];
    }

    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      const reg = regions[g];
      const cx = (reg.x0 + reg.x1) / 2;
      const cy = (reg.y0 + reg.y1) / 2;
      const rx = (reg.x1 - reg.x0) * 0.43;
      const ry = (reg.y1 - reg.y0) * 0.43;
      const baseAng = -Math.PI / 2 + (rng() - 0.5) * 0.6;
      for (let i = 0; i < grp.length; i++) {
        const ang = baseAng + (i * Math.PI * 2) / grp.length;
        const rad = 0.90 + rng() * 0.12;
        const pt = {
          id: grp[i],
          x: Math.max(0.08, Math.min(0.92, cx + Math.cos(ang) * rx * rad)),
          y: Math.max(0.08, Math.min(0.92, cy + Math.sin(ang) * ry * rad))
        };
        posById[pt.id] = pt;
        nodes.push(pt);
      }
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

    const makeCyclic = rng() < 0.65;
    const cycleGroupIdx = makeCyclic ? (twoComponents && rng() < 0.6 ? 1 : 0) : -1;

    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      if (grp.length <= 1) continue;
      const pairs = [];
      for (let i = 0; i < grp.length; i++) {
        for (let j = i + 1; j < grp.length; j++) {
          pairs.push([grp[i], grp[j]]);
        }
      }
      for (let i = pairs.length - 1; i > 0; i--) {
        const j = pickInt(0, i);
        [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
      }

      const uf = Object.create(null);
      for (const id of grp) uf[id] = id;
      const find = x => (uf[x] === x ? x : (uf[x] = find(uf[x])));
      for (const [u, v] of pairs) {
        if (find(u) !== find(v) && canAdd(u, v)) {
          addEdge(u, v);
          uf[find(u)] = find(v);
        }
      }
      for (const [u, v] of pairs) {
        if (find(u) !== find(v)) {
          addEdge(u, v);
          uf[find(u)] = find(v);
        }
      }

      if (g === cycleGroupIdx && grp.length >= 3) {
        const extraLimit = pickInt(1, 2);
        let added = 0;
        for (const [u, v] of pairs) {
          if (added >= extraLimit) break;
          if (!edgeSet.has(gt.edgeKey(u, v)) && canAdd(u, v)) {
            addEdge(u, v);
            added++;
          }
        }
        if (added === 0) {
          const fallback = pairs.find(([u, v]) => !edgeSet.has(gt.edgeKey(u, v)));
          if (fallback) addEdge(fallback[0], fallback[1]);
        }
      }
    }

    return {
      id: 'random',
      name: `Random (A–${ids[n - 1]})`,
      description: makeCyclic
        ? `Randomly generated planar graph on ${n} vertices containing a cycle.`
        : `Randomly generated planar acyclic graph on ${n} vertices.`,
      defaultSource: 'A',
      nodes: graphLayout ? graphLayout.applyLayoutToNodes(nodes, edges, { aspect: 1.25 }) : nodes,
      edges
    };
  }

  function createEmptyState(presetId = 'stemCycle', source = null, method = 'DFT', customGraph = null) {
    const resolvedId = presetId === 'random' && customGraph ? 'random' : getPreset(presetId).id;
    const graph = resolvedId === 'random' ? cloneGraph(customGraph) : getPreset(resolvedId);
    const verts = gt.getVertexIds(graph);
    const src = source && verts.includes(source) ? source : (graph.defaultSource || verts[0] || null);
    return {
      presetId: resolvedId,
      method: method === 'BFT' ? 'BFT' : 'DFT',
      customGraph: resolvedId === 'random' ? cloneGraph(graph) : null,
      source: src,
      hasRun: false,
      unprocessed: verts.slice(),
      parentOf: {},
      dictOrder: [],
      treeEdges: [],
      cycle: [],
      cycleEdges: [],
      closingEdge: null,
      verdict: null
    };
  }

  function cloneState(st) {
    return {
      presetId: st.presetId,
      method: st.method === 'BFT' ? 'BFT' : 'DFT',
      customGraph: st.customGraph ? cloneGraph(st.customGraph) : null,
      source: st.source ?? null,
      hasRun: Boolean(st.hasRun),
      unprocessed: (st.unprocessed || []).slice(),
      parentOf: { ...(st.parentOf || {}) },
      dictOrder: (st.dictOrder || []).map(([k, v]) => [k, v]),
      treeEdges: (st.treeEdges || []).map(e => [e[0], e[1]]),
      cycle: (st.cycle || []).slice(),
      cycleEdges: (st.cycleEdges || []).map(e => [e[0], e[1]]),
      closingEdge: st.closingEdge ? [st.closingEdge[0], st.closingEdge[1]] : null,
      verdict: st.verdict === true ? true : st.verdict === false ? false : null
    };
  }

  function extractCycleViaLCA(parentOf, closingEdge) {
    const [v, w] = closingEdge;
    const ancV = [];
    const ancVSet = new Set();
    let cur = v;
    while (cur !== null && cur !== undefined) {
      ancV.push(cur);
      ancVSet.add(cur);
      cur = parentOf[cur];
    }

    const ancW = [];
    cur = w;
    while (cur !== null && cur !== undefined) {
      ancW.push(cur);
      if (ancVSet.has(cur)) break;
      cur = parentOf[cur];
    }

    const lca = ancW[ancW.length - 1];
    const vToLca = ancV.slice(0, ancV.indexOf(lca) + 1);
    const vJumps = [];
    for (let i = 0; i < vToLca.length - 1; i++) {
      vJumps.push([vToLca[i], vToLca[i + 1]]);
    }
    const wJumps = [];
    for (let i = 0; i < ancW.length - 1; i++) {
      wJumps.push([ancW[i], ancW[i + 1]]);
    }

    const cycle = [...vToLca.slice().reverse(), ...ancW];
    const cycleEdges = [];
    for (let i = 0; i < cycle.length - 1; i++) {
      cycleEdges.push([cycle[i], cycle[i + 1]]);
    }

    return {
      lca,
      vToLca,
      ancW,
      vJumps,
      wJumps,
      cycle,
      cycleEdges
    };
  }

  class FindCycleModel {
    constructor(initialState) {
      this.state = cloneState(initialState || createEmptyState('stemCycle', 'A', 'DFT'));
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
        unprocessed: (this.state.unprocessed || []).slice(),
        removedFromUnprocessed: [],
        parentOf: { ...(this.state.parentOf || {}) },
        dictOrder: (this.state.dictOrder || []).map(([k, v]) => [k, v]),
        treeEdges: (this.state.treeEdges || []).map(e => [e[0], e[1]]),
        container: [],
        containerAction: null,
        pushedCount: 0,
        currentItem: null,
        candidateEdges: [],
        closingEdge: null,
        currentSeed: null,
        currentVertex: null,
        flashVertex: null,
        newDictKey: null,
        found: false,
        verdict: this.state.verdict,
        extractTrace: null,
        cycle: (this.state.cycle || []).slice(),
        cycleEdges: (this.state.cycleEdges || []).map(e => [e[0], e[1]]),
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
      let defaultMsg = graph.nodes.length
        ? `${graph.name} ready. Choose initial vertex and click Find Cycle.`
        : `${graph.name} ready (0 vertices). Click Find Cycle.`;
      if (this.state.hasRun) {
        defaultMsg = this.state.verdict
          ? `${graph.name}: Cycle extracted → ${this.state.cycle.join(' → ')}.`
          : `${graph.name}: Acyclic (no cycle found).`;
      }
      this.scenes.push(
        this._makeScene({
          found: this.state.verdict === true,
          closingEdge: this.state.closingEdge ? [...this.state.closingEdge] : null,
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
      return this.showCurrent(`Loaded ${graph.name}. All vertices start in unprocessed (green).`);
    }

    generateRandom(rng = Math.random) {
      const custom = buildRandomGraph(rng);
      this.state = createEmptyState('random', custom.defaultSource, this.state.method, custom);
      return this.showCurrent(`Generated ${custom.name} (|V|=${custom.nodes.length}, |E|=${custom.edges.length}).`);
    }

    setMethod(method) {
      const nextMethod = method === 'BFT' ? 'BFT' : 'DFT';
      this.state = createEmptyState(this.state.presetId, this.state.source, nextMethod, this.state.customGraph);
      return this.showCurrent(`Exploration method set to ${nextMethod} (${nextMethod === 'BFT' ? 'Queue' : 'Stack'}).`);
    }

    setSource(source) {
      const graph = getActiveGraph(this.state);
      const verts = gt.getVertexIds(graph);
      if (!verts.includes(source)) return [];
      this.state = createEmptyState(this.state.presetId, source, this.state.method, this.state.customGraph);
      return this.showCurrent(`First candidate vertex set to ${source}. Click Find Cycle to start.`);
    }

    reset() {
      this.state = createEmptyState(this.state.presetId, this.state.source, this.state.method, this.state.customGraph);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(`Reset ${graph.name}. All vertices restored to unprocessed (green).`);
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
      let remaining = verts.slice();
      let found = false;
      let closingEdge = null;
      let parentOf = Object.create(null);
      let dictOrder = [];
      let treeEdges = [];
      let container = [];

      const cloneContainer = () => container.map(item => ({ ...item }));
      const cloneDictOrder = () => dictOrder.map(([k, v]) => [k, v]);
      const cloneTreeEdges = () => treeEdges.map(e => [e[0], e[1]]);

      // Step 0: Initial state
      this.scenes.push(
        this._makeScene({
          unprocessed: remaining.slice(),
          text: `Starting findCycle(G) using ${method} (${isBft ? 'Queue' : 'Stack'}).`,
          pause: false
        })
      );

      // Step 1: unprocessed <- Set(G.vertices())
      this.scenes.push(
        this._makeScene({
          unprocessed: remaining.slice(),
          activeLine: 1,
          text: remaining.length
            ? `Initialize unprocessed set: { ${remaining.join(', ')} }.`
            : 'Initialize unprocessed set: ∅ (empty graph).'
        })
      );

      // Step 2: found <- false; closing <- null
      this.scenes.push(
        this._makeScene({
          unprocessed: remaining.slice(),
          activeLine: 2,
          text: 'Initialize sentinel found ← false and closing ← null.'
        })
      );

      let isFirstSeed = true;
      while (!found && remaining.length > 0) {
        const seed = isFirstSeed && source && remaining.includes(source) ? source : remaining[0];
        isFirstSeed = false;

        // Pick seed s from unprocessed
        this.scenes.push(
          this._makeScene({
            unprocessed: remaining.slice(),
            parentOf: { ...parentOf },
            dictOrder: cloneDictOrder(),
            treeEdges: cloneTreeEdges(),
            currentSeed: seed,
            currentVertex: seed,
            flashVertex: seed,
            activeLine: 4,
            activeLines: [3, 4],
            text: `Pick candidate vertex s = ${seed} ∈ unprocessed.`
          })
        );

        // Reset component spanning tree and push/enqueue (null -> s)
        parentOf = Object.create(null);
        dictOrder = [];
        treeEdges = [];
        container = [{ from: null, to: seed }];

        this.scenes.push(
          this._makeScene({
            unprocessed: remaining.slice(),
            parentOf: {},
            dictOrder: [],
            treeEdges: [],
            container: cloneContainer(),
            containerAction: isBft ? 'enqueue' : 'push',
            pushedCount: 1,
            currentSeed: seed,
            activeLine: 5,
            text: `Reset parentOf ← ∅ and ${pushVerb.toLowerCase()} (null → ${seed}) into ${contName}.`
          })
        );

        while (!found && container.length > 0) {
          const item = isBft ? container.shift() : container.pop();
          const { from, to } = item;
          const pairText = `(${from === null ? 'null' : from} → ${to})`;

          // Pop/Dequeue (v -> w)
          this.scenes.push(
            this._makeScene({
              unprocessed: remaining.slice(),
              parentOf: { ...parentOf },
              dictOrder: cloneDictOrder(),
              treeEdges: cloneTreeEdges(),
              container: cloneContainer(),
              containerAction: isBft ? 'dequeue' : 'pop',
              currentItem: { ...item },
              currentSeed: seed,
              currentVertex: to,
              activeLine: 7,
              activeLines: [6, 7],
              text: `${popVerb} ${pairText} from ${contName}.`
            })
          );

          const unvisited = !Object.prototype.hasOwnProperty.call(parentOf, to);
          if (unvisited) {
            this.scenes.push(
              this._makeScene({
                unprocessed: remaining.slice(),
                parentOf: { ...parentOf },
                dictOrder: cloneDictOrder(),
                treeEdges: cloneTreeEdges(),
                container: cloneContainer(),
                currentItem: { ...item },
                currentSeed: seed,
                currentVertex: to,
                activeLine: 8,
                alreadyVisited: false,
                text: `${to} ∉ parentOf: record parent and mark ${to} visited.`
              })
            );

            parentOf[to] = from;
            dictOrder.push([to, from]);
            remaining = remaining.filter(x => x !== to);
            if (from !== null) treeEdges.push([from, to]);

            this.scenes.push(
              this._makeScene({
                unprocessed: remaining.slice(),
                removedFromUnprocessed: [to],
                parentOf: { ...parentOf },
                dictOrder: cloneDictOrder(),
                treeEdges: cloneTreeEdges(),
                container: cloneContainer(),
                currentItem: { ...item },
                currentSeed: seed,
                currentVertex: to,
                flashVertex: to,
                newDictKey: to,
                activeLine: 9,
                text: `Set parentOf[${to}] ← ${from === null ? 'null' : from} and remove ${to} from unprocessed.`
              })
            );

            const neighbors = (adj[to] || []).filter(u => u !== from);
            if (neighbors.length > 0) {
              const ordered = isBft ? neighbors.slice() : neighbors.slice().reverse();
              for (const u of ordered) container.push({ from: to, to: u });
              const pushedLabel = ordered.map(u => `(${to} → ${u})`).join(', ');
              this.scenes.push(
                this._makeScene({
                  unprocessed: remaining.slice(),
                  parentOf: { ...parentOf },
                  dictOrder: cloneDictOrder(),
                  treeEdges: cloneTreeEdges(),
                  container: cloneContainer(),
                  containerAction: isBft ? 'enqueue' : 'push',
                  pushedCount: ordered.length,
                  currentItem: { ...item },
                  candidateEdges: neighbors.map(u => [to, u]),
                  currentSeed: seed,
                  currentVertex: to,
                  activeLine: 11,
                  activeLines: [10, 11],
                  text: `${pushVerb} ${ordered.length} ${ordered.length === 1 ? 'edge' : 'edges'} skipping parent ${from === null ? 'null' : from}: ${pushedLabel}.`
                })
              );
            } else {
              this.scenes.push(
                this._makeScene({
                  unprocessed: remaining.slice(),
                  parentOf: { ...parentOf },
                  dictOrder: cloneDictOrder(),
                  treeEdges: cloneTreeEdges(),
                  container: cloneContainer(),
                  currentItem: { ...item },
                  currentSeed: seed,
                  currentVertex: to,
                  activeLine: 10,
                  text: `No successors of ${to} other than parent ${from === null ? 'null' : from}.`
                })
              );
            }
          } else {
            // w already in parentOf -> closing edge found!
            this.scenes.push(
              this._makeScene({
                unprocessed: remaining.slice(),
                parentOf: { ...parentOf },
                dictOrder: cloneDictOrder(),
                treeEdges: cloneTreeEdges(),
                container: cloneContainer(),
                currentItem: { ...item },
                currentSeed: seed,
                currentVertex: to,
                activeLine: 8,
                alreadyVisited: true,
                text: `${to} ∈ parentOf: edge (${from} — ${to}) closes a cycle!`
              })
            );

            found = true;
            closingEdge = [from, to];
            this.scenes.push(
              this._makeScene({
                unprocessed: remaining.slice(),
                parentOf: { ...parentOf },
                dictOrder: cloneDictOrder(),
                treeEdges: cloneTreeEdges(),
                container: cloneContainer(),
                currentItem: { ...item },
                closingEdge: [...closingEdge],
                currentSeed: seed,
                currentVertex: to,
                flashVertex: to,
                found: true,
                activeLine: 13,
                activeLines: [12, 13],
                alreadyVisited: true,
                text: `Set sentinel found ← true and closing ← (${from} → ${to}).`
              })
            );
          }
        }

        if (!found) {
          this.scenes.push(
            this._makeScene({
              unprocessed: remaining.slice(),
              parentOf: { ...parentOf },
              dictOrder: cloneDictOrder(),
              treeEdges: cloneTreeEdges(),
              container: [],
              currentSeed: seed,
              activeLine: 6,
              text: `${contName} is empty: component of ${seed} is acyclic.`
            })
          );
        }
      }

      // Outer while loop ends
      this.scenes.push(
        this._makeScene({
          unprocessed: remaining.slice(),
          parentOf: { ...parentOf },
          dictOrder: cloneDictOrder(),
          treeEdges: cloneTreeEdges(),
          container: cloneContainer(),
          closingEdge: closingEdge ? [...closingEdge] : null,
          found,
          activeLine: 3,
          text: found
            ? 'Outer loop exits: cycle found (found = true).'
            : 'Outer loop exits: unprocessed = ∅ (all components checked).'
        })
      );

      let finalCycle = [];
      let finalCycleEdges = [];

      if (found && closingEdge) {
        const ext = extractCycleViaLCA(parentOf, closingEdge);
        finalCycle = ext.cycle;
        finalCycleEdges = ext.cycleEdges;

        const [v, w] = closingEdge;
        // Extraction Step 1: Walk from v up to LCA via parentOf
        this.scenes.push(
          this._makeScene({
            unprocessed: remaining.slice(),
            parentOf: { ...parentOf },
            dictOrder: cloneDictOrder(),
            treeEdges: cloneTreeEdges(),
            container: cloneContainer(),
            closingEdge: [...closingEdge],
            found: true,
            activeLine: 14,
            extractTrace: {
              closingEdge: [...closingEdge],
              lca: ext.lca,
              vBranch: ext.vToLca.slice(),
              wBranch: [],
              dictKeys: ext.vToLca.slice(),
              dictJumps: ext.vJumps.map(j => j.slice()),
              traceEdges: ext.vJumps.map(j => j.slice()),
              complete: false
            },
            text: `extractCycle(): trace ${v} up via parentOf → ${ext.vToLca.join(' → ')} (LCA = ${ext.lca}).`
          })
        );

        // Extraction Step 2 (only if w !== lca, typical in BFT): Walk w up to LCA
        if (ext.wJumps.length > 0) {
          this.scenes.push(
            this._makeScene({
              unprocessed: remaining.slice(),
              parentOf: { ...parentOf },
              dictOrder: cloneDictOrder(),
              treeEdges: cloneTreeEdges(),
              container: cloneContainer(),
              closingEdge: [...closingEdge],
              found: true,
              activeLine: 14,
              extractTrace: {
                closingEdge: [...closingEdge],
                lca: ext.lca,
                vBranch: ext.vToLca.slice(),
                wBranch: ext.ancW.slice(),
                dictKeys: Array.from(new Set([...ext.vToLca, ...ext.ancW])),
                dictJumps: [...ext.vJumps, ...ext.wJumps].map(j => j.slice()),
                traceEdges: [...ext.vJumps, ...ext.wJumps].map(j => j.slice()),
                complete: false
              },
              text: `extractCycle(): trace ${w} up via parentOf → ${ext.ancW.join(' → ')} meeting at LCA ${ext.lca}.`
            })
          );
        }

        // Final Step: Return extracted simple cycle
        this.scenes.push(
          this._makeScene({
            unprocessed: remaining.slice(),
            parentOf: { ...parentOf },
            dictOrder: cloneDictOrder(),
            treeEdges: cloneTreeEdges(),
            container: cloneContainer(),
            closingEdge: [...closingEdge],
            found: true,
            verdict: true,
            cycle: finalCycle.slice(),
            cycleEdges: finalCycleEdges.map(e => e.slice()),
            activeLine: 14,
            completed: true,
            extractTrace: {
              closingEdge: [...closingEdge],
              lca: ext.lca,
              vBranch: ext.vToLca.slice(),
              wBranch: ext.ancW.slice(),
              dictKeys: Array.from(new Set([...ext.vToLca, ...ext.ancW])),
              dictJumps: [...ext.vJumps, ...ext.wJumps].map(j => j.slice()),
              traceEdges: finalCycleEdges.map(e => e.slice()),
              complete: true
            },
            text: `Return extracted simple cycle: ${finalCycle.join(' → ')}.`
          })
        );
      } else {
        this.scenes.push(
          this._makeScene({
            unprocessed: remaining.slice(),
            parentOf: { ...parentOf },
            dictOrder: cloneDictOrder(),
            treeEdges: cloneTreeEdges(),
            container: [],
            found: false,
            verdict: false,
            cycle: [],
            cycleEdges: [],
            activeLine: 14,
            completed: true,
            text: verts.length
              ? `Return []: graph is acyclic (no cycle in ${verts.length} vertices).`
              : 'Return []: empty graph has no cycles.'
          })
        );
      }

      this.state = {
        ...cloneState(this.state),
        hasRun: true,
        unprocessed: remaining.slice(),
        parentOf: { ...parentOf },
        dictOrder: cloneDictOrder(),
        treeEdges: cloneTreeEdges(),
        cycle: finalCycle.slice(),
        cycleEdges: finalCycleEdges.map(e => e.slice()),
        closingEdge: closingEdge ? [...closingEdge] : null,
        verdict: found
      };

      return this.scenes;
    }
  }

  domain.CYCLE_PRESETS = CYCLE_PRESETS;
  domain.getPreset = getPreset;
  domain.getActiveGraph = getActiveGraph;
  domain.getPseudocode = getPseudocode;
  domain.buildRandomGraph = buildRandomGraph;
  domain.extractCycleViaLCA = extractCycleViaLCA;
  domain.createEmptyState = createEmptyState;
  domain.createModel = st => new FindCycleModel(st);
  domain.FindCycleModel = FindCycleModel;
})(globalThis);
