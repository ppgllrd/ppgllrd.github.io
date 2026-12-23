(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const robinhood = (domains.robinhood = domains.robinhood || {});

  function compileFlyingKeyBox(vp, S, canvas, cx, topY, key, theme, alpha, idPrefix, opts = {}) {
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
        fill: opts.fill ?? theme.FLY_BG,
        value: key,
        textColor: opts.textColor ?? theme.TEXT_ON_BRIGHT,
        font: `700 ${fs}px ${vp.FONT_VALUE}`,
        maxWidth: size - 8
      })
    );
  }

  function compileStructPanel(vc, S, canvas, x, y, data, arrowDestX, theme) {
    vc.createStructPanel(theme, canvas, {
      prefix: 'rh:struct',
      multiRecord: true,
      x,
      y,
      header: {
        id: 'rh:ptr:table',
        arrowId: 'rh:ptr:table:arrow',
        label: 'hashTable',
        isGreen: false
      },
      fields: [
        {
          key: 'keys',
          label: 'keys',
          kind: 'ptr',
          externalDot: true,
          arrowId: 'rh:struct:keys-arrow',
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
      prefix: 'rh:iter',
      multiRecord: true,
      x: iterX,
      y: iterY,
      alpha,
      header: {
        id: 'rh:ptr:iter',
        arrowId: 'rh:ptr:iter:arrow',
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
          flashId: 'rh:iter:flash:cur',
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
          flashId: 'rh:iter:flash:yielded',
          flashX: iterX + cellW / 2,
          flashY: iterY + rowStep + cellH / 2
        }
      ]
    });

    if (it.cross) {
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'rh:iter:cross:handle',
          x: iterX + handleOffsetX,
          y: iterY + handleOffsetY,
          w: cellW,
          h: cellH,
          alpha
        })
      );
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'rh:iter:cross:cur',
          x: iterX,
          y: iterY,
          w: cellW,
          h: cellH,
          alpha
        })
      );
      canvas.addOverlay(
        vp.flashOverlay('cross', {
          id: 'rh:iter:cross:yielded',
          x: iterX,
          y: iterY + rowStep,
          w: cellW,
          h: cellH,
          alpha
        })
      );
    }
  }

  function compileArray(
    vp,
    vc,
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
    const L = robinhood.RH_METRICS;
    const size = L.boxSize;
    const pitch = L.cellPitch;
    const objGap = L.objGap;
    const table = data.table;
    const hideFlyingDest = meta.flyingMove && morphProgress < 1 ? meta.flyingMove.toIdx : -1;
    const hideSwapSrc = meta.swapMove && morphProgress < 1 ? meta.swapMove.fromIdx : -1;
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

      let cellColor = theme.NODE_PTR_BG;
      if (meta.holeIdx === i) {
        cellColor = theme.EMPTY_FILL;
      }
      if (meta.highlightIdx === i) {
        if (meta.hit) {
          cellColor = theme.FOUND;
        } else if (meta.update || meta.swapIn) {
          cellColor = theme.UPDATE_BG;
        } else if (meta.miss) {
          cellColor = theme.MISS_CELL_BG;
        } else if (meta.probeCheck) {
          cellColor = theme.CHECK;
        }
      }

      const occupied =
        table[i] !== null &&
        table[i] !== undefined &&
        i !== hideFlyingDest &&
        i !== hideSwapSrc;
      const wasOccupied = Boolean(
        prevTable &&
        prevTable[i] !== null &&
        prevTable[i] !== undefined &&
        i !== prevHideFlyingDest
      );

      let arrowTipX;
      let arrowTipY;
      let hasReferencedValue = false;
      let displayedValue;
      let valFill = theme.NODE_VAL_BG;
      let valTextColor = theme.VAL_TEXT;
      let extraCells;
      let hitBoxes;
      let payload;
      let tooltip = null;

      if (occupied) {
        hasReferencedValue = true;
        const keyVal = table[i];
        displayedValue = keyVal;
        const info = robinhood.hashDetails(keyVal, data.capacity);
        const dist = robinhood.probeDistance(info.idx, i, data.capacity);
        const boxY = cy + size + objGap;

        if (meta.highlightIdx === i) {
          if (meta.hit) {
            valFill = theme.FOUND;
            valTextColor = theme.FOUND_TEXT;
          } else if (meta.update || meta.swapIn) {
            valFill = theme.UPDATE_BG;
            valTextColor = theme.TEXT_ON_BRIGHT;
          } else if (meta.miss) {
            valFill = theme.MISS_CELL_BG;
            valTextColor = theme.TEXT_ON_SOLID;
          } else if (meta.probeCheck) {
            valFill = theme.CHECK;
            valTextColor = theme.CHECK_TEXT;
          }
        }

        hitBoxes = [
          { shape: 'rect', x: 0, y: 0, w: size, h: size },
          { shape: 'rect', x: 0, y: size + objGap, w: size, h: size }
        ];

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

        payload = {
          key: keyVal,
          index: i,
          hash: info.idx,
          dist,
          desc: info.desc
        };
        tooltip = {
          text: `${info.desc} | Stored at [${i}] (PSL: +${dist})`,
          color: theme.RING_FOCUS,
          anchorY: boxY - 4
        };
      } else if (wasOccupied && i !== hideSwapSrc && interpolateNull && morphProgress < 0.96) {
        const boxY = dotY + L.dataOffsetY;
        arrowTipX = dotX;
        arrowTipY = boxY + (dotY - boxY) * morphProgress;
      }

      slotMetaByIndex.set(i, {
        hasReferencedValue,
        displayedValue,
        cellColor,
        dotColor: meta.highlightIdx === i && meta.miss ? theme.TEXT_ON_SOLID : theme.PTR_BLUE,
        valFill,
        valTextColor,
        extraCells,
        hitBoxes,
        payload,
        tooltip
      });

      cells.push({
        id: i,
        i,
        v: occupied ? table[i] : '?',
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
          dotColor: info.dotColor,
          arrowColor: theme.PTR_BLUE,
          arrowWidth: S.stroke.normalWidth,
          arrowId: `${idPrefix}:ref:${cell.i}`,
          drawInlineArrow: info.hasReferencedValue,
          valFill: info.valFill,
          valTextColor: info.valTextColor,
          valBaseFontSize: 28,
          valFontMode: 'ratio',
          valMaxWidth: size - 8,
          extraCells: info.extraCells,
          hitBoxes: info.hitBoxes,
          canInteract: idPrefix === 'main' && info.hasReferencedValue,
          ringColor: idPrefix === 'main' && info.hasReferencedValue && isHovered ? theme.RING_FOCUS : null,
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

      if (meta.shiftArrow) {
        const { from, to } = meta.shiftArrow;
        const fx = x + from * pitch + S.cellCenter;
        const tx = x + to * pitch + S.cellCenter;
        const sy = y + size + objGap + size + 30;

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

      if (meta.carrying && !meta.shiftArrow && !meta.swapMove) {
        const c = meta.carrying;
        const cx = x + c.idx * pitch + S.cellCenter;
        const valY = y + size + objGap;
        const displacedY = valY + size + 34;
        const showHeldBox = Boolean(c.displaced || c.willSwap);
        const py = showHeldBox ? displacedY + size + 18 : valY + size + 44;
        let text;
        let fill;
        let textColor;

        if (c.willSwap) {
          text = `swap: '${c.key}' (+${c.psl}) > '${c.resKey}' (+${c.resPsl})`;
          fill = theme.UPDATE_BG;
          textColor = theme.TEXT_ON_BRIGHT;
        } else if (c.earlyStop) {
          text = `early stop: +${c.psl} > +${c.resPsl}`;
          fill = theme.MISS_CELL_BG;
          textColor = theme.TEXT_ON_SOLID;
        } else if (c.resKey !== undefined) {
          text = `'${c.key}' (+${c.psl}) ≤ '${c.resKey}' (+${c.resPsl})`;
          fill = theme.CHECK;
          textColor = theme.CHECK_TEXT;
        } else {
          text = `in: '${c.key}' (h:${c.hash}, +${c.psl})`;
          fill = theme.SECONDARY_FILL;
          textColor = theme.SECONDARY_TEXT;
        }

        canvas.addOverlay({
          id: `${idPrefix}:carrying-pill`,
          kind: 'pill',
          x: cx,
          y: py,
          h: 22,
          padX: 14,
          radius: 6,
          fill,
          stroke: fill,
          lineWidth: 1,
          text,
          textColor,
          font: `700 11px ${S.fonts.codeFamily}`,
          alpha: 1
        });
      }
    }
  }

  const RobinHoodSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return robinhood.RobinHoodLayout.getBounds(null);
    },

    buildScene(ctx) {
      const S = core.VISUAL_STANDARD;
      const L = robinhood.RH_METRICS;
      const arrayWidth = robinhood.RobinHoodLayout.arrayWidth;
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const { snapA, snapB, rawMorphProgress, playbackState, theme, hoveredRecordId } = ctx;
      const isActive = Boolean(snapB && (playbackState === 'MORPH' || playbackState === 'WAITING' || playbackState === 'STEP_WAIT'));
      const activeSnap = snapB || snapA;
      const canvas = vp.createSceneCanvas({ trackOrder: true });

      if (!activeSnap?.state) {
        return canvas.build({
          guides: [],
          backConnectors: [],
          bounds: robinhood.RobinHoodLayout.getBounds(null)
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
            id: 'rh:rehash:old-lbl',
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
          { isCleanup: true, rehashMode: true },
          morphP,
          theme,
          null,
          'old'
        );

        const arrowY1 = oldTableY + L.boxSize + L.objGap + L.boxSize + 33;
        const arrowY2 = newTableY - 32;
        canvas.addConnector(
          vp.pointerArrow({
            id: 'rh:rehash:arrow',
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
            id: 'rh:rehash:caption',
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
            id: 'rh:rehash:new-lbl',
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
          bounds: robinhood.RobinHoodLayout.resolve(activeSnap).bounds
        });
      }

      const arrayW = arrayWidth(data.capacity);
      const startX = -arrayW / 2;
      const sx = startX - L.leftPanelW;
      compileStructPanel(vc, S, canvas, sx, baseY, data, startX, theme);

      const prevTable = !meta.rehashMode && playbackState === 'MORPH' && snapA?.state?.table && !snapA?.meta?.rehashMode
        ? snapA.state.table
        : null;
      const prevHideFlyingDest = snapA?.meta?.flyingMove ? snapA.meta.flyingMove.toIdx : -1;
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
        prevHideFlyingDest
      );

      const valY = baseY + L.boxSize + L.objGap;
      const displacedY = valY + L.boxSize + 34;

      if (meta.swapMove) {
        const sm = meta.swapMove;
        const destOccupied = data.table[sm.toIdx] !== null && data.table[sm.toIdx] !== undefined;
        const isWrap = Math.abs(sm.toIdx - sm.fromIdx) > 1;
        const srcX = startX + sm.fromIdx * pitch + S.cellCenter;
        const srcY = valY;
        const destX = startX + sm.toIdx * pitch + S.cellCenter;
        const destY = destOccupied ? displacedY : valY;

        // 1) Incoming key rises smoothly from the lower waiting lane (displacedY) into slot fromIdx (valY),
        //    starting slightly after the evicted resident begins moving right out of the slot.
        if (morphP < 1 && sm.incomingKey !== undefined) {
          const inDelay = destOccupied ? 0.35 : 0.30;
          const uIn = Math.max(0, Math.min(1, (morphP - inDelay) / (1 - inDelay)));
          const eIn = core.easeInOut(uIn);
          const inY = core.lerp(displacedY, valY, eIn);
          compileFlyingKeyBox(vp, S, canvas, srcX, inY, sm.incomingKey, theme, 1, 'swap-in', {
            fill: theme.NODE_VAL_BG,
            textColor: theme.VAL_TEXT
          });
        }

        // 2) Evicted resident smoothly glides right into toIdx:
        //    - first vertical height (valY) when toIdx is empty, or
        //    - dropping quickly below the row into the second vertical height (displacedY) when occupied.
        let currX;
        let currY;
        if (destOccupied) {
          const easeX = core.easeInOut(morphP);
          const easeDrop = 1 - Math.pow(1 - morphP, 2.4);
          const extraWrapDip = isWrap ? Math.sin(morphP * Math.PI) * 28 : 0;
          currX = core.lerp(srcX, destX, easeX);
          currY = core.lerp(srcY, destY, easeDrop) + extraWrapDip;
        } else {
          const uOut = Math.min(1, morphP / 0.70);
          const eOut = core.easeInOut(uOut);
          const arcHeight = isWrap ? 96 : 16;
          currX = core.lerp(srcX, destX, eOut);
          currY = valY + Math.sin(uOut * Math.PI) * arcHeight;
        }
        compileFlyingKeyBox(vp, S, canvas, currX, currY, sm.key, theme, 1, 'swap');
      } else if (meta.carrying && (meta.carrying.displaced || meta.carrying.willSwap) && !meta.shiftArrow) {
        const cx = startX + meta.carrying.idx * pitch + S.cellCenter;
        compileFlyingKeyBox(vp, S, canvas, cx, displacedY, meta.carrying.key, theme, 1, 'swap');
      } else if (meta.flyingMove && morphP < 1) {
        const fm = meta.flyingMove;
        const srcX = startX + fm.fromIdx * pitch + S.cellCenter;
        const srcY = valY;
        const destX = startX + fm.toIdx * pitch + S.cellCenter;
        const destY = valY;
        const ease = core.easeInOut(morphP);
        const currX = core.lerp(srcX, destX, ease);
        const arcHeight = Math.min(62, 26 + Math.abs(fm.toIdx - fm.fromIdx) * 8);
        const currY = core.lerp(srcY, destY, ease) + Math.sin(morphP * Math.PI) * arcHeight;
        compileFlyingKeyBox(vp, S, canvas, currX, currY, fm.key, theme, 1, 'move');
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
                id: 'rh:iter:flash:next',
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
            idPrefix: 'rh:hash',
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
        bounds: robinhood.RobinHoodLayout.resolve(activeSnap).bounds
      });
    }
  });

  robinhood.RobinHoodSceneCompiler = RobinHoodSceneCompiler;
})(globalThis);
