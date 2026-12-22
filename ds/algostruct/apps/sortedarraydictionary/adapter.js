(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedarraydictionary = domains.sortedarraydictionary || {});
  const { VISUAL } = domain;

  function refColor(theme, s, ref) {
    if ((s.redRefs || []).includes(ref)) return theme.RED;
    if ((s.greenRefs || []).includes(ref)) return theme.GREEN;
    return theme.PTR_BLUE;
  }

  function hasActiveFlash(s) {
    if (!s) return false;
    if (
      s.flashElements ||
      s.flashSize ||
      s.flashFinder ||
      s.crossFinder ||
      s.crossOldArray ||
      (s.flashSlots && s.flashSlots.length > 0) ||
      (s.flashNewSlots && s.flashNewSlots.length > 0) ||
      s.newEntryVar?.flash ||
      s.newEntryVar?.cross ||
      s.iterator?.flash ||
      s.iterator?.cross
    ) {
      return true;
    }
    return (s.entries || []).some(e => e.flashNew || e.flashKey || e.flashVal || e.flashValPtr || e.flashEntryCross);
  }

  function extractScene(snap) {
    if (!snap) return null;
    if (snap.resolved?.scene) return snap.resolved.scene;
    if (snap.meta) return snap.meta;
    return snap;
  }

  function valueStringFont(val) {
    const len = String(val ?? '').length;
    const family = core.VISUAL_STANDARD.fonts.valueFamily;
    if (len >= 9) return `700 13px ${family}`;
    if (len >= 7) return `700 15px ${family}`;
    if (len >= 5) return `700 18px ${family}`;
    return `700 20px ${family}`;
  }

  function interp(A, B, t) {
    const lerp = core.semanticScene.lerp;
    const fadeCutoff = 0.95;

    // Smooth entry interpolation (enter/exit/reposition)
    const mapA = new Map((A.entries || []).map(e => [e.id, e]));
    const mapB = new Map((B.entries || []).map(e => [e.id, e]));
    const entries = [];
    for (const eb of B.entries || []) {
      const ea = mapA.get(eb.id);
      if (ea) {
        entries.push({
          ...eb,
          x: lerp(ea.x, eb.x, t),
          y: lerp(ea.y, eb.y, t),
          alpha: 1
        });
      } else {
        entries.push({
          ...eb,
          alpha: Math.min(1, t / fadeCutoff)
        });
      }
    }
    if (t < fadeCutoff) {
      for (const ea of A.entries || []) {
        if (!mapB.has(ea.id)) {
          entries.push({
            ...ea,
            alpha: Math.max(0, 1 - t / fadeCutoff)
          });
        }
      }
    }

    // Smooth search pills interpolation
    const pillMapA = new Map((A.searchBoxes || []).map(p => [p.id, p]));
    const searchBoxes = (B.searchBoxes || []).map(pb => {
      const pa = pillMapA.get(pb.id);
      if (pa) {
        return {
          ...pb,
          x: lerp(pa.x, pb.x, t),
          y: lerp(pa.y, pb.y, t),
          alpha: 1
        };
      }
      return { ...pb, alpha: Math.min(1, t / fadeCutoff) };
    });

    // Finder fade in/out
    let finder = null;
    if (A.finder && B.finder) {
      finder = { ...B.finder, x: lerp(A.finder.x, B.finder.x, t), y: lerp(A.finder.y, B.finder.y, t), alpha: 1 };
    } else if (B.finder) {
      finder = { ...B.finder, alpha: Math.min(1, t / fadeCutoff) };
    } else if (A.finder && t < fadeCutoff) {
      finder = { ...A.finder, alpha: Math.max(0, 1 - t / fadeCutoff) };
    }

    // newEntryVar fade/move
    let newEntryVar = null;
    if (A.newEntryVar && B.newEntryVar) {
      newEntryVar = {
        ...B.newEntryVar,
        x: lerp(A.newEntryVar.x, B.newEntryVar.x, t),
        y: lerp(A.newEntryVar.y, B.newEntryVar.y, t),
        alpha: 1
      };
    } else if (B.newEntryVar) {
      newEntryVar = { ...B.newEntryVar, alpha: Math.min(1, t / fadeCutoff) };
    } else if (A.newEntryVar && t < fadeCutoff) {
      newEntryVar = { ...A.newEntryVar, alpha: Math.max(0, 1 - t / fadeCutoff) };
    }

    // iterator fade & smooth movement
    let iterator = null;
    if (A.iterator && B.iterator) {
      iterator = {
        ...B.iterator,
        x: lerp(A.iterator.x, B.iterator.x, t),
        y: lerp(A.iterator.y, B.iterator.y, t),
        alpha: 1
      };
    } else if (B.iterator) {
      iterator = { ...B.iterator, alpha: Math.min(1, t / fadeCutoff) };
    } else if (A.iterator && t < fadeCutoff) {
      iterator = { ...A.iterator, alpha: Math.max(0, 1 - t / fadeCutoff) };
    }

    // Smooth dict.elements arrow tip during reallocation switch
    const targetYFor = sc =>
      (sc.elementsTarget === 'new' && sc.newSlots ? sc.newArrayY ?? VISUAL.reallocNewArrayY : sc.arrayY ?? VISUAL.arrayY) +
      VISUAL.cell / 2;
    const elemTipY = lerp(targetYFor(A), targetYFor(B), t);

    return {
      ...B,
      entries,
      searchBoxes,
      finder,
      newEntryVar,
      iterator,
      elemTipY
    };
  }

  function appendSearchPills(theme, canvas, spec) {
    const vp = core.visualPrimitives;
    const std = core.VISUAL_STANDARD;
    const cellCenter = std.cellCenter;
    const tipY = spec.tipY;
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
        canvas.addConnector(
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
          }),
          { bucket: 'front' }
        );
      }

      canvas.addRecord(
        vp.standaloneValueBox(theme, {
          id: `sb:${p.id}`,
          x: pillX,
          y: p.y,
          w: pillW,
          h: pillH,
          radius: 6,
          fill,
          stroke: fill,
          lineWidth: 0,
          value: labelText,
          textColor: col,
          font: std.fonts.searchPill,
          alpha: pAlpha * (outOfBounds ? 0.82 : 1)
        }),
        { bucket: 'front' }
      );

      if (spec.flashPill === p.label) {
        canvas.addOverlay(
          vp.flashOverlay('boxFlash', {
            id: `flash:searchBox:${p.label}`,
            x: pillX - 2,
            y: p.y - 2,
            w: pillW + 4,
            h: pillH + 4
          })
        );
      }
    }
  }

  const SortedArrayDictSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    resolveEmptyBounds() {
      return domain.SortedArrayDictLayout.getBounds(null);
    },

    buildScene(ctx, semantic) {
      const S = semantic.STANDARD;
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      if (!snapA) return null;

      const a = extractScene(snapA);
      const b = snapB ? extractScene(snapB) : null;
      const s = b ? interp(a, b, t) : a;

      const c = VISUAL.cell;
      const pitch = VISUAL.cellPitch;
      const nw = VISUAL.nodeW;
      const gap = VISUAL.nodeGap;
      const entryMap = new Map((s.entries || []).map(e => [e.id, e]));
      const greenSlots = new Set(s.greenSlots || []);
      const redSlots = new Set(s.redSlots || []);
      const greenNewSlots = new Set(s.greenNewSlots || []);
      const redNewSlots = new Set(s.redNewSlots || []);
      const flashSlots = new Set(s.flashSlots || []);
      const flashNewSlots = new Set(s.flashNewSlots || []);

      const canvas = core.createSceneCanvas();

      // 1. Main `dict` struct (`elements`, `size` green, borderless)
      const arrayY = s.arrayY ?? VISUAL.arrayY;
      const newArrayY = s.newArrayY ?? VISUAL.reallocNewArrayY;
      const elemTipY =
        s.elemTipY ??
        ((s.elementsTarget === 'new' && s.newSlots ? newArrayY : arrayY) + S.cellCenter);

      vc.createStructPanel(theme, canvas, {
        prefix: 'dict',
        orderBucket: 'front',
        x: VISUAL.structX,
        y: VISUAL.structY,
        cellW: S.struct.cellW,
        cellH: S.struct.cellH,
        rowStep: S.struct.rowStep,
        rowHeight: S.struct.rowHeight,
        gap: S.struct.rowGap,
        arrowHead: S.stroke.arrowHeadLength,
        dotR: S.dotR,
        labelFont: S.fonts.structLabel,
        handleLabelFont: S.fonts.handleLabel,
        header: {
          id: 'dict:ref',
          arrowId: 'dict:refar',
          dotId: 'dict:refdot',
          renderAs: 'record',
          externalDot: true,
          label: 'dict',
          offsetX: S.struct.headerOffsetX,
          offsetY: S.struct.headerOffsetY,
          targetOffsetX: 0,
          targetOffsetY: S.struct.headerTargetOffsetY,
          alpha: 1
        },
        fields: [
          {
            key: 'elements',
            id: 'ptr:dict:elements',
            dotId: 'dict:elements:dot',
            arrowId: 'struct:elements:arrow',
            label: 'elements',
            kind: 'ptr',
            fill: theme.NODE_PTR_BG,
            externalDot: true,
            dotColor: refColor(theme, s, 'elements'),
            target: { x: VISUAL.arrayX, y: elemTipY },
            flash: Boolean(s.flashElements),
            flashId: 'fl:elements',
            flashX: VISUAL.structX + S.cellCenter,
            flashY: VISUAL.structY + S.cellCenter
          },
          {
            key: 'size',
            id: 'val:dict:size',
            label: 'size',
            kind: 'val',
            fill: theme.NODE_VAL_BG,
            textColor: theme.VAL_TEXT,
            value: s.size ?? 0,
            valueType: 'int',
            baseFontSize: 30,
            fontMode: 'ratio',
            flash: Boolean(s.flashSize),
            flashId: 'fl:size',
            flashX: VISUAL.structX + S.cellCenter,
            flashY: VISUAL.structY + S.struct.rowStep + S.cellCenter
          }
        ]
      });

      // Helper to render a contiguous pointer array row
      const renderPointerArray = (slots, rowY, prefix, gSet, rSet, fSet, showIndicesAbove, drawEntryArrows) => {
        for (const sl of slots || []) {
          const sx = VISUAL.arrayX + sl.i * pitch;
          const hasEntry = sl.entryId != null && entryMap.has(sl.entryId);
          const targetEntry = hasEntry ? entryMap.get(sl.entryId) : null;
          const cellId = `${prefix}:c${sl.i}`;
          const isHovered =
            hoveredRecordId === cellId ||
            (targetEntry &&
              (hoveredRecordId === `entry:${targetEntry.id}` ||
                hoveredRecordId === `box:key:${targetEntry.id}` ||
                hoveredRecordId === `box:val:${targetEntry.id}`));

          const arrowCol = rSet.has(sl.i)
            ? theme.RED
            : gSet.has(sl.i)
              ? theme.GREEN
              : theme.PTR_BLUE;
          const cellFill = sl.inRange
            ? theme.WARM_CELL_BG
            : theme.STRUCT_ELEM_PTR_BG;

          const payload = targetEntry
            ? { i: sl.i, key: targetEntry.key, value: targetEntry.val, val: targetEntry.val }
            : null;
          const tooltip = targetEntry
            ? {
                text: `elements[${sl.i}] → Entry(${targetEntry.key}, ${targetEntry.val}) (click to select)`,
                color: theme.PTR_BLUE,
                anchorY: rowY - 24
              }
            : null;

          canvas.addRecord(
            vp.recordBox({
              id: cellId,
              entityId: cellId,
              x: sx,
              y: rowY,
              w: c,
              h: c,
              interactive: Boolean(targetEntry),
              payload,
              tooltip,
              ringColor: isHovered ? theme.RING_FOCUS : undefined,
              ringPadding: 1,
              ringRadius: S.radius + 1,
              cells: [
                vp.rectCell({
                  offsetX: 0,
                  w: c,
                  h: c,
                  radius: S.radius,
                  fill: cellFill
                })
              ]
            }),
            { bucket: 'front' }
          );

          // Index label above (or below for new reallocation array)
          canvas.addOverlay({
            kind: 'textLabel',
            id: `${cellId}:idx`,
            x: sx + c / 2,
            y: showIndicesAbove ? rowY - 12 : rowY - 10,
            text: String(sl.i),
            align: 'center',
            baseline: 'alphabetic',
            font: S.fonts.indexLabel,
            color: theme.TEXT_DARK
          });

          const dotX = sx + S.cellCenter;
          const dotY = rowY + S.cellCenter;
          if (drawEntryArrows && targetEntry) {
            const exitY = rowY + c + 12;
            canvas.addConnector(
              vp.pointerArrow({
                id: `${cellId}:arrow`,
                route: 'verticalExitArrow',
                x1: dotX,
                y1: dotY,
                x2: targetEntry.x + nw / 2,
                y2: targetEntry.y,
                exitY,
                useVerticalExit: targetEntry.y > exitY + 12,
                bend: 10,
                color: arrowCol,
                lineWidth: arrowCol !== theme.PTR_BLUE ? S.stroke.highlightWidth : S.stroke.normalWidth,
                head: 12,
                alpha: targetEntry.alpha ?? 1
              }),
              { bucket: 'front' }
            );
          }

          // Pointer dot (present for both active references and null slots)
          canvas.addDot(
            {
              id: `${cellId}:dot`,
              x: dotX,
              y: dotY,
              r: S.dotR,
              color: arrowCol,
              alpha: 1
            },
            { bucket: 'front' }
          );

          if (fSet.has(sl.i)) {
            canvas.addOverlay(
              vp.flashOverlay('circleFlash', {
                id: `fl:${cellId}`,
                x: dotX,
                y: dotY,
                r: S.flashRadius
              })
            );
          }
        }
      };

      const isRealloc = Boolean(s.newSlots && s.newSlots.length > 0);
      renderPointerArray(
        s.slots,
        arrayY,
        'arr',
        greenSlots,
        redSlots,
        flashSlots,
        true,
        !isRealloc || s.elementsTarget !== 'new'
      );

      if (isRealloc) {
        renderPointerArray(
          s.newSlots,
          newArrayY,
          'newarr',
          greenNewSlots,
          redNewSlots,
          flashNewSlots,
          false,
          true
        );
      }

      if (s.crossOldArray && s.slots && s.slots.length > 0) {
        const totalW = s.slots.length * pitch - (pitch - c);
        canvas.addOverlay(
          vp.flashOverlay('cross', {
            id: 'cross:oldArray',
            x: VISUAL.arrayX,
            y: arrayY,
            w: totalW,
            h: c
          })
        );
      }

      // 2. External 2-pointer Entry[keyPtr | valPtr] -> Key (green) & Value (amber, unquoted)
      for (const en of s.entries || []) {
        const alpha = en.alpha ?? 1;
        const keyX = en.x + VISUAL.keyOffsetX;
        const keyY = en.y + VISUAL.entryBoxOffsetY;
        const valX = en.x + VISUAL.valOffsetX;
        const valY = en.y + VISUAL.entryBoxOffsetY;
        const keyW = VISUAL.keyWidth;
        const valW = VISUAL.valWidth;

        const keyCol = refColor(theme, s, `key:${en.id}`);
        const valCol = refColor(theme, s, `val:${en.id}`);

        const entryRecId = `entry:${en.id}`;
        const keyRecId = `box:key:${en.id}`;
        const valRecId = `box:val:${en.id}`;
        const isHovered =
          hoveredRecordId === entryRecId ||
          hoveredRecordId === keyRecId ||
          hoveredRecordId === valRecId;

        const payload = { id: en.id, key: en.key, value: en.val, val: en.val };
        const tooltip = {
          text: `Entry(${en.key}, ${en.val}) (click to select)`,
          color: theme.PTR_BLUE,
          anchorY: en.y - 8
        };

        // Entry [keyPtr | valPtr] (borderless cyan pointer cells)
        canvas.addRecord(
          vp.recordBox({
            id: entryRecId,
            entityId: entryRecId,
            x: en.x,
            y: en.y,
            w: nw,
            h: c,
            alpha,
            interactive: true,
            payload,
            tooltip,
            ringColor: isHovered ? theme.RING_FOCUS : undefined,
            ringPadding: 1,
            ringRadius: S.radius + 1,
            cells: [
              vp.rectCell({ offsetX: 0, w: c, h: c, radius: S.radius, fill: theme.NODE_PTR_BG }),
              vp.rectCell({ offsetX: c + gap, w: c, h: c, radius: S.radius, fill: theme.NODE_PTR_BG })
            ]
          }),
          { bucket: 'front' }
        );

        const dotKey = { x: en.x + S.cellCenter, y: en.y + S.cellCenter };
        const dotVal = { x: en.x + c + gap + S.cellCenter, y: en.y + S.cellCenter };

        canvas.addConnector(
          vp.pointerArrow({
            id: `conn:entryKey:${en.id}`,
            x1: dotKey.x,
            y1: dotKey.y,
            x2: keyX + keyW / 2,
            y2: keyY,
            color: keyCol,
            lineWidth: keyCol !== theme.PTR_BLUE ? S.stroke.highlightWidth : S.stroke.normalWidth,
            head: 12,
            alpha
          }),
          { bucket: 'front' }
        );
        canvas.addDot(
          { id: `entry:${en.id}:keyDot`, x: dotKey.x, y: dotKey.y, r: S.dotR, color: keyCol, alpha },
          { bucket: 'front' }
        );

        canvas.addConnector(
          vp.pointerArrow({
            id: `conn:entryVal:${en.id}`,
            x1: dotVal.x,
            y1: dotVal.y,
            x2: valX + valW / 2,
            y2: valY,
            color: valCol,
            lineWidth: valCol !== theme.PTR_BLUE ? S.stroke.highlightWidth : S.stroke.normalWidth,
            head: 12,
            alpha
          }),
          { bucket: 'front' }
        );
        canvas.addDot(
          { id: `entry:${en.id}:valDot`, x: dotVal.x, y: dotVal.y, r: S.dotR, color: valCol, alpha },
          { bucket: 'front' }
        );

        // Key box (borderless green)
        const keyFontSize = vp.valueFontSize(en.key, 24, 'compact');
        canvas.addRecord(
          vp.recordBox({
            id: keyRecId,
            entityId: keyRecId,
            x: keyX,
            y: keyY,
            w: keyW,
            h: c,
            alpha,
            interactive: true,
            payload,
            tooltip,
            ringColor: isHovered ? theme.RING_FOCUS : undefined,
            ringPadding: 1,
            ringRadius: S.radius + 1,
            cells: [
              vp.rectCell({
                offsetX: 0,
                w: keyW,
                h: c,
                radius: S.radius,
                fill: theme.NODE_VAL_BG,
                text: String(en.key),
                textColor: theme.VAL_TEXT,
                font: `700 ${keyFontSize}px ${S.fonts.valueFamily}`,
                maxWidth: keyW - 8
              })
            ]
          }),
          { bucket: 'front' }
        );

        // Value box (borderless amber, NO quotes)
        const displayVal = String(en.val);
        canvas.addRecord(
          vp.recordBox({
            id: valRecId,
            entityId: valRecId,
            x: valX,
            y: valY,
            w: valW,
            h: c,
            alpha,
            interactive: true,
            payload,
            tooltip,
            ringColor: isHovered ? theme.RING_FOCUS : undefined,
            ringPadding: 1,
            ringRadius: S.radius + 1,
            cells: [
              vp.rectCell({
                offsetX: 0,
                w: valW,
                h: c,
                radius: S.radius,
                fill: theme.DICT_VAL_BG,
                text: displayVal,
                textColor: theme.DICT_VAL_TEXT,
                font: valueStringFont(displayVal),
                maxWidth: valW - 10
              })
            ]
          }),
          { bucket: 'front' }
        );

        canvas.addOverlay({
          kind: 'textLabel',
          id: `label:key:${en.id}`,
          x: keyX + keyW / 2,
          y: keyY + c + 15,
          text: 'key',
          align: 'center',
          baseline: 'alphabetic',
          font: `600 13px ${S.fonts.codeFamily}`,
          color: theme.TEXT_MUTED,
          alpha
        });
        canvas.addOverlay({
          kind: 'textLabel',
          id: `label:val:${en.id}`,
          x: valX + valW / 2,
          y: valY + c + 15,
          text: 'value',
          align: 'center',
          baseline: 'alphabetic',
          font: `600 13px ${S.fonts.codeFamily}`,
          color: theme.TEXT_MUTED,
          alpha
        });

        if (en.flashNew) {
          canvas.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `fl:entry:${en.id}`,
              x: en.x - 3,
              y: en.y - 3,
              w: nw + 6,
              h: c + 6
            })
          );
        }
        if (en.flashKey) {
          canvas.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `fl:key:${en.id}`,
              x: keyX - 3,
              y: keyY - 3,
              w: keyW + 6,
              h: c + 6
            })
          );
        }
        if (en.flashValPtr) {
          canvas.addOverlay(
            vp.flashOverlay('circleFlash', {
              id: `fl:valPtr:${en.id}`,
              x: dotVal.x,
              y: dotVal.y,
              r: S.flashRadius
            })
          );
        }
        if (en.flashVal) {
          canvas.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `fl:val:${en.id}`,
              x: valX - 3,
              y: valY - 3,
              w: valW + 6,
              h: c + 6
            })
          );
        }
        if (en.flashEntryCross) {
          canvas.addOverlay(vp.flashOverlay('cross', { id: `cross:entry:${en.id}`, x: en.x, y: en.y, w: nw, h: c }));
          canvas.addOverlay(vp.flashOverlay('cross', { id: `cross:key:${en.id}`, x: keyX, y: keyY, w: keyW, h: c }));
          canvas.addOverlay(vp.flashOverlay('cross', { id: `cross:val:${en.id}`, x: valX, y: valY, w: valW, h: c }));
        }
      }

      // 3. `newEntry` local pointer variable (cyan, label to left)
      if (s.newEntryVar) {
        const nv = s.newEntryVar;
        const target = nv.target != null ? entryMap.get(nv.target) : null;
        const nvCol = refColor(theme, s, 'var:newEntry');
        canvas.addBundle(
          vp.pointerVariable(theme, {
            id: 'ptr:newEntry',
            arrowId: 'ptr:newEntry:arrow',
            dotId: 'ptr:newEntry:dot',
            variant: 'var',
            label: nv.label || 'newEntry',
            labelPosition: 'left',
            labelOffsetX: -10,
            labelOffsetY: c / 2,
            labelBaseline: 'middle',
            labelFont: S.fonts.pointerLabel,
            x: nv.x,
            y: nv.y,
            w: c,
            h: c,
            radius: S.radius,
            dotR: S.dotR,
            fill: theme.NODE_PTR_BG,
            color: nvCol,
            target: target ? { x: target.x + nw / 2, y: target.y } : null,
            lineWidth: nvCol !== theme.PTR_BLUE ? S.stroke.highlightWidth : S.stroke.normalWidth,
            head: 11,
            alpha: nv.alpha ?? 1,
            flash: Boolean(nv.flash),
            flashId: 'fl:newEntry',
            flashRadius: S.flashRadius,
            cross: Boolean(nv.cross),
            crossId: 'cross:newEntry'
          }),
          { bucket: 'front' }
        );
      }

      // 4. Binary-search `Finder` struct (`found`, `index` — matching SortedArraySet)
      if (s.finder) {
        const f = s.finder;
        vc.createFinderBox(theme, canvas, {
          prefix: 'finder',
          orderBucket: 'front',
          headerId: 'ptr:finder',
          headerArrowId: 'ptr:finder:arrow',
          headerRenderAs: 'record',
          headerExternalDot: true,
          x: f.x,
          y: f.y,
          alpha: f.alpha ?? 1,
          cellW: S.struct.cellW,
          cellH: S.struct.cellH,
          rowStep: S.struct.rowStep,
          rowHeight: S.struct.rowHeight,
          gap: S.struct.rowGap,
          arrowHead: S.stroke.arrowHeadLength,
          dotR: S.dotR,
          labelFont: S.fonts.structLabel,
          handleLabelFont: S.fonts.handleLabel,
          handleOffsetX: S.struct.headerOffsetX,
          handleOffsetY: S.struct.headerOffsetY,
          handleTargetOffsetY: S.struct.headerTargetOffsetY,
          cross: Boolean(s.crossFinder),
          crossId: 'finder:cross',
          crossX: f.x + S.struct.headerOffsetX,
          crossY: f.y + S.struct.headerOffsetY,
          crossW: c,
          crossH: c,
          fields: [
            {
              key: 'found',
              id: 'val:finder:found',
              label: 'found',
              kind: 'val',
              value: f.found == null ? '?' : String(f.found),
              valueType: 'boolean',
              fill: theme.NODE_VAL_BG,
              textColor: f.found == null ? theme.TEXT_MUTED : theme.VAL_TEXT,
              uninitialized: f.found == null,
              flash: s.flashFinder === 'found',
              flashId: 'flash:finder:found'
            },
            {
              key: 'index',
              id: 'val:finder:index',
              label: 'index',
              kind: 'val',
              value: f.index == null ? '?' : String(f.index),
              valueType: 'int',
              fill: theme.NODE_VAL_BG,
              textColor: f.index == null ? theme.TEXT_MUTED : theme.VAL_TEXT,
              uninitialized: f.index == null,
              flash: s.flashFinder === 'index',
              flashId: 'flash:finder:index'
            }
          ]
        });
      }

      // 5. Index-based `Iterator` (matching ArrayList)
      if (s.iterator) {
        const it = s.iterator;
        vc.createIteratorBox(theme, canvas, {
          mode: 'index',
          orderBucket: 'front',
          iterator: it,
          alpha: it.alpha ?? 1,
          w: c,
          h: c,
          radius: S.radius,
          dotR: S.dotR,
          lineWidth: S.stroke.normalWidth,
          head: S.stroke.arrowHeadLength,
          labelFont: S.fonts.pointerLabel
        });
        if (it.flash) {
          canvas.addOverlay(
            vp.flashOverlay('circleFlash', {
              id: 'iterator:flash',
              x: it.x + S.cellCenter,
              y: it.y + c + 38 + S.cellCenter,
              r: S.flashRadius
            })
          );
        }
        if (it.cross) {
          canvas.addOverlay(
            vp.flashOverlay('cross', {
              id: 'iterator:cross',
              x: it.x - c,
              y: it.y,
              w: c,
              h: c
            })
          );
        }
      }

      // 6. Binary-search index pills (`left=`, `mid=`, `right=`) & comparison callout
      if (s.searchBoxes && s.searchBoxes.length > 0) {
        appendSearchPills(theme, canvas, {
          tipY: arrayY - 26,
          size: s.size ?? 0,
          searchBoxes: s.searchBoxes,
          flashPill:
            s.flashFinder === 'left' || s.flashFinder === 'right' || s.flashFinder === 'mid'
              ? s.flashFinder
              : null
        });
      }

      if (s.searchCompare) {
        const cmp = s.searchCompare;
        const fill = cmp.kind === 'match' ? theme.NODE_VAL_BG : theme.PILL_BG;
        const stroke =
          cmp.kind === 'match'
            ? theme.POSITIVE_LABEL
            : cmp.kind === 'check'
              ? theme.PTR_BLUE
              : theme.DANGLING;
        const textColor = cmp.kind === 'check' ? theme.PTR_BLUE : theme.TEXT_DARK;
        canvas.addOverlay(
          vp.flashOverlay('callout', {
            id: 'search:compare',
            cx: cmp.cx,
            topY: cmp.topY,
            text: cmp.text,
            fill,
            stroke,
            textColor,
            font: S.fonts.callout
          })
        );
      }

      const kindOrder = { record: 0, pointer: 1, connector: 2, dot: 3 };
      const sortLayer = arr => [...(arr || [])].sort((p, q) => kindOrder[p.kind] - kindOrder[q.kind]);
      const drawOrder = [
        ...sortLayer(canvas.orderBuckets.back),
        ...sortLayer(canvas.orderBuckets.front)
      ];

      const bounds =
        (b ? snapB?.resolved?.bounds : snapA?.resolved?.bounds) ||
        domain.SortedArrayDictLayout.getBounds(null);

      return canvas.build({
        drawOrder,
        bounds,
        animated: hasActiveFlash(s)
      });
    }
  });

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = SortedArrayDictSceneCompiler;
  domain.SortedArrayDictSceneCompiler = SortedArrayDictSceneCompiler;
})(globalThis);
