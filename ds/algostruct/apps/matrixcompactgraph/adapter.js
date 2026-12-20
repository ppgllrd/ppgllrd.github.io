(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const mcg = (domains.matrixcompactgraph = domains.matrixcompactgraph || {});

  function getRoleStyle(theme, role, defaults) {
    switch (role) {
      case 'ACTIVE':
        return { fill: theme.WARM_CELL_BG, stroke: theme.PATH_EDGE, text: defaults.text };
      case 'NEW':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN, text: defaults.text };
      case 'MODIFIED':
        return { fill: theme.DICT_VAL_BG, stroke: theme.PATH_EDGE, text: defaults.text };
      case 'FOUND':
        return { fill: theme.NODE_VAL_BG, stroke: theme.GREEN, text: defaults.text };
      case 'DELETE':
        return { fill: theme.EMPTY_FILL, stroke: theme.RED, text: defaults.text };
      default:
        return defaults;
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

  function buildVertexTooltip(v, idx, neighbors, theme) {
    return {
      text: `Vertex ${v}  |  index = ${idx}  |  neighbors = ${mcg.formatSet(neighbors)}`,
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
    const edgeMatch = /^([A-Z][A-Z0-9]{0,2})\s*-\s*([A-Z][A-Z0-9]{0,2})$/.exec(str);
    const termMatch = /^([A-Z][A-Z0-9]{0,2}):(\d+)$/.exec(str);
    const isVertexToken = /^[A-Z][A-Z0-9]{0,2}$/.test(str);

    let pieces = null;
    if (edgeMatch) {
      pieces = [
        { text: edgeMatch[1], color: theme.VAL_TEXT },
        { text: ' - ', color: theme.PTR_BLUE },
        { text: edgeMatch[2], color: theme.VAL_TEXT }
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
        const prefixText = querySet.op === 'edges' ? 'Edge:' : 'Vertex:';
        scene.addOverlay(
          vp.textLabel({
            id: 'mcg-qset:cand-prefix',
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
            id: 'mcg-qset:cand-bg',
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
        renderColoredPairText(scene, vp, theme, 'mcg-qset:cand', cx + candW / 2, topY, querySet.candidate, 13.5, 1);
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
            id: 'mcg-qset:tag-bg',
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
            'mcg-qset:tag',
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
              id: 'mcg-qset:tag-txt',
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
        id: 'mcg-qset:label',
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
          id: 'mcg-qset:empty',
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

    const showBraces =
      querySet.op === 'vertices' ||
      querySet.op === 'edges' ||
      querySet.op === 'successors' ||
      querySet.op === 'degree' ||
      querySet.op === 'numberOfVertices';
    const countSuffix =
      querySet.op === 'numberOfEdges' && querySet.countValue !== undefined
        ? `  →  ${querySet.countValue}`
        : querySet.op === 'degree' && querySet.countValue !== undefined
          ? `  (deg = ${querySet.countValue})`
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
          id: 'mcg-qset:lbrace',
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
            id: `mcg-qset:hl:${idx}`,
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

      renderColoredPairText(scene, vp, theme, `mcg-qset:item:${idx}`, curX + itemW / 2, baseY, itemStr, fontSize, 1);
      curX += itemW;
      if (idx < items.length - 1) {
        scene.addOverlay(
          vp.textLabel({
            id: `mcg-qset:comma:${idx}`,
            text: querySet.op === 'numberOfEdges' ? '+' : ',',
            x: curX + 5,
            y: baseY + (querySet.op === 'numberOfEdges' ? 0 : 1),
            font: `700 ${fontSize}px ${vp.FONT_CODE}`,
            color: theme.TEXT_DARK,
            align: 'center',
            baseline: 'middle'
          })
        );
        curX += querySet.op === 'numberOfEdges' ? 12 : 10;
      }
    });

    if (showBraces) {
      scene.addOverlay(
        vp.textLabel({
          id: 'mcg-qset:rbrace',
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
          id: 'mcg-qset:count-suffix',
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

  function renderZoneBackdrop(scene, vp, theme, id, box) {
    scene.addRecord(
      vp.recordBox({
        id,
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        interactive: false,
        alpha: 0.72,
        cells: [
          vp.rectCell({
            offsetX: 0,
            offsetY: 0,
            w: box.w,
            h: box.h,
            radius: 16,
            fill: theme.INACTIVE_FILL,
            stroke: theme.TRANSPARENT,
            lineWidth: 0
          })
        ]
      })
    );
  }

  const MatrixCompactGraphSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const { GEOM } = mcg;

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
      const resRef = refSnap.resolved;
      const meta = refSnap.meta || {};

      const hiddenEdgesA = new Set((refA.meta || {}).hiddenEdges || []);
      const hiddenEdgesB = new Set((refB.meta || {}).hiddenEdges || []);

      const nodeRoles = meta.nodeRoles || {};
      const mapRoles = meta.mapRoles || {};
      const slotRoles = meta.slotRoles || {};
      const edgeRoles = meta.edgeRoles || {};
      const cellRoles = meta.cellRoles || {};
      const rowRoles = meta.rowRoles || {};
      const colRoles = meta.colRoles || {};
      const indexMarkers = meta.indexMarkers || {};

      const flashNodes = new Set(meta.flashNodes || []);
      const flashKeys = new Set(meta.flashKeys || []);
      const flashSlots = new Set(meta.flashSlots || []);
      const flashCells = new Set(meta.flashCells || []);
      const crossNodes = new Set(meta.crossNodes || []);
      const crossKeys = new Set(meta.crossKeys || []);
      const crossSlots = new Set(meta.crossSlots || []);
      const crossCells = new Set(meta.crossCells || []);
      const crossEdges = new Set(meta.crossEdges || []);

      const graphBox = resRef.graphBox;
      const arrBox = resRef.arrBox;
      const mapBox = resRef.mapBox;
      const matrixBox = resRef.matrixBox;
      const resultBox = resRef.resultBox;

      const cap = stRef.capacity || mcg.INITIAL_CAPACITY;
      const nVerts = stRef.numVertices ?? 0;

      // Sub-square [0..nVerts-1] is always meaningful when nVerts > 0, and becomes focused when meta.subMatrix is present
      const explicitSub = meta.subMatrix && meta.subMatrix.max >= 0 ? meta.subMatrix : null;
      const activeSub = explicitSub || (nVerts > 0 ? { min: 0, max: nVerts - 1 } : null);
      const hasSubFocus = Boolean(explicitSub);

      // 1. Soft borderless backdrop zones for internal data structure panels
      renderZoneBackdrop(scene, vp, theme, 'mcg-zone:arr', arrBox);
      renderZoneBackdrop(scene, vp, theme, 'mcg-zone:map', mapBox);
      renderZoneBackdrop(scene, vp, theme, 'mcg-zone:mat', matrixBox);

      // 2. Interpolate Graph Vertices
      const vertsA = Object.keys(stA.vertexToIndex || {});
      const vertsB = Object.keys(stB.vertexToIndex || {});
      const allVerts = Array.from(new Set([...vertsA, ...vertsB])).sort((a, b) => a.localeCompare(b));
      const interpById = Object.create(null);

      for (const v of allVerts) {
        const na = resA.graphNodes?.[v];
        const nb = resB.graphNodes?.[v];
        if (na && nb) {
          interpById[v] = { id: v, alpha: 1, gx: core.lerp(na.x, nb.x, effT), gy: core.lerp(na.y, nb.y, effT) };
        } else if (nb) {
          interpById[v] = { id: v, alpha: Math.min(1, effT * 1.55), gx: nb.x, gy: nb.y };
        } else if (na && effT < 0.88) {
          interpById[v] = { id: v, alpha: Math.max(0, 1 - effT * 1.35), gx: na.x, gy: na.y };
        }
      }

      // 3. Undirected Edges
      const edgesListA = Array.isArray(refA.meta?.visualEdges) ? refA.meta.visualEdges : mcg.listEdges(stA);
      const edgesListB = Array.isArray(refB.meta?.visualEdges) ? refB.meta.visualEdges : mcg.listEdges(stB);
      const edgesA = new Map(edgesListA.map(([u, v]) => [mcg.makeEdgeKey(u, v), u < v ? [u, v] : [v, u]]));
      const edgesB = new Map(edgesListB.map(([u, v]) => [mcg.makeEdgeKey(u, v), u < v ? [u, v] : [v, u]]));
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
        const edgeHitId = `mcg-edge-hit:${eKey}`;
        const isEdgeHovered = hoveredRecordId === edgeHitId;
        const style = getConnectorStyle(theme, edgeRoles[eKey], isEdgeHovered);

        scene.addConnector(
          vp.connector({
            id: `mcg-edge:${eKey}`,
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
              id: `mcg-cross-edge:${eKey}`,
              x: midX - 9,
              y: midY - 9,
              w: 18,
              h: 18
            })
          );
        }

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

      // 4. Graph Vertex Circles
      for (const v of allVerts) {
        const item = interpById[v];
        if (!item || item.alpha <= 0.02) continue;
        const nodeRecId = `mcg-node:${v}`;
        const mapRecId = `mcg-map:${v}`;
        const idx = stRef.vertexToIndex?.[v] ?? stB.vertexToIndex?.[v] ?? stA.vertexToIndex?.[v];
        const slotRecId = idx !== undefined ? `mcg-slot:${idx}` : null;
        const isHovered =
          hoveredRecordId === nodeRecId ||
          hoveredRecordId === mapRecId ||
          (slotRecId && hoveredRecordId === slotRecId);

        const neighbors = mcg.getNeighborsFromMatrix(stRef, v);
        const tooltip = buildVertexTooltip(v, idx ?? '—', neighbors, theme);
        const hasNodeRole = Boolean(nodeRoles[v]);
        const nStyle = getRoleStyle(theme, nodeRoles[v], {
          fill: theme.NODE_VAL_BG,
          stroke: theme.NODE_VAL_STROKE,
          text: theme.VAL_TEXT
        });

        vc.createTreeCircleNode(theme, scene, {
          id: nodeRecId,
          entityId: v,
          groupKey: `mcg-v-${v}`,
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
              id: `mcg-flash-node:${v}`,
              x: item.gx,
              y: item.gy,
              r: r + 4
            })
          );
        }
        if (crossNodes.has(v)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `mcg-cross-node:${v}`,
              x: item.gx - r + 5,
              y: item.gy - r + 5,
              w: (r - 5) * 2,
              h: (r - 5) * 2
            })
          );
        }
      }

      // 5. Graph Zone Title (displays numVertices & capacity; no stored edge count)
      scene.addOverlay(
        vp.textLabel({
          id: 'mcg-label:graph-title',
          text: 'Undirected Graph  G = (V, E)',
          x: graphBox.x + 10,
          y: graphBox.y + 14,
          font: `700 17px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );
      scene.addOverlay(
        vp.textLabel({
          id: 'mcg-label:graph-cap',
          text: `numVertices = ${nVerts} · cap = ${cap}`,
          x: graphBox.x + graphBox.w - 10,
          y: graphBox.y + 14,
          font: `600 13px ${vp.FONT_CODE}`,
          color: theme.TEXT_MUTED,
          align: 'right',
          baseline: 'middle'
        })
      );
      if (nVerts === 0 && !isMorphing) {
        scene.addOverlay(
          vp.textLabel({
            id: 'mcg-label:graph-empty',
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

      // 6. indexToVertex[] Horizontal Array Zone + numVertices compact boundary
      scene.addOverlay(
        vp.textLabel({
          id: 'mcg-label:arr-title',
          text: `indexToVertex[ ]  (V[ ], length = ${cap})`,
          x: arrBox.x + 16,
          y: arrBox.y + 16,
          font: `700 14.5px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );

      // numVertices badge at top-right of arrBox
      const nvRole = meta.numVerticesRole;
      const nvStyle = getRoleStyle(theme, nvRole, {
        fill: theme.DIST_BADGE_BG,
        stroke: theme.PTR_BLUE,
        text: theme.DIST_BADGE_TEXT
      });
      const nvText = `numVertices = ${nVerts}`;
      const nvW = 148;
      const nvX = arrBox.x + arrBox.w - 16 - nvW;
      const nvY = arrBox.y + 6;
      scene.addOverlay(
        vp.flashOverlay('fillRect', {
          id: 'mcg-numvertices:badge',
          x: nvX,
          y: nvY,
          w: nvW,
          h: 22,
          radius: 7,
          fill: nvStyle.fill,
          stroke: nvRole ? nvStyle.stroke : theme.NODE_PTR_BORDER,
          lineWidth: nvRole ? 2.0 : 1.2
        })
      );
      scene.addOverlay(
        vp.textLabel({
          id: 'mcg-numvertices:text',
          text: nvText,
          x: nvX + nvW / 2,
          y: nvY + 11.5,
          font: `700 12.5px ${vp.FONT_CODE}`,
          color: nvRole ? theme.TEXT_DARK : nvStyle.text,
          align: 'center',
          baseline: 'middle'
        })
      );

      for (const slot of resRef.arraySlots) {
        const val = stRef.indexToVertex?.[slot.index] ?? null;
        const role = slotRoles[slot.index];
        const isEmpty = val === null;
        const hasRole = Boolean(role);
        const sStyle = getRoleStyle(theme, role, {
          fill: isEmpty ? theme.EMPTY_FILL : theme.NODE_VAL_BG,
          stroke: isEmpty ? theme.EMPTY_STROKE : theme.NODE_VAL_STROKE,
          text: isEmpty ? theme.EMPTY_TEXT : theme.VAL_TEXT
        });
        const slotRecId = `mcg-slot:${slot.index}`;
        const vRecId = val ? `mcg-node:${val}` : null;
        const mapRecId = val ? `mcg-map:${val}` : null;
        const isHovered =
          hoveredRecordId === slotRecId ||
          (vRecId && hoveredRecordId === vRecId) ||
          (mapRecId && hoveredRecordId === mapRecId);

        scene.addOverlay(
          vp.textLabel({
            id: `mcg-slot-idx:${slot.index}`,
            text: String(slot.index),
            x: slot.x + slot.w / 2,
            y: slot.y - 11,
            font: `700 ${cap > 10 ? 10.5 : 12}px ${vp.FONT_CODE}`,
            color: hasRole ? theme.PTR_BLUE : slot.index < nVerts ? theme.TEXT_DARK : theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );

        scene.addRecord(
          vp.recordBox({
            id: slotRecId,
            entityId: val || `slot-${slot.index}`,
            groupKey: val ? `mcg-v-${val}` : undefined,
            payload: val ? { vertex: val } : null,
            interactive: Boolean(val),
            x: slot.x,
            y: slot.y,
            w: slot.w,
            h: slot.h,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            ringRadius: 8,
            tooltip: val
              ? { text: `indexToVertex[${slot.index}] = ${val}`, color: theme.PTR_BLUE, anchorY: slot.y - 6 }
              : { text: `indexToVertex[${slot.index}] = null (unused ≥ numVertices)`, color: theme.TEXT_MUTED, anchorY: slot.y - 6 },
            cells: [
              vp.rectCell({
                offsetX: 0,
                offsetY: 0,
                w: slot.w,
                h: slot.h,
                radius: 7,
                fill: sStyle.fill,
                stroke: hasRole ? sStyle.stroke : theme.TRANSPARENT,
                lineWidth: hasRole ? 2.4 : 0,
                text: isEmpty ? 'null' : val,
                textColor: sStyle.text,
                font: `${isEmpty ? '600' : '700'} ${isEmpty ? (cap > 10 ? 9.5 : 11.5) : (cap > 10 ? 13 : 16)}px ${vp.FONT_CODE}`
              })
            ]
          })
        );

        if (flashSlots.has(slot.index)) {
          scene.addOverlay(
            vp.flashOverlay('boxFlash', {
              id: `mcg-flash-slot:${slot.index}`,
              x: slot.x - 2,
              y: slot.y - 2,
              w: slot.w + 4,
              h: slot.h + 4
            })
          );
        }
        if (crossSlots.has(slot.index)) {
          scene.addOverlay(
            vp.flashOverlay('cross', {
              id: `mcg-cross-slot:${slot.index}`,
              x: slot.x + 4,
              y: slot.y + 4,
              w: slot.w - 8,
              h: slot.h - 8
            })
          );
        }

        // Index role markers below slot (index / last / index=last)
        const markerTxt = indexMarkers[slot.index];
        if (markerTxt) {
          const isDel = markerTxt.includes('index');
          const mCol = isDel ? theme.RED : theme.PATH_EDGE;
          const mW = markerTxt.length > 6 ? Math.max(slot.w + 18, 72) : Math.max(42, Math.min(slot.w + 6, 54));
          const mX = slot.x + (slot.w - mW) / 2;
          const mY = slot.y + slot.h + 5;
          scene.addOverlay(
            vp.flashOverlay('fillRect', {
              id: `mcg-slot-marker-bg:${slot.index}`,
              x: mX,
              y: mY,
              w: mW,
              h: 18,
              radius: 5,
              fill: isDel ? theme.EMPTY_FILL : theme.WARM_CELL_BG,
              stroke: mCol,
              lineWidth: 1.5
            })
          );
          scene.addOverlay(
            vp.textLabel({
              id: `mcg-slot-marker-txt:${slot.index}`,
              text: markerTxt,
              x: slot.x + slot.w / 2,
              y: mY + 9.5,
              font: `700 10.5px ${vp.FONT_CODE}`,
              color: mCol,
              align: 'center',
              baseline: 'middle'
            })
          );
        }
      }

      // Draw compact prefix boundary line & label at index = nVerts
      if (resRef.arraySlots.length > 0) {
        const firstSlot = resRef.arraySlots[0];
        let boundX;
        if (nVerts <= 0) {
          boundX = firstSlot.x - 3;
        } else if (nVerts < resRef.arraySlots.length) {
          const leftSlot = resRef.arraySlots[nVerts - 1];
          const rightSlot = resRef.arraySlots[nVerts];
          boundX = (leftSlot.x + leftSlot.w + rightSlot.x) / 2;
        } else {
          const lastSlot = resRef.arraySlots[resRef.arraySlots.length - 1];
          boundX = lastSlot.x + lastSlot.w + 3;
        }
        scene.addConnector(
          vp.connector({
            id: 'mcg-prefix-divider',
            route: 'line',
            x1: boundX,
            y1: firstSlot.y - 6,
            x2: boundX,
            y2: firstSlot.y + firstSlot.h + 12,
            color: nvRole ? theme.PATH_EDGE : theme.PTR_BLUE,
            lineWidth: 2.2,
            dashed: true,
            showHead: false
          })
        );
        const prefixHint = nVerts > 0 ? `occupied [0..${nVerts - 1}]` : 'empty [0..-1]';
        scene.addOverlay(
          vp.textLabel({
            id: 'mcg-prefix-label',
            text: prefixHint,
            x: arrBox.x + 16,
            y: firstSlot.y + firstSlot.h + 16,
            font: `600 11.5px ${vp.FONT_CODE}`,
            color: theme.PTR_BLUE,
            align: 'left',
            baseline: 'middle'
          })
        );
      }

      // 7. vertexToIndex Dictionary Zone
      scene.addOverlay(
        vp.textLabel({
          id: 'mcg-label:map-title',
          text: 'vertexToIndex  (Dictionary)',
          x: mapBox.x + 14,
          y: mapBox.y + 18,
          font: `700 14.5px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );

      if (resRef.mapRows.length === 0) {
        scene.addOverlay(
          vp.textLabel({
            id: 'mcg-label:map-empty',
            text: '(empty dictionary)',
            x: mapBox.x + mapBox.w / 2,
            y: mapBox.y + mapBox.h / 2 + 10,
            font: `italic 14px ${vp.FONT_VALUE}`,
            color: theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle'
          })
        );
      } else {
        for (const row of resRef.mapRows) {
          const v = row.vertex;
          const role = mapRoles[v];
          const hasRole = Boolean(role);
          const mStyle = getRoleStyle(theme, role, {
            fill: theme.NODE_VAL_BG,
            stroke: theme.NODE_VAL_STROKE,
            text: theme.VAL_TEXT
          });
          const idxStyle = getRoleStyle(theme, role, {
            fill: theme.DIST_BADGE_BG,
            stroke: theme.PTR_BLUE,
            text: theme.DIST_BADGE_TEXT
          });
          const mapRecId = `mcg-map:${v}`;
          const isHovered =
            hoveredRecordId === mapRecId ||
            hoveredRecordId === `mcg-node:${v}` ||
            hoveredRecordId === `mcg-slot:${row.index}`;

          scene.addRecord(
            vp.recordBox({
              id: mapRecId,
              entityId: v,
              groupKey: `mcg-v-${v}`,
              payload: { vertex: v },
              interactive: true,
              x: row.keyX,
              y: row.keyY,
              w: row.keyW,
              h: row.keyH,
              ringColor: isHovered ? theme.RING_FOCUS : null,
              ringRadius: 8,
              tooltip: { text: `vertexToIndex.valueOf(${v}) = ${row.index}`, color: theme.PTR_BLUE, anchorY: row.keyY - 4 },
              cells: [
                vp.rectCell({
                  offsetX: 0,
                  offsetY: 0,
                  w: row.keyW,
                  h: row.keyH,
                  radius: 8,
                  fill: mStyle.fill,
                  stroke: hasRole ? mStyle.stroke : theme.TRANSPARENT,
                  lineWidth: hasRole ? 2.2 : 0,
                  text: v,
                  textColor: theme.VAL_TEXT,
                  font: `700 ${resRef.mapRows.length > 10 ? 13.5 : 15}px ${vp.FONT_CODE}`
                })
              ]
            })
          );

          const arrowStyle = getConnectorStyle(theme, role, isHovered);
          scene.addConnector(
            vp.connector({
              id: `mcg-map-arr:${v}`,
              route: 'line',
              x1: row.arrowX1,
              y1: row.cy,
              x2: row.arrowX2,
              y2: row.cy,
              color: arrowStyle.color,
              lineWidth: arrowStyle.lineWidth,
              head: 10,
              showHead: true,
              roundCap: true
            })
          );

          scene.addOverlay(
            vp.flashOverlay('fillRect', {
              id: `mcg-map-idx:${v}`,
              x: row.idxX,
              y: row.idxY,
              w: row.idxW,
              h: row.idxH,
              radius: 8,
              fill: idxStyle.fill,
              stroke: hasRole ? idxStyle.stroke : theme.TRANSPARENT,
              lineWidth: hasRole ? 2.0 : 0
            })
          );
          scene.addOverlay(
            vp.textLabel({
              id: `mcg-map-idx-txt:${v}`,
              text: String(row.index),
              x: row.idxX + row.idxW / 2,
              y: row.cy + 0.5,
              font: `700 ${resRef.mapRows.length > 10 ? 13 : 14.5}px ${vp.FONT_CODE}`,
              color: idxStyle.text,
              align: 'center',
              baseline: 'middle'
            })
          );

          if (flashKeys.has(v)) {
            scene.addOverlay(
              vp.flashOverlay('boxFlash', {
                id: `mcg-flash-key:${v}`,
                x: row.keyX - 2,
                y: row.keyY - 2,
                w: row.keyW + 4,
                h: row.keyH + 4
              })
            );
          }
          if (crossKeys.has(v)) {
            scene.addOverlay(
              vp.flashOverlay('cross', {
                id: `mcg-cross-key:${v}`,
                x: row.keyX + 6,
                y: row.keyY + 3,
                w: row.keyW - 12,
                h: row.keyH - 6
              })
            );
          }
        }
      }

      // 8. boolean[][] matrix Zone (with framed [0..numVertices-1] × [0..numVertices-1] compact square)
      const grid = resRef.matrixGrid;
      const hasSubMatrix = Boolean(activeSub && activeSub.max >= 0 && activeSub.max < cap);

      scene.addOverlay(
        vp.textLabel({
          id: 'mcg-label:mat-title',
          text: `matrix[ ][ ]  (boolean[${cap}][${cap}])`,
          x: matrixBox.x + 16,
          y: matrixBox.y + 18,
          font: `700 14.5px ${vp.FONT_VALUE}`,
          color: theme.TEXT_DARK,
          align: 'left',
          baseline: 'middle'
        })
      );
      scene.addOverlay(
        vp.textLabel({
          id: 'mcg-label:mat-sub',
          text: hasSubMatrix
            ? `occupied square [0..${activeSub.max}] × [0..${activeSub.max}]`
            : 'empty (0 occupied rows/cols)',
          x: matrixBox.x + matrixBox.w - 16,
          y: matrixBox.y + 18,
          font: `600 12px ${hasSubMatrix ? vp.FONT_CODE : vp.FONT_VALUE}`,
          color: hasSubFocus ? theme.PATH_EDGE : theme.TEXT_MUTED,
          align: 'right',
          baseline: 'middle'
        })
      );

      const step = grid.cellSize + grid.cellGap;
      const hdrFont = cap > 10 ? 10 : 11.5;
      const cellFont = cap > 10 ? 10.5 : 13;

      for (let i = 0; i < cap; i++) {
        const vLabel = stRef.indexToVertex?.[i] ?? null;
        const cx = grid.x + i * step + grid.cellSize / 2;
        const cy = grid.y + i * step + grid.cellSize / 2;
        const cRole = colRoles[i];
        const rRole = rowRoles[i];
        const inSubRange = Boolean(hasSubMatrix && i <= activeSub.max);

        if (vLabel) {
          scene.addOverlay(
            vp.textLabel({
              id: `mcg-mat-col-v:${i}`,
              text: vLabel,
              x: cx,
              y: grid.y - (cap > 10 ? 22 : 25),
              font: `700 ${hdrFont}px ${vp.FONT_CODE}`,
              color: theme.VAL_TEXT,
              align: 'center',
              baseline: 'middle',
              alpha: !inSubRange ? 0.35 : 1
            })
          );
        }
        scene.addOverlay(
          vp.textLabel({
            id: `mcg-mat-col-i:${i}`,
            text: String(i),
            x: cx,
            y: grid.y - (cap > 10 ? 10 : 11),
            font: `700 ${hdrFont}px ${vp.FONT_CODE}`,
            color: cRole ? theme.PTR_BLUE : inSubRange ? theme.TEXT_DARK : theme.TEXT_MUTED,
            align: 'center',
            baseline: 'middle',
            alpha: !inSubRange ? 0.42 : 1
          })
        );

        if (vLabel) {
          scene.addOverlay(
            vp.textLabel({
              id: `mcg-mat-row-v:${i}`,
              text: vLabel,
              x: grid.x - (cap > 10 ? 24 : 28),
              y: cy,
              font: `700 ${hdrFont}px ${vp.FONT_CODE}`,
              color: theme.VAL_TEXT,
              align: 'right',
              baseline: 'middle',
              alpha: !inSubRange ? 0.35 : 1
            })
          );
        }
        scene.addOverlay(
          vp.textLabel({
            id: `mcg-mat-row-i:${i}`,
            text: String(i),
            x: grid.x - 8,
            y: cy,
            font: `700 ${hdrFont}px ${vp.FONT_CODE}`,
            color: rRole ? theme.PTR_BLUE : inSubRange ? theme.TEXT_DARK : theme.TEXT_MUTED,
            align: 'right',
            baseline: 'middle',
            alpha: !inSubRange ? 0.42 : 1
          })
        );
      }

      for (let i = 0; i < cap; i++) {
        const u = stRef.indexToVertex?.[i] ?? null;
        for (let j = 0; j < cap; j++) {
          const v = stRef.indexToVertex?.[j] ?? null;
          const isTrue = Boolean(stRef.matrix?.[i]?.[j]);
          const cKey = mcg.makeCellKey(i, j);
          const cellRecId = `mcg-cell:${cKey}`;
          const isHovered = hoveredRecordId === cellRecId;
          const cRole = cellRoles[cKey] || rowRoles[i] || colRoles[j];
          const inSubSquare = Boolean(hasSubMatrix && i <= activeSub.max && j <= activeSub.max);
          const isDiag = i === j;

          const defaultFill =
             !inSubSquare || isDiag
              ? theme.PILL_BG
              : theme.INACTIVE_FILL;
          const defaultStroke = isTrue ? theme.NODE_PTR_BORDER : theme.TRANSPARENT;
          const defaultText = isTrue ? theme.PTR_BLUE : theme.TEXT_MUTED;
          const style = getRoleStyle(theme, cRole, {
            fill: defaultFill,
            stroke: defaultStroke,
            text: defaultText
          });

          const cellX = grid.x + j * step;
          const cellY = grid.y + i * step;
          const hasExplicitRole = Boolean(cellRoles[cKey]);
          const eKey = u && v && u !== v ? mcg.makeEdgeKey(u, v) : null;
          const tooltipText = u && v
            ? `matrix[${i}][${j}] = ${isTrue}  (${u} - ${v})${isTrue ? ' — click to load u, v' : ''}`
            : `matrix[${i}][${j}] = ${isTrue}  (unused position ≥ numVertices)`;

          let cellAlpha = 1;
          if (!inSubSquare && !cRole && !isTrue) {
            cellAlpha = 0.25;
          } else if (isDiag && !cRole && !isTrue) {
            cellAlpha = 0.65;
          }

          scene.addRecord(
            vp.recordBox({
              id: cellRecId,
              entityId: eKey || cKey,
              payload: isTrue && u && v && u !== v ? { edge: [u, v] } : null,
              interactive: Boolean(isTrue && u && v && u !== v),
              x: cellX,
              y: cellY,
              w: grid.cellSize,
              h: grid.cellSize,
              alpha: cellAlpha,
              ringColor: isHovered ? theme.RING_FOCUS : null,
              ringRadius: 5,
              tooltip: { text: tooltipText, color: isTrue ? theme.PTR_BLUE : theme.TEXT_MUTED, anchorY: cellY - 4 },
              cells: [
                vp.rectCell({
                  offsetX: 0,
                  offsetY: 0,
                  w: grid.cellSize,
                  h: grid.cellSize,
                  radius: cap > 10 ? 4 : 5,
                  fill: style.fill,
                  stroke: hasExplicitRole || cRole ? style.stroke : isTrue ? theme.NODE_PTR_BORDER : theme.PILL_BORDER,
                  lineWidth: hasExplicitRole ? 2.2 : isTrue ? 1.5 : 0.8,
                  text: isTrue ? 'T' : 'F',
                  textColor: style.text,
                  font: `${isTrue ? '700' : '500'} ${cellFont}px ${vp.FONT_CODE}`
                })
              ]
            })
          );

          if (flashCells.has(cKey)) {
            scene.addOverlay(
              vp.flashOverlay('boxFlash', {
                id: `mcg-flash-cell:${cKey}`,
                x: cellX - 1.5,
                y: cellY - 1.5,
                w: grid.cellSize + 3,
                h: grid.cellSize + 3
              })
            );
          }
          if (crossCells.has(cKey)) {
            scene.addOverlay(
              vp.flashOverlay('cross', {
                id: `mcg-cross-cell:${cKey}`,
                x: cellX + 3,
                y: cellY + 3,
                w: grid.cellSize - 6,
                h: grid.cellSize - 6
              })
            );
          }
        }
      }

      // Draw crisp bounding frame around compact [0..numVertices-1] × [0..numVertices-1] sub-square
      if (hasSubMatrix) {
        const subX = grid.x - 4;
        const subY = grid.y - 4;
        const span = activeSub.max + 1;
        const subSide = span * grid.cellSize + (span - 1) * grid.cellGap + 8;
        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'mcg-submatrix:frame',
            x: subX,
            y: subY,
            w: subSide,
            h: subSide,
            radius: 7,
            fill: theme.TRANSPARENT,
            stroke: hasSubFocus ? theme.PATH_EDGE : theme.NODE_PTR_BORDER,
            lineWidth: hasSubFocus ? 2 : 1
          })
        );
      }

      // 9. Frameless bottom Result / Query Set Bar
      if (meta.querySet) {
        renderQuerySetBar(scene, vp, theme, resultBox, meta.querySet);
      } else {
        const lastRes = stRef.lastResult;
        scene.addOverlay(
          vp.textLabel({
            id: 'mcg-label:result-title',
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
            'mcg-label:result-seg',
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
            'Adjacency matrix graph ready. Select a vertex or edge, or run an operation.';
          scene.addOverlay(
            vp.textLabel({
              id: 'mcg-label:result-text',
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

  mcg.MatrixCompactGraphSceneCompiler = MatrixCompactGraphSceneCompiler;
})(globalThis);
