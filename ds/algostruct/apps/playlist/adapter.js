(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const playlist = (domains.playlist = domains.playlist || {});

  function hasMark(arr, key) {
    return Boolean(arr && arr.includes(key));
  }

  function resolveFirstTarget(meta, resolved, nodeMap, cellCenter) {
    if (!meta || !resolved || meta.first == null) return null;
    const fn = nodeMap.get(meta.first);
    const fa = resolved.firstAnchor || resolved.ghost?.[meta.first];
    const tgt = fn || fa;
    if (!tgt) return null;
    return {
      x: tgt.x,
      y: meta.firstBypass ? tgt.y : tgt.y + cellCenter
    };
  }

  function resolvePlayingPoints(meta, resolved, nodeMap, structX, playingY, cell, cellCenter) {
    if (!meta || !resolved || meta.playing == null) return null;
    const pn = nodeMap.get(meta.playing);
    const pa = resolved.playingAnchor || resolved.ghost?.[meta.playing];
    const tgt = pn || pa;
    if (!tgt) return null;
    const sx = structX + cellCenter;
    const playArrowY = playingY + cellCenter;
    return [
      { x: sx, y: playArrowY },
      { x: tgt.x - 30, y: playArrowY },
      { x: tgt.x, y: tgt.y + cell * 0.75 }
    ];
  }

  function resolvePrevArrowTarget(node, nodeMap, S) {
    if (!node || typeof node.prev !== 'number') return null;
    const prevNode = nodeMap.get(node.prev);
    if (!prevNode) return null;
    return {
      routed: Boolean(node.bypassPrev),
      below: node.bypassPrevBelow !== false,
      x2: prevNode.x + S.doublyNodeW,
      y2: node.bypassPrev ? prevNode.y + S.cell : prevNode.y + S.cell * 0.78
    };
  }

  function resolveNextArrowTarget(node, nodeMap, S) {
    if (!node || typeof node.next !== 'number') return null;
    const nextNode = nodeMap.get(node.next);
    if (!nextNode) return null;
    return {
      routed: Boolean(node.bypassNext),
      below: !node.bypassNextAbove,
      x2: nextNode.x,
      y2: node.bypassNext ? nextNode.y : nextNode.y + S.cell * 0.25
    };
  }

  function interpolateNodeArrow(tipA, tipB, dotAx, dotAy, dotBx, dotBy, isExplicitNullB, t, lerp, allowRetract) {
    if (tipA && tipB) {
      return {
        routed: tipB.routed,
        below: tipB.below,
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
        x2: lerp(dotAx, tipB.x2, t),
        y2: lerp(dotAy, tipB.y2, t),
        alpha: Math.min(1, t * 1.4)
      };
    }
    if (tipA && !tipB && isExplicitNullB && allowRetract && t < 0.96) {
      return {
        routed: false,
        below: true,
        x2: lerp(tipA.x2, dotBx, t),
        y2: lerp(tipA.y2, dotBy, t),
        alpha: 1
      };
    }
    return null;
  }

  const PlayListSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return playlist.DoublyLinkedListLayout.getBounds({
        bounds: { minX: -90, maxX: 820, minY: 35, maxY: 470, hasNodes: true }
      });
    },

    buildScene(ctx, semantic) {
      const S = semantic.STANDARD;
      const vp = core.visualPrimitives;
      const lerp = semantic.lerp;
      const UNINITIALIZED = core.UNINITIALIZED;
      const PLAYLIST_GEOM = playlist.PLAYLIST_GEOM;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;

      const x = PLAYLIST_GEOM.structX;
      const y = PLAYLIST_GEOM.structY;
      const h = S.struct.rowStep;
      const playingY = y + h;
      const nextOffsetX = S.cell + S.nodeGap + S.doublyValueW + S.nodeGap;
      const allowRetract =
        typeof core.shouldInterpolateNullPointerArrows === 'function'
          ? core.shouldInterpolateNullPointerArrows()
          : true;

      const isMorphing = Boolean(snapA && snapB);
      const activeSnap = isMorphing ? snapB : snapA;
      const metaA = snapA?.meta;
      const resolvedA = snapA?.resolved;
      const metaB = snapB?.meta;
      const resolvedB = snapB?.resolved;
      const activeMeta = activeSnap?.meta;
      const activeResolved = activeSnap?.resolved;

      const nodeMapA = resolvedA ? new Map(resolvedA.nodes.map(n => [n.id, n])) : new Map();
      const nodeMapB = resolvedB ? new Map(resolvedB.nodes.map(n => [n.id, n])) : new Map();

      const firstCol = semantic.resolveRefColor(theme, {
        isRed: hasMark(activeMeta?.redStruct, 'first'),
        isGreen: hasMark(activeMeta?.greenStruct, 'first'),
        isDangling: Boolean(activeMeta?.firstDangling)
      });
      const playingCol = semantic.resolveRefColor(theme, {
        isRed: hasMark(activeMeta?.redStruct, 'playing'),
        isGreen: hasMark(activeMeta?.greenStruct, 'playing'),
        isDangling: Boolean(activeMeta?.playingDangling)
      });

      const firstDotOrigin = { x: x + S.cellCenter, y: y + S.cellCenter };
      const firstTargetA = resolveFirstTarget(metaA, resolvedA, nodeMapA, S.cellCenter);
      const firstTargetB = isMorphing
        ? resolveFirstTarget(metaB, resolvedB, nodeMapB, S.cellCenter)
        : firstTargetA;

      let firstTarget = firstTargetA;
      let firstRoute = metaA?.firstBypass ? 'routed' : 'straight';
      let firstArrowAlpha = 1;
      if (isMorphing) {
        if (firstTargetA && firstTargetB) {
          firstTarget = {
            x: lerp(firstTargetA.x, firstTargetB.x, t),
            y: lerp(firstTargetA.y, firstTargetB.y, t)
          };
          firstRoute = metaB?.firstBypass ? 'routed' : 'straight';
        } else if (!firstTargetA && firstTargetB) {
          if (metaB?.firstBypass) {
            firstTarget = firstTargetB;
            firstRoute = 'routed';
          } else {
            firstTarget = {
              x: lerp(firstDotOrigin.x, firstTargetB.x, t),
              y: lerp(firstDotOrigin.y, firstTargetB.y, t)
            };
            firstRoute = 'straight';
          }
          firstArrowAlpha = Math.min(1, t * 1.4);
        } else if (firstTargetA && !firstTargetB && metaB?.first == null && allowRetract && t < 0.96) {
          firstTarget = {
            x: lerp(firstTargetA.x, firstDotOrigin.x, t),
            y: lerp(firstTargetA.y, firstDotOrigin.y, t)
          };
          firstRoute = 'straight';
        } else {
          firstTarget = null;
        }
      }

      const playingDotOrigin = { x: x + S.cellCenter, y: playingY + S.cellCenter };
      const playingPtsA = resolvePlayingPoints(metaA, resolvedA, nodeMapA, x, playingY, S.cell, S.cellCenter);
      const playingPtsB = isMorphing
        ? resolvePlayingPoints(metaB, resolvedB, nodeMapB, x, playingY, S.cell, S.cellCenter)
        : playingPtsA;

      let playingPoints = playingPtsA;
      let playingArrowAlpha = 1;
      if (isMorphing) {
        if (playingPtsA && playingPtsB && playingPtsA.length === playingPtsB.length) {
          playingPoints = playingPtsB.map((ptB, i) => ({
            x: lerp(playingPtsA[i].x, ptB.x, t),
            y: lerp(playingPtsA[i].y, ptB.y, t)
          }));
        } else if (!playingPtsA && playingPtsB) {
          playingPoints = playingPtsB;
          playingArrowAlpha = Math.min(1, t * 1.4);
        } else if (playingPtsA && !playingPtsB && metaB?.playing == null && allowRetract && t < 0.96) {
          playingPoints = playingPtsA.map(pt => ({
            x: lerp(pt.x, playingDotOrigin.x, t),
            y: lerp(pt.y, playingDotOrigin.y, t)
          }));
        } else {
          playingPoints = null;
        }
      }

      const structs = [
        {
          prefix: 'struct',
          x,
          y,
          header: {
            id: 'struct:header',
            arrowId: 'struct:header->box',
            renderAs: 'record',
            externalDot: true,
            label: 'p_playList',
            offsetX: S.struct.headerOffsetX,
            offsetY: S.struct.headerOffsetY,
            targetOffsetX: 0,
            targetOffsetY: S.struct.headerTargetOffsetY
          },
          fields: [
            {
              key: 'first',
              label: 'p_first',
              kind: 'ptr',
              externalDot: true,
              dotColor: firstCol,
              arrowId: 'struct:first',
              route: firstRoute,
              below: false,
              target: firstTarget,
              arrowAlpha: firstArrowAlpha,
              dashed: Boolean(activeMeta?.firstDangling),
              flash: activeMeta?.flashStruct === 'first',
              flashId: 'flash:struct:first'
            },
            {
              key: 'playing',
              label: 'p_playing',
              kind: 'ptr',
              externalDot: true,
              dotColor: playingCol,
              arrowId: 'struct:playing:arrow',
              points: playingPoints,
              arrowAlpha: playingArrowAlpha,
              dashed: Boolean(activeMeta?.playingDangling),
              flash: activeMeta?.flashStruct === 'playing',
              flashId: 'flash:struct:playing'
            }
          ]
        }
      ];

      if (!activeMeta || !activeResolved) {
        return { structs };
      }

      const findName = (map, id) => {
        if (id == null || id === UNINITIALIZED) return 'NULL';
        return typeof id === 'number' ? map.get(id)?.name ?? 'NULL' : 'NULL';
      };

      const linkedNodes = [];
      const customShapes = [];

      const buildFlashShapesForNode = (n, meta) => {
        if (meta.flashNode === n.id) {
          customShapes.push({
            kind: 'boxFlash',
            id: `flash:node:${n.id}`,
            x: n.x - 6,
            y: n.y - 6,
            w: S.doublyNodeW + 12,
            h: S.cell + 12
          });
        }
        if (meta.flashPrev === n.id) {
          customShapes.push({
            kind: 'flashCircle',
            id: `flash:prev:${n.id}`,
            x: n.x + S.cellCenter,
            y: n.y + S.cellCenter,
            r: S.flashRadius
          });
        }
        if (meta.flashNext === n.id) {
          customShapes.push({
            kind: 'flashCircle',
            id: `flash:next:${n.id}`,
            x: n.x + S.doublyNodeW - S.cellCenter,
            y: n.y + S.cellCenter,
            r: S.flashRadius
          });
        }
        if (meta.flashName === n.id) {
          customShapes.push({
            kind: 'flashCircle',
            id: `flash:name:${n.id}`,
            x: n.x + S.doublyNodeW / 2,
            y: n.y + S.cellCenter,
            r: S.flashRadius
          });
        }
        if (meta.flashNameBox === n.id || (meta.flashNameBoxes || []).includes(n.id)) {
          customShapes.push({
            kind: 'boxFlash',
            id: `flash:namebox:${n.id}`,
            x: n.x + S.cell + S.nodeGap - 2,
            y: n.y - 4,
            w: S.doublyValueW + 4,
            h: S.cell + 8
          });
        }
        if (meta.crossNode === n.id) {
          customShapes.push({
            kind: 'cross',
            id: `cross:node:${n.id}`,
            x: n.x,
            y: n.y,
            w: S.doublyNodeW,
            h: S.cell
          });
        }
      };

      if (!isMorphing) {
        for (const n of resolvedA.nodes) {
          const prevCol = semantic.resolveRefColor(theme, {
            isRed: hasMark(metaA.redPrev, n.id),
            isGreen: hasMark(metaA.greenPrev, n.id)
          });
          const nextCol = semantic.resolveRefColor(theme, {
            isRed: hasMark(metaA.redNext, n.id),
            isGreen: hasMark(metaA.greenNext, n.id)
          });
          const hasName = n.name !== UNINITIALIZED;
          const nameStr = hasName ? String(n.name) : '';
          const hideNameForSwap = resolvedA.swapMove && resolvedA.swapMove.ids.includes(n.id);

          linkedNodes.push({
            variant: 'doubly',
            node: n,
            cell: S.cell,
            nodeW: S.doublyNodeW,
            hoveredRecordId,
            valueType: 'string',
            isWriteElem: hasMark(metaA.redName, n.id) || hasMark(metaA.writeName, n.id),
            displayText: hasName && !hideNameForSwap ? nameStr : '',
            prevUninitialized: n.prev === UNINITIALIZED,
            nextUninitialized: n.next === UNINITIALIZED,
            prevColor: prevCol,
            nextColor: nextCol,
            prevArrow: resolvePrevArrowTarget(n, nodeMapA, S),
            nextArrow: resolveNextArrowTarget(n, nodeMapA, S),
            tooltip: hasName
              ? {
                  text: `"${n.name}" | p_prev -> ${findName(nodeMapA, n.prev)} | p_next -> ${findName(nodeMapA, n.next)}`,
                  color: theme.PTR_BLUE,
                  anchorY: n.y - 16
                }
              : null
          });

          buildFlashShapesForNode(n, metaA);
        }
      } else {
        for (const id of new Set([...nodeMapA.keys(), ...nodeMapB.keys()])) {
          const a = nodeMapA.get(id);
          const b = nodeMapB.get(id);

          if (a && b) {
            const nx = lerp(a.x, b.x, t);
            const ny = lerp(a.y, b.y, t);
            const prevCol = semantic.resolveRefColor(theme, {
              isRed: hasMark(metaB.redPrev, b.id),
              isGreen: hasMark(metaB.greenPrev, b.id)
            });
            const nextCol = semantic.resolveRefColor(theme, {
              isRed: hasMark(metaB.redNext, b.id),
              isGreen: hasMark(metaB.greenNext, b.id)
            });
            const hasName = b.name !== UNINITIALIZED;
            const nameStr = hasName ? String(b.name) : '';
            const hideNameForSwap = resolvedB.swapMove && resolvedB.swapMove.ids.includes(b.id);

            const prevUninitA = a.prev === UNINITIALIZED;
            const prevUninitB = b.prev === UNINITIALIZED;
            const nextUninitA = a.next === UNINITIALIZED;
            const nextUninitB = b.next === UNINITIALIZED;

            const prevDotAlpha =
              prevUninitA && !prevUninitB
                ? Math.min(1, t * 1.6)
                : !prevUninitA && prevUninitB
                  ? t < 0.85
                    ? Math.max(0, 1 - t * 1.4)
                    : 0
                  : 1;
            const nextDotAlpha =
              nextUninitA && !nextUninitB
                ? Math.min(1, t * 1.6)
                : !nextUninitA && nextUninitB
                  ? t < 0.85
                    ? Math.max(0, 1 - t * 1.4)
                    : 0
                  : 1;

            const prevArrow = interpolateNodeArrow(
              resolvePrevArrowTarget(a, nodeMapA, S),
              resolvePrevArrowTarget(b, nodeMapB, S),
              a.x + S.cellCenter,
              a.y + S.cellCenter,
              b.x + S.cellCenter,
              b.y + S.cellCenter,
              b.prev === null,
              t,
              lerp,
              allowRetract
            );
            const nextArrow = interpolateNodeArrow(
              resolveNextArrowTarget(a, nodeMapA, S),
              resolveNextArrowTarget(b, nodeMapB, S),
              a.x + nextOffsetX + S.cellCenter,
              a.y + S.cellCenter,
              b.x + nextOffsetX + S.cellCenter,
              b.y + S.cellCenter,
              b.next === null,
              t,
              lerp,
              allowRetract
            );

            const interpolatedNode = { ...b, x: nx, y: ny };
            linkedNodes.push({
              variant: 'doubly',
              node: interpolatedNode,
              cell: S.cell,
              nodeW: S.doublyNodeW,
              hoveredRecordId,
              valueType: 'string',
              isWriteElem: hasMark(metaB.redName, b.id) || hasMark(metaB.writeName, b.id),
              displayText: hasName && !hideNameForSwap ? nameStr : '',
              prevUninitialized: prevDotAlpha <= 0.01 ? true : prevUninitB && prevDotAlpha <= 0.01,
              nextUninitialized: nextDotAlpha <= 0.01 ? true : nextUninitB && nextDotAlpha <= 0.01,
              prevDotAlpha,
              nextDotAlpha,
              prevColor: prevCol,
              nextColor: nextCol,
              prevArrow,
              nextArrow,
              alpha: 1,
              tooltip: hasName
                ? {
                    text: `"${b.name}" | p_prev -> ${findName(nodeMapB, b.prev)} | p_next -> ${findName(nodeMapB, b.next)}`,
                    color: theme.PTR_BLUE,
                    anchorY: ny - 16
                  }
                : null
            });

            buildFlashShapesForNode(interpolatedNode, metaB);
          } else if (b) {
            const alpha = Math.min(1, t * 1.6);
            const prevCol = semantic.resolveRefColor(theme, {
              isRed: hasMark(metaB.redPrev, b.id),
              isGreen: hasMark(metaB.greenPrev, b.id)
            });
            const nextCol = semantic.resolveRefColor(theme, {
              isRed: hasMark(metaB.redNext, b.id),
              isGreen: hasMark(metaB.greenNext, b.id)
            });
            const hasName = b.name !== UNINITIALIZED;
            const nameStr = hasName ? String(b.name) : '';
            const hideNameForSwap = resolvedB.swapMove && resolvedB.swapMove.ids.includes(b.id);

            linkedNodes.push({
              variant: 'doubly',
              node: b,
              cell: S.cell,
              nodeW: S.doublyNodeW,
              hoveredRecordId,
              valueType: 'string',
              isWriteElem: hasMark(metaB.redName, b.id) || hasMark(metaB.writeName, b.id),
              displayText: hasName && !hideNameForSwap ? nameStr : '',
              prevUninitialized: b.prev === UNINITIALIZED,
              nextUninitialized: b.next === UNINITIALIZED,
              prevColor: prevCol,
              nextColor: nextCol,
              prevArrow: resolvePrevArrowTarget(b, nodeMapB, S),
              nextArrow: resolveNextArrowTarget(b, nodeMapB, S),
              alpha,
              tooltip: null
            });

            buildFlashShapesForNode(b, metaB);
          } else if (a && t < 0.85) {
            const alpha = Math.max(0, 1 - t * 1.15);
            const prevCol = semantic.resolveRefColor(theme, {
              isRed: hasMark(metaA.redPrev, a.id),
              isGreen: hasMark(metaA.greenPrev, a.id)
            });
            const nextCol = semantic.resolveRefColor(theme, {
              isRed: hasMark(metaA.redNext, a.id),
              isGreen: hasMark(metaA.greenNext, a.id)
            });
            const hasName = a.name !== UNINITIALIZED;
            const nameStr = hasName ? String(a.name) : '';

            linkedNodes.push({
              variant: 'doubly',
              node: a,
              cell: S.cell,
              nodeW: S.doublyNodeW,
              hoveredRecordId,
              valueType: 'string',
              isWriteElem: hasMark(metaA.redName, a.id) || hasMark(metaA.writeName, a.id),
              displayText: hasName ? nameStr : '',
              prevUninitialized: a.prev === UNINITIALIZED,
              nextUninitialized: a.next === UNINITIALIZED,
              prevColor: prevCol,
              nextColor: nextCol,
              prevArrow: resolvePrevArrowTarget(a, nodeMapA, S),
              nextArrow: resolveNextArrowTarget(a, nodeMapA, S),
              alpha,
              tooltip: null
            });
          }
        }
      }

      const resolvePtrTargetInfo = (p, resolved, nodeMap) => {
        const isUninit = p.target === UNINITIALIZED;
        const targetId = typeof p.target === 'number' ? p.target : null;
        const targetNode = !isUninit && targetId !== null ? nodeMap.get(targetId) : null;
        const ghostNode = !isUninit && targetId !== null ? resolved.ghost?.[targetId] : null;
        const isDangling = !isUninit && targetId !== null && !targetNode && Boolean(ghostNode);
        const tgt = targetNode || ghostNode;
        return {
          isUninit,
          isDangling,
          tip: tgt ? { x: tgt.x, y: tgt.y } : null
        };
      };

      const variables = [];
      if (!isMorphing) {
        for (const p of resolvedA.ptrs || []) {
          const info = resolvePtrTargetInfo(p, resolvedA, nodeMapA);
          const col = semantic.resolveRefColor(theme, {
            isRed: hasMark(metaA.redPtrs, p.label),
            isGreen: hasMark(metaA.greenPtrs, p.label),
            isDangling: info.isDangling
          });
          variables.push({
            id: `ptr:${p.label}`,
            arrowId: `ptr:${p.label}`,
            dotId: `dot:ptr:${p.label}`,
            externalDot: true,
            label: p.label,
            labelPosition: 'top',
            x: p.x,
            y: p.y,
            state: info.isUninit ? 'uninitialized' : 'active',
            color: col,
            isDangling: info.isDangling,
            dashed: info.isDangling,
            target: info.tip,
            flash: Boolean((metaA.flashPtrs || []).includes(p.label)),
            flashId: `flash:ptr:${p.label}`,
            cross: Boolean((metaA.crossPtrs || []).includes(p.label)),
            crossId: `cross:ptr:${p.label}`
          });
        }
      } else {
        const ptrMapA = new Map((resolvedA?.ptrs || []).map(p => [p.label, p]));
        const ptrMapB = new Map((resolvedB?.ptrs || []).map(p => [p.label, p]));

        for (const label of new Set([...ptrMapA.keys(), ...ptrMapB.keys()])) {
          const pa = ptrMapA.get(label);
          const pb = ptrMapB.get(label);

          if (pa && pb) {
            const infoA = resolvePtrTargetInfo(pa, resolvedA, nodeMapA);
            const infoB = resolvePtrTargetInfo(pb, resolvedB, nodeMapB);
            const col = semantic.resolveRefColor(theme, {
              isRed: hasMark(metaB.redPtrs, pb.label),
              isGreen: hasMark(metaB.greenPtrs, pb.label),
              isDangling: infoB.isDangling
            });

            const dotA = { x: pa.x + S.cellCenter, y: pa.y + S.cellCenter };
            const dotB = { x: pb.x + S.cellCenter, y: pb.y + S.cellCenter };
            const px = lerp(pa.x, pb.x, t);
            const py = lerp(pa.y, pb.y, t);

            let tip = null;
            if (infoA.tip && infoB.tip) {
              tip = {
                x: lerp(infoA.tip.x, infoB.tip.x, t),
                y: lerp(infoA.tip.y, infoB.tip.y, t)
              };
            } else if (!infoA.tip && infoB.tip) {
              tip = {
                x: lerp(dotA.x, infoB.tip.x, t),
                y: lerp(dotA.y, infoB.tip.y, t)
              };
            } else if (infoA.tip && !infoB.tip && pb.target == null && allowRetract && t < 0.96) {
              tip = {
                x: lerp(infoA.tip.x, dotB.x, t),
                y: lerp(infoA.tip.y, dotB.y, t)
              };
            }

            let dotAlpha = 1;
            if (infoA.isUninit && !infoB.isUninit) {
              dotAlpha = Math.min(1, t * 1.6);
            } else if (!infoA.isUninit && infoB.isUninit) {
              dotAlpha = t < 0.85 ? Math.max(0, 1 - t * 1.4) : 0;
            }

            variables.push({
              id: `ptr:${pb.label}`,
              arrowId: `ptr:${pb.label}`,
              dotId: `dot:ptr:${pb.label}`,
              externalDot: true,
              label: pb.label,
              labelPosition: 'top',
              x: px,
              y: py,
              state: infoB.isUninit && dotAlpha <= 0.01 ? 'uninitialized' : 'active',
              dotAlpha,
              color: col,
              isDangling: infoB.isDangling,
              dashed: infoB.isDangling,
              target: tip,
              alpha: 1,
              flash: Boolean((metaB.flashPtrs || []).includes(pb.label)),
              flashId: `flash:ptr:${pb.label}`,
              cross: Boolean((metaB.crossPtrs || []).includes(pb.label)),
              crossId: `cross:ptr:${pb.label}`
            });
          } else if (pb) {
            const infoB = resolvePtrTargetInfo(pb, resolvedB, nodeMapB);
            const col = semantic.resolveRefColor(theme, {
              isRed: hasMark(metaB.redPtrs, pb.label),
              isGreen: hasMark(metaB.greenPtrs, pb.label),
              isDangling: infoB.isDangling
            });
            const alpha = Math.min(1, t * 1.6);
            const dotB = { x: pb.x + S.cellCenter, y: pb.y + S.cellCenter };
            const tip = infoB.tip
              ? { x: lerp(dotB.x, infoB.tip.x, t), y: lerp(dotB.y, infoB.tip.y, t) }
              : null;

            variables.push({
              id: `ptr:${pb.label}`,
              arrowId: `ptr:${pb.label}`,
              dotId: `dot:ptr:${pb.label}`,
              externalDot: true,
              label: pb.label,
              labelPosition: 'top',
              x: pb.x,
              y: pb.y,
              state: infoB.isUninit ? 'uninitialized' : 'active',
              color: col,
              isDangling: infoB.isDangling,
              dashed: infoB.isDangling,
              target: tip,
              alpha,
              flash: Boolean((metaB.flashPtrs || []).includes(pb.label)),
              flashId: `flash:ptr:${pb.label}`,
              cross: Boolean((metaB.crossPtrs || []).includes(pb.label)),
              crossId: `cross:ptr:${pb.label}`
            });
          } else if (pa && t < 0.85) {
            const infoA = resolvePtrTargetInfo(pa, resolvedA, nodeMapA);
            const col = semantic.resolveRefColor(theme, {
              isRed: hasMark(metaA.redPtrs, pa.label),
              isGreen: hasMark(metaA.greenPtrs, pa.label),
              isDangling: infoA.isDangling
            });
            const alpha = Math.max(0, 1 - t * 1.4);

            variables.push({
              id: `ptr:${pa.label}`,
              arrowId: `ptr:${pa.label}`,
              dotId: `dot:ptr:${pa.label}`,
              externalDot: true,
              label: pa.label,
              labelPosition: 'top',
              x: pa.x,
              y: pa.y,
              state: infoA.isUninit ? 'uninitialized' : 'active',
              color: col,
              isDangling: infoA.isDangling,
              dashed: infoA.isDangling,
              target: infoA.tip,
              alpha
            });
          }
        }
      }

      const stringFontSize = value => {
        const len = String(value ?? '').length;
        if (len > 18) return 14;
        if (len > 13) return 17;
        return 20;
      };

      const floatingTexts = [];
      if (activeResolved.swapMove) {
        const m = activeResolved.swapMove;
        const prog = isMorphing ? t : 1;
        floatingTexts.push(
          {
            id: 'swap:a',
            x1: m.x1,
            y1: m.y,
            x2: m.x2,
            y2: m.y,
            progress: prog,
            text: m.a,
            font: `700 ${stringFontSize(m.a)}px ${S.fonts.valueFamily}`,
            color: theme.WARM_CELL_TEXT
          },
          {
            id: 'swap:b',
            x1: m.x2,
            y1: m.y,
            x2: m.x1,
            y2: m.y,
            progress: prog,
            text: m.b,
            font: `700 ${stringFontSize(m.b)}px ${S.fonts.valueFamily}`,
            color: theme.WARM_CELL_TEXT
          }
        );
      }

      return {
        structs,
        linkedNodes,
        variables,
        customShapes,
        floatingTexts,
        bounds: isMorphing
          ? core.mergeBounds(resolvedA.bounds, resolvedB.bounds)
          : resolvedA.bounds
      };
    }
  });

  playlist.PlayListSceneCompiler = PlayListSceneCompiler;
})(globalThis);
