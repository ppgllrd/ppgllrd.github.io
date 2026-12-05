(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sortedarrayset = (domains.sortedarrayset = domains.sortedarrayset || {});

  const SortedArraySetSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return sortedarrayset.SortedArraySetLayout.getBounds(null);
    },

    buildScene(ctx) {
      const V = sortedarrayset.SORTEDARRAYSET_VISUAL;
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

      const structs = [];
      if (!s.skipStruct) {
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

        structs.push({
          x: V.structLeftX,
          y: V.structTopY,
          header: {
            id: 'ptr:set',
            arrowId: 'ptr:set:arrow',
            label: 'set',
            isRed: Boolean(s.redSet),
            isGreen: Boolean(s.greenSet)
          },
          fields: [
            {
              key: 'elements',
              label: 'elements',
              kind: 'ptr',
              isRed: Boolean(s.redArrayPointer),
              isGreen: Boolean(s.greenArrayPointer),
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
        });
      }

      const hiddenObjectIds = new Set(s.hideObjectIds || []);
      const hiddenObjectIndices = new Set(s.hideObjectIndices || []);
      const redRefs = new Set(s.redReferenceCells || []);
      const greenRefs = new Set(s.greenReferenceCells || []);
      const redObjArrows = new Set(s.redObjectArrows || []);
      const greenObjArrows = new Set(s.greenObjectArrows || []);

      const finders = [];
      if (s.finder) {
        const f = s.finder;
        finders.push({
          prefix: 'finder',
          headerId: 'ptr:finder',
          headerArrowId: 'ptr:finder:arrow',
          x: f.x,
          y: f.y,
          alpha: f.alpha ?? 1,
          cross: Boolean(s.crossFinder),
          crossId: 'finder:cross',
          crossX: f.x,
          crossY: f.y,
          crossW: S.struct.cellW,
          crossH: 2 * S.struct.rowHeight,
          fields: [
            {
              key: 'found',
              label: 'found',
              kind: 'val',
              value: f.found == null ? '?' : String(f.found),
              valueType: 'boolean',
              fill: theme.NODE_VAL_BG,
              uninitialized: f.found == null,
              flash: s.flashFinder === 'found',
              flashId: 'flash:finder:found',
              flashY: f.y + S.cellCenter
            },
            {
              key: 'index',
              label: 'index',
              kind: 'val',
              value: f.index == null ? '?' : String(f.index),
              valueType: 'int',
              fill: theme.NODE_VAL_BG,
              uninitialized: f.index == null,
              flash: s.flashFinder === 'index',
              flashId: 'flash:finder:index',
              flashY: f.y + S.struct.rowStep + S.cellCenter
            }
          ]
        });
      }

      const customShapes = (s.customObjects || []).map(o => ({
        ...o,
        id: `co:${o.id}`
      }));

      return {
        bounds: sortedarrayset.SortedArraySetLayout.getBounds(s),
        structs,
        labels: (s.labels || []).map(l => ({
          text: l.text,
          x: l.x,
          y: l.y,
          colorKey: l.color || 'dark',
          align: l.align || 'center',
          baseline: l.baseline || 'alphabetic'
        })),
        objectArrays: [
          {
            showGhostDots: true,
            hoveredRecordId,
            cells: s.cells || [],
            ghosts: s.ghosts || [],
            objBoxes: s.objBoxes || [],
            refArrows: s.refArrows || [],
            flashRefDots: s.flashRefDots || [],
            flashObjects: s.flashObjects || [],
            flashCells: s.flashCells || [],
            crossObjectIds: s.crossObjectIds || [],
            refArrowColorFn(r) {
              return redRefs.has(r.from) ? theme.RED : greenRefs.has(r.from) ? theme.GREEN : theme.PTR_BLUE;
            },
            resolveCell(c, isHovered) {
              const hasVisibleValue = c.v !== '?' && !hiddenObjectIds.has(c.id) && !hiddenObjectIndices.has(c.i);
              const baseRefColor = redRefs.has(c.i) ? theme.RED : greenRefs.has(c.i) ? theme.GREEN : theme.PTR_BLUE;
              const arrowColor =
                redObjArrows.has(c.i) || redRefs.has(c.i)
                  ? theme.RED
                  : greenObjArrows.has(c.i) || greenRefs.has(c.i)
                    ? theme.GREEN
                    : theme.PTR_BLUE;
              const arrowWidth = arrowColor === theme.PTR_BLUE ? S.stroke.normalWidth : S.stroke.highlightWidth;
              const isRealloc = String(c.id).startsWith('old') || String(c.id).startsWith('new');
              const canInteract = !s.skipStruct && !isRealloc && c.v !== '?' && hasVisibleValue;
              return {
                hasReferencedValue: hasVisibleValue,
                hasUnreachableValue: false,
                displayedValue: c.v,
                fill: c.range ? theme.WARM_CELL_BG : theme.NODE_PTR_BG,
                dotColor: hasVisibleValue ? arrowColor : baseRefColor,
                arrowColor,
                arrowWidth,
                drawInlineArrow: hasVisibleValue,
                canInteract,
                ringColor: isHovered && canInteract ? theme.RING_FOCUS : null,
                payload: { i: c.i, v: c.v, id: c.id },
                tooltip: canInteract
                  ? {
                      text: `elements[${c.i}] -> ${c.v} (click to copy)`,
                      color: theme.PTR_BLUE,
                      anchorY: c.y - 26
                    }
                  : null
              };
            }
          }
        ],
        searchPills: [
          {
            tipY: V.arrayTopY - 30,
            size: s.size ?? 0,
            searchBoxes: s.searchBoxes || [],
            flashPill: s.flashFinder === 'left' || s.flashFinder === 'right' || s.flashFinder === 'mid' ? s.flashFinder : null
          }
        ],
        searchCompare: s.searchCompare
          ? {
              cmp: s.searchCompare,
              geom: {
                cells: s.cells || [],
                arrayLeftX: V.arrayLeftX,
                arrayTopY: V.arrayTopY,
                cellPitch: S.arrayPitch
              }
            }
          : null,
        finders,
        customShapes,
        iterators: (s.iterators || []).map(it => ({
          mode: 'index',
          iterator: it,
          alpha: it.alpha ?? 1
        }))
      };
    }
  });

  sortedarrayset.SortedArraySetSceneCompiler = SortedArraySetSceneCompiler;
})(globalThis);
