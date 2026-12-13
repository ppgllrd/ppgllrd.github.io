(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const dg = (domains.directedgraph = domains.directedgraph || {});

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
        return { color: theme.PTR_BLUE, lineWidth: 2.6 };
    }
  }

  function buildVertexTooltip(v, succList, inDeg, theme) {
    const setStr = dg.formatSet(succList);
    return {
      text: `Vertex ${v}  |  successors(${v}) = ${setStr}  |  inDeg = ${inDeg}, outDeg = ${succList.length}`,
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
    const str = String(pairStr ?? '');
    const charW = fontSize * 0.62;
    const diEdgeMatch = /^\(([^→]+?)\s*→\s*([^)]+?)\)$/.exec(str);
    const innerMatch = /^\{([^,]+),\s*([^}]+)\}$/.exec(str);
    const termMatch = /^([A-Z][A-Z0-9]{0,2}):(\d+)$/.exec(str);
    const isVertexToken = /^[A-Z][A-Z0-9]{0,2}$/.test(str);

    let pieces = null;
    if (diEdgeMatch) {
      pieces = [
        { text: '(', color: theme.TEXT_DARK },
        { text: diEdgeMatch[1], color: theme.VAL_TEXT },
        { text: ' → ', color: theme.PTR_BLUE },
        { text: diEdgeMatch[2], color: theme.VAL_TEXT },
        { text: ')', color: theme.TEXT_DARK }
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

    if (querySet.candidate || querySet.statusTag) {
      const topY = resultBox.y + 8;
      let cx = startX;
      if (querySet.candidate) {
        const prefixText = querySet.op === 'edges' ? 'DiEdge:' : 'Vertex:';
        scene.addOverlay(
          vp.textLabel({
            id: 'dg-qset:cand-prefix',
            text: prefixText,
            x: cx,
            y: topY,
            font: `600 13.5px ${vp.FONT_VALUE}`,
            color: theme.TEXT_MUTED,
            align: 'left',
            baseline: 'middle'
          })
        );
        cx += querySet.op === 'edges' ? 58 : 58;

        const candW = Math.max(34, querySet.candidate.length * 9.5 + 16);
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'dg-qset:cand-bg',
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
        renderColoredPairText(scene, vp, theme, 'dg-qset:cand', cx + candW / 2, topY, querySet.candidate, 13.5, 1);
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
            id: 'dg-qset:tag-bg',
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
            'dg-qset:tag',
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
              id: 'dg-qset:tag-txt',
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
        id: 'dg-qset:label',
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
          id: 'dg-qset:empty',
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

    const isSetDisplay =
      querySet.op === 'vertices' ||
      querySet.op === 'edges' ||
      querySet.op === 'predecessors' ||
      querySet.op === 'numVertices' ||
      querySet.op === 'inDegree';
    const showBraces = isSetDisplay;
    const countSuffix =
      (querySet.op === 'numVertices' || querySet.op === 'inDegree') && querySet.countValue !== undefined
        ? `  →  ${querySet.countValue}`
        : '';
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
          id: 'dg-qset:lbrace',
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
            id: `dg-qset:hl:${idx}`,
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

      renderColoredPairText(scene, vp, theme, `dg-qset:item:${idx}`, curX + itemW / 2, baseY, itemStr, fontSize, 1);
      curX += itemW;
      if (idx < items.length - 1) {
        scene.addOverlay(
          vp.textLabel({
            id: `dg-qset:comma:${idx}`,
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
          id: 'dg-qset:rbrace',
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
          id: 'dg-qset:count-suffix',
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

  const DirectedGraphSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const { GEOM } = dg;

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

      // 1. Flat borderless mathematical set oval enclosures
      scene.addRecord(
        vp.recordBox({
          id: 'dg-frame:keys-oval',
          x: keysOval.x,
          y: keysOval.y,
          w: keysOval.w,
          h: keysOval.h,
          alpha: 0.86,
          interactive: false,
          cells: [
            vp.rectCell({
              offsetX: 0,
              offsetY: 0,
              w: keysOval.w,
              h: keysOval.h,
              radius: Math.floor(keysOval.w / 2),
              fill: theme.INACTIVE_FILL,
              stroke: theme.TRANSPARENT,
              lineWidth: 0
            })
          ]
        })
      );

      scene.addRecord(
        vp.recordBox({
          id: 'dg-frame:sets-oval',
          x: setsOval.x,
          y: setsOval.y,
          w: setsOval.w,
          h: setsOval.h,
          alpha: 0.86,
          interactive: false,
          cells: [
            vp.rectCell({
              offsetX: 0,
              offsetY: 0,
              w: setsOval.w,
              h: setsOval.h,
              radius: 112,
              fill: theme.INACTIVE_FILL,
              stroke: theme.TRANSPARENT,
              lineWidth: 0
            })
          ]
        })
      );

      const allVerts = Array.from(
        new Set([...(stA.vertices || []), ...(stB.vertices || [])])
      ).sort((a, b) => a.localeCompare(b));

      const interpGraphNodes = [];
      const graphNodeById = Object.create(null);
      const interpDictRows = [];

      for (const v of allVerts) {
        const na = resA.graphNodes?.[v];
        const nb = resB.graphNodes?.[v];
        const visNA = na && !hiddenVertsA.has(v) ? 1 : 0;
        const visNB = nb && !hiddenVertsB.has(v) ? 1 : 0;

        if (na && nb) {
          const gAlpha = isMorphing ? core.lerp(visNA, visNB, effT) : visNB;
          const gNode = {
            id: v,
            alpha: gAlpha,
            gx: core.lerp(na.x, nb.x, effT),
            gy: core.lerp(na.y, nb.y, effT)
          };
          interpGraphNodes.push(gNode);
          graphNodeById[v] = gNode;
        } else if (nb) {
          const gAlpha = visNB ? Math.min(1, effT * 1.55) : 0;
          const gNode = { id: v, alpha: gAlpha, gx: nb.x, gy: nb.y };
          interpGraphNodes.push(gNode);
          graphNodeById[v] = gNode;
        } else if (na && effT < 0.88) {
          const gAlpha = visNA ? Math.max(0, 1 - effT * 1.35) : 0;
          const gNode = { id: v, alpha: gAlpha, gx: na.x, gy: na.y };
          interpGraphNodes.push(gNode);
          graphNodeById[v] = gNode;
        }

        const ra = resA.mappingRows?.[v];
        const rb = resB.mappingRows?.[v];
        const visRA = ra && !hiddenVertsA.has(v) ? 1 : 0;
        const visRB = rb && !hiddenVertsB.has(v) ? 1 : 0;

        if (ra && rb) {
          const dAlpha = isMorphing ? core.lerp(visRA, visRB, effT) : visRB;
          interpDictRows.push({
            id: v,
            alpha: dAlpha,
            ra,
            rb,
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
          });
        } else if (rb) {
          const dAlpha = visRB ? Math.min(1, effT * 1.55) : 0;
          interpDictRows.push({
            id: v,
            alpha: dAlpha,
            ra: rb,
            rb,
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
          });
        } else if (ra && effT < 0.88) {
          const dAlpha = visRA ? Math.max(0, 1 - effT * 1.35) : 0;
          interpDictRows.push({
            id: v,
            alpha: dAlpha,
            ra,
            rb: ra,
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
          });
        }
      }

      // 2. Directed edges with arrowheads (straight when single, symmetric curved quadArc when antiparallel pair exists, selfLoop for u -> u)
      const edgesA = new Map(dg.listEdges(stA).map(([u, v]) => [dg.makeEdgeKey(u, v), [u, v]]));
      const edgesB = new Map(dg.listEdges(stB).map(([u, v]) => [dg.makeEdgeKey(u, v), [u, v]]));
      const allEdgeKeys = Array.from(new Set([...edgesA.keys(), ...edgesB.keys()])).sort();
      const r = GEOM.nodeRadius;

      for (const eKey of allEdgeKeys) {
        const pair = edgesB.get(eKey) || edgesA.get(eKey);
        if (!pair) continue;
        const [u, v] = pair;
        const nodeU = graphNodeById[u];
        const nodeV = graphNodeById[v];
        if (!nodeU || !nodeV) continue;

        const visEA = edgesA.has(eKey) && !hiddenEdgesA.has(eKey) ? 1 : 0;
        const visEB = edgesB.has(eKey) && !hiddenEdgesB.has(eKey) ? 1 : 0;
        const edgeAlpha = Math.min(
          isMorphing ? core.lerp(visEA, visEB, effT) : visEB,
          nodeU.alpha,
          nodeV.alpha
        );
        if (edgeAlpha <= 0.02) continue;

        const edgeHitId = `dg-edge-hit:${eKey}`;
        const isEdgeHovered = hoveredRecordId === edgeHitId;
        const style = getConnectorStyle(theme, edgeRoles[eKey], isEdgeHovered);

        if (u === v) {
          const loopR = r * 0.72;
          const loopOffset = r * 1.18;
          scene.addConnector(
            vp.connector({
              id: `dg-edge:${eKey}`,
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

          const loopApexY = nodeU.gy - loopOffset - loopR;
          if (crossEdges.has(eKey)) {
            scene.addOverlay(
              vp.flashOverlay('cross', {
                id: `dg-cross-edge:${eKey}`,
                x: nodeU.gx - 9,
                y: loopApexY - 9,
                w: 18,
                h: 18
              })
            );
          }

          if (edgeAlpha > 0.35 && visEB > 0) {
            scene.addRecord(
              vp.recordBox({
                id: edgeHitId,
                entityId: eKey,
                payload: { edge: [u, v] },
                interactive: true,
                x: nodeU.gx,
                y: loopApexY,
                w: 0,
                h: 0,
                hitBoxes: [
                  { shape: 'circle', offsetX: 0, offsetY: 0, r: 12 },
                  { shape: 'circle', offsetX: -loopR * 0.65, offsetY: loopR * 0.3, r: 10 },
                  { shape: 'circle', offsetX: loopR * 0.65, offsetY: loopR * 0.3, r: 10 }
                ],
                tooltip: {
                  text: `Directed edge (${u} → ${v}) — click to load u = ${u}, v = ${v}`,
                  color: theme.PTR_BLUE,
                  anchorY: loopApexY - 8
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

        const revKey = dg.makeEdgeKey(v, u);
        const revVisA = edgesA.has(revKey) && !hiddenEdgesA.has(revKey) ? 1 : 0;
        const revVisB = edgesB.has(revKey) && !hiddenEdgesB.has(revKey) ? 1 : 0;
        const curveFactor = isMorphing ? core.lerp(revVisA, revVisB, effT) : revVisB;
        const curveOffset = Math.min(28, Math.max(18, dist * 0.16)) * curveFactor;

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
          // Right-hand perpendicular normal flips sign when direction reverses (u->v vs v->u), separating bidirectional arcs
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
              id: `dg-edge:${eKey}`,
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
              id: `dg-edge:${eKey}`,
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

        if (crossEdges.has(eKey)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `dg-cross-edge:${eKey}`,
              x: midX - 9,
              y: midY - 9,
              w: 18,
              h: 18
            })
          );
        }

        if (edgeAlpha > 0.35 && visEB > 0) {
          const steps = Math.max(4, Math.min(14, Math.ceil((dist - r * 2) / 14)));
          const hitBoxes = [];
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
              payload: { edge: [u, v] },
              interactive: true,
              x: midX,
              y: midY,
              w: 0,
              h: 0,
              hitBoxes,
              tooltip: {
                text: `Directed edge (${u} → ${v}) — click to load u = ${u}, v = ${v}`,
                color: theme.PTR_BLUE,
                anchorY: midY
              },
              cells: []
            })
          );
        }
      }

      // 3a. Graph Vertex Circles
      for (const gNode of interpGraphNodes) {
        if (gNode.alpha <= 0.02) continue;
        const v = gNode.id;
        const nodeRecId = `dg-node:${v}`;
        const keyRecId = `dg-key:${v}`;
        const setRecId = `dg-set:${v}`;
        const isHovered =
          hoveredRecordId === nodeRecId ||
          hoveredRecordId === keyRecId ||
          hoveredRecordId === setRecId;

        const succList = stRef.adj?.[v] || stB.adj?.[v] || stA.adj?.[v] || [];
        const inDeg = dg.getPredecessors(stRef, v).length;
        const tooltip = buildVertexTooltip(v, succList, inDeg, theme);

        const hasNodeRole = Boolean(nodeRoles[v]);
        const nStyle = getNodeCircleStyle(theme, nodeRoles[v]);
        vc.createTreeCircleNode(theme, scene, {
          id: nodeRecId,
          entityId: v,
          groupKey: `dg-v-${v}`,
          payload: { vertex: v },
          interactive: true,
          x: gNode.gx,
          y: gNode.gy,
          r,
          scale: 1,
          alpha: gNode.alpha,
          fill: nStyle.fill,
          stroke: hasNodeRole ? nStyle.stroke : theme.TRANSPARENT,
          lineWidth: hasNodeRole ? 3.0 : 0,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          value: v,
          textColor: nStyle.text,
          font: `700 ${1.2 * (v.length >= 3 ? 13 : 17)}px ${vp.FONT_CODE}`,
          tooltip: { ...tooltip, anchorY: gNode.gy - r }
        });

        if (flashNodes.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('circleFlash', {
              id: `dg-flash-node:${v}`,
              x: gNode.gx,
              y: gNode.gy,
              r: r + 4
            })
          );
        }
        if (crossNodes.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `dg-cross-node:${v}`,
              x: gNode.gx - r + 5,
              y: gNode.gy - r + 5,
              w: (r - 5) * 2,
              h: (r - 5) * 2
            })
          );
        }
      }

      // 3b. Dictionary Mapping Rows (Keys -> Successor Sets)
      for (const item of interpDictRows) {
        if (item.alpha <= 0.02) continue;
        const v = item.id;
        const nodeRecId = `dg-node:${v}`;
        const keyRecId = `dg-key:${v}`;
        const setRecId = `dg-set:${v}`;
        const isHovered =
          hoveredRecordId === nodeRecId ||
          hoveredRecordId === keyRecId ||
          hoveredRecordId === setRecId;

        const succList = stRef.adj?.[v] || stB.adj?.[v] || stA.adj?.[v] || [];
        const inDeg = dg.getPredecessors(stRef, v).length;
        const tooltip = buildVertexTooltip(v, succList, inDeg, theme);

        const kHighlight = getKeyHighlightStyle(theme, keyRoles[v]);
        const keyCellW = kHighlight ? 38 : item.keyW;
        const keyCellH = kHighlight ? 30 : item.keyH;
        const keyCellX = kHighlight ? item.keyCenterX - keyCellW / 2 : item.keyX;
        const keyCellY = kHighlight ? item.cy - keyCellH / 2 : item.cy - item.keyH / 2;

        scene.addRecord(
          vp.recordBox({
            id: keyRecId,
            entityId: v,
            groupKey: `dg-v-${v}`,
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
              id: `dg-flash-key:${v}`,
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
              id: `dg-cross-key:${v}`,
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
            id: `dg-map:${v}`,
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

        const isEmptySet = succList.length === 0;
        const hasSetRole = Boolean(setRoles[v]);
        const sStyle = getSetCapsuleStyle(theme, setRoles[v], isEmptySet);

        scene.addRecord(
          vp.recordBox({
            id: setRecId,
            entityId: v,
            groupKey: `dg-v-${v}`,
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
              id: `dg-cross-set:${v}`,
              x: item.setX + 6,
              y: item.setY + 4,
              w: item.setW - 12,
              h: item.setH - 8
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
            (hasTokensA && hasTokensB ? 1 : hasTokensB ? Math.min(1, effT * 1.6) : Math.max(0, 1 - effT * 1.4));
          const fs = hasTokensB ? rb.setFontSize : ra.setFontSize;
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
                id: `dg-set-lb:${v}`,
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
                id: `dg-set-rb:${v}`,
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
                  id: `dg-tok-hl:${tokKey}`,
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
                id: `dg-tok-txt:${tokKey}`,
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
                  id: `dg-cross-tok:${tokKey}`,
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
                id: `dg-tok-comma:${v}:${cur.id}`,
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

      // 4. Open zone titles & bottom Result / Query Set
      const activeVertCount = (stRef.vertices || []).length;
      const activeEdgeCount = dg.listEdges(stRef).length;
      const visibleDictCount = Object.keys(resB.mappingRows || {}).length;

      scene.addOverlay(
        vp.textLabel({
          id: 'dg-label:graph-title',
          text: 'Directed Graph  G = (V, E)',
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
          id: 'dg-label:graph-count',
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
            id: 'dg-label:graph-empty',
            text: 'Empty Directed Graph  (V = ∅, E = ∅)',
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
          id: 'dg-label:mapping-title',
          text: 'Adjacency Dictionary Mapping  (successorsOf : V → Set<V>)',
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
          id: 'dg-label:keys-header',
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
          id: 'dg-label:sets-header',
          text: 'Successor Sets',
          x: setsOval.x + setsOval.w / 2,
          y: setsOval.y + 24,
          font: `700 15px ${vp.FONT_VALUE}`,
          color: theme.PTR_BLUE,
          align: 'center',
          baseline: 'middle'
        })
      );

      if (visibleDictCount === 0 && !isMorphing) {
        scene.addOverlay(
          vp.textLabel({
            id: 'dg-label:keys-empty',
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
            id: 'dg-label:sets-empty',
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

      if (meta.querySet) {
        renderQuerySetBar(scene, vp, theme, resultBox, meta.querySet);
      } else {
        const lastRes = stRef.lastResult;
        scene.addOverlay(
          vp.textLabel({
            id: 'dg-label:result-title',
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
            'dg-label:result-seg',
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
            'Directed graph ready. Select a vertex or directed edge, or choose an operation.';
          scene.addOverlay(
            vp.textLabel({
              id: 'dg-label:result-text',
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

  dg.DirectedGraphSceneCompiler = DirectedGraphSceneCompiler;
})(globalThis);
