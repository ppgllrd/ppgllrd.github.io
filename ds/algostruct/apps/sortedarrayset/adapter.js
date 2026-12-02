(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sortedarrayset = (domains.sortedarrayset = domains.sortedarrayset || {});

  function measurePillWidth(labelText) {
    return Math.max(50, Math.ceil(String(labelText).length * 7.6 + 14));
  }

  const SortedArraySetSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const V = sortedarrayset.SORTEDARRAYSET_VISUAL;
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
          bounds: sortedarrayset.SortedArraySetLayout.getBounds(null)
        };
      }

      const cell = V.cell;
      const structLeft = V.structLeftX;
      const structTop = V.structTopY;

      // 1. Struct (`set` ptr box + `elements` + `size`) unless skipped (merge scene)
      if (!s.skipStruct) {
        const listBoxX = structLeft - V.listPointerBoxOffsetX;
        const listBoxY = structTop - V.listPointerBoxOffsetY;
        const listDotX = listBoxX + V.cellCenter;
        const listDotY = listBoxY + V.cellCenter;
        const setColor = s.greenSet ? theme.GREEN : s.redSet ? theme.RED : theme.HANDLE_ARROW;
        const arrPtrColor = s.redArrayPointer ? theme.RED : s.greenArrayPointer ? theme.GREEN : theme.PTR_BLUE;

        pointers.push({
          id: 'ptr:set',
          label: 'set',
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
          dotColor: setColor,
          dotR: V.dotRadius
        });

        connectors.push({
          id: 'ptr:set:arrow',
          route: 'straight',
          x1: listDotX,
          y1: listDotY,
          x2: structLeft,
          y2: structTop,
          color: setColor,
          lineWidth: V.stroke.normalWidth,
          head: V.stroke.arrowHeadLength
        });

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
              dotColor: arrPtrColor,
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
              color: arrPtrColor,
              lineWidth: V.stroke.normalWidth,
              head: V.stroke.arrowHeadLength
            });
          }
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

      // 3. Array cells & object boxes
      const hiddenObjectIds = new Set(s.hideObjectIds || []);
      const hiddenObjectIndices = new Set(s.hideObjectIndices || []);
      const redRefs = new Set(s.redReferenceCells || []);
      const greenRefs = new Set(s.greenReferenceCells || []);
      const redObjArrows = new Set(s.redObjectArrows || []);
      const greenObjArrows = new Set(s.greenObjectArrows || []);

      for (const c of s.cells || []) {
        const alpha = c.alpha ?? 1;
        const recId = `cell:${c.id}`;
        const isHovered = hoveredRecordId === recId;
        const hasVisibleValue = c.v !== '?' && !hiddenObjectIds.has(c.id) && !hiddenObjectIndices.has(c.i);
        const baseRefColor = redRefs.has(c.i) ? theme.RED : greenRefs.has(c.i) ? theme.GREEN : theme.PTR_BLUE;
        const arrowColor =
          redObjArrows.has(c.i) || redRefs.has(c.i)
            ? theme.RED
            : greenObjArrows.has(c.i) || greenRefs.has(c.i)
              ? theme.GREEN
              : theme.PTR_BLUE;
        const arrowWidth = arrowColor === theme.PTR_BLUE ? V.stroke.normalWidth : V.stroke.highlightWidth;
        const objY = c.y + cell + V.objGap;
        const isRealloc = String(c.id).startsWith('old') || String(c.id).startsWith('new');

        const cellList = [
          {
            offsetX: 0,
            offsetY: 0,
            w: cell,
            h: cell,
            radius: V.cellCornerRadius,
            fill: c.range ? theme.WARM_CELL_BG : theme.NODE_PTR_BG,
            dotColor: hasVisibleValue ? arrowColor : baseRefColor,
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
            color: arrowColor,
            lineWidth: arrowWidth,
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
            color: arrowColor,
            lineWidth: arrowWidth,
            head: V.stroke.arrowHeadLength,
            alpha
          });
        }

        const canInteract = !s.skipStruct && !isRealloc && c.v !== '?' && hasVisibleValue;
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
          interactive: canInteract,
          ringColor: isHovered && canInteract ? theme.RING_FOCUS : null,
          tooltip: canInteract
            ? {
                text: `elements[${c.i}] -> ${c.v} (click to copy)`,
                color: theme.PTR_BLUE,
                anchorY: c.y - 26
              }
            : null,
          cells: cellList
        });
      }

      // 4. Copying ghosts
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

      // 5. Floating value object boxes & explicit refArrows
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
        const col = redRefs.has(r.from) ? theme.RED : greenRefs.has(r.from) ? theme.GREEN : theme.PTR_BLUE;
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

      // 6. Binary search pointer pills (`left`, `mid`, `right`)
      const tipY = V.arrayTopY - 30;
      for (const p of s.searchBoxes || []) {
        const pAlpha = p.alpha ?? 1;
        const labelText = `${p.label}=${p.i}`;
        const pillW = measurePillWidth(labelText);
        const pillH = 24;
        const cx = p.x + V.cellCenter;
        const pillX = cx - pillW / 2;
        const col = resolveSemanticColor(p.colorKey || 'blue', theme);
        const fill = resolveSemanticColor(p.fillKey || 'cyanBg', theme);
        const outOfBounds = p.i < 0 || p.i >= (s.size ?? 0);

        if (p.hasArrow) {
          connectors.push({
            id: `sb:${p.id}:arrow`,
            route: 'straight',
            x1: cx,
            y1: p.y + pillH,
            x2: cx,
            y2: tipY,
            color: col,
            lineWidth: 2.5,
            head: 9,
            dashed: outOfBounds,
            alpha: pAlpha * (outOfBounds ? 0.7 : 1)
          });
        }

        records.push({
          id: `sb:${p.id}`,
          x: pillX,
          y: p.y,
          w: pillW,
          h: pillH,
          shape: 'cells',
          alpha: pAlpha * (outOfBounds ? 0.82 : 1),
          interactive: false,
          cells: [
            {
              offsetX: 0,
              w: pillW,
              h: pillH,
              radius: 6,
              fill,
              stroke: col,
              lineWidth: 2,
              text: labelText,
              textColor: theme.TEXT_DARK,
              font: '700 12px "Segoe UI", Arial, sans-serif'
            }
          ]
        });
      }

      // 7. Binary search comparison callout below `mid`
      if (s.searchCompare) {
        const cmp = s.searchCompare;
        const targetCell = (s.cells || []).find(c => c.i === cmp.i);
        const cx = (targetCell ? targetCell.x : V.arrayLeftX + cmp.i * V.cellPitch) + V.cellCenter;
        const topY = (targetCell ? targetCell.y : V.arrayTopY) + cell + V.objGap + cell + 14;
        const fill = cmp.kind === 'match' ? theme.NODE_VAL_BG : theme.PILL_BG;
        const stroke =
          cmp.kind === 'match'
            ? theme.POSITIVE_LABEL
            : cmp.kind === 'check'
              ? theme.PTR_BLUE
              : theme.DANGLING;
        const textColor = cmp.kind === 'check' ? theme.PTR_BLUE : theme.TEXT_DARK;

        overlays.push({
          id: 'search:compare',
          kind: 'callout',
          cx,
          topY,
          text: cmp.text,
          fill,
          stroke,
          textColor,
          font: '700 14px "Segoe UI", Arial, sans-serif'
        });
      }

      // 8. Binary Search `Finder` struct
      if (s.finder) {
        const f = s.finder;
        const fx = f.x;
        const fy = f.y;
        const fAlpha = f.alpha ?? 1;

        pointers.push({
          id: 'ptr:finder',
          label: 'finder',
          labelPosition: 'left',
          labelOffsetX: -15,
          labelOffsetY: cell * 0.65,
          labelFont: '24px "Consolas", monospace',
          labelColor: theme.TEXT_DARK,
          x: fx - 90,
          y: fy - 90,
          w: cell,
          h: cell,
          fill: theme.HANDLE_BG,
          radius: V.cellCornerRadius,
          dotColor: theme.HANDLE_ARROW,
          dotR: V.dotRadius,
          alpha: fAlpha
        });

        connectors.push({
          id: 'ptr:finder:arrow',
          route: 'straight',
          x1: fx - 90 + V.cellCenter,
          y1: fy - 90 + V.cellCenter,
          x2: fx,
          y2: fy,
          color: theme.HANDLE_ARROW,
          lineWidth: V.stroke.normalWidth,
          head: V.stroke.arrowHeadLength,
          alpha: fAlpha
        });

        const finderRows = [
          { key: 'found', val: f.found == null ? '?' : String(f.found) },
          { key: 'index', val: f.index == null ? '?' : String(f.index) }
        ];
        finderRows.forEach((r, i) => {
          const yy = fy + i * cell;
          records.push({
            id: `finder:${r.key}`,
            x: fx,
            y: yy,
            w: cell,
            h: cell * 0.96,
            shape: 'cells',
            alpha: fAlpha,
            interactive: false,
            leftLabel: {
              text: r.key,
              offsetX: -16,
              offsetY: V.cellCenter,
              font: '21px "Consolas", monospace',
              color: theme.TEXT_DARK
            },
            cells: [
              {
                offsetX: 0,
                w: cell,
                h: cell * 0.96,
                radius: V.cellCornerRadius,
                fill: theme.NODE_VAL_BG,
                text: r.val,
                textColor: theme.VAL_TEXT,
                font: '700 20px "Segoe UI", Arial, sans-serif'
              }
            ]
          });
        });
      }

      // 9. Custom merge objects (`Union` / `Intersection` / `Difference`)
      for (const o of s.customObjects || []) {
        const oAlpha = o.alpha ?? 1;
        if (o.kind === 'rect') {
          records.push({
            id: `co:${o.id}`,
            x: o.x,
            y: o.y,
            w: o.w,
            h: o.h,
            shape: 'cells',
            alpha: oAlpha,
            interactive: false,
            cells: [
              {
                offsetX: 0,
                w: o.w,
                h: o.h,
                radius: V.cellCornerRadius,
                fill: resolveSemanticColor(o.fillKey || 'cyanBg', theme)
              }
            ]
          });
        } else if (o.kind === 'circle') {
          dots.push({
            x: o.x,
            y: o.y,
            r: o.r || 8,
            color: resolveSemanticColor(o.fillKey || 'blue', theme),
            alpha: oAlpha
          });
        } else if (o.kind === 'arrow') {
          connectors.push({
            id: `co:${o.id}`,
            route: 'straight',
            x1: o.x1,
            y1: o.y1,
            x2: o.x2,
            y2: o.y2,
            color: resolveSemanticColor(o.colorKey || 'blue', theme),
            lineWidth: o.lineWidth || V.stroke.normalWidth,
            head: V.stroke.arrowHeadLength,
            alpha: oAlpha
          });
        } else if (o.kind === 'text') {
          overlays.push({
            id: `co:${o.id}`,
            kind: 'textLabel',
            text: o.text,
            x: o.x,
            y: o.y,
            font: o.font || '24px "Segoe UI", Arial, sans-serif',
            color: resolveSemanticColor(o.fillKey || 'dark', theme),
            align: o.align || 'center',
            baseline: o.baseline || 'middle',
            alpha: oAlpha
          });
        } else if (o.kind === 'roundStrokeRect') {
          overlays.push({
            id: `co:${o.id}`,
            kind: 'strokeRect',
            x: o.x,
            y: o.y,
            w: o.w,
            h: o.h,
            stroke: resolveSemanticColor(o.strokeKey || 'red', theme),
            lineWidth: o.lineWidth || 4,
            radius: V.cellCornerRadius,
            alpha: oAlpha
          });
        } else if (o.kind === 'flashCircle') {
          overlays.push({
            id: `co:${o.id}`,
            kind: 'circleFlash',
            x: o.x,
            y: o.y,
            r: o.r || 28
          });
        } else if (o.kind === 'cross') {
          overlays.push({
            id: `co:${o.id}`,
            kind: 'cross',
            x: o.x,
            y: o.y,
            w: o.w,
            h: o.h
          });
        }
      }

      // 10. Iterator (`iterator` purple ptr -> `currentIndex` green box)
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

      // 11. Flashes & GC Crosses
      if (s.flashElements && !s.skipStruct) {
        overlays.push({
          id: 'flash:struct:elements',
          kind: 'circleFlash',
          x: structLeft + V.cellCenter,
          y: structTop + V.cellCenter,
          r: V.structFlashRadius
        });
      }
      if (s.flashSize && !s.skipStruct) {
        overlays.push({
          id: 'flash:struct:size',
          kind: 'circleFlash',
          x: structLeft + V.cellCenter,
          y: structTop + V.rowHeight + V.cellCenter,
          r: V.structFlashRadius
        });
      }

      if (s.flashFinder) {
        if ((s.flashFinder === 'found' || s.flashFinder === 'index') && s.finder) {
          const row = s.flashFinder === 'found' ? 0 : 1;
          overlays.push({
            id: `flash:finder:${s.flashFinder}`,
            kind: 'circleFlash',
            x: s.finder.x + V.cellCenter,
            y: s.finder.y + row * V.rowHeight + V.cellCenter,
            r: V.structFlashRadius
          });
        } else if (s.flashFinder === 'left' || s.flashFinder === 'right' || s.flashFinder === 'mid') {
          const box = (s.searchBoxes || []).find(p => p.label === s.flashFinder);
          if (box) {
            const labelText = `${box.label}=${box.i}`;
            const pillW = measurePillWidth(labelText);
            const pillX = box.x + V.cellCenter - pillW / 2;
            overlays.push({
              id: `flash:searchBox:${box.label}`,
              kind: 'boxFlash',
              x: pillX - 2,
              y: box.y - 2,
              w: pillW + 4,
              h: 28
            });
          }
        }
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

      return {
        records,
        pointers,
        connectors,
        dots,
        overlays,
        bounds: sortedarrayset.SortedArraySetLayout.getBounds(s)
      };
    }
  };

  sortedarrayset.SortedArraySetSceneCompiler = SortedArraySetSceneCompiler;
})(globalThis);
