(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.carraylist = domains.carraylist || {});
  const { VISUAL } = domain;

  function getArrayTarget(s, cells) {
    if (s.arrayPointer === false) return null;
    let c = s.arrayPointerId !== undefined
      ? (cells || []).find(x => x.id === s.arrayPointerId)
      : null;
    if (!c) c = (cells || [])[0];
    return c ? { x: c.x, y: c.y + core.VISUAL_STANDARD.cellCenter } : null;
  }

  function interp(A, B, t, semantic) {
    const std = core.VISUAL_STANDARD;
    const center = std.cellCenter;
    const structDot = { x: VISUAL.structLeftX + center, y: VISUAL.structTopY + center };
    const interpTip = semantic.interpolatePointerTarget(
      getArrayTarget(A, A.cells),
      getArrayTarget(B, B.cells),
      structDot,
      structDot,
      t
    );
    const arrayPtrTip = interpTip ? { arrayPtrTipX: interpTip.x, arrayPtrTipY: interpTip.y } : {};

    const cellsA = A.cells || [];
    const cellsB = B.cells || [];
    const mixedPtrs = semantic.interpolatePointerVars(
      A.ptrs,
      B.ptrs,
      t,
      (p, side) => {
        const list = side === 'a' ? cellsA : cellsB;
        const target = p.i != null ? list.find(c => c.i === p.i) : null;
        return target ? { x: target.x + center, y: target.y - 25 } : null;
      },
      {
        keyField: 'id',
        isExplicitNull: p => p.i == null
      }
    );

    const depOpts = { keepDepartingUntil: 0.85, fadeDeparting: false };
    const clearHighlights = t > 0.02 && t < 0.98;
    const ref = t > 0.5 ? B : A;
    return {
      ...B,
      cells: semantic.mixEntities(A.cells, B.cells, t, ['x', 'y'], depOpts),
      ghosts: semantic.mixEntities(A.ghosts, B.ghosts, t, ['x', 'y'], depOpts),
      ptrs: mixedPtrs,
      crossOldArray: clearHighlights ? false : Boolean(ref.crossOldArray),
      ...arrayPtrTip
    };
  }

  function isCellActive(cell, s) {
    if ((s.staleCells || []).includes(cell.i)) return false;
    if (cell.active !== undefined) return cell.active;
    return cell.i < s.size || (s.greenCells || []).includes(cell.i);
  }

  const CArrayListSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return domain.CArrayListLayout.getBounds(null);
    },

    buildScene(ctx, semantic) {
      const S = core.VISUAL_STANDARD;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      if (!snapA) return null;

      const a = snapA.resolved.scene;
      const b = snapB?.resolved?.scene || null;
      const s = b ? interp(a, b, t, semantic) : a;

      let arrayTarget = null;
      if (s.arrayPointer !== false || (s.arrayPtrTipX !== undefined && s.arrayPtrTipY !== undefined)) {
        let firstCell = s.arrayPointerId !== undefined
          ? (s.cells || []).find(c => c.id === s.arrayPointerId) || null
          : null;
        if (!firstCell) firstCell = (s.cells || [])[0] || null;
        const tx = s.arrayPtrTipX ?? firstCell?.x;
        const ty = s.arrayPtrTipY ?? (firstCell ? firstCell.y + S.cellCenter : undefined);
        if (tx !== undefined && ty !== undefined) {
          arrayTarget = { x: tx, y: ty };
        }
      }

      const variables = (s.ptrs || []).map(p => {
        const target = p.i != null ? (s.cells || []).find(c => c.i === p.i) : null;
        const tx = p.tipX ?? (target ? target.x + S.cellCenter : undefined);
        const ty = p.tipY ?? (target ? target.y - 25 : undefined);
        return {
          id: `ptr:${p.id}`,
          arrowId: `ptr:${p.id}:arrow`,
          kind: 'pointer',
          label: p.label,
          labelPosition: 'top',
          x: p.x,
          y: p.y,
          target: tx !== undefined && ty !== undefined ? { x: tx, y: ty } : null,
          alpha: p.alpha !== undefined ? p.alpha : 1
        };
      });

      return {
        bounds: (b ? snapB.resolved.bounds : snapA.resolved.bounds) || domain.CArrayListLayout.getBounds(null),
        structs: [
          {
            x: VISUAL.structLeftX,
            y: VISUAL.structTopY,
            header: {
              id: 'ptr:p_list',
              arrowId: 'ptr:p_list:arrow',
              label: 'p_list',
              isGreen: Boolean(s.greenList)
            },
            fields: [
              {
                key: 'elements',
                label: 'elements',
                kind: 'ptr',
                isRed: Boolean(s.redElements),
                target: arrayTarget,
                flash: Boolean(s.flashElements)
              },
              {
                key: 'capacity',
                label: 'capacity',
                kind: 'val',
                value: s.capacity,
                isRed: Boolean(s.redCapacity),
                stroke: s.redCapacity ? theme.RED : undefined,
                lineWidth: s.redCapacity ? S.stroke.normalWidth : undefined,
                flash: Boolean(s.flashCapacity)
              },
              {
                key: 'size',
                label: 'size',
                kind: 'val',
                value: s.size,
                isRed: Boolean(s.redSize),
                stroke: s.redSize ? theme.RED : undefined,
                lineWidth: s.redSize ? S.stroke.normalWidth : undefined,
                flash: Boolean(s.flashSize)
              }
            ]
          }
        ],
        valueArrays: [
          {
            fontMode: 'compact',
            interactive: true,
            hoveredRecordId,
            cells: s.cells || [],
            ghosts: s.ghosts || [],
            moves: s.moves || [],
            moveArrowOffsetY: S.cell + 20,
            flashCells: s.flashCells || [],
            flashCellIds: s.flashCellIds || [],
            crossCells: s.crossCells || [],
            isCellActive: c => isCellActive(c, s),
            tooltipFn: (c, active) => ({
              text: `Index: ${c.i} | Value: ${c.v} | ${active ? 'Active element' : 'Unused (outside size)'}`,
              color: active ? theme.PTR_BLUE : theme.TEXT_MUTED,
              anchorY: c.y - 16
            })
          }
        ],
        variables,
        labels: (s.labels || []).map(l => ({
          text: l.text,
          x: l.x,
          y: l.y,
          colorKey: l.colorKey,
          color: l.colorKey ? theme[l.colorKey] : (l.color || theme.TEXT_DARK),
          align: l.align || 'center',
          baseline: l.baseline || 'alphabetic'
        })),
        extraOverlays: (() => {
          if (!s.crossOldArray) return [];
          const oldCells = (s.cells || []).filter(c => String(c.id).startsWith('old'));
          if (!oldCells.length) return [];
          const minX = Math.min(...oldCells.map(c => c.x));
          const minY = Math.min(...oldCells.map(c => c.y));
          const maxX = Math.max(...oldCells.map(c => c.x + S.cell));
          return [
            core.visualPrimitives.flashOverlay('cross', {
              id: 'cross:oldArray',
              x: minX,
              y: minY,
              w: maxX - minX,
              h: S.cell
            })
          ];
        })()
      };
    }
  });

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = CArrayListSceneCompiler;
  domain.CArrayListSceneCompiler = CArrayListSceneCompiler;
})(globalThis);
