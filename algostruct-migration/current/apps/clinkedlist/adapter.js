(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.clinkedlist = domains.clinkedlist || {});
  const { VISUAL, resolvePointerState } = domain;

  function hasActiveFlash(s) {
    if (!s) return false;
    if (
      s.flashPFirst ||
      s.flashPLast ||
      s.flashSize ||
      s.flashPNext !== undefined ||
      s.flashPNodeCross ||
      s.flashAuxCross
    ) {
      return true;
    }
    if ((s.flashPtrs && s.flashPtrs.length > 0) || (s.flashPtrCross && s.flashPtrCross.length > 0)) {
      return true;
    }
    return (s.nodes || []).some(n => n.flashNew || n.flashPNext || n.flashElement || n.flashNodeCross);
  }

  function interp(A, B, t) {
    const semantic = core.semanticScene;
    const S = core.VISUAL_STANDARD;
    const cell = S.cell;
    const nodeMap = s => new Map((s.nodes || []).map(n => [n.id, n]));
    const ma = nodeMap(A);
    const mb = nodeMap(B);

    const explicitTip = (o, kind) => {
      if (!o) return null;
      if (kind === 'first' && o.firstTargetX !== undefined && o.firstTargetY !== undefined) {
        return { x: o.firstTargetX, y: o.firstTargetY };
      }
      if (kind === 'last' && o.lastTargetX !== undefined && o.lastTargetY !== undefined) {
        return { x: o.lastTargetX, y: o.lastTargetY };
      }
      if (o.targetX !== undefined && o.targetY !== undefined) {
        return { x: o.targetX, y: o.targetY };
      }
      return null;
    };

    const pointerTip = (map, p, mode = 'corner') => {
      if (!p) return null;
      const n = p.target != null ? map.get(p.target) : null;
      if (n) {
        return {
          x: n.x,
          y:
            mode === 'corner'
              ? n.y
              : mode === 'last'
                ? n.y + cell * VISUAL.struct.lastArrowTargetYFactor
                : n.y + S.cellCenter
        };
      }
      return explicitTip(p);
    };

    const nodes = semantic.interpolateLinkedNodes(A.nodes || [], B.nodes || [], t, {
      cell,
      nodeW: S.nodeW,
      enterFadeSpeed: 1.6,
      exitFadeSpeed: 1.15,
      exitCutoff: 0.85,
      growFromNull: (a, b) => {
        const nextStateB = resolvePointerState(b.nextState, b.next);
        return (a.next === null || a.next === undefined) && nextStateB !== 'uninitialized';
      },
      getDot: n => ({ x: n.x + cell + S.nodeGap + S.cellCenter, y: n.y + S.cellCenter })
    }).map(n => {
      const hasB = mb.has(n.id);
      const out = hasB ? n : { ...n, deleted: true };
      if (n.nextTipX !== undefined && n.nextTipY !== undefined) {
        out.tipX = n.nextTipX;
        out.tipY = n.nextTipY;
      }
      return out;
    });

    const pnode =
      A.pnode || B.pnode
        ? semantic.interpolateSinglePointerVar(
            A.pnode,
            B.pnode,
            t,
            (p, which) => pointerTip(which === 'a' ? ma : mb, p, 'middle'),
            {
              ptrW: S.cell,
              ptrH: S.cell,
              allowGrow: a => a.target === null || a.target === undefined,
              isExplicitNull: b =>
                (b.target === null || b.target === undefined) &&
                resolvePointerState(b.state, b.target) !== 'uninitialized',
              enterFadeSpeed: 1.6,
              exitFadeSpeed: 1.4,
              exitCutoff: 0.85
            }
          )
        : null;

    const ptrs =
      A.ptrs || B.ptrs
        ? semantic.interpolatePointerVars(
            A.ptrs || [],
            B.ptrs || [],
            t,
            (p, which) => pointerTip(which === 'a' ? ma : mb, p, 'corner'),
            {
              keyField: 'label',
              ptrW: S.cell,
              ptrH: S.cell,
              allowGrow: a => a.target === null || a.target === undefined,
              isExplicitNull: b =>
                (b.target === null || b.target === undefined) &&
                resolvePointerState(b.state, b.target, b.targetX !== undefined && b.targetY !== undefined) !==
                  'uninitialized',
              enterFadeSpeed: 1.6,
              exitFadeSpeed: 1.4,
              exitCutoff: 0.85
            }
          )
        : null;

    const sx = VISUAL.struct.x + S.cellCenter;
    const syFirst = VISUAL.struct.y + S.cellCenter;
    const syLast = VISUAL.struct.y + S.struct.rowStep + S.cellCenter;

    const firstTipFor = (s, map) => {
      const n = s.firstId != null ? map.get(s.firstId) : null;
      return n ? { x: n.x, y: n.y + S.cellCenter } : explicitTip(s, 'first');
    };
    const fTipA = firstTipFor(A, ma);
    const fTipB = firstTipFor(B, mb);
    const firstStateB = resolvePointerState(
      B.firstState,
      B.firstId,
      B.firstTargetX !== undefined && B.firstTargetY !== undefined
    );
    const pFirstTip = semantic.interpolatePointerTarget(
      fTipA,
      fTipB,
      A.firstId == null ? { x: sx, y: syFirst } : null,
      B.firstId == null && firstStateB !== 'uninitialized' ? { x: sx, y: syFirst } : null,
      t,
      { interpolateFromNull: A.firstId == null }
    );

    const lastTipFor = (s, map) => {
      const n = s.lastId != null ? map.get(s.lastId) : null;
      return n
        ? { x: n.x, y: n.y + cell * VISUAL.struct.lastArrowTargetYFactor }
        : explicitTip(s, 'last');
    };
    const lTipA = lastTipFor(A, ma);
    const lTipB = lastTipFor(B, mb);
    const lastStateB = resolvePointerState(
      B.lastState,
      B.lastId,
      B.lastTargetX !== undefined && B.lastTargetY !== undefined
    );
    const pLastTip = semantic.interpolatePointerTarget(
      lTipA,
      lTipB,
      A.lastId == null ? { x: sx, y: syLast } : null,
      B.lastId == null && lastStateB !== 'uninitialized' ? { x: sx, y: syLast } : null,
      t,
      { interpolateFromNull: A.lastId == null }
    );

    const pfA = A.pFirstDetourAmount ?? (A.detourPFirst ? 1 : 0);
    const pfB = B.pFirstDetourAmount ?? (B.detourPFirst ? 1 : 0);
    const pFirstDetourAmount =
      A.pFirstDetourAmount !== undefined || B.pFirstDetourAmount !== undefined
        ? semantic.lerp(pfA, pfB, t)
        : B.pFirstDetourAmount;

    return {
      ...B,
      nodes,
      pnode,
      ptrs,
      ...(pFirstTip ? { firstTipX: pFirstTip.x, firstTipY: pFirstTip.y } : {}),
      ...(pLastTip ? { lastTipX: pLastTip.x, lastTipY: pLastTip.y } : {}),
      pFirstDetourAmount
    };
  }

  const CLinkedListSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return domain.CLinkedListLayout.getBounds(null);
    },

    buildScene(ctx, semantic) {
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      if (!snapA) return null;

      const S = semantic.STANDARD;
      const a = snapA.resolved.scene;
      const b = snapB?.resolved?.scene || null;
      const s = b ? interp(a, b, t) : a;

      const cell = S.cell;
      const sx = VISUAL.struct.x;
      const sy = VISUAL.struct.y;
      const nodeMap = new Map((s.nodes || []).map(n => [n.id, n]));

      const pListCol = semantic.resolveRefColor(theme, {
        isGreen: s.greenPList,
        defaultColor: theme.HANDLE_ARROW
      });

      const firstNode = s.firstId != null ? nodeMap.get(s.firstId) : null;
      const hasFirstCoords = s.firstTargetX !== undefined && s.firstTargetY !== undefined;
      const firstState = resolvePointerState(s.firstState, s.firstId, hasFirstCoords);
      const isFirstDangling =
        Boolean(s.firstDangling) || (s.firstId != null && !firstNode && hasFirstCoords);
      const firstCol = semantic.resolveRefColor(theme, {
        isRed: s.redPFirst,
        isGreen: s.greenPFirst,
        isDangling: isFirstDangling
      });
      const firstX = s.firstTipX ?? (firstNode ? firstNode.x : s.firstTargetX);
      const firstY = s.firstTipY ?? (firstNode ? firstNode.y + S.cellCenter : s.firstTargetY);
      const firstArrowDangling = Boolean(s.firstDangling) || (s.firstId != null && !firstNode);
      const firstArrowCol = semantic.resolveRefColor(theme, {
        isRed: s.redPFirst,
        isGreen: s.greenPFirst,
        isDangling: firstArrowDangling
      });

      const lastNode = s.lastId != null ? nodeMap.get(s.lastId) : null;
      const hasLastCoords = s.lastTargetX !== undefined && s.lastTargetY !== undefined;
      const lastState = resolvePointerState(s.lastState, s.lastId, hasLastCoords);
      const isLastDangling =
        Boolean(s.lastDangling) || (s.lastId != null && !lastNode && hasLastCoords);
      const lastCol = semantic.resolveRefColor(theme, {
        isRed: s.redPLast || s.markPLastArrow,
        isGreen: s.greenPLast,
        isDangling: isLastDangling
      });
      const lastX = s.lastTipX ?? (lastNode ? lastNode.x : s.lastTargetX);
      const lastY =
        s.lastTipY ??
        (lastNode ? lastNode.y + cell * VISUAL.struct.lastArrowTargetYFactor : s.lastTargetY);

      let lastPoints = null;
      let lastTarget = null;
      let lastArrowDangling = false;
      let lastArrowCol = lastCol;
      if (lastX !== undefined && lastY !== undefined) {
        lastArrowDangling = Boolean(s.lastDangling) || (s.lastId != null && !lastNode);
        lastArrowCol = semantic.resolveRefColor(theme, {
          isRed: s.redPLast || s.markPLastArrow,
          isGreen: s.greenPLast,
          isDangling: lastArrowDangling
        });
        const useStraightLast =
          ((s.nodes && s.nodes.length === 1) ||
            s.straightPLastArrow ||
            s.lastId === null ||
            s.lastId === undefined) &&
          !s.keepCurvedPLastArrow;
        const lx1 = sx + S.cellCenter;
        const ly1 = sy + S.struct.rowStep + S.cellCenter;
        const cornerX = lastX - VISUAL.stroke.lastArrowHorizontalOffset;
        if (useStraightLast || cornerX <= lx1) {
          lastTarget = { x: lastX, y: lastY };
        } else {
          lastPoints = [
            { x: lx1, y: ly1 },
            { x: cornerX, y: ly1 },
            { x: lastX, y: lastY }
          ];
        }
      }

      const structs = [
        {
          prefix: 'struct',
          x: sx,
          y: sy,
          header: {
            id: 'ptr:p_list',
            arrowId: 'ptr:p_list:arrow',
            label: 'p_list',
            offsetX: S.struct.headerOffsetX,
            offsetY: S.struct.headerOffsetY,
            targetOffsetX: 0,
            targetOffsetY: S.struct.headerTargetOffsetY,
            color: pListCol
          },
          fields: [
            {
              key: 'first',
              label: 'p_first',
              kind: 'ptr',
              externalDot: true,
              state: firstState,
              dotColor: firstCol,
              arrowColor: firstArrowCol,
              target: firstX !== undefined && firstY !== undefined ? { x: firstX, y: firstY } : null,
              detourAmount: s.pFirstDetourAmount ?? (s.detourPFirst ? 1 : 0),
              detourMode: 'detour',
              dashed: firstArrowDangling,
              flash: Boolean(s.flashPFirst),
              flashId: 'flash:struct:first'
            },
            {
              key: 'last',
              label: 'p_last',
              kind: 'ptr',
              externalDot: true,
              state: lastState,
              dotColor: lastCol,
              arrowColor: lastArrowCol,
              points: lastPoints,
              target: lastTarget,
              dashed: lastArrowDangling,
              flash: Boolean(s.flashPLast),
              flashId: 'flash:struct:last'
            },
            {
              key: 'size',
              label: 'size',
              kind: 'val',
              value: s.size,
              baseFontSize: 30,
              fontMode: 'ratio',
              flash: Boolean(s.flashSize),
              flashId: 'flash:struct:size'
            }
          ]
        }
      ];

      const linkedNodes = [];
      const customShapes = [];

      for (const n of s.nodes || []) {
        const nextNode = n.next != null ? nodeMap.get(n.next) : null;
        const nextStr =
          n.nextState === 'uninitialized'
            ? 'uninitialized'
            : nextNode
              ? String(nextNode.e)
              : 'NULL';
        const idxStr = n.index !== undefined ? String(n.index) : '-';
        const nextState = resolvePointerState(n.nextState, n.next);
        const nextCol = semantic.resolveRefColor(theme, {
          isRed: (s.redPNext || []).includes(n.id),
          isGreen: (s.greenPNext || []).includes(n.id)
        });
        const hasNextLink = n.next != null || n.tipX !== undefined;
        const tx = hasNextLink ? (n.tipX ?? nextNode?.x) : undefined;
        const ty = hasNextLink ? (n.tipY ?? (nextNode ? nextNode.y + S.cellCenter : undefined)) : undefined;

        linkedNodes.push({
          variant: 'singly',
          node: n,
          hoveredRecordId,
          nextUninitialized: nextState === 'uninitialized',
          nextColor: nextCol,
          nextTipX: tx,
          nextTipY: ty,
          detourAmount: n.detourAmount ?? (n.detourNext ? 1 : 0),
          detourMode: 'detour',
          headerLabel:
            n.index !== undefined
              ? {
                  text: String(n.index),
                  offsetX: cell - VISUAL.node.indexLabelOffsetX,
                  offsetY: -VISUAL.node.indexLabelOffsetY,
                  font: S.fonts.indexLabel,
                  color: theme.TEXT_DARK,
                  align: 'center',
                  baseline: 'alphabetic'
                }
              : undefined,
          tooltip: {
            text: `Index: ${idxStr} | Value: ${n.e} | p_next -> ${nextStr}`,
            color: theme.PTR_BLUE,
            anchorY: n.y - 18
          },
          flashNew: Boolean(n.flashNew),
          flashValue: Boolean(n.flashElement || s.flashElement === n.id),
          flashNext: Boolean(n.flashPNext || s.flashPNext === n.id),
          cross: Boolean(n.flashNodeCross)
        });
      }

      const variables = [];
      if (s.pnode) {
        const p = s.pnode;
        const pState = resolvePointerState(p.state, p.target);
        const tNode = p.target != null ? nodeMap.get(p.target) : null;
        const tx = p.tipX ?? tNode?.x;
        const ty = p.tipY ?? (tNode ? tNode.y + S.cellCenter : undefined);
        variables.push({
          id: 'ptr:p_node',
          arrowId: 'ptr:p_node:arrow',
          label: p.label || 'p_node',
          labelPosition: 'left',
          x: p.x,
          y: p.y,
          state: pState,
          color: semantic.resolveRefColor(theme, { isRed: s.redPNode, isGreen: s.greenPNode }),
          target: tx !== undefined && ty !== undefined ? { x: tx, y: ty } : null,
          alpha: p.alpha ?? 1,
          cross: Boolean(s.flashPNodeCross),
          crossId: 'cross:pnode'
        });
      }

      for (const p of s.ptrs || []) {
        const tNode = p.target != null ? nodeMap.get(p.target) : null;
        const hasExplicitCoords = p.targetX !== undefined && p.targetY !== undefined;
        const isDangling = Boolean(p.dangling) || (p.target != null && !tNode && hasExplicitCoords);
        const col = semantic.resolveRefColor(theme, {
          isRed: (s.redPtrs || []).includes(p.label),
          isGreen: (s.greenPtrs || []).includes(p.label),
          isDangling
        });
        const ptrState = resolvePointerState(p.state, p.target, hasExplicitCoords);
        const tx = p.tipX ?? (tNode ? tNode.x : p.targetX);
        const ty = p.tipY ?? (tNode ? tNode.y : p.targetY);

        variables.push({
          id: `ptr:${p.label}`,
          arrowId: `ptr:${p.label}:arrow`,
          label: p.label,
          labelPosition: 'top',
          x: p.x,
          y: p.y,
          state: ptrState,
          color: col,
          isDangling,
          dashed: isDangling,
          target: tx !== undefined && ty !== undefined ? { x: tx, y: ty } : null,
          alpha: p.alpha ?? 1,
          flash: Boolean(s.flashPtrs && s.flashPtrs.includes(p.label)),
          flashId: `flash:ptr:${p.label}`,
          cross: Boolean(s.flashAuxCross),
          crossId: `cross:aux:${p.label}`
        });

        if (s.flashPtrCross && s.flashPtrCross.includes(p.label)) {
          customShapes.push({
            kind: 'cross',
            id: `cross:ptr:${p.label}`,
            x: p.x,
            y: p.y,
            w: cell,
            h: cell
          });
        }
      }

      return {
        structs,
        linkedNodes,
        variables,
        customShapes,
        animated: hasActiveFlash(s),
        bounds: (b ? snapB.resolved.bounds : snapA.resolved.bounds) || domain.CLinkedListLayout.getBounds(null)
      };
    }
  });

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = CLinkedListSceneCompiler;
  domain.CLinkedListSceneCompiler = CLinkedListSceneCompiler;
})(globalThis);
