(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const visual = (AlgoStruct.visual = AlgoStruct.visual || {});

  /**
   * Low-level visual primitives for declarative algorithm scenes.
   * Primitives are plain objects (cells, labels, arrows, dots, pointers, and overlays) assembled
   * in a scene canvas and later interpolated and drawn by SceneEngine.
   */
  const FONT_VALUE = '"Segoe UI", Arial, sans-serif';
  const FONT_CODE = '"Consolas", monospace';

  const CELL = 58;
  const CELL_CENTER = CELL / 2;
  const ARRAY_GAP = 4;
  const NODE_GAP = 4;
  const LINKED_GAP = 58;
  const DOUBLY_VALUE_W = CELL * 2;
  const DOUBLY_LINKED_GAP = 68;
  const STRUCT_CELL = CELL;
  const STRUCT_ROW_GAP = 4;

  // Canonical unified visual standard shared by all array & linked applications.
  const VISUAL_STANDARD = Object.freeze({
    cell: CELL,
    cellCenter: CELL_CENTER,
    arrayGap: ARRAY_GAP,
    arrayPitch: CELL + ARRAY_GAP,
    nodeGap: NODE_GAP,
    nodeW: CELL * 2 + NODE_GAP,
    doublyValueW: DOUBLY_VALUE_W,
    doublyNodeW: CELL * 2 + DOUBLY_VALUE_W + NODE_GAP * 2,
    objectGap: 30,
    linkedGap: LINKED_GAP,
    singlyStep: CELL * 2 + NODE_GAP + LINKED_GAP,
    doublyStep: CELL * 2 + DOUBLY_VALUE_W + NODE_GAP * 2 + DOUBLY_LINKED_GAP,
    elemOffsetY: -90,
    radius: 7,
    dotR: 7.5,
    flashRadius: 28,
    stroke: Object.freeze({
      cellBorderWidth: 2,
      normalWidth: 3,
      highlightWidth: 4,
      flashWidth: 5,
      crossWidth: 6,
      arrowHeadLength: 16,
      detourOffset: 46,
      detourThreshold: 0.005,
      cornerRadius: 16
    }),
    struct: Object.freeze({
      cellW: STRUCT_CELL,
      cellH: STRUCT_CELL,
      rowGap: STRUCT_ROW_GAP,
      rowStep: STRUCT_CELL + STRUCT_ROW_GAP,
      rowHeight: STRUCT_CELL + STRUCT_ROW_GAP,
      labelOffsetX: -10,
      headerOffsetX: -125,
      headerOffsetY: -108,
      headerLabelOffsetX: -12,
      headerLabelOffsetY: 29,
      headerTargetOffsetY: 8
    }),
    fonts: Object.freeze({
      valueFamily: FONT_VALUE,
      codeFamily: FONT_CODE,
      structValue: `700 30px ${FONT_VALUE}`,
      booleanValue: `700 20px ${FONT_VALUE}`,
      uninitializedValue: `600 25px ${FONT_VALUE}`,
      handleLabel: `25px ${FONT_CODE}`,
      structLabel: `25px ${FONT_CODE}`,
      pointerLabel: `22px ${FONT_CODE}`,
      indexLabel: `20px ${FONT_CODE}`,
      roleLabel: `22px ${FONT_CODE}`,
      sceneLabel: `700 22px ${FONT_VALUE}`,
      searchPill: `700 12px ${FONT_VALUE}`,
      callout: `700 14px ${FONT_VALUE}`,
      treePointerLabel: `600 15px ${FONT_CODE}`,
      treeStructMeta: `600 18px ${FONT_VALUE}`,
      treeBadge: `700 10px ${FONT_VALUE}`,
      treeBadgeSmall: `700 9.5px ${FONT_VALUE}`,
      treeDepthBadge: `700 9px ${FONT_VALUE}`,
      treeNullPill: `700 9.5px ${FONT_CODE}`,
      treeDecisionPill: `700 11.5px ${FONT_VALUE}`,
      treeTransferPill: `700 13px ${FONT_VALUE}`,
      treeEmptySlotPill: `bold 10.5px ${FONT_VALUE}`
    }),
    tree: Object.freeze({
      nodeRadius: 28,
      levelHeight: 76,
      bstLevelHeight: 82,
      topOffset: 70,
      circleSpacingFactor: 2.65,
      circleBorderWidth: 2.2,
      badgeRadius: 10,
      badgeOffsetFactor: 0.72,
      badgeBorderWidth: 1.3,
      edgeWidth: 2.5,
      pathEdgeWidth: 4.5,
      unbalancedEdgeWidth: 5.5,
      nullSpread: 8,
      nullDrop: 15,
      nullPerpSize: 6,
      activeNullPerpSize: 9,
      activeNullLineWidth: 3.5,
      nullPillH: 15,
      nullPillPadX: 10,
      nullPillRadius: 4,
      structPtrW: 18,
      structMetaW: 30,
      structCellGap: 1.5,
      structH: 40,
      structValGap: 22,
      structValMinW: 34,
      structValCharW: 10,
      structValPadX: 14,
      structValH: 40,
      structRadius: 4,
      structLevelHeight: 104,
      structTopOffset: 112,
      structSpacingX: 162,
      structDotR: 4.2,
      structActiveDotR: 5.2,
      structElemLineWidth: 2.2,
      structElemArrowHead: 10,
      rootDefaultY: 70,
      rootOffsetY: 58,
      rootArrowHead: 11,
      structEdgeWidth: 2.5,
      structPathEdgeWidth: 3.6,
      structUnbalancedEdgeWidth: 4.2,
      replaceArrowHead: 15,
      rotationLineWidth: 4.5,
      rotationArrowHead: 15
    })
  });

  function valueFontSize(value, baseSize = 28, mode = 'ratio') {
    const str = String(value ?? '');
    const len = str.length;
    if (mode === 'tree') {
      if (len <= 2) return baseSize;
      if (len === 3) return Math.round(baseSize * 0.81);
      if (len === 4) return Math.round(baseSize * 0.66);
      return 11;
    }
    if (mode === 'compact') {
      if (len <= 2) return baseSize;
      if (len === 3) return Math.round(baseSize * 0.75);
      if (len === 4) return Math.round(baseSize * 0.61);
      return Math.round(baseSize * 0.46);
    }
    if (mode === 'linked') {
      return len > 4 ? Math.round(baseSize * 0.785) : baseSize;
    }
    if (len >= 5) return Math.round(baseSize * 0.62);
    if (len === 4) return Math.round(baseSize * 0.74);
    if (len === 3) return Math.round(baseSize * 0.86);
    return baseSize;
  }

  function treeStructValWidth(value) {
    const T = VISUAL_STANDARD.tree;
    return Math.max(T.structValMinW, String(value ?? '').length * T.structValCharW + T.structValPadX);
  }

  function stringFontSize(value) {
    const len = String(value ?? '').length;
    if (len > 18) return 14;
    if (len > 13) return 17;
    return 20;
  }

  function resolvePointerColor(theme, opts = {}) {
    if (opts.isRed || opts.role === 'write') return theme.RED;
    if (opts.isGreen || opts.role === 'read') return theme.GREEN;
    if (opts.isDangling || opts.role === 'dangling') return theme.DANGLING;
    return opts.defaultColor ?? theme.PTR_BLUE;
  }

  function resolveSemanticTypeStyle(theme, type, opts = {}) {
    switch (type) {
      case 'string':
        return {
          fill: theme.WARM_CELL_BG,
          textColor: opts.isWrite ? theme.RED : theme.WARM_CELL_TEXT,
          font: `700 ${stringFontSize(opts.value)}px ${FONT_VALUE}`
        };
      case 'boolean':
        return {
          fill: theme.NODE_VAL_BG,
          textColor: opts.isWrite ? theme.RED : theme.VAL_TEXT,
          font: VISUAL_STANDARD.fonts.booleanValue
        };
      case 'unused':
        return {
          fill: theme.WARM_CELL_BG,
          textColor: theme.TEXT_MUTED
        };
      case 'uninitialized':
        return {
          fill: opts.fill ?? theme.NODE_PTR_BG,
          textColor: theme.TEXT_MUTED,
          text: opts.uninitializedText ?? '?',
          font: VISUAL_STANDARD.fonts.uninitializedValue
        };
      case 'handle':
        return {
          fill: theme.HANDLE_BG,
          color: resolvePointerColor(theme, { ...opts, defaultColor: theme.HANDLE_ARROW })
        };
      case 'pointer':
        return {
          fill: theme.NODE_PTR_BG,
          color: resolvePointerColor(theme, { ...opts, defaultColor: theme.PTR_BLUE })
        };
      case 'int':
      case 'number':
      default: {
        const base = opts.baseFontSize ?? 28;
        const size = opts.fontSize ?? valueFontSize(opts.value, base, opts.fontMode || 'ratio');
        return {
          fill: opts.isWarm ? theme.WARM_CELL_BG : theme.NODE_VAL_BG,
          textColor: opts.isWrite ? theme.RED : (opts.isWarm ? theme.WARM_CELL_TEXT : theme.VAL_TEXT),
          font: `700 ${size}px ${FONT_VALUE}`
        };
      }
    }
  }

  function resolveSemanticColor(colorKey, theme) {
    if (core.arrayCommon && typeof core.arrayCommon.resolveSemanticColor === 'function') {
      return core.arrayCommon.resolveSemanticColor(colorKey, theme);
    }
    if (!colorKey) return theme.TEXT_DARK;
    switch (colorKey) {
      case 'dark':
      case 'text':
        return theme.TEXT_DARK;
      case 'muted':
        return theme.TEXT_MUTED;
      case 'green':
        return theme.GREEN;
      case 'greenLabel':
        return theme.POSITIVE_LABEL;
      case 'orangeLabel':
        return theme.DANGLING;
      case 'red':
        return theme.RED;
      case 'blue':
        return theme.PTR_BLUE;
      case 'purple':
        return theme.HANDLE_ARROW;
      case 'valText':
        return theme.VAL_TEXT;
      case 'cyanBg':
        return theme.NODE_PTR_BG;
      case 'greenBg':
        return theme.NODE_VAL_BG;
      case 'purpleBg':
        return theme.HANDLE_BG;
      case 'rangeBg':
        return theme.WARM_CELL_BG;
      default:
        return colorKey;
    }
  }

  function detourPoints(x1, y1, x2, y2, amount = 1, offset = VISUAL_STANDARD.stroke.detourOffset) {
    const d = offset * amount;
    const my = y1 + d;
    return [
      { x: x1, y: y1 },
      { x: x1 + d, y: my },
      { x: x2 - d, y: my },
      { x: x2, y: y2 }
    ];
  }

  // ---------------------------------------------------------------------------
  // Scene collector: composes layered elements into a SceneEngine-ready scene.
  // ---------------------------------------------------------------------------
  /**
   * Creates a scene builder for records, pointers, connectors, dots, overlays, and guides.
   * @param {Object} [options={}] - Optional scene canvas configuration.
   * @returns {{addRecord:Function,addPointer:Function,addConnector:Function,addBackConnector:Function,
   * addDot:Function,addOverlay:Function,addBundle:Function,getMap:Function,build:Function}}
   */
  function createSceneCanvas(options = {}) {
    const records = [];
    const pointers = [];
    const connectors = [];
    const dots = [];
    const overlays = [];
    const backConnectors = [];
    const guides = [];
    const screenOverlays = [];
    const drawOrder = [];
    const orderBuckets = Object.create(null);

    function recordOrder(kind, value, opts = {}) {
      if (!value) return value;
      const bucketName = opts.bucket;
      if (bucketName) {
        if (!orderBuckets[bucketName]) orderBuckets[bucketName] = [];
        orderBuckets[bucketName].push({ kind, value });
      } else if (opts.trackOrder || options.trackOrder) {
        drawOrder.push({ kind, value });
      }
      return value;
    }

    const canvas = {
      records,
      pointers,
      connectors,
      dots,
      overlays,
      backConnectors,
      guides,
      screenOverlays,
      drawOrder,
      orderBuckets,

      addRecord(rec, opts) {
        if (!rec) return null;
        records.push(rec);
        return recordOrder('record', rec, opts);
      },

      addPointer(ptr, opts) {
        if (!ptr) return null;
        pointers.push(ptr);
        return recordOrder('pointer', ptr, opts);
      },

      addConnector(con, opts) {
        if (!con) return null;
        connectors.push(con);
        return recordOrder('connector', con, opts);
      },

      addBackConnector(con) {
        if (!con) return null;
        backConnectors.push(con);
        return con;
      },

      addDot(dot, opts) {
        if (!dot) return null;
        dots.push(dot);
        return recordOrder('dot', dot, opts);
      },

      addOverlay(ov) {
        if (!ov) return null;
        overlays.push(ov);
        return ov;
      },

      addBundle(bundle, opts = {}) {
        if (!bundle) return bundle;
        if (bundle.record) canvas.addRecord(bundle.record, opts);
        for (const r of bundle.records || []) canvas.addRecord(r, opts);
        if (bundle.pointer) canvas.addPointer(bundle.pointer, opts);
        for (const p of bundle.pointers || []) canvas.addPointer(p, opts);
        if (bundle.connector) canvas.addConnector(bundle.connector, opts);
        for (const c of bundle.connectors || []) canvas.addConnector(c, opts);
        for (const bc of bundle.backConnectors || []) canvas.addBackConnector(bc);
        if (bundle.dot) canvas.addDot(bundle.dot, opts);
        for (const d of bundle.dots || []) canvas.addDot(d, opts);
        if (bundle.overlay) canvas.addOverlay(bundle.overlay);
        for (const o of bundle.overlays || []) canvas.addOverlay(o);
        return bundle;
      },

      getMap(kind) {
        const list =
          kind === 'record'
            ? records
            : kind === 'pointer'
              ? pointers
              : kind === 'connector'
                ? connectors
                : kind === 'dot'
                  ? dots
                  : overlays;
        return new Map(list.map(item => [item.id, item]));
      },

      build(extra = {}) {
        const out = {
          records,
          pointers,
          connectors,
          dots,
          overlays
        };
        if (backConnectors.length > 0) out.backConnectors = backConnectors;
        if (guides.length > 0) out.guides = guides;
        if (screenOverlays.length > 0) out.screenOverlays = screenOverlays;
        if (extra.drawOrder) {
          out.drawOrder = extra.drawOrder;
        } else if (options.trackOrder || extra.useDrawOrder) {
          out.drawOrder = drawOrder;
        }
        return { ...out, ...extra };
      }
    };

    return canvas;
  }

  // ---------------------------------------------------------------------------
  // LAYER 1: Basic Visual Primitives
  // ---------------------------------------------------------------------------

  function rectCell(spec = {}) {
    const fill = spec.fill;
    const hasVisibleFill = Boolean(fill && fill !== 'transparent');
    const resolvedStroke =
      spec.stroke !== undefined && spec.stroke !== null
        ? spec.stroke
        : (hasVisibleFill ? fill : undefined);
    const cell = {
      offsetX: spec.offsetX ?? 0,
      w: spec.w ?? VISUAL_STANDARD.cell,
      fill
    };
    if (spec.offsetY !== undefined) cell.offsetY = spec.offsetY;
    if (spec.h !== undefined) cell.h = spec.h;
    if (spec.radius !== undefined) cell.radius = spec.radius;
    if (resolvedStroke !== undefined) {
      cell.stroke = resolvedStroke;
      cell.lineWidth =
        spec.lineWidth !== undefined && spec.lineWidth > 0
          ? spec.lineWidth
          : VISUAL_STANDARD.stroke.cellBorderWidth;
      cell.insetStroke = spec.insetStroke !== undefined ? Boolean(spec.insetStroke) : true;
    } else {
      if (spec.lineWidth !== undefined) cell.lineWidth = spec.lineWidth;
      if (spec.insetStroke) cell.insetStroke = true;
    }
    if (spec.text !== undefined) cell.text = spec.text;
    if (spec.textAlign !== undefined) cell.textAlign = spec.textAlign;
    if (spec.textOffsetX !== undefined) cell.textOffsetX = spec.textOffsetX;
    if (spec.textOffsetY !== undefined) cell.textOffsetY = spec.textOffsetY;
    if (spec.textColor !== undefined) cell.textColor = spec.textColor;
    if (spec.font !== undefined) cell.font = spec.font;
    if (spec.maxWidth !== undefined) cell.maxWidth = spec.maxWidth;
    if (spec.dotColor !== undefined) cell.dotColor = spec.dotColor;
    if (spec.dotR !== undefined) cell.dotR = spec.dotR;
    if (spec.topLabel !== undefined) cell.topLabel = spec.topLabel;
    if (spec.bottomLabel !== undefined) cell.bottomLabel = spec.bottomLabel;
    if (spec.leftLabel !== undefined) cell.leftLabel = spec.leftLabel;
    return cell;
  }

  function recordBox(spec = {}) {
    const rec = {
      id: spec.id,
      x: spec.x ?? 0,
      y: spec.y ?? 0,
      w: spec.w ?? VISUAL_STANDARD.cell,
      h: spec.h ?? VISUAL_STANDARD.cell,
      shape: spec.shape || 'cells',
      alpha: spec.alpha ?? 1,
      interactive: Boolean(spec.interactive),
      cells: spec.cells || []
    };
    if (spec.entityId !== undefined) rec.entityId = spec.entityId;
    if (spec.payload !== undefined) rec.payload = spec.payload;
    if (spec.ringColor !== undefined) rec.ringColor = spec.ringColor;
    if (spec.ringPadding !== undefined) rec.ringPadding = spec.ringPadding;
    if (spec.ringRadius !== undefined) rec.ringRadius = spec.ringRadius;
    if (spec.outlineColor !== undefined) rec.outlineColor = spec.outlineColor;
    if (spec.leftLabel !== undefined) rec.leftLabel = spec.leftLabel;
    if (spec.headerLabel !== undefined) rec.headerLabel = spec.headerLabel;
    if (spec.hitBoxes !== undefined) rec.hitBoxes = spec.hitBoxes;
    if (spec.tooltip !== undefined) rec.tooltip = spec.tooltip;
    if (spec.badges !== undefined) rec.badges = spec.badges;
    if (spec.topTag !== undefined) rec.topTag = spec.topTag;
    if (spec.scale !== undefined) rec.scale = spec.scale;
    return rec;
  }

  function textLabel(spec = {}) {
    const ov = {
      id: spec.id,
      kind: 'textLabel',
      text: String(spec.text ?? ''),
      x: spec.x ?? 0,
      y: spec.y ?? 0,
      font: spec.font || `18px ${FONT_CODE}`,
      color: spec.color,
      align: spec.align || 'center',
      baseline: spec.baseline || 'alphabetic'
    };
    if (spec.maxWidth !== undefined) ov.maxWidth = spec.maxWidth;
    if (spec.alpha !== undefined) ov.alpha = spec.alpha;
    return ov;
  }

  function floatingText(spec = {}) {
    return {
      id: spec.id,
      kind: 'floatingText',
      x1: spec.x1,
      y1: spec.y1,
      x2: spec.x2,
      y2: spec.y2,
      progress: spec.progress,
      text: String(spec.text ?? ''),
      font: spec.font,
      color: spec.color
    };
  }

  function pointerDot(spec = {}) {
    const dot = {
      x: spec.x ?? 0,
      y: spec.y ?? 0,
      r: spec.r ?? VISUAL_STANDARD.dotR,
      color: spec.color,
      alpha: spec.alpha ?? 1
    };
    if (spec.id !== undefined) dot.id = spec.id;
    return dot;
  }

  function connector(spec = {}) {
    const con = {
      id: spec.id,
      route: spec.route || 'straight',
      color: spec.color,
      lineWidth: spec.lineWidth ?? VISUAL_STANDARD.stroke.normalWidth,
      alpha: spec.alpha ?? 1
    };
    if (spec.x1 !== undefined) con.x1 = spec.x1;
    if (spec.y1 !== undefined) con.y1 = spec.y1;
    if (spec.x2 !== undefined) con.x2 = spec.x2;
    if (spec.y2 !== undefined) con.y2 = spec.y2;
    if (spec.points !== undefined) con.points = spec.points;
    if (spec.cpX !== undefined) con.cpX = spec.cpX;
    if (spec.cpY !== undefined) con.cpY = spec.cpY;
    if (spec.amount !== undefined) con.amount = spec.amount;
    if (spec.offset !== undefined) con.offset = spec.offset;
    if (spec.below !== undefined) con.below = spec.below;
    if (spec.head !== undefined) con.head = spec.head;
    if (spec.showHead !== undefined) con.showHead = spec.showHead;
    if (spec.dashed !== undefined) con.dashed = spec.dashed;
    if (spec.cornerRadius !== undefined) con.cornerRadius = spec.cornerRadius;
    if (spec.lineCap !== undefined) con.lineCap = spec.lineCap;
    if (spec.lineJoin !== undefined) con.lineJoin = spec.lineJoin;
    if (spec.roundCap !== undefined) con.roundCap = spec.roundCap;
    if (spec.perpSize !== undefined) con.perpSize = spec.perpSize;
    return con;
  }

  function pointerArrow(spec = {}) {
    const detourThreshold = spec.detourThreshold ?? VISUAL_STANDARD.stroke.detourThreshold;
    const detourOffset = spec.detourOffset ?? VISUAL_STANDARD.stroke.detourOffset;
    const detourAmount = spec.detourAmount ?? 0;
    const defaultHead = spec.head ?? VISUAL_STANDARD.stroke.arrowHeadLength;

    if (spec.points) {
      return connector({
        ...spec,
        route: 'polyline',
        head: defaultHead,
        showHead: spec.showHead !== undefined ? spec.showHead : true
      });
    }

    if (Math.abs(detourAmount) > detourThreshold) {
      if (spec.detourMode === 'polyline') {
        return connector({
          ...spec,
          route: 'polyline',
          points: detourPoints(spec.x1, spec.y1, spec.x2, spec.y2, detourAmount, detourOffset),
          head: defaultHead,
          showHead: spec.showHead !== undefined ? spec.showHead : true
        });
      }
      return connector({
        ...spec,
        route: 'detour',
        amount: detourAmount,
        offset: detourOffset,
        head: defaultHead
      });
    }

    return connector({
      ...spec,
      route: spec.route || 'straight',
      head: defaultHead
    });
  }

  function flashOverlay(kind, spec = {}) {
    return {
      ...spec,
      kind
    };
  }

  // ---------------------------------------------------------------------------
  // LAYER 2: Typed Cells, Labels & Standalone Pointer Variables
  // ---------------------------------------------------------------------------

  function labeledCell(cellSpec, labelOpts = {}) {
    const next = { ...cellSpec };
    if (labelOpts.topLabel !== undefined) next.topLabel = labelOpts.topLabel;
    if (labelOpts.bottomLabel !== undefined) next.bottomLabel = labelOpts.bottomLabel;
    if (labelOpts.leftLabel !== undefined) next.leftLabel = labelOpts.leftLabel;
    return next;
  }

  function indexedCell(cellSpec, index, labelOpts = {}, theme) {
    const tl = {
      text: String(index),
      offsetY: labelOpts.offsetY ?? 13,
      font: labelOpts.font || VISUAL_STANDARD.fonts.indexLabel,
      color: labelOpts.color ?? theme?.TEXT_DARK
    };
    if (labelOpts.offsetX !== undefined) tl.offsetX = labelOpts.offsetX;
    if (labelOpts.baseline !== undefined) tl.baseline = labelOpts.baseline;
    if (labelOpts.alpha !== undefined) tl.alpha = labelOpts.alpha;
    return labeledCell(cellSpec, { topLabel: tl });
  }

  function valueCell(theme, spec = {}) {
    const val = spec.uninitialized ? (spec.uninitializedText ?? '?') : (spec.value ?? '');
    const str = val === null || val === undefined ? '' : String(val);
    const semanticType = spec.uninitialized
      ? 'uninitialized'
      : (spec.valueType || (spec.isWarm ? 'string' : 'int'));
    const typeStyle = resolveSemanticTypeStyle(theme, semanticType, {
      value: str,
      isWrite: spec.isWrite,
      isWarm: spec.isWarm,
      baseFontSize: spec.baseFontSize ?? 28,
      fontSize: spec.fontSize,
      fontMode: spec.fontMode || 'ratio',
      uninitializedText: spec.uninitializedText
    });

    const baseSize = spec.baseFontSize ?? 28;
    const fontSize = spec.fontSize ?? valueFontSize(str, baseSize, spec.fontMode || 'ratio');
    const fontWeight = spec.fontWeight ?? (spec.uninitialized ? 600 : 700);
    const fill = spec.fill !== undefined ? spec.fill : typeStyle.fill;
    const textColor =
      spec.textColor !== undefined
        ? spec.textColor
        : spec.isWrite
          ? theme.RED
          : typeStyle.textColor;
    const resolvedFont =
      spec.font ||
      (spec.valueType
        ? typeStyle.font
        : `${fontWeight} ${fontSize}px ${FONT_VALUE}`);

    let cell = rectCell({
      offsetX: spec.offsetX ?? 0,
      offsetY: spec.offsetY,
      w: spec.w ?? VISUAL_STANDARD.cell,
      h: spec.h,
      radius: spec.radius ?? VISUAL_STANDARD.radius,
      fill,
      stroke: spec.stroke,
      lineWidth: spec.lineWidth,
      insetStroke: spec.insetStroke,
      text: str,
      textAlign: spec.textAlign,
      textOffsetX: spec.textOffsetX,
      textOffsetY: spec.textOffsetY,
      textColor,
      font: resolvedFont,
      maxWidth: spec.maxWidth
    });

    if (spec.topLabel !== undefined || spec.bottomLabel !== undefined || spec.leftLabel !== undefined) {
      cell = labeledCell(cell, spec);
    }
    if (spec.index !== undefined) {
      cell = indexedCell(cell, spec.index, spec.indexLabelOpts || {}, theme);
    }
    return cell;
  }

  function uninitializedCell(theme, spec = {}) {
    return valueCell(theme, {
      ...spec,
      uninitialized: true,
      fill: spec.fill ?? theme.NODE_PTR_BG,
      textColor: spec.textColor ?? theme.TEXT_MUTED,
      baseFontSize: spec.baseFontSize ?? 25
    });
  }

  function pointerCell(theme, spec = {}) {
    const isUninit = spec.state === 'uninitialized' || spec.uninitialized === true;
    const col = spec.dotColor ?? resolvePointerColor(theme, spec);
    const showInlineDot = !isUninit && !spec.externalDot && spec.showDot !== false;

    let cell = rectCell({
      offsetX: spec.offsetX ?? 0,
      offsetY: spec.offsetY,
      w: spec.w ?? VISUAL_STANDARD.cell,
      h: spec.h,
      radius: spec.radius ?? VISUAL_STANDARD.radius,
      fill: spec.fill ?? theme.NODE_PTR_BG,
      stroke: spec.stroke,
      lineWidth: spec.lineWidth,
      insetStroke: spec.insetStroke,
      dotColor: showInlineDot ? col : undefined,
      dotR: showInlineDot ? (spec.dotR ?? VISUAL_STANDARD.dotR) : undefined
    });

    if (spec.topLabel !== undefined || spec.bottomLabel !== undefined || spec.leftLabel !== undefined) {
      cell = labeledCell(cell, spec);
    }
    if (spec.index !== undefined) {
      cell = indexedCell(cell, spec.index, spec.indexLabelOpts || {}, theme);
    }
    return cell;
  }

  function nullCell(theme, spec = {}) {
    return pointerCell(theme, { ...spec, state: 'null' });
  }

  function standaloneValueBox(theme, spec = {}) {
    const w = spec.w ?? VISUAL_STANDARD.cell;
    const h = spec.h ?? VISUAL_STANDARD.cell;
    const cell = valueCell(theme, {
      ...spec,
      offsetX: 0,
      offsetY: 0,
      w,
      h: spec.cellH ?? h
    });
    const rec = recordBox({
      id: spec.id,
      entityId: spec.entityId,
      payload: spec.payload,
      x: spec.x ?? 0,
      y: spec.y ?? 0,
      w,
      h,
      scale: spec.scale,
      alpha: spec.alpha ?? 1,
      interactive: Boolean(spec.interactive),
      ringColor: spec.ringColor,
      ringPadding: spec.ringPadding,
      ringRadius: spec.ringRadius,
      leftLabel: spec.recordLeftLabel,
      headerLabel: spec.headerLabel,
      hitBoxes: spec.hitBoxes,
      tooltip: spec.tooltip,
      cells: [cell]
    });
    return rec;
  }

  function pointerVariable(theme, spec = {}) {
    const isHandle = spec.variant === 'handle';
    const w = spec.w ?? VISUAL_STANDARD.cell;
    const h = spec.h ?? VISUAL_STANDARD.cell;
    const x = spec.x ?? 0;
    const y = spec.y ?? 0;
    const alpha = spec.alpha ?? 1;
    const state = spec.state || (spec.uninitialized ? 'uninitialized' : 'active');
    const isUninit = state === 'uninitialized';

    const fill = spec.fill ?? (isHandle ? theme.HANDLE_BG : theme.NODE_PTR_BG);
    const defaultArrowCol = isHandle ? theme.HANDLE_ARROW : theme.PTR_BLUE;
    const col = spec.color ?? resolvePointerColor(theme, { ...spec, defaultColor: defaultArrowCol });
    const dotR = spec.dotR ?? VISUAL_STANDARD.dotR;
    const dotOffsetX = spec.dotOffsetX ?? 0;
    const dotOffsetY = spec.dotOffsetY ?? 0;
    const dotCenterX = spec.dotAnchorX ?? (x + w / 2 + dotOffsetX);
    const dotCenterY = spec.dotAnchorY ?? (y + h / 2 + dotOffsetY);
    const dotAlpha = spec.dotAlpha ?? 1;
    const showDot = !isUninit && spec.showDot !== false && dotAlpha > 0.01;

    const labelPos = spec.labelPosition || 'top';
    const labelFont =
      spec.labelFont ||
      (isHandle ? VISUAL_STANDARD.fonts.handleLabel : VISUAL_STANDARD.fonts.pointerLabel);
    const labelColor = spec.labelColor ?? theme.TEXT_DARK;

    const out = {
      pointer: null,
      record: null,
      dot: null,
      connector: null,
      overlays: []
    };

    if (spec.renderAs === 'record') {
      out.record = recordBox({
        id: spec.id,
        x,
        y,
        w,
        h,
        alpha,
        interactive: false,
        leftLabel: spec.label
          ? {
              text: spec.label,
              offsetX: spec.labelOffsetX ?? -10,
              offsetY: spec.labelOffsetY ?? h / 2,
              font: labelFont,
              color: labelColor
            }
          : undefined,
        cells: [
          pointerCell(theme, {
            offsetX: spec.cellOffsetX ?? 0,
            offsetY: spec.cellOffsetY ?? 0,
            w: spec.cellW ?? w,
            h: spec.cellH ?? h,
            radius: spec.radius ?? 7,
            fill,
            state,
            externalDot: spec.externalDot,
            dotColor: col,
            dotR
          })
        ]
      });
      if (showDot && spec.externalDot) {
        out.dot = pointerDot({
          id: spec.dotId ?? (spec.id ? `dot:${spec.id}` : undefined),
          x: dotCenterX,
          y: dotCenterY,
          r: dotR,
          color: col,
          alpha: alpha * dotAlpha
        });
      }
    } else {
      const boxX = x + (spec.boxOffsetX ?? 0);
      const boxY = y + (spec.boxOffsetY ?? 0);
      const boxW = spec.boxW ?? w;
      const boxH = spec.boxH ?? h;
      const ptr = {
        id: spec.id,
        label: spec.label,
        labelPosition: labelPos,
        labelOffsetX: spec.labelOffsetX ?? (labelPos === 'left' ? -12 : w / 2),
        labelOffsetY: spec.labelOffsetY ?? (labelPos === 'left' ? h / 2 : -14),
        labelFont,
        labelColor,
        x: boxX,
        y: boxY,
        w: boxW,
        h: boxH,
        fill,
        stroke: spec.stroke ?? fill,
        lineWidth: spec.cellLineWidth ?? VISUAL_STANDARD.stroke.cellBorderWidth,
        insetStroke: true,
        radius: spec.radius ?? VISUAL_STANDARD.radius,
        alpha,
        showDot: showDot && !spec.externalDot
      };
      if (spec.labelBaseline !== undefined) ptr.labelBaseline = spec.labelBaseline;
      if (ptr.showDot) {
        ptr.dotColor = col;
        ptr.dotR = dotR;
        if (spec.boxDotOffsetX !== undefined) ptr.dotOffsetX = spec.boxDotOffsetX;
        if (spec.boxDotOffsetY !== undefined) ptr.dotOffsetY = spec.boxDotOffsetY;
      }
      out.pointer = ptr;

      if (showDot && spec.externalDot) {
        out.dot = pointerDot({
          id: spec.dotId ?? (spec.id ? `dot:${spec.id}` : undefined),
          x: dotCenterX,
          y: dotCenterY,
          r: dotR,
          color: col,
          alpha: alpha * dotAlpha
        });
      }
    }

    const tx = spec.target?.x ?? spec.tipX;
    const ty = spec.target?.y ?? spec.tipY;
    if (!isUninit && tx !== undefined && ty !== undefined) {
      out.connector = pointerArrow({
        id: spec.arrowId ?? (spec.id ? `${spec.id}:arrow` : undefined),
        route: spec.route,
        points: spec.points,
        detourAmount: spec.detourAmount,
        detourOffset: spec.detourOffset,
        detourThreshold: spec.detourThreshold,
        detourMode: spec.detourMode,
        x1: dotCenterX,
        y1: dotCenterY,
        x2: tx,
        y2: ty,
        color: spec.arrowColor ?? col,
        lineWidth: spec.lineWidth ?? VISUAL_STANDARD.stroke.normalWidth,
        head: spec.head ?? VISUAL_STANDARD.stroke.arrowHeadLength,
        showHead: spec.showHead,
        dashed: spec.dashed ?? state === 'dangling',
        alpha
      });
    }

    if (spec.flash) {
      out.overlays.push(
        flashOverlay('circleFlash', {
          id: spec.flashId ?? (spec.id ? `flash:${spec.id}` : undefined),
          x: spec.flashX ?? dotCenterX,
          y: spec.flashY ?? dotCenterY,
          r: spec.flashRadius ?? VISUAL_STANDARD.flashRadius
        })
      );
    }

    if (spec.cross) {
      out.overlays.push(
        flashOverlay('cross', {
          id: spec.crossId ?? (spec.id ? `cross:${spec.id}` : undefined),
          x,
          y,
          w,
          h
        })
      );
    }

    return out;
  }

  const api = {
    VISUAL_STANDARD,
    FONT_VALUE,
    FONT_CODE,
    valueFontSize,
    treeStructValWidth,
    stringFontSize,
    resolvePointerColor,
    resolveSemanticTypeStyle,
    resolveSemanticColor,
    detourPoints,
    createSceneCanvas,
    // Layer 1
    rectCell,
    recordBox,
    textLabel,
    floatingText,
    pointerDot,
    connector,
    pointerArrow,
    flashOverlay,
    // Layer 2
    labeledCell,
    indexedCell,
    valueCell,
    uninitializedCell,
    pointerCell,
    nullCell,
    standaloneValueBox,
    pointerVariable
  };

  core.VISUAL_STANDARD = VISUAL_STANDARD;
  core.createSceneCanvas = createSceneCanvas;
  core.visualPrimitives = api;
  visual.STANDARD = VISUAL_STANDARD;
  visual.primitives = api;
})(globalThis);
