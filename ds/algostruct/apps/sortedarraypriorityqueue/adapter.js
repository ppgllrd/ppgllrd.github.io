(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sapq = (domains.sortedarraypriorityqueue = domains.sortedarraypriorityqueue || {});

  const SortedArrayPriorityQueueSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return sapq.SortedArrayPriorityQueueLayout.getBounds(null);
    },

    buildScene(ctx, semantic) {
      const V = sapq.SORTEDARRAYPRIORITYQUEUE_VISUAL;
      const S = core.VISUAL_STANDARD;
      const { mixArrayStates } = core.arrayCommon;
      const { snapA, snapB, t, rawMorphProgress, theme, hoveredRecordId } = ctx;

      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const hasInlineArrow = (cell, snap) => {
        if (!cell) return false;
        if ((snap?.hideObjectIds || []).includes(cell.id)) return false;
        if ((snap?.hideObjectIndices || []).includes(cell.i)) return false;
        const isNull = cell.v === null || cell.v === undefined;
        const active = cell.active !== undefined ? cell.active : !isNull;
        return active && !isNull;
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

      const hiddenObjectIds = new Set(s.hideObjectIds || []);
      const hiddenObjectIndices = new Set(s.hideObjectIndices || []);
      const redRefs = new Set(s.redReferenceCells || []);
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

      const activeCells =
        s.arrayPointerId === 'old0'
          ? (s.cells || []).filter(c => String(c.id).startsWith('old'))
          : (s.cells || []).some(c => String(c.id).startsWith('new'))
            ? (s.cells || []).filter(c => !String(c.id).startsWith('old'))
            : s.cells || [];

      const sz = s.size ?? 0;
      const lastCell = sz > 0 ? activeCells.find(x => x.i === 0) : null;
      const firstCell = sz > 0 ? activeCells.find(x => x.i === sz - 1) : null;

      if (sz === 1 && firstCell) {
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
      } else if (sz > 1) {
        if (lastCell) {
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
        if (firstCell) {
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
      }

      const spec = {
        bounds: sapq.SortedArrayPriorityQueueLayout.getBounds(s),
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
                key: 'size',
                label: 'size',
                kind: 'val',
                value: sz,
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
            objBoxes: s.objBoxes || [],
            refArrows: s.refArrows || [],
            cellLabels: s.cellLabels || [],
            flashRefDots: s.flashRefDots || [],
            flashObjects: s.flashObjects || [],
            flashCells: s.flashCells || [],
            flashValueCells: s.flashValueCells || [],
            flashCellIds: s.flashCellIds || [],
            crossCells: s.crossCells || [],
            refArrowColorFn(r) {
              return redRefs.has(r.from) ? theme.RED : greenRefs.has(r.from) ? theme.GREEN : theme.PTR_BLUE;
            },
            resolveCell(cell, isHovered) {
              const isHidden = hiddenObjectIds.has(cell.id) || hiddenObjectIndices.has(cell.i);
              const isNull = cell.v === null || cell.v === undefined;
              const active = cell.active !== undefined ? cell.active : !isNull;
              const hasReferencedValue = active && !isNull && !isHidden;
              const hasUnreachableValue = cell.garbageV !== undefined && !hasReferencedValue;
              const displayedValue = hasReferencedValue ? cell.v : cell.garbageV;
              const isRedRef = redRefs.has(cell.i);
              const isGreenRef = greenRefs.has(cell.i);
              const refCol = isRedRef ? theme.RED : isGreenRef ? theme.GREEN : theme.PTR_BLUE;
              const refLw = isRedRef || isGreenRef ? S.stroke.highlightWidth : S.stroke.normalWidth;
              const isRealloc = String(cell.id).startsWith('old') || String(cell.id).startsWith('new');
              const canInteract = (hasReferencedValue || hasUnreachableValue) && !isRealloc;
              return {
                hasReferencedValue,
                hasUnreachableValue,
                displayedValue,
                fill: cell.range ? theme.WARM_CELL_BG : theme.NODE_PTR_BG,
                dotColor: refCol,
                arrowColor: refCol,
                arrowWidth: refLw,
                drawInlineArrow: hasReferencedValue,
                canInteract,
                ringColor: isHovered && canInteract ? refCol : null,
                payload: {
                  i: cell.i,
                  v: hasReferencedValue ? cell.v : hasUnreachableValue ? displayedValue : null
                },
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

      const built = semantic.compileDeclarativeSpec(theme, spec);
      const clearHighlights = rawMorphProgress !== undefined && rawMorphProgress > 0.02 && rawMorphProgress < 0.98;
      appendSearchPills(theme, built, {
        cellCenter: S.cellCenter,
        tipY: V.arrayTopY - 30,
        size: sz,
        searchBoxes: s.searchBoxes || [],
        flashPill: clearHighlights ? null : s.flashSearchPill || null
      });
      if (s.searchCompare) {
        appendSearchCallout(theme, built, s.searchCompare, {
          cell: S.cell,
          objGap: S.objectGap,
          cells: s.cells || [],
          arrayLeftX: V.arrayLeftX,
          arrayTopY: V.arrayTopY,
          cellPitch: S.arrayPitch
        });
      }
      if (!built.animated && semantic.hasAnimatedOverlays(built.overlays)) {
        built.animated = true;
      }
      return built;
    }
  });

  function appendSearchPills(theme, built, spec = {}) {
    const vp = core.visualPrimitives;
    const std = core.VISUAL_STANDARD;
    const cellCenter = spec.cellCenter ?? std.cellCenter;
    const tipY = spec.tipY ?? 0;
    for (const p of spec.searchBoxes || []) {
      const pAlpha = p.alpha ?? 1;
      const labelText = `${p.label}=${p.i}`;
      const pillW = Math.max(50, Math.ceil(labelText.length * 7.6 + 14));
      const pillH = 24;
      const cx = p.x + cellCenter;
      const pillX = cx - pillW / 2;
      const col = vp.resolveSemanticColor(p.colorKey || 'blue', theme);
      const fill = vp.resolveSemanticColor(p.fillKey || 'cyanBg', theme);
      const outOfBounds = p.i < 0 || p.i >= (spec.size ?? 0);

      if (p.hasArrow) {
        built.connectors.push(
          vp.pointerArrow({
            id: `sb:${p.id}:arrow`,
            x1: cx,
            y1: p.y + pillH,
            x2: cx,
            y2: tipY,
            color: col,
            lineWidth: 2.5,
            head: 9,
            dashed: outOfBounds,
            alpha: pAlpha * (outOfBounds ? 0.7 : 1)
          })
        );
      }

      built.records.push(
        vp.standaloneValueBox(theme, {
          id: `sb:${p.id}`,
          x: pillX,
          y: p.y,
          w: pillW,
          h: pillH,
          radius: 6,
          fill,
          stroke: col,
          lineWidth: 2,
          value: labelText,
          textColor: theme.TEXT_DARK,
          font: std.fonts.searchPill,
          alpha: pAlpha * (outOfBounds ? 0.82 : 1)
        })
      );

      if (spec.flashPill === p.label) {
        built.overlays.push(
          vp.flashOverlay('boxFlash', {
            id: `flash:searchBox:${p.label}`,
            x: pillX - 2,
            y: p.y - 2,
            w: pillW + 4,
            h: 28
          })
        );
      }
    }
  }

  function appendSearchCallout(theme, built, cmp, geom = {}) {
    if (!cmp) return;
    const vp = core.visualPrimitives;
    const std = core.VISUAL_STANDARD;
    const cell = geom.cell ?? std.cell;
    const objGap = geom.objGap ?? std.objectGap;
    const targetCell = (geom.cells || []).find(c => c.i === cmp.i);
    const cx = (targetCell ? targetCell.x : (geom.arrayLeftX ?? 350) + cmp.i * (geom.cellPitch ?? std.arrayPitch)) + cell / 2;
    const topY = (targetCell ? targetCell.y : (geom.arrayTopY ?? 170)) + cell + objGap + cell + 34;
    const fill = cmp.kind === 'match' ? theme.NODE_VAL_BG : theme.PILL_BG;
    const stroke =
      cmp.kind === 'match'
        ? theme.POSITIVE_LABEL
        : cmp.kind === 'check'
          ? theme.PTR_BLUE
          : theme.DANGLING;
    const textColor = cmp.kind === 'check' ? theme.PTR_BLUE : theme.TEXT_DARK;

    built.overlays.push(
      vp.flashOverlay('callout', {
        id: 'search:compare',
        cx,
        topY,
        text: cmp.text,
        fill,
        stroke,
        textColor,
        font: std.fonts.callout
      })
    );
  }

  sapq.SortedArrayPriorityQueueSceneCompiler = SortedArrayPriorityQueueSceneCompiler;
})(globalThis);
