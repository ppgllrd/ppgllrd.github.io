(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpd = (domains.linearprobingdictionary = domains.linearprobingdictionary || {});

  function compileFlyingEntryUnit(vp, S, L, canvas, cx, topY, entry, theme, alpha, idPrefix, styleOverride = null) {
    const entryLeft = cx - L.entryW / 2;
    const entryMidY = topY + L.entryH / 2;
    const keyPtrOffsetX = L.entryPtrW / 2;
    const valPtrOffsetX = L.entryPtrW + L.entryCellGap + L.entryPtrW / 2;
    const keyDotX = entryLeft + keyPtrOffsetX;
    const valDotX = entryLeft + valPtrOffsetX;
    const keyX = keyDotX - L.keyBoxW / 2;
    const keyY = topY + L.keyOffsetY;
    const valX = valDotX - L.valBoxW / 2;
    const valY = topY + L.valOffsetY;
    const radius = Math.min(S.radius, 6);
    const keyStr = String(entry.key ?? '');
    const valStr = String(entry.value ?? '');

    const borderless = Boolean(styleOverride?.borderless);
    const stroke = borderless ? undefined : theme.DANGLING;
    const lineWidth = borderless ? undefined : S.stroke.normalWidth;
    const entryFill = styleOverride?.entryFill || theme.FLY_BG;
    const keyFill = styleOverride?.keyFill || theme.FLY_BG;
    const keyTextColor = styleOverride?.keyTextColor || theme.TEXT_ON_BRIGHT;
    const valFill = styleOverride?.valFill || theme.DICT_VAL_BG;
    const valTextColor = styleOverride?.valTextColor || theme.DICT_VAL_TEXT;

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
            fill: entryFill,
            stroke,
            lineWidth,
            insetStroke: !borderless,
            dotColor: theme.PTR_BLUE,
            dotR: L.dotR
          }),
          vp.pointerCell(theme, {
            offsetX: L.entryPtrW + L.entryCellGap,
            offsetY: 0,
            w: L.entryPtrW,
            h: L.entryH,
            radius,
            fill: entryFill,
            stroke,
            lineWidth,
            insetStroke: !borderless,
            dotColor: theme.PTR_BLUE,
            dotR: L.dotR
          })
        ]
      })
    );

    canvas.addConnector(
      vp.pointerArrow({
        id: `${idPrefix}:flying:karrow`,
        x1: keyDotX,
        y1: entryMidY,
        x2: keyDotX,
        y2: keyY,
        color: theme.PTR_BLUE,
        lineWidth: S.stroke.normalWidth,
        head: L.entryArrowHead,
        alpha
      })
    );

    canvas.addConnector(
      vp.pointerArrow({
        id: `${idPrefix}:flying:varrow`,
        x1: valDotX,
        y1: entryMidY,
        x2: valDotX,
        y2: valY,
        color: theme.PTR_BLUE,
        lineWidth: S.stroke.normalWidth,
        head: L.entryArrowHead,
        alpha
      })
    );

    canvas.addRecord(
      vp.standaloneValueBox(theme, {
        id: `${idPrefix}:flying:key`,
        x: keyX,
        y: keyY,
        w: L.keyBoxW,
        h: L.keyBoxH,
        radius: S.radius,
        alpha,
        fill: keyFill,
        stroke,
        lineWidth,
        value: keyStr,
        textColor: keyTextColor,
        font: `700 ${vp.valueFontSize(keyStr, 18, 'compact')}px ${vp.FONT_VALUE}`,
        maxWidth: L.keyBoxW - 6
      })
    );

    canvas.addRecord(
      vp.standaloneValueBox(theme, {
        id: `${idPrefix}:flying:val`,
        x: valX,
        y: valY,
        w: L.valBoxW,
        h: L.valBoxH,
        radius: S.radius,
        alpha,
        fill: valFill,
        stroke,
        lineWidth,
        value: valStr,
        textColor: valTextColor,
        font: `700 ${vp.valueFontSize(valStr, 18, 'compact')}px ${vp.FONT_VALUE}`,
        maxWidth: L.valBoxW - 6
      })
    );
  }

  function compileStructPanel(vc, S, canvas, x, y, data, arrowDestX, theme) {
    vc.createStructPanel(theme, canvas, {
      prefix: 'lpd:struct',
      multiRecord: true,
      x,
      y,
      header: {
        id: 'lpd:ptr:table',
        arrowId: 'lpd:ptr:table:arrow',
        label: 'hashTable',
        isGreen: false
      },
      fields: [
        {
          key: 'table',
          label: 'table',
          kind: 'ptr',
          externalDot: true,
          arrowId: 'lpd:struct:table-arrow',
          target: { x: arrowDestX, y: y + S.cellCenter }
        },
        {
          key: 'size',
          label: 'size',
          kind: 'val',
          value: data.size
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
      prefix: 'lpd:iter',
      multiRecord: true,
      x: iterX,
      y: iterY,
      alpha,
      header: {
        id: 'lpd:ptr:iter',
        arrowId: 'lpd:ptr:iter:arrow',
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
          flashId: 'lpd:iter:flash:cur',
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
          flashId: 'lpd:iter:flash:yielded',
          flashX: iterX + cellW / 2,
          flashY: iterY + rowStep + cellH / 2
        }
      ]
    });

    if (it.cross) {
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpd:iter:cross:handle',
          x: iterX + handleOffsetX,
          y: iterY + handleOffsetY,
          w: cellW,
          h: cellH,
          alpha
        })
      );
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpd:iter:cross:cur',
          x: iterX,
          y: iterY,
          w: cellW,
          h: cellH,
          alpha
        })
      );
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'lpd:iter:cross:yielded',
          x: iterX,
          y: iterY + rowStep,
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
          hoveredRecordId === `main:key:${entryId}` ||
          hoveredRecordId === `main:val:${entryId}`))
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
    const L = lpd.LPD_METRICS;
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
        } else if (meta.update) {
          cellColor = theme.UPDATE_BG;
          cellStroke = theme.DANGLING;
          cellStrokeW = S.stroke.normalWidth;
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
        info = lpd.hashDetails(entry.key, data.capacity);
        dist = lpd.probeDistance(info.idx, i, data.capacity);
        payload = {
          entryId: entry.id,
          key: entry.key,
          value: entry.value,
          index: i,
          hash: info.idx,
          dist,
          desc: info.desc
        };
        tooltip = {
          text: `(${entry.key}, ${entry.value}) | ${info.desc} | Stored at [${i}] (dist: +${dist})`,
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
        const keyPtrOffsetX = L.entryPtrW + L.entryCellGap;
        const keyDotX = entryLeft + L.entryPtrW / 2;
        const valDotX = entryLeft + keyPtrOffsetX + L.entryPtrW / 2;
        const keyX = keyDotX - L.keyBoxW / 2;
        const keyY = entryTopY + L.keyOffsetY;
        const valX = valDotX - L.valBoxW / 2;
        const valY = entryTopY + L.valOffsetY;
        const entryRadius = Math.min(S.radius, 6);

        let entryBg = theme.NODE_PTR_BG;
        let entryStroke;
        let entryStrokeW;

        let keyFill = theme.NODE_VAL_BG;
        let keyStroke;
        let keyStrokeW;
        let keyTextColor = theme.VAL_TEXT;

        let valFill = theme.DICT_VAL_BG;
        let valStroke;
        let valStrokeW;
        let valTextColor = theme.DICT_VAL_TEXT;

        if (ca && ca.stage === 'markYellow' && ca.idx === i) {
          entryBg = theme.UPDATE_BG;
          keyFill = theme.UPDATE_BG;
          keyTextColor = theme.TEXT_ON_BRIGHT;
          valFill = theme.UPDATE_BG;
          valTextColor = theme.TEXT_ON_BRIGHT;
        }
        if (meta.highlightIdx === i) {
          if (meta.hit) {
            if (meta.lookupKind === 'valueOf') {
              keyFill = theme.FOUND;
              keyTextColor = theme.FOUND_TEXT;
              valFill = theme.FOUND;
              valTextColor = theme.FOUND_TEXT;
            } else if (meta.lookupKind === 'isDefinedAt') {
              keyFill = theme.FOUND;
              keyTextColor = theme.FOUND_TEXT;
            } else {
              keyFill = theme.FOUND;
              keyTextColor = theme.FOUND_TEXT;
              valFill = theme.FOUND;
              valTextColor = theme.FOUND_TEXT;
            }
          } else if (meta.update) {
            keyFill = theme.FOUND;
            keyTextColor = theme.FOUND_TEXT;
            valFill = theme.UPDATE_BG;
            valStroke = theme.DANGLING;
            valStrokeW = S.stroke.normalWidth;
            valTextColor = theme.TEXT_ON_BRIGHT;
          } else if (meta.probeCheck) {
            keyFill = theme.CHECK;
            keyTextColor = theme.CHECK_TEXT;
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

        // Entry<K, V> [key* | val*]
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
                fill: entryBg,
                stroke: entryStroke,
                lineWidth: entryStrokeW,
                insetStroke: Boolean(entryStroke),
                dotColor: theme.PTR_BLUE,
                dotR: L.dotR
              }),
              vp.pointerCell(theme, {
                offsetX: keyPtrOffsetX,
                offsetY: 0,
                w: L.entryPtrW,
                h: L.entryH,
                radius: entryRadius,
                fill: entryBg,
                stroke: entryStroke,
                lineWidth: entryStrokeW,
                insetStroke: Boolean(entryStroke),
                dotColor: theme.PTR_BLUE,
                dotR: L.dotR
              })
            ]
          })
        );

        // key* -> Key vertical arrow
        canvas.addConnector(
          vp.pointerArrow({
            id: `${idPrefix}:key-arrow:${entry.id}`,
            x1: keyDotX,
            y1: entryMidY,
            x2: keyDotX,
            y2: keyY,
            color: theme.PTR_BLUE,
            lineWidth: S.stroke.normalWidth,
            head: L.entryArrowHead,
            alpha: 1
          })
        );

        // val* -> Value vertical arrow (clears Key box horizontally by 10px)
        canvas.addConnector(
          vp.pointerArrow({
            id: `${idPrefix}:val-arrow:${entry.id}`,
            x1: valDotX,
            y1: entryMidY,
            x2: valDotX,
            y2: valY,
            color: theme.PTR_BLUE,
            lineWidth: S.stroke.normalWidth,
            head: L.entryArrowHead,
            alpha: 1
          })
        );

        // Key box (Level 1)
        const keyStr = String(entry.key);
        canvas.addRecord(
          vp.recordBox({
            id: `${idPrefix}:key:${entry.id}`,
            x: keyX,
            y: keyY,
            w: L.keyBoxW,
            h: L.keyBoxH,
            interactive: canInteract,
            payload,
            tooltip,
            ringColor: isGroupHovered ? theme.RING_FOCUS : null,
            ringRadius: S.radius + 2,
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: L.keyBoxW,
                h: L.keyBoxH,
                radius: S.radius,
                fill: keyFill,
                stroke: keyStroke,
                lineWidth: keyStrokeW,
                insetStroke: Boolean(keyStroke),
                text: keyStr,
                textColor: keyTextColor,
                font: `700 ${vp.valueFontSize(keyStr, 18, 'compact')}px ${vp.FONT_VALUE}`,
                maxWidth: L.keyBoxW - 6
              })
            ]
          })
        );

        // Value box (Level 2 - staggered)
        const valStr = String(entry.value);
        canvas.addRecord(
          vp.recordBox({
            id: `${idPrefix}:val:${entry.id}`,
            x: valX,
            y: valY,
            w: L.valBoxW,
            h: L.valBoxH,
            interactive: canInteract,
            payload,
            tooltip,
            ringColor: isGroupHovered ? theme.RING_FOCUS : null,
            ringRadius: S.radius + 2,
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: L.valBoxW,
                h: L.valBoxH,
                radius: S.radius,
                fill: valFill,
                stroke: valStroke,
                lineWidth: valStrokeW,
                insetStroke: Boolean(valStroke),
                text: valStr,
                textColor: valTextColor,
                font: `700 ${vp.valueFontSize(valStr, 18, 'compact')}px ${vp.FONT_VALUE}`,
                maxWidth: L.valBoxW - 6
              })
            ]
          })
        );

        if (meta.highlightIdx === i && meta.hit && meta.lookupKind === 'valueOf') {
          canvas.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `${idPrefix}:hit:val:${entry.id}`,
              x: valX - 3,
              y: valY - 3,
              w: L.valBoxW + 6,
              h: L.valBoxH + 6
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

  const LinearProbingDictSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return lpd.LinearProbingDictLayout.getBounds(null);
    },

    buildScene(ctx) {
      const S = core.VISUAL_STANDARD;
      const L = lpd.LPD_METRICS;
      const arrayWidth = lpd.LinearProbingDictLayout.arrayWidth;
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
          bounds: lpd.LinearProbingDictLayout.getBounds(null)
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
        const oldTableY = baseY - 315;
        const newTableX = -newW / 2;
        const newTableY = baseY + 75;

        canvas.addOverlay(
          vp.textLabel({
            id: 'lpd:rehash:old-lbl',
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

        const oldTableDisplay = (meta.oldTable || []).map(lpd.cloneEntry);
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
            id: 'lpd:rehash:arrow',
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
            id: 'lpd:rehash:caption',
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
            id: 'lpd:rehash:new-lbl',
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

        const newTableDisplay = data.table.map(lpd.cloneEntry);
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
          bounds: lpd.LinearProbingDictLayout.resolve(activeSnap).bounds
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
          entryFill: theme.NODE_PTR_BG,
          keyFill: theme.NODE_VAL_BG,
          keyTextColor: theme.VAL_TEXT,
          valFill: theme.DICT_VAL_BG,
          valTextColor: theme.DICT_VAL_TEXT
        };
        const yellowStyle = {
          borderless: true,
          entryFill: theme.UPDATE_BG,
          keyFill: theme.UPDATE_BG,
          keyTextColor: theme.TEXT_ON_BRIGHT,
          valFill: theme.UPDATE_BG,
          valTextColor: theme.TEXT_ON_BRIGHT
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
          const iterY = baseY - 220;
          compileIteratorPanel(vp, vc, S, canvas, iterX, iterY, iterData, fade, theme);

          if (iterData.activeEntry && iterData.currentIndex < data.capacity) {
            const dotX = startX + iterData.currentIndex * pitch + S.cellCenter;
            const entryTopY = baseY + L.boxSize + L.objGap;
            const keyDotX = dotX - L.entryW / 2 + L.entryPtrW / 2;
            const valDotX = dotX - L.entryW / 2 + L.entryPtrW + L.entryCellGap + L.entryPtrW / 2;
            canvas.addOverlay(
              vp.flashOverlay('boxFlash', {
                id: 'lpd:iter:flash:key',
                x: keyDotX - L.keyBoxW / 2 - 3,
                y: entryTopY + L.keyOffsetY - 3,
                w: L.keyBoxW + 6,
                h: L.keyBoxH + 6,
                alpha: fade
              })
            );
            canvas.addOverlay(
              vp.flashOverlay('boxFlash', {
                id: 'lpd:iter:flash:val',
                x: valDotX - L.valBoxW / 2 - 3,
                y: entryTopY + L.valOffsetY - 3,
                w: L.valBoxW + 6,
                h: L.valBoxH + 6,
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
            idPrefix: 'lpd:hash',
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
        bounds: lpd.LinearProbingDictLayout.resolve(activeSnap).bounds
      });
    }
  });

  lpd.LinearProbingDictSceneCompiler = LinearProbingDictSceneCompiler;
})(globalThis);
