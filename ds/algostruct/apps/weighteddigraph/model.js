(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.weighteddigraph = domains.weighteddigraph || {});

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
        ['A', 'B', 4],
        ['B', 'A', 2],
        ['A', 'C', 6],
        ['B', 'C', 3],
        ['B', 'D', 10],
        ['C', 'D', 1]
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
      name: 'Cycle & Sink (A–F)',
      vertices: ['A', 'B', 'C', 'D', 'E', 'F'],
      positions: {
        A: { x: 0.20, y: 0.28 },
        B: { x: 0.52, y: 0.16 },
        C: { x: 0.52, y: 0.78 },
        D: { x: 0.20, y: 0.72 },
        E: { x: 0.82, y: 0.28 },
        F: { x: 0.82, y: 0.74 }
      },
      edges: [
        ['A', 'B', 3],
        ['B', 'C', 8],
        ['C', 'D', 6],
        ['D', 'A', 4],
        ['B', 'E', 7],
        ['E', 'C', 2]
      ]
    }
  ]);

  function sortVertexIds(list) {
    return list.slice().sort((a, b) => a.localeCompare(b));
  }

  function sortEntries(entries) {
    return (entries || []).slice().sort((a, b) => a.v.localeCompare(b.v));
  }

  function normalizeVertexLabel(raw) {
    const clean = String(raw ?? '').trim().toUpperCase();
    if (!clean) return null;
    if (!/^[A-Z][A-Z0-9]{0,2}$/.test(clean)) return null;
    return clean;
  }

  function normalizeWeight(raw) {
    const str = String(raw ?? '').trim();
    if (!/^-?\d+$/.test(str)) return null;
    const num = Number(str);
    if (!Number.isFinite(num) || num < -999 || num > 9999) return null;
    return num;
  }

  function makeEdgeKey(u, v) {
    return `${u}->${v}`;
  }

  function cloneState(st) {
    const vertices = sortVertexIds(st?.vertices || []);
    const adj = {};
    const positions = {};
    for (const v of vertices) {
      adj[v] = sortEntries((st.adj?.[v] || []).map(e => ({ v: e.v, w: e.w })));
      const p = st.positions?.[v] || { x: 0.5, y: 0.5 };
      positions[v] = { x: p.x, y: p.y };
    }
    return {
      presetId: st?.presetId || 'custom',
      vertices,
      adj,
      positions,
      lastResult: st?.lastResult
        ? {
            op: st.lastResult.op,
            text: st.lastResult.text,
            segments: st.lastResult.segments ? st.lastResult.segments.map(s => ({ ...s })) : null,
            role: st.lastResult.role || 'neutral'
          }
        : null
    };
  }

  function listEdges(st) {
    const edges = [];
    if (!st || !st.vertices) return edges;
    for (const u of st.vertices) {
      for (const entry of st.adj?.[u] || []) {
        edges.push([u, entry.v, entry.w]);
      }
    }
    edges.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    return edges;
  }

  function getEdgeEntry(st, u, v) {
    const list = st?.adj?.[u] || [];
    return list.find(e => e.v === v) || null;
  }

  function getPredecessors(st, targetV) {
    const preds = [];
    if (!st || !st.vertices) return preds;
    for (const u of st.vertices) {
      const entry = getEdgeEntry(st, u, targetV);
      if (entry) preds.push({ v: u, w: entry.w });
    }
    return sortEntries(preds);
  }

  function formatSet(items) {
    if (!items || items.length === 0) return '∅';
    return `{ ${items.join(', ')} }`;
  }

  function formatDict(entries) {
    if (!entries || entries.length === 0) return '∅';
    return `{ ${entries.map(e => `${e.v} → ${e.w}`).join(', ')} }`;
  }

  function formatWeightedPairs(entries) {
    if (!entries || entries.length === 0) return '∅';
    return `{ ${entries.map(e => `(${e.v}, ${e.w})`).join(', ')} }`;
  }

  function formatEdgesSet(edges) {
    if (!edges || edges.length === 0) return '∅';
    return `{ ${edges.map(([u, v, w]) => `(${u} → ${v}, ${w})`).join(', ')} }`;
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
      const score =
        minVertDist * 2.2 +
        Math.min(minEdgeDist, 0.22) * 1.4 +
        0.04 * (1 - Math.hypot(c.x - 0.5, c.y - 0.5));
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  function createEmptyState(presetId = null) {
    if (!presetId || presetId === 'empty') {
      return { presetId: 'custom', vertices: [], adj: {}, positions: {}, lastResult: null };
    }
    const preset = PRESETS.find(p => p.id === presetId) || PRESETS[0];
    const adj = {};
    const positions = {};
    for (const v of preset.vertices) {
      adj[v] = [];
      positions[v] = { ...preset.positions[v] };
    }
    for (const [u, v, w] of preset.edges) {
      if (!adj[u] || !adj[v]) continue;
      if (!adj[u].some(e => e.v === v)) adj[u].push({ v, w });
    }
    for (const v of preset.vertices) {
      adj[v] = sortEntries(adj[v]);
    }
    const graphLayout = AlgoStruct.families?.graphLayout;
    const finalPositions = graphLayout
      ? graphLayout.computeGraphLayout(preset.vertices, preset.edges, { aspect: 1.25 })
      : positions;
    return {
      presetId: preset.id,
      vertices: sortVertexIds(preset.vertices),
      adj,
      positions: finalPositions,
      lastResult: null
    };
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

  function dictEntrySegments(v, w) {
    return [segVertex(v), segText(' → ', 'op'), segText(String(w))];
  }

  function pairTupleSegments(v, w) {
    return [segText('('), segVertex(v), segText(', '), segText(String(w)), segText(')')];
  }

  function edgeTupleSegments(u, v, w) {
    return [
      segText('('),
      segVertex(u),
      segText(' → ', 'op'),
      segVertex(v),
      segText(', '),
      segText(String(w)),
      segText(')')
    ];
  }

  function weightedPairSetSegments(entries) {
    if (!entries || entries.length === 0) return [segText('∅', 'muted')];
    const out = [segText('{ ')];
    entries.forEach((e, idx) => {
      out.push(...pairTupleSegments(e.v, e.w));
      if (idx < entries.length - 1) out.push(segText(', '));
    });
    out.push(segText(' }'));
    return out;
  }

  function edgeSetSegments(edges) {
    if (!edges || edges.length === 0) return [segText('∅', 'muted')];
    const out = [segText('{ ')];
    edges.forEach(([u, v, w], idx) => {
      out.push(...edgeTupleSegments(u, v, w));
      if (idx < edges.length - 1) out.push(segText(', '));
    });
    out.push(segText(' }'));
    return out;
  }

  function makeResult(op, text, segments, role = 'neutral') {
    return { op, text, segments, role };
  }

  function emptyMeta(overrides = {}) {
    return {
      nodeRoles: {},
      keyRoles: {},
      dictRoles: {},
      arrowRoles: {},
      edgeRoles: {},
      tokenRoles: {},
      flashNodes: [],
      flashKeys: [],
      crossNodes: [],
      crossKeys: [],
      crossDicts: [],
      crossEdges: [],
      crossTokens: {},
      hiddenVertices: [],
      hiddenEdges: [],
      hiddenDictTokens: {},
      querySet: null,
      resultLabel: '',
      resultText: '',
      resultRole: 'neutral',
      resultTone: 'neutral',
      ...overrides
    };
  }

  function createModel(initialState) {
    let state = cloneState(initialState || createEmptyState('sample'));
    let recorder = new core.TraceRecorder(null, null, '', 0, { empty: true });

    function resetTrace() {
      recorder = new core.TraceRecorder(null, null, '', 0, { empty: true });
    }

    function pushStep(text, meta = {}, opts = {}) {
      recorder.step(cloneState(state), text, {
        meta: emptyMeta(meta),
        pause: opts.pause,
        speed: opts.speed
      });
    }

    function pushTransition(text = '', meta = {}, opts = {}) {
      recorder.transition(cloneState(state), text, {
        meta: emptyMeta(meta),
        keepStatus: opts.keepStatus !== undefined ? opts.keepStatus : true,
        speed: opts.speed
      });
    }

    function showCurrent(text = 'Ready.') {
      resetTrace();
      pushStep(text, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function addVertex(rawU) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      if (!u) {
        pushStep('Enter a valid uppercase vertex label (e.g. A..Z).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      if (state.adj[u]) {
        const resText = `Already defined: successorsOf[${u}] = ${formatDict(state.adj[u])}`;
        state.lastResult = makeResult(
          'addVertex',
          resText,
          [segText('Already defined: '), segVertex(u), segText(` → ${formatDict(state.adj[u])}`)],
          'active'
        );
        pushStep(`Checking successorsOf.isDefinedAt(${u}) → true.`, {
          nodeRoles: { [u]: 'ACTIVE' },
          keyRoles: { [u]: 'ACTIVE' },
          dictRoles: { [u]: 'ACTIVE' },
          arrowRoles: { [u]: 'ACTIVE' },
          flashNodes: [u],
          flashKeys: [u],
          resultLabel: `addVertex(${u})`,
          resultText: resText,
          resultRole: 'active'
        });
        pushStep(`Vertex ${u} already exists in successorsOf; digraph unchanged.`, {});
        return recorder.toSnapshots();
      }

      if (state.vertices.length >= MAX_VERTICES) {
        const resText = `Limit reached (${MAX_VERTICES} vertices)`;
        state.lastResult = makeResult('addVertex', resText, [segText(resText)], 'delete');
        pushStep(`addVertex(${u}): maximum of ${MAX_VERTICES} vertices reached.`, {
          resultLabel: `addVertex(${u})`,
          resultText: resText,
          resultRole: 'delete'
        }, { pause: 0 });
        return recorder.toSnapshots();
      }

      pushStep(`Checking successorsOf.isDefinedAt(${u}) → false.`, {
        resultLabel: `addVertex(${u})`,
        resultText: `Not in successorsOf; preparing empty inner dictionary ∅`,
        resultRole: 'active'
      });

      const edges = listEdges(state);
      const pos = nextFreePosition(state.positions, state.vertices, edges);
      state.vertices = sortVertexIds([...state.vertices, u]);
      state.adj[u] = [];
      state.positions[u] = pos;

      pushTransition(`Preparing outer dictionary entry for vertex ${u}.`, {
        hiddenVertices: [u],
        resultLabel: `addVertex(${u})`,
        resultText: `Allocating slot for ${u} → ∅`,
        resultRole: 'active'
      });

      state.lastResult = makeResult(
        'addVertex',
        `Added vertex ${u} → ∅`,
        [segText('Added vertex '), segVertex(u), segText(' → ', 'op'), segText('∅', 'muted')],
        'new'
      );

      pushTransition(`Inserting ${u} → HashDictionary.empty() (∅).`, {
        nodeRoles: { [u]: 'NEW' },
        keyRoles: { [u]: 'NEW' },
        dictRoles: { [u]: 'NEW' },
        arrowRoles: { [u]: 'NEW' },
        resultLabel: `addVertex(${u})`,
        resultText: `successorsOf.insert(${u}, HashDictionary.empty()) → ∅`,
        resultRole: 'new'
      });

      pushStep(`Inserted vertex ${u} mapped to empty inner dictionary ∅.`, {
        nodeRoles: { [u]: 'NEW' },
        keyRoles: { [u]: 'NEW' },
        dictRoles: { [u]: 'NEW' },
        arrowRoles: { [u]: 'NEW' },
        flashNodes: [u],
        flashKeys: [u],
        resultLabel: `addVertex(${u})`,
        resultText: `successorsOf.insert(${u}, HashDictionary.empty()) → ∅`,
        resultRole: 'new'
      });

      pushStep(
        `Vertex ${u} added (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`,
        {}
      );
      return recorder.toSnapshots();
    }

    function deleteVertex(rawU) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      if (!u) {
        pushStep('Enter a valid uppercase vertex label (e.g. A..Z).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      if (!state.adj[u]) {
        const resText = `Vertex ${u} is not in successorsOf`;
        state.lastResult = makeResult(
          'deleteVertex',
          resText,
          [segText('Vertex '), segVertex(u), segText(' is not in successorsOf')],
          'delete'
        );
        pushStep(`deleteVertex(${u}): ${u} is not in successorsOf (no-op).`, {
          resultLabel: `deleteVertex(${u})`,
          resultText: resText,
          resultRole: 'delete'
        });
        pushStep('Ready.', {});
        return recorder.toSnapshots();
      }

      const outgoing = state.adj[u].slice();
      const otherVertices = state.vertices.filter(v => v !== u);
      let incomingRemoved = 0;

      pushStep(
        `Marking vertex ${u} for removal; scanning remaining inner dictionaries for incoming edges to ${u}.`,
        {
          nodeRoles: { [u]: 'DELETE' },
          keyRoles: { [u]: 'DELETE' },
          dictRoles: { [u]: 'DELETE' },
          arrowRoles: { [u]: 'DELETE' },
          resultLabel: `deleteVertex(${u})`,
          resultText: `Scanning incoming edges → ${u} before deleting successorsOf[${u}]`,
          resultRole: 'delete'
        }
      );

      for (const src of otherVertices) {
        const incEntry = getEdgeEntry(state, src, u);
        if (!incEntry) {
          pushStep(`Scanning d[${src}] = ${formatDict(state.adj[src])}: no entry for ${u}.`, {
            nodeRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
            keyRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
            dictRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
            arrowRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
            resultLabel: `deleteVertex(${u})`,
            resultText: `d[${src}].isDefinedAt(${u}) → false`,
            resultRole: 'active'
          });
          continue;
        }

        const eKey = makeEdgeKey(src, u);
        pushStep(`Found incoming edge (${src} → ${u}, ${incEntry.w}) inside d[${src}].`, {
          nodeRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
          keyRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
          dictRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
          arrowRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
          tokenRoles: { [src]: { [u]: 'DELETE' } },
          edgeRoles: { [eKey]: 'DELETE' },
          resultLabel: `deleteVertex(${u})`,
          resultText: `d[${src}].delete(${u})  (removing ${u} → ${incEntry.w})`,
          resultRole: 'delete'
        });

        pushStep(`Removing (${u} → ${incEntry.w}) from d[${src}] and edge (${src} → ${u}).`, {
          nodeRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
          keyRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
          dictRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
          arrowRoles: { [u]: 'DELETE', [src]: 'ACTIVE' },
          tokenRoles: { [src]: { [u]: 'DELETE' } },
          crossTokens: { [src]: [u] },
          edgeRoles: { [eKey]: 'DELETE' },
          crossEdges: [eKey],
          resultLabel: `deleteVertex(${u})`,
          resultText: `d[${src}].delete(${u})`,
          resultRole: 'delete'
        });

        state.adj[src] = state.adj[src].filter(e => e.v !== u);
        incomingRemoved += 1;

        pushTransition(`Removed ${u} from d[${src}].`, {
          nodeRoles: { [u]: 'DELETE', [src]: 'MODIFIED' },
          keyRoles: { [u]: 'DELETE', [src]: 'MODIFIED' },
          dictRoles: { [u]: 'DELETE', [src]: 'MODIFIED' },
          arrowRoles: { [u]: 'DELETE', [src]: 'MODIFIED' },
          resultLabel: `deleteVertex(${u})`,
          resultText: `d[${src}] = ${formatDict(state.adj[src])}`,
          resultRole: 'active'
        });
      }

      // Remove u's outgoing edges and dictionary entry LAST
      const outCrossEdges = outgoing.map(e => makeEdgeKey(u, e.v));
      pushStep(
        `All incoming edges removed; deleting key ${u} and its ${outgoing.length} outgoing edge(s) last.`,
        {
          nodeRoles: { [u]: 'DELETE' },
          keyRoles: { [u]: 'DELETE' },
          dictRoles: { [u]: 'DELETE' },
          arrowRoles: { [u]: 'DELETE' },
          edgeRoles: Object.fromEntries(outCrossEdges.map(k => [k, 'DELETE'])),
          crossKeys: [u],
          crossDicts: [u],
          crossNodes: [u],
          crossEdges: outCrossEdges,
          resultLabel: `deleteVertex(${u})`,
          resultText: `successorsOf.delete(${u})`,
          resultRole: 'delete'
        }
      );

      const totalRemoved = incomingRemoved + outgoing.length;
      delete state.adj[u];
      delete state.positions[u];
      state.vertices = state.vertices.filter(v => v !== u);

      const finalMsg = `Removed vertex ${u}${totalRemoved ? ` and ${totalRemoved} directed edge(s)` : ''}`;
      state.lastResult = makeResult(
        'deleteVertex',
        finalMsg,
        [
          segText('Removed vertex '),
          segVertex(u),
          ...(totalRemoved ? [segText(` and ${totalRemoved} directed edge(s)`)] : [])
        ],
        'neutral'
      );

      pushTransition(`Removing ${u} from successorsOf.`, {
        resultLabel: `deleteVertex(${u})`,
        resultText: `Done. |V| = ${state.vertices.length}, |E| = ${listEdges(state).length}`,
        resultRole: 'neutral'
      });

      pushStep(
        `Deleted vertex ${u} (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length}).`,
        {}
      );
      return recorder.toSnapshots();
    }

    function addDiEdge(rawU, rawV, rawW) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      const v = normalizeVertexLabel(rawV);
      const w = normalizeWeight(rawW);
      if (!u || !v) {
        pushStep('Enter valid uppercase labels for u and v.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (w === null) {
        pushStep('Enter a valid integer weight w (-999..9999).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      if (!state.adj[u]) {
        const resText = `GraphException: source vertex ${u} is not in digraph`;
        state.lastResult = makeResult('addDiEdge', resText, [segText(resText)], 'delete');
        pushStep(`Looking up successorsOf.valueOf(${u}) → null (GraphException).`, {
          resultLabel: `addDiEdge(${u}, ${v}, ${w})`,
          resultText: resText,
          resultRole: 'delete'
        });
        pushStep('Ready.', {});
        return recorder.toSnapshots();
      }

      pushStep(`Looking up successorsOf.valueOf(${u}) → found.`, {
        nodeRoles: { [u]: 'FOUND' },
        keyRoles: { [u]: 'FOUND' },
        dictRoles: { [u]: 'FOUND' },
        arrowRoles: { [u]: 'FOUND' },
        resultLabel: `addDiEdge(${u}, ${v}, ${w})`,
        resultText: `Found d[${u}] = ${formatDict(state.adj[u])}`,
        resultRole: 'found'
      });

      if (!state.adj[v]) {
        const resText = `GraphException: destination vertex ${v} is not in digraph`;
        state.lastResult = makeResult('addDiEdge', resText, [segText(resText)], 'delete');
        pushStep(`Checking successorsOf.isDefinedAt(${v}) → false (GraphException).`, {
          nodeRoles: { [u]: 'FOUND' },
          keyRoles: { [u]: 'FOUND' },
          dictRoles: { [u]: 'FOUND' },
          arrowRoles: { [u]: 'FOUND' },
          resultLabel: `addDiEdge(${u}, ${v}, ${w})`,
          resultText: resText,
          resultRole: 'delete'
        });
        pushStep('Ready.', {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);
      const existing = getEdgeEntry(state, u, v);
      const isUpdate = Boolean(existing);
      const oldW = existing ? existing.w : null;
      const role = isUpdate ? 'MODIFIED' : 'NEW';
      const resRole = isUpdate ? 'active' : 'new';

      pushStep(`Confirmed destination ${v} ∈ V.`, {
        nodeRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        keyRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        dictRoles: { [u]: 'FOUND' },
        arrowRoles: { [u]: 'FOUND' },
        edgeRoles: isUpdate ? { [eKey]: 'ACTIVE' } : {},
        resultLabel: `addDiEdge(${u}, ${v}, ${w})`,
        resultText: isUpdate
          ? `Edge (${u} → ${v}) exists (w = ${oldW}); overwriting in d[${u}] only`
          : `Inserting (${v} → ${w}) into d[${u}] only (asymmetric)`,
        resultRole: isUpdate ? 'active' : 'found'
      });

      if (isUpdate) {
        state.adj[u] = sortEntries(state.adj[u].map(e => (e.v === v ? { v, w } : e)));
      } else {
        state.adj[u] = sortEntries([...state.adj[u], { v, w }]);
      }

      const finalMsg = isUpdate
        ? `Updated directed edge (${u} → ${v}): ${oldW} → ${w}`
        : `Added directed edge (${u} → ${v}, ${w})`;
      state.lastResult = makeResult(
        'addDiEdge',
        finalMsg,
        isUpdate
          ? [
              segText('Updated directed edge ('),
              segVertex(u),
              segText(' → ', 'op'),
              segVertex(v),
              segText(`): ${oldW} → ${w}`)
            ]
          : [segText('Added directed edge '), ...edgeTupleSegments(u, v, w)],
        resRole
      );

      pushTransition(
        isUpdate
          ? `d[${u}].insert(${v}, ${w}) — overwriting weight ${oldW} → ${w}.`
          : `d[${u}].insert(${v}, ${w}) — adding (${v} → ${w}) to d[${u}].`,
        {
          nodeRoles: { [u]: 'ACTIVE', [v]: 'FOUND' },
          keyRoles: { [u]: 'ACTIVE', [v]: 'FOUND' },
          dictRoles: { [u]: 'ACTIVE' },
          arrowRoles: { [u]: 'ACTIVE' },
          tokenRoles: isUpdate ? { [u]: { [v]: 'MODIFIED' } } : {},
          hiddenDictTokens: isUpdate ? {} : { [u]: [v] },
          hiddenEdges: isUpdate ? [] : [eKey],
          edgeRoles: isUpdate ? { [eKey]: 'ACTIVE' } : {},
          resultLabel: `addDiEdge(${u}, ${v}, ${w})`,
          resultText: `d[${u}].insert(${v}, ${w})`,
          resultRole: 'active'
        }
      );

      pushStep(
        isUpdate
          ? `Updated (${v} → ${w}) in d[${u}]; reverse edge (${v} → ${u}) unaffected.`
          : `Inserted (${v} → ${w}) in d[${u}]; directed edge (${u} → ${v}, ${w}) created.`,
        {
          nodeRoles: { [u]: role, [v]: role },
          keyRoles: { [u]: role, [v]: 'FOUND' },
          dictRoles: { [u]: role },
          arrowRoles: { [u]: role },
          tokenRoles: { [u]: { [v]: role } },
          edgeRoles: { [eKey]: role },
          resultLabel: `addDiEdge(${u}, ${v}, ${w})`,
          resultText: finalMsg,
          resultRole: resRole
        }
      );

      pushStep(
        `${isUpdate ? 'Updated' : 'Added'} directed edge (${u} → ${v}, ${w}). (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length})`,
        {}
      );
      return recorder.toSnapshots();
    }

    function deleteDiEdge(rawU, rawV) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      const v = normalizeVertexLabel(rawV);
      if (!u || !v) {
        pushStep('Enter valid uppercase labels for u and v.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      const hasU = Boolean(state.adj[u]);
      const existing = hasU ? getEdgeEntry(state, u, v) : null;

      if (!existing) {
        const resText = `Directed edge (${u} → ${v}) not present`;
        state.lastResult = makeResult(
          'deleteDiEdge',
          resText,
          [segText('Directed edge ('), segVertex(u), segText(' → ', 'op'), segVertex(v), segText(') not present')],
          'delete'
        );
        pushStep(
          hasU
            ? `Looking up d[${u}]: no entry for ${v}.`
            : `Looking up successorsOf.valueOf(${u}) → null (nothing to delete).`,
          {
            nodeRoles: hasU ? { [u]: 'ACTIVE' } : {},
            keyRoles: hasU ? { [u]: 'ACTIVE' } : {},
            dictRoles: hasU ? { [u]: 'ACTIVE' } : {},
            resultLabel: `deleteDiEdge(${u}, ${v})`,
            resultText: resText,
            resultRole: 'delete'
          }
        );
        pushStep('Digraph remains unchanged.', {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);

      pushStep(`Locating directed edge (${u} → ${v}, ${existing.w}) in d[${u}].`, {
        nodeRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        keyRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        dictRoles: { [u]: 'DELETE' },
        arrowRoles: { [u]: 'DELETE' },
        tokenRoles: { [u]: { [v]: 'DELETE' } },
        edgeRoles: { [eKey]: 'DELETE' },
        resultLabel: `deleteDiEdge(${u}, ${v})`,
        resultText: `d[${u}].delete(${v})  (removing ${v} → ${existing.w})`,
        resultRole: 'delete'
      });

      pushStep(`Removing (${v} → ${existing.w}) from d[${u}] (reverse edge unaffected).`, {
        nodeRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        keyRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        dictRoles: { [u]: 'DELETE' },
        arrowRoles: { [u]: 'DELETE' },
        tokenRoles: { [u]: { [v]: 'DELETE' } },
        crossTokens: { [u]: [v] },
        edgeRoles: { [eKey]: 'DELETE' },
        crossEdges: [eKey],
        resultLabel: `deleteDiEdge(${u}, ${v})`,
        resultText: `d[${u}].delete(${v})`,
        resultRole: 'delete'
      });

      state.adj[u] = state.adj[u].filter(e => e.v !== v);
      const finalMsg = `Removed directed edge (${u} → ${v}); vertices remain in V`;
      state.lastResult = makeResult(
        'deleteDiEdge',
        finalMsg,
        [
          segText('Removed directed edge ('),
          segVertex(u),
          segText(' → ', 'op'),
          segVertex(v),
          segText('); vertices remain in V')
        ],
        'neutral'
      );

      pushTransition(`Removed ${v} from d[${u}].`, {
        nodeRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
        keyRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
        dictRoles: { [u]: 'MODIFIED' },
        arrowRoles: { [u]: 'MODIFIED' },
        resultLabel: `deleteDiEdge(${u}, ${v})`,
        resultText: `d[${u}] = ${formatDict(state.adj[u])}`,
        resultRole: 'active'
      });

      pushStep(
        `Directed edge (${u} → ${v}) deleted (d[${u}] = ${formatDict(state.adj[u])}).`,
        {}
      );
      return recorder.toSnapshots();
    }

    function querySuccessors(rawU) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      if (!u) {
        pushStep('Enter a valid uppercase vertex label (e.g. A).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (!state.adj[u]) {
        const resText = `GraphException: ${u} not in digraph`;
        state.lastResult = makeResult('successors', resText, [segText(resText)], 'delete');
        pushStep(`successors(${u}): successorsOf.valueOf(${u}) → null (GraphException).`, {
          resultLabel: `successors(${u})`,
          resultText: resText,
          resultRole: 'delete'
        });
        return recorder.toSnapshots();
      }

      const entries = state.adj[u].slice();
      const finalText = formatWeightedPairs(entries);
      const finalResult = makeResult(
        'successors',
        `successors(${u}) = ${finalText}`,
        [segText('successors(', 'op'), segVertex(u), segText(') = ', 'op'), ...weightedPairSetSegments(entries)],
        'found'
      );

      pushStep(`Looking up d[${u}] = successorsOf.valueOf(${u}).`, {
        nodeRoles: { [u]: 'ACTIVE' },
        keyRoles: { [u]: 'ACTIVE' },
        dictRoles: { [u]: 'ACTIVE' },
        arrowRoles: { [u]: 'ACTIVE' },
        querySet: {
          op: 'successors',
          label: `successors(${u}) =`,
          items: [],
          activeIndex: -1,
          statusTag: 'Initialize ∅',
          statusSegments: [segText('Initialize '), segText('∅', 'muted')]
        }
      });

      if (entries.length === 0) {
        state.lastResult = finalResult;
        pushStep(`d[${u}] is empty: successors(${u}) = ∅.`, {
          nodeRoles: { [u]: 'FOUND' },
          keyRoles: { [u]: 'FOUND' },
          dictRoles: { [u]: 'FOUND' },
          arrowRoles: { [u]: 'FOUND' }
        });
        return recorder.toSnapshots();
      }

      const acc = [];
      const foundNodeRoles = { [u]: 'ACTIVE' };
      const foundEdgeRoles = {};
      const foundTokRoles = {};

      for (const e of entries) {
        const eKey = makeEdgeKey(u, e.v);
        const tupleLabel = `(${e.v}, ${e.w})`;

        pushStep(`Reading entry (${e.v} → ${e.w}) from d[${u}].`, {
          nodeRoles: { ...foundNodeRoles, [e.v]: 'ACTIVE' },
          keyRoles: { [u]: 'ACTIVE' },
          dictRoles: { [u]: 'ACTIVE' },
          arrowRoles: { [u]: 'ACTIVE' },
          edgeRoles: { ...foundEdgeRoles, [eKey]: 'ACTIVE' },
          tokenRoles: { [u]: { ...foundTokRoles, [e.v]: 'ACTIVE' } },
          querySet: {
            op: 'successors',
            label: `successors(${u}) =`,
            items: acc.slice(),
            activeIndex: -1,
            candidate: `${e.v} → ${e.w}`,
            statusTag: `Entry ${e.v} → ${e.w}`,
            statusSegments: [segText('Entry '), ...dictEntrySegments(e.v, e.w)]
          }
        });

        acc.push(tupleLabel);
        foundNodeRoles[e.v] = 'FOUND';
        foundEdgeRoles[eKey] = 'FOUND';
        foundTokRoles[e.v] = 'FOUND';

        pushStep(`Added successor pair ${tupleLabel} to result set.`, {
          nodeRoles: { ...foundNodeRoles },
          keyRoles: { [u]: 'ACTIVE' },
          dictRoles: { [u]: 'FOUND' },
          arrowRoles: { [u]: 'FOUND' },
          edgeRoles: { ...foundEdgeRoles },
          tokenRoles: { [u]: { ...foundTokRoles } },
          querySet: {
            op: 'successors',
            label: `successors(${u}) =`,
            items: acc.slice(),
            activeIndex: acc.length - 1,
            activeMode: 'NEW',
            statusTag: `+ Added ${tupleLabel}`,
            statusSegments: [segText('+ Added '), ...pairTupleSegments(e.v, e.w)]
          }
        });
      }

      state.lastResult = finalResult;
      pushStep(`successors(${u}) = ${finalText}.`, {
        nodeRoles: { ...foundNodeRoles },
        keyRoles: { [u]: 'FOUND' },
        dictRoles: { [u]: 'FOUND' },
        arrowRoles: { [u]: 'FOUND' },
        edgeRoles: { ...foundEdgeRoles },
        tokenRoles: { [u]: { ...foundTokRoles } }
      });
      return recorder.toSnapshots();
    }

    function queryPredecessors(rawV) {
      resetTrace();
      const targetV = normalizeVertexLabel(rawV);
      if (!targetV) {
        pushStep('Enter a valid uppercase vertex label (e.g. C).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (!state.adj[targetV]) {
        const resText = `GraphException: ${targetV} not in digraph`;
        state.lastResult = makeResult('predecessors', resText, [segText(resText)], 'delete');
        pushStep(`predecessors(${targetV}): successorsOf.isDefinedAt(${targetV}) → false (GraphException).`, {
          resultLabel: `predecessors(${targetV})`,
          resultText: resText,
          resultRole: 'delete'
        });
        return recorder.toSnapshots();
      }

      const preds = getPredecessors(state, targetV);
      const finalText = formatWeightedPairs(preds);
      const finalResult = makeResult(
        'predecessors',
        `predecessors(${targetV}) = ${finalText}`,
        [segText('predecessors(', 'op'), segVertex(targetV), segText(') = ', 'op'), ...weightedPairSetSegments(preds)],
        'found'
      );

      pushStep(`Scanning all inner dictionaries in successorsOf for entries pointing to ${targetV}.`, {
        nodeRoles: { [targetV]: 'ACTIVE' },
        keyRoles: { [targetV]: 'ACTIVE' },
        querySet: {
          op: 'predecessors',
          label: `predecessors(${targetV}) =`,
          items: [],
          activeIndex: -1,
          statusTag: 'Initialize ∅',
          statusSegments: [segText('Initialize '), segText('∅', 'muted')]
        }
      });

      const acc = [];
      const foundNodeRoles = { [targetV]: 'ACTIVE' };
      const foundKeyRoles = {};
      const foundEdgeRoles = {};
      const foundTokenRoles = {};

      for (const src of state.vertices) {
        const entry = getEdgeEntry(state, src, targetV);
        if (!entry) {
          pushStep(`Checking d[${src}] = ${formatDict(state.adj[src])}: no entry for ${targetV}.`, {
            nodeRoles: { ...foundNodeRoles, [src]: src === targetV ? 'ACTIVE' : 'ACTIVE' },
            keyRoles: { ...foundKeyRoles, [src]: 'ACTIVE' },
            dictRoles: { [src]: 'ACTIVE' },
            arrowRoles: { [src]: 'ACTIVE' },
            edgeRoles: { ...foundEdgeRoles },
            tokenRoles: foundTokenRoles,
            querySet: {
              op: 'predecessors',
              label: `predecessors(${targetV}) =`,
              items: acc.slice(),
              activeIndex: -1,
              candidate: src,
              statusTag: `Not in d[${src}]`,
              statusSegments: [segText('Not in d['), segVertex(src), segText(']')]
            }
          });
          continue;
        }

        const eKey = makeEdgeKey(src, targetV);
        const tupleLabel = `(${src}, ${entry.w})`;

        pushStep(`Found (${targetV} → ${entry.w}) in d[${src}]!`, {
          nodeRoles: { ...foundNodeRoles, [src]: 'ACTIVE' },
          keyRoles: { ...foundKeyRoles, [src]: 'ACTIVE' },
          dictRoles: { [src]: 'ACTIVE' },
          arrowRoles: { [src]: 'ACTIVE' },
          edgeRoles: { ...foundEdgeRoles, [eKey]: 'ACTIVE' },
          tokenRoles: {
            ...foundTokenRoles,
            [src]: { ...(foundTokenRoles[src] || {}), [targetV]: 'ACTIVE' }
          },
          querySet: {
            op: 'predecessors',
            label: `predecessors(${targetV}) =`,
            items: acc.slice(),
            activeIndex: -1,
            candidate: `${src} → ${entry.w}`,
            statusTag: `Match in d[${src}]`,
            statusSegments: [segText('Match in d['), segVertex(src), segText(']')]
          }
        });

        acc.push(tupleLabel);
        foundNodeRoles[src] = 'FOUND';
        foundKeyRoles[src] = 'FOUND';
        foundEdgeRoles[eKey] = 'FOUND';
        foundTokenRoles[src] = { ...(foundTokenRoles[src] || {}), [targetV]: 'FOUND' };

        pushStep(`Added predecessor pair ${tupleLabel} to result set.`, {
          nodeRoles: { ...foundNodeRoles },
          keyRoles: { ...foundKeyRoles },
          dictRoles: { [src]: 'FOUND' },
          arrowRoles: { [src]: 'FOUND' },
          edgeRoles: { ...foundEdgeRoles },
          tokenRoles: { ...foundTokenRoles },
          querySet: {
            op: 'predecessors',
            label: `predecessors(${targetV}) =`,
            items: acc.slice(),
            activeIndex: acc.length - 1,
            activeMode: 'NEW',
            statusTag: `+ Added ${tupleLabel}`,
            statusSegments: [segText('+ Added '), ...pairTupleSegments(src, entry.w)]
          }
        });
      }

      state.lastResult = finalResult;
      pushStep(`predecessors(${targetV}) = ${finalText}.`, {
        nodeRoles: { ...foundNodeRoles, [targetV]: 'FOUND' },
        keyRoles: { ...foundKeyRoles },
        edgeRoles: { ...foundEdgeRoles },
        tokenRoles: { ...foundTokenRoles }
      });
      return recorder.toSnapshots();
    }

    function queryOutDegree(rawU) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      if (!u) {
        pushStep('Enter a valid uppercase vertex label (e.g. A).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (!state.adj[u]) {
        const resText = `GraphException: ${u} not in digraph`;
        state.lastResult = makeResult('outDegree', resText, [segText(resText)], 'delete');
        pushStep(`outDegree(${u}): successorsOf.valueOf(${u}) → null (GraphException).`, {
          resultLabel: `outDegree(${u})`,
          resultText: resText,
          resultRole: 'delete'
        });
        return recorder.toSnapshots();
      }

      const entries = state.adj[u].slice();
      const deg = entries.length;
      const outText = `outDegree(${u}) = ${deg}`;
      const finalResult = makeResult(
        'outDegree',
        outText,
        [segText('outDegree(', 'op'), segVertex(u), segText(`) = ${deg}`, 'op')],
        'found'
      );

      const edgeRoles = {};
      const tokRoles = {};
      entries.forEach(e => {
        edgeRoles[makeEdgeKey(u, e.v)] = 'FOUND';
        tokRoles[e.v] = 'FOUND';
      });

      state.lastResult = finalResult;
      pushStep(`Direct lookup: |d[${u}]| = ${deg} (${outText}).`, {
        nodeRoles: { [u]: 'FOUND' },
        keyRoles: { [u]: 'FOUND' },
        dictRoles: { [u]: 'FOUND' },
        arrowRoles: { [u]: 'FOUND' },
        edgeRoles,
        tokenRoles: deg ? { [u]: tokRoles } : {},
        querySet: {
          op: 'outDegree',
          label: `outDegree(${u}) =`,
          items: entries.map(e => `(${e.v}, ${e.w})`),
          activeIndex: -1,
          countValue: deg,
          statusTag: `|d[${u}]| = ${deg}`,
          statusSegments: [segText('|d['), segVertex(u), segText(`]| = ${deg}`)]
        }
      });
      return recorder.toSnapshots();
    }

    function queryInDegree(rawV) {
      resetTrace();
      const targetV = normalizeVertexLabel(rawV);
      if (!targetV) {
        pushStep('Enter a valid uppercase vertex label (e.g. C).', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      if (!state.adj[targetV]) {
        const resText = `GraphException: ${targetV} not in digraph`;
        state.lastResult = makeResult('inDegree', resText, [segText(resText)], 'delete');
        pushStep(`inDegree(${targetV}): successorsOf.isDefinedAt(${targetV}) → false (GraphException).`, {
          resultLabel: `inDegree(${targetV})`,
          resultText: resText,
          resultRole: 'delete'
        });
        return recorder.toSnapshots();
      }

      const acc = [];
      const foundNodeRoles = { [targetV]: 'ACTIVE' };
      const foundKeyRoles = {};
      const foundEdgeRoles = {};
      const foundTokenRoles = {};

      pushStep(`Counting incoming edges to ${targetV} across all inner dictionaries.`, {
        nodeRoles: { [targetV]: 'ACTIVE' },
        keyRoles: { [targetV]: 'ACTIVE' },
        querySet: {
          op: 'inDegree',
          label: `inDegree(${targetV}) =`,
          items: [],
          activeIndex: -1,
          countValue: 0,
          statusTag: 'Count = 0',
          statusSegments: [segText('Count = 0')]
        }
      });

      for (const src of state.vertices) {
        const entry = getEdgeEntry(state, src, targetV);
        if (!entry) {
          pushStep(`Checking d[${src}]: no entry for ${targetV}.`, {
            nodeRoles: { ...foundNodeRoles, [src]: 'ACTIVE' },
            keyRoles: { ...foundKeyRoles, [src]: 'ACTIVE' },
            dictRoles: { [src]: 'ACTIVE' },
            arrowRoles: { [src]: 'ACTIVE' },
            edgeRoles: { ...foundEdgeRoles },
            tokenRoles: foundTokenRoles,
            querySet: {
              op: 'inDegree',
              label: `inDegree(${targetV}) =`,
              items: acc.slice(),
              activeIndex: -1,
              candidate: src,
              countValue: acc.length,
              statusTag: `Count = ${acc.length}`,
              statusSegments: [segText(`Count = ${acc.length}`)]
            }
          });
          continue;
        }

        const eKey = makeEdgeKey(src, targetV);
        acc.push(src);
        foundNodeRoles[src] = 'FOUND';
        foundKeyRoles[src] = 'FOUND';
        foundEdgeRoles[eKey] = 'FOUND';
        foundTokenRoles[src] = { ...(foundTokenRoles[src] || {}), [targetV]: 'FOUND' };

        pushStep(`Found (${src} → ${targetV}, ${entry.w}): count = ${acc.length}.`, {
          nodeRoles: { ...foundNodeRoles },
          keyRoles: { ...foundKeyRoles },
          dictRoles: { [src]: 'FOUND' },
          arrowRoles: { [src]: 'FOUND' },
          edgeRoles: { ...foundEdgeRoles },
          tokenRoles: { ...foundTokenRoles },
          querySet: {
            op: 'inDegree',
            label: `inDegree(${targetV}) =`,
            items: acc.slice(),
            activeIndex: acc.length - 1,
            activeMode: 'NEW',
            candidate: src,
            countValue: acc.length,
            statusTag: `Count = ${acc.length}`,
            statusSegments: [segText(`+1 from `), segVertex(src), segText(` → ${acc.length}`)]
          }
        });
      }

      const deg = acc.length;
      const outText = `inDegree(${targetV}) = ${deg}`;
      state.lastResult = makeResult(
        'inDegree',
        outText,
        [segText('inDegree(', 'op'), segVertex(targetV), segText(`) = ${deg}`, 'op')],
        'found'
      );
      pushStep(`${outText}.`, {
        nodeRoles: { ...foundNodeRoles, [targetV]: 'FOUND' },
        keyRoles: { ...foundKeyRoles },
        edgeRoles: { ...foundEdgeRoles },
        tokenRoles: { ...foundTokenRoles }
      });
      return recorder.toSnapshots();
    }

    function queryVertices() {
      resetTrace();
      const verts = state.vertices.slice();
      const outText = `vertices() = ${formatSet(verts)}`;
      const finalResult = makeResult(
        'vertices',
        outText,
        [segText('vertices() = ', 'op'), ...setSegments(verts)],
        'found'
      );

      if (verts.length === 0) {
        state.lastResult = finalResult;
        pushStep('successorsOf has no keys: vertices() = ∅.', {});
        return recorder.toSnapshots();
      }

      const acc = [];
      const collectedRoles = {};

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

      for (const v of verts) {
        pushStep(`Reading key ${v} from successorsOf.keys().`, {
          keyRoles: { ...collectedRoles, [v]: 'ACTIVE' },
          nodeRoles: { ...collectedRoles, [v]: 'ACTIVE' },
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
        collectedRoles[v] = 'FOUND';
        pushStep(`Added vertex ${v} to V → ${formatSet(acc)}.`, {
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
      const finalResult = makeResult(
        'edges',
        outText,
        [segText('edges() = ', 'op'), ...edgeSetSegments(allEdges)],
        'found'
      );

      if (state.vertices.length === 0 || allEdges.length === 0) {
        state.lastResult = finalResult;
        pushStep('The digraph has no directed edges: edges() = ∅.', {});
        return recorder.toSnapshots();
      }

      const accEdges = [];
      const collectedEdgeRoles = {};

      pushStep('Initializing empty weighted directed edge set E = ∅.', {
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
        const entries = state.adj[u] || [];
        pushStep(
          entries.length > 0
            ? `Inspecting inner dictionary d[${u}] = ${formatDict(entries)}.`
            : `Inner dictionary d[${u}] is empty (∅).`,
          {
            keyRoles: { [u]: 'ACTIVE' },
            dictRoles: { [u]: 'ACTIVE' },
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

        for (const e of entries) {
          const eKey = makeEdgeKey(u, e.v);
          const edgeLabel = `(${u} → ${e.v}, ${e.w})`;
          accEdges.push(edgeLabel);
          collectedEdgeRoles[eKey] = 'FOUND';

          pushStep(`Added directed weighted edge ${edgeLabel} into E.`, {
            keyRoles: { [u]: 'ACTIVE' },
            dictRoles: { [u]: 'ACTIVE' },
            arrowRoles: { [u]: 'ACTIVE' },
            nodeRoles: { [u]: 'FOUND', [e.v]: 'FOUND' },
            tokenRoles: { [u]: { [e.v]: 'FOUND' } },
            edgeRoles: { ...collectedEdgeRoles },
            querySet: {
              op: 'edges',
              label: 'edges() =',
              items: accEdges.slice(),
              activeIndex: accEdges.length - 1,
              activeMode: 'NEW',
              candidate: edgeLabel,
              statusTag: `+ Added ${edgeLabel}`,
              statusSegments: [segText('+ Added '), ...edgeTupleSegments(u, e.v, e.w)]
            }
          });
        }
      }

      state.lastResult = finalResult;
      pushStep(`${outText} (${allEdges.length} directed edge${allEdges.length === 1 ? '' : 's'}).`, {});
      return recorder.toSnapshots();
    }

    function queryNumVertices() {
      resetTrace();
      const verts = state.vertices.slice();
      const total = verts.length;
      const outText = `numberOfVertices() = ${total}`;
      const finalResult = makeResult(
        'numVertices',
        outText,
        [segText('numberOfVertices() = ', 'op'), segText(String(total))],
        'found'
      );

      if (total === 0) {
        state.lastResult = finalResult;
        pushStep('successorsOf is empty: numberOfVertices() = 0.', {});
        return recorder.toSnapshots();
      }

      let count = 0;
      const countedRoles = {};
      pushStep('Counting keys in successorsOf (count = 0).', {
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
        pushStep(`Counting key ${v} (count = ${count}).`, {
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
      pushStep(`Total vertices: numberOfVertices() = ${total}.`, {});
      return recorder.toSnapshots();
    }

    function queryNumEdges() {
      resetTrace();
      const verts = state.vertices.slice();
      const totalEdges = listEdges(state).length;
      const outText = `numberOfEdges() = ${totalEdges}`;
      const finalResult = makeResult(
        'numEdges',
        outText,
        [segText('numberOfEdges() = ', 'op'), segText(String(totalEdges))],
        'found'
      );

      if (verts.length === 0) {
        state.lastResult = finalResult;
        pushStep('The digraph is empty: numberOfEdges() = 0.', {});
        return recorder.toSnapshots();
      }

      let sum = 0;
      const doneRoles = {};
      const termList = [];

      pushStep('Summing inner dictionary sizes across successorsOf.values() (∑ |d[v]| = |E|).', {
        querySet: {
          op: 'numEdges',
          label: '∑ |d[v]| =',
          items: [],
          activeIndex: -1,
          countValue: 0,
          statusTag: 'Sum = 0',
          statusSegments: [segText('Sum = 0')]
        }
      });

      for (const v of verts) {
        const entries = state.adj[v] || [];
        const sz = entries.length;
        sum += sz;
        doneRoles[v] = 'FOUND';
        termList.push(`${v}:${sz}`);

        const edgeRoles = {};
        const tokRoles = {};
        for (const e of entries) {
          edgeRoles[makeEdgeKey(v, e.v)] = 'ACTIVE';
          tokRoles[e.v] = 'ACTIVE';
        }

        pushStep(`d[${v}].size() = ${sz} (running sum = ${sum}).`, {
          keyRoles: { ...doneRoles, [v]: 'ACTIVE' },
          dictRoles: { [v]: 'ACTIVE' },
          arrowRoles: { [v]: 'ACTIVE' },
          nodeRoles: { ...doneRoles, [v]: 'ACTIVE' },
          edgeRoles,
          tokenRoles: entries.length ? { [v]: tokRoles } : {},
          querySet: {
            op: 'numEdges',
            label: '∑ |d[v]| =',
            items: termList.slice(),
            activeIndex: termList.length - 1,
            activeMode: 'NEW',
            candidate: v,
            statusTag: `Sum = ${sum}`,
            statusSegments: [segText(`+ ${sz} from `), segVertex(v), segText(` → ${sum}`)]
          }
        });
      }

      state.lastResult = finalResult;
      pushStep(
        `Each directed edge is stored once: numberOfEdges() = ${totalEdges}.`,
        {
          querySet: {
            op: 'numEdges',
            label: 'numberOfEdges() =',
            items: [`${sum}`],
            activeIndex: 0,
            activeMode: 'NEW',
            statusTag: `|E| = ${totalEdges}`,
            statusSegments: [segText(`|E| = ${totalEdges}`)]
          }
        }
      );

      pushStep(`Total directed weighted edges: numberOfEdges() = ${totalEdges}.`, {});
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
      const n = 5 + Math.floor(Math.random() * 2); // 5-6 vertices
      const labels = [];
      for (let i = 0; i < n; i++) labels.push(String.fromCharCode(65 + i));
      const adj = {};
      const positions = {};
      labels.forEach((v, i) => {
        adj[v] = [];
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
        positions[v] = {
          x: clampNorm(0.5 + Math.cos(ang) * 0.35),
          y: clampNorm(0.5 + Math.sin(ang) * 0.34, 0.14, 0.86)
        };
      });
      const possible = [];
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (i !== j) possible.push([labels[i], labels[j]]);
        }
      }
      for (let i = possible.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [possible[i], possible[j]] = [possible[j], possible[i]];
      }
      const targetEdges = Math.min(possible.length, n + 2);
      for (let i = 0; i < targetEdges; i++) {
        const [u, v] = possible[i];
        const w = 1 + Math.floor(Math.random() * 12);
        adj[u].push({ v, w });
      }
      for (const v of labels) adj[v] = sortEntries(adj[v]);
      const graphLayout = AlgoStruct.families?.graphLayout;
      const finalPositions = graphLayout
        ? graphLayout.computeGraphLayout(labels, possible.slice(0, targetEdges), { aspect: 1.25 })
        : positions;
      state = { presetId: 'random', vertices: labels, adj, positions: finalPositions, lastResult: null };
      pushStep(
        `Generated random weighted digraph (|V| = ${n}, |E| = ${targetEdges}).`,
        {},
        { pause: 0 }
      );
      return recorder.toSnapshots();
    }

    function clearGraph() {
      resetTrace();
      state = { presetId: 'custom', vertices: [], adj: {}, positions: {}, lastResult: null };
      state.lastResult = makeResult(
        'clear',
        'DiGraph cleared (V = ∅, E = ∅)',
        [segText('DiGraph cleared (V = '), segText('∅', 'muted'), segText(', E = '), segText('∅', 'muted'), segText(')')],
        'neutral'
      );
      pushStep('Cleared successorsOf. DiGraph is now empty.', {}, { pause: 0 });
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
      queryOutDegree,
      queryInDegree,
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
  domain.normalizeWeight = normalizeWeight;
  domain.makeEdgeKey = makeEdgeKey;
  domain.listEdges = listEdges;
  domain.getEdgeEntry = getEdgeEntry;
  domain.getPredecessors = getPredecessors;
  domain.formatSet = formatSet;
  domain.formatDict = formatDict;
  domain.formatWeightedPairs = formatWeightedPairs;
  domain.formatEdgesSet = formatEdgesSet;
  domain.createEmptyState = createEmptyState;
  domain.emptyMeta = emptyMeta;
  domain.createModel = createModel;
})(globalThis);
