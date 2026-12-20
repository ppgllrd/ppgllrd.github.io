(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bplustree = domains.bplustree || {});

  const T = core.VISUAL_STANDARD.tree;

  const METRICS = Object.freeze({
    // Logical view — matches 2-3 Tree / BST / AVL capsule & circle metrics
    nodeRadius: T.nodeRadius,
    nodeH: T.nodeRadius * 2,
    keySlotW: Math.round(T.nodeRadius * 1.54),
    emptyW: T.nodeRadius * 2,
    siblingGap: 42, // Extra room between leaves for horizontal next arrows
    levelHeight: T.levelHeight + 10,
    topOffset: T.topOffset,
    nullDrop: T.nullDrop,
    leafNextStub: 24,
    // Implementation / Struct view — [c0][e0]...[e_{k-1}][c_k] (or leaf adds [next])
    structPtrW: 26,
    structElemW: 26,
    structNextW: 32,
    structH: T.structH,
    structGap: 4,
    structValW: 36,
    structValH: T.structValH - 6,
    structValGap: 18,
    structLevelHeight: 174,
    structTopOffset: 112,
    structSiblingGap: 58,
    structNullDrop: 22
  });

  function getRoot(state) {
    return state && typeof state === 'object' && 'root' in state ? state.root : state;
  }

  function getOrder(state) {
    return state && typeof state === 'object' && state.order ? state.order : domain.DEFAULT_ORDER;
  }

  function getStructValueBoxWidth(val) {
    const str = String(val ?? '');
    return Math.max(METRICS.structValW, str.length * 10 + 12);
  }

  function getNodeWidth(node, structView, order = domain.DEFAULT_ORDER) {
    const keyCount = node.keys.length;
    if (structView) {
      const shownKeys = Math.max(keyCount, Math.max(2, order - 1));
      if (node.isLeaf) {
        // [e0][e1]...[e_{max-1}][next]
        return (
          shownKeys * METRICS.structElemW +
          METRICS.structNextW +
          shownKeys * METRICS.structGap
        );
      }
      // [c0][e0][c1]...[e_{max-1}][c_{max}]
      const shownPtrs = shownKeys + 1;
      return (
        shownPtrs * METRICS.structPtrW +
        shownKeys * METRICS.structElemW +
        (shownPtrs + shownKeys - 1) * METRICS.structGap
      );
    }
    if (keyCount <= 1) return METRICS.nodeRadius * 2;
    return keyCount * METRICS.keySlotW;
  }

  function getNodeHeight(structView) {
    return structView ? METRICS.structH : METRICS.nodeRadius * 2;
  }

  function getKeyCenterOffsetX(node, keyIdx, structView, order = domain.DEFAULT_ORDER) {
    const totalW = getNodeWidth(node, structView, order);
    if (structView) {
      if (node.isLeaf) {
        const cellX = keyIdx * (METRICS.structElemW + METRICS.structGap);
        return -totalW / 2 + cellX + METRICS.structElemW / 2;
      }
      const cellX =
        METRICS.structPtrW +
        METRICS.structGap +
        keyIdx * (METRICS.structElemW + METRICS.structPtrW + 2 * METRICS.structGap);
      return -totalW / 2 + cellX + METRICS.structElemW / 2;
    }
    if (node.keys.length <= 1) return 0;
    const slotW = totalW / node.keys.length;
    return -totalW / 2 + keyIdx * slotW + slotW / 2;
  }

  function getKeyCenterOffsetY(structView) {
    if (!structView) return 0;
    return METRICS.structH / 2 + METRICS.structValGap + METRICS.structValH / 2;
  }

  function getPortOffset(node, slotIdx, structView, order = domain.DEFAULT_ORDER) {
    const totalW = getNodeWidth(node, structView, order);
    const h = getNodeHeight(structView);
    if (structView) {
      const shownKeys = Math.max(node.keys.length, Math.max(2, order - 1));
      const shownPtrs = shownKeys + 1;
      const clamped = Math.max(0, Math.min(shownPtrs - 1, slotIdx));
      const ptrX = clamped * (METRICS.structPtrW + METRICS.structElemW + 2 * METRICS.structGap);
      return {
        x: -totalW / 2 + ptrX + METRICS.structPtrW / 2,
        y: 0
      };
    }
    const n = node.keys.length;
    if (n <= 1) {
      if (slotIdx <= 0) return { x: -METRICS.nodeRadius * 0.45, y: METRICS.nodeRadius * 0.85 };
      return { x: METRICS.nodeRadius * 0.45, y: METRICS.nodeRadius * 0.85 };
    }
    const slotW = totalW / n;
    if (slotIdx <= 0) return { x: -totalW / 2 + METRICS.nodeRadius * 0.52, y: h / 2 };
    if (slotIdx >= n) return { x: totalW / 2 - METRICS.nodeRadius * 0.52, y: h / 2 };
    return { x: -totalW / 2 + slotIdx * slotW, y: h / 2 };
  }

  function getFloatingPos(resolved, floating, structView) {
    if (!floating) return null;
    const pos = resolved.layout.get(floating.targetId);
    if (!pos) return null;
    const hh = getNodeHeight(structView) / 2;
    if (floating.pillOnly) {
      return {
        x: pos.x,
        y: pos.y - hh - 20,
        targetX: pos.x,
        targetY: pos.y
      };
    }
    return {
      x: pos.x,
      y: pos.y - (structView ? hh + 36 : METRICS.nodeRadius * 2.15),
      targetX: pos.x,
      targetY: pos.y
    };
  }

  const BPlusLayout = {
    baseMorphSpeed: 1.55,
    cameraPolicy: { profile: 'centered' },

    resolve(snapshot, viewOpts) {
      const rootNode = getRoot(snapshot.state);
      const order = getOrder(snapshot.state);
      const structView = Boolean(viewOpts?.structView);
      const layout = new Map();
      const metrics = new Map();
      const keyPositions = new Map();
      const leafOrder = [];

      if (!rootNode) {
        return {
          order,
          layout,
          metrics,
          keyPositions,
          leafOrder,
          bounds: { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false }
        };
      }

      const gap = structView ? METRICS.structSiblingGap : METRICS.siblingGap;
      const lvlH = structView ? METRICS.structLevelHeight : METRICS.levelHeight;
      const topOff = structView ? METRICS.structTopOffset : METRICS.topOffset;
      const h = getNodeHeight(structView);
      const valOffY = getKeyCenterOffsetY(structView);

      const subWidth = new Map();
      const measure = node => {
        const selfW = getNodeWidth(node, structView, order);
        if (node.isLeaf || !node.children || node.children.length === 0) {
          subWidth.set(node.id, selfW);
          return selfW;
        }
        let childrenTotal = 0;
        for (let i = 0; i < node.children.length; i++) {
          if (i > 0) childrenTotal += gap;
          childrenTotal += measure(node.children[i]);
        }
        const total = Math.max(selfW, childrenTotal);
        subWidth.set(node.id, total);
        return total;
      };
      measure(rootNode);

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      const assign = (node, centerX, depth, parentId, childIdx) => {
        const w = getNodeWidth(node, structView, order);
        const y = depth * lvlH + topOff;
        layout.set(node.id, { x: centerX, y, w, h, node, parentId, childIdx, depth, order });
        metrics.set(node.id, { depth, w, h, isLeaf: node.isLeaf, degree: node.children.length });
        if (node.isLeaf) leafOrder.push(node.id);

        for (let i = 0; i < node.keys.length; i++) {
          const val = node.keys[i];
          const kKey = `${node.id}:${val}`;
          keyPositions.set(kKey, {
            x: centerX + getKeyCenterOffsetX(node, i, structView, order),
            y: y + valOffY,
            nodeId: node.id,
            keyIdx: i,
            val
          });
        }

        const rightPad = node.isLeaf ? METRICS.leafNextStub + 24 : 32;
        minX = Math.min(minX, centerX - w / 2 - 36);
        maxX = Math.max(maxX, centerX + w / 2 + rightPad);
        minY = Math.min(
          minY,
          y - h / 2 - (depth === 0 ? (structView ? 82 : 62) : 24)
        );
        maxY = Math.max(
          maxY,
          y + h / 2 + (structView ? METRICS.structValGap + METRICS.structValH + 34 : 38)
        );

        if (!node.isLeaf && node.children && node.children.length > 0) {
          let totalChildrenW = 0;
          for (let i = 0; i < node.children.length; i++) {
            if (i > 0) totalChildrenW += gap;
            totalChildrenW += subWidth.get(node.children[i].id);
          }
          let cursorX = centerX - totalChildrenW / 2;
          for (let i = 0; i < node.children.length; i++) {
            const child = node.children[i];
            const cw = subWidth.get(child.id);
            assign(child, cursorX + cw / 2, depth + 1, node.id, i);
            cursorX += cw + gap;
          }
        }
      };

      assign(rootNode, 0, 0, null, -1);

      const shiftX = (minX + maxX) / 2;
      layout.forEach(p => {
        p.x -= shiftX;
      });
      keyPositions.forEach(kp => {
        kp.x -= shiftX;
      });
      minX -= shiftX;
      maxX -= shiftX;

      return {
        order,
        layout,
        metrics,
        keyPositions,
        leafOrder,
        bounds: { minX, maxX, minY, maxY, hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved.bounds;
    }
  };

  domain.METRICS = METRICS;
  domain.getRoot = getRoot;
  domain.getOrder = getOrder;
  domain.getStructValueBoxWidth = getStructValueBoxWidth;
  domain.getNodeWidth = getNodeWidth;
  domain.getNodeHeight = getNodeHeight;
  domain.getKeyCenterOffsetX = getKeyCenterOffsetX;
  domain.getKeyCenterOffsetY = getKeyCenterOffsetY;
  domain.getPortOffset = getPortOffset;
  domain.getFloatingPos = getFloatingPos;
  domain.BPlusLayout = BPlusLayout;
})(globalThis);
