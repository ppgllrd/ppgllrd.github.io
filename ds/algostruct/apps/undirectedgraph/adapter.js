(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const ug = (domains.undirectedgraph = domains.undirectedgraph || {});

  function getNodeCircleStyle(theme, role) {
    switch (role) {
      case 'ACTIVE':
        return {
          fill: theme.WARM_CELL_BG,
          stroke: theme.PATH_EDGE,
          text: theme.VAL_TEXT
        };
      case 'NEW':
        return {
          fill: theme.NODE_VAL_BG,
          stroke: theme.GREEN,
          text: theme.VAL_TEXT
        };
      case 'MODIFIED':
        return {
          fill: theme.DICT_VAL_BG,
          stroke: theme.PATH_EDGE,
          text: theme.VAL_TEXT
        };
      case 'FOUND':
        return {
          fill: theme.NODE_VAL_BG,
          stroke: theme.GREEN,
          text: theme.VAL_TEXT
        };
      case 'DELETE':
        return {
          fill: theme.EMPTY_FILL,
          stroke: theme.RED,
          text: theme.VAL_TEXT
        };
      default:
        return {
          fill: theme.NODE_VAL_BG,
          stroke: theme.NODE_VAL_STROKE,
          text: theme.VAL_TEXT
        };
    }
  }

  function getKeyHighlightStyle(theme, role) {
    switch (role) {
      case 'ACTIVE':
        return { fill: theme.WARM_CELL_BG, stroke: theme.PATH_EDGE };
      case 'NEW':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN };
      case 'MODIFIED':
        return { fill: theme.DICT_VAL_BG, stroke: theme.PATH_EDGE };
      case 'FOUND':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN };
      case 'DELETE':
        return { fill: theme.EMPTY_FILL, stroke: theme.RED };
      default:
        return null;
    }
  }

  function getSetCapsuleStyle(theme, role, isEmpty) {
    switch (role) {
      case 'ACTIVE':
        return {
          fill: theme.WARM_CELL_BG,
          stroke: theme.PATH_EDGE
        };
      case 'NEW':
        return {
          fill: theme.NODE_VAL_BG,
          stroke: theme.GREEN
        };
      case 'MODIFIED':
        return {
          fill: theme.DICT_VAL_BG,
          stroke: theme.PATH_EDGE
        };
      case 'FOUND':
        return {
          fill: theme.NODE_VAL_BG,
          stroke: theme.GREEN
        };
      case 'DELETE':
        return {
          fill: theme.EMPTY_FILL,
          stroke: theme.RED
        };
      default:
        if (isEmpty) {
          return {
            fill: theme.EMPTY_FILL,
            stroke: theme.EMPTY_STROKE
          };
        }
        return {
          fill: theme.NODE_PTR_BG,
          stroke: theme.NODE_PTR_BORDER
        };
    }
  }

  function getTokenHighlightStyle(theme, role) {
    switch (role) {
      case 'ACTIVE':
        return { fill: theme.WARM_CELL_BG, stroke: theme.PATH_EDGE };
      case 'NEW':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN };
      case 'FOUND':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN };
      case 'DELETE':
        return { fill: theme.EMPTY_FILL, stroke: theme.RED };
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
        return { color: theme.GREEN, lineWidth: 3.8 };
      case 'DELETE':
        return { color: theme.RED, lineWidth: 3.8 };
      case 'FOUND':
        return { color: theme.GREEN, lineWidth: 3.8 };
      case 'ACTIVE':
      case 'MODIFIED':
        return { color: theme.PATH_EDGE, lineWidth: 3.6 };
      default:
        return { color: theme.PTR_BLUE, lineWidth: 2.5 };
    }
  }

  function buildVertexTooltip(v, adjList, theme) {
    const setStr = ug.formatSet(adjList);
    return {
      text: `Vertex ${v}  |  dict[${v}] = ${setStr}  |  degree(${v}) = ${adjList.length}`,
      color: theme.PTR_BLUE
    };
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

  function renderColoredPairText(scene, vp, theme, idPrefix, cx, cy, pairStr, fontSize, alpha = 1) {
    // Renders "A - B" (with blue hyphen), "{A, B}", "A:2", "A" (vertex letters in theme.VAL_TEXT) or numeric expression "8 / 2 = 4" (in TEXT_DARK)
    const str = String(pairStr ?? '');
    const charW = fontSize * 0.62;
    const edgeMatch = /^([A-Z][A-Z0-9]{0,2})\s*-\s*([A-Z][A-Z0-9]{0,2})$/.exec(str);
    const innerMatch = /^\{([^,]+),\s*([^}]+)\}$/.exec(str);
    const termMatch = /^([A-Z][A-Z0-9]{0,2}):(\d+)$/.exec(str);
    const isVertexToken = /^[A-Z][A-Z0-9]{0,2}$/.test(str);

    let pieces = null;
    if (edgeMatch) {
      pieces = [
        { text: edgeMatch[1], color: theme.VAL_TEXT },
        { text: ' - ', color: theme.PTR_BLUE },
        { text: edgeMatch[2], color: theme.VAL_TEXT }
      ];
    } else if (innerMatch) {
      pieces = [
        { text: '{', color: theme.TEXT_DARK },
        { text: innerMatch[1], color: theme.VAL_TEXT },
        { text: ', ', color: theme.TEXT_DARK },
        { text: innerMatch[2], color: theme.VAL_TEXT },
        { text: '}', color: theme.TEXT_DARK }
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
    const baseY = resultBox.y + 38;
    const labelStr = querySet.label || 'Result =';
    const items = querySet.items || [];
    const startX = resultBox.x + 12;

    // Optional current element banner above the set expression
    if (querySet.candidate || querySet.statusTag) {
      const topY = resultBox.y + 8;
      let cx = startX;
      if (querySet.candidate) {
        const prefixText = querySet.op === 'edges' ? 'Edge:' : 'Vertex:';
        scene.addOverlay(
          vp.textLabel({
            id: 'ug-qset:cand-prefix',
            text: prefixText,
            x: cx,
            y: topY,
            font: `600 13.5px ${vp.FONT_VALUE}`,
            color: theme.TEXT_MUTED,
            align: 'left',
            baseline: 'middle'
          })
        );
        cx += querySet.op === 'edges' ? 48 : 58;

        const candW = Math.max(34, querySet.candidate.length * 9.5 + 16);
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'ug-qset:cand-bg',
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
        renderColoredPairText(scene, vp, theme, 'ug-qset:cand', cx + candW / 2, topY, querySet.candidate, 13.5, 1);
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
        const chipW = Math.max(82, tagLen * 8.2 + 18);
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'ug-qset:tag-bg',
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
            'ug-qset:tag',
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
              id: 'ug-qset:tag-txt',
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

    // Set/count expression row
    scene.addOverlay(
      vp.textLabel({
        id: 'ug-qset:label',
        text: labelStr,
        x: startX,
        y: baseY,
        font: `700 15.5px ${vp.FONT_CODE}`,
        color: theme.PTR_BLUE,
        align: 'left',
        baseline: 'middle'
      })
    );

    let curX = startX + labelStr.length * 9.5 + 10;
    if (items.length === 0) {
      scene.addOverlay(
        vp.textLabel({
          id: 'ug-qset:empty',
          text: querySet.countValue !== undefined ? String(querySet.countValue) : '∅',
          x: curX + 8,
          y: baseY,
          font: `700 17px ${vp.FONT_CODE}`,
          color: querySet.countValue !== undefined ? theme.TEXT_DARK : theme.EMPTY_TEXT,
          align: 'center',
          baseline: 'middle'
        })
      );
      return;
    }

    const isSetDisplay = querySet.op === 'vertices' || querySet.op === 'edges' || querySet.op === 'numVertices';
    const showBraces = isSetDisplay;
    const countSuffix =
      querySet.op === 'numVertices' && querySet.countValue !== undefined ? `  →  ${querySet.countValue}` : '';
    const maxAvail = resultBox.x + resultBox.w - curX - 24 - countSuffix.length * 9;
    const rawEstW =
      (showBraces ? 26 : 6) +
      items.reduce((acc, it) => acc + it.length * 9 + 14, 0) +
      Math.max(0, items.length - 1) * 12;
    const fontSize = rawEstW > maxAvail ? Math.max(10.5, 14.5 * (maxAvail / rawEstW)) : 14.5;
    const charW = fontSize * 0.62;

    if (showBraces) {
      scene.addOverlay(
        vp.textLabel({
          id: 'ug-qset:lbrace',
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
            id: `ug-qset:hl:${idx}`,
            x: curX,
            y: baseY - 13,
            w: itemW,
            h: 26,
            radius: 7,
            fill: isMatch ? theme.WARM_CELL_BG : theme.NODE_VAL_BG,
            stroke: isMatch ? theme.PATH_EDGE : theme.GREEN,
            lineWidth: 1.8
          })
        );
      }

      renderColoredPairText(scene, vp, theme, `ug-qset:item:${idx}`, curX + itemW / 2, baseY, itemStr, fontSize, 1);
      curX += itemW;
      if (idx < items.length - 1) {
        scene.addOverlay(
          vp.textLabel({
            id: `ug-qset:comma:${idx}`,
            text: querySet.op === 'numEdges' ? '+' : ',',
            x: curX + 5,
            y: baseY + (querySet.op === 'numEdges' ? 0 : 1),
            font: `700 ${fontSize}px ${vp.FONT_CODE}`,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'middle'
          })
        );
        curX += querySet.op === 'numEdges' ? 12 : 10;
      }
    });

    if (showBraces) {
      scene.addOverlay(
        vp.textLabel({
          id: 'ug-qset:rbrace',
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
          id: 'ug-qset:count-suffix',
          text: countSuffix,
          x: curX + 4,
          y: baseY,
          font: `700 15.5px ${vp.FONT_CODE}`,
          color: theme.POSITIVE_LABEL,
          align: 'left',
          baseline: 'middle'
        })
      );
    }
  }

  const UndirectedGraphSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const std = core.VISUAL_STANDARD;
      const { GEOM } = ug;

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
      const hiddenSetTokensA = metaA.hiddenSetTokens || {};
      const hiddenSetTokensB = metaB.hiddenSetTokens || {};

      const nodeRoles = meta.nodeRoles || {};
      const keyRoles = meta.keyRoles || {};
      const setRoles = meta.setRoles || {};
      const setTokenRoles = meta.setTokenRoles || {};
      const arrowRoles = meta.arrowRoles || {};
      const edgeRoles = meta.edgeRoles || {};
      const flashNodes = new Set(meta.flashNodes || []);
      const flashKeys = new Set(meta.flashKeys || []);
      const crossKeys = new Set(meta.crossKeys || []);
      const crossSets = new Set(meta.crossSets || []);
      const crossNodes = new Set(meta.crossNodes || []);
      const crossSetTokens = new Set(meta.crossSetTokens || []);
      const crossEdges = new Set(meta.crossEdges || []);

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

      const setsOval = {
        x: core.lerp(resA.setsOval.x, resB.setsOval.x, effT),
        y: core.lerp(resA.setsOval.y, resB.setsOval.y, effT),
        w: core.lerp(resA.setsOval.w, resB.setsOval.w, effT),
        h: core.lerp(resA.setsOval.h, resB.setsOval.h, effT)
      };

      const resultBox = {
        x: core.lerp(resA.resultBox.x, resB.resultBox.x, effT),
        y: core.lerp(resA.resultBox.y, resB.resultBox.y, effT),
        w: core.lerp(resA.resultBox.w, resB.resultBox.w, effT),
        h: core.lerp(resA.resultBox.h, resB.resultBox.h, effT)
      };

      // 1. Flat borderless mathematical set oval enclosures (no outer rectangular zone frames)
      const fillColor = `${theme.INACTIVE_FILL}DD`;
      scene.addRecord(
        vp.recordBox({
          id: 'ug-frame:keys-oval',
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
          id: 'ug-frame:sets-oval',
          x: setsOval.x,
          y: setsOval.y,
          w: setsOval.w,
          h: setsOval.h,
          interactive: false,
          cells: [
            vp.rectCell({
              offsetX: 0,
              offsetY: 0,
              w: setsOval.w,
              h: setsOval.h,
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
            setX: core.lerp(ra.setX, rb.setX, effT),
            setY: core.lerp(ra.setY, rb.setY, effT),
            setW: core.lerp(ra.setW, rb.setW, effT),
            setH: core.lerp(ra.setH, rb.setH, effT),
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
            setX: rb.setX,
            setY: rb.setY,
            setW: rb.setW,
            setH: rb.setH,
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
            setX: ra.setX,
            setY: ra.setY,
            setW: ra.setW,
            setH: ra.setH,
            arrowX1: ra.arrowX1,
            arrowX2: ra.arrowX2
          };
          interpVertices.push(item);
          interpById[v] = item;
        }
      }

      // 2. Undirected edges + clickable edge hit-records (added BEFORE node circles so vertices retain priority)
      const edgesA = new Map(ug.listEdges(stA).map(([u, v]) => [ug.makeEdgeKey(u, v), [u, v]]));
      const edgesB = new Map(ug.listEdges(stB).map(([u, v]) => [ug.makeEdgeKey(u, v), [u, v]]));
      const allEdgeKeys = Array.from(new Set([...edgesA.keys(), ...edgesB.keys()])).sort();
      const r = GEOM.nodeRadius;

      for (const eKey of allEdgeKeys) {
        const pair = edgesB.get(eKey) || edgesA.get(eKey);
        if (!pair) continue;
        const [u, v] = pair;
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

        const dx = nodeV.gx - nodeU.gx;
        const dy = nodeV.gy - nodeU.gy;
        const dist = Math.hypot(dx, dy);
        if (dist <= r * 2 + 2) continue;

        const ux = dx / dist;
        const uy = dy / dist;
        const sx = nodeU.gx + ux * r;
        const sy = nodeU.gy + uy * r;
        const ex = nodeV.gx - ux * r;
        const ey = nodeV.gy - uy * r;
        const edgeHitId = `ug-edge-hit:${eKey}`;
        const isEdgeHovered = hoveredRecordId === edgeHitId;
        const style = getConnectorStyle(theme, edgeRoles[eKey], isEdgeHovered);

        scene.addConnector(
          vp.connector({
            id: `ug-edge:${eKey}`,
            route: 'line',
            x1: sx,
            y1: sy,
            x2: ex,
            y2: ey,
            color: style.color,
            lineWidth: style.lineWidth,
            showHead: false,
            roundCap: true,
            alpha: edgeAlpha
          })
        );

        if (crossEdges.has(eKey)) {
          const midX = (sx + ex) / 2;
          const midY = (sy + ey) / 2;
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `ug-cross-edge:${eKey}`,
              x: midX - 9,
              y: midY - 9,
              w: 18,
              h: 18
            })
          );
        }

        // Clickable hit chain along edge segment so clicking any part of the arc loads u & v
        if (edgeAlpha > 0.35 && visEB > 0) {
          const midX = (sx + ex) / 2;
          const midY = (sy + ey) / 2;
          const steps = Math.max(4, Math.min(14, Math.ceil((dist - r * 2) / 14)));
          const hitBoxes = [];
          for (let s = 1; s < steps; s++) {
            const frac = s / steps;
            hitBoxes.push({
              shape: 'circle',
              offsetX: sx + (ex - sx) * frac - midX,
              offsetY: sy + (ey - sy) * frac - midY,
              r: 12
            });
          }
          scene.addRecord(
            vp.recordBox({
              id: edgeHitId,
              entityId: eKey,
              payload: { edge: [u, v] },
              interactive: true,
              x: midX,
              y: midY,
              w: 0,
              h: 0,
              hitBoxes,
              tooltip: {
                text: `Edge ${u} - ${v} — click to load u = ${u}, v = ${v}`,
                color: theme.PTR_BLUE,
                anchorY: midY
              },
              cells: []
            })
          );
        }
      }

      // 3. Graph circle nodes + Dictionary mapping rows (bare red Keys -> Set capsules with per-token red letters)
      for (const item of interpVertices) {
        if (item.alpha <= 0.02) continue;
        const v = item.id;
        const nodeRecId = `ug-node:${v}`;
        const keyRecId = `ug-key:${v}`;
        const setRecId = `ug-set:${v}`;
        const isHovered =
          hoveredRecordId === nodeRecId ||
          hoveredRecordId === keyRecId ||
          hoveredRecordId === setRecId;

        const adjList = stRef.adj?.[v] || stB.adj?.[v] || stA.adj?.[v] || [];
        const tooltip = buildVertexTooltip(v, adjList, theme);

        // Graph circle node: flat borderless by default, border ONLY when highlighted or hovered; vertex letter ALWAYS red
        const hasNodeRole = Boolean(nodeRoles[v]);
        const nStyle = getNodeCircleStyle(theme, nodeRoles[v]);
        vc.createTreeCircleNode(theme, scene, {
          id: nodeRecId,
          entityId: v,
          groupKey: `ug-v-${v}`,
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
              id: `ug-flash-node:${v}`,
              x: item.gx,
              y: item.gy,
              r: r + 4
            })
          );
        }
        if (crossNodes.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `ug-cross-node:${v}`,
              x: item.gx - r + 5,
              y: item.gy - r + 5,
              w: (r - 5) * 2,
              h: (r - 5) * 2
            })
          );
        }

        // Bare red Key letter inside Keys (V) oval — highlight applied directly on key cell (never an overlay over the letter!)
        const kHighlight = getKeyHighlightStyle(theme, keyRoles[v]);
        const keyCellW = kHighlight ? 38 : item.keyW;
        const keyCellH = kHighlight ? 30 : item.keyH;
        const keyCellX = kHighlight ? item.keyCenterX - keyCellW / 2 : item.keyX;
        const keyCellY = kHighlight ? item.cy - keyCellH / 2 : item.cy - item.keyH / 2;

        scene.addRecord(
          vp.recordBox({
            id: keyRecId,
            entityId: v,
            groupKey: `ug-v-${v}`,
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
                font: `700 ${1.2* (v.length >= 3 ? 13 : 16)}px ${vp.FONT_CODE}`
              })
            ]
          })
        );

        if (flashKeys.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `ug-flash-key:${v}`,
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
              id: `ug-cross-key:${v}`,
              x: item.keyCenterX - 11,
              y: item.cy - 11,
              w: 22,
              h: 22
            })
          );
        }

        // Mapping arrow v -> adj(v)
        const arrowStyle = getConnectorStyle(theme, arrowRoles[v], isHovered);
        scene.addConnector(
          vp.connector({
            id: `ug-map:${v}`,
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

        // Right subset capsule inside Adjacency Sets oval: flat borderless by default, border ONLY when highlighted
        const isEmptySet = adjList.length === 0;
        const hasSetRole = Boolean(setRoles[v]);
        const sStyle = getSetCapsuleStyle(theme, setRoles[v], isEmptySet);

        scene.addRecord(
          vp.recordBox({
            id: setRecId,
            entityId: v,
            groupKey: `ug-v-${v}`,
            payload: { vertex: v },
            interactive: true,
            x: item.setX,
            y: item.setY,
            w: item.setW,
            h: item.setH,
            alpha: item.alpha,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            ringRadius: 20,
            hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: item.setW, h: item.setH }],
            tooltip: { ...tooltip, anchorY: item.setY - 6 },
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: item.setW,
                h: item.setH,
                radius: 18,
                fill: sStyle.fill,
                stroke: hasSetRole ? sStyle.stroke : theme.TRANSPARENT,
                lineWidth: hasSetRole ? 2.4 : 0,
                text: isEmptySet ? '∅' : undefined,
                textColor: isEmptySet ? theme.EMPTY_TEXT : undefined,
                font: isEmptySet ? `700 17px ${vp.FONT_CODE}` : undefined
              })
            ]
          })
        );

        if (crossSets.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `ug-cross-set:${v}`,
              x: item.setX + 6,
              y: item.setY + 4,
              w: item.setW - 12,
              h: item.setH - 8
            })
          );
        }

        // Render individual braces, commas, and red neighbor tokens inside adj(v)
        const ra = item.ra;
        const rb = item.rb;
        const hasTokensA = ra && ra.tokens && ra.tokens.length > 0;
        const hasTokensB = rb && rb.tokens && rb.tokens.length > 0;

        if (hasTokensA || hasTokensB) {
          const braceAlpha = item.alpha * (hasTokensA && hasTokensB ? 1 : hasTokensB ? Math.min(1, effT * 1.6) : Math.max(0, 1 - effT * 1.4));
          const fs = hasTokensB ? rb.setFontSize : ra.setFontSize;
          if (braceAlpha > 0.03) {
            const lbX = hasTokensA && hasTokensB ? core.lerp(ra.openBraceX, rb.openBraceX, effT) : (hasTokensB ? rb.openBraceX : ra.openBraceX);
            const rbX = hasTokensA && hasTokensB ? core.lerp(ra.closeBraceX, rb.closeBraceX, effT) : (hasTokensB ? rb.closeBraceX : ra.closeBraceX);

            scene.addOverlay(
              vp.textLabel({
                id: `ug-set-lb:${v}`,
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
                id: `ug-set-rb:${v}`,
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
          const hidTokA = new Set(hiddenSetTokensA[v] || []);
          const hidTokB = new Set(hiddenSetTokensB[v] || []);
          const allTokIds = Array.from(new Set([...mapTokA.keys(), ...mapTokB.keys()])).sort((a, b) => a.localeCompare(b));

          const visibleFinalTokens = [];
          allTokIds.forEach(tokId => {
            const ta = mapTokA.get(tokId);
            const tb = mapTokB.get(tokId);
            const tVisA = ta && !hidTokA.has(tokId) ? 1 : 0;
            const tVisB = tb && !hidTokB.has(tokId) ? 1 : 0;

            let tokAlpha = 0;
            let tx = 0;
            let ty = 0;
            let tw = 22;
            let th = 28;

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

            if (tokAlpha <= 0.02) return;
            visibleFinalTokens.push({ id: tokId, tx, ty, tw, th, alpha: tokAlpha });

            const tokKey = `${v}:${tokId}`;
            const tokHl = getTokenHighlightStyle(theme, setTokenRoles[tokKey]);
            if (tokHl) {
              scene.addOverlay(
                vp.flashOverlay('fillRect', {
                  id: `ug-tok-hl:${tokKey}`,
                  x: tx,
                  y: ty,
                  w: tw,
                  h: th,
                  radius: 6,
                  fill: tokHl.fill,
                  stroke: tokHl.stroke,
                  lineWidth: 1.8,
                  alpha: tokAlpha
                })
              );
            }

            scene.addOverlay(
              vp.textLabel({
                id: `ug-tok-txt:${tokKey}`,
                text: tokId,
                x: tx + tw / 2,
                y: item.cy,
                font: `700 ${fs}px ${vp.FONT_CODE}`,
                color: theme.VAL_TEXT,
                align: 'center',
                baseline: 'middle',
                alpha: tokAlpha
              })
            );

            if (crossSetTokens.has(tokKey)) {
              scene.addOverlay(
                vp.flashOverlay('cross', {
                  id: `ug-cross-tok:${tokKey}`,
                  x: tx + 1,
                  y: ty + 2,
                  w: tw - 2,
                  h: th - 4
                })
              );
            }
          });

          // Draw commas between visible tokens cleanly following token positions
          for (let ci = 0; ci < visibleFinalTokens.length - 1; ci++) {
            const cur = visibleFinalTokens[ci];
            const nxt = visibleFinalTokens[ci + 1];
            const cAlpha = Math.min(cur.alpha, nxt.alpha);
            if (cAlpha <= 0.04) continue;
            scene.addOverlay(
              vp.textLabel({
                id: `ug-tok-comma:${v}:${cur.id}`,
                text: ',',
                x: cur.tx + cur.tw + 2,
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

      // 4. Open zone titles (frameless) & bottom Result / Query Set
      const activeVertCount = (stRef.vertices || []).length;
      const activeEdgeCount = ug.listEdges(stRef).length;

      scene.addOverlay(
        vp.textLabel({
          id: 'ug-label:graph-title',
          text: 'Undirected Graph  G = (V, E)',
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
          id: 'ug-label:graph-count',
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
            id: 'ug-label:graph-empty',
            text: 'Empty Graph  (V = ∅, E = ∅)',
            x: graphBox.x + graphBox.w / 2,
            y: graphBox.y + graphBox.h / 2,
            font: `600 16px ${vp.FONT_CODE}`,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
      }

      const mapCenterX = (keysOval.x + setsOval.x + setsOval.w) / 2;
      scene.addOverlay(
        vp.textLabel({
          id: 'ug-label:mapping-title',
          text: 'Adjacency Dictionary Mapping  (dict : V → Set<V>)',
          x: mapCenterX,
          y: 52,
          font: `700 18px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'center',
          baseline: 'middle'
        })
      );

      scene.addOverlay(
        vp.textLabel({
          id: 'ug-label:keys-header',
          text: 'Keys ',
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
          id: 'ug-label:sets-header',
          text: 'Adjacency Sets ',
          x: setsOval.x + setsOval.w / 2,
          y: setsOval.y + 24,
          font: `700 15px ${vp.FONT_VALUE}`,
          color: theme.PTR_BLUE,
          align: 'center',
          baseline: 'middle'
        })
      );

      if (activeVertCount === 0 && !isMorphing) {
        scene.addOverlay(
          vp.textLabel({
            id: 'ug-label:keys-empty',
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
            id: 'ug-label:sets-empty',
            text: '∅',
            x: setsOval.x + setsOval.w / 2,
            y: setsOval.y + setsOval.h / 2 + 12,
            font: `700 22px ${vp.FONT_CODE}`,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
      }

      // Frameless bottom Result / Query Set area (every vertex letter strictly in theme.VAL_TEXT)
      if (meta.querySet) {
        renderQuerySetBar(scene, vp, theme, resultBox, meta.querySet);
      } else {
        const lastRes = stRef.lastResult;
        scene.addOverlay(
          vp.textLabel({
            id: 'ug-label:result-title',
            text: 'Result:',
            x: resultBox.x + 12,
            y: resultBox.y + resultBox.h / 2,
            font: `700 15px ${vp.FONT_VALUE}`,
            color: theme.PTR_BLUE,
            align: 'left',
            baseline: 'middle'
          })
        );

        const textStartX = resultBox.x + 82;
        const maxAvailW = resultBox.w - 94;
        if (lastRes?.segments && lastRes.segments.length > 0) {
          const totalChars = lastRes.segments.reduce((acc, s) => acc + String(s.text || '').length, 0);
          const rawW = totalChars * 15 * 0.615;
          const fs = rawW > maxAvailW ? Math.max(10.5, 15 * (maxAvailW / rawW)) : 15;
          renderSegmentsLine(
            scene,
            vp,
            theme,
            'ug-label:result-seg',
            textStartX,
            resultBox.y + resultBox.h / 2,
            lastRes.segments,
            fs,
            theme.TEXT_DARK,
            1
          );
        } else {
          const resText =
            lastRes?.text ||
            'Graph ready. Select a vertex or edge, or choose an operation.';
          scene.addOverlay(
            vp.textLabel({
              id: 'ug-label:result-text',
              text: resText,
              x: textStartX,
              y: resultBox.y + resultBox.h / 2,
              font: `600 15px ${vp.FONT_CODE}`,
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

  ug.UndirectedGraphSceneCompiler = UndirectedGraphSceneCompiler;
})(globalThis);
