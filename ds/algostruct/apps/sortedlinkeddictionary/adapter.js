(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkeddictionary = domains.sortedlinkeddictionary || {});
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
      s.flashLast ||
      s.flashSize ||
      s.flashFinderPrev ||
      s.flashFinderCur ||
      s.flashFinderFound ||
      s.flashIteratorCurrent ||
      s.crossFinder ||
      s.iterator?.cross ||
      s.newNodeVar?.flash ||
      s.newNodeVar?.cross
    ) {
      return true;
    }
    return (s.nodes || []).some(
      n => n.flashNew || n.flashKey || n.flashVal || n.flashNodeCross || n.flashEntryCross
    );
  }

  function extractScene(snap) {
    if (!snap) return null;
    if (snap.resolved?.scene) return snap.resolved.scene;
    if (snap.meta) return snap.meta;
    return snap;
  }

  function interp(A, B, t) {
    const semantic = core.semanticScene;
    const S = core.VISUAL_STANDARD;
    const c = S.cell;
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

    const firstDotOrigin = {
      x: VISUAL.struct.x + S.cellCenter,
      y: VISUAL.struct.y + S.cellCenter
    };
    const firstTip = semantic.interpolateStructFieldTarget(
      A.firstId === UNINITIALIZED ? null : A.firstId,
      B.firstId === UNINITIALIZED ? null : B.firstId,
      ma,
      mb,
      firstDotOrigin,
      t,
      { cell: c }
    );

    const lastOriginY = VISUAL.struct.y + S.struct.rowStep + S.cellCenter;
    const lastPts = (sc, m) => {
      const ln = sc.lastId != null && sc.lastId !== UNINITIALIZED ? m.get(sc.lastId) : null;
      if (!ln) return null;
      return {
        mx: Math.max(VISUAL.struct.x + 90, ln.x - 70),
        my: lastOriginY,
        tx: ln.x,
        ty: ln.y + (2 * c) / 3
      };
    };
    let ltA = lastPts(A, ma);
    let ltB = lastPts(B, mb);
    const lastOrigin = {
      mx: VISUAL.struct.x + S.cellCenter,
      my: lastOriginY,
      tx: VISUAL.struct.x + S.cellCenter,
      ty: lastOriginY
    };
    if (!ltA && ltB) {
      ltA = lastOrigin;
    } else if (ltA && !ltB && B.lastId == null && core.shouldInterpolateNullPointerArrows() && t < 0.96) {
      ltB = lastOrigin;
    }

    const fdA = A.firstDetourAmount ?? (A.detourFirst ? 1 : 0);
    const fdB = B.firstDetourAmount ?? (B.detourFirst ? 1 : 0);

    let finder = null;
    if (A.finder && B.finder) {
      const fx = lerp(A.finder.x, B.finder.x, t);
      const fy = lerp(A.finder.y, B.finder.y, t);
      const prevTip = semantic.interpolateStructFieldTarget(
        A.finder.previous !== UNINITIALIZED ? A.finder.previous : null,
        B.finder.previous !== UNINITIALIZED ? B.finder.previous : null,
        ma,
        mb,
        { x: fx + S.cellCenter, y: fy + S.cellCenter },
        t,
        { cell: c, getTip: n => ({ x: n.x, y: n.y + c }) }
      );
      const curTip = semantic.interpolateStructFieldTarget(
        A.finder.current !== UNINITIALIZED ? A.finder.current : null,
        B.finder.current !== UNINITIALIZED ? B.finder.current : null,
        ma,
        mb,
        { x: fx + S.cellCenter, y: fy + S.struct.rowStep + S.cellCenter },
        t,
        { cell: c, getTip: n => ({ x: n.x, y: n.y + c }) }
      );
      finder = {
        ...B.finder,
        x: fx,
        y: fy,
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
              const targetId = it.target !== undefined ? it.target : it.current;
              const tNode = targetId !== UNINITIALIZED && targetId != null ? m.get(targetId) : null;
              return tNode ? { x: tNode.x + S.cellCenter, y: tNode.y + c } : null;
            },
            {
              ptrW: c,
              ptrH: c,
              isExplicitNull: it => (it.target !== undefined ? it.target : it.current) == null,
              enterFadeSpeed: 1 / fadeCutoff,
              exitFadeSpeed: 1 / fadeCutoff,
              exitCutoff: fadeCutoff
            }
          )
        : null;

    const newNodeVar =
      A.newNodeVar || B.newNodeVar
        ? semantic.interpolateSinglePointerVar(
            A.newNodeVar,
            B.newNodeVar,
            t,
            (nv, which) => {
              const m = which === 'a' ? ma : mb;
              const tNode = nv.target != null ? m.get(nv.target) : null;
              return tNode ? { x: tNode.x + S.nodeW / 2, y: tNode.y + c } : null;
            },
            {
              ptrW: c,
              ptrH: c,
              isExplicitNull: nv => nv.target == null,
              enterFadeSpeed: 1 / fadeCutoff,
              exitFadeSpeed: 1 / fadeCutoff,
              exitCutoff: fadeCutoff
            }
          )
        : null;

    return {
      ...B,
      nodes,
      finder,
      iterator,
      newNodeVar,
      firstDetourAmount:
        A.firstDetourAmount !== undefined || B.firstDetourAmount !== undefined || A.detourFirst || B.detourFirst
          ? lerp(fdA, fdB, t)
          : 0,
      ...(firstTip ? { firstTipX: firstTip.x, firstTipY: firstTip.y } : {}),
      ...(ltA && ltB
        ? {
            lastMidX: lerp(ltA.mx, ltB.mx, t),
            lastMidY: lerp(ltA.my, ltB.my, t),
            lastTipX: lerp(ltA.tx, ltB.tx, t),
            lastTipY: lerp(ltA.ty, ltB.ty, t)
          }
        : {})
    };
  }

  function valueStringFont(val, baseFont) {
    const len = String(val ?? '').length;
    const family = core.VISUAL_STANDARD.fonts.valueFamily;
    if (len >= 9) return `700 13px ${family}`;
    if (len >= 7) return `700 15px ${family}`;
    if (len >= 5) return `700 18px ${family}`;
    return baseFont || `700 20px ${family}`;
  }

  const SortedLinkedDictSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return domain.SortedLinkedDictLayout.getBounds(null);
    },

    buildScene(ctx, semantic) {
      const S = semantic.STANDARD;
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      if (!snapA) return null;

      const a = extractScene(snapA);
      const b = snapB ? extractScene(snapB) : null;
      const s = b ? interp(a, b, t) : a;

      const c = S.cell;
      const nw = S.nodeW;
      const gap = S.nodeGap;
      const entryOY = VISUAL.node.entryOffsetY;
      const boxOY = VISUAL.node.boxOffsetY;
      const keyOX = VISUAL.node.keyBoxOffsetX;
      const keyW = VISUAL.node.keyBoxWidth;
      const valOX = VISUAL.node.valBoxOffsetX;
      const valW = VISUAL.node.valBoxWidth;
      const nodeMap = new Map((s.nodes || []).map(n => [n.id, n]));

      const canvas = core.createSceneCanvas();

      // 0. Iterator (placed behind nodes & structs, matching SortedLinkedSet)
      if (s.iterator) {
        const it = s.iterator;
        const targetId = it.target !== undefined ? it.target : it.current;
        const initialized = targetId !== UNINITIALIZED;
        const targetNode = initialized && targetId != null ? nodeMap.get(targetId) : null;
        const tx = it.tipX ?? (targetNode ? targetNode.x + S.cellCenter : undefined);
        const ty = it.tipY ?? (targetNode ? targetNode.y + c : undefined);
        vc.createIteratorBox(theme, canvas, {
          mode: 'node',
          orderBucket: 'back',
          iterator: { ...it, target: targetId },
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
          flashId: 'it:cur:flcell',
          w: c,
          h: c,
          radius: S.radius,
          dotR: S.dotR,
          lineWidth: S.stroke.normalWidth,
          head: S.stroke.arrowHeadLength,
          labelFont: S.fonts.pointerLabel,
          currentLabelPosition: 'bottom',
          currentLabelOffsetX: c / 2,
          currentLabelOffsetY: c + 20,
          currentLabelBaseline: 'alphabetic'
        });
        if (it.cross) {
          canvas.addOverlay(
            vp.flashOverlay('cross', {
              id: 'iterator:cross',
              x: it.x - 85,
              y: it.y - 60,
              w: c,
              h: c
            })
          );
        }
      }

      // 1. Main `dict` struct (`first`, `last`, `size`) — borderless, AVLDictionary colors
      const fNode = s.firstId != null ? nodeMap.get(s.firstId) : null;
      const fx = s.firstTipX ?? fNode?.x;
      const fy = s.firstTipY ?? (fNode ? fNode.y + S.cellCenter : undefined);
      const lNode = s.lastId != null ? nodeMap.get(s.lastId) : null;
      const lx = s.lastTipX ?? lNode?.x;
      const ly = s.lastTipY ?? (lNode ? lNode.y + (2 * c) / 3 : undefined);
      const lastOriginY = VISUAL.struct.y + S.struct.rowStep + S.cellCenter;
      const lastPoints =
        lx != null && ly != null
          ? [
              { x: VISUAL.struct.x + S.cellCenter, y: lastOriginY },
              { x: s.lastMidX ?? Math.max(VISUAL.struct.x + 90, lx - 70), y: s.lastMidY ?? lastOriginY },
              { x: lx, y: ly }
            ]
          : null;

      vc.createStructPanel(theme, canvas, {
        prefix: 'dict',
        orderBucket: 'front',
        x: VISUAL.struct.x,
        y: VISUAL.struct.y,
        cellW: S.struct.cellW,
        cellH: S.struct.cellH,
        rowStep: S.struct.rowStep,
        rowHeight: S.struct.rowHeight,
        gap: S.struct.rowGap,
        arrowHead: S.stroke.arrowHeadLength,
        dotR: S.dotR,
        labelFont: S.fonts.structLabel,
        handleLabelFont: S.fonts.handleLabel,
        header: {
          id: 'dict:ref',
          arrowId: 'dict:refar',
          dotId: 'dict:refdot',
          renderAs: 'record',
          externalDot: true,
          label: 'dict',
          offsetX: S.struct.headerOffsetX,
          offsetY: S.struct.headerOffsetY,
          targetOffsetX: 0,
          targetOffsetY: S.struct.headerTargetOffsetY,
          alpha: 1
        },
        fields: [
          {
            key: 'first',
            id: 'ptr:dict:first',
            dotId: 'dict:first:dot',
            arrowId: 'struct:first:arrow',
            label: 'first',
            kind: 'ptr',
            fill: theme.NODE_PTR_BG,
            externalDot: true,
            dotColor: refColor(theme, s, 'first'),
            target: fx != null && fy != null ? { x: fx, y: fy } : null,
            detourAmount: s.firstDetourAmount ?? (s.detourFirst ? 1 : 0),
            detourMode: 'detour',
            flash: Boolean(s.flashFirst),
            flashId: 'fl:first'
          },
          {
            key: 'last',
            id: 'ptr:dict:last',
            dotId: 'dict:last:dot',
            arrowId: 'struct:last:arrow',
            label: 'last',
            kind: 'ptr',
            fill: theme.NODE_PTR_BG,
            externalDot: true,
            dotColor: refColor(theme, s, 'last'),
            points: lastPoints,
            cornerRadius: S.stroke.cornerRadius,
            flash: Boolean(s.flashLast),
            flashId: 'fl:last'
          },
          {
            key: 'size',
            id: 'val:dict:size',
            label: 'size',
            kind: 'val',
            fill: theme.NODE_VAL_BG,
            textColor: theme.VAL_TEXT,
            value: s.size,
            valueType: 'int',
            baseFontSize: 30,
            fontMode: 'ratio',
            flash: Boolean(s.flashSize),
            flashId: 'fl:size'
          }
        ]
      });

      // 2. 3-Level Reference Nodes: Node[elem | next] -> Entry[key | val] -> (Key, Value)
      // All cells borderless and matching AVLDictionary struct-view colors.
      for (const n of s.nodes || []) {
        const alpha = n.alpha ?? 1;
        const entryX = n.x;
        const entryY = n.y + entryOY;
        const keyX = n.x + keyOX;
        const keyY = n.y + boxOY;
        const valX = n.x + valOX;
        const valY = n.y + boxOY;

        const nextNode = n.next != null && n.next !== UNINITIALIZED ? nodeMap.get(n.next) : null;
        const nextColor = refColor(theme, s, `next:${n.id}`);
        const elemColor = refColor(theme, s, `elem:${n.id}`);
        const keyColor = refColor(theme, s, `key:${n.id}`);
        const valColor = refColor(theme, s, `val:${n.id}`);
        const isKeyRead = (s.greenRefs || []).includes(`key:${n.id}`);
        const isValRead = (s.greenRefs || []).includes(`val:${n.id}`);

        const nodeRecId = `node:${n.id}`;
        const entryRecId = `entry:${n.id}`;
        const keyRecId = `box:key:${n.id}`;
        const valRecId = `box:val:${n.id}`;
        const isHovered =
          hoveredRecordId === nodeRecId ||
          hoveredRecordId === entryRecId ||
          hoveredRecordId === keyRecId ||
          hoveredRecordId === valRecId;

        const clickPayload = {
          nodeId: n.id,
          key: n.key,
          value: n.val,
          val: n.val,
          nextKey: nextNode ? nextNode.key : null
        };
        const tooltipSpec = {
          text: `Entry(${n.key}, "${n.val}") | next -> ${nextNode ? nextNode.key : 'null'} (click to select)`,
          color: theme.PTR_BLUE,
          anchorY: keyY + 2
        };

        // Level 1: Node [elem | next] (borderless)
        const nodeDotElem = { x: n.x + S.cellCenter, y: n.y + S.cellCenter };
        const nodeDotNext = { x: n.x + c + gap + S.cellCenter, y: n.y + S.cellCenter };
        const isNextUninit = n.next === UNINITIALIZED;
        const hasNextLink =
          (n.next != null && !isNextUninit) || (n.nextTipX != null && n.nextTipY != null);

        canvas.addRecord(
          vp.recordBox({
            id: nodeRecId,
            entityId: nodeRecId,
            x: n.x,
            y: n.y,
            w: nw,
            h: c,
            alpha,
            interactive: true,
            payload: clickPayload,
            tooltip: tooltipSpec,
            ringColor: isHovered ? theme.RING_FOCUS : undefined,
            ringPadding: 1,
            ringRadius: S.radius + 1,
            cells: [
              vp.rectCell({
                offsetX: 0,
                w: c,
                h: c,
                radius: S.radius,
                fill: theme.STRUCT_ELEM_PTR_BG
              }),
              vp.rectCell({
                offsetX: c + gap,
                w: c,
                h: c,
                radius: S.radius,
                fill: theme.NODE_PTR_BG,
                text: isNextUninit ? '?' : undefined,
                textColor: isNextUninit ? theme.TEXT_MUTED : undefined,
                font: isNextUninit ? S.fonts.uninitializedValue : undefined
              })
            ]
          }),
          { bucket: 'front' }
        );

        // Node.elem -> Entry connector + dot
        canvas.addConnector(
          vp.pointerArrow({
            id: `conn:elem:${n.id}`,
            x1: nodeDotElem.x,
            y1: nodeDotElem.y,
            x2: entryX + S.cellCenter,
            y2: entryY + c,
            color: elemColor,
            lineWidth: elemColor !== theme.PTR_BLUE ? S.stroke.highlightWidth : S.stroke.normalWidth,
            head: 13,
            alpha
          }),
          { bucket: 'front' }
        );
        canvas.addDot(
          {
            id: `node:${n.id}:elemDot`,
            x: nodeDotElem.x,
            y: nodeDotElem.y,
            r: S.dotR,
            color: elemColor,
            alpha
          },
          { bucket: 'front' }
        );

        // Node.next -> next Node connector + dot (dot also shown for null pointer, matching SortedLinkedSet)
        if (!isNextUninit) {
          if (hasNextLink) {
            const tx = n.nextTipX ?? nextNode?.x;
            const ty = n.nextTipY ?? (nextNode ? nextNode.y + S.cellCenter : undefined);
            if (tx != null && ty != null) {
              const isDetour =
                (s.detourPrevId === n.id && s.detourTargetId != null) ||
                (n.detourAmount ?? (n.detourNext ? 1 : 0)) > S.stroke.detourThreshold;
              const detAmt =
                n.detourAmount !== undefined
                  ? n.detourAmount
                  : (isDetour ? 1 : 0);
              canvas.addConnector(
                vp.pointerArrow({
                  id: `conn:next:${n.id}`,
                  x1: nodeDotNext.x,
                  y1: nodeDotNext.y,
                  x2: tx,
                  y2: ty,
                  detourAmount: detAmt,
                  detourOffset: VISUAL.stroke.detourOffset,
                  detourMode: 'detour',
                  cornerRadius: S.stroke.cornerRadius,
                  color: nextColor,
                  lineWidth: nextColor !== theme.PTR_BLUE ? S.stroke.highlightWidth : S.stroke.normalWidth,
                  head: S.stroke.arrowHeadLength,
                  alpha
                }),
                { bucket: 'front' }
              );
            }
          }
          canvas.addDot(
            {
              id: `node:${n.id}:nextDot`,
              x: nodeDotNext.x,
              y: nodeDotNext.y,
              r: S.dotR,
              color: nextColor,
              alpha
            },
            { bucket: 'front' }
          );
        }

        // Level 2: Entry [keyPtr | valPtr] (borderless)
        const entryDotKey = { x: entryX + S.cellCenter, y: entryY + S.cellCenter };
        const entryDotVal = { x: entryX + c + gap + S.cellCenter, y: entryY + S.cellCenter };
        canvas.addRecord(
          vp.recordBox({
            id: entryRecId,
            entityId: entryRecId,
            x: entryX,
            y: entryY,
            w: nw,
            h: c,
            alpha,
            interactive: true,
            payload: clickPayload,
            tooltip: tooltipSpec,
            ringColor: isHovered ? theme.RING_FOCUS : undefined,
            ringPadding: 1,
            ringRadius: S.radius + 1,
            cells: [
              vp.rectCell({
                offsetX: 0,
                w: c,
                h: c,
                radius: S.radius,
                fill: theme.NODE_PTR_BG
              }),
              vp.rectCell({
                offsetX: c + gap,
                w: c,
                h: c,
                radius: S.radius,
                fill: theme.NODE_PTR_BG
              })
            ]
          }),
          { bucket: 'front' }
        );

        // Entry.key -> Key Box connector + dot
        canvas.addConnector(
          vp.pointerArrow({
            id: `conn:entryKey:${n.id}`,
            x1: entryDotKey.x,
            y1: entryDotKey.y,
            x2: keyX + keyW / 2,
            y2: keyY + c,
            color: keyColor,
            lineWidth: isKeyRead ? S.stroke.highlightWidth : S.stroke.normalWidth,
            head: 13,
            alpha
          }),
          { bucket: 'front' }
        );
        canvas.addDot(
          {
            id: `entry:${n.id}:keyDot`,
            x: entryDotKey.x,
            y: entryDotKey.y,
            r: S.dotR,
            color: keyColor,
            alpha
          },
          { bucket: 'front' }
        );

        // Entry.val -> Value Box connector + dot
        canvas.addConnector(
          vp.pointerArrow({
            id: `conn:entryVal:${n.id}`,
            x1: entryDotVal.x,
            y1: entryDotVal.y,
            x2: valX + valW / 2,
            y2: valY + c,
            color: valColor,
            lineWidth: isValRead ? S.stroke.highlightWidth : S.stroke.normalWidth,
            head: 13,
            alpha
          }),
          { bucket: 'front' }
        );
        canvas.addDot(
          {
            id: `entry:${n.id}:valDot`,
            x: entryDotVal.x,
            y: entryDotVal.y,
            r: S.dotR,
            color: valColor,
            alpha
          },
          { bucket: 'front' }
        );

        // Level 3a: Key Object Box (borderless, green AVLDictionary key cell)
        const keyFontSize = vp.valueFontSize(n.key, 24, 'compact');
        canvas.addRecord(
          vp.recordBox({
            id: keyRecId,
            entityId: keyRecId,
            x: keyX,
            y: keyY,
            w: keyW,
            h: c,
            alpha,
            interactive: true,
            payload: clickPayload,
            tooltip: tooltipSpec,
            ringColor: isHovered ? theme.RING_FOCUS : undefined,
            ringPadding: 1,
            ringRadius: S.radius + 1,
            cells: [
              vp.rectCell({
                offsetX: 0,
                w: keyW,
                h: c,
                radius: S.radius,
                fill: theme.NODE_VAL_BG,
                text: String(n.key),
                textColor: theme.VAL_TEXT,
                font: `700 ${keyFontSize}px ${S.fonts.valueFamily}`,
                maxWidth: keyW - 8
              })
            ]
          }),
          { bucket: 'front' }
        );

        // Level 3b: Value Object Box (borderless, amber AVLDictionary value cell, no quotes)
        const displayVal = String(n.val);
        canvas.addRecord(
          vp.recordBox({
            id: valRecId,
            entityId: valRecId,
            x: valX,
            y: valY,
            w: valW,
            h: c,
            alpha,
            interactive: true,
            payload: clickPayload,
            tooltip: tooltipSpec,
            ringColor: isHovered ? theme.RING_FOCUS : undefined,
            ringPadding: 1,
            ringRadius: S.radius + 1,
            cells: [
              vp.rectCell({
                offsetX: 0,
                w: valW,
                h: c,
                radius: S.radius,
                fill: theme.DICT_VAL_BG,
                text: displayVal,
                textColor: theme.DICT_VAL_TEXT,
                font: valueStringFont(displayVal),
                maxWidth: valW - 10
              })
            ]
          }),
          { bucket: 'front' }
        );

        canvas.addOverlay({
          kind: 'textLabel',
          id: `label:key:${n.id}`,
          x: keyX + keyW / 2,
          y: keyY - 7,
          text: 'key',
          align: 'center',
          baseline: 'alphabetic',
          font: `600 13px ${S.fonts.codeFamily}`,
          color: theme.TEXT_MUTED,
          alpha
        });
        canvas.addOverlay({
          kind: 'textLabel',
          id: `label:val:${n.id}`,
          x: valX + valW / 2,
          y: valY - 7,
          text: 'value',
          align: 'center',
          baseline: 'alphabetic',
          font: `600 13px ${S.fonts.codeFamily}`,
          color: theme.TEXT_MUTED,
          alpha
        });

        // Key / Value visit & read flashes
        if (n.flashKey) {
          canvas.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `fl:key:${n.id}`,
              x: keyX - 3,
              y: keyY - 3,
              w: keyW + 6,
              h: c + 6
            })
          );
        }
        if (n.flashVal) {
          canvas.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `fl:val:${n.id}`,
              x: valX - 3,
              y: valY - 3,
              w: valW + 6,
              h: c + 6
            })
          );
        }

        // New node allocation flash
        if (n.flashNew) {
          canvas.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `fl:new:${n.id}`,
              x: n.x - 3,
              y: n.y - 3,
              w: nw + 6,
              h: c + 6
            })
          );
        }

        // GC crosses on disconnected Node + Entry + Key + Value
        if (n.flashNodeCross) {
          canvas.addOverlay(
            vp.flashOverlay('cross', {
              id: `cross:node:${n.id}`,
              x: n.x,
              y: n.y,
              w: nw,
              h: c
            })
          );
        }
        if (n.flashEntryCross) {
          canvas.addOverlay(
            vp.flashOverlay('cross', {
              id: `cross:entry:${n.id}`,
              x: entryX,
              y: entryY,
              w: nw,
              h: c
            })
          );
          canvas.addOverlay(
            vp.flashOverlay('cross', {
              id: `cross:key:${n.id}`,
              x: keyX,
              y: keyY,
              w: keyW,
              h: c
            })
          );
          canvas.addOverlay(
            vp.flashOverlay('cross', {
              id: `cross:val:${n.id}`,
              x: valX,
              y: valY,
              w: valW,
              h: c
            })
          );
        }
      }

      // 2b. `newNode` local pointer variable (shown during insert allocation through GC)
      if (s.newNodeVar) {
        const nv = s.newNodeVar;
        const nvAlpha = nv.alpha ?? 1;
        const targetNode = nv.target != null ? nodeMap.get(nv.target) : null;
        const ntx = nv.tipX ?? (targetNode ? targetNode.x + nw / 2 : undefined);
        const nty = nv.tipY ?? (targetNode ? targetNode.y + c : undefined);
        const nvCol = refColor(theme, s, 'var:newNode');
        const nvBundle = vp.pointerVariable(theme, {
          id: 'ptr:newNode',
          arrowId: 'ptr:newNode:arrow',
          dotId: 'ptr:newNode:dot',
          variant: 'var',
          label: nv.label || 'newNode',
          labelPosition: 'bottom',
          labelOffsetX: c / 2,
          labelOffsetY: c + 20,
          labelBaseline: 'alphabetic',
          labelFont: S.fonts.pointerLabel,
          x: nv.x,
          y: nv.y,
          w: c,
          h: c,
          radius: S.radius,
          dotR: S.dotR,
          fill: theme.NODE_PTR_BG,
          color: nvCol,
          target: ntx != null && nty != null ? { x: ntx, y: nty } : null,
          lineWidth: nvCol !== theme.PTR_BLUE ? S.stroke.highlightWidth : S.stroke.normalWidth,
          head: S.stroke.arrowHeadLength,
          alpha: nvAlpha,
          flash: Boolean(nv.flash),
          flashId: 'fl:newNode',
          flashRadius: S.flashRadius,
          cross: Boolean(nv.cross),
          crossId: 'cross:newNode'
        });
        canvas.addBundle(nvBundle, { bucket: 'front' });
      }

      // 3. `finder` object (`previous`, `current`, `found` — aligned with SortedLinkedSet)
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

        vc.createFinderBox(theme, canvas, {
          prefix: 'finder',
          orderBucket: 'front',
          x: f.x,
          y: f.y,
          alpha: fAlpha,
          cellW: S.struct.cellW,
          cellH: S.struct.cellH,
          rowStep: S.struct.rowStep,
          rowHeight: S.struct.rowHeight,
          gap: S.struct.rowGap,
          arrowHead: S.stroke.arrowHeadLength,
          dotR: S.dotR,
          labelFont: S.fonts.structLabel,
          handleLabelFont: S.fonts.handleLabel,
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
              id: 'val:finder:found',
              label: 'found',
              kind: 'val',
              valueType: 'boolean',
              uninitialized: f.found === null,
              fill: theme.NODE_VAL_BG,
              textColor: f.found === null ? theme.TEXT_MUTED : theme.VAL_TEXT,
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

      const kindOrder = { record: 0, pointer: 1, connector: 2, dot: 3 };
      const sortLayer = arr => [...(arr || [])].sort((p, q) => kindOrder[p.kind] - kindOrder[q.kind]);
      const drawOrder = [
        ...sortLayer(canvas.orderBuckets.back),
        ...sortLayer(canvas.orderBuckets.front)
      ];

      const bounds =
        (b ? snapB?.resolved?.bounds : snapA?.resolved?.bounds) ||
        domain.SortedLinkedDictLayout.getBounds(null);

      return canvas.build({
        drawOrder,
        bounds,
        animated: hasActiveFlash(s)
      });
    }
  });

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = SortedLinkedDictSceneCompiler;
  domain.SortedLinkedDictSceneCompiler = SortedLinkedDictSceneCompiler;
})(globalThis);
