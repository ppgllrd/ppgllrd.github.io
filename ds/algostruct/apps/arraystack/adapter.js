(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraystack = (domains.arraystack = domains.arraystack || {});

  const ArrayStackSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return arraystack.ArrayStackLayout.getBounds(null);
    },

    buildScene(ctx) {
      const V = arraystack.ARRAYSTACK_VISUAL;
      const S = core.VISUAL_STANDARD;
      const { mixArrayStates } = core.arrayCommon;
      const { snapA, snapB, t, rawMorphProgress, theme, hoveredRecordId } = ctx;

      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const hasInlineArrow = (cell, snap) => {
        if (!cell) return false;
        const active = cell.active !== undefined ? cell.active : cell.i < (snap?.size ?? 0);
        return active && cell.v !== null && cell.v !== undefined;
      };
      const s = metaA && metaB
        ? mixArrayStates(metaA, metaB, t, rawMorphProgress, S.cell, S.objectGap, {
            structOrigin: { x: V.structLeftX + S.cellCenter, y: V.structTopY + S.cellCenter },
            hasInlineArrow
          })
        : metaA ?? null;

      if (!s) return null;

      let arrayTarget = null;
      if (s.arrayPointer !== false || (s.arrayPtrTipX !== undefined && s.arrayPtrTipY !== undefined)) {
        let firstCell = s.arrayPointerId !== undefined
          ? (s.cells || []).find(c => c.id === s.arrayPointerId)
          : null;
        if (!firstCell) firstCell = (s.cells || [])[0];
        if (firstCell || (s.arrayPtrTipX !== undefined && s.arrayPtrTipY !== undefined)) {
          arrayTarget = {
            x: s.arrayPtrTipX ?? firstCell.x,
            y: s.arrayPtrTipY ?? (firstCell.y + S.cellCenter)
          };
        }
      }

      const greenRefs = new Set(s.greenReferenceCells || []);
      const variables = (s.ptrs || []).map(p => {
        const target = p.i != null ? (s.cells || []).find(c => c.i === p.i) : null;
        const tx = p.tipX ?? (target ? target.x + S.cellCenter : undefined);
        const ty = p.tipY ?? (target ? target.y : undefined);
        return {
          id: `ptr:${p.id}`,
          arrowId: `ptr:${p.id}:arrow`,
          kind: 'pointer',
          label: p.label,
          labelPosition: 'top',
          x: p.x,
          y: p.y,
          target: tx !== undefined && ty !== undefined ? { x: tx, y: ty } : null,
          alpha: p.alpha ?? 1
        };
      });

      const labels = (s.labels || []).map(l => ({
        text: l.text,
        x: l.x,
        y: l.y,
        colorKey: l.color || 'dark',
        align: l.align || 'center',
        baseline: l.baseline || 'alphabetic'
      }));

      const sizeNum = s.size ?? 0;
      const allCells = s.cells || [];
      const activeCells =
        s.arrayPointerId === 'new0' && allCells.some(x => String(x.id).startsWith('new'))
          ? allCells.filter(x => String(x.id).startsWith('new'))
          : allCells;
      const topCell = sizeNum > 0 ? activeCells.find(x => x.i === sizeNum - 1) : null;
      if (topCell) {
        labels.push({
          id: 'label:top',
          text: sizeNum > 1 ? 'top' : 'top/bottom',
          x: topCell.x + S.cellCenter,
          y: topCell.y + S.cell + S.objectGap + S.cell + 24,
          font: S.fonts.roleLabel,
          color: theme.TEXT_DARK,
          align: 'center',
          baseline: 'alphabetic'
        });
      }
      if (sizeNum >= 2) {
        const bottomCell = activeCells.find(x => x.i === 0);
        if (bottomCell) {
          labels.push({
            id: 'label:bottom',
            text: 'bottom',
            x: bottomCell.x + S.cellCenter,
            y: bottomCell.y + S.cell + S.objectGap + S.cell + 24,
            font: S.fonts.roleLabel,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'alphabetic'
          });
        }
      }

      return {
        bounds: arraystack.ArrayStackLayout.getBounds(s),
        structs: [
          {
            x: V.structLeftX,
            y: V.structTopY,
            header: {
              id: 'ptr:stack',
              arrowId: 'ptr:stack:arrow',
              label: 'stack',
              isGreen: Boolean(s.greenStack)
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
                key: 'size',
                label: 'size',
                kind: 'val',
                value: s.size ?? 0,
                flash: Boolean(s.flashSize)
              }
            ]
          }
        ],
        objectArrays: [
          {
            inlineArrowSuffix: 'arrow',
            ghostAlphaFactor: 0.82,
            cellLabelOffsetY: -40,
            flashCellsAsCircle: true,
            flashCellIdsExpanded: true,
            crossValueOnly: true,
            hoveredRecordId,
            cells: s.cells || [],
            ghosts: s.ghosts || [],
            cellLabels: s.cellLabels || [],
            flashCells: s.flashCells || [],
            flashValueCells: s.flashValueCells || [],
            flashCellIds: s.flashCellIds || [],
            crossCells: s.crossCells || [],
            resolveCell(cell, isHovered) {
              const active = cell.active !== undefined ? cell.active : cell.i < (s.size ?? 0);
              const isNull = cell.v === null || cell.v === undefined;
              const hasReferencedValue = active && !isNull;
              const hasUnreachableValue = cell.garbageV !== undefined;
              const displayedValue = hasReferencedValue ? cell.v : cell.garbageV;
              const isGreenRef = greenRefs.has(cell.i);
              const refCol = isGreenRef ? theme.GREEN : theme.PTR_BLUE;
              const refLw = isGreenRef ? S.stroke.highlightWidth : S.stroke.normalWidth;
              const canInteract =
                (hasReferencedValue || hasUnreachableValue) &&
                !String(cell.id).startsWith('old') &&
                !String(cell.id).startsWith('new');
              return {
                hasReferencedValue,
                hasUnreachableValue,
                displayedValue,
                dotColor: refCol,
                arrowColor: refCol,
                arrowWidth: refLw,
                drawInlineArrow: hasReferencedValue,
                canInteract,
                ringColor: isHovered && canInteract ? refCol : null,
                payload: { i: cell.i, v: hasReferencedValue ? cell.v : hasUnreachableValue ? displayedValue : null },
                tooltip: canInteract
                  ? {
                      text: `elements[${cell.i}] = ${displayedValue} (click to copy)`,
                      color: theme.PTR_BLUE,
                      anchorY: cell.y - 22
                    }
                  : null
              };
            }
          }
        ],
        variables,
        labels,
        extraOverlays: s.crossOldArray
          ? [core.arrayCommon.buildOldArrayCrossOverlay(s.cells, S.cell, core.visualPrimitives)].filter(Boolean)
          : []
      };
    }
  });

  arraystack.ArrayStackSceneCompiler = ArrayStackSceneCompiler;
})(globalThis);
