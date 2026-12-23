(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechainingbag = domains.separatechainingbag || {});

  const easeInOut = core.easeInOut;
  const lerp = core.lerp;

  // With arrayPitch = 90 and Entry right overhang = 65 vs next col Node left = 78,
  // there is a clear 13px channel between column i-1 and column i.
  // Placing the iterator gutter at -19 centers it cleanly inside that channel.
  function computeGutterSpec() {
    return { sign: -1, gutterOffset: 19, head: 8, cornerRadius: 5 };
  }

  function isChainGroupHovered(hoveredRecordId, recPrefix, node) {
    if (!hoveredRecordId || !recPrefix) return false;
    return (
      hoveredRecordId === `${recPrefix}:node:${node.id}` ||
      hoveredRecordId === `${recPrefix}:entry:${node.entryId}` ||
      hoveredRecordId === `${recPrefix}:elem:${node.entryId}`
    );
  }

  function emitBagChainNode(theme, canvas, L, S, opts) {
    const vp = core.visualPrimitives;
    const {
      recPrefix,
      node,
      spineX,
      y,
      alpha = 1,
      interactive = false,
      hoveredRecordId = null,
      payload,
      tooltip,
      nextBg = theme.NODE_PTR_BG,
      nextFg = theme.PTR_BLUE,
      nextBorder,
      nextBorderWidth,
      elemPtrBg = theme.STRUCT_ELEM_PTR_BG,
      elemPtrFg = theme.PTR_BLUE,
      elemPtrBorder,
      elemPtrBorderWidth,
      entryPtrBg = theme.NODE_PTR_BG,
      entryDotColor = theme.PTR_BLUE,
      entryPtrBorder,
      entryPtrBorderWidth,
      countBg = theme.NODE_VAL_BG,
      countTextColor = theme.VAL_TEXT,
      countBorder,
      countBorderWidth,
      elemBg = theme.NODE_VAL_BG,
      elemTextColor = theme.VAL_TEXT,
      elemBorder,
      elemBorderWidth
    } = opts;

    const nodeLeft = spineX - L.nodePtrW / 2;
    const elemPtrOffsetX = L.nodePtrW + L.nodeCellGap;
    const nodeElemDotX = spineX + L.nodeElemDotOffsetX;

    const entryLeft = spineX + L.entryLeftOffsetX;
    const entryTopY = y + L.entryOffsetY;
    const entryMidY = entryTopY + L.entryH / 2;
    const countOffsetX = L.entryPtrW + L.entryCellGap;
    const countX = entryLeft + countOffsetX;

    const elemDotX = spineX + L.elemDotOffsetX;
    const elemX = spineX + L.elemLeftOffsetX;
    const elemY = y + L.elemOffsetY;

    const nodeRadius = Math.min(S.radius, 6);
    const elemStr = String(node.elem ?? '');
    const countStr = String(node.count ?? 1);
    const elemFont = `700 ${vp.valueFontSize(elemStr, 18, 'compact')}px ${vp.FONT_VALUE}`;
    const countFont = `700 ${vp.valueFontSize(countStr, 15, 'compact')}px ${vp.FONT_VALUE}`;
    const isHovered = interactive && isChainGroupHovered(hoveredRecordId, recPrefix, node);
    const ringColor = isHovered ? theme.RING_FOCUS : null;

    // 1. Chain Node<Entry<T>> [next* | elem*]
    canvas.addRecord(
      vp.recordBox({
        id: `${recPrefix}:node:${node.id}`,
        interactive: Boolean(interactive),
        payload,
        tooltip,
        ringColor,
        ringRadius: nodeRadius + 2,
        x: nodeLeft,
        y,
        w: L.nodeWidth,
        h: L.nodeH,
        alpha,
        cells: [
          vp.pointerCell(theme, {
            offsetX: 0,
            offsetY: 0,
            w: L.nodePtrW,
            h: L.nodeH,
            radius: nodeRadius,
            fill: nextBg,
            stroke: nextBorder,
            lineWidth: nextBorderWidth,
            insetStroke: Boolean(nextBorder),
            dotColor: nextFg,
            dotR: L.dotR
          }),
          vp.pointerCell(theme, {
            offsetX: elemPtrOffsetX,
            offsetY: 0,
            w: L.nodeElemPtrW,
            h: L.nodeH,
            radius: nodeRadius,
            fill: elemPtrBg,
            stroke: elemPtrBorder,
            lineWidth: elemPtrBorderWidth,
            insetStroke: Boolean(elemPtrBorder),
            dotColor: elemPtrFg,
            dotR: L.dotR
          })
        ]
      })
    );

    // 2. Node.elem* -> Entry<T> vertical pointer arrow
    canvas.addConnector(
      vp.pointerArrow({
        id: `${recPrefix}:node-elem-arrow:${node.id}`,
        x1: nodeElemDotX,
        y1: y + L.nodeH / 2,
        x2: nodeElemDotX,
        y2: entryTopY,
        color: elemPtrFg,
        lineWidth: S.stroke.normalWidth,
        head: L.entryArrowHead,
        alpha
      })
    );

    // 3. Entry<T> [elem* (purple, borderless) | count]
    canvas.addRecord(
      vp.recordBox({
        id: `${recPrefix}:entry:${node.entryId}`,
        x: entryLeft,
        y: entryTopY,
        w: L.entryW,
        h: L.entryH,
        alpha,
        interactive: Boolean(interactive),
        payload,
        tooltip,
        ringColor,
        ringRadius: nodeRadius + 2,
        cells: [
          vp.pointerCell(theme, {
            offsetX: 0,
            offsetY: 0,
            w: L.entryPtrW,
            h: L.entryH,
            radius: nodeRadius,
            fill: entryPtrBg,
            stroke: entryPtrBorder,
            lineWidth: entryPtrBorderWidth,
            insetStroke: Boolean(entryPtrBorder),
            dotColor: entryDotColor,
            dotR: L.dotR
          }),
          vp.valueCell(theme, {
            offsetX: countOffsetX,
            offsetY: 0,
            w: L.entryCountW,
            h: L.entryH,
            radius: nodeRadius,
            fill: countBg,
            stroke: countBorder,
            lineWidth: countBorderWidth,
            insetStroke: Boolean(countBorder),
            value: countStr,
            valueType: 'int',
            textColor: countTextColor,
            font: countFont
          })
        ]
      })
    );

    // 4. Entry.elem* -> Element vertical pointer arrow
    canvas.addConnector(
      vp.pointerArrow({
        id: `${recPrefix}:elem-arrow:${node.entryId}`,
        x1: elemDotX,
        y1: entryMidY,
        x2: elemDotX,
        y2: elemY,
        color: entryDotColor,
        lineWidth: S.stroke.normalWidth,
        head: L.entryArrowHead,
        alpha
      })
    );

    // 5. Element box
    canvas.addRecord(
      vp.recordBox({
        id: `${recPrefix}:elem:${node.entryId}`,
        x: elemX,
        y: elemY,
        w: L.elemBoxW,
        h: L.elemBoxH,
        alpha,
        interactive: Boolean(interactive),
        payload,
        tooltip,
        ringColor,
        ringRadius: S.radius + 2,
        cells: [
          vp.rectCell({
            offsetX: 0,
            offsetY: 0,
            w: L.elemBoxW,
            h: L.elemBoxH,
            radius: S.radius,
            fill: elemBg,
            stroke: elemBorder,
            lineWidth: elemBorderWidth,
            insetStroke: Boolean(elemBorder),
            text: elemStr,
            textColor: elemTextColor,
            font: elemFont,
            maxWidth: L.elemBoxW - 6
          })
        ]
      })
    );

    return { countX, entryTopY, elemX, elemY };
  }

  function resolveFocusCol(meta) {
    if (!meta || meta.rehashMode || meta.isCleanup) return null;
    if (meta.iterator) {
      return meta.iterator.current ? meta.iterator.current.col : null;
    }
    if (meta.targetIndex !== undefined && meta.targetIndex !== null) {
      return meta.targetIndex;
    }
    return null;
  }

  const SeparateChainingBagSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return domain.SeparateChainingBagLayout.getBounds(null);
    },

    buildScene({ snapA, snapB, rawMorphProgress, theme, hoveredRecordId }) {
      const S = core.VISUAL_STANDARD;
      const L = domain.SeparateChainingBagLayout.VISUAL;
      const arrayWidth = domain.SeparateChainingBagLayout.arrayWidth;
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const canvas = vp.createSceneCanvas({ trackOrder: true });

      if (!snapA) {
        return canvas.build({
          bounds: domain.SeparateChainingBagLayout.getBounds(null)
        });
      }

      const snap = (snapB || snapA).resolved.scene;
      const data = snap.tableData;
      const meta = snap.meta || {};
      const t = snapB ? rawMorphProgress : 1;
      const isAnimating = Boolean(snapB);

      const interpolateNull = typeof core.shouldInterpolateNullPointerArrows === 'function'
        ? core.shouldInterpolateNullPointerArrows()
        : true;

      const hashHelper = new domain.SeparateChainingHashBag(data.capacity, data.maxLoadFactor);

      const prevMeta = snapB ? (snapA.resolved.scene.meta || {}) : {};
      const prevIter = prevMeta.iterator || null;
      const nextIter = meta.iterator || null;
      const DIM_CHAIN_ALPHA = 0.22;
      const pFocusCol = resolveFocusCol(prevMeta);
      const nFocusCol = resolveFocusCol(meta);

      function getChainAlpha(col) {
        if (pFocusCol === null && nFocusCol === null) return 1;
        if (!isAnimating) {
          return nFocusCol === null || col === nFocusCol ? 1 : DIM_CHAIN_ALPHA;
        }
        const fromAlpha = pFocusCol === null || col === pFocusCol ? 1 : DIM_CHAIN_ALPHA;
        const toAlpha = nFocusCol === null || col === nFocusCol ? 1 : DIM_CHAIN_ALPHA;
        return lerp(fromAlpha, toAlpha, easeInOut(t));
      }

      function compileArrayAndLists(x, y, arrayData, arrayMeta, prefix, interactiveNodes) {
        const size = L.arrayCellSize;
        const dotOffset = S.cellCenter;
        const listStartY = y + size + L.bucketToNodeGap;
        const bucketMetaByIndex = new Map();
        const bucketCells = [];
        const applyChainDim = prefix === 'main';

        for (let i = 0; i < arrayData.capacity; i++) {
          const cx = x + i * L.arrayPitch;
          const cy = y;
          const dotX = cx + dotOffset;
          const dotY = cy + dotOffset;
          const list = arrayData.table[i] || [];
          const isMiss = arrayMeta.missIndex === i && !arrayMeta.isCleanup;

          let arrowTipX;
          let arrowTipY;
          let arrowId = `${prefix}:bucket:${i}:head`;
          let arrowAlpha = 1;

          if (list.length > 0) {
            let arrowEndY = listStartY;
            const isDeletingHead =
              list.length === 1 &&
              isAnimating &&
              arrayMeta.animation === 'slideUp' &&
              arrayMeta.animationCol === i &&
              arrayMeta.animationDepth === 0;
            let showHeadArrow = true;

            if (isDeletingHead) {
              if (interpolateNull && t < 0.96) {
                arrowEndY = listStartY + (dotY - listStartY) * t;
              } else {
                showHeadArrow = false;
              }
            } else if (arrayMeta.rehashOldSlideCol === i) {
              const p = Math.min(t / 0.45, 1);
              arrowEndY = listStartY + (1 - easeInOut(p)) * L.nodeVerticalStep;
            } else if (arrayMeta.rehashNewSlideCol === i) {
              const p = Math.min(t / 0.72, 1);
              const headY = listStartY + easeInOut(p) * L.nodeVerticalStep;
              if (t < 0.72) {
                arrowEndY = headY;
              } else {
                const blend = (t - 0.72) / 0.28;
                arrowEndY = headY * (1 - blend) + listStartY * blend;
              }
            }

            if (showHeadArrow) {
              arrowTipX = dotX;
              arrowTipY = arrowEndY;
            }
          } else if (arrayMeta.rehashNewSlideCol === i && t > 0.72) {
            arrowTipX = dotX;
            arrowTipY = listStartY;
            arrowId = `${prefix}:bucket:${i}:headFade`;
            arrowAlpha = Math.min(1, (t - 0.72) / 0.28);
          }

          const chainAlpha = applyChainDim ? getChainAlpha(i) : 1;
          bucketMetaByIndex.set(i, {
            isMiss,
            arrowId,
            arrowAlpha: arrowAlpha * chainAlpha
          });

          bucketCells.push({
            id: i,
            i,
            v: '?',
            x: cx,
            y: cy,
            arrowTipX,
            arrowTipY
          });
        }

        vc.createObjectArray(theme, canvas, {
          idPrefix: `${prefix}:bucket`,
          cellW: size,
          cellCenter: dotOffset,
          radius: S.radius,
          dotR: S.dotR,
          indexLabelGap: 12,
          indexFont: S.fonts.indexLabel,
          arrowHead: L.nodeArrowHead,
          normalLineWidth: S.stroke.normalWidth,
          cells: bucketCells,
          resolveCell(cell) {
            const info = bucketMetaByIndex.get(cell.i) || {};
            return {
              hasReferencedValue: false,
              hasUnreachableValue: false,
              fill: info.isMiss ? theme.MISS_CELL_BG : theme.NODE_PTR_BG,
              dotColor: info.isMiss ? theme.TEXT_ON_SOLID : theme.PTR_BLUE,
              arrowColor: theme.PTR_BLUE,
              arrowWidth: S.stroke.normalWidth,
              arrowId: info.arrowId,
              arrowAlpha: info.arrowAlpha,
              drawInlineArrow: false,
              canInteract: false
            };
          }
        });

        for (let i = 0; i < arrayData.capacity; i++) {
          const cx = x + i * L.arrayPitch;
          const dotX = cx + dotOffset;
          const list = arrayData.table[i] || [];
          const chainAlpha = applyChainDim ? getChainAlpha(i) : 1;

          if (list.length > 0) {
            const getVisualProps = k => {
              let ny = listStartY + k * L.nodeVerticalStep;
              let alpha = 1;
              if (arrayMeta.rehashOldSlideCol === i) {
                const p = Math.min(t / 0.45, 1);
                ny = listStartY + (k + 1 - easeInOut(p)) * L.nodeVerticalStep;
              } else if (arrayMeta.rehashNewSlideCol === i) {
                const p = Math.min(t / 0.72, 1);
                ny = listStartY + (k + easeInOut(p)) * L.nodeVerticalStep;
              } else if (isAnimating && arrayMeta.animationCol === i) {
                if (arrayMeta.animation === 'slideDown') {
                  const splitTime = 0.65;
                  if (k === 0) {
                    ny = listStartY;
                    alpha = t < splitTime ? 0 : (t - splitTime) / (1 - splitTime);
                  } else {
                    const slideProgress = Math.min(t / splitTime, 1);
                    ny = listStartY + (k - 1 + slideProgress) * L.nodeVerticalStep;
                  }
                } else if (arrayMeta.animation === 'slideUp') {
                  if (k === arrayMeta.animationDepth) {
                    alpha = 1 - t;
                  } else if (k > arrayMeta.animationDepth) {
                    ny = listStartY + (k - t) * L.nodeVerticalStep;
                  }
                }
              }
              return { y: ny, alpha };
            };

            for (let k = 0; k < list.length; k++) {
              const node = list[k];
              const props = getVisualProps(k);
              if (props.alpha <= 0.01) continue;

              let elemBg = theme.NODE_VAL_BG;
              let elemTextColor = theme.VAL_TEXT;
              let elemBorder;
              let elemBorderWidth;

              let countBg = theme.NODE_VAL_BG;
              let countTextColor = theme.VAL_TEXT;
              let countBorder;
              let countBorderWidth;

              let nextBg = theme.NODE_PTR_BG;
              let nextFg = theme.PTR_BLUE;
              let nextBorder;
              let nextBorderWidth;

              if (
                !arrayMeta.isCleanup &&
                arrayMeta.highlightNode &&
                arrayMeta.highlightNode.col === i &&
                arrayMeta.highlightNode.depth === k
              ) {
                const type = arrayMeta.highlightNode.type;
                if (type === 'HIT') {
                  elemBg = theme.FOUND;
                  elemTextColor = theme.FOUND_TEXT;
                  countBg = theme.FOUND;
                  countTextColor = theme.FOUND_TEXT;
                } else if (type === 'INCREMENT') {
                  elemBg = theme.FOUND;
                  elemTextColor = theme.FOUND_TEXT;
                  countBg = theme.NEW;
                  countTextColor = theme.TEXT_ON_SOLID;
                } else if (type === 'DECREMENT') {
                  countBg = theme.DELETE;
                  countTextColor = theme.TEXT_ON_SOLID;
                } else if (type === 'EXAMINE') {
                  elemBg = theme.CHECK;
                  elemTextColor = theme.CHECK_TEXT;
                } else if (type === 'MISS_PTR') {
                  nextBg = theme.MISS_CELL_BG;
                  nextFg = theme.TEXT_ON_SOLID;
                }
              }

              const details = interactiveNodes ? hashHelper.hashDetails(node.elem, arrayData.capacity) : null;
              const nodeAlpha = props.alpha * chainAlpha;

              const boxes = emitBagChainNode(theme, canvas, L, S, {
                recPrefix: prefix,
                node,
                spineX: dotX,
                y: props.y,
                alpha: nodeAlpha,
                interactive: interactiveNodes,
                hoveredRecordId: interactiveNodes ? hoveredRecordId : null,
                payload: interactiveNodes ? { ...node, bucket: i, depth: k, desc: details.desc } : undefined,
                tooltip: interactiveNodes
                  ? {
                      text: `'${node.elem}' (×${node.count}) · ${details.desc} · depth ${k}`,
                      color: theme.PTR_BLUE,
                      anchorY: props.y
                    }
                  : undefined,
                nextBg,
                nextFg,
                nextBorder,
                nextBorderWidth,
                countBg,
                countTextColor,
                countBorder,
                countBorderWidth,
                elemBg,
                elemTextColor,
                elemBorder,
                elemBorderWidth
              });

              if (!arrayMeta.isCleanup && arrayMeta.flashCountId === node.entryId) {
                canvas.addOverlay(
                  vp.flashOverlay('boxFlash', {
                    id: `${prefix}:flash:count:${node.entryId}`,
                    x: boxes.countX - 3,
                    y: boxes.entryTopY - 3,
                    w: L.entryCountW + 6,
                    h: L.entryH + 6,
                    alpha: nodeAlpha
                  })
                );
              }

              if (k < list.length - 1) {
                const nextProps = getVisualProps(k + 1);
                const ptrCenterY = props.y + L.nodeH / 2;
                let linkAlpha = Math.min(props.alpha, nextProps.alpha) * chainAlpha;
                let targetY = nextProps.y;
                const isDeletingLastNode =
                  isAnimating &&
                  arrayMeta.animation === 'slideUp' &&
                  arrayMeta.animationCol === i &&
                  arrayMeta.animationDepth === list.length - 1 &&
                  k === list.length - 2;

                if (isDeletingLastNode) {
                  if (interpolateNull && t < 0.96) {
                    targetY = nextProps.y + (ptrCenterY - nextProps.y) * t;
                    linkAlpha = props.alpha * chainAlpha;
                  } else {
                    linkAlpha = 0;
                  }
                } else if (
                  isAnimating &&
                  arrayMeta.animation === 'slideUp' &&
                  k === arrayMeta.animationDepth - 1 &&
                  k + 2 < list.length
                ) {
                  targetY = getVisualProps(k + 2).y;
                  linkAlpha = chainAlpha;
                }

                if (linkAlpha > 0.05) {
                  canvas.addConnector(
                    vp.pointerArrow({
                      id: `${prefix}:link:${node.id}`,
                      x1: dotX,
                      y1: ptrCenterY,
                      x2: dotX,
                      y2: targetY,
                      color: theme.PTR_BLUE,
                      lineWidth: S.stroke.normalWidth,
                      head: L.nodeArrowHead,
                      alpha: linkAlpha
                    })
                  );
                }
              }
            }
          }

          if (arrayMeta.targetIndex === i && !arrayMeta.isCleanup) {
            canvas.addConnector(
              vp.pointerArrow({
                id: `${prefix}:target:${i}`,
                x1: dotX,
                y1: y - 72,
                x2: dotX,
                y2: y - 28,
                color: theme.VISIT,
                lineWidth: S.stroke.normalWidth,
                head: S.stroke.arrowHeadLength
              })
            );
          }
        }
      }

      if (meta.rehashMode) {
        const oldW = arrayWidth(meta.oldCapacity);
        const newW = arrayWidth(data.capacity);
        const startX = -(oldW + L.rehashGap + newW) / 2;
        const baseY = L.baseY + 90;
        const oldTableX = startX;
        const newTableX = startX + oldW + L.rehashGap;

        canvas.addOverlay(
          vp.textLabel({
            id: 'label:oldTable',
            text: 'Old Table',
            x: oldTableX + oldW / 2,
            y: baseY - 46,
            font: S.fonts.sceneLabel,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'alphabetic'
          })
        );

        const filteredOldTable = (meta.oldTable || []).map(list =>
          list.filter(
            item => !meta.processedIds.includes(item.id) && (meta.flyingNode ? meta.flyingNode.id !== item.id : true)
          )
        );
        const oldMeta = meta.phase === 'FLYING' && meta.flyingNode
          ? { isCleanup: true, rehashOldSlideCol: meta.flyingNode.fromIdx }
          : { isCleanup: true };
        compileArrayAndLists(oldTableX, baseY, { capacity: meta.oldCapacity, table: filteredOldTable }, oldMeta, 'old', false);

        const arrowX1 = oldTableX + oldW + 24;
        const arrowX2 = newTableX - 24;
        canvas.addConnector(
          vp.pointerArrow({
            id: 'rehash:arrow',
            x1: arrowX1,
            y1: baseY + S.cellCenter,
            x2: arrowX2,
            y2: baseY + S.cellCenter,
            color: theme.TEXT_MUTED,
            lineWidth: S.stroke.normalWidth,
            head: S.stroke.arrowHeadLength
          })
        );

        canvas.addOverlay(
          vp.textLabel({
            id: 'label:rehashing',
            text: 'Rehashing',
            x: (arrowX1 + arrowX2) / 2,
            y: baseY + S.cellCenter - 14,
            font: S.fonts.callout,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'alphabetic'
          })
        );

        canvas.addOverlay(
          vp.textLabel({
            id: 'label:newTable',
            text: 'New Table',
            x: newTableX + newW / 2,
            y: baseY - 46,
            font: S.fonts.sceneLabel,
            color: theme.POSITIVE_LABEL,
            align: 'center',
            baseline: 'alphabetic'
          })
        );

        let newDataForDraw = data;
        let newMeta = { isCleanup: true };
        if (meta.phase === 'FLYING' && meta.flyingNode) {
          newDataForDraw = {
            ...data,
            table: data.table.map(list => list.filter(n => n.id !== meta.flyingNode.id))
          };
          newMeta = { isCleanup: true, rehashNewSlideCol: meta.flyingNode.toIdx };
        }
        compileArrayAndLists(newTableX, baseY, newDataForDraw, newMeta, 'new', false);

        if (meta.phase === 'FLYING' && meta.flyingNode) {
          const fNode = meta.flyingNode;
          const listStartY = baseY + L.arrayCellSize + L.bucketToNodeGap;
          const srcX = oldTableX + fNode.fromIdx * L.arrayPitch + S.cellCenter;
          const srcY = listStartY;
          const destList = data.table[fNode.toIdx] || [];
          const destX = newTableX + fNode.toIdx * L.arrayPitch + S.cellCenter;
          const destY = listStartY;

          const ease = easeInOut(t);
          const currX = srcX + (destX - srcX) * ease;
          const currY = srcY + (destY - srcY) * ease;

          if (t > 0.1 && t < 0.98) {
            canvas.addConnector(
              vp.connector({
                id: 'rehash:flying:trail',
                route: 'line',
                x1: srcX,
                y1: srcY + L.nodeH / 2,
                x2: currX,
                y2: currY + L.nodeH / 2,
                color: theme.FLY_BG,
                lineWidth: 2,
                dashed: true,
                alpha: 0.35 * (1 - t)
              })
            );
          }

          emitBagChainNode(theme, canvas, L, S, {
            recPrefix: 'rehash:flying',
            node: fNode,
            spineX: currX,
            y: currY,
            interactive: false,
            nextBg: theme.FLY_BG,
            nextFg: theme.PTR_BLUE,
            elemPtrBg: theme.FLY_BG,
            elemPtrFg: theme.PTR_BLUE,
            entryPtrBg: theme.FLY_BG,
            countBg: theme.NODE_VAL_BG,
            countTextColor: theme.VAL_TEXT,
            elemBg: theme.FLY_BG,
            elemTextColor: theme.TEXT_ON_BRIGHT
          });

          if (destList.length > 1 && t > 0.65) {
            const slideProg = Math.min(t / 0.72, 1);
            const headY = listStartY + easeInOut(slideProg) * L.nodeVerticalStep;
            canvas.addConnector(
              vp.pointerArrow({
                id: 'rehash:flying:next',
                x1: currX,
                y1: currY + L.nodeH / 2,
                x2: destX,
                y2: headY,
                color: theme.PTR_BLUE,
                lineWidth: S.stroke.normalWidth,
                head: L.nodeArrowHead,
                alpha: Math.min(1, (t - 0.65) / 0.35)
              })
            );
          }
        }
      } else {
        const arrayW = arrayWidth(data.capacity);
        const startX = -(L.leftPanelW + arrayW) / 2 + L.leftPanelW;
        const sx = startX - L.leftPanelW;
        const sy = L.baseY;

        vc.createStructPanel(theme, canvas, {
          prefix: 'struct',
          multiRecord: true,
          x: sx,
          y: sy,
          header: {
            id: 'ptr:table',
            arrowId: 'ptr:table:arrow',
            label: 'hashBag',
            isGreen: false
          },
          fields: [
            {
              key: 'table',
              label: 'table',
              kind: 'ptr',
              externalDot: true,
              arrowId: 'struct:table:arrow',
              target: { x: startX, y: sy + S.cellCenter }
            },
            {
              key: 'size',
              label: 'size',
              kind: 'val',
              value: data.size
            },
            {
              key: 'distinct',
              label: 'distinct',
              kind: 'val',
              value: data.distinct
            },
            {
              key: 'maxLoadFactor',
              label: 'maxLoadFactor',
              kind: 'val',
              value: String(data.maxLoadFactor),
              baseFontSize: 28,
              fontMode: 'ratio'
            }
          ]
        });

        compileArrayAndLists(startX, L.baseY, data, meta, 'main', true);

        if (nextIter || prevIter) {
          const iterData = nextIter || prevIter;
          const iterAlpha = AlgoStruct.families.hash.computeFadeAlpha(
            prevIter,
            nextIter,
            isAnimating,
            t
          );

          if (iterAlpha > 0.02) {
            const visibleDepth = Math.max(0, data.maxDepth || 0);
            const structBottomY = L.baseY + 3 * L.structRowStep + L.structRowH;
            const listStartY = L.baseY + L.arrayCellSize + L.bucketToNodeGap;
            const listBottomY = visibleDepth > 0
              ? listStartY + (visibleDepth - 1) * L.nodeVerticalStep + L.nodeTotalH
              : listStartY;
            const corridorY = Math.max(structBottomY, listBottomY) + 58;
            const cellW = S.cell;
            const cellH = S.cell;
            const handleGap = 38;
            const nodeLeftHalfW = L.nodePtrW / 2;
            const dotXOf = col => startX + col * L.arrayPitch + S.cellCenter;
            const nodeMidYOf = depth => listStartY + depth * L.nodeVerticalStep + L.nodeH / 2;
            const elemTopYOf = depth => listStartY + depth * L.nodeVerticalStep + L.elemOffsetY;

            const fallbackCol = Math.floor(Math.max(0, data.capacity - 1) / 2);
            const pCol = prevIter ? (prevIter.current ? prevIter.current.col : (prevIter.anchorCol ?? fallbackCol)) : null;
            const nCol = nextIter ? (nextIter.current ? nextIter.current.col : (nextIter.anchorCol ?? fallbackCol)) : null;

            const pCur = prevIter?.current || null;
            const nCur = nextIter?.current || null;
            const isColJump = Boolean(isAnimating && pCur && nCur && pCur.col !== nCur.col);

            let curDotX;
            if (isColJump) {
              const slideP = Math.max(0, Math.min(1, (t - 0.25) / 0.5));
              curDotX = lerp(dotXOf(pCur.col), dotXOf(nCur.col), easeInOut(slideP));
            } else if (isAnimating && pCol !== null && nCol !== null && pCol !== nCol) {
              curDotX = lerp(dotXOf(pCol), dotXOf(nCol), easeInOut(t));
            } else {
              const activeCol = nCol !== null ? nCol : (pCol !== null ? pCol : fallbackCol);
              curDotX = dotXOf(activeCol);
            }

            const cx = curDotX - S.cellCenter;
            const cy = corridorY;
            const curDotY = cy + S.cellCenter;
            const ix = cx - cellW - handleGap;
            const iy = cy;
            const elbowY = cy - 22;
            const copiesX = cx + cellW + 18;
            const copiesY = cy;
            const copiesStr = String(iterData.copies ?? 0);

            canvas.addBundle(
              vp.pointerVariable(theme, {
                id: 'scb:ptr:iter:handle',
                arrowId: 'scb:ptr:iter:handle:arrow',
                variant: 'handle',
                label: 'iterator',
                labelPosition: 'left',
                labelOffsetX: -12,
                labelOffsetY: cellH / 2,
                labelBaseline: 'middle',
                labelFont: S.fonts.pointerLabel,
                x: ix,
                y: iy,
                w: cellW,
                h: cellH,
                radius: S.radius,
                dotR: S.dotR,
                target: { x: cx, y: cy + cellH / 2 },
                lineWidth: S.stroke.normalWidth,
                head: S.stroke.arrowHeadLength,
                alpha: iterAlpha
              })
            );

            canvas.addBundle(
              vp.pointerVariable(theme, {
                id: 'scb:ptr:iter:current',
                arrowId: 'scb:ptr:iter:current:unused',
                variant: 'var',
                label: 'current',
                labelPosition: 'bottom',
                labelOffsetX: cellW / 2,
                labelOffsetY: cellH + 22,
                labelBaseline: 'alphabetic',
                labelFont: S.fonts.pointerLabel,
                x: cx,
                y: cy,
                w: cellW,
                h: cellH,
                radius: S.radius,
                dotR: S.dotR,
                color: theme.PTR_BLUE,
                state: 'active',
                target: null,
                alpha: iterAlpha,
                flash: Boolean(iterData.flashCurrent),
                flashId: 'scb:iter:flash:cur',
                flashRadius: S.flashRadius
              })
            );

            canvas.addRecord(
              vp.standaloneValueBox(theme, {
                id: 'scb:var:iter:copies',
                x: copiesX,
                y: copiesY,
                w: cellW,
                h: cellH,
                radius: S.radius,
                fill: theme.NODE_VAL_BG,
                value: copiesStr,
                valueType: 'int',
                textColor: theme.VAL_TEXT,
                font: `700 ${vp.valueFontSize(copiesStr, 18, 'compact')}px ${vp.FONT_VALUE}`,
                alpha: iterAlpha
              })
            );
            canvas.addOverlay(
              vp.textLabel({
                id: 'scb:lbl:iter:copies',
                text: 'copies',
                x: copiesX + cellW / 2,
                y: copiesY + cellH + 22,
                font: S.fonts.pointerLabel,
                color: theme.TEXT_MUTED,
                align: 'center',
                baseline: 'alphabetic',
                alpha: iterAlpha
              })
            );

            if (iterData.flashCopies) {
              canvas.addOverlay(
                vp.flashOverlay('boxFlash', {
                  id: 'scb:iter:flash:copies',
                  x: copiesX - 3,
                  y: copiesY - 3,
                  w: cellW + 6,
                  h: cellH + 6,
                  alpha: iterAlpha
                })
              );
            }

            const emitGutterArrow = (col, tipY, progressToNode, spec) => {
              const colDotX = dotXOf(col);
              const gutterX = colDotX + spec.sign * spec.gutterOffset;
              const nodeEdgeX = colDotX + spec.sign * nodeLeftHalfW;
              const pts = [
                { x: curDotX, y: curDotY },
                { x: curDotX, y: elbowY },
                { x: gutterX, y: elbowY },
                { x: gutterX, y: tipY }
              ];
              const showStub = progressToNode > 0.85;
              if (showStub) {
                const stubP = (progressToNode - 0.85) / 0.15;
                pts.push({ x: lerp(gutterX, nodeEdgeX, stubP), y: tipY });
              }
              canvas.addConnector(
                vp.connector({
                  id: 'scb:ptr:iter:arrow',
                  route: 'polyline',
                  points: pts,
                  cornerRadius: spec.cornerRadius,
                  color: theme.PTR_BLUE,
                  lineWidth: S.stroke.normalWidth,
                  showHead: showStub || Math.abs(tipY - elbowY) > 10,
                  head: showStub ? spec.head : Math.min(spec.head, 8),
                  alpha: iterAlpha
                })
              );
            };

            if (isColJump) {
              if (t < 0.35) {
                const p = 1 - easeInOut(t / 0.35);
                const spec = computeGutterSpec();
                const tipY = lerp(elbowY, nodeMidYOf(pCur.depth), p);
                if (p > 0.05) emitGutterArrow(pCur.col, tipY, p, spec);
              } else if (t > 0.65) {
                const p = easeInOut((t - 0.65) / 0.35);
                const spec = computeGutterSpec();
                const tipY = lerp(elbowY, nodeMidYOf(nCur.depth), p);
                if (p > 0.05) emitGutterArrow(nCur.col, tipY, p, spec);
              }
            } else if (isAnimating && pCur && nCur && pCur.col === nCur.col) {
              const spec = computeGutterSpec();
              const tipY = lerp(nodeMidYOf(pCur.depth), nodeMidYOf(nCur.depth), easeInOut(t));
              emitGutterArrow(nCur.col, tipY, 1, spec);
            } else if (isAnimating && pCur && !nCur && nextIter) {
              if (interpolateNull && t < 0.92) {
                const p = 1 - easeInOut(t / 0.92);
                const spec = computeGutterSpec();
                const tipY = lerp(elbowY, nodeMidYOf(pCur.depth), p);
                emitGutterArrow(pCur.col, tipY, p, spec);
              }
            } else if (nCur) {
              const spec = computeGutterSpec();
              const p = !prevIter && isAnimating ? easeInOut(Math.min(1, t * 1.4)) : 1;
              const tipY = lerp(elbowY, nodeMidYOf(nCur.depth), p);
              emitGutterArrow(nCur.col, tipY, p, spec);
            } else if (pCur && !nextIter && isAnimating) {
              const spec = computeGutterSpec();
              emitGutterArrow(pCur.col, nodeMidYOf(pCur.depth), 1, spec);
            }

            if (iterData.flashYieldNode && iterData.current) {
              const colDotX = dotXOf(iterData.current.col);
              const d = iterData.current.depth;
              canvas.addOverlay(
                vp.flashOverlay('boxFlash', {
                  id: 'scb:iter:flash:elem',
                  x: colDotX + L.elemLeftOffsetX - 3,
                  y: elemTopYOf(d) - 3,
                  w: L.elemBoxW + 6,
                  h: L.elemBoxH + 6,
                  alpha: iterAlpha
                })
              );
            }

            if (iterData.cross) {
              canvas.addOverlay(
                vp.flashOverlay('cross', {
                  id: 'scb:iter:cross:handle',
                  x: ix,
                  y: iy,
                  w: cellW,
                  h: cellH,
                  alpha: iterAlpha
                })
              );
              canvas.addOverlay(
                vp.flashOverlay('cross', {
                  id: 'scb:iter:cross:cur',
                  x: cx,
                  y: cy,
                  w: cellW,
                  h: cellH,
                  alpha: iterAlpha
                })
              );
              canvas.addOverlay(
                vp.flashOverlay('cross', {
                  id: 'scb:iter:cross:copies',
                  x: copiesX,
                  y: copiesY,
                  w: cellW,
                  h: cellH,
                  alpha: iterAlpha
                })
              );
            }
          }
        }

        if (meta.hashCalc) {
          const fade = meta.isCleanup ? 1 - t : 1;
          if (fade > 0.02) {
            const arrayCenterX = startX + arrayW / 2;
            vc.createHashBox(theme, canvas, {
              idPrefix: 'hash',
              centerX: arrayCenterX,
              y: L.baseY - 124,
              key: meta.hashCalc.key,
              hash: meta.hashCalc.hash,
              alpha: fade
            });
          }
        }
      }

      return canvas.build({
        useDrawOrder: true,
        bounds: domain.SeparateChainingBagLayout.getBounds((snapB || snapA).resolved)
      });
    }
  });

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = SeparateChainingBagSceneCompiler;
  domain.SeparateChainingBagSceneCompiler = SeparateChainingBagSceneCompiler;
})(globalThis);
