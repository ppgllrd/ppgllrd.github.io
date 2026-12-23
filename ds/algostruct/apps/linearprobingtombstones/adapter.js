(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpt = (domains.linearprobingtombstones = domains.linearprobingtombstones || {});

  function compileFlyingKeyBox(vp, S, canvas, cx, topY, key, theme, alpha, idPrefix, fillOverride = null, textOverride = null) {
    const size = S.cell;
    const fs = vp.valueFontSize(key, 28, 'ratio');

    canvas.addRecord(
      vp.standaloneValueBox(theme, {
        id: `${idPrefix}:flying`,
        x: cx - size / 2,
        y: topY,
        w: size,
        h: size,
        radius: S.radius,
        alpha,
        fill: fillOverride || theme.FLY_BG,
        value: key,
        textColor: textOverride || theme.TEXT_ON_BRIGHT,
        font: `700 ${fs}px ${vp.FONT_VALUE}`,
        maxWidth: size - 8
      })
    );
  }

  function compileFlyingTombstoneBox(vp, S, canvas, cx, topY, theme, alpha, idPrefix) {
    const size = S.cell;
    const stroke = !theme.IS_DARK ? theme.EMPTY_STROKE : undefined;
    const fs = vp.valueFontSize('DEL', 20, 'compact');

    canvas.addRecord(
      vp.standaloneValueBox(theme, {
        id: `${idPrefix}:flying`,
        x: cx - size / 2,
        y: topY,
        w: size,
        h: size,
        radius: S.radius,
        alpha,
        fill: theme.EMPTY_FILL,
        stroke,
        lineWidth: stroke ? S.stroke.normalWidth : undefined,
        insetStroke: Boolean(stroke),
        value: 'DEL',
        textColor: theme.EMPTY_TEXT,
        font: `700 ${fs}px ${vp.FONT_VALUE}`,
        maxWidth: size - 8
      })
    );
  }

  function compileStructPanel(vc, S, canvas, x, y, data, arrowDestX, theme) {
    vc.createStructPanel(theme, canvas, {
      prefix: 'lpt:struct',
      multiRecord: true,
      x,
      y,
      header: {
        id: 'lpt:ptr:table',
        arrowId: 'lpt:ptr:table:arrow',
        label: 'hashTable',
        isGreen: false
      },
      fields: [
        {
          key: 'keys',
          label: 'keys',
          kind: 'ptr',
          externalDot: true,
          arrowId: 'lpt:struct:keys-arrow',
          target: { x: arrowDestX, y: y + S.cellCenter }
        },
        {
          key: 'size',
          label: 'size',
          kind: 'val',
          value: data.size
        },
        {
          key: 'tombstones',
          label: 'tombstones',
          kind: 'val',
          value: data.tombstones ?? 0,
          textColor: (data.tombstones ?? 0) > 0 ? theme.EMPTY_TEXT : undefined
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
  }

  function compileIteratorPanel(vp, vc, S, canvas, iterX, iterY, it, alpha, theme) {
    const cellW = S.struct.cellW;
    const cellH = S.struct.cellH;
    const rowStep = S.struct.rowStep;
    const handleOffsetX = -110;
    const handleOffsetY = -84;

    vc.createStructPanel(theme, canvas, {
      prefix: 'lpt:iter',
      multiRecord: true,
      x: iterX,
      y: iterY,
      alpha,
      header: {
        id: 'lpt:ptr:iter',
        arrowId: 'lpt:ptr:iter:arrow',
        label: 'iterator',
        offsetX: handleOffsetX,
        offsetY: handleOffsetY,
        isGreen: false
      },
      fields: [
        {
          key: 'currentIndex',
          label: 'index',
          kind: 'val',
          value: it.currentIndex,
          valueType: 'int',
          flash: Boolean(it.flashCurrentIndex),
          flashId: 'lpt:iter:flash:cur',
          flashX: iterX + cellW / 2,
          flashY: iterY + cellH / 2
        },
        {
          key: 'yielded',
          label: 'yielded',
          kind: 'val',
          value: it.yielded,
          valueType: 'int',
          flash: Boolean(it.flashYielded),
          flashId: 'lpt:iter:flash:yielded',
          flashX: iterX + cellW / 2,
          flashY: iterY + rowStep + cellH / 2
        }
      ]
    });

    if (it.cross) {
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpt:iter:cross:handle',
          x: iterX + handleOffsetX,
          y: iterY + handleOffsetY,
          w: cellW,
          h: cellH,
          alpha
        })
      );
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpt:iter:cross:cur',
          x: iterX,
          y: iterY,
          w: cellW,
          h: cellH,
          alpha
        })
      );
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpt:iter:cross:yielded',
          x: iterX,
          y: iterY + rowStep,
          w: cellW,
          h: cellH,
          alpha
        })
      );
    }
  }

  function compileArray(vp, vc, S, canvas, x, y, data, meta, morphProgress, theme, hoveredRecordId, idPrefix, prevTable = null, prevHideClusterDest = -1) {
    const L = lpt.LPT_METRICS;
    const size = L.boxSize;
    const pitch = L.cellPitch;
    const objGap = L.objGap;
    const table = data.table;
    const ca = meta.clusterAnim || null;
    const hideClusterDest =
      ca && (ca.stage === 'riseSame' || ca.stage === 'curveMove') ? ca.toIdx : -1;
    const interpolateNull = typeof core.shouldInterpolateNullPointerArrows === 'function'
      ? core.shouldInterpolateNullPointerArrows()
      : true;

    const slotMetaByIndex = new Map();
    const cells = [];

    for (let i = 0; i < data.capacity; i++) {
      const cx = x + i * pitch;
      const cy = y;
      const dotX = cx + S.cellCenter;
      const dotY = cy + S.cellCenter;
      const slot = table[i];
      const tomb = lpt.isTombstone(slot) && i !== hideClusterDest;
      const occupied = lpt.isOccupied(slot) && i !== hideClusterDest;
      const wasActiveOrTomb = Boolean(
        prevTable &&
        prevTable[i] !== null &&
        prevTable[i] !== undefined &&
        i !== prevHideClusterDest
      );
      const isSavedTomb = meta.firstTombstoneIdx === i && tomb;

      let cellColor = tomb ? theme.EMPTY_FILL : theme.NODE_PTR_BG;
      let cellStroke = tomb && !theme.IS_DARK ? theme.EMPTY_STROKE : undefined;
      let cellStrokeW = tomb && !theme.IS_DARK ? S.stroke.cellBorderWidth : undefined;
      let dotColor = tomb ? theme.EMPTY_TEXT : theme.PTR_BLUE;
      let arrowColor = tomb ? theme.EMPTY_TEXT : theme.PTR_BLUE;

      if (meta.holeIdx === i) {
        cellColor = theme.EMPTY_FILL;
        cellStroke = theme.EMPTY_STROKE;
        cellStrokeW = S.stroke.cellBorderWidth;
      }
      if (ca && ca.stage === 'markYellow' && ca.idx === i) {
        cellColor = theme.UPDATE_BG;
        cellStroke = undefined;
        cellStrokeW = 0;
      }

      if (meta.highlightIdx === i) {
        if (meta.hit) {
          cellColor = theme.FOUND;
          cellStroke = undefined;
          cellStrokeW = undefined;
          dotColor = theme.PTR_BLUE;
        } else if (meta.tombstonePlaced) {
          cellColor = theme.EMPTY_FILL;
          cellStroke = theme.DELETE;
          cellStrokeW = S.stroke.normalWidth;
          dotColor = theme.DELETE;
          arrowColor = theme.DELETE;
        } else if (meta.update) {
          cellColor = theme.UPDATE_BG;
          cellStroke = theme.DANGLING;
          cellStrokeW = S.stroke.normalWidth;
        } else if (meta.miss) {
          cellColor = theme.MISS_CELL_BG;
          dotColor = theme.TEXT_ON_SOLID;
        } else if (meta.probeCheck) {
          cellColor = theme.CHECK;
          cellStroke = tomb ? theme.EMPTY_STROKE : undefined;
          cellStrokeW = tomb ? S.stroke.normalWidth : undefined;
        }
      }

      if (isSavedTomb && meta.highlightIdx !== i) {
        cellStroke = theme.DANGLING;
        cellStrokeW = S.stroke.normalWidth;
      }

      let arrowTipX;
      let arrowTipY;
      let hasReferencedValue = false;
      let displayedValue;
      let valFill = theme.NODE_VAL_BG;
      let valStroke;
      let valLineWidth;
      let valInsetStroke;
      let valTextColor = theme.VAL_TEXT;
      let valBaseFontSize = 28;
      let extraCells;
      let hitBoxes;
      let payload;
      let tooltip = null;
      let drawInlineArrow = false;

      if (occupied) {
        hasReferencedValue = true;
        const isReconnecting = ca && ca.stage === 'reconnect' && ca.idx === i && morphProgress < 1;
        drawInlineArrow = !isReconnecting;
        if (isReconnecting) {
          const boxY = cy + size + objGap;
          arrowTipX = dotX;
          arrowTipY = dotY + (boxY - dotY) * core.easeInOut(morphProgress);
        }
        const keyVal = slot;
        displayedValue = keyVal;
        const info = lpt.hashDetails(keyVal, data.capacity);
        const dist = lpt.probeDistance(info.idx, i, data.capacity);
        const boxY = cy + size + objGap;

        if (ca && ca.stage === 'markYellow' && ca.idx === i) {
          valFill = theme.UPDATE_BG;
          valTextColor = theme.TEXT_ON_BRIGHT;
        }
        if (meta.highlightIdx === i) {
          if (meta.hit) {
            valFill = theme.FOUND;
            valTextColor = theme.FOUND_TEXT;
          } else if (meta.update) {
            valFill = theme.UPDATE_BG;
            valStroke = theme.DANGLING;
            valLineWidth = S.stroke.normalWidth;
            valTextColor = theme.TEXT_ON_BRIGHT;
          } else if (meta.probeCheck) {
            valFill = theme.CHECK;
            valTextColor = theme.CHECK_TEXT;
          }
        }

        hitBoxes = [
          { shape: 'rect', x: 0, y: 0, w: size, h: size },
          { shape: 'rect', x: 0, y: size + objGap, w: size, h: size }
        ];

        if (dist > 0) {
          const bw = 48;
          const bh = 16;
          const badgeOffsetX = size / 2 - bw / 2;
          const badgeOffsetY = size + objGap + size + 6;
          extraCells = [
            vp.rectCell({
              offsetX: badgeOffsetX,
              offsetY: badgeOffsetY,
              w: bw,
              h: bh,
              radius: 5,
              fill: theme.DIST_BADGE_BG,
              stroke: theme.DIST_BADGE_BORDER,
              lineWidth: 1,
              insetStroke: true,
              text: `h:${info.idx} +${dist}`,
              textColor: theme.DIST_BADGE_TEXT,
              font: `700 10px ${S.fonts.codeFamily}`,
              maxWidth: bw - 4
            })
          ];
          hitBoxes.push({ shape: 'rect', x: badgeOffsetX, y: badgeOffsetY, w: bw, h: bh });
        }

        payload = {
          kind: 'key',
          key: keyVal,
          index: i,
          hash: info.idx,
          dist,
          desc: info.desc
        };
        tooltip = {
          text: `${info.desc} | Stored at [${i}] (dist: +${dist})`,
          color: theme.RING_FOCUS,
          anchorY: boxY - 4
        };
      } else if (tomb) {
        hasReferencedValue = true;
        drawInlineArrow = true;
        displayedValue = 'DEL';
        valFill = theme.EMPTY_FILL;
        valStroke = isSavedTomb
          ? theme.DANGLING
          : meta.highlightIdx === i && meta.tombstonePlaced
            ? theme.DELETE
            : !theme.IS_DARK
              ? theme.EMPTY_STROKE
              : undefined;
        valLineWidth = valStroke ? S.stroke.normalWidth : undefined;
        valInsetStroke = Boolean(valStroke);
        valTextColor = theme.EMPTY_TEXT;
        valBaseFontSize = 20;

        if (meta.highlightIdx === i && meta.probeCheck) {
          valFill = theme.CHECK;
          valTextColor = theme.CHECK_TEXT;
          valStroke = !theme.IS_DARK ? theme.EMPTY_STROKE : undefined;
          valLineWidth = valStroke ? S.stroke.normalWidth : undefined;
          valInsetStroke = Boolean(valStroke);
        }

        const bw = isSavedTomb ? 46 : 42;
        const bh = 16;
        const badgeOffsetX = size / 2 - bw / 2;
        const badgeOffsetY = size + objGap + size + 6;
        extraCells = [
          vp.rectCell({
            offsetX: badgeOffsetX,
            offsetY: badgeOffsetY,
            w: bw,
            h: bh,
            radius: 5,
            fill: isSavedTomb ? theme.UPDATE_BG : theme.EMPTY_FILL,
            stroke: isSavedTomb ? theme.DANGLING : theme.IS_DARK ? theme.TRANSPARENT : theme.EMPTY_STROKE,
            lineWidth: isSavedTomb || !theme.IS_DARK ? 1 : 0,
            insetStroke: true,
            text: isSavedTomb ? 'SAVE' : 'TOMB',
            textColor: isSavedTomb ? theme.TEXT_ON_BRIGHT : theme.EMPTY_TEXT,
            font: `700 10px ${S.fonts.codeFamily}`,
            maxWidth: bw - 4
          })
        ];

        hitBoxes = [
          { shape: 'rect', x: 0, y: 0, w: size, h: size },
          { shape: 'rect', x: 0, y: size + objGap, w: size, h: size },
          { shape: 'rect', x: badgeOffsetX, y: badgeOffsetY, w: bw, h: bh }
        ];

        payload = {
          kind: 'tombstone',
          index: i
        };
        tooltip = {
          text: isSavedTomb
            ? `Saved tombstone at [${i}] — will be reused if no duplicate is found`
            : `Tombstone (DEL) at [${i}] — deleted slot that keeps probe chains intact`,
          color: theme.EMPTY_STROKE,
          anchorY: cy + size + objGap - 4
        };
      } else if (wasActiveOrTomb && interpolateNull && morphProgress < 0.96) {
        const boxY = dotY + L.dataOffsetY;
        arrowTipX = dotX;
        arrowTipY = boxY + (dotY - boxY) * morphProgress;
      }

      slotMetaByIndex.set(i, {
        hasReferencedValue,
        drawInlineArrow,
        displayedValue,
        cellColor,
        cellStroke,
        cellStrokeW,
        dotColor,
        arrowColor,
        valFill,
        valStroke,
        valLineWidth,
        valInsetStroke,
        valTextColor,
        valBaseFontSize,
        extraCells,
        hitBoxes,
        payload,
        tooltip,
        tomb
      });

      cells.push({
        id: i,
        i,
        v: occupied ? slot : tomb ? 'DEL' : '?',
        x: cx,
        y: cy,
        arrowTipX,
        arrowTipY
      });

      if (meta.highlightIdx === i && meta.miss) {
        canvas.addOverlay(
          vp.flashOverlay('ring', {
            id: `${idPrefix}:miss-ring:${i}`,
            x: dotX,
            y: dotY,
            r: 16,
            color: theme.DELETE,
            stroke: theme.DELETE,
            lineWidth: S.stroke.normalWidth,
            alpha: 1
          })
        );
      }

      if (meta.rehashMode && idPrefix === 'old' && (meta.discardedIndices || []).includes(i)) {
        canvas.addOverlay(
          vp.flashOverlay('cross', {
            id: `${idPrefix}:discard:${i}`,
            x: cx,
            y: cy + size + objGap,
            w: size,
            h: size,
            alpha: 1
          })
        );
      }
    }

    vc.createObjectArray(theme, canvas, {
      idPrefix: `${idPrefix}:cell`,
      cellW: size,
      cellCenter: S.cellCenter,
      objGap,
      radius: S.radius,
      dotR: S.dotR,
      indexLabelGap: 12,
      indexFont: S.fonts.indexLabel,
      arrowHead: S.stroke.arrowHeadLength,
      normalLineWidth: S.stroke.normalWidth,
      hoveredRecordId,
      cells,
      resolveCell(cell, isHovered) {
        const info = slotMetaByIndex.get(cell.i);
        return {
          hasReferencedValue: info.hasReferencedValue,
          hasUnreachableValue: false,
          displayedValue: info.displayedValue,
          fill: info.cellColor,
          stroke: info.cellStroke,
          lineWidth: info.cellStrokeW,
          dotColor: info.dotColor,
          arrowColor: info.arrowColor,
          arrowWidth: S.stroke.normalWidth,
          arrowId: `${idPrefix}:ref:${cell.i}`,
          drawInlineArrow: info.hasReferencedValue && info.drawInlineArrow,
          valFill: info.valFill,
          valStroke: info.valStroke,
          valLineWidth: info.valLineWidth,
          valInsetStroke: info.valInsetStroke,
          valTextColor: info.valTextColor,
          valBaseFontSize: info.valBaseFontSize,
          valFontMode: info.tomb ? 'compact' : 'ratio',
          valMaxWidth: size - 8,
          extraCells: info.extraCells,
          hitBoxes: info.hitBoxes,
          canInteract: idPrefix === 'main' && info.hasReferencedValue,
          ringColor: idPrefix === 'main' && info.hasReferencedValue && isHovered
            ? info.tomb ? theme.EMPTY_STROKE : theme.RING_FOCUS
            : null,
          ringRadius: S.radius + 2,
          payload: info.payload,
          tooltip: info.tooltip
        };
      }
    });

    if (!meta.rehashMode) {
      const arrowY = y - 36;
      if (meta.startProbeIdx !== undefined) {
        const ax = x + meta.startProbeIdx * pitch + S.cellCenter;
        canvas.addConnector(
          vp.pointerArrow({
            id: `${idPrefix}:probe-start`,
            x1: ax,
            y1: arrowY - 36,
            x2: ax,
            y2: arrowY,
            color: theme.VISIT,
            lineWidth: S.stroke.normalWidth,
            head: S.stroke.arrowHeadLength,
            alpha: 1
          })
        );
      }

      (meta.probeArrows || []).forEach((arrow, pIdx) => {
        const idx1 = arrow.from;
        const idx2 = arrow.to;
        const x1 = x + idx1 * pitch + (2 * size) / 3;
        const x2 = x + idx2 * pitch + S.cellCenter;

        if (Math.abs(idx2 - idx1) > 1 && idx2 < idx1) {
          canvas.addConnector(
            vp.connector({
              id: `${idPrefix}:probe-wrap-out:${pIdx}`,
              route: 'quadArc',
              x1,
              y1: arrowY,
              cpX: x1 + 32,
              cpY: arrowY - 58,
              x2: x1 + 60,
              y2: arrowY - 10,
              color: theme.VISIT,
              lineWidth: S.stroke.normalWidth,
              showHead: false,
              alpha: 1
            })
          );
          canvas.addConnector(
            vp.connector({
              id: `${idPrefix}:probe-wrap-in:${pIdx}`,
              route: 'quadArc',
              x1: x2 - 30,
              y1: arrowY - 10,
              cpX: x2 - 15,
              cpY: arrowY - 40,
              x2,
              y2: arrowY,
              color: theme.VISIT,
              lineWidth: S.stroke.normalWidth,
              showHead: true,
              head: S.stroke.arrowHeadLength,
              alpha: 1
            })
          );
        } else {
          const midX = (x1 + x2) / 2;
          const cpY = arrowY - 50;
          canvas.addConnector(
            vp.connector({
              id: `${idPrefix}:probe-arc:${pIdx}`,
              route: 'quadArc',
              x1,
              y1: arrowY,
              cpX: midX,
              cpY,
              x2,
              y2: arrowY,
              color: theme.VISIT,
              lineWidth: S.stroke.normalWidth,
              showHead: true,
              head: S.stroke.arrowHeadLength,
              alpha: 1
            })
          );
        }
      });

      if (meta.reuseArrow) {
        const { from, to } = meta.reuseArrow;
        const fx = x + from * pitch + S.cellCenter;
        const tx = x + to * pitch + S.cellCenter;
        const sy = y + size + objGap + size + 30;
        if (from > to) {
          const midX = (fx + tx) / 2;
          const cpY = sy + Math.min(72, 30 + (from - to) * 14);
          canvas.addConnector(
            vp.connector({
              id: `${idPrefix}:reuse-arc`,
              route: 'quadArc',
              dashed: true,
              x1: fx,
              y1: sy,
              cpX: midX,
              cpY,
              x2: tx,
              y2: sy + 2,
              color: theme.DANGLING,
              lineWidth: S.stroke.normalWidth,
              showHead: true,
              head: S.stroke.arrowHeadLength,
              alpha: 1
            })
          );
        } else {
          canvas.addConnector(
            vp.connector({
              id: `${idPrefix}:reuse-wrap-out`,
              route: 'quadArc',
              dashed: true,
              x1: fx,
              y1: sy,
              cpX: fx - 28,
              cpY: sy + 44,
              x2: fx - 56,
              y2: sy + 12,
              color: theme.DANGLING,
              lineWidth: S.stroke.normalWidth,
              showHead: false,
              alpha: 1
            })
          );
          canvas.addConnector(
            vp.connector({
              id: `${idPrefix}:reuse-wrap-in`,
              route: 'quadArc',
              dashed: true,
              x1: tx + 36,
              y1: sy + 16,
              cpX: tx + 18,
              cpY: sy + 38,
              x2: tx,
              y2: sy + 2,
              color: theme.DANGLING,
              lineWidth: S.stroke.normalWidth,
              showHead: true,
              head: S.stroke.arrowHeadLength,
              alpha: 1
            })
          );
        }
      }
    }
  }

  const LinearProbingTombstonesSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return lpt.LinearProbingTombstonesLayout.getBounds(null);
    },

    buildScene(ctx) {
      const S = core.VISUAL_STANDARD;
      const L = lpt.LPT_METRICS;
      const arrayWidth = lpt.LinearProbingTombstonesLayout.arrayWidth;
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const { snapA, snapB, rawMorphProgress, playbackState, theme, hoveredRecordId } = ctx;
      const isActive = Boolean(
        snapB && (playbackState === 'MORPH' || playbackState === 'WAITING' || playbackState === 'STEP_WAIT')
      );
      const activeSnap = snapB || snapA;
      const canvas = vp.createSceneCanvas({ trackOrder: true });

      if (!activeSnap?.state) {
        return canvas.build({
          guides: [],
          backConnectors: [],
          bounds: lpt.LinearProbingTombstonesLayout.getBounds(null)
        });
      }

      const data = activeSnap.state;
      const meta = activeSnap.meta || {};
      const pitch = L.cellPitch;
      const morphP = isActive ? (playbackState === 'MORPH' ? rawMorphProgress : 1) : 1;
      const baseY = 0;

      if (meta.rehashMode) {
        const oldW = arrayWidth(meta.oldCapacity);
        const newW = arrayWidth(data.capacity);
        const oldTableX = -oldW / 2;
        const oldTableY = baseY - 245;
        const newTableX = -newW / 2;
        const newTableY = baseY + 55;

        canvas.addOverlay(
          vp.textLabel({
            id: 'lpt:rehash:old-lbl',
            x: oldTableX - 22,
            y: oldTableY + S.cellCenter,
            text: 'Old Table',
            font: S.fonts.sceneLabel,
            align: 'right',
            baseline: 'middle',
            color: theme.TEXT_MUTED,
            alpha: 1
          })
        );

        const oldTableDisplay = [...(meta.oldTable || [])];
        (meta.processedIndices || []).forEach(idx => {
          oldTableDisplay[idx] = null;
        });
        if (meta.phase === 'FLYING' && meta.flyingNode) {
          oldTableDisplay[meta.flyingNode.fromIdx] = null;
        }
        compileArray(
          vp,
          vc,
          S,
          canvas,
          oldTableX,
          oldTableY,
          { capacity: meta.oldCapacity, table: oldTableDisplay },
          { isCleanup: true, rehashMode: true, discardedIndices: meta.discardedIndices || [] },
          morphP,
          theme,
          null,
          'old'
        );

        const arrowY1 = oldTableY + L.boxSize + L.objGap + L.boxSize + 33;
        const arrowY2 = newTableY - 32;
        canvas.addConnector(
          vp.pointerArrow({
            id: 'lpt:rehash:arrow',
            x1: 0,
            y1: arrowY1,
            x2: 0,
            y2: arrowY2,
            color: theme.TEXT_MUTED,
            lineWidth: S.stroke.normalWidth,
            head: S.stroke.arrowHeadLength,
            alpha: 1
          })
        );
        const caption =
          meta.rehashReason === 'purge'
            ? `Purging Tombstones (${meta.oldCapacity} → ${data.capacity})`
            : `Rehashing (${meta.oldCapacity} → ${data.capacity})`;
        canvas.addOverlay(
          vp.textLabel({
            id: 'lpt:rehash:caption',
            x: 14,
            y: (arrowY1 + arrowY2) / 2,
            text: caption,
            font: S.fonts.callout,
            align: 'left',
            baseline: 'middle',
            color: theme.TEXT_MUTED,
            alpha: 1
          })
        );

        canvas.addOverlay(
          vp.textLabel({
            id: 'lpt:rehash:new-lbl',
            x: newTableX - 22,
            y: newTableY + S.cellCenter,
            text: 'New Table',
            font: S.fonts.sceneLabel,
            align: 'right',
            baseline: 'middle',
            color: theme.POSITIVE_LABEL,
            alpha: 1
          })
        );

        const newTableDisplay = [...data.table];
        if (
          meta.phase === 'FLYING' &&
          meta.flyingNode &&
          newTableDisplay[meta.flyingNode.toIdx] === meta.flyingNode.key
        ) {
          newTableDisplay[meta.flyingNode.toIdx] = null;
        }
        compileArray(
          vp,
          vc,
          S,
          canvas,
          newTableX,
          newTableY,
          { capacity: data.capacity, table: newTableDisplay },
          { isCleanup: true, rehashMode: true },
          morphP,
          theme,
          null,
          'new'
        );

        if (meta.phase === 'FLYING' && meta.flyingNode) {
          const fNode = meta.flyingNode;
          const srcX = oldTableX + fNode.fromIdx * pitch + S.cellCenter;
          const srcY = oldTableY + L.boxSize + L.objGap;
          const destX = newTableX + fNode.toIdx * pitch + S.cellCenter;
          const destY = newTableY + L.boxSize + L.objGap;
          const ease = core.easeInOut(morphP);
          const currX = core.lerp(srcX, destX, ease) + Math.sin(morphP * Math.PI) * 28;
          const currY = core.lerp(srcY, destY, ease);
          compileFlyingKeyBox(vp, S, canvas, currX, currY, fNode.key, theme, 1, 'rehash');
        }

        return canvas.build({
          guides: [],
          backConnectors: [],
          useDrawOrder: true,
          bounds: lpt.LinearProbingTombstonesLayout.resolve(activeSnap).bounds
        });
      }

      const arrayW = arrayWidth(data.capacity);
      const startX = -arrayW / 2;
      const sx = startX - L.leftPanelW;
      compileStructPanel(vc, S, canvas, sx, baseY, data, startX, theme);

      const prevTable =
        !meta.rehashMode && playbackState === 'MORPH' && snapA?.state?.table && !snapA?.meta?.rehashMode
          ? snapA.state.table
          : null;
      const prevCA = snapA?.meta?.clusterAnim;
      const prevHideClusterDest =
        prevCA && (prevCA.stage === 'riseSame' || prevCA.stage === 'curveMove')
          ? prevCA.toIdx
          : -1;
      compileArray(
        vp,
        vc,
        S,
        canvas,
        startX,
        baseY,
        data,
        meta,
        morphP,
        theme,
        hoveredRecordId,
        'main',
        prevTable,
        prevHideClusterDest
      );

      if (meta.clusterAnim) {
        const ca = meta.clusterAnim;
        const valY = baseY + L.boxSize + L.objGap;
        // Sits cleanly below any displacement badges (badge ends at valY + L.boxSize + 22)
        const dropY = valY + L.boxSize + 42;
        const ease = core.easeInOut(morphP);

        if (ca.stage === 'tombstoneDisconnect') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          compileFlyingTombstoneBox(vp, S, canvas, cx, valY, theme, 1, 'cluster-del');
        } else if (ca.stage === 'tombstoneFade') {
          const alpha = Math.max(0, 1 - morphP);
          if (alpha > 0.02) {
            const cx = startX + ca.idx * pitch + S.cellCenter;
            compileFlyingTombstoneBox(vp, S, canvas, cx, valY, theme, alpha, 'cluster-del');
          }
        } else if (ca.stage === 'disconnect') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          compileFlyingKeyBox(vp, S, canvas, cx, valY, ca.key, theme, 1, 'cluster-move', theme.UPDATE_BG, theme.TEXT_ON_BRIGHT);
        } else if (ca.stage === 'dropDown') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          const currY = core.lerp(valY, dropY, ease);
          compileFlyingKeyBox(vp, S, canvas, cx, currY, ca.key, theme, 1, 'cluster-move', theme.UPDATE_BG, theme.TEXT_ON_BRIGHT);
        } else if (ca.stage === 'holdBottom') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          compileFlyingKeyBox(vp, S, canvas, cx, dropY, ca.key, theme, 1, 'cluster-move', theme.UPDATE_BG, theme.TEXT_ON_BRIGHT);
        } else if (ca.stage === 'riseSame') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          const currY = core.lerp(dropY, valY, ease);
          compileFlyingKeyBox(vp, S, canvas, cx, currY, ca.key, theme, 1, 'cluster-move', theme.UPDATE_BG, theme.TEXT_ON_BRIGHT);
        } else if (ca.stage === 'curveMove') {
          const srcX = startX + ca.fromIdx * pitch + S.cellCenter;
          const destX = startX + ca.toIdx * pitch + S.cellCenter;
          const currX = core.lerp(srcX, destX, ease);
          const arcDrop = Math.min(54, 24 + Math.abs(ca.toIdx - ca.fromIdx) * 6);
          const currY = core.lerp(dropY, valY, ease) + Math.sin(morphP * Math.PI) * arcDrop;
          compileFlyingKeyBox(vp, S, canvas, currX, currY, ca.key, theme, 1, 'cluster-move', theme.UPDATE_BG, theme.TEXT_ON_BRIGHT);
        }
      }

      const prevIter = playbackState === 'MORPH' ? snapA?.meta?.iterator : null;
      const nextIter = meta.iterator || null;
      if (nextIter || prevIter) {
        const iterData = nextIter || prevIter;
        const fade = AlgoStruct.families.hash.computeFadeAlpha(
          prevIter,
          nextIter,
          playbackState === 'MORPH',
          morphP
        );
        if (fade > 0.02) {
          const clampIdx = idx => Math.max(0, Math.min(data.capacity, idx ?? 0));
          const xForIdx = idx => startX + clampIdx(idx) * pitch;
          let iterX;
          if (prevIter && nextIter && playbackState === 'MORPH') {
            iterX = core.lerp(
              xForIdx(prevIter.currentIndex),
              xForIdx(nextIter.currentIndex),
              core.easeInOut(morphP)
            );
          } else {
            iterX = xForIdx(iterData.currentIndex);
          }
          const iterY = baseY - 220;
          compileIteratorPanel(vp, vc, S, canvas, iterX, iterY, iterData, fade, theme);

          if (iterData.activeKey !== undefined && iterData.currentIndex < data.capacity) {
            canvas.addOverlay(
              vp.flashOverlay('circleFlash', {
                id: 'lpt:iter:flash:next',
                x: startX + iterData.currentIndex * pitch + S.cellCenter,
                y: baseY + L.boxSize + L.objGap + L.boxSize / 2,
                r: S.flashRadius,
                alpha: fade
              })
            );
          }
        }
      }

      if (meta.hashCalc) {
        const fade = meta.isCleanup ? 1 - morphP : 1;
        if (fade > 0.02) {
          vc.createHashBox(theme, canvas, {
            idPrefix: 'lpt:hash',
            centerX: 0,
            y: baseY - 148,
            key: meta.hashCalc.key,
            hash: meta.hashCalc.hash,
            alpha: fade
          });
        }
      }

      return canvas.build({
        guides: [],
        backConnectors: [],
        useDrawOrder: true,
        bounds: lpt.LinearProbingTombstonesLayout.resolve(activeSnap).bounds
      });
    }
  });

  lpt.LinearProbingTombstonesSceneCompiler = LinearProbingTombstonesSceneCompiler;
})(globalThis);
