(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraylist = (domains.arraylist = domains.arraylist || {});

  const ArrayListSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return arraylist.ArrayListLayout.getBounds(null);
    },

    buildScene(ctx) {
      const V = arraylist.ARRAYLIST_VISUAL;
      const S = core.VISUAL_STANDARD;
      const { mixArrayStates } = core.arrayCommon;
      const { snapA, snapB, t, rawMorphProgress, theme, hoveredRecordId } = ctx;

      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const s = metaA && metaB
        ? mixArrayStates(metaA, metaB, t, rawMorphProgress, S.cell, S.objectGap, {
            structOrigin: { x: V.structLeftX + S.cellCenter, y: V.structTopY + S.cellCenter }
          })
        : metaA ?? null;

      if (!s) return null;

      let arrayTarget = null;
      if (s.arrayPointer !== false || (s.arrayPtrTipX !== undefined && s.arrayPtrTipY !== undefined)) {
        let firstCell = s.arrayPointerId !== undefined
          ? (s.cells || []).find(c => c.id === s.arrayPointerId)
          : null;
        if (!firstCell) firstCell = (s.cells || [])[0];
        const tx = s.arrayPtrTipX ?? firstCell?.x;
        const ty = s.arrayPtrTipY ?? (firstCell ? firstCell.y + S.cellCenter : undefined);
        if (tx !== undefined && ty !== undefined) {
          arrayTarget = { x: tx, y: ty };
        }
      }

      const hiddenObjectIds = new Set(s.hideObjectIds || []);
      const hiddenObjectIndices = new Set(s.hideObjectIndices || []);
      const greenObjectArrows = new Set(s.greenObjectArrows || []);
      const redObjectArrows = new Set(s.redObjectArrows || []);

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

      return {
        bounds: arraylist.ArrayListLayout.getBounds(s),
        structs: [
          {
            x: V.structLeftX,
            y: V.structTopY,
            header: {
              id: 'ptr:list',
              arrowId: 'ptr:list:arrow',
              label: 'list',
              isGreen: Boolean(s.greenList)
            },
            fields: [
              {
                key: 'elements',
                label: 'elements',
                kind: 'ptr',
                isRed: Boolean(s.redElements),
                isGreen: Boolean(s.greenElements),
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
            showGhostDots: true,
            moveArrowOffsetY: -35,
            hoveredRecordId,
            cells: s.cells || [],
            ghosts: s.ghosts || [],
            objBoxes: s.objBoxes || [],
            refArrows: s.refArrows || [],
            moves: s.moves || [],
            flashRefDots: s.flashRefDots || [],
            flashObjects: s.flashObjects || [],
            flashCells: s.flashCells || [],
            flashCellIds: s.flashCellIds || [],
            crossObjectIds: s.crossObjectIds || [],
            crossObjects: s.crossObjects || [],
            crossCells: s.crossCells || [],
            refArrowColorFn(r) {
              return redObjectArrows.has(r.from)
                ? theme.RED
                : greenObjectArrows.has(r.from)
                  ? theme.GREEN
                  : theme.PTR_BLUE;
            },
            resolveCell(c, isHovered) {
              const hasVisibleValue = c.v !== '?' && !hiddenObjectIds.has(c.id) && !hiddenObjectIndices.has(c.i);
              const refCol = redObjectArrows.has(c.i) ? theme.RED : greenObjectArrows.has(c.i) ? theme.GREEN : theme.PTR_BLUE;
              const refLw = greenObjectArrows.has(c.i) ? S.stroke.highlightWidth : S.stroke.normalWidth;
              const isDetachedRef = !hasVisibleValue && (s.refArrows || []).some(r => r.from === c.i);
              const canInteract = !String(c.id).startsWith('old') && !String(c.id).startsWith('new') && !isDetachedRef;
              return {
                hasReferencedValue: hasVisibleValue,
                hasUnreachableValue: false,
                displayedValue: c.v,
                dotColor: refCol,
                arrowColor: refCol,
                arrowWidth: refLw,
                drawInlineArrow: hasVisibleValue,
                canInteract,
                ringColor: isHovered ? refCol : null,
                payload: { i: c.i, v: c.v, id: c.id },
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
                      : null
              };
            }
          }
        ],
        variables,
        iterators: (s.iterators || []).map(it => ({
          mode: 'index',
          iterator: it,
          alpha: it.alpha ?? 1
        })),
        labels: (s.labels || []).map(l => ({
          text: l.text,
          x: l.x,
          y: l.y,
          colorKey: l.color || 'dark',
          align: l.align || 'center',
          baseline: l.baseline || 'alphabetic'
        })),
        extraOverlays: s.crossOldArray
          ? [core.arrayCommon.buildOldArrayCrossOverlay(s.cells, S.cell, core.visualPrimitives)].filter(Boolean)
          : []
      };
    }
  });

  arraylist.ArrayListSceneCompiler = ArrayListSceneCompiler;
})(globalThis);
