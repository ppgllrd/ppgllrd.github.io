(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  /**
   * Reusable visual component builders for arrays, linked structures, hash tables, and trees.
   * These functions add records and relationships to a scene produced by createSceneCanvas()
   * rather than rendering directly to a canvas context.
   */
  function P() {
    return core.visualPrimitives;
  }

  function S() {
    return core.VISUAL_STANDARD;
  }

  // ---------------------------------------------------------------------------
  // Struct / Class Panel (handle pointer -> vertical stack of typed fields)
  // ---------------------------------------------------------------------------
  function createStructPanel(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const prefix = spec.prefix || 'struct';
    const x = spec.x ?? 0;
    const y = spec.y ?? 0;
    const cellW = spec.cellW ?? spec.cell ?? std.struct.cellW;
    const cellH = spec.cellH ?? spec.cell ?? std.struct.cellH;
    const gap = spec.gap ?? std.struct.rowGap;
    const multiRecord = spec.multiRecord !== false;
    const rowHeight = spec.rowStep ?? spec.rowHeight ?? (multiRecord ? cellH + gap : cellH);
    const rowStrokeComp = spec.rowStrokeCompensation ?? 0;
    const rowStrokeOffsetY = spec.rowStrokeOffsetY ?? 0;
    const radius = spec.radius ?? std.radius;
    const alpha = spec.alpha ?? 1;
    const lineWidth = spec.arrowLineWidth ?? std.stroke.normalWidth;
    const head = spec.arrowHead ?? std.stroke.arrowHeadLength;
    const dotR = spec.dotR ?? std.dotR;
    const labelFont = spec.labelFont || std.fonts.structLabel;
    const labelOffsetX = spec.labelOffsetX ?? std.struct.labelOffsetX;
    const labelOffsetY = spec.labelOffsetY ?? cellH / 2;
    const orderBucket = spec.orderBucket;
    const bundleOpts = orderBucket ? { bucket: orderBucket } : undefined;

    const result = {
      header: null,
      records: [],
      dots: [],
      connectors: [],
      overlays: []
    };

    if (spec.header) {
      const h = spec.header;
      const hx = h.x ?? x + (h.offsetX ?? std.struct.headerOffsetX);
      const hy = h.y ?? y + (h.offsetY ?? std.struct.headerOffsetY);
      const hw = h.w ?? cellW;
      const hh = h.h ?? cellH;
      const headerTarget =
        h.target === null
          ? null
          : h.target ?? {
              x: x + (h.targetOffsetX ?? 0),
              y: y + (h.targetOffsetY ?? 0)
            };
      const hdr = vp.pointerVariable(theme, {
        id: h.id || `${prefix}:header`,
        arrowId: h.arrowId || (h.id ? `${h.id}:arrow` : `${prefix}:header:arrow`),
        dotId: h.dotId || `dot:${prefix}:header`,
        variant: 'handle',
        renderAs: h.renderAs || 'pointer',
        externalDot: h.externalDot,
        label: h.label,
        labelPosition: 'left',
        labelOffsetX: h.labelOffsetX ?? std.struct.headerLabelOffsetX,
        labelOffsetY: h.labelOffsetY ?? hh / 2,
        labelBaseline: h.labelBaseline,
        labelFont: h.labelFont || std.fonts.handleLabel,
        labelColor: h.labelColor ?? theme.TEXT_DARK,
        x: hx,
        y: hy,
        w: hw,
        h: hh,
        cellOffsetX: h.cellOffsetX,
        cellOffsetY: h.cellOffsetY,
        cellW: h.cellW,
        cellH: h.cellH,
        radius: h.radius ?? radius,
        fill: h.fill,
        color: h.color,
        isRed: h.isRed,
        isGreen: h.isGreen,
        isDangling: h.isDangling,
        state: h.state,
        uninitialized: h.uninitialized,
        dashed: h.dashed,
        defaultColor: h.defaultColor ?? theme.HANDLE_ARROW,
        dotR: h.dotR ?? dotR,
        dotOffsetX: h.dotOffsetX,
        dotOffsetY: h.dotOffsetY,
        dotAnchorX: h.dotAnchorX,
        dotAnchorY: h.dotAnchorY,
        target: headerTarget,
        lineWidth: h.lineWidth ?? lineWidth,
        head: h.head ?? head,
        alpha: h.alpha ?? alpha,
        flash: h.flash,
        flashId: h.flashId,
        flashRadius: h.flashRadius ?? std.flashRadius,
        cross: h.cross,
        crossId: h.crossId
      });
      scene.addBundle(hdr, bundleOpts);
      result.header = hdr;
    }

    const fields = spec.fields || [];
    const groupedCells = [];
    const pendingDots = [];
    const pendingConnectors = [];

    fields.forEach((f, idx) => {
      const key = f.key ?? f.label ?? idx;
      const rowTop = y + idx * rowHeight + rowStrokeOffsetY;
      const rowBoxH = f.h ?? Math.max(0, cellH - rowStrokeComp - rowStrokeOffsetY - (multiRecord ? 0 : gap));
      const isPtr = f.kind !== 'val' && f.kind !== 'value';

      if (isPtr) {
        const col = f.dotColor ?? vp.resolvePointerColor(theme, {
          isRed: f.isRed,
          isGreen: f.isGreen,
          isDangling: f.isDangling,
          defaultColor: f.defaultColor ?? theme.PTR_BLUE
        });
        const useExternalDot = f.externalDot !== undefined ? f.externalDot : !multiRecord;
        const cellSpec = vp.pointerCell(theme, {
          offsetX: multiRecord ? (f.cellOffsetX ?? 0) : gap / 2,
          offsetY: multiRecord ? (f.cellOffsetY ?? 0) : idx * rowHeight + gap / 2,
          w: f.cellInnerW ?? (cellW - (multiRecord ? 0 : gap)),
          h: f.cellInnerH ?? rowBoxH,
          radius: f.radius ?? radius,
          fill: f.fill ?? theme.NODE_PTR_BG,
          stroke: f.stroke,
          lineWidth: f.lineWidth,
          insetStroke: f.insetStroke,
          state: f.state || (f.uninitialized ? 'uninitialized' : 'active'),
          externalDot: useExternalDot,
          dotColor: col,
          dotR: f.dotR ?? dotR,
          leftLabel: !multiRecord && f.label
            ? {
                text: f.label,
                offsetX: f.labelOffsetX ?? labelOffsetX,
                offsetY: f.labelOffsetY ?? rowBoxH / 2,
                font: f.labelFont || labelFont,
                align: f.labelAlign || 'right',
                color: f.labelColor ?? theme.TEXT_DARK
              }
            : undefined
        });

        if (multiRecord) {
          const rec = vp.recordBox({
            id: f.id || `${prefix}:${key}`,
            x,
            y: rowTop,
            w: cellW,
            h: rowBoxH,
            alpha: f.alpha ?? alpha,
            interactive: false,
            leftLabel: f.label
              ? {
                  text: f.label,
                  offsetX: f.labelOffsetX ?? labelOffsetX,
                  offsetY: f.labelOffsetY ?? labelOffsetY,
                  font: f.labelFont || labelFont,
                  color: f.labelColor ?? theme.TEXT_DARK
                }
              : undefined,
            cells: [cellSpec]
          });
          scene.addRecord(rec, bundleOpts);
          result.records.push(rec);
        } else {
          groupedCells.push(cellSpec);
        }

        const dotX = x + cellW / 2 + (f.dotOffsetX ?? 0);
        const dotY =
          (multiRecord ? rowTop + rowBoxH / 2 : y + idx * rowHeight + gap / 2 + rowBoxH / 2) +
          (f.dotOffsetY ?? 0);
        if (useExternalDot && f.state !== 'uninitialized' && !f.uninitialized) {
          const dot = vp.pointerDot({
            id: f.dotId || `dot:${prefix}:${key}`,
            x: dotX,
            y: dotY,
            r: f.dotR ?? dotR,
            color: col,
            alpha: f.alpha ?? alpha
          });
          if (multiRecord) {
            scene.addDot(dot, bundleOpts);
          } else {
            pendingDots.push(dot);
          }
          result.dots.push(dot);
        }

        const tx = f.target?.x ?? f.tipX;
        const ty = f.target?.y ?? f.tipY;
        if (f.state !== 'uninitialized' && !f.uninitialized && ((tx !== undefined && ty !== undefined) || f.points)) {
          const con = vp.pointerArrow({
            id: f.arrowId || `${prefix}:${key}:arrow`,
            route: f.route,
            below: f.below,
            points: f.points,
            detourAmount: f.detourAmount,
            detourOffset: f.detourOffset ?? std.stroke.detourOffset,
            detourThreshold: f.detourThreshold ?? std.stroke.detourThreshold,
            detourMode: f.detourMode,
            x1: f.arrowOriginX ?? dotX,
            y1: f.arrowOriginY ?? dotY,
            x2: tx,
            y2: ty,
            color: f.arrowColor ?? col,
            lineWidth: f.arrowLineWidth ?? lineWidth,
            head: f.arrowHead ?? head,
            cornerRadius: f.cornerRadius,
            showHead: f.showHead,
            dashed: f.dashed ?? Boolean(f.isDangling),
            alpha: f.arrowAlpha ?? f.alpha ?? alpha
          });
          if (multiRecord) {
            scene.addConnector(con, bundleOpts);
          } else {
            pendingConnectors.push(con);
          }
          result.connectors.push(con);
        }
      } else {
        const fieldValueType = f.valueType || (f.isWarm ? 'string' : 'int');
        const cellSpec = vp.valueCell(theme, {
          offsetX: multiRecord ? (f.cellOffsetX ?? 0) : gap / 2,
          offsetY: multiRecord ? (f.cellOffsetY ?? 0) : idx * rowHeight + gap / 2,
          w: f.cellInnerW ?? (cellW - (multiRecord ? 0 : gap)),
          h: f.cellInnerH ?? rowBoxH,
          radius: f.radius ?? radius,
          fill: f.fill,
          stroke: f.stroke,
          lineWidth: f.lineWidth,
          insetStroke: f.insetStroke,
          value: f.value,
          valueType: fieldValueType,
          isWarm: f.isWarm,
          isWrite: f.isRed || f.isWrite,
          uninitialized: f.uninitialized,
          baseFontSize: f.baseFontSize ?? 30,
          fontMode: f.fontMode || 'ratio',
          font: f.font,
          textColor: f.textColor,
          textAlign: f.textAlign,
          textOffsetX: f.textOffsetX,
          textOffsetY: f.textOffsetY,
          leftLabel: !multiRecord && f.label
            ? {
                text: f.label,
                offsetX: f.labelOffsetX ?? labelOffsetX,
                offsetY: f.labelOffsetY ?? rowBoxH / 2,
                font: f.labelFont || labelFont,
                align: f.labelAlign || 'right',
                color: f.labelColor ?? theme.TEXT_DARK
              }
            : undefined
        });

        if (multiRecord) {
          const rec = vp.recordBox({
            id: f.id || `${prefix}:${key}`,
            x,
            y: rowTop,
            w: cellW,
            h: rowBoxH,
            alpha: f.alpha ?? alpha,
            interactive: false,
            leftLabel: f.label
              ? {
                  text: f.label,
                  offsetX: f.labelOffsetX ?? labelOffsetX,
                  offsetY: f.labelOffsetY ?? labelOffsetY,
                  font: f.labelFont || labelFont,
                  color: f.labelColor ?? theme.TEXT_DARK
                }
              : undefined,
            cells: [cellSpec]
          });
          scene.addRecord(rec, bundleOpts);
          result.records.push(rec);
        } else {
          groupedCells.push(cellSpec);
        }
      }

      if (f.flash) {
        const fx = f.flashX ?? (x + cellW / 2);
        const fy = f.flashY ?? (multiRecord ? rowTop + rowBoxH / 2 : y + idx * rowHeight + gap / 2 + rowBoxH / 2);
        const ov = vp.flashOverlay('circleFlash', {
          id: f.flashId || `flash:${prefix}:${key}`,
          x: fx,
          y: fy,
          r: f.flashRadius ?? std.flashRadius
        });
        scene.addOverlay(ov);
        result.overlays.push(ov);
      }
    });

    if (!multiRecord && groupedCells.length > 0) {
      const rec = vp.recordBox({
        id: spec.id || prefix,
        x,
        y,
        w: cellW,
        h: spec.totalH ?? fields.length * rowHeight,
        alpha,
        interactive: false,
        cells: groupedCells
      });
      scene.addRecord(rec, bundleOpts);
      result.records.push(rec);
      for (const d of pendingDots) scene.addDot(d, bundleOpts);
      for (const c of pendingConnectors) scene.addConnector(c, bundleOpts);
    }

    if (spec.cross) {
      const cx = spec.crossX ?? (spec.header ? x + std.struct.headerOffsetX : x);
      const cy = spec.crossY ?? (spec.header ? y + std.struct.headerOffsetY : y);
      const cw = spec.crossW ?? cellW;
      const defaultCrossH =
        fields.length > 0
          ? (multiRecord ? (fields.length - 1) * rowHeight + cellH : fields.length * rowHeight)
          : 0;
      const ch = spec.crossH ?? defaultCrossH;
      const ov = vp.flashOverlay('cross', {
        id: spec.crossId || `cross:${prefix}`,
        x: cx,
        y: cy,
        w: cw,
        h: ch
      });
      scene.addOverlay(ov);
      result.overlays.push(ov);
    }

    return result;
  }

  // ---------------------------------------------------------------------------
  // Value Array (array of typed value / uninitialized cells)
  // ---------------------------------------------------------------------------
  function createValueArray(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const cellW = spec.cellW ?? spec.cell ?? std.cell;
    const cellH = spec.cellH ?? spec.cell ?? std.cell;
    const radius = spec.radius ?? std.radius;
    const idPrefix = spec.idPrefix || 'cell';
    const orderBucket = spec.orderBucket;
    const bundleOpts = orderBucket ? { bucket: orderBucket } : undefined;
    const findCell = idx =>
      (spec.cells || []).find(c => c.i === idx && !String(c.id).startsWith('old')) ||
      (spec.cells || []).find(c => c.i === idx);

    for (const c of spec.cells || []) {
      const alpha = c.alpha ?? 1;
      const recId = `${idPrefix}:${c.id}`;
      const isHovered = spec.hoveredRecordId === recId;
      const active = spec.isCellActive ? spec.isCellActive(c) : c.active !== false;
      const isUninit = c.v === '?' || c.v === null || c.v === undefined;
      const vType = c.valueType || spec.valueType || (active ? 'int' : 'unused');
      const fill = c.fill ?? (active ? (vType === 'string' ? theme.WARM_CELL_BG : theme.NODE_VAL_BG) : theme.WARM_CELL_BG);
      const textColor = c.textColor ?? (active ? (c.isWrite ? theme.RED : (vType === 'string' ? theme.WARM_CELL_TEXT : theme.VAL_TEXT)) : theme.TEXT_MUTED);
      const fontSize = c.fontSize ?? vp.valueFontSize(String(c.v), isUninit ? 25 : 28, spec.fontMode || 'compact');
      const fontWeight = c.fontWeight ?? (isUninit ? 600 : 700);

      const cell = vp.valueCell(theme, {
        offsetX: 0,
        w: cellW,
        h: cellH,
        radius,
        fill,
        stroke: c.stroke,
        lineWidth: c.lineWidth,
        insetStroke: c.insetStroke,
        value: c.v,
        valueType: active ? (c.valueType || spec.valueType) : 'unused',
        isWrite: c.isWrite,
        textColor,
        font: c.font || (vType === 'string' || vType === 'boolean' ? undefined : `${fontWeight} ${fontSize}px ${vp.FONT_VALUE}`),
        textOffsetY: c.textOffsetY ?? 1,
        index: c.i,
        indexLabelOpts: {
          offsetY: spec.indexLabelGap ?? 8,
          font: spec.indexFont || std.fonts.indexLabel,
          color: theme.TEXT_DARK,
          baseline: spec.indexBaseline || 'alphabetic',
          alpha
        }
      });

      const rec = vp.recordBox({
        id: recId,
        entityId: c.id,
        payload: c.payload ?? c,
        x: c.x,
        y: c.y,
        w: cellW,
        h: cellH,
        alpha,
        interactive: c.interactive !== undefined ? c.interactive : Boolean(spec.interactive),
        ringColor: isHovered ? (spec.hoverRingColor ?? theme.RING_FOCUS) : null,
        tooltip: spec.tooltipFn ? spec.tooltipFn(c, active) : null,
        cells: [cell]
      });
      scene.addRecord(rec, bundleOpts);
    }

    for (const g of spec.ghosts || []) {
      const alpha = (g.alpha ?? 1) * (spec.ghostAlphaFactor ?? 0.85);
      const fontSize = vp.valueFontSize(String(g.v), 28, spec.fontMode || 'compact');
      const rec = vp.standaloneValueBox(theme, {
        id: `ghost:${g.id}`,
        x: g.x,
        y: g.y,
        w: cellW,
        h: cellH,
        radius,
        alpha,
        valueType: g.valueType || spec.valueType || 'int',
        fill: theme.NODE_VAL_BG,
        stroke: g.border !== false ? (spec.ghostStroke ?? theme.RED) : undefined,
        lineWidth: g.border !== false ? (spec.ghostLineWidth ?? 2.5) : undefined,
        value: g.v,
        fontSize,
        fontMode: spec.fontMode || 'compact',
        textOffsetY: spec.ghostTextOffsetY ?? 1
      });
      scene.addRecord(rec, bundleOpts);
    }

    for (const mv of spec.moves || []) {
      const from = findCell(mv.from);
      const to = findCell(mv.to);
      if (from && to) {
        const yOff = spec.moveArrowOffsetY ?? (cellH + 20);
        scene.addConnector(
          vp.pointerArrow({
            id: `move:${mv.from}->${mv.to}`,
            x1: from.x + cellW / 2,
            y1: from.y + yOff,
            x2: to.x + cellW / 2,
            y2: to.y + yOff,
            color: theme.RED,
            lineWidth: spec.moveLineWidth ?? std.stroke.normalWidth,
            head: spec.arrowHead ?? std.stroke.arrowHeadLength
          }),
          bundleOpts
        );
      }
    }

    for (let i = 0; i < (spec.cellLabels || []).length; i++) {
      const l = spec.cellLabels[i];
      const target = findCell(l.i);
      if (target) {
        scene.addOverlay(
          vp.textLabel({
            id: `cellLabel:${i}`,
            text: l.text,
            x: target.x + cellW / 2,
            y: target.y + (spec.cellLabelOffsetY ?? -40),
            font: l.font || spec.cellLabelFont || std.fonts.roleLabel,
            color: vp.resolveSemanticColor(l.color || 'dark', theme),
            align: l.align || 'center',
            baseline: l.baseline || 'alphabetic'
          })
        );
      }
    }

    for (const idx of spec.flashCells || []) {
      const c = findCell(idx);
      if (c) {
        scene.addOverlay(vp.flashOverlay('boxFlash', { id: `flash:cell:${c.id}`, x: c.x, y: c.y, w: cellW, h: cellH }));
      }
    }

    for (const id of spec.flashCellIds || []) {
      const c = (spec.cells || []).find(x => x.id === id);
      if (c) {
        scene.addOverlay(vp.flashOverlay('boxFlash', { id: `flash:cellId:${c.id}`, x: c.x, y: c.y, w: cellW, h: cellH }));
      }
    }

    for (const idx of spec.crossCells || []) {
      const c = findCell(idx);
      if (c) {
        scene.addOverlay(vp.flashOverlay('cross', { id: `cross:cell:${c.id}`, x: c.x, y: c.y, w: cellW, h: cellH }));
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Object / Reference Array (top pointer cells + objects below + moves/ghosts)
  // ---------------------------------------------------------------------------
  function createObjectArray(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const w = spec.cellW ?? spec.cell ?? std.cell;
    const center = spec.cellCenter ?? w / 2;
    const objGap = spec.objGap ?? std.objectGap;
    const radius = spec.radius ?? std.radius;
    const dotR = spec.dotR ?? std.dotR;
    const head = spec.arrowHead ?? std.stroke.arrowHeadLength;
    const normalLw = spec.normalLineWidth ?? std.stroke.normalWidth;
    const highlightLw = spec.highlightLineWidth ?? std.stroke.highlightWidth;
    const orderBucket = spec.orderBucket;
    const bundleOpts = orderBucket ? { bucket: orderBucket } : undefined;

    const idPrefix = spec.idPrefix || 'cell';
    const findPrimary = idx =>
      (spec.cells || []).find(c => c.i === idx && !String(c.id).startsWith('old')) ||
      (spec.cells || []).find(c => c.i === idx);

    for (const cell of spec.cells || []) {
      const alpha = cell.alpha ?? 1;
      const recId = `${idPrefix}:${cell.id}`;
      const isHovered = spec.hoveredRecordId === recId;
      const cellInfo = spec.resolveCell
        ? spec.resolveCell(cell, isHovered)
        : {
            hasReferencedValue: cell.v !== '?' && cell.v !== null && cell.v !== undefined,
            hasUnreachableValue: cell.garbageV !== undefined,
            displayedValue: cell.v !== '?' && cell.v !== null && cell.v !== undefined ? cell.v : cell.garbageV,
            fill: cell.range ? theme.WARM_CELL_BG : theme.NODE_PTR_BG,
            dotColor: theme.PTR_BLUE,
            arrowColor: theme.PTR_BLUE,
            arrowWidth: normalLw,
            drawInlineArrow: cell.v !== '?' && cell.v !== null && cell.v !== undefined,
            canInteract: !String(cell.id).startsWith('old') && !String(cell.id).startsWith('new'),
            ringColor: isHovered ? theme.RING_FOCUS : null,
            tooltip: null
          };

      const ptrCell = vp.pointerCell(theme, {
        offsetX: 0,
        offsetY: 0,
        w,
        h: w,
        radius,
        fill: cellInfo.fill ?? theme.NODE_PTR_BG,
        stroke: cellInfo.stroke,
        lineWidth: cellInfo.lineWidth,
        insetStroke: cellInfo.insetStroke,
        showDot: cellInfo.showDot,
        dotColor: cellInfo.dotColor ?? theme.PTR_BLUE,
        dotR,
        index: cell.i,
        indexLabelOpts: {
          offsetY: spec.indexLabelGap ?? 12,
          font: spec.indexFont || std.fonts.indexLabel,
          color: theme.TEXT_DARK
        }
      });

      const cellList = [ptrCell];
      const defaultHitBoxes = [{ shape: 'rect', x: 0, y: 0, w, h: w }];
      let totalH = w;
      const vy = cell.y + w + objGap;
      const resolvedArrowId = cellInfo.arrowId ?? `cell:${cell.id}:${spec.inlineArrowSuffix || 'valArrow'}`;
      const resolvedArrowAlpha = cellInfo.arrowAlpha ?? alpha;

      if (cellInfo.hasReferencedValue || cellInfo.hasUnreachableValue) {
        const valCell = vp.valueCell(theme, {
          offsetX: 0,
          offsetY: w + objGap,
          w,
          h: w,
          radius,
          value: cellInfo.displayedValue,
          valueType: cellInfo.valueType || spec.valueType || 'int',
          isWrite: cellInfo.isWrite,
          fill: cellInfo.valFill,
          textColor: cellInfo.valTextColor,
          stroke: cellInfo.valStroke,
          lineWidth: cellInfo.valLineWidth,
          insetStroke: cellInfo.valInsetStroke,
          baseFontSize: cellInfo.valBaseFontSize ?? spec.valueBaseFontSize ?? 28,
          fontSize: cellInfo.valFontSize,
          fontMode: cellInfo.valFontMode || spec.valueFontMode || 'ratio',
          font: cellInfo.valFont,
          maxWidth: cellInfo.valMaxWidth
        });
        cellList.push(valCell);
        defaultHitBoxes.push({ shape: 'rect', x: 0, y: w + objGap, w, h: w });
        totalH = w + objGap + w;
      }

      for (const ec of cellInfo.extraCells || []) {
        cellList.push(ec);
      }

      scene.addRecord(
        vp.recordBox({
          id: recId,
          entityId: cell.id,
          payload: cellInfo.payload ?? { i: cell.i, v: cell.v, id: cell.id },
          x: cell.x,
          y: cell.y,
          w,
          h: totalH,
          hitBoxes: cellInfo.hitBoxes ?? defaultHitBoxes,
          alpha,
          interactive: Boolean(cellInfo.canInteract),
          ringColor: cellInfo.ringColor ?? null,
          ringPadding: cellInfo.ringPadding,
          ringRadius: cellInfo.ringRadius,
          tooltip: cellInfo.tooltip ?? null,
          cells: cellList
        }),
        bundleOpts
      );

      if (cellInfo.drawInlineArrow) {
        scene.addConnector(
          vp.pointerArrow({
            id: resolvedArrowId,
            x1: cell.x + center,
            y1: cell.y + center + (cellInfo.arrowStartOffsetY ?? spec.inlineArrowStartOffsetY ?? 0),
            x2: cell.x + center,
            y2: vy,
            color: cellInfo.arrowColor ?? cellInfo.dotColor ?? theme.PTR_BLUE,
            lineWidth: cellInfo.arrowWidth ?? normalLw,
            head,
            alpha: resolvedArrowAlpha
          }),
          bundleOpts
        );
      } else if (cell.arrowTipX !== undefined && cell.arrowTipY !== undefined) {
        scene.addConnector(
          vp.pointerArrow({
            id: resolvedArrowId,
            x1: cell.x + center,
            y1: cell.y + center,
            x2: cell.arrowTipX,
            y2: cell.arrowTipY,
            color: cellInfo.arrowColor ?? cellInfo.dotColor ?? theme.PTR_BLUE,
            lineWidth: cellInfo.arrowWidth ?? normalLw,
            head,
            alpha: resolvedArrowAlpha
          }),
          bundleOpts
        );
      }
    }

    // Copying ghosts
    for (const g of spec.ghosts || []) {
      const gAlpha = (g.alpha ?? 1) * (spec.ghostAlphaFactor ?? 0.85);
      if (spec.showGhostDots) {
        scene.addDot(
          vp.pointerDot({
            x: g.x + center,
            y: g.y + center,
            r: dotR,
            color: theme.PTR_BLUE,
            alpha: gAlpha
          }),
          bundleOpts
        );
      }
      if (g.v !== '?') {
        const vy = g.y + w + objGap;
        scene.addConnector(
          vp.pointerArrow({
            id: `ghost:${g.id}:arrow`,
            x1: g.x + center,
            y1: g.y + center + (spec.ghostArrowStartOffsetY ?? 0),
            x2: g.x + center,
            y2: vy,
            color: theme.PTR_BLUE,
            lineWidth: normalLw,
            head,
            alpha: gAlpha
          }),
          bundleOpts
        );
        scene.addRecord(
          vp.standaloneValueBox(theme, {
            id: `ghost:${g.id}`,
            x: g.x,
            y: vy,
            w,
            h: w,
            radius,
            alpha: gAlpha,
            valueType: g.valueType || spec.valueType || 'int',
            stroke:
              spec.ghostStrokeFn
                ? spec.ghostStrokeFn(g)
                : g.border !== false
                  ? theme.RED
                  : undefined,
            lineWidth:
              spec.ghostLineWidthFn
                ? spec.ghostLineWidthFn(g)
                : g.border !== false
                  ? 3
                  : undefined,
            value: g.v,
            baseFontSize: spec.ghostBaseFontSize ?? 28,
            fontMode: 'ratio'
          }),
          bundleOpts
        );
      }
    }

    // Floating shared object boxes
    for (const o of spec.objBoxes || []) {
      scene.addRecord(
        vp.standaloneValueBox(theme, {
          id: `obj:${o.id}`,
          x: o.x,
          y: o.y + w + objGap,
          w,
          h: w,
          radius,
          alpha: o.alpha ?? 1,
          valueType: o.valueType || spec.valueType || 'int',
          stroke: o.border === false ? undefined : theme.RED,
          lineWidth: o.border === false ? undefined : 3,
          value: o.v,
          baseFontSize: spec.valueBaseFontSize ?? 28,
          fontMode: 'ratio'
        }),
        bundleOpts
      );
    }

    // Explicit refArrows from slots to objBoxes
    for (let i = 0; i < (spec.refArrows || []).length; i++) {
      const r = spec.refArrows[i];
      const slot = (spec.cells || []).find(c => c.i === r.from);
      const obj = (spec.objBoxes || []).find(o => o.id === r.objId);
      if (!slot || (!obj && r.tipX == null)) continue;
      const tipX = r.tipX ?? obj.x + center;
      const tipY = r.tipY ?? obj.y + w + objGap;
      const col = spec.refArrowColorFn ? spec.refArrowColorFn(r) : theme.PTR_BLUE;
      scene.addConnector(
        vp.pointerArrow({
          id: `refArrow:${r.id || r.from}:${r.objId}:${i}`,
          x1: slot.x + center,
          y1: slot.y + center,
          x2: tipX,
          y2: tipY,
          color: col,
          lineWidth: normalLw,
          head
        }),
        bundleOpts
      );
    }

    // Optional shift moves
    for (const mv of spec.moves || []) {
      const from = (spec.cells || []).find(c => c.i === mv.from);
      const to = (spec.cells || []).find(c => c.i === mv.to);
      if (from && to) {
        const yOff = spec.moveArrowOffsetY ?? -35;
        scene.addConnector(
          vp.pointerArrow({
            id: `move:${mv.from}->${mv.to}`,
            x1: from.x + center,
            y1: from.y + yOff,
            x2: to.x + center,
            y2: to.y + yOff,
            color: theme.RED,
            lineWidth: normalLw,
            head
          }),
          bundleOpts
        );
      }
    }

    // Cell labels
    for (let i = 0; i < (spec.cellLabels || []).length; i++) {
      const l = spec.cellLabels[i];
      const target = findPrimary(l.i);
      if (target) {
        scene.addOverlay(
          vp.textLabel({
            id: `cellLabel:${i}`,
            text: l.text,
            x: target.x + center,
            y: target.y + (spec.cellLabelOffsetY ?? -40),
            font: l.font || spec.cellLabelFont || std.fonts.roleLabel,
            color: vp.resolveSemanticColor(l.color || 'dark', theme),
            align: l.align || 'center',
            baseline: l.baseline || 'alphabetic'
          })
        );
      }
    }

    // Flashes & GC crosses
    const flashR = spec.flashRadius ?? std.flashRadius;
    for (const idx of spec.flashRefDots || []) {
      const c = findPrimary(idx);
      if (c) {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: `flash:refDot:${c.id}`,
            x: c.x + center,
            y: c.y + center,
            r: flashR
          })
        );
      }
    }

    for (const idx of spec.flashObjects || []) {
      const c = (spec.cells || []).find(x => x.i === idx);
      if (c && c.v !== '?') {
        scene.addOverlay(
          vp.flashOverlay('boxFlash', {
            id: `flash:obj:${c.id}`,
            x: c.x,
            y: c.y + w + objGap,
            w,
            h: w
          })
        );
      }
    }

    for (const idx of spec.flashCells || []) {
      if (spec.flashCellsAsCircle) {
        const c = findPrimary(idx);
        if (c) {
          scene.addOverlay(
            vp.flashOverlay('circleFlash', {
              id: `flash:cell:${c.id}`,
              x: c.x + center,
              y: c.y + center,
              r: center * 0.9
            })
          );
        }
      } else {
        const c = (spec.cells || []).find(x => x.i === idx);
        if (c) {
          const h = c.v !== '?' ? w + objGap + w : w;
          scene.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `flash:cell:${c.id}`,
              x: c.x,
              y: c.y,
              w,
              h
            })
          );
        }
      }
    }

    for (const idx of spec.flashValueCells || []) {
      const c = findPrimary(idx);
      if (c) {
        scene.addOverlay(
          vp.flashOverlay('boxFlash', {
            id: `flash:val:${c.id}`,
            x: c.x,
            y: c.y + w + objGap,
            w,
            h: w
          })
        );
      }
    }

    for (const id of spec.flashCellIds || []) {
      const c = (spec.cells || []).find(x => x.id === id);
      if (c) {
        if (spec.flashCellIdsExpanded) {
          scene.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `flash:cellId:${c.id}`,
              x: c.x - 4,
              y: c.y - 4,
              w: w + 8,
              h: w + 8
            })
          );
        } else {
          const h = c.v !== '?' ? w + objGap + w : w;
          scene.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `flash:cellId:${c.id}`,
              x: c.x,
              y: c.y,
              w,
              h
            })
          );
        }
      }
    }

    for (const id of spec.crossObjectIds || []) {
      const o = (spec.objBoxes || []).find(x => x.id === id);
      if (o) {
        scene.addOverlay(
          vp.flashOverlay('cross', {
            id: `cross:objId:${id}`,
            x: o.x,
            y: o.y + w + objGap,
            w,
            h: w
          })
        );
      }
    }

    for (const idx of spec.crossObjects || []) {
      const c = (spec.cells || []).find(x => x.i === idx);
      if (c && c.v !== '?') {
        scene.addOverlay(
          vp.flashOverlay('cross', {
            id: `cross:obj:${c.id}`,
            x: c.x,
            y: c.y + w + objGap,
            w,
            h: w
          })
        );
      }
    }

    for (const idx of spec.crossCells || []) {
      if (spec.crossValueOnly) {
        const c = findPrimary(idx);
        if (c) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `cross:val:${c.id}`,
              x: c.x,
              y: c.y + w + objGap,
              w,
              h: w
            })
          );
        }
      } else {
        const c = (spec.cells || []).find(x => x.i === idx);
        if (c) {
          const h = c.v !== '?' ? w + objGap + w : w;
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `cross:cell:${c.id}`,
              x: c.x,
              y: c.y,
              w,
              h
            })
          );
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Linked List Node (built from Layer 2 valueCell & pointerCell)
  // ---------------------------------------------------------------------------
  function createLinkedNode(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const variant = spec.variant || 'singly';
    const orderBucket = spec.orderBucket;
    const bundleOpts = orderBucket ? { bucket: orderBucket } : undefined;
    const n = spec.node || {};
    const alpha = n.alpha ?? spec.alpha ?? 1;
    const recId = spec.id || `node:${n.id ?? n.uid}`;
    const isHovered = spec.isHovered ?? (spec.hoveredRecordId === recId);

    if (variant === 'object') {
      const c = spec.cell ?? std.cell;
      const ng = spec.nodeGap ?? std.nodeGap;
      const nw = spec.nodeW ?? (c * 2 + ng);
      const ey = spec.elemOffsetY ?? std.elemOffsetY;
      const radius = spec.radius ?? std.radius;
      const dotR = spec.dotR ?? std.dotR;
      const head = spec.arrowHead ?? std.stroke.arrowHeadLength;
      const elemColor = spec.elemColor ?? theme.PTR_BLUE;
      const nextColor = spec.nextColor ?? theme.PTR_BLUE;

      const valCell = vp.valueCell(theme, {
        offsetX: 0,
        offsetY: ey,
        w: c,
        h: c,
        radius,
        value: n.e,
        valueType: spec.valueType || 'int',
        isWrite: spec.isWriteElem,
        baseFontSize: spec.valueBaseFontSize ?? 28,
        fontMode: spec.valueFontMode || 'linked',
        font: spec.valueFont,
        textOffsetX: spec.textOffsetX,
        textOffsetY: spec.textOffsetY,
        topLabel: n.index !== undefined
          ? {
              text: String(n.index),
              offsetX: spec.indexOffsetX ?? 0,
              offsetY: spec.indexOffsetY ?? 8,
              font: spec.indexFont || std.fonts.indexLabel,
              color: theme.TEXT_DARK,
              baseline: 'alphabetic',
              alpha
            }
          : undefined
      });
      const elemPtrCell = vp.pointerCell(theme, {
        offsetX: 0,
        offsetY: 0,
        w: c,
        h: c,
        radius,
        externalDot: true
      });
      const nextPtrCell = vp.pointerCell(theme, {
        offsetX: c + ng,
        offsetY: 0,
        w: c,
        h: c,
        radius,
        externalDot: true
      });

      if (isHovered) {
        const hoverInset = spec.hoverExpand ?? 2;
        const hoverLw = spec.hoverLineWidth ?? 2.5;
        const hoverR = spec.hoverRadius ?? 9;
        scene.addOverlay(
          vp.flashOverlay('strokeRect', {
            id: `hover:body:${n.id}`,
            x: n.x - hoverInset,
            y: n.y - (spec.hoverTopPad ?? hoverInset),
            w: nw + hoverInset * 2,
            h: c + (spec.hoverTopPad ?? hoverInset) * (spec.hoverExpand ? 1 : 2),
            stroke: theme.RING_FOCUS,
            lineWidth: hoverLw,
            radius: hoverR,
            alpha
          })
        );
        scene.addOverlay(
          vp.flashOverlay('strokeRect', {
            id: `hover:elem:${n.id}`,
            x: n.x - hoverInset,
            y: n.y + ey - (spec.hoverTopPad ?? hoverInset),
            w: c + hoverInset * 2,
            h: c + (spec.hoverTopPad ?? hoverInset) * (spec.hoverExpand ? 1 : 2),
            stroke: theme.RING_FOCUS,
            lineWidth: hoverLw,
            radius: hoverR,
            alpha
          })
        );
      }

      scene.addRecord(
        vp.recordBox({
          id: recId,
          entityId: n.id,
          payload: spec.payload ?? n,
          x: n.x,
          y: n.y,
          w: nw,
          h: c,
          alpha,
          interactive: spec.interactive !== false,
          headerLabel: spec.bottomLabel
            ? {
                text: spec.bottomLabel,
                offsetX: nw / 2,
                offsetY: c + (spec.bottomLabelOffsetY ?? 17),
                font: spec.bottomLabelFont || std.fonts.roleLabel,
                color: theme.TEXT_DARK,
                align: 'center',
                baseline: 'middle'
              }
            : undefined,
          hitBoxes: [
            { shape: 'rect', x: 0, y: 0, w: nw, h: c },
            { shape: 'rect', x: 0, y: ey, w: c, h: c }
          ],
          tooltip: spec.tooltip,
          cells: [valCell, elemPtrCell, nextPtrCell]
        }),
        bundleOpts
      );

      scene.addConnector(
        vp.pointerArrow({
          id: `node:${n.id}:elemArrow`,
          x1: n.x + c / 2,
          y1: n.y + c / 2,
          x2: n.x + c / 2,
          y2: n.y + ey + c,
          color: elemColor,
          lineWidth: std.stroke.normalWidth,
          head,
          alpha
        }),
        bundleOpts
      );
      scene.addDot(
        vp.pointerDot({
          id: spec.elemDotId || `dot:node:${n.id}:element`,
          x: n.x + c / 2,
          y: n.y + c / 2,
          r: dotR,
          color: elemColor,
          alpha
        }),
        bundleOpts
      );

      if (!spec.nextUninitialized) {
        scene.addDot(
          vp.pointerDot({
            id: spec.nextDotId || `dot:node:${n.id}:next`,
            x: n.x + c + ng + c / 2,
            y: n.y + c / 2,
            r: dotR,
            color: nextColor,
            alpha
          }),
          bundleOpts
        );
      }

      if (spec.nextTarget || (spec.nextTipX != null && spec.nextTipY != null)) {
        scene.addConnector(
          vp.pointerArrow({
            id: `node:${n.id}:next`,
            x1: n.x + c + ng + c / 2,
            y1: n.y + c / 2,
            x2: spec.nextTipX ?? spec.nextTarget.x,
            y2: spec.nextTipY ?? spec.nextTarget.y,
            detourAmount: spec.detourAmount ?? 0,
            detourOffset: spec.detourOffset ?? std.stroke.detourOffset,
            detourThreshold: spec.detourThreshold ?? std.stroke.detourThreshold,
            detourMode: spec.detourMode || 'detour',
            color: nextColor,
            lineWidth: std.stroke.normalWidth,
            head,
            alpha
          }),
          bundleOpts
        );
      }

      if (spec.flashNew) {
        scene.addOverlay(
          vp.flashOverlay('lFlash', {
            id: `flash:new:${n.id}`,
            x: n.x,
            y: n.y,
            cellW: c,
            nodeW: nw,
            elemOffsetY: ey
          })
        );
      }
      if (spec.flashElemRef) {
        scene.addOverlay(vp.flashOverlay('circleFlash', { id: `flash:elemref:${n.id}`, x: n.x + c / 2, y: n.y + c / 2, r: std.flashRadius }));
      }
      if (spec.flashNext) {
        scene.addOverlay(vp.flashOverlay('circleFlash', { id: `flash:next:${n.id}`, x: n.x + c + ng + c / 2, y: n.y + c / 2, r: std.flashRadius }));
      }
      if (spec.flashElement) {
        const ep = spec.flashElementPad ?? 2;
        scene.addOverlay(
          vp.flashOverlay('boxFlash', {
            id: `flash:elem:${n.id}`,
            x: n.x - ep,
            y: n.y + ey - ep,
            w: c + (spec.flashElementExtraW ?? 4),
            h: c + (spec.flashElementExtraW ?? 4)
          })
        );
      }
      if (spec.cross) {
        scene.addOverlay(vp.flashOverlay('cross', { id: `cross:node:${n.id}`, x: n.x, y: n.y, w: nw, h: c }));
      }
      return;
    }

    if (variant === 'doublyObject') {
      const c = spec.cell ?? std.cell;
      const ng = spec.nodeGap ?? std.nodeGap;
      const nw = spec.nodeW ?? (c * 3 + ng * 2);
      const ey = spec.elemOffsetY ?? std.elemOffsetY;
      const radius = spec.radius ?? std.radius;
      const dotR = spec.dotR ?? std.dotR;
      const head = spec.arrowHead ?? std.stroke.arrowHeadLength;
      const prevTrackY = spec.prevTrackY ?? 38;
      const nextTrackY = spec.nextTrackY ?? 20;
      const elemColor = spec.elemColor ?? theme.PTR_BLUE;
      const prevColor = spec.prevColor ?? theme.PTR_BLUE;
      const nextColor = spec.nextColor ?? theme.PTR_BLUE;
      const nextCellOffsetX = (c + ng) * 2;

      const valCell = vp.valueCell(theme, {
        offsetX: c + ng,
        offsetY: ey,
        w: c,
        h: c,
        radius,
        value: n.e,
        valueType: spec.valueType || 'int',
        isWrite: spec.isWriteElem,
        baseFontSize: spec.valueBaseFontSize ?? 28,
        fontMode: spec.valueFontMode || 'linked',
        font: spec.valueFont,
        textOffsetX: spec.textOffsetX,
        textOffsetY: spec.textOffsetY,
        topLabel: n.index !== undefined
          ? {
              text: String(n.index),
              offsetX: spec.indexOffsetX ?? 0,
              offsetY: spec.indexOffsetY ?? 8,
              font: spec.indexFont || std.fonts.indexLabel,
              color: theme.TEXT_DARK,
              baseline: 'alphabetic',
              alpha
            }
          : undefined
      });

      const prevPtrCell = vp.pointerCell(theme, {
        offsetX: 0,
        offsetY: 0,
        w: c,
        h: c,
        radius,
        externalDot: true
      });
      const elemPtrCell = vp.pointerCell(theme, {
        offsetX: c + ng,
        offsetY: 0,
        w: c,
        h: c,
        radius,
        externalDot: true
      });
      const nextPtrCell = vp.pointerCell(theme, {
        offsetX: nextCellOffsetX,
        offsetY: 0,
        w: c,
        h: c,
        radius,
        externalDot: true
      });

      if (isHovered) {
        const hoverInset = spec.hoverExpand ?? 2;
        const hoverLw = spec.hoverLineWidth ?? 2.5;
        const hoverR = spec.hoverRadius ?? 9;
        scene.addOverlay(
          vp.flashOverlay('strokeRect', {
            id: `hover:body:${n.id}`,
            x: n.x - hoverInset,
            y: n.y - (spec.hoverTopPad ?? hoverInset),
            w: nw + hoverInset * 2,
            h: c + (spec.hoverTopPad ?? hoverInset) * 2,
            stroke: theme.RING_FOCUS,
            lineWidth: hoverLw,
            radius: hoverR,
            alpha
          })
        );
        scene.addOverlay(
          vp.flashOverlay('strokeRect', {
            id: `hover:elem:${n.id}`,
            x: n.x + c + ng - hoverInset,
            y: n.y + ey - (spec.hoverTopPad ?? hoverInset),
            w: c + hoverInset * 2,
            h: c + (spec.hoverTopPad ?? hoverInset) * 2,
            stroke: theme.RING_FOCUS,
            lineWidth: hoverLw,
            radius: hoverR,
            alpha
          })
        );
      }

      scene.addRecord(
        vp.recordBox({
          id: recId,
          entityId: n.id,
          payload: spec.payload ?? n,
          x: n.x,
          y: n.y,
          w: nw,
          h: c,
          alpha,
          interactive: spec.interactive !== false,
          headerLabel: spec.bottomLabel
            ? {
                text: spec.bottomLabel,
                offsetX: nw / 2,
                offsetY: c + (spec.bottomLabelOffsetY ?? 17),
                font: spec.bottomLabelFont || std.fonts.roleLabel,
                color: theme.TEXT_DARK,
                align: 'center',
                baseline: 'middle'
              }
            : undefined,
          hitBoxes: [
            { shape: 'rect', x: 0, y: 0, w: nw, h: c },
            { shape: 'rect', x: c + ng, y: ey, w: c, h: c }
          ],
          tooltip: spec.tooltip,
          cells: [valCell, prevPtrCell, elemPtrCell, nextPtrCell]
        }),
        bundleOpts
      );

      // Element pointer arrow and dot (vertical up)
      scene.addConnector(
        vp.pointerArrow({
          id: `node:${n.id}:elemArrow`,
          x1: n.x + c + ng + c / 2,
          y1: n.y + c / 2,
          x2: n.x + c + ng + c / 2,
          y2: n.y + ey + c,
          color: elemColor,
          lineWidth: std.stroke.normalWidth,
          head,
          alpha
        }),
        bundleOpts
      );
      scene.addDot(
        vp.pointerDot({
          id: spec.elemDotId || `dot:node:${n.id}:element`,
          x: n.x + c + ng + c / 2,
          y: n.y + c / 2,
          r: dotR,
          color: elemColor,
          alpha
        }),
        bundleOpts
      );

      const prevDotY = spec.prevDotY ?? (n.prev == null ? n.y + c / 2 : n.y + prevTrackY);
      const nextDotY = spec.nextDotY ?? (n.next == null ? n.y + c / 2 : n.y + nextTrackY);

      // Previous pointer dot and connector
      if (!spec.prevUninitialized) {
        scene.addDot(
          vp.pointerDot({
            id: spec.prevDotId || `dot:node:${n.id}:prev`,
            x: n.x + c / 2,
            y: prevDotY,
            r: dotR,
            color: prevColor,
            alpha: (spec.prevDotAlpha ?? 1) * alpha
          }),
          bundleOpts
        );
      }
      if (spec.prevArrow) {
        scene.addConnector(
          vp.connector({
            id: `node:${n.id}:prev`,
            route: spec.prevArrow.routed ? 'routed' : 'straight',
            below: spec.prevArrow.below !== false,
            x1: n.x + c / 2,
            y1: prevDotY,
            x2: spec.prevArrow.x2,
            y2: spec.prevArrow.y2,
            color: prevColor,
            lineWidth: std.stroke.normalWidth,
            head,
            dashed: Boolean(spec.prevDangling),
            alpha: spec.prevArrow.alpha ?? alpha
          }),
          bundleOpts
        );
      }

      // Next pointer dot and connector
      if (!spec.nextUninitialized) {
        scene.addDot(
          vp.pointerDot({
            id: spec.nextDotId || `dot:node:${n.id}:next`,
            x: n.x + nextCellOffsetX + c / 2,
            y: nextDotY,
            r: dotR,
            color: nextColor,
            alpha: (spec.nextDotAlpha ?? 1) * alpha
          }),
          bundleOpts
        );
      }
      if (spec.nextArrow) {
        scene.addConnector(
          vp.connector({
            id: `node:${n.id}:next`,
            route: spec.nextArrow.routed ? 'routed' : 'straight',
            below: spec.nextArrow.below ?? false,
            x1: n.x + nextCellOffsetX + c / 2,
            y1: nextDotY,
            x2: spec.nextArrow.x2,
            y2: spec.nextArrow.y2,
            color: nextColor,
            lineWidth: std.stroke.normalWidth,
            head,
            dashed: Boolean(spec.nextDangling),
            alpha: spec.nextArrow.alpha ?? alpha
          }),
          bundleOpts
        );
      }

      // Overlays
      if (spec.flashNew) {
        scene.addOverlay(
          vp.flashOverlay('boxFlash', {
            id: `flash:new:${n.id}`,
            x: n.x - 4,
            y: n.y - 4,
            w: nw + 8,
            h: c + 8
          })
        );
      }
      if (spec.flashElemRef) {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: `flash:elemref:${n.id}`,
            x: n.x + c + ng + c / 2,
            y: n.y + c / 2,
            r: std.flashRadius
          })
        );
      }
      if (spec.flashPrev) {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: `flash:prev:${n.id}`,
            x: n.x + c / 2,
            y: prevDotY,
            r: std.flashRadius
          })
        );
      }
      if (spec.flashNext) {
        scene.addOverlay(
          vp.flashOverlay('circleFlash', {
            id: `flash:next:${n.id}`,
            x: n.x + nextCellOffsetX + c / 2,
            y: nextDotY,
            r: std.flashRadius
          })
        );
      }
      if (spec.flashElement) {
        const ep = spec.flashElementPad ?? 2;
        scene.addOverlay(
          vp.flashOverlay('boxFlash', {
            id: `flash:elem:${n.id}`,
            x: n.x + c + ng - ep,
            y: n.y + ey - ep,
            w: c + (spec.flashElementExtraW ?? 4),
            h: c + (spec.flashElementExtraW ?? 4)
          })
        );
      }
      if (spec.cross) {
        scene.addOverlay(
          vp.flashOverlay('cross', {
            id: `cross:node:${n.id}`,
            x: n.x,
            y: n.y,
            w: nw,
            h: c
          })
        );
        scene.addOverlay(
          vp.flashOverlay('cross', {
            id: `cross:elem:${n.id}`,
            x: n.x + c + ng,
            y: n.y + ey,
            w: c,
            h: c
          })
        );
      }
      return;
    }

    if (variant === 'singly') {
      const c = spec.cell ?? std.cell;
      const ng = spec.nodeGap ?? std.nodeGap;
      const nw = spec.nodeW ?? (c * 2 + ng);
      const radius = spec.radius ?? std.radius;
      const dotR = spec.dotR ?? std.dotR;
      const head = spec.arrowHead ?? std.stroke.arrowHeadLength;
      const nextColor = spec.nextColor ?? theme.PTR_BLUE;

      const valCell = vp.valueCell(theme, {
        offsetX: 0,
        offsetY: 0,
        w: c,
        h: c,
        radius,
        value: n.e,
        valueType: spec.valueType || 'int',
        isWrite: spec.isWriteElem,
        uninitialized: spec.elemUninitialized,
        baseFontSize: spec.valueBaseFontSize ?? 28,
        fontMode: 'compact',
        font: spec.valueFont,
        textOffsetY: spec.textOffsetY
      });
      const ptrCell = vp.pointerCell(theme, {
        offsetX: c + ng,
        offsetY: 0,
        w: c,
        h: c,
        radius,
        externalDot: true
      });

      const resolvedHeader = spec.headerLabel
        ? (typeof spec.headerLabel === 'object'
            ? { font: std.fonts.indexLabel, color: theme.TEXT_DARK, offsetX: nw / 2, offsetY: -12, align: 'center', baseline: 'alphabetic', ...spec.headerLabel }
            : { text: String(spec.headerLabel), font: std.fonts.indexLabel, color: theme.TEXT_DARK, offsetX: nw / 2, offsetY: -12, align: 'center', baseline: 'alphabetic' })
        : undefined;

      scene.addRecord(
        vp.recordBox({
          id: recId,
          entityId: n.id,
          payload: spec.payload ?? n,
          x: n.x,
          y: n.y,
          w: nw,
          h: c,
          alpha,
          interactive: spec.interactive !== false,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          tooltip: spec.tooltip,
          headerLabel: resolvedHeader,
          cells: [valCell, ptrCell]
        }),
        bundleOpts
      );

      if (!spec.nextUninitialized) {
        scene.addDot(
          vp.pointerDot({
            id: spec.nextDotId || `dot:node:${n.id}:next`,
            x: n.x + c + ng + c / 2,
            y: n.y + c / 2,
            r: dotR,
            color: nextColor,
            alpha
          }),
          bundleOpts
        );
      }

      if (spec.nextTarget || (spec.nextTipX != null && spec.nextTipY != null)) {
        scene.addConnector(
          vp.pointerArrow({
            id: `node:${n.id}:next`,
            x1: n.x + c + ng + c / 2,
            y1: n.y + c / 2,
            x2: spec.nextTipX ?? spec.nextTarget.x,
            y2: spec.nextTipY ?? spec.nextTarget.y,
            detourAmount: spec.detourAmount ?? 0,
            detourOffset: spec.detourOffset ?? std.stroke.detourOffset,
            detourThreshold: spec.detourThreshold ?? std.stroke.detourThreshold,
            detourMode: spec.detourMode || 'detour',
            color: nextColor,
            lineWidth: spec.arrowLineWidth ?? std.stroke.normalWidth,
            head,
            dashed: Boolean(spec.nextDangling),
            alpha
          }),
          bundleOpts
        );
      }

      if (spec.flashNew) {
        scene.addOverlay(vp.flashOverlay('boxFlash', { id: `flash:new:${n.id}`, x: n.x - 4, y: n.y - 4, w: nw + 8, h: c + 8 }));
      }
      if (spec.flashValue) {
        scene.addOverlay(vp.flashOverlay('boxFlash', { id: `flash:val:${n.id}`, x: n.x - 2, y: n.y - 2, w: c + 4, h: c + 4 }));
      }
      if (spec.flashNext) {
        scene.addOverlay(vp.flashOverlay('circleFlash', { id: `flash:next:${n.id}`, x: n.x + c + ng + c / 2, y: n.y + c / 2, r: std.flashRadius }));
      }
      if (spec.cross) {
        scene.addOverlay(vp.flashOverlay('cross', { id: `cross:node:${n.id}`, x: n.x, y: n.y, w: nw, h: c }));
      }
      return;
    }

    if (variant === 'doubly') {
      const c = spec.cell ?? std.cell;
      const ng = spec.nodeGap ?? std.nodeGap;
      const vw = spec.valueW ?? std.doublyValueW;
      const nw = spec.nodeW ?? (c * 2 + vw + ng * 2);
      const nextOffsetX = c + ng + vw + ng;
      const radius = spec.radius ?? std.radius;
      const dotR = spec.dotR ?? std.dotR;
      const head = spec.arrowHead ?? std.stroke.arrowHeadLength;
      const prevColor = spec.prevColor ?? theme.PTR_BLUE;
      const nextColor = spec.nextColor ?? theme.PTR_BLUE;
      const lblFont = spec.ptrLabelFont || std.fonts.indexLabel;

      const prevCell = vp.pointerCell(theme, {
        offsetX: 0,
        w: c,
        h: c,
        radius,
        fill: theme.NODE_PTR_BG,
        externalDot: true,
        topLabel: {
          text: spec.prevLabel ?? 'p_prev',
          font: lblFont,
          color: theme.TEXT_DARK,
          offsetY: 15
        }
      });
      const valCell = vp.valueCell(theme, {
        offsetX: c + ng,
        w: vw,
        h: c,
        radius,
        valueType: spec.valueType || 'string',
        isWarm: true,
        isWrite: spec.isWriteElem,
        value: spec.displayText ?? '',
        font: spec.valueFont
      });
      const nextCell = vp.pointerCell(theme, {
        offsetX: nextOffsetX,
        w: c,
        h: c,
        radius,
        fill: theme.NODE_PTR_BG,
        externalDot: true,
        topLabel: {
          text: spec.nextLabel ?? 'p_next',
          font: lblFont,
          color: theme.TEXT_DARK,
          offsetY: 15
        }
      });

      scene.addRecord(
        vp.recordBox({
          id: recId,
          entityId: n.id,
          payload: spec.payload ?? n,
          x: n.x,
          y: n.y,
          w: nw,
          h: c,
          alpha,
          interactive: spec.interactive !== false,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          tooltip: spec.tooltip,
          cells: [prevCell, valCell, nextCell]
        }),
        bundleOpts
      );

      if (!spec.prevUninitialized) {
        scene.addDot(
          vp.pointerDot({
            id: `dot:prev:${n.id}`,
            x: n.x + c / 2,
            y: n.y + c / 2,
            r: dotR,
            color: prevColor,
            alpha: (spec.prevDotAlpha ?? 1) * alpha
          }),
          bundleOpts
        );
      }
      if (!spec.nextUninitialized) {
        scene.addDot(
          vp.pointerDot({
            id: `dot:next:${n.id}`,
            x: n.x + nextOffsetX + c / 2,
            y: n.y + c / 2,
            r: dotR,
            color: nextColor,
            alpha: (spec.nextDotAlpha ?? 1) * alpha
          }),
          bundleOpts
        );
      }
      if (spec.prevArrow) {
        scene.addConnector(
          vp.connector({
            id: `node:${n.id}:prev`,
            route: spec.prevArrow.routed ? 'routed' : 'straight',
            below: spec.prevArrow.below,
            x1: n.x + c / 2,
            y1: n.y + c / 2,
            x2: spec.prevArrow.x2,
            y2: spec.prevArrow.y2,
            color: prevColor,
            lineWidth: std.stroke.normalWidth,
            head,
            dashed: false,
            alpha: spec.prevArrow.alpha ?? alpha
          }),
          bundleOpts
        );
      }
      if (spec.nextArrow) {
        scene.addConnector(
          vp.connector({
            id: `node:${n.id}:next`,
            route: spec.nextArrow.routed ? 'routed' : 'straight',
            below: spec.nextArrow.below,
            x1: n.x + nextOffsetX + c / 2,
            y1: n.y + c / 2,
            x2: spec.nextArrow.x2,
            y2: spec.nextArrow.y2,
            color: nextColor,
            lineWidth: std.stroke.normalWidth,
            head,
            dashed: false,
            alpha: spec.nextArrow.alpha ?? alpha
          }),
          bundleOpts
        );
      }
      return;
    }

    if (variant === 'hashEntry') {
      const w = spec.width ?? 46;
      const boxH = spec.boxH ?? 32;
      const nodeGap = spec.nodeGap ?? 2;
      const ptrH = spec.ptrH ?? 18;
      const radius = spec.radius ?? std.radius;
      const ptrRadius = spec.ptrRadius ?? Math.min(radius, 6);
      const keyStr = String(spec.key ?? '');
      const valFont = spec.font || `700 ${vp.valueFontSize(keyStr, spec.baseFontSize ?? 19, 'compact')}px ${vp.FONT_VALUE}`;
      const valCell = vp.valueCell(theme, {
        offsetX: 0,
        offsetY: 0,
        w,
        h: boxH,
        radius,
        fill: spec.bg ?? theme.NODE_VAL_BG,
        stroke: spec.dataBorder,
        lineWidth: spec.dataBorderWidth,
        insetStroke: true,
        value: spec.key,
        textColor: spec.dataTextColor ?? theme.VAL_TEXT,
        font: valFont,
        maxWidth: w - 6
      });
      const ptrCell = vp.pointerCell(theme, {
        offsetX: 0,
        offsetY: boxH + nodeGap,
        w,
        h: ptrH,
        radius: ptrRadius,
        fill: spec.ptrBg ?? theme.NODE_PTR_BG,
        stroke: spec.ptrBorder,
        lineWidth: spec.ptrWidth,
        insetStroke: true,
        dotColor: spec.fgPtr ?? theme.PTR_BLUE,
        dotR: spec.dotR ?? 5
      });
      scene.addRecord(
        vp.recordBox({
          id: recId,
          interactive: Boolean(spec.interactive),
          payload: spec.payload,
          tooltip: spec.tooltip,
          ringColor: spec.ringColor !== undefined ? spec.ringColor : (isHovered ? theme.RING_FOCUS : null),
          x: (spec.x ?? 0) - w / 2,
          y: spec.y ?? 0,
          w,
          h: boxH + nodeGap + ptrH,
          alpha,
          cells: [valCell, ptrCell]
        }),
        bundleOpts
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Iterator Box (`iterator` purple handle -> `current` ptr or `index` val)
  // ---------------------------------------------------------------------------
  function createIteratorBox(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const orderBucket = spec.orderBucket;
    const bundleOpts = orderBucket ? { bucket: orderBucket } : undefined;
    const mode = spec.mode || 'node';
    const w = spec.w ?? std.cell;
    const h = spec.h ?? std.cell;
    const radius = spec.radius ?? std.radius;
    const dotR = spec.dotR ?? std.dotR;
    const head = spec.head ?? std.stroke.arrowHeadLength;
    const lw = spec.lineWidth ?? std.stroke.normalWidth;
    const alpha = spec.alpha ?? 1;

    if (mode === 'index') {
      const it = spec.iterator || {};
      const boxX = it.x - w;
      const boxY = it.y;
      const valueY = it.y + h + 38;
      const lblFont = spec.labelFont || std.fonts.pointerLabel;

      scene.addBundle(
        vp.pointerVariable(theme, {
          id: `iter:${it.id}:ref`,
          arrowId: `iter:${it.id}:arrow`,
          variant: 'handle',
          label: it.label || 'iterator',
          labelPosition: 'left',
          labelOffsetX: spec.labelOffsetX ?? -12,
          labelOffsetY: spec.labelOffsetY ?? h / 2,
          labelFont: lblFont,
          x: boxX,
          y: boxY,
          w,
          h,
          radius,
          dotR,
          target: { x: it.x, y: valueY },
          lineWidth: lw,
          head,
          alpha
        }),
        bundleOpts
      );

      scene.addRecord(
        vp.standaloneValueBox(theme, {
          id: `iter:${it.id}:cur`,
          x: it.x,
          y: valueY,
          w,
          h,
          radius,
          alpha,
          value: it.index,
          valueType: 'int',
          baseFontSize: 28,
          fontMode: 'ratio',
          recordLeftLabel: {
            text: 'index',
            offsetX: spec.labelOffsetX ?? -12,
            offsetY: h / 2,
            font: lblFont,
            color: theme.TEXT_DARK
          }
        }),
        bundleOpts
      );
      return;
    }

    const it = spec.iterator || {};
    const cx = it.x;
    const cy = it.y;
    const ix = cx - (spec.handleOffsetX ?? 85);
    const iy = cy - (spec.handleOffsetY ?? 60);
    const col = vp.resolvePointerColor(theme, {
      isRed: spec.isRed,
      isGreen: spec.isGreen,
      isDangling: spec.isDangling
    });
    const isUninit = Boolean(spec.uninitialized);
    const lblFont = spec.labelFont || std.fonts.pointerLabel;

    scene.addBundle(
      vp.pointerVariable(theme, {
        id: spec.handleId || 'ptr:iterator:obj',
        arrowId: spec.handleArrowId || 'ptr:iterator:boxarrow',
        variant: 'handle',
        label: 'iterator',
        labelPosition: 'left',
        labelOffsetX: spec.handleLabelOffsetX ?? std.struct.headerLabelOffsetX,
        labelOffsetY: spec.handleLabelOffsetY ?? h / 2,
        labelBaseline: 'middle',
        labelFont: lblFont,
        x: ix,
        y: iy,
        w,
        h,
        radius,
        dotR,
        target: { x: cx, y: cy + h / 2 },
        lineWidth: lw,
        head,
        alpha
      }),
      bundleOpts
    );

    scene.addBundle(
      vp.pointerVariable(theme, {
        id: spec.currentId || 'ptr:iterator:cur',
        arrowId: spec.currentArrowId || 'ptr:iterator:arrow',
        variant: 'var',
        label: 'current',
        labelPosition: spec.currentLabelPosition ?? 'top',
        labelOffsetX: spec.currentLabelOffsetX ?? w / 2,
        labelOffsetY: spec.currentLabelOffsetY ?? -10,
        labelBaseline: spec.currentLabelBaseline ?? 'alphabetic',
        labelFont: lblFont,
        x: cx,
        y: cy,
        w,
        h,
        radius,
        dotR,
        color: col,
        state: isUninit ? 'uninitialized' : 'active',
        target: !isUninit ? spec.target : null,
        lineWidth: lw,
        head,
        alpha,
        flash: spec.flash,
        flashRadius: std.flashRadius
      }),
      bundleOpts
    );

    if (spec.cross) {
      scene.addOverlay(vp.flashOverlay('cross', { id: 'cross:it:obj', x: ix, y: iy, w, h }));
      if (spec.crossCurrent !== false) {
        scene.addOverlay(vp.flashOverlay('cross', { id: 'cross:it:cur', x: cx, y: cy, w, h }));
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Finder Box & Binary Search Widgets
  // ---------------------------------------------------------------------------
  function createFinderBox(theme, scene, spec = {}) {
    const std = S();
    return createStructPanel(theme, scene, {
      prefix: spec.prefix || 'finder',
      x: spec.x,
      y: spec.y,
      cellW: spec.cellW ?? std.struct.cellW,
      cellH: spec.cellH ?? std.struct.cellH,
      rowStep: spec.rowStep ?? spec.rowHeight ?? std.struct.rowStep,
      rowHeight: spec.rowHeight ?? std.struct.rowHeight,
      gap: spec.gap ?? std.struct.rowGap,
      rowStrokeCompensation: spec.rowStrokeCompensation ?? 0,
      alpha: spec.alpha ?? 1,
      arrowHead: spec.arrowHead ?? std.stroke.arrowHeadLength,
      dotR: spec.dotR ?? std.dotR,
      labelFont: spec.labelFont || std.fonts.structLabel,
      orderBucket: spec.orderBucket,
      header: {
        id: spec.headerId || 'ptr:finder',
        arrowId: spec.headerArrowId || 'ptr:finder:arrow',
        renderAs: spec.headerRenderAs || 'pointer',
        externalDot: spec.headerExternalDot,
        label: 'finder',
        offsetX: spec.handleOffsetX ?? -90,
        offsetY: spec.handleOffsetY ?? -90,
        targetOffsetY: spec.handleTargetOffsetY ?? 0,
        labelOffsetX: spec.handleLabelOffsetX ?? -14,
        labelOffsetY: spec.handleLabelOffsetY ?? (std.struct.cellH / 2),
        labelBaseline: spec.handleLabelBaseline,
        labelFont: spec.handleLabelFont || std.fonts.handleLabel,
        dotR: spec.dotR ?? std.dotR,
        head: spec.arrowHead ?? std.stroke.arrowHeadLength
      },
      fields: spec.fields || [],
      cross: spec.cross,
      crossId: spec.crossId || 'finder:cross',
      crossX: spec.crossX,
      crossY: spec.crossY,
      crossW: spec.crossW,
      crossH: spec.crossH
    });
  }

  // ---------------------------------------------------------------------------
  // Hash Function Flow Box (`key -> [hash] -> bucket`)
  // ---------------------------------------------------------------------------
  function createHashBox(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const fade = spec.alpha ?? 1;
    if (fade <= 0.02) return;
    const w = spec.w ?? 94;
    const h = spec.h ?? 38;
    const radius = spec.radius ?? std.radius;
    const arrowLw = spec.lineWidth ?? std.stroke.normalWidth;
    const arrowHead = spec.arrowHead ?? std.stroke.arrowHeadLength;
    const boxX = (spec.centerX ?? 0) - w / 2;
    const boxY = spec.y ?? 0;
    const midY = boxY + h / 2;
    const keyStr = String(spec.key ?? '');
    const keyFont = keyStr.length <= 2 ? 22 : keyStr.length <= 4 ? 17 : 13;
    const arrowColor = spec.arrowColor ?? theme.VISIT;
    const orderBucket = spec.orderBucket;
    const bundleOpts = orderBucket ? { bucket: orderBucket } : undefined;
    const idPrefix = spec.idPrefix || 'hash';

    scene.addOverlay(
      vp.textLabel({
        id: `${idPrefix}:key`,
        text: keyStr,
        x: boxX - 52,
        y: midY,
        font: `700 ${keyFont}px ${vp.FONT_VALUE}`,
        align: 'right',
        baseline: 'middle',
        color: theme.VAL_TEXT,
        alpha: fade
      })
    );

    scene.addConnector(
      vp.pointerArrow({
        id: `${idPrefix}:in`,
        x1: boxX - 46,
        y1: midY,
        x2: boxX - 2,
        y2: midY,
        color: arrowColor,
        lineWidth: arrowLw,
        head: arrowHead,
        alpha: fade
      }),
      bundleOpts
    );

    if (spec.renderBoxAsRecord !== false) {
      scene.addRecord(
        vp.standaloneValueBox(theme, {
          id: `${idPrefix}:box`,
          x: boxX,
          y: boxY,
          w,
          h,
          radius,
          fill: theme.CHECK,
          value: 'hash',
          textColor: spec.boxTextColor ?? theme.CHECK_TEXT,
          font: `700 18px ${vp.FONT_CODE}`,
          alpha: fade
        }),
        bundleOpts
      );
    } else {
      scene.addOverlay(
        vp.flashOverlay('fillRect', {
          id: `${idPrefix}:box`,
          x: boxX,
          y: boxY,
          w,
          h,
          radius,
          fill: theme.CHECK,
          alpha: fade
        })
      );
      scene.addOverlay(
        vp.textLabel({
          id: `${idPrefix}:boxLabel`,
          text: 'hash',
          x: boxX + w / 2,
          y: midY,
          font: `700 18px ${vp.FONT_CODE}`,
          color: spec.boxTextColor ?? theme.CHECK_TEXT,
          align: 'center',
          baseline: 'middle',
          alpha: fade
        })
      );
    }

    scene.addConnector(
      vp.pointerArrow({
        id: `${idPrefix}:out`,
        x1: boxX + w + 2,
        y1: midY,
        x2: boxX + w + 46,
        y2: midY,
        color: arrowColor,
        lineWidth: arrowLw,
        head: arrowHead,
        alpha: fade
      }),
      bundleOpts
    );

    scene.addOverlay(
      vp.textLabel({
        id: `${idPrefix}:result`,
        text: String(spec.hash ?? ''),
        x: boxX + w + 52,
        y: midY,
        font: `700 22px ${vp.FONT_VALUE}`,
        align: 'left',
        baseline: 'middle',
        color: theme.TEXT_DARK,
        alpha: fade
      })
    );
  }

  // ---------------------------------------------------------------------------
  // Tree Visual Components (Circle & Struct Views, Root Pointer, Edges, Overlays)
  // ---------------------------------------------------------------------------
  function createTreeRootPointer(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const T = std.tree;
    const ptrW = spec.w ?? T.structPtrW;
    const ptrH = spec.h ?? T.structH;
    const cx = spec.cx ?? 0;
    const cy = spec.cy ?? T.rootDefaultY;
    const x = spec.x ?? (cx - ptrW / 2);
    const y = spec.y ?? (cy - ptrH / 2);
    const hasTarget = Boolean(spec.target && spec.target.x !== undefined && spec.target.y !== undefined);
    const fill = spec.fill ?? theme.NODE_PTR_BG;
    const arrowColor = spec.arrowColor ?? spec.color ?? theme.PTR_BLUE;
    const dotColor = spec.dotColor ?? arrowColor;
    const bundleOpts = spec.orderBucket ? { bucket: spec.orderBucket } : undefined;

    const bundle = vp.pointerVariable(theme, {
      id: spec.id || 'ptr:root',
      arrowId: spec.arrowId || 'ptr:root->rootNode',
      dotId: spec.dotId,
      variant: spec.variant || 'var',
      label: spec.label ?? 'root',
      labelPosition: spec.labelPosition || 'left',
      labelOffsetX: spec.labelOffsetX ?? -7,
      labelOffsetY: spec.labelOffsetY ?? ptrH / 2,
      labelBaseline: spec.labelBaseline || 'middle',
      labelFont: spec.labelFont || std.fonts.treePointerLabel,
      labelColor: spec.labelColor ?? theme.TEXT_DARK,
      x,
      y,
      w: ptrW,
      h: ptrH,
      radius: spec.radius ?? T.structRadius,
      fill,
      stroke: spec.stroke ?? fill,
      color: arrowColor,
      externalDot: spec.externalDot !== undefined ? spec.externalDot : hasTarget,
      showDot: spec.showDot !== false,
      dotR: spec.dotR ?? T.structDotR,
      target: hasTarget ? spec.target : null,
      arrowColor,
      lineWidth: spec.lineWidth ?? T.structEdgeWidth,
      head: spec.head ?? T.rootArrowHead,
      alpha: spec.alpha ?? 1
    });

    if (bundle.dot && dotColor !== arrowColor) {
      bundle.dot.color = dotColor;
    }
    if (!hasTarget && bundle.pointer && bundle.pointer.showDot) {
      bundle.pointer.dotColor = dotColor;
    }

    scene.addBundle(bundle, bundleOpts);
    return bundle;
  }

  function createTreeCircleNode(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const T = std.tree;
    const r = spec.r ?? T.nodeRadius;
    const alpha = spec.alpha ?? 1;
    const scale = spec.scale ?? 1;
    const bundleOpts = spec.orderBucket ? { bucket: spec.orderBucket } : undefined;

    if (spec.emptySlot) {
      const rec = {
        id: spec.id,
        entityId: spec.entityId,
        payload: spec.payload,
        interactive: spec.interactive !== false,
        shape: 'emptySlot',
        x: spec.x ?? 0,
        y: spec.y ?? 0,
        scale,
        alpha,
        stemColor: spec.stemColor ?? theme.PTR_BLUE,
        pillText: spec.pillText ?? '∅ (w=0)',
        pillFill: spec.pillFill ?? theme.EMPTY_FILL,
        pillStroke: spec.pillStroke ?? theme.EMPTY_STROKE,
        pillTextColor: spec.pillTextColor ?? theme.EMPTY_TEXT,
        topTag: spec.topTag ?? null,
        hitBoxes: spec.hitBoxes ?? [{ shape: 'rect', x: -26, y: -20, w: 52, h: 48 }],
        tooltip: spec.tooltip ?? null
      };
      scene.addRecord(rec, bundleOpts);
      return rec;
    }

    const str = String(spec.value ?? '');
    const fill = spec.fill ?? theme.NODE_VAL_BG;
    const textColor = spec.textColor ?? theme.VAL_TEXT;
    const badges = (spec.badges || []).map(b => ({
      x: b.x ?? 0,
      y: b.y ?? 0,
      r: b.r ?? T.badgeRadius,
      fill: b.fill ?? theme.BADGE_BG,
      stroke: b.stroke ?? theme.PTR_BLUE,
      lineWidth: b.lineWidth ?? T.badgeBorderWidth,
      text: String(b.text ?? ''),
      textColor: b.textColor ?? b.stroke ?? theme.PTR_BLUE,
      font: b.font || std.fonts.treeBadge
    }));

    const rec = {
      id: spec.id,
      entityId: spec.entityId,
      payload: spec.payload,
      relatedIds: spec.relatedIds,
      groupKey: spec.groupKey,
      interactive: spec.interactive !== false,
      shape: 'circle',
      x: spec.x ?? 0,
      y: spec.y ?? 0,
      r,
      scale,
      alpha,
      fill,
      stroke: spec.stroke ?? fill,
      lineWidth: spec.lineWidth ?? T.circleBorderWidth,
      ringColor: spec.ringColor ?? null,
      text: str,
      textColor,
      font: spec.font || `700 ${vp.valueFontSize(str, spec.baseFontSize ?? 21, 'tree')}px ${vp.FONT_VALUE}`,
      badges,
      hitBoxes: spec.hitBoxes ?? [{ shape: 'circle', offsetX: 0, offsetY: 0, r }],
      tooltip: spec.tooltip ?? null
    };
    if (spec.topTag !== undefined) rec.topTag = spec.topTag;
    if (spec.abovePointers) rec.abovePointers = true;
    if (spec.subText !== undefined) {
      rec.subText = String(spec.subText);
      rec.subTextColor = spec.subTextColor ?? theme.TEXT_DARK;
      rec.subFont = spec.subFont || `600 ${vp.valueFontSize(rec.subText, 12, 'tree')}px ${vp.FONT_VALUE}`;
      rec.dividerColor = spec.dividerColor ?? theme.CIRCLE_DIVIDER;
    }

    scene.addRecord(rec, bundleOpts);
    return rec;
  }

  function createTreeCircleEdge(theme, scene, spec = {}) {
    const vp = P();
    const T = S().tree;
    const from = spec.from;
    const to = spec.to;
    if (!from || !to) return null;

    const r = spec.r ?? T.nodeRadius;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    const rStart = r * (from.scale ?? 1);
    const rEnd = r * (to.scale ?? 1);
    if (len <= rStart + rEnd) return null;

    const ux = dx / len;
    const uy = dy / len;
    const variant = spec.variant || 'normal';
    const isPath = variant === 'path';
    const isUnbalanced = variant === 'unbalanced';

    const con = vp.connector({
      id: spec.id,
      route: 'line',
      x1: from.x + ux * rStart,
      y1: from.y + uy * rStart,
      x2: to.x - ux * rEnd,
      y2: to.y - uy * rEnd,
      color:
        spec.color ??
        (isUnbalanced ? theme.UNBALANCED_EDGE : isPath ? theme.PATH_EDGE : theme.PTR_BLUE),
      lineWidth:
        spec.lineWidth ??
        (isUnbalanced ? T.unbalancedEdgeWidth : isPath ? T.pathEdgeWidth : T.edgeWidth),
      roundCap: spec.roundCap !== undefined ? spec.roundCap : isPath || isUnbalanced,
      dashed: spec.dashed,
      alpha: spec.alpha ?? 1
    });

    scene.addBackConnector(con);
    return con;
  }

  function createTreeNullIndicator(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const T = std.tree;
    const r = spec.r ?? T.nodeRadius;
    const dir = spec.side === 'L' ? -1 : 1;
    const isActive = Boolean(spec.isActive);
    const unassigned = Boolean(spec.unassigned);
    const spread = spec.spread ?? (unassigned ? 12 : T.nullSpread);
    const drop = spec.drop ?? (unassigned ? 20 : T.nullDrop);
    const x1 = spec.x + r * 0.5 * dir;
    const y1 = spec.y + r * 0.8;
    const x2 = spec.x + (r + spread) * dir;
    const y2 = spec.y + r + drop;
    const col = spec.color ?? theme.PTR_BLUE;
    const alpha = spec.alpha ?? 1;

    const con = vp.connector({
      id: spec.id,
      route: unassigned ? 'line' : 'nullTick',
      x1,
      y1,
      x2,
      y2,
      perpSize: unassigned ? undefined : (spec.perpSize ?? (isActive ? T.activeNullPerpSize : T.nullPerpSize)),
      dashed: unassigned,
      color: col,
      lineWidth: spec.lineWidth ?? (isActive ? T.activeNullLineWidth : T.edgeWidth),
      alpha
    });
    scene.addBackConnector(con);

    if (isActive && spec.showPill !== false) {
      scene.addOverlay({
        id: spec.pillId,
        kind: 'pill',
        x: x2,
        y: y2 + (spec.pillOffsetY ?? 3 + T.nullPillH / 2),
        h: spec.pillH ?? T.nullPillH,
        padX: spec.pillPadX ?? T.nullPillPadX,
        radius: spec.pillRadius ?? T.nullPillRadius,
        fill: spec.pillFill ?? theme.PILL_BG,
        stroke: spec.pillStroke ?? col,
        lineWidth: spec.pillLineWidth ?? 1.4,
        text: spec.pillText ?? 'null',
        textColor: spec.pillTextColor ?? col,
        font: spec.pillFont || std.fonts.treeNullPill,
        alpha
      });
    }

    return con;
  }

  function computeTreeStructMetrics(spec = {}) {
    const T = S().tree;
    const ptrW = spec.ptrW ?? T.structPtrW;
    const metaW = spec.metaW ?? 0;
    const gap = spec.gap ?? T.structCellGap;
    const h = spec.h ?? T.structH;
    const hasMeta = metaW > 0;
    const w = ptrW * 3 + (hasMeta ? metaW + gap : 0) + gap * 2;
    const hw = w / 2;
    const hh = h / 2;
    const xElem = -hw;
    const xMeta = xElem + ptrW + gap;
    const xLeft = hasMeta ? xMeta + metaW + gap : xElem + ptrW + gap;
    const xRight = xLeft + ptrW + gap;
    return {
      ptrW,
      metaW,
      hasMeta,
      gap,
      h,
      w,
      hw,
      hh,
      xElem,
      xMeta,
      xLeft,
      xRight,
      leftCenterX: xLeft + ptrW / 2,
      rightCenterX: xRight + ptrW / 2
    };
  }

  function createTreeStructNode(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const T = std.tree;
    const bundleOpts = spec.orderBucket ? { bucket: spec.orderBucket } : undefined;
    const m = computeTreeStructMetrics(spec);
    const radius = spec.radius ?? T.structRadius;
    const alpha = spec.alpha ?? 1;
    const scale = spec.scale ?? 1;

    if (spec.emptySlot) {
      const rec = vp.recordBox({
        id: spec.id,
        entityId: spec.entityId,
        payload: spec.payload,
        interactive: spec.interactive !== false,
        shape: 'cells',
        x: (spec.x ?? 0) - m.ptrW / 2,
        y: (spec.y ?? 0) - m.h / 2,
        w: m.ptrW,
        h: m.h,
        scale,
        alpha,
        ringColor: spec.ringColor ?? null,
        leftLabel: {
          text: spec.slotLabel || 'null',
          offsetX: -7,
          offsetY: m.h / 2 + 0.5,
          font: spec.labelFont || std.fonts.treePointerLabel,
          color: spec.labelColor ?? theme.TEXT_DARK
        },
        cells: [
          vp.pointerCell(theme, {
            offsetX: 0,
            offsetY: 0,
            w: m.ptrW,
            h: m.h,
            radius,
            fill: spec.boxFill ?? theme.NODE_PTR_BG,
            dotColor: spec.dotColor ?? theme.PTR_BLUE,
            dotR: spec.dotR ?? T.structDotR
          })
        ],
        badges: [],
        hitBoxes: spec.hitBoxes ?? [{ shape: 'rect', x: -6, y: -4, w: m.ptrW + 12, h: m.h + 8 }],
        tooltip: spec.tooltip ?? null
      });
      scene.addRecord(rec, bundleOpts);
      return { ...m, record: rec };
    }

    const pair = spec.pairValue || null;
    const valH = spec.valH ?? T.structValH;
    const valGap = spec.valGap ?? T.structValGap;
    const valW = pair
      ? pair.keyW + m.gap + pair.valW
      : (spec.valW ?? vp.treeStructValWidth(spec.value));
    const valLeft = -m.hw - valGap - valW;
    const valTop = -m.hh;
    const str = String(spec.value ?? '');
    const valFontSize = vp.valueFontSize(str, spec.valueBaseFontSize ?? 20, 'tree');

    const externalCells = pair
      ? [
          vp.valueCell(theme, {
            offsetX: valLeft + m.hw,
            offsetY: valTop + m.hh,
            w: pair.keyW,
            h: valH,
            radius,
            fill: pair.keyFill ?? theme.NODE_VAL_BG,
            value: String(pair.keyText ?? ''),
            valueType: 'int',
            textColor: pair.keyTextColor ?? theme.VAL_TEXT,
            font: pair.keyFont || `700 ${vp.valueFontSize(String(pair.keyText ?? ''), 15, 'tree')}px ${vp.FONT_VALUE}`
          }),
          vp.valueCell(theme, {
            offsetX: valLeft + m.hw + pair.keyW + m.gap,
            offsetY: valTop + m.hh,
            w: pair.valW,
            h: valH,
            radius,
            fill: pair.valFill ?? theme.DICT_VAL_BG,
            value: String(pair.valText ?? ''),
            valueType: 'str',
            textColor: pair.valTextColor ?? theme.DICT_VAL_TEXT,
            font: pair.valFont || `600 ${vp.valueFontSize(String(pair.valText ?? ''), 13, 'tree')}px ${vp.FONT_VALUE}`
          })
        ]
      : [
          vp.valueCell(theme, {
            offsetX: valLeft + m.hw,
            offsetY: valTop + m.hh,
            w: valW,
            h: valH,
            radius,
            fill: spec.valFill ?? theme.NODE_VAL_BG,
            value: str,
            valueType: 'int',
            textColor: spec.valTextColor ?? theme.VAL_TEXT,
            font: spec.valFont || `600 ${valFontSize}px ${vp.FONT_VALUE}`
          })
        ];

    const cells = [
      ...externalCells,
      vp.pointerCell(theme, {
        offsetX: m.xElem + m.hw,
        offsetY: 0,
        w: m.ptrW,
        h: m.h,
        radius,
        fill: spec.elemCellFill ?? theme.STRUCT_ELEM_PTR_BG,
        externalDot: true
      })
    ];

    if (m.hasMeta && spec.metaCell) {
      const mc = spec.metaCell;
      cells.push(
        vp.valueCell(theme, {
          offsetX: m.xMeta + m.hw,
          offsetY: 0,
          w: m.metaW,
          h: m.h,
          radius,
          fill: mc.fill ?? theme.STRUCT_META_BG,
          value: String(mc.text ?? ''),
          valueType: 'int',
          textColor: mc.textColor ?? theme.STRUCT_META_TEXT,
          font: mc.font || std.fonts.treeStructMeta
        })
      );
    }

    const ptrCellFill = spec.ptrCellFill ?? theme.NODE_PTR_BG;
    cells.push(
      vp.pointerCell(theme, {
        offsetX: m.xLeft + m.hw,
        offsetY: 0,
        w: m.ptrW,
        h: m.h,
        radius,
        fill: ptrCellFill,
        externalDot: true
      }),
      vp.pointerCell(theme, {
        offsetX: m.xRight + m.hw,
        offsetY: 0,
        w: m.ptrW,
        h: m.h,
        radius,
        fill: ptrCellFill,
        externalDot: true
      })
    );

    const badges = (spec.badges || []).map(b => ({
      x: b.x ?? m.w + 2,
      y: b.y ?? -2,
      r: b.r ?? T.badgeRadius,
      fill: b.fill ?? theme.BADGE_BG,
      stroke: b.stroke ?? theme.PTR_BLUE,
      lineWidth: b.lineWidth ?? T.badgeBorderWidth,
      text: String(b.text ?? ''),
      textColor: b.textColor ?? b.stroke ?? theme.PTR_BLUE,
      font: b.font || std.fonts.treeBadgeSmall
    }));

    const rec = vp.recordBox({
      id: spec.id,
      entityId: spec.entityId,
      payload: spec.payload,
      interactive: spec.interactive !== false,
      shape: 'cells',
      x: (spec.x ?? 0) - m.hw,
      y: (spec.y ?? 0) - m.hh,
      w: m.w,
      h: m.h,
      scale,
      alpha,
      ringColor: spec.ringColor ?? null,
      outlineColor: spec.outlineColor ?? null,
      cells,
      badges,
      hitBoxes: spec.hitBoxes ?? [
        { shape: 'rect', x: 0, y: 0, w: m.w, h: m.h },
        { shape: 'rect', x: valLeft + m.hw, y: valTop + m.hh, w: valW, h: valH }
      ],
      tooltip: spec.tooltip ?? null
    });
    if (spec.relatedIds) rec.relatedIds = spec.relatedIds;
    if (spec.groupKey !== undefined) rec.groupKey = spec.groupKey;
    scene.addRecord(rec, bundleOpts);

    if (scale > 0.02 && alpha > 0.02) {
      const arrowColor = spec.arrowColor ?? theme.PTR_BLUE;
      const dotColor = spec.dotColor ?? theme.PTR_BLUE;
      const dotR = (spec.dotR ?? T.structDotR) * scale;
      const dotWorldX = spec.x + (m.xElem + m.ptrW / 2) * scale;
      const dotWorldY = spec.y;
      const tipWorldX = spec.x + (valLeft + valW + 2) * scale;

      scene.addConnector(
        vp.pointerArrow({
          id: spec.elemArrowId || `struct:elem:${spec.entityId ?? spec.id}`,
          x1: dotWorldX,
          y1: dotWorldY,
          x2: tipWorldX,
          y2: dotWorldY,
          color: arrowColor,
          alpha,
          lineWidth: (spec.elemLineWidth ?? T.structElemLineWidth) * scale,
          head: (spec.elemArrowHead ?? T.structElemArrowHead) * scale
        }),
        bundleOpts
      );

      scene.addDot(
        vp.pointerDot({
          x: dotWorldX,
          y: dotWorldY,
          r: dotR,
          color: dotColor,
          alpha
        }),
        bundleOpts
      );

      const handleNullSide = (centerOffsetX, side, hasChild, unassigned, nullSpec) => {
        if (hasChild) return;
        const cx = spec.x + centerOffsetX * scale;
        const dir = side === 'L' ? -1 : 1;

        if (unassigned) {
          scene.addConnector(
            vp.connector({
              id: `struct:unassigned:${spec.entityId ?? spec.id}:${side}`,
              route: 'line',
              dashed: true,
              x1: cx,
              y1: spec.y,
              x2: spec.x + (centerOffsetX + dir * 14) * scale,
              y2: spec.y + (m.hh + 24) * scale,
              color: arrowColor,
              lineWidth: 2.4 * scale,
              alpha
            }),
            bundleOpts
          );
          return;
        }

        if (nullSpec && nullSpec.isTick) {
          const tx2 = spec.x + (centerOffsetX + dir * 10) * scale;
          const ty2 = spec.y + (m.hh + 18) * scale;
          scene.addConnector(
            vp.connector({
              id: nullSpec.id || `struct:nullTick:${spec.entityId ?? spec.id}:${side}`,
              route: 'nullTick',
              x1: cx,
              y1: spec.y,
              x2: tx2,
              y2: ty2,
              perpSize: (nullSpec.perpSize ?? 7) * scale,
              color: nullSpec.color ?? theme.DELETE,
              lineWidth: (nullSpec.lineWidth ?? 3) * scale,
              alpha
            }),
            bundleOpts
          );
          if (nullSpec.pillText) {
            scene.addOverlay({
              id: nullSpec.pillId || `nullpill:${spec.entityId ?? spec.id}:${side}`,
              kind: 'pill',
              x: tx2,
              y: ty2 + 13 * scale,
              fill: nullSpec.pillFill ?? theme.EMPTY_FILL,
              stroke: nullSpec.pillStroke ?? nullSpec.color ?? theme.DELETE,
              text: nullSpec.pillText,
              textColor: nullSpec.pillTextColor ?? nullSpec.color ?? theme.DELETE,
              font: nullSpec.pillFont || std.fonts.treeBadge,
              alpha
            });
          }
          scene.addDot(
            vp.pointerDot({
              x: cx,
              y: spec.y,
              r: dotR,
              color: nullSpec.color ?? theme.DELETE,
              alpha
            }),
            bundleOpts
          );
          return;
        }

        const isActive = Boolean(nullSpec && nullSpec.isActive);
        if (spec.showNulls || isActive) {
          const nullCol = isActive && nullSpec.color ? nullSpec.color : dotColor;
          scene.addDot(
            vp.pointerDot({
              x: cx,
              y: spec.y,
              r: (isActive ? T.structActiveDotR : T.structDotR) * scale,
              color: nullCol,
              alpha
            }),
            bundleOpts
          );
          if (isActive && nullSpec.showPill !== false) {
            const pillH = nullSpec.pillH ?? T.nullPillH;
            const pillOffsetY = nullSpec.pillOffsetY ?? (5 + pillH / 2);
            scene.addOverlay({
              id: nullSpec.pillId || `nullpill:${spec.entityId ?? spec.id}:${side}`,
              kind: 'pill',
              x: cx,
              y: spec.y + (m.hh + pillOffsetY) * scale,
              h: pillH,
              padX: nullSpec.pillPadX ?? T.nullPillPadX,
              radius: nullSpec.pillRadius ?? T.nullPillRadius,
              fill: nullSpec.pillFill ?? theme.PILL_BG,
              stroke: nullSpec.pillStroke ?? nullCol,
              lineWidth: nullSpec.pillLineWidth ?? 1.4,
              text: nullSpec.pillText ?? 'null',
              textColor: nullSpec.pillTextColor ?? nullCol,
              font: nullSpec.pillFont || std.fonts.treeNullPill,
              alpha
            });
          }
        }
      };

      handleNullSide(m.leftCenterX, 'L', spec.hasLeft, spec.unassignedLeft, spec.leftNull);
      handleNullSide(m.rightCenterX, 'R', spec.hasRight, spec.unassignedRight, spec.rightNull);
    }

    return { ...m, record: rec };
  }

  function createTreeStructEdge(theme, scene, spec = {}) {
    const vp = P();
    const T = S().tree;
    if (spec.parentX === undefined || spec.parentY === undefined) return null;

    const pScale = spec.pScale ?? 1;
    const cScale = spec.cScale ?? 1;
    const m = computeTreeStructMetrics(spec);
    const pHH = (m.h / 2) * pScale;
    const cellOffset = spec.side === 'L' ? m.leftCenterX : m.rightCenterX;

    const x1 = spec.parentX + cellOffset * pScale;
    const y1 = spec.parentY;
    const x2 = spec.childX ?? spec.x2;
    const y2 = spec.targetY ?? (spec.childY - (m.h / 2) * cScale - 3);

    const exitY = y1 + (2 * pHH) / 3 + 8 * pScale;
    const useVerticalExit = y2 > exitY + 12;
    const lineWidth = spec.lineWidth ?? T.structEdgeWidth;
    const head = spec.head ?? T.rootArrowHead; //Math.min(15, Math.max(11, lineWidth * 4.8));
    const edgeAlpha = spec.alpha ?? 1;
    const bundleOpts = spec.orderBucket ? { bucket: spec.orderBucket } : undefined;

    const con = vp.connector({
      id: spec.id,
      route: 'verticalExitArrow',
      x1,
      y1,
      x2,
      y2,
      color: spec.color ?? theme.PTR_BLUE,
      lineWidth,
      head,
      alpha: edgeAlpha
    });
    con.exitY = exitY;
    con.useVerticalExit = useVerticalExit;
    con.bend = 8 * pScale;

    scene.addConnector(con, bundleOpts);
    scene.addDot(
      vp.pointerDot({
        x: x1,
        y: y1,
        r: (spec.dotR ?? T.structDotR) * pScale,
        color: spec.dotColor ?? theme.PTR_BLUE,
        alpha: edgeAlpha
      }),
      bundleOpts
    );

    return con;
  }

  function createTreeFloatingProbe(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const T = std.tree;
    const r = spec.r ?? T.nodeRadius;
    const hh = spec.targetHalfH ?? r;
    const x = spec.x ?? 0;
    const y = spec.y ?? 0;
    const scale = spec.scale ?? 0.86;
    const alpha = spec.alpha ?? 1;

    if (!spec.pillOnly) {
      if (!spec.isNullTarget && y < spec.targetY - hh) {
        scene.addOverlay({
          id: 'floating:tether',
          kind: 'dashedLine',
          x1: x,
          y1: y + r * scale,
          x2: spec.targetX,
          y2: spec.targetY - hh,
          color: theme.NEW,
          lineWidth: 2,
          alpha
        });
      }

      createTreeCircleNode(theme, scene, {
        id: 'floating:node',
        interactive: false,
        abovePointers: true,
        x,
        y,
        r,
        scale,
        alpha,
        fill: theme.NEW,
        stroke: theme.NEW,
        lineWidth: 3,
        value: spec.value,
        textColor: theme.TEXT_ON_SOLID,
        font: spec.font,
        subText: spec.subText,
        subTextColor: spec.subTextColor ?? theme.TEXT_ON_SOLID,
        subFont: spec.subFont,
        dividerColor: spec.dividerColor
      });
    }

    if (spec.showDecision && spec.targetVal !== undefined) {
      const value = spec.value;
      const targetVal = spec.targetVal;
      let text;
      let pillColor;
      if (value < targetVal) {
        text = `${value} < ${targetVal} → L`;
        pillColor = theme.VISIT;
      } else if (value > targetVal) {
        text = `${value} > ${targetVal} → R`;
        pillColor = theme.VISIT;
      } else {
        text = `${value} = ${targetVal}`;
        pillColor = theme.FOUND;
      }

      scene.addOverlay({
        id: 'floating:decision',
        kind: 'pill',
        x: spec.pillOnly ? x : x + r + 10 + (text.length * 3.5 + 8),
        y,
        h: 22,
        padX: 14,
        radius: 11,
        fill: theme.PILL_BG,
        stroke: pillColor,
        lineWidth: 1.5,
        text,
        textColor: theme.PILL_TEXT,
        font: std.fonts.treeDecisionPill,
        alpha
      });
    }
  }

  function createTreeRotationArrow(theme, scene, spec = {}) {
    const T = S().tree;
    const { pivotPos, childPos, dir, hw, hh, alpha = 1 } = spec;
    if (!pivotPos || !childPos || alpha <= 0) return null;

    const startX = childPos.x;
    const startY = childPos.y - hh;
    const endY = pivotPos.y;
    const arcHeight = spec.arcHeight ?? 58;
    const sideOffset = spec.sideOffset ?? 38;
    const startBulge = spec.startBulge ?? 28;

    let endX;
    let endX2;
    let cp1X;
    let cp1Y;
    let cp2X;
    let cp2Y;
    if (dir === 'CW') {
      endX = pivotPos.x - hw;
      endX2 = pivotPos.x - hw * 1.2;
      cp1X = startX - startBulge;
      cp1Y = startY - arcHeight;
      cp2X = endX - sideOffset;
      cp2Y = endY;
    } else {
      endX = pivotPos.x + hw;
      endX2 = pivotPos.x + hw * 1.2;
      cp1X = startX + startBulge;
      cp1Y = startY - arcHeight;
      cp2X = endX + sideOffset;
      cp2Y = endY;
    }

    const con = {
      id: spec.id || 'rotation:arrow',
      route: 'bezierArrow',
      x1: startX,
      y1: startY,
      x2: endX,
      y2: endY,
      endX2,
      cp1X,
      cp1Y,
      cp2X,
      cp2Y,
      color: spec.color ?? theme.RED,
      lineWidth: spec.lineWidth ?? T.rotationLineWidth,
      head: spec.head ?? T.rotationArrowHead,
      alpha
    };
    scene.addConnector(con);
    return con;
  }

  function createTreeTransfer(theme, scene, spec = {}) {
    const vp = P();
    const std = S();
    const T = std.tree;
    const pad = (spec.nodeHalfH ?? T.nodeRadius) + 5;

    const getLineGeometry = (fromX, fromY, toX, toY) => {
      const dx = toX - fromX;
      const dy = toY - fromY;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      return {
        startX: fromX + ux * pad,
        startY: fromY + uy * pad,
        endX: toX - ux * (pad + 1),
        endY: toY - uy * (pad + 1)
      };
    };

    for (const arr of spec.arrows || []) {
      const n1 = arr.fromNode;
      const n2 = arr.toNode;
      if (!n1 || !n2) continue;
      const { startX, startY, endX, endY } = getLineGeometry(n1.x, n1.y, n2.x, n2.y);
      scene.addConnector(
        vp.pointerArrow({
          id: arr.id || `replace:${arr.from}->${arr.to}`,
          x1: startX,
          y1: startY,
          x2: endX,
          y2: endY,
          color: spec.arrowColor ?? theme.RED,
          lineWidth: spec.arrowLineWidth ?? std.stroke.normalWidth,
          head: spec.arrowHead ?? T.replaceArrowHead,
          alpha: arr.alpha ?? 1
        })
      );
    }

    if (spec.transfer && spec.transfer.fromNode && spec.transfer.toNode) {
      const tr = spec.transfer;
      const { startX, startY, endX, endY } = getLineGeometry(
        tr.fromNode.x,
        tr.fromNode.y,
        tr.toNode.x,
        tr.toNode.y
      );
      scene.addConnector(
        vp.connector({
          id: 'transfer:line',
          route: 'straight',
          x1: startX,
          y1: startY,
          x2: endX,
          y2: endY,
          color: theme.RED,
          lineWidth: std.stroke.normalWidth,
          dashed: true,
          showHead: false,
          alpha: 0.55
        })
      );

      const t = tr.t ?? 1;
      scene.addOverlay({
        id: 'transfer:pill',
        kind: 'pill',
        x: startX + (endX - startX) * t,
        y: startY + (endY - startY) * t,
        h: 24,
        padX: 14,
        radius: 12,
        fill: theme.PIVOT,
        stroke: theme.TEXT_ON_SOLID,
        lineWidth: 2,
        text: String(tr.val ?? ''),
        textColor: theme.TEXT_ON_SOLID,
        font: std.fonts.treeTransferPill,
        alpha: 1
      });
    }
  }

  function buildSubtreeGroups(nodes) {
    const children = new Map();
    for (const n of nodes || []) {
      if (n.parentId !== null && n.parentId !== undefined) {
        let list = children.get(n.parentId);
        if (!list) {
          list = [];
          children.set(n.parentId, list);
        }
        list.push(n);
      }
    }
    const groups = new Map();
    const collect = id => {
      if (groups.has(id)) return groups.get(id);
      const set = new Set([id]);
      const kids = children.get(id);
      if (kids) {
        for (const k of kids) {
          const sub = collect(k.id);
          for (const sid of sub) set.add(sid);
        }
      }
      groups.set(id, set);
      return set;
    };
    for (const n of nodes || []) {
      if (n.isEmptySlot) continue;
      collect(n.id);
    }
    return groups;
  }

  const api = {
    createStructPanel,
    createValueArray,
    createObjectArray,
    createLinkedNode,
    createIteratorBox,
    createFinderBox,
    createHashBox,
    createTreeRootPointer,
    createTreeCircleNode,
    createTreeCircleEdge,
    createTreeNullIndicator,
    computeTreeStructMetrics,
    createTreeStructNode,
    createTreeStructEdge,
    createTreeFloatingProbe,
    createTreeRotationArrow,
    createTreeTransfer,
    buildSubtreeGroups
  };

  core.visualComponents = api;
})(globalThis);
