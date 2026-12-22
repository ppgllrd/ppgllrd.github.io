(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.undirectedgraph = domains.undirectedgraph || {});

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
        ['A', 'C'],
        ['B', 'C'],
        ['B', 'D']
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
      id: 'cycle',
      name: 'Cycle & Isolated (A–F)',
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
        ['B', 'D'],
        ['B', 'E']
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

  function listEdgesFromAdj(vertices, adj) {
    const edges = [];
    for (const u of vertices) {
      for (const v of adj[u] || []) {
        if (u < v) edges.push([u, v]);
      }
    }
    return edges;
  }

  function countCrossings(vertices, edges, positions) {
    let crossings = 0;
    for (let i = 0; i < edges.length; i++) {
      const [u1, v1] = edges[i];
      const p1 = positions[u1];
      const p2 = positions[v1];
      if (!p1 || !p2) continue;
      for (let j = i + 1; j < edges.length; j++) {
        const [u2, v2] = edges[j];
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
    const edges = listEdgesFromAdj(vertices, adj);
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

      // Pairwise node repulsion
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

      // Edge spring attraction/ideal length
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

      // Node-to-non-incident-edge repulsion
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

      // Apply bounded step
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

    // Try swap optimization among connected vertices if crossings still exist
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
    const edges = listEdgesFromAdj(vertices, adj);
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
      if (!u || !v || u === v || !adj[u] || !adj[v]) continue;
      if (!adj[u].includes(v)) adj[u].push(v);
      if (!adj[v].includes(u)) adj[v].push(u);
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

    // Build mostly planar / low-crossing random edges, keeping an isolated vertex often so ∅ is demonstrated
    const hasIsolated = Math.random() < 0.75;
    const activeCount = hasIsolated ? count - 1 : count;

    // Connect a backbone cycle/path around the active circle for natural visual structure
    for (let i = 0; i < activeCount; i++) {
      const u = vertices[i];
      const w = vertices[(i + 1) % activeCount];
      if (u !== w && Math.random() < 0.72) {
        adj[u].push(w);
        adj[w].push(u);
      }
    }
    // Add 1 or 2 non-crossing chords at most
    if (activeCount >= 4 && Math.random() < 0.65) {
      const u = vertices[0];
      const w = vertices[2];
      if (!adj[u].includes(w)) {
        adj[u].push(w);
        adj[w].push(u);
      }
    }
    for (const v of vertices) adj[v] = sortVertexIds(adj[v]);

    const graphLayout = AlgoStruct.families?.graphLayout;
    const relaxed = graphLayout
      ? graphLayout.computeGraphLayout(vertices, listEdgesFromAdj(vertices, adj), { aspect: 1.25 })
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
    for (const u of state.vertices) {
      const adjU = state.adj[u] || [];
      for (const v of adjU) {
        if (u < v && (state.adj[v] || []).includes(u)) {
          edges.push([u, v]);
        }
      }
    }
    return edges;
  }

  function formatSet(items) {
    if (!items || items.length === 0) return '∅';
    return `{${items.join(', ')}}`;
  }

  function formatEdgesSet(edges) {
    if (!edges || edges.length === 0) return '∅';
    return `{${edges.map(([u, v]) => `${u} - ${v}`).join(', ')}}`;
  }

  function makeEdgeKey(u, v) {
    return u < v ? `${u}-${v}` : `${v}-${u}`;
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
    return [segVertex(u), segText(' - ', 'op'), segVertex(v)];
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

  function joinVertexListSegments(list) {
    const out = [];
    list.forEach((v, idx) => {
      out.push(segVertex(v));
      if (idx < list.length - 1) out.push(segText(idx === list.length - 2 ? ' and ' : ', '));
    });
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
        state.lastResult = makeResult('addVertex', `Vertex ${v} already exists in V`, [
          segText('Vertex '),
          segVertex(v),
          segText(' already exists in V')
        ]);
        pushStep(`Checking dictionary: vertex ${v} is already in V.`, {
          keyRoles: { [v]: 'ACTIVE' },
          nodeRoles: { [v]: 'ACTIVE' },
          arrowRoles: { [v]: 'ACTIVE' },
          flashKeys: [v],
          flashNodes: [v]
        });
        pushStep(`Vertex ${v} already exists; the graph remains unchanged.`, {});
        return recorder.toSnapshots();
      }

      if (state.vertices.length >= MAX_VERTICES) {
        pushStep(`Capacity limit (${MAX_VERTICES} vertices) reached.`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }

      pushStep(`Checking dictionary: vertex ${v} is not in V.`, {});

      const existingEdges = listEdges(state);
      const nextPos = nextFreePosition(state.positions, state.vertices, existingEdges);
      state.vertices = sortVertexIds([...state.vertices, v]);
      state.adj[v] = [];
      state.positions[v] = nextPos;

      // 1) Open slot smoothly before v appears
      pushTransition(`Preparing dictionary entry for vertex ${v}.`, {
        hiddenVertices: [v]
      });

      // 2) Insert vertex v mapped to ∅
      state.lastResult = makeResult('addVertex', `Added vertex ${v} → ∅`, [
        segText('Added vertex '),
        segVertex(v),
        segText(' → '),
        segText('∅', 'muted')
      ]);

      pushTransition(`Inserting vertex ${v} mapped to ∅.`, {
        keyRoles: { [v]: 'NEW' },
        setRoles: { [v]: 'NEW' },
        nodeRoles: { [v]: 'NEW' },
        arrowRoles: { [v]: 'NEW' }
      });

      pushStep(`Vertex ${v} inserted with empty adjacency set ∅.`, {
        keyRoles: { [v]: 'NEW' },
        setRoles: { [v]: 'NEW' },
        nodeRoles: { [v]: 'NEW' },
        arrowRoles: { [v]: 'NEW' }
      });

      pushStep(`Vertex ${v} added to the graph (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`, {});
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
        pushStep(`Vertex ${v} is not in V; nothing to delete.`, {});
        return recorder.toSnapshots();
      }

      const neighbors = state.adj[v].slice();
      // Step 1: Identify dictionary entry for v (keeping adj(v) fully intact!)
      pushStep(
        neighbors.length > 0
          ? `Vertex ${v} and its incident edges ${formatSet(neighbors)} will be removed.`
          : `Isolated vertex ${v} will be removed from the dictionary.`,
        {
          keyRoles: { [v]: 'DELETE' },
          setRoles: { [v]: 'DELETE' },
          nodeRoles: { [v]: 'DELETE' },
          arrowRoles: { [v]: 'DELETE' }
        }
      );

      // Step 2: For each neighbor w in adj(v), keep state.adj[v] completely intact while cleaning up adj(w)
      for (const w of neighbors) {
        const eKey = makeEdgeKey(v, w);

        // 2a: Inspect neighbor w in adj(v) and locate w's dictionary entry
        pushStep(
          `Inspecting neighbor ${w} of ${v} in the dictionary.`,
          {
            keyRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            setRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            nodeRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            arrowRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            setTokenRoles: { [`${v}:${w}`]: 'ACTIVE' },
            edgeRoles: { [eKey]: 'ACTIVE' }
          }
        );

        // 2b: Identify v inside w's adjacency set
        pushStep(
          `Vertex ${v} will be removed from adj(${w}) = ${formatSet(state.adj[w])}.`,
          {
            keyRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            setRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            nodeRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            arrowRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            setTokenRoles: { [`${v}:${w}`]: 'ACTIVE', [`${w}:${v}`]: 'DELETE' },
            edgeRoles: { [eKey]: 'DELETE' }
          }
        );

        // 2c: Mark v inside adj(w) and incident edge v - w as deleted
        pushStep(
          `Removing vertex ${v} from adj(${w}) and deleting edge ${v} - ${w}.`,
          {
            keyRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            setRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            nodeRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            arrowRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
            setTokenRoles: { [`${v}:${w}`]: 'ACTIVE', [`${w}:${v}`]: 'DELETE' },
            crossSetTokens: [`${w}:${v}`],
            edgeRoles: { [eKey]: 'DELETE' },
            crossEdges: [eKey]
          }
        );

        // 2d: Remove v from adj(w) ONLY (adj(v) stays unchanged)
        state.adj[w] = sortVertexIds((state.adj[w] || []).filter(x => x !== v));

        pushTransition(`Vertex ${v} removed from adj(${w}).`, {
          keyRoles: { [v]: 'DELETE', [w]: 'MODIFIED' },
          setRoles: { [v]: 'DELETE', [w]: 'MODIFIED' },
          nodeRoles: { [v]: 'DELETE', [w]: 'MODIFIED' },
          arrowRoles: { [v]: 'DELETE', [w]: 'MODIFIED' },
          setTokenRoles: { [`${v}:${w}`]: 'ACTIVE' }
        });

        pushStep(
          `Vertex ${v} removed from adj(${w}); adj(${w}) is now ${formatSet(state.adj[w])}${state.adj[w].length === 0 ? ' (isolated)' : ''}.`,
          {
            keyRoles: { [v]: 'DELETE', [w]: 'MODIFIED' },
            setRoles: { [v]: 'DELETE', [w]: 'MODIFIED' },
            nodeRoles: { [v]: 'DELETE', [w]: 'MODIFIED' },
            arrowRoles: { [v]: 'DELETE', [w]: 'MODIFIED' }
          }
        );
      }

      // Step 3a: All incident edges removed; mark vertex v and its dictionary entry for deletion
      pushStep(
        `All incident edges removed; vertex ${v} and its dictionary entry will be deleted.`,
        {
          keyRoles: { [v]: 'DELETE' },
          setRoles: { [v]: 'DELETE' },
          nodeRoles: { [v]: 'DELETE' },
          arrowRoles: { [v]: 'DELETE' },
          crossKeys: [v],
          crossSets: [v],
          crossNodes: [v]
        }
      );

      // Step 3b: Remove key v and smoothly close the row gap
      delete state.adj[v];
      delete state.positions[v];
      state.vertices = state.vertices.filter(x => x !== v);
      state.lastResult = makeResult(
        'deleteVertex',
        `Removed vertex ${v}${neighbors.length ? ` and ${neighbors.length} incident edge(s)` : ''}`,
        [
          segText('Removed vertex '),
          segVertex(v),
          ...(neighbors.length ? [segText(` and ${neighbors.length} incident edge(s)`)] : [])
        ]
      );

      pushTransition(`Removing vertex ${v} from the dictionary.`, {});
      pushStep(
        `Vertex ${v} has been deleted from the graph (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`,
        {}
      );
      return recorder.toSnapshots();
    }

    function addEdge(rawU, rawV) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      const v = normalizeVertexLabel(rawV);
      if (!u || !v) {
        pushStep('Enter valid uppercase labels for both vertices u and v.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      if (u === v) {
        const keyRoles = state.adj[u] ? { [u]: 'DELETE' } : {};
        state.lastResult = makeResult('addEdge', `Self-loop ${u} - ${v} rejected`, [
          segText('Self-loop '),
          ...edgeSegments(u, v),
          segText(' rejected')
        ]);
        pushStep(`Self-loops are not allowed in a simple undirected graph.`, {
          keyRoles,
          nodeRoles: keyRoles,
          flashNodes: state.adj[u] ? [u] : []
        });
        pushStep(`Edge ${u} - ${v} rejected (vertices must be distinct).`, {});
        return recorder.toSnapshots();
      }

      const hasU = Boolean(state.adj[u]);
      const hasV = Boolean(state.adj[v]);
      if (!hasU || !hasV) {
        const missing = [!hasU ? u : null, !hasV ? v : null].filter(Boolean);
        const keyRoles = {};
        if (hasU) keyRoles[u] = 'FOUND';
        if (hasV) keyRoles[v] = 'FOUND';
        state.lastResult = makeResult(
          'addEdge',
          `Edge ${u} - ${v} rejected: missing ${missing.join(' and ')} in V`,
          [
            segText('Edge '),
            ...edgeSegments(u, v),
            segText(' rejected: missing '),
            ...joinVertexListSegments(missing),
            segText(' in V')
          ]
        );
        pushStep(
          `Precondition failed: ${missing.join(' and ')} must exist in V before adding an edge.`,
          {
            keyRoles,
            nodeRoles: keyRoles,
            flashKeys: Object.keys(keyRoles),
            flashNodes: Object.keys(keyRoles)
          }
        );
        pushStep(`Cannot add edge ${u} - ${v} because ${missing.join(' and ')} is missing from V.`, {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);
      if (state.adj[u].includes(v)) {
        state.lastResult = makeResult('addEdge', `Edge ${u} - ${v} already exists`, [
          segText('Edge '),
          ...edgeSegments(u, v),
          segText(' already exists')
        ]);
        pushStep(`Edge ${u} - ${v} is already present in adj(${u}) and adj(${v}).`, {
          keyRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          setRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          setTokenRoles: { [`${u}:${v}`]: 'ACTIVE', [`${v}:${u}`]: 'ACTIVE' },
          edgeRoles: { [eKey]: 'ACTIVE' }
        });
        pushStep(`Edge ${u} - ${v} already exists; the graph remains unchanged.`, {});
        return recorder.toSnapshots();
      }

      pushStep(`Both vertices ${u} and ${v} exist in V; adding symmetric adjacency entries.`, {
        keyRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        nodeRoles: { [u]: 'FOUND', [v]: 'FOUND' }
      });

      // Step A: Add v to adj(u)
      state.adj[u] = sortVertexIds([...state.adj[u], v]);
      pushTransition(`Adding ${v} to the adjacency set of ${u}.`, {
        keyRoles: { [u]: 'ACTIVE', [v]: 'FOUND' },
        setRoles: { [u]: 'ACTIVE' },
        nodeRoles: { [u]: 'ACTIVE', [v]: 'FOUND' },
        arrowRoles: { [u]: 'ACTIVE' },
        hiddenSetTokens: { [u]: [v] },
        hiddenEdges: [eKey]
      });

      pushStep(`Vertex ${v} added to adj(${u}) = ${formatSet(state.adj[u])}.`, {
        keyRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        setRoles: { [u]: 'NEW' },
        nodeRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        arrowRoles: { [u]: 'NEW' },
        setTokenRoles: { [`${u}:${v}`]: 'NEW' },
        hiddenEdges: [eKey]
      });

      // Step B: Add u to adj(v) and complete undirected edge u - v
      state.adj[v] = sortVertexIds([...state.adj[v], u]);
      state.positions = maybeRefineAfterEdgeAdd(state.vertices, state.adj, state.positions, u, v);
      state.lastResult = makeResult('addEdge', `Added undirected edge ${u} - ${v}`, [
        segText('Added undirected edge '),
        ...edgeSegments(u, v)
      ]);

      pushTransition(`Adding ${u} symmetrically to the adjacency set of ${v}.`, {
        keyRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        setRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        nodeRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        arrowRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        setTokenRoles: { [`${u}:${v}`]: 'NEW' },
        hiddenSetTokens: { [v]: [u] },
        hiddenEdges: [eKey]
      });

      pushStep(`Vertex ${u} added to adj(${v}) = ${formatSet(state.adj[v])}; edge ${u} - ${v} created.`, {
        keyRoles: { [u]: 'NEW', [v]: 'NEW' },
        setRoles: { [u]: 'NEW', [v]: 'NEW' },
        nodeRoles: { [u]: 'NEW', [v]: 'NEW' },
        arrowRoles: { [u]: 'NEW', [v]: 'NEW' },
        setTokenRoles: { [`${u}:${v}`]: 'NEW', [`${v}:${u}`]: 'NEW' },
        edgeRoles: { [eKey]: 'NEW' }
      });

      pushStep(`Edge ${u} - ${v} added to the graph (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`, {});
      return recorder.toSnapshots();
    }

    function deleteEdge(rawU, rawV) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      const v = normalizeVertexLabel(rawV);
      if (!u || !v) {
        pushStep('Enter valid uppercase labels for both vertices u and v.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      if (u === v || !state.adj[u] || !state.adj[v] || !state.adj[u].includes(v)) {
        const keyRoles = {};
        if (state.adj[u]) keyRoles[u] = 'ACTIVE';
        if (state.adj[v]) keyRoles[v] = 'ACTIVE';
        state.lastResult = makeResult('deleteEdge', `Edge ${u} - ${v} does not exist`, [
          segText('Edge '),
          ...edgeSegments(u, v),
          segText(' does not exist')
        ]);
        pushStep(`Edge ${u} - ${v} does not exist in the graph.`, {
          keyRoles,
          nodeRoles: keyRoles
        });
        pushStep(`Graph remains unchanged.`, {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);

      // Step 1: Verify edge u - v exists
      pushStep(`Locating edge ${u} - ${v} for removal.`, {
        keyRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
        nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
        edgeRoles: { [eKey]: 'ACTIVE' }
      });

      // Step 2 (First incidence): Mark v inside adj(u) ONLY
      pushStep(`Vertex ${v} will be removed from adj(${u}).`, {
        keyRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        setRoles: { [u]: 'DELETE' },
        nodeRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        arrowRoles: { [u]: 'DELETE' },
        setTokenRoles: { [`${u}:${v}`]: 'DELETE' },
        edgeRoles: { [eKey]: 'DELETE' }
      });

      // Step 3: Confirm removal of v from adj(u) and edge u - v
      pushStep(`Removing ${v} from adj(${u}) and removing edge ${u} - ${v}.`, {
        keyRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        setRoles: { [u]: 'DELETE' },
        nodeRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        arrowRoles: { [u]: 'DELETE' },
        setTokenRoles: { [`${u}:${v}`]: 'DELETE' },
        crossSetTokens: [`${u}:${v}`],
        edgeRoles: { [eKey]: 'DELETE' },
        crossEdges: [eKey]
      });

      // Step 4: Remove v from adj(u) ONLY (u stays in adj(v) until the second phase)
      state.adj[u] = sortVertexIds(state.adj[u].filter(x => x !== v));
      pushTransition(`Removing ${v} from adj(${u}).`, {
        keyRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
        setRoles: { [u]: 'MODIFIED' },
        nodeRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
        arrowRoles: { [u]: 'MODIFIED' }
      });

      pushStep(`Vertex ${v} removed from adj(${u}); adj(${u}) is now ${formatSet(state.adj[u])}.`, {
        keyRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
        setRoles: { [u]: 'MODIFIED' },
        nodeRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
        arrowRoles: { [u]: 'MODIFIED' }
      });

      // Step 5 (Second incidence): Mark u inside adj(v) ONLY
      pushStep(`Vertex ${u} will be removed from adj(${v}).`, {
        keyRoles: { [v]: 'DELETE' },
        setRoles: { [v]: 'DELETE' },
        nodeRoles: { [v]: 'DELETE' },
        arrowRoles: { [v]: 'DELETE' },
        setTokenRoles: { [`${v}:${u}`]: 'DELETE' }
      });

      // Step 6: Confirm removal of u from adj(v)
      pushStep(`Removing ${u} from adj(${v}) to complete edge deletion.`, {
        keyRoles: { [v]: 'DELETE' },
        setRoles: { [v]: 'DELETE' },
        nodeRoles: { [v]: 'DELETE' },
        arrowRoles: { [v]: 'DELETE' },
        setTokenRoles: { [`${v}:${u}`]: 'DELETE' },
        crossSetTokens: [`${v}:${u}`]
      });

      // Step 7: Remove u from adj(v) and settle cleanly
      state.adj[v] = sortVertexIds(state.adj[v].filter(x => x !== u));
      state.lastResult = makeResult(
        'deleteEdge',
        `Removed edge ${u} - ${v}; vertices remain in V`,
        [
          segText('Removed edge '),
          ...edgeSegments(u, v),
          segText('; vertices remain in V')
        ]
      );

      pushTransition(`Removing ${u} from adj(${v}).`, {
        keyRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        setRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        nodeRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        arrowRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' }
      });

      pushStep(
        `Edge ${u} - ${v} has been removed (adj(${u}) = ${formatSet(state.adj[u])}, adj(${v}) = ${formatSet(state.adj[v])}).`,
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
        pushStep(`Vertex ${v} is not in V.`, {});
        return recorder.toSnapshots();
      }

      const adj = state.adj[v].slice();
      const nodeRoles = { [v]: 'ACTIVE' };
      const edgeRoles = {};
      const setTokenRoles = {};
      for (const w of adj) {
        nodeRoles[w] = 'FOUND';
        edgeRoles[makeEdgeKey(v, w)] = 'FOUND';
        setTokenRoles[`${v}:${w}`] = 'FOUND';
      }

      pushStep(`Looking up vertex ${v} in the dictionary to retrieve its adjacency set.`, {
        keyRoles: { [v]: 'ACTIVE' },
        setRoles: { [v]: 'ACTIVE' },
        arrowRoles: { [v]: 'ACTIVE' },
        nodeRoles: { [v]: 'ACTIVE' }
      });

      const outText = `successors(${v}) = ${formatSet(adj)}`;
      state.lastResult = makeResult('successors', outText, [
        segText('successors(', 'op'),
        segVertex(v),
        segText(') = ', 'op'),
        ...setSegments(adj)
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

    function queryDegree(rawV) {
      resetTrace();
      const v = normalizeVertexLabel(rawV);
      if (!v) {
        pushStep('Enter a valid uppercase vertex label (e.g. A).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (!state.adj[v]) {
        state.lastResult = makeResult('degree', `degree(${v}) → vertex ${v} not found`, [
          segText('degree(', 'op'),
          segVertex(v),
          segText(') → vertex ', 'op'),
          segVertex(v),
          segText(' not found')
        ]);
        pushStep(`Vertex ${v} is not in V.`, {});
        return recorder.toSnapshots();
      }

      const adj = state.adj[v].slice();
      const deg = adj.length;
      const nodeRoles = { [v]: 'ACTIVE' };
      const edgeRoles = {};
      const setTokenRoles = {};
      for (const w of adj) {
        nodeRoles[w] = 'FOUND';
        edgeRoles[makeEdgeKey(v, w)] = 'FOUND';
        setTokenRoles[`${v}:${w}`] = 'FOUND';
      }

      pushStep(`Looking up vertex ${v} in the dictionary to determine |adj(${v})|.`, {
        keyRoles: { [v]: 'ACTIVE' },
        setRoles: { [v]: 'ACTIVE' },
        arrowRoles: { [v]: 'ACTIVE' },
        nodeRoles: { [v]: 'ACTIVE' }
      });

      const outText = `degree(${v}) = ${deg}  (|${formatSet(adj)}| = ${deg})`;
      state.lastResult = makeResult('degree', outText, [
        segText('degree(', 'op'),
        segVertex(v),
        segText(`) = ${deg}  (|`, 'op'),
        ...setSegments(adj),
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
        pushStep('The graph has no vertices: vertices() = ∅.', {});
        return recorder.toSnapshots();
      }

      const acc = [];
      state.lastResult = makeResult('vertices', 'vertices() = ∅', [
        segText('vertices() = ', 'op'),
        segText('∅', 'muted')
      ]);
      pushStep('Initializing empty vertex set V = ∅.', {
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
        pushStep(`Reading vertex ${v} from the dictionary keys.`, {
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
        pushStep(`Vertex ${v} added to the result set → ${formatSet(acc)}.`, {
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
        pushStep('The graph has no edges: edges() = ∅.', {});
        return recorder.toSnapshots();
      }

      const accEdges = [];
      const accEdgePairs = [];
      const seenKeys = new Map();
      const collectedEdgeRoles = {};

      state.lastResult = makeResult('edges', 'edges() = ∅', [
        segText('edges() = ', 'op'),
        segText('∅', 'muted')
      ]);
      pushStep('Initializing empty edge set E = ∅.', {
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
        const adj = state.adj[u] || [];
        pushStep(
          adj.length > 0
            ? `Inspecting neighbors of vertex ${u}: ${formatSet(adj)}.`
            : `Vertex ${u} has no neighbors (adj(${u}) = ∅).`,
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
              statusTag: `Vertex ${u}`,
              statusSegments: [segText('Vertex '), segVertex(u)]
            }
          }
        );

        for (const w of adj) {
          const eKey = makeEdgeKey(u, w);
          const pairLabel = `${u} - ${w}`;
          const canonicalPair = u < w ? [u, w] : [w, u];
          const canonicalLabel = `${canonicalPair[0]} - ${canonicalPair[1]}`;
          const alreadyAt = seenKeys.get(eKey);

          pushStep(
            `Forming candidate edge ${pairLabel} from vertex ${u} and neighbor ${w}.`,
            {
              keyRoles: { [u]: 'ACTIVE' },
              setRoles: { [u]: 'ACTIVE' },
              arrowRoles: { [u]: 'ACTIVE' },
              nodeRoles: { [u]: 'ACTIVE', [w]: 'ACTIVE' },
              setTokenRoles: { [`${u}:${w}`]: 'ACTIVE' },
              edgeRoles: { ...collectedEdgeRoles, [eKey]: 'ACTIVE' },
              querySet: {
                op: 'edges',
                label: 'edges() =',
                items: accEdges.slice(),
                activeIndex: -1,
                candidate: pairLabel,
                statusTag: `Edge ${pairLabel}`,
                statusSegments: [segText('Edge '), ...edgeSegments(u, w)]
              }
            }
          );

          if (alreadyAt === undefined) {
            const newIdx = accEdges.length;
            seenKeys.set(eKey, newIdx);
            accEdges.push(canonicalLabel);
            accEdgePairs.push(canonicalPair);
            collectedEdgeRoles[eKey] = 'FOUND';
            state.lastResult = makeResult('edges', `edges() = {${accEdges.join(', ')}}`, [
              segText('edges() = ', 'op'),
              ...edgeSetSegments(accEdgePairs)
            ]);

            pushStep(
              `Edge ${canonicalLabel} added to the edge set → {${accEdges.join(', ')}}.`,
              {
                keyRoles: { [u]: 'ACTIVE' },
                setRoles: { [u]: 'ACTIVE' },
                arrowRoles: { [u]: 'ACTIVE' },
                nodeRoles: { [u]: 'FOUND', [w]: 'FOUND' },
                setTokenRoles: { [`${u}:${w}`]: 'FOUND' },
                edgeRoles: { ...collectedEdgeRoles },
                querySet: {
                  op: 'edges',
                  label: 'edges() =',
                  items: accEdges.slice(),
                  activeIndex: newIdx,
                  activeMode: 'NEW',
                  candidate: canonicalLabel,
                  statusTag: `+ Added ${canonicalLabel}`,
                  statusSegments: [segText('+ Added '), ...edgeSegments(canonicalPair[0], canonicalPair[1])]
                }
              }
            );
          } else {
            pushStep(
              `Edge ${pairLabel} equals ${canonicalLabel}, already in the edge set (symmetric duplicate ignored).`,
              {
                keyRoles: { [u]: 'ACTIVE' },
                setRoles: { [u]: 'ACTIVE' },
                arrowRoles: { [u]: 'ACTIVE' },
                nodeRoles: { [u]: 'ACTIVE', [w]: 'ACTIVE' },
                setTokenRoles: { [`${u}:${w}`]: 'ACTIVE' },
                edgeRoles: { ...collectedEdgeRoles, [eKey]: 'ACTIVE' },
                querySet: {
                  op: 'edges',
                  label: 'edges() =',
                  items: accEdges.slice(),
                  activeIndex: alreadyAt,
                  activeMode: 'MATCH',
                  candidate: pairLabel,
                  statusTag: `= ${canonicalLabel} present`,
                  statusSegments: [
                    segText('= '),
                    ...edgeSegments(canonicalPair[0], canonicalPair[1]),
                    segText(' present')
                  ]
                }
              }
            );
          }
        }
      }

      state.lastResult = finalResult;
      pushStep(`${outText} (${allEdges.length} undirected edge${allEdges.length === 1 ? '' : 's'}).`, {});
      return recorder.toSnapshots();
    }

    function queryNumVertices() {
      resetTrace();
      const verts = state.vertices.slice();
      const total = verts.length;
      const outText = `numVertices() = ${total}`;
      const finalResult = makeResult('numVertices', outText, [
        segText('numVertices() = ', 'op'),
        segText(String(total))
      ]);

      if (total === 0) {
        state.lastResult = finalResult;
        pushStep('The dictionary has no keys: numVertices() = 0.', {});
        return recorder.toSnapshots();
      }

      let count = 0;
      const countedRoles = {};
      state.lastResult = makeResult('numVertices', 'numVertices() = 0', [
        segText('numVertices() = ', 'op'),
        segText('0')
      ]);

      pushStep('Counting the vertices registered in the dictionary (count = 0).', {
        querySet: {
          op: 'numVertices',
          label: 'numVertices() =',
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
        state.lastResult = makeResult('numVertices', `numVertices() = ${count}`, [
          segText('numVertices() = ', 'op'),
          segText(String(count))
        ]);
        pushStep(`Counting vertex ${v} in V (count = ${count}).`, {
          keyRoles: { ...countedRoles, [v]: 'ACTIVE' },
          nodeRoles: { ...countedRoles, [v]: 'ACTIVE' },
          querySet: {
            op: 'numVertices',
            label: 'numVertices() =',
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
      pushStep(`Total number of vertices: numVertices() = ${total}.`, {});
      return recorder.toSnapshots();
    }

    function queryNumEdges() {
      resetTrace();
      const verts = state.vertices.slice();
      const totalEdges = listEdges(state).length;
      const outText = `numEdges() = ${totalEdges}`;
      const finalResult = makeResult('numEdges', outText, [
        segText('numEdges() = ', 'op'),
        segText(String(totalEdges))
      ]);

      if (verts.length === 0) {
        state.lastResult = finalResult;
        pushStep('The graph is empty: numEdges() = 0.', {});
        return recorder.toSnapshots();
      }

      let degreeSum = 0;
      const doneRoles = {};
      state.lastResult = makeResult('numEdges', 'numEdges() = 0', [
        segText('numEdges() = ', 'op'),
        segText('0')
      ]);

      pushStep('Summing adjacency set sizes across all vertices (∑ |adj(v)| = 2|E|).', {
        querySet: {
          op: 'numEdges',
          label: '∑ deg =',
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
        degreeSum += deg;
        doneRoles[v] = 'FOUND';
        termList.push(`${v}:${deg}`);
        const edgeRoles = {};
        for (const w of state.adj[v] || []) {
          edgeRoles[makeEdgeKey(v, w)] = 'ACTIVE';
        }
        pushStep(`Vertex ${v} contributes |adj(${v})| = ${deg} (running sum = ${degreeSum}).`, {
          keyRoles: { ...doneRoles, [v]: 'ACTIVE' },
          setRoles: { [v]: 'ACTIVE' },
          arrowRoles: { [v]: 'ACTIVE' },
          nodeRoles: { ...doneRoles, [v]: 'ACTIVE' },
          edgeRoles,
          querySet: {
            op: 'numEdges',
            label: '∑ deg =',
            items: termList.slice(),
            activeIndex: termList.length - 1,
            activeMode: 'NEW',
            candidate: v,
            statusTag: `Sum = ${degreeSum}`,
            statusSegments: [segText(`+ ${deg} from `), segVertex(v), segText(` → ${degreeSum}`)]
          }
        });
      }

      state.lastResult = finalResult;
      pushStep(
        `Each undirected edge is counted twice in the adjacency sets: numEdges() = ${degreeSum} / 2 = ${totalEdges}.`,
        {
          querySet: {
            op: 'numEdges',
            label: 'numEdges() =',
            items: [`${degreeSum} / 2 = ${totalEdges}`],
            activeIndex: 0,
            activeMode: 'NEW',
            statusTag: `|E| = ${totalEdges}`,
            statusSegments: [segText(`|E| = ${totalEdges}`)]
          }
        }
      );

      pushStep(`Total number of undirected edges: numEdges() = ${totalEdges}.`, {});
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
        `Generated random graph (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`,
        {},
        { pause: 0 }
      );
      return recorder.toSnapshots();
    }

    function clearGraph() {
      resetTrace();
      state = createEmptyState('empty');
      state.lastResult = makeResult('clear', 'Graph cleared (V = ∅, E = ∅)', [
        segText('Graph cleared (V = '),
        segText('∅', 'muted'),
        segText(', E = '),
        segText('∅', 'muted'),
        segText(')')
      ]);
      pushStep('Cleared all vertices and edges (empty graph).', {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    return {
      getState: () => cloneState(state),
      showCurrent,
      addVertex,
      deleteVertex,
      addEdge,
      deleteEdge,
      querySuccessors,
      queryDegree,
      queryVertices,
      queryEdges,
      queryNumVertices,
      queryNumEdges,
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
  domain.formatSet = formatSet;
  domain.formatEdgesSet = formatEdgesSet;
  domain.makeEdgeKey = makeEdgeKey;
  domain.countCrossings = countCrossings;
  domain.createModel = createModel;
})(globalThis);
