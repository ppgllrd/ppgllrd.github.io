(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedset = domains.sortedlinkedset || {});
  const { VISUAL, UNINITIALIZED } = domain;

  function refColor(theme, s, ref) {
    if ((s.redRefs || []).includes(ref)) return theme.RED;
    if ((s.greenRefs || []).includes(ref)) return theme.GREEN;
    return theme.PTR_BLUE;
  }

  function hasActiveFlash(s) {
    if (!s) return false;
    if (
      s.flashFirst ||
      s.flashSize ||
      s.flashNext !== undefined ||
      s.flashFinderPrev ||
      s.flashFinderCur ||
      s.flashFinderFound ||
      s.flashIteratorCurrent ||
      s.crossFinder ||
      s.crossBuilder
    ) {
      return true;
    }
    if ((s.opSetStructs || []).some(st => st.flashFirst || st.flashSize)) return true;
    if (s.builderStruct && (s.builderStruct.flashFirst || s.builderStruct.flashLast || s.builderStruct.flashSize)) {
      return true;
    }
    if ([...(s.nextVars || []), ...(s.localVars || [])].some(v => v.flash || v.flashCell || v.cross)) {
      return true;
    }
    return (s.nodes || []).some(
      n => n.flashNew || n.flashElementRef || n.flashNext || n.flashElement || n.flashNodeCross
    );
  }

  function interp(A, B, t) {
    const semantic = core.semanticScene;
    const S = core.VISUAL_STANDARD;
    const c = S.cell;
    const ey = VISUAL.node.elementYOffset;
    const lerp = semantic.lerp;
    const nodeMap = s => new Map((s.nodes || []).map(n => [n.id, n]));
    const fadeCutoff = 0.95;

    const ma = nodeMap(A);
    const mb = nodeMap(B);

    const nodes = semantic.interpolateLinkedNodes(A.nodes || [], B.nodes || [], t, {
      cell: c,
      nodeW: S.nodeW,
      uninitializedValue: UNINITIALIZED,
      enterFadeSpeed: 1 / fadeCutoff,
      exitFadeSpeed: 1 / fadeCutoff,
      exitCutoff: fadeCutoff,
      getDot: n => ({ x: n.x + c + S.nodeGap + S.cellCenter, y: n.y + S.cellCenter })
    });

    const firstDotOrigin = { x: VISUAL.struct.x + S.cellCenter, y: VISUAL.struct.y + S.cellCenter };
    const firstTip = !A.hideMainStruct || !B.hideMainStruct
      ? semantic.interpolateStructFieldTarget(
          A.hideMainStruct || A.firstId === UNINITIALIZED ? null : A.firstId,
          B.hideMainStruct || B.firstId === UNINITIALIZED ? null : B.firstId,
          ma,
          mb,
          firstDotOrigin,
          t,
          { cell: c }
        )
      : null;

    const fdA = A.firstDetourAmount ?? (A.detourFirst ? 1 : 0);
    const fdB = B.firstDetourAmount ?? (B.detourFirst ? 1 : 0);

    let finder = null;
    if (A.finder && B.finder) {
      const prevTip = semantic.interpolateStructFieldTarget(
        A.finder.previous !== UNINITIALIZED ? A.finder.previous : null,
        B.finder.previous !== UNINITIALIZED ? B.finder.previous : null,
        ma,
        mb,
        { x: (B.finder.x ?? A.finder.x) + S.cellCenter, y: (B.finder.y ?? A.finder.y) + S.cellCenter },
        t,
        { cell: c, getTip: n => ({ x: n.x, y: n.y + c }) }
      );
      const curTip = semantic.interpolateStructFieldTarget(
        A.finder.current !== UNINITIALIZED ? A.finder.current : null,
        B.finder.current !== UNINITIALIZED ? B.finder.current : null,
        ma,
        mb,
        { x: (B.finder.x ?? A.finder.x) + S.cellCenter, y: (B.finder.y ?? A.finder.y) + S.struct.rowStep + S.cellCenter },
        t,
        { cell: c, getTip: n => ({ x: n.x, y: n.y + c }) }
      );
      finder = {
        ...B.finder,
        x: lerp(A.finder.x, B.finder.x, t),
        y: lerp(A.finder.y, B.finder.y, t),
        alpha: 1,
        ...(prevTip ? { prevTipX: prevTip.x, prevTipY: prevTip.y } : {}),
        ...(curTip ? { curTipX: curTip.x, curTipY: curTip.y } : {})
      };
    } else if (B.finder) {
      finder = { ...B.finder, alpha: Math.min(1, t / fadeCutoff) };
    } else if (A.finder && t < fadeCutoff) {
      finder = { ...A.finder, alpha: Math.max(0, 1 - t / fadeCutoff) };
    }

    const iterator =
      A.iterator || B.iterator
        ? semantic.interpolateSinglePointerVar(
            A.iterator,
            B.iterator,
            t,
            (it, which) => {
              const m = which === 'a' ? ma : mb;
              const tNode = it.target !== UNINITIALIZED && it.target != null ? m.get(it.target) : null;
              return tNode ? { x: tNode.x, y: tNode.y } : null;
            },
            {
              ptrW: c,
              ptrH: c,
              isExplicitNull: it => it.target == null,
              enterFadeSpeed: 1 / fadeCutoff,
              exitFadeSpeed: 1 / fadeCutoff,
              exitCutoff: fadeCutoff
            }
          )
        : null;

    const interpVarList = (listA = [], listB = []) =>
      semantic.interpolatePointerVars(
        listA,
        listB,
        t,
        (v, which) => {
          const m = which === 'a' ? ma : mb;
          const nd = v.target != null && v.target !== UNINITIALIZED ? m.get(v.target) : null;
          if (!nd) return null;
          return v.targetPart === 'element'
            ? { x: nd.x + S.cellCenter, y: nd.y + ey }
            : { x: nd.x, y: nd.y + S.cellCenter };
        },
        {
          keyField: 'label',
          ptrW: c,
          ptrH: c,
          isExplicitNull: v => v.target == null,
          enterFadeSpeed: 1 / fadeCutoff,
          exitFadeSpeed: 1 / fadeCutoff,
          exitCutoff: fadeCutoff
        }
      );

    const nextVars = A.nextVars || B.nextVars ? interpVarList(A.nextVars, B.nextVars) : undefined;
    const localVars = A.localVars || B.localVars ? interpVarList(A.localVars, B.localVars) : undefined;

    let opSetStructs;
    if (A.opSetStructs || B.opSetStructs) {
      const sa = A.opSetStructs || [];
      const sb = B.opSetStructs || [];
      const len = Math.max(sa.length, sb.length);
      opSetStructs = [];
      for (let i = 0; i < len; i++) {
        const a = sa[i];
        const b = sb[i];
        if (a && b && a.label === b.label) {
          const tip = semantic.interpolateStructFieldTarget(
            a.firstId !== UNINITIALIZED ? a.firstId : null,
            b.firstId !== UNINITIALIZED ? b.firstId : null,
            ma,
            mb,
            { x: lerp(a.x, b.x, t) + S.cellCenter, y: lerp(a.y, b.y, t) + S.cellCenter },
            t,
            { cell: c }
          );
          opSetStructs.push({
            ...b,
            x: lerp(a.x, b.x, t),
            y: lerp(a.y, b.y, t),
            alpha: 1,
            ...(tip ? { firstTipX: tip.x, firstTipY: tip.y } : {})
          });
        } else if (b) {
          opSetStructs.push({ ...b, alpha: Math.min(1, t / fadeCutoff) });
        } else if (a && t < fadeCutoff) {
          opSetStructs.push({ ...a, alpha: Math.max(0, 1 - t / fadeCutoff) });
        }
      }
    }

    let builderStruct;
    if (A.builderStruct && B.builderStruct) {
      const a = A.builderStruct;
      const b = B.builderStruct;
      const fTip = semantic.interpolateStructFieldTarget(
        a.firstId !== UNINITIALIZED ? a.firstId : null,
        b.firstId !== UNINITIALIZED ? b.firstId : null,
        ma,
        mb,
        { x: lerp(a.x, b.x, t) + S.cellCenter, y: lerp(a.y, b.y, t) + S.cellCenter },
        t,
        { cell: c }
      );

      const lastPts = (bs, m) => {
        const ln = bs.lastId != null && bs.lastId !== UNINITIALIZED ? m.get(bs.lastId) : null;
        if (!ln) return null;
        return {
          mx: Math.max(bs.x + 90, ln.x - 70),
          my: bs.y + S.struct.rowStep + S.cellCenter,
          tx: ln.x,
          ty: ln.y + (2 * c) / 3
        };
      };
      let ltA = lastPts(a, ma);
      let ltB = lastPts(b, mb);
      if (!ltA && ltB) ltA = { mx: a.x + S.cellCenter, my: a.y + S.struct.rowStep + S.cellCenter, tx: a.x + S.cellCenter, ty: a.y + S.struct.rowStep + S.cellCenter };
      else if (ltA && !ltB && b.lastId == null && core.shouldInterpolateNullPointerArrows() && t < 0.96) {
        ltB = { mx: b.x + S.cellCenter, my: b.y + S.struct.rowStep + S.cellCenter, tx: b.x + S.cellCenter, ty: b.y + S.struct.rowStep + S.cellCenter };
      }

      builderStruct = {
        ...b,
        x: lerp(a.x, b.x, t),
        y: lerp(a.y, b.y, t),
        alpha: 1,
        ...(fTip ? { firstTipX: fTip.x, firstTipY: fTip.y } : {}),
        ...(ltA && ltB
          ? {
              lastMidX: lerp(ltA.mx, ltB.mx, t),
              lastMidY: lerp(ltA.my, ltB.my, t),
              lastTipX: lerp(ltA.tx, ltB.tx, t),
              lastTipY: lerp(ltA.ty, ltB.ty, t)
            }
          : {})
      };
    } else if (B.builderStruct) {
      builderStruct = { ...B.builderStruct, alpha: Math.min(1, t / fadeCutoff) };
    } else if (A.builderStruct && t < fadeCutoff) {
      builderStruct = { ...A.builderStruct, alpha: Math.max(0, 1 - t / fadeCutoff) };
    }

    return {
      ...B,
      nodes,
      finder,
      iterator,
      nextVars,
      localVars,
      opSetStructs,
      builderStruct,
      firstDetourAmount:
        A.firstDetourAmount !== undefined || B.firstDetourAmount !== undefined
          ? lerp(fdA, fdB, t)
          : B.firstDetourAmount,
      ...(firstTip ? { firstTipX: firstTip.x, firstTipY: firstTip.y } : {})
    };
  }

  const SortedLinkedSetSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return domain.SortedLinkedSetLayout.getBounds(null);
    },

    buildScene(ctx, semantic) {
      const S = semantic.STANDARD;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      if (!snapA) return null;

      const a = snapA.resolved.scene;
      const b = snapB?.resolved?.scene || null;
      const s = b ? interp(a, b, t) : a;

      const c = S.cell;
      const ey = VISUAL.node.elementYOffset;
      const nodeMap = new Map((s.nodes || []).map(n => [n.id, n]));

      const makeStructHeader = (prefix, label, alpha = 1) => ({
        id: `${prefix}:ref`,
        arrowId: `${prefix}:refar`,
        dotId: `${prefix}:refdot`,
        renderAs: 'record',
        externalDot: true,
        label,
        offsetX: S.struct.headerOffsetX,
        offsetY: S.struct.headerOffsetY,
        targetOffsetX: 0,
        targetOffsetY: S.struct.headerTargetOffsetY,
        alpha
      });

      const structs = [];
      const iterators = [];
      const finders = [];
      const linkedNodes = [];
      const variables = [];
      const labels = [];
      const customShapes = [];

      // 0. Iterator (placed into back orderBucket so it sits behind nodes & structs)
      if (s.iterator) {
        const it = s.iterator;
        const initialized = it.target !== UNINITIALIZED;
        const targetNode = initialized && it.target != null ? nodeMap.get(it.target) : null;
        const tx = it.tipX ?? targetNode?.x;
        const ty = it.tipY ?? targetNode?.y;
        iterators.push({
          mode: 'node',
          orderBucket: 'back',
          iterator: it,
          handleId: 'ptr:iterator:ref',
          handleArrowId: 'ptr:iterator:a1',
          currentId: 'ptr:iterator:current',
          currentArrowId: 'ptr:iterator:a2',
          uninitialized: !initialized,
          isRed: (s.redRefs || []).includes('iterator:current'),
          isGreen: (s.greenRefs || []).includes('iterator:current'),
          target: initialized && tx != null && ty != null ? { x: tx, y: ty } : null,
          alpha: it.alpha ?? 1,
          flash: Boolean(s.flashIteratorCurrent),
          flashId: 'it:cur:flcell'
        });
      }

      // 1. Main `set` struct (`first`, `size`)
      if (!s.hideMainStruct) {
        const fNode = s.firstId != null ? nodeMap.get(s.firstId) : null;
        const fx = s.firstTipX ?? fNode?.x;
        const fy = s.firstTipY ?? (fNode ? fNode.y + S.cellCenter : undefined);
        structs.push({
          prefix: 'set',
          orderBucket: 'front',
          x: VISUAL.struct.x,
          y: VISUAL.struct.y,
          header: makeStructHeader('set', 'set', 1),
          fields: [
            {
              key: 'first',
              id: 'set:first',
              dotId: 'set:first:dot',
              arrowId: 'struct:first:arrow',
              label: 'first',
              kind: 'ptr',
              externalDot: true,
              dotColor: refColor(theme, s, 'first'),
              target: fx != null && fy != null ? { x: fx, y: fy } : null,
              detourAmount: s.firstDetourAmount ?? (s.detourFirst ? 1 : 0),
              detourMode: 'detour',
              flash: Boolean(s.flashFirst),
              flashId: 'fl:first'
            },
            {
              key: 'size',
              id: 'set:size',
              label: 'size',
              kind: 'val',
              value: s.size,
              valueType: 'int',
              baseFontSize: 30,
              fontMode: 'ratio',
              flash: Boolean(s.flashSize),
              flashId: 'fl:size'
            }
          ]
        });
      }

      // 2. Nodes `[element]` above `[elemPtr | nextPtr]`
      for (const n of s.nodes || []) {
        const nextNode = n.next != null && n.next !== UNINITIALIZED ? nodeMap.get(n.next) : null;
        const elemColor = refColor(theme, s, `element:${n.id}`);
        const nextColor = refColor(theme, s, `next:${n.id}`);
        const nextUninitialized = n.next === UNINITIALIZED;
        const hasNextLink =
          (n.next != null && n.next !== UNINITIALIZED) || (n.nextTipX != null && n.nextTipY != null);
        const tx = hasNextLink ? (n.nextTipX ?? nextNode?.x) : undefined;
        const ty = hasNextLink ? (n.nextTipY ?? (nextNode ? nextNode.y + S.cellCenter : undefined)) : undefined;

        linkedNodes.push({
          variant: 'object',
          orderBucket: 'front',
          node: n,
          cell: c,
          nodeW: S.nodeW,
          elemOffsetY: ey,
          elemDotId: `node:${n.id}:elemDot`,
          nextDotId: `node:${n.id}:nextDot`,
          hoveredRecordId,
          hoverExpand: 0,
          hoverLineWidth: S.stroke.normalWidth,
          hoverRadius: S.radius + 1,
          elemColor,
          nextColor,
          nextUninitialized,
          nextTipX: tx,
          nextTipY: ty,
          detourAmount: n.detourAmount ?? (n.detourNext ? 1 : 0),
          detourMode: 'detour',
          payload: {
            nodeId: n.id,
            value: n.e,
            nextVal: nextNode ? nextNode.e : null
          },
          tooltip: {
            text: `Node(${n.e}) | next -> ${nextNode ? nextNode.e : 'null'} (click to copy)`,
            color: theme.PTR_BLUE,
            anchorY: n.y + ey + 2
          },
          flashNew: Boolean(n.flashNew),
          flashElemRef: Boolean(n.flashElementRef),
          flashNext: Boolean(n.flashNext || s.flashNext === n.id),
          flashElement: Boolean(n.flashElement),
          cross: Boolean(n.flashNodeCross)
        });
      }

      // 3. Set operation structs (`opLabels`, `opSetStructs`, `builderStruct`)
      (s.opLabels || []).forEach((l, i) => {
        labels.push({
          id: `oplab:${i}`,
          text: l.text,
          x: l.x,
          y: l.y,
          font: S.fonts.sceneLabel,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        });
      });

      (s.opSetStructs || []).forEach((st, i) => {
        const stAlpha = st.alpha ?? 1;
        const col = refColor(theme, s, 'result:first');
        const fn = st.firstId != null ? nodeMap.get(st.firstId) : null;
        const ftx = st.firstTipX ?? fn?.x;
        const fty = st.firstTipY ?? (fn ? fn.y + S.cellCenter : undefined);
        structs.push({
          prefix: `opset:${i}`,
          orderBucket: 'front',
          x: st.x,
          y: st.y,
          alpha: stAlpha,
          header: makeStructHeader(`opset:${i}`, st.label, stAlpha),
          fields: [
            {
              key: 'first',
              id: `opset:${i}:first`,
              dotId: `opset:${i}:first:dot`,
              arrowId: `opset:${i}:first:arrow`,
              label: 'first',
              kind: 'ptr',
              externalDot: true,
              dotColor: col,
              target: ftx != null && fty != null ? { x: ftx, y: fty } : null,
              flash: Boolean(st.flashFirst),
              flashId: `opset:${i}:fl:first`
            },
            {
              key: 'size',
              id: `opset:${i}:size`,
              label: 'size',
              kind: 'val',
              value: st.size,
              valueType: 'int',
              baseFontSize: 30,
              fontMode: 'ratio',
              flash: Boolean(st.flashSize),
              flashId: `opset:${i}:fl:size`
            }
          ]
        });
      });

      if (s.builderStruct) {
        const bs = s.builderStruct;
        const bAlpha = bs.alpha ?? 1;
        const fCol = refColor(theme, s, 'builder:first');
        const fn = bs.firstId != null ? nodeMap.get(bs.firstId) : null;
        const ftx = bs.firstTipX ?? fn?.x;
        const fty = bs.firstTipY ?? (fn ? fn.y + S.cellCenter : undefined);
        const ln = bs.lastId != null ? nodeMap.get(bs.lastId) : null;
        const ltx = bs.lastTipX ?? ln?.x;
        const lty = bs.lastTipY ?? (ln ? ln.y + (2 * c) / 3 : undefined);
        const lastPoints =
          ltx != null && lty != null
            ? [
                { x: bs.x + S.cellCenter, y: bs.y + S.struct.rowStep + S.cellCenter },
                { x: bs.lastMidX ?? Math.max(bs.x + 90, ltx - 70), y: bs.lastMidY ?? bs.y + S.struct.rowStep + S.cellCenter },
                { x: ltx, y: lty }
              ]
            : null;

        structs.push({
          prefix: 'builder',
          orderBucket: 'front',
          x: bs.x,
          y: bs.y,
          alpha: bAlpha,
          header: makeStructHeader('builder', 'builder', bAlpha),
          fields: [
            {
              key: 'first',
              id: 'builder:first',
              dotId: 'builder:first:dot',
              arrowId: 'builder:first:arrow',
              label: 'first',
              kind: 'ptr',
              externalDot: true,
              dotColor: fCol,
              target: ftx != null && fty != null ? { x: ftx, y: fty } : null,
              flash: Boolean(bs.flashFirst),
              flashId: 'builder:fl:first'
            },
            {
              key: 'last',
              id: 'builder:last',
              dotId: 'builder:last:dot',
              arrowId: 'builder:last:arrow',
              label: 'last',
              kind: 'ptr',
              externalDot: true,
              dotColor: theme.PTR_BLUE,
              points: lastPoints,
              cornerRadius: S.stroke.cornerRadius,
              flash: Boolean(bs.flashLast),
              flashId: 'builder:fl:last'
            },
            {
              key: 'size',
              id: 'builder:size',
              label: 'size',
              kind: 'val',
              value: bs.size,
              valueType: 'int',
              baseFontSize: 30,
              fontMode: 'ratio',
              flash: Boolean(bs.flashSize),
              flashId: 'builder:fl:size'
            }
          ],
          cross: Boolean(s.crossBuilder),
          crossId: 'builder:cross',
          crossX: bs.x + S.struct.headerOffsetX,
          crossY: bs.y + S.struct.headerOffsetY,
          crossW: 205,
          crossH: Math.abs(S.struct.headerOffsetY) + 2 * S.struct.rowStep + S.struct.cellH + 6
        });
      }

      // 4. `finder` object
      if (s.finder) {
        const f = s.finder;
        const fAlpha = f.alpha ?? 1;
        const currentInit = f.current !== UNINITIALIZED;
        const prevCol = refColor(theme, s, 'finder:previous');
        const curCol = refColor(theme, s, 'finder:current');
        const pn = f.previous != null ? nodeMap.get(f.previous) : null;
        const ptx = f.prevTipX ?? pn?.x;
        const pty = f.prevTipY ?? (pn ? pn.y + c : undefined);
        const cn = currentInit && f.current != null ? nodeMap.get(f.current) : null;
        const ctxTip = f.curTipX ?? cn?.x;
        const ctyTip = f.curTipY ?? (cn ? cn.y + c : undefined);

        finders.push({
          prefix: 'finder',
          orderBucket: 'front',
          x: f.x,
          y: f.y,
          alpha: fAlpha,
          headerId: 'finder:ref',
          headerArrowId: 'finder:refar',
          headerRenderAs: 'record',
          headerExternalDot: true,
          handleOffsetX: S.struct.headerOffsetX,
          handleOffsetY: S.struct.headerOffsetY,
          handleTargetOffsetY: S.struct.headerTargetOffsetY,
          fields: [
            {
              key: 'previous',
              id: 'finder:previous',
              dotId: 'finder:previous:dot',
              arrowId: 'finder:previous:arrow',
              label: 'previous',
              kind: 'ptr',
              externalDot: true,
              dotColor: prevCol,
              target: ptx != null && pty != null ? { x: ptx, y: pty } : null,
              flash: Boolean(s.flashFinderPrev),
              flashId: 'fl:fp'
            },
            {
              key: 'current',
              id: 'finder:current',
              dotId: 'finder:current:dot',
              arrowId: 'finder:current:arrow',
              label: 'current',
              kind: 'ptr',
              externalDot: true,
              uninitialized: !currentInit,
              dotColor: curCol,
              target: currentInit && ctxTip != null && ctyTip != null ? { x: ctxTip, y: ctyTip } : null,
              flash: Boolean(s.flashFinderCur),
              flashId: 'fl:fc'
            },
            {
              key: 'found',
              id: 'finder:found',
              label: 'found',
              kind: 'val',
              valueType: 'boolean',
              uninitialized: f.found === null,
              value: f.found === null ? '?' : String(f.found),
              flash: Boolean(s.flashFinderFound),
              flashId: 'fl:ff'
            }
          ],
          cross: Boolean(s.crossFinder),
          crossId: 'finder:cross',
          crossX: f.x + S.struct.headerOffsetX,
          crossY: f.y + S.struct.headerOffsetY,
          crossW: c,
          crossH: c
        });
      }

      // 5. Auxiliary pointer boxes (`nextVars`: elem1/elem2, `localVars`: newNode)
      for (const v of [...(s.nextVars || []), ...(s.localVars || [])]) {
        const vAlpha = v.alpha ?? 1;
        const ptrCol = refColor(theme, s, `var:${v.label}`);
        const tNode = v.target != null ? nodeMap.get(v.target) : null;
        const isElem = v.targetPart === 'element';
        const tx = v.tipX ?? (tNode ? (isElem ? tNode.x + S.cellCenter : tNode.x) : undefined);
        const ty = v.tipY ?? (tNode ? (isElem ? tNode.y + ey : tNode.y + S.cellCenter) : undefined);

        variables.push({
          id: `ptr:var:${v.label}`,
          arrowId: `ptr:var:${v.label}:arrow`,
          orderBucket: 'front',
          label: v.label,
          labelPosition: 'left',
          x: v.x,
          y: v.y,
          color: ptrCol,
          uninitialized: v.target === UNINITIALIZED,
          target: tx != null && ty != null ? { x: tx, y: ty } : null,
          alpha: vAlpha,
          flash: Boolean(v.flash),
          flashId: `var:${v.label}:fl`,
          cross: Boolean(v.cross),
          crossId: `var:${v.label}:cr`,
          targetElementBorder:
            tNode && isElem && (v.label === 'elem1' || v.label === 'elem2')
              ? {
                  id: `var:${v.label}:targetElementBorder`,
                  x: tNode.x - 2,
                  y: tNode.y + ey - 2,
                  w: c + 4,
                  h: c + 4,
                  stroke: theme.RED,
                  lineWidth: S.stroke.flashWidth,
                  radius: S.radius + 3,
                  alpha: vAlpha
                }
              : undefined
        });

        if (v.flashCell) {
          customShapes.push({
            kind: 'flashCircle',
            id: `var:${v.label}:flcell`,
            x: v.x + S.cellCenter,
            y: v.y + S.cellCenter,
            r: S.flashRadius
          });
        }
      }

      const resolveDrawOrder = canvas => {
        const kindOrder = { record: 0, pointer: 1, connector: 2, dot: 3 };
        const sortLayer = arr => [...(arr || [])].sort((p, q) => kindOrder[p.kind] - kindOrder[q.kind]);
        return [
          ...sortLayer(canvas.orderBuckets.back),
          ...sortLayer(canvas.orderBuckets.front)
        ];
      };

      return {
        structs,
        iterators,
        finders,
        linkedNodes,
        variables,
        labels,
        customShapes,
        resolveDrawOrder,
        animated: hasActiveFlash(s),
        bounds: (b ? snapB.resolved.bounds : snapA.resolved.bounds) || domain.SortedLinkedSetLayout.getBounds(null)
      };
    }
  });

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = SortedLinkedSetSceneCompiler;
  domain.SortedLinkedSetSceneCompiler = SortedLinkedSetSceneCompiler;
})(globalThis);
