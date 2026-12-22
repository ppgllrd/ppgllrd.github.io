(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const uf = (domains.unionfind = domains.unionfind || {});

  const DEFAULT_N = 8;
  const MIN_N = 4;
  const MAX_N = 12;

  const STRATEGIES = Object.freeze([
    { id: 'size', label: 'By Size' },
    { id: 'rank', label: 'By Rank' },
    { id: 'naive', label: 'Quick-Union (Naive)' }
  ]);

  const PRESETS = Object.freeze([
    { id: 'sample', name: 'Sample Forest' },
    { id: 'singletons', name: 'All Singletons' },
    { id: 'chain', name: 'Deep Chain' }
  ]);

  function clampN(n) {
    const parsed = Number.parseInt(n, 10);
    if (!Number.isFinite(parsed)) return DEFAULT_N;
    return Math.max(MIN_N, Math.min(MAX_N, parsed));
  }

  function cloneState(st) {
    return {
      n: st.n,
      parent: st.parent.slice(),
      size: st.size.slice(),
      rank: st.rank.slice(),
      strategy: st.strategy,
      pathCompression: Boolean(st.pathCompression),
      presetId: st.presetId || 'sample',
      lastOp: st.lastOp ? { ...st.lastOp } : null
    };
  }

  function computeTreeMetrics(parent) {
    const n = parent.length;
    const children = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++) {
      const p = parent[i];
      if (p !== i && p >= 0 && p < n) {
        children[p].push(i);
      }
    }
    const size = new Array(n).fill(1);
    const rank = new Array(n).fill(0);

    function dfs(u) {
      let s = 1;
      let maxH = 0;
      for (const ch of children[u]) {
        dfs(ch);
        s += size[ch];
        maxH = Math.max(maxH, rank[ch] + 1);
      }
      size[u] = s;
      rank[u] = maxH;
    }

    for (let i = 0; i < n; i++) {
      if (parent[i] === i) dfs(i);
    }
    return { size, rank };
  }

  function buildParentPreset(n, presetId, strategy = 'size') {
    const count = clampN(n);
    const parent = Array.from({ length: count }, (_, i) => i);

    if (presetId === 'chain') {
      for (let i = 1; i < count; i++) {
        parent[i] = i - 1;
      }
    } else if (presetId === 'sample') {
      // Build a multi-component forest with depth-2 tree {0,1,2,3} so Find(3) & Path Compression shine immediately
      const unions = [
        [0, 1],
        [2, 3],
        [0, 2],
        [5, 6]
      ];
      for (const [a, b] of unions) {
        if (a < count && b < count) {
          parent[b] = a;
        }
      }
      if (count >= 10) {
        parent[9] = 8;
      }
    }

    const { size, rank } = computeTreeMetrics(parent);
    return {
      n: count,
      parent,
      size,
      rank,
      strategy: STRATEGIES.some(s => s.id === strategy) ? strategy : 'size',
      pathCompression: true,
      presetId: presetId || 'sample',
      lastOp: null
    };
  }

  function createEmptyState(
    presetId = 'sample',
    n = DEFAULT_N,
    strategy = 'size',
    pathCompression = true
  ) {
    const st = buildParentPreset(n, presetId, strategy);
    st.pathCompression = Boolean(pathCompression);
    return st;
  }

  function countComponents(state) {
    let count = 0;
    for (let i = 0; i < state.n; i++) {
      if (state.parent[i] === i) count++;
    }
    return count;
  }

  function isAllSingletons(state) {
    if (!state || !Array.isArray(state.parent)) return true;
    for (let i = 0; i < state.n; i++) {
      if (state.parent[i] !== i) return false;
    }
    return true;
  }

  function getEquivalenceClasses(state) {
    const groups = new Map();
    const roots = [];
    for (let i = 0; i < state.n; i++) {
      let cur = i;
      let guard = 0;
      while (state.parent[cur] !== cur && guard < state.n) {
        cur = state.parent[cur];
        guard++;
      }
      if (!groups.has(cur)) {
        groups.set(cur, []);
        roots.push(cur);
      }
      groups.get(cur).push(i);
    }
    return roots.map(rootId => ({ root: rootId, members: groups.get(rootId) }));
  }

  function createModel(initialState) {
    let state = cloneState(
      initialState || createEmptyState('sample', DEFAULT_N, 'size', true)
    );
    const recorder = new core.TraceRecorder(null, null, '', 0, { empty: true });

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
      pushStep(text || 'Ready.', {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function traceFind(x, options = {}) {
      const preservedRoots = options.preservedRoots || [];
      const rootHighlightRole = options.rootRole || 'FOUND';
      const labelPrefix = options.prefix || `find(${x})`;

      const baseRoles = () => {
        const roles = {};
        for (const pr of preservedRoots) {
          roles[pr] = 'WINNER';
        }
        return roles;
      };

      const baseSelfLoops = () => {
        const loops = {};
        for (const pr of preservedRoots) {
          loops[pr] = 'winner';
        }
        return loops;
      };

      const path = [];
      let cur = x;
      let guard = 0;

      // Initial highlight on starting element
      {
        const nodeRoles = baseRoles();
        const cellRoles = baseRoles();
        nodeRoles[cur] = 'ACTIVE';
        cellRoles[cur] = 'ACTIVE';
        pushStep(`${labelPrefix}: start at element ${cur} (parent[${cur}] = ${state.parent[cur]}).`, {
          nodeRoles,
          cellRoles,
          activeSelfLoops: baseSelfLoops(),
          flashNodes: [cur],
          flashCells: [cur]
        });
      }

      while (state.parent[cur] !== cur && guard <= state.n) {
        path.push(cur);
        const next = state.parent[cur];
        const nodeRoles = baseRoles();
        const cellRoles = baseRoles();
        const activeEdges = [];
        for (let i = 0; i < path.length - 1; i++) {
          nodeRoles[path[i]] = 'VISITED';
          cellRoles[path[i]] = 'VISITED';
          activeEdges.push({ from: path[i], to: state.parent[path[i]], variant: 'path' });
        }
        nodeRoles[cur] = 'ACTIVE';
        cellRoles[cur] = 'ACTIVE';
        activeEdges.push({ from: cur, to: next, variant: 'path' });

        pushStep(`${labelPrefix}: parent[${cur}] = ${next} ≠ ${cur} → follow arc ${cur} → ${next}.`, {
          nodeRoles,
          cellRoles,
          activeEdges,
          activeSelfLoops: baseSelfLoops(),
          flashCells: [cur]
        });

        cur = next;
        guard++;
      }

      const rootId = cur;
      path.push(rootId);

      // Root discovered via self-loop parent[root] === root
      {
        const nodeRoles = baseRoles();
        const cellRoles = baseRoles();
        const activeEdges = [];
        for (let i = 0; i < path.length - 1; i++) {
          nodeRoles[path[i]] = 'VISITED';
          cellRoles[path[i]] = 'VISITED';
          activeEdges.push({ from: path[i], to: state.parent[path[i]], variant: 'path' });
        }
        nodeRoles[rootId] = rootHighlightRole;
        cellRoles[rootId] = rootHighlightRole;
        const activeSelfLoops = { ...baseSelfLoops(), [rootId]: rootHighlightRole === 'WINNER' ? 'winner' : 'found' };

        pushStep(
          `${labelPrefix}: parent[${rootId}] = ${rootId} (self-loop) → root is ${rootId}.`,
          {
            nodeRoles,
            cellRoles,
            activeEdges,
            activeSelfLoops,
            flashNodes: [rootId],
            flashCells: [rootId]
          }
        );
      }

      // Path Compression if enabled and any node on the path is not yet direct child of root
      const toCompress = state.pathCompression
        ? path.filter(v => v !== rootId && state.parent[v] !== rootId)
        : [];

      if (toCompress.length > 0) {
        const nodeRoles = baseRoles();
        const cellRoles = baseRoles();
        nodeRoles[rootId] = rootHighlightRole;
        cellRoles[rootId] = rootHighlightRole;
        const activeEdges = [];
        for (const v of toCompress) {
          nodeRoles[v] = 'COMPRESS';
          cellRoles[v] = 'COMPRESS';
          activeEdges.push({ from: v, to: state.parent[v], variant: 'path' });
        }
        const activeSelfLoops = { ...baseSelfLoops(), [rootId]: rootHighlightRole === 'WINNER' ? 'winner' : 'found' };
        pushStep(
          `Path compression: redirect {${toCompress.join(', ')}} directly to root ${rootId}.`,
          {
            nodeRoles,
            cellRoles,
            activeEdges,
            activeSelfLoops
          }
        );

        for (const v of toCompress) {
          state.parent[v] = rootId;
          const stepRoles = baseRoles();
          const stepCellRoles = baseRoles();
          stepRoles[rootId] = rootHighlightRole;
          stepCellRoles[rootId] = rootHighlightRole;
          stepRoles[v] = 'COMPRESS';
          stepCellRoles[v] = 'COMPRESS';

          pushTransition('', {
            nodeRoles: stepRoles,
            cellRoles: stepCellRoles,
            activeEdges: [{ from: v, to: rootId, variant: 'compress' }],
            activeSelfLoops
          });

          pushStep(`Compress: set parent[${v}] = ${rootId}.`, {
            nodeRoles: stepRoles,
            cellRoles: stepCellRoles,
            activeEdges: [{ from: v, to: rootId, variant: 'compress' }],
            activeSelfLoops,
            flashNodes: [v],
            flashCells: [v]
          });
        }
      }

      return rootId;
    }

    function runFind(xRaw) {
      const x = Number.parseInt(xRaw, 10);
      if (!Number.isFinite(x) || x < 0 || x >= state.n) {
        return showCurrent(`Enter an element index between 0 and ${state.n - 1}.`);
      }

      pushStep(`find(${x}): start.`, {}, { pause: 0 });
      const rootId = traceFind(x);
      state.lastOp = { type: 'find', x, root: rootId };

      const finalText = `find(${x}) = ${rootId} (equivalence class size ${state.size[rootId]}).`;
      pushStep(
        finalText,
        {
          nodeRoles: { [rootId]: 'FOUND', ...(x !== rootId ? { [x]: 'VISITED' } : {}) },
          cellRoles: { [rootId]: 'FOUND', ...(x !== rootId ? { [x]: 'VISITED' } : {}) },
          activeSelfLoops: { [rootId]: 'found' },
          activeEdges: x !== rootId ? [{ from: x, to: state.parent[x], variant: 'path' }] : [],
          flashNodes: [rootId],
          flashCells: [rootId]
        },
        { pause: 1.05 }
      );
      pushStep(finalText, {}, { pause: 0 });

      return recorder.toSnapshots();
    }

    function runConnected(xRaw, yRaw) {
      const x = Number.parseInt(xRaw, 10);
      const y = Number.parseInt(yRaw, 10);
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < 0 ||
        x >= state.n ||
        y < 0 ||
        y >= state.n
      ) {
        return showCurrent(`Enter element indices x and y between 0 and ${state.n - 1}.`);
      }

      pushStep(`connected(${x}, ${y}): check roots.`, {}, { pause: 0 });
      const rx = traceFind(x, { prefix: `find(${x})`, rootRole: 'WINNER' });
      const ry = traceFind(y, {
        prefix: `find(${y})`,
        preservedRoots: [rx],
        rootRole: 'FOUND'
      });

      const same = rx === ry;
      state.lastOp = { type: 'connected', x, y, rootX: rx, rootY: ry, connected: same };

      const finalText = same
        ? `connected(${x}, ${y}) = true · same root ${rx}.`
        : `connected(${x}, ${y}) = false · different roots (${rx} ≠ ${ry}).`;

      if (same) {
        pushStep(
          finalText,
          {
            nodeRoles: { [rx]: 'FOUND', ...(x !== rx ? { [x]: 'FOUND' } : {}), ...(y !== rx ? { [y]: 'FOUND' } : {}) },
            cellRoles: { [rx]: 'FOUND', [x]: 'FOUND', [y]: 'FOUND' },
            activeSelfLoops: { [rx]: 'found' },
            flashNodes: x === y ? [rx] : [x, y, rx],
            flashCells: [rx]
          },
          { pause: 1.05 }
        );
      } else {
        pushStep(
          finalText,
          {
            nodeRoles: { [rx]: 'LOSER', [ry]: 'FOUND' },
            cellRoles: { [rx]: 'LOSER', [ry]: 'FOUND' },
            activeSelfLoops: { [rx]: 'loser', [ry]: 'found' },
            flashNodes: [rx, ry],
            flashCells: [rx, ry]
          },
          { pause: 1.05 }
        );
      }
      pushStep(finalText, {}, { pause: 0 });

      return recorder.toSnapshots();
    }

    function runUnion(xRaw, yRaw) {
      const x = Number.parseInt(xRaw, 10);
      const y = Number.parseInt(yRaw, 10);
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < 0 ||
        x >= state.n ||
        y < 0 ||
        y >= state.n
      ) {
        return showCurrent(`Enter element indices x and y between 0 and ${state.n - 1}.`);
      }

      pushStep(`union(${x}, ${y}): find roots.`, {}, { pause: 0 });
      const rx = traceFind(x, { prefix: `find(${x})`, rootRole: 'WINNER' });
      const ry = traceFind(y, {
        prefix: `find(${y})`,
        preservedRoots: [rx],
        rootRole: 'FOUND'
      });

      if (rx === ry) {
        state.lastOp = { type: 'union', x, y, rootX: rx, rootY: ry, merged: false };
        const sameText = `union(${x}, ${y}): root(${x}) = root(${y}) = ${rx} · already connected.`;
        pushStep(
          sameText,
          {
            nodeRoles: { [rx]: 'FOUND' },
            cellRoles: { [rx]: 'FOUND' },
            activeSelfLoops: { [rx]: 'found' },
            flashNodes: [rx],
            flashCells: [rx]
          },
          { pause: 1.05 }
        );
        pushStep(sameText, {}, { pause: 0 });
        return recorder.toSnapshots();
      }

      let winner = rx;
      let loser = ry;
      let compareText = `Quick-Union: attach root ${ry} under root ${rx}.`;
      let rankTieBump = false;

      if (state.strategy === 'size') {
        if (state.size[rx] < state.size[ry]) {
          winner = ry;
          loser = rx;
        }
        compareText = `By Size: size[${rx}] = ${state.size[rx]}, size[${ry}] = ${state.size[ry]} → root ${winner} absorbs ${loser}.`;
      } else if (state.strategy === 'rank') {
        if (state.rank[rx] < state.rank[ry]) {
          winner = ry;
          loser = rx;
        } else if (state.rank[rx] === state.rank[ry]) {
          rankTieBump = true;
        }
        compareText = rankTieBump
          ? `By Rank: rank[${rx}] = rank[${ry}] = ${state.rank[rx]} (tie) → attach ${loser} under ${winner} and increment rank[${winner}].`
          : `By Rank: rank[${rx}] = ${state.rank[rx]}, rank[${ry}] = ${state.rank[ry]} → attach smaller-rank ${loser} under ${winner}.`;
      }

      pushStep(compareText, {
        nodeRoles: { [winner]: 'WINNER', [loser]: 'LOSER' },
        cellRoles: { [winner]: 'WINNER', [loser]: 'LOSER' },
        activeSelfLoops: { [winner]: 'winner', [loser]: 'loser' }
      });

      // Perform actual union
      state.parent[loser] = winner;
      state.size[winner] += state.size[loser];
      if (rankTieBump) {
        state.rank[winner] += 1;
      }
      state.lastOp = { type: 'union', x, y, winner, loser, merged: true };

      pushTransition('', {
        nodeRoles: { [winner]: 'FOUND', [loser]: 'WINNER' },
        cellRoles: { [winner]: 'FOUND', [loser]: 'WINNER' },
        activeEdges: [{ from: loser, to: winner, variant: 'new' }],
        activeSelfLoops: { [winner]: 'found' }
      });

      const mergedText = `union(${x}, ${y}) complete: parent[${loser}] = ${winner} (class root ${winner}, size ${state.size[winner]}).`;
      pushStep(
        mergedText,
        {
          nodeRoles: { [winner]: 'FOUND', [loser]: 'WINNER' },
          cellRoles: { [winner]: 'FOUND', [loser]: 'WINNER' },
          activeEdges: [{ from: loser, to: winner, variant: 'new' }],
          activeSelfLoops: { [winner]: 'found' },
          flashNodes: [loser],
          flashCells: [loser]
        },
        { pause: 1.05 }
      );
      pushStep(mergedText, {}, { pause: 0 });

      return recorder.toSnapshots();
    }

    function setSize(newN) {
      const nextN = clampN(newN);
      state = buildParentPreset(nextN, 'sample', state.strategy);
      state.pathCompression = Boolean(initialState?.pathCompression ?? state.pathCompression);
      pushStep(`Resized to ${nextN} elements (0..${nextN - 1}) with ${countComponents(state)} equivalence classes.`);
      return recorder.toSnapshots();
    }

    function selectPreset(presetId) {
      const prevStrategy = state.strategy;
      const prevComp = state.pathCompression;
      state = buildParentPreset(state.n, presetId, prevStrategy);
      state.pathCompression = prevComp;
      const label = PRESETS.find(p => p.id === presetId)?.name || presetId;
      pushStep(`Loaded preset "${label}" (${state.n} elements, ${countComponents(state)} equivalence classes).`);
      return recorder.toSnapshots();
    }

    function setStrategy(strategyId) {
      if (!STRATEGIES.some(s => s.id === strategyId)) return [];
      state.strategy = strategyId;
      const label = STRATEGIES.find(s => s.id === strategyId)?.label || strategyId;
      pushStep(`Union heuristic set to ${label}.`, {}, { pause: 0 });
      return recorder.toSnapshots();
    }

    function setPathCompression(enabled) {
      state.pathCompression = Boolean(enabled);
      pushStep(
        `Path compression ${state.pathCompression ? 'enabled' : 'disabled'}.`,
        {},
        { pause: 0 }
      );
      return recorder.toSnapshots();
    }

    function resetToSingletons() {
      const prevStrategy = state.strategy;
      const prevComp = state.pathCompression;
      state = buildParentPreset(state.n, 'singletons', prevStrategy);
      state.pathCompression = prevComp;
      pushStep(`Reset: ${state.n} singleton equivalence classes (parent[i] = i).`);
      return recorder.toSnapshots();
    }

    function randomize() {
      const next = buildParentPreset(state.n, 'singletons', state.strategy);
      next.pathCompression = state.pathCompression;
      next.presetId = 'random';
      const targetUnions = Math.max(2, Math.floor(next.n * 0.65));
      const rng = Math.random;
      let attempts = 0;
      let merged = 0;
      while (merged < targetUnions && attempts < next.n * 8) {
        attempts++;
        const a = Math.floor(rng() * next.n);
        const b = Math.floor(rng() * next.n);
        if (a === b) continue;
        let ra = a;
        while (next.parent[ra] !== ra) ra = next.parent[ra];
        let rb = b;
        while (next.parent[rb] !== rb) rb = next.parent[rb];
        if (ra === rb) continue;
        let win = ra;
        let lose = rb;
        if (next.strategy === 'size' && next.size[ra] < next.size[rb]) {
          win = rb;
          lose = ra;
        } else if (next.strategy === 'rank' && next.rank[ra] < next.rank[rb]) {
          win = rb;
          lose = ra;
        }
        next.parent[lose] = win;
        next.size[win] += next.size[lose];
        if (next.strategy === 'rank' && next.rank[ra] === next.rank[rb]) {
          next.rank[win] += 1;
        }
        merged++;
      }
      state = next;
      pushStep(`Generated random forest with ${countComponents(state)} equivalence classes.`);
      return recorder.toSnapshots();
    }

    return {
      getState: () => cloneState(state),
      showCurrent,
      runFind,
      runUnion,
      runConnected,
      setSize,
      selectPreset,
      setStrategy,
      setPathCompression,
      resetToSingletons,
      randomize
    };
  }

  uf.DEFAULT_N = DEFAULT_N;
  uf.MIN_N = MIN_N;
  uf.MAX_N = MAX_N;
  uf.STRATEGIES = STRATEGIES;
  uf.PRESETS = PRESETS;
  uf.createEmptyState = createEmptyState;
  uf.computeTreeMetrics = computeTreeMetrics;
  uf.countComponents = countComponents;
  uf.isAllSingletons = isAllSingletons;
  uf.getEquivalenceClasses = getEquivalenceClasses;
  uf.createModel = createModel;
})(globalThis);
