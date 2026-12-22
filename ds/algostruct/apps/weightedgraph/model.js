(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.weightedgraph = domains.weightedgraph || {});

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
        ['A', 'C', 2],
        ['B', 'C', 5],
        ['B', 'D', 10]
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
      id: 'network',
      name: 'Network & Isolated (A–F)',
      vertices: ['A', 'B', 'C', 'D', 'E', 'F'],
      positions: {
        A: { x: 0.18, y: 0.24 },
        B: { x: 0.50, y: 0.15 },
        C: { x: 0.50, y: 0.80 },
        D: { x: 0.18, y: 0.72 },
        E: { x: 0.82, y: 0.28 },
        F: { x: 0.82, y: 0.76 }
      },
      edges: [
        ['A', 'B', 3],
        ['B', 'C', 8],
        ['C', 'D', 6],
        ['D', 'A', 4],
        ['B', 'D', 1],
        ['B', 'E', 7]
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
    return u < v ? `${u}-${v}` : `${v}-${u}`;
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
        if (u < entry.v) {
          edges.push([u, entry.v, entry.w]);
        }
      }
    }
    edges.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    return edges;
  }

  function getEdgeEntry(st, u, v) {
    const list = st?.adj?.[u] || [];
    return list.find(e => e.v === v) || null;
  }

  function formatSet(items) {
    if (!items || items.length === 0) return '∅';
    return `{ ${items.join(', ')} }`;
  }

  function formatDict(entries) {
    if (!entries || entries.length === 0) return '∅';
    return `{ ${entries.map(e => `${e.v} → ${e.w}`).join(', ')} }`;
  }

  function formatSuccessors(entries) {
    if (!entries || entries.length === 0) return '∅';
    return `{ ${entries.map(e => `(${e.v}, ${e.w})`).join(', ')} }`;
  }

  function formatEdgesSet(edges) {
    if (!edges || edges.length === 0) return '∅';
    return `{ ${edges.map(([u, v, w]) => `(${u}, ${v}, ${w})`).join(', ')} }`;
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
      if (u === v || !adj[u] || !adj[v]) continue;
      if (!adj[u].some(e => e.v === v)) adj[u].push({ v, w });
      if (!adj[v].some(e => e.v === u)) adj[v].push({ v: u, w });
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

  function successorTupleSegments(v, w) {
    return [segText('('), segVertex(v), segText(', '), segText(String(w)), segText(')')];
  }

  function edgeTupleSegments(u, v, w) {
    return [
      segText('('),
      segVertex(u),
      segText(', '),
      segVertex(v),
      segText(', '),
      segText(String(w)),
      segText(')')
    ];
  }

  function successorsSetSegments(entries) {
    if (!entries || entries.length === 0) return [segText('∅', 'muted')];
    const out = [segText('{ ')];
    entries.forEach((e, idx) => {
      out.push(...successorTupleSegments(e.v, e.w));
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
        const resText = `Already defined: dictionaryOf[${u}] = ${formatDict(state.adj[u])}`;
        state.lastResult = makeResult(
          'addVertex',
          resText,
          [segText('Already defined: '), segVertex(u), segText(` → ${formatDict(state.adj[u])}`)],
          'active'
        );
        pushStep(`Checking dictionaryOf.isDefinedAt(${u}) → true.`, {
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
        pushStep(`Vertex ${u} already exists in dictionaryOf; graph unchanged.`, {});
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

      pushStep(`Checking dictionaryOf.isDefinedAt(${u}) → false.`, {
        resultLabel: `addVertex(${u})`,
        resultText: `Not in dictionaryOf; preparing empty inner dictionary ∅`,
        resultRole: 'active'
      });

      const edges = listEdges(state);
      const pos = nextFreePosition(state.positions, state.vertices, edges);
      state.vertices = sortVertexIds([...state.vertices, u]);
      state.adj[u] = [];
      state.positions[u] = pos;

      // 1) Open slot smoothly before u appears
      pushTransition(`Preparing outer dictionary entry for vertex ${u}.`, {
        hiddenVertices: [u],
        resultLabel: `addVertex(${u})`,
        resultText: `Allocating slot for ${u} → ∅`,
        resultRole: 'active'
      });

      // 2) Insert u mapped to empty HashDictionary ∅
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
        resultText: `dictionaryOf.insert(${u}, HashDictionary.empty()) → ∅`,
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
        resultText: `dictionaryOf.insert(${u}, HashDictionary.empty()) → ∅`,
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
        const resText = `Vertex ${u} is not in dictionaryOf`;
        state.lastResult = makeResult(
          'deleteVertex',
          resText,
          [segText('Vertex '), segVertex(u), segText(' is not in dictionaryOf')],
          'delete'
        );
        pushStep(`deleteVertex(${u}): ${u} is not in dictionaryOf (no-op).`, {
          resultLabel: `deleteVertex(${u})`,
          resultText: resText,
          resultRole: 'delete'
        });
        pushStep('Ready.', {});
        return recorder.toSnapshots();
      }

      const neighbors = state.adj[u].map(e => e.v);
      const incidentCount = neighbors.length;

      // Step 1: Highlight target vertex u while keeping its own dictionary entry intact
      pushStep(
        incidentCount > 0
          ? `Vertex ${u} and its incident edges to ${formatSet(neighbors)} will be removed.`
          : `Isolated vertex ${u} has no incident edges. Preparing to delete its dictionary entry.`,
        {
          nodeRoles: { [u]: 'DELETE' },
          keyRoles: { [u]: 'DELETE' },
          dictRoles: { [u]: 'DELETE' },
          arrowRoles: { [u]: 'DELETE' },
          resultLabel: `deleteVertex(${u})`,
          resultText:
            incidentCount > 0
              ? `Cleaning neighbors ${formatSet(neighbors)} before removing ${u}`
              : `No incident references to ${u}`,
          resultRole: 'delete'
        }
      );

      // Step 2: Iterate ONLY over neighbors w in d[u], keeping u's own entry intact until the very end
      let removedCount = 0;

      for (const w of neighbors) {
        const entryToU = getEdgeEntry(state, w, u);
        if (!entryToU) continue;
        const eKey = makeEdgeKey(u, w);

        // 2a: Inspect neighbor w in d[u] and locate d[w]
        pushStep(
          `Inspecting neighbor ${w} of ${u} in dictionaryOf.`,
          {
            nodeRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            keyRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            dictRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            arrowRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            tokenRoles: { [u]: { [w]: 'ACTIVE' } },
            edgeRoles: { [eKey]: 'ACTIVE' },
            resultLabel: `deleteVertex(${u})`,
            resultText: `Inspecting d[${w}] = ${formatDict(state.adj[w])}`,
            resultRole: 'active'
          }
        );

        // 2b: Identify entry u -> weight inside d[w]
        pushStep(
          `Entry (${u} → ${entryToU.w}) will be removed from d[${w}] = ${formatDict(state.adj[w])}.`,
          {
            nodeRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            keyRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            dictRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            arrowRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            tokenRoles: { [u]: { [w]: 'ACTIVE' }, [w]: { [u]: 'DELETE' } },
            edgeRoles: { [eKey]: 'DELETE' },
            resultLabel: `deleteVertex(${u})`,
            resultText: `d[${w}].delete(${u})  (removing ${u} → ${entryToU.w})`,
            resultRole: 'delete'
          }
        );

        // 2c: Cross out token u -> weight inside d[w] and incident edge
        pushStep(
          `Removing (${u} → ${entryToU.w}) from d[${w}] and deleting edge (${u}, ${w}).`,
          {
            nodeRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            keyRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            dictRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            arrowRoles: { [u]: 'DELETE', [w]: 'ACTIVE' },
            tokenRoles: { [u]: { [w]: 'ACTIVE' }, [w]: { [u]: 'DELETE' } },
            crossTokens: { [w]: [u] },
            edgeRoles: { [eKey]: 'DELETE' },
            crossEdges: [eKey],
            resultLabel: `deleteVertex(${u})`,
            resultText: `d[${w}].delete(${u})`,
            resultRole: 'delete'
          }
        );

        // 2d: Mutate d[w] ONLY (u's own entry stays untouched!)
        state.adj[w] = state.adj[w].filter(e => e.v !== u);
        removedCount += 1;

        pushTransition(`Removed ${u} from d[${w}].`, {
          nodeRoles: { [u]: 'DELETE', [w]: 'MODIFIED' },
          keyRoles: { [u]: 'DELETE', [w]: 'MODIFIED' },
          dictRoles: { [u]: 'DELETE', [w]: 'MODIFIED' },
          arrowRoles: { [u]: 'DELETE', [w]: 'MODIFIED' },
          tokenRoles: { [u]: { [w]: 'ACTIVE' } },
          resultLabel: `deleteVertex(${u})`,
          resultText: `d[${w}] = ${formatDict(state.adj[w])}`,
          resultRole: 'active'
        });

        pushStep(
          `Updated d[${w}] = ${formatDict(state.adj[w])}${state.adj[w].length === 0 ? ' (isolated)' : ''}.`,
          {
            nodeRoles: { [u]: 'DELETE', [w]: 'MODIFIED' },
            keyRoles: { [u]: 'DELETE', [w]: 'MODIFIED' },
            dictRoles: { [u]: 'DELETE', [w]: 'MODIFIED' },
            arrowRoles: { [u]: 'DELETE', [w]: 'MODIFIED' },
            resultLabel: `deleteVertex(${u})`,
            resultText: `d[${w}] = ${formatDict(state.adj[w])}`,
            resultRole: 'active'
          }
        );
      }

      // Step 3 (LAST): Remove vertex u's own entry from dictionaryOf
      pushStep(
        `All incident edges removed; deleting key ${u} and its dictionary entry last.`,
        {
          nodeRoles: { [u]: 'DELETE' },
          keyRoles: { [u]: 'DELETE' },
          dictRoles: { [u]: 'DELETE' },
          arrowRoles: { [u]: 'DELETE' },
          crossKeys: [u],
          crossDicts: [u],
          crossNodes: [u],
          resultLabel: `deleteVertex(${u})`,
          resultText: `dictionaryOf.delete(${u})`,
          resultRole: 'delete'
        }
      );

      delete state.adj[u];
      delete state.positions[u];
      state.vertices = state.vertices.filter(v => v !== u);

      const finalMsg = `Removed vertex ${u}${removedCount ? ` and ${removedCount} incident edge(s)` : ''}`;
      state.lastResult = makeResult(
        'deleteVertex',
        finalMsg,
        [
          segText('Removed vertex '),
          segVertex(u),
          ...(removedCount ? [segText(` and ${removedCount} incident edge(s)`)] : [])
        ],
        'neutral'
      );

      pushTransition(`Removing ${u} from dictionaryOf.`, {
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

    function addEdge(rawU, rawV, rawW) {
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

      if (u === v) {
        const resText = `Rejected: simple graph (u ≠ v required)`;
        state.lastResult = makeResult('addEdge', resText, [segText(resText)], 'delete');
        pushStep(`addEdge(${u}, ${v}, ${w}): self-loops are disabled (simple weighted graph).`, {
          nodeRoles: state.adj[u] ? { [u]: 'DELETE' } : {},
          keyRoles: state.adj[u] ? { [u]: 'DELETE' } : {},
          flashNodes: state.adj[u] ? [u] : [],
          resultLabel: `addEdge(${u}, ${v}, ${w})`,
          resultText: resText,
          resultRole: 'delete'
        });
        pushStep('Ready.', {});
        return recorder.toSnapshots();
      }

      // Line 112: weightsDictionary1 = dictionaryOf.valueOf(u)
      const hasU = Boolean(state.adj[u]);
      if (!hasU) {
        const resText = `GraphException: vertex ${u} is not in graph`;
        state.lastResult = makeResult('addEdge', resText, [segText(resText)], 'delete');
        pushStep(`Looking up d[${u}] = dictionaryOf.valueOf(${u}) → null (GraphException).`, {
          resultLabel: `addEdge(${u}, ${v}, ${w})`,
          resultText: resText,
          resultRole: 'delete'
        });
        pushStep('Ready.', {});
        return recorder.toSnapshots();
      }

      pushStep(`Looking up d[${u}] = dictionaryOf.valueOf(${u}) → found.`, {
        nodeRoles: { [u]: 'FOUND' },
        keyRoles: { [u]: 'FOUND' },
        dictRoles: { [u]: 'FOUND' },
        arrowRoles: { [u]: 'FOUND' },
        resultLabel: `addEdge(${u}, ${v}, ${w})`,
        resultText: `Found d[${u}] = ${formatDict(state.adj[u])}`,
        resultRole: 'found'
      });

      // Line 116: weightsDictionary2 = dictionaryOf.valueOf(v)
      const hasV = Boolean(state.adj[v]);
      if (!hasV) {
        const resText = `GraphException: vertex ${v} is not in graph`;
        state.lastResult = makeResult('addEdge', resText, [segText(resText)], 'delete');
        pushStep(`Looking up d[${v}] = dictionaryOf.valueOf(${v}) → null (GraphException).`, {
          nodeRoles: { [u]: 'FOUND' },
          keyRoles: { [u]: 'FOUND' },
          dictRoles: { [u]: 'FOUND' },
          arrowRoles: { [u]: 'FOUND' },
          resultLabel: `addEdge(${u}, ${v}, ${w})`,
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

      pushStep(`Looking up d[${v}] = dictionaryOf.valueOf(${v}) → found.`, {
        nodeRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        keyRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        dictRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        arrowRoles: { [u]: 'FOUND', [v]: 'FOUND' },
        edgeRoles: isUpdate ? { [eKey]: 'ACTIVE' } : {},
        resultLabel: `addEdge(${u}, ${v}, ${w})`,
        resultText: isUpdate
          ? `Edge exists (w = ${oldW}); will overwrite in d[${u}] and d[${v}]`
          : `Both vertices found; inserting into d[${u}] then d[${v}]`,
        resultRole: isUpdate ? 'active' : 'found'
      });

      // Line 121: weightsDictionary1.insert(v, w) — FIRST inner dictionary write
      if (isUpdate) {
        state.adj[u] = sortEntries(state.adj[u].map(e => (e.v === v ? { v, w } : e)));
      } else {
        state.adj[u] = sortEntries([...state.adj[u], { v, w }]);
      }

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
          resultLabel: `addEdge(${u}, ${v}, ${w})`,
          resultText: `d[${u}].insert(${v}, ${w})`,
          resultRole: 'active'
        }
      );

      pushStep(
        isUpdate
          ? `Updated (${v} → ${w}) inside d[${u}] (d[${v}] still holds ${oldW}).`
          : `Inserted (${v} → ${w}) inside d[${u}].`,
        {
          nodeRoles: { [u]: role, [v]: 'ACTIVE' },
          keyRoles: { [u]: role, [v]: 'ACTIVE' },
          dictRoles: { [u]: role },
          arrowRoles: { [u]: role },
          tokenRoles: { [u]: { [v]: role } },
          hiddenEdges: isUpdate ? [] : [eKey],
          edgeRoles: isUpdate ? { [eKey]: 'ACTIVE' } : {},
          resultLabel: `addEdge(${u}, ${v}, ${w})`,
          resultText: `d[${u}] = ${formatDict(state.adj[u])}`,
          resultRole: resRole
        }
      );

      // Line 122: weightsDictionary2.insert(u, w) — SECOND inner dictionary write
      if (isUpdate) {
        state.adj[v] = sortEntries(state.adj[v].map(e => (e.v === u ? { v: u, w } : e)));
      } else {
        state.adj[v] = sortEntries([...state.adj[v], { v: u, w }]);
      }

      const finalMsg = isUpdate
        ? `Updated edge (${u}, ${v}): ${oldW} → ${w}`
        : `Added edge (${u}, ${v}, ${w}) symmetrically`;
      state.lastResult = makeResult(
        'addEdge',
        finalMsg,
        isUpdate
          ? [
              segText('Updated edge ('),
              segVertex(u),
              segText(', '),
              segVertex(v),
              segText(`): ${oldW} → ${w}`)
            ]
          : [segText('Added edge '), ...edgeTupleSegments(u, v, w)],
        resRole
      );

      pushTransition(
        isUpdate
          ? `d[${v}].insert(${u}, ${w}) — overwriting weight ${oldW} → ${w}.`
          : `d[${v}].insert(${u}, ${w}) — adding (${u} → ${w}) symmetrically.`,
        {
          nodeRoles: { [u]: role, [v]: 'ACTIVE' },
          keyRoles: { [u]: role, [v]: 'ACTIVE' },
          dictRoles: { [u]: role, [v]: 'ACTIVE' },
          arrowRoles: { [u]: role, [v]: 'ACTIVE' },
          tokenRoles: { [u]: { [v]: role } },
          hiddenDictTokens: isUpdate ? {} : { [v]: [u] },
          hiddenEdges: isUpdate ? [] : [eKey],
          edgeRoles: isUpdate ? { [eKey]: 'MODIFIED' } : {},
          resultLabel: `addEdge(${u}, ${v}, ${w})`,
          resultText: `d[${v}].insert(${u}, ${w})`,
          resultRole: 'active'
        }
      );

      pushStep(
        isUpdate
          ? `Updated (${u} → ${w}) inside d[${v}]; edge (${u}, ${v}) now has weight ${w}.`
          : `Inserted (${u} → ${w}) inside d[${v}]; weighted edge (${u}, ${v}, ${w}) created.`,
        {
          nodeRoles: { [u]: role, [v]: role },
          keyRoles: { [u]: role, [v]: role },
          dictRoles: { [u]: role, [v]: role },
          arrowRoles: { [u]: role, [v]: role },
          tokenRoles: { [u]: { [v]: role }, [v]: { [u]: role } },
          edgeRoles: { [eKey]: role },
          resultLabel: `addEdge(${u}, ${v}, ${w})`,
          resultText: finalMsg,
          resultRole: resRole
        }
      );

      pushStep(
        `${isUpdate ? 'Updated' : 'Added'} edge (${u}, ${v}, ${w}). (|V| = ${state.vertices.length}, |E| = ${listEdges(state).length})`,
        {}
      );
      return recorder.toSnapshots();
    }

    function deleteEdge(rawU, rawV) {
      resetTrace();
      const u = normalizeVertexLabel(rawU);
      const v = normalizeVertexLabel(rawV);
      if (!u || !v) {
        pushStep('Enter valid uppercase labels for u and v.', {}, { pause: 0 });
        return recorder.toSnapshots();
      }
      state.lastResult = null;

      const hasU = Boolean(state.adj[u]);
      const hasV = Boolean(state.adj[v]);
      const existing = hasU && hasV && u !== v ? getEdgeEntry(state, u, v) : null;

      if (!existing) {
        const resText = `Edge (${u}, ${v}) not present`;
        state.lastResult = makeResult(
          'deleteEdge',
          resText,
          [segText('WeightedEdge ('), segVertex(u), segText(', '), segVertex(v), segText(') not present')],
          'delete'
        );
        pushStep(
          hasU
            ? `Looking up d[${u}]: no entry for ${v}.`
            : `Looking up d[${u}] = null (nothing to delete).`,
          {
            nodeRoles: hasU ? { [u]: 'ACTIVE' } : {},
            keyRoles: hasU ? { [u]: 'ACTIVE' } : {},
            dictRoles: hasU ? { [u]: 'ACTIVE' } : {},
            resultLabel: `deleteEdge(${u}, ${v})`,
            resultText: resText,
            resultRole: 'delete'
          }
        );
        if (u !== v && hasV) {
          pushStep(`Looking up d[${v}]: no entry for ${u}.`, {
            nodeRoles: { [v]: 'ACTIVE' },
            keyRoles: { [v]: 'ACTIVE' },
            dictRoles: { [v]: 'ACTIVE' },
            resultLabel: `deleteEdge(${u}, ${v})`,
            resultText: resText,
            resultRole: 'delete'
          });
        }
        pushStep('Graph remains unchanged.', {});
        return recorder.toSnapshots();
      }

      const eKey = makeEdgeKey(u, v);

      // Step 1: Locate edge (u, v)
      pushStep(`Locating edge (${u}, ${v}, ${existing.w}) for removal.`, {
        nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
        keyRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
        edgeRoles: { [eKey]: 'ACTIVE' },
        resultLabel: `deleteEdge(${u}, ${v})`,
        resultText: `Found edge (${u}, ${v}, ${existing.w})`,
        resultRole: 'active'
      });

      // Line 131-132: d[u].delete(v) — FIRST incidence
      pushStep(`Marking (${v} → ${existing.w}) in d[${u}] for deletion.`, {
        nodeRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        keyRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        dictRoles: { [u]: 'DELETE' },
        arrowRoles: { [u]: 'DELETE' },
        tokenRoles: { [u]: { [v]: 'DELETE' } },
        edgeRoles: { [eKey]: 'DELETE' },
        resultLabel: `deleteEdge(${u}, ${v})`,
        resultText: `d[${u}].delete(${v})`,
        resultRole: 'delete'
      });

      pushStep(`Removing (${v} → ${existing.w}) from d[${u}] and edge (${u}, ${v}).`, {
        nodeRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        keyRoles: { [u]: 'DELETE', [v]: 'ACTIVE' },
        dictRoles: { [u]: 'DELETE' },
        arrowRoles: { [u]: 'DELETE' },
        tokenRoles: { [u]: { [v]: 'DELETE' } },
        crossTokens: { [u]: [v] },
        edgeRoles: { [eKey]: 'DELETE' },
        crossEdges: [eKey],
        resultLabel: `deleteEdge(${u}, ${v})`,
        resultText: `d[${u}].delete(${v})`,
        resultRole: 'delete'
      });

      state.adj[u] = state.adj[u].filter(e => e.v !== v);
      pushTransition(`Removed ${v} from d[${u}].`, {
        nodeRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
        keyRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
        dictRoles: { [u]: 'MODIFIED' },
        arrowRoles: { [u]: 'MODIFIED' },
        resultLabel: `deleteEdge(${u}, ${v})`,
        resultText: `d[${u}] = ${formatDict(state.adj[u])}`,
        resultRole: 'active'
      });

      pushStep(
        `Removed ${v} from d[${u}]; d[${u}] is now ${formatDict(state.adj[u])}.`,
        {
          nodeRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
          keyRoles: { [u]: 'MODIFIED', [v]: 'ACTIVE' },
          dictRoles: { [u]: 'MODIFIED' },
          arrowRoles: { [u]: 'MODIFIED' },
          resultLabel: `deleteEdge(${u}, ${v})`,
          resultText: `d[${u}] = ${formatDict(state.adj[u])}`,
          resultRole: 'active'
        }
      );

      // Line 135-136: d[v].delete(u) — SECOND incidence
      pushStep(`Marking (${u} → ${existing.w}) in d[${v}] for deletion.`, {
        nodeRoles: { [v]: 'DELETE' },
        keyRoles: { [v]: 'DELETE' },
        dictRoles: { [v]: 'DELETE' },
        arrowRoles: { [v]: 'DELETE' },
        tokenRoles: { [v]: { [u]: 'DELETE' } },
        resultLabel: `deleteEdge(${u}, ${v})`,
        resultText: `d[${v}].delete(${u})`,
        resultRole: 'delete'
      });

      pushStep(`Removing (${u} → ${existing.w}) from d[${v}] to complete deletion.`, {
        nodeRoles: { [v]: 'DELETE' },
        keyRoles: { [v]: 'DELETE' },
        dictRoles: { [v]: 'DELETE' },
        arrowRoles: { [v]: 'DELETE' },
        tokenRoles: { [v]: { [u]: 'DELETE' } },
        crossTokens: { [v]: [u] },
        resultLabel: `deleteEdge(${u}, ${v})`,
        resultText: `d[${v}].delete(${u})`,
        resultRole: 'delete'
      });

      state.adj[v] = state.adj[v].filter(e => e.v !== u);
      const finalMsg = `Removed edge (${u}, ${v}); vertices remain in V`;
      state.lastResult = makeResult(
        'deleteEdge',
        finalMsg,
        [segText('Removed edge ('), segVertex(u), segText(', '), segVertex(v), segText('); vertices remain in V')],
        'neutral'
      );

      pushTransition(`Removed ${u} from d[${v}].`, {
        nodeRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        keyRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        dictRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        arrowRoles: { [u]: 'MODIFIED', [v]: 'MODIFIED' },
        resultLabel: `deleteEdge(${u}, ${v})`,
        resultText: `Done. |E| = ${listEdges(state).length}`,
        resultRole: 'neutral'
      });

      pushStep(
        `Edge (${u}, ${v}) deleted (d[${u}] = ${formatDict(state.adj[u])}, d[${v}] = ${formatDict(state.adj[v])}).`,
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
        const resText = `GraphException: ${u} not in graph`;
        state.lastResult = makeResult('successors', resText, [segText(resText)], 'delete');
        pushStep(`successors(${u}): dictionaryOf.valueOf(${u}) → null (GraphException).`, {
          resultLabel: `successors(${u})`,
          resultText: resText,
          resultRole: 'delete'
        });
        return recorder.toSnapshots();
      }

      const entries = state.adj[u].slice();
      const finalText = formatSuccessors(entries);
      const finalResult = makeResult(
        'successors',
        `successors(${u}) = ${finalText}`,
        [segText('successors(', 'op'), segVertex(u), segText(') = ', 'op'), ...successorsSetSegments(entries)],
        'found'
      );

      pushStep(`Looking up d[${u}] = dictionaryOf.valueOf(${u}).`, {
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

        pushStep(`Inserted Successor${tupleLabel} into result set.`, {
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
            statusSegments: [segText('+ Added '), ...successorTupleSegments(e.v, e.w)]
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
        pushStep('dictionaryOf has no keys: vertices() = ∅.', {});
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
        pushStep(`Reading key ${v} from dictionaryOf.keys().`, {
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
        pushStep('The graph has no edges: edges() = ∅.', {});
        return recorder.toSnapshots();
      }

      const accEdges = [];
      const seenKeys = new Map();
      const collectedEdgeRoles = {};

      pushStep('Initializing empty weighted edge set E = ∅.', {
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
          const w = e.w;
          const v = e.v;
          const eKey = makeEdgeKey(u, v);
          const pairLabel = `(${u}, ${v}, ${w})`;
          const cU = u < v ? u : v;
          const cV = u < v ? v : u;
          const canonicalLabel = `(${cU}, ${cV}, ${w})`;
          const alreadyAt = seenKeys.get(eKey);

          pushStep(`Reading entry (${v} → ${w}) from d[${u}] → candidate edge ${pairLabel}.`, {
            keyRoles: { [u]: 'ACTIVE' },
            dictRoles: { [u]: 'ACTIVE' },
            arrowRoles: { [u]: 'ACTIVE' },
            nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
            tokenRoles: { [u]: { [v]: 'ACTIVE' } },
            edgeRoles: { ...collectedEdgeRoles, [eKey]: 'ACTIVE' },
            querySet: {
              op: 'edges',
              label: 'edges() =',
              items: accEdges.slice(),
              activeIndex: -1,
              candidate: pairLabel,
              statusTag: `Edge ${pairLabel}`,
              statusSegments: [segText('WeightedEdge '), ...edgeTupleSegments(u, v, w)]
            }
          });

          if (alreadyAt === undefined) {
            const newIdx = accEdges.length;
            seenKeys.set(eKey, newIdx);
            accEdges.push(canonicalLabel);
            collectedEdgeRoles[eKey] = 'FOUND';

            pushStep(`Inserted WeightedEdge${canonicalLabel} into E.`, {
              keyRoles: { [u]: 'ACTIVE' },
              dictRoles: { [u]: 'ACTIVE' },
              arrowRoles: { [u]: 'ACTIVE' },
              nodeRoles: { [u]: 'FOUND', [v]: 'FOUND' },
              tokenRoles: { [u]: { [v]: 'FOUND' } },
              edgeRoles: { ...collectedEdgeRoles },
              querySet: {
                op: 'edges',
                label: 'edges() =',
                items: accEdges.slice(),
                activeIndex: newIdx,
                activeMode: 'NEW',
                candidate: canonicalLabel,
                statusTag: `+ Added ${canonicalLabel}`,
                statusSegments: [segText('+ Added '), ...edgeTupleSegments(cU, cV, w)]
              }
            });
          } else {
            pushStep(
              `Edge ${pairLabel} matches ${canonicalLabel}, already in E (symmetric duplicate skipped).`,
              {
                keyRoles: { [u]: 'ACTIVE' },
                dictRoles: { [u]: 'ACTIVE' },
                arrowRoles: { [u]: 'ACTIVE' },
                nodeRoles: { [u]: 'ACTIVE', [v]: 'ACTIVE' },
                tokenRoles: { [u]: { [v]: 'ACTIVE' } },
                edgeRoles: { ...collectedEdgeRoles, [eKey]: 'ACTIVE' },
                querySet: {
                  op: 'edges',
                  label: 'edges() =',
                  items: accEdges.slice(),
                  activeIndex: alreadyAt,
                  activeMode: 'MATCH',
                  candidate: pairLabel,
                  statusTag: `= ${canonicalLabel} present`,
                  statusSegments: [segText('= '), ...edgeTupleSegments(cU, cV, w), segText(' present')]
                }
              }
            );
          }
        }
      }

      state.lastResult = finalResult;
      pushStep(`${outText} (${allEdges.length} weighted edge${allEdges.length === 1 ? '' : 's'}).`, {});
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
        pushStep('dictionaryOf is empty: numberOfVertices() = 0.', {});
        return recorder.toSnapshots();
      }

      let count = 0;
      const countedRoles = {};

      pushStep('Counting keys in dictionaryOf (count = 0).', {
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
        pushStep('The graph is empty: numberOfEdges() = 0.', {});
        return recorder.toSnapshots();
      }

      let sum = 0;
      const doneRoles = {};
      const termList = [];

      pushStep('Summing inner dictionary sizes across dictionaryOf.values() (∑ |d[v]| = 2|E|).', {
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
        `Each undirected edge is stored twice: numberOfEdges() = ${sum} / 2 = ${totalEdges}.`,
        {
          querySet: {
            op: 'numEdges',
            label: 'numberOfEdges() =',
            items: [`${sum} / 2 = ${totalEdges}`],
            activeIndex: 0,
            activeMode: 'NEW',
            statusTag: `|E| = ${totalEdges}`,
            statusSegments: [segText(`|E| = ${totalEdges}`)]
          }
        }
      );

      pushStep(`Total undirected weighted edges: numberOfEdges() = ${totalEdges}.`, {});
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
        for (let j = i + 1; j < n; j++) possible.push([labels[i], labels[j]]);
      }
      for (let i = possible.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [possible[i], possible[j]] = [possible[j], possible[i]];
      }
      const targetEdges = Math.min(possible.length, n + 1);
      for (let i = 0; i < targetEdges; i++) {
        const [u, v] = possible[i];
        const w = 1 + Math.floor(Math.random() * 12);
        adj[u].push({ v, w });
        adj[v].push({ v: u, w });
      }
      for (const v of labels) adj[v] = sortEntries(adj[v]);
      const graphLayout = AlgoStruct.families?.graphLayout;
      const finalPositions = graphLayout
        ? graphLayout.computeGraphLayout(labels, possible.slice(0, targetEdges), { aspect: 1.25 })
        : positions;
      state = { presetId: 'random', vertices: labels, adj, positions: finalPositions, lastResult: null };
      pushStep(
        `Generated random weighted graph (|V| = ${n}, |E| = ${targetEdges}).`,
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
        'Graph cleared (V = ∅, E = ∅)',
        [segText('Graph cleared (V = '), segText('∅', 'muted'), segText(', E = '), segText('∅', 'muted'), segText(')')],
        'neutral'
      );
      pushStep('Cleared dictionaryOf. Graph is now empty.', {}, { pause: 0 });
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
  domain.formatSet = formatSet;
  domain.formatDict = formatDict;
  domain.formatSuccessors = formatSuccessors;
  domain.formatEdgesSet = formatEdgesSet;
  domain.createEmptyState = createEmptyState;
  domain.emptyMeta = emptyMeta;
  domain.createModel = createModel;
})(globalThis);
