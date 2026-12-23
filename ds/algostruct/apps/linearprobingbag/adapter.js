(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpb = (domains.linearprobingbag = domains.linearprobingbag || {});

  function compileFlyingEntryUnit(vp, S, L, canvas, cx, topY, entry, theme, alpha, idPrefix, styleOverride = null) {
    const entryLeft = cx - L.entryW / 2;
    const entryMidY = topY + L.entryH / 2;
    const elemDotX = entryLeft + L.entryPtrW / 2;
    const countOffsetX = L.entryPtrW + L.entryCellGap;
    const elemX = elemDotX - L.elemBoxW / 2;
    const elemY = topY + L.elemOffsetY;
    const radius = Math.min(S.radius, 6);
    const elemStr = String(entry.elem ?? '');
    const countStr = String(entry.count ?? 1);

    const borderless = Boolean(styleOverride?.borderless);
    const stroke = borderless ? undefined : theme.DANGLING;
    const lineWidth = borderless ? undefined : S.stroke.normalWidth;
    const ptrFill = styleOverride?.ptrFill || theme.FLY_BG;
    const countFill = styleOverride?.countFill || theme.NODE_VAL_BG;
    const countTextColor = styleOverride?.countTextColor || theme.VAL_TEXT;
    const elemFill = styleOverride?.elemFill || theme.FLY_BG;
    const elemTextColor = styleOverride?.elemTextColor || theme.TEXT_ON_BRIGHT;

    canvas.addRecord(
      vp.recordBox({
        id: `${idPrefix}:flying:entry`,
        x: entryLeft,
        y: topY,
        w: L.entryW,
        h: L.entryH,
        alpha,
        cells: [
          vp.pointerCell(theme, {
            offsetX: 0,
            offsetY: 0,
            w: L.entryPtrW,
            h: L.entryH,
            radius,
            fill: ptrFill,
            stroke,
            lineWidth,
            insetStroke: !borderless,
            dotColor: theme.PTR_BLUE,
            dotR: L.dotR
          }),
          vp.valueCell(theme, {
            offsetX: countOffsetX,
            offsetY: 0,
            w: L.entryCountW,
            h: L.entryH,
            radius,
            fill: countFill,
            stroke,
            lineWidth,
            insetStroke: !borderless,
            value: countStr,
            valueType: 'int',
            textColor: countTextColor,
            font: `700 ${vp.valueFontSize(countStr, 15, 'compact')}px ${vp.FONT_VALUE}`
          })
        ]
      })
    );

    canvas.addConnector(
      vp.pointerArrow({
        id: `${idPrefix}:flying:earrow`,
        x1: elemDotX,
        y1: entryMidY,
        x2: elemDotX,
        y2: elemY,
        color: theme.PTR_BLUE,
        lineWidth: S.stroke.normalWidth,
        head: L.entryArrowHead,
        alpha
      })
    );

    canvas.addRecord(
      vp.standaloneValueBox(theme, {
        id: `${idPrefix}:flying:elem`,
        x: elemX,
        y: elemY,
        w: L.elemBoxW,
        h: L.elemBoxH,
        radius: S.radius,
        alpha,
        fill: elemFill,
        stroke,
        lineWidth,
        value: elemStr,
        textColor: elemTextColor,
        font: `700 ${vp.valueFontSize(elemStr, 18, 'compact')}px ${vp.FONT_VALUE}`,
        maxWidth: L.elemBoxW - 6
      })
    );
  }

  function compileStructPanel(vc, S, canvas, x, y, data, arrowDestX, theme) {
    vc.createStructPanel(theme, canvas, {
      prefix: 'lpb:struct',
      multiRecord: true,
      x,
      y,
      header: {
        id: 'lpb:ptr:bag',
        arrowId: 'lpb:ptr:bag:arrow',
        label: 'hashBag',
        isGreen: false
      },
      fields: [
        {
          key: 'table',
          label: 'table',
          kind: 'ptr',
          externalDot: true,
          arrowId: 'lpb:struct:table-arrow',
          target: { x: arrowDestX, y: y + S.cellCenter }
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
  }

  function compileIteratorPanel(vp, vc, S, canvas, iterX, iterY, it, alpha, theme) {
    const cellW = S.struct.cellW;
    const cellH = S.struct.cellH;
    const rowStep = S.struct.rowStep;
    const handleOffsetX = -110;
    const handleOffsetY = -84;

    vc.createStructPanel(theme, canvas, {
      prefix: 'lpb:iter',
      multiRecord: true,
      x: iterX,
      y: iterY,
      alpha,
      header: {
        id: 'lpb:ptr:iter',
        arrowId: 'lpb:ptr:iter:arrow',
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
          flashId: 'lpb:iter:flash:cur',
          flashX: iterX + cellW / 2,
          flashY: iterY + cellH / 2
        },
        {
          key: 'copies',
          label: 'copies',
          kind: 'val',
          value: it.copies ?? 0,
          valueType: 'int',
          flash: Boolean(it.flashCopies),
          flashId: 'lpb:iter:flash:copies',
          flashX: iterX + cellW / 2,
          flashY: iterY + rowStep + cellH / 2
        },
        {
          key: 'yielded',
          label: 'yielded',
          kind: 'val',
          value: it.yielded,
          valueType: 'int',
          flash: Boolean(it.flashYielded),
          flashId: 'lpb:iter:flash:yielded',
          flashX: iterX + cellW / 2,
          flashY: iterY + rowStep * 2 + cellH / 2
        }
      ]
    });

    if (it.cross) {
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpb:iter:cross:handle',
          x: iterX + handleOffsetX,
          y: iterY + handleOffsetY,
          w: cellW,
          h: cellH,
          alpha
        })
      );
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpb:iter:cross:cur',
          x: iterX,
          y: iterY,
          w: cellW,
          h: cellH,
          alpha
        })
      );
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpb:iter:cross:copies',
          x: iterX,
          y: iterY + rowStep,
          w: cellW,
          h: cellH,
          alpha
        })
      );
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpb:iter:cross:yielded',
          x: iterX,
          y: iterY + rowStep * 2,
          w: cellW,
          h: cellH,
          alpha
        })
      );
    }
  }

  function isSlotGroupHovered(hoveredRecordId, idPrefix, index, entryId) {
    if (idPrefix !== 'main' || !hoveredRecordId) return false;
    return (
      hoveredRecordId === `main:cell:${index}` ||
      (entryId != null &&
        (hoveredRecordId === `main:entry:${entryId}` ||
          hoveredRecordId === `main:elem:${entryId}`))
    );
  }

  function compileArray(
    vp,
    S,
    canvas,
    x,
    y,
    data,
    meta,
    morphProgress,
    theme,
    hoveredRecordId,
    idPrefix,
    prevTable = null,
    prevHideFlyingDest = -1
  ) {
    const L = lpb.LPB_METRICS;
    const size = L.boxSize;
    const pitch = L.cellPitch;
    const objGap = L.objGap;
    const table = data.table;
    const ca = meta.clusterAnim || null;
    const hideClusterDest =
      ca && (ca.stage === 'riseSame' || ca.stage === 'curveMove') ? ca.toIdx : -1;
    const hideFlyingDest =
      meta.flyingMove && morphProgress < 1
        ? meta.flyingMove.toIdx
        : hideClusterDest;
    const interpolateNull = typeof core.shouldInterpolateNullPointerArrows === 'function'
      ? core.shouldInterpolateNullPointerArrows()
      : true;

    for (let i = 0; i < data.capacity; i++) {
      const cx = x + i * pitch;
      const cy = y;
      const dotX = cx + S.cellCenter;
      const dotY = cy + S.cellCenter;

      let cellColor = theme.STRUCT_ELEM_PTR_BG;
      let cellStroke;
      let cellStrokeW;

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
        } else if (meta.increment) {
          cellColor = theme.NEW;
          cellStroke = theme.NODE_VAL_STROKE;
          cellStrokeW = S.stroke.normalWidth;
        } else if (meta.decrement) {
          cellColor = theme.DELETE;
        } else if (meta.miss) {
          cellColor = theme.MISS_CELL_BG;
        } else if (meta.probeCheck) {
          cellColor = theme.CHECK;
        }
      }

      const rawEntry = table[i];
      const occupied = rawEntry !== null && rawEntry !== undefined && i !== hideFlyingDest;
      const prevEntry = prevTable ? prevTable[i] : null;
      const wasOccupied = Boolean(prevEntry && i !== prevHideFlyingDest);
      const entry = occupied ? rawEntry : null;

      let payload = null;
      let tooltip = null;
      let info = null;
      let dist = 0;
      const entryTopY = cy + size + objGap;

      if (occupied) {
        info = lpb.hashDetails(entry.elem, data.capacity);
        dist = lpb.probeDistance(info.idx, i, data.capacity);
        payload = {
          entryId: entry.id,
          elem: entry.elem,
          count: entry.count,
          index: i,
          hash: info.idx,
          dist,
          desc: info.desc
        };
        tooltip = {
          text: `'${entry.elem}' (×${entry.count}) | ${info.desc} | Stored at [${i}] (dist: +${dist})`,
          color: theme.RING_FOCUS,
          anchorY: entryTopY - 4
        };
      }

      const isGroupHovered = occupied && isSlotGroupHovered(hoveredRecordId, idPrefix, i, entry.id);
      const canInteract = idPrefix === 'main' && occupied;
      const slotDotColor = meta.highlightIdx === i && meta.miss ? theme.TEXT_ON_SOLID : theme.PTR_BLUE;

      const slotCell = vp.pointerCell(theme, {
        offsetX: 0,
        offsetY: 0,
        w: size,
        h: size,
        radius: S.radius,
        fill: cellColor,
        stroke: cellStroke,
        lineWidth: cellStrokeW,
        dotColor: slotDotColor,
        dotR: S.dotR,
        index: i,
        indexLabelOpts: {
          offsetY: 12,
          font: S.fonts.indexLabel,
          color: theme.TEXT_DARK
        }
      });

      canvas.addRecord(
        vp.recordBox({
          id: `${idPrefix}:cell:${i}`,
          x: cx,
          y: cy,
          w: size,
          h: size,
          interactive: canInteract,
          payload,
          tooltip,
          ringColor: isGroupHovered ? theme.RING_FOCUS : null,
          ringRadius: S.radius + 2,
          cells: [slotCell]
        })
      );

      if (occupied) {
        const entryLeft = dotX - L.entryW / 2;
        const entryMidY = entryTopY + L.entryH / 2;
        const countOffsetX = L.entryPtrW + L.entryCellGap;
        const elemDotX = entryLeft + L.entryPtrW / 2;
        const elemX = elemDotX - L.elemBoxW / 2;
        const elemY = entryTopY + L.elemOffsetY;
        const countX = entryLeft + countOffsetX;
        const entryRadius = Math.min(S.radius, 6);

        let ptrFill = theme.NODE_PTR_BG;
        let ptrStroke;
        let ptrStrokeW;

        let countFill = theme.NODE_VAL_BG;
        let countStroke;
        let countStrokeW;
        let countTextColor = theme.VAL_TEXT;

        let elemFill = theme.NODE_VAL_BG;
        let elemStroke;
        let elemStrokeW;
        let elemTextColor = theme.VAL_TEXT;

        if (ca && ca.stage === 'markYellow' && ca.idx === i) {
          ptrFill = theme.UPDATE_BG;
          countFill = theme.UPDATE_BG;
          countTextColor = theme.TEXT_ON_BRIGHT;
          elemFill = theme.UPDATE_BG;
          elemTextColor = theme.TEXT_ON_BRIGHT;
        }
        if (meta.highlightIdx === i) {
          if (meta.hit) {
            elemFill = theme.FOUND;
            elemTextColor = theme.FOUND_TEXT;
            if (meta.lookupKind === 'occurrences') {
              countFill = theme.FOUND;
              countTextColor = theme.FOUND_TEXT;
            }
          } else if (meta.increment) {
            elemFill = theme.FOUND;
            elemTextColor = theme.FOUND_TEXT;
            countFill = theme.NEW;
            countStroke = theme.NODE_VAL_STROKE;
            countStrokeW = S.stroke.normalWidth;
            countTextColor = theme.TEXT_ON_SOLID;
          } else if (meta.decrement) {
            countFill = theme.DELETE;
            countTextColor = theme.TEXT_ON_SOLID;
          } else if (meta.probeCheck) {
            elemFill = theme.CHECK;
            elemTextColor = theme.CHECK_TEXT;
          }
        }

        // Slot -> Entry arrow (grows smoothly during cluster reconnect)
        const isReconnecting = ca && ca.stage === 'reconnect' && ca.idx === i && morphProgress < 1;
        const slotArrowTipY = isReconnecting
          ? dotY + (entryTopY - dotY) * core.easeInOut(morphProgress)
          : entryTopY;
        canvas.addConnector(
          vp.pointerArrow({
            id: `${idPrefix}:slot-arrow:${i}`,
            x1: dotX,
            y1: dotY,
            x2: dotX,
            y2: slotArrowTipY,
            color: theme.PTR_BLUE,
            lineWidth: S.stroke.normalWidth,
            head: S.stroke.arrowHeadLength,
            alpha: 1
          })
        );

        // Entry<T> [elem* | count]
        const countStr = String(entry.count);
        canvas.addRecord(
          vp.recordBox({
            id: `${idPrefix}:entry:${entry.id}`,
            x: entryLeft,
            y: entryTopY,
            w: L.entryW,
            h: L.entryH,
            interactive: canInteract,
            payload,
            tooltip,
            ringColor: isGroupHovered ? theme.RING_FOCUS : null,
            ringRadius: entryRadius + 2,
            cells: [
              vp.pointerCell(theme, {
                offsetX: 0,
                offsetY: 0,
                w: L.entryPtrW,
                h: L.entryH,
                radius: entryRadius,
                fill: ptrFill,
                stroke: ptrStroke,
                lineWidth: ptrStrokeW,
                insetStroke: Boolean(ptrStroke),
                dotColor: theme.PTR_BLUE,
                dotR: L.dotR
              }),
              vp.valueCell(theme, {
                offsetX: countOffsetX,
                offsetY: 0,
                w: L.entryCountW,
                h: L.entryH,
                radius: entryRadius,
                fill: countFill,
                stroke: countStroke,
                lineWidth: countStrokeW,
                insetStroke: Boolean(countStroke),
                value: countStr,
                valueType: 'int',
                textColor: countTextColor,
                font: `700 ${vp.valueFontSize(countStr, 15, 'compact')}px ${vp.FONT_VALUE}`
              })
            ]
          })
        );

        // elem* -> Element vertical arrow
        canvas.addConnector(
          vp.pointerArrow({
            id: `${idPrefix}:elem-arrow:${entry.id}`,
            x1: elemDotX,
            y1: entryMidY,
            x2: elemDotX,
            y2: elemY,
            color: theme.PTR_BLUE,
            lineWidth: S.stroke.normalWidth,
            head: L.entryArrowHead,
            alpha: 1
          })
        );

        // Element box
        const elemStr = String(entry.elem);
        canvas.addRecord(
          vp.recordBox({
            id: `${idPrefix}:elem:${entry.id}`,
            x: elemX,
            y: elemY,
            w: L.elemBoxW,
            h: L.elemBoxH,
            interactive: canInteract,
            payload,
            tooltip,
            ringColor: isGroupHovered ? theme.RING_FOCUS : null,
            ringRadius: S.radius + 2,
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: L.elemBoxW,
                h: L.elemBoxH,
                radius: S.radius,
                fill: elemFill,
                stroke: elemStroke,
                lineWidth: elemStrokeW,
                insetStroke: Boolean(elemStroke),
                text: elemStr,
                textColor: elemTextColor,
                font: `700 ${vp.valueFontSize(elemStr, 18, 'compact')}px ${vp.FONT_VALUE}`,
                maxWidth: L.elemBoxW - 6
              })
            ]
          })
        );

        if (meta.flashCountId === entry.id) {
          canvas.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `${idPrefix}:flash:count:${entry.id}`,
              x: countX - 3,
              y: entryTopY - 3,
              w: L.entryCountW + 6,
              h: L.entryH + 6
            })
          );
        }

        if (dist > 0) {
          const badgeX = dotX - L.badgeW / 2;
          const badgeY = entryTopY + L.badgeOffsetY;
          canvas.addRecord(
            vp.recordBox({
              id: `${idPrefix}:badge:${entry.id}`,
              x: badgeX,
              y: badgeY,
              w: L.badgeW,
              h: L.badgeH,
              interactive: canInteract,
              payload,
              tooltip,
              cells: [
                vp.rectCell({
                  offsetX: 0,
                  offsetY: 0,
                  w: L.badgeW,
                  h: L.badgeH,
                  radius: 5,
                  fill: theme.DIST_BADGE_BG,
                  stroke: theme.DIST_BADGE_BORDER,
                  lineWidth: 1,
                  insetStroke: true,
                  text: `h:${info.idx} +${dist}`,
                  textColor: theme.DIST_BADGE_TEXT,
                  font: `700 10px ${S.fonts.codeFamily}`,
                  maxWidth: L.badgeW - 4
                })
              ]
            })
          );
        }
      } else if (wasOccupied && interpolateNull && morphProgress < 0.96) {
        const tipY = entryTopY + (dotY - entryTopY) * morphProgress;
        canvas.addConnector(
          vp.pointerArrow({
            id: `${idPrefix}:slot-arrow:${i}`,
            x1: dotX,
            y1: dotY,
            x2: dotX,
            y2: tipY,
            color: theme.PTR_BLUE,
            lineWidth: S.stroke.normalWidth,
            head: S.stroke.arrowHeadLength,
            alpha: 1 - morphProgress
          })
        );
      }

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
    }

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

      if (meta.shiftArrow) {
        const { from, to } = meta.shiftArrow;
        const fx = x + from * pitch + S.cellCenter;
        const tx = x + to * pitch + S.cellCenter;
        const sy = y + L.slotStackHeight + 14;

        if (from > to) {
          const midX = (fx + tx) / 2;
          const cpY = sy + Math.min(72, 30 + (from - to) * 14);
          canvas.addConnector(
            vp.connector({
              id: `${idPrefix}:shift-arc`,
              route: 'quadArc',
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
              id: `${idPrefix}:shift-wrap-out`,
              route: 'quadArc',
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
              id: `${idPrefix}:shift-wrap-in`,
              route: 'quadArc',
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

  const LinearProbingBagSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return lpb.LinearProbingBagLayout.getBounds(null);
    },

    buildScene(ctx) {
      const S = core.VISUAL_STANDARD;
      const L = lpb.LPB_METRICS;
      const arrayWidth = lpb.LinearProbingBagLayout.arrayWidth;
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
          bounds: lpb.LinearProbingBagLayout.getBounds(null)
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
        const oldTableY = baseY - 285;
        const newTableX = -newW / 2;
        const newTableY = baseY + 70;

        canvas.addOverlay(
          vp.textLabel({
            id: 'lpb:rehash:old-lbl',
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

        const oldTableDisplay = (meta.oldTable || []).map(lpb.cloneEntry);
        (meta.processedIndices || []).forEach(idx => {
          oldTableDisplay[idx] = null;
        });
        if (meta.phase === 'FLYING' && meta.flyingNode) {
          oldTableDisplay[meta.flyingNode.fromIdx] = null;
        }
        compileArray(
          vp,
          S,
          canvas,
          oldTableX,
          oldTableY,
          { capacity: meta.oldCapacity, table: oldTableDisplay },
          { isCleanup: true, rehashMode: true },
          morphP,
          theme,
          null,
          'old'
        );

        const arrowY1 = oldTableY + L.slotStackHeight + 12;
        const arrowY2 = newTableY - 32;
        canvas.addConnector(
          vp.pointerArrow({
            id: 'lpb:rehash:arrow',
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
        canvas.addOverlay(
          vp.textLabel({
            id: 'lpb:rehash:caption',
            x: 14,
            y: (arrowY1 + arrowY2) / 2,
            text: `Rehashing (${meta.oldCapacity} → ${data.capacity})`,
            font: S.fonts.callout,
            align: 'left',
            baseline: 'middle',
            color: theme.TEXT_MUTED,
            alpha: 1
          })
        );

        canvas.addOverlay(
          vp.textLabel({
            id: 'lpb:rehash:new-lbl',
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

        const newTableDisplay = data.table.map(lpb.cloneEntry);
        if (
          meta.phase === 'FLYING' &&
          meta.flyingNode &&
          newTableDisplay[meta.flyingNode.toIdx]?.id === meta.flyingNode.id
        ) {
          newTableDisplay[meta.flyingNode.toIdx] = null;
        }
        compileArray(
          vp,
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
          compileFlyingEntryUnit(vp, S, L, canvas, currX, currY, fNode, theme, 1, 'rehash');
        }

        return canvas.build({
          guides: [],
          backConnectors: [],
          useDrawOrder: true,
          bounds: lpb.LinearProbingBagLayout.resolve(activeSnap).bounds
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
      const prevHideFlyingDest = snapA?.meta?.flyingMove
        ? snapA.meta.flyingMove.toIdx
        : prevCA && (prevCA.stage === 'riseSame' || prevCA.stage === 'curveMove')
          ? prevCA.toIdx
          : -1;
      compileArray(
        vp,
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
        prevHideFlyingDest
      );

      if (meta.flyingMove && morphP < 1) {
        const fm = meta.flyingMove;
        const srcX = startX + fm.fromIdx * pitch + S.cellCenter;
        const srcY = baseY + L.boxSize + L.objGap;
        const destX = startX + fm.toIdx * pitch + S.cellCenter;
        const destY = baseY + L.boxSize + L.objGap;
        const ease = core.easeInOut(morphP);
        const currX = core.lerp(srcX, destX, ease);
        const arcHeight = Math.min(62, 26 + Math.abs(fm.toIdx - fm.fromIdx) * 8);
        const currY = core.lerp(srcY, destY, ease) + Math.sin(morphP * Math.PI) * arcHeight;
        compileFlyingEntryUnit(vp, S, L, canvas, currX, currY, fm, theme, 1, 'move');
      }

      if (meta.clusterAnim && meta.clusterAnim.entry) {
        const ca = meta.clusterAnim;
        const entryTopY = baseY + L.boxSize + L.objGap;
        // Sits cleanly below any displacement badges (badge bottom at baseY + L.slotStackHeight)
        const dropY = baseY + L.slotStackHeight + 24;
        const ease = core.easeInOut(morphP);
        const normalStyle = {
          borderless: true,
          ptrFill: theme.NODE_PTR_BG,
          countFill: theme.NODE_VAL_BG,
          countTextColor: theme.VAL_TEXT,
          elemFill: theme.NODE_VAL_BG,
          elemTextColor: theme.VAL_TEXT
        };
        const yellowStyle = {
          borderless: true,
          ptrFill: theme.UPDATE_BG,
          countFill: theme.UPDATE_BG,
          countTextColor: theme.TEXT_ON_BRIGHT,
          elemFill: theme.UPDATE_BG,
          elemTextColor: theme.TEXT_ON_BRIGHT
        };

        if (ca.stage === 'deleteDisconnect') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          compileFlyingEntryUnit(vp, S, L, canvas, cx, entryTopY, ca.entry, theme, 1, 'cluster-del', normalStyle);
        } else if (ca.stage === 'deleteFade') {
          const alpha = Math.max(0, 1 - morphP);
          if (alpha > 0.02) {
            const cx = startX + ca.idx * pitch + S.cellCenter;
            compileFlyingEntryUnit(vp, S, L, canvas, cx, entryTopY, ca.entry, theme, alpha, 'cluster-del', normalStyle);
          }
        } else if (ca.stage === 'disconnect') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          compileFlyingEntryUnit(vp, S, L, canvas, cx, entryTopY, ca.entry, theme, 1, 'cluster-move', yellowStyle);
        } else if (ca.stage === 'dropDown') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          const currY = core.lerp(entryTopY, dropY, ease);
          compileFlyingEntryUnit(vp, S, L, canvas, cx, currY, ca.entry, theme, 1, 'cluster-move', yellowStyle);
        } else if (ca.stage === 'holdBottom') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          compileFlyingEntryUnit(vp, S, L, canvas, cx, dropY, ca.entry, theme, 1, 'cluster-move', yellowStyle);
        } else if (ca.stage === 'riseSame') {
          const cx = startX + ca.idx * pitch + S.cellCenter;
          const currY = core.lerp(dropY, entryTopY, ease);
          compileFlyingEntryUnit(vp, S, L, canvas, cx, currY, ca.entry, theme, 1, 'cluster-move', yellowStyle);
        } else if (ca.stage === 'curveMove') {
          const srcX = startX + ca.fromIdx * pitch + S.cellCenter;
          const destX = startX + ca.toIdx * pitch + S.cellCenter;
          const currX = core.lerp(srcX, destX, ease);
          const arcDrop = Math.min(54, 24 + Math.abs(ca.toIdx - ca.fromIdx) * 6);
          const currY = core.lerp(dropY, entryTopY, ease) + Math.sin(morphP * Math.PI) * arcDrop;
          compileFlyingEntryUnit(vp, S, L, canvas, currX, currY, ca.entry, theme, 1, 'cluster-move', yellowStyle);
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
          const iterY = baseY - 255;
          compileIteratorPanel(vp, vc, S, canvas, iterX, iterY, iterData, fade, theme);

          if (iterData.activeEntry && iterData.currentIndex < data.capacity) {
            const dotX = startX + iterData.currentIndex * pitch + S.cellCenter;
            const entryTopY = baseY + L.boxSize + L.objGap;
            const elemDotX = dotX - L.entryW / 2 + L.entryPtrW / 2;
            canvas.addOverlay(
              vp.flashOverlay('boxFlash', {
                id: 'lpb:iter:flash:elem',
                x: elemDotX - L.elemBoxW / 2 - 3,
                y: entryTopY + L.elemOffsetY - 3,
                w: L.elemBoxW + 6,
                h: L.elemBoxH + 6,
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
            idPrefix: 'lpb:hash',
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
        bounds: lpb.LinearProbingBagLayout.resolve(activeSnap).bounds
      });
    }
  });

  lpb.LinearProbingBagSceneCompiler = LinearProbingBagSceneCompiler;
})(globalThis);
