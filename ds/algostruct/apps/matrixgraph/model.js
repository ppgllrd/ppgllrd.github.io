(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.matrixgraph = domains.matrixgraph || {});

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
    const cap = state?.capacity || 0;
    const mat = state?.matrix || [];
    const idxToVert = state?.indexToVertex || [];
    for (let i = 0; i < cap; i++) {
      const u = idxToVert[i];
      if (!u) continue;
      for (let j = i + 1; j < cap; j++) {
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
    return Object.keys(state?.vertexToIndex || {});
  }

  function getNeighborsFromMatrix(state, v) {
    const idx = state?.vertexToIndex?.[v];
    if (idx === undefined || idx === null) return [];
    const out = [];
    const cap = state.capacity || 0;
    for (let i = 0; i < cap; i++) {
      if (state.matrix?.[idx]?.[i] && state.indexToVertex?.[i]) {
        out.push(state.indexToVertex[i]);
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
    const vertexToIndex = {};
    const indexToVertex = Array(cap).fill(null);
    const positions = {};

    for (let i = 0; i < cap; i++) {
      const v = st?.indexToVertex?.[i] ?? null;
      if (v) {
        indexToVertex[i] = v;
        vertexToIndex[v] = i;
      }
    }
    for (const [k, idx] of Object.entries(st?.vertexToIndex || {})) {
      if (idx >= 0 && idx < cap && !indexToVertex[idx]) {
        indexToVertex[idx] = k;
        vertexToIndex[k] = idx;
      } else if (vertexToIndex[k] === undefined && idx >= 0 && idx < cap) {
        vertexToIndex[k] = idx;
      }
    }
    for (const v of Object.keys(vertexToIndex)) {
      const pos = st?.positions?.[v];
      positions[v] = pos ? { x: pos.x, y: pos.y } : { x: 0.5, y: 0.5 };
    }

    const freeSet = new Set();
    for (let i = 0; i < cap; i++) {
      if (indexToVertex[i] === null) freeSet.add(i);
    }
    const freeIndices = Array.from(freeSet).sort((a, b) => a - b);

    return {
      capacity: cap,
      matrix: cloneMatrix(st?.matrix, cap),
      vertexToIndex,
      indexToVertex,
      freeIndices,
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
        matrix,
        vertexToIndex,
        indexToVertex,
        freeIndices: Array.from({ length: cap }, (_, i) => i),
        positions,
        presetId: 'empty',
        lastResult: null
      };
    }

    const preset = PRESETS.find(p => p.id === presetId) || PRESETS[0];
    preset.vertices.forEach((v, idx) => {
      vertexToIndex[v] = idx;
      indexToVertex[idx] = v;
      positions[v] = { ...preset.positions[v] };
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

    const freeIndices = [];
    for (let i = 0; i < cap; i++) {
      if (indexToVertex[i] === null) freeIndices.push(i);
    }

    const graphLayout = AlgoStruct.families?.graphLayout;
    const finalPositions = graphLayout
      ? graphLayout.computeGraphLayout(preset.vertices, preset.edges, { aspect: 1.25 })
      : positions;

    return {
      capacity: cap,
      matrix,
      vertexToIndex,
      indexToVertex,
      freeIndices,
      positions: finalPositions,
      presetId: preset.id,
      lastResult: null
    };
  }

  function buildRandomState(rng = Math.random) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const count = 5 + Math.floor(rand() * 3); // 5..7 vertices inside initial capacity 8
    const cap = INITIAL_CAPACITY;
    const matrix = createZeroMatrix(cap);
    const vertexToIndex = {};
    const indexToVertex = Array(cap).fill(null);
    const positions = {};
    const vertices = [];

    for (let i = 0; i < count; i++) {
      const v = String.fromCharCode(65 + i);
      vertices.push(v);
      vertexToIndex[v] = i;
      indexToVertex[i] = v;
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / count;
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

    const freeIndices = [];
    for (let i = 0; i < cap; i++) {
      if (indexToVertex[i] === null) freeIndices.push(i);
    }

    const tempState = { capacity: cap, matrix, vertexToIndex, indexToVertex, positions };
    const randEdges = listEdges(tempState);
    const graphLayout = AlgoStruct.families?.graphLayout;
    const relaxed = graphLayout
      ? graphLayout.computeGraphLayout(vertices, randEdges, { aspect: 1.25 })
      : relaxGraphPositions(vertices, randEdges, positions, { iterations: 110, anchorPull: 0 });
    return {
      capacity: cap,
      matrix,
      vertexToIndex,
      indexToVertex,
      freeIndices,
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
        pushStep(`Checking vertexToIndex: ${v} already exists at index ${idx}.`, {
          mapRoles: { [v]: 'ACTIVE' },
          slotRoles: { [idx]: 'ACTIVE' },
          nodeRoles: { [v]: 'ACTIVE' },
          rowRoles: { [idx]: 'ACTIVE' },
          colRoles: { [idx]: 'ACTIVE' },
          flashKeys: [v],
          flashNodes: [v]
        });
        pushStep(`addVertex(${v}) returns false; the graph remains unchanged.`, {});
        return recorder.toSnapshots();
      }

      const activeVerts = getActiveVertices(state);
      if (activeVerts.length >= MAX_VERTICES) {
        pushStep(`Display limit (${MAX_VERTICES} vertices) reached.`, {}, { pause: 0 });
        return recorder.toSnapshots();
      }

      pushStep(`Checking vertexToIndex: vertex ${v} is not present in the graph.`, {});

      // Check freeIndices.isEmpty() -> expandCapacity()
      if (state.freeIndices.length === 0) {
        const oldCap = state.capacity;
        const newCap = oldCap * 2;
        pushStep(
          `freeIndices is empty (capacity ${oldCap} full): calling expandCapacity() to double matrix and indexToVertex to ${newCap}.`,
          {
            pqHeaderRole: 'ACTIVE'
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
        const addedFree = [];
        const slotRoles = {};
        const freeRoles = {};
        for (let i = oldCap; i < newCap; i++) {
          state.freeIndices.push(i);
          addedFree.push(i);
          slotRoles[i] = 'NEW';
          freeRoles[i] = 'NEW';
        }

        pushTransition(`Doubling matrix to ${newCap}×${newCap} and copying ${oldCap} slots.`, {
          slotRoles,
          freeRoles
        });
        pushStep(
          `Capacity expanded (${oldCap} → ${newCap}); offered new indices ${oldCap}..${newCap - 1} into freeIndices.`,
          {
            slotRoles,
            freeRoles
          }
        );
      }

      // Poll minimum index from freeIndices
      const idx = state.freeIndices[0];
      pushStep(`Polling minimum available index from freeIndices.poll() → index ${idx}.`, {
        freeRoles: { [idx]: 'ACTIVE' },
        slotRoles: { [idx]: 'ACTIVE' }
      });

      state.freeIndices.shift();
      const existingEdges = listEdges(state);
      const nextPos = nextFreePosition(state.positions, activeVerts, existingEdges);
      state.vertexToIndex[v] = idx;
      state.indexToVertex[idx] = v;
      state.positions[v] = nextPos;

      state.lastResult = makeResult('addVertex', `Added vertex ${v} at index ${idx}`, [
        segText('Added vertex '),
        segVertex(v),
        segText(` at index ${idx}`)
      ]);

      pushTransition(`Mapping ${v} → ${idx} in vertexToIndex and placing ${v} in indexToVertex[${idx}].`, {
        mapRoles: { [v]: 'NEW' },
        slotRoles: { [idx]: 'NEW' },
        nodeRoles: { [v]: 'NEW' },
        rowRoles: { [idx]: 'NEW' },
        colRoles: { [idx]: 'NEW' }
      });

      pushStep(`Vertex ${v} added at slot ${idx}; row ${idx} and column ${idx} start all false.`, {
        mapRoles: { [v]: 'NEW' },
        slotRoles: { [idx]: 'NEW' },
        nodeRoles: { [v]: 'NEW' },
        rowRoles: { [idx]: 'NEW' },
        colRoles: { [idx]: 'NEW' }
      });

      pushStep(`addVertex(${v}) returns true.`, {});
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
        pushStep(`vertexToIndex.remove(${v}) returns null; vertex ${v} does not exist.`, {});
        return recorder.toSnapshots();
      }

      // 1. Remove from vertexToIndex
      pushStep(`Locating ${v} → ${idx} in vertexToIndex to remove the vertex.`, {
        mapRoles: { [v]: 'DELETE' },
        slotRoles: { [idx]: 'DELETE' },
        nodeRoles: { [v]: 'DELETE' },
        rowRoles: { [idx]: 'DELETE' },
        colRoles: { [idx]: 'DELETE' },
        crossKeys: [v]
      });

      delete state.vertexToIndex[v];
      pushTransition(`Removed ${v} from vertexToIndex (index ${idx} retrieved).`, {
        slotRoles: { [idx]: 'DELETE' },
        nodeRoles: { [v]: 'DELETE' },
        rowRoles: { [idx]: 'DELETE' },
        colRoles: { [idx]: 'DELETE' }
      });

      // 2. Scan row & column idx in matrix and clear symmetric incident edges
      const neighbors = [];
      for (let i = 0; i < state.capacity; i++) {
        if (state.matrix[idx][i]) {
          const w = state.indexToVertex[i];
          if (w) neighbors.push({ vertex: w, index: i });
        }
      }

      if (neighbors.length === 0) {
        pushStep(`Row ${idx} and column ${idx} have no incident edges (isolated vertex ${v}).`, {
          slotRoles: { [idx]: 'DELETE' },
          nodeRoles: { [v]: 'DELETE' },
          rowRoles: { [idx]: 'DELETE' },
          colRoles: { [idx]: 'DELETE' }
        });
      } else {
        for (const nb of neighbors) {
          const w = nb.vertex;
          const j = nb.index;
          const eKey = makeEdgeKey(v, w);
          const c1 = makeCellKey(idx, j);
          const c2 = makeCellKey(j, idx);

          pushStep(
            `Found matrix[${idx}][${j}] = true (edge ${v} - ${w}): clearing symmetric entries (${idx},${j}) and (${j},${idx}).`,
            {
              slotRoles: { [idx]: 'DELETE', [j]: 'ACTIVE' },
              nodeRoles: { [v]: 'DELETE', [w]: 'ACTIVE' },
              edgeRoles: { [eKey]: 'DELETE' },
              cellRoles: { [c1]: 'DELETE', [c2]: 'DELETE' },
              crossCells: [c1, c2],
              crossEdges: [eKey]
            }
          );

          state.matrix[idx][j] = false;
          state.matrix[j][idx] = false;

          pushTransition(`Cleared edge ${v} - ${w} in matrix.`, {
            slotRoles: { [idx]: 'DELETE', [j]: 'MODIFIED' },
            nodeRoles: { [v]: 'DELETE', [w]: 'MODIFIED' },
            cellRoles: { [c1]: 'MODIFIED', [c2]: 'MODIFIED' }
          });
        }
      }

      // 3. Free indexToVertex[idx] = null (for GC) & return idx to freeIndices min-PQ
      pushStep(`Setting indexToVertex[${idx}] = null (eligible for GC) and returning ${idx} to freeIndices.`, {
        slotRoles: { [idx]: 'DELETE' },
        nodeRoles: { [v]: 'DELETE' },
        crossSlots: [idx],
        crossNodes: [v]
      });

      state.indexToVertex[idx] = null;
      delete state.positions[v];
      state.freeIndices.push(idx);
      state.freeIndices.sort((a, b) => a - b);

      state.lastResult = makeResult(
        'deleteVertex',
        `Deleted ${v} (freed slot ${idx}${neighbors.length ? `, cleared ${neighbors.length} edge(s)` : ''})`,
        [
          segText('Deleted '),
          segVertex(v),
          segText(` (freed slot ${idx}${neighbors.length ? `, cleared ${neighbors.length} edge(s)` : ''})`)
        ]
      );

      pushTransition(`Slot ${idx} cleared to null and offered back into freeIndices.`, {
        slotRoles: { [idx]: 'NEW' },
        freeRoles: { [idx]: 'NEW' }
      });

      pushStep(`deleteVertex(${v}) returns true; index ${idx} is available in freeIndices.`, {
        freeRoles: { [idx]: 'NEW' }
      });

      pushStep(`Vertex ${v} deleted cleanly.`, {});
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
        const idxU = state.vertexToIndex[u];
        const hasU = idxU !== undefined;
        state.lastResult = makeResult('addEdge', `Self-loop ${u} - ${v} rejected`, [
          segText('Self-loop '),
          ...edgeSegments(u, v),
          segText(' rejected')
        ]);
        pushStep(`Self-loops are disallowed in a simple undirected graph.`, {
          mapRoles: hasU ? { [u]: 'DELETE' } : {},
          slotRoles: hasU ? { [idxU]: 'DELETE' } : {},
          nodeRoles: hasU ? { [u]: 'DELETE' } : {},
          flashNodes: hasU ? [u] : []
        });
        pushStep(`Edge ${u} - ${v} rejected (vertices must be distinct).`, {});
        return recorder.toSnapshots();
      }

      const i1 = state.vertexToIndex[u];
      const i2 = state.vertexToIndex[v];
      if (i1 === undefined || i2 === undefined) {
        const missing = [i1 === undefined ? u : null, i2 === undefined ? v : null].filter(Boolean);
        const mapRoles = {};
        const slotRoles = {};
        const nodeRoles = {};
        if (i1 !== undefined) {
          mapRoles[u] = 'FOUND';
          slotRoles[i1] = 'FOUND';
          nodeRoles[u] = 'FOUND';
        }
        if (i2 !== undefined) {
          mapRoles[v] = 'FOUND';
          slotRoles[i2] = 'FOUND';
          nodeRoles[v] = 'FOUND';
        }
        state.lastResult = makeResult(
          'addEdge',
          `Edge ${u} - ${v} rejected: missing ${missing.join(' and ')}`,
          [
            segText('Edge '),
            ...edgeSegments(u, v),
            segText(' rejected: missing '),
            ...joinVertexListSegments(missing)
          ]
        );
        pushStep(`Both vertices must exist in vertexToIndex (missing ${missing.join(' and ')}).`, {
          mapRoles,
          slotRoles,
          nodeRoles,
          flashKeys: Object.keys(mapRoles),
          flashNodes: Object.keys(nodeRoles)
        });
        pushStep(`Cannot add edge ${u} - ${v} because ${missing.join(' and ')} is missing.`, {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);
      const c1 = makeCellKey(i1, i2);
      const c2 = makeCellKey(i2, i1);

      if (state.matrix[i1][i2]) {
        state.lastResult = makeResult('addEdge', `Edge ${u} - ${v} already exists`, [
          segText('Edge '),
          ...edgeSegments(u, v),
          segText(' already exists')
        ]);
        pushStep(`matrix[${i1}][${i2}] is already true: edge ${u} - ${v} already exists.`, {
          mapRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          slotRoles: { [i1]: 'ACTIVE', [i2]: 'ACTIVE' },
          nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
          edgeRoles: { [eKey]: 'ACTIVE' },
          cellRoles: { [c1]: 'ACTIVE', [c2]: 'ACTIVE' }
        });
        pushStep(`addEdge(${u}, ${v}) returns false.`, {});
        return recorder.toSnapshots();
      }

      pushStep(`Looked up indices in vertexToIndex: ${u} → ${i1}, ${v} → ${i2}.`, {
        mapRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        slotRoles: { [i1]: 'FOUND', [i2]: 'FOUND' },
        nodeRoles: { [u]: 'FOUND', [v]: 'FOUND' }
      });

      // Set matrix[i1][i2] = true first
      state.matrix[i1][i2] = true;
      pushStep(`Setting matrix[${i1}][${i2}] = true (${u} - ${v}).`, {
        mapRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        slotRoles: { [i1]: 'NEW', [i2]: 'ACTIVE' },
        nodeRoles: { [u]: 'NEW', [v]: 'ACTIVE' },
        cellRoles: { [c1]: 'NEW' },
        hiddenEdges: [eKey]
      });

      // Set matrix[i2][i1] = true symmetrically and draw edge
      state.matrix[i2][i1] = true;
      state.positions = maybeRefineAfterEdgeAdd(state, u, v);
      state.lastResult = makeResult('addEdge', `Added undirected edge ${u} - ${v} at [${i1}][${i2}] & [${i2}][${i1}]`, [
        segText('Added undirected edge '),
        ...edgeSegments(u, v),
        segText(` at [${i1}][${i2}] & [${i2}][${i1}]`)
      ]);

      pushTransition(`Setting matrix[${i2}][${i1}] = true symmetrically for undirected edge ${u} - ${v}.`, {
        mapRoles: { [u]: 'NEW', [v]: 'NEW' },
        slotRoles: { [i1]: 'NEW', [i2]: 'NEW' },
        nodeRoles: { [u]: 'NEW', [v]: 'NEW' },
        cellRoles: { [c1]: 'NEW', [c2]: 'NEW' },
        edgeRoles: { [eKey]: 'NEW' }
      });

      pushStep(`matrix[${i1}][${i2}] = matrix[${i2}][${i1}] = true; edge ${u} - ${v} created.`, {
        mapRoles: { [u]: 'NEW', [v]: 'NEW' },
        slotRoles: { [i1]: 'NEW', [i2]: 'NEW' },
        nodeRoles: { [u]: 'NEW', [v]: 'NEW' },
        cellRoles: { [c1]: 'NEW', [c2]: 'NEW' },
        edgeRoles: { [eKey]: 'NEW' }
      });

      pushStep(`addEdge(${u}, ${v}) returns true.`, {});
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
      if (u === v || i1 === undefined || i2 === undefined || !state.matrix[i1][i2]) {
        const mapRoles = {};
        const slotRoles = {};
        const nodeRoles = {};
        if (i1 !== undefined) {
          mapRoles[u] = 'ACTIVE';
          slotRoles[i1] = 'ACTIVE';
          nodeRoles[u] = 'ACTIVE';
        }
        if (i2 !== undefined) {
          mapRoles[v] = 'ACTIVE';
          slotRoles[i2] = 'ACTIVE';
          nodeRoles[v] = 'ACTIVE';
        }
        state.lastResult = makeResult('deleteEdge', `Edge ${u} - ${v} does not exist`, [
          segText('Edge '),
          ...edgeSegments(u, v),
          segText(' does not exist')
        ]);
        pushStep(`Edge ${u} - ${v} does not exist in matrix.`, { mapRoles, slotRoles, nodeRoles });
        pushStep(`deleteEdge(${u}, ${v}) returns false.`, {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);
      const c1 = makeCellKey(i1, i2);
      const c2 = makeCellKey(i2, i1);

      pushStep(`Located edge ${u} - ${v} via indices ${i1} and ${i2} where matrix[${i1}][${i2}] = true.`, {
        mapRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
        slotRoles: { [i1]: 'ACTIVE', [i2]: 'ACTIVE' },
        nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
        cellRoles: { [c1]: 'ACTIVE', [c2]: 'ACTIVE' },
        edgeRoles: { [eKey]: 'ACTIVE' }
      });

      pushStep(`Marking matrix[${i1}][${i2}] and matrix[${i2}][${i1}] for removal.`, {
        mapRoles: { [u]: 'DELETE', [v]: 'DELETE' },
        slotRoles: { [i1]: 'DELETE', [i2]: 'DELETE' },
        nodeRoles: { [u]: 'DELETE', [v]: 'DELETE' },
        cellRoles: { [c1]: 'DELETE', [c2]: 'DELETE' },
        crossCells: [c1, c2],
        edgeRoles: { [eKey]: 'DELETE' },
        crossEdges: [eKey]
      });

      state.matrix[i1][i2] = false;
      state.matrix[i2][i1] = false;
      state.lastResult = makeResult('deleteEdge', `Removed edge ${u} - ${v}`, [
        segText('Removed edge '),
        ...edgeSegments(u, v)
      ]);

      pushTransition(`Cleared matrix[${i1}][${i2}] = false and matrix[${i2}][${i1}] = false.`, {
        mapRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        slotRoles: { [i1]: 'MODIFIED', [i2]: 'MODIFIED' },
        nodeRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        cellRoles: { [c1]: 'MODIFIED', [c2]: 'MODIFIED' }
      });

      pushStep(`deleteEdge(${u}, ${v}) returns true.`, {});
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
        pushStep(`Vertex ${v} is not in vertexToIndex.`, {});
        return recorder.toSnapshots();
      }

      pushStep(`Looking up ${v} → ${idx} in vertexToIndex and scanning row ${idx} of matrix.`, {
        mapRoles: { [v]: 'ACTIVE' },
        slotRoles: { [idx]: 'ACTIVE' },
        nodeRoles: { [v]: 'ACTIVE' },
        rowRoles: { [idx]: 'ACTIVE' }
      });

      const neighbors = [];
      const slotRoles = { [idx]: 'ACTIVE' };
      const nodeRoles = { [v]: 'ACTIVE' };
      const edgeRoles = {};
      const cellRoles = {};
      for (let i = 0; i < state.capacity; i++) {
        if (state.matrix[idx][i] && state.indexToVertex[i]) {
          const w = state.indexToVertex[i];
          neighbors.push(w);
          slotRoles[i] = 'FOUND';
          nodeRoles[w] = 'FOUND';
          edgeRoles[makeEdgeKey(v, w)] = 'FOUND';
          cellRoles[makeCellKey(idx, i)] = 'FOUND';
        }
      }

      const outText = `successors(${v}) = ${formatSet(neighbors)}`;
      state.lastResult = makeResult('successors', outText, [
        segText('successors(', 'op'),
        segVertex(v),
        segText(') = ', 'op'),
        ...setSegments(neighbors)
      ]);
      pushStep(`${outText} (found ${neighbors.length} true entry/entries in matrix row ${idx}).`, {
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
        pushStep(`Vertex ${v} is not in vertexToIndex.`, {});
        return recorder.toSnapshots();
      }

      pushStep(`Scanning matrix row ${idx} for vertex ${v} to count incident edges.`, {
        mapRoles: { [v]: 'ACTIVE' },
        slotRoles: { [idx]: 'ACTIVE' },
        nodeRoles: { [v]: 'ACTIVE' },
        rowRoles: { [idx]: 'ACTIVE' }
      });

      const neighbors = getNeighborsFromMatrix(state, v);
      const deg = neighbors.length;
      const slotRoles = { [idx]: 'FOUND' };
      const nodeRoles = { [v]: 'ACTIVE' };
      const edgeRoles = {};
      const cellRoles = {};
      for (let i = 0; i < state.capacity; i++) {
        if (state.matrix[idx][i] && state.indexToVertex[i]) {
          const w = state.indexToVertex[i];
          slotRoles[i] = 'FOUND';
          nodeRoles[w] = 'FOUND';
          edgeRoles[makeEdgeKey(v, w)] = 'FOUND';
          cellRoles[makeCellKey(idx, i)] = 'FOUND';
        }
      }

      const outText = `degree(${v}) = ${deg}`;
      state.lastResult = makeResult('degree', `${outText}  (${formatSet(neighbors)})`, [
        segText('degree(', 'op'),
        segVertex(v),
        segText(`) = ${deg}  (`, 'op'),
        ...setSegments(neighbors),
        segText(')', 'op')
      ]);
      pushStep(`Counted ${deg} true entries in matrix[${idx}][0..${state.capacity - 1}]: ${outText}.`, {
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
      pushStep('Collecting vertices from vertexToIndex.keySet().', {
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
        pushStep(`Added ${v} to result set → ${formatSet(acc)}.`, {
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
      if (getActiveVertices(state).length === 0 || allEdges.length === 0) {
        state.lastResult = finalResult;
        pushStep('No edges in matrix: edges() = ∅.', {});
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
      pushStep('Scanning matrix upper triangle (j ≥ i) while skipping null slots in indexToVertex.', {
        querySet: {
          op: 'edges',
          label: 'edges() =',
          items: [],
          activeIndex: -1,
          statusTag: 'Upper triangle j ≥ i',
          statusSegments: [segText('Upper triangle j ≥ i')]
        }
      });

      for (let i = 0; i < state.capacity; i++) {
        const u = state.indexToVertex[i];
        if (!u) {
          // Mention first contiguous free-slot skip briefly if any active rows remain
          const hasRemaining = state.indexToVertex.slice(i + 1).some(Boolean);
          if (hasRemaining) {
            pushStep(`indexToVertex[${i}] == null → skip free slot ${i}.`, {
              slotRoles: { [i]: 'ACTIVE' },
              rowRoles: { [i]: 'ACTIVE' },
              cellRoles: { ...foundCells },
              edgeRoles: { ...foundEdges },
              querySet: {
                op: 'edges',
                label: 'edges() =',
                items: accEdges.slice(),
                activeIndex: -1,
                statusTag: `Skip null [${i}]`,
                statusSegments: [segText(`Skip null [${i}]`)]
              }
            });
          }
          continue;
        }

        const rowHits = [];
        for (let j = i + 1; j < state.capacity; j++) {
          if (state.matrix[i][j] && state.indexToVertex[j]) {
            rowHits.push({ j, w: state.indexToVertex[j] });
          }
        }

        pushStep(
          rowHits.length > 0
            ? `Scanning row ${i} (${u}) for j ≥ ${i}: found ${rowHits.length} edge(s).`
            : `Scanning row ${i} (${u}) for j ≥ ${i}: no upper-triangle edges.`,
          {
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
          }
        );

        for (const hit of rowHits) {
          const j = hit.j;
          const w = hit.w;
          const pairLabel = `${u} - ${w}`;
          const canonical = u < w ? [u, w] : [w, u];
          const eKey = makeEdgeKey(u, w);
          const cKey = makeCellKey(i, j);

          foundCells[cKey] = 'FOUND';
          foundEdges[eKey] = 'FOUND';
          accEdges.push(pairLabel);
          accPairs.push([u, w]);
          state.lastResult = makeResult('edges', `edges() = {${accEdges.join(', ')}}`, [
            segText('edges() = ', 'op'),
            ...edgeSetSegments(accPairs)
          ]);

          pushStep(`matrix[${i}][${j}] = true → collect edge ${u} - ${w} from indexToVertex[${i}] and indexToVertex[${j}].`, {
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
        }
      }

      state.lastResult = finalResult;
      pushStep(`${outText} (${allEdges.length} undirected edge${allEdges.length === 1 ? '' : 's'}).`, {});
      return recorder.toSnapshots();
    }

    function queryNumVertices() {
      resetTrace();
      const verts = getActiveVertices(state);
      const total = verts.length;
      const outText = `numVertices() = ${total}`;
      const finalResult = makeResult('numVertices', outText, [
        segText('numVertices() = ', 'op'),
        segText(String(total))
      ]);

      if (total === 0) {
        state.lastResult = finalResult;
        pushStep('No non-null slots in indexToVertex (no stored counter): numVertices() = 0.', {});
        return recorder.toSnapshots();
      }

      let count = 0;
      const foundSlots = {};
      const foundNodes = {};
      const foundMaps = {};
      const countedItems = [];

      state.lastResult = makeResult('numVertices', 'numVertices() = 0', [
        segText('numVertices() = ', 'op'),
        segText('0')
      ]);

      pushStep('Count is NOT stored: counting occupied non-null slots in indexToVertex[0..cap-1].', {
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

      for (let i = 0; i < state.capacity; i++) {
        const v = state.indexToVertex[i];
        if (!v) continue;
        count += 1;
        countedItems.push(v);
        foundSlots[i] = 'FOUND';
        foundNodes[v] = 'FOUND';
        foundMaps[v] = 'FOUND';
        state.lastResult = makeResult('numVertices', `numVertices() = ${count}`, [
          segText('numVertices() = ', 'op'),
          segText(String(count))
        ]);
        pushStep(`indexToVertex[${i}] = ${v} ≠ null → count = ${count}.`, {
          slotRoles: { ...foundSlots, [i]: 'ACTIVE' },
          mapRoles: { ...foundMaps, [v]: 'ACTIVE' },
          nodeRoles: { ...foundNodes, [v]: 'ACTIVE' },
          querySet: {
            op: 'numVertices',
            label: 'numVertices() =',
            items: countedItems.slice(),
            activeIndex: countedItems.length - 1,
            activeMode: 'NEW',
            candidate: v,
            countValue: count,
            statusTag: `Count = ${count}`,
            statusSegments: [segText(`Count = ${count} (`), segVertex(v), segText(')')]
          }
        });
      }

      state.lastResult = finalResult;
      pushStep(`Computed ${outText} (without a stored vertex counter).`, {});
      return recorder.toSnapshots();
    }

    function queryNumEdges() {
      resetTrace();
      const allEdges = listEdges(state);
      const totalEdges = allEdges.length;
      const outText = `numEdges() = ${totalEdges}`;
      const finalResult = makeResult('numEdges', outText, [
        segText('numEdges() = ', 'op'),
        segText(String(totalEdges))
      ]);

      if (getActiveVertices(state).length === 0) {
        state.lastResult = finalResult;
        pushStep('The graph is empty: numEdges() = 0.', {});
        return recorder.toSnapshots();
      }

      let count = 0;
      const foundCells = {};
      const foundEdges = {};
      const termList = [];

      state.lastResult = makeResult('numEdges', 'numEdges() = 0', [
        segText('numEdges() = ', 'op'),
        segText('0')
      ]);

      pushStep('Edge count is NOT stored: counting true cells in matrix upper triangle (i < j).', {
        querySet: {
          op: 'numEdges',
          label: 'numEdges() =',
          items: [],
          activeIndex: -1,
          countValue: 0,
          statusTag: 'Count = 0',
          statusSegments: [segText('Count = 0')]
        }
      });

      for (let i = 0; i < state.capacity; i++) {
        const u = state.indexToVertex[i];
        if (!u) continue;
        let rowTrue = 0;
        const rowCells = {};
        const rowEdges = {};
        for (let j = i + 1; j < state.capacity; j++) {
          if (state.matrix[i][j] && state.indexToVertex[j]) {
            rowTrue += 1;
            const cKey = makeCellKey(i, j);
            const eKey = makeEdgeKey(u, state.indexToVertex[j]);
            foundCells[cKey] = 'FOUND';
            foundEdges[eKey] = 'FOUND';
            rowCells[cKey] = 'FOUND';
            rowEdges[eKey] = 'FOUND';
          }
        }
        count += rowTrue;
        termList.push(`${u}:${rowTrue}`);
        state.lastResult = makeResult('numEdges', `numEdges() = ${count}`, [
          segText('numEdges() = ', 'op'),
          segText(String(count))
        ]);
        pushStep(`Row ${i} (${u}) upper triangle contributes ${rowTrue} edge(s) (running total = ${count}).`, {
          slotRoles: { [i]: 'ACTIVE' },
          nodeRoles: { [u]: 'ACTIVE' },
          rowRoles: { [i]: 'ACTIVE' },
          cellRoles: { ...foundCells, ...rowCells },
          edgeRoles: { ...foundEdges, ...rowEdges },
          querySet: {
            op: 'numEdges',
            label: 'count =',
            items: termList.slice(),
            activeIndex: termList.length - 1,
            activeMode: 'NEW',
            candidate: u,
            countValue: count,
            statusTag: `Total = ${count}`,
            statusSegments: [segText(`+${rowTrue} from `), segVertex(u), segText(` → ${count}`)]
          }
        });
      }

      state.lastResult = finalResult;
      pushStep(`Computed ${outText} by scanning upper triangle of matrix (without a stored edge counter).`, {});
      return recorder.toSnapshots();
    }

    function selectPreset(presetId) {
      resetTrace();
      state = createEmptyState(presetId);
      const name = presetId === 'empty'
        ? 'Empty Graph'
        : (PRESETS.find(p => p.id === state.presetId)?.name || 'preset');
      pushStep(`Loaded ${name} (capacity = ${state.capacity}).`, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function randomize(rng) {
      resetTrace();
      state = buildRandomState(rng);
      pushStep(
        `Generated random graph (capacity = ${state.capacity}, freeIndices = [${state.freeIndices.join(', ')}]).`,
        {},
        { pause: 0 }
      );
      return recorder.toSnapshots();
    }

    function clearGraph() {
      resetTrace();
      state = createEmptyState('empty');
      state.lastResult = makeResult('clear', `Graph cleared (capacity reset to ${INITIAL_CAPACITY})`, [
        segText(`Graph cleared (capacity reset to ${INITIAL_CAPACITY})`)
      ]);
      pushStep(`Cleared all vertices and edges; reset matrix to ${INITIAL_CAPACITY}×${INITIAL_CAPACITY}.`, {}, { pause: 0 });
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
