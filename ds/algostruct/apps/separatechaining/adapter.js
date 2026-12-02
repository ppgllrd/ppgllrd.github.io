(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechaining = domains.separatechaining || {});
  const L = domain.SeparateChainingLayout.VISUAL;

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  function keyFontSize(str) {
    if (str.length <= 2) return 19;
    if (str.length === 3) return 15;
    if (str.length === 4) return 12;
    return 10;
  }

  function makeNodeSpec({
    id,
    x,
    y,
    key,
    bg,
    ptrBg,
    ptrBorder,
    ptrWidth,
    fgPtr,
    dataTextColor,
    dataBorder,
    dataBorderWidth,
    alpha = 1,
    interactive = false,
    payload = undefined,
    tooltip = undefined
  }) {
    const str = String(key);
    return {
      id,
      interactive,
      payload,
      tooltip,
      x: x - L.nodeWidth / 2,
      y,
      w: L.nodeWidth,
      h: L.nodeBoxH + L.nodePtrH,
      shape: 'cells',
      alpha,
      cells: [
        {
          offsetX: 0,
          offsetY: 0,
          w: L.nodeWidth,
          h: L.nodeBoxH,
          radius: 7,
          fill: bg,
          stroke: dataBorder,
          lineWidth: dataBorderWidth,
          insetStroke: true,
          text: str,
          font: `700 ${keyFontSize(str)}px "Segoe UI", Arial, sans-serif`,
          textColor: dataTextColor,
          maxWidth: L.nodeWidth - 6
        },
        {
          offsetX: 0,
          offsetY: L.nodeBoxH,
          w: L.nodeWidth,
          h: L.nodePtrH,
          radius: 4,
          fill: ptrBg,
          stroke: ptrBorder,
          lineWidth: ptrWidth,
          dotColor: fgPtr,
          dotR: 4
        }
      ]
    };
  }

  const SeparateChainingSceneCompiler = {
    handlesInterpolation: true,

    compile({ snapA, snapB, rawMorphProgress, theme, hoveredRecordId }) {
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];
      const drawOrder = [];

      if (!snapA) {
        return {
          records,
          pointers,
          connectors,
          dots,
          overlays,
          drawOrder,
          hideGrid: true,
          bounds: domain.SeparateChainingLayout.getBounds(null)
        };
      }

      const snap = (snapB || snapA).resolved.scene;
      const data = snap.tableData;
      const meta = snap.meta || {};
      const t = snapB ? rawMorphProgress : 1;
      const isAnimating = Boolean(snapB);

      // disable null pointer interpolation for now, as it looks weird with the flying node animation
      // core.setInterpolateNullPointerArrows('false');
      const interpolateNull = typeof core.shouldInterpolateNullPointerArrows === 'function'
        ? core.shouldInterpolateNullPointerArrows()
        : true;      

      const hashHelper = new domain.SeparateChainingHashTable(data.capacity, data.maxLoadFactor);

      function pushRecord(rec) {
        records.push(rec);
        drawOrder.push({ kind: 'record', value: rec });
      }

      function pushConnector(con) {
        connectors.push(con);
        drawOrder.push({ kind: 'connector', value: con });
      }

      function compileArrayAndLists(x, y, arrayData, arrayMeta, prefix, interactiveNodes) {
        const size = L.arrayCellSize;
        const listStartY = y + size + 20;

        for (let i = 0; i < arrayData.capacity; i++) {
          const cx = x + i * size;
          const cy = y;
          const dotX = cx + size / 2;
          const dotY = cy + size / 2;
          const isMiss = arrayMeta.missIndex === i && !arrayMeta.isCleanup;

          pushRecord({
            id: `${prefix}:bucket:${i}`,
            interactive: false,
            x: cx,
            y: cy,
            w: size,
            h: size,
            shape: 'cells',
            cells: [
              {
                offsetX: 0,
                offsetY: 0,
                w: size,
                h: size,
                radius: 7,
                fill: isMiss ? theme.MISS_CELL_BG : theme.NODE_PTR_BG,
                stroke: theme.CELL_STROKE,
                lineWidth: 1.5,
                dotColor: isMiss ? theme.TEXT_ON_SOLID : theme.PTR_BLUE,
                dotR: 5,
                topLabel: {
                  text: String(i),
                  offsetY: 6,
                  font: '14px "Consolas", monospace',
                  color: theme.TEXT_DARK,
                  baseline: 'bottom'
                }
              }
            ]
          });

          const list = arrayData.table[i] || [];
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
              pushConnector({
                id: `${prefix}:bucket:${i}:head`,
                route: 'straight',
                x1: dotX,
                y1: dotY,
                x2: dotX,
                y2: arrowEndY,
                color: theme.PTR_BLUE,
                lineWidth: 3,
                head: 11
              });
            }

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

              let bg = theme.NODE_VAL_BG;
              let ptrBg = theme.NODE_PTR_BG;
              let fgPtr = theme.PTR_BLUE;
              let dataBorder = theme.CELL_STROKE;
              let dataBorderWidth = 1;
              let ptrBorder = theme.CELL_STROKE;
              let ptrWidth = 1;
              let dataTextColor = theme.VAL_TEXT;

              if (!arrayMeta.isCleanup && arrayMeta.highlightNode && arrayMeta.highlightNode.col === i && arrayMeta.highlightNode.depth === k) {
                const type = arrayMeta.highlightNode.type;
                if (type === 'HIT') {
                  bg = theme.FOUND;
                  dataTextColor = theme.TEXT_ON_BRIGHT;
                } else if (type === 'UPDATE') {
                  bg = theme.UPDATE_BG;
                  dataBorder = theme.DANGLING;
                  dataBorderWidth = 2.5;
                  dataTextColor = theme.TEXT_ON_BRIGHT;
                } else if (type === 'EXAMINE') {
                  bg = theme.CHECK;
                  dataTextColor = theme.TEXT_CONTRAST;
                } else if (type === 'MISS_PTR') {
                  ptrBg = theme.MISS_CELL_BG;
                  fgPtr = theme.TEXT_ON_SOLID;
                  ptrBorder = theme.TEXT_ON_SOLID;
                  ptrWidth = 2;
                }
              }

              const recId = interactiveNodes ? String(node.id) : `${prefix}:node:${node.id}`;
              const isHovered = interactiveNodes && hoveredRecordId === recId;
              if (isHovered) {
                dataBorder = theme.RING_FOCUS;
                dataBorderWidth = 1.5;
                ptrBorder = theme.RING_FOCUS;
                ptrWidth = 1.5;
              }

              const details = interactiveNodes ? hashHelper.hashDetails(node.key, arrayData.capacity) : null;
              pushRecord(makeNodeSpec({
                id: recId,
                x: dotX,
                y: props.y,
                key: node.key,
                bg,
                ptrBg,
                ptrBorder,
                ptrWidth,
                fgPtr,
                dataTextColor,
                dataBorder,
                dataBorderWidth,
                alpha: props.alpha,
                interactive: interactiveNodes,
                payload: interactiveNodes ? { ...node, bucket: i, depth: k, desc: details.desc } : undefined,
                tooltip: interactiveNodes
                  ? { text: `'${node.key}' · ${details.desc}`, color: theme.TEXT_DARK, anchorY: props.y }
                  : undefined
              }));

              if (k < list.length - 1) {
                const nextProps = getVisualProps(k + 1);
                const ptrCenterY = props.y + L.nodeBoxH + L.nodePtrH / 2;
                let linkAlpha = Math.min(props.alpha, nextProps.alpha);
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
                    linkAlpha = props.alpha;
                  } else {
                    linkAlpha = 0;
                  }
                } else if (isAnimating && arrayMeta.animation === 'slideUp' && k === arrayMeta.animationDepth - 1 && k + 2 < list.length) {
                  targetY = getVisualProps(k + 2).y;
                  linkAlpha = 1;
                }
                if (linkAlpha > 0.05) {
                  pushConnector({
                    id: `${prefix}:link:${node.id}`,
                    route: 'straight',
                    x1: dotX,
                    y1: ptrCenterY,
                    x2: dotX,
                    y2: targetY,
                    color: theme.PTR_BLUE,
                    lineWidth: 3,
                    head: 11,
                    alpha: linkAlpha
                  });
                }
              }
            }
          } else if (arrayMeta.rehashNewSlideCol === i && t > 0.72) {
            pushConnector({
              id: `${prefix}:bucket:${i}:headFade`,
              route: 'straight',
              x1: dotX,
              y1: dotY,
              x2: dotX,
              y2: listStartY,
              color: theme.PTR_BLUE,
              lineWidth: 3,
              head: 11,
              alpha: Math.min(1, (t - 0.72) / 0.28)
            });
          }

          if (arrayMeta.targetIndex === i && !arrayMeta.isCleanup) {
            pushConnector({
              id: `${prefix}:target:${i}`,
              route: 'straight',
              x1: dotX,
              y1: dotY - 77,
              x2: dotX,
              y2: dotY - 45,
              color: theme.UNBALANCED_EDGE,
              lineWidth: 3,
              head: 11
            });
          }
        }
      }

      if (meta.rehashMode) {
        const oldW = meta.oldCapacity * L.arrayCellSize;
        const newW = data.capacity * L.arrayCellSize;
        const startX = -(oldW + L.rehashGap + newW) / 2;
        const baseY = L.baseY + 100;
        const oldTableX = startX;
        const newTableX = startX + oldW + L.rehashGap;

        overlays.push({
          id: 'label:oldTable',
          kind: 'textLabel',
          text: 'Old Table',
          x: oldTableX + oldW / 2,
          y: baseY - 32,
          font: '700 16px "Segoe UI", Arial, sans-serif',
          color: theme.TEXT_MUTED,
          align: 'center',
          baseline: 'alphabetic'
        });

        const filteredOldTable = (meta.oldTable || []).map(list =>
          list.filter(item => !meta.processedIds.includes(item.id) && (meta.flyingNode ? meta.flyingNode.id !== item.id : true))
        );
        const oldMeta = (meta.phase === 'FLYING' && meta.flyingNode)
          ? { isCleanup: true, rehashOldSlideCol: meta.flyingNode.fromIdx }
          : { isCleanup: true };
        compileArrayAndLists(oldTableX, baseY, { capacity: meta.oldCapacity, table: filteredOldTable }, oldMeta, 'old', false);

        const arrowX1 = oldTableX + oldW + 20;
        const arrowX2 = newTableX - 20;
        pushConnector({
          id: 'rehash:arrow',
          route: 'straight',
          x1: arrowX1,
          y1: baseY + L.arrayCellSize / 2,
          x2: arrowX2,
          y2: baseY + L.arrayCellSize / 2,
          color: theme.TEXT_MUTED,
          lineWidth: 3,
          head: 14
        });

        overlays.push({
          id: 'label:rehashing',
          kind: 'textLabel',
          text: 'Rehashing',
          x: (arrowX1 + arrowX2) / 2,
          y: baseY + L.arrayCellSize / 2 - 12,
          font: '12px "Segoe UI", Arial, sans-serif',
          color: theme.TEXT_MUTED,
          align: 'center',
          baseline: 'alphabetic'
        });

        overlays.push({
          id: 'label:newTable',
          kind: 'textLabel',
          text: 'New Table',
          x: newTableX + newW / 2,
          y: baseY - 32,
          font: '700 16px "Segoe UI", Arial, sans-serif',
          color: theme.POSITIVE_LABEL,
          align: 'center',
          baseline: 'alphabetic'
        });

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
          const listStartY = baseY + L.arrayCellSize + 20;
          const srcX = oldTableX + fNode.fromIdx * L.arrayCellSize + L.arrayCellSize / 2;
          const srcY = listStartY;
          const destList = data.table[fNode.toIdx] || [];
          const destX = newTableX + fNode.toIdx * L.arrayCellSize + L.arrayCellSize / 2;
          const destY = listStartY;

          const ease = easeInOut(t);
          const currX = srcX + (destX - srcX) * ease;
          const currY = srcY + (destY - srcY) * ease;

          if (destList.length > 1 && t > 0.65) {
            const slideProg = Math.min(t / 0.72, 1);
            const headY = listStartY + easeInOut(slideProg) * L.nodeVerticalStep;
            pushConnector({
              id: 'rehash:flying:next',
              route: 'straight',
              x1: currX,
              y1: currY + L.nodeBoxH + L.nodePtrH / 2,
              x2: destX,
              y2: headY,
              color: theme.PTR_BLUE,
              lineWidth: 3,
              head: 11,
              alpha: Math.min(1, (t - 0.65) / 0.35)
            });
          }

          pushRecord(makeNodeSpec({
            id: `rehash:flying:${fNode.id}`,
            x: currX,
            y: currY,
            key: fNode.key,
            bg: theme.FLY_BG,
            ptrBg: theme.FLY_BG,
            ptrBorder: theme.TEXT_ON_BRIGHT,
            ptrWidth: 2,
            fgPtr: theme.PTR_BLUE,
            dataTextColor: theme.TEXT_ON_BRIGHT,
            dataBorder: theme.CELL_STROKE,
            dataBorderWidth: 1,
            interactive: false
          }));

          if (t > 0.1 && t < 0.98) {
            pushConnector({
              id: 'rehash:flying:trail',
              route: 'line',
              x1: srcX,
              y1: srcY + 15,
              x2: currX,
              y2: currY + 15,
              color: theme.FLY_BG,
              lineWidth: 2,
              dashed: true,
              alpha: 0.35 * (1 - t)
            });
          }
        }
      } else {
        const startX = -(L.leftPanelW + data.capacity * L.arrayCellSize) / 2 + L.leftPanelW;
        const sx = startX - L.leftPanelW + 10;
        const sy = L.baseY;
        const sw = L.structW;
        const sh = L.structRowH;
        const mlfStr = String(data.maxLoadFactor);
        const mlfPx = mlfStr.length === 1 || mlfStr.length === 3 ? 20 : 18;

        pushRecord({
          id: 'struct:header',
          interactive: false,
          x: sx,
          y: sy,
          w: sw,
          h: sh * 3,
          shape: 'cells',
          cells: [
            {
              offsetX: 0,
              offsetY: 0,
              w: sw,
              h: sh,
              radius: 7,
              fill: theme.NODE_PTR_BG,
              stroke: theme.CELL_STROKE,
              lineWidth: 2,
              dotColor: theme.PTR_BLUE,
              dotR: 5,
              leftLabel: {
                text: 'table',
                offsetX: -8,
                offsetY: sh / 2,
                font: '16px "Consolas", monospace',
                align: 'right',
                color: theme.TEXT_DARK
              }
            },
            {
              offsetX: 0,
              offsetY: sh,
              w: sw,
              h: sh,
              radius: 7,
              fill: theme.NODE_VAL_BG,
              stroke: theme.CELL_STROKE,
              lineWidth: 2,
              text: String(data.size),
              textColor: theme.VAL_TEXT,
              font: '700 20px "Segoe UI", Arial, sans-serif',
              leftLabel: {
                text: 'size',
                offsetX: -8,
                offsetY: sh / 2,
                font: '16px "Consolas", monospace',
                align: 'right',
                color: theme.TEXT_DARK
              }
            },
            {
              offsetX: 0,
              offsetY: sh * 2,
              w: sw,
              h: sh,
              radius: 7,
              fill: theme.NODE_VAL_BG,
              stroke: theme.CELL_STROKE,
              lineWidth: 2,
              text: mlfStr,
              textColor: theme.VAL_TEXT,
              font: `700 ${mlfPx}px "Segoe UI", Arial, sans-serif`,
              leftLabel: {
                text: 'maxLoadFactor',
                offsetX: -8,
                offsetY: sh / 2,
                font: '14px "Consolas", monospace',
                align: 'right',
                color: theme.TEXT_DARK
              }
            }
          ]
        });

        pushConnector({
          id: 'struct:table:arrow',
          route: 'straight',
          x1: sx + sw / 2,
          y1: sy + sh / 2,
          x2: startX,
          y2: sy + sh / 2,
          color: theme.PTR_BLUE,
          lineWidth: 3,
          head: 11
        });

        compileArrayAndLists(startX, L.baseY, data, meta, 'main', true);

        if (meta.hashCalc) {
          const fade = meta.isCleanup ? (1 - t) : 1;
          if (fade > 0.02) {
            const arrayCenterX = startX + (data.capacity * L.arrayCellSize) / 2;
            const w = 94;
            const h = 38;
            const boxX = arrayCenterX - w / 2;
            const boxY = L.baseY - 115;
            const midY = boxY + h / 2;
            const keyStr = String(meta.hashCalc.key);
            const keyFontSize = keyStr.length <= 2 ? 22 : keyStr.length <= 4 ? 17 : 13;

            overlays.push({
              id: 'hash:key',
              kind: 'textLabel',
              text: keyStr,
              x: boxX - 42,
              y: midY,
              font: `700 ${keyFontSize}px "Segoe UI", Arial, sans-serif`,
              color: theme.VAL_TEXT,
              align: 'right',
              baseline: 'middle',
              alpha: fade
            });

            pushConnector({
              id: 'hash:arrow:in',
              route: 'straight',
              x1: boxX - 36,
              y1: midY,
              x2: boxX - 2,
              y2: midY,
              color: theme.UNBALANCED_EDGE,
              lineWidth: 3,
              head: 11,
              alpha: fade
            });

            overlays.push({
              id: 'hash:box',
              kind: 'fillRect',
              x: boxX,
              y: boxY,
              w,
              h,
              radius: 5,
              fill: theme.CHECK,
              alpha: fade
            });

            overlays.push({
              id: 'hash:boxLabel',
              kind: 'textLabel',
              text: 'hash',
              x: boxX + w / 2,
              y: midY,
              font: 'bold 18px "Consolas", monospace',
              color: theme.TEXT_CONTRAST,
              align: 'center',
              baseline: 'middle',
              alpha: fade
            });

            pushConnector({
              id: 'hash:arrow:out',
              route: 'straight',
              x1: boxX + w + 2,
              y1: midY,
              x2: boxX + w + 38,
              y2: midY,
              color: theme.UNBALANCED_EDGE,
              lineWidth: 3,
              head: 11,
              alpha: fade
            });

            overlays.push({
              id: 'hash:result',
              kind: 'textLabel',
              text: String(meta.hashCalc.hash),
              x: boxX + w + 44,
              y: midY,
              font: '700 22px "Segoe UI", Arial, sans-serif',
              color: theme.TEXT_DARK,
              align: 'left',
              baseline: 'middle',
              alpha: fade
            });
          }
        }
      }

      return {
        records,
        pointers,
        connectors,
        dots,
        overlays,
        drawOrder,
        hideGrid: true,
        bounds: domain.SeparateChainingLayout.getBounds((snapB || snapA).resolved)
      };
    }
  };

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = SeparateChainingSceneCompiler;
  domain.SeparateChainingSceneCompiler = SeparateChainingSceneCompiler;
})(globalThis);
