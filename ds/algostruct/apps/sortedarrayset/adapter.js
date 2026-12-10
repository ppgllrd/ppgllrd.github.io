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

    buildScene(ctx, semantic) {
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

      const spec = {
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
        finders,
        customShapes,
        iterators: (s.iterators || []).map(it => ({
          mode: 'index',
          iterator: it,
          alpha: it.alpha ?? 1
        }))
      };

      const extraOverlays = [];
      if (s.crossOldArray) {
        const crossOv = core.arrayCommon.buildOldArrayCrossOverlay(s.cells, S.cell, core.visualPrimitives);
        if (crossOv) extraOverlays.push(crossOv);
      }

      const built = semantic.compileDeclarativeSpec(theme, { ...spec, extraOverlays });
      appendSearchPills(theme, built, {
        cellCenter: S.cellCenter,
        tipY: V.arrayTopY - 30,
        size: s.size ?? 0,
        searchBoxes: s.searchBoxes || [],
        flashPill: s.flashFinder === 'left' || s.flashFinder === 'right' || s.flashFinder === 'mid' ? s.flashFinder : null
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
    const cx = (targetCell ? targetCell.x : (geom.arrayLeftX ?? 325) + cmp.i * (geom.cellPitch ?? std.arrayPitch)) + cell / 2;
    const topY = (targetCell ? targetCell.y : (geom.arrayTopY ?? 160)) + cell + objGap + cell + 14;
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

  sortedarrayset.SortedArraySetSceneCompiler = SortedArraySetSceneCompiler;
})(globalThis);
