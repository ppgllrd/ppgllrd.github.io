(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const singly = (domains.singly = domains.singly || {});

  function interpolateSinglyMeta(A, B, t) {
    const semantic = core.semanticScene;
    const S = core.VISUAL_STANDARD;
    const cell = S.cell;
    const resolvePointerState = singly.resolvePointerState;

    const nodeMap = s => new Map((s.nodes || []).map(n => [n.id, n]));
    const ma = nodeMap(A);
    const mb = nodeMap(B);

    const explicitTip = o => {
      if (!o) return null;
      if (o.targetX !== undefined && o.targetY !== undefined) return { x: o.targetX, y: o.targetY };
      if (o.firstTargetX !== undefined && o.firstTargetY !== undefined) return { x: o.firstTargetX, y: o.firstTargetY };
      return null;
    };

    const pointerTip = (map, p, mode = 'corner') => {
      if (!p) return null;
      const n = p.target != null ? map.get(p.target) : null;
      if (n) return { x: n.x, y: mode === 'corner' ? n.y : n.y + cell / 2 };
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
      getDot: n => ({ x: n.x + cell + S.nodeGap + cell / 2, y: n.y + cell / 2 })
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

    const { struct } = singly.SINGLY_VISUAL;
    const dotOrigin = { x: struct.x + S.cellCenter, y: struct.y + S.cellCenter };
    const tipForFirst = (s, m) => {
      if (s.firstId != null) {
        const nd = m.get(s.firstId);
        if (nd) return { x: nd.x, y: nd.y + S.cellCenter };
      }
      return explicitTip(s);
    };
    const fTipA = tipForFirst(A, ma);
    const fTipB = tipForFirst(B, mb);
    const firstStateB = resolvePointerState(
      B.firstState,
      B.firstId,
      B.firstTargetX !== undefined && B.firstTargetY !== undefined
    );
    const pFirstTip = semantic.interpolatePointerTarget(
      fTipA,
      fTipB,
      A.firstId === null || A.firstId === undefined ? dotOrigin : null,
      (B.firstId === null || B.firstId === undefined) && firstStateB !== 'uninitialized' ? dotOrigin : null,
      t,
      { interpolateFromNull: A.firstId === null || A.firstId === undefined }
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
      ...(pFirstTip ? { tipX: pFirstTip.x, tipY: pFirstTip.y } : {}),
      pFirstDetourAmount
    };
  }

  const SinglySceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return singly.getSinglySceneBounds(null);
    },

    buildScene(ctx, semantic) {
      const S = semantic.STANDARD;
      const { SINGLY_VISUAL, resolvePointerState, getSinglySceneBounds } = singly;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const cell = S.cell;
      const sx = SINGLY_VISUAL.struct.x;
      const sy = SINGLY_VISUAL.struct.y;

      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const s = metaA && metaB ? interpolateSinglyMeta(metaA, metaB, t) : metaA ?? null;

      if (!s) {
        return {
          structs: [
            {
              prefix: 'struct',
              x: sx,
              y: sy,
              fields: [
                {
                  key: 'first',
                  label: 'p_first',
                  kind: 'ptr',
                  externalDot: true
                }
              ]
            }
          ],
          bounds: getSinglySceneBounds(null)
        };
      }

      const nodeMap = new Map((s.nodes || []).map(n => [n.id, n]));
      const firstNode = s.firstId != null ? nodeMap.get(s.firstId) : null;
      const hasFirstExplicit = s.firstTargetX !== undefined && s.firstTargetY !== undefined;
      const isFirstDangling =
        Boolean(s.firstDangling) || (s.firstId != null && !firstNode && hasFirstExplicit);
      const firstState = resolvePointerState(s.firstState, s.firstId, hasFirstExplicit);
      const firstTipX = s.tipX ?? (firstNode ? firstNode.x : s.firstTargetX);
      const firstTipY = s.tipY ?? (firstNode ? firstNode.y + S.cellCenter : s.firstTargetY);
      const arrowDangling = Boolean(s.firstDangling) || (s.firstId != null && !firstNode);
      const firstFieldDotCol = semantic.resolveRefColor(theme, {
        isRed: s.redPFirst,
        isGreen: s.greenPFirst,
        isDangling: isFirstDangling
      });
      const firstArrowCol = semantic.resolveRefColor(theme, {
        isRed: s.redPFirst,
        isGreen: s.greenPFirst,
        isDangling: arrowDangling
      });

      const structs = [
        {
          prefix: 'struct',
          x: sx,
          y: sy,
          fields: [
            {
              key: 'first',
              label: 'p_first',
              kind: 'ptr',
              externalDot: true,
              state: firstState,
              dotColor: firstFieldDotCol,
              arrowColor: firstArrowCol,
              target: firstTipX !== undefined && firstTipY !== undefined ? { x: firstTipX, y: firstTipY } : null,
              detourAmount: s.pFirstDetourAmount ?? (s.detourPFirst ? 1 : 0),
              detourMode: 'detour',
              dashed: arrowDangling,
              flash: Boolean(s.flashPFirst),
              flashId: 'flash:pfirst'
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
                  offsetX: cell - SINGLY_VISUAL.node.indexLabelOffsetX,
                  offsetY: -SINGLY_VISUAL.node.indexLabelOffsetY,
                  font: S.fonts.indexLabel,
                  color: theme.TEXT_DARK,
                  align: 'center',
                  baseline: 'alphabetic'
                }
              : undefined,
          tooltip: {
            text: `Index: ${idxStr} | Value: ${n.e} | p_next -> ${nextStr} (click to select)`,
            color: theme.PTR_BLUE,
            anchorY: n.y - 16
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

      if (s.lengthBox) {
        const box = s.lengthBox;
        variables.push({
          id: 'struct:lengthBox',
          kind: 'value',
          label: box.label ?? 'size',
          x: box.x,
          y: box.y,
          w: box.w ?? cell,
          h: box.h ?? cell,
          value: box.value ?? 0,
          valueType: 'int',
          baseFontSize: 30,
          fontMode: 'ratio'
        });
      }

      return {
        structs,
        linkedNodes,
        variables,
        customShapes,
        bounds: getSinglySceneBounds(s)
      };
    }
  });

  singly.interpolateSinglyMeta = interpolateSinglyMeta;
  singly.SinglySceneCompiler = SinglySceneCompiler;
})(globalThis);
