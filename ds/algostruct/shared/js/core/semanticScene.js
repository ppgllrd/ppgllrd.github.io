(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  /**
   * Builds high-level scene descriptions and interpolates linked, pointer, and structural entities.
   * A semantic scene is a declarative spec resolved by createCompiler() and consumed by SceneEngine.
   */
  function getVisual() {
    return {
      S: core.VISUAL_STANDARD,
      vp: core.visualPrimitives,
      vc: core.visualComponents
    };
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function resolveRefColor(theme, opts = {}) {
    const vp = core.visualPrimitives;
    if (vp && typeof vp.resolvePointerColor === 'function') {
      return vp.resolvePointerColor(theme, opts);
    }
    if (opts.isRed || opts.role === 'write') return theme.RED;
    if (opts.isGreen || opts.role === 'read') return theme.GREEN;
    if (opts.isDangling || opts.role === 'dangling') return theme.DANGLING;
    return opts.defaultColor ?? theme.PTR_BLUE;
  }

  function interpolatePointerTarget(tipA, tipB, dotA, dotB, t, options = {}) {
    if (typeof core.interpolatePointerTip === 'function') {
      return core.interpolatePointerTip(tipA, tipB, dotA, dotB, t, options);
    }
    const cutoff = options.nullCutoff ?? 0.96;
    const allowGrow = options.interpolateFromNull !== false;
    const allowRetract =
      typeof core.shouldInterpolateNullPointerArrows === 'function'
        ? core.shouldInterpolateNullPointerArrows()
        : true;
    let from = tipA;
    let to = tipB;
    if (!from && to && allowGrow && dotA) from = dotA;
    else if (from && !to && allowRetract && dotB && t < cutoff) to = dotB;
    if (!from || !to) return null;
    return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) };
  }

  function mixEntities(aList = [], bList = [], t, numericKeys = ['x', 'y'], options = {}) {
    const keyField = options.keyField || 'id';
    const aMap = new Map(aList.map(item => [item[keyField], item]));
    const sourceKeys = new Set(
      bList.map(bItem => bItem.fromId).filter(id => id !== undefined && id !== null)
    );
    const mixed = bList.map(bItem => {
      const aItem = aMap.get(bItem.fromId ?? bItem[keyField]);
      if (!aItem) return { ...bItem };
      const next = { ...bItem };
      for (const k of numericKeys) {
        if (typeof aItem[k] === 'number' && typeof bItem[k] === 'number') {
          next[k] = lerp(aItem[k], bItem[k], t);
        }
      }
      return next;
    });

    const keepUntil = options.keepDepartingUntil ?? 0;
    if (keepUntil > 0 && t < keepUntil) {
      const bKeys = new Set(bList.map(item => item[keyField]));
      for (const aItem of aList) {
        const k = aItem[keyField];
        if (!bKeys.has(k) && !sourceKeys.has(k)) {
          const fade = options.fadeDeparting
            ? Math.max(0, 1 - t / keepUntil)
            : Math.max(0, 1 - t * (options.fadeSpeed ?? 1.4));
          mixed.push({ ...aItem, alpha: (aItem.alpha ?? 1) * fade });
        }
      }
    }
    return mixed;
  }

  function interpolateLinkedNodes(nodesA = [], nodesB = [], t, options = {}) {
    const std = core.VISUAL_STANDARD;
    const cell = options.cell ?? std.cell;
    const nodeGap = options.nodeGap ?? std.nodeGap ?? 0;
    const nodeW = options.nodeW ?? (cell * 2 + nodeGap);
    const keyField = options.keyField || 'id';
    const nextField = options.nextField || 'next';
    const uninitValue = options.uninitializedValue;
    const isUninit = val => uninitValue !== undefined && val === uninitValue;

    const mapA = new Map(nodesA.map(n => [n[keyField], n]));
    const mapB = new Map(nodesB.map(n => [n[keyField], n]));

    const getTip = (nodeMap, node) => {
      if (!node) return null;
      const nxt = node[nextField];
      if (nxt == null || isUninit(nxt)) return null;
      const to = nodeMap.get(nxt);
      if (!to) return null;
      if (typeof options.getTip === 'function') return options.getTip(node, to, nodeMap);
      return { x: to.x, y: to.y + cell / 2 };
    };

    const getNullDot = node => {
      if (!node) return null;
      if (typeof options.getDot === 'function') return options.getDot(node);
      return {
        x: node.x + nodeW - cell / 2,
        y: node.y + cell / 2
      };
    };

    const out = [];
    for (const id of new Set([...mapA.keys(), ...mapB.keys()])) {
      const a = mapA.get(id);
      const b = mapB.get(id);
      if (a && b) {
        const allowGrow =
          options.growFromNull !== undefined
            ? options.growFromNull(a, b)
            : a[nextField] == null || isUninit(a[nextField]);
        const tip = interpolatePointerTarget(
          getTip(mapA, a),
          getTip(mapB, b),
          allowGrow ? getNullDot(a) : null,
          b[nextField] == null ? getNullDot(b) : null,
          t,
          { interpolateFromNull: allowGrow, nullCutoff: options.nullCutoff ?? 0.96 }
        );
        const detA = a.detourAmount ?? (a.detourNext ? 1 : 0);
        const detB = b.detourAmount ?? (b.detourNext ? 1 : 0);
        out.push({
          ...b,
          x: lerp(a.x, b.x, t),
          y: lerp(a.y, b.y, t),
          alpha: 1,
          detourAmount: lerp(detA, detB, t),
          ...(tip ? { nextTipX: tip.x, nextTipY: tip.y } : {})
        });
      } else if (b) {
        out.push({ ...b, alpha: Math.min(1, t * (options.enterFadeSpeed ?? 1.6)) });
      } else if (a && t < (options.exitCutoff ?? 0.85)) {
        out.push({ ...a, alpha: Math.max(0, 1 - t * (options.exitFadeSpeed ?? 1.18)) });
      }
    }
    return out;
  }

  function interpolatePointerVars(varsA = [], varsB = [], t, getTipFn, options = {}) {
    const std = core.VISUAL_STANDARD;
    const keyField = options.keyField || 'id';
    const w = options.ptrW ?? std.cell;
    const h = options.ptrH ?? std.cell;
    const mapA = new Map(varsA.map(v => [v[keyField], v]));
    const mapB = new Map(varsB.map(v => [v[keyField], v]));

    const getDot = v =>
      typeof options.getDot === 'function'
        ? options.getDot(v)
        : { x: v.x + w / 2, y: v.y + h / 2 };

    const out = [];
    for (const k of new Set([...mapA.keys(), ...mapB.keys()])) {
      const a = mapA.get(k);
      const b = mapB.get(k);
      if (a && b) {
        const tipA = getTipFn ? getTipFn(a, 'a') : null;
        const tipB = getTipFn ? getTipFn(b, 'b') : null;
        const allowRetract =
          typeof options.isExplicitNull === 'function' ? options.isExplicitNull(b) : true;
        const allowGrow =
          typeof options.allowGrow === 'function' ? options.allowGrow(a, b) : true;
        const tip = interpolatePointerTarget(
          tipA,
          tipB,
          allowGrow ? getDot(a) : null,
          allowRetract ? getDot(b) : null,
          t,
          { interpolateFromNull: allowGrow, nullCutoff: options.nullCutoff ?? 0.96 }
        );
        out.push({
          ...b,
          x: lerp(a.x, b.x, t),
          y: lerp(a.y, b.y, t),
          alpha: 1,
          ...(tip ? { tipX: tip.x, tipY: tip.y } : {})
        });
      } else if (b) {
        out.push({ ...b, alpha: Math.min(1, t * (options.enterFadeSpeed ?? 1.6)) });
      } else if (a && t < (options.exitCutoff ?? 0.85)) {
        out.push({ ...a, alpha: Math.max(0, 1 - t * (options.exitFadeSpeed ?? 1.4)) });
      }
    }
    return out;
  }

  function interpolateSinglePointerVar(varA, varB, t, getTipFn, options = {}) {
    const std = core.VISUAL_STANDARD;
    const w = options.ptrW ?? std.cell;
    const h = options.ptrH ?? std.cell;
    const getDot = v =>
      typeof options.getDot === 'function'
        ? options.getDot(v)
        : { x: v.x + w / 2, y: v.y + h / 2 };

    if (varA && varB) {
      const tipA = getTipFn ? getTipFn(varA, 'a') : null;
      const tipB = getTipFn ? getTipFn(varB, 'b') : null;
      const allowGrow =
        typeof options.allowGrow === 'function' ? options.allowGrow(varA, varB) : true;
      const allowRetract =
        typeof options.isExplicitNull === 'function' ? options.isExplicitNull(varB) : true;
      const tip = interpolatePointerTarget(
        tipA,
        tipB,
        allowGrow ? getDot(varA) : null,
        allowRetract ? getDot(varB) : null,
        t,
        { interpolateFromNull: allowGrow, nullCutoff: options.nullCutoff ?? 0.96 }
      );
      return {
        ...varB,
        x: lerp(varA.x, varB.x, t),
        y: lerp(varA.y, varB.y, t),
        alpha: 1,
        ...(tip ? { tipX: tip.x, tipY: tip.y } : {})
      };
    }
    if (varB) {
      return { ...varB, alpha: Math.min(1, t * (options.enterFadeSpeed ?? 1.6)) };
    }
    if (varA && t < (options.exitCutoff ?? 0.85)) {
      return { ...varA, alpha: Math.max(0, 1 - t * (options.exitFadeSpeed ?? 1.4)) };
    }
    return null;
  }

  function interpolateStructFieldTarget(idA, idB, nodeMapA, nodeMapB, dotOrigin, t, options = {}) {
    const std = core.VISUAL_STANDARD;
    const cell = options.cell ?? std.cell;
    const nodeA = idA != null ? nodeMapA.get(idA) : null;
    const nodeB = idB != null ? nodeMapB.get(idB) : null;
    const tipA = nodeA
      ? typeof options.getTip === 'function'
        ? options.getTip(nodeA)
        : { x: nodeA.x, y: nodeA.y + cell / 2 }
      : null;
    const tipB = nodeB
      ? typeof options.getTip === 'function'
        ? options.getTip(nodeB)
        : { x: nodeB.x, y: nodeB.y + cell / 2 }
      : null;
    const allowRetract = idB == null;
    return interpolatePointerTarget(
      tipA,
      tipB,
      dotOrigin,
      allowRetract ? dotOrigin : null,
      t,
      { nullCutoff: options.nullCutoff ?? 0.96 }
    );
  }

  function hasAnimatedOverlays(overlays = []) {
    return overlays.some(
      o =>
        o &&
        (o.kind === 'circleFlash' ||
          o.kind === 'boxFlash' ||
          o.kind === 'cross' ||
          o.kind === 'lFlash')
    );
  }

  function appendCustomShape(canvas, theme, shape, index) {
    const { S, vp } = getVisual();
    if (!shape) return;
    const id = shape.id || `custom:${index}`;
    const bucketOpts = shape.orderBucket ? { bucket: shape.orderBucket } : undefined;
    const col = shape.color ?? (shape.colorKey ? vp.resolveSemanticColor(shape.colorKey, theme) : undefined);
    const fill = shape.fill ?? (shape.fillKey ? vp.resolveSemanticColor(shape.fillKey, theme) : undefined);
    const stroke = shape.stroke ?? (shape.strokeKey ? vp.resolveSemanticColor(shape.strokeKey, theme) : undefined);

    switch (shape.kind) {
      case 'rect': {
        canvas.addRecord(
          vp.recordBox({
            id,
            x: shape.x,
            y: shape.y,
            w: shape.w,
            h: shape.h,
            alpha: shape.alpha ?? 1,
            interactive: false,
            cells: [
              vp.rectCell({
                offsetX: 0,
                w: shape.w,
                h: shape.h,
                radius: shape.radius ?? S.radius,
                fill: fill ?? theme.NODE_PTR_BG,
                stroke,
                lineWidth: shape.lineWidth ?? 0
              })
            ]
          }),
          bucketOpts
        );
        break;
      }
      case 'roundStrokeRect':
      case 'strokeRect': {
        canvas.addOverlay(
          vp.flashOverlay('strokeRect', {
            id,
            x: shape.x,
            y: shape.y,
            w: shape.w,
            h: shape.h,
            stroke: stroke ?? col ?? theme.PTR_BLUE,
            lineWidth: shape.lineWidth ?? S.stroke.normalWidth,
            radius: shape.radius ?? S.radius,
            alpha: shape.alpha ?? 1
          })
        );
        break;
      }
      case 'circle': {
        canvas.addDot(
          vp.pointerDot({
            id,
            x: shape.x,
            y: shape.y,
            r: shape.r ?? S.dotR,
            color: col ?? theme.PTR_BLUE,
            alpha: shape.alpha ?? 1
          }),
          bucketOpts
        );
        break;
      }
      case 'arrow': {
        const con = vp.pointerArrow({
          id,
          route: shape.route,
          points: shape.points,
          detourAmount: shape.detourAmount,
          detourOffset: shape.detourOffset ?? S.stroke.detourOffset,
          detourThreshold: shape.detourThreshold ?? S.stroke.detourThreshold,
          detourMode: shape.detourMode,
          x1: shape.x1,
          y1: shape.y1,
          x2: shape.x2,
          y2: shape.y2,
          color: col ?? theme.PTR_BLUE,
          lineWidth: shape.lineWidth ?? S.stroke.normalWidth,
          head: shape.head ?? S.stroke.arrowHeadLength,
          showHead: shape.showHead,
          dashed: shape.dashed,
          cornerRadius: shape.cornerRadius,
          alpha: shape.alpha ?? 1
        });
        if (shape.back) canvas.addBackConnector(con);
        else canvas.addConnector(con, bucketOpts);
        break;
      }
      case 'polyline': {
        const con = vp.connector({
          id,
          route: 'polyline',
          points: shape.points,
          color: col ?? theme.PTR_BLUE,
          lineWidth: shape.lineWidth ?? S.stroke.normalWidth,
          head: shape.head ?? S.stroke.arrowHeadLength,
          cornerRadius: shape.cornerRadius ?? S.stroke.cornerRadius,
          showHead: shape.showHead !== undefined ? shape.showHead : true,
          dashed: shape.dashed,
          alpha: shape.alpha ?? 1
        });
        if (shape.back) canvas.addBackConnector(con);
        else canvas.addConnector(con, bucketOpts);
        break;
      }
      case 'text': {
        canvas.addOverlay(
          vp.textLabel({
            id,
            text: shape.text,
            x: shape.x,
            y: shape.y,
            font: shape.font || S.fonts.sceneLabel,
            color: col ?? theme.TEXT_DARK,
            align: shape.align || 'center',
            baseline: shape.baseline || 'middle',
            maxWidth: shape.maxWidth,
            alpha: shape.alpha ?? 1
          })
        );
        break;
      }
      case 'flashCircle': {
        canvas.addOverlay(
          vp.flashOverlay('circleFlash', {
            id,
            x: shape.x,
            y: shape.y,
            r: shape.r ?? S.flashRadius
          })
        );
        break;
      }
      case 'boxFlash': {
        canvas.addOverlay(
          vp.flashOverlay('boxFlash', {
            id,
            x: shape.x,
            y: shape.y,
            w: shape.w,
            h: shape.h
          })
        );
        break;
      }
      case 'cross': {
        canvas.addOverlay(
          vp.flashOverlay('cross', {
            id,
            x: shape.x,
            y: shape.y,
            w: shape.w ?? S.cell,
            h: shape.h ?? S.cell
          })
        );
        break;
      }
      default: {
        canvas.addOverlay({ id, ...shape });
        break;
      }
    }
  }

  /**
   * Compiles a declarative semantic scene description into SceneEngine-ready visual collections.
   * @param {Object} theme - Active canvas theme.
   * @param {Object} [spec={}] - Records, pointers, connectors, dots, overlays, guides, and bounds.
   * @returns {{records:Object[],pointers:Object[],connectors:Object[],backConnectors:Object[],
   * dots:Object[],overlays:Object[],guides:Object[],bounds:Object}}
   */
  function compileDeclarativeSpec(theme, spec = {}) {
    const { S, vp, vc } = getVisual();
    const canvas = vp.createSceneCanvas({ trackOrder: Boolean(spec.trackOrder) });

    for (const bc of spec.backConnectors || []) {
      canvas.addBackConnector(bc);
    }

    for (const g of spec.guides || []) {
      canvas.guides.push(g);
    }

    for (const rec of spec.extraRecords || []) {
      canvas.addRecord(rec, rec.orderBucket ? { bucket: rec.orderBucket } : undefined);
    }

    for (const st of spec.structs || []) {
      if (!st) continue;
      vc.createStructPanel(theme, canvas, {
        ...st,
        cellW: st.cellW ?? S.struct.cellW,
        cellH: st.cellH ?? S.struct.cellH,
        rowStep: st.rowStep ?? st.rowHeight ?? S.struct.rowStep,
        rowHeight: st.rowHeight ?? S.struct.rowHeight,
        gap: st.gap ?? S.struct.rowGap,
        radius: st.radius ?? S.radius,
        dotR: st.dotR ?? S.dotR,
        arrowLineWidth: st.arrowLineWidth ?? S.stroke.normalWidth,
        arrowHead: st.arrowHead ?? S.stroke.arrowHeadLength,
        labelFont: st.labelFont || S.fonts.structLabel,
        labelOffsetX: st.labelOffsetX ?? S.struct.labelOffsetX
      });
    }

    for (const arr of spec.valueArrays || []) {
      if (!arr) continue;
      vc.createValueArray(theme, canvas, {
        ...arr,
        cellW: arr.cellW ?? S.cell,
        cellH: arr.cellH ?? S.cell,
        radius: arr.radius ?? S.radius,
        indexFont: arr.indexFont || S.fonts.indexLabel,
        cellLabelFont: arr.cellLabelFont || S.fonts.roleLabel,
        arrowHead: arr.arrowHead ?? S.stroke.arrowHeadLength,
        moveLineWidth: arr.moveLineWidth ?? S.stroke.normalWidth
      });
    }

    for (const arr of spec.objectArrays || []) {
      if (!arr) continue;
      vc.createObjectArray(theme, canvas, {
        ...arr,
        cellW: arr.cellW ?? S.cell,
        cellCenter: arr.cellCenter ?? S.cellCenter,
        objGap: arr.objGap ?? S.objectGap,
        radius: arr.radius ?? S.radius,
        dotR: arr.dotR ?? S.dotR,
        indexFont: arr.indexFont || S.fonts.indexLabel,
        cellLabelFont: arr.cellLabelFont || S.fonts.roleLabel,
        normalLineWidth: arr.normalLineWidth ?? S.stroke.normalWidth,
        highlightLineWidth: arr.highlightLineWidth ?? S.stroke.highlightWidth,
        arrowHead: arr.arrowHead ?? S.stroke.arrowHeadLength,
        flashRadius: arr.flashRadius ?? S.flashRadius
      });
    }

    for (const nodeSpec of spec.linkedNodes || []) {
      if (!nodeSpec) continue;
      vc.createLinkedNode(theme, canvas, {
        ...nodeSpec,
        cell: nodeSpec.cell ?? S.cell,
        nodeGap: nodeSpec.nodeGap ?? S.nodeGap,
        valueW: nodeSpec.valueW ?? S.doublyValueW,
        radius: nodeSpec.radius ?? S.radius,
        dotR: nodeSpec.dotR ?? S.dotR,
        arrowHead: nodeSpec.arrowHead ?? S.stroke.arrowHeadLength,
        detourOffset: nodeSpec.detourOffset ?? S.stroke.detourOffset,
        detourThreshold: nodeSpec.detourThreshold ?? S.stroke.detourThreshold,
        indexFont: nodeSpec.indexFont || S.fonts.indexLabel,
        bottomLabelFont: nodeSpec.bottomLabelFont || S.fonts.roleLabel
      });
    }

    for (const v of spec.variables || []) {
      if (!v) continue;
      const bucketOpts = v.orderBucket ? { bucket: v.orderBucket } : undefined;
      if (v.kind === 'value') {
        const w = v.w ?? S.cell;
        const h = v.h ?? S.cell;
        canvas.addRecord(
          vp.standaloneValueBox(theme, {
            ...v,
            w,
            h,
            radius: v.radius ?? S.radius,
            recordLeftLabel:
              v.recordLeftLabel ??
              (v.label
                ? {
                    text: v.label,
                    offsetX: v.labelOffsetX ?? S.struct.labelOffsetX,
                    offsetY: v.labelOffsetY ?? h / 2,
                    font: v.labelFont || S.fonts.structLabel,
                    color: v.labelColor ?? theme.TEXT_DARK
                  }
                : undefined)
          }),
          bucketOpts
        );
        if (v.flash) {
          canvas.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: v.flashId || `flash:${v.id}`,
              x: (v.x ?? 0) - 2,
              y: (v.y ?? 0) - 2,
              w: w + 4,
              h: h + 4
            })
          );
        }
        if (v.cross) {
          canvas.addOverlay(
            vp.flashOverlay('cross', {
              id: v.crossId || `cross:${v.id}`,
              x: v.x ?? 0,
              y: v.y ?? 0,
              w,
              h
            })
          );
        }
      } else {
        const isHandle = v.kind === 'handle' || v.variant === 'handle';
        const bundle = vp.pointerVariable(theme, {
          ...v,
          variant: isHandle ? 'handle' : (v.variant || 'var'),
          w: v.w ?? S.cell,
          h: v.h ?? S.cell,
          radius: v.radius ?? S.radius,
          dotR: v.dotR ?? S.dotR,
          lineWidth: v.lineWidth ?? S.stroke.normalWidth,
          head: v.head ?? S.stroke.arrowHeadLength,
          flashRadius: v.flashRadius ?? S.flashRadius,
          labelFont:
            v.labelFont ||
            (isHandle ? S.fonts.handleLabel : S.fonts.pointerLabel)
        });
        canvas.addBundle(bundle, bucketOpts);
        if (v.targetElementBorder) {
          const b = v.targetElementBorder;
          canvas.addOverlay(
            vp.flashOverlay('strokeRect', {
              id: b.id || `${v.id}:targetElementBorder`,
              x: b.x,
              y: b.y,
              w: b.w ?? S.cell,
              h: b.h ?? S.cell,
              stroke: b.stroke ?? theme.RED,
              lineWidth: b.lineWidth ?? S.stroke.highlightWidth,
              radius: b.radius ?? S.radius,
              alpha: b.alpha ?? (v.alpha ?? 1)
            })
          );
        }
      }
    }

    for (const it of spec.iterators || []) {
      if (!it) continue;
      vc.createIteratorBox(theme, canvas, {
        ...it,
        w: it.w ?? S.cell,
        h: it.h ?? S.cell,
        radius: it.radius ?? S.radius,
        dotR: it.dotR ?? S.dotR,
        lineWidth: it.lineWidth ?? S.stroke.normalWidth,
        head: it.head ?? S.stroke.arrowHeadLength,
        labelFont: it.labelFont || S.fonts.pointerLabel
      });
    }

    for (const f of spec.finders || []) {
      if (!f) continue;
      vc.createFinderBox(theme, canvas, {
        ...f,
        cellW: f.cellW ?? S.struct.cellW,
        cellH: f.cellH ?? S.struct.cellH,
        rowStep: f.rowStep ?? f.rowHeight ?? S.struct.rowStep,
        rowHeight: f.rowHeight ?? S.struct.rowHeight,
        gap: f.gap ?? S.struct.rowGap,
        arrowHead: f.arrowHead ?? S.stroke.arrowHeadLength,
        dotR: f.dotR ?? S.dotR,
        labelFont: f.labelFont || S.fonts.structLabel,
        handleLabelFont: f.handleLabelFont || S.fonts.handleLabel
      });
    }

    for (const sp of spec.searchPills || []) {
      if (!sp) continue;
      vc.createSearchPills(theme, canvas, {
        ...sp,
        cellCenter: sp.cellCenter ?? S.cellCenter
      });
    }

    if (spec.searchCompare) {
      vc.createSearchCallout(theme, canvas, spec.searchCompare.cmp, {
        cell: S.cell,
        objGap: S.objectGap,
        cellPitch: S.arrayPitch,
        ...(spec.searchCompare.geom || {})
      });
    }

    for (let i = 0; i < (spec.customShapes || []).length; i++) {
      appendCustomShape(canvas, theme, spec.customShapes[i], i);
    }

    for (let i = 0; i < (spec.labels || []).length; i++) {
      const l = spec.labels[i];
      if (!l) continue;
      canvas.addOverlay(
        vp.textLabel({
          id: l.id || `label:${i}`,
          text: l.text,
          x: l.x,
          y: l.y,
          font: l.font || S.fonts.sceneLabel,
          color: l.color ?? vp.resolveSemanticColor(l.colorKey || 'dark', theme),
          align: l.align || 'center',
          baseline: l.baseline || 'alphabetic',
          maxWidth: l.maxWidth,
          alpha: l.alpha
        })
      );
    }

    for (let i = 0; i < (spec.floatingTexts || []).length; i++) {
      const ft = spec.floatingTexts[i];
      if (!ft) continue;
      canvas.addOverlay(
        vp.floatingText({
          id: ft.id || `float:${i}`,
          x1: ft.x1,
          y1: ft.y1,
          x2: ft.x2,
          y2: ft.y2,
          progress: ft.progress,
          text: ft.text,
          font: ft.font || S.fonts.sceneLabel,
          color: ft.color ?? theme.VAL_TEXT
        })
      );
    }

    for (const c of spec.extraConnectors || []) {
      if (c) canvas.addConnector(c, c.orderBucket ? { bucket: c.orderBucket } : undefined);
    }
    for (const d of spec.extraDots || []) {
      if (d) canvas.addDot(d, d.orderBucket ? { bucket: d.orderBucket } : undefined);
    }
    for (const ov of spec.extraOverlays || []) {
      if (ov) canvas.addOverlay(ov);
    }
    for (const sov of spec.screenOverlays || []) {
      if (sov) canvas.screenOverlays.push(sov);
    }

    const extra = {};
    if (spec.bounds !== undefined) extra.bounds = spec.bounds;
    if (typeof spec.resolveDrawOrder === 'function') {
      const order = spec.resolveDrawOrder(canvas);
      if (order) extra.drawOrder = order;
    } else if (spec.drawOrder) {
      extra.drawOrder = spec.drawOrder;
    }

    const built = canvas.build(extra);
    if (spec.animated !== undefined) {
      built.animated = Boolean(spec.animated);
    } else if (hasAnimatedOverlays(built.overlays)) {
      built.animated = true;
    }
    return built;
  }

  function createCompiler(config = {}) {
    return {
      handlesInterpolation: config.handlesInterpolation !== false,

      compile(ctx) {
        const specOrEmpty = config.buildScene(ctx, api);
        if (!specOrEmpty) {
          const emptyBounds =
            typeof config.resolveEmptyBounds === 'function'
              ? config.resolveEmptyBounds(ctx)
              : { minX: 40, maxX: 760, minY: 40, maxY: 420, hasNodes: true };
          return core.createSceneCanvas().build({ bounds: emptyBounds });
        }
        if (specOrEmpty.records && specOrEmpty.pointers && specOrEmpty.connectors) {
          return specOrEmpty;
        }
        return compileDeclarativeSpec(ctx.theme, specOrEmpty);
      }
    };
  }

  const api = {
    get STANDARD() {
      return core.VISUAL_STANDARD;
    },
    get VISUAL() {
      return core.VISUAL_STANDARD;
    },
    lerp,
    resolveRefColor,
    mixEntities,
    interpolatePointerTarget,
    interpolateLinkedNodes,
    interpolatePointerVars,
    interpolateSinglePointerVar,
    interpolateStructFieldTarget,
    hasAnimatedOverlays,
    compileDeclarativeSpec,
    createCompiler
  };

  core.semanticScene = api;
})(globalThis);
