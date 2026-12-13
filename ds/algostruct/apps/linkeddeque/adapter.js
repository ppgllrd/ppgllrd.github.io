(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domain = (AlgoStruct.domains.linkeddeque = AlgoStruct.domains.linkeddeque || {});
  const { V, UNINITIALIZED, hasMark, refColor, interpolateScene } = core.linkedJava;

  const DOUBLE_NODE_W = 182;
  const PREV_TRACK_Y = 38;
  const NEXT_TRACK_Y = 20;
  const NEXT_CELL_OFFSET_X = (V.cell + 4) * 2; // 124

  function dotYForPrev(node, S, refNode = node) {
    const isNull = node.prev === UNINITIALIZED ? refNode?.prev == null : node.prev == null;
    return node.y + (isNull ? S.cellCenter : PREV_TRACK_Y);
  }

  function dotYForNext(node, S, refNode = node) {
    const isNull = node.next === UNINITIALIZED ? refNode?.next == null : node.next == null;
    return node.y + (isNull ? S.cellCenter : NEXT_TRACK_Y);
  }

  function resolvePrevArrowTarget(node, nodeMap, S, ghosts) {
    if (!node || node.prev == null || node.prev === UNINITIALIZED) return null;
    const prevNode = nodeMap.get(node.prev);
    if (prevNode) {
      return {
        routed: Boolean(node.bypassPrev),
        below: node.bypassPrevBelow !== false,
        isDangling: false,
        x2: prevNode.x + DOUBLE_NODE_W,
        y2: node.bypassPrev ? prevNode.y + S.cell : prevNode.y + PREV_TRACK_Y
      };
    }
    const ghostPrev = ghosts?.[node.prev];
    if (ghostPrev) {
      return {
        routed: Boolean(node.bypassPrev),
        below: node.bypassPrevBelow !== false,
        isDangling: true,
        x2: ghostPrev.x + DOUBLE_NODE_W,
        y2: node.bypassPrev ? ghostPrev.y + S.cell : ghostPrev.y + PREV_TRACK_Y
      };
    }
    return null;
  }

  function resolveNextArrowTarget(node, nodeMap, S) {
    if (!node || node.next == null || node.next === UNINITIALIZED) return null;
    const nextNode = nodeMap.get(node.next);
    if (!nextNode) return null;
    return {
      routed: Boolean(node.bypassNext),
      below: !node.bypassNextAbove,
      isDangling: false,
      x2: nextNode.x,
      y2: node.bypassNext ? nextNode.y : nextNode.y + NEXT_TRACK_Y
    };
  }

  function interpolateNodeArrow(tipA, tipB, dotAx, dotAy, dotBx, dotBy, isExplicitNullB, t, lerp, allowRetract) {
    if (tipA && tipB) {
      return {
        routed: tipB.routed,
        below: tipB.below,
        isDangling: Boolean(tipB.isDangling),
        x2: lerp(tipA.x2, tipB.x2, t),
        y2: lerp(tipA.y2, tipB.y2, t),
        alpha: 1
      };
    }
    if (!tipA && tipB) {
      if (tipB.routed) {
        return { ...tipB, alpha: Math.min(1, t * 1.4) };
      }
      return {
        routed: false,
        below: tipB.below,
        isDangling: Boolean(tipB.isDangling),
        x2: lerp(dotAx, tipB.x2, t),
        y2: lerp(dotAy, tipB.y2, t),
        alpha: Math.min(1, t * 1.4)
      };
    }
    if (tipA && !tipB && isExplicitNullB && allowRetract && t < 0.96) {
      return {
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
      const s = metaA && metaB ? interpolateScene(metaA, metaB, t, 'queue') : metaA ?? null;
      if (!s) return null;

      const isMorphing = Boolean(metaA && metaB);
      const allowRetract = typeof core.shouldInterpolateNullPointerArrows === 'function'
        ? core.shouldInterpolateNullPointerArrows()
        : true;

      const nodeMap = new Map((s.nodes || []).map(n => [n.id, n]));
      const nodeMapA = metaA ? new Map((metaA.nodes || []).map(n => [n.id, n])) : new Map();
      const nodeMapB = metaB ? new Map((metaB.nodes || []).map(n => [n.id, n])) : new Map();
      const ghosts = s.ghosts || null;
      const ghostsA = metaA?.ghosts || null;
      const ghostsB = metaB?.ghosts || null;

      const fNode = s.firstId != null ? nodeMap.get(s.firstId) : null;
      const lNode = s.lastId != null ? nodeMap.get(s.lastId) : null;

      let lastPoints = null;
      if (lNode || s.lastTipX != null) {
        const lsx = V.structX + S.cellCenter;
        const lsy = V.structY + S.struct.rowStep + S.cellCenter;
        const tx = s.lastTipX ?? lNode.x;
        const ty = s.lastTipY ?? lNode.y + S.cell * 0.75;
        const straight =
          ((s.nodes && s.nodes.length === 1) || s.straightLastArrow) && !s.keepCurvedLastArrow;
        const mx = s.lastMidX ?? (straight ? (lsx + tx) / 2 : tx - 24);
        const my = s.lastMidY ?? (straight ? (lsy + ty) / 2 : lsy);
        lastPoints = [
          { x: lsx, y: lsy },
          { x: mx, y: my },
          { x: tx, y: ty }
        ];
      }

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
          key: 'last',
          label: 'last',
          kind: 'ptr',
          externalDot: true,
          isRed: hasMark(s.redStruct, 'last'),
          isGreen: hasMark(s.greenStruct, 'last'),
          points: lastPoints,
          flash: hasMark(s.flashStruct, 'last'),
          flashId: 'flash:last'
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
            label: 'deque',
            offsetX: S.struct.headerOffsetX,
            offsetY: S.struct.headerOffsetY,
            targetOffsetX: 0,
            targetOffsetY: S.struct.headerTargetOffsetY
          },
          fields: structFields
        }
      ];

      const overSet = new Set(s.overArrowNodeIds || []);
      const orderedNodes = [
        ...(s.nodes || []).filter(n => !overSet.has(n.id)),
        ...(s.nodes || []).filter(n => overSet.has(n.id))
      ];

      const linkedNodes = orderedNodes.map(n => {
        const targetNext = n.next != null && n.next !== UNINITIALIZED ? nodeMap.get(n.next) : null;
        const targetPrev = n.prev != null && n.prev !== UNINITIALIZED ? nodeMap.get(n.prev) : null;

        let prevArrow = resolvePrevArrowTarget(n, nodeMap, S, ghosts);
        let nextArrow = resolveNextArrowTarget(n, nodeMap, S);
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
              resolvePrevArrowTarget(a, nodeMapA, S, ghostsA),
              resolvePrevArrowTarget(b, nodeMapB, S, ghostsB),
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
              resolveNextArrowTarget(a, nodeMapA, S),
              resolveNextArrowTarget(b, nodeMapB, S),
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
        const prevLabel = targetPrev
          ? targetPrev.e
          : n.prev != null && ghosts?.[n.prev]
            ? 'dangling'
            : 'null';

        const bottomLabel =
          n.id === s.firstId
            ? s.nodes.length > 1 && s.firstId !== s.lastId
              ? 'first'
              : 'first/last'
            : n.id === s.lastId
              ? 'last'
              : null;
        const roles = [];
        if (n.id === s.firstId) roles.push('first');
        if (n.id === s.lastId) roles.push('last');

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
          prevArrow,
          nextArrow,
          bottomLabel,
          bottomLabelOffsetY: 16,
          tooltip: {
            text: `${roles.length ? `[${roles.join('/')}] ` : ''}element -> ${n.e} | prev -> ${prevLabel} | next -> ${targetNext ? targetNext.e : 'null'}`,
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
        if (s.pnode && !s.pnodeOverArrow) drawPointer('ptr:newNode');
        for (const p of s.ptrs || []) drawPointer(`ptr:${p.label}`);
        add('record', 'struct:header');
        add('dot', 'dot:struct:header');
        add('connector', 'struct:header:arrow');
        for (const f of structFields) {
          add('record', `struct:${f.key}`);
          add('dot', `dot:struct:${f.key}`);
        }
        const under = orderedNodes.filter(n => !overSet.has(n.id));
        const over = orderedNodes.filter(n => overSet.has(n.id));
        for (const n of under) drawNode(n);
        add('connector', 'struct:first:arrow');
        add('connector', 'struct:last:arrow');
        for (const n of under) {
          add('connector', `node:${n.id}:prev`);
          add('connector', `node:${n.id}:next`);
        }
        if (s.pnode && s.pnodeOverArrow) drawPointer('ptr:newNode');
        for (const n of over) {
          drawNode(n);
          add('connector', `node:${n.id}:prev`);
          add('connector', `node:${n.id}:next`);
        }
        return drawOrder;
      };

      return {
        structs,
        linkedNodes,
        variables,
        resolveDrawOrder,
        bounds: isMorphing && metaA.bounds && metaB.bounds
          ? core.mergeBounds(metaA.bounds, metaB.bounds)
          : domain.layout.getBounds(s)
      };
    }
  });
})(globalThis);
