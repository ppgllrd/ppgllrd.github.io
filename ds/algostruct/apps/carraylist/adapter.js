(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.carraylist = domains.carraylist || {});
  const { VISUAL } = domain;

  function valueFontSize(str, isQuestion = false) {
    if (isQuestion) return 25;
    if (str.length <= 2) return 28;
    if (str.length === 3) return 21;
    if (str.length === 4) return 17;
    return 13;
  }

  function mix(a, b, t) {
    const ma = new Map((a || []).map(o => [o.id, o]));
    const mb = new Map((b || []).map(o => [o.id, o]));
    const ids = new Set([...ma.keys(), ...mb.keys()]);
    const sourceIds = new Set((b || []).map(o => o.fromId).filter(id => id !== undefined));
    const out = [];

    ids.forEach(id => {
      const A = ma.get(id);
      const B = mb.get(id);
      if (A && B) {
        out.push({
          ...B,
          x: A.x + (B.x - A.x) * t,
          y: A.y + (B.y - A.y) * t,
          alpha: 1
        });
      } else if (B) {
        const S = B.fromId !== undefined ? ma.get(B.fromId) : null;
        if (S) {
          out.push({
            ...B,
            x: S.x + (B.x - S.x) * t,
            y: S.y + (B.y - S.y) * t,
            alpha: 1
          });
        } else {
          out.push({ ...B, alpha: Math.min(1, t * 1.5) });
        }
      } else if (A && !sourceIds.has(id) && t < 0.85) {
        out.push({ ...A, alpha: Math.max(0, 1 - t * 1.15) });
      }
    });

    return out;
  }

  function getArrayTarget(s, cells) {
    if (s.arrayPointer === false) return null;
    let c = s.arrayPointerId !== undefined
      ? (cells || []).find(x => x.id === s.arrayPointerId)
      : null;
    if (!c) c = (cells || [])[0];
    return c ? { x: c.x, y: c.y + VISUAL.cell / 2 } : null;
  }

  function interp(A, B, t) {
    const center = VISUAL.cell / 2;
    const structDot = { x: VISUAL.structLeftX + center, y: VISUAL.structTopY + center };
    const tipA = getArrayTarget(A, A.cells);
    const tipB = getArrayTarget(B, B.cells);
    const interpTip = core.interpolatePointerTip(tipA, tipB, structDot, structDot, t);
    const arrayPtrTip = interpTip ? { arrayPtrTipX: interpTip.x, arrayPtrTipY: interpTip.y } : {};

    const interpolateNull = core.shouldInterpolateNullPointerArrows();
    const cellsA = A.cells || [];
    const cellsB = B.cells || [];
    const ptrsA = new Map((A.ptrs || []).map(p => [p.id, p]));
    const mixedPtrs = mix(A.ptrs, B.ptrs, t).map(p => {
      const pA = ptrsA.get(p.fromId ?? p.id);
      if (!pA) return p;
      const pB = (B.ptrs || []).find(q => q.id === p.id);
      if (!pB) return p;
      const targetA = pA.i != null ? cellsA.find(c => c.i === pA.i) : null;
      const targetB = pB.i != null ? cellsB.find(c => c.i === pB.i) : null;
      if (targetA && !targetB && pB.i == null && interpolateNull && t < 0.96) {
        return {
          ...p,
          tipX: targetA.x + center + (pB.x + center - (targetA.x + center)) * t,
          tipY: targetA.y - 25 + (pB.y + center - (targetA.y - 25)) * t
        };
      }
      if (!targetA && targetB && pA.i == null) {
        return {
          ...p,
          tipX: pA.x + center + (targetB.x + center - (pA.x + center)) * t,
          tipY: pA.y + center + (targetB.y - 25 - (pA.y + center)) * t
        };
      }
      return p;
    });

    return {
      ...B,
      cells: mix(A.cells, B.cells, t),
      ghosts: mix(A.ghosts, B.ghosts, t),
      ptrs: mixedPtrs,
      ...arrayPtrTip
    };
  }

  function hasActiveFlash(s) {
    if (!s) return false;
    if (s.flashElements || s.flashCapacity || s.flashSize) return true;
    return Boolean(
      (s.flashCells && s.flashCells.length > 0) ||
      (s.flashCellIds && s.flashCellIds.length > 0) ||
      (s.crossCells && s.crossCells.length > 0)
    );
  }

  function isCellActive(cell, s) {
    if ((s.staleCells || []).includes(cell.i)) return false;
    if (cell.active !== undefined) return cell.active;
    return cell.i < s.size || (s.greenCells || []).includes(cell.i);
  }

  const CArrayListSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];

      if (!snapA) {
        return {
          records,
          pointers,
          connectors,
          dots,
          overlays,
          animated: false,
          bounds: domain.CArrayListLayout.getBounds(null)
        };
      }

      const a = snapA.resolved.scene;
      const b = snapB?.resolved?.scene || null;
      const s = b ? interp(a, b, t) : a;

      const cell = VISUAL.cell;
      const center = cell / 2;
      const structLeft = VISUAL.structLeftX;
      const structTop = VISUAL.structTopY;
      const listBoxX = structLeft - VISUAL.listPointerBoxOffsetX;
      const listBoxY = structTop - VISUAL.listPointerBoxOffsetY;
      const listDotX = listBoxX + center;
      const listDotY = listBoxY + center;
      const listCol = s.greenList ? theme.GREEN : theme.HANDLE_ARROW;

      // 1. `p_list` pointer box + arrow to struct
      pointers.push({
        id: 'ptr:p_list',
        label: 'p_list',
        labelPosition: 'left',
        labelOffsetX: -VISUAL.listPointerLabelGap,
        labelOffsetY: cell * 0.71,
        labelBaseline: 'alphabetic',
        labelFont: '26px "Consolas", monospace',
        labelColor: theme.TEXT_DARK,
        x: listBoxX,
        y: listBoxY,
        w: cell,
        h: cell,
        fill: theme.HANDLE_BG,
        radius: 7,
        dotColor: listCol,
        dotR: VISUAL.dotRadius
      });

      connectors.push({
        id: 'ptr:p_list:arrow',
        route: 'straight',
        x1: listDotX,
        y1: listDotY,
        x2: structLeft,
        y2: structTop + 8,
        color: listCol,
        lineWidth: 3,
        head: VISUAL.arrowHeadLength
      });

      // 2. C struct (`elements`, `capacity`, `size`)
      const rowHeight = cell - VISUAL.rowStrokeComp;
      const rowDefs = [
        { key: 'elements', label: 'elements', bg: theme.NODE_PTR_BG, val: null, isRed: Boolean(s.redElements) },
        { key: 'capacity', label: 'capacity', bg: theme.NODE_VAL_BG, val: s.capacity, isRed: Boolean(s.redCapacity) },
        { key: 'size', label: 'size', bg: theme.NODE_VAL_BG, val: s.size, isRed: Boolean(s.redSize) }
      ];

      rowDefs.forEach((row, idx) => {
        const rowTop = structTop + idx * cell;
        const isElements = row.key === 'elements';
        const cellSpec = {
          offsetX: 0,
          w: cell,
          h: rowHeight,
          radius: 7,
          fill: row.bg,
          stroke: row.isRed && !isElements ? theme.RED : null,
          lineWidth: row.isRed && !isElements ? 3 : 0
        };
        if (isElements) {
          cellSpec.dotColor = row.isRed ? theme.RED : theme.PTR_BLUE;
          cellSpec.dotR = VISUAL.dotRadius;
        } else {
          cellSpec.text = String(row.val);
          cellSpec.textColor = row.isRed ? theme.RED : theme.VAL_TEXT;
          cellSpec.font = '700 30px "Segoe UI", Arial, sans-serif';
          cellSpec.textOffsetY = VISUAL.rowStrokeComp / 2 + 1;
        }

        records.push({
          id: `struct:${row.key}`,
          x: structLeft,
          y: rowTop,
          w: cell,
          h: rowHeight,
          shape: 'cells',
          interactive: false,
          leftLabel: {
            text: row.label,
            offsetX: -VISUAL.structLabelGap,
            offsetY: center,
            font: '25px "Consolas", monospace',
            color: theme.TEXT_DARK
          },
          cells: [cellSpec]
        });
      });

      // 3. Array pointer arrow (`elements` -> `cells[0]` or `arrayPointerId`)
      if (s.arrayPointer !== false || (s.arrayPtrTipX !== undefined && s.arrayPtrTipY !== undefined)) {
        let firstCell = null;
        if (s.arrayPointerId !== undefined) {
          firstCell = (s.cells || []).find(c => c.id === s.arrayPointerId) || null;
        }
        if (!firstCell) firstCell = (s.cells || [])[0] || null;

        const tx = s.arrayPtrTipX ?? firstCell?.x;
        const ty = s.arrayPtrTipY ?? (firstCell ? firstCell.y + center : undefined);
        if (tx !== undefined && ty !== undefined) {
          connectors.push({
            id: 'struct:elements:arrow',
            route: 'straight',
            x1: structLeft + center,
            y1: structTop + center,
            x2: tx,
            y2: ty,
            color: s.redElements ? theme.RED : theme.PTR_BLUE,
            lineWidth: 3,
            head: VISUAL.arrowHeadLength
          });
        }
      }

      // 4. Scene labels (e.g. "old elements", "new elements")
      (s.labels || []).forEach((l, idx) => {
        const col = l.colorKey ? theme[l.colorKey] : (l.color || theme.TEXT_DARK);
        overlays.push({
          id: `label:${idx}`,
          kind: 'textLabel',
          text: l.text,
          x: l.x,
          y: l.y,
          font: l.font || 'bold 22px "Segoe UI", Arial, sans-serif',
          color: col,
          align: l.align || 'center',
          baseline: l.baseline || 'alphabetic'
        });
      });

      // 5. Array cells
      for (const c of s.cells || []) {
        const alpha = c.alpha !== undefined ? c.alpha : 1;
        const active = isCellActive(c, s);
        const recId = `cell:${c.id}`;
        const isHovered = hoveredRecordId === recId;
        const str = String(c.v);
        const fontSize = valueFontSize(str, str === '?');
        const statusTxt = active ? 'Active element' : 'Unused (outside size)';

        records.push({
          id: recId,
          entityId: c.id,
          payload: c,
          x: c.x,
          y: c.y,
          w: cell,
          h: cell,
          shape: 'cells',
          alpha,
          interactive: true,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          tooltip: {
            text: `Index: ${c.i} | Value: ${c.v} | ${statusTxt}`,
            color: active ? theme.PTR_BLUE : theme.TEXT_MUTED,
            anchorY: c.y - 16
          },
          cells: [
            {
              offsetX: 0,
              w: cell,
              h: cell,
              radius: 7,
              fill: active ? theme.NODE_VAL_BG : theme.WARM_CELL_BG,
              text: str,
              textColor: active ? theme.VAL_TEXT : theme.TEXT_MUTED,
              font: `${str === '?' ? 600 : 700} ${fontSize}px "Segoe UI", Arial, sans-serif`,
              textOffsetY: 1,
              topLabel: {
                text: String(c.i),
                offsetY: VISUAL.indexLabelGap,
                font: '21px "Consolas", monospace',
                color: theme.TEXT_DARK,
                baseline: 'alphabetic',
                alpha
              }
            }
          ]
        });
      }

      // 6. Copying ghosts
      for (const g of s.ghosts || []) {
        const alpha = (g.alpha !== undefined ? g.alpha : 1) * 0.85;
        const str = String(g.v);
        const fontSize = valueFontSize(str, false);
        records.push({
          id: `ghost:${g.id}`,
          x: g.x,
          y: g.y,
          w: cell,
          h: cell,
          shape: 'cells',
          alpha,
          interactive: false,
          cells: [
            {
              offsetX: 0,
              w: cell,
              h: cell,
              radius: 7,
              fill: theme.NODE_VAL_BG,
              stroke: g.border !== false ? theme.RED : null,
              lineWidth: g.border !== false ? 2.5 : 0,
              text: str,
              textColor: theme.VAL_TEXT,
              font: `700 ${fontSize}px "Segoe UI", Arial, sans-serif`,
              textOffsetY: 1
            }
          ]
        });
      }

      // 7. Shift move arrows
      for (const m of s.moves || []) {
        const from = (s.cells || []).find(c => c.i === m.from);
        const to = (s.cells || []).find(c => c.i === m.to);
        if (from && to) {
          connectors.push({
            id: `move:${m.from}->${m.to}`,
            route: 'straight',
            x1: from.x + center,
            y1: from.y + cell + 20,
            x2: to.x + center,
            y2: to.y + cell + 20,
            color: theme.RED,
            lineWidth: 3,
            head: VISUAL.arrowHeadLength
          });
        }
      }

      // 8. Temporary pointer boxes (`elements[idx]`)
      for (const p of s.ptrs || []) {
        const alpha = p.alpha !== undefined ? p.alpha : 1;
        const px = p.x + center;
        const py = p.y + center;
        pointers.push({
          id: `ptr:${p.id}`,
          label: p.label,
          labelPosition: 'top',
          labelOffsetX: center,
          labelOffsetY: -VISUAL.pointerLabelGap,
          labelBaseline: 'alphabetic',
          labelFont: '20px "Consolas", monospace',
          labelColor: theme.TEXT_DARK,
          x: p.x,
          y: p.y,
          w: cell,
          h: cell,
          fill: theme.NODE_PTR_BG,
          radius: 7,
          dotColor: theme.PTR_BLUE,
          dotR: VISUAL.dotRadius,
          alpha
        });

        const target = p.i != null ? (s.cells || []).find(c => c.i === p.i) : null;
        const tx = p.tipX ?? (target ? target.x + center : undefined);
        const ty = p.tipY ?? (target ? target.y - 25 : undefined);
        if (tx !== undefined && ty !== undefined) {
          connectors.push({
            id: `ptr:${p.id}:arrow`,
            route: 'straight',
            x1: px,
            y1: py,
            x2: tx,
            y2: ty,
            color: theme.PTR_BLUE,
            lineWidth: 3,
            head: VISUAL.arrowHeadLength,
            alpha
          });
        }
      }

      // 9. Flashes and crosses
      if (s.flashElements) {
        overlays.push({
          id: 'flash:struct:elements',
          kind: 'circleFlash',
          x: structLeft + center,
          y: structTop + center,
          r: VISUAL.structFlashRadius
        });
      }
      if (s.flashCapacity) {
        overlays.push({
          id: 'flash:struct:capacity',
          kind: 'circleFlash',
          x: structLeft + center,
          y: structTop + cell + center,
          r: VISUAL.structFlashRadius
        });
      }
      if (s.flashSize) {
        overlays.push({
          id: 'flash:struct:size',
          kind: 'circleFlash',
          x: structLeft + center,
          y: structTop + 2 * cell + center,
          r: VISUAL.structFlashRadius
        });
      }

      for (const i of s.flashCells || []) {
        const c = (s.cells || []).find(x => x.i === i);
        if (c) {
          overlays.push({
            id: `flash:cell:${c.id}`,
            kind: 'boxFlash',
            x: c.x,
            y: c.y,
            w: cell,
            h: cell
          });
        }
      }

      for (const id of s.flashCellIds || []) {
        const c = (s.cells || []).find(x => x.id === id);
        if (c) {
          overlays.push({
            id: `flash:cellId:${c.id}`,
            kind: 'boxFlash',
            x: c.x,
            y: c.y,
            w: cell,
            h: cell
          });
        }
      }

      for (const i of s.crossCells || []) {
        const c = (s.cells || []).find(x => x.i === i);
        if (c) {
          overlays.push({
            id: `cross:cell:${c.id}`,
            kind: 'cross',
            x: c.x,
            y: c.y,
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
        animated: hasActiveFlash(s),
        bounds: (b ? snapB.resolved.bounds : snapA.resolved.bounds) || domain.CArrayListLayout.getBounds(null)
      };
    }
  };

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = CArrayListSceneCompiler;
  domain.CArrayListSceneCompiler = CArrayListSceneCompiler;
})(globalThis);
