(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraylist = (domains.arraylist = domains.arraylist || {});

  const ArrayListSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const V = arraylist.ARRAYLIST_VISUAL;
      const { valueFontSize, resolveSemanticColor, mixArrayStates } = core.arrayCommon;
      const { snapA, snapB, t, rawMorphProgress, theme, hoveredRecordId } = ctx;

      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const s = metaA && metaB
        ? mixArrayStates(metaA, metaB, t, rawMorphProgress, V.cell, V.objGap, {
            structOrigin: { x: V.structLeftX + V.cellCenter, y: V.structTopY + V.cellCenter }
          })
        : metaA ?? null;

      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];

      if (!s) {
        return {
          records,
          pointers,
          connectors,
          dots,
          overlays,
          bounds: arraylist.ArrayListLayout.getBounds(null)
        };
      }

      const cell = V.cell;
      const structLeft = V.structLeftX;
      const structTop = V.structTopY;
      const listBoxX = structLeft - V.listPointerBoxOffsetX;
      const listBoxY = structTop - V.listPointerBoxOffsetY;
      const listDotX = listBoxX + V.cellCenter;
      const listDotY = listBoxY + V.cellCenter;
      const listColor = s.greenList ? theme.GREEN : theme.HANDLE_ARROW;

      // 1. `list` reference pill + struct (`elements`, `size`)
      pointers.push({
        id: 'ptr:list',
        label: 'list',
        labelPosition: 'left',
        labelOffsetX: -V.listPointerLabelGap,
        labelOffsetY: V.listPointerLabelBaselineFromBoxTop,
        labelBaseline: 'alphabetic',
        labelFont: V.fonts.ptrLabel,
        labelColor: theme.TEXT_DARK,
        x: listBoxX,
        y: listBoxY,
        w: cell,
        h: cell,
        fill: theme.HANDLE_BG,
        radius: V.cellCornerRadius,
        dotColor: listColor,
        dotR: V.dotRadius
      });

      connectors.push({
        id: 'ptr:list:arrow',
        route: 'straight',
        x1: listDotX,
        y1: listDotY,
        x2: structLeft,
        y2: structTop,
        color: listColor,
        lineWidth: V.stroke.normalWidth,
        head: V.stroke.arrowHeadLength
      });

      const elementsColor = s.redElements ? theme.RED : s.greenElements ? theme.GREEN : theme.PTR_BLUE;
      const sizeStr = String(s.size ?? 0);

      records.push({
        id: 'struct:elements',
        x: structLeft,
        y: structTop,
        w: cell,
        h: cell - V.rowStrokeCompensation,
        shape: 'cells',
        interactive: false,
        leftLabel: {
          text: 'elements',
          offsetX: -V.structLabelGap,
          offsetY: V.cellCenter,
          font: V.fonts.structLabel,
          color: theme.TEXT_DARK
        },
        cells: [
          {
            offsetX: 0,
            w: cell,
            h: cell - V.rowStrokeCompensation,
            radius: V.cellCornerRadius,
            fill: theme.NODE_PTR_BG,
            dotColor: elementsColor,
            dotR: V.dotRadius
          }
        ]
      });

      records.push({
        id: 'struct:size',
        x: structLeft,
        y: structTop + V.rowHeight,
        w: cell,
        h: cell - V.rowStrokeCompensation,
        shape: 'cells',
        interactive: false,
        leftLabel: {
          text: 'size',
          offsetX: -V.structLabelGap,
          offsetY: V.cellCenter,
          font: V.fonts.structLabel,
          color: theme.TEXT_DARK
        },
        cells: [
          {
            offsetX: 0,
            w: cell,
            h: cell - V.rowStrokeCompensation,
            radius: V.cellCornerRadius,
            fill: theme.NODE_VAL_BG,
            text: sizeStr,
            textColor: theme.VAL_TEXT,
            font: `700 ${valueFontSize(sizeStr, 30)}px "Segoe UI", Arial, sans-serif`
          }
        ]
      });

      // 2. Arrow from elements -> array[0]
      if (s.arrayPointer !== false || (s.arrayPtrTipX !== undefined && s.arrayPtrTipY !== undefined)) {
        let firstCell = s.arrayPointerId !== undefined ? (s.cells || []).find(c => c.id === s.arrayPointerId) : null;
        if (!firstCell) firstCell = (s.cells || [])[0];
        const tx = s.arrayPtrTipX ?? firstCell?.x;
        const ty = s.arrayPtrTipY ?? (firstCell ? firstCell.y + V.cellCenter : undefined);
        if (tx !== undefined && ty !== undefined) {
          connectors.push({
            id: 'struct:elements:arrow',
            route: 'straight',
            x1: structLeft + V.cellCenter,
            y1: structTop + V.cellCenter,
            x2: tx,
            y2: ty,
            color: elementsColor,
            lineWidth: V.stroke.normalWidth,
            head: V.stroke.arrowHeadLength
          });
        }
      }

      // 3. Scene labels
      for (let i = 0; i < (s.labels || []).length; i++) {
        const l = s.labels[i];
        overlays.push({
          id: `label:${i}`,
          kind: 'textLabel',
          text: l.text,
          x: l.x,
          y: l.y,
          font: l.font || V.fonts.sceneLabel,
          color: resolveSemanticColor(l.color || 'dark', theme),
          align: l.align || 'center',
          baseline: l.baseline || 'alphabetic'
        });
      }

      // 4. Array cells + inline object boxes
      const hiddenObjectIds = new Set(s.hideObjectIds || []);
      const hiddenObjectIndices = new Set(s.hideObjectIndices || []);
      const greenObjectArrows = new Set(s.greenObjectArrows || []);
      const redObjectArrows = new Set(s.redObjectArrows || []);

      for (const c of s.cells || []) {
        const alpha = c.alpha ?? 1;
        const recId = `cell:${c.id}`;
        const isHovered = hoveredRecordId === recId;
        const hasVisibleValue = c.v !== '?' && !hiddenObjectIds.has(c.id) && !hiddenObjectIndices.has(c.i);
        const refCol = redObjectArrows.has(c.i) ? theme.RED : greenObjectArrows.has(c.i) ? theme.GREEN : theme.PTR_BLUE;
        const refLw = greenObjectArrows.has(c.i) ? V.stroke.highlightWidth : V.stroke.normalWidth;
        const objY = c.y + cell + V.objGap;
        const cellList = [
          {
            offsetX: 0,
            offsetY: 0,
            w: cell,
            h: cell,
            radius: V.cellCornerRadius,
            fill: theme.NODE_PTR_BG,
            dotColor: refCol,
            dotR: V.dotRadius,
            topLabel: {
              text: String(c.i),
              offsetY: V.indexLabelGap,
              font: V.fonts.indexLabel,
              color: theme.TEXT_DARK
            }
          }
        ];

        const hitBoxes = [{ shape: 'rect', x: 0, y: 0, w: cell, h: cell }];
        let totalH = cell;

        if (hasVisibleValue) {
          const valStr = String(c.v);
          cellList.push({
            offsetX: 0,
            offsetY: cell + V.objGap,
            w: cell,
            h: cell,
            radius: V.cellCornerRadius,
            fill: theme.NODE_VAL_BG,
            text: valStr,
            textColor: theme.VAL_TEXT,
            font: `700 ${valueFontSize(valStr, 28)}px "Segoe UI", Arial, sans-serif`
          });
          connectors.push({
            id: `cell:${c.id}:valArrow`,
            route: 'straight',
            x1: c.x + V.cellCenter,
            y1: c.y + V.cellCenter,
            x2: c.x + V.cellCenter,
            y2: objY,
            color: refCol,
            lineWidth: refLw,
            head: V.stroke.arrowHeadLength,
            alpha
          });
          hitBoxes.push({ shape: 'rect', x: 0, y: cell + V.objGap, w: cell, h: cell });
          totalH = cell + V.objGap + cell;
        } else if (c.arrowTipX !== undefined && c.arrowTipY !== undefined) {
          connectors.push({
            id: `cell:${c.id}:valArrow`,
            route: 'straight',
            x1: c.x + V.cellCenter,
            y1: c.y + V.cellCenter,
            x2: c.arrowTipX,
            y2: c.arrowTipY,
            color: refCol,
            lineWidth: refLw,
            head: V.stroke.arrowHeadLength,
            alpha
          });
        }

        const isDetachedRef = !hasVisibleValue && (s.refArrows || []).some(r => r.from === c.i);
        records.push({
          id: recId,
          entityId: c.id,
          payload: { i: c.i, v: c.v, id: c.id },
          x: c.x,
          y: c.y,
          w: cell,
          h: totalH,
          hitBoxes,
          shape: 'cells',
          alpha,
          interactive: !String(c.id).startsWith('old') && !String(c.id).startsWith('new') && !isDetachedRef,
          ringColor: isHovered ? refCol : null,
          tooltip:
            hasVisibleValue && !String(c.id).startsWith('old') && !String(c.id).startsWith('new')
              ? {
                  text: `elements[${c.i}] = ${c.v} (click to copy)`,
                  color: theme.PTR_BLUE,
                  anchorY: c.y - 26
                }
              : !String(c.id).startsWith('old') && !String(c.id).startsWith('new') && c.v === '?'
                ? {
                    text: `Index ${c.i} -> null (click to copy index)`,
                    color: theme.PTR_BLUE,
                    anchorY: c.y - 26
                  }
                : null,
          cells: cellList
        });
      }

      // 5. Copying ghosts
      for (const g of s.ghosts || []) {
        const gAlpha = (g.alpha ?? 1) * 0.85;
        dots.push({
          x: g.x + V.cellCenter,
          y: g.y + V.cellCenter,
          r: V.dotRadius,
          color: theme.PTR_BLUE,
          alpha: gAlpha
        });
        if (g.v !== '?') {
          const objY = g.y + cell + V.objGap;
          const valStr = String(g.v);
          connectors.push({
            id: `ghost:${g.id}:arrow`,
            route: 'straight',
            x1: g.x + V.cellCenter,
            y1: g.y + V.cellCenter,
            x2: g.x + V.cellCenter,
            y2: objY,
            color: theme.PTR_BLUE,
            lineWidth: V.stroke.normalWidth,
            head: V.stroke.arrowHeadLength,
            alpha: gAlpha
          });
          records.push({
            id: `ghost:${g.id}`,
            x: g.x,
            y: objY,
            w: cell,
            h: cell,
            shape: 'cells',
            alpha: gAlpha,
            interactive: false,
            cells: [
              {
                offsetX: 0,
                w: cell,
                h: cell,
                radius: V.cellCornerRadius,
                fill: theme.NODE_VAL_BG,
                stroke: g.border !== false ? theme.RED : null,
                lineWidth: g.border !== false ? 3 : 0,
                text: valStr,
                textColor: theme.VAL_TEXT,
                font: `700 ${valueFontSize(valStr, 28)}px "Segoe UI", Arial, sans-serif`
              }
            ]
          });
        }
      }

      // 6. Optional move arrows
      for (const mv of s.moves || []) {
        const from = (s.cells || []).find(c => c.i === mv.from);
        const to = (s.cells || []).find(c => c.i === mv.to);
        if (from && to) {
          connectors.push({
            id: `move:${mv.from}->${mv.to}`,
            route: 'straight',
            x1: from.x + V.cellCenter,
            y1: from.y - 35,
            x2: to.x + V.cellCenter,
            y2: to.y - 35,
            color: theme.RED,
            lineWidth: 3,
            head: V.stroke.arrowHeadLength
          });
        }
      }

      // 7. Floating value object boxes & explicit refArrows
      for (const o of s.objBoxes || []) {
        const valStr = String(o.v);
        records.push({
          id: `obj:${o.id}`,
          x: o.x,
          y: o.y + cell + V.objGap,
          w: cell,
          h: cell,
          shape: 'cells',
          alpha: o.alpha ?? 1,
          interactive: false,
          cells: [
            {
              offsetX: 0,
              w: cell,
              h: cell,
              radius: V.cellCornerRadius,
              fill: theme.NODE_VAL_BG,
              stroke: o.border === false ? null : theme.RED,
              lineWidth: o.border === false ? 0 : 3,
              text: valStr,
              textColor: theme.VAL_TEXT,
              font: `700 ${valueFontSize(valStr, 28)}px "Segoe UI", Arial, sans-serif`
            }
          ]
        });
      }

      for (let i = 0; i < (s.refArrows || []).length; i++) {
        const r = s.refArrows[i];
        const slot = (s.cells || []).find(c => c.i === r.from);
        const obj = (s.objBoxes || []).find(o => o.id === r.objId);
        if (!slot || (!obj && r.tipX == null)) continue;
        const tipX = r.tipX ?? obj.x + V.cellCenter;
        const tipY = r.tipY ?? obj.y + cell + V.objGap;
        const col = redObjectArrows.has(r.from)
          ? theme.RED
          : greenObjectArrows.has(r.from)
            ? theme.GREEN
            : theme.PTR_BLUE;
        connectors.push({
          id: `refArrow:${r.id || r.from}:${r.objId}:${i}`,
          route: 'straight',
          x1: slot.x + V.cellCenter,
          y1: slot.y + V.cellCenter,
          x2: tipX,
          y2: tipY,
          color: col,
          lineWidth: V.stroke.normalWidth,
          head: V.stroke.arrowHeadLength
        });
      }

      // 8. Aux pointers
      for (const p of s.ptrs || []) {
        const px = p.x + V.cellCenter;
        const py = p.y + V.cellCenter;
        pointers.push({
          id: `ptr:${p.id}`,
          label: p.label,
          labelPosition: 'top',
          labelOffsetX: V.cellCenter,
          labelOffsetY: -V.pointerLabelGap,
          labelBaseline: 'alphabetic',
          labelFont: V.fonts.auxLabel,
          labelColor: theme.TEXT_DARK,
          x: p.x,
          y: p.y,
          w: cell,
          h: cell,
          fill: theme.NODE_PTR_BG,
          radius: V.cellCornerRadius,
          dotColor: theme.PTR_BLUE,
          dotR: V.dotRadius,
          alpha: p.alpha ?? 1
        });
        const target = p.i != null ? (s.cells || []).find(c => c.i === p.i) : null;
        const tx = p.tipX ?? (target ? target.x + V.cellCenter : undefined);
        const ty = p.tipY ?? (target ? target.y : undefined);
        if (tx !== undefined && ty !== undefined) {
          connectors.push({
            id: `ptr:${p.id}:arrow`,
            route: 'straight',
            x1: px,
            y1: py,
            x2: tx,
            y2: ty,
            color: theme.PTR_BLUE,
            lineWidth: V.stroke.normalWidth,
            head: V.stroke.arrowHeadLength,
            alpha: p.alpha ?? 1
          });
        }
      }

      // 9. Iterator (`iterator` purple ptr -> `currentIndex` green box)
      for (const it of s.iterators || []) {
        const itAlpha = it.alpha ?? 1;
        const boxX = it.x - 60;
        const boxY = it.y;
        const valueY = it.y + cell + 38;
        const idxStr = String(it.index);

        pointers.push({
          id: `iter:${it.id}:ref`,
          label: it.label || 'iterator',
          labelPosition: 'left',
          labelOffsetX: -12,
          labelOffsetY: V.cellCenter,
          labelFont: V.fonts.iteratorLabel,
          labelColor: theme.TEXT_DARK,
          x: boxX,
          y: boxY,
          w: cell,
          h: cell,
          fill: theme.HANDLE_BG,
          radius: V.cellCornerRadius,
          dotColor: theme.HANDLE_ARROW,
          dotR: V.dotRadius,
          alpha: itAlpha
        });

        connectors.push({
          id: `iter:${it.id}:arrow`,
          route: 'straight',
          x1: boxX + V.cellCenter,
          y1: boxY + V.cellCenter,
          x2: it.x,
          y2: valueY,
          color: theme.HANDLE_ARROW,
          lineWidth: V.stroke.normalWidth,
          head: V.stroke.arrowHeadLength,
          alpha: itAlpha
        });

        records.push({
          id: `iter:${it.id}:cur`,
          x: it.x,
          y: valueY,
          w: cell,
          h: cell,
          shape: 'cells',
          alpha: itAlpha,
          interactive: false,
          leftLabel: {
            text: 'currentIndex',
            offsetX: -12,
            offsetY: V.cellCenter,
            font: V.fonts.iteratorLabel,
            color: theme.TEXT_DARK
          },
          cells: [
            {
              offsetX: 0,
              w: cell,
              h: cell,
              radius: V.cellCornerRadius,
              fill: theme.NODE_VAL_BG,
              text: idxStr,
              textColor: theme.VAL_TEXT,
              font: `700 ${valueFontSize(idxStr, 28)}px "Segoe UI", Arial, sans-serif`
            }
          ]
        });
      }

      // 10. Flashes & GC Crosses
      if (s.flashElements) {
        overlays.push({
          id: 'flash:struct:elements',
          kind: 'circleFlash',
          x: structLeft + V.cellCenter,
          y: structTop + V.cellCenter,
          r: V.structFlashRadius
        });
      }
      if (s.flashSize) {
        overlays.push({
          id: 'flash:struct:size',
          kind: 'circleFlash',
          x: structLeft + V.cellCenter,
          y: structTop + V.rowHeight + V.cellCenter,
          r: V.structFlashRadius
        });
      }

      for (const idx of s.flashRefDots || []) {
        const c = (s.cells || []).find(x => x.i === idx && !String(x.id).startsWith('old')) || (s.cells || []).find(x => x.i === idx);
        if (c) {
          overlays.push({
            id: `flash:refDot:${c.id}`,
            kind: 'circleFlash',
            x: c.x + V.cellCenter,
            y: c.y + V.cellCenter,
            r: V.structFlashRadius * 0.9
          });
        }
      }

      for (const idx of s.flashObjects || []) {
        const c = (s.cells || []).find(x => x.i === idx);
        if (c && c.v !== '?') {
          overlays.push({
            id: `flash:obj:${c.id}`,
            kind: 'boxFlash',
            x: c.x,
            y: c.y + cell + V.objGap,
            w: cell,
            h: cell
          });
        }
      }

      for (const idx of s.flashCells || []) {
        const c = (s.cells || []).find(x => x.i === idx);
        if (c) {
          const h = c.v !== '?' ? cell + V.objGap + cell : cell;
          overlays.push({
            id: `flash:cell:${c.id}`,
            kind: 'boxFlash',
            x: c.x,
            y: c.y,
            w: cell,
            h
          });
        }
      }

      for (const id of s.flashCellIds || []) {
        const c = (s.cells || []).find(x => x.id === id);
        if (c) {
          const h = c.v !== '?' ? cell + V.objGap + cell : cell;
          overlays.push({
            id: `flash:cellId:${c.id}`,
            kind: 'boxFlash',
            x: c.x,
            y: c.y,
            w: cell,
            h
          });
        }
      }

      for (const id of s.crossObjectIds || []) {
        const o = (s.objBoxes || []).find(x => x.id === id);
        if (o) {
          overlays.push({
            id: `cross:objId:${id}`,
            kind: 'cross',
            x: o.x,
            y: o.y + cell + V.objGap,
            w: cell,
            h: cell
          });
        }
      }

      for (const idx of s.crossObjects || []) {
        const c = (s.cells || []).find(x => x.i === idx);
        if (c && c.v !== '?') {
          overlays.push({
            id: `cross:obj:${c.id}`,
            kind: 'cross',
            x: c.x,
            y: c.y + cell + V.objGap,
            w: cell,
            h: cell
          });
        }
      }

      for (const idx of s.crossCells || []) {
        const c = (s.cells || []).find(x => x.i === idx);
        if (c) {
          const h = c.v !== '?' ? cell + V.objGap + cell : cell;
          overlays.push({
            id: `cross:cell:${c.id}`,
            kind: 'cross',
            x: c.x,
            y: c.y,
            w: cell,
            h
          });
        }
      }

      return {
        records,
        pointers,
        connectors,
        dots,
        overlays,
        bounds: arraylist.ArrayListLayout.getBounds(s)
      };
    }
  };

  arraylist.ArrayListSceneCompiler = ArrayListSceneCompiler;
})(globalThis);
