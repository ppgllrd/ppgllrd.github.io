(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const families = (AlgoStruct.families = AlgoStruct.families || {});
  const getFonts = () => AlgoStruct.core.VISUAL_STANDARD.fonts;

  function regularPolygonNodes(labels, cx, cy, rx, ry, startAngle) {
    const out = [];
    const n = labels.length;
    for (let i = 0; i < n; i++) {
      const ang = startAngle + (i * Math.PI * 2) / n;
      out.push({
        id: labels[i],
        x: cx + Math.cos(ang) * rx,
        y: cy + Math.sin(ang) * ry
      });
    }
    return out;
  }

  function buildGridPreset(id, name, description, rows, cols) {
    const nodes = [];
    const edges = [];
    const padX = 0.11;
    const padY = 0.12;
    const stepX = cols > 1 ? (1 - padX * 2) / (cols - 1) : 0;
    const stepY = rows > 1 ? (1 - padY * 2) / (rows - 1) : 0;
    const idAt = (r, c) => String.fromCharCode(65 + r * cols + c);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = idAt(r, c);
        nodes.push({ id: u, x: padX + c * stepX, y: padY + r * stepY });
        if (c + 1 < cols) edges.push([u, idAt(r, c + 1)]);
        if (r + 1 < rows) edges.push([u, idAt(r + 1, c)]);
      }
    }
    return { id, name, description, defaultSource: 'A', defaultDest: idAt(rows - 1, cols - 1), nodes, edges };
  }

  const GRAPH_PRESETS = [
    {
      id: 'slides',
      name: 'Slides (A–H)',
      description: 'Reference 8-vertex undirected graph from the lecture slides.',
      defaultSource: 'A',
      defaultDest: 'B',
      nodes: [
        { id: 'A', x: 0, y: 0 },
        { id: 'B', x: 0.30, y: 0.18 },
        { id: 'C', x: 0.61, y: 0 },
        { id: 'D', x: 0, y: 0.54 },
        { id: 'H', x: 0.61, y: 0.18 },
        { id: 'F', x: 0.30, y: 0.35 },
        { id: 'G', x: 0.85, y: 0.18 },
        { id: 'E', x: 0.61, y: 0.54 }
      ],
      edges: [
        ['A', 'C'], ['A', 'D'], ['A', 'H'],
        ['B', 'H'],
        ['C', 'G'],
        ['D', 'E'], ['D', 'F'],
        ['E', 'F'], ['E', 'G'], ['E', 'H']
      ]
    },
    buildGridPreset('grid4x4', 'Grid 4×4 (A–P)', 'Planar 4×4 grid (16 vertices, 24 edges).', 4, 4),
    {
      id: 'star',
      name: 'Star (A–G)',
      description: 'Central hub A connected to 6 outer vertices.',
      defaultSource: 'A',
      defaultDest: 'E',
      nodes: [
        { id: 'A', x: 0.50, y: 0.50 },
        ...regularPolygonNodes(['B', 'C', 'D', 'E', 'F', 'G'], 0.50, 0.50, 0.37, 0.38, -Math.PI / 2)
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['A', 'D'],
        ['A', 'E'], ['A', 'F'], ['A', 'G']
      ]
    },
    {
      id: 'k5',
      name: 'Complete K5 (A–E)',
      description: 'Complete graph on 5 vertices (10 edges).',
      defaultSource: 'A',
      defaultDest: 'D',
      nodes: regularPolygonNodes(['A', 'B', 'C', 'D', 'E'], 0.50, 0.52, 0.37, 0.39, -Math.PI / 2),
      edges: [
        ['A', 'B'], ['A', 'C'], ['A', 'D'], ['A', 'E'],
        ['B', 'C'], ['B', 'D'], ['B', 'E'],
        ['C', 'D'], ['C', 'E'],
        ['D', 'E']
      ]
    },
    {
      id: 'disconnected',
      name: 'Disconnected (A–H)',
      description: 'Two separate connected components: {A,B,D,F} and {C,E,G,H}.',
      defaultSource: 'A',
      defaultDest: 'F',
      nodes: [
        { id: 'A', x: 0.25, y: 0.16 },
        { id: 'B', x: 0.09, y: 0.52 },
        { id: 'D', x: 0.41, y: 0.52 },
        { id: 'F', x: 0.25, y: 0.85 },
        { id: 'C', x: 0.75, y: 0.16 },
        { id: 'G', x: 0.75, y: 0.50 },
        { id: 'E', x: 0.59, y: 0.84 },
        { id: 'H', x: 0.91, y: 0.84 }
      ],
      edges: [
        ['A', 'B'], ['A', 'D'], ['A', 'F'], ['B', 'F'], ['D', 'F'],
        ['C', 'G'], ['E', 'G'], ['E', 'H'], ['G', 'H']
      ]
    },
    {
      id: 'bridges',
      name: 'Bridge (A–H)',
      description: 'Two dense 4-vertex blocks joined by a single bridge D–E.',
      defaultSource: 'A',
      defaultDest: 'H',
      nodes: [
        { id: 'A', x: 0.09, y: 0.50 },
        { id: 'B', x: 0.23, y: 0.18 },
        { id: 'C', x: 0.23, y: 0.82 },
        { id: 'D', x: 0.37, y: 0.50 },
        { id: 'E', x: 0.63, y: 0.50 },
        { id: 'F', x: 0.77, y: 0.18 },
        { id: 'G', x: 0.77, y: 0.82 },
        { id: 'H', x: 0.91, y: 0.50 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['B', 'C'], ['B', 'D'], ['C', 'D'],
        ['D', 'E'],
        ['E', 'F'], ['E', 'G'], ['F', 'G'], ['F', 'H'], ['G', 'H']
      ]
    },
    {
      id: 'wheel',
      name: 'Wheel W6 (A–G)',
      description: 'Hub A connected to an outer 6-cycle B–G (planar, 0 crossings).',
      defaultSource: 'B',
      defaultDest: 'E',
      nodes: [
        { id: 'A', x: 0.50, y: 0.50 },
        ...regularPolygonNodes(['B', 'C', 'D', 'E', 'F', 'G'], 0.50, 0.50, 0.37, 0.38, -Math.PI / 2)
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['A', 'D'], ['A', 'E'], ['A', 'F'], ['A', 'G'],
        ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'], ['F', 'G'], ['G', 'B']
      ]
    },
    {
      id: 'maze',
      name: 'Mini-Maze (A–I)',
      description: 'Planar 3×3 corridor graph with dead ends and a loop.',
      defaultSource: 'A',
      defaultDest: 'I',
      nodes: [
        { id: 'A', x: 0.16, y: 0.16 },
        { id: 'B', x: 0.50, y: 0.16 },
        { id: 'C', x: 0.84, y: 0.16 },
        { id: 'D', x: 0.16, y: 0.50 },
        { id: 'E', x: 0.50, y: 0.50 },
        { id: 'F', x: 0.84, y: 0.50 },
        { id: 'G', x: 0.16, y: 0.84 },
        { id: 'H', x: 0.50, y: 0.84 },
        { id: 'I', x: 0.84, y: 0.84 }
      ],
      edges: [
        ['A', 'B'], ['A', 'D'],
        ['B', 'C'],
        ['C', 'F'],
        ['D', 'G'],
        ['E', 'F'], ['E', 'H'],
        ['F', 'I'],
        ['G', 'H'], ['H', 'I']
      ]
    }
  ];

  const graphLayout = AlgoStruct.families.graphLayout;
  if (graphLayout) {
    for (const p of GRAPH_PRESETS) {
      if (p.id === 'slides' || !p.nodes?.length) continue;
      p.nodes = graphLayout.applyLayoutToNodes(p.nodes, p.edges, { aspect: 1.25 });
    }
  }

  const PRESET_MAP = Object.create(null);
  for (const p of GRAPH_PRESETS) PRESET_MAP[p.id] = p;

  function getPreset(id) {
    return PRESET_MAP[id] || GRAPH_PRESETS[0];
  }

  function edgeKey(u, v) {
    return u < v ? `${u}-${v}` : `${v}-${u}`;
  }

  function buildAdjacency(preset) {
    const adj = Object.create(null);
    for (const n of preset.nodes) adj[n.id] = [];
    for (const [u, v] of preset.edges) {
      if (adj[u] && adj[v]) {
        if (!adj[u].includes(v)) adj[u].push(v);
        if (!adj[v].includes(u)) adj[v].push(u);
      }
    }
    for (const k of Object.keys(adj)) {
      adj[k].sort((a, b) => a.localeCompare(b));
    }
    return adj;
  }

  function getVertexIds(preset) {
    return preset.nodes.map(n => n.id).sort((a, b) => a.localeCompare(b));
  }

  function cloneGraph(graph) {
    if (!graph) return null;
    return {
      id: graph.id || 'random',
      name: graph.name || 'Random Graph',
      description: graph.description || '',
      defaultSource: graph.defaultSource ?? null,
      defaultDest: graph.defaultDest ?? null,
      nodes: (graph.nodes || []).map(n => ({ id: n.id, x: n.x, y: n.y })),
      edges: (graph.edges || []).map(e => [e[0], e[1]])
    };
  }

  function segmentsCross2d(a, b, c, d) {
    const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const d1 = cross(a, b, c);
    const d2 = cross(a, b, d);
    const d3 = cross(c, d, a);
    const d4 = cross(c, d, b);
    return ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
           ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6));
  }

  function buildRandomGraph(rng = Math.random) {
    const pickInt = (min, max) => min + Math.floor(rng() * (max - min + 1));
    const twoComponents = rng() < 0.25;
    const n = twoComponents ? pickInt(7, 9) : pickInt(6, 9);
    const ids = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
    const posById = Object.create(null);
    const rawNodes = [];

    const groups = twoComponents
      ? [ids.slice(0, Math.ceil(n / 2)), ids.slice(Math.ceil(n / 2))]
      : [ids.slice()];

    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      const cx = twoComponents ? (g === 0 ? 0.28 : 0.72) : 0.5;
      const rx = twoComponents ? 0.18 : 0.36;
      const baseAng = -Math.PI / 2 + (rng() - 0.5) * 0.5;
      for (let i = 0; i < grp.length; i++) {
        const ang = baseAng + (i * Math.PI * 2) / grp.length;
        const pt = {
          id: grp[i],
          x: cx + Math.cos(ang) * rx,
          y: 0.5 + Math.sin(ang) * 0.36
        };
        posById[pt.id] = pt;
        rawNodes.push(pt);
      }
    }

    const edges = [];
    const edgeSet = new Set();
    const canAdd = (u, v) => {
      if (u === v) return false;
      const ek = edgeKey(u, v);
      if (edgeSet.has(ek)) return false;
      const pu = posById[u];
      const pv = posById[v];
      for (const [eu, ev] of edges) {
        if (eu === u || eu === v || ev === u || ev === v) continue;
        if (segmentsCross2d(pu, pv, posById[eu], posById[ev])) return false;
      }
      return true;
    };
    const addEdge = (u, v) => {
      const ek = edgeKey(u, v);
      if (!edgeSet.has(ek)) {
        edgeSet.add(ek);
        edges.push([u, v]);
        return true;
      }
      return false;
    };

    for (const grp of groups) {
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

      // Connect component with spanning tree (prefer non-crossing edges)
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

      // Add a few extra non-crossing chords so traversals have interesting branches/cycles
      const extraLimit = twoComponents ? pickInt(1, 2) : pickInt(2, 4);
      let added = 0;
      for (const [u, v] of pairs) {
        if (added >= extraLimit) break;
        if (!edgeSet.has(edgeKey(u, v)) && canAdd(u, v)) {
          addEdge(u, v);
          added++;
        }
      }
    }

    const layoutEngine = AlgoStruct.families?.graphLayout;
    const nodes = layoutEngine
      ? layoutEngine.applyLayoutToNodes(rawNodes, edges, { aspect: 1.25 })
      : rawNodes;

    // Pick a farthest reachable vertex from A as defaultDest so pathTo is multi-hop
    const adj = buildAdjacency({ nodes, edges });
    const dist = { A: 0 };
    const q = ['A'];
    let bestDest = ids[Math.min(1, ids.length - 1)];
    let bestD = -1;
    while (q.length) {
      const u = q.shift();
      if (u !== 'A' && dist[u] >= bestD) {
        bestD = dist[u];
        bestDest = u;
      }
      for (const v of adj[u] || []) {
        if (!(v in dist)) {
          dist[v] = dist[u] + 1;
          q.push(v);
        }
      }
    }

    return {
      id: 'random',
      name: `Random (A–${ids[n - 1]})`,
      description: twoComponents
        ? `Randomly generated disconnected graph on ${n} vertices.`
        : `Randomly generated undirected graph on ${n} vertices.`,
      defaultSource: 'A',
      defaultDest: bestDest,
      nodes,
      edges
    };
  }

  function formatEdge(from, to) {
    return `${from === null ? 'null' : from} → ${to}`;
  }

  function reconstructPath(parentOf, source, dest) {
    if (!parentOf || !Object.prototype.hasOwnProperty.call(parentOf, dest)) {
      return null;
    }
    const rev = [];
    const seen = new Set();
    let cur = dest;
    while (cur !== null && cur !== undefined) {
      if (seen.has(cur)) return null;
      seen.add(cur);
      rev.push(cur);
      if (cur === source) break;
      cur = parentOf[cur];
    }
    if (rev[rev.length - 1] !== source) return null;
    return {
      backward: rev,
      forward: rev.slice().reverse()
    };
  }

  const lerp = (a, b, t) => AlgoStruct.core.lerp(a, b, t);
  const clamp01 = t => AlgoStruct.core.clamp01(t);
  const easeInOut = t => AlgoStruct.core.easeInOut(clamp01(t));
  const easeOutCubic = t => AlgoStruct.core.easeOutCubic(t);
  const quadPoint = (p0, p1, p2, u) => AlgoStruct.core.quadPoint(p0, p1, p2, u);

  const DEFAULT_CANVAS_W = 1360;
  const DEFAULT_CANVAS_H = 684;

  function createGraphTraversalLayout(getZones, opts = {}) {
    const CANVAS_W = opts.width ?? DEFAULT_CANVAS_W;
    const CANVAS_H = opts.height ?? DEFAULT_CANVAS_H;
    const FIXED_BOUNDS = { minX: 0, minY: 0, maxX: CANVAS_W, maxY: CANVAS_H };
    return {
      CANVAS_W,
      CANVAS_H,
      FIXED_BOUNDS,
      getZones,
      cameraPolicy: {
        profile: 'centered',
        padX: opts.padX ?? 16,
        padY: opts.padY ?? 16,
        maxScale: opts.maxScale ?? 1.35,
        defaultBounds: () => ({ ...FIXED_BOUNDS })
      },
      getBounds() {
        return { ...FIXED_BOUNDS };
      },
      resolve(snapshot, viewOpts) {
        const scene = snapshot?.meta || snapshot;
        return {
          scene,
          zones: getZones(viewOpts, scene),
          bounds: { ...FIXED_BOUNDS }
        };
      }
    };
  }

  function createTraversalSnapshots(scenes, state) {
    return AlgoStruct.core.TraceRecorder.fromMetaSnapshots(scenes, {
      getState: () => state,
      defaultStatus: 'update'
    });
  }

  function extractScene(snap) {
    if (!snap) return null;
    if (snap.resolved?.scene) return snap.resolved.scene;
    if (snap.meta) return snap.meta;
    return snap;
  }

  function createEmptyFrame(fixedBounds) {
    return {
      backConnectors: [],
      records: [],
      pointers: [],
      connectors: [],
      topConnectors: [],
      dots: [],
      overlays: [],
      bounds: { ...fixedBounds }
    };
  }

  function createGraphTraversalCompiler(layoutEngine, buildFrame) {
    return AlgoStruct.core.semanticScene.createCompiler({
      handlesInterpolation: true,
      resolveEmptyBounds: () => ({ ...layoutEngine.FIXED_BOUNDS, hasNodes: true }),
      buildScene(ctx) {
        const theme = ctx.theme;
        const viewOpts = ctx.viewOpts || {};
        const sceneA = extractScene(ctx.snapA);
        const sceneB = extractScene(ctx.snapB);
        if (sceneB && sceneA) {
          return buildFrame(sceneA, sceneB, ctx.t ?? 0, viewOpts, theme);
        }
        return buildFrame(null, sceneA || sceneB, 1, viewOpts, theme);
      }
    });
  }

  const WIDE_GLYPHS = new Set(['→', '←', '↑', '↓', '∅', '∈']);

  function measureMonoText(text, fontSize) {
    let w = 0;
    for (const ch of String(text)) {
      w += fontSize * (WIDE_GLYPHS.has(ch) ? 0.96 : 0.605);
    }
    return w;
  }

  function drawInlineArrow(topConnectors, x1, y, x2, fontSize, color, alpha = 1) {
    if (!topConnectors) return;
    topConnectors.push({
      route: 'line',
      x1,
      y1: y,
      x2,
      y2: y,
      color,
      lineWidth: Math.max(1.5, Math.min(2.4, fontSize * 0.13)),
      head: Math.max(4.5, Math.min(7.5, fontSize * 0.42)),
      showHead: true,
      roundCap: true,
      alpha,
      inlineArrow: true
    });
  }

  function measureMonoSegment(seg, fontSize) {
    if (!seg) return 0;
    if (seg.kind === 'arrow') {
      const padX = (seg.padX ?? 0.28) * fontSize;
      const arrowW = (seg.width ?? 1.05) * fontSize;
      return padX * 2 + arrowW;
    }
    if (!seg.text) return 0;
    return measureMonoText(seg.text, fontSize);
  }

  function measureMonoSegments(fontSize, segments) {
    let w = 0;
    for (const seg of segments) {
      w += measureMonoSegment(seg, fontSize);
    }
    return w;
  }

  function drawMonoSegments(outOrOverlays, startX, y, fontSize, segments, alpha, topConnectorsArg) {
    const isFrame = outOrOverlays && !Array.isArray(outOrOverlays) && Array.isArray(outOrOverlays.overlays);
    const overlays = isFrame ? outOrOverlays.overlays : outOrOverlays;
    const topConnectors = isFrame ? outOrOverlays.topConnectors : topConnectorsArg;
    const effAlpha = alpha !== undefined ? alpha : 1;
    let cursorX = startX;
    for (const seg of segments) {
      if (!seg) continue;
      if (seg.kind === 'arrow') {
        const padX = (seg.padX ?? 0.28) * fontSize;
        const arrowW = (seg.width ?? 1.05) * fontSize;
        drawInlineArrow(topConnectors, cursorX + padX, y, cursorX + padX + arrowW, fontSize, seg.color, effAlpha);
        cursorX += padX * 2 + arrowW;
        continue;
      }
      if (!seg.text) continue;
      overlays.push({
        kind: 'textLabel',
        x: cursorX,
        y,
        text: seg.text,
        align: 'left',
        baseline: 'middle',
        font: `${seg.weight || '700'} ${fontSize}px ${getFonts().codeFamily}`,
        color: seg.color,
        alpha: effAlpha
      });
      cursorX += measureMonoText(seg.text, fontSize);
    }
    return cursorX;
  }

  function drawEdgePair(out, centerX, y, from, to, fontSize, theme, opts = {}) {
    const vertexColor = opts.vertexColor ?? theme.VAL_TEXT;
    const weight = opts.weight ?? '700';
    const segs = [
      from === null
        ? { text: 'null', color: opts.nullColor ?? theme.TEXT_MUTED, weight: opts.nullWeight ?? '600' }
        : { text: String(from), color: opts.fromColor ?? vertexColor, weight },
      {
        kind: 'arrow',
        color: theme.PTR_BLUE,
        width: opts.arrowWidth ?? 1.05,
        padX: opts.arrowPadX ?? 0.28
      },
      { text: String(to), color: opts.toColor ?? vertexColor, weight }
    ];
    let fs = fontSize;
    if (opts.maxWidth) {
      const unitW = measureMonoSegments(1, segs);
      if (unitW > 0) {
        fs = Math.max(opts.minFontSize ?? 9.5, Math.min(fontSize, Math.floor((opts.maxWidth / unitW) * 10) / 10));
      }
    }
    const totalW = measureMonoSegments(fs, segs);
    const startX = centerX - totalW / 2;
    return drawMonoSegments(out, startX, y, fs, segs, opts.alpha);
  }

  function renderDictJumpArrows(out, box, rowCenters, jumps, prevJumps, opts = {}) {
    const {
      rowH = 24,
      isMorph = false,
      ease = 1,
      color,
      lineWidth = 2.2,
      head = 7.5,
      invertOffsets = false,
      fadeRemoved = false,
      endPadX = 0
    } = opts;
    const prevJumpSet = new Set((prevJumps || []).map(([a, b]) => `${a}->${b}`));
    const curJumpSet = new Set((jumps || []).map(([a, b]) => `${a}->${b}`));
    const vOff = Math.max(2.5, Math.min(4.5, rowH * 0.17));
    const dir = invertOffsets ? -1 : 1;

    const drawJump = (fromKey, toKey, alpha) => {
      const r1 = rowCenters[fromKey];
      const r2 = rowCenters[toKey];
      if (!r1 || !r2) return;
      const sx = (r1.rightX !== undefined ? r1.rightX : r1.x + r1.w);
      const ex = (r2.rightX !== undefined ? r2.rightX : r2.x + r2.w) + endPadX;
      const arrowWidth = Math.min(26, Math.max(16, box.x + box.w - sx - 6));
      const laneX = sx + arrowWidth;
      const sy = r1.y + dir * vOff;
      const ey = r2.y - dir * vOff;
      const spanY = Math.abs(ey - sy);
      const cornerR = invertOffsets
        ? Math.min(9, arrowWidth * 0.45, spanY * 0.42)
        : Math.min(7, spanY / 2, arrowWidth / 2);
      out.connectors.push({
        route: 'polyline',
        points: [
          { x: sx, y: sy },
          { x: laneX, y: sy },
          { x: laneX, y: ey },
          { x: ex, y: ey }
        ],
        cornerRadius: cornerR,
        color,
        lineWidth,
        lineCap: 'round',
        head,
        showHead: true,
        alpha
      });
    };

    for (let j = 0; j < (jumps || []).length; j++) {
      const [a, b] = jumps[j];
      const isNew = isMorph && !prevJumpSet.has(`${a}->${b}`);
      drawJump(a, b, isNew ? ease : 1);
    }
    if (fadeRemoved && isMorph) {
      for (let j = 0; j < (prevJumps || []).length; j++) {
        const [a, b] = prevJumps[j];
        if (!curJumpSet.has(`${a}->${b}`)) {
          drawJump(a, b, 1 - ease);
        }
      }
    }
  }

  /**
   * Builds step-by-step animation scenes for backward path reconstruction
   * from `dest` to `source` via `parentOf`, mirroring slides 68 & 71.
   */
  function buildPathToScenes(baseState, dest, makeBaseScene) {
    const res = reconstructPath(baseState.parentOf, baseState.source, dest);
    if (!res) {
      return {
        found: false,
        path: null,
        scenes: [
          makeBaseScene({
            text: `No path from ${baseState.source} to ${dest} (${dest} is not reachable).`,
            pause: true,
            activeLine: -1,
            pathTrace: {
              dest,
              notReachable: true,
              visitedNodes: [],
              edges: [],
              dictKeys: [],
              dictJumps: [],
              currentKey: null,
              complete: false
            }
          })
        ]
      };
    }

    const { backward, forward } = res;
    const scenes = [];

    scenes.push(
      makeBaseScene({
        text: `pathTo(${dest}): start at destination ${dest} and follow parentOf back to ${baseState.source}.`,
        pause: true,
        activeLine: -1,
        pathTrace: {
          dest,
          visitedNodes: [backward[0]],
          edges: [],
          dictKeys: [backward[0]],
          dictJumps: [],
          currentKey: backward[0],
          complete: backward.length === 1,
          forwardPath: backward.length === 1 ? forward : null
        }
      })
    );

    const nodesSoFar = [backward[0]];
    const edgesSoFar = [];
    const dictKeysSoFar = [backward[0]];
    const dictJumpsSoFar = [];

    for (let i = 0; i < backward.length - 1; i++) {
      const child = backward[i];
      const parent = backward[i + 1];
      edgesSoFar.push([child, parent]);
      nodesSoFar.push(parent);
      dictKeysSoFar.push(parent);
      dictJumpsSoFar.push([child, parent]);

      scenes.push(
        makeBaseScene({
          text: `pathTo(${dest}): lookup parentOf[${child}] = ${parent}. Reverse path: ${nodesSoFar.join(' → ')}.`,
          pause: true,
          activeLine: -1,
          pathTrace: {
            dest,
            visitedNodes: nodesSoFar.slice(),
            edges: edgesSoFar.map(e => e.slice()),
            dictKeys: dictKeysSoFar.slice(),
            dictJumps: dictJumpsSoFar.map(j => j.slice()),
            currentKey: parent,
            activeEdge: [child, parent],
            complete: false
          }
        })
      );
    }

    scenes.push(
      makeBaseScene({
        text: `pathTo(${dest}): parentOf[${baseState.source}] = null. Path: ${forward.join(' → ')} (tap empty canvas to clear).`,
        pause: true,
        activeLine: -1,
        pathTrace: {
          dest,
          visitedNodes: backward.slice(),
          edges: edgesSoFar.map(e => e.slice()),
          dictKeys: backward.slice(),
          dictJumps: dictJumpsSoFar.map(j => j.slice()),
          currentKey: baseState.source,
          complete: true,
          forwardPath: forward.slice()
        }
      })
    );

    return { found: true, path: forward, scenes };
  }

  /**
   * Computes hierarchical top-down positions for a spanning tree strictly
   * bounded inside `box`, automatically scaling node radius and vertical/horizontal
   * spacing so even a 16-node linear path (depth 16 on 4×4 grid) fits cleanly.
   */
  function layoutSpanningTree(rootId, treeEdges, box) {
    if (!rootId) return { positions: {}, parentMap: {}, radius: 18, edges: [] };
    const children = Object.create(null);
    const parentMap = Object.create(null);
    children[rootId] = [];
    parentMap[rootId] = null;
    for (const [p, c] of treeEdges || []) {
      if (!children[p]) children[p] = [];
      if (!children[c]) children[c] = [];
      if (!children[p].includes(c)) children[p].push(c);
      parentMap[c] = p;
    }

    const depthMap = Object.create(null);
    const xUnit = Object.create(null);
    let nextLeaf = 0;
    let maxDepth = 0;

    function assign(u, d) {
      depthMap[u] = d;
      if (d > maxDepth) maxDepth = d;
      const kids = children[u] || [];
      if (kids.length === 0) {
        xUnit[u] = nextLeaf++;
      } else {
        for (const k of kids) assign(k, d + 1);
        const first = xUnit[kids[0]];
        const last = xUnit[kids[kids.length - 1]];
        xUnit[u] = (first + last) / 2;
      }
    }
    assign(rootId, 0);

    const leafSpan = Math.max(1, nextLeaf - 1);
    const levels = maxDepth + 1;
    const padX = 24;
    const padTop = 26;
    const padBottom = 24;
    const availW = Math.max(40, box.w - padX * 2);
    const availH = Math.max(40, box.h - padTop - padBottom);

    const maxRByDepth = levels > 1 ? Math.floor((availH / (levels - 1)) * 0.36) : 21;
    const maxRByBreadth = nextLeaf > 1 ? Math.floor((availW / leafSpan) * 0.36) : 21;
    const radius = Math.max(9, Math.min(20, maxRByDepth, maxRByBreadth));

    const innerW = Math.max(10, availW - radius * 2);
    const innerH = Math.max(10, availH - radius * 2);
    const stepY = levels > 1 ? Math.min(56, innerH / (levels - 1)) : 0;
    const stepX = nextLeaf > 1 ? Math.min(68, innerW / leafSpan) : 0;

    const totalTreeW = nextLeaf > 1 ? leafSpan * stepX : 0;
    const totalTreeH = levels > 1 ? (levels - 1) * stepY : 0;
    const startX = box.x + (box.w - totalTreeW) / 2;
    const startY = box.y + padTop + radius + Math.max(0, (innerH - totalTreeH) * 0.22);

    const positions = Object.create(null);
    for (const u of Object.keys(depthMap)) {
      positions[u] = {
        x: nextLeaf > 1 ? startX + xUnit[u] * stepX : box.x + box.w / 2,
        y: startY + depthMap[u] * stepY
      };
    }

    return {
      positions,
      parentMap,
      radius,
      edges: (treeEdges || []).filter(([p, c]) => positions[p] && positions[c])
    };
  }

  /**
   * Renders only the clean zone caption (no outer frame borders).
   */
  function renderZoneFrame(overlays, box, title, theme, opts) {
    if (!title) return;
    const labelPos = opts?.labelPos || 'top';
    const ty = labelPos === 'bottom' ? box.y + box.h + 17 : box.y - 8;
    overlays.push({
      kind: 'textLabel',
      x: box.x + box.w / 2,
      y: ty,
      text: title,
      align: 'center',
      baseline: labelPos === 'bottom' ? 'middle' : 'alphabetic',
      font: opts?.titleFont || `700 15px ${getFonts().valueFamily}`,
      color: opts?.titleColor || theme.TEXT_DARK
    });
  }

  /**
   * Maps a graph preset's normalized coordinates into `box` and emits
   * undirected edges (`backConnectors`) and borderless clickable circular vertices (`records`).
   * Vertex labels are always red (`theme.VAL_TEXT`) and sized slightly larger.
   */
  function renderGraphZone(out, preset, box, scene, theme, anim) {
    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? clamp01(anim.t) : 1;
    const ease = easeInOut(t);

    const n = preset.nodes.length;
    const radius = n >= 14 ? 18 : n >= 9 ? 21 : 24;
    const padX = radius + 22;
    const padY = radius + 20;
    const innerW = Math.max(40, box.w - padX * 2);
    const innerH = Math.max(40, box.h - padY * 2);

    const pos = Object.create(null);
    for (const node of preset.nodes) {
      pos[node.id] = {
        x: box.x + padX + node.x * innerW,
        y: box.y + padY + node.y * innerH
      };
    }

    const visitedSet = new Set(scene.visited || []);
    const prevVisitedSet = new Set(prev?.visited || []);
    const treeEdgeDir = Object.create(null);
    for (const [p, c] of scene.treeEdges || []) treeEdgeDir[edgeKey(p, c)] = [p, c];
    const prevTreeSet = new Set((prev?.treeEdges || []).map(([u, v]) => edgeKey(u, v)));

    const candidateSet = new Set((scene.candidateEdges || []).map(([u, v]) => edgeKey(u, v)));
    const prevCandidateSet = new Set((prev?.candidateEdges || []).map(([u, v]) => edgeKey(u, v)));

    const activeEdgeKey =
      scene.currentEdge && scene.currentEdge[0] !== null
        ? edgeKey(scene.currentEdge[0], scene.currentEdge[1])
        : null;

    const pathTrace = scene.pathTrace || null;
    const prevPathTrace = prev?.pathTrace || null;
    const pathEdgeDir = Object.create(null);
    for (const [c, p] of pathTrace?.edges || []) pathEdgeDir[edgeKey(c, p)] = [c, p];
    const prevPathEdgeSet = new Set((prevPathTrace?.edges || []).map(([c, p]) => edgeKey(c, p)));
    const pathNodeSet = new Set(pathTrace?.visitedNodes || []);
    const prevPathNodeSet = new Set(prevPathTrace?.visitedNodes || []);

    const baseDimNow = Boolean(pathTrace && pathTrace.visitedNodes?.length > 0);
    const baseDimPrev = Boolean(prevPathTrace && prevPathTrace.visitedNodes?.length > 0);
    const defaultEdgeAlpha = isMorph
      ? lerp(baseDimPrev ? 0.30 : 0.85, baseDimNow ? 0.30 : 0.85, ease)
      : (baseDimNow ? 0.30 : 0.85);

    const baseWidth = n >= 14 ? 2.4 : 2.8;
    const treeWidth = n >= 14 ? 3.6 : 4.2;
    const candWidth = n >= 14 ? 3.2 : 3.8;

    for (const [u, v] of preset.edges) {
      const p1 = pos[u];
      const p2 = pos[v];
      const ek = edgeKey(u, v);

      const isTree = Boolean(treeEdgeDir[ek]);
      const wasTree = prevTreeSet.has(ek);
      const isCand = candidateSet.has(ek);
      const wasCand = prevCandidateSet.has(ek);
      const isPath = Boolean(pathEdgeDir[ek]);
      const wasPath = prevPathEdgeSet.has(ek);

      // Base edge layer (default blue unless already fully red or purple)
      const fullyTree = isTree && (!isMorph || wasTree);
      const fullyPath = isPath && (!isMorph || wasPath);
      if (!fullyTree && !fullyPath) {
        out.backConnectors.push({
          route: 'line',
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          color: theme.PTR_BLUE,
          lineWidth: baseWidth,
          roundCap: true,
          alpha: defaultEdgeAlpha
        });
      }

      // Fading out old orange candidate edge
      if (isMorph && wasCand && !isCand && !isTree) {
        out.backConnectors.push({
          route: 'line',
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          color: theme.PATH_EDGE,
          lineWidth: candWidth,
          roundCap: true,
          alpha: 1 - ease
        });
      }

      // Orange candidate edge (grows smoothly from w -> u when newly added one by one)
      if (isCand && !isTree) {
        const isBrandNewCand = isMorph && !wasCand;
        let sx = p1.x;
        let sy = p1.y;
        let ex = p2.x;
        let ey = p2.y;
        if (isBrandNewCand && scene.newCandidateEdge && edgeKey(scene.newCandidateEdge[0], scene.newCandidateEdge[1]) === ek) {
          const pf = pos[scene.newCandidateEdge[0]];
          const pt = pos[scene.newCandidateEdge[1]];
          const prog = easeOutCubic(t);
          sx = pf.x;
          sy = pf.y;
          ex = lerp(pf.x, pt.x, prog);
          ey = lerp(pf.y, pt.y, prog);
        }
        out.backConnectors.push({
          route: 'line',
          x1: sx,
          y1: sy,
          x2: ex,
          y2: ey,
          color: theme.PATH_EDGE,
          lineWidth: isBrandNewCand ? candWidth + 0.8 : candWidth,
          roundCap: true,
          alpha: isBrandNewCand ? clamp01(t * 2) : 1
        });
      }

      // Active popped edge (purple highlight or dashed red when already visited)
      if (activeEdgeKey === ek && !isTree && !isPath) {
        out.backConnectors.push({
          route: 'line',
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          color: scene.alreadyVisited ? theme.DELETE : theme.HANDLE_ARROW,
          lineWidth: scene.alreadyVisited ? 3.8 : 4,
          roundCap: !scene.alreadyVisited,
          dashed: Boolean(scene.alreadyVisited),
          alpha: isMorph ? ease : 0.95
        });
      }

      // Red spanning tree edge (draws smoothly from parent -> child when newly added)
      if (isTree && !fullyPath) {
        const [fromId, toId] = treeEdgeDir[ek];
        const pf = pos[fromId];
        const pt = pos[toId];
        const prog = isMorph && !wasTree ? easeOutCubic(t) : 1;
        out.backConnectors.push({
          route: 'line',
          x1: pf.x,
          y1: pf.y,
          x2: lerp(pf.x, pt.x, prog),
          y2: lerp(pf.y, pt.y, prog),
          color: theme.RED,
          lineWidth: treeWidth,
          roundCap: true,
          alpha: baseDimNow && !isPath ? (isMorph && !baseDimPrev ? lerp(1, 0.38, ease) : 0.38) : 1
        });
      }

      // Fading out blue path edge when clearing pathTo
      if (isMorph && wasPath && !isPath) {
        out.backConnectors.push({
          route: 'line',
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          color: theme.PTR_BLUE,
          lineWidth: 5,
          roundCap: true,
          alpha: 1 - ease
        });
      }

      // Blue pathTo edge (draws smoothly from child -> parent when newly traced)
      if (isPath) {
        const [childId, parentId] = pathEdgeDir[ek];
        const pc = pos[childId];
        const pp = pos[parentId];
        const prog = isMorph && !wasPath ? easeOutCubic(t) : 1;
        out.backConnectors.push({
          route: 'line',
          x1: pc.x,
          y1: pc.y,
          x2: lerp(pc.x, pp.x, prog),
          y2: lerp(pc.y, pp.y, prog),
          color: theme.PTR_BLUE,
          lineWidth: 5.2,
          roundCap: true,
          alpha: 1
        });
      }
    }

    // Draw borderless vertex circles with ALWAYS RED, slightly larger letters
    const fontSize = n >= 14 ? 17 : 21;
    for (const node of preset.nodes) {
      const p = pos[node.id];
      const isVisited = visitedSet.has(node.id);
      const wasVisited = prevVisitedSet.has(node.id);
      const newlyVisited = isMorph && isVisited && !wasVisited;

      const isPathNode = pathNodeSet.has(node.id);
      const wasPathNode = prevPathNodeSet.has(node.id);
      const newlyOnPath = isMorph && isPathNode && !wasPathNode;

      const isCurrent = scene.currentVertex === node.id;
      const isSource = scene.source === node.id;
      const isPathCurrent = pathTrace?.currentKey === node.id;
      const isAlreadyVisitedTarget =
        scene.alreadyVisited && scene.currentEdge && scene.currentEdge[1] === node.id;

      let fill = isVisited ? theme.GRAPH_VISITED_BG : theme.NODE_VAL_BG;
      if (isPathNode) fill = theme.HANDLE_BG;

      let ringColor = null;
      if (isPathCurrent) ringColor = theme.PTR_BLUE;
      else if (isAlreadyVisitedTarget) ringColor = theme.DELETE;
      else if (isCurrent && scene.flashVertex !== node.id) ringColor = theme.RING_FOCUS;

      const popScale =
        newlyVisited || newlyOnPath
          ? 1 + 0.16 * Math.sin(t * Math.PI)
          : 1;

      // Cross-fade underlying green circle when newly visited for silky color transition
      if (newlyVisited) {
        out.records.push({
          id: `graph-node-base-${node.id}`,
          shape: 'circle',
          x: p.x,
          y: p.y,
          r: radius,
          scale: popScale,
          fill: theme.NODE_VAL_BG,
          stroke: theme.TRANSPARENT,
          text: '',
          interactive: false
        });
      } else if (newlyOnPath) {
        out.records.push({
          id: `graph-node-base-${node.id}`,
          shape: 'circle',
          x: p.x,
          y: p.y,
          r: radius,
          scale: popScale,
          fill: theme.GRAPH_VISITED_BG,
          stroke: theme.TRANSPARENT,
          text: '',
          interactive: false
        });
      }

      out.records.push({
        id: `graph-node-${node.id}`,
        shape: 'circle',
        x: p.x,
        y: p.y,
        r: radius,
        scale: popScale,
        alpha: newlyVisited || newlyOnPath ? ease : 1,
        fill,
        stroke: theme.TRANSPARENT,
        ringColor,
        text: newlyVisited || newlyOnPath ? '' : node.id,
        textColor: theme.VAL_TEXT,
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        interactive: true,
        payload: { vertex: node.id, visited: isVisited }
      });

      // Keep red vertex label crisp at alpha 1 during fill cross-fade
      if (newlyVisited || newlyOnPath) {
        out.overlays.push({
          kind: 'textLabel',
          x: p.x,
          y: p.y + 1,
          text: node.id,
          align: 'center',
          baseline: 'middle',
          font: `700 ${Math.round(fontSize * popScale)}px ${getFonts().valueFamily}`,
          color: theme.VAL_TEXT
        });
      }

      if (scene.flashVertex === node.id) {
        out.overlays.push({
          kind: 'circleFlash',
          x: p.x,
          y: p.y,
          r: radius + 1
        });
      }

      if (isSource) {
        out.overlays.push({
          kind: 'textLabel',
          x: p.x,
          y: p.y - radius - 6,
          text: 'src',
          align: 'center',
          baseline: 'alphabetic',
          font: `700 10.5px ${getFonts().valueFamily}`,
          color: theme.RING_FOCUS
        });
      }
    }

    renderZoneFrame(out.overlays, box, 'Graph', theme, { labelPos: 'top' });
    return pos;
  }

  /**
   * Renders the discovered Spanning Tree inside its fixed `box`,
   * with borderless nodes, red larger labels, smooth node gliding on growth,
   * and animated curved purple upward arcs during `pathTo`.
   */
  function renderSpanningTreeZone(out, box, scene, theme, anim) {
    renderZoneFrame(out.overlays, box, 'Spanning Tree', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? clamp01(anim.t) : 1;
    const ease = easeInOut(t);

    const visited = scene.visited || [];
    if (visited.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: '(empty)',
        align: 'center',
        baseline: 'middle',
        font: `italic 13px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.7
      });
      return;
    }

    const rootId = visited[0];
    const nextLayout = layoutSpanningTree(rootId, scene.treeEdges || [], box);
    const prevVisited = prev?.visited || [];
    const prevLayout =
      isMorph && prevVisited.length > 0 && prevVisited[0] === rootId
        ? layoutSpanningTree(prevVisited[0], prev.treeEdges || [], box)
        : null;

    const radius = prevLayout
      ? lerp(prevLayout.radius, nextLayout.radius, ease)
      : nextLayout.radius;

    // Interpolate vertex positions (new nodes glide down from parent)
    const positions = Object.create(null);
    const nodeAlpha = Object.create(null);
    const nodeScale = Object.create(null);
    for (const v of Object.keys(nextLayout.positions)) {
      const target = nextLayout.positions[v];
      if (isMorph && prevLayout?.positions[v]) {
        const start = prevLayout.positions[v];
        positions[v] = { x: lerp(start.x, target.x, ease), y: lerp(start.y, target.y, ease) };
        nodeAlpha[v] = 1;
        nodeScale[v] = 1;
      } else if (isMorph && prevLayout) {
        const parentId = nextLayout.parentMap[v];
        const parentPos = (parentId && (prevLayout.positions[parentId] || nextLayout.positions[parentId])) || target;
        positions[v] = {
          x: lerp(parentPos.x, target.x, easeOutCubic(t)),
          y: lerp(parentPos.y, target.y, easeOutCubic(t))
        };
        nodeAlpha[v] = ease;
        nodeScale[v] = 0.65 + 0.35 * easeOutCubic(t);
      } else if (isMorph && !prevLayout) {
        positions[v] = target;
        nodeAlpha[v] = ease;
        nodeScale[v] = 0.65 + 0.35 * easeOutCubic(t);
      } else {
        positions[v] = target;
        nodeAlpha[v] = 1;
        nodeScale[v] = 1;
      }
    }

    const pathTrace = scene.pathTrace || null;
    const prevPathTrace = prev?.pathTrace || null;
    const pathEdgeDir = new Set((pathTrace?.edges || []).map(([c, p]) => `${c}->${p}`));
    const prevPathEdgeDir = new Set((prevPathTrace?.edges || []).map(([c, p]) => `${c}->${p}`));
    const pathNodeSet = new Set(pathTrace?.visitedNodes || []);

    // Tree edges (red / purple on pathTo)
    for (const [parent, child] of nextLayout.edges) {
      const p1 = positions[parent];
      const p2 = positions[child];
      const isNewEdge = isMorph && !(prevLayout?.positions[child]);
      const onPath = pathEdgeDir.has(`${child}->${parent}`);
      const wasOnPath = prevPathEdgeDir.has(`${child}->${parent}`);

      out.backConnectors.push({
        route: 'line',
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        color: onPath ? theme.PTR_BLUE : theme.RED,
        lineWidth: onPath ? 3.5 : 2.6,
        roundCap: true,
        alpha: isNewEdge ? ease : (pathTrace && !onPath ? 0.38 : 1)
      });

      // Curved upward purple arc on pathTo steps — from right margin vertical center to right margin vertical center
      if (onPath || (isMorph && wasOnPath)) {
        const arcAlpha = onPath ? (isMorph && !wasOnPath ? ease : 1) : (1 - ease);
        const sx = p2.x + radius;
        const sy = p2.y;
        const ex = p1.x + radius;
        const ey = p1.y;
        const span = Math.hypot(ex - sx, ey - sy);
        const bow = Math.min(30, Math.max(15, span * 0.34));
        const cpX = Math.max(sx, ex) + bow;
        const cpY = (sy + ey) / 2;
        out.connectors.push({
          route: 'quadArc',
          x1: sx,
          y1: sy,
          cpX,
          cpY,
          x2: ex,
          y2: ey,
          color: theme.PTR_BLUE,
          lineWidth: 2.6,
          head: Math.max(7, Math.min(10, radius * 0.65)),
          showHead: true,
          roundCap: true,
          alpha: arcAlpha
        });
      }
    }

    // Borderless tree vertex circles with ALWAYS RED larger labels
    const fontSize =1.2* Math.max(11, Math.min(17, Math.round(radius * 1.02)));
    for (const v of Object.keys(positions)) {
      const p = positions[v];
      const isCurrent = scene.currentVertex === v;
      const isPathNode = pathNodeSet.has(v);
      const isPathCurrent = pathTrace?.currentKey === v;
      out.records.push({
        id: `tree-node-${v}`,
        shape: 'circle',
        x: p.x,
        y: p.y,
        r: radius,
        scale: nodeScale[v],
        alpha: nodeAlpha[v],
        fill: isPathNode ? theme.HANDLE_BG : theme.GRAPH_VISITED_BG,
        stroke: theme.TRANSPARENT,
        ringColor: isPathCurrent ? theme.PTR_BLUE : (isCurrent ? theme.RING_FOCUS : null),
        text: v,
        textColor: theme.VAL_TEXT,
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        interactive: false
      });
    }
  }

  /**
   * Renders the `parentOf` Dictionary stacked bottom-to-top (`w → v`)
   * WITHOUT cell boxes (plain clean text rows matching the slides),
   * with smooth slide/fade entry and animated purple jump-chain arrows during `pathTo`.
   */
  function renderDictionaryZone(out, box, scene, theme, anim) {
    renderZoneFrame(out.overlays, box, 'Dictionary (parentOf)', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? clamp01(anim.t) : 1;
    const ease = easeInOut(t);

    const entries = scene.dictOrder || [];
    if (entries.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: '(empty)',
        align: 'center',
        baseline: 'middle',
        font: `italic 13px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.7
      });
      return;
    }

    const computeRowMetrics = count => {
      const topY = box.y + 24;
      const availH = Math.max(40, box.h - 40);
      const gap = count > 12 ? 3 : 6;
      const rowH = count > 0
        ? Math.max(16, Math.min(28, Math.floor((availH - gap * Math.max(0, count - 1)) / count)))
        : 28;
      return { topY, rowH, gap };
    };

    const nextM = computeRowMetrics(entries.length);
    const prevEntries = prev?.dictOrder || [];
    const prevM = prevEntries.length > 0 ? computeRowMetrics(prevEntries.length) : nextM;
    const prevIndexMap = Object.create(null);
    for (let i = 0; i < prevEntries.length; i++) prevIndexMap[prevEntries[i][0]] = i;

    const fontSize = 1.2 * Math.max(11, Math.min(16, Math.round(nextM.rowH * 0.62)));
    const rowW = Math.min(100, box.w - 34);
    const rowX = box.x + 2;

    const pathTrace = scene.pathTrace || null;
    const prevPathTrace = prev?.pathTrace || null;
    const activeKeys = new Set(pathTrace?.dictKeys || []);
    const rowCenter = Object.create(null);

    for (let i = 0; i < entries.length; i++) {
      const [key, val] = entries[i];
      const targetCy = nextM.topY + (i + 0.5) * nextM.rowH + i * nextM.gap;
      const prevIdx = prevIndexMap[key];
      let cy = targetCy;
      let alpha = 1;

      if (isMorph && prevIdx !== undefined) {
        const startCy = prevM.topY + (prevIdx + 0.5) * prevM.rowH + prevIdx * prevM.gap;
        cy = lerp(startCy, targetCy, ease);
      } else if (isMorph) {
        cy = targetCy - (1 - easeOutCubic(t)) * 14;
        alpha = clamp01(t * 2.2);
      }

      rowCenter[key] = { x: rowX, y: cy, w: rowW };

      const isNewest = scene.newDictKey === key;
      const isPathKey = activeKeys.has(key);
      const isCurrentPathKey = pathTrace?.currentKey === key;

      const valText = val === null ? 'null' : val;
      const keyColor = theme.VAL_TEXT;
      const arrowColor = theme.PTR_BLUE;
      const valColor =
        val === null
          ? theme.TEXT_MUTED
          : theme.VAL_TEXT;

      if (isPathKey || isCurrentPathKey) {
        out.overlays.push({
          kind: 'fillRect',
          x: rowX,
          y: cy - nextM.rowH / 2 + 1,
          w: rowW,
          h: nextM.rowH - 2,
          radius: 5,
          fill: isCurrentPathKey ? theme.HANDLE_BG : theme.DIST_BADGE_BG,
          stroke: null,
          lineWidth: 0,
          alpha: 0.95
        });
      }

      out.overlays.push({
        kind: 'textLabel',
        x: rowX + rowW * 0.15,
        y: cy + 0.5,
        text: key,
        align: 'center',
        baseline: 'middle',
        font: `${isNewest || isCurrentPathKey ? '800' : '700'} ${fontSize}px ${getFonts().codeFamily}`,
        color: keyColor,
        alpha
      });

      const arrowCx = rowX + rowW * 0.36;
      const arrowW = Math.min(rowW * 0.22, fontSize * 1.15);
      drawInlineArrow(
        out.topConnectors,
        arrowCx - arrowW / 2,
        cy + 0.5,
        arrowCx + arrowW / 2,
        fontSize,
        arrowColor,
        alpha
      );

      out.overlays.push({
        kind: 'textLabel',
        x: rowX + rowW * 0.5,
        y: cy + 0.5,
        text: valText,
        align: 'left',
        baseline: 'middle',
        font: `${val === null ? 'italic 600' : '700'} ${val === null ? Math.max(10, fontSize - 2) : fontSize}px ${getFonts().codeFamily}`,
        color: valColor,
        alpha
      });
    }

    // Blue jump-chain arrows on the right margin during pathTo (fade in/out smoothly)
    // Top-to-bottom dictionary: pathTo jumps go bottom-to-top, so outgoing exits slightly HIGHER (-vOff)
    // and incoming enters slightly LOWER (+vOff) to avoid crossing on shared rows.
    renderDictJumpArrows(out, box, rowCenter, pathTrace?.dictJumps || [], prevPathTrace?.dictJumps || [], {
      rowH: nextM.rowH,
      isMorph,
      ease,
      color: theme.PTR_BLUE,
      lineWidth: 2.6,
      head: 10,
      invertOffsets: true,
      fadeRemoved: true
    });


  }

  /**
   * Renders the ordered Traversal sequence inside `box` using borderless squares
   * and ALWAYS RED larger letters, with smooth slide/fade animation on append.
   */
  function renderTraversalZone(out, box, scene, theme, anim) {
    renderZoneFrame(out.overlays, box, 'Traversal', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? clamp01(anim.t) : 1;
    const ease = easeInOut(t);

    const seq = scene.traversal || [];
    if (seq.length === 0) {
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        text: '(empty)',
        align: 'center',
        baseline: 'middle',
        font: `italic 13px ${getFonts().valueFamily}`,
        color: theme.TEXT_MUTED,
        alpha: 0.7
      });
      return;
    }

    const layoutChips = len => {
      const padX = 12;
      const availW = box.w - padX * 2;
      const twoRows = len > 10 && availW < len * 38;
      const perRow = twoRows ? Math.ceil(len / 2) : len;
      const gap = perRow > 10 ? 5 : 7;
      const chipW = Math.max(24, Math.min(36, Math.floor((availW - gap * Math.max(0, perRow - 1)) / Math.max(1, perRow))));
      const chipH = twoRows ? Math.min(28, Math.floor((box.h - 18) / 2)) : Math.min(38, box.h - 16);
      const rowsCount = twoRows ? 2 : 1;
      const totalH = rowsCount * chipH + (rowsCount - 1) * 6;
      const startY = box.y + (box.h - totalH) / 2;
      const coords = [];
      for (let i = 0; i < len; i++) {
        const r = twoRows ? Math.floor(i / perRow) : 0;
        const c = twoRows ? i % perRow : i;
        const rowLen = twoRows ? (r === 0 ? perRow : len - perRow) : len;
        const rowW = rowLen * chipW + (rowLen - 1) * gap;
        coords.push({
          x: box.x + (box.w - rowW) / 2 + c * (chipW + gap),
          y: startY + r * (chipH + 6)
        });
      }
      return { coords, chipW, chipH };
    };

    const nextL = layoutChips(seq.length);
    const prevSeq = prev?.traversal || [];
    const prevL = prevSeq.length > 0 ? layoutChips(prevSeq.length) : null;
    const fontSize = Math.max(13, Math.min(19, Math.round(nextL.chipH * 0.60)));

    const pathTrace = scene.pathTrace || null;
    const pathSet = new Set(pathTrace?.visitedNodes || []);

    for (let i = 0; i < seq.length; i++) {
      const v = seq[i];
      const target = nextL.coords[i];
      let rx = target.x;
      let ry = target.y;
      let alpha = 1;

      if (isMorph && prevL && i < prevSeq.length && prevSeq[i] === v) {
        rx = lerp(prevL.coords[i].x, target.x, ease);
        ry = lerp(prevL.coords[i].y, target.y, ease);
      } else if (isMorph) {
        ry = target.y + (1 - easeOutCubic(t)) * 16;
        alpha = ease;
      }

      out.overlays.push({
        kind: 'fillRect',
        x: rx,
        y: ry,
        w: nextL.chipW,
        h: nextL.chipH,
        radius: 6,
        fill: theme.GRAPH_VISITED_BG,
        stroke: null,
        lineWidth: 0,
        alpha
      });

      out.overlays.push({
        kind: 'textLabel',
        x: rx + nextL.chipW / 2,
        y: ry + nextL.chipH / 2 + 1,
        text: v,
        align: 'center',
        baseline: 'middle',
        font: `700 ${fontSize}px ${getFonts().valueFamily}`,
        color: theme.VAL_TEXT,
        alpha
      });
    }

    renderForwardPathBanner(out, box, pathTrace, prev?.pathTrace, theme, anim);
  }

  function renderForwardPathBanner(out, box, pathTrace, prevPathTrace, theme, anim) {
    const forwardPath = pathTrace?.forwardPath || null;
    if (!forwardPath || forwardPath.length === 0) return;
    const prev = anim?.prevScene ? prevPathTrace : null;
    const isMorph = Boolean(prevPathTrace !== undefined && anim && anim.prevScene && anim.t < 0.999);
    const t = isMorph ? clamp01(anim.t) : 1;
    const ease = easeInOut(t);
    const alpha = isMorph && !prev?.forwardPath ? ease : 1;

    const segs = [{ text: 'Path: ', color: theme.PTR_BLUE, weight: '700' }];
    for (let i = 0; i < forwardPath.length; i++) {
      if (i > 0) {
        segs.push({ kind: 'arrow', color: theme.PTR_BLUE, width: 1.0, padX: 0.24 });
      }
      segs.push({ text: String(forwardPath[i]), color: theme.VAL_TEXT, weight: '700' });
    }
    if (pathTrace?.totalCost !== undefined && pathTrace?.totalCost !== null) {
      segs.push({ text: ` (cost ${pathTrace.totalCost})`, color: theme.TEXT_DARK, weight: '700' });
    }

    const availW = Math.max(120, box.w - 16);
    const unitW = measureMonoSegments(1, segs);
    const fs = Math.max(9.5, Math.min(13.5, Math.floor((availW / Math.max(1, unitW)) * 10) / 10));
    const totalW = measureMonoSegments(fs, segs);
    const startX = box.x + (box.w - totalW) / 2;
    drawMonoSegments(out, startX, box.y + box.h + 15, fs, segs, alpha);
  }

  /**
   * Renders the current popped Edge slot (`v → w`) without any borders,
   * supporting smooth fade-in/out and handoff from the flying popped item.
   */
  function renderEdgeSlot(out, box, scene, theme, anim) {
    renderZoneFrame(out.overlays, box, 'Edge', theme, { labelPos: 'top' });

    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? clamp01(anim.t) : 1;
    const ease = easeInOut(t);

    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;

    const cur = scene.currentEdge;
    const prevEdge = prev?.currentEdge || null;

    // Fade out previous edge if cleared
    if (!cur) {
      if (isMorph && prevEdge) {
        drawEdgePair(out, cx, cy, prevEdge[0], prevEdge[1], 18, theme, {
          vertexColor: prev.alreadyVisited ? theme.DELETE : theme.VAL_TEXT,
          alpha: 1 - ease,
          maxWidth: Math.max(80, box.w - 16)
        });
      } else {
        out.overlays.push({
          kind: 'textLabel',
          x: cx,
          y: cy,
          text: '—',
          align: 'center',
          baseline: 'middle',
          font: `600 16px ${getFonts().codeFamily}`,
          color: theme.TEXT_MUTED,
          alpha: 0.55
        });
      }
      return;
    }

    // While a pop/dequeue arc flight is happening, the Stack/Queue renderer draws the flying label until arrival
    const isPopFlight = isMorph && (scene.stackAction === 'pop' || scene.queueAction === 'dequeue') && anim?.suppressDuringPop;
    if (isPopFlight) {
      if (prevEdge) {
        drawEdgePair(out, cx, cy, prevEdge[0], prevEdge[1], 18, theme, {
          vertexColor: prev.alreadyVisited ? theme.DELETE : theme.VAL_TEXT,
          alpha: Math.max(0, 1 - t * 2.4),
          maxWidth: Math.max(80, box.w - 16)
        });
      }
      return;
    }

    const [from, to] = cur;
    const isDiscard = Boolean(scene.alreadyVisited);
    const labelY = cy;
    const textAlpha = isMorph && !prevEdge ? ease : 1;

    out.overlays.push({
      kind: 'fillRect',
      x: cx - 54,
      y: labelY - 17,
      w: 108,
      h: 34,
      radius: 7,
      fill: isDiscard ? theme.INACTIVE_FILL : theme.WARM_CELL_BG,
      stroke: null,
      lineWidth: 0,
      alpha: textAlpha * 0.9
    });

    drawEdgePair(out, cx, labelY + 0.5, from, to, 18, theme, {
      vertexColor: isDiscard ? theme.DELETE : theme.VAL_TEXT,
      alpha: textAlpha,
      maxWidth: 100
    });

    if (isDiscard) {
      out.overlays.push({
        kind: 'textLabel',
        x: cx,
        y: labelY + 28,
        text: `${to} already visited`,
        align: 'center',
        baseline: 'middle',
        font: `700 11.5px ${getFonts().valueFamily}`,
        color: theme.DELETE,
        alpha: isMorph && !prev?.alreadyVisited ? ease : 1
      });
    }
  }

  /**
   * Renders the borderless interactive Pseudocode panel inside `box`
   * with a smoothly gliding active-line highlight bar and animated if-body dimming.
   */
  function renderPseudocodePanel(out, box, lines, scene, theme, title, anim) {
    const prev = anim?.prevScene || null;
    const isMorph = Boolean(prev && anim && anim.t < 0.999);
    const t = isMorph ? clamp01(anim.t) : 1;
    const ease = easeInOut(t);

    out.overlays.push({
      kind: 'textLabel',
      x: box.x + box.w / 2,
      y: box.y - 8,
      text: title || 'Pseudocode',
      align: 'center',
      baseline: 'alphabetic',
      font: `700 15px ${getFonts().valueFamily}`,
      color: theme.TEXT_DARK
    });

    const padY = 8;
    const gutterW = 24;
    const codeStartX = box.x + gutterW + 6;
    const indentStep = 10;
    const availH = Math.max(40, box.h - padY * 2);
    const rowH = availH / lines.length;

    // Fit monospace font size cleanly to both row height and longest pretty-printed line
    let maxCharsWeight = 28;
    for (const ln of lines) {
      const len = ln.tokens
        ? ln.tokens.reduce((acc, tok) => acc + tok.v.length, 0)
        : (ln.text || '').length;
      const weighted = len + (ln.indent || 0) * 1.5;
      if (weighted > maxCharsWeight) maxCharsWeight = weighted;
    }
    const availCodeW = Math.max(120, box.w - gutterW - 14);
    const maxFontByWidth = availCodeW / (maxCharsWeight * 0.61);
    const fontSize = 1.3*Math.max(9.2, Math.min(11.6, rowH * 0.54, maxFontByWidth));
    const charW = fontSize * 0.602;

    const activeLine = typeof scene.activeLine === 'number' ? scene.activeLine : -1;
    const prevActiveLine = typeof prev?.activeLine === 'number' ? prev.activeLine : -1;
    const secondaryLines = new Set(scene.activeLines || []);
    const dimNow = Boolean(scene.alreadyVisited);
    const dimPrev = Boolean(prev?.alreadyVisited);
    const ifBodyAlpha = isMorph ? lerp(dimPrev ? 0.34 : 1, dimNow ? 0.34 : 1, ease) : (dimNow ? 0.34 : 1);

    // Smoothly gliding borderless highlight bar for primary active line
    if (activeLine >= 0) {
      const startLine = isMorph && prevActiveLine >= 0 ? prevActiveLine : activeLine;
      const barY = box.y + padY + lerp(startLine, activeLine, ease) * rowH + 1;
      const barAlpha = isMorph && prevActiveLine < 0 ? ease : 0.9;
      const isIfDiscard = dimNow && Boolean(lines[activeLine]?.isIfCheck);
      out.overlays.push({
        kind: 'fillRect',
        x: box.x + 2,
        y: barY,
        w: box.w - 4,
        h: rowH - 2,
        radius: 5,
        fill: isIfDiscard ? theme.EMPTY_FILL : theme.WARM_CELL_BG,
        stroke: null,
        lineWidth: 0,
        alpha: barAlpha
      });
    } else if (isMorph && prevActiveLine >= 0) {
      out.overlays.push({
        kind: 'fillRect',
        x: box.x + 2,
        y: box.y + padY + prevActiveLine * rowH + 1,
        w: box.w - 4,
        h: rowH - 2,
        radius: 5,
        fill: theme.WARM_CELL_BG,
        stroke: null,
        lineWidth: 0,
        alpha: (1 - ease) * 0.9
      });
    }

    // Secondary companion active lines (e.g., lines 7 & 8 or 9 & 10)
    for (const idx of secondaryLines) {
      if (idx === activeLine || idx < 0 || idx >= lines.length) continue;
      out.overlays.push({
        kind: 'fillRect',
        x: box.x + 2,
        y: box.y + padY + idx * rowH + 1,
        w: box.w - 4,
        h: rowH - 2,
        radius: 5,
        fill: theme.WARM_CELL_BG,
        stroke: null,
        lineWidth: 0,
        alpha: isMorph ? ease * 0.65 : 0.65
      });
    }

    const tokenStyle = (type, isActive, dimmed) => {
      if (dimmed) return { color: theme.TEXT_MUTED, weight: '500', style: '' };
      if (type === 'kw') return { color: theme.HANDLE_ARROW, weight: '700', style: '' };
      if (type === 'fn') return { color: theme.PTR_BLUE, weight: '700', style: '' };
      if (type === 'lit') return { color: theme.POSITIVE_LABEL, weight: '600', style: '' };
      if (type === 'op') return { color: theme.TEXT_MUTED, weight: isActive ? '700' : '600', style: '' };
      return { color: isActive ? theme.TEXT_DARK : theme.PILL_TEXT, weight: isActive ? '700' : '500', style: '' };
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const ly = box.y + padY + i * rowH;
      const cy = ly + rowH / 2 + 0.5;
      const isActive = i === activeLine || secondaryLines.has(i);
      const isDimTarget = Boolean(line.inIfBody);
      const lineAlpha = isDimTarget ? ifBodyAlpha : 1;
      const indent = line.indent || 0;
      const indentPx = indent * indentStep;

      // Subtle line number gutter
      out.overlays.push({
        kind: 'textLabel',
        x: box.x + gutterW - 3,
        y: cy,
        text: String(i + 1),
        align: 'right',
        baseline: 'middle',
        font: `${isActive ? '700' : '500'} ${(fontSize * 0.86).toFixed(1)}px ${getFonts().codeFamily}`,
        color: isActive ? theme.HANDLE_ARROW : theme.TEXT_MUTED,
        alpha: isActive ? 0.95 : 0.55
      });

      // Subtle vertical indentation guide lines for nested blocks
      for (let g = 1; g <= indent; g++) {
        const gx = codeStartX + (g - 1) * indentStep + 3;
        out.connectors.push({
          route: 'line',
          x1: gx,
          y1: ly + 1,
          x2: gx,
          y2: ly + rowH - 1,
          color: theme.INACTIVE_EDGE,
          lineWidth: 1,
          alpha: lineAlpha * 0.65
        });
      }

      if (Array.isArray(line.tokens) && line.tokens.length > 0) {
        let cursorX = codeStartX + indentPx;
        for (const tok of line.tokens) {
          const st = tokenStyle(tok.t, isActive, isDimTarget && dimNow);
          out.overlays.push({
            kind: 'textLabel',
            x: cursorX,
            y: cy,
            text: tok.v,
            align: 'left',
            baseline: 'middle',
            font: `${st.style}${st.weight} ${fontSize.toFixed(1)}px ${getFonts().codeFamily}`,
            color: st.color,
            alpha: lineAlpha
          });
          cursorX += tok.v.length * charW;
        }
      } else {
        out.overlays.push({
          kind: 'textLabel',
          x: codeStartX + indentPx,
          y: cy,
          text: line.text,
          align: 'left',
          baseline: 'middle',
          maxWidth: availCodeW - indentPx,
          font: `${isActive ? '700' : '500'} ${fontSize.toFixed(1)}px ${getFonts().codeFamily}`,
          color: isDimTarget && dimNow
            ? theme.TEXT_MUTED
            : (isActive ? theme.TEXT_DARK : theme.PILL_TEXT),
          alpha: lineAlpha
        });
      }
    }
  }

  families.graphTraversal = {
    GRAPH_PRESETS,
    getPreset,
    cloneGraph,
    buildRandomGraph,
    edgeKey,
    buildAdjacency,
    getVertexIds,
    formatEdge,
    reconstructPath,
    buildPathToScenes,
    layoutSpanningTree,
    createGraphTraversalLayout,
    createTraversalSnapshots,
    extractScene,
    createEmptyFrame,
    createGraphTraversalCompiler,
    drawInlineArrow,
    drawEdgePair,
    measureMonoText,
    measureMonoSegments,
    drawMonoSegments,
    renderDictJumpArrows,
    renderZoneFrame,
    renderGraphZone,
    renderSpanningTreeZone,
    renderDictionaryZone,
    renderTraversalZone,
    renderForwardPathBanner,
    renderEdgeSlot,
    renderPseudocodePanel,
    lerp,
    clamp01,
    easeInOut,
    easeOutCubic,
    quadPoint
  };
})(window);
