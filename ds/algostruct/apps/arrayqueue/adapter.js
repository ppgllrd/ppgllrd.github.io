(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arrayqueue = (domains.arrayqueue = domains.arrayqueue || {});

  const ArrayQueueSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return arrayqueue.ArrayQueueLayout.getBounds(null);
    },

    buildScene(ctx) {
      const V = arrayqueue.ARRAYQUEUE_VISUAL;
      const S = core.VISUAL_STANDARD;
      const { mixArrayStates } = core.arrayCommon;
      const vp = core.visualPrimitives;
      const { snapA, snapB, t, rawMorphProgress, theme, hoveredRecordId } = ctx;

      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const hasInlineArrow = (cell, snap) => {
        if (!cell) return false;
        const active = cell.active !== undefined ? cell.active : arrayqueue.isActiveIndex(cell.i, snap);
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
      const extraConnectors = [];

      if ((s.size ?? 0) > 1 && s.first > s.last && s.arrayPointerId !== 'new0') {
        const allCells = s.cells || [];
        let wrapCells = allCells;
        if (s.arrayPointerId === 'old0') {
          wrapCells = allCells.filter(c => String(c.id).startsWith('old'));
        } else if (allCells.some(c => String(c.id).startsWith('new'))) {
          wrapCells = allCells.filter(c => !String(c.id).startsWith('old'));
        }
        if (!wrapCells.length) wrapCells = allCells;

        const leftCell = wrapCells.find(c => c.i === 0);
        const rightCell = wrapCells.find(c => c.i === (s.capacity ?? 0) - 1) || wrapCells[wrapCells.length - 1];
        if (leftCell && rightCell) {
          const w = S.cell;
          const valueY = rightCell.y + w + S.objectGap;
          const cy = valueY + S.cellCenter;
          const bottom = valueY + w + 38;
          const startX = rightCell.x + w + 2;
          const turnR = rightCell.x + w + 24;
          const turnL = leftCell.x - 35;
          const endX = leftCell.x - 15;
          const endY = leftCell.y + w + S.objectGap + S.cellCenter;

          extraConnectors.push(
            vp.connector({
              id: 'queue:wrapArrow:poly',
              route: 'polyline',
              points: [
                { x: startX, y: cy },
                { x: turnR, y: cy },
                { x: turnR, y: bottom },
                { x: turnL, y: bottom },
                { x: turnL, y: endY },
                { x: endX, y: endY }
              ],
              color: theme.QUEUE_WRAP,
              lineWidth: S.stroke.normalWidth,
              lineCap: 'round',
              lineJoin: 'round',
              showHead: false
            }),
            vp.pointerArrow({
              id: 'queue:wrapArrow:head',
              x1: endX,
              y1: endY,
              x2: endX + 15,
              y2: endY,
              color: theme.QUEUE_WRAP,
              lineWidth: S.stroke.normalWidth,
              head: S.stroke.arrowHeadLength
            })
          );
        }
      }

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

      const activeCells =
        s.arrayPointerId === 'old0'
          ? (s.cells || []).filter(c => String(c.id).startsWith('old'))
          : (s.cells || []).some(c => String(c.id).startsWith('new'))
            ? (s.cells || []).filter(c => !String(c.id).startsWith('old'))
            : s.cells || [];
      const firstCell = activeCells.find(x => x.i === s.first);
      const lastCell = activeCells.find(x => x.i === s.last);

      if ((s.size ?? 0) > 0 && firstCell && lastCell && s.first === s.last) {
        labels.push({
          id: 'label:firstLast',
          text: 'first/last',
          x: firstCell.x + S.cellCenter,
          y: firstCell.y + S.cell + S.objectGap + S.cell + 24,
          font: S.fonts.roleLabel,
          color: theme.TEXT_DARK,
          align: 'center',
          baseline: 'alphabetic'
        });
      } else {
        if ((s.size ?? 0) > 0 && firstCell) {
          labels.push({
            id: 'label:first',
            text: 'first',
            x: firstCell.x + S.cellCenter,
            y: firstCell.y + S.cell + S.objectGap + S.cell + 24,
            font: S.fonts.roleLabel,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'alphabetic'
          });
        }
        if ((s.size ?? 0) > 0 && lastCell) {
          labels.push({
            id: 'label:last',
            text: 'last',
            x: lastCell.x + S.cellCenter,
            y: lastCell.y + S.cell + S.objectGap + S.cell + 24,
            font: S.fonts.roleLabel,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'alphabetic'
          });
        }
      }

      return {
        bounds: arrayqueue.ArrayQueueLayout.getBounds(s),
        structs: [
          {
            x: V.structLeftX,
            y: V.structTopY,
            header: {
              id: 'ptr:queue',
              arrowId: 'ptr:queue:arrow',
              label: 'queue',
              isGreen: Boolean(s.greenQueue)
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
                key: 'first',
                label: 'first',
                kind: 'val',
                value: s.first ?? 0,
                flash: Boolean(s.flashFirst)
              },
              {
                key: 'last',
                label: 'last',
                kind: 'val',
                value: s.last ?? 0,
                flash: Boolean(s.flashLast)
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
            cellLabelOffsetY: -44,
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
              const active = cell.active !== undefined ? cell.active : arrayqueue.isActiveIndex(cell.i, s);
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
        extraConnectors,
        extraOverlays: s.crossOldArray
          ? [core.arrayCommon.buildOldArrayCrossOverlay(s.cells, S.cell, core.visualPrimitives)].filter(Boolean)
          : []
      };
    }
  });

  arrayqueue.ArrayQueueSceneCompiler = ArrayQueueSceneCompiler;
})(globalThis);
