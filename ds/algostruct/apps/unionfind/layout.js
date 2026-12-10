(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const uf = (domains.unionfind = domains.unionfind || {});

  const std = core.VISUAL_STANDARD;
  const T = std.tree;

  const UF_GEOM = Object.freeze({
    radius: T.nodeRadius,
    levelH: 90,
    topY: 88,
    slotPitch: 80,
    componentGap: 48,
    loopR: Math.round(T.nodeRadius * 0.72),
    loopOffset: Math.round(T.nodeRadius * 1.18),
    arrayBoxSize: std.cell,
    arrayGap: std.arrayGap,
    arrayPitch: std.arrayPitch
  });

  function resolveForestPositions(state) {
    const n = state?.n ?? 0;
    const parent = state?.parent || [];
    if (n <= 0) {
      return {
        nodes: [],
        components: [],
        maxDepth: 0,
        minX: -120,
        maxX: 120
      };
    }

    const children = Array.from({ length: n }, () => []);
    const roots = [];
    for (let i = 0; i < n; i++) {
      const p = parent[i];
      if (p === i || p < 0 || p >= n) {
        roots.push(i);
      } else {
        children[p].push(i);
      }
    }
    for (let i = 0; i < n; i++) {
      children[i].sort((a, b) => a - b);
    }
    roots.sort((a, b) => a - b);

    const subtreeWidth = new Array(n).fill(UF_GEOM.slotPitch);
    const depths = new Array(n).fill(0);
    let maxDepth = 0;

    function measure(u, depth, visited) {
      if (visited.has(u)) return UF_GEOM.slotPitch;
      visited.add(u);
      depths[u] = depth;
      if (depth > maxDepth) maxDepth = depth;
      if (children[u].length === 0) {
        subtreeWidth[u] = UF_GEOM.slotPitch;
        return subtreeWidth[u];
      }
      let total = 0;
      for (const ch of children[u]) {
        total += measure(ch, depth + 1, visited);
      }
      subtreeWidth[u] = Math.max(UF_GEOM.slotPitch, total);
      return subtreeWidth[u];
    }

    const visitedMeasure = new Set();
    for (const r of roots) {
      measure(r, 0, visitedMeasure);
    }

    const totalForestWidth =
      roots.reduce((acc, r) => acc + subtreeWidth[r], 0) +
      Math.max(0, roots.length - 1) * UF_GEOM.componentGap;

    const nodes = new Array(n);
    const components = [];
    let cursorX = -totalForestWidth / 2;

    function place(u, leftX, visited) {
      if (visited.has(u)) return cursorX;
      visited.add(u);
      const y = UF_GEOM.topY + depths[u] * UF_GEOM.levelH;
      let x;
      if (children[u].length === 0) {
        x = leftX + UF_GEOM.slotPitch / 2;
      } else {
        let childCursor = leftX;
        const childXs = [];
        for (const ch of children[u]) {
          const cx = place(ch, childCursor, visited);
          childXs.push(cx);
          childCursor += subtreeWidth[ch];
        }
        x = (childXs[0] + childXs[childXs.length - 1]) / 2;
      }
      nodes[u] = {
        id: u,
        x,
        y,
        depth: depths[u],
        parent: parent[u],
        isRoot: parent[u] === u
      };
      return x;
    }

    const visitedPlace = new Set();
    for (const r of roots) {
      const compW = subtreeWidth[r];
      const rootX = place(r, cursorX, visitedPlace);
      components.push({
        root: r,
        minX: cursorX,
        maxX: cursorX + compW,
        rootX
      });
      cursorX += compW + UF_GEOM.componentGap;
    }

    // Fallback for any disconnected cycle edge-case
    for (let i = 0; i < n; i++) {
      if (!nodes[i]) {
        nodes[i] = {
          id: i,
          x: cursorX + UF_GEOM.slotPitch / 2,
          y: UF_GEOM.topY,
          depth: 0,
          parent: parent[i],
          isRoot: parent[i] === i
        };
        cursorX += UF_GEOM.slotPitch;
      }
    }

    let minX = Infinity;
    let maxX = -Infinity;
    for (const node of nodes) {
      minX = Math.min(minX, node.x - UF_GEOM.radius - 14);
      maxX = Math.max(maxX, node.x + UF_GEOM.radius + 14);
    }

    return { nodes, components, maxDepth, minX, maxX };
  }

  const UnionFindLayout = {
    cameraPolicy: {
      profile: 'centered',
      emptyAnchorY: UF_GEOM.topY,
      padY: 84,
      padX: 72,
      rightSafePad: 40,
      bottomSafePad: 36
    },

    getCacheKey(snapshot) {
      const st = snapshot?.state;
      if (!st || !Array.isArray(st.parent)) return 'empty';
      return `${st.n}:${st.parent.join(',')}`;
    },

    resolve(snapshot) {
      const st = snapshot?.state;
      if (!st || !st.n) {
        return {
          nodes: [],
          components: [],
          arrayY: 260,
          arrayStartX: 0,
          maxDepth: 0,
          bounds: { minX: -200, maxX: 200, minY: 0, maxY: 320, hasNodes: false }
        };
      }

      const forest = resolveForestPositions(st);
      const forestBottomY = UF_GEOM.topY + forest.maxDepth * UF_GEOM.levelH + UF_GEOM.radius;
      const arrayY = Math.max(forestBottomY + 84, 260);
      const totalArrW = st.n * UF_GEOM.arrayPitch - UF_GEOM.arrayGap;
      const arrayStartX = -totalArrW / 2;

      const minX = Math.min(forest.minX, arrayStartX - 96);
      const maxX = Math.max(forest.maxX, arrayStartX + totalArrW + 32);
      const loopTopY = UF_GEOM.topY - (UF_GEOM.loopOffset + UF_GEOM.loopR);
      const minY = loopTopY - 16;
      const maxY = arrayY + UF_GEOM.arrayBoxSize + 44;

      return {
        nodes: forest.nodes,
        components: forest.components,
        maxDepth: forest.maxDepth,
        arrayY,
        arrayStartX,
        bounds: { minX, maxX, minY, maxY, hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || { minX: -200, maxX: 200, minY: 0, maxY: 320, hasNodes: false };
    }
  };

  uf.UF_GEOM = UF_GEOM;
  uf.UnionFindLayout = UnionFindLayout;
})(globalThis);
