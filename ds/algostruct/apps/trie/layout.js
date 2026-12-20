(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const trie = (domains.trie = domains.trie || {});

  const T = core.VISUAL_STANDARD.tree;

  const TRIE_METRICS = Object.freeze({
    nodeRadius: T.nodeRadius,
    levelHeight: T.bstLevelHeight,
    topOffset: T.topOffset,
    circleGap: 18,
    structW: 88,
    structH: 40,
    structGapX: 28,
    structLevelHeight: 112,
    structTopOffset: 94,
    structSlotW: 24,
    structSlotH: 22
  });

  function halfH(structView) {
    return structView ? TRIE_METRICS.structH / 2 : TRIE_METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? TRIE_METRICS.structLevelHeight : TRIE_METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? TRIE_METRICS.structTopOffset : TRIE_METRICS.topOffset;
  }

  function structWidthForNode(node) {
    const keys = trie.sortedChildKeys(node);
    const mapSlotsW = Math.max(1, keys.length) * (TRIE_METRICS.structSlotW + 4) + 6;
    return Math.max(TRIE_METRICS.structW, 44 + mapSlotsW);
  }

  function getFloatingPos(resolved, floating, structView) {
    if (!floating) return null;
    const targetPos = resolved.layout.get(floating.targetId);
    if (!targetPos) return null;
    const hh = halfH(structView);
    if (floating.isCreating || floating.isMissing) {
      return {
        x: targetPos.x,
        y: targetPos.y + hh + 38,
        targetX: targetPos.x,
        targetY: targetPos.y
      };
    }
    return {
      x: targetPos.x,
      y: targetPos.y - (structView ? hh + 42 : TRIE_METRICS.nodeRadius * 2.1),
      targetX: targetPos.x,
      targetY: targetPos.y
    };
  }

  function calculateTrieLayout(rootNode, structView) {
    const layout = new Map();
    if (!rootNode) return layout;

    const lvlH = levelHeight(structView);
    const topOff = topOffset(structView);
    const baseGap = structView ? TRIE_METRICS.structGapX : TRIE_METRICS.circleGap;
    const widths = new Map();

    const measure = n => {
      const keys = trie.sortedChildKeys(n);
      const selfW = structView ? structWidthForNode(n) : TRIE_METRICS.nodeRadius * 2 + 10;
      if (keys.length === 0) {
        widths.set(n.id, selfW);
        return selfW;
      }
      let total = 0;
      keys.forEach((ch, idx) => {
        total += measure(n.children[ch]);
        if (idx < keys.length - 1) total += baseGap;
      });
      const subW = Math.max(selfW, total);
      widths.set(n.id, subW);
      return subW;
    };

    const assign = (n, centerX, depth) => {
      const selfW = structView ? structWidthForNode(n) : TRIE_METRICS.nodeRadius * 2;
      layout.set(n.id, {
        x: centerX,
        y: topOff + depth * lvlH,
        depth,
        char: n.char,
        prefix: n.prefix,
        isEnd: Boolean(n.isEnd),
        structW: selfW
      });

      const keys = trie.sortedChildKeys(n);
      if (keys.length === 0) return;

      let totalChildrenW = 0;
      keys.forEach((ch, idx) => {
        totalChildrenW += widths.get(n.children[ch].id);
        if (idx < keys.length - 1) totalChildrenW += baseGap;
      });

      let cursorX = centerX - totalChildrenW / 2;
      keys.forEach((ch, idx) => {
        const child = n.children[ch];
        const cw = widths.get(child.id);
        assign(child, cursorX + cw / 2, depth + 1);
        cursorX += cw + (idx < keys.length - 1 ? baseGap : 0);
      });
    };

    measure(rootNode);
    assign(rootNode, 0, 0);
    return layout;
  }

  function getBoundsFromLayout(layout, structView) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let hasNodes = false;
    const hh = halfH(structView);

    layout.forEach(pos => {
      hasNodes = true;
      const hw = structView ? pos.structW / 2 + 12 : 42;
      minX = Math.min(minX, pos.x - hw);
      maxX = Math.max(maxX, pos.x + hw);
      minY = Math.min(minY, pos.y - hh - 40);
      maxY = Math.max(maxY, pos.y + hh + 38);
    });

    if (hasNodes) {
      minY -= structView ? 48 : 20;
      maxY += 18;
    }

    return { minX, maxX, minY, maxY, hasNodes };
  }

  const TrieLayout = {
    cameraPolicy: { profile: 'centered', padX: 28, padY: 22 },

    resolve(snapshot, viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const layout = calculateTrieLayout(snapshot?.state, structView);
      const bounds = getBoundsFromLayout(layout, structView);
      return { layout, bounds, structView };
    },

    getBounds(resolved) {
      const b = resolved?.bounds;
      if (!b || !b.hasNodes) {
        return { minX: -200, maxX: 200, minY: 0, maxY: 280, hasNodes: false };
      }
      return b;
    }
  };

  trie.TRIE_METRICS = TRIE_METRICS;
  trie.halfH = halfH;
  trie.levelHeight = levelHeight;
  trie.topOffset = topOffset;
  trie.structWidthForNode = structWidthForNode;
  trie.getFloatingPos = getFloatingPos;
  trie.TrieLayout = TrieLayout;
})(globalThis);
