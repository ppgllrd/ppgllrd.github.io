(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraystack = (domains.arraystack = domains.arraystack || {});

  const ArrayStackSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const V = arraystack.ARRAYSTACK_VISUAL;
      const { valueFontSize, resolveSemanticColor, mixArrayStates } = core.arrayCommon;
      const { snapA, snapB, t, rawMorphProgress, theme, hoveredRecordId } = ctx;

      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const hasInlineArrow = (cell, snap) => {
        if (!cell) return false;
        const active = cell.active !== undefined ? cell.active : cell.i < (snap?.size ?? 0);
        return active && cell.v !== null && cell.v !== undefined;
      };
      const s = metaA && metaB
        ? mixArrayStates(metaA, metaB, t, rawMorphProgress, V.cell, V.objGap, {
            structOrigin: { x: V.structLeftX + V.cell / 2, y: V.structTopY + V.cell / 2 },
            hasInlineArrow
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
          bounds: arraystack.ArrayStackLayout.getBounds(null)
        };
      }

      const w = V.cell;
      const sx = V.structLeftX;
      const sy = V.structTopY;

      // 1. `stack` ptr box & struct (`elements`, `size`)
      pointers.push({
        id: 'ptr:stack',
        label: 'stack',
        labelPosition: 'left',
        labelOffsetX: -10,
        labelOffsetY: 30,
        labelFont: V.fonts.ptrLabel,
        labelColor: theme.TEXT_DARK,
        x: sx - 80,
        y: sy - 90,
        w,
        h: w,
        fill: theme.HANDLE_BG,
        radius: V.cellCornerRadius,
        dotColor: theme.HANDLE_ARROW,
        dotR: V.dotRadius
      });

      connectors.push({
        id: 'ptr:stack:arrow',
        route: 'straight',
        x1: sx - 50,
        y1: sy - 60,
        x2: sx,
        y2: sy,
        color: theme.HANDLE_ARROW,
        lineWidth: V.stroke.normalWidth,
        head: V.stroke.arrowHeadLength
      });

      const sizeStr = String(s.size ?? 0);
      records.push({
        id: 'struct:elements',
        x: sx,
        y: sy + V.rowStrokeOffsetY,
        w,
        h: w - V.rowStrokeOffsetY,
        shape: 'cells',
        interactive: false,
        leftLabel: {
          text: 'elements',
          offsetX: -10,
          offsetY: w / 2 - V.rowStrokeOffsetY,
          font: V.fonts.structLabel,
          color: theme.TEXT_DARK
        },
        cells: [
          {
            offsetX: 0,
            w,
            h: w - V.rowStrokeOffsetY,
            radius: V.cellCornerRadius,
            fill: theme.NODE_PTR_BG,
            dotColor: theme.PTR_BLUE,
            dotR: V.dotRadius
          }
        ]
      });

      records.push({
        id: 'struct:size',
        x: sx,
        y: sy + V.rowHeight + V.rowStrokeOffsetY,
        w,
        h: w - V.rowStrokeOffsetY,
        shape: 'cells',
        interactive: false,
        leftLabel: {
          text: 'size',
          offsetX: -10,
          offsetY: w / 2 - V.rowStrokeOffsetY,
          font: V.fonts.structLabel,
          color: theme.TEXT_DARK
        },
        cells: [
          {
            offsetX: 0,
            w,
            h: w - V.rowStrokeOffsetY,
            radius: V.cellCornerRadius,
            fill: theme.NODE_VAL_BG,
            text: sizeStr,
            textColor: theme.VAL_TEXT,
            font: `700 ${valueFontSize(sizeStr, 28)}px "Segoe UI", Arial, sans-serif`
          }
        ]
      });

      if (s.arrayPointer !== false || (s.arrayPtrTipX !== undefined && s.arrayPtrTipY !== undefined)) {
        let firstCell = s.arrayPointerId !== undefined ? (s.cells || []).find(c => c.id === s.arrayPointerId) : null;
        if (!firstCell) firstCell = (s.cells || [])[0];
        if (firstCell || (s.arrayPtrTipX !== undefined && s.arrayPtrTipY !== undefined)) {
          connectors.push({
            id: 'struct:elements:arrow',
            route: 'straight',
            x1: sx + w / 2,
            y1: sy + w / 2,
            x2: s.arrayPtrTipX ?? firstCell.x,
            y2: s.arrayPtrTipY ?? (firstCell.y + w / 2),
            color: theme.PTR_BLUE,
            lineWidth: V.stroke.normalWidth,
            head: V.stroke.arrowHeadLength
          });
        }
      }

      // 2. Scene labels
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

      // 3. Array cells
      const greenRefs = new Set(s.greenReferenceCells || []);
      for (const cell of s.cells || []) {
        const alpha = cell.alpha ?? 1;
        const active = cell.active !== undefined ? cell.active : cell.i < (s.size ?? 0);
        const isNull = cell.v === null || cell.v === undefined;
        const hasReferencedValue = active && !isNull;
        const hasUnreachableValue = cell.garbageV !== undefined;
        const displayedValue = hasReferencedValue ? cell.v : cell.garbageV;
        const isGreenRef = greenRefs.has(cell.i);
        const refCol = isGreenRef ? theme.GREEN : theme.PTR_BLUE;
        const refLw = isGreenRef ? V.stroke.highlightWidth : V.stroke.normalWidth;
        const recId = `cell:${cell.id}`;
        const isHovered = hoveredRecordId === recId;
        const canInteract = (hasReferencedValue || hasUnreachableValue) && !String(cell.id).startsWith('old') && !String(cell.id).startsWith('new');

        const cellShapes = [
          {
            offsetX: 0,
            offsetY: 0,
            w,
            h: w,
            radius: V.cellCornerRadius,
            fill: theme.NODE_PTR_BG,
            stroke: theme.CELL_STROKE,
            lineWidth: 0,
            dotColor: refCol,
            dotR: V.dotRadius,
            topLabel: {
              text: String(cell.i),
              offsetY: 11,
              font: V.fonts.indexLabel,
              color: theme.TEXT_DARK
            }
          }
        ];

        const hitBoxes = [{ shape: 'rect', x: 0, y: 0, w, h: w }];
        let totalH = w;

        if (hasReferencedValue || hasUnreachableValue || (cell.arrowTipX !== undefined && cell.arrowTipY !== undefined)) {
          const vy = cell.y + w + V.objGap;
          if (hasReferencedValue) {
            connectors.push({
              id: `cell:${cell.id}:arrow`,
              route: 'straight',
              x1: cell.x + w / 2,
              y1: cell.y + w / 2 + V.dotRadius,
              x2: cell.x + w / 2,
              y2: vy,
              color: refCol,
              lineWidth: refLw,
              head: V.stroke.arrowHeadLength,
              alpha
            });
          } else if (cell.arrowTipX !== undefined && cell.arrowTipY !== undefined) {
            connectors.push({
              id: `cell:${cell.id}:arrow`,
              route: 'straight',
              x1: cell.x + w / 2,
              y1: cell.y + w / 2,
              x2: cell.arrowTipX,
              y2: cell.arrowTipY,
              color: refCol,
              lineWidth: refLw,
              head: V.stroke.arrowHeadLength,
              alpha
            });
          }
          if (hasReferencedValue || hasUnreachableValue) {
            const valStr = String(displayedValue);
            cellShapes.push({
              offsetX: 0,
              offsetY: w + V.objGap,
              w,
              h: w,
              radius: V.cellCornerRadius,
              fill: theme.NODE_VAL_BG,
              stroke: theme.CELL_STROKE,
              lineWidth: 0,
              text: valStr,
              textColor: theme.VAL_TEXT,
              font: `700 ${valueFontSize(valStr, 28)}px "Segoe UI", Arial, sans-serif`
            });
            hitBoxes.push({ shape: 'rect', x: 0, y: w + V.objGap, w, h: w });
            totalH = w + V.objGap + w;
          }
        }

        records.push({
          id: recId,
          entityId: cell.id,
          payload: { i: cell.i, v: hasReferencedValue ? cell.v : hasUnreachableValue ? displayedValue : null },
          x: cell.x,
          y: cell.y,
          w,
          h: totalH,
          hitBoxes,
          shape: 'cells',
          alpha,
          interactive: canInteract,
          ringColor: isHovered && canInteract ? refCol : null,
          tooltip: canInteract
            ? {
                text: `elements[${cell.i}] = ${displayedValue} (click to copy)`,
                color: theme.PTR_BLUE,
                anchorY: cell.y - 22
              }
            : null,
          cells: cellShapes
        });
      }
      

      // 4. Copying ghosts
      for (const g of s.ghosts || []) {
        const gAlpha = (g.alpha ?? 1) * 0.82;
        const vy = g.y + w + V.objGap;
        const valStr = String(g.v);
        connectors.push({
          id: `ghost:${g.id}:arrow`,
          route: 'straight',
          x1: g.x + w / 2,
          y1: g.y + w / 2 + V.dotRadius,
          x2: g.x + w / 2,
          y2: vy,
          color: theme.PTR_BLUE,
          lineWidth: V.stroke.normalWidth,
          head: V.stroke.arrowHeadLength,
          alpha: gAlpha
        });
        records.push({
          id: `ghost:${g.id}`,
          x: g.x,
          y: vy,
          w,
          h: w,
          shape: 'cells',
          alpha: gAlpha,
          interactive: false,
          cells: [
            {
              offsetX: 0,
              w,
              h: w,
              radius: V.cellCornerRadius,
              fill: theme.NODE_VAL_BG,
              stroke: theme.CELL_STROKE,
              lineWidth: 2,
              text: valStr,
              textColor: theme.VAL_TEXT,
              font: `700 ${valueFontSize(valStr, 24)}px "Segoe UI", Arial, sans-serif`
            }
          ]
        });
      }

      // 5. Cell labels (e.g. elements[size-1])
      for (let i = 0; i < (s.cellLabels || []).length; i++) {
        const l = s.cellLabels[i];
        const cell =
          (s.cells || []).find(c => c.i === l.i && !String(c.id).startsWith('old')) ||
          (s.cells || []).find(c => c.i === l.i);
        if (cell) {
          overlays.push({
            id: `cellLabel:${i}`,
            kind: 'textLabel',
            text: l.text,
            x: cell.x + w / 2,
            y: cell.y - 40,
            font: l.font || V.fonts.cellLabel,
            color: resolveSemanticColor(l.color || 'dark', theme),
            align: 'center',
            baseline: 'alphabetic'
          });
        }
      }

      // 6. Aux pointers
      for (const p of s.ptrs || []) {
        pointers.push({
          id: `ptr:${p.id}`,
          label: p.label,
          labelPosition: 'top',
          labelOffsetX: 30,
          labelOffsetY: -8,
          labelBaseline: 'alphabetic',
          labelFont: V.fonts.ptrLabel,
          labelColor: theme.TEXT_DARK,
          x: p.x,
          y: p.y,
          w,
          h: w,
          fill: theme.NODE_PTR_BG,
          radius: V.cellCornerRadius,
          dotColor: theme.PTR_BLUE,
          dotR: V.dotRadius,
          alpha: p.alpha ?? 1
        });
        const target = p.i != null ? (s.cells || []).find(c => c.i === p.i) : null;
        const tx = p.tipX ?? (target ? target.x + w / 2 : undefined);
        const ty = p.tipY ?? (target ? target.y : undefined);
        if (tx !== undefined && ty !== undefined) {
          connectors.push({
            id: `ptr:${p.id}:arrow`,
            route: 'straight',
            x1: p.x + w / 2,
            y1: p.y + w / 2,
            x2: tx,
            y2: ty,
            color: theme.PTR_BLUE,
            lineWidth: V.stroke.normalWidth,
            head: V.stroke.arrowHeadLength,
            alpha: p.alpha ?? 1
          });
        }
      }

      // 7. top / bottom / top/bottom labels
      const sizeNum = s.size ?? 0;
      const topCell = sizeNum > 0 ? (s.cells || []).find(x => x.i === sizeNum - 1) : null;
      if (topCell) {
        overlays.push({
          id: 'label:top',
          kind: 'textLabel',
          text: sizeNum > 1 ? 'top' : 'top/bottom',
          x: topCell.x + w / 2,
          y: topCell.y + w + V.objGap + w + 24,
          font: V.fonts.bottomLabel,
          color: theme.TEXT_DARK,
          align: 'center',
          baseline: 'alphabetic'
        });
      }
      if (sizeNum >= 2) {
        const bottomCell = (s.cells || []).find(x => x.i === 0);
        if (bottomCell) {
          overlays.push({
            id: 'label:bottom',
            kind: 'textLabel',
            text: 'bottom',
            x: bottomCell.x + w / 2,
            y: bottomCell.y + w + V.objGap + w + 24,
            font: V.fonts.bottomLabel,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'alphabetic'
          });
        }
      }

      // 8. Flashes & GC Crosses
      if (s.flashElements) {
        overlays.push({
          id: 'flash:struct:elements',
          kind: 'circleFlash',
          x: sx + w / 2,
          y: sy + w / 2,
          r: V.structFlashRadius
        });
      }
      if (s.flashSize) {
        overlays.push({
          id: 'flash:struct:size',
          kind: 'circleFlash',
          x: sx + w / 2,
          y: sy + V.rowHeight + w / 2,
          r: V.structFlashRadius
        });
      }

      const findPrimaryCell = idx =>
        (s.cells || []).find(c => c.i === idx && !String(c.id).startsWith('old')) || (s.cells || []).find(c => c.i === idx);

      for (const idx of s.flashCells || []) {
        const c = findPrimaryCell(idx);
        if (c) {
          overlays.push({
            id: `flash:cell:${c.id}`,
            kind: 'circleFlash',
            x: c.x + w / 2,
            y: c.y + w / 2,
            r: (w / 2) * 0.9
          });
        }
      }

      for (const idx of s.flashValueCells || []) {
        const c = findPrimaryCell(idx);
        if (c) {
          overlays.push({
            id: `flash:val:${c.id}`,
            kind: 'boxFlash',
            x: c.x,
            y: c.y + w + V.objGap,
            w,
            h: w
          });
        }
      }

      for (const id of s.flashCellIds || []) {
        const c = (s.cells || []).find(x => x.id === id);
        if (c) {
          overlays.push({
            id: `flash:cellId:${c.id}`,
            kind: 'boxFlash',
            x: c.x - 4,
            y: c.y - 4,
            w: w + 8,
            h: w + 8
          });
        }
      }

      for (const idx of s.crossCells || []) {
        const c = findPrimaryCell(idx);
        if (c) {
          overlays.push({
            id: `cross:val:${c.id}`,
            kind: 'cross',
            x: c.x,
            y: c.y + w + V.objGap,
            w,
            h: w
          });
        }
      }

      return {
        records,
        pointers,
        connectors,
        dots,
        overlays,
        bounds: arraystack.ArrayStackLayout.getBounds(s)
      };
    }
  };

  arraystack.ArrayStackSceneCompiler = ArrayStackSceneCompiler;
})(globalThis);
