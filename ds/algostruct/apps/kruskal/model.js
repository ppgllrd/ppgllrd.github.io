(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.kruskal = domains.kruskal || {});

  const KRUSKAL_PRESETS = [
    {
      id: 'sample',
      name: 'Sample',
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
    for (const p of KRUSKAL_PRESETS) {
      if (p.id === 'sample' || p.id === 'slides' || !p.nodes?.length) continue;
      p.nodes = graphLayout.applyLayoutToNodes(p.nodes, p.edges, { aspect: 1.25 });
    }
  }

  const KRUSKAL_PSEUDOCODE = [
    {
      text: 'procedure Kruskal(G):',
      indent: 0,
      tokens: [
        { t: 'kw', v: 'procedure ' },
        { t: 'fn', v: 'Kruskal' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'G' },
        { t: 'op', v: '):' }
      ]
    },
    {
      text: 'uf ← UnionFind(G.V); mst ← ∅',
      indent: 1,
      tokens: [
        { t: 'var', v: 'uf' },
        { t: 'op', v: ' ← ' },
        { t: 'fn', v: 'UnionFind' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'G.V' },
        { t: 'op', v: '); ' },
        { t: 'var', v: 'mst' },
        { t: 'op', v: ' ← ' },
        { t: 'lit', v: '∅' }
      ]
    },
    {
      text: 'pq ← PriorityQueue(G.E)',
      indent: 1,
      tokens: [
        { t: 'var', v: 'pq' },
        { t: 'op', v: ' ← ' },
        { t: 'fn', v: 'PriorityQueue' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'G.E' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'while |mst| < |V|−1 and not pq.isEmpty():',
      indent: 1,
      tokens: [
        { t: 'kw', v: 'while ' },
        { t: 'op', v: '|' },
        { t: 'var', v: 'mst' },
        { t: 'op', v: '| < |' },
        { t: 'var', v: 'V' },
        { t: 'op', v: '|−1 ' },
        { t: 'kw', v: 'and not ' },
        { t: 'var', v: 'pq' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'isEmpty' },
        { t: 'op', v: '():' }
      ]
    },
    {
      text: '(u, v, w) ← pq.dequeue()',
      indent: 2,
      tokens: [
        { t: 'op', v: '(' },
        { t: 'var', v: 'u' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'w' },
        { t: 'op', v: ') ← ' },
        { t: 'var', v: 'pq' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'dequeue' },
        { t: 'op', v: '()' }
      ]
    },
    {
      text: 'ru ← uf.find(u); rv ← uf.find(v)',
      indent: 2,
      tokens: [
        { t: 'var', v: 'ru' },
        { t: 'op', v: ' ← ' },
        { t: 'var', v: 'uf' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'find' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'u' },
        { t: 'op', v: '); ' },
        { t: 'var', v: 'rv' },
        { t: 'op', v: ' ← ' },
        { t: 'var', v: 'uf' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'find' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'if ru ≠ rv:',
      indent: 2,
      isIfCheck: true,
      tokens: [
        { t: 'kw', v: 'if ' },
        { t: 'var', v: 'ru' },
        { t: 'op', v: ' ≠ ' },
        { t: 'var', v: 'rv' },
        { t: 'op', v: ':' }
      ]
    },
    {
      text: 'mst.add((u, v, w))',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'mst' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'add' },
        { t: 'op', v: '((' },
        { t: 'var', v: 'u' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'v' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'w' },
        { t: 'op', v: '))' }
      ]
    },
    {
      text: 'uf.union(ru, rv)',
      indent: 3,
      inIfBody: true,
      tokens: [
        { t: 'var', v: 'uf' },
        { t: 'op', v: '.' },
        { t: 'fn', v: 'union' },
        { t: 'op', v: '(' },
        { t: 'var', v: 'ru' },
        { t: 'op', v: ', ' },
        { t: 'var', v: 'rv' },
        { t: 'op', v: ')' }
      ]
    },
    {
      text: 'return mst',
      indent: 1,
      tokens: [
        { t: 'kw', v: 'return ' },
        { t: 'var', v: 'mst' }
      ]
    }
  ];

  function getPreset(presetId) {
    return KRUSKAL_PRESETS.find(p => p.id === presetId) || KRUSKAL_PRESETS[0];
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

  function canonicalEdgeKey(u, v) {
    return String(u).localeCompare(String(v)) <= 0 ? `${u}||${v}` : `${v}||${u}`;
  }

  function segmentsCross(a, b, c, d) {
    const ccw = (p1, p2, p3) => (p3.fy - p1.fy) * (p2.fx - p1.fx) - (p2.fy - p1.fy) * (p3.fx - p1.fx);
    const d1 = ccw(a, b, c);
    const d2 = ccw(a, b, d);
    const d3 = ccw(c, d, a);
    const d4 = ccw(c, d, b);
    return ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
           ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6));
  }

  function pointToSegDist(p, a, b) {
    const dx = b.fx - a.fx;
    const dy = b.fy - a.fy;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-9) return Math.hypot(p.fx - a.fx, p.fy - a.fy);
    const t = Math.max(0, Math.min(1, ((p.fx - a.fx) * dx + (p.fy - a.fy) * dy) / lenSq));
    return Math.hypot(p.fx - (a.fx + t * dx), p.fy - (a.fy + t * dy));
  }

  function buildRandomGraph(rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const pickInt = (min, max) => min + Math.floor(rand() * (max - min + 1));
    const disconnected = rand() < 0.28;
    const count = disconnected ? pickInt(6, 7) : pickInt(5, 8);
    const labels = 'ABCDEFGH'.split('').slice(0, count);
    const nodes = [];
    const byId = Object.create(null);

    if (disconnected) {
      const split = Math.floor(count / 2);
      const groups = [labels.slice(0, split), labels.slice(split)];
      const regions = [
        { cx: 0.26, cy: 0.50, rx: 0.16, ry: 0.30 },
        { cx: 0.74, cy: 0.50, rx: 0.16, ry: 0.30 }
      ];
      groups.forEach((grp, gi) => {
        const reg = regions[gi];
        const base = -Math.PI / 2 + (rand() - 0.5) * 0.5;
        grp.forEach((id, i) => {
          const ang = base + (i / grp.length) * Math.PI * 2;
          const pt = {
            id,
            fx: Math.max(0.08, Math.min(0.92, Number((reg.cx + Math.cos(ang) * reg.rx).toFixed(3)))),
            fy: Math.max(0.14, Math.min(0.86, Number((reg.cy + Math.sin(ang) * reg.ry).toFixed(3))))
          };
          nodes.push(pt);
          byId[id] = pt;
        });
      });

      const edges = [];
      const edgeSet = new Set();
      const add = (u, v, w) => {
        const k = canonicalEdgeKey(u, v);
        if (!edgeSet.has(k) && u !== v) {
          edgeSet.add(k);
          edges.push({ u, v, w });
        }
      };
      for (const grp of groups) {
        for (let i = 0; i < grp.length; i++) {
          add(grp[i], grp[(i + 1) % grp.length], pickInt(1, 9));
        }
        if (grp.length >= 4 && rand() < 0.7) {
          add(grp[0], grp[2], pickInt(2, 10));
        }
      }
      return {
        id: 'random',
        name: `Random (${count}V, ${edges.length}E)`,
        nodes: graphLayout ? graphLayout.applyLayoutToNodes(nodes, edges, { aspect: 1.25 }) : nodes,
        edges
      };
    }

    const baseAng = -Math.PI / 2 + (rand() - 0.5) * 0.5;
    labels.forEach((id, idx) => {
      const ang = baseAng + (idx / count) * Math.PI * 2;
      const rad = 0.94 + rand() * 0.08;
      const pt = {
        id,
        fx: Math.max(0.09, Math.min(0.91, Number((0.5 + Math.cos(ang) * 0.39 * rad).toFixed(3)))),
        fy: Math.max(0.13, Math.min(0.87, Number((0.51 + Math.sin(ang) * 0.36 * rad).toFixed(3))))
      };
      nodes.push(pt);
      byId[id] = pt;
    });

    const edges = [];
    const edgeSet = new Set();
    const canAdd = (u, v) => {
      if (u === v) return false;
      const k = canonicalEdgeKey(u, v);
      if (edgeSet.has(k)) return false;
      const pu = byId[u];
      const pv = byId[v];
      for (const e of edges) {
        if (e.u === u || e.u === v || e.v === u || e.v === v) continue;
        if (segmentsCross(pu, pv, byId[e.u], byId[e.v])) return false;
      }
      for (const n of nodes) {
        if (n.id === u || n.id === v) continue;
        if (pointToSegDist(n, pu, pv) < 0.085) return false;
      }
      return true;
    };
    const add = (u, v, w) => {
      const k = canonicalEdgeKey(u, v);
      if (!edgeSet.has(k)) {
        edgeSet.add(k);
        edges.push({ u, v, w });
        return true;
      }
      return false;
    };

    // Build perimeter cycle first for clean planar aesthetics
    for (let i = 0; i < count; i++) {
      add(labels[i], labels[(i + 1) % count], pickInt(1, 9));
    }

    // Add 2..4 non-crossing chords
    const chords = [];
    for (let i = 0; i < count; i++) {
      for (let j = i + 2; j < count; j++) {
        if (i === 0 && j === count - 1) continue;
        chords.push([labels[i], labels[j]]);
      }
    }
    for (let i = chords.length - 1; i > 0; i--) {
      const j = pickInt(0, i);
      [chords[i], chords[j]] = [chords[j], chords[i]];
    }

    const extraTarget = Math.min(4, Math.max(2, count - 3));
    let added = 0;
    for (const [u, v] of chords) {
      if (added >= extraTarget) break;
      if (canAdd(u, v)) {
        add(u, v, pickInt(1, 12));
        added++;
      }
    }

    // Occasionally drop one perimeter edge if chords preserve connectivity
    if (added >= 2 && rand() < 0.35) {
      const dropIdx = pickInt(0, count - 1);
      const candEdges = edges.filter((_, k) => k !== dropIdx);
      const adj = Object.create(null);
      labels.forEach(id => { adj[id] = []; });
      candEdges.forEach(e => {
        adj[e.u].push(e.v);
        adj[e.v].push(e.u);
      });
      const seen = new Set([labels[0]]);
      const q = [labels[0]];
      while (q.length) {
        const cur = q.shift();
        for (const nxt of adj[cur]) {
          if (!seen.has(nxt)) {
            seen.add(nxt);
            q.push(nxt);
          }
        }
      }
      if (seen.size === count) edges.splice(dropIdx, 1);
    }

    return {
      id: 'random',
      name: `Random (${count}V, ${edges.length}E)`,
      nodes: graphLayout ? graphLayout.applyLayoutToNodes(nodes, edges, { aspect: 1.25 }) : nodes,
      edges
    };
  }

  function sortWeightedEdges(edges) {
    return (edges || [])
      .map(e => {
        const u = String(e.u);
        const v = String(e.v);
        const ordered = u.localeCompare(v) <= 0 ? [u, v] : [v, u];
        return {
          id: `${ordered[0]}-${ordered[1]}`,
          u: ordered[0],
          v: ordered[1],
          weight: Number(e.w)
        };
      })
      .sort((a, b) => {
        if (a.weight !== b.weight) return a.weight - b.weight;
        const cu = a.u.localeCompare(b.u);
        if (cu !== 0) return cu;
        return a.v.localeCompare(b.v);
      });
  }

  function createInitialUnionFind(verts) {
    const parent = Object.create(null);
    const size = Object.create(null);
    for (const v of verts) {
      parent[v] = v;
      size[v] = 1;
    }
    return { parent, size };
  }

  function findWithPath(parent, x) {
    const path = [x];
    let cur = x;
    const guard = new Set([x]);
    while (parent[cur] !== cur) {
      cur = parent[cur];
      if (guard.has(cur)) break;
      guard.add(cur);
      path.push(cur);
    }
    return { root: cur, path };
  }

  function computeComponents(verts, parent) {
    const groups = new Map();
    for (const v of verts) {
      const { root } = findWithPath(parent, v);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(v);
    }
    const list = [];
    for (const [root, members] of groups.entries()) {
      list.push({
        root,
        members: members.slice().sort((a, b) => a.localeCompare(b))
      });
    }
    list.sort((a, b) => a.root.localeCompare(b.root));
    return list;
  }

  function createEmptyState(presetId, unionMode = 'size', customGraph = null) {
    const graph = customGraph ? cloneGraph(customGraph) : cloneGraph(getPreset(presetId || 'sample'));
    const verts = getVertexIds(graph).slice().sort((a, b) => a.localeCompare(b));
    const uf = createInitialUnionFind(verts);
    return {
      presetId: customGraph ? 'random' : graph.id,
      customGraph: customGraph ? graph : null,
      unionMode: unionMode === 'alpha' ? 'alpha' : 'size',
      hasRun: false,
      vertices: verts,
      parent: { ...uf.parent },
      sizes: { ...uf.size },
      mstEdges: [],
      rejectedEdges: [],
      totalWeight: 0,
      componentCount: verts.length,
      isForestResult: false
    };
  }

  function cloneState(st) {
    return {
      presetId: st.presetId,
      customGraph: st.customGraph ? cloneGraph(st.customGraph) : null,
      unionMode: st.unionMode === 'alpha' ? 'alpha' : 'size',
      hasRun: Boolean(st.hasRun),
      vertices: (st.vertices || []).slice(),
      parent: { ...(st.parent || {}) },
      sizes: { ...(st.sizes || {}) },
      mstEdges: (st.mstEdges || []).map(e => ({ u: e.u, v: e.v, weight: Number(e.weight) })),
      rejectedEdges: (st.rejectedEdges || []).map(e => ({ u: e.u, v: e.v, weight: Number(e.weight) })),
      totalWeight: Number(st.totalWeight || 0),
      componentCount: Number(st.componentCount ?? (st.vertices || []).length),
      isForestResult: Boolean(st.isForestResult)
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

  class KruskalModel {
    constructor(initialState) {
      this.state = cloneState(initialState || createEmptyState('sample'));
      this.scenes = [];
    }

    getState() {
      return cloneState(this.state);
    }

    _makeScene(overrides) {
      const graph = getActiveGraph(this.state);
      const verts = getVertexIds(graph).slice().sort((a, b) => a.localeCompare(b));
      const parent = overrides?.parent ? { ...overrides.parent } : { ...(this.state.parent || {}) };
      const sizes = overrides?.sizes ? { ...overrides.sizes } : { ...(this.state.sizes || {}) };
      const components = overrides?.components || computeComponents(verts, parent);
      return {
        presetId: this.state.presetId,
        customGraph: this.state.customGraph ? cloneGraph(this.state.customGraph) : null,
        unionMode: this.state.unionMode,
        hasRun: this.state.hasRun,
        vertices: verts,
        pq: [],
        pqAction: null,
        currentEdge: null,
        activeEdge: null,
        findU: null,
        findV: null,
        unionInfo: null,
        accepted: null,
        alreadyConnected: false,
        mstEdges: (this.state.mstEdges || []).map(e => ({ ...e })),
        rejectedEdges: (this.state.rejectedEdges || []).map(e => ({ ...e })),
        totalWeight: this.state.totalWeight,
        parent,
        sizes,
        components,
        componentCount: components.length,
        changedParentKey: null,
        highlightVerts: [],
        flashVerts: [],
        isForestResult: this.state.isForestResult,
        completed: false,
        activeLine: -1,
        activeLines: [],
        text: '',
        pause: true,
        ...(overrides || {})
      };
    }

    showCurrent(statusMsg) {
      this.scenes = [];
      const graph = getActiveGraph(this.state);
      let defaultMsg = `${graph.name} ready (|V|=${graph.nodes.length}, |E|=${graph.edges.length}). Click Run Kruskal.`;
      if (this.state.hasRun) {
        defaultMsg = this.state.isForestResult
          ? `MSF complete (${this.state.componentCount} components): ${this.state.mstEdges.length} edges, total weight ${this.state.totalWeight}.`
          : `MST complete: ${this.state.mstEdges.length} edges, total weight ${this.state.totalWeight}.`;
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
      this.state = createEmptyState(presetId, this.state.unionMode, null);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(`Loaded ${graph.name}. Click Run Kruskal to build the Minimum Spanning Tree.`);
    }

    generateRandom(rng) {
      const custom = buildRandomGraph(rng);
      this.state = createEmptyState('random', this.state.unionMode, custom);
      return this.showCurrent(`Generated ${custom.name}. Click Run Kruskal to run Kruskal's algorithm.`);
    }

    setUnionMode(mode) {
      const next = mode === 'alpha' ? 'alpha' : 'size';
      this.state = createEmptyState(this.state.presetId, next, this.state.customGraph);
      return this.showCurrent(`Union tie-break mode set to ${next === 'alpha' ? 'Alphabetical' : 'By Size'}.`);
    }

    reset() {
      this.state = createEmptyState(this.state.presetId, this.state.unionMode, this.state.customGraph);
      const graph = getActiveGraph(this.state);
      return this.showCurrent(`Reset ${graph.name}. All vertices are separate singleton components.`);
    }

    runKruskal() {
      const graph = getActiveGraph(this.state);
      const verts = getVertexIds(graph).slice().sort((a, b) => a.localeCompare(b));
      const unionMode = this.state.unionMode;
      const targetEdges = Math.max(0, verts.length - 1);

      this.scenes = [];
      this.state = createEmptyState(this.state.presetId, unionMode, this.state.customGraph);

      const parent = createInitialUnionFind(verts).parent;
      const sizes = createInitialUnionFind(verts).size;
      const pq = sortWeightedEdges(graph.edges);
      const mstEdges = [];
      const rejectedEdges = [];
      let totalWeight = 0;

      const clonePq = () => pq.map(it => ({ ...it }));
      const cloneMst = () => mstEdges.map(e => ({ ...e }));
      const cloneRej = () => rejectedEdges.map(e => ({ ...e }));

      // Step 0: Starting state
      this.scenes.push(
        this._makeScene({
          parent: { ...parent },
          sizes: { ...sizes },
          mstEdges: [],
          rejectedEdges: [],
          totalWeight: 0,
          text: `Starting Kruskal(G) on ${graph.name} (|V|=${verts.length}, |E|=${graph.edges.length}).`,
          pause: false
        })
      );

      // Step 1: Initialize Union-Find and empty MST
      this.scenes.push(
        this._makeScene({
          parent: { ...parent },
          sizes: { ...sizes },
          mstEdges: [],
          rejectedEdges: [],
          totalWeight: 0,
          activeLine: 1,
          text: `Initialize Union-Find with ${verts.length} singleton sets and mst ← ∅.`
        })
      );

      // Step 2: Enqueue all edges into min-PQ
      this.scenes.push(
        this._makeScene({
          pq: clonePq(),
          pqAction: 'init',
          parent: { ...parent },
          sizes: { ...sizes },
          mstEdges: [],
          rejectedEdges: [],
          totalWeight: 0,
          activeLine: 2,
          text: `Load all ${pq.length} edges into the min-Priority Queue ordered by weight.`
        })
      );

      while (mstEdges.length < targetEdges && pq.length > 0) {
        const edge = pq.shift();
        const { u, v, weight } = edge;

        // Dequeue minimum edge
        this.scenes.push(
          this._makeScene({
            pq: clonePq(),
            pqAction: 'pop',
            currentEdge: { ...edge },
            activeEdge: [u, v],
            parent: { ...parent },
            sizes: { ...sizes },
            mstEdges: cloneMst(),
            rejectedEdges: cloneRej(),
            totalWeight,
            highlightVerts: [u, v],
            activeLine: 4,
            activeLines: [3, 4],
            text: `Dequeue lightest edge (${u} — ${v}, w=${weight}) from priority queue.`
          })
        );

        // Find roots (with path info)
        const fu = findWithPath(parent, u);
        const fv = findWithPath(parent, v);
        const connected = fu.root === fv.root;

        this.scenes.push(
          this._makeScene({
            pq: clonePq(),
            currentEdge: { ...edge },
            activeEdge: [u, v],
            findU: { vertex: u, root: fu.root, path: fu.path.slice() },
            findV: { vertex: v, root: fv.root, path: fv.path.slice() },
            parent: { ...parent },
            sizes: { ...sizes },
            mstEdges: cloneMst(),
            rejectedEdges: cloneRej(),
            totalWeight,
            highlightVerts: [u, v, fu.root, fv.root],
            activeLine: 5,
            text: `find(${u}) = ${fu.root}, find(${v}) = ${fv.root}.`
          })
        );

        if (!connected) {
          // Check ru != rv -> true
          this.scenes.push(
            this._makeScene({
              pq: clonePq(),
              currentEdge: { ...edge },
              activeEdge: [u, v],
              findU: { vertex: u, root: fu.root, path: fu.path.slice() },
              findV: { vertex: v, root: fv.root, path: fv.path.slice() },
              accepted: true,
              alreadyConnected: false,
              parent: { ...parent },
              sizes: { ...sizes },
              mstEdges: cloneMst(),
              rejectedEdges: cloneRej(),
              totalWeight,
              highlightVerts: [u, v],
              activeLine: 6,
              text: `${fu.root} ≠ ${fv.root}: no cycle created — accept (${u} — ${v}, w=${weight}).`
            })
          );

          // Add edge to MST
          mstEdges.push({ u, v, weight });
          totalWeight += weight;

          this.scenes.push(
            this._makeScene({
              pq: clonePq(),
              currentEdge: { ...edge },
              activeEdge: [u, v],
              findU: { vertex: u, root: fu.root, path: fu.path.slice() },
              findV: { vertex: v, root: fv.root, path: fv.path.slice() },
              accepted: true,
              alreadyConnected: false,
              parent: { ...parent },
              sizes: { ...sizes },
              mstEdges: cloneMst(),
              rejectedEdges: cloneRej(),
              totalWeight,
              highlightVerts: [u, v],
              flashVerts: [u, v],
              activeLine: 7,
              text: `Add (${u} — ${v}, w=${weight}) to MST (totalWeight = ${totalWeight}, edges = ${mstEdges.length}/${targetEdges}).`
            })
          );

          // Union roots (by size or alphabetically)
          let winner = fu.root;
          let loser = fv.root;
          if (unionMode === 'alpha') {
            if (fv.root.localeCompare(fu.root) < 0) {
              winner = fv.root;
              loser = fu.root;
            }
          } else {
            if (sizes[fv.root] > sizes[fu.root]) {
              winner = fv.root;
              loser = fu.root;
            } else if (sizes[fv.root] === sizes[fu.root] && fv.root.localeCompare(fu.root) < 0) {
              winner = fv.root;
              loser = fu.root;
            }
          }

          parent[loser] = winner;
          sizes[winner] = (sizes[winner] || 1) + (sizes[loser] || 1);

          this.scenes.push(
            this._makeScene({
              pq: clonePq(),
              currentEdge: { ...edge },
              activeEdge: [u, v],
              findU: { vertex: u, root: fu.root, path: fu.path.slice() },
              findV: { vertex: v, root: fv.root, path: fv.path.slice() },
              unionInfo: { winner, loser },
              accepted: true,
              alreadyConnected: false,
              parent: { ...parent },
              sizes: { ...sizes },
              mstEdges: cloneMst(),
              rejectedEdges: cloneRej(),
              totalWeight,
              changedParentKey: loser,
              highlightVerts: [winner, loser],
              flashVerts: [winner],
              activeLine: 8,
              text: `union(${fu.root}, ${fv.root}): set parent[${loser}] ← ${winner} (${computeComponents(verts, parent).length} components left).`
            })
          );
        } else {
          // Cycle detected: ru == rv -> discard
          rejectedEdges.push({ u, v, weight });
          this.scenes.push(
            this._makeScene({
              pq: clonePq(),
              currentEdge: { ...edge },
              activeEdge: [u, v],
              findU: { vertex: u, root: fu.root, path: fu.path.slice() },
              findV: { vertex: v, root: fv.root, path: fv.path.slice() },
              accepted: false,
              alreadyConnected: true,
              parent: { ...parent },
              sizes: { ...sizes },
              mstEdges: cloneMst(),
              rejectedEdges: cloneRej(),
              totalWeight,
              highlightVerts: [u, v],
              flashVerts: [u, v],
              activeLine: 6,
              text: `Discard (${u} — ${v}, w=${weight}): both share root ${fu.root} (would form a cycle).`
            })
          );
        }
      }

      const finalComps = computeComponents(verts, parent);
      const isForestResult = finalComps.length > 1;

      // While loop exits
      this.scenes.push(
        this._makeScene({
          pq: clonePq(),
          parent: { ...parent },
          sizes: { ...sizes },
          mstEdges: cloneMst(),
          rejectedEdges: cloneRej(),
          totalWeight,
          isForestResult,
          activeLine: 3,
          text: mstEdges.length >= targetEdges
            ? `Loop stops: |mst| = ${mstEdges.length} = |V| − 1 (all vertices connected).`
            : `Loop stops: priority queue is empty (${finalComps.length} disconnected components).`
        })
      );

      // Final return
      this.scenes.push(
        this._makeScene({
          pq: clonePq(),
          parent: { ...parent },
          sizes: { ...sizes },
          mstEdges: cloneMst(),
          rejectedEdges: cloneRej(),
          totalWeight,
          isForestResult,
          completed: true,
          activeLine: 9,
          text: isForestResult
            ? `Return MSF (${finalComps.length} trees, ${mstEdges.length} edges, total weight = ${totalWeight}).`
            : `Return MST (${mstEdges.length} edges, total weight = ${totalWeight}).`
        })
      );

      this.state = {
        ...cloneState(this.state),
        hasRun: true,
        vertices: verts,
        parent: { ...parent },
        sizes: { ...sizes },
        mstEdges: cloneMst(),
        rejectedEdges: cloneRej(),
        totalWeight,
        componentCount: finalComps.length,
        isForestResult
      };

      return this.scenes;
    }
  }

  domain.KRUSKAL_PRESETS = KRUSKAL_PRESETS;
  domain.KRUSKAL_PSEUDOCODE = KRUSKAL_PSEUDOCODE;
  domain.getPreset = getPreset;
  domain.getActiveGraph = getActiveGraph;
  domain.getVertexIds = getVertexIds;
  domain.canonicalEdgeKey = canonicalEdgeKey;
  domain.buildRandomGraph = buildRandomGraph;
  domain.buildAdjacencySummary = buildAdjacencySummary;
  domain.findWithPath = findWithPath;
  domain.computeComponents = computeComponents;
  domain.createEmptyState = createEmptyState;
  domain.createModel = st => new KruskalModel(st);
  domain.KruskalModel = KruskalModel;
})(globalThis);
