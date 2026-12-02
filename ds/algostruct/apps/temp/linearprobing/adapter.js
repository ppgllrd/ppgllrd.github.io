(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const linearprobing = (domains.linearprobing = domains.linearprobing || {});

  function compileFlyingKeyBox(cx, topY, key, theme, alpha, idPrefix, records) {
    const boxW = 36;
    const boxH = 32;
    const str = String(key);
    const fs = str.length <= 2 ? 19 : str.length === 3 ? 15 : 11;

    records.push({
      id: `${idPrefix}:flying`,
      shape: 'cells',
      x: cx - boxW / 2,
      y: topY,
      w: boxW,
      h: boxH,
      alpha,
      interactive: false,
      cells: [
        {
          offsetX: 0,
          offsetY: 0,
          w: boxW,
          h: boxH,
          radius: 7,
          fill: theme.FLY_BG,
          stroke: theme.TEXT_ON_BRIGHT,
          lineWidth: 1.5,
          insetStroke: true,
          text: str,
          textColor: theme.TEXT_ON_BRIGHT,
          font: `700 ${fs}px "Segoe UI", Arial, sans-serif`,
          maxWidth: boxW - 6
        }
      ]
    });
  }

  function compileStructPanel(x, y, data, arrowDestX, theme, records, connectors, dots) {
    const w = linearprobing.LP_METRICS.structW;
    const h = linearprobing.LP_METRICS.structH;
    const gap = 2;

    records.push({
      id: 'lp:struct',
      shape: 'cells',
      x,
      y,
      w,
      h: h * 3,
      alpha: 1,
      interactive: false,
      cells: [
        {
          offsetX: gap / 2,
          offsetY: gap / 2,
          w: w - gap,
          h: h - gap,
          radius: 6,
          fill: theme.NODE_PTR_BG,
          leftLabel: {
            text: 'keys',
            offsetX: -8,
            offsetY: h / 2,
            font: '17px "Consolas", monospace',
            color: theme.TEXT_DARK,
            align: 'right'
          }
        },
        {
          offsetX: gap / 2,
          offsetY: h + gap / 2,
          w: w - gap,
          h: h - gap,
          radius: 6,
          fill: theme.NODE_VAL_BG,
          text: String(data.size),
          textColor: theme.VAL_TEXT,
          font: '700 22px "Segoe UI", Arial, sans-serif',
          leftLabel: {
            text: 'size',
            offsetX: -8,
            offsetY: h / 2,
            font: '17px "Consolas", monospace',
            color: theme.TEXT_DARK,
            align: 'right'
          }
        },
        {
          offsetX: gap / 2,
          offsetY: h * 2 + gap / 2,
          w: w - gap,
          h: h - gap,
          radius: 6,
          fill: theme.NODE_VAL_BG,
          text: String(data.maxLoadFactor),
          textColor: theme.VAL_TEXT,
          font: '700 20px "Segoe UI", Arial, sans-serif',
          leftLabel: {
            text: 'maxLoadFactor',
            offsetX: -8,
            offsetY: h / 2,
            font: '17px "Consolas", monospace',
            color: theme.TEXT_DARK,
            align: 'right'
          }
        }
      ]
    });

    const dotX = x + w / 2;
    const dotY = y + h / 2;
    dots.push({ x: dotX, y: dotY, r: 5, color: theme.PTR_BLUE, alpha: 1 });
    connectors.push({
      id: 'lp:struct:keys-arrow',
      route: 'straight',
      x1: dotX,
      y1: dotY,
      x2: arrowDestX,
      y2: dotY,
      color: theme.PTR_BLUE,
      lineWidth: 3,
      head: 11,
      alpha: 1
    });
  }

  function compileHashBox(x, y, info, theme, fade, records, connectors, overlays) {
    const w = 94;
    const h = 38;
    const boxX = x - w / 2;
    const boxY = y;
    const keyStr = String(info.key);
    const keyFont = keyStr.length <= 2 ? 22 : keyStr.length <= 4 ? 17 : 13;

    overlays.push({
      id: 'lp:hash:key-label',
      kind: 'textLabel',
      x: boxX - 42,
      y: boxY + h / 2,
      text: keyStr,
      font: `700 ${keyFont}px "Segoe UI", Arial, sans-serif`,
      align: 'right',
      baseline: 'middle',
      color: theme.VAL_TEXT,
      alpha: fade
    });

    connectors.push({
      id: 'lp:hash:in',
      route: 'straight',
      x1: boxX - 36,
      y1: boxY + h / 2,
      x2: boxX - 2,
      y2: boxY + h / 2,
      color: theme.VISIT,
      lineWidth: 3,
      head: 11,
      alpha: fade
    });

    records.push({
      id: 'lp:hash:box',
      shape: 'cells',
      x: boxX,
      y: boxY,
      w,
      h,
      alpha: fade,
      interactive: false,
      cells: [
        {
          offsetX: 0,
          offsetY: 0,
          w,
          h,
          radius: 5,
          fill: theme.CHECK,
          text: 'hash',
          textColor: theme.TEXT_DARK,
          font: 'bold 18px "Consolas", monospace'
        }
      ]
    });

    connectors.push({
      id: 'lp:hash:out',
      route: 'straight',
      x1: boxX + w + 2,
      y1: boxY + h / 2,
      x2: boxX + w + 38,
      y2: boxY + h / 2,
      color: theme.VISIT,
      lineWidth: 3,
      head: 11,
      alpha: fade
    });

    overlays.push({
      id: 'lp:hash:result-label',
      kind: 'textLabel',
      x: boxX + w + 44,
      y: boxY + h / 2,
      text: String(info.hash),
      font: '700 22px "Segoe UI", Arial, sans-serif',
      align: 'left',
      baseline: 'middle',
      color: theme.TEXT_DARK,
      alpha: fade
    });
  }

  function compileArray(x, y, data, meta, morphProgress, theme, hoveredRecordId, idPrefix, records, connectors, dots, overlays, prevTable = null, prevHideFlyingDest = -1) {
    const size = linearprobing.LP_METRICS.boxSize;
    const cellGap = linearprobing.LP_METRICS.cellGap;
    const table = data.table;
    const hideFlyingDest = meta.flyingMove && morphProgress < 1 ? meta.flyingMove.toIdx : -1;
    const interpolateNull = typeof core.shouldInterpolateNullPointerArrows === 'function'
      ? core.shouldInterpolateNullPointerArrows()
      : true;

    for (let i = 0; i < data.capacity; i++) {
      const cx = x + i * size;
      const cy = y;

      let cellColor = theme.NODE_PTR_BG;
      let cellStroke = null;
      let cellStrokeW = 0;

      if (meta.holeIdx === i) {
        cellColor = theme.EMPTY_FILL;
        cellStroke = theme.EMPTY_STROKE;
        cellStrokeW = 2;
      }
      if (meta.highlightIdx === i) {
        if (meta.hit) {
          cellColor = theme.FOUND;
        } else if (meta.update) {
          cellColor = theme.UPDATE_BG;
          cellStroke = theme.DANGLING;
          cellStrokeW = 2;
        } else if (meta.miss) {
          cellColor = theme.MISS_CELL_BG;
        } else if (meta.probeCheck) {
          cellColor = theme.CHECK;
        }
      }

      records.push({
        id: `${idPrefix}:cell:${i}`,
        shape: 'cells',
        x: cx,
        y: cy,
        w: size,
        h: size,
        alpha: 1,
        interactive: false,
        cells: [
          {
            offsetX: cellGap / 2,
            offsetY: cellGap / 2,
            w: size - cellGap,
            h: size - cellGap,
            radius: 7,
            fill: cellColor,
            stroke: cellStroke,
            lineWidth: cellStrokeW,
            insetStroke: true,
            topLabel: {
              text: String(i),
              offsetY: 14,
              font: '14px "Consolas", monospace',
              color: theme.TEXT_DARK
            }
          }
        ]
      });

      const dotX = cx + size / 2;
      const dotY = cy + size / 2;
      const occupied = table[i] !== null && table[i] !== undefined && i !== hideFlyingDest;
      const wasOccupied = Boolean(
        prevTable &&
        prevTable[i] !== null &&
        prevTable[i] !== undefined &&
        i !== prevHideFlyingDest
      );

      dots.push({
        x: dotX,
        y: dotY,
        r: 5,
        color: meta.highlightIdx === i && meta.miss ? theme.TEXT_ON_SOLID : theme.PTR_BLUE,
        alpha: 1
      });

      if (!occupied && wasOccupied && interpolateNull && morphProgress < 0.96) {
        const boxY = dotY + linearprobing.LP_METRICS.dataOffsetY;
        connectors.push({
          id: `${idPrefix}:ref:${i}`,
          route: 'straight',
          x1: dotX,
          y1: dotY,
          x2: dotX,
          y2: boxY + (dotY - boxY) * morphProgress,
          color: theme.PTR_BLUE,
          lineWidth: 3,
          head: 11,
          alpha: 1
        });
      }

      if (occupied) {
        const keyVal = table[i];
        const info = linearprobing.hashDetails(keyVal, data.capacity);
        const dist = linearprobing.probeDistance(info.idx, i, data.capacity);
        const boxY = dotY + linearprobing.LP_METRICS.dataOffsetY;
        const boxW = linearprobing.LP_METRICS.dataBoxW;
        const boxH = linearprobing.LP_METRICS.dataBoxH;

        connectors.push({
          id: `${idPrefix}:ref:${i}`,
          route: 'straight',
          x1: dotX,
          y1: dotY,
          x2: dotX,
          y2: boxY,
          color: theme.PTR_BLUE,
          lineWidth: 3,
          head: 11,
          alpha: 1
        });

        let dataColor = theme.NODE_VAL_BG;
        let dataStroke = null;
        let dataStrokeW = 1;
        let textCol = theme.VAL_TEXT;

        if (meta.highlightIdx === i) {
          if (meta.hit) {
            dataColor = theme.FOUND;
            textCol = theme.TEXT_ON_BRIGHT;
          } else if (meta.update) {
            dataColor = theme.UPDATE_BG;
            dataStroke = theme.DANGLING;
            dataStrokeW = 2.5;
            textCol = theme.TEXT_ON_BRIGHT;
          } else if (meta.probeCheck) {
            dataColor = theme.CHECK;
            textCol = theme.TEXT_CONTRAST;
          }
        }

        const recId = `${idPrefix}:key:${i}`;
        const isHovered = hoveredRecordId === recId;
        if (isHovered) {
          dataStroke = theme.RING_FOCUS;
          dataStrokeW = 2.5;
        }

        const str = String(keyVal);
        const fs = str.length <= 2 ? 22 : str.length === 3 ? 17 : str.length === 4 ? 14 : 10;

        const cells = [
          {
            offsetX: 0,
            offsetY: 0,
            w: boxW,
            h: boxH,
            radius: 7,
            fill: dataColor,
            stroke: dataStroke,
            lineWidth: dataStrokeW,
            insetStroke: true,
            text: str,
            textColor: textCol,
            font: `700 ${fs}px "Segoe UI", Arial, sans-serif`,
            maxWidth: boxW - 6
          }
        ];

        const hitBoxes = [{ shape: 'rect', x: 0, y: 0, w: boxW, h: boxH }];

        if (dist > 0) {
          const bw = 42;
          const bh = 14;
          cells.push({
            offsetX: boxW / 2 - bw / 2,
            offsetY: boxH + 4,
            w: bw,
            h: bh,
            radius: 4,
            fill: theme.DIST_BADGE_BG,
            stroke: theme.DIST_BADGE_BORDER,
            lineWidth: 1,
            insetStroke: true,
            text: `h:${info.idx} +${dist}`,
            textColor: theme.DIST_BADGE_TEXT,
            font: '700 9px "Consolas", monospace',
            maxWidth: bw - 4
          });
          hitBoxes.push({ shape: 'rect', x: boxW / 2 - bw / 2, y: boxH + 4, w: bw, h: bh });
        }

        records.push({
          id: recId,
          payload: {
            key: keyVal,
            index: i,
            hash: info.idx,
            dist,
            desc: info.desc
          },
          shape: 'cells',
          x: dotX - boxW / 2,
          y: boxY,
          w: boxW,
          h: boxH,
          alpha: 1,
          interactive: idPrefix === 'main',
          cells,
          hitBoxes,
          tooltip: {
            text: `${info.desc} | Stored at [${i}] (dist: +${dist})`,
            color: theme.RING_FOCUS,
            anchorY: boxY - 4
          }
        });
      }

      if (meta.highlightIdx === i && meta.miss) {
        overlays.push({
          id: `${idPrefix}:miss-ring:${i}`,
          kind: 'ring',
          x: dotX,
          y: dotY,
          r: 12,
          stroke: theme.DELETE,
          lineWidth: 3,
          alpha: 1
        });
      }
    }

    if (!meta.rehashMode) {
      const arrowY = y - 24;
      if (meta.startProbeIdx !== undefined) {
        const ax = x + meta.startProbeIdx * size + size / 2;
        connectors.push({
          id: `${idPrefix}:probe-start`,
          route: 'straight',
          x1: ax,
          y1: arrowY - 30,
          x2: ax,
          y2: arrowY,
          color: theme.VISIT,
          lineWidth: 3,
          head: 11,
          alpha: 1
        });
      }

      (meta.probeArrows || []).forEach((arrow, pIdx) => {
        const idx1 = arrow.from;
        const idx2 = arrow.to;
        const x1 = x + idx1 * size + (2 * size) / 3;
        const x2 = x + idx2 * size + size / 2;

        if (Math.abs(idx2 - idx1) > 1 && idx2 < idx1) {
          connectors.push({
            id: `${idPrefix}:probe-wrap-out:${pIdx}`,
            route: 'quadArc',
            x1,
            y1: arrowY,
            cpX: x1 + 30,
            cpY: arrowY - 56,
            x2: x1 + 58,
            y2: arrowY - 10,
            color: theme.VISIT,
            lineWidth: 3,
            showHead: false,
            alpha: 1
          });
          connectors.push({
            id: `${idPrefix}:probe-wrap-in:${pIdx}`,
            route: 'quadArc',
            x1: x2 - 28,
            y1: arrowY - 10,
            cpX: x2 - 14,
            cpY: arrowY - 38,
            x2,
            y2: arrowY,
            color: theme.VISIT,
            lineWidth: 3,
            showHead: true,
            head: 11,
            alpha: 1
          });
        } else {
          const midX = (x1 + x2) / 2;
          const cpY = arrowY - 46;
          connectors.push({
            id: `${idPrefix}:probe-arc:${pIdx}`,
            route: 'quadArc',
            x1,
            y1: arrowY,
            cpX: midX,
            cpY,
            x2,
            y2: arrowY,
            color: theme.VISIT,
            lineWidth: 3,
            showHead: true,
            head: 11,
            alpha: 1
          });
        }
      });

      if (meta.shiftArrow) {
        const { from, to } = meta.shiftArrow;
        const fx = x + from * size + size / 2;
        const tx = x + to * size + size / 2;
        const sy = y + size / 2 + 56 + 52;

        if (from > to) {
          const midX = (fx + tx) / 2;
          const cpY = sy + Math.min(68, 28 + (from - to) * 14);
          connectors.push({
            id: `${idPrefix}:shift-arc`,
            route: 'quadArc',
            x1: fx,
            y1: sy,
            cpX: midX,
            cpY,
            x2: tx,
            y2: sy + 2,
            color: theme.DANGLING,
            lineWidth: 3,
            showHead: true,
            head: 11,
            alpha: 1
          });
        } else {
          connectors.push({
            id: `${idPrefix}:shift-wrap-out`,
            route: 'quadArc',
            x1: fx,
            y1: sy,
            cpX: fx - 26,
            cpY: sy + 42,
            x2: fx - 54,
            y2: sy + 12,
            color: theme.DANGLING,
            lineWidth: 3,
            showHead: false,
            alpha: 1
          });
          connectors.push({
            id: `${idPrefix}:shift-wrap-in`,
            route: 'quadArc',
            x1: tx + 34,
            y1: sy + 16,
            cpX: tx + 16,
            cpY: sy + 36,
            x2: tx,
            y2: sy + 2,
            color: theme.DANGLING,
            lineWidth: 3,
            showHead: true,
            head: 11,
            alpha: 1
          });
        }
      }
    }
  }

  const LinearProbingSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const { snapA, snapB, rawMorphProgress, playbackState, theme, hoveredRecordId } = ctx;
      const isActive = Boolean(snapB && (playbackState === 'MORPH' || playbackState === 'WAITING' || playbackState === 'STEP_WAIT'));
      const activeSnap = snapB || snapA;

      const guides = [];
      const backConnectors = [];
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];

      if (!activeSnap?.state) {
        return { guides, backConnectors, records, pointers, connectors, dots, overlays };
      }

      const data = activeSnap.state;
      const meta = activeSnap.meta || {};
      const cellSize = linearprobing.LP_METRICS.boxSize;
      const morphP = isActive ? (playbackState === 'MORPH' ? rawMorphProgress : 1) : 1;
      const baseY = 0;

      if (meta.rehashMode) {
        const oldW = meta.oldCapacity * cellSize;
        const newW = data.capacity * cellSize;
        const oldTableX = -oldW / 2;
        const oldTableY = baseY - 210;
        const newTableX = -newW / 2;
        const newTableY = baseY + 45;

        overlays.push({
          id: 'lp:rehash:old-lbl',
          kind: 'textLabel',
          x: oldTableX - 18,
          y: oldTableY + cellSize / 2,
          text: 'Old Table',
          font: 'bold 15px "Segoe UI", Arial, sans-serif',
          align: 'right',
          baseline: 'middle',
          color: theme.TEXT_MUTED,
          alpha: 1
        });

        const oldTableDisplay = [...(meta.oldTable || [])];
        (meta.processedIndices || []).forEach(idx => {
          oldTableDisplay[idx] = null;
        });
        if (meta.phase === 'FLYING' && meta.flyingNode) {
          oldTableDisplay[meta.flyingNode.fromIdx] = null;
        }
        compileArray(
          oldTableX,
          oldTableY,
          { capacity: meta.oldCapacity, table: oldTableDisplay },
          { isCleanup: true, rehashMode: true },
          morphP,
          theme,
          null,
          'old',
          records,
          connectors,
          dots,
          overlays
        );

        const arrowY1 = oldTableY + cellSize / 2 + 114;
        const arrowY2 = newTableY - 26;
        connectors.push({
          id: 'lp:rehash:arrow',
          route: 'straight',
          x1: 0,
          y1: arrowY1,
          x2: 0,
          y2: arrowY2,
          color: theme.TEXT_MUTED,
          lineWidth: 3,
          head: 11,
          alpha: 1
        });
        overlays.push({
          id: 'lp:rehash:caption',
          kind: 'textLabel',
          x: 12,
          y: (arrowY1 + arrowY2) / 2,
          text: `Rehashing (${meta.oldCapacity} → ${data.capacity})`,
          font: '600 12px "Segoe UI", Arial, sans-serif',
          align: 'left',
          baseline: 'middle',
          color: theme.TEXT_MUTED,
          alpha: 1
        });

        overlays.push({
          id: 'lp:rehash:new-lbl',
          kind: 'textLabel',
          x: newTableX - 18,
          y: newTableY + cellSize / 2,
          text: 'New Table',
          font: 'bold 15px "Segoe UI", Arial, sans-serif',
          align: 'right',
          baseline: 'middle',
          color: theme.POSITIVE_LABEL,
          alpha: 1
        });

        const newTableDisplay = [...data.table];
        if (
          meta.phase === 'FLYING' &&
          meta.flyingNode &&
          newTableDisplay[meta.flyingNode.toIdx] === meta.flyingNode.key
        ) {
          newTableDisplay[meta.flyingNode.toIdx] = null;
        }
        compileArray(
          newTableX,
          newTableY,
          { capacity: data.capacity, table: newTableDisplay },
          { isCleanup: true, rehashMode: true },
          morphP,
          theme,
          null,
          'new',
          records,
          connectors,
          dots,
          overlays
        );

        if (meta.phase === 'FLYING' && meta.flyingNode) {
          const fNode = meta.flyingNode;
          const srcX = oldTableX + fNode.fromIdx * cellSize + cellSize / 2;
          const srcY = oldTableY + cellSize / 2 + 56;
          const destX = newTableX + fNode.toIdx * cellSize + cellSize / 2;
          const destY = newTableY + cellSize / 2 + 56;
          const ease = morphP < 0.5 ? 2 * morphP * morphP : -1 + (4 - 2 * morphP) * morphP;
          const currX = srcX + (destX - srcX) * ease + Math.sin(morphP * Math.PI) * 28;
          const currY = srcY + (destY - srcY) * ease;
          compileFlyingKeyBox(currX, currY, fNode.key, theme, 1, 'rehash', records);
        }

        return { guides, backConnectors, records, pointers, connectors, dots, overlays };
      }

      const startX = -(data.capacity * cellSize) / 2;
      compileStructPanel(
        startX - linearprobing.LP_METRICS.leftPanelW - 20,
        baseY,
        data,
        startX,
        theme,
        records,
        connectors,
        dots
      );
      const prevTable = !meta.rehashMode && playbackState === 'MORPH' && snapA?.state?.table && !snapA?.meta?.rehashMode
        ? snapA.state.table
        : null;
      const prevHideFlyingDest = snapA?.meta?.flyingMove ? snapA.meta.flyingMove.toIdx : -1;
      compileArray(
        startX,
        baseY,
        data,
        meta,
        morphP,
        theme,
        hoveredRecordId,
        'main',
        records,
        connectors,
        dots,
        overlays,
        prevTable,
        prevHideFlyingDest
      );

      if (meta.flyingMove && morphP < 1) {
        const fm = meta.flyingMove;
        const srcX = startX + fm.fromIdx * cellSize + cellSize / 2;
        const srcY = baseY + cellSize / 2 + 56;
        const destX = startX + fm.toIdx * cellSize + cellSize / 2;
        const destY = baseY + cellSize / 2 + 56;
        const ease = morphP < 0.5 ? 2 * morphP * morphP : -1 + (4 - 2 * morphP) * morphP;
        const currX = srcX + (destX - srcX) * ease;
        const arcHeight = Math.min(62, 26 + Math.abs(fm.toIdx - fm.fromIdx) * 8);
        const currY = srcY + (destY - srcY) * ease + Math.sin(morphP * Math.PI) * arcHeight;
        compileFlyingKeyBox(currX, currY, fm.key, theme, 1, 'move', records);
      }

      if (meta.hashCalc) {
        const fade = meta.isCleanup ? 1 - morphP : 1;
        if (fade > 0.02) {
          compileHashBox(0, baseY - 132, meta.hashCalc, theme, fade, records, connectors, overlays);
        }
      }

      return { guides, backConnectors, records, pointers, connectors, dots, overlays };
    }
  };

  linearprobing.LinearProbingSceneCompiler = LinearProbingSceneCompiler;
})(globalThis);
