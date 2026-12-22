(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.directedgraph = domains.directedgraph || {});

  const MAX_VERTICES = 12;

  const PRESETS = Object.freeze([
    {
      id: 'sample',
      name: 'Sample (A–E)',
      vertices: ['A', 'B', 'C', 'D', 'E'],
      positions: {
        A: { x: 0.22, y: 0.22 },
        B: { x: 0.56, y: 0.20 },
        C: { x: 0.22, y: 0.74 },
        D: { x: 0.56, y: 0.78 },
        E: { x: 0.85, y: 0.48 }
      },
      edges: [
        ['A', 'B'],
        ['B', 'A'],
        ['A', 'C'],
        ['B', 'C'],
        ['B', 'D'],
        ['C', 'D']
      ]
    },
    {
      id: 'isolated',
      name: 'All Isolated (A–D)',
      vertices: ['A', 'B', 'C', 'D'],
      positions: {
        A: { x: 0.28, y: 0.28 },
        B: { x: 0.72, y: 0.28 },
        C: { x: 0.28, y: 0.72 },
        D: { x: 0.72, y: 0.72 }
      },
      edges: []
    },
    {
      id: 'dag',
      name: 'Cycle & Sink (A–F)',
      vertices: ['A', 'B', 'C', 'D', 'E', 'F'],
      positions: {
        A: { x: 0.20, y: 0.24 },
        B: { x: 0.52, y: 0.16 },
        C: { x: 0.52, y: 0.78 },
        D: { x: 0.20, y: 0.72 },
        E: { x: 0.82, y: 0.28 },
        F: { x: 0.82, y: 0.74 }
      },
      edges: [
        ['A', 'B'],
        ['B', 'C'],
        ['C', 'D'],
        ['D', 'A'],
        ['B', 'E'],
        ['E', 'C']
      ]
    }
  ]);

  function sortVertexIds(list) {
    return list.slice().sort((a, b) => a.localeCompare(b));
  }

  function normalizeVertexLabel(raw) {
    const clean = String(raw ?? '').trim().toUpperCase();
    if (!clean) return null;
    if (!/^[A-Z][A-Z0-9]{0,2}$/.test(clean)) return null;
    return clean;
  }

  function clampNorm(val, min = 0.12, max = 0.88) {
    return Math.max(min, Math.min(max, val));
  }

  function distPointToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-8) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function ccw(ax, ay, bx, by, cx, cy) {
    return (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
  }

  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const d1 = ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy);
    const d2 = ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
    return d1 && d2;
  }

  function listUndirectedPairsFromAdj(vertices, adj) {
    const seen = new Set();
    const pairs = [];
    for (const u of vertices) {
      for (const v of adj[u] || []) {
        if (u === v) continue;
        const key = u < v ? `${u}-${v}` : `${v}-${u}`;
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push([u, v]);
        }
      }
    }
    return pairs;
  }

  function countCrossings(vertices, edges, positions) {
    let crossings = 0;
    for (let i = 0; i < edges.length; i++) {
      const [u1, v1] = edges[i];
      if (u1 === v1) continue;
      const p1 = positions[u1];
      const p2 = positions[v1];
      if (!p1 || !p2) continue;
      for (let j = i + 1; j < edges.length; j++) {
        const [u2, v2] = edges[j];
        if (u2 === v2) continue;
        if (u1 === u2 || u1 === v2 || v1 === u2 || v1 === v2) continue;
        const p3 = positions[u2];
        const p4 = positions[v2];
        if (!p3 || !p4) continue;
        if (segmentsIntersect(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, p4.x, p4.y)) {
          crossings++;
        }
      }
    }
    return crossings;
  }

  function layoutPenalty(vertices, edges, positions) {
    let penalty = countCrossings(vertices, edges, positions) * 100;
    for (let i = 0; i < vertices.length; i++) {
      const pi = positions[vertices[i]];
      for (let j = i + 1; j < vertices.length; j++) {
        const pj = positions[vertices[j]];
        const d = Math.hypot(pi.x - pj.x, pi.y - pj.y);
        if (d < 0.24) penalty += (0.24 - d) * 60;
      }
    }
    for (const [u, v] of edges) {
      if (u === v) continue;
      const pu = positions[u];
      const pv = positions[v];
      for (const w of vertices) {
        if (w === u || w === v) continue;
        const pw = positions[w];
        const sd = distPointToSegment(pw.x, pw.y, pu.x, pu.y, pv.x, pv.y);
        if (sd < 0.13) penalty += (0.13 - sd) * 80;
      }
    }
    return penalty;
  }

  function nextFreePosition(positions, vertices, edges = []) {
    const existing = vertices.map(v => positions[v]).filter(Boolean);
    if (existing.length === 0) return { x: 0.50, y: 0.48 };

    const candidates = [];
    for (let gx = 0; gx < 9; gx++) {
      for (let gy = 0; gy < 9; gy++) {
        candidates.push({
          x: 0.14 + (gx / 8) * 0.72,
          y: 0.16 + (gy / 8) * 0.68
        });
      }
    }
    for (const ring of [
      { cx: 0.50, cy: 0.50, rx: 0.35, ry: 0.34, steps: 12 },
      { cx: 0.50, cy: 0.50, rx: 0.22, ry: 0.22, steps: 8 }
    ]) {
      for (let i = 0; i < ring.steps; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / ring.steps;
        candidates.push({
          x: clampNorm(ring.cx + Math.cos(ang) * ring.rx),
          y: clampNorm(ring.cy + Math.sin(ang) * ring.ry, 0.14, 0.86)
        });
      }
    }

    let best = candidates[0];
    let bestScore = -Infinity;
    for (const c of candidates) {
      let minVertDist = Infinity;
      for (const e of existing) {
        minVertDist = Math.min(minVertDist, Math.hypot(c.x - e.x, c.y - e.y));
      }
      let minEdgeDist = Infinity;
      for (const [u, v] of edges) {
        if (u === v) continue;
        const pu = positions[u];
        const pv = positions[v];
        if (pu && pv) {
          minEdgeDist = Math.min(minEdgeDist, distPointToSegment(c.x, c.y, pu.x, pu.y, pv.x, pv.y));
        }
      }
      const cappedEdgeDist = Math.min(minEdgeDist, 0.22);
      const centerBias = 0.04 * (1 - Math.hypot(c.x - 0.5, c.y - 0.5));
      const score = minVertDist * 2.2 + cappedEdgeDist * 1.4 + centerBias;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  function relaxGraphPositions(vertices, adj, positions, options = {}) {
    if (vertices.length <= 1) return positions;
    const edges = listUndirectedPairsFromAdj(vertices, adj);
    const anchors = {};
    const out = {};
    for (const v of vertices) {
      const p = positions[v] || { x: 0.5, y: 0.5 };
      out[v] = { x: p.x, y: p.y };
      anchors[v] = { x: p.x, y: p.y };
    }

    const iters = options.iterations ?? 70;
    const anchorPull = options.anchorPull ?? 0.0;
    const idealEdge = options.idealEdge ?? 0.34;
    const focusSet = options.focusVertices ? new Set(options.focusVertices) : null;

    for (let iter = 0; iter < iters; iter++) {
      const disp = {};
      for (const v of vertices) disp[v] = { x: 0, y: 0 };

      for (let i = 0; i < vertices.length; i++) {
        const u = vertices[i];
        const pu = out[u];
        for (let j = i + 1; j < vertices.length; j++) {
          const w = vertices[j];
          const pw = out[w];
          let dx = pu.x - pw.x;
          let dy = pu.y - pw.y;
          let d = Math.hypot(dx, dy);
          if (d < 1e-4) {
            dx = 0.01 * ((i % 3) - 1 || 1);
            dy = 0.01 * ((j % 3) - 1 || -1);
            d = Math.hypot(dx, dy);
          }
          const rep = d < 0.28 ? (0.045 / (d * d + 0.008)) : (0.016 / (d * d + 0.02));
          const fx = (dx / d) * rep;
          const fy = (dy / d) * rep;
          disp[u].x += fx;
          disp[u].y += fy;
          disp[w].x -= fx;
          disp[w].y -= fy;
        }
      }

      for (const [u, v] of edges) {
        const pu = out[u];
        const pv = out[v];
        const dx = pv.x - pu.x;
        const dy = pv.y - pu.y;
        const d = Math.hypot(dx, dy) || 1e-4;
        const force = (d - idealEdge) * 0.22;
        const fx = (dx / d) * force;
        const fy = (dy / d) * force;
        disp[u].x += fx;
        disp[u].y += fy;
        disp[v].x -= fx;
        disp[v].y -= fy;
      }

      for (const [u, v] of edges) {
        const pu = out[u];
        const pv = out[v];
        const ex = pv.x - pu.x;
        const ey = pv.y - pu.y;
        const lenSq = ex * ex + ey * ey;
        if (lenSq < 1e-6) continue;
        for (const w of vertices) {
          if (w === u || w === v) continue;
          const pw = out[w];
          const t = Math.max(0.05, Math.min(0.95, ((pw.x - pu.x) * ex + (pw.y - pu.y) * ey) / lenSq));
          const cx = pu.x + t * ex;
          const cy = pu.y + t * ey;
          const dx = pw.x - cx;
          const dy = pw.y - cy;
          const d = Math.hypot(dx, dy);
          if (d < 0.16) {
            const push = (0.16 - d) * 0.65;
            const nx = d > 1e-4 ? dx / d : -ey / Math.sqrt(lenSq);
            const ny = d > 1e-4 ? dy / d : ex / Math.sqrt(lenSq);
            disp[w].x += nx * push;
            disp[w].y += ny * push;
            disp[u].x -= nx * push * 0.25;
            disp[u].y -= ny * push * 0.25;
            disp[v].x -= nx * push * 0.25;
            disp[v].y -= ny * push * 0.25;
          }
        }
      }

      const stepScale = 0.045 * (1 - iter / (iters * 1.4));
      for (const v of vertices) {
        if (anchorPull > 0) {
          const pull = focusSet && focusSet.has(v) ? anchorPull * 0.35 : anchorPull;
          disp[v].x += (anchors[v].x - out[v].x) * pull;
          disp[v].y += (anchors[v].y - out[v].y) * pull;
        }
        const mag = Math.hypot(disp[v].x, disp[v].y);
        if (mag > 1e-5) {
          const capped = Math.min(stepScale, mag * 0.25);
          out[v].x = clampNorm(out[v].x + (disp[v].x / mag) * capped, 0.12, 0.88);
          out[v].y = clampNorm(out[v].y + (disp[v].y / mag) * capped, 0.14, 0.86);
        }
      }
    }

    if (vertices.length <= 10 && countCrossings(vertices, edges, out) > 0) {
      let currentPenalty = layoutPenalty(vertices, edges, out);
      for (let pass = 0; pass < 3; pass++) {
        let improved = false;
        for (let i = 0; i < vertices.length; i++) {
          for (let j = i + 1; j < vertices.length; j++) {
            const a = vertices[i];
            const b = vertices[j];
            if (focusSet && !focusSet.has(a) && !focusSet.has(b)) continue;
            const tmp = out[a];
            out[a] = out[b];
            out[b] = tmp;
            const nextPenalty = layoutPenalty(vertices, edges, out);
            if (nextPenalty + 0.5 < currentPenalty) {
              currentPenalty = nextPenalty;
              improved = true;
            } else {
              out[b] = out[a];
              out[a] = tmp;
            }
          }
        }
        if (!improved) break;
      }
    }

    return out;
  }

  function maybeRefineAfterEdgeAdd(vertices, adj, positions, u, v) {
    if (u === v) return positions;
    const edges = listUndirectedPairsFromAdj(vertices, adj);
    const pu = positions[u];
    const pv = positions[v];
    if (!pu || !pv) return positions;

    let needsNudge = countCrossings(vertices, edges, positions) > 0;
    if (!needsNudge) {
      for (const w of vertices) {
        if (w === u || w === v) continue;
        const pw = positions[w];
        if (distPointToSegment(pw.x, pw.y, pu.x, pu.y, pv.x, pv.y) < 0.115) {
          needsNudge = true;
          break;
        }
      }
    }
    if (!needsNudge) return positions;

    const candidate = relaxGraphPositions(vertices, adj, positions, {
      iterations: 55,
      anchorPull: 0.45,
      focusVertices: [u, v]
    });
    return layoutPenalty(vertices, edges, candidate) < layoutPenalty(vertices, edges, positions) - 0.5
      ? candidate
      : positions;
  }

  function cloneState(st) {
    const adj = {};
    const positions = {};
    const vertices = sortVertexIds(st?.vertices || []);
    for (const v of vertices) {
      adj[v] = sortVertexIds(st.adj?.[v] || []);
      const pos = st.positions?.[v];
      positions[v] = pos ? { x: pos.x, y: pos.y } : { x: 0.5, y: 0.5 };
    }
    return {
      vertices,
      adj,
      positions,
      presetId: st?.presetId || 'sample',
      lastResult: st?.lastResult ? { ...st.lastResult } : null
    };
  }

  function createEmptyState(presetId = 'sample') {
    if (presetId === 'empty') {
      return {
        vertices: [],
        adj: {},
        positions: {},
        presetId: 'empty',
        lastResult: null
      };
    }
    const preset = PRESETS.find(p => p.id === presetId) || PRESETS[0];
    const vertices = sortVertexIds(preset.vertices);
    const adj = {};
    const positions = {};
    for (const v of vertices) {
      adj[v] = [];
      positions[v] = { ...preset.positions[v] };
    }
    for (const [rawU, rawV] of preset.edges) {
      const u = normalizeVertexLabel(rawU);
      const v = normalizeVertexLabel(rawV);
      if (!u || !v || !adj[u] || !adj[v]) continue;
      if (!adj[u].includes(v)) adj[u].push(v);
    }
    for (const v of vertices) {
      adj[v] = sortVertexIds(adj[v]);
    }
    const graphLayout = AlgoStruct.families?.graphLayout;
    const finalPositions = graphLayout
      ? graphLayout.computeGraphLayout(vertices, preset.edges, { aspect: 1.25 })
      : positions;
    return {
      vertices,
      adj,
      positions: finalPositions,
      presetId: preset.id,
      lastResult: null
    };
  }

  function buildRandomState() {
    const count = 5 + Math.floor(Math.random() * 3); // 5..7 vertices
    const vertices = [];
    const adj = {};
    const positions = {};
    for (let i = 0; i < count; i++) {
      const v = String.fromCharCode(65 + i);
      vertices.push(v);
      adj[v] = [];
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / count;
      positions[v] = {
        x: clampNorm(0.50 + Math.cos(ang) * 0.34),
        y: clampNorm(0.50 + Math.sin(ang) * 0.34, 0.14, 0.86)
      };
    }

    // Keep an isolated vertex frequently so ∅ is visible, plus directed arcs & occasional bidirectional pair
    const hasIsolated = Math.random() < 0.7;
    const activeCount = hasIsolated ? count - 1 : count;

    for (let i = 0; i < activeCount; i++) {
      const u = vertices[i];
      const w = vertices[(i + 1) % activeCount];
      if (u !== w && Math.random() < 0.78) {
        if (!adj[u].includes(w)) adj[u].push(w);
        if (Math.random() < 0.28 && !adj[w].includes(u)) {
          adj[w].push(u);
        }
      }
    }
    if (activeCount >= 4 && Math.random() < 0.65) {
      const u = vertices[0];
      const w = vertices[2];
      if (!adj[u].includes(w)) adj[u].push(w);
    }
    for (const v of vertices) adj[v] = sortVertexIds(adj[v]);

    const graphLayout = AlgoStruct.families?.graphLayout;
    const relaxed = graphLayout
      ? graphLayout.computeGraphLayout(vertices, listUndirectedPairsFromAdj(vertices, adj), { aspect: 1.25 })
      : relaxGraphPositions(vertices, adj, positions, { iterations: 110, anchorPull: 0 });
    return {
      vertices,
      adj,
      positions: relaxed,
      presetId: 'random',
      lastResult: null
    };
  }

  function listEdges(state) {
    const edges = [];
    for (const u of state.vertices || []) {
      const succs = state.adj?.[u] || [];
      for (const v of succs) {
        edges.push([u, v]);
      }
    }
    return edges;
  }

  function getPredecessors(state, target) {
    const preds = [];
    for (const u of state.vertices || []) {
      if ((state.adj?.[u] || []).includes(target)) {
        preds.push(u);
      }
    }
    return preds;
  }

  function makeEdgeKey(u, v) {
    return `${u}->${v}`;
  }

  function formatSet(items) {
    if (!items || items.length === 0) return '∅';
    return `{${items.join(', ')}}`;
  }

  function formatDiEdge(u, v) {
    return `(${u} → ${v})`;
  }

  function formatEdgesSet(edges) {
    if (!edges || edges.length === 0) return '∅';
    return `{${edges.map(([u, v]) => formatDiEdge(u, v)).join(', ')}}`;
  }

  function segText(text, role = 'text') {
    return { text: String(text), role };
  }

  function segVertex(v) {
    return { text: String(v), role: 'vertex' };
  }

  function setSegments(items) {
    if (!items || items.length === 0) return [segText('∅', 'muted')];
    const out = [segText('{')];
    items.forEach((v, idx) => {
      out.push(segVertex(v));
      if (idx < items.length - 1) out.push(segText(', '));
    });
    out.push(segText('}'));
    return out;
  }

  function edgeSegments(u, v) {
    return [segText('('), segVertex(u), segText(' → ', 'op'), segVertex(v), segText(')')];
  }

  function edgeSetSegments(edges) {
    if (!edges || edges.length === 0) return [segText('∅', 'muted')];
    const out = [segText('{')];
    edges.forEach(([u, v], idx) => {
      out.push(...edgeSegments(u, v));
      if (idx < edges.length - 1) out.push(segText(', '));
    });
    out.push(segText('}'));
    return out;
  }

  function makeResult(op, text, segments) {
    return { op, text, segments };
  }

  function createModel(initialState) {
    let state = cloneState(initialState || createEmptyState('sample'));
    let recorder = new core.TraceRecorder(null, null, '', 0, { empty: true });

    function resetTrace() {
      recorder = new core.TraceRecorder(null, null, '', 0, { empty: true });
    }

    function pushStep(text, meta = {}, opts = {}) {
      recorder.step(cloneState(state), text, {
        meta: { ...meta },
        pause: opts.pause,
        speed: opts.speed
      });
    }

    function pushTransition(text = '', meta = {}, opts = {}) {
      recorder.transition(cloneState(state), text, {
        meta: { ...meta },
        keepStatus: opts.keepStatus !== undefined ? opts.keepStatus : true,
        speed: opts.speed
      });
    }

    function showCurrent(text) {
      resetTrace();
      pushStep(text || 'Ready.', {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function addVertex(rawV) {
      resetTrace();
      const v = normalizeVertexLabel(rawV);
      if (!v) {
        pushStep('Enter a valid uppercase vertex label (e.g. A..Z).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      if (state.adj[v]) {
        state.lastResult = makeResult('addVertex', `Vertex ${v} already exists in successorsOf`, [
          segText('Vertex '),
          segVertex(v),
          segText(' already exists in successorsOf')
        ]);
        pushStep(`Checking successorsOf.isDefinedAt(${v}): vertex ${v} is already in V.`, {
          keyRoles: { [v]: 'ACTIVE' },
          nodeRoles: { [v]: 'ACTIVE' },
          arrowRoles: { [v]: 'ACTIVE' },
          flashKeys: [v],
          flashNodes: [v]
        });
        pushStep(`Vertex ${v} already exists; the directed graph remains unchanged.`, {});
        return recorder.toSnapshots();
      }

      if (state.vertices.length >= MAX_VERTICES) {
        pushStep(`Capacity limit (${MAX_VERTICES} vertices) reached.`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }

      pushStep(`Checking !successorsOf.isDefinedAt(${v}): vertex ${v} is not in V.`, {});

      const existingEdges = listUndirectedPairsFromAdj(state.vertices, state.adj);
      const nextPos = nextFreePosition(state.positions, state.vertices, existingEdges);
      state.vertices = sortVertexIds([...state.vertices, v]);
      state.adj[v] = [];
      state.positions[v] = nextPos;

      pushTransition(`Preparing dictionary entry for vertex ${v}.`, {
        hiddenVertices: [v]
      });

      state.lastResult = makeResult('addVertex', `Added vertex ${v} → ∅`, [
        segText('Added vertex '),
        segVertex(v),
        segText(' → '),
        segText('∅', 'muted')
      ]);

      pushTransition(`successorsOf.insert(${v}, HashSet.empty()).`, {
        keyRoles: { [v]: 'NEW' },
        setRoles: { [v]: 'NEW' },
        nodeRoles: { [v]: 'NEW' },
        arrowRoles: { [v]: 'NEW' }
      });

      pushStep(`Vertex ${v} inserted with empty successor set ∅.`, {
        keyRoles: { [v]: 'NEW' },
        setRoles: { [v]: 'NEW' },
        nodeRoles: { [v]: 'NEW' },
        arrowRoles: { [v]: 'NEW' }
      });

      pushStep(`Vertex ${v} added (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`, {});
      return recorder.toSnapshots();
    }

    function deleteVertex(rawV) {
      resetTrace();
      const v = normalizeVertexLabel(rawV);
      if (!v) {
        pushStep('Enter a valid uppercase vertex label (e.g. A..Z).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      if (!state.adj[v]) {
        state.lastResult = makeResult('deleteVertex', `Vertex ${v} is not in V`, [
          segText('Vertex '),
          segVertex(v),
          segText(' is not in V')
        ]);
        pushStep(`Vertex ${v} is not in successorsOf; nothing to delete.`, {});
        return recorder.toSnapshots();
      }

      const outgoing = state.adj[v].slice();
      const incomingSources = getPredecessors(state, v).filter(u => u !== v);
      const removedEdgeCount = outgoing.length + incomingSources.length;

      const outgoingEdgeRoles = {};
      const outgoingKeys = [];
      for (const w of outgoing) {
        const ek = makeEdgeKey(v, w);
        outgoingEdgeRoles[ek] = 'DELETE';
        outgoingKeys.push(ek);
      }

      // Step 1: Identify vertex v and its outgoing edges stored in successorsOf[v]
      pushStep(
        outgoing.length > 0
          ? `successorsOf.delete(${v}) will remove ${v} and its outgoing edges ${formatEdgesSet(outgoing.map(w => [v, w]))}.`
          : `Vertex ${v} has no outgoing edges (successorsOf[${v}] = ∅).`,
        {
          keyRoles: { [v]: 'DELETE' },
          setRoles: { [v]: 'DELETE' },
          nodeRoles: { [v]: 'DELETE' },
          arrowRoles: { [v]: 'DELETE' },
          edgeRoles: outgoingEdgeRoles
        }
      );

      // Step 2: Cross out key v, its successor set, and outgoing directed arcs
      const crossStepMeta = {
        keyRoles: { [v]: 'DELETE' },
        setRoles: { [v]: 'DELETE' },
        nodeRoles: { [v]: 'DELETE' },
        arrowRoles: { [v]: 'DELETE' },
        edgeRoles: outgoingEdgeRoles,
        crossKeys: [v],
        crossSets: [v],
        crossEdges: outgoingKeys
      };
      if (incomingSources.length === 0) {
        crossStepMeta.crossNodes = [v];
      }
      pushStep(`Removing entry ${v} from successorsOf dictionary.`, crossStepMeta);

      // If no incoming edges exist, complete vertex deletion directly
      if (incomingSources.length === 0) {
        delete state.adj[v];
        delete state.positions[v];
        state.vertices = state.vertices.filter(x => x !== v);
        state.lastResult = makeResult(
          'deleteVertex',
          `Removed vertex ${v}${removedEdgeCount ? ` and ${removedEdgeCount} directed edge(s)` : ''}`,
          [
            segText('Removed vertex '),
            segVertex(v),
            ...(removedEdgeCount ? [segText(` and ${removedEdgeCount} directed edge(s)`)] : [])
          ]
        );
        pushTransition(`Closing dictionary slot for ${v}.`, {});
        pushStep(
          `Vertex ${v} deleted (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`,
          {}
        );
        return recorder.toSnapshots();
      }

      // Otherwise remove v's dictionary row and outgoing arcs first (matching Java successorsOf.delete(v)),
      // keeping node v visible on the graph canvas until incoming arcs u -> v are stripped from successorsOf.values()
      state.adj[v] = [];
      pushTransition(`Entry ${v} removed from successorsOf; cleaning incoming edges to ${v}.`, {
        dictRemoved: [v],
        nodeRoles: { [v]: 'DELETE' }
      });

      const otherVerts = state.vertices.filter(u => u !== v);
      for (const u of otherVerts) {
        if (!state.adj[u].includes(v)) continue;
        const eKey = makeEdgeKey(u, v);

        pushStep(`Scanning successorsOf.values(): entry ${u} contains incoming edge (${u} → ${v}).`, {
          dictRemoved: [v],
          keyRoles: { [u]: 'ACTIVE' },
          setRoles: { [u]: 'ACTIVE' },
          arrowRoles: { [u]: 'ACTIVE' },
          nodeRoles: { [v]: 'DELETE', [u]: 'ACTIVE' },
          setTokenRoles: { [`${u}:${v}`]: 'DELETE' },
          edgeRoles: { [eKey]: 'DELETE' }
        });

        pushStep(`Calling successors.delete(${v}) for ${u} and deleting incoming edge (${u} → ${v}).`, {
          dictRemoved: [v],
          keyRoles: { [u]: 'ACTIVE' },
          setRoles: { [u]: 'ACTIVE' },
          arrowRoles: { [u]: 'ACTIVE' },
          nodeRoles: { [v]: 'DELETE', [u]: 'ACTIVE' },
          setTokenRoles: { [`${u}:${v}`]: 'DELETE' },
          crossSetTokens: [`${u}:${v}`],
          edgeRoles: { [eKey]: 'DELETE' },
          crossEdges: [eKey]
        });

        state.adj[u] = sortVertexIds(state.adj[u].filter(x => x !== v));

        pushTransition(`Removed ${v} from successorsOf[${u}].`, {
          dictRemoved: [v],
          keyRoles: { [u]: 'MODIFIED' },
          setRoles: { [u]: 'MODIFIED' },
          arrowRoles: { [u]: 'MODIFIED' },
          nodeRoles: { [v]: 'DELETE', [u]: 'MODIFIED' }
        });

        pushStep(`successorsOf[${u}] is now ${formatSet(state.adj[u])}.`, {
          dictRemoved: [v],
          keyRoles: { [u]: 'MODIFIED' },
          setRoles: { [u]: 'MODIFIED' },
          arrowRoles: { [u]: 'MODIFIED' },
          nodeRoles: { [v]: 'DELETE', [u]: 'MODIFIED' }
        });
      }

      pushStep(`All incoming edges removed; removing vertex ${v} from the graph.`, {
        dictRemoved: [v],
        nodeRoles: { [v]: 'DELETE' },
        crossNodes: [v]
      });

      delete state.adj[v];
      delete state.positions[v];
      state.vertices = state.vertices.filter(x => x !== v);
      state.lastResult = makeResult(
        'deleteVertex',
        `Removed vertex ${v} and ${removedEdgeCount} directed edge(s)`,
        [
          segText('Removed vertex '),
          segVertex(v),
          segText(` and ${removedEdgeCount} directed edge(s)`)
        ]
      );

      pushTransition(`Removing vertex ${v} from the graph.`, {});
      pushStep(
        `Vertex ${v} has been deleted (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`,
        {}
      );
      return recorder.toSnapshots();
    }

    function addDiEdge(rawU, rawV) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      const v = normalizeVertexLabel(rawV);
      if (!u || !v) {
        pushStep('Enter valid uppercase labels for source u and destination v.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      // Matches DictionaryDiGraph.addDiEdge: check destination first, then source
      const hasV = Boolean(state.adj[v]);
      const hasU = Boolean(state.adj[u]);
      if (!hasV) {
        const keyRoles = hasU ? { [u]: 'FOUND' } : {};
        state.lastResult = makeResult(
          'addDiEdge',
          `GraphException: destination vertex ${v} is not in the graph`,
          [
            segText('GraphException: destination '),
            segVertex(v),
            segText(' is not in V')
          ]
        );
        pushStep(`Precondition failed: destination vertex ${v} is not in successorsOf.`, {
          keyRoles,
          nodeRoles: keyRoles,
          flashKeys: Object.keys(keyRoles),
          flashNodes: Object.keys(keyRoles)
        });
        pushStep(`Cannot add directed edge (${u} → ${v}) without destination ${v}.`, {});
        return recorder.toSnapshots();
      }

      if (!hasU) {
        state.lastResult = makeResult(
          'addDiEdge',
          `GraphException: source vertex ${u} is not in the graph`,
          [
            segText('GraphException: source '),
            segVertex(u),
            segText(' is not in V')
          ]
        );
        pushStep(`Precondition failed: source vertex ${u} is not in successorsOf.`, {
          keyRoles: { [v]: 'FOUND' },
          nodeRoles: { [v]: 'FOUND' },
          flashKeys: [v],
          flashNodes: [v]
        });
        pushStep(`Cannot add directed edge (${u} → ${v}) without source ${u}.`, {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);
      if (state.adj[u].includes(v)) {
        state.lastResult = makeResult('addDiEdge', `Directed edge (${u} → ${v}) already exists`, [
          segText('Directed edge '),
          ...edgeSegments(u, v),
          segText(' already exists')
        ]);
        pushStep(`Vertex ${v} is already in successorsOf[${u}] = ${formatSet(state.adj[u])}.`, {
          keyRoles: { [u]: 'ACTIVE' },
          setRoles: { [u]: 'ACTIVE' },
          arrowRoles: { [u]: 'ACTIVE' },
          nodeRoles: u === v ? { [u]: 'ACTIVE' } : { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          setTokenRoles: { [`${u}:${v}`]: 'ACTIVE' },
          edgeRoles: { [eKey]: 'ACTIVE' }
        });
        pushStep(`Directed edge (${u} → ${v}) already exists; the graph remains unchanged.`, {});
        return recorder.toSnapshots();
      }

      pushStep(
        u === v
          ? `Vertex ${u} exists in V; adding self-loop (${u} → ${u}) to successorsOf[${u}].`
          : `Both source ${u} and destination ${v} exist in V; adding ${v} to successorsOf[${u}].`,
        {
          keyRoles: u === v ? { [u]: 'FOUND' } : { [u]: 'FOUND', [v]: 'FOUND' },
          nodeRoles: u === v ? { [u]: 'FOUND' } : { [u]: 'FOUND', [v]: 'FOUND' }
        }
      );

      state.adj[u] = sortVertexIds([...state.adj[u], v]);
      state.positions = maybeRefineAfterEdgeAdd(state.vertices, state.adj, state.positions, u, v);
      state.lastResult = makeResult('addDiEdge', `Added directed edge (${u} → ${v})`, [
        segText('Added directed edge '),
        ...edgeSegments(u, v)
      ]);

      pushTransition(`Inserting ${v} into successorsOf[${u}].`, {
        keyRoles: { [u]: 'ACTIVE' },
        setRoles: { [u]: 'ACTIVE' },
        arrowRoles: { [u]: 'ACTIVE' },
        nodeRoles: u === v ? { [u]: 'ACTIVE' } : { [u]: 'ACTIVE', [v]: 'FOUND' },
        hiddenSetTokens: { [u]: [v] },
        hiddenEdges: [eKey]
      });

      pushStep(
        `Added (${u} → ${v}); successorsOf[${u}] = ${formatSet(state.adj[u])}.`,
        {
          keyRoles: { [u]: 'NEW' },
          setRoles: { [u]: 'NEW' },
          arrowRoles: { [u]: 'NEW' },
          nodeRoles: u === v ? { [u]: 'NEW' } : { [u]: 'NEW', [v]: 'NEW' },
          setTokenRoles: { [`${u}:${v}`]: 'NEW' },
          edgeRoles: { [eKey]: 'NEW' }
        }
      );

      pushStep(
        `Directed edge (${u} → ${v}) added (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`,
        {}
      );
      return recorder.toSnapshots();
    }

    function deleteDiEdge(rawU, rawV) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      const v = normalizeVertexLabel(rawV);
      if (!u || !v) {
        pushStep('Enter valid uppercase labels for source u and destination v.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      if (!state.adj[u] || !state.adj[u].includes(v)) {
        const keyRoles = {};
        if (state.adj[u]) keyRoles[u] = 'ACTIVE';
        if (state.adj[v]) keyRoles[v] = 'ACTIVE';
        state.lastResult = makeResult('deleteDiEdge', `Directed edge (${u} → ${v}) does not exist`, [
          segText('Directed edge '),
          ...edgeSegments(u, v),
          segText(' does not exist')
        ]);
        pushStep(`Directed edge (${u} → ${v}) is not present in successorsOf.`, {
          keyRoles,
          nodeRoles: keyRoles
        });
        pushStep('Graph remains unchanged.', {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);
      pushStep(`Looking up successorsOf.valueOf(${u}) = ${formatSet(state.adj[u])}.`, {
        keyRoles: { [u]: 'ACTIVE' },
        setRoles: { [u]: 'ACTIVE' },
        arrowRoles: { [u]: 'ACTIVE' },
        nodeRoles: u === v ? { [u]: 'ACTIVE' } : { [u]: 'ACTIVE', [v]: 'ACTIVE' },
        edgeRoles: { [eKey]: 'ACTIVE' }
      });

      pushStep(`Calling successors.delete(${v}) to remove directed edge (${u} → ${v}).`, {
        keyRoles: { [u]: 'DELETE' },
        setRoles: { [u]: 'DELETE' },
        arrowRoles: { [u]: 'DELETE' },
        nodeRoles: u === v ? { [u]: 'DELETE' } : { [u]: 'DELETE', [v]: 'ACTIVE' },
        setTokenRoles: { [`${u}:${v}`]: 'DELETE' },
        crossSetTokens: [`${u}:${v}`],
        edgeRoles: { [eKey]: 'DELETE' },
        crossEdges: [eKey]
      });

      state.adj[u] = sortVertexIds(state.adj[u].filter(x => x !== v));
      state.lastResult = makeResult('deleteDiEdge', `Removed directed edge (${u} → ${v})`, [
        segText('Removed directed edge '),
        ...edgeSegments(u, v)
      ]);

      pushTransition(`Removing ${v} from successorsOf[${u}].`, {
        keyRoles: { [u]: 'MODIFIED' },
        setRoles: { [u]: 'MODIFIED' },
        arrowRoles: { [u]: 'MODIFIED' },
        nodeRoles: { [u]: 'MODIFIED' }
      });

      pushStep(
        `Directed edge (${u} → ${v}) removed; successorsOf[${u}] = ${formatSet(state.adj[u])}.`,
        {}
      );
      return recorder.toSnapshots();
    }

    function querySuccessors(rawV) {
      resetTrace();
      const v = normalizeVertexLabel(rawV);
      if (!v) {
        pushStep('Enter a valid uppercase vertex label (e.g. A).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (!state.adj[v]) {
        state.lastResult = makeResult('successors', `successors(${v}) → vertex ${v} not found`, [
          segText('successors(', 'op'),
          segVertex(v),
          segText(') → vertex ', 'op'),
          segVertex(v),
          segText(' not found')
        ]);
        pushStep(`GraphException: vertex ${v} is not in the graph.`, {});
        return recorder.toSnapshots();
      }

      const succs = state.adj[v].slice();
      const nodeRoles = { [v]: 'ACTIVE' };
      const edgeRoles = {};
      const setTokenRoles = {};
      for (const w of succs) {
        if (w !== v) nodeRoles[w] = 'FOUND';
        edgeRoles[makeEdgeKey(v, w)] = 'FOUND';
        setTokenRoles[`${v}:${w}`] = 'FOUND';
      }

      pushStep(`Looking up successorsOf.valueOf(${v}) in the dictionary.`, {
        keyRoles: { [v]: 'ACTIVE' },
        setRoles: { [v]: 'ACTIVE' },
        arrowRoles: { [v]: 'ACTIVE' },
        nodeRoles: { [v]: 'ACTIVE' }
      });

      const outText = `successors(${v}) = ${formatSet(succs)}`;
      state.lastResult = makeResult('successors', outText, [
        segText('successors(', 'op'),
        segVertex(v),
        segText(') = ', 'op'),
        ...setSegments(succs)
      ]);
      pushStep(`${outText}.`, {
        keyRoles: { [v]: 'FOUND' },
        setRoles: { [v]: 'FOUND' },
        arrowRoles: { [v]: 'FOUND' },
        setTokenRoles,
        nodeRoles,
        edgeRoles
      });
      return recorder.toSnapshots();
    }

    function queryPredecessors(rawV) {
      resetTrace();
      const v = normalizeVertexLabel(rawV);
      if (!v) {
        pushStep('Enter a valid uppercase vertex label (e.g. A).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (!state.adj[v]) {
        state.lastResult = makeResult('predecessors', `predecessors(${v}) → vertex ${v} not found`, [
          segText('predecessors(', 'op'),
          segVertex(v),
          segText(') → vertex ', 'op'),
          segVertex(v),
          segText(' not found')
        ]);
        pushStep(`GraphException: vertex ${v} is not in the graph.`, {});
        return recorder.toSnapshots();
      }

      const preds = getPredecessors(state, v);
      const outText = `predecessors(${v}) = ${formatSet(preds)}`;
      const finalResult = makeResult('predecessors', outText, [
        segText('predecessors(', 'op'),
        segVertex(v),
        segText(') = ', 'op'),
        ...setSegments(preds)
      ]);

      const acc = [];
      const foundKeyRoles = {};
      const foundNodeRoles = { [v]: 'ACTIVE' };
      const foundEdgeRoles = {};
      const foundTokenRoles = {};

      state.lastResult = makeResult('predecessors', `predecessors(${v}) = ∅`, [
        segText('predecessors(', 'op'),
        segVertex(v),
        segText(') = ', 'op'),
        segText('∅', 'muted')
      ]);

      pushStep(`Initializing empty predecessorsSet = ∅; scanning all entries in successorsOf.`, {
        keyRoles: { [v]: 'ACTIVE' },
        nodeRoles: { [v]: 'ACTIVE' },
        querySet: {
          op: 'predecessors',
          label: `predecessors(${v}) =`,
          items: [],
          activeIndex: -1,
          statusTag: 'Initialize ∅',
          statusSegments: [segText('Initialize '), segText('∅', 'muted')]
        }
      });

      for (const u of state.vertices) {
        const succs = state.adj[u] || [];
        const hasV = succs.includes(v);

        pushStep(`Checking if successorsOf[${u}] = ${formatSet(succs)} contains ${v}.`, {
          keyRoles: { ...foundKeyRoles, [u]: 'ACTIVE' },
          setRoles: { [u]: 'ACTIVE' },
          arrowRoles: { [u]: 'ACTIVE' },
          nodeRoles: { ...foundNodeRoles, [v]: 'ACTIVE', [u]: 'ACTIVE' },
          setTokenRoles: { ...foundTokenRoles },
          edgeRoles: { ...foundEdgeRoles },
          querySet: {
            op: 'predecessors',
            label: `predecessors(${v}) =`,
            items: acc.slice(),
            activeIndex: -1,
            candidate: u,
            statusTag: `Check ${u}`,
            statusSegments: [segText('Check '), segVertex(u)]
          }
        });

        if (hasV) {
          acc.push(u);
          foundKeyRoles[u] = 'FOUND';
          if (u !== v) foundNodeRoles[u] = 'FOUND';
          foundEdgeRoles[makeEdgeKey(u, v)] = 'FOUND';
          foundTokenRoles[`${u}:${v}`] = 'FOUND';
          state.lastResult = makeResult('predecessors', `predecessors(${v}) = ${formatSet(acc)}`, [
            segText('predecessors(', 'op'),
            segVertex(v),
            segText(') = ', 'op'),
            ...setSegments(acc)
          ]);

          pushStep(`Found (${u} → ${v}): added predecessor ${u} → ${formatSet(acc)}.`, {
            keyRoles: { ...foundKeyRoles },
            setRoles: { [u]: 'FOUND' },
            arrowRoles: { [u]: 'FOUND' },
            nodeRoles: { ...foundNodeRoles, [v]: 'ACTIVE' },
            setTokenRoles: { ...foundTokenRoles },
            edgeRoles: { ...foundEdgeRoles },
            querySet: {
              op: 'predecessors',
              label: `predecessors(${v}) =`,
              items: acc.slice(),
              activeIndex: acc.length - 1,
              activeMode: 'NEW',
              candidate: u,
              statusTag: `+ Added ${u}`,
              statusSegments: [segText('+ Added '), segVertex(u)]
            }
          });
        }
      }

      state.lastResult = finalResult;
      pushStep(`${outText} (${preds.length} predecessor${preds.length === 1 ? '' : 's'}).`, {
        keyRoles: foundKeyRoles,
        nodeRoles: foundNodeRoles,
        setTokenRoles: foundTokenRoles,
        edgeRoles: foundEdgeRoles
      });
      return recorder.toSnapshots();
    }

    function queryOutDegree(rawV) {
      resetTrace();
      const v = normalizeVertexLabel(rawV);
      if (!v) {
        pushStep('Enter a valid uppercase vertex label (e.g. A).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (!state.adj[v]) {
        state.lastResult = makeResult('outDegree', `outDegree(${v}) → vertex ${v} not found`, [
          segText('outDegree(', 'op'),
          segVertex(v),
          segText(') → vertex ', 'op'),
          segVertex(v),
          segText(' not found')
        ]);
        pushStep(`GraphException: vertex ${v} is not in the graph.`, {});
        return recorder.toSnapshots();
      }

      const succs = state.adj[v].slice();
      const deg = succs.length;
      const nodeRoles = { [v]: 'ACTIVE' };
      const edgeRoles = {};
      const setTokenRoles = {};
      for (const w of succs) {
        if (w !== v) nodeRoles[w] = 'FOUND';
        edgeRoles[makeEdgeKey(v, w)] = 'FOUND';
        setTokenRoles[`${v}:${w}`] = 'FOUND';
      }

      pushStep(`Looking up successorsOf.valueOf(${v}) to return successors.size().`, {
        keyRoles: { [v]: 'ACTIVE' },
        setRoles: { [v]: 'ACTIVE' },
        arrowRoles: { [v]: 'ACTIVE' },
        nodeRoles: { [v]: 'ACTIVE' }
      });

      const outText = `outDegree(${v}) = ${deg}  (|${formatSet(succs)}| = ${deg})`;
      state.lastResult = makeResult('outDegree', outText, [
        segText('outDegree(', 'op'),
        segVertex(v),
        segText(`) = ${deg}  (|`, 'op'),
        ...setSegments(succs),
        segText(`| = ${deg})`, 'op')
      ]);
      pushStep(`${outText}.`, {
        keyRoles: { [v]: 'FOUND' },
        setRoles: { [v]: 'FOUND' },
        arrowRoles: { [v]: 'FOUND' },
        setTokenRoles,
        nodeRoles,
        edgeRoles
      });
      return recorder.toSnapshots();
    }

    function queryInDegree(rawV) {
      resetTrace();
      const v = normalizeVertexLabel(rawV);
      if (!v) {
        pushStep('Enter a valid uppercase vertex label (e.g. A).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (!state.adj[v]) {
        state.lastResult = makeResult('inDegree', `inDegree(${v}) → vertex ${v} not found`, [
          segText('inDegree(', 'op'),
          segVertex(v),
          segText(') → vertex ', 'op'),
          segVertex(v),
          segText(' not found')
        ]);
        pushStep(`GraphException: vertex ${v} is not in the graph.`, {});
        return recorder.toSnapshots();
      }

      const preds = getPredecessors(state, v);
      const outText = `inDegree(${v}) = ${preds.length}  (|${formatSet(preds)}| = ${preds.length})`;
      const finalResult = makeResult('inDegree', outText, [
        segText('inDegree(', 'op'),
        segVertex(v),
        segText(`) = ${preds.length}  (|`, 'op'),
        ...setSegments(preds),
        segText(`| = ${preds.length})`, 'op')
      ]);

      let count = 0;
      const counted = [];
      const foundKeyRoles = {};
      const foundNodeRoles = { [v]: 'ACTIVE' };
      const foundEdgeRoles = {};
      const foundTokenRoles = {};

      state.lastResult = makeResult('inDegree', `inDegree(${v}) = 0`, [
        segText('inDegree(', 'op'),
        segVertex(v),
        segText(') = 0', 'op')
      ]);

      pushStep(`Scanning successorsOf.values() to count sets containing ${v} (count = 0).`, {
        keyRoles: { [v]: 'ACTIVE' },
        nodeRoles: { [v]: 'ACTIVE' },
        querySet: {
          op: 'inDegree',
          label: `inDegree(${v}) =`,
          items: [],
          activeIndex: -1,
          countValue: 0,
          statusTag: 'Count = 0',
          statusSegments: [segText('Count = 0')]
        }
      });

      for (const u of state.vertices) {
        const succs = state.adj[u] || [];
        if (succs.includes(v)) {
          count += 1;
          counted.push(u);
          foundKeyRoles[u] = 'FOUND';
          if (u !== v) foundNodeRoles[u] = 'FOUND';
          foundEdgeRoles[makeEdgeKey(u, v)] = 'FOUND';
          foundTokenRoles[`${u}:${v}`] = 'FOUND';
          state.lastResult = makeResult('inDegree', `inDegree(${v}) = ${count}`, [
            segText('inDegree(', 'op'),
            segVertex(v),
            segText(`) = ${count}`, 'op')
          ]);
          pushStep(`successorsOf[${u}] contains ${v}: incoming (${u} → ${v}), count = ${count}.`, {
            keyRoles: { ...foundKeyRoles, [u]: 'ACTIVE' },
            setRoles: { [u]: 'FOUND' },
            arrowRoles: { [u]: 'FOUND' },
            nodeRoles: { ...foundNodeRoles, [v]: 'ACTIVE' },
            setTokenRoles: { ...foundTokenRoles },
            edgeRoles: { ...foundEdgeRoles },
            querySet: {
              op: 'inDegree',
              label: `inDegree(${v}) =`,
              items: counted.slice(),
              activeIndex: counted.length - 1,
              activeMode: 'NEW',
              candidate: u,
              countValue: count,
              statusTag: `Count = ${count}`,
              statusSegments: [segText(`Count = ${count} (`), segVertex(u), segText(')')]
            }
          });
        } else {
          pushStep(`Checking successorsOf[${u}] = ${formatSet(succs)}: does not contain ${v}.`, {
            keyRoles: { ...foundKeyRoles, [u]: 'ACTIVE' },
            setRoles: { [u]: 'ACTIVE' },
            arrowRoles: { [u]: 'ACTIVE' },
            nodeRoles: { ...foundNodeRoles, [v]: 'ACTIVE', [u]: 'ACTIVE' },
            setTokenRoles: { ...foundTokenRoles },
            edgeRoles: { ...foundEdgeRoles },
            querySet: {
              op: 'inDegree',
              label: `inDegree(${v}) =`,
              items: counted.slice(),
              activeIndex: -1,
              candidate: u,
              countValue: count,
              statusTag: `Skip ${u}`,
              statusSegments: [segText('Skip '), segVertex(u)]
            }
          });
        }
      }

      state.lastResult = finalResult;
      pushStep(`${outText}.`, {
        keyRoles: foundKeyRoles,
        nodeRoles: foundNodeRoles,
        setTokenRoles: foundTokenRoles,
        edgeRoles: foundEdgeRoles
      });
      return recorder.toSnapshots();
    }

    function queryVertices() {
      resetTrace();
      const verts = state.vertices.slice();
      const outText = `vertices() = ${formatSet(verts)}`;
      const finalResult = makeResult('vertices', outText, [
        segText('vertices() = ', 'op'),
        ...setSegments(verts)
      ]);
      if (verts.length === 0) {
        state.lastResult = finalResult;
        pushStep('The directed graph has no vertices: vertices() = ∅.', {});
        return recorder.toSnapshots();
      }

      const acc = [];
      state.lastResult = makeResult('vertices', 'vertices() = ∅', [
        segText('vertices() = ', 'op'),
        segText('∅', 'muted')
      ]);
      pushStep('Initializing HashSet.from(successorsOf.keys()).', {
        querySet: {
          op: 'vertices',
          label: 'vertices() =',
          items: [],
          activeIndex: -1,
          statusTag: 'Initialize ∅',
          statusSegments: [segText('Initialize '), segText('∅', 'muted')]
        }
      });

      const collectedRoles = {};
      for (const v of verts) {
        collectedRoles[v] = 'ACTIVE';
        pushStep(`Reading key ${v} from successorsOf.keys().`, {
          keyRoles: { ...collectedRoles, [v]: 'ACTIVE' },
          nodeRoles: { ...collectedRoles, [v]: 'ACTIVE' },
          querySet: {
            op: 'vertices',
            label: 'vertices() =',
            items: acc.slice(),
            activeIndex: -1,
            candidate: v,
            statusTag: `Vertex ${v}`,
            statusSegments: [segText('Vertex '), segVertex(v)]
          }
        });

        acc.push(v);
        collectedRoles[v] = 'FOUND';
        state.lastResult = makeResult('vertices', `vertices() = ${formatSet(acc)}`, [
          segText('vertices() = ', 'op'),
          ...setSegments(acc)
        ]);
        pushStep(`Vertex ${v} added → ${formatSet(acc)}.`, {
          keyRoles: { ...collectedRoles },
          nodeRoles: { ...collectedRoles },
          querySet: {
            op: 'vertices',
            label: 'vertices() =',
            items: acc.slice(),
            activeIndex: acc.length - 1,
            activeMode: 'NEW',
            statusTag: `+ Added ${v}`,
            statusSegments: [segText('+ Added '), segVertex(v)]
          }
        });
      }

      state.lastResult = finalResult;
      pushStep(`${outText} (${verts.length} vertex${verts.length === 1 ? '' : 'es'}).`, {});
      return recorder.toSnapshots();
    }

    function queryEdges() {
      resetTrace();
      const allEdges = listEdges(state);
      const outText = `edges() = ${formatEdgesSet(allEdges)}`;
      const finalResult = makeResult('edges', outText, [
        segText('edges() = ', 'op'),
        ...edgeSetSegments(allEdges)
      ]);
      if (state.vertices.length === 0 || allEdges.length === 0) {
        state.lastResult = finalResult;
        pushStep('The directed graph has no edges: edges() = ∅.', {});
        return recorder.toSnapshots();
      }

      const accEdges = [];
      const accEdgePairs = [];
      const collectedEdgeRoles = {};

      state.lastResult = makeResult('edges', 'edges() = ∅', [
        segText('edges() = ', 'op'),
        segText('∅', 'muted')
      ]);
      pushStep('Initializing empty edgesSet = HashSet.empty(); iterating successorsOf.entries().', {
        querySet: {
          op: 'edges',
          label: 'edges() =',
          items: [],
          activeIndex: -1,
          statusTag: 'Initialize ∅',
          statusSegments: [segText('Initialize '), segText('∅', 'muted')]
        }
      });

      for (const u of state.vertices) {
        const succs = state.adj[u] || [];
        pushStep(
          succs.length > 0
            ? `Inspecting entry ${u} → ${formatSet(succs)} in successorsOf.`
            : `Vertex ${u} has no outgoing edges (successorsOf[${u}] = ∅).`,
          {
            keyRoles: { [u]: 'ACTIVE' },
            setRoles: { [u]: 'ACTIVE' },
            arrowRoles: { [u]: 'ACTIVE' },
            nodeRoles: { [u]: 'ACTIVE' },
            edgeRoles: { ...collectedEdgeRoles },
            querySet: {
              op: 'edges',
              label: 'edges() =',
              items: accEdges.slice(),
              activeIndex: -1,
              statusTag: `Source ${u}`,
              statusSegments: [segText('Source '), segVertex(u)]
            }
          }
        );

        for (const w of succs) {
          const eKey = makeEdgeKey(u, w);
          const edgeLabel = formatDiEdge(u, w);
          const newIdx = accEdges.length;
          accEdges.push(edgeLabel);
          accEdgePairs.push([u, w]);
          collectedEdgeRoles[eKey] = 'FOUND';

          state.lastResult = makeResult('edges', `edges() = {${accEdges.join(', ')}}`, [
            segText('edges() = ', 'op'),
            ...edgeSetSegments(accEdgePairs)
          ]);

          pushStep(`Inserting DiEdge.of(${u}, ${w}) → {${accEdges.join(', ')}}.`, {
            keyRoles: { [u]: 'ACTIVE' },
            setRoles: { [u]: 'ACTIVE' },
            arrowRoles: { [u]: 'ACTIVE' },
            nodeRoles: u === w ? { [u]: 'FOUND' } : { [u]: 'FOUND', [w]: 'FOUND' },
            setTokenRoles: { [`${u}:${w}`]: 'FOUND' },
            edgeRoles: { ...collectedEdgeRoles },
            querySet: {
              op: 'edges',
              label: 'edges() =',
              items: accEdges.slice(),
              activeIndex: newIdx,
              activeMode: 'NEW',
              candidate: edgeLabel,
              statusTag: `+ Added ${edgeLabel}`,
              statusSegments: [segText('+ Added '), ...edgeSegments(u, w)]
            }
          });
        }
      }

      state.lastResult = finalResult;
      pushStep(`${outText} (${allEdges.length} directed edge${allEdges.length === 1 ? '' : 's'}).`, {});
      return recorder.toSnapshots();
    }

    function queryNumberOfVertices() {
      resetTrace();
      const verts = state.vertices.slice();
      const total = verts.length;
      const outText = `numberOfVertices() = ${total}`;
      const finalResult = makeResult('numberOfVertices', outText, [
        segText('numberOfVertices() = ', 'op'),
        segText(String(total))
      ]);

      if (total === 0) {
        state.lastResult = finalResult;
        pushStep('successorsOf.size() = 0.', {});
        return recorder.toSnapshots();
      }

      let count = 0;
      const countedRoles = {};
      state.lastResult = makeResult('numberOfVertices', 'numberOfVertices() = 0', [
        segText('numberOfVertices() = ', 'op'),
        segText('0')
      ]);

      pushStep('Evaluating successorsOf.size() over the dictionary keys.', {
        querySet: {
          op: 'numVertices',
          label: 'numberOfVertices() =',
          items: [],
          activeIndex: -1,
          countValue: 0,
          statusTag: 'Count = 0',
          statusSegments: [segText('Count = 0')]
        }
      });

      for (const v of verts) {
        count += 1;
        countedRoles[v] = 'FOUND';
        state.lastResult = makeResult('numberOfVertices', `numberOfVertices() = ${count}`, [
          segText('numberOfVertices() = ', 'op'),
          segText(String(count))
        ]);
        pushStep(`Counting key ${v} in successorsOf (size = ${count}).`, {
          keyRoles: { ...countedRoles, [v]: 'ACTIVE' },
          nodeRoles: { ...countedRoles, [v]: 'ACTIVE' },
          querySet: {
            op: 'numVertices',
            label: 'numberOfVertices() =',
            items: verts.slice(0, count),
            activeIndex: count - 1,
            activeMode: 'NEW',
            candidate: v,
            countValue: count,
            statusTag: `Count = ${count}`,
            statusSegments: [segText(`Count = ${count} (`), segVertex(v), segText(')')]
          }
        });
      }

      state.lastResult = finalResult;
      pushStep(`Total number of vertices: numberOfVertices() = ${total}.`, {});
      return recorder.toSnapshots();
    }

    function queryNumberOfEdges() {
      resetTrace();
      const verts = state.vertices.slice();
      const totalEdges = listEdges(state).length;
      const outText = `numberOfEdges() = ${totalEdges}`;
      const finalResult = makeResult('numberOfEdges', outText, [
        segText('numberOfEdges() = ', 'op'),
        segText(String(totalEdges))
      ]);

      if (verts.length === 0) {
        state.lastResult = finalResult;
        pushStep('The directed graph is empty: numberOfEdges() = 0.', {});
        return recorder.toSnapshots();
      }

      let edgeSum = 0;
      const doneRoles = {};
      state.lastResult = makeResult('numberOfEdges', 'numberOfEdges() = 0', [
        segText('numberOfEdges() = ', 'op'),
        segText('0')
      ]);

      pushStep('Summing successors.size() across successorsOf.values() (∑ outDegree(v) = |E|).', {
        querySet: {
          op: 'numEdges',
          label: '∑ outDeg =',
          items: [],
          activeIndex: -1,
          countValue: 0,
          statusTag: 'Sum = 0',
          statusSegments: [segText('Sum = 0')]
        }
      });

      const termList = [];
      for (const v of verts) {
        const deg = (state.adj[v] || []).length;
        edgeSum += deg;
        doneRoles[v] = 'FOUND';
        termList.push(`${v}:${deg}`);
        const edgeRoles = {};
        for (const w of state.adj[v] || []) {
          edgeRoles[makeEdgeKey(v, w)] = 'ACTIVE';
        }
        pushStep(`Vertex ${v} contributes successors.size() = ${deg} (running count = ${edgeSum}).`, {
          keyRoles: { ...doneRoles, [v]: 'ACTIVE' },
          setRoles: { [v]: 'ACTIVE' },
          arrowRoles: { [v]: 'ACTIVE' },
          nodeRoles: { ...doneRoles, [v]: 'ACTIVE' },
          edgeRoles,
          querySet: {
            op: 'numEdges',
            label: '∑ outDeg =',
            items: termList.slice(),
            activeIndex: termList.length - 1,
            activeMode: 'NEW',
            candidate: v,
            statusTag: `Count = ${edgeSum}`,
            statusSegments: [segText(`+ ${deg} from `), segVertex(v), segText(` → ${edgeSum}`)]
          }
        });
      }

      state.lastResult = finalResult;
      pushStep(
        `Each directed edge appears once in its source successor set: numberOfEdges() = ${edgeSum}.`,
        {
          querySet: {
            op: 'numEdges',
            label: 'numberOfEdges() =',
            items: [`∑ = ${edgeSum}`],
            activeIndex: 0,
            activeMode: 'NEW',
            statusTag: `|E| = ${totalEdges}`,
            statusSegments: [segText(`|E| = ${totalEdges}`)]
          }
        }
      );

      pushStep(`Total number of directed edges: numberOfEdges() = ${totalEdges}.`, {});
      return recorder.toSnapshots();
    }

    function selectPreset(presetId) {
      resetTrace();
      state = createEmptyState(presetId);
      const label = PRESETS.find(p => p.id === state.presetId)?.name || state.presetId;
      pushStep(`Loaded preset "${label}".`, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function randomize() {
      resetTrace();
      state = buildRandomState();
      pushStep(
        `Generated random directed graph (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`,
        {},
        { pause: 0 }
      );
      return recorder.toSnapshots();
    }

    function clearGraph() {
      resetTrace();
      state = createEmptyState('empty');
      state.lastResult = makeResult('clear', 'Directed graph cleared (V = ∅, E = ∅)', [
        segText('Directed graph cleared (V = '),
        segText('∅', 'muted'),
        segText(', E = '),
        segText('∅', 'muted'),
        segText(')')
      ]);
      pushStep('Cleared all vertices and directed edges (empty graph).', {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    return {
      getState: () => cloneState(state),
      showCurrent,
      addVertex,
      deleteVertex,
      addDiEdge,
      deleteDiEdge,
      querySuccessors,
      queryPredecessors,
      queryInDegree,
      queryOutDegree,
      queryVertices,
      queryEdges,
      queryNumberOfVertices,
      queryNumberOfEdges,
      selectPreset,
      randomize,
      clearGraph
    };
  }

  domain.MAX_VERTICES = MAX_VERTICES;
  domain.PRESETS = PRESETS;
  domain.normalizeVertexLabel = normalizeVertexLabel;
  domain.createEmptyState = createEmptyState;
  domain.cloneState = cloneState;
  domain.listEdges = listEdges;
  domain.getPredecessors = getPredecessors;
  domain.formatSet = formatSet;
  domain.formatDiEdge = formatDiEdge;
  domain.formatEdgesSet = formatEdgesSet;
  domain.makeEdgeKey = makeEdgeKey;
  domain.countCrossings = countCrossings;
  domain.createModel = createModel;
})(globalThis);
