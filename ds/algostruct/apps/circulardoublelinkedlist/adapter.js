(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domain = (AlgoStruct.domains.circulardoublelinkedlist = AlgoStruct.domains.circulardoublelinkedlist || {});
  const { V, UNINITIALIZED, hasMark, refColor, interpolateScene } = core.linkedJava;

  const DOUBLE_NODE_W = 182;
  const PREV_TRACK_Y = 38;
  const NEXT_TRACK_Y = 20;
  const NEXT_CELL_OFFSET_X = (V.cell + 4) * 2; // 124
  const WRAP_RIGHT_PAD = 34;
  const WRAP_TOP_PAD = 42;
  const WRAP_BOTTOM_PAD = 48;
  const NEXT_TOP_ENTRY_OFFSET_X = 16;

  function dotYForPrev(node, S, refNode = node) {
    const isNull = node.prev === UNINITIALIZED ? refNode?.prev == null : node.prev == null;
    return node.y + (isNull ? S.cellCenter : PREV_TRACK_Y);
  }

  function dotYForNext(node, S, refNode = node) {
    const isNull = node.next === UNINITIALIZED ? refNode?.next == null : node.next == null;
    return node.y + (isNull ? S.cellCenter : NEXT_TRACK_Y);
  }

  function spanTopY(nodes, xA, xB, baseY, S) {
    const minX = Math.min(xA, xB) - 10;
    const maxX = Math.max(xA, xB) + DOUBLE_NODE_W + 10;
    let topY = baseY + S.elemOffsetY;
    for (const m of nodes || []) {
      if (m.x + DOUBLE_NODE_W >= minX && m.x <= maxX) {
        topY = Math.min(topY, m.y + S.elemOffsetY);
      }
    }
    return topY - WRAP_TOP_PAD;
  }

  function spanBottomY(nodes, xA, xB, baseY, S) {
    const minX = Math.min(xA, xB) - 10;
    const maxX = Math.max(xA, xB) + DOUBLE_NODE_W + 10;
    let bottomY = baseY + S.cell;
    for (const m of nodes || []) {
      if (m.x + DOUBLE_NODE_W >= minX && m.x <= maxX) {
        bottomY = Math.max(bottomY, m.y + S.cell);
      }
    }
    return bottomY + WRAP_BOTTOM_PAD;
  }

  function buildNextWrapPoints(srcNode, dstRect, allNodes, S, nextDotY) {
    const dotX = srcNode.x + NEXT_CELL_OFFSET_X + S.cellCenter;
    const dotY = nextDotY ?? (srcNode.y + NEXT_TRACK_Y);
    const rightRailX = Math.max(srcNode.x, dstRect.x) + DOUBLE_NODE_W + WRAP_RIGHT_PAD;
    const topLaneY = spanTopY(allNodes, srcNode.x, dstRect.x, Math.min(srcNode.y, dstRect.y), S);
    const entryX = dstRect.x + NEXT_TOP_ENTRY_OFFSET_X;
    const entryY = dstRect.y;
    return [
      { x: dotX, y: dotY },
      { x: rightRailX, y: dotY },
      { x: rightRailX, y: topLaneY },
      { x: entryX, y: topLaneY },
      { x: entryX, y: entryY }
    ];
  }

  function buildPrevWrapPoints(srcNode, dstRect, allNodes, S, prevDotY) {
    const dotX = srcNode.x + S.cellCenter;
    const dotY = prevDotY ?? (srcNode.y + PREV_TRACK_Y);
    const bottomLaneY = spanBottomY(allNodes, srcNode.x, dstRect.x, Math.max(srcNode.y, dstRect.y), S);
    const entryX = dstRect.x + NEXT_CELL_OFFSET_X + S.cellCenter;
    const entryY = dstRect.y + S.cell;
    return [
      { x: dotX, y: dotY },
      { x: dotX, y: bottomLaneY },
      { x: entryX, y: bottomLaneY },
      { x: entryX, y: entryY }
    ];
  }

  function resolvePrevArrowTarget(node, nodeMap, allNodes, S, ghosts) {
    if (!node || node.prev == null || node.prev === UNINITIALIZED) return null;
    const prevNode = nodeMap.get(node.prev);
    const isSelf = node.prev === node.id;
    if (prevNode) {
      const isWrap = isSelf || prevNode.x > node.x + 1;
      if (isWrap) {
        return {
          mode: 'wrap',
          isSelf,
          isDangling: false,
          points: buildPrevWrapPoints(node, prevNode, allNodes, S, dotYForPrev(node, S))
        };
      }
      return {
        mode: 'standard',
        routed: Boolean(node.bypassPrev),
        below: node.bypassPrevBelow !== false,
        isDangling: false,
        x2: prevNode.x + DOUBLE_NODE_W,
        y2: node.bypassPrev ? prevNode.y + S.cell : prevNode.y + PREV_TRACK_Y
      };
    }
    const ghostPrev = ghosts?.[node.prev];
    if (ghostPrev) {
      const isWrap = ghostPrev.x > node.x + 1;
      if (isWrap) {
        return {
          mode: 'wrap',
          isSelf: false,
          isDangling: true,
          points: buildPrevWrapPoints(node, ghostPrev, allNodes, S, dotYForPrev(node, S))
        };
      }
      return {
        mode: 'standard',
        routed: Boolean(node.bypassPrev),
        below: node.bypassPrevBelow !== false,
        isDangling: true,
        x2: ghostPrev.x + DOUBLE_NODE_W,
        y2: node.bypassPrev ? ghostPrev.y + S.cell : ghostPrev.y + PREV_TRACK_Y
      };
    }
    return null;
  }

  function resolveNextArrowTarget(node, nodeMap, allNodes, S, ghosts) {
    if (!node || node.next == null || node.next === UNINITIALIZED) return null;
    const nextNode = nodeMap.get(node.next);
    const isSelf = node.next === node.id;
    if (nextNode) {
      const isWrap = isSelf || nextNode.x < node.x - 1;
      if (isWrap) {
        return {
          mode: 'wrap',
          isSelf,
          isDangling: false,
          points: buildNextWrapPoints(node, nextNode, allNodes, S, dotYForNext(node, S))
        };
      }
      return {
        mode: 'standard',
        routed: Boolean(node.bypassNext),
        below: !node.bypassNextAbove,
        isDangling: false,
        x2: nextNode.x,
        y2: node.bypassNext ? nextNode.y : nextNode.y + NEXT_TRACK_Y
      };
    }
    const ghostNext = ghosts?.[node.next];
    if (ghostNext) {
      const isWrap = ghostNext.x < node.x - 1;
      if (isWrap) {
        return {
          mode: 'wrap',
          isSelf: false,
          isDangling: true,
          points: buildNextWrapPoints(node, ghostNext, allNodes, S, dotYForNext(node, S))
        };
      }
      return {
        mode: 'standard',
        routed: Boolean(node.bypassNext),
        below: !node.bypassNextAbove,
        isDangling: true,
        x2: ghostNext.x,
        y2: node.bypassNext ? ghostNext.y : ghostNext.y + NEXT_TRACK_Y
      };
    }
    return null;
  }

  function interpolatePoints(ptsA, ptsB, t, lerp) {
    if (!ptsA || !ptsB || ptsA.length !== ptsB.length) return ptsB;
    return ptsB.map((p, i) => ({
      x: lerp(ptsA[i].x, p.x, t),
      y: lerp(ptsA[i].y, p.y, t)
    }));
  }

  function interpolateNodeArrow(tipA, tipB, dotAx, dotAy, dotBx, dotBy, isExplicitNullB, t, lerp, allowRetract) {
    if (tipA && tipB) {
      if (tipA.mode === 'wrap' && tipB.mode === 'wrap') {
        return {
          mode: 'wrap',
          isSelf: Boolean(tipB.isSelf),
          isDangling: Boolean(tipB.isDangling),
          points: interpolatePoints(tipA.points, tipB.points, t, lerp),
          alpha: 1
        };
      }
      if (tipB.mode === 'wrap') {
        return { ...tipB, alpha: Math.min(1, t * 1.4) };
      }
      if (tipA.mode === 'wrap') {
        return { ...tipB, alpha: Math.min(1, t * 1.4) };
      }
      return {
        mode: 'standard',
        routed: tipB.routed,
        below: tipB.below,
        isDangling: Boolean(tipB.isDangling),
        x2: lerp(tipA.x2, tipB.x2, t),
        y2: lerp(tipA.y2, tipB.y2, t),
        alpha: 1
      };
    }
    if (!tipA && tipB) {
      if (tipB.mode === 'wrap' || tipB.routed) {
        return { ...tipB, alpha: Math.min(1, t * 1.4) };
      }
      return {
        mode: 'standard',
        routed: false,
        below: tipB.below,
        isDangling: Boolean(tipB.isDangling),
        x2: lerp(dotAx, tipB.x2, t),
        y2: lerp(dotAy, tipB.y2, t),
        alpha: Math.min(1, t * 1.4)
      };
    }
    if (tipA && !tipB && isExplicitNullB && allowRetract && t < 0.96) {
      if (tipA.mode === 'wrap') {
        return { ...tipA, alpha: Math.max(0, 1 - t * 1.5) };
      }
      return {
        mode: 'standard',
        routed: false,
        below: true,
        isDangling: Boolean(tipA.isDangling),
        x2: lerp(tipA.x2, dotBx, t),
        y2: lerp(tipA.y2, dotBy, t),
        alpha: 1
      };
    }
    return null;
  }

  domain.sceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return domain.layout.getBounds({ nodes: [] });
    },

    buildScene(ctx, semantic) {
      const S = semantic.STANDARD;
      const lerp = semantic.lerp;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const s = metaA && metaB ? interpolateScene(metaA, metaB, t, 'list') : metaA ?? null;
      if (!s) return null;

      const isMorphing = Boolean(metaA && metaB);
      const allowRetract = typeof core.shouldInterpolateNullPointerArrows === 'function'
        ? core.shouldInterpolateNullPointerArrows()
        : true;

      const allNodes = s.nodes || [];
      const allNodesA = metaA?.nodes || [];
      const allNodesB = metaB?.nodes || [];
      const nodeMap = new Map(allNodes.map(n => [n.id, n]));
      const nodeMapA = new Map(allNodesA.map(n => [n.id, n]));
      const nodeMapB = new Map(allNodesB.map(n => [n.id, n]));
      const ghosts = s.ghosts || null;
      const ghostsA = metaA?.ghosts || null;
      const ghostsB = metaB?.ghosts || null;

      const fNode = s.firstId != null ? nodeMap.get(s.firstId) : null;

      const structFields = [
        {
          key: 'first',
          label: 'first',
          kind: 'ptr',
          externalDot: true,
          isRed: hasMark(s.redStruct, 'first'),
          isGreen: hasMark(s.greenStruct, 'first'),
          target:
            fNode || s.firstTipX != null
              ? { x: s.firstTipX ?? fNode.x, y: s.firstTipY ?? fNode.y + S.cellCenter }
              : null,
          detourAmount: s.firstDetourAmount ?? (s.detourFirst ? 1 : 0),
          detourMode: 'polyline',
          flash: hasMark(s.flashStruct, 'first'),
          flashId: 'flash:first'
        },
        {
          key: 'size',
          label: 'size',
          kind: 'val',
          value: s.size ?? 0,
          valueType: 'int',
          baseFontSize: 30,
          fontMode: 'ratio',
          flash: hasMark(s.flashStruct, 'size'),
          flashId: 'flash:size'
        }
      ];

      const structs = [
        {
          prefix: 'struct',
          x: V.structX,
          y: V.structY,
          header: {
            id: 'struct:header',
            arrowId: 'struct:header:arrow',
            dotId: 'dot:struct:header',
            renderAs: 'record',
            externalDot: true,
            label: 'list',
            offsetX: S.struct.headerOffsetX,
            offsetY: S.struct.headerOffsetY,
            targetOffsetX: 0,
            targetOffsetY: S.struct.headerTargetOffsetY
          },
          fields: structFields
        }
      ];

      const customShapes = [];
      const linkedNodes = allNodes.map(n => {
        const targetNext = n.next != null && n.next !== UNINITIALIZED ? nodeMap.get(n.next) : null;
        const targetPrev = n.prev != null && n.prev !== UNINITIALIZED ? nodeMap.get(n.prev) : null;

        let prevArrow = resolvePrevArrowTarget(n, nodeMap, allNodes, S, ghosts);
        let nextArrow = resolveNextArrowTarget(n, nodeMap, allNodes, S, ghosts);
        let prevDotY = dotYForPrev(n, S);
        let nextDotY = dotYForNext(n, S);

        if (isMorphing) {
          const a = nodeMapA.get(n.id);
          const b = nodeMapB.get(n.id);
          if (a && b) {
            const prevDotAy = dotYForPrev(a, S, b);
            const prevDotBy = dotYForPrev(b, S, a);
            const nextDotAy = dotYForNext(a, S, b);
            const nextDotBy = dotYForNext(b, S, a);
            prevDotY = lerp(prevDotAy, prevDotBy, t);
            nextDotY = lerp(nextDotAy, nextDotBy, t);
            prevArrow = interpolateNodeArrow(
              resolvePrevArrowTarget(a, nodeMapA, allNodesA, S, ghostsA),
              resolvePrevArrowTarget(b, nodeMapB, allNodesB, S, ghostsB),
              a.x + S.cellCenter,
              prevDotAy,
              b.x + S.cellCenter,
              prevDotBy,
              b.prev === null,
              t,
              lerp,
              allowRetract
            );
            nextArrow = interpolateNodeArrow(
              resolveNextArrowTarget(a, nodeMapA, allNodesA, S, ghostsA),
              resolveNextArrowTarget(b, nodeMapB, allNodesB, S, ghostsB),
              a.x + NEXT_CELL_OFFSET_X + S.cellCenter,
              nextDotAy,
              b.x + NEXT_CELL_OFFSET_X + S.cellCenter,
              nextDotBy,
              b.next === null,
              t,
              lerp,
              allowRetract
            );
          }
        }

        const prevDangling = Boolean(prevArrow?.isDangling);
        const nextDangling = Boolean(nextArrow?.isDangling);
        const prevColor = semantic.resolveRefColor(theme, {
          isRed: hasMark(s.redPrev, n.id),
          isGreen: hasMark(s.greenPrev, n.id),
          isDangling: prevDangling
        });
        const nextColor = semantic.resolveRefColor(theme, {
          isRed: hasMark(s.redNext, n.id),
          isGreen: hasMark(s.greenNext, n.id),
          isDangling: nextDangling
        });

        let componentPrevArrow = prevArrow;
        if (prevArrow?.mode === 'wrap') {
          componentPrevArrow = null;
          customShapes.push({
            kind: 'polyline',
            id: `node:${n.id}:prev`,
            points: prevArrow.points,
            color: prevColor,
            lineWidth: S.stroke.normalWidth,
            head: S.stroke.arrowHeadLength,
            cornerRadius: 10,
            showHead: true,
            dashed: prevDangling,
            alpha: prevArrow.alpha ?? 1
          });
        }

        let componentNextArrow = nextArrow;
        if (nextArrow?.mode === 'wrap') {
          componentNextArrow = null;
          customShapes.push({
            kind: 'polyline',
            id: `node:${n.id}:next`,
            points: nextArrow.points,
            color: nextColor,
            lineWidth: S.stroke.normalWidth,
            head: S.stroke.arrowHeadLength,
            cornerRadius: 10,
            showHead: true,
            dashed: nextDangling,
            alpha: nextArrow.alpha ?? 1
          });
        }

        const prevLabel = n.prev === n.id
          ? `self (${n.e})`
          : targetPrev
            ? targetPrev.e
            : n.prev != null && ghosts?.[n.prev]
              ? 'dangling'
              : n.prev === UNINITIALIZED
                ? 'uninitialized'
                : 'null';
        const nextLabel = n.next === n.id
          ? `self (${n.e})`
          : targetNext
            ? targetNext.e
            : n.next != null && ghosts?.[n.next]
              ? 'dangling'
              : n.next === UNINITIALIZED
                ? 'uninitialized'
                : 'null';

        return {
          variant: 'doublyObject',
          node: n,
          hoveredRecordId,
          isWriteElem: hasMark(s.writeElement, n.id),
          elemColor: refColor(theme, hasMark(s.redElement, n.id), hasMark(s.greenElement, n.id)),
          prevColor,
          nextColor,
          prevDotY,
          nextDotY,
          prevDangling,
          nextDangling,
          prevUninitialized: n.prev === UNINITIALIZED,
          nextUninitialized: n.next === UNINITIALIZED,
          prevArrow: componentPrevArrow,
          nextArrow: componentNextArrow,
          tooltip: {
            text: `index ${n.index} | element -> ${n.e} | prev -> ${prevLabel} | next -> ${nextLabel}`,
            color: theme.PTR_BLUE,
            anchorY: n.y + S.elemOffsetY - 14
          },
          flashNew: hasMark(s.flashNew, n.id),
          flashPrev: hasMark(s.flashPrev, n.id),
          flashNext: hasMark(s.flashNext, n.id),
          flashElement: hasMark(s.flashElement, n.id),
          cross: hasMark(s.crossNodes, n.id)
        };
      });

      const variables = [];
      for (const p of s.ptrs || []) {
        const initialized = p.target !== UNINITIALIZED;
        const targetNode = p.target != null && initialized ? nodeMap.get(p.target) : null;
        const tx = p.tipX ?? targetNode?.x;
        const ty = p.tipY ?? targetNode?.y;
        variables.push({
          id: `ptr:${p.label}`,
          arrowId: `ptr:${p.label}:arrow`,
          label: p.label,
          labelPosition: 'top',
          x: p.x,
          y: p.y,
          state: initialized ? 'active' : 'uninitialized',
          isRed: hasMark(s.redPtrs, p.label),
          isGreen: hasMark(s.greenPtrs, p.label),
          target: initialized && tx != null && ty != null ? { x: tx, y: ty } : null,
          alpha: p.alpha ?? 1,
          flash: hasMark(s.flashPtrs, p.label),
          flashId: `flash:ptr:${p.label}`,
          cross: hasMark(s.crossPtrs, p.label),
          crossId: `cross:ptr:${p.label}`
        });
      }

      if (s.pnode) {
        const p = s.pnode;
        const targetNode = p.target != null ? nodeMap.get(p.target) : null;
        const tx = p.tipX ?? targetNode?.x;
        const ty = p.tipY ?? (targetNode ? targetNode.y + S.cellCenter : null);
        variables.push({
          id: 'ptr:newNode',
          arrowId: 'ptr:newNode:arrow',
          label: p.label || 'newNode',
          labelPosition: 'left',
          x: p.x,
          y: p.y,
          isRed: s.redPNode,
          isGreen: s.greenPNode,
          target: tx != null && ty != null ? { x: tx, y: ty } : null,
          alpha: p.alpha ?? 1,
          flash: Boolean(s.flashPNode),
          flashId: 'flash:pnode',
          cross: Boolean(s.flashPNodeCross),
          crossId: 'cross:pnode'
        });
      }

      const iterators = [];
      if (s.iterator) {
        const it = s.iterator;
        const initialized = it.target !== UNINITIALIZED;
        const targetNode = it.target != null && initialized ? nodeMap.get(it.target) : null;
        const tx = it.tipX ?? targetNode?.x;
        const ty = it.tipY ?? targetNode?.y;
        iterators.push({
          mode: 'node',
          iterator: it,
          uninitialized: !initialized,
          isRed: s.redIterator,
          isGreen: s.greenIterator,
          target: initialized && tx != null && ty != null ? { x: tx, y: ty } : null,
          alpha: it.alpha ?? 1,
          flash: Boolean(s.flashIterator),
          cross: Boolean(s.crossIterator),
          crossCurrent: false
        });
      }

      const resolveDrawOrder = canvas => {
        const maps = {
          record: canvas.getMap('record'),
          pointer: canvas.getMap('pointer'),
          connector: canvas.getMap('connector'),
          dot: canvas.getMap('dot')
        };
        const drawOrder = [];
        const add = (kind, id) => {
          const value = maps[kind].get(id);
          if (value) drawOrder.push({ kind, value });
        };
        const drawPointer = id => {
          add('pointer', id);
          add('connector', `${id}:arrow`);
        };
        const drawNode = n => {
          add('record', `node:${n.id}`);
          add('connector', `node:${n.id}:elemArrow`);
          add('dot', `dot:node:${n.id}:element`);
          add('dot', `dot:node:${n.id}:prev`);
          add('dot', `dot:node:${n.id}:next`);
        };

        if (s.pnode) drawPointer('ptr:newNode');
        for (const p of s.ptrs || []) drawPointer(`ptr:${p.label}`);
        if (s.iterator) {
          add('pointer', 'ptr:iterator:obj');
          add('connector', 'ptr:iterator:boxarrow');
          add('pointer', 'ptr:iterator:cur');
          add('connector', 'ptr:iterator:arrow');
        }
        add('record', 'struct:header');
        add('dot', 'dot:struct:header');
        add('connector', 'struct:header:arrow');
        for (const f of structFields) {
          add('record', `struct:${f.key}`);
          add('dot', `dot:struct:${f.key}`);
        }
        for (const n of allNodes) drawNode(n);
        add('connector', 'struct:first:arrow');
        for (const n of allNodes) {
          add('connector', `node:${n.id}:prev`);
          add('connector', `node:${n.id}:next`);
        }
        return drawOrder;
      };

      return {
        structs,
        linkedNodes,
        variables,
        iterators,
        customShapes,
        resolveDrawOrder,
        bounds: isMorphing && metaA.bounds && metaB.bounds
          ? core.mergeBounds(metaA.bounds, metaB.bounds)
          : domain.layout.getBounds(s)
      };
    }
  });
})(globalThis);
