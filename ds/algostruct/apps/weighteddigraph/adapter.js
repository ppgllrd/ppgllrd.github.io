(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const wd = (domains.weighteddigraph = domains.weighteddigraph || {});

  function getNodeCircleStyle(theme, role) {
    switch (role) {
      case 'ACTIVE':
        return { fill: theme.WARM_CELL_BG, stroke: theme.PATH_EDGE, text: theme.VAL_TEXT };
      case 'NEW':
      case 'FOUND':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN, text: theme.VAL_TEXT };
      case 'MODIFIED':
        return { fill: theme.DICT_VAL_BG, stroke: theme.PATH_EDGE, text: theme.VAL_TEXT };
      case 'DELETE':
        return { fill: theme.EMPTY_FILL, stroke: theme.RED, text: theme.VAL_TEXT };
      default:
        return { fill: theme.NODE_VAL_BG, stroke: theme.NODE_VAL_STROKE, text: theme.VAL_TEXT };
    }
  }

  function getKeyHighlightStyle(theme, role) {
    switch (role) {
      case 'ACTIVE':
        return { fill: theme.WARM_CELL_BG, stroke: theme.PATH_EDGE };
      case 'NEW':
      case 'FOUND':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN };
      case 'MODIFIED':
        return { fill: theme.DICT_VAL_BG, stroke: theme.PATH_EDGE };
      case 'DELETE':
        return { fill: theme.EMPTY_FILL, stroke: theme.RED };
      default:
        return null;
    }
  }

  function getDictCapsuleStyle(theme, role, isEmpty) {
    switch (role) {
      case 'ACTIVE':
        return { fill: theme.WARM_CELL_BG, stroke: theme.PATH_EDGE };
      case 'NEW':
      case 'FOUND':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN };
      case 'MODIFIED':
        return { fill: theme.DICT_VAL_BG, stroke: theme.PATH_EDGE };
      case 'DELETE':
        return { fill: theme.EMPTY_FILL, stroke: theme.RED };
      default:
        return isEmpty
          ? { fill: theme.EMPTY_FILL, stroke: theme.EMPTY_STROKE }
          : { fill: theme.NODE_PTR_BG, stroke: theme.NODE_PTR_BORDER };
    }
  }

  function getTokenHighlightStyle(theme, role, isEdgeHovered = false) {
    if (isEdgeHovered && !role) {
      return { fill: theme.WARM_CELL_BG, stroke: theme.RING_FOCUS, lineWidth: 2.2 };
    }
    switch (role) {
      case 'ACTIVE':
        return { fill: theme.WARM_CELL_BG, stroke: theme.PATH_EDGE, lineWidth: 1.9 };
      case 'NEW':
      case 'FOUND':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN, lineWidth: 1.9 };
      case 'MODIFIED':
        return { fill: theme.DICT_VAL_BG, stroke: theme.PATH_EDGE, lineWidth: 1.9 };
      case 'DELETE':
        return { fill: theme.EMPTY_FILL, stroke: theme.RED, lineWidth: 1.9 };
      default:
        return null;
    }
  }

  function getConnectorStyle(theme, role, isHovered = false) {
    if (isHovered) {
      return { color: theme.RING_FOCUS, lineWidth: 4.4 };
    }
    switch (role) {
      case 'NEW':
      case 'FOUND':
        return { color: theme.GREEN, lineWidth: 3.8 };
      case 'DELETE':
        return { color: theme.RED, lineWidth: 3.8 };
      case 'ACTIVE':
      case 'MODIFIED':
        return { color: theme.PATH_EDGE, lineWidth: 3.6 };
      default:
        return { color: theme.PTR_BLUE, lineWidth: 2.5 };
    }
  }

  function getWeightPillStyle(theme, role, isHovered = false) {
    if (isHovered) {
      return {
        fill: theme.WARM_CELL_BG,
        stroke: theme.RING_FOCUS,
        text: theme.TEXT_DARK,
        lineWidth: 2.4
      };
    }
    switch (role) {
      case 'NEW':
      case 'FOUND':
        return {
          fill: theme.NODE_VAL_BG,
          stroke: theme.GREEN,
          text: theme.TEXT_DARK,
          lineWidth: 2.1
        };
      case 'DELETE':
        return {
          fill: theme.EMPTY_FILL,
          stroke: theme.RED,
          text: theme.RED,
          lineWidth: 2.1
        };
      case 'ACTIVE':
      case 'MODIFIED':
        return {
          fill: theme.WARM_CELL_BG,
          stroke: theme.PATH_EDGE,
          text: theme.TEXT_DARK,
          lineWidth: 2.1
        };
      default:
        return {
          fill: theme.PILL_BG,
          stroke: theme.PILL_BORDER,
          text: theme.TEXT_DARK,
          lineWidth: 1.6
        };
    }
  }

  function getResultAccent(theme, role) {
    switch (role) {
      case 'new':
      case 'found':
        return theme.POSITIVE_LABEL;
      case 'delete':
        return theme.RED;
      case 'active':
        return theme.PATH_EDGE;
      default:
        return theme.PTR_BLUE;
    }
  }

  function buildVertexTooltip(v, entries, inDeg, theme) {
    const dictStr = wd.formatDict(entries);
    return {
      text: `Vertex ${v}  |  d[${v}] = ${dictStr}  |  out(${v}) = ${(entries || []).length}  |  in(${v}) = ${inDeg}`,
      color: theme.PTR_BLUE
    };
  }

  function parseHoveredEdgeKey(hoveredRecordId) {
    if (!hoveredRecordId || typeof hoveredRecordId !== 'string') return null;
    if (!hoveredRecordId.startsWith('wd-edge-hit:')) return null;
    const eKey = hoveredRecordId.slice('wd-edge-hit:'.length);
    return eKey || null;
  }

  function renderSegmentsLine(scene, vp, theme, idPrefix, startX, y, segments, fontSize, defaultColor, alpha = 1) {
    const charW = fontSize * 0.615;
    let curX = startX;
    segments.forEach((seg, idx) => {
      const txt = String(seg.text ?? '');
      if (!txt) return;
      const col =
        seg.role === 'vertex'
          ? theme.VAL_TEXT
          : seg.role === 'op'
            ? theme.PTR_BLUE
            : seg.role === 'muted'
              ? theme.EMPTY_TEXT
              : defaultColor;
      const weight = seg.role === 'vertex' || seg.role === 'op' ? '700' : '600';
      const segW = txt.length * charW;
      scene.addOverlay(
        vp.textLabel({
          id: `${idPrefix}:s${idx}`,
          text: txt,
          x: curX + segW / 2,
          y,
          font: `${weight} ${fontSize}px ${vp.FONT_CODE}`,
          color: col,
          align: 'center',
          baseline: 'middle',
          alpha
        })
      );
      curX += segW;
    });
    return curX - startX;
  }

  function renderColoredTupleText(scene, vp, theme, idPrefix, cx, cy, rawStr, fontSize, alpha = 1) {
    const str = String(rawStr ?? '');
    const charW = fontSize * 0.62;
    const entryMatch = /^([A-Z][A-Z0-9]{0,2})\s*→\s*(-?\d+)$/.exec(str);
    const pairMatch = /^\(([A-Z][A-Z0-9]{0,2}),\s*(-?\d+)\)$/.exec(str);
    const diEdgeMatch = /^\(([A-Z][A-Z0-9]{0,2})\s*→\s*([A-Z][A-Z0-9]{0,2}),\s*(-?\d+)\)$/.exec(str);
    const termMatch = /^([A-Z][A-Z0-9]{0,2}):(\d+)$/.exec(str);
    const isVertexToken = /^[A-Z][A-Z0-9]{0,2}$/.test(str);

    let pieces = null;
    if (entryMatch) {
      pieces = [
        { text: entryMatch[1], color: theme.VAL_TEXT },
        { text: ' → ', color: theme.PTR_BLUE },
        { text: entryMatch[2], color: theme.TEXT_DARK }
      ];
    } else if (pairMatch) {
      pieces = [
        { text: '(', color: theme.TEXT_DARK },
        { text: pairMatch[1], color: theme.VAL_TEXT },
        { text: ', ', color: theme.TEXT_DARK },
        { text: pairMatch[2], color: theme.TEXT_DARK },
        { text: ')', color: theme.TEXT_DARK }
      ];
    } else if (diEdgeMatch) {
      pieces = [
        { text: '(', color: theme.TEXT_DARK },
        { text: diEdgeMatch[1], color: theme.VAL_TEXT },
        { text: ' → ', color: theme.PTR_BLUE },
        { text: diEdgeMatch[2], color: theme.VAL_TEXT },
        { text: ', ', color: theme.TEXT_DARK },
        { text: diEdgeMatch[3], color: theme.TEXT_DARK },
        { text: ')', color: theme.TEXT_DARK }
      ];
    } else if (termMatch) {
      pieces = [
        { text: termMatch[1], color: theme.VAL_TEXT },
        { text: `:${termMatch[2]}`, color: theme.TEXT_DARK }
      ];
    } else {
      scene.addOverlay(
        vp.textLabel({
          id: `${idPrefix}:txt`,
          text: str,
          x: cx,
          y: cy,
          font: `700 ${fontSize}px ${vp.FONT_CODE}`,
          color: isVertexToken ? theme.VAL_TEXT : theme.TEXT_DARK,
          align: 'center',
          baseline: 'middle',
          alpha
        })
      );
      return;
    }

    const totalW = pieces.reduce((acc, p) => acc + p.text.length * charW, 0);
    let curX = cx - totalW / 2;
    pieces.forEach((p, idx) => {
      const pw = p.text.length * charW;
      scene.addOverlay(
        vp.textLabel({
          id: `${idPrefix}:p${idx}`,
          text: p.text,
          x: curX + pw / 2,
          y: cy,
          font: `700 ${fontSize}px ${vp.FONT_CODE}`,
          color: p.color,
          align: 'center',
          baseline: 'middle',
          alpha
        })
      );
      curX += pw;
    });
  }

  function renderQuerySetBar(scene, vp, theme, resultBox, querySet) {
    const baseY = resultBox.y + 42;
    const labelStr = querySet.label || 'Result =';
    const items = querySet.items || [];
    const startX = resultBox.x + 12;

    if (querySet.candidate || querySet.statusTag) {
      const topY = resultBox.y + 13;
      let cx = startX;
      if (querySet.candidate) {
        const prefixText =
          querySet.op === 'edges'
            ? 'Weighted DiEdge:'
            : querySet.op === 'successors' || querySet.op === 'predecessors'
              ? 'Entry:'
              : 'Key:';
        scene.addOverlay(
          vp.textLabel({
            id: 'wd-qset:cand-prefix',
            text: prefixText,
            x: cx,
            y: topY,
            font: `600 13px ${vp.FONT_VALUE}`,
            color: theme.TEXT_MUTED,
            align: 'left',
            baseline: 'middle'
          })
        );
        cx += querySet.op === 'edges' ? 113 : querySet.op === 'successors' || querySet.op === 'predecessors' ? 48 : 38;

        const candW = Math.max(36, querySet.candidate.length * 8.6 + 16);
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'wd-qset:cand-bg',
            x: cx,
            y: topY - 12,
            w: candW,
            h: 24,
            radius: 7,
            fill: theme.WARM_CELL_BG,
            stroke: null,
            lineWidth: 0
          })
        );
        renderColoredTupleText(scene, vp, theme, 'wd-qset:cand', cx + candW / 2, topY, querySet.candidate, 13, 1);
        cx += candW + 12;
      }

      if (querySet.statusTag) {
        const isMatch = querySet.activeMode === 'MATCH';
        const isNew = querySet.activeMode === 'NEW';
        const chipFill = isNew ? theme.NODE_VAL_BG : isMatch ? theme.WARM_CELL_BG : theme.NODE_PTR_BG;
        const chipTextCol = isNew ? theme.POSITIVE_LABEL : isMatch ? theme.EMPTY_TEXT : theme.PTR_BLUE;
        const tagLen = querySet.statusSegments
          ? querySet.statusSegments.reduce((s, seg) => s + String(seg.text || '').length, 0)
          : querySet.statusTag.length;
        const chipW = Math.max(82, tagLen * 8.0 + 18);
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'wd-qset:tag-bg',
            x: cx,
            y: topY - 12,
            w: chipW,
            h: 24,
            radius: 7,
            fill: chipFill,
            stroke: null,
            lineWidth: 0
          })
        );
        if (querySet.statusSegments && querySet.statusSegments.length > 0) {
          const innerW = tagLen * (12.5 * 0.615);
          renderSegmentsLine(
            scene,
            vp,
            theme,
            'wd-qset:tag',
            cx + (chipW - innerW) / 2,
            topY,
            querySet.statusSegments,
            12.5,
            chipTextCol,
            1
          );
        } else {
          scene.addOverlay(
            vp.textLabel({
              id: 'wd-qset:tag-txt',
              text: querySet.statusTag,
              x: cx + chipW / 2,
              y: topY,
              font: `700 12.5px ${vp.FONT_CODE}`,
              color: chipTextCol,
              align: 'center',
              baseline: 'middle'
            })
          );
        }
      }
    }

    scene.addOverlay(
      vp.textLabel({
        id: 'wd-qset:label',
        text: labelStr,
        x: startX,
        y: baseY,
        font: `700 15px ${vp.FONT_CODE}`,
        color: theme.PTR_BLUE,
        align: 'left',
        baseline: 'middle'
      })
    );

    let curX = startX + labelStr.length * 9.3 + 10;
    if (items.length === 0) {
      scene.addOverlay(
        vp.textLabel({
          id: 'wd-qset:empty',
          text: querySet.countValue !== undefined ? String(querySet.countValue) : '∅',
          x: curX + 8,
          y: baseY,
          font: `700 16.5px ${vp.FONT_CODE}`,
          color: querySet.countValue !== undefined ? theme.TEXT_DARK : theme.EMPTY_TEXT,
          align: 'center',
          baseline: 'middle'
        })
      );
      return;
    }

    const showBraces =
      querySet.op === 'vertices' ||
      querySet.op === 'edges' ||
      querySet.op === 'successors' ||
      querySet.op === 'predecessors' ||
      querySet.op === 'numVertices' ||
      querySet.op === 'outDegree' ||
      querySet.op === 'inDegree';
    const countSuffix =
      (querySet.op === 'numVertices' || querySet.op === 'outDegree' || querySet.op === 'inDegree') &&
      querySet.countValue !== undefined
        ? `  →  ${querySet.countValue}`
        : '';
    const maxAvail = resultBox.x + resultBox.w - curX - 24 - countSuffix.length * 9;
    const rawEstW =
      (showBraces ? 26 : 6) +
      items.reduce((acc, it) => acc + it.length * 9 + 14, 0) +
      Math.max(0, items.length - 1) * 12;
    const fontSize = rawEstW > maxAvail ? Math.max(10.0, 14.0 * (maxAvail / rawEstW)) : 14.0;
    const charW = fontSize * 0.62;

    if (showBraces) {
      scene.addOverlay(
        vp.textLabel({
          id: 'wd-qset:lbrace',
          text: '{',
          x: curX + 5,
          y: baseY,
          font: `700 ${fontSize + 1}px ${vp.FONT_CODE}`,
          color: theme.TEXT_DARK,
          align: 'center',
          baseline: 'middle'
        })
      );
      curX += 14;
    }

    items.forEach((itemStr, idx) => {
      const itemW = Math.max(24, itemStr.length * charW + 10);
      const isHighlighted = idx === querySet.activeIndex;
      if (isHighlighted) {
        const isMatch = querySet.activeMode === 'MATCH';
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: `wd-qset:hl:${idx}`,
            x: curX,
            y: baseY - 12,
            w: itemW,
            h: 24,
            radius: 7,
            fill: isMatch ? theme.WARM_CELL_BG : theme.NODE_VAL_BG,
            stroke: isMatch ? theme.PATH_EDGE : theme.GREEN,
            lineWidth: 1.8
          })
        );
      }
      renderColoredTupleText(scene, vp, theme, `wd-qset:item:${idx}`, curX + itemW / 2, baseY, itemStr, fontSize, 1);
      curX += itemW;
      if (idx < items.length - 1) {
        const isPlus = querySet.op === 'numEdges';
        scene.addOverlay(
          vp.textLabel({
            id: `wd-qset:comma:${idx}`,
            text: isPlus ? '+' : ',',
            x: curX + 5,
            y: baseY + (isPlus ? 0 : 1),
            font: `700 ${fontSize}px ${vp.FONT_CODE}`,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'middle'
          })
        );
        curX += isPlus ? 12 : 10;
      }
    });

    if (showBraces) {
      scene.addOverlay(
        vp.textLabel({
          id: 'wd-qset:rbrace',
          text: '}',
          x: curX + 7,
          y: baseY,
          font: `700 ${fontSize + 1}px ${vp.FONT_CODE}`,
          color: theme.TEXT_DARK,
          align: 'center',
          baseline: 'middle'
        })
      );
      curX += 16;
    }

    if (countSuffix) {
      scene.addOverlay(
        vp.textLabel({
          id: 'wd-qset:count-suffix',
          text: countSuffix,
          x: curX + 4,
          y: baseY,
          font: `700 15px ${vp.FONT_CODE}`,
          color: theme.POSITIVE_LABEL,
          align: 'left',
          baseline: 'middle'
        })
      );
    }
  }

  const WeightedDiGraphSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const { GEOM } = wd;

      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const scene = core.createSceneCanvas();
      if (!snapA || !snapA.state) {
        return scene.build();
      }

      const isMorphing = Boolean(snapB && snapB.state);
      const refA = snapA;
      const refB = isMorphing ? snapB : snapA;
      const effT = isMorphing ? t : 1;
      const refSnap = effT > 0.5 ? refB : refA;

      const stA = refA.state;
      const stB = refB.state;
      const stRef = refSnap.state;
      const resA = refA.resolved;
      const resB = refB.resolved;

      const metaA = refA.meta || {};
      const metaB = refB.meta || {};
      const meta = refSnap.meta || {};

      const hiddenVertsA = new Set(metaA.hiddenVertices || []);
      const hiddenVertsB = new Set(metaB.hiddenVertices || []);
      const hiddenEdgesA = new Set(metaA.hiddenEdges || []);
      const hiddenEdgesB = new Set(metaB.hiddenEdges || []);
      const hiddenDictTokensA = metaA.hiddenDictTokens || {};
      const hiddenDictTokensB = metaB.hiddenDictTokens || {};

      const nodeRoles = meta.nodeRoles || {};
      const keyRoles = meta.keyRoles || {};
      const dictRoles = meta.dictRoles || {};
      const tokenRoles = meta.tokenRoles || {};
      const arrowRoles = meta.arrowRoles || {};
      const edgeRoles = meta.edgeRoles || {};
      const flashNodes = new Set(meta.flashNodes || []);
      const flashKeys = new Set(meta.flashKeys || []);
      const crossKeys = new Set(meta.crossKeys || []);
      const crossDicts = new Set(meta.crossDicts || []);
      const crossNodes = new Set(meta.crossNodes || []);
      const crossTokensMap = meta.crossTokens || {};
      const crossEdges = new Set(meta.crossEdges || []);

      const hoveredEdgeKey = parseHoveredEdgeKey(hoveredRecordId);

      const graphBox = {
        x: core.lerp(resA.graphBox.x, resB.graphBox.x, effT),
        y: core.lerp(resA.graphBox.y, resB.graphBox.y, effT),
        w: core.lerp(resA.graphBox.w, resB.graphBox.w, effT),
        h: core.lerp(resA.graphBox.h, resB.graphBox.h, effT)
      };

      const keysOval = {
        x: core.lerp(resA.keysOval.x, resB.keysOval.x, effT),
        y: core.lerp(resA.keysOval.y, resB.keysOval.y, effT),
        w: core.lerp(resA.keysOval.w, resB.keysOval.w, effT),
        h: core.lerp(resA.keysOval.h, resB.keysOval.h, effT)
      };

      const dictsOval = {
        x: core.lerp(resA.dictsOval.x, resB.dictsOval.x, effT),
        y: core.lerp(resA.dictsOval.y, resB.dictsOval.y, effT),
        w: core.lerp(resA.dictsOval.w, resB.dictsOval.w, effT),
        h: core.lerp(resA.dictsOval.h, resB.dictsOval.h, effT)
      };

      const resultBox = {
        x: core.lerp(resA.resultBox.x, resB.resultBox.x, effT),
        y: core.lerp(resA.resultBox.y, resB.resultBox.y, effT),
        w: core.lerp(resA.resultBox.w, resB.resultBox.w, effT),
        h: core.lerp(resA.resultBox.h, resB.resultBox.h, effT)
      };

      // 1. Flat borderless mathematical oval enclosures matching weightedgraph / directedgraph
      const fillColor = `${theme.INACTIVE_FILL}DD`;
      scene.addRecord(
        vp.recordBox({
          id: 'wd-frame:keys-oval',
          x: keysOval.x,
          y: keysOval.y,
          w: keysOval.w,
          h: keysOval.h,
          interactive: false,
          cells: [
            vp.rectCell({
              offsetX: 0,
              offsetY: 0,
              w: keysOval.w,
              h: keysOval.h,
              radius: Math.floor(keysOval.w / 2),
              fill: fillColor,
              stroke: theme.TRANSPARENT,
              lineWidth: 0
            })
          ]
        })
      );

      scene.addRecord(
        vp.recordBox({
          id: 'wd-frame:dicts-oval',
          x: dictsOval.x,
          y: dictsOval.y,
          w: dictsOval.w,
          h: dictsOval.h,
          interactive: false,
          cells: [
            vp.rectCell({
              offsetX: 0,
              offsetY: 0,
              w: dictsOval.w,
              h: dictsOval.h,
              radius: 112,
              fill: fillColor,
              stroke: theme.TRANSPARENT,
              lineWidth: 0
            })
          ]
        })
      );

      const allVerts = Array.from(
        new Set([...(stA.vertices || []), ...(stB.vertices || [])])
      ).sort((a, b) => a.localeCompare(b));

      const interpVertices = [];
      const interpById = Object.create(null);

      for (const v of allVerts) {
        const na = resA.graphNodes?.[v];
        const nb = resB.graphNodes?.[v];
        const ra = resA.mappingRows?.[v];
        const rb = resB.mappingRows?.[v];

        const visA = na && ra && !hiddenVertsA.has(v) ? 1 : 0;
        const visB = nb && rb && !hiddenVertsB.has(v) ? 1 : 0;

        if (na && nb && ra && rb) {
          const alpha = isMorphing ? core.lerp(visA, visB, effT) : visB;
          const item = {
            id: v,
            alpha,
            ra,
            rb,
            gx: core.lerp(na.x, nb.x, effT),
            gy: core.lerp(na.y, nb.y, effT),
            cy: core.lerp(ra.cy, rb.cy, effT),
            keyX: core.lerp(ra.keyX, rb.keyX, effT),
            keyW: core.lerp(ra.keyW, rb.keyW, effT),
            keyH: core.lerp(ra.keyH, rb.keyH, effT),
            keyCenterX: core.lerp(ra.keyCenterX, rb.keyCenterX, effT),
            dictX: core.lerp(ra.dictX, rb.dictX, effT),
            dictY: core.lerp(ra.dictY, rb.dictY, effT),
            dictW: core.lerp(ra.dictW, rb.dictW, effT),
            dictH: core.lerp(ra.dictH, rb.dictH, effT),
            arrowX1: core.lerp(ra.arrowX1, rb.arrowX1, effT),
            arrowX2: core.lerp(ra.arrowX2, rb.arrowX2, effT)
          };
          interpVertices.push(item);
          interpById[v] = item;
        } else if (nb && rb) {
          const alpha = visB ? Math.min(1, effT * 1.55) : 0;
          const item = {
            id: v,
            alpha,
            ra: rb,
            rb,
            gx: nb.x,
            gy: nb.y,
            cy: rb.cy,
            keyX: rb.keyX,
            keyW: rb.keyW,
            keyH: rb.keyH,
            keyCenterX: rb.keyCenterX,
            dictX: rb.dictX,
            dictY: rb.dictY,
            dictW: rb.dictW,
            dictH: rb.dictH,
            arrowX1: rb.arrowX1,
            arrowX2: rb.arrowX2
          };
          interpVertices.push(item);
          interpById[v] = item;
        } else if (na && ra && effT < 0.88) {
          const alpha = visA ? Math.max(0, 1 - effT * 1.35) : 0;
          const item = {
            id: v,
            alpha,
            ra,
            rb: ra,
            gx: na.x,
            gy: na.y,
            cy: ra.cy,
            keyX: ra.keyX,
            keyW: ra.keyW,
            keyH: ra.keyH,
            keyCenterX: ra.keyCenterX,
            dictX: ra.dictX,
            dictY: ra.dictY,
            dictW: ra.dictW,
            dictH: ra.dictH,
            arrowX1: ra.arrowX1,
            arrowX2: ra.arrowX2
          };
          interpVertices.push(item);
          interpById[v] = item;
        }
      }

      // 2. Directed weighted edges (straight, curved antiparallel arcs, self-loops) + weight pills
      const edgesA = new Map(wd.listEdges(stA).map(e => [wd.makeEdgeKey(e[0], e[1]), e]));
      const edgesB = new Map(wd.listEdges(stB).map(e => [wd.makeEdgeKey(e[0], e[1]), e]));
      const allEdgeKeys = Array.from(new Set([...edgesA.keys(), ...edgesB.keys()])).sort();
      const r = GEOM.nodeRadius;

      for (const eKey of allEdgeKeys) {
        const edgeRef = (effT > 0.5 ? edgesB.get(eKey) : edgesA.get(eKey)) || edgesB.get(eKey) || edgesA.get(eKey);
        if (!edgeRef) continue;
        const [u, v, wVal] = edgeRef;
        const nodeU = interpById[u];
        const nodeV = interpById[v];
        if (!nodeU || !nodeV) continue;

        const visEA = edgesA.has(eKey) && !hiddenEdgesA.has(eKey) ? 1 : 0;
        const visEB = edgesB.has(eKey) && !hiddenEdgesB.has(eKey) ? 1 : 0;
        const edgeAlpha = Math.min(
          isMorphing ? core.lerp(visEA, visEB, effT) : visEB,
          nodeU.alpha,
          nodeV.alpha
        );
        if (edgeAlpha <= 0.02) continue;

        const edgeHitId = `wd-edge-hit:${eKey}`;
        const isEdgeHovered = hoveredEdgeKey === eKey;
        const style = getConnectorStyle(theme, edgeRoles[eKey], isEdgeHovered);
        const wStr = String(wVal);
        const pillW = Math.max(26, wStr.length * 9 + 14);
        const pillH = 22;
        const pStyle = getWeightPillStyle(theme, edgeRoles[eKey], isEdgeHovered);

        if (u === v) {
          const loopR = r * 0.72;
          const loopOffset = r * 1.18;
          scene.addConnector(
            vp.connector({
              id: `wd-edge:${eKey}`,
              route: 'selfLoop',
              x: nodeU.gx,
              y: nodeU.gy,
              r,
              loopR,
              loopOffset,
              color: style.color,
              lineWidth: style.lineWidth,
              head: 10.5,
              showHead: true,
              roundCap: true,
              alpha: edgeAlpha
            })
          );

          const loopApexX = nodeU.gx;
          const loopApexY = nodeU.gy - loopOffset - loopR;
          scene.addOverlay(
            vp.flashOverlay('fillRect', {
              id: `wd-edge-w-bg:${eKey}`,
              x: loopApexX - pillW / 2,
              y: loopApexY - pillH / 2,
              w: pillW,
              h: pillH,
              radius: 11,
              fill: pStyle.fill,
              stroke: pStyle.stroke,
              lineWidth: pStyle.lineWidth,
              alpha: edgeAlpha
            })
          );
          scene.addOverlay(
            vp.textLabel({
              id: `wd-edge-w:${eKey}`,
              text: wStr,
              x: loopApexX,
              y: loopApexY + 0.5,
              font: `700 12.5px ${vp.FONT_CODE}`,
              color: pStyle.text,
              align: 'center',
              baseline: 'middle',
              alpha: edgeAlpha
            })
          );

          if (crossEdges.has(eKey)) {
            scene.addOverlay(
              vp.flashOverlay('cross', {
                id: `wd-cross-edge:${eKey}`,
                x: loopApexX - 11,
                y: loopApexY - 11,
                w: 22,
                h: 22
              })
            );
          }

          if (edgeAlpha > 0.35 && visEB > 0) {
            scene.addRecord(
              vp.recordBox({
                id: edgeHitId,
                entityId: eKey,
                payload: { edge: [u, v, wVal] },
                interactive: true,
                x: loopApexX,
                y: loopApexY,
                w: 0,
                h: 0,
                hitBoxes: [
                  { shape: 'circle', offsetX: 0, offsetY: 0, r: Math.max(15, pillW / 2 + 2) },
                  { shape: 'circle', offsetX: -loopR * 0.65, offsetY: loopR * 0.3, r: 10 },
                  { shape: 'circle', offsetX: loopR * 0.65, offsetY: loopR * 0.3, r: 10 }
                ],
                tooltip: {
                  text: `Weighted DiEdge (${u} → ${v})  |  w = ${wVal} — click to load u = ${u}, v = ${v}, w = ${wVal}`,
                  color: theme.PTR_BLUE,
                  anchorY: loopApexY - 12
                },
                cells: []
              })
            );
          }
          continue;
        }

        const dx = nodeV.gx - nodeU.gx;
        const dy = nodeV.gy - nodeU.gy;
        const dist = Math.hypot(dx, dy);
        if (dist <= r * 2 + 2) continue;

        const revKey = wd.makeEdgeKey(v, u);
        const revVisA = edgesA.has(revKey) && !hiddenEdgesA.has(revKey) ? 1 : 0;
        const revVisB = edgesB.has(revKey) && !hiddenEdgesB.has(revKey) ? 1 : 0;
        const curveFactor = isMorphing ? core.lerp(revVisA, revVisB, effT) : revVisB;
        const curveOffset = Math.min(34, Math.max(22, dist * 0.18)) * curveFactor;

        const ux = dx / dist;
        const uy = dy / dist;

        let sx;
        let sy;
        let ex;
        let ey;
        let cpX;
        let cpY;
        let midX;
        let midY;
        const isCurved = curveOffset > 0.8;

        if (isCurved) {
          const nx = -uy;
          const ny = ux;
          const chordMidX = (nodeU.gx + nodeV.gx) / 2;
          const chordMidY = (nodeU.gy + nodeV.gy) / 2;
          cpX = chordMidX + nx * curveOffset * 1.45;
          cpY = chordMidY + ny * curveOffset * 1.45;

          const angStart = Math.atan2(cpY - nodeU.gy, cpX - nodeU.gx);
          const angEnd = Math.atan2(nodeV.gy - cpY, nodeV.gx - cpX);
          sx = nodeU.gx + Math.cos(angStart) * r;
          sy = nodeU.gy + Math.sin(angStart) * r;
          ex = nodeV.gx - Math.cos(angEnd) * r;
          ey = nodeV.gy - Math.sin(angEnd) * r;
          midX = 0.25 * sx + 0.5 * cpX + 0.25 * ex;
          midY = 0.25 * sy + 0.5 * cpY + 0.25 * ey;

          scene.addConnector(
            vp.connector({
              id: `wd-edge:${eKey}`,
              route: 'quadArc',
              x1: sx,
              y1: sy,
              cpX,
              cpY,
              x2: ex,
              y2: ey,
              color: style.color,
              lineWidth: style.lineWidth,
              head: 11.5,
              showHead: true,
              roundCap: true,
              alpha: edgeAlpha
            })
          );
        } else {
          sx = nodeU.gx + ux * r;
          sy = nodeU.gy + uy * r;
          ex = nodeV.gx - ux * r;
          ey = nodeV.gy - uy * r;
          midX = (sx + ex) / 2;
          midY = (sy + ey) / 2;

          scene.addConnector(
            vp.connector({
              id: `wd-edge:${eKey}`,
              route: 'line',
              x1: sx,
              y1: sy,
              x2: ex,
              y2: ey,
              color: style.color,
              lineWidth: style.lineWidth,
              head: 11.5,
              showHead: true,
              roundCap: true,
              alpha: edgeAlpha
            })
          );
        }

        // Centered weight pill (on arc midpoint when curved so antiparallel pills never collide)
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: `wd-edge-w-bg:${eKey}`,
            x: midX - pillW / 2,
            y: midY - pillH / 2,
            w: pillW,
            h: pillH,
            radius: 11,
            fill: pStyle.fill,
            stroke: pStyle.stroke,
            lineWidth: pStyle.lineWidth,
            alpha: edgeAlpha
          })
        );
        scene.addOverlay(
          vp.textLabel({
            id: `wd-edge-w:${eKey}`,
            text: wStr,
            x: midX,
            y: midY + 0.5,
            font: `700 12.5px ${vp.FONT_CODE}`,
            color: pStyle.text,
            align: 'center',
            baseline: 'middle',
            alpha: edgeAlpha
          })
        );

        if (crossEdges.has(eKey)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `wd-cross-edge:${eKey}`,
              x: midX - 11,
              y: midY - 11,
              w: 22,
              h: 22
            })
          );
        }

        if (edgeAlpha > 0.35 && visEB > 0) {
          const steps = Math.max(4, Math.min(14, Math.ceil((dist - r * 2) / 14)));
          const hitBoxes = [{ shape: 'circle', offsetX: 0, offsetY: 0, r: Math.max(15, pillW / 2 + 2) }];
          for (let s = 1; s < steps; s++) {
            const frac = s / steps;
            const px = isCurved
              ? (1 - frac) * (1 - frac) * sx + 2 * (1 - frac) * frac * cpX + frac * frac * ex
              : sx + (ex - sx) * frac;
            const py = isCurved
              ? (1 - frac) * (1 - frac) * sy + 2 * (1 - frac) * frac * cpY + frac * frac * ey
              : sy + (ey - sy) * frac;
            hitBoxes.push({
              shape: 'circle',
              offsetX: px - midX,
              offsetY: py - midY,
              r: 12
            });
          }
          scene.addRecord(
            vp.recordBox({
              id: edgeHitId,
              entityId: eKey,
              payload: { edge: [u, v, wVal] },
              interactive: true,
              x: midX,
              y: midY,
              w: 0,
              h: 0,
              hitBoxes,
              tooltip: {
                text: `Weighted DiEdge (${u} → ${v})  |  w = ${wVal} — click to load u = ${u}, v = ${v}, w = ${wVal}`,
                color: theme.PTR_BLUE,
                anchorY: midY - 12
              },
              cells: []
            })
          );
        }
      }

      // 3. Graph circle nodes + nested dictionary rows (Keys -> Inner Dictionaries with v → w tokens)
      for (const item of interpVertices) {
        if (item.alpha <= 0.02) continue;
        const v = item.id;
        const nodeRecId = `wd-node:${v}`;
        const keyRecId = `wd-key:${v}`;
        const dictRecId = `wd-dict:${v}`;
        const isHovered =
          hoveredRecordId === nodeRecId ||
          hoveredRecordId === keyRecId ||
          hoveredRecordId === dictRecId;

        const entries = stRef.adj?.[v] || stB.adj?.[v] || stA.adj?.[v] || [];
        const inDeg = wd.getPredecessors(stRef, v).length;
        const tooltip = buildVertexTooltip(v, entries, inDeg, theme);

        const hasNodeRole = Boolean(nodeRoles[v]);
        const nStyle = getNodeCircleStyle(theme, nodeRoles[v]);
        vc.createTreeCircleNode(theme, scene, {
          id: nodeRecId,
          entityId: v,
          groupKey: `wd-v-${v}`,
          payload: { vertex: v },
          interactive: true,
          x: item.gx,
          y: item.gy,
          r,
          scale: 1,
          alpha: item.alpha,
          fill: nStyle.fill,
          stroke: hasNodeRole ? nStyle.stroke : theme.TRANSPARENT,
          lineWidth: hasNodeRole ? 3.0 : 0,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          value: v,
          textColor: nStyle.text,
          font: `700 ${1.2 * (v.length >= 3 ? 13 : 17)}px ${vp.FONT_CODE}`,
          tooltip: { ...tooltip, anchorY: item.gy - r }
        });

        if (flashNodes.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('circleFlash', {
              id: `wd-flash-node:${v}`,
              x: item.gx,
              y: item.gy,
              r: r + 4
            })
          );
        }
        if (crossNodes.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `wd-cross-node:${v}`,
              x: item.gx - r + 5,
              y: item.gy - r + 5,
              w: (r - 5) * 2,
              h: (r - 5) * 2
            })
          );
        }

        const kHighlight = getKeyHighlightStyle(theme, keyRoles[v]);
        const keyCellW = kHighlight ? 38 : item.keyW;
        const keyCellH = kHighlight ? 30 : item.keyH;
        const keyCellX = kHighlight ? item.keyCenterX - keyCellW / 2 : item.keyX;
        const keyCellY = kHighlight ? item.cy - keyCellH / 2 : item.cy - item.keyH / 2;

        scene.addRecord(
          vp.recordBox({
            id: keyRecId,
            entityId: v,
            groupKey: `wd-v-${v}`,
            payload: { vertex: v },
            interactive: true,
            x: keyCellX,
            y: keyCellY,
            w: keyCellW,
            h: keyCellH,
            alpha: item.alpha,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            ringRadius: 12,
            hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: keyCellW, h: keyCellH }],
            tooltip: { ...tooltip, anchorY: keyCellY - 6 },
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: keyCellW,
                h: keyCellH,
                radius: 10,
                fill: kHighlight ? kHighlight.fill : 'transparent',
                stroke: kHighlight ? kHighlight.stroke : undefined,
                lineWidth: kHighlight ? 2 : 0,
                text: v,
                textColor: theme.VAL_TEXT,
                font: `700 ${1.2 * (v.length >= 3 ? 13 : 16)}px ${vp.FONT_CODE}`
              })
            ]
          })
        );

        if (flashKeys.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `wd-flash-key:${v}`,
              x: item.keyCenterX - 19,
              y: item.cy - 15,
              w: 38,
              h: 30
            })
          );
        }
        if (crossKeys.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `wd-cross-key:${v}`,
              x: item.keyCenterX - 11,
              y: item.cy - 11,
              w: 22,
              h: 22
            })
          );
        }

        const arrowStyle = getConnectorStyle(theme, arrowRoles[v], isHovered);
        scene.addConnector(
          vp.connector({
            id: `wd-map:${v}`,
            route: 'line',
            x1: item.arrowX1,
            y1: item.cy,
            x2: item.arrowX2,
            y2: item.cy,
            color: arrowStyle.color,
            lineWidth: arrowStyle.lineWidth,
            head: 11,
            showHead: true,
            roundCap: true,
            alpha: item.alpha
          })
        );

        const isEmptyDict = entries.length === 0;
        const hasDictRole = Boolean(dictRoles[v]);
        const dStyle = getDictCapsuleStyle(theme, dictRoles[v], isEmptyDict);

        scene.addRecord(
          vp.recordBox({
            id: dictRecId,
            entityId: v,
            groupKey: `wd-v-${v}`,
            payload: { vertex: v },
            interactive: true,
            x: item.dictX,
            y: item.dictY,
            w: item.dictW,
            h: item.dictH,
            alpha: item.alpha,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            ringRadius: 20,
            hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: item.dictW, h: item.dictH }],
            tooltip: { ...tooltip, anchorY: item.dictY - 6 },
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: item.dictW,
                h: item.dictH,
                radius: 18,
                fill: dStyle.fill,
                stroke: hasDictRole ? dStyle.stroke : theme.TRANSPARENT,
                lineWidth: hasDictRole ? 2.4 : 0,
                text: isEmptyDict ? '∅' : undefined,
                textColor: isEmptyDict ? theme.EMPTY_TEXT : undefined,
                font: isEmptyDict ? `700 17px ${vp.FONT_CODE}` : undefined
              })
            ]
          })
        );

        if (crossDicts.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `wd-cross-dict:${v}`,
              x: item.dictX + 6,
              y: item.dictY + 4,
              w: item.dictW - 12,
              h: item.dictH - 8
            })
          );
        }

        const ra = item.ra;
        const rb = item.rb;
        const hasTokensA = ra && ra.tokens && ra.tokens.length > 0;
        const hasTokensB = rb && rb.tokens && rb.tokens.length > 0;

        if (hasTokensA || hasTokensB) {
          const braceAlpha =
            item.alpha *
            (hasTokensA && hasTokensB
              ? 1
              : hasTokensB
                ? Math.min(1, effT * 1.6)
                : Math.max(0, 1 - effT * 1.4));
          const fs = hasTokensB ? rb.dictFontSize : ra.dictFontSize;
          if (braceAlpha > 0.03) {
            const lbX =
              hasTokensA && hasTokensB
                ? core.lerp(ra.openBraceX, rb.openBraceX, effT)
                : hasTokensB
                  ? rb.openBraceX
                  : ra.openBraceX;
            const rbX =
              hasTokensA && hasTokensB
                ? core.lerp(ra.closeBraceX, rb.closeBraceX, effT)
                : hasTokensB
                  ? rb.closeBraceX
                  : ra.closeBraceX;

            scene.addOverlay(
              vp.textLabel({
                id: `wd-dict-lb:${v}`,
                text: '{',
                x: lbX,
                y: item.cy,
                font: `700 ${fs}px ${vp.FONT_CODE}`,
                color: theme.TEXT_DARK,
                align: 'center',
                baseline: 'middle',
                alpha: braceAlpha
              })
            );
            scene.addOverlay(
              vp.textLabel({
                id: `wd-dict-rb:${v}`,
                text: '}',
                x: rbX,
                y: item.cy,
                font: `700 ${fs}px ${vp.FONT_CODE}`,
                color: theme.TEXT_DARK,
                align: 'center',
                baseline: 'middle',
                alpha: braceAlpha
              })
            );
          }

          const mapTokA = new Map((ra?.tokens || []).map(tk => [tk.id, tk]));
          const mapTokB = new Map((rb?.tokens || []).map(tk => [tk.id, tk]));
          const hidTokA = new Set(hiddenDictTokensA[v] || []);
          const hidTokB = new Set(hiddenDictTokensB[v] || []);
          const ownerTokRoles = tokenRoles[v] || {};
          const ownerCrossSet = new Set(crossTokensMap[v] || []);
          const allTokIds = Array.from(new Set([...mapTokA.keys(), ...mapTokB.keys()])).sort((a, b) =>
            a.localeCompare(b)
          );

          const visibleFinalTokens = [];
          allTokIds.forEach(tokId => {
            const ta = mapTokA.get(tokId);
            const tb = mapTokB.get(tokId);
            const tVisA = ta && !hidTokA.has(tokId) ? 1 : 0;
            const tVisB = tb && !hidTokB.has(tokId) ? 1 : 0;

            let tokAlpha = 0;
            let tx = 0;
            let ty = 0;
            let tw = 46;
            let th = 28;
            const refTok = effT > 0.5 ? tb || ta : ta || tb;

            if (ta && tb) {
              tokAlpha = item.alpha * (isMorphing ? core.lerp(tVisA, tVisB, effT) : tVisB);
              tx = core.lerp(ta.x, tb.x, effT);
              ty = core.lerp(ta.y, tb.y, effT);
              tw = core.lerp(ta.w, tb.w, effT);
              th = core.lerp(ta.h, tb.h, effT);
            } else if (tb) {
              tokAlpha = item.alpha * (tVisB ? Math.min(1, effT * 1.6) : 0);
              tx = tb.x;
              ty = tb.y;
              tw = tb.w;
              th = tb.h;
            } else if (ta && effT < 0.85) {
              tokAlpha = item.alpha * (tVisA ? Math.max(0, 1 - effT * 1.4) : 0);
              tx = ta.x;
              ty = ta.y;
              tw = ta.w;
              th = ta.h;
            }

            if (tokAlpha <= 0.02 || !refTok) return;
            visibleFinalTokens.push({ id: tokId, tx, ty, tw, th, alpha: tokAlpha });

            const tokKey = `${v}:${tokId}`;
            const tokEdgeKey = wd.makeEdgeKey(v, tokId);
            const isTokEdgeHovered = hoveredEdgeKey === tokEdgeKey;
            const tokHl = getTokenHighlightStyle(theme, ownerTokRoles[tokId], isTokEdgeHovered);

            if (tokHl) {
              scene.addOverlay(
                vp.flashOverlay('fillRect', {
                  id: `wd-tok-hl:${tokKey}`,
                  x: tx,
                  y: ty,
                  w: tw,
                  h: th,
                  radius: 6,
                  fill: tokHl.fill,
                  stroke: tokHl.stroke,
                  lineWidth: tokHl.lineWidth,
                  alpha: tokAlpha
                })
              );
            }

            const destStr = String(refTok.v ?? tokId);
            const arrowStr = ' → ';
            const weightStr = String(refTok.wVal ?? '');
            const charW = fs * 0.62;
            const wDest = destStr.length * charW;
            const wArr = arrowStr.length * charW;
            const wWeight = weightStr.length * charW;
            const totalW = wDest + wArr + wWeight;
            const startX = tx + (tw - totalW) / 2;

            scene.addOverlay(
              vp.textLabel({
                id: `wd-tok-dest:${tokKey}`,
                text: destStr,
                x: startX + wDest / 2,
                y: item.cy,
                font: `700 ${fs}px ${vp.FONT_CODE}`,
                color: theme.VAL_TEXT,
                align: 'center',
                baseline: 'middle',
                alpha: tokAlpha
              })
            );
            scene.addOverlay(
              vp.textLabel({
                id: `wd-tok-arr:${tokKey}`,
                text: arrowStr,
                x: startX + wDest + wArr / 2,
                y: item.cy,
                font: `700 ${fs}px ${vp.FONT_CODE}`,
                color: theme.PTR_BLUE,
                align: 'center',
                baseline: 'middle',
                alpha: tokAlpha
              })
            );
            scene.addOverlay(
              vp.textLabel({
                id: `wd-tok-w:${tokKey}`,
                text: weightStr,
                x: startX + wDest + wArr + wWeight / 2,
                y: item.cy,
                font: `700 ${fs}px ${vp.FONT_CODE}`,
                color: theme.TEXT_DARK,
                align: 'center',
                baseline: 'middle',
                alpha: tokAlpha
              })
            );

            if (ownerCrossSet.has(tokId)) {
              scene.addOverlay(
                vp.flashOverlay('cross', {
                  id: `wd-cross-tok:${tokKey}`,
                  x: tx + 1,
                  y: ty + 2,
                  w: tw - 2,
                  h: th - 4
                })
              );
            }
          });

          for (let ci = 0; ci < visibleFinalTokens.length - 1; ci++) {
            const cur = visibleFinalTokens[ci];
            const nxt = visibleFinalTokens[ci + 1];
            const cAlpha = Math.min(cur.alpha, nxt.alpha);
            if (cAlpha <= 0.04) continue;
            scene.addOverlay(
              vp.textLabel({
                id: `wd-tok-comma:${v}:${cur.id}`,
                text: ',',
                x: (cur.tx + cur.tw + nxt.tx) / 2,
                y: item.cy + 1,
                font: `700 ${fs}px ${vp.FONT_CODE}`,
                color: theme.TEXT_DARK,
                align: 'center',
                baseline: 'middle',
                alpha: cAlpha
              })
            );
          }
        }
      }

      // 4. Frameless section titles & live counts
      const activeVertCount = (stRef.vertices || []).length;
      const activeEdgeCount = wd.listEdges(stRef).length;

      scene.addOverlay(
        vp.textLabel({
          id: 'wd-label:graph-title',
          text: 'Weighted DiGraph  G = (V, E, W)',
          x: graphBox.x + 12,
          y: graphBox.y + 18,
          font: `700 17px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );

      scene.addOverlay(
        vp.textLabel({
          id: 'wd-label:graph-count',
          text: `|V| = ${activeVertCount},  |E| = ${activeEdgeCount}`,
          x: graphBox.x + graphBox.w - 12,
          y: graphBox.y + 18,
          font: `600 13.5px ${vp.FONT_CODE}`,
          color: theme.TEXT_MUTED,
          align: 'right',
          baseline: 'middle'
        })
      );

      if (activeVertCount === 0 && !isMorphing) {
        scene.addOverlay(
          vp.textLabel({
            id: 'wd-label:graph-empty',
            text: 'Empty DiGraph  (V = ∅, E = ∅)',
            x: graphBox.x + graphBox.w / 2,
            y: graphBox.y + graphBox.h / 2,
            font: `600 16px ${vp.FONT_CODE}`,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
      }

      const mapCenterX = (keysOval.x + dictsOval.x + dictsOval.w) / 2;
      scene.addOverlay(
        vp.textLabel({
          id: 'wd-label:mapping-title',
          text: 'Nested Dictionary Mapping  (successorsOf : V → Dictionary<V, W>)',
          x: mapCenterX,
          y: 52,
          font: `700 17.5px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'center',
          baseline: 'middle'
        })
      );

      scene.addOverlay(
        vp.textLabel({
          id: 'wd-label:keys-header',
          text: 'Keys (V)',
          x: keysOval.x + keysOval.w / 2,
          y: keysOval.y + 24,
          font: `700 15px ${vp.FONT_VALUE}`,
          color: theme.PTR_BLUE,
          align: 'center',
          baseline: 'middle'
        })
      );

      scene.addOverlay(
        vp.textLabel({
          id: 'wd-label:dicts-header',
          text: 'Inner Dictionaries (V → W)',
          x: dictsOval.x + dictsOval.w / 2,
          y: dictsOval.y + 24,
          font: `700 15px ${vp.FONT_VALUE}`,
          color: theme.PTR_BLUE,
          align: 'center',
          baseline: 'middle'
        })
      );

      if (activeVertCount === 0 && !isMorphing) {
        scene.addOverlay(
          vp.textLabel({
            id: 'wd-label:keys-empty',
            text: '∅',
            x: keysOval.x + keysOval.w / 2,
            y: keysOval.y + keysOval.h / 2 + 12,
            font: `700 22px ${vp.FONT_CODE}`,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
        scene.addOverlay(
          vp.textLabel({
            id: 'wd-label:dicts-empty',
            text: '∅',
            x: dictsOval.x + dictsOval.w / 2,
            y: dictsOval.y + dictsOval.h / 2 + 12,
            font: `700 22px ${vp.FONT_CODE}`,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
      }

      // 5. Frameless bottom Result / live incremental querySet ribbon
      if (meta.querySet) {
        renderQuerySetBar(scene, vp, theme, resultBox, meta.querySet);
      } else {
        const lastRes = stRef.lastResult;
        const hasMetaResult = Boolean(meta.resultLabel || meta.resultText);
        const labelText = hasMetaResult
          ? `${meta.resultLabel || 'Result'}:`
          : lastRes
            ? 'Result:'
            : 'Summary:';
        const labelColor = hasMetaResult
          ? getResultAccent(theme, meta.resultRole)
          : lastRes
            ? getResultAccent(theme, lastRes.role)
            : theme.PTR_BLUE;

        const resY = resultBox.y + resultBox.h / 2;
        scene.addOverlay(
          vp.textLabel({
            id: 'wd-label:result-title',
            text: labelText,
            x: resultBox.x + 12,
            y: resY,
            font: `700 15px ${vp.FONT_VALUE}`,
            color: labelColor,
            align: 'left',
            baseline: 'middle'
          })
        );

        const labelWidth = Math.max(84, labelText.length * 9.2 + 16);
        const textStartX = resultBox.x + 12 + labelWidth;
        const maxAvailW = resultBox.w - labelWidth - 24;

        if (!hasMetaResult && lastRes?.segments && lastRes.segments.length > 0) {
          const totalChars = lastRes.segments.reduce((acc, s) => acc + String(s.text || '').length, 0);
          const rawW = totalChars * 14.5 * 0.615;
          const fs = rawW > maxAvailW ? Math.max(10.5, 14.5 * (maxAvailW / rawW)) : 14.5;
          renderSegmentsLine(
            scene,
            vp,
            theme,
            'wd-label:result-seg',
            textStartX,
            resY,
            lastRes.segments,
            fs,
            theme.TEXT_DARK,
            1
          );
        } else {
          const valueText = hasMetaResult
            ? String(meta.resultText || '')
            : lastRes?.text ||
              `|V| = ${activeVertCount}   ·   |E| = ∑|d[v]| = ${activeEdgeCount}`;
          scene.addOverlay(
            vp.textLabel({
              id: 'wd-label:result-text',
              text: valueText,
              x: textStartX,
              y: resY,
              font: `600 14.5px ${vp.FONT_CODE}`,
              color: theme.TEXT_DARK,
              align: 'left',
              baseline: 'middle',
              maxWidth: maxAvailW
            })
          );
        }
      }

      const bounds = effT > 0.5 ? resB.bounds : resA.bounds;
      return scene.build({ bounds });
    }
  });

  wd.WeightedDiGraphSceneCompiler = WeightedDiGraphSceneCompiler;
})(globalThis);
