(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.matrixcompactgraph = domains.matrixcompactgraph || {});

  const INITIAL_CAPACITY = 8;
  const MAX_VERTICES = 14;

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
        ['B', 'D'],
        ['B', 'E'],
        ['D', 'E']
        
        
      ]
    },
    {
      id: 'swap',
      name: 'Swap (A–D)',
      vertices: ['A', 'B', 'C', 'D'],
      positions: {
        A: { x: 0.22, y: 0.24 },
        B: { x: 0.74, y: 0.24 },
        C: { x: 0.22, y: 0.76 },
        D: { x: 0.74, y: 0.76 }
      },
      edges: [
        ['A', 'B'],
        ['B', 'C'],
        ['C', 'D'],
        ['A', 'D']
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
    },
    {
      id: 'full',
      name: 'Full Capacity (A–H)',
      vertices: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
      positions: {
        A: { x: 0.36, y: 0.14 },
        B: { x: 0.64, y: 0.14 },
        C: { x: 0.86, y: 0.34 },
        D: { x: 0.86, y: 0.66 },
        E: { x: 0.64, y: 0.86 },
        F: { x: 0.36, y: 0.86 },
        G: { x: 0.14, y: 0.66 },
        H: { x: 0.14, y: 0.34 }
      },
      edges: [
        ['A', 'B'],
        ['B', 'C'],
        ['C', 'D'],
        ['D', 'E'],
        ['E', 'F'],
        ['F', 'G'],
        ['G', 'H'],
        ['H', 'A'],
        ['B', 'E']
      ]
    }
  ]);

  function normalizeVertexLabel(raw) {
    const clean = String(raw ?? '').trim().toUpperCase();
    if (!clean) return null;
    if (!/^[A-Z][A-Z0-9]{0,2}$/.test(clean)) return null;
    return clean;
  }

  function clampNorm(val, min = 0.12, max = 0.88) {
    return Math.max(min, Math.min(max, val));
  }

  function createZeroMatrix(cap) {
    return Array.from({ length: cap }, () => Array(cap).fill(false));
  }

  function cloneMatrix(mat, cap) {
    return Array.from({ length: cap }, (_, i) =>
      Array.from({ length: cap }, (__, j) => Boolean(mat?.[i]?.[j]))
    );
  }

  function makeEdgeKey(u, v) {
    return u < v ? `${u}-${v}` : `${v}-${u}`;
  }

  function makeCellKey(r, c) {
    return `${r}:${c}`;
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

  function listEdges(state) {
    const edges = [];
    const n = state?.numVertices ?? 0;
    const mat = state?.matrix || [];
    const idxToVert = state?.indexToVertex || [];
    for (let i = 0; i < n; i++) {
      const u = idxToVert[i];
      if (!u) continue;
      for (let j = i + 1; j < n; j++) {
        const v = idxToVert[j];
        if (!v) continue;
        if (mat[i]?.[j]) {
          edges.push(u < v ? [u, v] : [v, u]);
        }
      }
    }
    return edges;
  }

  function getActiveVertices(state) {
    const n = state?.numVertices ?? 0;
    const out = [];
    for (let i = 0; i < n; i++) {
      const v = state?.indexToVertex?.[i];
      if (v) out.push(v);
    }
    return out;
  }

  function getNeighborsFromMatrix(state, v) {
    const idx = state?.vertexToIndex?.[v];
    if (idx === undefined || idx === null) return [];
    const n = state?.numVertices ?? 0;
    const out = [];
    for (let j = 0; j < n; j++) {
      if (state.matrix?.[idx]?.[j] && state.indexToVertex?.[j]) {
        out.push(state.indexToVertex[j]);
      }
    }
    return out;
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

  function relaxGraphPositions(vertices, edges, positions, options = {}) {
    if (vertices.length <= 1) return positions;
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
        if (!pu || !pv) continue;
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
        if (!pu || !pv) continue;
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

  function maybeRefineAfterEdgeAdd(state, u, v) {
    const vertices = getActiveVertices(state);
    const edges = listEdges(state);
    const positions = state.positions;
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

    const candidate = relaxGraphPositions(vertices, edges, positions, {
      iterations: 55,
      anchorPull: 0.45,
      focusVertices: [u, v]
    });
    return layoutPenalty(vertices, edges, candidate) < layoutPenalty(vertices, edges, positions) - 0.5
      ? candidate
      : positions;
  }

  function cloneState(st) {
    const cap = Number(st?.capacity) || INITIAL_CAPACITY;
    const indexToVertex = Array(cap).fill(null);
    const vertexToIndex = {};
    const positions = {};

    let count = 0;
    for (let i = 0; i < cap; i++) {
      const v = st?.indexToVertex?.[i] ?? null;
      if (v) {
        indexToVertex[i] = v;
        count = i + 1;
      }
    }
    const numVertices = Number.isInteger(st?.numVertices) ? st.numVertices : count;

    for (const [k, idx] of Object.entries(st?.vertexToIndex || {})) {
      if (idx >= 0 && idx < cap) {
        vertexToIndex[k] = idx;
      }
    }
    for (let i = 0; i < cap; i++) {
      const v = indexToVertex[i];
      if (v && vertexToIndex[v] === undefined) {
        vertexToIndex[v] = i;
      }
    }

    for (const v of Object.keys(vertexToIndex)) {
      const pos = st?.positions?.[v];
      positions[v] = pos ? { x: pos.x, y: pos.y } : { x: 0.5, y: 0.5 };
    }
    for (let i = 0; i < numVertices; i++) {
      const v = indexToVertex[i];
      if (v && !positions[v]) {
        const pos = st?.positions?.[v];
        positions[v] = pos ? { x: pos.x, y: pos.y } : { x: 0.5, y: 0.5 };
      }
    }

    return {
      capacity: cap,
      numVertices,
      matrix: cloneMatrix(st?.matrix, cap),
      vertexToIndex,
      indexToVertex,
      positions,
      presetId: st?.presetId || 'sample',
      lastResult: st?.lastResult ? { ...st.lastResult } : null
    };
  }

  function createEmptyState(presetId = 'sample') {
    const cap = INITIAL_CAPACITY;
    const matrix = createZeroMatrix(cap);
    const vertexToIndex = {};
    const indexToVertex = Array(cap).fill(null);
    const positions = {};

    if (presetId === 'empty') {
      return {
        capacity: cap,
        numVertices: 0,
        matrix,
        vertexToIndex,
        indexToVertex,
        positions,
        presetId: 'empty',
        lastResult: null
      };
    }

    const preset = PRESETS.find(p => p.id === presetId) || PRESETS[0];
    preset.vertices.forEach((label, idx) => {
      vertexToIndex[label] = idx;
      indexToVertex[idx] = label;
      positions[label] = { ...preset.positions[label] };
    });

    for (const [rawU, rawV] of preset.edges) {
      const u = normalizeVertexLabel(rawU);
      const v = normalizeVertexLabel(rawV);
      if (!u || !v || u === v) continue;
      const i1 = vertexToIndex[u];
      const i2 = vertexToIndex[v];
      if (i1 === undefined || i2 === undefined) continue;
      matrix[i1][i2] = true;
      matrix[i2][i1] = true;
    }

    const graphLayout = AlgoStruct.families?.graphLayout;
    const finalPositions = graphLayout
      ? graphLayout.computeGraphLayout(preset.vertices, preset.edges, { aspect: 1.25 })
      : positions;

    return {
      capacity: cap,
      numVertices: preset.vertices.length,
      matrix,
      vertexToIndex,
      indexToVertex,
      positions: finalPositions,
      presetId: preset.id,
      lastResult: null
    };
  }

  function buildRandomState(rng = Math.random) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const count = 4 + Math.floor(rand() * 3); // 4..6 vertices compactly in 0..count-1
    const cap = INITIAL_CAPACITY;
    const matrix = createZeroMatrix(cap);
    const vertexToIndex = {};
    const indexToVertex = Array(cap).fill(null);
    const positions = {};
    const vertices = [];

    for (let k = 0; k < count; k++) {
      const v = String.fromCharCode(65 + k);
      vertices.push(v);
      vertexToIndex[v] = k;
      indexToVertex[k] = v;
      const ang = -Math.PI / 2 + (k * Math.PI * 2) / count;
      positions[v] = {
        x: clampNorm(0.50 + Math.cos(ang) * 0.34),
        y: clampNorm(0.50 + Math.sin(ang) * 0.34, 0.14, 0.86)
      };
    }

    const hasIsolated = rand() < 0.75;
    const activeCount = hasIsolated ? count - 1 : count;

    for (let i = 0; i < activeCount; i++) {
      const u = vertices[i];
      const w = vertices[(i + 1) % activeCount];
      if (u !== w && rand() < 0.72) {
        const i1 = vertexToIndex[u];
        const i2 = vertexToIndex[w];
        matrix[i1][i2] = true;
        matrix[i2][i1] = true;
      }
    }
    if (activeCount >= 4 && rand() < 0.65) {
      const i1 = vertexToIndex[vertices[0]];
      const i2 = vertexToIndex[vertices[2]];
      matrix[i1][i2] = true;
      matrix[i2][i1] = true;
    }

    const tempState = { capacity: cap, numVertices: count, matrix, vertexToIndex, indexToVertex, positions };
    const randEdges = listEdges(tempState);
    const graphLayout = AlgoStruct.families?.graphLayout;
    const relaxed = graphLayout
      ? graphLayout.computeGraphLayout(vertices, randEdges, { aspect: 1.25 })
      : relaxGraphPositions(vertices, randEdges, positions, { iterations: 110, anchorPull: 0 });
    return {
      capacity: cap,
      numVertices: count,
      matrix,
      vertexToIndex,
      indexToVertex,
      positions: relaxed,
      presetId: 'random',
      lastResult: null
    };
  }

  function formatSet(items) {
    if (!items || items.length === 0) return '∅';
    return `{${items.join(', ')}}`;
  }

  function formatEdgesSet(edges) {
    if (!edges || edges.length === 0) return '∅';
    return `{${edges.map(([u, v]) => `${u} - ${v}`).join(', ')}}`;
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

    function activePrefixBounds() {
      return state.numVertices > 0 ? { min: 0, max: state.numVertices - 1 } : null;
    }

    function pushPrefixBoundsStep(purposeText, extraMeta = {}) {
      const n = state.numVertices;
      if (n <= 0) return null;
      const maxIdx = n - 1;
      const bounds = { min: 0, max: maxIdx };
      pushStep(
        `Focus occupied matrix sub-square [0..${maxIdx}] × [0..${maxIdx}] (numVertices = ${n}) ${purposeText}`,
        {
          subMatrix: bounds,
          numVerticesRole: 'ACTIVE',
          ...extraMeta
        }
      );
      return bounds;
    }

    function addVertex(rawV) {
      resetTrace();
      const v = normalizeVertexLabel(rawV);
      if (!v) {
        pushStep('Enter a valid uppercase vertex label (e.g. A..Z).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      if (state.vertexToIndex[v] !== undefined) {
        const idx = state.vertexToIndex[v];
        state.lastResult = makeResult('addVertex', `Vertex ${v} already mapped to index ${idx}`, [
          segText('Vertex '),
          segVertex(v),
          segText(` already mapped to index ${idx}`)
        ]);
        pushStep(`Checking vertexToIndex.isDefinedAt(${v}): already mapped to index ${idx}.`, {
          mapRoles: { [v]: 'ACTIVE' },
          slotRoles: { [idx]: 'ACTIVE' },
          nodeRoles: { [v]: 'ACTIVE' },
          flashKeys: [v],
          flashNodes: [v]
        });
        pushStep(`addVertex(${v}) leaves the graph unchanged.`, {});
        return recorder.toSnapshots();
      }

      if (state.numVertices >= MAX_VERTICES) {
        pushStep(`Display limit (${MAX_VERTICES} vertices) reached.`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }

      pushStep(`vertexToIndex.isDefinedAt(${v}) is false; next available compact index is numVertices = ${state.numVertices}.`, {
        numVerticesRole: 'ACTIVE'
      });

      if (state.numVertices === state.capacity) {
        const oldCap = state.capacity;
        const newCap = oldCap * 2;
        pushStep(
          `numVertices (${oldCap}) == matrix.length (${oldCap}): calling doubleCapacity() to resize matrix and indexToVertex[] to ${newCap}.`,
          {
            numVerticesRole: 'ACTIVE'
          }
        );

        const nextMatrix = createZeroMatrix(newCap);
        for (let i = 0; i < oldCap; i++) {
          for (let j = 0; j < oldCap; j++) {
            nextMatrix[i][j] = state.matrix[i][j];
          }
        }
        state.matrix = nextMatrix;
        const nextArr = Array(newCap).fill(null);
        for (let i = 0; i < oldCap; i++) nextArr[i] = state.indexToVertex[i];
        state.indexToVertex = nextArr;
        state.capacity = newCap;

        const slotRoles = {};
        for (let i = oldCap; i < newCap; i++) slotRoles[i] = 'NEW';
        pushTransition(`Doubled capacity (${oldCap} → ${newCap}); copied [0..${oldCap - 1}] prefix and allocated null slots ${oldCap}..${newCap - 1}.`, {
          slotRoles,
          numVerticesRole: 'ACTIVE'
        });
      }

      const targetIdx = state.numVertices;
      pushStep(`Selecting index ${targetIdx} = numVertices for vertex ${v}.`, {
        slotRoles: { [targetIdx]: 'FOUND' },
        rowRoles: { [targetIdx]: 'ACTIVE' },
        colRoles: { [targetIdx]: 'ACTIVE' },
        numVerticesRole: 'ACTIVE'
      });

      const existingVerts = getActiveVertices(state);
      const existingEdges = listEdges(state);
      const nextPos = nextFreePosition(state.positions, existingVerts, existingEdges);

      state.vertexToIndex[v] = targetIdx;
      state.positions[v] = nextPos;
      pushTransition(`Inserted ${v} → ${targetIdx} into vertexToIndex.`, {
        mapRoles: { [v]: 'NEW' },
        slotRoles: { [targetIdx]: 'ACTIVE' },
        nodeRoles: { [v]: 'NEW' },
        flashKeys: [v]
      });

      state.indexToVertex[targetIdx] = v;
      state.numVertices = targetIdx + 1;
      state.lastResult = makeResult('addVertex', `Added vertex ${v} at index ${targetIdx} (numVertices = ${state.numVertices})`, [
        segText('Added vertex '),
        segVertex(v),
        segText(` at index ${targetIdx} (numVertices = ${state.numVertices})`)
      ]);

      pushTransition(
        `Assigned indexToVertex[${targetIdx}] = ${v} and incremented numVertices to ${state.numVertices}.`,
        {
          mapRoles: { [v]: 'NEW' },
          slotRoles: { [targetIdx]: 'NEW' },
          nodeRoles: { [v]: 'NEW' },
          rowRoles: { [targetIdx]: 'NEW' },
          colRoles: { [targetIdx]: 'NEW' },
          numVerticesRole: 'NEW',
          subMatrix: { min: 0, max: state.numVertices - 1 },
          flashSlots: [targetIdx],
          flashNodes: [v]
        }
      );

      pushStep(`addVertex(${v}) complete; occupied indices are [0..${state.numVertices - 1}].`, {});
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

      const idx = state.vertexToIndex[v];
      if (idx === undefined) {
        state.lastResult = makeResult('deleteVertex', `Vertex ${v} does not exist`, [
          segText('Vertex '),
          segVertex(v),
          segText(' does not exist')
        ]);
        pushStep(`vertexToIndex.valueOf(${v}) returns null; vertex ${v} is not in the graph.`, {});
        return recorder.toSnapshots();
      }

      const last = state.numVertices - 1;
      const moved = state.indexToVertex[last];

      // Preserve logical graph edges visually while matrix entries are copied step-by-step
      const frozenVisualEdges = listEdges(state).filter(([a, b]) => a !== v && b !== v);
      const removedIncidentEdges = listEdges(state).filter(([a, b]) => a === v || b === v);
      const removedEdgeMap = Object.fromEntries(removedIncidentEdges.map(([a, b]) => [makeEdgeKey(a, b), 'DELETE']));

      pushStep(`Located ${v} → ${idx} in vertexToIndex; last = numVertices - 1 = ${last} (${moved}).`, {
        mapRoles: { [v]: 'DELETE', ...(idx !== last ? { [moved]: 'ACTIVE' } : {}) },
        slotRoles: { [idx]: 'DELETE', ...(idx !== last ? { [last]: 'ACTIVE' } : {}) },
        nodeRoles: { [v]: 'DELETE', ...(idx !== last ? { [moved]: 'ACTIVE' } : {}) },
        edgeRoles: removedEdgeMap,
        subMatrix: { min: 0, max: last },
        indexMarkers: idx === last ? { [idx]: 'index=last' } : { [idx]: 'index', [last]: 'last' },
        numVerticesRole: 'ACTIVE'
      });

      if (idx !== last) {
        pushStep(
          `index (${idx}) != last (${last}): will compact by moving last vertex ${moved} into index ${idx}.`,
          {
            mapRoles: { [v]: 'DELETE', [moved]: 'ACTIVE' },
            slotRoles: { [idx]: 'DELETE', [last]: 'ACTIVE' },
            nodeRoles: { [v]: 'DELETE', [moved]: 'ACTIVE' },
            rowRoles: { [idx]: 'DELETE', [last]: 'ACTIVE' },
            colRoles: { [idx]: 'DELETE', [last]: 'ACTIVE' },
            subMatrix: { min: 0, max: last },
            indexMarkers: { [idx]: 'index', [last]: 'last' },
            visualEdges: [...frozenVisualEdges, ...removedIncidentEdges],
            edgeRoles: removedEdgeMap,
            crossEdges: Object.keys(removedEdgeMap)
          }
        );

        // Step-by-step adjacency transfer loop: for (int j = 0; j < last; j++)
        for (let j = 0; j < last; j++) {
          if (j === idx) {
            pushStep(
              `j = ${j} == index: skipping self-pair; matrix[${idx}][${idx}] remains F (no self-loops).`,
              {
                mapRoles: { [v]: 'DELETE', [moved]: 'ACTIVE' },
                slotRoles: { [idx]: 'DELETE', [last]: 'ACTIVE' },
                nodeRoles: { [v]: 'DELETE', [moved]: 'ACTIVE' },
                cellRoles: { [makeCellKey(idx, idx)]: 'ACTIVE' },
                subMatrix: { min: 0, max: last },
                indexMarkers: { [idx]: 'index', [last]: 'last' },
                visualEdges: frozenVisualEdges
              }
            );
            continue;
          }

          const w = state.indexToVertex[j];
          const srcRow = makeCellKey(last, j);
          const srcCol = makeCellKey(j, last);
          const dstRow = makeCellKey(idx, j);
          const dstCol = makeCellKey(j, idx);
          const val = Boolean(state.matrix[last][j]);

          pushStep(
            `j = ${j} (${w}): reading matrix[${last}][${j}] = ${val ? 'T' : 'F'} to copy into row/col ${idx}.`,
            {
              mapRoles: { [v]: 'DELETE', [moved]: 'ACTIVE' },
              slotRoles: { [idx]: 'DELETE', [last]: 'ACTIVE', [j]: 'MODIFIED' },
              nodeRoles: { [v]: 'DELETE', [moved]: 'ACTIVE', [w]: 'MODIFIED' },
              cellRoles: {
                [srcRow]: 'ACTIVE',
                [srcCol]: 'ACTIVE',
                [dstRow]: 'MODIFIED',
                [dstCol]: 'MODIFIED'
              },
              subMatrix: { min: 0, max: last },
              indexMarkers: { [idx]: 'index', [last]: 'last' },
              visualEdges: frozenVisualEdges
            }
          );

          state.matrix[idx][j] = val;
          state.matrix[j][idx] = val;

          pushTransition(
            `Copied matrix[${idx}][${j}] = matrix[${j}][${idx}] = ${val ? 'T' : 'F'}.`,
            {
              mapRoles: { [v]: 'DELETE', [moved]: 'ACTIVE' },
              slotRoles: { [idx]: 'MODIFIED', [last]: 'ACTIVE', [j]: 'MODIFIED' },
              nodeRoles: { [v]: 'DELETE', [moved]: 'ACTIVE', [w]: 'MODIFIED' },
              cellRoles: {
                [srcRow]: 'ACTIVE',
                [srcCol]: 'ACTIVE',
                [dstRow]: val ? 'NEW' : 'MODIFIED',
                [dstCol]: val ? 'NEW' : 'MODIFIED'
              },
              flashCells: [dstRow, dstCol],
              subMatrix: { min: 0, max: last },
              indexMarkers: { [idx]: 'index', [last]: 'last' },
              visualEdges: frozenVisualEdges
            }
          );
        }

        // Update indexToVertex[index] = moved and vertexToIndex.insert(moved, index)
        state.indexToVertex[idx] = moved;
        state.vertexToIndex[moved] = idx;
        pushTransition(
          `Moved ${moved} into index ${idx}: indexToVertex[${idx}] = ${moved} and vertexToIndex.insert(${moved}, ${idx}).`,
          {
            mapRoles: { [v]: 'DELETE', [moved]: 'NEW' },
            slotRoles: { [idx]: 'NEW', [last]: 'ACTIVE' },
            nodeRoles: { [v]: 'DELETE', [moved]: 'NEW' },
            flashSlots: [idx],
            flashKeys: [moved],
            subMatrix: { min: 0, max: last },
            indexMarkers: { [idx]: 'index', [last]: 'last' },
            visualEdges: frozenVisualEdges
          }
        );
      }

      // Clear last row and column: for (int j = 0; j <= last; j++)
      pushStep(`Clearing unused row ${last} and column ${last} (j = 0..${last}) to F.`, {
        mapRoles: { [v]: 'DELETE' },
        slotRoles: { [last]: 'DELETE' },
        nodeRoles: { [v]: 'DELETE' },
        rowRoles: { [last]: 'DELETE' },
        colRoles: { [last]: 'DELETE' },
        subMatrix: { min: 0, max: last },
        indexMarkers: { [last]: 'last' },
        visualEdges: frozenVisualEdges
      });

      for (let j = 0; j <= last; j++) {
        const cRow = makeCellKey(last, j);
        const cCol = makeCellKey(j, last);
        const hadTrue = Boolean(state.matrix[last][j] || state.matrix[j][last]);
        if (hadTrue) {
          pushStep(`Clearing matrix[${last}][${j}] and matrix[${j}][${last}] to F.`, {
            mapRoles: { [v]: 'DELETE' },
            slotRoles: { [last]: 'DELETE' },
            nodeRoles: { [v]: 'DELETE' },
            cellRoles: { [cRow]: 'DELETE', [cCol]: 'DELETE' },
            crossCells: cRow === cCol ? [cRow] : [cRow, cCol],
            subMatrix: { min: 0, max: last },
            indexMarkers: { [last]: 'last' },
            visualEdges: frozenVisualEdges
          });
        }
        state.matrix[last][j] = false;
        state.matrix[j][last] = false;
        pushTransition(
          `matrix[${last}][${j}] = matrix[${j}][${last}] = F.`,
          {
            mapRoles: { [v]: 'DELETE' },
            slotRoles: { [last]: 'DELETE' },
            nodeRoles: { [v]: 'DELETE' },
            cellRoles: { [cRow]: 'MODIFIED', [cCol]: 'MODIFIED' },
            subMatrix: { min: 0, max: last },
            indexMarkers: { [last]: 'last' },
            visualEdges: frozenVisualEdges
          },
          { speed: hadTrue ? undefined : 1.8 }
        );
      }

      // Delete vertex from vertexToIndex, set indexToVertex[last] = null, decrement numVertices
      pushStep(
        `Deleting ${v} from vertexToIndex, setting indexToVertex[${last}] = null (GC), and decrementing numVertices (${state.numVertices} → ${last}).`,
        {
          mapRoles: { [v]: 'DELETE' },
          slotRoles: { [last]: 'DELETE' },
          nodeRoles: { [v]: 'DELETE' },
          crossKeys: [v],
          crossSlots: [last],
          crossNodes: [v],
          numVerticesRole: 'DELETE',
          subMatrix: { min: 0, max: last },
          indexMarkers: { [last]: 'last' },
          visualEdges: frozenVisualEdges
        }
      );

      delete state.vertexToIndex[v];
      state.indexToVertex[last] = null;
      delete state.positions[v];
      state.numVertices = last;

      const swapMsg = idx !== last ? `; moved ${moved} from ${last} → ${idx}` : '';
      state.lastResult = makeResult(
        'deleteVertex',
        `Deleted ${v} (index ${idx}${swapMsg}; numVertices = ${state.numVertices})`,
        [
          segText('Deleted '),
          segVertex(v),
          segText(` (index ${idx}${idx !== last ? '; moved ' : ''}`),
          ...(idx !== last ? [segVertex(moved), segText(` ${last} → ${idx}`)] : []),
          segText(`; numVertices = ${state.numVertices})`)
        ]
      );

      pushTransition(
        `Compact prefix is now [0..${Math.max(0, state.numVertices - 1)}] (numVertices = ${state.numVertices}).`,
        {
          ...(idx !== last ? { slotRoles: { [idx]: 'NEW', [last]: 'MODIFIED' }, mapRoles: { [moved]: 'NEW' } } : { slotRoles: { [last]: 'MODIFIED' } }),
          numVerticesRole: 'MODIFIED',
          ...(state.numVertices > 0 ? { subMatrix: { min: 0, max: state.numVertices - 1 } } : {})
        }
      );

      pushStep(`deleteVertex(${v}) complete.`, {});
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

      const i1 = state.vertexToIndex[u];
      if (i1 === undefined) {
        state.lastResult = makeResult('addEdge', `Edge ${u} - ${v} rejected: missing ${u}`, [
          segText('Edge '),
          ...edgeSegments(u, v),
          segText(' rejected: missing '),
          segVertex(u)
        ]);
        pushStep(`GraphException: vertexToIndex.valueOf(${u}) returns null.`, {});
        return recorder.toSnapshots();
      }

      pushStep(`Looked up ${u} → ${i1} in vertexToIndex.`, {
        mapRoles: { [u]: 'FOUND' },
        slotRoles: { [i1]: 'FOUND' },
        nodeRoles: { [u]: 'FOUND' }
      });

      const i2 = state.vertexToIndex[v];
      if (i2 === undefined) {
        state.lastResult = makeResult('addEdge', `Edge ${u} - ${v} rejected: missing ${v}`, [
          segText('Edge '),
          ...edgeSegments(u, v),
          segText(' rejected: missing '),
          segVertex(v)
        ]);
        pushStep(`GraphException: vertexToIndex.valueOf(${v}) returns null.`, {
          mapRoles: { [u]: 'FOUND' },
          slotRoles: { [i1]: 'FOUND' },
          nodeRoles: { [u]: 'FOUND' }
        });
        return recorder.toSnapshots();
      }

      if (u === v) {
        state.lastResult = makeResult('addEdge', `Self-loop ${u} - ${v} rejected`, [
          segText('Self-loop '),
          ...edgeSegments(u, v),
          segText(' rejected')
        ]);
        pushStep('GraphException: self-loops are not allowed (matrix[i][i] is always F).', {
          mapRoles: { [u]: 'DELETE' },
          slotRoles: { [i1]: 'DELETE' },
          nodeRoles: { [u]: 'DELETE' },
          cellRoles: { [makeCellKey(i1, i1)]: 'DELETE' },
          flashNodes: [u],
          subMatrix: activePrefixBounds()
        });
        pushStep(`Edge ${u} - ${v} rejected.`, {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);
      const c1 = makeCellKey(i1, i2);
      const c2 = makeCellKey(i2, i1);

      pushStep(`Looked up both indices: ${u} → ${i1}, ${v} → ${i2}.`, {
        mapRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        slotRoles: { [i1]: 'FOUND', [i2]: 'FOUND' },
        nodeRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        subMatrix: activePrefixBounds()
      });

      if (state.matrix[i1][i2]) {
        state.lastResult = makeResult('addEdge', `Edge ${u} - ${v} already exists`, [
          segText('Edge '),
          ...edgeSegments(u, v),
          segText(' already exists')
        ]);
        pushStep(`matrix[${i1}][${i2}] is already T: edge ${u} - ${v} already exists.`, {
          subMatrix: activePrefixBounds(),
          mapRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          slotRoles: { [i1]: 'ACTIVE', [i2]: 'ACTIVE' },
          nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          edgeRoles: { [eKey]: 'ACTIVE' },
          cellRoles: { [c1]: 'ACTIVE', [c2]: 'ACTIVE' }
        });
        pushStep(`addEdge(${u}, ${v}) leaves the graph unchanged.`, {});
        return recorder.toSnapshots();
      }

      state.matrix[i1][i2] = true;
      pushStep(`Setting matrix[${i1}][${i2}] = T (${u} - ${v}).`, {
        subMatrix: activePrefixBounds(),
        mapRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        slotRoles: { [i1]: 'NEW', [i2]: 'ACTIVE' },
        nodeRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        cellRoles: { [c1]: 'NEW' },
        flashCells: [c1],
        hiddenEdges: [eKey]
      });

      state.matrix[i2][i1] = true;
      state.positions = maybeRefineAfterEdgeAdd(state, u, v);
      state.lastResult = makeResult('addEdge', `Added edge ${u} - ${v} at [${i1}][${i2}] & [${i2}][${i1}]`, [
        segText('Added edge '),
        ...edgeSegments(u, v),
        segText(` at [${i1}][${i2}] & [${i2}][${i1}]`)
      ]);

      pushTransition(`Setting matrix[${i2}][${i1}] = T symmetrically for undirected edge ${u} - ${v}.`, {
        subMatrix: activePrefixBounds(),
        mapRoles: { [u]: 'NEW', [v]: 'NEW' },
        slotRoles: { [i1]: 'NEW', [i2]: 'NEW' },
        nodeRoles: { [u]: 'NEW', [v]: 'NEW' },
        cellRoles: { [c1]: 'NEW', [c2]: 'NEW' },
        flashCells: [c2],
        edgeRoles: { [eKey]: 'NEW' }
      });

      pushStep(`Edge ${u} - ${v} added.`, {});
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

      const i1 = state.vertexToIndex[u];
      const i2 = state.vertexToIndex[v];
      if (u === v || i1 === undefined || i2 === undefined) {
        state.lastResult = makeResult('deleteEdge', `Edge ${u} - ${v} does not exist`, [
          segText('Edge '),
          ...edgeSegments(u, v),
          segText(' does not exist')
        ]);
        pushStep(`Edge ${u} - ${v} is absent (graph unchanged).`, {
          ...(i1 !== undefined ? { mapRoles: { [u]: 'ACTIVE' }, slotRoles: { [i1]: 'ACTIVE' }, nodeRoles: { [u]: 'ACTIVE' } } : {})
        });
        return recorder.toSnapshots();
      }

      const bounds = activePrefixBounds();
      pushStep(`Looked up indices ${u} → ${i1} and ${v} → ${i2} in vertexToIndex.`, {
        subMatrix: bounds,
        mapRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
        slotRoles: { [i1]: 'ACTIVE', [i2]: 'ACTIVE' },
        nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
        cellRoles: { [makeCellKey(i1, i2)]: 'ACTIVE', [makeCellKey(i2, i1)]: 'ACTIVE' }
      });

      if (!state.matrix[i1][i2]) {
        state.lastResult = makeResult('deleteEdge', `Edge ${u} - ${v} does not exist`, [
          segText('Edge '),
          ...edgeSegments(u, v),
          segText(' does not exist')
        ]);
        pushStep(`matrix[${i1}][${i2}] is F: edge ${u} - ${v} does not exist.`, {
          subMatrix: bounds,
          mapRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          slotRoles: { [i1]: 'ACTIVE', [i2]: 'ACTIVE' },
          nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          cellRoles: { [makeCellKey(i1, i2)]: 'ACTIVE' }
        });
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);
      const c1 = makeCellKey(i1, i2);
      const c2 = makeCellKey(i2, i1);

      pushStep(`Clearing matrix[${i1}][${i2}] = F first.`, {
        subMatrix: bounds,
        mapRoles: { [u]: 'DELETE', [v]: 'DELETE' },
        slotRoles: { [i1]: 'DELETE', [i2]: 'DELETE' },
        nodeRoles: { [u]: 'DELETE', [v]: 'DELETE' },
        cellRoles: { [c1]: 'DELETE', [c2]: 'ACTIVE' },
        crossCells: [c1],
        edgeRoles: { [eKey]: 'DELETE' }
      });

      state.matrix[i1][i2] = false;
      pushTransition(`Clearing matrix[${i2}][${i1}] = F symmetrically (${u} - ${v}).`, {
        subMatrix: bounds,
        mapRoles: { [u]: 'DELETE', [v]: 'DELETE' },
        slotRoles: { [i1]: 'DELETE', [i2]: 'DELETE' },
        nodeRoles: { [u]: 'DELETE', [v]: 'DELETE' },
        cellRoles: { [c1]: 'MODIFIED', [c2]: 'DELETE' },
        crossCells: [c2],
        edgeRoles: { [eKey]: 'DELETE' },
        crossEdges: [eKey]
      });

      state.matrix[i2][i1] = false;
      state.lastResult = makeResult('deleteEdge', `Removed edge ${u} - ${v}`, [
        segText('Removed edge '),
        ...edgeSegments(u, v)
      ]);

      pushTransition(`Cleared matrix[${i1}][${i2}] = matrix[${i2}][${i1}] = F.`, {
        subMatrix: bounds,
        mapRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        slotRoles: { [i1]: 'MODIFIED', [i2]: 'MODIFIED' },
        nodeRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        cellRoles: { [c1]: 'MODIFIED', [c2]: 'MODIFIED' }
      });

      pushStep(`deleteEdge(${u}, ${v}) complete.`, {});
      return recorder.toSnapshots();
    }

    function querySuccessors(rawV) {
      resetTrace();
      const v = normalizeVertexLabel(rawV);
      if (!v) {
        pushStep('Enter a valid uppercase vertex label (e.g. A).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      const idx = state.vertexToIndex[v];
      if (idx === undefined) {
        state.lastResult = makeResult('successors', `successors(${v}) → vertex ${v} not found`, [
          segText('successors(', 'op'),
          segVertex(v),
          segText(') → vertex ', 'op'),
          segVertex(v),
          segText(' not found')
        ]);
        pushStep(`GraphException: vertex ${v} is not in vertexToIndex.`, {});
        return recorder.toSnapshots();
      }

      pushStep(`Looked up ${v} → ${idx} in vertexToIndex.`, {
        mapRoles: { [v]: 'ACTIVE' },
        slotRoles: { [idx]: 'ACTIVE' },
        nodeRoles: { [v]: 'ACTIVE' }
      });

      const bounds = pushPrefixBoundsStep(
        `before scanning row ${idx} (${v}) across 0..${state.numVertices - 1}.`,
        {
          mapRoles: { [v]: 'ACTIVE' },
          slotRoles: { [idx]: 'ACTIVE' },
          nodeRoles: { [v]: 'ACTIVE' },
          rowRoles: { [idx]: 'ACTIVE' }
        }
      );

      const neighbors = [];
      const slotRoles = { [idx]: 'ACTIVE' };
      const nodeRoles = { [v]: 'ACTIVE' };
      const edgeRoles = {};
      const cellRoles = {};

      for (let j = 0; j < state.numVertices; j++) {
        const w = state.indexToVertex[j];
        const cKey = makeCellKey(idx, j);
        const isAdj = Boolean(state.matrix[idx][j] && w);
        if (isAdj) {
          neighbors.push(w);
          slotRoles[j] = 'FOUND';
          nodeRoles[w] = 'FOUND';
          edgeRoles[makeEdgeKey(v, w)] = 'FOUND';
          cellRoles[cKey] = 'FOUND';
        } else {
          cellRoles[cKey] = 'ACTIVE';
        }

        pushStep(
          isAdj
            ? `matrix[${idx}][${j}] == T (${w}) → add ${w} to successors(${v}).`
            : `matrix[${idx}][${j}] == F (${w}) → not adjacent.`,
          {
            subMatrix: bounds,
            mapRoles: { [v]: 'ACTIVE' },
            slotRoles: { ...slotRoles, [j]: isAdj ? 'FOUND' : 'ACTIVE' },
            nodeRoles: { ...nodeRoles, [w]: isAdj ? 'FOUND' : 'ACTIVE' },
            edgeRoles: { ...edgeRoles },
            cellRoles: { ...cellRoles },
            rowRoles: { [idx]: 'ACTIVE' },
            querySet: {
              op: 'successors',
              label: `successors(${v}) =`,
              items: neighbors.slice(),
              activeIndex: isAdj ? neighbors.length - 1 : -1,
              activeMode: isAdj ? 'NEW' : undefined,
              candidate: w,
              statusTag: isAdj ? `+ ${w}` : `Skip ${w}`,
              statusSegments: isAdj ? [segText('+ '), segVertex(w)] : [segText('Skip '), segVertex(w)]
            }
          }
        );

        if (!isAdj) delete cellRoles[cKey];
      }

      const outText = `successors(${v}) = ${formatSet(neighbors)}`;
      state.lastResult = makeResult('successors', outText, [
        segText('successors(', 'op'),
        segVertex(v),
        segText(') = ', 'op'),
        ...setSegments(neighbors)
      ]);
      pushStep(`${outText} (scanned [0..${state.numVertices - 1}]).`, {
        subMatrix: bounds,
        mapRoles: { [v]: 'FOUND' },
        slotRoles,
        nodeRoles,
        edgeRoles,
        cellRoles,
        rowRoles: { [idx]: 'FOUND' }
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
      const idx = state.vertexToIndex[v];
      if (idx === undefined) {
        state.lastResult = makeResult('degree', `degree(${v}) → vertex ${v} not found`, [
          segText('degree(', 'op'),
          segVertex(v),
          segText(') → vertex ', 'op'),
          segVertex(v),
          segText(' not found')
        ]);
        pushStep(`GraphException: vertex ${v} is not in vertexToIndex.`, {});
        return recorder.toSnapshots();
      }

      const bounds = pushPrefixBoundsStep(
        `before counting adjacent entries in row ${idx} (${v}) across 0..${state.numVertices - 1}.`,
        {
          mapRoles: { [v]: 'ACTIVE' },
          slotRoles: { [idx]: 'ACTIVE' },
          nodeRoles: { [v]: 'ACTIVE' },
          rowRoles: { [idx]: 'ACTIVE' }
        }
      );

      let deg = 0;
      const neighbors = [];
      const slotRoles = { [idx]: 'ACTIVE' };
      const nodeRoles = { [v]: 'ACTIVE' };
      const edgeRoles = {};
      const cellRoles = {};

      for (let j = 0; j < state.numVertices; j++) {
        const w = state.indexToVertex[j];
        const cKey = makeCellKey(idx, j);
        const isAdj = Boolean(state.matrix[idx][j] && w);
        if (isAdj) {
          deg++;
          neighbors.push(w);
          slotRoles[j] = 'FOUND';
          nodeRoles[w] = 'FOUND';
          edgeRoles[makeEdgeKey(v, w)] = 'FOUND';
          cellRoles[cKey] = 'FOUND';
        } else {
          cellRoles[cKey] = 'ACTIVE';
        }
        pushStep(
          isAdj
            ? `matrix[${idx}][${j}] == T (${w}) → degree = ${deg}.`
            : `matrix[${idx}][${j}] == F (${w}) → degree remains ${deg}.`,
          {
            subMatrix: bounds,
            mapRoles: { [v]: 'ACTIVE' },
            slotRoles: { ...slotRoles, [j]: isAdj ? 'FOUND' : 'ACTIVE' },
            nodeRoles: { ...nodeRoles, [w]: isAdj ? 'FOUND' : 'ACTIVE' },
            edgeRoles: { ...edgeRoles },
            cellRoles: { ...cellRoles },
            rowRoles: { [idx]: 'ACTIVE' },
            querySet: {
              op: 'degree',
              label: `degree(${v}) =`,
              items: neighbors.slice(),
              activeIndex: isAdj ? neighbors.length - 1 : -1,
              activeMode: isAdj ? 'NEW' : undefined,
              candidate: w,
              countValue: deg,
              statusTag: `deg = ${deg}`,
              statusSegments: [segText(`deg = ${deg}`)]
            }
          }
        );
        if (!isAdj) delete cellRoles[cKey];
      }

      const outText = `degree(${v}) = ${deg}`;
      state.lastResult = makeResult('degree', `${outText}  (${formatSet(neighbors)})`, [
        segText('degree(', 'op'),
        segVertex(v),
        segText(`) = ${deg}  (`, 'op'),
        ...setSegments(neighbors),
        segText(')', 'op')
      ]);
      pushStep(`Counted ${deg} incident edges directly from matrix[${idx}][0..${state.numVertices - 1}]: ${outText}.`, {
        subMatrix: bounds,
        mapRoles: { [v]: 'FOUND' },
        slotRoles,
        nodeRoles,
        edgeRoles,
        cellRoles,
        rowRoles: { [idx]: 'FOUND' }
      });
      return recorder.toSnapshots();
    }

    function queryVertices() {
      resetTrace();
      const verts = getActiveVertices(state);
      const outText = `vertices() = ${formatSet(verts)}`;
      const finalResult = makeResult('vertices', outText, [
        segText('vertices() = ', 'op'),
        ...setSegments(verts)
      ]);
      if (verts.length === 0) {
        state.lastResult = finalResult;
        pushStep('vertexToIndex is empty: vertices() = ∅.', {});
        return recorder.toSnapshots();
      }

      const acc = [];
      state.lastResult = makeResult('vertices', 'vertices() = ∅', [
        segText('vertices() = ', 'op'),
        segText('∅', 'muted')
      ]);
      pushStep('Collecting vertices from vertexToIndex.keys().', {
        querySet: {
          op: 'vertices',
          label: 'vertices() =',
          items: [],
          activeIndex: -1,
          statusTag: 'Initialize ∅',
          statusSegments: [segText('Initialize '), segText('∅', 'muted')]
        }
      });

      const foundNodes = {};
      const foundMaps = {};
      const foundSlots = {};
      for (const v of verts) {
        const idx = state.vertexToIndex[v];
        pushStep(`Reading key ${v} (index ${idx}) from vertexToIndex.`, {
          mapRoles: { ...foundMaps, [v]: 'ACTIVE' },
          slotRoles: { ...foundSlots, [idx]: 'ACTIVE' },
          nodeRoles: { ...foundNodes, [v]: 'ACTIVE' },
          querySet: {
            op: 'vertices',
            label: 'vertices() =',
            items: acc.slice(),
            activeIndex: -1,
            candidate: v,
            statusTag: `Key ${v}`,
            statusSegments: [segText('Key '), segVertex(v)]
          }
        });

        acc.push(v);
        foundMaps[v] = 'FOUND';
        foundSlots[idx] = 'FOUND';
        foundNodes[v] = 'FOUND';
        state.lastResult = makeResult('vertices', `vertices() = ${formatSet(acc)}`, [
          segText('vertices() = ', 'op'),
          ...setSegments(acc)
        ]);
        pushStep(`Inserted ${v} into result set → ${formatSet(acc)}.`, {
          mapRoles: { ...foundMaps },
          slotRoles: { ...foundSlots },
          nodeRoles: { ...foundNodes },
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
      if (state.numVertices === 0) {
        state.lastResult = finalResult;
        pushStep('numVertices == 0: edges() = ∅.', { numVerticesRole: 'ACTIVE' });
        return recorder.toSnapshots();
      }

      const accEdges = [];
      const accPairs = [];
      const foundCells = {};
      const foundEdges = {};

      state.lastResult = makeResult('edges', 'edges() = ∅', [
        segText('edges() = ', 'op'),
        segText('∅', 'muted')
      ]);

      const bounds = pushPrefixBoundsStep(
        'to scan strict upper triangle (j = i + 1 .. numVertices - 1, skipping diagonal).',
        {
          querySet: {
            op: 'edges',
            label: 'edges() =',
            items: [],
            activeIndex: -1,
            statusTag: 'Upper triangle',
            statusSegments: [segText('Upper triangle')]
          }
        }
      );

      for (let i = 0; i < state.numVertices; i++) {
        const u = state.indexToVertex[i];
        if (!u) continue;

        pushStep(`Outer loop i = ${i} (${u}): scanning columns j = ${i + 1}..${state.numVertices - 1}.`, {
          subMatrix: bounds,
          slotRoles: { [i]: 'ACTIVE' },
          nodeRoles: { [u]: 'ACTIVE' },
          rowRoles: { [i]: 'ACTIVE' },
          cellRoles: { ...foundCells },
          edgeRoles: { ...foundEdges },
          querySet: {
            op: 'edges',
            label: 'edges() =',
            items: accEdges.slice(),
            activeIndex: -1,
            statusTag: `Row ${i}: ${u}`,
            statusSegments: [segText(`Row ${i}: `), segVertex(u)]
          }
        });

        for (let j = i + 1; j < state.numVertices; j++) {
          const w = state.indexToVertex[j];
          if (!w) continue;
          const cKey = makeCellKey(i, j);
          const isEdge = Boolean(state.matrix[i][j]);
          if (isEdge) {
            const pairLabel = `${u} - ${w}`;
            const canonical = u < w ? [u, w] : [w, u];
            const eKey = makeEdgeKey(u, w);

            foundCells[cKey] = 'FOUND';
            foundEdges[eKey] = 'FOUND';
            accEdges.push(pairLabel);
            accPairs.push([u, w]);
            state.lastResult = makeResult('edges', `edges() = {${accEdges.join(', ')}}`, [
              segText('edges() = ', 'op'),
              ...edgeSetSegments(accPairs)
            ]);

            pushStep(`matrix[${i}][${j}] == T → collect edge ${u} - ${w}.`, {
              subMatrix: bounds,
              slotRoles: { [i]: 'ACTIVE', [j]: 'FOUND' },
              nodeRoles: { [u]: 'FOUND', [w]: 'FOUND' },
              rowRoles: { [i]: 'ACTIVE' },
              cellRoles: { ...foundCells },
              edgeRoles: { ...foundEdges },
              querySet: {
                op: 'edges',
                label: 'edges() =',
                items: accEdges.slice(),
                activeIndex: accEdges.length - 1,
                activeMode: 'NEW',
                candidate: `${canonical[0]} - ${canonical[1]}`,
                statusTag: `+ ${u} - ${w}`,
                statusSegments: [segText('+ '), ...edgeSegments(u, w)]
              }
            });
          } else {
            pushStep(`matrix[${i}][${j}] == F (${u} - ${w} absent).`, {
              subMatrix: bounds,
              slotRoles: { [i]: 'ACTIVE', [j]: 'ACTIVE' },
              nodeRoles: { [u]: 'ACTIVE', [w]: 'ACTIVE' },
              rowRoles: { [i]: 'ACTIVE' },
              cellRoles: { ...foundCells, [cKey]: 'ACTIVE' },
              edgeRoles: { ...foundEdges },
              querySet: {
                op: 'edges',
                label: 'edges() =',
                items: accEdges.slice(),
                activeIndex: -1,
                candidate: `${u} - ${w}`,
                statusTag: 'Skip F',
                statusSegments: [segText('Skip F')]
              }
            });
          }
        }
      }

      state.lastResult = finalResult;
      pushStep(`${outText} (${allEdges.length} undirected edge${allEdges.length === 1 ? '' : 's'}).`, {});
      return recorder.toSnapshots();
    }

    function queryIsEmpty() {
      resetTrace();
      const empty = state.numVertices === 0;
      const outText = `isEmpty() = ${empty}`;
      state.lastResult = makeResult('isEmpty', outText, [
        segText('isEmpty() = ', 'op'),
        segText(String(empty), empty ? 'op' : 'text')
      ]);
      pushStep(`Checking numVertices == 0 (${state.numVertices} == 0 → ${empty}) in O(1) time.`, {
        numVerticesRole: empty ? 'FOUND' : 'ACTIVE',
        subMatrix: activePrefixBounds()
      });
      return recorder.toSnapshots();
    }

    function queryNumberOfVertices() {
      resetTrace();
      const total = state.numVertices;
      const verts = getActiveVertices(state);
      const outText = `numberOfVertices() = ${total}`;
      const finalResult = makeResult('numberOfVertices', outText, [
        segText('numberOfVertices() = ', 'op'),
        segText(String(total))
      ]);

      if (total === 0) {
        state.lastResult = finalResult;
        pushStep('Returning numVertices = 0 in O(1) time.', { numVerticesRole: 'FOUND' });
        return recorder.toSnapshots();
      }

      const foundSlots = {};
      const foundNodes = {};
      for (let i = 0; i < total; i++) {
        foundSlots[i] = 'FOUND';
        if (state.indexToVertex[i]) foundNodes[state.indexToVertex[i]] = 'FOUND';
      }

      state.lastResult = finalResult;
      pushStep(`Returning stored attribute numVertices = ${total} in O(1) time (prefix [0..${total - 1}]).`, {
        slotRoles: foundSlots,
        nodeRoles: foundNodes,
        numVerticesRole: 'FOUND',
        subMatrix: activePrefixBounds(),
        querySet: {
          op: 'numberOfVertices',
          label: 'numberOfVertices() =',
          items: verts,
          activeIndex: -1,
          countValue: total,
          statusTag: `numVertices = ${total}`,
          statusSegments: [segText(`numVertices = ${total}`)]
        }
      });
      pushStep(`${outText}.`, {});
      return recorder.toSnapshots();
    }

    function queryNumberOfEdges() {
      resetTrace();
      const allEdges = listEdges(state);
      const totalEdges = allEdges.length;
      const outText = `numberOfEdges() = ${totalEdges}`;
      const finalResult = makeResult('numberOfEdges', outText, [
        segText('numberOfEdges() = ', 'op'),
        segText(String(totalEdges))
      ]);

      if (state.numVertices === 0) {
        state.lastResult = finalResult;
        pushStep('numVertices == 0 (no stored edge attribute): numberOfEdges() = 0.', { numVerticesRole: 'ACTIVE' });
        return recorder.toSnapshots();
      }

      let count = 0;
      const foundCells = {};
      const foundEdges = {};
      const termList = [];

      state.lastResult = makeResult('numberOfEdges', 'numberOfEdges() = 0', [
        segText('numberOfEdges() = ', 'op'),
        segText('0')
      ]);

      const bounds = pushPrefixBoundsStep(
        'to compute numberOfEdges() over the strict upper triangle (no stored edge field).',
        {
          querySet: {
            op: 'numberOfEdges',
            label: 'numberOfEdges() =',
            items: [],
            activeIndex: -1,
            countValue: 0,
            statusTag: 'Count = 0',
            statusSegments: [segText('Count = 0')]
          }
        }
      );

      for (let i = 0; i < state.numVertices; i++) {
        const u = state.indexToVertex[i];
        if (!u) continue;
        let rowTrue = 0;

        for (let j = i + 1; j < state.numVertices; j++) {
          const w = state.indexToVertex[j];
          const cKey = makeCellKey(i, j);
          const isEdge = Boolean(state.matrix[i][j] && w);
          if (isEdge) {
            rowTrue += 1;
            count += 1;
            const eKey = makeEdgeKey(u, w);
            foundCells[cKey] = 'FOUND';
            foundEdges[eKey] = 'FOUND';
            state.lastResult = makeResult('numberOfEdges', `numberOfEdges() = ${count}`, [
              segText('numberOfEdges() = ', 'op'),
              segText(String(count))
            ]);
            pushStep(`matrix[${i}][${j}] == T (${u} - ${w}) → count = ${count}.`, {
              subMatrix: bounds,
              slotRoles: { [i]: 'ACTIVE', [j]: 'FOUND' },
              nodeRoles: { [u]: 'ACTIVE', [w]: 'FOUND' },
              rowRoles: { [i]: 'ACTIVE' },
              cellRoles: { ...foundCells },
              edgeRoles: { ...foundEdges },
              querySet: {
                op: 'numberOfEdges',
                label: 'count =',
                items: [...termList, `${u}:${rowTrue}`],
                activeIndex: termList.length,
                activeMode: 'NEW',
                candidate: `${u} - ${w}`,
                countValue: count,
                statusTag: `+1 (${count})`,
                statusSegments: [segText('+1 → '), segText(String(count))]
              }
            });
          } else {
            pushStep(`matrix[${i}][${j}] == F (${u} - ${w || j}) → count stays ${count}.`, {
              subMatrix: bounds,
              slotRoles: { [i]: 'ACTIVE', [j]: 'ACTIVE' },
              nodeRoles: { [u]: 'ACTIVE', ...(w ? { [w]: 'ACTIVE' } : {}) },
              rowRoles: { [i]: 'ACTIVE' },
              cellRoles: { ...foundCells, [cKey]: 'ACTIVE' },
              edgeRoles: { ...foundEdges },
              querySet: {
                op: 'numberOfEdges',
                label: 'count =',
                items: termList.slice(),
                activeIndex: -1,
                candidate: w ? `${u} - ${w}` : String(j),
                countValue: count,
                statusTag: `Count = ${count}`,
                statusSegments: [segText(`Count = ${count}`)]
              }
            });
          }
        }
        termList.push(`${u}:${rowTrue}`);
      }

      state.lastResult = finalResult;
      pushStep(`Computed ${outText} directly from strict upper triangle [0..${state.numVertices - 1}] (no stored edge attribute).`, {});
      return recorder.toSnapshots();
    }

    function selectPreset(presetId) {
      resetTrace();
      state = createEmptyState(presetId);
      const name = presetId === 'empty'
        ? 'Empty Graph'
        : (PRESETS.find(p => p.id === state.presetId)?.name || 'preset');
      pushStep(`Loaded preset "${name}" (numVertices = ${state.numVertices}, capacity = ${state.capacity}).`, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function randomize(rng) {
      resetTrace();
      state = buildRandomState(rng);
      pushStep(
        `Generated random compact matrix graph (numVertices = ${state.numVertices}, capacity = ${state.capacity}).`,
        {},
        { pause: 0 }
      );
      return recorder.toSnapshots();
    }

    function clearGraph() {
      resetTrace();
      state = createEmptyState('empty');
      state.lastResult = makeResult('clear', `Graph cleared (numVertices = 0, capacity = ${INITIAL_CAPACITY})`, [
        segText(`Graph cleared (numVertices = 0, capacity = ${INITIAL_CAPACITY})`)
      ]);
      pushStep(`Cleared all vertices and edges; reset numVertices = 0 and matrix to capacity ${INITIAL_CAPACITY}.`, {}, { pause: 0 });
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
      queryIsEmpty,
      queryNumberOfVertices,
      queryNumberOfEdges,
      selectPreset,
      randomize,
      clearGraph
    };
  }

  domain.INITIAL_CAPACITY = INITIAL_CAPACITY;
  domain.MAX_VERTICES = MAX_VERTICES;
  domain.PRESETS = PRESETS;
  domain.normalizeVertexLabel = normalizeVertexLabel;
  domain.createEmptyState = createEmptyState;
  domain.cloneState = cloneState;
  domain.listEdges = listEdges;
  domain.getActiveVertices = getActiveVertices;
  domain.getNeighborsFromMatrix = getNeighborsFromMatrix;
  domain.formatSet = formatSet;
  domain.formatEdgesSet = formatEdgesSet;
  domain.makeEdgeKey = makeEdgeKey;
  domain.makeCellKey = makeCellKey;
  domain.countCrossings = countCrossings;
  domain.createModel = createModel;
})(globalThis);
