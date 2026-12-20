(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.twothreetree = domains.twothreetree || {});

  const T = core.VISUAL_STANDARD.tree;

  const METRICS = Object.freeze({
    // Logical view — matches BST & AVL circle geometry
    nodeRadius: T.nodeRadius,
    nodeH: T.nodeRadius * 2,
    keySlotW: Math.round(T.nodeRadius * 1.62),
    emptyW: T.nodeRadius * 2,
    siblingGap: 32,
    levelHeight: T.levelHeight,
    topOffset: T.topOffset,
    nullDrop: T.nullDrop,
    // Implementation / Struct view — [c0][e0][c1][e1][c2] with purple element pointers pointing DOWN to green value boxes
    structPtrW: 28,
    structElemW: 28,
    structH: T.structH,
    structGap: 4,
    structValW: 38,
    structValH: T.structValH - 6,
    structValGap: 18, // Vertical arrow length from purple pointer cell DOWN to green value box
    structLevelHeight: 168,
    structTopOffset: 112,
    structSiblingGap: 52,
    structNullDrop: 24
  });

  function getStructValueBoxWidth(val) {
    const str = String(val ?? '');
    return Math.max(METRICS.structValW, str.length * 10 + 14);
  }

  function getNodeWidth(node, structView) {
    const keyCount = node.keys.length;
    if (structView) {
      const shownKeys = Math.max(2, keyCount);
      const shownPtrs = Math.max(3, keyCount + 1);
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

  function getKeyCenterOffsetX(node, keyIdx, structView) {
    const totalW = getNodeWidth(node, structView);
    if (structView) {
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
    // Center of external green value box sitting BELOW its purple pointer cell
    return METRICS.structH / 2 + METRICS.structValGap + METRICS.structValH / 2;
  }

  function getPortOffset(node, slotIdx, structView) {
    const totalW = getNodeWidth(node, structView);
    const h = getNodeHeight(structView);
    if (structView) {
      const shownPtrs = Math.max(3, node.keys.length + 1);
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
        y: pos.y - hh - 18,
        targetX: pos.x,
        targetY: pos.y
      };
    }
    if (floating.isNullTarget) {
      const port = getPortOffset(pos.node, floating.slotIdx ?? 0, structView);
      return {
        x: pos.x + port.x,
        y: pos.y + (structView ? 112 : 88),
        targetX: pos.x,
        targetY: pos.y
      };
    }
    return {
      x: pos.x,
      y: pos.y - (structView ? hh + 34 : METRICS.nodeRadius * 2.15),
      targetX: pos.x,
      targetY: pos.y
    };
  }

  const TwoThreeLayout = {
    baseMorphSpeed: 1.55,
    cameraPolicy: { profile: 'centered' },

    resolve(snapshot, viewOpts) {
      const rootNode = snapshot.state;
      const structView = Boolean(viewOpts?.structView);
      const layout = new Map();
      const metrics = new Map();
      const keyPositions = new Map();

      if (!rootNode) {
        return {
          layout,
          metrics,
          keyPositions,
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
        const selfW = getNodeWidth(node, structView);
        if (!node.children || node.children.length === 0) {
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
        const w = getNodeWidth(node, structView);
        const y = depth * lvlH + topOff;
        layout.set(node.id, { x: centerX, y, w, h, node, parentId, childIdx, depth });
        metrics.set(node.id, { depth, w, h, degree: node.keys.length + 1 });

        for (let i = 0; i < node.keys.length; i++) {
          const val = node.keys[i];
          keyPositions.set(val, {
            x: centerX + getKeyCenterOffsetX(node, i, structView),
            y: y + valOffY,
            nodeId: node.id,
            keyIdx: i
          });
        }

        minX = Math.min(minX, centerX - w / 2 - (structView ? 32 : 26));
        maxX = Math.max(maxX, centerX + w / 2 + (structView ? 32 : 26));
        minY = Math.min(
          minY,
          y - h / 2 - (depth === 0 ? (structView ? 78 : 54) : 20)
        );
        maxY = Math.max(
          maxY,
          y + h / 2 + (structView ? METRICS.structValGap + METRICS.structValH + 24 : METRICS.nullDrop + 18)
        );

        if (node.children && node.children.length > 0) {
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
        layout,
        metrics,
        keyPositions,
        bounds: { minX, maxX, minY, maxY, hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved.bounds;
    }
  };

  domain.METRICS = METRICS;
  domain.getStructValueBoxWidth = getStructValueBoxWidth;
  domain.getNodeWidth = getNodeWidth;
  domain.getNodeHeight = getNodeHeight;
  domain.getKeyCenterOffsetX = getKeyCenterOffsetX;
  domain.getKeyCenterOffsetY = getKeyCenterOffsetY;
  domain.getPortOffset = getPortOffset;
  domain.getFloatingPos = getFloatingPos;
  domain.TwoThreeLayout = TwoThreeLayout;
})(globalThis);
